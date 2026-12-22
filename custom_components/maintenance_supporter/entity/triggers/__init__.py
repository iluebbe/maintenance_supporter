"""Trigger system for sensor-based maintenance tasks."""

from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from ...const import CONF_TRIGGER_IDLE_MODE, IDLE_MODES, IDLE_NO_CHANGE, TriggerType
from .base_trigger import BaseTrigger
from .compound import CompoundTrigger
from .counter import CounterTrigger
from .due_date import DueDateTrigger
from .idle import IDLE_LAST_VALUE_KEY, IDLE_SINCE_KEY, IdleTrigger
from .runtime import RuntimeTrigger
from .state_change import StateChangeTrigger
from .template import TemplateTrigger
from .threshold import ThresholdTrigger

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .base_trigger import TriggerHost


def normalize_entity_ids(trigger_config: Mapping[str, Any]) -> list[str]:
    """Return all entity IDs referenced by a trigger config.

    For non-compound triggers, reads the new ``entity_ids`` list or legacy
    ``entity_id`` string from the root.

    For compound triggers (``type == "compound"``), recursively collects
    entity IDs from all conditions. A condition may have ``entity_id`` /
    ``entity_ids`` at top level OR nested inside a ``trigger_config`` sub-dict.
    Order is preserved, duplicates are removed.

    Always returns a list (possibly empty). Recursion depth is bounded since
    nested compound triggers are rejected by validation.
    """
    if trigger_config.get("type") == "compound":
        seen: set[str] = set()
        result: list[str] = []
        for cond in trigger_config.get("conditions", []):
            cond_ids = normalize_entity_ids(cond)
            if not cond_ids:
                cond_ids = normalize_entity_ids(cond.get("trigger_config", {}))
            for cond_eid in cond_ids:
                if cond_eid not in seen:
                    seen.add(cond_eid)
                    result.append(cond_eid)
        return result

    ids = trigger_config.get("entity_ids")
    if isinstance(ids, list) and ids:
        return list(ids)
    flat_eid = trigger_config.get("entity_id")
    if flat_eid:
        return [flat_eid]
    return []


def primary_entity_id(trigger_config: Any) -> str | None:
    """The entity a single-source trigger watches — the first of
    :func:`normalize_entity_ids` — or None for a compound trigger (no single
    source), a trigger without an entity, or no trigger at all.

    Readers that only looked at the legacy singular ``entity_id`` (the
    ``list_tasks`` unit, the notification context's ``trigger_entity_id``,
    the legacy-runtime split in the Store) missed triggers stored with only
    the plural ``entity_ids`` list (DRY audit 2026-09-26 B).
    """
    if not isinstance(trigger_config, dict) or trigger_config.get("type") == TriggerType.COMPOUND:
        return None
    return next((eid for eid in normalize_entity_ids(trigger_config) if isinstance(eid, str) and eid), None)


def _idle_mode(trigger_config: Mapping[str, Any]) -> str:
    """The kind of an idle rule as the trigger reads it (none = no change)."""
    mode = trigger_config.get(CONF_TRIGGER_IDLE_MODE)
    return str(mode) if mode in IDLE_MODES else IDLE_NO_CHANGE


def trigger_runtime_stale(old: Any, new: Any) -> bool:
    """Whether a trigger edit invalidates the task's persisted trigger
    runtime (counter baselines, runtime hours, change counts): another type,
    other entities, another attribute of them or an edited counting start value. The ONE rule for the
    WebSocket update and the options flow.

    The entities are compared normalized. An old task stores only the legacy
    ``entity_id``, while every validated edit carries ``entity_ids`` too;
    comparing the raw keys read that as "other entities", so the first save
    of such a task wiped its baseline or hours even when only the target
    changed (live installation 2026-10-04). A compound keeps its runtime per
    condition and, as before, only a type change resets it.
    """
    old_tc = old if isinstance(old, dict) else {}
    new_tc = new if isinstance(new, dict) else {}
    if old_tc.get("type") != new_tc.get("type"):
        return True
    if new_tc.get("type") != TriggerType.COMPOUND and normalize_entity_ids(old_tc) != normalize_entity_ids(new_tc):
        return True
    # The filter's hours are no start value for the brush's (bug round
    # 2026-12-22, F6).
    if (old_tc.get("attribute") or None) != (new_tc.get("attribute") or None):
        return True
    # D#275: the two kinds of the idle rule start their count at different
    # moments (the last change, the start of an outage). Kept across a switch
    # of the kind, the other kind's start made the rule fire at a later
    # restart (bug review 2026-12-05, N10-4).
    if new_tc.get("type") == TriggerType.IDLE and _idle_mode(old_tc) != _idle_mode(new_tc):
        return True
    return bool(old_tc.get("trigger_baseline_value") != new_tc.get("trigger_baseline_value"))


