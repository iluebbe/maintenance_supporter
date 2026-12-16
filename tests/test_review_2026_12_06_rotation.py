"""Review 2026-12-06, the rotation lane.

- H7: who is away is read before the completion's snapshot of the task
- M18: a deactivated account that holds the current turn does not stretch
  the list of coming turns
- H4: a rotation by weekday names its person on every read, so the readers
  of the stored task ask for the person of the due date: the per-user task
  list, the lead-time reminder's gates, the hand-on after a completion and
  an edit of the days
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any
from unittest.mock import patch

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.maintenance_supporter.const import CONF_TASKS, DOMAIN
from custom_components.maintenance_supporter.helpers import task_apply
from custom_components.maintenance_supporter.helpers.rotation_turns import (
    BY_WEEKDAY,
    upcoming_turns,
    with_current_assignee,
)
from custom_components.maintenance_supporter.websocket.users import ws_tasks_by_user

from .conftest import TASK_ID_1, call_ws_handler, make_ws_connection
from .test_bug_audit_2026_11_14 import _coordinator, _late_weekly
from .test_bug_review_2026_12_05_behaviour import ANNA, LENA, MUM, _rota

# complete_maintenance lives in the lifecycle part of the coordinator: the
# names it looks up are patched there.
COORDINATOR = "custom_components.maintenance_supporter.coordinator_lifecycle"


def _days(of_due: str, others: str, due: date) -> list[str]:
    """Seven weekdays: the due date's is ``of_due``'s, the rest ``others``'."""
    return [of_due if day == due.weekday() else others for day in range(7)]


async def _by_weekday(hass: HomeAssistant, **extra: Any) -> tuple[Any, str, str, date]:
    """A weekly task a day late that rotates by weekday: the due date is
    Ann's day, every other day Ben's. Done today, it comes due again on a
    day of Ben's, inside the warning window at once."""
    ann = await hass.auth.async_create_user("Ann")
    ben = await hass.auth.async_create_user("Ben")
    due = dt_util.now().date() - timedelta(days=1)
    obj, _phone = await _late_weekly(
        hass,
        assignee_pool=[ann.id, ben.id],
        rotation_strategy=BY_WEEKDAY,
        weekday_assignees=_days(ann.id, ben.id, due),
        interval_anchor="completion",
        **extra,
    )
    return obj, ann.id, ben.id, due


# ─── H7 ─────────────────────────────────────────────────────────────────────


async def test_h7_who_is_away_is_read_before_the_snapshot(hass: HomeAssistant) -> None:
    """Nothing may wait between the snapshot of the task and its write: what
    changed meanwhile would be overwritten."""
    ann = await hass.auth.async_create_user("Ann")
    ben = await hass.auth.async_create_user("Ben")
    obj, _phone = await _late_weekly(
        hass, assignee_pool=[ann.id, ben.id], rotation_strategy="round_robin", responsible_user_id=ann.id
    )
    coordinator = _coordinator(hass, obj)
    snapshots_before: list[int] = []

    with patch.object(coordinator, "_get_merged_tasks_data", wraps=coordinator._get_merged_tasks_data) as snapshot:

        async def away(_hass: HomeAssistant) -> frozenset[str]:
            snapshots_before.append(snapshot.call_count)
            return frozenset()

        with patch(f"{COORDINATOR}.async_refresh_away_users", away):
            await coordinator.complete_maintenance(TASK_ID_1, notes="mowed")
            await hass.async_block_till_done()
    assert snapshots_before == [0], "the accounts were read after the task was snapshotted"


# ─── M18 ────────────────────────────────────────────────────────────────────


def test_m18_a_deactivated_holder_of_the_turn_does_not_stretch_the_list() -> None:
    """The calendar asks for two dates per person. Anna holds the current
    turn and is deactivated: she gets no further one, and the list ends when
    the other two have theirs."""
    today = dt_util.now().date()
    turns = upcoming_turns(_rota("round_robin"), today=today, count=2, per_person=2, away={ANNA})
    assert [turn["user_id"] for turn in turns] == [ANNA, MUM, LENA, MUM, LENA]


# ─── H4 ─────────────────────────────────────────────────────────────────────


