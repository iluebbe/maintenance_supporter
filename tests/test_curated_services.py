"""The panel's other actions, as actions for automations (2.127.0).

Snoozing and postponing a task, pausing and resuming a task or an object,
the vacation, changing and deleting an object, and a part's order could
only be done in the panel. Each is now an action too, and each calls the
function its WebSocket command calls (``domain/``, ``parts_runtime``, the
coordinator), so what is refused and what is written is the same on both.

Three things are held here:

* who may call what: the tier of the matching WebSocket command, for an
  admin, an operator with and without the delegation, a plain user, and an
  automation (no user);
* the action and the command leave the same data behind;
* every action is described: ``services.yaml``, ``strings.json`` and every
  translation, an icon, and the fields its schema takes.
"""

from __future__ import annotations

import ast
import json
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
import voluptuous as vol
import yaml
from freezegun import freeze_time
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter import services as services_module
from custom_components.maintenance_supporter.const import (
    CONF_ADMIN_PANEL_USER_IDS,
    CONF_OBJECT,
    CONF_OPERATOR_WRITE_ENABLED,
    CONF_PARTS,
    CONF_TASKS,
    CONF_VACATION_BUFFER_DAYS,
    CONF_VACATION_ENABLED,
    CONF_VACATION_END,
    CONF_VACATION_START,
    DOMAIN,
    NOTIFICATION_MANAGER_KEY,
)
from custom_components.maintenance_supporter.helpers.aggregate import task_results_of
from custom_components.maintenance_supporter.helpers.parts import normalize_part
from custom_components.maintenance_supporter.websocket.objects import (
    ws_delete_object,
    ws_pause_object,
    ws_resume_object,
    ws_update_object,
)
from custom_components.maintenance_supporter.websocket.parts import ws_part_order, ws_part_order_cancel
from custom_components.maintenance_supporter.websocket.tasks_actions import ws_postpone_task, ws_snooze_task
from custom_components.maintenance_supporter.websocket.tasks_lifecycle import ws_pause_task, ws_resume_task
from custom_components.maintenance_supporter.websocket.vacation import ws_vacation_update

from .conftest import (
    assert_ws_error,
    assert_ws_success,
    build_object_data,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)

COMPONENT = Path(__file__).parent.parent / "custom_components" / "maintenance_supporter"

TASK = "task_one"
OTHER = "task_two"
OIL = "oil"
NOW = "2026-06-10 09:00:00"

# action -> the tier of its WebSocket command (tests/test_ws_permission_matrix.py)
TIERS: dict[str, str] = {
    "snooze_task": "read",
    "postpone_task": "read",
    "pause_task": "write",
    "resume_task": "write",
    "pause_object": "write",
    "resume_object": "write",
    "update_object": "write",
    "delete_object": "write",
    "part_order": "write",
    "part_order_cancel": "write",
    "set_vacation": "admin",
    "list_objects": "read",
    "list_parts": "read",
}

# action -> the WebSocket command that does the same
COMMANDS: dict[str, str] = {
    "snooze_task": "maintenance_supporter/task/snooze",
    "postpone_task": "maintenance_supporter/task/postpone",
    "pause_task": "maintenance_supporter/task/pause",
    "resume_task": "maintenance_supporter/task/resume",
    "pause_object": "maintenance_supporter/object/pause",
    "resume_object": "maintenance_supporter/object/resume",
    "update_object": "maintenance_supporter/object/update",
    "delete_object": "maintenance_supporter/object/delete",
    "part_order": "maintenance_supporter/part/order",
    "part_order_cancel": "maintenance_supporter/part/order_cancel",
    "set_vacation": "maintenance_supporter/vacation/update",
}


def _day(offset: int) -> str:
    return (dt_util.now().date() + timedelta(days=offset)).isoformat()


def _object(hass: HomeAssistant, name: str, uid: str) -> MockConfigEntry:
    tasks = {
        TASK: build_task_data(task_id=TASK, name="Change the oil", last_performed="2026-05-01", object_id=uid),
        OTHER: build_task_data(task_id=OTHER, name="Check the belt", last_performed="2026-05-01", object_id=uid),
    }
    part = normalize_part({"id": OIL, "name": "Oil 5W-30", "unit": "l", "reorder_threshold": 2, "restock_quantity": 4, "auto_buy_task": True})
    return make_object_entry(
        hass,
        tasks=tasks,
        name=name,
        uid=uid,
        object_data=build_object_data(name=name, object_id=uid),
        extra_data={CONF_PARTS: {OIL: part}},
    )


