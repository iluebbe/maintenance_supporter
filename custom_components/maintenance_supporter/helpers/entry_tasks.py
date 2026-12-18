"""Single write chokepoint for task dicts in ConfigEntry.data.

The ``dict(entry.data)`` → ``dict(tasks)`` → mutate → ``async_update_entry``
dance was open-coded at ~12 sites, and only the options-flow copies ran
``normalize_task_storage`` — so a task edited via one surface converged on the
canonical nested ``schedule`` shape while the same edit via another kept the
legacy flat fields. Every entry-data task write goes through here now.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from ..const import CONF_OBJECT, CONF_TASKS, MAX_TASKS_PER_OBJECT
from ..models.shapes import HistoryEntry
from .aggregate import get_store
from .parts import POOL_IN_USE_FIELD
from .schedule import normalize_task_storage

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant


class ArchivedObjectError(ValueError):
    """The object is archived: it gets no new tasks."""


def write_tasks(hass: HomeAssistant, entry: ConfigEntry, tasks: Mapping[str, Mapping[str, Any]]) -> None:
    """Write task dicts into ``entry.data``, normalized, in one update."""
    new_data = dict(entry.data)
    new_tasks = dict(new_data.get(CONF_TASKS, {}))
    for task_id, task_data in tasks.items():
        new_tasks[task_id] = normalize_task_storage(task_data)
    new_data[CONF_TASKS] = new_tasks
    hass.config_entries.async_update_entry(entry, data=new_data)


#: What an object's data may hold in all, the archived ones included.
MAX_STORED_TASKS_PER_OBJECT = MAX_TASKS_PER_OBJECT * 5


def task_room(tasks: Mapping[str, Any] | None) -> int:
    """How many more tasks an object takes: MAX_TASKS_PER_OBJECT counts the
    ones that are not archived. Every buy reminder stays as a done task
    once it is completed and is archived later; counted, a pool of five
    chemicals bought monthly filled the object in about three years, and
    from then on a low part got no reminder and Bought was refused (bug
    audit 2026-11-08, P8-4). The archive has its own, wider bound."""
    stored = tasks or {}
    live = sum(1 for task in stored.values() if not (isinstance(task, Mapping) and task.get("archived_at") is not None))
    return max(0, min(MAX_TASKS_PER_OBJECT - live, MAX_STORED_TASKS_PER_OBJECT - len(stored)))


def write_task(hass: HomeAssistant, entry: ConfigEntry, task_id: str, task_data: Mapping[str, Any]) -> None:
    """Write ONE task dict into ``entry.data``, normalized."""
    write_tasks(hass, entry, {task_id: task_data})


def insert_new_task(
    hass: HomeAssistant,
    entry: ConfigEntry,
    task_data: dict[str, Any],
    *,
    last_performed: str | None = None,
    history: list[HistoryEntry] | None = None,
) -> Any:
    """Insert a freshly-built task into an object entry — the ONE create rule
    for the ``task/create`` WS command, the ``add_task`` service and the
    options flow (DRY review 2026-09-12; the flow had its own copy).

    Synchronous on purpose: the options flow calls it from a sync callback.
    Normalises the record to the nested ``schedule`` shape, enforces the
    per-object cap (``ValueError``), appends the id to the object's
    ``task_ids``, writes ConfigEntry.data and initialises the Store's dynamic
    state (or, on a legacy entry without a Store, the inline fields). Returns
    the Store (or ``None``) so the caller decides how to save — the WS path
    awaits ``async_save`` and reloads, the flow delay-saves and reloads on its
    done step.
    """
    # An archived object is hidden and gets no new tasks: task/create and
    # task/duplicate refused it, but the add_task service, the options flow
    # and the adoption of discovered duties wrote into it — tasks nobody
    # sees that still notify (DRY audit 2026-10-12, BI5-A4). Except the buy
    # reminder of a pool live objects still draw on (#111): the one task the
    # buy-task reconcile keeps on a retired owner, and a purchase books on
    # (DRY audit 2026-10-30, BI6-A3).
    if (entry.data.get(CONF_OBJECT) or {}).get("archived_at") and task_data.get(POOL_IN_USE_FIELD) is not True:
        raise ArchivedObjectError("An archived object cannot get new tasks")
    task_data = normalize_task_storage(task_data)
    task_id = task_data["id"]
    existing_tasks = entry.data.get(CONF_TASKS, {})
    if task_id not in existing_tasks and task_room(existing_tasks) <= 0:
        raise ValueError(f"This object already has the maximum of {MAX_TASKS_PER_OBJECT} tasks")
    new_data = dict(entry.data)
    new_tasks = dict(new_data.get(CONF_TASKS, {}))
    new_tasks[task_id] = task_data
    new_data[CONF_TASKS] = new_tasks

    obj = dict(new_data.get(CONF_OBJECT, {}))
    task_ids = list(obj.get("task_ids", []))
    if task_id not in task_ids:
        task_ids.append(task_id)
    obj["task_ids"] = task_ids
    new_data[CONF_OBJECT] = obj

    store = get_store(hass, entry.entry_id)
    if store is None:
        # Legacy: dynamic fields live in ConfigEntry.data
        task_data["last_performed"] = last_performed
        task_data["history"] = history or []
        new_tasks[task_id] = task_data
    hass.config_entries.async_update_entry(entry, data=new_data)
    if store is not None:
        store.init_task(task_id, last_performed=last_performed)
        if history:
            store.set_history(task_id, history)
        # #325: a rule made on a sensor that reads its To-state starts due.
        # Imported here: the helper reads the trigger package, which loads
        # the entities and with them the coordinator that imports this module.
        from .state_rule_start import seed_state_rule_start

        seed_state_rule_start(hass, store, task_id, task_data.get("trigger_config"))
    return store

