"""WebSocket API for the Maintenance Supporter integration."""

from __future__ import annotations

import logging
import os
from collections.abc import Mapping
from datetime import date
from typing import Any, Final

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from ..const import (
    BATTERY_FLEET_EXCLUDED,
    BATTERY_FLEET_OBJECT_FLAG,
    BATTERY_FLEET_TASK_FLAG,
    CONF_OBJECT,
    CONF_PART_SEARCH_URL_TEMPLATE,
    CONF_PARTS,
    CONF_TASKS,
    DEFAULT_TASK_PRIORITY,
    DEFAULT_WARNING_DAYS,
    DOCUMENT_STORE_KEY,
    DOMAIN,
    MAX_ID_LENGTH,
)
from ..domain.errors import DomainError, parse_day, pause_until
from ..entity.triggers import normalize_entity_ids
from ..helpers.aggregate import (
    get_object_entries,
    get_runtime_data,
    get_store,
    is_object_entry,
    merged_tasks,
    object_name,
    task_entity_id,
)
from ..helpers.aggregate import object_slug as aggregate_object_slug
from ..helpers.assignees import away_user_ids
from ..helpers.global_options import get_global_entry, get_global_options
from ..helpers.i18n import normalize_language
from ..helpers.numbers import not_bool_float, strict_float
from ..helpers.parts import MAX_CONSUME_QUANTITY, is_mailto_url, is_part_low, order_lines, resolve_shopping_url, short_for_tasks
from ..helpers.phases import current_phase_summary
from ..helpers.places import object_place, zone_name
from ..helpers.result_check import asks_result
from ..helpers.rotation_turns import TURNS_PER_PERSON, current_assignee, rotates_by_weekday, upcoming_turns
from ..helpers.schedule import KIND_CALENDAR, Schedule, read_legacy_fields, upcoming_occurrences
from ..helpers.task_fields import COMPACT_KEEPS_EMPTY
from ..helpers.trigger_detail import trigger_detail
from ..helpers.ws_errors import send_domain_error
from ..models.task_result import CoordinatorData, TaskResult

_LOGGER = logging.getLogger(__name__)

#: The schema validator for every id-shaped command field (entry_id, task_id,
#: doc_id, part_id, …): a capped string. ``task/move`` shipped with bare
#: ``str`` for its three ids — tests/test_ws_schema_caps.py refuses that.
#:
#: The three shared fields carry explicit annotations: the handler submodules
#: import them from this package while it imports the submodules back (an
#: import cycle), and mypy cannot infer a type across that cycle.
ID_FIELD: Final[vol.All] = vol.All(str, vol.Length(max=MAX_ID_LENGTH))

#: ``{slot_id: value | None}`` for a task with reading slots (#161 phase 2) —
#: the live completion records it, the history edit replaces the snapshot.
#: Wide numeric bounds: meters count high, temperatures go negative. Slot ids
#: are checked against the task in the handler (unknown -> invalid_input).
READING_VALUES_FIELD: Final[vol.Any] = vol.Any(
    {str: vol.Any(vol.All(not_bool_float, vol.Range(min=-1e12, max=1e12)), None)},
    None,
)

#: The parts used on one completion (#99 / #130): ``[{part_id, quantity?,
#: entry_id?}]``. ``entry_id`` — the pool may live on another object (#111);
#: the schema has to allow it or voluptuous rejects the message before the
#: handler (which validates the reference) ever runs. ``quantity`` defaults
#: to 1 on BOTH paths: the completion path always stored 1 for a bare link,
#: and the history edit's stock delta already read a missing quantity as 1
#: (parts_runtime.async_apply_history_parts_edit). One shape, one cap — the
#: edit path must not accept what completion refuses.
USED_PARTS_FIELD: Final[vol.Any] = vol.Any(
    vol.All(
        [
            vol.Schema(
                {
                    vol.Required("part_id"): ID_FIELD,
                    vol.Optional("entry_id"): ID_FIELD,
                    vol.Optional("quantity", default=1): vol.All(
                        strict_float, vol.Range(min=0.01, max=MAX_CONSUME_QUANTITY)
                    ),
                }
            )
        ],
        vol.Length(max=10),
    ),
    None,
)


# ---------------------------------------------------------------------------
# Shared helpers (used by handler submodules)
# ---------------------------------------------------------------------------


# Re-exported under historical underscore names for handler submodules
# (analysis.py, vacation.py) that import them from this package. The actual
# logic lives in helpers.aggregate (single source for cross-entry aggregation).
_get_object_entries = get_object_entries
_get_runtime_data = get_runtime_data


def _get_merged_tasks(entry: ConfigEntry) -> dict[str, Any]:
    """Return merged task data (thin re-export of helpers.aggregate.merged_tasks)."""
    return merged_tasks(entry)


# How many recent history entries ride in the LIST payload. Chosen to cover
# every non-detail consumer: the quick-actions dialog shows the last 20, the
# detail header the last 3, the calendar card averages costs (≈stable over
# 20), the strategy looks up the latest matching entry. The detail view's
# full timeline/charts fetch everything via `task/history` instead.
#
# The env override exists ONLY for the benchmark harness: setting
# MS_HISTORY_WINDOW to a huge value reproduces the pre-diet payload on the
# same build, so before/after is a measured A/B on identical data instead of
# an extrapolation. Never documented, never read anywhere else.
_HISTORY_WINDOW = int(os.environ.get("MS_HISTORY_WINDOW", "20"))