async def _home(hass: HomeAssistant, *names: str, **options: Any) -> list[MockConfigEntry]:
    """A household with one object per name, each with two tasks and a part."""
    g = make_global_entry(hass, options=options or None)
    entries = [_object(hass, name, name.lower().replace(" ", "_")) for name in (names or ("Mower",))]
    await setup_integration(hass, g, *entries)
    for entry in entries:
        entry.runtime_data.store.set_part_stock(OIL, 5)
        await entry.runtime_data.store.async_save()
    return entries


def _task_sensor(hass: HomeAssistant, entry: MockConfigEntry, task_id: str = TASK) -> str:
    sensor = _live(hass, entry).runtime_data.coordinator.task_sensor_entity_id(task_id)
    assert sensor
    return str(sensor)


def _part_sensor(hass: HomeAssistant, entry: MockConfigEntry) -> str:
    reg = er.async_get(hass)
    return next(e.entity_id for e in er.async_entries_for_config_entry(reg, entry.entry_id) if e.unique_id.endswith(f"_part_{OIL}"))


def _live(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    return live


async def _act(hass: HomeAssistant, action: str, data: dict[str, Any], **kwargs: Any) -> Any:
    result = await hass.services.async_call(DOMAIN, action, data, blocking=True, **kwargs)
    await hass.async_block_till_done()
    return result


async def _command(hass: HomeAssistant, handler: Any, **msg: Any) -> Any:
    conn = make_ws_connection()
    await call_ws_handler(handler, hass, conn, {"id": 1, "type": "x", **msg})
    await hass.async_block_till_done()
    return conn


def _sample(hass: HomeAssistant, action: str, entry: MockConfigEntry) -> dict[str, Any]:
    """A call of ``action`` that goes through on a fresh household."""
    task, part = _task_sensor(hass, entry), _part_sensor(hass, entry)
    return {
        "snooze_task": {"entity_id": task},
        "postpone_task": {"entity_id": task, "until": _day(3)},
        "pause_task": {"entity_id": task},
        "resume_task": {"entity_id": task},
        "pause_object": {"entry_id": entry.entry_id},
        "resume_object": {"entry_id": entry.entry_id},
        "update_object": {"entry_id": entry.entry_id, "model": "HRX 476"},
        "delete_object": {"entry_id": entry.entry_id},
        "part_order": {"entity_id": part, "quantity": 2},
        "part_order_cancel": {"entity_id": part},
        "set_vacation": {"enabled": True, "start": _day(5), "end": _day(9)},
        "list_objects": {},
        "list_parts": {},
    }[action]


# ─── every action is there, with its tier ────────────────────────────────


async def test_every_new_action_is_registered(hass: HomeAssistant) -> None:
    await _home(hass)
    registered = set(hass.services.async_services().get(DOMAIN, {}))
    assert set(TIERS) <= registered, sorted(set(TIERS) - registered)


@pytest.mark.parametrize("action", sorted(TIERS))
async def test_who_may_call_an_action(hass: HomeAssistant, action: str) -> None:
    """Admin, operator with and without the delegation, plain user, and an
    automation: each is held to the tier of the matching command."""
    admin = await hass.auth.async_create_user("Parent", group_ids=["system-admin"])
    operator = await hass.auth.async_create_user("Teen", group_ids=["system-users"])
    plain = await hass.auth.async_create_user("Guest", group_ids=["system-users"])
    (entry,) = await _home(hass, **{CONF_OPERATOR_WRITE_ENABLED: True, CONF_ADMIN_PANEL_USER_IDS: [operator.id]})
    tier = TIERS[action]

    async def refused(user_id: str | None) -> bool:
        """Whether the call is refused for who is calling. A refusal for
        another reason (nothing to resume) is not one."""
        try:
            kwargs: dict[str, Any] = {"context": Context(user_id=user_id)}
            if action.startswith("list_"):
                kwargs["return_response"] = True
            await _act(hass, action, _sample(hass, action, entry), **kwargs)
        except Unauthorized:
            return True
        except ServiceValidationError:
            return False
        return False

    # The ones who must be refused go first: nothing is changed by them.
    assert await refused(plain.id) is (tier != "read"), "a plain user"
    global_entry = next(e for e in hass.config_entries.async_entries(DOMAIN) if e.entry_id != entry.entry_id)
    options = dict(global_entry.options)
    hass.config_entries.async_update_entry(global_entry, options={**options, CONF_OPERATOR_WRITE_ENABLED: False})
    await hass.async_block_till_done()
    assert await refused(operator.id) is (tier != "read"), "an operator without the delegation"
    hass.config_entries.async_update_entry(global_entry, options=options)
    await hass.async_block_till_done()
    if tier == "admin":
        assert await refused(operator.id) is True, "an operator never reaches an admin action"
    else:
        assert await refused(operator.id) is False, "an operator with the delegation"
    if action != "delete_object":
        assert await refused(admin.id) is False, "an admin"
    if hass.config_entries.async_get_entry(entry.entry_id) is not None:
        assert await refused(None) is False, "an automation"


def test_every_action_with_a_command_has_its_tier() -> None:
    """The tiers above are the commands' tiers, read from the frozen list."""
    from .test_ws_permission_matrix import _EXPECTED_TIERS

    for action, command in COMMANDS.items():
        assert TIERS[action] == _EXPECTED_TIERS[command], action


# ─── an action and its command leave the same behind ─────────────────────


def _flat(value: Any, path: str = "") -> dict[str, Any]:
    if isinstance(value, dict) and value:
        out: dict[str, Any] = {}
        for key, inner in value.items():
            out.update(_flat(inner, f"{path}/{key}"))
        return out
    return {path: value}


def _changed(before: dict[str, Any], after: dict[str, Any]) -> dict[str, Any]:
    """What an action changed: every value that is not what it was."""
    old, new = _flat(before), _flat(after)
    return {path: new.get(path, "<gone>") for path in sorted(set(old) | set(new)) if old.get(path, "<gone>") != new.get(path, "<gone>")}


def _picture(hass: HomeAssistant, entry: MockConfigEntry) -> dict[str, Any]:
    """What an object holds."""
    live = hass.config_entries.async_get_entry(entry.entry_id)
    if live is None:
        return {"gone": True}
    obj = {k: v for k, v in (live.data.get(CONF_OBJECT) or {}).items() if k not in ("id", "name", "task_ids")}
    tasks = {
        task_id: {k: v for k, v in task.items() if k not in ("object_id", "id")}
        for task_id, task in (live.data.get(CONF_TASKS) or {}).items()
        if task_id in (TASK, OTHER)
    }
    store = getattr(getattr(live, "runtime_data", None), "store", None)
    order = store.get_part_order(OIL) if store is not None else None
    results = task_results_of(live)
    return {
        "object": obj,
        "tasks": tasks,
        "order": order,
        "status": {task_id: (str(r.status), r.next_due) for task_id, r in results.items() if task_id in (TASK, OTHER)},
    }


@pytest.mark.parametrize(
    ("action", "handler", "before"),
    [
        ("postpone_task", ws_postpone_task, None),
        ("pause_task", ws_pause_task, None),
        ("resume_task", ws_resume_task, "pause_task"),
        ("pause_object", ws_pause_object, None),
        ("resume_object", ws_resume_object, "pause_object"),
        ("update_object", ws_update_object, None),
        ("delete_object", ws_delete_object, None),
        ("part_order", ws_part_order, None),
        ("part_order_cancel", ws_part_order_cancel, "part_order"),
    ],
)
async def test_an_action_leaves_what_its_command_leaves(hass: HomeAssistant, action: str, handler: Any, before: str | None) -> None:
    with freeze_time(NOW):
        by_action, by_command = await _home(hass, "Mower", "Tiller")
        extras: dict[str, dict[str, Any]] = {
            "postpone_task": {"until": _day(12)},
            "pause_task": {"until": _day(30)},
            "pause_object": {"until": _day(30)},
            "update_object": {"manufacturer": "  Honda ", "notes": " keep dry\n", "installation_date": "2024-03-01", "documentation_url": None},
            "part_order": {"quantity": 2, "expected_date": _day(4), "note": " shop "},
        }
        for entry in (by_action, by_command):
            if before:
                await _act(hass, before, _sample(hass, before, entry))
        was_action, was_command = _picture(hass, by_action), _picture(hass, by_command)

        data = {**_sample(hass, action, by_action), **extras.get(action, {})}
        if action == "update_object":
            data.pop("model")
        await _act(hass, action, data)

        msg: dict[str, Any] = {"entry_id": by_command.entry_id, **extras.get(action, {})}
        if action.endswith("_task"):
            msg["task_id"] = TASK
        if action.startswith("part_"):
            msg["part_id"] = OIL
        conn = await _command(hass, handler, **msg)
        assert_ws_success(conn)

        left = _changed(was_action, _picture(hass, by_action))
        right = _changed(was_command, _picture(hass, by_command))
        assert left, "the action changed something"
        assert left == right


async def test_snoozing_by_action_and_by_command(hass: HomeAssistant) -> None:
    by_action, by_command = await _home(hass, "Mower", "Tiller")
    manager = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    with freeze_time(NOW):
        await _act(hass, "snooze_task", {"entity_id": [_task_sensor(hass, by_action), _task_sensor(hass, by_action, OTHER)]})
        result = assert_ws_success(await _command(hass, ws_snooze_task, entry_id=by_command.entry_id, task_id=TASK))
    ends = dict(manager._snoozed_until)
    of_action = {until for key, until in ends.items() if by_action.entry_id in key}
    of_command = {until for key, until in ends.items() if by_command.entry_id in key}
    assert of_action == of_command and len(of_action) == 1
    assert result["snoozed_until"] == next(iter(of_command)).isoformat() and result["hours"]
    assert sum(1 for key in ends if by_action.entry_id in key and OTHER in key) > 0, "every task of the list is snoozed"


async def test_the_vacation_by_action_and_by_command(hass: HomeAssistant) -> None:
    await _home(hass)
    global_entry = next(e for e in hass.config_entries.async_entries(DOMAIN) if CONF_OBJECT not in e.data)
    change = {"enabled": True, "start": _day(5), "end": _day(9), "buffer_days": 2}

    vacation = (CONF_VACATION_ENABLED, CONF_VACATION_START, CONF_VACATION_END, CONF_VACATION_BUFFER_DAYS)
    untouched = dict(global_entry.options)
    state = await _act(hass, "set_vacation", change, return_response=True)
    by_action = {key: global_entry.options.get(key) for key in vacation}
    hass.config_entries.async_update_entry(global_entry, options=untouched)
    await hass.async_block_till_done()
    assert global_entry.options.get(CONF_VACATION_ENABLED) is not True
    payload = assert_ws_success(await _command(hass, ws_vacation_update, **change))
    assert {key: global_entry.options.get(key) for key in vacation} == by_action
    assert by_action[CONF_VACATION_ENABLED] is True and by_action[CONF_VACATION_BUFFER_DAYS] == 2
    assert (by_action[CONF_VACATION_START], by_action[CONF_VACATION_END]) == (_day(5), _day(9))
    assert state == payload

    # Only what is given changes; None takes a day away; the end is not before the start.
    await _act(hass, "set_vacation", {"enabled": False})
    assert global_entry.options[CONF_VACATION_START] == _day(5) and global_entry.options[CONF_VACATION_ENABLED] is False
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "set_vacation", {"end": _day(1)})
    assert err.value.translation_key == "range_end_before_start"
    assert_ws_error(await _command(hass, ws_vacation_update, end=_day(1)), "invalid_range")
    assert global_entry.options[CONF_VACATION_END] == _day(9)
    await _act(hass, "set_vacation", {"start": None, "end": None})
    assert global_entry.options[CONF_VACATION_START] is None and global_entry.options[CONF_VACATION_END] is None
    with pytest.raises(vol.Invalid):
        await _act(hass, "set_vacation", {})
    with pytest.raises(vol.Invalid):
        await _act(hass, "set_vacation", {"buffer_days": 99})


