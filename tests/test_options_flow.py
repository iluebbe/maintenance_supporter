"""Tests for the Maintenance Supporter options flow.

Tests cover:
- GlobalOptionsFlow: menu, general_settings update
- MaintenanceOptionsFlow: menu, manage_tasks, task_action, add_task (time-based),
  add_task (sensor threshold/counter/state_change via TriggerConfigMixin),
  object_settings update, trigger_summary, remove_trigger info
"""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest
import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlowResult
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from custom_components.maintenance_supporter.const import (
    CONF_DEFAULT_WARNING_DAYS,
    CONF_NOTIFICATIONS_ENABLED,
    CONF_NOTIFY_SERVICE,
    CONF_OBJECT,
    CONF_OBJECT_AREA,
    CONF_OBJECT_INSTALLATION_DATE,
    CONF_PANEL_ENABLED,
    CONF_PANEL_TITLE,
    CONF_RESPONSIBLE_USER_ID,
    CONF_TASK_DOCUMENTATION_URL,
    CONF_TASK_ENABLED,
    CONF_TASK_INTERVAL_DAYS,
    CONF_TASK_LAST_PERFORMED,
    CONF_TASK_NAME,
    CONF_TASK_NOTES,
    CONF_TASK_SCHEDULE_TYPE,
    CONF_TASK_TYPE,
    CONF_TASK_WARNING_DAYS,
    CONF_TASKS,
    CONF_TRIGGER_ABOVE,
    CONF_TRIGGER_ATTRIBUTE,
    CONF_TRIGGER_DELTA_MODE,
    CONF_TRIGGER_ENTITY,
    CONF_TRIGGER_FOR_MINUTES,
    CONF_TRIGGER_FROM_STATE,
    CONF_TRIGGER_TARGET_CHANGES,
    CONF_TRIGGER_TARGET_VALUE,
    CONF_TRIGGER_TO_STATE,
    CONF_TRIGGER_TYPE,
    MaintenanceTypeEnum,
    ScheduleType,
    TriggerType,
)
from custom_components.maintenance_supporter.helpers.schedule import (
    read_legacy_fields,
)

from .conftest import setup_integration

# ─── 4.1 Global Options Flow ────────────────────────────────────────────


async def test_global_options_init_shows_menu(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test that global options shows menu."""
    await setup_integration(hass, global_config_entry)

    result = await hass.config_entries.options.async_init(global_config_entry.entry_id)
    # GlobalOptionsFlow.async_step_init shows a menu
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "global_init"
    assert "general_settings" in result["menu_options"]
    assert "done" in result["menu_options"]


async def test_global_options_update(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """Test updating global options via general_settings."""
    await setup_integration(hass, global_config_entry)

    # Register a mock notify service so validation passes
    hass.services.async_register("notify", "my_phone", lambda call: None)

    # Step 1: Init shows menu
    result = await hass.config_entries.options.async_init(global_config_entry.entry_id)
    assert result["type"] == FlowResultType.MENU

    # Step 2: Select general_settings from menu
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "general_settings"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "general_settings"

    # Step 3: Submit updated values
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_DEFAULT_WARNING_DAYS: 14,
            CONF_NOTIFICATIONS_ENABLED: True,
            CONF_NOTIFY_SERVICE: "notify.my_phone",
            CONF_PANEL_ENABLED: False,
        },
    )
    # After saving, flow returns to menu
    assert result["type"] == FlowResultType.MENU

    # Verify options were saved
    assert global_config_entry.options[CONF_DEFAULT_WARNING_DAYS] == 14
    assert global_config_entry.options[CONF_NOTIFICATIONS_ENABLED] is True
    assert global_config_entry.options[CONF_NOTIFY_SERVICE] == "notify.my_phone"


async def test_global_options_panel_title_saved_and_trimmed(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
) -> None:
    """general_settings persists a custom sidebar title, trimmed (#63)."""
    await setup_integration(hass, global_config_entry)

    result = await hass.config_entries.options.async_init(global_config_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "general_settings"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_DEFAULT_WARNING_DAYS: 7,
            CONF_PANEL_ENABLED: True,
            CONF_PANEL_TITLE: "  Upkeep  ",
        },
    )
    assert result["type"] == FlowResultType.MENU
    # Stored value is stripped of surrounding whitespace.
    assert global_config_entry.options[CONF_PANEL_TITLE] == "Upkeep"


# ─── 4.2 Maintenance Options Flow ───────────────────────────────────────


async def test_maintenance_options_init_shows_menu(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that maintenance options shows menu."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_init(object_config_entry.entry_id)
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"
    assert "manage_tasks" in result["menu_options"]
    assert "add_task" in result["menu_options"]
    assert "object_settings" in result["menu_options"]
    assert "done" in result["menu_options"]


# ─── 4.3 Manage Tasks ───────────────────────────────────────────────────


async def test_manage_tasks_lists_tasks(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that manage_tasks shows existing tasks."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_init(object_config_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "manage_tasks"},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "manage_tasks"


async def test_manage_tasks_submit(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that selecting a task in manage_tasks navigates to task_action."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_init(object_config_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "manage_tasks"},
    )
    assert result["step_id"] == "manage_tasks"

    # Select the existing task
    tasks = object_config_entry.data.get(CONF_TASKS, {})
    task_id = next(iter(tasks))

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={"selected_task": task_id},
    )
    # Selecting a task navigates to the task_action menu
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"


# ─── 4.4 Add Task via Options ───────────────────────────────────────────


async def test_add_task_via_options(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test adding a new task via options flow (multi-step)."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    initial_task_count = len(object_config_entry.data.get(CONF_TASKS, {}))

    result = await hass.config_entries.options.async_init(object_config_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "add_task"},
    )
    assert result["step_id"] == "add_task"

    # Step 1: name, type, schedule_type
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "New Task",
            CONF_TASK_TYPE: MaintenanceTypeEnum.INSPECTION,
            CONF_TASK_SCHEDULE_TYPE: ScheduleType.TIME_BASED,
        },
    )
    # Should navigate to opt_time_based step
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "opt_time_based"

    # Step 2: interval and warning days
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_INTERVAL_DAYS: 60,
            CONF_TASK_WARNING_DAYS: 14,
        },
    )
    # After saving, flow returns to init menu (back navigation)
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"

    # Verify task was added to config entry data
    updated_tasks = object_config_entry.data.get(CONF_TASKS, {})
    assert len(updated_tasks) == initial_task_count + 1

    new_task = [t for t in updated_tasks.values() if t["name"] == "New Task"]
    assert len(new_task) == 1
    assert read_legacy_fields(new_task[0])["interval_days"] == 60


