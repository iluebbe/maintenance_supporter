"""CSV import/export for maintenance objects and tasks."""

from __future__ import annotations

import csv
import io
import json
import logging
import re
from collections.abc import Mapping
from datetime import date, datetime
from typing import Any
from uuid import uuid4

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from ..const import (
    ARCHIVE_REASON_MANUAL,
    ARCHIVE_REASON_OBJECT,
    CONF_OBJECT,
    CONF_OBJECT_PLACE,
    CONF_OBJECT_REMIND_ON_SITE,
    DEFAULT_TASK_PRIORITY,
    DEFAULT_WARNING_DAYS,
)
from ..export import object_entries
from ..models.task_result import TaskResult
from .aggregate import merged_tasks, task_results_of
from .dates import INTERVAL_UNITS, import_day, local_date_from_iso, normalize_hhmm, parse_iso_date, stamp_instant
from .global_options import get_default_warning_days
from .numbers import is_number
from .pause import pause_end_day, write_anchor
from .reading_slots import parse_reading_slots_text, reading_slots_text
from .sanitize import normalize_people
from .schedule import Schedule, read_legacy_fields
from .task_fields import import_due_date, import_interval_days, import_warning_days

_LOGGER = logging.getLogger(__name__)

# CSV column order
_COLUMNS = [
    # Bug audit 2026-09-27: the source object's entry id keys the rows of ONE
    # object — grouping by name merged a replaced pair (same name) into one
    # object, the archived predecessor's tasks coming back active. With the
    # archive marker and the predecessor it also carries the replace lineage
    # (remapped to the new ids on import). Old CSVs without these columns
    # still group by name.
    "object_entry_id",
    "object_archived_at",
    "object_predecessor_entry_id",
    # #225: the object it sits inside, by its source entry id (remapped like
    # the predecessor); a CSV round trip set every object on its own (DRY
    # audit 2026-10-30, BI6-A7).
    "object_parent_entry_id",
    "object_name",
    "object_manufacturer",
    "object_model",
    "object_serial_number",
    "object_area_id",
    "object_installation_date",
    "object_warranty_expiry",
    # The 2026-08 round-trip audit: the IMPORT read these two from day one,
    # but the export never wrote the columns — a CSV migration silently
    # dropped object notes + documentation URL.
    "object_documentation_url",
    "object_notes",
    # The object's place (a zone) and the on-site reminder: a CSV round trip
    # dropped both (DRY audit 2026-10-12, BI5-A11).
    "object_place",
    "object_remind_on_site",
    "task_name",
    "task_type",
    "enabled",
    # A task's own archive / pause: a round trip brought retired and paused
    # tasks back live (bug audit 2026-10-16, F7).
    "task_archived_at",
    "task_paused_at",
    "task_paused_until",
    "schedule_type",
    "interval_days",
    "interval_unit",
    "due_date",
    "interval_anchor",
    # Bug audit 2026-09-27: the nested recurrence as JSON — the flat columns
    # above cannot express a calendar kind (a day-of-month task came back as
    # "manual", never due), a seasonal window or a series end. The flat
    # cells stay (and win for an interval edited in a spreadsheet).
    "schedule",
    "schedule_time",
    "reading_unit",
    # #161 phase 2: reading slots, one "Name | Unit" per line (ids are
    # regenerated on import — a CSV round-trip creates new tasks anyway).
    "readings",
    "warning_days",
    "last_performed",
    "notes",
    "documentation_url",
    "custom_icon",
    "nfc_tag_id",
    "responsible_user_id",
    # #232: *Shared with* (user ids, one per line) and its rotation: a CSV
    # round trip turned a task shared with two people into a household one.
    "assignee_pool",
    "rotation_strategy",
    # D#284: the person per weekday of a rotation by weekday (user ids, one
    # line per day from Monday, an empty line for a day nobody has). Without
    # the column the rotation came back with seven empty days (bug review
    # 2026-12-05, R10-5).
    "weekday_assignees",
    # #134 audit: priority routes notifications/filters and labels drive views
    # — a CSV migration losing them silently was the object_notes class again.
    "priority",
    "labels",
    "trigger_type",
    "status",
    "times_performed",
    "total_cost",
    # Checklist exported as a single cell with steps separated by literal "\n".
    # The csv module handles the embedded newlines via RFC 4180 field quoting.
    "checklist",
]


