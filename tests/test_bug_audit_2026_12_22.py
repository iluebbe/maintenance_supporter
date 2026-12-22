"""The findings of the bug audit of 2026-12-22, backend side: what follows a
failed result (R), sensor rules (T, D1), parts, orders and the walk (C).
The panel's side has its tests in the frontend."""

from __future__ import annotations

from datetime import timedelta
from typing import Any
from unittest.mock import MagicMock, patch

from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import intent
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.maintenance_supporter.const import CONF_PARTS, CONF_TASKS
from custom_components.maintenance_supporter.helpers.parts import renamed_reminder
from custom_components.maintenance_supporter.helpers.rule_edit import carried_slots
from custom_components.maintenance_supporter.helpers.state_rule_start import reseed_edited_state_rule, state_rule_start
from custom_components.maintenance_supporter.intent import async_setup_intents
from custom_components.maintenance_supporter.intent_household import INTENT_BOUGHT_PART, INTENT_SHOPPING_LIST
from custom_components.maintenance_supporter.models.maintenance_task import MaintenanceTask
from custom_components.maintenance_supporter.parts_runtime import (
    async_change_part_stock,
    async_part_order,
    async_part_order_cancel,
    open_buy_task_id,
)
from custom_components.maintenance_supporter.repairs import _persist_trigger_repair
from custom_components.maintenance_supporter.websocket.objects import (
    ws_archive_object,
    ws_duplicate_object,
    ws_pause_object,
    ws_resume_object,
    ws_unarchive_object,
)
from custom_components.maintenance_supporter.websocket.parts import ws_update_part
from custom_components.maintenance_supporter.websocket.tasks import (
    ws_archive_task,
    ws_complete_task,
    ws_pause_task,
    ws_reset_task,
    ws_resume_task,
    ws_undo_completion,
    ws_update_history_entry,
    ws_update_task,
)

from .conftest import (
    assert_ws_success,
    build_task_data,
    get_task_store_state,
    make_global_entry,
    make_object_entry,
    set_sensor_state,
    setup_integration,
)
from .test_github_round_2026_11_13 import OIL, _garage, _live
from .test_notification_walk import LONG, SHORT, SOON, _household, _tap, _tasks
from .test_result_check_321 import CLEAN, REPLACE, TEST, _ago, _complete, _detector, _history, _pause_of, _stored, _view, _ws


def _part(hass: HomeAssistant, garage: Any, **fields: Any) -> None:
    live = _live(hass, garage)
    parts = {pid: dict(p) for pid, p in live.data[CONF_PARTS].items()}
    parts[OIL].update(fields)
    hass.config_entries.async_update_entry(live, data={**live.data, CONF_PARTS: parts})


# ─── C ───────────────────────────────────────────────────────────────────────


async def test_c1_an_order_after_a_done_reminder_gets_a_reminder(hass: HomeAssistant) -> None:
    garage = await _garage(hass)
    _part(hass, garage, reorder_threshold=2, restock_quantity=1)
    await hass.async_block_till_done()
    await async_change_part_stock(hass, _live(hass, garage), OIL, absolute=0)
    await hass.async_block_till_done()
    first = open_buy_task_id(_live(hass, garage), OIL)
    assert first is not None
    await _live(hass, garage).runtime_data.coordinator.complete_maintenance(first, restock_quantity=1)
    await hass.async_block_till_done()
    assert _live(hass, garage).runtime_data.store.get_part_stock(OIL) == 1
    await async_part_order(hass, _live(hass, garage), OIL, quantity=4, expected=dt_util.now().date() + timedelta(days=3))
    await hass.async_block_till_done()
    assert _live(hass, garage).runtime_data.store.get_part_order(OIL) is not None
    assert open_buy_task_id(_live(hass, garage), OIL) is not None, "C1: ordered, and nothing waits for the delivery"


