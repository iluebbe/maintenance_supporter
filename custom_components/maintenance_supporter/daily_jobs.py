"""The timed jobs: the daily retention sweep (every 24 hours and once ten
minutes after each start), the 08:00 pass (weekly digest, warranty and
lead-time reminders, made up after a start that missed it) and the noon retry
of the lead-time reminders."""

from __future__ import annotations

import asyncio
import logging
from datetime import date, timedelta
from functools import partial
from typing import Any

from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import (
    CALLBACK_TYPE,
    HomeAssistant,
    callback,
)
from homeassistant.helpers.event import (
    async_call_later,
    async_track_time_change,
    async_track_time_interval,
)
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    CONF_OBJECT,
    CONF_REMINDER_LEAD_DAYS,
    CONF_WARRANTY_REMINDER_DAYS,
    CONF_WARRANTY_REMINDER_ENABLED,
    CONF_WEEKLY_DIGEST_ENABLED,
    DOMAIN,
    GLOBAL_UNIQUE_ID,
    NOTIFICATION_MANAGER_KEY,
    MaintenanceStatus,
)
from .helpers.aggregate import compute_status_counts, merged_tasks
from .helpers.aggregate import object_name as aggregate_object_name
from .helpers.coordinator_data import task_results
from .helpers.global_options import entry_option, get_global_entry
from .helpers.notification_gates import task_may_notify
from .helpers.notify_hooks import KIND_LEAD_TIME
from .helpers.numbers import is_whole
from .helpers.parts import PART_EXPIRY_WARNING_DAYS
from .helpers.pause import is_task_inert
from .helpers.phases import task_label
from .helpers.retention import async_run_retention_sweep
from .helpers.status import needs_both_legs
from .models.maintenance_task import MaintenanceTask


async def async_maybe_send_weekly_digest(hass: HomeAssistant, *, force: bool = False) -> None:
    """Send the opt-in weekly digest when it's due.

    Gated on: it being Monday (skipped when ``force``), the global
    ``weekly_digest_enabled`` setting, and there being something to report.
    Extracted from the daily 08:00 time-change tick so it's unit-testable and
    can be triggered directly.
    """
    if not force and dt_util.now().weekday() != 0:  # Monday only
        return
    global_entry = get_global_entry(hass)
    if global_entry is None:
        return
    if not entry_option(global_entry, CONF_WEEKLY_DIGEST_ENABLED):
        return

    counts = compute_status_counts(hass)
    overdue = int(counts.get("overdue", 0))
    due_soon = int(counts.get("due_soon", 0)) + int(counts.get("triggered", 0))
    if overdue == 0 and due_soon == 0:
        return  # nothing to report — stay silent
    nm = hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
    if nm is not None:
        await nm.async_send_weekly_digest(overdue, due_soon)


async def async_maybe_send_warranty_reminders(hass: HomeAssistant, *, force: bool = False) -> None:
    """Remind about maintenance-object warranties nearing expiry.

    Opt-in (``warranty_reminder_enabled``). Fires the day an object's warranty is
    exactly ``warranty_reminder_days`` days out — once, no per-object persistence
    needed. ``force`` widens it to the whole 0..N window (for the test hook).
    """
    global_entry = get_global_entry(hass)
    if global_entry is None:
        return
    if not entry_option(global_entry, CONF_WARRANTY_REMINDER_ENABLED):
        return
    days = int(entry_option(global_entry, CONF_WARRANTY_REMINDER_DAYS))
    today = dt_util.now().date()
    names: list[str] = []
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.unique_id == GLOBAL_UNIQUE_ID:
            continue
        obj = entry.data.get(CONF_OBJECT) or {}
        # A retired (archived) object's warranty is nobody's business any
        # more — the lead-reminder loop below already skipped them (bug audit
        # 2026-09-26). A paused object keeps its reminder: the warranty runs
        # out whether the pool is in its winter pause or not.
        if obj.get("archived_at") is not None:
            continue
        expiry = obj.get("warranty_expiry")
        if not expiry:
            continue
        try:
            delta = (date.fromisoformat(expiry) - today).days
        except (ValueError, TypeError):
            continue
        if delta == days or (force and 0 <= delta <= days):
            names.append(aggregate_object_name(entry))
    if not names:
        return
    nm = hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
    if nm is not None:
        await nm.async_send_warranty_reminder(names, days)


async def async_check_part_expiry_and_notify(hass: HomeAssistant) -> None:
    """D#292: take what is past its date off the stock, and say once what
    reaches its date soon. The booking happens whether or not anybody is
    notified: an expired filter is no stock with notifications off, too."""
    from .parts_runtime import async_check_part_expiry

    entries = [e for e in hass.config_entries.async_entries(DOMAIN) if e.unique_id != GLOBAL_UNIQUE_ID]
    expiring, expired = await async_check_part_expiry(hass, entries)
    if not expiring and not expired:
        return
    nm = hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
    if nm is not None:
        await nm.async_send_part_expiry(expiring, expired, PART_EXPIRY_WARNING_DAYS)


