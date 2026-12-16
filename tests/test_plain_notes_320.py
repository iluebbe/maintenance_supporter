"""Notes without their Markdown marks where there is one line for them (D#320).

A completion's note and a part's notes are drawn as Markdown in the panel now.
The activity log and a spoken answer have no room for a list: they get the
words. The function has a twin in the frontend, both held to one fixture.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from custom_components.maintenance_supporter.helpers.plain_notes import notes_plain_text
from custom_components.maintenance_supporter.logbook import _detail_suffix

_VECTORS = json.loads(
    (
        Path(__file__).resolve().parent.parent
        / "custom_components"
        / "maintenance_supporter"
        / "frontend-src"
        / "__tests__"
        / "fixtures"
        / "plain-notes-vectors.json"
    ).read_text(encoding="utf-8")
)["vectors"]


@pytest.mark.parametrize(("notes", "plain"), _VECTORS)
def test_plain_text_agrees_with_the_frontend(notes: str, plain: str) -> None:
    assert notes_plain_text(notes) == plain


def test_no_notes_is_no_text() -> None:
    assert notes_plain_text(None) == ""


def test_the_activity_log_names_the_words() -> None:
    data = {"cost": 12.5, "notes": "**Seal** replaced:\n- order [a new one](https://example.com/seal)"}
    assert _detail_suffix(data) == " — 12.5, Seal replaced: order a new one"
