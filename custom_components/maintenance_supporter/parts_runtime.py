"""Spare-parts runtime — the hass-aware driver around helpers/parts.py.

Owns the mutations (consume on completion, a use outside a task, a purchase,
restock, manual adjust, a reusable part ready again) and applies the declarative buy-task reconcile to
the entry. The pure rules live in
:mod:`helpers.parts`; this module only wires them to the Store, the ConfigEntry
and the event bus.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Mapping, Sequence
from datetime import date, datetime, time, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util import dt as dt_util

from .const import (
    BATTERY_FLEET_TASK_FLAG,
    CONF_CURRENCY_DECIMALS,
    CONF_OBJECT,
    CONF_PART_SEARCH_URL_TEMPLATE,
    CONF_PARTS,
    CONF_TASK_CONSUMES_PARTS,
    CONF_TASKS,
    DOMAIN,
    EVENT_PART_EXPIRED,
    EVENT_PART_EXPIRING,
    EVENT_PART_RESTOCKED,
    EVENT_PART_STOCK_LOW,
    EVENT_PART_STOCK_OUT,
    MAX_COST,
    MAX_INTERVAL_DAYS,
    MAX_TASKS_PER_OBJECT,
)
from .helpers.aggregate import object_name as _object_name
from .helpers.aggregate import store_of, store_or_cached
from .helpers.completion_requirements import missing_completion_fields
from .helpers.entry_tasks import ArchivedObjectError, task_room
from .helpers.global_options import global_option
from .helpers.i18n import normalize_language
from .helpers.issues import broken_part_link_issue_id
from .helpers.numbers import is_number
from .helpers.parts import (
    PART_EXPIRY_WARNING_DAYS,
    PART_REF_FIELD,
    POOL_IN_USE_FIELD,
    RENAMED_FIELDS,
    batch_expiry,
    build_buy_task,
    buy_task_part_id,
    is_open_buy_task,
    iter_part_links,
    on_hand,
    packages_bought,
    reconcile_buy_tasks,
    restock_units,
    round_qty,
    stock_transition,
    unit_price,
)
from .helpers.phases import effective_field
from .helpers.rounding import round2
from .helpers.shared_parts import borrowed_part_ids, live_parts
from .helpers.task_persist import async_delete_task, async_persist_task
from .shopping_sync import schedule_resync

_LOGGER = logging.getLogger(__name__)

_TRANSITION_EVENTS = {
    "low": EVENT_PART_STOCK_LOW,
    "out": EVENT_PART_STOCK_OUT,
    "restocked": EVENT_PART_RESTOCKED,
}

# Dispatcher signal fired after any stock change — the parts sensors listen.
SIGNAL_PARTS_UPDATED = f"{DOMAIN}_parts_updated"


def resolve_part_link(
    hass: HomeAssistant,
    entry: ConfigEntry,
    link: Mapping[str, Any],
    *,
    link_owners: dict[str, str] | None = None,
) -> tuple[ConfigEntry | None, dict[str, Any] | None, Any]:
    """Resolve a task→part link to ``(owner_entry, part, store)``.

    The owner is the link's ``entry_id`` (#111 pooled link), a
    ``link_owners`` fallback (part_id → entry_id, derived from the task's
    consumes_parts), or the task's own entry. Any element can be None when
    that leg is broken — what a broken link MEANS (repair issue, silent
    skip, raw-id name fallback) stays the caller's business, which is
    exactly where the three hand-copied resolvers had drifted.
    """
    part_id = str(link.get("part_id") or "")
    owner_id = str(link.get("entry_id") or "").strip() or (link_owners or {}).get(part_id) or entry.entry_id
    owner = entry if owner_id == entry.entry_id else hass.config_entries.async_get_entry(owner_id)
    if owner is None:
        return None, None, None
    part = (owner.data.get(CONF_PARTS) or {}).get(part_id)
    return owner, part, store_or_cached(hass, owner)


def part_link_name(hass: HomeAssistant, entry: ConfigEntry, link: Mapping[str, Any]) -> str:
    """Display name for a link's part, falling back to the raw part id."""
    _owner, part, _store = resolve_part_link(hass, entry, link)
    name = (part or {}).get("name")
    return str(name) if name else str(link.get("part_id"))


def _fire_transition(
    hass: HomeAssistant,
    entry: ConfigEntry,
    part: dict[str, Any],
    stock: float | None,
    transition: str | None,
) -> None:
    event = _TRANSITION_EVENTS.get(transition or "")
    if event is None:
        return
    obj = entry.data.get(CONF_OBJECT, {})
    hass.bus.async_fire(
        event,
        {
            "entry_id": entry.entry_id,
            "object_id": obj.get("id", ""),
            "object_name": _object_name(entry),
            "part_id": part["id"],
            "part_name": part.get("name", ""),
            "stock": stock,
            "reorder_threshold": part.get("reorder_threshold"),
        },
    )


def _owned(store: Any, part: dict[str, Any], stock: float | None = None) -> float | None:
    """The part's on-hand count (stock, plus the waiting pile of a reusable
    part, #208) — what the low / out / restocked edges compare."""
    pid = part["id"]
    return on_hand(part, store.get_part_stock(pid) if stock is None else stock, store.get_part_restoring(pid))


def _receive_order(store: Any, part: Mapping[str, Any], units: float) -> None:
    """#261: what arrived comes off the part's open order, and the order is
    closed once all of it is here. A first parcel of two closed the whole
    order, and the rest was no longer expected."""
    part_id = part["id"]
    order = store.get_part_order(part_id)
    if order is None:
        return
    left = round_qty(restock_units(part, order.get("quantity")) - units)
    if left <= 0:
        store.set_part_order(part_id, None)
        return
    # The order counts packages for a part bought in packages.
    size = part.get("package_size")
    store.set_part_order(part_id, {**order, "quantity": round_qty(left / float(size)) if size else left})


def _end_order_wait(store: Any, entry: ConfigEntry, part_id: str, order: Mapping[str, Any]) -> None:
    """The wait for the delivery is over: the part's reminder is due again.
    Only the wait the order set: a day the user postponed it to stays.
    The cancel did this; a delivery booked by a restock closed the order
    and left a part that was still low hidden until the day the parcel
    had been expected (audit 2026-11-14, S9-9)."""
    task_id = open_buy_task_id(entry, part_id)
    if task_id is not None and order.get("expected") and store.get_task_state(task_id).get("due_override") == order["expected"]:
        store.update_task_state(task_id, due_override=None)


