"""An import can be tried first (migration plan, phase 3).

An import creates object after object and cannot be taken back as a whole: a
file that fails halfway leaves the first half behind, and what it dropped on
the way is known only afterwards. ``dry_run`` goes through the file exactly
as the import does and answers what it would do.

What makes that answer worth anything is held here:

* it is the import's own answer: for a whole backup, and for a file with one
  broken field after the other (the corpus of test_import_fuzz), the dry run
  and the import that follows it say the same, object by object and warning
  by warning;
* it writes nothing: objects, settings and documents are as they were.
"""

from __future__ import annotations

import copy
import json
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import DOCUMENT_STORE_KEY, DOMAIN, GLOBAL_UNIQUE_ID, MAX_DOCS_PER_OBJECT
from custom_components.maintenance_supporter.websocket.io import ws_import_csv, ws_import_json

from .conftest import TASK_ID_1, build_task_data, call_ws_handler, make_global_entry, make_object_entry, make_ws_connection, setup_integration
from .test_import_fuzz import JUNK, _variants
from .test_migration_roundtrip import _export_all, _seed, _wipe_to_a_new_instance, global_entry  # global_entry: the fixture

pytestmark = pytest.mark.usefixtures("isolated_docs_dir")


async def _run(hass: HomeAssistant, content: str | dict[str, Any], *, dry_run: bool, csv: bool = False) -> dict[str, Any]:
    text = content if isinstance(content, str) else json.dumps(content)
    conn = make_ws_connection()
    msg = {"id": 5, "type": "x", "dry_run": dry_run, **({"csv_content": text} if csv else {"json_content": text})}
    await call_ws_handler(ws_import_csv if csv else ws_import_json, hass, conn, msg)
    await hass.async_block_till_done()
    assert not conn.send_error.called, conn.send_error.call_args
    answer: dict[str, Any] = conn.send_result.call_args[0][1]
    return answer


def _everything(hass: HomeAssistant) -> str:
    """All an import may write, as text: every entry of ours with its data
    and options (the settings are the main entry's), and the documents."""
    entries = sorted(
        ({"id": e.entry_id, "title": e.title, "unique_id": e.unique_id, "data": dict(e.data), "options": dict(e.options)} for e in hass.config_entries.async_entries(DOMAIN)),
        key=lambda e: e["id"],
    )
    store = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    return json.dumps({"entries": entries, "documents": store.documents, "blobs": store.blobs}, sort_keys=True, default=str)


def _said(answer: dict[str, Any]) -> dict[str, Any]:
    """An answer without what only one of the two runs has: the entry ids of
    the objects made, and the dry run's own two fields."""
    said = copy.deepcopy(answer)
    for info in said.get("imported") or []:
        info.pop("entry_id", None)
    said.pop("dry_run", None)
    said.pop("problems", None)
    return said


def _objects(hass: HomeAssistant) -> list[str]:
    return sorted(e.title for e in hass.config_entries.async_entries(DOMAIN) if e.unique_id != GLOBAL_UNIQUE_ID)


# ─── the answer is the import's own, and nothing is written ──────────────────


