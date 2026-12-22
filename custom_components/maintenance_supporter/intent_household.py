"""Assist intents for the rest of the household routine (voice package C).

``intent.py`` answers "what is due" and acts on one task. These cover what
people said to a voice satellite next, once they had that:

* ``MaintenanceSupporterRecordReading`` — *"the water meter reads 1234.5"*:
  a real completion carrying the value, like the panel's reading dialog;
* ``MaintenanceSupporterAddNote`` — *"add a note to the boiler saying the
  pressure was low"*: a dated line appended to the task's notes (never a
  replacement — voice cannot see what is already there);
* ``MaintenanceSupporterWhoseTurn`` — *"whose turn is it to mow the lawn?"*;
* ``MaintenanceSupporterShoppingList`` — *"what do we need to buy?"*: the
  spare parts at or below their reorder threshold;
* ``MaintenanceSupporterBoughtPart`` — *"I bought four water filters"*:
  completes the open buy task (restocking by that many) or adds to stock;
* ``MaintenanceSupporterLowBatteries`` — *"which batteries are low?"*;
* ``MaintenanceSupporterUndo`` — *"undo that"*: takes back the speaker's last
  voice action (``helpers/voice_undo``).
"""

from __future__ import annotations

import re
from typing import Any

import voluptuous as vol
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import intent
from homeassistant.util import dt as dt_util

from .const import COMPLETION_PROVENANCE_NOTES, CONF_TASKS, MAX_TEXT_LENGTH
from .helpers import voice_undo
from .helpers.aggregate import store_of
from .helpers.assignees import person_display_name
from .helpers.entry_tasks import write_task
from .helpers.i18n import DECIMAL_COMMA_LANGUAGES, normalize_language_code
from .helpers.numbers import not_bool_float
from .helpers.object_ready import async_wait_object_ready
from .helpers.parts import MAX_PART_STOCK, is_part_low, packages_bought, restock_units
from .helpers.permissions import user_can_write
from .helpers.reading_slots import resolve_reading_values, sanitize_reading_slots
from .intent import (
    INTENT_ADD_NOTE,
    INTENT_BOUGHT_PART,
    INTENT_LOW_BATTERIES,
    INTENT_RECORD_READING,
    INTENT_SHOPPING_LIST,
    INTENT_UNDO,
    INTENT_WHOSE_TURN,
    _asking_user,
    _match_tasks,
    _num,
    _part_snapshot,
    _refusal,
    _resolve_coordinator,
    _resolve_part,
    _resolve_single,
    _sp,
    _sp_n,
    _spoken_list,
    _task_snapshot,
)
from .parts_runtime import async_change_part_stock, async_part_purchase, open_buy_task_id, packages_on_order

# The languages that write a decimal comma: one list for what is heard,
# said and written into a reminder (helpers/i18n).
_DECIMAL_COMMA = DECIMAL_COMMA_LANGUAGES
_NUMBER = re.compile(r"-?\d[\d\s.,'’]*")
# What stands before and after the digits when an engine writes out what it
# heard: "minus 18", "- 18", "12 Komma 5". Left out, a freezer at minus 18 was
# recorded at 18 degrees and its task completed (bug round 2026-12-22, J2).
_SPOKEN_MINUS = re.compile(r"(?:^\s*[-\u2212\u2013]\s*|(?<!\S)[\u2212\u2013]|\b(?:minus|negative|negativ|moins|menos|meno|min)\s+)$", re.IGNORECASE)
_SPOKEN_DECIMAL = re.compile(r"(?:komma|punkt|comma|point|dot|virgule|coma|punto|virgola|punt)\b\s*(\d+)?", re.IGNORECASE)


def _lang(language: str | None) -> str:
    return normalize_language_code(language)


