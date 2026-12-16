"""The completion news also reaches the people of a shared task (discussion #298).

``notify_completed`` sends the news that a task is done to the household
service. ``notify_completed_people`` says who else hears of it:

* ``household`` (the default): nobody else, as before.
* ``others``: each other person of the task (its rotation or *Shared with*
  and its responsible person), on their own phones. The person who completed
  it is left out.
* ``everyone``: the person who completed it too, always: also on a task that
  is not theirs, or nobody's.

Pinned here: who the people are; that a deactivated account gets nothing;
that a service gets the news once (shared by two people, the household
service itself, a phone in the household's notify group); that the payload
is the household's; that the gates are the household message's (the mode,
the per-task mute, the saved-view scope, quiet hours, the daily limit, which
counts one per completion); that the event fires once per completion; and
what happens without a household service and in event-only mode.
"""

from __future__ import annotations

from datetime import timedelta
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.core import Event, HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from custom_components.maintenance_supporter.const import (
    CONF_MAX_NOTIFICATIONS_PER_DAY,
    CONF_NOTIFICATION_TITLE_PREFIX,
    CONF_NOTIFY_COMPLETED,
    CONF_NOTIFY_EVENT_ONLY,
    CONF_NOTIFY_EXTRA_DATA,
    CONF_NOTIFY_SCOPE_VIEW_ID,
    CONF_QUIET_HOURS_ENABLED,
    CONF_TASKS,
    DOMAIN,
    EVENT_NOTIFICATION,
    NOTIFICATION_MANAGER_KEY,
)
from custom_components.maintenance_supporter.helpers import notify_hooks
from custom_components.maintenance_supporter.helpers.assignees import async_refresh_away_users
from custom_components.maintenance_supporter.helpers.notification_manager import NotificationManager

from .conftest import build_task_data, make_global_entry, make_object_entry, setup_integration

_NM = "custom_components.maintenance_supporter.helpers.notification_manager"

#: The setting, spelled out: the tests that pin what the household got before
#: the setting existed ran against the code without it.
PEOPLE = "notify_completed_people"

TASK = "t"
ENTRY = "e298"
URL = f"/maintenance-supporter?entry_id={ENTRY}&task_id={TASK}"


@pytest.fixture(autouse=True)
def _reset_template_memo() -> None:
    notify_hooks._last_failed_template = None


def _payload(message: str, *, title: str = "Task completed", **data: Any) -> dict[str, Any]:
    """What one service is called with for a completion of the task."""
    return {
        "title": title,
        "message": message,
        "data": {"tag": f"maintenance_{TASK}", "url": URL, "clickAction": URL, "notification_icon": "mdi:check-circle-outline", **data},
    }


BY_ANN = _payload("Water plants for Garden: completed in the panel — by Ann")


async def _users(hass: HomeAssistant) -> SimpleNamespace:
    accounts = {name.lower(): await hass.auth.async_create_user(name) for name in ("Ann", "Ben", "Cat")}
    return SimpleNamespace(accounts=accounts, **{name: user.id for name, user in accounts.items()})


def _notify(hass: HomeAssistant, name: str) -> AsyncMock:
    calls = AsyncMock()
    hass.services.async_register("notify", name, calls)
    return calls


