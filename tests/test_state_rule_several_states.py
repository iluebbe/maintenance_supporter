"""A state rule's From and To side each take one state or several (#167
follow-up).

``trigger_from_state`` / ``trigger_to_state`` were one optional string each.
Each now names one state (stored as the plain string it always was), several
(a list, in the order entered) or none (any state). A transition counts when
the old state is one of the From states and the new state is one of the To
states; with only one side given, a move between two of its states does not
count ("to error or stuck" fires on the way in, never from error to stuck,
and recovers on the way out of both).

The tables below go through the live trigger, the validation of what comes in
(the WebSocket API, the import), the options flow, the export and the
evaluation while the listener is not up.
"""

from __future__ import annotations

import json
from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock, MagicMock

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

from custom_components.maintenance_supporter.const import (
    CONF_TASKS,
    DOMAIN,
    GLOBAL_UNIQUE_ID,
    MAX_COMPLETE_WHEN_STATE_LENGTH,
    MAX_TRIGGER_STATES,
)
from custom_components.maintenance_supporter.entity.triggers.state_change import StateChangeTrigger
from custom_components.maintenance_supporter.export import build_export_data
from custom_components.maintenance_supporter.helpers.completes_itself import can_hold_until_done, is_state_latch
from custom_components.maintenance_supporter.helpers.state_match import (
    between_selected,
    state_list,
    state_set,
    stored_states,
)
from custom_components.maintenance_supporter.helpers.trigger_fallback import evaluate_state_change
from custom_components.maintenance_supporter.websocket.io import ws_import_json
from custom_components.maintenance_supporter.websocket.objects import ws_get_objects
from custom_components.maintenance_supporter.websocket.tasks import ws_create_task, ws_update_task
from custom_components.maintenance_supporter.websocket.tasks_validation import _validate_trigger_config

from .conftest import (
    assert_ws_success,
    build_global_entry_data,
    build_object_entry_data,
    build_task_data,
    call_ws_handler,
    make_ws_connection,
    setup_integration,
)

ENTITY = "sensor.machine"
TASK_ID = "task_several_states"


def _host() -> MagicMock:
    """The task sensor a trigger reports to, with the coordinator it writes
    its runtime through."""
    host = MagicMock()
    host.entity_id = "sensor.maintenance_supporter_machine_task"
    host._task_id = TASK_ID
    host.async_update_trigger_state = MagicMock()
    coordinator = AsyncMock()
    coordinator.async_persist_trigger_runtime = AsyncMock()
    coordinator.async_add_trigger_history_entry = AsyncMock()
    coordinator.note_trigger_edge = MagicMock()
    host.coordinator = coordinator
    return host


def _config(from_state: Any = None, to_state: Any = None, **over: Any) -> dict[str, Any]:
    cfg: dict[str, Any] = {"type": "state_change", "entity_id": ENTITY, "attribute": None, "trigger_target_changes": 1}
    if from_state is not None:
        cfg["trigger_from_state"] = from_state
    if to_state is not None:
        cfg["trigger_to_state"] = to_state
    cfg.update(over)
    return cfg


async def _trigger(hass: HomeAssistant, first: str | None, cfg: dict[str, Any]) -> tuple[StateChangeTrigger, MagicMock]:
    if first is not None:
        hass.states.async_set(ENTITY, first)
    host = _host()
    trigger = StateChangeTrigger(hass, host, cfg)
    await trigger.async_setup()
    return trigger, host


async def _go(hass: HomeAssistant, state: str) -> None:
    hass.states.async_set(ENTITY, state)
    await hass.async_block_till_done()


def _advance(hass: HomeAssistant, minutes: float) -> None:
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=minutes))


# ─── which transition counts ─────────────────────────────────────────────

