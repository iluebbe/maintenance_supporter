/**
 * Pure helper for the panel's Calendar tab (v1.5.0+).
 *
 * Given the loaded objects, a window in days, and an optional user filter,
 * produce a flat day-bucketed event list ready for rendering.
 *
 * Recurring projection (time-based tasks): the first occurrence is the task's
 * next_due (or "today" if overdue/triggered). Subsequent occurrences are
 * projected by adding interval_days repeatedly until the window end, capped
 * at MAX_OCCURRENCES_PER_TASK to prevent absurdly small intervals (e.g. a
 * 1-day-interval task in a 30-day window would otherwise produce 30 entries).
 *
 * Weekdays / nth-weekday / day-of-month / calendar schedules (#266): their
 * dates cannot be stepped by adding days, so the backend sends them as
 * `upcoming_dates` (computed by the schedule engine) and they are drawn as
 * given, under the same cap. So are those of an interval with a season, an
 * end or the planned anchor (bug round 2026-12-22, H4).
 *
 * A rotation (D#284) brings its dates with the person on duty for each
 * (`upcoming_turns`), and they are drawn as given too. Under a person filter
 * the cap counts that person's dates, not everybody's: of a daily task two
 * people share, each sees five of their own days, not the two or three that
 * fall among the next five.
 *
 * Sensor-triggered tasks: only next_due is shown — we have no honest way to
 * predict when a sensor will next fire.
 */

import type { HistoryEntry, MaintenanceObjectResponse } from "../types";
import { entrySpend } from "./parts-cost";
import { intervalSpanDays } from "./interval";
import { isUrgentStatus, statusRank } from "../status-constants";
import { taskIsFor } from "./assignees";
import { addDaysIso, stampDate } from "./ha-time";

export const MAX_OCCURRENCES_PER_TASK = 5;

export interface CalendarEvent {
  /** ISO date string (YYYY-MM-DD) — the day this event is bucketed under. */
  date: string;
  entry_id: string;
  task_id: string;
  task_name: string;
  object_name: string;
  status: string;        // "ok" | "due_soon" | "overdue" | "triggered"
  days_until_due: number | null;
  /** True if this is a projected recurrence (not the actual next_due). */
  projected: boolean;
  schedule_type: string;
  interval_days: number | null;
  /** v2.6.3 (#59): interval unit so the "every N …" label + projection match. */
  interval_unit?: string | null;
  responsible_user_id: string | null;
  avg_cost: number | null;
  /** v1.5.1: source indicator. */
  adaptive_enabled: boolean;
  /** v1.5.1: sensor prediction confidence ("low" | "medium" | "high") or null
   *  for time-based / no prediction available. */
  prediction_confidence: string | null;
  /** v2.2.0 — for past-window events, the original ISO timestamp of the
   *  underlying history entry. The history-edit WS uses this as the stable
   *  identifier (see ws_update_history_entry / original_timestamp). null
   *  for forward-projected / next_due events. */
  history_timestamp?: string | null;
  /** v2.2.0 — history entry type for past events
   *  ("completed" | "reset" | "skipped" | "triggered"). null for future. */
  history_type?: string | null;
  /** v2.2.0 — original cost / notes / duration from the history entry,
   *  so the past-events list shows what really happened (not avg_cost). */
  history_cost?: number | null;
  history_notes?: string | null;
  history_duration?: number | null;
}

export interface CalendarDayBucket {
  date: string;          // ISO date YYYY-MM-DD
  events: CalendarEvent[];
}

/** The N consecutive ISO dates of a window starting at `today` ("YYYY-MM-DD"). */
export function buildWindowDates(today: string, windowDays: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < windowDays; i++) out.push(addDaysIso(today, i));
  return out;
}

/** Average recorded cost across history rows that HAVE a cost (mean of
 *  non-null `cost` values). Note this differs from the panel KPI, which divides
 *  total_cost by times_performed — completions without a recorded cost are
 *  counted differently. This mean is used only for the calendar tooltip — what
 *  the next occurrence will likely cost, so a credit (#200) stays out. */
function computeAvgCost(history: ReadonlyArray<HistoryEntry> | undefined): number | null {
  if (!history || history.length === 0) return null;
  // What each entry counts (#104), not only the typed cost.
  const costs = history.map((h) => entrySpend(h)).filter((c): c is number => c !== null && c >= 0);
  if (costs.length === 0) return null;
  return costs.reduce((a, b) => a + b, 0) / costs.length;
}

