"""How a state rule compares an entity's state with the one it names: case
and the blanks around it do not count ("Finished " is "finished"). The state
change trigger and the Done-when rule each had a copy (DRY audit 2026-10-30,
BR6-B8).

A state rule's From and To side each name one state or several (#167
follow-up): ``"off"`` or ``["off", "standby"]``. One state is stored as the
plain string it always was, several as a list in the order they were entered;
nothing (absent, ``None``, an empty list) means any state. The trigger, the
validation of what comes in and the options flow read the two sides through
the helpers below."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from ..const import UNAVAILABLE_STATES

if TYPE_CHECKING:
    from homeassistant.core import State


def watched_text(state: State, attribute: str | None) -> str:
    """What a state rule compares: the entity's state, or the attribute the
    rule names. An entity without a state has no attribute to read either; an
    attribute that is not there reads as an empty text, which no rule names.
    The rule read the state whatever it named (bug audit 2026-12-22, T3)."""
    if not attribute or state.state in UNAVAILABLE_STATES:
        return state.state
    value = state.attributes.get(attribute)
    return "" if value is None else str(value)


def norm_state(value: str | None) -> str | None:
    """The state as a rule compares it."""
    return value.strip().casefold() if isinstance(value, str) else value


def state_list(value: Any) -> list[str]:
    """The states one side of a rule names, as they are stored: a string or
    a list of them, trimmed, without blanks and without a state named twice
    (compared as ``norm_state`` does), in the order entered. Anything else
    names none."""
    entries = [value] if isinstance(value, str) else value if isinstance(value, (list, tuple)) else []
    seen: set[str] = set()
    states: list[str] = []
    for entry in entries:
        if not isinstance(entry, str):
            continue
        state = entry.strip()
        key = state.casefold()
        if state and key not in seen:
            seen.add(key)
            states.append(state)
    return states


def stored_states(states: list[str]) -> str | list[str] | None:
    """The shape a side is stored in: one state as the plain string (stored
    rules, backups and exports from before stay as they are), several as the
    list, none as ``None`` (the key is left out)."""
    if not states:
        return None
    return states[0] if len(states) == 1 else list(states)


def state_set(value: Any) -> frozenset[str] | None:
    """One side of a rule as the trigger compares it: the states it names,
    or ``None`` for any state.

    A stored plain string is the one state it always was, whatever it holds.
    A list names its states (an empty one names any). A value that is neither
    (a number in a hand-edited entry) matches no state, as before."""
    if value is None:
        return None
    if isinstance(value, str):
        return frozenset({value.strip().casefold()})
    if isinstance(value, (list, tuple)):
        states = frozenset(s.casefold() for s in state_list(value))
        return states or None
    return frozenset()


def between_selected(states: frozenset[str], old: str | None, new: str | None) -> bool:
    """Whether *old* → *new* is a move between two different states of the
    same side (``off`` → ``standby`` with both named). With one state named
    there is no such move."""
    before, after = norm_state(old), norm_state(new)
    return before != after and before in states and after in states