# ─── 4.5 Object Settings ────────────────────────────────────────────────


async def test_object_settings_update(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test updating object settings via options flow."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_init(object_config_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "object_settings"},
    )
    assert result["step_id"] == "object_settings"

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            "name": "Updated Pool Pump",
            "manufacturer": "Intex",
            "model": "26652",
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"

    # Verify object was updated
    obj = object_config_entry.data.get(CONF_OBJECT, {})
    assert obj["name"] == "Updated Pool Pump"
    assert obj["manufacturer"] == "Intex"
    assert obj["model"] == "26652"

    # Title should also be updated
    assert object_config_entry.title == "Updated Pool Pump"


# ─── 4.6 Add Sensor-Based Task via Options (TriggerConfigMixin) ───────


async def _navigate_to_options_add_task(
    hass: HomeAssistant,
    global_entry: ConfigEntry,
    object_entry: ConfigEntry,
) -> ConfigFlowResult:
    """Helper to navigate to add_task in options flow."""
    await setup_integration(hass, global_entry, object_entry)

    result = await hass.config_entries.options.async_init(object_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "add_task"},
    )
    assert result["step_id"] == "add_task"
    return result


async def test_add_sensor_threshold_task_via_options(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test adding a sensor-based threshold task via options flow (uses mixin)."""
    hass.states.async_set(
        "sensor.pool_pressure",
        "1.2",
        {"unit_of_measurement": "bar", "pressure": 1.2},
    )

    initial_task_count = len(object_config_entry.data.get(CONF_TASKS, {}))

    result = await _navigate_to_options_add_task(hass, global_config_entry, object_config_entry)

    # Step 1: name, type, schedule
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Pressure Check",
            CONF_TASK_TYPE: MaintenanceTypeEnum.INSPECTION,
            CONF_TASK_SCHEDULE_TYPE: ScheduleType.SENSOR_BASED,
        },
    )
    assert result["step_id"] == "opt_sensor_select"

    # Step 2: select sensor
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.pool_pressure"]},
    )
    assert result["step_id"] == "opt_sensor_attribute"

    # Step 3: select attribute
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    assert result["step_id"] == "opt_trigger_type"

    # Step 4: select trigger type
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD},
    )
    assert result["step_id"] == "opt_trigger_threshold"

    # Step 5: configure threshold
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ABOVE: 1.5,
            CONF_TRIGGER_FOR_MINUTES: 0,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"

    # Verify task was added
    updated_tasks = object_config_entry.data.get(CONF_TASKS, {})
    assert len(updated_tasks) == initial_task_count + 1

    new_task = [t for t in updated_tasks.values() if t["name"] == "Pressure Check"]
    assert len(new_task) == 1
    assert new_task[0]["trigger_config"]["entity_id"] == "sensor.pool_pressure"
    assert new_task[0]["trigger_config"][CONF_TRIGGER_ABOVE] == 1.5
    assert new_task[0]["trigger_config"]["type"] == TriggerType.THRESHOLD


async def test_add_sensor_counter_task_via_options(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test adding a sensor-based counter task via options flow (uses mixin)."""
    hass.states.async_set("sensor.runtime_hours", "500", {"unit_of_measurement": "h"})

    initial_task_count = len(object_config_entry.data.get(CONF_TASKS, {}))

    result = await _navigate_to_options_add_task(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Runtime Counter",
            CONF_TASK_TYPE: MaintenanceTypeEnum.SERVICE,
            CONF_TASK_SCHEDULE_TYPE: ScheduleType.SENSOR_BASED,
        },
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.runtime_hours"]},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.COUNTER},
    )
    assert result["step_id"] == "opt_trigger_counter"

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_TARGET_VALUE: 1000,
            CONF_TRIGGER_DELTA_MODE: True,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"

    updated_tasks = object_config_entry.data.get(CONF_TASKS, {})
    assert len(updated_tasks) == initial_task_count + 1

    new_task = [t for t in updated_tasks.values() if t["name"] == "Runtime Counter"]
    assert len(new_task) == 1
    assert new_task[0]["trigger_config"][CONF_TRIGGER_TARGET_VALUE] == 1000
    assert new_task[0]["trigger_config"][CONF_TRIGGER_DELTA_MODE] is True


async def test_add_sensor_state_change_task_via_options(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test adding a sensor-based state change task via options flow (uses mixin)."""
    hass.states.async_set("sensor.door_count", "12", {"unit_of_measurement": "opens"})

    initial_task_count = len(object_config_entry.data.get(CONF_TASKS, {}))

    result = await _navigate_to_options_add_task(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Door Opens",
            CONF_TASK_TYPE: MaintenanceTypeEnum.INSPECTION,
            CONF_TASK_SCHEDULE_TYPE: ScheduleType.SENSOR_BASED,
        },
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.door_count"]},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.STATE_CHANGE},
    )
    assert result["step_id"] == "opt_trigger_state_change"

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_FROM_STATE: ["off"],
            CONF_TRIGGER_TO_STATE: ["on"],
            CONF_TRIGGER_TARGET_CHANGES: 10,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"

    updated_tasks = object_config_entry.data.get(CONF_TASKS, {})
    assert len(updated_tasks) == initial_task_count + 1

    new_task = [t for t in updated_tasks.values() if t["name"] == "Door Opens"]
    assert len(new_task) == 1
    assert new_task[0]["trigger_config"]["type"] == TriggerType.STATE_CHANGE
    assert new_task[0]["trigger_config"][CONF_TRIGGER_TARGET_CHANGES] == 10


async def test_options_sensor_select_invalid_entity(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that selecting a non-existent entity in options shows error."""
    result = await _navigate_to_options_add_task(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Test",
            CONF_TASK_TYPE: MaintenanceTypeEnum.CLEANING,
            CONF_TASK_SCHEDULE_TYPE: ScheduleType.SENSOR_BASED,
        },
    )
    assert result["step_id"] == "opt_sensor_select"

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.does_not_exist"]},
    )
    assert result["type"] == FlowResultType.FORM
    assert result["errors"] is not None
    assert CONF_TRIGGER_ENTITY in result["errors"]


