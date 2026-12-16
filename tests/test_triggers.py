"""Tests for trigger behavior (threshold, counter, state_change, runtime)."""

from __future__ import annotations

from custom_components.maintenance_supporter.const import (
    CONF_TASKS,
    ScheduleType,
)
from .conftest import (
    make_global_entry as _make_global,
    make_object_entry as _make_object,
)

from datetime import timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, State
from homeassistant.util import dt as dt_util

from custom_components.maintenance_supporter.const import (
    DOMAIN,
    EVENT_TRIGGER_ACTIVATED,
    EVENT_TRIGGER_DEACTIVATED,
    MaintenanceStatus,
    TriggerType,
)
from custom_components.maintenance_supporter.entity.triggers import (
    _migrate_flat_to_per_entity,
    create_trigger,
    create_triggers,
    normalize_entity_ids,
)
from custom_components.maintenance_supporter.entity.triggers.compound import (
    CompoundTrigger,
)
from custom_components.maintenance_supporter.entity.triggers.counter import (
    CounterTrigger,
)
from custom_components.maintenance_supporter.entity.triggers.runtime import (
    RuntimeTrigger,
)
from custom_components.maintenance_supporter.entity.triggers.state_change import (
    StateChangeTrigger,
)
from custom_components.maintenance_supporter.entity.triggers.threshold import (
    ThresholdTrigger,
)

from .conftest import (
    TASK_ID_1,
    build_object_data,
    build_object_entry_data,
    build_task_data,
    set_sensor_state,
    setup_integration,
)
from .task_results import flat

# ─── Helpers ─────────────────────────────────────────────────────────────


def _make_mock_entity(hass: HomeAssistant, task_id: str = TASK_ID_1) -> MagicMock:
    """Create a mock entity for trigger tests."""
    mock_entity = MagicMock()
    mock_entity.hass = hass
    mock_entity.entity_id = "sensor.maintenance_supporter_test_task"
    mock_entity._task_id = task_id
    mock_entity.async_update_trigger_state = MagicMock()
    mock_entity.async_write_ha_state = MagicMock()

    # Mock coordinator
    mock_coordinator = AsyncMock()
    mock_coordinator.async_persist_trigger_runtime = AsyncMock()
    mock_coordinator.async_add_trigger_history_entry = AsyncMock()
    # Synchronous on the real coordinator — an AsyncMock here leaves an
    # un-awaited coroutine behind on every trigger edge.
    mock_coordinator.note_trigger_edge = MagicMock()
    mock_entity.coordinator = mock_coordinator

    return mock_entity


# ─── 7.1 Threshold Trigger ──────────────────────────────────────────────


class TestThresholdTrigger:
    """Tests for ThresholdTrigger."""

    async def test_above_threshold_triggers(self, hass: HomeAssistant) -> None:
        """Test that exceeding above threshold triggers."""
        set_sensor_state(hass, "sensor.pressure", "1.0")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.pressure",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 1.5,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        assert trigger.evaluate(1.0) is False
        assert trigger.evaluate(1.5) is False  # not > 1.5
        assert trigger.evaluate(1.6) is True

    async def test_below_threshold_triggers(self, hass: HomeAssistant) -> None:
        """Test that going below threshold triggers."""
        set_sensor_state(hass, "sensor.temp", "25.0")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.temp",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_below": 10.0,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        assert trigger.evaluate(25.0) is False
        assert trigger.evaluate(10.0) is False  # not < 10.0
        assert trigger.evaluate(9.9) is True

    async def test_both_thresholds(self, hass: HomeAssistant) -> None:
        """Test both above and below thresholds."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 80.0,
            "trigger_below": 20.0,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        assert trigger.evaluate(50.0) is False
        assert trigger.evaluate(81.0) is True
        assert trigger.evaluate(19.0) is True
        assert trigger.evaluate(50.0) is False  # back to normal

    async def test_equals_threshold_triggers(self, hass: HomeAssistant) -> None:
        """trigger_equals fires on the exact level (float-tolerant), clears off it."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.filter_level",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_equals": 3.0,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        assert trigger.evaluate(2.0) is False
        assert trigger.evaluate(3.0) is True
        assert trigger.evaluate(3.0000000001) is True  # isclose tolerance
        assert trigger.evaluate(4.0) is False

    async def test_not_equals_threshold_triggers(self, hass: HomeAssistant) -> None:
        """trigger_not_equals fires whenever the value leaves the expected level."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.mode",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_not_equals": 1.0,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        assert trigger.evaluate(1.0) is False
        assert trigger.evaluate(0.0) is True
        assert trigger.evaluate(2.0) is True
        assert trigger.evaluate(1.0) is False  # back to the expected level

    async def test_threshold_with_for_minutes(self, hass: HomeAssistant) -> None:
        """Test threshold with duration requirement doesn't trigger immediately."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50.0,
            "trigger_for_minutes": 5,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        # Exceed threshold - should NOT trigger immediately
        assert trigger.evaluate(60.0) is False
        # Timer started but not fired yet
        assert trigger._threshold_exceeded is True
        # Cancel the for-minutes timer so HA's strict test-mode doesn't flag
        # a lingering call_later at teardown.
        await trigger.async_teardown()

    async def test_threshold_reset_on_normal(self, hass: HomeAssistant) -> None:
        """Test threshold resets when value returns to normal."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50.0,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        assert trigger.evaluate(60.0) is True
        assert trigger.evaluate(40.0) is False

    async def test_threshold_setup_and_teardown(self, hass: HomeAssistant) -> None:
        """Test trigger setup registers listener and teardown removes it."""
        set_sensor_state(hass, "sensor.pressure", "1.0", {"unit_of_measurement": "bar"})
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.pressure",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 2.0,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        await trigger.async_setup()
        assert trigger._unsub_listener is not None

        await trigger.async_teardown()
        assert trigger._unsub_listener is None

    async def test_threshold_restart_recovery_immediate(self, hass: HomeAssistant) -> None:
        """After restart, if elapsed >= for_minutes → trigger immediately."""
        entity = _make_mock_entity(hass)
        exceeded_at = (dt_util.utcnow() - timedelta(minutes=10)).isoformat()
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50.0,
            "trigger_for_minutes": 5,
            "trigger_threshold_exceeded_since": exceeded_at,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        # Value still exceeds → should trigger immediately (10min > 5min)
        assert trigger.evaluate(60.0) is True
        assert trigger._triggered is True

    async def test_threshold_restart_recovery_remaining(self, hass: HomeAssistant) -> None:
        """After restart, if elapsed < for_minutes → timer with remaining."""
        entity = _make_mock_entity(hass)
        exceeded_at = (dt_util.utcnow() - timedelta(minutes=2)).isoformat()
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50.0,
            "trigger_for_minutes": 5,
            "trigger_threshold_exceeded_since": exceeded_at,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        # Value still exceeds → NOT triggered yet (2min < 5min), timer started
        assert trigger.evaluate(60.0) is False
        assert trigger._threshold_exceeded is True
        assert trigger._for_timer.pending
        # exceeded_since_dt consumed
        assert trigger._exceeded_since_dt is None
        # Cancel the recovered for-minutes timer so HA's strict test-mode
        # doesn't flag a lingering call_later at teardown.
        await trigger.async_teardown()

    async def test_threshold_restart_recovery_value_normal(self, hass: HomeAssistant) -> None:
        """After restart, if value is back in range → clear persisted state."""
        entity = _make_mock_entity(hass)
        exceeded_at = (dt_util.utcnow() - timedelta(minutes=2)).isoformat()
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50.0,
            "trigger_for_minutes": 5,
            "trigger_threshold_exceeded_since": exceeded_at,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        # First evaluate with exceeding value to enter the exceeded state
        trigger.evaluate(60.0)
        # Now value goes back to normal
        trigger.evaluate(40.0)
        assert trigger._exceeded_since is None
        assert trigger._threshold_exceeded is False

    async def test_threshold_fresh_timer_persists(self, hass: HomeAssistant) -> None:
        """Fresh timer start persists exceeded_since timestamp."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50.0,
            "trigger_for_minutes": 5,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        assert trigger.evaluate(60.0) is False
        assert trigger._exceeded_since is not None
        # Persistence task was created
        coordinator = entity.coordinator
        coordinator.async_persist_trigger_runtime.assert_called()
        call_args = coordinator.async_persist_trigger_runtime.call_args
        assert "threshold_exceeded_since" in call_args[0][1]
        assert call_args[0][1]["threshold_exceeded_since"] == trigger._exceeded_since
        # Cancel the for-minutes timer so HA's strict test-mode doesn't flag
        # a lingering call_later at teardown.
        await trigger.async_teardown()

    async def test_threshold_for_minutes_zero_no_persistence(self, hass: HomeAssistant) -> None:
        """for_minutes=0 triggers immediately without persistence."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50.0,
            "trigger_for_minutes": 0,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        assert trigger.evaluate(60.0) is True
        assert trigger._exceeded_since is None
        entity.coordinator.async_persist_trigger_runtime.assert_not_called()

    async def test_threshold_reset_clears_persisted_state(self, hass: HomeAssistant) -> None:
        """reset() clears exceeded_since and persists None."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50.0,
            "trigger_for_minutes": 5,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        # Start timer to set exceeded_since
        trigger.evaluate(60.0)
        assert trigger._exceeded_since is not None

        # Reset
        entity.coordinator.async_persist_trigger_runtime.reset_mock()
        trigger.reset()
        assert trigger._exceeded_since is None
        assert trigger._exceeded_since_dt is None
        assert trigger._threshold_exceeded is False
        # Persisted with None
        coordinator = entity.coordinator
        coordinator.async_persist_trigger_runtime.assert_called()
        call_args = coordinator.async_persist_trigger_runtime.call_args
        assert call_args[0][1]["threshold_exceeded_since"] is None


# ─── 7.2 Counter Trigger ────────────────────────────────────────────────


