"""Task persistence: create, persist, update, move and delete a task with
its side-state, and write its adaptive configuration. Shared by the WS task
commands, the services, the options flow, the retention sweep, the spare
parts and the battery fleet."""

from __future__ import annotations

import logging
from collections.abc import Mapping
from copy import deepcopy
from typing import TYPE_CHECKING, Any
from uuid import uuid4

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from ..const import (
    BATTERY_FLEET_TASK_FLAG,
    CONF_GROUPS,
    CONF_OBJECT,
    CONF_TASKS,
    CONF_VACATION_EXEMPT_TASK_IDS,
    DOCUMENT_STORE_KEY,
    DOMAIN,
    FLAT_SCHEDULE_TYPES,
    MAX_TASKS_PER_OBJECT,
    NOTIFICATION_MANAGER_KEY,
)
from ..models.shapes import AdaptiveConfig, HistoryEntry
from .aggregate import async_commit_store, async_store_even_unloaded, get_runtime_data, get_store, is_object_entry
from .completion_photos import history_photo_ids
from .dates import parse_iso_date
from .entry_tasks import insert_new_task, task_room, write_task
from .global_options import (
    cleanup_group_refs,
    get_default_warning_days,
    get_global_entry,
    get_global_options,
    merge_global_options,
)
from .issues import async_purge_task_issues
from .parts import PART_REF_FIELD, map_part_links, map_used_parts
from .result_check import detach, scrub_references
from .sanitize import cap_task_fields, normalize_people, sanitize_assignee_pool
from .schedule import (
    KIND_INTERVAL,
    KIND_MANUAL,
    KIND_ONE_TIME,
    Schedule,
    flat_recurrence_refusal,
    implied_schedule_type,
    nested_schedule_refusal,
)
from .task_apply import async_apply_task_edits, note_task_edit
from .task_trace import forget_task as forget_task_trace
from .todo_mirror import TODO_MIRROR_KEY

if TYPE_CHECKING:
    from ..storage import MaintenanceStore

_LOGGER = logging.getLogger(__name__)

_TIME_BASED = "time_based"
# The flat service schedule_type → the Schedule kind it means.
_FLAT_TO_KIND = {_TIME_BASED: KIND_INTERVAL, KIND_ONE_TIME: KIND_ONE_TIME, KIND_MANUAL: KIND_MANUAL}

# ---------------------------------------------------------------------------
# Task CRUD
# ---------------------------------------------------------------------------


def _checked_due_date(value: Any) -> str:
    """The canonical ISO form of a service-supplied ``due_date``.

    The service schemas only require a string, so "next tuesday" was stored
    as a one-time task's due date — the task then never came due (bug audit
    2026-09-26). Raises ValueError, which the services report as invalid
    input.
    """
    parsed = parse_iso_date(value) if isinstance(value, str) else None
    if parsed is None:
        raise ValueError(f"due_date must be a valid date (YYYY-MM-DD), got {value!r}")
    return parsed.isoformat()


def _check_schedule_request(
    schedule_type: str | None,
    *,
    interval_days: Any,
    due_date: Any,
    schedule: dict[str, Any] | None,
    stored_kind: str | None = None,
    stored_due: Any = None,
) -> None:
    """Refuse a recurrence request that contradicts itself.

    The storage model resolves a contradiction by picking one side, so the
    services used to report success for a task that was quietly something
    else (bug audit 2026-09-29): ``time_based`` without an interval made a
    manual task (a weekday or one-time task lost its schedule), ``manual``
    with ``interval_days`` an interval task, ``one_time`` with an interval
    ``schedule`` a one-time task without a date. ``stored_kind`` is the
    task's current kind on an edit — an interval task switched to
    ``time_based`` keeps its interval. Raises ValueError (the services report
    it as invalid input). Without a nested schedule the flat rules of the WS
    commands (``flat_recurrence_refusal``); a nested one must name the kind
    the type says (the panel's WS writes let it win instead).
    """
    if schedule_type is None:
        return
    if schedule:
        parsed = Schedule.from_dict(schedule)
        kind = parsed.kind
        if parsed.is_calendar_kind:
            if schedule_type != _TIME_BASED:
                raise ValueError(f"schedule_type {schedule_type!r} contradicts the {kind!r} schedule (use time_based)")
        elif _FLAT_TO_KIND.get(schedule_type) != kind:
            raise ValueError(f"schedule_type {schedule_type!r} contradicts the schedule's kind {kind!r}")
        if schedule_type == KIND_ONE_TIME and not due_date and not parsed.due_date:
            raise ValueError("A one-time task needs a due_date")
        # An empty pattern (no weekday, no day) never comes due (F9-3).
        if parsed.is_calendar_kind and (refusal := nested_schedule_refusal(parsed)):
            raise ValueError(refusal)
        return
    refusal = flat_recurrence_refusal(schedule_type, interval_days=interval_days, due_date=due_date, stored_kind=stored_kind, stored_due=stored_due)
    if refusal:
        raise ValueError(refusal)