interface ProjectionInput {
  windowStart: string;
  windowEnd: string;   // inclusive
  task: any;           // panel's task shape from MaintenanceObjectResponse
  entryId: string;
  objectName: string;
  /** How many occurrences at most (default MAX_OCCURRENCES_PER_TASK). */
  limit?: number;
}

type Turn = { date: string; user_id: string | null };

/** D#284: shared by two or more people who take turns. */
function rotates(task: ProjectionInput["task"]): boolean {
  return (task.assignee_pool?.length ?? 0) >= 2 && !!task.rotation_strategy;
}

/** The server's coming turns: the next due date first, then the dates after it. */
function turnsOf(task: ProjectionInput["task"]): Turn[] {
  return Array.isArray(task.upcoming_turns) ? task.upcoming_turns : [];
}

/** D#284: whose turn a coming date of a rotating task is; the current
 *  person carried forward read as theirs for good. Unknown (a date past the
 *  coming turns, a random rotation) is nobody's name. */
function turnOn(task: ProjectionInput["task"], date: string): string | null {
  if (!rotates(task)) return task.responsible_user_id ?? null;
  return turnsOf(task).find((turn) => turn.date === date)?.user_id ?? null;
}

/**
 * Project up to `limit` (MAX_OCCURRENCES_PER_TASK) occurrences for a single
 * task. Returns events keyed by their bucketed date.
 */
function projectTask(input: ProjectionInput): CalendarEvent[] {
  const { windowStart, windowEnd, task, entryId, objectName } = input;
  const limit = input.limit ?? MAX_OCCURRENCES_PER_TASK;
  const out: CalendarEvent[] = [];

  const baseEvent = (date: string, projected: boolean): CalendarEvent => ({
    date,
    entry_id: entryId,
    task_id: task.id,
    task_name: task.name,
    object_name: objectName,
    // Projected recurrences are hypothetical future occurrences that assume
    // the current cycle resolves on schedule. If the parent task is currently
    // overdue/triggered, carrying that status forward to the projection (e.g.
    // "OVERDUE 211d" on the May 7 projection of a 7-day-interval task) is
    // misleading — the projection IS the assumption that the user completes
    // it today, so the projected slot should read as a fresh "ok" event.
    status: projected && isUrgentStatus(task.status)
      ? "ok"
      : task.status,
    days_until_due: projected ? null : (task.days_until_due ?? null),
    projected,
    schedule_type: task.schedule_type,
    interval_days: task.interval_days ?? null,
    interval_unit: task.interval_unit ?? null,
    responsible_user_id: projected ? turnOn(task, date) : (task.responsible_user_id ?? null),
    avg_cost: computeAvgCost(task.history),
    adaptive_enabled: !!task.adaptive_config?.enabled,
    prediction_confidence: task.threshold_prediction_confidence ?? null,
  });

  // Step between projected occurrences, unit-aware (issue #59): a weeks/months/
  // years interval must advance by its real day-span, not the raw count (else a
  // "1 year" task projects at 1-day steps and spams the window).
  const stepDays = Math.max(
    1, Math.round(intervalSpanDays(task.interval_days, task.interval_unit)),
  );

  // #266: a calendar-kind schedule brings its coming dates from the engine,
  // and so does a rotation (D#284): the dates after the first of its turns,
  // so every drawn date has its person (a random one knows only the first).
  const isDate = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const scheduled: string[] = Array.isArray(task.upcoming_dates) ? task.upcoming_dates.filter(isDate) : [];
  // The turns reach further than the schedule's five dates (as far as it
  // takes for everybody to have five), so a rotating task steps them whenever
  // they reach at least as far: under "My tasks" a person with two weekdays
  // of a Mon-Fri task saw the two dates among the next five and nothing
  // after. A random rotation knows only its first turn, and a task overdue
  // for months may know few: both keep the schedule's dates (bug review
  // 2026-12-05, F10-2).
  const turnDates: string[] = rotates(task) ? turnsOf(task).slice(1).map((turn) => turn.date).filter(isDate) : [];
  const lastScheduled = scheduled.length ? scheduled[scheduled.length - 1] : "";
  const upcoming: string[] = turnDates.length && turnDates[turnDates.length - 1] >= lastScheduled ? turnDates : scheduled;
  const pushUpcoming = (after: string): void => {
    for (const d of upcoming) {
      if (out.length >= limit) break;
      if (d > after && d >= windowStart && d <= windowEnd) out.push(baseEvent(d, true));
    }
  };

  // Overdue / triggered → bucket on today (windowStart) regardless of next_due
  if (isUrgentStatus(task.status)) {
    out.push(baseEvent(windowStart, false));
    if (upcoming.length) {
      pushUpcoming(windowStart);
      return out;
    }
    // Continue projecting from "today" forward for time-based tasks
    if (task.schedule_type === "time_based" && task.interval_days && task.interval_days > 0) {
      let cursor = addDaysIso(windowStart, stepDays);
      let count = 1;
      while (cursor <= windowEnd && count < limit) {
        out.push(baseEvent(cursor, true));
        count++;
        cursor = addDaysIso(cursor, stepDays);
      }
    }
    return out;
  }

  // Non-actionable status (ok / due_soon): need a next_due
  const nextDue = task.next_due;
  if (typeof nextDue !== "string" || !nextDue) return out;
  const firstDate = nextDue.slice(0, 10);  // strip time portion if any
  // The projection steps a cursor from here — only from a real date shape.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(firstDate)) return out;

  // First occurrence must be in window
  if (firstDate >= windowStart && firstDate <= windowEnd) {
    out.push(baseEvent(firstDate, false));
  } else if (firstDate > windowEnd) {
    return out;  // entire occurrence chain is past window
  }

  if (upcoming.length) {
    pushUpcoming(firstDate);
    return out;
  }

  // Subsequent projected occurrences (time-based only, with interval_days)
  if (task.schedule_type === "time_based" && task.interval_days && task.interval_days > 0) {
    let cursor = addDaysIso(firstDate, stepDays);
    let count = out.length;
    while (cursor <= windowEnd && count < limit) {
      // Skip occurrences before window start (when next_due itself was past)
      if (cursor >= windowStart) {
        out.push(baseEvent(cursor, true));
        count++;
      }
      cursor = addDaysIso(cursor, stepDays);
    }
  }

  return out;
}