async def test_options_manual_task_via_options(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test adding a manual task via options flow."""
    initial_task_count = len(object_config_entry.data.get(CONF_TASKS, {}))

    result = await _navigate_to_options_add_task(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Manual Check",
            CONF_TASK_TYPE: MaintenanceTypeEnum.INSPECTION,
            CONF_TASK_SCHEDULE_TYPE: ScheduleType.MANUAL,
        },
    )
    assert result["step_id"] == "opt_manual"

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TASK_WARNING_DAYS: 5},
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"

    updated_tasks = object_config_entry.data.get(CONF_TASKS, {})
    assert len(updated_tasks) == initial_task_count + 1


# ─── 4.7 Edit Trigger on Existing Task ────────────────────────────────


async def _navigate_to_task_action(
    hass: HomeAssistant,
    global_entry: ConfigEntry,
    object_entry: ConfigEntry,
    *,
    skip_setup: bool = False,
) -> tuple[ConfigFlowResult, str]:
    """Helper to navigate to task_action for the first task."""
    if not skip_setup:
        await setup_integration(hass, global_entry, object_entry)

    result = await hass.config_entries.options.async_init(object_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "manage_tasks"},
    )
    tasks = object_entry.data.get(CONF_TASKS, {})
    task_id = next(iter(tasks))

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={"selected_task": task_id},
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"
    return result, task_id


async def test_task_action_shows_edit_trigger(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that task_action menu includes edit_trigger."""
    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    assert "edit_trigger" in result["menu_options"]
    # No trigger_config on default fixture → remove_trigger should NOT appear
    assert "remove_trigger" not in result["menu_options"]


async def test_edit_trigger_full_flow(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test editing a trigger on an existing task (full sensor-based flow)."""
    hass.states.async_set(
        "sensor.water_temp",
        "25.3",
        {"unit_of_measurement": "°C"},
    )

    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)

    # Select edit_trigger from menu
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    assert result["step_id"] == "opt_sensor_select"

    # Select entity
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.water_temp"]},
    )
    assert result["step_id"] == "opt_sensor_attribute"

    # Select attribute (state value)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    assert result["step_id"] == "opt_trigger_type"

    # Select trigger type
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD},
    )
    assert result["step_id"] == "opt_trigger_threshold"

    # Configure threshold
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ABOVE: 30.0,
            CONF_TRIGGER_FOR_MINUTES: 5,
            CONF_TASK_WARNING_DAYS: 3,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"

    # Verify trigger was saved on the existing task (not a new one)
    tasks = object_config_entry.data.get(CONF_TASKS, {})
    assert len(tasks) == 1  # no new task created
    task = tasks[task_id]
    assert task["trigger_config"]["entity_id"] == "sensor.water_temp"
    assert task["trigger_config"][CONF_TRIGGER_ABOVE] == 30.0
    assert read_legacy_fields(task)["schedule_type"] == ScheduleType.SENSOR_BASED


async def test_remove_trigger_shown_only_when_trigger_exists(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test remove_trigger only appears when task has a trigger_config."""
    # First add a trigger to the task
    hass.states.async_set("sensor.test", "10", {"unit_of_measurement": ""})

    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    assert "remove_trigger" not in result["menu_options"]

    # Add trigger via edit_trigger
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.test"]},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ABOVE: 50.0,
            CONF_TRIGGER_FOR_MINUTES: 0,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"

    # Now navigate again — remove_trigger should appear
    result2, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    assert "remove_trigger" in result2["menu_options"]


async def test_remove_trigger_flow(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test removing a trigger reverts schedule to time_based."""
    hass.states.async_set("sensor.test", "10", {"unit_of_measurement": ""})

    # Add a trigger first
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.test"]},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ABOVE: 50.0,
            # The form shows the task's interval and sends it back (G5).
            CONF_TASK_INTERVAL_DAYS: 30,
            CONF_TRIGGER_FOR_MINUTES: 0,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"
    assert "trigger_config" in object_config_entry.data[CONF_TASKS][task_id]

    # Now remove the trigger
    result2, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        {"next_step_id": "remove_trigger"},
    )
    assert result2["step_id"] == "remove_trigger"

    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        user_input={"confirm": True},
    )
    assert result2["type"] == FlowResultType.MENU
    assert result2["step_id"] == "task_action"

    # Verify trigger removed and schedule reverted
    task = object_config_entry.data[CONF_TASKS][task_id]
    assert "trigger_config" not in task
    assert read_legacy_fields(task)["schedule_type"] == ScheduleType.TIME_BASED


async def test_remove_trigger_cancel(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test cancelling remove_trigger does not change the task."""
    hass.states.async_set("sensor.test", "10", {"unit_of_measurement": ""})

    # Add a trigger first
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.test"]},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ABOVE: 50.0,
            CONF_TRIGGER_FOR_MINUTES: 0,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"

    # Try to remove but don't confirm
    result2, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        {"next_step_id": "remove_trigger"},
    )
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        user_input={"confirm": False},
    )
    assert result2["type"] == FlowResultType.MENU
    assert result2["step_id"] == "task_action"

    # Trigger should still be there
    task = object_config_entry.data[CONF_TASKS][task_id]
    assert "trigger_config" in task
    assert read_legacy_fields(task)["schedule_type"] == ScheduleType.SENSOR_BASED


# ─── Helpers for auth mock ─────────────────────────────────────────────


def _mock_auth_users(hass: HomeAssistant) -> None:
    """Mock hass.auth.async_get_users to return test users."""
    user1 = MagicMock()
    user1.id = "abc123user"
    user1.name = "Test User"
    user1.is_active = True
    user1.system_generated = False

    user2 = MagicMock()
    user2.id = "system_user"
    user2.name = "System"
    user2.is_active = True
    user2.system_generated = True  # Should be filtered out

    hass.auth.async_get_users = AsyncMock(return_value=[user1, user2])  # type: ignore[method-assign]


# ─── 4.8 Edit Task with New Fields ────────────────────────────────────


async def test_edit_task_new_fields(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test editing a task with enabled, notes, documentation_url, last_performed, responsible_user_id."""
    _mock_auth_users(hass)

    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)

    # Select edit_task from menu
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_task"},
    )
    assert result["step_id"] == "edit_task"

    # Verify new fields are present in the schema
    assert result["data_schema"] is not None
    schema_keys = [str(k) for k in result["data_schema"].schema]
    assert CONF_TASK_ENABLED in schema_keys
    assert CONF_TASK_NOTES in schema_keys
    assert CONF_TASK_DOCUMENTATION_URL in schema_keys
    assert CONF_TASK_LAST_PERFORMED in schema_keys
    assert CONF_RESPONSIBLE_USER_ID in schema_keys

    # Submit with all new fields populated
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Filter Cleaning",
            CONF_TASK_TYPE: MaintenanceTypeEnum.CLEANING,
            CONF_TASK_INTERVAL_DAYS: 30,
            CONF_TASK_WARNING_DAYS: 7,
            CONF_TASK_ENABLED: False,
            CONF_TASK_NOTES: "Use warm water",
            CONF_TASK_DOCUMENTATION_URL: "https://example.com/docs",
            CONF_TASK_LAST_PERFORMED: "2026-01-15",
            CONF_RESPONSIBLE_USER_ID: "abc123user",
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"

    # Verify all new fields were saved
    task = object_config_entry.data[CONF_TASKS][task_id]
    assert task[CONF_TASK_ENABLED] is False
    assert task[CONF_TASK_NOTES] == "Use warm water"
    assert task[CONF_TASK_DOCUMENTATION_URL] == "https://example.com/docs"
    assert task[CONF_TASK_LAST_PERFORMED] == "2026-01-15"
    assert task[CONF_RESPONSIBLE_USER_ID] == "abc123user"


async def test_edit_task_partial_new_fields(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test editing a task with only some new fields leaves others unchanged."""
    _mock_auth_users(hass)

    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_task"},
    )

    # Submit with only enabled changed, other new fields empty
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Filter Cleaning",
            CONF_TASK_TYPE: MaintenanceTypeEnum.CLEANING,
            CONF_TASK_INTERVAL_DAYS: 30,
            CONF_TASK_WARNING_DAYS: 7,
            CONF_TASK_ENABLED: True,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"

    task = object_config_entry.data[CONF_TASKS][task_id]
    assert task[CONF_TASK_ENABLED] is True
    # Fields not submitted should not be present
    assert CONF_TASK_NOTES not in task or task.get(CONF_TASK_NOTES) is None or task.get(CONF_TASK_NOTES) == ""
    assert CONF_RESPONSIBLE_USER_ID not in task or task.get(CONF_RESPONSIBLE_USER_ID) is None


async def test_edit_task_keeps_complete_when(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """D#229: the flow has no Done when field; a task edit there keeps the
    rule the panel set (the edit starts from the stored task)."""
    _mock_auth_users(hass)
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    new_data = dict(object_config_entry.data)
    new_tasks = dict(new_data[CONF_TASKS])
    rule = {"entity_id": "binary_sensor.washer_door", "to_state": "on"}
    new_tasks[task_id] = {**new_tasks[task_id], "complete_when": rule}
    hass.config_entries.async_update_entry(object_config_entry, data={**new_data, CONF_TASKS: new_tasks})
    await hass.async_block_till_done()

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_task"})
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Filter Cleaning",
            CONF_TASK_TYPE: MaintenanceTypeEnum.CLEANING,
            CONF_TASK_INTERVAL_DAYS: 30,
            CONF_TASK_WARNING_DAYS: 7,
            CONF_TASK_ENABLED: True,
        },
    )
    assert result["step_id"] == "task_action"
    assert object_config_entry.data[CONF_TASKS][task_id]["complete_when"] == rule