def _migrate_flat_to_per_entity(config: dict[str, Any], first_entity_id: str) -> dict[str, dict[str, Any]]:
    """Create ``_trigger_state`` from legacy flat keys on first load.

    Returns a dict keyed by entity_id with per-entity state.  Only creates
    an entry for *first_entity_id* since legacy configs only had one entity.
    """
    trigger_type = config.get("type", TriggerType.THRESHOLD)
    state: dict[str, Any] = {}

    if trigger_type == TriggerType.COUNTER:
        bv = config.get("trigger_baseline_value")
        if bv is not None:
            state["baseline_value"] = bv
    elif trigger_type == TriggerType.RUNTIME:
        acc = config.get("trigger_accumulated_seconds")
        if acc is not None:
            state["accumulated_seconds"] = acc
        on_since = config.get("trigger_on_since")
        if on_since is not None:
            state["on_since"] = on_since
    elif trigger_type == TriggerType.STATE_CHANGE:
        cc = config.get("trigger_change_count")
        if cc is not None:
            state["change_count"] = cc

    if state:
        return {first_entity_id: state}
    return {}


def _inject_per_entity_state(config: dict[str, Any], entity_state: dict[str, Any]) -> None:
    """Inject per-entity persisted state into a trigger config for construction.

    Overwrites the flat keys that each trigger reads in ``__init__`` so that
    the trigger instance picks up the correct per-entity values.
    """
    trigger_type = config.get("type", TriggerType.THRESHOLD)

    if trigger_type == TriggerType.COUNTER:
        if "baseline_value" in entity_state:
            config["trigger_baseline_value"] = entity_state["baseline_value"]
        # A re-baseline still waiting for the source's next reading.
        if entity_state.get("rebaseline_pending") is True:
            config["trigger_rebaseline_pending"] = True
    elif trigger_type == TriggerType.RUNTIME:
        if "accumulated_seconds" in entity_state:
            config["trigger_accumulated_seconds"] = entity_state["accumulated_seconds"]
        if "on_since" in entity_state:
            config["trigger_on_since"] = entity_state["on_since"]
        # #149: what the current session already booked — the per-session cap
        # must survive a restart, or a stuck sensor books the cap again.
        if "session_booked_seconds" in entity_state:
            config["trigger_session_booked_seconds"] = entity_state["session_booked_seconds"]
    elif trigger_type == TriggerType.STATE_CHANGE:
        if "change_count" in entity_state:
            config["trigger_change_count"] = entity_state["change_count"]
        # #136: a hold window that was open when HA went down. Truthy-gated,
        # not `in`: stores written before set_trigger_runtime became a replace
        # (2026-08-22) can carry stale/None pending keys forever.
        if entity_state.get("pending_since"):
            config["trigger_state_pending_since"] = entity_state["pending_since"]
        if entity_state.get("pending_state"):
            config["trigger_state_pending_state"] = entity_state["pending_state"]
        # #254: the last real state before the restart.
        if entity_state.get("last_state"):
            config["trigger_state_last_state"] = entity_state["last_state"]
    elif trigger_type == TriggerType.THRESHOLD:
        tes = entity_state.get("threshold_exceeded_since")
        if tes:
            config["trigger_threshold_exceeded_since"] = tes
    elif trigger_type == TriggerType.IDLE:
        # D#275: when the quiet began, across restarts.
        if entity_state.get(IDLE_SINCE_KEY):
            config["trigger_idle_since"] = entity_state[IDLE_SINCE_KEY]
        # The value that quiet is counted on (review 2026-12-06, M9.3).
        if isinstance(entity_state.get(IDLE_LAST_VALUE_KEY), str):
            config["trigger_idle_last_value"] = entity_state[IDLE_LAST_VALUE_KEY]


