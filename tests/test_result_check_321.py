"""D#321: passed or failed, and what follows a failed result.

The smoke alarm in the hallway is tested every month. The test is done
either way, but a failed one is not the same thing as a passed one: the
alarm has to be replaced, and until it is nobody needs to be reminded to
test or to vacuum it.

A task can ask for the result when it is completed (``ask_result``); the
history entry keeps the answer (``result``). For a failed one the task
names a task of the same object that becomes due at once, and tasks that
pause until that task is done (``on_fail``).
"""

from __future__ import annotations

import csv
import io
import json
from datetime import date, timedelta
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_capture_events

from custom_components.maintenance_supporter.const import CONF_TASKS, DOMAIN, EVENT_TASK_COMPLETED, GLOBAL_UNIQUE_ID
from custom_components.maintenance_supporter.export import build_export_data
from custom_components.maintenance_supporter.helpers.csv_handler import export_history_csv
from custom_components.maintenance_supporter.helpers.pause import release_from_inert
from custom_components.maintenance_supporter.helpers.result_check import (
    asks_result,
    cap_result_fields,
    clean_result,
    clean_waits,
    detach,
    follow_up_day,
    on_fail_of,
    remap_references,
    sanitize_on_fail,
    scrub_references,
    waiting_for,
    waits_of,
    without_references,
)
from custom_components.maintenance_supporter.helpers.sanitize import cap_task_fields, strip_task_runtime_state
from custom_components.maintenance_supporter.websocket import _build_task_summary
from custom_components.maintenance_supporter.websocket.io import ws_import_json
from custom_components.maintenance_supporter.websocket.objects import ws_duplicate_object, ws_replace_object
from custom_components.maintenance_supporter.websocket.tasks import (
    ws_complete_task,
    ws_create_task,
    ws_delete_task,
    ws_move_task,
    ws_pause_task,
    ws_resume_task,
    ws_skip_task,
    ws_undo_completion,
    ws_update_task,
)

from .conftest import (
    assert_ws_success,
    build_task_data,
    call_ws_handler,
    get_task_store_state,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)

TEST, REPLACE, CLEAN = "a" * 32, "b" * 32, "c" * 32
RULE: dict[str, Any] = {"due": REPLACE, "pause": [CLEAN], "pause_self": True}


# ─── The shapes ──────────────────────────────────────────────────────────────


def test_the_rule_names_tasks_of_the_object_and_never_itself() -> None:
    known = {TEST, REPLACE, CLEAN}
    assert sanitize_on_fail(RULE, own_id=TEST, known_ids=known) == RULE
    assert sanitize_on_fail({"due": REPLACE}, own_id=TEST, known_ids=known) == {"due": REPLACE}
    # A rule that makes nothing due is no rule: a pause that nothing ends.
    for no_rule in (None, "x", [], {}, {"pause": [CLEAN]}, {"due": ""}, {"due": 7}, {"due": "x" * 65}):
        assert sanitize_on_fail(no_rule, own_id=TEST, known_ids=known) is None, no_rule
    assert sanitize_on_fail({"due": TEST}, own_id=TEST, known_ids=known) is None, "not itself"
    assert sanitize_on_fail({"due": "f" * 32}, own_id=TEST, known_ids=known) is None, "not another object's"
    assert sanitize_on_fail({"due": "f" * 32}, own_id=TEST) == {"due": "f" * 32}, "the shape alone, where the object is not known"
    # The list: no stranger, not the follow-up task, not itself (pause_self says that), nothing twice.
    messy = {"due": REPLACE, "pause": [CLEAN, CLEAN, REPLACE, TEST, "f" * 32, 5, None], "pause_self": "yes"}
    assert sanitize_on_fail(messy, own_id=TEST, known_ids=known) == {"due": REPLACE, "pause": [CLEAN]}
    assert sanitize_on_fail({"due": REPLACE, "pause": "all", "pause_self": False}, own_id=TEST, known_ids=known) == {"due": REPLACE}


def test_what_follows_needs_the_question() -> None:
    task: dict[str, Any] = {"id": TEST, "ask_result": True, "on_fail": dict(RULE)}
    cap_result_fields(task, known_ids={TEST, REPLACE, CLEAN})
    assert task == {"id": TEST, "ask_result": True, "on_fail": RULE}
    for off in (False, None, "true", 1):
        task = {"id": TEST, "ask_result": off, "on_fail": dict(RULE)}
        cap_result_fields(task)
        assert task == {"id": TEST}, off
    task = {"id": TEST, "ask_result": True, "on_fail": {"due": TEST}}
    cap_result_fields(task)
    assert task == {"id": TEST, "ask_result": True}, "its own id comes from the task where none is given"
    task = {"id": TEST, "ask_result": True}
    cap_result_fields(task)
    assert task == {"id": TEST, "ask_result": True}
    assert on_fail_of({"ask_result": True, "on_fail": RULE}, own_id=TEST) == RULE
    assert on_fail_of({"on_fail": RULE}, own_id=TEST) is None
    assert on_fail_of(None) is None
    # Only a real True asks: a "true" or a 1 somebody wrote into the file does not.
    assert asks_result({"ask_result": True})
    for task in (None, {}, {"ask_result": False}, {"ask_result": "true"}, {"ask_result": 1}):
        assert not asks_result(task), task
        assert on_fail_of({**(task or {}), "on_fail": RULE}, own_id=TEST) is None, task
    # The stored task's cleaner (import, add_task, options flow) runs it too.
    assert "on_fail" not in cap_task_fields({"id": TEST, "name": "T", "on_fail": dict(RULE)})
    assert cap_task_fields({"id": TEST, "name": "T", "ask_result": True, "on_fail": {**RULE, "pause": [CLEAN, CLEAN]}})["on_fail"] == RULE


