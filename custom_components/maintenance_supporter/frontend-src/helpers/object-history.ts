/** Object lifecycle history (#138): merge every task's history into one
 * chronological, cross-task record — the "vehicle service booklet" view.
 *
 * Pure functions over data the object response already carries (plus the
 * full per-task histories fetched lazily by the section); no new data model.
 */

import type { HistoryEntry, ReadingValue } from "../types";
import { historyPhotoIds } from "./history-photos";
import { entrySpend } from "./parts-cost";
import { stampDate, stampMs } from "./ha-time";
import { resultOf, type CompletionResult } from "./result-check";
import { t } from "../styles";

/** One merged lifecycle row: a task's history entry plus its task identity. */
export interface ObjectHistoryEntry {
  /** The instant of `timestamp` (helpers/ha-time stampMs — a zone-less
   *  stamp, as the history editor stores one, is HA local time). */
  ts: number;
  timestamp: string;
  taskId: string;
  taskName: string;
  type: string;
  /** What the entry COUNTS as spending (#104: helpers/parts-cost entrySpend). */
  cost: number | null;
  /** #104: value of the parts it used, and whether that value counts. */
  partsCost: number | null;
  partsCounted: boolean;
  /** #104: a purchase booked while parts count when used — its price is
   *  stock, shown but not counted. */
  purchaseCost: number | null;
  duration: number | null;
  notes: string | null;
  completedBy: string | null;
  /** The account it was entered on, when that is not completedBy's own. */
  completedVia: string | null;
  /** #293: whose turn it was and still is. */
  stoodInFor: string | null;
  /** #139: name of the cycle phase this completion recorded (null when the
   *  task is phase-less or the entry predates its phases). */
  phaseName: string | null;
  /** #170: the completion's number within its task ("8.3-2" → 2). */
  refNo: number | null;
  /** #170: the task's number within the object ("8.3" → 3). */
  taskRefNo: number | null;
  /** Readings recorded on this completion — slots (#161) or the scalar
   *  reading (v2.20); `delta` against the previous entry carrying the same
   *  slot, null for the first one. */
  readings: Array<{ name: string; value: number; unit: string; delta: number | null }>;
  /** Parts consumed by this completion (name snapshot + quantity). */
  parts: Array<{ name: string; quantity: number }>;
  /** Completion photos (document ids; the booklet resolves names/urls). */
  photoIds: string[];
  /** Checklist ticks recorded with the completion, null without one. */
  checklist: { done: number; total: number } | null;
  /** D#321: how a test or an inspection went, null where nobody said. */
  result: CompletionResult | null;
}

/** Mirrors the backend's per-task history retention cap — a full history of
 * exactly this length has probably been trimmed, which a record must say.
 * Shared by the object booklet and the area report (#191). */
export const HISTORY_RETENTION_CAP = 500;

/** Entry types that belong in a lifecycle record — mirrors the task detail's
 * editable set plus "missed" (a skipped-by-neglect cycle is part of the
 * object's story). Trigger noise (triggered / trigger_replaced) is not. */
const LIFECYCLE_TYPES = new Set(["completed", "skipped", "reset", "missed"]);

/** Whether a task can have a row in the object's record. A sensor rule
 *  firing is history too, but not a row: an object whose tasks had only
 *  fired drew the section's arrow with nothing under it (browser
 *  walkthrough 2026-12-12). The list payload carries the last entries only
 *  (`history_count` says how many exist), so a longer history may hold one. */
export function mayHaveLifecycleHistory(task: { times_performed?: number; history?: ReadonlyArray<{ type: string }> | null; history_count?: number }): boolean {
  const window = task.history ?? [];
  return (task.times_performed || 0) > 0
    || window.some((h) => LIFECYCLE_TYPES.has(h.type))
    || (task.history_count ?? 0) > window.length;
}

/** The readings an entry recorded: per-slot snapshot (#161) or the scalar. */
function entryReadings(h: HistoryEntry, unit: string | null | undefined): Array<{ id: string; name: string; value: number; unit: string }> {
  const slots = (h.reading_values || []) as ReadingValue[];
  if (slots.length) {
    return slots
      .filter((r) => typeof r.value === "number")
      .map((r) => ({ id: r.id, name: r.name || "", value: r.value as number, unit: r.unit || "" }));
  }
  if (typeof h.reading_value === "number") return [{ id: "", name: "", value: h.reading_value, unit: unit || "" }];
  return [];
}

/** Who completed an entry, as the printables name them: the person, the
 *  account it was entered on when that is another one ("Anna (via Kitchen
 *  tablet)", #233) and whom they stood in for ("Mum (stood in for Anna)",
 *  #293). The object record, the area record and the task trace each wrote
 *  it (DRY audit 2026-10-30, FE6-B4). */