async def test_c3_undo_of_a_receipt_keeps_the_reminder(hass: HomeAssistant) -> None:
    garage = await _garage(hass)
    result = await async_part_order(hass, _live(hass, garage), OIL, quantity=2)
    await hass.async_block_till_done()
    tid = result["task_id"]
    assert_ws_success(await _ws(hass, ws_complete_task, {"entry_id": garage.entry_id, "task_id": tid}))
    assert_ws_success(await _ws(hass, ws_undo_completion, {"entry_id": garage.entry_id, "task_id": tid}))
    await hass.async_block_till_done()
    live = _live(hass, garage)
    assert live.runtime_data.store.get_part_order(OIL) is not None
    assert open_buy_task_id(live, OIL) == tid, "C3: another reminder took its place"


async def test_c4_a_renamed_part_still_says_buy_after_cancel(hass: HomeAssistant) -> None:
    garage = await _garage(hass, stock=1)
    tid = str(open_buy_task_id(_live(hass, garage), OIL))
    await async_part_order(hass, _live(hass, garage), OIL)
    await hass.async_block_till_done()
    assert_ws_success(await _ws(hass, ws_update_part, {"entry_id": garage.entry_id, "part_id": OIL, "name": "Motor oil"}))
    await async_part_order_cancel(hass, _live(hass, garage), OIL)
    await hass.async_block_till_done()
    name = _live(hass, garage).data[CONF_TASKS][tid]["name"]
    assert not name.startswith("Receive"), f"C4: {name!r} with nothing on order"


# ─── R ───────────────────────────────────────────────────────────────────────


async def test_r1_a_follow_up_that_fails_keeps_the_first_waiting(hass: HomeAssistant) -> None:
    obj = await _detector(
        hass,
        rule={"due": REPLACE, "pause_self": True},
        replace={"ask_result": True, "on_fail": {"due": CLEAN, "pause": [TEST]}},
    )
    await _complete(hass, obj, TEST, result="failed")
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)
    await _complete(hass, obj, REPLACE, result="failed")
    assert _pause_of(hass, obj, TEST) == (True, CLEAN), f"R1: {_pause_of(hass, obj, TEST)}"


