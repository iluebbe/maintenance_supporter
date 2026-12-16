"""An adopted problem sensor whose problem is on already triggers its task.

Browser walkthrough 2026-12-13: the adopt dialog lists a sensor that reads
on as "active" and promises tasks that trigger while the problem is on. The
rule counts a change to "on"; set up on a sensor that already read on it
saw none, so the task read OK until the problem went away and came back,
while its own timeline said "triggered, still open".

The adoption now leaves "off" on record as the state before (the rule's
restart path, #254, counts the change on its first look), and only for a
sensor that reads on.
"""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import CONF_OBJECT, CONF_TASKS, DOMAIN, GLOBAL_UNIQUE_ID
from custom_components.maintenance_supporter.helpers.problem_sensors import adoption_runtime

from .conftest import build_global_entry_data, call_ws_handler, make_ws_connection, setup_integration

ENTITY = "binary_sensor.printer_problem"


@pytest.fixture
def global_entry(hass: HomeAssistant) -> MockConfigEntry:
    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Maintenance Supporter",
        data=build_global_entry_data(),
        source="user",
        unique_id=GLOBAL_UNIQUE_ID,
    )
    entry.add_to_hass(hass)
    return entry


def _sensor(hass: HomeAssistant, state: str) -> None:
    hass.states.async_set(ENTITY, state, {"device_class": "problem", "friendly_name": "Printer problem"})


async def _adopt(hass: HomeAssistant, **extra: Any) -> None:
    from custom_components.maintenance_supporter.websocket.problem_sensors import ws_adopt_problem_sensors

    conn = make_ws_connection()
    await call_ws_handler(
        ws_adopt_problem_sensors,
        hass,
        conn,
        {
            "id": 1,
            "type": "maintenance_supporter/problem_sensors/adopt",
            "selections": [{"entity_id": ENTITY, "name": "Printer problem", "object_name": "Printer", **extra}],
        },
    )
    assert not conn.send_error.called, conn.send_error.call_args
    await hass.async_block_till_done()


def _adopted(hass: HomeAssistant) -> tuple[Any, str]:
    obj = next(
        e
        for e in hass.config_entries.async_entries(DOMAIN)
        if e.unique_id != GLOBAL_UNIQUE_ID and e.data.get(CONF_OBJECT, {}).get("name") == "Printer"
    )
    (task_id,) = obj.data[CONF_TASKS]
    return obj, task_id


def _history_types(obj: Any, task_id: str) -> list[str]:
    merged = obj.runtime_data.coordinator._get_merged_tasks_data()[task_id]
    return [h["type"] for h in merged.get("history") or []]


async def test_a_sensor_that_reads_on_triggers_the_adopted_task(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    _sensor(hass, "on")
    await _adopt(hass)

    obj, task_id = _adopted(hass)
    result = obj.runtime_data.coordinator.data[CONF_TASKS][task_id]
    assert result.trigger_active is True
    assert result.status == "triggered"
    # A real activation, on record: the recovery below ends a cycle that began.
    assert _history_types(obj, task_id) == ["triggered"]


async def test_its_recovery_completes_the_task(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    _sensor(hass, "on")
    await _adopt(hass)

    _sensor(hass, "off")
    await hass.async_block_till_done()

    obj, task_id = _adopted(hass)
    assert obj.runtime_data.coordinator.data[CONF_TASKS][task_id].trigger_active is False
    assert _history_types(obj, task_id) == ["triggered", "completed"]


async def test_a_sensor_that_reads_off_stays_ok(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    _sensor(hass, "off")
    await _adopt(hass)

    obj, task_id = _adopted(hass)
    result = obj.runtime_data.coordinator.data[CONF_TASKS][task_id]
    assert result.trigger_active is False
    assert _history_types(obj, task_id) == []
    # And its first problem triggers as it always did.
    _sensor(hass, "on")
    await hass.async_block_till_done()
    assert obj.runtime_data.coordinator.data[CONF_TASKS][task_id].trigger_active is True


async def test_with_a_hold_time_the_window_starts_at_the_adoption(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """ "Only when the problem lasts this long": how long it lasted before
    the adoption is unknown, so the wait begins now and nothing fires yet."""
    await setup_integration(hass, global_entry)
    _sensor(hass, "on")
    await _adopt(hass, for_minutes=10)

    obj, task_id = _adopted(hass)
    assert obj.runtime_data.coordinator.data[CONF_TASKS][task_id].trigger_active is False
    assert _history_types(obj, task_id) == []
    runtime = obj.runtime_data.store.get_task_state(task_id).get("trigger_runtime", {}).get(ENTITY, {})
    assert runtime.get("pending_state") == "on"
    assert runtime.get("pending_since")


@pytest.mark.parametrize(
    ("state", "expected"),
    [
        ("on", {ENTITY: {"last_state": "off"}}),
        ("off", None),
        ("unavailable", None),
        ("unknown", None),
        (None, None),
    ],
)
async def test_adoption_runtime_only_for_a_sensor_that_reads_on(
    hass: HomeAssistant, state: str | None, expected: dict[str, Any] | None
) -> None:
    if state is not None:
        _sensor(hass, state)
    assert adoption_runtime(hass, ENTITY) == expected
