"""Review 2026-12-06, the small Medium and Low findings.

- M1: a backslash in front of a host is a slash to the browser
- M2: an archive's file is as large as an upload may be; a damaged member
  is refused cleanly
- M3: a failing job of the morning pass does not stop the others
- M4: diagnostics leave out the newer user ids and free texts
- M7: "inf" and "nan" are no reading for the refresh's trigger check
- M13: a skip recorded as "missed" is the same tap after a reload
- M15: a due date on the calendar's last day does not fail the preview
- M17: a store file broken in both sections has its parts checked too
- M18: a pattern that comes round every few years, and a day that is none
- M19: a text file is read as far as it is kept
- M20: an infinite number of minutes; an options-flow form saved for a task
  that was deleted meanwhile
- L1: a reminder held all night is written once
- L3: the idle rule's days on the sensor and in list_tasks
- L4, L5: true as minutes, a digit int() cannot read, a dot after the cut,
  an imported part whose name is no text
- L6: Workday's excluded weekdays, and an entry that is switched off
"""

from __future__ import annotations

import hashlib
import io
import json
import zlib
from datetime import date, timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter import daily_jobs
from custom_components.maintenance_supporter.config_flow_options_global import parse_lead_days
from custom_components.maintenance_supporter.const import CONF_ADVANCED_CHECKLISTS, CONF_OBJECT, CONF_PARTS, CONF_TASKS, DOMAIN, HistoryEntryType, MaintenanceStatus, ScheduleType
from custom_components.maintenance_supporter.coordinator import _recorded_tap_age
from custom_components.maintenance_supporter.diagnostics import TO_REDACT
from custom_components.maintenance_supporter.helpers import doc_archive
from custom_components.maintenance_supporter.helpers.csv_handler import _csv_safe
from custom_components.maintenance_supporter.helpers.dates import local_date_from_iso, next_nth_weekday
from custom_components.maintenance_supporter.helpers.document_text import MAX_CHARS, STATUS_TEXT, extract_text_sync
from custom_components.maintenance_supporter.helpers.notification_manager import notification_key
from custom_components.maintenance_supporter.helpers.object_names import object_named
from custom_components.maintenance_supporter.helpers.sanitize import cap_quick_complete_defaults_field, sanitize_complete_when
from custom_components.maintenance_supporter.helpers.trigger_fallback import _numeric_entity_value
from custom_components.maintenance_supporter.helpers.url_safety import is_safe_url
from custom_components.maintenance_supporter.helpers.vacation import _events_from_next_due
from custom_components.maintenance_supporter.helpers.workday import (
    async_setup_business_days,
    build_provider_from_workday_options,
    is_business_day,
    set_business_day_provider,
)
from custom_components.maintenance_supporter.services import _trigger_target_and_unit
from custom_components.maintenance_supporter.storage import MaintenanceStore
from custom_components.maintenance_supporter.websocket.io import ws_import_json

from .conftest import (
    TASK_ID_1,
    assert_ws_success,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)
from .test_bug_audit_2026_10_16_t2 import TASK, _archive, _live, _setup, _task
from .test_notification_state_persist_quiet import _manager
from .test_options_flow import _mock_auth_users, _navigate_to_task_action
from .test_sensor_attributes import _get_sensor_state, _make_entry

# ─── M1 ─────────────────────────────────────────────────────────────────────


def test_m1_a_backslash_host_is_not_a_relative_address() -> None:
    assert not is_safe_url("//evil.example")
    assert not is_safe_url("/\\evil.example")
    assert not is_safe_url("\\\\evil.example")
    assert not is_safe_url("\\/evil.example")
    assert is_safe_url("/local/manual.pdf")
    assert is_safe_url("https://example.org/manual.pdf")


# ─── M2 ─────────────────────────────────────────────────────────────────────


def _one_file_archive(obj: dict[str, Any], content: bytes) -> bytes:
    digest = hashlib.sha256(content).hexdigest()
    document = {"id": "d1", "kind": "file", "hash": digest, "path": "Boiler/Manuals/m.pdf", "filename": "m.pdf", "mime": "application/pdf"}
    manifest = {"version": 2, "objects": [{"object_id": obj["id"], "object_name": obj["name"], "documents": [document]}]}
    archive: bytes = _archive({"Boiler/Manuals/m.pdf": content}, manifest)
    return archive


