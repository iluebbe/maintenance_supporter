"""WebSocket handlers for spare parts & consumables (part/*)."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.typing import VolDictType
from homeassistant.util import dt as dt_util

from ..const import (
    BATTERY_FLEET_OBJECT_FLAG,
    BATTERY_FLEET_REMOVED_PARTS,
    CONF_OBJECT,
    CONF_PARTS,
    CONF_TASKS,
    MAX_COST,
    MAX_DATE_LENGTH,
    MAX_TEXT_LENGTH,
    PARTS_COST_MODES,
)
from ..helpers.aggregate import get_object_entries, get_store, is_object_entry, object_name, part_stock_unique_id
from ..helpers.entry_tasks import write_tasks
from ..helpers.i18n import normalize_language
from ..helpers.numbers import not_bool_number, strict_float
from ..helpers.parts import (
    MAX_PART_COST,
    MAX_PART_STOCK,
    MAX_PARTS_PER_OBJECT,
    REUSE_KINDS,
    PartValidationError,
    is_part_low,
    iter_part_links,
    map_part_links,
    normalize_part,
    renamed_reminder,
    valid_expiry,
)
from ..helpers.permissions import require_write
from ..helpers.shared_parts import PartMoveError, async_move_part, live_parts
from ..helpers.task_apply import async_apply_task_edits
from ..helpers.ws_errors import send_exception_error, send_translated_error
from ..parts_runtime import (
    SIGNAL_PARTS_UPDATED,
    async_change_part_stock,
    async_part_dispose,
    async_part_order,
    async_part_order_cancel,
    async_part_purchase,
    async_part_ready_again,
    async_part_use,
    async_set_part_restoring,
    async_untrack_part_stock,
    open_buy_task_id,
    schedule_buy_task_reconcile,
)
from . import ID_FIELD, _get_runtime_data, _load_object_entry, _parse_iso_date


def _parts_of(entry: Any) -> dict[str, dict[str, Any]]:
    parts = entry.data.get(CONF_PARTS)
    return dict(parts) if isinstance(parts, dict) else {}


def _persist_parts(hass: HomeAssistant, entry: Any, parts: dict[str, dict[str, Any]]) -> None:
    new_data = dict(entry.data)
    new_data[CONF_PARTS] = parts
    hass.config_entries.async_update_entry(entry, data=new_data)


_PART_FIELDS_SCHEMA: VolDictType = {
    vol.Required("name"): str,
    vol.Optional("mpn"): vol.Any(str, None),
    vol.Optional("gtin"): vol.Any(str, None),
    # #294: further barcodes (another brand, another pack size).
    vol.Optional("alt_gtins"): vol.Any([str], None),
    vol.Optional("vendor"): vol.Any(str, None),
    vol.Optional("storage_location"): vol.Any(str, None),
    vol.Optional("product_url"): vol.Any(str, None),
    vol.Optional("notes"): vol.Any(str, None),
    vol.Optional("unit"): vol.Any(str, None),
    vol.Optional("cost"): vol.Any(not_bool_number, None),
    # Decimal thresholds (#98: "0.5 cans") — the schema said int and refused
    # the 0.5 the panel sends, although normalize_part accepts it.
    vol.Optional("reorder_threshold"): vol.Any(not_bool_number, None),
    vol.Optional("restock_quantity"): vol.Any(not_bool_number, None),
    vol.Optional("package_size"): vol.Any(not_bool_number, None),
    vol.Optional("auto_buy_task"): bool,
    vol.Optional("doc_id"): vol.Any(ID_FIELD, None),
    # #208: what readies a used one again (charge, sharpen, ...); None = used up.
    vol.Optional("reuse"): vol.Any(vol.In(REUSE_KINDS), None),
    # D#292: days a newly bought one keeps; None = it does not expire.
    vol.Optional("shelf_life_days"): vol.Any(not_bool_number, None),
    # #222: when this part counts as spending; None = the household setting.
    vol.Optional("cost_mode"): vol.Any(vol.In(PARTS_COST_MODES), None),
    # Initial / edited stock travels WITH the definition for dialog simplicity,
    # but is stored in the per-entry Store (dynamic), not entry.data — as does
    # the count of used ones waiting (#208).
    vol.Optional("stock"): vol.Any(not_bool_number, None),
    vol.Optional("restoring"): vol.Any(vol.All(not_bool_number, vol.Range(min=0, max=MAX_PART_STOCK)), None),
}


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/create",
        vol.Required("entry_id"): ID_FIELD,
        **_PART_FIELDS_SCHEMA,
    }
)
@require_write
@websocket_api.async_response
async def ws_create_part(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Add a part to an object."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return
    parts = _parts_of(entry)
    if len(parts) >= MAX_PARTS_PER_OBJECT:
        send_translated_error(connection, msg["id"], "limit_reached", f"At most {MAX_PARTS_PER_OBJECT} parts per object", translation_key="parts_limit", translation_placeholders={"max": str(MAX_PARTS_PER_OBJECT)})
        return
    try:
        # msg["id"] is the WS envelope's message id — NEVER the part id; force
        # a fresh uuid (normalize_part generates one when id is falsy).
        part = normalize_part({**msg, "id": None})
    except PartValidationError as err:
        connection.send_error(msg["id"], "invalid_input", str(err))
        return
    parts[part["id"]] = part
    _persist_parts(hass, entry, parts)

    stock = msg.get("stock")
    if stock is not None:
        pile = msg.get("restoring") if part.get("reuse") else None
        await async_change_part_stock(
            hass, entry, part["id"], absolute=float(stock), restoring=float(pile) if pile is not None else None
        )
    # Reload so the part's stock sensor appears (entities are created at setup).
    await hass.config_entries.async_reload(entry.entry_id)
    connection.send_result(msg["id"], {"part_id": part["id"]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/update",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
        **_PART_FIELDS_SCHEMA,
    }
)
@require_write
@websocket_api.async_response
async def ws_update_part(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Edit a part definition (and optionally its stock)."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return
    parts = _parts_of(entry)
    existing = parts.get(msg["part_id"])
    if existing is None:
        connection.send_error(msg["id"], "not_found", "Part not found")
        return
    payload = {**existing, **{k: v for k, v in msg.items() if k in _PART_FIELD_KEYS}}
    payload["id"] = msg["part_id"]
    try:
        part = normalize_part(payload)
    except PartValidationError as err:
        connection.send_error(msg["id"], "invalid_input", str(err))
        return
    parts[part["id"]] = part
    _persist_parts(hass, entry, parts)

    # The open reminder says the part's name (#323).
    reminder = open_buy_task_id(entry, part["id"])
    if reminder is not None:
        task = dict(entry.data[CONF_TASKS][reminder])
        name = renamed_reminder(
            str(task.get("name") or ""), str(existing.get("name") or ""), str(part["name"]), normalize_language(hass)
        )
        if name is not None:
            write_tasks(hass, entry, {reminder: {**task, "name": name}})
            await async_apply_task_edits(hass, entry, {reminder: {"name"}})

    # #208: the waiting pile goes with the part's reuse — set when given, and
    # gone when the part is no longer reusable. Booked together with the
    # stock: a first count creates the stock the pile lives next to.
    pile: float | None = None
    if not part.get("reuse") and existing.get("reuse"):
        pile = 0.0
    elif part.get("reuse") and msg.get("restoring") is not None:
        pile = float(msg["restoring"])
    if "stock" in msg and msg.get("stock") is None:
        await async_untrack_part_stock(hass, entry, part["id"])
    elif "stock" in msg:
        await async_change_part_stock(hass, entry, part["id"], absolute=float(msg["stock"]), restoring=pile)
    elif pile is not None:
        await async_set_part_restoring(hass, entry, part["id"], pile)
    else:
        # Threshold/opt-in edits can change the desired buy-task set.
        schedule_buy_task_reconcile(hass, entry)
    # D#292: a reusable part has no expiry date (helpers/parts.batch_expiry),
    # so the dates of what was bought before go when a part becomes reusable.
    # They stayed, and the morning pass took washed filter pads off the stock
    # as expired (bug review 2026-12-05, P10-6).
    if part.get("reuse") and not existing.get("reuse"):
        dated_store = get_store(hass, entry.entry_id)
        if dated_store is not None and dated_store.get_part_batches(part["id"]):
            dated_store.set_part_batches(part["id"], [])
            await dated_store.async_save()
    # The stock sensor repaints its name and attributes: without a stock
    # change nothing told it the part was renamed (bug audit 2026-10-16).
    async_dispatcher_send(hass, SIGNAL_PARTS_UPDATED, entry.entry_id)
    connection.send_result(msg["id"], {"success": True})


# str() of a voluptuous marker is its key name (Marker.__str__ -> str(schema)).
_PART_FIELD_KEYS = {str(k) for k in _PART_FIELDS_SCHEMA if str(k) not in ("stock", "restoring")}


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/delete",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
    }
)
@require_write
@websocket_api.async_response
async def ws_delete_part(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Remove a part: definition, stock state, task links, open buy task."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return
    parts = _parts_of(entry)
    if msg["part_id"] not in parts:
        connection.send_error(msg["id"], "not_found", "Part not found")
        return
    del parts[msg["part_id"]]

    # Prune every consumption link pointing at the deleted part: the task
    # level and each phase (#139), of this object's tasks and of the tasks
    # other objects draw on its pool with (#111). Only this object's own
    # task-level links were pruned; the rest dangled and raised a broken
    # part link repair on the next completion (DRY audit 2026-10-12, BI5-A3).
    part_id = msg["part_id"]

    def _pruned(task_entry_id: str, tasks: dict[str, Any]) -> tuple[dict[str, Any], bool]:
        def rewrite(link: dict[str, Any]) -> dict[str, Any] | None:
            owner = str(link.get("entry_id") or task_entry_id)
            return None if owner == entry.entry_id and str(link.get("part_id") or "") == part_id else link

        out, changed = dict(tasks), False
        for tid, td in tasks.items():
            if isinstance(td, dict):
                new, did = map_part_links(td, rewrite)
                if did:
                    out[tid], changed = new, True
        return out, changed

    new_data = dict(entry.data)
    new_data[CONF_PARTS] = parts
    new_data[CONF_TASKS], _ = _pruned(entry.entry_id, dict(new_data.get(CONF_TASKS) or {}))

    for other in get_object_entries(hass):
        if other.entry_id == entry.entry_id:
            continue
        other_tasks, changed = _pruned(other.entry_id, dict(other.data.get(CONF_TASKS) or {}))
        if changed:
            write_tasks(hass, other, other_tasks)
    # A deleted fleet type-part must STAY deleted: the start-up reconcile
    # re-minted ``batt_<type>`` on every boot while the type was still in
    # the fleet (bug review 2026-09-04). Tombstone it on the fleet object.
    obj = new_data.get(CONF_OBJECT) or {}
    if obj.get(BATTERY_FLEET_OBJECT_FLAG) is True and msg["part_id"].startswith("batt_"):
        obj = dict(obj)
        obj[BATTERY_FLEET_REMOVED_PARTS] = sorted(set(obj.get(BATTERY_FLEET_REMOVED_PARTS) or []) | {msg["part_id"]})
        new_data[CONF_OBJECT] = obj
    hass.config_entries.async_update_entry(entry, data=new_data)

    rd = _get_runtime_data(hass, entry.entry_id)
    if rd and rd.store:
        rd.store.remove_part(msg["part_id"])
        await rd.store.async_save()

    # Remove the part's stock sensor from the entity registry. Match from
    # the END: fleet part ids are ``batt_<type>`` and ``_part_batt_aa`` is a
    # prefix of ``_part_batt_aaa`` — the contained-segment match wiped the
    # AAA sensor's registry entry along with the AA part (bug review
    # 2026-09-04).
    ent_reg = er.async_get(hass)
    for ent_entry in er.async_entries_for_config_entry(ent_reg, entry.entry_id):
        if ent_entry.unique_id and ent_entry.unique_id.endswith(f"_part_{msg['part_id']}"):
            ent_reg.async_remove(ent_entry.entity_id)

    # The reconcile removes an open buy task for the now-gone part (it reloads
    # when it changes anything); reload here regardless so the sensor vanishes.
    await hass.config_entries.async_reload(entry.entry_id)
    schedule_buy_task_reconcile(hass, entry)
    connection.send_result(msg["id"], {"success": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/move",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
        vol.Required("target_entry_id"): ID_FIELD,
    }
)
@require_write
@websocket_api.async_response
async def ws_move_part(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Move a part to another object: definition, stock, links, history (#262)."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return
    target = hass.config_entries.async_get_entry(msg["target_entry_id"])
    if target is None or not is_object_entry(target):
        connection.send_error(msg["id"], "not_found", "Target object not found")
        return
    try:
        new_id = await async_move_part(hass, entry, target, msg["part_id"])
    except PartMoveError as err:
        if err.code == "limit_reached":
            send_translated_error(connection, msg["id"], err.code, str(err), translation_key="parts_limit", translation_placeholders={"max": str(MAX_PARTS_PER_OBJECT)})
        else:
            connection.send_error(msg["id"], err.code, str(err))
        return

    # The stock sensor moves with its part (matched from the END, like the
    # delete above): handed to the new owner under the id its setup looks
    # for, it keeps its entity id and so its history and every dashboard
    # and automation that names it. Removed, the new owner made a new one.
    ent_reg = er.async_get(hass)
    moved_unique_id = part_stock_unique_id(target.data.get(CONF_OBJECT) or {}, new_id)
    for ent_entry in er.async_entries_for_config_entry(ent_reg, entry.entry_id):
        if ent_entry.unique_id and ent_entry.unique_id.endswith(f"_part_{msg['part_id']}"):
            try:
                ent_reg.async_update_entity(
                    ent_entry.entity_id, config_entry_id=target.entry_id, new_unique_id=moved_unique_id, device_id=None
                )
            except ValueError:  # the id is taken: the new owner makes its own
                ent_reg.async_remove(ent_entry.entity_id)

    for touched in (entry, target):
        if touched.state is ConfigEntryState.LOADED:
            await hass.config_entries.async_reload(touched.entry_id)
        schedule_buy_task_reconcile(hass, touched)
    connection.send_result(msg["id"], {"success": True, "entry_id": target.entry_id, "part_id": new_id})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/restock",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
        # Either a relative delta (may be negative for corrections) or an
        # absolute count — exactly one.
        vol.Optional("delta"): vol.All(strict_float, vol.Range(min=-MAX_PART_STOCK, max=MAX_PART_STOCK)),
        vol.Optional("absolute"): vol.All(strict_float, vol.Range(min=0, max=MAX_PART_STOCK)),
    }
)
@require_write
@websocket_api.async_response
async def ws_restock_part(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Adjust a part's on-hand stock (inventory correction / manual restock)."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return
    if ("delta" in msg) == ("absolute" in msg):
        connection.send_error(msg["id"], "invalid_input", "Provide exactly one of delta / absolute")
        return

    new = await async_change_part_stock(
        hass,
        entry,
        msg["part_id"],
        delta=msg.get("delta"),
        absolute=msg.get("absolute"),
    )
    if new is None:
        connection.send_error(msg["id"], "not_found", "Part not found")
        return
    connection.send_result(msg["id"], {"stock": new})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/use",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
        # How many were used; one when left out.
        vol.Optional("quantity"): vol.All(strict_float, vol.Range(min=0, min_included=False, max=MAX_PART_STOCK)),
    }
)
@require_write
@websocket_api.async_response
async def ws_part_use(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Items of a part used outside a task (#226): off the stock like a
    completion's parts, a reusable part's used ones onto the pile."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return

    result = await async_part_use(hass, entry, msg["part_id"], msg.get("quantity"))
    if result is None:
        connection.send_error(msg["id"], "not_found", "No part with a counted stock")
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/purchase",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
        # What was bought: packages when the part has a package size, else
        # units; the part's restock amount when left out.
        vol.Optional("quantity"): vol.All(strict_float, vol.Range(min=0, min_included=False, max=MAX_PART_STOCK)),
        # What was paid, each (per package) or in total; neither books none.
        vol.Exclusive("unit_price", "price"): vol.All(strict_float, vol.Range(min=0, max=MAX_PART_COST)),
        vol.Exclusive("cost", "price"): vol.All(strict_float, vol.Range(min=0, max=MAX_COST)),
        # The day it was bought (a receipt from last week); today when left out.
        vol.Optional("date"): vol.Any(vol.All(str, vol.Length(max=MAX_DATE_LENGTH)), None),
        # D#292: the date on the package; without one the part's shelf life
        # counts from the day it was bought. An explicit null is "no date".
        vol.Optional("expires"): vol.Any(vol.All(str, vol.Length(max=MAX_DATE_LENGTH)), None),
        vol.Optional("notes"): vol.Any(vol.All(str, vol.Length(max=MAX_TEXT_LENGTH)), None),
    }
)
@require_write
@websocket_api.async_response
async def ws_part_purchase(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Spare parts bought (#238): into the stock with what was paid and
    when, booked as the completion of the part's buy reminder."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return
    day = None
    if msg.get("date"):
        day = _parse_iso_date(connection, msg["id"], msg["date"], field="date", not_future=True)
        if day is None:
            return
    expires = None
    if msg.get("expires"):
        expires = _parse_iso_date(connection, msg["id"], msg["expires"], field="expires")
        if expires is None:
            return
        if not valid_expiry(expires, day or dt_util.now().date()):
            connection.send_error(msg["id"], "invalid_date", "expires must not be before the day it was bought")
            return
    try:
        result = await async_part_purchase(
            hass,
            entry,
            msg["part_id"],
            quantity=msg.get("quantity"),
            unit_price=msg.get("unit_price"),
            cost=msg.get("cost"),
            day=day,
            notes=msg.get("notes") or None,
            completed_by=connection.user.id if connection.user else None,
            expires=expires,
            # The form's emptied date field: left out means "by the shelf
            # life", null means none (bug review 2026-12-05, U10-4).
            undated="expires" in msg and msg["expires"] is None,
        )
    except ServiceValidationError as err:
        send_exception_error(connection, msg["id"], err, "invalid_input")
        return
    if result is None:
        connection.send_error(msg["id"], "not_found", "Part not found")
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/ready_again",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
        # How many are ready again; all waiting ones when left out.
        vol.Optional("quantity"): vol.All(strict_float, vol.Range(min=0, max=MAX_PART_STOCK)),
    }
)
@require_write
@websocket_api.async_response
async def ws_part_ready_again(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Used items of a reusable part are ready again (#208): charged,
    sharpened, cleaned, dried or refilled — back from the pile to the stock."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return

    result = await async_part_ready_again(hass, entry, msg["part_id"], msg.get("quantity"))
    if result is None:
        connection.send_error(msg["id"], "not_found", "No reusable part with a tracked stock")
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/dispose",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
        # How many are gone for good; one when left out.
        vol.Optional("quantity"): vol.All(strict_float, vol.Range(min=0, max=MAX_PART_STOCK)),
    }
)
@require_write
@websocket_api.async_response
async def ws_part_dispose(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Used items of a reusable part are gone for good (#218): a dead cell,
    a blade past sharpening — off the pile, not back to the stock."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return

    result = await async_part_dispose(hass, entry, msg["part_id"], msg.get("quantity"))
    if result is None:
        connection.send_error(msg["id"], "not_found", "No reusable part with a tracked stock")
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/order",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
        # Packages for a part bought in packages; the restock amount when left out.
        vol.Optional("quantity"): vol.All(strict_float, vol.Range(min=0.01, max=MAX_PART_STOCK)),
        # The delivery day (YYYY-MM-DD); the reminder waits until then.
        vol.Optional("expected_date"): vol.Any(vol.All(str, vol.Length(max=MAX_DATE_LENGTH)), None),
        vol.Optional("note"): vol.Any(vol.All(str, vol.Length(max=MAX_TEXT_LENGTH)), None),
    }
)
@require_write
@websocket_api.async_response
async def ws_part_order(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """A part was ordered and arrives later (#261): recorded on the part, its
    buy reminder waits for the delivery day."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return
    expected = None
    if msg.get("expected_date"):
        expected = _parse_iso_date(connection, msg["id"], msg["expected_date"], field="expected_date")
        if expected is None:
            return
    try:
        result = await async_part_order(
            hass, entry, msg["part_id"], quantity=msg.get("quantity"), expected=expected, note=msg.get("note")
        )
    except ServiceValidationError as err:
        send_exception_error(connection, msg["id"], err, "invalid_input")
        return
    if result is None:
        connection.send_error(msg["id"], "not_found", "Part not found")
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/part/order_cancel",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("part_id"): ID_FIELD,
    }
)
@require_write
@websocket_api.async_response
async def ws_part_order_cancel(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """The order fell through (#261): the part is no longer on order."""
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return
    if not await async_part_order_cancel(hass, entry, msg["part_id"]):
        connection.send_error(msg["id"], "not_found", "No open order for this part")
        return
    connection.send_result(msg["id"], {"success": True})


@websocket_api.websocket_command({vol.Required("type"): "maintenance_supporter/parts/overview"})
@websocket_api.async_response
async def ws_parts_overview(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Instance-wide parts inventory (#130).

    Every part across all objects with its owner, live stock, low state and
    every consuming task — the object's own tasks and pooled #111 links from
    other objects. Read-only; the per-object CRUD stays on part/*.
    """
    from . import _get_merged_tasks, _get_object_entries

    entries = _get_object_entries(hass)
    names = {e.entry_id: object_name(e) for e in entries}

    # (owner_entry_id, part_id) -> consuming task links, own AND pooled.
    consumers: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for e in entries:
        for task_id, task in _get_merged_tasks(e).items():
            # Phase links (#139) consume too: listed like the task's own.
            for link in iter_part_links(task):
                if not link.get("part_id"):
                    continue
                owner = link.get("entry_id") or e.entry_id
                consumers.setdefault((owner, link["part_id"]), []).append(
                    {
                        "entry_id": e.entry_id,
                        "object_name": names.get(e.entry_id),
                        "task_id": task_id,
                        "task_name": task.get("name"),
                        "quantity": link.get("quantity", 1),
                        "pooled": owner != e.entry_id,
                    }
                )

    rows: list[dict[str, Any]] = []
    for e in entries:
        parts = live_parts(hass, e)
        if not parts:
            continue
        store = get_store(hass, e.entry_id)
        # The parts card has no object list to ask: a battery fleet's cells
        # always count when used (#294).
        fleet = bool((e.data.get(CONF_OBJECT) or {}).get(BATTERY_FLEET_OBJECT_FLAG))
        for part_id, part in parts.items():
            stock = store.get_part_stock(part_id) if store is not None else None
            restoring = store.get_part_restoring(part_id) if store is not None else 0
            rows.append(
                {
                    **part,
                    "part_id": part_id,
                    "entry_id": e.entry_id,
                    "object_name": names.get(e.entry_id),
                    "fleet": fleet,
                    "stock": stock,
                    "restoring": restoring,
                    # D#292: the dated part of the stock, the earliest first.
                    "batches": store.get_part_batches(part_id) if store is not None else [],
                    "low": is_part_low(part, stock, restoring),
                    "on_order": store.get_part_order(part_id) if store is not None else None,
                    "consumers": consumers.get((e.entry_id, part_id), []),
                }
            )
    rows.sort(key=lambda r: ((r.get("name") or "").casefold(), r.get("object_name") or ""))
    connection.send_result(msg["id"], {"parts": rows, "count": len(rows)})
