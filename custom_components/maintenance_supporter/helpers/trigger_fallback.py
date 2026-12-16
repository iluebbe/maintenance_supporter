"""Per-type trigger fallback evaluators for the coordinator refresh.

The event-driven triggers (entity/triggers/) are the primary evaluation with
their timers and persistence; this module is the *refresh-time* fallback that
keeps `_trigger_current_value` / `_trigger_active` correct even when an event
was missed — and, for the accumulator types, makes the progress visible at all
(run counts / runtime hours live in persisted trigger state, not in an entity).

Each evaluator is a pure function of the trigger config (plus a state lookup
where the type reads live entities), returning a :class:`FallbackResult` the
coordinator applies. Extracted from five near-identical inline branches so
every rule is individually testable.
"""

from __future__ import annotations

import math
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import TYPE_CHECKING, Any, Protocol

from homeassistant.util import dt as dt_util

from ..const import (
    CONF_TRIGGER_IDLE_DAYS,
    CONF_TRIGGER_IDLE_MODE,
    CONF_TRIGGER_VALUE_TEMPLATE,
    IDLE_UNAVAILABLE,
    UNAVAILABLE_STATES,
)
from ..models.shapes import TriggerConfig
from .dates import days_until, due_instant, parse_persisted_utc
from .numbers import is_number

if TYPE_CHECKING:
    from homeassistant.core import State

# A state lookup — hass.states.get, injected so the evaluators stay pure.
StateGetter = Callable[[str], "State | None"]


class TemplateAnswer(Protocol):
    """What a render of a template rule says (helpers/template_rule's
    TemplateVerdict): true, false or nothing, and then why."""

    @property
    def verdict(self) -> bool | None: ...

    @property
    def problem(self) -> str | None: ...


# A render of a template rule's text, injected like the state lookup
# (helpers/template_rule.render_verdict with hass bound).
TemplateRenderer = Callable[[str], TemplateAnswer]


@dataclass(slots=True)  # pragma: no mutate (slots is memory, not behaviour)
class FallbackResult:
    """What a fallback evaluation learned.

    ``current_value`` is None when nothing could be read (leave the previous
    value); ``active`` is None when the fallback must not touch the
    event-driven trigger state (e.g. a pending for_minutes timer).
    """

    current_value: float | None = None
    active: bool | None = None
    #: Why a template rule gives no verdict right now (the panel shows it).
    problem: str | None = None


def _aggregate(per_entity: list[bool], entity_logic: str) -> bool:
    return all(per_entity) if entity_logic == "all" else any(per_entity)


def _aggregate_known(per_entity: list[bool | None], entity_logic: str) -> bool | None:
    """The verdict of entities that may lack a reading (``None``).

    Three-valued, so a sensor that dropped out never decides: "any" is True
    as soon as one entity reached, False only when every entity reported and
    none reached; "all" is False as soon as one entity reported not reaching,
    True only when every entity reported and all reached. Anything else is
    None, no verdict: the event-driven latch stays as it is (base_trigger
    keeps an entity's last state through an outage). A counter that dropped
    out read as "not reached" ended an episode its sensor never left: the
    task flipped to OK and back on every refresh, and the next restart
    announced the same activation again (live installation 2026-10-04).
    """
    known = [verdict for verdict in per_entity if verdict is not None]
    complete = bool(per_entity) and len(known) == len(per_entity)
    if entity_logic == "all":
        if False in known:
            return False
        return True if complete else None
    if True in known:
        return True
    return False if complete else None


def threshold_exceeds(
    value: float,
    *,
    above: float | None,
    below: float | None,
    equals: float | None = None,
    not_equals: float | None = None,
) -> bool:
    """Whether *value* violates any configured threshold limit.

    The single predicate shared by the event-driven ThresholdTrigger and the
    refresh-time fallback below — keep both surfaces on this one rule.
    Equality uses ``math.isclose`` so float round-trips (state strings, JSON)
    can't miss a discrete level like 3.0.
    """
    if above is not None and value > above:
        return True
    if below is not None and value < below:
        return True
    if equals is not None and math.isclose(value, equals, rel_tol=1e-9, abs_tol=1e-9):
        return True
    return not_equals is not None and not math.isclose(value, not_equals, rel_tol=1e-9, abs_tol=1e-9)


def threshold_limits_overlap(above: float | None, below: float | None) -> bool:
    """Whether ``above``/``below`` together cover every possible reading.

    The limits are OR-ed by :func:`threshold_exceeds`, so ``below > above``
    makes any value a hit — the trigger can never clear and
    ``auto_complete_on_recovery`` never fires (#156). ``below == above`` is
    left alone on purpose: on a count sensor 0/0 reads as "anything but 0"
    and does recover.
    """
    return above is not None and below is not None and below > above


