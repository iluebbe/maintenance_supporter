"""The changes a user can make are written once (``domain/``).

A WebSocket command and an action of the same name used to be two
implementations that agreed by care. ``domain/`` holds the change itself:
the surfaces parse and check who is asking, and hand over.

Held here:

* a refusal is one object that both surfaces can report: a short code and
  an English text for the panel, a translation for both;
* the domain functions know no surface (no connection, no message id, no
  service call), and the surfaces hold no copy of their rules;
* the number of places where a surface writes a config entry itself only
  goes down.
"""

from __future__ import annotations

import ast
import json
from datetime import date, datetime, timedelta
from pathlib import Path
from unittest.mock import MagicMock

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.util import dt as dt_util

from custom_components.maintenance_supporter.const import CONF_OBJECT, CONF_TASKS, DOMAIN
from custom_components.maintenance_supporter.domain import objects as domain_objects
from custom_components.maintenance_supporter.domain import tasks as domain_tasks
from custom_components.maintenance_supporter.domain import vacation as domain_vacation
from custom_components.maintenance_supporter.domain.errors import DomainError, parse_day, pause_until
from custom_components.maintenance_supporter.helpers.ws_errors import send_domain_error

from .conftest import (
    TASK_ID_1,
    build_object_data,
    build_task_data,
    make_global_entry,
    make_object_entry,
    setup_integration,
)

COMPONENT = Path(__file__).parent.parent / "custom_components" / "maintenance_supporter"
DOMAIN_DIR = COMPONENT / "domain"
SURFACES = [COMPONENT / "services.py", *sorted((COMPONENT / "websocket").glob("*.py"))]


# ─── a refusal ───────────────────────────────────────────────────────────


def test_a_refusal_is_the_users_mistake_and_carries_a_code() -> None:
    err = DomainError("already_paused", "Task already paused", translation_key="already_paused")
    assert isinstance(err, ServiceValidationError) and isinstance(err, HomeAssistantError)
    assert (err.code, err.message, str(err)) == ("already_paused", "Task already paused", "Task already paused")
    assert (err.translation_domain, err.translation_key) == (DOMAIN, "already_paused")

    plain = DomainError("invalid_device", "No HA device 'x'")
    assert plain.translation_key is None and plain.translation_domain is None, "no key, no half translation"
    assert str(plain) == "No HA device 'x'"


def test_a_command_reports_a_refusal_with_its_code_and_translation() -> None:
    conn = MagicMock()
    send_domain_error(conn, 7, DomainError("invalid_date", "until must be a future date", translation_key="until_in_past"))
    args, kwargs = conn.send_error.call_args
    assert args[:3] == (7, "invalid_date", "until must be a future date")
    assert kwargs["translation_key"] == "until_in_past" and kwargs["translation_domain"] == DOMAIN

    conn = MagicMock()
    send_domain_error(conn, 8, DomainError("invalid_parent", "Parent chain would form a cycle"))
    assert conn.send_error.call_args.args == (8, "invalid_parent", "Parent chain would form a cycle")
    assert not conn.send_error.call_args.kwargs, "no translation named where there is none"


def test_every_translation_key_of_a_refusal_exists() -> None:
    """A key that ``strings.json`` does not have shows as the bare key."""
    known = set(json.loads((COMPONENT / "strings.json").read_text(encoding="utf-8"))["exceptions"])
    used: set[str] = set()
    for path in DOMAIN_DIR.glob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if isinstance(node, ast.Call) and getattr(node.func, "id", "") == "DomainError":
                for keyword in node.keywords:
                    if keyword.arg == "translation_key":
                        assert isinstance(keyword.value, ast.Constant), f"{path.name}: a computed key cannot be checked"
                        used.add(str(keyword.value.value))
    assert used, "the domain raises translated refusals"
    assert used <= known, sorted(used - known)


@pytest.mark.parametrize("key", ["already_paused", "not_paused"])
def test_the_pause_refusals_are_translated_everywhere(key: str) -> None:
    english = json.loads((COMPONENT / "strings.json").read_text(encoding="utf-8"))["exceptions"][key]["message"]
    for path in sorted((COMPONENT / "translations").glob("*.json")):
        message = json.loads(path.read_text(encoding="utf-8"))["exceptions"][key]["message"]
        assert message.strip()
        if path.stem != "en":
            assert message != english, f"{path.stem}: {key} is not translated"