def ordered_packages(entry: ConfigEntry, task_data: Mapping[str, Any]) -> float | None:
    """What the buy reminder's part has on order, in packages: the amount
    its completion books when none is given. A reminder completed from
    the phone, the to-do list, a button or by voice booked the part's
    usual restock amount, 5 for an order of 2, and closed the order
    (audit 2026-11-14, S9-2). None without an open order."""
    return packages_on_order(entry, buy_task_part_id(task_data))


def packages_on_order(entry: ConfigEntry, part_id: str | None) -> float | None:
    """What the part has on order, in packages; None without an open order."""
    store = store_of(entry)
    order = store.get_part_order(part_id) if store is not None and part_id else None
    quantity = order.get("quantity") if order else None
    return float(quantity) if is_number(quantity) and quantity > 0 else None


def _order_expected(store: Any, part_id: str | None) -> date | None:
    """The delivery day of the part's open order, if it names one."""
    order = store.get_part_order(part_id) if part_id else None
    raw = order.get("expected") if order else None
    try:
        return date.fromisoformat(raw) if isinstance(raw, str) else None
    except ValueError:
        return None


def _book_use(store: Any, part: dict[str, Any], qty: float, *, keeps_used: bool = True) -> tuple[float | None, float | None] | None:
    """Book ``qty`` of a part as used (positive) or given back (negative).

    The stock goes down (up); a reusable part's used ones are not gone but
    wait to be ready again (#208), so its pile goes up (down) by as much.
    Returns the on-hand count before and after, None for an untracked part
    (catalog-only: nothing to book). The one booking behind completions,
    history edits and the battery fleet.

    What the stock cannot cover came off a reusable part's waiting pile: it
    was made ready (charged, sharpened) and never marked so. Growing the pile
    by the full quantity anyway made a use add to what is owned, without limit
    while nobody pressed *ready again* (bug audit 2026-10-17, S-2).
    ``keeps_used`` False: the ones taken out are another part (D#213, other
    cells went in), so this part's pile only gives.
    """
    pid = part["id"]
    old = store.get_part_stock(pid)
    if old is None:
        return None
    before = _owned(store, part, old)
    if part.get("reuse") and qty < 0:
        # A reusable one given back comes out of the waiting pile. One made
        # ready again since is in the stock already: added once more, it was
        # owned twice (bug audit 2026-10-16, S6).
        pile = store.get_part_restoring(pid)
        back = min(-qty, pile)
        store.set_part_stock(pid, old + back)
        store.set_part_restoring(pid, pile - back)
        return before, _owned(store, part)
    taken = min(qty, old)
    store.set_part_stock(pid, old - taken)
    if part.get("reuse"):
        pile = store.get_part_restoring(pid)
        pile -= min(qty - taken, pile)
        store.set_part_restoring(pid, pile + qty if keeps_used else pile)
    return before, _owned(store, part)


def _use_edge(part: Mapping[str, Any], qty: float, booked: tuple[float | None, float | None]) -> str | None:
    """The edge a booked use crossed (:func:`stock_transition`), for its
    event. A use is no restock. Used ones of a reusable part that nobody
    had counted go onto the waiting pile, so what is owned can rise on a
    use (two cells swapped at 0 in stock, 0 waiting: 2 waiting), and when
    that crossed the reorder threshold, an automation on the restocked
    event heard of a purchase that never was (review 2026-12-06, follow-up
    T4). The count itself stands, and with it the buy reminder's end: the
    household owns those cells. A use taken back (a negative quantity) is
    stock that returns and keeps its event."""
    edge = stock_transition(part, *booked)
    return None if qty > 0 and edge == "restocked" else edge


def _signal_parts_updated(hass: HomeAssistant, entry: ConfigEntry) -> None:
    async_dispatcher_send(hass, SIGNAL_PARTS_UPDATED, entry.entry_id)


async def async_change_part_stock(
    hass: HomeAssistant,
    entry: ConfigEntry,
    part_id: str,
    *,
    delta: float | None = None,
    absolute: float | None = None,
    use: bool = False,
    keeps_used: bool = True,
    restoring: float | None = None,
    delivery: bool = True,
) -> float | None:
    """Change one part's stock (clamped at 0), fire the edge event, save.

    Returns the new stock, or None when the part is unknown / untracked with a
    pure delta (a delta on an untracked part starts tracking from 0 so a first
    "restock" works naturally). Schedules the buy-task reconcile.

    ``use``: the delta is items going into service (negative) — booked like a
    completion's parts (:func:`_book_use`), so a reusable part's used ones
    wait to be ready again (#208); an untracked part is left untracked.
    ``keeps_used`` False: the ones taken out are another part
    (:func:`_book_use`).

    ``delivery`` False: a positive delta is a booking taken back, not a
    parcel, so an open order stays as it is (review 2026-12-06, M6).

    ``restoring``: set a reusable part's waiting pile in the same booking
    (after the stock, which a first count creates), so what is owned moves
    once and fires at most one edge: the part form and undo set both.
    """
    part = (entry.data.get(CONF_PARTS) or {}).get(part_id)
    store = store_or_cached(hass, entry)
    if part is None or store is None:
        return None
    if use:
        booked = _book_use(store, part, -float(delta or 0), keeps_used=keeps_used)
        if booked is None:
            return None
        edge = _use_edge(part, -float(delta or 0), booked)
    else:
        old_owned = _owned(store, part)
        old = store.get_part_stock(part_id)
        if absolute is not None:
            target = max(0.0, float(absolute))
        else:
            target = max(0.0, (old or 0) + float(delta or 0))
        store.set_part_stock(part_id, target)
        # #261: a restock is a delivery; what arrived is no longer on order.
        if delivery and absolute is None and float(delta or 0) > 0:
            order = store.get_part_order(part_id)
            _receive_order(store, part, float(delta or 0))
            if order is not None and store.get_part_order(part_id) is None:
                _end_order_wait(store, entry, part_id, order)
        if restoring is not None:
            store.set_part_restoring(part_id, restoring)
        edge = stock_transition(part, old_owned, _owned(store, part))
    new: float | None = store.get_part_stock(part_id)
    # Immediate save: part CRUD and the buy-task reconcile may reload the entry
    # right after, which re-reads the store from disk — a debounced save would
    # silently lose the stock write across that reload.
    await store.async_save()
    _fire_transition(hass, entry, part, new, edge)
    _signal_parts_updated(hass, entry)
    schedule_buy_task_reconcile(hass, entry)
    return new


