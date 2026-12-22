/** Passed or failed: a completion that says how the work went (D#321).
 *
 * Mirrors `helpers/result_check.py`. A task can ask for the result when it
 * is completed (`ask_result`); the history entry keeps the answer
 * (`result`). For a failed one the task says what follows (`on_fail`): one
 * task of the same object becomes due at once, and tasks of the object
 * (the task itself too) pause until that one is done.
 */
import { t } from "../styles";
import type { MaintenanceTask, OnFail } from "../types";

export type CompletionResult = "passed" | "failed";

/** The answers, in the order they are asked
 *  (tests/test_frontend_const_parity.py pins them to the server's). */
export const COMPLETION_RESULTS: readonly CompletionResult[] = ["passed", "failed"];

/** The locale key of an answer. */
export const RESULT_LABELS: Record<CompletionResult, string> = {
  passed: "result_passed",
  failed: "result_failed",
};

/** A stored result as one of the answers, or null. */
export function resultOf(value: unknown): CompletionResult | null {
  return value === "passed" || value === "failed" ? value : null;
}

/** Does completing the task ask whether it passed or failed? */
export function asksResult(task: Pick<MaintenanceTask, "ask_result"> | null | undefined): boolean {
  return task?.ask_result === true;
}

/** One task of an object, as far as a rule needs it. */
export interface SiblingTask {
  id: string;
  name: string;
}

type ListedTask = { id: string; name: string; archived_at?: string | null };

/** The tasks a rule can name: the object's other tasks, without the
 *  retired ones (nothing makes those due), in the object's order. One the
 *  rule names already stays, so the form shows what is stored. */
export function siblingTasks(
  tasks: ReadonlyArray<ListedTask> | null | undefined,
  ownId: string | null,
  keep: readonly string[] = [],
): SiblingTask[] {
  return (tasks ?? [])
    .filter((task) => task.id !== ownId && (!task.archived_at || keep.includes(task.id)))
    .map((task) => ({ id: task.id, name: task.name }));
}

/** What the editor holds of the rule. */
export interface OnFailDraft {
  due: string;
  pause: readonly string[];
  pauseSelf: boolean;
}

/** The rule as it is saved: null without a task to make due (or without
 *  the question: nobody says that it failed then). */
export function onFailPayload(ask: boolean, draft: OnFailDraft): OnFail | null {
  if (!ask || !draft.due) return null;
  const pause = draft.pause.filter((id, i) => id !== draft.due && draft.pause.indexOf(id) === i);
  return {
    due: draft.due,
    ...(pause.length ? { pause } : {}),
    ...(draft.pauseSelf ? { pause_self: true } : {}),
  };
}

/** What a failed result does, in the tasks' names: the one that becomes
 *  due and the ones that pause (`self`: the task itself among them).
 *  `nothing`: `due` cannot become due now, so nothing follows. */
export interface FailedOutcome {
  due: string;
  paused: string[];
  nothing?: true;
  /** The day the task that becomes due was last done, when there is one. */
  done?: string;
}

/** A sibling, as far as what a failed result does with it goes. */
type FollowTask = Pick<MaintenanceTask, "id" | "name">
  & Partial<Pick<MaintenanceTask,
    "archived_at" | "enabled" | "is_done" | "paused_at" | "paused_for" | "last_performed" | "trigger_config" | "trigger_active" | "status">>;

/** The ids of the tasks a paused task waits for; none for a pause by hand. */
function waitIds(task: Partial<Pick<MaintenanceTask, "paused_at" | "paused_for">> | null | undefined): string[] {
  return task?.paused_at ? Object.keys(task.paused_for ?? {}) : [];
}

/** Does the server leave this task alone instead of making it due
 *  (coordinator_lifecycle `_async_make_due`)? It is archived, switched off,
 *  done for good or paused, or it needs its sensor and its schedule both
 *  and the sensor is quiet (the server reads only the rule's "all", with an
 *  interval or without: bug round 2026-12-22, F2). One that waits for `failedId` itself is let go
 *  first and does become due, unless it waits for another one too. */
function cannotBecomeDue(task: FollowTask, failedId: string): boolean {
  if (task.archived_at || task.enabled === false || task.is_done) return true;
  if (task.paused_at && waitIds(task).join() !== failedId) return true;
  const needsBoth = task.trigger_config?.trigger_combinator === "all";
  // Due already, it keeps its date and the others still wait for it.
  return needsBoth && !task.trigger_active && task.status !== "overdue" && task.status !== "triggered";
}

/** What a failed result of `task` does, or null: it does not ask, has no
 *  rule, or the task to make due is gone. Left out of the paused ones: a
 *  task that is gone, and one the server does not pause (archived, or
 *  paused by hand; one that waits already waits for this one as well). */
export function failedOutcome(
  task: Pick<MaintenanceTask, "id" | "name" | "ask_result" | "on_fail"> | null | undefined,
  tasks: ReadonlyArray<FollowTask> | null | undefined,
): FailedOutcome | null {
  const rule = asksResult(task) ? task!.on_fail : null;
  if (!rule || typeof rule.due !== "string") return null;
  const byId = (id: string) => (tasks ?? []).find((other) => other.id === id);
  const due = byId(rule.due);
  if (!due?.name) return null;
  if (cannotBecomeDue(due, task!.id)) return { due: due.name, paused: [], nothing: true };
  const paused = (rule.pause ?? [])
    .map(byId)
    .filter((other): other is FollowTask => !!other?.name && !other.archived_at && (!other.paused_at || waitIds(other).length > 0))
    .map((other) => other.name);
  if (rule.pause_self && task!.name) paused.push(task!.name);
  return { due: due.name, paused, ...(due.last_performed ? { done: due.last_performed.slice(0, 10) } : {}) };
}

/** What a failed result does, as the sentence under the question. `day`: the
 *  day it is entered for; with the follow-up task done after it, the server
 *  leaves that one alone. */
export function failedOutcomeText(outcome: FailedOutcome, lang: string, day?: string): string {
  if (outcome.nothing || (day && outcome.done && outcome.done > day)) return t("result_failed_note_nothing", lang).split("{task}").join(outcome.due);
  const key = outcome.paused.length ? "result_failed_note_pause" : "result_failed_note";
  return t(key, lang).split("{task}").join(outcome.due).split("{tasks}").join(outcome.paused.join(", "));
}

/** The names of the tasks a paused task waits for (failed results paused
 *  it); none: not paused that way, or those tasks are gone. */
export function waitsForNames(
  task: Pick<MaintenanceTask, "paused_at" | "paused_for"> | null | undefined,
  tasks: ReadonlyArray<{ id: string; name: string }> | null | undefined,
): string[] {
  const ids = waitIds(task);
  return (tasks ?? []).filter((other) => ids.includes(other.id)).map((other) => other.name);
}

/** Is the task's moved date one a failed result gave it? Other tasks wait
 *  for it then. The date was brought forward, so "Postponed" is wrong. */
export function broughtForward(
  taskId: string,
  tasks: ReadonlyArray<Pick<MaintenanceTask, "paused_at" | "paused_for">> | null | undefined,
): boolean {
  return (tasks ?? []).some((other) => waitIds(other).includes(taskId));
}

/** The colour of an answer where the history draws its kinds in colour. */
export const RESULT_COLORS: Record<CompletionResult, string> = {
  passed: "var(--success-color, #4caf50)",
  failed: "var(--error-color, #f44336)",
};

/** The icon of an answer: the shape says it too, not the colour alone. */
export const RESULT_ICONS: Record<CompletionResult, string> = {
  passed: "mdi:check-circle",
  failed: "mdi:close-circle",
};