# ─── days ────────────────────────────────────────────────────────────────


def test_a_day_is_text_or_a_date_and_nothing_else() -> None:
    assert parse_day("2026-03-04", field="until") == date(2026, 3, 4)
    assert parse_day(date(2026, 3, 4), field="until") == date(2026, 3, 4), "an action hands over a date"
    for bad in ("04.03.2026", "", None, 20260304, datetime(2026, 3, 4, 12, 0), "2026-02-30"):
        with pytest.raises(DomainError) as err:
            parse_day(bad, field="start")
        assert err.value.code == "invalid_date" and "start" in err.value.message
    with pytest.raises(DomainError) as err:
        parse_day("x", field="due_date", code="invalid_format")
    assert err.value.code == "invalid_format", "the caller's code"


async def test_a_day_that_must_not_be_ahead(hass: HomeAssistant) -> None:
    today = dt_util.now().date()
    assert parse_day(today.isoformat(), field="date", not_future=True) == today
    with pytest.raises(DomainError) as err:
        parse_day((today + timedelta(days=1)).isoformat(), field="date", not_future=True)
    assert (err.value.code, err.value.translation_key) == ("invalid_date", "date_in_future")


async def test_a_pause_ends_on_a_day_ahead_or_never(hass: HomeAssistant) -> None:
    today = dt_util.now().date()
    assert pause_until(None) is None and pause_until("") is None
    assert pause_until((today + timedelta(days=1)).isoformat()) == (today + timedelta(days=1)).isoformat()
    assert pause_until(today + timedelta(days=9)) == (today + timedelta(days=9)).isoformat()
    for not_ahead in (today, today - timedelta(days=3)):
        with pytest.raises(DomainError) as err:
            pause_until(not_ahead.isoformat())
        assert (err.value.code, err.value.translation_key) == ("invalid_date", "until_in_past")


# ─── the functions themselves, with no surface around them ───────────────


async def _object(hass: HomeAssistant, name: str = "Pool pump", uid: str = "pool_pump") -> object:
    g = make_global_entry(hass) if not hass.config_entries.async_entries(DOMAIN) else None
    task = build_task_data(task_id=TASK_ID_1, name="Clean the filter", last_performed="2026-01-01", object_id=uid)
    entry = make_object_entry(hass, tasks={TASK_ID_1: task}, name=name, uid=uid, object_data=build_object_data(name=name, object_id=uid))
    if g is not None:
        await setup_integration(hass, g, entry)
    else:
        await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


async def test_an_object_is_found_by_its_entry_id_only(hass: HomeAssistant) -> None:
    entry = await _object(hass)
    assert domain_objects.object_entry(hass, entry.entry_id) is entry  # type: ignore[attr-defined]
    global_entry = next(e for e in hass.config_entries.async_entries(DOMAIN) if CONF_OBJECT not in e.data)
    for wrong in ("nope", global_entry.entry_id):
        with pytest.raises(DomainError) as err:
            domain_objects.object_entry(hass, wrong)
        assert (err.value.code, err.value.translation_key) == ("not_found", "object_not_found")
        assert err.value.translation_placeholders == {"entry_id": wrong}


async def test_pausing_refuses_before_it_writes(hass: HomeAssistant) -> None:
    entry = await _object(hass)
    today = dt_util.now().date()
    with pytest.raises(DomainError):
        await domain_objects.async_pause_object(hass, entry, today.isoformat())  # type: ignore[arg-type]
    with pytest.raises(DomainError):
        await domain_tasks.async_pause_task(hass, entry, TASK_ID_1, today.isoformat())  # type: ignore[arg-type]
    live = hass.config_entries.async_get_entry(entry.entry_id)  # type: ignore[attr-defined]
    assert live is not None
    assert live.data[CONF_OBJECT].get("paused_at") is None and "paused_at" not in live.data[CONF_TASKS][TASK_ID_1]
    with pytest.raises(DomainError) as err:
        await domain_tasks.async_pause_task(hass, live, "no_such_task")
    assert err.value.code == "not_found"