async def test_a_whole_backup_tried_first_says_what_the_import_then_does(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    people = await _seed(hass, global_entry)
    objects_json, settings_json, _archive = await _export_all(hass)
    await _wipe_to_a_new_instance(hass, global_entry, people)

    for content in (settings_json, objects_json):
        before = _everything(hass)
        tried = await _run(hass, content, dry_run=True)
        assert _everything(hass) == before, "the dry run wrote something"
        assert tried["dry_run"] is True
        assert all("entry_id" not in info for info in tried["imported"])
        done = await _run(hass, content, dry_run=False)
        assert "dry_run" not in done and "problems" not in done
        assert _said(tried) == _said(done)
        assert _everything(hass) != before
    # The seed is a real backup: several objects, a pair that shares a name
    # (an object and the one that replaced it), parents, shared parts.
    assert len(_objects(hass)) >= 5


@pytest.mark.parametrize("kind", sorted(JUNK))
async def test_a_file_with_one_broken_field_after_the_other(hass: HomeAssistant, global_entry: MockConfigEntry, kind: str) -> None:
    """Every field of an object, a task, a history entry, a part and a
    document holding a list, a mapping, a number or junk text: what the dry
    run reports as dropped, changed or refused is what the import reports."""
    people = await _seed(hass, global_entry)
    objects_json, _settings_json, _archive = await _export_all(hass)
    export = json.loads(objects_json)
    await _wipe_to_a_new_instance(hass, global_entry, people)

    variants = _variants(export, JUNK[kind], kind)
    assert len(variants) > 80
    payload = {**export, "objects": variants}
    before = _everything(hass)
    tried = await _run(hass, payload, dry_run=True)
    assert _everything(hass) == before, "the dry run wrote something"
    done = await _run(hass, payload, dry_run=False)

    assert tried["created"] == done["created"] and tried.get("errors") == done.get("errors")
    by_name = {info["name"]: info.get("warnings") for info in done["imported"]}
    differ = {info["name"]: (info.get("warnings"), by_name.get(info["name"])) for info in tried["imported"] if info.get("warnings") != by_name.get(info["name"])}
    assert not differ, differ
    assert _said(tried) == _said(done)
    # And it had something to say: fields were dropped and named.
    assert sum(len(info.get("warnings") or []) for info in tried["imported"]) >= 15


# ─── what the dry run has to know about the objects it would have made ───────


def _obj(name: str, entry_id: str = "", **extra: Any) -> dict[str, Any]:
    entry: dict[str, Any] = {"object": {"name": name, **extra.pop("object", {})}, "tasks": [{"id": f"t-{name}", "name": "Check"}], **extra}
    if entry_id:
        entry["entry_id"] = entry_id
    return entry


async def _fresh(hass: HomeAssistant) -> None:
    await setup_integration(hass, make_global_entry(hass))


async def _both(hass: HomeAssistant, payload: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    before = _everything(hass)
    tried = await _run(hass, payload, dry_run=True)
    assert _everything(hass) == before, "the dry run wrote something"
    done = await _run(hass, payload, dry_run=False)
    assert _said(tried) == _said(done)
    return tried, done


async def test_a_name_that_is_taken_here(hass: HomeAssistant) -> None:
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data()}, name="Boiler", uid="dry-taken")
    await setup_integration(hass, make_global_entry(hass), obj)
    tried, _done = await _both(hass, {"objects": [_obj("boiler"), _obj("Pump")]})
    assert tried["created"] == 1 and tried["total"] == 2
    assert tried["errors"] == [{"name": "boiler", "reason": "already_configured"}]
    assert tried["problems"] == [{"path": "objects[0]", "object": "boiler", "severity": "error", "reason": "already_configured"}]
    assert tried["imported"] == [{"name": "Pump", "task_count": 1}]


async def test_a_name_twice_in_one_file(hass: HomeAssistant) -> None:
    """The second is refused by the first, which a real run has created by
    then; and the link of a third object to the second lands on the first."""
    await _fresh(hass)
    payload = {
        "objects": [
            {**_obj("Shelf", "old-a"), "parts": [{"id": "p1", "name": "Filter"}]},
            {**_obj("shelf", "old-b"), "parts": [{"id": "p9", "name": "Filter"}]},
            {
                "entry_id": "old-c",
                "object": {"name": "Pump", "parent_entry_id": "old-b"},
                "tasks": [{"id": "t1", "name": "Swap", "consumes_parts": [{"entry_id": "old-b", "part_id": "p9", "quantity": 1}]}],
            },
        ]
    }
    tried, done = await _both(hass, payload)
    assert tried["created"] == 2
    assert tried["errors"] == [{"name": "shelf", "reason": "already_configured"}]
    # No warning about a lost link: it was kept, on the object of that name.
    assert tried["imported"] == [{"name": "Shelf", "task_count": 1}, {"name": "Pump", "task_count": 1}]
    pump = next(e for e in hass.config_entries.async_entries(DOMAIN) if e.title == "Pump")
    shelf = next(e for e in hass.config_entries.async_entries(DOMAIN) if e.title == "Shelf")
    assert pump.data["object"]["parent_entry_id"] == shelf.entry_id
    assert done["created"] == 2


async def test_an_object_and_the_one_that_replaced_it_share_a_name(hass: HomeAssistant) -> None:
    await _fresh(hass)
    payload = {
        "objects": [
            {"entry_id": "new", "object": {"name": "Washer", "predecessor_entry_id": "old"}, "tasks": [{"id": "t2", "name": "Clean"}]},
            {"entry_id": "old", "object": {"name": "Washer", "archived_at": "2026-01-02T03:04:05+00:00", "replaced_by_entry_id": "new"}, "tasks": [{"id": "t1", "name": "Clean"}]},
        ]
    }
    tried, _done = await _both(hass, payload)
    assert tried["created"] == 2 and "errors" not in tried
    assert tried["problems"] == []
    # A third of that name is refused by both runs.
    again, _ = await _both(hass, {"objects": [_obj("Washer")]})
    assert again["created"] == 0 and again["errors"][0]["reason"] == "already_configured"


