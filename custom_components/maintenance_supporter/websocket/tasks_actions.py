"""Task action WS handlers: complete / quick_complete / skip / reset."""

from __future__ import annotations

from datetime import datetime
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util

from ..const import (
    CONF_PARTS,
    CONF_TASKS,
    MAX_CHECKLIST_ITEM_LENGTH,
    MAX_CHECKLIST_ITEMS,
    MAX_COST,
    MAX_DATE_LENGTH,
    MAX_DURATION_MINUTES,
    MAX_TEXT_LENGTH,
    MAX_TIMESTAMP_LENGTH,
    MIN_COST,
)
from ..domain import tasks as domain_tasks
from ..domain.errors import DomainError
from ..helpers import voice_undo
from ..helpers.aggregate import async_commit_store, object_id_for_entry, object_name
from ..helpers.assignees import shared_user_ids
from ..helpers.completion_photos import MAX_COMPLETION_PHOTOS, normalize_photo_doc_ids
from ..helpers.completion_requirements import own_photo_doc_ids, quick_complete_on
from ..helpers.dates import is_past_dated
from ..helpers.numbers import not_bool_float, not_bool_int, strict_float
from ..helpers.object_ready import async_wait_object_ready
from ..helpers.parts import MAX_PART_STOCK, sanitize_consumes_parts, valid_expiry
from ..helpers.phases import effective_field
from ..helpers.reading_slots import resolve_reading_values
from ..helpers.result_check import COMPLETION_RESULTS
from ..helpers.shared_parts import foreign_part_resolver
from ..helpers.ws_errors import send_domain_error, send_exception_error
from . import (
    ID_FIELD,
    READING_VALUES_FIELD,
    USED_PARTS_FIELD,
    _load_object_task,
    _parse_iso_date,
)

# ---------------------------------------------------------------------------
# Task Actions (Complete / Skip / Reset)
# ---------------------------------------------------------------------------


