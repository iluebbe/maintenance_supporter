"""Defensive sanitization for the non-WebSocket write paths.

The WebSocket schemas enforce length and range caps on every str/int field at
the boundary, so the WS handlers need no sanitiser (they reject rather than
truncate). The other two write paths have no such guarantee and DO call the cap
helpers below right before persisting:

* **Config flow** — HA's selectors don't enforce lengths, so a malicious or
  buggy programmatic flow caller could otherwise bloat ConfigEntry.data. Every
  save handler caps.
* **Services** (``add_task`` / ``update_task``) — their voluptuous schemas
  mirror the WS caps, but ``helpers/task_persist.py``'s
  ``async_create_task_simple`` / ``async_update_task_simple`` are plain Python
  reachable in-process without going through a schema at all, so they cap too.

Keeping all three at parity is the point: a value one surface rejects must not
be writable through another.
"""

from __future__ import annotations

import json
import logging
import math
import re
from collections.abc import Mapping
from typing import Any

from homeassistant.core import valid_entity_id

from ..const import (
    COMPLETE_WHEN_FOR_MINUTES_RANGE,
    MAX_ASSIGNEE_POOL,
    MAX_CHECKLIST_ITEM_LENGTH,
    MAX_CHECKLIST_ITEMS,
    MAX_COMPLETE_WHEN_STATE_LENGTH,
    MAX_COST,
    MAX_DATE_LENGTH,
    MAX_DURATION_MINUTES,
    MAX_ENTITY_SLUG_LENGTH,
    MAX_GROUP_TASK_REFS,
    MAX_ICON_LENGTH,
    MAX_ID_LENGTH,
    MAX_INTERVAL_DAYS,
    MAX_LABEL_LENGTH,
    MAX_LABELS,
    MAX_META_LENGTH,
    MAX_MIRROR_TODO_LISTS,
    MAX_NAME_LENGTH,
    MAX_NFC_TAG_LENGTH,
    MAX_NOTIFICATION_TEXT_MESSAGE_LENGTH,
    MAX_NOTIFICATION_TEXT_TITLE_LENGTH,
    MAX_NOTIFY_ICON_LENGTH,
    MAX_READING_UNIT_LENGTH,
    MAX_SCHEDULE_TIME_LENGTH,
    MAX_TEXT_LENGTH,
    MAX_TODO_PERSON_LISTS,
    MAX_TYPE_LENGTH,
    MAX_URL_LENGTH,
    MIN_COST,
    MIRROR_TODO_ENTITY_PATTERN,
    NOTIFICATION_TEXT_KINDS,
    ROTATION_STRATEGIES,
    MaintenanceFeedback,
)
from ..models.shapes import CompleteWhen, NotificationText, NotificationTexts
from .completion_requirements import sanitize_required_completion_fields
from .numbers import is_number, is_whole
from .places import normalize_place
from .reading_slots import sanitize_reading_slots
from .result_check import PAUSED_FOR_KEY, cap_result_fields
from .rotation_turns import BY_WEEKDAY, pool_of, sanitize_weekday_assignees
from .task_fields import EARLIEST_COMPLETION_RANGE, TASK_PRIORITIES
from .url_safety import is_safe_url

# Per-field cap for task dicts. Values mirror the voluptuous schemas in
# websocket/tasks.py so an admin who reaches the same field through the UI
# can't smuggle past a longer string than they could over the WS API.
_TASK_STR_LIMITS: dict[str, int] = {
    "name": MAX_NAME_LENGTH,
    "type": MAX_TYPE_LENGTH,
    "schedule_type": MAX_TYPE_LENGTH,
    "interval_anchor": MAX_TYPE_LENGTH,
    "last_performed": MAX_DATE_LENGTH,
    "notes": MAX_TEXT_LENGTH,
    "documentation_url": MAX_URL_LENGTH,
    "custom_icon": MAX_ICON_LENGTH,
    # #185: per-task notification icon override ("mdi:…").
    "notify_icon": MAX_NOTIFY_ICON_LENGTH,
    "nfc_tag_id": MAX_NFC_TAG_LENGTH,
    "responsible_user_id": MAX_META_LENGTH,
    "entity_slug": MAX_ENTITY_SLUG_LENGTH,
    "created_at": MAX_DATE_LENGTH,
    # Lifecycle metadata that now round-trips through JSON import (audit
    # 2026-07-11): an ISO timestamp + a short reason code. Length-capped so a
    # crafted backup can't smuggle oversized strings past the importer.
    "archived_at": MAX_META_LENGTH,
    "archived_reason": MAX_META_LENGTH,
    # #193: a single task's pause (the object's markers).
    "paused_at": MAX_META_LENGTH,
    "paused_until": MAX_DATE_LENGTH,
    "schedule_time": MAX_SCHEDULE_TIME_LENGTH,
    "priority": MAX_TYPE_LENGTH,
    "reading_unit": MAX_READING_UNIT_LENGTH,
}