async def async_persist_task(
    hass: HomeAssistant,
    entry: ConfigEntry,
    task_data: dict[str, Any],
    *,
    last_performed: str | None = None,
    history: list[HistoryEntry] | None = None,
) -> None:
    """Persist a freshly-built task into an object entry and reload it.

    Shared by the ``task/create`` WS command and the ``add_task`` service
    (DRY): updates ConfigEntry.data + the object's task_ids, initializes the
    Store dynamic state, and reloads the entry so the task's entities
    (sensor / binary_sensor / buttons) are created.
    """
    # The insert itself (normalise, per-object cap → ValueError, task_ids,
    # ConfigEntry.data, Store init) is the sync core shared with the options
    # flow; this path saves right away and reloads so the task's entities
    # (sensor / binary_sensor / buttons) are created.
    store = insert_new_task(hass, entry, task_data, last_performed=last_performed, history=history)
    if store is not None:
        await store.async_save()
    await hass.config_entries.async_reload(entry.entry_id)


async def async_create_task_simple(
    hass: HomeAssistant,
    *,
    entry_id: str,
    name: str,
    task_type: str = "custom",
    schedule_type: str | None = None,
    interval_days: int | None = None,
    interval_unit: str = "days",
    due_date: str | None = None,
    warning_days: int | None = None,
    enabled: bool = True,
    notes: str | None = None,
    schedule: dict[str, Any] | None = None,
    people: Mapping[str, Any] | None = None,
) -> str:
    """Create a task with the common fields and persist it; return task_id.

    The service-facing creation path — a focused subset of ws_create_task's
    field set — sharing :func:`async_persist_task` with the WS handler (DRY).
    For the full field set (triggers, checklists, completion actions, …) use
    the panel / card dialogs or the ``task/create`` WS command.

    Raises ValueError if the entry_id is not a maintenance object, the name
    is empty, the due date is not a date or the recurrence contradicts itself
    (:func:`_check_schedule_request`). Without ``schedule_type`` the kind the
    other fields describe is created — a bare name stays a manual task.

    ``warning_days`` defaults to the integration-wide setting like every
    other create path — it was the bare constant 7 here (bug audit
    2026-09-26).

    Like the config-flow save handlers (see ``helpers/sanitize``), this runs
    :func:`cap_task_fields` before persisting: the ``add_task`` *service*
    schema is the boundary for service callers, but this function is also
    reachable directly from Python, so the caps can't live only in the schema.

    ``people`` sets who the task is for, as :func:`_apply_people` reads it.
    """
    entry = hass.config_entries.async_get_entry(entry_id)
    # is_object_entry() rejects None as well; the explicit test narrows the type.
    if entry is None or not is_object_entry(entry):
        raise ValueError(f"No maintenance object found for entry_id {entry_id!r}")
    name = (name or "").strip()
    if not name:
        raise ValueError("Name must not be empty")
    if schedule_type is None:
        schedule_type = implied_schedule_type(interval_days=interval_days, due_date=due_date, schedule=schedule)
    _check_schedule_request(schedule_type, interval_days=interval_days, due_date=due_date, schedule=schedule)
    task_id = uuid4().hex
    task_data: dict[str, Any] = {
        "id": task_id,
        "object_id": entry.data.get(CONF_OBJECT, {}).get("id", ""),
        "name": name,
        "type": task_type,
        "enabled": enabled,
        "schedule_type": schedule_type,
        "warning_days": warning_days if warning_days is not None else get_default_warning_days(hass),
        "created_at": dt_util.now().date().isoformat(),
    }
    if schedule:
        # Calendar kinds: persist the nested schedule (normalize treats it as
        # authoritative over the flat fields) — canonicalised like the WS
        # create path does; it was stored raw (bug audit 2026-09-26).
        task_data["schedule"] = Schedule.from_dict(schedule).to_dict()
    if interval_days is not None:
        task_data["interval_days"] = interval_days
    if interval_unit and interval_unit != "days":
        task_data["interval_unit"] = interval_unit
    if due_date:
        task_data["due_date"] = _checked_due_date(due_date)
    if notes:
        task_data["notes"] = notes
    if people:
        _apply_people(task_data, people)
    # Same sanitising as the config-flow create path, applied BEFORE the
    # storage normalisation inside async_persist_task so a capped
    # interval_days/warning_days is what the schedule model sees.
    cap_task_fields(task_data)
    await async_persist_task(hass, entry, task_data)
    return task_id


