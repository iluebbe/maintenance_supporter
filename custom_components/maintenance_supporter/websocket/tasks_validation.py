"""Trigger-config validation for the task WS handlers (tasks_crud, io) + tests.

The checks the options flow shares with these handlers live in helpers: the
URL rule (url_safety), the NFC duplicate check (aggregate) and the to-do
mirror targets (todo_mirror).
"""

from __future__ import annotations

import math
from collections.abc import Mapping
from typing import Any

from homeassistant.core import HomeAssistant, valid_entity_id

from ..const import (
    CONF_TRIGGER_HOLD_UNTIL_DONE,
    CONF_TRIGGER_VALUE_TEMPLATE,
    MAX_COMPLETE_WHEN_STATE_LENGTH,
    MAX_TRIGGER_STATES,
    TRIGGER_FIELD_RANGES,
    TRIGGER_RUNTIME_HOURS_MAX,
    UNAVAILABLE_STATES,
    TriggerType,
)
from ..entity.triggers import normalize_entity_ids
from ..helpers.completes_itself import holds_until_done
from ..helpers.state_match import state_list, stored_states
from ..helpers.template_rule import check_value_template, template_text
from ..helpers.trigger_fallback import threshold_limits_overlap

# ---------------------------------------------------------------------------
# Trigger config validation
# ---------------------------------------------------------------------------

# Derived from the enum so the server validator can't drift from the type set.
_VALID_TRIGGER_TYPES = frozenset(t.value for t in TriggerType)

_TRIGGER_REQUIRED_FIELDS: dict[str, list[str]] = {
    "threshold": [],  # at least one of trigger_above/trigger_below checked below
    "counter": ["trigger_target_value"],
    "state_change": [],
    "runtime": ["trigger_runtime_hours"],
    "due_date": [],  # trigger_days_before defaults to 0 = on the date itself
    "idle": ["trigger_idle_days"],  # D#275
    "template": [],  # its template is checked by _validate_template_trigger
    "compound": [],  # conditions validated separately
}

_TRIGGER_ALLOWED_KEYS: set[str] = {
    "type",
    "entity_id",
    "entity_ids",
    "entity_logic",
    "attribute",
    # threshold
    "trigger_above",
    "trigger_below",
    "trigger_equals",
    "trigger_not_equals",
    "trigger_for_minutes",
    # counter
    "trigger_target_value",
    "trigger_delta_mode",
    "trigger_baseline_value",
    # runtime
    "trigger_runtime_hours",
    "trigger_on_states",
    "trigger_runtime_max_session_seconds",
    # state_change
    "trigger_from_state",
    "trigger_to_state",
    "trigger_target_changes",
    # D#229: the single-shot latch stays triggered until the task is done
    CONF_TRIGGER_HOLD_UNTIL_DONE,
    # due_date
    "trigger_days_before",
    # idle (D#275): quiet for N days; what counts as quiet
    "trigger_idle_days",
    "trigger_idle_mode",
    # compound
    "compound_logic",
    "conditions",
    # record a completion when the trigger clears itself (#53)
    "auto_complete_on_recovery",
    # trigger ∧/∨ safety interval (any = whichever first, all = both required)
    "trigger_combinator",
    # #228: an attribute of the watched entity shown with the triggered task
    "detail_attribute",
}

# What a template rule stores: its template and the choices that need no
# entity. Everything else (an entity, an attribute, another type's limits)
# is dropped. ``value_template`` is not in the list above on purpose: on
# any other type it is dropped as an unknown key, so a template is only
# ever stored where it is checked.
_TEMPLATE_RULE_KEYS: frozenset[str] = frozenset(
    {"type", CONF_TRIGGER_VALUE_TEMPLATE, "auto_complete_on_recovery", "trigger_combinator", CONF_TRIGGER_HOLD_UNTIL_DONE}
)