# ─── what each action does, and what it refuses ──────────────────────────


async def test_pausing_and_resuming_a_task(hass: HomeAssistant) -> None:
    (entry,) = await _home(hass)
    sensor = _task_sensor(hass, entry)
    await _act(hass, "pause_task", {"entity_id": sensor, "until": _day(20)})
    task = _live(hass, entry).data[CONF_TASKS][TASK]
    assert task["paused_at"] and task["paused_until"] == _day(20)
    assert hass.states.get(sensor).state == "paused"
    assert "paused_at" not in _live(hass, entry).data[CONF_TASKS][OTHER]

    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "pause_task", {"entity_id": sensor})
    assert err.value.translation_key == "already_paused"
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "pause_task", {"entity_id": _task_sensor(hass, entry, OTHER), "until": _day(0)})
    assert err.value.translation_key == "until_in_past"

    await _act(hass, "resume_task", {"entity_id": sensor})
    task = _live(hass, entry).data[CONF_TASKS][TASK]
    assert "paused_at" not in task and "paused_until" not in task
    assert hass.states.get(sensor).state != "paused"
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "resume_task", {"entity_id": sensor})
    assert err.value.translation_key == "not_paused"


async def test_a_list_of_tasks_is_paused_one_by_one(hass: HomeAssistant) -> None:
    """Like completing a list: what can be done is done, and the error names the rest."""
    (entry,) = await _home(hass)
    one, two = _task_sensor(hass, entry), _task_sensor(hass, entry, OTHER)
    await _act(hass, "pause_task", {"entity_id": one})
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "pause_task", {"entity_id": [one, two]})
    assert err.value.translation_key == "bulk_partial"
    assert err.value.translation_placeholders["done"] == "1"
    assert _live(hass, entry).data[CONF_TASKS][OTHER]["paused_at"]