async def test_m2_a_file_in_an_archive_is_as_large_as_an_upload_may_be(hass: HomeAssistant) -> None:
    entry = await _setup(hass, {TASK: _task()})
    data = _one_file_archive(_live(hass, entry).data[CONF_OBJECT], b"%PDF-1.4 a manual of some length")
    with patch.object(doc_archive, "MAX_DOC_BYTES", 8):
        result = await doc_archive.import_documents_archive(hass, io.BytesIO(data))
    assert result.get("error", "").startswith("invalid archive"), result
    # Inside the limit it is restored as before.
    result = await doc_archive.import_documents_archive(hass, io.BytesIO(data))
    assert result["blobs_written"] == 1 and result["documents_created"] == 1


async def test_m2_a_damaged_member_is_refused_cleanly(hass: HomeAssistant) -> None:
    await _setup(hass, {TASK: _task()})
    data = _archive({}, {"version": 2, "objects": []})
    for broken in (zlib.error("Error -3 while decompressing data"), EOFError("compressed file ended early")):
        with patch("zipfile.ZipFile.open", side_effect=broken):
            result = await doc_archive.import_documents_archive(hass, io.BytesIO(data))
        assert result["error"].startswith("invalid archive"), result


# ─── M3 ─────────────────────────────────────────────────────────────────────


async def test_m3_a_failing_job_does_not_stop_the_morning_pass(hass: HomeAssistant) -> None:
    later = AsyncMock()
    with (
        patch.object(daily_jobs, "async_maybe_send_weekly_digest", AsyncMock(side_effect=RuntimeError("a task that cannot be read"))),
        patch.object(daily_jobs, "async_maybe_send_warranty_reminders", later),
        patch.object(daily_jobs, "async_check_part_expiry_and_notify", later),
        patch.object(daily_jobs, "async_maybe_send_lead_reminders", later),
    ):
        await daily_jobs._weekly_digest_tick(hass, None)
    assert later.await_count == 3, "the jobs after the failing one did not run"
    assert await daily_jobs._pass_record(hass).async_last_day() == dt_util.now().date().isoformat(), "the day was not marked"


# ─── M4 ─────────────────────────────────────────────────────────────────────


def test_m4_diagnostics_leave_out_the_newer_ids_and_free_texts() -> None:
    newer = {"weekday_assignees", "todo_person_lists", "notify_extra_data", "notification_texts", "part_search_url_template"}
    assert newer <= TO_REDACT, sorted(newer - TO_REDACT)


# ─── M7 ─────────────────────────────────────────────────────────────────────


def test_m7_inf_and_nan_are_no_reading() -> None:
    def reading(state: str, **attributes: Any) -> float | None:
        entity = SimpleNamespace(state=state, attributes=attributes)
        return _numeric_entity_value(lambda _entity_id: entity, "sensor.filter", "left" if attributes else None)

    assert reading("12.5") == 12.5
    assert reading("inf") is None
    assert reading("-inf") is None
    assert reading("nan") is None
    assert reading("ok", left="inf") is None
    assert reading("ok", left=3) == 3.0


# ─── M13 ────────────────────────────────────────────────────────────────────


def test_m13_a_skip_recorded_as_missed_is_the_same_tap() -> None:
    now = dt_util.utcnow()
    before = now + timedelta(seconds=1)
    stamp = lambda seconds: (now - timedelta(seconds=seconds)).isoformat()  # noqa: E731
    missed = {"history": [{"type": HistoryEntryType.MISSED, "timestamp": stamp(5)}]}
    age = _recorded_tap_age(missed, HistoryEntryType.SKIPPED, before)
    assert age is not None and 4 <= age < 30, "the second tap skipped another cycle"
    # The missed entry is the newest: a completion before it is not the tap
    # a completion now would repeat.
    both = {"history": [{"type": HistoryEntryType.COMPLETED, "timestamp": stamp(20)}, {"type": HistoryEntryType.MISSED, "timestamp": stamp(5)}]}
    assert _recorded_tap_age(both, HistoryEntryType.COMPLETED, before) is None
    # A plain skip, and a completion, as before.
    assert _recorded_tap_age({"history": [{"type": HistoryEntryType.SKIPPED, "timestamp": stamp(5)}]}, HistoryEntryType.SKIPPED, before) is not None
    assert _recorded_tap_age(missed, HistoryEntryType.COMPLETED, before) is None


