"""The reviews of 2026-12-05 and 2026-12-06, second wave of fixes.

- D10-6, second half: the lead-time heal runs once per object
- a suggested setup for a sensor that has no state yet
- M6: correcting the cells of a battery swap
- M20: the trigger form of the options flow, saved for a task that is gone
- H1: a PDF filed as "no text layer" by the old word rule is read again
"""

from __future__ import annotations

from typing import Any
from unittest.mock import MagicMock

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.data_entry_flow import FlowResultType

from custom_components.maintenance_supporter.const import (
    CONF_TASK_WARNING_DAYS,
    CONF_TASKS,
    CONF_TRIGGER_ATTRIBUTE,
    CONF_TRIGGER_ENTITY,
    CONF_TRIGGER_TARGET_CHANGES,
    CONF_TRIGGER_TO_STATE,
    CONF_TRIGGER_TYPE,
    TriggerType,
)
from custom_components.maintenance_supporter.helpers.catalog_heal import LEAD_TIME_HEAL, heal_catalog_triggers
from custom_components.maintenance_supporter.helpers.document_text import (
    EXTRACT_VERSION,
    STATUS_EMPTY,
    STATUS_ERROR,
    STATUS_TEXT,
    STATUS_UNSUPPORTED,
    DocumentTextIndex,
)
from custom_components.maintenance_supporter.helpers.signatures._model import ConsumableSignature, _threshold_for
from custom_components.maintenance_supporter.parts_runtime import async_change_part_stock
from custom_components.maintenance_supporter.storage import MaintenanceStore
from custom_components.maintenance_supporter.websocket.battery_fleet import (
    ws_battery_fleet_mark_replaced,
    ws_battery_fleet_set_ask_cells,
)

from .conftest import TASK_ID_1, build_object_data, build_object_entry_data, build_task_data, make_global_entry, make_object_entry, setup_integration
from .test_battery_ask_cells_213 import AAA, NIMH, REMOTE, _fleet, _stock, _ws
from .test_battery_ask_cells_213 import global_entry as global_entry  # the fleet tests' fixture
from .test_bug_review_2026_12_05_low import _countdown, _lead
from .test_options_flow import _navigate_to_task_action

# ─── D10-6: the lead-time heal, once ────────────────────────────────────────


def _below(entry: MockConfigEntry) -> float:
    return float(entry.data[CONF_TASKS][TASK_ID_1]["trigger_config"]["trigger_below"])


async def test_d10_6_a_lead_set_back_to_24_hours_stays(hass: HomeAssistant) -> None:
    """The heal turned the old 24 hour lead into 6 at every start: whoever
    set 24 again on purpose had it rewritten with the next restart."""
    countdown = _countdown(hass, "once", "h")
    task = {**_lead(countdown, 24.0), "id": TASK_ID_1}
    obj = make_object_entry(hass, tasks={TASK_ID_1: task}, name="Robot", uid="leadonce")
    await setup_integration(hass, make_global_entry(hass), obj)
    assert _below(obj) == 6.0, "the old default is healed, once"
    assert obj.runtime_data.store.heal_done(LEAD_TIME_HEAL)

    mine = {**obj.data[CONF_TASKS][TASK_ID_1]}
    mine["trigger_config"] = {**mine["trigger_config"], "trigger_below": 24.0}
    hass.config_entries.async_update_entry(obj, data={**obj.data, CONF_TASKS: {TASK_ID_1: mine}})
    await hass.config_entries.async_reload(obj.entry_id)
    await hass.async_block_till_done()
    assert _below(obj) == 24.0, "the user's 24 hours were rewritten again"


async def test_d10_6_the_other_repairs_still_run_without_the_lead_heal(hass: HomeAssistant) -> None:
    countdown = _countdown(hass, "off", "h")
    data = build_object_entry_data(object_data=build_object_data(name="Robots"), tasks={"t": _lead(countdown, 24.0)})
    assert heal_catalog_triggers(hass, data, lead_time=False) is None
    healed = heal_catalog_triggers(hass, data)
    assert healed is not None and healed[CONF_TASKS]["t"]["trigger_config"]["trigger_below"] == 6.0


