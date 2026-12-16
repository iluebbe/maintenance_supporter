"""The object coordinator's bridge to the trigger entities.

What the task sensors and their triggers tell the coordinator and ask it: a
real edge, the post-completion cooldown, the live latch between refreshes,
whether an activation is already on record, the rebuild of a changed rule and
the trigger runtime that has to survive a restart.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Callable, Mapping
from typing import Any

from homeassistant.util import dt as dt_util

from .const import LIFECYCLE_HISTORY_TYPES, TRIGGER_COMPLETION_COOLDOWN_SECONDS, UNAVAILABLE_STATES, HistoryEntryType
from .coordinator_base import CoordinatorBase, TriggerRebuildHost
from .helpers.dates import parse_persisted_utc, stamp_instant
from .helpers.status import compute_live_status
from .models.maintenance_task import MaintenanceTask
from .models.task_result import TaskResult

# The coordinator's one logger, under the old module's name (see coordinator_base).
_LOGGER = logging.getLogger(f"{__package__}.coordinator")


# History entries that open or close a trigger "epoch": an activation, the
# cycle anchors, and a trigger config change (a new trigger announces anew).
_TRIGGER_EPOCH_TYPES = frozenset(
    {
        *LIFECYCLE_HISTORY_TYPES,
        HistoryEntryType.TRIGGERED,
        HistoryEntryType.TRIGGER_REMOVED,
        HistoryEntryType.TRIGGER_REPLACED,
    }
)


class TriggerBridgeMixin(CoordinatorBase):
    """What the trigger entities report to the coordinator and ask of it."""

    def note_trigger_edge(self, task_id: str, *, recovered: bool = True) -> None:
        """A trigger just latched on a REAL state edge — lift the post-completion
        cooldown for that task.

        The cooldown (``_recently_completed``, 10 min) exists so the fallback
        sweep does not re-activate a task off the still-low sensor value right
        after a completion; the event-driven trigger itself is reset on
        completion, so a new activation from it is a genuine edge. Without
        this, the refresh a flip now requests (#175) — and before that, any
        5-minute tick inside the window — wiped the fresh latch again.
        """
        # A re-activation right after a COMPLETION while the sensor never left
        # the triggering side (the user tapped Complete before refilling) is
        # not an edge; after a skip/reset it is (bug audit 2026-09-12).
        if not recovered and task_id in self._completion_cooldown:
            return
        self._recently_completed.pop(task_id, None)
        self._completion_cooldown.discard(task_id)

    def in_completion_cooldown(self, task_id: str) -> bool:
        """True while the task is inside its post-COMPLETION cooldown (not a
        skip/reset one) — a fresh trigger instance asks, so that its first
        activation is no edge either (BaseTrigger._evaluate_and_update)."""
        stamp = self._recently_completed.get(task_id)
        return (
            task_id in self._completion_cooldown
            and stamp is not None
            and time.monotonic() - stamp < TRIGGER_COMPLETION_COOLDOWN_SECONDS
        )

    def completion_cooldown_left(self, task_id: str) -> float:
        """Seconds left of the task's post-completion cooldown; 0 outside it."""
        stamp = self._recently_completed.get(task_id)
        if task_id not in self._completion_cooldown or stamp is None:
            return 0.0
        return max(0.0, TRIGGER_COMPLETION_COOLDOWN_SECONDS - (time.monotonic() - stamp))

    def _seed_cooldown_from_history(self, tasks: dict[str, MaintenanceTask]) -> None:
        """Re-create the post-completion cooldown from the history after a
        reload or restart: a task whose latest lifecycle entry is a
        completion younger than the cooldown window — and whose trigger has
        not been seen back on the normal side since (``trigger_cleared_at``,
        note_trigger_recovered) — gets the cooldown and its completion mark,
        exactly as ``complete_maintenance`` left it live. A skip / reset
        cooldown is not re-created: any activation lifts that one anyway,
        and a recovered trigger's next activation is a genuine edge."""
        now = dt_util.utcnow()
        now_mono = time.monotonic()
        for task_id, task in tasks.items():
            latest_ts = ""
            latest_type: str | None = None
            for entry in task.history:
                if not isinstance(entry, dict) or entry.get("type") not in LIFECYCLE_HISTORY_TYPES:
                    continue
                ts = entry.get("timestamp")
                if isinstance(ts, str) and stamp_instant(ts) >= stamp_instant(latest_ts):
                    latest_ts, latest_type = ts, entry.get("type")
            if latest_type != HistoryEntryType.COMPLETED or not latest_ts:
                continue
            stamp = stamp_instant(latest_ts)
            elapsed = (now - stamp).total_seconds()
            if not 0 <= elapsed < TRIGGER_COMPLETION_COOLDOWN_SECONDS:
                continue
            recovered = parse_persisted_utc(self._store.get_task_state(task_id).get("trigger_cleared_at"))
            if recovered is not None and recovered >= stamp:
                continue
            self._recently_completed.setdefault(task_id, now_mono - elapsed)
            self._completion_cooldown.add(task_id)

    def note_trigger_recovered(self, task_id: str) -> None:
        """After a completion / skip / reset the task's trigger saw its
        sensor on the normal side: a re-activation from now on is a real
        edge. Recorded like the end of an episode (persisted), so the
        cooldown seeded after a reload honours it too."""
        self._completion_cooldown.discard(task_id)
        self.note_trigger_cleared(task_id)

    def register_trigger_host(self, task_id: str, host: TriggerRebuildHost) -> Callable[[], None]:
        """The task sensor that runs the task's triggers; returns its
        unregistration (for the sensor's removal)."""
        self._trigger_hosts[task_id] = host

        def _unregister() -> None:
            if self._trigger_hosts.get(task_id) is host:
                del self._trigger_hosts[task_id]

        return _unregister

    async def async_rebuild_triggers(self, task_id: str) -> bool:
        """Set up the task's triggers again from its stored rule; False when
        no sensor runs them (disabled in the registry, not added yet): the
        caller reloads the object then."""
        host = self._trigger_hosts.get(task_id)
        if host is None:
            return False
        await host.async_rebuild_triggers()
        return True

    def note_live_trigger_state(self, task_id: str, active: bool, current_value: float | None) -> None:
        """The task sensor's live trigger latch changed (a trigger flip, or a
        reset after complete/skip/reset). Numbered, so a refresh can tell
        which flips happened after it restored the latch."""
        self._trigger_seq += 1
        self._live_trigger_flips[task_id] = (self._trigger_seq, active, current_value)
        # The live trigger has spoken: no latch from the record or the sweep
        # is left to settle (_evaluate_trigger_fallback).
        self._compound_trigger_seeds.discard(task_id)
        self._unheld_sweep_latches.discard(task_id)

    def holds_trigger_seed(self, task_id: str) -> bool:
        """Whether the first refresh took the compound task's latch from the
        record and its live trigger has not spoken since."""
        return task_id in self._compound_trigger_seeds

    def _overlay_live_trigger_flips(self, task_results: dict[str, TaskResult], seen: dict[str, int]) -> None:
        """Apply the flips that landed after the refresh restored each task's
        latch, and recompute that task's status from the result (the status
        twin). An activation inside the post-completion cooldown is not
        applied — the same rule as the restore at the top of the refresh."""
        for task_id, (seq, active, value) in self._live_trigger_flips.items():
            task_result = task_results.get(task_id)
            if task_result is None or task_id not in seen or seq <= seen[task_id]:
                continue
            if active and task_id in self._recently_completed:
                continue
            task_result.trigger_active = active
            task_result.trigger_current_value = value
            task_result.status = compute_live_status(task_result)

    def _trigger_has_reading(self, entity_ids: list[str]) -> bool:
        """Whether at least one of a trigger's entities has a state at all
        (exists, and is not unavailable / unknown)."""
        for entity_id in entity_ids:
            state = self.hass.states.get(entity_id)
            if state is not None and state.state not in UNAVAILABLE_STATES:
                return True
        return False

    def note_trigger_cleared(self, task_id: str) -> None:
        """The task's trigger episode ended (every entity back in range).
        Persisted, so :meth:`trigger_already_announced` sees the episode
        closed after a restart: a NEW episode that began while Home Assistant
        was down used to read as the old one and was only repainted — no
        history entry, no event (bug audit 2026-09-27, R SCH-10)."""
        self._store.update_task_state(task_id, trigger_cleared_at=dt_util.utcnow().isoformat())
        self._store.async_delay_save()

    def trigger_already_announced(self, task_id: str) -> bool:
        """True when the task's latest trigger/lifecycle history entry is a
        TRIGGERED one: its activation is on record and nothing (completion,
        skip, reset, a trigger change) has closed it since. A trigger that
        re-latches on its first evaluation after a restart or reload then only
        repaints (BaseTrigger._restore_activation; bug audit 2026-09-26,
        SCH-10). Latest by timestamp — string compare like the history-edit
        reconciliation — with later list entries winning ties."""
        return self.announced_activation(task_id) is not None

    def announced_activation(self, task_id: str) -> Mapping[str, Any] | None:
        """The TRIGGERED history entry of the task's open activation (see
        :meth:`trigger_already_announced`), or None."""
        task = self.merged_task(task_id) or {}
        latest: Mapping[str, Any] | None = None
        latest_ts = ""

        for entry in task.get("history") or []:
            if not isinstance(entry, dict) or entry.get("type") not in _TRIGGER_EPOCH_TYPES:
                continue
            ts = str(entry.get("timestamp") or "")
            if stamp_instant(ts) >= stamp_instant(latest_ts):
                latest, latest_ts = entry, ts
        if latest is None or latest.get("type") != HistoryEntryType.TRIGGERED:
            return None
        # A recovery recorded after that activation closed the episode
        # (note_trigger_cleared) — compared as instants, the two stamps come
        # from different clocks' ISO forms.
        cleared = parse_persisted_utc(self._store.get_task_state(task_id).get("trigger_cleared_at"))
        if cleared is None or parse_persisted_utc(latest_ts) is None or cleared < stamp_instant(latest_ts):
            return latest
        return None

    async def async_persist_trigger_runtime(
        self,
        task_id: str,
        runtime_data: dict[str, Any],
        entity_id: str | None = None,
        *,
        immediate: bool = False,
    ) -> None:
        """Persist trigger runtime values.

        This is called by triggers to save values that must survive restarts.

        When *entity_id* is provided the data is stored per-entity under
        ``trigger_runtime[entity_id]``.  When *entity_id* is ``None`` the
        legacy flat storage is used for backwards compatibility.
        """
        # Runtime state → per-entry Store file (debounced). Per-entity under
        # trigger_runtime[entity_id]; the legacy flat call (entity_id is None)
        # stores under a synthetic "_flat" key.
        self._store.set_trigger_runtime(task_id, entity_id or "_flat", runtime_data)
        if immediate:
            await self._store.async_save()
        else:
            self._store.async_delay_save()

        _LOGGER.debug(
            "Persisted trigger runtime data for task %s (entity=%s): %s",
            task_id,
            entity_id or "flat",
            runtime_data,
        )
