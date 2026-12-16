"""The edges the weekly mutation run found nobody standing on.

Every case here killed at least one change to a pure helper that all the
other tests let through (docs/design/mutation-testing.md): a limit met
exactly, the second entity after one that says nothing, a default nobody
passed. scripts/mutation_targets.json names this file for each module, so a
case belongs here when a module's own test file has no better place for it.
"""

from __future__ import annotations

import logging
from collections.abc import Generator
from datetime import date, datetime, timedelta
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock
from zoneinfo import ZoneInfo

import pytest
from freezegun import freeze_time
from homeassistant.util import dt as dt_util

from custom_components.maintenance_supporter.const import (
    CONF_ARCHIVE_ONEOFF_DAYS,
    CONF_DELETE_ARCHIVED_ONEOFF_DAYS,
    CONF_TRIGGER_IDLE_DAYS,
    CONF_TRIGGER_IDLE_MODE,
    CONF_TRIGGER_VALUE_TEMPLATE,
    DOCUMENT_STORE_KEY,
    DOMAIN,
    IDLE_UNAVAILABLE,
    MaintenanceStatus,
)
from custom_components.maintenance_supporter.helpers import aggregate, dates, retention, saved_views, status, trigger_fallback
from custom_components.maintenance_supporter.helpers import completion_requirements as photos
from custom_components.maintenance_supporter.helpers.entity_analyzer import EntityAnalysis, StatisticsInfo
from custom_components.maintenance_supporter.helpers.threshold_calculator import ThresholdCalculator, ThresholdSuggestions

NOW = datetime(2026, 3, 10, 12, 0, tzinfo=dt_util.UTC)
TODAY = date(2026, 3, 10)


@pytest.fixture(autouse=True)
def mock_dependencies() -> None:
    """Nothing here needs Home Assistant, so a mutant costs no setup of it."""


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations() -> None:
    """See mock_dependencies."""


def _states(readings: dict[str, Any]) -> Any:
    """hass.states.get over {entity: state}."""
    return lambda entity_id: SimpleNamespace(state=str(readings[entity_id]), attributes={}) if entity_id in readings else None


def _ago(**span: float) -> str:
    return (NOW - timedelta(**span)).isoformat()


# ─── trigger_fallback: several entities ──────────────────────────────────


def test_all_is_settled_by_one_entity_that_did_not_reach() -> None:
    """"all" with a sensor that dropped out: no once another said no, open
    while the ones that report said yes."""
    rule = {"trigger_above": 50.0, "entity_logic": "all"}
    evaluate = trigger_fallback.evaluate_threshold
    assert evaluate(_states({"a": 10}), rule, ["a", "gone"]).active is False
    assert evaluate(_states({"a": 90}), rule, ["a", "gone"]).active is None
    assert evaluate(_states({"a": 90, "b": 91}), rule, ["a", "b"]).active is True


def test_any_is_settled_by_one_entity_that_reached() -> None:
    rule = {"trigger_above": 50.0, "entity_logic": "any"}
    evaluate = trigger_fallback.evaluate_threshold
    assert evaluate(_states({"a": 90}), rule, ["gone", "a"]).active is True
    assert evaluate(_states({"a": 10}), rule, ["gone", "a"]).active is None
    assert evaluate(_states({"a": 10, "b": 11}), rule, ["a", "b"]).active is False


# ─── trigger_fallback: the counter's baselines ───────────────────────────


def test_a_stored_state_without_a_baseline_uses_the_configured_one() -> None:
    baseline = trigger_fallback.counter_baseline
    assert baseline({"_trigger_state": {"c": {"change_count": 3}}, "trigger_baseline_value": 40}, "c") == 40.0
    assert baseline({"_trigger_state": {"c": {"baseline_value": 70}}, "trigger_baseline_value": 40}, "c") == 70.0


def test_counter_progress_is_the_entity_furthest_along() -> None:
    progress = trigger_fallback.counter_progress
    rule = {"_trigger_state": {"a": {"baseline_value": 100}, "b": {"baseline_value": 900}, "c": {"baseline_value": 500}}}
    states = _states({"a": 150, "b": 910, "c": 550})
    # An entity without a baseline is passed over, the ones after it are not.
    assert progress(states, rule, ["none", "b", "a"]) == (150.0, 100.0)
    # The same distance: the first one named stays.
    assert progress(states, rule, ["a", "c"]) == (150.0, 100.0)
    # None of them reports: the first baseline, and no reading.
    assert progress(_states({}), rule, ["none", "b", "a"]) == (None, 900.0)
    assert progress(_states({}), {}, ["a"]) == (None, None)


def test_delta_counter_shows_the_reading_that_belongs_to_its_progress() -> None:
    rule = {
        "trigger_delta_mode": True,
        "trigger_target_value": 40,
        "_trigger_state": {"a": {"baseline_value": 100}, "b": {"baseline_value": 900}},
    }
    result = trigger_fallback.evaluate_counter(_states({"a": 150, "b": 910}), rule, ["a", "b"])
    assert (result.current_value, result.active) == (150.0, True)