async def test_what_is_archived_cannot_be_paused(hass: HomeAssistant) -> None:
    """Archived wins: a pause on top would be a state no view shows, and the
    resume after it would restart cycles of something that is retired."""
    entry = await _object(hass)
    stamp = dt_util.now().isoformat()

    data = dict(entry.data)
    data[CONF_TASKS] = {tid: ({**task, "archived_at": stamp} if tid == TASK_ID_1 else task) for tid, task in data[CONF_TASKS].items()}
    hass.config_entries.async_update_entry(entry, data=data)
    with pytest.raises(DomainError) as refused:
        await domain_tasks.async_pause_task(hass, entry, TASK_ID_1)
    assert (refused.value.code, refused.value.translation_key) == ("archived", "archived_task_cannot_pause")
    assert "paused_at" not in entry.data[CONF_TASKS][TASK_ID_1]

    data = dict(entry.data)
    data[CONF_OBJECT] = {**data[CONF_OBJECT], "archived_at": stamp}
    hass.config_entries.async_update_entry(entry, data=data)
    with pytest.raises(DomainError) as refused:
        await domain_objects.async_pause_object(hass, entry)
    assert (refused.value.code, refused.value.translation_key) == ("archived", "archived_cannot_pause")
    assert entry.data[CONF_OBJECT].get("paused_at") is None


async def test_a_pause_reports_what_it_stored(hass: HomeAssistant) -> None:
    entry = await _object(hass)
    day = (dt_util.now().date() + timedelta(days=14)).isoformat()
    paused = await domain_objects.async_pause_object(hass, entry, day)  # type: ignore[arg-type]
    await hass.async_block_till_done()
    live = hass.config_entries.async_get_entry(entry.entry_id)  # type: ignore[attr-defined]
    assert live is not None
    assert paused == {"paused_at": live.data[CONF_OBJECT]["paused_at"], "paused_until": day}
    open_ended = await domain_tasks.async_pause_task(hass, live, TASK_ID_1)
    await hass.async_block_till_done()
    assert open_ended["paused_until"] is None and open_ended["paused_at"]


async def test_the_vacation_refuses_a_day_too_far_out(hass: HomeAssistant) -> None:
    await _object(hass)
    far = (dt_util.now().date() + timedelta(days=5000)).isoformat()
    with pytest.raises(DomainError) as err:
        domain_vacation.update_vacation(hass, {"end": far})
    assert err.value.code == "invalid_range"
    with pytest.raises(DomainError) as err:
        domain_vacation.update_vacation(hass, {"start": "soon"})
    assert err.value.code == "invalid_date"


async def test_ending_the_vacation_closes_one_that_had_begun(hass: HomeAssistant) -> None:
    await _object(hass)
    today = dt_util.now().date()
    global_entry = next(e for e in hass.config_entries.async_entries(DOMAIN) if CONF_OBJECT not in e.data)
    domain_vacation.update_vacation(hass, {"enabled": True, "start": (today - timedelta(days=2)).isoformat(), "end": (today + timedelta(days=5)).isoformat()})
    domain_vacation.end_vacation_now(hass)
    assert global_entry.options["vacation_enabled"] is False and global_entry.options["vacation_end"] == today.isoformat()
    # One that has not begun keeps its days for later.
    ahead = (today + timedelta(days=5)).isoformat()
    domain_vacation.update_vacation(hass, {"enabled": True, "start": ahead, "end": (today + timedelta(days=9)).isoformat()})
    domain_vacation.end_vacation_now(hass)
    assert global_entry.options["vacation_start"] == ahead and global_entry.options["vacation_end"] == (today + timedelta(days=9)).isoformat()


# ─── the domain knows no surface, the surfaces hold no copy ──────────────


def test_the_domain_knows_no_connection_and_no_service_call() -> None:
    forbidden = {"connection", "msg", "call", "ActiveConnection", "ServiceCall", "websocket_api", "send_error", "send_result"}
    for path in sorted(DOMAIN_DIR.glob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        names = {node.id for node in ast.walk(tree) if isinstance(node, ast.Name)}
        names |= {node.attr for node in ast.walk(tree) if isinstance(node, ast.Attribute)}
        names |= {arg.arg for node in ast.walk(tree) if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) for arg in node.args.args}
        assert not names & forbidden, f"{path.name}: {sorted(names & forbidden)}"