# ─── 4.9 Object Settings with New Fields ──────────────────────────────


async def test_object_settings_with_area_and_install_date(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test updating object settings with area_id and installation_date."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_init(object_config_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "object_settings"},
    )
    assert result["step_id"] == "object_settings"

    # Verify new fields are present in the schema
    assert result["data_schema"] is not None
    schema_keys = [str(k) for k in result["data_schema"].schema]
    assert CONF_OBJECT_AREA in schema_keys
    assert CONF_OBJECT_INSTALLATION_DATE in schema_keys

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            "name": "Pool Pump",
            "manufacturer": "Intex",
            "model": "26652",
            CONF_OBJECT_AREA: "garage",
            CONF_OBJECT_INSTALLATION_DATE: "2024-06-15",
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"

    # Verify new fields were saved
    obj = object_config_entry.data.get(CONF_OBJECT, {})
    assert obj[CONF_OBJECT_AREA] == "garage"
    assert obj[CONF_OBJECT_INSTALLATION_DATE] == "2024-06-15"


async def test_object_settings_without_new_fields(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test updating object settings without area_id/installation_date still works."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_init(object_config_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "object_settings"},
    )

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            "name": "Updated Pump",
            "manufacturer": "",
            "model": "",
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"

    obj = object_config_entry.data.get(CONF_OBJECT, {})
    assert obj["name"] == "Updated Pump"


# ─── 4.10 Trigger Summary UX ──────────────────────────────────────────


async def _add_trigger_to_task(
    hass: HomeAssistant,
    global_entry: ConfigEntry,
    object_entry: ConfigEntry,
) -> str:
    """Helper: add a threshold trigger to the first task, return task_id."""
    hass.states.async_set("sensor.test", "10", {"unit_of_measurement": ""})

    result, task_id = await _navigate_to_task_action(hass, global_entry, object_entry)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.test"]},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ABOVE: 50.0,
            CONF_TRIGGER_FOR_MINUTES: 0,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"
    return task_id


async def test_trigger_summary_shows_config(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that edit_trigger on a task with trigger_config shows trigger_summary."""
    task_id = await _add_trigger_to_task(hass, global_config_entry, object_config_entry)

    # Navigate to task_action again
    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)

    # Select edit_trigger — should route to trigger_summary
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "trigger_summary"
    assert "edit_trigger_proceed" in result["menu_options"]
    assert "task_action" in result["menu_options"]

    # Verify description_placeholders contain trigger info
    placeholders = result["description_placeholders"]
    assert placeholders is not None
    assert "sensor.test" in placeholders["entity_ids"]
    assert placeholders["trigger_type"] == TriggerType.THRESHOLD
    assert "above: 50.0" in placeholders["config_details"]


async def test_trigger_summary_back(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that selecting 'Back' from trigger_summary returns to task_action."""
    await _add_trigger_to_task(hass, global_config_entry, object_config_entry)

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    assert result["step_id"] == "trigger_summary"

    # Select "Back" (task_action)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "task_action"},
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"


async def test_remove_trigger_shows_entity_info(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that remove_trigger description_placeholders contain entity/type/config info."""
    await _add_trigger_to_task(hass, global_config_entry, object_config_entry)

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    assert "remove_trigger" in result["menu_options"]

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "remove_trigger"},
    )
    assert result["step_id"] == "remove_trigger"

    placeholders = result["description_placeholders"]
    assert placeholders is not None
    assert "sensor.test" in placeholders["entity_ids"]
    assert placeholders["trigger_type"] == TriggerType.THRESHOLD
    assert "above: 50.0" in placeholders["config_details"]
    assert "task_name" in placeholders


async def test_edit_task_user_dropdown_and_unassign(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that responsible_user_id uses a dropdown and empty string unassigns."""
    _mock_auth_users(hass)

    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)

    # Assign user first
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_task"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Filter Cleaning",
            CONF_TASK_TYPE: MaintenanceTypeEnum.CLEANING,
            CONF_TASK_INTERVAL_DAYS: 30,
            CONF_TASK_WARNING_DAYS: 7,
            CONF_TASK_ENABLED: True,
            CONF_RESPONSIBLE_USER_ID: "abc123user",
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"
    assert object_config_entry.data[CONF_TASKS][task_id][CONF_RESPONSIBLE_USER_ID] == "abc123user"

    # Now unassign by submitting empty string
    result2, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        {"next_step_id": "edit_task"},
    )
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        user_input={
            CONF_TASK_NAME: "Filter Cleaning",
            CONF_TASK_TYPE: MaintenanceTypeEnum.CLEANING,
            CONF_TASK_INTERVAL_DAYS: 30,
            CONF_TASK_WARNING_DAYS: 7,
            CONF_TASK_ENABLED: True,
            CONF_RESPONSIBLE_USER_ID: "",
        },
    )
    assert result2["type"] == FlowResultType.MENU
    assert result2["step_id"] == "task_action"
    assert CONF_RESPONSIBLE_USER_ID not in object_config_entry.data[CONF_TASKS][task_id]