_OBJECT_STR_LIMITS: dict[str, int] = {
    "name": MAX_NAME_LENGTH,
    "manufacturer": MAX_META_LENGTH,
    "model": MAX_META_LENGTH,
    "serial_number": MAX_META_LENGTH,
    "area_id": MAX_META_LENGTH,
    "place": MAX_META_LENGTH,  # 2026-10: an HA zone (helpers/places.py)
    "installation_date": MAX_DATE_LENGTH,
    "warranty_expiry": MAX_DATE_LENGTH,  # (#67)
    "documentation_url": MAX_URL_LENGTH,  # v1.4.0 #43
    "notes": MAX_TEXT_LENGTH,  # v1.4.10 #46
    "ha_device_id": MAX_ID_LENGTH,  # 2.19: link to an existing HA device
    "parent_entry_id": MAX_ID_LENGTH,  # 2.19: parent object (via_device)
    # 2.20 pause + replace lineage — capped so an imported backup can't smuggle
    # oversized strings into these (import copies them verbatim).
    "paused_at": MAX_META_LENGTH,  # ISO timestamp marker (presence = paused)
    "paused_until": MAX_DATE_LENGTH,  # auto-resume date
    "predecessor_entry_id": MAX_ID_LENGTH,
    "replaced_by_entry_id": MAX_ID_LENGTH,
}

_GROUP_STR_LIMITS: dict[str, int] = {
    "name": MAX_NAME_LENGTH,
    "description": MAX_TEXT_LENGTH,
}


def _cap_strings(d: dict[str, Any], limits: dict[str, int]) -> None:
    """Truncate string fields in-place to their per-field max length.

    A number becomes its text (a model "3000"); anything else that is not a
    string goes. A list in ``documentation_url`` or ``notes`` from a JSON
    import was stored and threw in the panel's link check (bug audit
    2026-10-17, W-5).
    """
    for field, max_len in limits.items():
        v = d.get(field)
        if v is None or isinstance(v, str):
            pass
        elif is_number(v):
            v = d[field] = str(v)
        else:
            d.pop(field)
            continue
        if isinstance(v, str) and len(v) > max_len:
            d[field] = v[:max_len]


# Keys a FRESH task copy must never inherit: per-task-unique identity
# (entity_slug, nfc_tag_id) and dynamic lifecycle state (history, schedule
# anchors, a one-shot due_override defer, adaptive tuning, archive markers).
# One list for task-duplicate, object-duplicate, and object-replace — the
# three hand-copied lists had drifted (task-duplicate kept archive markers,
# and none of them dropped due_override).
_FRESH_COPY_STRIP_KEYS = (
    "entity_slug",
    "nfc_tag_id",
    "history",
    "last_performed",
    "last_planned_due",
    "planned_day",
    "due_override",
    "adaptive_config",
    "archived_at",
    "archived_reason",
    # #193: a copy starts un-paused.
    "paused_at",
    "paused_until",
    PAUSED_FOR_KEY,
    # #170: a copy is a new task — it gets its own reference number.
    "ref_no",
    # Dynamic state like the history (storage._DYNAMIC_TASK_FIELDS, pinned by
    # tests/test_dry_round4_runtime.py): a copy starts its phase cycle and its
    # checklist from the beginning (DRY audit 2026-09-26 B).
    "phase_cursor",
    "checklist_progress",
    # The fleet's replacement log / low latch ride entry.data only on an
    # import (storage._SPLIT_ONLY_TASK_FIELDS); a copy never carries them.
    "battery_replacements",
    "battery_low_latch",
    "battery_installed_cells",
    # ...as does the completion-number counter of an imported task.
    "next_history_ref",
)


