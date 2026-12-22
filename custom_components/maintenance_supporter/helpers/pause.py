"""Object pause / seasonal mode (journey N3).

Seasonal equipment (pool, lawn mower, AC) is out of service for months at a
time. Vacation mode is global and archive retires the object entirely —
neither fits "paused until spring". A paused object keeps its tasks visible
(status ``paused``) but freezes schedules and fires nothing; resuming
re-anchors recurring tasks to a fresh cycle, exactly like an object
unarchive.

State lives on the object dict: ``paused_at`` (ISO timestamp marker; set =
paused) and ``paused_until`` (optional ISO date; the coordinator auto-resumes
on the first refresh on/after that day). The resume core is shared between
the ``object/resume`` WS command and the coordinator's auto-resume so the two
paths cannot drift.

Because resume and unarchive make the same "fresh cycle" promise, the
per-task re-anchor itself lives here too (``reanchor_recurring_task``) and is
imported by the object- and task-unarchive handlers — it used to be three
hand-copied blocks that had each forgotten ``due_override``.
"""

from __future__ import annotations

from collections.abc import Mapping
from datetime import date, datetime
from typing import TYPE_CHECKING, Any

from ..const import CONF_OBJECT, CONF_TASKS
from .dates import parse_iso_date
from .result_check import PAUSED_FOR_KEY, waiting_for, waits_of, without_wait
from .schedule import is_recurring

if TYPE_CHECKING:
    from ..storage import MaintenanceStore


def is_object_paused(obj: Mapping[str, Any]) -> bool:
    """True when the object dict carries the pause marker."""
    return obj.get("paused_at") is not None


def is_task_paused(task_data: Mapping[str, Any]) -> bool:
    """True when the task itself is paused (#193) — the same marker as an
    object's: ``paused_at`` set = paused, ``paused_until`` optionally ends it."""
    return task_data.get("paused_at") is not None


def wants_fresh_cycle(task_data: Mapping[str, Any], task_id: str, tasks: Mapping[str, Mapping[str, Any]]) -> bool:
    """Whether a task that comes back (its object resumed or unarchived, the
    task itself resumed or unarchived) restarts a fresh cycle from today: a
    recurring task not paused on its own (#193). A self-paused one keeps its
    dates until the end of its own pause restarts it. The unarchive paths
    re-anchored it anyway, and the still-paused task read "done today" (DRY
    audit 2026-10-12). Archived state and Undo are the caller's.

    A task that others of the object's *tasks* wait for (D#321) comes back
    due as it was: with a fresh cycle the replacement of a smoke alarm that
    failed was years away, and its test paused until then (bug audit
    2026-12-22, R2)."""
    return not is_task_paused(task_data) and is_recurring(task_data) and not waiting_for(tasks, task_id)


def pauses_with_object(task_data: Mapping[str, Any]) -> bool:
    """Whether the object's pause freezes this task. The buy task of a shared
    pool other live objects still draw on does not (the buy-task reconcile
    marks it): frozen with its paused owner it reminded nobody, never reached
    the shopping list and could not be completed (bug audit 2026-10-16, S1)."""
    from .parts import POOL_IN_USE_FIELD

    return task_data.get(POOL_IN_USE_FIELD) is not True


def is_task_inert(task_data: Mapping[str, Any], obj: Mapping[str, Any]) -> bool:
    """True when nothing may happen to the task: it is archived, disabled or
    its object is paused. The one predicate behind the coordinator's
    complete / skip / reset / postpone gates and the silent auto-recovery
    refusal — three hand-copied spellings before, and reset/postpone had
    none (a stale notification button or an old NFC sticker could restart
    a retired task's cycle)."""
    return (
        task_data.get("archived_at") is not None
        or task_data.get("enabled") is False
        or is_task_paused(task_data)
        or (is_object_paused(obj) and pauses_with_object(task_data))
    )


def pause_end_day(value: Any) -> str | None:
    """A ``paused_until`` from a backup as the day it names, ``YYYY-MM-DD``:
    a timestamp keeps its date, anything else means no end. The JSON import
    kept a timestamp as typed; the auto-resume could not read it as a day and
    resumed the restored object (or task) on its first refresh (DRY audit
    2026-10-12)."""
    if not isinstance(value, str) or not value.strip():
        return None
    text = value.strip()
    day = parse_iso_date(text)
    if day is None:
        try:
            day = datetime.fromisoformat(text.replace("Z", "+00:00")).date()
        except ValueError:
            return None
    return day.isoformat()


def pause_due_for_auto_resume(obj: dict[str, Any], today: date) -> bool:
    """True when a paused object's ``paused_until`` day has been reached."""
    until = obj.get("paused_until")
    if not is_object_paused(obj) or not until:
        return False
    try:
        return today >= date.fromisoformat(str(until))
    except (ValueError, TypeError):
        # An unparseable date must not pause the object forever — resume.
        return True