def _build_task_summary(
    hass: HomeAssistant,
    task_id: str,
    task_data: dict[str, Any],
    coordinator_task: TaskResult | None,
    object_slug: str | None = None,
) -> dict[str, Any]:
    """Build a task summary dict for WS responses.

    object_slug (when provided) lets the response include the auto-derived
    sensor + binary_sensor entity_ids for this task, so frontend cards can
    use HA's native entity_ids: filter pattern without re-implementing the
    slugify logic.
    """
    ct = coordinator_task if coordinator_task is not None else TaskResult(task={})

    # Recurrence is echoed in the flat shape the task-dialog expects (derived
    # from whichever storage shape this task uses — see read_legacy_fields /
    # issue #58) AND as the nested `schedule` object, which is the only way to
    # express the calendar kinds (weekdays / nth_weekday / day_of_month).
    sched = read_legacy_fields(task_data)
    schedule = Schedule.parse(task_data)
    schedule_obj = schedule.to_dict()
    # #274: one cycle of a weekdays / nth-weekday / day-of-month / calendar
    # task, which has no interval for a due bar to run over. The same length
    # caps its warning window. None where the bar has another measure: an
    # interval, or the trigger's own progress on a sensor task.
    cycle_days = (
        schedule.span_days() or None
        if schedule.is_calendar_kind and sched["schedule_type"] != "sensor_based"
        else None
    )
    # #187: a calendar-entity schedule carries the calendar's friendly name so
    # lists can read "Calendar: Bio waste" without a per-row state lookup.
    schedule_entity_name: str | None = None
    calendar_id = schedule_obj.get("entity_id")
    if schedule_obj.get("kind") == KIND_CALENDAR and isinstance(calendar_id, str):
        cal_state = hass.states.get(calendar_id)
        schedule_entity_name = cal_state.attributes.get("friendly_name", calendar_id) if cal_state else None

    # Enrich trigger config with entity friendly name and state info
    trigger_config = task_data.get("trigger_config")
    # #228: what the active trigger is about. Its decimals come with a
    # point and are named, so the panel writes them as its viewer does.
    detail_numbers: list[str] = []
    detail = trigger_detail(hass, trigger_config, "en", detail_numbers) if ct.trigger_active else None
    trigger_entity_info: dict[str, Any] | None = None
    trigger_entity_infos: list[dict[str, Any]] | None = None

    if trigger_config:
        entity_ids = normalize_entity_ids(trigger_config)

        # Build info for all entities
        infos: list[dict[str, Any]] = []
        for eid in entity_ids:
            state_obj = hass.states.get(eid)
            if state_obj is not None:
                infos.append(
                    {
                        "entity_id": eid,
                        "friendly_name": state_obj.attributes.get("friendly_name", eid),
                        "unit_of_measurement": state_obj.attributes.get("unit_of_measurement"),
                        "min": state_obj.attributes.get("min"),
                        "max": state_obj.attributes.get("max"),
                        "step": state_obj.attributes.get("step"),
                    }
                )

        # Backwards compat: trigger_entity_info is the first entity
        if infos:
            trigger_entity_info = infos[0]
        # Multi-entity: include all
        if len(infos) > 1:
            trigger_entity_infos = infos

    return {
        "id": task_id,
        "name": task_data.get("name", ""),
        "type": task_data.get("type", "custom"),
        "enabled": task_data.get("enabled", True),
        "schedule_type": sched["schedule_type"],
        "interval_days": sched["interval_days"],
        # interval_unit + due_date are persisted by ws_create_task/ws_update_task
        # and the config/options flows. They MUST be echoed here (same #50 trap as
        # on_complete_action below): without interval_unit the task-dialog hydrates
        # `task.interval_unit || "days"` = "days", so the next save silently resets
        # a months/years task back to days and corrupts next_due. (issue #58)
        "interval_unit": sched["interval_unit"],
        "due_date": sched["due_date"],
        "interval_anchor": sched["interval_anchor"],
        # Nested recurrence object — the frontend reads this for the calendar
        # kinds; the flat fields above remain for interval/one_time back-compat.
        "schedule": schedule_obj,
        "cycle_days": cycle_days,
        **({"schedule_entity_name": schedule_entity_name} if schedule_entity_name is not None else {}),
        "last_planned_due": task_data.get("last_planned_due"),
        "planned_day": task_data.get("planned_day"),
        "schedule_time": task_data.get("schedule_time"),
        "warning_days": task_data.get("warning_days", DEFAULT_WARNING_DAYS),
        "last_performed": task_data.get("last_performed"),
        "notes": task_data.get("notes"),
        # #170: reference number within the object ("8.3" = object 8, task 3).
        "ref_no": task_data.get("ref_no"),
        "documentation_url": task_data.get("documentation_url"),
        "custom_icon": task_data.get("custom_icon"),
        "nfc_tag_id": task_data.get("nfc_tag_id"),
        "require_tag_scan": bool(task_data.get("require_tag_scan", False)),
        # #150: skip lock — False disables skipping on every surface.
        "allow_skip": task_data.get("allow_skip") is not False,
        # #173: False = this task sends no reminders.
        "notify_enabled": task_data.get("notify_enabled") is not False,
        # #185: per-task push-notification icon override (None = type default).
        "notify_icon": task_data.get("notify_icon"),
        # #252: the task's own notification texts (None = the standard ones).
        "notification_texts": task_data.get("notification_texts"),
        # v2.20 (#83): unit for `reading`-type tasks; values live in history.
        "reading_unit": task_data.get("reading_unit"),
        # #161 phase 2: reading slots [{id, name, unit}] ([] = single value).
        "readings": task_data.get("readings") or [],
        # Spare parts: consumption links ([{part_id, quantity}]) and, on an
        # auto-created "buy" reminder, the owning part marker ({part_id}).
        "consumes_parts": task_data.get("consumes_parts"),
        "part_ref": task_data.get("part_ref"),
        # Task phases (#139): defs + cycle + Store-merged cursor, plus the
        # resolved current phase so every surface can label "what's due now"
        # without re-deriving the clamp.
        "phases": task_data.get("phases"),
        "phase_sequence": task_data.get("phase_sequence"),
        "phase_cursor": task_data.get("phase_cursor", 0),
        "current_phase": current_phase_summary(task_data),
        "priority": task_data.get("priority") or DEFAULT_TASK_PRIORITY,
        # v2.10.0 archive: archived_at is the persisted timestamp (None = active);
        # `archived` is the convenience bool the frontend filters on; reason is
        # manual | auto | object. All read from the persisted (static) task dict.
        "archived": task_data.get("archived_at") is not None,
        "archived_at": task_data.get("archived_at"),
        "archived_reason": task_data.get("archived_reason"),
        # #193: this task's own pause (a paused OBJECT is on the object).
        "paused": task_data.get("paused_at") is not None,
        "paused_at": task_data.get("paused_at"),
        "paused_until": task_data.get("paused_until"),
        # D#321: the tasks whose completion ends the pause, each with the day its
        # test failed (None = ends by hand or date).
        "paused_for": task_data.get("paused_for"),
        # D#284: under the by-weekday rotation the due date's weekday decides.
        "responsible_user_id": current_assignee(task_data, ct.next_due) if rotates_by_weekday(task_data) else task_data.get("responsible_user_id"),
        "assignee_pool": task_data.get("assignee_pool", []),
        "required_completion_fields": task_data.get("required_completion_fields", []),
        "rotation_strategy": task_data.get("rotation_strategy"),
        "weekday_assignees": task_data.get("weekday_assignees"),
        # D#284: whose turn the coming dates are (empty without a rotation),
        # far enough for the calendar to show each person their own dates.
        "upcoming_turns": upcoming_turns(
            task_data,
            today=dt_util.now().date(),
            times_performed=ct.times_performed or 0,
            per_person=TURNS_PER_PERSON,
            # Only a rotation asks who is away (R10-7).
            away=away_user_ids(hass) if task_data.get("rotation_strategy") else (),
        ),
        "earliest_completion_days": task_data.get("earliest_completion_days"),
        "entity_slug": task_data.get("entity_slug"),
        # Auto-derived entity_ids for this task's sensor + binary_sensor.
        # Lookup via entity registry by unique_id so we get the actual
        # registered entity_id (which can differ from the unique_id when the
        # user has renamed it). None when registry lookup fails (rare).
        "sensor_entity_id": task_entity_id(hass, object_slug, task_id) if object_slug else None,
        "binary_sensor_entity_id": (
            task_entity_id(hass, object_slug, task_id, platform="binary_sensor", suffix="overdue") if object_slug else None
        ),
        "trigger_config": trigger_config,
        # Battery Fleet: marks the single aggregate task so the detail view
        # renders the battery section instead of the generic trigger card.
        "battery_fleet_task": task_data.get(BATTERY_FLEET_TASK_FLAG, False),
        "trigger_entity_info": trigger_entity_info,
        "trigger_entity_infos": trigger_entity_infos,
        "checklist": task_data.get("checklist", []),
        # #73: in-cycle ticks ({item text: bool}, store-merged) — lets the
        # detail view show progress without completing, and the complete
        # dialog prefill what was already done.
        "checklist_progress": task_data.get("checklist_progress", {}),
        "labels": task_data.get("labels", []),
        # D#183: external to-do lists the task is mirrored into while due.
        "mirror_todo_entities": task_data.get("mirror_todo_entities", []),
        # #231: False = a task without its own lists stays off the default lists.
        "mirror_todo_use_default": task_data.get("mirror_todo_use_default") is not False,
        # D#229: the entity whose change to a state completes the due task.
        "complete_when": task_data.get("complete_when"),
        # Payload diet (perf, 2026-08): the LIST response carries only the
        # most recent entries — at 150+ tasks the full histories dominated
        # the `objects` payload (407 KB measured at just 8 entries/task) and
        # every list consumer reads at most the last 20 (quick-dialog) or an
        # aggregate. The task-detail view fetches the FULL history lazily
        # via `task/history`; `history_count` tells it (and any badge)
        # what exists beyond the window.
        "history": (task_data.get("history") or [])[-_HISTORY_WINDOW:],
        "history_count": len(task_data.get("history") or []),
        # v1.3.0 — both fields are persisted by ws_create_task / ws_update_task
        # and consumed by helpers/action_listener.py on EVENT_TASK_COMPLETED, but
        # were missing from this response builder until issue #50. Without them
        # the task-dialog hydrate path (`task.on_complete_action`) sees undefined
        # on every reload, the user thinks "save didn't work", and the next save
        # of any other field wipes the persisted action because the dialog's
        # local state for the action fields is empty (writes back null).
        "on_complete_action": task_data.get("on_complete_action"),
        "quick_complete_defaults": task_data.get("quick_complete_defaults"),
        # D#321: the completion asks passed or failed; what follows a failed one.
        "ask_result": asks_result(task_data),
        "on_fail": task_data.get("on_fail"),
        # Per-occurrence postpone: the active override date (or null) so the
        # panel can badge "postponed to …" and offer to clear it.
        "due_override": task_data.get("due_override"),
        # Computed fields from coordinator
        "status": ct.status,
        "is_done": ct.is_done,
        "days_until_due": ct.days_until_due,
        "next_due": ct.next_due,
        # #189: titles of the calendar events behind next_due (calendar kind).
        "next_event_titles": list(ct.next_event_titles),
        # #266: the coming dates of a weekdays / nth-weekday / day-of-month /
        # calendar task, from the engine; the Calendar tab cannot step those,
        # nor an interval with a season, an end or the planned anchor.
        "upcoming_dates": upcoming_occurrences(
            task_data, today=dt_util.now().date(), times_performed=ct.times_performed or 0
        ),
        "trigger_active": ct.trigger_active,
        # #228: what the active trigger is about, from its detail attribute.
        "trigger_detail": detail,
        "trigger_detail_numbers": detail_numbers or None,
        "trigger_current_value": ct.trigger_current_value,
        "trigger_entity_state": ct.trigger_entity_state,
        # A template rule: why its template gives no verdict right now.
        "trigger_problem": ct.trigger_problem,
        "trigger_current_delta": ct.trigger_current_delta,
        "trigger_baseline_value": ct.trigger_baseline_value,
        "times_performed": ct.times_performed,
        "total_cost": ct.total_cost,
        # #200: per completion, credits left out (total_cost nets them).
        "average_cost": ct.average_cost,
        "average_duration": ct.average_duration,
        # Adaptive scheduling
        "adaptive_config": task_data.get("adaptive_config"),
        "suggested_interval": ct.suggested_interval,
        "interval_confidence": ct.interval_confidence,
        "interval_analysis": ct.interval_analysis,
        # Seasonal scheduling (top-level for easy frontend access)
        "seasonal_factor": ct.interval_analysis.get("seasonal_factor") if ct.interval_analysis else None,
        "seasonal_factors": ct.interval_analysis.get("seasonal_factors") if ct.interval_analysis else None,
        # Sensor-driven predictions (Phase 3)
        "degradation_rate": ct.degradation_rate,
        "degradation_trend": ct.degradation_trend,
        "degradation_r_squared": ct.degradation_r_squared,
        # How many prior service cycles the rate learned from (sawtooth
        # sensors — ET-4800 finding). 0 = current window only.
        "prediction_cycles": ct.prediction_cycles,
        "days_until_threshold": ct.days_until_threshold,
        "threshold_prediction_date": ct.threshold_prediction_date,
        "threshold_prediction_confidence": ct.threshold_prediction_confidence,
        "environmental_factor": ct.environmental_factor,
        "environmental_entity": ct.environmental_entity,
        "environmental_correlation": ct.environmental_correlation,
        "sensor_prediction_urgency": ct.sensor_prediction_urgency,
    }