def test_delta_counter_at_and_under_its_baseline() -> None:
    evaluate = trigger_fallback.evaluate_counter
    rule = {"trigger_delta_mode": True, "trigger_target_value": 40, "_trigger_state": {"a": {"baseline_value": 100}, "b": {"baseline_value": 0}}}
    # Serviced a moment ago: nothing counted yet, and that is a verdict.
    assert evaluate(_states({"a": 100}), rule, ["a"]).active is False
    # Under it: none, but the entity after it still has its say.
    assert evaluate(_states({"a": 99}), rule, ["a"]).active is None
    assert evaluate(_states({"a": 99, "b": 41}), rule, ["a", "b"]).active is True


# ─── trigger_fallback: counts, runtime ───────────────────────────────────


def test_an_entity_that_never_changed_does_not_count_as_reached() -> None:
    rule = {"trigger_target_changes": 5, "entity_logic": "any", "_trigger_state": {"b": {"change_count": 2}}}
    result = trigger_fallback.evaluate_state_change(rule, ["a", "b"])
    assert (result.current_value, result.active) == (2.0, False)


def test_an_entity_that_never_ran_does_not_count_as_reached() -> None:
    rule: dict[str, Any] = {"trigger_runtime_hours": 5, "entity_logic": "any", "_trigger_state": {"b": {"accumulated_seconds": 3600}}}
    result = trigger_fallback.evaluate_runtime(rule, ["a", "b"])
    assert (result.current_value, result.active) == (1.0, False)
    # Nothing on record at all, or no target to compare with: no verdict.
    assert trigger_fallback.evaluate_runtime({"trigger_runtime_hours": 5}, ["a"]).active is None
    assert trigger_fallback.evaluate_runtime({"_trigger_state": {"b": {"accumulated_seconds": 3600}}}, ["b"]).active is None


@pytest.mark.parametrize(
    ("cap", "booked", "accumulated", "hours", "reached"),
    [
        (None, None, 0, 2.0, True),
        (0, None, 0, 2.0, True),  # 0 is no cap
        (1, None, 0, 0.0, False),  # the smallest one is
        (3600, None, 0, 1.0, True),  # nothing booked: the whole session may count
        (3600, 1800, 0, 0.5, False),  # half of it is booked already
        (3600, 4000, 3599, 1.0, False),  # more than allowed: adds nothing, takes nothing
    ],
)
def test_runtime_session_cap(cap: int | None, booked: int | None, accumulated: int, hours: float, reached: bool) -> None:
    """An entity switched on two hours ago, against a target of one hour."""
    state: dict[str, Any] = {"accumulated_seconds": accumulated, "on_since": _ago(hours=2)}
    if booked is not None:
        state["session_booked_seconds"] = booked
    rule: dict[str, Any] = {"trigger_runtime_hours": 1, "_trigger_state": {"a": state}}
    if cap is not None:
        rule["trigger_runtime_max_session_seconds"] = cap
    with freeze_time(NOW):
        result = trigger_fallback.evaluate_runtime(rule, ["a"])
    assert (result.current_value, result.active) == (hours, reached)


# ─── trigger_fallback: a due date, a template ────────────────────────────


def test_due_date_without_a_lead_fires_on_the_instant() -> None:
    evaluate = trigger_fallback.evaluate_due_date
    states = _states({"later": (NOW + timedelta(hours=12)).isoformat(), "now": NOW.isoformat(), "gone": "unavailable", "odd": "soon"})
    result = evaluate(states, {}, ["later"], NOW)
    assert (result.current_value, result.active) == (0.5, False)
    result = evaluate(states, {}, ["now"], NOW)
    assert (result.current_value, result.active) == (0.0, True)
    # The soonest date counts, whatever stands before it.
    result = evaluate(states, {"trigger_days_before": 1}, ["missing", "gone", "odd", "later", "now"], NOW)
    assert (result.current_value, result.active) == (0.0, True)
    result = evaluate(states, {}, ["missing"], NOW)
    assert (result.current_value, result.active) == (None, None)


def test_template_verdicts_as_readings() -> None:
    evaluate = trigger_fallback.evaluate_template

    def says(verdict: bool | None, problem: str | None = None) -> Any:
        return lambda _text: SimpleNamespace(verdict=verdict, problem=problem)

    rule = {CONF_TRIGGER_VALUE_TEMPLATE: "{{ x }}"}
    assert evaluate(says(True), rule) == trigger_fallback.FallbackResult(current_value=1.0, active=True)
    assert evaluate(says(False), rule) == trigger_fallback.FallbackResult(current_value=0.0, active=False)
    assert evaluate(says(None, "odd"), rule) == trigger_fallback.FallbackResult(problem="odd")
    assert evaluate(says(True), {CONF_TRIGGER_VALUE_TEMPLATE: "  "}) == trigger_fallback.FallbackResult(problem="no template")


# ─── trigger_fallback: nothing happened for N days ───────────────────────


def _idle(days: Any, since: dict[str, Any], entities: list[str], *, states: dict[str, Any] | None = None, **rule: Any) -> tuple[float | None, bool | None]:
    config: dict[str, Any] = {CONF_TRIGGER_IDLE_DAYS: days, "_trigger_state": {eid: {"idle_since": value} for eid, value in since.items()}, **rule}
    if states is not None:
        config[CONF_TRIGGER_IDLE_MODE] = IDLE_UNAVAILABLE
    with freeze_time(NOW):
        result = trigger_fallback.evaluate_idle(_states(states or {}), config, entities)
    return result.current_value, result.active


