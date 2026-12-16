"""The JSON import, held as it was while its handler was taken apart.

``ws_import_json`` was one function of some 720 lines. It is a short
sequence now and its steps live in ``websocket/io_import.py``. Nothing a
caller, a log reader or the storage can see may differ, so one backup that
touches every step is sent twice, as a dry run and for real into a fresh
instance, and everything that comes of it is spelled out here: the two
answers, the import's own writes in the order it makes them, its log lines,
and what the entries, their stores, the settings and the documents hold in
the end. The ids an import mints are random; they are named after what they
stand for (``task:Pump/Oil``), nothing else is smoothed.

The expectations were taken from the handler before it was split and are
kept as they were taken.

The last two tests hold the shape itself: the handler stays short, and no
function of the new module grows long again.
"""

from __future__ import annotations

import ast
import json
import logging
import re
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.core import HomeAssistant

from custom_components.maintenance_supporter.const import CONF_OBJECT, CONF_PARTS, CONF_TASKS, DOCUMENT_STORE_KEY, DOMAIN, GLOBAL_UNIQUE_ID
from custom_components.maintenance_supporter.websocket.io import ws_import_json

from .conftest import call_ws_handler, make_global_entry, make_ws_connection, setup_integration

pytestmark = pytest.mark.usefixtures("isolated_docs_dir")

NOW = "2026-06-15 10:00:00+00:00"
_WEBSOCKET = Path(__file__).parent.parent / "custom_components" / "maintenance_supporter" / "websocket"
_IMPORT_LOGGERS = "custom_components.maintenance_supporter.websocket.io"
_LINEAGE_KEYS = ("predecessor_entry_id", "replaced_by_entry_id", "parent_entry_id")
# An id that was minted here: a uuid's hex, or a config entry's ULID.
_MINTED = re.compile(r"[0-9a-f]{32}|[0-9A-HJKMNP-TV-Z]{26}")


# ─── the backup ──────────────────────────────────────────────────────────────