def _grouped(raw: str, sep: str) -> bool:
    """Whether ``sep`` reads as a thousands separator in ``raw``: a lead of
    one to three digits that is not 0, then groups of exactly three.

    An LLM passes "1234.567" or "0.125" with a decimal point in any language;
    those were recorded a thousand times too large (bug audit 2026-10-17, N-8).
    """
    lead, *groups = raw.lstrip("-").split(sep)
    return 1 <= len(lead) <= 3 and not lead.startswith("0") and all(len(g) == 3 for g in groups)


def parse_spoken_number(text: str, language: str | None) -> float | None:
    """The number in a spoken value ("1.234,5 kWh", "12,5", "1 234").

    Speech-to-text writes digits with the language's own separators; which
    of "," and "." is the decimal mark depends on the language and, when both
    appear, on which comes last.
    """
    match = _NUMBER.search(str(text))
    if match is None:
        return None
    raw = re.sub(r"[\s'’]", "", match.group(0)).rstrip(".,")
    if not raw.startswith("-") and _SPOKEN_MINUS.search(str(text)[: match.start()]):
        raw = f"-{raw}"
    decimals = _SPOKEN_DECIMAL.match(str(text), match.end())
    if decimals is not None:
        whole = re.sub(r"[.,]", "", raw)
        # A decimal mark without digits after it ("12 Komma fünf") was not
        # understood; the 12 alone would be another reading.
        return float(f"{whole}.{decimals.group(1)}") if decimals.group(1) else None
    comma_decimal = _lang(language) in _DECIMAL_COMMA
    if "," in raw and "." in raw:
        decimal = "," if raw.rfind(",") > raw.rfind(".") else "."
        thousands = "." if decimal == "," else ","
        raw = raw.replace(thousands, "").replace(decimal, ".")
    elif "," in raw:
        head, _, tail = raw.rpartition(",")
        if raw.count(",") > 1:
            raw = raw.replace(",", "")  # "1,234,567"
        elif comma_decimal or not _grouped(raw, ","):
            raw = f"{head}.{tail}"  # "12,5" — a decimal wherever it is written so
        else:
            raw = head + tail  # "1,234" in English is a thousand
    elif "." in raw:
        if (raw.count(".") > 1 or comma_decimal) and _grouped(raw, "."):
            raw = raw.replace(".", "")  # "12.500" in German is twelve thousand five hundred
    try:
        return float(raw)
    except ValueError:
        return None


def say_number(value: Any, language: str | None) -> str:
    """A number the way the language writes it back ("12,5" in German)."""
    text = str(_num(value))
    return text.replace(".", ",") if _lang(language) in _DECIMAL_COMMA else text


async def async_setup_household_intents(hass: Any) -> None:
    """Register the package-C intents (called from ``intent.async_setup_intents``)."""
    for handler in (
        RecordReadingIntent(),
        AddNoteIntent(),
        WhoseTurnIntent(),
        ShoppingListIntent(),
        BoughtPartIntent(),
        LowBatteriesIntent(),
        UndoIntent(),
    ):
        intent.async_register(hass, handler)


def _entry_and_static(hass: Any, target: dict[str, Any]) -> tuple[Any, dict[str, Any]]:
    entry = hass.config_entries.async_get_entry(target["entry_id"])
    static = dict(((entry.data.get(CONF_TASKS) or {}).get(target["task_id"]) or {}) if entry else {})
    return entry, static


def _takes_a_reading(static: dict[str, Any]) -> bool:
    """Whether a task records a value: named readings, the reading kind, or a unit."""
    return bool(
        sanitize_reading_slots(list(static.get("readings") or []))
        or static.get("type") == "reading"
        or static.get("reading_unit")
    )