def _refuse_too_early(connection: websocket_api.ActiveConnection, msg: dict[str, Any], rd: Any) -> bool:
    """Send ``too_early`` and return True when the completion window forbids
    completing the task now — the ONE pre-check shared by the complete and
    quick-complete commands (the coordinator choke point raises the same key
    for callers that skip it, e.g. the HA service)."""
    coordinator = getattr(rd, "coordinator", None)
    if coordinator is None or not coordinator.completion_blocked(msg["task_id"]):
        return False
    connection.send_error(msg["id"], "too_early", "Task can only be completed closer to its due date")
    return True


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/complete",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        vol.Optional("notes"): vol.Any(vol.All(str, vol.Length(max=MAX_TEXT_LENGTH)), None),
        vol.Optional("cost"): vol.Any(vol.All(not_bool_float, vol.Range(min=MIN_COST, max=MAX_COST)), None),
        vol.Optional("duration"): vol.Any(vol.All(not_bool_int, vol.Range(min=0, max=MAX_DURATION_MINUTES)), None),
        # Restrict checklist_state to {string-key (≤500): bool, ...} with
        # a hard cap on entries. Without this, attackers (or bad clients)
        # could inflate the per-task history with arbitrarily large dicts.
        vol.Optional("checklist_state"): vol.Any(
            vol.All(
                {vol.All(str, vol.Length(max=MAX_CHECKLIST_ITEM_LENGTH)): bool},
                vol.Length(max=MAX_CHECKLIST_ITEMS),
            ),
            None,
        ),
        vol.Optional("feedback"): vol.Any(vol.All(str, vol.Length(max=MAX_TEXT_LENGTH)), None),
        # D#321: passed or failed, the answer of a task that asks.
        vol.Optional("result"): vol.Any(vol.In(COMPLETION_RESULTS), None),
        # #133: when the maintenance was actually performed (ISO datetime,
        # naive = local). Backfills a past completion; must not be in the
        # future — the coordinator validates and splits latest-vs-backfill.
        vol.Optional("completed_at"): vol.Any(vol.All(str, vol.Length(max=MAX_TIMESTAMP_LENGTH)), None),
        # QR deep-link fallback: the panel asserts the scan on a tag-gated task
        # whose quick-complete needs the full dialog (bug audit 2026-08-29).
        vol.Optional("via_tag_scan"): bool,
        # Optional completion photos (#161): doc_ids of already-uploaded
        # images (via the document upload endpoint, tagged "photo"). The
        # scalar form is what pre-2.75 clients send — merged into the list.
        vol.Optional("photo_doc_ids"): vol.Any(
            vol.All([ID_FIELD], vol.Length(max=MAX_COMPLETION_PHOTOS)),
            None,
        ),
        vol.Optional("photo_doc_id"): vol.Any(ID_FIELD, None),
        # Meter readings (v2.20, #83): the recorded value for `reading` tasks.
        # Wide numeric bounds — meters count high, temperatures go negative.
        vol.Optional("reading_value"): vol.Any(vol.All(not_bool_float, vol.Range(min=-1e12, max=1e12)), None),
        # #161 phase 2: {slot_id: value} for a task with reading slots; None
        # skips a meter this time (shared shape with the history edit).
        vol.Optional("reading_values"): READING_VALUES_FIELD,
        # Spare parts: on an auto-created "buy" task, how many units were
        # actually bought (dialog override of the part's restock_quantity).
        vol.Optional("restock_quantity"): vol.Any(vol.All(strict_float, vol.Range(min=0.01, max=MAX_PART_STOCK)), None),
        # #99: the parts actually used on THIS completion. An explicit list
        # (even an empty one) REPLACES the task's automatic consumes_parts
        # deduction; omitting the key keeps the automatic behaviour.
        vol.Optional("used_parts"): USED_PARTS_FIELD,
        # D#292: a buy task's purchase, the date on the package.
        vol.Optional("restock_expires"): vol.Any(vol.All(str, vol.Length(max=MAX_DATE_LENGTH)), None),
        # #293, on a rotation: who did it when that is not the account's own
        # person (somebody the task is shared with), and whether the person
        # on duty keeps the turn. The completion dialog's two answers.
        vol.Optional("done_by"): vol.Any(ID_FIELD, None),
        vol.Optional("keep_turn"): vol.Any(bool, None),
        # A row of the panel's bulk Complete: the mark its rows share, so
        # the run's toast can take each of them back (task/undo).
        vol.Optional("batch"): ID_FIELD,
    }
)
@websocket_api.async_response
async def ws_complete_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Mark a task as completed."""
    # A9-1: the object may be reloading (a part's buy reminder, an edit,
    # undo); wait for it rather than answer that it is not there.
    await async_wait_object_ready(hass, msg["entry_id"])
    ctx = _load_object_task(hass, connection, msg, merged=True, need_coordinator=True)
    if ctx is None:
        return
    _entry, rd, slot_task = ctx

    # #293: the dialog may name who did it, but only somebody the task is
    # shared with (or the account itself). The history keeps the account.
    account = connection.user.id if connection.user else None
    done_by = msg.get("done_by") or None
    if done_by and done_by != account and done_by not in shared_user_ids(slot_task):
        connection.send_error(msg["id"], "invalid_input", "done_by is nobody this task is shared with")
        return

    # #133: an optional backdated completion moment. Parsed here (the schema
    # can only cheaply cap the length); range/future validation lives in the
    # coordinator choke point shared with the HA service.
    completed_at: datetime | None = None
    if msg.get("completed_at"):
        completed_at = dt_util.parse_datetime(msg["completed_at"])
        if completed_at is None:
            connection.send_error(
                msg["id"],
                "invalid_format",
                f"completed_at is not a valid ISO datetime: {msg['completed_at']!r}",
            )
            return

    # D#292: the date on the package of what a buy task brought in. As for
    # Bought, not one before the day it was bought: the morning pass would
    # take the purchase off the stock again (bug review 2026-12-05, P10-2).
    restock_expires = None
    if msg.get("restock_expires"):
        restock_expires = _parse_iso_date(connection, msg["id"], msg["restock_expires"], field="restock_expires")
        if restock_expires is None:
            return
        bought_on = (dt_util.as_local(completed_at) if completed_at else dt_util.now()).date()
        if not valid_expiry(restock_expires, bought_on):
            connection.send_error(msg["id"], "invalid_date", "restock_expires must not be before the day it was bought")
            return

    # The earliest-completion window guards against doing the work too early
    # — recording a completion that already happened on a PAST day is a
    # history correction, not early work, so it bypasses the gate. A
    # today-dated completed_at still honours it.
    if not is_past_dated(completed_at) and _refuse_too_early(connection, msg, rd):
        return

    # #99: validate the per-completion selection against the object's parts
    # (unknown ids drop, quantities round) — absent stays absent so the
    # automatic consumes_parts path is untouched.
    used_parts = msg.get("used_parts")
    if used_parts is not None:
        used_parts = sanitize_consumes_parts(
            used_parts,
            set(_entry.data.get(CONF_PARTS) or {}),
            foreign_part_ids=foreign_part_resolver(hass),
        )

    # #161 phase 2: resolve the slot values into the history snapshot.
    reading_values = None
    if msg.get("reading_values"):
        try:
            reading_values = (
                resolve_reading_values(
                    slot_task.get("readings") or [], msg["reading_values"], default_unit=slot_task.get("reading_unit")
                )
                or None
            )
        except ValueError as err:
            connection.send_error(msg["id"], "invalid_input", str(err))
            return

    # Only this object's uploaded files count as completion photos — a
    # foreign doc id satisfied a required photo and got linked (and later
    # re-homed by task/move). This command is the one completion surface
    # that carries photos (bug audit 2026-09-26).
    photo_doc_ids = own_photo_doc_ids(
        hass, object_id_for_entry(_entry), normalize_photo_doc_ids(msg.get("photo_doc_ids"), msg.get("photo_doc_id"))
    )

    # The same task completed seconds ago (a second device, a double tap):
    # the coordinator drops this one. Answered as such, with no Undo — the
    # Undo would have restored the first completion's own result.
    repeat_age = rd.coordinator.double_tap_age(msg["task_id"]) if completed_at is None else None
    before = _undo_capture(hass, msg)
    try:
        await rd.coordinator.complete_maintenance(
            source="panel",
            task_id=msg["task_id"],
            notes=msg.get("notes"),
            cost=msg.get("cost"),
            duration=msg.get("duration"),
            checklist_state=msg.get("checklist_state"),
            feedback=msg.get("feedback"),
            result=msg.get("result"),
            photo_doc_ids=photo_doc_ids or None,
            reading_value=msg.get("reading_value"),
            reading_values=reading_values,
            restock_quantity=msg.get("restock_quantity"),
            restock_expires=restock_expires,
            # null = the dialog's date field was emptied: no date at all.
            restock_undated="restock_expires" in msg and msg["restock_expires"] is None,
            used_parts=used_parts,
            completed_at=completed_at,
            # The account: taken from the authenticated connection, never
            # from the payload. It is who did it unless the dialog named
            # somebody the task is shared with (done_by, checked above); the
            # history then keeps the account as completed_via. The credit
            # feeds the `least_completed` rotation and satisfies a task
            # requiring the "user" detail.
            completed_by=account,
            done_by=done_by,
            keep_turn=msg.get("keep_turn"),
            # The panel sets this only on the QR deep-link fallback (a scanned
            # sticker whose task has no quick-complete defaults) - same trust
            # level as task/quick_complete (bug audit 2026-08-29).
            tag_verified=bool(msg.get("via_tag_scan")),
        )
    except ServiceValidationError as err:
        # Validation refusals (missing required details, future completed_at).
        # The dialog normally prevents these, so reaching here means an
        # older/cached frontend or a scripted call — answer with the
        # exception's own key rather than a traceback.
        send_exception_error(connection, msg["id"], err, "completion_details_required")
        return
    if repeat_age is not None:
        connection.send_result(msg["id"], _already_recorded(repeat_age))
        return
    undo = _remember_for_undo(hass, connection, _entry, slot_task, before, batch=msg.get("batch"))
    connection.send_result(msg["id"], {"success": True, "undo": undo})


def _already_recorded(age: float) -> dict[str, Any]:
    """The answer to a completion the double-tap guard dropped: it is done
    (by the first tap), nothing new to undo, and how long ago that was."""
    return {"success": True, "undo": False, "already_recorded_seconds": max(1, round(age))}


# v1.3.0: One-tap completion using values pre-configured on the task.
# Used by the "quick_complete" QR scan path. Falls back with `no_defaults`
# error when the task has no quick_complete_defaults — frontend then
# routes the user to the normal complete dialog.
@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/quick_complete",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        # #233: "qr" (the code on the thing, proof of presence) or "panel"
        # (one tap in the panel or on a dashboard card).
        vol.Optional("source", default="qr"): vol.In(["qr", "panel"]),
    }
)
@websocket_api.async_response
async def ws_quick_complete_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Complete a task with *Quick complete* on (#233), recording its prefill."""
    # A9-1: the object may be reloading (a part's buy reminder, an edit,
    # undo); wait for it rather than answer that it is not there.
    await async_wait_object_ready(hass, msg["entry_id"])
    ctx = _load_object_task(hass, connection, msg, need_coordinator=True)
    if ctx is None:
        return
    _entry, rd, task = ctx

    if _refuse_too_early(connection, msg, rd):
        return

    if not quick_complete_on(task):
        # Frontend fallback: open the normal complete dialog so the user
        # is never stuck staring at a useless QR scan.
        connection.send_error(
            msg["id"],
            "no_defaults",
            "Quick complete is off for this task; open the complete dialog instead",
        )
        return

    source = msg.get("source", "qr")
    repeat_age = rd.coordinator.double_tap_age(msg["task_id"])  # see ws_complete_task
    before = _undo_capture(hass, msg)
    try:
        await rd.coordinator.complete_maintenance(
            source=source,
            task_id=msg["task_id"],
            quick=True,
            # The QR sticker hangs ON the thing — scanning it is presence.
            # A tap in the panel or on a card is not.
            tag_verified=source == "qr",
            completed_by=connection.user.id if connection.user else None,
        )
    except ServiceValidationError as err:
        # The task demands details the quick-complete defaults do not cover —
        # same fallback as `no_defaults`: the caller opens the full dialog.
        # Other refusals (too_early, task_inactive) keep their own key.
        send_exception_error(connection, msg["id"], err, "completion_details_required")
        return
    if repeat_age is not None:
        connection.send_result(msg["id"], {**_already_recorded(repeat_age), "via": "quick"})
        return
    undo = _remember_for_undo(hass, connection, _entry, task, before)
    connection.send_result(msg["id"], {"success": True, "via": "quick", "undo": undo})