async def test_a_reference_to_an_object_that_is_not_made(hass: HomeAssistant) -> None:
    """A child whose parent is refused, and is nowhere here: the dry run
    names the lost link as the import does (it is found at the very end,
    when every object of the file has had its turn)."""
    await _fresh(hass)
    payload = {
        "objects": [
            {"entry_id": "child", "object": {"name": "Pump", "parent_entry_id": "parent"}, "tasks": [{"id": "t1", "name": "Check"}]},
            {"entry_id": "parent", "object": {"name": 7}, "tasks": []},
        ]
    }
    tried, _done = await _both(hass, payload)
    assert tried["created"] == 1
    assert tried["errors"] == [{"name": "object 2", "reason": "missing name"}]
    warnings = tried["imported"][0]["warnings"]
    assert len(warnings) == 1 and "was not imported" in warnings[0]
    assert tried["problems"] == [
        {"path": "objects[0].object.parent_entry_id", "object": "Pump", "severity": "warning", "reason": warnings[0]},
        {"path": "objects[1].object.name", "object": "object 2", "severity": "error", "reason": "missing name"},
    ]


async def test_an_nfc_tag_two_objects_of_the_file_carry(hass: HomeAssistant) -> None:
    await _fresh(hass)
    payload = {
        "objects": [
            {"object": {"name": "Pump"}, "tasks": [{"id": "t1", "name": "Oil", "nfc_tag_id": "tag-1"}]},
            {"object": {"name": "Fan"}, "tasks": [{"id": "t2", "name": "Dust", "nfc_tag_id": "tag-1"}]},
            # A task that takes no scan hands its tag over: no warning.
            {"object": {"name": "Old fan", "archived_at": "2026-01-02T03:04:05+00:00"}, "tasks": [{"id": "t3", "name": "Dust", "nfc_tag_id": "tag-2"}]},
            {"object": {"name": "New fan"}, "tasks": [{"id": "t4", "name": "Dust", "nfc_tag_id": "tag-2"}]},
        ]
    }
    tried, _done = await _both(hass, payload)
    assert tried["created"] == 4
    assert [info.get("warnings") for info in tried["imported"]] == [
        None,
        ["NFC tag 'tag-1' is already linked to task 'Oil' on object 'Pump'"],
        None,
        None,
    ]


async def test_two_battery_fleets_in_one_file(hass: HomeAssistant) -> None:
    """There is one fleet: the second arrives as a plain object, in both."""
    await _fresh(hass)
    payload = {
        "objects": [
            {"object": {"name": "Batteries", "battery_fleet": True}, "tasks": [{"id": "t1", "name": "Replace", "battery_fleet_task": True}], "parts": [{"id": "batt_aa", "name": "AA"}]},
            {"object": {"name": "More batteries", "battery_fleet": True}, "tasks": [{"id": "t2", "name": "Replace", "battery_fleet_task": True}], "parts": [{"id": "batt_aa", "name": "AA"}]},
        ]
    }
    tried, _done = await _both(hass, payload)
    assert tried["created"] == 2
    fleets = [e.title for e in hass.config_entries.async_entries(DOMAIN) if (e.data.get("object") or {}).get("battery_fleet")]
    assert fleets == ["Batteries"]


async def test_more_documents_than_an_object_holds(hass: HomeAssistant) -> None:
    await _fresh(hass)
    links = [{"id": f"d{n}", "kind": "weblink", "url": f"https://example.com/{n}", "title": f"Manual {n}"} for n in range(MAX_DOCS_PER_OBJECT + 3)]
    # A completion's photo keeps its task and does not count; one of a task
    # the file does not have is a document like any other.
    photos = [
        {"id": "ph1", "kind": "weblink", "url": "https://example.com/p1", "title": "p1", "tags": ["photo"], "task_ids": ["t-Boiler"]},
        {"id": "ph2", "kind": "weblink", "url": "https://example.com/p2", "title": "p2", "tags": ["photo"], "task_ids": ["gone"]},
    ]
    tried, done = await _both(hass, {"objects": [{**_obj("Boiler"), "documents": photos + links}]})
    expected = f"documents: 4 left out, an object takes at most {MAX_DOCS_PER_OBJECT}"
    assert tried["imported"][0]["warnings"] == [expected] == done["imported"][0]["warnings"]
    assert tried["problems"] == [{"path": "objects[0].documents", "object": "Boiler", "severity": "warning", "reason": expected}]