class RecordReadingIntent(intent.IntentHandler):
    """Record a meter reading / measured value by voice."""

    intent_type = INTENT_RECORD_READING
    description = (
        "Records a reading (a meter value, a measured level) on a home-"
        "maintenance task of the 'reading' kind, matched by the task's name; "
        "this completes the task with that value, like the panel's reading "
        "dialog. value is the number as spoken (decimal comma or point). Use "
        "for 'the water meter reads 1234.5'. A task with several named "
        "readings cannot be recorded by voice."
    )
    slot_schema = {vol.Required("name"): cv.string, vol.Required("value"): cv.string}

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        """Handle the intent."""
        hass = intent_obj.hass
        slots = self.async_validate_slots(intent_obj.slots)
        name = str(slots["name"]["value"]).strip()
        spoken = str(slots["value"]["value"]).strip()
        lang = intent_obj.language

        # Matched among the tasks that take a reading first: "the water meter
        # reads 1234" was ambiguous between its Reading and its Calibration,
        # and the classic agent cannot ask back (bug audit 2026-10-17, N-9).
        # Only when none of them matches does the whole list answer, so a
        # task that takes no reading is still told so.
        snapshot = _task_snapshot(hass)
        readable = [row for row in snapshot if _takes_a_reading(_entry_and_static(hass, row)[1])]
        target, err = _resolve_single(intent_obj, name, readable if _match_tasks(name, readable, lang) else snapshot)
        if err is not None:
            return err
        assert target is not None
        response = intent_obj.create_response()
        entry, static = _entry_and_static(hass, target)

        slots_def = sanitize_reading_slots(list(static.get("readings") or []))
        if len(slots_def) > 1:
            response.async_set_error(
                intent.IntentResponseErrorCode.FAILED_TO_HANDLE,
                _sp("reading_multi", lang, task=target["name"]),
            )
            return response
        if not _takes_a_reading(static):
            response.async_set_error(
                intent.IntentResponseErrorCode.FAILED_TO_HANDLE,
                _sp("reading_not_a_reading", lang, task=target["name"]),
            )
            return response

        value = parse_spoken_number(spoken, lang)
        if value is None or abs(value) > 1e12:
            response.async_set_error(
                intent.IntentResponseErrorCode.FAILED_TO_HANDLE,
                _sp("reading_unclear", lang, value=spoken),
            )
            return response

        coordinator, err = _resolve_coordinator(intent_obj, target, name)
        if err is not None:
            return err

        unit = static.get("reading_unit")
        kwargs: dict[str, Any] = {"reading_value": value}
        if slots_def:
            slot = slots_def[0]
            unit = slot.get("unit") or unit
            kwargs = {
                "reading_values": resolve_reading_values(
                    slots_def, {slot["id"]: value}, default_unit=static.get("reading_unit")
                )
            }

        before = voice_undo.capture(hass, target["entry_id"], target["task_id"])
        try:
            await coordinator.complete_maintenance(
                task_id=target["task_id"],
                completed_by=_asking_user(intent_obj),
                notes=COMPLETION_PROVENANCE_NOTES["voice"],
                unattended=True,
                source="voice",
                **kwargs,
            )
        except ServiceValidationError as exc:
            response.async_set_error(intent.IntentResponseErrorCode.FAILED_TO_HANDLE, await _refusal(hass, exc, lang))
            return response
        voice_undo.remember(hass, intent_obj, "reading", before, task=target["name"], object=target["object_name"])
        response.async_set_speech(
            _sp(
                "reading_recorded",
                lang,
                value=say_number(value, lang),
                unit=f" {unit}" if unit else "",
                task=target["name"],
                object=target["object_name"],
            )
        )
        return response


async def _may_not_write(intent_obj: intent.Intent) -> intent.IntentResponse | None:
    """A refusal when the asking person may not change tasks, else None.

    A note and a purchase write what the panel's ``task/update`` and
    ``part/purchase`` and the matching services keep to admins and the
    delegated operators; by voice anybody could (audit 2026-11-14, I9-3).
    Without a user (a satellite, an automation) it passes, as the
    services do. Complete, skip and snooze are everybody's, there too."""
    user_id = intent_obj.context.user_id if intent_obj.context else None
    if user_id is None:
        return None
    user = await intent_obj.hass.auth.async_get_user(user_id)
    if user is not None and user_can_write(intent_obj.hass, user):
        return None
    response = intent_obj.create_response()
    response.async_set_error(intent.IntentResponseErrorCode.FAILED_TO_HANDLE, _sp("not_allowed", intent_obj.language))
    return response


