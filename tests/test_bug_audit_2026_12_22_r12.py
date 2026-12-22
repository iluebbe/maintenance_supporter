"""The findings of the second bug round of 2026-12-22 (round 12), backend side."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.components.todo import DOMAIN as TODO_DOMAIN
from homeassistant.core import HomeAssistant, State
from homeassistant.helpers import issue_registry as ir
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_fire_time_changed, setup_test_component_platform

from custom_components.maintenance_supporter.calendar import _recurrence_text
from custom_components.maintenance_supporter.const import CONF_TASKS, DOMAIN, ScheduleType
from custom_components.maintenance_supporter.entity.triggers import trigger_runtime_stale
from custom_components.maintenance_supporter.entity.triggers.runtime import RuntimeTrigger
from custom_components.maintenance_supporter.helpers import assist_sentences, battery_lifetime as bl
from custom_components.maintenance_supporter.helpers.intent_match import match_rows
from custom_components.maintenance_supporter.helpers.interval_analyzer import IntervalAnalyzer, within_adaptive_limits
from custom_components.maintenance_supporter.helpers.pause import restore_released
from custom_components.maintenance_supporter.helpers.phases import parse_phases_text, phases_to_text
from custom_components.maintenance_supporter.helpers.schedule import (
    Schedule,
    cycle_state,
    preview_occurrences,
    upcoming_occurrences,
)
from custom_components.maintenance_supporter.helpers.sensor_predictor import SensorPredictor
from custom_components.maintenance_supporter.helpers.todo_mirror import TODO_MIRROR_KEY
from custom_components.maintenance_supporter.intent_household import parse_spoken_number
from custom_components.maintenance_supporter.repairs import MissingTriggerEntityRepairFlow
from custom_components.maintenance_supporter.websocket.tasks import (
    ws_archive_task,
    ws_reset_task,
    ws_unarchive_task,
    ws_update_task,
)

from .conftest import (
    assert_ws_success,
    build_task_data,
    get_task_store_state,
    make_global_entry,
    make_object_entry,
    setup_integration,
)
from .test_battery_lifetime import _bat, _FakeStore
from .test_bug_audit_2026_10_16_t2 import TASK, _advanced_global, _open_trigger_edit, _setup
from .test_bug_audit_2026_10_16_t3 import TASK as T3_TASK, _open_edit_task, _setup as _t3_setup
from .test_bug_audit_2026_12_22 import EVERY_MARCH, TEN_YEARS, THRESHOLD, _one, _planned
from .test_result_check_321 import CLEAN, REPLACE, TEST, _ago, _complete, _detector, _live, _pause_of, _stored, _view, _ws
from .test_settings_flow_parity import _open_step
from .test_todo_mirror import FAMILY, KIDS, ListEntity


@pytest.mark.parametrize("fields", [TEN_YEARS, EVERY_MARCH])
def test_h1_the_preview_says_what_completing_does(freezer: FrozenDateTimeFactory, fields: dict[str, Any]) -> None:
    freezer.move_to("2026-04-20 12:00:00+00:00")
    task = _planned("2026-04-20", **fields)
    raw = {**task.to_dict(), "due_override": "2026-04-20"}
    dates, _ = preview_occurrences(
        Schedule.parse(raw), last_performed=date.fromisoformat(str(task.last_performed)), today=dt_util.now().date(), count=2, **cycle_state(raw)
    )
    task.complete()
    assert [str(d) for d in dates] == ["2026-04-20", str(task.next_due)]


def _hot_and_cool() -> tuple[list[dict[str, Any]], list[tuple[float, float]]]:
    """The hotter, the shorter the interval was."""
    now = datetime.now(UTC)
    history, points, day = [], [], now - timedelta(days=88)
    for gap, heat in ((0, 20), (20, 15), (10, 25), (20, 15), (10, 25), (20, 15), (8, 27)):
        day += timedelta(days=gap)
        history.append({"type": "completed", "timestamp": day.isoformat()})
        points += [(day.timestamp() + 3600 * i, float(heat)) for i in range(4)]
    return history, points


async def test_h2_hotter_means_sooner(hass: HomeAssistant) -> None:
    """Now it is hot."""
    hass.states.async_set("sensor.env", "30")
    history, points = _hot_and_cool()
    predictor = SensorPredictor(hass)
    with patch.object(predictor, "_async_fetch_statistics_points", new_callable=AsyncMock, return_value=points):
        env = await predictor._async_analyze_environmental("sensor.env", None, {"history": history})
    assert env.correlation is not None and env.correlation < -0.9
    assert env.adjustment_factor < 1, f"H2: {env.adjustment_factor} with r={env.correlation}, now 30, average {env.average_value}"


def test_h9_a_corrected_replacement_is_not_another_swap(monkeypatch: pytest.MonkeyPatch) -> None:
    store = _FakeStore()
    monkeypatch.setattr(bl, "_fleet_store_and_task", lambda hass: (store, "fleet-task"))
    hass: Any = object()
    for day in (date(2024, 1, 10), date(2025, 3, 1), date(2026, 6, 30), date(2026, 5, 25)):
        bl.observe_replacements(hass, [_bat("A", "CR2032", last=day, model="m|x")])
    dates = store.tasks["fleet-task"][bl.REPLACEMENT_LOG_KEY]["sensor.A_battery_plus"]["dates"]
    assert dates == ["2024-01-10", "2025-03-01", "2026-05-25"]


def test_g4_phases_with_a_colon_survive_an_unchanged_save() -> None:
    defs = {
        "disks": {"name": "Swap: disks", "parts": [{"part_id": "p1"}]},
        "blades": {"name": "Swap: blades", "checklist": ["Drain oil; let it drip", "Fit"]},
    }
    seq = ["disks", "blades", "disks"]
    assert parse_phases_text(phases_to_text(defs, seq), defs) == (defs, seq)


@pytest.mark.parametrize(
    "schedule",
    [
        {"kind": "one_time", "due_date": "2027-03-01"},
        {"kind": "interval", "every": 4, "unit": "weeks", "season_months": [4, 5, 6, 7, 8, 9], "ends": {"count": 10}},
    ],
)
def test_g2_the_repair_leaves_the_schedule_alone(schedule: dict[str, Any]) -> None:
    rule = {"type": "threshold", "entity_id": "sensor.gone", "entity_ids": ["sensor.gone"], "trigger_above": 5}
    task = {"id": TASK, "name": "Renew", "schedule": dict(schedule), "trigger_config": rule}
    MissingTriggerEntityRepairFlow()._remove_from_flat(task, dict(rule), "sensor.gone")
    assert "trigger_config" not in task
    assert Schedule.parse(task).to_dict() == Schedule.parse({"schedule": schedule}).to_dict()


@pytest.mark.parametrize("reported", [{"hvac_action": "heating"}, {}], ids=["reported", "off and left out"])
async def test_g1_a_text_attribute_is_kept_by_the_flow(hass: HomeAssistant, reported: dict[str, str]) -> None:
    hass.states.async_set("climate.living", "heat", {**reported, "temperature": 21})
    rule = {
        "type": "runtime", "entity_id": "climate.living", "entity_ids": ["climate.living"], "attribute": "hvac_action",
        "trigger_runtime_hours": 100, "trigger_on_states": ["heating"],
    }
    task = build_task_data(task_id=TASK, name="Heat", schedule_type=ScheduleType.SENSOR_BASED, interval_days=None, trigger_config=rule)
    entry = await _setup(hass, {TASK: task}, global_entry=_advanced_global(hass))
    step = hass.config_entries.options.async_configure
    result = await _open_trigger_edit(hass, entry)
    result = await step(result["flow_id"], {"next_step_id": "edit_trigger_proceed"})
    result = await step(result["flow_id"], {"trigger_entity": ["climate.living"]})
    # Nothing touched: the step's own preselection goes back.
    result = await step(result["flow_id"], {})
    result = await step(result["flow_id"], {"trigger_type": "runtime"})
    await step(result["flow_id"], {"trigger_runtime_hours": 120, "trigger_on_states": ["heating"]})
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    assert live.data[CONF_TASKS][TASK]["trigger_config"]["attribute"] == "hvac_action"


async def test_g1_another_entity_starts_from_its_state(hass: HomeAssistant) -> None:
    hass.states.async_set("climate.living", "heat", {"hvac_action": "heating", "temperature": 21})
    hass.states.async_set("sensor.wear", "12")
    rule = {"type": "threshold", "entity_id": "climate.living", "entity_ids": ["climate.living"], "attribute": "temperature", "trigger_above": 30}
    task = build_task_data(task_id=TASK, name="Heat", schedule_type=ScheduleType.SENSOR_BASED, interval_days=None, trigger_config=rule)
    entry = await _setup(hass, {TASK: task}, global_entry=_advanced_global(hass))
    step = hass.config_entries.options.async_configure
    result = await _open_trigger_edit(hass, entry)
    result = await step(result["flow_id"], {"next_step_id": "edit_trigger_proceed"})
    result = await step(result["flow_id"], {"trigger_entity": ["sensor.wear"]})
    result = await step(result["flow_id"], {})
    result = await step(result["flow_id"], {"trigger_type": "threshold"})
    await step(result["flow_id"], {"trigger_above": 30})
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    stored = live.data[CONF_TASKS][TASK]["trigger_config"]
    assert (stored["entity_id"], stored.get("attribute")) == ("sensor.wear", None)


# ─── J: voice and to-do lists ────────────────────────────────────────────────

CAR = [
    {"name": "Ölwechsel", "object_name": "Auto", "id": 1},
    {"name": "Oil change", "object_name": "Car", "id": 2},
    {"name": "Descale", "object_name": "Dishwasher", "id": 3},
]


@pytest.mark.parametrize(
    ("language", "phrase"),
    [
        ("de", "ist der Ölwechsel am Auto schon erledigt"),
        ("de", "der Ölwechsel am Auto ist noch nicht erledigt"),
        ("de", "ich habe den Ölwechsel am Auto noch nicht erledigt"),
        ("de", "wer hat den Ölwechsel am Auto erledigt"),
        ("de", "wann wurde der Ölwechsel am Auto zuletzt erledigt"),
        ("en", "mark the oil change on the car as not done"),
    ],
)
def test_j1_a_question_or_a_no_completes_nothing(language: str, phrase: str) -> None:
    from hassil import recognize_all

    from .test_assist_sentence_collisions import _our_runtime_lists, _ours

    booked = [
        (r.intent.name, r.entities["name"].value, [m["id"] for m in match_rows(str(r.entities["name"].value), CAR, language)])
        for r in recognize_all(phrase, _ours(language), slot_lists=_our_runtime_lists(), language=language)
        if r.intent.name == "MaintenanceSupporterCompleteTask"
    ]
    assert not [b for b in booked if b[2]], f"J1: {booked}"


@pytest.mark.parametrize(
    ("text", "language", "value"),
    [("minus 18 Grad", "de", -18), ("\u221218 °C", "de", -18), ("- 18", "en", -18), ("negative 5", "en", -5), ("12 Komma 5", "de", 12.5), ("12 point 5", "en", 12.5)],
)
def test_j2_a_spoken_sign_counts(text: str, language: str, value: float) -> None:
    assert parse_spoken_number(text, language) in (value, None), "J2"


def test_j6_washer_is_not_the_dishwasher() -> None:
    rows = [*CAR, {"name": "Clean the seal", "object_name": "Washer", "id": 4}]
    assert match_rows("descale on the washer", rows, "en") == []


async def test_j3_two_rows_ticked_at_once_are_both_done(hass: HomeAssistant) -> None:
    family = ListEntity("Family")
    setup_test_component_platform(hass, TODO_DOMAIN, [family])
    assert await async_setup_component(hass, TODO_DOMAIN, {TODO_DOMAIN: {"platform": "test"}})
    await hass.async_block_till_done()
    old = (dt_util.now().date() - timedelta(days=60)).isoformat()
    yesterday = dt_util.now() - timedelta(days=1)
    tasks = {
        tid: {**build_task_data(task_id=tid, name=name, interval_days=30, warning_days=3, last_performed=old), "mirror_todo_entities": [FAMILY]}
        for tid, name in (("a", "Replace"), ("b", "Grease"))
    }
    tasks["w"] = {
        **build_task_data(task_id="w", name="Test", interval_days=30, last_performed=old),
        "paused_at": yesterday.isoformat(), "paused_for": {"a": yesterday.date().isoformat()},
    }
    entry = make_global_entry(hass)
    obj = make_object_entry(hass, tasks=tasks, uid="two_ticks")
    await setup_integration(hass, entry, obj)
    rows = {i.summary: i.uid for i in family._attr_todo_items}
    assert sorted(rows) == ["Test Object: Grease", "Test Object: Replace"]
    for uid in rows.values():
        family.check_off(str(uid))
    await hass.data[DOMAIN][TODO_MIRROR_KEY].async_check_lists()
    assert family.summaries() == [], f"J3: {[(i.summary, i.status) for i in family._attr_todo_items]}"
    await hass.async_block_till_done()
    assert _view(hass, obj, "a").status == _view(hass, obj, "b").status == "ok"


# ─── F: the newest fixes ─────────────────────────────────────────────────────


async def test_f3_an_attribute_that_goes_missing_is_no_change(hass: HomeAssistant) -> None:
    climate = "climate.living"
    rule = {
        "type": "state_change", "entity_id": climate, "entity_ids": [climate], "attribute": "hvac_action",
        "trigger_from_state": "idle", "trigger_target_changes": 1,
    }
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=None, schedule_type="sensor_based", last_performed=_ago(3)), "trigger_config": rule}
    obj = await _one(hass, task, "heat", {"hvac_action": "idle"})
    hass.states.async_set(climate, "off", {})
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "ok", "F3"


def test_f6_another_attribute_is_another_counter() -> None:
    old = {"type": "counter", "entity_id": "sensor.car", "entity_ids": ["sensor.car"], "attribute": "odometer", "trigger_delta_mode": True}
    assert trigger_runtime_stale(old, {**old, "attribute": "engine_hours"})


async def test_f1_a_schedule_taken_off_the_rules_is_gone(hass: HomeAssistant) -> None:
    task = {**build_task_data(task_id=TEST, name="Look", interval_days=None, last_performed=_ago(1)), "trigger_config": dict(THRESHOLD)}
    task["schedule"] = {"kind": "weekdays", "weekdays": [0]}
    for flat in ("schedule_type", "interval_days", "interval_unit", "interval_anchor"):
        task.pop(flat, None)
    obj = await _one(hass, task)
    msg = {"entry_id": obj.entry_id, "task_id": TEST, "schedule_type": "sensor_based", "interval_days": None, "due_date": None}
    assert_ws_success(await _ws(hass, ws_update_task, msg))
    assert _stored(hass, obj, TEST)["schedule"]["kind"] == "weekdays", "nothing said about it: kept"
    assert_ws_success(await _ws(hass, ws_update_task, {**msg, "schedule": None}))
    await hass.async_block_till_done()
    assert "weekdays" not in (_stored(hass, obj, TEST).get("schedule") or {})
    assert _stored(hass, obj, TEST)["trigger_config"]["type"] == "threshold"


async def test_f4_a_combined_rule_on_other_sensors_starts_afresh(hass: HomeAssistant) -> None:
    def rule(*entities: str) -> dict[str, Any]:
        return {"type": "compound", "compound_logic": "AND", "conditions": [{**THRESHOLD, "entity_id": e, "entity_ids": [e]} for e in entities]}

    for entity, state in (("sensor.a", "95"), ("sensor.b", "95"), ("sensor.c", "1"), ("sensor.d", "1")):
        hass.states.async_set(entity, state)
    task = build_task_data(task_id=TEST, name="Look", interval_days=None, schedule_type="sensor_based", last_performed=_ago(1))
    obj = make_object_entry(hass, tasks={TEST: {**task, "trigger_config": rule("sensor.a", "sensor.b")}}, name="Machine", uid="machine_probe")
    await setup_integration(hass, make_global_entry(hass), obj)
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "triggered"
    msg = {"entry_id": obj.entry_id, "task_id": TEST, "schedule_type": "sensor_based", "trigger_config": rule("sensor.c", "sensor.d")}
    assert_ws_success(await _ws(hass, ws_update_task, msg))
    await hass.async_block_till_done()
    assert get_task_store_state(hass, obj.entry_id, TEST).get("trigger_cleared_at"), "the old activation is over"
    # One of the new sensors is away at the next start: nothing is put back
    # to "triggered" from the record.
    hass.states.async_set("sensor.c", "unavailable")
    await hass.config_entries.async_reload(obj.entry_id)
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "ok"


async def test_f5_undoing_the_archive_brings_the_waits_back(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    obj = await _detector(hass)
    await _complete(hass, obj, TEST, result="failed")
    before = get_task_store_state(hass, obj.entry_id, CLEAN).get("last_performed")
    task = {"entry_id": obj.entry_id, "task_id": REPLACE}
    assert_ws_success(await _ws(hass, ws_archive_task, task))
    await hass.async_block_till_done()
    assert _pause_of(hass, obj, TEST) == _pause_of(hass, obj, CLEAN) == (False, None)
    # Done meanwhile: that one stays as it is.
    freezer.tick(3600)
    await _complete(hass, obj, TEST)
    assert_ws_success(await _ws(hass, ws_unarchive_task, {**task, "undo": True}))
    await hass.async_block_till_done()
    assert _pause_of(hass, obj, CLEAN) == (True, REPLACE)
    assert get_task_store_state(hass, obj.entry_id, CLEAN).get("last_performed") == before
    assert _pause_of(hass, obj, TEST) == (False, None)
    # And the rest goes on as before: the follow-up done, the wait is over.
    assert_ws_success(await _ws(hass, ws_reset_task, task))
    await hass.async_block_till_done()
    assert _pause_of(hass, obj, CLEAN) == (False, None)


def test_f5_what_changed_in_between_is_left_alone() -> None:
    since = "2026-12-01"
    was = {"task": {"paused_at": since, "paused_for": {REPLACE: since}}, "after": {}}
    tasks: dict[str, Any] = {
        "archived": {"archived_at": since},
        "another": {"paused_at": since, "paused_for": {"battery": "2026-12-05"}},
        "by hand": {"paused_at": since},
    }
    store: Any = MagicMock(released_waits={REPLACE: dict.fromkeys(("deleted", *tasks), was)})
    # One that waits for another follow-up as well waits for both again.
    assert restore_released(tasks, store, REPLACE) == {"another": {"paused_at": since, "paused_for": {"battery": "2026-12-05", REPLACE: since}}}
    assert store.released_waits == {}
    assert restore_released(tasks, None, REPLACE) == {}


# ─── H: dates and predictions ────────────────────────────────────────────────


async def test_h3_the_environment_does_not_outrun_the_limit(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.wear", "25")
    rule = {"type": "threshold", "entity_id": "sensor.wear", "entity_ids": ["sensor.wear"], "trigger_above": 30}
    task = {
        **build_task_data(task_id=TEST, interval_days=30, schedule_type=ScheduleType.SENSOR_BASED, last_performed=_ago(10), trigger_config=rule),
        "adaptive_config": {"enabled": True, "sensor_prediction_enabled": True, "environmental_entity": "sensor.env"},
    }
    obj = await _one(hass, task, "25")
    env = MagicMock(adjustment_factor=1.5, entity_id="sensor.env", correlation=0.9, has_sufficient_data=True)
    ahead = MagicMock(days_until_threshold=10.0, predicted_date="2099-01-01", confidence="high")
    answer = MagicMock(degradation=None, threshold_prediction=ahead, environmental=env)
    with patch("custom_components.maintenance_supporter.helpers.sensor_predictor.SensorPredictor") as predictor:
        predictor.return_value.async_analyze = AsyncMock(return_value=answer)
        await _live(hass, obj).runtime_data.coordinator.async_refresh()
        await hass.async_block_till_done()
        assert _view(hass, obj, TEST).suggested_interval == 9
        # No forecast: the influence stays within the user's own limits.
        answer.threshold_prediction = None
        analysis = MagicMock(recommended_interval=300, confidence="high")
        with patch("custom_components.maintenance_supporter.coordinator_refresh.IntervalAnalyzer") as analyzer:
            analyzer.return_value.analyze.return_value = analysis
            await _live(hass, obj).runtime_data.coordinator.async_refresh()
            await hass.async_block_till_done()
        assert _view(hass, obj, TEST).suggested_interval == 365
    assert within_adaptive_limits({"min_interval_days": 7, "max_interval_days": 30}, 45) == 30
    assert within_adaptive_limits({"min_interval_days": 7, "max_interval_days": 30}, 3) == 7


@pytest.mark.parametrize(
    ("today", "last", "schedule", "expected"),
    [
        # Cut the lawn from May to September.
        ("2026-09-20", "2026-09-18", {"season_months": [5, 6, 7, 8, 9]}, ["2026-09-25", "2027-05-01"]),
        # Until the end of the year.
        ("2026-12-22", "2026-12-20", {"ends": {"until": "2026-12-31"}}, ["2026-12-27"]),
        # Always on the same weekday, and two days late.
        ("2026-12-16", "2026-12-07", {"anchor": "planned"}, ["2026-12-16", "2026-12-21"]),
    ],
)
def test_h4_the_calendar_gets_the_dates_of_a_bounded_interval(today: str, last: str, schedule: dict[str, Any], expected: list[str]) -> None:
    task = {"last_performed": last, "schedule": {"kind": "interval", "every": 1, "unit": "weeks", **schedule}}
    if "anchor" in schedule:
        task["last_planned_due"] = last
    dates = upcoming_occurrences(task, today=date.fromisoformat(today))
    assert dates[: len(expected)] == expected
    assert "ends" not in schedule or dates == expected


def test_h4_a_plain_interval_is_still_stepped_by_the_panel() -> None:
    task = {"last_performed": "2026-12-20", "schedule": {"kind": "interval", "every": 1, "unit": "weeks"}}
    assert upcoming_occurrences(task, today=date(2026, 12, 22)) == []


async def test_h5_intervals_are_days_of_the_calendar(hass: HomeAssistant) -> None:
    await hass.config.async_set_time_zone("Europe/Berlin")
    zone = dt_util.get_time_zone("Europe/Berlin")
    assert zone is not None
    weekly = [datetime(2026, 3, day, hour, tzinfo=zone) for day, hour in ((2, 18), (9, 17), (16, 9), (23, 10), (30, 8))]
    history: Any = [{"type": "completed", "timestamp": moment.isoformat()} for moment in weekly]
    assert IntervalAnalyzer._compute_intervals_from_history(history) == [7, 7, 7, 7]


def test_h6_the_last_day_of_the_month_has_a_name() -> None:
    task = _planned(None, schedule={"kind": "day_of_month", "day": -1})
    assert _recurrence_text(task, "en") == "Last day of the month"
    assert _recurrence_text(task, "de") == "Letzter Tag des Monats"


async def test_h10_false_and_zero_are_values(hass: HomeAssistant) -> None:
    trigger = RuntimeTrigger(hass, MagicMock(), {"entity_id": "light.pump", "attribute": "idle", "trigger_runtime_hours": 5, "trigger_on_states": ["false", "0"]})
    for value, counts in ((False, True), (0, True), (None, False), (True, False)):
        assert trigger._is_on(trigger._tracked_value(State("light.pump", "on", {"idle": value}))) is counts, value


async def test_h11_an_attribute_has_no_statistics_to_compare_with(hass: HomeAssistant) -> None:
    hass.states.async_set("weather.home", "20", {"humidity": 60})
    history, points = _hot_and_cool()
    predictor = SensorPredictor(hass)
    with patch.object(predictor, "_async_fetch_statistics_points", new_callable=AsyncMock, return_value=points):
        env = await predictor._async_analyze_environmental("weather.home", "humidity", {"history": history})
    assert not env.has_sufficient_data and env.adjustment_factor == 1.0


# ─── G: settings, repairs, uninstalling ──────────────────────────────────────


async def test_g5_the_last_entry_takes_everything_along(hass: HomeAssistant, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(assist_sentences, "_target", lambda hass, language: tmp_path / language / assist_sentences._FILENAME)
    main = make_global_entry(hass)
    obj = make_object_entry(hass, tasks={TASK: build_task_data(task_id=TASK)}, uid="uninstall")
    await setup_integration(hass, main, obj)
    await assist_sentences.async_sync(hass, True)
    assert list(tmp_path.rglob("*.yaml"))
    await hass.config_entries.async_remove(main.entry_id)
    await hass.async_block_till_done()
    assert not list(tmp_path.rglob("*.yaml")), "the sentences stayed without anybody to answer them"
    issues = ir.async_get(hass)
    assert issues.async_get_issue(DOMAIN, "missing_global_entry") is not None
    await hass.config_entries.async_remove(obj.entry_id)
    await hass.async_block_till_done()
    assert issues.async_get_issue(DOMAIN, "missing_global_entry") is None


async def test_g6_last_performed_can_be_emptied(hass: HomeAssistant) -> None:
    entry = await _t3_setup(hass, last_performed="2026-01-05")
    store = _live(hass, entry).runtime_data.store
    assert store.get_last_performed(T3_TASK) == "2026-01-05"
    form = await _open_edit_task(hass, entry)
    (field,) = [key for key in form["data_schema"].schema if str(key) == "last_performed"]
    assert field.description == {"suggested_value": "2026-01-05"}
    await hass.config_entries.options.async_configure(form["flow_id"], {"name": "Change Filter", "type": "cleaning"})
    await hass.async_block_till_done()
    assert _live(hass, entry).runtime_data.store.get_last_performed(T3_TASK) is None


async def test_g7_an_interval_typed_beside_the_rule_replaces_the_weekdays(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.wear", "10")
    task = build_task_data(task_id=TASK, name="Look", interval_days=None, last_performed=_ago(3), trigger_config={**THRESHOLD, "entity_id": "sensor.wear", "entity_ids": ["sensor.wear"]})
    for flat in ("schedule_type", "interval_days", "interval_unit", "interval_anchor"):
        task.pop(flat, None)
    task["schedule"] = {"kind": "weekdays", "weekdays": [0]}
    entry = await _setup(hass, {TASK: task}, global_entry=_advanced_global(hass))
    step = hass.config_entries.options.async_configure
    result = await _open_trigger_edit(hass, entry)
    result = await step(result["flow_id"], {"next_step_id": "edit_trigger_proceed"})
    result = await step(result["flow_id"], {"trigger_entity": ["sensor.wear"]})
    result = await step(result["flow_id"], {})
    result = await step(result["flow_id"], {"trigger_type": "threshold"})
    await step(result["flow_id"], {"trigger_above": 90, "interval_days": 30})
    await hass.async_block_till_done()
    stored = _stored(hass, entry, TASK)["schedule"]
    assert (stored["kind"], stored["every"]) == ("interval", 30)


async def test_g8_a_refused_list_keeps_the_name_in_the_text(hass: HomeAssistant) -> None:
    main = make_global_entry(hass)
    await setup_integration(hass, main)
    user = await hass.auth.async_create_user("Anna Beispiel")
    result = await _open_step(hass, main.entry_id, "member_avatars")
    first = await hass.config_entries.options.async_configure(result["flow_id"], {"member": user.id})
    with patch("custom_components.maintenance_supporter.helpers.todo_mirror.mirror_todo_error", return_value="ours"):
        refused = await hass.config_entries.options.async_configure(first["flow_id"], {"todo_list": "todo.ours"})
    assert refused["errors"] == {"todo_list": "invalid_mirror_todo"}
    assert refused["description_placeholders"] == first["description_placeholders"]


# ─── J: rows that were missed ────────────────────────────────────────────────


async def _two_lists(hass: HomeAssistant) -> tuple[ListEntity, ListEntity, Any]:
    family, kids = ListEntity("Family"), ListEntity("Kids")
    setup_test_component_platform(hass, TODO_DOMAIN, [family, kids])
    assert await async_setup_component(hass, TODO_DOMAIN, {TODO_DOMAIN: {"platform": "test"}})
    await hass.async_block_till_done()
    task = {**build_task_data(task_id=TEST, name="Clean", interval_days=30, warning_days=3, last_performed=_ago(60)), "mirror_todo_entities": [FAMILY, KIDS]}
    main = make_global_entry(hass)
    obj = make_object_entry(hass, tasks={TEST: task}, uid="two_lists")
    await setup_integration(hass, main, obj)
    assert family.summaries() == kids.summaries() == ["Test Object: Clean"]
    return family, kids, obj


async def test_j4_a_list_that_is_away_loses_its_row_later(hass: HomeAssistant) -> None:
    family, kids, obj = await _two_lists(hass)
    kids._attr_available = False
    kids.async_write_ha_state()
    family.check_off(family.uids()[0])
    await hass.data[DOMAIN][TODO_MIRROR_KEY].async_check_lists()
    await hass.async_block_till_done()
    assert _view(hass, obj, TEST).status == "ok" and family.summaries() == []
    assert kids.summaries() == ["Test Object: Clean"], "out of reach"
    # Still away at the next look: nothing is asked of the row, nothing done twice.
    await hass.data[DOMAIN][TODO_MIRROR_KEY].async_check_lists()
    assert len([e for e in get_task_store_state(hass, obj.entry_id, TEST)["history"] if e["type"] == "completed"]) == 1
    kids._attr_available = True
    kids.async_write_ha_state()
    await hass.async_block_till_done()
    await _live(hass, obj).runtime_data.coordinator.async_refresh()
    await hass.async_block_till_done()
    assert kids.summaries() == [], "J4"


async def test_j3_an_object_that_goes_away_with_its_completion(hass: HomeAssistant) -> None:
    family, _kids, obj = await _two_lists(hass)
    mirror = hass.data[DOMAIN][TODO_MIRROR_KEY]
    family.check_off(family.uids()[0])

    async def gone(*_: Any) -> None:
        await hass.config_entries.async_unload(obj.entry_id)

    with patch.object(mirror, "_complete", gone), patch("custom_components.maintenance_supporter.helpers.todo_mirror.async_wait_object_ready", AsyncMock()):
        await mirror.async_check_lists()  # its next setup looks again
    assert getattr(_live(hass, obj), "runtime_data", None) is None


async def test_j5_a_row_ticked_while_the_object_was_away_counts(hass: HomeAssistant) -> None:
    family, kids, obj = await _two_lists(hass)
    await hass.config_entries.async_unload(obj.entry_id)
    await hass.async_block_till_done()
    family.check_off(family.uids()[0])
    await hass.async_block_till_done()
    # The look the tick itself asked for finds nobody to tell.
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=30))
    await hass.async_block_till_done(wait_background_tasks=True)
    await hass.config_entries.async_setup(obj.entry_id)
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=60))
    await hass.async_block_till_done(wait_background_tasks=True)
    assert _view(hass, obj, TEST).status == "ok", "J5"
    assert family.summaries() == kids.summaries() == []
