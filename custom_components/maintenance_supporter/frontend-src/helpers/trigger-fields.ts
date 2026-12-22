/** The per-type fields of one sensor rule as the task dialog edits them:
 *  string-typed like the form inputs, coerced on save. The flat trigger
 *  form, every compound condition and the beta editor's rule row read them
 *  through these rules only. */

import type { TriggerConfig, TriggerType } from "../types";
import { fieldStates, statesField, storedStates } from "./state-list";

/** The per-type trigger fields BOTH editors own — the flat trigger form and
 *  every compound condition. The flat form used to hydrate and serialize
 *  them with its own copy of the rules below, and the copies had drifted:
 *  a compound state_change condition dropped its #136 hold time
 *  (`trigger_for_minutes`, a managed key, so not carried either) on every
 *  save (DRY audit 2026-09-26). */
export interface TriggerTypeFields {
  type: TriggerType;
  attribute: string; // "" = use the entity state
  above: string;
  below: string;
  equals: string;
  notEquals: string;
  forMinutes: string;
  targetValue: string;
  deltaMode: boolean;
  /** One state, or several with one per line (helpers/state-list.ts). */
  fromState: string;
  toState: string;
  targetChanges: string;
  runtimeHours: string;
  /** One state per line, like From and To: a state can hold a comma. */
  onStates: string;
  daysBefore: string;
  /** D#275: quiet for this many days; no change (default) or unavailable. */
  idleDays: string;
  idleMode: "no_change" | "unavailable";
  /** A template rule's Jinja text. */
  template: string;
}

/** The fields of a new, empty rule. */
export function emptyTypeFields(): TriggerTypeFields {
  return {
    type: "threshold", attribute: "", above: "", below: "",
    equals: "", notEquals: "", forMinutes: "0",
    targetValue: "", deltaMode: false, fromState: "", toState: "",
    targetChanges: "", runtimeHours: "", onStates: "", daysBefore: "0",
    idleDays: "7", idleMode: "no_change", template: "",
  };
}

/** Storage → form for the shared per-type fields. */
export function typeFieldsFromConfig(c: TriggerConfig): TriggerTypeFields {
  return {
    type: c.type || "threshold",
    attribute: c.attribute || "",
    above: c.trigger_above?.toString() ?? "",
    below: c.trigger_below?.toString() ?? "",
    equals: c.trigger_equals?.toString() ?? "",
    notEquals: c.trigger_not_equals?.toString() ?? "",
    forMinutes: c.trigger_for_minutes?.toString() ?? "0",
    targetValue: c.trigger_target_value?.toString() ?? "",
    deltaMode: c.trigger_delta_mode || false,
    fromState: statesField(c.trigger_from_state),
    toState: statesField(c.trigger_to_state),
    targetChanges: c.trigger_target_changes?.toString() ?? "",
    runtimeHours: c.trigger_runtime_hours?.toString() ?? "",
    onStates: statesField(c.trigger_on_states),
    daysBefore: c.trigger_days_before?.toString() ?? "0",
    idleDays: c.trigger_idle_days?.toString() ?? "7",
    idleMode: c.trigger_idle_mode === "unavailable" ? "unavailable" : "no_change",
    template: typeof c.value_template === "string" ? c.value_template : "",
  };
}

/** Form → storage: writes the shared per-type fields onto `c` (only the
 *  ones the type uses; unparsable numbers are left out). */
export function applyTypeFields(c: TriggerConfig, d: TriggerTypeFields): void {
  if (d.type === "template") {
    // A template watches no entity: no attribute, nothing but its text.
    c.value_template = d.template.trim();
    return;
  }
  if (d.attribute) c.attribute = d.attribute;
  const forMinutes = parseInt(d.forMinutes, 10);
  if (d.type === "threshold") {
    const a = parseFloat(d.above); if (!isNaN(a)) c.trigger_above = a;
    const b = parseFloat(d.below); if (!isNaN(b)) c.trigger_below = b;
    const eq = parseFloat(d.equals); if (!isNaN(eq)) c.trigger_equals = eq;
    const ne = parseFloat(d.notEquals); if (!isNaN(ne)) c.trigger_not_equals = ne;
    if (!isNaN(forMinutes)) c.trigger_for_minutes = forMinutes;
  } else if (d.type === "counter") {
    const v = parseFloat(d.targetValue); if (!isNaN(v)) c.trigger_target_value = v;
    c.trigger_delta_mode = d.deltaMode;
  } else if (d.type === "state_change") {
    // One state as the plain string, several as a list (#167 follow-up).
    const from = storedStates(fieldStates(d.fromState));
    if (from !== undefined) c.trigger_from_state = from;
    const to = storedStates(fieldStates(d.toState));
    if (to !== undefined) c.trigger_to_state = to;
    const n = parseInt(d.targetChanges, 10); if (!isNaN(n)) c.trigger_target_changes = n;
    // #136: the new state must hold this long before a change counts.
    if (!isNaN(forMinutes)) c.trigger_for_minutes = forMinutes;
  } else if (d.type === "runtime") {
    const h = parseFloat(d.runtimeHours); if (!isNaN(h)) c.trigger_runtime_hours = h;
    const on = fieldStates(d.onStates);
    if (on.length > 0) c.trigger_on_states = on;
  } else if (d.type === "due_date") {
    const days = parseInt(d.daysBefore, 10);
    c.trigger_days_before = isNaN(days) ? 0 : days;
  } else if (d.type === "idle") {
    const days = parseInt(d.idleDays, 10);
    c.trigger_idle_days = isNaN(days) || days < 1 ? 7 : days;
    if (d.idleMode === "unavailable") c.trigger_idle_mode = "unavailable";
  }
}

/** The fields as a stored rule without its entities (what the rule says). */
export function configFromTypeFields(d: TriggerTypeFields): TriggerConfig {
  const c = { type: d.type } as TriggerConfig;
  applyTypeFields(c, d);
  return c;
}

/** The keys the server refuses a template rule's text with (strings.json
 *  `exceptions`; helpers/template_rule.py and websocket/tasks_crud.py). */
const TEMPLATE_REFUSAL_KEYS = new Set(["template_missing", "template_too_long", "template_invalid", "template_not_boolean", "template_admin_only"]);

/** Whether a refused save is about the template rule's text: the dialog
 *  shows such a refusal at the template field. */
export function isTemplateRefusal(error: unknown): boolean {
  const e = (typeof error === "object" && error !== null ? error : {}) as { translation_key?: string; error?: { translation_key?: string } };
  return TEMPLATE_REFUSAL_KEYS.has(e.translation_key ?? e.error?.translation_key ?? "");
}