class AddNoteIntent(intent.IntentHandler):
    """Append a dated note to a task."""

    intent_type = INTENT_ADD_NOTE
    description = (
        "Adds a note to a home-maintenance task, matched by its name: the text "
        "is appended to the task's notes as a new dated line (existing notes "
        "are kept). Use for 'add a note to the boiler saying the pressure was "
        "low'."
    )
    slot_schema = {vol.Required("name"): cv.string, vol.Required("note"): cv.string}

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        """Handle the intent."""
        hass = intent_obj.hass
        slots = self.async_validate_slots(intent_obj.slots)
        name = str(slots["name"]["value"]).strip()
        note = " ".join(str(slots["note"]["value"]).split())
        lang = intent_obj.language
        if (refused := await _may_not_write(intent_obj)) is not None:
            return refused

        target, err = _resolve_single(intent_obj, name, _task_snapshot(hass))
        if err is not None:
            return err
        assert target is not None
        response = intent_obj.create_response()
        if not note:
            response.async_set_error(intent.IntentResponseErrorCode.FAILED_TO_HANDLE, _sp("note_empty", lang))
            return response

        entry, static = _entry_and_static(hass, target)
        coordinator, err = _resolve_coordinator(intent_obj, target, name)
        if err is not None:
            return err

        existing = str(static.get("notes") or "").rstrip()
        line = f"{dt_util.now().date().isoformat()}: {note}"
        combined = f"{existing}\n{line}" if existing else line
        if len(combined) > MAX_TEXT_LENGTH:
            response.async_set_error(
                intent.IntentResponseErrorCode.FAILED_TO_HANDLE,
                _sp("note_too_long", lang, task=target["name"]),
            )
            return response

        before = voice_undo.capture(hass, target["entry_id"], target["task_id"])
        write_task(hass, entry, target["task_id"], {**static, "notes": combined})
        await coordinator.async_refresh_now()
        voice_undo.remember(hass, intent_obj, "note", before, task=target["name"], object=target["object_name"])
        response.async_set_speech(_sp("note_added", lang, task=target["name"], object=target["object_name"]))
        return response


async def _person_name(hass: Any, user_id: str) -> str:
    """How the household calls a user (helpers/assignees), else the raw id."""
    return await person_display_name(hass, user_id) or user_id


class WhoseTurnIntent(intent.IntentHandler):
    """Say who is responsible for a task (the current turn on a rotation)."""

    intent_type = INTENT_WHOSE_TURN
    description = (
        "Tells who is responsible for a home-maintenance task, matched by its "
        "name — on a rotating chore, whose turn it is now. Use for 'whose turn "
        "is it to mow the lawn?'."
    )
    slot_schema = {vol.Required("name"): cv.string}

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        """Handle the intent."""
        hass = intent_obj.hass
        slots = self.async_validate_slots(intent_obj.slots)
        name = str(slots["name"]["value"]).strip()
        lang = intent_obj.language

        target, err = _resolve_single(intent_obj, name, _task_snapshot(hass))
        if err is not None:
            return err
        assert target is not None
        response = intent_obj.create_response()
        fields = {"task": target["name"], "object": target["object_name"]}
        user_id = target.get("responsible_user_id")
        if not user_id and (shared := target.get("user_ids")):
            # Shared with people and nobody on duty (discussion #110): say so,
            # and who it is shared with.
            names = [await _person_name(hass, uid) for uid in shared]
            response.async_set_speech(_sp("turn_shared", lang, users=", ".join(names), **fields))
        elif not user_id:
            response.async_set_speech(_sp("turn_nobody", lang, **fields))
        elif user_id == _asking_user(intent_obj):
            response.async_set_speech(_sp("turn_you", lang, **fields))
        else:
            response.async_set_speech(_sp("turn_user", lang, user=await _person_name(hass, user_id), **fields))
        return response


