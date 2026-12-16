"""Outside review of 2026-12-06, lane A2: undo, triggers, upload, setup.

Each section names its finding (H12, H13, bug review 2026-12-05 N10-4 part
b, H6, H10, K1, H9).
"""

from __future__ import annotations

import asyncio
import json
from dataclasses import replace
from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from aiohttp import FormData
from homeassistant.config_entries import ConfigEntryDisabler, ConfigEntryState
from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers import intent
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator

import custom_components.maintenance_supporter as ms
from custom_components.maintenance_supporter.config_flow import MaintenanceSupporterConfigFlow
from custom_components.maintenance_supporter.const import (
    CONF_PARTS,
    CONF_TASKS,
    DOCUMENT_STORE_KEY,
    DOMAIN,
    EVENT_UNSUBS_KEY,
    NOTIFICATION_MANAGER_KEY,
    HistoryEntryType,
)
from custom_components.maintenance_supporter.entity.triggers.counter import DROP_CONFIRM_SECONDS, CounterTrigger
from custom_components.maintenance_supporter.helpers import voice_undo
from custom_components.maintenance_supporter.helpers.aggregate import object_id_for_entry
from custom_components.maintenance_supporter.helpers.coordinator_data import task_results
from custom_components.maintenance_supporter.helpers.completion_requirements import MAX_UNATTACHED_PHOTOS_PER_OBJECT, unattached_photo_ids
from custom_components.maintenance_supporter.helpers.documents import DocumentStore
from custom_components.maintenance_supporter.helpers.notification_manager import STATE_STORE_KEY
from custom_components.maintenance_supporter.helpers.todo_mirror import MIRROR_STATE_KEY, TODO_MIRROR_KEY
from custom_components.maintenance_supporter.helpers.status import compute_live_status
from custom_components.maintenance_supporter.helpers.task_persist import async_move_task
from custom_components.maintenance_supporter.helpers.task_trace import TASK_TRACE_KEY, TRACE_STORE_KEY
from custom_components.maintenance_supporter.intent import INTENT_UNDO, async_setup_intents
from custom_components.maintenance_supporter.models.maintenance_task import MaintenanceStatus, MaintenanceTask
from custom_components.maintenance_supporter.views import UPLOAD_URL
from custom_components.maintenance_supporter.websocket.tasks_actions import ws_complete_task, ws_undo_completion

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
from .test_todo_mirror import FAMILY, KIDS, SUMMARY
from .test_todo_mirror import _setup as mirror_setup

TODAY = MaintenanceSupporterConfigFlow.MINOR_VERSION


def _live(hass: HomeAssistant, entry: MockConfigEntry) -> MockConfigEntry:
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    return live


