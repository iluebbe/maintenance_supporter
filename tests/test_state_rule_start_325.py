"""A state rule made on a sensor that already reads its To-state is due.

Discussion #325: "changes to present" on a dishwasher's rinse aid sensor that
read "present". The rule counts a change and saw none, so the task read OK
while its own timeline said "triggered since yesterday".

A fresh single-shot rule that names only a To-side now starts with "unknown"
on record as the state before (helpers/state_rule_start), for the sensors
that read a To-state at that moment. Every path that makes or replaces a rule
goes through it; a rule that is only saved again does not.
"""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import CONF_TASKS
from custom_components.maintenance_supporter.helpers.state_rule_start import (
    is_single_shot_to_rule,
    reseed_edited_state_rule,
    state_rule_start,
)
from custom_components.maintenance_supporter.websocket.tasks_crud import ws_create_task, ws_duplicate_task, ws_update_task

from .conftest import call_ws_handler, make_global_entry, make_object_entry, make_ws_connection, setup_integration

RINSE = "sensor.dishwasher_rinse_aid"
SALT = "sensor.dishwasher_salt"


def _rule(**extra: Any) -> dict[str, Any]:
    return {"type": "state_change", "entity_ids": [RINSE], "trigger_to_state": "present", "trigger_target_changes": 1, **extra}


async def _object(hass: HomeAssistant) -> MockConfigEntry:
    obj = make_object_entry(hass, name="Dishwasher")
    await setup_integration(hass, make_global_entry(hass), obj)
    return obj


def _live(hass: HomeAssistant, obj: MockConfigEntry) -> Any:
    entry = hass.config_entries.async_get_entry(obj.entry_id)
    assert entry is not None
    return entry


async def _create(hass: HomeAssistant, obj: MockConfigEntry, rule: dict[str, Any]) -> str:
    conn = make_ws_connection()
    await call_ws_handler(
        ws_create_task,
        hass,
        conn,
        {"id": 1, "type": "maintenance_supporter/task/create", "entry_id": obj.entry_id, "name": "Refill rinse aid", "schedule_type": "manual", "trigger_config": rule},
    )
    assert not conn.send_error.called, conn.send_error.call_args
    await hass.async_block_till_done()
    return str(conn.send_result.call_args[0][1]["task_id"])


async def _update(hass: HomeAssistant, obj: MockConfigEntry, task_id: str, rule: dict[str, Any] | None) -> None:
    conn = make_ws_connection()
    await call_ws_handler(
        ws_update_task,
        hass,
        conn,
        {"id": 2, "type": "maintenance_supporter/task/update", "entry_id": obj.entry_id, "task_id": task_id, "trigger_config": rule},
    )
    assert not conn.send_error.called, conn.send_error.call_args
    await hass.async_block_till_done()


def _result(hass: HomeAssistant, obj: MockConfigEntry, task_id: str) -> Any:
    return _live(hass, obj).runtime_data.coordinator.data[CONF_TASKS][task_id]


def _history(hass: HomeAssistant, obj: MockConfigEntry, task_id: str) -> list[dict[str, Any]]:
    merged = _live(hass, obj).runtime_data.coordinator._get_merged_tasks_data()[task_id]
    return list(merged.get("history") or [])


# ─── the reporter's case ────────────────────────────────────────────────────


async def test_a_rule_made_on_a_sensor_in_its_to_state_is_due(hass: HomeAssistant) -> None:
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")

    task_id = await _create(hass, obj, _rule())

    result = _result(hass, obj, task_id)
    assert result.trigger_active is True
    assert result.status == "triggered"
    # One activation on record, and no From-side: the state before is unknown.
    (entry,) = _history(hass, obj, task_id)
    assert entry["type"] == "triggered"
    assert entry.get("trigger_change") == {"entity": RINSE, "to": "present"}