def _home(
    hass: HomeAssistant,
    u: SimpleNamespace,
    *,
    people: str | None = None,
    mode: str = "all",
    service: str = "notify.test",
    task: dict[str, Any] | None = None,
    **options: Any,
) -> SimpleNamespace:
    """A household service, a phone per person and one task: by default a
    rotation between Ann, Ben and Cat with Ben on duty."""
    extra: dict[str, Any] = {CONF_QUIET_HOURS_ENABLED: False, CONF_NOTIFY_COMPLETED: mode, **options}
    if people is not None:
        extra[PEOPLE] = people
    make_global_entry(hass, notifications_enabled=True, notify_service=service, extra_data=extra)
    data = build_task_data(task_id=TASK, name="Water plants", last_performed=(dt_util.now().date() - timedelta(days=3)).isoformat())
    data.update({"assignee_pool": [u.ann, u.ben, u.cat], "rotation_strategy": "round_robin", "responsible_user_id": u.ben} if task is None else task)
    entry = make_object_entry(hass, tasks={TASK: data}, name="Garden", uid="d298", entry_id=ENTRY)
    services = {name: _notify(hass, name) for name in ("test", "mobile_app_ann", "mobile_app_ben", "mobile_app_cat")}
    events: list[Event] = []
    hass.bus.async_listen(EVENT_NOTIFICATION, events.append)
    return SimpleNamespace(
        entry=entry,
        nm=NotificationManager(hass),
        events=events,
        household=services["test"],
        ann=services["mobile_app_ann"],
        ben=services["mobile_app_ben"],
        cat=services["mobile_app_cat"],
        phones={u.ann: ["notify.mobile_app_ann"], u.ben: ["notify.mobile_app_ben"], u.cat: ["notify.mobile_app_cat"]},
        lookup=AsyncMock(),
    )


async def _done(hass: HomeAssistant, home: SimpleNamespace, *, by: str | None = None, source: str = "panel") -> bool:
    """One completion, as the coordinator announces it."""

    async def _lookup(_hass: HomeAssistant, user_id: str) -> list[str]:
        return list(home.phones.get(user_id, []))

    home.lookup = AsyncMock(side_effect=_lookup)
    with patch(f"{_NM}.get_user_notify_services", home.lookup):
        sent = await home.nm.async_task_completed(
            entry_id=ENTRY,
            task_id=TASK,
            task_name="Water plants",
            object_name="Garden",
            source=source,
            completed_by=by,
            completed_at="2026-12-09T10:00:00+00:00",
            task_data=home.entry.data[CONF_TASKS][TASK],
        )
        await hass.async_block_till_done()
    return bool(sent)


def _counts(home: SimpleNamespace) -> tuple[int, int, int, int]:
    """How often each was called: the household service, Ann, Ben, Cat."""
    return (home.household.await_count, home.ann.await_count, home.ben.await_count, home.cat.await_count)


def _sent(calls: AsyncMock) -> list[dict[str, Any]]:
    return [dict(call.args[0].data) for call in calls.await_args_list]


# ─── household: what it was before the setting ──────────────────────────────


@pytest.mark.parametrize("people", [None, "household", "somebody"])
async def test_pin_household_only_is_what_it_was(hass: HomeAssistant, people: str | None) -> None:
    """Unset, ``household`` and a value nobody knows: the household service
    gets the one message it always got, and nobody's phone is looked up."""
    u = await _users(hass)
    home = _home(hass, u, people=people)
    assert await _done(hass, home, by=u.ann) is True
    assert _counts(home) == (1, 0, 0, 0)
    assert _sent(home.household) == [BY_ANN]
    assert home.lookup.await_count == 0, "nobody's phones are looked up for household news"
    assert len(home.events) == 1 and home.events[0].data["target"] == "notify.test"
    assert home.nm._daily_count == 1


async def test_pin_household_only_without_a_household_service_sends_nothing(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, service="")
    assert await _done(hass, home, by=u.ann) is False
    assert _counts(home) == (0, 0, 0, 0) and not home.events and home.nm._daily_count == 0
    assert home.lookup.await_count == 0


# ─── who the people are ─────────────────────────────────────────────────────


def test_the_people_of_a_task_are_its_pool_and_its_responsible_person_each_once() -> None:
    from custom_components.maintenance_supporter.helpers.assignees import task_people

    assert task_people({}) == []
    assert task_people({"responsible_user_id": "b"}) == ["b"]
    assert task_people({"assignee_pool": ["a", "b"]}) == ["a", "b"]
    assert task_people({"assignee_pool": ["a", "b", "a"], "responsible_user_id": "b"}) == ["a", "b"]
    assert task_people({"assignee_pool": ["a", "b"], "responsible_user_id": "c"}) == ["a", "b", "c"], "somebody responsible outside the pool"
    assert task_people({"assignee_pool": ["a", "", None, 7], "responsible_user_id": ""}) == ["a"]
    assert task_people({"assignee_pool": "a", "responsible_user_id": None}) == []


