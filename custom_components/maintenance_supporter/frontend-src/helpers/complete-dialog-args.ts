/** Everything <maintenance-complete-dialog> needs for ONE task, derived once.
 *
 * Six surfaces open the completion dialog (panel task detail, panel rows,
 * QR deep link, Lovelace card row button, quick-actions dialog, calendar via
 * quick-actions). The panel resolved the full set — phase override, tag-scan
 * gate, restock default + unit cost, currency symbol, "consumes" hint lines,
 * in-cycle checklist ticks — while the Lovelace paths forwarded a subset, so
 * a buy task opened from the card had no restock field and a
 * require_tag_scan task never announced its gate (audit 2026-08-29).
 *
 * `buildCompleteDialogArgs` is the single derivation; `fillAndOpenCompleteDialog`
 * assigns EVERY dialog field before opening. Always-assign matters: the
 * dialog is a singleton per surface, so an omitted value must reset to its
 * default rather than leak the previous task's.
 */

import type { AdvancedFeatures, MaintenanceTask, ReadingSlot, TaskPartLink } from "../types";
import { readingHistory, type ReadingHistoryEntry } from "./reading-slots";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import { describePartLink, partsForCompletion, type LinkedPart, type PartOwner } from "./shared-parts";
import { effectivePhase, phaseLabel } from "./phases";
import { currencySymbolOf, formatQty } from "../styles";
import { partCostMode, type PartsCostMode } from "./parts-cost";
import { quickCompleteValues, type QuickCompleteValues } from "./quick-complete";
import { rotationOf, type RotatingTask } from "./stand-in";
import { asksResult, failedOutcome, type FailedOutcome } from "./result-check";

/** Wire-shaped (snake_case) argument bag — what `dialog-mount.openCompleteDialog`
 *  has always accepted, now complete. */
export interface CompleteDialogArgs {
  entry_id: string;
  task_id: string;
  task_name: string;
  checklist?: string[];
  adaptive_enabled?: boolean;
  /** Details the task demands before it counts as done (v2.44). */
  required_completion_fields?: string[];
  /** Reading tasks need type+unit or the value field never renders. */
  task_type?: string;
  reading_unit?: string;
  /** #161 phase 2: reading slots + the dated slot snapshots (for the
   *  "last: …" hint, relative to the completion moment). */
  readings?: ReadingSlot[];
  reading_history?: ReadingHistoryEntry[];
  /** #99/#111: per-completion parts selection incl. shared pools. */
  parts?: LinkedPart[];
  consumes_parts?: TaskPartLink[];
  /** #139: "2/4 · Flip blades" — the phase this completion records. */
  phase_label?: string;
  /** Proof of presence: the task completes only via NFC/QR scan. */
  require_tag_scan?: boolean;
  /** Buy task: default restock quantity (null = not a buy task). */
  restock_default?: number | null;
  /** Buy task: the part's unit cost for the cost suggestion. */
  restock_unit_cost?: number | null;
  /** Buy task of a part bought in packages (#98): one package ("400 ml"),
   *  so the quantity field reads as packages, not millilitres. */
  restock_package?: string;
  /** The same package as a number, and the part's unit: the dialog says
   *  what the purchase adds to the stock ("Adds 6 kg"). */
  restock_package_size?: number | null;
  restock_unit?: string;
  /** D#292, buy task: the part's shelf life in days (null = none; the
   *  expiry field is then asked for) and whether it can have a date at all
   *  (a reusable part cannot). */
  restock_shelf_life?: number | null;
  restock_dated?: boolean;
  /** Currency symbol for the cost suggestion ("" = plain number). */
  currency_symbol?: string;
  /** "1× HEPA filter (Shelf B)" hint lines for consuming tasks. */
  consumes_info?: string[];
  /** #293: the task's rotation (null = none): the dialog asks who did it
   *  and says whether the person on duty keeps the turn. */
  rotation?: RotatingTask | null;
  /** #73: in-cycle checklist ticks (keyed by item text) to prefill. */
  checklist_prefill?: Record<string, boolean>;
  /** The dialog is the fallback of a QR/NFC scan (quick-complete refused):
   *  the completion carries `via_tag_scan` so the tag-scan gate is met. */
  via_tag_scan?: boolean;
  /** #104: when spare parts count — the dialog explains the parts value. */
  parts_cost_mode?: PartsCostMode;
  /** #233: the task's Quick complete prefill, the dialog's starting values. */
  prefill?: QuickCompleteValues | null;
  /** D#321: the task asks whether it passed or failed, and what a failed
   *  result does (the names of the task made due and of the paused ones). */
  ask_result?: boolean;
  failed_outcome?: FailedOutcome | null;
  /** The day the task was last done: a completion dated before it is only
   *  an entry in the history. */
  last_performed?: string | null;
}

