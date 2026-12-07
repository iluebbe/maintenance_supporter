"""The decisions of 2026-12-06 on what the code review had left open.

- H8, panel route: a one-time task with a sensor rule reads as sensor-based.
  The task dialog sends that type back on every save; the task stays a
  one-time task with its date, until the edit takes the date away or names
  another schedule.
- M15: the vacation preview also lists what falls due between today and the
  departure, and marks those rows.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.maintenance_supporter.config_flow import MaintenanceSupporterConfigFlow
from custom_components.maintenance_supporter.const import CONF_TASKS, DOMAIN
from custom_components.maintenance_supporter.helpers.schedule import normalize_task_storage, read_legacy_fields
from custom_components.maintenance_supporter.helpers.vacation import VacationState, compute_preview
from custom_components.maintenance_supporter.websocket.tasks_crud import ws_update_task

from .conftest import (
    TASK_ID_1,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)

TODAY_ENTRY = MaintenanceSupporterConfigFlow.MINOR_VERSION
_TRIGGER = {"type": "threshold", "entity_id": "sensor.level", "entity_ids": ["sensor.level"], "trigger_below": 10}


def _day(offset: int) -> str:
    return (dt_util.now().date() + timedelta(days=offset)).isoformat()


# ─── H8: the task dialog's save of a one-time task with a sensor rule ───────


def test_h8_sensor_based_with_the_date_keeps_the_task_one_time() -> None:
    due, later = _day(30), _day(45)
    stored = {"name": "Inspect", "schedule": {"kind": "one_time", "due_date": due}, "trigger_config": dict(_TRIGGER)}
    # What the dialog sends for an untouched schedule: the type the task reads
    # as, its date, and no interval.
    same = normalize_task_storage({**stored, "schedule_type": "sensor_based", "due_date": due, "interval_days": None, "interval_anchor": "completion"})
    assert same["schedule"] == {"kind": "one_time", "due_date": due}
    assert same["trigger_config"] == _TRIGGER
    assert read_legacy_fields(same)["due_date"] == due, "the dialog reads the date back from here"
    # A date changed in the dialog.
    moved = normalize_task_storage({**stored, "schedule_type": "sensor_based", "due_date": later, "interval_days": None})
    assert moved["schedule"] == {"kind": "one_time", "due_date": later}
    # A client that echoes the type alone.
    assert normalize_task_storage({**stored, "schedule_type": "sensor_based"})["schedule"] == {"kind": "one_time", "due_date": due}


def test_h8_removing_the_date_or_adding_an_interval_ends_it() -> None:
    due = _day(30)
    stored = {"name": "Inspect", "schedule": {"kind": "one_time", "due_date": due}, "trigger_config": dict(_TRIGGER)}
    removed = normalize_task_storage({**stored, "schedule_type": "sensor_based", "due_date": None, "interval_days": None})
    assert removed["schedule"] == {"kind": "manual"}, "the remove button sends null for the date"
    assert removed["trigger_config"] == _TRIGGER
    safety = normalize_task_storage({**stored, "schedule_type": "sensor_based", "due_date": None, "interval_days": 90})["schedule"]
    assert (safety["kind"], safety["every"]) == ("interval", 90)
    # An interval beside a date left in the message: the interval is the schedule.
    both = normalize_task_storage({**stored, "schedule_type": "sensor_based", "due_date": due, "interval_days": 90})["schedule"]
    assert (both["kind"], both["every"]) == ("interval", 90)
    # A sensor-based task that never was one-time gets no date from this rule.
    plain = {"name": "Inspect", "schedule": {"kind": "manual"}, "trigger_config": dict(_TRIGGER)}
    assert normalize_task_storage({**plain, "schedule_type": "sensor_based", "due_date": None})["schedule"] == {"kind": "manual"}


def _dialog_save(entry_id: str, **fields: Any) -> dict[str, Any]:
    """The task/update message of the panel's task dialog for a sensor-based
    task, as the command's schema hands it over."""
    raw = {
        "id": 1,
        "type": f"{DOMAIN}/task/update",
        "entry_id": entry_id,
        "task_id": TASK_ID_1,
        "name": "Inspect",
        "schedule_type": "sensor_based",
        "interval_days": None,
        "interval_anchor": "completion",
        "warning_days": 7,
        "trigger_config": dict(_TRIGGER),
        **fields,
    }
    out: dict[str, Any] = ws_update_task._ws_schema(raw)  # type: ignore[attr-defined]
    return out