# (from, to, old → new, counts)
MATCHING: list[tuple[Any, Any, str, str, bool]] = [
    # neither side: every change
    (None, None, "a", "b", True),
    # one From state, as before
    ("a", None, "a", "b", True),
    ("a", None, "b", "c", False),
    ("a", None, "b", "a", False),
    # one To state, as before
    (None, "b", "a", "b", True),
    (None, "b", "c", "b", True),
    (None, "b", "b", "c", False),
    # one of each, as before
    ("a", "b", "a", "b", True),
    ("a", "b", "c", "b", False),
    ("a", "b", "a", "c", False),
    # several To states: in from outside, never between two of them
    (None, ["b", "c"], "a", "b", True),
    (None, ["b", "c"], "a", "c", True),
    (None, ["b", "c"], "x", "c", True),
    (None, ["b", "c"], "b", "c", False),
    (None, ["b", "c"], "c", "b", False),
    (None, ["b", "c"], "b", "a", False),
    (None, ["b", "c"], "a", "x", False),
    # several From states, mirrored: out of them, never between two of them
    (["a", "x"], None, "a", "b", True),
    (["a", "x"], None, "x", "b", True),
    (["a", "x"], None, "a", "x", False),
    (["a", "x"], None, "x", "a", False),
    (["a", "x"], None, "b", "a", False),
    (["a", "x"], None, "b", "c", False),
    # several on both sides: old in From and new in To
    (["a", "x"], ["b", "c"], "a", "b", True),
    (["a", "x"], ["b", "c"], "x", "c", True),
    (["a", "x"], ["b", "c"], "b", "c", False),
    (["a", "x"], ["b", "c"], "a", "x", False),
    (["a", "x"], ["b", "c"], "y", "b", False),
    # both sides given and overlapping: each named pair counts
    (["a", "b"], ["b", "c"], "a", "b", True),
    (["a", "b"], ["b", "c"], "b", "c", True),
    (["a", "b"], ["b", "c"], "a", "c", True),
    (["a", "b"], ["b", "c"], "c", "b", False),
    # one From state and several To states
    ("a", ["b", "c"], "a", "c", True),
    ("a", ["b", "c"], "b", "c", False),
    # case and blanks do not count, in a list as in the single state
    ([" A ", "X"], None, "a", "b", True),
    (None, ["B", " c"], "a", "C", True),
    # an empty list is any state, a list of one is that state
    ([], "b", "c", "b", True),
    ("a", [], "a", "c", True),
    (["a"], None, "a", "b", True),
    (["a"], None, "b", "c", False),
]


@pytest.mark.parametrize(("from_state", "to_state", "old", "new", "counts"), MATCHING)
async def test_which_transition_counts(hass: HomeAssistant, from_state: Any, to_state: Any, old: str, new: str, counts: bool) -> None:
    trigger, _host_ = await _trigger(hass, old, _config(from_state, to_state, trigger_target_changes=99))
    await _go(hass, new)
    assert trigger.change_count == (1 if counts else 0)
    await trigger.async_teardown()


@pytest.mark.parametrize(("from_state", "to_state", "old", "new", "counts"), MATCHING)
async def test_the_evaluation_without_a_listener_agrees(
    hass: HomeAssistant, from_state: Any, to_state: Any, old: str, new: str, counts: bool
) -> None:
    """While the listener is not up the coordinator reads the rule from what
    the trigger wrote (helpers/trigger_fallback.py): on every row of the
    table it says what the live trigger says, one side or several."""
    cfg = _config(from_state, to_state)
    trigger, host = await _trigger(hass, old, cfg)
    await _go(hass, new)
    written = host.coordinator.async_persist_trigger_runtime.call_args
    runtime = written.args[1] if written else {}
    assert runtime.get("change_count", 0) == (1 if counts else 0)
    fallback = evaluate_state_change({**cfg, "_trigger_state": {ENTITY: runtime} if written else {}}, [ENTITY])
    assert trigger._triggered is counts
    # Nothing written yet: the fallback has nothing to say and leaves the
    # verdict to the listener.
    assert fallback.active is (counts if written else None)
    await trigger.async_teardown()


def test_a_list_of_one_is_the_single_state() -> None:
    assert state_set("off") == state_set(["off"]) == state_set([" OFF "]) == frozenset({"off"})
    assert state_set(None) is None
    assert state_set([]) is None
    assert state_set(["", "  "]) is None
    # A stored plain string stays the one state it was, whatever it holds;
    # a value that is no state matches none, as before.
    assert state_set("") == frozenset({""})
    assert state_set(5) == frozenset()


