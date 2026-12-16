"""The notification and calendar texts, shipped as JSON and read off the loop.

They were two dict literals in ``notification_manager.py`` and ``calendar.py``.
They are ``data/notification_strings/<language>.json`` and
``data/calendar_strings/<language>.json`` now (``helpers/string_tables.py``).

Reading a file blocks, and both tables are read in the event loop once the
integration runs, so the setup path has to read them in the executor first.
Home Assistant warns about a file read in the loop, but not under pytest: its
detection leaves ``open`` and ``Path.read_text`` alone in tests
(``block_async_io``, ``skip_for_tests``). The first test here therefore does
what that detection does, for these files: it wraps ``Path.read_text`` and
notes the thread of every read.
"""

from __future__ import annotations

import json
import logging
import threading
from datetime import timedelta
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.maintenance_supporter import calendar as calendar_module
from custom_components.maintenance_supporter.const import (
    CONF_QUIET_HOURS_ENABLED,
    DOMAIN,
    NOTIFICATION_MANAGER_KEY,
    MaintenanceStatus,
)
from custom_components.maintenance_supporter.helpers import notification_manager, string_tables
from custom_components.maintenance_supporter.helpers.i18n import format_text
from custom_components.maintenance_supporter.helpers.string_tables import StringTable, async_load

from .conftest import TASK_ID_1, build_task_data, make_global_entry, make_object_entry, setup_integration
from .test_i18n import _FRONTEND_LANGUAGES

TABLES = ("notification_strings", "calendar_strings")


def _watch_reads(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, str, bool]]:
    """``(table, file, in the event loop)`` for every read of a table file
    from here on. Call it in the event loop's thread."""
    loop_thread = threading.get_ident()
    reads: list[tuple[str, str, bool]] = []
    read_text = Path.read_text

    def watched(self: Path, *args: Any, **kwargs: Any) -> str:
        if self.parent.parent == string_tables.DATA_DIR and self.parent.name in TABLES:
            reads.append((self.parent.name, self.name, threading.get_ident() == loop_thread))
        return read_text(self, *args, **kwargs)

    monkeypatch.setattr(Path, "read_text", watched)
    return reads


def _cold(monkeypatch: pytest.MonkeyPatch) -> None:
    """Both tables as a new process has them: nothing read yet."""
    monkeypatch.setattr(notification_manager._NOTIFICATION_STRINGS, "_languages", None)
    monkeypatch.setattr(calendar_module._CAL_STRINGS, "_languages", None)


# ─── the setup path ──────────────────────────────────────────────────────


async def test_setup_reads_both_tables_in_the_executor(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    """From a cold cache: set the integration up, send one reminder and build
    one calendar event. Every file is read once, and none in the loop."""
    _cold(monkeypatch)
    reads = _watch_reads(monkeypatch)
    hass.config.language = "de"
    global_entry = make_global_entry(hass, notifications_enabled=True, notify_service="notify.test", extra_data={CONF_QUIET_HOURS_ENABLED: False})
    last_done = (dt_util.now().date() - timedelta(days=10)).isoformat()
    task = build_task_data(task_id=TASK_ID_1, name="Clean filter", interval_days=30, last_performed=last_done)
    obj = make_object_entry(hass, tasks={TASK_ID_1: task}, name="Dishwasher", unique_id="ms_string_tables")
    sent = AsyncMock()
    hass.services.async_register("notify", "test", sent)

    await setup_integration(hass, global_entry, obj)

    assert notification_manager._NOTIFICATION_STRINGS.loaded, "the notification manager's load reads its texts"
    assert calendar_module._CAL_STRINGS.loaded, "the calendar platform's setup reads its texts"
    expected = {(table, f"{language}.json") for table in TABLES for language in _FRONTEND_LANGUAGES}
    assert {(table, name) for table, name, _in_loop in reads} == expected
    assert len(reads) == len(expected), "each file once"

    # one reminder, written by the manager the setup made
    await hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY].async_task_status_changed(
        entry_id=obj.entry_id, task_id=TASK_ID_1, task_name="Clean filter", object_name="Dishwasher", new_status=MaintenanceStatus.OVERDUE, days_until_due=-3
    )
    await hass.async_block_till_done()
    push = sent.call_args[0][0].data
    assert push["title"] == "Wartung überfällig!"
    assert push["message"].startswith("Clean filter für Dishwasher ist 3 Tag(e) überfällig!")

    # one calendar event, built by the entity the setup added
    now = dt_util.now()
    events = await hass.data[DOMAIN]["_calendar_entity"].async_get_events(hass, now, now + timedelta(days=60))
    assert len(events) == 1
    assert events[0].description == f"Typ: Reinigung\nIntervall: 30 Tage\nZuletzt durchgeführt: {last_done}"

    assert len(reads) == len(expected), "nothing was read again"
    assert not [(table, name) for table, name, in_loop in reads if in_loop], "a table file was read in the event loop"