def test_h4_the_person_of_the_due_date_is_the_responsible_one() -> None:
    monday = date(2026, 12, 7)
    task = {"assignee_pool": [ANNA, MUM], "rotation_strategy": BY_WEEKDAY, "weekday_assignees": [ANNA, MUM, None, None, None, None, None]}
    assert with_current_assignee(task, monday)["responsible_user_id"] == ANNA
    assert with_current_assignee(task, (monday + timedelta(days=1)).isoformat())["responsible_user_id"] == MUM
    # A day nobody has, or no due date: everyone it is shared with.
    assert with_current_assignee(task, monday + timedelta(days=2))["responsible_user_id"] is None
    assert with_current_assignee(task, None)["responsible_user_id"] is None
    # Another rotation is read as stored, the same object.
    stored = {"assignee_pool": [ANNA, MUM], "rotation_strategy": "round_robin", "responsible_user_id": MUM}
    assert with_current_assignee(stored, monday) is stored


async def test_h4_the_per_user_list_follows_the_due_date(hass: HomeAssistant) -> None:
    obj, ann, ben, _due = await _by_weekday(hass)
    assert "responsible_user_id" not in obj.data[CONF_TASKS][TASK_ID_1], "a rotation by weekday stores no person"

    async def listed(user_id: str) -> list[str]:
        conn = make_ws_connection()
        await call_ws_handler(ws_tasks_by_user, hass, conn, {"id": 1, "type": f"{DOMAIN}/tasks/by_user", "user_id": user_id})
        return [task["id"] for task in conn.send_result.call_args[0][1]["tasks"]]

    assert await listed(ann) == [TASK_ID_1]
    assert await listed(ben) == [], "the task was listed for everybody on the rota"


# The gate that asks whose day it is: tests/test_review_2026_12_06_phase0.py
# (the lead reminder's kind has no view gate, so its caller asking changed
# nothing; the kinds that have one are asked there).


async def test_h4_a_completion_keeps_what_the_next_person_was_told(hass: HomeAssistant) -> None:
    """The refresh that stores the completion reads the next person off the
    new due date and tells them. That reminder is not taken back."""
    obj, ann, ben, _due = await _by_weekday(hass)
    coordinator = _coordinator(hass, obj)
    assert coordinator.data[CONF_TASKS][TASK_ID_1].task["responsible_user_id"] == ann
    with patch.object(coordinator, "_clear_notification_state", wraps=coordinator._clear_notification_state) as clear:
        await coordinator.complete_maintenance(TASK_ID_1, notes="mowed")
        await hass.async_block_till_done()
    assert coordinator.data[CONF_TASKS][TASK_ID_1].task["responsible_user_id"] == ben, "the next due date is a day of Ben's"
    assert clear.call_args.kwargs["since"] is not None, "the reminder of the new cycle was cleared with the old one"


def test_h4_new_days_hand_the_reminder_over(hass: HomeAssistant) -> None:
    old = {"name": "Bins", "assignee_pool": [ANNA, MUM], "rotation_strategy": BY_WEEKDAY, "weekday_assignees": [ANNA] * 7}
    new = {**old, "weekday_assignees": [MUM] * 7}
    with patch.object(task_apply, "_hand_over_reminder") as hand_over:
        task_apply.note_task_edit(hass, "entry", "task", old, new)
        assert hand_over.call_count == 1, "the person of the old days kept the reminder"
        assert hand_over.call_args.args[3]["weekday_assignees"] == [ANNA] * 7, "the phones of the old days are the ones to clear"
        # The same days: nothing to hand over.
        task_apply.note_task_edit(hass, "entry", "task", old, {**old, "name": "Bins out"})
        assert hand_over.call_count == 1
    # Under another rotation the days are only kept for later: no hand-over.
    kept = {**old, "rotation_strategy": "round_robin", "responsible_user_id": ANNA}
    with patch.object(task_apply, "_hand_over_reminder") as hand_over:
        task_apply.note_task_edit(hass, "entry", "task", kept, {**kept, "weekday_assignees": [MUM] * 7})
        assert hand_over.call_count == 0


# ─── the far overdue task (bug review 2026-12-05, left open then) ───────────


def test_a_daily_task_months_late_still_lists_its_coming_turns() -> None:
    today = dt_util.now().date()
    late = {**_rota("round_robin"), "interval_days": 1, "last_performed": (today - timedelta(days=120)).isoformat()}
    turns = upcoming_turns(late, today=today, count=4)
    assert [turn["user_id"] for turn in turns] == [ANNA, MUM, LENA, ANNA], "only the current turn was listed"
    assert all(date.fromisoformat(turn["date"]) > today for turn in turns[1:])