def _numeric_entity_value(get_state: StateGetter, entity_id: str, attribute: str | None) -> float | None:
    """Read a numeric value from an entity state/attribute (None when unusable)."""
    state = get_state(entity_id)
    if state is None or state.state in UNAVAILABLE_STATES:
        return None
    try:
        raw = state.attributes.get(attribute) if attribute else state.state
        if raw is None:
            return None
        value = float(raw)
    except (ValueError, TypeError):
        return None
    # "inf" and "nan" are text a sensor can report and no reading: the
    # trigger itself drops them too (review 2026-12-06, M7).
    return value if math.isfinite(value) else None


def evaluate_threshold(
    get_state: StateGetter,
    trigger_config: TriggerConfig,
    entity_ids: list[str],
) -> FallbackResult:
    """Threshold: value above/below a limit; for_minutes only ever deactivates."""
    attribute = trigger_config.get("attribute")
    entity_logic = trigger_config.get("entity_logic", "any")
    for_minutes = trigger_config.get("trigger_for_minutes", 0)
    above = trigger_config.get("trigger_above")
    below = trigger_config.get("trigger_below")
    equals = trigger_config.get("trigger_equals")
    not_equals = trigger_config.get("trigger_not_equals")

    # No entities at all = nothing can ever latch — "not triggered" is a safe
    # verdict (and the boundary pin the mutation suite asserts).
    if not entity_ids:
        return FallbackResult(current_value=None, active=False)

    per_entity: list[bool | None] = []
    last_value: float | None = None
    for eid in entity_ids:
        value = _numeric_entity_value(get_state, eid, attribute)
        if value is None:
            per_entity.append(None)  # no reading: no verdict for this entity
            continue
        last_value = value
        per_entity.append(threshold_exceeds(value, above=above, below=below, equals=equals, not_equals=not_equals))

    # Only READINGS decide. base_trigger deliberately keeps the latch through
    # unavailable blips ("unavailable carries no measurement"); this sweep
    # used to overrule it: a 90 s sensor dropout inside the 5-min window
    # flipped a latched task OK and back, firing state automations twice
    # (bug audit 2026-08-22). Per entity since 2026-10-04: one dropped-out
    # entity of several no longer counts as "not exceeded" either.
    aggregated = _aggregate_known(per_entity, entity_logic)

    active: bool | None
    if for_minutes == 0:
        active = aggregated
    elif aggregated is False:
        # Back in the normal range — safe to deactivate even with for_minutes.
        active = False
    else:
        # for_minutes pending — leave the event-driven timer in charge.
        active = None

    return FallbackResult(current_value=last_value, active=active)


def _finite(raw: Any) -> float | None:
    if isinstance(raw, bool):
        return None
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) else None


def counter_baseline(trigger_config: Mapping[str, Any], entity_id: str | None) -> float | None:
    """THE baseline a delta counter measures *entity_id* against.

    The entity's own living baseline from the Store
    (``_trigger_state[entity].baseline_value`` — moved on every completion),
    else the configured initial ``trigger_baseline_value``. Four copies of
    this lookup had drifted: the coordinator took the FIRST entity's
    baseline for whatever entity's reading it showed, and the sensor
    predictor ignored the Store and forecast from the initial baseline, so a
    serviced odometer task predicted "due now" (bug audit 2026-09-26, DRY
    BR-A10 / SCH-8).
    """
    state = trigger_config.get("_trigger_state")
    if entity_id and isinstance(state, Mapping):
        own = state.get(entity_id)
        if isinstance(own, Mapping) and own.get("baseline_value") is not None:
            return _finite(own["baseline_value"])
    return _finite(trigger_config.get("trigger_baseline_value"))


def counter_progress(
    get_state: StateGetter,
    trigger_config: Mapping[str, Any],
    entity_ids: list[str],
) -> tuple[float | None, float | None]:
    """``(reading, baseline)`` of ONE delta-counter entity — the one furthest
    along — so a progress display never subtracts one entity's baseline from
    another entity's reading. Entities without a live reading only count when
    none has one (then the first with a baseline, reading ``None``)."""
    attribute = trigger_config.get("attribute")
    best: tuple[float, float] | None = None
    fallback_baseline: float | None = None
    for eid in entity_ids:
        baseline = counter_baseline(trigger_config, eid)
        if baseline is None:
            continue
        if fallback_baseline is None:
            fallback_baseline = baseline
        value = _numeric_entity_value(get_state, eid, attribute)
        if value is not None and (best is None or value - baseline > best[0] - best[1]):
            best = (value, baseline)
    if best is not None:
        return best
    return None, fallback_baseline