class ShoppingListIntent(intent.IntentHandler):
    """Name the spare parts that are running low."""

    intent_type = INTENT_SHOPPING_LIST
    description = (
        "Lists the spare parts and consumables whose tracked stock is at or "
        "below their reorder threshold — what needs buying. Use for 'what do "
        "we need to buy?'. For low device batteries use the low-batteries tool."
    )
    slot_schema: dict[Any, Any] = {}

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        """Handle the intent."""
        lang = intent_obj.language
        response = intent_obj.create_response()
        low = sorted(
            # What is on order is bought, as on the shopping list (#261).
            (
                p
                for p in _part_snapshot(intent_obj.hass)
                if not p["on_order"] and is_part_low(p, p["stock"], p.get("restoring"))
            ),
            key=lambda p: p["name"].casefold(),
        )
        if not low:
            response.async_set_speech(_sp("buy_none", lang))
            return response
        items = _spoken_list([_sp("buy_item", lang, part=p["name"], stock=say_number(p["stock"], lang)) for p in low], lang)
        response.async_set_speech(_sp_n("buy_list", lang, len(low), count=len(low), items=items))
        return response


class BoughtPartIntent(intent.IntentHandler):
    """Put bought spare parts into stock."""

    intent_type = INTENT_BOUGHT_PART
    description = (
        "Records that spare parts / consumables were bought, matched by the "
        "part's name: adds quantity to the tracked stock (what is on order, "
        "else the part's usual restock amount, when no quantity is given) and closes its open buy "
        "reminder. quantity counts what was bought — packages when the part "
        "has a package size (two 500 ml cans = 2). Use for 'I bought four "
        "water filters'."
    )
    slot_schema = {
        vol.Required("name"): cv.string,
        vol.Optional("quantity"): vol.All(not_bool_float, vol.Range(min=0.01, max=MAX_PART_STOCK)),
    }

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        """Handle the intent."""
        hass = intent_obj.hass
        slots = self.async_validate_slots(intent_obj.slots)
        name = str(slots["name"]["value"]).strip()
        lang = intent_obj.language
        if (refused := await _may_not_write(intent_obj)) is not None:
            return refused

        part, err = _resolve_part(intent_obj, name)
        if err is not None:
            return err
        assert part is not None
        response = intent_obj.create_response()
        entry = hass.config_entries.async_get_entry(part["entry_id"])
        if entry is None:
            response.async_set_error(
                intent.IntentResponseErrorCode.FAILED_TO_HANDLE, _sp("part_not_found", lang, name=name)
            )
            return response
        # What was bought: packages when the part has a package size (#98
        # follow-up — "I bought two cans"), else units. Said without a number
        # it is what was ordered, as when the reminder is completed by voice
        # (bug audit 2026-12-22, C5).
        spoken = slots.get("quantity", {}).get("value")
        quantity = packages_bought(part, spoken if spoken is not None else packages_on_order(entry, part["part_id"]))
        buy_task = open_buy_task_id(entry, part["part_id"])
        before = voice_undo.capture(hass, part["entry_id"], buy_task)
        # Booked like Bought… in the panel: the completion of the part's buy
        # reminder, the open one or a new one, so the purchase reaches the
        # history and the spending. Without an open reminder only the stock
        # moved (DRY audit 2026-10-30, BI6-A2).
        try:
            result = await async_part_purchase(
                hass,
                entry,
                part["part_id"],
                quantity=quantity,
                notes=COMPLETION_PROVENANCE_NOTES["voice"],
                completed_by=_asking_user(intent_obj),
                source="voice",
                unattended=True,
            )
        except ServiceValidationError:
            result = None
        if result is None:
            # Refused (the object holds the most tasks it may): the cans are
            # on the shelf all the same.
            await async_change_part_stock(hass, entry, part["part_id"], delta=restock_units(part, quantity))
        elif buy_task is None:
            # A reminder made for this purchase: the undo takes it away again.
            before.task_id = result["task_id"]
        voice_undo.remember(hass, intent_obj, "bought", before, part=part["name"], qty=say_number(quantity, lang))
        store = store_of(entry)
        stock = store.get_part_stock(part["part_id"]) if store is not None else None
        response.async_set_speech(
            _sp(
                "bought",
                lang,
                qty=say_number(quantity, lang),
                part=part["name"],
                stock=say_number(stock if stock is not None else quantity, lang),
            )
        )
        return response