async def test_r2_reset_of_the_follow_up_releases_or_keeps_it_due(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert _view(hass, obj, REPLACE).status in ("due_soon", "overdue")
    assert_ws_success(await _ws(hass, ws_reset_task, {"entry_id": obj.entry_id, "task_id": REPLACE}))
    due = _view(hass, obj, REPLACE).status in ("due_soon", "overdue")
    assert due or _pause_of(hass, obj, TEST) == (False, None), f"R2 reset: next due {_view(hass, obj, REPLACE).next_due}, the test still waits"


async def test_r2_object_pause_and_resume(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert_ws_success(await _ws(hass, ws_pause_object, {"entry_id": obj.entry_id}))
    assert_ws_success(await _ws(hass, ws_resume_object, {"entry_id": obj.entry_id}))
    due = _view(hass, obj, REPLACE).status in ("due_soon", "overdue")
    assert due or _pause_of(hass, obj, TEST) == (False, None), f"R2 object: next due {_view(hass, obj, REPLACE).next_due}, the test: {_pause_of(hass, obj, TEST)}"


async def test_r2_last_performed_edited(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": REPLACE, "last_performed": _ago(0)}))
    due = _view(hass, obj, REPLACE).status in ("due_soon", "overdue")
    assert due or _pause_of(hass, obj, TEST) == (False, None), f"R2 edit: next due {_view(hass, obj, REPLACE).next_due}, the test: {_pause_of(hass, obj, TEST)}"


async def test_r6_a_backdated_failure_does_not_undo_a_later_replacement(hass: HomeAssistant) -> None:
    obj = await _detector(hass, replace={"last_performed": _ago(2)})
    when = dt_util.now() - timedelta(days=5)
    await _complete(hass, obj, TEST, result="failed", completed_at=when)
    assert _view(hass, obj, REPLACE).status == "ok", "R6: replaced two days ago, the failure is from five days ago"


async def test_r5_the_follow_up_with_a_quiet_sensor(hass: HomeAssistant) -> None:
    set_sensor_state(hass, "sensor.age", "10")
    obj = await _detector(
        hass,
        replace={
            "schedule": {"kind": "interval", "every": 3650, "unit": "days"},
            "trigger_config": {"type": "threshold", "entity_id": "sensor.age", "entity_ids": ["sensor.age"], "trigger_above": 90, "trigger_combinator": "all"},
        },
    )
    await _complete(hass, obj, TEST, result="failed")
    view = _view(hass, obj, REPLACE)
    assert view.status != "ok" or _pause_of(hass, obj, TEST) == (False, None), f"R5: {view.status}, the test waits: {_pause_of(hass, obj, TEST)}"


# ─── T / D ───────────────────────────────────────────────────────────────────

ENTITY = "sensor.pressure"
THRESHOLD = {"type": "threshold", "entity_id": ENTITY, "entity_ids": [ENTITY], "trigger_above": 90}


async def _one(hass: HomeAssistant, task: dict[str, Any], state: str = "10", attributes: dict[str, Any] | None = None) -> Any:
    hass.states.async_set(task["trigger_config"]["entity_id"], state, attributes or {})
    obj = make_object_entry(hass, tasks={TEST: task}, name="Machine", uid="machine_probe")
    await setup_integration(hass, make_global_entry(hass), obj)
    await hass.async_block_till_done()
    return obj


async def test_t1_the_dialog_keeps_a_weekday_schedule_beside_a_rule(hass: HomeAssistant) -> None:
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=None, last_performed=_ago(1)), "trigger_config": dict(THRESHOLD)}
    task["schedule"] = {"kind": "weekdays", "weekdays": [0]}
    for flat in ("schedule_type", "interval_days", "interval_unit", "interval_anchor"):
        task.pop(flat, None)
    obj = await _one(hass, task)
    assert _stored(hass, obj, TEST)["schedule"]["kind"] == "weekdays"
    # What the dialog sends for a save without a change (save-payload.ts).
    msg = {
        "entry_id": obj.entry_id, "task_id": TEST, "name": "Look", "schedule_type": "sensor_based", "due_date": None,
        "interval_days": None, "interval_anchor": "completion", "trigger_config": dict(THRESHOLD), "notes": "changed",
    }
    assert_ws_success(await _ws(hass, ws_update_task, msg))
    assert _stored(hass, obj, TEST).get("schedule", {}).get("kind") == "weekdays", f"T1: {_stored(hass, obj, TEST).get('schedule')}"


async def test_d1_a_season_survives_a_rule_beside_the_interval(hass: HomeAssistant) -> None:
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=14, last_performed=_ago(1)), "trigger_config": dict(THRESHOLD)}
    task["schedule"] = {"kind": "interval", "every": 14, "unit": "days", "season_months": [4, 5, 6, 7, 8, 9, 10]}
    for flat in ("schedule_type", "interval_days", "interval_unit", "interval_anchor"):
        task.pop(flat, None)
    obj = await _one(hass, task)
    assert _stored(hass, obj, TEST)["schedule"].get("season_months")
    msg = {
        "entry_id": obj.entry_id, "task_id": TEST, "name": "Look", "schedule_type": "sensor_based", "due_date": None,
        "interval_days": 14, "interval_unit": "days", "interval_anchor": "completion", "trigger_config": dict(THRESHOLD), "notes": "changed",
    }
    assert_ws_success(await _ws(hass, ws_update_task, msg))
    assert _stored(hass, obj, TEST)["schedule"].get("season_months"), f"D1: {_stored(hass, obj, TEST)['schedule']}"


async def test_t2_a_second_condition_keeps_the_counter(hass: HomeAssistant) -> None:
    km = "sensor.km"
    counter = {"type": "counter", "entity_id": km, "entity_ids": [km], "trigger_target_value": 15000, "trigger_delta_mode": True, "trigger_baseline_value": 20000}
    task = {**build_task_data(task_id=TEST, name="Service", interval_days=None, schedule_type="sensor_based", last_performed=_ago(30)), "trigger_config": counter}
    obj = await _one(hass, task, state="34000")
    await _complete(hass, obj, TEST)
    hass.states.async_set(km, "35000")
    await hass.async_block_till_done()
    await _complete(hass, obj, TEST)
    hass.states.async_set(km, "36000")
    hass.states.async_set(ENTITY, "10")
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "ok"
    both = {"type": "compound", "compound_logic": "OR", "conditions": [counter, dict(THRESHOLD)]}
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "schedule_type": "sensor_based", "trigger_config": both}))
    await hass.async_block_till_done()
    hass.states.async_set(km, "36010")
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "ok", f"T2: {_view(hass, obj, TEST).status} 1,000 km after the service"


