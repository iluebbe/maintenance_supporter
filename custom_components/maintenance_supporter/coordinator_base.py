"""What every part of the object coordinator shares: its state and the task accessors.

``MaintenanceCoordinator`` (``coordinator.py``) is assembled from three parts
on :class:`CoordinatorBase`:

- ``coordinator_refresh.py``: the refresh and status engine,
- ``coordinator_lifecycle.py``: what a person or an automation does to a task,
- ``coordinator_triggers.py``: the bridge to the trigger entities.

Here live the constructor with every attribute, the merged task snapshot and
its write (``_get_merged_tasks_data`` / ``_persist_dynamic_state`` /
``_persist_and_signal_task_change``), the immediate refresh and the small
checks more than one part calls. A method belongs here once two parts need
it. The one dependency between parts: the refresh engine reads the trigger
bridge (``RefreshMixin`` inherits ``TriggerBridgeMixin``); the lifecycle part
and the trigger bridge know only this base.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Mapping
from datetime import timedelta
from typing import TYPE_CHECKING, Any, Protocol

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from homeassistant.util import dt as dt_util

from .const import (
    BUDGET_CACHE_KEY,
    CONF_OBJECT,
    CONF_TASKS,
    DEFAULT_UPDATE_INTERVAL_MINUTES,
    DOMAIN,
    MANUAL_COMPLETION_DEDUP_SECONDS,
    SIGNAL_TASK_RESET,
)
from .helpers.aggregate import task_sensor_entity_id as aggregate_task_sensor_entity_id
from .helpers.budget import compute_spend
from .helpers.coordinator_data import task_results
from .helpers.global_options import is_schedule_time_enabled
from .helpers.pause import is_task_inert
from .helpers.prediction_cache import PredictionCache
from .helpers.schedule import KIND_INTERVAL, KIND_MANUAL, Schedule
from .models.maintenance_object import MaintenanceObject
from .models.maintenance_task import MaintenanceTask
from .models.task_result import CoordinatorData, TaskResult
from .storage import MaintenanceStore

if TYPE_CHECKING:
    from .calendar import MaintenanceCalendar
    from .models.shapes import StoredTask
    from .todo import MaintenanceTodoList

# One logger for all parts of the coordinator, under the name the single
# module had before its split: a logger level or a log filter set for
# ``custom_components.maintenance_supporter.coordinator`` keeps its lines.
_LOGGER = logging.getLogger(f"{__package__}.coordinator")


def _double_tap_age(stamp: float | None) -> float | None:
    """Seconds since a completion / skip / backfill stamped at ``stamp``
    (monotonic) while that is inside the double-tap window — a second tap of
    the same real-world action; None outside it. Its three checks and the
    prune each did the maths."""
    if stamp is None:
        return None
    age = time.monotonic() - stamp
    return age if age < MANUAL_COMPLETION_DEDUP_SECONDS else None


def _takes_day_suggestion(schedule: Schedule) -> bool:
    """True when a suggested interval IN DAYS can be applied to the schedule:
    a plain day interval, or no recurrence yet (a sensor task without a
    safety interval). A weeks/months/years interval or a calendar kind has
    no day count to overwrite — applying "20 days" turned a 6-month task into
    a 20-day one, and the sensor-prediction urgency compared the threshold
    against the raw count 6 (bug audit 2026-09-26, DRY BR-A3)."""
    return schedule.kind == KIND_MANUAL or (schedule.kind == KIND_INTERVAL and (schedule.unit or "days") == "days")


class TriggerRebuildHost(Protocol):
    """The task sensor as the coordinator rebuilds its triggers."""

    async def async_rebuild_triggers(self) -> None: ...


class CoordinatorBase(DataUpdateCoordinator[CoordinatorData]):
    """State and shared accessors of the coordinator of one maintenance object."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, store: MaintenanceStore) -> None:
        """Initialize the coordinator.

        A per-entry :class:`MaintenanceStore` is always provided (created in
        async_setup_entry). Dynamic task state — last_performed, history,
        adaptive_config and all trigger runtime (change_count,
        accumulated_seconds, on_since, baseline_value) — lives in that Store,
        never in ConfigEntry.data. `trigger_config["_trigger_state"]` is only a
        transient read-model reconstructed by MaintenanceStore.merge_task_data.
        """
        super().__init__(
            hass,
            _LOGGER,
            name=f"Maintenance Supporter ({entry.title})",
            update_interval=timedelta(minutes=DEFAULT_UPDATE_INTERVAL_MINUTES),
        )
        self.entry = entry
        self._store = store
        self._calendar_entity: MaintenanceCalendar | None = None
        self._todo_entity: MaintenanceTodoList | None = None
        self._previous_statuses: dict[str, str] = {}  # task_id -> status

        # Trigger completion cooldown tracking
        self._recently_completed: dict[str, float] = {}  # task_id -> monotonic timestamp
        # #187: set by async_refresh_now so the next refresh refetches this
        # object's calendar entities regardless of the cache age.
        self._calendar_refresh_forced = False
        # Which of those cooldowns came from a COMPLETION (not a skip/reset):
        # only those require the sensor to recover before a re-activation
        # counts as a new edge (bug audit 2026-09-12).
        self._completion_cooldown: set[str] = set()
        # Manual completions only — the double-tap dedup window (journey M1).
        self._recent_manual_completions: dict[str, float] = {}
        # Skips get the same window: two phones tapping a reminder's Skip
        # skipped two occurrences of a planned / calendar task (C-G).
        self._recent_skips: dict[str, float] = {}
        # A9-4: what a coordinator before this one (a reload ago) recorded
        # inside the window, the history says (_recorded_tap_age).
        self._started_at = dt_util.utcnow()
        # Backdated completions (explicit completed_at) get their OWN dedup,
        # keyed by (task_id, timestamp): a double-submitted backfill wrote two
        # identical history entries and consumed parts/budget twice (bug audit
        # 2026-08-22). Distinct timestamps stay unguarded on purpose — a user
        # backfilling several past days in a row is legitimate.
        self._recent_backfills: dict[tuple[str, str], float] = {}

        # Trigger entity availability tracking
        self._startup_time: float = time.monotonic()
        self._entity_missing_refresh_count: dict[str, int] = {}  # task_id -> count
        self._entity_unavailable_logged: dict[str, bool] = {}  # task_id -> logged?
        # (task_id, stage) whose analysis failure was already logged loudly —
        # the first one is a warning, repeats on later refreshes stay debug.
        self._analysis_failures_logged: set[tuple[str, str]] = set()
        self._trigger_entity_states: dict[str, str] = {}  # task_id -> TriggerEntityState
        # Live trigger latch as the sensor entities last reported it:
        # task_id -> (sequence, active, current value). See
        # note_live_trigger_state / _overlay_live_trigger_flips.
        self._trigger_seq = 0
        self._live_trigger_flips: dict[str, tuple[int, bool, float | None]] = {}
        # Compound tasks whose latch the first refresh took from the record
        # until their live trigger speaks (_evaluate_trigger_fallback), and
        # latches the sweep made while the task had not been seen on the
        # normal side since it was done: no new episode, so not held.
        self._compound_trigger_seeds: set[str] = set()
        self._unheld_sweep_latches: set[str] = set()
        # The task sensors that run each task's triggers: a changed sensor
        # rule is rebuilt on its sensor instead of reloading the object
        # (helpers/task_apply).
        self._trigger_hosts: dict[str, TriggerRebuildHost] = {}
        # The post-completion cooldown is re-derived from the history once
        # per instance (_seed_cooldown_from_history).
        self._cooldown_seeded = False
        # The sensor predictions' recorder half, kept per statistics hour: a
        # skip or completion on an object with sensor-based tasks waited
        # ~0.5 s for 180-day recorder queries on every refresh (2026-10-15).
        # A refresh for a click (async_refresh_now) may use the previous
        # hour's values; the next periodic refresh fetches the new hour.
        self._prediction_cache = PredictionCache()
        self._refresh_for_user = False
        self._prediction_stale_ok = False

    def _is_schedule_time_feature_enabled(self) -> bool:
        """Return True iff the global advanced flag for time-of-day scheduling is on."""
        return is_schedule_time_enabled(self.hass)

    @property
    def task_results(self) -> dict[str, TaskResult]:
        """The published result of every task ({} before the first refresh)."""
        return task_results(self)

    def task_result(self, task_id: str) -> TaskResult | None:
        """The published result of one task (None before the first refresh)."""
        return self.task_results.get(task_id)

    @property
    def maintenance_object(self) -> MaintenanceObject:
        """Return the maintenance object from config entry data."""
        return MaintenanceObject.from_dict(self.entry.data.get(CONF_OBJECT, {}))

    @property
    def tasks(self) -> dict[str, MaintenanceTask]:
        """Return all tasks, merging static config with Store dynamic state."""
        tasks_data = self._store.merge_all_tasks(self.entry.data.get(CONF_TASKS, {}))
        return {task_id: MaintenanceTask.from_dict(task_data) for task_id, task_data in tasks_data.items()}

    def recalculate_budget_cache(self) -> None:
        """Recompute global budget totals from all entries' history.

        Stores the result in hass.data[DOMAIN][BUDGET_CACHE_KEY] so that
        every coordinator reads from the same cache instead of each one
        re-scanning all entries on every 5-minute refresh.

        The scan itself lives in :func:`helpers.budget.compute_spend`, shared
        with the ``budget_status`` WS command — this method only owns the
        *caching* around it. The two used to hold divergent copies of the same
        loop, so the alert and the panel could report different spend.
        """
        monthly, yearly = compute_spend(self.hass)

        self.hass.data.setdefault(DOMAIN, {})[BUDGET_CACHE_KEY] = {
            "monthly_spent": monthly,
            "yearly_spent": yearly,
            "last_updated": dt_util.now(),
        }

    # --- Helpers ---

    def _get_merged_tasks_data(self) -> dict[str, StoredTask]:
        """Return merged static (ConfigEntry) + dynamic (Store) task data."""
        return self._store.merge_all_tasks(dict(self.entry.data.get(CONF_TASKS, {})))

    def merged_task(self, task_id: str) -> StoredTask | None:
        """One task's merged static (ConfigEntry) + dynamic (Store) data, or
        None for a task the entry does not hold. The read for code outside the
        coordinator that needs one task; all of them: aggregate.merged_tasks."""
        static = (self.entry.data.get(CONF_TASKS) or {}).get(task_id)
        if static is None:
            return None
        return self._store.merge_task_data(task_id, static)

    def _persist_dynamic_state(self, task_id: str, task: MaintenanceTask) -> None:
        """Write task's dynamic state to Store (debounced)."""
        td = task.to_dict()
        lp = td.get("last_performed")
        if lp is not None:
            self._store.set_last_performed(task_id, lp)
        # The cycle modifiers: the drift-free planned anchor and the
        # per-occurrence postpone (set by async_postpone_task, cleared on
        # complete) — None removes the key.
        self._store.update_task_state(
            task_id,
            last_planned_due=td.get("last_planned_due"),
            planned_day=td.get("planned_day"),
            due_override=td.get("due_override"),
        )
        # Phase cursor (#139): to_dict emits it only for phase-carrying tasks.
        pc = td.get("phase_cursor")
        if pc is not None:
            self._store.set_phase_cursor(task_id, pc)
        self._store.set_history(task_id, td.get("history", []))
        if task.adaptive_config:
            self._store.set_adaptive_config(task_id, task.adaptive_config)
        self._store.async_delay_save()

    def _is_inert(self, task_data: Mapping[str, Any]) -> bool:
        """Archived / disabled task, or a paused object (helpers.pause.is_task_inert)."""
        return is_task_inert(task_data, self.entry.data.get(CONF_OBJECT, {}))

    def _require_active(self, task_id: str, task_data: Mapping[str, Any], *, translation_key: str) -> None:
        """Refuse a lifecycle action on an inert task with a translated error.

        The one gate behind complete / skip / reset / postpone — a stale
        notification button, an old NFC sticker or a voice command must not
        touch a retired, disabled or paused task's cycle. ``translation_key``
        picks the wording (``task_inactive`` / ``task_inactive_skip`` /
        ``task_inactive_reset`` / ``task_inactive_postpone``).
        """
        if self._is_inert(task_data):
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key=translation_key,
                translation_placeholders={"task_name": str(task_data.get("name", task_id))},
            )

    async def async_refresh_now(self) -> None:
        """Recompute immediately — for changes a person just made.

        ``async_request_refresh`` is debounced, and Home Assistant's default
        window is **ten seconds** (``REQUEST_REFRESH_DEFAULT_COOLDOWN``). That
        is right for trigger-driven churn — a noisy sensor must not recompute
        the object on every state change — and wrong for a user action: any
        second action within that window had its request coalesced to the end
        of it, so the panel kept showing the old computed status for up to ten
        seconds and the change looked like it had done nothing.

        Assigning a user and then postponing the task was the reported case
        (#111 review, 2026-07-28), but nothing about it is specific to those
        two: completing two tasks on one object in quick succession, or any
        bulk action, hit the same window.

        The recompute covers one object's tasks, so doing it per user action is
        cheap; the debounced path stays exactly as it was for triggers.
        """
        self._calendar_refresh_forced = True
        self._refresh_for_user = True
        await self.async_refresh()

    async def _persist_and_signal_task_change(
        self,
        task_id: str,
        task: MaintenanceTask,
        *,
        occurrence_done: bool = True,
    ) -> None:
        """Single source of truth for the post-mutation persistence dance.

        Used by complete/reset/skip/postpone — every path that mutates a
        task's dynamic state (last_performed, history, due_override) flows
        through here so the Store-vs-ConfigEntry split, the recently-completed
        marker, the dispatcher signal and the refresh request stay in
        lockstep. ``occurrence_done=False`` (postpone, a backfilled
        completion) closes no current cycle: the triggers keep their
        progress, so neither the reset signal nor the completion marker is
        sent.
        """
        # Dynamic state only → Store (no ConfigEntry write needed)
        self._persist_dynamic_state(task_id, task)
        if occurrence_done and task_id not in self._trigger_hosts:
            # A9-1 (bug audit 2026-11-14): no task sensor runs the task's
            # triggers right now — the object reloads (a part's buy reminder,
            # another user's edit, undo) or starts. The reset signal below
            # reaches nobody, and the next trigger restored the hours, the
            # baseline or the change count the completion had ended: the task
            # just done came back triggered. Without its stored progress the
            # trigger starts fresh, which is what the reset does.
            self._store.clear_trigger_runtime(task_id)
        await self._store.async_save()  # Flush immediately for user actions
        if occurrence_done:
            self._recently_completed[task_id] = time.monotonic()
            self._completion_cooldown.discard(task_id)  # complete_maintenance re-adds it
            async_dispatcher_send(
                self.hass,
                SIGNAL_TASK_RESET.format(entry_id=self.entry.entry_id, task_id=task_id),
            )
        await self.async_refresh_now()

    def _lifecycle_event_payload(
        self,
        task: MaintenanceTask,
        task_id: str,
        **extra: Any,
    ) -> dict[str, Any]:
        """Build the common envelope shared by all task-lifecycle events.

        Guarantees that every EVENT_TASK_COMPLETED/SKIPPED/RESET payload
        carries the four identification keys (entry_id, task_id, task_name,
        object_name) — listeners can rely on them being present — plus
        ``entity_id``: the task's sensor entity (None only when the entity
        platform has not registered it yet). HA's logbook filters custom
        events by that key inside the event data, so without it a
        completion never appeared on the sensor's own timeline, and
        automations get the entity to act on without a registry lookup.
        Variant-specific fields (notes, cost, reason, reset_date, …) are
        passed via **extra.
        """
        return {
            "entry_id": self.entry.entry_id,
            "task_id": task_id,
            "task_name": task.name,
            "object_name": self.maintenance_object.name,
            "entity_id": self.task_sensor_entity_id(task_id),
            **extra,
        }

    def task_sensor_entity_id(self, task_id: str) -> str | None:
        """The registered entity_id of a task's status sensor, if any — the
        shared lookup (DRY audit 2026-09-26 B: this copy slugged the model's
        name, which reads "" for an object stored without one, while the
        sensor registered under "unknown")."""
        return aggregate_task_sensor_entity_id(self.hass, self.entry.data.get(CONF_OBJECT) or {}, task_id)