#: What belongs to the one occurrence that is due, beside the anchor.
CYCLE_MODIFIERS = ("last_planned_due", "planned_day", "due_override")


def clear_cycle_modifiers(task_state: dict[str, Any]) -> None:
    """Drop the previous cycle's per-occurrence modifiers from a task dict.

    ``last_planned_due`` is the drift-free anchor the next occurrence is
    computed from; ``due_override`` is a one-shot postpone that
    ``Schedule.next_due`` gives precedence over the cadence whenever it is
    later than ``last_performed``. Both describe the cycle being abandoned, so
    both must go when a task is re-anchored.
    """
    for key in CYCLE_MODIFIERS:
        task_state.pop(key, None)


def write_anchor(task_state: dict[str, Any], date_str: str | None, *, clear_modifiers: bool = True, keep_grid: bool = False) -> None:
    """Write (or with ``None`` clear) a task dict's ``last_performed`` anchor.

    The ONE place an anchor is poked into a task-state dict — the Store's
    :meth:`MaintenanceStore.set_anchor`, the CSV importer and the config
    flows all go through it. Moving the anchor abandons the cycle it
    described, so the per-occurrence modifiers (``due_override`` from a
    postpone, ``last_planned_due``) go with it unless the caller says
    otherwise: a history edit that deleted the last completion used to leave
    the postponed date in place, and ``next_due`` kept returning it.

    ``keep_grid``: the anchor moved, but the cycle is the same one (the
    latest completion re-dated), so only the postpone goes; the planned
    occurrence it covered stays (bug audit 2026-10-17, C-1).
    """
    if date_str is None:
        task_state.pop("last_performed", None)
    else:
        task_state["last_performed"] = date_str
    if clear_modifiers and keep_grid:
        task_state.pop("due_override", None)
    elif clear_modifiers:
        clear_cycle_modifiers(task_state)


def reanchor_recurring_task(
    task_id: str,
    *,
    store: MaintenanceStore | None,
    today_iso: str,
    task_data: dict[str, Any] | None = None,
) -> None:
    """Re-anchor ONE recurring task to a fresh cycle starting today.

    The single implementation of the "fresh cycle" promise behind object
    unarchive, task unarchive and pause/resume. All three previously inlined
    ``last_performed`` + ``last_planned_due`` and all three forgot
    ``due_override`` — so a recurring task postponed to a FUTURE date and then
    archived/paused came back on that stale postponed date instead of
    today + interval, which is precisely what a fresh cycle promises not to do.

    Dynamic state lives in the Store when the entry has one; *task_data* is the
    static ConfigEntry dict. Pass both where available: the modifiers are
    cleared from BOTH because ``MaintenanceStore.merge_task_data`` lets a
    static value win when the Store has none, and an IMPORT
    (websocket/io_import.py) can still write ``due_override`` into static
    entry data after migration has already run. ``last_performed`` is only
    written to *task_data* in the legacy (no-Store) shape.

    Callers own the "is this task recurring?" test and the Store save.
    """
    if task_data is not None:
        clear_cycle_modifiers(task_data)
        if store is None:
            task_data["last_performed"] = today_iso
    if store is not None:
        store.set_anchor(task_id, today_iso)


def build_resumed_entry_data(
    entry_data: dict[str, Any],
    store: MaintenanceStore | None,
    today_iso: str,
    *,
    fresh_cycle: bool = True,
) -> dict[str, Any]:
    """Return new entry data with the pause cleared and schedules re-anchored.

    Mirrors the unarchive semantics: every ACTIVE recurring task gets a fresh
    cycle from today (the pool pump doesn't come back 5 months overdue) —
    one-time and manual tasks keep their dates. Mutates the Store's dynamic
    state when one is provided (the caller saves); falls back to the static
    dict otherwise (legacy shape). Archived tasks are untouched.
    ``fresh_cycle=False`` (the Undo of a pause just made) only lifts the
    pause: the tasks keep their dates, overdue and postponed ones included.
    """
    new_data = dict(entry_data)
    obj = dict(new_data.get(CONF_OBJECT, {}))
    obj.pop("paused_at", None)
    obj.pop("paused_until", None)
    new_data[CONF_OBJECT] = obj

    new_tasks: dict[str, Any] = {}
    all_tasks = dict(new_data.get(CONF_TASKS, {}))
    for tid, td in all_tasks.items():
        td = dict(td)
        # A task paused on its own (#193) stays paused — resuming the object
        # does not end a pause somebody set for that one task.
        if fresh_cycle and td.get("archived_at") is None and wants_fresh_cycle(td, tid, all_tasks):
            reanchor_recurring_task(tid, store=store, today_iso=today_iso, task_data=td)
        new_tasks[tid] = td
    new_data[CONF_TASKS] = new_tasks
    return new_data