async def test_t3_a_state_rule_on_an_attribute(hass: HomeAssistant) -> None:
    climate = "climate.living_room"
    rule = {"type": "state_change", "entity_id": climate, "entity_ids": [climate], "attribute": "hvac_action", "trigger_to_state": "heating", "trigger_target_changes": 1}
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=None, schedule_type="sensor_based", last_performed=_ago(1)), "trigger_config": rule}
    obj = await _one(hass, task, state="heat", attributes={"hvac_action": "idle"})
    hass.states.async_set(climate, "heat", {"hvac_action": "heating"})
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "triggered", f"T3: {_view(hass, obj, TEST).status}"


async def test_t4_a_changed_rule_starts_afresh(hass: HomeAssistant) -> None:
    other = "sensor.other"
    hass.states.async_set(other, "1")
    keep = {**THRESHOLD, "trigger_hold_until_done": True}
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=None, schedule_type="sensor_based", last_performed=_ago(1)), "trigger_config": keep}
    obj = await _one(hass, task, state="95")
    assert _view(hass, obj, TEST).status == "triggered"
    new = {**task["trigger_config"], "entity_id": other, "entity_ids": [other]}
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "trigger_config": new, "schedule_type": "sensor_based"}))
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status != "triggered", "T4: the new rule's sensor reads 1, the limit is 90"


async def test_t2c_running_hours(hass: HomeAssistant) -> None:
    km = "sensor.km"
    counter = {"type": "counter", "entity_id": km, "entity_ids": [km], "trigger_target_value": 15000, "trigger_delta_mode": True}
    task = {**build_task_data(task_id=TEST, name="Service", interval_days=None, schedule_type="sensor_based", last_performed=_ago(30)), "trigger_config": counter}
    obj = await _one(hass, task, state="20000")
    hass.states.async_set(km, "34900")
    hass.states.async_set(ENTITY, "10")
    await hass.async_block_till_done()
    both = {"type": "compound", "compound_logic": "OR", "conditions": [counter, dict(THRESHOLD)]}
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "schedule_type": "sensor_based", "trigger_config": both}))
    await hass.async_block_till_done()
    hass.states.async_set(km, "35100")
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "triggered", f"T2c: {_view(hass, obj, TEST).status} after 15,100 km"


# ─── more of R ───────────────────────────────────────────────────────────────


async def test_r1_a_follow_up_may_make_the_waiting_task_due(hass: HomeAssistant) -> None:
    """The new battery fails its own check: test again. The test waits for the
    battery at that moment, and a paused task cannot be made due."""
    obj = await _detector(hass, rule={"due": REPLACE, "pause_self": True}, replace={"ask_result": True, "on_fail": {"due": TEST}})
    await _complete(hass, obj, TEST, result="failed")
    await _complete(hass, obj, REPLACE, result="failed")
    await hass.async_block_till_done()
    assert _pause_of(hass, obj, TEST) == (False, None)
    assert _view(hass, obj, TEST).next_due <= _ago(-1)