FAILED_AT = "2026-12-20T10:00:00+00:00"
FAILED_ON = "2026-12-20"


def test_the_answers_and_the_day() -> None:
    assert [clean_result(value) for value in ("passed", "failed", "Passed", "", None, True, 1)] == ["passed", "failed", None, None, None, None, None]
    today = date(2026, 12, 20)
    assert follow_up_day(None, today) == today
    assert follow_up_day("2026-12-19", today) == today
    assert follow_up_day("2026-12-20", today) == today + timedelta(days=1), "done today already: a date is no later than the day's completion"
    assert follow_up_day("2026-12-20T08:00:00+01:00", today) == today + timedelta(days=1)


def test_a_task_that_goes_takes_its_mentions_along() -> None:
    tasks: dict[str, dict[str, Any]] = {
        TEST: {"ask_result": True, "on_fail": dict(RULE), "paused_at": FAILED_AT, "paused_for": {REPLACE: FAILED_ON}},
        CLEAN: {"paused_at": FAILED_AT, "paused_for": {REPLACE: FAILED_ON}},
        REPLACE: {"name": "R"},
    }
    assert waiting_for(tasks, REPLACE) == [TEST, CLEAN]
    assert waiting_for({**tasks, CLEAN: {"paused_for": {REPLACE: FAILED_ON}}}, REPLACE) == [TEST], "resumed by hand meanwhile"
    assert waiting_for(tasks, CLEAN) == []
    # The follow-up task goes: the rule with it, and the pause is a plain one.
    assert scrub_references(tasks, REPLACE) == {TEST: {"ask_result": True, "paused_at": FAILED_AT}, CLEAN: {"paused_at": FAILED_AT}}
    # A paused task goes: the rule keeps the rest.
    assert scrub_references(tasks, CLEAN) == {TEST: {**tasks[TEST], "on_fail": {"due": REPLACE, "pause_self": True}}}
    assert without_references(tasks[REPLACE], CLEAN) is None
    assert without_references({"on_fail": {"due": REPLACE, "pause": [CLEAN, "d"]}}, CLEAN) == {"on_fail": {"due": REPLACE, "pause": ["d"]}}
    assert scrub_references(tasks, "f" * 32) == {}
    assert detach({"name": "T", "ask_result": True, "on_fail": dict(RULE), "paused_at": FAILED_AT, "paused_for": {REPLACE: FAILED_ON}}) == {
        "name": "T",
        "ask_result": True,
        "paused_at": FAILED_AT,
    }


def test_copies_point_at_the_copies() -> None:
    id_map = {TEST: "t2", REPLACE: "r2", CLEAN: "c2"}
    copies: dict[str, dict[str, Any]] = {
        "t2": {"ask_result": True, "on_fail": dict(RULE)},
        "r2": {"name": "R"},
        "c2": {"paused_at": FAILED_AT, "paused_for": {REPLACE: FAILED_ON}},
    }
    remap_references(copies, id_map)
    assert copies == {
        "t2": {"ask_result": True, "on_fail": {"due": "r2", "pause": ["c2"], "pause_self": True}},
        "r2": {"name": "R"},
        "c2": {"paused_at": FAILED_AT, "paused_for": {"r2": FAILED_ON}},
    }
    # The follow-up task did not come along (a buy reminder is not copied).
    partial: dict[str, dict[str, Any]] = {"t2": {"ask_result": True, "on_fail": dict(RULE)}, "c2": {"paused_at": FAILED_AT, "paused_for": {REPLACE: FAILED_ON}}}
    remap_references(partial, {TEST: "t2", CLEAN: "c2"})
    assert partial == {"t2": {"ask_result": True}, "c2": {"paused_at": FAILED_AT}}
    # A marker without a pause is nothing.
    loose: dict[str, dict[str, Any]] = {"c2": {"paused_for": {REPLACE: FAILED_ON}}, "r2": {}}
    remap_references(loose, {CLEAN: "c2", REPLACE: "r2"})
    assert loose == {"c2": {}, "r2": {}}
    assert "paused_for" not in strip_task_runtime_state({"name": "T", "paused_at": FAILED_AT, "paused_for": {REPLACE: FAILED_ON}})


# ─── The completion ─────────────────────────────────────────────────────────


def _ago(days: int) -> str:
    return (dt_util.now().date() - timedelta(days=days)).isoformat()


def _today() -> str:
    return dt_util.now().date().isoformat()


async def _detector(
    hass: HomeAssistant,
    *,
    rule: dict[str, Any] | None = RULE,
    ask: bool = True,
    replace: dict[str, Any] | None = None,
    clean: dict[str, Any] | None = None,
) -> MockConfigEntry:
    """A smoke alarm: its monthly test is overdue, its replacement is years
    away and it was vacuumed ten days ago."""
    test = build_task_data(task_id=TEST, name="Test the alarm", interval_days=30, warning_days=3, last_performed=_ago(40))
    if ask:
        test["ask_result"] = True
    if rule is not None:
        test["on_fail"] = rule
    tasks = {
        TEST: test,
        REPLACE: {
            **build_task_data(task_id=REPLACE, name="Replace the alarm", interval_days=3650, warning_days=3, last_performed=_ago(100)),
            **(replace or {}),
        },
        CLEAN: {
            **build_task_data(task_id=CLEAN, name="Vacuum the vents", interval_days=180, warning_days=3, last_performed=_ago(10)),
            **(clean or {}),
        },
    }
    obj = make_object_entry(hass, tasks=tasks, name="Hallway smoke alarm", uid="smoke_321")
    await setup_integration(hass, make_global_entry(hass), obj)
    await hass.async_block_till_done()
    return obj


