/** A state rule's From and To side each name one state or several (#167
 *  follow-up): `"off"` or `["off", "standby"]`. One state is stored as the
 *  plain string it always was, several as a list in the order entered, and
 *  nothing (absent, null, an empty list) means any state. The backend twin
 *  is helpers/state_match.py; every reader of `trigger_from_state` /
 *  `trigger_to_state` goes through here. */

/** The most states one side takes: const.MAX_TRIGGER_STATES
 *  (tests/test_frontend_const_parity.py pins it). */
export const MAX_TRIGGER_STATES = 8;

/** One side of a rule as it is stored. */
export type StatesValue = string | readonly string[] | null | undefined;

/** The states a side names: trimmed, without blanks and without a state
 *  named twice (case does not count), in the order entered. */
export function stateList(value: StatesValue): string[] {
  const entries = typeof value === "string" ? [value] : Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  const states: string[] = [];
  for (const entry of entries) {
    if (typeof entry !== "string") continue;
    const state = entry.trim();
    const key = state.toLowerCase();
    if (!state || seen.has(key)) continue;
    seen.add(key);
    states.push(state);
  }
  return states;
}

/** The shape a side is stored in: one state as the plain string, several as
 *  the list, none as undefined (the key is left out). */
export function storedStates(states: readonly string[]): string | string[] | undefined {
  if (!states.length) return undefined;
  return states.length === 1 ? states[0] : [...states];
}

/** The task dialog keeps a side as one string like its other fields: one
 *  state per line. A state can hold a comma ("Wash, rinse"), never a line
 *  break; one state is the string it always was. */
const FIELD_SEPARATOR = "\n";

/** Storage (or a list from a picker) → the dialog's field. */
export function statesField(value: StatesValue): string {
  return stateList(value).join(FIELD_SEPARATOR);
}

/** The dialog's field → the states it names. */
export function fieldStates(field: string | null | undefined): string[] {
  return stateList((field ?? "").split(FIELD_SEPARATOR));
}
