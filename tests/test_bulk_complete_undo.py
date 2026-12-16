"""The panel's bulk Complete can be taken back (browser walkthrough 2026-12-13).

Its toast said "3 tasks completed" and offered nothing, while a single
Complete, bulk labels and bulk archive all offer Undo. The undo record is
one level per person, so the rows of a bulk run share a ``batch`` mark:
``task/complete`` keeps a marked row with the run's others, and ``task/undo``
with the mark takes one of them back. The single Undo and the voice keep
their one level.
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import pytest
import voluptuous as vol
from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import DOMAIN, GLOBAL_UNIQUE_ID, HistoryEntryType
from custom_components.maintenance_supporter.helpers import voice_undo
from custom_components.maintenance_supporter.websocket.tasks import ws_complete_task, ws_undo_completion
from tests.conftest import (
    TASK_ID_1,
    TASK_ID_2,
    assert_ws_error,
    assert_ws_success,
    build_global_entry_data,
    build_object_data,
    build_object_entry_data,
    build_task_data,
    call_ws_handler,
    make_ws_connection,
    setup_integration,
)

RUN = "run-1"


@pytest.fixture
def global_entry(hass: HomeAssistant) -> MockConfigEntry:
    entry = MockConfigEntry(
        version=1,
        minor_version=1,
        domain=DOMAIN,
        title="Maintenance Supporter",
        data=build_global_entry_data(),
        source="user",
        unique_id=GLOBAL_UNIQUE_ID,
    )
    entry.add_to_hass(hass)
    return entry


def _object(*, both_use_the_part: bool = False) -> MockConfigEntry:
    last = (dt_util.now() - timedelta(days=40)).date().isoformat()
    first = build_task_data(last_performed=last)
    first["consumes_parts"] = [{"part_id": "p_filter", "quantity": 2}]
    second = build_task_data(task_id=TASK_ID_2, name="Descale", last_performed=last)
    if both_use_the_part:
        second["consumes_parts"] = [{"part_id": "p_filter", "quantity": 2}]
    data = build_object_entry_data(object_data=build_object_data(name="Water softener"), tasks={TASK_ID_1: first, TASK_ID_2: second})
    data["parts"] = {"p_filter": {"id": "p_filter", "name": "Water filter", "unit": "pcs", "auto_buy_task": False}}
    return MockConfigEntry(
        version=1, minor_version=4, domain=DOMAIN, title="Water softener", data=data, source="user", unique_id="ms_bulk_undo_obj"
    )


async def _setup(hass: HomeAssistant, global_entry: MockConfigEntry, obj: MockConfigEntry) -> Any:
    obj.add_to_hass(hass)
    await setup_integration(hass, global_entry, obj)
    store = obj.runtime_data.store
    store.set_part_stock("p_filter", 10)
    await store.async_save()
    return store


async def _complete(
    hass: HomeAssistant, obj: MockConfigEntry, task_id: str, *, batch: str | None = RUN, user: str = "mock-ws-user"
) -> dict[str, Any]:
    conn = make_ws_connection()
    conn.user.id = user
    msg: dict[str, Any] = {"id": 1, "type": "x", "entry_id": obj.entry_id, "task_id": task_id}
    if batch is not None:
        msg["batch"] = batch
    await call_ws_handler(ws_complete_task, hass, conn, msg)
    return assert_ws_success(conn)


async def _undo(
    hass: HomeAssistant, obj: MockConfigEntry, task_id: str, *, batch: str | None = RUN, user: str = "mock-ws-user"
) -> Any:
    conn = make_ws_connection()
    conn.user.id = user
    msg: dict[str, Any] = {"id": 2, "type": "x", "entry_id": obj.entry_id, "task_id": task_id}
    if batch is not None:
        msg["batch"] = batch
    await call_ws_handler(ws_undo_completion, hass, conn, msg)
    return conn


def _completions(store: Any, task_id: str) -> list[dict[str, Any]]:
    return [h for h in store.get_history(task_id) if h.get("type") == HistoryEntryType.COMPLETED]


async def test_every_row_of_a_bulk_run_can_be_taken_back(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    obj = _object()
    store = await _setup(hass, global_entry, obj)
    anchors = {tid: store.get_task_state(tid).get("last_performed") for tid in (TASK_ID_1, TASK_ID_2)}

    assert (await _complete(hass, obj, TASK_ID_1))["undo"] is True
    assert (await _complete(hass, obj, TASK_ID_2))["undo"] is True
    assert store.get_part_stock("p_filter") == 8

    # Newest first, as the panel walks them.
    assert assert_ws_success(await _undo(hass, obj, TASK_ID_2))["success"] is True
    assert assert_ws_success(await _undo(hass, obj, TASK_ID_1))["success"] is True
    for tid in (TASK_ID_1, TASK_ID_2):
        assert _completions(store, tid) == []
        assert store.get_task_state(tid).get("last_performed") == anchors[tid]
    assert store.get_part_stock("p_filter") == 10


async def test_without_the_mark_the_single_undo_keeps_its_one_level(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    obj = _object()
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1)
    await _complete(hass, obj, TASK_ID_2)

    assert_ws_error(await _undo(hass, obj, TASK_ID_1, batch=None), "nothing_to_undo")
    assert len(_completions(store, TASK_ID_1)) == 1


async def test_a_row_sent_without_the_mark_is_no_part_of_a_run(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    obj = _object()
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1, batch=None)
    await _complete(hass, obj, TASK_ID_2, batch=None)

    assert_ws_error(await _undo(hass, obj, TASK_ID_1), "nothing_to_undo")
    assert len(_completions(store, TASK_ID_1)) == 1


async def test_another_runs_mark_reaches_nothing(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    obj = _object()
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1)

    assert_ws_error(await _undo(hass, obj, TASK_ID_1, batch="run-2"), "nothing_to_undo")
    assert len(_completions(store, TASK_ID_1)) == 1
    # The refusal consumed nothing.
    assert_ws_success(await _undo(hass, obj, TASK_ID_1))


async def test_a_new_run_replaces_the_last_one(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    obj = _object()
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1, batch="run-1")
    await _complete(hass, obj, TASK_ID_2, batch="run-2")

    assert_ws_error(await _undo(hass, obj, TASK_ID_1, batch="run-1"), "nothing_to_undo")
    assert len(_completions(store, TASK_ID_1)) == 1
    assert_ws_success(await _undo(hass, obj, TASK_ID_2, batch="run-2"))


async def test_a_run_is_its_persons_own(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    obj = _object()
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1, user="alice")

    assert_ws_error(await _undo(hass, obj, TASK_ID_1, user="bob"), "nothing_to_undo")
    assert len(_completions(store, TASK_ID_1)) == 1
    assert_ws_success(await _undo(hass, obj, TASK_ID_1, user="alice"))


async def test_a_run_expires_after_ten_minutes(
    hass: HomeAssistant, global_entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    obj = _object()
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1)

    freezer.tick(timedelta(minutes=11))
    assert_ws_error(await _undo(hass, obj, TASK_ID_1), "nothing_to_undo")
    assert len(_completions(store, TASK_ID_1)) == 1


async def test_a_row_is_taken_back_once(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """Its own toast, the run's toast or the voice: whichever comes first."""
    obj = _object()
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1)
    await _complete(hass, obj, TASK_ID_2)

    # The person's last action, taken back the single way...
    assert_ws_success(await _undo(hass, obj, TASK_ID_2, batch=None))
    # ...is gone from the run too,
    assert_ws_error(await _undo(hass, obj, TASK_ID_2), "nothing_to_undo")
    # and the run's other row is still there, once.
    assert_ws_success(await _undo(hass, obj, TASK_ID_1))
    assert_ws_error(await _undo(hass, obj, TASK_ID_1), "nothing_to_undo")
    assert _completions(store, TASK_ID_1) == [] and _completions(store, TASK_ID_2) == []


