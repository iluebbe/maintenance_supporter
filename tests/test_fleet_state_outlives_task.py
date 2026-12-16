"""What the battery fleet learned outlives its task.

The log of past swaps (the learned lifetimes are computed from it) and the
cells each battery holds are kept on the fleet task's state. Deleting the
task deleted them, and the task the fleet made next started from nothing:
years of watching for one click (deferred from the bug audit 2026-09-12).

The Store now sets the two maps aside when the task goes, and the fleet
hands them to the task it makes next.
"""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter import storage
from custom_components.maintenance_supporter.const import CONF_TASKS, DOMAIN, GLOBAL_UNIQUE_ID
from custom_components.maintenance_supporter.helpers import battery_lifetime
from custom_components.maintenance_supporter.helpers.aggregate import store_of
from custom_components.maintenance_supporter.helpers.battery_fleet import LOW_LATCH_KEY
from custom_components.maintenance_supporter.helpers.battery_fleet_setup import (
    INSTALLED_CELLS_KEY,
    RECORDED_REPLACEMENTS_KEY,
    find_fleet_entry,
)
from custom_components.maintenance_supporter.helpers.battery_lifetime import REPLACEMENT_LOG_KEY
from custom_components.maintenance_supporter.helpers.entity_rename import rewrite_store
from custom_components.maintenance_supporter.storage import MaintenanceStore

from .conftest import build_global_entry_data, call_ws_handler, make_ws_connection, setup_integration

LOCK = "sensor.lock_battery_plus"
LOG = {LOCK: {"type": "AA", "model": "acme|l1", "dates": ["2024-01-10", "2025-01-12", "2026-01-11"], "anchored": True}}
CELLS = {LOCK: "AA NIMH"}


def _store(hass: HomeAssistant, tasks: dict[str, Any], **top: Any) -> MaintenanceStore:
    store = MaintenanceStore(hass, "entry-x")
    store._data = MaintenanceStore._sanitize_loaded({"version": 1, "tasks": tasks, **top})
    return store


def test_the_kept_fields_are_the_fleets_own_names() -> None:
    assert set(storage._KEPT_FLEET_FIELDS) == {REPLACEMENT_LOG_KEY, INSTALLED_CELLS_KEY}
    # The task's own episode state goes with the task.
    assert not {LOW_LATCH_KEY, RECORDED_REPLACEMENTS_KEY} & set(storage._KEPT_FLEET_FIELDS)


def test_removing_the_task_sets_its_knowledge_aside(hass: HomeAssistant) -> None:
    store = _store(
        hass,
        {
            "fleet": {REPLACEMENT_LOG_KEY: LOG, INSTALLED_CELLS_KEY: CELLS, LOW_LATCH_KEY: {LOCK: {"at": "2026-10-01"}}, "history": []},
            "other": {"history": [], "last_performed": "2026-01-01"},
        },
    )
    store.remove_task("other")
    assert store.kept_fleet_state() == {}, "an ordinary task leaves nothing"
    store.remove_task("fleet")
    assert store.kept_fleet_state() == {REPLACEMENT_LOG_KEY: LOG, INSTALLED_CELLS_KEY: CELLS}
    assert "fleet" not in store.all_task_states()
    store.remove_task("gone")  # unknown: nothing happens


def test_the_next_task_takes_it_over_once(hass: HomeAssistant) -> None:
    store = _store(hass, {"old": {REPLACEMENT_LOG_KEY: LOG, INSTALLED_CELLS_KEY: CELLS}})
    store.remove_task("old")

    assert store.adopt_kept_fleet_state("not-there") is False
    assert store.kept_fleet_state(), "nothing is lost on a task that does not exist"

    # The new task has seen one battery already: its own entry stays.
    fresh = {"type": "CR2", "model": "", "dates": ["2026-12-01"], "anchored": False}
    store.init_task("new")
    store.update_task_state("new", **{REPLACEMENT_LOG_KEY: {"sensor.new_battery_plus": fresh, LOCK: {**LOG[LOCK], "dates": ["2026-12-02"]}}})
    assert store.adopt_kept_fleet_state("new") is True
    state = store.get_task_state("new")
    assert state[REPLACEMENT_LOG_KEY]["sensor.new_battery_plus"] == fresh
    assert state[REPLACEMENT_LOG_KEY][LOCK]["dates"] == ["2026-12-02"], "what the new task logged wins"
    assert state[INSTALLED_CELLS_KEY] == CELLS
    assert store.kept_fleet_state() == {}
    assert store.adopt_kept_fleet_state("new") is False, "once"


