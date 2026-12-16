"""The template rule (trigger type ``template``): a task's rule is active while
a template the user wrote gives true.

Pins, in this order:

- what a render means (helpers/template_rule): only a real true or false is
  an answer; a misspelled variable is a problem and not a quiet false; a
  false does not count while an entity the template read has no state
- the live trigger: true and false start and end the rule with the same
  history, trace and events as a threshold; no answer changes nothing and
  leaves a problem text for the panel, logged once per stretch; a sensor
  that drops out neither ends the rule nor records the task as done; a
  restart restores an active rule; a template still true after a completion
  is met again after the pause
- nothing listens once the entry is unloaded, the task deleted or the rule
  changed to another type
- the one check of a template at save (WS, flows) and at import
- who may write one: an administrator, also where operators may edit tasks
- export and import, the import's dry run, the diagnostics download, the
  two flows
"""

from __future__ import annotations

import json
import logging
from collections.abc import Generator
from datetime import timedelta
from typing import Any
from unittest.mock import MagicMock, patch

import pytest
from homeassistant.components.websocket_api.const import DOMAIN as WS_DOMAIN
from homeassistant.core import HomeAssistant, callback
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.event import async_track_state_change_event, async_track_template_result
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_capture_events,
    async_fire_time_changed,
)

from custom_components.maintenance_supporter.const import (
    CONF_ADMIN_PANEL_USER_IDS,
    CONF_OPERATOR_WRITE_ENABLED,
    CONF_QUIET_HOURS_ENABLED,
    CONF_TASK_NAME,
    CONF_TASK_SCHEDULE_TYPE,
    CONF_TASK_TYPE,
    CONF_TASK_WARNING_DAYS,
    CONF_TASKS,
    CONF_TRIGGER_ATTRIBUTE,
    CONF_TRIGGER_ENTITY,
    CONF_TRIGGER_TYPE,
    CONF_TRIGGER_VALUE_TEMPLATE,
    DOMAIN,
    EVENT_TRIGGER_ACTIVATED,
    EVENT_TRIGGER_DEACTIVATED,
    GLOBAL_UNIQUE_ID,
    TRIGGER_COMPLETION_COOLDOWN_SECONDS,
    MaintenanceTypeEnum,
    ScheduleType,
    TriggerType,
)
from custom_components.maintenance_supporter.diagnostics import REDACTED, async_get_config_entry_diagnostics
from custom_components.maintenance_supporter.entity.triggers import TemplateTrigger, create_triggers
from custom_components.maintenance_supporter.entity.triggers import template as template_module
from custom_components.maintenance_supporter.export import build_export_data
from custom_components.maintenance_supporter.helpers.completes_itself import can_hold_until_done
from custom_components.maintenance_supporter.helpers.template_rule import (
    MAX_VALUE_TEMPLATE_LENGTH,
    TranslatableError,
    check_value_template,
    classify,
    render_verdict,
    writes_new_template,
)
from custom_components.maintenance_supporter.helpers.trigger_fallback import FallbackResult, evaluate_template
from custom_components.maintenance_supporter.services import _trigger_target_and_unit
from custom_components.maintenance_supporter.websocket import _build_task_summary
from custom_components.maintenance_supporter.websocket.io import ws_import_json
from custom_components.maintenance_supporter.websocket.tasks import ws_delete_task, ws_task_trace, ws_update_task
from custom_components.maintenance_supporter.websocket.tasks_validation import _validate_trigger_config

from .conftest import (
    TASK_ID_1,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)

HOURS = "sensor.filter_hours"
ANSWER = "sensor.answer"
#: True above 500 hours. With the sensor gone, float(0) makes it a false.
RULE = "{{ states('sensor.filter_hours') | float(0) > 500 }}"
#: Whatever sensor.answer holds as JSON: true, false, "on", 1, null, a list.
ANSWER_RULE = "{{ states('sensor.answer') | from_json }}"
#: A misspelled variable that a lenient render would read as "not equal".
TYPO_RULE = "{{ states('sensor.filter_hours') | float(0) > 500 or flag_typo == 1 }}"
OPERATOR_ID = "operator-under-test"


def _rule(text: str = RULE, **more: Any) -> dict[str, Any]:
    return {"type": "template", "value_template": text, **more}


async def _setup(hass: HomeAssistant, rule: dict[str, Any], *, operators: bool = False) -> MockConfigEntry:
    extra: dict[str, Any] = {CONF_QUIET_HOURS_ENABLED: False}
    if operators:
        extra.update({CONF_OPERATOR_WRITE_ENABLED: True, CONF_ADMIN_PANEL_USER_IDS: [OPERATOR_ID]})
    g = make_global_entry(hass, extra_data=extra)
    task = build_task_data(name="Change the filter", schedule_type="sensor_based", interval_days=None, trigger_config=rule)
    obj = make_object_entry(hass, tasks={TASK_ID_1: task}, name="Air purifier", uid="template_rule")
    await setup_integration(hass, g, obj)
    await hass.async_block_till_done()
    return obj


async def _set(hass: HomeAssistant, entity_id: str, state: str) -> None:
    hass.states.async_set(entity_id, state)
    await hass.async_block_till_done()


def _result(obj: MockConfigEntry) -> Any:
    return obj.runtime_data.coordinator.data[CONF_TASKS][TASK_ID_1]


def _status(obj: MockConfigEntry) -> str:
    return str(_result(obj).status)


def _problem(obj: MockConfigEntry) -> str | None:
    problem: str | None = _result(obj).trigger_problem
    return problem


def _stored(obj: MockConfigEntry) -> dict[str, Any]:
    task: dict[str, Any] = obj.runtime_data.coordinator._get_merged_tasks_data()[TASK_ID_1]
    return task


def _entries(obj: MockConfigEntry, kind: str) -> list[dict[str, Any]]:
    return [h for h in _stored(obj).get("history") or [] if h.get("type") == kind]


async def _swept_problem(hass: HomeAssistant, obj: MockConfigEntry) -> str | None:
    """The problem after the coordinator's own look (it renders the template itself)."""
    await obj.runtime_data.coordinator.async_refresh()
    await hass.async_block_till_done()
    return _problem(obj)


def _end_the_pause(hass: HomeAssistant, obj: MockConfigEntry) -> None:
    """Let the pause after a completion run out (it is counted on the monotonic clock)."""
    obj.runtime_data.coordinator._recently_completed[TASK_ID_1] -= TRIGGER_COMPLETION_COOLDOWN_SECONDS + 5
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=TRIGGER_COMPLETION_COOLDOWN_SECONDS + 5))


async def _trace(hass: HomeAssistant, obj: MockConfigEntry) -> dict[str, Any]:
    conn = make_ws_connection()
    await call_ws_handler(
        ws_task_trace, hass, conn, {"id": 1, "type": "maintenance_supporter/task/trace", "entry_id": obj.entry_id, "task_id": TASK_ID_1}
    )
    result: dict[str, Any] = conn.send_result.call_args[0][1]
    return result


# ─── what a render means ─────────────────────────────────────────────────