# ─── 4.11 Back Navigation ─────────────────────────────────────────────


async def test_edit_task_returns_to_task_action(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that submitting edit_task returns to task_action menu."""
    _mock_auth_users(hass)

    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_task"},
    )
    assert result["step_id"] == "edit_task"

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TASK_NAME: "Filter Cleaning",
            CONF_TASK_TYPE: MaintenanceTypeEnum.CLEANING,
            CONF_TASK_INTERVAL_DAYS: 30,
            CONF_TASK_WARNING_DAYS: 7,
            CONF_TASK_ENABLED: True,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"
    assert "edit_task" in result["menu_options"]


async def test_delete_task_cancel_returns_to_task_action(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that cancelling delete_task returns to task_action menu."""
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "delete_task"},
    )
    assert result["step_id"] == "delete_task"

    # Cancel deletion
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={"confirm": False},
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"

    # Task should still exist
    assert task_id in object_config_entry.data[CONF_TASKS]


async def test_delete_task_confirm_returns_to_init(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that confirming delete_task returns to init menu."""
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "delete_task"},
    )
    assert result["step_id"] == "delete_task"

    # Confirm deletion
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={"confirm": True},
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "init"

    # Task should be gone
    assert task_id not in object_config_entry.data.get(CONF_TASKS, {})


async def test_done_closes_flow(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that selecting 'Done' from init menu closes the flow."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    result = await hass.config_entries.options.async_init(object_config_entry.entry_id)
    assert result["type"] == FlowResultType.MENU
    assert "done" in result["menu_options"]

    # Select "Done"
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "done"},
    )
    assert result["type"] == FlowResultType.CREATE_ENTRY


# ─── 4.12 Compound Trigger Display ────────────────────────────────────


async def test_compound_trigger_summary_shows_conditions(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that trigger_summary shows per-condition details for compound triggers."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    # Manually inject a compound trigger config
    tasks = object_config_entry.data.get(CONF_TASKS, {})
    task_id = next(iter(tasks))
    new_data = dict(object_config_entry.data)
    new_tasks = dict(new_data[CONF_TASKS])
    task = dict(new_tasks[task_id])
    task["trigger_config"] = {
        "type": TriggerType.COMPOUND,
        "compound_logic": "AND",
        "entity_id": "sensor.temp",
        "entity_ids": ["sensor.temp", "sensor.humidity"],
        "trigger_attribute": "state",
        "conditions": [
            {
                "type": TriggerType.THRESHOLD,
                "entity_id": "sensor.temp",
                "entity_ids": ["sensor.temp"],
                "trigger_above": 30.0,
            },
            {
                "type": TriggerType.COUNTER,
                "entity_id": "sensor.humidity",
                "entity_ids": ["sensor.humidity"],
                "trigger_target_value": 100,
            },
        ],
    }
    task["schedule_type"] = ScheduleType.SENSOR_BASED
    new_tasks[task_id] = task
    new_data[CONF_TASKS] = new_tasks
    hass.config_entries.async_update_entry(object_config_entry, data=new_data)

    hass.states.async_set("sensor.temp", "25.0", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.humidity", "60", {"unit_of_measurement": "%"})

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "trigger_summary"

    placeholders = result["description_placeholders"]
    assert placeholders is not None
    assert "sensor.temp" in placeholders["entity_ids"]
    assert "sensor.humidity" in placeholders["entity_ids"]
    assert placeholders["trigger_type"] == TriggerType.COMPOUND

    # Verify per-condition details are shown
    details = placeholders["config_details"]
    assert "logic: AND" in details
    assert "#1" in details
    assert "above: 30.0" in details
    assert "#2" in details
    assert "target: 100" in details


async def test_compound_remove_trigger_shows_conditions(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that remove_trigger shows per-condition details for compound triggers."""
    await setup_integration(hass, global_config_entry, object_config_entry)

    # Manually inject a compound trigger config
    tasks = object_config_entry.data.get(CONF_TASKS, {})
    task_id = next(iter(tasks))
    new_data = dict(object_config_entry.data)
    new_tasks = dict(new_data[CONF_TASKS])
    task = dict(new_tasks[task_id])
    task["trigger_config"] = {
        "type": TriggerType.COMPOUND,
        "compound_logic": "OR",
        "entity_id": "sensor.temp",
        "entity_ids": ["sensor.temp"],
        "trigger_attribute": "state",
        "conditions": [
            {
                "type": TriggerType.THRESHOLD,
                "entity_id": "sensor.temp",
                "entity_ids": ["sensor.temp"],
                "trigger_below": 5.0,
            },
            {
                "type": TriggerType.STATE_CHANGE,
                "entity_id": "sensor.temp",
                "entity_ids": ["sensor.temp"],
                "trigger_target_changes": 50,
                "trigger_from_state": "on",
            },
        ],
    }
    task["schedule_type"] = ScheduleType.SENSOR_BASED
    new_tasks[task_id] = task
    new_data[CONF_TASKS] = new_tasks
    hass.config_entries.async_update_entry(object_config_entry, data=new_data)

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    assert "remove_trigger" in result["menu_options"]

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "remove_trigger"},
    )
    assert result["step_id"] == "remove_trigger"

    placeholders = result["description_placeholders"]
    assert placeholders is not None
    details = placeholders["config_details"]
    assert "logic: OR" in details
    assert "#1" in details
    assert "below: 5.0" in details
    assert "#2" in details
    assert "changes: 50" in details
    assert "from: on" in details


# ─── Entity Pre-population on Edit Trigger ───────────────────────────