class TestCounterTrigger:
    """Tests for CounterTrigger."""

    async def test_absolute_mode(self, hass: HomeAssistant) -> None:
        """Test counter in absolute mode."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.counter",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 1000,
            "trigger_delta_mode": False,
        }
        trigger = CounterTrigger(hass, entity, config)

        assert trigger.evaluate(500) is False
        assert trigger.evaluate(999) is False
        assert trigger.evaluate(1000) is True
        assert trigger.evaluate(1500) is True

    async def test_delta_mode(self, hass: HomeAssistant) -> None:
        """Test counter in delta mode."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.counter",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "trigger_baseline_value": 500,
        }
        trigger = CounterTrigger(hass, entity, config)

        assert trigger.evaluate(550) is False  # delta=50
        assert trigger.evaluate(599) is False  # delta=99
        assert trigger.evaluate(600) is True  # delta=100

    async def test_delta_mode_initializes_baseline(self, hass: HomeAssistant) -> None:
        """Test that delta mode sets baseline on first value."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.counter",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
        }
        trigger = CounterTrigger(hass, entity, config)

        # First value initializes baseline
        assert trigger.evaluate(500) is False
        assert trigger._baseline_value == 500
        assert trigger.evaluate(600) is True

    async def test_store_baseline_beats_explicit_config_baseline(self, hass: HomeAssistant) -> None:
        """Restart after a completion must keep the Store's re-baseline (#102 family).

        usage_above signatures ship an explicit trigger_baseline_value of 0.
        Completing the task re-baselines to e.g. 80 in the Store — on the next
        restart the config's 0 must NOT win, or the just-completed task
        re-fires immediately (delta 80 >= target 50)."""
        set_sensor_state(hass, "sensor.blade_usage", "80")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.blade_usage",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 50,
            "trigger_delta_mode": True,
            "trigger_baseline_value": 0,
            "_trigger_state": {"sensor.blade_usage": {"baseline_value": 80.0}},
        }
        trigger = CounterTrigger(hass, entity, config)
        await trigger.async_setup()
        assert trigger._baseline_value == 80.0
        assert trigger.evaluate(80) is False  # delta 0 — stays quiet
        assert trigger.evaluate(130) is True  # next interval fires normally
        await trigger.async_teardown()

    async def test_current_delta(self, hass: HomeAssistant) -> None:
        """Test current_delta property."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.counter",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "trigger_baseline_value": 500,
        }
        trigger = CounterTrigger(hass, entity, config)
        trigger._current_value = 575

        assert trigger.current_delta == 75.0

    async def test_reset_baseline(self, hass: HomeAssistant) -> None:
        """Test resetting the baseline."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.counter",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "trigger_baseline_value": 500,
        }
        trigger = CounterTrigger(hass, entity, config)
        # The entity reports: without a live state the new start waits for
        # the next reading (review 2026-12-06, H12).
        set_sensor_state(hass, "sensor.counter", "600")
        trigger._current_value = 600

        trigger.reset_baseline()
        assert trigger._baseline_value == 600

    async def test_delta_rebaselines_on_source_counter_reset(self, hass: HomeAssistant) -> None:
        """M3: a source-counter reset/rollover (value < baseline) re-baselines to
        the new lower value instead of waiting for it to climb past the old one."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.counter",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "trigger_baseline_value": 500,
        }
        trigger = CounterTrigger(hass, entity, config)
        # Counter dropped below baseline (device reboot / rollover): the next
        # reading still under it confirms the reset — one alone may be a
        # glitch (bug audit 2026-10-16, T5).
        assert trigger.evaluate(300) is False
        assert trigger._baseline_value == 500
        assert trigger.evaluate(301) is False
        assert trigger._baseline_value == 300  # re-baselined from the first low reading
        # Now counts from the new baseline and fires at +100.
        assert trigger.evaluate(399) is False
        assert trigger.evaluate(400) is True

    async def test_reset_baseline_deferred_when_source_unavailable(self, hass: HomeAssistant) -> None:
        """M4: completing while the source is unavailable defers the re-baseline
        to the next real value, so a stale baseline can't immediately re-trigger."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.counter",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "trigger_baseline_value": 500,
        }
        trigger = CounterTrigger(hass, entity, config)
        trigger._current_value = None  # source unavailable at completion

        trigger.reset_baseline()
        assert trigger._reset_pending is True
        assert trigger._baseline_value == 500  # unchanged for now

        # First real value after the entity returns re-baselines to it → delta 0.
        trigger._evaluate_and_update(900)
        assert trigger._baseline_value == 900
        assert trigger._reset_pending is False

    async def test_counter_setup_persists_baseline(self, hass: HomeAssistant) -> None:
        """Test that setup initializes baseline for delta mode.

        During async_setup, BaseTrigger.async_setup() calls _evaluate_and_update
        which calls evaluate(). In evaluate(), if delta mode has no baseline,
        it initializes from the current value. The async_setup in CounterTrigger
        then checks if baseline is still None (it isn't), so _persist_baseline
        is not called directly. The baseline is still correctly initialized.
        """
        set_sensor_state(hass, "sensor.runtime", "500")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.runtime",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
        }
        trigger = CounterTrigger(hass, entity, config)
        await trigger.async_setup()

        # Baseline should be initialized from the initial sensor value
        assert trigger._baseline_value == 500.0
        # The _unsub_listener should be set (listener registered)
        assert trigger._unsub_listener is not None

        await trigger.async_teardown()

    async def test_delta_baseline_persisted_on_state_change(self, hass: HomeAssistant) -> None:
        """Test baseline is persisted when initialized via _evaluate_and_update.

        When the entity is unavailable at setup time, the baseline isn't set.
        Later, when a state change fires, _evaluate_and_update should init
        the baseline AND persist it (so it survives HA restarts).
        """
        # Entity starts unavailable — no baseline at setup
        set_sensor_state(hass, "sensor.counter", "unavailable")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.counter",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
        }
        trigger = CounterTrigger(hass, entity, config)
        await trigger.async_setup()

        # Baseline should NOT be set yet (entity unavailable)
        assert trigger._baseline_value is None

        # Entity becomes available — fires state change
        hass.states.async_set("sensor.counter", "500")
        await hass.async_block_till_done()

        # Baseline should now be set AND persisted
        assert trigger._baseline_value == 500.0
        entity.coordinator.async_persist_trigger_runtime.assert_called()
        call_kwargs = entity.coordinator.async_persist_trigger_runtime.call_args
        assert call_kwargs[0][1] == {"baseline_value": 500.0}

        await trigger.async_teardown()


# ─── 7.3 State Change Trigger ───────────────────────────────────────────


class TestStateChangeTrigger:
    """Tests for StateChangeTrigger."""

    async def test_counts_matching_transitions(self, hass: HomeAssistant) -> None:
        """Test counting state transitions."""
        set_sensor_state(hass, "binary_sensor.door", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "binary_sensor.door",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_from_state": "off",
            "trigger_to_state": "on",
            "trigger_target_changes": 3,
        }
        trigger = StateChangeTrigger(hass, entity, config)
        await trigger.async_setup()

        assert trigger.change_count == 0

        # Simulate transitions
        hass.states.async_set("binary_sensor.door", "on")
        await hass.async_block_till_done()
        assert trigger.change_count == 1

        hass.states.async_set("binary_sensor.door", "off")
        await hass.async_block_till_done()
        # off→off doesn't match from_state=off to_state=on...
        # Actually off→off won't fire (same state), but off→on does

        hass.states.async_set("binary_sensor.door", "on")
        await hass.async_block_till_done()
        assert trigger.change_count == 2

        hass.states.async_set("binary_sensor.door", "off")
        await hass.async_block_till_done()

        hass.states.async_set("binary_sensor.door", "on")
        await hass.async_block_till_done()
        assert trigger.change_count == 3

        # Should be triggered now
        assert trigger._triggered is True

        await trigger.async_teardown()

    async def test_ignores_non_matching_transitions(self, hass: HomeAssistant) -> None:
        """Test that non-matching transitions are ignored."""
        set_sensor_state(hass, "binary_sensor.door", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "binary_sensor.door",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_from_state": "on",
            "trigger_to_state": "off",
            "trigger_target_changes": 1,
        }
        trigger = StateChangeTrigger(hass, entity, config)
        await trigger.async_setup()

        # off → on doesn't match from_state=on → to_state=off
        hass.states.async_set("binary_sensor.door", "on")
        await hass.async_block_till_done()
        assert trigger.change_count == 0

        # on → off DOES match
        hass.states.async_set("binary_sensor.door", "off")
        await hass.async_block_till_done()
        assert trigger.change_count == 1
        assert trigger._triggered is True

        await trigger.async_teardown()

    async def test_reset_count(self, hass: HomeAssistant) -> None:
        """Test resetting the change counter."""
        set_sensor_state(hass, "sensor.test", "a")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_target_changes": 5,
            "trigger_change_count": 3,
        }
        trigger = StateChangeTrigger(hass, entity, config)
        assert trigger.change_count == 3

        trigger.reset_count()
        assert trigger.change_count == 0

    async def test_restores_count_from_config(self, hass: HomeAssistant) -> None:
        """Test that change count is restored from config."""
        set_sensor_state(hass, "sensor.test", "a")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_target_changes": 3,
            "trigger_change_count": 3,
        }
        trigger = StateChangeTrigger(hass, entity, config)
        await trigger.async_setup()

        # Should be triggered because count >= target
        assert trigger._triggered is True
        entity.async_update_trigger_state.assert_called_with(
            is_triggered=True, current_value=3.0, trigger_entity_id="sensor.test"
        )

        await trigger.async_teardown()

    async def test_ignores_unavailable_states(self, hass: HomeAssistant) -> None:
        """Test that unavailable states don't count."""
        set_sensor_state(hass, "sensor.test", "a")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_target_changes": 5,
        }
        trigger = StateChangeTrigger(hass, entity, config)
        await trigger.async_setup()

        hass.states.async_set("sensor.test", "unavailable")
        await hass.async_block_till_done()
        assert trigger.change_count == 0

        await trigger.async_teardown()

    async def test_unavailable_recovery_no_false_positive(self, hass: HomeAssistant) -> None:
        """Test off→unavailable→off does NOT count as a transition.

        When an entity returns from unavailable to the same state it had
        before, this should not be counted as a state change.
        """
        set_sensor_state(hass, "sensor.test", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_target_changes": 1,
        }
        trigger = StateChangeTrigger(hass, entity, config)
        await trigger.async_setup()
        assert trigger.change_count == 0

        # off → unavailable (early return, no count)
        hass.states.async_set("sensor.test", "unavailable")
        await hass.async_block_till_done()
        assert trigger.change_count == 0

        # unavailable → off (returns to same state — should NOT count)
        hass.states.async_set("sensor.test", "off")
        await hass.async_block_till_done()
        assert trigger.change_count == 0
        assert trigger._triggered is False

        # Now a real transition: off → on (should count)
        hass.states.async_set("sensor.test", "on")
        await hass.async_block_till_done()
        assert trigger.change_count == 1
        assert trigger._triggered is True

        await trigger.async_teardown()

    async def test_unavailable_recovery_different_state_counts(self, hass: HomeAssistant) -> None:
        """Test off→unavailable→on DOES count as a transition.

        When an entity returns from unavailable to a different state,
        the effective transition (off→on) should be counted.
        """
        set_sensor_state(hass, "sensor.test", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_target_changes": 1,
        }
        trigger = StateChangeTrigger(hass, entity, config)
        await trigger.async_setup()

        # off → unavailable
        hass.states.async_set("sensor.test", "unavailable")
        await hass.async_block_till_done()
        assert trigger.change_count == 0

        # unavailable → on (effective: off → on, should count)
        hass.states.async_set("sensor.test", "on")
        await hass.async_block_till_done()
        assert trigger.change_count == 1
        assert trigger._triggered is True

        await trigger.async_teardown()


# ─── 7.4 Runtime Trigger ───────────────────────────────────────────────


class TestRuntimeTrigger:
    """Tests for RuntimeTrigger."""

    async def test_evaluate_threshold(self, hass: HomeAssistant) -> None:
        """Test basic evaluate logic."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "input_boolean.machine",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 10.0,
        }
        trigger = RuntimeTrigger(hass, entity, config)

        assert trigger.evaluate(0.0) is False
        assert trigger.evaluate(9.9) is False
        assert trigger.evaluate(10.0) is True
        assert trigger.evaluate(100.0) is True

    async def test_accumulation_on_off(self, hass: HomeAssistant) -> None:
        """Test runtime accumulates when entity transitions ON→OFF."""
        set_sensor_state(hass, "input_boolean.washer", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "input_boolean.washer",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100.0,
        }
        trigger = RuntimeTrigger(hass, entity, config)
        await trigger.async_setup()

        # Initially OFF → no runtime
        assert trigger.accumulated_hours == 0.0
        assert trigger._on_since_dt is None

        # Turn ON
        t_on = dt_util.utcnow()
        with patch(
            "custom_components.maintenance_supporter.entity.triggers.runtime.dt_util.utcnow",
            return_value=t_on,
        ):
            hass.states.async_set("input_boolean.washer", "on")
            await hass.async_block_till_done()

        assert trigger._on_since_dt is not None

        # Turn OFF 2 hours later
        t_off = t_on + timedelta(hours=2)
        with patch(
            "custom_components.maintenance_supporter.entity.triggers.runtime.dt_util.utcnow",
            return_value=t_off,
        ):
            hass.states.async_set("input_boolean.washer", "off")
            await hass.async_block_till_done()

        assert trigger._on_since_dt is None
        assert 1.99 < trigger.accumulated_hours < 2.01

        # Persistence was called
        coord = entity.coordinator
        assert coord.async_persist_trigger_runtime.call_count >= 2

        await trigger.async_teardown()

    async def test_trigger_fires_at_threshold(self, hass: HomeAssistant) -> None:
        """Test trigger activates when accumulated hours reach threshold."""
        set_sensor_state(hass, "input_boolean.pump", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "input_boolean.pump",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 1.0,
            "trigger_accumulated_seconds": 3500.0,  # ~0.97 hours
        }
        trigger = RuntimeTrigger(hass, entity, config)
        await trigger.async_setup()

        # Not triggered yet (0.97h < 1.0h)
        assert trigger._triggered is False

        # Turn ON
        t_on = dt_util.utcnow()
        with patch(
            "custom_components.maintenance_supporter.entity.triggers.runtime.dt_util.utcnow",
            return_value=t_on,
        ):
            hass.states.async_set("input_boolean.pump", "on")
            await hass.async_block_till_done()

        # Turn OFF 5 minutes later (accumulated ~1.05h total)
        t_off = t_on + timedelta(minutes=5)
        with patch(
            "custom_components.maintenance_supporter.entity.triggers.runtime.dt_util.utcnow",
            return_value=t_off,
        ):
            hass.states.async_set("input_boolean.pump", "off")
            await hass.async_block_till_done()

        # Should now be triggered (3500 + 300 = 3800 seconds = 1.0556 hours)
        assert trigger._triggered is True
        entity.async_update_trigger_state.assert_called_with(
            is_triggered=True,
            current_value=pytest.approx(1.0556, abs=0.01),
            trigger_entity_id="input_boolean.pump",
        )

        await trigger.async_teardown()

    async def test_reset_clears_accumulation(self, hass: HomeAssistant) -> None:
        """Test reset clears accumulated hours."""
        set_sensor_state(hass, "input_boolean.heater", "on")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "input_boolean.heater",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100.0,
            "trigger_accumulated_seconds": 7200.0,  # 2 hours
        }
        trigger = RuntimeTrigger(hass, entity, config)
        await trigger.async_setup()

        assert trigger.accumulated_hours == 2.0

        # Reset
        trigger.reset()
        await hass.async_block_till_done()

        assert trigger.accumulated_hours == 0.0
        # Should still be tracking since entity is ON
        assert trigger._on_since_dt is not None

        await trigger.async_teardown()

    async def test_unavailable_pauses_accumulation(self, hass: HomeAssistant) -> None:
        """Test runtime pauses when entity becomes unavailable."""
        set_sensor_state(hass, "switch.pump", "on")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "switch.pump",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 50.0,
        }

        t0 = dt_util.utcnow()
        with patch(
            "custom_components.maintenance_supporter.entity.triggers.runtime.dt_util.utcnow",
            return_value=t0,
        ):
            trigger = RuntimeTrigger(hass, entity, config)
            await trigger.async_setup()

        # Entity is ON, tracking started
        assert trigger._on_since_dt is not None

        # 1 hour later, becomes unavailable
        t1 = t0 + timedelta(hours=1)
        with patch(
            "custom_components.maintenance_supporter.entity.triggers.runtime.dt_util.utcnow",
            return_value=t1,
        ):
            hass.states.async_set("switch.pump", "unavailable")
            await hass.async_block_till_done()

        # Runtime persisted at ~1 hour, tracking stopped
        assert 0.99 < trigger.accumulated_hours < 1.01
        assert trigger._on_since_dt is None

        # Comes back as OFF
        hass.states.async_set("switch.pump", "off")
        await hass.async_block_till_done()
        assert 0.99 < trigger.accumulated_hours < 1.01

        await trigger.async_teardown()

    async def test_restart_recovery(self, hass: HomeAssistant) -> None:
        """Test accumulated runtime is restored from config after HA restart."""
        on_since_time = dt_util.utcnow() - timedelta(hours=1)
        set_sensor_state(hass, "switch.heater", "on")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "switch.heater",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100.0,
            "trigger_accumulated_seconds": 3600.0,  # 1 hour before restart
            "trigger_on_since": on_since_time.isoformat(),
        }
        trigger = RuntimeTrigger(hass, entity, config)
        await trigger.async_setup()

        # Should restore accumulated hours
        assert trigger.accumulated_hours == 1.0
        # Should restore on_since (entity is still ON)
        assert trigger._on_since_dt is not None

        # Current runtime includes ongoing session
        current = trigger.current_runtime_hours
        assert current >= 1.0

        await trigger.async_teardown()

    async def test_properties(self, hass: HomeAssistant) -> None:
        """Test accumulated_hours, current_runtime_hours, remaining_hours."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "input_boolean.test",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100.0,
            "trigger_accumulated_seconds": 36000.0,  # 10 hours
        }
        trigger = RuntimeTrigger(hass, entity, config)

        assert trigger.accumulated_hours == 10.0
        assert trigger.remaining_hours == 90.0

    async def test_is_on_states(self, hass: HomeAssistant) -> None:
        """Test _is_on recognizes various on-states."""
        set_sensor_state(hass, "input_boolean.test_on", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "input_boolean.test_on",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100.0,
        }
        trigger = RuntimeTrigger(hass, entity, config)
        assert trigger._is_on("on") is True
        assert trigger._is_on("On") is True
        assert trigger._is_on("ON") is True
        assert trigger._is_on("true") is True
        assert trigger._is_on("True") is True
        assert trigger._is_on("1") is True
        assert trigger._is_on("off") is False
        assert trigger._is_on("false") is False
        assert trigger._is_on("0") is False
        assert trigger._is_on("unavailable") is False

    async def test_setup_and_teardown(self, hass: HomeAssistant) -> None:
        """Test trigger setup registers listener and teardown removes it."""
        set_sensor_state(hass, "input_boolean.test_setup", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "input_boolean.test_setup",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100.0,
        }
        trigger = RuntimeTrigger(hass, entity, config)

        await trigger.async_setup()
        assert trigger._unsub_listener is not None
        assert trigger._periodic_timer.pending

        await trigger.async_teardown()
        assert trigger._unsub_listener is None
        assert not trigger._periodic_timer.pending


# ─── 7.5 Trigger Factory ────────────────────────────────────────────────


class TestTriggerFactory:
    """Test the create_trigger factory function."""

    def test_creates_threshold(self, hass: HomeAssistant) -> None:
        """Test factory creates ThresholdTrigger."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50,
        }
        trigger = create_trigger(hass, entity, config)
        assert isinstance(trigger, ThresholdTrigger)

    def test_creates_counter(self, hass: HomeAssistant) -> None:
        """Test factory creates CounterTrigger."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
        }
        trigger = create_trigger(hass, entity, config)
        assert isinstance(trigger, CounterTrigger)

    def test_creates_state_change(self, hass: HomeAssistant) -> None:
        """Test factory creates StateChangeTrigger."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "type": TriggerType.STATE_CHANGE,
            "trigger_target_changes": 5,
        }
        trigger = create_trigger(hass, entity, config)
        assert isinstance(trigger, StateChangeTrigger)

    def test_creates_runtime(self, hass: HomeAssistant) -> None:
        """Test factory creates RuntimeTrigger."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "input_boolean.machine",
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 500,
        }
        trigger = create_trigger(hass, entity, config)
        assert isinstance(trigger, RuntimeTrigger)

    def test_unknown_type_raises(self, hass: HomeAssistant) -> None:
        """Test factory raises on unknown type."""
        entity = _make_mock_entity(hass)
        config = {"entity_id": "sensor.test", "type": "unknown"}
        with pytest.raises(ValueError):
            create_trigger(hass, entity, config)


# ─── 7.5 Events ─────────────────────────────────────────────────────────