def strip_object_reference(obj: dict[str, Any]) -> dict[str, Any]:
    """A copied / successor object is a new object (#170): drop the reference
    number and the task counter so the setup pass numbers it afresh."""
    obj.pop("ref_no", None)
    obj.pop("next_task_ref", None)
    return obj


def strip_task_runtime_state(task: dict[str, Any]) -> dict[str, Any]:
    """Remove unique/dynamic state from a task dict copy, in place.

    Returns the same dict for fluent use.
    """
    for key in _FRESH_COPY_STRIP_KEYS:
        task.pop(key, None)
    if isinstance(task.get("trigger_config"), dict):
        task["trigger_config"].pop("_trigger_state", None)
    return task


def cap_task_fields(task_data: dict[str, Any], *, keep_action_owner: bool = False) -> dict[str, Any]:
    """Truncate user-controllable strings + numerics on a task dict in-place.

    Returns the same dict for fluent use. Mirrors the WS schema caps:
    - String fields → individual length caps from `_TASK_STR_LIMITS`
    - `interval_days` → 1..MAX_INTERVAL_DAYS (negative/zero coerced to 1)
    - `warning_days` → 0..365
    - `checklist` → list of strings, each ≤ 500 chars, list ≤ 100 items

    ``keep_action_owner``: the completion action's ``configured_by`` (the
    user it runs as) survives. Only for RE-WRITES of a stored task whose
    action the caller cannot change (the ``update_task`` service, the
    options-flow task edit) and for the config flow's websocket step, whose
    callers are server-side copies (object duplicate / replace) or an import
    that stamped the owner itself. Stripping it there made an operator's
    action run with system rights again after any unrelated edit (bug audit
    2026-09-27, the SEC-2 regression). A client-supplied owner is never
    trusted: every client write path stamps the connection user instead.
    """
    _cap_strings(task_data, _TASK_STR_LIMITS)
    _drop_unsafe_url(task_data)
    # One of the three levels or none: the CSV import dropped an unknown
    # priority the JSON import kept (DRY audit 2026-10-12).
    if "priority" in task_data and task_data["priority"] not in TASK_PRIORITIES:
        task_data.pop("priority")

    # A yes/no is no number of days, though Python counts it as one: true
    # was kept and read as 1 (review 2026-12-06, L4).
    for days_key in ("interval_days", "warning_days"):
        if isinstance(task_data.get(days_key), bool):
            task_data.pop(days_key)

    iv = task_data.get("interval_days")
    if isinstance(iv, int):
        if iv < 1:
            task_data["interval_days"] = 1
        elif iv > MAX_INTERVAL_DAYS:
            task_data["interval_days"] = MAX_INTERVAL_DAYS

    wd = task_data.get("warning_days")
    if isinstance(wd, int):
        if wd < 0:
            task_data["warning_days"] = 0
        elif wd > 365:
            task_data["warning_days"] = 365

    ecd = task_data.get("earliest_completion_days")
    if ecd is not None:
        if not is_whole(ecd):
            task_data.pop("earliest_completion_days", None)
        else:
            lo, hi = EARLIEST_COMPLETION_RANGE
            task_data["earliest_completion_days"] = max(lo, min(ecd, hi))

    # #170: a reference number is a positive int or nothing — junk from a
    # hand-edited backup must not poison the counters.
    ref = task_data.get("ref_no")
    if ref is not None and (not is_whole(ref) or ref < 1):
        task_data.pop("ref_no", None)

    cl = task_data.get("checklist")
    if cl is not None:
        if not isinstance(cl, list):
            task_data.pop("checklist", None)
        else:
            cleaned = [item.strip()[:MAX_CHECKLIST_ITEM_LENGTH] for item in cl if isinstance(item, str)]
            cleaned = [c for c in cleaned if c]
            task_data["checklist"] = cleaned[:MAX_CHECKLIST_ITEMS]

    # #161 phase 2: reading slots — validated by the shared helper; an
    # empty/invalid list simply means "single value" and is dropped.
    rs = task_data.get("readings")
    if rs is not None:
        slots = sanitize_reading_slots(rs)
        if slots:
            task_data["readings"] = slots
        else:
            task_data.pop("readings", None)
    lb = task_data.get("labels")
    if lb is not None:
        task_data["labels"] = sanitize_labels(lb)

    # D#183: mirror targets — todo.* ids only, deduped, capped; an empty
    # result drops the key (absence = mirroring off).
    if task_data.get("mirror_todo_entities") is not None:
        mirrors = sanitize_mirror_todo_entities(task_data["mirror_todo_entities"])
        if mirrors:
            task_data["mirror_todo_entities"] = mirrors
        else:
            task_data.pop("mirror_todo_entities", None)
    # #231: only a False is stored, and only on a task without its own lists
    # (those replace the default lists anyway).
    if "mirror_todo_use_default" in task_data and (
        task_data["mirror_todo_use_default"] is not False or task_data.get("mirror_todo_entities")
    ):
        task_data.pop("mirror_todo_use_default")

    # D#229: one entity and the state that completes the task; a malformed or
    # empty rule drops the key (absence = off).
    if "complete_when" in task_data:
        rule = sanitize_complete_when(task_data["complete_when"])
        if rule:
            task_data["complete_when"] = rule
        else:
            task_data.pop("complete_when", None)

    # #252: the task's own notification texts; none left is absence (the
    # standard texts).
    if "notification_texts" in task_data:
        texts = sanitize_notification_texts(task_data["notification_texts"])
        if texts:
            task_data["notification_texts"] = texts
        else:
            task_data.pop("notification_texts", None)

    normalize_people(task_data)

    if task_data.get("required_completion_fields") is not None:
        task_data["required_completion_fields"] = sanitize_required_completion_fields(
            task_data["required_completion_fields"]
        )

    # v1.3.0: per-task on_complete_action — embedded HA service-call config.
    # Strict shape: {service: "domain.name", target?: dict, data?: dict}.
    # Drops the field entirely on any structural problem; the action layer
    # treats absence as "no action configured" (not an error).
    cap_action_field(task_data, keep_owner=keep_action_owner)

    # v1.3.0: per-task quick_complete_defaults — pre-fill values used when
    # the user scans the "quick complete" QR code. Schema mirrors the
    # complete_maintenance kwargs.
    cap_quick_complete_defaults_field(task_data)

    # D#321: the question, and what follows a failed result. The shape only:
    # the callers that know the object's tasks check the ids themselves.
    cap_result_fields(task_data)

    return task_data