async def test_only_true_and_false_are_answers(hass: HomeAssistant) -> None:
    assert classify(hass, True, ()).verdict is True
    assert classify(hass, False, ()).verdict is False
    for no_answer in ("on", "true", "True", 1, 0, 1.0, None, [True], {"a": 1}, ""):
        verdict = classify(hass, no_answer, ())
        assert verdict.verdict is None, no_answer
        assert verdict.problem == f"gave {no_answer!r}, not true or false"
    failed = classify(hass, ValueError("no such filter"), ())
    assert (failed.verdict, failed.problem) == (None, "no such filter")


async def test_a_misspelled_variable_is_a_problem_and_not_false(hass: HomeAssistant) -> None:
    """Rendered leniently, ``flag_typo == 1`` is a quiet false: the rule would
    never fire, or end when it should not."""
    verdict = render_verdict(hass, "{{ flag_typo == 1 }}")
    assert verdict.verdict is None
    assert "flag_typo" in (verdict.problem or "") and "undefined" in (verdict.problem or "")
    assert render_verdict(hass, "{{ 1 == 1 }}").verdict is True
    assert render_verdict(hass, "{{ 1 == 2 }}").verdict is False


async def test_a_false_does_not_count_while_an_entity_has_no_state(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "100")
    assert render_verdict(hass, RULE).verdict is False
    for state in ("unavailable", "unknown"):
        hass.states.async_set(HOURS, state)
        verdict = render_verdict(hass, RULE)
        assert verdict.verdict is None, state
        assert verdict.waiting_for == (HOURS,)
        assert verdict.problem == f"waiting for {HOURS}: no state"
    hass.states.async_remove(HOURS)
    assert render_verdict(hass, RULE).waiting_for == (HOURS,), "a missing entity"
    # A true needs no second look: whatever made it true was read.
    hass.states.async_set(HOURS, "unavailable")
    assert render_verdict(hass, "{{ states('sensor.filter_hours') in ('unavailable', 'unknown') }}").verdict is True


async def test_the_waiting_text_names_a_few_entities(hass: HomeAssistant) -> None:
    text = "{{ " + " or ".join(f"is_state('sensor.s{i}', 'on')" for i in range(5)) + " }}"
    verdict = render_verdict(hass, text)
    assert verdict.problem == "waiting for sensor.s0, sensor.s1, sensor.s2 and 2 more: no state"
    assert len(verdict.waiting_for) == 5


def _sweep(hass: HomeAssistant, rule: dict[str, Any]) -> FallbackResult:
    """The coordinator's look at a template rule, as coordinator_refresh asks for it."""
    return evaluate_template(lambda text: render_verdict(hass, text), rule)


async def test_the_sweep_reads_a_template_by_the_same_rules(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "600")
    high = _sweep(hass, _rule())
    assert (high.active, high.current_value, high.problem) == (True, 1.0, None)
    hass.states.async_set(HOURS, "100")
    low = _sweep(hass, _rule())
    assert (low.active, low.current_value, low.problem) == (False, 0.0, None)
    hass.states.async_set(HOURS, "unavailable")
    gone = _sweep(hass, _rule())
    assert (gone.active, gone.current_value) == (None, None) and "waiting for" in (gone.problem or "")
    assert _sweep(hass, {"type": "template"}).problem == "no template"
    assert _sweep(hass, _rule("   ")).problem == "no template", "nothing to render"
    assert _sweep(hass, _rule("{{ 'on' }}")).problem == "gave 'on', not true or false"


# ─── the live trigger ────────────────────────────────────────────────────


async def _run_edges(hass: HomeAssistant, rule: dict[str, Any]) -> dict[str, Any]:
    """Low, high, low, high: what the history, the trace and the bus say."""
    hass.states.async_set(HOURS, "100")
    started = async_capture_events(hass, EVENT_TRIGGER_ACTIVATED)
    ended = async_capture_events(hass, EVENT_TRIGGER_DEACTIVATED)
    obj = await _setup(hass, rule)
    statuses = [_status(obj)]
    for reading in ("600", "100", "600"):
        await _set(hass, HOURS, reading)
        statuses.append(_status(obj))
    trace = await _trace(hass, obj)
    return {
        "statuses": statuses,
        "history": [h["type"] for h in trace["history"]],
        "trace": [e["kind"] for e in trace["events"]],
        # Copies: the captures go on listening through a second run.
        "started": list(started),
        "ended": list(ended),
        "obj": obj,
    }


async def test_true_and_false_start_and_end_the_rule(hass: HomeAssistant) -> None:
    seen = await _run_edges(hass, _rule())
    assert seen["statuses"] == ["ok", "triggered", "ok", "triggered"]
    assert seen["history"] == ["triggered", "triggered"]
    assert seen["trace"].count("trigger_cleared") == 1
    assert len(seen["started"]) == 2 and len(seen["ended"]) == 1
    # True and false are no reading: the history and the events carry none.
    assert all(h.get("trigger_value") is None for h in _entries(seen["obj"], "triggered"))
    assert all(e.data["trigger_value"] is None for e in (*seen["started"], *seen["ended"]))
    assert seen["started"][0].data["task_id"] == TASK_ID_1
    assert _result(seen["obj"]).trigger_current_value == 1.0, "the panel reads true from it"


async def test_the_edges_read_like_a_thresholds(hass: HomeAssistant) -> None:
    template = await _run_edges(hass, _rule())
    await hass.config_entries.async_unload(template["obj"].entry_id)
    await hass.config_entries.async_remove(template["obj"].entry_id)
    for entry in hass.config_entries.async_entries(DOMAIN):
        await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    threshold = await _run_edges(hass, {"type": "threshold", "entity_id": HOURS, "entity_ids": [HOURS], "trigger_above": 500})
    for part in ("statuses", "history", "trace"):
        assert template[part] == threshold[part], part
    assert [e.event_type for e in template["started"]] == [e.event_type for e in threshold["started"]]
    assert [e.event_type for e in template["ended"]] == [e.event_type for e in threshold["ended"]]
    assert set(template["started"][0].data) == set(threshold["started"][0].data), "the same fields in the event"
    assert set(template["ended"][0].data) == set(threshold["ended"][0].data)
    assert threshold["started"][0].data["trigger_value"] == 600.0, "the control: a threshold has a reading"


async def test_a_misspelled_variable_keeps_an_active_rule(hass: HomeAssistant, caplog: pytest.LogCaptureFixture) -> None:
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule(TYPO_RULE, auto_complete_on_recovery=True))
    assert _status(obj) == "triggered" and _problem(obj) is None
    with caplog.at_level(logging.INFO):
        await _set(hass, HOURS, "100")
    assert _status(obj) == "triggered", "an error is no answer: the rule keeps its state"
    assert "flag_typo" in (_problem(obj) or "")
    assert not _entries(obj, "completed"), "and it is no recovery"
    ours = "\n".join(r.getMessage() for r in caplog.records if r.name.startswith("custom_components.maintenance_supporter"))
    assert "gives no verdict" in ours and "flag_typo" in ours, "the control: the reason is logged"
    assert "float(0)" not in ours and "flag_typo ==" not in ours, "the template itself stays out of our log lines"
    await _set(hass, HOURS, "600")
    assert _status(obj) == "triggered" and _problem(obj) is None, "the next answer clears the problem"


