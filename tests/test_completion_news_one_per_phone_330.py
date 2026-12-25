"""The completion news reaches each phone once, and stays there (#330)."""

from __future__ import annotations

from typing import Any
from unittest.mock import AsyncMock

import pytest
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry, MockUser

from custom_components.maintenance_supporter.const import (
    CONF_NOTIFY_EVENT_ONLY,
    CONF_NOTIFY_EXTRA_DATA,
    DOMAIN,
    NOTIFICATION_MANAGER_KEY,
)
from custom_components.maintenance_supporter.helpers.notification_manager import NotificationManager

from .conftest import build_task_data, make_global_entry, make_object_entry, setup_integration

TASK = "t330"


@pytest.fixture(autouse=True)
async def _accounts(hass: HomeAssistant) -> None:
    """A and B have accounts: somebody without one gets nothing."""
    for user_id in ("a", "b"):
        MockUser(id=user_id, name=user_id.upper()).add_to_hass(hass)


Calls = list[tuple[str, dict[str, Any]]]


def _device(hass: HomeAssistant, user: str, name: str, os_name: str | None) -> MockConfigEntry:
    entry = MockConfigEntry(domain="mobile_app", title=name, data={"user_id": user, "device_name": name, "os_name": os_name})
    entry.add_to_hass(hass)
    return entry


def _entity(hass: HomeAssistant, entry: MockConfigEntry, slug: str) -> str:
    registered = er.async_get(hass).async_get_or_create("notify", "mobile_app", slug, suggested_object_id=slug, config_entry=entry)
    hass.states.async_set(registered.entity_id, "unknown")
    return registered.entity_id


def _record(hass: HomeAssistant, *names: str) -> Calls:
    calls: Calls = []

    def _handler(name: str) -> Any:
        async def _call(call: ServiceCall) -> None:
            calls.append((name, dict(call.data)))

        return _call

    for name in names:
        hass.services.async_register("notify", name, _handler(name))
    return calls


async def _complete(hass: HomeAssistant, service: str, people: list[str], *, reminded: bool = True, **options: Any) -> None:
    """Complete a task shared by ``people`` the way an automation does."""
    make_global = make_global_entry(
        hass,
        notifications_enabled=True,
        notify_service=service,
        extra_data={"notify_completed": "all", "notify_completed_people": "everyone", "quiet_hours_enabled": False, **options},
    )
    task = build_task_data(task_id=TASK, name="Bins", last_performed="2026-01-01")
    task["assignee_pool"] = people
    obj = make_object_entry(hass, tasks={TASK: task}, name="House", uid="u330", entry_id="e330")
    await setup_integration(hass, make_global, obj)
    nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    assert isinstance(nm, NotificationManager)
    if reminded:
        nm._on_phones[f"{obj.entry_id}_{TASK}"] = "status"
        assert nm.was_reminded(obj.entry_id, TASK)
    await obj.runtime_data.coordinator.complete_maintenance(task_id=TASK, source="service")
    await hass.async_block_till_done()
    assert not nm._held_dismissals


def _news(calls: Calls) -> list[str]:
    return sorted(name for name, data in calls if data["message"] != "clear_notification")


def _cleared(calls: Calls) -> list[str]:
    return sorted(name for name, data in calls if data["message"] == "clear_notification")


async def test_the_reported_home_each_phone_once_and_nothing_takes_it_off(hass: HomeAssistant) -> None:
    """A's phone as notify entity, two Macs of A, B's phone."""
    phone = _device(hass, "a", "Phone A", "iOS")
    _device(hass, "a", "Mac One", "macOS")
    _device(hass, "a", "Mac Two", "macOS")
    _device(hass, "b", "Phone B", "Android")
    entity = _entity(hass, phone, "phone_a")
    calls = _record(hass, "send_message", "mobile_app_phone_a", "mobile_app_mac_one", "mobile_app_mac_two", "mobile_app_phone_b")
    calls.clear()
    await _complete(hass, entity, ["a", "b"])
    news = [(n, d) for n, d in calls if d["message"] != "clear_notification" and "completed" in d["message"]]
    assert sorted(n for n, _ in news) == ["mobile_app_phone_b", "send_message"]
    assert "mobile_app_phone_b" not in _cleared(calls), "its news replaces the reminder"
    # The entity's push carries no tag: the reminder is still taken off there.
    assert _cleared(calls) == ["mobile_app_mac_one", "mobile_app_mac_two", "mobile_app_phone_a"]


async def test_a_phone_in_a_group_of_notify_entities_gets_it_once(hass: HomeAssistant) -> None:
    member = _entity(hass, _device(hass, "a", "Phone A", "iOS"), "phone_a")
    _device(hass, "b", "Phone B", "Android")
    hass.states.async_set("notify.inner", "unknown", {"entity_id": [member]})
    hass.states.async_set("notify.family", "unknown", {"entity_id": ["notify.inner", "notify.family"]})
    calls = _record(hass, "send_message", "mobile_app_phone_a", "mobile_app_phone_b")
    await _complete(hass, "notify.family", ["a", "b"], reminded=False)
    assert _news([c for c in calls if "completed" in c[1]["message"]]) == ["mobile_app_phone_b", "send_message"]


@pytest.mark.parametrize("os_name", ["macOS", "Windows 11", "Linux"])
async def test_somebody_with_only_a_computer_gets_it_there(hass: HomeAssistant, os_name: str) -> None:
    _device(hass, "a", "Desk", os_name)
    calls = _record(hass, "mobile_app_desk")
    await _complete(hass, "", ["a"], reminded=False)
    assert "completed" in calls[-1][1]["message"]


async def test_an_unknown_system_and_a_shared_name_count_as_a_phone(hass: HomeAssistant) -> None:
    _device(hass, "a", "Phone A", "iPadOS")
    _device(hass, "a", "Old", None)
    _device(hass, "a", "Same", "macOS")
    _device(hass, "b", "Same", "Android")
    calls = _record(hass, "mobile_app_phone_a", "mobile_app_old", "mobile_app_same")
    await _complete(hass, "", ["a"], reminded=False)
    assert _news([c for c in calls if "completed" in c[1]["message"]]) == ["mobile_app_old", "mobile_app_phone_a", "mobile_app_same"]


@pytest.mark.parametrize(
    "options",
    [{"notify_completed": "off"}, {CONF_NOTIFY_EVENT_ONLY: True}, {CONF_NOTIFY_EXTRA_DATA: "{{ {'tag': 'mine'} }}"}],
    ids=["no news", "event only", "a tag of its own"],
)
async def test_without_news_in_its_place_the_reminder_still_leaves(hass: HomeAssistant, options: dict[str, Any]) -> None:
    _device(hass, "b", "Phone B", "Android")
    calls = _record(hass, "mobile_app_phone_b")
    await _complete(hass, "", ["b"], **options)
    assert _cleared(calls) == ["mobile_app_phone_b"]


async def test_news_that_fails_lets_the_reminder_leave(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    _device(hass, "b", "Phone B", "Android")
    calls = _record(hass, "mobile_app_phone_b")
    monkeypatch.setattr(NotificationManager, "async_task_completed", AsyncMock(side_effect=RuntimeError))
    await _complete(hass, "", ["b"])
    assert _cleared(calls) == ["mobile_app_phone_b"]
