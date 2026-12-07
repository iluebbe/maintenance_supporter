"""Tolerant text matching shared by every search surface (#171).

A search only helps when the user does NOT have to be exact, so the rules
are deliberately forgiving and identical on both sides of the WebSocket
(the panel mirrors this module in ``helpers/search-match.ts``):

* **Folding** — case, diacritics and a few ligatures collapse
  (``Kühlschrank`` → ``kuhlschrank``, ``Straße`` → ``strase``). The fold is
  LENGTH-PRESERVING, so an offset into the folded text is the same offset
  into the original — snippets are cut from the original.
* **Words** — a run of letters and digits of any script; a combining mark
  continues a word (Hindi, Thai, pointed Arabic stay whole). The text is
  composed (NFC) first, so a letter stored in pieces is the same letter.
* **Query variants** — German digraph spellings are matched as well:
  ``spuel`` also tries ``spul``, ``strasse`` also tries ``strase``. Both
  variants are tried, so ``bauer`` is never mangled into a miss.
* **Word matching** — a query token matches a word by exact / prefix /
  substring / one typo (Damerau–Levenshtein ≤ 1, tokens of five characters
  and more). Every token of the query must match SOMEWHERE in the
  candidate; the order does not matter (``spülm filt`` finds the
  dishwasher's filter task).
* **Scoring** — exact 10, prefix 7, substring 4, typo 2 — times a per-field
  weight, summed over tokens. Names outrank notes, notes outrank contents.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable, Sequence

_LIGATURES = {
    "ß": "s",
    "ẞ": "s",
    "æ": "a",
    "œ": "o",
    "ø": "o",
    "đ": "d",
    "ð": "d",
    "þ": "t",
    "ł": "l",
    "ı": "i",
    # Russian writes "ё" as "е" more often than not, so the two are one letter
    # to a search (review 2026-12-06).
    "ё": "е",
}

# A word is a run of letters and digits of ANY script (review 2026-12-06, H1):
# with "[a-z0-9]" a Cyrillic, Chinese or Hindi query had no token at all and
# every search surface answered with nothing. "A-Z" stays out because the fold
# lower-cases: a capital is only what a sign like "™" ("TM") decomposes to,
# and such a sign never was part of a word. The twin uses \p{L}\p{N}.
_WORD_START = r"[^\W_A-Z]"


def _mark_class() -> str:
    """The combining marks (categories Mn, Mc, Me) as the body of a character
    class: ``re`` has no name for them, the twin has (p{M}). None sits below
    U+0300 and none above plane 1 but the variation selectors."""
    ranges: list[str] = []
    first = last = -2
    for cp in (*range(0x300, 0x20000), *range(0xE0100, 0xE01F0), -1):
        if cp >= 0 and unicodedata.category(chr(cp))[0] == "M":
            if cp != last + 1:
                first = cp
            last = cp
            continue
        if first >= 0:
            ranges.append(chr(first) if first == last else f"{chr(first)}-{chr(last)}")
            first = last = -2
    return "".join(ranges)


_MARKS = _mark_class()
# A combining mark continues a word and never starts one (review 2026-12-06):
# Devanagari and the other Indic scripts, Thai, pointed Arabic and Hebrew
# write vowels and other signs as marks, and with letters and digits alone
# such a word fell apart at every sign ("फ़िल्टर" gave फ / ल / टर), which the
# document index then threw away as too short.
_WORD_RE = re.compile(_WORD_START + "(?:" + _WORD_START + "|[" + _MARKS + "])*")
# Where the fold drops accents anyway, a mark that is left after composing is
# an accent too (a Russian stress mark, the dot of a lower-cased "İ"): gone,
# as a composed "é" loses its accent. The digits are in for a keycap sign.
_ACCENT_BASE = "0-9a-z\u00c0-\u024f\u1e00-\u1eff\u0370-\u03ff\u1f00-\u1fff\u0400-\u0482\u048a-\u052f"
_ACCENT_RE = re.compile("([" + _ACCENT_BASE + "])[" + _MARKS + "]+")
_RUN_RE = re.compile(r"\S+")
# Han, kana and Hangul. These are written without spaces between the words, so
# a short query has to be found inside a longer run ("濾網" in "更換濾網").
_CJK_RE = re.compile("[぀-ヿ㐀-䶿一-鿿가-힣豈-﫿\U00020000-\U0003ffff]")

SCORE_EXACT = 10
SCORE_PREFIX = 7
SCORE_SUBSTRING = 4
SCORE_FUZZY = 2

#: Tokens shorter than this never get typo tolerance (too many false hits).
FUZZY_MIN_LEN = 5
#: Tokens shorter than this never get substring matches ("e" is in everything).
SUBSTRING_MIN_LEN = 3


#: The one letter whose lower case is two characters ("i" and a combining
#: dot). Lower-cased with the rest, every "İ" before a hit moved the snippet
#: by one and could put a hit beside a page break on the wrong PDF page.
_DOTTED_CAPITAL_I = "\u0130"


def _is_greek(ch: str) -> bool:
    return "\u0370" <= ch <= "\u03ff"


def fold(text: str) -> str:
    """Lower-case, strip diacritics, map ligatures — one char in, one char out."""
    out: list[str] = []
    for ch in text.replace(_DOTTED_CAPITAL_I, "i").lower():
        if ch.isascii():
            out.append(ch)
            continue
        mapped = _LIGATURES.get(ch)
        if mapped is not None:
            out.append(mapped)
            continue
        decomposed = unicodedata.normalize("NFKD", ch)
        base = decomposed[0] if decomposed else ch
        # Keep the length: a decomposition that yields several base chars
        # (e.g. "ﬁ" → "fi") is reduced to its first character. A Greek
        # letter loses its accent like a Latin one ("φίλτρο" is found by
        # "φιλτρο"); a Cyrillic one keeps what makes it another letter ("й").
        out.append(base if base.isascii() or _is_greek(base) else ch)
    return "".join(out)


def _matchable(text: str) -> str:
    """``text`` as the matcher reads it: composed first (NFC), so a letter
    typed or stored in pieces ("u" plus a combining diaeresis, as macOS
    writes file names) is the same letter, then folded, then without the
    marks that only accent a Latin, Greek or Cyrillic letter. Unlike
    :func:`fold` this may change the length."""
    if text.isascii():
        return text.lower()
    return _ACCENT_RE.sub(r"\1", fold(unicodedata.normalize("NFC", text)))


def words(text: str) -> list[str]:
    """The folded alphanumeric words of ``text`` (order kept, may repeat)."""
    return _WORD_RE.findall(_matchable(text))


def compact(text: str) -> str:
    """Folded text with every separator removed — ``E-24`` matches ``e24``."""
    return "".join(words(text))


def _collapse_digraphs(token: str) -> str:
    return token.replace("ue", "u").replace("oe", "o").replace("ae", "a").replace("ss", "s")


def query_tokens(query: str) -> list[tuple[str, ...]]:
    """Split a query into tokens; each token becomes its spelling variants.

    ``Spuel-Maschine`` → ``[("spuel", "spul"), ("maschine",)]``.
    """
    tokens: list[tuple[str, ...]] = []
    for raw in words(query):
        variants = [raw]
        collapsed = _collapse_digraphs(raw)
        if collapsed != raw and collapsed:
            variants.append(collapsed)
        tokens.append(tuple(variants))
    return tokens


def substring_allowed(token: str) -> bool:
    """May ``token`` match in the middle of a word? Three characters and more,
    or any token with a Han, kana or Hangul character: there a word of one or
    two characters is normal and sits inside a run without spaces (review
    2026-12-06, H1)."""
    return len(token) >= SUBSTRING_MIN_LEN or _CJK_RE.search(token) is not None


def within_one_edit(a: str, b: str) -> bool:
    """True iff ``a`` and ``b`` differ by at most one edit (insert, delete,
    substitute or adjacent transposition) — optimal string alignment."""
    if a == b:
        return True
    la, lb = len(a), len(b)
    if abs(la - lb) > 1:
        return False
    if la == lb:
        diffs = [i for i in range(la) if a[i] != b[i]]
        if len(diffs) == 1:
            return True
        if len(diffs) == 2 and diffs[1] == diffs[0] + 1:
            i = diffs[0]
            return a[i] == b[i + 1] and a[i + 1] == b[i]
        return False
    # One insertion/deletion: walk both, allow a single skip on the longer one.
    longer, shorter = (a, b) if la > lb else (b, a)
    i = j = 0
    skipped = False
    while i < len(longer) and j < len(shorter):
        if longer[i] == shorter[j]:
            i += 1
            j += 1
        elif skipped:
            return False
        else:
            skipped = True
            i += 1
    return True


def word_score(variants: Sequence[str], word: str) -> int:
    """Best score of a token (any spelling variant) against one word."""
    best = 0
    for tok in variants:
        if not tok:
            continue
        if word == tok:
            return SCORE_EXACT
        if word.startswith(tok):
            best = max(best, SCORE_PREFIX)
            continue
        if substring_allowed(tok) and tok in word:
            best = max(best, SCORE_SUBSTRING)
            continue
        if len(tok) >= FUZZY_MIN_LEN and best < SCORE_FUZZY:
            # A typo in the token itself, or in a word the token is a prefix of.
            if within_one_edit(tok, word) or (len(word) > len(tok) and within_one_edit(tok, word[: len(tok)])):
                best = SCORE_FUZZY
    return best


def field_score(variants: Sequence[str], text: str) -> int:
    """Best score of a token against one text field (word-wise, plus the
    separator-free form so ``e24`` finds ``E-24``)."""
    best = 0
    for w in words(text):
        best = max(best, word_score(variants, w))
        if best == SCORE_EXACT:
            return best
    if best < SCORE_SUBSTRING:
        flat = compact(text)
        for tok in variants:
            if substring_allowed(tok) and tok in flat:
                return SCORE_SUBSTRING
    return best


def score_fields(tokens: Sequence[Sequence[str]], fields: Iterable[tuple[str, int]]) -> int:
    """Score a candidate made of weighted fields. 0 = at least one token
    matched nothing (the AND rule); otherwise the weighted sum over tokens."""
    if not tokens:
        return 0
    field_list = [(text, weight) for text, weight in fields if text]
    total = 0
    for variants in tokens:
        best = 0
        for text, weight in field_list:
            s = field_score(variants, text) * weight
            if s > best:
                best = s
        if best == 0:
            return 0
        total += best
    return total


def _in_word(ch: str) -> bool:
    return ch.isalnum() or unicodedata.category(ch)[0] == "M"


def _find_matchable(text: str, needle: str) -> int:
    """Where the word ``needle`` starts in ``text`` when the plain fold does
    not show it: a letter in pieces or a dropped accent mark changes the
    length, so the offsets of the two no longer line up. Looked for run by
    run, since nothing composes across white space. −1 = not found."""
    target = _matchable(needle)
    if not target:
        return -1
    # Enough of the run to hold the word even where every letter is in pieces.
    span = 4 * len(target) + 8
    for run in _RUN_RE.finditer(text):
        chunk = run.group()
        if chunk.isascii():
            # Plain text under a needle in pieces ("ku" + a combining
            # diaeresis + "hlschrank" over "Kuhlschrank"): the fold of the
            # needle kept its mark, so the plain search missed a word that
            # is there letter for letter.
            at = chunk.lower().find(target)
            if at >= 0:
                return run.start() + at
            continue
        if target not in _matchable(chunk):
            continue
        for i in range(len(chunk)):
            if _matchable(chunk[i : i + span]).startswith(target):
                return run.start() + i
        return run.start()
    return -1


def snippet(text: str, needle: str, radius: int = 70) -> tuple[str, int]:
    """Cut a short window of ``text`` around the first occurrence of the
    folded ``needle``; returns ``(snippet, offset)`` — offset −1 = not found.
    Whitespace runs collapse so a PDF's line breaks do not leak into the UI."""
    folded = fold(text)
    at = folded.find(fold(needle)) if needle else -1
    if at < 0 and needle:
        at = _find_matchable(text, needle)
    if at < 0:
        return "", -1
    start = max(0, at - radius)
    end = min(len(text), at + len(needle) + radius)
    # Snap to word boundaries where possible.
    while start > 0 and _in_word(text[start - 1]):
        start -= 1
    while end < len(text) and _in_word(text[end]):
        end += 1
    piece = re.sub(r"\s+", " ", text[start:end]).strip()
    if start > 0:
        piece = "…" + piece
    if end < len(text):
        piece = piece + "…"
    return piece, at