async def test_each_finding_names_the_field_of_the_file(hass: HomeAssistant) -> None:
    """``objects[n]`` and below it the task, the part and the field, counted
    from 0 as the file has them: also past entries the import takes nothing
    of, and for two tasks of one name that get the same sentence."""
    await _fresh(hass)
    payload = {
        "objects": [
            "no object at all",
            {"object": ["no mapping"]},
            {
                "object": {"name": "Pump", "installation_date": "31.02.2026", "warranty_expiry": "not a day"},
                "parts": [{"id": "p0", "name": "Seal"}, {"id": "p1", "name": "Filter", "reorder_threshold": "many"}],
                "tasks": [
                    "junk",
                    {"name": ""},
                    {"id": "t2", "name": "Oil", "trigger_config": "none", "entity_slug": "Öl / Wechsel", "nfc_tag_id": "tag-9"},
                    {"id": "t3", "name": "Oil", "trigger_config": 5, "due_date": "soon", "responsible_user_id": ["x"]},
                    {"id": "t4", "name": "Grease", "last_performed": "2999-01-01", "consumes_parts": [{"entry_id": "nowhere", "part_id": "p"}]},
                ],
            },
            {"object": {"name": "Fan"}, "tasks": [{"id": "t5", "name": "Dust", "nfc_tag_id": "tag-9"}]},
        ]
    }
    tried, _done = await _both(hass, payload)
    assert tried["created"] == 2
    found = {(p["path"], p["severity"]) for p in tried["problems"]}
    assert {
        ("objects[0]", "error"),
        ("objects[1].object", "error"),
        ("objects[2].object.installation_date", "warning"),
        ("objects[2].object.warranty_expiry", "warning"),
        ("objects[2].tasks[2].trigger_config", "warning"),
        ("objects[2].tasks[2].entity_slug", "warning"),
        ("objects[2].tasks[3].trigger_config", "warning"),
        ("objects[2].tasks[3].due_date", "warning"),
        ("objects[2].tasks[3].responsible_user_id", "warning"),
        ("objects[2].tasks[4].last_performed", "warning"),
        ("objects[2].tasks[4].consumes_parts", "warning"),
        ("objects[3].tasks[0].nfc_tag_id", "warning"),
    } <= found, sorted(found)
    # In the order of the file, and every warning of the answer is in it.
    assert [p["path"].split("]")[0] for p in tried["problems"]] == sorted(p["path"].split("]")[0] for p in tried["problems"])
    assert sum(len(info.get("warnings") or []) for info in tried["imported"]) == sum(p["severity"] == "warning" for p in tried["problems"])
    assert len(tried.get("errors") or []) == sum(p["severity"] == "error" for p in tried["problems"])
    # The two tasks named Oil got the same sentence, each its own place.
    same = [p["path"] for p in tried["problems"] if p["reason"] == "Oil: trigger dropped — not a mapping"]
    assert same == ["objects[2].tasks[2].trigger_config", "objects[2].tasks[3].trigger_config"]
    assert all(set(p) == {"path", "object", "severity", "reason"} for p in tried["problems"])


async def test_a_part_that_is_dropped_is_named_by_its_place(hass: HomeAssistant) -> None:
    await _fresh(hass)
    payload = {"objects": [{"object": {"name": "Pump"}, "parts": [{"id": "p0", "name": "Seal"}, {"id": "p1", "name": "x" * 300}], "tasks": []}]}
    tried, _done = await _both(hass, payload)
    dropped = [p for p in tried["problems"] if p["path"] == "objects[0].parts[1]"]
    assert len(dropped) == 1 and dropped[0]["severity"] == "warning" and "dropped" in dropped[0]["reason"]


async def test_the_settings_are_named_and_not_stored(hass: HomeAssistant) -> None:
    await _fresh(hass)
    payload = {"global_settings": {"default_warning_days": 9, "vacation_buffer_days": 3, "no_such_setting": 1}}
    before = _everything(hass)
    tried = await _run(hass, payload, dry_run=True)
    assert _everything(hass) == before
    assert tried == {"imported": [], "total": 0, "created": 0, "settings_applied": ["default_warning_days", "vacation_buffer_days"], "dry_run": True, "problems": []}
    done = await _run(hass, payload, dry_run=False)
    assert _said(done) == _said(tried)
    assert _everything(hass) != before


