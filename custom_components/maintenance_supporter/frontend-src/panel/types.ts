/** The panel's own types and value lists, shared by the panel shell
 * (maintenance-panel.ts) and its modules in this folder. */

import { t, formatNumber } from "../styles";
import type { BudgetStatus, AdvancedFeatures, TaskRow } from "../types";
import type { PartsCostMode } from "../helpers/parts-cost";
import type { PartBatch } from "../helpers/part-expiry";
import { STATUS_ORDER } from "../status-constants";

// #191: all_areas = the areas page, area = one area's history and costs.
export type View = "overview" | "object" | "task" | "all_objects" | "all_parts" | "all_areas" | "area";

/** What a panel history entry carries (_pushPanelState). */
export type PanelState = { msp_view?: View; msp_entry?: string | null; msp_task?: string | null; msp_area?: string | null };

/** One row of the instance-wide parts overview (#130) — the WS response of
 *  `parts/overview`: the stored part fields plus owner, live stock and the
 *  consuming tasks (own + pooled #111 links). */
export interface PartsOverviewRow {
  part_id: string;
  entry_id: string;
  object_name: string | null;
  name: string;
  unit?: string | null;
  cost?: number | null;
  /** #98 follow-up: cost is then per package of this many units. */
  package_size?: number | null;
  /** What one purchase buys (packages with a package size). */
  restock_quantity?: number | null;
  storage_location?: string | null;
  vendor?: string | null;
  mpn?: string | null;
  gtin?: string | null;
  /** #294: further barcodes this part answers to. */
  alt_gtins?: string[] | null;
  /** D#292: days a newly bought one keeps, and the dated part of the stock. */
  shelf_life_days?: number | null;
  reuse?: string | null;
  batches?: PartBatch[];
  reorder_threshold?: number | null;
  /** #222: when this part counts as spending; absent = the household's. */
  cost_mode?: PartsCostMode | null;
  stock: number | null;
  low: boolean;
  /** #261: the open order, when the part is on order. */
  on_order?: { quantity: number; expected?: string | null } | null;
  consumers: Array<{
    entry_id: string;
    object_name: string | null;
    task_id: string;
    task_name: string | null;
    quantity: number;
    pooled: boolean;
  }>;
}

/** What the panel draws around the rows and only the settings and the
 *  budget answers know; kept with the skeleton cache for the first draw. */
export interface PanelLook {
  features: AdvancedFeatures;
  budget: BudgetStatus | null;
  refsInLists: boolean;
}

export type SortMode = "due_date" | "object" | "type" | "task_name" | "area" | "assigned_user" | "group";

export type ObjectSortMode = "alphabetical" | "due_soonest" | "task_count";

export type GroupByMode = "none" | "area" | "group" | "user" | "object";

// Value lists for everything that arrives as a free string — localStorage,
// a saved view, a deep-link query — and must be validated before it lands in
// state (an unknown mode would be persisted and silently break sorting).
export const SORT_MODES: readonly SortMode[] = ["due_date", "object", "type", "task_name", "area", "assigned_user", "group"];

export const GROUP_BY_MODES: readonly GroupByMode[] = ["none", "area", "group", "user", "object"];

// (OVERVIEW_TABS: imported from helpers/overview-tabs.ts.)
/** The dashboard list's status filter options (the <select> in the toolbar)
 *  — in the urgency order every list sorts by (it offered due soon before
 *  triggered, the one copy out of line; DRY audit 2026-09-26). */
export const STATUS_FILTERS: readonly string[] = STATUS_ORDER;

/** #179: the object page's collapsible sections — the ids saved under
 *  LS_KEYS.objectSections and accepted by the `?section=` deep link. */
export type ObjectSection = "children" | "tasks" | "documents" | "parts" | "history";

// #225: "children" = the objects inside this one.
export const OBJECT_SECTIONS: readonly ObjectSection[] = ["children", "tasks", "documents", "parts", "history"];

/** A task row's identity. The rows are rendered by it (lit's repeat), so a
 *  row's element stays with its task when the list moves: the scroll window
 *  shifts, a completion re-sorts. Rendered by position, the element that
 *  held the keyboard focus showed the next task instead (2026-11-01). */
export const rowKey = (r: Pick<TaskRow, "entry_id" | "task_id">): string => `${r.entry_id}/${r.task_id}`;

/** The paperclip badge's tooltip: "Documents: 3". It read "1 Documents"
 *  (DRY audit 2026-10-30: the count beside a plural label, three times). */
export const docBadgeTitle = (count: number, lang: string): string => `${t("documents", lang)}: ${formatNumber(count, lang)}`;

/** The ⋮ of the object and task menus. */
export const MORE_PATH = "M12,16A2,2 0 0,1 14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18A2,2 0 0,1 12,16M12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12A2,2 0 0,1 12,10M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4Z";
