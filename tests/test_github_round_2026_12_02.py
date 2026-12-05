"""GitHub round 2026-12-02: #308, D#309, D#85 (microwave), #311 (rand), and
the device description on Home Assistant 2026.12."""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import BUDGET_CURRENCIES, CONF_BUDGET_CURRENCY, DOMAIN
from custom_components.maintenance_supporter.helpers import template_updates as tu
from custom_components.maintenance_supporter.helpers.battery_fleet import read_batteries
from custom_components.maintenance_supporter.helpers.settings_sanitize import sanitize_settings_input
from custom_components.maintenance_supporter.templates import TaskTemplate, get_template_by_id
from custom_components.maintenance_supporter.templates_i18n import _T

from .conftest import (
    TASK_ID_1,
    build_object_data,
    build_object_entry_data,
    build_task_data,
    make_global_entry,
    setup_integration,
)
from .test_template_round_2026_11_27 import KITCHEN, LANGUAGES, NORTH, _kitchen_made

# ─── #308: a native battery row reads its device's name ─────────────────────


def _native_battery(
    hass: HomeAssistant,
    slug: str,
    *,
    device_name: str,
    friendly: str | None,
    name_by_user: str | None = None,
    level: str = "64",
) -> str:
    """A battery sensor without a Battery Notes entry, on a device of this
    name; returns its entity id."""
    entry = MockConfigEntry(domain="test", data={})
    entry.add_to_hass(hass)
    dev_reg = dr.async_get(hass)
    device = dev_reg.async_get_or_create(config_entry_id=entry.entry_id, identifiers={("test", slug)}, name=device_name)
    if name_by_user:
        dev_reg.async_update_device(device.id, name_by_user=name_by_user)
    reg = er.async_get(hass).async_get_or_create("sensor", "test", f"{slug}_lvl", suggested_object_id=f"{slug}_battery", device_id=device.id)
    attrs = {"device_class": "battery"}
    if friendly:
        attrs["friendly_name"] = friendly
    hass.states.async_set(reg.entity_id, level, attrs)
    return reg.entity_id


async def test_a_native_battery_is_named_after_its_device(hass: HomeAssistant) -> None:
    """The sensor's friendly name ends with the entity's own part, "Akku" or,
    with the Companion App, the model number and "Battery level"."""
    vacuum = _native_battery(hass, "hombot", device_name="Flur KG Hombot", friendly="Flur KG Hombot Akku")
    pad = _native_battery(hass, "pad", device_name="Mi Pad 5", friendly="Mi Pad 5 21051182G Battery level")

    names = {b.entity_id: b.device_name for b in read_batteries(hass)}

    assert names == {vacuum: "Flur KG Hombot", pad: "Mi Pad 5"}


async def test_the_name_a_person_gave_the_device_wins(hass: HomeAssistant) -> None:
    eid = _native_battery(hass, "door", device_name="lumi.sensor_magnet", name_by_user="Terrassentür", friendly="lumi.sensor_magnet Battery")

    assert [(b.entity_id, b.device_name) for b in read_batteries(hass)] == [(eid, "Terrassentür")]


async def test_a_battery_sensor_without_a_device_keeps_its_own_name(hass: HomeAssistant) -> None:
    """Nothing else names it: a template or MQTT sensor that hangs on no
    device. (A device always has a name: the registry falls back to the
    title of its config entry.)"""
    hass.states.async_set("sensor.shed_battery", "70", {"device_class": "battery", "friendly_name": "Shed Battery"})
    hass.states.async_set("sensor.bare_battery", "70", {"device_class": "battery"})

    names = {b.entity_id: b.device_name for b in read_batteries(hass)}

    assert names == {"sensor.shed_battery": "Shed Battery", "sensor.bare_battery": "sensor.bare_battery"}


# ─── D#85: the kitchen cleans its microwave ─────────────────────────────────

