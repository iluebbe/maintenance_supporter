"""Heal catalog-adopted triggers whose signature turned out to be wrong.

The suggested-setups catalog pre-wires triggers at adoption time; a later fix
to a signature only reaches NEW adoptions. Where a shipped signature could
never work, the triggers it already wrote are repaired once at setup.

2026-09-25: the ``gree`` and ``daikin`` "Filter Cleaning" duties counted
runtime on the climate ATTRIBUTE ``hvac_action``. Gree never sets it (the
counter never moved); Daikin sets it only while cooling or heating, so time in
fan-only, dry and auto was lost and the ``fan``/``drying`` states were
unreachable. Both now count on the climate STATE (every mode but ``off``).

Only triggers still in the exact shape the catalog wrote are touched —
``runtime`` on a climate entity of that platform, ``attribute: hvac_action``
and the old default state set — so a user's own configuration is never
rewritten. Idempotent: a healed trigger no longer matches.

2026-09-27: the Haier hOn (Andre0512 fork) purifier filters were read as life
LEFT ("below 10 %"), but the sensors report the raw status, which counts UP
(0 % right after a filter change, Andre0512/hon#244): the task fell due right
after the filter was changed and resolved itself once it was worn out. Those
filters are now wear gauges ("above 90 %"). A threshold trigger on those
sensors with only a lower bound is the catalog's shape and is flipped.

2026-10-25: Dreame Vacuum 2.0 renamed its secondary filter counter to
``tank_filter_left``, and the entity-id suffix fallback adopted it into
"Replace Filter" next to the main filter's ``filter_left`` (any-low: the tank
filter's wear fired the main-filter task). A threshold trigger watching
exactly those two sensors of one vacuum drops the tank filter, which now
belongs to "Replace Secondary Filter".

2026-11-14: Fujitsu Airstage 1.10.0 reports its auto mode as ``heat_cool``
(``auto`` before), a state the shared AC duty does not count: an adopted
"Filter Cleaning" lost every hour the unit ran in that mode. The catalog
now counts both states, and a runtime trigger on an Airstage climate that
still has exactly the states the catalog wrote is widened to them.

2026-11-17: Roborock and Xiaomi Miio count their sensors' cleaning cycle down
from 30 hours, and the "Clean Sensors" duty opened at the default 24 hours
left, after 6 hours of cleaning. The catalog now waits until 6 hours are
left; a trigger with exactly the old lead, in whatever display unit the
catalog wrote it (Xiaomi reports seconds), gets the new one.
"""

from __future__ import annotations

import math
from collections.abc import Mapping
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from ..const import CONF_TASKS, CONF_TRIGGER_CONFIG
from ..entity.triggers import normalize_entity_ids, primary_entity_id

# platform → the on_states the OLD catalog wrote (the broken shape a heal
# recognises — history, so spelled out). The healed states are read from the
# catalog itself (``_catalog_on_states``): the heal used to carry its own
# copy of air.py's states, which a later catalog fix would have left behind
# (DRY audit 2026-09-26 B).
_CLIMATE_RUNTIME_HEALS: dict[str, frozenset[str]] = {
    "gree": frozenset({"cooling", "heating", "fan", "drying"}),
    "daikin": frozenset({"cooling", "heating", "fan", "drying"}),
}


def _catalog_on_states(platform: str) -> tuple[str, ...]:
    """The states the catalog's climate-runtime duty of ``platform`` counts —
    exactly what a fresh adoption would wire."""
    from .signatures import SIGNATURES

    for sig in SIGNATURES[platform].tasks:
        if sig.direction == "runtime_hours" and sig.entity_domain == "climate":
            return sig.on_states
    raise LookupError(f"no climate runtime signature for {platform!r}")


def _healed_trigger(hass: HomeAssistant, tc: Mapping[str, Any]) -> dict[str, Any] | None:
    if tc.get("type") != "runtime" or tc.get("attribute") != "hvac_action":
        return None

    # Either stored shape: a trigger with only the ``entity_ids`` list was
    # never healed (same-class audit 2026-10-04).
    entity_id = primary_entity_id(dict(tc))
    if not isinstance(entity_id, str) or not entity_id.startswith("climate."):
        return None
    reg = er.async_get(hass).async_get(entity_id)
    old_states = _CLIMATE_RUNTIME_HEALS.get(reg.platform) if reg is not None else None
    if old_states is None or reg is None:
        return None
    current = {str(s).lower() for s in (tc.get("trigger_on_states") or [])}
    if current != old_states:
        return None  # the user changed the states — theirs to keep
    healed = {k: v for k, v in tc.items() if k != "attribute"}
    healed["trigger_on_states"] = list(_catalog_on_states(reg.platform))
    return healed