class LowBatteriesIntent(intent.IntentHandler):
    """Name the devices whose batteries are low (battery fleet)."""

    intent_type = INTENT_LOW_BATTERIES
    description = (
        "Lists the devices whose batteries are reported low (from Battery "
        "Notes and battery sensors), with the battery types to buy. Use for "
        "'which batteries are low?'."
    )
    slot_schema: dict[Any, Any] = {}

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        """Handle the intent."""
        from .helpers.battery_fleet import battery_label, compute_overview

        lang = intent_obj.language
        response = intent_obj.create_response()
        overview = compute_overview(intent_obj.hass)
        if not overview.total:
            response.async_set_speech(_sp("batteries_unavailable", lang))
            return response
        if not overview.low:
            response.async_set_speech(_sp("batteries_none", lang))
            return response
        items = _spoken_list([_sp("battery_item", lang, device=battery_label(row), type=row["battery_type"]) for row in overview.low], lang)
        speech = _sp_n("batteries_low", lang, len(overview.low), count=len(overview.low), items=items)
        if overview.needs_now:
            needs = ", ".join(f"{qty} × {kind}" for kind, qty in overview.needs_now.items())
            speech += _sp("batteries_buy", lang, needs=needs)
        response.async_set_speech(speech)
        return response


_UNDONE_KEYS = {
    "completed": "undone_completed",
    "reading": "undone_reading",
    "skipped": "undone_skipped",
    "postponed": "undone_postponed",
    "snoozed": "undone_snoozed",
    "note": "undone_note",
    "bought": "undone_bought",
}


class UndoIntent(intent.IntentHandler):
    """Take back the speaker's last voice action."""

    intent_type = INTENT_UNDO
    description = (
        "Undoes the last home-maintenance action THIS person made by voice in "
        "the last 10 minutes (a completion, reading, skip, postponement, "
        "snooze, note or bought parts). Call it only when the user explicitly "
        "asks to undo or take back such an action."
    )
    slot_schema: dict[Any, Any] = {}

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        """Handle the intent."""
        hass = intent_obj.hass
        lang = intent_obj.language
        response = intent_obj.create_response()
        record = voice_undo.pop(hass, intent_obj)
        minutes = int(voice_undo.UNDO_WINDOW.total_seconds() // 60)
        if record is None:
            response.async_set_speech(_sp("undo_none", lang, minutes=minutes))
            return response
        label = record.speech.get("task") or record.speech.get("part") or ""
        # As the panel's Undo: wait out a reload of the object, or the task
        # is not put back while its stock is (review 2026-12-06, H6).
        await async_wait_object_ready(hass, record.before.entry_id)
        if voice_undo.task_out_of_reach(hass, record):
            # Still not loaded, or disabled: nothing is put back, and the
            # answer says so. The record stays for another try (review
            # 2026-12-06, H6).
            voice_undo.keep(hass, intent_obj, record)
            response.async_set_error(intent.IntentResponseErrorCode.FAILED_TO_HANDLE, _sp("undo_not_loaded", lang, task=label))
            return response
        if not voice_undo.unchanged_since(hass, record):
            response.async_set_error(
                intent.IntentResponseErrorCode.FAILED_TO_HANDLE, _sp("undo_changed", lang, task=label)
            )
            return response
        await voice_undo.async_restore(hass, record)
        response.async_set_speech(_sp(_UNDONE_KEYS[record.kind], lang, **record.speech))
        return response