async def test_edit_trigger_prepopulates_entities(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test that editing a trigger pre-populates existing entity_ids."""
    # Set up entities in HA
    hass.states.async_set("sensor.pool_temp", "25.0", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.pool_pressure", "1.2", {"unit_of_measurement": "bar"})

    # First, add a trigger with multiple entities to the task
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.pool_temp", "sensor.pool_pressure"]},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ABOVE: 30.0,
            CONF_TRIGGER_FOR_MINUTES: 0,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"

    # Verify the trigger was saved with multiple entity_ids
    task = object_config_entry.data[CONF_TASKS][task_id]
    assert task["trigger_config"]["entity_ids"] == [
        "sensor.pool_temp",
        "sensor.pool_pressure",
    ]

    # Now navigate to edit the trigger again — via trigger_summary
    result2, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    # Task now has a trigger, so edit_trigger shows trigger_summary first
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    assert result2["step_id"] == "trigger_summary"

    # Proceed to edit
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        {"next_step_id": "edit_trigger_proceed"},
    )
    assert result2["step_id"] == "opt_sensor_select"

    # Verify the form has the existing entities pre-populated as defaults
    assert result2["data_schema"] is not None
    schema = result2["data_schema"].schema
    for key in schema:
        if str(key) == CONF_TRIGGER_ENTITY:
            assert key.default() == [
                "sensor.pool_temp",
                "sensor.pool_pressure",
            ]
            break
    else:
        pytest.fail("trigger_entity key not found in schema")


async def test_edit_trigger_keeps_panel_managed_keys(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Bug review 2026-09-04: the options-flow trigger edit started from an
    EMPTY working task, so the attribute step's carry-over of the keys the
    flow has no fields for (#53 recovery flag, #102 baseline, #149 session
    cap) never had anything to carry — a mere re-save of the same counter
    trigger dropped all three."""
    hass.states.async_set("sensor.odometer", "27000", {"unit_of_measurement": "km"})
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    # Seed what the panel dialog writes and the flow cannot: recovery flag,
    # counting start value, runtime session cap.
    new_data = dict(object_config_entry.data)
    new_tasks = dict(new_data[CONF_TASKS])
    task = dict(new_tasks[task_id])
    task["trigger_config"] = {
        "type": TriggerType.COUNTER,
        "entity_id": "sensor.odometer",
        "entity_ids": ["sensor.odometer"],
        "attribute": None,
        CONF_TRIGGER_TARGET_VALUE: 15000.0,
        CONF_TRIGGER_DELTA_MODE: True,
        "trigger_baseline_value": 20000.0,
        "auto_complete_on_recovery": True,
        "trigger_runtime_max_session_seconds": 3600,
        # #228: the detail shown with the triggered task
        "detail_attribute": "low",
    }
    new_tasks[task_id] = task
    new_data[CONF_TASKS] = new_tasks
    hass.config_entries.async_update_entry(object_config_entry, data=new_data)
    await hass.async_block_till_done()

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger"})
    assert result["step_id"] == "trigger_summary"
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger_proceed"})
    assert result["step_id"] == "opt_sensor_select"
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], user_input={CONF_TRIGGER_ENTITY: ["sensor.odometer"]}
    )
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ATTRIBUTE: "_state"})
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], user_input={CONF_TRIGGER_TYPE: TriggerType.COUNTER}
    )
    assert result["step_id"] == "opt_trigger_counter"
    # The stored values are the form defaults ...
    defaults = {str(k): k.default() for k in result["data_schema"].schema if hasattr(k, "default") and k.default is not vol.UNDEFINED}
    assert defaults["trigger_baseline_value"] == 20000.0
    assert defaults["auto_complete_on_recovery"] is True
    # ... and a submit that only re-enters the target keeps every one of them.
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TARGET_VALUE: 16000.0, CONF_TRIGGER_DELTA_MODE: True, CONF_TASK_WARNING_DAYS: 7},
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"

    tc = object_config_entry.data[CONF_TASKS][task_id]["trigger_config"]
    assert tc[CONF_TRIGGER_TARGET_VALUE] == 16000.0
    assert tc["trigger_baseline_value"] == 20000.0
    assert tc["auto_complete_on_recovery"] is True
    assert tc["trigger_runtime_max_session_seconds"] == 3600
    assert tc["detail_attribute"] == "low"


async def _edit_state_change_trigger(
    hass: HomeAssistant, global_config_entry: ConfigEntry, object_config_entry: ConfigEntry, stored: dict, submit: dict
) -> dict:
    """Seed a state-change trigger, walk the flow's trigger edit, submit."""
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    new_data = dict(object_config_entry.data)
    new_tasks = dict(new_data[CONF_TASKS])
    new_tasks[task_id] = {**new_tasks[task_id], "trigger_config": stored}
    hass.config_entries.async_update_entry(object_config_entry, data={**new_data, CONF_TASKS: new_tasks})
    await hass.async_block_till_done()

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger_proceed"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ENTITY: ["sensor.washer"]})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ATTRIBUTE: "_state"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_TYPE: TriggerType.STATE_CHANGE})
    assert result["step_id"] == "opt_trigger_state_change"
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TASK_WARNING_DAYS: 7, **submit})
    assert result["step_id"] == "task_action"
    return dict(object_config_entry.data[CONF_TASKS][task_id]["trigger_config"])