async def test_d10_6_the_mark_survives_the_file(hass: HomeAssistant) -> None:
    store = MaintenanceStore(hass, "leadmark")
    assert not store.heal_done(LEAD_TIME_HEAL)
    store.mark_heal_done(LEAD_TIME_HEAL)
    store.mark_heal_done(LEAD_TIME_HEAL)
    assert store._data["heals"] == [LEAD_TIME_HEAL]
    assert MaintenanceStore._sanitize_loaded({"version": 1, "tasks": {}, "heals": [LEAD_TIME_HEAL, 7]})["heals"] == [LEAD_TIME_HEAL]
    assert MaintenanceStore._sanitize_loaded({"version": 1, "tasks": {}, "heals": "all"})["heals"] == []
    assert "heals" not in MaintenanceStore._sanitize_loaded({"version": 1, "tasks": {}})


# ─── a suggested setup for a sensor without a state ─────────────────────────

_SIG = ConsumableSignature(keys=("filter",), task_name="Replace Filter", direction="duration_left", below_hours=48)


def _registered(hass: HomeAssistant, uid: str, unit: str | None) -> str:
    return er.async_get(hass).async_get_or_create("sensor", "demo", uid, unit_of_measurement=unit).entity_id


async def test_a_sensor_without_a_state_is_read_in_its_registry_unit(hass: HomeAssistant) -> None:
    """A device that is offline when its setup is adopted has no state. Its
    countdown in days was read as hours: a 48 hour lead became 48 days."""
    days = _registered(hass, "left_days", "d")
    assert hass.states.get(days) is None
    assert _threshold_for(_SIG, hass, days) == 2.0

    # Unavailable: a state, but without the unit.
    hass.states.async_set(days, "unavailable")
    assert _threshold_for(_SIG, hass, days) == 2.0
    # The live unit still comes first (the user may show it in another one).
    hass.states.async_set(days, "3000", {"unit_of_measurement": "min"})
    assert _threshold_for(_SIG, hass, days) == 2880.0


async def test_a_sensor_nobody_knows_is_still_read_as_hours(hass: HomeAssistant) -> None:
    assert _threshold_for(_SIG, hass, "sensor.unheard_of") == 48.0
    assert _threshold_for(_SIG, hass, _registered(hass, "left_plain", None)) == 48.0


# ─── M6: correcting the cells of a swap ─────────────────────────────────────


async def _mark(hass: HomeAssistant, cells: str) -> Any:
    return await _ws(hass, ws_battery_fleet_mark_replaced, {"entity_ids": [REMOTE], "cells": {REMOTE: cells}})


