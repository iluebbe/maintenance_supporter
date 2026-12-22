"""Runtime trigger for maintenance tasks.

Tracks accumulated 'on' time of a binary entity (input_boolean, switch,
binary_sensor, etc.) and triggers when the total runtime reaches a
configured threshold in hours.

When ``attribute`` is configured, the tracked value is that ATTRIBUTE of the
entity instead of its state — a climate entity's ``hvac_action`` says whether
the unit is actually conditioning (cooling/heating/fan), while its state only
reports the standby MODE. State-change events fire on attribute changes too,
so the same listener covers both.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.core import Event, HomeAssistant, State, callback
from homeassistant.helpers.event import (
    EventStateChangedData,
    async_track_state_change_event,
)

from ...const import UNAVAILABLE_STATES
from ...helpers.managed_timer import ManagedTimer

if TYPE_CHECKING:
    from .base_trigger import TriggerHost
from homeassistant.util import dt as dt_util

from ...helpers.dates import parse_persisted_utc
from ...helpers.numbers import is_number
from .base_trigger import BaseTrigger

_LOGGER = logging.getLogger(__name__)

_DEFAULT_ON_STATES = frozenset({"on", "1", "true"})

# Persist accumulated runtime every 5 minutes to minimise data loss on crash
_PERSIST_INTERVAL = timedelta(minutes=5)


class RuntimeTrigger(BaseTrigger):
    """Trigger that activates when accumulated runtime reaches target hours.

    Monitors a binary entity (on/off) and accumulates time spent in the 'on'
    state.  Triggers when accumulated hours >= configured threshold.
    """

    def __init__(
        self,
        hass: HomeAssistant,
        entity: TriggerHost,
        trigger_config: dict[str, Any],
    ) -> None:
        """Initialize runtime trigger."""
        super().__init__(hass, entity, trigger_config)

        self._target_hours: float = trigger_config.get("trigger_runtime_hours", 100.0)
        self._accumulated_seconds: float = trigger_config.get("trigger_accumulated_seconds", 0.0)

        # #149: optional per-session cap (seconds). A session that exceeds it
        # contributes exactly the cap — protects against a sensor stuck ON
        # (lost connection, restart while "running").
        raw_cap = trigger_config.get("trigger_runtime_max_session_seconds")
        self._max_session: float | None = (
            float(raw_cap) if is_number(raw_cap) and raw_cap > 0 else None
        )
        # Seconds the CURRENT session already booked. Persisted, because the
        # 5-minute periodic persist resets the on_since window — the cap is
        # per SESSION, not per window.
        self._session_booked: float = float(trigger_config.get("trigger_session_booked_seconds", 0.0) or 0.0)

        # Restore on_since timestamp for restart recovery. parse_persisted_utc
        # coerces a naive legacy payload to UTC — dt_util.parse_datetime kept
        # it naive here, and `utcnow() - naive` raises TypeError in the
        # elapsed math (drift audit 2026-08; the sibling triggers coerced).
        on_since_str = trigger_config.get("trigger_on_since")
        self._on_since_dt: datetime | None = parse_persisted_utc(on_since_str)
        self._on_since: str | None = on_since_str if self._on_since_dt is not None else None

        # Custom ON states (default: on, 1, true)
        custom_on = trigger_config.get("trigger_on_states")
        if custom_on and isinstance(custom_on, list):
            self._on_states: frozenset[str] = frozenset(s.lower().strip() for s in custom_on if isinstance(s, str) and s.strip())
        else:
            self._on_states = _DEFAULT_ON_STATES

        self._periodic_timer = ManagedTimer(hass, f"RuntimeTrigger:{self.entity_id}:persist")

    async def async_setup(self) -> None:
        """Set up runtime trigger with state restoration."""
        state = self.hass.states.get(self.entity_id)
        if state is None or state.state in UNAVAILABLE_STATES:
            # No USABLE state yet (#131 family): "unavailable" must not read
            # as OFF — a running device whose sensor merely connects late
            # would lose its restored on_since anchor and undercount. Keep
            # the restored tracking state untouched and let the first real
            # state event decide.
            _LOGGER.info(
                "Runtime trigger entity %s not ready at setup (state=%s) — listener registered, waiting for a real state",
                self.entity_id,
                state.state if state else "missing",
            )
            self._unsub_listener = async_track_state_change_event(
                self.hass,
                [self.entity_id],
                self._handle_runtime_state_change,
            )
            self._start_periodic_timer()
            return

        # Entity exists — check if currently ON
        if self._is_on(self._tracked_value(state)):
            if self._on_since_dt is None:
                # No restored timestamp — start tracking from now
                now = dt_util.utcnow()
                self._on_since_dt = now
                self._on_since = now.isoformat()
                self._session_booked = 0.0
                await self._persist_runtime()
                _LOGGER.debug(
                    "Runtime trigger: entity %s is ON, started tracking from now",
                    self.entity_id,
                )
        else:
            # Entity is OFF — clear any stale on_since
            if self._on_since_dt is not None:
                # Was ON before restart but now OFF — accumulate the gap
                self._accumulate_elapsed()
                self._on_since_dt = None
                self._on_since = None
                self._session_booked = 0.0
                await self._persist_runtime()

        # Register state change listener
        self._unsub_listener = async_track_state_change_event(
            self.hass,
            [self.entity_id],
            self._handle_runtime_state_change,
        )

        # Start periodic persistence timer
        self._start_periodic_timer()

        # Initial evaluation
        current_hours = self._get_current_runtime_hours()
        self._current_value = current_hours
        self._evaluate_and_update(current_hours)

        _LOGGER.debug(
            "Runtime trigger setup: %s (target=%.1fh, accumulated=%.2fh, on_since=%s)",
            self.entity_id,
            self._target_hours,
            self._accumulated_seconds / 3600.0,
            self._on_since,
        )

    def _start_periodic_timer(self) -> None:
        """Start the periodic persistence timer."""
        self._periodic_timer.schedule_interval(_PERSIST_INTERVAL, self._periodic_callback)

    async def async_teardown(self) -> None:
        """Remove listeners and periodic timer."""
        self._periodic_timer.close()
        await super().async_teardown()

    @callback
    def _handle_runtime_state_change(self, event: Event[EventStateChangedData]) -> None:
        """Handle state changes for runtime accumulation."""
        old_state = event.data.get("old_state")
        new_state = event.data.get("new_state")

        if new_state is None:
            return

        new_val = self._tracked_value(new_state)
        # Availability is judged on the raw STATE even in attribute mode.
        raw_state = new_state.state

        # Entity appeared for the first time
        if old_state is None:
            _LOGGER.info(
                "Runtime trigger entity %s appeared (state=%s)",
                self.entity_id,
                new_val,
            )
            self._logged_unavailable = False
            if self._is_on(new_val) and self._on_since_dt is None:
                now = dt_util.utcnow()
                self._on_since_dt = now
                self._on_since = now.isoformat()
                self._session_booked = 0.0
                self._persist_runtime_soon()
            elif not self._is_on(new_val) and self._on_since_dt is not None:
                # Restored anchor but the device APPEARS off (deferred setup
                # kept the anchor, then the first real state is OFF). Without
                # this, nothing ever cleared it and the 5-min periodic persist
                # baked wall-clock time into runtime forever — an idle pump
                # "ran" 24 h/day (bug audit 2026-08-22). Mirror the setup
                # path: accumulate the ON-until-now gap once, then clear.
                self._accumulate_elapsed()
                self._on_since_dt = None
                self._on_since = None
                self._session_booked = 0.0
                self._persist_runtime_soon()
            self._update_evaluation()
            return

        old_val = self._tracked_value(old_state)

        # Handle unavailable/unknown — pause accumulation
        if raw_state in UNAVAILABLE_STATES:
            if self._on_since_dt is not None:
                self._accumulate_elapsed()
                self._on_since_dt = None
                self._on_since = None
                self._session_booked = 0.0
                self._persist_runtime_soon()
            if not self._logged_unavailable:
                _LOGGER.warning(
                    "Runtime trigger entity %s became %s (runtime paused)",
                    self.entity_id,
                    raw_state,
                )
                self._logged_unavailable = True
            return

        # Entity back to valid state
        if self._logged_unavailable:
            _LOGGER.info(
                "Runtime trigger entity %s available again (state=%s)",
                self.entity_id,
                new_val,
            )
            self._logged_unavailable = False

        was_on = self._is_on(old_val)
        now_on = self._is_on(new_val)

        if was_on and not now_on:
            # Turned OFF — accumulate elapsed time
            self._accumulate_elapsed()
            self._on_since_dt = None
            self._on_since = None
            self._session_booked = 0.0
            self._persist_runtime_soon()
            _LOGGER.debug(
                "Runtime trigger: %s turned OFF (accumulated=%.2fh)",
                self.entity_id,
                self._accumulated_seconds / 3600.0,
            )
        elif not was_on and now_on and self._on_since_dt is not None:
            # unavailable → on right after a deferred setup: the anchor
            # restored from before the restart stays, as on the appearance
            # path, so the restart gap is booked. A fresh anchor here dropped
            # it, and the same device counted fewer hours when its sensor was
            # unavailable at setup than when it was missing (bug audit
            # 2026-10-17, T-8). A mid-run unavailability cleared the anchor.
            pass
        elif not was_on and now_on:
            # Turned ON — start tracking
            now = dt_util.utcnow()
            self._on_since_dt = now
            self._on_since = now.isoformat()
            self._session_booked = 0.0
            self._persist_runtime_soon()
            _LOGGER.debug(
                "Runtime trigger: %s turned ON (tracking started)",
                self.entity_id,
            )
        elif not now_on and self._on_since_dt is not None:
            # OFF with a lingering anchor (e.g. unavailable→off right after a
            # deferred setup kept the restored anchor: was_on reads the
            # unavailable old state as not-on, so neither branch above fired).
            # Same stale-anchor hazard as the appearance path — settle it.
            self._accumulate_elapsed()
            self._on_since_dt = None
            self._on_since = None
            self._session_booked = 0.0
            self._persist_runtime_soon()

        self._update_evaluation()

    def _update_evaluation(self) -> None:
        """Evaluate trigger condition with current runtime."""
        current_hours = self._get_current_runtime_hours()
        self._current_value = current_hours
        self._evaluate_and_update(current_hours)

    def _is_on(self, state_value: str) -> bool:
        """Check if state represents 'on'."""
        return state_value.lower() in self._on_states

    def _tracked_value(self, state: State) -> str:
        """The tracked string: the configured attribute if set, else the state."""
        if self.attribute:
            # False and 0 are values: a rule that counts while the attribute
            # reads "false" or "0" never did (bug round 2026-12-22, H10).
            value = state.attributes.get(self.attribute)
            return "" if value is None else str(value)
        return str(state.state)

    def _accumulate_elapsed(self, now: datetime | None = None) -> None:
        """Add elapsed time since _on_since to accumulated total.

        With a per-session cap (#149) the whole session contributes at most
        the cap: ``_session_booked`` remembers what this session booked across
        the 5-minute persist windows, so a stuck-ON sensor cannot book capped
        slices window after window.
        """
        if self._on_since_dt is None:
            return
        now = now or dt_util.utcnow()
        elapsed = (now - self._on_since_dt).total_seconds()
        if elapsed <= 0:
            return
        if self._max_session is not None:
            elapsed = min(elapsed, max(0.0, self._max_session - self._session_booked))
        if elapsed > 0:
            self._session_booked += elapsed
            self._accumulated_seconds += elapsed

    def _get_current_runtime_hours(self) -> float:
        """Get current runtime in hours (accumulated + ongoing if ON)."""
        total_seconds = self._accumulated_seconds
        if self._on_since_dt is not None:
            elapsed = (dt_util.utcnow() - self._on_since_dt).total_seconds()
            if elapsed > 0:
                if self._max_session is not None:
                    elapsed = min(elapsed, max(0.0, self._max_session - self._session_booked))
                total_seconds += elapsed
        return total_seconds / 3600.0

    def evaluate(self, value: float) -> bool:
        """Evaluate whether runtime threshold is met."""
        return value >= self._target_hours

    @callback
    def _periodic_callback(self, _now: datetime) -> None:
        """Periodic callback to persist runtime every 5 minutes."""
        if self._on_since_dt is None:
            return
        now = dt_util.utcnow()
        state = self.hass.states.get(self.entity_id)
        if state is None or state.state in UNAVAILABLE_STATES:
            # Still no usable state after a restart: the restored anchor
            # carried the restart gap (a sensor that connects late), but
            # booking on every tick while the entity stays missing or
            # unavailable added hours nobody ran — for good if it never came
            # back (bug audit 2026-10-16, T6). Pause like a live "became
            # unavailable"; the first real ON state starts a new session.
            self._accumulate_elapsed(now)
            self._on_since_dt = None
            self._on_since = None
            self._session_booked = 0.0
            self._persist_runtime_soon()
            self._update_evaluation()
            return
        # Accumulate elapsed, reset window, persist
        self._accumulate_elapsed(now)
        self._on_since_dt = now
        self._on_since = now.isoformat()
        self._persist_runtime_soon()

        # Re-evaluate (runtime may have crossed threshold)
        self._update_evaluation()

        _LOGGER.debug(
            "Runtime trigger periodic persist: %s (accumulated=%.2fh)",
            self.entity_id,
            self._accumulated_seconds / 3600.0,
        )

    def _persist_runtime_soon(self) -> None:
        """Fire-and-forget persist, owned by the trigger (cancelled at teardown;
        the Store write itself happens synchronously at task start). Through
        the shared helper: a reading that arrives while Home Assistant boots
        is written once it has started, with the values of that moment. One
        that arrives while it shuts down is not written; the start time
        stored last lets the next setup book the gap."""
        self._persist_soon(self._persist_runtime)

    async def _persist_runtime(self) -> None:
        """Persist accumulated runtime and on_since to the Store."""
        data: dict[str, Any] = {
            "accumulated_seconds": self._accumulated_seconds,
            "on_since": self._on_since,
            "session_booked_seconds": self._session_booked,
        }
        await self._coordinator.async_persist_trigger_runtime(
            self._task_id,
            data,
            entity_id=self.entity_id,
        )

    def reset(self) -> None:
        """Reset accumulated runtime (called after maintenance completion)."""
        super().reset()
        self._accumulated_seconds = 0.0
        # A fresh start is a fresh session for the #149 cap too: the session
        # that ran up to the completion has been booked (and cleared), the
        # one starting now may book the cap again. Leaving the old booking in
        # place froze a still-ON entity at zero until it next turned off
        # (bug review 2026-09-04).
        self._session_booked = 0.0
        # If entity is currently ON, keep tracking from now (fresh start)
        if self._on_since_dt is not None:
            now = dt_util.utcnow()
            self._on_since_dt = now
            self._on_since = now.isoformat()
        self._persist_runtime_soon()
        if not self._recovered_since_reset:
            # The hours since the completion start at zero, which is the
            # normal side, and nothing says so before the target is reached
            # again: that firing was taken for the old one and dropped for
            # the completion cooldown (review 2026-12-06, H13).
            self._recovered_since_reset = True
            self._note_recovered()
        _LOGGER.debug(
            "Runtime trigger reset: %s (accumulated hours cleared)",
            self.entity_id,
        )

    # --- Properties for sensor attributes ---

    @property
    def accumulated_hours(self) -> float:
        """Return persisted accumulated hours (not including ongoing session)."""
        return self._accumulated_seconds / 3600.0

    @property
    def current_runtime_hours(self) -> float:
        """Return total runtime including ongoing session."""
        return self._get_current_runtime_hours()

    @property
    def remaining_hours(self) -> float:
        """Return hours remaining until trigger fires."""
        return max(0.0, self._target_hours - self._get_current_runtime_hours())
