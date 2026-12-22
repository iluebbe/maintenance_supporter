"""Undo the last thing somebody did by voice — or a Complete in the panel.

Speech recognition mishears, and a matched name can be the wrong task. The
panel has a history editor for that; a voice satellite has nothing — the
answer "Completed 'Descale' on Kettle" is the first moment anyone learns
which task was hit. So every voice action that changes something remembers
the state it changed, and "undo that" puts it back. A one-tap Complete in
the panel or on a dashboard card is the same kind of slip (the wrong row,
a pocket tap), so the WebSocket completions remember theirs too, under the
person's own key — their toast offers Undo, and so does their voice.

What an undo covers, precisely:

* the task's own record in the Store — completion history, the cycle anchor,
  a postponement, the phase cursor, checklist ticks, adaptive learning;
* the entry fields a voice action writes: the rotation pointer and the notes;
* spare-part stock the action consumed or added — and, for a buy reminder,
  its link to the part and the price its purchase set; a buy reminder the
  purchase was booked on because none was open is removed again;
* a snooze;
* the sensor trigger's progress a completion or a skip reset (the runtime
  hours, the counter's baseline, the counted changes): the object reloads so
  its triggers count on from there. A pump at 180 of 200 hours read 0 after
  an undone mis-tap (bug audit 2026-10-17, T-9);
* what a completion changed on the object's other tasks (D#321): the task a
  failed result made due, the tasks it paused, and the tasks that started
  again because the one they waited for was done.

What it cannot take back, and does not pretend to: events that were fired
(automations already ran), notifications that were sent, an on-complete
action. What a trigger counted in the minutes between the action and its
undo is not kept. The reference-number counter is not rewound either, so a
later completion never reuses an undone entry's number.

One level, per person (the Home Assistant user, or the satellite that heard
it when there is no user), for ten minutes, in memory. If the task changed in
between — somebody completed it in the panel — the undo refuses rather than
overwrite that.

The one exception to "one level" is the panel's bulk Complete: its rows are
one action to the person who ticked them, and its toast had no Undo while a
single Complete, bulk labels and bulk archive all had one (browser
walkthrough 2026-12-13). Completions sent with the same ``batch`` mark are
kept together under the person's key, and ``task/undo`` with that mark takes
one of them back; the panel walks them newest first, so a part two rows drew
on goes back in the order it went out. A new bulk run replaces the last one.
"""

from __future__ import annotations

import copy
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import intent
from homeassistant.util import dt as dt_util

from ..const import CONF_PARTS, CONF_TASKS, DOMAIN, NOTIFICATION_MANAGER_KEY
from ..parts_runtime import (
    async_change_part_stock,
    async_set_part_restoring,
    async_untrack_part_stock,
    schedule_buy_task_reconcile,
)
from ..shopping_sync import schedule_resync
from .aggregate import get_object_entries, store_of, store_or_cached
from .entry_tasks import write_tasks
from .result_check import PAUSED_FOR_KEY
from .task_persist import async_delete_task

UNDO_WINDOW = timedelta(minutes=10)

_DATA_KEY = f"{DOMAIN}_voice_undo"
#: The person's last bulk Complete: ``{who: (batch mark, [records])}``.
_BATCH_KEY = f"{DOMAIN}_undo_batch"
#: A bulk run is as long as the list it was ticked in; a snapshot per row is
#: kept ten minutes, so the run is bounded all the same.
MAX_BATCH_RECORDS = 500

#: Store fields a voice action changes and an undo puts back. Not listed on
#: purpose: trigger_runtime (live sensor progress, put back but never
#: compared, see TRIGGER_RESETTING_KINDS), next_history_ref (never
#: renumber), todo_mirror (rows in another integration's list), the battery
#: low latch (follows the sensors).
TASK_FIELDS = (
    "last_performed",
    "last_planned_due",
    "planned_day",
    "due_override",
    "history",
    "adaptive_config",
    "phase_cursor",
    "checklist_progress",
    "battery_replacements",
)