def evaluate_counter(
    get_state: StateGetter,
    trigger_config: TriggerConfig,
    entity_ids: list[str],
) -> FallbackResult:
    """Counter: value (or delta from a per-entity baseline) reaches a target.

    In delta mode the reported value is the reading of the entity furthest
    along (:func:`counter_progress`), so the coordinator's delta pairs the
    reading with ITS baseline.
    """
    attribute = trigger_config.get("attribute")
    entity_logic = trigger_config.get("entity_logic", "any")
    target = trigger_config.get("trigger_target_value", 0)  # pragma: no mutate (WS-required; default only guards hand-edited data)
    delta_mode = trigger_config.get("trigger_delta_mode", False)

    per_entity: list[bool | None] = []
    last_value: float | None = None
    for eid in entity_ids:
        value = _numeric_entity_value(get_state, eid, attribute)
        if value is None:
            # No reading, no verdict: a dropped-out counter is not "below
            # target" (live installation 2026-10-04, see _aggregate_known).
            per_entity.append(None)
            continue
        last_value = value
        if delta_mode:
            baseline = counter_baseline(trigger_config, eid)
            if baseline is not None and value < baseline:
                # A reading under the baseline is a glitch or a reset the
                # live trigger has not confirmed yet (it keeps its state,
                # counter._evaluate_drop): no verdict. Read as "not reached"
                # it ended the episode the trigger held, and a confirmed
                # reset then found nothing to recover from (audit 2026-10-17).
                per_entity.append(None)
                continue
            per_entity.append(baseline is not None and (value - baseline) >= target)
        else:
            per_entity.append(value >= target)

    if delta_mode:
        reading, _baseline = counter_progress(get_state, trigger_config, entity_ids)
        if reading is not None:
            last_value = reading

    return FallbackResult(current_value=last_value, active=_aggregate_known(per_entity, entity_logic))


def evaluate_state_change(
    trigger_config: TriggerConfig,
    entity_ids: list[str],
) -> FallbackResult:
    """State change: surface the persisted transition count (forum #16).

    Counting stays event-driven; the fallback only reads what the trigger
    persisted so the run count (and the progress header) is visible before
    the target fires.
    """
    trigger_state = trigger_config.get("_trigger_state", {})
    target_changes = trigger_config.get("trigger_target_changes")
    entity_logic = trigger_config.get("entity_logic", "any")

    per_entity: list[bool] = []
    best_count: float | None = None
    for eid in entity_ids:
        cc = trigger_state.get(eid, {}).get("change_count")
        if cc is None:
            # Legacy flat storage
            cc = trigger_config.get("trigger_change_count")
        if cc is None:
            # Never persisted = zero transitions. Contribute False instead of
            # skipping: omitting the entity made "all" quantify over a subset,
            # so one busy door could satisfy an all-of-two config while the
            # other door had never moved (bug audit 2026-08-22 — mirrors
            # evaluate_threshold/counter, which already append False).
            if target_changes:
                per_entity.append(False)
            continue
        count = float(cc)
        best_count = count if best_count is None else max(best_count, count)
        if target_changes:
            per_entity.append(count >= target_changes)

    # No entity has EVER persisted a count → the fallback has nothing to say
    # (active=None keeps the event-driven state untouched). The False
    # contributions above only matter once at least one real count exists.
    active = _aggregate(per_entity, entity_logic) if per_entity and best_count is not None else None
    return FallbackResult(current_value=best_count, active=active)


def evaluate_due_date(
    get_state: StateGetter,
    trigger_config: TriggerConfig,
    entity_ids: list[str],
    now: datetime | None = None,
) -> FallbackResult:
    """Due date: active from ``trigger_days_before`` days before the date the
    entity reports; the reading is the days left (the soonest one)."""
    attribute = trigger_config.get("attribute")
    entity_logic = trigger_config.get("entity_logic", "any")
    days_before = float(trigger_config.get("trigger_days_before") or 0)
    now = now or dt_util.utcnow()
    per_entity: list[bool | None] = []
    soonest: float | None = None
    for eid in entity_ids:
        state = get_state(eid)
        due = None if state is None or state.state in UNAVAILABLE_STATES else due_instant(state.attributes.get(attribute) if attribute else state.state)
        if due is None:
            per_entity.append(None)  # no readable date: no verdict for this entity
            continue
        left = days_until(due, now)
        soonest = left if soonest is None else min(soonest, left)
        per_entity.append(left <= days_before)
    # No readable date at all, or too few to decide: the event-driven latch
    # stays as it is (_aggregate_known).
    return FallbackResult(current_value=soonest, active=_aggregate_known(per_entity, entity_logic))