# ─── M15 ────────────────────────────────────────────────────────────────────


def test_m15_the_last_day_of_the_calendar_does_not_fail_the_preview() -> None:
    today = dt_util.now().date()
    start, end = today + timedelta(days=10), today + timedelta(days=20)
    assert _events_from_next_due(date.max, 3, today, start, end) == []
    # A due date inside the window is found as before.
    events = _events_from_next_due(start + timedelta(days=5), 3, today, start, end)
    assert [event.status for event in events] == ["due_soon", "overdue"]


# ─── M17 ────────────────────────────────────────────────────────────────────


def test_m17_a_file_broken_in_both_sections_has_its_parts_checked() -> None:
    assert MaintenanceStore._sanitize_loaded({"tasks": "corrupt", "parts": "corrupt"})["parts"] == {}
    kept = MaintenanceStore._sanitize_loaded({"tasks": [], "parts": {"p1": {"stock": 2}, "p2": "corrupt"}})
    assert kept["tasks"] == {} and kept["parts"] == {"p1": {"stock": 2}}


# ─── M18 ────────────────────────────────────────────────────────────────────


def test_m18_a_pattern_that_comes_round_every_few_years() -> None:
    # The fifth Monday of April: 2024-04-29, then 2029-04-30.
    assert next_nth_weekday(date(2024, 4, 29), 5, 0, (4,), inclusive=False) == date(2029, 4, 30)
    # The fifth Sunday of February needs a leap year that starts the month on one.
    assert next_nth_weekday(date(2026, 1, 1), 5, 6, (2,), inclusive=True) == date(2032, 2, 29)


def test_m18_only_a_day_that_exists_is_a_date() -> None:
    assert local_date_from_iso("2026-99-99") is None
    assert local_date_from_iso("2026-12-06 around noon") == "2026-12-06"
    assert local_date_from_iso("2026-12-06") == "2026-12-06"


# ─── M20 ────────────────────────────────────────────────────────────────────


def test_m20_an_infinite_number_of_minutes_is_none() -> None:
    rule = sanitize_complete_when({"entity_id": "binary_sensor.door", "to_state": "on", "for_minutes": float("inf")})
    assert rule is not None and "for_minutes" not in rule
    rule = sanitize_complete_when({"entity_id": "binary_sensor.door", "to_state": "on", "for_minutes": 5})
    assert rule is not None and rule["for_minutes"] == 5


# ─── L1 ─────────────────────────────────────────────────────────────────────


async def test_l1_a_reminder_held_all_night_is_written_once(hass: HomeAssistant) -> None:
    nm, _sent = _manager(hass)
    key = notification_key("e1", "t1", MaintenanceStatus.OVERDUE)
    facts = {"entry_id": "e1", "task_id": "t1", "task_name": "x", "object_name": "Obj", "status": MaintenanceStatus.OVERDUE, "days_until_due": -1}
    with patch.object(nm, "_dirty") as dirty:
        nm._hold_for_quiet_end(key, dict(facts))
        assert dirty.call_count == 1
        for _refresh in range(3):
            nm._hold_for_quiet_end(key, dict(facts))
        assert dirty.call_count == 1, "every refresh of the night wrote the same hold again"
        nm._hold_for_quiet_end(key, {**facts, "days_until_due": -2})
        assert dirty.call_count == 2, "a hold that says something new is written"


# ─── L3 ─────────────────────────────────────────────────────────────────────


