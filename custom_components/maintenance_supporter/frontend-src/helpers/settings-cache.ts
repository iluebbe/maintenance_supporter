/**
 * The household settings that surfaces OUTSIDE the panel read once per page:
 * the dialogs mounted from Lovelace (feature-gated sections, default warning
 * days) and the cards' row-action style (#145).
 *
 * The cache lives on `window.__msSettingsCache`, not in module scope: the
 * panel, the card, the calendar card and the strategy are separate bundles,
 * each with its own copy of this module. A module-scope promise would give
 * every bundle its own fetch AND leave the card on the old style after the
 * admin changed it in the panel (the HA frontend is one long-lived page).
 * Whoever writes `global/update` calls `invalidateSettingsCache()`; the
 * next reader fetches fresh.
 *
 * A failed fetch is NOT cached (bug review 2026-09-04): the fallback is
 * returned once, and the next call asks again — otherwise a WS hiccup while
 * the dashboard loaded pinned the defaults for the whole page session.
 */

import type { HomeAssistant } from "../types";
import { NO_DELEGATION, type WriteAccess } from "./permissions";
import { SETTING_INT_RANGES } from "./setting-ranges";
import { LS_KEYS, lsGet, lsSet } from "./storage-keys";
import { partsCostModeOf, type PartsCostMode } from "./parts-cost";

export interface SettingsCache {
  features: {
    adaptive: boolean; seasonal: boolean;
    environmental: boolean; budget: boolean; groups: boolean;
    checklists: boolean; schedule_time: boolean; completion_actions: boolean; places: boolean;
  };
  defaultWarningDays: number;
  /** #145: global "Task row actions" style (buttons_compact | buttons). */
  rowActionStyle: string;
  /** Operator-write delegation (helpers/permissions.canWrite) — the
   *  Lovelace dialogs and section cards gate Edit/Delete on it like the
   *  panel does, instead of on `is_admin` alone (DRY audit 2026-09-26). */
  access: WriteAccess;
  /** Currency display for amounts outside the panel (quick-actions stats,
   *  the complete dialog's cost suggestion). */
  budget: { currency_symbol?: string; currency_decimals?: number } | null;
  /** #170: reference numbers shown in the lists. */
  refsInLists: boolean;
  /** The objects table's column choice as stored — the panel runs it through
   *  object-columns sanitizeColumns (kept out of here: the cards' bundles
   *  have no use for the column catalog). */
  objectsTableColumns: string[] | undefined;
  /** #104: spare parts count when bought ("purchase") or when used ("use") —
   *  decides what the complete dialog says about a completion's parts. */
  partsCostMode: PartsCostMode;
  /** #231: the to-do lists every task without its own is mirrored into. */
  mirrorTodoDefault: string[];
  /** #273: user id → that person's own to-do list. */
  todoPersonLists: Record<string, string>;
}

/** The row-action styles the settings view offers (#145). */
export const ROW_ACTION_STYLES = ["buttons_compact", "buttons"] as const;

/** THE parser of the `maintenance_supporter/settings` answer for every
 *  surface that reads it — the panel as much as the Lovelace dialogs and
 *  cards. The panel used to parse the same fields itself, with its own rules
 *  (the warning days range-checked, the row style normalised) the cache did
 *  not apply (DRY audit 2026-09-26). The settings view is the one exception:
 *  it EDITS the raw answer, so it keeps it verbatim. */
export function parseSettings(r: SettingsWire | null | undefined): SettingsCache {
  const [dwdMin, dwdMax] = SETTING_INT_RANGES.default_warning_days;
  const dwd = r?.general?.default_warning_days;
  // The server still sends `beta_editor` (true) for browser tabs on an older
  // bundle: the classic look's switch, no feature here any more.
  const { beta_editor: _retired, ...sent } = (r?.features ?? {}) as Partial<SettingsCache["features"]> & { beta_editor?: unknown };
  const features = { ...FALLBACK_SETTINGS.features, ...sent };
  return {
    features,
    defaultWarningDays:
      typeof dwd === "number" && Number.isFinite(dwd) && dwd >= dwdMin && dwd <= dwdMax
        ? dwd
        : FALLBACK_SETTINGS.defaultWarningDays,
    rowActionStyle: shownRowActionStyle(r?.general?.row_action_style),
    access: {
      operatorWriteEnabled: r?.operator_write_enabled === true,
      operatorIds: Array.isArray(r?.admin_panel_user_ids) ? r!.admin_panel_user_ids!.filter((x) => typeof x === "string") : [],
    },
    budget: r?.budget ?? null,
    refsInLists: r?.general?.ref_numbers_in_lists === true,
    objectsTableColumns: Array.isArray(r?.objects_table_columns) ? r!.objects_table_columns : undefined,
    partsCostMode: partsCostModeOf(r?.budget?.parts_cost_mode),
    mirrorTodoDefault: Array.isArray(r?.general?.mirror_todo_default_entities)
      ? r!.general!.mirror_todo_default_entities!.filter((x) => typeof x === "string" && x !== "")
      : [],
    todoPersonLists: personListsOf(r?.general?.todo_person_lists),
  };
}