def _apply_people(task: dict[str, Any], people: Mapping[str, Any]) -> None:
    """Who a task is for, as the ``add_task`` / ``update_task`` actions set
    it (#128 the responsible person, #232 *Shared with* and its rotation).

    Each of ``responsible_user_id``, ``assignee_pool`` and
    ``rotation_strategy`` is left alone when None, cleared when empty (a
    user id is never empty) and set otherwise; :func:`normalize_people` then
    leaves the stored shape. A rotation the call asks for needs two people
    to rotate between and is refused without them; a ``shared_with`` emptied
    under a rotation clears the rotation too, as the action's text promises
    (the refusal hit that as well, DRY audit 2026-10-30, BI6-A4).
    """
    ruid = people.get("responsible_user_id")
    if ruid is not None:
        if ruid:
            task["responsible_user_id"] = ruid
        else:
            task.pop("responsible_user_id", None)
    pool = people.get("assignee_pool")
    if pool is not None:
        if cleaned := sanitize_assignee_pool(pool):
            task["assignee_pool"] = cleaned
        else:
            task.pop("assignee_pool", None)
    rotation = people.get("rotation_strategy")
    if rotation is not None:
        if rotation:
            task["rotation_strategy"] = rotation
        else:
            task.pop("rotation_strategy", None)
    if pool is None and rotation is None:
        return
    if rotation and len(sanitize_assignee_pool(task.get("assignee_pool"))) < 2:
        raise ValueError("A rotation needs at least two people under shared_with")
    normalize_people(task)


_UPDATABLE_FLAT_FIELDS = (
    "name",
    "type",
    "interval_days",
    "interval_unit",
    "due_date",
    "warning_days",
    "enabled",
    "notes",
    "priority",
    "labels",
)


