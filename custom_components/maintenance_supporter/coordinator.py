"""DataUpdateCoordinator for the Maintenance Supporter integration."""

from __future__ import annotations

import logging
import time
from collections.abc import Callable, Mapping
from dataclasses import replace
from datetime import date, datetime, timedelta
from typing import TYPE_CHECKING, Any, Protocol

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util

if TYPE_CHECKING:
    from .calendar import MaintenanceCalendar
    from .models.shapes import StoredTask
    from .todo import MaintenanceTodoList
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator

from .const import (
    BATTERY_FLEET_TASK_FLAG,
    BUDGET_CACHE_KEY,
    BUDGET_CURRENCIES,
    COMPLETION_SOURCES_UNMANNED,
    CONF_BUDGET_ALERT_THRESHOLD,
    CONF_BUDGET_ALERTS_ENABLED,
    CONF_BUDGET_CURRENCY,
    CONF_BUDGET_MONTHLY,
    CONF_BUDGET_YEARLY,
    CONF_CURRENCY_DECIMALS,
    CONF_NOTIFICATION_BUNDLE_THRESHOLD,
    CONF_NOTIFICATION_BUNDLING_ENABLED,
    CONF_OBJECT,
    CONF_PARTS,
    CONF_TASKS,
    DEFAULT_BUDGET_CURRENCY,
    DEFAULT_INTERVAL_DAYS,
    DEFAULT_UPDATE_INTERVAL_MINUTES,
    DOCUMENT_STORE_KEY,
    DOMAIN,
    EVENT_TASK_COMPLETED,
    EVENT_TASK_RESET,
    EVENT_TASK_SKIPPED,
    LIFECYCLE_HISTORY_TYPES,
    MANUAL_COMPLETION_DEDUP_SECONDS,
    MAX_INTERVAL_DAYS,
    MISSING_ENTITY_THRESHOLD_REFRESHES,
    NOTIFIABLE_STATUSES,
    NOTIFICATION_MANAGER_KEY,
    SIGNAL_TASK_RESET,
    STARTUP_GRACE_PERIOD_SECONDS,
    TRIGGER_COMPLETION_COOLDOWN_SECONDS,
    UNAVAILABLE_STATES,
    HistoryEntryType,
    MaintenanceStatus,
    ScheduleType,
    TriggerEntityState,
)
from .helpers.action_listener import action_entity_ids
from .helpers.aggregate import task_sensor_entity_id as aggregate_task_sensor_entity_id
from .helpers.assignees import async_refresh_away_users, credited_user, keeps_turn_for, named_person, task_user_ids
from .helpers.budget import compute_spend
from .helpers.calendar_source import (
    all_calendar_entity_ids,
    async_refresh_calendar_occurrences,
    calendar_entity_ids,
    next_event_titles,
)
from .helpers.completes_itself import holds_until_done
from .helpers.completion_requirements import (
    missing_completion_fields,
    quick_complete_values,
    unattended_missing_fields,
)
from .helpers.coordinator_data import task_results
from .helpers.dates import is_past_dated, local_date_from_iso, local_moment, parse_iso_date, parse_persisted_utc, stamp_instant
from .helpers.entry_tasks import write_task, write_tasks
from .helpers.global_options import global_option, is_schedule_time_enabled
from .helpers.history import completed_entries
from .helpers.i18n import plain_number
from .helpers.interval_analyzer import IntervalAnalyzer, hemisphere
from .helpers.issues import (
    async_purge_task_issues,
    async_purge_unnamed_entity_issues,
    missing_trigger_issue_id,
    stale_action_issue_id,
)
from .helpers.notification_gates import task_may_notify
from .helpers.notification_manager import NotificationManager, SentMarks
from .helpers.notify_hooks import KIND_STATUS
from .helpers.parts import MAX_PART_COST, PART_REF_FIELD, on_hand
from .helpers.parts_cost import COST_BASIS_USE, annotate_completion, averaged_price, part_cost_mode, parts_cost_mode
from .helpers.pause import (
    build_resumed_entry_data,
    is_task_inert,
    pause_due_for_auto_resume,
    pauses_with_object,
    resume_task_data,
)
from .helpers.phases import effective_field as _phase_effective
from .helpers.phases import task_label
from .helpers.prediction_cache import PredictionCache
from .helpers.reference_numbers import assign_history_refs, assign_task_refs, next_history_ref
from .helpers.rotation_turns import BY_WEEKDAY
from .helpers.schedule import FLAT_RECURRENCE_KEYS, KIND_INTERVAL, KIND_MANUAL, Schedule, read_legacy_fields
from .helpers.status import combined_due, compute_live_status, needs_both_legs
from .helpers.task_trace import KIND_DONE_WHEN, observe_statuses
from .helpers.task_trace import record as record_trace
from .helpers.todo_mirror import TODO_MIRROR_KEY
from .helpers.trigger_fallback import counter_progress
from .models.maintenance_object import MaintenanceObject
from .models.maintenance_task import MaintenanceTask
from .models.shapes import ReadingValue, UsedPart
from .models.task_result import CoordinatorData, TaskResult
from .parts_runtime import async_handle_completion_parts, ordered_packages, part_link_name
from .storage import MaintenanceStore

_LOGGER = logging.getLogger(__name__)


def _double_tap_age(stamp: float | None) -> float | None:
    """Seconds since a completion / skip / backfill stamped at ``stamp``
    (monotonic) while that is inside the double-tap window — a second tap of
    the same real-world action; None outside it. Its three checks and the
    prune each did the maths."""
    if stamp is None:
        return None
    age = time.monotonic() - stamp
    return age if age < MANUAL_COMPLETION_DEDUP_SECONDS else None


_LIFECYCLE_TYPES = (HistoryEntryType.COMPLETED, HistoryEntryType.SKIPPED, HistoryEntryType.MISSED, HistoryEntryType.RESET)


def _recorded_tap_age(task_data: Mapping[str, Any], entry_type: str, before: datetime) -> float | None:
    """Seconds since the task's newest completion / skip / reset when that is
    a manual ``entry_type`` inside the double-tap window, recorded before
    ``before`` (this coordinator's start); None otherwise.

    The window lived only in the coordinator's memory, and a reload of the
    object hands out a fresh coordinator: a second tap of the same action
    (a second phone, or the same person while the UI stalled during the
    reload the first completion caused) was recorded again, with its parts
    consumed twice and the rotation handed on twice (A9-4, bug audit
    2026-11-14). What this coordinator recorded itself, its memory knows. A
    reset or the other action in between ends the window, as in memory; an
    automatic completion has its own guard."""
    newest: Mapping[str, Any] | None = None
    newest_at = None
    for entry in task_data.get("history") or []:
        if not isinstance(entry, Mapping) or entry.get("type") not in _LIFECYCLE_TYPES:
            continue
        at = stamp_instant(entry.get("timestamp"))
        if newest_at is None or at >= newest_at:
            newest, newest_at = entry, at
    if newest is None or newest_at is None or newest.get("auto") or newest_at >= before:
        return None
    # The skip of an overdue task is written as "missed": the same tap, and
    # the newest entry for a completion that follows it (review 2026-12-06,
    # M13).
    kind = HistoryEntryType.SKIPPED if newest.get("type") == HistoryEntryType.MISSED else newest.get("type")
    if kind != entry_type:
        return None
    age = (dt_util.utcnow() - newest_at).total_seconds()
    return age if 0 <= age < MANUAL_COMPLETION_DEDUP_SECONDS else None


def _notify_task_label(result: TaskResult) -> str:
    """Task name for notifications — the shared ``phases.task_label`` (due
    phase #139, next event titles #189) every surface now uses."""
    return task_label(result.task, result.next_event_titles)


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

# Trigger types whose refresh-time fallback reads the live entity states (the
# others read persisted counters): only a reading may end their episode.
_STATE_READING_TRIGGER_TYPES = frozenset({"threshold", "counter", "due_date"})


def _takes_day_suggestion(schedule: Schedule) -> bool:
    """True when a suggested interval IN DAYS can be applied to the schedule:
    a plain day interval, or no recurrence yet (a sensor task without a
    safety interval). A weeks/months/years interval or a calendar kind has
    no day count to overwrite — applying "20 days" turned a 6-month task into
    a 20-day one, and the sensor-prediction urgency compared the threshold
    against the raw count 6 (bug audit 2026-09-26, DRY BR-A3)."""
    return schedule.kind == KIND_MANUAL or (schedule.kind == KIND_INTERVAL and (schedule.unit or "days") == "days")


def _inert_task_result(task: MaintenanceTask, status: str, *, paused: bool = False) -> TaskResult:
    """Coordinator payload for a task that gets NO live evaluation (archived /
    paused): due fields nulled, trigger off, only cost/history-derived fields
    surfaced. The archived and paused short-circuits were hand-copied twins."""
    return TaskResult(
        task=task.to_dict(),
        status=status,
        is_done=task.is_done,
        paused=paused,
        times_performed=task.times_performed,
        total_cost=task.total_cost,
        average_cost=task.average_cost,
        average_duration=task.average_duration,
        last_entry=task.last_entry,
    )


class TriggerRebuildHost(Protocol):
    """The task sensor as the coordinator rebuilds its triggers."""

    async def async_rebuild_triggers(self) -> None: ...


def _degraded_task_result(task: MaintenanceTask) -> TaskResult:
    """Payload for an active task whose status computation raised (bug audit
    2026-09-27): no due date, the trigger latch as far as it is known, and
    the status that follows from those. Every field read here is plain data,
    so this cannot fail the way the computation did."""
    try:
        task_dict = task.to_dict()
    except Exception:  # noqa: BLE001 — last resort: the identity only
        task_dict = {"id": task.id, "name": task.name, "enabled": task.enabled}
    return TaskResult(
        task=task_dict,
        status=MaintenanceStatus.TRIGGERED if task._trigger_active else MaintenanceStatus.OK,
        trigger_active=task._trigger_active,
        trigger_current_value=task._trigger_current_value,
    )