async def _one_time_with_a_rule(hass: HomeAssistant, due: str) -> Any:
    hass.states.async_set("sensor.level", "50")
    task = build_task_data(name="Inspect", interval_days=None, trigger_config=dict(_TRIGGER))
    task.pop("schedule_type", None)
    task["schedule"] = {"kind": "one_time", "due_date": due}
    entry = make_object_entry(hass, tasks={TASK_ID_1: task}, minor_version=TODAY_ENTRY)
    await setup_integration(hass, make_global_entry(hass), entry)
    return entry


def _stored(hass: HomeAssistant, entry: Any) -> dict[str, Any]:
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    found: dict[str, Any] = live.data[CONF_TASKS][TASK_ID_1]
    return found


async def _send(hass: HomeAssistant, msg: dict[str, Any]) -> None:
    conn = make_ws_connection()
    await call_ws_handler(ws_update_task, hass, conn, msg)
    await hass.async_block_till_done()
    assert not conn.send_error.called, conn.send_error.call_args


async def test_h8_saving_the_dialog_keeps_the_date_of_a_one_time_task_with_a_rule(hass: HomeAssistant) -> None:
    due, later = _day(30), _day(45)
    entry = await _one_time_with_a_rule(hass, due)

    # Another field changed, the schedule left alone.
    await _send(hass, _dialog_save(entry.entry_id, due_date=due, notes="Checked the seal"))
    assert _stored(hass, entry)["schedule"] == {"kind": "one_time", "due_date": due}, "the save made it a manual task"
    assert _stored(hass, entry)["notes"] == "Checked the seal"
    assert _stored(hass, entry)["trigger_config"]["trigger_below"] == 10

    # The date moved in the dialog.
    await _send(hass, _dialog_save(entry.entry_id, due_date=later))
    assert _stored(hass, entry)["schedule"] == {"kind": "one_time", "due_date": later}

    # A date alone, as a script sends it.
    msg: dict[str, Any] = ws_update_task._ws_schema({"id": 1, "type": f"{DOMAIN}/task/update", "entry_id": entry.entry_id, "task_id": TASK_ID_1, "due_date": due})  # type: ignore[attr-defined]
    await _send(hass, msg)
    assert _stored(hass, entry)["schedule"] == {"kind": "one_time", "due_date": due}


@pytest.mark.parametrize(
    ("fields", "kind"),
    [
        ({"due_date": None}, "manual"),
        ({"due_date": None, "interval_days": 90, "interval_unit": "days"}, "interval"),
    ],
    ids=["date removed", "safety interval instead"],
)
async def test_h8_the_dialog_can_still_take_the_date_away(hass: HomeAssistant, fields: dict[str, Any], kind: str) -> None:
    entry = await _one_time_with_a_rule(hass, _day(30))
    await _send(hass, _dialog_save(entry.entry_id, **fields))
    schedule = _stored(hass, entry)["schedule"]
    assert schedule["kind"] == kind, schedule
    assert "due_date" not in schedule
    assert _stored(hass, entry)["trigger_config"]["trigger_below"] == 10


async def test_h8_another_type_still_replaces_a_one_time_schedule(hass: HomeAssistant) -> None:
    entry = await _one_time_with_a_rule(hass, _day(30))
    msg: dict[str, Any] = ws_update_task._ws_schema(  # type: ignore[attr-defined]
        {"id": 1, "type": f"{DOMAIN}/task/update", "entry_id": entry.entry_id, "task_id": TASK_ID_1, "schedule_type": "manual", "due_date": None, "trigger_config": None}
    )
    await _send(hass, msg)
    assert _stored(hass, entry)["schedule"] == {"kind": "manual"}


async def test_h8_an_interval_sent_without_a_type_is_still_a_new_schedule(hass: HomeAssistant) -> None:
    # As before the change: only a date, or nothing, leaves the task one-time.
    entry = await _one_time_with_a_rule(hass, _day(30))
    msg: dict[str, Any] = ws_update_task._ws_schema(  # type: ignore[attr-defined]
        {"id": 1, "type": f"{DOMAIN}/task/update", "entry_id": entry.entry_id, "task_id": TASK_ID_1, "interval_days": 30, "interval_unit": "days"}
    )
    await _send(hass, msg)
    schedule = _stored(hass, entry)["schedule"]
    assert (schedule["kind"], schedule.get("every")) == ("interval", 30), schedule