def parse_labels_text(raw: str) -> list[str]:
    """Split a comma/newline-separated labels string into a trimmed list.

    The config flow enters labels as free text; the panel sends a real list.
    This only splits + trims — dedup and per-label capping happen in
    :func:`sanitize_labels` (via :func:`cap_task_fields`).
    """
    parts = str(raw).replace("\n", ",").split(",")
    return [p.strip() for p in parts if p.strip()]


def sanitize_labels(value: object) -> list[str]:
    """Clean a labels list: str items, trimmed, capped, deduped, ≤ MAX_LABELS."""
    if not isinstance(value, list):
        return []

    seen: set[str] = set()
    out: list[str] = []
    for item in value:
        if not isinstance(item, str):
            continue
        v = item.strip()[:MAX_LABEL_LENGTH]
        if v and v not in seen:
            seen.add(v)
            out.append(v)
    return out[:MAX_LABELS]


def is_todo_entity_id(value: str) -> bool:
    """A ``todo.*`` entity id, by format only (the list may load later): the
    mirror lists, Settings' default lists and the shopping list. The shopping
    list had its own check (DRY audit 2026-10-30, BR6-B10)."""
    return re.fullmatch(MIRROR_TODO_ENTITY_PATTERN, value) is not None


def sanitize_mirror_todo_entities(value: object) -> list[str]:
    """Clean a mirror-target list (D#183): ``todo.*`` entity ids only,
    trimmed, deduped, at most ``MAX_MIRROR_TODO_LISTS``."""
    if not isinstance(value, list):
        return []

    seen: set[str] = set()
    out: list[str] = []
    for item in value:
        if not isinstance(item, str):
            continue
        v = item.strip()
        if v and v not in seen and is_todo_entity_id(v):
            seen.add(v)
            out.append(v)
    return out[:MAX_MIRROR_TODO_LISTS]


