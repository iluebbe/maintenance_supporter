"""A translation says as much as the English text it stands for.

``test_i18n`` guards that every key is there, is translated and carries its
placeholders. None of that sees an English text that was extended later
while the translations stayed as they were. On 2026-11-28 that had left 37
texts short in 19 languages (an example in parentheses, a second sentence, a
last paragraph, a result text that only said "Success") and five more in
Simplified Chinese.

So every translated text is compared with its English one by structure:

- sentences: no fewer than the English
- parentheses: no fewer
- paragraphs: no fewer
- bold markers: the same number
- numbers of two digits or more: all there

A translation may say the same in another shape. Such a pair goes into
``REWORDED`` after a read, and nothing else belongs there: a text that is
short gets the missing part instead.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterator

import pytest

from custom_components.maintenance_supporter.templates_i18n import _T

from .test_i18n import _COMPONENT, _FRONTEND_LOCALES, _TRANSLATIONS, _load, _py_language_tables, _strings

_VOICE = _COMPONENT / "assist_sentences" / "responses"

# English abbreviations whose full stop ends no sentence. Only the English
# is cleaned of them: one left in a translation counts as a sentence more,
# which makes the check milder, never wrong.
_ABBREVIATION = re.compile(r"\b(e\.g|i\.e|etc|vs|approx|incl|max|min|VAL|Art)\.", re.IGNORECASE)
_SENTENCE_END = re.compile(r"[。！？]|[.!?।](?:\s|$|[\"'“”’»)\]）」*])")
_PLURAL_S = re.compile(r"\w\(s\)")
_NUMBER = re.compile(r"\d+(?:[.,]\d+)*")
# what a language may put between the digits of one number: 3,200 l is
# 3.200 l, 3 200 l or 3'200 l elsewhere, and 1.5 m is 1,5 m
_DIGIT_GLUE = re.compile(r"(?<=\d)[.,'’\u00a0\u202f\u2009 ](?=\d)")
_PLACEHOLDER = re.compile(r"\{[^}]*\}")


def _sentences(text: str, *, english: bool) -> int:
    if english:
        text = _ABBREVIATION.sub(r"\1", text)
    text = re.sub(r"(\d)\.(\d)", r"\1_\2", text)
    text = re.sub(r"\.\.\.|…", "", text)
    return len(_SENTENCE_END.findall(text))


def _parentheses(text: str) -> int:
    return len(re.findall(r"[（(]", text)) - len(_PLURAL_S.findall(text))


def _numbers(text: str) -> set[str]:
    """The numbers of two digits or more, as bare digits."""
    found = {_DIGIT_GLUE.sub("", n) for n in _NUMBER.findall(_PLACEHOLDER.sub("", text))}
    return {n for n in found if len(n) >= 2}


def _fewer_sentences(english: str, text: str) -> bool:
    wanted = _sentences(english, english=True)
    return wanted >= 2 and _sentences(text, english=False) < wanted


def _fewer_parentheses(english: str, text: str) -> bool:
    return _parentheses(english) > _parentheses(text)


def _fewer_paragraphs(english: str, text: str) -> bool:
    return english.count("\n\n") > text.count("\n\n")


def _other_bold(english: str, text: str) -> bool:
    return english.count("**") != text.count("**")


def _number_missing(english: str, text: str) -> bool:
    digits = _DIGIT_GLUE.sub("", _PLACEHOLDER.sub("", text))
    return any(n not in digits for n in _numbers(english))


CHECKS: dict[str, Callable[[str, str], bool]] = {
    "fewer sentences": _fewer_sentences,
    "fewer parentheses": _fewer_parentheses,
    "fewer paragraphs": _fewer_paragraphs,
    "other bold markers": _other_bold,
    "a number is missing": _number_missing,
}

# "<source>:<key>" -> languages whose text was read and says all the English
# says, in another shape. Language codes as the source spells them.
REWORDED: dict[str, frozenset[str]] = {
    # "Ends after (number of times)": the count is part of the wording
    "flow:options.step.edit_task.data.ends_count": frozenset({"hi", "hu", "ja", "tr", "zh-Hans", "zh-Hant"}),
    # "Battery counts as low after (minutes)": "only after this many minutes"
    "flow:options.step.general_settings.data.battery_low_delay_minutes": frozenset({"hi", "hu"}),
    "panel:settings_battery_low_delay": frozenset({"hi", "hu"}),
    # "Confidence interval (low)": Chinese has a word for the lower bound
    "flow:entity.sensor.maintenance_task.state_attributes.confidence_interval_low.name": frozenset({"zh-Hans", "zh-Hant"}),
    "flow:entity.sensor.maintenance_task.state_attributes.confidence_interval_high.name": frozenset({"zh-Hans", "zh-Hant"}),
    # the English explains "meant for this person" in parentheses, the
    # Chinese says the two cases outright
    "flow:services.list_tasks.fields.person.description": frozenset({"zh-Hans", "zh-Hant"}),
    # "(and Home Assistant's logs)": Korean names the logs in the sentence
    "py.config_flow_options_global._TEST_NOTIFICATION_RESULTS:success": frozenset({"ko"}),
    # the first two sentences are one in Japanese and Korean
    (
        "templates:Switch off and let them cool. Take off the glass or plastic cover, tip out the dead insects and "
        "wash it in warm soapy water. Let it dry fully before refitting so no water gets into the fitting, and "
        "check the seal while it is off."
    ): frozenset({"ja", "ko"}),
}


# The template catalog is keyed by its English text, so a text changed in
# English is a new key and cannot keep an old translation. What can still go
# wrong there is a note that lost a sentence or a number (a legal interval,
# a tank size). Parentheses are left out: a translation rightly drops
# "(bicarbonate of soda)" or "(5 ft)".
_TEMPLATE_CHECKS = frozenset({"fewer sentences", "a number is missing"})


def _sources() -> Iterator[tuple[str, str, dict[str, str], dict[str, str], frozenset[str]]]:
    """(source, language, English by key, translation by key, checks)."""
    every = frozenset(CHECKS)
    for source, folder in (("flow", _TRANSLATIONS), ("panel", _FRONTEND_LOCALES), ("voice", _VOICE)):
        english = _strings(_load(folder / "en.json"))
        for path in sorted(folder.glob("*.json")):
            if path.stem != "en":
                yield source, path.stem, english, _strings(_load(path)), every
    for table_name, table in _py_language_tables().items():
        for language, block in table.items():
            if language != "en":
                yield f"py.{table_name}", language, table["en"], block, every
    languages = sorted({language for texts in _T.values() for language in texts})
    for language in languages:
        translated = {text: texts[language] for text, texts in _T.items() if language in texts}
        yield "templates", language, {text: text for text in _T}, translated, _TEMPLATE_CHECKS


def gaps() -> list[tuple[str, str, str, str, str, str]]:
    """Every (source, key, language, check, English, translation) that fails."""
    found = []
    for source, language, english, translated, checks in _sources():
        for key, text in english.items():
            other = translated.get(key)
            if other is None or language in REWORDED.get(f"{source}:{key}", ()):
                continue
            for name in sorted(checks):
                if CHECKS[name](text, other):
                    found.append((source, key, language, name, text, other))
    return found


def test_every_translation_says_as_much_as_the_english() -> None:
    found = gaps()
    lines = [f"{source}:{key} [{language}] {name}\n      EN {text!r}\n      -- {other!r}" for source, key, language, name, text, other in found[:40]]
    assert not found, (
        f"{len(found)} translated text(s) say less than the English. Add what is missing; "
        "list a pair in REWORDED only when it says the same in another shape.\n  " + "\n  ".join(lines)
    )


def test_the_reworded_list_names_nothing_that_is_gone() -> None:
    """A pair that no longer needs its exception, or a key that left, goes."""
    known: dict[str, set[str]] = {}
    still_needed: set[tuple[str, str]] = set()
    for source, language, english, translated, checks in _sources():
        for key, text in english.items():
            known.setdefault(f"{source}:{key}", set()).add(language)
            other = translated.get(key)
            if other is not None and any(CHECKS[name](text, other) for name in checks):
                still_needed.add((f"{source}:{key}", language))
    stale = sorted((entry, language) for entry, languages in REWORDED.items() for language in languages if (entry, language) not in still_needed)
    assert not stale, f"REWORDED lists pairs that pass on their own or no longer exist: {stale}"
    assert set(REWORDED) <= set(known)


@pytest.mark.parametrize(
    ("english", "text", "check"),
    [
        ("Stop after this date. Ignored when 'Ends after' is set.", "Nach diesem Datum beenden.", "fewer sentences"),
        ("One step per line (e.g. Flip / Replace).", "Ein Schritt pro Zeile.", "fewer parentheses"),
        ("First.\n\nSecond.\n\n(Third.)", "Erstens.\n\nZweitens. (Drittens.)", "fewer paragraphs"),
        ("Click **Submit**. Use **Ignore**.", "Auf **Senden** klicken. Ignorieren nutzen.", "other bold markers"),
        ("Keep the receipts for 10 years.", "Belege aufbewahren.", "a number is missing"),
    ],
)
def test_each_check_sees_its_gap(english: str, text: str, check: str) -> None:
    assert CHECKS[check](english, text)


@pytest.mark.parametrize(
    ("english", "text"),
    [
        # an abbreviation in the English ends no sentence
        ("Default keeps the text (e.g. 'Overdue!'). Names help.", "Standard behält den Text (z. B. „Überfällig!“). Namen helfen."),
        # "task(s)" is no parenthesis to translate
        ("{count} task(s) defined.", "{count} Aufgaben definiert."),
        # full-width punctuation and brackets count
        ("Stop after this date. Ignored when set.", "在此日期后停止。已设置时忽略。"),
        ("Day of the month (1-31).", "每月的几号（1-31）。"),
        # a decimal comma, and the thousands as each language writes them
        ("Keep 1.5 m free; tanks over 3,200 l.", "1,5 m freihalten; Tanks über 3.200 l."),
        ("Tanks over 10,000 l.", "Réservoirs de plus de 10\u202f000 l."),
        # one sentence is never "fewer": a label may be reworded freely
        ("Loading chart data...", "Daten werden geladen"),
    ],
)
def test_no_check_fires_on_a_complete_text(english: str, text: str) -> None:
    assert [name for name, check in CHECKS.items() if check(english, text)] == []
