"""To-do mirror (D#183): a due task shows up in the family's to-do lists.

A task may name one or more external ``todo.*`` entities in its
``mirror_todo_entities`` field. While the task is due (due_soon / overdue /
triggered) one row "<Object>: <Task>" is kept on every named list; when the
task goes back to OK (completed, skipped, reset, archived, paused, disabled,
list removed from the config) the rows we own are removed again. Checking a
row off in ANY of the lists completes the task here through the normal choke
point (``complete_maintenance(source="todo_mirror")``) and clears the rows on
every list. Maintenance Supporter stays the single source of truth; the lists
are a view.

Default lists (#231): Settings → General names lists every task without its
own lists is mirrored into (``mirror_todo_default_entities``); a task opts
out with ``mirror_todo_use_default: False``, and its own lists replace the
default ones. So a new task from any path (dialog, template, voice, import)
lands on them without being configured, and changing the default moves every
inheriting task's rows on the next pass (the global options listener calls
:func:`settings_changed`).

Due date (#231): on a list that takes one (``SET_DUE_DATE_ON_ITEM`` plus
``UPDATE_TODO_ITEM``) the row carries the task's next due date, kept current
with ``todo.update_item`` when it moves (a postpone, a changed interval, a
moving prediction). The record remembers the date it sent, so a date a
person changed by hand stays until the task's own date changes.

Design rules (the shopping-list sync's, applied per task):

* **Only our own rows.** Every row we create is remembered per task in the
  object's Store (``todo_mirror`` = ``{list_entity: {"summary", "uid"}}``);
  foreign rows are never touched.
* **Declarative + best effort.** The coordinator hands each refresh's task
  results to :meth:`TodoMirror.async_sync_entry`, which diffs the wanted rows
  against the record. Service failures log and retry on the next refresh; a
  row a family member deletes by hand comes back (the task is still due —
  complete or skip it in Maintenance Supporter instead).
* **No existence requirement.** A list that loads after us (or does not
  exist yet) is skipped quietly, logged once, and picked up by the
  state-change listener the moment it appears.
* **Our own to-do platform is not a target** (it cannot take rows and would
  be circular); the WS layer refuses it, the mirror skips it defensively.

Known edge (mirrors the shopping sync): deleting a mirrored TASK drops its
Store record with it, so a row left on a list at that moment stays there
until a person removes it.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Iterable, Mapping, Sequence
from datetime import date
from typing import TYPE_CHECKING, Any

from homeassistant.components.todo import TodoListEntityFeature
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.start import async_at_started

from ..const import (
    COMPLETION_PROVENANCE_NOTES,
    CONF_MIRROR_TODO_DEFAULT_ENTITIES,
    CONF_OBJECT,
    CONF_OBJECT_MIRROR_TODO,
    CONF_SHOPPING_LIST_ENTITY,
    CONF_TASKS,
    CONF_TODO_PERSON_LISTS,
    DOMAIN,
    GLOBAL_UNIQUE_ID,
    NOTIFIABLE_STATUSES,
    UNAVAILABLE_STATES,
)
from .assignees import task_user_ids
from .coordinator_data import task_results
from .global_options import global_option
from .managed_timer import ManagedTimer
from .object_ready import async_wait_object_ready
from .parts import PART_REF_FIELD
from .phases import task_label
from .sanitize import sanitize_mirror_todo_entities, sanitize_todo_person_lists

if TYPE_CHECKING:
    from ..coordinator import MaintenanceCoordinator
    from ..models.task_result import TaskResult
    from ..storage import MaintenanceStore

_LOGGER = logging.getLogger(__name__)

TODO_MIRROR_KEY = "todo_mirror"
MIRROR_FIELD = "mirror_todo_entities"
# #231: False = a task without its own lists stays off the default lists.
MIRROR_USE_DEFAULT_FIELD = "mirror_todo_use_default"
# A list must take a due date on new rows AND updates for the row to carry one.
_DUE_DATE_FEATURES = TodoListEntityFeature.SET_DUE_DATE_ON_ITEM | TodoListEntityFeature.UPDATE_TODO_ITEM
# Store task-state key holding {list_entity: {"summary": str, "uid": str | None}}.
MIRROR_STATE_KEY = "todo_mirror"
_DEBOUNCE_SECONDS = 2.0
# Statuses that put a row on the lists; everything else (ok, archived,
# paused — and a disabled task reads ok) takes it off. The reminder statuses
# themselves — this module kept its own copy of the set (DRY audit
# 2026-09-26 B).
MIRRORED_STATUSES = NOTIFIABLE_STATUSES


# ── todo service wrappers (best effort) ─────────────────────────────────────
# THE calls into a foreign ``todo.*`` entity — shared by the mirror and the
# shopping-list sync, which each carried a byte-identical copy (DRY audit
# 2026-09-26 B). Provider errors are logged, never raised: both callers retry
# on their next trigger.


async def async_todo_get_items(hass: HomeAssistant, entity: str) -> list[dict[str, Any]] | None:
    """Every row (open AND checked) of a list; ``None`` when the call failed."""
    try:
        resp = await hass.services.async_call(
            "todo",
            "get_items",
            {"entity_id": entity, "status": ["needs_action", "completed"]},
            blocking=True,
            return_response=True,
        )
    except Exception:  # provider errors are retried on the next trigger
        _LOGGER.warning("todo.get_items on %s failed", entity, exc_info=True)
        return None
    payload = (resp or {}).get(entity)
    items = payload.get("items") if isinstance(payload, dict) else None
    return [i for i in items if isinstance(i, dict)] if isinstance(items, list) else []


async def async_todo_add_item(hass: HomeAssistant, entity: str, summary: str, *, due: date | None = None) -> bool:
    """Add a row (with a due date, for a list that takes one); False when the
    call failed (``add_item`` returns no uid — the callers re-list to claim it)."""
    data: dict[str, Any] = {"entity_id": entity, "item": summary}
    if due is not None:
        data["due_date"] = due
    try:
        await hass.services.async_call("todo", "add_item", data, blocking=True)
    except Exception:  # provider errors are retried on the next trigger
        _LOGGER.warning("todo.add_item %r on %s failed", summary, entity, exc_info=True)
        return False
    return True


async def async_todo_update_item(hass: HomeAssistant, entity: str, rec: Mapping[str, Any], fields: Mapping[str, Any]) -> bool:
    """Change fields of one of OUR rows, by uid (summary as a fallback);
    False when the call failed or the record names no row."""
    ref = rec.get("uid") or rec.get("summary")
    if not ref:
        return False
    try:
        await hass.services.async_call("todo", "update_item", {"entity_id": entity, "item": ref, **fields}, blocking=True)
    except Exception:  # provider errors are retried on the next trigger
        _LOGGER.warning("todo.update_item %r on %s failed", ref, entity, exc_info=True)
        return False
    return True


async def async_todo_remove_item(hass: HomeAssistant, entity: str, rec: Mapping[str, Any]) -> bool:
    """Remove one of OUR rows, by uid (summary as a fallback); a record
    carrying neither is a no-op. False when the call failed."""
    ref = rec.get("uid") or rec.get("summary")
    if not ref:
        return True
    try:
        await hass.services.async_call("todo", "remove_item", {"entity_id": entity, "item": ref}, blocking=True)
    except Exception:  # a row already gone is not an error worth more than a log line
        _LOGGER.warning("todo.remove_item %r on %s failed", ref, entity, exc_info=True)
        return False
    return True


def mirror_todo_error(hass: HomeAssistant, entity_ids: list[str]) -> str | None:
    """Refuse Maintenance Supporter's OWN to-do lists as mirror targets (D#183).

    They only support updating rows (no create/delete), so ``todo.add_item``
    would fail on every refresh — and a task mirrored into the list that
    already shows it is circular. Returns the error text, or None when every
    id is acceptable (unknown / not-yet-loaded lists are fine: the mirror
    self-heals when they appear).
    """
    own = own_lists(hass, entity_ids)
    return f"{own[0]} is a Maintenance Supporter list — a task cannot be mirrored into its own integration's list" if own else None


def own_lists(hass: HomeAssistant, entity_ids: Iterable[Any]) -> list[str]:
    """Which of ``entity_ids`` are Maintenance Supporter's own to-do lists:
    the ones :func:`mirror_todo_error` refuses and an import drops."""
    registry = er.async_get(hass)
    return [eid for eid in entity_ids if isinstance(eid, str) and (reg := registry.async_get(eid)) is not None and reg.platform == DOMAIN]


def default_lists(hass: HomeAssistant) -> list[str]:
    """The lists every task without its own goes to (#231; [] = off)."""
    return sanitize_mirror_todo_entities(global_option(hass, CONF_MIRROR_TODO_DEFAULT_ENTITIES))


def object_lists(entry_data: Mapping[str, Any] | None) -> list[str]:
    """#273: the lists an object's tasks go to, from its entry data."""
    obj = (entry_data or {}).get(CONF_OBJECT)
    return sanitize_mirror_todo_entities(obj.get(CONF_OBJECT_MIRROR_TODO)) if isinstance(obj, Mapping) else []


def person_lists(hass: HomeAssistant) -> dict[str, str]:
    """#273: user id → that person's own to-do list."""
    return sanitize_todo_person_lists(global_option(hass, CONF_TODO_PERSON_LISTS))


def list_person(people: Mapping[str, str], list_entity: str) -> str | None:
    """The person whose own list ``list_entity`` is; None for a shared list
    (or one two people named, where a tick says nothing about who)."""
    owners = [uid for uid, eid in people.items() if eid == list_entity]
    return owners[0] if len(owners) == 1 else None


def mirror_lists(
    task: Mapping[str, Any],
    defaults: Sequence[str] = (),
    object_defaults: Sequence[str] = (),
    people: Mapping[str, str] | None = None,
) -> list[str]:
    """The lists the task is mirrored into: its own (validated shape
    assumed), else its object's (#273), else the default lists, unless it
    opted out (#231). On top, the own lists of the people it is meant for
    (#273): the responsible person, else everyone it is shared with. A task
    on no list at all stays off those too."""
    raw = task.get(MIRROR_FIELD)
    own = [e for e in raw if isinstance(e, str) and e] if isinstance(raw, list) else []
    if not own and task.get(MIRROR_USE_DEFAULT_FIELD) is False:
        return []
    lists = own or list(object_defaults) or list(defaults)
    if people:
        lists.extend(entity for user_id in task_user_ids(task) if (entity := people.get(user_id)))
    return list(dict.fromkeys(lists))


def lists_for(
    task: Mapping[str, Any],
    defaults: Sequence[str],
    shopping_list: str | None,
    object_defaults: Sequence[str] = (),
    people: Mapping[str, str] | None = None,
) -> list[str]:
    """:func:`mirror_lists` as the mirror fills them: a buy reminder stays
    off the shopping list, where the shopping sync keeps its row. With one
    family list for both, every buy reminder stood there twice with the
    same text, and each of the two could claim the other's new row (bug
    audit 2026-11-08, N8-5)."""
    lists = mirror_lists(task, defaults, object_defaults, people)
    if shopping_list and task.get(PART_REF_FIELD):
        lists = [entity for entity in lists if entity != shopping_list]
    return lists


def _with_current_people(stored: Any, computed: Mapping[str, Any]) -> Mapping[str, Any]:
    """The stored task with the person it is meant for NOW: a rotation by
    weekday (D#284) hands it on with its due date, which the stored config
    learns only at the next completion."""
    if not isinstance(stored, Mapping):
        return computed
    if "responsible_user_id" not in computed:
        return stored
    return {**stored, "responsible_user_id": computed.get("responsible_user_id")}


def task_due_date(task_result: TaskResult | None) -> date | None:
    """The computed next due date of a task result, as the to-do rows carry
    it — ours and the mirrored ones.

    A task that only follows a sensor has no date. While its rule is active
    the row carries the day it became so (#296): on a list sorted by date it
    stands with the overdue rows, not below every dated one.
    """
    if task_result is None:
        return None
    due_iso = task_result.next_due
    if not isinstance(due_iso, str) and task_result.trigger_active:
        due_iso = task_result.triggered_since
    if not isinstance(due_iso, str):
        return None
    try:
        return date.fromisoformat(due_iso)
    except ValueError:
        return None


def mirror_summary(object_name: str, task: Mapping[str, Any], event_titles: Iterable[str] | None = None) -> str:
    """The to-do row text — "<object>: <task label>" — shared by the mirror,
    our own to-do platform and the shopping sync. The label is the one
    ``phases.task_label`` (due phase #139, next events #189); the rows used
    the bare name (bug audit 2026-09-26). A phase-less task's text is
    unchanged, so its mirrored rows keep matching; a phased task's row is
    replaced once by the reconcile's "text changed" path (by uid)."""
    return f"{object_name}: {task_label(task, event_titles)}"


def _row_id(rec: Mapping[str, Any]) -> tuple[Any, Any]:
    """What makes two records name the same row: its uid and its text."""
    return rec.get("uid"), rec.get("summary")


#: On a row's record: its task is done, the row is still to be taken off.
_ROW_DONE = "done"


@callback
def schedule_check(hass: HomeAssistant) -> None:
    """Ask the mirror (if set up) to re-check its lists soon — safe from anywhere."""
    mirror = hass.data.get(DOMAIN, {}).get(TODO_MIRROR_KEY)
    if mirror is not None:
        mirror.schedule_check()


@callback
def object_loaded(hass: HomeAssistant) -> None:
    """An object is set up again: a row ticked while it was not loaded (its
    reload, a setup retry) waits for it. Nothing asked again until that list
    changed the next time (bug round 2026-12-22, J5)."""
    mirror = hass.data.get(DOMAIN, {}).get(TODO_MIRROR_KEY)
    if mirror is not None:
        mirror.check_if_used()


@callback
def settings_changed(hass: HomeAssistant) -> None:
    """The global settings were saved: if the default lists changed, follow
    them (#231). The listener fires on every settings save, so the mirror
    compares before it touches a list."""
    mirror = hass.data.get(DOMAIN, {}).get(TODO_MIRROR_KEY)
    if mirror is not None:
        mirror.defaults_maybe_changed()


@callback
def schedule_rearm(hass: HomeAssistant) -> None:
    """Re-subscribe the list listeners to the CONFIGURED lists and re-check
    soon — after an entity rename rewrote the targets, the listener on the
    old id heard nothing any more (bug audit 2026-09-27)."""
    mirror = hass.data.get(DOMAIN, {}).get(TODO_MIRROR_KEY)
    if mirror is not None:
        mirror.rearm()
        mirror.schedule_check()


class TodoMirror:
    """Owns the rows Maintenance Supporter keeps on external to-do lists."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        # Serialises the per-entry reconcile (the coordinator refresh and the
        # list-change check both call it). NEVER held across
        # complete_maintenance: the completion's refresh re-enters
        # async_sync_entry and would deadlock.
        self._lock = asyncio.Lock()
        self._listening: dict[str, CALLBACK_TYPE] = {}
        self._missing_logged: set[str] = set()
        self._checking = False
        self._recheck = False
        self._debounce = ManagedTimer(hass, f"{DOMAIN}_todo_mirror")
        self._defaults_seen: tuple[tuple[str, ...], tuple[tuple[str, str], ...]] = ((), ())
        self._unsub_started: CALLBACK_TYPE | None = None

    async def async_setup(self) -> None:
        """Arm the list listeners for every task that names a list (the
        entries' data is readable before they are loaded)."""
        self._defaults_seen = self._inherited_lists()
        self._arm_listeners(self._configured_lists())

        # Ticks made while Home Assistant was down (J5).
        @callback
        def _started(_hass: HomeAssistant) -> None:
            self.check_if_used()

        self._unsub_started = async_at_started(self._hass, _started)

    @callback
    def check_if_used(self) -> None:
        """Look at the lists soon, when any task has one."""
        if self._configured_lists():
            self.schedule_check()

    @callback
    def defaults_maybe_changed(self) -> None:
        """Re-arm and re-check once the default lists differ from the last
        ones seen: the check's closing pass moves every inheriting task's
        rows (off the old lists, onto the new ones)."""
        now = self._inherited_lists()
        if now == self._defaults_seen:
            return
        self._defaults_seen = now
        self.rearm()
        self.schedule_check()

    @callback
    def async_teardown(self) -> None:
        if self._unsub_started is not None:
            self._unsub_started()
            self._unsub_started = None
        self._debounce.close()
        for unsub in self._listening.values():
            unsub()
        self._listening.clear()

    # ── config scan / listeners ───────────────────────────────────────────

    def _object_entries(self) -> list[ConfigEntry]:
        return [ce for ce in self._hass.config_entries.async_entries(DOMAIN) if ce.unique_id != GLOBAL_UNIQUE_ID]

    def _inherited_lists(self) -> tuple[tuple[str, ...], tuple[tuple[str, str], ...]]:
        """The settings' lists a task can inherit: the default lists and the
        people's own (#273); a change to either moves rows."""
        return tuple(default_lists(self._hass)), tuple(sorted(person_lists(self._hass).items()))

    def _shopping_list(self) -> str | None:
        entity = global_option(self._hass, CONF_SHOPPING_LIST_ENTITY)
        return entity if isinstance(entity, str) and entity else None

    def _configured_lists(self) -> set[str]:
        defaults = default_lists(self._hass)
        shopping = self._shopping_list()
        people = person_lists(self._hass)
        lists: set[str] = set()
        for ce in self._object_entries():
            from_object = object_lists(ce.data)
            for td in (ce.data.get(CONF_TASKS) or {}).values():
                if isinstance(td, dict):
                    lists.update(lists_for(td, defaults, shopping, from_object, people))
        # A rotation hands a task to another person between refreshes: every
        # person's list is listened to, not only today's.
        lists.update(people.values())
        return lists

    @callback
    def _arm_listeners(self, wanted: set[str]) -> None:
        for eid in [e for e in self._listening if e not in wanted]:
            self._listening.pop(eid)()
        for eid in wanted - set(self._listening):
            self._listening[eid] = async_track_state_change_event(self._hass, [eid], self._on_list_changed)

    @callback
    def rearm(self) -> None:
        """Listen to exactly the lists the tasks name right now."""
        self._arm_listeners(self._configured_lists())

    @property
    def listening_to(self) -> set[str]:
        return set(self._listening)

    @callback
    def _on_list_changed(self, _event: Event[EventStateChangedData]) -> None:
        self.schedule_check()

    @callback
    def schedule_check(self) -> None:
        """Debounced list check — every list change converges on one pass.
        A no-op once torn down (the timer is closed)."""
        self._debounce.schedule(_DEBOUNCE_SECONDS, self._fire_check)

    @callback
    def _fire_check(self, _now: Any) -> None:
        self._debounce.track_task(self.async_check_lists(), name=f"{DOMAIN}_todo_mirror_check")

    # ── the per-entry reconcile (called by the coordinator) ───────────────

    async def async_sync_entry(
        self,
        entry_id: str,
        task_results: dict[str, TaskResult],
        *,
        store: MaintenanceStore,
        object_name: str,
    ) -> None:
        """Bring one object's rows in line with its freshly computed task
        results. Cheap when no task names a list and none has a record."""
        defaults = default_lists(self._hass)
        shopping = self._shopping_list()
        # The stored tasks, not the computed ones: what makes a task a buy
        # reminder (its part) is not part of the task model, so the rule
        # of lists_for never applied here and the reminder still stood
        # twice on a shared list (audit 2026-11-14, R9-1).
        entry = self._hass.config_entries.async_get_entry(entry_id)
        stored: Mapping[str, Any] = (entry.data.get(CONF_TASKS) or {}) if entry is not None else {}
        from_object = object_lists(entry.data if entry is not None else None)
        people = person_lists(self._hass)
        wanted = {
            tid: lists_for(_with_current_people(stored.get(tid), tr.task), defaults, shopping, from_object, people)
            for tid, tr in task_results.items()
        }
        has_config = any(wanted.values())
        has_records = any(store.get_task_state(tid).get(MIRROR_STATE_KEY) for tid in task_results)
        if not has_config and not has_records:
            return
        self._arm_listeners(self._configured_lists())
        async with self._lock:
            try:
                await self._sync_entry_locked(task_results, store, object_name, wanted)
            except Exception:  # never fail the coordinator refresh; retried next time
                _LOGGER.exception("To-do mirror pass for entry %s failed", entry_id)

    async def _sync_entry_locked(
        self, task_results: dict[str, TaskResult], store: MaintenanceStore, object_name: str, lists: Mapping[str, Sequence[str]]
    ) -> None:
        dirty = False
        for task_id, tr in task_results.items():
            wanted = list(lists.get(task_id, ())) if tr.status in MIRRORED_STATUSES else []
            record: dict[str, Any] = dict(store.get_task_state(task_id).get(MIRROR_STATE_KEY) or {})
            if not wanted and not record:
                continue
            summary = mirror_summary(object_name, tr.task, tr.next_event_titles)
            due = task_due_date(tr)
            changed = False
            # Rows we no longer want: list dropped from the config, task no
            # longer due, or the row text changed (task/object renamed).
            for eid, rec in list(record.items()):
                if eid in wanted and rec.get("summary") == summary and not rec.get(_ROW_DONE):
                    continue
                # Forgotten only once it is off the list: a removal that
                # did not happen (the list not loaded yet, a cloud list
                # unavailable) left the row there for good, as a row
                # nobody owns (bug audit 2026-11-08, N8-6).
                if not await self._remove_item(eid, rec):
                    continue
                record.pop(eid)
                changed = True
            # Rows still missing on a wanted list; the kept ones follow the
            # due date (#231).
            for eid in wanted:
                if not self._list_ready(eid):
                    continue
                takes_due = self._takes_due_date(eid)
                row_due = due if takes_due else None
                sent = row_due.isoformat() if row_due is not None else None
                rec = record.get(eid)
                if rec is not None:
                    # A record from before the date (no "due") reads None: a
                    # list that takes a date gets it once, the others nothing.
                    if rec.get("due") != sent and (
                        not takes_due or await async_todo_update_item(self._hass, eid, rec, {"due_date": row_due})
                    ):
                        record[eid] = {**rec, "due": sent}
                        changed = True
                    continue
                uid = await self._add_item(eid, summary, row_due)
                if uid is False:
                    continue  # service failed — retried on the next refresh
                record[eid] = {"summary": summary, "uid": uid, "due": sent}
                changed = True
            if changed:
                store.update_task_state(task_id, **{MIRROR_STATE_KEY: record or None})
                dirty = True
        if dirty:
            store.async_delay_save()

    async def async_forget_task(self, store: MaintenanceStore, task_id: str) -> None:
        """A mirrored task is being deleted: take its rows off every list
        first, then drop the record (otherwise the rows would outlive the task
        — the Store state goes with the task)."""
        record: dict[str, Any] = dict(store.get_task_state(task_id).get(MIRROR_STATE_KEY) or {})
        if not record:
            return
        async with self._lock:
            # The task goes, and its record with it: a row that could not
            # be removed now has nobody left to try again.
            for eid, rec in record.items():
                await self._remove_item(eid, rec)
            store.update_task_state(task_id, **{MIRROR_STATE_KEY: None})

    # ── the list check (state-change listener) ────────────────────────────

    async def async_check_lists(self) -> None:
        """Look at every mirrored list: a row checked off completes its task;
        a row deleted by hand is put back; lists that just appeared get
        their rows. Overlapping triggers coalesce into one extra pass."""
        if self._checking:
            self._recheck = True
            return
        self._checking = True
        try:
            await self._check_lists()
        except Exception:  # never crash the listener; the next change retries
            _LOGGER.exception("To-do mirror list check failed")
        finally:
            self._checking = False
            if self._recheck:
                self._recheck = False
                self.schedule_check()

    async def _check_lists(self) -> None:
        cache: dict[str, list[dict[str, Any]] | None] = {}

        async def rows_of(eid: str) -> list[dict[str, Any]] | None:
            if eid not in cache:
                cache[eid] = await self._get_items(eid) if self._list_ready(eid) else None
            return cache[eid]

        for ce in self._object_entries():
            rd = getattr(ce, "runtime_data", None)
            store: MaintenanceStore | None = getattr(rd, "store", None)
            coordinator: MaintenanceCoordinator | None = getattr(rd, "coordinator", None)
            if store is None or coordinator is None:
                continue
            tasks = ce.data.get(CONF_TASKS) or {}
            for task_id in list(tasks):
                record: dict[str, Any] = dict(store.get_task_state(task_id).get(MIRROR_STATE_KEY) or {})
                if not record:
                    continue
                checked_on: str | None = None
                gone: list[str] = []
                for eid, rec in record.items():
                    if rec.get(_ROW_DONE):
                        continue  # only waits to be taken off its list
                    rows = await rows_of(eid)
                    if rows is None:
                        continue  # list not loaded — leave the record alone
                    # By uid; a row whose uid the provider never showed by
                    # its text — matched by uid alone it read as deleted by
                    # hand, was added again on every check and piled up
                    # (bug audit 2026-10-16, T11).
                    uid = rec.get("uid")
                    row = next(
                        (r for r in rows if (r.get("uid") == uid if uid else r.get("summary") == rec.get("summary"))),
                        None,
                    )
                    if row is None:
                        gone.append(eid)
                    elif row.get("status") == "completed":
                        checked_on = eid
                        break
                if checked_on is not None:
                    # Drop the record FIRST: the completion's own refresh
                    # re-enters async_sync_entry, which must find nothing to
                    # keep; the captured record still names every row to clear.
                    # Captured again under the lock: the rows were read
                    # without it, and a refresh that added a row to a list
                    # in that time had it dropped from the record here, so
                    # the row stayed on its list for good (review 2026-12-06,
                    # M10.2). Not held over the completion, whose refresh
                    # takes the lock itself.
                    async with self._lock:
                        record = dict(store.get_task_state(task_id).get(MIRROR_STATE_KEY) or {})
                        store.update_task_state(task_id, **{MIRROR_STATE_KEY: None})
                        store.async_delay_save()
                    await self._complete(ce, coordinator, task_id, checked_on)
                    # A row that could not be taken off (its list is
                    # unavailable) stays on record as done: forgotten, it
                    # stood there for good (bug round 2026-12-22, J4).
                    left = {eid: {**rec, _ROW_DONE: True} for eid, rec in record.items() if not await self._remove_item(eid, rec)}
                    cache.clear()
                    # The completion can reload the object (a part's buy
                    # reminder, a task that waited for this one). The
                    # coordinator held here was shut down then: the next tick
                    # was written, but its row came back (J3).
                    await async_wait_object_ready(self._hass, ce.entry_id)
                    rd = getattr(ce, "runtime_data", None)
                    store, coordinator = getattr(rd, "store", None), getattr(rd, "coordinator", None)
                    if store is None or coordinator is None:
                        break
                    if left:
                        async with self._lock:
                            now = store.get_task_state(task_id).get(MIRROR_STATE_KEY) or {}
                            store.update_task_state(task_id, **{MIRROR_STATE_KEY: {**left, **now}})
                            store.async_delay_save()
                elif gone:
                    # Hand-deleted rows: forget them so the reconcile below
                    # re-adds them while the task is still due. From the
                    # record as it is now, under the lock: written back from
                    # the copy read before the lists were asked, a row a
                    # refresh had added in that time was forgotten and then
                    # added a second time (review 2026-12-06, M10.2). A row
                    # that refresh replaced (another uid or text) is not the
                    # one seen missing.
                    async with self._lock:
                        current: dict[str, Any] = dict(store.get_task_state(task_id).get(MIRROR_STATE_KEY) or {})
                        forgotten = [eid for eid in gone if eid in current and _row_id(current[eid]) == _row_id(record[eid])]
                        for eid in forgotten:
                            current.pop(eid)
                        if forgotten:
                            store.update_task_state(task_id, **{MIRROR_STATE_KEY: current or None})
                            store.async_delay_save()
            if store is None or coordinator is None:
                continue  # gone in the meantime; its next setup asks again
            # Converge on the last computed status (rows for lists that just
            # appeared, rows deleted by hand, nothing after a completion).
            results = task_results(coordinator)
            if results:
                await self.async_sync_entry(
                    ce.entry_id, results, store=store, object_name=coordinator.maintenance_object.name
                )

    async def _complete(self, ce: ConfigEntry, coordinator: MaintenanceCoordinator, task_id: str, list_entity: str) -> None:
        task_name = (ce.data.get(CONF_TASKS) or {}).get(task_id, {}).get("name", task_id)
        try:
            await coordinator.complete_maintenance(
                task_id=task_id,
                notes=COMPLETION_PROVENANCE_NOTES["todo_mirror"],
                # #273: a tick on a person's own list is theirs, also when
                # their account is listed as a shared device (R10-4).
                completed_by=list_person(person_lists(self._hass), list_entity),
                completed_by_named=True,
                unattended=True,
                source="todo_mirror",
            )
        except Exception as err:  # noqa: BLE001 — a refused completion must not stall the pass
            # The rows are cleared and re-added by the reconcile, so the tick
            # visibly "bounces back" — say why.
            _LOGGER.warning(
                "To-do mirror: checking off %r in %s did not complete the task (%s); the row will reappear",
                task_name,
                list_entity,
                err,
            )

    # ── todo service wrappers (best effort) ───────────────────────────────

    def _takes_due_date(self, entity: str) -> bool:
        """The list takes a due date on its rows and lets us change it."""
        state = self._hass.states.get(entity)
        features = state.attributes.get("supported_features") if state is not None else None
        return isinstance(features, int) and features & _DUE_DATE_FEATURES == _DUE_DATE_FEATURES

    def _list_ready(self, entity: str) -> bool:
        """The list exists, is available, is not ours, and todo services are up."""
        state = self._hass.states.get(entity)
        if state is None or state.state in UNAVAILABLE_STATES or not self._hass.services.has_service("todo", "get_items"):
            if f"missing:{entity}" not in self._missing_logged:
                self._missing_logged.add(f"missing:{entity}")
                _LOGGER.info("To-do mirror: list %s is not available (yet); its rows are added when it appears", entity)
            return False
        self._missing_logged.discard(f"missing:{entity}")
        reg_entry = er.async_get(self._hass).async_get(entity)
        if reg_entry is not None and reg_entry.platform == DOMAIN:
            if f"own:{entity}" not in self._missing_logged:
                self._missing_logged.add(f"own:{entity}")
                _LOGGER.warning("To-do mirror: %s is Maintenance Supporter's own list and is skipped", entity)
            return False
        return True

    async def _get_items(self, entity: str) -> list[dict[str, Any]] | None:
        return await async_todo_get_items(self._hass, entity)

    async def _add_item(self, entity: str, summary: str, due: date | None = None) -> str | bool | None:
        """Add a row; returns its uid, None when the provider hid it, False on failure."""
        before = await self._get_items(entity)
        known = {i.get("uid") for i in before or [] if i.get("uid")}
        if not await async_todo_add_item(self._hass, entity, summary, due=due):
            return False
        # add_item returns nothing — re-list and claim the new uid: by summary
        # first, then the single unclaimed leftover (a provider that
        # normalises the text still hands us the right row).
        after = await self._get_items(entity) or []
        fresh = [i for i in after if i.get("uid") and i["uid"] not in known]
        twin = next((i for i in fresh if i.get("summary") == summary), None)
        if twin is None and len(fresh) == 1:
            twin = fresh[0]
        if twin is None:
            _LOGGER.warning("To-do mirror: added %r to %s but could not identify the new row", summary, entity)
            return None
        return str(twin["uid"])

    async def _remove_item(self, entity: str, rec: dict[str, Any]) -> bool:
        """Take one of our rows off a list. True when it is off (or the
        list is gone for good), False when it is still to do: the record
        stays and the next refresh tries again."""
        state = self._hass.states.get(entity)
        if state is None:
            # Not loaded yet (a start) or gone entirely: the registry knows.
            return er.async_get(self._hass).async_get(entity) is None
        if state.state in UNAVAILABLE_STATES:
            return False
        if await async_todo_remove_item(self._hass, entity, rec):
            return True
        # The call failed. A row that is not on the list any more needs no
        # removing (ticked off and cleared by hand); one that is, waits.
        items = await self._get_items(entity)
        if items is None:
            return False
        uid, summary = rec.get("uid"), rec.get("summary")
        return not any((i.get("uid") == uid) if uid else (i.get("summary") == summary) for i in items)