async def test_r2_the_reset_starts_the_waiting_tasks_again(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert_ws_success(await _ws(hass, ws_reset_task, {"entry_id": obj.entry_id, "task_id": REPLACE}))
    await hass.async_block_till_done()
    assert _pause_of(hass, obj, TEST) == (False, None)
    assert _pause_of(hass, obj, CLEAN) == (False, None)


async def test_r2_a_reset_to_a_day_before_the_failure_answers_nothing(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert_ws_success(await _ws(hass, ws_reset_task, {"entry_id": obj.entry_id, "task_id": REPLACE, "date": _ago(3)}))
    await hass.async_block_till_done()
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)
    assert _view(hass, obj, REPLACE).next_due == _ago(0)


async def test_r2_the_follow_up_paused_on_its_own_comes_back_due(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert_ws_success(await _ws(hass, ws_pause_task, {"entry_id": obj.entry_id, "task_id": REPLACE}))
    assert_ws_success(await _ws(hass, ws_resume_task, {"entry_id": obj.entry_id, "task_id": REPLACE}))
    assert _view(hass, obj, REPLACE).next_due == _ago(0)
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)


async def test_r2_an_older_completion_corrected_leaves_it_due(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, REPLACE, completed_at=dt_util.now() - timedelta(days=20))
    await _complete(hass, obj, TEST, result="failed")
    stamp = _history(hass, obj, REPLACE)[-1]["timestamp"]
    new = (dt_util.now() - timedelta(days=15)).isoformat()
    msg = {"entry_id": obj.entry_id, "task_id": REPLACE, "original_timestamp": stamp, "timestamp": new}
    assert_ws_success(await _ws(hass, ws_update_history_entry, msg))
    await hass.async_block_till_done()
    assert _view(hass, obj, REPLACE).next_due == _ago(0)
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)


async def test_r6_a_replacement_from_before_the_failure_does_not_end_the_wait(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    await _complete(hass, obj, REPLACE, completed_at=dt_util.now() - timedelta(days=5))
    await hass.async_block_till_done()
    assert _view(hass, obj, REPLACE).next_due == _ago(0)
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)


async def test_r6_both_entered_later_in_their_order(hass: HomeAssistant) -> None:
    """Failed ten days ago, replaced five days ago, both entered today."""
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed", completed_at=dt_util.now() - timedelta(days=10))
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)
    await _complete(hass, obj, REPLACE, completed_at=dt_util.now() - timedelta(days=5))
    await hass.async_block_till_done()
    assert _pause_of(hass, obj, TEST) == (False, None)
    assert _view(hass, obj, REPLACE).status == "ok"


# ─── more of T ───────────────────────────────────────────────────────────────


def test_t2_conditions_carry_their_own_progress() -> None:
    a = {"type": "runtime", "entity_id": "switch.a", "trigger_runtime_hours": 5}
    b = {"type": "runtime", "entity_id": "switch.b", "trigger_runtime_hours": 5}
    a2 = {**a, "trigger_runtime_hours": 9}
    both = {"type": "compound", "conditions": [a, b]}
    assert carried_slots(a, both) == {"_compound_0_switch.a": "switch.a"}
    assert carried_slots(both, b) == {"switch.b": "_compound_1_switch.b"}
    assert carried_slots(both, {"type": "compound", "conditions": [b, a]}) == {
        "_compound_0_switch.b": "_compound_1_switch.b",
        "_compound_1_switch.a": "_compound_0_switch.a",
    }
    # Two on one sensor: the first goes, the second keeps its own count.
    assert carried_slots({"type": "compound", "conditions": [a, a2]}, a2) == {"switch.a": "_compound_1_switch.a"}
    # Its settings read back in another shape, a changed limit, another kind.
    assert carried_slots(both, {**a, "entity_ids": ["switch.a"], "trigger_for_minutes": None}) == {"switch.a": "_compound_0_switch.a"}
    assert carried_slots(both, a2) == {"switch.a": "_compound_0_switch.a"}
    assert carried_slots(both, {**a, "type": "counter"}) == {}
    assert carried_slots(both, {**a, "attribute": "x"}) == {}
    # A condition stored with its rule nested.
    assert carried_slots({"type": "compound", "conditions": [{"trigger_config": a}]}, a) == {"switch.a": "_compound_0_switch.a"}
    assert carried_slots(None, a) == {} and carried_slots(a, None) == {}


async def test_t2_a_condition_removed_moves_the_others_with_their_count(hass: HomeAssistant) -> None:
    km = "sensor.km"
    hass.states.async_set(ENTITY, "10")
    counter = {"type": "counter", "entity_id": km, "entity_ids": [km], "trigger_target_value": 15000, "trigger_delta_mode": True}
    three = {"type": "compound", "entity_id": km, "compound_logic": "OR", "conditions": [dict(THRESHOLD), {**THRESHOLD, "trigger_above": 95}, counter]}
    task = {**build_task_data(task_id=TEST, name="Service", interval_days=None, schedule_type="sensor_based", last_performed=_ago(30)), "trigger_config": three}
    obj = await _one(hass, task, state="20000")
    hass.states.async_set(km, "34900")
    await hass.async_block_till_done()
    two = {**three, "conditions": three["conditions"][1:]}
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "schedule_type": "sensor_based", "trigger_config": two}))
    hass.states.async_set(km, "35100")
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "triggered"


