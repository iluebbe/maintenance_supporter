"""Tests for GlobalOptionsFlow (config_flow_options_global.py)."""

from __future__ import annotations

from typing import Any
from uuid import uuid4

import pytest
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import selector
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.config_flow_options_global import _get_test_result_text
from custom_components.maintenance_supporter.helpers.notify_targets import validate_notify_service
from custom_components.maintenance_supporter.const import (
    CONF_ADVANCED_ADAPTIVE,
    CONF_ADVANCED_BUDGET,
    CONF_ADVANCED_GROUPS,
    CONF_DEFAULT_WARNING_DAYS,
    CONF_GROUPS,
    CONF_NOTIFICATIONS_ENABLED,
    CONF_NOTIFY_SERVICE,
    DOMAIN,
    GLOBAL_UNIQUE_ID,
)

from .conftest import build_global_entry_data, make_global_entry as _make_global, setup_integration


@pytest.fixture
def global_entry(hass: HomeAssistant) -> MockConfigEntry:
    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Maintenance Supporter",
        data=build_global_entry_data(),
        source="user",
        unique_id=GLOBAL_UNIQUE_ID,
    )
    entry.add_to_hass(hass)
    return entry


@pytest.fixture
def global_entry_with_notifications(hass: HomeAssistant) -> MockConfigEntry:
    data = build_global_entry_data(notifications_enabled=True, notify_service="notify.test")
    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Maintenance Supporter",
        data=data,
        source="user",
        unique_id=GLOBAL_UNIQUE_ID,
    )
    entry.add_to_hass(hass)
    return entry


@pytest.fixture
def global_entry_notifications_no_service(hass: HomeAssistant) -> MockConfigEntry:
    data = build_global_entry_data(notifications_enabled=True, notify_service="")
    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Maintenance Supporter",
        data=data,
        source="user",
        unique_id=GLOBAL_UNIQUE_ID,
    )
    entry.add_to_hass(hass)
    return entry


# ─── validate_notify_service ──────────────────────────────────────────────


def test_validate_empty_service() -> None:
    """Test empty string returns no error."""
    result, error = validate_notify_service("")
    assert result == ""
    assert error is None


def test_validate_auto_prefix() -> None:
    """Test auto-prepending 'notify.' prefix."""
    result, error = validate_notify_service("test_device")
    assert result == "notify.test_device"
    assert error is None


def test_validate_full_service() -> None:
    """Test valid full service name."""
    result, error = validate_notify_service("notify.mobile_app")
    assert result == "notify.mobile_app"
    assert error is None


def test_validate_invalid_format() -> None:
    """Test invalid service format."""
    result, error = validate_notify_service("not_notify.service")
    assert error == "invalid_notify_service"


def test_validate_invalid_chars() -> None:
    """Test service name with invalid characters."""
    result, error = validate_notify_service("notify.bad-name!")
    assert error == "invalid_notify_service"


def test_validate_service_not_found(hass: HomeAssistant) -> None:
    """Test validation when service doesn't exist in hass."""
    result, error = validate_notify_service("notify.nonexistent", hass)
    assert error == "notify_service_not_found"


# ─── _get_test_result_text ────────────────────────────────────────────────


def test_get_test_result_text_en(hass: HomeAssistant) -> None:
    """Test English result text."""
    hass.config.language = "en"
    result = _get_test_result_text(hass, "success")
    assert "group" in result.lower()  # success copy now carries the per-device caveat


def test_get_test_result_text_de(hass: HomeAssistant) -> None:
    """Test German result text."""
    hass.config.language = "de"
    result = _get_test_result_text(hass, "success")
    assert "Gruppe" in result  # success copy now carries the per-device caveat