def test_between_two_selected_states() -> None:
    both = frozenset({"error", "stuck"})
    assert between_selected(both, "error", "stuck")
    assert between_selected(both, "Stuck ", "error")
    assert not between_selected(both, "ok", "stuck")
    assert not between_selected(both, "error", "ok")
    assert not between_selected(both, None, "stuck")
    # With one state named there is no such move (a state that only changes
    # its case counted before and still does).
    assert not between_selected(frozenset({"on"}), "On", "on")
    assert not between_selected(both, "error", "ERROR")


# ─── the latch and its recovery ──────────────────────────────────────────


async def test_several_to_states_fire_on_the_way_in_and_recover_on_the_way_out(hass: HomeAssistant) -> None:
    trigger, host = await _trigger(hass, "ok", _config(None, ["error", "stuck"]))

    await _go(hass, "error")
    assert trigger._triggered is True
    assert trigger.change_count == 1
    assert trigger._trigger_change() == {"from": "ok", "to": "error", "entity": ENTITY}
    fired = host.coordinator.async_add_trigger_history_entry.call_count
    assert fired == 1

    # From one selected state to the other: no second firing, no recovery.
    await _go(hass, "stuck")
    assert trigger._triggered is True
    assert trigger.change_count == 1
    assert host.coordinator.async_add_trigger_history_entry.call_count == fired
    assert trigger._trigger_change() == {"from": "ok", "to": "error", "entity": ENTITY}

    # Out of both: recovered, ready for the next one.
    await _go(hass, "ok")
    assert trigger._triggered is False
    assert trigger.change_count == 0

    await _go(hass, "stuck")
    assert trigger._triggered is True
    assert trigger._trigger_change() == {"from": "ok", "to": "stuck", "entity": ENTITY}
    await trigger.async_teardown()


async def test_several_from_states_recover_on_the_return_to_any_of_them(hass: HomeAssistant) -> None:
    """2.75: a latch with only a From state clears when the entity returns to
    it. With several: to any of them."""
    trigger, _host_ = await _trigger(hass, "off", _config(["off", "standby"], None))

    # Between two of the From states: nothing left them.
    await _go(hass, "standby")
    assert trigger._triggered is False
    assert trigger.change_count == 0

    await _go(hass, "running")
    assert trigger._triggered is True
    assert trigger._trigger_change() == {"from": "standby", "to": "running", "entity": ENTITY}

    # Still away from them.
    await _go(hass, "heating")
    assert trigger._triggered is True
    assert trigger.change_count == 1

    await _go(hass, "standby")
    assert trigger._triggered is False

    await _go(hass, "running")
    assert trigger._triggered is True
    await _go(hass, "off")
    assert trigger._triggered is False
    await trigger.async_teardown()


async def test_unavailable_is_neither_a_selected_state_nor_a_recovery(hass: HomeAssistant) -> None:
    trigger, _host_ = await _trigger(hass, "ok", _config(None, ["error", "stuck"]))

    # ok → unavailable → error is ok → error.
    await _go(hass, "unavailable")
    assert trigger._triggered is False
    await _go(hass, "error")
    assert trigger._triggered is True
    assert trigger._trigger_change() == {"from": "ok", "to": "error", "entity": ENTITY}

    # Gone for a moment and back in the other selected state: still the same alert.
    await _go(hass, "unknown")
    assert trigger._triggered is True
    await _go(hass, "stuck")
    assert trigger._triggered is True
    assert trigger.change_count == 1

    await _go(hass, "unavailable")
    assert trigger._triggered is True
    await _go(hass, "ok")
    assert trigger._triggered is False
    await trigger.async_teardown()


async def test_counting_changes_into_several_states(hass: HomeAssistant) -> None:
    trigger, _host_ = await _trigger(hass, "idle", _config(None, ["wash", "rinse"], trigger_target_changes=3))
    for state, count in (("wash", 1), ("rinse", 1), ("idle", 1), ("rinse", 2), ("idle", 2), ("wash", 3)):
        await _go(hass, state)
        assert trigger.change_count == count, state
    assert trigger._triggered is True
    # A counter only resets with a completion.
    await _go(hass, "idle")
    assert trigger._triggered is True
    await trigger.async_teardown()