/**
 * Main entry point: build the day-bucketed event list for the Calendar tab.
 *
 * @param objects   The panel's loaded objects (with nested tasks).
 * @param today     HA's today, "YYYY-MM-DD" (the caller passes haToday() —
 *                  next_due and the overdue status count from that day,
 *                  not from the browser's).
 * @param windowDays Number of days to include (7 / 14 / 30).
 * @param userFilter null/empty = all; otherwise only the tasks meant for that
 *                  user (helpers/assignees: theirs, or shared with nobody on duty).
 */
export function buildCalendarBuckets(
  objects: MaintenanceObjectResponse[],
  today: string,
  windowDays: number,
  userFilter: string | null = null,
): CalendarDayBucket[] {
  const days = buildWindowDates(today, windowDays);
  const windowStart = days[0];
  const windowEnd = days[days.length - 1];

  const allEvents: CalendarEvent[] = [];
  for (const obj of objects) {
    const objectName = obj.object?.name || "";
    const entryId = obj.entry_id;
    const tasks = obj.tasks || [];
    for (const task of tasks) {
      // D#284: a rotating task is filtered per date, by whose turn it is
      // (a date nobody has is everyone's it is shared with): the next
      // person sees their coming turns, not only today's holder.
      const rotating = rotates(task);
      // User filter
      if (userFilter && !rotating && !taskIsFor(task, userFilter)) continue;
      // Disabled tasks never produce calendar events
      if (task.enabled === false) continue;
      if (!(userFilter && rotating)) {
        allEvents.push(...projectTask({ windowStart, windowEnd, task, entryId, objectName }));
        continue;
      }
      // One person's dates among everybody's: look as far as the turns are
      // known, then the cap counts what this viewer sees.
      const everyones = projectTask({
        windowStart, windowEnd, task, entryId, objectName,
        limit: Math.max(MAX_OCCURRENCES_PER_TASK, turnsOf(task).length),
      });
      const pool: string[] = task.assignee_pool ?? [];
      allEvents.push(
        ...everyones
          .filter((ev) => (ev.responsible_user_id ? ev.responsible_user_id === userFilter : pool.includes(userFilter)))
          .slice(0, MAX_OCCURRENCES_PER_TASK),
      );
    }
  }

  // Bucket by date
  const byDate = new Map<string, CalendarEvent[]>();
  for (const day of days) byDate.set(day, []);
  for (const ev of allEvents) {
    const bucket = byDate.get(ev.date);
    if (bucket) bucket.push(ev);
  }

  // Sort within day: status priority first, then projected last, then by name
  for (const [, evs] of byDate) {
    evs.sort((a, b) => {
      const rA = statusRank(a.status);
      const rB = statusRank(b.status);
      if (rA !== rB) return rA - rB;
      if (a.projected !== b.projected) return a.projected ? 1 : -1;
      const cmp = a.object_name.localeCompare(b.object_name);
      if (cmp !== 0) return cmp;
      return a.task_name.localeCompare(b.task_name);
    });
  }

  return days.map((d) => ({ date: d, events: byDate.get(d) ?? [] }));
}