async def test_postponing_a_task(hass: HomeAssistant) -> None:
    (entry,) = await _home(hass)
    sensor = _task_sensor(hass, entry)
    await _act(hass, "postpone_task", {"entity_id": sensor, "until": _day(40)})
    assert task_results_of(_live(hass, entry))[TASK].next_due == _day(40)
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "postpone_task", {"entity_id": sensor, "until": _day(-1)})
    assert err.value.translation_key == "postpone_in_past"
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "postpone_task", {"entity_id": sensor, "until": _day(5000)})
    assert err.value.translation_key == "postpone_too_far"
    with pytest.raises(vol.Invalid):
        await _act(hass, "postpone_task", {"entity_id": sensor})
    assert task_results_of(_live(hass, entry))[TASK].next_due == _day(40)


async def test_pausing_and_resuming_an_object(hass: HomeAssistant) -> None:
    (entry,) = await _home(hass)
    sensor = _task_sensor(hass, entry)
    await _act(hass, "pause_object", {"entry_id": entry.entry_id, "until": _day(60)})
    obj = _live(hass, entry).data[CONF_OBJECT]
    assert obj["paused_at"] and obj["paused_until"] == _day(60)
    assert hass.states.get(sensor).state == "paused"
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "pause_object", {"entry_id": entry.entry_id})
    assert err.value.translation_key == "already_paused"

    await _act(hass, "resume_object", {"entry_id": entry.entry_id})
    obj = _live(hass, entry).data[CONF_OBJECT]
    assert obj.get("paused_at") is None
    # A fresh cycle from today, not weeks overdue.
    assert task_results_of(_live(hass, entry))[TASK].next_due == _day(30)
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "resume_object", {"entry_id": entry.entry_id})
    assert err.value.translation_key == "not_paused"

    for action in ("pause_object", "resume_object", "delete_object"):
        with pytest.raises(ServiceValidationError) as err:
            await _act(hass, action, {"entry_id": "nope"})
        assert err.value.translation_key == "object_not_found"
    global_entry = next(e for e in hass.config_entries.async_entries(DOMAIN) if CONF_OBJECT not in e.data)
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "delete_object", {"entry_id": global_entry.entry_id})
    assert err.value.translation_key == "object_not_found", "the settings entry is no object"
    assert hass.config_entries.async_get_entry(global_entry.entry_id) is not None