#: Entry-level task fields a voice action writes.
STATIC_FIELDS = ("responsible_user_id", "notes")

#: Entry-level fields put back but not compared: the buy-task reconcile
#: detaches a completed reminder's part link in the background, a moment
#: after the action — compared, that read as "changed since" and the undo
#: was refused. Not put back, the reopened reminder had no link and the
#: reconcile created a second one (DRY audit 2026-10-12, BR5-A2).
RESTORE_ONLY_FIELDS = ("part_ref",)

#: D#321, what a completion can change on the object's OTHER tasks
#: (helpers/result_check): the cycle of a follow-up task a failed result
#: made due and of a task that started again (Store fields), and a pause
#: set or ended (entry fields; the completed task can be paused too).
OTHER_TASK_FIELDS = ("last_performed", "last_planned_due", "planned_day", "due_override")
PAUSE_FIELDS = ("paused_at", "paused_until", PAUSED_FOR_KEY)

#: The actions that reset the task's sensor triggers (they close the cycle).
TRIGGER_RESETTING_KINDS = frozenset({"completed", "skipped", "reading"})


@dataclass
class Snapshot:
    """The parts of the world one voice action can change."""

    entry_id: str
    task_id: str | None
    task: dict[str, Any] | None = None
    static: dict[str, Any] = field(default_factory=dict)
    snooze: dict[str, datetime] = field(default_factory=dict)
    stocks: dict[tuple[str, str], float | None] = field(default_factory=dict)
    # #208: a reusable part's used ones waiting to be ready again.
    piles: dict[tuple[str, str], float] = field(default_factory=dict)
    restore_only: dict[str, Any] = field(default_factory=dict)
    # #104 "when used": a buy reminder's paid price becomes its part's price.
    part_costs: dict[tuple[str, str], Any] = field(default_factory=dict)
    # #261: what is on order; a completed buy reminder closes it.
    orders: dict[tuple[str, str], Any] = field(default_factory=dict)
    # D#292: the expiry dates of the stock; never compared, put back with it.
    batches: dict[tuple[str, str], list[dict[str, Any]]] = field(default_factory=dict)
    # The triggers' progress before the action (T-9); never compared, it
    # moves with the sensors.
    trigger_runtime: Any = None
    # D#321: every task of the object: ``{"store": OTHER_TASK_FIELDS (empty
    # for the task itself, ``task`` has them), "entry": PAUSE_FIELDS}``.
    others: dict[str, dict[str, dict[str, Any]]] = field(default_factory=dict)


@dataclass
class UndoRecord:
    """One remembered voice action."""

    kind: str
    at: datetime
    before: Snapshot
    after: Snapshot
    speech: dict[str, Any]


def actor(intent_obj: intent.Intent) -> str:
    """Whose undo this is: the user, else the device that heard it."""
    context = getattr(intent_obj, "context", None)
    user_id = getattr(context, "user_id", None) if context else None
    if user_id:
        return f"user:{user_id}"
    satellite = getattr(intent_obj, "satellite_id", None)
    if satellite:
        return f"satellite:{satellite}"
    if intent_obj.device_id:
        return f"device:{intent_obj.device_id}"
    return "anonymous"