async def test_t3_the_attribute_ends_the_rule_too_and_starts_it(hass: HomeAssistant) -> None:
    climate = "climate.living_room"
    rule = {"type": "state_change", "entity_id": climate, "entity_ids": [climate], "attribute": "hvac_action", "trigger_to_state": "Heating", "trigger_target_changes": 1}
    assert state_rule_start(hass, rule) == {}
    hass.states.async_set(climate, "heat", {"hvac_action": "heating"})
    assert state_rule_start(hass, rule) == {climate: {"last_state": "unknown"}}
    store = MagicMock()
    store.get_trigger_runtime.return_value = {}
    assert reseed_edited_state_rule(hass, store, TEST, {**rule, "attribute": None}, rule), "it reads something else now"
    assert not reseed_edited_state_rule(hass, store, TEST, dict(rule), rule)
    # The state alone reads the word, the attribute does not.
    hass.states.async_set(climate, "heating", {"hvac_action": "idle"})
    assert state_rule_start(hass, rule) == {}
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=None, schedule_type="sensor_based", last_performed=_ago(1)), "trigger_config": rule}
    obj = await _one(hass, task, state="heat", attributes={"hvac_action": "idle"})
    for attributes, status in (({"hvac_action": "heating"}, "triggered"), ({"hvac_action": "heating", "temperature": 21}, "triggered"), ({}, "ok")):
        hass.states.async_set(climate, "heat", attributes)
        await hass.async_block_till_done()
        assert _view(hass, obj, TEST).status == status, attributes


async def test_t4_a_changed_limit_keeps_the_task(hass: HomeAssistant) -> None:
    keep = {**THRESHOLD, "trigger_hold_until_done": True}
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=None, schedule_type="sensor_based", last_performed=_ago(1)), "trigger_config": keep}
    obj = await _one(hass, task, state="95")
    msg = {"entry_id": obj.entry_id, "task_id": TEST, "trigger_config": {**keep, "trigger_above": 99}, "schedule_type": "sensor_based"}
    assert_ws_success(await _ws(hass, ws_update_task, msg))
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "triggered", "the same sensor: held until it is done"


async def test_t5_a_replaced_sensor_and_a_copied_object_start_due(hass: HomeAssistant) -> None:
    old, new = "binary_sensor.old", "binary_sensor.new"
    hass.states.async_set(new, "on")
    rule = {"type": "state_change", "entity_id": old, "entity_ids": [old], "trigger_to_state": "on", "trigger_target_changes": 1}
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=None, schedule_type="sensor_based", last_performed=_ago(1)), "trigger_config": rule}
    obj = await _one(hass, task, state="off")
    assert _view(hass, obj, TEST).status == "ok"
    repaired = {**_stored(hass, obj, TEST), "trigger_config": {**rule, "entity_id": new, "entity_ids": [new]}}
    await _persist_trigger_repair(hass, hass.config_entries.async_get_entry(obj.entry_id), TEST, repaired, "trigger_replaced", "x")
    await hass.config_entries.async_reload(obj.entry_id)
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "triggered"

    answer = assert_ws_success(await _ws(hass, ws_duplicate_object, {"entry_id": obj.entry_id}))
    await hass.async_block_till_done()
    copy = hass.config_entries.async_get_entry(answer["entry_id"])
    (copied,) = copy.data[CONF_TASKS]
    assert copy.runtime_data.coordinator.task_result(copied).status == "triggered"