async def test_a_row_taken_back_by_the_run_is_gone_for_the_single_undo(
    hass: HomeAssistant, global_entry: MockConfigEntry
) -> None:
    obj = _object()
    await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1)

    assert_ws_success(await _undo(hass, obj, TASK_ID_1))
    assert_ws_error(await _undo(hass, obj, TASK_ID_1, batch=None), "nothing_to_undo")


async def test_rows_that_drew_on_one_part_go_back_newest_first(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """Why the panel walks the run backwards: the older row's stock moved
    again with the newer one, and an undo never overwrites a later change."""
    obj = _object(both_use_the_part=True)
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1)
    await _complete(hass, obj, TASK_ID_2)
    assert store.get_part_stock("p_filter") == 6

    assert_ws_error(await _undo(hass, obj, TASK_ID_1), "changed_since")
    assert store.get_part_stock("p_filter") == 6

    assert_ws_success(await _undo(hass, obj, TASK_ID_2))
    assert store.get_part_stock("p_filter") == 8


async def test_rows_that_drew_on_one_part_all_come_back(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    obj = _object(both_use_the_part=True)
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1)
    await _complete(hass, obj, TASK_ID_2)

    assert_ws_success(await _undo(hass, obj, TASK_ID_2))
    assert_ws_success(await _undo(hass, obj, TASK_ID_1))
    assert store.get_part_stock("p_filter") == 10


async def test_a_task_sent_twice_in_one_run_goes_back_newest_first(
    hass: HomeAssistant, global_entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    """A script can send one task twice under one mark (past the household's
    double-complete window). Its newest completion is the row found: the
    older one no longer matches the task, and would be refused."""
    obj = _object()
    store = await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1)
    freezer.tick(timedelta(minutes=1))
    await _complete(hass, obj, TASK_ID_1)
    assert len(_completions(store, TASK_ID_1)) == 2

    assert_ws_success(await _undo(hass, obj, TASK_ID_1))
    assert len(_completions(store, TASK_ID_1)) == 1
    assert_ws_success(await _undo(hass, obj, TASK_ID_1))
    assert _completions(store, TASK_ID_1) == []
    assert store.get_part_stock("p_filter") == 10


async def test_a_run_keeps_a_bounded_number_of_rows(
    hass: HomeAssistant, global_entry: MockConfigEntry, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(voice_undo, "MAX_BATCH_RECORDS", 1)
    obj = _object()
    await _setup(hass, global_entry, obj)
    await _complete(hass, obj, TASK_ID_1)
    await _complete(hass, obj, TASK_ID_2)

    assert_ws_error(await _undo(hass, obj, TASK_ID_2), "nothing_to_undo")
    assert_ws_success(await _undo(hass, obj, TASK_ID_1))


@pytest.mark.parametrize("handler", [ws_complete_task, ws_undo_completion])
def test_both_commands_take_the_mark(handler: Any) -> None:
    """call_ws_handler skips the schema, so it is checked here."""
    msg = {"id": 1, "type": handler._ws_command, "entry_id": "e", "task_id": "t"}
    assert handler._ws_schema({**msg, "batch": "run-1"})["batch"] == "run-1"
    assert "batch" not in handler._ws_schema(dict(msg))
    with pytest.raises(vol.Invalid):
        handler._ws_schema({**msg, "batch": 7})
    with pytest.raises(vol.Invalid):
        handler._ws_schema({**msg, "batch": "x" * 500})
