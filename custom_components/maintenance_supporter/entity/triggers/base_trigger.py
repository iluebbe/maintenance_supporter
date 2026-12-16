"""Base trigger class for sensor-based maintenance triggers."""

from __future__ import annotations

import logging
import math
from abc import ABC, abstractmethod
from collections.abc import Callable, Coroutine, Mapping
from datetime import datetime
from typing import Any, Protocol

from homeassistant.core import CALLBACK_TYPE, CoreState, Event, HomeAssistant, State, callback
from homeassistant.helpers.event import (
    EventStateChangedData,
    async_track_state_change_event,
)
from homeassistant.helpers.start import async_at_started

from ...const import (
    CONF_TRIGGER_HOLD_UNTIL_DONE,
    EVENT_TRIGGER_ACTIVATED,
    EVENT_TRIGGER_DEACTIVATED,
    HISTORY_DETAIL_CHARS,
    UNAVAILABLE_STATES,
)
from ...helpers.managed_timer import ManagedTimer
from ...helpers.task_trace import KIND_TRIGGER_CLEARED
from ...helpers.task_trace import record as record_trace

_LOGGER = logging.getLogger(__name__)


def update_versions(state: State | None) -> dict[str, str]:
    """An update entity's installed and offered version, for the history and
    the trace ("v2026.11.0 available, v0.9.74 installed"); {} for any other
    entity."""
    if state is None or not state.entity_id.startswith("update."):
        return {}
    versions: dict[str, str] = {}
    for key, attr in (("installed", "installed_version"), ("latest", "latest_version")):
        value = state.attributes.get(attr)
        if isinstance(value, str) and value.strip():
            versions[key] = value.strip()[:HISTORY_DETAIL_CHARS]
    return versions


class TriggerCoordinator(Protocol):
    """What a trigger needs from its coordinator: the object's, or a compound
    condition's proxy that routes these per condition."""

    async def async_add_trigger_history_entry(
        self,
        task_id: str,
        trigger_value: float | None = None,
        trigger_change: dict[str, str] | None = None,
    ) -> None: ...

    async def async_auto_complete_on_recovery(
        self, task_id: str, trigger_value: float | None, *, change: dict[str, str] | None = None
    ) -> None: ...

    async def async_persist_trigger_runtime(
        self,
        task_id: str,
        runtime_data: dict[str, Any],
        entity_id: str | None = None,
        *,
        immediate: bool = False,
    ) -> None: ...

    async def async_request_refresh(self) -> None: ...

    def note_trigger_edge(self, task_id: str, *, recovered: bool = True) -> None: ...


class TriggerHost(Protocol):
    """What a trigger needs from the entity it drives: the task's sensor, or
    a compound condition's proxy entity."""

    @property
    def entity_id(self) -> str: ...

    @property
    def _task_id(self) -> str: ...

    @property
    def coordinator(self) -> TriggerCoordinator: ...

    def async_update_trigger_state(
        self,
        is_triggered: bool,
        current_value: float | None = None,
        trigger_entity_id: str | None = None,
    ) -> bool | None: ...

# The initial-evaluation retry: an entity that is unknown/unavailable at
# setup is re-checked this often, this many times, before the state-change
# listener alone is trusted to catch its recovery (issue #1 family).
RETRY_DELAY_SECONDS = 30.0
RETRY_MAX_ATTEMPTS = 10