@pytest.mark.parametrize(
    ("answer", "quoted"),
    [('"on"', "'on'"), ('"true"', "'true'"), ("1", "1"), ("0", "0"), ("null", "None"), ("[true]", "[True]")],
)
async def test_a_result_that_is_not_true_or_false_changes_nothing(hass: HomeAssistant, answer: str, quoted: str) -> None:
    hass.states.async_set(ANSWER, "false")
    obj = await _setup(hass, _rule(ANSWER_RULE, auto_complete_on_recovery=True))
    assert _status(obj) == "ok"
    # The reason is read after the coordinator's look: Home Assistant's
    # tracker reports no 0 after a false and no 1 after a true (they are
    # equal to it), the coordinator renders the template itself.
    await _set(hass, ANSWER, answer)
    assert _status(obj) == "ok", "it does not start the rule"
    assert await _swept_problem(hass, obj) == f"gave {quoted}, not true or false"
    assert _status(obj) == "ok", "nor does the coordinator's look"

    await _set(hass, ANSWER, "true")
    assert _status(obj) == "triggered" and _problem(obj) is None
    await _set(hass, ANSWER, answer)
    assert _status(obj) == "triggered", "it does not end the rule"
    assert await _swept_problem(hass, obj) == f"gave {quoted}, not true or false"
    assert _status(obj) == "triggered", "nor does the coordinator's look"
    assert not _entries(obj, "completed")

    await _set(hass, ANSWER, "false")
    assert _status(obj) == "ok" and _problem(obj) is None
    assert len(_entries(obj, "completed")) == 1, "a real false is the recovery"


async def test_a_number_and_then_the_real_answer_is_not_missed(hass: HomeAssistant) -> None:
    """Home Assistant's tracker reports a result only when it differs from
    the one before, and 1 == True, 0 == False: after a number the trigger
    listens itself."""
    hass.states.async_set(ANSWER, "false")
    obj = await _setup(hass, _rule(ANSWER_RULE))
    await _set(hass, ANSWER, "1")
    assert _status(obj) == "ok" and _problem(obj) == "gave 1, not true or false"
    await _set(hass, ANSWER, "true")
    assert _status(obj) == "triggered", "the tracker took the true for the 1 it had"
    assert _problem(obj) is None
    await _set(hass, ANSWER, "0")
    assert _status(obj) == "triggered" and _problem(obj) == "gave 0, not true or false"
    await _set(hass, ANSWER, "false")
    assert _status(obj) == "ok", "the tracker took the false for the 0 it had"
    assert _problem(obj) is None


async def test_the_live_answer_clears_a_reason_only_the_coordinator_saw(hass: HomeAssistant) -> None:
    hass.states.async_set(ANSWER, "false")
    obj = await _setup(hass, _rule(ANSWER_RULE))
    await _set(hass, ANSWER, "0")  # equal to the false before: the tracker says nothing
    assert await _swept_problem(hass, obj) == "gave 0, not true or false"
    await _set(hass, ANSWER, "true")
    assert _status(obj) == "triggered" and _problem(obj) is None


async def test_the_problem_reaches_the_panel_and_the_sensor(hass: HomeAssistant) -> None:
    hass.states.async_set(ANSWER, '"on"')
    obj = await _setup(hass, _rule(ANSWER_RULE))
    assert _problem(obj) == "gave 'on', not true or false"
    summary = _build_task_summary(hass, TASK_ID_1, _stored(obj), _result(obj))
    assert summary["trigger_problem"] == "gave 'on', not true or false"
    sensors = [s for s in hass.states.async_all("sensor") if s.attributes.get("trigger_type") == "template"]
    assert len(sensors) == 1
    assert sensors[0].attributes["trigger_problem"] == "gave 'on', not true or false"
    assert CONF_TRIGGER_VALUE_TEMPLATE not in sensors[0].attributes, "the text stays out of the recorder"
    assert "from_json" not in json.dumps(dict(sensors[0].attributes), default=str)

    await _set(hass, ANSWER, "true")
    assert _problem(obj) is None
    summary = _build_task_summary(hass, TASK_ID_1, _stored(obj), _result(obj))
    assert summary["trigger_problem"] is None and summary["trigger_active"] is True


async def test_a_problem_is_logged_once_per_stretch(hass: HomeAssistant, caplog: pytest.LogCaptureFixture) -> None:
    hass.states.async_set(ANSWER, "true")
    obj = await _setup(hass, _rule(ANSWER_RULE))

    def _said() -> int:
        return sum("gives no verdict" in r.getMessage() for r in caplog.records)

    with caplog.at_level(logging.INFO, logger=template_module.__name__):
        for answer in ('"on"', "1", '"off"'):
            await _set(hass, ANSWER, answer)
        await obj.runtime_data.coordinator.async_refresh()
        assert _said() == 1, "three results in a row without a verdict are one stretch"
        await _set(hass, ANSWER, "false")
        await _set(hass, ANSWER, "2")
        assert _said() == 2, "a new stretch after a verdict"
    warnings = [r for r in caplog.records if "gives no verdict" in r.getMessage()]
    assert {r.levelno for r in warnings} == {logging.WARNING}


@pytest.mark.parametrize("gone", ["unavailable", "unknown", None])
async def test_a_sensor_dropping_out_is_no_recovery(hass: HomeAssistant, gone: str | None, caplog: pytest.LogCaptureFixture) -> None:
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule(auto_complete_on_recovery=True))
    assert _status(obj) == "triggered"
    ended = async_capture_events(hass, EVENT_TRIGGER_DEACTIVATED)

    with caplog.at_level(logging.INFO, logger=template_module.__name__):
        if gone is None:
            hass.states.async_remove(HOURS)
            await hass.async_block_till_done()
        else:
            await _set(hass, HOURS, gone)
    assert _status(obj) == "triggered", "float(0) makes it false, but no reading did"
    assert _problem(obj) == f"waiting for {HOURS}: no state"
    assert not _entries(obj, "completed"), "never recorded as done by a sensor that dropped out"
    assert not ended
    told = [r for r in caplog.records if "gives no verdict" in r.getMessage()]
    assert [r.levelno for r in told] == [logging.INFO], "an outage is no fault of the template"
    # The coordinator's own look must not end it either.
    await obj.runtime_data.coordinator.async_refresh()
    await hass.async_block_till_done()
    assert _status(obj) == "triggered" and not _entries(obj, "completed")

    await _set(hass, HOURS, "640")
    assert _status(obj) == "triggered" and _problem(obj) is None
    assert len(_entries(obj, "triggered")) == 1, "back and still true: the same episode"

    await _set(hass, HOURS, "unavailable")
    await _set(hass, HOURS, "20")
    assert _status(obj) == "ok", "back with a reading under the limit: that is the recovery"
    assert _problem(obj) is None
    assert len(_entries(obj, "completed")) == 1 and len(ended) == 1