# The day it shipped (2.126.0), with the tasks of the round before.
MICROWAVE_DAY = "2026-12-05"


def _microwave() -> TaskTemplate:
    kitchen = get_template_by_id(KITCHEN)
    assert kitchen is not None
    return next(tt for tt in kitchen.tasks if tt.name == "Clean Microwave")


def test_the_kitchen_cleans_the_microwave_every_month() -> None:
    tt = _microwave()
    assert (tt.type, tt.interval_days, tt.warning_days, tt.added) == ("cleaning", 30, 7, MICROWAVE_DAY)
    assert tt.notes and "Never run the microwave empty." in tt.notes


def test_the_microwave_task_is_translated_in_every_language() -> None:
    tt = _microwave()
    for text in (tt.name, tt.notes):
        assert text is not None
        assert set(_T[text]) == LANGUAGES
        assert all(value.strip() and value != text for value in _T[text].values())


def test_a_kitchen_from_before_is_offered_the_microwave_once() -> None:
    """A kitchen from before the release is offered it, beside the three
    fridge and freezer tasks of the same release; a kitchen made on the day
    has them all and is offered nothing."""
    offered = [tt.key for tt in tu.new_tasks(_kitchen_made("2026-11-28"), NORTH)]
    assert offered.count("Clean Microwave") == 1
    assert set(offered) == {"Clean Microwave", "Quick-Clean Refrigerator", "Quick-Clean Freezer", "Replace Baking Soda in Refrigerator and Freezer"}
    assert [tt.key for tt in tu.new_tasks(_kitchen_made(MICROWAVE_DAY), NORTH)] == []


# ─── #311: the South African rand ───────────────────────────────────────────


def test_the_rand_is_offered_with_its_own_symbol() -> None:
    assert BUDGET_CURRENCIES["ZAR"] == "R"
    # Brazil's real keeps its own sign beside it.
    assert BUDGET_CURRENCIES["BRL"] == "R$"


def test_a_setting_of_rand_is_kept() -> None:
    kept, error = sanitize_settings_input({CONF_BUDGET_CURRENCY: "ZAR"})
    assert error is None and kept == {CONF_BUDGET_CURRENCY: "ZAR"}
    dropped, _ = sanitize_settings_input({CONF_BUDGET_CURRENCY: "ZAX"})
    assert CONF_BUDGET_CURRENCY not in dropped, "a code no picker offers is not stored"


async def test_the_panel_and_the_cards_are_told_the_rands_symbol(hass: HomeAssistant, hass_ws_client: Any) -> None:
    g = make_global_entry(hass, extra_data={CONF_BUDGET_CURRENCY: "ZAR"})
    obj = MockConfigEntry(version=1, minor_version=1, domain=DOMAIN, title="Bakkie", data=build_object_entry_data(), source="user", unique_id="maintenance_supporter_zar")
    obj.add_to_hass(hass)
    await setup_integration(hass, g, obj)
    client = await hass_ws_client(hass)

    await client.send_json({"id": 1, "type": "maintenance_supporter/statistics"})
    budget = (await client.receive_json())["result"]["budget"]
    assert budget["currency"] == "ZAR" and budget["currency_symbol"] == "R"

    await client.send_json({"id": 2, "type": "maintenance_supporter/budget_status"})
    assert (await client.receive_json())["result"]["currency_symbol"] == "R"


# ─── Home Assistant 2026.12: DeviceInfo is a dataclass ──────────────────────
# Setting a key on it after it was built is deprecated there (a warning at
# every start that asks people to report it here) and stops working in 2027.12.

_PACKAGE = Path(__file__).resolve().parent.parent / "custom_components" / "maintenance_supporter"


