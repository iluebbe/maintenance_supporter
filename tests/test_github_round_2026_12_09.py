"""GitHub round of 2026-12-09: what the reports changed in the backend.

* #296: a task that only follows a sensor has no date, so its row on a to-do
  list that sorts by date stood below every dated row. While its rule is
  active the row carries the day the rule became active, on our own to-do
  list and on the mirrored ones; the date leaves with the activation.
* D#316: the task sensor carries the task's labels as an attribute, so a
  template can pick tasks by label.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from homeassistant.components.todo import (
    DOMAIN as TODO_DOMAIN,
    TodoItem,
    TodoListEntity,
    TodoListEntityFeature,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import template as template_helper
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, setup_test_component_platform

from custom_components.maintenance_supporter.const import (
    CONF_MIRROR_TODO_DEFAULT_ENTITIES,
    CONF_TASKS,
    DOMAIN,
    MaintenanceStatus,
    ScheduleType,
)
from custom_components.maintenance_supporter.helpers.todo_mirror import MIRROR_STATE_KEY, task_due_date
from custom_components.maintenance_supporter.models.task_result import TaskResult

from .conftest import (
    TASK_ID_1,
    build_task_data,
    make_global_entry,
    make_object_entry,
    set_sensor_state,
    setup_integration,
)

BRUSH = "sensor.toothbrush_head_days_left"
CLOUD = "todo.cloud"
PLAIN = "todo.plain"
ROW = "Toothbrush: Replace the head"


class ListEntity(TodoListEntity):
    """A test-platform list; ``dated`` lists take a due date on their rows."""

    def __init__(self, name: str, *, dated: bool = False) -> None:
        self._attr_name = name
        self._attr_unique_id = name.lower()
        self._attr_supported_features = (
            TodoListEntityFeature.CREATE_TODO_ITEM
            | TodoListEntityFeature.DELETE_TODO_ITEM
            | TodoListEntityFeature.UPDATE_TODO_ITEM
            | (TodoListEntityFeature.SET_DUE_DATE_ON_ITEM if dated else TodoListEntityFeature(0))
        )
        self._attr_todo_items: list[TodoItem] = []
        self._n = 0

    def rows(self) -> dict[str, TodoItem]:
        return {i.summary or "": i for i in self._attr_todo_items}

    async def async_create_todo_item(self, item: TodoItem) -> None:
        self._n += 1
        self._attr_todo_items.append(
            TodoItem(summary=item.summary, uid=f"{self._attr_unique_id}-{self._n}", status=item.status, due=item.due)
        )
        self.async_write_ha_state()

    async def async_delete_todo_items(self, uids: list[str]) -> None:
        self._attr_todo_items = [i for i in self._attr_todo_items if i.uid not in uids]
        self.async_write_ha_state()

    async def async_update_todo_item(self, item: TodoItem) -> None:
        self._attr_todo_items = [item if i.uid == item.uid else i for i in self._attr_todo_items]
        self.async_write_ha_state()


def _coordinator(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    return hass.config_entries.async_get_entry(entry.entry_id).runtime_data.coordinator


def _result(hass: HomeAssistant, entry: MockConfigEntry) -> TaskResult:
    result: TaskResult = _coordinator(hass, entry).data[CONF_TASKS][TASK_ID_1]
    return result


async def _refresh(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    await _coordinator(hass, entry).async_refresh_now()
    await hass.async_block_till_done()


async def _brush_task(hass: HomeAssistant, reading: str = "30", **task_extra: Any) -> tuple[ListEntity, ListEntity, MockConfigEntry]:
    """A task that only follows a sensor (no interval), mirrored onto a list
    that takes due dates and one that does not."""
    cloud, plain = ListEntity("Cloud", dated=True), ListEntity("Plain")
    setup_test_component_platform(hass, TODO_DOMAIN, [cloud, plain])
    assert await async_setup_component(hass, TODO_DOMAIN, {TODO_DOMAIN: {"platform": "test"}})
    await hass.async_block_till_done()
    set_sensor_state(hass, BRUSH, reading)
    trigger = {"type": "threshold", "entity_id": BRUSH, "entity_ids": [BRUSH], "trigger_below": 1}
    task = {
        **build_task_data(name="Replace the head", schedule_type=ScheduleType.SENSOR_BASED, interval_days=None, trigger_config=trigger),
        **task_extra,
    }
    obj = make_object_entry(hass, tasks={TASK_ID_1: task}, name="Toothbrush", uid="brush_296")
    await setup_integration(hass, make_global_entry(hass, extra_data={CONF_MIRROR_TODO_DEFAULT_ENTITIES: [CLOUD, PLAIN]}), obj)
    await hass.async_block_till_done()
    return cloud, plain, obj


async def _fire(hass: HomeAssistant, obj: MockConfigEntry, reading: str = "0") -> None:
    set_sensor_state(hass, BRUSH, reading)
    await hass.async_block_till_done()
    await _refresh(hass, obj)


# ─── #296: the day the rule became active, on the to-do rows ────────────────


async def test_296_a_triggered_sensor_task_row_carries_the_day_it_fired(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    cloud, plain, obj = await _brush_task(hass)
    assert _result(hass, obj).status == MaintenanceStatus.OK
    assert ROW not in cloud.rows(), "not due: no row"

    fired = dt_util.now().date()
    await _fire(hass, obj)
    result = _result(hass, obj)
    assert result.status == MaintenanceStatus.TRIGGERED
    assert result.next_due is None and result.days_until_due is None, "the task itself still has no date"
    assert result.triggered_since == fired.isoformat()
    assert cloud.rows()[ROW].due == fired
    assert plain.rows()[ROW].due is None, "a list without dates gets none"

    # Four days on, nobody has done it: the row keeps the day it fired, so a
    # list sorted by date shows it four days overdue.
    uid = cloud.rows()[ROW].uid
    freezer.tick(timedelta(days=4))
    await _refresh(hass, obj)
    assert _result(hass, obj).triggered_since == fired.isoformat()
    row = cloud.rows()[ROW]
    assert row.due == fired and row.uid == uid, "the same row, the same day"
    store = hass.config_entries.async_get_entry(obj.entry_id).runtime_data.store
    assert store.get_task_state(TASK_ID_1)[MIRROR_STATE_KEY][CLOUD]["due"] == fired.isoformat()


async def test_296_our_own_todo_list_carries_it_too(hass: HomeAssistant) -> None:
    _cloud, _plain, obj = await _brush_task(hass)
    await _fire(hass, obj)
    fired = dt_util.now().date()
    ours = hass.data[DOMAIN]["_todo_entity"]
    (item,) = [i for i in ours.todo_items or [] if i.summary == ROW]
    assert item.due == fired


async def test_296_the_date_leaves_with_the_activation(hass: HomeAssistant) -> None:
    cloud, _plain, obj = await _brush_task(hass)
    await _fire(hass, obj)
    assert ROW in cloud.rows()
    await _fire(hass, obj, "30")
    result = _result(hass, obj)
    assert result.status == MaintenanceStatus.OK
    assert result.triggered_since is None
    assert ROW not in cloud.rows()


async def test_296_a_second_activation_is_dated_anew(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    cloud, _plain, obj = await _brush_task(hass)
    await _fire(hass, obj)
    first = dt_util.now().date()
    await _fire(hass, obj, "30")
    freezer.tick(timedelta(days=9))
    await _fire(hass, obj)
    second = dt_util.now().date()
    assert second == first + timedelta(days=9)
    assert _result(hass, obj).triggered_since == second.isoformat()
    assert cloud.rows()[ROW].due == second


def test_296_a_date_of_its_own_wins_and_an_idle_rule_gives_none() -> None:
    """The rule of the rows, on its own: the task's date first, the activation
    day only while the rule is active, nothing otherwise."""
    day, fired = "2026-12-20", "2026-12-03"
    assert task_due_date(TaskResult(task={}, next_due=day, trigger_active=True, triggered_since=fired)) == date.fromisoformat(day)
    assert task_due_date(TaskResult(task={}, trigger_active=True, triggered_since=fired)) == date.fromisoformat(fired)
    assert task_due_date(TaskResult(task={}, trigger_active=False, triggered_since=fired)) is None, "a stale day counts for nothing"
    assert task_due_date(TaskResult(task={}, trigger_active=True)) is None, "an activation that is not on record"
    assert task_due_date(TaskResult(task={}, trigger_active=True, triggered_since="soon")) is None
    assert task_due_date(None) is None


async def test_296_a_task_with_an_interval_keeps_its_own_date(hass: HomeAssistant) -> None:
    """Sensor or interval, whichever comes first: the interval's date stays
    on the row when the sensor fires early."""
    last = (dt_util.now().date() - timedelta(days=10)).isoformat()
    cloud, _plain, obj = await _brush_task(hass, interval_days=90, last_performed=last)
    await _fire(hass, obj)
    result = _result(hass, obj)
    assert result.status == MaintenanceStatus.TRIGGERED
    assert result.next_due is not None
    assert cloud.rows()[ROW].due == date.fromisoformat(result.next_due)
    assert result.triggered_since == dt_util.now().date().isoformat(), "known either way"


# ─── D#316: labels on the task sensor ───────────────────────────────────────


def _task_sensor(hass: HomeAssistant, entry: MockConfigEntry) -> str:
    return next(
        e.entity_id
        for e in er.async_entries_for_config_entry(er.async_get(hass), entry.entry_id)
        if e.domain == "sensor" and e.unique_id.endswith(TASK_ID_1)
    )


async def _labelled(hass: HomeAssistant, uid: str, name: str, labels: Any) -> MockConfigEntry:
    last = (dt_util.now().date() - timedelta(days=60)).isoformat()
    task = build_task_data(name=name, interval_days=30, last_performed=last)
    if labels is not None:
        task["labels"] = labels
    return make_object_entry(hass, tasks={TASK_ID_1: task}, name=uid.title(), uid=uid)


async def test_316_the_task_sensor_carries_its_labels(hass: HomeAssistant) -> None:
    robot = await _labelled(hass, "robot", "Empty bin", ["vacuum", "weekly"])
    await setup_integration(hass, make_global_entry(hass), robot)
    state = hass.states.get(_task_sensor(hass, robot))
    assert state is not None
    assert state.attributes["labels"] == ["vacuum", "weekly"]


async def test_316_a_task_without_labels_has_an_empty_list(hass: HomeAssistant) -> None:
    """Always present, so a template needs no `defined` test for a task."""
    plain = await _labelled(hass, "plain", "Descale", None)
    await setup_integration(hass, make_global_entry(hass), plain)
    assert hass.states.get(_task_sensor(hass, plain)).attributes["labels"] == []


async def test_316_a_template_picks_tasks_by_label(hass: HomeAssistant) -> None:
    """The template of the discussion, with the labels as a list."""
    robot = await _labelled(hass, "robot", "Empty bin", ["vacuum", "weekly"])
    mop = await _labelled(hass, "mop", "Wash pads", ["vacuum"])
    kettle = await _labelled(hass, "kettle", "Descale", ["kitchen"])
    plain = await _labelled(hass, "plain", "Check", None)
    await setup_integration(hass, make_global_entry(hass), robot, mop, kettle, plain)
    text = (
        "{{ integration_entities('maintenance_supporter') | select('match', 'sensor.') | expand"
        " | selectattr('state', 'in', ['triggered', 'due_soon', 'overdue'])"
        " | selectattr('attributes.labels', 'defined')"
        " | selectattr('attributes.labels', 'contains', 'vacuum')"
        " | map(attribute='entity_id') | sort | list }}"
    )
    picked = template_helper.Template(text, hass).async_render()
    assert picked == sorted([_task_sensor(hass, robot), _task_sensor(hass, mop)])


async def test_316_a_label_edit_reaches_the_attribute(hass: HomeAssistant) -> None:
    robot = await _labelled(hass, "robot", "Empty bin", ["vacuum"])
    await setup_integration(hass, make_global_entry(hass), robot)
    entry = hass.config_entries.async_get_entry(robot.entry_id)
    tasks = {**entry.data[CONF_TASKS], TASK_ID_1: {**entry.data[CONF_TASKS][TASK_ID_1], "labels": ["garage"]}}
    hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_TASKS: tasks})
    await hass.async_block_till_done()
    await _coordinator(hass, robot).async_refresh_now()
    await hass.async_block_till_done()
    assert hass.states.get(_task_sensor(hass, robot)).attributes["labels"] == ["garage"]