# The longest attribute name a detail_attribute may hold.
_MAX_DETAIL_ATTRIBUTE_LENGTH = 255


def _validate_trigger_config(
    hass: HomeAssistant,
    trigger_config: dict[str, Any],
    *,
    stored: Mapping[str, Any] | None = None,
    render: bool = True,
) -> tuple[list[str], list[str]]:
    """Validate trigger_config structure.

    Returns (errors, warnings).
    Accepts both ``entity_id`` (str) and ``entity_ids`` (list[str]).

    ``stored`` is the rule the task has now (an edit) and ``render``
    whether a template rule's template is tried out; both only matter to
    a template rule (see ``check_value_template``).
    """
    errors: list[str] = []
    warnings: list[str] = []

    # Trigger type
    # A list as the type, or a number as an entity id, threw instead of being
    # refused: unknown_error on task/create, and the JSON import skipped the
    # whole object instead of the trigger (bug audit 2026-10-17, W-9).
    trigger_type = trigger_config.get("type", "threshold")
    if not isinstance(trigger_type, str) or trigger_type not in _VALID_TRIGGER_TYPES:
        errors.append(f"Invalid trigger type '{trigger_type}'. Must be one of: {', '.join(sorted(_VALID_TRIGGER_TYPES))}")
        return errors, warnings

    # --- A template: no entity, the template is the whole rule ---
    if trigger_type == "template":
        return _validate_template_trigger(hass, trigger_config, errors, stored=stored, render=render)

    _normalize_detail_attribute(trigger_config, errors)

    # --- Compound triggers ---
    if trigger_type == "compound":
        # With the errors found so far: a fresh list there dropped the
        # detail_attribute error collected above (review 2026-12-06, H11).
        return _validate_compound_trigger(hass, trigger_config, errors)

    # --- Non-compound: entity validation ---
    entity_ids = normalize_entity_ids(trigger_config)
    if not entity_ids:
        errors.append("trigger_config requires entity_id or entity_ids")
    elif not all(isinstance(eid, str) and valid_entity_id(eid) for eid in entity_ids):
        errors.append("trigger_config entity ids must be entity ids (domain.object_id)")
        return errors, warnings
    else:
        for eid in entity_ids:
            state = hass.states.get(eid)
            if state is None:
                warnings.append(f"Entity {eid} does not exist (yet)")
            elif state.state in UNAVAILABLE_STATES:
                warnings.append(f"Entity {eid} is currently '{state.state}'")
        # Ensure entity_id is set for backwards compat
        if not trigger_config.get("entity_id"):
            trigger_config["entity_id"] = entity_ids[0]
        # Always store entity_ids list
        trigger_config["entity_ids"] = entity_ids

    # Validate entity_logic
    entity_logic = trigger_config.get("entity_logic")
    if entity_logic is not None and entity_logic not in ("any", "all"):
        errors.append(f"trigger_config.entity_logic must be 'any' or 'all', got '{entity_logic}'")

    # Required fields per type
    for field in _TRIGGER_REQUIRED_FIELDS[trigger_type]:
        if trigger_config.get(field) is None:
            errors.append(f"trigger_config.{field} is required for type '{trigger_type}'")

    # Threshold: at least one limit must be configured
    if trigger_type == "threshold":
        _limit_keys = ("trigger_above", "trigger_below", "trigger_equals", "trigger_not_equals")
        if all(trigger_config.get(k) is None for k in _limit_keys):
            errors.append(
                "trigger_config requires at least one of 'trigger_above', 'trigger_below', "
                "'trigger_equals' or 'trigger_not_equals' for type 'threshold'"
            )

    _validate_combinator(trigger_config, errors)
    _validate_trigger_values(trigger_type, trigger_config, errors)

    # #156: the limits are OR-ed — below > above means every reading trips
    # the trigger, so it can never recover (and never auto-completes).
    if trigger_type == "threshold" and threshold_limits_overlap(
        _coerce_number(trigger_config.get("trigger_above")),
        _coerce_number(trigger_config.get("trigger_below")),
    ):
        errors.append(
            "trigger_config.trigger_below must not be higher than trigger_above: the limits are OR-ed, "
            "so every reading would trigger the task and it could never recover. "
            "Leave one of them empty."
        )

    # D#275: what counts as quiet — no change (default) or unavailable.
    if trigger_type == "idle":
        mode = trigger_config.get("trigger_idle_mode")
        if mode is None or mode == "no_change":
            trigger_config.pop("trigger_idle_mode", None)
        elif mode != "unavailable":
            errors.append("trigger_config.trigger_idle_mode must be 'no_change' or 'unavailable'")

    # Runtime: validate trigger_on_states if provided
    if trigger_type == "runtime":
        on_states = trigger_config.get("trigger_on_states")
        if on_states is not None:
            if not isinstance(on_states, list) or not all(isinstance(s, str) and s.strip() for s in on_states):
                errors.append("trigger_config.trigger_on_states must be a list of non-empty strings")
            elif len(on_states) == 0:
                errors.append("trigger_config.trigger_on_states must not be empty when provided")

    # Strip unknown keys to prevent data pollution
    unknown = set(trigger_config) - _TRIGGER_ALLOWED_KEYS
    for key in unknown:
        del trigger_config[key]

    _normalize_recovery_flag(trigger_config)

    # Normalise state_change from/to: HA's state machine stores values lowercase
    # ("on"/"off"/"home"/...). Users typing "ON"/"OFF" expect a match — same
    # forgiving treatment as the runtime trigger, which lowercases trigger_on_states.
    if trigger_type == "state_change":
        for key in ("trigger_from_state", "trigger_to_state"):
            _normalize_states(trigger_config, key, errors)

    _normalize_hold_until_done(trigger_type, trigger_config, errors)

    return errors, warnings