async def test_a_sensor_that_was_never_there_starts_nothing_and_waits(hass: HomeAssistant) -> None:
    obj = await _setup(hass, _rule())
    assert _status(obj) == "ok"
    assert _problem(obj) == f"waiting for {HOURS}: no state"
    # No entity of its own: nothing to miss, no repair to offer.
    await obj.runtime_data.coordinator.async_refresh()
    await obj.runtime_data.coordinator.async_refresh()
    await hass.async_block_till_done()
    assert not [issue for (domain, _id), issue in ir.async_get(hass).issues.items() if domain == DOMAIN]
    assert _result(obj).trigger_entity_state == "available"

    await _set(hass, HOURS, "100")
    assert _status(obj) == "ok" and _problem(obj) is None, "the first reading decides"
    await _set(hass, HOURS, "501")
    assert _status(obj) == "triggered"


async def test_a_true_counts_while_another_entity_is_gone(hass: HomeAssistant) -> None:
    # The absent entity first: an `or` stops reading at its first true.
    text = "{{ is_state('binary_sensor.filter_alarm', 'on') or states('sensor.filter_hours') | float(0) > 500 }}"
    hass.states.async_set(HOURS, "100")
    obj = await _setup(hass, _rule(text))
    assert _status(obj) == "ok"
    assert _problem(obj) == "waiting for binary_sensor.filter_alarm: no state"
    await _set(hass, HOURS, "600")
    assert render_verdict(hass, text).verdict is True, "the control: read with the alarm absent, and true"
    assert _status(obj) == "triggered" and _problem(obj) is None
    # And the false after it waits for the alarm again.
    await _set(hass, HOURS, "100")
    assert _status(obj) == "triggered"
    assert _problem(obj) == "waiting for binary_sensor.filter_alarm: no state"
    await _set(hass, "binary_sensor.filter_alarm", "off")
    assert _status(obj) == "ok" and _problem(obj) is None


async def test_a_restart_restores_an_active_rule(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule())
    assert _status(obj) == "triggered" and len(_entries(obj, "triggered")) == 1
    started = async_capture_events(hass, EVENT_TRIGGER_ACTIVATED)

    assert await hass.config_entries.async_unload(obj.entry_id)
    await hass.async_block_till_done()
    assert await hass.config_entries.async_setup(obj.entry_id)
    await hass.async_block_till_done()
    assert _status(obj) == "triggered"
    assert len(_entries(obj, "triggered")) == 1, "restored, not announced a second time"
    assert not started

    # And one that ended while Home Assistant was down is let go.
    assert await hass.config_entries.async_unload(obj.entry_id)
    await hass.async_block_till_done()
    hass.states.async_set(HOURS, "100")
    assert await hass.config_entries.async_setup(obj.entry_id)
    await hass.async_block_till_done()
    assert _status(obj) == "ok"


async def test_a_restart_with_the_sensor_not_back_yet_keeps_the_rule(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule(auto_complete_on_recovery=True))
    assert await hass.config_entries.async_unload(obj.entry_id)
    await hass.async_block_till_done()
    hass.states.async_set(HOURS, "unavailable")
    assert await hass.config_entries.async_setup(obj.entry_id)
    await hass.async_block_till_done()
    assert _status(obj) == "triggered", "the activation on record stands until a reading ends it"
    assert not _entries(obj, "completed")
    await _set(hass, HOURS, "610")
    assert _status(obj) == "triggered" and len(_entries(obj, "triggered")) == 1


async def test_a_template_can_hold_the_task_until_it_is_done(hass: HomeAssistant) -> None:
    assert TemplateTrigger.holds_level is True
    assert can_hold_until_done(_rule())
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule(trigger_hold_until_done=True))
    await _set(hass, HOURS, "100")
    assert _status(obj) == "triggered", "held: false again is not the job done"
    await obj.runtime_data.coordinator.async_refresh()
    await hass.async_block_till_done()
    assert _status(obj) == "triggered", "held through the sweep"
    await obj.runtime_data.coordinator.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()
    assert _status(obj) == "ok"


async def test_a_template_still_true_after_a_completion_is_met_again(hass: HomeAssistant) -> None:
    """The tracker reports changes only. A threshold meets its sensor's next
    reading after the pause; the template is looked at once the pause is over."""
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule())
    coordinator = obj.runtime_data.coordinator
    await coordinator.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()
    assert _status(obj) == "ok", "done: the pause after a completion"
    assert len(_entries(obj, "triggered")) == 1

    _end_the_pause(hass, obj)
    await hass.async_block_till_done()
    assert _status(obj) == "triggered", "still true: the filter was not changed after all"
    assert len(_entries(obj, "triggered")) == 2, "announced as a new episode"


async def test_no_second_look_after_a_completion_when_the_template_went_false(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule())
    await obj.runtime_data.coordinator.complete_maintenance(TASK_ID_1)
    await _set(hass, HOURS, "0")
    _end_the_pause(hass, obj)
    await hass.async_block_till_done()
    assert _status(obj) == "ok" and len(_entries(obj, "triggered")) == 1


async def test_a_rule_without_its_template_says_so(hass: HomeAssistant, caplog: pytest.LogCaptureFixture) -> None:
    """Stored by hand or by an older file: nothing to track, and it says why."""
    with caplog.at_level(logging.INFO, logger=template_module.__name__):
        obj = await _setup(hass, {"type": "template"})
    assert _status(obj) == "ok"
    assert _problem(obj) == "no template"
    # The panel has it from the coordinator's look; the log from the trigger, once.
    said = [r for r in caplog.records if "gives no verdict" in r.getMessage()]
    assert [(r.levelno, r.getMessage().rsplit(": ", 1)[-1]) for r in said] == [(logging.WARNING, "no template")]
    await obj.runtime_data.coordinator.async_refresh()
    assert len([r for r in caplog.records if "gives no verdict" in r.getMessage()]) == 1


async def test_the_factory_builds_one_trigger_without_an_entity(hass: HomeAssistant) -> None:
    host = MagicMock()
    host._task_id = "task1"
    host.entity_id = "sensor.task"
    triggers = create_triggers(hass, host, _rule())
    assert [type(t) for t in triggers] == [TemplateTrigger]
    assert triggers[0].entity_id == "" and triggers[0].attribute is None
    # True or false has no target and no unit, whatever a rule stored by hand
    # still carries of another type.
    hass.states.async_set(HOURS, "600", {"unit_of_measurement": "h"})
    assert _trigger_target_and_unit(hass, _rule(entity_id=HOURS, trigger_above=5)) == (None, None)


# ─── nothing listens afterwards ──────────────────────────────────────────


class _Tracked:
    """Home Assistant's tracker, with its removal on record."""

    def __init__(self, inner: Any) -> None:
        self.inner = inner
        self.removed = False

    @property
    def listeners(self) -> Any:
        return self.inner.listeners

    def async_refresh(self) -> None:
        self.inner.async_refresh()

    def async_remove(self) -> None:
        self.removed = True
        self.inner.async_remove()


