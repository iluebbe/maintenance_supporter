"""The document search scores its words off the event loop (migration plan,
phase 3; "measure first" from the review 2026-12-06).

A token of five letters or more walks the whole vocabulary for its substring
and typo candidates and scores each one. Measured on the dev machine with a
vocabulary of made-up German-like words, a query of three words held the
loop for 4 ms at 5,000 indexed words, 42 ms at 50,000 and 230 ms at 200,000
(a large library of manuals in several languages), and a small board is
several times slower. The search runs while the person types, so the pass
moved into a worker. No test here asserts a number of milliseconds: what is
held is where the work runs, that the answer is the one it was, and that the
work grows with the vocabulary and not faster.
"""

from __future__ import annotations

import random
import threading
import time
from typing import Any

import pytest
from homeassistant.core import HomeAssistant

from custom_components.maintenance_supporter.helpers import document_text as dt
from custom_components.maintenance_supporter.helpers.document_text import DocumentTextIndex, scored_words

_ONSETS = ["", "b", "br", "d", "dr", "f", "fl", "g", "gr", "h", "k", "kl", "l", "m", "n", "p", "pr", "r", "s", "sch", "sp", "st", "t", "tr", "v", "w", "z"]
_VOWELS = ["a", "e", "i", "o", "u", "ei", "au", "ie", "ä", "ö", "ü"]
_CODAS = ["", "", "n", "r", "l", "s", "t", "ng", "ch", "ck", "m", "nd", "rt", "st"]
_KNOWN = ("filter", "filtern", "filterwechsel", "wartung", "pumpe", "entkalken", "dichtung", "dichtungsring")


def _vocabulary(size: int, seed: int = 7) -> list[str]:
    rnd = random.Random(seed)
    words = set(_KNOWN)
    while len(words) < size:
        words.add("".join(rnd.choice(_ONSETS) + rnd.choice(_VOWELS) + rnd.choice(_CODAS) for _ in range(rnd.choice((1, 2, 2, 2, 3, 3, 4, 5)))))
    return sorted(words)


def _index(hass: HomeAssistant, vocab: list[str]) -> DocumentTextIndex:
    """An index over ``vocab`` with nothing behind it: every word is in one
    of forty documents that have no file, and the words a manual would
    hold are together in the first twelve."""
    index = DocumentTextIndex.__new__(DocumentTextIndex)
    index.hass = hass
    index._loaded = True
    index._index = {word: {f"d{n % 40:02d}": 1 + n % 7} for n, word in enumerate(vocab)}
    for n, word in enumerate(_KNOWN):
        if word in index._index:
            index._index[word] = {f"d{doc:02d}": 1 + (n + doc) % 7 for doc in range(12)}
    index._vocab = []
    index._vocab_dirty = True
    index._read_sidecar_sync = lambda _digest: ""  # type: ignore[method-assign]
    return index


def _as_it_was(index: DocumentTextIndex, variants: tuple[str, ...]) -> dict[str, tuple[int, str]]:
    """The matching as it ran on the loop up to 2.126, kept here as the
    reference the moved one is compared with."""
    import bisect

    hits: dict[str, tuple[int, str]] = {}
    vocab = index._vocabulary()
    candidates: set[str] = set()
    for tok in variants:
        if not tok:
            continue
        lo = bisect.bisect_left(vocab, tok)
        hi = bisect.bisect_left(vocab, tok + "\uffff")
        candidates.update(vocab[lo:hi])
        if dt.substring_allowed(tok):
            n = len(tok)
            for w in vocab:
                if tok in w or (n >= 5 and abs(len(w) - n) <= 1) or (n >= 5 and len(w) > n and w[0] == tok[0]):
                    candidates.add(w)
    for w in sorted(candidates):
        s = dt.word_score(variants, w)
        if s <= 0:
            continue
        for digest, count in index._index[w].items():
            total = s * 10 + min(count, 5)
            cur = hits.get(digest)
            if cur is None or total > cur[0]:
                hits[digest] = (total, w)
    return hits