def _live(hass: HomeAssistant, obj: MockConfigEntry) -> Any:
    entry = hass.config_entries.async_get_entry(obj.entry_id)
    assert entry is not None
    return entry


def _stored(hass: HomeAssistant, obj: MockConfigEntry, task_id: str) -> dict[str, Any]:
    return dict(_live(hass, obj).data[CONF_TASKS][task_id])


def _pause_of(hass: HomeAssistant, obj: MockConfigEntry, task_id: str) -> tuple[bool, Any]:
    task = _stored(hass, obj, task_id)
    waits = task.get("paused_for")
    # One name says it for the tests with a single follow-up task.
    return task.get("paused_at") is not None, next(iter(waits)) if waits and len(waits) == 1 else waits


def _view(hass: HomeAssistant, obj: MockConfigEntry, task_id: str) -> Any:
    return _live(hass, obj).runtime_data.coordinator.data[CONF_TASKS][task_id]


def _history(hass: HomeAssistant, obj: MockConfigEntry, task_id: str) -> list[dict[str, Any]]:
    return list(get_task_store_state(hass, obj.entry_id, task_id).get("history") or [])


async def _complete(hass: HomeAssistant, obj: MockConfigEntry, task_id: str, **kwargs: Any) -> None:
    await _live(hass, obj).runtime_data.coordinator.complete_maintenance(task_id, **kwargs)
    await hass.async_block_till_done()


