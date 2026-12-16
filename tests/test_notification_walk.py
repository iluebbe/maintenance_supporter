"""The walk: after a reminder's button, the next task at once.

``helpers/notification_walk`` and its hook in the button listener. With the
setting on, a tap on Done, Skip or Snooze sends the reminder of the next
most urgent task of the same people right away. The reminder is an ordinary
one, so it obeys what every reminder obeys; only the repeat interval is set
aside.

Held here: the order of the queue and how it moves on, that the walk is off
by default, that a tap that did nothing (an outdated reminder) starts
nothing, and that quiet hours, the vacation, a snooze and the status
switches stop it.
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import (
    CONF_ACTION_COMPLETE_ENABLED,
    CONF_ACTION_SKIP_ENABLED,
    CONF_ACTION_SNOOZE_ENABLED,
    CONF_MAX_NOTIFICATIONS_PER_DAY,
    CONF_NOTIFICATION_WALK_ENABLED,
    CONF_NOTIFY_DUE_SOON_ENABLED,
    CONF_QUIET_HOURS_ENABLED,
    CONF_QUIET_HOURS_END,
    CONF_QUIET_HOURS_START,
    CONF_TASK_PRIORITY,
    CONF_VACATION_ENABLED,
    CONF_VACATION_END,
    CONF_VACATION_START,
    DOMAIN,
    NOTIFICATION_MANAGER_KEY,
)
from custom_components.maintenance_supporter.helpers.aggregate import task_results_of
from custom_components.maintenance_supporter.helpers.global_options import global_option
from custom_components.maintenance_supporter.helpers.history import cycle_token
from custom_components.maintenance_supporter.helpers.notification_ids import action_id, task_tag
from custom_components.maintenance_supporter.helpers.notification_manager import notification_key
from custom_components.maintenance_supporter.helpers.notification_walk import same_audience, walk_enabled, walk_queue
from custom_components.maintenance_supporter.helpers.settings_sanitize import sanitize_settings_input

from .conftest import build_object_data, build_task_data, make_global_entry, make_object_entry, setup_integration

# Three tasks of one object: two overdue (one of them longer), one due soon.
LONG, SHORT, SOON = "walk_long_overdue", "walk_short_overdue", "walk_due_soon"
LATE = {LONG: 40, SHORT: 33, SOON: 27}  # days since done, on a 30-day rhythm


def _days_ago(days: int) -> str:
    return (dt_util.now().date() - timedelta(days=days)).isoformat()


def _tasks(**over: dict[str, Any]) -> dict[str, dict[str, Any]]:
    tasks = {
        task_id: build_task_data(task_id=task_id, name=task_id.replace("_", " "), interval_days=30, warning_days=7, last_performed=_days_ago(days), object_id="boiler")
        for task_id, days in LATE.items()
    }
    for task_id, fields in over.items():
        tasks[task_id].update(fields)
    return tasks


async def _household(hass: HomeAssistant, *, walk: bool = True, tasks: dict[str, dict[str, Any]] | None = None, **options: Any) -> tuple[MockConfigEntry, AsyncMock]:
    phone = AsyncMock()
    hass.services.async_register("notify", "test", phone)
    g = make_global_entry(
        hass,
        notifications_enabled=True,
        notify_service="notify.test",
        extra_data={
            CONF_QUIET_HOURS_ENABLED: False,
            CONF_ACTION_COMPLETE_ENABLED: True,
            CONF_ACTION_SKIP_ENABLED: True,
            CONF_ACTION_SNOOZE_ENABLED: True,
            CONF_NOTIFICATION_WALK_ENABLED: walk,
            **options,
        },
    )
    entry = make_object_entry(hass, tasks=tasks or _tasks(), name="Boiler", uid="boiler", object_data=build_object_data(name="Boiler", object_id="boiler"))
    await setup_integration(hass, g, entry)
    await hass.async_block_till_done()
    # Whatever the start sent or took for sent: the walk starts from a home
    # in which every task has had its reminder and waits for its interval.
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    for task_id in LATE:
        for status in ("overdue", "due_soon"):
            nm._last_notified[notification_key(entry.entry_id, task_id, status)] = dt_util.now()
    phone.reset_mock()
    return entry, phone


def _reminders(phone: AsyncMock) -> list[str]:
    """The tags of the reminders the phone was sent (dismissals left out)."""
    out = []
    for call in phone.call_args_list:
        data = dict(call.args[0].data)
        if data.get("message") != "clear_notification":
            out.append((data.get("data") or {}).get("tag"))
    return out


async def _tap(hass: HomeAssistant, entry: MockConfigEntry, verb: str, task_id: str, *, cycle: str | None = None) -> None:
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    if cycle is None:
        cycle = cycle_token(live.runtime_data.coordinator.merged_task(task_id).get("history"))
    hass.bus.async_fire("mobile_app_notification_action", {"action": action_id(verb, entry.entry_id, task_id, cycle)})
    await hass.async_block_till_done()


def _status(hass: HomeAssistant, entry: MockConfigEntry, task_id: str) -> str:
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    return str(task_results_of(live)[task_id].status)


# ─── the setting ─────────────────────────────────────────────────────────


def test_the_walk_is_a_switch_and_off_by_default(hass: HomeAssistant) -> None:
    make_global_entry(hass)
    assert global_option(hass, CONF_NOTIFICATION_WALK_ENABLED) is False
    assert walk_enabled(hass) is False
    filtered, err = sanitize_settings_input({CONF_NOTIFICATION_WALK_ENABLED: True})
    assert err is None and filtered == {CONF_NOTIFICATION_WALK_ENABLED: True}
    filtered, _ = sanitize_settings_input({CONF_NOTIFICATION_WALK_ENABLED: "yes"})
    assert CONF_NOTIFICATION_WALK_ENABLED not in filtered


def test_the_settings_answer_carries_the_switch() -> None:
    from custom_components.maintenance_supporter.websocket.dashboard import _build_full_settings

    assert _build_full_settings({})["notifications"]["walk_enabled"] is False
    assert _build_full_settings({CONF_NOTIFICATION_WALK_ENABLED: True})["notifications"]["walk_enabled"] is True


# ─── the queue ───────────────────────────────────────────────────────────


async def test_the_queue_is_the_most_urgent_first(hass: HomeAssistant) -> None:
    entry, _phone = await _household(hass)
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    queue = walk_queue(hass, nm, audience=[])
    assert [step.task_id for step in queue] == [LONG, SHORT, SOON], "overdue before due soon, the longer overdue first"
    assert [step.status for step in queue] == ["overdue", "overdue", "due_soon"]
    assert queue[0].object_name == "Boiler" and queue[0].days_until_due == -10
    assert [step.task_id for step in walk_queue(hass, nm, audience=[], after=(entry.entry_id, LONG))] == [SHORT, SOON]


async def test_a_high_priority_goes_first_among_the_urgent(hass: HomeAssistant) -> None:
    await _household(hass, tasks=_tasks(**{SHORT: {CONF_TASK_PRIORITY: "high"}, SOON: {CONF_TASK_PRIORITY: "high"}}))
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    assert [step.task_id for step in walk_queue(hass, nm, audience=[])] == [SHORT, LONG, SOON], "priority orders within urgent, not across it"


def test_a_reminder_is_followed_by_a_task_of_the_same_people() -> None:
    mine = {"responsible_user_id": "anna"}
    nobody: dict[str, Any] = {}
    # A reminder to the household's service: only tasks that name nobody.
    assert same_audience(nobody, []) and not same_audience(mine, [])
    # A reminder to Anna: her tasks, not the household's and not Ben's.
    assert same_audience(mine, ["anna"]) and not same_audience(nobody, ["anna"])
    assert not same_audience({"responsible_user_id": "ben"}, ["anna"])
    assert same_audience(mine, ["anna", "ben"])


async def test_another_persons_task_is_not_pulled_forward(hass: HomeAssistant) -> None:
    # A real user: a responsible person Home Assistant does not know is
    # taken off the task.
    anna = await hass.auth.async_create_user("Anna")
    entry, phone = await _household(hass, tasks=_tasks(**{LONG: {"responsible_user_id": anna.id}}))
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    assert [step.task_id for step in walk_queue(hass, nm, audience=[])] == [SHORT, SOON]
    assert [step.task_id for step in walk_queue(hass, nm, audience=[anna.id])] == [LONG]
    await _tap(hass, entry, "COMPLETE", SHORT)
    assert _reminders(phone) == [task_tag(SOON)], "the household's next task, not the one of the person"

    # And the other way round: Anna's reminder is followed by nothing of
    # the household's.
    phone.reset_mock()
    await _tap(hass, entry, "SKIP", LONG)
    assert _reminders(phone) == [], "Anna has no other task"


# ─── the walk ────────────────────────────────────────────────────────────


async def test_done_skip_and_snooze_each_bring_the_next_task(hass: HomeAssistant) -> None:
    entry, phone = await _household(hass)

    await _tap(hass, entry, "COMPLETE", SHORT)
    assert _status(hass, entry, SHORT) == "ok"
    assert _reminders(phone) == [task_tag(LONG)], "the most urgent task left, although its interval has not passed"
    sent = dict(phone.call_args_list[-1].args[0].data)
    assert "walk long overdue" in sent["message"] or "walk long overdue" in sent["title"]

    phone.reset_mock()
    await _tap(hass, entry, "SKIP", LONG)
    assert _reminders(phone) == [task_tag(SOON)]

    phone.reset_mock()
    await _tap(hass, entry, "SNOOZE", SOON)
    assert _reminders(phone) == [], "nothing is left: the walk ends without a word"


async def test_a_snooze_moves_on_and_the_snoozed_task_is_not_offered_again(hass: HomeAssistant) -> None:
    entry, phone = await _household(hass)
    await _tap(hass, entry, "SNOOZE", LONG)
    assert _reminders(phone) == [task_tag(SHORT)]
    phone.reset_mock()
    await _tap(hass, entry, "SNOOZE", SHORT)
    assert _reminders(phone) == [task_tag(SOON)], "the snoozed one is skipped although it is the most urgent"


async def test_without_the_setting_a_tap_brings_nothing(hass: HomeAssistant) -> None:
    entry, phone = await _household(hass, walk=False)
    await _tap(hass, entry, "COMPLETE", SHORT)
    assert _status(hass, entry, SHORT) == "ok"
    assert _reminders(phone) == []
    await _tap(hass, entry, "SNOOZE", LONG)
    assert _reminders(phone) == []


async def test_the_next_reminder_counts_as_the_tasks_reminder(hass: HomeAssistant) -> None:
    """Sent by the walk, the task has had its reminder: the refresh that
    follows does not send it a second time."""
    entry, phone = await _household(hass)
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    before = nm._last_notified[notification_key(entry.entry_id, LONG, "overdue")]
    await _tap(hass, entry, "COMPLETE", SHORT)
    assert nm._last_notified[notification_key(entry.entry_id, LONG, "overdue")] >= before
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    await live.runtime_data.coordinator.async_refresh_now()
    await hass.async_block_till_done()
    assert _reminders(phone) == [task_tag(LONG)], "once"


# ─── what stops it ───────────────────────────────────────────────────────


async def test_a_tap_on_an_outdated_reminder_starts_nothing(hass: HomeAssistant) -> None:
    """The cycle was closed elsewhere: the button does nothing, so nothing
    follows either (a reminder left on a second phone must not page the
    household)."""
    entry, phone = await _household(hass)
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    coordinator = live.runtime_data.coordinator
    old_cycle = cycle_token(coordinator.merged_task(SHORT).get("history"))
    await coordinator.complete_maintenance(SHORT)
    await hass.async_block_till_done()
    done = len(coordinator.merged_task(SHORT)["history"])
    phone.reset_mock()

    await _tap(hass, entry, "COMPLETE", SHORT, cycle=old_cycle)
    assert len(coordinator.merged_task(SHORT)["history"]) == done, "the outdated button completed nothing"
    assert _reminders(phone) == []

    hass.bus.async_fire("mobile_app_notification_action", {"action": "MS_COMPLETE_nonsense"})
    hass.bus.async_fire("mobile_app_notification_action", {"action": action_id("COMPLETE", None, None)})
    await hass.async_block_till_done()
    assert _reminders(phone) == [], "a broken id and the test push's button start nothing"


async def test_a_completion_the_task_refuses_starts_nothing(hass: HomeAssistant) -> None:
    """The task wants a cost a button cannot give: its reminder stays, and
    the walk does not go on past a task that is still open."""
    entry, phone = await _household(hass, tasks=_tasks(**{SHORT: {"required_completion_fields": ["cost"]}}))
    await _tap(hass, entry, "COMPLETE", SHORT)
    assert _status(hass, entry, SHORT) == "overdue", "nothing was completed"
    assert _reminders(phone) == []
    # Skipped, it is closed, and the walk goes on.
    await _tap(hass, entry, "SKIP", SHORT)
    assert _reminders(phone) == [task_tag(LONG)]


async def test_the_daily_limit_holds_for_the_next_task_too(hass: HomeAssistant) -> None:
    entry, phone = await _household(hass, **{CONF_MAX_NOTIFICATIONS_PER_DAY: 3})
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    nm._roll_day()
    nm._daily_count = 3
    await _tap(hass, entry, "COMPLETE", SHORT)
    assert _reminders(phone) == [], "the day's limit is reached"
    nm._daily_count = 0
    await _tap(hass, entry, "SNOOZE", LONG)
    assert _reminders(phone) == [task_tag(SOON)]


async def test_quiet_hours_end_the_walk_and_hold_nothing(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    entry, phone = await _household(hass, **{CONF_QUIET_HOURS_ENABLED: True, CONF_QUIET_HOURS_START: "22:00", CONF_QUIET_HOURS_END: "07:00"})
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    night = dt_util.now().replace(hour=23, minute=30, second=0, microsecond=0)
    freezer.move_to(night)
    for key in list(nm._last_notified):
        nm._last_notified[key] = dt_util.now()
    assert nm._is_quiet_hours()
    held_before = dict(nm._quiet_held)

    await _tap(hass, entry, "COMPLETE", SHORT)
    assert _status(hass, entry, SHORT) == "ok", "the tap itself is carried out"
    assert _reminders(phone) == []
    assert nm._quiet_held == held_before, "and the next task is not put into the morning's summary before its turn"


async def test_the_vacation_ends_the_walk(hass: HomeAssistant) -> None:
    today = dt_util.now().date()
    entry, phone = await _household(
        hass,
        **{CONF_VACATION_ENABLED: True, CONF_VACATION_START: (today - timedelta(days=1)).isoformat(), CONF_VACATION_END: (today + timedelta(days=5)).isoformat()},
    )
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    assert walk_queue(hass, nm, audience=[]) == []
    await _tap(hass, entry, "COMPLETE", SHORT)
    assert _reminders(phone) == []


async def test_a_status_that_is_switched_off_is_not_walked_to(hass: HomeAssistant) -> None:
    entry, phone = await _household(hass, **{CONF_NOTIFY_DUE_SOON_ENABLED: False})
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    assert [step.task_id for step in walk_queue(hass, nm, audience=[])] == [LONG, SHORT]
    await _tap(hass, entry, "COMPLETE", LONG)
    await _tap(hass, entry, "COMPLETE", SHORT)
    assert _reminders(phone) == [task_tag(SHORT)], "the due-soon task gets no reminder, walked to or not"


@pytest.mark.parametrize("verb", ["COMPLETE", "SKIP", "SNOOZE"])
async def test_the_last_task_ends_the_walk(hass: HomeAssistant, verb: str) -> None:
    tasks = {SHORT: _tasks()[SHORT]}
    entry, phone = await _household(hass, tasks=tasks)
    await _tap(hass, entry, verb, SHORT)
    assert _reminders(phone) == []