@pytest.mark.parametrize("query", ["öl", "pump", "filter", "filtre", "wartung", "dichtungsring", "filter wechseln pumpe", "欠水", "e24"])
async def test_the_moved_matching_finds_what_it_found(hass: HomeAssistant, query: str) -> None:
    index = _index(hass, [*_vocabulary(6000), "水箱欠水", "e24"])
    for variants in dt.query_tokens(query):
        assert index._match_words(variants) == _as_it_was(index, variants)


async def test_a_search_scores_its_words_in_a_worker(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    index = _index(hass, _vocabulary(6000))
    loop_thread = threading.get_ident()
    ran_on: list[int] = []
    real = dt.scored_words

    def watched(vocab: list[str], variants: tuple[str, ...]) -> list[tuple[str, int]]:
        ran_on.append(threading.get_ident())
        return real(vocab, variants)

    monkeypatch.setattr(dt, "scored_words", watched)
    hits = await index.async_search("filter wartung pumpe")
    assert len(ran_on) == 3, "one pass per word of the query"
    assert loop_thread not in ran_on, "the pass over the vocabulary held the event loop"
    assert hits and all(set(hit) == {"digest", "score", "page", "snippet", "word"} for hit in hits)
    # Every word has to hit: the answer is what the three passes have in common.
    expected = set.intersection(*(set(_as_it_was(index, variants)) for variants in dt.query_tokens("filter wartung pumpe")))
    assert {hit["digest"] for hit in hits} <= expected and len(hits) == min(8, len(expected))


async def test_the_same_query_gives_the_same_answer(hass: HomeAssistant) -> None:
    """Candidates are a set; two words of the same score for one document
    must not swap from one search to the next (the snippet follows the
    word)."""
    index = _index(hass, _vocabulary(6000))
    first = await index.async_search("filter")
    assert first
    for _ in range(5):
        assert await index.async_search("filter") == first


async def test_a_word_that_left_the_index_meanwhile_is_passed_over(hass: HomeAssistant) -> None:
    """The worker reads the vocabulary of the moment; the index may lose a
    document before the loop looks the words up."""
    index = _index(hass, ["filter", "filtern", "pumpe"])
    scored = scored_words(index._vocabulary(), ("filter",))
    assert [word for word, _score in scored] == ["filter", "filtern"]
    del index._index["filtern"]
    assert {word for _score, word in index._hits_of(scored).values()} == {"filter"}


def test_the_vocabulary_a_worker_reads_is_never_changed_in_place(hass: HomeAssistant) -> None:
    index = _index(hass, ["filter", "pumpe"])
    before = index._vocabulary()
    snapshot = list(before)
    index._add_to_index("d99", "wartung dichtung")
    after = index._vocabulary()
    assert before == snapshot, "the list a worker may be reading was changed"
    assert after is not before and "wartung" in after


def test_the_work_grows_with_the_vocabulary_and_not_faster() -> None:
    """Eight times the words may cost about eight times the time. A pass
    that became quadratic would cost sixty-four; the bound sits between,
    wide enough for a busy machine."""

    def best(vocab: list[str]) -> float:
        took: list[float] = []
        for _ in range(5):
            started = time.perf_counter()
            for variants in dt.query_tokens("filter wechseln pumpe"):
                scored_words(vocab, variants)
            took.append(time.perf_counter() - started)
        return min(took)

    small, large = _vocabulary(4000), _vocabulary(32000)
    assert best(large) < 24 * max(best(small), 0.0005)


def test_what_a_pass_gives_back_is_plain_data() -> None:
    scored: list[Any] = scored_words(_vocabulary(500), ("filter",))
    assert scored == sorted(scored)
    assert all(isinstance(word, str) and isinstance(score, int) and score > 0 for word, score in scored)