def _normalize_recovery_flag(trigger_config: dict[str, Any]) -> None:
    """The recovery flag as a real True, or absent (off): stored configs
    stay minimal."""
    if "auto_complete_on_recovery" in trigger_config:
        if trigger_config["auto_complete_on_recovery"]:
            trigger_config["auto_complete_on_recovery"] = True
        else:
            del trigger_config["auto_complete_on_recovery"]


def _validate_template_trigger(
    hass: HomeAssistant,
    trigger_config: dict[str, Any],
    errors: list[str],
    *,
    stored: Mapping[str, Any] | None,
    render: bool,
) -> tuple[list[str], list[str]]:
    """A template rule: its template (``check_value_template``, the one
    check for every way a rule is saved) and the few choices that need no
    entity. A template error comes back as a ``TranslatableError``, so the
    WS commands can answer in the user's language.

    A delay (``trigger_for_minutes``) is not built for templates: asked
    for, it is refused instead of dropped, since the rule would fire at
    once where a wait was wanted."""
    minutes = trigger_config.get("trigger_for_minutes")
    if minutes is not None and _coerce_number(minutes) != 0:
        errors.append("trigger_config.trigger_for_minutes is not available for type 'template'")
    check = check_value_template(hass, trigger_config.get(CONF_TRIGGER_VALUE_TEMPLATE), stored=template_text(stored), render=render)
    if check.error is not None:
        errors.append(check.error)
    else:
        trigger_config[CONF_TRIGGER_VALUE_TEMPLATE] = check.text
    _validate_combinator(trigger_config, errors)
    for key in set(trigger_config) - _TEMPLATE_RULE_KEYS:
        del trigger_config[key]
    _normalize_recovery_flag(trigger_config)
    _normalize_hold_until_done("template", trigger_config, errors)
    return errors, []