def resume_task_data(
    task_id: str, tasks: Mapping[str, Mapping[str, Any]], store: MaintenanceStore | None, today_iso: str
) -> dict[str, Any]:
    """A paused task's dict (one of the object's *tasks*) with the pause
    cleared (#193).

    The object resume's rule for one task: an active recurring task restarts
    a fresh cycle from today — the filter that went back into use counts its
    three weeks from now, not from before the pause. One-time and manual
    tasks keep their dates. Mutates the Store's anchor when there is one
    (the caller saves).
    """
    td = dict(tasks[task_id])
    td.pop("paused_at", None)
    td.pop("paused_until", None)
    td.pop(PAUSED_FOR_KEY, None)
    if td.get("archived_at") is None and wants_fresh_cycle(td, task_id, tasks):
        reanchor_recurring_task(task_id, store=store, today_iso=today_iso, task_data=td)
    return td


def stop_waiting(
    task_id: str, tasks: Mapping[str, Mapping[str, Any]], follow_id: str, store: MaintenanceStore | None, today_iso: str
) -> dict[str, Any]:
    """A task that waited for *follow_id* (D#321), now that this one is done
    or gone: started again, or still paused when another failed test has it
    wait for a second task."""
    left = without_wait(tasks[task_id], follow_id)
    return left if waits_of(left) else resume_task_data(task_id, tasks, store, today_iso)


def release_from_inert(entry_data: Mapping[str, Any], store: MaintenanceStore | None, today_iso: str) -> dict[str, Any] | None:
    """The object's tasks with those started again whose follow-up task
    (D#321) was archived or switched off since: it can no longer be done, so
    nothing would ever end their pause. None when there are none. Archiving
    and switching off reload the object whichever way they are done, so its
    setup is the one place that asks. Mutates the Store's anchors (the caller
    saves). An archived task, or one in an archived object, stays as it is.
    The Store remembers what it ended, for the Undo (``restore_released``)."""
    tasks: Mapping[str, Mapping[str, Any]] = entry_data.get(CONF_TASKS) or {}
    if (entry_data.get(CONF_OBJECT) or {}).get("archived_at") is not None:
        return None
    released: dict[str, Any] = {}
    now: dict[str, Mapping[str, Any]] = dict(tasks)
    for follow_id, follow in tasks.items():
        if follow.get("archived_at") is None and follow.get("enabled", True) is not False:
            continue
        for tid in waiting_for(now, follow_id):
            if tasks[tid].get("archived_at") is None:
                before = {"task": now[tid], "state": _cycle_of(store, tid)}
                now[tid] = released[tid] = stop_waiting(tid, now, follow_id, store, today_iso)
                if store is not None:
                    store.released_waits.setdefault(follow_id, {})[tid] = {**before, "after": _cycle_of(store, tid)}
    return {**tasks, **released} if released else None


def _cycle_of(store: MaintenanceStore | None, task_id: str) -> dict[str, Any]:
    """Where a task's cycle stands: its anchor, the modifiers and how much
    has been recorded."""
    state = store.get_task_state(task_id) if store is not None else {}
    return {
        **{key: state.get(key) for key in ("last_performed", *CYCLE_MODIFIERS)},
        "entries": len(state.get("history") or []),
    }


def restore_released(tasks: Mapping[str, Mapping[str, Any]], store: MaintenanceStore | None, follow_id: str) -> dict[str, Any]:
    """The Undo of archiving a follow-up task (D#321): the tasks that waited
    for it wait again, with the dates they had. Undo restored the follow-up
    alone, and the test of the smoke alarm still to be replaced ran on, done
    today (bug round 2026-12-22, F5). Left alone: one that was done, moved or
    paused by hand since. Mutates the Store (the caller saves)."""
    restored: dict[str, Any] = {}
    if store is None:
        return restored
    for tid, was in store.released_waits.pop(follow_id, {}).items():
        task = tasks.get(tid)
        if task is None or task.get("archived_at") is not None:
            continue
        waits = {**waits_of(task), follow_id: waits_of(was["task"]).get(follow_id)}
        if is_task_paused(task):
            if waits_of(task):
                restored[tid] = {**task, PAUSED_FOR_KEY: waits}
            continue
        if _cycle_of(store, tid) != was["after"]:
            continue
        restored[tid] = {**task, PAUSED_FOR_KEY: waits, "paused_at": was["task"].get("paused_at"), "paused_until": None}
        store.update_task_state(tid, **{key: value for key, value in was["state"].items() if key != "entries"})
    return restored