async def async_check_part_expiry(
    hass: HomeAssistant, entries: Sequence[ConfigEntry], *, today: date | None = None
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """The morning's look at the dated stock (D#292).

    What is past its date comes off the stock. It may still sit on the shelf,
    but it is of no use, and the count is what the low mark, the buy
    reminder and "is there enough for this task" read. Booked through the
    one stock writer, so the low edge fires and the reminder is planned as
    for any other use; the earliest dates leave first, which are these.

    What reaches its date within PART_EXPIRY_WARNING_DAYS is announced once
    per date (the batch remembers it).

    Returns ``(expiring, expired)``, each a list of ``{entry_id, object_name,
    part_id, part_name, unit, quantity, expires}``; the same facts go out as
    ``maintenance_supporter_part_expiring`` / ``_part_expired`` events.
    """
    today = today or dt_util.now().date()
    day = today.isoformat()
    soon = (today + timedelta(days=PART_EXPIRY_WARNING_DAYS)).isoformat()
    expiring: list[dict[str, Any]] = []
    expired: list[dict[str, Any]] = []

    for entry in entries:
        store = store_of(entry)
        if store is None:
            continue
        obj = entry.data.get(CONF_OBJECT, {})

        def row(part: Mapping[str, Any], batch: Mapping[str, Any], entry: ConfigEntry = entry, obj: Mapping[str, Any] = obj) -> dict[str, Any]:
            return {
                "entry_id": entry.entry_id,
                "object_id": obj.get("id", ""),
                "object_name": _object_name(entry),
                "part_id": part["id"],
                "part_name": part.get("name", ""),
                "unit": part.get("unit") or None,
                "quantity": batch["quantity"],
                "expires": batch["expires"],
            }

        # Only a shelf still in use: a replaced object keeps a copy of what
        # it handed on, and both were announced and booked off (bug review
        # 2026-12-05, P10-1).
        for part_id, part in live_parts(hass, entry).items():
            batches = store.get_part_batches(part_id)
            if not batches:
                continue
            # A reusable part has no expiry dates (helpers/parts.batch_expiry).
            # One that was made reusable on 2.126.0, or by the battery fleet's
            # part merge, still holds the dates of what was bought before:
            # they go here without a word, nothing is announced and nothing
            # comes off the stock (bug review 2026-12-05, P10-6).
            if part.get("reuse"):
                store.set_part_batches(part_id, [])
                await store.async_save()
                _signal_parts_updated(hass, entry)
                continue
            gone = [b for b in batches if b["expires"] < day]
            if gone:
                await async_change_part_stock(hass, entry, part_id, delta=-sum(float(b["quantity"]) for b in gone))
                for batch in gone:
                    expired.append(row(part, batch))
                    hass.bus.async_fire(EVENT_PART_EXPIRED, {**expired[-1], "stock": store.get_part_stock(part_id)})
                batches = store.get_part_batches(part_id)
            due = [b for b in batches if b["expires"] <= soon and not b.get("warned")]
            if due:
                store.mark_part_batches_warned(part_id, {str(b["expires"]) for b in due})
                await store.async_save()
                for batch in due:
                    expiring.append(row(part, batch))
                    hass.bus.async_fire(EVENT_PART_EXPIRING, {**expiring[-1], "stock": store.get_part_stock(part_id)})
                _signal_parts_updated(hass, entry)
    return expiring, expired


async def async_untrack_part_stock(hass: HomeAssistant, entry: ConfigEntry, part_id: str) -> None:
    """Stop counting a part (catalog-only): its stock and waiting pile go,
    and the buy tasks are re-planned."""
    store = store_or_cached(hass, entry)
    if store is None:
        return
    store.set_part_stock(part_id, None)
    await store.async_save()
    _signal_parts_updated(hass, entry)
    schedule_buy_task_reconcile(hass, entry)


async def async_handle_completion_parts(
    hass: HomeAssistant,
    entry: ConfigEntry,
    task_data: Mapping[str, Any],
    *,
    restock_quantity: float | None = None,
    used_parts: Sequence[Mapping[str, Any]] | None = None,
    restock_expires: date | None = None,
    restock_day: date | None = None,
    restock_undated: bool = False,
) -> None:
    """Completion-side part effects: consume linked parts / restock a buy task.

    ``restock_expires`` (D#292) is the date on the package of what a buy
    task brought in; without one the part's shelf life counts from
    ``restock_day`` (the day it was bought, today when left out), unless
    ``restock_undated`` says this purchase has no date at all.

    Called from the coordinator's complete path with the (pre-completion) task
    dict. Consumption only tracks parts that HAVE a tracked stock; a buy task
    (carrying ``part_ref``) restocks its part by ``restock_quantity`` (dialog
    override) or the part's configured default (min 1). Best-effort by design:
    a broken part link must never block the completion itself.
    """
    parts = entry.data.get(CONF_PARTS) or {}
    store = store_of(entry)
    if store is None:
        return
    changed = False

    ref = task_data.get(PART_REF_FIELD)
    if isinstance(ref, dict) and ref.get("part_id") in parts:
        part = parts[ref["part_id"]]
        # Packages bought × package size (#98 follow-up); without a package
        # size one package is one unit.
        qty = restock_units(part, restock_quantity)
        old_owned = _owned(store, part)
        new = max(0, (store.get_part_stock(part["id"]) or 0) + qty)
        store.set_part_stock(part["id"], new)
        # D#292: what came in keeps until its date.
        expires = batch_expiry(part, restock_day or dt_util.now().date(), restock_expires, undated=restock_undated)
        if expires is not None:
            store.add_part_batch(part["id"], qty, expires.isoformat())
        # #261: the completed reminder is the receipt of what was on order.
        store.set_part_order(part["id"], None)
        _fire_transition(hass, entry, part, new, stock_transition(part, old_owned, _owned(store, part)))
        changed = True

    # #99: an explicit per-completion selection REPLACES the fixed links —
    # including the empty selection ("nothing used this time"). None keeps the
    # automatic consumes_parts behaviour — phase-aware (#139): the phase
    # currently due may override which parts a completion consumes.
    # #181: the battery fleet task consumes per DEVICE (Battery Notes quantity,
    # in ``async_mark_replaced`` / ``async_record_replacement``); a task-level
    # link on it would be charged again on every fleet completion, so the
    # automatic links are ignored there. An explicit selection still applies.
    # Any: the links come from storage or a completion request — each one is
    # shape-checked below.
    links: Sequence[Any]
    if used_parts is not None:
        links = used_parts
    elif task_data.get(BATTERY_FLEET_TASK_FLAG):
        links = []
    else:
        links = effective_field(task_data, CONF_TASK_CONSUMES_PARTS) or []
    # #111: a link may name another object's pool. Every touched entry has its
    # own parts dict and its own Store, so collect them per entry and save each.
    touched: dict[str, tuple[ConfigEntry, Any]] = {}
    if changed:
        touched[entry.entry_id] = (entry, store)
    broken: list[str] = []

    for link in links:
        if not isinstance(link, dict):
            continue
        target_entry, part, target_store = resolve_part_link(hass, entry, link)
        if target_entry is None or target_store is None or part is None:
            # The pool is gone (owner deleted, its store unavailable, or the
            # part removed from it). Silence here would record a completion
            # that consumed nothing and tell nobody — surface it instead.
            broken.append(str(link.get("part_id") or "?"))
            continue
        used = float(link.get("quantity", 1) or 1)
        booked = _book_use(target_store, part, used)
        if booked is None:
            continue  # catalog-only part — nothing to decrement
        _fire_transition(hass, target_entry, part, target_store.get_part_stock(part["id"]), _use_edge(part, used, booked))
        touched[target_entry.entry_id] = (target_entry, target_store)
        changed = True

    if broken:
        _raise_broken_link_issue(hass, entry, broken)

    for target_entry, target_store in touched.values():
        await target_store.async_save()  # reconcile may reload — see async_change_part_stock
        _signal_parts_updated(hass, target_entry)
        schedule_buy_task_reconcile(hass, target_entry)


async def async_apply_history_parts_edit(
    hass: HomeAssistant,
    entry: ConfigEntry,
    task_data: dict[str, Any],
    old_used: list[dict[str, Any]],
    new_used: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Reconcile stock for an edited history entry's parts (#130).

    :func:`apply_history_parts_edit` + :func:`async_commit_parts_edit` in
    one call; returns the enriched list to store on the entry.
    """
    enriched, touched = apply_history_parts_edit(hass, entry, task_data, old_used, new_used)
    await async_commit_parts_edit(hass, touched)
    return enriched


async def async_commit_parts_edit(hass: HomeAssistant, touched: list[tuple[ConfigEntry, Any]]) -> None:
    """Save the Stores :func:`apply_history_parts_edit` changed, signal the
    parts sensors and reconcile the buy tasks."""
    for owner, store in touched:
        await store.async_save()
        _signal_parts_updated(hass, owner)
        schedule_buy_task_reconcile(hass, owner)


def apply_history_parts_edit(
    hass: HomeAssistant,
    entry: ConfigEntry,
    task_data: dict[str, Any],
    old_used: list[dict[str, Any]],
    new_used: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[tuple[ConfigEntry, Any]]]:
    """The synchronous half of a history entry's parts edit (#130).

    Applies the per-part difference between the entry's previous and new
    ``used_parts`` to the owning stocks (consuming more decrements, reducing
    a quantity returns the difference) and returns the enriched list to store
    on the entry (``{part_id, name, quantity}`` + ``entry_id`` for pooled
    parts) plus the touched ``(entry, store)`` pairs for
    :func:`async_commit_parts_edit`. Owner resolution per part: an explicit
    ``entry_id`` on the link, else the task's ``consumes_parts`` link for
    that part (#111 pools), else the object's own catalog. Best-effort like
    the completion path — a vanished part skips its stock math but stays
    recorded by name.

    Synchronous on purpose: the history edit applies the delta and writes
    the entry in one go, so the delta is computed from the entry as it is
    stored at that moment and a vanished entry is refused BEFORE any stock
    moved (bug audit 2026-09-27).
    """
    # Phase links name pools too (a phase may consume another object's part).
    link_owners: dict[str, str] = {}
    for link in iter_part_links(task_data):
        if link.get("part_id") and link.get("entry_id"):
            link_owners[str(link["part_id"])] = str(link["entry_id"])

    def resolve(link: dict[str, Any]) -> tuple[ConfigEntry, dict[str, Any], Any] | None:
        owner, part, store = resolve_part_link(hass, entry, link, link_owners=link_owners)
        if owner is None or part is None or store is None:
            return None
        return owner, part, store

    def quantities(links: list[dict[str, Any]]) -> dict[str, float]:
        out: dict[str, float] = {}
        for link in links:
            if isinstance(link, dict) and link.get("part_id"):
                out[str(link["part_id"])] = out.get(str(link["part_id"]), 0.0) + float(link.get("quantity", 1) or 1)
        return out

    old_q = quantities(old_used)
    new_q = quantities(new_used)
    by_id = {str(link["part_id"]): link for link in new_used if isinstance(link, dict) and link.get("part_id")}
    for link in old_used:
        if isinstance(link, dict) and link.get("part_id"):
            by_id.setdefault(str(link["part_id"]), link)

    touched: dict[str, tuple[ConfigEntry, Any]] = {}
    for part_id in set(old_q) | set(new_q):
        delta = new_q.get(part_id, 0.0) - old_q.get(part_id, 0.0)
        if delta == 0:
            continue
        resolved = resolve(by_id.get(part_id) or {"part_id": part_id})
        if resolved is None:
            continue
        owner, part, store = resolved
        moved = _book_use(store, part, delta)
        if moved is None:
            continue  # catalog-only part — nothing to adjust
        _fire_transition(hass, owner, part, store.get_part_stock(part["id"]), _use_edge(part, delta, moved))
        touched[owner.entry_id] = (owner, store)

    # #104: a part already on the entry keeps the price it was booked at; one
    # added by the edit is valued at today's price.
    booked = {
        str(link["part_id"]): link["unit_cost"]
        for link in old_used
        if isinstance(link, dict) and link.get("part_id") and isinstance(link.get("unit_cost"), (int, float))
    }
    enriched: list[dict[str, Any]] = []
    for link in new_used:
        if not isinstance(link, dict) or not link.get("part_id"):
            continue
        resolved = resolve(link)
        name = resolved[1].get("name") if resolved else link.get("name")
        item: dict[str, Any] = {
            "part_id": str(link["part_id"]),
            "name": name or str(link["part_id"]),
            "quantity": float(link.get("quantity", 1) or 1),
        }
        if resolved and resolved[0].entry_id != entry.entry_id:
            item["entry_id"] = resolved[0].entry_id
        price = booked.get(item["part_id"])
        if price is None and resolved:
            price = unit_price(resolved[1])
        if price is not None:
            item["unit_cost"] = price
        enriched.append(item)
    return enriched, list(touched.values())


async def async_part_use(
    hass: HomeAssistant,
    entry: ConfigEntry,
    part_id: str,
    quantity: float | None = None,
) -> dict[str, float] | None:
    """Items of a part used outside a task (#226): the washer fluid topped
    up between two oil changes, a cell for the kitchen scale. Booked like a
    completion's parts (:func:`_book_use`), so a reusable part's used ones
    wait to be ready again and the low / out edges and the buy reminder
    follow. Valued nowhere: there is no completion to book a price on.
    ``quantity`` defaults to one. None for an unknown or untracked part
    (catalog-only: nothing to count down)."""
    part = (entry.data.get(CONF_PARTS) or {}).get(part_id)
    store = store_of(entry)
    if part is None or store is None or store.get_part_stock(part_id) is None:
        return None
    qty = 1.0 if quantity is None else max(0.0, float(quantity))
    stock = await async_change_part_stock(hass, entry, part_id, delta=-qty, use=True)
    return {"stock": stock or 0, "restoring": store.get_part_restoring(part_id)}


def disable_buy_reminder(hass: HomeAssistant, entry: ConfigEntry, task: Mapping[str, Any]) -> bool:
    """#247: turn off the automatic buy reminder of the part ``task`` is the
    buy task of. Deleted on its own, a buy task comes back at the next
    reconcile while its part stays low, so the delete dialog offers this with
    it. False when ``task`` is no buy task, or its part is gone or already off.
    The shopping list mirror drops the part's row on its next pass."""
    part_id = buy_task_part_id(task)
    parts = dict(entry.data.get(CONF_PARTS) or {})
    part = parts.get(part_id) if part_id else None
    if part_id is None or part is None or not part.get("auto_buy_task"):
        return False
    parts[part_id] = {**part, "auto_buy_task": False}
    hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_PARTS: parts})
    schedule_resync(hass)
    return True


def open_buy_task_id(entry: ConfigEntry, part_id: str) -> str | None:
    """The part's buy reminder still to do, if there is one."""
    store = store_of(entry)
    if store is None:
        return None
    obj = entry.data.get(CONF_OBJECT) or {}
    return next(
        (
            str(tid)
            for tid, td in (entry.data.get(CONF_TASKS) or {}).items()
            if buy_task_part_id(td) == part_id and is_open_buy_task(td, obj, store.get_last_performed(tid))
        ),
        None,
    )


def purchase_refusal(
    hass: HomeAssistant,
    entry: ConfigEntry,
    part_id: str,
    *,
    quantity: float | None = None,
    unit_price: float | None = None,
    cost: float | None = None,
    day: date | None = None,
    new_reminders: int = 0,
) -> ServiceValidationError | None:
    """What :func:`async_part_purchase` refuses a purchase with, before
    anything is booked, or None: an archived object (unless live objects
    still draw on its pool, #111), a day in the future, a total above what
    one completion books, and a new buy reminder for an object that holds
    the most tasks it may. The ``part_purchase`` service checks every part
    with it before it books any (DRY audit 2026-10-30, BI6-B3), counting the
    ``new_reminders`` its earlier parts create on the same object."""
    part = (entry.data.get(CONF_PARTS) or {}).get(part_id)
    if part is None or store_of(entry) is None:
        return None
    if (entry.data.get(CONF_OBJECT) or {}).get("archived_at") is not None and part_id not in live_parts(hass, entry):
        return ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="part_owner_archived",
            translation_placeholders={"object_name": _object_name(entry)},
        )
    if day is not None and day > dt_util.now().date():
        return ServiceValidationError(translation_domain=DOMAIN, translation_key="date_in_future")
    if cost is None and unit_price is not None:
        cost = round2(float(unit_price) * packages_bought(part, quantity))
    if cost is not None and cost > MAX_COST:
        # Booked anyway, the history editor refused the entry later and an
        # import dropped its cost (BI6-A6).
        return ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="purchase_cost_too_high",
            translation_placeholders={"max": str(MAX_COST)},
        )
    if open_buy_task_id(entry, part_id) is None and task_room(entry.data.get(CONF_TASKS)) <= new_reminders:
        return ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="task_limit",
            translation_placeholders={"max": str(MAX_TASKS_PER_OBJECT)},
        )
    return None