def capture(hass: HomeAssistant, entry_id: str, task_id: str | None) -> Snapshot:
    """Everything the coming action may change, copied."""
    snap = Snapshot(entry_id=entry_id, task_id=task_id)
    entry = hass.config_entries.async_get_entry(entry_id)
    # The Store the cache keeps while the object reloads, as the restore
    # reads it: without it the task read as gone for that second, nothing was
    # compared, and the undo took the stock back but not the completion
    # (review 2026-12-06, H6).
    store = store_or_cached(hass, entry) if entry is not None else None
    static: Any =(entry.data.get(CONF_TASKS) or {}).get(task_id) if entry is not None and task_id else None
    # A task that no longer exists (a buy task the restock retired) has no
    # record left to compare or restore — only its stock does.
    if task_id and isinstance(static, dict) and store is not None:
        state = store.get_task_state(task_id)
        snap.task = {key: copy.deepcopy(state.get(key)) for key in TASK_FIELDS}
        snap.static = {key: copy.deepcopy(static.get(key)) for key in STATIC_FIELDS}
        snap.restore_only = {key: copy.deepcopy(static.get(key)) for key in RESTORE_ONLY_FIELDS}
        snap.trigger_runtime = copy.deepcopy(state.get("trigger_runtime"))
        # D#321: a completion reaches the object's other tasks. The list is
        # one object's, and four dates and a pause each.
        for other_id, other in (entry.data.get(CONF_TASKS) or {}).items() if entry is not None else ():
            if not isinstance(other, dict):
                continue
            other_state = {} if other_id == task_id else store.get_task_state(other_id)
            snap.others[other_id] = {
                "store": {} if other_id == task_id else {key: other_state.get(key) for key in OTHER_TASK_FIELDS},
                "entry": {key: other.get(key) for key in PAUSE_FIELDS},
            }
    nm = hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
    if task_id and nm is not None:
        snap.snooze = dict(nm.task_snooze_state(entry_id, task_id))
    # Every tracked stock: a completion may consume from another object's
    # pool (#111), and the list is small.
    for ce in get_object_entries(hass):
        ce_store = store_or_cached(hass, ce)  # a pool owner mid-reload too (H6)
        if ce_store is None:
            continue
        for part_id, part in (ce.data.get(CONF_PARTS) or {}).items():
            snap.stocks[(ce.entry_id, part_id)] = ce_store.get_part_stock(part_id)
            snap.piles[(ce.entry_id, part_id)] = ce_store.get_part_restoring(part_id)
            snap.part_costs[(ce.entry_id, part_id)] = part.get("cost") if isinstance(part, dict) else None
            snap.orders[(ce.entry_id, part_id)] = ce_store.get_part_order(part_id)
            snap.batches[(ce.entry_id, part_id)] = ce_store.get_part_batches(part_id)
    return snap


def user_actor(user_id: str | None) -> str:
    """The undo key of a signed-in person — the key their voice uses too."""
    return f"user:{user_id}" if user_id else "anonymous"


def remember(
    hass: HomeAssistant,
    intent_obj: intent.Intent,
    kind: str,
    before: Snapshot,
    **speech: Any,
) -> None:
    """Record a finished voice action so its speaker can undo it."""
    remember_as(hass, actor(intent_obj), kind, before, **speech)


def remember_as(
    hass: HomeAssistant, who: str, kind: str, before: Snapshot, *, batch: str | None = None, **speech: Any
) -> bool:
    """Record a finished action under the undo key ``who`` — when it changed
    anything. A double tap the completion guard swallowed changed nothing:
    remembering it would let its Undo claim to take back a completion that is
    somebody else's (or the person's own previous one stays undoable).
    ``batch`` marks a row of a bulk run: kept with the run's other rows too
    (see :func:`peek_batch`)."""
    after = capture(hass, before.entry_id, before.task_id)
    if (after.task, after.static, after.snooze, after.stocks, after.piles) == (before.task, before.static, before.snooze, before.stocks, before.piles):
        return False
    record = UndoRecord(kind=kind, at=dt_util.utcnow(), before=before, after=after, speech=speech)
    hass.data.setdefault(_DATA_KEY, {})[who] = record
    if batch:
        runs: dict[str, tuple[str, list[UndoRecord]]] = hass.data.setdefault(_BATCH_KEY, {})
        held = runs.get(who)
        if held is None or held[0] != batch:
            held = runs[who] = (batch, [])
        if len(held[1]) < MAX_BATCH_RECORDS:
            held[1].append(record)
    return True