async def test_the_state_is_compared_as_the_rule_compares_it(hass: HomeAssistant) -> None:
    """The panel keeps the user's casing, Home Assistant its own."""
    obj = await _object(hass)
    hass.states.async_set(RINSE, "Present")

    task_id = await _create(hass, obj, _rule(trigger_to_state=" present "))

    assert _result(hass, obj, task_id).trigger_active is True


async def test_leaving_the_state_ends_it_and_the_next_change_counts_again(hass: HomeAssistant) -> None:
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")
    task_id = await _create(hass, obj, _rule())

    hass.states.async_set(RINSE, "absent")
    await hass.async_block_till_done()
    assert _result(hass, obj, task_id).trigger_active is False

    hass.states.async_set(RINSE, "present")
    await hass.async_block_till_done()
    assert _result(hass, obj, task_id).trigger_active is True


async def test_a_restart_counts_it_once(hass: HomeAssistant) -> None:
    """The start is consumed by the rule's first look: a reload finds the
    sensor's real state on record and counts nothing new."""
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")
    task_id = await _create(hass, obj, _rule())

    await hass.config_entries.async_reload(obj.entry_id)
    await hass.async_block_till_done()

    assert _result(hass, obj, task_id).trigger_active is True
    assert [h["type"] for h in _history(hass, obj, task_id)] == ["triggered"]
    runtime = _live(hass, obj).runtime_data.store.get_trigger_runtime(task_id, RINSE)
    assert runtime == {"change_count": 1, "last_state": "present"}


async def test_with_a_hold_time_the_wait_starts_when_the_rule_is_made(hass: HomeAssistant) -> None:
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")

    task_id = await _create(hass, obj, _rule(trigger_for_minutes=10))

    assert _result(hass, obj, task_id).trigger_active is False
    runtime = _live(hass, obj).runtime_data.store.get_trigger_runtime(task_id, RINSE)
    assert runtime.get("pending_state") == "present"
    assert runtime.get("pending_since")


# ─── what does not start due ────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("state", "rule"),
    [
        # The sensor reads something else.
        ("absent", _rule()),
        # Nothing usable to read.
        ("unavailable", _rule()),
        ("unknown", _rule(trigger_to_state="unknown")),
        # Whether it came from "absent" is not known.
        ("present", _rule(trigger_from_state="absent")),
        # A counter counts from now on.
        ("present", _rule(trigger_target_changes=3)),
        # Leaving a state is no state to be in.
        ("present", {"type": "state_change", "entity_ids": [RINSE], "trigger_from_state": "absent", "trigger_target_changes": 1}),
    ],
)
async def test_these_rules_wait_for_their_change(hass: HomeAssistant, state: str, rule: dict[str, Any]) -> None:
    obj = await _object(hass)
    hass.states.async_set(RINSE, state)

    task_id = await _create(hass, obj, rule)

    assert _result(hass, obj, task_id).trigger_active is False
    assert _history(hass, obj, task_id) == []


async def test_a_sensor_that_does_not_exist_yet_seeds_nothing(hass: HomeAssistant) -> None:
    assert state_rule_start(hass, _rule()) == {}
    # Nothing usable to read is no state to be in, whatever the rule names.
    hass.states.async_set(RINSE, "unavailable")
    assert state_rule_start(hass, _rule(trigger_to_state="unavailable")) == {}
    hass.states.async_set(RINSE, "unknown")
    assert state_rule_start(hass, _rule(trigger_to_state="unknown")) == {}
    hass.states.async_remove(RINSE)
    assert state_rule_start(hass, None) == {}
    assert state_rule_start(hass, {"type": "threshold", "entity_ids": [RINSE]}) == {}


def test_what_counts_as_a_single_shot_to_rule() -> None:
    assert is_single_shot_to_rule(_rule())
    assert is_single_shot_to_rule(_rule(trigger_to_state=["present", "low"]))
    assert is_single_shot_to_rule({"type": "state_change", "trigger_to_state": "on"})  # one change is the default
    assert not is_single_shot_to_rule(_rule(trigger_to_state=None))
    assert not is_single_shot_to_rule(_rule(trigger_to_state=[]))
    assert not is_single_shot_to_rule(_rule(trigger_from_state="absent"))
    assert not is_single_shot_to_rule(_rule(trigger_target_changes=2))
    assert not is_single_shot_to_rule({"type": "threshold", "trigger_to_state": "on"})


