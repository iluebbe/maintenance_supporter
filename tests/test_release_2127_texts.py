"""Wording rules decided before the 2.127.0 release, in every language.

Each of them was one text that read wrong in one language and held for
every language once looked at.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from .test_i18n import _FRONTEND_LANGUAGES

_COMPONENT = Path(__file__).parent.parent / "custom_components" / "maintenance_supporter"
LOCALES = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted((_COMPONENT / "frontend-src" / "locales").glob("*.json"))}
STRINGS = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted((_COMPONENT / "data" / "notification_strings").glob("*.json"))}


def test_every_language_is_there() -> None:
    assert set(LOCALES) == _FRONTEND_LANGUAGES


@pytest.mark.parametrize("lang", sorted(LOCALES))
def test_postpone_and_snooze_are_two_words(lang: str) -> None:
    """They stand below each other in the task menu. One moves the due date,
    the other mutes the reminders."""
    texts = LOCALES[lang]
    assert texts["postpone"].casefold() != texts["snooze"].casefold()
    assert texts["postponed"].casefold() != texts["snoozed"].casefold()


@pytest.mark.parametrize("lang", sorted(STRINGS))
def test_the_phones_snooze_is_not_the_panels_postpone(lang: str) -> None:
    """A reminder's button mutes; the panel's Postpone moves the due date."""
    assert STRINGS[lang]["action_snooze"].casefold() != LOCALES[lang.lower()]["postpone"].casefold()


@pytest.mark.parametrize("lang", sorted(LOCALES))
def test_a_dialogs_button_has_no_ellipsis(lang: str) -> None:
    """"Replace…" opens the dialog, "Replace" in it does it; the menu adds
    the ellipsis itself."""
    for key in ("replace_object", "postpone"):
        assert not LOCALES[lang][key].endswith(("…", "...")), key


@pytest.mark.parametrize("lang", sorted(LOCALES))
def test_the_delete_question_names_the_object(lang: str) -> None:
    assert "{name}" in LOCALES[lang]["delete_object_confirm"]


@pytest.mark.parametrize("lang", sorted(LOCALES))
def test_one_of_something_has_its_own_text(lang: str) -> None:
    texts = LOCALES[lang]
    for key in ("archived", "completed", "moved", "paused", "resumed", "updated", "objects_archived", "objects_deleted", "objects_area", "delete_objects_confirm"):
        one = texts[f"bulk_{key}_one"]
        assert "1" in one and "{" not in one, f"{key}: {one}"
    assert "1" in texts["beta_search_tasks_one"]


@pytest.mark.parametrize("lang", sorted(LOCALES))
def test_the_safety_interval_does_not_start_with_or(lang: str) -> None:
    """It is the first row of a task's rules."""
    text = LOCALES[lang]["beta_rules_safety_any"]
    assert "{interval}" in text
    assert text.split()[0].casefold() not in {"or", "oder", "o", "ou", "oppure", "nebo", "alebo", "eller", "tai", "vagy", "of", "lub", "или", "або", "या", "또는"}
    assert not text.startswith(("または", "或", "Ya da"))


def test_the_german_panel_says_du() -> None:
    import re

    formal = {k: v for k, v in LOCALES["de"].items() if re.search(r"(?<![.:(–—] )(?<!^)\b(Sie|Ihnen|Ihre[mnrs]?|Ihr)\b", v)}
    assert not formal
