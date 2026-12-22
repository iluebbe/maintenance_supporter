"""State change trigger for maintenance tasks."""

from __future__ import annotations

import logging
from collections.abc import Mapping
from datetime import datetime
from typing import TYPE_CHECKING, Any

from homeassistant.const import STATE_UNKNOWN
from homeassistant.core import Event, HomeAssistant, State, callback
from homeassistant.helpers.event import (
    EventStateChangedData,
    async_track_state_change_event,
)
from homeassistant.util import dt as dt_util

from ...const import CONF_TRIGGER_HOLD_UNTIL_DONE, HISTORY_DETAIL_CHARS, UNAVAILABLE_STATES
from ...helpers.managed_timer import ManagedTimer
from ...helpers.state_match import between_selected, norm_state, state_set, watched_text

if TYPE_CHECKING:
    from .base_trigger import TriggerHost

from ...helpers.dates import parse_persisted_utc
from .base_trigger import BaseTrigger, update_versions

_LOGGER = logging.getLogger(__name__)


class StateChangeTrigger(BaseTrigger):
    """Trigger that activates after counting state transitions.

    Counts transitions matching from_state -> to_state pattern.
    Triggers when count reaches target_changes.

    Each side names one state, several, or none (any state). A transition
    counts when the old state is one of the From states and the new state is
    one of the To states. With only one side given, a move between two of its
    states does not count (#167 follow-up): "to error or stuck" fires from
    any other state into one of the two, never from error to stuck, and
    recovers on the way out of both.
    """

    # Setup saw no usable state -> reconcile on the first real one (#131).
    # Class default so hand-built test instances inherit it.
    _needs_latch_reconcile: bool = False
    # #136 hold-window state — class defaults for the same reason.
    _for_minutes: int = 0
    _pending_state: str | None = None
    _pending_since: str | None = None
    _interrupted_pending: str | None = None
    # The state the entity left for the one waiting out the hold window, and
    # the transition the last counted change was (for the history entry).
    _pending_from: str | None = None
    _counted_transition: tuple[str | None, str] | None = None
    # The last real state on record from before this instance (#254).
    _restored_last_state: str | None = None

    def __init__(
        self,
        hass: HomeAssistant,
        entity: TriggerHost,
        trigger_config: dict[str, Any],
    ) -> None:
        """Initialize state change trigger."""
        super().__init__(hass, entity, trigger_config)

        # Case-insensitive matching, like RuntimeTrigger's on_states: the
        # options flow lowercases these on save while the panel keeps the
        # user's casing, and HA states themselves can be capitalized
        # (input_select "Home") — normalizing BOTH sides at compare time is
        # the only variant that works for every surface combination.
        # One state (the plain string), several (a list) or any (None) on
        # each side: helpers/state_match.
        self._from_states: frozenset[str] | None = state_set(trigger_config.get("trigger_from_state"))
        self._to_states: frozenset[str] | None = state_set(trigger_config.get("trigger_to_state"))
        self._target_changes: int = trigger_config.get("trigger_target_changes", 1)
        # D#229: a single-shot latch that does NOT recover when the entity
        # leaves its alert state — the washer's "finished" lasts a minute, the
        # laundry stays in until someone empties it. Only completing, skipping
        # or resetting the task (reset()) ends it; the persisted change count
        # carries it across restarts like any latch.
        self._hold_until_done: bool = bool(trigger_config.get(CONF_TRIGGER_HOLD_UNTIL_DONE)) and self._target_changes == 1
        # Restore persisted change count from config, default to 0
        self._change_count: int = trigger_config.get("trigger_change_count", 0)
        self._current_value = float(self._change_count)
        self._last_state: str | None = None
        self._needs_latch_reconcile = False

        # #136: a transition only counts once the NEW state has HELD for this
        # long. 0 (the default) counts immediately — deliberately, because some
        # sensors express a real event only as a brief pulse; the filter is an
        # opt-in for the flappy ones. Applies to BOTH modes: the single-shot
        # alarm latch (target_changes == 1, the reporter's vacuum problem
        # sensors glitching for seconds at night) and the cycle counter
        # (a flicker is not a wash cycle).
        self._for_minutes: int = int(trigger_config.get("trigger_for_minutes", 0) or 0)
        self._hold_timer = ManagedTimer(hass, f"StateChangeTrigger:{self.entity_id}:hold")
        # A window cut short by an unavailability blip — the only case that
        # may re-open on recovery (see _handle_state_transition).
        self._interrupted_pending: str | None = None
        # The state currently waiting out the hold window (None = no window).
        self._pending_state: str | None = None
        self._pending_since: str | None = None
        # Persisted pending window from before a restart (consumed in setup).
        self._restored_pending_state: str | None = trigger_config.get("trigger_state_pending_state")
        self._restored_pending_dt: datetime | None = parse_persisted_utc(trigger_config.get("trigger_state_pending_since"))
        if self._restored_pending_dt is None:
            self._restored_pending_state = None
        # The last real state the rule saw before a restart (consumed by
        # _settle_on): a change made while nothing watched counts (#254).
        self._restored_last_state = trigger_config.get("trigger_state_last_state")

    def _in_alert_state(self, state: str | None) -> bool | None:
        """Whether *state* is the latch's ALERT state (#167).

        A single-shot trigger (target_changes == 1) is a latch that recovers
        when the entity leaves its alert state. What "alert" means follows
        the configured pattern:

        - To-state set: alert == the To-state (leaving it recovers). With
          several To-states: any of them, so a move from one to another
          recovers nothing and leaving them all does.
        - Only a From-state set ("from ok to any" — a dock/error sensor with
          a dozen fault states): alert == anything BUT the From-state, so the
          latch recovers when the entity returns to it (to any of them, with
          several). Before #167 the
          recovery was hard-wired to the To-state and such a latch never
          cleared — although the dialog offers both fields as optional and
          auto-complete-on-recovery right next to them.
        - Neither set: no latch semantics (None) — a pure change counter.
        """
        if self._to_states is not None:
            return norm_state(state) in self._to_states
        if self._from_states is not None:
            return norm_state(state) not in self._from_states
        return None

    def _watched(self, state: State) -> str:
        """The text the rule compares. Without a To side, an attribute that is
        not there says nothing, like an unavailable entity: a thermostat that
        is off leaves its action out, and "from idle to anything" fired (bug
        round 2026-12-22, F3). With one, the entity left it."""
        text = watched_text(state, self.attribute)
        return STATE_UNKNOWN if not text and self.attribute and self._to_states is None else text

    async def async_setup(self) -> None:
        """Set up state change trigger.

        IMPORTANT: The listener is ALWAYS registered, even when the entity does
        not exist yet.  HA fires a state_change event when an entity first
        appears (old_state=None), so the trigger will self-heal automatically.
        """
        state = self.hass.states.get(self.entity_id)
        if state is None or self._watched(state) in UNAVAILABLE_STATES:
            # No USABLE state yet — the #131 family: trigger setup races both
            # the entity's registration AND its device readiness (a Zigbee /
            # Z-Wave problem sensor restores as unavailable long before it
            # reports). "unavailable" must never read as "recovered" — it
            # used to quietly clear a single-shot latch right here. Register
            # the listener and defer the latch reconciliation to the first
            # real state.
            self._needs_latch_reconcile = True
            _LOGGER.info(
                "Trigger entity %s not ready at setup (state=%s) — listener registered, latch check deferred",
                self.entity_id,
                state.state if state else "missing",
            )
            self._unsub_listener = async_track_state_change_event(self.hass, [self.entity_id], self._handle_state_transition)
            return

        self._settle_on(self._watched(state))

        # Register state change listener (override base: we handle events differently)
        self._unsub_listener = async_track_state_change_event(self.hass, [self.entity_id], self._handle_state_transition)

        _LOGGER.debug(
            "State change trigger setup: %s (target=%d, count=%d, from=%s, to=%s)",
            self.entity_id,
            self._target_changes,
            self._change_count,
            sorted(self._from_states) if self._from_states is not None else None,
            sorted(self._to_states) if self._to_states is not None else None,
        )

    def _reconcile_persisted_latch(self, live_state: str) -> None:
        """Align the persisted change-count latch with the LIVE entity state.

        Runs at setup when the entity already exists, and again when the
        entity first APPEARS (issue #131): trigger setup races HA's state
        restoration, so a source that restores later kept a stale latch —
        a problem sensor still on read OK, and a single-shot alarm that had
        recovered while we were down stayed triggered.

        A single-shot state alarm (target_changes == 1) whose entity is no
        longer in its alert state is cleared QUIETLY — the recovery
        transition was never observed, so we must NOT auto-complete for it
        here (that path only runs on a live off event, guarded against
        double-count) — unless an update entity's installed version proves
        the install (:meth:`_installed_while_down`). Otherwise the latch is
        restored and repainted, and so
        is a latch held until done (D#229), whatever the entity reads now.
        """
        if self._change_count < self._target_changes:
            return
        if self._target_changes == 1 and not self._hold_until_done and self._in_alert_state(live_state) is False:
            installed = self._installed_while_down()
            self._change_count = 0
            self._current_value = 0.0
            self._triggered = False
            self._persist_runtime_soon()
            if installed:
                # An update installed while Home Assistant was down (a Core
                # or OS update restarts it) left its proof: the installed
                # version moved since the rule fired. Its rule ends as on a
                # live install, recorded as done when it says so; the quiet
                # clear left nothing in the history and the trace cycle open
                # (bug audit 2026-11-08, T8-3).
                self._on_trigger_deactivated(0.0)
                return
            self.entity.async_update_trigger_state(
                is_triggered=False,
                current_value=0.0,
                trigger_entity_id=self.entity_id,
            )
        else:
            self._triggered = True
            self.entity.async_update_trigger_state(
                is_triggered=True,
                current_value=float(self._change_count),
                trigger_entity_id=self.entity_id,
            )

    def _settle_on(self, live_state: str) -> None:
        """Line the restored runtime up with the first real state this
        instance sees: the persisted latch (#131), a hold window open at the
        restart (#136) and a change made while nothing watched (#254)."""
        before = self._restored_last_state if self._restored_last_state is not None else self._last_state
        self._restored_last_state = None
        self._last_state = live_state
        self._reconcile_persisted_latch(live_state)
        self._resume_pending_window(live_state)
        self._count_missed_transition(before, live_state)

    def _count_missed_transition(self, before: str | None, live_state: str) -> None:
        """Count a matching change the entity made while Home Assistant was
        down (#254). The setup only read the live state, so a washer's drum
        clean reminder that went on during a restart was no transition: the
        task stayed OK for days while its sensor read on. *before* is the
        last real state on record; a state that already read so before the
        restart (a task completed while its sensor still read on) changes
        nothing. A hold window starts now: how long the state held while
        nothing watched is unknown."""
        if before == live_state:
            return
        if before is None or self._pending_state is not None or not self._transition_matches(before, live_state):
            # Only the state on record moved.
            self._persist_runtime_soon()
            return
        if self._for_minutes > 0:
            self._pending_from = before
            self._start_pending(live_state)
        else:
            self._commit_transition(live_state, before)

    def _transition_matches(self, old: str | None, new: str) -> bool:
        """Whether *old* → *new* is the configured pattern (either side unset
        matches any state). With only one side given, a move between two of
        its states is none: "to error or stuck" is entering the two, and
        "from off or standby" leaving them."""
        if self._from_states is not None and norm_state(old) not in self._from_states:
            return False
        if self._to_states is not None and norm_state(new) not in self._to_states:
            return False
        one_sided = self._to_states if self._from_states is None else self._from_states if self._to_states is None else None
        return one_sided is None or not between_selected(one_sided, old, new)

    def _stays_in_alert(self, before: str | None, after: str) -> bool:
        """Whether both states are among those the rule waits for: two of the
        To-states or, with a From side alone ("from ok to anything"), two
        that are not on it. A fault that changes its name is still a fault
        (bug audit 2026-12-22, T8)."""
        return self._in_alert_state(before) is True and self._in_alert_state(after) is True

    def _still_holds(self, pending: str, live: str) -> bool:
        """Whether the state a hold window waits on still holds: the entity
        reads it, or moved on to another the rule waits for."""
        return norm_state(live) == norm_state(pending) or self._stays_in_alert(pending, live)

    def _installed_while_down(self) -> bool:
        """Whether an update entity's installed version differs from the one
        its rule's open firing recorded (``trigger_change``). Class lookup
        like :meth:`_already_announced`."""
        if not self.entity_id.startswith("update."):
            return False
        lookup = getattr(type(self._coordinator), "announced_activation", None)
        fired = lookup(self._coordinator, self._task_id) if callable(lookup) else None
        change = fired.get("trigger_change") if isinstance(fired, Mapping) else None
        before = change.get("installed") if isinstance(change, Mapping) else None
        now = update_versions(self.hass.states.get(self.entity_id)).get("installed")
        return bool(before and now and before != now)

    def _resume_pending_window(self, live_state: str) -> None:
        """Resume (or discard) a hold window persisted before a restart (#136).

        Mirrors the threshold trigger's exceeded-since recovery: the wall-clock
        anchor survives the restart, so a state that kept holding through the
        downtime commits immediately once the window has fully elapsed, and
        otherwise the timer resumes with the remaining duration. A live state
        that no longer matches the anchored one discards the window.
        """
        restored_state, restored_dt = self._restored_pending_state, self._restored_pending_dt
        self._restored_pending_state = None
        self._restored_pending_dt = None
        if self._for_minutes <= 0 or restored_dt is None or restored_state is None or self._triggered:
            return
        if not self._still_holds(restored_state, live_state):
            self._persist_runtime_soon()
            return
        if norm_state(live_state) != norm_state(restored_state):
            # It went on to another state the rule waits for while nothing watched.
            restored_state = live_state
        elapsed = (dt_util.utcnow() - restored_dt).total_seconds()
        if elapsed >= self._for_minutes * 60:
            _LOGGER.debug(
                "State hold recovery: elapsed %.0fs >= %ds, committing immediately: %s",
                elapsed,
                self._for_minutes * 60,
                self.entity_id,
            )
            self._commit_transition(live_state, None)
            return
        self._pending_state = restored_state
        self._pending_since = restored_dt.isoformat()
        remaining = max(self._for_minutes * 60 - elapsed, 0)
        _LOGGER.debug("State hold recovery: %.0fs remaining: %s", remaining, self.entity_id)
        self._start_hold_timer(remaining_seconds=remaining)

    def _start_pending(self, new_val: str) -> None:
        """(Re)open the hold window for *new_val* — commits when the timer fires."""
        self._hold_timer.cancel()
        self._pending_state = new_val
        self._pending_since = dt_util.utcnow().isoformat()
        self._persist_runtime_soon()
        self._start_hold_timer()

    def _start_hold_timer(self, remaining_seconds: float | None = None) -> None:
        duration = remaining_seconds if remaining_seconds is not None else self._for_minutes * 60
        self._hold_timer.schedule(duration, self._hold_timer_fired)

    @callback
    def _hold_timer_fired(self, _now: datetime) -> None:
        pending = self._pending_state
        self._pending_state = None
        self._pending_since = None
        if pending is None:
            return
        # Safety net: only commit while the state still holds.
        live = self.hass.states.get(self.entity_id)
        if live is None or not self._still_holds(pending, self._watched(live)):
            self._persist_runtime_soon()
            return
        _LOGGER.debug(
            "State hold timer fired: %s held %r for %d min",
            self.entity_id,
            pending,
            self._for_minutes,
        )
        self._commit_transition(pending, self._pending_from)

    def _clear_pending(self) -> None:
        """Abandon the hold window (state moved on before it elapsed)."""
        if self._pending_state is None and not self._hold_timer.pending:
            return
        self._hold_timer.cancel()
        self._pending_state = None
        self._pending_since = None
        self._persist_runtime_soon()

    def _commit_transition(self, new_val: str, old_val: str | None) -> None:
        """Count one matching transition (immediately, or after its hold)."""
        self._pending_state = None
        self._pending_since = None
        self._change_count += 1
        self._current_value = float(self._change_count)
        self._counted_transition = (old_val if old_val not in UNAVAILABLE_STATES else None, new_val)
        self._persist_runtime_soon()
        _LOGGER.debug(
            "State change counted: %s (%s -> %s) count=%d/%d",
            self.entity_id,
            old_val if old_val is not None else "<held>",
            new_val,
            self._change_count,
            self._target_changes,
        )

        was_triggered = self._triggered
        is_triggered = self._change_count >= self._target_changes
        self._triggered = is_triggered

        # A counted transition is a real edge: the entity was on the normal
        # side right before it. Reported like the base trigger's recovery
        # after a reset, which this trigger never went through — a new episode
        # right after a completion stayed hidden behind the post-completion
        # cooldown for its ten minutes, while the history already said
        # "triggered" (found live with D#229).
        if not self._recovered_since_reset:
            self._note_recovered()
            self._recovered_since_reset = True

        if is_triggered and not was_triggered:
            self._on_trigger_activated(float(self._change_count))
        elif not is_triggered and was_triggered:
            self._on_trigger_deactivated(float(self._change_count))

    @callback
    def _handle_state_transition(self, event: Event[EventStateChangedData]) -> None:
        """Handle state transition and count matching changes."""
        old_state = event.data.get("old_state")
        new_state = event.data.get("new_state")

        if new_state is None:
            # Entity removed from state machine
            return

        new_val = self._watched(new_state)

        # Entity appeared for the first time (old_state=None)
        if old_state is None:
            _LOGGER.info(
                "Trigger entity %s appeared in state machine (state=%s)",
                self.entity_id,
                new_val,
            )
            self._logged_unavailable = False
            # Capture initial state but don't count as a transition — and
            # reconcile the persisted latch against it (issue #131): when the
            # entity restores AFTER our setup, this appearance is the first
            # moment the latch can be checked against reality.
            if new_val not in UNAVAILABLE_STATES:
                self._needs_latch_reconcile = False
                # The hold window open at the restart resumes here too: only
                # an entity ready at setup got it back, so a late Zigbee /
                # Z-Wave sensor never counted a state that kept holding, and
                # the stale window stayed in the Store (bug audit 2026-10-17,
                # T-6).
                self._settle_on(new_val)
            return

        old_val = self._watched(old_state)

        # Handle unavailable/unknown with log-once pattern
        if new_val in UNAVAILABLE_STATES:
            # #136: an unavailability blip is not "the state held" — abandon
            # the hold window, but REMEMBER it: only a window that was
            # actually running may re-open when the entity comes back (else a
            # blip on a long-settled state would count a phantom transition).
            if self._pending_state is not None:
                self._interrupted_pending = self._pending_state
            self._clear_pending()
            if not self._logged_unavailable:
                _LOGGER.log(
                    # An attribute alone that is left out is nothing to warn about.
                    logging.WARNING if new_state.state in UNAVAILABLE_STATES else logging.DEBUG,
                    "Trigger entity %s became %s",
                    self.entity_id,
                    new_val,
                )
                self._logged_unavailable = True
            return

        # Entity is back to a valid state
        if self._logged_unavailable:
            _LOGGER.info(
                "Trigger entity %s is available again (state=%s)",
                self.entity_id,
                new_val,
            )
            self._logged_unavailable = False
            # #136: a window was running when the blip hit and the state came
            # back unchanged — restart it (fresh clock; the normal transition
            # path below cannot, because effective_old equals new_val here).
            interrupted = self._interrupted_pending
            self._interrupted_pending = None
            if (
                self._for_minutes > 0
                and not self._triggered
                and self._pending_state is None
                and interrupted is not None
                and self._still_holds(interrupted, new_val)
            ):
                self._start_pending(new_val)

        # First REAL state after a setup that saw none/unavailable (#131
        # family): reconcile the persisted latch against it instead of
        # counting the restore as a transition. Mid-run unavailability
        # glitches never set the flag, so their observed recovery still goes
        # through the normal transition/auto-complete path below.
        if self._needs_latch_reconcile:
            self._needs_latch_reconcile = False
            self._settle_on(new_val)
            return

        # Use _last_state as fallback when old_val is unavailable/unknown
        effective_old = old_val
        if old_val in UNAVAILABLE_STATES and self._last_state is not None:
            effective_old = self._last_state

        # #136: any real state movement means the previous state did NOT hold
        # — abandon a running hold window (a matching transition right below
        # opens a fresh one) and invalidate a blip-interruption marker.
        if effective_old != new_val:
            self._interrupted_pending = None
            if (
                self._pending_state is not None
                and self._stays_in_alert(effective_old, new_val)
                and not self._transition_matches(effective_old, new_val)
            ):
                # From one state the rule waits for to another: the entity
                # stayed among them, so the window runs on (and the
                # count, once it is over, names the state it ended in).
                if self._pending_state != new_val:
                    self._pending_state = new_val
                    self._persist_runtime_soon()
            else:
                self._clear_pending()

        if self._transition_matches(effective_old, new_val) and effective_old != new_val:
            if self._for_minutes > 0:
                # #136: the transition only counts once new_val has held.
                self._pending_from = effective_old
                self._start_pending(new_val)
            else:
                self._commit_transition(new_val, effective_old)

        # Latch recovery: a single-shot state alarm (target_changes == 1 — an
        # adopted problem sensor or an appliance event) clears when the entity
        # leaves its alert state (see _in_alert_state for what that means on
        # a from-only pattern, #167). Reset the counter so the next
        # occurrence can fire again, and run the deactivation path — which
        # auto-completes on recovery when opted in. Multi-count triggers keep
        # accumulating and only reset on manual completion, so they are
        # untouched here, and so is a latch held until done (D#229).
        elif self._target_changes == 1 and self._triggered and not self._hold_until_done and self._in_alert_state(new_val) is False:
            self._change_count = 0
            self._current_value = 0.0
            self._persist_runtime_soon()
            self._triggered = False
            self._on_trigger_deactivated(0.0)

        if new_val != self._last_state:
            self._last_state = new_val
            # On record for the next start (#254).
            self._persist_runtime_soon()

    def _recovery_reading(self, value: float) -> float | None:
        """The value is the reset change count, not a reading — the
        auto-completion's note said "sensor recovered (0)"."""
        return None

    def _trigger_change(self) -> dict[str, str] | None:
        """The transition the firing counted ("off" → "on"), with an update
        entity's versions: the trigger value is only the change count, and
        the history said "Trigger value: 1". And which sensor it was: a rule
        on nine devices said "8.51 available" twice, for two of them."""
        if self._counted_transition is None:
            return None
        old, new = self._counted_transition
        change = {"to": new[:HISTORY_DETAIL_CHARS], "entity": self.entity_id}
        if old is not None:
            change["from"] = old[:HISTORY_DETAIL_CHARS]
        change.update(update_versions(self.hass.states.get(self.entity_id)))
        return change

    def _cleared_detail(self, value: float) -> dict[str, Any]:
        """The state the entity is in now (or the attribute the rule reads),
        instead of the reset count."""
        live = self.hass.states.get(self.entity_id)
        detail: dict[str, Any] = {"entity": self.entity_id}
        if live is not None:
            detail["state"] = self._watched(live)[:HISTORY_DETAIL_CHARS]
        detail.update(update_versions(live))
        return detail

    def _completion_change(self, trace: Mapping[str, Any]) -> dict[str, str] | None:
        """What the automatic completion records about the recovery: the
        sensor, the state it went back to and an update entity's versions
        (the trace's own words, ``_cleared_detail``)."""
        return {k: v for k, v in trace.items() if isinstance(v, str)} or None

    def evaluate(self, value: float) -> bool:
        """Evaluate is handled by _handle_state_transition directly."""
        # State change triggers use event-driven evaluation only
        return self._triggered

    @property
    def change_count(self) -> int:
        """Return the current change count."""
        return self._change_count

    def reset_count(self) -> None:
        """Reset the change counter (after maintenance)."""
        self._change_count = 0
        self._current_value = 0.0
        self._persist_runtime_soon()
        _LOGGER.debug("State change counter reset: %s", self.entity_id)

    def _persist_runtime_soon(self) -> None:
        self._persist_soon(self._persist_runtime)

    async def _persist_runtime(self) -> None:
        """Persist the full runtime dict (count, hold window, last real
        state) to the Store.

        Always the COMPLETE dict: set_trigger_runtime replaces per-entity
        state wholesale, so a partial write would drop the other half.
        """
        data: dict[str, Any] = {"change_count": self._change_count}
        last = self._last_state if self._last_state is not None else self._restored_last_state
        if last is not None:
            data["last_state"] = last
        if self._pending_since is not None and self._pending_state is not None:
            data["pending_since"] = self._pending_since
            data["pending_state"] = self._pending_state
        await self._coordinator.async_persist_trigger_runtime(
            self._task_id,
            data,
            entity_id=self.entity_id,
        )

    async def async_teardown(self) -> None:
        """Clean up the hold timer on teardown."""
        self._hold_timer.close()
        await super().async_teardown()

    def reset(self) -> None:
        """Reset trigger, counter and any running hold window."""
        super().reset()
        self._hold_timer.cancel()
        self._pending_state = None
        self._pending_since = None
        self._interrupted_pending = None
        self.reset_count()
