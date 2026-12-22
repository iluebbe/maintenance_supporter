"""What a state rule starts from when its sensor already reads the state it
waits for (discussion #325).

A state rule counts a change. Made on a sensor that reads its To-state
already, a fresh rule saw none: the task read OK until the state had gone and
come back, while the rule's row and its timeline showed the sensor in that
state. Somebody who writes "changes to present" on a sensor that reads
"present" expects the task to be due.

So a fresh single-shot rule that names only a To-side starts with "unknown" on
record as the state before, for every sensor of it that reads a To-state now.
The rule's first look then counts the change (its hold window, when one is
set, starts then), like a change made while Home Assistant was down (#254).
"unknown" is the truth about the state before, and the history entry leaves
the From-side out for it.

Fresh means: the task is new, or an edit replaced what the rule counts
(:func:`entity.triggers.trigger_runtime_stale`). Not seeded:

- a rule with a From-side: whether the sensor came from there is not known;
- a rule that counts several changes: it counts from now on;
- a rule whose sensor reads something else, or nothing usable.

A problem sensor adopted from its dialog has its own start
(``problem_sensors.adoption_runtime``): "off" on record, which its history
then names.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from homeassistant.const import STATE_UNKNOWN

from ..const import UNAVAILABLE_STATES, TriggerType
from ..entity.triggers import normalize_entity_ids
from .state_match import norm_state, state_set, watched_text

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

#: The state on record before the rule's first look.
_START: dict[str, Any] = {"last_state": STATE_UNKNOWN}


def is_single_shot_to_rule(rule: Mapping[str, Any]) -> bool:
    """Whether *rule* is a state rule that fires on the first change into
    the states it names, from any state."""
    if rule.get("type") != TriggerType.STATE_CHANGE:
        return False
    if int(rule.get("trigger_target_changes") or 1) != 1:
        return False
    return bool(state_set(rule.get("trigger_to_state"))) and state_set(rule.get("trigger_from_state")) is None


def _matching_now(hass: HomeAssistant, rule: Mapping[str, Any]) -> list[str]:
    """The sensors of one plain rule that read one of its To-states now."""
    if not is_single_shot_to_rule(rule):
        return []
    to_states = state_set(rule.get("trigger_to_state")) or frozenset()
    matching: list[str] = []
    for entity_id in normalize_entity_ids(rule):
        state = hass.states.get(entity_id)
        text = watched_text(state, rule.get("attribute")) if state is not None else STATE_UNKNOWN
        if text not in UNAVAILABLE_STATES and norm_state(text) in to_states:
            matching.append(entity_id)
    return matching


def state_rule_start(hass: HomeAssistant, trigger_config: Any) -> dict[str, dict[str, Any]]:
    """The runtime a fresh rule starts from, per slot of the Store's
    ``trigger_runtime`` (the entity id; ``_compound_<idx>_<entity_id>`` for a
    condition of a compound rule). Empty when nothing matches now."""
    if not isinstance(trigger_config, Mapping):
        return {}
    start: dict[str, dict[str, Any]] = {}
    if trigger_config.get("type") == TriggerType.COMPOUND:
        conditions = trigger_config.get("conditions")
        for idx, condition in enumerate(conditions if isinstance(conditions, list) else []):
            if not isinstance(condition, Mapping):
                continue
            nested = condition.get("trigger_config")
            rule = nested if isinstance(nested, Mapping) else condition
            for entity_id in _matching_now(hass, rule):
                start[f"_compound_{idx}_{entity_id}"] = dict(_START)
        return start
    for entity_id in _matching_now(hass, trigger_config):
        start[entity_id] = dict(_START)
    return start


def seed_state_rule_start(hass: HomeAssistant, store: Any, task_id: str, trigger_config: Any) -> bool:
    """Write a fresh rule's start into *store* (the caller saves). True when
    a sensor of the rule reads its To-state now, so the task will be due."""
    start = state_rule_start(hass, trigger_config)
    for slot, runtime in start.items():
        store.set_trigger_runtime(task_id, slot, runtime)
    return bool(start)


def _waits_for(rule: Mapping[str, Any]) -> tuple[Any, Any, Any, int]:
    """What a state rule waits for: what it reads, both sides and how many
    changes."""
    return (
        rule.get("attribute") or None,
        state_set(rule.get("trigger_from_state")),
        state_set(rule.get("trigger_to_state")),
        int(rule.get("trigger_target_changes") or 1),
    )


def reseed_edited_state_rule(hass: HomeAssistant, store: Any, task_id: str, old: Any, new: Any) -> bool:
    """An edit that kept the rule's runtime (same type, same sensors) but
    changed what the rule waits for: "changes to on" became "changes to
    present" because the sensor's stored state is not the word the screen
    shows. The sensors that read the new To-state now start like a fresh
    rule's, unless the rule has counted already: a task that is triggered
    stays as it is. Plain rules only: a compound keeps its conditions'
    runtime through an edit. True when a start was written (the caller
    saves)."""
    if not isinstance(old, Mapping) or not isinstance(new, Mapping) or not is_single_shot_to_rule(new):
        return False
    if old.get("type") != TriggerType.STATE_CHANGE or _waits_for(old) == _waits_for(new):
        return False
    seeded = False
    for entity_id in _matching_now(hass, new):
        if not store.get_trigger_runtime(task_id, entity_id).get("change_count"):
            store.set_trigger_runtime(task_id, entity_id, dict(_START))
            seeded = True
    return seeded
