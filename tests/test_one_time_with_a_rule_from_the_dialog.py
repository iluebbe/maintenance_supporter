"""A one-time task with a sensor rule, made in the task dialog (2.127.0).

The new look's dialog keeps the date of a one-time task when a sensor rule
is added. It reads such a task as sensor-based, so it sends that type, and
beside it the date twice: flat (as before, which holds only for a task
stored as a one-time task already) and as the nested schedule, which is the
word that counts on a create and over any other stored schedule. These are
the messages the dialog sends, through the handlers' schemas."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.maintenance_supporter.config_flow import MaintenanceSupporterConfigFlow
from custom_components.maintenance_supporter.const import CONF_TASKS, DOMAIN
from custom_components.maintenance_supporter.websocket.tasks_crud import ws_create_task, ws_update_task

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


def _tasks(hass: HomeAssistant, entry: Any) -> dict[str, dict[str, Any]]:
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    found: dict[str, dict[str, Any]] = live.data[CONF_TASKS]
    return found


async def _object(hass: HomeAssistant, schedule: dict[str, Any] | None, **task_fields: Any) -> Any:
    hass.states.async_set("sensor.level", "50")
    tasks: dict[str, Any] = {}
    if schedule is not None:
        task = build_task_data(name="Inspect", **task_fields)
        task.pop("schedule_type", None)
        task["schedule"] = schedule
        tasks[TASK_ID_1] = task
    entry = make_object_entry(hass, tasks=tasks, minor_version=TODAY_ENTRY)
    await setup_integration(hass, make_global_entry(hass), entry)
    return entry


def _dialog_fields(due: str) -> dict[str, Any]:
    """What the dialog says about the schedule of a one-time task with a rule."""
    return {
        "name": "Inspect",
        "schedule_type": "sensor_based",
        "warning_days": 7,
        "trigger_config": dict(_TRIGGER),
        "schedule": {"kind": "one_time", "due_date": due},
    }


@pytest.mark.parametrize(
    "stored",
    [
        {"kind": "one_time", "due_date": "DUE"},
        {"kind": "interval", "every": 30, "unit": "days", "anchor": "completion"},
        {"kind": "manual"},
        {"kind": "weekdays", "weekdays": [0, 3]},
    ],
    ids=["one-time", "interval", "manual", "weekdays"],
)
async def test_a_rule_added_in_the_dialog_keeps_the_date(hass: HomeAssistant, stored: dict[str, Any]) -> None:
    """Whatever the task was stored as: the dialog's save of "a date and a
    sensor rule" stores a one-time task with that date and the rule."""
    due = _day(30)
    schedule = {k: (due if v == "DUE" else v) for k, v in stored.items()}
    entry = await _object(hass, schedule, interval_days=30 if stored["kind"] == "interval" else None)
    msg: dict[str, Any] = ws_update_task._ws_schema(  # type: ignore[attr-defined]
        {
            "id": 1,
            "type": f"{DOMAIN}/task/update",
            "entry_id": entry.entry_id,
            "task_id": TASK_ID_1,
            "interval_days": None,
            "interval_anchor": "completion",
            "due_date": due,
            **_dialog_fields(due),
        }
    )
    conn = make_ws_connection()
    await call_ws_handler(ws_update_task, hass, conn, msg)
    await hass.async_block_till_done()
    assert not conn.send_error.called, conn.send_error.call_args
    task = _tasks(hass, entry)[TASK_ID_1]
    assert task["schedule"] == {"kind": "one_time", "due_date": due}
    assert task["trigger_config"]["trigger_below"] == 10


async def test_a_new_task_with_a_date_and_a_rule(hass: HomeAssistant) -> None:
    """A create has no flat date from the dialog: the nested schedule alone
    says that the task is a one-time one."""
    due = _day(14)
    entry = await _object(hass, None)
    msg: dict[str, Any] = ws_create_task._ws_schema(  # type: ignore[attr-defined]
        {"id": 1, "type": f"{DOMAIN}/task/create", "entry_id": entry.entry_id, **_dialog_fields(due)}
    )
    conn = make_ws_connection()
    await call_ws_handler(ws_create_task, hass, conn, msg)
    await hass.async_block_till_done()
    assert not conn.send_error.called, conn.send_error.call_args
    (task,) = _tasks(hass, entry).values()
    assert task["schedule"] == {"kind": "one_time", "due_date": due}
    assert task["trigger_config"]["entity_id"] == "sensor.level"


async def test_the_flat_date_alone_is_not_enough_for_a_new_task(hass: HomeAssistant) -> None:
    """Why the dialog sends the nested schedule: with the flat fields only,
    a new sensor-based task has no date (and never had one)."""
    entry = await _object(hass, None)
    fields = _dialog_fields(_day(14))
    del fields["schedule"]
    msg: dict[str, Any] = ws_create_task._ws_schema(  # type: ignore[attr-defined]
        {"id": 1, "type": f"{DOMAIN}/task/create", "entry_id": entry.entry_id, **fields}
    )
    conn = make_ws_connection()
    await call_ws_handler(ws_create_task, hass, conn, msg)
    await hass.async_block_till_done()
    (task,) = _tasks(hass, entry).values()
    assert task["schedule"]["kind"] == "manual"