async def test_a_passed_test_is_a_completion_that_says_so(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    events = async_capture_events(hass, EVENT_TASK_COMPLETED)
    await _complete(hass, obj, TEST, result="passed")
    assert _history(hass, obj, TEST)[-1]["result"] == "passed"
    assert events[-1].data["result"] == "passed"
    assert _view(hass, obj, TEST).status == "ok", "done: the next test is a month away"
    assert _view(hass, obj, REPLACE).status == "ok"
    assert "due_override" not in get_task_store_state(hass, obj.entry_id, REPLACE)
    assert [_pause_of(hass, obj, tid) for tid in (TEST, REPLACE, CLEAN)] == [(False, None)] * 3


async def test_a_failed_test_makes_the_replacement_due_and_pauses_the_rest(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    events = async_capture_events(hass, EVENT_TASK_COMPLETED)
    await _complete(hass, obj, TEST, result="failed", notes="No sound")
    done = _history(hass, obj, TEST)[-1]
    assert (done["type"], done["result"], done["notes"]) == ("completed", "failed", "No sound")
    assert events[-1].data["result"] == "failed"
    # The replacement: due today, by a date its own completion takes away.
    assert get_task_store_state(hass, obj.entry_id, REPLACE)["due_override"] == _today()
    assert _view(hass, obj, REPLACE).next_due == _today()
    assert _view(hass, obj, REPLACE).status in ("due_soon", "overdue")
    # The vents and the test itself wait for it.
    assert _pause_of(hass, obj, CLEAN) == (True, REPLACE)
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)
    assert _stored(hass, obj, CLEAN)["paused_until"] is None, "no date ends it"
    assert _pause_of(hass, obj, REPLACE) == (False, None)
    assert _view(hass, obj, CLEAN).status == "paused" and _view(hass, obj, TEST).status == "paused"
    # The failed test counted as done: its last day is today.
    assert str(get_task_store_state(hass, obj.entry_id, TEST)["last_performed"])[:10] == _today()


async def test_the_replacement_done_starts_them_again_with_a_fresh_cycle(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    await _complete(hass, obj, REPLACE)
    assert [_pause_of(hass, obj, tid) for tid in (TEST, REPLACE, CLEAN)] == [(False, None)] * 3
    assert "paused_until" not in _stored(hass, obj, CLEAN)
    # The new alarm's vents are clean today, and its first test is a month away.
    assert str(get_task_store_state(hass, obj.entry_id, CLEAN)["last_performed"])[:10] == _today()
    assert _view(hass, obj, CLEAN).next_due == (dt_util.now().date() + timedelta(days=180)).isoformat()
    assert _view(hass, obj, TEST).next_due == (dt_util.now().date() + timedelta(days=30)).isoformat()
    # The replacement is back in its own rhythm.
    assert "due_override" not in get_task_store_state(hass, obj.entry_id, REPLACE)
    assert _view(hass, obj, REPLACE).next_due == (dt_util.now().date() + timedelta(days=3650)).isoformat()
    assert {tid: _view(hass, obj, tid).status for tid in (TEST, REPLACE, CLEAN)} == {TEST: "ok", REPLACE: "ok", CLEAN: "ok"}


async def test_the_replacement_skipped_starts_them_again_too(hass: HomeAssistant) -> None:
    """Its next turn is ten years away: the test must not stay silent that long."""
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    await _live(hass, obj).runtime_data.coordinator.skip_maintenance(REPLACE)
    await hass.async_block_till_done()
    assert [_pause_of(hass, obj, tid) for tid in (TEST, CLEAN)] == [(False, None)] * 2
    assert _view(hass, obj, TEST).status == "ok"


async def test_a_pause_somebody_set_stays_theirs(hass: HomeAssistant) -> None:
    obj = await _detector(hass, clean={"paused_at": "2026-12-01T08:00:00+00:00", "paused_until": None})
    await _complete(hass, obj, TEST, result="failed")
    assert _pause_of(hass, obj, CLEAN) == (True, None), "not taken over"
    assert _stored(hass, obj, CLEAN)["paused_at"] == "2026-12-01T08:00:00+00:00"
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)
    await _complete(hass, obj, REPLACE)
    assert _pause_of(hass, obj, CLEAN) == (True, None), "and not ended with the replacement"
    assert _pause_of(hass, obj, TEST) == (False, None)


async def test_a_retired_task_is_not_paused(hass: HomeAssistant) -> None:
    obj = await _detector(hass, clean={"archived_at": "2026-12-01T08:00:00+00:00"})
    await _complete(hass, obj, TEST, result="failed")
    assert _pause_of(hass, obj, CLEAN) == (False, None), "retired: there is nothing to pause"
    assert _pause_of(hass, obj, TEST) == (True, REPLACE)
    assert get_task_store_state(hass, obj.entry_id, REPLACE)["due_override"] == _today()


async def test_resumed_by_hand_a_task_no_longer_waits(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert _pause_of(hass, obj, CLEAN) == (True, REPLACE)
    assert_ws_success(await _ws(hass, ws_resume_task, {"entry_id": obj.entry_id, "task_id": CLEAN}))
    assert _pause_of(hass, obj, CLEAN) == (False, None)
    assert "paused_for" not in _stored(hass, obj, CLEAN)
    # Paused again by hand, the pause is theirs: the replacement does not end it.
    assert_ws_success(await _ws(hass, ws_pause_task, {"entry_id": obj.entry_id, "task_id": CLEAN}))
    await _complete(hass, obj, REPLACE)
    assert _pause_of(hass, obj, CLEAN) == (True, None)
    assert _pause_of(hass, obj, TEST) == (False, None), "the one that still waited starts again"


async def test_a_replacement_that_is_due_already_keeps_its_date(hass: HomeAssistant) -> None:
    obj = await _detector(hass, replace={"interval_days": 90, "last_performed": _ago(100)})
    assert _view(hass, obj, REPLACE).status == "overdue"
    await _complete(hass, obj, TEST, result="failed")
    assert "due_override" not in get_task_store_state(hass, obj.entry_id, REPLACE), "overdue for ten days is not due today"
    assert _pause_of(hass, obj, CLEAN) == (True, REPLACE), "the others wait for it all the same"


async def test_a_replacement_done_today_is_due_tomorrow(hass: HomeAssistant) -> None:
    obj = await _detector(hass, rule={"due": REPLACE})
    await _complete(hass, obj, REPLACE)
    await _complete(hass, obj, TEST, result="failed")
    tomorrow = (dt_util.now().date() + timedelta(days=1)).isoformat()
    assert get_task_store_state(hass, obj.entry_id, REPLACE)["due_override"] == tomorrow
    assert _view(hass, obj, REPLACE).next_due == tomorrow
    assert _pause_of(hass, obj, TEST) == (False, None), "this rule pauses nothing"


async def test_nothing_waits_for_a_replacement_that_cannot_come(hass: HomeAssistant) -> None:
    """Paused, retired, switched off or a one-time task that is done, the
    follow-up task is not made due, and nothing pauses for it: no completion
    would end that pause."""
    done_for_good: dict[str, Any] = {"schedule_type": "one_time", "due_date": _ago(120)}
    cases: tuple[dict[str, Any], ...] = (
        {"paused_at": "2026-12-01T08:00:00+00:00"},
        {"archived_at": "2026-12-01T08:00:00+00:00"},
        {"enabled": False},
        done_for_good,
    )
    for number, off in enumerate(cases):
        replace = {**build_task_data(task_id=REPLACE, name="Replace", interval_days=3650, last_performed=_ago(100)), **off}
        if off is done_for_good:
            del replace["interval_days"]
        tasks = {
            TEST: {**build_task_data(task_id=TEST, name="Test", interval_days=30, last_performed=_ago(40)), "ask_result": True, "on_fail": RULE},
            REPLACE: replace,
            CLEAN: build_task_data(task_id=CLEAN, name="Vacuum", interval_days=180, last_performed=_ago(10)),
        }
        obj = make_object_entry(hass, tasks=tasks, name=f"Alarm {number}", uid=f"smoke_321_{number}")
        if number == 0:
            await setup_integration(hass, make_global_entry(hass), obj)
        else:
            await hass.config_entries.async_setup(obj.entry_id)
        await hass.async_block_till_done()
        await _complete(hass, obj, TEST, result="failed")
        assert _history(hass, obj, TEST)[-1]["result"] == "failed", off
        assert "due_override" not in get_task_store_state(hass, obj.entry_id, REPLACE), off
        assert [_pause_of(hass, obj, tid) for tid in (TEST, CLEAN)] == [(False, None)] * 2, off


async def test_nothing_follows_where_nobody_said_how_it_went(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    events = async_capture_events(hass, EVENT_TASK_COMPLETED)
    # A reminder's button, a tag, a to-do list: done, and that is all.
    await _complete(hass, obj, TEST, unattended=True)
    assert "result" not in _history(hass, obj, TEST)[-1]
    assert events[-1].data["result"] is None
    assert "due_override" not in get_task_store_state(hass, obj.entry_id, REPLACE)
    assert _pause_of(hass, obj, CLEAN) == (False, None)


async def test_a_sensor_does_not_answer_and_an_old_entry_starts_nothing(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    # An older completion added later is bookkeeping: it carries its result, and nothing follows it.
    await _complete(hass, obj, TEST, result="failed", completed_at=dt_util.now() - timedelta(days=60))
    assert [entry.get("result") for entry in _history(hass, obj, TEST)] == ["failed"]
    assert "due_override" not in get_task_store_state(hass, obj.entry_id, REPLACE)
    assert _pause_of(hass, obj, CLEAN) == (False, None)
    # A completion a sensor made has no opinion.
    await _complete(hass, obj, TEST, result="failed", auto=True)
    assert "result" not in _history(hass, obj, TEST)[-1]
    assert "due_override" not in get_task_store_state(hass, obj.entry_id, REPLACE)


async def test_a_task_that_does_not_ask_keeps_the_answer_and_starts_nothing(hass: HomeAssistant) -> None:
    """An automation may say how it went on any task; what follows is the
    asking task's setting."""
    obj = await _detector(hass, ask=False)
    await _complete(hass, obj, TEST, result="failed")
    assert _history(hass, obj, TEST)[-1]["result"] == "failed"
    assert "due_override" not in get_task_store_state(hass, obj.entry_id, REPLACE)
    assert _pause_of(hass, obj, CLEAN) == (False, None)
    await _complete(hass, obj, CLEAN, result="nonsense")
    assert "result" not in _history(hass, obj, CLEAN)[-1]


# ─── The panel's commands and the action ────────────────────────────────────


async def test_a_follow_up_that_goes_wrong_leaves_the_completion_recorded(
    hass: HomeAssistant, caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    """What follows is best effort: the test was done and it failed, and that
    is in the history whatever happens to the other tasks. The error is
    logged, not raised at whoever completed."""
    obj = await _detector(hass)

    async def _broken(*_args: Any) -> bool:
        raise RuntimeError("the store is gone")

    monkeypatch.setattr(_live(hass, obj).runtime_data.coordinator, "_async_make_due", _broken)
    await _complete(hass, obj, TEST, result="failed")
    assert _history(hass, obj, TEST)[-1]["result"] == "failed"
    assert _view(hass, obj, TEST).status == "ok", "done all the same"
    assert [_pause_of(hass, obj, tid) for tid in (TEST, CLEAN)] == [(False, None)] * 2, "nothing pauses for a task that was not made due"
    assert "What follows the completion of task" in caplog.text


async def _ws(hass: HomeAssistant, handler: Any, msg: dict[str, Any]) -> Any:
    conn = make_ws_connection()
    await call_ws_handler(handler, hass, conn, {"id": 1, "type": "x", **msg})
    await hass.async_block_till_done()
    return conn


async def test_undo_takes_back_what_followed(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    before = {tid: (dict(get_task_store_state(hass, obj.entry_id, tid)), _stored(hass, obj, tid)) for tid in (TEST, REPLACE, CLEAN)}
    assert_ws_success(await _ws(hass, ws_complete_task, {"entry_id": obj.entry_id, "task_id": TEST, "result": "failed"}))
    assert _history(hass, obj, TEST)[-1]["result"] == "failed"
    assert _pause_of(hass, obj, CLEAN) == (True, REPLACE) and _pause_of(hass, obj, TEST) == (True, REPLACE)
    assert get_task_store_state(hass, obj.entry_id, REPLACE)["due_override"] == _today()

    assert_ws_success(await _ws(hass, ws_undo_completion, {"entry_id": obj.entry_id, "task_id": TEST}))
    assert not _history(hass, obj, TEST)
    for tid in (TEST, REPLACE, CLEAN):
        state, stored = before[tid]
        now = get_task_store_state(hass, obj.entry_id, tid)
        assert {key: now.get(key) for key in ("last_performed", "due_override")} == {key: state.get(key) for key in ("last_performed", "due_override")}, tid
        assert _stored(hass, obj, tid) == stored, tid
    assert _view(hass, obj, TEST).status == "overdue" and _view(hass, obj, REPLACE).status == "ok" and _view(hass, obj, CLEAN).status == "ok"


async def test_undo_of_the_replacement_pauses_them_again(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    paused = {tid: _stored(hass, obj, tid) for tid in (TEST, CLEAN)}
    anchors = {tid: get_task_store_state(hass, obj.entry_id, tid).get("last_performed") for tid in (TEST, CLEAN)}
    assert_ws_success(await _ws(hass, ws_complete_task, {"entry_id": obj.entry_id, "task_id": REPLACE}))
    assert _pause_of(hass, obj, CLEAN) == (False, None)
    assert_ws_success(await _ws(hass, ws_undo_completion, {"entry_id": obj.entry_id, "task_id": REPLACE}))
    assert {tid: _stored(hass, obj, tid) for tid in (TEST, CLEAN)} == paused
    assert {tid: get_task_store_state(hass, obj.entry_id, tid).get("last_performed") for tid in (TEST, CLEAN)} == anchors
    assert get_task_store_state(hass, obj.entry_id, REPLACE)["due_override"] == _today(), "due again"


async def test_undo_is_refused_once_somebody_went_on(hass: HomeAssistant) -> None:
    """The replacement was done meanwhile: putting the pauses back would
    undo that person's work."""
    obj = await _detector(hass)
    assert_ws_success(await _ws(hass, ws_complete_task, {"entry_id": obj.entry_id, "task_id": TEST, "result": "failed"}))
    await _complete(hass, obj, REPLACE)
    conn = await _ws(hass, ws_undo_completion, {"entry_id": obj.entry_id, "task_id": TEST})
    assert conn.send_error.call_args[0][1] == "changed_since"
    assert _history(hass, obj, TEST)[-1]["result"] == "failed"


async def test_the_skip_command_ends_the_wait(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert_ws_success(await _ws(hass, ws_skip_task, {"entry_id": obj.entry_id, "task_id": REPLACE}))
    assert _pause_of(hass, obj, CLEAN) == (False, None)


async def test_the_action_takes_the_result(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    sensor = next(
        entity_id
        for entity_id in hass.states.async_entity_ids("sensor")
        if entity_id.endswith("test_the_alarm")
    )
    await hass.services.async_call(DOMAIN, "complete", {"entity_id": sensor, "result": "failed"}, blocking=True)
    await hass.async_block_till_done()
    assert _history(hass, obj, TEST)[-1]["result"] == "failed"
    assert _pause_of(hass, obj, CLEAN) == (True, REPLACE)


async def test_create_and_update_store_the_rule_cleaned(hass: HomeAssistant) -> None:
    obj = await _detector(hass, rule=None, ask=False)
    made = assert_ws_success(
        await _ws(
            hass,
            ws_create_task,
            {
                "entry_id": obj.entry_id,
                "name": "Press the test button",
                "interval_days": 30,
                "ask_result": True,
                "on_fail": {"due": REPLACE, "pause": [CLEAN, "f" * 32], "pause_self": True},
            },
        )
    )
    new_id = made["task_id"]
    assert _stored(hass, obj, new_id)["ask_result"] is True
    assert _stored(hass, obj, new_id)["on_fail"] == {"due": REPLACE, "pause": [CLEAN], "pause_self": True}
    # Without the question nothing is stored at all.
    plain = assert_ws_success(
        await _ws(hass, ws_create_task, {"entry_id": obj.entry_id, "name": "Plain", "interval_days": 30, "ask_result": False, "on_fail": RULE})
    )["task_id"]
    assert not {"ask_result", "on_fail"} & set(_stored(hass, obj, plain))

    # The edit: the rule may not name the task itself, nor a stranger.
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "ask_result": True, "on_fail": {"due": TEST}}))
    assert _stored(hass, obj, TEST).get("ask_result") is True and "on_fail" not in _stored(hass, obj, TEST)
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "on_fail": {"due": REPLACE, "pause": [TEST, CLEAN]}}))
    assert _stored(hass, obj, TEST)["on_fail"] == {"due": REPLACE, "pause": [CLEAN]}
    stranger = "f" * 32
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "on_fail": {"due": REPLACE, "pause": [stranger, CLEAN]}}))
    assert _stored(hass, obj, TEST)["on_fail"] == {"due": REPLACE, "pause": [CLEAN]}
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "on_fail": {"due": stranger, "pause": [CLEAN]}}))
    assert "on_fail" not in _stored(hass, obj, TEST), "a rule that would make a stranger due is no rule"
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "on_fail": {"due": REPLACE, "pause": [CLEAN]}}))
    # Another edit leaves both alone.
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "notes": "Monthly"}))
    assert _stored(hass, obj, TEST)["on_fail"] == {"due": REPLACE, "pause": [CLEAN]}
    # null clears the rule; the question off clears both.
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "on_fail": None}))
    assert _stored(hass, obj, TEST).get("ask_result") is True and "on_fail" not in _stored(hass, obj, TEST)
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "on_fail": RULE}))
    assert_ws_success(await _ws(hass, ws_update_task, {"entry_id": obj.entry_id, "task_id": TEST, "ask_result": False}))
    assert not {"ask_result", "on_fail"} & set(_stored(hass, obj, TEST))