def test_get_test_result_text_fallback(hass: HomeAssistant) -> None:
    """Test fallback to English for an unsupported language.

    Uses the non-existent ``xx`` sentinel (not a real code like ``zh``,
    which now ships a translation) so the test stays valid as languages
    are added.
    """
    hass.config.language = "xx"
    result = _get_test_result_text(hass, "success")
    assert "group" in result.lower()  # success copy now carries the per-device caveat


def test_get_test_result_text_unknown_key(hass: HomeAssistant) -> None:
    """Test unknown key falls back to 'failed' text."""
    hass.config.language = "en"
    result = _get_test_result_text(hass, "unknown_key")
    assert "Failed" in result


# ─── Options Flow Navigation ──────────────────────────────────────────────


async def test_options_flow_init(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Test options flow shows menu on init."""
    await setup_integration(hass, global_entry)

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "global_init"
    assert "general_settings" in result["menu_options"]
    assert "advanced_features" in result["menu_options"]
    assert "done" in result["menu_options"]


async def test_options_flow_done(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Test done step closes the options flow."""
    await setup_integration(hass, global_entry)

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "done"},
    )
    assert result["type"] == FlowResultType.CREATE_ENTRY


async def test_options_flow_advanced_features(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Test advanced features toggle."""
    await setup_integration(hass, global_entry)

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "advanced_features"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "advanced_features"

    # Submit with some features enabled
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_ADVANCED_ADAPTIVE: True,
            CONF_ADVANCED_BUDGET: True,
            CONF_ADVANCED_GROUPS: True,
        },
    )
    # Should return to menu
    assert result["type"] == FlowResultType.MENU

    # Menu should now include budget and groups
    assert "budget_settings" in result["menu_options"]
    assert "manage_groups" in result["menu_options"]


async def test_options_flow_general_settings(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Test general settings form."""
    await setup_integration(hass, global_entry)

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "general_settings"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "general_settings"


async def test_options_flow_notifications_menu(
    hass: HomeAssistant,
    global_entry_with_notifications: MockConfigEntry,
) -> None:
    """Test that notifications enabled adds menu items."""
    await setup_integration(hass, global_entry_with_notifications)

    result = await hass.config_entries.options.async_init(global_entry_with_notifications.entry_id)
    assert "notification_settings" in result["menu_options"]
    assert "notification_actions" in result["menu_options"]
    assert "test_notification" in result["menu_options"]


async def test_options_flow_notification_settings(
    hass: HomeAssistant,
    global_entry_with_notifications: MockConfigEntry,
) -> None:
    """Test notification settings form."""
    await setup_integration(hass, global_entry_with_notifications)

    result = await hass.config_entries.options.async_init(global_entry_with_notifications.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "notification_settings"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "notification_settings"


async def test_options_flow_notification_actions(
    hass: HomeAssistant,
    global_entry_with_notifications: MockConfigEntry,
) -> None:
    """Test notification actions form."""
    await setup_integration(hass, global_entry_with_notifications)

    result = await hass.config_entries.options.async_init(global_entry_with_notifications.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "notification_actions"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "notification_actions"

    # Submit with action buttons toggled
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={},
    )
    # Should return to menu
    assert result["type"] == FlowResultType.MENU


async def test_options_flow_test_notification_no_service(
    hass: HomeAssistant,
    global_entry_notifications_no_service: MockConfigEntry,
) -> None:
    """Test test_notification when no service configured."""
    await setup_integration(hass, global_entry_notifications_no_service)

    result = await hass.config_entries.options.async_init(
        global_entry_notifications_no_service.entry_id,
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "test_notification"},
    )
    # Should show result with no_service message
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "test_notification"


async def test_options_flow_test_notification_success(
    hass: HomeAssistant,
    global_entry_with_notifications: MockConfigEntry,
) -> None:
    """Test test_notification success path."""
    await setup_integration(hass, global_entry_with_notifications)

    # Register a mock notify service
    async def mock_service(call: ServiceCall) -> None:
        pass

    hass.services.async_register("notify", "test", mock_service)

    result = await hass.config_entries.options.async_init(
        global_entry_with_notifications.entry_id,
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "test_notification"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "test_notification"

    # Acknowledge result → returns to menu
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={},
    )
    assert result["type"] == FlowResultType.MENU


async def test_options_flow_test_notification_failed(
    hass: HomeAssistant,
    global_entry_with_notifications: MockConfigEntry,
) -> None:
    """Test test_notification when service call fails."""
    await setup_integration(hass, global_entry_with_notifications)

    # Register a failing mock service
    async def mock_service_fail(call: ServiceCall) -> None:
        raise Exception("Service unavailable")

    hass.services.async_register("notify", "test", mock_service_fail)

    result = await hass.config_entries.options.async_init(
        global_entry_with_notifications.entry_id,
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "test_notification"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "test_notification"


async def test_options_flow_general_settings_submit(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Test submitting general settings form."""
    await setup_integration(hass, global_entry)

    # Register the notify service so validation passes
    hass.services.async_register("notify", "test", lambda call: None)

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "general_settings"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_DEFAULT_WARNING_DAYS: 5,
            CONF_NOTIFICATIONS_ENABLED: True,
            CONF_NOTIFY_SERVICE: "notify.test",
        },
    )
    assert result["type"] == FlowResultType.MENU


async def test_options_flow_general_settings_invalid_service(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Test general settings with invalid notify service shows error."""
    await setup_integration(hass, global_entry)

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "general_settings"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_DEFAULT_WARNING_DAYS: 5,
            CONF_NOTIFICATIONS_ENABLED: True,
            CONF_NOTIFY_SERVICE: "invalid.bad-service!",
        },
    )
    assert result["type"] == FlowResultType.FORM
    assert result["errors"] is not None
    assert result["errors"].get(CONF_NOTIFY_SERVICE)


async def test_options_flow_general_settings_accepts_unregistered_service(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """#77: a valid-format but currently-unregistered notify service saves
    instead of hard-blocking — the runtime repair issue surfaces a genuinely
    missing one afterwards, so lazily-registered mobile_app_* services work."""
    await setup_integration(hass, global_entry)
    # Deliberately do NOT register notify.mobile_app_phone.
    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "general_settings"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_DEFAULT_WARNING_DAYS: 5,
            CONF_NOTIFICATIONS_ENABLED: True,
            CONF_NOTIFY_SERVICE: "notify.mobile_app_phone",
        },
    )
    assert result["type"] == FlowResultType.MENU  # saved, not blocked
    await hass.async_block_till_done()
    assert global_entry.options[CONF_NOTIFY_SERVICE] == "notify.mobile_app_phone"