def create_trigger(
    hass: HomeAssistant,
    entity: TriggerHost,
    trigger_config: dict[str, Any],
) -> BaseTrigger:
    """Create a trigger instance based on trigger type."""
    trigger_type = trigger_config.get("type", TriggerType.THRESHOLD)

    if trigger_type == TriggerType.THRESHOLD:
        return ThresholdTrigger(hass, entity, trigger_config)
    if trigger_type == TriggerType.COUNTER:
        return CounterTrigger(hass, entity, trigger_config)
    if trigger_type == TriggerType.STATE_CHANGE:
        return StateChangeTrigger(hass, entity, trigger_config)
    if trigger_type == TriggerType.RUNTIME:
        return RuntimeTrigger(hass, entity, trigger_config)
    if trigger_type == TriggerType.DUE_DATE:
        return DueDateTrigger(hass, entity, trigger_config)
    if trigger_type == TriggerType.IDLE:
        return IdleTrigger(hass, entity, trigger_config)
    if trigger_type == TriggerType.TEMPLATE:
        return TemplateTrigger(hass, entity, trigger_config)
    if trigger_type == TriggerType.COMPOUND:
        return CompoundTrigger(hass, entity, trigger_config)

    raise ValueError(f"Unknown trigger type: {trigger_type}")


def create_triggers(
    hass: HomeAssistant,
    entity: TriggerHost,
    trigger_config: dict[str, Any],
) -> list[BaseTrigger]:
    """Create trigger instances for all entity_ids in the config.

    Creates one trigger per entity_id for all trigger types that support
    multi-entity.  For counter/runtime/state_change, per-entity persisted
    state is injected from ``_trigger_state`` before construction.
    """
    # Compound triggers manage their own sub-triggers; always return one.
    trigger_type = trigger_config.get("type", TriggerType.THRESHOLD)
    if trigger_type == TriggerType.COMPOUND:
        return [CompoundTrigger(hass, entity, trigger_config)]
    # A template rule watches no entity of its own: one trigger, always.
    if trigger_type == TriggerType.TEMPLATE:
        return [TemplateTrigger(hass, entity, trigger_config)]

    entity_ids = normalize_entity_ids(trigger_config)
    if not entity_ids:
        raise ValueError("No entity_id(s) in trigger_config")

    if len(entity_ids) == 1:
        single_config = dict(trigger_config)
        single_config["entity_id"] = entity_ids[0]
        # Inject per-entity persisted state for single entity too
        entity_state = trigger_config.get("_trigger_state", {}).get(entity_ids[0], {})
        if entity_state:
            _inject_per_entity_state(single_config, entity_state)
        return [create_trigger(hass, entity, single_config)]

    # Ensure _trigger_state exists (migrate from flat keys if needed)
    if "_trigger_state" not in trigger_config:
        trigger_config["_trigger_state"] = _migrate_flat_to_per_entity(trigger_config, entity_ids[0])

    # Multi-entity: one trigger per entity_id
    triggers: list[BaseTrigger] = []
    for eid in entity_ids:
        per_entity_config = dict(trigger_config)
        per_entity_config["entity_id"] = eid
        # Inject per-entity persisted state
        entity_state = trigger_config.get("_trigger_state", {}).get(eid, {})
        _inject_per_entity_state(per_entity_config, entity_state)
        triggers.append(create_trigger(hass, entity, per_entity_config))
    return triggers


__all__ = [
    "BaseTrigger",
    "CompoundTrigger",
    "CounterTrigger",
    "DueDateTrigger",
    "IdleTrigger",
    "RuntimeTrigger",
    "StateChangeTrigger",
    "TemplateTrigger",
    "ThresholdTrigger",
    "create_trigger",
    "create_triggers",
    "normalize_entity_ids",
    "primary_entity_id",
]