class _Probe:
    """Every tracker the trigger makes, every listener of its own, every
    result a tracker reports and every render the trigger does itself."""

    def __init__(self) -> None:
        self.made: list[_Tracked] = []
        self.listening: list[list[str]] = []
        self.results = 0
        self.renders = 0

    def listen(self, hass: HomeAssistant, entity_ids: list[str], action: Any) -> Any:
        unsub = async_track_state_change_event(hass, entity_ids, action)
        entry = list(entity_ids)
        self.listening.append(entry)

        def stop() -> None:
            self.listening.remove(entry)
            unsub()

        return stop

    def track(self, hass: HomeAssistant, track_templates: Any, action: Any, **kwargs: Any) -> _Tracked:
        @callback
        def counted(event: Any, updates: Any) -> None:
            self.results += 1
            action(event, updates)

        assert kwargs.get("strict") is True, "rendered strictly"
        tracked = _Tracked(async_track_template_result(hass, track_templates, counted, **kwargs))
        self.made.append(tracked)
        return tracked

    def render(self, hass: HomeAssistant, text: str) -> Any:
        self.renders += 1
        return render_verdict(hass, text)

    @property
    def live(self) -> list[_Tracked]:
        return [t for t in self.made if not t.removed]

    @property
    def heard(self) -> tuple[int, int]:
        return (self.results, self.renders)


@pytest.fixture
def probe() -> Generator[_Probe]:
    spy = _Probe()
    with (
        patch.object(template_module, "async_track_template_result", spy.track),
        patch.object(template_module, "async_track_state_change_event", spy.listen),
        patch.object(template_module, "render_verdict", spy.render),
    ):
        yield spy


async def _waiting_rule(hass: HomeAssistant, probe: _Probe) -> MockConfigEntry:
    """A live rule that listens twice: the tracker, and (a false held back
    for a sensor without a state) its own listener for that sensor."""
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule())
    assert _status(obj) == "triggered" and len(probe.live) == 1
    await _set(hass, HOURS, "unavailable")
    assert _problem(obj) == f"waiting for {HOURS}: no state"
    assert probe.listening == [[HOURS]], "the control: the trigger's own listener is there"
    before = probe.heard
    await _set(hass, HOURS, "unknown")
    assert probe.heard[1] == before[1] + 1, "the control: the trigger's own listener renders"
    return obj


async def _nothing_hears(hass: HomeAssistant, probe: _Probe) -> None:
    assert probe.live == [], "no tracker is left"
    assert probe.listening == [], "and no listener of the trigger's own"
    before = probe.heard
    for reading in ("700", "unavailable", "10"):
        await _set(hass, HOURS, reading)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=TRIGGER_COMPLETION_COOLDOWN_SECONDS + 60))
    await hass.async_block_till_done()
    assert probe.heard == before, "a change of the template's entity reaches nothing"


async def test_nothing_listens_after_the_unload(hass: HomeAssistant, probe: _Probe) -> None:
    obj = await _waiting_rule(hass, probe)
    assert await hass.config_entries.async_unload(obj.entry_id)
    await hass.async_block_till_done()
    assert len(probe.made) == 1
    await _nothing_hears(hass, probe)


async def test_no_second_look_is_left_after_the_unload(hass: HomeAssistant, probe: _Probe) -> None:
    """The look after a completion is a timer; it goes with the trigger."""
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule())
    await obj.runtime_data.coordinator.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()
    (trigger,) = [t for t in _live_triggers(obj) if isinstance(t, TemplateTrigger)]
    assert trigger._recheck_timer.pending, "the control: the look is planned"
    assert await hass.config_entries.async_unload(obj.entry_id)
    await hass.async_block_till_done()
    assert not trigger._recheck_timer.pending and trigger._recheck_timer.closed
    await _nothing_hears(hass, probe)


def _live_triggers(obj: MockConfigEntry) -> list[Any]:
    hosts = obj.runtime_data.coordinator._trigger_hosts
    return [t for host in hosts.values() for t in getattr(host, "_triggers", [])]


async def test_nothing_listens_after_the_task_is_deleted(hass: HomeAssistant, probe: _Probe) -> None:
    obj = await _waiting_rule(hass, probe)
    conn = make_ws_connection()
    await call_ws_handler(
        ws_delete_task, hass, conn, {"id": 1, "type": "maintenance_supporter/task/delete", "entry_id": obj.entry_id, "task_id": TASK_ID_1}
    )
    await hass.async_block_till_done()
    assert not conn.send_error.called, conn.send_error.call_args
    assert TASK_ID_1 not in obj.data[CONF_TASKS]
    await _nothing_hears(hass, probe)


async def test_nothing_listens_after_the_rule_became_another_type(hass: HomeAssistant, probe: _Probe) -> None:
    obj = await _waiting_rule(hass, probe)
    hass.states.async_set("sensor.pressure", "1")
    conn = make_ws_connection()
    await call_ws_handler(
        ws_update_task,
        hass,
        conn,
        {
            "id": 1,
            "type": "maintenance_supporter/task/update",
            "entry_id": obj.entry_id,
            "task_id": TASK_ID_1,
            "trigger_config": {"type": "threshold", "entity_id": "sensor.pressure", "trigger_above": 3},
        },
    )
    await hass.async_block_till_done()
    assert not conn.send_error.called, conn.send_error.call_args
    assert obj.data[CONF_TASKS][TASK_ID_1]["trigger_config"]["type"] == "threshold"
    assert len(probe.made) == 1, "the new rule tracks no template"
    await _nothing_hears(hass, probe)
    await _set(hass, "sensor.pressure", "4")
    assert _status(obj) == "triggered", "the control: the new rule is the one that listens"


# ─── the check at save ───────────────────────────────────────────────────

_AT_THE_CAP = "{{ true }}{#" + "x" * (MAX_VALUE_TEMPLATE_LENGTH - 14) + "#}"


@pytest.mark.parametrize(
    ("value", "key"),
    [
        ("{{ true }}", None),
        ("  {{ 1 == 2 }}  ", None),
        ("{% if true %}{{ false }}{% endif %}", None),
        (_AT_THE_CAP, None),
        (_AT_THE_CAP + "x", "template_too_long"),
        (None, "template_missing"),
        ("", "template_missing"),
        ("   ", "template_missing"),
        (123, "template_missing"),
        (["{{ true }}"], "template_missing"),
        ("the filter is dirty", "template_missing"),
        ("{{ states('sensor.filter_hours') ", "template_invalid"),
        ("{{ true | no_such_filter }}", "template_invalid"),
        ("{{ flag_typo == 1 }}", "template_invalid"),
        ("{{ 'on' }}", "template_not_boolean"),
        ("{{ 'true' == 'true' and 'yes' }}", "template_not_boolean"),
        ("{{ 1 }}", "template_not_boolean"),
        ("{{ 0 }}", "template_not_boolean"),
        ("{{ none }}", "template_not_boolean"),
        ("{{ [true] }}", "template_not_boolean"),
        ("{{ states('sensor.filter_hours') }}", "template_not_boolean"),
    ],
)
async def test_the_check_of_a_template(hass: HomeAssistant, value: Any, key: str | None) -> None:
    hass.states.async_set(HOURS, "600")
    assert len(_AT_THE_CAP) == MAX_VALUE_TEMPLATE_LENGTH == 2000
    config: dict[str, Any] = {"type": "template", "value_template": value}
    if value is None:
        del config["value_template"]
    errors, _warnings = _validate_trigger_config(hass, config)
    if key is None:
        assert errors == []
        assert config == {"type": "template", "value_template": value.strip()}, "stored trimmed"
        return
    assert len(errors) == 1
    error = errors[0]
    assert isinstance(error, TranslatableError) and error.translation_key == key
    assert error.startswith("trigger_config.value_template: ")
    # The same check, asked directly (the flows do).
    check = check_value_template(hass, value)
    assert check.error is not None and check.error.translation_key == key and check.text == ""