async def async_maybe_send_lead_reminders(hass: HomeAssistant) -> None:
    """Send extra lead-time reminders for tasks due in exactly N days.

    Opt-in via the ``reminder_lead_days`` list (e.g. [14, 3, 0]) — for every
    active task whose days-until-due matches one of the configured leads, one
    reminder fires through the notification manager (per-user routing, quiet
    hours, vacation, snooze, daily limit all apply). Runs from the daily
    08:00 tick, so each lead fires at most once per day per task, and once
    per cycle overall (the day-match only occurs on one day per lead).
    Complements — does not replace — the warning_days status-change path.
    """
    global_entry = get_global_entry(hass)
    if global_entry is None:
        return
    leads_raw = entry_option(global_entry, CONF_REMINDER_LEAD_DAYS) or []
    leads = {v for v in leads_raw if is_whole(v)}
    if not leads:
        return

    nm = hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
    if nm is None:
        return

    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.unique_id == GLOBAL_UNIQUE_ID:
            continue
        obj = entry.data.get(CONF_OBJECT) or {}
        if obj.get("archived_at") is not None:
            continue
        rd = getattr(entry, "runtime_data", None)
        coordinator = getattr(rd, "coordinator", None)
        if coordinator is None:
            continue
        # Merged data so last_performed reflects the Store, not stale entry data.
        merged = merged_tasks(entry)
        payload = task_results(coordinator)
        obj_name = aggregate_object_name(entry)
        for task_id, task_data in merged.items():
            # Disabled / archived task or a seasonally paused object (v2.20,
            # N3: schedules frozen) — the one inert predicate.
            if is_task_inert(task_data, obj):
                continue
            # The per-task gates the lead-time kind declares (#173 mute,
            # vacation, snooze) — before the model is even built.
            # A view that names a person asks who the task is for: under a
            # rotation by weekday the person of the due date, which the
            # gate reads from the published result (review 2026-12-06, H4).
            if not task_may_notify(hass, entry.entry_id, task_id, MaintenanceStatus.DUE_SOON, task_data, kind=KIND_LEAD_TIME, manager=nm):
                continue
            published = payload.get(task_id)
            task = MaintenanceTask.from_dict(task_data)
            # The days the panel shows: the published result (the refresh
            # applies what the model alone does not, the schedule-time
            # switch), the model only for a task not published yet (DRY audit
            # 2026-10-30, BR6-B12).
            days = published.days_until_due if published is not None else task.days_until_due
            next_due = published.next_due if published is not None else (task.next_due.isoformat() if task.next_due else None)
            # days == 0 is a valid lead ("on the due date"); negatives are the
            # overdue path's job (notify_overdue_interval_hours).
            if days is None or days < 0 or days not in leads:
                continue
            # A task that needs its trigger too is not due on a date while
            # the trigger is off: its "due in 3 days" came from the interval
            # alone, and on the day nothing fell due (#260).
            if needs_both_legs(task.trigger_config) and not (published.trigger_active if published is not None else task._trigger_active):
                continue
            await nm.async_send_lead_reminder(
                entry_id=entry.entry_id,
                task_id=task_id,
                # The label every other reminder carries (due phase #139,
                # next calendar events #189) — this one sent the bare name
                # (bug audit 2026-09-26).
                task_name=task_label(task_data, published.next_event_titles if published else None),
                object_name=obj_name,
                days=days,
                next_due=next_due,
                responsible_user_id=task.responsible_user_id,
                # D#250: a task its sensor completes gets no Complete / Skip.
                trigger_active=published.trigger_active if published else None,
            )


async def _retention_tick(hass: HomeAssistant, _now: Any) -> None:
    await async_run_retention_sweep(hass)


#: The hour of the morning pass (local), and where its last day is kept.
_LOGGER = logging.getLogger(__name__)

MORNING_PASS_HOUR = 8
_PASS_STORE_KEY = f"{DOMAIN}.daily_jobs"
_PASS_STORE_VERSION = 1
_PASS_RECORD = "daily_jobs_pass_record"
#: How long after a start the missed pass is made up: the objects have
#: their first refresh by then (the digest counts their statuses).
MORNING_CATCH_UP_DELAY = timedelta(minutes=2)