async def async_update_task_simple(
    hass: HomeAssistant,
    *,
    entry_id: str,
    task_id: str,
    updates: dict[str, Any],
) -> None:
    """Patch the common task fields and persist; the service-facing edit path.

    Mirror of :func:`async_create_task_simple` for edits — a focused subset of
    the ``task/update`` WS field set for automations/scripts/voice. Present
    keys in *updates* overwrite; absent keys are untouched. Recurrence changes
    (flat fields or a nested ``schedule``) go through
    :func:`normalize_task_storage`, so partial edits keep the unit/anchor
    semantics of the storage model (issue #58 class).

    Runs :func:`cap_task_fields` over the MERGED task before persisting —
    mirroring the options-flow edit path — so a direct Python caller can't
    write past the caps the ``update_task`` service schema enforces.

    Raises ValueError for an unknown entry/task or an empty name.
    """
    entry = hass.config_entries.async_get_entry(entry_id)
    # is_object_entry() rejects None as well; the explicit test narrows the type.
    if entry is None or not is_object_entry(entry):
        raise ValueError(f"No maintenance object found for entry_id {entry_id!r}")

    new_data = dict(entry.data)
    new_tasks = dict(new_data.get(CONF_TASKS, {}))
    if task_id not in new_tasks:
        raise ValueError(f"No task {task_id!r} in {entry.title!r}")

    task = dict(new_tasks[task_id])
    stored = Schedule.parse(new_tasks[task_id])
    _check_schedule_request(
        updates.get("schedule_type"),
        interval_days=updates.get("interval_days"),
        due_date=updates.get("due_date"),
        schedule=updates.get("schedule"),
        stored_kind=stored.kind,
        stored_due=stored.due_date,
    )
    if updates.get("due_date") is not None:
        updates = {**updates, "due_date": _checked_due_date(updates["due_date"])}
    for key in _UPDATABLE_FLAT_FIELDS:
        if key in updates and updates[key] is not None:
            task[key] = updates[key]
    _apply_people(task, updates)
    if isinstance(task.get("name"), str):
        task["name"] = task["name"].strip()
        if not task["name"]:
            raise ValueError("Name must not be empty")
    if updates.get("schedule_type") is not None:
        task["schedule_type"] = updates["schedule_type"]
    if updates.get("schedule"):
        task["schedule"] = Schedule.from_dict(updates["schedule"]).to_dict()
    elif isinstance(task.get("schedule"), dict) and Schedule.from_dict(task["schedule"]).is_calendar_kind and (
        any(updates.get(key) is not None for key in ("interval_days", "interval_unit", "due_date"))
        or updates.get("schedule_type") in FLAT_SCHEDULE_TYPES
    ):
        # A flat recurrence edit on a calendar-kind task: normalize keeps a
        # calendar schedule authoritative and DROPS the flat keys, so the
        # interval the caller set silently vanished. Same rule as the WS
        # task/update — the flat fields rebuild the schedule (bug audit
        # 2026-09-26).
        task.pop("schedule", None)
    new_kind = updates.get("schedule_type")
    if (
        new_kind in (KIND_MANUAL, KIND_ONE_TIME)
        and not updates.get("schedule")
        and (new_kind != stored.kind or new_kind == KIND_MANUAL)
    ):
        # A switch to manual / one-time: the stored interval rode along into
        # the flat overlay and rebuilt an interval, so the switch silently did
        # nothing (audit 2026-09-29). The old recurrence goes; a one-time task
        # needs its date.
        if new_kind == KIND_ONE_TIME and not task.get("due_date"):
            raise ValueError("A one-time task needs a due_date")
        task.pop("schedule", None)
        for key in ("interval_days", "interval_unit", "interval_anchor"):
            task.pop(key, None)

    # The service cannot change the completion action, so the stored one keeps
    # the user it runs as — dropping ``configured_by`` here made an operator's
    # action run with system rights after any service edit (bug audit
    # 2026-09-27).
    cap_task_fields(task, keep_action_owner=True)
    write_task(hass, entry, task_id, task)
    # A new interval or note is a refresh; a name or enabled reloads the
    # object (helpers/task_apply).
    await async_apply_task_edits(hass, entry, {task_id: note_task_edit(hass, entry.entry_id, task_id, new_tasks[task_id], task)})


class TaskMoveRefused(ValueError):
    """``task/move`` refused up front — carries the WS error code.

    Raised BEFORE the delete leg so nothing has changed when the caller sees
    it (bug audit 2026-09-12): a task that is not movable, or an entry whose
    Store is not loaded (the move would silently drop history / readings /
    trigger state).
    """

    def __init__(self, code: str, message: str, translation_key: str) -> None:
        super().__init__(message)
        self.code = code
        self.translation_key = translation_key