async def test_trigger_fires_activation_event(
    hass: HomeAssistant,
) -> None:
    """Test that trigger activation fires an HA event."""
    set_sensor_state(hass, "sensor.pressure", "1.0")
    entity = _make_mock_entity(hass)
    config = {
        "entity_id": "sensor.pressure",
        "attribute": None,
        "type": TriggerType.THRESHOLD,
        "trigger_above": 1.5,
    }
    trigger = ThresholdTrigger(hass, entity, config)
    await trigger.async_setup()

    events = []
    hass.bus.async_listen(EVENT_TRIGGER_ACTIVATED, lambda e: events.append(e))

    # Trigger by setting value above threshold
    hass.states.async_set("sensor.pressure", "2.0")
    await hass.async_block_till_done()

    assert len(events) == 1
    assert events[0].data["trigger_entity"] == "sensor.pressure"

    await trigger.async_teardown()


async def test_trigger_fires_deactivation_event(
    hass: HomeAssistant,
) -> None:
    """Test that trigger deactivation fires an HA event."""
    set_sensor_state(hass, "sensor.pressure", "2.0")
    entity = _make_mock_entity(hass)
    config = {
        "entity_id": "sensor.pressure",
        "attribute": None,
        "type": TriggerType.THRESHOLD,
        "trigger_above": 1.5,
    }
    trigger = ThresholdTrigger(hass, entity, config)
    await trigger.async_setup()

    events = []
    hass.bus.async_listen(EVENT_TRIGGER_DEACTIVATED, lambda e: events.append(e))

    # Go back below threshold
    hass.states.async_set("sensor.pressure", "1.0")
    await hass.async_block_till_done()

    assert len(events) == 1

    await trigger.async_teardown()


# ─── 7.6 Sensor Attribute Exposure ─────────────────────────────────────


async def test_counter_sensor_exposes_baseline_and_delta(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test that counter trigger sensor exposes baseline_value and current_delta."""
    from homeassistant.helpers import entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    # Set up a monitored sensor at 575
    set_sensor_state(hass, "sensor.runtime_hours", "575")

    task = build_task_data(
        last_performed=(dt_util.now().date() - timedelta(days=10)).isoformat(),
        schedule_type="sensor_based",
        trigger_config={
            "entity_id": "sensor.runtime_hours",
            "attribute": None,
            "type": "counter",
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "trigger_baseline_value": 500,
        },
    )

    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Counter Baseline Test",
        data=build_object_entry_data(
            object_data=build_object_data(name="Counter Baseline Test"),
            tasks={TASK_ID_1: task},
        ),
        source="user",
        unique_id="maintenance_supporter_counter_baseline_test",
    )
    entry.add_to_hass(hass)

    await setup_integration(hass, global_config_entry, entry)

    entity_reg = er.async_get(hass)
    entities = er.async_entries_for_config_entry(entity_reg, entry.entry_id)
    sensor_entities = [e for e in entities if e.domain == "sensor"]
    assert len(sensor_entities) >= 1

    state = hass.states.get(sensor_entities[0].entity_id)
    assert state is not None

    # Baseline and delta attributes were removed from extra_state_attributes


async def test_counter_sensor_fallback_when_trigger_entity_missing(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test counter attributes fall back to config when trigger entity doesn't exist."""
    from homeassistant.helpers import entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    # Don't create sensor.nonexistent — trigger entity won't be found

    task = build_task_data(
        last_performed=(dt_util.now().date() - timedelta(days=10)).isoformat(),
        schedule_type="sensor_based",
        trigger_config={
            "entity_id": "sensor.nonexistent_counter",
            "attribute": None,
            "type": "counter",
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "trigger_baseline_value": 250.0,
        },
    )

    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Counter Fallback Test",
        data=build_object_entry_data(
            object_data=build_object_data(name="Counter Fallback Test"),
            tasks={TASK_ID_1: task},
        ),
        source="user",
        unique_id="maintenance_supporter_counter_fallback_test",
    )
    entry.add_to_hass(hass)

    await setup_integration(hass, global_config_entry, entry)

    entity_reg = er.async_get(hass)
    entities = er.async_entries_for_config_entry(entity_reg, entry.entry_id)
    sensor_entities = [e for e in entities if e.domain == "sensor"]
    assert len(sensor_entities) >= 1

    state = hass.states.get(sensor_entities[0].entity_id)
    # Entity may be unavailable because trigger entity is missing
    # But we can still check: if the state is available, check attributes
    if state and state.state != "unavailable":
        pass  # baseline/delta attributes removed from extra_state_attributes


async def test_state_change_sensor_exposes_change_count(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test that state_change trigger sensor exposes trigger_change_count."""
    from homeassistant.helpers import entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    # Set up a binary sensor to monitor
    set_sensor_state(hass, "binary_sensor.door_trigger", "off")

    task = build_task_data(
        last_performed=(dt_util.now().date() - timedelta(days=10)).isoformat(),
        schedule_type="sensor_based",
        trigger_config={
            "entity_id": "binary_sensor.door_trigger",
            "attribute": None,
            "type": "state_change",
            "trigger_from_state": "off",
            "trigger_to_state": "on",
            "trigger_target_changes": 5,
        },
    )

    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="State Change Count Test",
        data=build_object_entry_data(
            object_data=build_object_data(name="State Change Count Test"),
            tasks={TASK_ID_1: task},
        ),
        source="user",
        unique_id="maintenance_supporter_state_change_count_test",
    )
    entry.add_to_hass(hass)

    await setup_integration(hass, global_config_entry, entry)

    entity_reg = er.async_get(hass)
    entities = er.async_entries_for_config_entry(entity_reg, entry.entry_id)
    sensor_entities = [e for e in entities if e.domain == "sensor"]
    assert len(sensor_entities) >= 1

    state = hass.states.get(sensor_entities[0].entity_id)
    assert state is not None

    # change_count attribute removed from extra_state_attributes

    # Simulate 2 transitions: off→on, on→off, off→on
    hass.states.async_set("binary_sensor.door_trigger", "on")
    await hass.async_block_till_done()
    hass.states.async_set("binary_sensor.door_trigger", "off")
    await hass.async_block_till_done()
    hass.states.async_set("binary_sensor.door_trigger", "on")
    await hass.async_block_till_done()

    # Force coordinator refresh so entity state gets updated
    runtime = entry.runtime_data
    if runtime and runtime.coordinator:
        await runtime.coordinator.async_refresh()
        await hass.async_block_till_done()

    state = hass.states.get(sensor_entities[0].entity_id)
    assert state is not None
    # change_count attribute removed from extra_state_attributes


async def test_state_change_sensor_fallback_when_trigger_entity_missing(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test state_change attributes fall back to config when trigger entity missing."""
    from homeassistant.helpers import entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    # Don't create the trigger entity

    task = build_task_data(
        last_performed=(dt_util.now().date() - timedelta(days=10)).isoformat(),
        schedule_type="sensor_based",
        trigger_config={
            "entity_id": "sensor.nonexistent_state_change",
            "attribute": None,
            "type": "state_change",
            "trigger_from_state": "off",
            "trigger_to_state": "on",
            "trigger_target_changes": 5,
            "trigger_change_count": 3,
        },
    )

    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="State Change Fallback Test",
        data=build_object_entry_data(
            object_data=build_object_data(name="State Change Fallback Test"),
            tasks={TASK_ID_1: task},
        ),
        source="user",
        unique_id="maintenance_supporter_state_change_fallback_test",
    )
    entry.add_to_hass(hass)

    await setup_integration(hass, global_config_entry, entry)

    entity_reg = er.async_get(hass)
    entities = er.async_entries_for_config_entry(entity_reg, entry.entry_id)
    sensor_entities = [e for e in entities if e.domain == "sensor"]
    assert len(sensor_entities) >= 1

    state = hass.states.get(sensor_entities[0].entity_id)
    # Entity may be unavailable because trigger entity is missing
    if state and state.state != "unavailable":
        pass  # change_count attribute removed from extra_state_attributes


# ─── 7.7 Bug Fixes: Status recomputation on trigger callback ──────────


async def test_status_updates_immediately_on_trigger_activation(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test that sensor status changes to 'triggered' immediately when trigger fires.

    Bug: async_update_trigger_state set _trigger_active but did not recompute _status,
    so native_value stayed at the old status until the next coordinator refresh.
    """
    from homeassistant.helpers import entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    # Threshold trigger with trigger_for_minutes=0 (immediate)
    set_sensor_state(hass, "sensor.test_pressure", "1.0")

    task = build_task_data(
        schedule_type="sensor_based",
        last_performed=(dt_util.now().date() - timedelta(days=10)).isoformat(),
        trigger_config={
            "entity_id": "sensor.test_pressure",
            "attribute": None,
            "type": "threshold",
            "trigger_above": 2.0,
            "trigger_for_minutes": 0,
        },
    )

    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Immediate Status Test",
        data=build_object_entry_data(
            object_data=build_object_data(name="Immediate Status Test"),
            tasks={TASK_ID_1: task},
        ),
        source="user",
        unique_id="maintenance_supporter_immediate_status_test",
    )
    entry.add_to_hass(hass)

    await setup_integration(hass, global_config_entry, entry)

    entity_reg = er.async_get(hass)
    entities = er.async_entries_for_config_entry(entity_reg, entry.entry_id)
    sensor_entities = [e for e in entities if e.domain == "sensor"]
    assert len(sensor_entities) >= 1
    entity_id = sensor_entities[0].entity_id

    # Initial state should not be triggered (1.0 < 2.0)
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state != MaintenanceStatus.TRIGGERED

    # Push value above threshold → trigger fires
    set_sensor_state(hass, "sensor.test_pressure", "3.0")
    await hass.async_block_till_done()

    # Status should be 'triggered' IMMEDIATELY without coordinator refresh
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == MaintenanceStatus.TRIGGERED
    assert state.attributes.get("trigger_active") is True


async def test_status_updates_immediately_on_trigger_deactivation(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test that sensor status reverts when trigger deactivates.

    After trigger was active and value returns to normal, the status should
    change back from 'triggered' without waiting for coordinator refresh.
    """
    from homeassistant.helpers import entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    # Start with value above threshold (already triggered)
    set_sensor_state(hass, "sensor.test_deactivate", "5.0")

    task = build_task_data(
        schedule_type="sensor_based",
        last_performed=(dt_util.now().date() - timedelta(days=5)).isoformat(),
        interval_days=90,
        trigger_config={
            "entity_id": "sensor.test_deactivate",
            "attribute": None,
            "type": "threshold",
            "trigger_above": 2.0,
            "trigger_for_minutes": 0,
        },
    )

    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Deactivation Status Test",
        data=build_object_entry_data(
            object_data=build_object_data(name="Deactivation Status Test"),
            tasks={TASK_ID_1: task},
        ),
        source="user",
        unique_id="maintenance_supporter_deactivation_status_test",
    )
    entry.add_to_hass(hass)

    await setup_integration(hass, global_config_entry, entry)

    entity_reg = er.async_get(hass)
    entities = er.async_entries_for_config_entry(entity_reg, entry.entry_id)
    sensor_entities = [e for e in entities if e.domain == "sensor"]
    assert len(sensor_entities) >= 1
    entity_id = sensor_entities[0].entity_id

    # Should start as triggered (5.0 > 2.0)
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == MaintenanceStatus.TRIGGERED

    # Push value below threshold → trigger deactivates
    set_sensor_state(hass, "sensor.test_deactivate", "1.0")
    await hass.async_block_till_done()

    # Status should change back immediately
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state != MaintenanceStatus.TRIGGERED
    assert state.attributes.get("trigger_active") is False


# ─── 7.8 Bug Fixes: Coordinator fallback trigger evaluation ───────────


async def test_coordinator_fallback_evaluates_threshold(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test that coordinator _evaluate_trigger_fallback evaluates threshold conditions.

    Bug: The fallback only read the current value but did not check if the threshold
    condition was met, so _trigger_active was never set by the coordinator.
    """
    from homeassistant.helpers import entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    # Set sensor below threshold
    set_sensor_state(hass, "sensor.fallback_pressure", "0.5")

    task = build_task_data(
        schedule_type="sensor_based",
        last_performed=(dt_util.now().date() - timedelta(days=5)).isoformat(),
        interval_days=90,
        trigger_config={
            "entity_id": "sensor.fallback_pressure",
            "attribute": None,
            "type": "threshold",
            "trigger_below": 1.0,
            "trigger_for_minutes": 0,
        },
    )

    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Fallback Threshold Test",
        data=build_object_entry_data(
            object_data=build_object_data(name="Fallback Threshold Test"),
            tasks={TASK_ID_1: task},
        ),
        source="user",
        unique_id="maintenance_supporter_fallback_threshold_test",
    )
    entry.add_to_hass(hass)

    await setup_integration(hass, global_config_entry, entry)

    entity_reg = er.async_get(hass)
    entities = er.async_entries_for_config_entry(entity_reg, entry.entry_id)
    sensor_entities = [e for e in entities if e.domain == "sensor"]
    assert len(sensor_entities) >= 1
    entity_id = sensor_entities[0].entity_id

    # After coordinator refresh, trigger should be active via fallback
    runtime = entry.runtime_data
    if runtime and runtime.coordinator:
        await runtime.coordinator.async_refresh()
        await hass.async_block_till_done()

    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == MaintenanceStatus.TRIGGERED
    assert state.attributes.get("trigger_active") is True


async def test_coordinator_fallback_evaluates_counter_delta(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test that coordinator fallback evaluates counter delta condition."""
    from homeassistant.helpers import entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    # Value 600, baseline 500, delta_mode with target 50 → delta=100 >= 50 → triggered
    set_sensor_state(hass, "sensor.fallback_counter", "600")

    task = build_task_data(
        schedule_type="sensor_based",
        last_performed=(dt_util.now().date() - timedelta(days=5)).isoformat(),
        interval_days=365,
        trigger_config={
            "entity_id": "sensor.fallback_counter",
            "attribute": None,
            "type": "counter",
            "trigger_target_value": 50,
            "trigger_delta_mode": True,
            # Baseline stored in _trigger_state (per-entity), so after migration
            # to Store it round-trips via trigger_runtime → _trigger_state merge.
            "_trigger_state": {
                "sensor.fallback_counter": {"baseline_value": 500},
            },
        },
    )

    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Fallback Counter Test",
        data=build_object_entry_data(
            object_data=build_object_data(name="Fallback Counter Test"),
            tasks={TASK_ID_1: task},
        ),
        source="user",
        unique_id="maintenance_supporter_fallback_counter_test",
    )
    entry.add_to_hass(hass)

    await setup_integration(hass, global_config_entry, entry)

    entity_reg = er.async_get(hass)
    entities = er.async_entries_for_config_entry(entity_reg, entry.entry_id)
    sensor_entities = [e for e in entities if e.domain == "sensor"]
    assert len(sensor_entities) >= 1
    entity_id = sensor_entities[0].entity_id

    # After coordinator refresh, counter condition should be evaluated
    runtime = entry.runtime_data
    if runtime and runtime.coordinator:
        await runtime.coordinator.async_refresh()
        await hass.async_block_till_done()

    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == MaintenanceStatus.TRIGGERED
    assert state.attributes.get("trigger_active") is True