@pytest.mark.parametrize(("live", "stays"), [("stuck", True), ("error", True), ("ok", False)])
async def test_a_latch_restored_after_a_restart(hass: HomeAssistant, live: str, stays: bool) -> None:
    """The latch on record holds while the entity reads any of the To states
    and is cleared when it reads none of them."""
    trigger, _host_ = await _trigger(
        hass, live, _config(None, ["error", "stuck"], trigger_change_count=1, trigger_state_last_state="error")
    )
    assert trigger._triggered is stays
    assert trigger.change_count == (1 if stays else 0)
    await trigger.async_teardown()


@pytest.mark.parametrize(("before", "live", "counts"), [("ok", "stuck", True), ("error", "stuck", False), ("ok", "idle", False)])
async def test_a_change_made_during_a_restart(hass: HomeAssistant, before: str, live: str, counts: bool) -> None:
    """#254: the change the entity made while nothing watched counts like a
    watched one, so not from one selected state to another."""
    trigger, _host_ = await _trigger(hass, live, _config(None, ["error", "stuck"], trigger_state_last_state=before))
    assert trigger._triggered is counts
    await trigger.async_teardown()


async def test_a_hold_window_runs_on_between_two_to_states(hass: HomeAssistant) -> None:
    """#136: the new state must hold. With several To states the entity
    holds while it stays in them: error for two minutes and stuck for four
    is six minutes of the alert."""
    trigger, _host_ = await _trigger(hass, "ok", _config(None, ["error", "stuck"], trigger_for_minutes=5))
    await _go(hass, "error")
    assert trigger._triggered is False
    _advance(hass, 2)
    await hass.async_block_till_done()
    await _go(hass, "stuck")
    assert trigger._pending_state == "stuck"
    _advance(hass, 6)
    await hass.async_block_till_done()
    assert trigger._triggered is True
    assert trigger._trigger_change() == {"from": "ok", "to": "stuck", "entity": ENTITY}
    await trigger.async_teardown()


async def test_a_hold_window_ends_when_the_entity_leaves_the_to_states(hass: HomeAssistant) -> None:
    trigger, _host_ = await _trigger(hass, "ok", _config(None, ["error", "stuck"], trigger_for_minutes=5))
    await _go(hass, "error")
    await _go(hass, "stuck")
    await _go(hass, "ok")
    assert trigger._pending_state is None
    _advance(hass, 10)
    await hass.async_block_till_done()
    assert trigger._triggered is False
    await trigger.async_teardown()


async def test_a_single_to_state_hold_window_is_as_before(hass: HomeAssistant) -> None:
    """With one To state a move to another state is leaving it: the window
    ends there, as it always did."""
    trigger, _host_ = await _trigger(hass, "ok", _config(None, "error", trigger_for_minutes=5))
    await _go(hass, "error")
    assert trigger._pending_state == "error"
    await _go(hass, "stuck")
    assert trigger._pending_state is None
    _advance(hass, 10)
    await hass.async_block_till_done()
    assert trigger._triggered is False
    await trigger.async_teardown()


async def test_a_hold_window_from_before_a_restart_resumes_in_another_to_state(hass: HomeAssistant) -> None:
    since = (dt_util.utcnow() - timedelta(minutes=10)).isoformat()
    cfg = _config(
        None, ["error", "stuck"], trigger_for_minutes=5, trigger_state_pending_since=since,
        trigger_state_pending_state="error", trigger_state_last_state="error",
    )
    trigger, _host_ = await _trigger(hass, "stuck", cfg)
    assert trigger._triggered is True
    assert trigger._trigger_change() == {"to": "stuck", "entity": ENTITY}
    await trigger.async_teardown()

    # Out of the To states meanwhile: the window is gone.
    gone, _host_ = await _trigger(hass, "ok", dict(cfg))
    assert gone._triggered is False
    assert gone._pending_state is None
    await gone.async_teardown()

    # Not over yet: the window runs on from when it began, on the state the
    # entity is in now, and the count names that state.
    begun = (dt_util.utcnow() - timedelta(minutes=2)).isoformat()
    running, _host_ = await _trigger(hass, "stuck", {**cfg, "trigger_state_pending_since": begun})
    assert running._triggered is False
    assert running._pending_state == "stuck"
    assert running._pending_since == begun
    _advance(hass, 4)
    await hass.async_block_till_done()
    assert running._triggered is True
    assert running._trigger_change() == {"to": "stuck", "entity": ENTITY}
    await running.async_teardown()