async def test_async_load_reads_a_table_once(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    reads = _watch_reads(monkeypatch)
    table = StringTable("calendar_strings")
    other = StringTable("notification_strings")
    assert not table.loaded

    await async_load(hass, table)
    assert table.loaded and not other.loaded, "only the tables that were named"
    assert len(reads) == len(_FRONTEND_LANGUAGES) and not any(in_loop for _table, _name, in_loop in reads)

    await async_load(hass, table, other)
    assert other.loaded
    assert len(reads) == 2 * len(_FRONTEND_LANGUAGES), "the loaded one is not read again"
    assert not any(in_loop for _table, _name, in_loop in reads)
    assert table["de"]["type"] == "Typ" and other["fr"]["overdue_title"] == "Maintenance en retard !"


# ─── asked before anything loaded it ─────────────────────────────────────


def test_a_cold_table_reads_itself_when_asked(monkeypatch: pytest.MonkeyPatch) -> None:
    """A formatter called without any setup (a unit test, a script): the
    table reads its files then. No event loop runs here."""
    _cold(monkeypatch)
    assert notification_manager._notif_t("overdue_title", "de") == "Wartung überfällig!"
    assert notification_manager._notif_t("overdue_message", "en", task="Filter", object="Pump", days="2") == "Filter for Pump is 2 day(s) overdue!"
    assert calendar_module._cal_t("interval_days", "de", days="30") == "30 Tage"
    assert notification_manager._NOTIFICATION_STRINGS.loaded and calendar_module._CAL_STRINGS.loaded


@pytest.mark.parametrize("name", TABLES)
def test_every_way_of_reading_a_table_loads_it(name: str) -> None:
    languages = set(_FRONTEND_LANGUAGES)
    assert set(StringTable(name)) == languages
    assert len(StringTable(name)) == len(languages)
    assert "de" in StringTable(name) and "xx" not in StringTable(name)
    assert StringTable(name).get("xx") is None
    assert StringTable(name)["en"] == StringTable(name).get("en")
    assert set(StringTable(name).keys()) == languages
    with pytest.raises(KeyError):
        StringTable(name)["xx"]


def test_a_loaded_table_is_not_read_again(monkeypatch: pytest.MonkeyPatch) -> None:
    reads = _watch_reads(monkeypatch)
    table = StringTable("calendar_strings")
    table.load()
    seen = len(reads)
    assert seen == len(_FRONTEND_LANGUAGES)
    table.load()
    assert table["de"]["never"] == "Nie" and "sv" in table and len(table) == seen
    assert len(reads) == seen


# ─── the files ───────────────────────────────────────────────────────────


@pytest.mark.parametrize("name", TABLES)
def test_one_file_per_language_and_nothing_else(name: str) -> None:
    folder = string_tables.DATA_DIR / name
    assert {path.name for path in folder.iterdir()} == {f"{language}.json" for language in _FRONTEND_LANGUAGES}


@pytest.mark.parametrize("name", TABLES)
def test_a_file_is_one_flat_object_of_texts(name: str) -> None:
    """What the loader takes as it is: UTF-8 without a byte order mark, one
    object, a text per key, no key twice (``json`` keeps the last one and
    says nothing)."""
    table = StringTable(name)
    files = sorted((string_tables.DATA_DIR / name).glob("*.json"))
    assert files
    for path in files:
        raw = path.read_bytes()
        assert not raw.startswith(b"\xef\xbb\xbf"), path.name
        pairs: list[tuple[str, Any]] = []

        def keep(items: list[tuple[str, Any]], into: list[tuple[str, Any]] = pairs) -> dict[str, Any]:
            into.extend(items)
            return dict(items)

        data = json.loads(raw.decode("utf-8"), object_pairs_hook=keep)
        assert isinstance(data, dict) and data, path.name
        assert all(isinstance(value, str) and value for value in data.values()), path.name
        assert len(pairs) == len(data), f"{path.name} names a key twice"
        assert table[path.stem] == data, "the table is the files, unchanged"
        assert list(table[path.stem]) == list(data), "and in their order"


def test_a_file_that_cannot_be_read_costs_its_language_only(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture) -> None:
    folder = tmp_path / "some_strings"
    folder.mkdir()
    (folder / "en.json").write_text('{"due": "Due {day}", "count": 3}', encoding="utf-8")
    (folder / "de.json").write_text('{"due": "Fällig', encoding="utf-8")
    (folder / "fr.json").write_text('["due"]', encoding="utf-8")
    (folder / "notes.txt").write_text("not a language", encoding="utf-8")
    monkeypatch.setattr(string_tables, "DATA_DIR", tmp_path)

    with caplog.at_level(logging.WARNING, logger=string_tables.__name__):
        table = StringTable("some_strings")
        assert dict(table) == {"en": {"due": "Due {day}", "count": "3"}}
    assert [record.args for record in caplog.records] == [(folder / "de.json",), (folder / "fr.json",)], "each broken file is named, once"
    assert format_text(table, "de", "due", day="Monday") == "Due Monday", "its language reads English"


def test_a_missing_folder_is_an_empty_table_looked_for_once(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture) -> None:
    monkeypatch.setattr(string_tables, "DATA_DIR", tmp_path)
    table = StringTable("gone_strings")
    with caplog.at_level(logging.WARNING, logger=string_tables.__name__):
        assert len(table) == 0 and table.loaded
        assert list(table) == [] and "en" not in table
    assert [record.args for record in caplog.records] == [(tmp_path / "gone_strings",)], "said once, not on every text"
    assert format_text(table, "de", "due_soon_title") == "due_soon_title"
