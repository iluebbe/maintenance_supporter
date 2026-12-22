"""What follows a task's result: the tasks that wait for it, and what a failed one makes due (D#321).

The rules are in ``helpers/result_check``; here they act on the object's
tasks through the coordinator's own persist path. Tasks are read and written
with no ``await`` in between, as in ``coordinator_lifecycle``.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping
from datetime import date, datetime
from typing import Any

from homeassistant.util import dt as dt_util

from .const import CONF_TASKS, CompletionResult
from .coordinator_base import CoordinatorBase
from .helpers.dates import parse_iso_date
from .helpers.entry_tasks import write_tasks
from .helpers.pause import stop_waiting
from .helpers.result_check import PAUSED_FOR_KEY, follow_up_day, on_fail_of, waiting_for, waits_of
from .helpers.status import needs_both_legs
from .models.maintenance_task import MaintenanceTask
from .models.shapes import OnFail

# The coordinator's one logger, under the old module's name (see coordinator_base).
_LOGGER = logging.getLogger(f"{__package__}.coordinator")


class FollowUpMixin(CoordinatorBase):
    """Release the waiting tasks, make the follow-up due, pause the rest."""

    async def _async_apply_result_follow_ups(
        self, task_id: str, completed: Mapping[str, Any], done_at: datetime | None, result: str | None = None
    ) -> None:
        """D#321, after a task's cycle was closed (helpers/result_check): the
        tasks that waited for it start again, each with a fresh cycle from
        today (the rule of every resume; one that waits for a second task
        goes on waiting for that), and a failed result makes the
        task's follow-up task due and pauses the tasks that wait for it. A
        skip, a reset and a corrected date do the first half (``result``
        None); ``done_at`` is the moment the task was done.

        In this order: a follow-up task that fails itself hands the waiting
        ones on to ITS follow-up. Released last, they started again although
        the rule had just named them (bug audit 2026-12-22, R1).

        Best effort, like the parts: the completion is recorded, and what
        goes wrong here is logged, not raised at whoever completed.
        """
        try:
            today = dt_util.now().date()
            reload = False
            done_day = dt_util.as_local(done_at).date().isoformat() if done_at is not None else ""
            tasks = self.entry.data.get(CONF_TASKS) or {}
            release = waiting_for(tasks, task_id, done=done_day)
            if len(release) < len(waiting_for(tasks, task_id)) and not await self._async_make_due(task_id, today):
                # Done before the test failed, and nothing left to be due:
                # nobody may wait for it. (Otherwise it is due as before.)
                release = waiting_for(tasks, task_id)
            if release:
                # Read afresh, and written with nothing awaited in between.
                tasks = self.entry.data.get(CONF_TASKS) or {}
                write_tasks(
                    self.hass,
                    self.entry,
                    {tid: stop_waiting(tid, tasks, task_id, self._store, today.isoformat()) for tid in release if tid in tasks},
                )
                await self._store.async_save()
                reload = True
            rule = on_fail_of(completed, own_id=task_id) if result == CompletionResult.FAILED else None
            if rule is not None and done_at is not None:
                if await self._async_make_due(rule["due"], today, failed_on=done_day):
                    reload = self._pause_for(task_id, rule, done_at) or reload
                else:
                    _LOGGER.info("Task %s failed, but its follow-up task %s cannot be made due", task_id, rule["due"])
            if reload:
                # A paused sensor task has no triggers and a resumed one needs
                # them: only a reload takes them down or wires them.
                self.hass.config_entries.async_schedule_reload(self.entry.entry_id)
        except Exception:
            _LOGGER.exception("What follows the completion of task %s failed", task_id)

    async def async_done_day_moved(self, task_id: str) -> None:
        """The task's last-performed day was set by hand or followed a
        corrected history entry: what a completion on that day does for the
        tasks waiting for it (D#321). The date alone moved, so they stayed
        paused while the task they wait for was years away (R2)."""
        task = self._get_merged_tasks_data().get(task_id)
        if task is not None:
            day = parse_iso_date(str(task.get("last_performed") or "")[:10])
            await self._async_apply_result_follow_ups(task_id, task, dt_util.start_of_local_day(day) if day is not None else None)

    async def _async_make_due(self, follow_id: str, today: date, *, failed_on: str | None = None) -> bool:
        """Make the task *follow_id* due at once (D#321). False when there is
        nothing to make due: it is gone, retired, disabled, paused, a
        one-time task that is done, waiting for its sensor whatever its date
        says (R5), or done since the day the test failed (``failed_on``, a
        result entered later; R6).

        A task that is due already keeps its date: one overdue since last
        week is not "due today". The date is a postponement to today, so the
        task's next completion returns it to its own rhythm.
        """
        data = self._get_merged_tasks_data().get(follow_id)
        if data is None or self._is_inert(data):
            return False
        follow = MaintenanceTask.from_dict(data)
        if follow.is_done:
            return False
        if failed_on is not None and (follow.last_performed or "")[:10] > failed_on:
            return False
        if needs_both_legs(follow.trigger_config):
            live = self.task_result(follow_id)
            if live is None or not live.trigger_active:
                return False
        day = follow_up_day(follow.last_performed, today)
        due = follow.next_due
        if due is not None and due <= day:
            return True
        follow.due_override = day.isoformat()
        # Only the date moves, as for a postponement: no reset signal.
        await self._persist_and_signal_task_change(follow_id, follow, occurrence_done=False)
        return True

    def _pause_for(self, task_id: str, rule: OnFail, failed_at: datetime) -> bool:
        """Pause the tasks *rule* names until its follow-up task is done
        (D#321); True when one was paused. Read and written in one go. The
        pause begins when the test failed, not when that was entered: a
        replacement made in between ends it. One that waits already waits for
        this follow-up task as well: started again when the first was done,
        it ran while the device's other replacement was still open."""
        tasks = self.entry.data.get(CONF_TASKS) or {}
        wanted = [*rule.get("pause", []), *([task_id] if rule.get("pause_self") else [])]
        since = dt_util.as_local(failed_at).isoformat()
        failed_on = since[:10]
        paused: dict[str, dict[str, Any]] = {}
        for tid in wanted:
            stored = tasks.get(tid)
            # One that is gone or retired has nothing to pause, and a pause
            # somebody set stays theirs: it does not end with the follow-up.
            if not isinstance(stored, Mapping) or stored.get("archived_at") is not None:
                continue
            waits = waits_of(stored)
            if stored.get("paused_at") is not None and not waits:
                continue
            if waits.get(rule["due"], "") >= failed_on:
                continue
            marker = {PAUSED_FOR_KEY: {**waits, rule["due"]: failed_on}}
            paused[tid] = {**stored, **marker} if waits else {**stored, "paused_at": since, "paused_until": None, **marker}
        if paused:
            write_tasks(self.hass, self.entry, paused)
        return bool(paused)