async def _washer(hass: HomeAssistant) -> MockConfigEntry:
    """An object with a maker, a model, a serial number and an area."""
    area = ar.async_get(hass).async_create("Utility Room")
    g = make_global_entry(hass)
    data = build_object_entry_data(
        build_object_data(name="Washer", manufacturer="Acme", model="W2", serial_number="SN-1", area_id=area.id),
        {TASK_ID_1: build_task_data()},
    )
    obj = MockConfigEntry(version=1, minor_version=1, domain=DOMAIN, title="Washer", data=data, source="user", unique_id="maintenance_supporter_washer")
    obj.add_to_hass(hass)
    await setup_integration(hass, g, obj)
    return obj


async def test_the_objects_device_carries_maker_model_and_serial_number(hass: HomeAssistant) -> None:
    obj = await _washer(hass)
    # by way of the task's sensor: looking a device up by its identifiers is
    # itself deprecated since Home Assistant 2026.8
    entity = er.async_get(hass).async_get(obj.runtime_data.coordinator.task_sensor_entity_id(TASK_ID_1))
    assert entity is not None and entity.device_id
    device = dr.async_get(hass).async_get(entity.device_id)
    assert device is not None
    assert (DOMAIN, "maintenance_supporter_washer") in device.identifiers
    assert (device.name, device.manufacturer, device.model, device.serial_number) == ("Washer", "Acme", "W2", "SN-1")


async def test_the_device_description_is_built_in_one_call(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    obj = await _washer(hass)
    sensor = hass.data["entity_components"]["sensor"].get_entity(obj.runtime_data.coordinator.task_sensor_entity_id(TASK_ID_1))

    @dataclass
    class DataclassInfo:
        """DeviceInfo as Home Assistant 2026.12 has it, with the later write
        refused instead of only warned about."""

        identifiers: set[tuple[str, str]] | None = None
        name: str | None = None
        manufacturer: str | None = None
        model: str | None = None
        serial_number: str | None = None
        suggested_area: str | None = None

        def __setitem__(self, key: str, value: object) -> None:
            raise AssertionError(f"DeviceInfo[{key!r}] was set after it was built")

    monkeypatch.setattr("custom_components.maintenance_supporter.entity.entity_base.DeviceInfo", DataclassInfo)
    info = sensor.device_info
    assert isinstance(info, DataclassInfo)
    assert info.identifiers == {(DOMAIN, "maintenance_supporter_washer")}
    assert (info.name, info.manufacturer, info.model, info.serial_number) == ("Washer", "Acme", "W2", "SN-1")
    # the area by its NAME (an id made Home Assistant create a second area)
    assert info.suggested_area == "Utility Room"


async def test_an_object_without_details_names_none(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> None:
    """A key that says nothing is left out: None would take a value away
    that the device registry holds."""
    g = make_global_entry(hass)
    obj = MockConfigEntry(
        version=1, minor_version=1, domain=DOMAIN, title="Shed",
        data=build_object_entry_data(build_object_data(name="Shed"), {TASK_ID_1: build_task_data()}),
        source="user", unique_id="maintenance_supporter_shed",
    )
    obj.add_to_hass(hass)
    await setup_integration(hass, g, obj)
    sensor = hass.data["entity_components"]["sensor"].get_entity(obj.runtime_data.coordinator.task_sensor_entity_id(TASK_ID_1))
    seen: dict[str, Any] = {}

    def record(**kwargs: Any) -> dict[str, Any]:
        seen.update(kwargs)
        return kwargs

    monkeypatch.setattr("custom_components.maintenance_supporter.entity.entity_base.DeviceInfo", record)
    assert sensor.device_info is not None
    assert set(seen) == {"identifiers", "name"}


def test_no_module_sets_a_key_on_a_device_description() -> None:
    offenders = [
        f"{path.relative_to(_PACKAGE)}:{no}"
        for path in sorted(_PACKAGE.rglob("*.py"))
        for no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1)
        if re.search(r"\bdevice_info\[[^\]]+\]\s*=(?!=)", line)
    ]
    assert offenders == [], f"DeviceInfo is a dataclass on Home Assistant 2026.12: pass the key to DeviceInfo(...) instead: {offenders}"