// ── v2.2.0 — past-window bucketer ──────────────────────────────────────────
//
// Same shape as buildCalendarBuckets but walks the task HISTORY (not next_due)
// and buckets entries by their actual completion/reset/skip/trigger date.
// Used by the calendar card's past-mode chip ("← 30 d") to surface
// recently-performed maintenance for review or correction.
//
// Window: from (today − pastDays + 1) to today, inclusive — so passing 30
// gives 30 day-buckets ending today.

const HISTORY_TYPE_TO_STATUS: Record<string, string> = {
  completed: "ok",
  reset: "ok",
  skipped: "due_soon",
  // A cycle that was NOT done in time (skip-while-overdue writes it, and the
  // coordinator stamps it automatically) — must never paint green. Found by
  // the 2026-08 drift audit: the missing entry fell through to "ok".
  missed: "overdue",
  triggered: "triggered",
  trigger_replaced: "triggered",
  trigger_removed: "ok", // config change, not a due/triggered event
  updated: "ok", // 2.118: took changes from its template, a config change too
};

export interface HistoryEntryShape {
  timestamp?: string;
  type?: string;
  notes?: string;
  cost?: number;
  duration?: number;
  /** Who did it: the past view's person filter reads it for a shared task. */
  completed_by?: string | null;
}

/** `${entry_id}/${task_id}` — the key of a task's fetched full history. */
export function pastHistoryKey(entryId: string, taskId: string): string {
  return `${entryId}/${taskId}`;
}

/** Tasks whose LIST history (the payload diet keeps the last 20 entries)
 *  may be missing entries inside the past window: more entries exist
 *  (`history_count`) and the oldest listed one is still inside the window.
 *  A daily task showed only its last 20 days in the 30/90-day past view
 *  (DRY audit 2026-09-26). `sig` changes when the task gains / loses
 *  entries OR a listed entry changes (an edit keeps the count — the card
 *  kept painting the pre-edit notes / cost / day, bug audit 2026-09-26 #2),
 *  so the card refetches only then. */
export function pastHistoryGaps(
  objects: MaintenanceObjectResponse[],
  today: string,
  pastDays: number,
): Array<{ entryId: string; taskId: string; key: string; sig: string }> {
  const windowStart = buildPastWindowDates(today, pastDays)[0];
  const out: Array<{ entryId: string; taskId: string; key: string; sig: string }> = [];
  for (const obj of objects) {
    for (const task of obj.tasks || []) {
      const listed = (task.history || []) as HistoryEntryShape[];
      const count = task.history_count ?? listed.length;
      if (count <= listed.length) continue;
      const days = listed.map((h) => stampDate(h?.timestamp)).filter((d): d is string => !!d);
      const oldest = days.length ? days.reduce((a, b) => (a < b ? a : b)) : "";
      if (oldest && oldest < windowStart) continue; // the window is fully listed
      const key = pastHistoryKey(obj.entry_id, task.id);
      out.push({ entryId: obj.entry_id, taskId: task.id, key, sig: `${key}:${count}:${contentHash(JSON.stringify(listed))}` });
    }
  }
  return out;
}

/** FNV-1a (32 bit) of a string, base 36 — a cheap change detector for the
 *  signature above, not a security primitive. */
function contentHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** The N consecutive ISO dates of a window ending at `today` ("YYYY-MM-DD"). */
export function buildPastWindowDates(today: string, pastDays: number): string[] {
  const out: string[] = [];
  for (let i = pastDays - 1; i >= 0; i--) out.push(addDaysIso(today, -i));
  return out;
}