async def test_changing_an_object(hass: HomeAssistant) -> None:
    mower, tiller = await _home(hass, "Mower", "Tiller")
    await _act(
        hass,
        "update_object",
        {"entry_id": mower.entry_id, "manufacturer": " Honda ", "installation_date": "2024-03-01", "notes": "Keep dry", "documentation_url": "https://example.com/m"},
    )
    obj = _live(hass, mower).data[CONF_OBJECT]
    assert (obj["manufacturer"], obj["installation_date"], obj["notes"]) == ("Honda", "2024-03-01", "Keep dry")
    assert obj["documentation_url"] == "https://example.com/m" and obj["name"] == "Mower"

    await _act(hass, "update_object", {"entry_id": mower.entry_id, "notes": None})
    assert _live(hass, mower).data[CONF_OBJECT]["notes"] is None
    assert _live(hass, mower).data[CONF_OBJECT]["manufacturer"] == "Honda", "only what is given changes"

    for change, key in (
        ({"name": "Tiller"}, "object_name_taken"),
        ({"name": "   "}, "name_empty"),
        ({"documentation_url": "javascript:alert(1)"}, "unsafe_url"),
    ):
        with pytest.raises(ServiceValidationError) as err:
            await _act(hass, "update_object", {"entry_id": mower.entry_id, **change})
        assert err.value.translation_key == key
    assert _live(hass, mower).data[CONF_OBJECT]["name"] == "Mower"
    with pytest.raises(vol.Invalid):
        await _act(hass, "update_object", {"entry_id": mower.entry_id})
    with pytest.raises(vol.Invalid):
        await _act(hass, "update_object", {"entry_id": mower.entry_id, "parent_entry_id": tiller.entry_id})