async def test_a_file_that_is_refused_whole_is_refused_the_same(hass: HomeAssistant) -> None:
    await _fresh(hass)
    for content, code in (("{not json", "invalid_format"), ('{"nothing": 1}', "invalid_format"), ('{"objects": []}', "empty"), ('{"objects": 5}', "invalid_format")):
        codes = []
        for dry_run in (True, False):
            conn = make_ws_connection()
            await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": "x", "json_content": content, "dry_run": dry_run})
            assert not conn.send_result.called
            codes.append(conn.send_error.call_args[0][1])
        assert codes == [code, code], content


async def test_an_import_without_the_field_is_an_import(hass: HomeAssistant) -> None:
    """The handlers are also called without the schema's default: only a
    plain ``True`` is a dry run."""
    await _fresh(hass)
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": "x", "json_content": json.dumps({"objects": [_obj("Pump")]})})
    await hass.async_block_till_done()
    assert "dry_run" not in conn.send_result.call_args[0][1]
    assert _objects(hass) == ["Pump"]
    for handler in (ws_import_json, ws_import_csv):
        schema: Any = handler._ws_schema  # type: ignore[attr-defined]
        field = "json_content" if handler is ws_import_json else "csv_content"
        assert schema({"id": 1, "type": handler._ws_command, field: "x"})["dry_run"] is False  # type: ignore[attr-defined]
        assert schema({"id": 1, "type": handler._ws_command, field: "x", "dry_run": True})["dry_run"] is True  # type: ignore[attr-defined]
        with pytest.raises(Exception, match="dry_run"):
            schema({"id": 1, "type": handler._ws_command, field: "x", "dry_run": "yes"})  # type: ignore[attr-defined]


# ─── CSV ─────────────────────────────────────────────────────────────────────


async def test_a_csv_tried_first_says_what_the_import_then_does(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    from custom_components.maintenance_supporter.websocket.io import ws_export_csv

    people = await _seed(hass, global_entry)
    conn = make_ws_connection()
    await call_ws_handler(ws_export_csv, hass, conn, {"id": 1, "type": "maintenance_supporter/csv/export"})
    csv_text = conn.send_result.call_args[0][1]["csv"]
    kept = _objects(hass)[0]
    await _wipe_to_a_new_instance(hass, global_entry, people)
    # One of the names is taken here: refused by both.
    taken = make_object_entry(hass, tasks={TASK_ID_1: build_task_data()}, name=kept, uid="dry-csv-taken")
    await hass.config_entries.async_setup(taken.entry_id)
    await hass.async_block_till_done()

    before = _everything(hass)
    tried = await _run(hass, csv_text, dry_run=True, csv=True)
    assert _everything(hass) == before, "the dry run wrote something"
    assert tried["dry_run"] is True and all("entry_id" not in info for info in tried["imported"])
    done = await _run(hass, csv_text, dry_run=False, csv=True)
    assert _said(tried) == _said(done)
    assert tried["created"] >= 4
    assert {"name": kept, "reason": "already_configured"} in tried["errors"]
    assert [p for p in tried["problems"] if p["severity"] == "error"][0]["reason"] == "already_configured"
    assert all(p["path"].startswith("objects[") for p in tried["problems"])


async def test_the_people_nobody_here_matches_are_named_by_a_dry_run_too(hass: HomeAssistant) -> None:
    await _fresh(hass)
    payload = {
        "users": {"u-gone": "Nobody Of That Name"},
        "objects": [{"object": {"name": "Pump"}, "tasks": [{"id": "t1", "name": "Oil", "interval_days": 30, "responsible_user_id": "u-gone"}]}],
    }
    tried, done = await _both(hass, payload)
    assert tried["unmatched_users"] == done["unmatched_users"] == ["Nobody Of That Name"]


def test_what_is_no_task_and_no_part_is_passed_over_when_an_object_is_shaped() -> None:
    """The flow step and a dry run shape an object's tasks and parts with
    the same helper: an entry that is no mapping stays as it is (the flow
    refuses it later, as before), a part that does not hold is left out."""
    from custom_components.maintenance_supporter.const import CONF_TASKS
    from custom_components.maintenance_supporter.helpers.new_object_payload import shaped_tasks_and_parts

    tasks, parts = shaped_tasks_and_parts(
        {CONF_TASKS: {"a": "junk", "b": {"name": "Oil", "interval_days": 30}}, "parts": {"p0": {"name": ""}, "p1": "junk", "p2": {"name": "Seal"}}},
        "2026-12-09",
    )
    assert tasks["a"] == "junk" and tasks["b"]["created_at"] == "2026-12-09"
    assert list(parts) == ["p2"] and parts["p2"]["name"] == "Seal"