export interface BuildCompleteDialogArgsOptions {
  entryId: string;
  taskId: string;
  taskName: string;
  /** The task, when the caller has it — null keeps the dialog usable with
   *  just the name (the panel's deep-link path may race the object list). */
  task: MaintenanceTask | null | undefined;
  /** The object list the parts/restock lookups resolve against; its
   *  tasks name what a failed result does (D#321). */
  objects: ReadonlyArray<PartOwner & { tasks?: ReadonlyArray<{ id: string; name: string }> }>;
  lang: string;
  /** Task-level checklist, already feature-gated by the caller (undefined
   *  = feature off / nothing to show). */
  checklist?: string[];
  /** Whether a PHASE checklist may show (panel: features.checklists).
   *  Defaults to true — the Lovelace paths never gated on the feature. */
  checklistsEnabled?: boolean;
  adaptiveEnabled?: boolean;
  /** The household's feature switches. When given they gate the dialog
   *  HERE, for every surface: the checklist (task-level from `checklist`
   *  or the task, and a phase checklist) needs `checklists`, the adaptive
   *  feedback needs `adaptive` AND the task's own adaptive_config. The
   *  Lovelace card and the quick-actions dialog showed both although the
   *  feature was switched off — only the panel gated (DRY audit
   *  2026-09-26). */
  features?: Pick<AdvancedFeatures, "checklists" | "adaptive">;
  currencySymbol?: string;
  viaTagScan?: boolean;
  /** #104: the household's parts_cost_mode (settings cache). */
  partsCostMode?: PartsCostMode;
}

/** `value` when it is a quantity the dialog accepts (≥ 0.01, the server's
 *  lower bound for restock_quantity), else `fallback`. */
function positiveOr(value: number | null | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0.01 ? value : fallback;
}

/** Derive the complete argument bag for one task (see module doc). */
export function buildCompleteDialogArgs(o: BuildCompleteDialogArgsOptions): CompleteDialogArgs {
  const task = o.task ?? null;
  // #139: a phased task completes the phase currently due — its checklist,
  // parts and required fields override the task-level values (fallthrough
  // is already baked into effectivePhase).
  const phase = task ? effectivePhase(task) : null;
  const links = phase ? phase.consumesParts : (task?.consumes_parts || []);
  // A buy task RESTOCKS via the qty field instead of consuming parts.
  const isBuy = !!task?.part_ref;
  const own = o.objects.find((obj) => obj.entry_id === o.entryId);
  const objParts = own?.parts || [];
  const refPart = isBuy ? objParts.find((pt) => pt.id === task!.part_ref!.part_id) : undefined;
  const checklistsEnabled = o.features ? o.features.checklists : (o.checklistsEnabled ?? true);
  const taskChecklist = o.features
    ? (o.features.checklists ? (o.checklist ?? task?.checklist ?? []) : [])
    : (o.checklist ?? []);
  const adaptive = o.features
    ? o.features.adaptive && (o.adaptiveEnabled ?? !!task?.adaptive_config?.enabled)
    : !!o.adaptiveEnabled;
  return {
    entry_id: o.entryId,
    task_id: o.taskId,
    task_name: o.taskName,
    checklist: phase ? (checklistsEnabled ? phase.checklist : []) : taskChecklist,
    adaptive_enabled: adaptive,
    required_completion_fields: phase ? phase.requiredFields : (task?.required_completion_fields || []),
    task_type: task?.type || "",
    reading_unit: task?.reading_unit || "",
    readings: task?.readings || [],
    reading_history: readingHistory(task?.history),
    // #99: editable per-completion parts selection. The list carries the
    // object's own parts plus the shared pools this task draws on (#111), so
    // a foreign link is visible and untickable rather than silently absent.
    parts: isBuy ? [] : partsForCompletion({ consumes_parts: links }, o.entryId, o.objects, o.lang),
    consumes_parts: isBuy ? [] : links,
    phase_label: phase ? phaseLabel(task) : "",
    require_tag_scan: !!task?.require_tag_scan,
    // A part stored with restock_quantity 0 (or junk) prefilled "0", which
    // the dialog then refused as out of range on Complete (bug audit
    // 2026-09-26 #2) — only a positive default is offered, else 1.
    // A part on order (#261): the reminder is the receipt of that order, so
    // the dialog starts from what was ordered. It offered the part's usual
    // amount, and 2 ordered were booked as 5 (bug audit 2026-11-14, S9-2).
    restock_default: isBuy
      ? positiveOr(refPart?.on_order?.quantity, positiveOr(refPart?.restock_quantity, 1))
      : null,
    // #104 follow-up: restock qty × unit cost powers the cost suggestion.
    restock_unit_cost: isBuy ? (refPart?.cost ?? null) : null,
    restock_package: isBuy && refPart?.package_size ? formatQty(refPart.package_size, refPart.unit, o.lang) : "",
    restock_package_size: isBuy && typeof refPart?.package_size === "number" && refPart.package_size > 0 ? refPart.package_size : null,
    restock_unit: isBuy ? (refPart?.unit ?? "") : "",
    restock_shelf_life: isBuy ? (refPart?.shelf_life_days ?? null) : null,
    restock_dated: isBuy && !!refPart && !refPart.reuse,
    currency_symbol: currencySymbolOf({ currency_symbol: o.currencySymbol }),
    // #111: name the owning object; never drop a line that fails to resolve.
    consumes_info: links.map((link) => describePartLink(link, o.entryId, o.objects, o.lang)),
    // #73: ticks recorded during the cycle prefill the dialog's checklist.
    checklist_prefill: task?.checklist_progress || {},
    via_tag_scan: !!o.viaTagScan,
    // #222: a purchase follows the part it buys; a completion that uses
    // parts judges each by its own (the dialog reads them from `parts`).
    parts_cost_mode: isBuy
      ? partCostMode(refPart, o.partsCostMode ?? "purchase", !!own?.object.battery_fleet)
      : (o.partsCostMode ?? "purchase"),
    prefill: quickCompleteValues(task),
    rotation: rotationOf(task),
    ask_result: asksResult(task),
    failed_outcome: failedOutcome(task, own?.tasks),
    last_performed: task?.last_performed ?? null,
  };
}