def peek_batch(hass: HomeAssistant, who: str, batch: str, entry_id: str, task_id: str) -> UndoRecord | None:
    """The record of one row of ``who``'s bulk run ``batch`` if it is still
    within the window (kept): the newest one for that task."""
    held: tuple[str, list[UndoRecord]] | None = hass.data.get(_BATCH_KEY, {}).get(who)
    if held is None or held[0] != batch:
        return None
    for record in reversed(held[1]):
        if record.before.entry_id == entry_id and record.before.task_id == task_id:
            return None if dt_util.utcnow() - record.at > UNDO_WINDOW else record
    return None


def forget(hass: HomeAssistant, who: str, record: UndoRecord) -> None:
    """Drop *record* wherever it is kept: an action is taken back once,
    whether its own toast, the bulk run's or the voice asks."""
    if hass.data.get(_DATA_KEY, {}).get(who) is record:
        del hass.data[_DATA_KEY][who]
    held: tuple[str, list[UndoRecord]] | None = hass.data.get(_BATCH_KEY, {}).get(who)
    if held is not None:
        held[1][:] = [kept for kept in held[1] if kept is not record]
        if not held[1]:
            del hass.data[_BATCH_KEY][who]


def peek_as(hass: HomeAssistant, who: str) -> UndoRecord | None:
    """``who``'s last action if it is still within the window (kept)."""
    record: UndoRecord | None = hass.data.get(_DATA_KEY, {}).get(who)
    if record is None or dt_util.utcnow() - record.at > UNDO_WINDOW:
        return None
    return record


def pop(hass: HomeAssistant, intent_obj: intent.Intent) -> UndoRecord | None:
    """The speaker's last action if it is still within the window (and forget it)."""
    return pop_as(hass, actor(intent_obj))


def pop_as(hass: HomeAssistant, who: str) -> UndoRecord | None:
    """``who``'s last action if it is still within the window (and forget it)."""
    record: UndoRecord | None = hass.data.get(_DATA_KEY, {}).get(who)
    if record is not None:
        forget(hass, who, record)
    if record is None or dt_util.utcnow() - record.at > UNDO_WINDOW:
        return None
    return record


def keep(hass: HomeAssistant, intent_obj: intent.Intent, record: UndoRecord) -> None:
    """Hand a record back that :func:`pop` took and the undo could not use
    yet; an action remembered in between stays the last one."""
    hass.data.setdefault(_DATA_KEY, {}).setdefault(actor(intent_obj), record)


def task_out_of_reach(hass: HomeAssistant, record: UndoRecord) -> bool:
    """Whether the action changed a task that cannot be put back now: its
    object is not loaded (disabled, failed, or still setting up after the
    wait). The restore skips a task without a coordinator, so the stock went
    back, the completion stayed and the answer said undone (review
    2026-12-06, H6). A record with nothing of a task to put back (a snooze,
    a purchase) needs no coordinator."""
    before, after = record.before, record.after
    if not before.task_id or before.task is None:
        return False
    if (before.task, before.static, before.restore_only) == (after.task, after.static, after.restore_only):
        return False
    entry = hass.config_entries.async_get_entry(before.entry_id)
    rd = getattr(entry, "runtime_data", None) if entry else None
    return getattr(rd, "coordinator", None) is None


def _changed_stocks(record: UndoRecord) -> dict[tuple[str, str], float | None]:
    return {
        key: record.before.stocks.get(key)
        for key, value in record.after.stocks.items()
        if record.before.stocks.get(key) != value
    }


def _changed_piles(record: UndoRecord) -> dict[tuple[str, str], float]:
    return {
        key: record.before.piles.get(key, 0)
        for key, value in record.after.piles.items()
        if record.before.piles.get(key, 0) != value
    }


def _changed_others(record: UndoRecord) -> list[str]:
    """The tasks of the object the action changed besides its own record
    (D#321), as far as they existed before it."""
    return [
        task_id
        for task_id, after in record.after.others.items()
        if task_id in record.before.others and record.before.others[task_id] != after
    ]