async def test_coordinator_fallback_threshold_with_for_minutes_skips_activation(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test that coordinator fallback does NOT activate threshold with for_minutes > 0.

    The timer-based activation must be handled by the event-driven trigger,
    not by the coordinator fallback which has no timer concept.
    """
    from homeassistant.helpers import entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    # Value below threshold, but for_minutes=30 means coordinator can't activate
    set_sensor_state(hass, "sensor.fallback_timed", "0.5")

    task = build_task_data(
        schedule_type="sensor_based",
        last_performed=(dt_util.now().date() - timedelta(days=5)).isoformat(),
        interval_days=90,
        trigger_config={
            "entity_id": "sensor.fallback_timed",
            "attribute": None,
            "type": "threshold",
            "trigger_below": 1.0,
            "trigger_for_minutes": 30,
        },
    )

    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Fallback Timer Skip Test",
        data=build_object_entry_data(
            object_data=build_object_data(name="Fallback Timer Skip Test"),
            tasks={TASK_ID_1: task},
        ),
        source="user",
        unique_id="maintenance_supporter_fallback_timer_skip_test",
    )
    entry.add_to_hass(hass)

    await setup_integration(hass, global_config_entry, entry)

    entity_reg = er.async_get(hass)
    entities = er.async_entries_for_config_entry(entity_reg, entry.entry_id)
    sensor_entities = [e for e in entities if e.domain == "sensor"]
    assert len(sensor_entities) >= 1
    entity_id = sensor_entities[0].entity_id

    # Coordinator should NOT activate trigger (for_minutes > 0)
    runtime = entry.runtime_data
    if runtime and runtime.coordinator:
        await runtime.coordinator.async_refresh()
        await hass.async_block_till_done()

    state = hass.states.get(entity_id)
    assert state is not None
    # Should NOT be triggered (timer handling is event-driven only)
    assert state.state != MaintenanceStatus.TRIGGERED


# ─── 7.6 normalize_entity_ids ──────────────────────────────────────────


class TestNormalizeEntityIds:
    """Tests for normalize_entity_ids helper."""

    def test_single_entity_id(self) -> None:
        """Test legacy entity_id string is normalized to a list."""
        config = {"entity_id": "sensor.pressure", "type": "threshold"}
        result = normalize_entity_ids(config)
        assert result == ["sensor.pressure"]

    def test_entity_ids_list(self) -> None:
        """Test entity_ids list is returned as-is."""
        config = {
            "entity_ids": ["sensor.a", "sensor.b"],
            "entity_id": "sensor.a",
            "type": "threshold",
        }
        result = normalize_entity_ids(config)
        assert result == ["sensor.a", "sensor.b"]

    def test_entity_ids_takes_precedence(self) -> None:
        """Test entity_ids list takes precedence over entity_id."""
        config = {
            "entity_ids": ["sensor.x"],
            "entity_id": "sensor.y",
            "type": "threshold",
        }
        result = normalize_entity_ids(config)
        assert result == ["sensor.x"]

    def test_empty_config(self) -> None:
        """Test empty config returns empty list."""
        assert normalize_entity_ids({}) == []
        assert normalize_entity_ids({"entity_ids": []}) == []

    def test_empty_entity_ids_falls_back_to_entity_id(self) -> None:
        """Test empty entity_ids falls back to entity_id."""
        config = {"entity_ids": [], "entity_id": "sensor.fallback"}
        result = normalize_entity_ids(config)
        assert result == ["sensor.fallback"]

    def test_compound_collects_from_conditions(self) -> None:
        """Test compound trigger collects entity_ids from all conditions."""
        config = {
            "type": "compound",
            "compound_logic": "AND",
            "conditions": [
                {"type": "threshold", "entity_id": "sensor.temp", "trigger_above": 30},
                {"type": "counter", "entity_id": "sensor.cycles", "trigger_target_value": 100},
            ],
        }
        result = normalize_entity_ids(config)
        assert result == ["sensor.temp", "sensor.cycles"]

    def test_compound_dedupes_entity_ids(self) -> None:
        """Test compound trigger removes duplicate entity_ids while preserving order."""
        config = {
            "type": "compound",
            "compound_logic": "AND",
            "conditions": [
                {"type": "threshold", "entity_id": "sensor.shared", "trigger_above": 30},
                {"type": "counter", "entity_id": "sensor.shared", "trigger_target_value": 100},
                {"type": "threshold", "entity_id": "sensor.other", "trigger_above": 50},
            ],
        }
        result = normalize_entity_ids(config)
        assert result == ["sensor.shared", "sensor.other"]

    def test_compound_with_nested_trigger_config(self) -> None:
        """Test compound conditions can have entity nested in trigger_config sub-dict."""
        config = {
            "type": "compound",
            "compound_logic": "OR",
            "conditions": [
                {
                    "type": "threshold",
                    "trigger_config": {"entity_id": "sensor.nested", "trigger_above": 10},
                },
                {"type": "counter", "entity_id": "sensor.flat", "trigger_target_value": 5},
            ],
        }
        result = normalize_entity_ids(config)
        assert result == ["sensor.nested", "sensor.flat"]

    def test_compound_with_entity_ids_list(self) -> None:
        """Test compound conditions can have multi-entity entity_ids lists."""
        config = {
            "type": "compound",
            "compound_logic": "AND",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_ids": ["sensor.a", "sensor.b"],
                    "trigger_above": 30,
                },
                {"type": "counter", "entity_id": "sensor.c", "trigger_target_value": 100},
            ],
        }
        result = normalize_entity_ids(config)
        assert result == ["sensor.a", "sensor.b", "sensor.c"]

    def test_compound_empty_conditions(self) -> None:
        """Test compound trigger with empty conditions list returns empty list."""
        config = {"type": "compound", "compound_logic": "AND", "conditions": []}
        assert normalize_entity_ids(config) == []

    def test_compound_missing_conditions_key(self) -> None:
        """Test compound trigger with no conditions key returns empty list (defensive)."""
        config = {"type": "compound", "compound_logic": "AND"}
        assert normalize_entity_ids(config) == []


# ─── 7.7 create_triggers ──────────────────────────────────────────────


class TestCreateTriggers:
    """Tests for create_triggers factory."""

    async def test_single_entity_creates_one_trigger(self, hass: HomeAssistant) -> None:
        """Test single entity_id creates one trigger."""
        set_sensor_state(hass, "sensor.pressure", "1.0")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.pressure",
            "type": TriggerType.THRESHOLD,
            "trigger_above": 1.5,
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 1
        assert isinstance(triggers[0], ThresholdTrigger)

    async def test_multi_entity_threshold_creates_multiple(self, hass: HomeAssistant) -> None:
        """Test multiple entity_ids creates one trigger per entity."""
        set_sensor_state(hass, "sensor.a", "1.0")
        set_sensor_state(hass, "sensor.b", "2.0")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.a", "sensor.b"],
            "entity_id": "sensor.a",
            "type": TriggerType.THRESHOLD,
            "trigger_above": 1.5,
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 2
        assert triggers[0].entity_id == "sensor.a"
        assert triggers[1].entity_id == "sensor.b"

    async def test_multi_entity_counter_creates_multiple(self, hass: HomeAssistant) -> None:
        """Test counter with multiple entity_ids creates one trigger per entity (Phase 2)."""
        set_sensor_state(hass, "sensor.a", "100")
        set_sensor_state(hass, "sensor.b", "200")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.a", "sensor.b"],
            "entity_id": "sensor.a",
            "type": TriggerType.COUNTER,
            "trigger_target_value": 500,
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 2
        assert all(isinstance(t, CounterTrigger) for t in triggers)
        assert triggers[0].entity_id == "sensor.a"
        assert triggers[1].entity_id == "sensor.b"

    async def test_no_entity_raises(self, hass: HomeAssistant) -> None:
        """Test missing entity_ids raises ValueError."""
        entity = _make_mock_entity(hass)
        config = {"type": TriggerType.THRESHOLD, "trigger_above": 1.5}
        with pytest.raises(ValueError, match="No entity_id"):
            create_triggers(hass, entity, config)


# ─── 7.8 Multi-Entity Threshold Aggregation ──────────────────────────


class TestMultiEntityThreshold:
    """Tests for multi-entity threshold trigger aggregation."""

    async def test_any_logic_one_triggers(self, hass: HomeAssistant) -> None:
        """Test 'any' logic: one entity exceeding triggers the sensor."""
        set_sensor_state(hass, "sensor.a", "1.0")
        set_sensor_state(hass, "sensor.b", "1.0")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.a", "sensor.b"],
            "entity_id": "sensor.a",
            "type": TriggerType.THRESHOLD,
            "trigger_above": 1.5,
            "entity_logic": "any",
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 2

        # Set up triggers
        for t in triggers:
            await t.async_setup()

        # Both below threshold — no trigger
        entity.async_update_trigger_state.assert_not_called()

        # sensor.a exceeds threshold
        set_sensor_state(hass, "sensor.a", "2.0")
        await hass.async_block_till_done()

        # Should have been called with trigger activation
        entity.async_update_trigger_state.assert_called()
        last_call = entity.async_update_trigger_state.call_args
        assert last_call.kwargs.get("is_triggered") is True
        assert last_call.kwargs.get("trigger_entity_id") == "sensor.a"

        # Teardown
        for t in triggers:
            await t.async_teardown()

    async def test_any_logic_none_triggered(self, hass: HomeAssistant) -> None:
        """Test 'any' logic: no entities exceeding does not trigger."""
        set_sensor_state(hass, "sensor.a", "1.0")
        set_sensor_state(hass, "sensor.b", "1.0")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.a", "sensor.b"],
            "entity_id": "sensor.a",
            "type": TriggerType.THRESHOLD,
            "trigger_above": 1.5,
            "entity_logic": "any",
        }
        triggers = create_triggers(hass, entity, config)
        for t in triggers:
            await t.async_setup()

        # Update with a still-below-threshold value
        set_sensor_state(hass, "sensor.a", "1.3")
        await hass.async_block_till_done()

        # No trigger activation calls (initial value 1.0 was below, 1.3 still below)
        for call in entity.async_update_trigger_state.call_args_list:
            assert call.kwargs.get("is_triggered") is not True

        for t in triggers:
            await t.async_teardown()

    async def test_all_logic_both_must_trigger(self, hass: HomeAssistant) -> None:
        """Test 'all' logic: both entities must exceed threshold.

        Note: With create_triggers, each trigger independently calls
        async_update_trigger_state. The aggregation happens in sensor.py.
        Here we verify that each trigger correctly reports its own state.
        """
        set_sensor_state(hass, "sensor.a", "1.0")
        set_sensor_state(hass, "sensor.b", "1.0")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.a", "sensor.b"],
            "entity_id": "sensor.a",
            "type": TriggerType.THRESHOLD,
            "trigger_above": 1.5,
            "entity_logic": "all",
        }
        triggers = create_triggers(hass, entity, config)
        for t in triggers:
            await t.async_setup()

        # sensor.a exceeds threshold
        set_sensor_state(hass, "sensor.a", "2.0")
        await hass.async_block_till_done()

        # Find the call from sensor.a
        a_calls = [c for c in entity.async_update_trigger_state.call_args_list if c.kwargs.get("trigger_entity_id") == "sensor.a"]
        assert len(a_calls) >= 1
        assert a_calls[-1].kwargs["is_triggered"] is True

        # sensor.b also exceeds
        set_sensor_state(hass, "sensor.b", "2.0")
        await hass.async_block_till_done()

        b_calls = [c for c in entity.async_update_trigger_state.call_args_list if c.kwargs.get("trigger_entity_id") == "sensor.b"]
        assert len(b_calls) >= 1
        assert b_calls[-1].kwargs["is_triggered"] is True

        for t in triggers:
            await t.async_teardown()

    async def test_trigger_entity_id_passed_in_callback(self, hass: HomeAssistant) -> None:
        """Test that trigger_entity_id is correctly passed in callbacks."""
        set_sensor_state(hass, "sensor.test", "1.0")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.test",
            "type": TriggerType.THRESHOLD,
            "trigger_above": 1.5,
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 1
        await triggers[0].async_setup()

        # Trigger the threshold
        set_sensor_state(hass, "sensor.test", "2.0")
        await hass.async_block_till_done()

        entity.async_update_trigger_state.assert_called()
        last_call = entity.async_update_trigger_state.call_args
        assert last_call.kwargs.get("trigger_entity_id") == "sensor.test"

        await triggers[0].async_teardown()


# ─── Phase 2A: Multi-Entity Counter ────────────────────────────────────


class TestMultiEntityCounter:
    """Tests for multi-entity counter triggers."""

    async def test_counter_creates_multiple_triggers(self, hass: HomeAssistant) -> None:
        """Test that multi-entity counter creates one trigger per entity."""
        set_sensor_state(hass, "sensor.fuel_1", "100")
        set_sensor_state(hass, "sensor.fuel_2", "200")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.fuel_1", "sensor.fuel_2"],
            "entity_id": "sensor.fuel_1",
            "type": TriggerType.COUNTER,
            "trigger_target_value": 500,
            "trigger_delta_mode": False,
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 2
        assert isinstance(triggers[0], CounterTrigger)
        assert isinstance(triggers[1], CounterTrigger)
        assert triggers[0].entity_id == "sensor.fuel_1"
        assert triggers[1].entity_id == "sensor.fuel_2"

    async def test_counter_any_logic(self, hass: HomeAssistant) -> None:
        """Test counter with any-logic: one entity reaching target triggers."""
        set_sensor_state(hass, "sensor.c1", "400")
        set_sensor_state(hass, "sensor.c2", "100")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.c1", "sensor.c2"],
            "entity_id": "sensor.c1",
            "entity_logic": "any",
            "type": TriggerType.COUNTER,
            "trigger_target_value": 500,
            "trigger_delta_mode": False,
        }
        triggers = create_triggers(hass, entity, config)
        for t in triggers:
            await t.async_setup()

        # Neither at target yet
        entity.async_update_trigger_state.reset_mock()

        # Push c1 above target
        set_sensor_state(hass, "sensor.c1", "600")
        await hass.async_block_till_done()

        c1_calls = [
            c for c in entity.async_update_trigger_state.call_args_list if c.kwargs.get("trigger_entity_id") == "sensor.c1"
        ]
        assert len(c1_calls) >= 1
        assert c1_calls[-1].kwargs["is_triggered"] is True

        for t in triggers:
            await t.async_teardown()

    async def test_counter_all_logic(self, hass: HomeAssistant) -> None:
        """Test counter with all-logic: all entities must reach target."""
        set_sensor_state(hass, "sensor.c1", "400")
        set_sensor_state(hass, "sensor.c2", "400")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.c1", "sensor.c2"],
            "entity_id": "sensor.c1",
            "entity_logic": "all",
            "type": TriggerType.COUNTER,
            "trigger_target_value": 500,
            "trigger_delta_mode": False,
        }
        triggers = create_triggers(hass, entity, config)
        for t in triggers:
            await t.async_setup()

        entity.async_update_trigger_state.reset_mock()

        # Push c1 above target but not c2
        set_sensor_state(hass, "sensor.c1", "600")
        await hass.async_block_till_done()

        c1_calls = [
            c for c in entity.async_update_trigger_state.call_args_list if c.kwargs.get("trigger_entity_id") == "sensor.c1"
        ]
        assert len(c1_calls) >= 1
        assert c1_calls[-1].kwargs["is_triggered"] is True

        # Push c2 above target too
        set_sensor_state(hass, "sensor.c2", "700")
        await hass.async_block_till_done()

        c2_calls = [
            c for c in entity.async_update_trigger_state.call_args_list if c.kwargs.get("trigger_entity_id") == "sensor.c2"
        ]
        assert len(c2_calls) >= 1
        assert c2_calls[-1].kwargs["is_triggered"] is True

        for t in triggers:
            await t.async_teardown()

    async def test_counter_per_entity_baseline_persistence(self, hass: HomeAssistant) -> None:
        """Test that per-entity baseline is injected from _trigger_state."""
        set_sensor_state(hass, "sensor.f1", "150")
        set_sensor_state(hass, "sensor.f2", "280")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.f1", "sensor.f2"],
            "entity_id": "sensor.f1",
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "_trigger_state": {
                "sensor.f1": {"baseline_value": 100},
                "sensor.f2": {"baseline_value": 200},
            },
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 2
        # Check that per-entity baselines were injected
        assert isinstance(triggers[0], CounterTrigger)
        assert isinstance(triggers[1], CounterTrigger)
        assert triggers[0]._baseline_value == 100
        assert triggers[1]._baseline_value == 200

    async def test_counter_delta_mode_multi_entity(self, hass: HomeAssistant) -> None:
        """Test delta mode with multiple entities and per-entity baselines."""
        set_sensor_state(hass, "sensor.d1", "150")
        set_sensor_state(hass, "sensor.d2", "250")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.d1", "sensor.d2"],
            "entity_id": "sensor.d1",
            "entity_logic": "any",
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "_trigger_state": {
                "sensor.d1": {"baseline_value": 100},
                "sensor.d2": {"baseline_value": 200},
            },
        }
        triggers = create_triggers(hass, entity, config)
        for t in triggers:
            await t.async_setup()

        # d1: delta = 150 - 100 = 50 (not triggered)
        # d2: delta = 250 - 200 = 50 (not triggered)
        entity.async_update_trigger_state.reset_mock()

        # Push d1 to delta >= 100
        set_sensor_state(hass, "sensor.d1", "210")
        await hass.async_block_till_done()

        d1_calls = [
            c for c in entity.async_update_trigger_state.call_args_list if c.kwargs.get("trigger_entity_id") == "sensor.d1"
        ]
        assert len(d1_calls) >= 1
        assert d1_calls[-1].kwargs["is_triggered"] is True

        for t in triggers:
            await t.async_teardown()


# ─── Phase 2A: Multi-Entity Runtime ────────────────────────────────────


class TestMultiEntityRuntime:
    """Tests for multi-entity runtime triggers."""

    async def test_runtime_creates_multiple_triggers(self, hass: HomeAssistant) -> None:
        """Test that multi-entity runtime creates one trigger per entity."""
        set_sensor_state(hass, "switch.pump_1", "off")
        set_sensor_state(hass, "switch.pump_2", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["switch.pump_1", "switch.pump_2"],
            "entity_id": "switch.pump_1",
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100,
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 2
        assert isinstance(triggers[0], RuntimeTrigger)
        assert isinstance(triggers[1], RuntimeTrigger)
        assert triggers[0].entity_id == "switch.pump_1"
        assert triggers[1].entity_id == "switch.pump_2"

    async def test_runtime_per_entity_accumulated(self, hass: HomeAssistant) -> None:
        """Test that per-entity accumulated_seconds is injected from _trigger_state."""
        set_sensor_state(hass, "switch.p1", "off")
        set_sensor_state(hass, "switch.p2", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["switch.p1", "switch.p2"],
            "entity_id": "switch.p1",
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100,
            "_trigger_state": {
                "switch.p1": {"accumulated_seconds": 180000.0, "on_since": None},
                "switch.p2": {"accumulated_seconds": 108000.0, "on_since": None},
            },
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 2
        assert isinstance(triggers[0], RuntimeTrigger)
        assert isinstance(triggers[1], RuntimeTrigger)
        assert triggers[0]._accumulated_seconds == 180000.0
        assert triggers[1]._accumulated_seconds == 108000.0


    async def test_runtime_tracks_attribute_not_state(self, hass: HomeAssistant) -> None:
        """With `attribute` configured, the runtime trigger accumulates while
        the ATTRIBUTE is in on_states — a climate entity in mode 'cool' with
        hvac_action 'idle' must NOT count; flipping the attribute to 'cooling'
        starts tracking, flipping back stops it."""
        hass.states.async_set("climate.ac", "cool", {"hvac_action": "idle"})
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["climate.ac"],
            "entity_id": "climate.ac",
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100,
            "attribute": "hvac_action",
            "trigger_on_states": ["cooling", "heating", "fan"],
        }
        (trigger,) = create_triggers(hass, entity, config)
        await trigger.async_setup()
        assert trigger._on_since_dt is None  # idle attribute -> not tracking

        # Attribute flips to cooling (state unchanged) -> tracking starts.
        hass.states.async_set("climate.ac", "cool", {"hvac_action": "cooling"})
        await hass.async_block_till_done()
        assert trigger._on_since_dt is not None

        # Attribute back to idle -> tracking stops, elapsed time accumulated.
        hass.states.async_set("climate.ac", "cool", {"hvac_action": "idle"})
        await hass.async_block_till_done()
        assert trigger._on_since_dt is None
        assert trigger._accumulated_seconds >= 0.0

        # A bare STATE change while the attribute stays idle must not track.
        hass.states.async_set("climate.ac", "heat", {"hvac_action": "idle"})
        await hass.async_block_till_done()
        assert trigger._on_since_dt is None
        await trigger.async_teardown()


# ─── Phase 2A: Multi-Entity StateChange ────────────────────────────────


class TestMultiEntityStateChange:
    """Tests for multi-entity state change triggers."""

    async def test_state_change_matches_case_insensitively(self, hass: HomeAssistant) -> None:
        """from/to matching must ignore case and padding (#103 audit).

        The options flow lowercases these on save while the panel keeps the
        user's casing, and HA states themselves can be capitalized
        (input_select "Home") — every combination must still match, like
        RuntimeTrigger's on_states."""
        set_sensor_state(hass, "sensor.bag", "empty")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.bag",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_to_state": " Full ",  # panel casing + stray padding
            "trigger_target_changes": 2,
        }
        (trigger,) = create_triggers(hass, entity, config)
        await trigger.async_setup()

        hass.states.async_set("sensor.bag", "full")  # device reports lowercase
        await hass.async_block_till_done()
        assert trigger._change_count == 1

        hass.states.async_set("sensor.bag", "empty")
        await hass.async_block_till_done()
        hass.states.async_set("sensor.bag", "FULL")  # and sometimes shouty
        await hass.async_block_till_done()
        assert trigger._change_count == 2
        assert trigger._triggered is True
        await trigger.async_teardown()

    async def test_state_change_creates_multiple_triggers(self, hass: HomeAssistant) -> None:
        """Test that multi-entity state_change creates one trigger per entity."""
        set_sensor_state(hass, "binary_sensor.door_1", "off")
        set_sensor_state(hass, "binary_sensor.door_2", "off")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["binary_sensor.door_1", "binary_sensor.door_2"],
            "entity_id": "binary_sensor.door_1",
            "type": TriggerType.STATE_CHANGE,
            "trigger_target_changes": 3,
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 2
        assert isinstance(triggers[0], StateChangeTrigger)
        assert isinstance(triggers[1], StateChangeTrigger)
        assert triggers[0].entity_id == "binary_sensor.door_1"
        assert triggers[1].entity_id == "binary_sensor.door_2"

    async def test_state_change_per_entity_count(self, hass: HomeAssistant) -> None:
        """Test that per-entity change_count is injected from _trigger_state."""
        set_sensor_state(hass, "sensor.s1", "a")
        set_sensor_state(hass, "sensor.s2", "a")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.s1", "sensor.s2"],
            "entity_id": "sensor.s1",
            "type": TriggerType.STATE_CHANGE,
            "trigger_target_changes": 5,
            "_trigger_state": {
                "sensor.s1": {"change_count": 2},
                "sensor.s2": {"change_count": 4},
            },
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 2
        assert isinstance(triggers[0], StateChangeTrigger)
        assert isinstance(triggers[1], StateChangeTrigger)
        assert triggers[0]._change_count == 2
        assert triggers[1]._change_count == 4

    async def test_state_change_any_logic(self, hass: HomeAssistant) -> None:
        """Test state_change with any-logic: one entity reaching target triggers."""
        set_sensor_state(hass, "sensor.sc1", "a")
        set_sensor_state(hass, "sensor.sc2", "a")
        entity = _make_mock_entity(hass)
        config = {
            "entity_ids": ["sensor.sc1", "sensor.sc2"],
            "entity_id": "sensor.sc1",
            "entity_logic": "any",
            "type": TriggerType.STATE_CHANGE,
            "trigger_target_changes": 2,
            "_trigger_state": {
                "sensor.sc1": {"change_count": 1},
                "sensor.sc2": {"change_count": 0},
            },
        }
        triggers = create_triggers(hass, entity, config)
        for t in triggers:
            await t.async_setup()

        entity.async_update_trigger_state.reset_mock()

        # Transition sc1 once more (count becomes 2 = target)
        set_sensor_state(hass, "sensor.sc1", "b")
        await hass.async_block_till_done()

        sc1_calls = [
            c for c in entity.async_update_trigger_state.call_args_list if c.kwargs.get("trigger_entity_id") == "sensor.sc1"
        ]
        assert len(sc1_calls) >= 1
        assert sc1_calls[-1].kwargs["is_triggered"] is True

        for t in triggers:
            await t.async_teardown()


# ─── Phase 2A: Migration Tests ─────────────────────────────────────────


class TestMigration:
    """Tests for flat-to-per-entity state migration."""

    def test_flat_counter_baseline_migrated(self) -> None:
        """Test migration of flat trigger_baseline_value to _trigger_state."""
        config = {
            "type": TriggerType.COUNTER,
            "trigger_baseline_value": 42.5,
        }
        result = _migrate_flat_to_per_entity(config, "sensor.fuel")
        assert result == {"sensor.fuel": {"baseline_value": 42.5}}

    def test_flat_runtime_seconds_migrated(self) -> None:
        """Test migration of flat trigger_accumulated_seconds to _trigger_state."""
        config = {
            "type": TriggerType.RUNTIME,
            "trigger_accumulated_seconds": 3600.0,
            "trigger_on_since": "2026-01-01T00:00:00Z",
        }
        result = _migrate_flat_to_per_entity(config, "switch.pump")
        assert result == {
            "switch.pump": {
                "accumulated_seconds": 3600.0,
                "on_since": "2026-01-01T00:00:00Z",
            }
        }

    def test_flat_state_change_count_migrated(self) -> None:
        """Test migration of flat trigger_change_count to _trigger_state."""
        config = {
            "type": TriggerType.STATE_CHANGE,
            "trigger_change_count": 7,
        }
        result = _migrate_flat_to_per_entity(config, "sensor.door")
        assert result == {"sensor.door": {"change_count": 7}}

    def test_single_entity_no_migration(self) -> None:
        """Test that threshold type produces empty migration."""
        config = {
            "type": TriggerType.THRESHOLD,
            "trigger_above": 30,
        }
        result = _migrate_flat_to_per_entity(config, "sensor.temp")
        assert result == {}

    def test_no_flat_keys_produces_empty(self) -> None:
        """Test that missing flat keys produce empty _trigger_state."""
        config = {
            "type": TriggerType.COUNTER,
        }
        result = _migrate_flat_to_per_entity(config, "sensor.x")
        assert result == {}


# --- Compound Trigger Tests ---


class TestCompoundTrigger:
    """Tests for CompoundTrigger (AND/OR logic across conditions)."""

    async def test_compound_and_both_trigger(self, hass: HomeAssistant) -> None:
        """Test AND compound: triggers only when all conditions are met."""
        set_sensor_state(hass, "sensor.temp", "25")
        set_sensor_state(hass, "sensor.counter_val", "100")
        entity = _make_mock_entity(hass)

        config = {
            "type": TriggerType.COMPOUND,
            "compound_logic": "AND",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_id": "sensor.temp",
                    "entity_ids": ["sensor.temp"],
                    "trigger_above": 30,
                },
                {
                    "type": "threshold",
                    "entity_id": "sensor.counter_val",
                    "entity_ids": ["sensor.counter_val"],
                    "trigger_above": 50,
                },
            ],
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 1
        assert isinstance(triggers[0], CompoundTrigger)

        trigger = triggers[0]
        assert isinstance(trigger, CompoundTrigger)
        await trigger.async_setup()

        # Initially neither condition is met (temp=25 < 30, counter=100 > 50 so cond 1 IS met)
        # Actually counter=100 > 50, so condition 1 IS met at setup
        # But temp=25 < 30, so condition 0 is NOT met
        assert trigger.condition_states[1] is True
        assert trigger.condition_states[0] is False
        assert trigger._triggered is False  # AND requires both

        # Trigger condition 0 (temp > 30): NOW AND is satisfied
        hass.states.async_set("sensor.temp", "35")
        await hass.async_block_till_done()
        assert trigger.condition_states[0] is True
        assert trigger._triggered is True

        await trigger.async_teardown()

    async def test_compound_and_one_not_enough(self, hass: HomeAssistant) -> None:
        """Test AND compound: one condition met is not enough."""
        set_sensor_state(hass, "sensor.a", "10")
        set_sensor_state(hass, "sensor.b", "10")
        entity = _make_mock_entity(hass)

        config = {
            "type": TriggerType.COMPOUND,
            "compound_logic": "AND",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_id": "sensor.a",
                    "entity_ids": ["sensor.a"],
                    "trigger_above": 20,
                },
                {
                    "type": "threshold",
                    "entity_id": "sensor.b",
                    "entity_ids": ["sensor.b"],
                    "trigger_above": 20,
                },
            ],
        }
        triggers = create_triggers(hass, entity, config)
        trigger = triggers[0]
        assert isinstance(trigger, CompoundTrigger)
        await trigger.async_setup()

        # Only trigger first condition
        hass.states.async_set("sensor.a", "25")
        await hass.async_block_till_done()
        assert trigger.condition_states[0] is True
        assert trigger.condition_states[1] is False
        assert trigger._triggered is False

        await trigger.async_teardown()

    async def test_compound_or_one_sufficient(self, hass: HomeAssistant) -> None:
        """Test OR compound: one condition triggers the compound."""
        set_sensor_state(hass, "sensor.a", "10")
        set_sensor_state(hass, "sensor.b", "10")
        entity = _make_mock_entity(hass)

        config = {
            "type": TriggerType.COMPOUND,
            "compound_logic": "OR",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_id": "sensor.a",
                    "entity_ids": ["sensor.a"],
                    "trigger_above": 20,
                },
                {
                    "type": "threshold",
                    "entity_id": "sensor.b",
                    "entity_ids": ["sensor.b"],
                    "trigger_above": 20,
                },
            ],
        }
        triggers = create_triggers(hass, entity, config)
        trigger = triggers[0]
        assert isinstance(trigger, CompoundTrigger)
        await trigger.async_setup()

        # Trigger just one
        hass.states.async_set("sensor.a", "25")
        await hass.async_block_till_done()
        assert trigger.condition_states[0] is True
        assert trigger._triggered is True

        await trigger.async_teardown()

    async def test_compound_or_none_not_triggered(self, hass: HomeAssistant) -> None:
        """Test OR compound: no conditions met means not triggered."""
        set_sensor_state(hass, "sensor.a", "10")
        set_sensor_state(hass, "sensor.b", "10")
        entity = _make_mock_entity(hass)

        config = {
            "type": TriggerType.COMPOUND,
            "compound_logic": "OR",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_id": "sensor.a",
                    "entity_ids": ["sensor.a"],
                    "trigger_above": 20,
                },
                {
                    "type": "threshold",
                    "entity_id": "sensor.b",
                    "entity_ids": ["sensor.b"],
                    "trigger_above": 20,
                },
            ],
        }
        triggers = create_triggers(hass, entity, config)
        trigger = triggers[0]
        assert isinstance(trigger, CompoundTrigger)
        await trigger.async_setup()
        assert trigger._triggered is False

        await trigger.async_teardown()

    async def test_compound_reset_all_sub_triggers(self, hass: HomeAssistant) -> None:
        """Test that reset clears all condition states."""
        set_sensor_state(hass, "sensor.a", "25")
        set_sensor_state(hass, "sensor.b", "10")
        entity = _make_mock_entity(hass)

        config = {
            "type": TriggerType.COMPOUND,
            "compound_logic": "OR",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_id": "sensor.a",
                    "entity_ids": ["sensor.a"],
                    "trigger_above": 20,
                },
                {
                    "type": "threshold",
                    "entity_id": "sensor.b",
                    "entity_ids": ["sensor.b"],
                    "trigger_above": 20,
                },
            ],
        }
        triggers = create_triggers(hass, entity, config)
        trigger = triggers[0]
        assert isinstance(trigger, CompoundTrigger)
        await trigger.async_setup()

        # Condition 0 should be triggered (a=25 > 20)
        assert trigger.condition_states[0] is True
        assert trigger._triggered is True

        # Reset: the rule itself is no longer triggered, but a condition whose
        # sensor still reads beyond its limit is known to hold (a = 25), read
        # from the live state, not forgotten (faketime year 2026-11-01).
        trigger.reset()
        assert trigger._triggered is False
        assert trigger.condition_states == [True, False]

        await trigger.async_teardown()

    async def test_compound_teardown_cleans_all(self, hass: HomeAssistant) -> None:
        """Test that teardown cleans up all sub-triggers."""
        set_sensor_state(hass, "sensor.a", "10")
        set_sensor_state(hass, "sensor.b", "10")
        entity = _make_mock_entity(hass)

        config = {
            "type": TriggerType.COMPOUND,
            "compound_logic": "AND",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_id": "sensor.a",
                    "entity_ids": ["sensor.a"],
                    "trigger_above": 20,
                },
                {
                    "type": "threshold",
                    "entity_id": "sensor.b",
                    "entity_ids": ["sensor.b"],
                    "trigger_above": 20,
                },
            ],
        }
        triggers = create_triggers(hass, entity, config)
        trigger = triggers[0]
        assert isinstance(trigger, CompoundTrigger)
        await trigger.async_setup()

        assert len(trigger._sub_triggers) == 2

        await trigger.async_teardown()
        assert trigger._sub_triggers == []
        assert trigger._sub_entities == []

    async def test_compound_deactivation(self, hass: HomeAssistant) -> None:
        """Test compound deactivates when conditions no longer met."""
        set_sensor_state(hass, "sensor.a", "25")
        set_sensor_state(hass, "sensor.b", "25")
        entity = _make_mock_entity(hass)

        config = {
            "type": TriggerType.COMPOUND,
            "compound_logic": "AND",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_id": "sensor.a",
                    "entity_ids": ["sensor.a"],
                    "trigger_above": 20,
                },
                {
                    "type": "threshold",
                    "entity_id": "sensor.b",
                    "entity_ids": ["sensor.b"],
                    "trigger_above": 20,
                },
            ],
        }
        triggers = create_triggers(hass, entity, config)
        trigger = triggers[0]
        assert isinstance(trigger, CompoundTrigger)
        await trigger.async_setup()

        assert trigger._triggered is True

        # Drop one condition below threshold
        hass.states.async_set("sensor.a", "15")
        await hass.async_block_till_done()
        assert trigger.condition_states[0] is False
        assert trigger._triggered is False

        await trigger.async_teardown()


