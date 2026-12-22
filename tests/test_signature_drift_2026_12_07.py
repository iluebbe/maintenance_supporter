"""Signature drift of 2026-12-07 (#317): what the re-dive changed in the catalog.

* Daikin Onecta 6.0 gave its climates descriptions of their own. The room
  climate's translation_key was 'roomtemperature' (shared with the room
  temperature sensor's metadata) and is 'room_temperature' now, so the
  filter-cleaning duty was no longer proposed for an air conditioner set up
  on 6.x. Both spellings are signed. A gateway with several climate zones
  puts each climate on a child device without a model; the adapter gate
  leaves those out, as it leaves out the heat pumps.
* The HACS Electrolux integration left the domain 'electrolux' with 4.0.0 and
  is 'electrolux_custom' now, with the same capabilities and keys. It has an
  entry of its own; the old one stays for older versions.
"""

from __future__ import annotations

import json
from dataclasses import replace
from pathlib import Path
from typing import NamedTuple

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import DOMAIN, GLOBAL_UNIQUE_ID
from custom_components.maintenance_supporter.helpers.integration_signatures import (
    SIGNATURES,
    build_setup_trigger,
    discover_integration_setups,
)
from custom_components.maintenance_supporter.helpers.signatures import kitchen

from .conftest import build_global_entry_data, setup_integration

PROBES = Path(__file__).parent.parent / "scripts" / "signature_probes.json"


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


class Ent(NamedTuple):
    """One seeded entity: platform, FULL object id, translation_key, state, unit."""

    platform: str
    object_id: str
    tkey: str
    state: str
    unit: str | None = None


async def _seed(
    hass: HomeAssistant,
    domain: str,
    uid: str,
    device_name: str,
    entities: list[Ent],
    *,
    model: str | None = None,
    via_device_id: str | None = None,
) -> str:
    source = next((e for e in hass.config_entries.async_entries(domain)), None)
    if source is None:
        source = MockConfigEntry(domain=domain, title=domain)
        source.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=source.entry_id,
        identifiers={(domain, uid)},
        name=device_name,
        model=model,
    )
    if via_device_id:
        # Creating a device takes the parent's id only on newer cores.
        dr.async_get(hass).async_update_device(device.id, via_device_id=via_device_id)
    ent_reg = er.async_get(hass)
    for ent in entities:
        entry = ent_reg.async_get_or_create(
            ent.platform,
            domain,
            f"{uid}_{ent.object_id}",
            config_entry=source,
            device_id=device.id,
            translation_key=ent.tkey,
            suggested_object_id=ent.object_id,
        )
        assert entry.entity_id == f"{ent.platform}.{ent.object_id}"
        attrs = {"unit_of_measurement": ent.unit} if ent.unit is not None else {}
        hass.states.async_set(entry.entity_id, ent.state, attrs)
    return device.id


def _trigger(hass: HomeAssistant, domain: str, task: dict) -> dict:
    sig = next(s for s in SIGNATURES[domain].tasks if s.task_name == task["catalog_task_name"] and s.direction == task["direction"])
    return build_setup_trigger(sig, hass, task["entity_ids"])


# ── Daikin Onecta 6 ──────────────────────────────────────────────────────