async def test_a_refusal_carries_what_the_text_needs(hass: HomeAssistant) -> None:
    too_long = check_value_template(hass, _AT_THE_CAP + "x").error
    assert too_long is not None and too_long.placeholders == {"max": "2000"}
    not_bool = check_value_template(hass, "{{ 'on' }}").error
    assert not_bool is not None and not_bool.placeholders == {"result": "'on'"}
    assert str(not_bool) == "trigger_config.value_template: gives 'on', not true or false"
    broken = check_value_template(hass, "{{ flag_typo == 1 }}").error
    assert broken is not None and "flag_typo" in broken.placeholders["reason"]
    syntax = check_value_template(hass, "{{ 1 +").error
    assert syntax is not None and syntax.placeholders["reason"]


async def test_a_template_rule_stores_nothing_of_the_other_types(hass: HomeAssistant) -> None:
    config = {
        "type": "template",
        "value_template": "{{ true }}",
        "entity_id": HOURS,
        "entity_ids": [HOURS],
        "entity_logic": "all",
        "attribute": "level",
        "detail_attribute": "level",
        "trigger_above": 5,
        "trigger_target_value": 9,
        "trigger_for_minutes": 0,
        "trigger_combinator": "all",
        "auto_complete_on_recovery": 1,
        "something_else": "x",
    }
    errors, _warnings = _validate_trigger_config(hass, config)
    assert errors == []
    assert config == {"type": "template", "value_template": "{{ true }}", "trigger_combinator": "all", "auto_complete_on_recovery": True}

    held = _rule("{{ true }}", trigger_hold_until_done=True)
    assert _validate_trigger_config(hass, held)[0] == []
    assert held["trigger_hold_until_done"] is True
    both = _rule("{{ true }}", trigger_hold_until_done=True, auto_complete_on_recovery=True)
    assert "exclude each other" in _validate_trigger_config(hass, both)[0][0]


async def test_a_hold_time_is_refused_for_a_template(hass: HomeAssistant) -> None:
    errors, _warnings = _validate_trigger_config(hass, _rule("{{ true }}", trigger_for_minutes=5))
    assert errors == ["trigger_config.trigger_for_minutes is not available for type 'template'"]


async def test_a_template_is_no_condition_of_a_compound_rule(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "10")
    compound = {
        "type": "compound",
        "compound_logic": "AND",
        "conditions": [
            {"type": "threshold", "entity_id": HOURS, "trigger_above": 5},
            {"type": "template", "value_template": "{{ true }}"},
        ],
    }
    errors, _warnings = _validate_trigger_config(hass, compound)
    assert errors == ["Condition 1: a template cannot be a condition of a compound trigger; use it as the task's only rule"]


async def test_another_types_rule_keeps_no_template(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "10")
    config = {"type": "threshold", "entity_id": HOURS, "trigger_above": 5, "value_template": "{{ true }}"}
    assert _validate_trigger_config(hass, config)[0] == []
    assert "value_template" not in config


async def test_an_unchanged_template_is_not_rendered_again(hass: HomeAssistant) -> None:
    """A template that renders today is no condition for renaming the task."""
    broken = "{{ states('sensor.filter_hours') | float > 500 }}"  # no default: fails while the sensor is gone
    hass.states.async_set(HOURS, "unavailable")
    stored = _rule(broken)
    assert _validate_trigger_config(hass, _rule(broken))[0][0].translation_key == "template_invalid", "new: rendered once"
    assert _validate_trigger_config(hass, _rule(broken), stored=stored)[0] == []
    assert _validate_trigger_config(hass, _rule(f"  {broken}\n"), stored=stored)[0] == [], "the same text, typed with blanks"
    changed = _rule(broken.replace("500", "600"))
    assert _validate_trigger_config(hass, changed, stored=stored)[0][0].translation_key == "template_invalid"
    # Stored under another type: the template is new.
    other = {"type": "threshold", "entity_id": HOURS, "trigger_above": 5}
    assert _validate_trigger_config(hass, _rule(broken), stored=other)[0][0].translation_key == "template_invalid"
    # Shape and syntax are checked whatever is stored.
    assert _validate_trigger_config(hass, _rule("{{ 1 +"), stored=_rule("{{ 1 +"))[0][0].translation_key == "template_invalid"


async def test_the_import_checks_shape_and_syntax_only(hass: HomeAssistant) -> None:
    broken = "{{ states('sensor.filter_hours') | float > 500 }}"
    assert _validate_trigger_config(hass, _rule(broken), render=False)[0] == []
    assert _validate_trigger_config(hass, _rule("{{ 'on' }}"), render=False)[0] == []
    for value, key in (("{{ 1 +", "template_invalid"), ("plain words", "template_missing"), ("", "template_missing")):
        errors, _warnings = _validate_trigger_config(hass, _rule(value), render=False)
        assert [e.translation_key for e in errors] == [key], value


def test_what_counts_as_a_new_template() -> None:
    assert writes_new_template(_rule("{{ a }}"), None)
    assert writes_new_template(_rule("{{ a }}"), {"type": "threshold", "entity_id": HOURS})
    assert writes_new_template(_rule("{{ a }}"), _rule("{{ b }}"))
    assert writes_new_template({"type": "template"}, _rule("{{ a }}")), "no text is not the stored text"
    assert not writes_new_template(_rule("{{ a }}"), _rule("{{ a }}"))
    assert not writes_new_template(_rule(" {{ a }}\n"), _rule("{{ a }}"))
    assert not writes_new_template(_rule("{{ a }}", auto_complete_on_recovery=True), _rule("{{ a }}"))
    assert not writes_new_template({"type": "threshold", "entity_id": HOURS}, _rule("{{ a }}")), "another rule writes none"
    assert not writes_new_template(None, _rule("{{ a }}"))


# ─── who may write one ───────────────────────────────────────────────────


async def _send(hass: HomeAssistant, command: str, *, admin: bool, **fields: Any) -> MagicMock:
    """The command as Home Assistant runs it: its schema, its tier, its body."""
    handler, schema = hass.data[WS_DOMAIN][f"{DOMAIN}/{command}"]
    conn = make_ws_connection()
    conn.user = MagicMock(is_admin=admin)
    conn.user.id = "an-admin" if admin else OPERATOR_ID
    handler(hass, conn, schema({"id": 5, "type": f"{DOMAIN}/{command}", **fields}))
    await hass.async_block_till_done(wait_background_tasks=True)
    return conn