def evaluate_template(render: TemplateRenderer, trigger_config: TriggerConfig | Mapping[str, Any]) -> FallbackResult:
    """A template rule: its template rendered now (``render``), by the
    rules of helpers/template_rule. Without a verdict (a result that is
    not true or false, a render error, a false while an entity it read
    has no state) the latch stays as it is and the reason goes to the
    panel.
    """
    raw = trigger_config.get(CONF_TRIGGER_VALUE_TEMPLATE)
    text = raw.strip() if isinstance(raw, str) else ""
    if not text:
        return FallbackResult(problem="no template")
    verdict = render(text)
    if verdict.verdict is None:
        return FallbackResult(problem=verdict.problem)
    return FallbackResult(current_value=1.0 if verdict.verdict else 0.0, active=verdict.verdict)


def evaluate_idle(
    get_state: StateGetter,
    trigger_config: TriggerConfig,
    entity_ids: list[str],
) -> FallbackResult:
    """Nothing happened for N days: the quiet so far, counted from the start
    the live trigger keeps on record (``idle_since`` per entity). Without one
    there is no verdict: the live trigger learns it at setup. In the
    "unavailable" mode an entity that reports is not quiet, whatever is on
    record. The kind had no evaluator, so a triggered task read OK on the
    first refresh after every restart and reload (bug review 2026-12-05,
    N10-3)."""
    trigger_state = trigger_config.get("_trigger_state", {})
    raw_days = trigger_config.get(CONF_TRIGGER_IDLE_DAYS)
    idle_days = float(raw_days) if is_number(raw_days) and raw_days > 0 else 7.0
    watches_outage = trigger_config.get(CONF_TRIGGER_IDLE_MODE) == IDLE_UNAVAILABLE

    per_entity: list[bool | None] = []
    longest: float | None = None
    for eid in entity_ids:
        if watches_outage:
            state = get_state(eid)
            if state is not None and state.state not in UNAVAILABLE_STATES:
                per_entity.append(False)
                longest = max(longest or 0.0, 0.0)
                continue
        since = parse_persisted_utc((trigger_state.get(eid) or {}).get("idle_since"))
        if since is None:
            per_entity.append(None)
            continue
        quiet = max((dt_util.utcnow() - since).total_seconds() / 86400, 0.0)
        longest = quiet if longest is None else max(longest, quiet)
        per_entity.append(quiet >= idle_days)

    return FallbackResult(
        current_value=round(longest, 2) if longest is not None else None,
        active=_aggregate_known(per_entity, trigger_config.get("entity_logic", "any")),
    )


def evaluate_runtime(
    trigger_config: TriggerConfig,
    entity_ids: list[str],
) -> FallbackResult:
    """Runtime: reconstruct accumulated hours (+ live on-time while running)."""
    trigger_state = trigger_config.get("_trigger_state", {})
    target_hours = trigger_config.get("trigger_runtime_hours")
    entity_logic = trigger_config.get("entity_logic", "any")

    per_entity: list[bool] = []
    best_hours: float | None = None
    for eid in entity_ids:
        es = trigger_state.get(eid, {})
        seconds = es.get("accumulated_seconds")
        if seconds is None:
            # Never persisted = zero runtime. Contribute False so an "all"
            # config cannot be satisfied by a subset (bug audit 2026-08-22;
            # mirrors evaluate_threshold/counter/state_change).
            if target_hours:
                per_entity.append(False)
            continue
        total = float(seconds)
        on_since = es.get("on_since")
        if on_since:
            # The live runtime trigger's own parser (naive payloads read as
            # UTC so the subtraction below can't raise) — this fallback
            # re-implemented it (DRY audit 2026-09-26 B).
            on_dt = parse_persisted_utc(on_since)
            if on_dt is not None:
                ongoing = max(0.0, (dt_util.utcnow() - on_dt).total_seconds())  # pragma: no mutate (a 1s floor shift vanishes in the 2-decimal rounding)
                # #149: per-session cap — the open window contributes at most
                # what the session may still book (mirrors the live tracker).
                cap = trigger_config.get("trigger_runtime_max_session_seconds")
                if is_number(cap) and cap > 0:
                    booked = es.get("session_booked_seconds") or 0.0
                    ongoing = min(ongoing, max(0.0, float(cap) - float(booked)))
                total += ongoing
        hours = total / 3600.0
        best_hours = hours if best_hours is None else max(best_hours, hours)
        if target_hours:
            per_entity.append(hours >= target_hours)

    # Same rule as evaluate_state_change: without a single persisted value
    # the fallback stays silent instead of asserting False.
    active = _aggregate(per_entity, entity_logic) if per_entity and best_hours is not None else None
    return FallbackResult(
        current_value=round(best_hours, 2) if best_hours is not None else None,
        active=active,
    )