async def test_options_flow_general_settings_notify_dropdown(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """(d) The notify field is a dropdown merging notify *services* (mobile_app +
    groups) and notify *entities* (the newer model), excluding the generic
    send_message action, with custom_value for not-yet-loaded targets."""
    await setup_integration(hass, global_entry)
    hass.services.async_register("notify", "mobile_app_phone", lambda call: None)
    hass.services.async_register("notify", "all_devices_group", lambda call: None)
    hass.services.async_register("notify", "send_message", lambda call: None)
    hass.states.async_set("notify.file_device", "unknown")  # entity-only device

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "general_settings"},
    )
    schema_dict = result["data_schema"].schema
    notify_field = next(v for k, v in schema_dict.items() if getattr(k, "schema", k) == CONF_NOTIFY_SERVICE)
    assert isinstance(notify_field, selector.SelectSelector)
    options = notify_field.config["options"]
    assert "notify.mobile_app_phone" in options  # service (mobile_app direct)
    assert "notify.all_devices_group" in options  # service (a notify group)
    assert "notify.file_device" in options  # entity-only device — the fix
    assert "notify.send_message" not in options  # generic action excluded
    assert notify_field.config["custom_value"] is True


async def test_options_flow_budget_settings(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Test budget settings form display and submit."""
    await setup_integration(hass, global_entry)

    # First enable budget via advanced features
    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "advanced_features"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_ADVANCED_BUDGET: True,
        },
    )
    # Menu should now have budget_settings
    assert "budget_settings" in result["menu_options"]

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "budget_settings"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "budget_settings"

    # Submit budget settings
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            "budget_monthly": 100.0,
            "budget_yearly": 1200.0,
            "budget_alerts_enabled": True,
            "budget_alert_threshold": 80,
        },
    )
    assert result["type"] == FlowResultType.MENU


async def test_options_flow_manage_groups_empty(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Test manage_groups with no groups goes to add_group form."""
    await setup_integration(hass, global_entry)

    # Enable groups via advanced features
    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "advanced_features"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_ADVANCED_GROUPS: True,
        },
    )
    assert "manage_groups" in result["menu_options"]

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "manage_groups"},
    )
    # No groups → goes directly to add_group form
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "add_group"