def _coordinator(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    return _live(hass, entry).runtime_data.coordinator


def _status(hass: HomeAssistant, entry: MockConfigEntry) -> str:
    return str(_coordinator(hass, entry).data[CONF_TASKS][TASK_ID_1].status)


def _entries(hass: HomeAssistant, entry: MockConfigEntry, kind: str) -> list[dict[str, Any]]:
    history = _coordinator(hass, entry)._get_merged_tasks_data()[TASK_ID_1].get("history") or []
    return [h for h in history if h.get("type") == kind]


async def _sensor_task(hass: HomeAssistant, uid: str, trigger: dict[str, Any], **task_extra: Any) -> MockConfigEntry:
    task = build_task_data(name="Service", schedule_type="sensor_based", interval_days=None, trigger_config=trigger) | task_extra
    obj = make_object_entry(hass, tasks={TASK_ID_1: task}, name="Machine", uid=uid, minor_version=TODAY)
    await setup_integration(hass, make_global_entry(hass), obj)
    await hass.async_block_till_done()
    return obj


async def _reading(hass: HomeAssistant, entity_id: str, value: str) -> None:
    hass.states.async_set(entity_id, value)
    await hass.async_block_till_done()


# ─── H12: a delta counter completed while its sensor is out ─────────────────

ODOMETER = "sensor.review_odometer"


def _delta(target: float = 100) -> dict[str, Any]:
    return {"type": "counter", "entity_id": ODOMETER, "entity_ids": [ODOMETER], "trigger_target_value": target, "trigger_delta_mode": True}


async def test_h12_a_completion_during_an_outage_counts_from_the_first_reading_after_it(hass: HomeAssistant) -> None:
    """Reading, then unavailable, then completed, then back with a higher
    count. The listener keeps the last reading through the outage, and the
    completion took it for the new start: 590 of the old count, back at 700,
    read as 110 of 100 and fired the task just done."""
    hass.states.async_set(ODOMETER, "500")
    obj = await _sensor_task(hass, "h12", _delta())
    await _reading(hass, ODOMETER, "590")
    assert _status(hass, obj) == MaintenanceStatus.OK
    await _reading(hass, ODOMETER, "unavailable")

    await _coordinator(hass, obj).complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()
    store = _live(hass, obj).runtime_data.store
    assert store.get_trigger_runtime(TASK_ID_1, ODOMETER).get("rebaseline_pending") is True, "the new start waits for a reading"

    await _reading(hass, ODOMETER, "700")
    assert _status(hass, obj) == MaintenanceStatus.OK
    assert _entries(hass, obj, "triggered") == []
    runtime = store.get_trigger_runtime(TASK_ID_1, ODOMETER)
    assert runtime.get("baseline_value") == 700 and "rebaseline_pending" not in runtime

    await _reading(hass, ODOMETER, "800")  # and from there it counts as ever
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED


def _mock_host(hass: HomeAssistant) -> Any:
    host = MagicMock()
    host.hass = hass
    host.entity_id = "sensor.review_service"
    host._task_id = TASK_ID_1
    host.async_update_trigger_state = MagicMock(return_value=True)
    coordinator = AsyncMock()
    coordinator.note_trigger_edge = MagicMock()
    host.coordinator = coordinator
    return host


@pytest.mark.parametrize("gone", ["unavailable", "unknown", None])
async def test_h12_no_live_state_defers_the_new_start(hass: HomeAssistant, gone: str | None) -> None:
    hass.states.async_set(ODOMETER, "590")
    trigger = CounterTrigger(hass, _mock_host(hass), {**_delta(), "attribute": None, "trigger_baseline_value": 500})
    await trigger.async_setup()
    if gone is None:
        hass.states.async_remove(ODOMETER)
    else:
        hass.states.async_set(ODOMETER, gone)
    await hass.async_block_till_done()
    assert trigger._current_value == 590, "the outage leaves the last reading in place"

    trigger.reset()
    assert trigger._reset_pending is True and trigger._baseline_value == 500

    hass.states.async_set(ODOMETER, "700")
    await hass.async_block_till_done()
    assert (trigger._baseline_value, trigger._reset_pending, trigger._triggered) == (700, False, False)
    await trigger.async_teardown()


async def test_h12_a_sensor_that_reports_starts_over_at_once(hass: HomeAssistant) -> None:
    """The other side: nothing is deferred while the entity has a reading."""
    hass.states.async_set(ODOMETER, "590")
    trigger = CounterTrigger(hass, _mock_host(hass), {**_delta(), "attribute": None, "trigger_baseline_value": 500})
    await trigger.async_setup()
    trigger.reset()
    assert (trigger._baseline_value, trigger._reset_pending) == (590, False)
    await trigger.async_teardown()


async def test_h12_the_absolute_counter_has_no_start_to_defer(hass: HomeAssistant) -> None:
    hass.states.async_set(ODOMETER, "590")
    trigger = CounterTrigger(hass, _mock_host(hass), {**_delta(), "attribute": None, "trigger_delta_mode": False})
    await trigger.async_setup()
    hass.states.async_set(ODOMETER, "unavailable")
    await hass.async_block_till_done()
    trigger.reset()
    assert trigger._reset_pending is False
    await trigger.async_teardown()


# ─── H13: a count that starts at zero has recovered ─────────────────────────

PUMP = "switch.review_pump"


async def test_h13_a_delta_counter_reaching_its_target_again_fires_inside_the_cooldown(hass: HomeAssistant) -> None:
    """A counter with a target of 1: fired at 6, completed, and the next
    reading (7) is one more. The reset never marked the count as back on
    the normal side, so that firing was dropped as the old one and the
    task read OK for the ten minutes of the completion cooldown."""
    hass.states.async_set(ODOMETER, "5")
    obj = await _sensor_task(hass, "h13", _delta(target=1))
    await _reading(hass, ODOMETER, "6")
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED
    coordinator = _coordinator(hass, obj)
    await coordinator.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.OK

    with patch.object(coordinator, "note_trigger_edge", wraps=coordinator.note_trigger_edge) as edge:
        await _reading(hass, ODOMETER, "7")
        assert edge.call_args.kwargs == {"recovered": True}, "counted from zero: a new firing"
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED
    assert len(_entries(hass, obj, "triggered")) == 2


async def test_h13_the_runtime_reaching_its_hours_again_fires_inside_the_cooldown(hass: HomeAssistant, freezer: Any) -> None:
    start = dt_util.utcnow()
    hass.states.async_set(PUMP, "on")
    obj = await _sensor_task(hass, "h13r", {"type": "runtime", "entity_id": PUMP, "entity_ids": [PUMP], "trigger_runtime_hours": 0.01})
    freezer.move_to(start + timedelta(minutes=1))
    await _reading(hass, PUMP, "off")
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED, "a minute of 36 seconds"
    await _reading(hass, PUMP, "on")
    coordinator = _coordinator(hass, obj)
    await coordinator.complete_maintenance(TASK_ID_1)  # the pump runs on: no event says "zero"
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.OK

    freezer.move_to(start + timedelta(minutes=2))
    with patch.object(coordinator, "note_trigger_edge", wraps=coordinator.note_trigger_edge) as edge:
        await _reading(hass, PUMP, "off")
        assert edge.call_args.kwargs == {"recovered": True}, "the hours started at zero: a new firing"
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED


async def test_h13_a_counter_that_moved_during_a_reload_fires_at_setup(hass: HomeAssistant) -> None:
    """The reset also puts "seen on the normal side" on record, so a setup
    inside the cooldown does not take the target reached meanwhile for the
    reading the completion left standing."""
    hass.states.async_set(ODOMETER, "5")
    obj = await _sensor_task(hass, "h13s", _delta(target=1))
    await _reading(hass, ODOMETER, "6")
    await _coordinator(hass, obj).complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()

    assert await hass.config_entries.async_unload(obj.entry_id)
    await _reading(hass, ODOMETER, "7")
    assert await hass.config_entries.async_setup(obj.entry_id)
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED
    assert len(_entries(hass, obj, "triggered")) == 2


async def test_h13_a_pump_that_ran_through_a_reload_fires_at_setup(hass: HomeAssistant, freezer: Any) -> None:
    start = dt_util.utcnow()
    hass.states.async_set(PUMP, "on")
    obj = await _sensor_task(hass, "h13t", {"type": "runtime", "entity_id": PUMP, "entity_ids": [PUMP], "trigger_runtime_hours": 0.01})
    freezer.move_to(start + timedelta(minutes=1))
    await _reading(hass, PUMP, "off")
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED
    await _reading(hass, PUMP, "on")
    await _coordinator(hass, obj).complete_maintenance(TASK_ID_1)  # the pump runs on
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.OK

    assert await hass.config_entries.async_unload(obj.entry_id)
    freezer.move_to(start + timedelta(minutes=2))
    assert await hass.config_entries.async_setup(obj.entry_id)
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED


async def test_h13_the_absolute_counter_is_still_a_level(hass: HomeAssistant) -> None:
    """Its reading stays over the target after a completion: firing again
    from there is the old episode, as for a threshold."""
    hass.states.async_set(ODOMETER, "5")
    obj = await _sensor_task(hass, "h13a", {**_delta(target=10), "trigger_delta_mode": False})
    await _reading(hass, ODOMETER, "10")
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED
    coordinator = _coordinator(hass, obj)
    await coordinator.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()

    with patch.object(coordinator, "note_trigger_edge", wraps=coordinator.note_trigger_edge) as edge:
        await _reading(hass, ODOMETER, "11")
        assert edge.call_args.kwargs == {"recovered": False}
    assert _status(hass, obj) == MaintenanceStatus.OK


# ─── N10-4 (b): the idle count never starts before the last completion ──────

LATCH = "binary_sensor.review_shed_latch"
IDLE = {"type": "idle", "entity_id": LATCH, "entity_ids": [LATCH], "trigger_idle_days": 7}


def _idle_since(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    raw = _live(hass, entry).runtime_data.store.get_trigger_runtime(TASK_ID_1, LATCH).get("idle_since")
    return dt_util.parse_datetime(raw) if raw else None


async def test_n10_4_a_completion_without_a_task_sensor_is_where_the_quiet_starts(
    hass: HomeAssistant, freezer: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Done while the object reloads: nobody hears the reset, so the start
    on record is cleared (A9-1). The next setup took Home Assistant's last
    change for the start, a month before the completion, and the task just
    done was triggered again."""
    now = dt_util.utcnow()
    freezer.move_to(now - timedelta(days=30))
    hass.states.async_set(LATCH, "off")
    freezer.move_to(now)
    obj = await _sensor_task(hass, "n104b", dict(IDLE))
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED, "quiet for a month"
    coordinator = _coordinator(hass, obj)
    store = _live(hass, obj).runtime_data.store

    host = coordinator._trigger_hosts.pop(TASK_ID_1)
    with monkeypatch.context() as during_reload:
        during_reload.setattr("custom_components.maintenance_supporter.coordinator_base.async_dispatcher_send", MagicMock())
        await coordinator.complete_maintenance(TASK_ID_1)
    coordinator._trigger_hosts[TASK_ID_1] = host
    assert store.get_trigger_runtime(TASK_ID_1) == {}, "the start on record is gone"

    freezer.move_to(now + timedelta(minutes=1))
    await hass.config_entries.async_reload(obj.entry_id)
    await hass.async_block_till_done()
    since = _idle_since(hass, obj)
    assert since is not None and since >= now, "not before the completion"

    freezer.move_to(now + timedelta(minutes=20))  # the completion cooldown is over
    await _coordinator(hass, obj).async_refresh()
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.OK
    assert len(_entries(hass, obj, "triggered")) == 1, "only the firing before the completion"


async def test_n10_4_a_change_after_the_last_completion_is_still_the_start(hass: HomeAssistant, freezer: Any) -> None:
    """The other side: the last change counts when it is the later one."""
    now = dt_util.utcnow()
    done = {"type": "completed", "timestamp": (now - timedelta(days=10)).isoformat()}
    late = {"type": "triggered", "timestamp": (now - timedelta(days=1)).isoformat()}  # no completion: no start
    freezer.move_to(now - timedelta(days=2))
    hass.states.async_set(LATCH, "off")
    freezer.move_to(now)
    obj = await _sensor_task(hass, "n104c", dict(IDLE), history=[done, late], last_performed=(now - timedelta(days=10)).date().isoformat())
    assert _idle_since(hass, obj) == now - timedelta(days=2)


# ─── H6: undo while the object reloads ──────────────────────────────────────

FILTER = "p_filter"
WHO = "mock-ws-user"


async def _softener(hass: HomeAssistant, uid: str) -> MockConfigEntry:
    """A task that uses two filters of ten, completed in the panel."""
    last = (dt_util.now() - timedelta(days=40)).date().isoformat()
    task = build_task_data(name="Change the filter", last_performed=last) | {"consumes_parts": [{"part_id": FILTER, "quantity": 2}]}
    parts = {FILTER: {"id": FILTER, "name": "Water filter", "unit": "pcs", "auto_buy_task": False}}
    obj = make_object_entry(hass, tasks={TASK_ID_1: task}, name="Softener", uid=uid, minor_version=TODAY, extra_data={CONF_PARTS: parts})
    await setup_integration(hass, make_global_entry(hass), obj)
    store = obj.runtime_data.store
    store.set_part_stock(FILTER, 10)
    await store.async_save()
    conn = make_ws_connection()
    conn.user.id = WHO
    await call_ws_handler(ws_complete_task, hass, conn, {"id": 1, "type": "x", "entry_id": obj.entry_id, "task_id": TASK_ID_1})
    assert assert_ws_success(conn)["undo"] is True
    await hass.async_block_till_done()
    assert (store.get_part_stock(FILTER), len(_completions(store))) == (8, 1)
    return obj


def _completions(store: Any) -> list[dict[str, Any]]:
    return [h for h in store.get_history(TASK_ID_1) if h.get("type") == HistoryEntryType.COMPLETED]


async def test_h6_the_panels_undo_waits_out_a_reload_of_the_object(hass: HomeAssistant) -> None:
    """Between the unload and the next setup the object has no coordinator:
    the undo put the two filters back, left the completion in the history
    and answered success."""
    obj = await _softener(hass, "h6ws")
    store = obj.runtime_data.store
    conn = make_ws_connection()
    conn.user.id = WHO
    await obj.setup_lock.acquire()
    try:
        with patch.object(obj, "runtime_data", None):
            call = hass.async_create_task(
                call_ws_handler(ws_undo_completion, hass, conn, {"id": 2, "type": "x", "entry_id": obj.entry_id, "task_id": TASK_ID_1})
            )
            await asyncio.sleep(0.3)
            assert not conn.send_result.called and not conn.send_error.called, "it waits while the object reloads"
            assert (store.get_part_stock(FILTER), len(_completions(store))) == (8, 1), "and takes nothing back by halves"
    finally:
        obj.setup_lock.release()
    await call
    await hass.async_block_till_done()
    assert_ws_success(conn)
    assert (store.get_part_stock(FILTER), _completions(store)) == (10, [])


async def test_h6_undo_by_voice_waits_out_a_reload_of_the_object(hass: HomeAssistant) -> None:
    await async_setup_intents(hass)
    obj = await _softener(hass, "h6voice")
    store = obj.runtime_data.store
    # The panel's record under the key of a voice without a person.
    hass.data[voice_undo._DATA_KEY]["anonymous"] = hass.data[voice_undo._DATA_KEY].pop(voice_undo.user_actor(WHO))
    await obj.setup_lock.acquire()
    try:
        with patch.object(obj, "runtime_data", None):
            call = hass.async_create_task(intent.async_handle(hass, "test", INTENT_UNDO, {}, language="en", context=Context()))
            await asyncio.sleep(0.3)
            assert not call.done(), "it waits while the object reloads"
            assert (store.get_part_stock(FILTER), len(_completions(store))) == (8, 1)
    finally:
        obj.setup_lock.release()
    response = await call
    await hass.async_block_till_done()
    assert response.error_code is None
    assert (store.get_part_stock(FILTER), _completions(store)) == (10, [])


async def test_h6_the_comparison_reads_the_store_a_reload_keeps(hass: HomeAssistant) -> None:
    """Read through the loaded entry only, the task had no record while the
    object reloads: nothing was compared, and a task somebody had changed
    in between read as unchanged."""
    obj = await _softener(hass, "h6cap")
    store = obj.runtime_data.store
    record = voice_undo.peek_as(hass, voice_undo.user_actor(WHO))
    assert record is not None
    with patch.object(obj, "runtime_data", None):
        now = voice_undo.capture(hass, obj.entry_id, TASK_ID_1)
        assert now.task is not None and now.task == record.after.task
        assert now.stocks.get((obj.entry_id, FILTER)) == 8, "a pool owner in the middle of a reload is in the picture too"
        assert voice_undo.unchanged_since(hass, record) is True
        store.update_task_state(TASK_ID_1, last_performed="2026-01-01")  # somebody else's change
        assert voice_undo.unchanged_since(hass, record) is False


# ─── H6, second part: undo for an object that is not loaded at all ──────────


async def _undo_in_the_panel(hass: HomeAssistant, obj: MockConfigEntry) -> Any:
    conn = make_ws_connection()
    conn.user.id = WHO
    await call_ws_handler(ws_undo_completion, hass, conn, {"id": 2, "type": "x", "entry_id": obj.entry_id, "task_id": TASK_ID_1})
    await hass.async_block_till_done()
    return conn


async def test_h6_the_panels_undo_refuses_for_an_object_that_is_switched_off(hass: HomeAssistant) -> None:
    """No reload to wait for and no coordinator: the two filters went back,
    the completion stayed, the answer said undone. Now it is refused, nothing
    is taken back, and the undo works once the object is there again."""
    obj = await _softener(hass, "h6off")
    store = obj.runtime_data.store
    await hass.config_entries.async_set_disabled_by(obj.entry_id, ConfigEntryDisabler.USER)
    await hass.async_block_till_done()

    conn = await _undo_in_the_panel(hass, obj)
    assert not conn.send_result.called
    assert conn.send_error.call_args[0][:2] == (2, "not_loaded")
    assert (store.get_part_stock(FILTER), len(_completions(store))) == (8, 1), "nothing by halves"
    assert voice_undo.peek_as(hass, voice_undo.user_actor(WHO)) is not None, "kept for another try"

    await hass.config_entries.async_set_disabled_by(obj.entry_id, None)
    await hass.async_block_till_done()
    assert_ws_success(await _undo_in_the_panel(hass, obj))
    store = _live(hass, obj).runtime_data.store
    assert (store.get_part_stock(FILTER), _completions(store)) == (10, [])


async def test_h6_undo_by_voice_refuses_for_an_object_that_did_not_load(hass: HomeAssistant) -> None:
    await async_setup_intents(hass)
    obj = await _softener(hass, "h6failed")
    store = obj.runtime_data.store
    hass.data[voice_undo._DATA_KEY]["anonymous"] = hass.data[voice_undo._DATA_KEY].pop(voice_undo.user_actor(WHO))

    with patch.object(obj, "runtime_data", None):  # set up and failed: no reload to wait for
        response = await intent.async_handle(hass, "test", INTENT_UNDO, {}, language="en", context=Context())
        await hass.async_block_till_done()
    assert response.error_code == intent.IntentResponseErrorCode.FAILED_TO_HANDLE
    assert response.speech["plain"]["speech"] == "I can't undo 'Change the filter' right now, because its object is not loaded."
    assert (store.get_part_stock(FILTER), len(_completions(store))) == (8, 1), "nothing by halves"

    response = await intent.async_handle(hass, "test", INTENT_UNDO, {}, language="en", context=Context())
    await hass.async_block_till_done()
    assert response.error_code is None, "the record was kept for another try"
    assert (store.get_part_stock(FILTER), _completions(store)) == (10, [])


async def test_h6_only_a_task_to_put_back_needs_the_object(hass: HomeAssistant) -> None:
    """A snooze or a purchase without a reminder changes nothing of a task:
    such a record is put back without a coordinator, as before."""
    obj = await _softener(hass, "h6reach")
    record = voice_undo.peek_as(hass, voice_undo.user_actor(WHO))
    assert record is not None
    assert voice_undo.task_out_of_reach(hass, record) is False, "loaded"
    with patch.object(obj, "runtime_data", None):
        assert voice_undo.task_out_of_reach(hass, record) is True
        same_task = replace(record.after, stocks=record.before.stocks)
        assert voice_undo.task_out_of_reach(hass, replace(record, before=same_task)) is False, "only stock moved"
        no_task = replace(record.before, task=None)
        assert voice_undo.task_out_of_reach(hass, replace(record, before=no_task)) is False, "a task the action made"


async def test_h6_a_record_handed_back_does_not_replace_a_newer_one(hass: HomeAssistant) -> None:
    await _softener(hass, "h6keep")
    who = voice_undo.user_actor(WHO)
    record = voice_undo.pop_as(hass, who)
    assert record is not None
    speaker = MagicMock(context=MagicMock(user_id=WHO))
    voice_undo.keep(hass, speaker, record)
    assert voice_undo.peek_as(hass, who) is record

    newer = replace(record, kind="skipped")
    hass.data[voice_undo._DATA_KEY][who] = newer
    voice_undo.keep(hass, speaker, record)
    assert voice_undo.peek_as(hass, who) is newer


# ─── H10: the waiting-photo cap and the type a client names ─────────────────


async def _washer(hass: HomeAssistant, uid: str, waiting: int) -> tuple[MockConfigEntry, Any, str]:
    """An object with ``waiting`` photos that no completion has taken up."""
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data()}, name="Washer", uid=uid, minor_version=TODAY)
    await setup_integration(hass, make_global_entry(hass), obj)
    store = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    object_id = object_id_for_entry(obj)
    for n in range(waiting):
        await _photo(store, object_id, n)
    return obj, store, object_id


async def _photo(store: Any, object_id: str, n: int, **extra: Any) -> dict[str, Any]:
    doc: dict[str, Any] = await store.async_add_file(
        object_id, content=f"img-{n}".encode(), filename=f"p{n}.jpg", mime="image/jpeg", tags=["photo"], completion_photo=True, **extra
    )
    return doc


def _photo_form(entry: MockConfigEntry, content: bytes = b"\xff\xd8\xff") -> FormData:
    form = FormData()
    form.add_field("entry_id", entry.entry_id)
    form.add_field("tags", "photo")
    form.add_field("file", content, filename="p.jpg", content_type="image/jpeg")
    return form


async def test_h10_photos_sent_together_do_not_pass_the_cap(hass: HomeAssistant) -> None:
    """One below the cap, three uploads at once: each was counted before
    any of them was on record (that happens after the copy), so all three
    got in."""
    cap = MAX_UNATTACHED_PHOTOS_PER_OBJECT
    _obj, store, object_id = await _washer(hass, "h10race", cap - 1)
    results = await asyncio.gather(*(_photo(store, object_id, 100 + n, waiting_photo_cap=cap) for n in range(3)), return_exceptions=True)
    refused = [r for r in results if isinstance(r, ValueError)]
    assert [str(r) for r in refused] == ["too_many_waiting_photos"] * 2
    assert len(unattached_photo_ids(hass, object_id, strict=False) or []) == cap


async def test_h10_the_upload_is_counted_where_the_photo_is_put_on_record(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str
) -> None:
    """The view's own count sees nothing here, as it does for uploads sent
    together: the refusal comes from the store, with the same answer."""
    obj, store, object_id = await _washer(hass, "h10view", MAX_UNATTACHED_PHOTOS_PER_OBJECT)
    client = await hass_client(hass_read_only_access_token)
    with patch("custom_components.maintenance_supporter.views.unattached_photo_ids", return_value=[]):
        resp = await client.post(UPLOAD_URL, data=_photo_form(obj))
    assert resp.status == 409, await resp.text()
    assert "may wait for a completion" in (await resp.json())["message"]
    assert len(store.for_object(object_id)) == MAX_UNATTACHED_PHOTOS_PER_OBJECT


async def test_h10_a_writer_is_not_held_to_the_cap_of_waiting_photos(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    obj, _store, _object_id = await _washer(hass, "h10writer", MAX_UNATTACHED_PHOTOS_PER_OBJECT)
    client = await hass_client()
    resp = await client.post(UPLOAD_URL, data=_photo_form(obj))
    assert resp.status == 200, await resp.text()


async def test_h10_only_this_objects_waiting_photos_count(hass: HomeAssistant) -> None:
    cap = MAX_UNATTACHED_PHOTOS_PER_OBJECT
    _obj, store, object_id = await _washer(hass, "h10own", 0)
    for n in range(cap):
        await _photo(store, "another-object", n)  # somebody else's waiting photos
        # and this object's manuals: documents, not photos for a completion
        await store.async_add_file(object_id, content=f"pdf-{n}".encode(), filename=f"m{n}.pdf", mime="application/pdf")
    assert (await _photo(store, object_id, 500, waiting_photo_cap=cap))["mime"] == "image/jpeg"


@pytest.mark.parametrize(
    ("named", "stored"),
    [
        ("image/jpeg", "image/jpeg"),
        ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
        ("text/plain; charset=utf-8", "text/plain"),
        ("text/plain; x=\r\nX-Injected: 1", "text/plain"),
        ("image/png x", "application/octet-stream"),
        ("image/" + "x" * 300, "application/octet-stream"),
        ("image/png\r\nX-Injected: 1", "application/octet-stream"),
        ("", "application/octet-stream"),
    ],
)
async def test_h10_only_a_plain_type_is_stored(hass: HomeAssistant, named: str, stored: str) -> None:
    """The type came from the upload verbatim, any length, and is served
    back as the Content-Type; the archive import already checked it."""
    _obj, store, object_id = await _washer(hass, "h10mime", 0)
    doc = await store.async_add_file(object_id, content=b"data", filename="a.bin", mime=named)
    assert doc["mime"] == stored
    assert store.blobs[doc["hash"]]["mime"] == stored


# ─── K1: the shared runtime is built once, and the second entry waits ───────


async def _both_unloaded(hass: HomeAssistant, uid: str) -> tuple[MockConfigEntry, MockConfigEntry]:
    """The integration set up and taken down again (its only entry unloads,
    the shared runtime goes), then a second entry is there: Home Assistant
    runs ``async_setup`` no second time, the entries build the shared part."""
    g = make_global_entry(hass)
    await setup_integration(hass, g)
    assert await hass.config_entries.async_unload(g.entry_id)
    await hass.async_block_till_done()
    assert DOMAIN not in hass.data
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data()}, name="Boiler", uid=uid, minor_version=TODAY)
    return g, obj


async def test_k1_two_entries_setting_up_together_build_the_shared_runtime_once(hass: HomeAssistant) -> None:
    """Both found no shared runtime and both built it: every listener and
    daily job twice, the first set lost to the second's list."""
    g, obj = await _both_unloaded(hass, "k1twice")
    building = asyncio.Event()
    real = ms.async_remember_running_version

    async def _held(hass_: HomeAssistant) -> None:
        await building.wait()  # the build's first step: nothing is in place yet
        await real(hass_)

    with (
        patch.object(ms, "async_remember_running_version", _held),
        patch.object(ms, "async_register_listeners", wraps=ms.async_register_listeners) as listeners,
    ):
        first = hass.async_create_task(hass.config_entries.async_setup(g.entry_id))
        await asyncio.sleep(0.05)
        second = hass.async_create_task(hass.config_entries.async_setup(obj.entry_id))
        await asyncio.sleep(0.05)
        building.set()
        assert await first and await second
        await hass.async_block_till_done()
    assert listeners.call_count == 1
    assert (g.state, obj.state) == (ConfigEntryState.LOADED, ConfigEntryState.LOADED)


async def test_k1_the_second_entry_waits_for_a_runtime_that_is_half_built(hass: HomeAssistant) -> None:
    """The manager is in place before the stores are loaded: the second entry
    took that for all of it and went on without the document store."""
    g, obj = await _both_unloaded(hass, "k1half")
    loading = asyncio.Event()
    real = DocumentStore.async_load

    async def _held(self: DocumentStore) -> None:
        await loading.wait()
        await real(self)

    with patch.object(DocumentStore, "async_load", _held):
        first = hass.async_create_task(hass.config_entries.async_setup(g.entry_id))
        await asyncio.sleep(0.05)
        shared = hass.data[DOMAIN]
        assert NOTIFICATION_MANAGER_KEY in shared and DOCUMENT_STORE_KEY not in shared, "half built"
        second = hass.async_create_task(hass.config_entries.async_setup(obj.entry_id))
        await asyncio.sleep(0.2)
        assert not second.done() and not hasattr(obj, "runtime_data"), "it waits for the build to end"
        loading.set()
        assert await first and await second
        await hass.async_block_till_done()
    assert (g.state, obj.state) == (ConfigEntryState.LOADED, ConfigEntryState.LOADED)
    assert {DOCUMENT_STORE_KEY, TASK_TRACE_KEY, EVENT_UNSUBS_KEY} <= set(hass.data[DOMAIN])


async def test_k1_taking_the_integration_down_blocks_no_later_setup(hass: HomeAssistant) -> None:
    """The lock outlives the shared runtime (it is not kept inside it), free."""
    g = make_global_entry(hass)
    for _ in range(3):
        await setup_integration(hass, g)
        assert g.state is ConfigEntryState.LOADED and EVENT_UNSUBS_KEY in hass.data[DOMAIN]
        assert await hass.config_entries.async_unload(g.entry_id)
        await hass.async_block_till_done()
        assert DOMAIN not in hass.data and not hass.data[ms._SHARED_SETUP_LOCK_KEY].locked()


async def test_k1_a_build_that_failed_is_done_again(hass: HomeAssistant) -> None:
    """The manager is set before the stores load: a build that stopped there
    must not pass for a finished one at the next setup."""
    g, _obj = await _both_unloaded(hass, "k1failed")
    with patch.object(DocumentStore, "async_load", AsyncMock(side_effect=OSError("disk"))):
        await hass.config_entries.async_setup(g.entry_id)
        await hass.async_block_till_done()
    assert g.state is ConfigEntryState.SETUP_ERROR
    assert NOTIFICATION_MANAGER_KEY in hass.data[DOMAIN] and not hass.data[ms._SHARED_SETUP_LOCK_KEY].locked()

    await hass.config_entries.async_reload(g.entry_id)
    await hass.async_block_till_done()
    assert g.state is ConfigEntryState.LOADED
    assert {DOCUMENT_STORE_KEY, TASK_TRACE_KEY, EVENT_UNSUBS_KEY} <= set(hass.data[DOMAIN])


# ─── H9: the last entry's clean-up is on disk at once ───────────────────────


async def test_h9_the_last_entrys_clean_up_is_written_at_once(hass: HomeAssistant, hass_storage: dict[str, Any]) -> None:
    """The manager and the trace made for this one clean-up asked for their
    usual delayed save (5 and 10 seconds). A reinstall within that time
    loaded the old state, and its own files were overwritten when the
    delayed saves of the dropped instances came."""
    g = make_global_entry(hass)
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data()}, name="Last one", uid="h9", minor_version=TODAY)
    await setup_integration(hass, g, obj)
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    trace = hass.data[DOMAIN][TASK_TRACE_KEY]
    nm._last_notified[f"{obj.entry_id}_{TASK_ID_1}_overdue"] = dt_util.now()
    trace.add(obj.entry_id, TASK_ID_1, "status", {"from": "ok", "to": "overdue"})
    await nm._store.async_save(nm._snapshot())
    await trace.async_save_now()
    assert obj.entry_id in json.dumps(hass_storage[STATE_STORE_KEY]) and obj.entry_id in json.dumps(hass_storage[TRACE_STORE_KEY])

    await hass.config_entries.async_remove(g.entry_id)
    await hass.config_entries.async_remove(obj.entry_id)  # the last entry: the shared runtime is gone
    await hass.async_block_till_done()
    assert obj.entry_id not in json.dumps(hass_storage[STATE_STORE_KEY]), "the reminders' bookkeeping is on disk now"
    assert obj.entry_id not in json.dumps(hass_storage[TRACE_STORE_KEY]), "and the trace"

    # A reinstall writes its own files; nothing of the clean-up comes later.
    for key in (STATE_STORE_KEY, TRACE_STORE_KEY):
        hass_storage[key] = {**hass_storage[key], "data": {"written_by": "the reinstall"}}
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=60))
    await hass.async_block_till_done()
    assert hass_storage[STATE_STORE_KEY]["data"] == {"written_by": "the reinstall"}
    assert hass_storage[TRACE_STORE_KEY]["data"] == {"written_by": "the reinstall"}