# Platforms whose climate-runtime duty left the shared AC duty for a wider
# state set. What the catalog wrote before is that shared duty's states,
# read from the catalog like the healed ones.
_CLIMATE_STATE_SET_HEALS: frozenset[str] = frozenset({"fujitsu_airstage"})


def _healed_state_set_trigger(hass: HomeAssistant, tc: Mapping[str, Any]) -> dict[str, Any] | None:
    if tc.get("type") != "runtime" or tc.get("attribute") is not None:
        return None

    entity_id = primary_entity_id(dict(tc))
    if not isinstance(entity_id, str) or not entity_id.startswith("climate."):
        return None
    reg = er.async_get(hass).async_get(entity_id)
    if reg is None or reg.platform not in _CLIMATE_STATE_SET_HEALS:
        return None
    from .signatures.air import _AC_FILTER_CLEANING_RUNTIME

    current = {str(s).lower() for s in (tc.get("trigger_on_states") or [])}
    if current != set(_AC_FILTER_CLEANING_RUNTIME.on_states):
        return None  # the user changed the states — theirs to keep
    wider = _catalog_on_states(reg.platform)
    if set(wider) == current:
        return None
    return {**tc, "trigger_on_states": list(wider)}


# platform → the translation keys whose catalog reading flipped from "life
# left" (trigger_below) to "wear" (trigger_above, read from the catalog).
_WEAR_GAUGE_HEALS: dict[str, frozenset[str]] = {
    "hon": frozenset({"filter_life", "filter_cleaning"}),
}


def _catalog_wear_limit(platform: str, key: str) -> float:
    """The alert_above limit the catalog now wires for ``key``."""
    from .signatures import SIGNATURES

    for sig in SIGNATURES[platform].tasks:
        if sig.direction == "alert_above" and key in sig.keys:
            return float(sig.delta_units)
    raise LookupError(f"no wear signature for {platform}/{key}")


def _healed_wear_trigger(hass: HomeAssistant, tc: Mapping[str, Any]) -> dict[str, Any] | None:
    if tc.get("type") != "threshold" or tc.get("trigger_below") is None or tc.get("trigger_above") is not None:
        return None

    entity_ids = normalize_entity_ids(dict(tc))
    if not entity_ids:
        return None
    ent_reg = er.async_get(hass)
    keys = set()
    for entity_id in entity_ids:
        reg = ent_reg.async_get(entity_id) if isinstance(entity_id, str) else None
        heal_keys = _WEAR_GAUGE_HEALS.get(reg.platform) if reg is not None else None
        if reg is None or heal_keys is None or reg.translation_key not in heal_keys:
            return None  # not (only) an affected sensor — the user's own trigger
        keys.add((reg.platform, reg.translation_key))
    limits = {_catalog_wear_limit(platform, key) for platform, key in keys}
    if len(limits) != 1:
        return None
    healed = {k: v for k, v in tc.items() if k != "trigger_below"}
    healed["trigger_above"] = limits.pop()
    return healed


# platform → (the key the trigger is for, a renamed key the suffix fallback
# added next to it).
_STRAY_KEY_HEALS: dict[str, tuple[str, str]] = {
    "dreame_vacuum": ("filter_left", "tank_filter_left"),
}


def _healed_stray_key_trigger(hass: HomeAssistant, tc: Mapping[str, Any]) -> dict[str, Any] | None:
    if tc.get("type") != "threshold" or tc.get("trigger_below") is None:
        return None

    entity_ids = normalize_entity_ids(dict(tc))
    if len(entity_ids) != 2:
        return None
    ent_reg = er.async_get(hass)
    regs = [ent_reg.async_get(entity_id) if isinstance(entity_id, str) else None for entity_id in entity_ids]
    if any(reg is None for reg in regs):
        return None
    platforms = {reg.platform for reg in regs if reg is not None}
    devices = {reg.device_id for reg in regs if reg is not None}
    keys = _STRAY_KEY_HEALS.get(next(iter(platforms))) if len(platforms) == 1 and len(devices) == 1 else None
    if keys is None:
        return None
    by_key = {reg.translation_key: reg.entity_id for reg in regs if reg is not None}
    if set(by_key) != set(keys):
        return None  # not the pair the fallback joined — the user's own trigger
    keep = by_key[keys[0]]
    healed = {**tc, "entity_ids": [keep]}
    if "entity_id" in tc:
        healed["entity_id"] = keep
    return healed