async def test_t6_a_template_that_ended_between_two_looks_is_recorded(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    until = (dt_util.utcnow() + timedelta(hours=2)).isoformat()
    rule = {"type": "template", "value_template": "{{ now() < as_datetime('" + until + "') }}", "auto_complete_on_recovery": True}
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=None, schedule_type="sensor_based", last_performed=_ago(1)), "trigger_config": rule}
    obj = make_object_entry(hass, tasks={TEST: task}, name="Machine", uid="machine_probe")
    await setup_integration(hass, make_global_entry(hass), obj)
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "triggered"
    # The clock moves on, HA's own minute tick has not come: the refresh is first.
    freezer.tick(timedelta(hours=2, seconds=10))
    await hass.config_entries.async_get_entry(obj.entry_id).runtime_data.coordinator.async_refresh_now()
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "ok"
    assert [entry["type"] for entry in _history(hass, obj, TEST)][-1] == "completed"


# ─── more of C ───────────────────────────────────────────────────────────────


async def test_c2_the_walk_follows_the_person_of_the_day(hass: HomeAssistant) -> None:
    anna = (await hass.auth.async_create_user("Anna")).id
    ben = (await hass.auth.async_create_user("Ben")).id
    rota = {
        "assignee_pool": [anna, ben],
        "rotation_strategy": "by_weekday",
        "weekday_assignees": [anna] * 7,
    }
    entry, _phone = await _household(hass, tasks=_tasks(**{LONG: rota, SHORT: {"responsible_user_id": ben}, SOON: {"responsible_user_id": anna}}))
    with patch("custom_components.maintenance_supporter.listeners.async_walk_on") as walk:
        await _tap(hass, entry, "SNOOZE", LONG)
    assert walk.call_args.kwargs["audience"] == [anna]


async def test_c4_the_name_follows_the_part(hass: HomeAssistant) -> None:
    assert renamed_reminder("Receive Engine oil", "Engine oil", "Motor oil", "en") == "Receive Motor oil"
    assert renamed_reminder("Buy Engine oil", "Engine oil", "Motor oil", "en") == "Buy Motor oil"
    assert renamed_reminder("Ask Anna for oil", "Engine oil", "Motor oil", "en") is None
    assert renamed_reminder("Buy Engine oil", "Engine oil", "Engine oil", "en") is None


async def test_c5_what_is_on_order_need_not_be_bought(hass: HomeAssistant) -> None:
    await async_setup_intents(hass)
    garage = await _garage(hass, stock=1)

    async def said() -> str:
        answer = await intent.async_handle(hass, "test", INTENT_SHOPPING_LIST, {}, language="en")
        return str(answer.speech["plain"]["speech"])

    name = _live(hass, garage).data[CONF_PARTS][OIL]["name"]
    assert name in await said()
    await async_part_order(hass, _live(hass, garage), OIL)
    await hass.async_block_till_done()
    assert name not in await said()


# ─── What was decided afterwards ─────────────────────────────────────────────


async def test_r2_a_follow_up_that_is_retired_releases_the_waiting_tasks(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)
    assert_ws_success(await _ws(hass, ws_archive_task, {"entry_id": obj.entry_id, "task_id": REPLACE}))
    await hass.async_block_till_done()
    for tid in (TEST, CLEAN):
        assert _pause_of(hass, obj, tid) == (False, None)
    assert get_task_store_state(hass, obj.entry_id, CLEAN)["last_performed"] == _ago(0), "a fresh cycle, as after every pause"