_EMPTY_LIST: list[Any] = []
_EMPTY_DICT: dict[str, Any] = {}
# COMPACT_KEEPS_EMPTY (helpers/task_fields): keys whose empty container is
# a value, not an absence, and must reach the client as such.


def _strip_empty(d: dict[str, Any]) -> dict[str, Any]:
    """Drop keys whose value is None, [] or {} (compact mode, perf wave 2 #3).

    Measured on a 121-task instance: 52 % of the objects payload was keys
    carrying one of these three empties. Only clients that OPT IN via
    ``compact: true`` get stripped responses — they hydrate the handful of
    list/dict-typed keys back client-side (helpers/hydrate-objects.ts; the
    two lists are pinned against each other by test_ws_compact_mode).
    Scalars stay droppable without a table because absent and null read the
    same through JS ``== null`` / ``||`` access. False, 0 and "" are kept —
    they are meaningful values, not absences, and so is an empty container
    under :data:`COMPACT_KEEPS_EMPTY`.
    """
    return {k: v for k, v in d.items() if not (v is None or (v in (_EMPTY_LIST, _EMPTY_DICT) and k not in COMPACT_KEEPS_EMPTY))}


def _place_fields(hass: HomeAssistant, obj_data: Mapping[str, Any]) -> dict[str, Any]:
    """2026-10 places, for the object's payload: ``place`` (the zone, None =
    home), ``place_name``, ``place_missing`` (set but the zone is gone) and
    ``remind_on_site``."""
    place = object_place(obj_data)
    name = zone_name(hass, place)
    return {
        "place": place,
        "place_name": name,
        "place_missing": place is not None and name is None,
        "remind_on_site": bool(place) and obj_data.get("remind_on_site") is True,
    }