def open_reminder_refusal(
    entry: ConfigEntry, part_id: str, *, notes: str | None, with_cost: bool, completed_by: str | None
) -> ServiceValidationError | None:
    """Why the completion of the part's open buy reminder would be refused
    from a surface that brings only these answers (a service call; a price
    is a cost): details it demands (a photo, a note) or a tag scan; None
    without an open reminder. The rules of ``complete_maintenance`` — a
    multi-part purchase asks before it books its first part (bug audit
    2026-11-08, P8-5)."""
    task_id = open_buy_task_id(entry, part_id)
    task = (entry.data.get(CONF_TASKS) or {}).get(task_id) if task_id is not None else None
    if not task:
        return None
    name = str(task.get("name", task_id))
    missing = missing_completion_fields(task, notes=notes, cost=0.0 if with_cost else None, completed_by=completed_by)
    if missing:
        return ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="completion_details_required",
            translation_placeholders={"task_name": name, "fields": ", ".join(missing)},
        )
    if task.get("require_tag_scan"):
        return ServiceValidationError(translation_domain=DOMAIN, translation_key="tag_scan_required", translation_placeholders={"task_name": name})
    return None


def part_counted(entry: ConfigEntry, part_id: str) -> bool:
    """Whether the part's stock is tracked: what a use counts down."""
    store = store_of(entry)
    return store is not None and store.get_part_stock(part_id) is not None