def test_idle_fires_on_the_day_and_not_before() -> None:
    assert _idle(1, {"a": _ago(days=1)}, ["a"]) == (1.0, True)
    assert _idle(2, {"a": _ago(days=1.2345)}, ["a"]) == (1.23, False)
    # Half a day is half a day, and a long time is not a little shorter.
    assert _idle(1, {"a": _ago(hours=12)}, ["a"]) == (0.5, False)
    assert _idle(1000, {"a": _ago(days=1000)}, ["a"]) == (1000.0, True)
    # A start that lies ahead (a clock set back) is no negative quiet.
    assert _idle(1, {"a": _ago(days=-3)}, ["a"]) == (0.0, False)


@pytest.mark.parametrize("days", [None, 0, -1, "soon"])
def test_idle_without_a_usable_number_waits_a_week(days: Any) -> None:
    assert _idle(days, {"a": _ago(days=7)}, ["a"]) == (7.0, True)
    assert _idle(days, {"a": _ago(days=6)}, ["a"]) == (6.0, False)


def test_idle_passes_over_an_entity_without_a_start() -> None:
    since = {"b": _ago(days=9), "c": _ago(days=3)}
    assert _idle(7, since, ["a", "b", "c"]) == (9.0, True)
    assert _idle(7, since, ["a", "c"]) == (3.0, None)
    assert _idle(7, {}, ["a"]) == (None, None)


def test_idle_outage_mode_counts_only_what_does_not_report() -> None:
    since = {"up": _ago(days=30), "down": _ago(days=5)}
    # It reports: not quiet at all, whatever is on record.
    assert _idle(3, since, ["up"], states={"up": "on"}) == (0.0, False)
    # One after the other, both ways round: the longest outage is shown.
    states = {"up": "on", "down": "unavailable"}
    assert _idle(3, since, ["up", "down"], states=states) == (5.0, True)
    assert _idle(3, since, ["down", "up"], states=states) == (5.0, True)
    # An entity Home Assistant does not know is out as well.
    assert _idle(3, since, ["down"], states={}) == (5.0, True)
    # The other mode does not look at the state.
    assert _idle(3, since, ["up"]) == (30.0, True)


# ─── status ──────────────────────────────────────────────────────────────


def _due(interval: date | None, *, active: bool = False, predicted: date | None = None, activated: date | None = None) -> date | None:
    return status.combined_due(interval, trigger_active=active, predicted=predicted, activated=activated, today=TODAY)


def test_combined_due_is_the_later_of_both_legs() -> None:
    before, after = TODAY - timedelta(days=5), TODAY + timedelta(days=5)
    assert _due(None, active=True, activated=after) is None
    # The sensor fired: the interval date, or the activation when that is later.
    assert _due(before, active=True) == before
    assert _due(before, active=True, activated=TODAY) == TODAY
    assert _due(after, active=True, activated=TODAY) == after
    # It did not, and there is a forecast: never in the past.
    assert _due(before, predicted=after) == after
    assert _due(after, predicted=before) == after
    assert _due(before, predicted=before) == TODAY
    # No forecast: the interval date while it lies ahead, from that day on none.
    assert _due(after) == after
    assert _due(TODAY) is None
    assert _due(before) is None


@pytest.mark.parametrize(
    ("warning", "span", "effective"),
    [(7, None, 7), (7, 0, 7), (7, 1, 0), (7, 2, 1), (7, 7, 6), (7, 8, 7), (7, 365, 7), (0, 7, 0)],
)
def test_warning_window_ends_a_day_below_the_interval(warning: int, span: int | None, effective: int) -> None:
    assert status.effective_warning_days(warning, span) == effective


@pytest.mark.parametrize(("clock", "past"), [("08:29:59", False), ("08:30:00", True), ("08:30:01", True)])
def test_schedule_time_counts_from_that_minute(clock: str, past: bool) -> None:
    with freeze_time(dt_util.as_utc(datetime.fromisoformat(f"2026-03-10T{clock}").replace(tzinfo=dt_util.get_default_time_zone()))):
        assert status.is_past_schedule_time("08:30") is past
        assert status.is_past_schedule_time("") is False
        assert status.is_past_schedule_time("noon") is False


def test_status_of_a_task_that_says_nothing_about_pause_or_switch() -> None:
    """Left out, a task is switched on and not paused."""
    result = status.compute_status(
        archived=False,
        days_until_due=-1,
        trigger_active=False,
        all_mode=False,
        warning_days=7,
        past_schedule_time=False,
    )
    assert result == MaintenanceStatus.OVERDUE


# ─── saved_views ─────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("place", "kept"),
    [
        ("home", "home"),
        ("zone.shed", "zone.shed"),
        ("zone." + "a" * 250, "zone." + "a" * 250),  # 255, the longest entity id
        ("zone." + "a" * 251, ""),
        ("garden", ""),
        ("", ""),
        (None, ""),
        (7, ""),
    ],
)
def test_view_place_is_home_a_zone_or_anywhere(place: Any, kept: str) -> None:
    view = saved_views.sanitize_view({"name": "x", "filters": {"place": place}})
    assert view is not None
    assert view["filters"]["place"] == kept


def test_view_id_is_kept_up_to_the_length_delete_accepts() -> None:
    longest = "v" * saved_views.MAX_ID_LENGTH
    kept = saved_views.sanitize_view({"name": "x", "id": longest})
    fresh = saved_views.sanitize_view({"name": "x", "id": longest + "v"})
    assert kept is not None and fresh is not None
    assert kept["id"] == longest
    assert fresh["id"] != longest + "v" and len(fresh["id"]) <= saved_views.MAX_ID_LENGTH