def _normalize_states(trigger_config: dict[str, Any], key: str, errors: list[str]) -> None:
    """One side of a state rule (#167 follow-up): a state or a list of them.

    Each state is trimmed and lowercased as the single one always was; a
    blank and a state named twice are left out. One state is stored as the
    plain string (a rule stored before reads the same), several as the list
    in the order entered, none (an empty string, an empty list) removes the
    key: any state. Anything but strings, more than ``MAX_TRIGGER_STATES``
    states and a state longer than a state can be are refused."""
    raw = trigger_config.get(key)
    if raw is None:
        return
    entries = [raw] if isinstance(raw, str) else raw
    if not isinstance(entries, list) or not all(isinstance(entry, str) for entry in entries):
        errors.append(f"trigger_config.{key} must be a state or a list of states")
        return
    states = [state.lower() for state in state_list(entries)]
    if len(states) > MAX_TRIGGER_STATES:
        errors.append(f"trigger_config.{key} takes at most {MAX_TRIGGER_STATES} states, got {len(states)}")
        return
    if any(len(state) > MAX_COMPLETE_WHEN_STATE_LENGTH for state in states):
        errors.append(f"trigger_config.{key}: a state must be at most {MAX_COMPLETE_WHEN_STATE_LENGTH} characters")
        return
    stored = stored_states(states)
    if stored is None:
        del trigger_config[key]
    else:
        trigger_config[key] = stored


def _normalize_hold_until_done(trigger_type: str, trigger_config: dict[str, Any], errors: list[str]) -> None:
    """D#229: ``trigger_hold_until_done`` as a real True, or absent (off).

    It acts on the triggers that recover by themselves: a single-shot state
    change (one transition, with a from- or to-state), a threshold and a date
    from a sensor (the follow-up). On a counter or a runtime, which only a
    completion resets, it is not stored, as the options flow does
    (``holds_until_done``). A held trigger never recovers, so it cannot also
    auto-complete on recovery: refused here, where the dialog shows both
    choices (the options flow, which has no hold field, lets the newer tick
    win)."""
    if not holds_until_done({**trigger_config, "type": trigger_type}):
        trigger_config.pop(CONF_TRIGGER_HOLD_UNTIL_DONE, None)
        return
    trigger_config[CONF_TRIGGER_HOLD_UNTIL_DONE] = True
    if trigger_config.get("auto_complete_on_recovery"):
        errors.append(
            "trigger_config.trigger_hold_until_done and auto_complete_on_recovery exclude each other: "
            "a trigger held until the task is done never recovers by itself"
        )


# ---------------------------------------------------------------------------
# Value-level checks (security review 2026-08-21): the key allowlist and the
# per-type required fields never looked at the VALUES, so a write-tier client
# could store ``trigger_for_minutes: "abc"`` or a negative target. Nothing
# exploitable — the trigger classes fail closed — but the failure surfaced at
# trigger setup, far from its cause. Ranges mirror the options-flow selectors.
# ---------------------------------------------------------------------------

# Numeric fields that may hold any finite number (thresholds, counter targets,
# baselines) — a numeric string is accepted and stored as a float.
_NUMBER_FIELDS: tuple[str, ...] = (
    "trigger_above",
    "trigger_below",
    "trigger_equals",
    "trigger_not_equals",
    "trigger_target_value",
    "trigger_baseline_value",
)
# Whole-number fields with an inclusive range — the bounds the options-flow
# selectors use too (const.TRIGGER_FIELD_RANGES, DRY audit 2026-09-26 B).
# TRIGGER_RUNTIME_HOURS_MAX is imported from const and re-exported here.
_INT_FIELDS: dict[str, tuple[int, int]] = TRIGGER_FIELD_RANGES
# Optional fields where an explicit null means "unset" — dropped rather than
# refused, so a client clearing a field never trips the validator.
_OPTIONAL_VALUE_FIELDS: tuple[str, ...] = (
    "trigger_for_minutes",
    "trigger_target_changes",
    "trigger_baseline_value",
    "trigger_delta_mode",
    "trigger_runtime_hours",
    "trigger_days_before",
)