def part_reusable(entry: ConfigEntry, part_id: str) -> bool:
    """A tracked reusable part (#208): what ready-again and dispose move."""
    part = (entry.data.get(CONF_PARTS) or {}).get(part_id)
    return part is not None and bool(part.get("reuse")) and part_counted(entry, part_id)


async def async_part_purchase(
    hass: HomeAssistant,
    entry: ConfigEntry,
    part_id: str,
    *,
    quantity: float | None = None,
    unit_price: float | None = None,
    cost: float | None = None,
    day: date | None = None,
    notes: str | None = None,
    completed_by: str | None = None,
    source: str = "panel",
    unattended: bool = False,
    expires: date | None = None,
    undated: bool = False,
) -> dict[str, Any] | None:
    """Spare parts bought (#238), at any time: on sale before the reorder
    threshold is reached, with what was paid and when.

    Booked as the completion of the part's buy reminder, the open one or a
    new one created for it, so a purchase lands where a completed reminder's
    always has: the stock, the spending (a part that counts when used takes
    the price instead), the budget, the area report, the history. A part that
    is no longer low keeps the done reminder as a plain one-off, as before.

    ``quantity`` counts what was bought: packages when the part has a package
    size, else units; the part's restock amount when left out. ``unit_price``
    is per package (per unit without a package size), ``cost`` the total;
    with neither nothing is booked as spending. ``day`` backdates it.
    ``unattended``: a surface that cannot ask for anything (voice), see
    ``complete_maintenance``.

    None for an unknown part. Raises ServiceValidationError, before anything
    is booked, for an archived object (unless live objects still draw on
    its pool, #111), a day in the future, a total above what one
    completion books and an object that holds the most tasks it may. The
    service and the WebSocket command each refused the date in their own
    words, and nothing here did: the buy reminder was created before the
    completion refused (DRY audit 2026-10-30, BI6-B4/A10)."""
    part = (entry.data.get(CONF_PARTS) or {}).get(part_id)
    store = store_of(entry)
    if part is None or store is None:
        return None
    refusal = purchase_refusal(hass, entry, part_id, quantity=quantity, unit_price=unit_price, cost=cost, day=day)
    if refusal is not None:
        raise refusal
    obj = entry.data.get(CONF_OBJECT) or {}
    packages = packages_bought(part, quantity)
    if cost is None and unit_price is not None:
        cost = round2(float(unit_price) * packages)
    completed_at: datetime | None = None
    if day is not None and day != dt_util.now().date():
        # Noon of that day: far from a midnight a time zone could tip over.
        completed_at = dt_util.as_local(datetime.combine(day, time(12), tzinfo=dt_util.DEFAULT_TIME_ZONE))

    # Held from the creation to the completion: the reconcile the reload
    # schedules would remove an open reminder for a part that is not low.
    lock = _RECONCILE_LOCKS.setdefault(entry.entry_id, asyncio.Lock())
    async with lock:
        task_id = open_buy_task_id(entry, part_id)
        if task_id is None:
            task = build_buy_task(
                part,
                _owned(store, part),
                object_id=obj.get("id", ""),
                lang=normalize_language(hass),
                search_template=global_option(hass, CONF_PART_SEARCH_URL_TEMPLATE),
                today=dt_util.now().date(),
                decimals=int(global_option(hass, CONF_CURRENCY_DECIMALS)),
                country=hass.config.country,
            )
            if obj.get("paused_at") is not None or obj.get("archived_at") is not None:
                # Bought for a paused object (the pool's chlorine on sale in
                # winter) or a retired one whose pool is still in use: its
                # pause must not freeze its own purchase (the reconcile marks
                # such a reminder the same way).
                task[POOL_IN_USE_FIELD] = True
            try:
                await async_persist_task(hass, entry, task)
            except ArchivedObjectError as err:
                raise ServiceValidationError(
                    translation_domain=DOMAIN,
                    translation_key="part_owner_archived",
                    translation_placeholders={"object_name": _object_name(entry)},
                ) from err
            except ValueError as err:  # the object holds the most tasks it may
                raise ServiceValidationError(
                    translation_domain=DOMAIN,
                    translation_key="task_limit",
                    translation_placeholders={"max": str(MAX_TASKS_PER_OBJECT)},
                ) from err
            task_id = task["id"]
        current = hass.config_entries.async_get_entry(entry.entry_id)
        rd = getattr(current, "runtime_data", None) if current is not None else None
        coordinator = getattr(rd, "coordinator", None)
        if current is None or coordinator is None:
            return None
        await coordinator.complete_maintenance(
            task_id,
            notes=notes,
            cost=cost,
            restock_quantity=packages,
            restock_expires=expires,
            restock_undated=undated,
            completed_by=completed_by,
            completed_at=completed_at,
            source=source,
            unattended=unattended,
        )
    after = store_of(current) or store
    return {"task_id": task_id, "stock": after.get_part_stock(part_id) or 0, "cost": cost}