async def async_move_task(
    hass: HomeAssistant,
    source: ConfigEntry,
    target: ConfigEntry,
    task_id: str,
) -> None:
    """Move a task — config AND dynamic state — from one object entry to another.

    What travels: the task's config (schedule, trigger, checklist, parts links,
    slug, NFC tag …) and its Store state (history, last_performed, planned
    due, adaptive config, phase cursor, checklist progress, trigger runtime
    incl. counter baselines). Group memberships, the vacation exemption and
    the document links follow the task; completion photos that belong to
    nothing but this task are re-homed to the target object (they would
    otherwise die with the source object — bug audit 2026-09-12). What does
    not travel: the reference number (``ref_no`` and the history entries'
    numbers — the target object numbers it afresh on its next refresh). Part
    links — task-level AND per phase — keep an explicit ``entry_id`` so a
    link to one of the source object's parts still resolves as a
    foreign-pool link.

    Both entries are reloaded by the caller: the source drops the task's
    entities, the target creates them under its own object slug.
    Raises :class:`TaskMoveRefused` (with a WS error code) for a task that
    must stay with its object / an entry whose Store is not loaded, and a
    plain ValueError when the target is full.
    """
    task_data = deepcopy(dict(source.data[CONF_TASKS][task_id]))
    # A buy task follows its spare part and the fleet task IS the battery
    # fleet — neither can live on another object (bug audit 2026-09-12).
    if task_data.get(PART_REF_FIELD):
        raise TaskMoveRefused("task_not_movable", "A spare-part buy task stays with its part", "move_part_task")
    if task_data.get(BATTERY_FLEET_TASK_FLAG):
        raise TaskMoveRefused("task_not_movable", "The battery fleet task cannot be moved", "move_fleet_task")

    # Both Stores must be loaded (entry disabled / setup-retry / mid-reload
    # = no runtime_data): the config would move while history, readings and
    # trigger state silently vanished (bug audit 2026-09-12).
    src_store = get_store(hass, source.entry_id)
    tgt_store = get_store(hass, target.entry_id)
    if src_store is None or tgt_store is None:
        raise TaskMoveRefused("object_not_loaded", "Both objects must be loaded to move a task", "move_objects_not_loaded")

    task_data.pop("ref_no", None)
    # The task now belongs to the target object — like the duplicate /
    # replace paths re-stamp it (bug audit 2026-09-12).
    task_data["object_id"] = (target.data.get(CONF_OBJECT) or {}).get("id", "")
    # A template task is a guest on its new object (D10-7).
    from .task_origin import mark_moved

    mark_moved(task_data, source.entry_id, target.entry_id)
    # D#321: the tasks its rule names stay behind, and the one it waited for.
    detach(task_data)
    # Its own object's parts are now a foreign pool: every link, the task's
    # and each phase's, names the source explicitly (map_part_links, the walker
    # of every other link rewrite — this one walked the phases by hand).
    task_data, _ = map_part_links(task_data, lambda link: {**link, "entry_id": link.get("entry_id") or source.entry_id})

    def _strip_refs(state: dict[str, Any]) -> dict[str, Any]:
        state.pop("next_history_ref", None)
        for entry in state.get("history") or []:
            if isinstance(entry, dict):
                entry.pop("ref_no", None)
        return state

    state = _strip_refs(deepcopy(src_store.get_task_state(task_id)))

    # Group memberships: snapshot, let the delete sweep them, re-add under the target.
    member_groups: list[str] = []
    global_entry = get_global_entry(hass)
    for gid, group in (get_global_options(hass).get(CONF_GROUPS) or {}).items():
        if any(isinstance(r, dict) and r.get("task_id") == task_id for r in group.get("task_refs", [])):
            member_groups.append(gid)

    # Vacation exemption + document links: the delete leg strips both
    # (task-id keyed, otherwise never pruned) — snapshot, restore after.
    exempt = get_global_options(hass).get(CONF_VACATION_EXEMPT_TASK_IDS) or []
    vacation_exempt = isinstance(exempt, list) and task_id in exempt
    doc_store = hass.data.get(DOMAIN, {}).get(DOCUMENT_STORE_KEY)
    doc_links = doc_store.task_links(task_id) if doc_store is not None else {}
    # Photos linked to this task alone are re-homed with it — a doc shared
    # with the object's other tasks stays where it is (link kept). Which of
    # them the history uses is decided on the FINAL state below.
    sole_task_docs = {did for did in doc_links if (doc_store.get(did) or {}).get("task_ids") == [task_id]}

    existing = target.data.get(CONF_TASKS, {})
    if task_room(existing) <= 0:
        raise ValueError(f"The target object already has the maximum of {MAX_TASKS_PER_OBJECT} tasks")

    def _for_target(raw: dict[str, Any]) -> dict[str, Any]:
        """A Store state as the target keeps it."""
        kept = _strip_refs(raw)
        # The parts its completions used name their object the same way: an
        # own part had no entry_id, and after the move a history edit looked
        # it up on the target, found nothing and put no stock back (bug audit
        # 2026-11-08, P8-2).
        if isinstance(kept.get("history"), list):
            kept["history"], _ = map_used_parts(
                kept["history"],
                lambda used: [{**link, "entry_id": link.get("entry_id") or source.entry_id} if isinstance(link, dict) else link for link in used],
            )
        return kept

    # On the target BEFORE it leaves the source: the delete came first, and
    # when it failed half way, or the target could not be written after it (a
    # Store that does not save, an error from a list or the registry), the
    # task was on neither object (review 2026-12-06, L6f). Nothing is awaited
    # between this write and the delete's own of the source, so the task is
    # never on both.
    state = _for_target(state)
    new_data = dict(target.data)
    new_tasks = dict(new_data.get(CONF_TASKS, {}))
    new_tasks[task_id] = task_data
    new_data[CONF_TASKS] = new_tasks
    obj = dict(new_data.get(CONF_OBJECT, {}))
    obj["task_ids"] = [*obj.get("task_ids", []), task_id]
    new_data[CONF_OBJECT] = obj
    hass.config_entries.async_update_entry(target, data=new_data)
    tgt_store.put_task_state(task_id, state)
    tgt_store.async_delay_save()

    # The delete awaits before it drops the Store state; take the state as
    # it was at that moment — a completion landing during the awaits was
    # lost from the snapshot above (bug audit 2026-09-26).
    final_state: dict[str, Any] = {}
    try:
        await async_delete_task(hass, source, task_id, removed_state=final_state)
    except Exception:
        if task_id in (source.data.get(CONF_TASKS) or {}):
            # It never left the source: off the target again.
            back = dict(target.data)
            back[CONF_TASKS] = {tid: task for tid, task in (back.get(CONF_TASKS) or {}).items() if tid != task_id}
            back_obj = dict(back.get(CONF_OBJECT, {}))
            back_obj["task_ids"] = [tid for tid in back_obj.get("task_ids", []) if tid != task_id]
            back[CONF_OBJECT] = back_obj
            hass.config_entries.async_update_entry(target, data=back)
            tgt_store.remove_task(task_id)
        elif final_state:
            tgt_store.put_task_state(task_id, _for_target(final_state))
        # What the target holds now is all there is of the task: on disk.
        await tgt_store.async_save()
        raise
    if final_state:
        state = _for_target(final_state)
        tgt_store.put_task_state(task_id, state)
    await tgt_store.async_save()

    photo_ids: set[str] = set()
    for entry in state.get("history") or []:
        if isinstance(entry, dict):
            photo_ids.update(history_photo_ids(entry))
    rehome_ids = photo_ids & sole_task_docs

    if doc_store is not None and doc_links:
        await doc_store.async_relink_task(task_id, doc_links, rehome_doc_ids=rehome_ids, object_id=task_data["object_id"])

    # Both write-backs read the settings the delete leg just rewrote
    # (DRY audit 2026-09-26 B: one read rule, one merge).
    if vacation_exempt and global_entry is not None:
        current = get_global_options(hass).get(CONF_VACATION_EXEMPT_TASK_IDS) or []
        if task_id not in current:
            merge_global_options(hass, global_entry, {CONF_VACATION_EXEMPT_TASK_IDS: [*current, task_id]})

    if member_groups and global_entry is not None:
        groups = dict(get_global_options(hass).get(CONF_GROUPS) or {})
        for gid in member_groups:
            group = groups.get(gid)
            if group is None:
                continue
            groups[gid] = {**group, "task_refs": [*group.get("task_refs", []), {"entry_id": target.entry_id, "task_id": task_id}]}
        merge_global_options(hass, global_entry, {CONF_GROUPS: groups})