async def test_l3_the_idle_rule_names_its_days(hass: HomeAssistant, global_config_entry: MockConfigEntry) -> None:
    hass.states.async_set("sensor.pump", "12")
    trigger = {"type": "idle", "entity_id": "sensor.pump", "trigger_idle_days": 14}
    task = build_task_data(task_id=TASK_ID_1, schedule_type=ScheduleType.SENSOR_BASED, trigger_config=trigger)
    entry = _make_entry(hass, task, unique_id="idle_attrs")
    await setup_integration(hass, global_config_entry, entry)
    attrs = _get_sensor_state(hass, entry).attributes
    assert attrs["trigger_type"] == "idle"
    assert attrs["trigger_idle_days"] == 14
    # list_tasks: the limit in days, not the watched entity's unit.
    hass.states.async_set("sensor.pump", "12", {"unit_of_measurement": "L"})
    assert _trigger_target_and_unit(hass, trigger) == (14, "d")
    assert _trigger_target_and_unit(hass, {"type": "threshold", "entity_id": "sensor.pump", "trigger_above": 5}) == (5, "L")


# ─── L4 / L5 ────────────────────────────────────────────────────────────────


def test_l4_true_is_no_number_of_minutes() -> None:
    task: dict[str, Any] = {"quick_complete_defaults": {"duration": True, "cost": 2.5}}
    cap_quick_complete_defaults_field(task)
    assert task["quick_complete_defaults"] == {"cost": 2.5}
    task = {"quick_complete_defaults": {"duration": 20}}
    cap_quick_complete_defaults_field(task)
    assert task["quick_complete_defaults"] == {"duration": 20}


def test_l5_a_digit_int_cannot_read_is_refused_not_raised() -> None:
    assert parse_lead_days("14, 3, 0") == [14, 3, 0]
    assert parse_lead_days("3\u00b2") is None  # superscript two: isdigit says yes, int() no
    assert parse_lead_days("\u0663") is None  # an Arabic-Indic three: one way to write a number, as before only ASCII is read
    assert parse_lead_days("400") is None


def test_l5_a_cut_name_ends_with_no_dot() -> None:
    cut = doc_archive._safe_part("a" * 79 + ".manual", "file")
    assert cut == "a" * 79
    assert doc_archive._safe_part("Boiler manual.", "file") == "Boiler manual"
    assert doc_archive._safe_part("...", "file") == "file"


# ─── L6 ─────────────────────────────────────────────────────────────────────


def test_l6_a_weekday_under_excludes_is_no_working_day() -> None:
    every_day = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
    provider = build_provider_from_workday_options({"workdays": every_day, "excludes": ["sat", "sun"]})
    assert provider is not None
    assert provider(date(2027, 7, 30)) is True  # Friday
    assert provider(date(2027, 7, 31)) is False  # Saturday
    assert provider(date(2027, 8, 1)) is False  # Sunday
    # Nothing left to work on: the plain rule.
    assert build_provider_from_workday_options({"workdays": ["sat"], "excludes": ["sat"]}) is None


async def test_l6_a_workday_entry_switched_off_is_not_followed(hass: HomeAssistant) -> None:
    from homeassistant.config_entries import ConfigEntryDisabler

    try:
        MockConfigEntry(
            domain="workday", title="Off", data={}, options={"workdays": ["sat", "sun"], "excludes": []}, disabled_by=ConfigEntryDisabler.USER
        ).add_to_hass(hass)
        await async_setup_business_days(hass)
        assert is_business_day(date(2027, 7, 30)) is True, "a Friday: the disabled entry's weekend-only week was followed"
        MockConfigEntry(domain="workday", title="On", data={}, options={"workdays": ["sat", "sun"], "excludes": []}).add_to_hass(hass)
        await async_setup_business_days(hass)
        assert is_business_day(date(2027, 7, 30)) is False
        assert is_business_day(date(2027, 7, 31)) is True
    finally:
        set_business_day_provider(None)


# ─── M19 / L5 (import) ──────────────────────────────────────────────────────