def _coerce_number(value: Any) -> float | None:
    """int/float/numeric-string → float; bools, non-numbers, NaN/inf → None."""
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        num = float(value)
    elif isinstance(value, str):
        try:
            num = float(value.strip())
        except ValueError:
            return None
    else:
        return None
    return num if math.isfinite(num) else None


def _validate_trigger_values(trigger_type: str, trigger_config: dict[str, Any], errors: list[str]) -> None:
    """Type/range-check the numeric trigger fields and normalise their types.

    Numeric strings (an automation template, a YAML import) are accepted and
    stored as numbers; everything else is refused with the field named, so
    the panel and the service caller see the cause instead of a trigger that
    silently never fires.
    """
    for key in _OPTIONAL_VALUE_FIELDS:
        if key in trigger_config and trigger_config[key] is None:
            del trigger_config[key]

    for key in _NUMBER_FIELDS:
        raw = trigger_config.get(key)
        if raw is None:
            continue
        num = _coerce_number(raw)
        if num is None:
            errors.append(f"trigger_config.{key} must be a number, got {raw!r}")
        elif isinstance(raw, str):
            trigger_config[key] = num

    for key, (low, high) in _INT_FIELDS.items():
        raw = trigger_config.get(key)
        if raw is None:
            continue
        num = _coerce_number(raw)
        if num is None or not num.is_integer() or not low <= num <= high:
            errors.append(f"trigger_config.{key} must be a whole number between {low} and {high}, got {raw!r}")
        else:
            trigger_config[key] = int(num)

    raw = trigger_config.get("trigger_runtime_hours")
    if raw is not None:
        num = _coerce_number(raw)
        if num is None or not 0 < num <= TRIGGER_RUNTIME_HOURS_MAX:
            errors.append(
                f"trigger_config.trigger_runtime_hours must be a number greater than 0 "
                f"and at most {TRIGGER_RUNTIME_HOURS_MAX}, got {raw!r}"
            )
        elif isinstance(raw, str):
            trigger_config["trigger_runtime_hours"] = num

    # #149: per-session cap against stuck sensors — whole seconds, 1..86400.
    raw = trigger_config.get("trigger_runtime_max_session_seconds")
    if raw is not None:
        num = _coerce_number(raw)
        if num is None or not num.is_integer() or not 1 <= num <= 86400:
            errors.append(
                f"trigger_config.trigger_runtime_max_session_seconds must be a whole number "
                f"between 1 and 86400 (seconds), got {raw!r}"
            )
        else:
            trigger_config["trigger_runtime_max_session_seconds"] = int(num)

    raw = trigger_config.get("trigger_delta_mode")
    if raw is not None and not isinstance(raw, bool):
        errors.append(f"trigger_config.trigger_delta_mode must be true or false, got {raw!r}")

    # A delta counter fires every N units of accumulated use — N must be
    # positive, or the task would fire on every reading.
    if trigger_type == "counter" and trigger_config.get("trigger_delta_mode") is True:
        target = _coerce_number(trigger_config.get("trigger_target_value"))
        if target is not None and target <= 0:
            errors.append(
                "trigger_config.trigger_target_value must be greater than 0 when trigger_delta_mode is on, "
                f"got {trigger_config.get('trigger_target_value')!r}"
            )


def _normalize_detail_attribute(trigger_config: dict[str, Any], errors: list[str]) -> None:
    """#228: the attribute shown with the task while triggered — a name, or
    absent (an empty or null value clears it). Plain and compound alike: a
    compound trigger reads it from every condition's entities."""
    raw = trigger_config.get("detail_attribute")
    if raw is None:
        trigger_config.pop("detail_attribute", None)
        return
    if not isinstance(raw, str):
        errors.append(f"trigger_config.detail_attribute must be an attribute name, got {raw!r}")
        return
    name = raw.strip()
    if not name:
        del trigger_config["detail_attribute"]
    elif len(name) > _MAX_DETAIL_ATTRIBUTE_LENGTH:
        errors.append(f"trigger_config.detail_attribute must be at most {_MAX_DETAIL_ATTRIBUTE_LENGTH} characters")
    else:
        trigger_config["detail_attribute"] = name