async def test_h9_what_the_trace_noted_last_is_written_with_the_last_unload(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    """The shared trace waits ten seconds with its save. Dropped with the
    last entry while it waited, that save was left to a timer of an object
    nobody holds any more, after whatever a removal or a reinstall wrote."""
    g = make_global_entry(hass)
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data()}, name="Last one", uid="h9b", minor_version=TODAY)
    await setup_integration(hass, g, obj)
    hass.data[DOMAIN][TASK_TRACE_KEY].add(obj.entry_id, TASK_ID_1, "status", {"from": "ok", "to": "overdue"})  # waits for its save
    assert obj.entry_id not in json.dumps(hass_storage.get(TRACE_STORE_KEY, {}))

    await hass.config_entries.async_remove(g.entry_id)
    assert obj.entry_id not in json.dumps(hass_storage.get(TRACE_STORE_KEY, {})), "not the last entry yet"
    await hass.config_entries.async_unload(obj.entry_id)  # the only entry left: the shared runtime goes
    await hass.async_block_till_done()
    assert DOMAIN not in hass.data
    assert obj.entry_id in json.dumps(hass_storage[TRACE_STORE_KEY]), "written with the unload, not ten seconds later"


# ─── M9: the idle rule fires when the quiet is long enough, not before ──────


async def test_m9_a_quiet_five_minutes_short_does_not_fire(hass: HomeAssistant, freezer: Any) -> None:
    """6 days 23 hours 55 minutes read "7.0 days" in two decimals, and the
    rule fired on them; the periodic check took it back."""
    now = dt_util.utcnow()
    freezer.move_to(now - timedelta(days=7) + timedelta(minutes=5))
    hass.states.async_set(LATCH, "off")
    freezer.move_to(now)
    obj = await _sensor_task(hass, "m91", dict(IDLE))
    assert _status(hass, obj) == MaintenanceStatus.OK, "five minutes early"
    assert _entries(hass, obj, "triggered") == [], "fired early and taken back"

    freezer.move_to(now + timedelta(minutes=6))
    async_fire_time_changed(hass, now + timedelta(minutes=6))
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED
    assert len(_entries(hass, obj, "triggered")) == 1