def test_m19_a_text_file_is_read_as_far_as_it_is_kept(tmp_path: Path) -> None:
    notes = tmp_path / "notes.txt"
    notes.write_bytes(b"pump " * (MAX_CHARS * 2))
    read: list[int] = []
    real_open = Path.open

    def opened(self: Path, *args: Any, **kwargs: Any) -> Any:
        handle = real_open(self, *args, **kwargs)
        real_read = handle.read
        handle.read = lambda size=-1: (read.append(size), real_read(size))[1]  # type: ignore[method-assign]
        return handle

    with patch.object(Path, "read_bytes", side_effect=AssertionError("the whole file was read")), patch.object(Path, "open", opened):
        result = extract_text_sync(notes, "text/plain")
    assert result["status"] == STATUS_TEXT and result["chars"] == MAX_CHARS
    assert read == [MAX_CHARS * 4]


async def test_l5_an_imported_part_whose_name_is_no_text_is_left_out(hass: HomeAssistant) -> None:
    await setup_integration(hass, make_global_entry(hass))
    lathe = {
        "entry_id": "old-lathe",
        "object": {"name": "Lathe"},
        "parts": [{"id": "p-1", "name": 5}, {"id": "p-2", "name": ["Oil"]}, {"id": "p-3", "name": "Oil"}],
        "tasks": [{"name": "Grease spindle", "interval_days": 30}],
    }
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": f"{DOMAIN}/json/import", "json_content": json.dumps({"objects": [lathe]})})
    await hass.async_block_till_done()
    assert assert_ws_success(conn)["created"] == 1, "the whole object was left out"
    entry = object_named(hass, "Lathe")
    assert entry is not None
    assert [part["name"] for part in entry.data[CONF_PARTS].values()] == ["Oil"]


def test_l5_a_formula_behind_a_line_break_is_neutralised() -> None:
    assert _csv_safe("\n=SUM(A1)") == "\t\n=SUM(A1)"
    assert _csv_safe("\r\n@cmd") == "\t\r\n@cmd"
    assert _csv_safe("=SUM(A1)") == "\t=SUM(A1)"
    assert _csv_safe("Oil\n=5 l") == "Oil\n=5 l"
    assert _csv_safe(" - a note") == " - a note"
    assert _csv_safe("\n") == "\n"


# ─── M20: a form of the options flow, saved for a task that is gone ─────────

_FORMS = {
    "edit_task": {"name": "Filter Cleaning", "type": "cleaning", "warning_days": 7, "enabled": True},
    "edit_checklist": {"checklist_text": "Open the cover\nSwap the filter", "go_back": False},
    "edit_phases": {"phases_text": "Flip blades\nReplace blades", "go_back": False},
    "remove_trigger": {"confirm": True},
}


@pytest.mark.parametrize("step", sorted(_FORMS))
async def test_m20_a_form_saved_for_a_deleted_task_does_not_bring_it_back(hass: HomeAssistant, step: str) -> None:
    """The form is open; the task is deleted in the panel; the form is
    saved. It wrote a task made of the form's fields under the old id."""
    _mock_auth_users(hass)
    hass.states.async_set("sensor.pump_hours", "12")
    trigger = {"type": "threshold", "entity_id": "sensor.pump_hours", "entity_ids": ["sensor.pump_hours"], "trigger_above": 50}
    task = build_task_data(task_id=TASK_ID_1, name="Service", trigger_config=trigger)
    other = build_task_data(task_id="b" * 32, name="Other")
    obj = make_object_entry(hass, tasks={TASK_ID_1: task, "b" * 32: other}, name="Pump", uid="m20gone")
    glob = make_global_entry(hass)
    await setup_integration(hass, glob, obj)
    hass.config_entries.async_update_entry(glob, options={**(glob.options or glob.data), CONF_ADVANCED_CHECKLISTS: True})
    await hass.async_block_till_done()
    result, task_id = await _navigate_to_task_action(hass, glob, obj, skip_setup=True)
    assert task_id == TASK_ID_1
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": step})
    assert result["step_id"] == step

    left = {tid: data for tid, data in obj.data[CONF_TASKS].items() if tid != TASK_ID_1}
    hass.config_entries.async_update_entry(obj, data={**obj.data, CONF_TASKS: left})  # deleted elsewhere
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input=_FORMS[step])
    assert result["type"] == FlowResultType.ABORT and result["reason"] == "task_gone", result
    assert set(obj.data[CONF_TASKS]) == {"b" * 32}, "the task came back from the form"