async def async_part_order(
    hass: HomeAssistant,
    entry: ConfigEntry,
    part_id: str,
    *,
    quantity: float | None = None,
    expected: date | None = None,
    note: str | None = None,
) -> dict[str, Any] | None:
    """A part was ordered and is not here yet (#261).

    Buying online is two moments: placing the order (the to-do is done) and
    the delivery days later (the stock changes). The order is recorded on the
    part; its buy reminder, the open one or a new one, waits for the
    delivery: with an ``expected`` day ahead it is postponed to that day and
    so off today's list. Completing the reminder (or the Bought action, or a
    restock) is the receipt: it books the stock and closes the order.

    ``quantity`` counts packages for a part bought in packages, like a
    purchase; the part's restock amount when left out. None for an unknown part.
    """
    part = (entry.data.get(CONF_PARTS) or {}).get(part_id)
    store = store_of(entry)
    if part is None or store is None:
        return None
    # Refused before anything is written: the reminder cannot wait longer
    # than a task may be postponed, and an order stored ahead of that
    # refusal showed as placed next to the error.
    today = dt_util.now().date()
    if expected is not None and expected > today + timedelta(days=MAX_INTERVAL_DAYS):
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="postpone_too_far",
            translation_placeholders={"days": str(MAX_INTERVAL_DAYS)},
        )
    order: dict[str, Any] = {
        "quantity": packages_bought(part, quantity),
        "expected": expected.isoformat() if expected is not None else None,
        "ordered_at": dt_util.now().isoformat(),
        "note": (note or "").strip() or None,
    }
    store.set_part_order(part_id, order)
    await store.async_save()

    # The reminder the order waits on: the reconcile keeps or creates it
    # (and reloads the entry when it creates one).
    await async_reconcile_buy_tasks(hass, entry)
    current = hass.config_entries.async_get_entry(entry.entry_id) or entry
    task_id = open_buy_task_id(current, part_id)
    coordinator = getattr(getattr(current, "runtime_data", None), "coordinator", None)
    if task_id is not None and coordinator is not None and expected is not None and expected > today:
        try:
            await coordinator.async_postpone_task(task_id, expected)
        except ServiceValidationError as err:
            # The order stands; a reminder that may not be postponed (its
            # object is paused) stays where it is.
            _LOGGER.debug("Order of %s recorded, its reminder not postponed: %s", part.get("name"), err)
    _signal_parts_updated(hass, current)
    # The shopping list drops what is on order. Only a reconcile that
    # changed something asked for that, and with the reminder already
    # there it changed nothing (audit 2026-11-14, S9-1).
    schedule_resync(hass)
    return {"on_order": order, "task_id": task_id}