def _csv_safe(val: str | None) -> str:
    """Prefix cells that start with formula-triggering characters to mitigate
    CSV injection. A field stored as null is an empty cell."""
    if not val:
        return ""
    # A line break in front does not keep a spreadsheet from reading the
    # formula behind it (review 2026-12-06, L5).
    if val.lstrip("\r\n")[:1] in ("=", "+", "-", "@"):
        return "\t" + val
    return val


def _weekday_cell(days: object) -> str:
    """A rotation's person per weekday as one cell: seven lines from Monday,
    an empty line for a day nobody has; empty when no day names anyone."""
    if not isinstance(days, list) or not any(isinstance(uid, str) and uid for uid in days):
        return ""
    return "\n".join(_csv_safe(uid) if isinstance(uid, str) else "" for uid in days)


def export_objects_csv(hass: HomeAssistant, entry_ids: set[str] | None = None) -> str:
    """Export maintenance objects and tasks as CSV (all, or a selection).

    Each row represents one task, with the parent object info repeated.
    """
    entries = object_entries(hass, entry_ids)

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=_COLUMNS, extrasaction="ignore")
    writer.writeheader()

    for entry in entries:
        obj_data = entry.data.get(CONF_OBJECT, {})
        # Merge static + Store dynamic data
        tasks_data = merged_tasks(entry)

        ct_tasks = task_results_of(entry)

        object_row = {
            "object_entry_id": entry.entry_id,
            "object_archived_at": _csv_safe(str(obj_data.get("archived_at") or "")),
            "object_predecessor_entry_id": _csv_safe(str(obj_data.get("predecessor_entry_id") or "")),
            "object_parent_entry_id": _csv_safe(str(obj_data.get("parent_entry_id") or "")),
            "object_name": _csv_safe(obj_data.get("name", "")),
            "object_manufacturer": _csv_safe(obj_data.get("manufacturer", "")),
            "object_model": _csv_safe(obj_data.get("model", "")),
            "object_serial_number": _csv_safe(obj_data.get("serial_number", "")),
            "object_area_id": _csv_safe(obj_data.get("area_id", "")),
            "object_installation_date": _csv_safe(obj_data.get("installation_date", "")),
            "object_warranty_expiry": _csv_safe(obj_data.get("warranty_expiry", "")),
            "object_documentation_url": _csv_safe(obj_data.get("documentation_url") or ""),
            "object_notes": _csv_safe(obj_data.get("notes") or ""),
            "object_place": _csv_safe(str(obj_data.get(CONF_OBJECT_PLACE) or "")),
            "object_remind_on_site": "true" if obj_data.get(CONF_OBJECT_REMIND_ON_SITE) is True else "",
        }
        # An object without tasks still gets its row: it was left out, and
        # the import never created it (bug audit 2026-10-16, F7).
        if not tasks_data:
            writer.writerow(object_row)

        for tid, tdata in tasks_data.items():
            ct = ct_tasks.get(tid) or TaskResult(task={})
            sched = read_legacy_fields(tdata)
            writer.writerow(
                {
                    **object_row,
                    "task_name": _csv_safe(tdata.get("name", "")),
                    # Free text over the WS API ("=HYPERLINK(…)" was exported
                    # raw — bug audit 2026-09-26); the dates were only
                    # length-checked on the service path until then too.
                    "task_type": _csv_safe(str(tdata.get("type") or "custom")),
                    "enabled": tdata.get("enabled", True),
                    # Only the task's OWN archive: one archived with its object
                    # comes back through the object's column.
                    "task_archived_at": _csv_safe(str(tdata.get("archived_at") or "")) if tdata.get("archived_reason") != ARCHIVE_REASON_OBJECT else "",
                    "task_paused_at": _csv_safe(str(tdata.get("paused_at") or "")),
                    "task_paused_until": _csv_safe(str(tdata.get("paused_until") or "")),
                    "schedule_type": sched["schedule_type"],
                    "interval_days": sched["interval_days"] if sched["interval_days"] is not None else "",
                    "interval_unit": sched["interval_unit"],
                    "due_date": _csv_safe(str(sched["due_date"] or "")),
                    "interval_anchor": sched["interval_anchor"],
                    "schedule": json.dumps(Schedule.parse(tdata).to_dict(), separators=(",", ":")),
                    "schedule_time": tdata.get("schedule_time", ""),
                    "reading_unit": _csv_safe(tdata.get("reading_unit", "")),
                    "readings": "\n".join(_csv_safe(line) for line in reading_slots_text(tdata.get("readings")).splitlines()),
                    "warning_days": tdata.get("warning_days", DEFAULT_WARNING_DAYS),
                    "last_performed": _csv_safe(str(tdata.get("last_performed") or "")),
                    "notes": _csv_safe(tdata.get("notes", "")),
                    "documentation_url": _csv_safe(tdata.get("documentation_url", "")),
                    "custom_icon": _csv_safe(tdata.get("custom_icon", "")),
                    "nfc_tag_id": _csv_safe(tdata.get("nfc_tag_id", "")),
                    "responsible_user_id": _csv_safe(tdata.get("responsible_user_id", "")),
                    "assignee_pool": "\n".join(_csv_safe(uid) for uid in (tdata.get("assignee_pool") or []) if uid),
                    "rotation_strategy": tdata.get("rotation_strategy") or "",
                    "weekday_assignees": _weekday_cell(tdata.get("weekday_assignees")),
                    "priority": tdata.get("priority") or DEFAULT_TASK_PRIORITY,
                    # Labels ride one cell, "\n"-separated like the checklist.
                    "labels": "\n".join(_csv_safe(lb) for lb in (tdata.get("labels") or []) if lb),
                    "trigger_type": (tdata.get("trigger_config") or {}).get("type", ""),
                    "status": ct.status,
                    "times_performed": ct.times_performed,
                    "total_cost": ct.total_cost,
                    # Each item is _csv_safe()-prefixed individually so a step
                    # starting with "=" can't trigger a formula in Excel after
                    # the cell is unpacked.
                    "checklist": "\n".join(_csv_safe(item) for item in (tdata.get("checklist") or []) if item),
                }
            )

    return output.getvalue()