async def test_a_rename_moves_the_sensors_along(hass: HomeAssistant) -> None:
    (entry,) = await _home(hass)
    sensor = _task_sensor(hass, entry)
    await _act(hass, "update_object", {"entry_id": entry.entry_id, "name": "Lawn mower"})
    assert _live(hass, entry).title == "Lawn mower"
    assert _task_sensor(hass, entry) == sensor, "the sensor keeps its entity id"
    reg = er.async_get(hass).async_get(sensor)
    assert reg is not None and "lawn_mower" in reg.unique_id


async def test_a_refused_change_writes_nothing(hass: HomeAssistant) -> None:
    """Every check comes before the first write. A to-do list refused after
    the rename had been carried into the entity registry left the sensors
    under the new name and the object under the old one."""
    (entry,) = await _home(hass)
    sensor = _task_sensor(hass, entry)
    before = er.async_get(hass).async_get(sensor).unique_id
    own_list = next((e.entity_id for e in er.async_get(hass).entities.values() if e.platform == DOMAIN and e.domain == "todo"), None)
    if own_list is None:
        pytest.skip("no to-do list of our own in this setup")
    conn = await _command(hass, ws_update_object, entry_id=entry.entry_id, name="Lawn mower", mirror_todo_entities=[own_list])
    assert_ws_error(conn, "invalid_mirror_todo")
    assert _live(hass, entry).data[CONF_OBJECT]["name"] == "Mower"
    assert er.async_get(hass).async_get(sensor).unique_id == before


async def test_deleting_an_object(hass: HomeAssistant) -> None:
    mower, tiller = await _home(hass, "Mower", "Tiller")
    sensor = _task_sensor(hass, mower)
    await _act(hass, "delete_object", {"entry_id": mower.entry_id})
    assert hass.config_entries.async_get_entry(mower.entry_id) is None
    assert er.async_get(hass).async_get(sensor) is None
    assert hass.config_entries.async_get_entry(tiller.entry_id) is not None


async def test_ordering_a_part_and_taking_the_order_back(hass: HomeAssistant) -> None:
    (entry,) = await _home(hass)
    part = _part_sensor(hass, entry)
    answer = await _act(hass, "part_order", {"entity_id": part, "quantity": 3, "expected_date": _day(6), "note": " shop "}, return_response=True)
    order = _live(hass, entry).runtime_data.store.get_part_order(OIL)
    assert order["quantity"] == 3 and order["expected"] == _day(6) and order["note"] == "shop"
    assert answer["parts"][0]["entity_id"] == part and answer["parts"][0]["on_order"] == order

    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "part_order", {"entity_id": part, "expected_date": _day(5000)})
    assert err.value.translation_key == "postpone_too_far"
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "part_order", {"entity_id": _task_sensor(hass, entry)})
    assert err.value.translation_key == "no_part_for_entity"
    with pytest.raises(vol.Invalid):
        await _act(hass, "part_order", {"entity_id": part, "quantity": 0})

    await _act(hass, "part_order_cancel", {"entity_id": part})
    assert _live(hass, entry).runtime_data.store.get_part_order(OIL) is None
    with pytest.raises(ServiceValidationError) as err:
        await _act(hass, "part_order_cancel", {"entity_id": part})
    assert err.value.translation_key == "invalid_input" and "no open order" in err.value.translation_placeholders["error"]