async def async_part_order_cancel(hass: HomeAssistant, entry: ConfigEntry, part_id: str) -> bool:
    """The order fell through (#261): the part is no longer on order, its
    reminder is due again if the part is low and goes if it is not. False
    when the part had no open order."""
    store = store_of(entry)
    order = store.get_part_order(part_id) if store is not None else None
    if store is None or order is None:
        return False
    store.set_part_order(part_id, None)
    _end_order_wait(store, entry, part_id, order)
    await store.async_save()
    if not await async_reconcile_buy_tasks(hass, entry):
        coordinator = getattr(getattr(entry, "runtime_data", None), "coordinator", None)
        if coordinator is not None:
            await coordinator.async_refresh_now()
    _signal_parts_updated(hass, hass.config_entries.async_get_entry(entry.entry_id) or entry)
    schedule_resync(hass)  # back on the shopping list (S9-1)
    return True


async def async_part_ready_again(
    hass: HomeAssistant,
    entry: ConfigEntry,
    part_id: str,
    quantity: float | None = None,
) -> dict[str, float] | None:
    """Move used items of a reusable part back to the stock (#208): the
    cells are charged, the blades sharpened. ``quantity`` defaults to every
    waiting one and is capped at them. None for an unknown, untracked or
    not reusable part. What is owned does not change, so no edge fires."""
    store = store_of(entry)
    if store is None or not part_reusable(entry, part_id):
        return None
    stock = store.get_part_stock(part_id) or 0
    waiting = store.get_part_restoring(part_id)
    moved = waiting if quantity is None else min(waiting, max(0.0, float(quantity)))
    store.set_part_restoring(part_id, waiting - moved)
    store.set_part_stock(part_id, stock + moved)
    await store.async_save()
    _signal_parts_updated(hass, entry)
    return {"moved": moved, "stock": store.get_part_stock(part_id) or 0, "restoring": store.get_part_restoring(part_id)}


async def async_part_dispose(
    hass: HomeAssistant,
    entry: ConfigEntry,
    part_id: str,
    quantity: float | None = None,
) -> dict[str, float] | None:
    """Used items of a reusable part that cannot be made ready again (#218):
    a dead cell, a blade past sharpening. They leave the waiting pile without
    going back to the stock, so what is owned shrinks and the reorder
    threshold sees it. ``quantity`` defaults to one and is capped at the
    waiting ones. None for an unknown, untracked or not reusable part."""
    store = store_of(entry)
    if store is None or not part_reusable(entry, part_id):
        return None
    waiting = store.get_part_restoring(part_id)
    gone = min(waiting, max(0.0, 1.0 if quantity is None else float(quantity)))
    await async_set_part_restoring(hass, entry, part_id, waiting - gone)
    return {"disposed": gone, "stock": store.get_part_stock(part_id) or 0, "restoring": store.get_part_restoring(part_id)}


async def async_set_part_restoring(hass: HomeAssistant, entry: ConfigEntry, part_id: str, count: float) -> None:
    """Set how many used ones wait (a correction, or a worn-out one thrown
    away): fires the edge event when what is owned crosses the threshold."""
    part = (entry.data.get(CONF_PARTS) or {}).get(part_id)
    store = store_or_cached(hass, entry)
    if part is None or store is None:
        return
    before = _owned(store, part)
    store.set_part_restoring(part_id, count)
    await store.async_save()
    _fire_transition(hass, entry, part, store.get_part_stock(part_id), stock_transition(part, before, _owned(store, part)))
    _signal_parts_updated(hass, entry)
    schedule_buy_task_reconcile(hass, entry)


