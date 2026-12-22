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
 *  due and the ones that pause (`self`: the task itself among them). */
export interface FailedOutcome {
  due: string;
  paused: string[];
}

/** What a failed result of `task` does, or null: it does not ask, has no
 *  rule, or the task to make due is gone. A paused task that is gone is
 *  left out. */
export function failedOutcome(
  task: Pick<MaintenanceTask, "id" | "name" | "ask_result" | "on_fail"> | null | undefined,
  tasks: ReadonlyArray<{ id: string; name: string }> | null | undefined,
): FailedOutcome | null {
  const rule = asksResult(task) ? task!.on_fail : null;
  if (!rule || typeof rule.due !== "string") return null;
  const nameOf = (id: string) => (tasks ?? []).find((other) => other.id === id)?.name ?? null;
  const due = nameOf(rule.due);
  if (!due) return null;
  const paused = (rule.pause ?? []).map(nameOf).filter((name): name is string => !!name);
  if (rule.pause_self && task!.name) paused.push(task!.name);
  return { due, paused };
}

/** What a failed result does, as the sentence under the question. */
export function failedOutcomeText(outcome: FailedOutcome, lang: string): string {
  const key = outcome.paused.length ? "result_failed_note_pause" : "result_failed_note";
  return t(key, lang).split("{task}").join(outcome.due).split("{tasks}").join(outcome.paused.join(", "));
}

/** The name of the task a paused task waits for (a failed result paused
 *  it), or null: not paused that way, or that task is gone. */
export function waitsForName(
  task: Pick<MaintenanceTask, "paused_at" | "paused_for"> | null | undefined,
  tasks: ReadonlyArray<{ id: string; name: string }> | null | undefined,
): string | null {
  if (!task?.paused_at || !task.paused_for) return null;
  return (tasks ?? []).find((other) => other.id === task.paused_for)?.name ?? null;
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
