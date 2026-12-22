"""The object coordinator's refresh and status engine.

``_async_update_data`` and what it runs on every refresh: each task's result
(status, due date, predictions, the trigger rule read without its listener),
the auto-resume of a pause, the calendar prefetch, reference numbers, the
to-do mirror, repair issues, status-change notifications and the budget
check. It reads the trigger bridge (``RefreshMixin`` inherits
``TriggerBridgeMixin``) and never the lifecycle part.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Mapping
from datetime import date
from typing import Any

from homeassistant.helpers import issue_registry as ir
from homeassistant.util import dt as dt_util

from .const import (
    BUDGET_CACHE_KEY,
    BUDGET_CURRENCIES,
    CONF_BUDGET_ALERT_THRESHOLD,
    CONF_BUDGET_ALERTS_ENABLED,
    CONF_BUDGET_CURRENCY,
    CONF_BUDGET_MONTHLY,
    CONF_BUDGET_YEARLY,
    CONF_CURRENCY_DECIMALS,
    CONF_NOTIFICATION_BUNDLE_THRESHOLD,
    CONF_NOTIFICATION_BUNDLING_ENABLED,
    CONF_OBJECT,
    CONF_TASKS,
    DEFAULT_BUDGET_CURRENCY,
    DEFAULT_INTERVAL_DAYS,
    DOMAIN,
    LIFECYCLE_HISTORY_TYPES,
    MISSING_ENTITY_THRESHOLD_REFRESHES,
    NOTIFIABLE_STATUSES,
    NOTIFICATION_MANAGER_KEY,
    STARTUP_GRACE_PERIOD_SECONDS,
    TRIGGER_COMPLETION_COOLDOWN_SECONDS,
    UNAVAILABLE_STATES,
    MaintenanceStatus,
    ScheduleType,
    TriggerEntityState,
)
from .coordinator_base import _double_tap_age, _takes_day_suggestion
from .coordinator_triggers import TriggerBridgeMixin
from .helpers.action_listener import action_entity_ids
from .helpers.assignees import task_user_ids
from .helpers.calendar_source import (
    all_calendar_entity_ids,
    async_refresh_calendar_occurrences,
    calendar_entity_ids,
    next_event_titles,
)
from .helpers.completes_itself import holds_until_done
from .helpers.dates import local_date_from_iso, parse_iso_date, parse_persisted_utc, stamp_instant
from .helpers.entry_tasks import write_tasks
from .helpers.global_options import global_option
from .helpers.interval_analyzer import IntervalAnalyzer, hemisphere, within_adaptive_limits
from .helpers.issues import (
    async_purge_task_issues,
    async_purge_unnamed_entity_issues,
    missing_trigger_issue_id,
    stale_action_issue_id,
)
from .helpers.notification_gates import task_may_notify
from .helpers.notification_manager import NotificationManager
from .helpers.notify_hooks import KIND_STATUS
from .helpers.pause import build_resumed_entry_data, pause_due_for_auto_resume, pauses_with_object, resume_task_data
from .helpers.phases import task_label
from .helpers.reference_numbers import assign_history_refs, assign_task_refs
from .helpers.status import combined_due, needs_both_legs
from .helpers.task_trace import observe_statuses
from .helpers.todo_mirror import TODO_MIRROR_KEY
from .helpers.trigger_fallback import counter_progress
from .models.maintenance_task import MaintenanceTask
from .models.task_result import CoordinatorData, TaskResult

# The coordinator's one logger, under the old module's name (see coordinator_base).
_LOGGER = logging.getLogger(f"{__package__}.coordinator")


def _notify_task_label(result: TaskResult) -> str:
    """Task name for notifications — the shared ``phases.task_label`` (due
    phase #139, next event titles #189) every surface now uses."""
    return task_label(result.task, result.next_event_titles)


# Trigger types whose refresh-time fallback reads the live entity states (the
# others read persisted counters): only a reading may end their episode.
_STATE_READING_TRIGGER_TYPES = frozenset({"threshold", "counter", "due_date"})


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


class RefreshMixin(TriggerBridgeMixin):
    """The refresh: every task's result, and what follows from a changed status."""

    def _log_analysis_failure(self, task_id: str, stage: str, message: str) -> None:
        """Log a swallowed analysis error — loudly once, then quietly.

        The refresh must survive it, but a silent debug line hid real breakage
        (an HA API change) before; repeats every refresh would flood the log.
        """
        key = (task_id, stage)
        level = logging.DEBUG if key in self._analysis_failures_logged else logging.WARNING
        self._analysis_failures_logged.add(key)
        _LOGGER.log(level, message, task_id, exc_info=True)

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
        write_tasks(self.hass, self.entry, {tid: resume_task_data(tid, tasks, self._store, today.isoformat()) for tid in due})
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
        task_result.trigger_problem = task._trigger_problem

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

                    # Environmental factor. Before the threshold's own forecast
                    # and within the limits the user set: applied last, it
                    # suggested 13 days beside a limit reached in 10, and 45
                    # with a maximum of 30 (bug round 2026-12-22, H3).
                    if prediction.environmental:
                        env = prediction.environmental
                        task_result.environmental_factor = env.adjustment_factor
                        task_result.environmental_entity = env.entity_id
                        task_result.environmental_correlation = env.correlation
                        si = task_result.suggested_interval
                        if si is not None and env.adjustment_factor != 1.0 and env.has_sufficient_data:
                            task_result.suggested_interval = within_adaptive_limits(adaptive_cfg, int(si * env.adjustment_factor))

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

            except Exception:  # noqa: BLE001 - one task's prediction failure must not break the whole coordinator update
                self._log_analysis_failure(task_id, "prediction", "Sensor prediction failed for task %s")

        if needs_both_legs(task.trigger_config):
            self._publish_combined_due(task, task_id, task_result)
        if task._trigger_active:
            # #296: since when, for the to-do rows of a task without a date.
            activation = self.announced_activation(task_id)
            task_result.triggered_since = local_date_from_iso(activation.get("timestamp")) if activation else None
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
        if not entity_ids and trigger_type != "template":
            return
        from .helpers.template_rule import render_verdict
        from .helpers.trigger_fallback import (
            evaluate_counter,
            evaluate_due_date,
            evaluate_idle,
            evaluate_runtime,
            evaluate_state_change,
            evaluate_template,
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
        elif trigger_type == "template":
            # No entity of its own: the template is rendered anew. Without
            # an answer (not true or false, an error, a false while an
            # entity it read has no state) the latch stays and the panel
            # gets the reason.
            result = evaluate_template(lambda text: render_verdict(self.hass, text), task.trigger_config)
            task._trigger_problem = result.problem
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
            if task._trigger_active and not result.active and trigger_type == "template":
                # The tracker renders a template about time (or about every
                # state) once a minute, this sweep whenever it runs. Ended
                # here, the trigger's own end was no longer the task's: no
                # "record as done", no trace (bug audit 2026-12-22, T6). So
                # the trigger is asked to look now, and ends it.
                look = getattr(self._trigger_hosts.get(task_id), "end_by_trigger", None)
                if callable(look) and look():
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