async def test_listing_objects(hass: HomeAssistant) -> None:
    mower, tiller = await _home(hass, "Mower", "Tiller")
    await _act(hass, "pause_object", {"entry_id": tiller.entry_id, "until": _day(9)})
    answer = await _act(hass, "list_objects", {}, return_response=True)
    assert answer["count"] == 2
    rows = {row["name"]: row for row in answer["objects"]}
    assert rows["Mower"]["entry_id"] == mower.entry_id and rows["Mower"]["task_count"] == 2
    assert rows["Mower"]["paused"] is False and rows["Mower"]["archived"] is False and rows["Mower"]["loaded"] is True
    assert rows["Tiller"]["paused"] is True and rows["Tiller"]["paused_until"] == _day(9)
    assert {"due_soon", "overdue", "triggered"} <= set(rows["Mower"])
    # The row feeds the object actions.
    await _act(hass, "resume_object", {"entry_id": rows["Tiller"]["entry_id"]})
    json.dumps(answer)


async def test_listing_parts(hass: HomeAssistant) -> None:
    mower, tiller = await _home(hass, "Mower", "Tiller")
    tiller.runtime_data.store.set_part_stock(OIL, 1)
    await _act(hass, "part_order", {"entity_id": _part_sensor(hass, tiller), "quantity": 2})
    answer = await _act(hass, "list_parts", {}, return_response=True)
    assert answer["count"] == 2
    rows = {row["object_name"]: row for row in answer["parts"]}
    assert rows["Mower"]["entity_id"] == _part_sensor(hass, mower)
    assert (rows["Mower"]["stock"], rows["Mower"]["low"], rows["Mower"]["on_order"]) == (5, False, None)
    assert rows["Tiller"]["low"] is True and rows["Tiller"]["on_order"]["quantity"] == 2
    assert rows["Tiller"]["unit"] == "l" and rows["Tiller"]["reorder_threshold"] == 2

    low = await _act(hass, "list_parts", {"low_only": True}, return_response=True)
    assert [row["object_name"] for row in low["parts"]] == ["Tiller"]
    one = await _act(hass, "list_parts", {"entry_id": mower.entry_id}, return_response=True)
    assert [row["object_name"] for row in one["parts"]] == ["Mower"]
    json.dumps(answer)


# ─── every action is described ───────────────────────────────────────────


def _schema_fields(schema: Any) -> set[str]:
    while isinstance(schema, vol.All):
        schema = schema.validators[0]
    return {str(key) for key in schema.schema}


async def test_every_action_is_described_in_every_language(hass: HomeAssistant) -> None:
    await _home(hass)
    described = yaml.safe_load((COMPONENT / "services.yaml").read_text(encoding="utf-8"))
    icons = json.loads((COMPONENT / "icons.json").read_text(encoding="utf-8"))["services"]
    files = [COMPONENT / "strings.json", *sorted((COMPONENT / "translations").glob("*.json"))]
    texts = {path.stem: json.loads(path.read_text(encoding="utf-8"))["services"] for path in files}
    english = texts["strings"]

    for action, service in hass.services.async_services()[DOMAIN].items():
        fields = _schema_fields(service.schema)
        assert action in described, f"{action}: not in services.yaml"
        assert set(described[action].get("fields") or {}) == fields, f"{action}: services.yaml lists other fields than the schema takes"
        assert action in icons, f"{action}: no icon"
        for lang, services in texts.items():
            assert action in services, f"{action}: not in {lang}"
            assert set(services[action].get("fields") or {}) == fields, f"{action}: {lang} describes other fields"
            assert services[action]["name"].strip() and services[action]["description"].strip()
        assert described[action]["name"] == english[action]["name"], action
        if action in TIERS:
            assert described[action]["description"] == english[action]["description"], action
            for field in fields:
                assert described[action]["fields"][field]["name"] == english[action]["fields"][field]["name"], (action, field)
                assert described[action]["fields"][field]["description"] == english[action]["fields"][field]["description"], (action, field)


