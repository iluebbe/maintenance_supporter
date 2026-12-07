"""The tolerant matcher behind every search surface (#171).

Pins the user-facing promises: case, diacritics and German digraph
spellings do not matter, word order does not matter, a prefix or a single
typo still finds the thing, and every word of the query has to hit
SOMEWHERE (so "spülm filt" finds the dishwasher's filter task but a stray
extra word does not widen the result).

The examples live in ONE shared fixture
(frontend-src/__tests__/fixtures/search-match-examples.json) that the
TypeScript twin (__tests__/search-match.test.ts) runs as well — the panel's
local groups and the server's document/history groups must agree on what
"matches", so a case added there runs on both sides.
"""

from __future__ import annotations

import json
from pathlib import Path

from custom_components.maintenance_supporter.helpers.search_match import (
    SCORE_EXACT,
    SCORE_FUZZY,
    SCORE_PREFIX,
    SCORE_SUBSTRING,
    compact,
    field_score,
    fold,
    query_tokens,
    score_fields,
    snippet,
    substring_allowed,
    within_one_edit,
    word_score,
    words,
)

_FIXTURE = (
    Path(__file__).resolve().parents[1]
    / "custom_components"
    / "maintenance_supporter"
    / "frontend-src"
    / "__tests__"
    / "fixtures"
    / "search-match-examples.json"
)
_EX = json.loads(_FIXTURE.read_text(encoding="utf-8"))
_SCORES = {"EXACT": SCORE_EXACT, "PREFIX": SCORE_PREFIX, "SUBSTRING": SCORE_SUBSTRING, "FUZZY": SCORE_FUZZY, "NONE": 0}


def _fields(rows: list[list]) -> list[tuple[str, int]]:
    return [(text, weight) for text, weight in rows]


def test_fold_is_length_preserving_and_strips_diacritics() -> None:
    for original in _EX["fold_length_preserving"]:
        assert len(fold(original)) == len(original), original
    for original, expected in _EX["fold"]:
        assert fold(original) == expected


def test_words_and_compact() -> None:
    for text, expected in _EX["words"]:
        assert words(text) == expected
    for text, expected in _EX["compact"]:
        assert compact(text) == expected


def test_query_tokens_add_digraph_variants_without_losing_the_original() -> None:
    for text, expected in _EX["query_tokens"]:
        assert query_tokens(text) == [tuple(variants) for variants in expected], text


def test_within_one_edit() -> None:
    for a, b, expected in _EX["within_one_edit"]:
        assert within_one_edit(a, b) is expected, (a, b)


def test_word_score_ladder() -> None:
    for variants, word, score in _EX["word_score"]:
        assert word_score(tuple(variants), word) == _SCORES[score], (variants, word)
    # Python-only detail: empty variants are skipped.
    assert word_score(("", "filter"), "filter") == SCORE_EXACT


def test_field_score_folds_diacritics_and_separators() -> None:
    for variants, text, score in _EX["field_score"]:
        assert field_score(tuple(variants), text) == _SCORES[score], (variants, text)


def test_score_fields_requires_every_token_and_ignores_order() -> None:
    sf = _EX["score_fields"]
    fields = _fields(sf["fields"])
    for query in sf["hits"]:
        assert score_fields(query_tokens(query), fields) > 0, query
    for query in sf["misses"]:
        assert score_fields(query_tokens(query), fields) == 0, query
    for a, b in sf["order_independent"]:
        assert score_fields(query_tokens(a), fields) == score_fields(query_tokens(b), fields)
    assert score_fields(query_tokens("filter"), []) == 0
    assert score_fields([], fields) == 0


def test_score_fields_ranks_names_above_notes() -> None:
    n = _EX["score_fields"]["name_outranks_notes"]
    in_name = score_fields(query_tokens(n["query"]), _fields(n["in_name"]))
    in_notes = score_fields(query_tokens(n["query"]), _fields(n["in_notes"]))
    assert in_name > in_notes > 0


def test_h1_every_script_has_words_and_finds_its_text() -> None:
    """Review 2026-12-06, H1: the word class was ``[a-z0-9]``, so a Cyrillic,
    Chinese, Japanese, Korean or Hindi query had no token and found nothing.
    The Latin set in the same list pins that nothing changed for it."""
    assert len(_EX["score_fields_scripts"]) >= 6
    for case in _EX["score_fields_scripts"]:
        fields = _fields(case["fields"])
        for query in case["hits"]:
            assert query_tokens(query), query
            assert score_fields(query_tokens(query), fields) > 0, query
        for query in case["misses"]:
            assert score_fields(query_tokens(query), fields) == 0, query


