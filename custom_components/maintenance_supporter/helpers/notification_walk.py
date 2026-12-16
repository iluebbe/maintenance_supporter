"""The walk: after a reminder's button, the next task at once.

With several tasks due, a phone shows a stack of reminders, or one summary
without buttons. The walk (global setting ``notification_walk_enabled``, off
by default) turns the buttons into a way through the list: a tap on Done,
Skip or Snooze sends the reminder of the next most urgent task right away,
without waiting for that task's own repeat interval.

What it is not: a second way of notifying. The next reminder is the task's
ordinary reminder, sent a little early through the ordinary path
(``NotificationManager.async_task_status_changed``), so every rule of a
reminder holds for it: the status switches, a muted task, the saved-view
scope, the vacation, a snooze, the daily limit, the task's own texts and
buttons. Only the repeat interval is set aside, and quiet hours end the walk
(the reminder is not held for the morning summary: its own turn comes).

Who gets it: the people the reminder that was tapped went to. A task of
somebody else is not pulled forward to their phone because another person
ticked something off.

The walk moves only after a tap that did something. An outdated reminder
(its cycle was closed elsewhere) is taken off the phones and nothing
follows; a completion that was refused keeps its reminder and nothing
follows either.
"""

from __future__ import annotations

from collections.abc import Collection, Mapping
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from ..const import CONF_NOTIFICATION_WALK_ENABLED, CONF_TASK_PRIORITY, CONF_TASKS, NOTIFIABLE_STATUSES, URGENT_STATUSES
from .aggregate import get_object_entries, object_name, priority_rank, task_results_of
from .assignees import task_user_ids
from .global_options import global_option
from .notification_gates import task_may_notify
from .notify_hooks import KIND_STATUS
from .phases import task_label

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .notification_manager import NotificationManager


@dataclass(frozen=True)
class WalkStep:
    """The next reminder of a walk: what ``async_task_status_changed`` takes."""

    entry_id: str
    task_id: str
    task_name: str
    object_name: str
    status: str
    days_until_due: int | None
    next_due: str | None
    responsible_user_id: str | None
    trigger_active: bool | None
    rank: tuple[int, int, int, str]


def walk_enabled(hass: HomeAssistant) -> bool:
    return bool(global_option(hass, CONF_NOTIFICATION_WALK_ENABLED))


def same_audience(task: Mapping[str, Any], audience: Collection[str]) -> bool:
    """Does this task's reminder go where the tapped one went? A reminder
    for named people is followed by a task of one of them; a reminder to the
    household's service by a task that names nobody."""
    users = task_user_ids(task)
    return bool(set(users) & set(audience)) if audience else not users


def walk_queue(
    hass: HomeAssistant,
    manager: NotificationManager,
    *,
    audience: Collection[str],
    after: tuple[str, str] | None = None,
) -> list[WalkStep]:
    """The tasks a walk could go on with, the most urgent first: overdue and
    triggered before due soon, then the task's priority, then the days it is
    over or has left, then its name. ``after`` is the task just acted on."""
    steps: list[WalkStep] = []
    for entry in get_object_entries(hass):
        configs = entry.data.get(CONF_TASKS) or {}
        of_object = object_name(entry)
        for task_id, result in task_results_of(entry).items():
            status = str(result.status)
            if status not in NOTIFIABLE_STATUSES or (entry.entry_id, task_id) == after:
                continue
            task = {**(configs.get(task_id) or {}), **result.task}
            if not same_audience(task, audience):
                continue
            if not task_may_notify(hass, entry.entry_id, task_id, status, task, kind=KIND_STATUS, manager=manager, next_due=result.next_due):
                continue
            name = task_label(result.task, result.next_event_titles)
            days = result.days_until_due
            steps.append(
                WalkStep(
                    entry_id=entry.entry_id,
                    task_id=task_id,
                    task_name=name,
                    object_name=of_object,
                    status=status,
                    days_until_due=days,
                    next_due=result.next_due,
                    responsible_user_id=result.task.get("responsible_user_id"),
                    trigger_active=result.trigger_active,
                    rank=(0 if status in URGENT_STATUSES else 1, priority_rank(task.get(CONF_TASK_PRIORITY)), days if days is not None else 0, name.casefold()),
                )
            )
    steps.sort(key=lambda step: step.rank)
    return steps


async def async_walk_on(
    hass: HomeAssistant,
    manager: NotificationManager | None,
    *,
    audience: Collection[str],
    after: tuple[str, str],
) -> WalkStep | None:
    """Send the next reminder of the walk. Returns the step that was offered
    to the notification manager (its gates may still hold it back), or None
    when the walk is off or has nothing left."""
    if manager is None or not walk_enabled(hass):
        return None
    queue = walk_queue(hass, manager, audience=audience, after=after)
    if not queue:
        return None
    step = queue[0]
    await manager.async_task_status_changed(
        entry_id=step.entry_id,
        task_id=step.task_id,
        task_name=step.task_name,
        object_name=step.object_name,
        new_status=step.status,
        days_until_due=step.days_until_due,
        next_due=step.next_due,
        responsible_user_id=step.responsible_user_id,
        trigger_active=step.trigger_active,
        walk=True,
    )
    return step