# ─── a latch is a latch with one state or several ────────────────────────


@pytest.mark.parametrize(
    ("from_state", "to_state", "latch"),
    [("off", None, True), (None, ["error", "stuck"], True), (["off", "standby"], None, True), ([], [], False), (None, None, False)],
)
def test_a_rule_with_states_is_a_latch(from_state: Any, to_state: Any, latch: bool) -> None:
    cfg = {"type": "state_change", "trigger_from_state": from_state, "trigger_to_state": to_state}
    assert is_state_latch(cfg) is latch
    assert can_hold_until_done(cfg) is latch
    assert is_state_latch({**cfg, "trigger_target_changes": 3}) is False


# ─── what is stored ──────────────────────────────────────────────────────


def _validated(hass: HomeAssistant, **fields: Any) -> tuple[dict[str, Any], list[str]]:
    hass.states.async_set(ENTITY, "ok")
    cfg: dict[str, Any] = {"type": "state_change", "entity_id": ENTITY, **fields}
    errors, _warnings = _validate_trigger_config(hass, cfg)
    return cfg, errors


@pytest.mark.parametrize(
    ("given", "stored"),
    [
        # one state: the plain string, as always
        ("OFF ", "off"),
        (["Off"], "off"),
        (["off", "OFF", " off "], "off"),
        # several: the list, in the order entered, each named once
        (["Standby", "off"], ["standby", "off"]),
        (["b", "a", "B", "", "c"], ["b", "a", "c"]),
    ],
)
async def test_one_state_is_stored_as_a_string_and_several_as_a_list(hass: HomeAssistant, given: Any, stored: Any) -> None:
    cfg, errors = _validated(hass, trigger_from_state=given, trigger_to_state=given)
    assert errors == []
    assert cfg["trigger_from_state"] == stored
    assert cfg["trigger_to_state"] == stored


@pytest.mark.parametrize("empty", ["", "   ", [], ["", " "]])
async def test_no_state_is_any_state(hass: HomeAssistant, empty: Any) -> None:
    cfg, errors = _validated(hass, trigger_from_state=empty, trigger_to_state="on")
    assert errors == []
    assert "trigger_from_state" not in cfg
    assert cfg["trigger_to_state"] == "on"


async def test_the_most_states_a_side_takes(hass: HomeAssistant) -> None:
    most = [f"s{i}" for i in range(MAX_TRIGGER_STATES)]
    cfg, errors = _validated(hass, trigger_to_state=list(most))
    assert errors == []
    assert cfg["trigger_to_state"] == most

    _cfg, errors = _validated(hass, trigger_to_state=[*most, "one_more"])
    assert errors == [f"trigger_config.trigger_to_state takes at most {MAX_TRIGGER_STATES} states, got {MAX_TRIGGER_STATES + 1}"]


async def test_a_state_longer_than_a_state_can_be_is_refused(hass: HomeAssistant) -> None:
    fits = "x" * MAX_COMPLETE_WHEN_STATE_LENGTH
    cfg, errors = _validated(hass, trigger_from_state=["ok", fits])
    assert errors == []
    assert cfg["trigger_from_state"] == ["ok", fits]

    for too_long in (fits + "x", ["ok", fits + "x"]):
        _cfg, errors = _validated(hass, trigger_from_state=too_long)
        assert errors == [f"trigger_config.trigger_from_state: a state must be at most {MAX_COMPLETE_WHEN_STATE_LENGTH} characters"]


@pytest.mark.parametrize("bad", [5, True, {"state": "on"}, ["on", 5], ["on", None], [["on"]], ("on", "off")])
async def test_anything_but_states_is_refused(hass: HomeAssistant, bad: Any) -> None:
    _cfg, errors = _validated(hass, trigger_to_state=bad)
    assert errors == ["trigger_config.trigger_to_state must be a state or a list of states"]


