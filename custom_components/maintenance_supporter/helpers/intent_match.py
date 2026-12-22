"""Matching a spoken name to a task or a spare part.

People do not say a task's name the way it is stored. They say "the oil
change on the car", "den Wasserfilter", "les filtres", "l'huile" — with
articles, a preposition joining task and object, a plural, an elided article,
or accents a speech-to-text engine may or may not keep. The first matcher
required every word of the phrase to appear literally in "task name + object
name", so each of those phrasings found nothing (voice audit 2026-09-30,
including the example the documentation itself gave).

The rules here stay deliberately simple and predictable, because a voice
completion writes real history:

* both sides are folded the same way (case, accents, ligatures);
* filler words — articles, possessives and the prepositions that join a task
  to its object — are dropped from the spoken phrase only, never from names;
* a word also matches through a plain plural/inflection ending ("filters",
  "Filtern", "filtri" → "filter");
* one exact name wins outright; among several candidates, the ones whose
  whole name was spoken win over those that merely contain the words.

Anything still ambiguous is returned as such — the caller asks, it never
guesses.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable
from typing import Any

from .i18n import normalize_language_code


def fold(text: str) -> str:
    """Lower-case, strip accents and unify apostrophes — both sides alike."""
    decomposed = unicodedata.normalize("NFKD", str(text).replace("’", "'").replace("`", "'"))
    stripped = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return " ".join(stripped.casefold().split())


def _words(*groups: Iterable[str]) -> frozenset[str]:
    return frozenset(fold(word) for group in groups for word in group)


# English applies everywhere: task names are often English in a home that
# speaks another language, and none of these words identifies anything.
_EN = ("the", "a", "an", "my", "our", "this", "that", "on", "of", "for", "at", "in", "from", "with", "to")

_FILLER: dict[str, frozenset[str]] = {
    "en": _words(_EN),
    "de": _words(
        _EN,
        ("der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "eines"),
        ("mein", "meine", "meinen", "meinem", "meiner", "unser", "unsere", "unseren", "unserem", "unserer"),
        ("an", "am", "auf", "bei", "beim", "im", "vom", "von", "zum", "zur", "fur", "vom"),
    ),
    "fr": _words(
        _EN,
        ("le", "la", "les", "l", "un", "une", "des", "du", "de", "d", "mon", "ma", "mes", "notre", "nos"),
        ("sur", "au", "aux", "pour", "dans", "a"),
    ),
    "es": _words(
        _EN,
        ("el", "la", "los", "las", "un", "una", "unos", "unas", "mi", "mis", "nuestro", "nuestra"),
        ("de", "del", "en", "para", "al"),
    ),
    "it": _words(
        _EN,
        ("il", "lo", "la", "i", "gli", "le", "l", "un", "uno", "una", "mio", "mia", "nostro", "nostra"),
        ("di", "del", "della", "dello", "dei", "degli", "delle", "dell", "su", "sul", "sulla", "per"),
        ("nel", "nella", "al", "alla"),
    ),
    "nl": _words(
        _EN,
        ("de", "het", "een", "mijn", "onze", "ons"),
        ("van", "op", "bij", "voor", "aan", "met"),
    ),
    # No sentence files for these (an LLM agent passes the name), but the
    # ambiguity answer teaches "task <connector> object" in every language,
    # so the connector it uses must not count as part of a name.
    "da": _words(_EN, ("pa", "til", "min", "vores")),
    "nb": _words(_EN, ("pa", "til", "min", "var")),
    "sv": _words(_EN, ("pa", "till", "min", "var")),
    "fi": _words(_EN, ("kohteessa",)),
    "pt": _words(_EN, ("o", "os", "as", "um", "uma", "em", "no", "na", "do", "da", "de", "meu", "minha")),
    "pt-br": _words(_EN, ("o", "os", "as", "um", "uma", "em", "no", "na", "do", "da", "de", "meu", "minha")),
    "tr": _words(_EN, ("icin",)),
}

# What turns a phrase into a "no", a question or a plan, folded. "Der Ölwechsel
# am Auto ist noch nicht erledigt" hands over the name "Ölwechsel am Auto ist
# noch nicht", and the two names in it were enough: the task was completed (bug
# round 2026-12-22, J1). Anywhere in the phrase, but for the verbs, which ask
# only as its first word.
_OTHERWISE_EN = (
    ("not", "never", "cannot", "cant", "isn", "isnt", "wasn", "wasnt", "hasn", "hasnt", "haven", "havent", "didn", "didnt", "don", "dont"),
    ("when", "who", "whose", "why", "how", "whether", "should", "must"),
)
_OTHERWISE: dict[str, frozenset[str]] = {
    "en": _words(*_OTHERWISE_EN),
    "de": _words(
        *_OTHERWISE_EN,
        ("nicht", "nichts", "nie", "niemals", "kein", "keine", "keinen", "keiner", "keinem", "keins"),
        ("wann", "wer", "wem", "wen", "wessen", "wo", "warum", "wieso", "weshalb", "wie", "was", "ob"),
        ("wird", "werden", "werde", "muss", "mussen", "soll", "sollen", "sollte"),
    ),
    "fr": _words(*_OTHERWISE_EN, ("ne", "pas", "jamais", "aucun", "aucune"), ("quand", "qui", "pourquoi", "comment", "sera", "faut", "doit")),
    "es": _words(*_OTHERWISE_EN, ("no", "nunca", "jamas", "tampoco"), ("cuando", "quien", "quienes", "como", "sera", "debe")),
    "it": _words(*_OTHERWISE_EN, ("non", "mai", "nessuno"), ("quando", "chi", "perche", "come", "sara", "deve")),
    "nl": _words(
        *_OTHERWISE_EN,
        ("niet", "nooit", "geen", "niets"),
        ("wanneer", "wie", "waarom", "hoe", "wordt", "moet", "moeten"),
    ),
}
_ASKS_EN = ("is", "are", "was", "were", "has", "have", "did", "do", "does", "can", "could", "will")
_ASKS_FIRST: dict[str, frozenset[str]] = {
    "en": _words(_ASKS_EN),
    "de": _words(_ASKS_EN, ("ist", "sind", "war", "waren", "wurde", "wurden", "hat", "hast", "haben", "habt", "kann")),
    "fr": _words(_ASKS_EN, ("est", "sont", "etait", "as", "avez", "avons", "ont")),
    "es": _words(_ASKS_EN, ("esta", "estan", "fue", "ha", "han", "has", "hemos")),
    "it": _words(_ASKS_EN, ("e", "sono", "era", "hai", "ha", "hanno", "abbiamo", "avete")),
    "nl": _words(_ASKS_EN, ("zijn", "werd", "heeft", "hebben", "hebt")),
}

# Inflection endings tried when a word is not found as it was spoken. Folded,
# so "filtri"/"filtros"/"Filtern" all reach "filtr"/"filtro"/"filter"; the
# stem must keep four letters so short words never turn into wildcards.
_ENDINGS = ("es", "en", "er", "s", "e", "n", "i", "x")
_MIN_STEM = 4


def _stems(token: str) -> set[str]:
    stems = {token}
    if token.endswith("ies") and len(token) - 3 >= _MIN_STEM - 1:
        stems.add(token[:-3] + "y")  # batteries → battery
    for ending in _ENDINGS:
        if token.endswith(ending) and len(token) - len(ending) >= _MIN_STEM:
            stems.add(token[: -len(ending)])
    return stems


def _significant(token: str) -> bool:
    """A token worth matching: two letters or more, or one CJK character."""
    return len(token) >= 2 or (len(token) == 1 and not token.isascii() and token.isalpha())


def content_tokens(query: str, language: str | None = None) -> list[str]:
    """The words of a spoken phrase that identify something."""
    filler = _FILLER.get(normalize_language_code(language), _FILLER["en"])
    return [tok for tok in re.findall(r"\w+", fold(query)) if _significant(tok) and tok not in filler]


def _token_in(token: str, hay: str) -> bool:
    return any(stem in hay for stem in _stems(token))


def _word_in(token: str, hay: str) -> bool:
    """:func:`_token_in` at the start of a word: "washer" is in "Washer",
    not in "Dishwasher". A script without spaces has no word starts."""
    if any(_unspaced(ch) for ch in token):
        return _token_in(token, hay)
    words = re.findall(r"\w+", hay)
    return any(word.startswith(stem) for stem in _stems(token) for word in words)


# Scripts that do not put spaces between words (Thai, Hangul, kana, CJK):
# a name inside a run of them is still a name of its own.
_UNSPACED = (
    (0x0E00, 0x0E7F),
    (0x1100, 0x11FF),
    (0x3040, 0x30FF),
    (0x3130, 0x318F),
    (0x3400, 0x4DBF),
    (0x4E00, 0x9FFF),
    (0xAC00, 0xD7AF),
    (0xF900, 0xFAFF),
)


def _unspaced(ch: str) -> bool:
    code = ord(ch)
    return any(lo <= code <= hi for lo, hi in _UNSPACED)


def _continues_word(text: str, index: int) -> bool:
    """Whether the character at ``index`` belongs to the same word: a letter
    or digit of a script that separates its words with spaces."""
    if not 0 <= index < len(text):
        return False
    ch = text[index]
    return ch.isalnum() and not _unspaced(ch)


def _spoken_at(name: str, phrase: str) -> tuple[int, int] | None:
    """Where the folded ``name`` stands in ``phrase`` as words of its own,
    not inside a longer word ("filter" in "olfilterwechsel")."""
    needle = fold(name)
    if not needle:
        return None
    start = phrase.find(needle)
    while start != -1:
        end = start + len(needle)
        if not _continues_word(phrase, start - 1) and not _continues_word(phrase, end):
            return start, end
        start = phrase.find(needle, start + 1)
    return None


def _compound_with_object(row: dict[str, Any], phrase: str) -> bool:
    """Whether one word of the phrase joins the object's name and the task's
    ("Poolfilter", "Spülmaschinenfilter" for "Filter" on the pool / the
    dishwasher): a compound, not a name inside some other word."""
    name = fold(row["name"]).replace(" ", "")
    obj = fold(row["object_name"]).replace(" ", "")
    if not name or not obj:
        return False
    for word in re.findall(r"\w+", phrase):
        for rest in (word.removesuffix(name), word.removeprefix(name)):
            if rest != word and obj in _stems(rest):
                return True
    return False


def _nothing_else_said(phrase: str, span: tuple[int, int], language: str | None) -> bool:
    """Whether the phrase holds nothing but the name: filler words, and in a
    script without spaces the particle joining it ("の", "를")."""
    rest = phrase[: span[0]] + " " + phrase[span[1] :]
    return all(
        all(_unspaced(ch) for ch in tok) and len(unicodedata.normalize("NFC", tok)) <= 2
        for tok in content_tokens(rest, language)
    )


def _says_otherwise(row: dict[str, Any], phrase: str, language: str | None) -> bool:
    """Whether *phrase* denies, asks or plans the row's task instead of
    naming it (``_OTHERWISE``); the words of its own names do not count."""
    lang = normalize_language_code(language)
    named = set(re.findall(r"\w+", fold(f"{row['name']} {row['object_name']}")))
    words = re.findall(r"\w+", phrase)
    if any(word in _OTHERWISE.get(lang, _OTHERWISE["en"]) and word not in named for word in words):
        return True
    return bool(words) and words[0] in _ASKS_FIRST.get(lang, _ASKS_FIRST["en"]) and words[0] not in named


def _names_another_object(row: dict[str, Any], tokens: list[str], object_words: frozenset[str]) -> bool:
    """Whether a spoken word only fits inside a longer word of the row's
    object while it is a word of another object's name: "descale on the
    washer" completed the Dishwasher's, the only one with that task (bug
    round 2026-12-22, J6)."""
    name, obj = fold(row["name"]), fold(row["object_name"])
    return any(
        not _token_in(tok, name) and not _word_in(tok, obj) and any(stem in object_words for stem in _stems(tok)) for tok in tokens
    )


def match_rows(query: str, rows: list[dict[str, Any]], language: str | None = None) -> list[dict[str, Any]]:
    """The rows (``name`` + ``object_name``) a spoken *query* can mean.

    One row: resolved. Several: ambiguous — the caller asks which. None: not
    found. An exact name (after folding) that only one row has wins outright,
    even when the words would also fit longer names.
    """
    q = fold(query)
    if not q:
        return []
    exact = [r for r in rows if fold(r["name"]) == q]
    if len(exact) == 1:
        return exact
    # "Oil change car" / "car oil change": the full label, either order.
    labelled = [
        r
        for r in rows
        if q in (fold(f"{r['name']} {r['object_name']}"), fold(f"{r['object_name']} {r['name']}"))
    ]
    if len(labelled) == 1:
        return labelled

    tokens = content_tokens(query, language)
    if not tokens:
        return exact
    hays = {id(r): fold(f"{r['name']} {r['object_name']}") for r in rows}
    object_words = frozenset(word for r in rows for word in re.findall(r"\w+", fold(r["object_name"])))
    matches = [
        r
        for r in rows
        if all(_token_in(tok, hays[id(r)]) for tok in tokens)
        and not _names_another_object(r, tokens, object_words)
        and not _says_otherwise(r, q, language)
    ]
    if exact:
        # Several rows share the spoken name exactly: that IS the ambiguity.
        return exact
    if not matches:
        # Scripts without spaces ("プールのフィルター") and connectors this
        # module does not know: the whole stored name inside the phrase, with
        # the object's name said too, or nothing else. A name inside a longer
        # word ("Ölfilterwechsel") or beside another object's name
        # ("Spülmaschine Filter reinigen" for the pool's "Filter") is not
        # that task: completing it wrote a wrong history entry (bug audit
        # 2026-10-17, N-2).
        within = [(r, span) for r in rows if (span := _spoken_at(r["name"], q)) is not None]
        with_object = [r for r, _span in within if _spoken_at(r["object_name"], q) is not None]
        with_object += [r for r in rows if r not in with_object and _compound_with_object(r, q)]
        if with_object:
            return [r for r in with_object if not _says_otherwise(r, q, language)]
        return [r for r, span in within if _nothing_else_said(q, span, language)]
    if len(matches) > 1:
        # Whole words before parts of words: "descale on the washer" fitted
        # the Dishwasher's Descale too, and the suggested "Descale on
        # Washer" was as ambiguous again; "pool filter" picked the
        # Whirlpool's Filter over the pool's (audit 2026-11-14, N9-4).
        worded = [r for r in matches if all(_word_in(tok, hays[id(r)]) for tok in tokens)]
        if worded:
            matches = worded
    if len(matches) > 1:
        # "pool filter" fits both "Filter" and "Filter check" on the pool; the
        # one whose whole name was spoken is meant.
        spoken = " ".join(tokens)
        whole = [
            r
            for r in matches
            if all(_token_in(tok, spoken) for tok in content_tokens(r["name"], language))
        ]
        if whole:
            matches = whole
    return _by_single_characters(matches, q, language)


def _by_single_characters(rows: list[dict[str, Any]], phrase: str, language: str | None = None) -> list[dict[str, Any]]:
    """Narrow several rows by the one-character words spoken ("2", "B"):
    "battery on smoke detector 2" fits both smoke detectors by its longer
    words, and the suggested "Battery on Smoke detector 1" was ambiguous
    again, so the speaker went round in circles (bug audit 2026-10-17, N-7).
    Each digit or letter counts as a whole word of a row's name; one no row
    has (the article "a") is passed over.

    A letter that is a word of the language ("a", French "l'", Italian
    "i", Portuguese "o") names a row only as the last word spoken:
    "change a filter" picked "Filter A" over "Filter B" and completed
    it, where "filter a" means it (bug audit 2026-11-08, N8-9)."""
    if len(rows) < 2:
        return rows
    filler = _FILLER.get(normalize_language_code(language), _FILLER["en"])
    words = re.findall(r"\w+", phrase)
    for index, char in enumerate(words):
        if len(char) != 1 or not char.isascii():
            continue
        if char in filler and index != len(words) - 1:
            continue
        having = [r for r in rows if char in re.findall(r"\w+", fold(f"{r['name']} {r['object_name']}"))]
        if having:
            rows = having
    return rows