def _backup() -> dict[str, Any]:
    """Objects in an order the import has to change (a pool before the task
    that draws on it, a retired object before its successor), every kind of
    refusal, and a value for each warning. Every task that is taken carries
    its number: one without gets it at setup, in the order of its random id."""
    pump = {
        "entry_id": "old-pump",
        "object": {
            "name": "Pump",
            "manufacturer": "Grundfos",
            "model": "Alpha",
            "area_id": ["no", "id"],
            "installation_date": "2024-03-01",
            "warranty_expiry": "31.12.2027",
            "parent_entry_id": "old-house",
            "paused_at": "junk",
            "ref_no": 4,
            "next_task_ref": 9,
            "template_since": "2025-01-02T03:04:05",
        },
        "parts": [
            {
                "id": "p-seal",
                "name": "Seal",
                "cost": 1.5,
                "stock": 5,
                "reorder_threshold": 2,
                "doc_id": "d-manual",
                "product_url": "javascript:alert(1)",
                "cost_mode": "whenever",
                "on_order": {"quantity": 4, "expected": "2026-07-01", "ordered_at": "2026-06-01T08:00:00+00:00", "note": " two packs "},
            },
            {"id": "p-nameless", "name": 12},
            {"id": "p-dear", "name": "Gold ring", "cost": -5},
            {"id": "p-oil", "name": "Oil", "unit": "l", "stock": 0.5},
        ],
        "tasks": [
            {
                "id": "t-oil",
                "name": " Oil ",
                "type": "service",
                "interval_days": 30,
                "last_performed": "20260501",
                "nfc_tag_id": "tag-1",
                "responsible_user_id": "old-alice",
                "ref_no": 2,
                "next_history_ref": 7,
                "checklist": ["Open", "Fill"],
                "checklist_progress": {"Open": 1, "Gone": True},
                "consumes_parts": [
                    {"part_id": "p-seal", "quantity": 2},
                    {"entry_id": "old-shelf", "part_id": "p-filter", "quantity": 1},
                    {"entry_id": "old-shelf", "part_id": "p-none", "quantity": 1},
                    {"entry_id": "old-nowhere", "part_id": "p-x", "quantity": 1},
                    {"part_id": "p-oil", "quantity": "nan"},
                ],
                "trigger_config": {
                    "type": "threshold",
                    "entity_id": "sensor.pump_hours",
                    "trigger_above": 100,
                    "_trigger_state": {"sensor.pump_hours": {"baseline": 40}},
                },
                "history": [
                    {
                        "timestamp": "2026-05-01T09:00:00+00:00",
                        "type": "completed",
                        "cost": 12.5,
                        "parts_cost": 9.0,
                        "photo_doc_id": "d-photo",
                        "used_parts": [
                            {"part_id": "p-seal", "quantity": 2, "name": "Seal", "unit_cost": 1.5},
                            {"entry_id": "old-shelf", "part_id": "p-filter", "quantity": 1, "name": "Filter", "unit_cost": 6.0},
                            {"entry_id": "old-nowhere", "part_id": "p-x", "quantity": 1, "name": "Lost"},
                        ],
                    },
                    {"timestamp": 1767261600, "type": "skipped", "cost": "NaN"},
                    {"timestamp": "never", "type": "completed"},
                    "no entry",
                ],
            },
            {
                "id": "t-check",
                "name": "Check",
                "ref_no": 5,
                "responsible_user_id": ["a", "list"],
                "due_date": "soon",
                "last_performed": "2999-01-01",
                "entity_slug": "Pump Check!",
                "schedule_time": "08:30:00",
                "trigger_config": "when it rattles",
                "notify_icon": 5,
                "paused_at": "2026-06-01T00:00:00+00:00",
                "paused_until": "2026-09-01",
                "part_ref": {"part_id": "p-nowhere"},
                "phases": {"a": {"name": "Left"}, "b": {"name": "Right"}},
                "phase_sequence": ["a", "b", "a"],
                "phase_cursor": 7,
                "battery_fleet_task": True,
            },
            {"id": "t-noname", "name": "   "},
            "no task",
            {"id": "t-buy", "name": "Buy oil", "ref_no": 6, "part_ref": {"part_id": "p-oil"}, "mirror_todo_entities": "todo.shopping"},
        ],
        "documents": [
            {"id": "d-manual", "kind": "weblink", "url": "https://example.org/pump", "title": "Manual", "tags": ["manual"], "task_ids": ["t-oil", "t-gone"], "part_ids": ["p-seal"]},
            {"id": "d-photo", "kind": "weblink", "url": "https://example.org/photo", "title": "After", "tags": ["photo"], "task_ids": ["t-oil"]},
            {"id": "d-bad", "kind": "weblink", "url": "javascript:alert(1)", "title": "Trap"},
        ],
    }
    shelf = {
        "entry_id": "old-shelf",
        "object": {"name": "Shelf", "notes": "Spare parts for the whole house"},
        "parts": [
            {"id": "p-filter", "name": "Filter", "cost": 6.0, "stock": 3, "restock_quantity": 4},
            {"id": "p-bulb", "name": "Bulb", "stock": -1},
        ],
        "tasks": [{"id": "t-count", "name": "Count", "ref_no": 1, "interval_days": 90, "nfc_tag_id": "tag-1", "warning_days": "many"}],
    }
    house = {
        "entry_id": "old-house",
        "object": {"name": "House"},
        "tasks": [{"id": "t-walk", "name": "Walk round", "ref_no": 3, "interval_days": 365, "labels": ["outside"], "priority": "high"}],
    }
    twin = {
        "entry_id": "old-pump-2",
        "object": {"name": "pump"},
        "parts": [{"id": "q-seal", "name": "seal"}],
        "tasks": [{"id": "t-twin", "name": "Twin"}],
    }
    valve = {
        "entry_id": "old-valve",
        "object": {"name": "Valve", "parent_entry_id": "old-pump-2"},
        "tasks": [
            {
                "id": "t-turn",
                "name": "Turn",
                "ref_no": 1,
                "interval_days": 180,
                "consumes_parts": [{"entry_id": "old-pump-2", "part_id": "q-seal", "quantity": 1}],
            }
        ],
    }
    washer_new = {
        "entry_id": "w-new",
        "object": {"name": "Washer", "predecessor_entry_id": "w-old"},
        "tasks": [{"id": "t-clean-2", "name": "Clean", "ref_no": 1, "interval_days": 60}],
    }
    washer_old = {
        "entry_id": "w-old",
        "object": {"name": "Washer", "archived_at": "2026-01-02T03:04:05+00:00", "replaced_by_entry_id": "w-new"},
        "tasks": [{"id": "t-clean-1", "name": "Clean", "ref_no": 4, "interval_days": 60}],
    }
    orphan = {
        "entry_id": "old-orphan",
        "object": {"name": "Orphan", "parent_entry_id": "old-nameless"},
        "tasks": [{"id": "t-wait", "name": "Wait", "ref_no": 1, "nfc_tag_id": "tag-1"}],
    }
    fleet = {
        "entry_id": "old-fleet",
        "object": {
            "name": "Batteries",
            "battery_fleet": True,
            "battery_fleet_excluded": ["sensor.b_battery", " sensor.a_battery ", "no entity", 5],
            "battery_fleet_track_self_charging": True,
            "battery_fleet_removed_parts": ["batt_c", "p-other"],
        },
        "parts": [{"id": "batt_aa", "name": "AA", "stock": 8}, {"id": "p-tape", "name": "Tape"}],
        "tasks": [
            {
                "id": "t-swap",
                "name": "Replace batteries",
                "ref_no": 1,
                "battery_fleet_task": True,
                "battery_replacements": {"sensor.a_battery": {"type": "AA", "dates": ["2026-02-03", "junk"]}, "no entity": {"dates": ["2026-01-01"]}},
                "consumes_parts": [{"part_id": "batt_aa", "quantity": 2}],
            },
            {"id": "t-second", "name": "Second fleet task", "ref_no": 2, "battery_fleet_task": True},
        ],
    }
    second_fleet = {
        "entry_id": "old-fleet-2",
        "object": {"name": "More batteries", "battery_fleet": True},
        "parts": [{"id": "batt_aa", "name": "AA"}],
        "tasks": [{"id": "t-swap-2", "name": "Replace more", "ref_no": 1, "battery_fleet_task": True}],
    }
    archive = {
        "entry_id": "old-archive",
        "object": {"name": "Archive"},
        "tasks": [],
        "documents": [{"id": f"d-{n:03}", "kind": "weblink", "url": f"https://example.org/{n}", "title": f"Doc {n:03}"} for n in range(102)],
    }
    return {
        "version": 1,
        "users": {"old-alice": "Alice", "old-bob": "Bob"},
        "global_settings": {
            "default_warning_days": 9,
            "notify_service": "not a service",
            "groups": {
                "g-water": {
                    "name": " Water ",
                    "description": "Everything wet",
                    "task_refs": [{"entry_id": "old-pump", "task_id": "t-oil"}, {"entry_id": "old-valve", "task_id": "t-turn"}, {"entry_id": 5, "task_id": "t-x"}],
                },
                "g-none": {"name": ""},
            },
            "saved_filter_views": [{"id": "v-mine", "name": "Mine", "filters": {"status": "overdue", "user_id": "old-alice"}}, {"name": 3}],
            "vacation_enabled": True,
            "vacation_start": "2026-07-01",
            "vacation_end": "20260714",
            "vacation_buffer_days": 2,
            "vacation_exempt_task_ids": ["t-oil", " t-oil ", "t-elsewhere"],
        },
        "objects": [
            pump,
            shelf,
            house,
            "no object",
            {"entry_id": "old-nameless", "object": {"name": 7}, "tasks": []},
            {"object": "no mapping"},
            twin,
            valve,
            washer_new,
            washer_old,
            orphan,
            {"object": {"name": "Broken"}, "tasks": [{"id": "t-broken", "name": 5}]},
            fleet,
            second_fleet,
            archive,
        ],
    }


# ─── running it, and reading what it did ─────────────────────────────────────


async def _fresh(hass: HomeAssistant) -> None:
    await hass.auth.async_create_user("Owner")
    await hass.auth.async_create_user("Alice")
    hass.states.async_set("sensor.pump_hours", "12", {"unit_of_measurement": "h"})
    await setup_integration(hass, make_global_entry(hass))


async def _import(hass: HomeAssistant, *, dry_run: bool) -> tuple[dict[str, Any], list[Any]]:
    """Send the backup; the answer and the import's own writes in order."""
    store = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    entries = hass.config_entries
    trace: list[Any] = []
    flow_init, update_entry, schedule_reload = entries.flow.async_init, entries.async_update_entry, entries.async_schedule_reload
    import_documents, remove_document = store.async_import_documents, store.async_remove

    async def _flow_init(*args: Any, **kwargs: Any) -> Any:
        trace.append(["create", kwargs["data"][CONF_OBJECT]["name"], len(kwargs["data"][CONF_TASKS]), len(kwargs["data"]["parts"])])
        return await flow_init(*args, **kwargs)

    def _update_entry(entry: Any, **kwargs: Any) -> Any:
        if entry.unique_id == GLOBAL_UNIQUE_ID and "options" in kwargs:
            trace.append(["settings", sorted(k for k, v in kwargs["options"].items() if entry.options.get(k) != v)])
        elif "data" in kwargs and CONF_OBJECT in kwargs["data"]:
            was, now = entry.data.get(CONF_OBJECT) or {}, kwargs["data"][CONF_OBJECT]
            if linked := [key for key in _LINEAGE_KEYS if was.get(key) != now.get(key)]:
                trace.append(["relink", entry.title, linked])
        return update_entry(entry, **kwargs)

    def _schedule_reload(entry_id: str) -> Any:
        trace.append(["reload", entries.async_get_entry(entry_id).title])
        return schedule_reload(entry_id)

    async def _import_documents(object_id: str, docs: list[Any], **kwargs: Any) -> Any:
        made = await import_documents(object_id, docs, **kwargs)
        trace.append(["documents", len(docs), made, len(kwargs["left_out"])])
        return made

    async def _remove_document(doc_id: str) -> Any:
        trace.append(["document removed", store.documents[doc_id]["title"]])
        return await remove_document(doc_id)

    conn = make_ws_connection()
    with (
        patch.object(entries.flow, "async_init", _flow_init),
        patch.object(entries, "async_update_entry", _update_entry),
        patch.object(entries, "async_schedule_reload", _schedule_reload),
        patch.object(store, "async_import_documents", _import_documents),
        patch.object(store, "async_remove", _remove_document),
    ):
        await call_ws_handler(ws_import_json, hass, conn, {"id": 7, "type": "x", "dry_run": dry_run, "json_content": json.dumps(_backup())})
        trace.append("answered")
        await hass.async_block_till_done()
    assert not conn.send_error.called, conn.send_error.call_args
    assert conn.send_result.call_count == 1 and conn.send_result.call_args[0][0] == 7
    answer: dict[str, Any] = conn.send_result.call_args[0][1]
    return answer, trace