# ─── M15: what falls due before the departure ───────────────────────────────

_TODAY = date(2026, 6, 1)


def _trip(start: date = date(2026, 6, 10), end: date = date(2026, 6, 20)) -> VacationState:
    return VacationState(enabled=True, start=start, end=end, buffer_days=0)


def _interval_task(task_id: str, *, last: date, every: int, warning: int = 2) -> dict[str, Any]:
    return {
        "task_id": task_id,
        "entry_id": "e1",
        "object_name": "Pool",
        "task_name": task_id,
        "schedule_type": "time_based",
        "interval_days": every,
        "warning_days": warning,
        "last_performed": last.isoformat(),
    }


def _row(rows: list[dict[str, Any]], task_id: str) -> dict[str, Any]:
    found = [row for row in rows if row["task_id"] == task_id]
    assert len(found) == 1, f"{task_id}: {[row['task_id'] for row in rows]}"
    return found[0]


def test_m15_a_task_that_falls_due_before_the_departure_is_listed() -> None:
    tasks = [
        # Due 2026-06-06: due soon from the 4th, overdue from the 7th. Both before the 10th.
        _interval_task("before", last=date(2026, 5, 27), every=10),
        # Due 2026-06-15: within the trip.
        _interval_task("during", last=date(2026, 6, 5), every=10),
        # Due 2026-07-30: after the return.
        _interval_task("after", last=date(2026, 5, 31), every=60),
    ]
    rows = compute_preview(_trip(), tasks, today=_TODAY)
    assert {row["task_id"] for row in rows} == {"before", "during"}
    before = _row(rows, "before")
    assert before["events"] == [{"date": "2026-06-04", "status": "due_soon"}, {"date": "2026-06-07", "status": "overdue"}]
    assert before["before_departure"] is True
    during = _row(rows, "during")
    assert during["before_departure"] is False
    assert [event["date"] for event in during["events"]] == ["2026-06-13", "2026-06-16"]


def test_m15_due_soon_before_the_departure_and_overdue_within_the_trip_is_one_row_of_the_trip() -> None:
    # Due 2026-06-10: due soon from the 8th (before), overdue from the 11th (away).
    rows = compute_preview(_trip(), [_interval_task("edge", last=date(2026, 5, 31), every=10)], today=_TODAY)
    edge = _row(rows, "edge")
    assert edge["events"] == [{"date": "2026-06-11", "status": "overdue"}]
    assert edge["before_departure"] is False


def test_m15_a_task_due_soon_today_says_when_it_turns_overdue_before_the_departure() -> None:
    # Due 2026-06-02: due soon since 31.05., overdue from the 3rd.
    rows = compute_preview(_trip(), [_interval_task("now", last=date(2026, 5, 23), every=10)], today=_TODAY)
    now = _row(rows, "now")
    assert now["events"] == [{"date": "2026-06-01", "status": "due_soon"}, {"date": "2026-06-03", "status": "overdue"}]
    assert now["before_departure"] is True


def test_m15_a_task_that_turns_due_soon_today_is_listed_once() -> None:
    # Due 2026-06-03: due soon from today, overdue from the 4th.
    rows = compute_preview(_trip(), [_interval_task("today", last=date(2026, 5, 24), every=10)], today=_TODAY)
    assert _row(rows, "today")["events"] == [{"date": "2026-06-01", "status": "due_soon"}, {"date": "2026-06-04", "status": "overdue"}]


def test_m15_during_the_trip_nothing_is_before_the_departure() -> None:
    # The trip began on the 1st; today is the 5th. A task overdue since the 3rd is listed as of today.
    rows = compute_preview(_trip(start=date(2026, 6, 1)), [_interval_task("late", last=date(2026, 5, 23), every=10)], today=date(2026, 6, 5))
    late = _row(rows, "late")
    assert late["events"] == [{"date": "2026-06-05", "status": "overdue"}]
    assert late["before_departure"] is False


def test_m15_a_sensor_task_belongs_to_the_trip() -> None:
    task = {"task_id": "sensor", "entry_id": "e1", "object_name": "Pool", "task_name": "pH", "schedule_type": "sensor_based", "warning_days": 3, "interval_days": 30}
    rows = compute_preview(_trip(), [task], today=_TODAY)
    assert _row(rows, "sensor")["before_departure"] is False