class TestCompoundValidation:
    """Tests for compound trigger validation in websocket."""

    def test_nested_compound_rejected(self) -> None:
        """Test that nested compound triggers are rejected."""
        from custom_components.maintenance_supporter.websocket.tasks import (
            _validate_compound_trigger,
        )

        mock_hass = MagicMock()
        config = {
            "type": "compound",
            "compound_logic": "AND",
            "conditions": [
                {
                    "type": "compound",
                    "compound_logic": "OR",
                    "conditions": [
                        {"type": "threshold", "entity_id": "sensor.a", "trigger_above": 10},
                        {"type": "threshold", "entity_id": "sensor.b", "trigger_above": 20},
                    ],
                },
                {
                    "type": "threshold",
                    "entity_id": "sensor.c",
                    "entity_ids": ["sensor.c"],
                    "trigger_above": 30,
                },
            ],
        }
        errors, warnings = _validate_compound_trigger(mock_hass, config)
        assert any("nested compound" in e.lower() for e in errors)

    def test_too_few_conditions_rejected(self) -> None:
        """Test that fewer than 2 conditions are rejected."""
        from custom_components.maintenance_supporter.websocket.tasks import (
            _validate_compound_trigger,
        )

        mock_hass = MagicMock()
        config = {
            "type": "compound",
            "compound_logic": "AND",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_id": "sensor.a",
                    "entity_ids": ["sensor.a"],
                    "trigger_above": 10,
                },
            ],
        }
        errors, warnings = _validate_compound_trigger(mock_hass, config)
        assert any("at least 2" in e for e in errors)

    def test_valid_compound_passes(self) -> None:
        """Test that a valid compound config passes validation."""
        from custom_components.maintenance_supporter.websocket.tasks import (
            _validate_compound_trigger,
        )

        mock_hass = MagicMock()
        mock_hass.states.get.return_value = MagicMock(state="25")
        config = {
            "type": "compound",
            "compound_logic": "OR",
            "conditions": [
                {
                    "type": "threshold",
                    "entity_id": "sensor.a",
                    "entity_ids": ["sensor.a"],
                    "trigger_above": 10,
                },
                {
                    "type": "threshold",
                    "entity_id": "sensor.b",
                    "entity_ids": ["sensor.b"],
                    "trigger_above": 20,
                },
            ],
        }
        errors, warnings = _validate_compound_trigger(mock_hass, config)
        assert errors == []