async def test_r2_a_follow_up_that_is_switched_off_releases_them_too(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": REPLACE, "enabled": False}))
    await hass.async_block_till_done()
    assert _pause_of(hass, obj, TEST) == (False, None)
    assert _pause_of(hass, obj, CLEAN) == (False, None)


async def test_r2_an_archived_object_keeps_its_wait(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    for handler in (ws_archive_object, ws_unarchive_object):
        assert_ws_success(await _ws(hass, handler, {"entry_id": obj.entry_id}))
        await hass.async_block_till_done()
        assert _pause_of(hass, obj, TEST) == (True, REPLACE), handler


def _planned(override: str | None, **fields: Any) -> MaintenanceTask:
    data = {"id": "t", "object_id": "o", "name": "Replace", "last_performed": "2022-01-01", "due_override": override, **fields}
    return MaintenanceTask.from_dict(data)


TEN_YEARS = {"schedule": {"kind": "interval", "every": 10, "unit": "years", "anchor": "planned"}}
EVERY_MARCH = {"schedule": {"kind": "day_of_month", "day": 15, "months": [3]}, "last_performed": "2026-03-15"}


def test_r7_brought_forward_by_years_the_plan_stays(freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to("2026-12-22 12:00:00+00:00")
    for close in ("complete", "skip"):
        task = _planned("2026-12-22", **TEN_YEARS)
        getattr(task, close)()
        assert str(task.next_due) == "2032-01-01", close
    # Never done: the plan counts from the day the task was made.
    task = _planned("2026-12-22", **{**TEN_YEARS, "last_performed": None, "created_at": "2022-01-01"})
    task.complete()
    assert str(task.next_due) == "2032-01-01"
    # Nobody brought it forward: an early completion covers the coming date.
    task = _planned(None, **TEN_YEARS)
    task.complete()
    assert str(task.next_due) == "2042-01-01"


def test_r7_nearer_to_the_coming_date_it_covers_that(freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to("2031-12-20 12:00:00+00:00")
    task = _planned("2031-12-20", **TEN_YEARS)
    task.complete()
    assert str(task.next_due) == "2042-01-01"
    freezer.move_to("2026-04-20 12:00:00+00:00")
    task = _planned("2026-04-20", **EVERY_MARCH)
    task.complete()
    assert str(task.next_due) == "2027-03-15"
    freezer.move_to("2027-03-01 12:00:00+00:00")
    task = _planned("2027-03-01", **EVERY_MARCH)
    task.complete()
    assert str(task.next_due) == "2028-03-15"


async def test_t8_a_fault_that_changes_its_name_is_still_held(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    rule = {"type": "state_change", "entity_id": ENTITY, "entity_ids": [ENTITY], "trigger_from_state": "ok", "trigger_for_minutes": 10}
    task = {**build_task_data(task_id=TEST, name="Dock", interval_days=None, schedule_type="sensor_based", last_performed=_ago(5)), "trigger_config": rule}
    obj = await _one(hass, task, state="ok")

    async def after(minutes: int, state: str | None = None) -> bool:
        freezer.tick(timedelta(minutes=minutes))
        async_fire_time_changed(hass, dt_util.utcnow())
        await hass.async_block_till_done()
        if state is not None:
            set_sensor_state(hass, ENTITY, state)
            await hass.async_block_till_done()
        return bool(_view(hass, obj, TEST).status == "triggered")

    await after(1, "error_1")
    await after(2, "error_2")
    assert not await after(7), "nine minutes away from ok"
    assert await after(2), "T8: eleven minutes away from ok"
    # A fault that ends inside the window is still none.
    assert_ws_success(await _ws(hass, ws_complete_task, {"entry_id": obj.entry_id, "task_id": TEST}))
    await after(1, "ok")
    await after(1, "error_1")
    await after(2, "ok")
    assert not await after(20)


async def test_c5_bought_without_a_number_is_what_was_ordered(hass: HomeAssistant) -> None:
    await async_setup_intents(hass)
    garage = await _garage(hass, stock=1)
    _part(hass, garage, restock_quantity=5)
    await hass.async_block_till_done()
    name = _live(hass, garage).data[CONF_PARTS][OIL]["name"]

    async def bought(**said: Any) -> float:
        before = _live(hass, garage).runtime_data.store.get_part_stock(OIL)
        slots = {"name": {"value": name}, **{key: {"value": value} for key, value in said.items()}}
        await intent.async_handle(hass, "test", INTENT_BOUGHT_PART, slots, language="en")
        await hass.async_block_till_done()
        return float(_live(hass, garage).runtime_data.store.get_part_stock(OIL) - before)

    await async_part_order(hass, _live(hass, garage), OIL, quantity=2)
    await hass.async_block_till_done()
    assert await bought() == 2
    assert _live(hass, garage).runtime_data.store.get_part_order(OIL) is None
    assert await bought() == 5, "nothing on order: the usual amount"
    await async_part_order(hass, _live(hass, garage), OIL, quantity=2)
    await hass.async_block_till_done()
    assert await bought(quantity=3) == 3, "a number said counts"
