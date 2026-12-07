/** Standing in on a rotation (#293): what the completion dialog shows.
 *
 * A rotation hands a task on when it is completed. Done by somebody other
 * than the person on duty, that passed them over: the daughter was out, the
 * mother took the bins out, and the next one up was the sister. Now the
 * person on duty keeps the turn when somebody else of the rotation did it.
 *
 * The server decides (`helpers/assignees.py` keeps_turn_for); `keepsTurnFor`
 * is its twin, so the dialog can say what will happen before the tap. Both
 * read `__tests__/fixtures/stand-in-vectors.json`.
 */

import type { HAUser } from "../types";

/** The task fields the rule reads. */
export interface RotatingTask {
  assignee_pool?: string[] | null;
  rotation_strategy?: string | null;
  responsible_user_id?: string | null;
}

/** Rotations that hand a task on when it is completed. least_completed
 *  counts who did it, by_weekday reads the due date: no turn to keep. */
const HANDED_ON = new Set(["round_robin", "random"]);

function poolOf(task: RotatingTask): string[] {
  return [...new Set((task.assignee_pool || []).filter((id) => typeof id === "string" && id))];
}

/** The person on duty when the turn stays theirs, else null. `keepTurn` is
 *  the dialog's answer (null: nobody said, the rule decides). `away` are the
 *  deactivated accounts: no turn is kept for one of them, whatever the
 *  answer, or the task stayed with an account nobody can use. */
export function keepsTurnFor(
  task: RotatingTask,
  completedBy: string | null | undefined,
  keepTurn: boolean | null = null,
  away: readonly string[] = [],
): string | null {
  const pool = poolOf(task);
  const onDuty = task.responsible_user_id;
  if (!HANDED_ON.has(task.rotation_strategy || "") || pool.length < 2) return null;
  if (typeof onDuty !== "string" || !pool.includes(onDuty) || !completedBy || completedBy === onDuty) return null;
  if (away.includes(onDuty)) return null;
  const stays = keepTurn === null ? pool.includes(completedBy) : keepTurn;
  return stays ? onDuty : null;
}

/** The people of the rotation whose account is deactivated: in the pool and
 *  not among the household's accounts (the list leaves a deactivated account
 *  out). Nobody while there is no list: nothing is known then. */
export function awayOf(rotation: RotatingTask, users: readonly HAUser[] | null | undefined): string[] {
  if (!users || users.length === 0) return [];
  return poolOf(rotation).filter((id) => !users.some((u) => u.id === id));
}

/** What the dialog needs of a task on a rotation; null for any other task
 *  (no "Completed by" row then). */
export function rotationOf(task: RotatingTask | null | undefined): RotatingTask | null {
  if (!task || !task.rotation_strategy || poolOf(task).length < 2) return null;
  return {
    assignee_pool: poolOf(task),
    rotation_strategy: task.rotation_strategy,
    responsible_user_id: task.responsible_user_id ?? null,
  };
}

/** Is this account a person? Not when several people use it (Settings →
 *  Shared devices): the kitchen tablet did no chore. */
function isPerson(viewerId: string | null | undefined, users: readonly HAUser[]): viewerId is string {
  return !!viewerId && !users.some((u) => u.id === viewerId && u.is_shared_device);
}

/** The people to choose from: everybody of the rotation whose account is
 *  in use, and the viewer when they are a person outside it (a parent who
 *  takes no turn). */
export function doneByChoices(rotation: RotatingTask, viewerId: string | null | undefined, users: readonly HAUser[]): string[] {
  const away = awayOf(rotation, users);
  const pool = poolOf(rotation).filter((id) => !away.includes(id));
  return isPerson(viewerId, users) && !pool.includes(viewerId) ? [...pool, viewerId] : pool;
}

/** Who the dialog starts with: the viewer (their account is who they are),
 *  on a shared device the person on duty. The same the server assumes when
 *  the dialog names nobody. Nobody when the person on duty is no choice
 *  (their account is deactivated): somebody has to be tapped. */
export function defaultDoneBy(rotation: RotatingTask, viewerId: string | null | undefined, users: readonly HAUser[]): string | null {
  if (isPerson(viewerId, users)) return viewerId;
  const onDuty = rotation.responsible_user_id;
  if (typeof onDuty !== "string" || !onDuty || awayOf(rotation, users).includes(onDuty)) return null;
  return onDuty;
}