# platform → (the countdown keys whose catalog lead time shrank, the lead in
# hours the catalog wrote before — history, so spelled out; the new lead is
# read from the catalog).
_LEAD_TIME_HEALS: dict[str, tuple[frozenset[str], int]] = {
    "roborock": (frozenset({"sensor_time_left"}), 24),
    "xiaomi_miio": (frozenset({"sensor_dirty_left"}), 24),
}


def _catalog_lead_hours(platform: str, key: str) -> int:
    """The lead in hours the catalog now wires for the countdown ``key``."""
    from .signatures import SIGNATURES

    for sig in SIGNATURES[platform].tasks:
        if sig.direction == "duration_left" and key in sig.keys:
            return sig.below_hours
    raise LookupError(f"no countdown signature for {platform}/{key}")


def _healed_lead_time_trigger(hass: HomeAssistant, tc: Mapping[str, Any]) -> dict[str, Any] | None:
    if tc.get("type") != "threshold" or tc.get("trigger_above") is not None:
        return None
    below = tc.get("trigger_below")
    if not isinstance(below, int | float) or isinstance(below, bool):
        return None

    entity_ids = normalize_entity_ids(dict(tc))
    if not entity_ids:
        return None
    from .signatures._model import DISPLAY_UNIT_FACTORS, _entity_unit

    ent_reg = er.async_get(hass)
    leads = set()
    units: set[str | None] = set()
    for entity_id in entity_ids:
        reg = ent_reg.async_get(entity_id) if isinstance(entity_id, str) else None
        heal = _LEAD_TIME_HEALS.get(reg.platform) if reg is not None else None
        if reg is None or heal is None or reg.translation_key not in heal[0]:
            return None  # not (only) an affected countdown — the user's own trigger
        leads.add((heal[1], _catalog_lead_hours(reg.platform, reg.translation_key)))
        units.add(_entity_unit(hass, reg))
    if len(leads) != 1:
        return None
    old, new = leads.pop()
    if old == new:
        return None
    # The catalog wrote the old lead in the entity's display unit of the day
    # (24 h = 86400 s): a value that is exactly that is the catalog's; any
    # other value is the user's. Compared in the unit the sensor is shown in:
    # tried in every duration unit, a threshold the user set to 1 on a sensor
    # in hours read as "24 h, written in days" and became 0.25 (bug review
    # 2026-12-05, D10-6). Only a sensor whose unit is not known is still
    # tried in all of them.
    duration = {unit: f for unit, f in DISPLAY_UNIT_FACTORS.items() if not unit.endswith("Wh")}
    if None in units:
        factors = set(duration.values())
    else:
        factors = {f for unit in units if unit is not None and (f := duration.get(unit) or duration.get(unit.strip().lower()))}
    for factor in factors:
        if math.isclose(below, round(old * factor, 3), rel_tol=1e-9, abs_tol=1e-9):
            return {**tc, "trigger_below": round(new * factor, 3)}
    return None


# The store mark of the lead-time heal (MaintenanceStore.heal_done).
LEAD_TIME_HEAL = "lead_time_6h"


def heal_catalog_triggers(hass: HomeAssistant, data: Mapping[str, Any], *, lead_time: bool = True) -> dict[str, Any] | None:
    """The entry data with healed triggers, or None when nothing changed.

    ``lead_time`` False leaves the countdown leads alone: that heal reads
    "24 hours" as the catalog's old default, which is also a lead the user
    may have set back on purpose, and it rewrote that at every start (bug
    review 2026-12-05, D10-6). The caller runs it once per object."""
    tasks = data.get(CONF_TASKS)
    if not isinstance(tasks, Mapping):
        return None
    new_tasks: dict[str, Any] | None = None
    for task_id, td in tasks.items():
        tc = td.get(CONF_TRIGGER_CONFIG) if isinstance(td, Mapping) else None
        if not isinstance(tc, Mapping):
            continue
        healed = (
            _healed_trigger(hass, tc)
            or _healed_wear_trigger(hass, tc)
            or _healed_stray_key_trigger(hass, tc)
            or _healed_state_set_trigger(hass, tc)
            or (_healed_lead_time_trigger(hass, tc) if lead_time else None)
        )
        if healed is None:
            continue
        if new_tasks is None:
            new_tasks = dict(tasks)
        new_tasks[task_id] = {**td, CONF_TRIGGER_CONFIG: healed}
    if new_tasks is None:
        return None
    return {**data, CONF_TASKS: new_tasks}