def test_the_new_texts_are_translated() -> None:
    """A copy of the English text in a translation is a text nobody translated."""
    english = json.loads((COMPONENT / "strings.json").read_text(encoding="utf-8"))["services"]
    for path in sorted((COMPONENT / "translations").glob("*.json")):
        if path.stem == "en":
            continue
        services = json.loads(path.read_text(encoding="utf-8"))["services"]
        same = [action for action in TIERS if services[action]["description"] == english[action]["description"]]
        assert not same, f"{path.stem}: untranslated {same}"


# ─── the handlers stay thin ──────────────────────────────────────────────


def test_an_action_and_its_command_call_the_same_function() -> None:
    """Read from the source: the handler of an action names the function the
    command's handler names. A rule written into one of the two is a rule
    the other does not have."""
    shared = {
        "snooze_task": ("_handle_snooze_task", "websocket/tasks_actions.py", "ws_snooze_task", "snooze_task"),
        "postpone_task": ("_handle_postpone_task", "websocket/tasks_actions.py", "ws_postpone_task", "async_postpone_task"),
        "pause_task": ("_handle_pause_task", "websocket/tasks_lifecycle.py", "ws_pause_task", "async_pause_task"),
        "resume_task": ("_handle_resume_task", "websocket/tasks_lifecycle.py", "ws_resume_task", "async_resume_task"),
        "pause_object": ("_handle_pause_object", "websocket/objects.py", "ws_pause_object", "async_pause_object"),
        "resume_object": ("_handle_resume_object", "websocket/objects.py", "ws_resume_object", "async_resume_object"),
        "update_object": ("_handle_update_object", "websocket/objects.py", "ws_update_object", "async_update_object"),
        "delete_object": ("_handle_delete_object", "websocket/objects.py", "ws_delete_object", "async_delete_object"),
        "part_order": ("_handle_part_order", "websocket/parts.py", "ws_part_order", "async_part_order"),
        "part_order_cancel": ("_handle_part_order_cancel", "websocket/parts.py", "ws_part_order_cancel", "async_part_order_cancel"),
        "set_vacation": ("_handle_set_vacation", "websocket/vacation.py", "ws_vacation_update", "update_vacation"),
    }
    assert set(shared) == set(COMMANDS)

    def called(path: Path, function: str) -> set[str]:
        tree = ast.parse(path.read_text(encoding="utf-8"))
        node = next(n for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name == function)
        names: set[str] = set()
        for call in ast.walk(node):
            if isinstance(call, ast.Call):
                names.add(call.func.attr if isinstance(call.func, ast.Attribute) else getattr(call.func, "id", ""))
        return names

    for action, (handler, module, command, function) in shared.items():
        assert function in called(COMPONENT / "services.py", handler), f"{action}: the action does not call {function}"
        assert function in called(COMPONENT / module, command), f"{action}: the command does not call {function}"


def test_the_new_handlers_write_nothing_themselves() -> None:
    """No entry update, no store write, no reload in a handler of the new
    actions: that is the called function's."""
    tree = ast.parse(Path(services_module.__file__).read_text(encoding="utf-8"))
    handlers = {f"_handle_{action}" for action in TIERS}
    found = {n.name for n in ast.walk(tree) if isinstance(n, ast.AsyncFunctionDef) and n.name in handlers}
    assert found == handlers
    writes = {"async_update_entry", "async_reload", "async_schedule_reload", "async_remove", "async_save", "write_task", "set_part_order"}
    for node in ast.walk(tree):
        if isinstance(node, ast.AsyncFunctionDef) and node.name in handlers:
            for call in ast.walk(node):
                if isinstance(call, ast.Call) and isinstance(call.func, ast.Attribute):
                    assert call.func.attr not in writes, f"{node.name} calls {call.func.attr} itself"
