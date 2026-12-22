"""Catalog round 19 (sweep 2026-12-21, drift issue #328).

Drift: Moonraker's filament counter under its translation key, Dreame's new
washboard counter. New signals in entries the catalog had: Miele hoods, a
VeSync humidifier's second filter, ViCare's softener salt, Hot Spring's water
sensor, Roomba+ Prime parts, the resets of Xiaomi Vacuum and Dreo, Candy
dishwashers, a Philips pet feeder, Neakasa's robot vacuum, a Bosch ventilation
filter. New: VW Group EU Data Act (cupra_eu_data_act), Jaguar Land Rover,
Bosch/Buderus Home Comfort, ETA, Vaillant eBUS, Miele@LAN, Anycubic
(anycubic_ha_integration), Venta. Core and HACS under one domain: Electrolux
and Bambu Lab.

Every gate and every unit trap found in the sources has a case here. Entities
are seeded the way the integrations register them.
"""

from __future__ import annotations

from dataclasses import fields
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
from custom_components.maintenance_supporter.helpers.state_match import state_set

from .conftest import build_global_entry_data, setup_integration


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
    """One seeded entity: FULL object id, translation_key, unit, state,
    platform domain, original (registry) name."""

    object_id: str
    tkey: str | None = None
    unit: str | None = None
    state: str = "40"
    platform: str = "sensor"
    original_name: str | None = None


def btn(object_id: str, tkey: str | None, original_name: str | None = None) -> Ent:
    return Ent(object_id, tkey, platform="button", state="unknown", original_name=original_name)


async def _seed(hass: HomeAssistant, domain: str, uid: str, entities: list[Ent], *, model: str | None = None) -> str:
    source = MockConfigEntry(domain=domain, title=domain)
    source.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=source.entry_id, identifiers={(domain, uid)}, name=uid, model=model
    )
    ent_reg = er.async_get(hass)
    for ent in entities:
        entry = ent_reg.async_get_or_create(
            ent.platform,
            domain,
            f"{uid}_{ent.object_id}",
            config_entry=source,
            device_id=device.id,
            translation_key=ent.tkey,
            original_name=ent.original_name,
            suggested_object_id=ent.object_id,
        )
        assert entry.entity_id == f"{ent.platform}.{ent.object_id}"
        attrs = {"unit_of_measurement": ent.unit} if ent.unit is not None else {}
        hass.states.async_set(entry.entity_id, ent.state, attrs)
    return device.id


async def _tasks(hass: HomeAssistant, device_id: str) -> dict[str, dict]:
    setups = {s["device_id"]: s for s in discover_integration_setups(hass)}
    if device_id not in setups:
        return {}
    tasks = setups[device_id]["tasks"]
    by_name = {t["task_name"]: t for t in tasks}
    assert len(by_name) == len(tasks), "one name suggested twice for a device"
    return by_name


def _reset(task: dict) -> str | None:
    return task["reset"]["entity_id"] if task["reset"] else None


def _trigger(hass: HomeAssistant, domain: str, task: dict) -> dict:
    """The trigger adopting builds: picked by task name and direction, the
    LAST such signature (websocket/integration_setups.py)."""
    sig = {(s.task_name, s.direction): s for s in SIGNATURES[domain].tasks}[(task["catalog_task_name"], task["direction"])]
    return build_setup_trigger(sig, hass, task["entity_ids"])


# ── The catalog itself ───────────────────────────────────────────────────────


def test_one_name_and_direction_means_one_trigger() -> None:
    """Adopting looks a duty up by (task name, direction). Two signatures of
    one integration may share both only when they build the same trigger
    (Roomba+ Classic and Prime parts): otherwise the wrong one would be
    adopted for half of the devices."""
    matching_only = {"keys", "resets", "require_unit", "require_sibling_keys", "models", "models_exclude", "exclude_appliance_types"}
    problems = []
    for domain, catalog in SIGNATURES.items():
        seen: dict[tuple[str, str], tuple] = {}
        for sig in catalog.tasks:
            shape = tuple((f.name, getattr(sig, f.name)) for f in fields(sig) if f.name not in matching_only)
            if seen.setdefault((sig.task_name, sig.direction), shape) != shape:
                problems.append(f"{domain}: {sig.task_name} / {sig.direction}")
    assert not problems, problems


