"""Two changes to one task at the same moment lose nothing.

Completing, skipping, resetting and postponing each read the task, change
it and write it back. They run on one event loop, so they can only cross at
an ``await``. The rule that keeps them whole: **between reading the task
and writing it there is no await**. The read, the change and the write into
the Store's memory are one uninterrupted stretch; only then come the disk
write, the refresh and what follows a completion (photo, parts, message).

That rule is why the coordinator needs no lock around a change. A lock over
a whole completion would reach, through its spare parts, into the object
that owns a shared part, and two completions in two objects that use each
other's parts would wait for each other for good.

Held here: the rule itself, read from the source, and what it buys, with
two changes forced to cross at every await they have.
"""

from __future__ import annotations

import ast
import asyncio
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from .conftest import (
    TASK_ID_1,
    build_object_data,
    build_task_data,
    get_task_store_state,
    make_global_entry,
    make_object_entry,
    setup_integration,
)

COMPONENT = Path(__file__).parent.parent / "custom_components" / "maintenance_supporter"

# The changes to a task, and the calls that read it and write it.
MUTATIONS = (
    "complete_maintenance",
    "reset_maintenance",
    "skip_maintenance",
    "async_postpone_task",
    "async_add_trigger_history_entry",
    "async_restore_task_fields",
    "async_apply_suggested_interval",
)
READS = {"_get_merged_tasks_data", "merged_task"}
WRITES = {"_persist_dynamic_state", "_persist_and_signal_task_change", "write_task", "update_task_state"}


def _coordinator_functions() -> dict[str, ast.AsyncFunctionDef]:
    found: dict[str, ast.AsyncFunctionDef] = {}
    for path in sorted(COMPONENT.glob("coordinator*.py")):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if isinstance(node, ast.AsyncFunctionDef) and node.name in MUTATIONS:
                assert node.name not in found, f"{node.name} is defined twice"
                found[node.name] = node
    return found


def _called(node: ast.AST) -> str:
    if isinstance(node, ast.Call):
        return node.func.attr if isinstance(node.func, ast.Attribute) else getattr(node.func, "id", "")
    return ""


def _stretch(function: ast.AsyncFunctionDef) -> tuple[int, int]:
    """The lines from the last read of the task before its first write, to
    that write."""
    writes = sorted(node.lineno for node in ast.walk(function) if _called(node) in WRITES)
    assert writes, f"{function.name} writes nothing"
    first_write = writes[0]
    reads = [node.lineno for node in ast.walk(function) if _called(node) in READS and node.lineno < first_write]
    # A method that reads the entry directly reads from its first line on.
    return (max(reads) if reads else function.lineno), first_write


def test_every_mutation_is_found() -> None:
    assert set(_coordinator_functions()) == set(MUTATIONS)


@pytest.mark.parametrize("name", MUTATIONS)
def test_no_await_between_reading_a_task_and_writing_it(name: str) -> None:
    function = _coordinator_functions()[name]
    read, write = _stretch(function)
    assert read < write
    awaits = sorted(node.lineno for node in ast.walk(function) if isinstance(node, ast.Await) and read <= node.lineno < write)
    assert not awaits, (
        f"{name}: an await on line(s) {awaits} sits between reading the task (line {read}) and writing it "
        f"(line {write}). Another change to the same task can run there, and this one then writes over it."
    )


def test_the_coordinator_holds_no_lock() -> None:
    """Deliberately: see the module docstring. A lock added here needs the
    cross-object case thought through first."""
    for path in sorted(COMPONENT.glob("coordinator*.py")):
        text = path.read_text(encoding="utf-8")
        assert "asyncio.Lock(" not in text and "asyncio.Semaphore(" not in text, path.name


# ─── what the rule buys ──────────────────────────────────────────────────


async def _task(hass: HomeAssistant) -> MockConfigEntry:
    g = make_global_entry(hass)
    task = build_task_data(task_id=TASK_ID_1, name="Clean the filter", interval_days=30, last_performed="2026-01-01", object_id="pump")
    entry = make_object_entry(hass, tasks={TASK_ID_1: task}, name="Pump", uid="pump", object_data=build_object_data(name="Pump", object_id="pump"))
    await setup_integration(hass, g, entry)
    return entry