def test_h1_a_short_token_matches_inside_a_word_only_where_words_have_no_spaces() -> None:
    """Review 2026-12-06, H1: Chinese and Japanese have no spaces between
    words, so a query of one or two characters sits inside a longer run.
    Elsewhere two letters stay too little for a match in the middle."""
    assert substring_allowed("濾網") and substring_allowed("網") and substring_allowed("フィ") and substring_allowed("필터")
    assert substring_allowed("e24") and substring_allowed("фил")
    assert not substring_allowed("er") and not substring_allowed("ьт") and not substring_allowed("टर") and not substring_allowed("24")
    assert word_score(("濾網",), "更換濾網") == SCORE_SUBSTRING
    assert word_score(("er",), "filter") == 0


def test_h1_the_snippet_is_cut_around_a_word_of_any_script() -> None:
    text = "Примечание: " + "ещё текст " * 20 + "заменить фильтр насоса " + "и дальше " * 20
    piece, at = snippet(text, query_tokens("Фильтр")[0][0], radius=15)
    assert at == text.find("фильтр") and "заменить фильтр насоса" in piece
    assert piece.startswith("…") and piece.endswith("…")


# Hindi "filter" as it is typed: the nukta, a vowel sign and a virama are
# combining marks between the four consonants.
_HINDI_FILTER = "फ़िल्टर"


def test_marks_a_word_keeps_its_combining_marks() -> None:
    """Review 2026-12-06, second round: marks were no word characters, so a
    Hindi, Thai or pointed Arabic word fell apart at every vowel sign. The
    shared fixture has the cases of both sides; these are the reasons."""
    assert words(_HINDI_FILTER + " बदलें") == [_HINDI_FILTER, "बदलें"]
    assert query_tokens(_HINDI_FILTER) == [(_HINDI_FILTER,)]
    # The two letters the word used to end in are no word of their own any more.
    assert field_score(("टर",), _HINDI_FILTER) == 0
    assert field_score((_HINDI_FILTER[:4],), _HINDI_FILTER) == SCORE_PREFIX
    # A mark continues a word, it never starts one.
    assert words("\u0301abc \u0301 \u093f") == ["abc"]
    assert compact(_HINDI_FILTER + "-2") == _HINDI_FILTER + "2"


def test_marks_a_letter_in_pieces_is_the_same_letter() -> None:
    """macOS stores a file name with "u" and a combining diaeresis, a PDF may
    hold the one precomposed Devanagari letter that composing takes apart."""
    assert words("Ku\u0308hlschrank") == words("Kühlschrank") == ["kuhlschrank"]
    assert words("\u095eिल्टर") == [_HINDI_FILTER]
    assert words("か\u3099き") == ["がき"]
    assert words("\u1111\u1175\u11af\u1110\u1165") == ["필터"]
    assert words("Ёж, ёж, е\u0308ж, еж") == ["еж"] * 4
    # Й and И stay two letters: only the accents the fold always dropped go.
    assert words("й и\u0306 и") == ["й", "й", "и"]
    assert words("за\u0301мок") == ["замок"]
    assert score_fields(query_tokens("kühlschrank abtauen"), [("Ku\u0308hlschrank abtauen", 1)]) == 2 * SCORE_EXACT


def test_marks_the_snippet_finds_a_word_whose_letters_are_in_pieces() -> None:
    """The fold keeps the length, so its offsets are the text's. A letter in
    pieces or a dropped mark has no such offset: looked for run by run."""
    before, after = "und weiter " * 12, " und mehr" * 12
    for stored, query in (
        ("Ku\u0308hlschrank", "Kühlschrank"),
        ("за\u0301мок", "замок"),
        ("\u095eिल्टर", _HINDI_FILTER),
        ("Te\u0301le\u0301commande", "telecommande"),
    ):
        text = before + "davor " + stored + " danach" + after
        (word,) = words(query)
        piece, at = snippet(text, word, radius=8)
        assert at == text.find(stored), stored
        assert "davor " + stored + " danach" in piece, stored
    # Inside a run without spaces the place is the word's, not the run's start.
    run = "更換" * 40 + "ホ\u309aンフ\u309a" + "交換" * 40
    piece, at = snippet(run, "ポンプ", radius=3)
    assert at == 80
    assert snippet("Ku\u0308che", "kuhlschrank") == ("", -1)


def test_marks_the_snippet_does_not_end_inside_a_word() -> None:
    text = "पानी " * 30 + _HINDI_FILTER + " पानी" * 30
    piece, _at = snippet(text, _HINDI_FILTER[:4], radius=0)
    assert piece == "…" + _HINDI_FILTER + "…"


def test_snippet_cuts_around_the_hit_and_collapses_whitespace() -> None:
    text = "Kapitel 4\n\nStörungen   beheben.\nFehlercode E24: Zulauf prüfen und den Filter reinigen.\n" * 3
    piece, at = snippet(text, "e24", radius=20)
    assert at == text.lower().find("e24")
    assert "E24" in piece
    assert "\n" not in piece and "  " not in piece
    assert piece.startswith("…") and piece.endswith("…")
    assert snippet("nothing here", "zzz") == ("", -1)