# ─── retention ───────────────────────────────────────────────────────────


def _oneoff(**fields: Any) -> dict[str, Any]:
    return {"id": "t", "schedule_type": "one_time", "due_date": "2026-01-01", "last_performed": "2026-03-01", **fields}


@pytest.mark.parametrize(("days", "archived"), [(0, False), (-1, False), (1, True), (9, True), (10, False)])
def test_archive_window_counts_whole_days(days: int, archived: bool) -> None:
    """Done on 1 March, today is the 10th: nine days. 0 switches it off."""
    assert retention.should_auto_archive(_oneoff(), archive_days=days, today=TODAY) is archived


@pytest.mark.parametrize(
    "task",
    [
        _oneoff(archived_at="2026-03-02T00:00:00+00:00"),
        _oneoff(last_performed=None),
        _oneoff(last_performed="a while ago"),
        {"id": "t", "schedule_type": "time_based", "interval_days": 30, "last_performed": "2026-03-01"},
    ],
)
def test_only_a_finished_one_off_is_archived(task: dict[str, Any]) -> None:
    assert retention.should_auto_archive(task, archive_days=1, today=TODAY) is False


@pytest.mark.parametrize(("days", "deleted"), [(0, False), (-1, False), (1, True), (5, True), (6, False)])
def test_delete_window_counts_whole_days(days: int, deleted: bool) -> None:
    task = _oneoff(archived_at="2026-03-05T12:00:00+00:00", archived_reason="auto")
    assert retention.should_auto_delete(task, delete_days=days, today=TODAY) is deleted


def test_only_an_auto_archive_without_money_is_deleted() -> None:
    def deleted(**fields: Any) -> bool:
        task = {**_oneoff(archived_at="2026-03-01T12:00:00+00:00", archived_reason="auto"), **fields}
        return retention.should_auto_delete(task, delete_days=1, today=TODAY)

    done = {"timestamp": "2026-03-01T08:00:00+00:00", "type": "completed"}
    assert deleted() is True
    assert deleted(history=[done]) is True
    assert deleted(history=[done, {**done, "cost": 12.5}]) is False
    assert deleted(archived_reason="manual") is False
    assert deleted(archived_reason=None) is False
    assert deleted(archived_at=None) is False
    assert deleted(archived_at="once") is False


def test_retention_days_from_a_hand_edited_setting() -> None:
    assert retention._coerce_int("30", 7) == 30
    assert retention._coerce_int(None, 7) == 7
    assert retention._coerce_int("soon", 7) == 7