# (#67) Per-object CSV columns — one row per maintenance object (asset record).
_OBJECT_RECORD_COLUMNS = [
    "object_name",
    # #225: the object it sits inside, by name.
    "object_parent",
    "object_manufacturer",
    "object_model",
    "object_serial_number",
    "object_area_id",
    "object_installation_date",
    "object_warranty_expiry",
    "object_documentation_url",
    "object_notes",
    "object_place",
    "object_remind_on_site",
    "task_count",
]


def export_object_records_csv(hass: HomeAssistant, entry_ids: set[str] | None = None) -> str:
    """Export one row per maintenance object (the objects-table download, #67).

    Unlike ``export_objects_csv`` (one row per task, object fields repeated),
    this emits exactly one row per object — including objects that have no
    tasks, which the per-task export skips entirely — and carries the full
    asset field set used by the objects table. ``entry_ids`` narrows to a
    selection (None = all).
    """
    entries = object_entries(hass, entry_ids)

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=_OBJECT_RECORD_COLUMNS, extrasaction="ignore")
    writer.writeheader()

    for entry in entries:
        obj_data = entry.data.get(CONF_OBJECT, {})
        tasks_data = merged_tasks(entry)
        parent_id = obj_data.get("parent_entry_id")
        parent = hass.config_entries.async_get_entry(parent_id) if parent_id else None
        writer.writerow(
            {
                "object_name": _csv_safe(obj_data.get("name", "")),
                "object_parent": _csv_safe((parent.data.get(CONF_OBJECT) or {}).get("name") or "") if parent is not None else "",
                "object_manufacturer": _csv_safe(obj_data.get("manufacturer") or ""),
                "object_model": _csv_safe(obj_data.get("model") or ""),
                "object_serial_number": _csv_safe(obj_data.get("serial_number") or ""),
                "object_area_id": _csv_safe(obj_data.get("area_id") or ""),
                "object_installation_date": _csv_safe(obj_data.get("installation_date") or ""),
                "object_warranty_expiry": _csv_safe(obj_data.get("warranty_expiry") or ""),
                "object_documentation_url": _csv_safe(obj_data.get("documentation_url") or ""),
                "object_notes": _csv_safe(obj_data.get("notes") or ""),
                "object_place": _csv_safe(str(obj_data.get(CONF_OBJECT_PLACE) or "")),
                "object_remind_on_site": "true" if obj_data.get(CONF_OBJECT_REMIND_ON_SITE) is True else "",
                "task_count": len(tasks_data),
            }
        )

    return output.getvalue()