def _objects(hass: HomeAssistant) -> list[Any]:
    return [e for e in hass.config_entries.async_entries(DOMAIN) if e.unique_id != GLOBAL_UNIQUE_ID]


async def _names(hass: HomeAssistant) -> dict[str, str]:
    """Each id that was minted here → what it stands for. An id the file
    brought along (a fleet part's ``batt_aa``) is no such id and stays."""
    names: dict[str, str] = {}
    for entry in _objects(hass):
        obj = entry.data[CONF_OBJECT]
        title = f"{entry.title} (archived)" if obj.get("archived_at") else entry.title
        names[entry.entry_id] = f"entry:{title}"
        names[obj["id"]] = f"object:{title}"
        for task_id, task in entry.data[CONF_TASKS].items():
            names[task_id] = f"task:{title}/{task['name']}"
        for part_id, part in (entry.data.get(CONF_PARTS) or {}).items():
            names[part_id] = f"part:{title}/{part['name']}"
    for doc_id, doc in hass.data[DOMAIN][DOCUMENT_STORE_KEY].documents.items():
        names[doc_id] = f"doc:{names[doc['object_id']].removeprefix('object:')}/{doc['title']}"
    for user in await hass.auth.async_get_users():
        names[user.id] = f"user:{user.name}"
    names = {minted: name for minted, name in names.items() if _MINTED.fullmatch(minted)}
    assert len(set(names.values())) == len(names), "two ids of one name"
    return names


def _named(value: Any, names: dict[str, str]) -> Any:
    """``value`` with every minted id replaced by its name (keys too; the
    order of everything stays)."""
    text = json.dumps(value, default=str)
    for minted, name in names.items():
        text = text.replace(json.dumps(minted)[1:-1], name)
    return json.loads(text)


def _state(hass: HomeAssistant) -> dict[str, Any]:
    """What the import left behind: the objects in the order they were
    made, each with its entry data and its store, the settings, and the
    documents in the order they were made."""
    documents = [
        {k: doc.get(k) for k in ("object_id", "title", "kind", "url", "tags", "task_ids", "part_ids")}
        for doc in hass.data[DOMAIN][DOCUMENT_STORE_KEY].documents.values()
    ]
    # A hundred links in a row say no more than their number and their ends.
    bulk = [doc for doc in documents if doc["title"].startswith("Doc ")]
    main = next(e for e in hass.config_entries.async_entries(DOMAIN) if e.unique_id == GLOBAL_UNIQUE_ID)
    return {
        "objects": [{"entry": entry.entry_id, "title": entry.title, "data": dict(entry.data), "store": entry.runtime_data.store._get_data()} for entry in _objects(hass)],
        "settings": dict(main.options),
        "documents": [doc for doc in documents if doc not in bulk],
        "bulk documents": [len(bulk), bulk[0]["title"], bulk[-1]["title"], sorted({doc["object_id"] for doc in bulk})] if bulk else [],
    }


def _log(caplog: pytest.LogCaptureFixture) -> list[list[str]]:
    return [[record.levelname, record.getMessage()] for record in caplog.records if record.name.startswith(_IMPORT_LOGGERS)]


# ─── what the handler did before it was split ────────────────────────────────