def sanitize_todo_person_lists(value: object) -> dict[str, str]:
    """Clean the people's own to-do lists (#273): HA user id → one ``todo.*``
    id, both trimmed; a person without a list (empty id) is left out, at most
    ``MAX_TODO_PERSON_LISTS`` people."""
    if not isinstance(value, Mapping):
        return {}
    out: dict[str, str] = {}
    for user_id, entity in value.items():
        if not isinstance(user_id, str) or not isinstance(entity, str):
            continue
        uid, eid = user_id.strip(), entity.strip()
        if uid and len(uid) <= 64 and is_todo_entity_id(eid):
            out[uid] = eid
        if len(out) >= MAX_TODO_PERSON_LISTS:
            break
    return out


def sanitize_complete_when(value: object) -> CompleteWhen | None:
    """Clean a ``complete_when`` rule (D#229): ``{"entity_id", "to_state"}``
    with a valid entity id and a non-empty state of at most
    ``MAX_COMPLETE_WHEN_STATE_LENGTH`` characters, both trimmed. Anything
    else is None (no rule).

    D#240: ``any_time`` is kept when it is true, and ``for_minutes`` as whole
    minutes within the trigger's hold-time range (a longer one is capped,
    0 or anything that is no number means none)."""
    if not isinstance(value, dict):
        return None

    entity_id = value.get("entity_id")
    to_state = value.get("to_state")
    if not isinstance(entity_id, str) or not isinstance(to_state, str):
        return None
    entity_id, to_state = entity_id.strip(), to_state.strip()
    if not valid_entity_id(entity_id) or not to_state or len(to_state) > MAX_COMPLETE_WHEN_STATE_LENGTH:
        return None
    rule = CompleteWhen(entity_id=entity_id, to_state=to_state)
    if value.get("any_time") is True:
        rule["any_time"] = True
    minutes = value.get("for_minutes")
    # An imported file can say infinity, which no int can hold (review
    # 2026-12-06, M20).
    if is_number(minutes) and math.isfinite(minutes) and minutes >= 1:
        rule["for_minutes"] = min(int(minutes), COMPLETE_WHEN_FOR_MINUTES_RANGE[1])
    return rule


def sanitize_notification_texts(value: object) -> NotificationTexts | None:
    """Clean a task's own notification texts (#252): the known kinds only,
    each with a title (one line) and/or a message (line breaks kept), both
    trimmed and capped. An empty text leaves its field out, an empty kind
    the kind; None when nothing is left (the standard texts)."""
    if not isinstance(value, dict):
        return None
    cleaned: NotificationTexts = {}
    for kind in NOTIFICATION_TEXT_KINDS:
        entry = value.get(kind)
        if not isinstance(entry, dict):
            continue
        texts = NotificationText()
        title = entry.get("title")
        if isinstance(title, str) and (one_line := " ".join(title.split())[:MAX_NOTIFICATION_TEXT_TITLE_LENGTH].strip()):
            texts["title"] = one_line
        message = entry.get("message")
        if isinstance(message, str) and (body := message.replace("\r\n", "\n").strip()[:MAX_NOTIFICATION_TEXT_MESSAGE_LENGTH].strip()):
            texts["message"] = body
        if texts:
            cleaned[kind] = texts
    return cleaned or None


def seed_rotation_assignee(task_data: dict[str, Any]) -> None:
    """Ensure a rotation task always carries an effective assignee.

    The rotation resolves "who is on duty" by writing the next pool member
    into ``responsible_user_id`` on completion — the field EVERY user filter
    reads (panel, Lovelace card, calendar card, saved views, per-user
    notifications). But a rotation could be configured without an initial
    assignee, leaving the task invisible to all of those until its first
    completion ran ``advance_rotation`` (discussion #49). Seed the first
    pool member when the assignee is missing — or no longer in the pool
    (the pool was edited out from under the current assignee).
    """
    raw_pool = task_data.get("assignee_pool")
    pool = [u for u in raw_pool if isinstance(u, str) and u] if isinstance(raw_pool, list) else []
    if not pool or not task_data.get("rotation_strategy"):
        return
    if task_data.get("rotation_strategy") == BY_WEEKDAY:
        # D#284: the due date's weekday decides (helpers/rotation_turns), on
        # every read. A stored person is nobody's word here and went stale:
        # on a day nobody has, the reminder and the to-do row went to that
        # one person (bug review 2026-12-05, R10-1).
        task_data.pop("responsible_user_id", None)
        return
    current = task_data.get("responsible_user_id")
    # A pool of one is an inert rotation — never seed a MISSING assignee for
    # it. But a STALE one must still be corrected: the old blanket
    # `len(pool) < 2` early-return meant a pool edited down to one member
    # never ran the not-in-pool check, so a removed assignee kept the task
    # forever (bug audit 2026-08-22).
    if len(pool) < 2 and not current:
        return
    if current not in pool:
        task_data["responsible_user_id"] = pool[0]