async def test_edit_trigger_keeps_hold_until_done(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """D#229: holding a state-change latch until the task is done is set in
    the panel; an options-flow re-save keeps it, ticking the flow's
    auto-complete replaces it (the two exclude each other), and a second
    transition to count drops it (only a single-shot latch holds)."""
    hass.states.async_set("sensor.washer", "off")
    stored = {
        "type": TriggerType.STATE_CHANGE,
        "entity_id": "sensor.washer",
        "entity_ids": ["sensor.washer"],
        CONF_TRIGGER_TO_STATE: "finished",
        CONF_TRIGGER_TARGET_CHANGES: 1,
        "trigger_hold_until_done": True,
    }
    resave = {CONF_TRIGGER_TO_STATE: ["finished"], CONF_TRIGGER_TARGET_CHANGES: 1}
    tc = await _edit_state_change_trigger(hass, global_config_entry, object_config_entry, stored, resave)
    assert tc["trigger_hold_until_done"] is True
    assert "auto_complete_on_recovery" not in tc


async def test_edit_trigger_auto_complete_replaces_hold(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    hass.states.async_set("sensor.washer", "off")
    stored = {
        "type": TriggerType.STATE_CHANGE,
        "entity_id": "sensor.washer",
        "entity_ids": ["sensor.washer"],
        CONF_TRIGGER_TO_STATE: "finished",
        "trigger_hold_until_done": True,
    }
    submit = {CONF_TRIGGER_TO_STATE: ["finished"], CONF_TRIGGER_TARGET_CHANGES: 1, "auto_complete_on_recovery": True}
    tc = await _edit_state_change_trigger(hass, global_config_entry, object_config_entry, stored, submit)
    assert tc["auto_complete_on_recovery"] is True
    assert "trigger_hold_until_done" not in tc


async def test_edit_trigger_counting_drops_hold(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    hass.states.async_set("sensor.washer", "off")
    stored = {
        "type": TriggerType.STATE_CHANGE,
        "entity_id": "sensor.washer",
        "entity_ids": ["sensor.washer"],
        CONF_TRIGGER_TO_STATE: "finished",
        "trigger_hold_until_done": True,
    }
    submit = {CONF_TRIGGER_TO_STATE: ["finished"], CONF_TRIGGER_TARGET_CHANGES: 30}
    tc = await _edit_state_change_trigger(hass, global_config_entry, object_config_entry, stored, submit)
    assert tc[CONF_TRIGGER_TARGET_CHANGES] == 30
    assert "trigger_hold_until_done" not in tc


@pytest.mark.parametrize(
    ("submit", "from_state", "to_state"),
    [
        # Several states on a side are stored as a list, in the order ticked.
        ({CONF_TRIGGER_FROM_STATE: ["off", "standby"], CONF_TRIGGER_TO_STATE: ["running"]}, ["off", "standby"], "running"),
        # One state is the plain string it always was.
        ({CONF_TRIGGER_TO_STATE: ["Finished "]}, None, "finished"),
        # Typed twice, in another case: one state.
        ({CONF_TRIGGER_TO_STATE: ["error", "ERROR", " stuck"]}, None, ["error", "stuck"]),
        # Nothing ticked: any state.
        ({CONF_TRIGGER_FROM_STATE: [], CONF_TRIGGER_TO_STATE: []}, None, None),
        # No more than the WebSocket validation takes, none longer than a state is.
        ({CONF_TRIGGER_TO_STATE: [f"s{i}" for i in range(12)]}, None, [f"s{i}" for i in range(8)]),
        ({CONF_TRIGGER_TO_STATE: ["x" * 256, "on"]}, None, "on"),
    ],
)
async def test_edit_trigger_takes_several_states(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
    submit: dict,
    from_state: str | list[str] | None,
    to_state: str | list[str] | None,
) -> None:
    """#167 follow-up: each side of a state-change rule takes one state or
    several. The form's pickers hand over a list; it is stored the way the
    panel stores it (one state a string, several a list, none no key)."""
    hass.states.async_set("sensor.washer", "off")
    stored = {"type": TriggerType.STATE_CHANGE, "entity_id": "sensor.washer", "entity_ids": ["sensor.washer"], CONF_TRIGGER_TO_STATE: "done"}
    tc = await _edit_state_change_trigger(
        hass, global_config_entry, object_config_entry, stored, {CONF_TRIGGER_TARGET_CHANGES: 1, **submit}
    )
    assert tc.get(CONF_TRIGGER_FROM_STATE) == from_state
    assert tc.get(CONF_TRIGGER_TO_STATE) == to_state
    assert (CONF_TRIGGER_FROM_STATE in tc) == (from_state is not None)
    assert (CONF_TRIGGER_TO_STATE in tc) == (to_state is not None)


async def test_edit_trigger_shows_the_stored_states(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """The form opens with the stored states ticked: a stored list as it is,
    a stored single state as a list of one (the picker takes several), and a
    side that names none is left empty."""
    hass.states.async_set("sensor.washer", "off")
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    new_data = dict(object_config_entry.data)
    new_tasks = dict(new_data[CONF_TASKS])
    stored = {
        "type": TriggerType.STATE_CHANGE,
        "entity_id": "sensor.washer",
        "entity_ids": ["sensor.washer"],
        CONF_TRIGGER_FROM_STATE: "off",
        CONF_TRIGGER_TO_STATE: ["wash", "rinse"],
    }
    new_tasks[task_id] = {**new_tasks[task_id], "trigger_config": stored}
    hass.config_entries.async_update_entry(object_config_entry, data={**new_data, CONF_TASKS: new_tasks})
    await hass.async_block_till_done()

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger_proceed"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ENTITY: ["sensor.washer"]})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ATTRIBUTE: "_state"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_TYPE: TriggerType.STATE_CHANGE})
    assert result["step_id"] == "opt_trigger_state_change"

    fields = {str(key): key for key in result["data_schema"].schema}
    shown = {name: (key.description or {}).get("suggested_value") for name, key in fields.items()}
    assert shown[CONF_TRIGGER_FROM_STATE] == ["off"]
    assert shown[CONF_TRIGGER_TO_STATE] == ["wash", "rinse"]
    for name in (CONF_TRIGGER_FROM_STATE, CONF_TRIGGER_TO_STATE):
        picker = result["data_schema"].schema[fields[name]]
        assert picker.config["multiple"] is True, name
        assert picker.config["entity_id"] == "sensor.washer", name

    # Submitted as shown, the rule is stored as it was.
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TASK_WARNING_DAYS: 7, CONF_TRIGGER_TARGET_CHANGES: 1, **{k: shown[k] for k in (CONF_TRIGGER_FROM_STATE, CONF_TRIGGER_TO_STATE)}},
    )
    assert result["step_id"] == "task_action"
    tc = object_config_entry.data[CONF_TASKS][task_id]["trigger_config"]
    assert tc[CONF_TRIGGER_FROM_STATE] == "off"
    assert tc[CONF_TRIGGER_TO_STATE] == ["wash", "rinse"]


@pytest.mark.parametrize(("auto_complete", "held"), [(False, True), (True, False)])
async def test_edit_threshold_trigger_keeps_hold_until_done(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
    auto_complete: bool,
    held: bool,
) -> None:
    """D#229 follow-up: a threshold holds until done too. A re-save in the
    options flow keeps the panel's choice; ticking auto-complete replaces it."""
    hass.states.async_set("sensor.washer", "40")
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    new_data = dict(object_config_entry.data)
    new_tasks = dict(new_data[CONF_TASKS])
    stored = {"type": TriggerType.THRESHOLD, "entity_id": "sensor.washer", "entity_ids": ["sensor.washer"], CONF_TRIGGER_ABOVE: 80.0, "trigger_hold_until_done": True}
    new_tasks[task_id] = {**new_tasks[task_id], "trigger_config": stored}
    hass.config_entries.async_update_entry(object_config_entry, data={**new_data, CONF_TASKS: new_tasks})
    await hass.async_block_till_done()

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger_proceed"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ENTITY: ["sensor.washer"]})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ATTRIBUTE: "_state"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD})
    assert result["step_id"] == "opt_trigger_threshold"
    submit = {CONF_TRIGGER_ABOVE: 80.0, CONF_TASK_WARNING_DAYS: 7, **({"auto_complete_on_recovery": True} if auto_complete else {})}
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input=submit)
    assert result["step_id"] == "task_action"
    tc = object_config_entry.data[CONF_TASKS][task_id]["trigger_config"]
    assert ("trigger_hold_until_done" in tc) is held
    assert ("auto_complete_on_recovery" in tc) is auto_complete


async def test_edit_trigger_starts_from_the_task_and_keeps_the_unit(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Bug audit 2026-09-26: the edit form showed "days", the global warning
    default, "any" and delta off whatever the task had, and saved the flat
    interval without its unit — normalize_task_storage then kept the stored
    unit, so "10 days" on a weekly task became 10 weeks."""
    hass.states.async_set("sensor.odometer", "27000", {"unit_of_measurement": "km"})
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    new_data = dict(object_config_entry.data)
    new_tasks = dict(new_data[CONF_TASKS])
    task = dict(new_tasks[task_id])
    for key in ("interval_days", "interval_unit", "schedule_type", "interval_anchor"):
        task.pop(key, None)
    task["schedule"] = {"kind": "interval", "every": 10, "unit": "weeks"}
    task["warning_days"] = 0
    task["trigger_config"] = {
        "type": TriggerType.COUNTER,
        "entity_id": "sensor.odometer",
        "entity_ids": ["sensor.odometer"],
        "attribute": None,
        CONF_TRIGGER_TARGET_VALUE: 15000.0,
        CONF_TRIGGER_DELTA_MODE: True,
        "trigger_combinator": "all",
    }
    new_tasks[task_id] = task
    new_data[CONF_TASKS] = new_tasks
    hass.config_entries.async_update_entry(object_config_entry, data=new_data)
    await hass.async_block_till_done()

    result, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger_proceed"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ENTITY: ["sensor.odometer"]})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ATTRIBUTE: "_state"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_TYPE: TriggerType.COUNTER})
    assert result["step_id"] == "opt_trigger_counter"
    defaults = {str(k): k.default() for k in result["data_schema"].schema if hasattr(k, "default") and k.default is not vol.UNDEFINED}
    assert defaults["interval_unit"] == "weeks"
    assert defaults[CONF_TASK_WARNING_DAYS] == 0
    assert defaults["trigger_combinator"] == "all"
    assert defaults[CONF_TRIGGER_DELTA_MODE] is True

    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_TARGET_VALUE: 15000.0,
            CONF_TRIGGER_DELTA_MODE: True,
            "interval_days": 10,
            "interval_unit": "days",
            "trigger_combinator": "all",
            CONF_TASK_WARNING_DAYS: 0,
        },
    )
    assert result["step_id"] == "task_action"
    saved = object_config_entry.data[CONF_TASKS][task_id]
    assert saved["schedule"]["every"] == 10 and saved["schedule"].get("unit", "days") == "days", saved.get("schedule")
    assert saved["warning_days"] == 0
    assert saved["trigger_config"]["trigger_combinator"] == "all"


async def test_remove_trigger_selective_entity_removal(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test selectively removing entities from a multi-entity trigger."""
    hass.states.async_set("sensor.temp_a", "25", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.temp_b", "30", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.temp_c", "28", {"unit_of_measurement": "°C"})

    # Add a trigger with 3 entities
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ENTITY: [
                "sensor.temp_a",
                "sensor.temp_b",
                "sensor.temp_c",
            ]
        },
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ABOVE: 50.0,
            CONF_TRIGGER_FOR_MINUTES: 0,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "task_action"
    tc = object_config_entry.data[CONF_TASKS][task_id]["trigger_config"]
    assert tc["entity_ids"] == ["sensor.temp_a", "sensor.temp_b", "sensor.temp_c"]

    # Navigate to remove_trigger
    result2, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        {"next_step_id": "remove_trigger"},
    )
    assert result2["step_id"] == "remove_trigger"

    # Verify the form has an entities_to_remove selector for multi-entity triggers
    assert result2["data_schema"] is not None
    schema = result2["data_schema"].schema
    has_entity_selector = any(str(key) == "entities_to_remove" for key in schema)
    assert has_entity_selector, "Multi-entity trigger should show entity selector"

    # Remove only one entity, keep the other two
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        user_input={
            "entities_to_remove": ["sensor.temp_b"],
            "confirm": True,
        },
    )
    assert result2["type"] == FlowResultType.MENU
    assert result2["step_id"] == "task_action"

    # Verify only the selected entity was removed, trigger still exists
    task = object_config_entry.data[CONF_TASKS][task_id]
    assert "trigger_config" in task
    assert task["trigger_config"]["entity_ids"] == [
        "sensor.temp_a",
        "sensor.temp_c",
    ]
    assert read_legacy_fields(task)["schedule_type"] == ScheduleType.SENSOR_BASED