DRY_RUN_ANSWER: dict[str, Any] = {'imported': [{'name': 'Shelf', 'task_count': 1},
              {'name': 'Pump',
               'task_count': 3,
               'warnings': ["NFC tag 'tag-1' is already linked to task 'Count' on object 'Shelf'",
                            "part 'Gold ring' dropped — cost out of range",
                            "Pump: warranty expiry '31.12.2027' is not a date — dropped",
                            "Oil: part link dropped — 'Shelf' has no part 'a part' here",
                            'Oil: part link dropped — the object that holds the part is not in the file',
                            'Check: responsible_user_id dropped — wrong type',
                            "Check: due date 'soon' is no date — dropped",
                            'Check: last performed date 2999-01-01 is in the future — dropped',
                            "Check: entity_slug normalised to 'pump_check'",
                            'Check: trigger dropped — not a mapping',
                            'Buy oil: mirror_todo_entities dropped — wrong type']},
              {'name': 'House', 'task_count': 1},
              {'name': 'Valve', 'task_count': 1},
              {'name': 'Washer', 'task_count': 1},
              {'name': 'Washer', 'task_count': 1},
              {'name': 'Orphan',
               'task_count': 1,
               'warnings': ["NFC tag 'tag-1' is already linked to task 'Count' on object 'Shelf'", "parent object dropped — '7' was not imported"]},
              {'name': 'Batteries', 'task_count': 2},
              {'name': 'More batteries', 'task_count': 1},
              {'name': 'Archive', 'task_count': 0, 'warnings': ['documents: 2 left out, an object takes at most 100']}],
 'total': 15,
 'created': 10,
 'settings_applied': ['default_warning_days',
                      'groups',
                      'saved_filter_views',
                      'vacation_buffer_days',
                      'vacation_enabled',
                      'vacation_end',
                      'vacation_exempt_task_ids',
                      'vacation_start'],
 'errors': [{'name': 'object 4', 'reason': 'not an object'},
            {'name': 'object 5', 'reason': 'missing name'},
            {'name': 'object 6', 'reason': 'invalid object data'},
            {'name': 'pump', 'reason': 'already_configured'},
            {'name': 'Broken', 'reason': 'malformed data'}],
 'unmatched_users': ['Bob'],
 'dry_run': True,
 'problems': [{'path': 'objects[0].tasks[0].nfc_tag_id',
               'object': 'Pump',
               'severity': 'warning',
               'reason': "NFC tag 'tag-1' is already linked to task 'Count' on object 'Shelf'"},
              {'path': 'objects[0].parts[2]', 'object': 'Pump', 'severity': 'warning', 'reason': "part 'Gold ring' dropped — cost out of range"},
              {'path': 'objects[0].object.warranty_expiry',
               'object': 'Pump',
               'severity': 'warning',
               'reason': "Pump: warranty expiry '31.12.2027' is not a date — dropped"},
              {'path': 'objects[0].tasks[0].consumes_parts',
               'object': 'Pump',
               'severity': 'warning',
               'reason': "Oil: part link dropped — 'Shelf' has no part 'a part' here"},
              {'path': 'objects[0].tasks[0].consumes_parts',
               'object': 'Pump',
               'severity': 'warning',
               'reason': 'Oil: part link dropped — the object that holds the part is not in the file'},
              {'path': 'objects[0].tasks[1].responsible_user_id',
               'object': 'Pump',
               'severity': 'warning',
               'reason': 'Check: responsible_user_id dropped — wrong type'},
              {'path': 'objects[0].tasks[1].due_date',
               'object': 'Pump',
               'severity': 'warning',
               'reason': "Check: due date 'soon' is no date — dropped"},
              {'path': 'objects[0].tasks[1].last_performed',
               'object': 'Pump',
               'severity': 'warning',
               'reason': 'Check: last performed date 2999-01-01 is in the future — dropped'},
              {'path': 'objects[0].tasks[1].entity_slug',
               'object': 'Pump',
               'severity': 'warning',
               'reason': "Check: entity_slug normalised to 'pump_check'"},
              {'path': 'objects[0].tasks[1].trigger_config',
               'object': 'Pump',
               'severity': 'warning',
               'reason': 'Check: trigger dropped — not a mapping'},
              {'path': 'objects[0].tasks[4].mirror_todo_entities',
               'object': 'Pump',
               'severity': 'warning',
               'reason': 'Buy oil: mirror_todo_entities dropped — wrong type'},
              {'path': 'objects[3]', 'object': 'object 4', 'severity': 'error', 'reason': 'not an object'},
              {'path': 'objects[4].object.name', 'object': 'object 5', 'severity': 'error', 'reason': 'missing name'},
              {'path': 'objects[5].object', 'object': 'object 6', 'severity': 'error', 'reason': 'invalid object data'},
              {'path': 'objects[6]', 'object': 'pump', 'severity': 'error', 'reason': 'already_configured'},
              {'path': 'objects[10].tasks[0].nfc_tag_id',
               'object': 'Orphan',
               'severity': 'warning',
               'reason': "NFC tag 'tag-1' is already linked to task 'Count' on object 'Shelf'"},
              {'path': 'objects[10].object.parent_entry_id',
               'object': 'Orphan',
               'severity': 'warning',
               'reason': "parent object dropped — '7' was not imported"},
              {'path': 'objects[11]', 'object': 'Broken', 'severity': 'error', 'reason': 'malformed data'},
              {'path': 'objects[14].documents',
               'object': 'Archive',
               'severity': 'warning',
               'reason': 'documents: 2 left out, an object takes at most 100'}]}

DRY_RUN_LOG: list[list[str]] = [['WARNING', 'Settings import: notify_service dropped (invalid_notify_service)'],
 ['WARNING', 'Import: dropped 1 history entr(y/ies) without a readable timestamp or type'],
 ['ERROR', 'JSON import of Broken: object skipped — malformed data']]

ANSWER: dict[str, Any] = {'imported': [{'entry_id': 'entry:Shelf', 'name': 'Shelf', 'task_count': 1},
              {'entry_id': 'entry:Pump',
               'name': 'Pump',
               'task_count': 3,
               'warnings': ["NFC tag 'tag-1' is already linked to task 'Count' on object 'Shelf'",
                            "part 'Gold ring' dropped — cost out of range",
                            "Pump: warranty expiry '31.12.2027' is not a date — dropped",
                            "Oil: part link dropped — 'Shelf' has no part 'a part' here",
                            'Oil: part link dropped — the object that holds the part is not in the file',
                            'Check: responsible_user_id dropped — wrong type',
                            "Check: due date 'soon' is no date — dropped",
                            'Check: last performed date 2999-01-01 is in the future — dropped',
                            "Check: entity_slug normalised to 'pump_check'",
                            'Check: trigger dropped — not a mapping',
                            'Buy oil: mirror_todo_entities dropped — wrong type']},
              {'entry_id': 'entry:House', 'name': 'House', 'task_count': 1},
              {'entry_id': 'entry:Valve', 'name': 'Valve', 'task_count': 1},
              {'entry_id': 'entry:Washer (archived)', 'name': 'Washer', 'task_count': 1},
              {'entry_id': 'entry:Washer', 'name': 'Washer', 'task_count': 1},
              {'entry_id': 'entry:Orphan',
               'name': 'Orphan',
               'task_count': 1,
               'warnings': ["NFC tag 'tag-1' is already linked to task 'Count' on object 'Shelf'", "parent object dropped — '7' was not imported"]},
              {'entry_id': 'entry:Batteries', 'name': 'Batteries', 'task_count': 2},
              {'entry_id': 'entry:More batteries', 'name': 'More batteries', 'task_count': 1},
              {'entry_id': 'entry:Archive', 'name': 'Archive', 'task_count': 0, 'warnings': ['documents: 2 left out, an object takes at most 100']}],
 'total': 15,
 'created': 10,
 'settings_applied': ['default_warning_days',
                      'groups',
                      'saved_filter_views',
                      'vacation_buffer_days',
                      'vacation_enabled',
                      'vacation_end',
                      'vacation_exempt_task_ids',
                      'vacation_start'],
 'errors': [{'name': 'object 4', 'reason': 'not an object'},
            {'name': 'object 5', 'reason': 'missing name'},
            {'name': 'object 6', 'reason': 'invalid object data'},
            {'name': 'pump', 'reason': 'already_configured'},
            {'name': 'Broken', 'reason': 'malformed data'}],
 'unmatched_users': ['Bob']}

WRITES: list[Any] = [['settings',
  ['default_warning_days',
   'groups',
   'saved_filter_views',
   'vacation_buffer_days',
   'vacation_enabled',
   'vacation_end',
   'vacation_exempt_task_ids',
   'vacation_start']],
 ['create', 'Shelf', 1, 2],
 ['documents', 3, 2, 0],
 ['create', 'Pump', 3, 2],
 ['create', 'House', 1, 0],
 ['create', 'pump', 1, 1],
 ['create', 'Valve', 1, 0],
 ['create', 'Washer', 1, 0],
 ['create', 'Washer', 1, 0],
 ['create', 'Orphan', 1, 0],
 ['create', 'Batteries', 2, 2],
 ['create', 'More batteries', 1, 1],
 ['documents', 102, 100, 2],
 ['create', 'Archive', 0, 0],
 ['relink', 'Pump', ['parent_entry_id']],
 ['reload', 'Pump'],
 ['relink', 'Washer', ['replaced_by_entry_id']],
 ['settings', ['groups', 'vacation_exempt_task_ids']],
 'answered']

