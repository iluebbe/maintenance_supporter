"""Every trigger writes its runtime values through one helper.

The counter and the runtime trigger each had their own way of starting a
write (``hass.async_create_task`` and a bare ``_track``). They now go through
``BaseTrigger._persist_soon`` like the threshold, state-change and idle
triggers. What each of them needs from it is pinned here:

* a counter's new baseline must land: in every core state, and a teardown
  right after does not cancel it;
* a baseline found in the middle of an evaluation is written on the next loop
  pass, after the evaluation;
* a runtime reading at boot is written once Home Assistant has started, and
  none is written while it shuts down.
"""

from __future__ import annotations

import ast
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, HomeAssistant

from custom_components.maintenance_supporter.entity.triggers.counter import CounterTrigger
from custom_components.maintenance_supporter.entity.triggers.runtime import RuntimeTrigger

TASK = "task1"
TRIGGERS = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter" / "entity" / "triggers"


def _host() -> MagicMock:
    host = MagicMock()
    host._task_id = TASK
    host.coordinator = MagicMock()
    host.coordinator.async_persist_trigger_runtime = AsyncMock()
    host.coordinator.async_request_refresh = AsyncMock()
    return host


def _counter(hass: HomeAssistant, host: MagicMock, **extra: object) -> CounterTrigger:
    return CounterTrigger(
        hass, host, {"entity_id": "sensor.odo", "trigger_delta_mode": True, "trigger_target_value": 500, **extra}
    )


def _runtime(hass: HomeAssistant, host: MagicMock) -> RuntimeTrigger:
    return RuntimeTrigger(hass, host, {"entity_id": "switch.pump", "type": "runtime", "trigger_runtime_hours": 100})


def _close(trigger: object) -> None:
    for name in ("_retry_timer", "_drop_timer", "_periodic_timer"):
        timer = getattr(trigger, name, None)
        if timer is not None:
            timer.close()


# ─── the counter's baseline ──────────────────────────────────────────────


async def test_a_new_baseline_lands_although_the_trigger_is_torn_down_at_once(hass: HomeAssistant) -> None:
    """The entry often reloads right after the completion that moved the
    baseline. A cancelled write left the old one in the store, and the task
    just done fired again after the next restart."""
    host = _host()
    started = []

    async def slow_write(*args: object, **kwargs: object) -> None:
        started.append(args)
        # A real store write waits here; the teardown below runs meanwhile.
        import asyncio

        await asyncio.sleep(0)
        started.append("landed")

    host.coordinator.async_persist_trigger_runtime = AsyncMock(side_effect=slow_write)
    trigger = _counter(hass, host, trigger_baseline_value=1000)
    trigger._current_value = 1600.0
    hass.states.async_set("sensor.odo", "1600")

    trigger.reset_baseline()
    await trigger.async_teardown()
    await hass.async_block_till_done()

    assert started and started[-1] == "landed", "the baseline write was cancelled by the teardown"
    assert started[0][1] == {"baseline_value": 1600.0}
    _close(trigger)


async def test_a_new_baseline_is_written_while_home_assistant_boots(hass: HomeAssistant) -> None:
    """Not held back until the start like the other runtime values: a crash
    during boot would bring the old baseline back."""
    host = _host()
    trigger = _counter(hass, host, trigger_baseline_value=1000)
    trigger._current_value = 1600.0
    hass.states.async_set("sensor.odo", "1600")
    hass.set_state(CoreState.not_running)
    try:
        trigger.reset_baseline()
        await hass.async_block_till_done()
        host.coordinator.async_persist_trigger_runtime.assert_awaited_once()
    finally:
        hass.set_state(CoreState.running)
    _close(trigger)


async def test_a_baseline_found_during_an_evaluation_is_written_after_it(hass: HomeAssistant) -> None:
    """The write is followed by a refresh that reads the trigger: started
    inside the evaluation it would read a half-evaluated one."""
    host = _host()
    seen: list[float | None] = []
    trigger = _counter(hass, host)

    async def note(*_args: object, **_kwargs: object) -> None:
        seen.append(trigger._current_value)

    host.coordinator.async_persist_trigger_runtime = AsyncMock(side_effect=note)
    assert trigger._baseline_value is None
    trigger._current_value = None

    trigger._evaluate_and_update(1200.0)
    assert trigger._baseline_value == 1200.0
    assert seen == [], "the write ran inside the evaluation"
    await hass.async_block_till_done()
    assert len(seen) == 1
    _close(trigger)


async def test_a_deferred_rebaseline_keeps_its_marker_in_the_write(hass: HomeAssistant) -> None:
    host = _host()
    trigger = _counter(hass, host, trigger_baseline_value=1000)
    trigger._current_value = 1600.0  # the last reading before the outage
    hass.states.async_set("sensor.odo", "unavailable")

    trigger.reset_baseline()
    await hass.async_block_till_done()

    host.coordinator.async_persist_trigger_runtime.assert_awaited_once_with(
        TASK, {"baseline_value": 1000.0, "rebaseline_pending": True}, entity_id="sensor.odo", immediate=True
    )
    _close(trigger)


# ─── the runtime trigger ─────────────────────────────────────────────────


async def test_a_runtime_reading_at_boot_is_written_once_started(hass: HomeAssistant) -> None:
    host = _host()
    trigger = _runtime(hass, host)
    hass.set_state(CoreState.not_running)
    try:
        trigger._accumulated_seconds = 60.0
        trigger._persist_runtime_soon()
        await hass.async_block_till_done()
        host.coordinator.async_persist_trigger_runtime.assert_not_awaited()
        # What is written is the value of the moment it is written.
        trigger._accumulated_seconds = 90.0
    finally:
        hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()

    host.coordinator.async_persist_trigger_runtime.assert_awaited_once()
    assert host.coordinator.async_persist_trigger_runtime.await_args.args[1]["accumulated_seconds"] == 90.0
    _close(trigger)


async def test_no_runtime_write_is_started_while_home_assistant_shuts_down(hass: HomeAssistant) -> None:
    host = _host()
    trigger = _runtime(hass, host)
    hass.set_state(CoreState.stopping)
    try:
        trigger._persist_runtime_soon()
        await hass.async_block_till_done()
    finally:
        hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()
    host.coordinator.async_persist_trigger_runtime.assert_not_awaited()
    _close(trigger)


async def test_a_runtime_write_while_running_lands_at_once(hass: HomeAssistant) -> None:
    """The store is changed at the start of the task, inside the caller."""
    host = _host()
    trigger = _runtime(hass, host)
    trigger._persist_runtime_soon()
    host.coordinator.async_persist_trigger_runtime.assert_called_once()
    await hass.async_block_till_done()
    _close(trigger)


async def test_a_torn_down_runtime_trigger_starts_no_write(hass: HomeAssistant) -> None:
    host = _host()
    trigger = _runtime(hass, host)
    await trigger.async_teardown()
    trigger._persist_runtime_soon()
    await hass.async_block_till_done()
    host.coordinator.async_persist_trigger_runtime.assert_not_called()


# ─── the rule itself ─────────────────────────────────────────────────────


def test_no_trigger_starts_a_task_of_its_own() -> None:
    """``hass.async_create_task`` in a trigger is a task nobody owns: a
    teardown cannot cancel it and nothing decides what happens at boot or at
    shutdown. Triggers use ``_track`` and ``_persist_soon``."""
    offenders = []
    for path in sorted(TRIGGERS.glob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr in {"async_create_task", "async_create_background_task"}:
                offenders.append(f"{path.name}:{node.lineno}")
    assert offenders == []