async def test_remove_trigger_all_entities_removes_trigger(
    hass: HomeAssistant,
    global_config_entry: ConfigEntry,
    object_config_entry: ConfigEntry,
) -> None:
    """Test removing all entities from a multi-entity trigger removes the entire trigger."""
    hass.states.async_set("sensor.temp_a", "25", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.temp_b", "30", {"unit_of_measurement": "°C"})

    # Add a trigger with 2 entities
    result, task_id = await _navigate_to_task_action(hass, global_config_entry, object_config_entry)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"next_step_id": "edit_trigger"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ENTITY: ["sensor.temp_a", "sensor.temp_b"]},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_ATTRIBUTE: "_state"},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={CONF_TRIGGER_TYPE: TriggerType.THRESHOLD},
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        user_input={
            CONF_TRIGGER_ABOVE: 50.0,
            # The form shows the task's interval and sends it back (G5).
            CONF_TASK_INTERVAL_DAYS: 30,
            CONF_TRIGGER_FOR_MINUTES: 0,
            CONF_TASK_WARNING_DAYS: 7,
        },
    )
    assert result["type"] == FlowResultType.MENU

    # Navigate to remove_trigger and remove ALL entities
    result2, _ = await _navigate_to_task_action(hass, global_config_entry, object_config_entry, skip_setup=True)
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        {"next_step_id": "remove_trigger"},
    )
    result2 = await hass.config_entries.options.async_configure(
        result2["flow_id"],
        user_input={
            "entities_to_remove": ["sensor.temp_a", "sensor.temp_b"],
            "confirm": True,
        },
    )
    assert result2["type"] == FlowResultType.MENU

    # Verify trigger completely removed and schedule reverted
    task = object_config_entry.data[CONF_TASKS][task_id]
    assert "trigger_config" not in task
    assert read_legacy_fields(task)["schedule_type"] == ScheduleType.TIME_BASED