async def test_options_flow_add_group(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Test adding a new group."""
    await setup_integration(hass, global_entry)

    # Enable groups
    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "advanced_features"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_ADVANCED_GROUPS: True},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "manage_groups"},
    )
    # Submit add_group form
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            "group_name": "Pool Equipment",
            "group_description": "All pool-related items",
        },
    )
    assert result["type"] == FlowResultType.MENU

    # Verify group was added
    entry = hass.config_entries.async_get_entry(global_entry.entry_id)
    assert entry is not None
    groups = (entry.options or entry.data).get("groups", {})
    assert len(groups) == 1
    group = list(groups.values())[0]
    assert group["name"] == "Pool Equipment"


async def test_options_flow_notification_settings_submit(
    hass: HomeAssistant,
    global_entry_with_notifications: MockConfigEntry,
) -> None:
    """Test notification settings form submit."""
    from custom_components.maintenance_supporter.const import (
        CONF_MAX_NOTIFICATIONS_PER_DAY,
        CONF_NOTIFICATION_BUNDLE_THRESHOLD,
        CONF_NOTIFICATION_BUNDLING_ENABLED,
        CONF_NOTIFICATION_WALK_ENABLED,
        CONF_NOTIFY_COMPLETED_PEOPLE,
        CONF_NOTIFY_DUE_SOON_ENABLED,
        CONF_NOTIFY_DUE_SOON_INTERVAL,
        CONF_NOTIFY_OVERDUE_ENABLED,
        CONF_NOTIFY_OVERDUE_INTERVAL,
        CONF_NOTIFY_TRIGGERED_ENABLED,
        CONF_NOTIFY_TRIGGERED_INTERVAL,
        CONF_QUIET_HOURS_ENABLED,
        CONF_QUIET_HOURS_END,
        CONF_QUIET_HOURS_START,
    )

    await setup_integration(hass, global_entry_with_notifications)

    result = await hass.config_entries.options.async_init(
        global_entry_with_notifications.entry_id,
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "notification_settings"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_NOTIFY_DUE_SOON_ENABLED: True,
            CONF_NOTIFY_DUE_SOON_INTERVAL: 12,
            CONF_NOTIFY_OVERDUE_ENABLED: True,
            CONF_NOTIFY_OVERDUE_INTERVAL: 24,
            CONF_NOTIFY_TRIGGERED_ENABLED: True,
            CONF_NOTIFY_TRIGGERED_INTERVAL: 0,
            CONF_QUIET_HOURS_ENABLED: True,
            CONF_QUIET_HOURS_START: "22:00",
            CONF_QUIET_HOURS_END: "08:00",
            CONF_MAX_NOTIFICATIONS_PER_DAY: 10,
            CONF_NOTIFICATION_BUNDLING_ENABLED: False,
            CONF_NOTIFICATION_BUNDLE_THRESHOLD: 2,
            CONF_NOTIFICATION_WALK_ENABLED: True,
            CONF_NOTIFY_COMPLETED_PEOPLE: "others",
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert global_entry_with_notifications.options[CONF_NOTIFICATION_WALK_ENABLED] is True
    assert global_entry_with_notifications.options[CONF_NOTIFY_COMPLETED_PEOPLE] == "others"


# ============================================================================
# config_flow_options_global.py coverage (migrated from test_cov_cfgflow.py)
# ============================================================================


def test_validate_notify_service_valid() -> None:
    """validate_notify_service returns normalized, no error for valid input."""
    from custom_components.maintenance_supporter.helpers.notify_targets import (
        validate_notify_service,
    )

    val, err = validate_notify_service("notify.mobile_app")
    assert err is None
    assert val == "notify.mobile_app"


def test_validate_notify_service_auto_prefix() -> None:
    """validate_notify_service auto-prepends 'notify.' (line 94)."""
    from custom_components.maintenance_supporter.helpers.notify_targets import (
        validate_notify_service,
    )

    val, err = validate_notify_service("mobile_app")
    assert err is None
    assert val == "notify.mobile_app"


def test_validate_notify_service_invalid_format() -> None:
    """validate_notify_service returns error for invalid format (line 103)."""
    from custom_components.maintenance_supporter.helpers.notify_targets import (
        validate_notify_service,
    )

    val, err = validate_notify_service("not.a.valid.service")
    assert err == "invalid_notify_service"


def test_validate_notify_service_service_not_found(hass: HomeAssistant) -> None:
    """validate_notify_service checks hass.services and returns error if not found (line 107, 77)."""
    from custom_components.maintenance_supporter.helpers.notify_targets import (
        validate_notify_service,
    )

    # hass.services.has_service returns False for "notify.nonexistent"
    val, err = validate_notify_service("notify.nonexistent", hass=hass)
    assert err == "notify_service_not_found"


def test_safe_time_valid() -> None:
    """_safe_time returns value unchanged for valid HH:MM (line 76)."""
    from custom_components.maintenance_supporter.config_flow_options_global import (
        _safe_time,
    )

    assert _safe_time("22:00", "08:00") == "22:00"
    assert _safe_time("08:30:00", "22:00") == "08:30:00"


def test_safe_time_invalid_returns_fallback() -> None:
    """_safe_time returns fallback for invalid value (line 77)."""
    from custom_components.maintenance_supporter.config_flow_options_global import (
        _safe_time,
    )

    assert _safe_time("", "22:00") == "22:00"
    assert _safe_time(None, "08:00") == "08:00"
    assert _safe_time("not-a-time", "22:00") == "22:00"


async def test_global_options_general_settings_invalid_notify(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """GlobalOptionsFlow general_settings shows error on invalid notify service (line 204)."""
    await setup_integration(hass, global_entry)  # options flow needs entry to be loaded

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    # Navigate to general_settings
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "general_settings"},
    )
    assert result["step_id"] == "general_settings"

    # Submit with invalid notify service
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_DEFAULT_WARNING_DAYS: 7,
            CONF_NOTIFICATIONS_ENABLED: True,
            CONF_NOTIFY_SERVICE: "invalid.format.here",
        },
    )
    # Should show form again with error
    assert result["type"] == FlowResultType.FORM
    assert "notify_service" in result.get("errors", {})


async def test_global_options_panel_access_shows_form(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """GlobalOptionsFlow panel_access step shows form (lines 362-381)."""
    await setup_integration(hass, global_entry)  # options flow needs loaded entry

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "panel_access"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "panel_access"


async def test_global_options_panel_access_submit(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """GlobalOptionsFlow panel_access submit saves and returns to menu."""
    await setup_integration(hass, global_entry)  # options flow needs loaded entry

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "panel_access"},
    )
    assert result["step_id"] == "panel_access"

    # Submit with no users selected
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={"admin_panel_user_ids": []},
    )
    # Should return to menu
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "global_init"


async def test_global_options_panel_access_operator_write_persists(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """panel_access submit persists the v2.8.4 operator_write_enabled toggle."""
    from custom_components.maintenance_supporter.const import (
        CONF_OPERATOR_WRITE_ENABLED,
    )

    await setup_integration(hass, global_entry)

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "panel_access"},
    )
    assert result["step_id"] == "panel_access"

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_OPERATOR_WRITE_ENABLED: True, "admin_panel_user_ids": []},
    )
    assert result["type"] == FlowResultType.MENU
    assert global_entry.options[CONF_OPERATOR_WRITE_ENABLED] is True


# ─── helpers/global_options.py lines 32, 45-46, 48 ──────────────────────────


async def test_get_global_options_no_entry(hass: HomeAssistant) -> None:
    """global_options.py line 32: returns empty dict when no global entry exists."""
    from custom_components.maintenance_supporter.helpers.global_options import get_global_options

    # No integration loaded — should return empty mapping
    result = get_global_options(hass)
    assert dict(result) == {}


async def test_get_default_warning_days_invalid_value(hass: HomeAssistant) -> None:
    """global_options.py line 45-48: invalid/OOB value falls back to DEFAULT_WARNING_DAYS."""
    from custom_components.maintenance_supporter.helpers.global_options import get_default_warning_days
    from custom_components.maintenance_supporter.const import DEFAULT_WARNING_DAYS

    global_entry = _make_global(hass)
    await setup_integration(hass, global_entry)

    # Inject out-of-range value into options
    opts = dict(global_entry.options or global_entry.data)
    opts["default_warning_days"] = 400  # > 365, should fall back
    hass.config_entries.async_update_entry(global_entry, options=opts)

    result = get_default_warning_days(hass)
    assert result == DEFAULT_WARNING_DAYS


async def test_get_default_warning_days_noncasted(hass: HomeAssistant) -> None:
    """global_options.py line 43-46: non-integer value falls back to DEFAULT."""
    from custom_components.maintenance_supporter.helpers.global_options import get_default_warning_days
    from custom_components.maintenance_supporter.const import DEFAULT_WARNING_DAYS

    global_entry = _make_global(hass)
    await setup_integration(hass, global_entry)

    opts = dict(global_entry.options or global_entry.data)
    opts["default_warning_days"] = "not_a_number"
    hass.config_entries.async_update_entry(global_entry, options=opts)

    result = get_default_warning_days(hass)
    assert result == DEFAULT_WARNING_DAYS


# ===========================================================================
# Coverage tests carried from test_coverage_97.py
# (config_flow_options_global.py section)
# ===========================================================================


# ─── config_flow_options_global.py: redirect steps ────────────────────


async def test_global_options_redirect_steps(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Lines 201, 208: redirect wrapper steps."""
    await setup_integration(hass, global_entry)

    from custom_components.maintenance_supporter.config_flow_options_global import (
        GlobalOptionsFlow,
    )

    # Create flow instance the HA way
    flow = GlobalOptionsFlow()
    flow.hass = hass
    flow.handler = global_entry.entry_id
    flow._common_handler = global_entry.entry_id  # type: ignore[attr-defined]
    # Set config_entry via internal attribute
    flow._config_entry = global_entry  # type: ignore[attr-defined]

    # async_step_global_init → async_step_init
    result = await flow.async_step_global_init()
    assert result["type"] == FlowResultType.MENU

    # async_step_global_options → async_step_init
    result = await flow.async_step_global_options()
    assert result["type"] == FlowResultType.MENU


# ─── config_flow_options_global.py: group management ──────────────────


async def test_manage_groups_delete(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Selecting a group opens it; it is renamed there, and deleted only when
    the delete box is ticked. Selecting it deleted it on the spot, with no
    confirmation and no way to rename (bug audit 2026-10-17, N-6)."""
    # Add a group via options
    group_id = uuid4().hex
    hass.config_entries.async_update_entry(
        global_entry,
        options={
            **dict(global_entry.data),
            "advanced_groups": True,
            CONF_GROUPS: {
                group_id: {
                    "name": "Test Group",
                    "description": "A test group",
                    "task_refs": [],
                },
            },
        },
    )
    await setup_integration(hass, global_entry)

    # Navigate to manage_groups and select the group to delete
    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    assert result["type"] == FlowResultType.MENU
    assert "manage_groups" in result["menu_options"]

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "manage_groups"},
    )
    assert result["type"] == FlowResultType.FORM

    def groups() -> dict[str, Any]:
        entry = hass.config_entries.async_get_entry(global_entry.entry_id)
        assert entry is not None
        return dict((entry.options or entry.data).get(CONF_GROUPS, {}))

    # Selecting the group opens it, and it is still there.
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"selected_group": group_id})
    assert (result["type"], result["step_id"]) == (FlowResultType.FORM, "edit_group")
    assert group_id in groups()
    # Saved without the box: renamed, its tasks kept.
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"group_name": "Pool", "group_description": "Pump and filter", "delete_group": False}
    )
    assert result["type"] == FlowResultType.MENU
    assert groups()[group_id] == {"name": "Pool", "description": "Pump and filter", "task_refs": []}

    # With the box ticked: deleted.
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "manage_groups"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"selected_group": group_id})
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"group_name": "Pool", "group_description": "", "delete_group": True}
    )
    assert result["type"] == FlowResultType.MENU
    assert group_id not in groups()


async def test_manage_groups_no_groups_redirects_to_add(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Lines 595-597: no groups → redirect to add_group form."""
    from custom_components.maintenance_supporter.config_flow_options_global import (
        GlobalOptionsFlow,
    )

    hass.config_entries.async_update_entry(
        global_entry,
        options={
            **dict(global_entry.data),
            "advanced_adaptive": False,
            "advanced_groups": True,
            CONF_GROUPS: {},
        },
    )
    await setup_integration(hass, global_entry)

    # Create flow instance directly to bypass menu navigation
    flow = GlobalOptionsFlow()
    flow.hass = hass
    flow.handler = global_entry.entry_id
    # Set config_entry to the current entry
    entry = hass.config_entries.async_get_entry(global_entry.entry_id)
    assert entry is not None
    flow._config_entry = entry  # type: ignore[attr-defined]

    # Call manage_groups directly — with no groups, should redirect to add_group
    result = await flow.async_step_manage_groups()
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "add_group"


async def test_manage_groups_select_add_new(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Lines 590-591: selecting _add_new in manage_groups."""
    group_id = uuid4().hex
    hass.config_entries.async_update_entry(
        global_entry,
        options={
            **dict(global_entry.data),
            "advanced_adaptive": False,
            "advanced_groups": True,
            CONF_GROUPS: {
                group_id: {"name": "Existing", "description": "", "task_refs": []},
            },
        },
    )
    await setup_integration(hass, global_entry)

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "manage_groups"},
    )
    assert result["type"] == FlowResultType.FORM

    # Select _add_new
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"selected_group": "_add_new"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "add_group"


# ─── config_flow_options_global.py: test_notification flow step ───────


async def test_config_flow_test_notification_invalid_service(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """Line 477: test_notification step with invalid service."""
    hass.config_entries.async_update_entry(
        global_entry,
        options={
            **dict(global_entry.data),
            CONF_NOTIFICATIONS_ENABLED: True,
            CONF_NOTIFY_SERVICE: "bad_service",
        },
    )
    await setup_integration(hass, global_entry)

    result = await hass.config_entries.options.async_init(global_entry.entry_id)
    assert "test_notification" in result["menu_options"]

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "test_notification"},
    )
    # Should show form with result (invalid service)
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "test_notification"