LOG: list[list[str]] = [['WARNING', 'Settings import: notify_service dropped (invalid_notify_service)'],
 ['INFO', 'Settings import applied 8 key(s)'],
 ['WARNING', 'Import: dropped 1 history entr(y/ies) without a readable timestamp or type'],
 ['WARNING', "JSON import of Pump: part 'Gold ring' dropped — cost out of range"],
 ['WARNING', "JSON import of Pump: Pump: warranty expiry '31.12.2027' is not a date — dropped"],
 ['WARNING', "JSON import of Pump: Oil: part link dropped — 'Shelf' has no part 'a part' here"],
 ['WARNING', 'JSON import of Pump: Oil: part link dropped — the object that holds the part is not in the file'],
 ['WARNING', 'JSON import of Pump: Check: responsible_user_id dropped — wrong type'],
 ['WARNING', "JSON import of Pump: Check: due date 'soon' is no date — dropped"],
 ['WARNING', 'JSON import of Pump: Check: last performed date 2999-01-01 is in the future — dropped'],
 ['WARNING', "JSON import of Pump: Check: entity_slug normalised to 'pump_check'"],
 ['WARNING', 'JSON import of Pump: Check: trigger dropped — not a mapping'],
 ['WARNING', 'JSON import of Pump: Buy oil: mirror_todo_entities dropped — wrong type'],
 ['ERROR', 'JSON import of Broken: object skipped — malformed data'],
 ['WARNING', "JSON import: 'More batteries' is flagged as the Battery Fleet but this instance already has one — importing it as a plain object"],
 ['WARNING', 'JSON import of Archive: documents: 2 left out, an object takes at most 100'],
 ['WARNING', "Import of Orphan: parent object dropped — '7' was not imported"]]