# D#253: one row per history entry, for a spreadsheet. The JSON/YAML export
# nests history per task; costs and activity over time needed parsing first.
_HISTORY_COLUMNS = [
    "object",
    "task",
    "timestamp",
    "type",
    "ref_no",
    "completed_by",
    "cost",
    "parts_cost",
    "duration",
    "reading",
    "feedback",
    "result",
    "notes",
]


def _csv_number(value: Any) -> str:
    """A number as a spreadsheet reads it: no trailing ``.0``, empty for none."""
    if not is_number(value):
        return ""
    return str(int(value)) if float(value).is_integer() else str(value)


def _history_reading(entry: Mapping[str, Any]) -> str:
    """The reading(s) of a completion as one cell: the single value, or each
    named slot as ``name: value unit`` joined by ``; ``."""
    slots = entry.get("reading_values")
    if isinstance(slots, list) and slots:
        parts: list[str] = []
        for slot in slots:
            if not isinstance(slot, Mapping):
                continue
            text = f"{slot.get('name') or slot.get('id') or ''}: {_csv_number(slot.get('value'))}"
            unit = slot.get("unit")
            parts.append(f"{text} {unit}" if unit else text)
        return "; ".join(parts)
    return _csv_number(entry.get("reading_value"))


def _history_stamp(stamp: str) -> str:
    """A history stamp as local ``YYYY-MM-DD HH:MM``; one that cannot be
    read as it is stored. Converted, it was the year 1, which west of UTC
    is before the calendar begins and took the whole export down."""
    instant = stamp_instant(stamp)
    if instant.year <= 1:
        return _csv_safe(stamp)
    return dt_util.as_local(instant).strftime("%Y-%m-%d %H:%M")


def history_user_ids(hass: HomeAssistant, entry_ids: set[str] | None = None) -> set[str]:
    """Every user a history entry of the selection names as ``completed_by``."""
    found: set[str] = set()
    for entry in object_entries(hass, entry_ids):
        for task in merged_tasks(entry).values():
            for row in task.get("history") or []:
                who = row.get("completed_by") if isinstance(row, Mapping) else None
                if isinstance(who, str) and who:
                    found.add(who)
    return found