def unchanged_since(hass: HomeAssistant, record: UndoRecord) -> bool:
    """Whether everything the action touched still looks as it left it."""
    now = capture(hass, record.after.entry_id, record.after.task_id)
    if record.after.task is not None and now.task is not None:
        if now.task != record.after.task or now.static != record.after.static:
            return False
    # D#321: the follow-up task was done meanwhile, or somebody resumed a
    # task the completion paused: putting it back would undo their action.
    if any(now.others.get(task_id) != record.after.others[task_id] for task_id in _changed_others(record)):
        return False
    if now.snooze != record.after.snooze:
        return False
    return all(now.stocks.get(key) == record.after.stocks.get(key) for key in _changed_stocks(record)) and all(
        now.piles.get(key, 0) == record.after.piles.get(key, 0) for key in _changed_piles(record)
    )


async def async_restore(hass: HomeAssistant, record: UndoRecord) -> None:
    """Put back what *record*'s action changed."""
    before = record.before
    entry = hass.config_entries.async_get_entry(before.entry_id)
    rd = getattr(entry, "runtime_data", None) if entry else None
    coordinator = getattr(rd, "coordinator", None) if rd else None

    nm = hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
    if before.task_id and nm is not None and before.snooze != record.after.snooze:
        nm.restore_task_snooze_state(before.entry_id, before.task_id, before.snooze)

    # The task first: put back before the stock, a reopened buy reminder
    # carries its part link again when the stock change re-plans the buy
    # tasks — otherwise that re-plan created a second reminder.
    if coordinator is not None and before.task_id and before.task is not None:
        # D#321: the other tasks first, so the refresh the task's own
        # restore ends with reads them as they were.
        pauses_changed = await _async_restore_other_tasks(hass, entry, record)
        static = {**before.static, **before.restore_only}
        if before.task != record.after.task or static != {**record.after.static, **record.after.restore_only}:
            await coordinator.async_restore_task_fields(before.task_id, dict(before.task), static)
        reloading = await _async_restore_trigger_progress(hass, entry, record)
        if pauses_changed and not reloading and entry is not None:
            # A task paused again has triggers to take down, one that is no
            # longer paused needs its own: only a reload does that.
            hass.config_entries.async_schedule_reload(entry.entry_id)
    elif entry is not None and before.task_id and before.task is None and record.after.task is not None:
        # A task the action made: "bought …" with no buy reminder open books
        # the purchase on a new one. It goes, with the purchase's history
        # entry and spending (DRY audit 2026-10-30, BI6-A2).
        if await async_delete_task(hass, entry, before.task_id):
            hass.config_entries.async_schedule_reload(entry.entry_id)

    # The order a completed buy reminder closed (#261): the reminder is
    # open again and waits for the delivery, so the part is on order again
    # and off the shopping list (audit 2026-11-14, L9-3). Before the stock: its
    # booking re-plans the reminders, and with the order still missing it
    # removed the one just reopened, with its notes and its person (bug
    # audit 2026-12-22, C3).
    for (entry_id, part_id), order in before.orders.items():
        if record.after.orders.get((entry_id, part_id)) == order:
            continue
        part_entry = hass.config_entries.async_get_entry(entry_id)
        if part_entry is None:
            continue
        # Mid-reload too, like the stock above (P10-5).
        part_store = store_or_cached(hass, part_entry)
        if part_store is None:
            continue
        part_store.set_part_order(part_id, order)
        await part_store.async_save()
        schedule_buy_task_reconcile(hass, part_entry)
        schedule_resync(hass)

    # Stock and waiting pile (#208) go back in ONE booking through the one
    # stock writer: what is owned moves once, so the low / restocked edge
    # fires at most once and the buy tasks are re-planned once.
    stocks, piles = _changed_stocks(record), _changed_piles(record)
    for key in dict.fromkeys([*stocks, *piles]):
        entry_id, part_id = key
        part_entry = hass.config_entries.async_get_entry(entry_id)
        if part_entry is None:
            continue
        if key in stocks and stocks[key] is None:
            await async_untrack_part_stock(hass, part_entry, part_id)
        elif key in stocks:
            await async_change_part_stock(hass, part_entry, part_id, absolute=stocks[key], restoring=piles.get(key))
        else:
            await async_set_part_restoring(hass, part_entry, part_id, piles[key])
        # D#292: the dates the stock had. The booking above gave units back
        # without one, or took a purchase off the batch that expires first.
        # Through the Store the stock writer above reached: while the object
        # reloads (the undo itself asks for that when it removes a reminder)
        # the stock went back and the dates stayed those of the undone
        # purchase (bug review 2026-12-05, P10-5).
        if key in stocks and stocks[key] is not None:
            part_store = store_or_cached(hass, part_entry)
            if part_store is not None:
                part_store.set_part_batches(part_id, before.batches.get(key) or [])
                await part_store.async_save()

    # The price a buy reminder's purchase set (#104 "when used").
    for (entry_id, part_id), cost in before.part_costs.items():
        if record.after.part_costs.get((entry_id, part_id)) == cost:
            continue
        part_entry = hass.config_entries.async_get_entry(entry_id)
        parts = dict((part_entry.data.get(CONF_PARTS) or {}) if part_entry else {})
        part = parts.get(part_id)
        if part_entry is None or not isinstance(part, dict) or part.get("cost") == cost:
            continue
        parts[part_id] = {**part, "cost": cost} if cost is not None else {k: v for k, v in part.items() if k != "cost"}
        hass.config_entries.async_update_entry(part_entry, data={**part_entry.data, CONF_PARTS: parts})