/**
 * Build day-bucketed events for the *past* N days using task history.
 *
 * Each history entry whose timestamp falls inside the window becomes one
 * CalendarEvent with `history_timestamp` set — the calendar card uses that
 * timestamp as the stable key when dispatching an edit-history click event.
 * An entry lands on its HA calendar day (helpers/ha-time stampDate): the
 * first ten characters were the wrong day for an imported "+00:00" stamp.
 */
export function buildPastBuckets(
  objects: MaintenanceObjectResponse[],
  today: string,
  pastDays: number,
  userFilter: string | null = null,
  /** Full histories fetched for the tasks `pastHistoryGaps` named, keyed by
   *  `pastHistoryKey` — they replace the windowed list history. */
  fullHistory: Readonly<Record<string, HistoryEntryShape[]>> = {},
): CalendarDayBucket[] {
  const days = buildPastWindowDates(today, pastDays);
  const windowStart = days[0];
  const windowEnd = days[days.length - 1];

  const byDate = new Map<string, CalendarEvent[]>();
  for (const day of days) byDate.set(day, []);

  for (const obj of objects) {
    const objectName = obj.object?.name || "";
    const entryId = obj.entry_id;
    const tasks = obj.tasks || [];
    for (const task of tasks) {
      // A task shared with several people: each entry belongs to the person
      // who did it, not to whoever holds the task today. Under a person
      // filter the whole history followed today's holder, so after the turn
      // moved on last week's completion showed under the next person and not
      // under the one who did it. An entry that names nobody (a firing, a
      // missed cycle) keeps the task's rule (bug review 2026-12-05, R10-8).
      const shared = (task.assignee_pool?.length ?? 0) >= 2;
      const forViewer = !userFilter || taskIsFor(task, userFilter);
      if (!shared && !forViewer) continue;
      const history = fullHistory[pastHistoryKey(entryId, task.id)] ?? ((task.history || []) as HistoryEntryShape[]);
      for (const h of history) {
        if (typeof h?.timestamp !== "string") continue;
        const doneBy = shared && typeof h.completed_by === "string" && h.completed_by ? h.completed_by : null;
        if (userFilter && (doneBy ? doneBy !== userFilter : !forViewer)) continue;
        const dateKey = stampDate(h.timestamp);  // YYYY-MM-DD, HA's day
        if (!dateKey || dateKey < windowStart || dateKey > windowEnd) continue;
        const bucket = byDate.get(dateKey);
        if (!bucket) continue;
        const evType = h.type ?? "completed";
        bucket.push({
          date: dateKey,
          entry_id: entryId,
          task_id: task.id,
          task_name: task.name,
          object_name: objectName,
          status: HISTORY_TYPE_TO_STATUS[evType] ?? "ok",
          days_until_due: null,
          projected: false,
          schedule_type: task.schedule_type,
          interval_days: task.interval_days ?? null,
          responsible_user_id: doneBy ?? task.responsible_user_id ?? null,
          avg_cost: entrySpend(h),
          adaptive_enabled: !!task.adaptive_config?.enabled,
          prediction_confidence: null,
          history_timestamp: h.timestamp,
          history_type: evType,
          history_cost: entrySpend(h),
          history_notes: typeof h.notes === "string" ? h.notes : null,
          history_duration: typeof h.duration === "number" ? h.duration : null,
        });
      }
    }
  }

  // Sort within day: type priority (completed first, triggered last) then by
  // object/task name. Past events are never "projected" so no opacity dimming.
  const PAST_TYPE_RANK: Record<string, number> = {
    completed: 0,
    reset: 1,
    skipped: 2,
    triggered: 3,
    trigger_replaced: 4,
    updated: 5,
  };
  for (const [, evs] of byDate) {
    evs.sort((a, b) => {
      const rA = PAST_TYPE_RANK[a.history_type ?? ""] ?? 99;
      const rB = PAST_TYPE_RANK[b.history_type ?? ""] ?? 99;
      if (rA !== rB) return rA - rB;
      const cmp = a.object_name.localeCompare(b.object_name);
      if (cmp !== 0) return cmp;
      return a.task_name.localeCompare(b.task_name);
    });
  }

  return days.map((d) => ({ date: d, events: byDate.get(d) ?? [] }));
}