def export_history_csv(
    hass: HomeAssistant,
    entry_ids: set[str] | None = None,
    *,
    date_from: date | None = None,
    date_to: date | None = None,
    user_names: Mapping[str, str] | None = None,
) -> str:
    """Export one row per history entry (D#253), all objects or a selection.

    ``date_from`` / ``date_to`` (both inclusive, local days) narrow the rows.
    The timestamp is local time as ``YYYY-MM-DD HH:MM``. ``user_names`` maps a
    user id to how the household calls that person; an unknown id stays as is.
    Rows are ordered by object, task, then time.
    """
    names = user_names or {}
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=_HISTORY_COLUMNS, extrasaction="ignore")
    writer.writeheader()

    for entry in object_entries(hass, entry_ids):
        obj_name = (entry.data.get(CONF_OBJECT) or {}).get("name", "")
        for task in merged_tasks(entry).values():
            rows = [row for row in (task.get("history") or []) if isinstance(row, Mapping) and row.get("timestamp")]
            for row in sorted(rows, key=lambda r: stamp_instant(r["timestamp"])):
                stamp = str(row["timestamp"])
                day = parse_iso_date(local_date_from_iso(stamp) or stamp[:10])
                if day is not None and ((date_from and day < date_from) or (date_to and day > date_to)):
                    continue
                who = row.get("completed_by")
                writer.writerow(
                    {
                        "object": _csv_safe(obj_name),
                        "task": _csv_safe(task.get("name", "")),
                        "timestamp": _history_stamp(stamp),
                        "type": _csv_safe(str(row.get("type") or "")),
                        "ref_no": _csv_number(row.get("ref_no")),
                        "completed_by": _csv_safe(names.get(who, who) if isinstance(who, str) else ""),
                        "cost": _csv_number(row.get("cost")),
                        "parts_cost": _csv_number(row.get("parts_cost")),
                        "duration": _csv_number(row.get("duration")),
                        # A bare reading is a number: through the formula
                        # guard, -5 became the text "\t-5" that a sheet
                        # leaves out of sums (audit 2026-11-14, I9-6). The
                        # named slots start with a name and keep it.
                        "reading": _csv_safe(_history_reading(row)) if row.get("reading_values") else _history_reading(row),
                        "feedback": _csv_safe(str(row.get("feedback") or "")),
                        # D#321: passed / failed, where the task asked.
                        "result": _csv_safe(str(row.get("result") or "")),
                        "notes": _csv_safe(str(row.get("notes") or "")),
                    }
                )

    return output.getvalue()


async def async_export_history_csv(
    hass: HomeAssistant,
    entry_ids: set[str] | None = None,
    *,
    date_from: date | None = None,
    date_to: date | None = None,
) -> str:
    """:func:`export_history_csv` with the people's names looked up."""
    from .assignees import person_display_name

    names: dict[str, str] = {}
    for user_id in history_user_ids(hass, entry_ids):
        name = await person_display_name(hass, user_id)
        if name:
            names[user_id] = name
    return export_history_csv(hass, entry_ids, date_from=date_from, date_to=date_to, user_names=names)