# ─── several sensors, and a compound rule ───────────────────────────────────


async def test_only_the_sensors_that_match_start_due(hass: HomeAssistant) -> None:
    hass.states.async_set(RINSE, "absent")
    hass.states.async_set(SALT, "present")

    assert state_rule_start(hass, _rule(entity_ids=[RINSE, SALT])) == {SALT: {"last_state": "unknown"}}


async def test_a_condition_of_a_compound_rule_starts_in_its_own_slot(hass: HomeAssistant) -> None:
    hass.states.async_set(RINSE, "present")
    hass.states.async_set(SALT, "present")
    compound = {
        "type": "compound",
        "compound_logic": "OR",
        "conditions": [
            {"type": "threshold", "entity_ids": ["sensor.water"], "trigger_above": 5},
            _rule(),
            _rule(entity_ids=[SALT], trigger_from_state="absent"),
        ],
    }

    assert state_rule_start(hass, compound) == {f"_compound_1_{RINSE}": {"last_state": "unknown"}}


async def test_a_compound_rule_made_on_a_matching_sensor_is_due(hass: HomeAssistant) -> None:
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")
    hass.states.async_set(SALT, "full")
    compound = {
        "type": "compound",
        "compound_logic": "OR",
        "conditions": [_rule(entity_ids=[SALT], trigger_to_state="empty"), _rule()],
    }

    task_id = await _create(hass, obj, compound)

    assert _result(hass, obj, task_id).trigger_active is True


# ─── edits ──────────────────────────────────────────────────────────────────


async def test_a_rule_added_to_a_task_later_starts_due(hass: HomeAssistant) -> None:
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")
    task_id = await _create(hass, obj, _rule(entity_ids=[SALT]))
    assert _result(hass, obj, task_id).trigger_active is False

    # Another sensor: the rule's runtime starts over, and so does its start.
    await _update(hass, obj, task_id, _rule())

    assert _result(hass, obj, task_id).trigger_active is True


async def test_correcting_the_state_makes_it_due(hass: HomeAssistant) -> None:
    """The screen shows "Vorhanden", the stored state is "present": a rule
    first written with the wrong word, then corrected."""
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")
    task_id = await _create(hass, obj, _rule(trigger_to_state="vorhanden"))
    assert _result(hass, obj, task_id).trigger_active is False

    await _update(hass, obj, task_id, _rule())

    assert _result(hass, obj, task_id).trigger_active is True
    assert [h["type"] for h in _history(hass, obj, task_id)] == ["triggered"]


async def test_saving_the_same_rule_again_changes_nothing(hass: HomeAssistant) -> None:
    """Completed while the sensor still reads the state: the task is OK
    until the next change, and an edit of something else leaves it there."""
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")
    task_id = await _create(hass, obj, _rule())
    await _live(hass, obj).runtime_data.coordinator.complete_maintenance(task_id)
    await hass.async_block_till_done()
    assert _result(hass, obj, task_id).trigger_active is False

    await _update(hass, obj, task_id, _rule())
    await _update(hass, obj, task_id, _rule(trigger_for_minutes=0))

    assert _result(hass, obj, task_id).trigger_active is False


async def test_a_triggered_task_keeps_its_one_activation_through_an_edit(hass: HomeAssistant) -> None:
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")
    task_id = await _create(hass, obj, _rule())

    await _update(hass, obj, task_id, _rule(trigger_to_state=["present", "low"]))

    assert _result(hass, obj, task_id).trigger_active is True
    assert [h["type"] for h in _history(hass, obj, task_id)] == ["triggered"]