class _Objects:
    """The object entries a sweep walks, without Home Assistant behind them."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch, *entries: Any, documents: dict[str, dict[str, Any]] | None = None, **options: Any) -> None:
        self.entries = list(entries)
        self.reload = AsyncMock()
        self.removed: list[str] = []
        self.written: dict[str, dict[str, Any]] = {}
        self.deleted: list[str] = []
        self.store = None if documents is None else SimpleNamespace(documents=documents, async_remove=self._remove)
        data = {} if self.store is None else {DOMAIN: {DOCUMENT_STORE_KEY: self.store}}
        self.hass: Any = SimpleNamespace(data=data, config_entries=SimpleNamespace(async_reload=self.reload))
        for module in (retention, aggregate):
            monkeypatch.setattr(module, "get_object_entries", lambda _hass: self.entries)
            monkeypatch.setattr(module, "store_of", lambda entry: entry.store)
            monkeypatch.setattr(module, "merged_tasks", lambda entry: entry.tasks)
        monkeypatch.setattr(retention, "get_global_options", lambda _hass: options)
        monkeypatch.setattr(retention, "write_tasks", lambda _hass, entry, updates: self.written.update({entry.title: updates}))
        monkeypatch.setattr(retention, "async_delete_task", self._delete)

    async def _remove(self, doc_id: str) -> None:
        self.removed.append(doc_id)

    async def _delete(self, _hass: Any, _entry: Any, task_id: str) -> bool:
        self.deleted.append(task_id)
        return task_id != "gone"


def _object(title: str, tasks: dict[str, Any] | None = None, *, store: Any = "loaded", **data: Any) -> Any:
    return SimpleNamespace(title=title, entry_id=title, store=store, tasks=tasks or {}, data={"tasks": dict(tasks or {}), **data})


async def test_sweep_goes_on_past_objects_with_nothing_to_do(monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.INFO)
    done = _oneoff(last_performed="2026-03-01")
    aged = _oneoff(archived_at="2026-03-01T12:00:00+00:00", archived_reason="auto")
    moved = _object("moved", {"elsewhere": done, "here": done})
    del moved.data["tasks"]["elsewhere"]  # the Store still knows it, the entry does not
    world = _Objects(
        monkeypatch,
        _object("not loaded", {"a": done}, store=None),
        _object("nothing to do", {"b": _oneoff(last_performed=None)}),
        moved,
        _object("old", {"gone": aged, "c": aged, "d": aged}),
        **{CONF_ARCHIVE_ONEOFF_DAYS: 9, CONF_DELETE_ARCHIVED_ONEOFF_DAYS: 9},
    )
    with freeze_time(NOW):
        await retention.async_run_retention_sweep(world.hass)
    assert list(world.written) == ["moved"]
    assert list(world.written["moved"]) == ["here"]
    assert world.written["moved"]["here"]["archived_reason"] == "auto"
    assert dates.stamp_instant(world.written["moved"]["here"]["archived_at"]) == NOW
    assert world.deleted == ["gone", "c", "d"]
    assert [call.args for call in world.reload.await_args_list] == [("moved",), ("old",)], "each once, and only these"
    assert "Auto-deleted 2 archived one-off task(s) in old" in caplog.text


@pytest.mark.parametrize(("archive", "delete", "written", "deleted"), [(1, 0, True, False), (0, 1, False, True), (1, 1, True, True), (0, 0, False, False)])
async def test_sweep_with_one_of_its_two_halves_switched_off(
    monkeypatch: pytest.MonkeyPatch, archive: int, delete: int, written: bool, deleted: bool
) -> None:
    done = _oneoff(last_performed="2026-03-09")
    aged = _oneoff(archived_at="2026-03-09T12:00:00+00:00", archived_reason="auto")
    world = _Objects(
        monkeypatch, _object("x", {"done": done, "aged": aged}), **{CONF_ARCHIVE_ONEOFF_DAYS: archive, CONF_DELETE_ARCHIVED_ONEOFF_DAYS: delete}
    )
    with freeze_time(NOW):
        await retention.async_run_retention_sweep(world.hass)
    assert (bool(world.written), bool(world.deleted), world.reload.await_count) == (written, deleted, int(written or deleted))


# ─── photos that never became part of a record ───────────────────────────


def _photo(**fields: Any) -> dict[str, Any]:
    return {"kind": "file", "completion_photo": True, "tags": ["photo"], "object_id": "o", "added_at": _ago(hours=24), **fields}


async def test_photo_sweep_removes_what_is_a_day_old_and_belongs_to_nothing(monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.INFO)
    documents = {
        "no date": _photo(added_at=None),
        "fresh": _photo(added_at=_ago(hours=23, minutes=59)),
        "a day": _photo(),
        "older": _photo(added_at=_ago(days=9)),
        "manual": _photo(tags=["manual"]),
    }
    world = _Objects(monkeypatch, _object("x"), documents=documents)
    with freeze_time(NOW):
        assert await retention.async_sweep_unattached_photos(world.hass) == 2
        assert world.removed == ["a day", "older"]
        assert "Removed 2 completion photo(s)" in caplog.text
        # Nothing to judge, or nothing to judge it by.
        assert await retention.async_sweep_unattached_photos(_Objects(monkeypatch, documents={}).hass) == 0
        assert await retention.async_sweep_unattached_photos(_Objects(monkeypatch).hass) == 0
        unread = _Objects(monkeypatch, _object("x"), _object("not loaded", store=None), documents=documents)
        assert await retention.async_sweep_unattached_photos(unread.hass) == 0
        assert unread.removed == []


@pytest.mark.parametrize(
    ("change", "unattached"),
    [
        ({}, True),
        ({"tags": ("photo",)}, True),
        ({"kind": "weblink"}, False),
        ({"completion_photo": False}, False),
        ({"completion_photo": None}, False),
        ({"tags": ["photo", "receipt"]}, False),
        ({"tags": None}, False),
        ({"task_ids": ["t"]}, False),
        ({"part_ids": ["p"]}, False),
    ],
)
def test_only_a_lone_completion_photo_is_unattached(change: dict[str, Any], unattached: bool) -> None:
    assert photos.is_unattached_photo(_photo(**change), "d", set()) is unattached
    assert photos.is_unattached_photo(_photo(**change), "d", {"d"}) is False


def test_photo_references_of_every_object(monkeypatch: pytest.MonkeyPatch) -> None:
    history = [{"photo_doc_ids": ["h1", "h2"]}, {"photo_doc_id": "h3"}, "not an entry", {}]
    parts = {"p1": {"doc_id": "d1"}, "p2": {"doc_id": None}, "p3": "not a part"}
    entries = [_object("a", {"t": {"history": history}, "u": {}}, parts=parts), _object("b", {"t": {"history": None}})]
    everything = {"h1", "h2", "h3", "d1"}
    assert photos.photo_references(_Objects(monkeypatch, *entries).hass) == everything
    unread = [_object("c", store=None), *entries]
    assert photos.photo_references(_Objects(monkeypatch, *unread).hass) is None
    assert photos.photo_references(_Objects(monkeypatch, *unread).hass, strict=False) == everything


def test_unattached_photos_of_one_object_or_of_all(monkeypatch: pytest.MonkeyPatch) -> None:
    documents = {"a": _photo(object_id="one"), "b": _photo(object_id="two"), "c": _photo(object_id="one", tags=["manual"])}
    ids = photos.unattached_photo_ids
    assert ids(_Objects(monkeypatch, documents=documents).hass) == ["a", "b"]
    assert ids(_Objects(monkeypatch, documents=documents).hass, "one") == ["a"]
    assert ids(_Objects(monkeypatch).hass) == []
    unread = _object("x", store=None)
    assert ids(_Objects(monkeypatch, unread, documents=documents).hass) is None
    assert ids(_Objects(monkeypatch, unread, documents=documents).hass, strict=False) == ["a", "b"]


def test_only_own_files_count_as_the_photo_of_a_completion(monkeypatch: pytest.MonkeyPatch) -> None:
    documents = {"mine": _photo(), "link": _photo(kind="weblink"), "theirs": _photo(object_id="other")}
    own = photos.own_photo_doc_ids
    hass = _Objects(monkeypatch, documents=documents).hass
    assert own(hass, "o", ["unknown", "theirs", "link", "mine"]) == ["mine"]
    assert own(hass, "o", []) == own(hass, "o", None) == []
    assert own(_Objects(monkeypatch).hass, "o", ["mine"]) == []


def test_quick_complete_is_on_with_an_empty_prefill_too() -> None:
    assert photos.quick_complete_on({"quick_complete_defaults": {}}) is True
    assert photos.quick_complete_on({"quick_complete_defaults": None}) is photos.quick_complete_on({}) is photos.quick_complete_on(None) is False
    assert photos.quick_complete_values({"quick_complete_defaults": {"cost": 5}}) == {"cost": 5}
    assert photos.quick_complete_values({}) == photos.quick_complete_values(None) == {}


def test_a_completion_that_asks_nobody_has_only_the_prefill() -> None:
    task = {"required_completion_fields": ["notes", "cost", "photo", "user"]}
    missing = photos.unattended_missing_fields
    assert missing(task) == missing(task, prefill={}) == ["notes", "cost", "photo", "user"]
    assert missing(task, prefill={"notes": "swapped", "cost": 0}) == ["photo", "user"]
    assert missing({}) == missing(None) == missing({}, prefill={"cost": 1}) == []


# ─── threshold_calculator ────────────────────────────────────────────────


async def _suggest(state: Any, statistics: StatisticsInfo | None = None, *, attribute: str | None = None, **attributes: Any) -> ThresholdSuggestions:
    """What the calculator proposes for one sensor, without a recorder."""
    hass: Any = SimpleNamespace(states=SimpleNamespace(get=lambda _eid: None if state is None else SimpleNamespace(state=str(state), attributes=attributes)))
    analysis = EntityAnalysis(entity_id="sensor.x", statistics=statistics)
    return await ThresholdCalculator(hass).async_calculate_suggestions("sensor.x", attribute, analysis)


async def test_suggestions_without_statistics_stand_around_the_reading() -> None:
    result = await _suggest(40.126, unit_of_measurement="°C")
    assert (result.current_value, result.suggested_above, result.suggested_below) == (40.13, 60.19, 20.06)
    assert (result.unit, result.data_period_days, result.average) == ("°C", 0, None)
    # Half of nothing is nothing: around zero and below it, ten either way.
    assert (await _suggest(1)).suggested_above == 1.5
    for reading, above, below in ((0, 10.0, -10.0), (-5.126, 4.87, -15.13)):
        result = await _suggest(reading)
        assert (result.suggested_above, result.suggested_below) == (above, below)
        assert result.current_value == round(reading, 2)
    # Statistics that hold nothing are none.
    assert (await _suggest(40, StatisticsInfo(has_data=False, percentile_90=1, percentile_10=1))).suggested_above == 60.0


async def test_suggestions_from_statistics_stand_a_fifth_outside_the_usual_range() -> None:
    stats = StatisticsInfo(
        has_data=True,
        period_days=30,
        mean=50.0,
        minimum=10.0,
        maximum=90.0,
        std_dev=2.0,
        percentile_10=20.13,
        percentile_90=80.13,
        recent_trend="rising",
    )
    assert await _suggest(44.449, stats, unit_of_measurement="%") == ThresholdSuggestions(
        current_value=44.45,
        unit="%",
        average=50.0,
        minimum=10.0,
        maximum=90.0,
        suggested_above=96.16,
        suggested_below=16.1,
        data_period_days=30,
        percentile_10=20.13,
        percentile_90=80.13,
        trend="rising",
    )


async def test_suggestions_that_would_cross_go_by_the_spread() -> None:
    """Below zero the fifth points the wrong way (-10 * 1.2 < -10 * 0.8)."""

    async def limits(**stats: Any) -> tuple[float | None, float | None]:
        result = await _suggest(-10, StatisticsInfo(has_data=True, **stats))
        return result.suggested_above, result.suggested_below

    below_zero = {"percentile_10": -10.0, "percentile_90": -10.0}
    assert await limits(**below_zero, mean=-10.0, std_dev=1.2345) == (-7.53, -12.47)
    assert await limits(**below_zero, mean=-10.0) == (-12.0, -8.0)
    assert await limits(**below_zero, std_dev=1.0) == (-12.0, -8.0)
    # The same value on both sides is crossed already.
    assert await limits(percentile_10=0.0, percentile_90=0.0, mean=0.0, std_dev=1.5) == (3.0, -3.0)
    # One side alone has nothing to cross.
    assert await limits(percentile_90=10.0) == (12.0, None)
    assert await limits(percentile_10=10.0) == (None, 8.0)


async def test_suggestions_for_what_cannot_be_read_are_empty() -> None:
    assert await _suggest(None) == ThresholdSuggestions()
    assert ThresholdSuggestions().data_period_days == 0
    assert await _suggest("unknown", unit_of_measurement="V") == ThresholdSuggestions(unit="V")
    assert (await _suggest("on", attribute="level", level=10)).suggested_above == 15.0
    # An attribute the entity does not have counts as 0.
    assert (await _suggest("on", attribute="level")).current_value == 0.0


# ─── dates ───────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("anchor", "n", "unit", "day", "result"),
    [
        ("2026-01-31", 1, "months", None, "2026-02-28"),
        ("2028-01-31", 1, "months", None, "2028-02-29"),
        ("2026-02-28", 1, "months", 31, "2026-03-31"),
        ("2026-11-15", 1, "months", None, "2026-12-15"),
        ("2026-12-15", 1, "months", None, "2027-01-15"),
        ("2026-12-15", 13, "months", None, "2028-01-15"),
        ("2028-02-29", 1, "years", None, "2029-02-28"),
        ("2026-03-10", 2, "years", None, "2028-03-10"),
        ("2026-03-10", 2, "weeks", None, "2026-03-24"),
        ("2026-03-10", 2, "days", None, "2026-03-12"),
        ("2026-03-10", 2, "fortnights", None, "2026-03-12"),
    ],
)
def test_interval_steps_by_the_calendar(anchor: str, n: int, unit: str, day: int | None, result: str) -> None:
    assert dates.add_interval(date.fromisoformat(anchor), n, unit, day=day) == date.fromisoformat(result)


def test_interval_past_the_calendar_is_no_date() -> None:
    assert dates.try_add_interval(date(9999, 12, 1), 1, "months") is None
    assert dates.try_add_interval(date(9999, 12, 31), 1) is None
    assert dates.try_add_interval(date(9999, 12, 30), 1) == date(9999, 12, 31)


@pytest.mark.parametrize(
    ("n", "unit", "days"),
    [(1, "days", 1), (1, "weeks", 7), (1, "months", 31), (2, "months", 59), (6, "months", 181), (1, "years", 365), (-1, "days", 0), (9999, "years", 2921573)],
)
def test_interval_span(n: int, unit: str, days: int) -> None:
    assert dates.interval_span_days(n, unit) == days


@pytest.mark.parametrize(
    ("nth", "weekday", "day"),
    [(1, 6, 1), (1, 0, 2), (1, 5, 7), (2, 6, 8), (4, 6, 22), (5, 6, 29), (5, 0, 30), (5, 1, 31), (5, 2, None), (-1, 1, 31), (-1, 2, 25), (-1, 0, 30)],
)
def test_nth_weekday_in_a_month_that_begins_on_a_sunday(nth: int, weekday: int, day: int | None) -> None:
    """March 2026: the 1st is a Sunday, the 31st a Tuesday."""
    assert dates.nth_weekday_of_month(2026, 3, nth, weekday) == (date(2026, 3, day) if day else None)


def test_next_weekday_starts_on_the_day_or_after_it() -> None:
    tuesday = TODAY
    following = dates.next_weekday_in_set
    assert following(tuesday, (1,), inclusive=True) == tuesday
    assert following(tuesday, (1,), inclusive=False) == tuesday + timedelta(days=7)
    assert following(tuesday, (0,), inclusive=True) == tuesday + timedelta(days=6)
    assert following(tuesday, (2, 4), inclusive=False) == tuesday + timedelta(days=1)


def test_next_nth_weekday_starts_on_the_day_or_after_it() -> None:
    following = dates.next_nth_weekday
    second_tuesday = TODAY  # 10 March 2026
    assert following(second_tuesday, 2, 1, inclusive=True) == second_tuesday
    assert following(second_tuesday, 2, 1, inclusive=False) == date(2026, 4, 14)
    assert following(second_tuesday, 2, 1, (1, 7), inclusive=True) == date(2026, 7, 14)
    # A fifth Sunday in February: 2032, then not before 2060.
    assert following(second_tuesday, 5, 6, (2,), inclusive=True) == date(2032, 2, 29)
    assert following(date(2032, 2, 29), 5, 6, (2,), inclusive=False) == date(2060, 2, 29)
    assert following(second_tuesday, 5, 6, (13,), inclusive=True) is None


def test_next_day_of_month_starts_on_the_day_or_after_it() -> None:
    following = dates.next_day_of_month
    assert following(TODAY, 10, inclusive=True) == TODAY
    assert following(TODAY, 10, inclusive=False) == date(2026, 4, 10)
    assert following(TODAY, 9, inclusive=True) == date(2026, 4, 9)
    assert following(TODAY, 31, (2,), inclusive=True) == date(2027, 2, 28)
    assert following(TODAY, -1, inclusive=True) == date(2026, 3, 31)
    assert following(date(2026, 4, 30), -1, inclusive=False) == date(2026, 5, 31)
    assert following(TODAY, 1, (13,), inclusive=True) is None


def test_roll_back_gives_up_after_two_weeks(monkeypatch: pytest.MonkeyPatch) -> None:
    """14 March 2026 is a Saturday."""
    saturday = date(2026, 3, 14)
    assert dates.roll_back_to_business_day(saturday) == date(2026, 3, 13)
    assert dates.roll_back_to_business_day(date(2026, 3, 13)) == date(2026, 3, 13)
    for back, found in ((13, True), (14, False)):
        open_day = saturday - timedelta(days=back)
        monkeypatch.setattr(dates, "is_business_day", lambda day, open_day=open_day: day == open_day)
        assert dates.roll_back_to_business_day(saturday) == (open_day if found else saturday)


@pytest.mark.parametrize(
    ("text", "result"),
    [("08:30", "08:30"), ("08:30:59", "08:30"), (" 23:59 ", "23:59"), ("00:00", "00:00"), ("24:00", None), ("08:60", None), ("noon", None), ("", None), (830, None)],
)
def test_time_of_day(text: Any, result: str | None) -> None:
    assert dates.normalize_hhmm(text) == result


def test_text_that_is_a_date_and_text_that_is_not() -> None:
    assert dates.parse_iso_date("2026-03-10") == TODAY
    assert dates.parse_iso_date("") is None
    assert dates.parse_iso_date(None) is None
    assert dates.parse_iso_date("10.03.2026") is None
    assert dates.canonical_iso_date("20260310") == "2026-03-10"
    assert dates.canonical_iso_date("2026-02-30") is None
    warnings: list[str] = []
    assert dates.import_day(None, "Installed", warnings) is None
    assert dates.import_day("", "Installed", warnings) is None
    assert dates.import_day("20260310", "Installed", warnings) == "2026-03-10"
    assert warnings == []
    assert dates.import_day("10.03.2026", "Installed", warnings) is None
    assert dates.import_day(20260310, "Installed", warnings) is None
    assert warnings == ["Installed '10.03.2026' is not a date — dropped", "Installed 20260310 is not a date — dropped"]


@pytest.fixture
def berlin() -> Generator[ZoneInfo]:
    """Home Assistant in a time zone that is not UTC."""
    before, zone = dt_util.get_default_time_zone(), ZoneInfo("Europe/Berlin")
    dt_util.set_default_time_zone(zone)
    yield zone
    dt_util.set_default_time_zone(before)


def test_stamps_of_every_kind_by_the_local_clock(berlin: ZoneInfo) -> None:
    after_midnight = datetime(2026, 3, 10, 0, 30, tzinfo=berlin)
    in_utc = after_midnight.astimezone(dt_util.UTC)
    # The local day of a stamp written in another offset, where it is the 9th still.
    assert in_utc.day == 9
    assert dates.local_date_from_iso(in_utc.isoformat()) == "2026-03-10"
    assert dates.local_date_from_iso("2026-03-10T00:30:00") == "2026-03-10"
    assert dates.local_date_from_iso("2026-03-09 and more") == "2026-03-09"
    for nothing in ("", None, 7, "2026-99-99"):
        assert dates.local_date_from_iso(nothing) is None
    assert dates.local_moment(datetime(2026, 3, 10, 0, 30)) == after_midnight
    assert (dates.local_moment(in_utc).day, dates.local_moment(in_utc).hour) == (10, 0)
    # One instant, however it was written down; what cannot be read is first.
    assert dates.stamp_instant(after_midnight.isoformat()) == dates.stamp_instant(in_utc.isoformat()) == dates.stamp_instant("2026-03-10T00:30:00")
    for nothing in ("", None, 7, "soon", "0001-01-01T00:00:00+14:00"):
        assert dates.stamp_instant(nothing) < dates.stamp_instant("0001-01-03")
    # Our own stamps without an offset are UTC.
    assert dates.parse_persisted_utc("2026-03-09T23:30:00") == datetime(2026, 3, 9, 23, 30, tzinfo=dt_util.UTC)
    assert dates.parse_persisted_utc("2026-03-09T23:30:00+01:00") == datetime(2026, 3, 9, 22, 30, tzinfo=dt_util.UTC)
    for nothing in ("", None, "soon"):
        assert dates.parse_persisted_utc(nothing) is None


def test_past_dated_is_a_day_before_today(berlin: ZoneInfo) -> None:
    with freeze_time(datetime(2026, 3, 10, 12, 0, tzinfo=berlin)):
        assert dates.is_past_dated(None) is False
        assert dates.is_past_dated(datetime(2026, 3, 10, 0, 0)) is False
        assert dates.is_past_dated(datetime(2026, 3, 9, 23, 59)) is True
        assert dates.is_past_dated(datetime(2026, 3, 11, 0, 0)) is False
        # Half past midnight here is still the 9th in UTC, and today all the same.
        assert dates.is_past_dated(datetime(2026, 3, 9, 23, 30, tzinfo=dt_util.UTC)) is False


def test_a_reported_due_date_in_every_form(berlin: ZoneInfo) -> None:
    midnight = datetime(2026, 3, 10, tzinfo=berlin)
    assert dates.due_instant("2026-03-10") == midnight
    assert dates.due_instant(" 2026-03-10 ") == midnight
    assert dates.due_instant(TODAY) == midnight
    assert dates.due_instant("2026-03-10T06:00:00") == midnight + timedelta(hours=6)
    assert dates.due_instant(datetime(2026, 3, 10, 6)) == midnight + timedelta(hours=6)
    assert dates.due_instant(NOW.isoformat()) == NOW
    assert dates.due_instant(NOW) == NOW
    for nothing in ("", "  ", "2026-13-45", "whenever", None, 7):
        assert dates.due_instant(nothing) is None


def test_days_until_to_the_minute_and_a_half() -> None:
    assert dates.days_until(NOW + timedelta(days=1.23456), NOW) == 1.235
    assert dates.days_until(NOW - timedelta(days=1000), NOW) == -1000.0
    assert dates.days_until(NOW + timedelta(days=1000), NOW) == 1000.0