def import_objects_csv(
    csv_content: str,
    hass: HomeAssistant | None = None,
) -> list[dict[str, Any]]:
    """Parse CSV content into a list of object dicts ready for creation.

    When *hass* is supplied, missing per-row ``warning_days`` columns fall back
    to the integration-wide default from the global config entry. Without
    *hass* (e.g. in unit tests that exercise the parser in isolation), the
    bare constant ``7`` is used.

    Returns a list of objects, each with 'object' and 'tasks' dicts
    matching the format expected by the config flow. A row set with the
    ``object_entry_id`` column also carries the source ``entry_id``, the
    archive marker and the (source) ``predecessor_entry_id`` — the importer
    remaps those to the new entry ids — and per-object ``warnings`` for
    values that were dropped.
    """
    default_warning_days = get_default_warning_days(hass) if hass is not None else 7
    today = dt_util.now().date()
    # A spreadsheet's "CSV UTF-8" save starts with a byte-order mark, which
    # would otherwise glue itself to the first header cell.
    text = csv_content.lstrip("\ufeff")
    # A spreadsheet set to a comma-decimal language saves with semicolons:
    # the whole header became one column and the import found no object
    # (bug audit 2026-10-16, F6).
    header = text.split("\n", 1)[0]
    delimiter = ";" if header.count(";") > header.count(",") else ","
    reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)

    # Group rows by the source object (its entry id), or — for a CSV written
    # before that column existed — by object name.
    objects_map: dict[str, dict[str, Any]] = {}

    for row in reader:
        obj_name = (row.get("object_name") or "").strip()
        if not obj_name:
            continue
        source_id = (row.get("object_entry_id") or "").strip()
        group = f"id:{source_id}" if source_id else f"name:{obj_name}"

        if group not in objects_map:
            archived_at = (row.get("object_archived_at") or "").strip().lstrip("\t")
            predecessor = (row.get("object_predecessor_entry_id") or "").strip()
            parent = (row.get("object_parent_entry_id") or "").strip()
            obj_warnings: list[str] = []
            objects_map[group] = {
                "entry_id": source_id or None,
                "warnings": obj_warnings,
                "object": {
                    "id": uuid4().hex,
                    "name": obj_name,
                    "manufacturer": (row.get("object_manufacturer") or "").strip() or None,
                    "model": (row.get("object_model") or "").strip() or None,
                    "serial_number": (row.get("object_serial_number") or "").strip() or None,
                    "area_id": (row.get("object_area_id") or "").strip() or None,
                    "installation_date": import_day(
                        _sheet_date((row.get("object_installation_date") or "").strip()), f"{obj_name}: installation date", obj_warnings
                    ),
                    "warranty_expiry": import_day(
                        _sheet_date((row.get("object_warranty_expiry") or "").strip()), f"{obj_name}: warranty expiry", obj_warnings
                    ),
                    # In the object-CSV export columns but never read back on
                    # import until now (round-trip gap, audit 2026-07-11).
                    "documentation_url": (row.get("object_documentation_url") or "").strip() or None,
                    "notes": (row.get("object_notes") or "").strip() or None,
                    # Only a zone is a place (what the place picker offers).
                    CONF_OBJECT_PLACE: place if (place := (row.get("object_place") or "").strip()).startswith("zone.") else None,
                    CONF_OBJECT_REMIND_ON_SITE: _cell_is_true(row.get("object_remind_on_site")),
                    "archived_at": archived_at if _is_iso_moment(archived_at) else None,
                    "predecessor_entry_id": predecessor or None,
                    "parent_entry_id": parent or None,
                    "task_ids": [],
                },
                "tasks": {},
            }
        current = objects_map[group]

        task_name = (row.get("task_name") or "").strip()
        if not task_name:
            continue

        task_id = uuid4().hex
        task_data: dict[str, Any] = {
            "id": task_id,
            "object_id": current["object"]["id"],
            "name": task_name,
            "type": (row.get("task_type") or "custom").strip(),
            "enabled": True,
            "schedule_type": (row.get("schedule_type") or "time_based").strip(),
            "warning_days": import_warning_days(row.get("warning_days"), default_warning_days),
            "history": [],
        }

        # The JSON import's rules (helpers.task_fields, BI5-A10).
        interval = import_interval_days((row.get("interval_days") or "").strip())
        if interval is not None:
            task_data["interval_days"] = interval

        interval_unit = (row.get("interval_unit") or "").strip().lower()
        if interval_unit in INTERVAL_UNITS:
            task_data["interval_unit"] = interval_unit

        due_date = import_due_date(_sheet_date(row.get("due_date")))
        if due_date is not None:
            task_data["due_date"] = due_date
        elif (row.get("due_date") or "").strip():
            current["warnings"].append(f"{task_name}: due date {row['due_date'].strip()!r} is not a date — dropped")

        anchor = (row.get("interval_anchor") or "").strip()
        if anchor in ("planned", "completion"):
            task_data["interval_anchor"] = anchor

        # The nested recurrence (calendar kinds, season, series end). The
        # flat cells above stay alongside: normalize_task_storage keeps a
        # calendar kind authoritative and lets edited flat interval cells win
        # over an interval schedule while keeping its extras.
        schedule_raw = (row.get("schedule") or "").strip()
        if schedule_raw:
            try:
                parsed_schedule = json.loads(schedule_raw)
                if isinstance(parsed_schedule, dict):
                    task_data["schedule"] = Schedule.from_dict(parsed_schedule).to_dict()
            except (ValueError, TypeError, KeyError, AttributeError):
                current["warnings"].append(f"{task_name}: unreadable schedule cell — the flat columns were used")

        # schedule_time round-trip, canonical HH:MM ("HH:MM:SS" from the
        # options flow folds); malformed values are dropped silently
        # (consistent with other CSV import fields).
        sched_time = normalize_hhmm(row.get("schedule_time"))
        if sched_time:
            task_data["schedule_time"] = sched_time

        # The cells are only split here: the flow step both imports hand
        # over to caps them (cap_task_fields) — the CSV's own copies of those
        # caps capped the labels before dropping duplicates and dropped an
        # unknown priority the JSON import kept (DRY audit 2026-10-12).
        reading_unit = (row.get("reading_unit") or "").strip()
        if reading_unit:
            task_data["reading_unit"] = reading_unit
        readings_raw = row.get("readings") or ""
        if readings_raw.strip():
            slots = parse_reading_slots_text(readings_raw)
            if slots:
                task_data["readings"] = slots

        last_performed = str(_sheet_date((row.get("last_performed") or "").strip()))
        if last_performed:
            lp_date = parse_iso_date(last_performed)
            if lp_date is None:
                # Stored as it was, "01.10.2026" left a task that never fell
                # due (bug audit 2026-10-17, W-2).
                current["warnings"].append(f"{task_name}: last performed date {last_performed!r} is not a date — dropped")
            elif lp_date > today:
                # A day the work WAS done cannot lie ahead — a far-future one
                # overflowed the schedule math and kept the object in
                # setup-retry (bug audit 2026-09-27).
                current["warnings"].append(f"{task_name}: last performed date {last_performed} is in the future — dropped")
            else:
                write_anchor(task_data, lp_date.isoformat())

        notes = (row.get("notes") or "").strip()
        if notes:
            task_data["notes"] = notes

        # Optional fields (backwards-compatible — missing columns default to empty)
        if _cell_is_false(row.get("enabled")):
            task_data["enabled"] = False
        doc_url = (row.get("documentation_url") or "").strip()
        if doc_url:
            task_data["documentation_url"] = doc_url
        custom_icon = (row.get("custom_icon") or "").strip()
        if custom_icon:
            task_data["custom_icon"] = custom_icon
        nfc_tag = (row.get("nfc_tag_id") or "").strip()
        if nfc_tag:
            task_data["nfc_tag_id"] = nfc_tag
        resp_user = (row.get("responsible_user_id") or "").strip()
        if resp_user:
            task_data["responsible_user_id"] = resp_user
        task_data["assignee_pool"] = (row.get("assignee_pool") or "").splitlines()
        task_data["rotation_strategy"] = (row.get("rotation_strategy") or "").strip()
        # D#284: one line per weekday (R10-5). normalize_people keeps the
        # people the task is shared with and fills up to seven days.
        weekday_lines = (row.get("weekday_assignees") or "").splitlines()
        if any(line.strip() for line in weekday_lines):
            task_data["weekday_assignees"] = [line.strip() or None for line in weekday_lines]
        normalize_people(task_data)

        # #134 audit: priority (closed set) + labels ("\n" cell like checklist).
        priority = (row.get("priority") or "").strip().lower()
        if priority:
            task_data["priority"] = priority
        # Labels and the checklist round-trip as one cell with "\n" between
        # the items.
        for field in ("labels", "checklist"):
            lines = (row.get(field) or "").splitlines()
            if any(line.strip() for line in lines):
                task_data[field] = lines

        # An archived object's tasks are archived WITH it (reason object, so
        # an unarchive restores them), and an archived object with live tasks
        # kept notifying. A task's own archive and pause have their columns
        # (bug audit 2026-10-16, F7). The task's own archive comes first, as in
        # the JSON import: cascaded over, an unarchive of the object brought
        # back a task that was archived on its own (bug audit 2026-10-17, W-8).
        task_archived = (row.get("task_archived_at") or "").strip().lstrip("\t")
        if _is_iso_moment(task_archived):
            task_data["archived_at"] = task_archived
            task_data["archived_reason"] = ARCHIVE_REASON_MANUAL
        elif current["object"].get("archived_at"):
            task_data["archived_at"] = current["object"]["archived_at"]
            task_data["archived_reason"] = ARCHIVE_REASON_OBJECT
        paused_at = (row.get("task_paused_at") or "").strip().lstrip("\t")
        if _is_iso_moment(paused_at):
            task_data["paused_at"] = paused_at
            until_cell = (row.get("task_paused_until") or "").strip().lstrip("\t")
            paused_until = pause_end_day(_sheet_date(until_cell))
            if paused_until is not None:
                task_data["paused_until"] = paused_until
            elif until_cell:
                current["warnings"].append(f"{task_name}: the end of the pause {until_cell!r} is not a date — the pause has no end")

        current["tasks"][task_id] = task_data
        current["object"]["task_ids"].append(task_id)

    return list(objects_map.values())