async def test_the_panel_gets_the_three_fields(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    coordinator = _live(hass, obj).runtime_data.coordinator

    def summary(task_id: str) -> dict[str, Any]:
        merged = coordinator._get_merged_tasks_data()[task_id]
        return _build_task_summary(hass, task_id, merged, coordinator.data[CONF_TASKS].get(task_id))

    test = summary(TEST)
    assert (test["ask_result"], test["on_fail"], test["paused_for"]) == (True, RULE, {REPLACE: _today()})
    assert test["history"][-1]["result"] == "failed"
    replace = summary(REPLACE)
    assert (replace["ask_result"], replace["on_fail"], replace["paused_for"]) == (False, None, None)


# ─── A task that goes, and copies ───────────────────────────────────────────


async def test_deleting_the_replacement_leaves_a_plain_pause(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert_ws_success(await _ws(hass, ws_delete_task, {"entry_id": obj.entry_id, "task_id": REPLACE}))
    test = _stored(hass, obj, TEST)
    assert test.get("ask_result") is True and "on_fail" not in test, "the rule went with the task it made due"
    assert _pause_of(hass, obj, TEST) == (True, None) and _pause_of(hass, obj, CLEAN) == (True, None), "resumed by hand"


async def test_deleting_a_paused_task_keeps_the_rest_of_the_rule(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    assert_ws_success(await _ws(hass, ws_delete_task, {"entry_id": obj.entry_id, "task_id": CLEAN}))
    assert _stored(hass, obj, TEST)["on_fail"] == {"due": REPLACE, "pause_self": True}


async def test_a_moved_task_leaves_its_rule_behind(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    other = make_object_entry(hass, tasks={}, name="Kitchen smoke alarm", uid="smoke_321_kitchen")
    await hass.config_entries.async_setup(other.entry_id)
    await hass.async_block_till_done()
    # The asking task moves: the tasks it named stay behind.
    assert_ws_success(await _ws(hass, ws_move_task, {"entry_id": obj.entry_id, "task_id": TEST, "target_entry_id": other.entry_id}))
    moved = _stored(hass, other, TEST)
    assert moved.get("ask_result") is True and "on_fail" not in moved
    # The other way round: the follow-up task moves, and the rule that named it goes.
    obj2 = make_object_entry(
        hass,
        tasks={
            TEST: {**build_task_data(task_id=TEST, name="Test", interval_days=30), "ask_result": True, "on_fail": {"due": REPLACE}},
            REPLACE: build_task_data(task_id=REPLACE, name="Replace", interval_days=3650),
        },
        name="Cellar smoke alarm",
        uid="smoke_321_cellar",
    )
    # (The first object still holds a task with REPLACE's id: move from the new one to a third.)
    third = make_object_entry(hass, tasks={}, name="Attic smoke alarm", uid="smoke_321_attic")
    for entry in (obj2, third):
        await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert_ws_success(await _ws(hass, ws_move_task, {"entry_id": obj2.entry_id, "task_id": REPLACE, "target_entry_id": third.entry_id}))
    left = _stored(hass, obj2, TEST)
    assert left.get("ask_result") is True and "on_fail" not in left


async def test_a_duplicated_and_a_replaced_object_name_their_own_tasks(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    for handler in (ws_duplicate_object, ws_replace_object):
        new_id = assert_ws_success(await _ws(hass, handler, {"entry_id": obj.entry_id}))["entry_id"]
        entry = hass.config_entries.async_get_entry(new_id)
        assert entry is not None
        by_name = {task["name"]: (tid, task) for tid, task in entry.data[CONF_TASKS].items()}
        test_id, test = by_name["Test the alarm"]
        assert test_id != TEST
        assert test["on_fail"] == {"due": by_name["Replace the alarm"][0], "pause": [by_name["Vacuum the vents"][0]], "pause_self": True}, handler.__name__
        # The copy is a new device: nothing of it is paused.
        assert not any(task.get("paused_at") or task.get("paused_for") for _, task in by_name.values()), handler.__name__


async def test_a_backup_comes_back_with_the_rule_the_pause_and_the_result(hass: HomeAssistant) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    payload = json.loads(json.dumps(build_export_data(hass)))
    (exported,) = payload["objects"]
    by_name = {task["name"]: task for task in exported["tasks"]}
    assert by_name["Test the alarm"]["ask_result"] is True and by_name["Test the alarm"]["on_fail"] == RULE
    assert by_name["Vacuum the vents"]["paused_for"] == {REPLACE: _today()}
    assert by_name["Test the alarm"]["history"][-1]["result"] == "failed"
    exported["object"]["name"] = "Alarm from the backup"
    # A hand-edited file: a result that is none.
    by_name["Vacuum the vents"]["history"] = [{"timestamp": "2026-01-05T10:00:00+00:00", "type": "completed", "result": "so-so"}]

    conn = await _ws(hass, ws_import_json, {"json_content": json.dumps(payload)})
    assert not conn.send_error.called, conn.send_error.call_args
    copy = next(
        entry
        for entry in hass.config_entries.async_entries(DOMAIN)
        if entry.unique_id != GLOBAL_UNIQUE_ID and (entry.data.get("object") or {}).get("name") == "Alarm from the backup"
    )
    ids = {task["name"]: tid for tid, task in copy.data[CONF_TASKS].items()}
    assert not set(ids.values()) & {TEST, REPLACE, CLEAN}
    test = copy.data[CONF_TASKS][ids["Test the alarm"]]
    assert test["ask_result"] is True
    assert test["on_fail"] == {"due": ids["Replace the alarm"], "pause": [ids["Vacuum the vents"]], "pause_self": True}
    vents = copy.data[CONF_TASKS][ids["Vacuum the vents"]]
    assert vents.get("paused_at") is not None and vents["paused_for"] == {ids["Replace the alarm"]: _today()}
    assert get_task_store_state(hass, copy.entry_id, ids["Test the alarm"])["history"][-1]["result"] == "failed"
    assert "result" not in get_task_store_state(hass, copy.entry_id, ids["Vacuum the vents"])["history"][-1]
    # And it works there: the replacement done starts the copies again.
    await _complete(hass, copy, ids["Replace the alarm"])
    assert _pause_of(hass, copy, ids["Vacuum the vents"]) == (False, None)


async def test_the_history_sheet_has_the_result(hass: HomeAssistant) -> None:
    obj = await _detector(hass, rule=None)
    await _complete(hass, obj, TEST, result="passed")
    await _complete(hass, obj, CLEAN)
    rows = list(csv.DictReader(io.StringIO(export_history_csv(hass))))
    assert {row["task"]: row["result"] for row in rows} == {"Test the alarm": "passed", "Vacuum the vents": ""}


# ─── Two tests, two follow-up tasks (2.129) ─────────────────────────────────

OTHER_TEST, OTHER_FOLLOW = "7" * 32, "8" * 32


async def _two_tests(hass: HomeAssistant) -> MockConfigEntry:
    """An alarm with a second test, whose failure asks for a new battery and
    pauses the same vents."""
    tasks = {
        TEST: {
            **build_task_data(task_id=TEST, name="Test the alarm", interval_days=30, last_performed=_ago(40)),
            "ask_result": True,
            "on_fail": {"due": REPLACE, "pause": [CLEAN]},
        },
        OTHER_TEST: {
            **build_task_data(task_id=OTHER_TEST, name="Measure the battery", interval_days=30, last_performed=_ago(40)),
            "ask_result": True,
            "on_fail": {"due": OTHER_FOLLOW, "pause": [CLEAN]},
        },
        REPLACE: build_task_data(task_id=REPLACE, name="Replace the alarm", interval_days=3650, last_performed=_ago(100)),
        OTHER_FOLLOW: build_task_data(task_id=OTHER_FOLLOW, name="Change the battery", interval_days=700, last_performed=_ago(100)),
        CLEAN: build_task_data(task_id=CLEAN, name="Vacuum the vents", interval_days=180, last_performed=_ago(10)),
    }
    obj = make_object_entry(hass, tasks=tasks, name="Hallway smoke alarm", uid="smoke_two")
    await setup_integration(hass, make_global_entry(hass), obj)
    await hass.async_block_till_done()
    return obj


@pytest.mark.parametrize("order", [(REPLACE, OTHER_FOLLOW), (OTHER_FOLLOW, REPLACE)])
async def test_a_task_two_failed_tests_pause_waits_for_both(hass: HomeAssistant, order: tuple[str, str]) -> None:
    obj = await _two_tests(hass)
    await _complete(hass, obj, TEST, result="failed")
    since = _stored(hass, obj, CLEAN)["paused_at"]
    await _complete(hass, obj, OTHER_TEST, result="failed")
    assert _pause_of(hass, obj, CLEAN) == (True, {REPLACE: _today(), OTHER_FOLLOW: _today()})
    assert _stored(hass, obj, CLEAN)["paused_at"] == since, "paused once, since the first"
    first, second = order
    await _complete(hass, obj, first)
    assert _pause_of(hass, obj, CLEAN) == (True, second), "the other one is still open"
    assert str(get_task_store_state(hass, obj.entry_id, CLEAN)["last_performed"])[:10] == _ago(10), "no fresh cycle yet"
    await _complete(hass, obj, second)
    assert _pause_of(hass, obj, CLEAN) == (False, None)
    assert "paused_for" not in _stored(hass, obj, CLEAN)
    assert _view(hass, obj, CLEAN).next_due == (dt_util.now().date() + timedelta(days=180)).isoformat()


async def test_a_wait_ends_with_its_task_the_other_goes_on(hass: HomeAssistant) -> None:
    """Archived, a follow-up task lets go of its own wait only; deleted too."""
    obj = await _two_tests(hass)
    await _complete(hass, obj, TEST, result="failed")
    await _complete(hass, obj, OTHER_TEST, result="failed")
    waits = _stored(hass, obj, CLEAN)
    tasks = {**_live(hass, obj).data[CONF_TASKS]}
    assert without_references(waits, REPLACE) == {**waits, "paused_for": {OTHER_FOLLOW: _today()}}, "deleted"
    for retired, left in (((REPLACE,), {OTHER_FOLLOW: _today()}), ((REPLACE, OTHER_FOLLOW), None)):
        now = {tid: {**task, "enabled": tid not in retired} for tid, task in tasks.items()}
        released = release_from_inert({CONF_TASKS: now, "object": {}}, None, _today())
        assert released is not None
        assert released[CLEAN].get("paused_for") == left
        assert (released[CLEAN].get("paused_at") is None) is (left is None)


async def test_the_undo_of_the_second_failure_keeps_the_first(hass: HomeAssistant) -> None:
    obj = await _two_tests(hass)
    await _complete(hass, obj, TEST, result="failed")
    assert_ws_success(await _ws(hass, ws_complete_task, {"entry_id": obj.entry_id, "task_id": OTHER_TEST, "result": "failed"}))
    assert _pause_of(hass, obj, CLEAN) == (True, {REPLACE: _today(), OTHER_FOLLOW: _today()})
    assert_ws_success(await _ws(hass, ws_undo_completion, {"entry_id": obj.entry_id, "task_id": OTHER_TEST}))
    await hass.async_block_till_done()
    assert _pause_of(hass, obj, CLEAN) == (True, REPLACE)


async def test_a_job_done_before_the_later_failure_does_not_answer_it(hass: HomeAssistant) -> None:
    """Each wait counts from its own failure, not from the first one's."""
    obj = await _two_tests(hass)
    noon = dt_util.now().replace(hour=12)
    await _complete(hass, obj, TEST, result="failed", completed_at=noon - timedelta(days=9))
    await _complete(hass, obj, OTHER_TEST, result="failed", completed_at=noon - timedelta(days=2))
    await _complete(hass, obj, OTHER_FOLLOW, completed_at=noon - timedelta(days=5))
    assert _pause_of(hass, obj, CLEAN) == (True, {REPLACE: _ago(9), OTHER_FOLLOW: _ago(2)})
    await _complete(hass, obj, REPLACE, completed_at=noon - timedelta(days=5))
    assert _pause_of(hass, obj, CLEAN) == (True, OTHER_FOLLOW)


def test_what_a_backup_says_a_task_waits_for_is_checked() -> None:
    good = {REPLACE: "2026-12-20"}
    assert clean_waits({**good, CLEAN: "soon", "": "2026-12-20", "x" * 65: "2026-12-20", TEST: 5}) == good
    assert [clean_waits(value) for value in (REPLACE, None, [REPLACE], 5)] == [{}] * 4
    assert waits_of({"paused_for": good}) == {}, "not paused: nothing to wait for"