class _PassRecord:
    """The day the morning pass last ran, on disk (L9-7, bug audit
    2026-11-14): the pass is a timer at 08:00:00, and Home Assistant
    restarting then (an update, a backup) dropped the warranty reminder of
    that day and the weekly digest of that week."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, _PASS_STORE_VERSION, _PASS_STORE_KEY)
        self._day: str | None = None
        self._loaded = False
        #: Held by a pass from its look at the record to its mark. The timer
        #: at 08:00 and the catch-up two minutes after a start both wait for
        #: the disk (the record's load, a job's save): started around 07:58,
        #: each could find the day unmarked and the pass ran twice (review
        #: 2026-12-06, M3, follow-up T1).
        self.lock = asyncio.Lock()
        #: The day a pass was run in this process. The day on disk can also
        #: be one the catch-up only noted (a first start with no record
        #: sends nothing), and that is no pass for the timer to skip.
        self.passed: str | None = None

    async def async_last_day(self) -> str | None:
        if not self._loaded:
            raw = await self._store.async_load()
            # A mark made while the file was read is the newer word.
            if not self._loaded:
                day = raw.get("morning_pass") if isinstance(raw, dict) else None
                self._day = day if isinstance(day, str) else None
                self._loaded = True
        return self._day

    async def async_mark(self, day: str) -> None:
        self._day, self._loaded = day, True
        await self._store.async_save({"morning_pass": day})


def _pass_record(hass: HomeAssistant) -> _PassRecord:
    record: _PassRecord = hass.data.setdefault(DOMAIN, {}).setdefault(_PASS_RECORD, _PassRecord(hass))
    return record


async def _weekly_digest_tick(hass: HomeAssistant, _now: Any) -> None:
    """The timer at 08:00. A catch-up that got there first has done the
    day's pass (its load of the record began before 08:00 and ended after).
    One that only noted the day has not: the timer's pass is the day's."""
    record = _pass_record(hass)
    async with record.lock:
        if record.passed == dt_util.now().date().isoformat():
            return
        await _morning_pass(hass)


async def _morning_pass(hass: HomeAssistant) -> None:
    """The day's jobs and its mark; the caller holds the record's lock."""
    # Each job on its own: one that fails took the later ones with it, and
    # the day was never marked, so every start after 08:00 sent the digest
    # again (review 2026-12-06, M3).
    for job in (
        async_maybe_send_weekly_digest,
        async_maybe_send_warranty_reminders,
        async_check_part_expiry_and_notify,
        async_maybe_send_lead_reminders,
    ):
        try:
            await job(hass)
        except Exception:
            _LOGGER.exception("The morning pass's %s failed", getattr(job, "__name__", "job"))
    record, today = _pass_record(hass), dt_util.now().date().isoformat()
    record.passed = today
    await record.async_mark(today)


async def async_catch_up_morning_pass(hass: HomeAssistant, _now: Any = None) -> None:
    """Run the morning pass after a start that missed it: past 08:00 and not
    run today (L9-7). A first start with no record keeps today's date and
    sends nothing: the version before it may have sent today's at 08:00."""
    record = _pass_record(hass)
    async with record.lock:
        last = await record.async_last_day()
        now = dt_util.now()
        today = now.date().isoformat()
        if now.hour < MORNING_PASS_HOUR or last == today:
            return
        if last is None:
            await record.async_mark(today)
            return
        await _morning_pass(hass)


async def _lead_reminder_retry(hass: HomeAssistant, _now: Any) -> None:
    await async_maybe_send_lead_reminders(hass)


@callback
def async_track_daily_jobs(hass: HomeAssistant) -> list[CALLBACK_TYPE]:
    """Start the timers; returns their cancel callbacks, which the last
    entry's unload calls."""
    # v2.10.0: daily archive / auto-delete retention sweep (completed one-offs).
    # The pure decision logic + the sweep live in helpers/retention; this just
    # paces it once a day. First fire is +24h, which is plenty for a day-granular
    # policy (a freshly due archive simply waits for the next tick).
    retention_tick = partial(_retention_tick, hass)
    unsub_retention = async_track_time_interval(hass, retention_tick, timedelta(hours=24), cancel_on_shutdown=True)
    # ...and once ten minutes after each start: an install restarted every
    # night (backups, a power-saving host) never reached the 24-hour tick
    # and swept nothing (bug audit 2026-10-16, C-H).
    unsub_retention_boot = async_call_later(hass, timedelta(minutes=10), retention_tick)
    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, lambda _e: unsub_retention_boot())

    # v2.15.0: opt-in weekly digest — one summary notification on Monday morning.
    # Fires daily at 08:00 local; the gating lives in async_maybe_send_weekly_digest.
    unsub_digest = async_track_time_change(hass, partial(_weekly_digest_tick, hass), hour=MORNING_PASS_HOUR, minute=0, second=0)
    # L9-7: a start after 08:00 that missed today's pass makes it up.
    unsub_catch_up = async_call_later(hass, MORNING_CATCH_UP_DELAY, partial(async_catch_up_morning_pass, hass))
    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, lambda _e: unsub_catch_up())

    # The 08:00 tick drops lead reminders inside quiet hours; a quiet window
    # ending after 08:00 therefore silenced them for good (bug audit
    # 2026-08-29). A second, reminder-only pass at noon catches those - the
    # per-day dedup inside makes it a no-op when 08:00 already delivered.
    unsub_lead_retry = async_track_time_change(hass, partial(_lead_reminder_retry, hass), hour=12, minute=0, second=0)
    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, lambda _e: unsub_lead_retry())
    # async_track_time_change has no cancel_on_shutdown, so cancel it explicitly
    # on HA stop too — otherwise the daily timer lingers past shutdown when the
    # entries aren't formally unloaded (e.g. test teardown).
    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, lambda _e: unsub_digest())
    return [unsub_retention, unsub_retention_boot, unsub_digest, unsub_lead_retry, unsub_catch_up]