#: "False" and "True" as the spreadsheets of the shipped languages save
#: them (a CSV opened and saved in Excel or LibreOffice), lower case.
_FALSE_CELLS = frozenset(
    {"false", "0", "no", "falsch", "nein", "faux", "non", "falso", "onwaar", "nee", "falskt", "falsk", "usann", "epätosi", "fałsz", "nepravda", "hamis", "yanlış", "ложь", "хибність"}
)
_TRUE_CELLS = frozenset(
    {"true", "1", "yes", "wahr", "ja", "vrai", "oui", "verdadero", "verdadeiro", "vero", "waar", "sant", "sand", "sann", "tosi", "prawda", "pravda", "igaz", "doğru", "истина", "істина"}
)
_DAY_FIRST_DOTS = re.compile(r"^(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})\.?$")
_YEAR_FIRST = re.compile(r"^(\d{4})[/.]\s?(\d{1,2})[/.]\s?(\d{1,2})\.?$")


def _cell_is_false(value: Any) -> bool:
    return isinstance(value, str) and value.strip().lower() in _FALSE_CELLS


def _cell_is_true(value: Any) -> bool:
    return isinstance(value, str) and value.strip().lower() in _TRUE_CELLS


def _sheet_date(value: Any) -> Any:
    """A date cell as ISO text when a spreadsheet rewrote it in a form that
    reads one way only: the day first with dots (``01.12.2026``) or the year
    first (``2026/12/01``). Anything else comes back as it was: day and
    month with slashes cannot be told apart by looking, and the callers say
    so (bug review 2026-12-05, D10-3)."""
    if not isinstance(value, str):
        return value
    text = value.strip().lstrip("\t")
    for pattern, (year, month, day) in ((_DAY_FIRST_DOTS, (3, 2, 1)), (_YEAR_FIRST, (1, 2, 3))):
        found = pattern.match(text)
        if found is None:
            continue
        try:
            return date(int(found[year]), int(found[month]), int(found[day])).isoformat()
        except ValueError:
            return value
    return value


def _is_iso_moment(value: str) -> bool:
    """An ISO date / datetime string (the archive marker's shape)."""
    if not value:
        return False
    try:
        datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return False
    return True