# ── Drift (#328) ─────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    "ent",
    [
        Ent("voron_filament_gesamt", "total_filament_used", "m", "5120"),  # 1.16.0 on a translated system
        Ent("voron_totals_filament_used", None, "m", "5120"),  # up to 1.15
    ],
)
async def test_moonraker_filament_by_key_and_by_name(hass: HomeAssistant, global_entry: MockConfigEntry, ent: Ent) -> None:
    await setup_integration(hass, global_entry)
    dev = await _seed(hass, "moonraker", "voron", [ent, Ent("voron_filament_used", "filament_used", "m", "3")])
    tasks = await _tasks(hass, dev)
    assert set(tasks) == {"Replace Nozzle"}
    assert tasks["Replace Nozzle"]["entity_ids"] == [f"sensor.{ent.object_id}"]
    assert _trigger(hass, "moonraker", tasks["Replace Nozzle"])["trigger_target_value"] == 1000


async def test_dreame_washboard_with_its_reset(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        "dreame_vacuum",
        "x50",
        [
            Ent("x50_washboard_cleaning", "washboard_cleaning_left", "%"),
            Ent("x50_washboard_cleaning_time_left", "washboard_cleaning_time_left", "d"),
            btn("x50_reset_washboard", "reset_washboard_cleaning"),
        ],
    )
    tasks = await _tasks(hass, dev)
    assert set(tasks) == {"Clean Mop Tray"}
    assert tasks["Clean Mop Tray"]["entity_ids"] == ["sensor.x50_washboard_cleaning"]
    assert _reset(tasks["Clean Mop Tray"]) == "button.x50_reset_washboard"


# ── New signals in entries the catalog had ───────────────────────────────────


@pytest.mark.parametrize(
    ("domain", "grease", "charcoal"),
    [
        ("miele", "grease_filter_saturation", "charcoal_filter_saturation"),
        ("miele_lan", "grease_filter", "charcoal_filter"),
    ],
)
async def test_miele_hood_filters_count_up(
    hass: HomeAssistant, global_entry: MockConfigEntry, domain: str, grease: str, charcoal: str
) -> None:
    """% USED: the task comes above 90 and ends when the hood is reset, not
    'below the household floor' (that would fire on a fresh filter)."""
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        domain,
        "hood",
        [Ent("hood_fett", grease, "%", "2"), Ent("hood_kohle", charcoal, "%", "95.6"), Ent("hood_stufe", "grease_filter_grade", None, "3")],
    )
    tasks = await _tasks(hass, dev)
    assert set(tasks) == {"Clean Grease Filter", "Replace Activated Carbon"}
    for name, entity_id in (("Clean Grease Filter", "sensor.hood_fett"), ("Replace Activated Carbon", "sensor.hood_kohle")):
        trigger = _trigger(hass, domain, tasks[name])
        assert trigger["entity_ids"] == [entity_id]
        assert trigger["trigger_above"] == 90 and "trigger_below" not in trigger
        assert trigger["auto_complete_on_recovery"] is True


