/** Whether a state rule in the task editor starts due when it is saved
 *  (discussion #325).
 *
 *  A rule "changes to present" made on a sensor that reads "present" already
 *  is due at once: the server leaves "unknown" on record as the state before,
 *  for a fresh single-shot rule that names only a To-side
 *  (helpers/state_rule_start.py, the twin of this module). The editor says so
 *  before the save, with the same conditions:
 *
 *  - the rule fires on one change, names a To-side and no From-side;
 *  - a sensor of it reads one of the To-states now, or every sensor where
 *    all of them must match (a rule on an attribute reads the attribute);
 *  - the rule is fresh: the task is new, the task had another kind of rule or
 *    other sensors, or what the rule waits for was changed while the task is
 *    not triggered. A rule that is only saved again starts nothing. */

import { fieldStates, stateList } from "./state-list";
import { triggerEntityIds } from "./trigger-entities";
import type { TriggerConfig } from "../types";

/** The rule a task had when the editor opened it. */
export interface OpenedRule {
  type: string;
  entityIds: string[];
  from: string[];
  to: string[];
  changes: number;
  /** The attribute it read instead of the state. */
  attribute?: string;
  /** The task is triggered: its rule has counted. */
  triggered: boolean;
}

/** What the editor's state rule fields hold. */
export interface StateRuleDraft {
  entityIds: readonly string[];
  /** The From and To fields, one state per line. */
  from: string;
  to: string;
  /** The field for the number of changes ("" is one). */
  changes: string;
  /** The attribute the rule reads instead of the state. */
  attribute?: string;
  /** Several sensors: one of them is enough, or all must match. */
  entityLogic?: "any" | "all";
}

const UNUSABLE = new Set(["unavailable", "unknown"]);
/** What a rule reads from an entity now, or null when that is nothing it can
 *  match: the entity is unavailable, unknown or gone, or it has no such
 *  attribute. An attribute's value counts as text (`true` is "true"). */
export function watchedValue(
  entity: { state: string; attributes?: Record<string, unknown> } | null | undefined,
  attribute?: string | null,
): string | null {
  if (!entity || UNUSABLE.has(entity.state)) return null;
  const value = attribute ? entity.attributes?.[attribute] : entity.state;
  const text = value === null || value === undefined ? "" : String(value);
  return text === "" || UNUSABLE.has(text) ? null : text;
}

const norm = (state: string): string => state.trim().toLowerCase();
const key = (states: readonly string[]): string => states.map(norm).sort().join("\n");

export function openedRule(tc: TriggerConfig | null | undefined, triggered: boolean): OpenedRule | null {
  if (!tc?.type) return null;
  return {
    type: tc.type,
    entityIds: triggerEntityIds(tc),
    from: stateList(tc.trigger_from_state),
    to: stateList(tc.trigger_to_state),
    changes: tc.trigger_target_changes || 1,
    ...(tc.attribute ? { attribute: tc.attribute } : {}),
    triggered,
  };
}

function changesOf(field: string): number {
  const n = parseInt(field || "1", 10);
  return Number.isFinite(n) ? n : 1;
}

/** Whether the server starts the rule over, or lets it start due, on save. */
function isFresh(draft: StateRuleDraft, opened: OpenedRule | null): boolean {
  if (!opened || opened.type !== "state_change") return true;
  // The entities in their order, as the server compares them.
  if (opened.entityIds.join("\n") !== draft.entityIds.join("\n")) return true;
  const sameWait =
    key(opened.from) === key(fieldStates(draft.from)) &&
    key(opened.to) === key(fieldStates(draft.to)) &&
    opened.changes === changesOf(draft.changes) &&
    (opened.attribute || "") === (draft.attribute || "");
  return !sameWait && !opened.triggered;
}

/** The sensor that makes the task due on save, or null. `opened` is the
 *  rule the task had (null for a new task or a copy). */
export function sensorStartingDue(
  states: Record<string, { state: string; attributes?: Record<string, unknown> } | undefined> | null | undefined,
  draft: StateRuleDraft,
  opened: OpenedRule | null,
): string | null {
  const to = new Set(fieldStates(draft.to).map(norm));
  if (!to.size || fieldStates(draft.from).length || changesOf(draft.changes) !== 1) return null;
  if (!isFresh(draft, opened)) return null;
  const matching = draft.entityIds.filter((entityId) => {
    const value = watchedValue(states?.[entityId], draft.attribute);
    return value !== null && to.has(norm(value));
  });
  if (draft.entityLogic === "all" && matching.length < draft.entityIds.length) return null;
  return matching[0] ?? null;
}