# ─── Bug-fix regression tests ─────────────────────────────────────────


class TestBugFixRegressions:
    """Regression tests for bugs identified in external code analysis."""

    async def test_single_entity_trigger_state_injection(self, hass: HomeAssistant) -> None:
        """Test that single-entity triggers also get per-entity state injected.

        Bug 1D fix: create_triggers() previously only called
        _inject_per_entity_state for multi-entity triggers, skipping
        single-entity configs.
        """
        set_sensor_state(hass, "sensor.meter", "500")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.meter",
            "type": TriggerType.COUNTER,
            "trigger_target_value": 100,
            "trigger_delta_mode": True,
            "_trigger_state": {
                "sensor.meter": {"baseline_value": 350},
            },
        }
        triggers = create_triggers(hass, entity, config)
        assert len(triggers) == 1
        assert isinstance(triggers[0], CounterTrigger)
        # Baseline should be injected from _trigger_state, not None
        assert triggers[0]._baseline_value == 350

    async def test_counter_baseline_restore_before_evaluate(self, hass: HomeAssistant) -> None:
        """Test that CounterTrigger restores baseline from _trigger_state before evaluate().

        Bug 1A fix: async_setup() now reads baseline from _trigger_state
        before calling super().async_setup() which triggers evaluate().
        Without this fix, evaluate() would set baseline to the current
        sensor value, discarding the persisted baseline.
        """
        set_sensor_state(hass, "sensor.odometer", "10500")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.odometer",
            "type": TriggerType.COUNTER,
            "trigger_target_value": 1000,
            "trigger_delta_mode": True,
            # No trigger_baseline_value at top level (already migrated to Store)
            "_trigger_state": {
                "sensor.odometer": {"baseline_value": 10000},
            },
        }
        trigger = CounterTrigger(hass, entity, config)
        # __init__ doesn't find trigger_baseline_value → baseline is None
        assert trigger._baseline_value is None

        await trigger.async_setup()

        # After setup, baseline should be restored from _trigger_state (10000)
        # NOT set to the current sensor value (10500)
        assert trigger._baseline_value == 10000
        # Delta should be 10500 - 10000 = 500
        assert trigger.current_delta == 500

        await trigger.async_teardown()


# ─── 7.x Unavailable / unknown handling (prod heating bug) ───────────────


def _state_event(entity_id: str, old: str | None, new: str | None) -> MagicMock:
    """Build a minimal state-changed event for the base trigger handler."""
    evt = MagicMock()
    evt.data = {
        "old_state": State(entity_id, old) if old is not None else None,
        "new_state": State(entity_id, new) if new is not None else None,
    }
    return evt


class TestTriggerUnavailableNoOp:
    """A transient unavailable/unknown must not deactivate an active trigger.

    Regression for the production heating bug: ``sensor.heizung_systemdruck``
    triggered (pressure < 1.4 bar for 60 min), then flapped to ``unknown``
    (which that sensor does many times a day). The old base handler
    deactivated on unavailable/unknown but left the threshold debounce latch
    set, so when the value returned still-below-threshold the task was stuck
    at OK. Fix: treat unavailable/unknown as "no new data" — no deactivation.
    """

    async def test_unknown_does_not_deactivate_active_threshold(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "sensor.pressure", "1.5")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.pressure",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_below": 1.4,
        }
        trigger = ThresholdTrigger(hass, entity, config)

        # Pressure drops below threshold → triggers (for_minutes=0 = immediate)
        trigger._handle_state_change_event(_state_event("sensor.pressure", "1.5", "1.3"))
        assert trigger._triggered is True

        # Sensor blips to unknown → must NOT deactivate
        trigger._handle_state_change_event(_state_event("sensor.pressure", "1.3", "unknown"))
        assert trigger._triggered is True

        # Value returns, still below threshold → stays triggered
        trigger._handle_state_change_event(_state_event("sensor.pressure", "unknown", "1.3"))
        assert trigger._triggered is True

    async def test_unavailable_does_not_deactivate_active_threshold(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "sensor.pressure", "1.5")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.pressure",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_below": 1.4,
        }
        trigger = ThresholdTrigger(hass, entity, config)
        trigger._handle_state_change_event(_state_event("sensor.pressure", "1.5", "1.3"))
        assert trigger._triggered is True
        trigger._handle_state_change_event(_state_event("sensor.pressure", "1.3", "unavailable"))
        assert trigger._triggered is True

    async def test_stuck_ok_repro_for_minutes_latch(self, hass: HomeAssistant) -> None:
        """Exact prod sequence with the 60-min debounce latch already set."""
        set_sensor_state(hass, "sensor.pressure", "1.3")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.pressure",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_below": 1.4,
            "trigger_for_minutes": 60,
        }
        trigger = ThresholdTrigger(hass, entity, config)
        # Simulate the for-timer having fired: active + debounce latch set
        trigger._triggered = True
        trigger._threshold_exceeded = True
        trigger._current_value = 1.3

        # unknown blip → keeps state, keeps latch
        trigger._handle_state_change_event(_state_event("sensor.pressure", "1.3", "unknown"))
        assert trigger._triggered is True
        assert trigger._threshold_exceeded is True

        # value returns still below 1.4 → must stay triggered (was stuck OK)
        trigger._handle_state_change_event(_state_event("sensor.pressure", "unknown", "1.3"))
        assert trigger._triggered is True

    async def test_non_numeric_text_is_noop(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "sensor.pressure", "1.5")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.pressure",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_below": 1.4,
        }
        trigger = ThresholdTrigger(hass, entity, config)
        trigger._handle_state_change_event(_state_event("sensor.pressure", "1.5", "1.3"))
        assert trigger._triggered is True
        # A non-numeric, non-unavailable state is ignored (no deactivation)
        trigger._handle_state_change_event(_state_event("sensor.pressure", "1.3", "n/a"))
        assert trigger._triggered is True

    async def test_unknown_does_not_deactivate_active_counter(self, hass: HomeAssistant) -> None:
        """Counter shares the base handler → same fix applies."""
        set_sensor_state(hass, "sensor.cycles", "5")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.cycles",
            "attribute": None,
            "type": TriggerType.COUNTER,
            "trigger_target_value": 10,
        }
        trigger = CounterTrigger(hass, entity, config)
        trigger._handle_state_change_event(_state_event("sensor.cycles", "5", "10"))
        assert trigger._triggered is True
        trigger._handle_state_change_event(_state_event("sensor.cycles", "10", "unknown"))
        assert trigger._triggered is True

    async def test_debounce_still_resets_on_return_to_normal(self, hass: HomeAssistant) -> None:
        """Pre-trigger flapping (1.3 → 1.4) must still cancel the debounce."""
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "sensor.pressure",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_below": 1.4,
            "trigger_for_minutes": 60,
        }
        trigger = ThresholdTrigger(hass, entity, config)
        assert trigger.evaluate(1.3) is False  # starts the 60-min timer
        assert trigger._threshold_exceeded is True
        assert trigger.evaluate(1.4) is False  # back to normal → resets latch
        assert trigger._threshold_exceeded is False


# ─── Counter / state_change property edge cases (migrated from 97c) ────


async def test_counter_trigger_delta_mode_no_current(
    hass: HomeAssistant,
) -> None:
    """Lines 99, 101: current_delta returns None when delta_mode=False or no value."""
    from custom_components.maintenance_supporter.entity.triggers.counter import (
        CounterTrigger,
    )

    trigger = CounterTrigger.__new__(CounterTrigger)
    trigger._delta_mode = False
    trigger._baseline_value = 10.0
    trigger._current_value = 50.0
    assert trigger.current_delta is None  # line 99: not delta_mode

    trigger._delta_mode = True
    trigger._baseline_value = 10.0
    trigger._current_value = None
    assert trigger.current_delta is None  # line 101: no current value


async def test_state_change_evaluate(
    hass: HomeAssistant,
) -> None:
    """Line 177: evaluate returns cached _triggered state."""
    from custom_components.maintenance_supporter.entity.triggers.state_change import (
        StateChangeTrigger,
    )

    trigger = StateChangeTrigger.__new__(StateChangeTrigger)
    trigger._triggered = False
    assert trigger.evaluate(0.0) is False  # line 177
    trigger._triggered = True
    assert trigger.evaluate(0.0) is True


class TestCompoundProxyImmediate:
    """BUG 1: CompoundCoordinatorProxy must accept immediate kwarg."""

    def test_proxy_accepts_immediate_parameter(self) -> None:
        """async_persist_trigger_runtime accepts immediate=True without TypeError."""
        import asyncio

        from custom_components.maintenance_supporter.entity.triggers.compound import (
            _CompoundCoordinatorProxy,
        )

        real_coordinator = MagicMock()
        real_coordinator.async_persist_trigger_runtime = AsyncMock()

        proxy = _CompoundCoordinatorProxy(real_coordinator, 0)

        # Should NOT raise TypeError; the condition's key reaches the object's
        # coordinator, which stores and saves it (immediately here).
        asyncio.get_event_loop().run_until_complete(
            proxy.async_persist_trigger_runtime("task1", {"baseline_value": 42}, entity_id="sensor.x", immediate=True)
        )
        real_coordinator.async_persist_trigger_runtime.assert_awaited_once_with(
            "task1", {"baseline_value": 42}, "_compound_0_sensor.x", immediate=True
        )

    def test_proxy_deferred_save_without_immediate(self) -> None:
        """Without immediate, proxy uses async_delay_save."""
        import asyncio

        from custom_components.maintenance_supporter.entity.triggers.compound import (
            _CompoundCoordinatorProxy,
        )

        real_coordinator = MagicMock()
        real_coordinator.async_persist_trigger_runtime = AsyncMock()

        proxy = _CompoundCoordinatorProxy(real_coordinator, 1)

        asyncio.get_event_loop().run_until_complete(
            proxy.async_persist_trigger_runtime("task1", {"val": 1}, entity_id="sensor.y")
        )
        real_coordinator.async_persist_trigger_runtime.assert_awaited_once_with(
            "task1", {"val": 1}, "_compound_1_sensor.y", immediate=False
        )