STATE: dict[str, Any] = {'objects': [{'entry': 'entry:Shelf',
              'title': 'Shelf',
              'data': {'object': {'id': 'object:Shelf',
                                  'name': 'Shelf',
                                  'manufacturer': None,
                                  'model': None,
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': None,
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': 'Spare parts for the whole house',
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': None,
                                  'ref_no': 1,
                                  'next_task_ref': None,
                                  'task_ids': ['task:Shelf/Count'],
                                  'predecessor_entry_id': None,
                                  'replaced_by_entry_id': None,
                                  'parent_entry_id': None},
                       'tasks': {'task:Shelf/Count': {'id': 'task:Shelf/Count',
                                                      'object_id': 'object:Shelf',
                                                      'name': 'Count',
                                                      'type': 'custom',
                                                      'enabled': True,
                                                      'warning_days': 9,
                                                      'nfc_tag_id': 'tag-1',
                                                      'ref_no': 1,
                                                      'created_at': '2026-06-15',
                                                      'schedule': {'kind': 'interval', 'every': 90}}},
                       'parts': {'part:Shelf/Filter': {'id': 'part:Shelf/Filter',
                                                       'name': 'Filter',
                                                       'mpn': '',
                                                       'gtin': None,
                                                       'alt_gtins': [],
                                                       'vendor': '',
                                                       'storage_location': '',
                                                       'product_url': '',
                                                       'notes': '',
                                                       'unit': '',
                                                       'cost': 6.0,
                                                       'reorder_threshold': None,
                                                       'restock_quantity': 4,
                                                       'package_size': None,
                                                       'auto_buy_task': False,
                                                       'reuse': None,
                                                       'shelf_life_days': None,
                                                       'cost_mode': None,
                                                       'doc_id': None},
                                 'part:Shelf/Bulb': {'id': 'part:Shelf/Bulb',
                                                     'name': 'Bulb',
                                                     'mpn': '',
                                                     'gtin': None,
                                                     'alt_gtins': [],
                                                     'vendor': '',
                                                     'storage_location': '',
                                                     'product_url': '',
                                                     'notes': '',
                                                     'unit': '',
                                                     'cost': None,
                                                     'reorder_threshold': None,
                                                     'restock_quantity': None,
                                                     'package_size': None,
                                                     'auto_buy_task': False,
                                                     'reuse': None,
                                                     'shelf_life_days': None,
                                                     'cost_mode': None,
                                                     'doc_id': None}}},
              'store': {'version': 1,
                        'tasks': {'task:Shelf/Count': {'history': []}},
                        'parts': {'part:Shelf/Filter': {'stock': 3}},
                        'heals': ['lead_time_6h']}},
             {'entry': 'entry:Pump',
              'title': 'Pump',
              'data': {'object': {'id': 'object:Pump',
                                  'name': 'Pump',
                                  'manufacturer': 'Grundfos',
                                  'model': 'Alpha',
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': '2024-03-01',
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': None,
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': None,
                                  'ref_no': 4,
                                  'next_task_ref': 9,
                                  'task_ids': ['task:Pump/Oil', 'task:Pump/Check'],
                                  'template_since': '2025-01-02',
                                  'predecessor_entry_id': None,
                                  'replaced_by_entry_id': None,
                                  'parent_entry_id': 'entry:House'},
                       'tasks': {'task:Pump/Oil': {'id': 'task:Pump/Oil',
                                                   'object_id': 'object:Pump',
                                                   'name': 'Oil',
                                                   'type': 'service',
                                                   'enabled': True,
                                                   'warning_days': 9,
                                                   'nfc_tag_id': 'tag-1',
                                                   'responsible_user_id': 'user:Alice',
                                                   'trigger_config': {'type': 'threshold',
                                                                      'entity_id': 'sensor.pump_hours',
                                                                      'trigger_above': 100,
                                                                      'entity_ids': ['sensor.pump_hours']},
                                                   'checklist': ['Open', 'Fill'],
                                                   'ref_no': 2,
                                                   'consumes_parts': [{'part_id': 'part:Pump/Seal', 'quantity': 2},
                                                                      {'part_id': 'part:Shelf/Filter', 'quantity': 1, 'entry_id': 'entry:Shelf'},
                                                                      {'part_id': 'part:Pump/Oil', 'quantity': 1}],
                                                   'created_at': '2026-06-15',
                                                   'schedule': {'kind': 'interval', 'every': 30}},
                                 'task:Pump/Check': {'id': 'task:Pump/Check',
                                                     'object_id': 'object:Pump',
                                                     'name': 'Check',
                                                     'type': 'custom',
                                                     'enabled': True,
                                                     'warning_days': 9,
                                                     'entity_slug': 'pump_check',
                                                     'schedule_time': '08:30',
                                                     'ref_no': 5,
                                                     'paused_at': '2026-06-01T00:00:00+00:00',
                                                     'paused_until': '2026-09-01',
                                                     'phases': {'a': {'name': 'Left'}, 'b': {'name': 'Right'}},
                                                     'phase_sequence': ['a', 'b', 'a'],
                                                     'created_at': '2026-06-15',
                                                     'schedule': {'kind': 'manual'}}},
                       'parts': {'part:Pump/Seal': {'id': 'part:Pump/Seal',
                                                    'name': 'Seal',
                                                    'mpn': '',
                                                    'gtin': None,
                                                    'alt_gtins': [],
                                                    'vendor': '',
                                                    'storage_location': '',
                                                    'product_url': '',
                                                    'notes': '',
                                                    'unit': '',
                                                    'cost': 1.5,
                                                    'reorder_threshold': 2,
                                                    'restock_quantity': None,
                                                    'package_size': None,
                                                    'auto_buy_task': False,
                                                    'reuse': None,
                                                    'shelf_life_days': None,
                                                    'cost_mode': None,
                                                    'doc_id': 'doc:Pump/Manual'},
                                 'part:Pump/Oil': {'id': 'part:Pump/Oil',
                                                   'name': 'Oil',
                                                   'mpn': '',
                                                   'gtin': None,
                                                   'alt_gtins': [],
                                                   'vendor': '',
                                                   'storage_location': '',
                                                   'product_url': '',
                                                   'notes': '',
                                                   'unit': 'l',
                                                   'cost': None,
                                                   'reorder_threshold': None,
                                                   'restock_quantity': None,
                                                   'package_size': None,
                                                   'auto_buy_task': False,
                                                   'reuse': None,
                                                   'shelf_life_days': None,
                                                   'cost_mode': None,
                                                   'doc_id': None}}},
              'store': {'version': 1,
                        'tasks': {'task:Pump/Oil': {'history': [{'timestamp': '2026-05-01T09:00:00+00:00',
                                                                 'type': 'completed',
                                                                 'cost': 12.5,
                                                                 'parts_cost': 9.0,
                                                                 'used_parts': [{'part_id': 'part:Pump/Seal',
                                                                                 'quantity': 2,
                                                                                 'name': 'Seal',
                                                                                 'unit_cost': 1.5},
                                                                                {'part_id': 'part:Shelf/Filter',
                                                                                 'quantity': 1,
                                                                                 'name': 'Filter',
                                                                                 'unit_cost': 6.0,
                                                                                 'entry_id': 'entry:Shelf'},
                                                                                {'part_id': 'p-x',
                                                                                 'quantity': 1,
                                                                                 'name': 'Lost',
                                                                                 'entry_id': 'old-nowhere'}],
                                                                 'photo_doc_ids': ['doc:Pump/After'],
                                                                 'ref_no': 7},
                                                                {'timestamp': '2026-01-01T10:00:00+00:00', 'type': 'skipped'}],
                                                    'last_performed': '2026-05-01',
                                                    'checklist_progress': {'Open': True},
                                                    'next_history_ref': 8,
                                                    'trigger_runtime': {'sensor.pump_hours': {'baseline': 40}}},
                                  'task:Pump/Check': {'history': [], 'phase_cursor': 1}},
                        'parts': {'part:Pump/Seal': {'stock': 5,
                                                     'on_order': {'quantity': 4.0,
                                                                  'expected': '2026-07-01',
                                                                  'ordered_at': '2026-06-01T08:00:00+00:00',
                                                                  'note': 'two packs'}},
                                  'part:Pump/Oil': {'stock': 0.5}},
                        'heals': ['lead_time_6h']}},
             {'entry': 'entry:House',
              'title': 'House',
              'data': {'object': {'id': 'object:House',
                                  'name': 'House',
                                  'manufacturer': None,
                                  'model': None,
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': None,
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': None,
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': None,
                                  'ref_no': 5,
                                  'next_task_ref': None,
                                  'task_ids': ['task:House/Walk round'],
                                  'predecessor_entry_id': None,
                                  'replaced_by_entry_id': None,
                                  'parent_entry_id': None},
                       'tasks': {'task:House/Walk round': {'id': 'task:House/Walk round',
                                                           'object_id': 'object:House',
                                                           'name': 'Walk round',
                                                           'type': 'custom',
                                                           'enabled': True,
                                                           'warning_days': 9,
                                                           'priority': 'high',
                                                           'labels': ['outside'],
                                                           'ref_no': 3,
                                                           'created_at': '2026-06-15',
                                                           'schedule': {'kind': 'interval', 'every': 365}}}},
              'store': {'version': 1, 'tasks': {'task:House/Walk round': {'history': []}}, 'heals': ['lead_time_6h']}},
             {'entry': 'entry:Valve',
              'title': 'Valve',
              'data': {'object': {'id': 'object:Valve',
                                  'name': 'Valve',
                                  'manufacturer': None,
                                  'model': None,
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': None,
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': None,
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': None,
                                  'ref_no': 6,
                                  'next_task_ref': None,
                                  'task_ids': ['task:Valve/Turn'],
                                  'predecessor_entry_id': None,
                                  'replaced_by_entry_id': None,
                                  'parent_entry_id': 'entry:Pump'},
                       'tasks': {'task:Valve/Turn': {'id': 'task:Valve/Turn',
                                                     'object_id': 'object:Valve',
                                                     'name': 'Turn',
                                                     'type': 'custom',
                                                     'enabled': True,
                                                     'warning_days': 9,
                                                     'ref_no': 1,
                                                     'consumes_parts': [{'part_id': 'part:Pump/Seal', 'quantity': 1, 'entry_id': 'entry:Pump'}],
                                                     'created_at': '2026-06-15',
                                                     'schedule': {'kind': 'interval', 'every': 180}}}},
              'store': {'version': 1, 'tasks': {'task:Valve/Turn': {'history': []}}, 'heals': ['lead_time_6h']}},
             {'entry': 'entry:Washer (archived)',
              'title': 'Washer',
              'data': {'object': {'id': 'object:Washer (archived)',
                                  'name': 'Washer',
                                  'manufacturer': None,
                                  'model': None,
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': None,
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': None,
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': '2026-01-02T03:04:05+00:00',
                                  'ref_no': 7,
                                  'next_task_ref': None,
                                  'task_ids': ['task:Washer (archived)/Clean'],
                                  'predecessor_entry_id': None,
                                  'replaced_by_entry_id': 'entry:Washer',
                                  'parent_entry_id': None},
                       'tasks': {'task:Washer (archived)/Clean': {'id': 'task:Washer (archived)/Clean',
                                                                  'object_id': 'object:Washer (archived)',
                                                                  'name': 'Clean',
                                                                  'type': 'custom',
                                                                  'enabled': True,
                                                                  'warning_days': 9,
                                                                  'ref_no': 4,
                                                                  'archived_at': '2026-01-02T03:04:05+00:00',
                                                                  'archived_reason': 'object',
                                                                  'created_at': '2026-06-15',
                                                                  'schedule': {'kind': 'interval', 'every': 60}}}},
              'store': {'version': 1, 'tasks': {'task:Washer (archived)/Clean': {'history': []}}, 'heals': ['lead_time_6h']}},
             {'entry': 'entry:Washer',
              'title': 'Washer',
              'data': {'object': {'id': 'object:Washer',
                                  'name': 'Washer',
                                  'manufacturer': None,
                                  'model': None,
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': None,
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': None,
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': None,
                                  'ref_no': 8,
                                  'next_task_ref': None,
                                  'task_ids': ['task:Washer/Clean'],
                                  'predecessor_entry_id': 'entry:Washer (archived)',
                                  'replaced_by_entry_id': None,
                                  'parent_entry_id': None},
                       'tasks': {'task:Washer/Clean': {'id': 'task:Washer/Clean',
                                                       'object_id': 'object:Washer',
                                                       'name': 'Clean',
                                                       'type': 'custom',
                                                       'enabled': True,
                                                       'warning_days': 9,
                                                       'ref_no': 1,
                                                       'created_at': '2026-06-15',
                                                       'schedule': {'kind': 'interval', 'every': 60}}}},
              'store': {'version': 1, 'tasks': {'task:Washer/Clean': {'history': []}}, 'heals': ['lead_time_6h']}},
             {'entry': 'entry:Orphan',
              'title': 'Orphan',
              'data': {'object': {'id': 'object:Orphan',
                                  'name': 'Orphan',
                                  'manufacturer': None,
                                  'model': None,
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': None,
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': None,
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': None,
                                  'ref_no': 9,
                                  'next_task_ref': None,
                                  'task_ids': ['task:Orphan/Wait'],
                                  'predecessor_entry_id': None,
                                  'replaced_by_entry_id': None,
                                  'parent_entry_id': None},
                       'tasks': {'task:Orphan/Wait': {'id': 'task:Orphan/Wait',
                                                      'object_id': 'object:Orphan',
                                                      'name': 'Wait',
                                                      'type': 'custom',
                                                      'enabled': True,
                                                      'warning_days': 9,
                                                      'nfc_tag_id': 'tag-1',
                                                      'ref_no': 1,
                                                      'created_at': '2026-06-15',
                                                      'schedule': {'kind': 'manual'}}}},
              'store': {'version': 1, 'tasks': {'task:Orphan/Wait': {'history': []}}, 'heals': ['lead_time_6h']}},
             {'entry': 'entry:Batteries',
              'title': 'Batteries',
              'data': {'object': {'id': 'object:Batteries',
                                  'name': 'Batteries',
                                  'manufacturer': None,
                                  'model': None,
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': None,
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': None,
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': None,
                                  'ref_no': 10,
                                  'next_task_ref': None,
                                  'task_ids': ['task:Batteries/Replace batteries', 'task:Batteries/Second fleet task'],
                                  'predecessor_entry_id': None,
                                  'replaced_by_entry_id': None,
                                  'parent_entry_id': None,
                                  'battery_fleet': True,
                                  'battery_fleet_excluded': ['sensor.a_battery', 'sensor.b_battery'],
                                  'battery_fleet_track_self_charging': True,
                                  'battery_fleet_removed_parts': ['batt_c']},
                       'tasks': {'task:Batteries/Replace batteries': {'id': 'task:Batteries/Replace batteries',
                                                                      'object_id': 'object:Batteries',
                                                                      'name': 'Replace batteries',
                                                                      'type': 'custom',
                                                                      'enabled': True,
                                                                      'warning_days': 9,
                                                                      'ref_no': 1,
                                                                      'consumes_parts': [{'part_id': 'batt_aa', 'quantity': 2}],
                                                                      'battery_fleet_task': True,
                                                                      'created_at': '2026-06-15',
                                                                      'schedule': {'kind': 'manual'}},
                                 'task:Batteries/Second fleet task': {'id': 'task:Batteries/Second fleet task',
                                                                      'object_id': 'object:Batteries',
                                                                      'name': 'Second fleet task',
                                                                      'type': 'custom',
                                                                      'enabled': True,
                                                                      'warning_days': 9,
                                                                      'ref_no': 2,
                                                                      'created_at': '2026-06-15',
                                                                      'schedule': {'kind': 'manual'}}},
                       'parts': {'batt_aa': {'id': 'batt_aa',
                                             'name': 'AA',
                                             'mpn': '',
                                             'gtin': None,
                                             'alt_gtins': [],
                                             'vendor': '',
                                             'storage_location': '',
                                             'product_url': '',
                                             'notes': '',
                                             'unit': '',
                                             'cost': None,
                                             'reorder_threshold': None,
                                             'restock_quantity': None,
                                             'package_size': None,
                                             'auto_buy_task': False,
                                             'reuse': None,
                                             'shelf_life_days': None,
                                             'cost_mode': None,
                                             'doc_id': None},
                                 'part:Batteries/Tape': {'id': 'part:Batteries/Tape',
                                                         'name': 'Tape',
                                                         'mpn': '',
                                                         'gtin': None,
                                                         'alt_gtins': [],
                                                         'vendor': '',
                                                         'storage_location': '',
                                                         'product_url': '',
                                                         'notes': '',
                                                         'unit': '',
                                                         'cost': None,
                                                         'reorder_threshold': None,
                                                         'restock_quantity': None,
                                                         'package_size': None,
                                                         'auto_buy_task': False,
                                                         'reuse': None,
                                                         'shelf_life_days': None,
                                                         'cost_mode': None,
                                                         'doc_id': None}}},
              'store': {'version': 1,
                        'tasks': {'task:Batteries/Replace batteries': {'history': [],
                                                                       'battery_replacements': {'sensor.a_battery': {'type': 'AA',
                                                                                                                     'model': '',
                                                                                                                     'dates': ['2026-02-03'],
                                                                                                                     'anchored': False}}},
                                  'task:Batteries/Second fleet task': {'history': []}},
                        'parts': {'batt_aa': {'stock': 8}},
                        'heals': ['lead_time_6h']}},
             {'entry': 'entry:More batteries',
              'title': 'More batteries',
              'data': {'object': {'id': 'object:More batteries',
                                  'name': 'More batteries',
                                  'manufacturer': None,
                                  'model': None,
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': None,
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': None,
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': None,
                                  'ref_no': 11,
                                  'next_task_ref': None,
                                  'task_ids': ['task:More batteries/Replace more'],
                                  'predecessor_entry_id': None,
                                  'replaced_by_entry_id': None,
                                  'parent_entry_id': None},
                       'tasks': {'task:More batteries/Replace more': {'id': 'task:More batteries/Replace more',
                                                                      'object_id': 'object:More batteries',
                                                                      'name': 'Replace more',
                                                                      'type': 'custom',
                                                                      'enabled': True,
                                                                      'warning_days': 9,
                                                                      'ref_no': 1,
                                                                      'created_at': '2026-06-15',
                                                                      'schedule': {'kind': 'manual'}}},
                       'parts': {'part:More batteries/AA': {'id': 'part:More batteries/AA',
                                                            'name': 'AA',
                                                            'mpn': '',
                                                            'gtin': None,
                                                            'alt_gtins': [],
                                                            'vendor': '',
                                                            'storage_location': '',
                                                            'product_url': '',
                                                            'notes': '',
                                                            'unit': '',
                                                            'cost': None,
                                                            'reorder_threshold': None,
                                                            'restock_quantity': None,
                                                            'package_size': None,
                                                            'auto_buy_task': False,
                                                            'reuse': None,
                                                            'shelf_life_days': None,
                                                            'cost_mode': None,
                                                            'doc_id': None}}},
              'store': {'version': 1, 'tasks': {'task:More batteries/Replace more': {'history': []}}, 'heals': ['lead_time_6h']}},
             {'entry': 'entry:Archive',
              'title': 'Archive',
              'data': {'object': {'id': 'object:Archive',
                                  'name': 'Archive',
                                  'manufacturer': None,
                                  'model': None,
                                  'serial_number': None,
                                  'area_id': None,
                                  'installation_date': None,
                                  'warranty_expiry': None,
                                  'documentation_url': None,
                                  'notes': None,
                                  'ha_device_id': None,
                                  'paused_at': None,
                                  'paused_until': None,
                                  'archived_at': None,
                                  'ref_no': 12,
                                  'next_task_ref': None,
                                  'task_ids': [],
                                  'predecessor_entry_id': None,
                                  'replaced_by_entry_id': None,
                                  'parent_entry_id': None},
                       'tasks': {}},
              'store': {'version': 1, 'tasks': {}, 'heals': ['lead_time_6h']}}],
 'settings': {'default_warning_days': 9,
              'notifications_enabled': False,
              'notify_service': '',
              'advanced_adaptive_visible': False,
              'advanced_seasonal_visible': False,
              'advanced_environmental_visible': False,
              'advanced_budget_visible': False,
              'advanced_groups_visible': False,
              'advanced_checklists_visible': False,
              'advanced_schedule_time_visible': False,
              'groups': {'g-water': {'name': 'Water',
                                     'description': 'Everything wet',
                                     'task_refs': [{'entry_id': 'entry:Pump', 'task_id': 'task:Pump/Oil'},
                                                   {'entry_id': 'entry:Valve', 'task_id': 'task:Valve/Turn'}]}},
              'saved_filter_views': [{'id': 'v-mine',
                                      'name': 'Mine',
                                      'filters': {'status': 'overdue',
                                                  'user_id': 'user:Alice',
                                                  'label': None,
                                                  'priority': '',
                                                  'place': '',
                                                  'archived': False,
                                                  'sort_mode': 'due_date',
                                                  'group_by': 'none'}}],
              'vacation_enabled': True,
              'vacation_start': '2026-07-01',
              'vacation_end': '2026-07-14',
              'vacation_buffer_days': 2,
              'vacation_exempt_task_ids': ['task:Pump/Oil', 't-elsewhere']},
 'documents': [{'object_id': 'object:Pump',
                'title': 'Manual',
                'kind': 'weblink',
                'url': 'https://example.org/pump',
                'tags': ['manual'],
                'task_ids': ['task:Pump/Oil'],
                'part_ids': ['part:Pump/Seal']},
               {'object_id': 'object:Pump',
                'title': 'After',
                'kind': 'weblink',
                'url': 'https://example.org/photo',
                'tags': ['photo'],
                'task_ids': ['task:Pump/Oil'],
                'part_ids': []}],
 'bulk documents': [100, 'Doc 000', 'Doc 099', ['object:Archive']]}