def _validate_combinator(trigger_config: dict[str, Any], errors: list[str]) -> None:
    """Validate the trigger ∧/∨ safety-interval combinator (any | all).

    Shared by the plain and compound paths — the combinator is task-level and
    legal on every trigger type.
    """
    combinator = trigger_config.get("trigger_combinator")
    if combinator is not None and combinator not in ("any", "all"):
        errors.append(f"trigger_config.trigger_combinator must be 'any' or 'all', got '{combinator}'")


# The most conditions a compound trigger takes. The panel's editor adds them
# one by one and nobody builds twenty; without a limit a client could store a
# list of any length in the entry (review 2026-12-06, H11).
_MAX_COMPOUND_CONDITIONS = 20


def _validate_compound_trigger(
    hass: HomeAssistant,
    trigger_config: dict[str, Any],
    errors: list[str] | None = None,
) -> tuple[list[str], list[str]]:
    """Validate a compound trigger config. ``errors`` are the ones the caller
    has found already; they are returned with the ones found here."""
    errors = [] if errors is None else errors
    warnings: list[str] = []

    _validate_combinator(trigger_config, errors)
    trigger_config.pop(CONF_TRIGGER_HOLD_UNTIL_DONE, None)

    # Strip unknown keys, as the plain path does: on a compound trigger they
    # were stored as they came (review 2026-12-06, H11).
    for key in set(trigger_config) - _TRIGGER_ALLOWED_KEYS:
        del trigger_config[key]

    # null / a non-string read as AND by the trigger, but ``.upper()`` on it
    # here answered unknown_error (bug audit 2026-10-16, W small).
    raw_logic = trigger_config.get("compound_logic")
    compound_logic = raw_logic.upper() if isinstance(raw_logic, str) else "AND" if raw_logic is None else str(raw_logic)
    if compound_logic not in ("AND", "OR"):
        errors.append(f"compound_logic must be 'AND' or 'OR', got '{compound_logic}'")

    conditions = trigger_config.get("conditions")
    if not isinstance(conditions, list) or len(conditions) < 2:
        errors.append("Compound trigger requires 'conditions' list with at least 2 entries")
        return errors, warnings
    if len(conditions) > _MAX_COMPOUND_CONDITIONS:
        errors.append(f"Compound trigger takes at most {_MAX_COMPOUND_CONDITIONS} conditions, got {len(conditions)}")
        return errors, warnings

    for idx, condition in enumerate(conditions):
        if not isinstance(condition, dict):
            errors.append(f"Condition {idx} must be a dict")
            continue
        cond_type = condition.get("type", "threshold")
        if cond_type == "compound":
            errors.append(f"Condition {idx}: nested compound triggers are not allowed")
            continue
        if cond_type == "template":
            # Not built: a compound asks each condition for its entities
            # and their readings, and a template has neither.
            errors.append(f"Condition {idx}: a template cannot be a condition of a compound trigger; use it as the task's only rule")
            continue
        # D#229: holding is offered for a plain trigger only — the panel's
        # condition editor has no field for it and would drop it on the next
        # edit, so a condition never stores it (nor the compound, above).
        condition.pop(CONF_TRIGGER_HOLD_UNTIL_DONE, None)
        # Validate each condition as a regular trigger
        cond_errors, cond_warnings = _validate_trigger_config(hass, condition)
        for err in cond_errors:
            errors.append(f"Condition {idx}: {err}")
        for warn in cond_warnings:
            warnings.append(f"Condition {idx}: {warn}")

    return errors, warnings