def _refused_as(conn: MagicMock) -> tuple[str, str | None]:
    assert not conn.send_result.called, conn.send_result.call_args
    assert conn.send_error.call_count == 1
    return conn.send_error.call_args[0][1], conn.send_error.call_args[1].get("translation_key")


async def test_an_operator_cannot_add_a_template(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "100")
    obj = await _setup(hass, {"type": "threshold", "entity_id": HOURS, "entity_ids": [HOURS], "trigger_above": 500}, operators=True)
    new = {"entry_id": obj.entry_id, "name": "Second task", "schedule_type": "sensor_based", "trigger_config": _rule()}

    conn = await _send(hass, "task/create", admin=False, **new)
    assert _refused_as(conn) == ("unauthorized", "template_admin_only")
    assert list(obj.data[CONF_TASKS]) == [TASK_ID_1]

    # Nor by turning the rule of a task into one.
    conn = await _send(hass, "task/update", admin=False, entry_id=obj.entry_id, task_id=TASK_ID_1, trigger_config=_rule())
    assert _refused_as(conn) == ("unauthorized", "template_admin_only")
    assert obj.data[CONF_TASKS][TASK_ID_1]["trigger_config"]["type"] == "threshold"

    # The control: the same operator writes a rule of another type, and an administrator the template.
    conn = await _send(
        hass, "task/update", admin=False, entry_id=obj.entry_id, task_id=TASK_ID_1,
        trigger_config={"type": "threshold", "entity_id": HOURS, "trigger_above": 400},
    )  # fmt: skip
    assert not conn.send_error.called, conn.send_error.call_args
    conn = await _send(hass, "task/create", admin=True, **new)
    assert not conn.send_error.called, conn.send_error.call_args
    assert len(obj.data[CONF_TASKS]) == 2


async def test_an_operator_cannot_change_a_template_but_edits_the_rest(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "100")
    obj = await _setup(hass, _rule(), operators=True)
    update = {"entry_id": obj.entry_id, "task_id": TASK_ID_1}

    conn = await _send(hass, "task/update", admin=False, **update, trigger_config=_rule(RULE.replace("500", "5")))
    assert _refused_as(conn) == ("unauthorized", "template_admin_only")
    assert obj.data[CONF_TASKS][TASK_ID_1]["trigger_config"]["value_template"] == RULE

    conn = await _send(hass, "task/update", admin=False, **update, trigger_config={"type": "template"})
    assert _refused_as(conn) == ("unauthorized", "template_admin_only"), "an emptied template is a changed one"

    # Another field, the rule sent back as the dialog does: accepted.
    conn = await _send(
        hass, "task/update", admin=False, **update, name="Change the HEPA filter",
        trigger_config=_rule(f"{RULE}  ", auto_complete_on_recovery=True),
    )  # fmt: skip
    assert not conn.send_error.called, conn.send_error.call_args
    task = obj.data[CONF_TASKS][TASK_ID_1]
    assert task["name"] == "Change the HEPA filter"
    assert task["trigger_config"] == {"type": "template", "value_template": RULE, "auto_complete_on_recovery": True}

    # Without the rule in the message at all.
    conn = await _send(hass, "task/update", admin=False, **update, name="Filter")
    assert not conn.send_error.called
    assert obj.data[CONF_TASKS][TASK_ID_1]["trigger_config"]["value_template"] == RULE

    # A copy carries the same text: no new template.
    conn = await _send(hass, "task/duplicate", admin=False, **update)
    assert not conn.send_error.called, conn.send_error.call_args
    assert [t["trigger_config"]["value_template"] for t in obj.data[CONF_TASKS].values()] == [RULE, RULE]

    # An administrator changes it.
    conn = await _send(hass, "task/update", admin=True, **update, trigger_config=_rule(RULE.replace("500", "5")))
    assert not conn.send_error.called, conn.send_error.call_args
    assert obj.data[CONF_TASKS][TASK_ID_1]["trigger_config"]["value_template"] == RULE.replace("500", "5")


async def test_a_refused_template_is_answered_with_its_translation(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "100")
    obj = await _setup(hass, _rule())
    update = {"entry_id": obj.entry_id, "task_id": TASK_ID_1}

    conn = await _send(hass, "task/update", admin=True, **update, trigger_config=_rule("{{ 'on' }}"))
    assert _refused_as(conn) == ("invalid_trigger_config", "template_not_boolean")
    assert conn.send_error.call_args[1]["translation_placeholders"] == {"result": "'on'"}
    assert conn.send_error.call_args[1]["translation_domain"] == DOMAIN
    assert obj.data[CONF_TASKS][TASK_ID_1]["trigger_config"]["value_template"] == RULE

    conn = await _send(hass, "task/create", admin=True, entry_id=obj.entry_id, name="New", schedule_type="sensor_based", trigger_config=_rule("words"))
    assert _refused_as(conn) == ("invalid_trigger_config", "template_missing")
    assert conn.send_error.call_args[1]["translation_placeholders"] is None

    # Two things wrong: the plain list, as for every other rule.
    conn = await _send(hass, "task/update", admin=True, **update, trigger_config=_rule("{{ 'on' }}", trigger_for_minutes=5))
    code, key = _refused_as(conn)
    assert (code, key) == ("invalid_trigger_config", None)
    assert "trigger_for_minutes" in conn.send_error.call_args[0][2] and "value_template" in conn.send_error.call_args[0][2]


async def test_a_rename_is_not_stopped_by_a_sensor_that_is_gone(hass: HomeAssistant) -> None:
    broken = "{{ states('sensor.filter_hours') | float > 500 }}"
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule(broken))
    await _set(hass, HOURS, "unavailable")
    conn = await _send(hass, "task/update", admin=True, entry_id=obj.entry_id, task_id=TASK_ID_1, name="Renamed", trigger_config=_rule(broken))
    assert not conn.send_error.called, conn.send_error.call_args
    assert obj.data[CONF_TASKS][TASK_ID_1]["name"] == "Renamed"


# ─── export, import, diagnostics ─────────────────────────────────────────


async def _import(hass: HomeAssistant, payload: dict[str, Any], *, dry_run: bool) -> dict[str, Any]:
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": "x", "dry_run": dry_run, "json_content": json.dumps(payload)})
    await hass.async_block_till_done()
    assert not conn.send_error.called, conn.send_error.call_args
    answer: dict[str, Any] = conn.send_result.call_args[0][1]
    return answer


def _objects_named(hass: HomeAssistant, name: str) -> list[MockConfigEntry]:
    return [
        e
        for e in hass.config_entries.async_entries(DOMAIN)
        if e.unique_id != GLOBAL_UNIQUE_ID and (e.data.get("object") or {}).get("name") == name
    ]