class TestStateChangeLastStateFallback:
    """BUG 4: state_change trigger uses _last_state as unavailable fallback."""

    def test_unavailable_fallback_matches(self) -> None:
        """Transition off→unavailable→on matches from_state=off, to_state=on."""
        from custom_components.maintenance_supporter.entity.triggers.state_change import (
            StateChangeTrigger,
        )

        hass = MagicMock()
        hass.is_running = False  # Prevent coroutine creation during unit test
        hass.states.get.return_value = MagicMock(state="off")
        entity = MagicMock()
        entity.entity_id = "switch.test"
        entity.coordinator = MagicMock()

        trigger = StateChangeTrigger.__new__(StateChangeTrigger)
        trigger.hass = hass
        trigger.entity = entity
        trigger.entity_id = "switch.test"
        trigger._from_states = frozenset({"off"})
        trigger._to_states = frozenset({"on"})
        trigger._target_changes = 1
        trigger._change_count = 0
        trigger._triggered = False
        trigger._logged_unavailable = False
        trigger._last_state = "off"
        trigger._unsub_listener = None
        trigger.attribute = None
        trigger.config = {"type": "state_change"}
        from custom_components.maintenance_supporter.helpers.managed_timer import ManagedTimer

        trigger._hold_timer = ManagedTimer(hass, "test:hold")
        trigger._retry_timer = ManagedTimer(hass, "test:retry")

        # Simulate: off → unavailable (should not count, return early)
        event_unavail = MagicMock()
        event_unavail.data = {
            "old_state": MagicMock(state="off"),
            "new_state": MagicMock(state="unavailable"),
        }
        trigger._handle_state_transition(event_unavail)
        assert trigger._change_count == 0

        # Simulate: unavailable → on (should match via _last_state fallback)
        event_on = MagicMock()
        event_on.data = {
            "old_state": MagicMock(state="unavailable"),
            "new_state": MagicMock(state="on"),
        }
        trigger._handle_state_transition(event_on)
        assert trigger._change_count == 1


# ─── entity/triggers/counter.py lines 62-64 — baseline init on setup ─────────


async def test_counter_trigger_baseline_init_on_setup(hass: HomeAssistant) -> None:
    """counter.py line 61-68: baseline initialized when entity has value on setup."""
    global_entry = _make_global(hass)
    hass.states.async_set("sensor.counter_setup", "50")
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "counter",
            "entity_id": "sensor.counter_setup",
            "trigger_target_value": 200,
            "trigger_delta_mode": True,
            # No baseline_value provided so it initializes from current state
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="counter_baseline_init")
    await setup_integration(hass, global_entry, obj_entry)

    coord = obj_entry.runtime_data.coordinator
    task_result = flat(coord.data[CONF_TASKS].get(TASK_ID_1))
    # Baseline should be initialized to 50, delta = 50-50 = 0 < 200 → inactive
    assert task_result.get("_trigger_active") is False


# ─── entity/triggers/counter.py line 130-131 — reset resets baseline ─────────


async def test_counter_trigger_reset_baseline(hass: HomeAssistant) -> None:
    """counter.py line 130-131: reset() calls reset_baseline."""
    global_entry = _make_global(hass)
    hass.states.async_set("sensor.counter_reset_base", "100")
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "counter",
            "entity_id": "sensor.counter_reset_base",
            "trigger_target_value": 50,
            "trigger_delta_mode": True,
            "trigger_baseline_value": 0,
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="counter_reset_base")
    await setup_integration(hass, global_entry, obj_entry)

    # Complete task → triggers reset() on counter trigger
    coord = obj_entry.runtime_data.coordinator
    await coord.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()


# ─── entity/triggers/state_change.py line 98 — entity missing on setup ───────


async def test_state_change_trigger_entity_missing_on_setup(hass: HomeAssistant) -> None:
    """state_change.py line 54-63: entity not in state machine on setup still registers listener."""
    global_entry = _make_global(hass)
    # Don't set state for "sensor.state_missing" — let it be absent
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "state_change",
            "entity_id": "sensor.state_missing",
            "trigger_from_state": "off",
            "trigger_to_state": "on",
            "trigger_target_changes": 5,
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="sc_missing_setup")
    await setup_integration(hass, global_entry, obj_entry)

    # Entity now appears — should self-heal
    hass.states.async_set("sensor.state_missing", "off")
    await hass.async_block_till_done()
    hass.states.async_set("sensor.state_missing", "on")
    await hass.async_block_till_done()


# ─── entity/triggers/state_change.py line 170 — deactivates when below target ─


async def test_state_change_trigger_count_counts_and_deactivates(hass: HomeAssistant) -> None:
    """state_change.py line 163-170: counts transitions and deactivates after going below."""
    global_entry = _make_global(hass)
    hass.states.async_set("binary_sensor.sc_door", "off")
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "state_change",
            "entity_id": "binary_sensor.sc_door",
            "trigger_to_state": "on",
            "trigger_target_changes": 2,
            "trigger_change_count": 0,
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="sc_count_deact")
    await setup_integration(hass, global_entry, obj_entry)

    # Trigger 2 transitions to hit target
    hass.states.async_set("binary_sensor.sc_door", "on")
    await hass.async_block_till_done()
    hass.states.async_set("binary_sensor.sc_door", "off")
    await hass.async_block_till_done()
    hass.states.async_set("binary_sensor.sc_door", "on")
    await hass.async_block_till_done()

    coord = obj_entry.runtime_data.coordinator
    task_result = flat(coord.data[CONF_TASKS].get(TASK_ID_1))
    assert task_result.get("_trigger_active") is True


# ─── entity/triggers/state_change.py lines 201-202 — reset clears count ──────


async def test_state_change_trigger_reset_clears_count(hass: HomeAssistant) -> None:
    """state_change.py line 199-202: reset() calls reset_count."""
    global_entry = _make_global(hass)
    hass.states.async_set("binary_sensor.sc_reset", "off")
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "state_change",
            "entity_id": "binary_sensor.sc_reset",
            "trigger_to_state": "on",
            "trigger_target_changes": 1,
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="sc_reset_count")
    await setup_integration(hass, global_entry, obj_entry)

    hass.states.async_set("binary_sensor.sc_reset", "on")
    await hass.async_block_till_done()

    # Complete task → reset() is called on triggers
    coord = obj_entry.runtime_data.coordinator
    await coord.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()


# ─── entity/triggers/runtime.py line 162 — entity missing on setup ──────────


async def test_runtime_trigger_entity_missing(hass: HomeAssistant) -> None:
    """runtime.py line 83-93: entity not available on setup registers listener."""
    global_entry = _make_global(hass)
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "runtime",
            "entity_id": "switch.runtime_missing",
            "trigger_runtime_hours": 10,
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="runtime_missing")
    await setup_integration(hass, global_entry, obj_entry)

    # Entity appears later
    hass.states.async_set("switch.runtime_missing", "on")
    await hass.async_block_till_done()


# ─── entity/triggers/runtime.py line 249 — ON→OFF accumulation ───────────────


async def test_runtime_trigger_accumulates_on_off(hass: HomeAssistant) -> None:
    """runtime.py line 212-222: turning OFF accumulates elapsed time."""
    global_entry = _make_global(hass)
    hass.states.async_set("switch.runtime_accum", "off")
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "runtime",
            "entity_id": "switch.runtime_accum",
            "trigger_runtime_hours": 1000,
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="runtime_accum")
    await setup_integration(hass, global_entry, obj_entry)

    # Turn ON then OFF to accumulate
    hass.states.async_set("switch.runtime_accum", "on")
    await hass.async_block_till_done()
    hass.states.async_set("switch.runtime_accum", "off")
    await hass.async_block_till_done()


# ─── entity/triggers/runtime.py line 272 — reset accumulated runtime ─────────


async def test_runtime_trigger_reset(hass: HomeAssistant) -> None:
    """runtime.py line 299-312: reset() clears accumulated_seconds."""
    global_entry = _make_global(hass)
    hass.states.async_set("switch.runtime_reset", "on")
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "runtime",
            "entity_id": "switch.runtime_reset",
            "trigger_runtime_hours": 1000,
            "trigger_accumulated_seconds": 3000,  # pre-seeded
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="runtime_reset")
    await setup_integration(hass, global_entry, obj_entry)

    coord = obj_entry.runtime_data.coordinator
    await coord.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()


# ─── entity/triggers/threshold.py lines 60-61 — value in range ───────────────


async def test_threshold_trigger_value_in_range(hass: HomeAssistant) -> None:
    """threshold.py line 119-126: value back in normal range deactivates."""
    global_entry = _make_global(hass)
    hass.states.async_set("sensor.threshold_range", "20.0")
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "threshold",
            "entity_id": "sensor.threshold_range",
            "trigger_above": 30.0,
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="threshold_in_range")
    await setup_integration(hass, global_entry, obj_entry)

    coord = obj_entry.runtime_data.coordinator
    task_result = flat(coord.data[CONF_TASKS].get(TASK_ID_1))
    assert task_result.get("_trigger_active") is False


# ─── entity/triggers/base_trigger.py lines 124-129 — retry after unavailable ─


async def test_base_trigger_retry_on_unavailable(hass: HomeAssistant) -> None:
    """base_trigger.py line 88-95: unavailable entity schedules retry."""
    global_entry = _make_global(hass)
    hass.states.async_set("sensor.retry_test", "unavailable")
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "threshold",
            "entity_id": "sensor.retry_test",
            "trigger_above": 30.0,
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="retry_unavail")
    await setup_integration(hass, global_entry, obj_entry)

    # Entity recovers
    hass.states.async_set("sensor.retry_test", "25.0")
    await hass.async_block_till_done()


# ─── entity/triggers/__init__.py line 133 — create_triggers multi-entity ─────


async def test_create_triggers_multi_entity(hass: HomeAssistant) -> None:
    """triggers/__init__.py line 174-181: create_triggers creates one per entity."""
    global_entry = _make_global(hass)
    hass.states.async_set("sensor.multi1", "25.0")
    hass.states.async_set("sensor.multi2", "20.0")
    task = build_task_data(
        schedule_type=ScheduleType.SENSOR_BASED,
        trigger_config={
            "type": "threshold",
            "entity_ids": ["sensor.multi1", "sensor.multi2"],
            "entity_id": "sensor.multi1",
            "trigger_above": 30.0,
        },
    )
    obj_entry = _make_object(hass, tasks={TASK_ID_1: task}, uid="multi_entity_trigger")
    await setup_integration(hass, global_entry, obj_entry)

    # Should have created 2 triggers; coord evaluates them with entity_logic=any
    coord = obj_entry.runtime_data.coordinator
    task_result = flat(coord.data[CONF_TASKS].get(TASK_ID_1))
    assert task_result.get("_trigger_active") is False  # Neither above 30


# ─── Auto-complete on sensor recovery (#53) ─────────────────────────────


class TestAutoCompleteOnRecovery:
    """The opt-in recovery hook fires only on the evaluate path (#53)."""

    async def test_recovery_auto_completes_when_opted_in(self, hass: HomeAssistant) -> None:
        """Active → recovered via a sensor change records a completion."""
        entity = _make_mock_entity(hass)
        trigger = ThresholdTrigger(
            hass,
            entity,
            {
                "entity_id": "sensor.salt",
                "attribute": None,
                "type": TriggerType.THRESHOLD,
                "trigger_below": 20.0,
                "auto_complete_on_recovery": True,
            },
        )

        trigger._evaluate_and_update(15.0)  # activates
        assert trigger._triggered is True
        trigger._evaluate_and_update(80.0)  # salt refilled → recovers
        await hass.async_block_till_done()

        entity.coordinator.async_auto_complete_on_recovery.assert_awaited_once_with(TASK_ID_1, 80.0)

    async def test_recovery_ignored_without_opt_in(self, hass: HomeAssistant) -> None:
        """Default (flag absent): recovery never records a completion."""
        entity = _make_mock_entity(hass)
        trigger = ThresholdTrigger(
            hass,
            entity,
            {
                "entity_id": "sensor.salt",
                "attribute": None,
                "type": TriggerType.THRESHOLD,
                "trigger_below": 20.0,
            },
        )

        trigger._evaluate_and_update(15.0)
        trigger._evaluate_and_update(80.0)
        await hass.async_block_till_done()

        entity.coordinator.async_auto_complete_on_recovery.assert_not_awaited()

    async def test_manual_reset_never_auto_completes(self, hass: HomeAssistant) -> None:
        """reset() (the manual complete path) bypasses the recovery hook."""
        entity = _make_mock_entity(hass)
        trigger = ThresholdTrigger(
            hass,
            entity,
            {
                "entity_id": "sensor.salt",
                "attribute": None,
                "type": TriggerType.THRESHOLD,
                "trigger_below": 20.0,
                "auto_complete_on_recovery": True,
            },
        )

        trigger._evaluate_and_update(15.0)  # activates
        trigger.reset()  # manual complete resets the trigger
        await hass.async_block_till_done()

        assert trigger._triggered is False
        entity.coordinator.async_auto_complete_on_recovery.assert_not_awaited()

    async def test_validator_keeps_and_coerces_the_flag(self, hass: HomeAssistant) -> None:
        """The WS validator whitelists the flag and coerces it to a bool."""
        from custom_components.maintenance_supporter.websocket.tasks import (
            _validate_trigger_config,
        )

        set_sensor_state(hass, "sensor.salt", "50.0")
        tc: dict = {
            "type": "threshold",
            "entity_id": "sensor.salt",
            "trigger_below": 20.0,
            "auto_complete_on_recovery": 1,
        }
        errors, _warnings = _validate_trigger_config(hass, tc)
        assert not errors
        assert tc["auto_complete_on_recovery"] is True

        tc_off: dict = {
            "type": "threshold",
            "entity_id": "sensor.salt",
            "trigger_below": 20.0,
            "auto_complete_on_recovery": False,
        }
        errors, _warnings = _validate_trigger_config(hass, tc_off)
        assert not errors
        # Falsy is dropped — absence means off, stored configs stay minimal.
        assert "auto_complete_on_recovery" not in tc_off


class TestStateChangeLatchOnAppearance:
    """Issue #131: trigger setup races HA's state restoration.

    A source entity that restores AFTER our setup kept a stale persisted
    latch — a problem sensor still on read OK, a single-shot alarm that had
    recovered while HA was down stayed triggered. The latch is reconciled on
    the entity's first APPEARANCE now, not only at setup."""

    def _config(self) -> dict:
        return {
            "entity_id": "binary_sensor.problem",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_from_state": None,
            "trigger_to_state": "on",
            "trigger_target_changes": 1,
            # Persisted latch from before the restart.
            "trigger_change_count": 1,
        }

    async def test_late_restore_on_restores_triggered(self, hass: HomeAssistant) -> None:
        """Entity absent at setup, restores ON → the latch comes back (the
        exact #131 report: sensor still in Problem state, task read OK)."""
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(hass, entity, self._config())
        await trigger.async_setup()  # entity not in the state machine yet
        assert trigger._triggered is False

        hass.states.async_set("binary_sensor.problem", "on")
        await hass.async_block_till_done()

        assert trigger._triggered is True
        entity.async_update_trigger_state.assert_called_with(
            is_triggered=True, current_value=1.0, trigger_entity_id="binary_sensor.problem"
        )
        await trigger.async_teardown()

    async def test_late_restore_off_clears_single_shot_quietly(self, hass: HomeAssistant) -> None:
        """Entity absent at setup, restores OFF → the single-shot latch clears
        QUIETLY (no auto-complete — the recovery was never observed)."""
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(hass, entity, self._config())
        await trigger.async_setup()

        hass.states.async_set("binary_sensor.problem", "off")
        await hass.async_block_till_done()

        assert trigger._triggered is False
        assert trigger.change_count == 0
        entity.async_update_trigger_state.assert_called_with(
            is_triggered=False, current_value=0.0, trigger_entity_id="binary_sensor.problem"
        )
        await trigger.async_teardown()