async def test_m6_cells_booked_back_are_no_delivery(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """The cells that go back to their stock ran the delivery branch: an
    open order of that type was counted down, here closed."""
    fleet = await _fleet(hass, global_entry)
    await _ws(hass, ws_battery_fleet_set_ask_cells, {"enabled": True})
    await _mark(hass, "AAA NIMH")
    store = fleet.runtime_data.store
    order = {"quantity": 2, "expected": None, "ordered_at": "2026-12-01", "note": ""}
    store.set_part_order(NIMH, order)

    await _mark(hass, "AAA")  # a slip: disposables went in
    assert _stock(fleet, NIMH) == (4, 0)
    assert store.get_part_order(NIMH) == order, "the correction closed the order"

    # A restock still is a delivery.
    await async_change_part_stock(hass, fleet, NIMH, delta=2)
    assert store.get_part_order(NIMH) is None


async def test_m6_the_right_cells_come_off_the_waiting_pile_too(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """The right cells were a plain minus, stopped at zero: charged cells
    that were never marked ready stayed on the pile, although they went into
    the device (the first booking of a swap takes them from there)."""
    fleet = await _fleet(hass, global_entry)
    await _ws(hass, ws_battery_fleet_set_ask_cells, {"enabled": True})
    await async_change_part_stock(hass, fleet, NIMH, absolute=0, restoring=4)
    await _mark(hass, "AAA")
    assert _stock(fleet, AAA) == (8, 0) and _stock(fleet, NIMH) == (0, 4)

    res = await _mark(hass, "AAA NIMH")
    assert res["consumed"] == {NIMH: 2}
    assert _stock(fleet, AAA) == (10, 0)
    assert _stock(fleet, NIMH) == (0, 2), "the charged cells that went in are still on the pile"


# ─── M20: the trigger form, saved for a task that is gone ───────────────────


async def test_m20_the_trigger_form_does_not_bring_a_deleted_task_back(hass: HomeAssistant) -> None:
    """The other forms: tests/test_review_2026_12_06_medium.py."""
    hass.states.async_set("sensor.washer", "off")
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data(task_id=TASK_ID_1, name="Descale")}, name="Washer", uid="m20trigger")
    result, task_id = await _navigate_to_task_action(hass, make_global_entry(hass), obj)
    configure = hass.config_entries.options.async_configure
    result = await configure(result["flow_id"], {"next_step_id": "edit_trigger"})
    result = await configure(result["flow_id"], user_input={CONF_TRIGGER_ENTITY: ["sensor.washer"]})
    result = await configure(result["flow_id"], user_input={CONF_TRIGGER_ATTRIBUTE: "_state"})
    result = await configure(result["flow_id"], user_input={CONF_TRIGGER_TYPE: TriggerType.STATE_CHANGE})
    assert result["step_id"] == "opt_trigger_state_change"

    hass.config_entries.async_update_entry(obj, data={**obj.data, CONF_TASKS: {}})  # deleted elsewhere
    result = await configure(
        result["flow_id"], user_input={CONF_TASK_WARNING_DAYS: 7, CONF_TRIGGER_TO_STATE: ["finished"], CONF_TRIGGER_TARGET_CHANGES: 1}
    )
    assert result["type"] == FlowResultType.ABORT and result["reason"] == "task_gone", result
    assert obj.data[CONF_TASKS] == {}, "the task came back from the form"


# ─── H1: verdicts of the old word rule ──────────────────────────────────────


async def test_h1_only_a_no_text_verdict_of_the_old_rule_is_read_again(hass: HomeAssistant) -> None:
    """A PDF in Cyrillic or Chinese had no words by the old rule and was
    filed as a scan. The new rule reached it only after a new upload."""
    digests = {status: (f"{i:02x}" * 32) for i, status in enumerate((STATUS_EMPTY, STATUS_TEXT, STATUS_UNSUPPORTED, STATUS_ERROR))}
    store = MagicMock()
    store.blobs = {digest: {"mime": "application/pdf"} for digest in digests.values()}
    index = DocumentTextIndex(hass, store)
    for status, digest in digests.items():
        index._meta[digest] = {"status": status, "v": 1, "seen": True}
    assert {status: index._needs_extraction(digest) for status, digest in digests.items()} == {
        STATUS_EMPTY: True,
        STATUS_TEXT: False,
        STATUS_UNSUPPORTED: False,
        STATUS_ERROR: False,
    }
    assert index.summary()["pending"] == 1

    # Read again, it is filed under the new version and stands.
    index._meta[digests[STATUS_EMPTY]] = {"status": STATUS_EMPTY, "v": EXTRACT_VERSION, "seen": True}
    assert index._needs_extraction(digests[STATUS_EMPTY]) is False
    assert index.summary()["pending"] == 0 and index.summary()["no_text"] == 2
    # A record of a version nobody knows is read again whatever it says.
    index._meta[digests[STATUS_TEXT]] = {"status": STATUS_TEXT, "v": 0}
    assert index._needs_extraction(digests[STATUS_TEXT]) is True