# ─── M9.3: the idle rule compares the first reading after a start ───────────


def _idle_record(hass: HomeAssistant, entry: MockConfigEntry) -> dict[str, Any]:
    return dict(_live(hass, entry).runtime_data.store.get_trigger_runtime(TASK_ID_1, LATCH))


async def _quiet_for_five_days(hass: HomeAssistant, freezer: Any, uid: str, trigger: dict[str, Any], **attributes: Any) -> tuple[MockConfigEntry, Any]:
    """A rule five days into its seven, and the moment the test calls now."""
    now = dt_util.utcnow()
    freezer.move_to(now - timedelta(days=5))
    hass.states.async_set(LATCH, "off", attributes)
    freezer.move_to(now)
    obj = await _sensor_task(hass, uid, trigger)
    assert _idle_since(hass, obj) == now - timedelta(days=5)
    return obj, now


async def _down(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def _up(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


async def test_m9_3_a_change_while_nobody_listened_starts_the_count_again(hass: HomeAssistant, freezer: Any) -> None:
    """The latch moved while the rule was down. The first reading after the
    start seeded the comparison, so the five quiet days counted on and the
    task came due two days after the latch was used."""
    obj, now = await _quiet_for_five_days(hass, freezer, "m931", dict(IDLE))
    assert _idle_record(hass, obj).get("idle_last_value") == "off", "the value is on record beside the start"

    await _down(hass, obj)
    freezer.move_to(now + timedelta(hours=1))
    hass.states.async_set(LATCH, "on")
    freezer.move_to(now + timedelta(hours=2))
    await _up(hass, obj)
    assert _idle_since(hass, obj) == now + timedelta(hours=1), "from the change"
    assert _idle_record(hass, obj).get("idle_last_value") == "on"

    freezer.move_to(now + timedelta(days=3))
    async_fire_time_changed(hass, now + timedelta(days=3))
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.OK, "three quiet days, not eight"
    assert _entries(hass, obj, "triggered") == []


async def test_m9_3_the_same_value_after_a_start_keeps_the_count(hass: HomeAssistant, freezer: Any) -> None:
    """The other side: Home Assistant writes the state anew at boot (its own
    last change starts over), the value is the one on record, the count runs
    on."""
    obj, now = await _quiet_for_five_days(hass, freezer, "m932", dict(IDLE))
    await _down(hass, obj)
    hass.states.async_remove(LATCH)
    freezer.move_to(now + timedelta(hours=1))
    hass.states.async_set(LATCH, "off")
    await _up(hass, obj)
    assert _idle_since(hass, obj) == now - timedelta(days=5)


@pytest.mark.parametrize(("first", "starts_over"), [("on", True), ("off", False)])
async def test_m9_3_an_entity_that_reports_late_is_compared_with_the_record(
    hass: HomeAssistant, freezer: Any, first: str, starts_over: bool
) -> None:
    """The rule is set up before the entity has a state: its first reading is
    compared with the value on record, not taken as the start of a memory."""
    obj, now = await _quiet_for_five_days(hass, freezer, f"m933{first}", dict(IDLE))
    await _down(hass, obj)
    hass.states.async_remove(LATCH)
    await hass.async_block_till_done()
    freezer.move_to(now + timedelta(hours=1))
    await _up(hass, obj)
    assert _idle_since(hass, obj) == now - timedelta(days=5), "no reading, no news"

    freezer.move_to(now + timedelta(hours=2))
    await _reading(hass, LATCH, first)
    assert _idle_since(hass, obj) == (now + timedelta(hours=2) if starts_over else now - timedelta(days=5))


async def test_m9_3_a_record_from_before_learns_the_value(hass: HomeAssistant, freezer: Any) -> None:
    """A start written by an earlier version has no value beside it: the
    count is kept and the value is added for the next start."""
    obj, now = await _quiet_for_five_days(hass, freezer, "m934", dict(IDLE))
    store = _live(hass, obj).runtime_data.store  # the one a later setup takes up again
    await _down(hass, obj)
    start = (now - timedelta(days=5)).isoformat()
    store.set_trigger_runtime(TASK_ID_1, LATCH, {"idle_since": start})
    await _up(hass, obj)
    assert _live(hass, obj).runtime_data.store is store
    assert _idle_record(hass, obj) == {"idle_since": start, "idle_last_value": "off"}


async def test_m9_3_a_watched_attribute_counts_from_the_states_last_write(hass: HomeAssistant, freezer: Any) -> None:
    """An attribute changes without the state: Home Assistant's last change
    stays where it was, so the last write is the moment to count from."""
    obj, now = await _quiet_for_five_days(hass, freezer, "m935", {**IDLE, "attribute": "position"}, position=10)
    assert _idle_record(hass, obj).get("idle_last_value") == "10"
    await _down(hass, obj)
    freezer.move_to(now + timedelta(hours=1))
    hass.states.async_set(LATCH, "off", {"position": 20})
    freezer.move_to(now + timedelta(hours=2))
    await _up(hass, obj)
    assert _idle_since(hass, obj) == now + timedelta(hours=1)


async def test_m9_3_the_first_reading_there_is_goes_on_record(hass: HomeAssistant, freezer: Any) -> None:
    """A rule set up before its entity ever reported: the first reading does
    not start the count again, and it is what the next start compares with."""
    now = dt_util.utcnow()
    freezer.move_to(now)
    obj = await _sensor_task(hass, "m936", dict(IDLE))
    assert _idle_record(hass, obj) == {"idle_since": now.isoformat()}

    freezer.move_to(now + timedelta(hours=1))
    await _reading(hass, LATCH, "off")
    assert _idle_record(hass, obj) == {"idle_since": now.isoformat(), "idle_last_value": "off"}


# ─── M10.2: the list check writes the record as it is, not as it was ────────


async def _a_list_just_added(hass: HomeAssistant) -> tuple[Any, Any, Any, Any, str]:
    """A due task with its row on the family list; the kids' list is new to
    it (no row, nothing on record). And a refresh that mirrors the task into
    the new list while the check is asking the lists for their rows, which
    is where the check lets go of the loop."""
    family, kids, entry, mirror = await mirror_setup(hass)
    store = entry.runtime_data.store
    record = dict(store.get_task_state(TASK_ID_1)[MIRROR_STATE_KEY])
    kids.drop(record.pop(KIDS)["uid"])
    store.update_task_state(TASK_ID_1, **{MIRROR_STATE_KEY: record})
    await hass.async_block_till_done()
    assert (family.summaries().count(SUMMARY), kids.summaries().count(SUMMARY)) == (1, 0)

    ask = mirror._get_items
    asked = False

    async def ask_while_a_refresh_runs(entity: str) -> Any:
        nonlocal asked
        rows = await ask(entity)
        if not asked:
            asked = True
            coordinator = entry.runtime_data.coordinator
            await mirror.async_sync_entry(entry.entry_id, task_results(coordinator), store=store, object_name=coordinator.maintenance_object.name)
            assert set(store.get_task_state(TASK_ID_1)[MIRROR_STATE_KEY]) == {FAMILY, KIDS}, "the refresh put the new list on record"
        return rows

    mirror._get_items = ask_while_a_refresh_runs
    return family, kids, entry, mirror, record[FAMILY]["uid"]


async def test_m10_2_a_row_a_refresh_added_is_not_forgotten_and_added_twice(hass: HomeAssistant) -> None:
    """A row deleted by hand is forgotten so that it comes back. Written
    from the copy read before the lists were asked, that also forgot the row
    the refresh had just added, and the task stood twice on the new list."""
    family, kids, entry, mirror, uid = await _a_list_just_added(hass)
    family.drop(uid)
    await mirror.async_check_lists()
    await hass.async_block_till_done()
    assert kids.summaries().count(SUMMARY) == 1
    assert family.summaries().count(SUMMARY) == 1, "the row deleted by hand is back"
    record = entry.runtime_data.store.get_task_state(TASK_ID_1)[MIRROR_STATE_KEY]
    assert record[KIDS]["uid"] in kids.uids() and record[FAMILY]["uid"] in family.uids()


async def test_m10_2_a_row_a_refresh_added_goes_with_the_tick(hass: HomeAssistant) -> None:
    """A tick completes the task and clears its rows. Cleared from the copy
    read before, the row the refresh had just added stayed on its list, on
    no record, for good."""
    family, kids, entry, mirror, uid = await _a_list_just_added(hass)
    family.check_off(uid)
    await mirror.async_check_lists()
    await hass.async_block_till_done()
    assert _completions(entry.runtime_data.store), "the tick completed the task"
    assert (family.summaries().count(SUMMARY), kids.summaries().count(SUMMARY)) == (0, 0)
    assert entry.runtime_data.store.get_task_state(TASK_ID_1).get(MIRROR_STATE_KEY) is None


async def test_m10_2_a_row_the_refresh_replaced_is_not_the_one_seen_missing(hass: HomeAssistant) -> None:
    """The check saw the old row missing; meanwhile the refresh put another
    row on record for that list. That one is on the list and stays on record."""
    family, _kids, entry, mirror = await mirror_setup(hass)
    store = entry.runtime_data.store
    old = dict(store.get_task_state(TASK_ID_1)[MIRROR_STATE_KEY])
    family.drop(old[FAMILY]["uid"])
    ask = mirror._get_items
    asked = False

    async def ask_while_the_row_is_replaced(entity: str) -> Any:
        nonlocal asked
        rows = await ask(entity)
        if not asked:
            asked = True
            store.update_task_state(TASK_ID_1, **{MIRROR_STATE_KEY: {**old, FAMILY: {**old[FAMILY], "uid": family.seed(SUMMARY)}}})
        return rows

    mirror._get_items = ask_while_the_row_is_replaced
    await mirror.async_check_lists()
    await hass.async_block_till_done()
    assert family.summaries().count(SUMMARY) == 1, "not added beside the one that replaced it"


# ─── L6f: a moved task is on the target before it leaves the source ─────────

PERSIST = "custom_components.maintenance_supporter.helpers.task_persist"


async def _boiler_and_shed(hass: HomeAssistant, uid: str) -> tuple[MockConfigEntry, MockConfigEntry]:
    """A task with one completion on record, and an object to move it to."""
    last = (dt_util.now() - timedelta(days=40)).date().isoformat()
    boiler = make_object_entry(hass, tasks={TASK_ID_1: build_task_data(name="Descale", last_performed=last)}, name="Boiler", uid=f"{uid}a", minor_version=TODAY)
    shed = make_object_entry(hass, tasks={}, name="Shed", uid=f"{uid}b", minor_version=TODAY)
    await setup_integration(hass, make_global_entry(hass), boiler, shed)
    await _coordinator(hass, boiler).complete_maintenance(TASK_ID_1, notes="first service")
    await hass.async_block_till_done()
    return _live(hass, boiler), _live(hass, shed)


def _where(entry: MockConfigEntry) -> tuple[bool, bool, list[Any]]:
    """Whether the object has the task, lists it, and the notes of its history."""
    history = entry.runtime_data.store.get_task_state(TASK_ID_1).get("history") or []
    return TASK_ID_1 in entry.data[CONF_TASKS], TASK_ID_1 in entry.data["object"].get("task_ids", []), [h.get("notes") for h in history]


async def test_l6f_a_move_that_fails_after_the_source_let_go_keeps_the_task(hass: HomeAssistant) -> None:
    """The source's Store could not be read for the clean-up: the task was
    off the source by then and not yet on the target, so it was gone."""
    boiler, shed = await _boiler_and_shed(hass, "l6f1")
    store = shed.runtime_data.store
    with (
        patch(f"{PERSIST}.async_store_even_unloaded", side_effect=OSError("disk")),
        patch.object(store, "async_save", wraps=store.async_save) as saved,
        pytest.raises(OSError),
    ):
        await async_move_task(hass, boiler, shed, TASK_ID_1)
    assert _where(shed) == (True, True, ["first service"]), "on the target, with its history"
    assert TASK_ID_1 not in boiler.data[CONF_TASKS], "and on the target only"
    assert saved.await_count == 1, "written to disk before the error is passed on"


async def test_l6f_a_completion_made_meanwhile_travels_also_when_the_move_fails(hass: HomeAssistant) -> None:
    """The state the delete took off the source, with a completion that
    landed during its clean-up, is what the target keeps."""
    boiler, shed = await _boiler_and_shed(hass, "l6f2")
    source_store = boiler.runtime_data.store

    class _Mirror:
        async def async_forget_task(self, store: Any, task_id: str) -> None:
            store.set_history(task_id, [*store.get_history(task_id), {"type": "completed", "timestamp": dt_util.utcnow().isoformat(), "notes": "meanwhile"}])

    with (
        patch.dict(hass.data[DOMAIN], {TODO_MIRROR_KEY: _Mirror()}),
        patch.object(source_store, "async_save", side_effect=OSError("disk")),
        pytest.raises(OSError),
    ):
        await async_move_task(hass, boiler, shed, TASK_ID_1)
    assert _where(shed) == (True, True, ["first service", "meanwhile"])
    assert TASK_ID_1 not in boiler.data[CONF_TASKS]


async def test_l6f_a_move_that_fails_before_the_source_lets_go_changes_nothing(hass: HomeAssistant) -> None:
    """The other side of writing first: a task that never left the source is
    taken off the target again, it is not on both."""
    boiler, shed = await _boiler_and_shed(hass, "l6f3")
    with (
        patch("custom_components.maintenance_supporter.helpers.problem_sensors.stash_task_config_for_readopt", side_effect=RuntimeError("no")),
        pytest.raises(RuntimeError),
    ):
        await async_move_task(hass, boiler, shed, TASK_ID_1)
    assert _where(boiler) == (True, True, ["first service"])
    assert _where(shed) == (False, False, [])
    assert TASK_ID_1 not in (shed.runtime_data.store._data.get("tasks") or {}), "no state without a task"


async def test_l6f_a_move_that_works_is_as_before(hass: HomeAssistant) -> None:
    boiler, shed = await _boiler_and_shed(hass, "l6f4")
    await async_move_task(hass, boiler, shed, TASK_ID_1)
    assert _where(shed) == (True, True, ["first service"])
    assert _where(boiler) == (False, False, [])
    assert shed.data[CONF_TASKS][TASK_ID_1]["object_id"] == shed.data["object"]["id"]
    await hass.config_entries.async_reload(boiler.entry_id)
    await hass.config_entries.async_reload(shed.entry_id)
    await hass.async_block_till_done()


# ─── M14: the status ladder and its twin take the same order ────────────────


def _inert(archived: bool, enabled: bool, paused: bool) -> dict[str, Any]:
    """A task 60 days overdue that is archived, switched off and/or paused."""
    last = (dt_util.now() - timedelta(days=90)).date().isoformat()
    task = build_task_data(name="Service", interval_days=30, last_performed=last, enabled=enabled)
    stamp = dt_util.utcnow().isoformat()
    return task | ({"archived_at": stamp} if archived else {}) | ({"paused_at": stamp} if paused else {})


@pytest.mark.parametrize(
    ("archived", "enabled", "paused", "expected"),
    [
        (True, False, False, MaintenanceStatus.ARCHIVED),  # read OK in the twin and the model
        (True, False, True, MaintenanceStatus.ARCHIVED),
        (True, True, True, MaintenanceStatus.ARCHIVED),
        (False, False, True, MaintenanceStatus.OK),
        (False, True, True, MaintenanceStatus.PAUSED),  # read overdue in the model
        (False, False, False, MaintenanceStatus.OK),
        (False, True, False, MaintenanceStatus.OVERDUE),
    ],
)
async def test_m14_the_coordinator_the_twin_and_the_model_read_one_status(
    hass: HomeAssistant, archived: bool, enabled: bool, paused: bool, expected: MaintenanceStatus
) -> None:
    """The coordinator checks archived, then switched off, then paused. The
    ladder the entities recompute with checked switched off first, and the
    model was never told about the pause."""
    uid = f"m14{int(archived)}{int(enabled)}{int(paused)}"
    obj = make_object_entry(hass, tasks={TASK_ID_1: _inert(archived, enabled, paused)}, name="Machine", uid=uid, minor_version=TODAY)
    await setup_integration(hass, make_global_entry(hass), obj)
    coordinator = _coordinator(hass, obj)
    published = coordinator.data[CONF_TASKS][TASK_ID_1]
    assert published.status == expected
    assert compute_live_status(published) == expected, "what an entity recomputes after a live trigger update"
    assert MaintenanceTask.from_dict(coordinator._get_merged_tasks_data()[TASK_ID_1]).status == expected, "the model on its own"


# ─── M8: the same low reading again is not a second reading ─────────────────


def _start(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    """The value the delta counter counts from, as it is on record."""
    return _live(hass, entry).runtime_data.store.get_trigger_runtime(TASK_ID_1, ODOMETER).get("baseline_value")


async def _odometer_at_550(hass: HomeAssistant, uid: str) -> MockConfigEntry:
    """A counter that fires 100 after its start of 500, half way there."""
    hass.states.async_set(ODOMETER, "500")
    obj = await _sensor_task(hass, uid, _delta())
    await _reading(hass, ODOMETER, "550")
    assert (_start(hass, obj), _status(hass, obj)) == (500, MaintenanceStatus.OK)
    return obj


@pytest.mark.parametrize("again", [{"attributes": {"linkquality": 80}}, {"force_update": True}])
async def test_m8_the_same_low_reading_again_does_not_confirm_a_drop(hass: HomeAssistant, again: dict[str, Any]) -> None:
    """A glitch 0, then an event that only brings the 0 again (an attribute
    changed, or the sensor repeats its state). That was taken for the second
    reading under the start: the count was re-based to 0, and the next real
    reading, 551, read as 551 of 100 and fired the task."""
    obj = await _odometer_at_550(hass, f"m8a{len(again.get('attributes', {}))}")
    await _reading(hass, ODOMETER, "0")
    hass.states.async_set(ODOMETER, "0", **again)
    await hass.async_block_till_done()
    assert _start(hass, obj) == 500, "still waiting: one reading is no reset"

    await _reading(hass, ODOMETER, "551")
    assert (_start(hass, obj), _status(hass, obj)) == (500, MaintenanceStatus.OK)
    assert _entries(hass, obj, "triggered") == []


async def test_m8_a_reset_that_climbs_is_confirmed_at_once(hass: HomeAssistant) -> None:
    obj = await _odometer_at_550(hass, "m8b")
    await _reading(hass, ODOMETER, "0")
    await _reading(hass, ODOMETER, "1")
    assert _start(hass, obj) == 0, "counted from the first low reading"
    await _reading(hass, ODOMETER, "100")
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED


async def test_m8_a_reset_that_stays_is_confirmed_by_the_timer(hass: HomeAssistant, freezer: Any) -> None:
    """A counter reset to 5 that repeats the 5: the wait confirms it. And the
    wait being over once is no pass for the next glitch."""
    obj = await _odometer_at_550(hass, "m8c")
    await _reading(hass, ODOMETER, "5")
    hass.states.async_set(ODOMETER, "5", {"linkquality": 80})
    await hass.async_block_till_done()
    assert _start(hass, obj) == 500

    freezer.tick(timedelta(seconds=DROP_CONFIRM_SECONDS + 1))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert (_start(hass, obj), _status(hass, obj)) == (5, MaintenanceStatus.OK), "no reading back above the start in time"

    await _reading(hass, ODOMETER, "40")
    await _reading(hass, ODOMETER, "0")
    hass.states.async_set(ODOMETER, "0", {"linkquality": 70})
    await hass.async_block_till_done()
    assert _start(hass, obj) == 5, "a new drop waits again"
    await _reading(hass, ODOMETER, "41")
    assert (_start(hass, obj), _status(hass, obj)) == (5, MaintenanceStatus.OK)
