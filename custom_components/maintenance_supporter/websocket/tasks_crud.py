"""Task create / update / delete / duplicate WS handlers."""

from __future__ import annotations

import re
from collections.abc import Mapping
from copy import deepcopy
from datetime import datetime, time
from typing import Any
from uuid import uuid4

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from ..const import (
    BATTERY_FLEET_TASK_FLAG,
    CONF_OBJECT,
    CONF_PARTS,
    CONF_TASKS,
    DOMAIN,
    FLAT_SCHEDULE_TYPES,
    MAX_ASSIGNEE_POOL,
    MAX_CHECKLIST_ITEM_LENGTH,
    MAX_CHECKLIST_ITEMS,
    MAX_DATE_LENGTH,
    MAX_ENTITY_SLUG_LENGTH,
    MAX_ICON_LENGTH,
    MAX_LABEL_LENGTH,
    MAX_LABELS,
    MAX_META_LENGTH,
    MAX_MIRROR_TODO_LISTS,
    MAX_NAME_LENGTH,
    MAX_NFC_TAG_LENGTH,
    MAX_NOTIFY_ICON_LENGTH,
    MAX_READING_UNIT_LENGTH,
    MAX_TEXT_LENGTH,
    MAX_TYPE_LENGTH,
    MAX_URL_LENGTH,
    MIRROR_TODO_ENTITY_PATTERN,
    HistoryEntryType,
)
from ..helpers.aggregate import check_nfc_tag_duplicate, get_runtime_data, get_store
from ..helpers.completion_requirements import sanitize_required_completion_fields
from ..helpers.dates import INTERVAL_UNITS
from ..helpers.entry_tasks import write_task
from ..helpers.global_options import get_default_warning_days
from ..helpers.notify_icons import is_valid_icon
from ..helpers.parts import PART_REF_FIELD, sanitize_consumes_parts
from ..helpers.permissions import require_write
from ..helpers.phases import apply_phase_fields, clamp_phase_cursor
from ..helpers.reading_slots import sanitize_reading_slots
from ..helpers.result_check import cap_result_fields
from ..helpers.rule_edit import apply_rule_edit
from ..helpers.sanitize import (
    cap_action_field,
    cap_quick_complete_defaults_field,
    normalize_people,
    sanitize_complete_when,
    sanitize_labels,
    sanitize_mirror_todo_entities,
    sanitize_notification_texts,
    settle_action_owner,
    stamp_action_owner,
    strip_task_runtime_state,
)
from ..helpers.schedule import (
    FLAT_RECURRENCE_KEYS,
    KIND_INTERVAL,
    KIND_ONE_TIME,
    TIME_BASED_NEEDS_INTERVAL,
    WEEKDAYS_NEED_A_DAY,
    Schedule,
    flat_recurrence_refusal,
    implied_schedule_type,
    keep_month_filter,
    nested_schedule_refusal,
)
from ..helpers.shared_parts import foreign_part_resolver
from ..helpers.task_apply import async_apply_task_edits, note_task_edit
from ..helpers.task_fields import (
    EARLIEST_COMPLETION_RANGE,
    INTERVAL_ANCHORS,
    INTERVAL_DAYS_RANGE,
    REQUIRABLE_COMPLETION_FIELDS,
    ROTATION_STRATEGY_VALUES,
    TASK_PRIORITIES,
    WARNING_DAYS_RANGE,
)
from ..helpers.task_origin import ORIGIN_KEY
from ..helpers.task_persist import TaskMoveRefused, async_delete_task, async_move_task, async_persist_task
from ..helpers.template_rule import TranslatableError, writes_new_template
from ..helpers.todo_mirror import mirror_todo_error
from ..helpers.url_safety import is_safe_url
from ..helpers.ws_errors import (
    send_archived_object_error,
    send_task_limit_error,
    send_translated_error,
    send_unsafe_url_error,
)
from ..models.shapes import HistoryEntry
from ..parts_runtime import disable_buy_reminder
from . import (
    ID_FIELD,
    _load_object_entry,
    _load_object_task,
    _parse_iso_date,
)
from .tasks_validation import _validate_trigger_config

_ENTITY_SLUG_RE = re.compile(r"[a-z0-9_]+")