def _build_object_response(
    hass: HomeAssistant,
    entry: ConfigEntry,
    coordinator_data: CoordinatorData | None,
    *,
    compact: bool = False,
) -> dict[str, Any]:
    """Build a full object response dict (compact: empty keys stripped)."""
    obj_data = entry.data.get(CONF_OBJECT, {})
    tasks_data = _get_merged_tasks(entry)
    ct_tasks = coordinator_data[CONF_TASKS] if coordinator_data else {}
    object_slug = aggregate_object_slug(obj_data)

    tasks = [_build_task_summary(hass, tid, tdata, ct_tasks.get(tid), object_slug) for tid, tdata in tasks_data.items()]

    # (roadmap P2) attached-document count for the objects-table paperclip badge,
    # plus a per-task count so each task row can carry its own document badge.
    doc_store = hass.data.get(DOMAIN, {}).get(DOCUMENT_STORE_KEY)
    object_id = obj_data.get("id", "")
    object_docs = doc_store.for_object(object_id) if doc_store is not None and object_id else []
    document_count = len(object_docs)
    task_doc_counts: dict[str, int] = {}
    for _doc in object_docs:
        for _tid in _doc.get("task_ids") or []:
            task_doc_counts[_tid] = task_doc_counts.get(_tid, 0) + 1
    for _task in tasks:
        _task["document_count"] = task_doc_counts.get(_task["id"], 0)

    # Spare parts: full definition + merged stock + the derived helpers the
    # panel renders (is_low, resolved shopping URL). EVERY persisted field is
    # exposed (#50 field-completeness class).
    part_store = get_store(hass, entry.entry_id)
    search_template = get_global_options(hass).get(CONF_PART_SEARCH_URL_TEMPLATE)
    lang = normalize_language(hass)
    parts_payload = []
    for part in (entry.data.get(CONF_PARTS) or {}).values():
        stock = part_store.get_part_stock(part["id"]) if part_store else None
        # #208: used items of a reusable part waiting to be ready again.
        restoring = part_store.get_part_restoring(part["id"]) if part_store else 0
        batches = part_store.get_part_batches(part["id"]) if part_store else []
        parts_payload.append(
            {
                **part,
                "stock": stock,
                "restoring": restoring,
                # D#292: the dated part of the stock, the earliest first ...
                "batches": batches,
                # ... and the tasks that will find too little of it still good.
                "short_for": short_for_tasks(part["id"], stock, batches, tasks),
                "is_low": is_part_low(part, stock, restoring),
                # #261: ordered and not here yet: {quantity, expected, ordered_at, note}.
                "on_order": part_store.get_part_order(part["id"]) if part_store else None,
                "shopping_url": resolve_shopping_url(part, search_template, lang, hass.config.country),
                # #265: a part ordered by e-mail brings its lines of the order,
                # so the panel can put several parts into one e-mail.
                "order_lines": order_lines(part) if is_mailto_url(str(part.get("product_url") or "")) else None,
            }
        )

    resp: dict[str, Any] = {
        "entry_id": entry.entry_id,
        "object": {
            "id": obj_data.get("id", ""),
            "name": object_name(entry),
            "area_id": obj_data.get("area_id"),
            "manufacturer": obj_data.get("manufacturer"),
            "model": obj_data.get("model"),
            "serial_number": obj_data.get("serial_number"),
            "installation_date": obj_data.get("installation_date"),
            # (#67): warranty expiry — exposed for the asset table + detail view
            "warranty_expiry": obj_data.get("warranty_expiry"),
            "ha_device_id": obj_data.get("ha_device_id"),
            "parent_entry_id": obj_data.get("parent_entry_id"),
            # 2026-10 places: the zone (None = home), its name, whether the
            # zone is gone (the object then behaves as at home), and whether
            # its reminders wait for somebody on site.
            **_place_fields(hass, obj_data),
            # #273: the to-do lists the object's tasks go to ([] = none).
            "mirror_todo_entities": list(obj_data.get("mirror_todo_entities") or []),
            # v1.4.0 (#43): expose to the frontend so the manual link
            # renders in the object detail header AND, since v1.4.1, on
            # every task detail page belonging to this object.
            "documentation_url": obj_data.get("documentation_url"),
            # v1.4.10 (#46): free-form notes shown below the meta block.
            "notes": obj_data.get("notes"),
            # #170: the object's reference number ("8").
            "ref_no": obj_data.get("ref_no"),
            # v2.10.0 archive: object-level archived state. `archived` bool +
            # the raw timestamp so the panel can hide it by default and show
            # "archived on …" in the Archived section.
            "archived": obj_data.get("archived_at") is not None,
            "archived_at": obj_data.get("archived_at"),
            # v2.20 (N3) seasonal pause: `paused` bool + the optional
            # auto-resume date for the "Paused until …" badge.
            "paused": obj_data.get("paused_at") is not None,
            "paused_at": obj_data.get("paused_at"),
            "paused_until": obj_data.get("paused_until"),
            # 2.94: the template the object was made from (None = unknown).
            "template_id": obj_data.get("template_id"),
            # v2.20 (N1) replace-flow lineage, both directions.
            "predecessor_entry_id": obj_data.get("predecessor_entry_id"),
            "replaced_by_entry_id": obj_data.get("replaced_by_entry_id"),
            # Battery-fleet markers (field-completeness audit, #50 class):
            # the fleet flag existed only task-level in the response while
            # the OBJECT flag drives find_fleet_entry — consumers (and our
            # own visual harness) had to detect the fleet via a task.
            "battery_fleet": obj_data.get(BATTERY_FLEET_OBJECT_FLAG, False),
            "battery_fleet_excluded": obj_data.get(BATTERY_FLEET_EXCLUDED, []),
            # (roadmap P2) count of attached documents (files + web-links) for
            # the objects-table paperclip badge; computed, not persisted.
            "document_count": document_count,
            # An UPLOADED manual (category tag "manual") is the same affordance
            # as documentation_url — expose them so the "manual" column and the
            # object header can fall back instead of rendering "—" next to an
            # object that plainly has its manual attached.
            "manual_docs": [
                {
                    "id": d.get("id"),
                    "title": d.get("title") or d.get("filename") or "",
                    "kind": d.get("kind"),
                    "url": d.get("url"),
                }
                for d in object_docs
                if "manual" in (d.get("tags") or [])
            ],
        },
        "tasks": tasks,
        "parts": parts_payload,
    }
    if compact:
        resp["object"] = _strip_empty(resp["object"])
        resp["tasks"] = [_strip_empty(t) for t in tasks]
        resp = _strip_empty(resp)
    return resp