async def test_daikin_onecta_6_room_climate_is_recognised(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """6.x: the room climate carries 'room_temperature'. An air conditioner
    gets the runtime duty under the new key and under the old one; a heat
    pump with the same climate still gets nothing."""
    await setup_integration(hass, global_entry)
    new = await _seed(hass, "daikin_onecta", "ac6", "Living", [Ent("climate", "living_room_temperature", "room_temperature", "cool")], model="BRP069C4x")
    old = await _seed(hass, "daikin_onecta", "ac5", "Attic", [Ent("climate", "attic_room_temperature", "roomtemperature", "dry")], model="BRP069B4x")
    altherma = await _seed(
        hass,
        "daikin_onecta",
        "hp6",
        "Altherma",
        [
            Ent("climate", "altherma_room_temperature", "room_temperature", "heat"),
            Ent("climate", "altherma_leaving_water_offset", "leaving_water_offset", "heat"),
        ],
        model="BRP069A78",
    )

    setups = {s["device_id"]: s for s in discover_integration_setups(hass)}

    for device_id, entity_id in ((new, "climate.living_room_temperature"), (old, "climate.attic_room_temperature")):
        (task,) = setups[device_id]["tasks"]
        assert task["task_name"] == "Filter Cleaning" and task["direction"] == "runtime_hours"
        assert task["entity_ids"] == [entity_id]
        trigger = _trigger(hass, "daikin_onecta", task)
        assert task["threshold"] == 100.0
        assert trigger["type"] == "runtime"
        assert "heat_cool" in trigger["trigger_on_states"] and "off" not in trigger["trigger_on_states"]
    assert altherma not in setups


async def test_daikin_onecta_6_zone_on_a_child_device_is_left_out(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """A gateway with several climate zones: each zone's climate sits on a
    child device that has no model. Nothing says it is an air conditioner,
    so nothing is proposed (those gateways are the heat pumps)."""
    await setup_integration(hass, global_entry)
    gateway = await _seed(hass, "daikin_onecta", "gw", "Gateway", [], model="BRP069A78")
    zone = await _seed(
        hass,
        "daikin_onecta",
        "gw_zone1",
        "Ground floor",
        [Ent("climate", "ground_floor_room_temperature", "room_temperature", "heat")],
        via_device_id=gateway,
    )
    assert dr.async_get(hass).async_get(zone).via_device_id == gateway
    assert zone not in {s["device_id"] for s in discover_integration_setups(hass)}


def test_daikin_onecta_signs_both_spellings() -> None:
    (sig,) = SIGNATURES["daikin_onecta"].tasks
    assert sig.keys == ("roomtemperature", "room_temperature")
    assert sig.entity_domain == "climate" and sig.models == ("BRP069A4", "BRP069B4", "BRP069C")


# ── Electrolux under its new domain ──────────────────────────────────────


@pytest.mark.parametrize("domain", ["electrolux", "electrolux_custom"])
async def test_electrolux_filters_under_both_domains(hass: HomeAssistant, global_entry: MockConfigEntry, domain: str) -> None:
    await setup_integration(hass, global_entry)
    purifier = await _seed(
        hass,
        domain,
        "uh500",
        "UltimateHome 500",
        [Ent("sensor", "uh500_filterlife_1", "filterlife_1", "80", "%"), Ent("sensor", "uh500_filterlife_2", "filterlife_2", "30", "%")],
    )
    fridge = await _seed(
        hass,
        domain,
        "cr1",
        "Fridge",
        [
            Ent("sensor", "fridge_waterfilterstate", "waterfilterstate", "Good"),
            Ent("button", "fridge_waterfilterstatereset", "waterfilterstatereset", "unknown"),
            Ent("sensor", "fridge_airfilterstate", "airfilterstate", "Change"),
            Ent("button", "fridge_airfilterstatereset", "airfilterstatereset", "unknown"),
        ],
    )

    setups = {s["device_id"]: s for s in discover_integration_setups(hass)}

    filters = setups[purifier]["tasks"]
    assert len(filters) == 2, filters
    assert {t["direction"] for t in filters} == {"percent_left"}
    assert sorted(t["entity_ids"][0] for t in filters) == ["sensor.uh500_filterlife_1", "sensor.uh500_filterlife_2"]

    by_name = {t["catalog_task_name"]: t for t in setups[fridge]["tasks"]}
    assert set(by_name) == {"Replace Water Filter", "Replace Filter"}
    assert by_name["Replace Water Filter"]["entity_ids"] == ["sensor.fridge_waterfilterstate"]
    assert by_name["Replace Filter"]["entity_ids"] == ["sensor.fridge_airfilterstate"]
    for task in by_name.values():
        assert task["direction"] == "event_present"
        trigger = _trigger(hass, domain, task)
        assert trigger["type"] == "state_change" and trigger["trigger_to_state"] == "Change"


def test_the_two_electrolux_domains_share_their_signatures() -> None:
    """One definition, so the two entries cannot drift apart. The old domain
    is Home Assistant's own Electrolux integration as well (round 19): its
    entry has that one's key on top of the fridge filters, nothing else."""
    expected = (kitchen.ELECTROLUX_FILTER_LIFE, kitchen.ELECTROLUX_WATER_FILTER_STATE, kitchen.ELECTROLUX_AIR_FILTER_STATE)
    tasks = SIGNATURES["electrolux_custom"].tasks
    assert len(tasks) == 3 and all(a is b for a, b in zip(tasks, expected, strict=True))
    life, water, air = expected
    assert SIGNATURES["electrolux"].tasks == (
        life,
        replace(water, keys=(*water.keys, "filter_state_water")),
        replace(air, keys=(*air.keys, "filter_state_air")),
    )
    assert "electrolux_custom" in SIGNATURES["electrolux"].source, "the old entry says where the integration went"


# ── the probes ───────────────────────────────────────────────────────────


@pytest.mark.skipif(not PROBES.is_file(), reason="scripts/ is not part of this copy")
def test_the_probes_follow_the_move() -> None:
    probes = json.loads(PROBES.read_text(encoding="utf-8"))
    old, new = probes["electrolux"], probes["electrolux_custom"]
    core = [url for url in old["urls"] if "/home-assistant/core/dev/homeassistant/components/electrolux/" in url]
    hacs = [url for url in old["urls"] if url not in core]
    assert core and hacs, "the domain belongs to a core integration too (round 19)"
    assert all("/v3.9.1/custom_components/electrolux/" in url for url in hacs), "the old domain is read at its last tag"
    assert all("/main/custom_components/electrolux_custom/" in url for url in new["urls"])
    assert '"domain": "electrolux"' in old["strings"] and '"domain": "electrolux_custom"' in new["strings"]
    daikin = probes["daikin_onecta"]
    assert 'translation_key="room_temperature"' in daikin["strings"] and 'translation_key="roomtemperature"' in daikin["strings"]
    assert not any(url.endswith("/master/custom_components/daikin_onecta/entity_descriptions.py") for url in daikin["urls"])