async def test_others_reaches_every_other_person_and_not_who_completed_it(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="others")
    assert await _done(hass, home, by=u.ann) is True
    assert _counts(home) == (1, 0, 1, 1)
    # The same payload as the household's: tag, deep link, text.
    assert _sent(home.household) == [BY_ANN] and _sent(home.ben) == [BY_ANN] and _sent(home.cat) == [BY_ANN]


async def test_everyone_reaches_who_completed_it_too(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone")
    assert await _done(hass, home, by=u.ann) is True
    assert _counts(home) == (1, 1, 1, 1)
    assert _sent(home.ann) == [BY_ANN]


async def test_a_completion_nobody_made_leaves_nobody_out(hass: HomeAssistant) -> None:
    """A sensor, an automation, the to-do list: no ``completed_by``."""
    u = await _users(hass)
    home = _home(hass, u, people="others")
    assert await _done(hass, home, by=None, source="auto_recovery") is True
    assert _counts(home) == (1, 1, 1, 1)
    assert _sent(home.ann) == [_payload("Water plants for Garden: auto-completed, the sensor recovered")]


@pytest.mark.parametrize(
    ("people", "by", "expected"),
    [
        ("others", "ann", (1, 0, 1, 0)),  # somebody else did it: the responsible person hears of it
        ("others", "ben", (1, 0, 0, 0)),  # they did it themselves
        ("everyone", "ben", (1, 0, 1, 0)),  # ... and want the confirmation
        ("everyone", "ann", (1, 1, 1, 0)),  # ... also for a task that is not theirs
    ],
)
async def test_one_responsible_person_without_a_pool(hass: HomeAssistant, people: str, by: str, expected: tuple[int, ...]) -> None:
    u = await _users(hass)
    home = _home(hass, u, people=people, task={"responsible_user_id": u.ben})
    assert await _done(hass, home, by=getattr(u, by)) is True
    assert _counts(home) == expected


@pytest.mark.parametrize(
    ("people", "by", "expected"),
    [
        ("everyone", "ann", (1, 1, 0, 0)),  # the confirmation
        ("everyone", None, (1, 0, 0, 0)),  # a sensor: nobody to confirm it to
        ("others", "ann", (1, 0, 0, 0)),
    ],
)
async def test_a_task_of_nobody(hass: HomeAssistant, people: str, by: str | None, expected: tuple[int, ...]) -> None:
    """Household news, and with ``everyone`` the confirmation for whoever
    completed it."""
    u = await _users(hass)
    home = _home(hass, u, people=people, task={})
    assert await _done(hass, home, by=getattr(u, by) if by else None, source="panel" if by else "auto_recovery") is True
    assert _counts(home) == expected


async def test_who_completed_it_gets_nothing_on_a_deactivated_account(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone", task={"responsible_user_id": u.ben})
    await hass.auth.async_deactivate_user(u.accounts["cat"])
    await async_refresh_away_users(hass)
    assert await _done(hass, home, by=u.cat) is True
    assert _counts(home) == (1, 0, 1, 0)


async def test_a_deactivated_account_gets_nothing(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone")
    await hass.auth.async_deactivate_user(u.accounts["cat"])
    await async_refresh_away_users(hass)
    assert await _done(hass, home, by=u.ann) is True
    assert _counts(home) == (1, 1, 1, 0)
    assert u.cat not in [call.args[1] for call in home.lookup.await_args_list]


# ─── each service once ──────────────────────────────────────────────────────


async def test_a_service_two_people_share_is_called_once(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone")
    tablet = _notify(hass, "mobile_app_tablet")
    home.phones = {u.ann: ["notify.mobile_app_tablet"], u.ben: ["notify.mobile_app_tablet", "notify.mobile_app_ben"], u.cat: ["notify.mobile_app_cat"]}
    assert await _done(hass, home, by=u.ann) is True
    assert tablet.await_count == 1
    assert _counts(home) == (1, 0, 1, 1)


async def test_a_phone_that_is_the_household_service_gets_it_once(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone", service="notify.mobile_app_ben")
    assert await _done(hass, home, by=u.ann) is True
    assert _counts(home) == (0, 1, 1, 1)
    assert home.events[0].data["target"] == "notify.mobile_app_ben"


async def test_a_phone_in_the_households_notify_group_gets_it_once(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone", service="notify.family")
    group = {"platform": "group", "name": "family", "services": [{"action": "mobile_app_ann"}, {"action": "test"}]}
    assert await async_setup_component(hass, "notify", {"notify": [group]})
    await hass.async_block_till_done()
    assert hass.services.has_service("notify", "family")
    assert await _done(hass, home, by=u.ann) is True
    # Ann through the group only, Ben and Cat on their own phones.
    assert _counts(home) == (1, 1, 1, 1)


# ─── the household message's gates ──────────────────────────────────────────


async def test_off_sends_nothing_to_anybody(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone", mode="off")
    assert await _done(hass, home, by=u.ann) is False
    assert _counts(home) == (0, 0, 0, 0) and not home.events
    assert home.lookup.await_count == 0


async def test_automatic_ignores_a_persons_completion_and_sends_a_sensors(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone", mode="automatic")
    assert await _done(hass, home, by=u.ann, source="panel") is False
    assert _counts(home) == (0, 0, 0, 0) and not home.events
    assert await _done(hass, home, by=None, source="auto_recovery") is True
    assert _counts(home) == (1, 1, 1, 1) and len(home.events) == 1


async def test_a_muted_task_tells_nobody(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone", task={"assignee_pool": [u.ann, u.ben], "notify_enabled": False})
    assert await _done(hass, home, by=u.ann) is False
    assert _counts(home) == (0, 0, 0, 0) and not home.events


async def test_a_task_outside_the_saved_view_tells_nobody(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone", **{CONF_NOTIFY_SCOPE_VIEW_ID: "v1"})
    views = [{"id": "v1", "name": "Kitchen", "filters": {"object_ids": ["x"]}}]
    with (
        patch("custom_components.maintenance_supporter.helpers.saved_views.list_saved_views", return_value=views),
        patch("custom_components.maintenance_supporter.helpers.saved_views.view_matches_task", return_value=False),
    ):
        assert await _done(hass, home, by=u.ann) is False
    assert _counts(home) == (0, 0, 0, 0) and not home.events


async def test_quiet_hours_tell_nobody(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone")
    with patch.object(home.nm, "_is_quiet_hours", return_value=True):
        assert await _done(hass, home, by=u.ann) is False
    assert _counts(home) == (0, 0, 0, 0) and not home.events and home.nm._daily_count == 0


async def test_the_daily_limit_holds_and_a_completion_counts_once(hass: HomeAssistant) -> None:
    """Four services hear of each completion. With a limit of two, two
    completions go out and the third does not: one count per completion."""
    u = await _users(hass)
    home = _home(hass, u, people="everyone", **{CONF_MAX_NOTIFICATIONS_PER_DAY: 2})
    assert await _done(hass, home, by=u.ann) is True
    assert home.nm._daily_count == 1
    assert await _done(hass, home, by=u.ann) is True
    assert home.nm._daily_count == 2 and _counts(home) == (2, 2, 2, 2)
    assert await _done(hass, home, by=u.ann) is False
    assert _counts(home) == (2, 2, 2, 2) and len(home.events) == 2 and home.nm._daily_count == 2


async def test_the_news_counts_as_one_push_under_the_tasks_tag(hass: HomeAssistant) -> None:
    """The marks a completion's own dismissal compares (N9-3) move by one,
    however many phones the news reached."""
    u = await _users(hass)
    home = _home(hass, u, people="everyone")
    before = home.nm.sent_marks(ENTRY, TASK)
    assert await _done(hass, home, by=u.ann) is True
    after = home.nm.sent_marks(ENTRY, TASK)
    assert (after[0] - before[0], after[3] - before[3]) == (1, 1)


# ─── the event, event-only mode, no household service ───────────────────────


async def test_the_event_fires_once_per_completion(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone")
    assert await _done(hass, home, by=u.ann) is True
    assert _counts(home) == (1, 1, 1, 1)
    assert len(home.events) == 1
    data = home.events[0].data
    assert data["kind"] == "completed" and data["target"] == "notify.test" and data["completed_by"] == u.ann
    assert data["title"] == "Task completed" and data["message"] == BY_ANN["message"]


async def test_event_only_stays_the_whole_delivery(hass: HomeAssistant) -> None:
    """*Only fire the event*: one event, and nothing is sent to anybody,
    the people's phones included."""
    u = await _users(hass)
    home = _home(hass, u, people="everyone", **{CONF_NOTIFY_EVENT_ONLY: True})
    assert await _done(hass, home, by=u.ann) is True
    assert _counts(home) == (0, 0, 0, 0)
    assert len(home.events) == 1 and home.events[0].data["target"] == "notify.test"
    assert home.nm._daily_count == 1


async def test_without_a_household_service_the_people_still_hear_of_it(hass: HomeAssistant) -> None:
    """Like a reminder, which reaches a person's phones with no household
    service set. The event fires once and names no target."""
    u = await _users(hass)
    home = _home(hass, u, people="others", service="")
    assert await _done(hass, home, by=u.ann) is True
    assert _counts(home) == (0, 0, 1, 1)
    assert _sent(home.ben) == [BY_ANN]
    assert len(home.events) == 1 and home.events[0].data["target"] is None
    assert home.nm._daily_count == 1


async def test_without_a_household_service_and_without_a_phone_nothing_happens(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone", service="")
    home.phones = {}
    with patch.object(home.nm, "_is_quiet_hours", return_value=True), patch.object(home.nm, "_note_quiet_skip") as noted:
        assert await _done(hass, home, by=u.ann) is False
    assert not noted.called, "nothing had anywhere to go: quiet hours skipped nothing"
    assert await _done(hass, home, by=u.ann) is False
    assert _counts(home) == (0, 0, 0, 0) and not home.events and home.nm._daily_count == 0


async def test_a_phone_that_fails_does_not_stop_the_others(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone")
    reached: list[str] = []

    async def _dispatch(_hass: HomeAssistant, target: str, _data: dict[str, Any], *, blocking: bool = False) -> bool:
        reached.append(target)
        if target == "notify.mobile_app_ann":
            raise HomeAssistantError("phone gone")
        return target == "notify.mobile_app_ben"  # the household service and Cat's phone are not there

    with patch(f"{_NM}.async_dispatch_notify", _dispatch):
        assert await _done(hass, home, by=u.ann) is True, "one phone reached is news delivered"
    assert reached == ["notify.test", "notify.mobile_app_ann", "notify.mobile_app_ben", "notify.mobile_app_cat"]
    assert home.nm._daily_count == 1


async def test_nobody_reached_counts_nothing(hass: HomeAssistant) -> None:
    u = await _users(hass)
    home = _home(hass, u, people="everyone")
    with patch(f"{_NM}.async_dispatch_notify", AsyncMock(return_value=False)):
        assert await _done(hass, home, by=u.ann) is False
    assert home.nm._daily_count == 0
    assert home.nm.sent_marks(ENTRY, TASK)[0] == 0


# ─── the payload ────────────────────────────────────────────────────────────


async def test_own_texts_with_the_person_reach_the_people(hass: HomeAssistant) -> None:
    u = await _users(hass)
    texts = {"completed": {"title": "{task}", "message": "Thank {person} for watering me"}}
    home = _home(hass, u, people="everyone", task={"assignee_pool": [u.ann, u.ben], "notification_texts": texts})
    assert await _done(hass, home, by=u.ann, source="nfc") is True
    thanks = _payload("Thank Ann for watering me", title="Water plants")
    assert _sent(home.household) == [thanks] and _sent(home.ann) == [thanks] and _sent(home.ben) == [thanks]
    assert _counts(home) == (1, 1, 1, 0)


async def test_the_title_prefix_and_the_extra_data_reach_the_people(hass: HomeAssistant) -> None:
    """The extra-data template is rendered for each service: ``target`` is
    the service the copy goes to."""
    u = await _users(hass)
    options = {CONF_NOTIFICATION_TITLE_PREFIX: "Home", CONF_NOTIFY_EXTRA_DATA: '{"channel": "{{ target }}", "group": "{{ kind }}"}'}
    home = _home(hass, u, people="others", **options)
    assert await _done(hass, home, by=u.ann) is True
    for calls, target in ((home.household, "notify.test"), (home.ben, "notify.mobile_app_ben"), (home.cat, "notify.mobile_app_cat")):
        assert _sent(calls) == [_payload(BY_ANN["message"], title="Home · Task completed", channel=target, group="completed")]
    assert len(home.events) == 1 and home.events[0].data["data"]["channel"] == "notify.test"


# ─── the send hook: a copy of news already announced ────────────────────────


def _hook_home(hass: HomeAssistant, **options: Any) -> tuple[AsyncMock, list[Event], dict[str, Any]]:
    make_global_entry(hass, notifications_enabled=True, notify_service="notify.test", extra_data=options)
    events: list[Event] = []
    hass.bus.async_listen(EVENT_NOTIFICATION, events.append)
    context = notify_hooks.notification_context(hass, "completed", entry_id=None, task_id=None, task_name="Water plants", object_name="Garden")
    return _notify(hass, "mobile_app_ann"), events, context


async def test_a_copy_fires_no_event_and_is_dressed_like_the_news(hass: HomeAssistant) -> None:
    options = {CONF_NOTIFICATION_TITLE_PREFIX: "Home", CONF_NOTIFY_EXTRA_DATA: '{"channel": "{{ target }}"}'}
    phone, events, context = _hook_home(hass, **options)
    news = {"title": "Done", "message": "Watered"}
    assert await notify_hooks.async_emit_and_dispatch(hass, "notify.mobile_app_ann", news, context, emit=False) is True
    await hass.async_block_till_done()
    assert not events
    dressed = {"title": "Home · Done", "message": "Watered", "data": {"notification_icon": "mdi:check-circle-outline", "channel": "notify.mobile_app_ann"}}
    assert _sent(phone) == [dressed]
    assert news == {"title": "Done", "message": "Watered"}, "the payload is the caller's, for the next copy"
    # The news itself, as ever: one event, and the same dressing.
    assert await notify_hooks.async_emit_and_dispatch(hass, "notify.mobile_app_ann", news, context) is True
    await hass.async_block_till_done()
    assert len(events) == 1 and _sent(phone) == [dressed, dressed]


async def test_a_copy_is_no_delivery_in_event_only_mode(hass: HomeAssistant) -> None:
    phone, events, context = _hook_home(hass, **{CONF_NOTIFY_EVENT_ONLY: True})
    news = {"title": "Done", "message": "Watered"}
    assert await notify_hooks.async_emit_and_dispatch(hass, "notify.mobile_app_ann", news, context, emit=False) is False
    await hass.async_block_till_done()
    assert not events and phone.await_count == 0
    # The news itself is its event: delivered, and nothing sent.
    assert await notify_hooks.async_emit_and_dispatch(hass, "notify.mobile_app_ann", news, context) is True
    await hass.async_block_till_done()
    assert len(events) == 1 and phone.await_count == 0


# ─── through the coordinator ────────────────────────────────────────────────


async def test_a_rotation_handed_on_tells_the_others_whoever_is_on_duty(hass: HomeAssistant) -> None:
    """The completion hands the rotation on before the news goes out: the
    people are the same before and after."""
    u = await _users(hass)
    g = make_global_entry(
        hass, notifications_enabled=True, notify_service="notify.test",
        extra_data={CONF_QUIET_HOURS_ENABLED: False, CONF_NOTIFY_COMPLETED: "all", PEOPLE: "others"},
    )
    task = build_task_data(task_id=TASK, name="Water plants", last_performed=(dt_util.now().date() - timedelta(days=3)).isoformat())
    task.update({"assignee_pool": [u.ann, u.ben], "rotation_strategy": "round_robin", "responsible_user_id": u.ann})
    entry = make_object_entry(hass, tasks={TASK: task}, name="Garden", uid="d298c", entry_id=ENTRY)
    household, ann, ben = _notify(hass, "test"), _notify(hass, "mobile_app_ann"), _notify(hass, "mobile_app_ben")
    phones = {u.ann: ["notify.mobile_app_ann"], u.ben: ["notify.mobile_app_ben"]}

    async def _lookup(_hass: HomeAssistant, user_id: str) -> list[str]:
        return list(phones.get(user_id, []))

    with patch(f"{_NM}.get_user_notify_services", AsyncMock(side_effect=_lookup)):
        await setup_integration(hass, g, entry)
        assert isinstance(hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY], NotificationManager)
        coordinator = hass.config_entries.async_get_entry(ENTRY).runtime_data.coordinator
        await coordinator.complete_maintenance(TASK, notes="watered", source="panel", completed_by=u.ann)
        await hass.async_block_till_done()
    assert hass.config_entries.async_get_entry(ENTRY).data[CONF_TASKS][TASK]["responsible_user_id"] == u.ben, "handed on"
    assert (household.await_count, ann.await_count, ben.await_count) == (1, 0, 1)
    assert _sent(ben) == [BY_ANN]


# ─── the setting on its surfaces ────────────────────────────────────────────


def test_the_setting_its_default_its_sanitiser_and_its_echo() -> None:
    from custom_components.maintenance_supporter.const import CONF_NOTIFY_COMPLETED_PEOPLE, NOTIFY_COMPLETED_PEOPLE_MODES
    from custom_components.maintenance_supporter.helpers.settings_registry import setting_default
    from custom_components.maintenance_supporter.helpers.settings_sanitize import sanitize_settings_input
    from custom_components.maintenance_supporter.websocket.dashboard import _build_full_settings

    assert CONF_NOTIFY_COMPLETED_PEOPLE == PEOPLE
    assert NOTIFY_COMPLETED_PEOPLE_MODES == ("household", "others", "everyone")
    assert setting_default(PEOPLE) == "household"
    for mode in NOTIFY_COMPLETED_PEOPLE_MODES:
        assert sanitize_settings_input({PEOPLE: mode})[0] == {PEOPLE: mode}
    assert sanitize_settings_input({PEOPLE: "all"})[0] == {PEOPLE: "household"}, "an unknown value is the quiet one"
    assert sanitize_settings_input({PEOPLE: True})[0] == {}
    assert _build_full_settings({})["notifications"]["completed_people"] == "household"
    assert _build_full_settings({PEOPLE: "others"})["notifications"]["completed_people"] == "others"


async def test_the_configure_dialog_offers_the_select_and_saves_it(hass: HomeAssistant) -> None:
    g = make_global_entry(hass, notifications_enabled=True, notify_service="notify.test")
    await setup_integration(hass, g)
    result = await hass.config_entries.options.async_init(g.entry_id)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "notification_settings"})
    assert result["type"] == FlowResultType.FORM
    schema = result["data_schema"].schema
    keys = [str(getattr(marker, "schema", marker)) for marker in schema]
    assert keys.index(PEOPLE) == keys.index(CONF_NOTIFY_COMPLETED) + 1, "right below the completion mode"
    marker = next(m for m in schema if str(getattr(m, "schema", m)) == PEOPLE)
    assert marker.default() == "household"
    config = schema[marker].config
    assert list(config["options"]) == ["household", "others", "everyone"]
    assert config["translation_key"] == PEOPLE
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={PEOPLE: "everyone"})
    assert result["type"] == FlowResultType.MENU
    assert g.options[PEOPLE] == "everyone"


@pytest.mark.parametrize(("stored", "shown"), [("others", "others"), ("somebody", "household")])
async def test_the_configure_dialog_shows_the_stored_choice_or_the_default(hass: HomeAssistant, stored: str, shown: str) -> None:
    """A stored value nobody knows would make the select refuse the whole form."""
    g = make_global_entry(hass, notifications_enabled=True, notify_service="notify.test", extra_data={PEOPLE: stored})
    await setup_integration(hass, g)
    result = await hass.config_entries.options.async_init(g.entry_id)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "notification_settings"})
    marker = next(m for m in result["data_schema"].schema if str(getattr(m, "schema", m)) == PEOPLE)
    assert marker.default() == shown