def schedule_buy_task_reconcile(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Run the buy-task reconcile as a background task.

    Deferred because applying a diff reloads the entry — which must never
    happen from inside the coordinator call (complete/restock) that triggered
    the stock change. The reconcile is declarative/idempotent, so overlapping
    schedules converge.
    """
    entry_id = entry.entry_id

    async def _run() -> None:
        current = hass.config_entries.async_get_entry(entry_id)
        if current is not None:
            await async_reconcile_buy_tasks(hass, current)

    hass.async_create_task(_run(), name=f"{DOMAIN}_buy_task_reconcile_{entry_id}")


_RECONCILE_LOCKS: dict[str, Any] = {}


def discard_reconcile_lock(entry_id: str) -> None:
    """Forget a removed entry's reconcile lock (called from async_remove_entry)."""
    _RECONCILE_LOCKS.pop(entry_id, None)


async def async_reconcile_buy_tasks(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Apply the declarative buy-task reconcile to *entry*.

    A buy task exists exactly while its part opts in AND is low (see
    helpers/parts.reconcile_buy_tasks for the episode semantics). Creates and
    removals are applied through the same primitives the WS CRUD uses (store
    init / full delete-cleanup), then the entry reloads ONCE so per-task
    entities appear/disappear. Returns True when anything changed.

    Concurrency: serialized per entry (reconciles overlap freely with rapid
    CRUD), and the ConfigEntry write applies only the computed DIFF onto a
    fresh read of entry.data — a whole-map write from the pre-await snapshot
    could clobber a part/task another handler persisted in between (a lost
    update seen live when three part creates raced the first reconcile).
    """
    lock = _RECONCILE_LOCKS.setdefault(entry.entry_id, asyncio.Lock())
    async with lock:
        return await _reconcile_buy_tasks_locked(hass, entry)


async def _reconcile_buy_tasks_locked(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    parts = entry.data.get(CONF_PARTS) or {}
    # An archived or paused object must stay quiet (journey S4): no shopping
    # reminders while it's retired/out of season. Declaratively: an inert
    # object desires NO buy tasks — open reminders are removed, and the
    # resume/unarchive setup catch-up recreates them if the part is still low.
    obj = entry.data.get(CONF_OBJECT, {})
    owner_inert = obj.get("archived_at") is not None or obj.get("paused_at") is not None
    if owner_inert:
        # ...except for a pool OTHER live objects still draw on (#111): the
        # shelf is in use, only its owner retired. Suppressing those too
        # meant the borrowers ran the pool empty without a single reminder
        # (bug audit 2026-09-27).
        in_use = borrowed_part_ids(hass, entry.entry_id, active_only=True)
        parts = {pid: part for pid, part in parts.items() if pid in in_use}
    store = store_of(entry)
    if store is None:
        return False
    tasks: dict[str, Any] = entry.data.get(CONF_TASKS, {})

    # A reusable part's used ones are still owned (#208): nobody buys cells
    # that are only waiting to be charged.
    owned = {pid: (_owned(store, parts[pid], stock) if pid in parts else stock) for pid, stock in store.all_part_stocks().items()}
    new_tasks, created, removed, changed = reconcile_buy_tasks(
        parts,
        owned,
        tasks,
        object_id=entry.data.get(CONF_OBJECT, {}).get("id", ""),
        lang=normalize_language(hass),
        search_template=global_option(hass, CONF_PART_SEARCH_URL_TEMPLATE),
        country=hass.config.country,
        today=dt_util.now().date(),
        decimals=int(global_option(hass, CONF_CURRENCY_DECIMALS)),
        is_task_done=lambda td: store.get_last_performed(td["id"]) is not None,
        on_order={pid for pid in parts if store.get_part_order(pid) is not None},
    )
    # The buy tasks that stay live although their owner is paused: every one
    # left on an inert owner is for a pool in use (``parts`` was narrowed to
    # those above). Marked here, unmarked once the owner is live again.
    flips = [
        tid
        for tid, td in new_tasks.items()
        if td.get(PART_REF_FIELD) and (td.get(POOL_IN_USE_FIELD) is True) != owner_inert
    ]
    if not changed and not flips:
        return False

    # The diff relative to the snapshot: brand-new buy tasks, and existing
    # tasks whose part_ref marker was detached. Only these keys are written.
    detached = [
        tid
        for tid in tasks
        if tid in new_tasks and tasks[tid].get(PART_REF_FIELD) != new_tasks[tid].get(PART_REF_FIELD)
    ]
    # #323: reminders that say another step now (Buy ... / Receive ...).
    renamed = [
        tid
        for tid in tasks
        if tid in new_tasks and any(tasks[tid].get(field) != new_tasks[tid].get(field) for field in RENAMED_FIELDS)
    ]

    # Removals first, via the shared full-cleanup primitive (entity registry,
    # store state, group refs, notification state) — without per-task reloads.
    for tid in removed:
        await async_delete_task(hass, entry, tid)

    # Apply the diff onto a FRESH read (never write back pre-await snapshots).
    current = hass.config_entries.async_get_entry(entry.entry_id)
    if current is None:
        return True
    new_data = dict(current.data)
    merged_tasks = dict(new_data.get(CONF_TASKS, {}))
    # The cap every other new task meets (insert_new_task): written past it,
    # an object held more tasks than any edit of it may save (DRY audit
    # 2026-10-30, BR6-A10). The next reconcile tries again.
    room = task_room(merged_tasks)
    if len(created) > room:
        _LOGGER.warning("%s holds the most tasks it may: %d buy reminder(s) not created", entry.title, len(created) - room)
        created = created[:room]
    obj = dict(new_data.get(CONF_OBJECT, {}))
    task_ids = list(obj.get("task_ids", []))
    for tid in created:
        merged_tasks[tid] = new_tasks[tid]
        if tid not in task_ids:
            task_ids.append(tid)
    for tid in detached:
        if tid in merged_tasks:
            td = dict(merged_tasks[tid])
            td.pop(PART_REF_FIELD, None)
            merged_tasks[tid] = td
    # Only what was written counts as renamed below: a reminder that went
    # meanwhile must not start a reload that finds the same to do again.
    said_anew: list[str] = []
    for tid in renamed:
        if tid in merged_tasks and merged_tasks[tid].get(PART_REF_FIELD):
            merged_tasks[tid] = {**merged_tasks[tid], **{field: new_tasks[tid].get(field) for field in RENAMED_FIELDS}}
            said_anew.append(tid)
    for tid in flips:
        if tid in merged_tasks and merged_tasks[tid].get(PART_REF_FIELD):
            td = dict(merged_tasks[tid])
            if owner_inert:
                td[POOL_IN_USE_FIELD] = True
            else:
                td.pop(POOL_IN_USE_FIELD, None)
            merged_tasks[tid] = td
    obj["task_ids"] = [t for t in task_ids if t in merged_tasks]
    new_data[CONF_TASKS] = merged_tasks
    new_data[CONF_OBJECT] = obj
    hass.config_entries.async_update_entry(current, data=new_data)

    today = dt_util.now().date()
    for tid in created:
        store.init_task(tid)
        # #261: a reminder made for a part on order waits for the delivery,
        # also the one a moved part gets on its new object.
        expected = _order_expected(store, buy_task_part_id(new_tasks[tid]))
        if expected is not None and expected > today:
            store.update_task_state(tid, due_override=expected.isoformat())
    await store.async_save()

    _LOGGER.debug(
        "Buy-task reconcile for %s: +%d / -%d",
        entry.title,
        len(created),
        len(removed),
    )
    if created or removed or flips or said_anew:
        # Entities for created/removed tasks appear/vanish on reload; a
        # flipped pool mark changes whether the task reads as paused; a
        # renamed reminder's entities carry its name.
        await hass.config_entries.async_reload(entry.entry_id)

    # v2.67: mirror the new buy-task set into the configured shopping list
    # (no-op unless the global shopping_list_entity option is set).
    schedule_resync(hass)
    return True


def _raise_broken_link_issue(hass: HomeAssistant, entry: ConfigEntry, part_ids: list[str]) -> None:
    """Tell the user a completion could not decrement what it was linked to.

    Deliberately a repair issue rather than a refused completion: the work WAS
    done, and losing the history entry would be the bigger harm. What must not
    happen is the silent version — a tick that consumed nothing and said so
    nowhere.
    """
    object_name = _object_name(entry)
    ir.async_create_issue(
        hass,
        DOMAIN,
        broken_part_link_issue_id(entry.entry_id),
        is_fixable=False,
        severity=ir.IssueSeverity.WARNING,
        translation_key="broken_part_link",
        translation_placeholders={
            "object_name": object_name,
            "count": str(len(part_ids)),
        },
    )
    _LOGGER.warning(
        "Completion on %s referenced %d spare part(s) that no longer exist: %s",
        object_name,
        len(part_ids),
        ", ".join(part_ids),
    )