def test_the_rules_of_a_pause_are_written_once() -> None:
    """The texts of the refusals are in ``domain/`` and nowhere in a surface."""
    marks = ("An archived object cannot be paused", "An archived task cannot be paused", "Object already paused", "Task already paused", "Object is not paused", "Task is not paused", "must be a future date", "Parent chain would form a cycle")
    for mark in marks:
        homes = [path.name for path in DOMAIN_DIR.glob("*.py") if mark in path.read_text(encoding="utf-8")]
        assert len(homes) == 1, f"{mark!r}: {homes}"
        copies = [path.name for path in SURFACES if mark in path.read_text(encoding="utf-8")]
        assert not copies, f"{mark!r} is spelled out again in {copies}"


# Where a surface writes a config entry itself, by file. The number only
# goes down: a new change belongs in ``domain/`` (or one of the older homes
# its docstring names), and a surface that is moved there lowers its count
# here. Raising a count needs a reason in the commit.
_DIRECT_ENTRY_WRITES = {
    "services.py": 0,
    "__init__.py": 1,
    "adopt_batch.py": 0,
    "analysis.py": 0,
    "app.py": 0,
    "battery_fleet.py": 0,
    "dashboard.py": 0,
    "documents.py": 0,
    "groups.py": 0,
    "integration_setups.py": 1,
    "io.py": 2,
    "objects.py": 3,
    "parts.py": 2,
    "print_pages.py": 0,
    "problem_sensors.py": 1,
    "reference_numbers.py": 0,
    "saved_views.py": 0,
    "tags.py": 0,
    "tasks.py": 0,
    "tasks_actions.py": 0,
    "tasks_bulk.py": 0,
    "tasks_crud.py": 0,
    "tasks_history.py": 0,
    "tasks_lifecycle.py": 0,
    "tasks_validation.py": 0,
    "template_updates.py": 1,
    "users.py": 0,
    "vacation.py": 0,
}


def _entry_writes(path: Path) -> int:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    return sum(1 for node in ast.walk(tree) if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr == "async_update_entry")


def test_the_surfaces_write_entries_themselves_no_more_than_before() -> None:
    found = {path.name: _entry_writes(path) for path in SURFACES}
    more = {name: (count, _DIRECT_ENTRY_WRITES.get(name, 0)) for name, count in found.items() if count > _DIRECT_ENTRY_WRITES.get(name, 0)}
    assert not more, f"a surface writes a config entry itself (found, allowed): {more}"
    fewer = {name: (found.get(name, 0), allowed) for name, allowed in _DIRECT_ENTRY_WRITES.items() if found.get(name, 0) < allowed}
    assert not fewer, f"lower the count, so it cannot come back (found, allowed): {fewer}"


def test_the_moved_commands_write_nothing_themselves() -> None:
    """Object update, delete, pause and resume, task pause and resume, the
    vacation: their handlers only hand over."""
    writes = {"async_update_entry", "async_reload", "async_schedule_reload", "async_remove", "async_save", "write_task"}
    moved = {
        "objects.py": {"ws_update_object", "ws_delete_object", "ws_pause_object", "ws_resume_object"},
        "tasks_lifecycle.py": {"ws_pause_task", "ws_resume_task"},
        "tasks_actions.py": {"ws_snooze_task"},
        "vacation.py": {"ws_vacation_update", "ws_vacation_end_now"},
    }
    for name, handlers in moved.items():
        tree = ast.parse((COMPONENT / "websocket" / name).read_text(encoding="utf-8"))
        seen = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.AsyncFunctionDef) and node.name in handlers:
                seen.add(node.name)
                for call in ast.walk(node):
                    if isinstance(call, ast.Call) and isinstance(call.func, ast.Attribute):
                        assert call.func.attr not in writes, f"{node.name} calls {call.func.attr} itself"
                assert node.end_lineno is not None and node.end_lineno - node.lineno < 30, f"{node.name} grew past a hand-over"
        assert seen == handlers, f"{name}: {sorted(handlers - seen)}"