# ─── the tests ───────────────────────────────────────────────────────────────


@pytest.mark.freeze_time(NOW)
async def test_a_dry_run_says_the_same_and_writes_nothing(hass: HomeAssistant, caplog: pytest.LogCaptureFixture) -> None:
    await _fresh(hass)
    before = json.dumps(_state(hass), default=str)
    caplog.clear()
    with caplog.at_level(logging.DEBUG, logger="custom_components.maintenance_supporter"):
        answer, writes = await _import(hass, dry_run=True)
    assert answer == DRY_RUN_ANSWER
    # The order of the keys is part of the answer.
    assert json.dumps(answer) == json.dumps(DRY_RUN_ANSWER)
    assert writes == ["answered"]
    assert _log(caplog) == DRY_RUN_LOG
    assert json.dumps(_state(hass), default=str) == before


@pytest.mark.freeze_time(NOW)
async def test_the_import_answers_writes_and_logs_as_before(hass: HomeAssistant, caplog: pytest.LogCaptureFixture) -> None:
    await _fresh(hass)
    caplog.clear()
    with caplog.at_level(logging.DEBUG, logger="custom_components.maintenance_supporter"):
        answer, writes = await _import(hass, dry_run=False)
    names = await _names(hass)
    assert _named(answer, names) == ANSWER
    assert json.dumps(_named(answer, names)) == json.dumps(ANSWER)
    assert _named(writes, names) == WRITES
    assert [[level, _named(message, names)] for level, message in _log(caplog)] == LOG