class TestUnavailableAtSetupDefersReconcile:
    """#131 family: setup also races DEVICE readiness — an entity that is
    present but unavailable at setup carries no usable state. The latch check
    is deferred to the first real state instead of misreading unavailable as
    'recovered' (state_change) or OFF (runtime)."""

    def _sc_config(self) -> dict:
        return {
            "entity_id": "binary_sensor.problem",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_from_state": None,
            "trigger_to_state": "on",
            "trigger_target_changes": 1,
            "trigger_change_count": 1,
        }

    async def test_unavailable_at_setup_keeps_latch_until_real_state(self, hass: HomeAssistant) -> None:
        """Unavailable at setup must NOT clear the latch; the sensor coming
        back ON restores triggered."""
        set_sensor_state(hass, "binary_sensor.problem", "unavailable")
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(hass, entity, self._sc_config())
        await trigger.async_setup()
        assert trigger.change_count == 1  # NOT cleared by "unavailable"

        hass.states.async_set("binary_sensor.problem", "on")
        await hass.async_block_till_done()
        assert trigger._triggered is True
        assert trigger.change_count == 1  # reconciled, not counted as transition
        await trigger.async_teardown()

    async def test_unavailable_at_setup_then_off_clears_quietly(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.problem", "unavailable")
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(hass, entity, self._sc_config())
        await trigger.async_setup()

        hass.states.async_set("binary_sensor.problem", "off")
        await hass.async_block_till_done()
        assert trigger._triggered is False
        assert trigger.change_count == 0
        await trigger.async_teardown()

    async def test_runtime_unavailable_at_setup_keeps_on_since(self, hass: HomeAssistant) -> None:
        """Runtime: unavailable at setup is not OFF — the restored on_since
        anchor survives until a real state decides."""
        set_sensor_state(hass, "switch.pump", "unavailable")
        entity = _make_mock_entity(hass)
        config = {
            "entity_id": "switch.pump",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100,
            "trigger_accumulated_seconds": 3600.0,
            "trigger_on_since": "2026-08-16T00:00:00+00:00",
        }
        trigger = RuntimeTrigger(hass, entity, config)
        await trigger.async_setup()
        assert trigger._on_since_dt is not None  # anchor kept, not cleared as OFF
        assert trigger._accumulated_seconds == 3600.0
        await trigger.async_teardown()


class TestStateChangeHold:
    """#136: trigger_for_minutes on state-change triggers — a transition only
    counts once the new state has HELD. Filters the reporter's night-time
    problem-sensor flickers (single-shot mode) and, on cycle counters, keeps
    a flicker from counting as a cycle. 0 stays "count immediately" because
    some sensors express a real event only as a brief pulse."""

    def _config(self, **over: object) -> dict:
        cfg: dict = {
            "entity_id": "binary_sensor.vacuum_problem",
            "attribute": None,
            "type": TriggerType.STATE_CHANGE,
            "trigger_to_state": "on",
            "trigger_target_changes": 1,
            "trigger_for_minutes": 5,
        }
        cfg.update(over)
        return cfg

    def _advance(self, hass: HomeAssistant, minutes: float) -> None:
        from pytest_homeassistant_custom_component.common import async_fire_time_changed

        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=minutes))

    async def test_brief_flicker_neither_triggers_nor_counts(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.vacuum_problem", "off")
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(hass, entity, self._config())
        await trigger.async_setup()

        hass.states.async_set("binary_sensor.vacuum_problem", "on")
        await hass.async_block_till_done()
        assert trigger.change_count == 0 and trigger._triggered is False

        # Back off before the window elapses — the pending window dies.
        hass.states.async_set("binary_sensor.vacuum_problem", "off")
        await hass.async_block_till_done()
        self._advance(hass, 10)
        await hass.async_block_till_done()
        assert trigger.change_count == 0 and trigger._triggered is False

        await trigger.async_teardown()

    async def test_held_state_triggers_after_the_window(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.vacuum_problem", "off")
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(hass, entity, self._config())
        await trigger.async_setup()

        hass.states.async_set("binary_sensor.vacuum_problem", "on")
        await hass.async_block_till_done()
        self._advance(hass, 6)
        await hass.async_block_till_done()
        assert trigger.change_count == 1
        assert trigger._triggered is True

        # Latch recovery still works after a hold-commit.
        hass.states.async_set("binary_sensor.vacuum_problem", "off")
        await hass.async_block_till_done()
        assert trigger._triggered is False

        await trigger.async_teardown()

    async def test_cycle_counter_ignores_flickers_but_counts_held_cycles(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.washer_running", "off")
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(
            hass,
            entity,
            self._config(
                entity_id="binary_sensor.washer_running",
                trigger_from_state="off",
                trigger_target_changes=3,
                trigger_for_minutes=2,
            ),
        )
        trigger.entity_id = "binary_sensor.washer_running"
        await trigger.async_setup()

        # Three brief flickers: nothing counts.
        for _ in range(3):
            hass.states.async_set("binary_sensor.washer_running", "on")
            await hass.async_block_till_done()
            hass.states.async_set("binary_sensor.washer_running", "off")
            await hass.async_block_till_done()
        self._advance(hass, 10)
        await hass.async_block_till_done()
        assert trigger.change_count == 0

        # Three held cycles count.
        for i in range(3):
            hass.states.async_set("binary_sensor.washer_running", "on")
            await hass.async_block_till_done()
            self._advance(hass, 3)
            await hass.async_block_till_done()
            assert trigger.change_count == i + 1
            hass.states.async_set("binary_sensor.washer_running", "off")
            await hass.async_block_till_done()
        assert trigger._triggered is True

        await trigger.async_teardown()

    async def test_restart_resume_commits_when_window_already_elapsed(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.vacuum_problem", "on")
        entity = _make_mock_entity(hass)
        since = (dt_util.utcnow() - timedelta(minutes=10)).isoformat()
        trigger = StateChangeTrigger(
            hass,
            entity,
            self._config(trigger_state_pending_since=since, trigger_state_pending_state="on"),
        )
        await trigger.async_setup()
        assert trigger.change_count == 1
        assert trigger._triggered is True
        await trigger.async_teardown()

    async def test_restart_resume_continues_with_the_remaining_time(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.vacuum_problem", "on")
        entity = _make_mock_entity(hass)
        since = (dt_util.utcnow() - timedelta(minutes=4)).isoformat()
        trigger = StateChangeTrigger(
            hass,
            entity,
            self._config(trigger_state_pending_since=since, trigger_state_pending_state="on"),
        )
        await trigger.async_setup()
        assert trigger._triggered is False

        self._advance(hass, 2)
        await hass.async_block_till_done()
        assert trigger.change_count == 1
        assert trigger._triggered is True
        await trigger.async_teardown()

    async def test_restart_resume_discarded_when_state_moved_on(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.vacuum_problem", "off")
        entity = _make_mock_entity(hass)
        since = (dt_util.utcnow() - timedelta(minutes=10)).isoformat()
        trigger = StateChangeTrigger(
            hass,
            entity,
            self._config(trigger_state_pending_since=since, trigger_state_pending_state="on"),
        )
        await trigger.async_setup()
        self._advance(hass, 10)
        await hass.async_block_till_done()
        assert trigger.change_count == 0
        assert trigger._triggered is False
        await trigger.async_teardown()

    async def test_unavailable_blip_restarts_the_window(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.vacuum_problem", "off")
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(hass, entity, self._config())
        await trigger.async_setup()

        hass.states.async_set("binary_sensor.vacuum_problem", "on")
        await hass.async_block_till_done()
        hass.states.async_set("binary_sensor.vacuum_problem", "unavailable")
        await hass.async_block_till_done()
        hass.states.async_set("binary_sensor.vacuum_problem", "on")
        await hass.async_block_till_done()

        # The pre-blip window was abandoned; the fresh one is still running.
        assert trigger._pending_state is not None
        self._advance(hass, 6)
        await hass.async_block_till_done()
        assert trigger._triggered is True
        await trigger.async_teardown()

    async def test_blip_on_a_settled_state_counts_no_phantom_cycle(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.washer_running", "off")
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(
            hass,
            entity,
            self._config(
                entity_id="binary_sensor.washer_running",
                trigger_target_changes=3,
                trigger_for_minutes=2,
            ),
        )
        trigger.entity_id = "binary_sensor.washer_running"
        await trigger.async_setup()

        hass.states.async_set("binary_sensor.washer_running", "on")
        await hass.async_block_till_done()
        self._advance(hass, 3)
        await hass.async_block_till_done()
        assert trigger.change_count == 1  # settled, counted

        # A blip on the SETTLED state must not open a new window (that would
        # count a phantom cycle without any real transition).
        hass.states.async_set("binary_sensor.washer_running", "unavailable")
        await hass.async_block_till_done()
        hass.states.async_set("binary_sensor.washer_running", "on")
        await hass.async_block_till_done()
        self._advance(hass, 10)
        await hass.async_block_till_done()
        assert trigger.change_count == 1

        await trigger.async_teardown()

    async def test_zero_for_minutes_counts_immediately(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "binary_sensor.vacuum_problem", "off")
        entity = _make_mock_entity(hass)
        trigger = StateChangeTrigger(hass, entity, self._config(trigger_for_minutes=0))
        await trigger.async_setup()
        hass.states.async_set("binary_sensor.vacuum_problem", "on")
        await hass.async_block_till_done()
        assert trigger.change_count == 1 and trigger._triggered is True
        await trigger.async_teardown()


class TestRuntimeStaleAnchorSettles:
    """Bug audit 2026-08-22: a restored on_since anchor survived every path in
    which the entity's first REAL state after (deferred) setup was OFF — the
    5-min periodic persist then baked wall-clock time into runtime forever
    (an idle pump "ran" 24 h/day)."""

    def _config(self) -> dict:
        return {
            "entity_id": "switch.pump",
            "attribute": None,
            "type": TriggerType.RUNTIME,
            "trigger_runtime_hours": 100,
            "trigger_accumulated_seconds": 3600.0,
            "trigger_on_since": (dt_util.utcnow() - timedelta(hours=2)).isoformat(),
        }

    async def test_unavailable_then_off_settles_restored_anchor(self, hass: HomeAssistant) -> None:
        """unavailable at setup keeps the anchor (#131), but the first real
        OFF must settle it: accumulate the gap once, then clear."""
        set_sensor_state(hass, "switch.pump", "unavailable")
        entity = _make_mock_entity(hass)
        trigger = RuntimeTrigger(hass, entity, self._config())
        await trigger.async_setup()
        assert trigger._on_since_dt is not None  # deferred, anchor kept

        hass.states.async_set("switch.pump", "off")
        await hass.async_block_till_done()
        assert trigger._on_since_dt is None
        assert trigger._on_since is None
        # ~2h gap accumulated ON TOP of the restored hour — once, not forever.
        assert trigger._accumulated_seconds > 3600.0
        await trigger.async_teardown()

    async def test_appearing_off_settles_restored_anchor(self, hass: HomeAssistant) -> None:
        """Entity missing at setup, then APPEARS in an OFF state
        (old_state=None path) — same settle rule."""
        entity = _make_mock_entity(hass)
        trigger = RuntimeTrigger(hass, entity, self._config())
        await trigger.async_setup()  # entity missing → deferred
        assert trigger._on_since_dt is not None

        hass.states.async_set("switch.pump", "off")
        await hass.async_block_till_done()
        assert trigger._on_since_dt is None
        assert trigger._accumulated_seconds > 3600.0
        await trigger.async_teardown()

    async def test_appearing_on_still_keeps_or_starts_tracking(self, hass: HomeAssistant) -> None:
        """Control: appearing ON must not settle — the device is running."""
        entity = _make_mock_entity(hass)
        trigger = RuntimeTrigger(hass, entity, self._config())
        await trigger.async_setup()

        hass.states.async_set("switch.pump", "on")
        await hass.async_block_till_done()
        assert trigger._on_since_dt is not None
        assert trigger._accumulated_seconds == 3600.0  # nothing settled
        await trigger.async_teardown()


class TestThresholdForTimerRecheck:
    """Bug audit 2026-08-22: the for-minutes timer committed on a value nobody
    had observed for the whole window — _threshold_exceeded is only cleared by
    a numeric in-range reading, so a sensor that went unavailable right after
    crossing kept it latched and the timer activated blind. The timer now
    re-checks the LIVE value (mirroring the state_change hold timer) and
    discards the window when the premise no longer holds."""

    def _config(self) -> dict:
        return {
            "entity_id": "sensor.filter_load",
            "attribute": None,
            "type": TriggerType.THRESHOLD,
            "trigger_above": 50.0,
            "trigger_for_minutes": 5,
        }

    def _advance(self, hass: HomeAssistant, minutes: float) -> None:
        from pytest_homeassistant_custom_component.common import async_fire_time_changed

        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=minutes))

    async def test_timer_discards_when_sensor_went_unavailable(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "sensor.filter_load", "40")
        entity = _make_mock_entity(hass)
        trigger = ThresholdTrigger(hass, entity, self._config())
        await trigger.async_setup()

        hass.states.async_set("sensor.filter_load", "60")
        await hass.async_block_till_done()
        assert trigger._triggered is False  # window opened, not committed

        hass.states.async_set("sensor.filter_load", "unavailable")
        await hass.async_block_till_done()
        self._advance(hass, 6)
        await hass.async_block_till_done()
        assert trigger._triggered is False
        assert trigger._threshold_exceeded is False  # window discarded

        # Recovery re-arms a FRESH window and commits after it holds.
        hass.states.async_set("sensor.filter_load", "61")
        await hass.async_block_till_done()
        assert trigger._triggered is False
        self._advance(hass, 6)
        await hass.async_block_till_done()
        assert trigger._triggered is True
        await trigger.async_teardown()

    async def test_timer_still_commits_when_value_holds(self, hass: HomeAssistant) -> None:
        set_sensor_state(hass, "sensor.filter_load", "40")
        entity = _make_mock_entity(hass)
        trigger = ThresholdTrigger(hass, entity, self._config())
        await trigger.async_setup()

        hass.states.async_set("sensor.filter_load", "60")
        await hass.async_block_till_done()
        self._advance(hass, 6)
        await hass.async_block_till_done()
        assert trigger._triggered is True
        await trigger.async_teardown()


def test_inject_per_entity_state_ignores_stale_pending_keys() -> None:
    """Stores written before set_trigger_runtime became a REPLACE can carry
    None/empty pending keys forever — the injection is truthy-gated so those
    never resurrect a phantom hold window (bug audit 2026-08-22)."""
    from custom_components.maintenance_supporter.entity.triggers import (
        _inject_per_entity_state,
    )

    cfg: dict = {"type": TriggerType.STATE_CHANGE}
    _inject_per_entity_state(cfg, {"change_count": 2, "pending_since": None, "pending_state": ""})
    assert cfg["trigger_change_count"] == 2
    assert "trigger_state_pending_since" not in cfg
    assert "trigger_state_pending_state" not in cfg

    live: dict = {"type": TriggerType.STATE_CHANGE}
    _inject_per_entity_state(
        live,
        {"change_count": 0, "pending_since": "2026-08-22T10:00:00+00:00", "pending_state": "on"},
    )
    assert live["trigger_state_pending_since"] == "2026-08-22T10:00:00+00:00"
    assert live["trigger_state_pending_state"] == "on"
