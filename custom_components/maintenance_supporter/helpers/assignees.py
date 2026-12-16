"""Who a task is meant for: the one rule every per-person surface reads.

A task is meant for its responsible person (on a rotation, whoever's turn it
is). When nobody is responsible but the task is shared with people (*Shared
with* without a rotation, discussion #110), it is meant for each of them:
each is notified on their own phones and finds it under "my tasks". A task
with neither belongs to the household: its reminders go to the global notify
service, and no person filter matches it.
"""

from __future__ import annotations

from collections.abc import Collection, Mapping
from typing import Any

from homeassistant.core import HomeAssistant, State

from ..const import CONF_SHARED_DEVICE_USER_IDS, DOMAIN
from .global_options import global_option

#: ``hass.data[DOMAIN]`` key of :func:`away_user_ids`.
AWAY_USERS_KEY = "_away_user_ids"


def away_user_ids(hass: HomeAssistant) -> frozenset[str]:
    """The accounts that are deactivated in Home Assistant.

    A deactivated account cannot do a task, so a rotation passes it by: it
    is not handed the next turn and keeps none when somebody else did the
    task (bug review 2026-12-05, R10-7). Nothing is removed from the task:
    activated again, the person is back in the rotation. As read last by
    :func:`async_refresh_away_users` (at setup, when an account changes and
    with every completion), so the readers that cannot wait can ask.
    """
    away: frozenset[str] = hass.data.get(DOMAIN, {}).get(AWAY_USERS_KEY, frozenset())
    return away


async def async_refresh_away_users(hass: HomeAssistant) -> frozenset[str]:
    """Read the deactivated accounts again; returns them."""
    away = frozenset(u.id for u in await hass.auth.async_get_users() if not u.is_active)
    hass.data.setdefault(DOMAIN, {})[AWAY_USERS_KEY] = away
    return away


def shared_user_ids(task: Mapping[str, Any]) -> list[str]:
    """The HA user ids under *Shared with* (on a rotation, its members)."""
    pool = task.get("assignee_pool")
    if not isinstance(pool, list):
        return []
    return list(dict.fromkeys(u for u in pool if isinstance(u, str) and u))


def task_user_ids(task: Mapping[str, Any]) -> list[str]:
    """The HA user ids a task is meant for (see the module docstring)."""
    responsible = task.get("responsible_user_id")
    if isinstance(responsible, str) and responsible:
        return [responsible]
    return shared_user_ids(task)


def task_people(task: Mapping[str, Any]) -> list[str]:
    """Everybody a task belongs to: the people under *Shared with* (on a
    rotation, its members) and the responsible person, each once.

    Wider than :func:`task_user_ids`, which names who has to do it now: on
    a rotation that is whoever's turn it is, and these are all who take
    turns. A completion hands a rotation on, so the person on duty is
    another one before and after it; these people are the same either way
    (discussion #298: the news that a task is done reaches them all).
    """
    people = shared_user_ids(task)
    responsible = task.get("responsible_user_id")
    if isinstance(responsible, str) and responsible and responsible not in people:
        people.append(responsible)
    return people


def task_is_for(task: Mapping[str, Any], user_id: str | None) -> bool:
    """Is the task meant for this user — theirs, or shared with nobody on duty?"""
    return bool(user_id) and user_id in task_user_ids(task)


def _person_state(hass: HomeAssistant, user_id: str | None) -> State | None:
    """The person entity's state linked to a HA user, else None."""
    if not user_id:
        return None
    for state in hass.states.async_all("person"):
        if state.attributes.get("user_id") == user_id:
            return state
    return None


def person_of_user(hass: HomeAssistant, user_id: str | None) -> str | None:
    """The person entity linked to a HA user (``person.jane``), else None.

    The way automations name people: the same entity the ``update_task``
    action takes as ``responsible_user``.
    """
    state = _person_state(hass, user_id)
    return state.entity_id if state is not None else None