@pytest.mark.freeze_time(NOW)
async def test_the_import_leaves_the_same_behind(hass: HomeAssistant) -> None:
    await _fresh(hass)
    await _import(hass, dry_run=False)
    state = _named(_state(hass), await _names(hass))
    for part in STATE:
        assert state[part] == STATE[part], part
    # Dicts compare without their order; the tasks, the parts and the store's
    # rows are in the order the import made them.
    assert json.dumps(state) == json.dumps(STATE)


# ─── the shape of the code ───────────────────────────────────────────────────


def _functions(path: Path) -> dict[str, int]:
    """Every function and method of a module → the lines it spans."""
    tree = ast.parse(path.read_text(encoding="utf-8"))
    spans: dict[str, int] = {}

    def walk(node: ast.AST, prefix: str) -> None:
        for child in ast.iter_child_nodes(node):
            if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
                spans[prefix + child.name] = (child.end_lineno or child.lineno) - child.lineno + 1
                walk(child, f"{prefix}{child.name}.")
            elif isinstance(child, ast.ClassDef):
                walk(child, f"{prefix}{child.name}.")
            else:
                walk(child, prefix)

    walk(tree, "")
    return spans


def test_the_handler_is_a_short_sequence() -> None:
    assert _functions(_WEBSOCKET / "io.py")["ws_import_json"] < 100


def test_no_step_of_the_import_is_long() -> None:
    spans = _functions(_WEBSOCKET / "io_import.py")
    assert len(spans) > 20
    long = {name: lines for name, lines in spans.items() if lines > 130}
    assert not long, long