class BaseTrigger(ABC):
    # Class-level defaults: subclasses built without __init__ in tests still
    # carry the flags (see the instance comments in __init__).
    _recovered_since_reset: bool = True
    _evaluated_once: bool = True
    # The verdict is a level of the current reading (over a limit, a date
    # within reach), so a reset does not end it while the reading stays. A
    # counter, a runtime and a count of changes start again from zero.
    holds_level: bool = False
    """Base class for all maintenance triggers."""

    def __init__(
        self,
        hass: HomeAssistant,
        entity: TriggerHost,
        trigger_config: dict[str, Any],
    ) -> None:
        """Initialize the trigger."""
        self.hass = hass
        self.entity = entity
        self.config = trigger_config
        self.entity_id = trigger_config.get("entity_id", "")
        self.attribute = trigger_config.get("attribute")

        self._triggered = False
        # Bug audit 2026-09-12: after a completion resets the trigger, the
        # sensor may still read beyond the threshold (the user tapped Complete
        # before refilling). Such a re-activation is NOT a new edge and must
        # not lift the coordinator's post-completion cooldown - only an
        # activation after the value was seen on the other side is.
        self._recovered_since_reset = True
        # False until the first real evaluation of this instance — the one
        # that runs after every restart and every entry reload (each task
        # edit reloads). See _evaluate_and_update.
        self._evaluated_once = False
        # D#229 follow-up: a verdict that is a level of the reading (a value
        # over its limit, a date within reach) can be held until the task is
        # done — a waste drawer that reads lower again, a frost forecast
        # that turns milder. Back in range then ends nothing; a completion
        # (reset) does. The state-change latch holds its own way.
        self._holds_until_done = self.holds_level and bool(trigger_config.get(CONF_TRIGGER_HOLD_UNTIL_DONE))
        self._current_value: float | None = None
        self._unsub_listener: CALLBACK_TYPE | None = None
        # One timer per purpose (a retry and a subclass's for/hold window can
        # be pending at the same time); the tasks a trigger spawns (history
        # entry, refresh, persist) are tracked here and cancelled at teardown.
        self._retry_timer = ManagedTimer(hass, f"{type(self).__name__}:{self.entity_id}:retry")
        self._logged_unavailable = False  # Log-once pattern for unavailable

    @property
    def _coordinator(self) -> TriggerCoordinator:
        """Get the coordinator from the entity."""
        return self.entity.coordinator

    @property
    def _task_id(self) -> str:
        """Get the task ID from the entity."""
        return self.entity._task_id

    def _event_ids(self) -> dict[str, Any]:
        """The task's ids for the trigger events — EXAMPLES.md tells
        automations to deep-link with them (`?entry_id=…&task_id=…`), but
        only the completed / skipped / reset events carried them (audit
        2026-09-28)."""
        entry = getattr(self._coordinator, "entry", None)
        return {"entry_id": getattr(entry, "entry_id", None), "task_id": self._task_id}

    async def async_setup(self) -> None:
        """Set up the trigger: validate entity and register listener.

        IMPORTANT: The listener is ALWAYS registered, even when the entity does
        not exist yet.  HA fires a state_change event when an entity first
        appears (old_state=None), so the trigger will self-heal automatically.
        """
        state = self.hass.states.get(self.entity_id)
        if state is None:
            _LOGGER.info(
                "Trigger entity %s not yet available — listener registered, waiting for entity to appear",
                self.entity_id,
            )
            # Register listener anyway so we catch the entity appearing
            self._unsub_listener = async_track_state_change_event(self.hass, [self.entity_id], self._handle_state_change_event)
            return

        # Register state change listener
        self._unsub_listener = async_track_state_change_event(self.hass, [self.entity_id], self._handle_state_change_event)

        # If state is unknown/unavailable, schedule a retry
        if state.state in UNAVAILABLE_STATES:
            _LOGGER.info(
                "Trigger entity %s is '%s' — will retry evaluation in 30s",
                self.entity_id,
                state.state,
            )
            self._schedule_retry()
            return

        # Validate that we can get a value
        value = self._get_numeric_value(state)
        if value is not None:
            self._current_value = value

        # Initial evaluation
        if value is not None:
            self._evaluate_and_update(value)

        _LOGGER.debug(
            "Trigger setup complete: %s monitoring %s (attribute=%s, value=%s)",
            type(self).__name__,
            self.entity_id,
            self.attribute,
            self._current_value,
        )

    def _schedule_retry(self) -> None:
        """Schedule a retry of the initial evaluation (30 s, capped).

        Before the ManagedTimer this was a single hard-coded shot: an entity
        still unavailable 30 s after setup was never re-checked by the timer
        again (the state-change listener catches a LATER recovery, but not
        one that happened while we were not looking). Now it re-arms until
        the entity reports or the budget is spent.
        """
        self._retry_timer.retry(self._retry_initial_evaluation, delay=RETRY_DELAY_SECONDS, max_attempts=RETRY_MAX_ATTEMPTS)

    @callback
    def _retry_initial_evaluation(self, _now: datetime) -> None:
        """Re-check entity state after a delay."""
        state = self.hass.states.get(self.entity_id)
        if state is None or state.state in UNAVAILABLE_STATES:
            _LOGGER.debug(
                "Trigger entity %s still %s after retry",
                self.entity_id,
                state.state if state else "missing",
            )
            self._schedule_retry()
            return
        self._retry_timer.reset_retries()
        value = self._get_numeric_value(state)
        if value is not None:
            self._current_value = value
            self._evaluate_and_update(value)
            _LOGGER.info(
                "Trigger entity %s recovered after retry (value=%s)",
                self.entity_id,
                value,
            )

    def _track(self, coro: Coroutine[Any, Any, Any], *, cancel_on_close: bool = True, eager_start: bool = True) -> None:
        """Spawn a fire-and-forget task the trigger owns (cancelled at
        teardown unless it must land regardless — see the auto-complete)."""
        self._retry_timer.track_task(coro, cancel_on_close=cancel_on_close, eager_start=eager_start)

    async def async_teardown(self) -> None:
        """Remove the trigger listener, the retry timer and owned tasks."""
        self._retry_timer.close()
        if self._unsub_listener is not None:
            self._unsub_listener()
            self._unsub_listener = None
        _LOGGER.debug("Trigger teardown: %s", self.entity_id)

    @callback
    def _handle_state_change_event(self, event: Event[EventStateChangedData]) -> None:
        """Handle state change event from the monitored entity."""
        old_state = event.data.get("old_state")
        new_state = event.data.get("new_state")

        if new_state is None:
            # Entity removed from state machine
            return

        # Entity appeared for the first time (old_state=None)
        if old_state is None:
            _LOGGER.info(
                "Trigger entity %s appeared in state machine (state=%s)",
                self.entity_id,
                new_state.state,
            )
            self._logged_unavailable = False

        # Handle unavailable/unknown with log-once pattern.
        # A transient unavailable/unknown carries no measurement, so we treat
        # it as "no new data" and do NOT deactivate an active trigger here.
        # Deactivating on a blip dropped real (alarm) triggers and, combined
        # with the threshold for-minutes debounce latch, left tasks stuck at
        # OK once the value returned below threshold. A genuinely missing
        # trigger entity is surfaced via the missing_trigger_entity repair
        # flow instead. (Numeric-only triggers: any non-numeric value below
        # is likewise ignored via the _get_numeric_value None check.)
        if new_state.state in UNAVAILABLE_STATES:
            if not self._logged_unavailable:
                _LOGGER.warning(
                    "Trigger entity %s became %s — keeping last trigger state",
                    self.entity_id,
                    new_state.state,
                )
                self._logged_unavailable = True
            return

        # Entity is back to a valid state
        if self._logged_unavailable:
            _LOGGER.info(
                "Trigger entity %s is available again (state=%s)",
                self.entity_id,
                new_state.state,
            )
            self._logged_unavailable = False

        value = self._get_numeric_value(new_state)
        if value is not None:
            self._current_value = value
            self._evaluate_and_update(value)

    def evaluate_live(self) -> None:
        """Evaluate the entity's current reading now, as its next state event
        would. Only for kinds whose verdict is a level of the reading
        (``holds_level``); a compound asks its conditions after a completion,
        see CompoundTrigger._relearn_conditions."""
        if not self.holds_level:
            return
        state = self.hass.states.get(self.entity_id)
        if state is None or state.state in UNAVAILABLE_STATES:
            return
        value = self._get_numeric_value(state)
        if value is not None:
            self._current_value = value
            self._evaluate_and_update(value)

    def _evaluate_and_update(self, value: float) -> None:
        """Evaluate trigger condition and update state if changed."""
        was_triggered = self._triggered
        initial = not self._evaluated_once
        is_triggered = self.evaluate(value)
        # An activation that began before the trigger was seen on the normal
        # side after the completion is the old reading still standing; inside
        # the cooldown, where the task reads done, it is not held: held, the
        # emptied task re-latched on every restart (bug audit 2026-11-08, T8-2).
        held_edge = was_triggered and (self._recovered_since_reset or not self._in_completion_cooldown())
        if not is_triggered and self._holds_until_done and (held_edge or (initial and self._already_announced())):
            # Held until done: back in range is no recovery. After a restart
            # or a reload the activation on record is held the same way (and
            # only repainted, below).
            is_triggered = True
        self._triggered = is_triggered
        self._evaluated_once = True
        if initial and self._in_completion_cooldown():
            # A fresh instance (reload / restart) inside the post-completion
            # cooldown behaves like the live one after its reset(): still on
            # the triggering side is not a new edge, so the activation keeps
            # the cooldown instead of lifting it. Only the live instance knew
            # that, and a task edit right after "Complete" re-triggered the
            # task and pushed a reminder (bug audit 2026-09-27).
            self._recovered_since_reset = False
        if not is_triggered:
            if not self._recovered_since_reset:
                # Seen back on the normal side after the completion — told to
                # the coordinator (persisted), so a reload's fresh instance
                # does not mistake the next activation for the old one.
                self._note_recovered()
            self._recovered_since_reset = True

        if is_triggered and not was_triggered:
            if initial and self._already_announced():
                self._restore_activation(value)
            else:
                self._on_trigger_activated(value)
        elif not is_triggered and was_triggered:
            self._on_trigger_deactivated(value)

    def _already_announced(self) -> bool:
        """Whether the task's activation is already on record (the coordinator
        reads its history). Looked up on the coordinator's CLASS: a mocked
        coordinator (unit tests) and the compound condition proxy, which only
        delegates per instance, have none and keep announcing as before."""
        check = getattr(type(self._coordinator), "trigger_already_announced", None)
        return callable(check) and check(self._coordinator, self._task_id) is True

    def _persist_soon(
        self, write: Callable[[], Coroutine[Any, Any, Any]], *, must_land: bool = False, eager_start: bool = True
    ) -> None:
        """The one way a trigger writes its runtime values on its own.

        Run the write now while Home Assistant runs; while it boots
        (integrations set up before it starts) once it has started; never
        while it shuts down — the task would be left unawaited. Gated on
        ``hass.is_running`` alone, the first readings after a restart were
        dropped, so a stale hold-window start survived them (bug audit
        2026-10-16, T2). Shutting down also passes ``not_running``, but no
        start follows it.

        ``must_land`` is for a value whose loss undoes a completion (a
        counter's new baseline: with the old one the task just done fires
        again after a restart). Such a write runs in every core state and
        a teardown does not cancel it; the entry often reloads right after
        the completion that caused it. ``eager_start=False`` starts it on
        the next loop pass, for a write issued in the middle of an
        evaluation whose result the write's follow-up refresh must see."""
        if must_land:
            self._track(write(), cancel_on_close=False, eager_start=eager_start)
            return
        if self.hass.is_running:
            self._track(write())
        elif self.hass.state is CoreState.not_running:
            @callback
            def _started(_hass: HomeAssistant) -> None:
                self._track(write())

            async_at_started(self.hass, _started)

    def _in_completion_cooldown(self) -> bool:
        """Whether the task was completed moments ago (the coordinator's
        post-completion cooldown, which survives reloads). Class lookup for
        the same reason as :meth:`_already_announced`."""
        check = getattr(type(self._coordinator), "in_completion_cooldown", None)
        return callable(check) and check(self._coordinator, self._task_id) is True

    def _note_recovered(self) -> None:
        """Report "recovered since the reset" (class lookup, see above — a
        compound condition's proxy has none: the compound owns the task)."""
        note = getattr(type(self._coordinator), "note_trigger_recovered", None)
        if callable(note):
            note(self._coordinator, self._task_id)

    def _restore_activation(self, value: float) -> None:
        """Re-latch an activation that was announced before this instance
        existed — repaint only: no second TRIGGERED history entry, no second
        activation event. A threshold/counter/runtime task still over its
        limit wrote both again on every restart and every task edit (entry
        reload), while the state-change latch already only repainted (bug
        audit 2026-09-26, SCH-10)."""
        _LOGGER.debug("Trigger %s restored as active (already announced): %s", self.entity_id, value)
        self.entity.async_update_trigger_state(
            is_triggered=True,
            current_value=value,
            trigger_entity_id=self.entity_id,
        )
        self._request_coordinator_refresh()

    @abstractmethod
    def evaluate(self, value: float) -> bool:
        """Evaluate whether the trigger condition is met.

        Must be implemented by subclasses.
        Returns True if trigger should be active.
        """


    @property
    def _is_compound_condition(self) -> bool:
        """This trigger watches one condition of a compound (its entity is
        the condition's proxy), not the task itself."""
        return getattr(self.entity, "is_compound_condition", False) is True

    def _request_coordinator_refresh(self) -> None:
        """#175: a trigger flip must reach the coordinator now, not on the
        next 5-minute tick. Notifications (and the ``maintenance_supporter_
        notification`` event) are decided in the coordinator's refresh from the
        status change, so without this the reminder trailed the flip by up to a
        full update interval — 30 s once, 4 min the next time. Debounced on
        purpose (HA's ten-second window): a noisy sensor must not recompute the
        object on every state change; user actions use async_refresh_now."""
        self._track(self._coordinator.async_request_refresh())

    def _flips_task(self, is_triggered: bool) -> bool | None:
        """Whether this entity's flip is the TASK's (see the sensor's
        ``flips_task_trigger``); None = no opinion, announce as before.
        Class lookup like :meth:`_already_announced`: a mocked host and the
        compound condition proxy have none."""
        check = getattr(type(self.entity), "flips_task_trigger", None)
        if not callable(check):
            return None
        flips = check(self.entity, self.entity_id, is_triggered)
        return flips if isinstance(flips, bool) else None

    def _on_trigger_activated(self, value: float) -> None:
        """Handle trigger activation."""
        _LOGGER.info(
            "Maintenance trigger activated: %s = %s (entity: %s)",
            self.entity.entity_id,
            value,
            self.entity_id,
        )

        flips_task = self._flips_task(True)
        # Update entity state
        self.entity.async_update_trigger_state(
            is_triggered=True,
            current_value=value,
            trigger_entity_id=self.entity_id,
        )
        if self._is_compound_condition:
            # One condition of a compound: the compound decides whether the
            # TASK activated and announces it. Firing here sent
            # maintenance_supporter_trigger_activated with the task's ids when
            # one half of an AND flipped (bug audit 2026-09-29).
            return
        if flips_task is False:
            # One sensor of several: with "any" another one holds the task
            # already, with "all" the set is not complete. Not the task's
            # activation, so no history entry and no event (bug audit
            # 2026-10-17, T-2).
            self._request_coordinator_refresh()
            return

        # Add history entry for the trigger activation (with the transition a
        # state rule fired on: its value is only a count)
        change = self._trigger_change()
        announced = self._announced_value(value)
        self._track(
            self._coordinator.async_add_trigger_history_entry(
                self._task_id, trigger_value=announced, **({"trigger_change": change} if change else {})
            )
        )
        self._coordinator.note_trigger_edge(self._task_id, recovered=self._recovered_since_reset)
        self._request_coordinator_refresh()

        # Fire event
        self.hass.bus.async_fire(
            EVENT_TRIGGER_ACTIVATED,
            {
                "entity_id": self.entity.entity_id,
                **self._event_ids(),
                "trigger_entity": self.entity_id,
                "trigger_attribute": self.attribute,
                "trigger_value": announced,
                "trigger_type": self.config.get("type"),
            },
        )

    def _on_trigger_deactivated(self, value: float) -> None:
        """Handle trigger deactivation."""
        _LOGGER.info(
            "Maintenance trigger deactivated: %s = %s (entity: %s)",
            self.entity.entity_id,
            value,
            self.entity_id,
        )

        flips_task = self._flips_task(False)
        # Update entity state — it answers whether the TASK recovered (all
        # entities of "any" clear, the "all" set broken up), not just this
        # entity; None (a proxy entity) keeps the per-entity meaning.
        task_recovered = self.entity.async_update_trigger_state(
            is_triggered=False,
            current_value=value,
            trigger_entity_id=self.entity_id,
        )
        if self._is_compound_condition:
            return  # the compound announces the task's recovery (see activation)

        self._request_coordinator_refresh()
        if flips_task is False:
            # A sibling still holds the task, or the "all" set this sensor
            # leaves was never complete: the task did not recover (T-2).
            return

        # The trace says what ended the task's due state by itself: which
        # sensor, at what reading or state (the history only knew it fired).
        self._announce_task_recovered(
            task_recovered,
            {
                "trigger_entity": self.entity_id,
                "trigger_attribute": self.attribute,
                "trigger_value": self._announced_value(value),
                "trigger_type": self.config.get("type"),
            },
            trace=self._cleared_detail(value),
            reading=self._recovery_reading(value),
        )

    def _announce_task_recovered(
        self,
        task_recovered: bool | None,
        event: Mapping[str, Any],
        *,
        trace: Mapping[str, Any],
        reading: float | None,
    ) -> None:
        """The task's rule let go of it by itself: the deactivation event,
        the trace's step and the #53 opt-in. One sequence for a single rule
        and a compound, which had a copy each (DRY audit 2026-11-07, BR7-B2).
        The coordinator's sweep announces nothing (see
        ``_evaluate_trigger_fallback``)."""
        self.hass.bus.async_fire(EVENT_TRIGGER_DEACTIVATED, {"entity_id": self.entity.entity_id, **self._event_ids(), **event})
        # The trace and the opt-in only on the task's own recovery (bug audit
        # 2026-09-26, SCH-5): one of several sensors clearing while another
        # still holds the task, or an "all" task whose set was never
        # complete, is not the work being done.
        if task_recovered is False:
            return
        if entry_id := self._event_ids()["entry_id"]:
            record_trace(self.hass, entry_id, self._task_id, KIND_TRIGGER_CLEARED, **trace)
        # Opt-in (#53): the sensor recovering IS the maintenance being done
        # (salt refilled, filter swapped) — record the completion so
        # last_performed and the time-between-services statistics stay real.
        # This hook only fires on the evaluate path: a manual complete/skip
        # resets the trigger via reset(), which never lands here, so the
        # manual flow cannot double-record.
        if self.config.get("auto_complete_on_recovery"):
            # cancel_on_close=False: a completion in flight must land even
            # when the recovery coincides with a reload of the entry.
            change = self._completion_change(trace)
            self._track(
                self._coordinator.async_auto_complete_on_recovery(self._task_id, reading, **({"change": change} if change else {})),
                cancel_on_close=False,
            )

    def _announced_value(self, value: float) -> float | None:
        """The value a firing and a recovery tell the history and the events:
        the reading. A rule whose value is no reading (a template's true
        or false) tells none."""
        return value

    def _recovery_reading(self, value: float) -> float | None:
        """The reading a recovery records in its auto-completion note."""
        return value

    def _completion_change(self, trace: Mapping[str, Any]) -> dict[str, str] | None:
        """What the automatic completion records about the recovery beyond
        its note: nothing here (the reading is in the note); a state rule
        names the sensor, its state and an update entity's versions."""
        return None

    def _trigger_change(self) -> dict[str, str] | None:
        """What a firing changed beyond its value, for its history entry:
        nothing here (the value is the reading); the state rule names its
        transition."""
        return None

    def _cleared_detail(self, value: float) -> dict[str, Any]:
        """The trace's words for the rule letting go of the task: the sensor
        and its reading (an update entity's versions with it)."""
        detail: dict[str, Any] = {"entity": self.entity_id}
        reading = self._recovery_reading(value)
        if isinstance(reading, (int, float)) and math.isfinite(reading):
            detail["value"] = reading
        detail.update(update_versions(self.hass.states.get(self.entity_id)))
        return detail

    def _get_numeric_value(self, state: State) -> float | None:
        """Extract numeric value from state or attribute."""
        try:
            if self.attribute:
                raw = state.attributes.get(self.attribute)
            else:
                raw = state.state

            if raw is None:
                return None
            val = float(raw)
            if not math.isfinite(val):
                return None
            return val
        except (ValueError, TypeError):
            return None

    def reset(self) -> None:
        """Reset the trigger (called after maintenance completion).

        Whether the next activation is a new episode depends on having
        seen the rule on the normal side since the completion. A reset
        that finds it there already (the completion a recovery records,
        #53, or one done by hand while the sensor is fine) has seen it:
        waiting for another normal reading made a sensor that reports
        only changes (a 0/1 problem code: 1, 0, 1 within minutes) read
        OK for the whole completion cooldown although it had fired again
        (bug audit 2026-11-08, T8-6)."""
        on_normal_side = self._evaluated_once and not self._triggered
        self._triggered = False
        self._recovered_since_reset = on_normal_side
        if on_normal_side:
            self._note_recovered()
