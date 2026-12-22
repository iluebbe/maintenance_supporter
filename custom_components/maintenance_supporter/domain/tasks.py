"""Pausing and resuming one task.

Completing, skipping, resetting and postponing are the coordinator's
(``MaintenanceCoordinator``), creating, updating and deleting are in
``helpers/task_persist.py``; see the package docstring.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from homeassistant.util import dt as dt_util

from ..const import CONF_SNOOZE_DURATION_HOURS, CONF_TASKS, DOMAIN, NOTIFICATION_MANAGER_KEY
from ..helpers.aggregate import get_store
from ..helpers.entry_tasks import write_task
from ..helpers.global_options import global_option
from ..helpers.pause import clear_cycle_modifiers, reanchor_recurring_task
from ..helpers.result_check import PAUSED_FOR_KEY, waiting_for
from ..helpers.schedule import is_recurring
from .errors import DomainError, pause_until

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant


def stored_task(entry: ConfigEntry, task_id: str) -> Mapping[str, Any]:
    """A task as the entry stores it (the fields a user sets)."""
    task = entry.data.get(CONF_TASKS, {}).get(task_id)
    if task is None:
        raise DomainError("not_found", "Task not found", translation_key="task_no_longer_exists")
    return task  # type: ignore[no-any-return]


def snooze_task(hass: HomeAssistant, entry_id: str, task_id: str) -> dict[str, Any]:
    """Mute a task's reminders for the snooze duration from the settings.

    The due-soon, overdue and triggered reminders stay away that long; the
    schedule and the status do not change. Returns ``{"hours": …,
    "snoozed_until": …}``: a surface names the duration ("Snoozed" alone
    left users wondering for how long, #193).
    """
    manager = hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
    if manager is None:
        raise DomainError("unavailable", "Notifications not configured", translation_key="notify_not_configured")
    until = manager.snooze_task(entry_id, task_id)
    return {"hours": global_option(hass, CONF_SNOOZE_DURATION_HOURS), "snoozed_until": until.isoformat()}


async def async_pause_task(hass: HomeAssistant, entry: ConfigEntry, task_id: str, until: Any = None) -> dict[str, Any]:
    """Pause one task (#193): a frozen schedule and no reminders until it is
    resumed.

    The object pause, for one task: a filter that comes out of use for a
    while (items used in rotation). Resuming starts a fresh cycle, so the
    interval counts from the day it goes back in. ``until`` (a day ahead,
    optional) resumes it on that day.

    Returns ``{"paused_at": …, "paused_until": …}``.
    """
    task = dict(stored_task(entry, task_id))
    if task.get("archived_at") is not None:
        raise DomainError("archived", "An archived task cannot be paused", translation_key="archived_task_cannot_pause")
    if task.get("paused_at") is not None:
        raise DomainError("already_paused", "Task already paused", translation_key="already_paused")

    last_day = pause_until(until)

    task["paused_at"] = dt_util.now().isoformat()
    task["paused_until"] = last_day
    write_task(hass, entry, task_id, task)
    # Reload: a sensor task's triggers tear down (paused = inert) and every
    # per-task entity repaints as paused.
    await hass.config_entries.async_reload(entry.entry_id)
    return {"paused_at": task["paused_at"], "paused_until": task["paused_until"]}


async def async_resume_task(hass: HomeAssistant, entry: ConfigEntry, task_id: str, *, undo: bool = False) -> None:
    """End a task's pause: a recurring task starts a fresh cycle today. With
    ``undo`` (taking back a pause just made) it keeps its dates."""
    task = stored_task(entry, task_id)
    if task.get("paused_at") is None:
        raise DomainError("not_paused", "Task is not paused", translation_key="not_paused")

    # The unarchive order: the Store anchor first (its save is the only
    # await), then the static dict from a FRESH read, so a writer landing
    # during the disk write cannot be reverted by a stale copy.
    store = get_store(hass, entry.entry_id)
    # A task others wait for comes back due (see pause.wants_fresh_cycle).
    waited_for = bool(waiting_for(entry.data.get(CONF_TASKS, {}), task_id))
    recurring = not undo and task.get("archived_at") is None and is_recurring(task) and not waited_for
    today_iso = dt_util.now().date().isoformat()
    if recurring and store is not None:
        reanchor_recurring_task(task_id, store=store, today_iso=today_iso)
        await store.async_save()
    fresh = entry.data.get(CONF_TASKS, {}).get(task_id)
    if fresh is None:
        raise DomainError("not_found", "Task not found", translation_key="task_no_longer_exists")
    resumed = dict(fresh)
    resumed.pop("paused_at", None)
    resumed.pop("paused_until", None)
    # D#321: resumed by hand, it no longer waits for another task.
    resumed.pop(PAUSED_FOR_KEY, None)
    if recurring and store is None:
        reanchor_recurring_task(task_id, store=None, today_iso=today_iso, task_data=resumed)
    elif recurring:
        # The Store holds the fresh anchor; scrub the static shadow too.
        clear_cycle_modifiers(resumed)
    write_task(hass, entry, task_id, resumed)
    await hass.config_entries.async_reload(entry.entry_id)