def test_a_renamed_battery_is_renamed_in_what_was_set_aside(hass: HomeAssistant) -> None:
    store = _store(hass, {"old": {REPLACEMENT_LOG_KEY: LOG, INSTALLED_CELLS_KEY: CELLS}})
    store.remove_task("old")
    assert rewrite_store(store, LOCK, "sensor.front_door_battery") is True
    assert set(store.kept_fleet_state()[REPLACEMENT_LOG_KEY]) == {"sensor.front_door_battery"}
    assert store.kept_fleet_state()[INSTALLED_CELLS_KEY] == {"sensor.front_door_battery": "AA NIMH"}
    assert rewrite_store(store, LOCK, "sensor.front_door_battery") is False


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ({REPLACEMENT_LOG_KEY: LOG, INSTALLED_CELLS_KEY: CELLS}, {REPLACEMENT_LOG_KEY: LOG, INSTALLED_CELLS_KEY: CELLS}),
        ({REPLACEMENT_LOG_KEY: LOG, "anything": {"a": 1}, INSTALLED_CELLS_KEY: ["x"]}, {REPLACEMENT_LOG_KEY: LOG}),
        ("text", None),
        (["x"], None),
        ({}, None),
        ({REPLACEMENT_LOG_KEY: "broken"}, None),
    ],
)
def test_a_broken_file_degrades(hass: HomeAssistant, raw: Any, expected: Any) -> None:
    data = MaintenanceStore._sanitize_loaded({"version": 1, "tasks": {}, storage._KEPT_FLEET_STATE: raw})
    assert data.get(storage._KEPT_FLEET_STATE) == expected


async def test_deleting_the_fleet_task_keeps_the_learned_lifetimes(hass: HomeAssistant) -> None:
    """The whole way: the fleet is set up, has a log, loses its task and
    makes a new one."""
    from custom_components.maintenance_supporter.websocket.battery_fleet import ws_battery_fleet_setup
    from custom_components.maintenance_supporter.websocket.tasks_crud import ws_delete_task

    g = MockConfigEntry(domain=DOMAIN, data=build_global_entry_data(), unique_id=GLOBAL_UNIQUE_ID)
    g.add_to_hass(hass)
    await setup_integration(hass, g)
    hass.states.async_set(
        LOCK,
        "80",
        {"device_class": "battery", "battery_type": "AA", "battery_quantity": 4, "battery_low": False, "device_name": "lock"},
    )
    await call_ws_handler(ws_battery_fleet_setup, hass, make_ws_connection(), {"id": 1, "type": "x"})
    entry = find_fleet_entry(hass)
    assert entry is not None
    (old_id,) = entry.data[CONF_TASKS]
    store = store_of(entry)
    assert store is not None
    store.update_task_state(old_id, **{REPLACEMENT_LOG_KEY: LOG, INSTALLED_CELLS_KEY: CELLS})
    await store.async_save()
    learned = battery_lifetime.learned_lifetimes(hass)
    assert learned.by_device[LOCK] == (12, 2)

    conn = make_ws_connection()
    await call_ws_handler(ws_delete_task, hass, conn, {"id": 2, "type": "x", "entry_id": entry.entry_id, "task_id": old_id})
    assert not conn.send_error.called, conn.send_error.call_args
    entry = find_fleet_entry(hass)
    assert entry is not None and entry.data[CONF_TASKS] == {}
    assert battery_lifetime.learned_lifetimes(hass).by_device == {}, "no task, nothing to read from"

    conn = make_ws_connection()
    await call_ws_handler(ws_battery_fleet_setup, hass, conn, {"id": 3, "type": "x"})
    assert conn.send_result.call_args[0][1]["task_repaired"] is True
    entry = find_fleet_entry(hass)
    assert entry is not None
    (new_id,) = entry.data[CONF_TASKS]
    assert new_id != old_id
    store = store_of(entry)
    assert store is not None
    state = store.get_task_state(new_id)
    assert state[REPLACEMENT_LOG_KEY] == LOG
    assert state[INSTALLED_CELLS_KEY] == CELLS
    assert store.kept_fleet_state() == {}
    assert battery_lifetime.learned_lifetimes(hass).by_device[LOCK] == (12, 2), "the learning went on"

    # And it is on disk: the next start reads it from the new task.
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    reloaded = store_of(find_fleet_entry(hass))
    assert reloaded is not None and reloaded.get_task_state(new_id)[REPLACEMENT_LOG_KEY] == LOG
