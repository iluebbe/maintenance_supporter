"""Signature drift of 2026-11-30 (#300): what the re-dive changed in the catalog.

Three of the four reported integrations only moved or reshaped their source:

* MCZ Maestro split its stove definitions into ``entity_descriptions.py``.
* Philips Home iD's filter resets write back the lifetime the purifier
  reports instead of a fixed number of hours.
* ZHA's IKEA STARKVIND entities come from zha-quirks now, with the same
  unique ids and the same translation key.

Their catalog keys still match, and only the probes and the audit trail moved.
One changed what the catalog has to match:

* Epson WorkForce gave every sensor a translation_key and translated its
  names (German so far). A new install on a translated system was no longer
  recognised by the English id suffix ("…_ink_level_black").
"""

from __future__ import annotations

import json
from pathlib import Path

from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.helpers.integration_signatures import (
    SIGNATURES,
    discover_integration_setups,
)

from .conftest import setup_integration
from .test_signature_drift_2026_11_23 import Ent, _by, _seed, _trigger, global_entry  # global_entry: the fixture

INK = ("Replace Ink or Toner", "percent_left")
PROBES = json.loads((Path(__file__).parent.parent / "scripts" / "signature_probes.json").read_text(encoding="utf-8"))

# ── Epson WorkForce ──────────────────────────────────────────────────────────


async def test_epson_is_recognised_by_its_translation_keys(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """A new install on a German system: the entity ids come from the German
    names, so only the translation_key says which sensor is an ink tank."""
    await setup_integration(hass, global_entry)
    printer = await _seed(
        hass,
        "epson_workforce",
        "et1",
        "Epson ET-2850",
        [
            Ent("epson_et_2850_tintenstand_schwarz", "ink_bk", "%", "62"),
            Ent("epson_et_2850_tintenstand_cyan", "ink_c", "%", "40"),
            Ent("epson_et_2850_tintenstand_hell_magenta", "ink_lm", "%", "35"),
            # Not signed: the maintenance box only reports a bar height.
            Ent("epson_et_2850_reinigungsstand", "clean", "%", "80"),
            Ent("epson_et_2850_gesamtseiten", "total_pages", None, "1200"),
        ],
    )

    setups = {s["device_id"]: s for s in discover_integration_setups(hass)}

    # one task per tank, each named after its sensor: the catalog name says what they are
    ink = [t for t in setups[printer]["tasks"] if (t["catalog_task_name"], t["direction"]) == INK]
    assert sorted(eid for t in ink for eid in t["entity_ids"]) == [
        "sensor.epson_et_2850_tintenstand_cyan",
        "sensor.epson_et_2850_tintenstand_hell_magenta",
        "sensor.epson_et_2850_tintenstand_schwarz",
    ]
    assert len(setups[printer]["tasks"]) == len(ink), "nothing but the tanks"
    trigger = _trigger(hass, "epson_workforce", ink[0])
    assert trigger["type"] == "threshold" and trigger["trigger_below"] == 10.0  # household default


async def test_epson_updated_install_matches_each_tank_once(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """After the update the registry keeps the English ids and the entities
    gain the translation_key: both catalog spellings point at the same
    sensor, which must be watched once."""
    await setup_integration(hass, global_entry)
    printer = await _seed(
        hass,
        "epson_workforce",
        "et2",
        "Epson WF-3820",
        [
            Ent("epson_wf_3820_ink_level_black", "ink_bk", "%", "62"),
            Ent("epson_wf_3820_ink_level_yellow", "ink_y", "%", "40"),
        ],
    )

    setups = {s["device_id"]: s for s in discover_integration_setups(hass)}

    watched = [eid for t in setups[printer]["tasks"] for eid in t["entity_ids"]]
    assert sorted(watched) == ["sensor.epson_wf_3820_ink_level_black", "sensor.epson_wf_3820_ink_level_yellow"]


async def test_epson_of_an_older_version_is_still_recognised(hass: HomeAssistant, global_entry: MockConfigEntry) -> None:
    """Before 2026-11-24 there was no translation_key: the id suffix from the
    English name is the only handle, and it stays a key."""
    await setup_integration(hass, global_entry)
    printer = await _seed(
        hass, "epson_workforce", "et3", "Epson XP-970", [Ent("epson_xp_970_ink_level_photoblack", None, "%", "50")]
    )

    setups = {s["device_id"]: s for s in discover_integration_setups(hass)}

    assert [t["entity_ids"] for t in setups[printer]["tasks"]] == [["sensor.epson_xp_970_ink_level_photoblack"]]


def test_epson_carries_both_spellings_of_every_tank() -> None:
    keys = {key for sig in SIGNATURES["epson_workforce"].tasks for key in sig.keys}
    by_key = {"bk": "black", "pb": "photoblack", "gy": "gray", "c": "cyan", "m": "magenta", "y": "yellow", "lc": "light_cyan", "lm": "light_magenta"}
    assert keys == {f"ink_{short}" for short in by_key} | {f"ink_level_{name}" for name in by_key.values()}


# ── the probes follow the sources ────────────────────────────────────────────


def test_the_probes_name_the_new_upstream_strings() -> None:
    epson = PROBES["epson_workforce"]
    assert 'translation_key="ink_bk"' in epson["strings"] and '"Ink level Black"' in epson["strings"]
    assert any(u.endswith("/strings.json") for u in epson["urls"]), "the name an English entity id comes from"

    mcz = PROBES["maestro_mcz"]
    assert any(u.endswith("/entity_descriptions.py") for u in mcz["urls"])
    assert not any("model_definitions" in u for u in mcz["urls"]), "that file is gone"
    assert 'translation_key="next_maintenance"' in mcz["strings"]

    philips = PROBES["philips_homeid"]["strings"]
    assert 'c.async_reset_filter("D0540E", "D05408"' in philips, "the reset writes the purifier's own lifetime"
    assert not any(s.endswith(", 720)") for s in philips)

    zha = PROBES["zha"]
    assert any("zha-device-handlers" in u and u.endswith("/ikea/starkvind.py") for u in zha["urls"])
    assert 'translation_key="filter_run_time"' in zha["strings"]
    assert not any("IkeaFilterRunTime" in s for s in zha["strings"]), "the library class is gone"


def test_redived_entries_bear_the_date_of_the_dive() -> None:
    for domain in ("epson_workforce", "maestro_mcz", "philips_homeid", "zha"):
        catalog = SIGNATURES[domain]
        assert "2026-12-02" in catalog.verified, domain
        assert catalog.source and catalog.tasks, domain


def test_the_moved_sources_left_their_keys_alone() -> None:
    """MCZ, Philips and ZHA changed where the entity comes from, not what it
    is: the same translation keys, the same thresholds."""
    mcz = SIGNATURES["maestro_mcz"].tasks[0]
    assert (mcz.keys, mcz.task_name, mcz.direction) == (("next_maintenance",), "Stove Service", "duration_left")

    philips = {sig.keys[0]: sig for sig in SIGNATURES["philips_homeid"].tasks}
    assert philips["muji_filter0_remaining"].resets == (("muji_filter0_remaining", "muji_reset_filter_clean"),)
    assert philips["muji_filter1_remaining"].resets == (("muji_filter1_remaining", "muji_reset_filter_replace"),)
    assert (philips["muji_filter0_remaining"].below_hours, philips["muji_filter1_remaining"].below_hours) == (72, 168)

    starkvind = next(sig for sig in SIGNATURES["zha"].tasks if sig.keys == ("filter_run_time",))
    assert (starkvind.task_name, starkvind.direction, starkvind.above_hours) == ("Replace Filter", "usage_above", 4320)