def task_people_attributes(hass: HomeAssistant, task: Mapping[str, Any]) -> dict[str, Any]:
    """Who a task is for, as the task sensor and ``list_tasks`` say it.

    * ``responsible_user_id`` / ``responsible_user`` (#210): the person on
      duty, as the user id and as the person entity (what ``update_task``
      takes as ``responsible_user``); None while nobody is responsible.
    * ``shared_with``: the person entities under *Shared with* (on a
      rotation, the people it rotates between).
    * ``assigned_user_ids`` / ``assigned_persons`` (#232): who the task is
      meant for by :func:`task_user_ids`: the responsible person, else
      everyone it is shared with. The people its reminders reach and whose
      "my tasks" list it, so a dashboard template that shows a task only to
      them agrees with both.
    """
    responsible = task.get("responsible_user_id") or None
    assigned = task_user_ids(task)
    return {
        "responsible_user_id": responsible,
        "responsible_user": person_of_user(hass, responsible),
        "shared_with": [p for u in shared_user_ids(task) if (p := person_of_user(hass, u))],
        "assigned_user_ids": assigned,
        "assigned_persons": [p for u in assigned if (p := person_of_user(hass, u))],
    }


def named_person(task: Mapping[str, Any], user_id: str | None) -> str | None:
    """The person a surface named as the one who did it (the action's
    ``completed_by``, the owner of a ticked to-do list), when they are one
    of the people the task is shared with; else None.

    Such a person is who did it, like the completion dialog's "done by":
    the shared-device rule is about an account that says nothing about who
    acted, and here somebody was named (bug review 2026-12-05, R10-4). A
    name outside the task's people stays what it was, the account.
    """
    return user_id if user_id and user_id in shared_user_ids(task) else None


def credited_user(
    hass: HomeAssistant, task: Mapping[str, Any], completed_by: str | None, done_by: str | None = None
) -> tuple[str | None, str | None]:
    """Who a completion counts for, and the account it was entered on.

    An account several people use (a kitchen tablet, Settings → Shared
    devices) says nothing about who did the work: its completion counts
    for whoever is on duty, the responsible person (on a rotation whose
    turn it is). That keeps "hold them responsible" and a least-completed
    rotation honest. Nobody on duty: the account keeps it.

    ``done_by`` (#293) is the person the completion dialog named. The
    completion counts for them, whoever's account it was entered on.

    Returns ``(completed_by, completed_via)``; ``completed_via`` is the
    account when the credit went to somebody else, else None.
    """
    if done_by:
        return done_by, (completed_by if completed_by and completed_by != done_by else None)
    if not completed_by:
        return completed_by, None
    devices = global_option(hass, CONF_SHARED_DEVICE_USER_IDS) or []
    on_duty = task.get("responsible_user_id")
    if completed_by in devices and isinstance(on_duty, str) and on_duty and on_duty != completed_by:
        return on_duty, completed_by
    return completed_by, None


#: Rotations that hand a task on when it is completed. The other two derive
#: the person on duty: least_completed from who did it how often, by_weekday
#: from the due date.
ROTATIONS_HANDED_ON = frozenset({"round_robin", "random"})


def keeps_turn_for(
    task: Mapping[str, Any], completed_by: str | None, keep_turn: bool | None = None, away: Collection[str] = ()
) -> str | None:
    """The person on duty, when somebody else did the task and the turn
    stays theirs (#293); None when the rotation moves on as usual.

    A rotation hands a task on when it is completed. Completed by somebody
    other than the person on duty, that passed them over: the daughter was
    out, the mother took the bins out, and the next one up was the sister.

    By default the turn stays when another person *of the rotation* did it.
    An account outside it (a parent who ticks off the children's chores, but
    takes no turn) acts for the person on duty, as it always did.
    ``keep_turn`` is the completion dialog's answer and decides either way.

    ``away`` are the deactivated accounts (:func:`away_user_ids`): a turn
    is never kept for one of them, whatever the dialog said, or the task
    stayed with an account nobody can use (R10-7).
    """
    pool = shared_user_ids(task)
    on_duty = task.get("responsible_user_id")
    if task.get("rotation_strategy") not in ROTATIONS_HANDED_ON or len(pool) < 2:
        return None
    if not isinstance(on_duty, str) or on_duty not in pool or not completed_by or completed_by == on_duty:
        return None
    if on_duty in away:
        return None
    stays = completed_by in pool if keep_turn is None else keep_turn
    return on_duty if stays else None


async def person_display_name(hass: HomeAssistant, user_id: str | None) -> str | None:
    """How the household calls a user: the person's name, else the login's,
    else None. Voice named the person, the "completed by" notification the
    login, so one completion read under two names (DRY audit 2026-10-12)."""
    state = _person_state(hass, user_id)
    if state is not None:
        return str(state.name)
    if not user_id:
        return None
    user = await hass.auth.async_get_user(user_id)
    return str(user.name) if user is not None and user.name else None