/** The dialog surface the helper writes to (structural, so tests can pass
 *  a plain object). */
export type CompleteDialogTarget = Pick<
  MaintenanceCompleteDialog,
  | "entryId" | "taskId" | "taskName" | "lang" | "checklist" | "adaptiveEnabled"
  | "requiredFields" | "taskType" | "readingUnit" | "readings" | "readingHistory" | "parts" | "consumesParts"
  | "phaseLabel" | "requireTagScan" | "restockDefault" | "restockUnitCost" | "restockPackage" | "restockShelfLife" | "restockDated"
  | "restockPackageSize" | "restockUnit"
  | "currencySymbol" | "consumesInfo" | "checklistPrefill" | "viaTagScan" | "partsCostMode" | "prefill" | "rotation"
  | "askResult" | "failedOutcome" | "lastPerformed" | "open"
>;

/** Assign every field (always-assign — see module doc) and open the dialog. */
export function fillAndOpenCompleteDialog(
  dlg: CompleteDialogTarget,
  args: CompleteDialogArgs,
  lang: string,
): void {
  dlg.entryId = args.entry_id;
  dlg.taskId = args.task_id;
  dlg.taskName = args.task_name;
  dlg.lang = lang;
  dlg.checklist = args.checklist ?? [];
  dlg.adaptiveEnabled = !!args.adaptive_enabled;
  dlg.requiredFields = args.required_completion_fields ?? [];
  dlg.taskType = args.task_type ?? "";
  dlg.readingUnit = args.reading_unit ?? "";
  dlg.readings = args.readings ?? [];
  dlg.readingHistory = args.reading_history ?? [];
  dlg.parts = args.parts ?? [];
  dlg.consumesParts = args.consumes_parts ?? [];
  dlg.phaseLabel = args.phase_label ?? "";
  dlg.requireTagScan = !!args.require_tag_scan;
  dlg.restockDefault = args.restock_default ?? null;
  dlg.restockUnitCost = args.restock_unit_cost ?? null;
  dlg.restockPackage = args.restock_package ?? "";
  dlg.restockPackageSize = args.restock_package_size ?? null;
  dlg.restockUnit = args.restock_unit ?? "";
  dlg.restockShelfLife = args.restock_shelf_life ?? null;
  dlg.restockDated = !!args.restock_dated;
  dlg.currencySymbol = currencySymbolOf(args);
  dlg.consumesInfo = args.consumes_info ?? [];
  dlg.checklistPrefill = args.checklist_prefill ?? {};
  dlg.viaTagScan = !!args.via_tag_scan;
  dlg.partsCostMode = args.parts_cost_mode ?? "purchase";
  dlg.prefill = args.prefill ?? null;
  dlg.rotation = args.rotation ?? null;
  dlg.askResult = !!args.ask_result;
  dlg.failedOutcome = args.failed_outcome ?? null;
  dlg.lastPerformed = args.last_performed ?? null;
  dlg.open({ viaTagScan: !!args.via_tag_scan });
}