def _get_global_entry(hass: HomeAssistant) -> ConfigEntry | None:
    """Get the global config entry (thin re-export of the shared helper)."""
    return get_global_entry(hass)


def _load_global_options(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> tuple[ConfigEntry, dict[str, Any]] | None:
    """Resolve the global entry and a mutable copy of its options, or send the
    standard not-found error and return None.

    The load → ``dict(options or data)`` → mutate → write-back triad was
    copied across groups/vacation/dashboard/saved-views handlers, each with a
    slightly different error message for the identical condition.
    """
    global_entry = _get_global_entry(hass)
    if global_entry is None:
        connection.send_error(msg["id"], "not_found", "Global config entry not found")
        return None
    return global_entry, dict(global_entry.options or global_entry.data)


def _save_global_options(hass: HomeAssistant, entry: ConfigEntry, options: dict[str, Any]) -> None:
    """Write back a mutated global-options dict."""
    hass.config_entries.async_update_entry(entry, options=options)


def _load_object_entry(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    *,
    not_found_message: str = "Object not found",
) -> ConfigEntry | None:
    """Resolve ``msg["entry_id"]`` to an OBJECT entry (not the global one).

    Sends a ``not_found`` WS error and returns None when the entry is
    missing, belongs to another domain, or is the global entry. Callers
    must early-return on None — same shape as the manual guard pattern
    that was duplicated across 12 WS handlers before this helper.

    The helper centralises the three-part guard introduced ad-hoc in
    every CRUD handler (entry None / wrong domain / global) so future
    additions can't forget any of the three checks.
    """
    entry = hass.config_entries.async_get_entry(msg["entry_id"])
    if not is_object_entry(entry):
        connection.send_error(msg["id"], "not_found", not_found_message)
        return None
    return entry


def _load_object_task(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    *,
    merged: bool = False,
    need_store: bool = False,
    need_coordinator: bool = False,
) -> tuple[ConfigEntry, Any, dict[str, Any]] | None:
    """Resolve ``msg["entry_id"]`` + ``msg["task_id"]`` to ``(entry, runtime_data,
    task_data)``, or send the standard error and return None.

    THE prologue of every per-task command — it was copied inline 17 times
    (and the copies had drifted: snooze omitted the coordinator check, the
    history delete never checked the task existed, apply_suggestion reported
    a missing OBJECT as "Coordinator not found").

    * entry missing / foreign / global -> ``not_found`` (via _load_object_entry)
    * ``need_coordinator`` and none -> ``not_found`` (the code the action
      handlers always sent for it)
    * ``need_store`` and none -> ``not_loaded``
    * task missing -> ``not_found``

    ``merged=True`` looks the task up in the Store-merged view (dynamic fields
    overlaid); the default is the raw ``entry.data`` config dict. The runtime
    data is None only when neither ``need_*`` flag is set and the entry is not
    loaded — callers that set a flag may use ``rd.coordinator`` / ``rd.store``
    without re-checking.
    """
    entry = _load_object_entry(hass, connection, msg)
    if entry is None:
        return None
    rd = get_runtime_data(hass, entry.entry_id)
    if need_coordinator and (rd is None or rd.coordinator is None):
        connection.send_error(msg["id"], "not_found", "Coordinator not found")
        return None
    if need_store and (rd is None or rd.store is None):
        connection.send_error(msg["id"], "not_loaded", "Object not loaded")
        return None
    tasks = _get_merged_tasks(entry) if merged else entry.data.get(CONF_TASKS, {})
    task_data = tasks.get(msg["task_id"])
    if task_data is None:
        connection.send_error(msg["id"], "not_found", "Task not found")
        return None
    return entry, rd, task_data


def _parse_iso_date(
    connection: websocket_api.ActiveConnection,
    msg_id: Any,
    value: Any,
    *,
    field: str,
    code: str = "invalid_date",
    not_future: bool = False,
) -> date | None:
    """``YYYY-MM-DD`` -> ``date``, or send ``code`` and return None.

    Ten handlers wrapped ``date.fromisoformat`` in their own try/except with
    ten spellings of the same message; the error CODE is the caller's (the
    task create/update pair answers ``invalid_format``, the rest
    ``invalid_date`` — the frontend keys on it).

    ``not_future``: a date after today is refused with ``invalid_date``. A
    reset / last-performed date is a day something WAS done — one in the
    year 9999 overflowed the schedule math inside every refresh and kept the
    object in setup-retry across restarts (bug audit 2026-09-27).
    """
    try:
        return parse_day(value, field=field, code=code, not_future=not_future)
    except DomainError as err:
        send_domain_error(connection, msg_id, err)
        return None


def _parse_pause_until(connection: websocket_api.ActiveConnection, msg_id: Any, value: Any) -> tuple[bool, str | None]:
    """A pause's optional end day: ``(True, "YYYY-MM-DD")``, ``(True, None)``
    for none, ``(False, None)`` once a bad or past day was refused. The
    object pause and the task pause each spelled this out and stored the day
    as typed (DRY audit 2026-10-12)."""
    try:
        return True, pause_until(value)
    except DomainError as err:
        send_domain_error(connection, msg_id, err)
        return False, None


# ---------------------------------------------------------------------------
# Re-exports for backward compatibility (used by tests)
# ---------------------------------------------------------------------------

from .tasks import (  # noqa: F401
    _validate_compound_trigger,
    _validate_trigger_config,
)

# ---------------------------------------------------------------------------
# Registration
# ---------------------------------------------------------------------------


@callback
def async_register_commands(hass: HomeAssistant) -> None:
    """Register all WebSocket commands."""
    from .analysis import (
        ws_analyze_interval,
        ws_apply_suggestion,
        ws_seasonal_overrides,
        ws_set_adaptive,
        ws_set_environmental_entity,
    )
    from .battery_fleet import (
        ws_battery_fleet_history,
        ws_battery_fleet_mark_replaced,
        ws_battery_fleet_overview,
        ws_battery_fleet_record_replacement,
        ws_battery_fleet_set_ask_cells,
        ws_battery_fleet_set_due_without_sensor,
        ws_battery_fleet_set_excluded,
        ws_battery_fleet_set_included,
        ws_battery_fleet_set_track_self_charging,
        ws_battery_fleet_setup,
        ws_battery_fleet_status,
    )
    from .dashboard import (
        ws_get_budget_status,
        ws_get_settings,
        ws_get_statistics,
        ws_notify_user_targets,
        ws_schedule_preview,
        ws_subscribe,
        ws_test_notification,
        ws_update_global_settings,
    )
    from .documents import (
        ws_documents_add_link,
        ws_documents_delete,
        ws_documents_discard_upload,
        ws_documents_list,
        ws_documents_search,
        ws_documents_storage,
        ws_documents_update,
        ws_search,
    )
    from .groups import (
        ws_create_group,
        ws_delete_group,
        ws_get_groups,
        ws_update_group,
    )
    from .integration_setups import (
        ws_adopt_integration_setups,
        ws_discover_integration_setups,
        ws_preview_integration_setup,
        ws_reset_offers,
        ws_wire_resets,
    )
    from .io import (
        ws_batch_generate_qr,
        ws_export_csv,
        ws_export_data,
        ws_export_history_csv,
        ws_export_objects_csv,
        ws_export_settings,
        ws_generate_qr,
        ws_get_templates,
        ws_import_csv,
        ws_import_json,
        ws_version,
    )
    from .objects import (
        ws_archive_object,
        ws_create_from_template,
        ws_create_object,
        ws_delete_object,
        ws_delete_object_preview,
        ws_duplicate_object,
        ws_entity_attributes,
        ws_get_object,
        ws_get_objects,
        ws_pause_object,
        ws_replace_object,
        ws_resume_object,
        ws_unarchive_object,
        ws_update_object,
    )
    from .parts import (
        ws_create_part,
        ws_delete_part,
        ws_move_part,
        ws_part_dispose,
        ws_part_order,
        ws_part_order_cancel,
        ws_part_purchase,
        ws_part_ready_again,
        ws_part_use,
        ws_parts_overview,
        ws_restock_part,
        ws_update_part,
    )
    from .print_pages import ws_stash_print_page
    from .problem_sensors import (
        ws_adopt_problem_sensors,
        ws_discover_problem_sensors,
        ws_preview_problem_sensors,
    )
    from .reference_numbers import ws_compact_reference_numbers
    from .saved_views import (
        ws_delete_saved_view,
        ws_list_saved_views,
        ws_save_saved_view,
    )
    from .tags import ws_list_tags
    from .tasks import (
        ws_archive_task,
        ws_checklist_progress,
        ws_complete_task,
        ws_create_task,
        ws_delete_history_entry,
        ws_delete_task,
        ws_duplicate_task,
        ws_list_tasks,
        ws_move_task,
        ws_pause_task,
        ws_postpone_task,
        ws_quick_complete_task,
        ws_reset_task,
        ws_resume_task,
        ws_set_task_phase,
        ws_skip_task,
        ws_snooze_task,
        ws_task_history,
        ws_task_trace,
        ws_unarchive_task,
        ws_undo_completion,
        ws_update_history_entry,
        ws_update_task,
    )
    from .tasks_bulk import ws_update_many_tasks
    from .template_updates import ws_apply_template_updates, ws_template_updates
    from .users import ws_assign_user, ws_list_users, ws_tasks_by_user
    from .vacation import (
        ws_vacation_end_now,
        ws_vacation_preview,
        ws_vacation_state,
        ws_vacation_update,
    )

    websocket_api.async_register_command(hass, ws_get_objects)
    websocket_api.async_register_command(hass, ws_get_object)
    websocket_api.async_register_command(hass, ws_get_statistics)
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_create_object)
    websocket_api.async_register_command(hass, ws_update_object)
    websocket_api.async_register_command(hass, ws_delete_object)
    websocket_api.async_register_command(hass, ws_delete_object_preview)
    websocket_api.async_register_command(hass, ws_duplicate_object)
    websocket_api.async_register_command(hass, ws_create_from_template)
    websocket_api.async_register_command(hass, ws_archive_object)
    websocket_api.async_register_command(hass, ws_unarchive_object)
    websocket_api.async_register_command(hass, ws_pause_object)
    websocket_api.async_register_command(hass, ws_resume_object)
    websocket_api.async_register_command(hass, ws_replace_object)
    websocket_api.async_register_command(hass, ws_create_task)
    websocket_api.async_register_command(hass, ws_update_task)
    websocket_api.async_register_command(hass, ws_delete_task)
    websocket_api.async_register_command(hass, ws_duplicate_task)
    websocket_api.async_register_command(hass, ws_move_task)
    websocket_api.async_register_command(hass, ws_archive_task)
    websocket_api.async_register_command(hass, ws_unarchive_task)
    websocket_api.async_register_command(hass, ws_pause_task)
    websocket_api.async_register_command(hass, ws_resume_task)
    websocket_api.async_register_command(hass, ws_update_many_tasks)
    websocket_api.async_register_command(hass, ws_list_tasks)
    websocket_api.async_register_command(hass, ws_task_history)
    websocket_api.async_register_command(hass, ws_task_trace)
    websocket_api.async_register_command(hass, ws_complete_task)
    websocket_api.async_register_command(hass, ws_quick_complete_task)
    websocket_api.async_register_command(hass, ws_undo_completion)
    websocket_api.async_register_command(hass, ws_checklist_progress)
    websocket_api.async_register_command(hass, ws_skip_task)
    websocket_api.async_register_command(hass, ws_reset_task)
    websocket_api.async_register_command(hass, ws_set_task_phase)
    websocket_api.async_register_command(hass, ws_snooze_task)
    websocket_api.async_register_command(hass, ws_postpone_task)
    websocket_api.async_register_command(hass, ws_create_part)
    websocket_api.async_register_command(hass, ws_update_part)
    websocket_api.async_register_command(hass, ws_delete_part)
    websocket_api.async_register_command(hass, ws_move_part)
    websocket_api.async_register_command(hass, ws_parts_overview)
    websocket_api.async_register_command(hass, ws_restock_part)
    websocket_api.async_register_command(hass, ws_part_use)
    websocket_api.async_register_command(hass, ws_part_order)
    websocket_api.async_register_command(hass, ws_part_order_cancel)
    websocket_api.async_register_command(hass, ws_part_purchase)
    websocket_api.async_register_command(hass, ws_part_ready_again)
    websocket_api.async_register_command(hass, ws_part_dispose)
    websocket_api.async_register_command(hass, ws_update_history_entry)
    websocket_api.async_register_command(hass, ws_delete_history_entry)
    websocket_api.async_register_command(hass, ws_get_templates)
    websocket_api.async_register_command(hass, ws_version)
    websocket_api.async_register_command(hass, ws_export_data)
    websocket_api.async_register_command(hass, ws_export_settings)
    websocket_api.async_register_command(hass, ws_get_budget_status)
    websocket_api.async_register_command(hass, ws_schedule_preview)
    websocket_api.async_register_command(hass, ws_export_csv)
    websocket_api.async_register_command(hass, ws_export_history_csv)
    websocket_api.async_register_command(hass, ws_export_objects_csv)
    websocket_api.async_register_command(hass, ws_import_csv)
    websocket_api.async_register_command(hass, ws_import_json)
    websocket_api.async_register_command(hass, ws_discover_problem_sensors)
    websocket_api.async_register_command(hass, ws_preview_problem_sensors)
    websocket_api.async_register_command(hass, ws_adopt_problem_sensors)
    websocket_api.async_register_command(hass, ws_battery_fleet_overview)
    websocket_api.async_register_command(hass, ws_battery_fleet_history)
    websocket_api.async_register_command(hass, ws_battery_fleet_status)
    websocket_api.async_register_command(hass, ws_battery_fleet_setup)
    websocket_api.async_register_command(hass, ws_battery_fleet_mark_replaced)
    websocket_api.async_register_command(hass, ws_battery_fleet_record_replacement)
    websocket_api.async_register_command(hass, ws_battery_fleet_set_excluded)
    websocket_api.async_register_command(hass, ws_battery_fleet_set_included)
    websocket_api.async_register_command(hass, ws_battery_fleet_set_track_self_charging)
    websocket_api.async_register_command(hass, ws_battery_fleet_set_due_without_sensor)
    websocket_api.async_register_command(hass, ws_battery_fleet_set_ask_cells)
    websocket_api.async_register_command(hass, ws_discover_integration_setups)
    websocket_api.async_register_command(hass, ws_preview_integration_setup)
    websocket_api.async_register_command(hass, ws_reset_offers)
    websocket_api.async_register_command(hass, ws_wire_resets)
    websocket_api.async_register_command(hass, ws_adopt_integration_setups)
    websocket_api.async_register_command(hass, ws_list_saved_views)
    websocket_api.async_register_command(hass, ws_save_saved_view)
    websocket_api.async_register_command(hass, ws_delete_saved_view)
    websocket_api.async_register_command(hass, ws_get_groups)
    websocket_api.async_register_command(hass, ws_create_group)
    websocket_api.async_register_command(hass, ws_update_group)
    websocket_api.async_register_command(hass, ws_delete_group)
    websocket_api.async_register_command(hass, ws_analyze_interval)
    websocket_api.async_register_command(hass, ws_apply_suggestion)
    websocket_api.async_register_command(hass, ws_seasonal_overrides)
    websocket_api.async_register_command(hass, ws_set_adaptive)
    websocket_api.async_register_command(hass, ws_set_environmental_entity)
    websocket_api.async_register_command(hass, ws_generate_qr)
    websocket_api.async_register_command(hass, ws_batch_generate_qr)
    websocket_api.async_register_command(hass, ws_get_settings)
    websocket_api.async_register_command(hass, ws_update_global_settings)
    websocket_api.async_register_command(hass, ws_test_notification)
    websocket_api.async_register_command(hass, ws_notify_user_targets)
    websocket_api.async_register_command(hass, ws_list_users)
    websocket_api.async_register_command(hass, ws_assign_user)
    websocket_api.async_register_command(hass, ws_tasks_by_user)
    websocket_api.async_register_command(hass, ws_entity_attributes)
    websocket_api.async_register_command(hass, ws_list_tags)
    websocket_api.async_register_command(hass, ws_stash_print_page)
    websocket_api.async_register_command(hass, ws_vacation_state)
    websocket_api.async_register_command(hass, ws_vacation_update)
    websocket_api.async_register_command(hass, ws_vacation_preview)
    websocket_api.async_register_command(hass, ws_vacation_end_now)
    websocket_api.async_register_command(hass, ws_documents_list)
    websocket_api.async_register_command(hass, ws_documents_storage)
    websocket_api.async_register_command(hass, ws_documents_add_link)
    websocket_api.async_register_command(hass, ws_documents_update)
    websocket_api.async_register_command(hass, ws_documents_delete)
    # Bug audit 2026-09-27 (R SEC-3): read tier — a non-writer removes the
    # completion photo they uploaded that never became part of a record.
    websocket_api.async_register_command(hass, ws_documents_discard_upload)
    websocket_api.async_register_command(hass, ws_documents_search)
    websocket_api.async_register_command(hass, ws_search)
    websocket_api.async_register_command(hass, ws_compact_reference_numbers)
    # 2.118 (D#85): what an object's template has learned since.
    websocket_api.async_register_command(hass, ws_template_updates)
    websocket_api.async_register_command(hass, ws_apply_template_updates)