async def async_forget_tasks(
    hass: HomeAssistant,
    entry_id: str,
    store: MaintenanceStore | None,
    tasks: Mapping[str, Any],
) -> None:
    """What a deleted task leaves outside its object's entry, cleaned up.

    For one task (``async_delete_task``: task/delete, task/move, the
    retention sweep) and for every task of a deleted object
    (``__init__.async_remove_entry``). The two kept their own copies in step
    by hand, and the trace forget had to be added to both (DRY audit
    2026-11-07, BR7-B4):

    * its rows on the family's to-do lists (D#183), before the Store state
      that names them goes; a list error is logged, never blocks the delete;
    * the notification manager's bookkeeping, and its reminder on the phones;
    * its trace;
    * its id on the persistent vacation exempt list (journey L1): deleted ids
      used to accumulate there and confused the vacation preview.
    """
    mirror = hass.data.get(DOMAIN, {}).get(TODO_MIRROR_KEY)
    if store is not None and mirror is not None and hasattr(mirror, "async_forget_task"):
        for task_id in tasks:
            try:
                await mirror.async_forget_task(store, task_id)
            except Exception:  # a list provider error must not block the delete
                _LOGGER.warning("Could not take the to-do rows of task %s off their lists", task_id, exc_info=True)

    nm = hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
    for task_id, task in tasks.items():
        if nm is not None and isinstance(task, dict):
            nm.clear_and_dismiss(entry_id, task_id, task)
        forget_task_trace(hass, entry_id, task_id)

    ge = get_global_entry(hass)
    exempt = get_global_options(hass).get(CONF_VACATION_EXEMPT_TASK_IDS) or []
    gone = set(tasks)
    if ge is not None and isinstance(exempt, list) and gone.intersection(exempt):
        merge_global_options(hass, ge, {CONF_VACATION_EXEMPT_TASK_IDS: [t for t in exempt if t not in gone]})