async def test_a_compound_condition_takes_several_states(hass: HomeAssistant) -> None:
    hass.states.async_set(ENTITY, "ok")
    hass.states.async_set("sensor.level", "10")
    cfg: dict[str, Any] = {
        "type": "compound",
        "compound_logic": "AND",
        "conditions": [
            {"type": "threshold", "entity_id": "sensor.level", "trigger_above": 30},
            {"type": "state_change", "entity_id": ENTITY, "trigger_from_state": ["OK"], "trigger_to_state": ["Error", "stuck"]},
        ],
    }
    errors, _warnings = _validate_trigger_config(hass, cfg)
    assert errors == []
    assert cfg["conditions"][1]["trigger_from_state"] == "ok"
    assert cfg["conditions"][1]["trigger_to_state"] == ["error", "stuck"]

    cfg["conditions"][1]["trigger_to_state"] = ["a", 1]
    errors, _warnings = _validate_trigger_config(hass, cfg)
    assert errors == ["Condition 1: trigger_config.trigger_to_state must be a state or a list of states"]


def test_the_stored_shape_helpers() -> None:
    assert state_list("off") == ["off"]
    assert state_list([" Off", "standby", "OFF", 5, ""]) == ["Off", "standby"]
    assert state_list(None) == [] == state_list(5)
    assert stored_states([]) is None
    assert stored_states(["off"]) == "off"
    assert stored_states(["off", "standby"]) == ["off", "standby"]


# ─── through the WebSocket API, the export and the import ────────────────


@pytest.fixture
def global_entry(hass: HomeAssistant) -> MockConfigEntry:
    entry = MockConfigEntry(
        version=1, minor_version=2, domain=DOMAIN, title="Maintenance Supporter",
        data=build_global_entry_data(), source="user", unique_id=GLOBAL_UNIQUE_ID,
    )
    entry.add_to_hass(hass)
    return entry


def _object_entry(hass: HomeAssistant, tasks: dict[str, dict[str, Any]] | None = None) -> MockConfigEntry:
    entry = MockConfigEntry(
        version=1, minor_version=2, domain=DOMAIN, title="Robot",
        data=build_object_entry_data(tasks=tasks or {}), source="user", unique_id="maintenance_supporter_several_states",
    )
    entry.add_to_hass(hass)
    return entry


def _stored_rule(hass: HomeAssistant, entry_id: str, task_id: str) -> dict[str, Any]:
    entry = hass.config_entries.async_get_entry(entry_id)
    assert entry is not None
    rule: dict[str, Any] = entry.data[CONF_TASKS][task_id]["trigger_config"]
    return rule


async def _active(hass: HomeAssistant, task_id: str) -> Any:
    """The task's trigger as the panel reads it."""
    conn = make_ws_connection()
    await call_ws_handler(ws_get_objects, hass, conn, {"id": 9, "type": "maintenance_supporter/objects"})
    tasks = [t for obj in conn.send_result.call_args.args[1]["objects"] for t in obj["tasks"] if t["id"] == task_id]
    assert len(tasks) == 1
    return tasks[0]["trigger_active"]