class MaintenanceCoordinator(DataUpdateCoordinator[CoordinatorData]):
    """Coordinator for a single maintenance object and its tasks."""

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

    def _log_analysis_failure(self, task_id: str, stage: str, message: str) -> None:
        """Log a swallowed analysis error — loudly once, then quietly.

        The refresh must survive it, but a silent debug line hid real breakage
        (an HA API change) before; repeats every refresh would flood the log.
        """
        key = (task_id, stage)
        level = logging.DEBUG if key in self._analysis_failures_logged else logging.WARNING
        self._analysis_failures_logged.add(key)
        _LOGGER.log(level, message, task_id, exc_info=True)

    def _is_schedule_time_feature_enabled(self) -> bool:
        """Return True iff the global advanced flag for time-of-day scheduling is on."""
        return is_schedule_time_enabled(self.hass)

    def _in_startup_grace_period(self) -> bool:
        """Return True if still within the startup grace period."""
        return (time.monotonic() - self._startup_time) < STARTUP_GRACE_PERIOD_SECONDS

    async def _async_maybe_auto_resume(self) -> None:
        """Resume a seasonal pause whose ``paused_until`` day has arrived (N3).

        Runs at the top of every refresh (5-min granularity is plenty for a
        day-granular date). Uses the same resume core as the ``object/resume``
        WS command: pause cleared, active recurring tasks re-anchored to a
        fresh cycle from today.
        """
        obj_data = self.entry.data.get(CONF_OBJECT, {})
        today = dt_util.now().date()
        if not pause_due_for_auto_resume(obj_data, today):
            await self._async_maybe_auto_resume_tasks(today)
            return

        new_data = build_resumed_entry_data(dict(self.entry.data), self._store, today.isoformat())
        self.hass.config_entries.async_update_entry(self.entry, data=new_data)
        await self._store.async_save()
        # Like the object/resume command: the sensor triggers were not set up
        # while the object was paused — only a reload wires them (scheduled,
        # this runs inside the refresh the reload would tear down).
        self.hass.config_entries.async_schedule_reload(self.entry.entry_id)
        _LOGGER.info(
            "Seasonal pause on '%s' ended (paused_until reached) — resumed",
            obj_data.get("name"),
        )

    async def _async_maybe_auto_resume_tasks(self, today: date) -> None:
        """#193: end single-task pauses whose ``paused_until`` day has come —
        the object auto-resume's rule, per task (fresh cycle for recurring)."""
        tasks = dict(self.entry.data.get(CONF_TASKS) or {})
        due = [tid for tid, td in tasks.items() if isinstance(td, dict) and pause_due_for_auto_resume(td, today)]
        if not due:
            return
        write_tasks(self.hass, self.entry, {tid: resume_task_data(tid, tasks[tid], self._store, today.isoformat()) for tid in due})
        await self._store.async_save()
        # A paused sensor task set up no triggers — only a reload wires them.
        self.hass.config_entries.async_schedule_reload(self.entry.entry_id)
        _LOGGER.info("Pause of %d task(s) on '%s' ended (paused_until reached) — resumed", len(due), self.maintenance_object.name)

    async def _async_prefetch_calendar_occurrences(self) -> None:
        """#187: warm the shared calendar-entity event cache BEFORE statuses.

        A ``calendar``-kind task's next due is the first event after its last
        completion, and the schedule engine reads those dates synchronously
        through the provider installed at shared setup. Every object's tasks
        are collected (the cache is process-wide), stale entries refetched;
        this object's own calendars are refetched unconditionally after a
        user action (``async_refresh_now``), so a completion on pickup day
        shows the next pickup right away.
        """
        forced = self._calendar_refresh_forced
        self._calendar_refresh_forced = False
        entity_ids = all_calendar_entity_ids(self.hass)
        if not entity_ids:
            return
        own = calendar_entity_ids(self.entry.data.get(CONF_TASKS, {})) if forced else frozenset()
        await async_refresh_calendar_occurrences(self.hass, entity_ids, force=own)

    def _assign_task_refs(self) -> None:
        """#170: number tasks that have none yet (every creation path ends in
        a refresh, so this is the one place), and completions recorded before
        the numbering existed — oldest first, so a first start after the
        update yields the numbering a user would have written down by hand.
        No-op when everything is numbered."""
        new_data = assign_task_refs(dict(self.entry.data))
        if new_data is not None:
            self.hass.config_entries.async_update_entry(self.entry, data=new_data)
        if assign_history_refs(self._store, self.entry.data.get(CONF_TASKS, {})):
            self._store.async_delay_save()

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

    async def _async_update_data(self) -> CoordinatorData:
        """Fetch and compute the current state of all tasks."""
        self._prediction_stale_ok = self._refresh_for_user
        self._refresh_for_user = False
        # Seasonal pause (N3): auto-resume on the first refresh on/after
        # paused_until, then continue this refresh un-paused.
        await self._async_maybe_auto_resume()
        self._assign_task_refs()
        await self._async_prefetch_calendar_occurrences()

        obj = self.maintenance_object
        tasks = self.tasks
        object_paused = obj.paused_at is not None

        # Preserve live trigger state from previous data to avoid resetting
        # trigger state that was set by event-driven triggers between refreshes
        prev_tasks = self.task_results
        # Per task: the live-trigger sequence number seen right before its
        # latch is restored from prev_tasks (below) — flips after that are
        # overlaid at the end (_overlay_live_trigger_flips).
        trigger_seq_seen: dict[str, int] = {}

        # The post-completion cooldown lived only on this instance: a reload
        # (every task edit) or restart within the window re-triggered a task
        # that was completed moments ago (bug audit 2026-09-27). Seeded once
        # from the history.
        if not self._cooldown_seeded:
            self._cooldown_seeded = True
            self._seed_cooldown_from_history(tasks)

        # Clean up expired cooldown entries
        now_mono = time.monotonic()
        self._recently_completed = {
            tid: ts for tid, ts in self._recently_completed.items() if now_mono - ts < TRIGGER_COMPLETION_COOLDOWN_SECONDS
        }
        self._completion_cooldown &= set(self._recently_completed)
        self._recent_manual_completions = {
            tid: ts for tid, ts in self._recent_manual_completions.items() if _double_tap_age(ts) is not None
        }
        self._recent_skips = {tid: ts for tid, ts in self._recent_skips.items() if _double_tap_age(ts) is not None}
        self._recent_backfills = {key: ts for key, ts in self._recent_backfills.items() if _double_tap_age(ts) is not None}

        result: CoordinatorData = {
            CONF_OBJECT: obj.to_dict(),
            CONF_TASKS: {},
        }

        # Read the global advanced-feature flag once per refresh. When the
        # `schedule_time` feature is disabled, we strip it from each task
        # before computing status so behaviour reverts to the historical
        # midnight semantic — even though the value stays persisted on disk
        # and re-applies the moment the flag is re-enabled.
        schedule_time_enabled = self._is_schedule_time_feature_enabled()

        for task_id, task in tasks.items():
            # v2.10.0: an archived task is inert. Short-circuit before any
            # trigger evaluation / adaptive analysis / issue check — its status
            # reads ARCHIVED (highest precedence, so it's excluded from notify +
            # binary_sensor + status counts) and only cost/history-derived fields
            # are surfaced (budget keeps counting; the detail view still renders
            # the record).
            if task.archived_at is not None:
                result[CONF_TASKS][task_id] = _inert_task_result(task, MaintenanceStatus.ARCHIVED)
                continue

            # A disabled task reads OK — after the archive check: an archived
            # task that was also disabled counted as live, and its payload
            # lacked the totals every other inert task carries (bug audit
            # 2026-10-16, C-J).
            if not task.enabled:
                result[CONF_TASKS][task_id] = _inert_task_result(task, MaintenanceStatus.OK)
                continue

            # v2.20 (N3): tasks of a paused object are frozen — status PAUSED,
            # no trigger evaluation, no due computation, nothing to notify.
            # Same short-circuit surface as archived, but the object remains a
            # first-class citizen in every view. `paused` mirrors the status
            # for the status twin in helpers.status.
            paused_by_object = object_paused and pauses_with_object(self.entry.data.get(CONF_TASKS, {}).get(task_id) or {})
            if paused_by_object or task.paused_at is not None:
                result[CONF_TASKS][task_id] = _inert_task_result(task, MaintenanceStatus.PAUSED, paused=True)
                continue

            # ONE task's bad data (a date past year 9999, a corrupt field) must
            # never take the object's other tasks down with it: the refresh
            # raised, every entity of the object went unavailable and the
            # entry stayed in setup-retry across restarts (bug audit
            # 2026-09-27). That task reads as having no due date instead.
            trigger_seq_seen[task_id] = self._trigger_seq
            try:
                result[CONF_TASKS][task_id] = await self._async_task_result(
                    task_id, task, prev_tasks.get(task_id), schedule_time_enabled
                )
            except Exception:  # noqa: BLE001 — see above
                self._log_analysis_failure(task_id, "status", "Computing the status of task %s failed — shown without a due date")
                result[CONF_TASKS][task_id] = _degraded_task_result(task)

        # Check for issues (repairs)
        await self._async_check_for_issues(tasks)

        # The task traces note every status change (beta editor only).
        observe_statuses(self.hass, self.entry.entry_id, {tid: tr.status for tid, tr in result[CONF_TASKS].items()})

        # Send notifications for status changes / repeats.
        # On first refresh after startup, seed both _previous_statuses and
        # the NotificationManager's _last_notified to avoid a burst of stale
        # alerts while still allowing future repeat reminders.
        if not self._previous_statuses:
            nm = self.hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
            notify_statuses = NOTIFIABLE_STATUSES
            # Seed the manager only on the entry's FIRST refresh in this
            # process: a reload (every task edit) hands a fresh coordinator an
            # empty _previous_statuses too, but the manager's stamps are live
            # and a still-pending notification must not be marked as sent
            # (bug audit 2026-09-12). Nor when the manager restored the
            # previous process's stamps (N-5, 2026-10-17).
            seeding = isinstance(nm, NotificationManager) and nm.begin_startup_seed(self.entry.entry_id)
            dismiss = isinstance(nm, NotificationManager) and nm.enabled
            task_configs = self.entry.data.get(CONF_TASKS) or {}
            for task_id_n, task_result_n in result[CONF_TASKS].items():
                status = task_result_n.status
                self._previous_statuses[task_id_n] = status
                if seeding and status in notify_statuses:
                    nm.seed_startup_state(self.entry.entry_id, task_id_n, status, task_result_n.days_until_due)
                elif dismiss and status not in notify_statuses:
                    # Paused or archived (both reload the object), or done
                    # with while Home Assistant was down (BR6-A1).
                    await self._async_dismiss_outdated_reminder(
                        nm, task_id_n, {**(task_configs.get(task_id_n) or {}), **task_result_n.task}, next_due=task_result_n.next_due
                    )
        else:
            await self._async_notify_status_changes(result[CONF_TASKS])

        # Check budget alerts
        await self._async_check_budget(result[CONF_TASKS])

        # Notify calendar entity if registered and added to hass
        if self._calendar_entity is not None and self._calendar_entity.is_live:
            self._calendar_entity.invalidate_cache()
            self._calendar_entity.async_write_ha_state()

        # Repaint the to-do list if registered and added to hass
        if self._todo_entity is not None and self._todo_entity.hass is not None:
            self._todo_entity.refresh()

        # D#183: mirror the due tasks into their external to-do lists (a
        # no-op unless a task names one).
        await self._async_sync_todo_mirror(result[CONF_TASKS])

        # After the LAST await: trigger flips that landed while this refresh
        # was running (the recorder query of a later task, the notification
        # send) were written into the OLD data and would be overwritten by
        # this result — a for_minutes threshold or a compound never re-asserts
        # them (bug audit 2026-09-27).
        self._overlay_live_trigger_flips(result[CONF_TASKS], trigger_seq_seen)

        return result

    async def _async_task_result(
        self,
        task_id: str,
        task: MaintenanceTask,
        prev_task: TaskResult | None,
        schedule_time_enabled: bool,
    ) -> TaskResult:
        """The coordinator payload of one ACTIVE task (enabled, not archived,
        object not paused) — the loop body of :meth:`_async_update_data`,
        split out so a failure is contained to its task."""
        # Restore live trigger state from previous coordinator data
        # but NOT for recently completed/skipped/reset tasks
        if task_id not in self._recently_completed and prev_task is not None:
            if prev_task.trigger_active:
                task._trigger_active = True
            if prev_task.trigger_current_value is not None:
                task._trigger_current_value = prev_task.trigger_current_value

        # Check sensor-based triggers (fallback for threshold/counter)
        if task.schedule_type == ScheduleType.SENSOR_BASED and task.trigger_config:
            await self._evaluate_trigger_fallback(task, task_id)

        # Feature-flag gate: zero out schedule_time so the model's
        # _is_past_schedule_time() short-circuits to False. Mutate the
        # in-memory model directly (next refresh re-instantiates fresh
        # tasks anyway, so disk state is unaffected).
        if not schedule_time_enabled:
            task.schedule_time = None

        # Compute status
        status = task.status

        # Build task result
        task_result = TaskResult(task=task.to_dict(), status=status)
        task_result.days_until_due = task.days_until_due
        # The span-capped warning window (#58) for the status twin the
        # entities recompute from after a live trigger update.
        task_result.warning_days_effective = task.effective_warning_days
        task_result.next_due = task.next_due.isoformat() if task.next_due else None
        # #189: which calendar events that date stands for.
        task_result.next_event_titles = next_event_titles(self.hass, task._schedule(), task.next_due)
        task_result.is_done = task.is_done
        task_result.trigger_active = task._trigger_active
        task_result.trigger_current_value = task._trigger_current_value
        task_result.trigger_entity_state = self._trigger_entity_states.get(task_id, TriggerEntityState.AVAILABLE)

        # Expose counter delta data for frontend visualization
        tc = task.trigger_config
        if tc and tc.get("type") == "counter" and tc.get("trigger_delta_mode"):
            # ONE entity's reading and ITS baseline (helpers.trigger_fallback
            # — the shared lookup): the first entity's baseline was
            # subtracted from the last entity's reading on a multi-entity
            # counter (bug audit 2026-09-26, DRY BR-A10).
            from .entity.triggers import normalize_entity_ids

            reading, baseline = counter_progress(self.hass.states.get, tc, normalize_entity_ids(tc))
            if baseline is not None:
                # Expose the baseline independently of the live value. After a
                # completion the trigger is in its post-reset cooldown, so
                # _trigger_current_value is None — but the baseline HAS moved
                # to the current reading (reset_baseline persisted it). The
                # chart measures "progress since service" as reading − baseline,
                # so it needs the fresh baseline to return to 0; gating it on
                # current_value left the graph stuck at the old delta (#runtime-graph).
                task_result.trigger_baseline_value = baseline
                if task._trigger_current_value is not None:
                    current = reading if reading is not None else task._trigger_current_value
                    task_result.trigger_current_value = current
                    task_result.trigger_current_delta = current - baseline
        task_result.times_performed = task.times_performed
        task_result.total_cost = task.total_cost
        task_result.average_cost = task.average_cost
        task_result.average_duration = task.average_duration
        task_result.last_entry = task.last_entry

        # Adaptive scheduling analysis — day-based tasks only. The analyzer
        # reasons entirely in days and applying a suggestion overwrites
        # interval_days; on a weeks/months/years task that would corrupt the
        # schedule (e.g. interval_days=90 left with unit=months → +90 months).
        if task.adaptive_config and task.adaptive_config.get("enabled") and _takes_day_suggestion(task._schedule()):
            # Guarded like the sensor-prediction block below: a malformed
            # history / analysis error must not abort the whole refresh and
            # stall every task in this object.
            try:
                analyzer = IntervalAnalyzer()
                # Hemisphere and current month for seasonal awareness.
                # latitude is None on an un-onboarded HA → default to north.
                analysis = analyzer.analyze(
                    task_result.task, task.adaptive_config, hemisphere=hemisphere(self.hass), current_month=dt_util.now().month
                )
                task_result.suggested_interval = analysis.recommended_interval
                task_result.interval_confidence = analysis.confidence
                task_result.interval_analysis = {
                    "average_actual": analysis.average_actual_interval,
                    "ewa_prediction": analysis.ewa_prediction,
                    "weibull_beta": analysis.weibull_beta,
                    "weibull_eta": analysis.weibull_eta,
                    "weibull_r_squared": analysis.weibull_r_squared,
                    "confidence_interval_low": analysis.confidence_interval_low,
                    "confidence_interval_high": analysis.confidence_interval_high,
                    "data_points": analysis.data_points,
                    "reason": analysis.recommendation_reason,
                    "seasonal_factor": analysis.seasonal_factor,
                    "seasonal_factors": analysis.seasonal_factors,
                    "seasonal_reason": analysis.seasonal_adjustment_reason,
                }
            except Exception:  # noqa: BLE001 — never let analysis break refresh
                self._log_analysis_failure(task_id, "adaptive", "Adaptive interval analysis failed for task %s")

        # Sensor-driven predictions (Phase 3)
        # Only for sensor_based tasks with threshold/counter triggers
        adaptive_cfg = task.adaptive_config or {}
        if (
            task.schedule_type == ScheduleType.SENSOR_BASED
            and task.trigger_config
            and task.trigger_config.get("type") in ("threshold", "counter")
            and adaptive_cfg.get("sensor_prediction_enabled", True)
        ):
            try:
                from .helpers.sensor_predictor import SensorPredictor

                predictor = SensorPredictor(self.hass, cache=self._prediction_cache, stale_ok=self._prediction_stale_ok)
                prediction = await predictor.async_analyze(task_result.task, adaptive_cfg)
                if prediction:
                    # Degradation data
                    if prediction.degradation:
                        deg = prediction.degradation
                        task_result.degradation_rate = deg.slope_per_day
                        task_result.degradation_trend = deg.trend
                        task_result.degradation_r_squared = deg.r_squared
                        task_result.degradation_data_points = deg.data_points
                        task_result.prediction_cycles = deg.cycles_learned

                    # Threshold prediction
                    if prediction.threshold_prediction:
                        tp = prediction.threshold_prediction
                        task_result.days_until_threshold = tp.days_until_threshold
                        task_result.threshold_prediction_date = tp.predicted_date
                        task_result.threshold_prediction_confidence = tp.confidence

                        # Urgency check: threshold will be reached sooner
                        # than the current maintenance interval — in real
                        # days (a 6-month task is ~183 days, not 6).
                        current_interval = task._schedule().span_days() or DEFAULT_INTERVAL_DAYS
                        suggested = task_result.suggested_interval
                        effective_interval = suggested or current_interval
                        if (
                            tp.days_until_threshold is not None
                            and tp.days_until_threshold > 0
                            and tp.days_until_threshold < effective_interval * 0.9
                        ):
                            task_result.sensor_prediction_urgency = True
                            # Override suggested interval with 90% safety —
                            # only where a day count can be applied; the
                            # urgency flag alone tells the others.
                            if _takes_day_suggestion(task._schedule()):
                                task_result.suggested_interval = max(1, int(tp.days_until_threshold * 0.9))

                    # Environmental factor
                    if prediction.environmental:
                        env = prediction.environmental
                        task_result.environmental_factor = env.adjustment_factor
                        task_result.environmental_entity = env.entity_id
                        task_result.environmental_correlation = env.correlation

                        # Apply environmental factor to suggested interval
                        si = task_result.suggested_interval
                        if si is not None and env.adjustment_factor != 1.0 and env.has_sufficient_data:
                            task_result.suggested_interval = max(
                                1,
                                int(si * env.adjustment_factor),
                            )
            except Exception:  # noqa: BLE001 - one task's prediction failure must not break the whole coordinator update
                self._log_analysis_failure(task_id, "prediction", "Sensor prediction failed for task %s")

        if needs_both_legs(task.trigger_config):
            self._publish_combined_due(task, task_id, task_result)
        return task_result

    def _publish_combined_due(self, task: MaintenanceTask, task_id: str, task_result: TaskResult) -> None:
        """Publish when a task that needs its trigger AND its interval is due:
        the later of the two (#260). The interval's date alone made the card,
        the rows, the detail bar, Assist and the due sensors say "overdue"
        next to an OK badge while the sensor had not got there. The status
        twin keeps weighing the interval leg (``interval_days_until_due``)."""
        today = dt_util.now().date()
        task_result.interval_days_until_due = task_result.days_until_due
        activation = self.announced_activation(task_id) if task._trigger_active else None
        due = combined_due(
            task.next_due,
            trigger_active=task._trigger_active,
            predicted=parse_iso_date(task_result.threshold_prediction_date),
            activated=parse_iso_date(local_date_from_iso(activation.get("timestamp"))) if activation else None,
            today=today,
        )
        task_result.next_due = due.isoformat() if due else None
        task_result.days_until_due = (due - today).days if due else None

    async def _async_sync_todo_mirror(self, task_results: dict[str, TaskResult]) -> None:
        """Hand this refresh's results to the to-do mirror (helpers/todo_mirror)."""
        mirror = self.hass.data.get(DOMAIN, {}).get(TODO_MIRROR_KEY)
        if mirror is None:
            return
        await mirror.async_sync_entry(
            self.entry.entry_id, task_results, store=self._store, object_name=self.maintenance_object.name
        )

    async def _evaluate_trigger_fallback(self, task: MaintenanceTask, task_id: str) -> None:
        """Evaluate trigger state as fallback (main evaluation is event-driven).

        The event-driven triggers (in entity/triggers/) handle real-time state
        changes with features like for_minutes timers. This fallback ensures
        that the coordinator also evaluates the basic trigger condition during
        periodic refreshes, so the status is correct even if an event was missed.

        For multi-entity threshold triggers, evaluates each entity and
        aggregates using entity_logic ("any" or "all").
        """
        if task.trigger_config is None:
            return

        # Don't re-activate triggers during the cooldown period after
        # completion — but keep reading the value: the detail view showed no
        # value and no chart for ten minutes after a completion, even when
        # the counter had visibly been reset (2.95 counter resets, found live).
        in_cooldown = task_id in self._recently_completed
        # The first refresh after a restart or a reload runs before the
        # platforms set the live triggers up, and every task object starts
        # untriggered. A verdict only a live trigger knows (a compound, a
        # for-minutes window, a sensor not back yet) or a held one read as
        # "not triggered": the push went off the phones, the to-do row off the
        # lists, and the trigger's restore only repainted. The activation on
        # record stands until a reading ends it, as the previous refresh's
        # latch does later (bug audit 2026-11-08, T8-1).
        seed = not self._previous_statuses and not in_cooldown and not task._trigger_active and self.trigger_already_announced(task_id)

        from .entity.triggers import normalize_entity_ids

        trigger_type = task.trigger_config.get("type")

        # Compound triggers have entity_ids inside conditions, not at top level
        if trigger_type == "compound":
            # Compound is fully event-driven; fallback cannot re-evaluate. A
            # latch taken from the record is withdrawn by the compound itself
            # once it sees every condition entity (CompoundTrigger.settle).
            if seed:
                task._trigger_active = True
                self._compound_trigger_seeds.add(task_id)
            elif task_id in self._compound_trigger_seeds:
                settle = getattr(self._trigger_hosts.get(task_id), "settle_triggers", None)
                if callable(settle):
                    settle()
            return

        entity_ids = normalize_entity_ids(task.trigger_config)
        if not entity_ids:
            return
        from .helpers.trigger_fallback import (
            evaluate_counter,
            evaluate_due_date,
            evaluate_idle,
            evaluate_runtime,
            evaluate_state_change,
            evaluate_threshold,
        )

        # Dispatch to the pure per-type evaluators (helpers/trigger_fallback);
        # this method only applies what they learned.
        if trigger_type == "threshold":
            result = evaluate_threshold(self.hass.states.get, task.trigger_config, entity_ids)
        elif trigger_type == "counter":
            result = evaluate_counter(self.hass.states.get, task.trigger_config, entity_ids)
        elif trigger_type == "state_change":
            result = evaluate_state_change(task.trigger_config, entity_ids)
        elif trigger_type == "runtime":
            result = evaluate_runtime(task.trigger_config, entity_ids)
        elif trigger_type == "due_date":
            result = evaluate_due_date(self.hass.states.get, task.trigger_config, entity_ids)
        elif trigger_type == "idle":
            result = evaluate_idle(self.hass.states.get, task.trigger_config, entity_ids)
        else:
            return

        if result.current_value is not None:
            task._trigger_current_value = result.current_value
        if in_cooldown:
            return  # the value for display only — no re-activation yet
        held = holds_until_done(task.trigger_config)
        if seed and (result.active is None or (result.active is False and held)):
            task._trigger_active = True
        if result.active is False and trigger_type in _STATE_READING_TRIGGER_TYPES and not self._trigger_has_reading(entity_ids):
            # An episode ends on a reading, never on sensors that are all
            # offline. The evaluators already give no verdict then; this
            # keeps the rule for any evaluator to come: a counter read as
            # "not reached" while it was unavailable flipped the task to OK
            # and back, and the next restart announced the same activation
            # again (live installation 2026-10-04).
            return
        if result.active is not None:
            if result.active and not task._trigger_active and held and not self.trigger_already_announced(task_id):
                # A latch this sweep makes. Before the task was seen on the
                # normal side after it was done, it is the old reading still
                # standing (a cloud sensor reporting late), not a new episode:
                # held, it kept the task triggered until a second completion
                # (bug audit 2026-11-08, T8-2).
                if self._seen_clear_since_done(task_id):
                    self._unheld_sweep_latches.discard(task_id)
                else:
                    self._unheld_sweep_latches.add(task_id)
            if task._trigger_active and not result.active and held and task_id not in self._unheld_sweep_latches:
                # D#229: held until the task is done. The reading back in
                # range ends nothing here either, nor does it close the
                # episode on record (a reload re-latches from it).
                return
            if task._trigger_active and not result.active:
                # A recovery only this sweep saw still ends the episode, and
                # announces nothing: no event, no "Trigger ended", no #53
                # completion. The live trigger announces a recovery
                # (BaseTrigger._announce_task_recovered) and does it on its
                # own next reading, so a sweep that ran into it would announce
                # it twice; and a reading only the sweep saw is no evidence
                # that the work was done (DRY audit 2026-11-07, BR7-B2).
                self.note_trigger_cleared(task_id)
                self._unheld_sweep_latches.discard(task_id)
            task._trigger_active = result.active

    def _seen_clear_since_done(self, task_id: str) -> bool:
        """Whether the task's trigger was seen on the normal side since the
        task was last done (note_trigger_recovered stamps it), or the task
        never was."""
        done = ""
        for entry in (self.merged_task(task_id) or {}).get("history") or []:
            if not isinstance(entry, dict) or entry.get("type") not in LIFECYCLE_HISTORY_TYPES:
                continue
            ts = str(entry.get("timestamp") or "")
            if stamp_instant(ts) >= stamp_instant(done):
                done = ts
        if not done:
            return True
        cleared = parse_persisted_utc(self._store.get_task_state(task_id).get("trigger_cleared_at"))
        return cleared is not None and cleared >= stamp_instant(done)

    async def _async_check_for_issues(self, tasks: dict[str, MaintenanceTask]) -> None:
        """Check trigger entity availability and create/remove repair issues.

        Uses a tiered approach:
        - During startup grace period: no issues, log debug only
        - Entity exists + available: clear everything
        - Entity exists + unavailable/unknown: log once, no issue
        - Entity missing + within threshold: increment counter
        - Entity missing + past threshold: create repair issue with data

        For multi-entity triggers, checks each entity_id independently.
        """
        from .entity.triggers import normalize_entity_ids

        static_tasks = self.entry.data.get(CONF_TASKS, {})
        for task_id, task in tasks.items():
            # Inert tasks (archived / disabled / paused object) — the one
            # predicate — raise no missing-entity or stale-action issues for
            # a trigger or action that is not doing anything, and drop the
            # ones raised before the task went inert (the paused object was
            # missing here and a disabled task's issues stayed; bug audit
            # 2026-09-26).
            # The task's own pause and the pool marker are read too: the
            # hand-built dict carried neither, so a paused task got repairs
            # (bug audit 2026-10-16, C-I).
            if self._is_inert(
                {**(static_tasks.get(task_id) or {}), "archived_at": task.archived_at, "enabled": task.enabled, "paused_at": task.paused_at}
            ):
                async_purge_task_issues(self.hass, self.entry.entry_id, task_id)
                continue
            # Issues about entities the task no longer names go first (N3).
            async_purge_unnamed_entity_issues(
                self.hass,
                self.entry.entry_id,
                task_id,
                trigger_entities=set(normalize_entity_ids(task.trigger_config)) if task.trigger_config else set(),
                action_entities=set(action_entity_ids((static_tasks.get(task_id) or {}).get("on_complete_action"))),
            )
            if task.trigger_config is None:
                continue

            entity_ids = normalize_entity_ids(task.trigger_config)
            if not entity_ids:
                continue

            # Track overall task-level trigger entity state
            # (worst state across all entities)
            worst_state = TriggerEntityState.AVAILABLE

            for trigger_entity_id in entity_ids:
                # Per-entity issue tracking key
                entity_key = f"{task_id}_{trigger_entity_id}"
                issue_id = missing_trigger_issue_id(self.entry.entry_id, task_id, trigger_entity_id)
                state = self.hass.states.get(trigger_entity_id)

                if state is not None and state.state not in UNAVAILABLE_STATES:
                    # Entity exists and is available
                    self._entity_missing_refresh_count.pop(entity_key, None)
                    self._entity_unavailable_logged.pop(entity_key, None)
                    ir.async_delete_issue(self.hass, DOMAIN, issue_id)

                elif state is not None:
                    # Entity exists but is unavailable/unknown
                    if worst_state == TriggerEntityState.AVAILABLE:
                        worst_state = TriggerEntityState.UNAVAILABLE
                    self._entity_missing_refresh_count.pop(entity_key, None)

                    if not self._entity_unavailable_logged.get(entity_key, False):
                        _LOGGER.warning(
                            "Trigger entity %s for task '%s' is %s",
                            trigger_entity_id,
                            task.name,
                            state.state,
                        )
                        self._entity_unavailable_logged[entity_key] = True

                    ir.async_delete_issue(self.hass, DOMAIN, issue_id)

                elif self._in_startup_grace_period():
                    # Entity missing during startup
                    if worst_state in (
                        TriggerEntityState.AVAILABLE,
                        TriggerEntityState.UNAVAILABLE,
                    ):
                        worst_state = TriggerEntityState.STARTUP
                    _LOGGER.debug(
                        "Trigger entity %s not yet available (startup grace period), skipping issue creation for task '%s'",
                        trigger_entity_id,
                        task.name,
                    )

                else:
                    # Entity missing after startup grace period
                    worst_state = TriggerEntityState.MISSING
                    count = self._entity_missing_refresh_count.get(entity_key, 0) + 1
                    self._entity_missing_refresh_count[entity_key] = count

                    if count < MISSING_ENTITY_THRESHOLD_REFRESHES:
                        _LOGGER.debug(
                            "Trigger entity %s missing for task '%s' (refresh %d/%d before issue)",
                            trigger_entity_id,
                            task.name,
                            count,
                            MISSING_ENTITY_THRESHOLD_REFRESHES,
                        )
                    else:
                        obj = self.maintenance_object
                        if count == MISSING_ENTITY_THRESHOLD_REFRESHES:
                            _LOGGER.warning(
                                "Trigger entity %s for task '%s' on '%s' has been "
                                "missing for %d refreshes — creating repair issue",
                                trigger_entity_id,
                                task.name,
                                obj.name,
                                count,
                            )
                        ir.async_create_issue(
                            self.hass,
                            DOMAIN,
                            issue_id,
                            is_fixable=True,
                            severity=ir.IssueSeverity.WARNING,
                            translation_key="missing_trigger_entity",
                            translation_placeholders={
                                "entity_id": trigger_entity_id,
                                "task_name": task.name,
                                "object_name": obj.name,
                            },
                            data={
                                "entry_id": self.entry.entry_id,
                                "task_id": task_id,
                                "task_name": task.name,
                                "object_name": obj.name,
                                "entity_id": trigger_entity_id,
                            },
                        )

            self._trigger_entity_states[task_id] = worst_state

        # v1.3.0: scan on_complete_action.target.entity_id refs for staleness.
        # Posts/clears repair issues so a renamed/deleted target doesn't
        # silently cause failed service-calls. Re-uses the same issue_registry
        # lifecycle as the trigger-entity scan above.
        self._check_stale_action_entities()

    def _check_stale_action_entities(self) -> None:
        """Create/clear repair issues for invalid on_complete_action targets."""
        for task_id, task_dict in self._get_merged_tasks_data().items():
            if self._is_inert(task_dict):
                # Archived / disabled / paused: its action never runs, so a
                # stale target is no problem (a disabled task was flagged).
                # Earlier issues were purged by the trigger scan above.
                continue

            for entity_id in action_entity_ids(task_dict.get("on_complete_action")):
                issue_id = stale_action_issue_id(self.entry.entry_id, task_id, entity_id)
                state = self.hass.states.get(entity_id)
                if state is not None:
                    ir.async_delete_issue(self.hass, DOMAIN, issue_id)
                elif not self._in_startup_grace_period():
                    task_name = task_dict.get("name", "?")
                    ir.async_create_issue(
                        self.hass,
                        DOMAIN,
                        issue_id,
                        is_fixable=True,
                        severity=ir.IssueSeverity.WARNING,
                        translation_key="stale_action_entity",
                        translation_placeholders={
                            "entity_id": entity_id,
                            "task_name": task_name,
                            "object_name": self.maintenance_object.name,
                        },
                        data={
                            "entry_id": self.entry.entry_id,
                            "task_id": task_id,
                            "task_name": task_name,
                            "stale_entity": entity_id,
                        },
                    )

    async def _async_notify_status_changes(self, task_results: dict[str, TaskResult]) -> None:
        """Pass tasks with notifiable statuses to the NotificationManager.

        The NotificationManager handles deduplication and repeat intervals
        via its own ``_last_notified`` timestamps.  On startup the coordinator
        seeds the NM so that already-notifiable tasks don't trigger an
        immediate burst but will still repeat after the configured interval.
        """
        nm = self.hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
        if not isinstance(nm, NotificationManager):
            return

        if not nm.enabled:
            return

        for task_id, task_result in task_results.items():
            nm.rearm_left_statuses(self.entry.entry_id, task_id, task_result.status)

        obj_name = self.maintenance_object.name

        # Collect the tasks with a notifiable status that pass the per-task
        # gates of the status kind (status toggle, #173 mute, saved-view
        # scope, vacation, snooze — helpers.notification_gates). Filtering
        # HERE, before the bundle-threshold check, matters: a gated task must
        # neither count toward the threshold nor ride inside the bundle (N-1
        # silenced tasks must not force one). The manager re-checks on send
        # and owns the rate limiting. The mute flag lives in the task's
        # config (entry.data), which the computed task_result (model dict)
        # drops — so the gate sees config + payload merged.
        task_configs = self.entry.data.get(CONF_TASKS) or {}
        notifiable: list[tuple[str, TaskResult, str, str | None]] = []
        for task_id, task_result in task_results.items():
            new_status = task_result.status
            if new_status not in NOTIFIABLE_STATUSES:
                nm.release_waiting(self.entry.entry_id, task_id)
                await self._async_dismiss_outdated_reminder(
                    nm, task_id, {**(task_configs.get(task_id) or {}), **task_result.task}, next_due=task_result.next_due
                )
                continue
            gate = task_may_notify(
                self.hass,
                self.entry.entry_id,
                task_id,
                new_status,
                {**(task_configs.get(task_id) or {}), **task_result.task},
                kind=KIND_STATUS,
                manager=nm,
                next_due=task_result.next_due,
            )
            if not gate:
                _LOGGER.debug("Task %s not notifiable (%s)", task_id, gate.blocked_by)
                nm.release_waiting(self.entry.entry_id, task_id)
                continue
            notifiable.append((task_id, task_result, new_status, self._previous_statuses.get(task_id)))

        if not notifiable:
            # No notifications needed — still update the cache
            for task_id, task_result in task_results.items():
                self._previous_statuses[task_id] = task_result.status
            return

        # Check if bundling is enabled and threshold met
        bundling_enabled = global_option(self.hass, CONF_NOTIFICATION_BUNDLING_ENABLED)
        bundle_threshold = int(global_option(self.hass, CONF_NOTIFICATION_BUNDLE_THRESHOLD))

        # No household target: a bundle would reach nobody, so the tasks go
        # out one by one to their people's phones (D#110). Counted are the
        # reminders due NOW: tasks reminded an hour ago met the threshold,
        # and the "bundle" carried the one new task to the household —
        # without its person's routing and buttons (bug audit 2026-10-16, N7).
        due_now = [item for item in notifiable if nm.reminder_due(self.entry.entry_id, item[0], item[2], item[1].days_until_due)]
        if bundling_enabled and nm.can_bundle and len(due_now) >= bundle_threshold:
            await nm.async_send_bundled(
                entry_id=self.entry.entry_id,
                object_name=obj_name,
                tasks=[
                    {
                        "task_id": tid,
                        "task_name": _notify_task_label(tr),
                        "status": status,
                        "days_until_due": tr.days_until_due,
                        "next_due": tr.next_due,
                    }
                    for tid, tr, status, _old in due_now
                ],
            )
        else:
            # High priority first — with a daily limit the order decides who
            # gets the last slots (the manager's own reserves do the rest).
            notifiable.sort(key=lambda item: nm._priority_rank({**(task_configs.get(item[0]) or {}), **item[1].task}))
            for task_id, task_result, new_status, _old_status in notifiable:
                await nm.async_task_status_changed(
                    entry_id=self.entry.entry_id,
                    task_id=task_id,
                    task_name=_notify_task_label(task_result),
                    object_name=obj_name,
                    new_status=new_status,
                    days_until_due=task_result.days_until_due,
                    next_due=task_result.next_due,
                    responsible_user_id=task_result.task.get("responsible_user_id"),
                    trigger_active=task_result.trigger_active,
                )

        # Update the cache AFTER all notifications have been sent
        for task_id, task_result in task_results.items():
            self._previous_statuses[task_id] = task_result.status

    async def _async_dismiss_outdated_reminder(
        self, nm: NotificationManager, task_id: str, task: Mapping[str, Any], *, next_due: str | None = None
    ) -> None:
        """A task that left its reminder's status without being closed (the
        sensor recovered, it was postponed, paused or archived) takes the
        reminder off the phones. Only complete, skip and reset did that, so a
        trigger that recovered on its own left one push per episode (#239).
        The manager knows which push is on the phones, across the reload a
        pause or an archive does and across a restart (BR6-A1).

        Those three are inside their cooldown here and dismiss themselves,
        for the people the reminder went to before a rotation handed on
        (_clear_notification_state)."""
        if task_id in self._recently_completed:
            return
        if nm.take_outdated_off_phones(self.entry.entry_id, task_id, inert=self._is_inert(task), next_due=next_due):
            await nm.async_dismiss_task_notification(task_id, user_ids=task_user_ids(task))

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

    async def _async_check_budget(self, task_results: dict[str, TaskResult]) -> None:
        """Check budget thresholds using cached totals."""
        nm = self.hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
        if not isinstance(nm, NotificationManager) or not nm.enabled:
            return

        if not global_option(self.hass, CONF_BUDGET_ALERTS_ENABLED):
            return

        threshold_pct = int(global_option(self.hass, CONF_BUDGET_ALERT_THRESHOLD)) / 100.0
        monthly_budget = float(global_option(self.hass, CONF_BUDGET_MONTHLY))
        yearly_budget = float(global_option(self.hass, CONF_BUDGET_YEARLY))

        if monthly_budget <= 0 and yearly_budget <= 0:
            return

        currency_code = str(global_option(self.hass, CONF_BUDGET_CURRENCY))
        currency_symbol = BUDGET_CURRENCIES.get(currency_code, BUDGET_CURRENCIES[DEFAULT_BUDGET_CURRENCY])
        decimals = int(global_option(self.hass, CONF_CURRENCY_DECIMALS))

        # Use cached budget totals (recalculate if stale or missing)
        cache: dict[str, Any] | None = self.hass.data.get(DOMAIN, {}).get(BUDGET_CACHE_KEY)
        # Stale when old — OR when the local month/year rolled over since the
        # compute: the cached buckets are tied to the month they were computed
        # in, and a purely age-based rule fired a false "budget nearly
        # exhausted" alert for the NEW month during the first cached hour of
        # the 1st (bug audit 2026-08-22).
        now_local = dt_util.now()
        if (
            cache is None
            or (now_local - cache["last_updated"]).total_seconds() > 3600
            or cache["last_updated"].month != now_local.month
            or cache["last_updated"].year != now_local.year
        ):
            self.recalculate_budget_cache()
            cache = self.hass.data[DOMAIN][BUDGET_CACHE_KEY]

        monthly_spent: float = cache["monthly_spent"]
        yearly_spent: float = cache["yearly_spent"]

        # Check monthly
        if monthly_budget > 0 and monthly_spent >= monthly_budget * threshold_pct:
            await nm.async_budget_alert("monthly", monthly_spent, monthly_budget, currency_symbol, decimals=decimals)

        # Check yearly
        if yearly_budget > 0 and yearly_spent >= yearly_budget * threshold_pct:
            await nm.async_budget_alert("yearly", yearly_spent, yearly_budget, currency_symbol, decimals=decimals)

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

    def _window_open(self, task_id: str, task: Mapping[str, Any]) -> bool:
        """Whether the completion window (earliest_completion_days) lets the
        task be completed now. A task its sensor triggered is due: the
        window looked only at the date, which for a sensor task is its
        safety interval, so a counter task triggered on day 100 of 365
        with "not earlier than 30 days before" was refused as too early
        on every surface (bug audit 2026-11-08, T8-5)."""
        if MaintenanceTask.from_dict(dict(task)).can_complete_now:
            return True
        live = self.task_results.get(task_id)
        return live is not None and bool(live.trigger_active)

    def completion_blocked(self, task_id: str) -> bool:
        """True iff the task's completion window (earliest_completion_days)
        forbids completing it right now. The friendly pre-check of the WS, the
        to-do list and voice; complete_maintenance enforces the same rule."""
        task = self.merged_task(task_id)
        if not task:
            return False
        return not self._window_open(task_id, task)

    def unattended_refusal(self, task_id: str, *, source: str) -> str | None:
        """Why :meth:`complete_maintenance` would refuse completing the task
        now from a surface that asks nobody (``unattended``, no tag scan,
        dated now): the translation key it raises, or None. The reminder's
        Complete button asks this; the notification manager restated the
        gates and missed the inert one (DRY audit 2026-10-30, BR6-B7).
        tests/test_dry_audit_2026_11_07 pins the two against each other."""
        task = self.merged_task(task_id)
        if not task:
            return None
        prefill = quick_complete_values(task) if source not in COMPLETION_SOURCES_UNMANNED else {}
        if unattended_missing_fields(task, prefill=prefill):
            return "completion_details_required"
        if task.get("require_tag_scan"):
            return "tag_scan_required"
        if self._is_inert(task):
            return "task_inactive"
        try:
            if not self._window_open(task_id, task):
                return "too_early"
        except (KeyError, TypeError, ValueError):
            return None
        return None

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

    # --- Mutation Methods ---

    async def async_add_trigger_history_entry(
        self,
        task_id: str,
        trigger_value: float | None = None,
        trigger_change: dict[str, str] | None = None,
    ) -> None:
        """Add a TRIGGERED history entry to a task and persist (with the
        transition a state rule fired on, ``trigger_change``)."""
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            return
        # An inert task records nothing (bug audit 2026-09-26) — the sensor
        # platform no longer wires its triggers, this is the backstop for a
        # trigger that outlives a disable/archive/pause until the reload.
        if self._is_inert(merged[task_id]):
            return

        task = MaintenanceTask.from_dict(merged[task_id])
        task.add_history_entry(
            entry_type=HistoryEntryType.TRIGGERED,
            notes="Sensor trigger activated",
            trigger_value=trigger_value,
            trigger_change=trigger_change,
        )

        self._persist_dynamic_state(task_id, task)

    async def async_link_completion_photo(self, photo_doc_id: str, task_id: str) -> None:
        """Link an uploaded completion photo to its task (best-effort).

        The photo is already stored object-scoped by the upload view; this just
        appends the task to the doc's ``task_ids`` so it also surfaces under the
        task's documents and is deref'd on cleanup. Any failure (unknown id,
        store not loaded) is swallowed — it must never fail the completion.
        """
        try:
            store = self.hass.data[DOMAIN][DOCUMENT_STORE_KEY]
            doc = store.get(photo_doc_id)
            if doc is None:
                return
            linked = list(doc.get("task_ids") or [])
            if task_id not in linked:
                linked.append(task_id)
                await store.async_update(photo_doc_id, task_ids=linked)
        except (KeyError, AttributeError, OSError, ValueError):
            _LOGGER.debug("Could not link completion photo %s", photo_doc_id)

    async def complete_maintenance(
        self,
        task_id: str,
        notes: str | None = None,
        cost: float | None = None,
        duration: int | None = None,
        checklist_state: dict[str, bool] | None = None,
        feedback: str | None = None,
        completed_by: str | None = None,
        photo_doc_ids: list[str] | None = None,
        reading_value: float | None = None,
        reading_values: list[ReadingValue] | None = None,
        restock_quantity: float | None = None,
        used_parts: list[UsedPart] | None = None,
        consume_linked_parts: bool = False,
        auto: bool = False,
        unattended: bool = False,
        completed_at: datetime | None = None,
        tag_verified: bool = False,
        source: str | None = None,
        quick: bool = False,
        trigger_change: dict[str, str] | None = None,
        done_by: str | None = None,
        keep_turn: bool | None = None,
        restock_expires: date | None = None,
        restock_undated: bool = False,
        completed_by_named: bool = False,
    ) -> None:
        """Mark a task as completed and persist.

        ``restock_expires`` (D#292): the date on the package of what a buy
        task brought in; ``restock_undated``: it has none, whatever the
        part's shelf life says.

        ``completed_by`` is the account the completion comes from.
        ``done_by`` and ``keep_turn`` (#293) are the completion dialog's
        answers on a rotation: who did it, when that is not the account's
        person, and whether the person on duty keeps the turn. Without them
        the turn stays when another person of the rotation did it
        (helpers/assignees.keeps_turn_for).

        ``completed_by_named``: ``completed_by`` is a person the surface
        named (the action's ``completed_by``, the owner of a ticked to-do
        list), not the account in use. Shared with the task, they are who
        did it, as with the dialog's ``done_by`` (helpers/assignees.named_person).

        ``source`` (#173 follow-up) names the surface: panel, qr, nfc, button,
        todo, voice, notification_action, shopping_list, service,
        auto_recovery — carried by the completed event and by the optional
        completion notification (``notify_completed``).

        ``unattended`` marks a surface that cannot ask a human for anything —
        a button press, a to-do tick, an NFC tap, a notification button, a
        voice command. Those paths attach a canned provenance note
        ("Completed via NFC tag"), which must NOT be mistaken for the note a
        task demands: the point of a required note is that somebody wrote it.

        ``completed_at`` (#133) records the completion at a past moment
        (dialog date field / service parameter). Validated HERE — the one
        point the WS command and the HA service both funnel through. See
        :meth:`MaintenanceTask.complete` for the latest-vs-backfill split.

        ``quick`` (#233) is a one-tap completion (the task's *Quick
        complete*, from the QR code, the panel or a card). It and every
        unattended completion a person made record the task's prefill for
        what the caller did not pass: a note beats the canned provenance
        one, and a required note, cost or duration the prefill holds is
        answered. Automatic completions get none of it, nobody did the work.
        """
        # A deactivated account takes no turn: it keeps none here and is
        # passed by when the task is handed on (R10-7). Read BEFORE the
        # snapshot below: nothing may wait between it and the write, or a
        # change made meanwhile is overwritten by the snapshot (review
        # 2026-12-06, H7).
        rotates = bool((self.entry.data.get(CONF_TASKS, {}).get(task_id) or {}).get("rotation_strategy"))
        away = await async_refresh_away_users(self.hass) if rotates else frozenset()
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return

        if completed_at is not None:
            # Every date derived below (last_performed, the past-dated window
            # check, the cycle anchor) is the LOCAL day.
            completed_at = local_moment(completed_at)
            if completed_at > dt_util.now():
                raise ServiceValidationError(
                    "The completion date cannot be in the future",
                    translation_domain=DOMAIN,
                    translation_key="completed_at_in_future",
                )

        # #161 phase 2: a task with reading slots records the per-slot
        # snapshot, never the single scalar — refused HERE so an old cached
        # bundle or an automation cannot mix the two shapes on one entry.
        if reading_value is not None and merged[task_id].get("readings"):
            raise ServiceValidationError(
                "This task records named readings — use reading_values instead of reading_value",
                translation_domain=DOMAIN,
                translation_key="reading_slots_required",
            )

        # A shared device (a kitchen tablet) credits whoever is on duty, the
        # dialog's "done by" whoever it names; the history keeps the account
        # (#233 follow-up, #293).
        on_duty = merged[task_id]
        if on_duty.get("rotation_strategy") == BY_WEEKDAY:
            # The person the due date names, not a stored one (R10-1).
            on_duty = {**on_duty, "responsible_user_id": MaintenanceTask.from_dict(dict(on_duty)).responsible_user_id}
        if completed_by_named and not done_by:
            # A person somebody named, not an account several people use: the
            # shared-device rule has nothing to guess (R10-4).
            done_by = named_person(merged[task_id], completed_by)
        completed_by, completed_via = credited_user(self.hass, on_duty, completed_by, done_by)
        # #293: somebody stood in, so the person on duty keeps the turn.
        stands_in_for = None if auto else keeps_turn_for(merged[task_id], completed_by, keep_turn, away)
        prefill = (
            quick_complete_values(merged[task_id])
            if not auto and (quick or (unattended and (source or "") not in COMPLETION_SOURCES_UNMANNED))
            else {}
        )
        if prefill.get("notes"):
            notes = prefill["notes"]
        if cost is None:
            cost = prefill.get("cost")
        if duration is None:
            duration = prefill.get("duration")
        if feedback is None:
            feedback = prefill.get("feedback")

        # Required completion details. Checked HERE — the one point every
        # surface funnels through — so a task demanding a note cannot be
        # closed out from a button, the to-do list, an NFC tag, a
        # notification action, voice or a service call.
        #
        # Deliberately BEFORE the double-complete guard below: a rejected
        # attempt must not stamp that guard, or the corrected completion the
        # user makes seconds later (after filling in the dialog) would be
        # silently swallowed as a duplicate.
        #
        # Automatic completions are exempt — a self-clearing problem sensor
        # has nobody to ask, and a required photo would strand the task.
        if not auto:
            if unattended:
                # Nobody was asked, so nothing the caller attached counts as
                # an answer — a canned "Completed from the To-do list" note is
                # provenance, not the note the task demands. The task's own
                # prefill is (#233).
                missing = unattended_missing_fields(merged[task_id], prefill=prefill)
            else:
                missing = missing_completion_fields(
                    merged[task_id],
                    notes=notes,
                    cost=cost,
                    duration=duration,
                    photo_doc_ids=photo_doc_ids,
                    completed_by=completed_by,
                )
            if missing:
                raise ServiceValidationError(
                    translation_domain=DOMAIN,
                    translation_key="completion_details_required",
                    translation_placeholders={
                        "task_name": str(merged[task_id].get("name", task_id)),
                        "fields": ", ".join(missing),
                    },
                )

        # Proof of presence: a task flagged require_tag_scan only completes
        # from a surface that proves someone stood at the thing — an NFC tap
        # or the QR quick-complete. Checked at THIS choke point so every
        # other surface (panel, card, to-do, voice, notification button)
        # gets the same refusal. Automatic completions are exempt (a
        # recovered trigger has nobody to send to the machine), and
        # automations may assert the scan via the service's `via_tag_scan`.
        if not auto and not tag_verified and merged[task_id].get("require_tag_scan"):
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="tag_scan_required",
                translation_placeholders={
                    "task_name": str(merged[task_id].get("name", task_id)),
                },
            )

        # Inert tasks (bug audit 2026-08-29): the auto path refuses archived /
        # disabled tasks and paused objects (see async_auto_complete_on_recovery),
        # but the manual path let an NFC sticker on a retired machine, a stale
        # panel or a voice command record a completion on a task nobody can
        # see any more - rotation advanced, parts consumed. Same gate here.
        if not auto:
            self._require_active(task_id, merged[task_id], translation_key="task_inactive")

        # Completion window (earliest_completion_days) - at the choke point like
        # every other rule. The WS / to-do / voice surfaces pre-check it for a
        # friendly code, but the service, the dashboard button, an NFC tap and a
        # notification button reached this method with no gate at all (bug audit
        # 2026-08-29). A completion dated on a PAST day is a history correction,
        # not early work, and bypasses the window exactly like the WS pre-check.
        if not auto:
            if not is_past_dated(completed_at) and not self._window_open(task_id, merged[task_id]):
                raise ServiceValidationError(
                    translation_domain=DOMAIN,
                    translation_key="too_early",
                    translation_placeholders={"task_name": str(merged[task_id].get("name", task_id))},
                )

        # Household double-complete guard (journey M1): two people seeing the
        # same overdue task and both tapping Complete within seconds would
        # record two completions — duplicated history/cost and a DOUBLE
        # rotation advance (skipping a pool member). Within a short window the
        # second completion is treated as the same real-world action and
        # dropped; the tap still "succeeds" from the user's perspective
        # because the task is already completed. Deliberately a SEPARATE map
        # from _recently_completed: that one is also stamped by skip/reset,
        # and a complete right after a date-correction reset must go through.
        # An explicit completed_at is a deliberate backfill, not a double-tap
        # — it neither checks nor stamps the guard (a stamped guard would
        # swallow a normal completion made right after backfilling, and a
        # normal completion's stamp must not swallow the backfill).
        if completed_at is None and not auto:
            age = _double_tap_age(self._recent_manual_completions.get(task_id))
            if age is None:
                # A9-4: the window survives a reload of the object (the first
                # completion's part reconcile can cause one) — the record says
                # it as well as the memory of this coordinator did.
                age = _recorded_tap_age(merged[task_id], HistoryEntryType.COMPLETED, self._started_at)
            if age is not None:
                _LOGGER.info("Ignoring duplicate completion of %s within %.0fs (double-tap from a second device?)", task_id, age)
                return
            # Stamp the guard NOW, before any await (the photo-link below yields the
            # loop). Stamping only at the end let two photo-carrying completions in
            # the same tick both pass the check and interleave → double rotation /
            # part-consume / history entry.
            self._recent_manual_completions[task_id] = time.monotonic()

        if completed_at is not None:
            backfill_key = (task_id, completed_at.isoformat())
            if _double_tap_age(self._recent_backfills.get(backfill_key)) is not None:
                _LOGGER.info(
                    "Ignoring duplicate backdated completion of %s @ %s (double submit)",
                    task_id,
                    completed_at.isoformat(),
                )
                return
            self._recent_backfills[backfill_key] = time.monotonic()

        task = MaintenanceTask.from_dict(merged[task_id])
        pre_rotation_responsible = task.responsible_user_id
        effective_ts = completed_at if completed_at is not None else dt_util.now()
        # The label of the occurrence being completed — captured BEFORE the
        # phase cursor advances and the refresh moves on to the next events:
        # the completion notification names the step that was done (#139)
        # and the events it covered (#189), not the bare task name (bug audit
        # 2026-09-26).
        published_result = self.task_result(task_id)
        done_label = task_label(merged[task_id], published_result.next_event_titles if published_result is not None else None)

        # Compute actual interval before updating last_performed. Anchored on
        # the EFFECTIVE moment: "did it three days ago" must feed the real
        # elapsed interval into adaptive learning, and a pure backfill yields
        # a negative interval the learning guard below already rejects.
        actual_interval: int | None = None
        if task.last_performed:
            try:
                last = date.fromisoformat(task.last_performed)
                actual_interval = (effective_ts.date() - last).days
            except (ValueError, TypeError):
                actual_interval = None

        # #99: enrich the per-completion parts selection with names so the
        # history entry is readable without a part-id lookup. Since #130 the
        # AUTOMATIC path records too: with no explicit selection, the task's
        # consumes_parts links — exactly what async_handle_completion_parts
        # will consume below — go on the record, so completions from the
        # no-dialog surfaces (service, button, QR, to-do, voice, recovery)
        # stay correctable through the history editor like dialog ones.
        # A pure backfill (dated before the last completion) performed no work
        # in the CURRENT cycle: the automatic consumes_parts / buy-task restock
        # must not run for it (bug audit 2026-08-29) - an explicit used_parts
        # selection is still honoured. Mirrors MaintenanceTask.complete's
        # is_latest split (ISO-date string compare).
        # The very same split MaintenanceTask.complete makes (timestamp
        # anchors, not the bare date): a same-day completion dated BEFORE the
        # latest one recorded "used parts" in history while the stock stayed
        # untouched (bug audit 2026-09-12).
        _is_backfill = completed_at is not None and not task.would_be_latest(effective_ts)
        # The battery fleet task consumes per device, never its own links
        # (parts_runtime, #181): recorded anyway, they showed as used, were
        # valued in the budget and went back to the shelf on a history
        # delete, though they never left it (bug audit 2026-10-17, S-5).
        _automatic = not _is_backfill and not merged[task_id].get(BATTERY_FLEET_TASK_FLAG)
        # D#264: a surface without a parts list (the complete action) can ask
        # for the task's linked parts by name. They then count as an explicit
        # selection, which a backfill honours: an oil change entered for a
        # past date books its oil and filter like the panel's dialog does.
        if consume_linked_parts and used_parts is None and not merged[task_id].get(BATTERY_FLEET_TASK_FLAG):
            used_parts = [dict(link) for link in (_phase_effective(merged[task_id], "consumes_parts") or [])]  # type: ignore[misc]
        record_links = (
            used_parts
            if used_parts is not None
            else ((_phase_effective(merged[task_id], "consumes_parts") or []) if _automatic else [])
        )
        enriched_used: list[UsedPart] | None = None
        if used_parts is not None or record_links:

            def _part_name(link: Mapping[str, Any]) -> str:
                return part_link_name(self.hass, self.entry, link)

            enriched_used = [
                {
                    "part_id": link["part_id"],
                    "name": _part_name(link),
                    "quantity": link.get("quantity", 1),
                    # #130: keep the pool owner on the record so a later
                    # history edit can resolve the part without guessing.
                    **({"entry_id": link["entry_id"]} if link.get("entry_id") else {}),
                }
                for link in record_links
                if isinstance(link, dict) and link.get("part_id")
            ]

        is_latest = task.complete(
            notes=notes,
            cost=cost,
            duration=duration,
            checklist_state=checklist_state,
            feedback=feedback,
            completed_by=completed_by,
            photo_doc_ids=photo_doc_ids,
            reading_value=reading_value,
            reading_values=reading_values,
            used_parts=enriched_used,
            auto=auto,
            completed_at=completed_at,
            keep_turn=stands_in_for is not None,
            away=away,
        )
        # #170: the completion's reference number ("8.3-2") — handed out here,
        # in the one place every completion path passes, from the task's
        # high-water counter, so a deleted or backdated entry never renumbers.
        if task.history:
            task.history[-1]["ref_no"] = next_history_ref(self._store, task_id, task.history)
            if completed_via:
                task.history[-1]["completed_via"] = completed_via
            # What a state rule saw end the task by itself (the sensor, its
            # state, an update's versions): the history names the device.
            if trigger_change:
                task.history[-1]["trigger_change"] = dict(trigger_change)
            # #104: what the parts of this completion cost at this moment,
            # whether it was a purchase, and how it is booked — decided now,
            # so a later change of the setting never re-values it.
            annotate_completion(self.hass, self.entry, merged[task_id], task.history[-1])
        # #73: a completed cycle retires its in-cycle checklist ticks — the
        # snapshot that matters is in the history entry above. A pure backfill
        # closed no current cycle, so the live ticks stay.
        if is_latest:
            self._store.clear_checklist_progress(task_id)

        # Update adaptive scheduling if enabled. Gated on is_latest: a pure
        # backfill is not a fresh service interval (its negative
        # actual_interval would be rejected below anyway — the gate makes the
        # intent explicit).
        if is_latest and task.adaptive_config and task.adaptive_config.get("enabled"):
            if actual_interval is not None and actual_interval > 0:
                analyzer = IntervalAnalyzer()
                try:
                    updated_config = analyzer.update_on_completion(task.adaptive_config, actual_interval, feedback)
                    task.adaptive_config = updated_config
                except (TypeError, ValueError, ZeroDivisionError):  # hand-edited / imported adaptive_config
                    _LOGGER.warning("Adaptive learning skipped for %s: malformed adaptive_config", task_id)

        try:
            # A pure backfill closed no current cycle: the triggers keep their
            # progress (runtime hours, delta baseline, counts, an active
            # trigger) and no cooldown starts. It used to send the reset
            # signal like a fresh completion (bug audit 2026-10-16).
            sent_before = self._sent_marks(task_id)
            await self._persist_and_signal_task_change(task_id, task, occurrence_done=is_latest)
            if is_latest:
                self._completion_cooldown.add(task_id)
                # A new cycle: a skip right after it skips that one, it is
                # no double tap of a skip made before the completion.
                self._recent_skips.pop(task_id, None)
        except Exception:
            # The completion did not land on disk - release the double-tap
            # guard stamped above, or the user's retry within 30 s would be
            # swallowed as a duplicate of a completion that never happened
            # (bug audit 2026-08-29).
            if completed_at is None and not auto:
                self._recent_manual_completions.pop(task_id, None)
            elif completed_at is not None:
                self._recent_backfills.pop((task_id, completed_at.isoformat()), None)
            raise

        # Link the completion photos to this task so they also surface under
        # the object's documents and are deref'd correctly on cleanup.
        # Best-effort: a bad/removed doc_id must never block the completion.
        # AFTER the task is persisted: the model above is a snapshot of the
        # merged task, and this await used to sit between snapshot and write —
        # a trigger activation or a history edit landing during the document
        # store write was overwritten by the stale snapshot (bug audit
        # 2026-09-27).
        for photo_doc_id in photo_doc_ids or ():
            await self.async_link_completion_photo(photo_doc_id, task_id)

        # Shared-task rotation: advance_rotation() (inside task.complete)
        # mutates responsible_user_id, which is a STATIC config field — the
        # Store's dynamic overlay deliberately doesn't carry it. Persist the
        # rotated pointer to entry.data or the rotation evaporates with this
        # model object (the pointer never actually moved in released 2.17).
        # Ordered AFTER the store flush (journey I1): a crash between the two
        # writes then loses only the rotation — the completion is recorded,
        # and a retried completion can't double-advance the pointer.
        if task.responsible_user_id != pre_rotation_responsible:
            # A rotation by weekday derives its person on every read and
            # stores none (bug review 2026-12-05, R10-1).
            if task.rotation_strategy != BY_WEEKDAY:
                td = dict(self.entry.data.get(CONF_TASKS, {}).get(task_id, {}))
                td["responsible_user_id"] = task.responsible_user_id
                write_task(self.hass, self.entry, task_id, td)
            # The refresh inside the persist above ran before this write: its
            # data named the previous person until the next refresh, five
            # minutes on (bug audit 2026-10-16, C-M).
            published = self.task_result(task_id)
            if published is not None:
                published.task["responsible_user_id"] = task.responsible_user_id
                self.async_update_listeners()

        # Invalidate the budget cache when the entry carries money: a cost,
        # or the value of the parts it used ("when used", #104) — that one
        # alone left the totals stale until the next refresh hour (DRY audit
        # 2026-10-12, BR5-A9).
        last_entry = task.history[-1] if task.history else None
        if cost is not None or (last_entry is not None and last_entry.get("parts_cost") is not None):
            self.recalculate_budget_cache()

        # Spare parts: consume linked parts / restock a completed buy task.
        # Best-effort side effect — a broken part link must never fail the
        # completion. Runs AFTER persistence so a crash loses only stock math.
        # A buy reminder completed without an amount is the receipt of what
        # is on order, when something is (audit 2026-11-14, S9-2).
        if restock_quantity is None and is_latest:
            restock_quantity = ordered_packages(self.entry, merged[task_id])
        try:
            if is_latest or used_parts is not None:
                await async_handle_completion_parts(
                    self.hass,
                    self.entry,
                    merged[task_id],
                    restock_quantity=restock_quantity,
                    used_parts=used_parts,
                    restock_expires=restock_expires,
                    restock_undated=restock_undated,
                    restock_day=effective_ts.date(),
                )
        except Exception:
            _LOGGER.exception("Part consumption failed for task %s", task_id)

        # #104 "when used" bookkeeping: a purchase is stock, not spending —
        # what was actually paid becomes the part's price, so the parts it
        # bought are valued at that price when they are used.
        if is_latest and cost is not None and cost > 0:
            self._record_purchase_price(merged[task_id], float(cost), restock_quantity)

        # A status configured to notify ONCE (interval 0) stays silenced by the
        # _SENT_ONCE sentinel until something clears it; nothing did after a
        # completion, so a sensor task that re-triggered weeks later was never
        # announced again until HA restarted (bug audit 2026-08-29).
        # A rotation that handed the task on: the refresh inside the persist
        # still named the previous person, so a reminder of the new cycle it
        # sent went to them. Everything goes, and the next refresh tells the
        # next person (audit 2026-11-14, R9-2).
        # A rotation by weekday hands nothing on: the refresh inside the
        # persist already read the next person off the new due date, and
        # what it told them stays (review 2026-12-06, H4).
        if is_latest:
            handed_on = task.rotation_strategy != BY_WEEKDAY and task.responsible_user_id != pre_rotation_responsible
            self._clear_notification_state(task_id, reminded=merged[task_id], since=None if handed_on else sent_before)

        _LOGGER.debug("Maintenance completed: %s on %s", task.name, self.maintenance_object.name)

        # #173 follow-up: which surface completed it (see COMPLETION_SOURCES);
        # a trigger recovery names itself.
        effective_source = source or ("auto_recovery" if auto else None)

        # Fire event after persistence — power users wire HA automations on
        # this; the integration's own action_listener also subscribes here
        # to dispatch the per-task on_complete_action service-call.
        self.hass.bus.async_fire(
            EVENT_TASK_COMPLETED,
            self._lifecycle_event_payload(
                task,
                task_id,
                notes=notes,
                cost=cost,
                duration=duration,
                feedback=feedback,
                completed_by=completed_by,
                source=effective_source,
                # Recorded readings (#83 scalar / #161 phase 2 slots) so an
                # automation can forward a meter value without reading history.
                reading_value=reading_value,
                reading_values=reading_values,
                # #104: the value of the parts this completion used (None
                # when none carried a price) — the same figure the history
                # entry records.
                parts_cost=(task.history[-1].get("parts_cost") if task.history else None),
                # #133: the history entry's own timestamp — identical to what
                # the history records, so automations can attribute backdated
                # completions to the right period instead of time_fired.
                completed_at=effective_ts.isoformat(),
                # True when this completion was OLDER than the latest one (a
                # pure history backfill): the action listener skips
                # on_complete_action for those, and automations can filter.
                backfill=not is_latest,
            ),
        )
        # #173 follow-up: the opt-in completion notification (household news).
        # A backfill is bookkeeping, not news.
        if is_latest:
            await self._async_notify_completed(task_id, done_label, effective_source, completed_by, effective_ts.isoformat())

    async def async_auto_complete_on_recovery(
        self, task_id: str, trigger_value: float | None, *, change: dict[str, str] | None = None
    ) -> None:
        """Record a completion because the task's trigger cleared itself (#53).

        Called from ``BaseTrigger._on_trigger_deactivated`` when the task opted
        in via ``trigger_config.auto_complete_on_recovery``: the sensor
        recovering (salt refilled, filter swapped) IS the maintenance being
        done, so ``last_performed`` and the time-between-services statistics
        should reflect it. Runs through the canonical complete path (history,
        adaptive learning, events, on_complete_action). ``change`` is what a
        state rule saw end it (the sensor, its state, an update entity's
        versions); the history entry keeps it as its ``trigger_change``.
        """
        # A compound trigger has no single value, a state-change trigger only
        # its reset count — neither is a reading (None).
        if trigger_value is None:
            notes = "Auto-completed: sensor recovered"
        else:
            # A history note is read to find out what happened: four
            # decimals, where a reminder rounds to two.
            notes = f"Auto-completed: sensor recovered ({plain_number(trigger_value, digits=4)})"
        await self._async_auto_complete(task_id, notes, trigger_change=change)

    async def async_auto_complete_from_entity(self, task_id: str, entity_name: str, to_state: str, *, any_time: bool = False) -> None:
        """Record a completion because the task's ``complete_when`` entity
        changed to its state (D#229): the washer's door opened, so the laundry
        is out. Only while the task is due — opening the door between washes
        records nothing — unless the rule says any time (D#240): every run of
        the robot vacuum counts, and the weekly reminder only comes when it
        has not run for a week. ``helpers.complete_when`` matches the change;
        this decides on the task, from the read model the panel shows.
        """
        task_result = self.task_result(task_id)
        status = task_result.status if task_result is not None else None
        if not any_time and status not in NOTIFIABLE_STATUSES:
            _LOGGER.debug("Not completing %s from %s: the task is not due (%s)", task_id, entity_name, status)
            record_trace(self.hass, self.entry.entry_id, task_id, KIND_DONE_WHEN, entity=entity_name, state=to_state, result="not_due", status=str(status))
            return
        await self._async_auto_complete(
            task_id, f"Auto-completed: {entity_name} changed to {to_state}", source="auto_entity", done_when=(entity_name, to_state)
        )

    async def _async_auto_complete(
        self,
        task_id: str,
        notes: str,
        *,
        source: str | None = None,
        done_when: tuple[str, str] | None = None,
        trigger_change: dict[str, str] | None = None,
    ) -> None:
        """The automatic completions' shared gates: an inert task records
        nothing, and a completion moments ago is not repeated. ``done_when``
        (entity name, state) traces what a Done-when change came to."""

        def _trace(result: str) -> None:
            if done_when is not None:
                record_trace(self.hass, self.entry.entry_id, task_id, KIND_DONE_WHEN, entity=done_when[0], state=done_when[1], result=result)

        merged = self._get_merged_tasks_data()
        task_data = merged.get(task_id)
        if task_data is None:
            return
        # Inert tasks never auto-complete. A paused object fires nothing — the
        # periodic evaluator gates on this, but this event-driven recovery
        # path must too (else a paused object whose sensor recovers records a
        # real completion, defeating the pause). Silent, unlike the manual gates.
        if self._is_inert(task_data):
            _trace("inert")
            return
        # Race guard: if a completion was recorded moments ago (e.g. a manual
        # complete whose trigger reset crossed paths with a queued state
        # change, or the door opening as the sensor recovers), don't record a
        # second one.
        for entry in reversed(completed_entries(task_data.get("history"))):
            # parse_persisted_utc, NOT dt_util.parse_datetime: history can
            # hold NAIVE timestamps (the history-edit dialog sends
            # datetime-local without an offset), and `aware - naive` raised
            # TypeError OUTSIDE the old try — the recovery coroutine died and
            # the auto-completion was silently never recorded (bug audit
            # 2026-08-22). The UTC assumption is harmless for a 120 s guard.
            # Naive stamps are local time: read as UTC (the old rule) one lay
            # hours ahead east of UTC and blocked the auto-completion for
            # those hours (bug audit 2026-10-16).
            age = (dt_util.utcnow() - stamp_instant(entry.get("timestamp"))).total_seconds()
            if 0 <= age < 120:
                _LOGGER.debug("Skipping auto-complete for %s: completed %.0fs ago", task_id, age)
                _trace("recent")
                return
            break

        _LOGGER.info("Auto-completing task %s on %s: %s", task_id, self.maintenance_object.name, notes)
        _trace("counted")
        await self.complete_maintenance(task_id, notes=notes, auto=True, source=source, trigger_change=trigger_change)

    async def reset_maintenance(
        self,
        task_id: str,
        date: date | None = None,
    ) -> None:
        """Reset the last performed date of a task."""
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return
        # Same gate as complete/skip: a retired / disabled / paused task gets
        # no new cycle from a stale notification button or an old NFC sticker.
        self._require_active(task_id, merged[task_id], translation_key="task_inactive_reset")
        # A reset says when the task was last done — a day that has not come
        # yet is no answer. The service (any user, read tier) accepted
        # 9999-12-20: the next due date overflowed the calendar inside the
        # refresh and the object stayed dead across restarts (bug audit
        # 2026-09-27). Refused here, the choke point of the service, the WS
        # command and voice; same message as a future completion date.
        if date is not None and date > dt_util.now().date():
            raise ServiceValidationError(
                "The reset date cannot be in the future",
                translation_domain=DOMAIN,
                translation_key="completed_at_in_future",
            )

        # A reset starts a new cycle — a following completion or skip is a
        # NEW real-world action, never a double-tap of the previous one.
        self._recent_manual_completions.pop(task_id, None)
        self._recent_skips.pop(task_id, None)

        task = MaintenanceTask.from_dict(merged[task_id])
        task.reset(reset_date=date)
        # Like skip (#73): the checklist ticks belonged to the cycle the
        # reset ended (bug audit 2026-10-16, C-L).
        self._store.clear_checklist_progress(task_id)

        sent_before = self._sent_marks(task_id)
        await self._persist_and_signal_task_change(task_id, task)
        # After the persist, as complete does it: cleared before, a refresh
        # already running on the old snapshot saw the task overdue and
        # unstamped and sent the reminder again, its buttons carrying the
        # new cycle's token (bug audit 2026-10-17, C-4).
        self._clear_notification_state(task_id, reminded=merged[task_id], since=sent_before)

        _LOGGER.debug("Maintenance reset: %s on %s", task.name, self.maintenance_object.name)

        self.hass.bus.async_fire(
            EVENT_TASK_RESET,
            self._lifecycle_event_payload(
                task,
                task_id,
                # `date` is what the logbook and the docs read — the event
                # only carried `reset_date`, so every reset showed as "reset
                # to ?" since 2.19 (audit 2026-09-29). `reset_date` stays for
                # automations written against the old payload.
                date=task.last_performed,
                reset_date=task.last_performed,
            ),
        )

    async def async_postpone_task(self, task_id: str, until: date) -> None:
        """Postpone just the current occurrence to ``until`` (per-occurrence
        defer). Sets a one-shot ``due_override`` that the next completion clears;
        the cadence is untouched."""
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return
        self._require_active(task_id, merged[task_id], translation_key="task_inactive_postpone")
        # At most one maximum interval out, like the panel — enforced HERE so
        # voice ("postpone by 900 days" is one sentence away) cannot write the
        # override the WS pre-check refuses (voice audit 2026-09-30). Beyond
        # it the calendar's "next day" arithmetic overflowed (audit 2026-09-27).
        if until > dt_util.now().date() + timedelta(days=MAX_INTERVAL_DAYS):
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="postpone_too_far",
                translation_placeholders={"days": str(MAX_INTERVAL_DAYS)},
            )
        # A day already gone is no postponement: the task read as overdue
        # since then (bug audit 2026-10-16).
        if until < dt_util.now().date():
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="postpone_in_past")
        task = MaintenanceTask.from_dict(merged[task_id])
        # A done one-time task has nothing left to postpone: the override
        # brought it back as due (bug audit 2026-10-16, C-K).
        if task.is_done:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="postpone_done",
                translation_placeholders={"task_name": task.name},
            )
        task.due_override = until.isoformat()
        # Only the due date moves: the sensor triggers keep their progress
        # (runtime hours, counter baseline) — no reset signal, no cooldown.
        await self._persist_and_signal_task_change(task_id, task, occurrence_done=False)
        _LOGGER.debug("Occurrence postponed to %s: %s on %s", until, task.name, self.maintenance_object.name)

    async def async_restore_task_fields(
        self,
        task_id: str,
        dynamic: dict[str, Any],
        static: dict[str, Any],
    ) -> None:
        """Put a task back the way it was before one action (undo — by voice,
        or the panel's and the card's Undo after Complete).

        ``dynamic`` maps Store fields to their earlier values (``None`` = the
        field was absent); ``static`` does the same for the entry-level
        fields a voice action writes (the rotation pointer, the notes).
        Everything else is left as it is now — see ``helpers.voice_undo``
        for which fields those are and why.
        """
        if task_id not in (self.entry.data.get(CONF_TASKS) or {}):
            return
        self._store.update_task_state(task_id, **dynamic)
        current = dict(self.entry.data[CONF_TASKS][task_id])
        if any(current.get(key) != value for key, value in static.items()):
            for key, value in static.items():
                if value is None:
                    current.pop(key, None)
                else:
                    current[key] = value
            write_task(self.hass, self.entry, task_id, current)
        # The undone completion must not swallow the real one that follows it
        # as a double tap, nor hold the triggers in their post-completion
        # cooldown. That holds for a back-dated one too: undone and sent again
        # with the same moment (to add the forgotten note), it was dropped as
        # a "double submit" for 30 s.
        self._recent_manual_completions.pop(task_id, None)
        self._recent_skips.pop(task_id, None)
        self._recent_backfills = {key: ts for key, ts in self._recent_backfills.items() if key[0] != task_id}
        self._recently_completed.pop(task_id, None)
        self._completion_cooldown.discard(task_id)
        await self._store.async_save()
        # The undone entry's cost leaves the budget too: the undo bypassed
        # the budget refresh every other history write runs (BR5-A9).
        self.recalculate_budget_cache()
        await self.async_refresh_now()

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

    def _sent_marks(self, task_id: str) -> SentMarks | None:
        """What went out about the task, taken before a completion, skip or
        reset stores the new cycle (NotificationManager.sent_marks)."""
        nm = self.hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
        return nm.sent_marks(self.entry.entry_id, task_id) if isinstance(nm, NotificationManager) else None

    def _clear_notification_state(
        self, task_id: str, *, reminded: Mapping[str, Any] | None = None, since: SentMarks | None = None
    ) -> None:
        """Forget the per-status notification bookkeeping for a task.

        With ``reminded`` — the task as it was when its reminder went out,
        BEFORE a completion hands a rotation on — a reminder sent in this
        cycle is also taken off the phones. Only the reminder's own buttons
        did that: one closed in the panel, by voice or a tag stayed on the
        phones, and its Complete button then completed the NEXT cycle (bug
        audit 2026-10-16, N1; the buttons now also carry the cycle).
        ``since``: :meth:`_sent_marks` from before the new cycle was stored;
        a reminder of the new cycle sent meanwhile stays (N8-1).

        The notification manager lives on the shared runtime; it may be absent
        in tests or during teardown - then there is nothing to clear.
        """
        nm = self.hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
        if nm is None:
            return
        if reminded is None:
            nm.clear_task_state(self.entry.entry_id, task_id)
        else:
            nm.clear_and_dismiss(self.entry.entry_id, task_id, reminded, since=since)

    async def skip_maintenance(
        self,
        task_id: str,
        reason: str | None = None,
        as_missed: bool = False,
    ) -> None:
        """Skip the current maintenance cycle for a task."""
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return

        # #150: the per-task skip lock is enforced HERE — the choke point
        # every surface funnels through (WS, voice, vacation preview).
        if merged[task_id].get("allow_skip") is False:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="skip_disabled",
                translation_placeholders={"task_name": str(merged[task_id].get("name", task_id))},
            )

        # Same gate as complete_maintenance: a retired / disabled / paused
        # task must not get a new cycle from a stale notification button or
        # an old NFC sticker (bug review 2026-09-04).
        self._require_active(task_id, merged[task_id], translation_key="task_inactive_skip")

        # A second skip inside the double-tap window is the same tap (bug
        # audit 2026-10-16, C-G) — dropped like a doubled completion.
        age = _double_tap_age(self._recent_skips.get(task_id))
        if age is None:
            age = _recorded_tap_age(merged[task_id], HistoryEntryType.SKIPPED, self._started_at)  # A9-4
        if age is not None:
            _LOGGER.info("Ignoring duplicate skip of %s within %.0fs", task_id, age)
            return

        # Only now that the skip is going to happen: like reset, skipping
        # restarts the cycle — clear the double-tap window so a follow-up
        # completion counts. Doing this BEFORE the gates re-armed the "task
        # overdue" push for a locked task on every refused skip (bug review
        # 2026-09-04); the notification bookkeeping goes after the persist
        # (C-4, see reset_maintenance).
        self._recent_manual_completions.pop(task_id, None)

        task = MaintenanceTask.from_dict(merged[task_id])
        if not self._is_schedule_time_feature_enabled():
            # The refresh's rule: a stored time of day counts only while
            # the feature is on — read anyway, a task due later today was
            # recorded as missed (bug audit 2026-10-16).
            task.schedule_time = None
        # Skipping an already-overdue task means it lapsed → record it as MISSED
        # (not a deliberate skip). An explicit as_missed=True always wins.
        missed = as_missed or task.status == MaintenanceStatus.OVERDUE
        task.skip(reason=reason, as_missed=missed)
        # #73: skipping restarts the cycle — the ticks belong to the old one.
        self._store.clear_checklist_progress(task_id)

        # Stamped right before the first await, so a second tap waiting on
        # this one finds it; released when the skip did not land on disk,
        # or the retry would be swallowed as a duplicate of nothing.
        self._recent_skips[task_id] = time.monotonic()
        sent_before = self._sent_marks(task_id)
        try:
            await self._persist_and_signal_task_change(task_id, task)
        except Exception:
            self._recent_skips.pop(task_id, None)
            raise
        self._clear_notification_state(task_id, reminded=merged[task_id], since=sent_before)

        _LOGGER.debug("Maintenance skipped: %s on %s", task.name, self.maintenance_object.name)

        self.hass.bus.async_fire(
            EVENT_TASK_SKIPPED,
            self._lifecycle_event_payload(task, task_id, reason=reason),
        )


    def _record_purchase_price(self, task_data: Mapping[str, Any], cost: float, packages: float | None) -> None:
        """A buy reminder's paid cost goes into its part's price (per package
        with a package size, else per unit) — for a part that counts when
        used (its own choice, else the household's; #222). Averaged with the
        stock already there (#238); the purchase is in the stock by now."""
        ref = task_data.get(PART_REF_FIELD)
        parts = dict(self.entry.data.get(CONF_PARTS) or {})
        part = parts.get(ref.get("part_id")) if isinstance(ref, dict) else None
        if not isinstance(part, dict) or part_cost_mode(part, parts_cost_mode(self.hass), owner=self.entry) != COST_BASIS_USE:
            return
        owned = on_hand(part, self._store.get_part_stock(part["id"]), self._store.get_part_restoring(part["id"]))
        price = averaged_price(part, cost, packages, owned)
        if price is None or price > MAX_PART_COST or price == part.get("cost"):
            return
        parts[part["id"]] = {**part, "cost": price}
        self.hass.config_entries.async_update_entry(self.entry, data={**self.entry.data, CONF_PARTS: parts})

    async def _async_notify_completed(self, task_id: str, label: str, source: str | None, completed_by: str | None, completed_at: str) -> None:
        nm = self.hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
        if not isinstance(nm, NotificationManager):
            return
        try:
            await nm.async_task_completed(
                entry_id=self.entry.entry_id,
                task_id=task_id,
                task_name=label,
                object_name=self.maintenance_object.name,
                source=source,
                completed_by=completed_by,
                completed_at=completed_at,
                task_data=(self.entry.data.get(CONF_TASKS) or {}).get(task_id),
            )
        except Exception:  # a notification must never fail the completion
            _LOGGER.debug("Completion notification failed for %s", task_id, exc_info=True)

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

    def double_tap_age(self, task_id: str) -> float | None:
        """Seconds since the task's last manual completion while that is
        inside the double-tap window, else None. complete_maintenance drops a
        completion in that window; a surface that asks first can say so
        instead of reporting a plain success (the second tap read as done and
        recorded nothing, live 2026-11-01)."""
        return _double_tap_age(self._recent_manual_completions.get(task_id))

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

    async def async_apply_suggested_interval(self, task_id: str, interval: int) -> bool:
        """Apply a suggested interval to a task (static config → ConfigEntry);
        False when it was not applied — the panel said "applied" either way
        (bug audit 2026-10-16)."""
        tasks_data = dict(self.entry.data.get(CONF_TASKS, {}))
        if task_id not in tasks_data:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return False

        task_dict = dict(tasks_data[task_id])
        schedule = Schedule.parse(task_dict)
        if not _takes_day_suggestion(schedule):
            # Refused rather than rewritten: the suggestion is a day count
            # and the task's cadence is not (see _takes_day_suggestion).
            _LOGGER.warning(
                "Adaptive: suggested interval of %s days not applied to task %s — its schedule is not a day interval",
                interval,
                task_id,
            )
            return False
        fields = read_legacy_fields(task_dict)
        old_interval = fields["interval_days"]
        # The suggested interval is expressed in days; only the count (and, for
        # a sensor task without a safety interval, the kind) changes. Adaptive
        # is gated to day-based tasks upstream, so this can't reinterpret a
        # weeks/months/years task. The schedule was rebuilt from the flat
        # fields, which cannot say "only in season" or "ends after 5": the
        # seasonal window and the series end were lost (bug audit
        # 2026-10-16, W2).
        for key in FLAT_RECURRENCE_KEYS:
            task_dict.pop(key, None)
        task_dict["schedule"] = replace(schedule, kind=KIND_INTERVAL, every=interval, unit="days").to_dict()
        # The one task-write chokepoint (normalizes to the nested schedule).
        write_task(self.hass, self.entry, task_id, task_dict)
        await self.async_refresh_now()

        _LOGGER.info(
            "Adaptive: interval %s→%s for task %s",
            old_interval,
            interval,
            task_id,
        )
        return True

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

    def register_calendar_entity(self, calendar_entity: MaintenanceCalendar) -> None:
        """Register the calendar entity for state updates."""
        self._calendar_entity = calendar_entity

    def register_todo_entity(self, todo_entity: MaintenanceTodoList) -> None:
        """Register the global to-do list entity for state updates."""
        self._todo_entity = todo_entity