async def async_delete_task(
    hass: HomeAssistant,
    entry: ConfigEntry,
    task_id: str,
    *,
    removed_state: dict[str, Any] | None = None,
) -> bool:
    """Remove a task and all its side-state from an object entry.

    Shared by the ``task/delete`` WS command and the retention auto-delete sweep
    (helpers/retention). Does the ConfigEntry write plus the Store / notification
    / entity-registry / group-ref / repair-issue cleanup, but NOT the entry
    reload and NOT any WS reply — the caller reloads (once, even for a batch) and
    replies. Returns False when ``task_id`` isn't in the entry.

    ``removed_state`` (task/move): filled with the task's Store state as it
    was at the moment of removal — the mirror cleanup before it awaits, and a
    completion landing there was lost from a snapshot taken earlier (bug
    audit 2026-09-26).
    """
    new_data = dict(entry.data)
    new_tasks = dict(new_data.get(CONF_TASKS, {}))
    if task_id not in new_tasks:
        return False

    # Adopted problem-sensor task? Preserve its notes + one-time setup
    # (responsible user, priority, labels, part link) for a later re-adopt
    # (no-op for everything else).
    from .problem_sensors import stash_task_config_for_readopt

    stash_task_config_for_readopt(hass, new_tasks[task_id])
    removed_task = new_tasks.pop(task_id)
    # D#321: a rule of another task that named this one goes with it, in the
    # same write (helpers/result_check.without_references).
    new_tasks.update(scrub_references(new_tasks, task_id))
    new_data[CONF_TASKS] = new_tasks

    # Remove from task_ids
    obj = dict(new_data.get(CONF_OBJECT, {}))
    obj["task_ids"] = [tid for tid in obj.get("task_ids", []) if tid != task_id]
    # D#85: a task of the object's template that goes is not offered again
    # (the review's own rule). One that came with a later release and was
    # accepted in the review is newer than the object, so only the object's
    # list of declined tasks keeps it out: it was offered again, ticked,
    # after every delete (bug review 2026-12-05, D10-4).
    from .task_origin import task_origin
    from .template_updates import DECLINED_TASKS_KEY, object_template

    origin = task_origin(removed_task) or {}
    template_key = origin.get("task")
    if origin.get("kind") == "template" and isinstance(template_key, str) and origin.get("template") == object_template(entry.data):
        obj[DECLINED_TASKS_KEY] = sorted({*(obj.get(DECLINED_TASKS_KEY) or []), template_key})
    new_data[CONF_OBJECT] = obj

    hass.config_entries.async_update_entry(entry, data=new_data)

    # Its to-do rows, notifications, trace and vacation exemption; then the
    # Store state (the mirror cleanup reads it first). From the file while
    # the object is not loaded, as the object delete does: the rows stayed on
    # the lists, and the record naming them went with the next setup's prune
    # (bug audit 2026-11-08, O8-6).
    store = await async_store_even_unloaded(hass, entry)
    await async_forget_tasks(hass, entry.entry_id, store, {task_id: removed_task})
    if store is not None:
        if removed_state is not None:
            removed_state.update(deepcopy(store.get_task_state(task_id)))
        store.remove_task(task_id)
        await store.async_save()

    # Remove orphaned entity registry entries for the deleted task. Match any
    # per-task entity — sensor (`_{task_id}`), binary_sensor (`_{task_id}_overdue`),
    # action buttons (`_{task_id}_complete/skip/reset`) and any future platform.
    # task_id is a UUID, so the contained-segment check is unambiguous.
    ent_reg = er.async_get(hass)
    for ent_entry in er.async_entries_for_config_entry(ent_reg, entry.entry_id):
        if ent_entry.unique_id and f"_{task_id}" in ent_entry.unique_id:
            ent_reg.async_remove(ent_entry.entity_id)

    # Clean up group references
    cleanup_group_refs(hass, task_id=task_id)

    # Drop the task's document links (task_ids / task_pages in the global
    # DocumentStore) — persistent, task-id keyed, and otherwise never pruned.
    doc_store = hass.data.get(DOMAIN, {}).get(DOCUMENT_STORE_KEY)
    if doc_store is not None:
        await doc_store.async_unlink_task(task_id)

    # Every repair issue about this task — not only its missing-trigger
    # ones: a stale completion-action target outlived the task in Settings →
    # Repairs with nothing left to fix (bug audit 2026-09-26, BR-A8).
    async_purge_task_issues(hass, entry.entry_id, task_id)

    return True


async def async_persist_adaptive_config(
    hass: HomeAssistant,
    entry: ConfigEntry,
    task_id: str,
    adaptive_config: AdaptiveConfig,
) -> None:
    """Write a task's adaptive_config (store, or legacy entry data) and refresh."""
    rd = get_runtime_data(hass, entry.entry_id)
    if rd is not None and rd.store is not None:
        rd.store.set_adaptive_config(task_id, adaptive_config)
        # Immediate save like every other user-initiated write: a debounced
        # 60 s timer would lose the change on a restart/reload in that window.
        await async_commit_store(rd)
        return

    # Legacy: write to ConfigEntry.data
    task = dict(entry.data.get(CONF_TASKS, {})[task_id])
    task["adaptive_config"] = adaptive_config
    write_task(hass, entry, task_id, task)

    if rd and rd.coordinator:
        await rd.coordinator.async_refresh_now()
