"""Your own notification rule (#165): an event per notification, and extra
notify data from a template.

Every notification the integration sends passes through
:func:`async_emit_and_dispatch`, which — before the notify call —

1. renders the optional **extra data template** (global setting
   ``notify_extra_data``, Jinja, rendered with the notification's context)
   and merges the result into the payload's ``data`` (the user's keys win),
   so a routing layer such as Ticker gets its ``category`` / ``critical``
   / ``navigate_to``, Pushover its ``priority``, Telegram its
   ``parse_mode`` — without a special case per notifier; and
2. fires ``maintenance_supporter_notification`` with the full context, so
   an automation can do the routing itself — with the global setting
   ``notify_event_only`` the integration then sends nothing on its own and
   the automation is the whole delivery.

Both are opt-in; with neither configured the send is exactly what it was.
The same goes for the **title prefix** (D#248, ``notification_title_prefix``),
put in front of every title here, so no kind or title style is left out.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, TemplateError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers.template import Template
from homeassistant.util import dt as dt_util
from homeassistant.util.yaml import parse_yaml

from ..const import (
    CONF_NOTIFICATION_TITLE_PREFIX,
    CONF_NOTIFY_EVENT_ONLY,
    CONF_NOTIFY_EXTRA_DATA,
    CONF_OBJECT,
    CONF_TASKS,
    EVENT_NOTIFICATION,
    GLOBAL_UNIQUE_ID,
    MaintenanceStatus,
)
from ..models.maintenance_task import MaintenanceTask
from .aggregate import task_sensor_entity_id
from .global_options import global_option
from .notification_ids import PANEL_PATH, panel_url
from .notify_icons import notify_icon_for
from .reference_numbers import format_task_ref
from .trigger_detail import trigger_detail

_LOGGER = logging.getLogger(__name__)

#: Kinds a notification context can carry — what an automation switches on.
KIND_STATUS = "status"  # due_soon / overdue / triggered status change or repeat
KIND_LEAD_TIME = "lead_time"  # N days before due (reminder_lead_days)
KIND_BUNDLE = "bundle"  # several tasks of one object in one message
KIND_DIGEST = "digest"  # the weekly digest
KIND_WARRANTY = "warranty"  # warranty-expiry reminder
KIND_PART_EXPIRY = "part_expiry"  # D#292: spare parts reaching or past their expiry date
KIND_BUDGET = "budget"  # budget alert
KIND_TEST = "test"  # the Settings "Send test" button
KIND_COMPLETED = "completed"  # #173 follow-up: a task was completed (activity, opt-in)
KIND_QUIET_END = "quiet_end"  # what quiet hours held back, as one summary at their end
KIND_PLACE_ARRIVAL = "place_arrival"  # 2026-10: what is due at a place, to the person who just arrived there


@dataclass(frozen=True)
class KindSpec:
    """One row of the notification matrix (docs/ARCHITECTURE.md → Notification
    model): what a kind IS, which setting switches it on and which of the
    manager's gates apply. The tripwire test keeps the docs table and this
    matrix in step, so a new kind cannot ship undocumented or ungated.

    Categories: ``reminder`` = personal + actionable (routed to the responsible
    person's devices, else the household service; complete/skip/snooze
    buttons); ``summary`` = a household overview; ``alert`` = household,
    informational with urgency; ``activity`` = household news, nothing to do.
    """

    kind: str
    category: str
    setting: str
    gates: frozenset[str]
    routing: str  # "personal" | "household"


_GATES_REMINDER = frozenset({"enabled", "target", "kind_enabled", "task_mute", "snooze", "vacation", "on_site", "scope", "quiet_hours", "daily_cap", "repeat"})
NOTIFICATION_KINDS: dict[str, KindSpec] = {
    KIND_STATUS: KindSpec(KIND_STATUS, "reminder", "notify_<status>_enabled + interval", _GATES_REMINDER, "personal"),
    KIND_LEAD_TIME: KindSpec(KIND_LEAD_TIME, "reminder", "reminder_lead_days", frozenset({"enabled", "target", "task_mute", "snooze", "vacation", "on_site", "quiet_hours", "daily_cap"}), "personal"),
    KIND_BUNDLE: KindSpec(KIND_BUNDLE, "summary", "notification_bundling_enabled + threshold", frozenset({"enabled", "target", "task_mute", "snooze", "vacation", "on_site", "scope", "quiet_hours", "daily_cap"}), "household"),
    KIND_DIGEST: KindSpec(KIND_DIGEST, "summary", "weekly_digest_enabled", frozenset({"enabled", "target"}), "household"),
    # Fires once from the 08:00 tick (no retry) - like the digest it must not
    # be lost to quiet hours or the cap (the matrix claimed both; bug audit 2026-09-12).
    KIND_WARRANTY: KindSpec(KIND_WARRANTY, "alert", "warranty_reminder_enabled + days", frozenset({"enabled", "target"}), "household"),
    # D#292: from the morning pass, once per dated batch; like the warranty
    # reminder it has no retry, so quiet hours and the cap do not hold it.
    KIND_PART_EXPIRY: KindSpec(KIND_PART_EXPIRY, "alert", "a part's expiry date", frozenset({"enabled", "target"}), "household"),
    KIND_BUDGET: KindSpec(KIND_BUDGET, "alert", "budget_alerts_enabled + threshold", frozenset({"enabled", "target", "quiet_hours", "daily_cap"}), "household"),
    # D#298: household news first. ``notify_completed_people`` adds the task's
    # people on their own phones: the same gates, and one event per completion.
    KIND_COMPLETED: KindSpec(KIND_COMPLETED, "activity", "notify_completed (off | automatic | all)", frozenset({"enabled", "target", "kind_enabled", "task_mute", "scope", "quiet_hours", "daily_cap"}), "household"),
    # One message per recipient for what the quiet hours held back — sent at
    # the first send attempt after they end (instead of a burst of single
    # pushes). Routed like the reminders it holds: a person's own reminders to
    # that person's phones, the rest to the household (bug audit 2026-10-17).
    KIND_QUIET_END: KindSpec(KIND_QUIET_END, "summary", "quiet_hours_enabled", frozenset({"enabled", "target", "daily_cap"}), "personal"),
    # 2026-10 places: on arrival at an object's place (after a short stay, once
    # per visit), the tasks due there, to the arriving person's phones only.
    # Not held through quiet hours: the reminders follow once they end.
    KIND_PLACE_ARRIVAL: KindSpec(KIND_PLACE_ARRIVAL, "reminder", "an object's place (advanced_places_visible)", frozenset({"enabled", "target", "task_mute", "snooze", "quiet_hours"}), "personal"),
    KIND_TEST: KindSpec(KIND_TEST, "test", "—", frozenset({"target"}), "household"),
}

# The last template text that failed to render — logged once, not on every
# notification while the user is still fixing it.
_last_failed_template: str | None = None


def notification_context(
    hass: HomeAssistant,
    kind: str,
    *,
    status: str | None = None,
    entry_id: str | None = None,
    task_id: str | None = None,
    task_name: str | None = None,
    object_name: str | None = None,
    days_until_due: int | None = None,
    next_due: str | None = None,
    responsible_user_id: str | None = None,
    tasks: list[dict[str, Any]] | None = None,
    **extra: Any,
) -> dict[str, Any]:
    """The facts a notification is about — the event's data and the
    template's variables. Everything beyond the caller's names is looked up
    from the entry (cheap): reference numbers, the task's priority, labels,
    notes, type, links, last completion, the object's area and device, and
    the entity ids of the task's status sensor and trigger (#178). The full
    field table lives in docs/ARCHITECTURE.md → "Notification event fields"
    and a tripwire keeps it in step."""
    entry = hass.config_entries.async_get_entry(entry_id) if entry_id else None
    if entry is not None and entry.unique_id == GLOBAL_UNIQUE_ID:
        entry = None
    obj = (entry.data.get(CONF_OBJECT) or {}) if entry is not None else {}
    oref = obj.get("ref_no")
    object_ref = str(oref) if isinstance(oref, int) and oref > 0 else None
    area_id = str(obj.get("area_id")) if obj.get("area_id") else None
    task = _task_block(hass, entry, obj, task_id) if entry is not None and task_id else {}
    url = panel_url(entry_id=entry_id, task_id=task_id)
    # A bundle's tasks carry the same per-task facts as a single reminder
    # (#178): labels, notes, priority, refs - the caller's own fields win.
    # Each from its own object: a place's reminder lists tasks of several,
    # names no single entry, and its items came without refs, priority,
    # labels or notes (bug audit 2026-11-08, N8-8).
    task_items = [_gate_detail({**_item_block(hass, entry, obj, t), **t}) for t in (tasks or [])]
    return {
        "kind": kind,
        "status": status,
        "entry_id": entry_id,
        "object_id": obj.get("id") if entry is not None else None,
        "object_name": object_name,
        "object_ref": object_ref,
        "area_id": area_id,
        "area_name": _area_name(hass, area_id),
        "ha_device_id": obj.get("ha_device_id") or None if entry is not None else None,
        "task_id": task_id,
        "task_name": task_name,
        "task_ref": task.get("task_ref"),
        "task_type": task.get("task_type"),
        "schedule_type": task.get("schedule_type"),
        "priority": task.get("priority"),
        "labels": task.get("labels") or [],
        "notes": task.get("notes"),
        "documentation_url": task.get("documentation_url"),
        "interval_days": task.get("interval_days"),
        "last_performed": task.get("last_performed"),
        "days_until_due": days_until_due,
        "next_due": next_due,
        "responsible_user_id": responsible_user_id,
        "sensor_entity_id": task.get("sensor_entity_id"),
        "trigger_entity_id": task.get("trigger_entity_id"),
        "trigger_detail": task.get("trigger_detail") if status == MaintenanceStatus.TRIGGERED else None,
        "url": url,
        "tasks": task_items,
        **extra,
    }


def sample_notification_context(hass: HomeAssistant) -> dict[str, Any]:
    """The Settings "Send test" context: every field of the real contract
    filled with a plausible sample value, so an extra-data template or a
    routing automation can be written against the test send and behave the
    same on the first real reminder. Built THROUGH :func:`notification_context`
    (the samples ride ``**extra``), so a field added to the contract without
    a sample surfaces as ``None`` — the tripwire in
    tests/test_notify_event_fields.py refuses that."""
    today = dt_util.now().date()

    return notification_context(
        hass,
        KIND_TEST,
        status="due_soon",
        entry_id="sample_entry",
        task_id="sample_task",
        task_name="Sample task",
        object_name="Sample object",
        days_until_due=3,
        next_due=(today + timedelta(days=3)).isoformat(),
        responsible_user_id="sample_user",
        tasks=[],
        object_id="sample_object",
        object_ref="8",
        area_id="sample_area",
        area_name="Sample area",
        ha_device_id="sample_device",
        task_ref="8.3",
        task_type="inspection",
        schedule_type="time_based",
        priority="normal",
        labels=["sample"],
        notes="Sample note",
        documentation_url="https://example.com/manual",
        interval_days=90,
        last_performed=(today - timedelta(days=87)).isoformat(),
        sensor_entity_id="sensor.sample_object_sample_task",
        trigger_entity_id="sensor.sample_trigger",
        trigger_detail="Sample detail",
        url=PANEL_PATH,
    )


def _task_config(hass: HomeAssistant, entry_id: Any, task_id: Any) -> dict[str, Any]:
    """The persisted task dict a notification is about, or ``{}`` for a
    task-less kind / an unknown entry (the Settings test send)."""
    if not entry_id or not task_id:
        return {}
    entry = hass.config_entries.async_get_entry(str(entry_id))
    if entry is None or entry.unique_id == GLOBAL_UNIQUE_ID:
        return {}
    task = (entry.data.get(CONF_TASKS) or {}).get(str(task_id))
    return dict(task) if isinstance(task, dict) else {}


def _area_name(hass: HomeAssistant, area_id: str | None) -> str | None:
    if not area_id:
        return None

    area = ar.async_get(hass).async_get_area(area_id)
    return area.name if area is not None else None


def _item_block(hass: HomeAssistant, entry: Any, obj: Mapping[str, Any], item: Mapping[str, Any]) -> dict[str, Any]:
    """:func:`_task_block` for one task of a list: of the notification's
    own object, else of the object the item names."""
    task_id = item.get("task_id")
    if not task_id:
        return {}
    if entry is not None:
        return _task_block(hass, entry, obj, str(task_id))
    own = hass.config_entries.async_get_entry(str(item.get("entry_id"))) if item.get("entry_id") else None
    if own is None or own.unique_id == GLOBAL_UNIQUE_ID:
        return {}
    return _task_block(hass, own, own.data.get(CONF_OBJECT) or {}, str(task_id))


def _gate_detail(item: dict[str, Any]) -> dict[str, Any]:
    """#228: the trigger detail says what a TRIGGERED task is about, so it
    rides only on a reminder of that status, as the push's own text and the
    panel have it. The event carried it for every kind and status, also
    when the trigger was not active (DRY audit 2026-10-30, BR6-A5)."""
    if item.get("status") != MaintenanceStatus.TRIGGERED:
        item["trigger_detail"] = None
    return item


def _task_block(hass: HomeAssistant, entry: Any, obj: Mapping[str, Any], task_id: str) -> dict[str, Any]:
    """The task facts an automation routes or formats on (#178): the task's
    config (labels, notes, type, priority, refs, links) plus the two runtime
    facts worth having - the last completion (Store) and the entity ids of
    its status sensor and trigger entity."""
    from ..entity.triggers import primary_entity_id

    td = (entry.data.get(CONF_TASKS) or {}).get(task_id) or {}
    if not td:
        return {}
    oref = obj.get("ref_no")
    rd_ = getattr(entry, "runtime_data", None)
    store = getattr(rd_, "store", None) if rd_ is not None else None
    state = store.get_task_state(task_id) if store is not None else {}
    last_performed = state.get("last_performed") or td.get("last_performed") or None
    trigger = td.get("trigger_config") or {}
    # The schedule lives in the discriminated `schedule` block since 2.4;
    # the model derives kind and interval from either shape.
    schedule_type: str | None = None
    interval_days: int | None = None
    try:
        model = MaintenanceTask.from_dict(td)
        schedule_type = str(getattr(model.schedule_type, "value", model.schedule_type)) if model.schedule_type else None
        # Real days, unit-aware: the raw count said 6 for a 6-month task
        # (bug audit 2026-09-26, DRY BR-A3). None = no recurrence.
        interval_days = model._schedule().span_days() or None
    except Exception:  # noqa: BLE001 - a malformed task must not break a notification
        schedule_type = str(td.get("schedule_type") or "") or None
        interval_days = td.get("interval_days")
    return {
        "task_ref": format_task_ref(oref if isinstance(oref, int) else None, td.get("ref_no")),
        "task_type": td.get("type") or None,
        "schedule_type": schedule_type,
        "priority": td.get("priority") or "normal",
        "labels": [str(x) for x in (td.get("labels") or []) if isinstance(x, str)],
        "notes": (td.get("notes") or None),
        "documentation_url": td.get("documentation_url") or None,
        "interval_days": interval_days,
        "last_performed": last_performed,
        # The shared registry lookups (DRY audit 2026-09-26 B): the sensor by
        # the platforms' own slug rule (an empty object name resolved to no
        # sensor here), the trigger's first watched entity (a trigger stored
        # with only the plural entity_ids read null).
        "sensor_entity_id": task_sensor_entity_id(hass, obj, task_id),
        "trigger_entity_id": primary_entity_id(trigger),
        # #228: the trigger's detail attribute, rounded as the reminder shows
        # it and with a decimal point: an automation may read the number.
        "trigger_detail": trigger_detail(hass, trigger, "en"),
    }


def render_extra_data(hass: HomeAssistant, template_text: str, variables: Mapping[str, Any]) -> dict[str, Any] | None:
    """Render the extra-data template into a dict, or None (logged once per
    failing text). A JSON/YAML-looking result is parsed; anything that is
    not a mapping is refused — ``data`` must stay a mapping."""
    global _last_failed_template
    text = template_text.strip()
    if not text:
        return None
    try:
        rendered = Template(text, hass).async_render(dict(variables), parse_result=True)
    except TemplateError as err:
        if _last_failed_template != text:
            _last_failed_template = text
            _LOGGER.warning("Extra notification data template failed to render: %s", err)
        return None
    if isinstance(rendered, str):
        try:
            rendered = json.loads(rendered)
        except ValueError:
            try:
                rendered = parse_yaml(rendered)
            except HomeAssistantError:  # not JSON, not YAML: refused below
                rendered = None
    if not isinstance(rendered, dict):
        if _last_failed_template != text:
            _last_failed_template = text
            _LOGGER.warning("Extra notification data template must render to a mapping (got %s)", type(rendered).__name__)
        return None
    _last_failed_template = None
    return {str(k): v for k, v in rendered.items()}


#: D#248: a prefix that already ends in a separator ("Rental:", "[Rental]")
#: joins the title with a space only.
_PREFIX_SEPARATORS = ("·", ":", "|", "-", "–", "—", "»", ">", "]", ")")


def prefixed_title(prefix: str, title: str) -> str:
    """``title`` with the user's prefix in front ("Rental · Maintenance
    Overdue!"); unchanged without one."""
    prefix = prefix.strip()
    if not prefix:
        return title
    if not title:
        return prefix
    return f"{prefix}{' ' if prefix.endswith(_PREFIX_SEPARATORS) else ' · '}{title}"


async def async_emit_and_dispatch(
    hass: HomeAssistant,
    target: str,
    service_data: dict[str, Any],
    context: Mapping[str, Any],
    *,
    blocking: bool = False,
    emit: bool = True,
) -> bool:
    """Fire the notification event, merge the extra data, then send — unless
    the user routes everything themselves (``notify_event_only``).

    ``emit=False`` sends a further copy of news whose event was fired
    already (D#298: a completion goes to the household service and to the
    task's people, and is one event). The copy carries the same prefix and
    icon, and the extra data rendered for its own ``target``. In event-only
    mode the one event was the whole delivery, so no copy is sent.
    """
    from .notification_manager import async_dispatch_notify

    payload = dict(service_data)
    # D#248: before the template and the event, so both see the title the
    # phone shows.
    prefix = global_option(hass, CONF_NOTIFICATION_TITLE_PREFIX)
    if isinstance(prefix, str) and prefix.strip():
        payload["title"] = prefixed_title(prefix, str(payload.get("title") or ""))
    data = dict(payload.get("data") or {})
    # #185: every notification carries an icon (Companion app on Android
    # renders data.notification_icon; iOS ignores it) — the task's override,
    # else its type's default, else the kind's. Set BEFORE the extra-data
    # merge so a user's template key wins, and never over a caller's own.
    if "notification_icon" not in data:
        data["notification_icon"] = notify_icon_for(
            _task_config(hass, context.get("entry_id"), context.get("task_id")),
            str(context.get("kind") or "") or None,
        )
    template_text = global_option(hass, CONF_NOTIFY_EXTRA_DATA)
    if isinstance(template_text, str) and template_text.strip():
        variables = {**context, "target": target or None, "title": payload.get("title"), "message": payload.get("message")}
        extra = render_extra_data(hass, template_text, variables)
        if extra:
            data = {**data, **extra}
    if data:
        payload["data"] = data
    if emit:
        spec = NOTIFICATION_KINDS.get(str(context.get("kind") or ""))
        hass.bus.async_fire(
            EVENT_NOTIFICATION,
            {**context, "category": spec.category if spec else None, "target": target or None, "title": payload.get("title"), "message": payload.get("message"), "data": data},
        )
    if global_option(hass, CONF_NOTIFY_EVENT_ONLY):
        _LOGGER.debug("notify_event_only: event fired, nothing sent to %s", target or "(no service)")
        # The event is the delivery: of the news itself, not of a copy.
        return emit
    if not target:
        return False
    return await async_dispatch_notify(hass, target, payload, blocking=blocking)