def _undo_capture(hass: HomeAssistant, msg: dict[str, Any]) -> Any:
    """What a completion is about to change — for the person's Undo."""
    return voice_undo.capture(hass, msg["entry_id"], msg["task_id"])


def _remember_for_undo(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    entry: Any,
    task: dict[str, Any],
    before: Any,
    *,
    batch: str | None = None,
) -> bool:
    """Let whoever just completed take it back: the panel's and the card's
    toast offer Undo for ten minutes — one level per person, the same record
    their voice's "undo that" reaches (helpers/voice_undo). False when the
    completion changed nothing (a double tap the guard swallowed): no Undo.
    ``batch``: a row of a bulk run, kept with the run's other rows as well."""
    return voice_undo.remember_as(
        hass,
        voice_undo.user_actor(connection.user.id if connection.user else None),
        "completed",
        before,
        batch=batch,
        task=str(task.get("name") or ""),
        object=object_name(entry),
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/undo",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        # The bulk run this completion was a row of (task/complete's mark):
        # reaches that row although the person's last action is another one.
        vol.Optional("batch"): ID_FIELD,
    }
)
@websocket_api.async_response
async def ws_undo_completion(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Take back the caller's own last completion of this task (the panel's
    and the card's Undo). Restores the record, the cycle anchor, the phase,
    the learning and the parts stock; refuses when the person's last action
    was another task, the ten minutes are over, or the task changed since.
    What already happened outside stays: events, notifications, and a
    completion action — the answer says when the task has one. With
    ``batch`` the completion is a row of the caller's last bulk run."""
    # The object may be reloading (the completion's own buy reminder, an
    # edit): without its coordinator the task was not put back, the stock
    # was, and the answer said success (review 2026-12-06, H6).
    await async_wait_object_ready(hass, msg["entry_id"])
    who = voice_undo.user_actor(connection.user.id if connection.user else None)
    batch = msg.get("batch")
    record = (
        voice_undo.peek_batch(hass, who, batch, msg["entry_id"], msg["task_id"]) if batch else voice_undo.peek_as(hass, who)
    )
    if (
        record is None
        or record.kind != "completed"
        or record.before.entry_id != msg["entry_id"]
        or record.before.task_id != msg["task_id"]
    ):
        connection.send_error(msg["id"], "nothing_to_undo", "Nothing to undo for this task")
        return
    if voice_undo.task_out_of_reach(hass, record):
        # Still not loaded after the wait, or disabled: the stock would go
        # back without the completion. Refused, and the record is kept for
        # another try inside its ten minutes (review 2026-12-06, H6).
        connection.send_error(msg["id"], "not_loaded", "Object not loaded")
        return
    voice_undo.forget(hass, who, record)
    if not voice_undo.unchanged_since(hass, record):
        connection.send_error(msg["id"], "changed_since", "The task changed since the completion")
        return
    await voice_undo.async_restore(hass, record)
    entry = hass.config_entries.async_get_entry(msg["entry_id"])
    task = ((entry.data.get(CONF_TASKS) or {}).get(msg["task_id"]) or {}) if entry is not None else {}
    connection.send_result(msg["id"], {"success": True, "action_ran": bool(task.get("on_complete_action"))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/skip",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        vol.Optional("reason"): vol.Any(vol.All(str, vol.Length(max=MAX_TEXT_LENGTH)), None),
        # Record the skipped cycle as MISSED (was due, never done) rather than a
        # deliberate skip — clearer history + compliance views.
        vol.Optional("as_missed", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_skip_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Skip the current maintenance cycle."""
    # A9-1: the object may be reloading (a part's buy reminder, an edit,
    # undo); wait for it rather than answer that it is not there.
    await async_wait_object_ready(hass, msg["entry_id"])
    ctx = _load_object_task(hass, connection, msg, need_coordinator=True)
    if ctx is None:
        return
    _entry, rd, _task = ctx

    try:
        await rd.coordinator.skip_maintenance(
            task_id=msg["task_id"],
            reason=msg.get("reason"),
            as_missed=msg.get("as_missed", False),
        )
    except ServiceValidationError as err:
        # #150: the task carries a skip lock; an inactive task keeps its own
        # key (task_inactive_skip) so the panel can say why.
        send_exception_error(connection, msg["id"], err, "skip_disabled")
        return
    connection.send_result(msg["id"], {"success": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/reset",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        vol.Optional("date"): vol.Any(vol.All(str, vol.Length(max=MAX_DATE_LENGTH)), None),
    }
)
@websocket_api.async_response
async def ws_reset_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Reset the last performed date."""
    # A9-1: the object may be reloading (a part's buy reminder, an edit,
    # undo); wait for it rather than answer that it is not there.
    await async_wait_object_ready(hass, msg["entry_id"])
    ctx = _load_object_task(hass, connection, msg, need_coordinator=True)
    if ctx is None:
        return
    _entry, rd, _task = ctx

    reset_date = None
    if msg.get("date"):
        # A reset marks a day the work WAS done — a future one (read tier:
        # any household member) overflowed the schedule math and took the
        # object down (bug audit 2026-09-27).
        reset_date = _parse_iso_date(connection, msg["id"], msg["date"], field="date", not_future=True)
        if reset_date is None:
            return

    try:
        await rd.coordinator.reset_maintenance(
            task_id=msg["task_id"],
            date=reset_date,
        )
    except ServiceValidationError as err:
        # An archived / disabled / paused task keeps its own key (task_inactive).
        send_exception_error(connection, msg["id"], err, "task_inactive")
        return
    connection.send_result(msg["id"], {"success": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/set_phase",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        # Index into phase_sequence — which cycle step is due NEXT.
        vol.Required("cursor"): vol.All(int, vol.Range(min=0, max=100)),
    }
)
@websocket_api.async_response
async def ws_set_task_phase(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Set which phase of a cyclic task is due next (#139).

    The explicit correction path ("I'm actually at step 3") — completions
    rotate the cursor themselves and there is deliberately no phase picker
    in the complete dialog.
    """
    ctx = _load_object_task(hass, connection, msg, need_store=True, need_coordinator=True)
    if ctx is None:
        return
    _entry, rd, task = ctx
    sequence = task.get("phase_sequence") or []
    if not (task.get("phases") and sequence):
        connection.send_error(msg["id"], "no_phases", "Task has no phase cycle")
        return
    if msg["cursor"] >= len(sequence):
        connection.send_error(
            msg["id"], "invalid_cursor", f"cursor must be < {len(sequence)}"
        )
        return
    rd.store.set_phase_cursor(msg["task_id"], msg["cursor"])
    await async_commit_store(rd)
    connection.send_result(msg["id"], {"success": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/postpone",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        vol.Required("until"): vol.All(str, vol.Length(max=MAX_DATE_LENGTH)),
    }
)
@websocket_api.async_response
async def ws_postpone_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Postpone the current occurrence to a chosen date (per-occurrence defer)."""
    ctx = _load_object_task(hass, connection, msg, need_coordinator=True)
    if ctx is None:
        return
    _entry, rd, _task = ctx

    until = _parse_iso_date(connection, msg["id"], msg["until"], field="until")
    if until is None:
        return
    # How far and how early a postpone may go is the coordinator's rule (a
    # day in the past, more than one maximum interval out: bug audit
    # 2026-09-27); this command had its own copy of the second (DRY audit
    # 2026-10-30, BI6-B10).
    try:
        await rd.coordinator.async_postpone_task(msg["task_id"], until)
    except ServiceValidationError as err:
        send_exception_error(connection, msg["id"], err, "task_inactive")
        return
    connection.send_result(msg["id"], {"success": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/snooze",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
    }
)
@websocket_api.async_response
async def ws_snooze_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Snooze a task's notifications for the configured snooze duration.

    Surfaces the existing notification-action snooze on the panel. Suppresses
    due-soon/overdue/triggered reminders for ``snooze_duration_hours`` — it does
    not change the task's schedule or state.
    """
    if _load_object_task(hass, connection, msg) is None:
        return

    try:
        snoozed = domain_tasks.snooze_task(hass, msg["entry_id"], msg["task_id"])
    except DomainError as err:
        send_domain_error(connection, msg["id"], err)
        return
    connection.send_result(msg["id"], {"success": True, **snoozed})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/checklist_progress",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        # Same shape/caps as task/complete's checklist_state.
        vol.Required("checklist_state"): vol.All(
            {vol.All(str, vol.Length(max=MAX_CHECKLIST_ITEM_LENGTH)): bool},
            vol.Length(max=MAX_CHECKLIST_ITEMS),
        ),
    }
)
@websocket_api.async_response
async def ws_checklist_progress(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """#73: persist in-cycle checklist ticks WITHOUT completing the task.

    The dict REPLACES the stored progress (the client sends the full current
    state — idempotent, no per-item race). Keys are the item TEXTS, so ticks
    survive reordering and a renamed step drops its tick. Unknown keys (items
    no longer on the checklist) are dropped on write; completing or skipping
    the task clears the progress for the next cycle.

    Deliberately the same tier as task/complete (plain authenticated): ticking
    a step IS doing the work — the same household member who may complete the
    task must be able to record partial progress.
    """
    # Merged view: the phase cursor lives in the Store. A phased task (#139)
    # shows the CURRENT phase's checklist; validating against the task-level
    # list dropped every tick on it (bug audit 2026-09-26).
    # Progress lives ONLY in the Store (no legacy fallback): a Store that
    # failed to load answers "not_loaded" like every other Store command —
    # this one had its own "storage_unavailable" (DRY audit 2026-10-12, BI5-A11).
    ctx = _load_object_task(hass, connection, msg, merged=True, need_coordinator=True, need_store=True)
    if ctx is None:
        return
    _entry, rd, task = ctx
    task_items = set(effective_field(task, "checklist") or [])
    state = {item: bool(done) for item, done in msg["checklist_state"].items() if item in task_items}
    rd.store.set_checklist_progress(msg["task_id"], state)
    await async_commit_store(rd)
    connection.send_result(msg["id"], {"success": True, "checklist_state": state})