/** #273: the people's own lists as the server sends them, strings only. */
function personListsOf(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string" && !!e[1]));
}

/** How task rows show Complete / Skip: the household's choice, and the
 *  default where nobody chose or a style is stored that is gone ("icons",
 *  until 2.127.0). The twin of shown_row_action_style
 *  (helpers/settings_registry.py). */
export function shownRowActionStyle(style: string | null | undefined): string {
  return (ROW_ACTION_STYLES as readonly string[]).includes(style ?? "") ? (style as string) : FALLBACK_SETTINGS.rowActionStyle;
}

export interface SettingsWire {
  features?: Partial<SettingsCache["features"]>;
  general?: {
    default_warning_days?: number;
    row_action_style?: string;
    ref_numbers_in_lists?: boolean;
    mirror_todo_default_entities?: string[];
    todo_person_lists?: Record<string, string>;
  };
  operator_write_enabled?: boolean;
  admin_panel_user_ids?: string[];
  budget?: { currency_symbol?: string; currency_decimals?: number; parts_cost_mode?: string };
  objects_table_columns?: string[];
}

export const FALLBACK_SETTINGS: SettingsCache = {
  // The server's defaults (tests/test_frontend_const_parity.py).
  features: {
    adaptive: false, seasonal: false,
    environmental: false, budget: false, groups: false,
    checklists: false, schedule_time: false, completion_actions: false, places: false,
  },
  defaultWarningDays: 7,
  rowActionStyle: "buttons_compact",
  access: NO_DELEGATION,
  budget: null,
  refsInLists: false,
  objectsTableColumns: undefined,
  partsCostMode: "purchase",
  mirrorTodoDefault: [],
  todoPersonLists: {},
};

/** The row-action style this browser last read from the server, for the
 *  first draw. A list is drawn before the settings answer is in (the panel
 *  paints the last visit's rows at once), and until then it wore the
 *  default: one style for a few frames, then the household's, with every
 *  column right of the buttons jumping (prod look 2026-11-23). A browser
 *  that never read a style starts with the default. */
export function rememberedRowActionStyle(): string {
  return shownRowActionStyle(lsGet(LS_KEYS.rowActionStyle));
}

/** Keep what the server said (never the fallback of a failed read). */
export function rememberRowActionStyle(style: string): void {
  if ((ROW_ACTION_STYLES as readonly string[]).includes(style) && lsGet(LS_KEYS.rowActionStyle) !== style) {
    lsSet(LS_KEYS.rowActionStyle, style);
  }
}

interface CacheSlot {
  promise: Promise<SettingsCache> | null;
}

function slot(): CacheSlot {
  const w = window as unknown as { __msSettingsCache?: CacheSlot };
  return (w.__msSettingsCache ??= { promise: null });
}

/** The settings read every surface but the Settings page makes (see
 *  `fetchSettingsOnce`). The panel asked the full one with every load, about
 *  twenty places from the first draw to every action (review 2026-12-06,
 *  M23). */
export function askSettingsLite(hass: HomeAssistant): Promise<SettingsWire> {
  const ask = (msg: Record<string, unknown>) => hass.connection.sendMessagePromise<SettingsWire>(msg);
  return ask({ type: "maintenance_supporter/settings", lite: true }).catch((err: unknown) => {
    // The old server rejects the unknown key; anything else is a failure.
    if ((err as { code?: string } | null)?.code === "invalid_format") return ask({ type: "maintenance_supporter/settings" });
    throw err;
  });
}

/** `lite`: without what only the Settings page shows (the notify targets,
 *  the Battery Notes hint, the battery lifetime table), each a scan of the
 *  whole home the server ran for every card on every dashboard (perf
 *  2026-11-06); `parseSettings` reads none of it. A server from before
 *  `lite` (updated, not yet restarted) is asked the old way. */
export function fetchSettingsOnce(hass: HomeAssistant): Promise<SettingsCache> {
  const s = slot();
  if (s.promise) return s.promise;
  const p: Promise<SettingsCache> = askSettingsLite(hass)
    .then((r) => {
      const parsed = parseSettings(r);
      rememberRowActionStyle(parsed.rowActionStyle);
      return parsed;
    })
    .catch(() => {
      // Only drop OUR promise — an invalidate + refetch may have replaced it.
      if (s.promise === p) s.promise = null;
      return FALLBACK_SETTINGS;
    });
  s.promise = p;
  return p;
}

/** Call after a successful `global/update` (any bundle): the next reader
 *  fetches the new settings instead of the page's first answer. */
export function invalidateSettingsCache(): void {
  slot().promise = null;
}