async def test_reseed_leaves_other_edits_alone(hass: HomeAssistant) -> None:
    obj = await _object(hass)
    hass.states.async_set(RINSE, "present")
    task_id = await _create(hass, obj, _rule(trigger_to_state="vorhanden"))
    store = _live(hass, obj).runtime_data.store

    # Unchanged, another type before, a compound, or a rule that names a From-side.
    assert reseed_edited_state_rule(hass, store, task_id, _rule(), _rule()) is False
    assert reseed_edited_state_rule(hass, store, task_id, {"type": "threshold"}, _rule()) is False
    assert reseed_edited_state_rule(hass, store, task_id, None, _rule()) is False
    assert reseed_edited_state_rule(hass, store, task_id, _rule(trigger_to_state="x"), _rule(trigger_from_state="absent")) is False
    assert store.get_trigger_runtime(task_id, RINSE).get("last_state") == "present"

    assert reseed_edited_state_rule(hass, store, task_id, _rule(trigger_to_state="x"), _rule()) is True
    assert store.get_trigger_runtime(task_id, RINSE) == {"last_state": "unknown"}


# ─── the other ways a task is made ──────────────────────────────────────────


async def test_a_copy_of_a_task_starts_like_a_new_one(hass: HomeAssistant) -> None:
    obj = await _object(hass)
    hass.states.async_set(RINSE, "absent")
    task_id = await _create(hass, obj, _rule())
    hass.states.async_set(RINSE, "present")
    await hass.async_block_till_done()

    conn = make_ws_connection()
    await call_ws_handler(ws_duplicate_task, hass, conn, {"id": 3, "type": "maintenance_supporter/task/duplicate", "entry_id": obj.entry_id, "task_id": task_id})
    assert not conn.send_error.called, conn.send_error.call_args
    await hass.async_block_till_done()

    copy_id = str(conn.send_result.call_args[0][1]["task_id"])
    assert _result(hass, obj, copy_id).trigger_active is True


async def test_the_options_flow_starts_a_rule_the_same_way(hass: HomeAssistant) -> None:
    """Home Assistant's own dialog edits a rule through the same two helpers."""
    from types import SimpleNamespace
    from unittest.mock import MagicMock

    from custom_components.maintenance_supporter.config_flow_options_task_trigger import TriggerStepsMixin

    hass.states.async_set(RINSE, "present")
    store = MagicMock()
    entry = MagicMock()
    entry.runtime_data = SimpleNamespace(store=store)
    flow = SimpleNamespace(config_entry=entry, _selected_task_id="task_x", hass=hass)

    # Another kind of rule before: the runtime goes, the new rule starts due.
    TriggerStepsMixin._clear_stale_trigger_runtime(flow, {"type": "threshold", "entity_ids": [RINSE]}, _rule())
    store.clear_trigger_runtime.assert_called_once_with("task_x")
    store.set_trigger_runtime.assert_called_once_with("task_x", RINSE, {"last_state": "unknown"})
    store.async_delay_save.assert_called_once()

    # The same sensor, the state corrected: the runtime stays, the rule starts due.
    store.reset_mock()
    store.get_trigger_runtime.return_value = {"last_state": "present"}
    TriggerStepsMixin._clear_stale_trigger_runtime(flow, _rule(trigger_to_state="on"), _rule())
    store.clear_trigger_runtime.assert_not_called()
    store.set_trigger_runtime.assert_called_once_with("task_x", RINSE, {"last_state": "unknown"})
    store.async_delay_save.assert_called_once()

    # A rule that has counted keeps its count, and one saved again starts nothing.
    store.reset_mock()
    store.get_trigger_runtime.return_value = {"last_state": "present", "change_count": 1}
    TriggerStepsMixin._clear_stale_trigger_runtime(flow, _rule(trigger_to_state="on"), _rule())
    store.get_trigger_runtime.return_value = {"last_state": "present"}
    TriggerStepsMixin._clear_stale_trigger_runtime(flow, _rule(), _rule())
    store.set_trigger_runtime.assert_not_called()
    store.async_delay_save.assert_not_called()