async def test_export_and_import_keep_the_template(hass: HomeAssistant) -> None:
    # A template that cannot render where it is imported: the devices of a
    # restored backup report later.
    text = "{{ states('sensor.filter_hours') | float > 500 }}"
    hass.states.async_set(HOURS, "600")
    await _setup(hass, _rule(text, auto_complete_on_recovery=True))
    payload = json.loads(json.dumps(build_export_data(hass)))
    exported = payload["objects"][0]["tasks"][0]["trigger_config"]
    assert exported["type"] == "template" and exported["value_template"] == text
    assert "entity_id" not in exported and "entity_ids" not in exported

    hass.states.async_remove(HOURS)
    payload["objects"][0]["object"]["name"] = "Purifier copy"
    answer = await _import(hass, payload, dry_run=True)
    assert not [p for p in answer.get("problems", []) if "trigger_config" in p["path"]], answer.get("problems")
    assert not _objects_named(hass, "Purifier copy"), "a dry run writes nothing"

    await _import(hass, payload, dry_run=False)
    (copy,) = _objects_named(hass, "Purifier copy")
    (task,) = copy.data[CONF_TASKS].values()
    assert task["trigger_config"] == {"type": "template", "value_template": text, "auto_complete_on_recovery": True}


@pytest.mark.parametrize(
    ("value", "says"),
    [("{{ states('sensor.filter_hours') ", "value_template"), ("plain words", "a fixed text is no template"), (None, "a template is required")],
)
async def test_the_dry_run_names_a_broken_template_by_its_path(hass: HomeAssistant, value: str | None, says: str) -> None:
    hass.states.async_set(HOURS, "600")
    await _setup(hass, _rule())
    payload = json.loads(json.dumps(build_export_data(hass)))
    payload["objects"][0]["object"]["name"] = "Purifier copy"
    rule = payload["objects"][0]["tasks"][0]["trigger_config"]
    if value is None:
        del rule["value_template"]
    else:
        rule["value_template"] = value

    answer = await _import(hass, payload, dry_run=True)
    problems = [p for p in answer["problems"] if p["path"] == "objects[0].tasks[0].trigger_config"]
    assert len(problems) == 1, answer["problems"]
    assert "trigger dropped" in problems[0]["reason"] and says in problems[0]["reason"]

    await _import(hass, payload, dry_run=False)
    (copy,) = _objects_named(hass, "Purifier copy")
    (task,) = copy.data[CONF_TASKS].values()
    assert "trigger_config" not in task, "as the dry run said: the task arrives without the rule"


async def test_the_diagnostics_download_carries_no_template(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule())
    download = await async_get_config_entry_diagnostics(hass, obj)
    text = json.dumps(download, default=str)
    assert "filter_hours" not in text and "float(0)" not in text
    rules = [t["trigger_config"] for t in _walk_tasks(download)]
    assert rules and all(r["value_template"] == REDACTED and r["type"] == "template" for r in rules)
    assert "has trigger config but no entity" not in text, "a template rule has none, and that is no warning"


def _walk_tasks(node: Any) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    if isinstance(node, dict):
        if isinstance(node.get("trigger_config"), dict):
            found.append(node)
        for value in node.values():
            found.extend(_walk_tasks(value))
    elif isinstance(node, list):
        for value in node:
            found.extend(_walk_tasks(value))
    return found


# ─── the two flows ───────────────────────────────────────────────────────


async def test_the_config_flow_makes_a_template_rule(hass: HomeAssistant) -> None:
    hass.states.async_set(HOURS, "600", {"unit_of_measurement": "h"})
    await setup_integration(hass, make_global_entry(hass))
    flow = hass.config_entries.flow
    result = await flow.async_init(DOMAIN, context={"source": "user"})
    result = await flow.async_configure(result["flow_id"], {"next_step_id": "create_object"})
    result = await flow.async_configure(result["flow_id"], user_input={"name": "Purifier"})
    if result.get("step_id") == "task_menu":
        result = await flow.async_configure(result["flow_id"], {"next_step_id": "add_task"})
    result = await flow.async_configure(
        result["flow_id"],
        user_input={CONF_TASK_NAME: "Change the filter", CONF_TASK_TYPE: MaintenanceTypeEnum.REPLACEMENT, CONF_TASK_SCHEDULE_TYPE: ScheduleType.SENSOR_BASED},
    )
    result = await flow.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ENTITY: [HOURS]})
    result = await flow.async_configure(result["flow_id"], user_input={CONF_TRIGGER_ATTRIBUTE: "_state"})
    assert result["step_id"] == "trigger_type"
    result = await flow.async_configure(result["flow_id"], user_input={CONF_TRIGGER_TYPE: TriggerType.TEMPLATE})
    assert result["type"] == FlowResultType.FORM and result["step_id"] == "trigger_template"
    assert result["description_placeholders"]["example"] == RULE, "the one example, also the panel's"

    # Refused at the field, with what the text needs, and the typed text kept.
    result = await flow.async_configure(result["flow_id"], user_input={CONF_TRIGGER_VALUE_TEMPLATE: "{{ 'on' }}", CONF_TASK_WARNING_DAYS: 7})
    assert result["type"] == FlowResultType.FORM and result["step_id"] == "trigger_template"
    assert result["errors"] == {CONF_TRIGGER_VALUE_TEMPLATE: "template_not_boolean"}
    assert result["description_placeholders"]["result"] == "'on'"

    result = await flow.async_configure(result["flow_id"], user_input={CONF_TRIGGER_VALUE_TEMPLATE: f" {RULE} ", CONF_TASK_WARNING_DAYS: 7})
    assert result["type"] == FlowResultType.MENU
    result = await flow.async_configure(result["flow_id"], {"next_step_id": "finish"})
    assert result["type"] == FlowResultType.CREATE_ENTRY
    (task,) = result["data"][CONF_TASKS].values()
    assert task["trigger_config"] == {"type": "template", "value_template": RULE}, "the sensor picked on the way is not part of it"


async def test_the_options_flow_edits_a_template_rule(hass: HomeAssistant) -> None:
    broken = "{{ states('sensor.filter_hours') | float > 500 }}"
    hass.states.async_set(HOURS, "600")
    obj = await _setup(hass, _rule(broken, trigger_hold_until_done=True))
    await _set(hass, HOURS, "unavailable")

    options = hass.config_entries.options
    result = await options.async_init(obj.entry_id)
    result = await options.async_configure(result["flow_id"], {"next_step_id": "manage_tasks"})
    result = await options.async_configure(result["flow_id"], user_input={"selected_task": TASK_ID_1})
    result = await options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger"})
    assert result["step_id"] == "trigger_summary"
    assert result["description_placeholders"]["trigger_type"] == "template"
    assert broken in result["description_placeholders"]["config_details"]
    result = await options.async_configure(result["flow_id"], {"next_step_id": "edit_trigger_proceed"})
    assert result["type"] == FlowResultType.FORM and result["step_id"] == "opt_trigger_template", "no sensor to pick first"

    # The text as it stands is not rendered again (the sensor is gone today).
    result = await options.async_configure(result["flow_id"], user_input={CONF_TRIGGER_VALUE_TEMPLATE: broken, CONF_TASK_WARNING_DAYS: 7})
    await hass.async_block_till_done()
    assert result["type"] != FlowResultType.FORM, result.get("errors")
    stored = hass.config_entries.async_get_entry(obj.entry_id).data[CONF_TASKS][TASK_ID_1]["trigger_config"]
    assert stored == {"type": "template", "value_template": broken, "trigger_hold_until_done": True}, "the panel's hold survives the flow"