def _validate_entity_slug(connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> bool:
    """False (after sending ``invalid_entity_slug``) when ``msg["entity_slug"]``
    is present, not None and malformed — shared by create and update."""
    slug = msg.get("entity_slug")
    if slug is None or _ENTITY_SLUG_RE.fullmatch(slug):
        return True
    connection.send_error(
        msg["id"],
        "invalid_entity_slug",
        "entity_slug must match [a-z0-9_]+ (lowercase, digits, underscores only)",
    )
    return False


def _validate_notify_icon(connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> bool:
    """False (after sending ``invalid_icon``) when ``msg["notify_icon"]`` is a
    non-empty string that is not a well-formed ``mdi:`` name (#185). Strips
    the value in place; ``None`` / ``""`` mean "no override" and pass.
    Shared by create and update — the update path's raw field-map copy
    would otherwise persist whatever the client sent."""
    raw = msg.get("notify_icon")
    if raw is None:
        return True
    icon = raw.strip() if isinstance(raw, str) else raw
    msg["notify_icon"] = icon or None
    if not icon or is_valid_icon(icon):
        return True
    connection.send_error(
        msg["id"],
        "invalid_icon",
        "notify_icon must be an mdi: icon name (e.g. mdi:air-filter)",
    )
    return False


def _normalize_nfc_tag(
    hass: HomeAssistant,
    msg: dict[str, Any],
    warnings: list[str],
    *,
    exclude_task_id: str | None = None,
) -> str | None:
    """Normalise ``msg["nfc_tag_id"]`` in place (""/whitespace -> None) and
    append the duplicate-tag warning when another task already carries it.
    Returns the normalised value — shared by create and update."""
    nfc_val = (msg.get("nfc_tag_id") or "").strip() or None
    msg["nfc_tag_id"] = nfc_val
    if nfc_val:
        nfc_warn = check_nfc_tag_duplicate(hass, nfc_val, exclude_task_id=exclude_task_id)
        if nfc_warn:
            warnings.append(nfc_warn)
    return nfc_val


def _refuse_template_writer(
    connection: websocket_api.ActiveConnection, msg_id: int, new_rule: Any, stored_rule: Any
) -> bool:
    """A template rule is an administrator's to write. Answers the refusal
    and returns True when ``new_rule`` puts a new or changed template into
    the task and the caller is no administrator.

    A template reads every state in Home Assistant and is rendered from
    then on, whoever looks at the task: more than the write tier hands an
    operator (helpers/permissions.py), who edits tasks and nothing else.
    Everything else about a task with a template rule stays theirs to
    edit; the template then comes back as it was stored."""
    if not writes_new_template(new_rule, stored_rule):
        return False
    user = connection.user
    if user is not None and user.is_admin:
        return False
    send_translated_error(
        connection,
        msg_id,
        "unauthorized",
        "Only an administrator can add or change a template rule",
        translation_key="template_admin_only",
    )
    return True


def _send_trigger_errors(connection: websocket_api.ActiveConnection, msg_id: int, errors: list[str]) -> None:
    """Refuse a rule with what the check found. A template's refusal is
    answered with its translation (the dialog shows it at the template),
    the others as the plain list they always were."""
    first = errors[0]
    if len(errors) == 1 and isinstance(first, TranslatableError):
        send_translated_error(
            connection,
            msg_id,
            "invalid_trigger_config",
            str(first),
            translation_key=first.translation_key,
            translation_placeholders=first.placeholders or None,
        )
        return
    connection.send_error(msg_id, "invalid_trigger_config", "; ".join(errors))


def _refuse_archived_object(connection: websocket_api.ActiveConnection, msg: dict[str, Any], entry: ConfigEntry) -> bool:
    """Send ``archived`` and return True for an archived object.

    ``task/move`` refused an archived target, but ``task/create`` and
    ``task/duplicate`` added tasks to one — tasks nobody sees (the object is
    hidden) that still notified (bug audit 2026-09-26).
    """
    if not (entry.data.get(CONF_OBJECT) or {}).get("archived_at"):
        return False
    send_archived_object_error(connection, msg["id"])
    return True


def _valid_due_date(connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> bool:
    """False (after ``invalid_format``) when ``msg["due_date"]`` is set but not
    an ISO date; canonicalises it in place. The schema only capped the length,
    so any string became a one-time task's due date — which then never came
    due (bug audit 2026-09-26)."""
    if msg.get("due_date") is None:
        return True
    parsed = _parse_iso_date(connection, msg["id"], msg["due_date"], field="due_date", code="invalid_format")
    if parsed is None:
        return False
    msg["due_date"] = parsed.isoformat()
    return True


def _incoming_schedule(msg: Mapping[str, Any]) -> Schedule:
    """The nested ``schedule`` of a create or update; a one-time task's
    flat ``due_date`` folds into it. Sent beside a bare one-time schedule,
    the date was dropped and the task never came due (I9-4)."""
    raw = dict(msg["schedule"])
    if raw.get("kind") == KIND_ONE_TIME and not raw.get("due_date") and msg.get("due_date"):
        raw["due_date"] = msg["due_date"]
    return Schedule.from_dict(raw)


def _send_recurrence_refusal(connection: websocket_api.ActiveConnection, msg_id: int, refusal: str) -> None:
    """Refuse a self-contradicting flat recurrence; the one the task dialog
    can reach is translated (bug audit 2026-11-08, W8-1)."""
    if refusal == TIME_BASED_NEEDS_INTERVAL:
        send_translated_error(connection, msg_id, "invalid_input", refusal, translation_key="time_based_needs_interval")
    elif refusal == WEEKDAYS_NEED_A_DAY:
        send_translated_error(connection, msg_id, "invalid_input", refusal, translation_key="weekdays_need_a_day")
    else:
        connection.send_error(msg_id, "invalid_input", refusal)


async def _responsible_user_missing(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any], *, current: Any = None
) -> bool:
    """Send ``invalid_user`` and return True when ``responsible_user_id`` names
    no user. ``user/assign`` checked it, create/update stored any id — the
    task then showed an unknown assignee and per-user notifications went
    nowhere (bug audit 2026-09-26). Empty / None mean "unassigned"; the
    ``current`` (stored) value passes unchecked — an older client re-sends it
    on every save and must not be refused for someone else's deletion."""
    user_id = msg.get("responsible_user_id")
    if not user_id or user_id == current or await hass.auth.async_get_user(user_id) is not None:
        return False
    connection.send_error(msg["id"], "invalid_user", "User not found")
    return True


# ws_update_task: wire key -> storage key. Almost all are identity; the one
# rename is deliberate and load-bearing: the WS message envelope reserves
# "type" for command routing ({"type": "maintenance_supporter/task/update"}),
# so a task's own type must travel as "task_type" on the wire and is stored
# as "type". Do NOT "simplify" this to "type": "type" — it would collide with
# the routing key. The panel↔config-flow parity test (test_parity_task_fields)
# encodes the same task_type->type alias. Module-level so the CONTRACT-FIXTURE
# tripwire (tests/test_task_contract_fixture.py) can enumerate it: a field
# added here without extending the round-trip fixture fails that test.
TASK_UPDATE_FIELD_MAP = {
    "name": "name",
    "task_type": "type",
    "enabled": "enabled",
    "schedule_type": "schedule_type",
    "interval_days": "interval_days",
    "interval_unit": "interval_unit",
    "due_date": "due_date",
    "interval_anchor": "interval_anchor",
    "warning_days": "warning_days",
    "earliest_completion_days": "earliest_completion_days",
    "last_performed": "last_performed",
    "trigger_config": "trigger_config",
    "notes": "notes",
    "documentation_url": "documentation_url",
    "responsible_user_id": "responsible_user_id",
    "assignee_pool": "assignee_pool",
    "required_completion_fields": "required_completion_fields",
    "rotation_strategy": "rotation_strategy",
    "weekday_assignees": "weekday_assignees",
    "entity_slug": "entity_slug",
    "custom_icon": "custom_icon",
    "nfc_tag_id": "nfc_tag_id",
    "require_tag_scan": "require_tag_scan",
    "allow_skip": "allow_skip",
    "notify_enabled": "notify_enabled",
    # #185: per-task push-notification icon override.
    "notify_icon": "notify_icon",
    # #252: the task's own notification texts per kind.
    "notification_texts": "notification_texts",
    "reading_unit": "reading_unit",
    "readings": "readings",
    "consumes_parts": "consumes_parts",
    "phases": "phases",
    "phase_sequence": "phase_sequence",
    "priority": "priority",
    "checklist": "checklist",
    "labels": "labels",
    # D#183: external to-do lists the task is mirrored into while due.
    "mirror_todo_entities": "mirror_todo_entities",
    # #231: False keeps a task without its own lists off the default lists.
    "mirror_todo_use_default": "mirror_todo_use_default",
    # D#229: the entity whose change to a state completes the due task.
    "complete_when": "complete_when",
    "schedule_time": "schedule_time",
    # v1.3.0
    "on_complete_action": "on_complete_action",
    "quick_complete_defaults": "quick_complete_defaults",
    # D#321: the completion asks passed or failed; what follows a failed one.
    "ask_result": "ask_result",
    "on_fail": "on_fail",
}


# DRY audit 2026-09-26 B: the ONE validator per task field. task/create and
# task/update carried ~37 verbatim copies of these; both schemas are built
# from this map now — update wraps every field in a default-less
# vol.Optional (omitted = unchanged), create requires _TASK_CREATE_REQUIRED
# and fills _TASK_CREATE_DEFAULTS. Wire-keyed (``task_type`` = the task's
# type; TASK_UPDATE_FIELD_MAP translates to storage keys).
_TASK_FIELDS: dict[str, Any] = {
    "name": vol.All(str, vol.Length(min=1, max=MAX_NAME_LENGTH)),
    "task_type": vol.All(str, vol.Length(max=MAX_TYPE_LENGTH)),
    "enabled": bool,
    "schedule_type": vol.All(str, vol.Length(max=MAX_TYPE_LENGTH)),
    "interval_days": vol.Any(vol.All(int, vol.Range(min=INTERVAL_DAYS_RANGE[0], max=INTERVAL_DAYS_RANGE[1])), None),
    "interval_unit": vol.In(INTERVAL_UNITS),
    "due_date": vol.Any(vol.All(str, vol.Length(max=MAX_DATE_LENGTH)), None),
    "interval_anchor": vol.In(INTERVAL_ANCHORS),
    # Nested recurrence (calendar kinds: weekdays / nth_weekday / day_of_month).
    # Validated/canonicalized in the handler via Schedule.from_dict.
    "schedule": vol.Any(dict, None),
    # No create default: an omitted value takes the integration-wide
    # setting (get_default_warning_days), not the constant 7 (BR-A4).
    "warning_days": vol.All(int, vol.Range(min=WARNING_DAYS_RANGE[0], max=WARNING_DAYS_RANGE[1])),
    "earliest_completion_days": vol.Any(
        vol.All(int, vol.Range(min=EARLIEST_COMPLETION_RANGE[0], max=EARLIEST_COMPLETION_RANGE[1])), None
    ),
    "last_performed": vol.Any(vol.All(str, vol.Length(max=MAX_DATE_LENGTH)), None),
    "trigger_config": vol.Any(dict, None),
    "notes": vol.Any(vol.All(str, vol.Length(max=MAX_TEXT_LENGTH)), None),
    "documentation_url": vol.Any(vol.All(str, vol.Length(max=MAX_URL_LENGTH)), None),
    "responsible_user_id": vol.Any(vol.All(str, vol.Length(max=MAX_META_LENGTH)), None),
    "assignee_pool": vol.Any(vol.All([vol.All(str, vol.Length(max=MAX_META_LENGTH))], vol.Length(max=MAX_ASSIGNEE_POOL)), None),
    "required_completion_fields": vol.Any([vol.In(REQUIRABLE_COMPLETION_FIELDS)], None),
    "rotation_strategy": vol.Any(vol.In(ROTATION_STRATEGY_VALUES), None),
    # D#284: a person (or null = anyone) per weekday, Monday first.
    "weekday_assignees": vol.Any(vol.All([vol.Any(str, None)], vol.Length(max=7)), None),
    "entity_slug": vol.Any(vol.All(str, vol.Length(max=MAX_ENTITY_SLUG_LENGTH)), None),
    "custom_icon": vol.Any(vol.All(str, vol.Length(max=MAX_ICON_LENGTH)), None),
    "nfc_tag_id": vol.Any(vol.All(str, vol.Length(max=MAX_NFC_TAG_LENGTH)), None),
    # Proof of presence (#139 family): completion only via NFC/QR scan.
    "require_tag_scan": vol.Any(bool, None),
    # #150: per-task skip lock — false hides Skip in the UIs and the
    # coordinator refuses (WS + voice), so automations cannot skip either.
    "allow_skip": vol.Any(bool, None),
    # #173: per-task notification mute — false = no reminders for this
    # task (status changes, repeats, lead-time, bundles); the dashboard
    # and entities still show it.
    "notify_enabled": vol.Any(bool, None),
    # #185: per-task push-notification icon ("mdi:…"); null/"" = the
    # maintenance type's default. Shape-checked by _validate_notify_icon.
    "notify_icon": vol.Any(vol.All(str, vol.Length(max=MAX_NOTIFY_ICON_LENGTH)), None),
    # #252: {kind: {title?, message?}} — loose here, cleaned by
    # helpers/sanitize.sanitize_notification_texts at both write paths (None
    # or nothing left clears it: the standard texts).
    "notification_texts": vol.Any(dict, None),
    # v2.20 (#83): unit for `reading`-type tasks ("kWh", "m³", ...).
    "reading_unit": vol.Any(vol.All(str, vol.Length(max=MAX_READING_UNIT_LENGTH)), None),
    # #161 phase 2: reading slots [{id?, name, unit?}] — shape-validated
    # by helpers/reading_slots.sanitize_reading_slots at both write paths.
    "readings": vol.Any(list, None),
    # Spare parts consumed on completion: [{part_id, quantity}].
    "consumes_parts": vol.Any(list, None),
    # Task phases (#139): cyclic content rotation on one cadence.
    # Shape-validated in helpers/phases.py at both write paths.
    "phases": vol.Any(dict, None),
    "phase_sequence": vol.Any(list, None),
    "priority": vol.In(TASK_PRIORITIES),
    "checklist": vol.Any(
        vol.All([vol.All(str, vol.Length(max=MAX_CHECKLIST_ITEM_LENGTH))], vol.Length(max=MAX_CHECKLIST_ITEMS)), None
    ),
    "labels": vol.Any(vol.All([vol.All(str, vol.Length(max=MAX_LABEL_LENGTH))], vol.Length(max=MAX_LABELS)), None),
    # D#183: todo.* entity ids the due task is mirrored into ([] / None = off).
    "mirror_todo_entities": vol.Any(
        vol.All([vol.All(str, vol.Match(MIRROR_TODO_ENTITY_PATTERN))], vol.Length(max=MAX_MIRROR_TODO_LISTS)), None
    ),
    # #231: False = not on the default to-do lists (Settings → General) when
    # the task names no lists of its own; True / None = it takes them.
    "mirror_todo_use_default": vol.Any(bool, None),
    # D#229: {"entity_id", "to_state"} — loose here, shape-checked by
    # helpers/sanitize.sanitize_complete_when at both write paths (None clears).
    "complete_when": vol.Any(dict, None),
    # HH:MM strict (00–23 : 00–59). None clears the time → midnight semantic.
    "schedule_time": vol.Any(vol.All(str, vol.Match(r"^([01]\d|2[0-3]):[0-5]\d$")), None),
    # v1.3.0: per-task on_complete_action + quick_complete_defaults.
    # Both kept loose at the schema level (vol.Any(dict, None)); strict
    # field-by-field validation lives in helpers/sanitize.py so the
    # config-flow path (which doesn't go through this schema) gets
    # identical validation behaviour.
    "on_complete_action": vol.Any(dict, None),
    "quick_complete_defaults": vol.Any(dict, None),
    # D#321: {"due", "pause"?, "pause_self"?} — loose here, cleaned against
    # the object's own tasks by helpers/result_check.cap_result_fields at
    # both write paths (None, or no question, clears it).
    "ask_result": vol.Any(bool, None),
    "on_fail": vol.Any(dict, None),
}

#: The only field task/create requires.
_TASK_CREATE_REQUIRED: frozenset[str] = frozenset({"name"})
#: task/create's values for omitted fields (task/update has none — an omitted
#: field there means "leave unchanged"). No schedule_type: an omitted one is
#: what the fields say (schedule.implied_schedule_type), as for the add_task
#: action (DRY audit 2026-10-30, BI6-B8).
_TASK_CREATE_DEFAULTS: dict[str, Any] = {
    "task_type": "custom",
    "interval_unit": "days",
    "interval_anchor": "completion",
    "enabled": True,
}


def _create_marker(key: str) -> vol.Marker:
    """The task/create schema marker for one ``_TASK_FIELDS`` key."""
    if key in _TASK_CREATE_REQUIRED:
        return vol.Required(key)
    if key in _TASK_CREATE_DEFAULTS:
        return vol.Optional(key, default=_TASK_CREATE_DEFAULTS[key])
    return vol.Optional(key)


# Hoisted as a module constant so the schema/field-map parity tripwire
# (tests/test_task_schema_parity.py, drift audit 2026-08) can introspect it.
_TASK_CREATE_SCHEMA: dict[Any, Any] = {
    vol.Required("type"): "maintenance_supporter/task/create",
    vol.Required("entry_id"): ID_FIELD,
    **{_create_marker(key): validator for key, validator in _TASK_FIELDS.items()},
    vol.Optional("dry_run", default=False): bool,
}


@websocket_api.websocket_command(_TASK_CREATE_SCHEMA)
@require_write
@websocket_api.async_response
async def ws_create_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Add a new task to an existing maintenance object."""
    # The only await before the entry read — done first so nothing below
    # works on a snapshot taken before it.
    if await _responsible_user_missing(hass, connection, msg):
        return
    entry = _load_object_entry(hass, connection, msg)
    if entry is None or _refuse_archived_object(connection, msg, entry):
        return

    task_id = uuid4().hex
    name = msg["name"].strip()
    if not name:
        send_translated_error(connection, msg["id"], "invalid_input", "Name must not be empty", translation_key="name_empty")
        return
    if not _valid_due_date(connection, msg):
        return

    task_data: dict[str, Any] = {
        "id": task_id,
        "object_id": entry.data.get(CONF_OBJECT, {}).get("id", ""),
        "name": name,
        "type": msg.get("task_type", "custom"),
        "enabled": msg.get("enabled", True),
        "warning_days": msg["warning_days"] if msg.get("warning_days") is not None else get_default_warning_days(hass),
        # Anchor for next_due fallback when last_performed is None (issue #30).
        # Use HA's timezone-aware "today" to match next_due computation.
        "created_at": dt_util.now().date().isoformat(),
    }

    # Dynamic state (last_performed, history) for Store initialization
    initial_last_performed: str | None = None
    initial_history: list[HistoryEntry] = []

    # Recurrence: an explicit nested `schedule` (calendar kinds) takes
    # precedence; otherwise build from the flat v2.6.x fields.
    if msg.get("schedule"):
        parsed = _incoming_schedule(msg)
        refusal = nested_schedule_refusal(parsed, interval_days=msg.get("interval_days"))
        if refusal:
            _send_recurrence_refusal(connection, msg["id"], refusal)
            return
        incoming = parsed.to_dict()
        task_data["schedule"] = incoming
        # A BARE interval schedule (kind=interval, no `every`) is only the
        # carrier for the season/ends extras the panel always sends for a
        # time-based task — the real interval still rides the flat
        # interval_days / interval_unit / interval_anchor fields. Carry them
        # over so normalize_task_storage merges them onto the schedule; without
        # this the interval was dropped entirely (#88 regression).
        if incoming.get("kind") == KIND_INTERVAL and incoming.get("every") is None:
            if msg.get("interval_days") is not None:
                task_data["interval_days"] = msg["interval_days"]
            if msg.get("interval_unit", "days") != "days":
                task_data["interval_unit"] = msg["interval_unit"]
            if msg.get("interval_anchor", "completion") != "completion":
                task_data["interval_anchor"] = msg["interval_anchor"]
    else:
        # The services' reading: without a type, the kind the fields describe
        # (a bare name stays manual; "time_based" without an interval made a
        # manual task of it anyway).
        schedule_type = msg.get("schedule_type") or implied_schedule_type(interval_days=msg.get("interval_days"), due_date=msg.get("due_date"))
        refusal = flat_recurrence_refusal(schedule_type, interval_days=msg.get("interval_days"), due_date=msg.get("due_date"))
        if refusal:
            _send_recurrence_refusal(connection, msg["id"], refusal)
            return
        task_data["schedule_type"] = schedule_type
        if msg.get("interval_days") is not None:
            task_data["interval_days"] = msg["interval_days"]
        if msg.get("interval_unit", "days") != "days":
            task_data["interval_unit"] = msg["interval_unit"]
        if msg.get("due_date") is not None:
            task_data["due_date"] = msg["due_date"]
        if msg.get("interval_anchor", "completion") != "completion":
            task_data["interval_anchor"] = msg["interval_anchor"]
    if msg.get("last_performed") is not None:
        lp_date = _parse_iso_date(
            connection, msg["id"], msg["last_performed"], field="last_performed", code="invalid_format", not_future=True
        )
        if lp_date is None:
            return
        # Canonical: fromisoformat also reads "20261001", which then broke
        # every string comparison of dates (bug audit 2026-10-16, W6).
        initial_last_performed = lp_date.isoformat()
        # Add initial history entry so times_performed reflects the value.
        # Use HA-TZ-aware midnight to keep interval_analyzer consistent.
        lp_dt = datetime.combine(lp_date, time.min, tzinfo=dt_util.DEFAULT_TIME_ZONE)
        initial_history.append(
            {
                "timestamp": lp_dt.isoformat(),
                "type": HistoryEntryType.COMPLETED,
                "notes": "Initial value set during task creation",
            }
        )
    trigger_config = msg.get("trigger_config")
    tc_errors: list[str] = []
    tc_warnings: list[str] = []
    if trigger_config is not None:
        if _refuse_template_writer(connection, msg["id"], trigger_config, None):
            return
        tc_errors, tc_warnings = _validate_trigger_config(hass, trigger_config)
        if tc_errors:
            _send_trigger_errors(connection, msg["id"], tc_errors)
            return
        task_data["trigger_config"] = trigger_config
    if msg.get("notes") is not None:
        task_data["notes"] = msg["notes"]
    # Trimmed like an object's link: the surrounding blanks were stored.
    documentation_url = (msg.get("documentation_url") or "").strip()
    if documentation_url:
        if not is_safe_url(documentation_url):
            send_unsafe_url_error(connection, msg["id"])
            return
        task_data["documentation_url"] = documentation_url
    if msg.get("responsible_user_id") is not None:
        task_data["responsible_user_id"] = msg["responsible_user_id"]
    if msg.get("earliest_completion_days") is not None:
        task_data["earliest_completion_days"] = msg["earliest_completion_days"]
    if msg.get("assignee_pool"):
        task_data["assignee_pool"] = msg["assignee_pool"]
    if msg.get("rotation_strategy"):
        task_data["rotation_strategy"] = msg["rotation_strategy"]
    if isinstance(msg.get("weekday_assignees"), list):
        task_data["weekday_assignees"] = msg["weekday_assignees"]
    if msg.get("required_completion_fields"):
        task_data["required_completion_fields"] = sanitize_required_completion_fields(
            msg["required_completion_fields"]
        )

    normalize_people(task_data)
    if not _validate_entity_slug(connection, msg):
        return
    if msg.get("entity_slug") is not None:
        task_data["entity_slug"] = msg["entity_slug"]
    if msg.get("custom_icon") is not None:
        task_data["custom_icon"] = msg["custom_icon"]
    if msg.get("priority") is not None:
        task_data["priority"] = msg["priority"]
    if msg.get("nfc_tag_id") is not None:
        task_data["nfc_tag_id"] = _normalize_nfc_tag(hass, msg, tc_warnings)
    if msg.get("require_tag_scan") is not None:
        task_data["require_tag_scan"] = bool(msg["require_tag_scan"])
    # #150: stored only when False — absence means skipping is allowed.
    if msg.get("allow_skip") is False:
        task_data["allow_skip"] = False
    # #173: same shape — stored only when False (absence = notifications on).
    if msg.get("notify_enabled") is False:
        task_data["notify_enabled"] = False
    # #185: per-task notification icon — stored only when set (absence = the
    # maintenance type's default); a malformed value refuses the create.
    if not _validate_notify_icon(connection, msg):
        return
    if msg.get("notify_icon"):
        task_data["notify_icon"] = msg["notify_icon"]
    # #252: own notification texts, stored only when one is left.
    if texts := sanitize_notification_texts(msg.get("notification_texts")):
        task_data["notification_texts"] = texts
    # v2.20 (#83): unit for `reading`-type tasks.
    if msg.get("reading_unit") is not None:
        task_data["reading_unit"] = (msg["reading_unit"] or "").strip() or None
    if msg.get("readings"):
        slots = sanitize_reading_slots(msg["readings"])
        if slots:
            task_data["readings"] = slots
    if msg.get("consumes_parts") is not None:
        links = sanitize_consumes_parts(
            msg["consumes_parts"],
            set(entry.data.get(CONF_PARTS) or {}),
            foreign_part_ids=foreign_part_resolver(hass),
        )
        if links:
            task_data["consumes_parts"] = links
    if msg.get("phases") is not None or msg.get("phase_sequence") is not None:
        apply_phase_fields(hass, entry, task_data, msg.get("phases"), msg.get("phase_sequence"))
    if msg.get("checklist"):
        task_data["checklist"] = msg["checklist"]
    if msg.get("labels"):
        task_data["labels"] = sanitize_labels(msg["labels"])
    # D#183: mirror targets — shape-sanitized, and our own to-do platform is
    # refused (it cannot take rows, and mirroring into ourselves is circular).
    if msg.get("mirror_todo_entities"):
        mirrors = sanitize_mirror_todo_entities(msg["mirror_todo_entities"])
        mirror_err = mirror_todo_error(hass, mirrors)
        if mirror_err:
            connection.send_error(msg["id"], "invalid_mirror_todo", mirror_err)
            return
        if mirrors:
            task_data["mirror_todo_entities"] = mirrors
    # #231: stored only when False, and only without own lists (they replace
    # the default lists anyway).
    if msg.get("mirror_todo_use_default") is False and not task_data.get("mirror_todo_entities"):
        task_data["mirror_todo_use_default"] = False
    # D#229: the entity whose change to a state completes the task while due.
    if msg.get("complete_when"):
        rule = sanitize_complete_when(msg["complete_when"])
        if rule is None:
            connection.send_error(msg["id"], "invalid_input", "complete_when needs an entity_id and a to_state")
            return
        task_data["complete_when"] = rule
    if msg.get("schedule_time"):
        task_data["schedule_time"] = msg["schedule_time"]
    # v1.3.0: optional completion-action + quick-defaults. Strict shape
    # validated by sanitize.cap_action_field / cap_quick_complete_defaults_field
    # below — accepted loosely here, dropped if malformed.
    if msg.get("on_complete_action"):
        task_data["on_complete_action"] = msg["on_complete_action"]
    if isinstance(msg.get("quick_complete_defaults"), dict):
        task_data["quick_complete_defaults"] = msg["quick_complete_defaults"]
    # D#321: stored only when the task asks; what follows a failed result
    # names tasks of this object, nothing else.
    if msg.get("ask_result") is True:
        task_data["ask_result"] = True
        if msg.get("on_fail"):
            task_data["on_fail"] = msg["on_fail"]

    cap_action_field(task_data)
    stamp_action_owner(task_data, connection.user.id if connection.user else None)
    cap_quick_complete_defaults_field(task_data)
    cap_result_fields(task_data, own_id=task_id, known_ids=set(entry.data.get(CONF_TASKS) or {}))

    # Dry-run mode: validate only, do not persist
    if msg.get("dry_run"):
        result: dict[str, Any] = {"valid": True, "task_id": None}
        if tc_warnings:
            result["warnings"] = tc_warnings
        connection.send_result(msg["id"], result)
        return

    try:
        await async_persist_task(
            hass,
            entry,
            task_data,
            last_performed=initial_last_performed,
            history=initial_history,
        )
    except ValueError as err:
        send_task_limit_error(connection, msg["id"], str(err))
        return

    result = {"task_id": task_id}
    if tc_warnings:
        result["warnings"] = tc_warnings
    connection.send_result(msg["id"], result)


# Hoisted as a module constant so the schema/field-map parity tripwire
# (tests/test_task_schema_parity.py, drift audit 2026-08) can introspect it.
# Every _TASK_FIELDS key optional without a default (DRY audit 2026-09-26 B).
_TASK_UPDATE_SCHEMA: dict[Any, Any] = {
    vol.Required("type"): "maintenance_supporter/task/update",
    vol.Required("entry_id"): ID_FIELD,
    vol.Required("task_id"): ID_FIELD,
    **{vol.Optional(key): validator for key, validator in _TASK_FIELDS.items()},
}


@websocket_api.websocket_command(_TASK_UPDATE_SCHEMA)
@require_write
@websocket_api.async_response
async def ws_update_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Update an existing task."""
    # First, before the task is read for the edit: the user lookup is an await.
    peek = hass.config_entries.async_get_entry(msg["entry_id"])
    current = ((peek.data.get(CONF_TASKS) or {}).get(msg["task_id"]) or {}).get("responsible_user_id") if peek else None
    if await _responsible_user_missing(hass, connection, msg, current=current):
        return
    ctx = _load_object_task(hass, connection, msg)
    if ctx is None:
        return
    entry, _rd, stored_task = ctx
    task_id = msg["task_id"]
    task = dict(stored_task)

    # Strip and validate name if provided
    if "name" in msg:
        msg["name"] = msg["name"].strip()
        if not msg["name"]:
            send_translated_error(connection, msg["id"], "invalid_input", "Name must not be empty", translation_key="name_empty")
            return

    # Battery Fleet guard (issue #106): the single fleet task without its
    # threshold trigger is definitionally broken — it never fires and never
    # auto-completes. No fleet UI offers removing the trigger, so an incoming
    # null can only be a client (possibly stale/cached bundle) failing to
    # round-trip a trigger it did not hydrate. Ignore the null; every other
    # field in the message still applies.
    if task.get(BATTERY_FLEET_TASK_FLAG) and "trigger_config" in msg and msg["trigger_config"] is None:
        del msg["trigger_config"]

    # Validate trigger_config if provided
    tc_warnings: list[str] = []
    if "trigger_config" in msg and msg["trigger_config"] is not None:
        stored_rule = stored_task.get("trigger_config")
        if _refuse_template_writer(connection, msg["id"], msg["trigger_config"], stored_rule):
            return
        tc_errors, tc_warnings = _validate_trigger_config(hass, msg["trigger_config"], stored=stored_rule)
        if tc_errors:
            _send_trigger_errors(connection, msg["id"], tc_errors)
            return

    # Validate entity_slug if provided
    if not _validate_entity_slug(connection, msg):
        return

    # #185: validate notify_icon BEFORE the raw field-map copy below (it
    # would persist a malformed value verbatim — the create path refuses it).
    if not _validate_notify_icon(connection, msg):
        return

    # Normalise empty NFC tag to None and check uniqueness
    if "nfc_tag_id" in msg:
        _normalize_nfc_tag(hass, msg, tc_warnings, exclude_task_id=task_id)

    if not _valid_due_date(connection, msg):
        return

    # A flat recurrence that contradicts itself is refused here, before the
    # Store writes below: a refused edit must not have stored its new last
    # performed date and dropped the postpone (bug audit 2026-11-08, W8-1).
    stored_schedule = Schedule.parse(stored_task)
    if msg.get("schedule"):
        refusal = nested_schedule_refusal(_incoming_schedule(msg), interval_days=msg.get("interval_days"), stored_kind=stored_schedule.kind)
        if refusal:
            _send_recurrence_refusal(connection, msg["id"], refusal)
            return
    if not msg.get("schedule") and msg.get("schedule_type") in FLAT_SCHEDULE_TYPES:
        refusal = flat_recurrence_refusal(
            msg["schedule_type"],
            interval_days=msg.get("interval_days"),
            due_date=msg.get("due_date"),
            stored_kind=stored_schedule.kind,
            stored_due=stored_schedule.due_date if "due_date" not in msg else None,
        )
        if refusal:
            _send_recurrence_refusal(connection, msg["id"], refusal)
            return

    # Validate last_performed date format if provided — stored canonical
    # (fromisoformat also reads "20261001", W6).
    if msg.get("last_performed") is not None:
        lp_date = _parse_iso_date(
            connection, msg["id"], msg["last_performed"], field="last_performed", code="invalid_format", not_future=True
        )
        if lp_date is None:
            return
        msg["last_performed"] = lp_date.isoformat()

    # Validate documentation_url if provided (trimmed, like on create)
    if isinstance(msg.get("documentation_url"), str):
        msg["documentation_url"] = msg["documentation_url"].strip()
    if "documentation_url" in msg and not is_safe_url(msg["documentation_url"]):
        send_unsafe_url_error(connection, msg["id"])
        return

    # D#183: mirror targets — same sanitize + own-platform refusal as create;
    # an empty list clears the field (the raw-field-map lesson).
    if "mirror_todo_entities" in msg:
        msg["mirror_todo_entities"] = sanitize_mirror_todo_entities(msg["mirror_todo_entities"])
        mirror_err = mirror_todo_error(hass, msg["mirror_todo_entities"])
        if mirror_err:
            connection.send_error(msg["id"], "invalid_mirror_todo", mirror_err)
            return

    # D#229: same shape check as create; null or {} clears the rule.
    if msg.get("complete_when"):
        rule = sanitize_complete_when(msg["complete_when"])
        if rule is None:
            connection.send_error(msg["id"], "invalid_input", "complete_when needs an entity_id and a to_state")
            return
        msg["complete_when"] = rule

    # #252: cleaned before the verbatim copy below; nothing left clears it.
    if "notification_texts" in msg:
        msg["notification_texts"] = sanitize_notification_texts(msg["notification_texts"])

    for msg_key, data_key in TASK_UPDATE_FIELD_MAP.items():
        if msg_key in msg:
            task[data_key] = msg[msg_key]

    # last_performed is a DYNAMIC field: the Store is its system of record
    # and merge_task_data overlays the Store's value whenever the key exists
    # there (every task that was ever completed / reset / created with a
    # date). Writing the edit into entry.data alone was masked for exactly
    # those tasks — the dialog's "last performed" edit never took effect.
    # Write the Store too; the static copy above stays as the legacy /
    # no-Store fallback (bug audit 2026-09-12). A MOVED anchor starts a new
    # cycle, so a postpone (due_override) of the old one goes with it; the
    # dialog re-sends an unchanged date on every save, which must not.
    done_day_moved = False
    if "last_performed" in msg:
        store_lp = get_store(hass, entry.entry_id)
        if store_lp is not None:
            new_anchor = msg["last_performed"] or None
            done_day_moved = new_anchor != store_lp.get_last_performed(task_id)
            store_lp.set_anchor(task_id, new_anchor, clear_modifiers=done_day_moved)
            await store_lp.async_save()

    # #150: allow_skip is stored only when False (absence = allowed) — the
    # verbatim copy above would persist True/None literals.
    if "allow_skip" in msg:
        if msg["allow_skip"] is False:
            task["allow_skip"] = False
        else:
            task.pop("allow_skip", None)
    # #173: notify_enabled follows the same only-when-False rule.
    if "notify_enabled" in msg:
        if msg["notify_enabled"] is False:
            task["notify_enabled"] = False
        else:
            task.pop("notify_enabled", None)
    # #185: notify_icon is stored only when set — null/"" clears the override
    # (the verbatim copy above would persist a None literal).
    if "notify_icon" in msg and not msg["notify_icon"]:
        task.pop("notify_icon", None)
    # #252: the standard texts are ABSENCE — the dialog sends null on every
    # save, and a stored null would read as an edit (the first-save reload).
    if "notification_texts" in msg and not msg["notification_texts"]:
        task.pop("notification_texts", None)
    # D#183: an empty mirror list means "off" — drop the key, don't store [].
    if "mirror_todo_entities" in msg and not msg["mirror_todo_entities"]:
        task.pop("mirror_todo_entities", None)
    # #231: the create rule — only a False is kept, and only on a task without
    # its own lists (the verbatim copy above would persist True / None).
    if "mirror_todo_use_default" in msg or "mirror_todo_entities" in msg:
        if task.get("mirror_todo_use_default") is not False or task.get("mirror_todo_entities"):
            task.pop("mirror_todo_use_default", None)
    # D#229: no rule is ABSENCE, not a stored null.
    if "complete_when" in msg and not msg["complete_when"]:
        task.pop("complete_when", None)
    # The loop above copies values verbatim, which is wrong for part links:
    # `task/create` validates them and `task/update` did not, so an edit could
    # persist a link to a part — or, since #111, to an OBJECT — that does not
    # exist. Nothing complained: the consume path simply skipped it. Sanitize
    # here so both write paths agree. No links is absence, as on create, in
    # a phase and after a part's removal (DRY audit 2026-11-07, BI7-B2).
    if "consumes_parts" in msg:
        links = sanitize_consumes_parts(
            msg["consumes_parts"],
            set(entry.data.get(CONF_PARTS) or {}),
            foreign_part_ids=foreign_part_resolver(hass),
        )
        if links:
            task["consumes_parts"] = links
        else:
            task.pop("consumes_parts", None)

    # #161 phase 2: same raw-field-map lesson — validate the slot list here so
    # both write paths persist the identical shape; an empty list clears.
    if "readings" in msg:
        slots = sanitize_reading_slots(msg["readings"])
        if slots:
            task["readings"] = slots
        else:
            task.pop("readings", None)

    # Phases (#139): the raw field-map copy above skipped validation (the
    # raw-field-map lesson) — sanitize here, and clamp the Store cursor
    # against the possibly shortened sequence (the Store wins on restore, so
    # an out-of-range cursor would otherwise survive the edit forever).
    if "phases" in msg or "phase_sequence" in msg:
        apply_phase_fields(hass, entry, task, msg.get("phases", task.get("phases")), msg.get("phase_sequence", task.get("phase_sequence")))

        store_phase = get_store(hass, entry.entry_id)
        if store_phase is not None:
            seq = task.get("phase_sequence") or []
            if seq:
                cur = store_phase.get_task_state(task_id).get("phase_cursor", 0)
                store_phase.set_phase_cursor(task_id, clamp_phase_cursor(cur, len(seq)))
            else:
                store_phase.get_task_state(task_id).pop("phase_cursor", None)
            store_phase.async_delay_save()

    # Recurrence resolution: an explicit nested `schedule` wins (calendar kinds
    # and kind-switches). Otherwise rebuild from the flat view ONLY when a real
    # legacy recurrence signal is present — a flat interval/due field, or a legacy
    # schedule_type. A bare calendar-kind schedule_type (e.g. a client echoing
    # the derived "nth_weekday" the payload exposed) is NOT a flat rebuild signal
    # and must not collapse the calendar schedule to manual (the #58/#42 class).
    _flat_recurrence_edit = (
        any(k in msg for k in ("interval_days", "interval_unit", "interval_anchor", "due_date"))
        or msg.get("schedule_type") in FLAT_SCHEDULE_TYPES
    )
    # An interval task switched to time_based without an interval keeps its
    # interval, as the refusal above promises: the flat fields overlay the
    # stored schedule instead of rebuilding it from a missing interval, which
    # made it a manual task (bug audit 2026-11-08, T8-7).
    keeps_interval = (
        not msg.get("schedule")
        and msg.get("schedule_type") == "time_based"
        and msg.get("interval_days") is None
        and stored_schedule.kind == KIND_INTERVAL
    )
    if keeps_interval:
        task.pop("interval_days", None)
    # A one-time task edited without another schedule (a new date alone, or
    # the dialog's save of a one-time task with a sensor rule, which reads as
    # sensor_based) keeps its stored schedule: normalize_task_storage decides
    # from the flat keys whether it stays one-time. Dropped here, the task
    # became manual and its date was gone (review 2026-12-06, H8).
    # An interval given with it is another schedule, as before.
    keeps_one_time = (
        not msg.get("schedule")
        and stored_schedule.kind == KIND_ONE_TIME
        and msg.get("schedule_type") in (None, "sensor_based")
        and msg.get("interval_days") is None
    )
    # A `schedule` that is there and empty takes it away: the dialog says so
    # when its row was removed from the rules (bug round 2026-12-22, F1).
    # What a sensor rule leaves standing beside it: the weekdays or the date
    # of a task that had both a rule and a calendar schedule, and the season
    # and the end of the series of an interval. The flat fields cannot say
    # any of it, and a save without a change dropped it (bug audit
    # 2026-12-22, T1 and D1).
    keeps_beside_rule = (
        "schedule" not in msg
        and msg.get("schedule_type") == "sensor_based"
        and (
            stored_schedule.kind == KIND_INTERVAL
            if msg.get("interval_days") is not None
            else bool(stored_task.get("trigger_config")) and stored_schedule.is_calendar_kind
        )
    )
    if msg.get("schedule"):
        incoming = _incoming_schedule(msg).to_dict()
        keep_month_filter(incoming, msg["schedule"], task.get("schedule"))
        task["schedule"] = incoming
        # A COMPLETE nested schedule is authoritative — drop the flat recurrence
        # keys so it wins. But a BARE interval schedule (kind=interval with no
        # `every`) is only the carrier for the season/ends extras the panel
        # always sends for a time-based task; the real interval still rides the
        # flat interval_days / interval_unit / interval_anchor fields, which
        # normalize_task_storage merges onto it. Popping them for the bare
        # interval dropped the interval entirely (#88 regression from the
        # season/ends work). Keep them in that one case.
        bare_interval = incoming.get("kind") == KIND_INTERVAL and incoming.get("every") is None
        if not bare_interval:
            for key in FLAT_RECURRENCE_KEYS:
                task.pop(key, None)
    elif _flat_recurrence_edit and not keeps_interval:
        if keeps_beside_rule and msg.get("interval_days") is None:
            for key in FLAT_RECURRENCE_KEYS:
                task.pop(key, None)
        elif not keeps_one_time and not keeps_beside_rule:
            task.pop("schedule", None)
    elif "schedule_type" in msg:
        # Calendar-kind schedule_type echo with no schedule → keep the nested
        # schedule; drop the stray flat schedule_type so normalize stays clean.
        task.pop("schedule_type", None)

    # Validate/cap the newly-applied fields. NOTE: this deliberately does NOT
    # call cap_task_fields() — the `task/update` schema above already
    # length/range-caps every scalar field the sanitiser covers (name,
    # task_type, schedule_type, interval_days, warning_days, notes,
    # documentation_url, priority, checklist, labels, …), which is the
    # WS-boundary contract documented in helpers/sanitize. What the schema
    # *can't* express is the shape of the loose dicts and the dedup/trim/seed
    # rules on the list fields — exactly the sub-helpers called below. Adding
    # cap_task_fields here would be a no-op on everything else and would swap
    # the WS layer's reject-at-boundary semantics for silent clamping.
    # (The service path in helpers/task_persist.py DOES call cap_task_fields: those
    # functions are reachable directly from Python, not only behind a schema.)
    # A changed action is re-stamped with the saving user; an unchanged one
    # (the panel dialog sends it back on every save) keeps the owner it was
    # stored with — an operator editing the notes must not re-author it.
    cap_action_field(task)
    settle_action_owner(task, stored_task.get("on_complete_action"), connection.user.id if connection.user else None)
    cap_quick_complete_defaults_field(task)
    # D#321: the verbatim copy above stores a False and a null; only a True
    # is kept, with a rule that names tasks of this object.
    cap_result_fields(task, own_id=task_id, known_ids=set(entry.data.get(CONF_TASKS) or {}))
    if "labels" in task:
        task["labels"] = sanitize_labels(task["labels"])
    if "required_completion_fields" in task:
        task["required_completion_fields"] = sanitize_required_completion_fields(task["required_completion_fields"])
    # Who it is for, and no rotation as ABSENCE: the dialog sends null on
    # every save (normalize_people).
    normalize_people(task)

    # Clear stale trigger runtime in Store only when trigger fundamentally changes
    if "trigger_config" in msg:
        # An edited baseline counts as fundamental: the Store baseline wins
        # over the config on restore (#102 restart fix), so without clearing
        # it a user-entered start value would silently never take effect.
        # Compared normalized (trigger_runtime_stale): a task stored in the
        # legacy form lost its runtime on a target-only edit.
        store_tc = get_store(hass, entry.entry_id)
        if store_tc is not None and apply_rule_edit(
            hass, store_tc, entry.entry_id, task_id, stored_task.get("trigger_config"), msg["trigger_config"]
        ):
            store_tc.async_delay_save()

    # The task trace notes which settings changed, and from what to what
    # where the values are short (the new look only). Both sides as they are
    # stored: the dialog sends the interval flat and a missing rule as null,
    # the store keeps the nested schedule and no rule (helpers/task_apply).
    edited = note_task_edit(hass, entry.entry_id, task_id, stored_task, task)

    # Patch only this task's key onto a fresh read (normalized) — never write
    # back a whole-map snapshot taken before the store awaits above.
    write_task(hass, entry, task_id, task)

    # A reload only where the edit changes the entities or a listener the
    # setup wired; a new schedule or note is a refresh, a new sensor rule a
    # rebuild of the task's triggers (helpers/task_apply).
    await async_apply_task_edits(hass, entry, {task_id: edited})
    # D#321: the job entered as done here is done for the tasks waiting for
    # it. After the edits: they may have reloaded the object.
    live = get_runtime_data(hass, entry.entry_id) if done_day_moved else None
    if live is not None and live.coordinator is not None:
        await live.coordinator.async_done_day_moved(task_id)

    result: dict[str, Any] = {"success": True}
    if tc_warnings:
        result["warnings"] = tc_warnings
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/delete",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        # #247: a buy task comes back while its part stays low; this turns
        # the part's automatic buy reminder off with it.
        vol.Optional("disable_auto_buy_task", default=False): bool,
    }
)
@require_write
@websocket_api.async_response
async def ws_delete_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Delete a task from a maintenance object (a buy task can take its
    part's automatic buy reminder with it: `disable_auto_buy_task`)."""
    ctx = _load_object_task(hass, connection, msg)
    if ctx is None:
        return
    entry, _rd, task = ctx

    # Before the delete: the reload after it re-plans the buy tasks.
    if msg.get("disable_auto_buy_task"):
        disable_buy_reminder(hass, entry, task)
    await async_delete_task(hass, entry, msg["task_id"])

    # Reload to re-create remaining entities
    await hass.config_entries.async_reload(entry.entry_id)

    connection.send_result(msg["id"], {"success": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/task/duplicate",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
    }
)
@require_write
@websocket_api.async_response
async def ws_duplicate_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Clone a task within the same object as a fresh, un-started copy.

    Copies the source task's *configuration* (schedule, trigger, checklist,
    completion actions, …) — which lives in ConfigEntry.data — into a new task
    with a new id and a "… (copy)" name. Dynamic state (history, last_performed,
    trigger runtime) is not copied: the copy starts clean. Fields that must be
    unique per task (entity_slug, nfc_tag_id) are dropped so the copy gets its
    own auto-generated slug and no colliding tag.
    """
    ctx = _load_object_task(hass, connection, msg)
    if ctx is None:
        return
    entry, _rd, source = ctx
    if _refuse_archived_object(connection, msg, entry):
        return
    # Like task/move: a buy reminder belongs to its part's reconciler (a copy
    # carrying part_ref was a second reminder for the same low episode) and
    # the fleet task IS the battery fleet — a copy carrying the flag was a
    # second fleet task (bug audit 2026-09-27).
    if source.get(PART_REF_FIELD) or source.get(BATTERY_FLEET_TASK_FLAG):
        send_translated_error(connection, msg["id"], "invalid_input", "A spare-part buy task or the battery fleet task cannot be duplicated", translation_key="task_not_duplicable")
        return

    new_task = deepcopy(dict(source))
    new_task["id"] = uuid4().hex
    base_name = str(source.get("name", "")).strip() or "Task"
    new_task["name"] = f"{base_name} (copy)"[:MAX_NAME_LENGTH]
    new_task["created_at"] = dt_util.now().date().isoformat()
    # Never carry over per-task-unique keys or any stray dynamic state.
    strip_task_runtime_state(new_task)
    # The copy is the user's own task, not the duty / template task the
    # original was created as (2.95 fingerprint).
    new_task.pop(ORIGIN_KEY, None)

    try:
        await async_persist_task(hass, entry, new_task)
    except ValueError as err:
        send_task_limit_error(connection, msg["id"], str(err))
        return

    connection.send_result(msg["id"], {"task_id": new_task["id"]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/task/move",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        vol.Required("target_entry_id"): ID_FIELD,
    }
)
@require_write
@websocket_api.async_response
async def ws_move_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Move a task to another object — config, history, readings and trigger
    state travel with it; the task gets a new reference number and its
    entities are recreated under the target object (forum #23)."""
    ctx = _load_object_task(hass, connection, msg)
    if ctx is None:
        return
    entry, _rd, _task = ctx
    target = _load_object_entry(
        hass, connection, {**msg, "entry_id": msg["target_entry_id"]}, not_found_message="Target object not found"
    )
    if target is None:
        return
    if target.entry_id == entry.entry_id:
        send_translated_error(connection, msg["id"], "invalid_target", "The task already belongs to that object", translation_key="move_same_object")
        return
    if (target.data.get(CONF_OBJECT) or {}).get("archived_at"):
        send_translated_error(connection, msg["id"], "invalid_target", "The target object is archived", translation_key="move_target_archived")
        return

    try:
        await async_move_task(hass, entry, target, msg["task_id"])
    except TaskMoveRefused as err:
        # task_not_movable / object_not_loaded — raised before anything changed.
        send_translated_error(connection, msg["id"], err.code, str(err), translation_key=err.translation_key)
        return
    except ValueError as err:
        send_task_limit_error(connection, msg["id"], str(err))
        return
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.config_entries.async_reload(target.entry_id)
    connection.send_result(msg["id"], {"task_id": msg["task_id"], "entry_id": target.entry_id})