def _slow_disk(entry: MockConfigEntry, monkeypatch: pytest.MonkeyPatch) -> list[int]:
    """Every disk write and every refresh gives way to whatever else is
    waiting, several times: two changes started together cross wherever they
    can."""
    store, coordinator = entry.runtime_data.store, entry.runtime_data.coordinator
    crossings: list[int] = []
    real_save, real_refresh = store.async_save, coordinator.async_refresh_now

    async def save(*args: Any, **kwargs: Any) -> Any:
        for _ in range(5):
            await asyncio.sleep(0)
        crossings.append(1)
        return await real_save(*args, **kwargs)

    async def refresh(*args: Any, **kwargs: Any) -> Any:
        for _ in range(5):
            await asyncio.sleep(0)
        return await real_refresh(*args, **kwargs)

    monkeypatch.setattr(store, "async_save", save)
    monkeypatch.setattr(coordinator, "async_refresh_now", refresh)
    return crossings


def _history(hass: HomeAssistant, entry: MockConfigEntry) -> list[dict[str, Any]]:
    return list(get_task_store_state(hass, entry.entry_id, TASK_ID_1).get("history") or [])


async def test_a_completion_and_a_postponement_at_once(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    entry = await _task(hass)
    coordinator = entry.runtime_data.coordinator
    crossings = _slow_disk(entry, monkeypatch)
    day = dt_util.now().date() + timedelta(days=5)
    other = dt_util.now().date() + timedelta(days=9)
    await asyncio.gather(
        coordinator.async_postpone_task(TASK_ID_1, day),
        coordinator.async_add_trigger_history_entry(TASK_ID_1, trigger_value=4.2),
        coordinator.async_postpone_task(TASK_ID_1, other),
    )
    await hass.async_block_till_done()
    assert len(crossings) >= 2, "the changes did cross"
    state = get_task_store_state(hass, entry.entry_id, TASK_ID_1)
    assert state.get("due_override") == other.isoformat(), "the later postponement stands"
    assert [h["type"] for h in _history(hass, entry)] == ["triggered"], "the entry written in between is not written over"


async def test_a_skip_and_a_completion_at_once_keep_both_entries(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    entry = await _task(hass)
    coordinator = entry.runtime_data.coordinator
    _slow_disk(entry, monkeypatch)
    await asyncio.gather(
        coordinator.skip_maintenance(TASK_ID_1, reason="away"),
        coordinator.complete_maintenance(TASK_ID_1, notes="done after all"),
    )
    await hass.async_block_till_done()
    # A skip of a task that is already overdue is recorded as missed.
    kinds = sorted(str(h["type"]) for h in _history(hass, entry))
    assert len(kinds) == 2 and kinds[0] == "completed" and kinds[1] in ("missed", "skipped"), kinds
    notes = {str(h["type"]): h.get("notes") for h in _history(hass, entry)}
    assert notes["completed"] == "done after all"


async def test_many_changes_at_once_each_leave_their_entry(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    entry = await _task(hass)
    coordinator = entry.runtime_data.coordinator
    _slow_disk(entry, monkeypatch)
    await asyncio.gather(*(coordinator.async_add_trigger_history_entry(TASK_ID_1, trigger_value=float(n)) for n in range(12)))
    await coordinator.async_refresh_now()
    await hass.async_block_till_done()
    values = sorted(h["trigger_value"] for h in _history(hass, entry) if h["type"] == "triggered")
    assert values == [float(n) for n in range(12)]


async def test_a_reset_and_a_postponement_at_once(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    entry = await _task(hass)
    coordinator = entry.runtime_data.coordinator
    _slow_disk(entry, monkeypatch)
    today = dt_util.now().date()
    await asyncio.gather(
        coordinator.reset_maintenance(TASK_ID_1, date=today - timedelta(days=3)),
        coordinator.async_postpone_task(TASK_ID_1, today + timedelta(days=40)),
    )
    await hass.async_block_till_done()
    state = get_task_store_state(hass, entry.entry_id, TASK_ID_1)
    # Both are there: the reset's day, and the postponement made after it.
    assert state.get("last_performed") == (today - timedelta(days=3)).isoformat()
    assert state.get("due_override") == (today + timedelta(days=40)).isoformat()