async def _async_restore_other_tasks(hass: HomeAssistant, entry: Any, record: UndoRecord) -> bool:
    """Put the object's other tasks back as the action found them (D#321):
    the date of the task a failed result made due, the cycle of a task that
    started again, and every pause it set or ended. True when a pause
    changed (the caller reloads the object).

    Read and written in one go; the Store's save is the only await, last.
    """
    changed = _changed_others(record)
    if entry is None or not changed:
        return False
    store = store_or_cached(hass, entry)
    tasks = entry.data.get(CONF_TASKS) or {}
    repaused: dict[str, dict[str, Any]] = {}
    store_changed = False
    for task_id in changed:
        before, after = record.before.others[task_id], record.after.others[task_id]
        stored = tasks.get(task_id)
        if not isinstance(stored, dict):
            continue
        if store is not None and before["store"] != after["store"]:
            store.update_task_state(task_id, **before["store"])
            store_changed = True
        if before["entry"] != after["entry"]:
            task = dict(stored)
            paused = before["entry"].get("paused_at") is not None
            for key, value in before["entry"].items():
                # A pause is stored with its end, None for "no date"
                # (domain.tasks.async_pause_task): put back the same way.
                if value is None and not (paused and key == "paused_until"):
                    task.pop(key, None)
                else:
                    task[key] = value
            repaused[task_id] = task
    if repaused:
        write_tasks(hass, entry, repaused)
    if store is not None and store_changed:
        await store.async_save()
    return bool(repaused)


async def _async_restore_trigger_progress(hass: HomeAssistant, entry: Any, record: UndoRecord) -> bool:
    """The trigger progress the undone completion or skip reset (T-9).

    The live triggers hold their count in memory, so the object reloads
    and they read it back from the Store. True when it asked for that
    reload.
    """
    before = record.before
    if record.kind not in TRIGGER_RESETTING_KINDS or entry is None or before.task_id is None:
        return False
    static = (entry.data.get(CONF_TASKS) or {}).get(before.task_id) or {}
    store = store_of(entry)
    if not isinstance(static.get("trigger_config"), dict) or store is None:
        return False
    if store.get_task_state(before.task_id).get("trigger_runtime") == before.trigger_runtime:
        return False
    store.update_task_state(before.task_id, trigger_runtime=copy.deepcopy(before.trigger_runtime))
    await store.async_save()
    hass.config_entries.async_schedule_reload(entry.entry_id)
    return True
