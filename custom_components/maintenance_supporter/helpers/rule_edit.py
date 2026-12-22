"""What an edited sensor rule keeps of the progress the old one had.

The Store holds a rule's progress (a counter's living start value, running
hours, change counts) per slot: the entity id for a plain rule,
``_compound_<idx>_<entity_id>`` for a condition of an AND/OR rule. The task
dialog, the options flow and the repair of a missing sensor all write an
edited rule and come here afterwards.

* A plain rule that stays one: the progress goes when the rule counts
  something else now (:func:`entity.triggers.trigger_runtime_stale`).
* A rule that becomes an AND/OR rule, stops being one, or whose conditions
  change: each condition that is still there keeps its progress in its new
  slot. It was dropped or read from the slot of another condition: a car
  serviced 1,000 km ago was due again because a second sensor was added (bug
  audit 2026-12-22, T2).
* A rule nothing is left of also ends the open episode of the old one: the
  new rule may hold a task only once it fired itself (T4).
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from homeassistant.util import dt as dt_util

from ..const import TriggerType
from ..entity.triggers import normalize_entity_ids, trigger_runtime_stale
from .aggregate import get_runtime_data
from .state_rule_start import reseed_edited_state_rule, state_rule_start

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

#: Where a rule finds its sensor, not what it counts there.
_ENTITY_KEYS = frozenset({"entity_id", "entity_ids"})


def _slots(rule: Any) -> list[tuple[str, str, dict[str, Any]]]:
    """``(slot, entity id, the condition's settings)`` for every sensor of
    *rule*; a setting that says nothing (null, an empty list) is left out."""
    if not isinstance(rule, Mapping):
        return []
    parts: list[tuple[str, Mapping[str, Any]]] = []
    if rule.get("type") == TriggerType.COMPOUND:
        for idx, condition in enumerate(rule.get("conditions") or []):
            if isinstance(condition, Mapping):
                nested = condition.get("trigger_config")
                parts.append((f"_compound_{idx}_", nested if isinstance(nested, Mapping) else condition))
    else:
        parts.append(("", rule))
    found: list[tuple[str, str, dict[str, Any]]] = []
    for prefix, part in parts:
        settings = {
            key: value
            for key, value in part.items()
            if key not in _ENTITY_KEYS and not key.startswith("_") and value is not None and value != [] and value != ""
        }
        found.extend((f"{prefix}{entity_id}", entity_id, settings) for entity_id in normalize_entity_ids(part))
    return found


def _counts_the_same(old: Mapping[str, Any], new: Mapping[str, Any]) -> bool:
    """Whether two conditions on one sensor count the same thing (the rule of
    a plain edit, and the attribute they read)."""
    return not trigger_runtime_stale(old, new)


def carried_slots(old: Any, new: Any) -> dict[str, str]:
    """New slot → the old slot whose progress it carries on. Of several
    conditions on one sensor the unchanged one comes first, then the one at
    the same place."""
    left = _slots(old)
    wanted = _slots(new)
    carried: dict[str, str] = {}

    def take(slot: str, entity_id: str, settings: Mapping[str, Any], *, exact: bool) -> None:
        candidates = [
            entry
            for entry in left
            if entry[1] == entity_id and _counts_the_same(entry[2], settings) and (not exact or entry[2] == settings)
        ]
        if candidates:
            best = next((entry for entry in candidates if entry[0] == slot), candidates[0])
            carried[slot] = best[0]
            left.remove(best)

    # The unchanged ones first, so an edited one cannot take their progress.
    for exact in (True, False):
        for slot, entity_id, settings in wanted:
            if slot not in carried:
                take(slot, entity_id, settings, exact=exact)
    return carried


def apply_rule_edit(hass: HomeAssistant, store: Any, entry_id: str, task_id: str, old: Any, new: Any) -> bool:
    """Bring the stored progress of a task from rule *old* to rule *new*
    (see the module's docstring). True when something was written: the
    caller saves."""
    if old == new:
        return False
    compound = any(isinstance(rule, Mapping) and rule.get("type") == TriggerType.COMPOUND for rule in (old, new))
    stale = trigger_runtime_stale(old, new)
    if not compound and not stale:
        return reseed_edited_state_rule(hass, store, task_id, old, new)

    # First of all: an AND/OR rule of limits has no progress to change, and
    # its old activation stayed open (bug round 2026-12-22, F4).
    ended = False
    if old and not {(rule.get("type"), entity) for _slot, entity, rule in _slots(old)} & {
        (rule.get("type"), entity) for _slot, entity, rule in _slots(new)
    }:
        ended = _end_open_episode(hass, store, entry_id, task_id)
    carried = carried_slots(old, new)
    if compound:
        progress = store.get_trigger_runtime(task_id)
        kept = {slot: progress[was] for slot, was in carried.items() if progress.get(was)}
        if not stale and kept == progress:
            return ended
    else:
        kept = {}
    store.clear_trigger_runtime(task_id)
    # #325: a new rule starts due on a sensor that reads its To-state
    # already. A condition added to an AND/OR rule does not.
    if stale:
        for slot, start in state_rule_start(hass, new).items():
            if slot not in kept:
                store.set_trigger_runtime(task_id, slot, start)
    for slot, runtime in kept.items():
        store.set_trigger_runtime(task_id, slot, runtime)
    return True


def _end_open_episode(hass: HomeAssistant, store: Any, entry_id: str, task_id: str) -> bool:
    """Close the activation the old rule left open; True when there was one."""
    runtime = get_runtime_data(hass, entry_id)
    coordinator = runtime.coordinator if runtime is not None else None
    if coordinator is None or not coordinator.trigger_already_announced(task_id):
        return False
    store.update_task_state(task_id, trigger_cleared_at=dt_util.utcnow().isoformat())
    return True
