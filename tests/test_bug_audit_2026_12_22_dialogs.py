"""Bug audit 2026-12-22, D1 / T1: the messages the task dialog now sends for a
task with a sensor rule keep the schedule beside the rule."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.core import HomeAssistant

from custom_components.maintenance_supporter.const import CONF_TASKS
from custom_components.maintenance_supporter.websocket.objects import ws_create_object
from custom_components.maintenance_supporter.websocket.tasks import ws_create_task, ws_update_task

from .conftest import assert_ws_success, call_ws_handler, make_global_entry, make_ws_connection, setup_integration

RULE = {"type": "threshold", "entity_id": "sensor.x", "entity_ids": ["sensor.x"], "trigger_above": 5}
SEASON = {"season_months": [4, 5], "ends": {"count": 6}}


@pytest.mark.parametrize(
    ("message", "stored"),
    [
        (
            {"interval_days": 14, "interval_unit": "days", "interval_anchor": "completion", "schedule": {"kind": "interval", **SEASON}},
            {"kind": "interval", "every": 14, **SEASON},
        ),
        ({"interval_days": None, "schedule": {"kind": "weekdays", "weekdays": [0], "offset": 1}}, {"kind": "weekdays", "weekdays": [0], "offset": 1}),
    ],
)
async def test_the_dialogs_message_keeps_the_schedule_beside_a_rule(
    hass: HomeAssistant, message: dict[str, Any], stored: dict[str, Any]
) -> None:
    hass.states.async_set("sensor.x", "1")
    await setup_integration(hass, make_global_entry(hass))
    conn = make_ws_connection()
    await call_ws_handler(ws_create_object, hass, conn, {"id": 1, "type": "maintenance_supporter/object/create", "name": "Pump"})
    entry_id = assert_ws_success(conn)["entry_id"]
    await hass.async_block_till_done()

    def schedule(task_id: str) -> dict[str, Any]:
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
        task = entry.data[CONF_TASKS][task_id]
        assert task["trigger_config"]["type"] == "threshold"
        return {k: task["schedule"].get(k) for k in stored}

    # interval_days: null is what an edit sends; a create leaves the key out.
    created = {k: v for k, v in message.items() if v is not None}
    base = {"entry_id": entry_id, "name": "Descale", "schedule_type": "sensor_based", "trigger_config": RULE}
    conn = make_ws_connection()
    await call_ws_handler(ws_create_task, hass, conn, {"id": 2, "type": "maintenance_supporter/task/create", **base, **created})
    task_id = assert_ws_success(conn)["task_id"]
    await hass.async_block_till_done()
    assert schedule(task_id) == stored

    conn = make_ws_connection()
    await call_ws_handler(
        ws_update_task,
        hass,
        conn,
        {"id": 3, "type": "maintenance_supporter/task/update", "task_id": task_id, "due_date": None, "notes": "x", **base, **message},
    )
    assert_ws_success(conn)
    await hass.async_block_till_done()
    assert schedule(task_id) == stored