async def test_vesync_two_filters_of_one_humidifier_are_two_tasks(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    sprout = await _seed(
        hass,
        "vesync",
        "sprout",
        [
            Ent("sprout_filter_lifetime", "filter_life", "%", original_name="Filter lifetime"),
            Ent("sprout_hepa_filter_lifetime", "hepa_filter_life", "%", original_name="HEPA filter lifetime"),
        ],
    )
    tasks = await _tasks(hass, sprout)
    assert set(tasks) == {"Replace Filter — Filter lifetime", "Replace Filter — HEPA filter lifetime"}
    assert tasks["Replace Filter — HEPA filter lifetime"]["entity_ids"] == ["sensor.sprout_hepa_filter_lifetime"]
    assert all(_reset(t) is None for t in tasks.values()), "only purifiers have the button"

    purifier = await _seed(
        hass,
        "vesync",
        "core300s",
        [Ent("core300s_filter_lifetime", "filter_life", "%"), btn("core300s_reset_filter", "reset_filter")],
    )
    tasks = await _tasks(hass, purifier)
    assert set(tasks) == {"Replace Filter"}, "a device with one filter keeps the plain name"
    assert _reset(tasks["Replace Filter"]) == "button.core300s_reset_filter"


async def test_vicare_salt_and_hot_spring_sensor(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    aqua = await _seed(hass, "vicare", "vitoset", [Ent("vitoset_salt_supply", "salt_supply", "d", "15")])
    tasks = await _tasks(hass, aqua)
    assert set(tasks) == {"Refill Softener Salt"}
    assert _trigger(hass, "vicare", tasks["Refill Softener Salt"])["trigger_below"] == 7

    spa = await _seed(
        hass,
        "hotspring",
        "spa",
        [Ent("spa_sensor_life", "freshwater_iq_sensor_life", "%"), Ent("spa_orp", "freshwater_iq_orp", "mV", "650")],
    )
    tasks = await _tasks(hass, spa)
    assert set(tasks) == {"Replace Water Quality Sensor"}
    assert tasks["Replace Water Quality Sensor"]["direction"] == "percent_left"


async def test_roomba_prime_parts_in_the_unit_the_cloud_names(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        "roomba_plus",
        "combo10",
        [
            Ent("combo10_prime_part_72", "prime_part_filter", "h", "85"),
            Ent("combo10_prime_part_71", "prime_part_multi_surface_brush", "h", "300"),
            Ent("combo10_prime_part_67", "prime_part_edge_brush", "h", "92"),
            Ent("combo10_prime_part_147", "prime_part_dirt_bag", "evacuations", "60"),
            Ent("combo10_prime_part_148", "prime_part_mop_pads", "routines", "14"),
            # 0 means "just done" on a maintenance part, and nobody knows
            # which part the pad-wash counters belong to.
            Ent("combo10_prime_part_213", "prime_part_cliff_sensors", "routines", "0"),
            Ent("combo10_prime_part_202", "prime_part_pad_wash_cleaning", "pad washes", "0"),
            Ent("combo10_prime_part_212", "prime_part_pad_wash_replacement", "pad washes", "210"),
            btn("combo10_filter_done", "part_done_filter"),
            btn("combo10_main_brush_done", "part_done_multi_surface_brush"),
            btn("combo10_edge_brush_done", "part_done_edge_brush"),
            btn("combo10_bag_done", "part_done_dirt_bag"),
            btn("combo10_pads_done", "part_done_mop_pads"),
        ],
    )
    tasks = await _tasks(hass, dev)
    below = {name: _trigger(hass, "roomba_plus", t)["trigger_below"] for name, t in tasks.items()}
    assert below == {"Replace Filter": 6, "Replace Main Brush": 20, "Replace Side Brush": 15, "Replace Dust Bag": 6, "Replace Mop Pads": 3}
    assert {name: _reset(t) for name, t in tasks.items()} == {
        "Replace Filter": "button.combo10_filter_done",
        "Replace Main Brush": "button.combo10_main_brush_done",
        "Replace Side Brush": "button.combo10_edge_brush_done",
        "Replace Dust Bag": "button.combo10_bag_done",
        "Replace Mop Pads": "button.combo10_pads_done",
    }


async def test_roomba_part_counted_in_something_else_is_left_alone(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """The server names the unit per part: a filter counted in missions, or
    in nothing the integration knows, must not get the hour floor."""
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        "roomba_plus",
        "other",
        [
            Ent("other_prime_part_filter", "prime_part_filter", "missions", "85"),
            Ent("other_prime_part_side_brush", "prime_part_edge_brush", None, "92"),
            Ent("other_prime_part_bag", "prime_part_dirt_bag", "h", "60"),
        ],
    )
    assert await _tasks(hass, dev) == {}
    # A Classic robot's countdown may be shown in days: still proposed.
    classic = await _seed(hass, "roomba_plus", "980", [Ent("980_filter_remaining", "filter_remaining_hours", "d", "2")])
    tasks = await _tasks(hass, classic)
    assert _trigger(hass, "roomba_plus", tasks["Replace Filter"])["trigger_below"] == 0.25


async def test_xiaomi_vacuum_and_dreo_resets(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    parts = ("filter", "main_brush", "side_brush", "mop")
    robot = await _seed(
        hass,
        "xiaomi_vacuum",
        "x20",
        [Ent(f"x20_{p}_life", f"{p}_life", "%") for p in parts] + [btn(f"x20_reset_{p}", f"reset_{p}") for p in parts],
    )
    tasks = await _tasks(hass, robot)
    assert {name: _reset(t) for name, t in tasks.items()} == {
        "Replace Filter": "button.x20_reset_filter",
        "Replace Main Brush": "button.x20_reset_main_brush",
        "Replace Side Brush": "button.x20_reset_side_brush",
        "Replace Mop Pads": "button.x20_reset_mop",
    }
    # Dreo's button has no translation key; a renamed one is known by its name.
    dreo = await _seed(
        hass,
        "dreo",
        "hap007",
        [Ent("hap007_filter_life", "filter_life", "%"), btn("filter_zuruecksetzen", None, "Reset Filter"), btn("hap007_pan_left", None, "Pan Left")],
    )
    tasks = await _tasks(hass, dreo)
    assert _reset(tasks["Replace Filter"]) == "button.filter_zuruecksetzen"


async def test_candy_dishwasher_counts_cycles_down(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        "candy",
        "dish",
        [
            Ent("dish_limescale_maintenance_remaining_cycles", "dishwasher_maint_limescale", None, "80"),
            Ent("dish_filter_maintenance_remaining_cycles", "dishwasher_maint_filter", None, "12"),
            Ent("dish_check_up_maintenance_remaining_cycles", "dishwasher_maint_full_checkup", None, "0"),
            btn("dish_limescale_reset", "dishwasher_maint_limescale_reset"),
            btn("dish_filter_reset", "dishwasher_maint_filter_reset"),
        ],
    )
    tasks = await _tasks(hass, dev)
    assert {name: _reset(t) for name, t in tasks.items()} == {
        "Descaling": "button.dish_limescale_reset",
        "Filter Cleaning": "button.dish_filter_reset",
    }
    assert {_trigger(hass, "candy", t)["trigger_below"] for t in tasks.values()} == {1}


async def test_philips_feeder_neakasa_robot_bosch_ventilation(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    feeder = await _seed(
        hass, "philips_homeid", "feeder", [Ent("feeder_desiccant_replacement_due", "feeder_desiccant_replacement", None, "2027-02-01")]
    )
    tasks = await _tasks(hass, feeder)
    trigger = _trigger(hass, "philips_homeid", tasks["Replace Desiccant"])
    assert (trigger["type"], trigger["trigger_days_before"]) == ("due_date", 2)

    robot = await _seed(
        hass,
        "neakasa",
        "q11",
        [Ent(f"q11_{p}_life_percentage", f"{p}_life_percent", "%") for p in ("filter", "main_brush", "side_brush")]
        + [Ent("q11_filter_time", "filter_time", "min", "4100")],
    )
    tasks = await _tasks(hass, robot)
    assert set(tasks) == {"Replace Filter", "Replace Main Brush", "Replace Side Brush"}
    assert {t["direction"] for t in tasks.values()} == {"percent_left"}

    # The gateway counts minutes, HA shows days; either way it is one week.
    k40 = await _seed(
        hass,
        "bosch_homecom",
        "k40",
        [Ent("zone1_filter_remaining_time", "ventilation_filter_remaining_time", "d", "14.7"), Ent("k40_system_pressure", "system_pressure", "bar", "1.6")],
    )
    tasks = await _tasks(hass, k40)
    assert set(tasks) == {"Replace Ventilation Filter", "Refill Heating Water"}
    assert _trigger(hass, "bosch_homecom", tasks["Replace Ventilation Filter"])["trigger_below"] == 7
    hass.states.async_set("sensor.zone1_filter_remaining_time", "21228", {"unit_of_measurement": "min"})
    assert _trigger(hass, "bosch_homecom", tasks["Replace Ventilation Filter"])["trigger_below"] == 10080


# ── New integrations ─────────────────────────────────────────────────────────


async def test_vag_data_act_uses_the_cars_dates(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """One service duty whichever format the car sends, no second one on the
    mileage, and nothing on the kilometre counters: they are signed the other
    way round (-12000 = 12,000 km to go), a floor would fire at once."""
    await setup_integration(hass, global_entry)
    meb = await _seed(
        hass,
        "cupra_eu_data_act",
        "born",
        [
            Ent("born_service_due", "service_due_date", None, "2027-05-01T00:00:00+02:00"),
            Ent("born_mileage", "mileage_value", "km", "23100"),
            Ent("born_last_connected", "mileage_value_timestamp", None, "2026-12-20T10:00:00+00:00"),
        ],
    )
    tasks = await _tasks(hass, meb)
    assert set(tasks) == {"Annual Service", "Tire Rotation"}
    assert tasks["Annual Service"]["direction"] == "due_date"
    assert _trigger(hass, "cupra_eu_data_act", tasks["Annual Service"])["trigger_days_before"] == 14
    assert tasks["Tire Rotation"]["entity_ids"] == ["sensor.born_mileage"]

    ice = await _seed(
        hass,
        "cupra_eu_data_act",
        "leon",
        [
            Ent("leon_inspection_due", "inspection_due_date", None, "2027-03-01T00:00:00+01:00"),
            Ent("leon_oil_change_due", "oil_change_due_date", None, "2027-02-01T00:00:00+01:00"),
            Ent("leon_inspection_distance", "maintenance_interval_distance_until_inspection", "km", "-12000"),
            Ent("leon_oil_change_distance", "maintenance_interval_distance_until_oil_change", "km", "-9000"),
            Ent("leon_mileage", "mileage", "km", "61000"),
            Ent("leon_trip_distance_long", "long_term_data_mileage", "km", "800"),
        ],
    )
    tasks = await _tasks(hass, ice)
    assert {name: t["entity_ids"] for name, t in tasks.items()} == {
        "Annual Service": ["sensor.leon_inspection_due"],
        "Oil Service": ["sensor.leon_oil_change_due"],
        "Tire Rotation": ["sensor.leon_mileage"],
    }


async def test_jaguar_land_rover_miles_and_kilometres(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        "jlr_incontrol",
        "defender",
        [
            Ent("defender_odometer", "odometer", "mi", "21000"),
            Ent("defender_distance_to_service", "distance_to_service", "km", "8400"),
            Ent("defender_adblue_range", "adblue_range", "km", "2100"),
        ],
    )
    tasks = await _tasks(hass, dev)
    assert set(tasks) == {"Annual Service", "Tire Rotation"}
    assert _trigger(hass, "jlr_incontrol", tasks["Annual Service"])["trigger_below"] == 1000
    assert _trigger(hass, "jlr_incontrol", tasks["Tire Rotation"])["trigger_target_value"] == pytest.approx(6213.7)


@pytest.mark.parametrize(
    "ent",
    [
        Ent("we800i_salzstand", "bacon_softener_salt_level", "%"),  # HomeCom account, any language
        Ent("wasserenthaerter_1_salzfullstand", None, "%", original_name="Wasserenthärter 1 – Salzfüllstand"),
        Ent("water_softener_1_salt_level", None, "%", original_name="Water softener 1 – Salt level"),
        Ent("salz", None, "%", original_name="Waterontharder 1 – Zoutniveau"),  # renamed by the user
    ],
)
async def test_buderus_softener_both_ways(hass: HomeAssistant, global_entry: MockConfigEntry, ent: Ent) -> None:
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        "bosch_buderus_heating",
        "softener",
        [
            ent,
            Ent("salz_warnschwelle", "bacon_softener_salt_alarm_level", "%", "20", original_name="Salz-Warnschwelle"),
            Ent("weichwasser", "bacon_softener_available_water", "L", "900", original_name="Verfügbares Weichwasser"),
        ],
    )
    tasks = await _tasks(hass, dev)
    assert set(tasks) == {"Refill Softener Salt"}
    assert tasks["Refill Softener Salt"]["entity_ids"] == [f"sensor.{ent.object_id}"]
    assert tasks["Refill Softener Salt"]["direction"] == "percent_left"


def test_buderus_salt_names_are_slugs_of_the_integrations_words() -> None:
    from homeassistant.util import slugify

    # What its translation files call the sensor.
    words = [
        "Salt level",
        "Salzfüllstand",
        "Ниво на солта",
        "Hladina soli",
        "Saltniveau",
        "Στάθμη αλατιού",
        "Nivel de sal",
        "Suolataso",
        "Niveau de sel",
        "Leibhéal salainn",
        "Razina soli",
        "Livello del sale",
        "Saltnivå",
        "Zoutniveau",
        "Poziom soli",
        "Nível de sal",
        "Raven soli",
    ]
    (sig,) = SIGNATURES["bosch_buderus_heating"].tasks
    assert {slugify(w) for w in words} == set(sig.keys) - {"bacon_softener_salt_level"}


async def test_eta_ash_box_is_one_duty(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        "eta_webservices",
        "auswertung",
        [
            Ent("auswertung_aschebox_fuellstand", "analytics_ash_fill", "%", "61"),
            Ent("auswertung_aschebox_voll_in", "analytics_ash_days", "d", "23"),
            Ent("auswertung_aschebox_voll_am", "analytics_ash_date", None, "2027-01-14"),
            Ent("auswertung_pelletslager_leer_in", "analytics_silo_days", "d", "80"),
        ],
    )
    tasks = await _tasks(hass, dev)
    assert set(tasks) == {"Empty Ash Pan"}
    assert _trigger(hass, "eta_webservices", tasks["Empty Ash Pan"])["trigger_above"] == 85


async def test_vaillant_ebus_controller_and_heat_pump(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    controller = await _seed(hass, "vaillant_ebus", "ctlv2", [Ent("ctlv2_water_pressure", "water_pressure", "bar", "1.7")])
    tasks = await _tasks(hass, controller)
    assert set(tasks) == {"Refill Heating Water"}
    assert _trigger(hass, "vaillant_ebus", tasks["Refill Heating Water"])["trigger_below"] == 1

    pump = await _seed(
        hass,
        "vaillant_ebus",
        "hmu",
        [
            Ent("hmu_status_water_pressure", "status_water_pressure", "bar", "1.7"),
            Ent("hmu_compressor_runtime", "compressor_runtime", "h", "4100"),
            Ent("hmu_compressor_runtime_dhw", "compressor_runtime_dhw", "min", "52000"),
        ],
    )
    tasks = await _tasks(hass, pump)
    assert set(tasks) == {"Annual Inspection"}, "the pump's copy of the pressure ends in the same words"
    assert tasks["Annual Inspection"]["entity_ids"] == ["sensor.hmu_compressor_runtime"]
    assert _trigger(hass, "vaillant_ebus", tasks["Annual Inspection"])["trigger_target_value"] == 2000


async def test_miele_lan_dishwasher_and_coffee_machine(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    dish = await _seed(
        hass, "miele_lan", "g7655", [Ent("g7655_salt_level", "salt_level", "%", "77"), Ent("g7655_rinse_aid_level", "rinse_aid_level", "%", "89")]
    )
    assert set(await _tasks(hass, dish)) == {"Refill Salt", "Refill Rinse Aid"}

    coffee = await _seed(hass, "miele_lan", "cm7750", [Ent("cm7750_drinks_until_descaling", "drinks_until_descaling", None, "51")])
    tasks = await _tasks(hass, coffee)
    trigger = _trigger(hass, "miele_lan", tasks["Descale Appliance"])
    # 51 is how the machine says "automatic" with its cartridge in.
    assert trigger["trigger_below"] == 10


async def test_anycubic_filament_printers_only(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    resin = await _seed(hass, "anycubic_ha_integration", "photon", [Ent("photon_total_print_time", "total_print_time", "h", "310")])
    assert await _tasks(hass, resin) == {}
    kobra = await _seed(
        hass,
        "anycubic_ha_integration",
        "kobra",
        [Ent("kobra_total_print_time", "total_print_time", "h", "310"), Ent("kobra_nozzle_temperature", "curr_nozzle_temp", "°C", "210")],
    )
    tasks = await _tasks(hass, kobra)
    assert set(tasks) == {"Lubricate Rails and Rods"}
    assert _trigger(hass, "anycubic_ha_integration", tasks["Lubricate Rails and Rods"])["trigger_target_value"] == 200
    # Native seconds, for whoever picks them as the unit.
    hass.states.async_set("sensor.kobra_total_print_time", "1116000", {"unit_of_measurement": "s"})
    assert _trigger(hass, "anycubic_ha_integration", tasks["Lubricate Rails and Rods"])["trigger_target_value"] == 720000


async def test_venta_days_left(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        "venta",
        "ah902",
        [
            Ent("ah902_service_machine_in", "time_to_service", "d", "9"),
            Ent("ah902_clean_machine_in", "time_to_clean", "d", "120"),
            Ent("ah902_replace_ionization_disc_in", "disc_ion_time_to_replace", "d", "88"),
            Ent("ah902_replace_hepa_filter_in", "hepa_filter_time_to_replace", "d", "300"),
            Ent("ah902_remaining_cleaning_time", "remaining_cleaning_time", "min", "0"),
            Ent("ah902_service_time", "service_time", "min", "7200"),
        ],
    )
    tasks = await _tasks(hass, dev)
    assert {name: _trigger(hass, "venta", t)["trigger_below"] for name, t in tasks.items()} == {
        "Empty and Clean Water Tank": 1,
        "Clean Appliance": 3,
        "Replace Hygiene Disc": 7,
        "Replace Filter": 7,
    }


# ── One domain, two integrations: core and HACS ──────────────────────────────


async def test_electrolux_core_fridge_filters(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """The core integration's keys and lower-case states, one signature with
    the HACS ones: whichever is adopted, the latch fires on the state."""
    await setup_integration(hass, global_entry)
    core = await _seed(
        hass,
        "electrolux",
        "core_fridge",
        [Ent("fridge_water_filter_state", "filter_state_water", None, "good"), Ent("fridge_air_filter_state", "filter_state_air", None, "buy")],
    )
    tasks = await _tasks(hass, core)
    assert set(tasks) == {"Replace Water Filter", "Replace Filter"}
    for task in tasks.values():
        assert _reset(task) is None
        fires_on = state_set(_trigger(hass, "electrolux", task)["trigger_to_state"])
        assert fires_on is not None and "change" in fires_on
        assert not fires_on & {"good", "buy", "clean"}

    hacs = await _seed(
        hass,
        "electrolux",
        "hacs_fridge",
        [Ent("hacs_waterfilterstate", "waterfilterstate", None, "Good"), btn("hacs_waterfilterstatereset", "waterfilterstatereset")],
    )
    tasks = await _tasks(hass, hacs)
    assert _reset(tasks["Replace Water Filter"]) == "button.hacs_waterfilterstatereset"


async def test_bambu_core_printer_counts_its_printing(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    await setup_integration(hass, global_entry)
    core = await _seed(
        hass,
        "bambu_lab",
        "core_x1c",
        [Ent("x1c_print_status", "print_status", None, "idle"), Ent("x1c_job_name", "job_name", None, "Benchy")],
        model="X1C",
    )
    tasks = await _tasks(hass, core)
    assert set(tasks) == {"Lubricate Rails and Rods"}
    trigger = _trigger(hass, "bambu_lab", tasks["Lubricate Rails and Rods"])
    assert (trigger["type"], trigger["trigger_on_states"], trigger["trigger_runtime_hours"]) == ("runtime", ["printing"], 500)


@pytest.mark.parametrize("job", [Ent("p1s_task_name", "subtask_name", None, "Benchy"), Ent("p1s_job_name", "subtask_name", None, "Benchy")])
async def test_bambu_core_duty_never_on_a_hacs_install(hass: HomeAssistant, global_entry: MockConfigEntry, job: Ent) -> None:
    """HACS has a 'print_status' too. Not even an entity the user renamed to
    '…_job_name' opens the gate: every HACS entity carries its own key."""
    await setup_integration(hass, global_entry)
    dev = await _seed(
        hass,
        "bambu_lab",
        "hacs_p1s",
        [Ent("p1s_print_status", "print_status", None, "running"), job, Ent("p1s_total_usage", "total_usage_hours", "h", "420")],
        model="P1S",
    )
    # The list, not _tasks(): the two duties would share their name.
    (setup,) = [s for s in discover_integration_setups(hass) if s["device_id"] == dev]
    assert "Lubricate Rails and Rods" in {t["task_name"] for t in setup["tasks"]}
    assert {t["direction"] for t in setup["tasks"]} == {"usage_delta"}
    assert {e for t in setup["tasks"] for e in t["entity_ids"]} == {"sensor.p1s_total_usage"}