def normalize_people(task_data: dict[str, Any]) -> None:
    """Who a task is for, in the one shape every write leaves it (in place).

    * ``assignee_pool`` (*Shared with*, #232) is cleaned; an empty one is
      absent, not ``[]``.
    * ``rotation_strategy`` is one of the strategies or absent: a None or
      ``""`` (the panel dialog sends null for "none") is dropped too, as a
      select default it made the options-flow task form unsaveable (bug
      audit 2026-09-26).
    * A rotation has one of its people on duty
      (:func:`seed_rotation_assignee`), and needs two people to rotate
      between: with fewer it is absent.
    * Nobody responsible is absence: ``task/assign_user``, the bulk edit
      and ``task/update`` stored an empty ``responsible_user_id`` as ``""``,
      the services removed it (DRY audit 2026-10-30, BI6-B12).

    The WebSocket writes, the options flow, the adoption of a problem
    sensor, the imports and the services each had their own version: the
    services refused a rotation of one, the CSV import dropped it, the rest
    kept it, and the WebSocket commands stored an empty pool (DRY audit
    2026-10-30, BI6-A4). The deleted-user sweep goes one step further on
    purpose: the one person left gets the task (helpers/user_orphans).
    """
    if "assignee_pool" in task_data:
        pool = sanitize_assignee_pool(task_data["assignee_pool"])
        if pool:
            task_data["assignee_pool"] = pool
        else:
            task_data.pop("assignee_pool")
    if task_data.get("rotation_strategy") not in ROTATION_STRATEGIES:
        task_data.pop("rotation_strategy", None)
    responsible = task_data.get("responsible_user_id")
    if "responsible_user_id" in task_data and not (isinstance(responsible, str) and responsible.strip()):
        task_data.pop("responsible_user_id")
    # Seeded first: a pool edited down to one still hands the task to the
    # one left (seed_rotation_assignee's stale-assignee rule).
    seed_rotation_assignee(task_data)
    if len(task_data.get("assignee_pool") or []) < 2:
        task_data.pop("rotation_strategy", None)
    # D#284: the days belong to a rotation and only name people it is shared
    # with; kept under another rotation, so switching back finds them.
    days = sanitize_weekday_assignees(task_data.get("weekday_assignees"), pool_of(task_data)) if task_data.get("rotation_strategy") else None
    if days is not None:
        task_data["weekday_assignees"] = days
    elif task_data.get("rotation_strategy") == BY_WEEKDAY:
        task_data["weekday_assignees"] = [None] * 7
    else:
        task_data.pop("weekday_assignees", None)


def sanitize_assignee_pool(value: object) -> list[str]:
    """Clean an assignee pool: str user-ids, trimmed, deduped, ≤ MAX_ASSIGNEE_POOL."""
    if not isinstance(value, list):
        return []

    seen: set[str] = set()
    out: list[str] = []
    for item in value:
        if not isinstance(item, str):
            continue
        v = item.strip()[:MAX_META_LENGTH]
        if v and v not in seen:
            seen.add(v)
            out.append(v)
    return out[:MAX_ASSIGNEE_POOL]


# ─── v1.3.0: completion-action helpers ──────────────────────────────────

# Hard caps. service names rarely exceed 64 chars; data dicts intended
# for built-in HA services rarely exceed 1 KB serialised.
_MAX_SERVICE_NAME_LENGTH = 100
_MAX_ACTION_DATA_BYTES = 1024
_MAX_TARGET_FIELD_LENGTH = 200