export function whoCompleted(
  who: { by: string | null | undefined; via?: string | null; stoodInFor?: string | null },
  userName: (id: string) => string | null | undefined,
  lang: string,
): string | null {
  const by = who.by ? userName(who.by) : null;
  if (!by) return null;
  const via = who.via ? userName(who.via) : null;
  const person = via ? t("completed_via", lang).replace("{person}", by).replace("{device}", via) : by;
  const other = who.stoodInFor ? userName(who.stoodInFor) : null;
  return other ? t("completed_stood_in", lang).replace("{person}", person).replace("{other}", other) : person;
}

export function completedByLabel(
  e: Pick<ObjectHistoryEntry, "completedBy" | "completedVia"> & { stoodInFor?: string | null },
  userName: (id: string) => string | null | undefined,
  lang: string,
): string | null {
  return whoCompleted({ by: e.completedBy, via: e.completedVia, stoodInFor: e.stoodInFor }, userName, lang);
}

export function mergeObjectHistory(
  tasks: ReadonlyArray<{
    id: string;
    name: string;
    history?: HistoryEntry[] | null;
    phases?: Record<string, { name: string }> | null;
    ref_no?: number | null;
    reading_unit?: string | null;
    checklist?: string[] | null;
  }>,
): ObjectHistoryEntry[] {
  const out: ObjectHistoryEntry[] = [];
  for (const task of tasks) {
    // Deltas need the task's entries in time order — the previous entry
    // carrying the same slot (a skipped meter keeps its chain, #161).
    const chrono = [...(task.history ?? [])]
      .map((h) => ({ h, ts: stampMs(h.timestamp) }))
      .filter((x) => Number.isFinite(x.ts))
      .sort((a, b) => a.ts - b.ts);
    const lastBySlot = new Map<string, number>();
    for (const { h, ts } of chrono) {
      const readings = entryReadings(h, task.reading_unit).map((r) => {
        const prev = lastBySlot.get(r.id);
        lastBySlot.set(r.id, r.value);
        return { name: r.name, value: r.value, unit: r.unit, delta: prev == null ? null : r.value - prev };
      });
      if (!LIFECYCLE_TYPES.has(h.type)) continue;
      const ticks = h.checklist_state && typeof h.checklist_state === "object" ? Object.values(h.checklist_state) : null;
      out.push({
        ts,
        timestamp: h.timestamp,
        taskId: task.id,
        taskName: task.name,
        type: h.type,
        // #104: what the entry COUNTS (its parts when booked "when used", no
        // purchase price then) — every total sums this field.
        cost: entrySpend(h),
        partsCost: typeof h.parts_cost === "number" ? h.parts_cost : null,
        partsCounted: h.cost_basis === "use",
        purchaseCost: h.cost_basis === "use" && h.purchase && typeof h.cost === "number" ? h.cost : null,
        duration: typeof h.duration === "number" ? h.duration : null,
        notes: h.notes ?? null,
        completedBy: h.completed_by ?? null,
        completedVia: h.completed_via ?? null,
        stoodInFor: h.stood_in_for ?? null,
        phaseName: (h.phase_id && task.phases?.[h.phase_id]?.name) || null,
        refNo: typeof h.ref_no === "number" ? h.ref_no : null,
        taskRefNo: typeof task.ref_no === "number" ? task.ref_no : null,
        readings,
        parts: (h.used_parts || []).filter((p) => p && (p.name || p.part_id)).map((p) => ({ name: p.name || p.part_id, quantity: typeof p.quantity === "number" ? p.quantity : 1 })),
        photoIds: historyPhotoIds(h),
        checklist: ticks && ticks.length ? { done: ticks.filter(Boolean).length, total: ticks.length } : null,
        result: resultOf(h.result),
      });
    }
  }
  // Most recent first; equal timestamps keep a stable task-name order so
  // re-renders don't shuffle rows.
  out.sort((a, b) => b.ts - a.ts || a.taskName.localeCompare(b.taskName));
  return out;
}

export interface ObjectHistoryFilter {
  taskId?: string | null;
  /** Inclusive ISO dates (YYYY-MM-DD) — HA calendar days, the ones the
   *  budget and the area cost sensors count in. */
  from?: string | null;
  to?: string | null;
}

/** Generic over the entry shape: the area history (#191) filters its
 *  object-tagged rows through the same date rule — an entry's HA calendar
 *  day (helpers/ha-time stampDate) against the inclusive range. */
export function filterObjectHistory<T extends ObjectHistoryEntry>(
  entries: ReadonlyArray<T>,
  f: ObjectHistoryFilter,
): T[] {
  return entries.filter((e) => {
    if (f.taskId && e.taskId !== f.taskId) return false;
    if (!f.from && !f.to) return true;
    const day = stampDate(e.timestamp);
    if (!day) return false;
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    return true;
  });
}

/** Completed-entry totals for the footer / the printable record. */
export function objectHistoryTotals(entries: ReadonlyArray<ObjectHistoryEntry>): {
  completed: number;
  totalCost: number;
} {
  let completed = 0;
  let totalCost = 0;
  for (const e of entries) {
    if (e.type !== "completed") continue;
    completed++;
    if (e.cost != null) totalCost += e.cost;
  }
  return { completed, totalCost };
}