async def test_create_and_update_over_the_websocket(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    hass.states.async_set(ENTITY, "ok")
    entry = _object_entry(hass)
    await setup_integration(hass, global_entry, entry)

    conn = make_ws_connection()
    await call_ws_handler(ws_create_task, hass, conn, {
        "id": 1, "type": "maintenance_supporter/task/create", "entry_id": entry.entry_id,
        "name": "Free the robot", "schedule_type": "sensor_based",
        "trigger_config": {"type": "state_change", "entity_id": ENTITY, "trigger_from_state": ["OK"], "trigger_to_state": ["Error", "stuck"]},
    })
    task_id = assert_ws_success(conn)["task_id"]
    rule = _stored_rule(hass, entry.entry_id, task_id)
    assert rule["trigger_from_state"] == "ok"
    assert rule["trigger_to_state"] == ["error", "stuck"]

    # The rule runs with what was stored: a change to a state that is none
    # of the To states does not count, one into them does.
    await hass.async_block_till_done()
    await _go(hass, "idle")
    assert await _active(hass, task_id) is False
    await _go(hass, "ok")
    await _go(hass, "error")
    await _go(hass, "stuck")
    assert await _active(hass, task_id) is True
    await _go(hass, "ok")
    assert await _active(hass, task_id) is False

    conn = make_ws_connection()
    await call_ws_handler(ws_update_task, hass, conn, {
        "id": 2, "type": "maintenance_supporter/task/update", "entry_id": entry.entry_id, "task_id": task_id,
        "trigger_config": {"type": "state_change", "entity_id": ENTITY, "trigger_from_state": ["ok", "idle"], "trigger_to_state": []},
    })
    assert_ws_success(conn)
    rule = _stored_rule(hass, entry.entry_id, task_id)
    assert rule["trigger_from_state"] == ["ok", "idle"]
    assert "trigger_to_state" not in rule

    conn = make_ws_connection()
    await call_ws_handler(ws_update_task, hass, conn, {
        "id": 3, "type": "maintenance_supporter/task/update", "entry_id": entry.entry_id, "task_id": task_id,
        "trigger_config": {"type": "state_change", "entity_id": ENTITY, "trigger_to_state": [f"s{i}" for i in range(MAX_TRIGGER_STATES + 1)]},
    })
    assert conn.send_error.called
    assert conn.send_error.call_args.args[1] == "invalid_trigger_config"
    assert _stored_rule(hass, entry.entry_id, task_id)["trigger_from_state"] == ["ok", "idle"]


def _rule_task(**rule: Any) -> dict[str, Any]:
    task = build_task_data(
        schedule_type="sensor_based", interval_days=None,
        trigger_config={"type": "state_change", "entity_id": ENTITY, "entity_ids": [ENTITY], "trigger_target_changes": 1, **rule},
    )
    task["name"] = "Free the robot"
    return task


def _imported(hass: HomeAssistant, name: str) -> dict[str, Any]:
    entry = next(e for e in hass.config_entries.async_entries(DOMAIN) if (e.data.get("object") or {}).get("name") == name)
    rule: dict[str, Any] = next(iter(entry.data[CONF_TASKS].values()))["trigger_config"]
    return rule


async def test_export_and_import_keep_a_list_and_a_string(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    hass.states.async_set(ENTITY, "ok")
    task = _rule_task(trigger_from_state="ok", trigger_to_state=["error", "stuck"])
    await setup_integration(hass, global_entry, _object_entry(hass, {task["id"]: task}))

    payload = json.loads(json.dumps(build_export_data(hass)))
    exported = payload["objects"][0]["tasks"][0]["trigger_config"]
    assert exported["trigger_from_state"] == "ok"
    assert exported["trigger_to_state"] == ["error", "stuck"]

    payload["objects"][0]["object"]["name"] = "Robot copy"
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": "x", "json_content": json.dumps(payload)})
    assert not conn.send_error.called, conn.send_error.call_args
    await hass.async_block_till_done()
    rule = _imported(hass, "Robot copy")
    assert rule["trigger_from_state"] == "ok"
    assert rule["trigger_to_state"] == ["error", "stuck"]


async def test_a_backup_from_before_loads_unchanged(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """A backup written before lists existed names one state per side as a
    string: it is stored as the string it was."""
    hass.states.async_set(ENTITY, "ok")
    task = _rule_task(trigger_from_state="ok", trigger_to_state="error")
    await setup_integration(hass, global_entry, _object_entry(hass, {task["id"]: task}))
    payload = json.loads(json.dumps(build_export_data(hass)))
    assert payload["objects"][0]["tasks"][0]["trigger_config"]["trigger_to_state"] == "error"
    payload["objects"][0]["object"]["name"] = "Old backup"
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": "x", "json_content": json.dumps(payload)})
    assert not conn.send_error.called, conn.send_error.call_args
    await hass.async_block_till_done()
    rule = _imported(hass, "Old backup")
    assert rule["trigger_from_state"] == "ok"
    assert rule["trigger_to_state"] == "error"


async def test_the_sensor_shows_the_states_as_stored(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    hass.states.async_set(ENTITY, "ok")
    task = _rule_task(trigger_to_state=["error", "stuck"])
    await setup_integration(hass, global_entry, _object_entry(hass, {task["id"]: task}))
    await hass.async_block_till_done()
    sensors = [s for s in hass.states.async_all("sensor") if s.attributes.get("trigger_type") == "state_change"]
    assert len(sensors) == 1
    assert sensors[0].attributes["trigger_to_state"] == ["error", "stuck"]
    assert sensors[0].attributes["trigger_from_state"] is None