# Privileged service domains an on-complete action may NOT call. A completion
# action is meant to nudge devices/notify — not run shell/scripts, reboot the
# host, purge the recorder, or stop HA. Blocking these closes an operator->admin
# escalation (an allowlisted operator setting an action that runs with system
# rights when the task is completed). Domain-specific services stay available
# (e.g. light.turn_on instead of the generic homeassistant.turn_on).
_FORBIDDEN_ACTION_DOMAINS = frozenset({"shell_command", "python_script", "hassio", "homeassistant", "recorder", "backup"})


def cap_action_field(task_data: dict[str, Any], *, keep_owner: bool = False) -> None:
    """Validate + truncate task_data['on_complete_action'] in-place.

    Drops the entire field on any structural problem. Passes silently when
    not present (it's optional). ``configured_by`` — the user the action runs
    as (``action_listener``) — is server-stamped: kept only for the WS update
    path's stored action (``keep_owner``), dropped from anything else a
    client or an import could have written.
    """
    action = task_data.get("on_complete_action")
    if action is None:
        return
    if not isinstance(action, dict):
        task_data.pop("on_complete_action", None)
        return

    service = action.get("service")
    if (
        not isinstance(service, str)
        or len(service) > _MAX_SERVICE_NAME_LENGTH
        or not re.fullmatch(r"[a-z][a-z0-9_]*\.[a-z0-9_]+", service)
    ):
        task_data.pop("on_complete_action", None)
        return

    # Reject privileged service domains (arbitrary code / host control).
    if service.split(".", 1)[0] in _FORBIDDEN_ACTION_DOMAINS:
        task_data.pop("on_complete_action", None)
        return

    cleaned: dict[str, Any] = {"service": service}

    target = action.get("target")
    if isinstance(target, dict):
        cleaned_target: dict[str, Any] = {}
        for key in ("entity_id", "device_id", "area_id", "label_id", "floor_id"):
            v = target.get(key)
            if isinstance(v, str) and 0 < len(v) <= _MAX_TARGET_FIELD_LENGTH:
                cleaned_target[key] = v
            elif isinstance(v, list):
                cleaned_list = [s for s in v if isinstance(s, str) and 0 < len(s) <= _MAX_TARGET_FIELD_LENGTH]
                if cleaned_list:
                    cleaned_target[key] = cleaned_list[:50]  # cap target list length
        if cleaned_target:
            cleaned["target"] = cleaned_target

    data = action.get("data")
    if isinstance(data, dict):
        # Cheap size guard via JSON serialisation
        try:
            serialised = json.dumps(data)
        except (TypeError, ValueError):
            serialised = None
        if serialised is not None and len(serialised) <= _MAX_ACTION_DATA_BYTES:
            cleaned["data"] = data

    owner = action.get(ACTION_OWNER_KEY)
    if keep_owner and isinstance(owner, str) and 0 < len(owner) <= 64:
        cleaned[ACTION_OWNER_KEY] = owner

    # 2.95: not when the task completed itself (its counter recovered) —
    # helpers/reset_wiring.py wires resets with it.
    if action.get("skip_auto") is True:
        cleaned["skip_auto"] = True

    task_data["on_complete_action"] = cleaned


# The user a completion action runs as (see helpers.action_listener).
ACTION_OWNER_KEY = "configured_by"


def stamp_action_owner(task_data: dict[str, Any], user_id: str | None) -> None:
    """Record who configured the task's completion action — it then runs
    with that user's rights, so an operator cannot schedule an admin-only
    service (bug audit 2026-09-26). Call after :func:`cap_action_field`."""
    action = task_data.get("on_complete_action")
    if isinstance(action, dict) and user_id:
        action[ACTION_OWNER_KEY] = user_id


def settle_action_owner(task_data: dict[str, Any], stored_action: Any, user_id: str | None) -> None:
    """Owner of an EDITED task's completion action, after :func:`cap_action_field`.

    An unchanged action (the panel dialog sends it back on every save) keeps
    the owner it was stored with — an operator editing the notes must not
    re-author an admin's action, nor may an edit drop the owner (the action
    would then run with system rights). A changed action belongs to
    ``user_id``, the saving user (bug audit 2026-09-26 / 2026-09-27).
    """
    stored_owner = stored_action.get(ACTION_OWNER_KEY) if isinstance(stored_action, dict) else None
    new_action = task_data.get("on_complete_action")
    unchanged = isinstance(stored_action, dict) and new_action == {
        k: v for k, v in stored_action.items() if k != ACTION_OWNER_KEY
    }
    if isinstance(new_action, dict):
        new_action.pop(ACTION_OWNER_KEY, None)
    stamp_action_owner(task_data, stored_owner if unchanged else user_id)


def cap_quick_complete_defaults_field(task_data: dict[str, Any]) -> None:
    """Validate + truncate task_data['quick_complete_defaults'] in-place.

    Drops malformed entries silently (per-field), preserves the rest.
    """
    defaults = task_data.get("quick_complete_defaults")
    if not isinstance(defaults, dict):
        # Off is absence (a stored None read as off already).
        task_data.pop("quick_complete_defaults", None)
        return

    cleaned: dict[str, Any] = {}

    notes = defaults.get("notes")
    if isinstance(notes, str) and notes:
        cleaned["notes"] = notes[:MAX_TEXT_LENGTH]

    cost = defaults.get("cost")
    if is_number(cost) and MIN_COST <= cost <= MAX_COST:
        cleaned["cost"] = float(cost)

    duration = defaults.get("duration")
    if is_whole(duration) and 0 <= duration <= MAX_DURATION_MINUTES:
        cleaned["duration"] = duration

    feedback = defaults.get("feedback")
    # Use the enum (needed / not_needed / not_sure) — a bare ("needed",
    # "not_needed") literal silently dropped a valid not_sure feedback.
    if feedback in tuple(MaintenanceFeedback):
        cleaned["feedback"] = feedback

    # #233: an empty mapping is kept: *Quick complete* on, nothing to prefill.
    task_data["quick_complete_defaults"] = cleaned


def cap_object_fields(obj_data: dict[str, Any]) -> dict[str, Any]:
    """Truncate user-controllable strings on an object dict in-place."""
    _cap_strings(obj_data, _OBJECT_STR_LIMITS)
    _drop_unsafe_url(obj_data)
    _normalize_place(obj_data)
    return obj_data


def _normalize_place(data: dict[str, Any]) -> None:
    """2026-10 places, on every create, edit and import path: a zone's entity
    id or nothing (home — also for ``zone.home`` and anything that is no
    zone), and ``remind_on_site`` only as a real True next to a place."""
    if "place" in data:
        place = normalize_place(data.get("place"))
        if place is None:
            data.pop("place")
        else:
            data["place"] = place
    if "remind_on_site" in data and not (data.get("remind_on_site") is True and data.get("place")):
        data.pop("remind_on_site")


def _drop_unsafe_url(data: dict[str, Any]) -> None:
    """Drop a ``documentation_url`` that is not http(s)/path-relative —
    every create and edit path runs through the cap helpers, so this is the
    one place a ``javascript:`` link from a flow or an import stops (bug
    audit 2026-09-26; the WS layer refuses it with an error before)."""
    url = data.get("documentation_url")
    if isinstance(url, str) and url and not is_safe_url(url):
        logging.getLogger(__name__).warning("Dropped an unsafe documentation link (%.40s)", url)
        data["documentation_url"] = None


def sanitize_group(raw: Any) -> dict[str, Any] | None:
    """A group as stored — the limits of ``group/create``: a trimmed name
    (none = no group), its description, task references with ids of at most
    MAX_ID_LENGTH, at most MAX_GROUP_TASK_REFS of them. The options flow and
    the settings import each cleaned a group their own way; the import took
    references of any length and a number for a name (DRY audit 2026-10-12)."""
    if not isinstance(raw, dict):
        return None
    name = raw.get("name")
    if not isinstance(name, str) or not name.strip():
        return None
    # A number here threw, and the settings import failed before any object
    # was read (bug audit 2026-10-17, W-7).
    raw_refs = raw.get("task_refs")
    refs = [
        {"entry_id": r["entry_id"], "task_id": r["task_id"]}
        for r in (raw_refs if isinstance(raw_refs, list) else [])
        if isinstance(r, dict)
        and all(isinstance(r.get(k), str) and 0 < len(r[k]) <= MAX_ID_LENGTH for k in ("entry_id", "task_id"))
    ]
    description = raw.get("description")
    group: dict[str, Any] = {
        "name": name.strip(),
        "description": description if isinstance(description, str) else "",
        "task_refs": refs[:MAX_GROUP_TASK_REFS],
    }
    _cap_strings(group, _GROUP_STR_LIMITS)
    return group
