/** Maintenance Supporter Sidebar Panel. */

import { LitElement, html, nothing, render, type TemplateResult } from "lit";
import { isSafeLink } from "./helpers/url";
import { clickOnActivationKey, onActivationKey } from "./helpers/keyboard";
import { matchesQuery, queryTokens, scoreFields, substringAllowed } from "./helpers/search-match";
import { objectRef, parseRef, renderRefChip, taskRef, type HasRef } from "./helpers/reference";
import { applySubscriptionEvent, type SubscriptionEvent } from "./helpers/subscription-merge";
import { isStaleBundle, pendingRestartVersion, type ServerVersion } from "./helpers/bundle-version";
import { windowMixesVersions } from "./helpers/locale-core";
import { customElement, property, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { guard } from "lit/directives/guard.js";
import { cache } from "lit/directives/cache.js";
import { keyed } from "lit/directives/keyed.js";
import { StatesRedrawGate } from "./helpers/hass-changes";
import {
  mdiAccountOutline, mdiCheck, mdiCheckboxBlankCircleOutline, mdiChevronDoubleDown, mdiChevronDoubleUp, mdiCircleMedium, mdiCubeOutline,
  mdiFolderOutline, mdiMapMarkerOutline, mdiNfcVariant, mdiQrcode, mdiSkipNext, mdiTagOutline,
} from "@mdi/js";
import { syncLocaleFromHass, sharedStyles, STATUS_COLORS, currencySymbolOf, t, ensureLocale, isLocaleLoaded, formatDate, formatDayCount, formatDueDays, countText, formatInterval, formatRecurrence, setProfilePrefs, langOf, formatCost, formatNumber, formatQty, formatUnit, syncCurrencyDecimals, taskTypeLabel} from "./styles";
import { OVERVIEW_TABS, type OverviewTab } from "./helpers/overview-tabs";
import { LS_KEYS, lsGet, lsSet } from "./helpers/storage-keys";
import { openHtmlInNewTab, openSignedDocument, preopenTab, signApiPath } from "./helpers/document-url";
import { readObjectsCache, writeObjectsCache } from "./helpers/objects-cache";
import { askDeleteTask } from "./helpers/delete-task";
import { hydrateObjects } from "./helpers/hydrate-objects";
import { subscribeAcrossReconnects } from "./helpers/live-subscription";
import { taskIsFor, taskUserIds } from "./helpers/assignees";
import { quickComplete, quickCompleteOn } from "./helpers/quick-complete";
import { completesItself } from "./helpers/completes-itself";
import { cycleSpanDays, daysProgress } from "./helpers/interval";
import { buildObjectReportHtml, type ReportLabels } from "./helpers/report";
import { warrantyStatus } from "./helpers/warranty";
import { OBJECT_COLUMNS, DEFAULT_OBJECTS_TABLE_COLUMNS, KNOWN_OBJECT_COLUMNS, sanitizeColumns } from "./helpers/object-columns";
import { downloadTextFile } from "./helpers/download";
import { notesPlainText, renderNotesMarkdown } from "./helpers/notes-markdown";
import { buildTaskWorksheetHtml, type WorksheetExcerpt, type WorksheetLabels } from "./helpers/worksheet";
import { describePartLink } from "./helpers/shared-parts";
import { docDisplayName } from "./helpers/document-categories";
import { effectivePhase } from "./helpers/phases";
import { renderTaskTitle, taskTitleText, triggerDetailText } from "./helpers/event-titles";
import { recommendationReason, type HomeProfile, type TemplateRecommendation } from "./helpers/home-profile";
import { buildCompleteDialogArgs, fillAndOpenCompleteDialog } from "./helpers/complete-dialog-args";
import { areaDisplayName, areaKeyOf, areaLabel } from "./helpers/area-history";
import { panelStyles } from "./panel-styles";
import { topLayer, topLayerStyles } from "./helpers/top-layer";
import { betaUi, betaWith, setBetaUi } from "./helpers/beta-ui";
import { menuIsHa, renderHaMenu, renderPopupMenu, type MenuEntry } from "./helpers/menu";

// Global search (#171): what the panel needs to know about a hit — enough
// to render one row and to act on it (open the page / the document).
interface SearchHit {
  kind: "object" | "task" | "part" | "document" | "content" | "history";
  entryId: string;
  taskId?: string;
  docId?: string;
  docKind?: string | null;
  url?: string | null;
  page?: number | null;
  /** #170: the hit's reference ("8.3", "8.3-2") when numbered. */
  ref?: string | null;
  label: string;
  sub: string;
  snippet?: string;
  score: number;
  icon: string;
}
interface RemoteDocHit {
  id: string; entry_id: string; object_name: string; kind: string; title?: string | null; filename?: string | null;
  url?: string | null; tags?: string[]; match: "meta" | "content"; page?: number | null; snippet?: string; score: number;
}
interface RemoteHistoryHit {
  entry_id: string; task_id: string; task_name: string; object_name: string; timestamp?: string | null;
  type?: string | null; snippet: string; score: number; ref?: string | null;
}
const SEARCH_MIN_CHARS = 2;
/** Is `q` enough to search for? Two characters, or one that is a word of
 *  its own: a single ideograph such as 泵 (review 2026-12-06, H1). */
const searchable = (q: string): boolean => q.length >= SEARCH_MIN_CHARS || (q.length > 0 && substringAllowed(q));
const SEARCH_DEBOUNCE_MS = 250;
/** The new look's list search follows the box after this pause in typing. */
const LIST_SEARCH_PAUSE_MS = 150;
const SEARCH_GROUP_CAP = { objects: 6, tasks: 10, parts: 6, documents: 8, history: 6 } as const;
const MDI_MAGNIFY = "M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z";
import type {
  HomeAssistant,
  MaintenanceObject,
  MaintenanceObjectResponse,
  MaintenanceTask,
  MaintenanceGroup,
  StatisticsResponse,
  BudgetStatus,
  AdvancedFeatures,
  TaskRow,
  HistoryEntry,
  StatisticsPoint,
  SavedView,
  SavedViewFilters,
  ManualDocRef,
} from "./types";
import { StatisticsService } from "./statistics-service";
import { UserService } from "./user-service";
// The heavy dialogs + the settings view are NOT imported here: they are
// esbuild code-split chunks loaded by _ensureLazyUi() right after mount
// (roadmap perf wave 2, item 5). Only their types are imported — esbuild
// tree-shakes type-only imports, so they cost the entry bundle nothing.
import type { DeviceSwap, MaintenanceObjectDialog } from "./components/object-dialog";
import "./components/documents-section";
import "./components/parts-section";
import "./components/object-history-section";
import "./components/template-updates";
import "./components/task-documents";
import type { MaintenanceTaskDialog } from "./components/task-dialog";
import type { MaintenanceCompleteDialog, TaskCompletedDetail } from "./components/complete-dialog";
import { undoCompletion } from "./helpers/undo-completion";
import type { MaintenanceQrDialog } from "./components/qr-dialog";
import type { MaintenanceAdoptProblemSensorsDialog } from "./components/adopt-problem-sensors-dialog";
import "./components/battery-fleet-section";
import type { MaintenanceSuggestedSetupsDialog } from "./components/suggested-setups-dialog";
// v2.0.0: panel uses the extracted Calendar Card instead of its own
// _renderCalendar() method — single source of truth for the calendar view.
import "./maintenance-calendar-card";
// v2.2.0: in-place edit dialog for past history entries
import "./components/history-edit-dialog";
import type {
  MaintenanceHistoryEditDialog,
  HistoryEntryDraft,
} from "./components/history-edit-dialog";
import "./components/confirm-dialog";
import type { MaintenanceConfirmDialog } from "./components/confirm-dialog";
import type { BulkChanges, BulkMode, MaintenanceBulkEditDialog } from "./components/bulk-edit-dialog";
import "./components/storage-section-card";
import "./components/seasonal-overrides-dialog";
import type { SeasonalOverridesDialog } from "./components/seasonal-overrides-dialog";
import "./components/group-dialog";
import type { MaintenanceGroupDialog } from "./components/group-dialog";
import "./components/saved-views-dialog";
import type { MaintenanceSavedViewsDialog } from "./components/saved-views-dialog";
import { drawsItself, hasTrend, ruleSensors, type SparklineContext } from "./renderers/sparkline";
import { buildCalendarBuckets, type CalendarEvent } from "./helpers/calendar-bucket";
import { deleteObjectMessage } from "./helpers/delete-object-message";
import { haToday } from "./helpers/ha-time";
import { renderTriggerProgress, renderMiniSparkline, computeTrend, renderDueText, renderLastDone } from "./renderers/progress";
import { type HistoryContext } from "./renderers/history";
import { renderUserBadge, type TaskDetailContext } from "./renderers/task-detail";
import { renderPeopleChip, type PersonDisplay } from "./helpers/person";
// The task-detail sub-view as a web component (light-DOM, panel styles apply).
// Side-effect import: type-only imports get tree-shaken and the element
// would never register.
import type { MaintenanceTaskDetailView } from "./components/task-detail-view";
import "./components/task-detail-view";
import { computeWindow, RowHeights, sectionWindow, VIRTUAL_MIN_ROWS } from "./helpers/virtual-window";
import { INITIAL_STICKY, nextStickyState, stickyStateOnSelect, stickyTop, type StickyState } from "./helpers/sticky-pane";
import { askSettingsLite, invalidateSettingsCache, parseSettings, rememberedRowActionStyle, rememberRowActionStyle, type SettingsWire } from "./helpers/settings-cache";
import { partCostMode, type PartsCostMode } from "./helpers/parts-cost";
import { canWrite } from "./helpers/permissions";
// #226: the All-parts view's Use pill (the parts shelf imports it too).
import "./components/ms-part-use";
import "./components/ms-part-purchase";
import type { PartFormKind, PartFormOpenDetail } from "./components/ms-part-purchase";
import "./components/parts-list";
import type { OpenPartForm } from "./components/parts-list";
import { cleanGtin, searchParts, type PartSearch } from "./helpers/part-codes";
import { expiryChipStyles, renderExpiryChip, type PartBatch } from "./helpers/part-expiry";
import { ancestorsOf, buildObjectTree, nests, objectPath, sortTree, subtreeOf, treeRows, type ObjectTree } from "./helpers/object-tree";
import { renderStatusBadge, statusKey, statusLabel, type StatusLike } from "./renderers/status";
import { TOAST_MS, ACTION_TOAST_MS, haToast } from "./helpers/toast";
import { isCounterTrigger, isStateRule, primaryTriggerEntity, triggerUnit } from "./helpers/trigger-entities";
import { TASK_PRIORITIES_HIGH_FIRST } from "./helpers/task-choices";
import { fetchTaskHistory } from "./helpers/task-history-fetch";
import { budgetLevel } from "./helpers/budget-level";
import { buildHistoryEntryDraft } from "./helpers/history-draft";
import { readingSlotDelta } from "./helpers/reading-slots";
import { bulkResultMessage, codedFailures, runWs, runWsEach } from "./helpers/ws-run";
import { snoozedMessage, type SnoozeResult } from "./helpers/snooze";
import { STATUS_ORDER, isInertTask, isUrgentStatus, statusRank } from "./status-constants";
import { collapsible } from "./helpers/collapsible";
import { selectField, selectIsHa } from "./helpers/select-field";
import { checkField } from "./helpers/check-field";
import { renderTabBar } from "./helpers/tab-bar";

// #191: all_areas = the areas page, area = one area's history and costs.
type View = "overview" | "object" | "task" | "all_objects" | "all_parts" | "all_areas" | "area";
/** What a panel history entry carries (_pushPanelState). */
type PanelState = { msp_view?: View; msp_entry?: string | null; msp_task?: string | null; msp_area?: string | null };

/** One row of the instance-wide parts overview (#130) — the WS response of
 *  `parts/overview`: the stored part fields plus owner, live stock and the
 *  consuming tasks (own + pooled #111 links). */
interface PartsOverviewRow {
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
interface PanelLook {
  features: AdvancedFeatures;
  budget: BudgetStatus | null;
  refsInLists: boolean;
}

type SortMode = "due_date" | "object" | "type" | "task_name" | "area" | "assigned_user" | "group";
type ObjectSortMode = "alphabetical" | "due_soonest" | "task_count";
type GroupByMode = "none" | "area" | "group" | "user" | "object";
// OverviewTab + OVERVIEW_TABS live in helpers/overview-tabs.ts — shared with the panel card's tab preset (#174).

// Value lists for everything that arrives as a free string — localStorage,
// a saved view, a deep-link query — and must be validated before it lands in
// state (an unknown mode would be persisted and silently break sorting).
const SORT_MODES: readonly SortMode[] = ["due_date", "object", "type", "task_name", "area", "assigned_user", "group"];
const GROUP_BY_MODES: readonly GroupByMode[] = ["none", "area", "group", "user", "object"];
// (OVERVIEW_TABS: imported from helpers/overview-tabs.ts.)
/** The dashboard list's status filter options (the <select> in the toolbar)
 *  — in the urgency order every list sorts by (it offered due soon before
 *  triggered, the one copy out of line; DRY audit 2026-09-26). */
const STATUS_FILTERS: readonly string[] = STATUS_ORDER;
/** #179: the object page's collapsible sections — the ids saved under
 *  LS_KEYS.objectSections and accepted by the `?section=` deep link. */
type ObjectSection = "children" | "tasks" | "documents" | "parts" | "history";
// #225: "children" = the objects inside this one.
const OBJECT_SECTIONS: readonly ObjectSection[] = ["children", "tasks", "documents", "parts", "history"];

/** A task row's identity. The rows are rendered by it (lit's repeat), so a
 *  row's element stays with its task when the list moves: the scroll window
 *  shifts, a completion re-sorts. Rendered by position, the element that
 *  held the keyboard focus showed the next task instead (2026-11-01). */
const rowKey = (r: TaskRow): string => `${r.entry_id}/${r.task_id}`;
/** The paperclip badge's tooltip: "Documents: 3". It read "1 Documents"
 *  (DRY audit 2026-10-30: the count beside a plural label, three times). */
const docBadgeTitle = (count: number, lang: string): string => `${t("documents", lang)}: ${formatNumber(count, lang)}`;

// Chart dimension constants for mini sparklines (overview)

/** The ⋮ of the object and task menus. */
const MORE_PATH = "M12,16A2,2 0 0,1 14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18A2,2 0 0,1 12,16M12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12A2,2 0 0,1 12,10M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4Z";

@customElement("maintenance-supporter-panel")
export class MaintenanceSupporterPanel extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ type: Boolean, reflect: true }) public narrow = false;
  /** #145: the panel itself is tight (< 880 px) although the viewport is not
   *  `narrow` — an iPad in portrait with HA's sidebar docked leaves ~768 px.
   *  The wide row grid then cannot hold labelled action buttons, so the
   *  compact (icon-only) form applies here too. Reflected for the CSS. */
  @property({ type: Boolean, reflect: true }) public tight = false;
  /** ≥1500px panel width (2026-09-01): master-detail split — the dashboard
   *  keeps the task list on the left and docks the task detail on the right
   *  (a mail client's preview pane). Reflected for the CSS. */
  @property({ type: Boolean, reflect: true }) public split = false;
  /** Panel at least 2200 px wide (a 2560 screen beside the sidebar): the
   *  object page (beta) lays its sections out in two columns. */
  @property({ type: Boolean, reflect: true }) public wide = false;
  private _tightObserver: ResizeObserver | null = null;
  @property({ attribute: false }) public panel: Record<string, unknown> = {};
  /** #174: mounted inside `maintenance-supporter-panel-card` rather than as
   *  the sidebar panel — no hamburger (the dashboard has its own header), no
   *  safe-area padding (the dashboard wrapper applies it), deep links read
   *  from whatever path the dashboard has. Reflected for the CSS. */
  @property({ type: Boolean, reflect: true }) public embedded = false;
  /** #174: the card's opening tab / saved view — applied once on the initial
   *  load when the URL carries no `tab` / `view` of its own, WITHOUT
   *  persisting (the sidebar panel keeps its remembered tab). */
  @property({ attribute: false }) public presets: { tab?: string; view?: string } = {};
  /** Once per element instance — deliberately NOT reset on disconnect: HA
   *  re-attaches the card element on edit-mode toggles and view switches,
   *  and a reset flipped a user who had moved off the preset tab back onto
   *  it every time (bug audit 2026-09-12). */
  private _presetsApplied = false;
  /** #174: the pathname the panel was mounted on. Embedded, deep links are
   *  only ours while the page is still on that path — HA fires
   *  `location-changed` before it swaps the DOM, so a card that is about to
   *  be detached would otherwise consume another view's `?tab=` (bug audit
   *  2026-09-12). */
  private _mountPath: string | null = null;

  @state() private _objects: MaintenanceObjectResponse[] = [];
  @state() private _stats: StatisticsResponse | null = null;
  @state() private _view: View = "overview";
  // #130: rows of the all-parts view; null until first load.
  @state() private _allParts: PartsOverviewRow[] | null = null;
  /** #294: the find field of All parts, a name or a barcode. */
  @state() private _partsQuery = "";
  /** The part an unknown barcode is to be added to ("entry|part"). */
  @state() private _partsCodeTarget = "";
  /** The one open form of the All parts table: which part, which of its two. */
  @state() private _partsForm: OpenPartForm | null = null;
  /** A ?code= deep link waits for the parts to load before it is looked up. */
  private _partsFindPending = false;
  @state() private _selectedEntryId: string | null = null;
  @state() private _selectedTaskId: string | null = null;
  /** #191: the area on the `area` view (HA area id or area-history NO_AREA). */
  @state() private _selectedAreaId: string | null = null;
  @state() private _filterStatus = "";
  @state() private _filterUser: string | null = null;
  @state() private _filterLabel: string | null = null;
  // 2026-10 places: "" = all, "home" = objects without a place, else a zone id.
  @state() private _filterPlace = "";
  /** #134: only tasks of this priority (low|normal|high); "" = no filter. */
  @state() private _filterPriority = "";
  // v2.24: shared saved filter views + the id of the one currently applied ("" =
  // none; cleared the moment the user hand-edits any filter control).
  @state() private _savedViews: SavedView[] = [];
  @state() private _activeViewId = "";
  @state() private _unsub: (() => void) | null = null;
  @state() private _chartRangeDays = (() => {
    try {
      const v = parseInt(lsGet(LS_KEYS.chartRange) || "", 10);
      return [7, 30, 90, 365].includes(v) ? v : 30;
    } catch {
      return 30;
    }
  })();
  @state() private _hideOutliers = (() => {
    try { return lsGet(LS_KEYS.chartHideOutliers) === "1"; } catch { return false; }
  })();
  @state() private _historyFilter: string | null = null;
  @state() private _budget: BudgetStatus | null = null;

  private get _currencySymbol(): string {
    return currencySymbolOf(this._budget);
  }

  @state() private _groups: Record<string, MaintenanceGroup> = {};
  @state() private _detailStatsData: Map<string, StatisticsPoint[]> = new Map();
  @state() private _miniStatsData: Map<string, StatisticsPoint[]> = new Map();
  @state() private _features: AdvancedFeatures = { adaptive: false, seasonal: false, environmental: false, budget: false, groups: false, checklists: false, schedule_time: false, completion_actions: false, places: false, beta_editor: false };
  // HA user IDs (UUIDs) granted full panel access despite not being HA admins.
  @state() private _adminPanelUserIds: string[] = [];
  // v2.8.4: master switch — the allowlist only grants the full panel when this
  // is on (default off → every non-admin is read-only, admins unaffected).
  @state() private _operatorWriteEnabled = false;
  // Default warning_days from the global config entry — used as the initial
  // value in the task-create dialog so the Settings → General → "Default
  // warning days" choice actually flows through to new tasks.
  @state() private _defaultWarningDays = 7;
  /** #231: the to-do mirror's default lists (task dialog + task page). */
  @state() private _mirrorTodoDefault: string[] = [];
  /** #273: user id → that person's own to-do list. */
  @state() private _todoPersonLists: Record<string, string> = {};
  /** #145: global "Task row actions" style (buttons_compact | buttons | icons). */
  /** Starts as this browser last saw it, so the first draw of the list
   *  already wears the household's style (helpers/settings-cache). */
  @state() private _rowActionStyle = rememberedRowActionStyle();
  /** The feature switches, the budget and the reference numbers are known
   *  (from the last visit's cache or from the server): only then are they
   *  worth remembering for the next first draw. */
  private _lookKnown = false;
  /** #170: reference numbers in front of names in the lists (global setting). */
  @state() private _refsInLists = false;
  /** #104: when spare parts count — what the complete dialog says about them. */
  @state() private _partsCostMode: PartsCostMode = "purchase";
  /** #145: one-time "rows look different now" notice for existing installs. */
  @state() private _rowActionNotice = false;
  @state() private _actionLoading = false;
  @state() private _moreMenuOpen = false;
  @state() private _objMenuOpen = false;
  /** #225: the Add sub-object choices, opened from the Sub-objects heading
   *  or from the ⋮ menu (where it takes the ⋮ menu's place). */
  @state() private _subObjMenu: "head" | "more" | null = null;
  @state() private _toastMessage = "";
  /** error = red (a refusal, a failure); info = neutral like HA's own
   *  toasts — a success used to show in the error red too (2.95). */
  @state() private _toastKind: "error" | "info" = "error";
  @state() private _toastUndo: (() => void) | null = null;
  @state() private _toastActionLabel = "";
  // Narrow-viewport disclosure (UX 2026-07): filters and create-actions are
  // occasional-use — collapsed behind two toggle buttons so the task list
  // starts above the fold on phones. Desktop renders them inline as before.
  @state() private _filtersOpen = false;
  /** Beta overview (Home Assistant's list pages): the inline search over the
   *  task list, and whether the filter pane is open. */
  @state() private _listSearch = "";
  /** What the search box holds: the list follows a moment after typing
   *  stops, not on every key (a list redraw per key cost a phone a click's
   *  time, perf 2026-11-02). */
  private _listSearchDraft = "";
  private _listSearchTimer = 0;
  @state() private _filterPaneOpen = lsGet(LS_KEYS.filterPane) === "1";
  /** The filter pane's sections the user opened (Status opens by default). */
  @state() private _paneSections = new Set<string>(["status"]);
  // #125: the one "New" menu replacing the six action buttons, plus the
  // getting-started chip discovery counts (fetched once, young installs only).
  @state() private _newMenuOpen = false;
  @state() private _gsSetupsCount = 0;
  @state() private _gsAdoptCount = 0;
  private _gsLoaded = false;
  // 2.95: tasks whose completion could also reset the integration's counter
  // — offered to every install (the fix for tasks adopted before), once.
  private _resetOffersLoaded = false;
  @state() private _resetOffersCount = 0;
  // Battery Fleet: offer one-click setup only when Battery Notes is present
  // and the fleet isn't set up yet.
  @state() private _batteryFleetSetupAvailable = false;
  @state() private _staleBundle = false;
  /** This window also runs an older bundle of ours (a card loaded before an
   *  update): only a reload brings the page onto one version again. */
  @state() private _mixedVersions = false;
  /** The version an update installed while Home Assistant still runs the
   *  old code (helpers/update_state.py); null when both agree. */
  @state() private _restartPendingVersion: string | null = null;
  private _staleChecked = false;
  private _onReconnect = (): void => {
    this._checkServerVersion();
    this._reloadIfIncomplete();
  };
  /** The last load did not get everything it asked for. A page opened in
   *  the seconds after a restart, while the integration's commands are not
   *  registered yet, stayed on the defaults (features off, the classic
   *  editor, read-only for a delegated operator, no views or groups) until
   *  some action reloaded: only the objects came back, through the
   *  subscription. The load runs again when the connection is ready and
   *  when the subscription's list arrives (bug audit 2026-11-14, F9-5). */
  private _loadIncomplete = false;
  private _reloadIfIncomplete(): void {
    if (!this._loadIncomplete || !this.hass) return;
    void this._loadData();
    // The people were asked once, beside that first load, and a failed
    // answer reads as "nobody": no names on the rows, nothing to sort or
    // group by person until the page was reloaded (bug review 2026-12-05,
    // F10-3).
    void this._userService?.getUsers(true).then(() => {
      this._usersVersion++;
      this.requestUpdate();
    });
  }
  private _toastTimer: ReturnType<typeof setTimeout> | null = null;
  private _dismissedSuggestions = new Set<string>();

  // Dashboard redesign state
  @state() private _overviewTab: OverviewTab = (() => {
    try {
      const v = lsGet(LS_KEYS.overviewTab);
      return v === "today" || v === "calendar" ? v : "dashboard";
    } catch { return "dashboard"; }
  })();
  @state() private _activeTab: "overview" | "history" | "trace" = "overview";
  @state() private _costDurationToggle: "cost" | "duration" | "both" = "both";
  @state() private _historySearch = "";
  @state() private _sortMode: SortMode = "due_date";
  @state() private _objectSortMode: ObjectSortMode = "alphabetical";
  /** The objects table's column sort, over the Sort dropdown's order while
   *  set (picking from the dropdown clears it). */
  @state() private _objTableSort: { key: string; dir: "asc" | "desc" } | null = null;
  @state() private _groupByMode: GroupByMode = "none";
  // (#67): All-Objects view mode (cards|table) + the configurable table
  // columns sourced from the global setting (sanitised; defaults until loaded).
  @state() private _objectViewMode: "cards" | "table" = "cards";
  @state() private _objectsTableColumns: string[] = DEFAULT_OBJECTS_TABLE_COLUMNS;
  // v2.10.0: archived tasks/objects are hidden until this toggle is on.
  @state() private _showArchived = false;
  // v2.15.0: bulk selection on the dashboard task list (multi-select +
  // complete/archive). Keys are `${entry_id}:${task_id}`.
  @state() private _bulkMode = false;
  @state() private _bulkSelected = new Set<string>();
  /** #188: multi-select in the All-objects view (delete / archive many at once). */
  @state() private _objBulkMode = false;
  @state() private _objBulkSelected = new Set<string>();
  /** #188: the task selection bar's overflow menu (Move to another object…). */
  @state() private _bulkMenuOpen = false;
  // Virtualized dashboard task table (large installs): only rows in the
  // scroll window are in the DOM; spacers keep the scrollbar honest. The
  // window is recomputed from `.content` scroll/resize (rAF-throttled).
  @state() private _virtStart = 0;
  @state() private _virtEnd = 0; // 0 = uninitialized → initial slice
  /** Measured height of every row that has been on screen, by row key. */
  private _virtHeights = new RowHeights();
  /** Row keys of the table in render order, and where the rendered slice
   *  starts, so a window pass can tell which row each element is. */
  private _virtKeys: string[] = [];
  private _virtRenderedStart = 0;
  /** Window moves since the last scroll/resize or list change (loop guard). */
  private _virtPasses = 0;
  private _virtTotalRows = 0;
  private _virtScrollAttached = false;
  private _virtRaf = 0;
  /** The grouped list, windowed like the flat one: each open section's row
   *  keys in render order, the slice of each that is drawn, and the slices
   *  the last window pass asked for (by section label). */
  private _virtGroups: Array<{ key: string; keys: string[] }> = [];
  private _virtGroupDrawn: Array<readonly [number, number]> = [];
  @state() private _virtGroupWin: ReadonlyMap<string, readonly [number, number]> = new Map();
  private _virtGroupHeights = new RowHeights();
  private _virtGroupSig = "";
  /** Back on a kept list (see _renderView): where it was scrolled, by view,
   *  and whether this view change should go back there. */
  private _listScroll = new Map<View, number>();
  private _restoreListScroll = false;
  private _contentScrollTop = 0;
  /** Bumped on each change of page: the overview's calendar and settings
   *  are built afresh on a return, as they were before it was kept. */
  private _viewEntry = 0;
  // Split view (2026-09-02): the docked detail pane is scroll-aware sticky
  // (helpers/sticky-pane) — it never scrolls on its own; a pane taller than
  // the viewport is pinned by its bottom edge while scrolling down and by
  // its top edge while scrolling up.
  private _stickyState: StickyState = INITIAL_STICKY;
  private _stickySelectPending = false;
  private _stickyRaf = 0;
  private _stickyAttached = false;
  private _stickyObserver: ResizeObserver | null = null;
  // Group-by sections collapsed by the user (keyed by section label). Cleared
  // when the group-by mode changes — labels mean something else then.
  @state() private _collapsedGroups = new Set<string>();
  // v2.15.0: collapsed analysis sections on the task-detail overview tab,
  // remembered per section across visits.
  @state() private _collapsedSections: Set<string> = (() => {
    try { return new Set(JSON.parse(lsGet(LS_KEYS.collapsedSections) || "[]")); }
    catch { return new Set(); }
  })();
  // #179: object-page sections the user folded away — one setting for every
  // object. A collapsed section's component is not rendered at all (no
  // thumbnails load, nothing to scroll past). `_objectSectionOverride` opens
  // one section for the current visit only (a search hit, a `?section=`
  // link) and leaves the saved set alone.
  @state() private _objectSectionsCollapsed: Set<ObjectSection> = (() => {
    try {
      const raw: unknown = JSON.parse(lsGet(LS_KEYS.objectSections) || "[]");
      return new Set((Array.isArray(raw) ? raw : []).filter((s): s is ObjectSection => (OBJECT_SECTIONS as readonly unknown[]).includes(s)));
    } catch { return new Set<ObjectSection>(); }
  })();
  @state() private _objectSectionOverride: ObjectSection | null = null;
  // #225: the objects table's parents opened to show the rows inside them —
  // folded by default, remembered per browser.
  @state() private _objTreeOpen: Set<string> = (() => {
    try {
      const raw: unknown = JSON.parse(lsGet(LS_KEYS.objectTreeOpen) || "[]");
      return new Set((Array.isArray(raw) ? raw : []).filter((s): s is string => typeof s === "string"));
    } catch { return new Set<string>(); }
  })();
  // v2.15.0: command palette ("/" since 2.18.1 — Ctrl+K clashed with HA's own
  // global search); 2.78 (#171): the panel's global search — a magnifier in
  // the header opens it too, results are grouped (objects / tasks / parts
  // from the loaded data, documents + history notes from the server).
  @state() private _paletteOpen = false;
  @state() private _paletteQuery = "";
  @state() private _paletteActive = 0;
  @state() private _searchRemote: { query: string; documents: RemoteDocHit[]; history: RemoteHistoryHit[] } | null = null;
  private _searchTimer: ReturnType<typeof setTimeout> | null = null;
  private _searchSeq = 0;
  // v2.15.0: template gallery (surfaces the config-flow object templates).
  @state() private _templateGalleryOpen = false;
  @state() private _templates: Array<{ id: string; name: string; category: string; tasks: unknown[]; disabled?: boolean } & TemplateRecommendation> = [];
  @state() private _homeProfile: HomeProfile | null = null;
  @state() private _templateCategories: Record<string, { icon?: string; [k: string]: unknown }> = {};
  @state() private _templateBusy = false;
  /** #225: the object a template's new object goes inside, while the
   *  gallery is open from Add sub-object. */
  @state() private _templateParentId: string | null = null;
  /** Beta editor (2026-10): a template opens its task list first, with
   *  every task ticked; Create makes only the ticked ones. */
  @state() private _templatePreview: (typeof this._templates)[number] | null = null;
  @state() private _templatePicked: Set<number> = new Set();
  // v1.5.0: Calendar tab state
  // v2.0.0: window-days + user-filter state moved into the
  // <maintenance-supporter-calendar-card> custom element — the panel just
  // renders the card and intercepts its ll-custom open-task events.

  private _statsService: StatisticsService | null = null;
  private _userService: UserService | null = null;
  /** Bumped when the members' names arrive: they name and sort the rows. */
  private _usersVersion = 0;
  /** The rows of the last computation per (filterStatus, search), with the
   *  inputs they came from. A render asks several times, and an update that
   *  left every input alone (a scroll step, a change of some sensor's state)
   *  gets the same rows, the same objects, so the rows draw nothing new
   *  (perf 2026-11-02). */
  private _rowsMemo = new Map<string, TaskRow[]>();
  private _rowsMemoInputs: readonly unknown[] = [];
  /** Bumped each time the rows are computed anew. */
  private _rowsGeneration = 0;
  /** The virtual table's rendered slice, and the one last measured. */
  private _virtRenderedSig = "";
  private _virtMeasuredSig = "";
  /** A `hass` whose only change was `states` waits (see shouldUpdate). */
  private readonly _statesGate = new StatesRedrawGate(this);
  private _dataLoaded = false;
  private _lastConnection: HomeAssistant["connection"] | null = null;

  private get _lang(): string {
    return langOf(this.hass);
  }

  /**
   * Operator mode = read-only end-user mode (hides every create/edit/delete action).
   *
   * Gating (full panel only when an exception applies):
   *   - admins (incl. the owner) always see the full panel
   *   - a non-admin sees the full panel only when operator-write delegation is
   *     enabled AND their ID is in the `admin_panel_user_ids` allowlist
   *   - everyone else sees operator mode (the household actions only:
   *     Complete / Skip / Reset / Postpone / Snooze — helpers/permissions
   *     HOUSEHOLD_ACTIONS, read tier on the server)
   *
   * Delegation defaults OFF, so out of the box every non-admin is read-only.
   * The switch + allowlist are managed by an admin under Settings → Panel
   * Access (either the panel's Settings tab or the HA config flow), and the
   * server mirrors this exact rule in helpers/permissions.user_may_write.
   */
  private get _isOperator(): boolean {
    // No user yet (pre-hass state) → read-only, the safe default.
    return !canWrite(this.hass?.user, {
      operatorWriteEnabled: this._operatorWriteEnabled,
      operatorIds: this._adminPanelUserIds,
    });
  }

  private _popstateHandler = (e: PopStateEvent) => this._onPopState(e);
  private _locationChangedHandler = () => this._onLocationChanged();

  /** Lazy UI chunks (perf wave 2, item 5): the six dialogs + the settings
   *  view are code-split out of the entry bundle and fetched in parallel
   *  right after mount — the critical parse path shrinks while every open
   *  path goes through _ui(), so a click can never race a still-loading
   *  chunk. */
  private _lazyUi: Promise<unknown> | null = null;

  private _ensureLazyUi(): Promise<unknown> {
    if (!this._lazyUi) {
      this._lazyUi = Promise.all([
        import("./components/object-dialog"),
        import("./components/task-dialog"),
        import("./components/complete-dialog"),
        import("./components/qr-dialog"),
        import("./components/adopt-problem-sensors-dialog"),
        import("./components/suggested-setups-dialog"),
        import("./components/settings-view"),
        import("./components/bulk-edit-dialog"),
      ]).then(() => this.updateComplete);
    }
    return this._lazyUi;
  }

  /** The first task page after the panel loaded opened at two thirds of the
   *  speed of every later one: its code ran and Lit prepared its templates
   *  for the first time, and Home Assistant's buttons and icons in it drew
   *  for the first time (72 ms against 48 on a phone at half speed, 37
   *  against 21 on a desktop, perf 2026-11-02). Once the list is up and the
   *  browser is idle, one task's page is drawn once, hidden, in a shadow root
   *  of its own that no query of the panel reaches into, then dropped.
   *  Without an object id its documents block loads nothing. */
  private _warmedUp = false;
  /** The object page the same way, in the next idle slice (both in one made
   *  one long task): the first one opened at about half the speed of later
   *  ones (52-76 ms against 26-50 on a phone at half speed, up to 81 against
   *  13-19 on a desktop, prod 2026-11-02). */
  private _objectWarmedUp = false;
  private _warmPending = false;

  private _scheduleWarmUp(): void {
    if ((this._warmedUp && this._objectWarmedUp) || this._warmPending) return;
    this._warmPending = true;
    const run = () => {
      this._warmPending = false;
      if (this._warmedUp) {
        this._warmUpObjectPage();
        return;
      }
      this._warmUpTaskPage();
      if (this._warmedUp) this._scheduleWarmUp();
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    if (idle) idle(run, { timeout: 5000 });
    else window.setTimeout(run, 1500);
  }

  private _warmUpTaskPage(): void {
    const root = this.shadowRoot;
    if (this._warmedUp || !root || !this.isConnected) return;
    const obj = this._objects.find((o) => o.tasks.length > 0);
    if (!obj) return; // again when the objects are in (updated)
    this._warmedUp = true;
    // A task page on screen already did it.
    if (root.querySelector("maintenance-task-detail-view")) return;
    const task = obj.tasks[0];
    const view = document.createElement("maintenance-task-detail-view") as MaintenanceTaskDetailView;
    view.task = task;
    view.ctx = { ...this._taskDetailCtx(obj.entry_id, task.id), entryId: "" };
    const host = document.createElement("div");
    host.hidden = true;
    host.attachShadow({ mode: "open" }).append(view);
    // Before the content Lit draws, so it stays out of Lit's part.
    root.prepend(host);
    void view.updateComplete.then(() => requestAnimationFrame(() => host.remove()));
  }

  /** The page of the object with the most kinds of section, drawn hidden and
   *  dropped. Without an object id its documents, parts and history sections
   *  fetch nothing. */
  private _warmUpObjectPage(): void {
    const root = this.shadowRoot;
    if (this._objectWarmedUp || !root || !this.isConnected) return;
    const kinds = (o: MaintenanceObjectResponse) => Number(o.tasks.length > 0) + Number((o.parts || []).length > 0)
      + Number(o.tasks.some((tk) => (tk.history || []).length > 0));
    const obj = this._objects.reduce<MaintenanceObjectResponse | undefined>((best, o) => (!best || kinds(o) > kinds(best) ? o : best), undefined);
    if (!obj) return;
    this._objectWarmedUp = true;
    const host = document.createElement("div");
    host.hidden = true;
    const box = host.attachShadow({ mode: "open" });
    root.prepend(host);
    render(this._renderObjectPage(obj, true), box, { host: this });
    // Cleared first, so the sections and HA's elements in it disconnect.
    requestAnimationFrame(() => {
      render(nothing, box);
      host.remove();
    });
  }

  /** The requested dialog element, guaranteed upgraded (chunk loaded). */
  private async _ui<T extends Element>(tag: string): Promise<T | null> {
    await this._ensureLazyUi();
    return this.shadowRoot?.querySelector<T>(tag) ?? null;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._mountPath = window.location.pathname;
    // Prefetch the lazy UI chunks AFTER the first paint settles (idle), not
    // here: an eager prefetch put 7 fetches + ~280 KB of parsing in direct
    // competition with the initial data load and measurably slowed first
    // paint. Deep links and early clicks stay safe either way — every open
    // path awaits _ui().
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    const kick = () => { void this._ensureLazyUi().then(() => this._scheduleWarmUp()); };
    if (idle) idle(kick, { timeout: 3000 });
    else window.setTimeout(kick, 1500);
    window.addEventListener("popstate", this._popstateHandler);
    window.addEventListener("location-changed", this._locationChangedHandler);
    window.addEventListener("keydown", this._paletteKeydown);
    if (typeof ResizeObserver !== "undefined") {
      this._tightObserver = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect.width ?? 0;
        // 1000, not 880: between ~880 and ~1000 the wide grid technically
        // fits its column minimums, but the chips track shrinks below any
        // readable width — first the chips painted over the type column
        // (duty-rotation GIF, 2026-08-30), clipped they left ellipsis
        // fragments. Below ~1000 the narrow layout is the honest choice;
        // from there up the chips track keeps ≥150 px of slack.
        if (w > 0) this.tight = w < 1000;
        if (w > 0) this.split = w >= 1500;
        if (w > 0) this.wide = w >= 2200;
      });
      this._tightObserver.observe(this);
    }
    window.addEventListener("resize", this._onVirtualScroll, { passive: true });
    // localStorage.getItem can THROW (Safari private mode / locked-down policies
    // where storage access raises rather than returning null) — an unguarded
    // read here would abort connectedCallback and leave the panel blank. Every
    // other storage access in this file is wrapped; wrap these too.
    try {
      const saved = lsGet(LS_KEYS.taskSort);
      if (saved && (SORT_MODES as readonly string[]).includes(saved)) {
        this._sortMode = saved as SortMode;
      }
      const savedObj = lsGet(LS_KEYS.objectSort);
      if (savedObj && ["alphabetical", "due_soonest", "task_count"].includes(savedObj)) {
        this._objectSortMode = savedObj as ObjectSortMode;
      }
      const [tableKey, tableDir] = (lsGet(LS_KEYS.objectTableSort) ?? "").split(":");
      if (KNOWN_OBJECT_COLUMNS.includes(tableKey) && tableKey !== "actions" && (tableDir === "asc" || tableDir === "desc")) {
        this._objTableSort = { key: tableKey, dir: tableDir };
      }
      const savedGroup = lsGet(LS_KEYS.groupBy);
      if (savedGroup && (GROUP_BY_MODES as readonly string[]).includes(savedGroup)) {
        this._groupByMode = savedGroup as GroupByMode;
      }
      const savedView = lsGet(LS_KEYS.objectView);
      if (savedView === "cards" || savedView === "table") {
        this._objectViewMode = savedView;
      }
    } catch {
      // storage blocked — keep the defaults
    }
    // Skeleton from cache: paint the previous visit's task list immediately;
    // the live payload replaces it through the normal _objects assignment.
    if (this._objects.length === 0) {
      const cached = readObjectsCache<MaintenanceObjectResponse, StatisticsResponse, Partial<PanelLook>>();
      if (cached) {
        // In the look it was painted in; the settings confirm it on load.
        if (cached.beta !== undefined) setBetaUi(cached.beta);
        this._objects = cached.objects;
        if (cached.stats) this._stats = cached.stats;
        // And with what stood around the rows: the budget tiles, the
        // feature switches' controls, the reference numbers.
        const look = cached.extras;
        if (look) {
          if (look.features && typeof look.features === "object") this._features = { ...this._features, ...look.features };
          if (look.budget && typeof look.budget === "object") { this._budget = look.budget; syncCurrencyDecimals(this._budget); }
          if (typeof look.refsInLists === "boolean") this._refsInLists = look.refsInLists;
          this._lookKnown = true;
        }
      }
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("popstate", this._popstateHandler);
    window.removeEventListener("location-changed", this._locationChangedHandler);
    window.removeEventListener("keydown", this._paletteKeydown);
    for (const key of [...this._popupClosers.keys()]) this._dropPopupCloser(key);
    this._tightObserver?.disconnect();
    this._tightObserver = null;
    window.removeEventListener("resize", this._onVirtualScroll);
    this.shadowRoot?.querySelector(".content")?.removeEventListener("scroll", this._onVirtualScroll);
    this._virtScrollAttached = false;
    // Back to 0 as well: a frame cancelled here left the handle set, and
    // the list re-attached later never measured again.
    if (this._virtRaf) cancelAnimationFrame(this._virtRaf);
    this._virtRaf = 0;
    this._detachStickyPane();
    if (this._unsub) {
      this._unsub();
      this._unsub = null;
    }
    this._dataLoaded = false;
    this._initialLoadDone = false;
    this._watchConnection(null);
    this._deepLinkHandled = false;
    // `_presetsApplied` intentionally survives (see its declaration).
    // Pending timers must not fire into a detached element (bug audit
    // 2026-09-12): a debounced search would send a WS query for a closed
    // palette, and a toast timer would leave `_toastMessage` in whatever
    // state it was in when the element comes back.
    if (this._searchTimer) { clearTimeout(this._searchTimer); this._searchTimer = null; }
    if (this._toastTimer) { clearTimeout(this._toastTimer); this._toastTimer = null; }
    this._toastMessage = ""; this._toastUndo = null; this._toastActionLabel = "";
    this._statsService?.clearCache();
    this._statsService = null;
  }

  /** Home Assistant hands the panel a new `hass` on every state change in
   *  the home, many a second in a busy one, and each one redrew the whole
   *  panel and measured its list. The panel draws no entity state of its
   *  own: a change of only `states` redraws at most once a second, and any
   *  other change (a click, areas, the user, the language …) at once, with
   *  the newest `hass` (perf 2026-11-02). */
  protected shouldUpdate(changedProps: Map<string, unknown>): boolean {
    return !this._statesGate.hold(changedProps);
  }

  willUpdate(changedProps: Map<string, unknown>): void {
    super.willUpdate(changedProps);
    this._statesGate.release(changedProps);
    // Section labels are mode-specific ("Kitchen" vs "Family Car"): a
    // collapsed set from the previous mode would fold random new sections.
    if (changedProps.has("_groupByMode") && this._collapsedGroups.size > 0) {
      this._collapsedGroups = new Set();
    }
    if (changedProps.has("_groupByMode")) this._virtGroupWin = new Map();
    if (changedProps.has("_view")) {
      this._viewEntry++;
      // The list leaves the DOM with this update; its offset goes with it.
      const prev = changedProps.get("_view") as View | undefined;
      if (prev === "overview" || prev === "all_objects") this._listScroll.set(prev, this._contentScrollTop);
    }
  }

  updated(changedProps: Map<string, unknown>): void {
    super.updated(changedProps);
    syncLocaleFromHass(this, changedProps);
    if (changedProps.has("hass") && this.hass) {
      if (!this._dataLoaded) {
        this._dataLoaded = true;
        this._watchConnection(this.hass.connection);
        // A reload (F5) keeps the history entry and its state: back on the
        // page the user was on once the objects are in (_restoreAfterReload).
        // Otherwise seed the state so the back button returns to overview.
        // The reload always started over at the overview (2026-11-01).
        const prior = history.state as PanelState | null;
        if (!this.embedded && prior?.msp_view && prior.msp_view !== "overview") this._reloadState = prior;
        else history.replaceState({ msp_view: "overview", msp_entry: null, msp_task: null }, "");
        this._loadData();
        this._subscribe();
      } else if (this.hass.connection !== this._lastConnection) {
        this._watchConnection(this.hass.connection);
        if (this._unsub) {
          try { this._unsub(); } catch { /* ignore */ }
          this._unsub = null;
        }
        this._subscribe();
        this._loadData();
      }

      if (!this._statsService) {
        this._statsService = new StatisticsService(this.hass);
        this._fetchMiniStatsForOverview();
      } else {
        this._statsService.updateHass(this.hass);
      }

      if (!this._userService) {
        this._userService = new UserService(this.hass);
        // Names feed the person filter and the row chips — render once known.
        void this._userService.getUsers().then(() => {
          this._usersVersion++;
          this.requestUpdate();
        });
      } else {
        this._userService.updateHass(this.hass);
      }
    }

    // Virtualized task table: attach the scroll listener once `.content`
    // exists (lit keeps the node stable across renders), then reconcile the
    // window with the just-rendered DOM (measures the new rows, clamps). Only
    // sets state when the window actually moved, a bounded number of times
    // per scroll, so this can't loop.
    const content = this.shadowRoot?.querySelector(".content");
    if (content && !this._virtScrollAttached) {
      content.addEventListener("scroll", this._onVirtualScroll, { passive: true });
      this._virtScrollAttached = true;
    }
    // Back on a kept list: where it was left. Any other page from Back
    // starts at its top, as one opened afresh does. In the next frame, not
    // here: setting the offset lays the page out, and here the HA elements
    // put back with the list have not drawn yet, so the frame laid it out a
    // second time (20 ms on a phone, perf 2026-11-02). Before the window
    // pass, which then measures at the offset restored.
    if (changedProps.has("_view") && this._restoreListScroll) {
      this._restoreListScroll = false;
      const top = this._listScroll.get(this._view) ?? 0;
      requestAnimationFrame(() => {
        const el = this.shadowRoot?.querySelector<HTMLElement>(".content");
        if (el) el.scrollTop = top;
      });
    }
    // Measuring forces a layout: not after a `hass` change that drew the
    // same slice of the same rows again. And not here: the HA elements in
    // fresh rows draw themselves only after this hook, so measuring now
    // laid out a half-built list and the frame laid it out again (45-115 ms
    // per list draw on a real home, perf 2026-11-02). The next frame
    // measures the finished rows once.
    const hassOnly = changedProps.size === 1 && changedProps.has("hass");
    if (!hassOnly || this._virtRenderedSig !== this._virtMeasuredSig) {
      this._virtMeasuredSig = this._virtRenderedSig;
      this._scheduleVirtualWindow();
    }
    this._syncStickyPane(content);
    // The warm-up found no task yet: once some arrive.
    if (changedProps.has("_objects") && this._lazyUi && !(this._warmedUp && this._objectWarmedUp)) this._scheduleWarmUp();
  }

  /** Split view: (de)attach the scroll-aware docking of the detail pane and
   *  apply the current state to the just-rendered DOM. */
  private _syncStickyPane(content: Element | null | undefined): void {
    const pane = this.shadowRoot?.querySelector<HTMLElement>(".split-pane");
    if (!pane || !content) {
      if (this._stickyAttached) this._detachStickyPane();
      return;
    }
    if (!this._stickyAttached) {
      content.addEventListener("scroll", this._onStickyScroll, { passive: true });
      window.addEventListener("resize", this._onStickyScroll);
      if (typeof ResizeObserver !== "undefined") this._stickyObserver = new ResizeObserver(this._onStickyScroll);
      this._stickyAttached = true;
    }
    // Observing an already-observed node is a no-op; a re-created pane
    // (split left and came back) gets picked up here.
    this._stickyObserver?.observe(pane);
    this._updateStickyPane();
  }

  private _detachStickyPane(): void {
    this.shadowRoot?.querySelector(".content")?.removeEventListener("scroll", this._onStickyScroll);
    window.removeEventListener("resize", this._onStickyScroll);
    this._stickyObserver?.disconnect();
    this._stickyObserver = null;
    if (this._stickyRaf) cancelAnimationFrame(this._stickyRaf);
    this._stickyRaf = 0;
    this._stickyAttached = false;
    this._stickyState = INITIAL_STICKY;
    this._stickySelectPending = false;
  }

  /** rAF-throttled scroll/resize/pane-resize handler for the docked pane. */
  private _onStickyScroll = (): void => {
    if (this._stickyRaf) return;
    this._stickyRaf = requestAnimationFrame(() => {
      this._stickyRaf = 0;
      this._updateStickyPane();
    });
  };

  /** Measure scroller/pane/list and apply the next docking state as inline
   *  `top` + `margin-top` on the (sticky) pane. */
  private _updateStickyPane(): void {
    const sr = this.shadowRoot;
    const content = sr?.querySelector<HTMLElement>(".content");
    const pane = sr?.querySelector<HTMLElement>(".split-pane");
    const layout = sr?.querySelector<HTMLElement>(".split-layout");
    const list = sr?.querySelector<HTMLElement>(".split-list");
    if (!content || !pane || !layout || !list) return;
    // Viewport y of the scroller's content origin — turns client rects
    // into scrollTop-space offsets.
    const origin = content.getBoundingClientRect().top - content.scrollTop;
    const m = {
      scrollTop: content.scrollTop,
      viewH: content.clientHeight,
      paneH: pane.offsetHeight,
      listH: list.offsetHeight,
      layoutTop: layout.getBoundingClientRect().top - origin,
      renderedTop: pane.getBoundingClientRect().top - origin,
    };
    // Fresh selection: the detail view fills in asynchronously (its own
    // update + WS loads), so keep re-parking on every pane resize until the
    // user scrolls — from then on the direction machine owns the state.
    if (this._stickySelectPending && m.scrollTop === this._stickyState.lastScrollTop) {
      this._stickyState = stickyStateOnSelect(m);
    } else {
      this._stickySelectPending = false;
      this._stickyState = nextStickyState(this._stickyState, m);
    }
    const next = this._stickyState;
    pane.style.top = `${stickyTop(next.mode, m)}px`;
    pane.style.marginTop = next.marginTop > 0 ? `${next.marginTop}px` : "";
  }

  /** A new selection parks the pane where the user is looking, whatever the
   *  pane was doing before (see stickyStateOnSelect). */
  private _resetStickyPane(): void {
    const content = this.shadowRoot?.querySelector<HTMLElement>(".content");
    this._stickyState = { ...INITIAL_STICKY, lastScrollTop: content?.scrollTop ?? 0 };
    this._stickySelectPending = true;
  }

  /** rAF-throttled scroll/resize handler for the virtualized task table. */
  private _onVirtualScroll = (e?: Event): void => {
    // The offset as it scrolls: a change of page takes the list's from here.
    // Reading it then laid the whole list out once more on its way out
    // (style dirty from the tap), 15 ms on a phone (perf 2026-11-02).
    if (e?.currentTarget instanceof HTMLElement) this._contentScrollTop = e.currentTarget.scrollTop;
    this._virtPasses = 0;
    this._scheduleVirtualWindow();
  };

  /** Reconcile the virtual window in the next frame, once per frame. */
  private _scheduleVirtualWindow(): void {
    if (this._virtRaf) return;
    this._virtRaf = requestAnimationFrame(() => {
      this._virtRaf = 0;
      this._updateVirtualWindow();
    });
  }

  /** Recompute the rendered window of the virtualized task table from the
   *  live scroll position. No-op unless the virtual table is in the DOM. */
  private _updateVirtualWindow(): void {
    const content = this.shadowRoot?.querySelector<HTMLElement>(".content");
    const table = this.shadowRoot?.querySelector<HTMLElement>(".task-table.virtual");
    if (!content || !table) return;
    if (table.classList.contains("grouped")) {
      this._updateGroupedWindow(content, table);
      return;
    }
    // Every rendered row's height goes into the cache under its key (the
    // hidden sizer row is not a data row). The window then comes from the
    // real offsets of the rows above the scroll position, so scrolling down
    // lands on the right row however tall the rows before it were.
    this._virtHeights.setWidth(table.clientWidth);
    const rendered = table.querySelectorAll<HTMLElement>(".task-row:not(.virt-sizer)");
    rendered.forEach((el, i) => {
      const key = this._virtKeys[this._virtRenderedStart + i];
      if (key !== undefined) this._virtHeights.record(key, el.offsetHeight);
    });
    // From the sizer row: the rows start below the beta's header row.
    const anchor = table.querySelector<HTMLElement>(".virt-sizer") ?? table;
    const listTop =
      anchor.getBoundingClientRect().top - content.getBoundingClientRect().top + content.scrollTop;
    const w = computeWindow({
      scrollTop: content.scrollTop,
      viewportHeight: content.clientHeight,
      listTop,
      offsets: this._virtHeights.offsets(this._virtKeys),
      total: this._virtTotalRows,
    });
    if (w.start === this._virtStart && w.end === this._virtEnd) return;
    // Each pass turns estimated heights into measured ones, so the window
    // settles within a few passes. The cap is insurance against a row whose
    // height depends on the window (a 125-task install froze on such a loop,
    // 2026-10-13): the window then holds until the next scroll.
    if (this._virtPasses >= 8) return;
    this._virtPasses++;
    this._virtStart = w.start;
    this._virtEnd = w.end;
  }

  /** The grouped list's window pass: the same measuring, per section. Each
   *  section's rows start where its row block sits in the DOM (the cards and
   *  headers are all there), so a section's window is the flat one's with
   *  that block as the list top; a section well off screen draws no row. */
  private _updateGroupedWindow(content: HTMLElement, table: HTMLElement): void {
    const groups = this._virtGroups;
    const sections = table.querySelectorAll<HTMLElement>(":scope > .group-section");
    const blocks = groups.map((_, i) => sections[i]?.querySelector<HTMLElement>(":scope > .group-rows") ?? null);
    const heights = this._virtGroupHeights;
    heights.setWidth(table.clientWidth);
    blocks.forEach((block, i) => {
      const start = this._virtGroupDrawn[i]?.[0] ?? 0;
      block?.querySelectorAll<HTMLElement>(":scope > .task-row").forEach((el, j) => {
        const key = groups[i].keys[start + j];
        if (key !== undefined) heights.record(key, el.offsetHeight);
      });
    });
    const origin = content.getBoundingClientRect().top - content.scrollTop;
    const next = new Map<string, readonly [number, number]>();
    blocks.forEach((block, i) => {
      const g = groups[i];
      if (!block || g.keys.length === 0) return;
      next.set(g.key, sectionWindow({
        scrollTop: content.scrollTop,
        viewportHeight: content.clientHeight,
        listTop: block.getBoundingClientRect().top - origin,
        offsets: heights.offsets(g.keys),
        total: g.keys.length,
      }));
    });
    const cur = this._virtGroupWin;
    if (next.size === cur.size && [...next].every(([k, w]) => cur.get(k)?.[0] === w[0] && cur.get(k)?.[1] === w[1])) return;
    if (this._virtPasses >= 8) return;
    this._virtPasses++;
    this._virtGroupWin = next;
  }

  /** Follow `conn`'s reconnects for the version check (and stop following
   *  the previous connection). */
  private _watchConnection(conn: HomeAssistant["connection"] | null): void {
    this._lastConnection?.removeEventListener?.("ready", this._onReconnect);
    this._lastConnection = conn;
    conn?.addEventListener?.("ready", this._onReconnect);
  }

  /** Stale-bundle handshake (roadmap guard 2): compare the version esbuild
   *  stamped into this bundle with the backend's — a mismatch means the
   *  browser/service worker is still serving an OLD cached frontend, and no
   *  amount of HA restarts fixes that. Unless an update waits for its
   *  restart: then that explains any difference, and only the restart helps. */
  private _checkServerVersion(): void {
    this.hass.connection
      .sendMessagePromise<ServerVersion>({ type: "maintenance_supporter/version" })
      .then((v) => {
        this._restartPendingVersion = pendingRestartVersion(v);
        this._staleBundle = !this._restartPendingVersion && isStaleBundle(v?.version);
        // Home Assistant's restart does not replace code a window already
        // loaded, so this is checked after it too (the reconnect calls here).
        this._mixedVersions = !this._restartPendingVersion && !this._staleBundle && windowMixesVersions();
      })
      .catch(() => {
        /* backend too old to answer — no banner */
      });
  }

  /** Counts the loads; `_loadApplied` is the newest one whose answer was
   *  taken. */
  private _loadSeq = 0;
  private _loadApplied = 0;

  private async _loadData(): Promise<void> {
    const seq = ++this._loadSeq;
    const [objResult, statsResult, budgetResult, groupsResult, settingsResult, viewsResult] = await Promise.all([
      this.hass.connection.sendMessagePromise({ type: "maintenance_supporter/objects", compact: true }).catch(() => null),
      this.hass.connection.sendMessagePromise({ type: "maintenance_supporter/statistics" }).catch(() => null),
      this.hass.connection.sendMessagePromise({ type: "maintenance_supporter/budget_status" }).catch(() => null),
      this.hass.connection.sendMessagePromise({ type: "maintenance_supporter/groups" }).catch(() => null),
      askSettingsLite(this.hass).catch(() => null),
      this.hass.connection.sendMessagePromise({ type: "maintenance_supporter/views/list" }).catch(() => null),
    ]);
    // An older load's answer that lands after a newer one's (two actions in
    // a row, an action beside the subscription's reload) put the older
    // objects and settings back over the newer ones. Only that one is
    // dropped: the newest answer in hand is always taken, so loads asked
    // faster than they answer still draw (review 2026-12-06, M27).
    if (seq < this._loadApplied) return;
    this._loadApplied = seq;
    this._loadIncomplete = !objResult || !groupsResult || !settingsResult || !viewsResult;
    if (viewsResult) this._savedViews = (viewsResult as { views: SavedView[] }).views || [];
    // The one settings parser (helpers/settings-cache) — the panel kept its
    // own copy of the field rules (DRY audit 2026-09-26).
    const settings = settingsResult ? parseSettings(settingsResult as SettingsWire) : null;
    if (settings) this._lookKnown = true;
    if (objResult) {
      this._objects = hydrateObjects((objResult as { objects: MaintenanceObjectResponse[] }).objects);
      writeObjectsCache(
        this._objects,
        (statsResult as StatisticsResponse | null) ?? this._stats ?? null,
        settings ? settings.features.beta_editor : betaUi(),
        this._lookKnown ? {
          features: settings?.features ?? this._features,
          budget: (budgetResult as BudgetStatus | null) ?? this._budget,
          refsInLists: settings?.refsInLists ?? this._refsInLists,
        } satisfies PanelLook : undefined,
      );
      // #125: getting-started discovery runs AFTER the objects are known —
      // judging youth on the pre-load empty list would bill every mature
      // install for two discovery calls.
      this._maybeLoadGettingStarted();
    }
    // A data refresh means the open task's history may have grown (complete,
    // history edit) — the truncated list payload can't tell, so refetch.
    if (this._detailOpen()) {
      this._fetchFullHistory(this._selectedEntryId!, this._selectedTaskId!);
    }
    // Battery Fleet availability (batteries present + not yet set up).
    // The slim status check, NOT the overview: the full overview runs the
    // trend machinery server-side (one recorder regression per healthy
    // battery on a cold cache) — far too expensive for hiding a button.
    this.hass.connection
      .sendMessagePromise<{ available: boolean; configured: boolean }>({
        type: "maintenance_supporter/battery_fleet/status",
      })
      .then((ov) => {
        this._batteryFleetSetupAvailable = !!ov.available && !ov.configured;
      })
      .catch(() => {
        this._batteryFleetSetupAvailable = false;
      });
    // Checked once per panel lifetime, and again after every reconnect (a
    // Home Assistant restart ends the "restart pending" state). A load that
    // got nothing did not get the version either, and no reconnect follows
    // a page opened in the seconds after a restart: the repeated load asks
    // again, or none of the version banners was ever judged (bug review
    // 2026-12-05, F10-3).
    if (!this._staleChecked) {
      this._staleChecked = !this._loadIncomplete;
      this._checkServerVersion();
    }
    if (statsResult) this._stats = statsResult as StatisticsResponse;
    if (budgetResult) { this._budget = budgetResult as BudgetStatus; syncCurrencyDecimals(this._budget); }
    if (groupsResult) this._groups = (groupsResult as { groups: Record<string, MaintenanceGroup> }).groups || {};
    if (settings) {
      const s = settings;
      this._features = s.features;
      setBetaUi(s.features.beta_editor);
      this._adminPanelUserIds = [...s.access.operatorIds];
      this._operatorWriteEnabled = s.access.operatorWriteEnabled;
      this._defaultWarningDays = s.defaultWarningDays;
      this._mirrorTodoDefault = s.mirrorTodoDefault;
      this._todoPersonLists = s.todoPersonLists;
      this._rowActionStyle = s.rowActionStyle;
      rememberRowActionStyle(s.rowActionStyle);
      this._rowActionNotice = s.rowActionNoticePending;
      this._refsInLists = s.refsInLists;
      this._objectsTableColumns = sanitizeColumns(s.objectsTableColumns);
      this._partsCostMode = s.partsCostMode;
    }

    // Fetch mini-sparkline data for overview (non-blocking)
    this._fetchMiniStatsForOverview();

    // Handle deep-link URL parameters (from QR code scan). Not after a load
    // without the objects: the link was taken as followed and dropped, with
    // nothing to open it on; the repeated load follows it (F9-5).
    if (!objResult && !this._initialLoadDone) return;
    this._initialLoadDone = true;
    const linked = !!window.location.search;
    this._handleDeepLink();
    this._restoreAfterReload(linked);
  }

  /** The view a reload left on this history entry, taken back once the
   *  objects are in; a deep link in the URL wins, and an object or task
   *  deleted meanwhile lands on the overview. */
  private _restoreAfterReload(linked: boolean): void {
    const s = this._reloadState;
    this._reloadState = null;
    if (!s?.msp_view || linked || this._deepLinkHandled) return;
    const gone =
      ((s.msp_view === "object" || s.msp_view === "task") && !this._getObject(s.msp_entry ?? "")) ||
      (s.msp_view === "task" && !this._getTask(s.msp_entry ?? "", s.msp_task ?? "")) ||
      (s.msp_view === "area" && !this._objects.some((o) => areaKeyOf(o.object) === s.msp_area));
    if (gone) {
      history.replaceState({ msp_view: "overview", msp_entry: null, msp_task: null }, "");
      return;
    }
    this._applyPanelState(s);
  }

  private _deepLinkHandled = false;
  /** The view a reload left on this history entry (see updated()). */
  private _reloadState: PanelState | null = null;
  /** Set while an in-app deep link (see _onLocationChanged) is routed:
   *  _pushPanelState replaces HA's freshly pushed entry instead of pushing. */
  private _deepLinkInPlace = false;
  /** Objects + saved views have arrived at least once — deep links that
   *  reference them are routable. */
  private _initialLoadDone = false;

  /** In-app navigation to the panel while it is already mounted (#160): HA's
   *  navigate() — a dashboard button's navigation_path, a notification tap
   *  with the app open — fires `location-changed` and, since the panel path
   *  is unchanged, neither remounts us nor hands over a new route object
   *  (verified on HA 2026.7: the route stays identical for a query-only
   *  navigation). The URL is the only signal, so re-read the deep-link
   *  params from it. Navigations away from the panel are not ours. */
  private _onLocationChanged(): void {
    if (!this._initialLoadDone || !window.location.search) return;
    // Embedded in a card (#174): the dashboard's path is ours, whatever it
    // is — but only the one we were mounted on. A navigation to ANOTHER
    // view carrying `?tab=` fires while this element is still attached and
    // must be left alone (bug audit 2026-09-12).
    if (this.embedded && this._mountPath !== null && window.location.pathname !== this._mountPath) return;
    if (!this.embedded) {
      const base = `/${typeof this.panel?.url_path === "string" ? this.panel.url_path : "maintenance-supporter"}`;
      const path = window.location.pathname;
      if (path !== base && !path.startsWith(`${base}/`)) return;
    }
    this._deepLinkHandled = false;
    // HA's navigate() already pushed the entry for this URL (state null), so
    // the show*() helpers must take that entry over instead of stacking a
    // second one — Back from a deep-linked task page needed two presses, the
    // first landing on the state-less entry _onPopState ignores (bug review
    // 2026-09-04 follow-up, same class as the overview branch).
    this._deepLinkInPlace = true;
    try {
      this._handleDeepLink();
    } finally {
      this._deepLinkInPlace = false;
    }
    // Whatever the link did — a tab switch, a dialog, an unknown value — the
    // entry has to describe the view now on screen; a later Back onto a
    // state-less entry would restore nothing and leave the task page up.
    const state = history.state as { msp_view?: View } | null;
    if (!state?.msp_view) {
      history.replaceState({ msp_view: this._view, msp_entry: this._selectedEntryId, msp_task: this._selectedTaskId, msp_area: this._selectedAreaId }, "");
    }
  }

  private _handleDeepLink(): void {
    if (this._deepLinkHandled) return;
    const params = new URLSearchParams(window.location.search);

    // v1.8.1: ms_action deep links from the dashboard strategy's fire-dom-event
    // Empty-state buttons. Cleared from the URL after one fire so refreshing
    // the page doesn't re-open it.
    //
    // v2.3.0 Phase 5/6: also handles open_vacation / open_budget / open_groups
    // / open_settings from the section strategies' status banners. Each
    // routes to the right tab + scroll target inside the Settings view.
    const msAction = params.get("ms_action");
    const cleanMsActionUrl = () => {
      const cleanUrl = window.location.pathname + window.location.hash;
      history.replaceState(history.state, "", cleanUrl);
    };
    if (msAction === "add_object") {
      this._deepLinkHandled = true;
      cleanMsActionUrl();
      void this._ui<MaintenanceObjectDialog>("maintenance-object-dialog")
        .then((d) => d?.openCreate());
      return;
    }
    // #294: ?barcode=<barcode or name> opens All parts with it in the find
    // field. Whatever scans a barcode and opens a URL (a phone shortcut, an
    // NFC tag on the shelf) lands on the part's "Bought" this way.
    //
    // The parameter was named `code`, which is also the name of the answer
    // Home Assistant's login sends back: its frontend takes every `code` off
    // the address after a login, so a link opened without a session arrived
    // without its barcode. `barcode` is read first; `code` still works where
    // no login is in the way (bug review 2026-12-05, F10-9).
    const partCode = params.get("barcode") ?? params.get("code");
    if (partCode !== null && !msAction && !params.get("entry_id")) {
      this._deepLinkHandled = true;
      cleanMsActionUrl();
      this._partsQuery = partCode.slice(0, 80);
      this._partsCodeTarget = "";
      this._partsFindPending = true;
      this._showAllParts();
      return;
    }
    if (msAction === "open_vacation"
        || msAction === "open_budget"
        || msAction === "open_groups"
        || msAction === "open_settings") {
      this._deepLinkHandled = true;
      cleanMsActionUrl();
      // The Settings tab is admin-only (the tab bar hides it, the server
      // refuses its writes) — a non-admin following a banner link lands on
      // the dashboard instead of a tab-less settings view (bug review
      // 2026-09-04).
      if (!this.hass?.user?.is_admin) return;
      // Switch to the Settings tab — that's where Vacation/Budget/Groups live.
      this._overviewTab = "settings";
      // Hint the settings-view which sub-section to scroll to (its own
      // settings-view component reads this on attribute change). The view is
      // a lazy chunk — wait for it before poking at the element.
      void this._ensureLazyUi().then(() => requestAnimationFrame(() => {
        const settingsView = this.shadowRoot?.querySelector(
          "maintenance-settings-view",
        ) as (HTMLElement & { scrollToSection?: (s: string) => void }) | null;
        const target = msAction.replace("open_", ""); // "vacation" / "budget" / "groups" / "settings"
        settingsView?.scrollToSection?.(target);
      }));
      return;
    }

    // v2.74.0 (Discussion #160, @maisun): overview deep links — land on a tab
    // with the task list pre-filtered / pre-sorted, or on a saved view, so a
    // dashboard button or a notification tap can open e.g. the Today list:
    //   ?tab=today|dashboard|calendar|settings
    //   ?view=<saved view id or name>             (implies the Dashboard tab)
    //   ?sort=due_date|object|type|task_name|area|assigned_user|group
    //   ?status=overdue|due_soon|triggered|ok     (implies the Dashboard tab)
    // Explicit sort/status win over the saved view's; unknown values are
    // ignored. Like a tap, the tab (also the implied one) and the sort are
    // remembered for the next plain visit. Consumed once and stripped like
    // every other param.
    // #174: the card's presets open a tab / saved view once, without the
    // persistence a tap or a `?tab=` link has — a dashboard subview that
    // starts on Today must not rewrite the sidebar panel's remembered tab.
    if (this.embedded && !this._presetsApplied) {
      this._presetsApplied = true;
      const pt = this.presets?.tab ?? "";
      const pv = (this.presets?.view ?? "").trim();
      if (!params.has("tab") && (OVERVIEW_TABS as readonly string[]).includes(pt) && (pt !== "settings" || this.hass?.user?.is_admin)) {
        this._overviewTab = pt as OverviewTab;
      }
      if (!params.has("view") && pv) {
        const wanted = pv.toLowerCase();
        const match = this._savedViews.find((v) => v.id === pv) ?? this._savedViews.find((v) => v.name.trim().toLowerCase() === wanted);
        if (match) {
          this._overviewTab = "dashboard";
          this._applyView(match.id);
        }
      }
    }
    const tab = params.get("tab");
    const view = params.get("view");
    const sort = params.get("sort");
    const status = params.get("status");
    if (tab !== null || view !== null || sort !== null || status !== null) {
      cleanMsActionUrl();
      if (this._view !== "overview") {
        // In-app navigation to the overview from a task/object page: HA's
        // navigate() already pushed the entry for this location, so switch
        // in place — _showOverview()'s own push put a blank entry between
        // the two pages and Back needed two presses (bug review 2026-09-04).
        this._view = "overview";
        this._selectedEntryId = null;
        this._selectedTaskId = null;
        this._moreMenuOpen = false;
        this._scrollContentToTop();
      }
      // `?tab=settings` for a non-admin is an unknown value: the tab bar
      // hides Settings for them, and _setOverviewTab would have persisted
      // the choice across reloads (bug review 2026-09-04).
      if ((OVERVIEW_TABS as readonly string[]).includes(tab ?? "") && (tab !== "settings" || this.hass?.user?.is_admin)) {
        this._setOverviewTab(tab as OverviewTab);
      }
      if (view !== null) {
        const wanted = view.trim().toLowerCase();
        const match = this._savedViews.find((v) => v.id === view)
          ?? this._savedViews.find((v) => v.name.trim().toLowerCase() === wanted);
        if (match) {
          // Tab first: _applyView flips to the dashboard without persisting.
          if (this._overviewTab !== "dashboard") this._setOverviewTab("dashboard");
          this._applyView(match.id);
        }
      }
      if ((SORT_MODES as readonly string[]).includes(sort ?? "")) {
        this._sortMode = sort as SortMode;
        this._activeViewId = "";
        lsSet(LS_KEYS.taskSort, this._sortMode);
      }
      if (STATUS_FILTERS.includes(status ?? "")) {
        if (this._overviewTab !== "dashboard") this._setOverviewTab("dashboard");
        this._filterByStatus(status as string);
      }
    }

    // #191: `?area=<area_id>` opens that area's page (a dashboard button per
    // room); an area no object sits in lands on the areas list instead.
    const areaParam = params.get("area");
    if (areaParam && !params.get("entry_id")) {
      this._deepLinkHandled = true;
      cleanMsActionUrl();
      if (this._objects.some((o) => areaKeyOf(o.object) === areaParam)) this._showArea(areaParam);
      else this._showAllAreas();
      return;
    }

    const entryId = params.get("entry_id");
    if (!entryId) return;
    this._deepLinkHandled = true;

    const taskId = params.get("task_id");
    const action = params.get("action");
    // #179: `?entry_id=…&section=tasks|documents|parts|history` opens the
    // object with that section unfolded (this visit only — the saved
    // collapsed set is not rewritten) and scrolled into view. Unknown
    // values are ignored, like every other param.
    const sectionParam = params.get("section");
    const section = (OBJECT_SECTIONS as readonly string[]).includes(sectionParam ?? "") ? sectionParam as ObjectSection : null;

    // Always clean URL params — they are consumed once
    const cleanUrl = window.location.pathname + window.location.hash;
    history.replaceState(history.state, "", cleanUrl);

    // Validate that the referenced object exists
    const obj = this._getObject(entryId);
    if (!obj) {
      this._showOverview();
      return;
    }

    // Navigate to the right view
    if (taskId) {
      const task = obj.tasks.find((t) => t.id === taskId);
      if (!task) {
        this._showObject(entryId, section);
        return;
      }
      this._showTask(entryId, taskId);
      if (action === "complete") {
        // The printed "Complete" QR IS the scan (docs: proof of presence) —
        // without via_tag_scan a require_tag_scan task refused the very
        // completion its own sticker opened (bug audit 2026-09-26).
        requestAnimationFrame(() => {
          this._openCompleteDialog(entryId, taskId, task.name, this._features.checklists ? task.checklist : undefined, this._features.adaptive && !!task.adaptive_config?.enabled, { viaTagScan: true });
        });
      } else if (action === "skip") {
        // The settings view prints "Skip" QR codes too; the scan used to
        // land on the plain task page with no skip prompt.
        requestAnimationFrame(() => {
          if (task.allow_skip !== false) void this._promptSkipTask(entryId, taskId);
        });
      } else if (action === "quick_complete") {
        // v1.3.0: silent complete using pre-configured defaults; falls back
        // to the normal dialog if the task has none.
        requestAnimationFrame(() => {
          this._handleQuickComplete(entryId, taskId, task);
        });
      }
    } else {
      this._showObject(entryId, section);
    }
  }

  /** Newest request per entity — quick range-chip clicks (7 → 30 → 90) put
   *  several fetches in flight, and a slower OLDER answer landed last and
   *  showed the wrong window under the new chip (bug audit 2026-09-26). */
  private _detailStatsSeq = new Map<string, number>();

  private async _fetchDetailStats(entityId: string, isCounter: boolean): Promise<void> {
    if (!this._statsService) return;
    const seq = (this._detailStatsSeq.get(entityId) ?? 0) + 1;
    this._detailStatsSeq.set(entityId, seq);
    const points = await this._statsService.getDetailStats(entityId, isCounter, this._chartRangeDays);
    if (this._detailStatsSeq.get(entityId) !== seq) return;
    const updated = new Map(this._detailStatsData);
    updated.set(entityId, points);
    this._detailStatsData = updated;
  }

  /** The statistics a task page draws: its rule's first sensor for the
   *  chart, and every sensor of the rule for the small trend in each sensor
   *  row of the beta UI (renderers/sparkline.ts). Not gated on the beta: a
   *  deep link opens the task before the settings say whether it is on, and
   *  an AND/OR rule has no first sensor at all. */
  private _fetchRuleStats(task: MaintenanceTask | null | undefined): void {
    const tc = task?.trigger_config;
    if (!tc) return;
    // The state timeline and the runtime bars load their sensors themselves;
    // a row of a state, code or runtime rule draws no trend (hasTrend).
    const entityId = drawsItself(tc) ? undefined : primaryTriggerEntity(tc);
    if (entityId) this._fetchDetailStats(entityId, isCounterTrigger(tc));
    for (const s of ruleSensors(tc)) {
      if (s.entityId !== entityId && hasTrend(s.cond)) void this._fetchDetailStats(s.entityId, isCounterTrigger(s.cond));
    }
  }

  /** Chart range chips (7/30/90/365 d): persist the choice and refetch the
   *  open task's stats at the new window. */
  private _setChartRange(days: number): void {
    if (days === this._chartRangeDays) return;
    this._chartRangeDays = days;
    try { lsSet(LS_KEYS.chartRange, String(days)); } catch { /* private mode */ }
    const task = this._selectedEntryId && this._selectedTaskId
      ? this._getTask(this._selectedEntryId, this._selectedTaskId)
      : null;
    // The state timeline and the runtime bars load their own range.
    const entityId = drawsItself(task?.trigger_config) ? undefined : primaryTriggerEntity(task?.trigger_config);
    if (entityId) {
      // Drop the stale-range series so the chart shows its loading state.
      const updated = new Map(this._detailStatsData);
      updated.delete(entityId);
      this._detailStatsData = updated;
      void this._fetchDetailStats(entityId, isCounterTrigger(task!.trigger_config));
    }
  }

  private _setHideOutliers(hide: boolean): void {
    if (hide === this._hideOutliers) return;
    // Outlier filtering is client-side on the already-fetched series, so just
    // flip the flag and let renderChart re-filter — no re-fetch needed.
    this._hideOutliers = hide;
    try { lsSet(LS_KEYS.chartHideOutliers, hide ? "1" : "0"); } catch { /* private mode */ }
  }

  private async _fetchMiniStatsForOverview(): Promise<void> {
    if (!this._statsService) return;

    const entities: Array<{ entityId: string; isCounter: boolean }> = [];
    for (const obj of this._objects) {
      for (const task of obj.tasks) {
        // The battery fleet's row shows "N to replace", not a sparkline.
        const entityId = task.battery_fleet_task ? undefined : primaryTriggerEntity(task.trigger_config);
        if (!entityId) continue;
        entities.push({ entityId, isCounter: isCounterTrigger(task.trigger_config) });
      }
    }

    if (entities.length === 0) return;
    const batchResult = await this._statsService.getBatchMiniStats(entities);
    this._miniStatsData = new Map([...this._miniStatsData, ...batchResult]);
  }

  /** The objects subscription, across Home Assistant restarts (#258: the
   *  library's own resubscribe fails while the integration is still loading,
   *  and the panel then kept its list until a reload). Closed through
   *  `_unsub`; one still being set up when the element is detached ends once
   *  it is (bug audit 2026-10-16, FE-7). */
  private _subscribe(): void {
    const live = subscribeAcrossReconnects(
      this.hass.connection,
      (msg: unknown) => {
        const ev = msg as SubscriptionEvent<MaintenanceObjectResponse>;
        // The server answers now: what the first load could not get.
        if (ev.objects) this._reloadIfIncomplete();
        const next = applySubscriptionEvent(this._objects, ev);
        if (next !== null) {
          this._objects = next;
          // Full snapshots are rare (subscribe start) — keep the skeleton
          // cache fresh from them; per-delta writes would churn storage.
          if ((msg as SubscriptionEvent<MaintenanceObjectResponse>).objects) {
            writeObjectsCache(next, this._stats ?? null, betaUi(), this._lookKnown ? {
              features: this._features, budget: this._budget, refsInLists: this._refsInLists,
            } satisfies PanelLook : undefined);
          }
          // The KPI row (_stats) and the budget card come from their own
          // endpoints — a pushed change (completion from the card, a timer
          // wave flipping a task overdue) left them frozen at the last
          // _loadData until the next user action.
          void this._refreshKpis();
          // The open task's full history is a separate fetch too; the
          // truncated list payload never wins the "longer list" comparison
          // in _historyCtx, so a pushed completion stayed invisible there.
          if (
            this._detailOpen()
            && (!!ev.objects || (ev.delta || []).some((d) => d.entry_id === this._selectedEntryId))
          ) {
            void this._fetchFullHistory(this._selectedEntryId!, this._selectedTaskId!);
          }
        }
      },
      // deltas: only entries whose rebuilt response actually changed —
      // no-op timer waves send nothing, a real change ships one object.
      // compact: empty keys stripped server-side, hydrated above.
      { type: "maintenance_supporter/subscribe", deltas: true, compact: true },
    );
    this._unsub = () => live.close();
  }

  /** Refetch the KPI statistics + budget status after a pushed object change.
   *  Coalesced: a burst of deltas (import, timer wave) runs at most one
   *  in-flight fetch plus one trailing catch-up instead of one per event. */
  private _kpiRefreshInFlight = false;
  private _kpiRefreshPending = false;

  private async _refreshKpis(): Promise<void> {
    if (this._kpiRefreshInFlight) {
      this._kpiRefreshPending = true;
      return;
    }
    this._kpiRefreshInFlight = true;
    try {
      do {
        this._kpiRefreshPending = false;
        const [statsResult, budgetResult] = await Promise.all([
          this.hass.connection.sendMessagePromise({ type: "maintenance_supporter/statistics" }).catch(() => null),
          this.hass.connection.sendMessagePromise({ type: "maintenance_supporter/budget_status" }).catch(() => null),
        ]);
        if (!this.isConnected) return;
        if (statsResult) this._stats = statsResult as StatisticsResponse;
        if (budgetResult) { this._budget = budgetResult as BudgetStatus; syncCurrencyDecimals(this._budget); }
      } while (this._kpiRefreshPending);
    } finally {
      this._kpiRefreshInFlight = false;
    }
  }

  // --- Data accessors ---

  private get _taskRows(): TaskRow[] {
    return this._rowsFiltered(true);
  }

  /** The task rows under the panel's filters; ``filterStatus`` false leaves the
   *  status filter out — the Today tab's sections are statuses, and a
   *  status picked on the dashboard emptied it without a word (bug audit
   *  2026-10-16, P5). */
  private _rowsFiltered(filterStatus: boolean, search = filterStatus): TaskRow[] {
    // Everything the rows below read, and how they are sorted.
    const inputs = [
      this._objects, this._groups, this._listSearch, this._showArchived, this._filterStatus, this._filterUser, this._filterLabel,
      this._filterPlace, this._filterPriority, this._sortMode, this.hass?.areas, this.hass?.user?.id, betaUi(), this._usersVersion,
    ];
    if (inputs.length !== this._rowsMemoInputs.length || inputs.some((v, i) => v !== this._rowsMemoInputs[i])) {
      this._rowsMemo = new Map();
      this._rowsMemoInputs = inputs;
      this._rowsGeneration++;
    }
    const memoKey = `${filterStatus}|${search}`;
    const known = this._rowsMemo.get(memoKey);
    if (known) return known;
    const rows: TaskRow[] = [];
    const query = search && betaUi() ? this._listSearch.trim() : "";
    for (const obj of this._objects) {
      for (const task of obj.tasks) {
        // Beta: the toolbar's search, over what a row shows.
        if (query && !matchesQuery([task.name, obj.object.name, ...(task.labels || []), obj.object.area_id ? this.hass?.areas?.[obj.object.area_id]?.name : ""].join(" "), query)) continue;
        // v2.10.0: archived tasks are hidden unless the toggle reveals them.
        if (!this._showArchived && task.archived) continue;
        if (filterStatus && this._filterStatus && task.status !== this._filterStatus) continue;

        // User filter
        if (this._filterUser) {
          const userId = this._filterUser === "current_user"
            ? this._userService?.getCurrentUserId()
            : this._filterUser;
          // Theirs, or shared with them while nobody is responsible.
          if (!taskIsFor(task, userId)) continue;
        }

        // Label filter (v2.26 — also captured by saved views)
        if (this._filterLabel && !(task.labels || []).includes(this._filterLabel)) continue;

        // Place filter (2026-10): the object's zone, "home" for none.
        if (this._filterPlace && (obj.object.place || "home") !== this._filterPlace) continue;

        // Priority filter (#134 — also captured by saved views). Tasks
        // without an explicit priority are "normal", the model default.
        if (this._filterPriority && (task.priority || "normal") !== this._filterPriority) continue;

        // Collect groups that contain this task
        const groupNames: string[] = [];
        for (const group of Object.values(this._groups)) {
          if (group.task_refs?.some((r) => r.entry_id === obj.entry_id && r.task_id === task.id)) {
            groupNames.push(group.name);
          }
        }

        rows.push({
          entry_id: obj.entry_id,
          task_id: task.id,
          object_name: obj.object.name,
          allow_skip: task.allow_skip !== false,
          notify_enabled: task.notify_enabled !== false,
          task_name: task.name,
          type: task.type,
          schedule_type: task.schedule_type,
          status: task.status,
          days_until_due: task.days_until_due ?? null,
          next_due: task.next_due ?? null,
          last_performed: task.last_performed ?? null,
          next_event_titles: task.next_event_titles ?? [],
          trigger_active: task.trigger_active,
          trigger_detail: triggerDetailText(task, this._lang),
          trigger_current_value: task.trigger_current_value ?? null,
          trigger_current_delta: task.trigger_current_delta ?? null,
          trigger_config: task.trigger_config ?? null,
          trigger_entity_info: task.trigger_entity_info ?? null,
          battery_fleet_task: task.battery_fleet_task === true,
          times_performed: task.times_performed,
          total_cost: task.total_cost,
          interval_days: task.interval_days ?? null,
          interval_unit: task.interval_unit ?? null,
          interval_anchor: task.interval_anchor ?? null,
          cycle_days: task.cycle_days ?? null,
          is_done: task.is_done ?? false,
          archived: task.archived ?? false,
          history: task.history || [],
          enabled: task.enabled,
          nfc_tag_id: task.nfc_tag_id ?? null,
          priority: task.priority ?? "normal",
          labels: task.labels ?? [],
          area_id: obj.object.area_id ?? null,
          responsible_user_id: task.responsible_user_id ?? null,
          assignee_pool: task.assignee_pool ?? null,
          group_names: groupNames,
        });
      }
    }
    const byStatus = (a: TaskRow, b: TaskRow) => statusRank(a.status) - statusRank(b.status);
    const byDays = (a: TaskRow, b: TaskRow) => (a.days_until_due ?? 99999) - (b.days_until_due ?? 99999);
    const byDue = (a: TaskRow, b: TaskRow) => byStatus(a, b) || byDays(a, b);
    const areaName = (r: TaskRow) =>
      r.area_id ? this.hass?.areas?.[r.area_id]?.name || "" : "";
    // Whom the task is meant for, as the person filter reads it (D#110):
    // the responsible person, else everyone it is shared with.
    const userNames = (r: TaskRow) =>
      taskUserIds(r).map((id) => this._userService?.getUserName(id) || "").filter(Boolean);
    const userName = (r: TaskRow) => userNames(r).sort((a, b) => a.localeCompare(b)).join(", ");
    const groupName = (r: TaskRow) => r.group_names[0] || "";
    const sorts: Record<SortMode, (a: TaskRow, b: TaskRow) => number> = {
      due_date: byDue,
      object: (a, b) => a.object_name.localeCompare(b.object_name) || byDue(a, b),
      type: (a, b) => a.type.localeCompare(b.type) || byDue(a, b),
      task_name: (a, b) => a.task_name.localeCompare(b.task_name),
      area: (a, b) => {
        const an = areaName(a), bn = areaName(b);
        // Empty areas at end
        if (!an && bn) return 1;
        if (an && !bn) return -1;
        return an.localeCompare(bn) || byDue(a, b);
      },
      assigned_user: (a, b) => {
        const an = userName(a), bn = userName(b);
        if (!an && bn) return 1;
        if (an && !bn) return -1;
        return an.localeCompare(bn) || byDue(a, b);
      },
      group: (a, b) => {
        const an = groupName(a), bn = groupName(b);
        if (!an && bn) return 1;
        if (an && !bn) return -1;
        return an.localeCompare(bn) || byDue(a, b);
      },
    };
    rows.sort(sorts[this._sortMode]);
    this._rowsMemo.set(memoKey, rows);
    return rows;
  }

  private _getObject(entryId: string): MaintenanceObjectResponse | undefined {
    return this._objects.find((o) => o.entry_id === entryId);
  }

  private _getTask(entryId: string, taskId: string): MaintenanceTask | undefined {
    const obj = this._getObject(entryId);
    return obj?.tasks.find((t) => t.id === taskId);
  }

  // --- Navigation ---

  /** #170: the "#8.3" chip in front of a list row's name, when the setting is on. */
  private _listRef(entryId: string, taskId: string) {
    if (!this._refsInLists) return nothing;
    const obj = this._getObject(entryId);
    return renderRefChip(taskRef(obj?.object, obj?.tasks.find((tk) => tk.id === taskId)));
  }

  /** The "#8" chip in front of an object's name in cards / tables, when the setting is on. */
  private _objRef(obj: HasRef | null | undefined) {
    return this._refsInLists ? renderRefChip(objectRef(obj)) : nothing;
  }

  /** Push a browser history entry so the back button navigates within the
   *  panel. An in-app deep link arrives on the entry HA's navigate() just
   *  pushed — that one is taken over instead (see _onLocationChanged). */
  private _pushPanelState(view: View, entryId?: string | null, taskId?: string | null, areaId?: string | null): void {
    const state = { msp_view: view, msp_entry: entryId || null, msp_task: taskId || null, msp_area: areaId || null };
    if (this._deepLinkInPlace) history.replaceState(state, "");
    else history.pushState(state, "");
  }

  /** Handle browser back/forward button. */
  private _onPopState(e: PopStateEvent): void {
    const s = e.state as PanelState | null;
    if (!s?.msp_view) {
      // No panel state → we're leaving the panel, let HA handle it
      return;
    }
    this._applyPanelState(s);
  }

  /** Show the view a history entry describes, without pushing another one
   *  (back / forward, and a reload). */
  private _applyPanelState(s: PanelState): void {
    if ((s.msp_view ?? "overview") !== this._view) this._restoreListScroll = true;
    this._view = s.msp_view ?? "overview";
    this._selectedEntryId = s.msp_entry || null;
    this._selectedTaskId = s.msp_task || null;
    this._selectedAreaId = s.msp_area || null;
    this._moreMenuOpen = false;
    this._objectSectionOverride = null;
    if (s.msp_view === "all_parts") void this._loadAllParts();
    if ((s.msp_view === "task" || s.msp_view === "object") && s.msp_entry && s.msp_task) {
      this._historyFilter = null;
      // The list payload carries the last 20 entries only: back / forward
      // into a task page showed those until it was opened afresh (bug
      // audit 2026-10-16, P6).
      this._fetchFullHistory(s.msp_entry, s.msp_task);
      this._fetchRuleStats(this._getTask(s.msp_entry, s.msp_task));
    }
  }

  /** `back`: the page's back arrow, which returns to the list where it was
   *  left, as the browser's Back does. */
  private _showOverview(back = false): void {
    this._pushPanelState("overview");
    if (back && this._view !== "overview") this._restoreListScroll = true;
    this._view = "overview";
    this._selectedEntryId = null;
    this._selectedTaskId = null;
    this._moreMenuOpen = false;
    if (!back) this._scrollContentToTop();
  }

  private _showAllObjects(): void {
    this._pushPanelState("all_objects");
    this._view = "all_objects";
    this._objBulkMode = false;
    this._objBulkSelected = new Set();
    this._selectedEntryId = null;
    this._selectedTaskId = null;
    this._scrollContentToTop();
  }

  // #130: instance-wide parts inventory, sibling view of All objects.
  private _showAllParts(): void {
    this._pushPanelState("all_parts");
    this._view = "all_parts";
    this._selectedEntryId = null;
    this._selectedTaskId = null;
    this._partsForm = null;
    this._scrollContentToTop();
    void this._loadAllParts();
    // A handheld scanner types into whatever has the focus: with a mouse
    // that is the find field at once. Not on touch, where the focus would
    // bring the keyboard up over the list.
    if (!this.narrow && window.matchMedia?.("(pointer: fine)").matches) {
      void this.updateComplete.then(() =>
        this.shadowRoot?.querySelector<HTMLInputElement>(".parts-find-input")?.focus({ preventScroll: true }),
      );
    }
  }

  private async _loadAllParts(): Promise<void> {
    try {
      const result = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/parts/overview",
      }) as { parts: PartsOverviewRow[] };
      this._allParts = result.parts || [];
    } catch {
      this._allParts = [];
    }
    if (this._partsFindPending) {
      this._partsFindPending = false;
      await this.updateComplete;
      void this._onPartsFind();
    }
  }

  // #191: the areas page (sibling of All objects / All parts) and one area.
  private _showAllAreas(): void {
    this._pushPanelState("all_areas");
    this._view = "all_areas";
    this._selectedEntryId = null;
    this._selectedTaskId = null;
    this._scrollContentToTop();
  }

  private _showArea(areaId: string): void {
    this._pushPanelState("area", null, null, areaId);
    this._view = "area";
    this._selectedAreaId = areaId;
    this._selectedEntryId = null;
    this._selectedTaskId = null;
    this._scrollContentToTop();
  }

  /** The two area components are a code-split chunk, fetched the first time
   *  either view renders (every route in — chip, Back, `?area=` — renders).
   *  Until then the element is an unknown tag; Lit keeps the properties it
   *  was given and the upgrade picks them up. */
  private _areaUi: Promise<unknown> | null = null;
  private _ensureAreaUi(): void {
    // A failed chunk fetch (connection blip) is retried on the next render.
    this._areaUi ??= Promise.all([import("./components/areas-view"), import("./components/area-view")])
      .catch(() => { this._areaUi = null; });
  }

  /** v2.1.0 (Discussion #49 — @byoung79): tap a KPI value to auto-filter
   *  the task list. Empty string clears the filter (used by "Tasks" KPI). */
  private _filterByStatus(status: string): void {
    this._filterStatus = status;
    this._activeViewId = "";
    // Make sure we're on the dashboard tab so the task list is actually
    // visible — pointless to filter on the calendar/settings tabs.
    if (this._overviewTab !== "dashboard") {
      this._overviewTab = "dashboard";
    }
    this._scrollContentToTop();
  }

  // ── v2.24: saved filter views ──────────────────────────────────────────────

  /** Distinct labels across all loaded tasks (for the label-filter dropdown). */
  private get _allLabels(): string[] {
    const seen = new Set<string>();
    for (const obj of this._objects) {
      for (const task of obj.tasks) {
        for (const lb of task.labels || []) seen.add(lb);
      }
    }
    return [...seen].sort((a, b) => a.localeCompare(b));
  }

  /** 2026-10 places: the zones objects are maintained at, for the filter. */
  private get _allPlaces(): { id: string; name: string }[] {
    const seen = new Map<string, string>();
    for (const obj of this._objects) {
      const o = obj.object;
      if (o.place && !seen.has(o.place)) seen.set(o.place, o.place_name || o.place);
    }
    return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }

  /** The panel's current task-list filter state, in the shape a view stores. */
  private get _currentFilters(): SavedViewFilters {
    return {
      status: this._filterStatus,
      user_id: this._filterUser,
      label: this._filterLabel,
      priority: this._filterPriority,
      place: this._filterPlace,
      archived: this._showArchived,
      sort_mode: this._sortMode,
      group_by: this._groupByMode,
    };
  }

  /** Apply a saved view's filters to the live controls (or clear on ""). */
  private _applyView(viewId: string): void {
    this._activeViewId = viewId;
    if (!viewId) return;
    const view = this._savedViews.find((v) => v.id === viewId);
    if (!view) return;
    const f = view.filters;
    this._filterStatus = f.status || "";
    this._filterUser = f.user_id || null;
    this._filterLabel = f.label || null;
    this._filterPriority = f.priority || "";
    this._filterPlace = f.place || "";
    this._showArchived = !!f.archived;
    // Validate against the current enums before assigning — a view saved by an
    // older/renamed build could carry a mode no longer valid, which would then
    // be persisted to localStorage and silently break sorting/grouping.
    if ((SORT_MODES as readonly string[]).includes(f.sort_mode)) {
      this._sortMode = f.sort_mode as SortMode;
    }
    if ((GROUP_BY_MODES as readonly string[]).includes(f.group_by)) {
      this._groupByMode = f.group_by as GroupByMode;
    }
    // Persist sort/group like the manual controls do, so they stick after reload.
    try {
      lsSet(LS_KEYS.taskSort, this._sortMode);
      lsSet(LS_KEYS.groupBy, this._groupByMode);
    } catch {
      // ignore private-mode storage errors
    }
    if (this._overviewTab !== "dashboard") this._overviewTab = "dashboard";
  }

  private _openSavedViewsDialog(): void {
    this.shadowRoot!
      .querySelector<MaintenanceSavedViewsDialog>("maintenance-saved-views-dialog")
      ?.open(this._currentFilters, this._savedViews);
  }

  private _onSavedViewsChanged(e: CustomEvent<{ views: SavedView[] }>): void {
    this._savedViews = e.detail.views || [];
    // If the applied view was deleted, drop the stale selection.
    if (this._activeViewId && !this._savedViews.some((v) => v.id === this._activeViewId)) {
      this._activeViewId = "";
    }
  }

  /** Reset scroll on the panel's .content container. Used by every
   *  navigation action so the user always lands at the top of the new
   *  view, never at a stale scroll position from the previous view.
   *
   *  History: an earlier version targeted .tab-bar via scrollIntoView,
   *  which worked for the 4 filter KPIs (stay in overview, .tab-bar
   *  exists) but silently no-op'd for the Objects KPI (switches to the
   *  all_objects view where .tab-bar isn't rendered). Targeting .content
   *  directly works regardless of which view is now showing. Plus same
   *  helper is now called from every navigation entry-point so e.g.
   *  clicking on a deep object in a long list lands you at the top of
   *  the object-detail view, not partway through it. */
  private _scrollContentToTop(): void {
    requestAnimationFrame(() => {
      const content = this.shadowRoot?.querySelector(".content");
      // At once: a smooth glide showed the new page at the old list's
      // offset first, and over the virtual list every frame of it drew
      // rows (perf 2026-11-02).
      if (content) content.scrollTop = 0;
    });
  }

  /** #179: `section` opens one collapsed section for this visit (a search
   *  hit, a `?section=` link) and scrolls to it; the saved set is untouched. */
  /** Replacement lineage (object ⋮ → Replace): the retired unit and its
   *  successor point at each other — stored since the feature shipped, but
   *  neither page linked the other (audit 2026-09-28). An object that is no
   *  longer loaded (deleted) shows nothing. */
  private _renderLineageLink(entryId: string | null | undefined, label: string) {
    const other = entryId ? this._objects.find((x) => x.entry_id === entryId) : undefined;
    if (!other) return nothing;
    return html`<p class="meta">${label}:
      <a href="#" class="object-lineage-link" @click=${(e: Event) => { e.preventDefault(); this._showObject(other.entry_id); }}
        >${other.object.name}</a></p>`;
  }

  /** #225: a new object inside this one — the object dialog with its
   *  parent set. */
  private _addSubObject(parentEntryId: string): void {
    void this._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openCreate(parentEntryId));
  }

  /** #225: the objects that can move inside `parentEntryId`: not itself,
   *  not one it sits inside (the server refuses the cycle), not one already
   *  directly inside it. Archived and battery-fleet objects stay out, as
   *  they have no Add sub-object of their own. Named by their path, like
   *  the object dialog's parent choices. */
  private _moveHereChoices(parentEntryId: string): Array<{ value: string; label: string }> {
    const objs = this._objects;
    const above = new Set(ancestorsOf(objs, parentEntryId).map((o) => o.entry_id));
    return objs
      .filter((o) => o.entry_id !== parentEntryId && !above.has(o.entry_id) && o.object.parent_entry_id !== parentEntryId && nests(o))
      .map((o) => ({ value: o.entry_id, label: objectPath(objs, o) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  /** #225: Add sub-object › Move an existing object here. The object
   *  leaves the one it sat in, if any; what is inside it comes along. */
  private async _moveObjectHere(parentEntryId: string): Promise<void> {
    const choices = this._moveHereChoices(parentEntryId);
    if (!choices.length) return;
    const L = this._lang;
    const name = this._objects.find((o) => o.entry_id === parentEntryId)?.object.name ?? "";
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const result = await dlg?.prompt({
      title: t("sub_object_move_here", L),
      message: t("sub_object_move_message", L).replace("{name}", name),
      confirmText: t("sub_object_move_confirm", L),
      inputLabel: t("object", L),
      inputValue: choices[0].value,
      options: choices,
    });
    if (!result?.confirmed || !result.value) return;
    await this._runAction(
      { type: "maintenance_supporter/object/update", entry_id: result.value, parent_entry_id: parentEntryId },
      { successToast: t("sub_object_moved", L).replace("{name}", name) },
    );
  }

  private _toggleSubObjMenu(anchor: "head" | "more"): void {
    if (this._subObjMenu && this._subObjMenu !== anchor) this._subObjMenu = null;
    this._togglePopup("sub-object", () => this._subObjMenu !== null, (v) => { this._subObjMenu = v ? anchor : null; });
  }

  private _closeSubObjMenu(): void {
    this._subObjMenu = null;
  }

  /** #225: Add sub-object: a new object, one from a template, or one that
   *  exists already, moved inside. */
  private _renderSubObjMenu(parentEntryId: string, L: string) {
    return renderPopupMenu(this._subObjEntries(parentEntryId, L), () => this._closeSubObjMenu(),
      `sub-object-menu${this._subObjMenu === "head" ? " sub-object-menu-head" : ""}`);
  }

  /** #225's three ways to add a sub-object. `prefix` names them where they
   *  stand among other items (HA's object menu: no menu inside a menu). */
  private _subObjEntries(parentEntryId: string, L: string, prefix = ""): MenuEntry[] {
    const named = (label: string) => (prefix ? `${prefix}: ${label}` : label);
    return [
      { label: named(t("new_object", L).replace(/^\+\s*/, "")), icon: "mdi:package-variant-closed-plus", cls: "sub-object-new", action: () => this._addSubObject(parentEntryId) },
      { label: named(t("templates_from", L)), icon: "mdi:view-grid-plus-outline", cls: "sub-object-template", action: () => void this._openTemplateGallery(parentEntryId) },
      this._moveHereChoices(parentEntryId).length > 0 && {
        label: named(t("sub_object_move_here", L)), icon: "mdi:folder-move-outline", cls: "sub-object-move", action: () => void this._moveObjectHere(parentEntryId),
      },
    ];
  }

  /** The object's ⋮ menu. `flatSub`: HA's dropdown lists the sub-object
   *  choices in place of the item that opens our second popup. */
  private _objMenuEntries(obj: MaintenanceObjectResponse, canNest: boolean, isOperator: boolean, L: string, flatSub: boolean): MenuEntry[] {
    const o = obj.object;
    const writer = !isOperator;
    return [
      { label: t("qr_code", L), action: () => this._openQrForObject(obj.entry_id, o.name) },
      { label: t("report_button", L), action: () => this._printObjectReport(obj.entry_id) },
      writer && !o.battery_fleet && { label: t("duplicate", L), action: () => this._duplicateObject(obj.entry_id) },
      ...(writer && canNest
        ? flatSub
          ? this._subObjEntries(obj.entry_id, L, t("add_sub_object", L))
          : [{ label: t("add_sub_object", L), cls: "add-sub-object-item", action: () => this._toggleSubObjMenu("more") }]
        : []),
      writer && !o.archived && { label: o.paused ? t("resume_object", L) : t("pause_object", L), action: () => this._togglePauseObject(obj.entry_id, !!o.paused) },
      writer && !o.archived && !o.battery_fleet && { label: t("replace_object", L), action: () => this._replaceObject(obj.entry_id, o) },
      writer && { label: o.archived ? t("unarchive_object", L) : t("archive_object", L), action: () => this._toggleArchiveObject(obj.entry_id, !!o.archived) },
      writer && "divider",
      writer && { label: t("delete", L), danger: true, action: () => this._deleteObject(obj.entry_id) },
    ];
  }

  private _showObject(entryId: string, section: ObjectSection | null = null): void {
    this._pushPanelState("object", entryId);
    this._view = "object";
    this._selectedEntryId = entryId;
    this._selectedTaskId = null;
    this._objectSectionOverride = section;
    if (section) this._scrollToObjectSection(section);
    else this._scrollContentToTop();
  }

  private _scrollToObjectSection(section: ObjectSection): void {
    void this.updateComplete.then(() => requestAnimationFrame(() => {
      const target = this.shadowRoot?.querySelector(`.obj-section[data-section="${section}"]`);
      if (target) target.scrollIntoView({ block: "start", behavior: "smooth" });
      else this._scrollContentToTop();
    }));
  }

  /** #179: fold / unfold an object-page section; the choice is saved for
   *  every object. A manual toggle ends the visit-only override. */
  private _toggleObjectSection(section: ObjectSection): void {
    const next = new Set(this._objectSectionsCollapsed);
    const open = this._objectSectionOverride === section || !next.has(section);
    if (open) next.add(section); else next.delete(section);
    if (this._objectSectionOverride === section) this._objectSectionOverride = null;
    this._objectSectionsCollapsed = next;
    lsSet(LS_KEYS.objectSections, JSON.stringify([...next]));
  }

  /** Master-detail split is active: wide panel, dashboard tab, no bulk. */
  private _splitActive(): boolean {
    return this.split && !this.narrow && !this.tight && this._view === "overview" && this._overviewTab === "dashboard" && !this._bulkMode;
  }

  /** A task detail is on screen — the full page OR the docked split pane.
   *  The refetch gates keyed on `_view === "task"` alone left the docked
   *  detail's history frozen after a pushed completion or a data refresh
   *  (bug review 2026-09-04). */
  private _detailOpen(): boolean {
    return (this._view === "task" || this._splitActive() || this._objectSplitActive()) && !!this._selectedEntryId && !!this._selectedTaskId;
  }

  /** The object page as master-detail (beta, wide panel): a task docks on
   *  the right like on the dashboard and the object page stays. At 2560 and
   *  4K the page ran one column across the whole width and every task opened
   *  as a page of its own. */
  private _objectSplitActive(): boolean {
    return betaUi() && this.split && !this.narrow && !this.tight && this._view === "object" && !this._objBulkMode;
  }

  /** The docked detail's breadcrumb opens the full task page (a no-op on
   *  the page itself). Assigning `_view` alone pushed no history entry —
   *  Back then left the panel instead of returning to the list — and kept
   *  the list's scroll offset (bug review 2026-09-04). The detail's tab,
   *  history filter and full history carry over: they are already loaded. */
  private _showFullTaskPage(entryId: string, taskId: string): void {
    if (this._view === "task") return;
    this._pushPanelState("task", entryId, taskId);
    this._view = "task";
    this._selectedEntryId = entryId;
    this._selectedTaskId = taskId;
    this._scrollContentToTop();
  }

  private _showTask(entryId: string, taskId: string): void {
    // Master-detail split (2026-09-01): same data prep, but no view switch
    // and no history entry — the detail docks on the right like a mail
    // client's preview pane. The detail's breadcrumb (showTaskView) still
    // opens the full page.
    // The object page docks its own tasks the same way; the entry keeps the
    // docked task, so a reload brings it back.
    const objectDock = this._objectSplitActive() && entryId === this._selectedEntryId;
    if (objectDock) history.replaceState({ ...(history.state as PanelState | null), msp_task: taskId }, "");
    if (this._splitActive() || objectDock) {
      this._selectedEntryId = entryId;
      this._selectedTaskId = taskId;
      this._activeTab = "overview";
      this._historyFilter = null;
      this._historySearch = "";
      this._resetStickyPane();
      this._fetchFullHistory(entryId, taskId);
      this._fetchRuleStats(this._getTask(entryId, taskId));
      return;
    }
    this._pushPanelState("task", entryId, taskId);
    this._view = "task";
    this._selectedEntryId = entryId;
    this._selectedTaskId = taskId;
    this._activeTab = "overview";
    this._historyFilter = null;
    // The notes filter belongs to ONE task: the global search pre-fills it
    // for the history hit it opened (after this call), and it must not leak
    // into every task opened afterwards (bug audit 2026-09-12).
    this._historySearch = "";
    this._scrollContentToTop();
    // Payload diet: list responses carry only the most recent history
    // window — the detail's full timeline/charts load here, on demand.
    this._fetchFullHistory(entryId, taskId);

    // Lazy-load statistics for the task's trigger entity
    this._fetchRuleStats(this._getTask(entryId, taskId));
  }

  // --- Toast ---

  private _showToast(msg: string, kind: "error" | "info" = "error"): void {
    if (betaUi()) {
      haToast(this, msg);
      return;
    }
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastKind = kind;
    this._toastUndo = null;
    this._toastActionLabel = "";
    this._toastMessage = msg;
    this._toastTimer = setTimeout(() => { this._toastMessage = ""; this._toastTimer = null; }, TOAST_MS);
  }

  /** A toast with an action button (label defaults to Undo). Used for
   *  reversible actions (archive) and follow-up shortcuts (configure the
   *  freshly adopted task). Longer-lived so the user has time to react; the
   *  callback dismisses it. */
  private _showActionToast(msg: string, label: string, action: () => void): void {
    this._showUndoToast(msg, action, label);
  }

  /** `label`: the button's text when it is not Undo. */
  private _showUndoToast(msg: string, undo: () => void, label = ""): void {
    if (betaUi()) {
      haToast(this, msg, { text: label || t("undo", this._lang), action: undo });
      return;
    }
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastKind = "info";
    this._toastActionLabel = label;
    this._toastMessage = msg;
    this._toastUndo = undo;
    this._toastTimer = setTimeout(() => {
      this._toastMessage = ""; this._toastUndo = null; this._toastTimer = null;
    }, ACTION_TOAST_MS);
  }

  private _runToastUndo(): void {
    const undo = this._toastUndo;
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastMessage = ""; this._toastUndo = null; this._toastTimer = null;
    undo?.();
  }

  // --- Global search ("/" or the header's magnifier; #171) ---

  private _paletteKeydown = (e: KeyboardEvent): void => {
    // "/" opens the search (GitHub/Discourse convention; Shift+7 on a German
    // layout still yields key === "/"). Deliberately NOT Ctrl/Cmd+K: that is
    // HA's own global-search hotkey, and this window-level preventDefault
    // would shadow it whenever the panel is open.
    if (
      e.key === "/"
      && !e.ctrlKey && !e.metaKey && !e.altKey
      && !this._paletteOpen
    ) {
      const target = e.composedPath()[0];
      const typing = target instanceof HTMLElement
        && (target.tagName === "INPUT" || target.tagName === "TEXTAREA"
          || target.tagName === "SELECT" || target.isContentEditable);
      if (typing) return;
      e.preventDefault();
      this._openPalette();
      return;
    }
    if (!this._paletteOpen) return;
    const results = this._paletteResults;
    if (e.key === "Escape") { e.preventDefault(); this._closePalette(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); this._paletteActive = Math.min(this._paletteActive + 1, results.length - 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); this._paletteActive = Math.max(this._paletteActive - 1, 0); }
    else if (e.key === "Enter") { e.preventDefault(); const r = results[this._paletteActive]; if (r) this._selectPaletteResult(r); }
  };

  private _openPalette(): void {
    this._paletteQuery = "";
    this._paletteActive = 0;
    this._paletteOpen = true;
    this._searchRemote = null;
    this.updateComplete.then(() => {
      this.shadowRoot?.querySelector<HTMLInputElement>(".palette-input")?.focus();
    });
  }

  private _closePalette(): void {
    this._paletteOpen = false;
    this._paletteQuery = "";
    this._searchRemote = null;
    if (this._searchTimer) { clearTimeout(this._searchTimer); this._searchTimer = null; }
  }

  private _onPaletteInput(value: string): void {
    this._paletteQuery = value;
    this._paletteActive = 0;
    // Documents and history notes live on the server — ask once the user
    // pauses, and drop answers that arrive for an older query.
    if (this._searchTimer) clearTimeout(this._searchTimer);
    const q = value.trim();
    if (!searchable(q)) { this._searchRemote = null; return; }
    this._searchTimer = setTimeout(() => {
      this._searchTimer = null;
      const seq = ++this._searchSeq;
      this.hass.connection.sendMessagePromise<{ documents: RemoteDocHit[]; history: RemoteHistoryHit[] }>({
        type: "maintenance_supporter/search", query: q, limit: SEARCH_GROUP_CAP.documents,
      }).then((res) => {
        if (seq !== this._searchSeq || !this._paletteOpen) return;
        this._searchRemote = { query: q, documents: res.documents || [], history: res.history || [] };
      }).catch(() => {
        // The local groups still answer; the server groups just stay empty.
        // Record the (empty) answer for this query — `waiting` is derived
        // from `_searchRemote.query === q`, so a swallowed error left the
        // "Searching…" footer / placeholder up forever (bug audit
        // 2026-09-12).
        if (seq !== this._searchSeq || !this._paletteOpen) return;
        this._searchRemote = { query: q, documents: [], history: [] };
      });
    }, SEARCH_DEBOUNCE_MS);
  }

  /** Objects, tasks and parts from the data the panel already holds, plus the
   *  server's document and history-note hits — grouped, each group ranked
   *  and capped. The flat array is what the keyboard walks. */
  private get _paletteResults(): SearchHit[] {
    const L = this._lang;
    const q = this._paletteQuery.trim();
    // A one-digit reference ("8") is a complete query; text needs two chars.
    if (!searchable(q) && !parseRef(q)) return [];
    const tokens = queryTokens(q);
    if (!tokens.length) return [];
    const objects: SearchHit[] = [];
    const tasks: SearchHit[] = [];
    const parts: SearchHit[] = [];
    // #170: a typed reference ("8", "8.3", "8.3-2") names things exactly —
    // the object (with its tasks), one task, or (via the server) one
    // completion. Only when nothing carries that number does the text
    // matching below get its turn.
    const ref = parseRef(q);
    if (ref) {
      for (const obj of this._objects) {
        const o = obj.object;
        if (o.ref_no !== ref.object) continue;
        const oref = objectRef(o)!;
        // A number on paper outlives the archive: an archived object or task
        // still answers to its reference (with an "Archived" note), while the
        // text search below keeps hiding archived things.
        const archivedNote = (flag: boolean | undefined, base: string) => (flag ? [base, t("archived", L)].filter(Boolean).join(" · ") : base);
        if (ref.task == null) {
          objects.push({ kind: "object", entryId: obj.entry_id, label: o.name || "", sub: archivedNote(o.archived, t("object", L)), score: 1000, icon: "mdi:package-variant-closed", ref: oref });
        }
        for (const task of obj.tasks) {
          if (ref.task != null && task.ref_no !== ref.task) continue;
          tasks.push({ kind: "task", entryId: obj.entry_id, taskId: task.id, label: task.name || "", sub: archivedNote(task.archived || o.archived, o.name || ""), score: ref.task == null ? 900 : 1000, icon: "mdi:clipboard-check-outline", ref: taskRef(o, task) });
        }
      }
      if (objects.length || tasks.length) {
        const remoteRef = this._searchRemote && this._searchRemote.query === q ? this._searchRemote : null;
        const hits: SearchHit[] = [...objects, ...tasks.slice(0, SEARCH_GROUP_CAP.tasks)];
        for (const h of remoteRef?.history.slice(0, 1) ?? []) {
          hits.push({ kind: "history", entryId: h.entry_id, taskId: h.task_id, label: h.task_name || "", sub: [h.object_name, h.timestamp ? formatDate(h.timestamp, L) : ""].filter(Boolean).join(" · "), snippet: h.snippet || "", score: h.score, icon: "mdi:note-text-outline", ref: h.ref ?? null });
        }
        return hits;
      }
    }
    for (const obj of this._objects) {
      const o = obj.object;
      if (o.archived) continue;
      const oname = o.name || "";
      const oscore = scoreFields(tokens, [
        { text: oname, weight: 3 }, { text: o.manufacturer, weight: 2 }, { text: o.model, weight: 2 },
        { text: o.serial_number, weight: 2 }, { text: o.notes, weight: 1 },
      ]);
      if (oscore > 0) {
        const detail = [o.manufacturer, o.model].filter(Boolean).join(" ");
        objects.push({ kind: "object", entryId: obj.entry_id, label: oname, sub: detail || t("object", L), score: oscore, icon: "mdi:package-variant-closed", ref: objectRef(o) });
      }
      for (const task of obj.tasks) {
        if (task.archived) continue;
        const labels = (task.labels || []).join(" ");
        const tscore = scoreFields(tokens, [
          { text: task.name, weight: 3 }, { text: oname, weight: 2 }, { text: labels, weight: 2 }, { text: task.notes, weight: 1 },
        ]);
        if (tscore > 0) {
          const labelSub = (task.labels || []).length ? `  #${(task.labels || []).join(" #")}` : "";
          tasks.push({ kind: "task", entryId: obj.entry_id, taskId: task.id, label: task.name || "", sub: oname + labelSub, score: tscore, icon: "mdi:clipboard-check-outline", ref: taskRef(o, task) });
        }
      }
      for (const part of obj.parts || []) {
        const pscore = scoreFields(tokens, [
          { text: part.name, weight: 3 }, { text: part.mpn, weight: 2 }, { text: part.vendor, weight: 1 },
          { text: part.storage_location, weight: 1 }, { text: part.notes, weight: 1 },
          // #294: a barcode typed into the search finds its part
          { text: [part.gtin, ...(part.alt_gtins ?? [])].filter(Boolean).join(" "), weight: 2 },
        ]);
        if (pscore > 0) {
          parts.push({ kind: "part", entryId: obj.entry_id, label: part.name || "", sub: [oname, part.mpn].filter(Boolean).join(" · "), score: pscore, icon: "mdi:cog-outline" });
        }
      }
    }
    const byScore = (a: SearchHit, b: SearchHit) => b.score - a.score || a.label.localeCompare(b.label);
    const out: SearchHit[] = [
      ...objects.sort(byScore).slice(0, SEARCH_GROUP_CAP.objects),
      ...tasks.sort(byScore).slice(0, SEARCH_GROUP_CAP.tasks),
      ...parts.sort(byScore).slice(0, SEARCH_GROUP_CAP.parts),
    ];
    const remote = this._searchRemote && this._searchRemote.query === q ? this._searchRemote : null;
    if (remote) {
      // Metadata hits ("Documents") before content hits ("In documents") —
      // the server ranks across both, the groups keep each ranked run.
      const docs = remote.documents.slice(0, SEARCH_GROUP_CAP.documents);
      for (const d of [...docs.filter((x) => x.match !== "content"), ...docs.filter((x) => x.match === "content")]) {
        out.push({
          kind: d.match === "content" ? "content" : "document",
          entryId: d.entry_id, docId: d.id, docKind: d.kind, url: d.url, page: d.page ?? null,
          label: docDisplayName(d), sub: d.object_name || "", snippet: d.snippet || "",
          score: d.score, icon: d.kind === "weblink" ? "mdi:link-variant" : "mdi:file-document-outline",
        });
      }
      for (const h of remote.history.slice(0, SEARCH_GROUP_CAP.history)) {
        out.push({
          kind: "history", entryId: h.entry_id, taskId: h.task_id, label: h.task_name || "", ref: h.ref ?? null,
          sub: [h.object_name, h.timestamp ? formatDate(h.timestamp, L) : ""].filter(Boolean).join(" · "),
          snippet: h.snippet || "", score: h.score, icon: h.type === "skipped" ? "mdi:skip-next-circle-outline" : "mdi:note-text-outline",
        });
      }
    }
    return out;
  }

  private _selectPaletteResult(r: SearchHit): void {
    const query = this._paletteQuery.trim();
    this._closePalette();
    switch (r.kind) {
      case "task":
        if (r.taskId) this._showTask(r.entryId, r.taskId);
        return;
      case "history":
        if (!r.taskId) return;
        this._showTask(r.entryId, r.taskId);
        // Land on the history tab with the notes filter pre-filled, so the
        // matching entry is on screen instead of somewhere down the timeline.
        this._activeTab = "history";
        this._historySearch = query;
        return;
      case "document":
      case "content":
        if (r.docKind === "weblink") {
          if (isSafeLink(r.url)) window.open(r.url!, "_blank", "noopener");
        } else if (r.docId) {
          // A content hit opens the PDF on the matching page (browser viewers
          // honour #page=N; the Companion app's external viewer may not).
          void openSignedDocument(this.hass, r.docId, r.page ? `#page=${r.page}` : "").catch(() => { /* helper closed its tab */ });
        }
        // #179: the file opens in its own tab; the panel lands on the object's
        // documents — unfolded for this visit even when the user keeps that
        // section collapsed — so the hit has its context when the tab returns.
        this._showObject(r.entryId, "documents");
        return;
      case "part":
        this._showObject(r.entryId, "parts");
        return;
      default:
        this._showObject(r.entryId);
    }
  }

  private _renderPalette() {
    if (!this._paletteOpen) return nothing;
    const L = this._lang;
    const results = this._paletteResults;
    const q = this._paletteQuery.trim();
    const groupTitle: Record<SearchHit["kind"], string> = {
      object: t("objects", L), task: t("tasks", L), part: t("search_group_parts", L),
      document: t("documents", L), content: t("search_group_content", L), history: t("search_group_history", L),
    };
    const waiting = searchable(q) && (!this._searchRemote || this._searchRemote.query !== q);
    let lastKind: SearchHit["kind"] | null = null;
    return html`
      <div class="palette-backdrop top-layer" popover="manual" ${topLayer} @click=${() => this._closePalette()}>
        <div class="palette" role="dialog" aria-label=${t("search_open", L)} @click=${(e: Event) => e.stopPropagation()}>
          <input
            class="palette-input"
            type="text"
            placeholder="${t("palette_placeholder", L)}"
            .value=${this._paletteQuery}
            @input=${(e: Event) => this._onPaletteInput((e.target as HTMLInputElement).value)}
          />
          <div class="palette-results">
            ${!searchable(q) && !parseRef(q)
              ? html`<div class="palette-empty">${t("search_empty_hint", L)}</div>`
              : results.length === 0
                ? html`<div class="palette-empty">${waiting ? t("search_searching", L) : t("palette_no_results", L)}</div>`
                : results.map((r, i) => {
                    const header = r.kind !== lastKind ? html`<div class="palette-group">${groupTitle[r.kind]}</div>` : nothing;
                    lastKind = r.kind;
                    return html`
                      ${header}
                      <div class="palette-item ${i === this._paletteActive ? "active" : ""} ${r.snippet ? "has-snippet" : ""}"
                        @mouseenter=${() => { this._paletteActive = i; }}
                        @click=${() => this._selectPaletteResult(r)}>
                        <ha-icon icon="${r.icon}"></ha-icon>
                        <div class="palette-main">
                          <div class="palette-line">
                            <span class="palette-label">${r.label}</span>
                            ${r.ref ? html`<span class="ref-chip">#${r.ref}</span>` : nothing}
                            ${r.page ? html`<span class="palette-page">${t("search_page", L).replace("{page}", String(r.page))}</span>` : nothing}
                            <span class="palette-sub">${r.sub}</span>
                          </div>
                          ${r.snippet ? html`<div class="palette-snippet">${r.snippet}</div>` : nothing}
                        </div>
                      </div>
                    `;
                  })}
            ${results.length > 0 && waiting ? html`<div class="palette-group palette-waiting">${t("search_searching", L)}</div>` : nothing}
          </div>
          <div class="palette-hint">${t("palette_hint", L)}</div>
        </div>
      </div>
    `;
  }

  // --- Adopt problem sensors ---

  private _openAdoptProblemSensors(): void {
    void this._ui<MaintenanceAdoptProblemSensorsDialog>("maintenance-adopt-problem-sensors-dialog")
      .then((d) => d?.open());
  }

  private async _onProblemSensorsAdopted(e: CustomEvent): Promise<void> {
    const tasks = e.detail?.tasks_created ?? 0;
    const created = (e.detail?.created ?? []) as Array<{ entry_id: string; task_id: string; name: string }>;
    await this._loadData();
    const msg = countText("adopt_problem_done", "adopt_problem_done_one", tasks, this._lang, "tasks");
    if (created.length > 0) {
      // Adopted tasks are fully configurable from day one (responsible user,
      // priority, documents) — surface that with a path through each of them
      // in turn (#235: only the first one opened).
      this._showActionToast(msg, t("adopt_problem_configure", this._lang), () => {
        const items = created.flatMap((ref) => {
          const tk = this._objects.find((o) => o.entry_id === ref.entry_id)?.tasks.find((task) => task.id === ref.task_id);
          return tk ? [{ entryId: ref.entry_id, task: tk }] : [];
        });
        if (items.length > 0) {
          void this._ui<MaintenanceTaskDialog>("maintenance-task-dialog")
            .then((d) => d?.openEditSeries(items));
        }
      });
    } else {
      this._showToast(msg, "info");
    }
  }

  // --- Suggested setups (integration signatures, v2.28) ---

  private async _setupBatteryFleet(): Promise<void> {
    const res = await runWs<{ entry_id: string; task_id?: string }>(
      this,
      { type: "maintenance_supporter/battery_fleet/setup", language: langOf(this.hass) },
      {
        reload: async () => {
          this._batteryFleetSetupAvailable = false;
          await this._loadData();
        },
        onError: (m) => this._showToast(m),
      },
    );
    if (res === undefined) return;
    // Jump to the fleet task so the user lands on its battery detail section.
    const obj = this._objects.find((o) => o.entry_id === res?.entry_id);
    const tk = obj?.tasks.find((t2) => t2.id === res?.task_id) || obj?.tasks[0];
    if (obj && tk) {
      this._showTask(obj.entry_id, tk.id);
    }
    this._showToast(t("battery_fleet_setup_done", this._lang), "info");
  }

  private _openSuggestedSetups(): void {
    void this._ui<MaintenanceSuggestedSetupsDialog>("maintenance-suggested-setups-dialog")
      .then((d) => d?.open());
  }

  private _onResetsWired(e: CustomEvent): void {
    const count = e.detail?.wired ?? 0;
    this._showToast(countText("reset_offers_done", "reset_offers_done_one", count, this._lang, "count"), "info");
    this._resetOffersLoaded = false;
    this._resetOffersCount = 0;
    this._maybeLoadResetOffers();
    this._loadData();
  }

  private _onSetupsAdopted(e: CustomEvent): void {
    const tasks = e.detail?.tasks_created ?? 0;
    this._showToast(countText("setups_done", "setups_done_one", tasks, this._lang, "tasks"), "info");
    this._loadData();
  }

  // --- Template gallery ---

  /** `parentEntryId` (#225): the new object goes inside that one. */
  private async _openTemplateGallery(parentEntryId: string | null = null): Promise<void> {
    this._templateParentId = parentEntryId;
    this._templateGalleryOpen = true;
    this._templatePreview = null;
    // Refetched on every open (the last list shows meanwhile): the home
    // profile behind the recommendations can change in Settings. A refusal
    // toasts the server's reason, like every _runAction path (DRY audit
    // 2026-09-26).
    const res = await runWs<{
      categories: Record<string, { icon?: string }>;
      templates: Array<{ id: string; name: string; category: string; tasks: unknown[]; disabled?: boolean } & TemplateRecommendation>;
      profile?: HomeProfile;
    }>(this, { type: "maintenance_supporter/templates", language: this._lang }, { onError: (m) => this._showToast(m) });
    if (res === undefined) return;
    this._templateCategories = res?.categories || {};
    // v2.21: admin-hidden templates stay out of the gallery.
    this._templates = (res?.templates || []).filter((tpl) => !tpl.disabled);
    this._homeProfile = res?.profile ?? null;
  }

  private async _createFromTemplate(templateId: string, taskNames?: string[]): Promise<void> {
    // e.g. "Limit reached" / a create_failed reason instead of "Action failed".
    const res = await runWs<{ entry_id?: string }>(
      this,
      {
        type: "maintenance_supporter/object/from_template", language: this._lang, template_id: templateId,
        ...(this._templateParentId ? { parent_entry_id: this._templateParentId } : {}),
        ...(taskNames ? { task_names: taskNames } : {}),
      },
      {
        busy: (b) => { this._templateBusy = b; },
        reload: async () => {
          this._templateGalleryOpen = false;
          this._templatePreview = null;
          await this._loadData();
        },
        successToast: t("template_created", this._lang),
        onSuccess: (m) => this._showToast(m, "info"),
        onError: (m) => this._showToast(m),
      },
    );
    if (res?.entry_id) this._showObject(res.entry_id);
  }

  private _categoryName(catId: string): string {
    const cat = this._templateCategories[catId] as Record<string, string> | undefined;
    if (!cat) return catId;
    return cat[`name_${this._lang}`] || cat["name_en"] || catId;
  }

  private _renderTemplateCard(tpl: (typeof this._templates)[number], withReasons = false) {
    const L = this._lang;
    const country = this._homeProfile?.country ?? null;
    return html`
      <button class="template-card ${tpl.dwelling_mismatch ? "not-typical" : ""}" .disabled=${this._templateBusy}
        title=${tpl.dwelling_mismatch ? t("templates_not_typical", L) : ""}
        @click=${() => (this._features.beta_editor ? this._openTemplatePreview(tpl) : this._createFromTemplate(tpl.id))}>
        <span class="template-card-name">${tpl.name}</span>
        <span class="template-card-count">${countText("templates_task_count", "templates_task_count_one", tpl.tasks.length, L)}</span>
        ${withReasons && tpl.reasons?.length
          ? html`<span class="template-card-reasons">
              ${tpl.reasons.map((r) => html`<span class="template-card-reason">${recommendationReason(r, L, country)}</span>`)}
            </span>`
          : nothing}
        ${tpl.set_up
          ? html`<span class="template-card-setup"><ha-icon icon="mdi:check-circle-outline"></ha-icon>${t("templates_set_up", L)}</span>`
          : nothing}
      </button>
    `;
  }

  private _openTemplatePreview(tpl: (typeof this._templates)[number]): void {
    this._templatePreview = tpl;
    this._templatePicked = new Set(tpl.tasks.map((_, i) => i));
  }

  private _toggleTemplateTask(i: number, on: boolean): void {
    const next = new Set(this._templatePicked);
    if (on) next.add(i); else next.delete(i);
    this._templatePicked = next;
  }

  /** Beta: the template's tasks, each with its schedule, to tick before creating. */
  private _renderTemplatePreview(tpl: (typeof this._templates)[number]) {
    const L = this._lang;
    const tasks = tpl.tasks as Array<{ name: string; schedule_type?: string; interval_days?: number | null }>;
    const picked = this._templatePicked;
    const n = tasks.filter((_, i) => picked.has(i)).length;
    const rule = (tt: (typeof tasks)[number]): string => tt.interval_days && tt.interval_days > 0
      ? t("beta_rules_every", L).replace("{interval}", formatUnit(tt.interval_days, "day", L))
      : t(tt.schedule_type || "manual", L);
    const close = () => { this._templateGalleryOpen = false; this._templatePreview = null; };
    return html`
      <div class="palette-backdrop top-layer" popover="manual" ${topLayer} @click=${close}>
        <div class="template-gallery template-preview" @click=${(e: Event) => e.stopPropagation()}>
          <div class="template-gallery-head">
            <ha-icon-button class="template-preview-back" .label=${t("back", L)} .path=${"M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z"}
              @click=${() => { this._templatePreview = null; }}></ha-icon-button>
            <span class="template-preview-name">${tpl.name}</span>
            <ha-icon-button .label=${t("close", L)} .path=${"M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"}
              @click=${close}></ha-icon-button>
          </div>
          <div class="template-gallery-body">
            <div class="template-cat-head">${t("beta_template_pick", L)}</div>
            ${tasks.map((tt, i) => html`
              ${checkField({ cls: "template-preview-task", checked: picked.has(i), onChange: (e: Event) => this._toggleTemplateTask(i, (e.target as HTMLInputElement).checked) }, html`<span class="template-preview-text">
                  <span class="template-preview-task-name">${tt.name}</span>
                  <span class="template-preview-rule">${rule(tt)}</span>
                </span>`)}`)}
            ${n === 0 ? html`<div class="template-cat-hint template-preview-none">${t("beta_template_none", L)}</div>` : nothing}
            <div class="template-preview-actions">
              <ha-button class="template-preview-create" .disabled=${n === 0 || this._templateBusy}
                @click=${() => this._createFromTemplate(tpl.id, tasks.filter((_, i) => picked.has(i)).map((tt) => tt.name))}>
                ${countText("beta_template_create", "beta_template_create_one", n, L)}
              </ha-button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private _renderTemplateGallery() {
    if (!this._templateGalleryOpen) return nothing;
    if (this._templatePreview) return this._renderTemplatePreview(this._templatePreview);
    const L = this._lang;
    // Group templates by category, preserving category declaration order.
    // v2.93: templates untypical for the home's dwelling move to the end of
    // their category (still available — never hidden).
    const byCat = new Map<string, typeof this._templates>();
    for (const tpl of this._templates) {
      if (!byCat.has(tpl.category)) byCat.set(tpl.category, []);
      byCat.get(tpl.category)!.push(tpl);
    }
    for (const tpls of byCat.values()) tpls.sort((a, b) => Number(!!a.dwelling_mismatch) - Number(!!b.dwelling_mismatch));
    // 2.94: a template the home already uses is not recommended again (the
    // server says so too; kept here so an older server answer can't list it).
    const recommended = this._templates.filter((tpl) => tpl.recommended && !tpl.set_up);
    const parent = this._templateParentId ? this._objects.find((o) => o.entry_id === this._templateParentId) : undefined;
    return html`
      <div class="palette-backdrop top-layer" popover="manual" ${topLayer} @click=${() => { this._templateGalleryOpen = false; }}>
        <div class="template-gallery" @click=${(e: Event) => e.stopPropagation()}>
          <div class="template-gallery-head">
            <span>${t("templates_title", L)}</span>
            <ha-icon-button .path=${"M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"}
              @click=${() => { this._templateGalleryOpen = false; }}></ha-icon-button>
          </div>
          <div class="template-gallery-body">
            ${parent ? html`
              <div class="template-parent-hint">
                <ha-icon icon="mdi:file-tree-outline"></ha-icon>
                <span>${t("templates_inside", L).replace("{name}", parent.object.name)}</span>
              </div>` : nothing}
            <div class="template-legal">
              <ha-icon icon="mdi:scale-balance"></ha-icon>
              <span>${t("templates_legal_hint", L)}</span>
            </div>
            ${recommended.length > 0
              ? html`
                  <div class="template-cat recommended">
                    <div class="template-cat-head">
                      <ha-icon icon="mdi:home-heart"></ha-icon>
                      ${t("templates_recommended_title", L)}
                    </div>
                    <div class="template-cat-hint">${t("templates_recommended_hint", L)}</div>
                    <div class="template-grid">${recommended.map((tpl) => this._renderTemplateCard(tpl, true))}</div>
                  </div>`
              : nothing}
            ${this._templates.length === 0
              ? html`<div class="palette-empty">${t("loading", L)}…</div>`
              : [...byCat.entries()].map(([catId, tpls]) => html`
                  <div class="template-cat">
                    <div class="template-cat-head">
                      <ha-icon icon="${(this._templateCategories[catId]?.icon as string) || "mdi:folder-outline"}"></ha-icon>
                      ${this._categoryName(catId)}
                    </div>
                    <div class="template-grid">${tpls.map((tpl) => this._renderTemplateCard(tpl))}</div>
                  </div>
                `)}
          </div>
        </div>
      </div>
    `;
  }

  // --- Bulk selection (dashboard task list) ---

  private _bulkKey(row: TaskRow): string {
    return `${row.entry_id}:${row.task_id}`;
  }

  private _toggleBulkMode(): void {
    this._bulkMode = !this._bulkMode;
    this._bulkMenuOpen = false;
    if (!this._bulkMode) this._bulkSelected = new Set();
  }

  private _toggleBulkRow(row: TaskRow): void {
    const key = this._bulkKey(row);
    const next = new Set(this._bulkSelected);
    if (next.has(key)) next.delete(key); else next.add(key);
    this._bulkSelected = next;
  }

  private _bulkSelectAll(rows: TaskRow[]): void {
    const keys = rows.map((r) => this._bulkKey(r));
    const allSelected = keys.every((k) => this._bulkSelected.has(k));
    this._bulkSelected = allSelected ? new Set() : new Set(keys);
  }

  /** THE bulk loop of both selection modes (task rows, objects): one WS call
   *  per item (helpers/ws-run runWsEach — the endpoints are per item), ONE
   *  refresh at the end, and one toast with the successful count plus how
   *  many failed and why. The task and the object loop were identical
   *  copies that swallowed every reason (DRY audit 2026-09-26). The undo
   *  receives the items that went through. */
  private async _runBulkItems<K>(
    items: K[],
    build: (item: K) => Record<string, unknown>,
    doneMsg: (n: number) => string,
    endSelection: () => void,
    undo?: (done: K[]) => void,
  ): Promise<void> {
    if (items.length === 0) return;
    this._actionLoading = true;
    const { done, failed } = await runWsEach(this, items, build);
    this._actionLoading = false;
    endSelection();
    await this._loadData();
    const msg = bulkResultMessage(doneMsg(done.length), failed, this._lang);
    if (undo && done.length > 0) this._showUndoToast(msg, () => undo(done));
    else this._showToast(msg, failed.length > 0 ? "error" : "info");
  }

  /** One WS message per selected task row. */
  private _runBulk(
    rows: TaskRow[],
    build: (row: TaskRow) => Record<string, unknown>,
    doneMsg: (n: number) => string,
    undo?: (done: TaskRow[]) => void,
  ): Promise<void> {
    return this._runBulkItems(
      rows.filter((r) => this._bulkSelected.has(this._bulkKey(r))),
      build,
      doneMsg,
      () => {
        this._bulkSelected = new Set();
        this._bulkMode = false;
      },
      undo,
    );
  }

  /** #188: move every selected task to one object (the single-task move's
   *  prompt, then task/move per row; rows already there are skipped). */
  private async _bulkMove(rows: TaskRow[]): Promise<void> {
    const targets = this._objects
      .filter((o) => !o.object.archived_at)
      .sort((a, b) => (a.object.name || "").localeCompare(b.object.name || ""));
    if (!targets.length || this._bulkSelected.size === 0) return;
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const result = await dlg?.prompt({
      title: t("move_task_title", this._lang),
      message: t("bulk_move_message", this._lang),
      confirmText: t("move_task_title", this._lang),
      inputLabel: t("move_task_target", this._lang),
      inputValue: targets[0].entry_id,
      options: targets.map((o) => ({ value: o.entry_id, label: o.object.name || o.entry_id })),
    });
    if (!result?.confirmed || !result.value) return;
    const target = result.value;
    await this._runBulk(
      rows.filter((r) => r.entry_id !== target),
      (row) => ({ type: "maintenance_supporter/task/move", entry_id: row.entry_id, task_id: row.task_id, target_entry_id: target }),
      (n) => t("bulk_moved", this._lang).replace("{n}", String(n)),
    );
  }

  // ── #188: bulk select in the All-objects view ──────────────────────────
  private _toggleObjBulkMode(): void {
    this._objBulkMode = !this._objBulkMode;
    if (!this._objBulkMode) this._objBulkSelected = new Set();
  }

  private _toggleObjBulk(entryId: string): void {
    const next = new Set(this._objBulkSelected);
    if (next.has(entryId)) next.delete(entryId);
    else next.add(entryId);
    this._objBulkSelected = next;
  }

  private _objBulkSelectAll(objs: MaintenanceObjectResponse[]): void {
    const ids = objs.map((o) => o.entry_id);
    const all = ids.length > 0 && ids.every((id) => this._objBulkSelected.has(id));
    this._objBulkSelected = all ? new Set() : new Set(ids);
  }

  /** One WS call per selected object, sequentially (config entries are
   *  removed one at a time on the backend). */
  private _runObjBulk(
    type: string,
    doneMsg: (n: number) => string,
    undo?: (ids: string[]) => Promise<void>,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    return this._runBulkItems(
      [...this._objBulkSelected],
      (id) => ({ type, entry_id: id, ...extra }),
      doneMsg,
      () => {
        this._objBulkSelected = new Set();
        this._objBulkMode = false;
      },
      undo ? (done) => { void undo(done); } : undefined,
    );
  }

  private async _objBulkDelete(): Promise<void> {
    const n = this._objBulkSelected.size;
    if (n === 0) return;
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const ok = await dlg?.confirm({
      title: t("delete", this._lang),
      message: t("bulk_delete_objects_confirm", this._lang).replace("{n}", String(n)),
      confirmText: t("delete", this._lang),
      danger: true,
    });
    if (!ok) return;
    await this._runObjBulk("maintenance_supporter/object/delete", (k) => t("bulk_objects_deleted", this._lang).replace("{n}", String(k)));
  }

  /** D#199: one Home Assistant area for every selected object (after a big
   *  template import, the step that otherwise takes one dialog per object). */
  private async _objBulkArea(): Promise<void> {
    const ids = [...this._objBulkSelected];
    if (ids.length === 0) return;
    const areas = Object.values(this.hass?.areas || {}).sort((a, b) => a.name.localeCompare(b.name));
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const result = await dlg?.prompt({
      title: t("area", this._lang),
      message: t("bulk_n_selected", this._lang).replace("{n}", String(ids.length)),
      confirmText: t("save", this._lang),
      inputLabel: t("area", this._lang),
      inputValue: "",
      options: [{ value: "", label: t("no_area", this._lang) }, ...areas.map((a) => ({ value: a.area_id, label: a.name }))],
    });
    if (!result?.confirmed) return;
    const before = new Map(ids.map((id) => [id, this._getObject(id)?.object.area_id ?? null]));
    void this._runObjBulk(
      "maintenance_supporter/object/update",
      (n) => t("bulk_objects_area", this._lang).replace("{n}", String(n)),
      async (done) => {
        for (const id of done) {
          try {
            await this.hass.connection.sendMessagePromise({
              type: "maintenance_supporter/object/update", entry_id: id, area_id: before.get(id) ?? null,
            });
          } catch { /* best effort */ }
        }
        await this._loadData();
      },
      { area_id: result.value || null },
    );
  }

  private _objBulkArchive(): void {
    void this._runObjBulk(
      "maintenance_supporter/object/archive",
      (k) => t("bulk_objects_archived", this._lang).replace("{n}", String(k)),
      async (ids) => {
        for (const id of ids) {
          try {
            await this.hass.connection.sendMessagePromise({ type: "maintenance_supporter/object/unarchive", entry_id: id, undo: true });
          } catch { /* best effort */ }
        }
        await this._loadData();
      },
    );
  }

  private _renderObjBulkBar(objs: MaintenanceObjectResponse[], L: string) {
    const n = this._objBulkSelected.size;
    const allSelected = objs.length > 0 && objs.every((o) => this._objBulkSelected.has(o.entry_id));
    return html`
      <div class="bulk-bar obj-bulk-bar">
        ${checkField({ cls: "bulk-selectall", checked: allSelected, onChange: () => this._objBulkSelectAll(objs) }, html`${t("bulk_select_all", L)}`)}
        <span class="bulk-count">${t("bulk_n_selected", L).replace("{n}", String(n))}</span>
        <span class="bulk-actions">
          <ha-button appearance="plain" class="obj-bulk-area" .disabled=${n === 0 || this._actionLoading} @click=${() => void this._objBulkArea()}>
            <ha-icon icon="mdi:floor-plan"></ha-icon> ${t("area", L)}…
          </ha-button>
          <ha-button appearance="plain" class="obj-bulk-archive" .disabled=${n === 0 || this._actionLoading} @click=${() => this._objBulkArchive()}>
            <ha-icon icon="mdi:archive-outline"></ha-icon> ${t("archive", L)}
          </ha-button>
          <ha-button appearance="filled" variant="danger" class="obj-bulk-delete" .disabled=${n === 0 || this._actionLoading} @click=${() => this._objBulkDelete()}>
            <ha-icon icon="mdi:delete-outline"></ha-icon> ${t("delete", L)}
          </ha-button>
        </span>
      </div>
    `;
  }

  private _bulkComplete(rows: TaskRow[]): void {
    void this._runBulk(
      rows,
      (row) => ({ type: "maintenance_supporter/task/complete", entry_id: row.entry_id, task_id: row.task_id }),
      (n) => t("bulk_completed", this._lang).replace("{n}", String(n)),
    );
  }

  private _bulkArchive(rows: TaskRow[]): void {
    void this._runBulk(
      rows,
      (row) => ({ type: "maintenance_supporter/task/archive", entry_id: row.entry_id, task_id: row.task_id }),
      (n) => t("bulk_archived", this._lang).replace("{n}", String(n)),
      // The undo unarchives exactly the rows that were archived, keeping
      // their dates (undo: no fresh cycle).
      async (done) => {
        for (const k of done) {
          try {
            await this.hass.connection.sendMessagePromise({
              type: "maintenance_supporter/task/unarchive", entry_id: k.entry_id, task_id: k.task_id, undo: true,
            });
          } catch { /* best effort */ }
        }
        await this._loadData();
      },
    );
  }

  /** D#199: one change — assignment, labels or settings — to every selected
   *  task. tasks/update_many writes and reloads each object once (looping
   *  task/update reloaded an object once per task) and answers with the
   *  replaced values, which become the undo. */
  private async _bulkEdit(mode: BulkMode, rows: TaskRow[]): Promise<void> {
    const selected = rows.filter((r) => this._bulkSelected.has(this._bulkKey(r)));
    if (selected.length === 0) return;
    const dlg = await this._ui<MaintenanceBulkEditDialog>("maintenance-bulk-edit-dialog");
    const users = this._userService ? await this._userService.getUsers() : [];
    const changes = await dlg?.open(mode, selected, users);
    if (!changes) return;
    await this._sendBulkUpdate(selected.map((r) => ({ entry_id: r.entry_id, task_id: r.task_id })), changes);
  }

  private async _sendBulkUpdate(
    items: Array<{ entry_id: string; task_id: string; changes?: BulkChanges }>,
    changes: BulkChanges | null,
  ): Promise<void> {
    const res = await runWs<{
      updated: unknown[];
      failed: Array<{ entry_id: string; task_id: string; code: string }>;
      previous: Array<{ entry_id: string; task_id: string; changes: BulkChanges }>;
    }>(this, { type: "maintenance_supporter/tasks/update_many", items, ...(changes ? { changes } : {}) }, {
      busy: (b) => { this._actionLoading = b; },
      onError: (m) => this._showToast(m, "error"),
    });
    if (!res) return;
    const isUndo = changes === null;
    if (!isUndo) {
      this._bulkSelected = new Set();
      this._bulkMode = false;
    }
    await this._loadData();
    const failed = codedFailures(res.failed, this._lang);
    const msg = bulkResultMessage(t("bulk_updated", this._lang).replace("{n}", String(res.updated.length)), failed, this._lang);
    if (!isUndo && res.previous.length > 0) {
      this._showUndoToast(msg, () => void this._sendBulkUpdate(res.previous, null));
    } else {
      this._showToast(msg, failed.length > 0 ? "error" : "info");
    }
  }

  /** Pause every selected task that runs (one date for all, optional). */
  private async _bulkPause(rows: TaskRow[]): Promise<void> {
    const running = rows.filter((r) => this._bulkSelected.has(this._bulkKey(r)) && r.status !== "paused");
    if (running.length === 0) return;
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const result = await dlg?.prompt({
      title: t("pause_task", this._lang),
      message: t("pause_task_prompt", this._lang),
      confirmText: t("pause_task", this._lang),
      inputLabel: t("pause_until_label", this._lang),
      inputType: "date",
    });
    if (!result?.confirmed) return;
    void this._runBulk(
      running,
      (row) => ({
        type: "maintenance_supporter/task/pause", entry_id: row.entry_id, task_id: row.task_id,
        ...(result.value ? { until: result.value } : {}),
      }),
      (n) => t("bulk_paused", this._lang).replace("{n}", String(n)),
      async (done) => {
        for (const k of done) {
          try {
            await this.hass.connection.sendMessagePromise({
              type: "maintenance_supporter/task/resume", entry_id: k.entry_id, task_id: k.task_id, undo: true,
            });
          } catch { /* best effort */ }
        }
        await this._loadData();
      },
    );
  }

  /** Resume every selected paused task — each starts a fresh cycle. */
  private _bulkResume(rows: TaskRow[]): void {
    void this._runBulk(
      rows.filter((r) => r.status === "paused"),
      (row) => ({ type: "maintenance_supporter/task/resume", entry_id: row.entry_id, task_id: row.task_id }),
      (n) => t("bulk_resumed", this._lang).replace("{n}", String(n)),
    );
  }

  // --- Actions ---

  /** Run a mutating WS action: loading state, data reload, and — on failure —
   *  the SERVER's error message as the toast. The ~16 hand-written action
   *  methods had drifted (most swallowed the server message behind a generic
   *  "Action failed", three never set _actionLoading, one skipped the reload).
   *  Returns the result payload, or null when the call failed (toast shown). */
  private async _runAction<T = Record<string, unknown>>(
    msg: Record<string, unknown>,
    opts?: { successToast?: string },
  ): Promise<T | null> {
    // helpers/ws-run runWs bound to the panel's busy flag, reload and toast.
    const res = await runWs<T>(this, msg, {
      busy: (b) => { this._actionLoading = b; },
      reload: () => this._loadData(),
      successToast: opts?.successToast,
      onSuccess: (m) => this._showToast(m, "info"),
      onError: (m) => this._showToast(m),
    });
    return res === undefined ? null : ((res ?? {}) as T);
  }

  private async _deleteObject(entryId: string): Promise<void> {
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const ok = await dlg?.confirm({
      title: t("delete", this._lang),
      message: await deleteObjectMessage(this.hass, entryId, this._lang),
      confirmText: t("delete", this._lang),
      danger: true,
    });
    if (!ok) return;
    const res = await this._runAction({
      type: "maintenance_supporter/object/delete",
      entry_id: entryId,
    });
    if (res) this._showOverview();
  }

  /** Open a printable maintenance report for the object in a new tab (the user
   *  prints / saves as PDF from there). Self-contained HTML, no dependency. */
  private _printObjectReport(entryId: string): void {
    const resp = this._getObject(entryId);
    if (!resp) return;
    const L = this._lang;
    const labels: ReportLabels = {
      title: t("report_title", L),
      generated: t("report_generated", L),
      manufacturer: t("manufacturer", L),
      model: t("model", L),
      serial: t("serial_number_label", L),
      installed: t("installed", L),
      warranty: t("warranty", L),
      area: t("area", L),
      notes: t("report_notes", L),
      tasksHeading: t("tasks", L),
      colTask: t("task_name", L),
      colType: t("report_col_type", L),
      colStatus: t("report_col_status", L),
      colSchedule: t("report_col_schedule", L),
      colLastDone: t("last_performed", L),
      colNextDue: t("next_due", L),
      colCost: t("cost", L),
      colTimes: t("report_times_done", L),
      totalCost: t("report_total_cost", L),
      scheduleLabel: (task) => formatRecurrence(task, L),
      none: "—",
      statusLabel: (s: string) => t(s, L),
      typeLabel: (ty: string) => t(ty, L),
    };
    const html = buildObjectReportHtml(
      resp.object, resp.tasks, labels,
      (iso) => (iso ? formatDate(iso, L) : ""),
      (amount) => formatCost(amount, this._currencySymbol, L),
      new Date().toISOString(),
    );
    openHtmlInNewTab(html);
  }

  private async _duplicateObject(entryId: string): Promise<void> {
    const res = await this._runAction<{ entry_id?: string }>(
      { type: "maintenance_supporter/object/duplicate", entry_id: entryId },
      { successToast: t("object_duplicated", this._lang) },
    );
    if (res?.entry_id) this._showObject(res.entry_id);
  }

  private async _deleteTask(entryId: string, taskId: string): Promise<void> {
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const extra = await askDeleteTask(dlg, this._getTask(entryId, taskId), this._lang);
    if (!extra) return;
    const res = await this._runAction({
      type: "maintenance_supporter/task/delete",
      entry_id: entryId,
      task_id: taskId,
      ...extra,
    });
    if (res) this._showObject(entryId);
  }

  // v2.10.0: archive / unarchive a single task (reversible — no confirm).
  private async _duplicateTask(entryId: string, taskId: string): Promise<void> {
    this._moreMenuOpen = false;
    const res = await this._runAction<{ task_id?: string }>(
      { type: "maintenance_supporter/task/duplicate", entry_id: entryId, task_id: taskId },
      { successToast: t("task_duplicated", this._lang) },
    );
    // Jump straight to the copy so the user can rename/adjust it.
    if (res?.task_id) this._showTask(entryId, res.task_id);
  }

  // Forum #23: a task created on the wrong object — move it instead of
  // re-creating it. Config, history, readings and trigger state travel with
  // the task; it gets a new reference number and entities under the target.
  private async _moveTask(entryId: string, taskId: string): Promise<void> {
    this._moreMenuOpen = false;
    const others = this._objects
      .filter((o) => o.entry_id !== entryId && !o.object.archived_at)
      .sort((a, b) => (a.object.name || "").localeCompare(b.object.name || ""));
    if (!others.length) return;
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const result = await dlg?.prompt({
      title: t("move_task_title", this._lang),
      message: t("move_task_message", this._lang),
      confirmText: t("move_task_title", this._lang),
      inputLabel: t("move_task_target", this._lang),
      inputValue: others[0].entry_id,
      options: others.map((o) => ({ value: o.entry_id, label: o.object.name || o.entry_id })),
    });
    if (!result?.confirmed || !result.value) return;
    const res = await this._runAction<{ task_id?: string; entry_id?: string }>(
      { type: "maintenance_supporter/task/move", entry_id: entryId, task_id: taskId, target_entry_id: result.value },
      { successToast: t("task_moved", this._lang) },
    );
    if (res?.entry_id && res.task_id) this._showTask(res.entry_id, res.task_id);
  }

  /** ``undo``: the Undo toast of an archive just made. The task comes back
   *  with its dates (overdue, postponed) instead of a fresh cycle from today
   *  (bug audit 2026-10-16). */
  private async _toggleArchiveTask(entryId: string, taskId: string, archived: boolean, undo = false): Promise<void> {
    const res = await this._runAction({
      type: archived
        ? "maintenance_supporter/task/unarchive"
        : "maintenance_supporter/task/archive",
      entry_id: entryId,
      task_id: taskId,
      ...(undo ? { undo: true } : {}),
    });
    // Just archived → offer a one-tap undo (unarchive) instead of a confirm.
    if (res && !archived) {
      this._showUndoToast(t("task_archived", this._lang),
        () => this._toggleArchiveTask(entryId, taskId, true, true));
    }
  }

  // #193: pause ONE task (items used in rotation: the filter comes out of use
  // for a while) — the object pause, per task. Pausing asks for an optional
  // resume date; resuming starts a fresh cycle from that day.
  private async _togglePauseTask(entryId: string, taskId: string, paused: boolean, undo = false): Promise<void> {
    if (!paused) {
      const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
      const result = await dlg?.prompt({
        title: t("pause_task", this._lang),
        message: t("pause_task_prompt", this._lang),
        confirmText: t("pause_task", this._lang),
        inputLabel: t("pause_until_label", this._lang),
        inputType: "date",
      });
      if (!result?.confirmed) return;
      const msg: Record<string, unknown> = { type: "maintenance_supporter/task/pause", entry_id: entryId, task_id: taskId };
      if (result.value) msg.until = result.value;
      if (await this._runAction(msg)) {
        this._showUndoToast(t("task_paused", this._lang), () => this._togglePauseTask(entryId, taskId, true, true));
      }
      return;
    }
    await this._runAction(
      { type: "maintenance_supporter/task/resume", entry_id: entryId, task_id: taskId, ...(undo ? { undo: true } : {}) },
      { successToast: t("task_resumed", this._lang) },
    );
  }

  // v2.10.0: archive / unarchive an object. Archiving cascades to its tasks but
  // is fully reversible, so instead of a blocking confirm we run it immediately
  // and offer an Undo toast (v2.14.0).
  private async _toggleArchiveObject(entryId: string, archived: boolean, undo = false): Promise<void> {
    const res = await this._runAction({
      type: archived
        ? "maintenance_supporter/object/unarchive"
        : "maintenance_supporter/object/archive",
      entry_id: entryId,
      ...(undo ? { undo: true } : {}),
    });
    if (res && !archived) {
      this._showUndoToast(t("object_archived", this._lang),
        () => this._toggleArchiveObject(entryId, true, true));
    }
  }

  // v2.20 (N3): seasonal pause / resume. Pausing asks for an optional
  // auto-resume date; resuming re-anchors recurring tasks to a fresh cycle.
  private async _togglePauseObject(entryId: string, paused: boolean, undo = false): Promise<void> {
    if (!paused) {
      const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
      const result = await dlg?.prompt({
        title: t("pause_object", this._lang),
        message: t("pause_until_prompt", this._lang),
        confirmText: t("pause_object", this._lang),
        inputLabel: t("pause_until_label", this._lang),
        inputType: "date",
      });
      if (!result?.confirmed) return;
      const msg: Record<string, unknown> = {
        type: "maintenance_supporter/object/pause",
        entry_id: entryId,
      };
      if (result.value) msg.until = result.value;
      if (await this._runAction(msg)) {
        this._showUndoToast(t("object_paused", this._lang),
          () => this._togglePauseObject(entryId, true, true));
      }
      return;
    }
    await this._runAction(
      { type: "maintenance_supporter/object/resume", entry_id: entryId, ...(undo ? { undo: true } : {}) },
      { successToast: t("object_resumed", this._lang) },
    );
  }

  // v2.20 (N1): replace a worn-out object with a successor — the old one is
  // archived in place (history/costs stay browsable), the new one starts as a
  // pre-filled fresh unit with tasks and documents carried over. The object
  // dialog asks for the name AND the new unit's device (2.96).
  private _replaceObject(entryId: string, obj: MaintenanceObject): void {
    void this._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openReplace(entryId, obj));
  }

  private _onObjectReplaced = async (e: CustomEvent<{ entry_id?: string; device_swap?: DeviceSwap }>): Promise<void> => {
    // " · ": the replaced line carries no full stop in every language.
    this._showToast([t("object_replaced", this._lang), this._deviceSwapText(e.detail.device_swap)].filter(Boolean).join(" · "), "info");
    try { await this._loadData(); } catch { /* subscription will sync */ }
    if (e.detail.entry_id) this._showObject(e.detail.entry_id);
  };

  private _onObjectSaved = async (e: CustomEvent<{ device_swap?: DeviceSwap }>): Promise<void> => {
    const swap = this._deviceSwapText(e.detail?.device_swap);
    if (swap) this._showToast(swap, "info");
    await this._onDialogEvent();
  };

  /** "3 sensor links moved to the new device. 1 could not be matched." */
  private _deviceSwapText(swap: DeviceSwap | undefined): string {
    if (!swap || (!swap.moved && !swap.unmatched.length)) return "";
    const parts: string[] = [];
    if (swap.moved) parts.push(countText("device_swap_moved", "device_swap_moved_one", swap.moved, this._lang, "count"));
    if (swap.unmatched.length) {
      parts.push(countText("device_swap_unmatched", "device_swap_unmatched_one", swap.unmatched.length, this._lang, "count"));
    }
    return parts.join(" ");
  }

  private async _skipTask(entryId: string, taskId: string, reason?: string): Promise<void> {
    const msg: Record<string, unknown> = {
      type: "maintenance_supporter/task/skip",
      entry_id: entryId,
      task_id: taskId,
    };
    if (reason) msg.reason = reason;
    await this._runAction(msg);
  }

  private async _resetTask(entryId: string, taskId: string, resetDate?: string): Promise<void> {
    const msg: Record<string, unknown> = {
      type: "maintenance_supporter/task/reset",
      entry_id: entryId,
      task_id: taskId,
    };
    if (resetDate) msg.date = resetDate;
    await this._runAction(msg);
  }

  private async _applySuggestion(entryId: string, taskId: string, interval: number): Promise<void> {
    await this._runAction({
      type: "maintenance_supporter/task/apply_suggestion",
      entry_id: entryId,
      task_id: taskId,
      interval: interval,
    });
  }

  private _openSeasonalOverrides(task: MaintenanceTask): void {
    const dlg = this.shadowRoot!.querySelector<SeasonalOverridesDialog>("maintenance-seasonal-overrides-dialog");
    if (!dlg || !this._selectedEntryId) return;
    const overrides = task.adaptive_config?.seasonal_overrides as Record<number, number> | null | undefined;
    dlg.open(this._selectedEntryId, task.id, overrides);
  }

  private async _reanalyzeInterval(entryId: string, taskId: string): Promise<void> {
    const res = await this._runAction<{
      recommended_interval: number | null;
      confidence: string;
      data_points: number;
      recommendation_reason: string | null;
    }>({
      type: "maintenance_supporter/task/analyze_interval",
      entry_id: entryId,
      task_id: taskId,
    });
    if (!res) return;
    if (res.recommended_interval) {
      this._showToast(
        `${t("reanalyze_result", this._lang)}: ${formatDayCount(res.recommended_interval, this._lang)} ` +
        `(${t(`confidence_${res.confidence}`, this._lang)}, ${res.data_points} ${t("data_points", this._lang)})`,
        "info",
      );
    } else {
      this._showToast(t("reanalyze_insufficient_data", this._lang), "info");
    }
  }

  private async _promptSkipTask(entryId: string, taskId: string): Promise<void> {
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    if (!dlg) return;
    const result = await dlg.prompt({
      title: t("skip", this._lang),
      message: t("skip_reason_prompt", this._lang),
      confirmText: t("skip", this._lang),
      inputLabel: t("reason_optional", this._lang),
      inputType: "text",
    });
    if (!result.confirmed) return;
    this._skipTask(entryId, taskId, result.value || undefined);
  }

  private async _promptResetTask(entryId: string, taskId: string): Promise<void> {
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    if (!dlg) return;
    const result = await dlg.prompt({
      title: t("reset", this._lang),
      message: t("reset_date_prompt", this._lang),
      confirmText: t("reset", this._lang),
      inputLabel: t("reset_date_optional", this._lang),
      inputType: "date",
    });
    if (!result.confirmed) return;
    this._resetTask(entryId, taskId, result.value || undefined);
  }

  private async _postponeTask(entryId: string, taskId: string, until: string): Promise<void> {
    await this._runAction(
      { type: "maintenance_supporter/task/postpone", entry_id: entryId, task_id: taskId, until },
      { successToast: t("postponed", this._lang) },
    );
  }

  private async _promptPostponeTask(entryId: string, taskId: string): Promise<void> {
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    if (!dlg) return;
    const result = await dlg.prompt({
      title: t("postpone", this._lang),
      message: t("postpone_date_prompt", this._lang),
      confirmText: t("postpone", this._lang),
      inputLabel: t("postpone_date_label", this._lang),
      inputType: "date",
    });
    if (!result.confirmed || !result.value) return;
    this._postponeTask(entryId, taskId, result.value);
  }

  private async _snoozeTask(entryId: string, taskId: string): Promise<void> {
    // Now reloads like every sibling action — this was the one mutation that
    // skipped the refresh, leaving the snoozed due date stale until the next
    // poll.
    // #193: say for how long — the task itself shows no change.
    const res = await this._runAction<SnoozeResult>(
      { type: "maintenance_supporter/task/snooze", entry_id: entryId, task_id: taskId },
    );
    if (res) this._showToast(snoozedMessage(res, this._lang), "info");
  }

  private _dismissSuggestion(entryId?: string, taskId?: string): void {
    if (entryId && taskId) {
      this._dismissedSuggestions.add(`${entryId}_${taskId}`);
    }
    this.requestUpdate();
  }

  // v1.3.0: silent complete-via-QR. Tries the quick endpoint first; if the
  // task has no quick_complete_defaults configured, falls back to the
  // normal complete dialog so the user is never stuck after a scan.
  private async _handleQuickComplete(
    entryId: string, taskId: string, task: MaintenanceTask, source: "qr" | "panel" = "qr",
  ): Promise<void> {
    const outcome = await quickComplete(this.hass, entryId, taskId, this._lang, source);
    if (outcome.result === "dialog") {
      // The dialog has to collect something; after a QR scan via_tag_scan
      // keeps the proof of presence.
      this._openCompleteDialog(
        entryId, taskId, task.name,
        this._features.checklists ? task.checklist : undefined,
        this._features.adaptive && !!task.adaptive_config?.enabled,
        { viaTagScan: source === "qr", details: true },
      );
      return;
    }
    if (outcome.result === "failed" || outcome.result === "already") {
      // The server's reason (too_early carries the earliest date), not a
      // generic "action failed"; a double tap says when it was recorded.
      this._showToast(outcome.message, outcome.result === "already" ? "info" : undefined);
      return;
    }
    if (outcome.undo) this._offerUndo(entryId, taskId, t("quick_complete_success", this._lang));
    else this._showToast(t("quick_complete_success", this._lang), "info");
    // Silent success: the list must reflect the completion right away — the
    // subscription delta may lag or be coalesced.
    try { await this._loadData(); } catch { /* subscription will sync */ }
  }

  // v2.21: printable one-pager for a task — details, checklist tick boxes,
  // QR pair, and (when a linked PDF manual has a page hint for this task) a
  // link to the server-cut manual excerpt. Opens in a new tab for printing.
  private async _printTaskWorksheet(entryId: string, taskId: string): Promise<void> {
    const obj = this._getObject(entryId);
    const task = obj?.tasks.find((tk) => tk.id === taskId);
    if (!obj || !task) return;
    // The tab opens NOW, in the click's synchronous part — after the QR /
    // documents awaits below a window.open is no gesture any more and
    // popup blockers swallowed the sheet (bug audit 2026-09-26 #2).
    const tab = preopenTab();
    let shown = false;
    this._actionLoading = true;
    try {
      const qrBase: Record<string, unknown> = {
        type: "maintenance_supporter/qr/generate",
        entry_id: entryId, task_id: taskId, url_mode: "server",
      };
      const [qrView, qrComplete] = await Promise.all([
        this.hass.connection.sendMessagePromise<{ svg_data_uri?: string }>({ ...qrBase, action: "view" }).catch(() => null),
        this.hass.connection.sendMessagePromise<{ svg_data_uri?: string }>({ ...qrBase, action: "complete" }).catch(() => null),
      ]);

      // Manual excerpt: first linked PDF with a page hint for this task.
      let excerpt: WorksheetExcerpt | null = null;
      try {
        const docs = await this.hass.connection.sendMessagePromise<{
          documents: Array<{ id: string; kind: string; mime?: string; title?: string;
            filename?: string; task_ids?: string[]; task_pages?: Record<string, number> }>;
        }>({ type: "maintenance_supporter/documents/list", entry_id: entryId });
        const manual = (docs.documents || []).find(
          (d) => d.kind === "file" && d.mime === "application/pdf"
            && (d.task_ids || []).includes(taskId) && d.task_pages?.[taskId],
        );
        if (manual) {
          const start = manual.task_pages![taskId];
          const count = 4;
          const signed = {
            path: await signApiPath(
              this.hass,
              `/api/maintenance_supporter/document/${manual.id}/excerpt?start=${start}&count=${count}`,
              3600,
            ),
          };
          excerpt = {
            title: docDisplayName(manual) || "Manual",
            startPage: start, endPage: start + count - 1,
            // Absolute URL: the sheet lives on a blob: page, where a
            // relative /api/... href cannot resolve (caught live).
            url: new URL(signed.path, window.location.origin).toString(),
            vendorBase: new URL("/maintenance_supporter_vendor", window.location.origin).toString(),
          };
        }
      } catch { /* worksheet works without the excerpt */ }

      const L = this._lang;
      const labels: WorksheetLabels = {
        title: t("worksheet", L),
        object: t("object", L),
        type: t("maintenance_type", L),
        interval: t("interval", L),
        nextDue: t("next_due", L),
        lastDone: t("last_performed", L),
        priority: t("priority", L),
        checklist: t("checklist", L),
        notes: t("notes_label", L),
        scanView: t("worksheet_scan_view", L),
        scanComplete: t("worksheet_scan_complete", L),
        manualExcerpt: t("worksheet_manual_excerpt", L),
        pages: t("worksheet_pages", L),
        printedOn: t("worksheet_printed", L),
        never: t("worksheet_never", L),
        typeLabel: (ty: string) => t(ty, L),
        statusLabel: (st: string) => t(st, L),
        priorityLabel: (p: string) => t(`priority_${p}`, L),
        parts: t("consumes_parts_label", L),
      };
      // Required parts as checkable lines: qty × name (owner) (stock unit) —
      // location. A pool owned by another object (#111) names that object, and
      // a link that resolves to nothing prints "Unknown part" rather than the
      // blank line the old own-parts-only lookup produced.
      const partsLines = (task.consumes_parts || []).map((link) =>
        describePartLink(link, obj.entry_id, this._objects, L),
      );
      const html = buildTaskWorksheetHtml(
        task, obj.object.name, labels,
        (iso) => formatDate(iso, L),
        (tk) => formatRecurrence(tk, L),
        qrView?.svg_data_uri || null,
        qrComplete?.svg_data_uri || null,
        excerpt,
        new Date().toISOString(),
        partsLines,
        taskRef(obj.object, task),
      );
      openHtmlInNewTab(html, tab);
      shown = true;
    } finally {
      if (!shown) tab?.close();
      this._actionLoading = false;
    }
  }

  /** Open a manual-tagged document from the objects table / object header:
   *  web-links directly, stored files through a signed path (the same
   *  Companion-safe recipe as the documents section). */
  private _openManualDoc(doc: ManualDocRef): void {
    if (doc.kind !== "file") {
      if (isSafeLink(doc.url)) window.open(doc.url!, "_blank", "noopener");
      return;
    }
    void openSignedDocument(this.hass, doc.id).catch(() => {
      /* tab already closed by the helper; the panel toast adds no value here */
    });
  }

  /** Ticks not yet confirmed by a reload, per task — and the chain that
   *  sends them one after another. Two quick ticks each built the FULL
   *  state from the not-yet-reloaded task, so the second send wrote the
   *  first item back to unticked (bug audit 2026-09-26). Now every send is
   *  built at send time from the fresh task PLUS the pending ticks, and the
   *  sends are serialized so the server applies them in click order. */
  private _checklistPending = new Map<string, Record<string, boolean>>();
  private _checklistChain: Promise<unknown> = Promise.resolve();

  /** #73: persist one checklist tick. Sends the FULL current state (the
   *  server replaces, not merges — idempotent) and reloads so the progress
   *  header and any other open surface agree. */
  private _setChecklistItem(entryId: string, taskId: string, item: string, done: boolean): Promise<void> {
    const key = `${entryId}/${taskId}`;
    this._checklistPending.set(key, { ...(this._checklistPending.get(key) ?? {}), [item]: done });
    const run = this._checklistChain.then(async () => {
      const task = this._getObject(entryId)?.tasks.find((x) => x.id === taskId);
      if (!task) return;
      const pending = this._checklistPending.get(key) ?? {};
      const state: Record<string, boolean> = {};
      // #139: a phased task ticks the checklist of the phase currently due.
      const steps = effectivePhase(task)?.checklist ?? (task.checklist || []);
      for (const step of steps) {
        state[step] = step in pending ? pending[step] : (task.checklist_progress?.[step] ?? false);
      }
      await this._runAction({
        type: "maintenance_supporter/task/checklist_progress",
        entry_id: entryId, task_id: taskId, checklist_state: state,
      });
      // _runAction reloaded: the ticks sent so far are in the task now —
      // drop exactly those, keep any tick made while this send was out.
      const now = this._checklistPending.get(key);
      if (now) {
        for (const [step, value] of Object.entries(state)) {
          if (step in now && now[step] === value) delete now[step];
        }
        if (Object.keys(now).length === 0) this._checklistPending.delete(key);
      }
    });
    this._checklistChain = run.catch(() => undefined);
    return run;
  }

  /** Every Complete in the panel. A task with Quick complete (#233)
   *  completes in one tap; `details` (Complete with details…, a past
   *  completion) and the QR scan's own fallback open the dialog. */
  private _openCompleteDialog(
    entryId: string, taskId: string, taskName: string, checklist?: string[], adaptiveEnabled?: boolean,
    opts?: { viaTagScan?: boolean; details?: boolean },
  ): void {
    const task = this._getTask(entryId, taskId);
    if (!opts?.details && !opts?.viaTagScan && task && quickCompleteOn(task)) {
      void this._handleQuickComplete(entryId, taskId, task, "panel");
      return;
    }
    void this._ui<MaintenanceCompleteDialog>("maintenance-complete-dialog")
      .then((dlg) => dlg && this._fillAndOpenCompleteDialog(dlg, entryId, taskId, taskName, checklist, adaptiveEnabled, opts));
  }

  /** Every dialog field is derived in helpers/complete-dialog-args — the
   *  ONE derivation the panel, the Lovelace card and the quick-actions
   *  dialog share (phase override #139, reading type+unit #83, restock
   *  default + unit cost #104, shared pools #111, checklist ticks #73,
   *  tag-scan gate). Resolved HERE so none of the call sites need to
   *  thread anything but the name through. */
  private _fillAndOpenCompleteDialog(
    dlg: MaintenanceCompleteDialog, entryId: string, taskId: string, taskName: string,
    checklist?: string[], adaptiveEnabled?: boolean, opts?: { viaTagScan?: boolean },
  ): void {
    fillAndOpenCompleteDialog(
      dlg,
      buildCompleteDialogArgs({
        entryId,
        taskId,
        taskName,
        task: this._getTask(entryId, taskId),
        objects: this._objects,
        lang: this._lang,
        checklist,
        features: this._features,
        adaptiveEnabled,
        currencySymbol: this._currencySymbol,
        viaTagScan: opts?.viaTagScan,
        partsCostMode: this._partsCostMode,
      }),
      this._lang,
    );
  }

  private _openQrForObject(entryId: string, objectName: string): void {
    void this._ui<MaintenanceQrDialog>("maintenance-qr-dialog")
      .then((dlg) => dlg?.openForObject(entryId, objectName));
  }

  private _openQrForTask(entryId: string, taskId: string, objectName: string, taskName: string): void {
    void this._ui<MaintenanceQrDialog>("maintenance-qr-dialog")
      .then((dlg) => dlg?.openForTask(entryId, taskId, objectName, taskName));
  }

  private _onDialogEvent = async (): Promise<void> => {
    try { await this._loadData(); } catch { /* subscription will sync */ }
  };

  /** A completion from the complete dialog: refresh, and offer Undo when the
   *  server remembered it for this person (helpers/undo-completion). */
  private _onTaskCompleted = async (e: CustomEvent<TaskCompletedDetail>): Promise<void> => {
    await this._onDialogEvent();
    const d = e.detail;
    if (d?.undo) this._offerUndo(d.entryId, d.taskId, t("task_completed_named", this._lang).replace("{task}", d.taskName));
  };

  private _offerUndo(entryId: string, taskId: string, message: string): void {
    this._showUndoToast(message, () => void this._undoCompletion(entryId, taskId));
  }

  private async _undoCompletion(entryId: string, taskId: string): Promise<void> {
    const res = await undoCompletion(this.hass, entryId, taskId, this._lang);
    this._showToast(res.message, res.ok ? "info" : "error");
    if (res.ok) await this._onDialogEvent();
  }

  // --- Render ---

  render() {
    return html`
      <div class="panel">
        ${this._restartPendingVersion
          ? html`
              <div class="update-banner restart-pending-banner" role="status">
                <ha-icon icon="mdi:restart"></ha-icon>
                <span>${t("restart_pending_banner", this._lang).replace("{version}", this._restartPendingVersion)}</span>
              </div>
            `
          : nothing}
        ${this._staleBundle
          ? html`
              <div class="update-banner" role="status">
                <ha-icon icon="mdi:update"></ha-icon>
                <span>${t("update_banner", this._lang)}</span>
                <ha-button appearance="plain" @click=${() => location.reload()}>
                  ${t("update_reload", this._lang)}
                </ha-button>
              </div>
            `
          : nothing}
        ${this._mixedVersions
          ? html`
              <div class="update-banner mixed-versions-banner" role="status">
                <ha-icon icon="mdi:update"></ha-icon>
                <span>${t("mixed_versions_banner", this._lang)}</span>
                <ha-button appearance="plain" @click=${() => location.reload()}>
                  ${t("update_reload", this._lang)}
                </ha-button>
              </div>
            `
          : nothing}
        ${this._rowActionNotice && !!this.hass?.user?.is_admin
          ? html`
              <div class="update-banner row-actions-banner" role="status">
                <ha-icon icon="mdi:gesture-tap-button"></ha-icon>
                <span>${t("row_actions_banner", this._lang)}</span>
                <ha-button appearance="plain" @click=${() => this._dismissRowActionNotice(false)}>
                  ${t("row_actions_keep", this._lang)}
                </ha-button>
                <ha-button appearance="filled" @click=${() => this._dismissRowActionNotice(true)}>
                  ${t("row_actions_back", this._lang)}
                </ha-button>
              </div>
            `
          : nothing}
        ${this.narrow || this._view !== "overview" ? this._renderHeader() : nothing}
        <div class="content">${cache(this._renderView())}</div>
      </div>
      <maintenance-object-dialog
        .hass=${this.hass}
        .objects=${this._objects}
        .placesEnabled=${this._features.places}
        @object-saved=${this._onObjectSaved}
        @object-replaced=${this._onObjectReplaced}
      ></maintenance-object-dialog>
      <maintenance-task-dialog
        .hass=${this.hass}
        .objects=${this._objects}
        .checklistsEnabled=${this._features.checklists}
        .scheduleTimeEnabled=${this._features.schedule_time}
        .completionActionsEnabled=${this._features.completion_actions}
        .adaptiveFeature=${this._features.adaptive}
        .seasonalFeature=${this._features.seasonal}
        .environmentalFeature=${this._features.environmental}
        .defaultWarningDays=${this._defaultWarningDays}
        .mirrorTodoDefault=${this._mirrorTodoDefault}
        .todoPersonLists=${this._todoPersonLists}
        .betaEditor=${this._features.beta_editor}
        @task-saved=${this._onDialogEvent}
      ></maintenance-task-dialog>
      <maintenance-complete-dialog
        .hass=${this.hass}
        @task-completed=${this._onTaskCompleted}
      ></maintenance-complete-dialog>
      <maintenance-history-edit-dialog
        .hass=${this.hass}
        @history-entry-saved=${this._onHistoryEntrySaved}
      ></maintenance-history-edit-dialog>
      <maintenance-qr-dialog
        .hass=${this.hass}
        .lang=${this._lang}
      ></maintenance-qr-dialog>
      <maintenance-confirm-dialog
        .hass=${this.hass}
      ></maintenance-confirm-dialog>
      <maintenance-seasonal-overrides-dialog
        .hass=${this.hass}
        @overrides-saved=${this._onDialogEvent}
      ></maintenance-seasonal-overrides-dialog>
      <maintenance-group-dialog
        .hass=${this.hass}
        .objects=${this._objects}
        @group-saved=${this._onDialogEvent}
      ></maintenance-group-dialog>
      <maintenance-bulk-edit-dialog .hass=${this.hass}></maintenance-bulk-edit-dialog>
      <maintenance-adopt-problem-sensors-dialog
        .hass=${this.hass}
        @problem-sensors-adopted=${(e: CustomEvent) => this._onProblemSensorsAdopted(e)}
      ></maintenance-adopt-problem-sensors-dialog>
      <maintenance-suggested-setups-dialog
        .hass=${this.hass}
        @integration-setups-adopted=${(e: CustomEvent) => this._onSetupsAdopted(e)}
        @reset-counters-wired=${(e: CustomEvent) => this._onResetsWired(e)}
      ></maintenance-suggested-setups-dialog>
      <maintenance-saved-views-dialog
        .hass=${this.hass}
        @saved-views-changed=${(e: CustomEvent<{ views: SavedView[] }>) => this._onSavedViewsChanged(e)}
      ></maintenance-saved-views-dialog>
      ${this._toastMessage ? html`<div class="toast ${this._toastKind}" role=${this._toastKind === "error" ? "alert" : "status"}>
        <span>${this._toastMessage}</span>
        ${this._toastUndo ? html`<button class="toast-undo" @click=${() => this._runToastUndo()}>${this._toastActionLabel || t("undo", this._lang)}</button>` : nothing}
      </div>` : nothing}
      ${this._renderPalette()}
      ${this._renderTemplateGallery()}
    `;
  }

  /** The magnifier that opens the global search (#171) — in the header
   *  wherever the header is on screen, in the overview's tab bar on wide
   *  screens (no header there), so it is one tap away on every view. */
  private _renderSearchButton(cls: string) {
    const L = this._lang;
    return html`<ha-icon-button
      class=${cls}
      .path=${MDI_MAGNIFY}
      .label=${t("search_open", L)}
      title=${t("search_open", L)}
      @click=${() => this._openPalette()}
    ></ha-icon-button>`;
  }

  /** The page below the header. The overview and All objects are kept while
   *  another page is open (Lit's cache holds their DOM, detached), so Back
   *  puts the list back as it was, scrolled where it was, instead of building
   *  it again: the rows, the stats, the tab bar and the toolbar (perf
   *  2026-11-02). Any other page comes as an array, which the cache does not
   *  keep: it is built afresh and its sections load their data, as before. */
  private _renderView(): unknown {
    if (this._view === "overview") return this._renderOverview();
    if (this._view === "all_objects") return this._renderAllObjects();
    return [this._view === "all_parts"
      ? this._renderAllParts()
      : this._view === "all_areas"
      ? this._renderAllAreas()
      : this._view === "area"
      ? this._renderArea()
      : this._view === "object"
      ? this._renderObjectDetail()
      : this._renderTaskDetail()];
  }

  private _renderHeader() {
    const crumbs: { label: string; action?: () => void }[] = [
      { label: t("maintenance", this._lang), action: () => this._showOverview() },
    ];
    // #225: the objects this one sits inside, outermost first.
    const ancestors = (this._view === "object" || this._view === "task") && this._selectedEntryId
      ? ancestorsOf(this._objects, this._selectedEntryId)
      : [];
    // A phone shows the one it sits in; the back arrow climbs the rest.
    for (const a of this.narrow ? ancestors.slice(-1) : ancestors) crumbs.push({ label: a.object.name, action: () => this._showObject(a.entry_id) });
    if (this._view === "object" && this._selectedEntryId) {
      const obj = this._getObject(this._selectedEntryId);
      crumbs.push({ label: obj?.object.name || "Object" });
    }
    if (this._view === "task" && this._selectedEntryId && this._selectedTaskId) {
      const obj = this._getObject(this._selectedEntryId);
      crumbs.push({
        label: obj?.object.name || "Object",
        action: () => this._showObject(this._selectedEntryId!),
      });
      const task = this._getTask(this._selectedEntryId, this._selectedTaskId);
      crumbs.push({ label: task?.name || "Task" });
    }
    // The three lists name themselves here, All parts and All areas under
    // All objects, where their chips are: each page had a second back arrow
    // with its title right below this one (prod look 2026-11-23).
    if (this._view === "all_objects") crumbs.push({ label: t("all_objects", this._lang) });
    if (this._view === "all_parts" || this._view === "all_areas") {
      crumbs.push({ label: t("all_objects", this._lang), action: () => this._showAllObjects() });
      crumbs.push({ label: t(this._view, this._lang) });
    }
    if (this._view === "area" && this._selectedAreaId) {
      crumbs.push({ label: t("all_objects", this._lang), action: () => this._showAllObjects() });
      crumbs.push({ label: t("all_areas", this._lang), action: () => this._showAllAreas() });
      crumbs.push({ label: areaDisplayName(this._selectedAreaId, this.hass?.areas, t("no_area", this._lang)) });
    }

    return html`
      <div class="header">
        ${this.narrow && !this.embedded ? html`<ha-menu-button .hass=${this.hass} .narrow=${this.narrow}></ha-menu-button>` : nothing}
        ${this._view !== "overview"
          ? html`<ha-icon-button
              .label=${t("back", this._lang)}
              .path=${"M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z"}
              @click=${() => {
                if (this._view === "task") this._showObject(this._selectedEntryId!);
                else if (this._view === "area") this._showAllAreas();
                else if (this._view === "all_parts" || this._view === "all_areas") this._showAllObjects();
                // #225: a sub-object's page goes up to the object it is in.
                else if (this._view === "object" && ancestors.length) this._showObject(ancestors[ancestors.length - 1].entry_id);
                else this._showOverview(true);
              }}
            ></ha-icon-button>`
          : nothing}
        <div class="breadcrumbs">
          ${/* Beta UI on a phone: the title alone, as Home Assistant's own
               sub-pages show it (the back arrow climbs) — the parents had
               shrunk to nothing between their slashes. */
          (betaUi() && this.narrow ? crumbs.slice(-1) : crumbs).map(
            (c, i) => html`
              ${i > 0 ? html`<span class="sep">/</span>` : nothing}
              ${c.action
                ? html`<a @click=${c.action}>${c.label}</a>`
                : html`<span class="current">${c.label}</span>`}
            `
          )}
        </div>
        ${this._renderSearchButton("header-search")}
      </div>
    `;
  }

  private _renderOverview() {
    const L = this._lang;
    const isAdmin = !!this.hass?.user?.is_admin;
    const s = this._stats;
    // Only true HA admins get the Settings tab: global config, feature toggles,
    // vacation and import live there and stay admin-only server-side. Operators
    // (incl. allowlisted ones with full content CRUD) and plain users can't open
    // it. The Calendar tab IS visible to everyone (read-only view).
    if (!isAdmin && this._overviewTab === "settings") {
      this._overviewTab = "dashboard";
    }
    return html`
      ${s
        ? html`
            <div class="stats-bar">
              <div class="stat-item clickable"
                   @click=${() => this._showAllObjects()}
                   title=${t("show_all_objects", L)}>
                <span class="stat-value">${s.total_objects}</span>
                <span class="stat-label">${t("objects", L)}</span>
              </div>
              <div class="stat-item clickable"
                   @click=${() => this._filterByStatus("")}
                   title=${t("show_all_tasks", L)}>
                <span class="stat-value">${s.total_tasks}</span>
                <span class="stat-label">${t("tasks", L)}</span>
              </div>
              <div class="stat-item clickable ${this._filterStatus === "overdue" && this._overviewTab === "dashboard" ? "active" : ""}"
                   @click=${() => this._filterByStatus("overdue")}
                   title=${t("filter_to_overdue", L)}>
                <span class="stat-value" style="color: var(--error-color)">${s.overdue}</span>
                <span class="stat-label">${t("overdue", L)}</span>
              </div>
              <div class="stat-item clickable ${this._filterStatus === "due_soon" && this._overviewTab === "dashboard" ? "active" : ""}"
                   @click=${() => this._filterByStatus("due_soon")}
                   title=${t("filter_to_due_soon", L)}>
                <span class="stat-value" style="color: var(--warning-color)">${s.due_soon}</span>
                <span class="stat-label">${t("due_soon", L)}</span>
              </div>
              <div class="stat-item clickable ${this._filterStatus === "triggered" && this._overviewTab === "dashboard" ? "active" : ""}"
                   @click=${() => this._filterByStatus("triggered")}
                   title=${t("filter_to_triggered", L)}>
                <span class="stat-value" style="color: #ff5722">${s.triggered}</span>
                <span class="stat-label">${t("triggered", L)}</span>
              </div>
              ${this._features.budget ? this._renderBudgetTiles() : nothing}
            </div>
          `
        : nothing}
      ${renderTabBar<OverviewTab>([
        { key: "today", label: t("tab_today", L) },
        { key: "dashboard", label: t("dashboard", L) },
        { key: "calendar", label: t("tab_calendar", L) },
        isAdmin && { key: "settings", label: t("settings", L) },
      ], this._overviewTab, (tab) => this._setOverviewTab(tab), this.narrow ? nothing : this._renderSearchButton("tab-search"))}
      ${/* Today and Tasks are kept too, so going back and forth between
           them draws neither again. The calendar and the settings are keyed
           to the visit, built afresh on every tab switch to them and on
           every return to the overview. The calendar draws the panel's
           own objects; the settings load theirs when they attach. */
      cache(this._overviewTab === "today"
        ? this._renderToday()
        : this._overviewTab === "dashboard"
        ? this._renderDashboard()
        : keyed(this._viewEntry, this._overviewTab === "calendar"
        ? html`
            <div @ll-custom=${this._onCalendarLlCustom} @maintenance-supporter-open-task=${this._onCalendarOpenTask}>
              <maintenance-supporter-calendar-card
                .hass=${this.hass}
                .objects=${this._objects}
                .stats=${this._stats}
              ></maintenance-supporter-calendar-card>
            </div>
          `
        : html`<maintenance-settings-view
            .hass=${this.hass}
            .features=${this._features}
            .budget=${this._budget}
            @settings-changed=${this._onSettingsChanged}
          ></maintenance-settings-view>`))}
    `;
  }

  /** v2.0.0: intercept ll-custom open-task events from the embedded calendar
   *  card so we navigate within the panel (using _showTask) instead of
   *  letting the document-level dialog-mount handler open a duplicate
   *  dialog on top. The handler stops propagation so the document listener
   *  (registered by the dashboard-strategy bundle) doesn't also fire. */
  /** The embedded calendar card asks to open a task: the panel shows the
   *  task page and claims the request, so the card opens no dialog (FE-4). */
  private _onCalendarOpenTask = (e: Event): void => {
    const detail = (e as CustomEvent<{ entry_id?: string; task_id?: string }>).detail;
    if (detail?.entry_id && detail.task_id) {
      e.preventDefault();
      e.stopPropagation();
      this._showTask(detail.entry_id, detail.task_id);
    }
  };

  private _onCalendarLlCustom = (e: Event): void => {
    const detail = (e as CustomEvent<{ type?: string; entry_id?: string; task_id?: string }>).detail;
    if (
      detail?.type === "maintenance-supporter:open-task" &&
      detail.entry_id &&
      detail.task_id
    ) {
      e.stopPropagation();
      this._showTask(detail.entry_id, detail.task_id);
    }
  };

  // v2.0.0: _renderCalendar() removed — replaced by an embedded
  // <maintenance-supporter-calendar-card>. The card holds all the same
  // logic (window chips, source icons, prediction pills, projected events)
  // and is the single source of truth for calendar rendering across the
  // panel and stand-alone Lovelace use. Kept for reference: the old
  // implementation rendered ~120 lines of Lit template literals here,
  // duplicating what the card now does.

  /** Status badge with a shape icon so status isn't conveyed by colour alone
   *  (colour-blind accessibility) — icon + text + colour together. The label
   *  is its own span so narrow/tight rows can drop it (#150: the pill ate a
   *  third of a phone row) while `title`/`aria-label` keep the text reachable. */
  private _statusBadge(task: StatusLike) {
    return renderStatusBadge(task, this._lang);
  }

  private _setOverviewTab(tab: OverviewTab): void {
    this._overviewTab = tab;
    try { lsSet(LS_KEYS.overviewTab, tab); } catch { /* private mode */ }
    this._scrollContentToTop();
  }

  /** Mobile-first focus list: what needs attention now, grouped by urgency. */
  private _renderToday() {
    const L = this._lang;
    const rows = this._rowsFiltered(false); // excludes archived + disabled; no status filter (P5)
    const key = (r: TaskRow) => `${r.entry_id}:${r.task_id}`;
    // Overdue and triggered are two sections, as the header counts them: one
    // "Overdue" list holding both read 8 under a header saying 4 overdue and
    // 4 triggered (consistency audit 2026-10-16).
    const overdue = rows.filter((r) => r.status === "overdue");
    const triggered = rows.filter((r) => r.status === "triggered");
    const claimed = new Set([...overdue, ...triggered].map(key));
    const dueToday = rows.filter((r) => !claimed.has(key(r)) && r.days_until_due === 0);
    dueToday.forEach((r) => claimed.add(key(r)));
    const thisWeek = rows.filter((r) => !claimed.has(key(r))
      && r.days_until_due != null && r.days_until_due > 0 && r.days_until_due <= 7);

    if (overdue.length + triggered.length + dueToday.length + thisWeek.length === 0) {
      return html`
        <div class="today-empty">
          <ha-icon icon="mdi:check-circle-outline"></ha-icon>
          <p>${t("today_all_caught_up", L)}</p>
        </div>
      `;
    }
    return html`
      <div class="today-view">
        ${this._renderTodaySection("today_overdue", overdue, "overdue")}
        ${this._renderTodaySection("triggered", triggered, "triggered")}
        ${this._renderTodaySection("today_due_today", dueToday, "due_soon")}
        ${this._renderTodaySection("today_this_week", thisWeek, "")}
      </div>
    `;
  }

  /** Everyone a task is meant for (helpers/assignees), as avatars: the
   *  responsible person, else everyone it is shared with (#232). */
  private _peopleOf(task: { responsible_user_id?: string | null; assignee_pool?: string[] | null }): Array<PersonDisplay | null> {
    return taskUserIds(task).map((id) => this._userService?.getPerson(id) ?? null);
  }

  private _renderTodaySection(titleKey: string, rows: TaskRow[], cls: string) {
    if (rows.length === 0) return nothing;
    const L = this._lang;
    // #169: name the responsible person like the dashboard rows do — as the
    // member's avatar (initials in their colour) plus the name; narrow
    // layouts keep only the avatar. With the person filter active every
    // row belongs to the same person, so the chip would only repeat the
    // filter — leave it out then. A task shared with several people names
    // each of them (#232).
    const peopleOf = (row: TaskRow): Array<PersonDisplay | null> =>
      this._filterUser ? [] : this._peopleOf(row);
    return html`
      <div class="today-section">
        <div class="today-section-header ${cls}">
          <span>${t(titleKey, L)}</span><span class="today-badge">${rows.length}</span>
        </div>
        ${rows.map((row) => html`
          <div class="today-row" @click=${() => this._showTask(row.entry_id, row.task_id)}>
            <span class="today-dot ${row.trigger_active ? "triggered" : row.status}"></span>
            <div class="today-main">
              <div class="today-task">${this._listRef(row.entry_id, row.task_id)}${renderTaskTitle(row.task_name, row.next_event_titles, row.trigger_detail)}</div>
              <div class="today-object">
                <span class="today-object-text">${row.object_name} · ${row.days_until_due == null
                  // No due date (a triggered sensor task): when it was last
                  // done, like the dashboard's due column, not a bare dash.
                  ? renderLastDone(row.last_performed, L) ?? "—"
                  : formatDueDays(row.days_until_due, L)}</span>
                ${renderPeopleChip(peopleOf(row), "today-person")}
              </div>
            </div>
            ${this._renderRowActions(L, () => this._openCompleteDialogForRow(row), undefined, false, this._isQuick(row), completesItself(row), isInertTask(row))}
          </div>
        `)}
      </div>
    `;
  }

  private _renderDashboard() {
    const s = this._stats;
    const rows = this._taskRows;
    const L = this._lang;
    const isOperator = this._isOperator;
    // v2.10.0: count archived tasks so the reveal toggle can show how many are
    // hidden (and hide itself entirely when there is nothing archived).
    const archivedCount = this._objects.reduce(
      (n, o) => n + o.tasks.filter((tk) => tk.archived).length, 0,
    );
    // The people someone can filter by: everyone a task is meant for, plus
    // the person a saved view narrows to — otherwise that view leaves the
    // select blank while it filters.
    const filterPeople = new Set<string>();
    for (const o of this._objects) {
      for (const tk of o.tasks) for (const id of taskUserIds(tk)) filterPeople.add(id);
    }
    if (this._filterUser && this._filterUser !== "current_user") filterPeople.add(this._filterUser);
    const personOptions = [...filterPeople]
      .map((id) => ({ id, name: this._userService?.getUserName(id) ?? null }))
      .filter((p) => p.name !== null || p.id === this._filterUser)
      .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));

    // Filters actively narrowing the list — shown on the collapsed toggle so
    // "why is my list short?" has a visible answer even with filters hidden.
    const activeFilterCount =
      (this._filterStatus ? 1 : 0) +
      (this._filterUser ? 1 : 0) +
      (this._filterLabel ? 1 : 0) +
      (this._filterPlace ? 1 : 0) +
      (this._filterPriority ? 1 : 0) +
      (this._activeViewId ? 1 : 0);

    // Filter pane open below 2200 px of panel (beta): no empty task pane
    // beside it, the three columns left the list a third of the width and
    // names wrapped over five lines (2026-11-01). A tapped task docks again.
    const docked = !!(this._selectedEntryId && this._selectedTaskId && this._getTask(this._selectedEntryId, this._selectedTaskId));
    const showSplit = this._splitActive() && !(betaUi() && this._filterPaneOpen && !this.wide && !docked);
    const classicTop = html`
      ${this.narrow ? html`
        <div class="mobile-controls">
          <ha-button
            class="mobile-toggle ${this._filtersOpen ? "active" : ""}"
            @click=${() => { this._filtersOpen = !this._filtersOpen; }}
          >
            <ha-icon icon="mdi:filter-variant"></ha-icon>
            ${t("filter_label", L)}${activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </ha-button>
          ${!isOperator ? this._renderNewMenu(L) : nothing}
        </div>
      ` : nothing}

      <div class="filter-bar ${this.narrow && !this._filtersOpen ? "collapsed" : ""}">
        ${this._filterSelect(t("views_label", L), this._activeViewId, (e: Event) => this._applyView((e.target as HTMLSelectElement).value), html`
            <option value="">${t("views_none", L)}</option>
            ${this._savedViews.map(
              (v) => html`<option value=${v.id} ?selected=${this._activeViewId === v.id}>${v.name}</option>`,
            )}
        `)}
        ${!isOperator ? html`
          <ha-icon-button
            class="views-save-btn"
            .path=${"M15,9H5V5H15M12,19A3,3 0 0,1 9,16A3,3 0 0,1 12,13A3,3 0 0,1 15,16A3,3 0 0,1 12,19M17,3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V7L17,3Z"}
            .label=${t("views_manage", L)}
            title=${t("views_manage", L)}
            @click=${() => this._openSavedViewsDialog()}
          ></ha-icon-button>
        ` : nothing}
        ${this._filterSelect(t("filter_label", L), this._filterStatus, (e: Event) => { this._filterStatus = (e.target as HTMLSelectElement).value; this._activeViewId = ""; }, html`
            <option value="">${t("all", L)}</option>
            ${STATUS_FILTERS.map((s) => html`<option value=${s} ?selected=${this._filterStatus === s}>${t(s, L)}</option>`)}
        `)}
        ${this._filterSelect(t("user_label", L), this._filterUser || "", (e: Event) => {
              const val = (e.target as HTMLSelectElement).value;
              this._filterUser = val || null;
              this._activeViewId = "";
            }, html`
            <option value="">${t("all_users", L)}</option>
            <option value="current_user" ?selected=${this._filterUser === "current_user"}>${t("my_tasks", L)}</option>
            ${personOptions.map((p) => html`<option value=${p.id} ?selected=${this._filterUser === p.id}>${p.name ?? p.id}</option>`)}
        `)}
        ${this._allLabels.length > 0 ? html`
          ${this._filterSelect(t("label_filter", L), this._filterLabel || "", (e: Event) => {
                const val = (e.target as HTMLSelectElement).value;
                this._filterLabel = val || null;
                this._activeViewId = "";
              }, html`
              <option value="">${t("all_labels", L)}</option>
              ${this._allLabels.map(
                (lb) => html`<option value=${lb} ?selected=${this._filterLabel === lb}>${lb}</option>`
              )}
          `)}
        ` : nothing}
        ${this._features.places && this._allPlaces.length > 0 ? html`
          ${this._filterSelect(t("filter_place", L), this._filterPlace, (e: Event) => {
                this._filterPlace = (e.target as HTMLSelectElement).value;
                this._activeViewId = "";
              }, html`
              <option value="">${t("filter_place_all", L)}</option>
              <option value="home" ?selected=${this._filterPlace === "home"}>${t("place_home", L)}</option>
              ${this._allPlaces.map(
                (pl) => html`<option value=${pl.id} ?selected=${this._filterPlace === pl.id}>${pl.name}</option>`
              )}
          `)}
        ` : nothing}
        ${this._filterSelect(t("priority", L), this._filterPriority, (e: Event) => {
              this._filterPriority = (e.target as HTMLSelectElement).value;
              this._activeViewId = "";
            }, html`
            <option value="">${t("all_priorities", L)}</option>
            ${TASK_PRIORITIES_HIGH_FIRST.map(
              (pr) => html`<option value=${pr} ?selected=${this._filterPriority === pr}>${t(`priority_${pr}`, L)}</option>`
            )}
        `)}
        ${this._filterSelect(t("sort_label", L), this._sortMode, (e: Event) => {
              this._sortMode = (e.target as HTMLSelectElement).value as SortMode;
              this._activeViewId = "";
              try { lsSet(LS_KEYS.taskSort, this._sortMode); } catch { /* private mode */ }
            }, html`
            <option value="due_date" ?selected=${this._sortMode === "due_date"}>${t("sort_due_date", L)}</option>
            <option value="object" ?selected=${this._sortMode === "object"}>${t("sort_object", L)}</option>
            <option value="type" ?selected=${this._sortMode === "type"}>${t("sort_type", L)}</option>
            <option value="task_name" ?selected=${this._sortMode === "task_name"}>${t("sort_task_name", L)}</option>
            <option value="area" ?selected=${this._sortMode === "area"}>${t("sort_area", L)}</option>
            <option value="assigned_user" ?selected=${this._sortMode === "assigned_user"}>${t("sort_assigned_user", L)}</option>
            <option value="group" ?selected=${this._sortMode === "group"}>${t("sort_group", L)}</option>
        `)}
        ${this._filterSelect(t("group_by_label", L), this._groupByMode, (e: Event) => {
              this._groupByMode = (e.target as HTMLSelectElement).value as GroupByMode;
              this._activeViewId = "";
              try { lsSet(LS_KEYS.groupBy, this._groupByMode); } catch { /* private mode */ }
            }, html`
            <option value="none" ?selected=${this._groupByMode === "none"}>${t("groupby_none", L)}</option>
            <option value="area" ?selected=${this._groupByMode === "area"}>${t("groupby_area", L)}</option>
            ${this._features.groups ? html`<option value="group" ?selected=${this._groupByMode === "group"}>${t("groupby_group", L)}</option>` : nothing}
            <option value="user" ?selected=${this._groupByMode === "user"}>${t("groupby_user", L)}</option>
            <option value="object" ?selected=${this._groupByMode === "object"}>${t("groupby_object", L)}</option>
        `)}
        ${archivedCount > 0 ? html`
          <ha-button
            class="archived-toggle ${this._showArchived ? "active" : ""}"
            @click=${() => { this._showArchived = !this._showArchived; this._activeViewId = ""; }}
          >
            <ha-icon icon="mdi:archive-outline"></ha-icon>
            ${this._showArchived ? t("hide_archived", L) : `${t("show_archived", L)} (${archivedCount})`}
          </ha-button>
        ` : nothing}
        ${!isOperator && rows.length > 0 ? html`
          <ha-button
            class="bulk-toggle ${this._bulkMode ? "active" : ""}"
            @click=${() => this._toggleBulkMode()}
          >
            <ha-icon icon="mdi:checkbox-multiple-marked-outline"></ha-icon>
            ${this._bulkMode ? t("cancel", L) : t("bulk_select", L)}
          </ha-button>
        ` : nothing}
        ${!isOperator && !this.narrow ? this._renderNewMenu(L) : nothing}
      </div>
    `;
    const hints = !isOperator ? this._renderGettingStartedChips(L) : nothing;
    const list = html`
      ${rows.length === 0
        ? html`
            <div class="empty-state">
              <ha-svg-icon path="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"></ha-svg-icon>
              <p>${t("no_tasks", L)}</p>
              ${!isOperator && this._objects.length === 0 ? html`
                <p class="empty-onboard-hint">${t("onboard_hint", L)}</p>
                <div class="empty-onboard-actions">
                  <ha-button appearance="filled" @click=${() => this._openTemplateGallery()}>
                    <ha-icon icon="mdi:view-grid-plus-outline"></ha-icon> ${t("templates_from", L)}
                  </ha-button>
                  <ha-button appearance="plain" @click=${() => this._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openCreate())}>
                    ${t("new_object", L)}
                  </ha-button>
                </div>
              ` : nothing}
            </div>
          `
        : html`
            ${this._bulkMode ? this._renderBulkBar(rows, L) : nothing}
            ${showSplit
              ? html`
                  <div class="split-layout">
                    <div class="split-list">
                      ${this._groupByMode === "none" ? this._renderTaskTable(rows) : this._renderGroupedTasks(rows, L)}
                    </div>
                    <div class="split-pane">
                      ${this._selectedEntryId && this._selectedTaskId && this._getTask(this._selectedEntryId, this._selectedTaskId)
                        ? this._renderTaskDetail()
                        : html`<div class="split-pane-empty"><ha-icon icon="mdi:cursor-default-click-outline"></ha-icon><p>${t("split_select_hint", L)}</p></div>`}
                    </div>
                  </div>
                `
              : this._groupByMode === "none"
              ? this._renderTaskTable(rows)
              : this._renderGroupedTasks(rows, L)}
          `}
    `;
    // Beta: Home Assistant's list page (toolbar, filter pane, create button
    // at the bottom right); classic keeps its filter bar.
    const beta = betaUi() && menuIsHa();
    return html`
      ${beta
        ? html`
            <div class="ms-list-layout ${this._filterPaneOpen ? "with-pane" : ""}">
              ${this._filterPaneOpen ? this._renderFilterPane(personOptions, archivedCount, isOperator, L) : nothing}
              <div class="ms-list-main">
                ${this._renderBetaToolbar(this._rowsFiltered(true, false).length, activeFilterCount, isOperator, L)}
                ${hints}${list}
              </div>
            </div>
            ${!isOperator ? this._renderNewMenu(L, !this.embedded) : nothing}`
        : html`${classicTop}${hints}${list}`}

      ${this._features.groups && !isOperator ? this._renderGroupsSection() : nothing}
      ${!isOperator
        ? html`<maintenance-storage-section-card
            .hass=${this.hass}
            .objects=${this._objects}
            @open-object=${(e: CustomEvent<{ entry_id?: string }>) => {
              const eid = e.detail?.entry_id;
              if (eid) this._showObject(eid);
            }}
          ></maintenance-storage-section-card>`
        : nothing}
      ${/* Room for the floating create button under the LAST block: it was
           under the list, so at the end of the page the button lay on the
           storage card below it (prod look 2026-11-23). */
      beta && !isOperator && !this.embedded ? html`<div class="ms-fab-space"></div>` : nothing}
    `;
  }

  /** Beta: the overview's toolbar as Home Assistant's list pages have it
   *  (Settings › Entities, 2026.11): Filters, selection mode, a search over
   *  the list, Group by and Sort by, one row of 32-px chips. The six
   *  dropdowns it replaces took two rows of 56 px, and HA's select showed an
   *  "All" choice as an empty field (2026-11-01). */
  private _renderBetaToolbar(total: number, activeFilters: number, isOperator: boolean, L: string) {
    const groupLabel: Record<GroupByMode, string> = {
      none: t("groupby_none", L), area: t("sort_area", L), group: t("sort_group", L), user: t("sort_assigned_user", L), object: t("object", L),
    };
    const sortLabel: Record<SortMode, string> = {
      due_date: t("sort_due_date", L), object: t("sort_object", L), type: t("sort_type", L), task_name: t("sort_task_name", L),
      area: t("sort_area", L), assigned_user: t("sort_assigned_user", L), group: t("sort_group", L),
    };
    const chip = (label: string, icon?: string, title?: string) => html`<button class="ms-chip" slot="trigger" type="button" title=${title ?? nothing} aria-label=${title ?? nothing}>
      ${icon ? html`<ha-icon icon=${icon}></ha-icon>` : nothing}${label ? html`<span>${label}</span>` : nothing}<ha-icon class="ms-chip-caret" icon="mdi:menu-down"></ha-icon></button>`;
    const groups = GROUP_BY_MODES.filter((g) => g !== "group" || this._features.groups);
    const sorts = SORT_MODES.filter((s) => s !== "group" || this._features.groups);
    const g = this._groupByMode;
    // On a phone the two chips carry an icon and the choice instead of
    // "Group by …" and "Sort by …": spelled out, they took a toolbar line
    // of their own and the first task started at 46 % of the screen (prod
    // look 2026-11-23). The words stay as the chips' names.
    const groupBy = g === "none" ? t("group_by_label", L) : `${t("group_by_label", L)} ${groupLabel[g]}`;
    const sortBy = t("beta_sort_by", L).replace("{sort}", sortLabel[this._sortMode]);
    return html`
      <div class="ms-toolbar">
        ${this._filterPaneOpen ? nothing : html`
          <button class="ms-chip ${activeFilters ? "active" : ""}" type="button" aria-expanded="false" @click=${() => this._toggleFilterPane()}>
            <ha-icon icon="mdi:filter-variant"></ha-icon><span>${t("beta_filters", L)}</span>
            ${activeFilters ? html`<span class="ms-chip-badge">${activeFilters}</span>` : nothing}
          </button>`}
        ${!isOperator && total > 0 ? html`
          <button class="ms-chip icon-only ${this._bulkMode ? "active" : ""}" type="button" title=${t("bulk_select", L)} aria-label=${t("bulk_select", L)}
            aria-pressed=${this._bulkMode ? "true" : "false"} @click=${() => this._toggleBulkMode()}>
            <ha-icon icon="mdi:order-bool-ascending-variant"></ha-icon>
          </button>` : nothing}
        <label class="ms-search">
          <ha-icon icon="mdi:magnify"></ha-icon>
          <input type="search" .value=${this._listSearchDraft} placeholder=${t("beta_search_tasks", L).replace("{count}", String(total))}
            aria-label=${t("beta_search_tasks", L).replace("{count}", String(total))}
            @input=${(e: Event) => this._onListSearchInput((e.target as HTMLInputElement).value)} />
          ${this._listSearch || this._listSearchDraft ? html`<button class="ms-search-clear" type="button" aria-label=${t("clear", L)} title=${t("clear", L)}
            @click=${() => this._setListSearch("")}><ha-icon icon="mdi:close"></ha-icon></button>` : nothing}
        </label>
        ${renderHaMenu(this.narrow ? chip(g === "none" ? "" : groupLabel[g], "mdi:format-list-group", groupBy) : chip(groupBy),
          groups.map((mode) => ({ label: groupLabel[mode], selected: mode === g, action: () => this._setGroupBy(mode) })), { cls: "ms-chip-menu" })}
        ${renderHaMenu(this.narrow ? chip(sortLabel[this._sortMode], "mdi:sort", sortBy) : chip(sortBy),
          sorts.map((mode) => ({ label: sortLabel[mode], selected: mode === this._sortMode, action: () => this._setSortMode(mode) })), { cls: "ms-chip-menu" })}
      </div>
    `;
  }

  private _toggleFilterPane(): void {
    this._filterPaneOpen = !this._filterPaneOpen;
    lsSet(LS_KEYS.filterPane, this._filterPaneOpen ? "1" : "");
  }

  private _setGroupBy(mode: GroupByMode): void {
    this._groupByMode = mode;
    this._activeViewId = "";
    lsSet(LS_KEYS.groupBy, mode);
  }

  private _setSortMode(mode: SortMode): void {
    this._sortMode = mode;
    this._activeViewId = "";
    lsSet(LS_KEYS.taskSort, mode);
  }

  /** Beta: the filter pane beside the list, as Home Assistant's: a folding
   *  section per filter with its choices ticked on the right, the number of
   *  active filters on the Filters chip, one tap to clear them all. Our
   *  filters hold one choice each, so a tick replaces the last one and a
   *  second tap takes it back. Saved views and archived tasks join them. */
  private _renderFilterPane(people: Array<{ id: string; name: string | null }>, archivedCount: number, isOperator: boolean, L: string) {
    const option = (label: unknown, on: boolean, pick: () => void) => html`
      <button class="ms-pane-option ${on ? "on" : ""}" type="button" role="menuitemcheckbox" aria-checked=${on ? "true" : "false"} @click=${pick}>
        <span class="ms-pane-option-label">${label}</span>
        <ha-icon icon=${on ? "mdi:checkbox-marked" : "mdi:checkbox-blank-outline"}></ha-icon>
      </button>`;
    const section = (key: string, title: string, active: boolean, body: unknown) => html`
      <ha-expansion-panel class="ms-pane-section" .expanded=${active || this._paneSections.has(key)}
        @expanded-changed=${(e: CustomEvent<{ expanded: boolean }>) => {
          if (e.target !== e.currentTarget) return;
          const next = new Set(this._paneSections);
          if (e.detail.expanded) next.add(key);
          else next.delete(key);
          this._paneSections = next;
        }}>
        <div slot="header" class="ms-pane-section-head">${title}${active ? html`<span class="ms-chip-badge">1</span>` : nothing}</div>
        <div class="ms-pane-options">${body}</div>
      </ha-expansion-panel>`;
    const set = (apply: () => void) => () => { apply(); this._activeViewId = ""; };
    const anyActive = !!(this._filterStatus || this._filterUser || this._filterLabel || this._filterPlace || this._filterPriority || this._activeViewId);
    return html`
      <aside class="ms-filter-pane" aria-label=${t("beta_filters", L)}>
        <div class="ms-pane-head">
          <button class="ms-chip active" type="button" aria-expanded="true" @click=${() => this._toggleFilterPane()}>
            <ha-icon icon="mdi:filter-variant"></ha-icon><span>${t("beta_filters", L)}</span>
          </button>
          ${anyActive ? html`<ha-icon-button class="ms-pane-clear" .label=${t("beta_filters_clear", L)} title=${t("beta_filters_clear", L)}
            .path=${"M14.76,20.83L17.6,18L14.76,15.17L16.17,13.76L19,16.57L21.83,13.76L23.24,15.17L20.41,18L23.24,20.83L21.83,22.24L19,19.4L16.17,22.24L14.76,20.83M12,12V19.88C12.04,20.18 11.94,20.5 11.71,20.71C11.32,21.1 10.69,21.1 10.3,20.71L8.29,18.7C8.06,18.47 7.96,18.16 8,17.87V12H7.97L2.21,4.62C1.87,4.19 1.95,3.56 2.38,3.22C2.57,3.08 2.78,3 3,3H17C17.22,3 17.43,3.08 17.62,3.22C18.05,3.56 18.13,4.19 17.79,4.62L12.03,12H12Z"}
            @click=${() => this._clearFilters()}></ha-icon-button>` : nothing}
        </div>
        ${this._savedViews.length || !isOperator ? section("views", t("views_label", L), !!this._activeViewId, html`
          ${this._savedViews.map((v) => option(v.name, this._activeViewId === v.id, () => this._applyView(this._activeViewId === v.id ? "" : v.id)))}
          ${!isOperator ? html`<button class="ms-pane-link" type="button" @click=${() => this._openSavedViewsDialog()}>${t("views_manage", L)}</button>` : nothing}
        `) : nothing}
        ${section("status", t("beta_filter_status", L), !!this._filterStatus, STATUS_FILTERS.map((s) =>
          option(t(s, L), this._filterStatus === s, set(() => { this._filterStatus = this._filterStatus === s ? "" : s; }))))}
        ${section("user", t("user_label", L), !!this._filterUser, html`
          ${option(t("my_tasks", L), this._filterUser === "current_user", set(() => { this._filterUser = this._filterUser === "current_user" ? null : "current_user"; }))}
          ${people.map((p) => option(p.name ?? p.id, this._filterUser === p.id, set(() => { this._filterUser = this._filterUser === p.id ? null : p.id; })))}
        `)}
        ${this._allLabels.length ? section("label", t("label_filter", L), !!this._filterLabel, this._allLabels.map((lb) =>
          option(lb, this._filterLabel === lb, set(() => { this._filterLabel = this._filterLabel === lb ? null : lb; })))) : nothing}
        ${this._features.places && this._allPlaces.length ? section("place", t("filter_place", L), !!this._filterPlace, html`
          ${option(t("place_home", L), this._filterPlace === "home", set(() => { this._filterPlace = this._filterPlace === "home" ? "" : "home"; }))}
          ${this._allPlaces.map((pl) => option(pl.name, this._filterPlace === pl.id, set(() => { this._filterPlace = this._filterPlace === pl.id ? "" : pl.id; })))}
        `) : nothing}
        ${section("priority", t("priority", L), !!this._filterPriority, TASK_PRIORITIES_HIGH_FIRST.map((pr) =>
          option(t(`priority_${pr}`, L), this._filterPriority === pr, set(() => { this._filterPriority = this._filterPriority === pr ? "" : pr; }))))}
        ${archivedCount > 0 ? section("archived", t("show_archived", L), this._showArchived,
          option(`${t("show_archived", L)} (${archivedCount})`, this._showArchived, set(() => { this._showArchived = !this._showArchived; }))) : nothing}
      </aside>
    `;
  }

  private _onListSearchInput(value: string): void {
    this._listSearchDraft = value;
    clearTimeout(this._listSearchTimer);
    this._listSearchTimer = window.setTimeout(() => this._setListSearch(this._listSearchDraft), LIST_SEARCH_PAUSE_MS);
  }

  /** The search in force at once (the clear button, the pause after typing). */
  private _setListSearch(value: string): void {
    clearTimeout(this._listSearchTimer);
    this._listSearchDraft = value;
    this._listSearch = value;
  }

  /** Every filter of the overview off (the filter pane's clear button). */
  private _clearFilters(): void {
    this._filterStatus = "";
    this._filterUser = null;
    this._filterLabel = null;
    this._filterPlace = "";
    this._filterPriority = "";
    this._activeViewId = "";
  }

  /** The flat dashboard task table. Below VIRTUAL_MIN_ROWS every row renders
   *  directly. Above it, only the scroll window is in the DOM, on phones
   *  too: they were left out while the window assumed one row height, and
   *  since rows are measured one by one (RowHeights) nothing keeps them out.
   *  A 160-task phone list drew every row, ~6,000 elements, on each return
   *  to it (perf 2026-11-02). Two grid-spanning
   *  spacers keep the scrollbar honest, and a hidden "sizer" row pins the
   *  content-sized badge column to the widest badge set across ALL rows so
   *  the shared subgrid tracks can't jitter as rows enter/leave the window. */
  private _renderTaskTable(rows: TaskRow[]) {
    const bulkCls = this._bulkMode ? " bulk" : "";
    this._virtTotalRows = rows.length;
    if (rows.length < VIRTUAL_MIN_ROWS) {
      this._virtRenderedSig = "";
      return html`
        <div class="task-table${bulkCls}">
          ${this._renderTaskHead()}
          ${this._renderRows(rows)}
        </div>
      `;
    }
    const total = rows.length;
    const keys = rows.map(rowKey);
    // A new list (filter, sort, data) may need its own few passes to settle.
    if (keys.length !== this._virtKeys.length || keys.some((k, i) => k !== this._virtKeys[i])) {
      this._virtPasses = 0;
    }
    this._virtKeys = keys;
    const offsets = this._virtHeights.offsets(keys);
    let start = Math.max(0, Math.min(this._virtStart, total));
    let end = this._virtEnd > 0 ? Math.min(this._virtEnd, total) : Math.min(total, 40);
    if (end < start) { start = 0; end = Math.min(total, 40); }
    this._virtRenderedStart = start;
    this._virtRenderedSig = `${this._rowsGeneration}:${start}:${end}:${total}`;
    const padTop = offsets[start];
    const padBottom = offsets[total] - offsets[end];
    return html`
      <div class="task-table${bulkCls} virtual">
        ${this._renderTaskHead()}
        ${this._renderVirtSizerRow(rows)}
        ${padTop > 0 ? html`<div class="virt-spacer" style="height:${padTop}px"></div>` : nothing}
        ${this._renderRows(rows.slice(start, end))}
        ${padBottom > 0 ? html`<div class="virt-spacer" style="height:${padBottom}px"></div>` : nothing}
      </div>
    `;
  }

  /** Beta: the list's header row, as Home Assistant's tables have one: the
   *  columns named, the ones the list can sort by sort on a tap (the active
   *  one with HA's arrow). In the same subgrid as the rows, so it lines up. */
  private _renderTaskHead() {
    if (!betaUi() || this.narrow || this.tight) return nothing;
    const L = this._lang;
    const th = (label: string, cls: string, sort?: SortMode) => sort
      ? html`<button class="th ${cls} sortable ${this._sortMode === sort ? "active" : ""}" type="button" role="columnheader"
          aria-sort=${this._sortMode === sort ? "ascending" : "none"} @click=${() => this._setSortMode(sort)}>
          ${this._sortMode === sort ? html`<ha-icon icon="mdi:arrow-up"></ha-icon>` : nothing}<span>${label}</span></button>`
      : html`<span class="th ${cls}" role="columnheader">${label}</span>`;
    return html`
      <div class="task-head" role="row">
        ${this._bulkMode ? html`<span></span>` : nothing}
        ${th(t("beta_filter_status", L), "th-status")}
        ${th(t("object", L), "th-object", "object")}
        ${th(t("task_name", L), "th-task", "task_name")}
        <span class="th th-sub"></span>
        ${th(t("sort_type", L), "th-type", "type")}
        ${th(t("sort_due_date", L), "th-due", "due_date")}
        <span class="th th-actions"></span>
      </div>`;
  }

  /** Invisible zero-height row that carries the widest content of every
   *  track that sizes to its content, taken across ALL rows. Because such a
   *  track sizes to the max over rendered rows, including this row makes
   *  its width independent of which data rows happen to be in the window:
   *  the badges (`auto`), the object and task names on the one-line layouts
   *  (`fit-content`) and the row actions (`auto`). The last two followed
   *  the window until 2026-11-23: the due date jumped 27 px whenever a
   *  "completes itself" row scrolled in, and at 1440 px the chips track
   *  swung between 88 and 196 px with the longest name on screen. */
  private _renderVirtSizerRow(rows: TaskRow[]) {
    const L = this._lang;
    const oneLine = !this.narrow && !this.tight;
    let widest = "";
    let anyDisabled = false;
    let anyNfc = false;
    let anyPriority = false;
    let longestObject = "";
    // The three longest titles: letters are not pixels, so the widest of a
    // few stands in for the widest of all.
    const longest: { row: TaskRow; len: number }[] = [];
    let anyPlain = false;
    let anySkip = false;
    let anySelf = false;
    for (const r of rows) {
      const label = statusLabel(statusKey(r), L);
      if (label.length > widest.length) widest = label;
      if (!r.enabled) anyDisabled = true;
      if (r.nfc_tag_id) anyNfc = true;
      if (r.priority === "high" || r.priority === "low") anyPriority = true;
      if (oneLine) {
        if (r.object_name.length > longestObject.length) longestObject = r.object_name;
        const len = taskTitleText(r.task_name, r.next_event_titles, r.trigger_detail).length;
        if (longest.length < 3 || len > longest[longest.length - 1].len) {
          longest.push({ row: r, len });
          longest.sort((a, b) => b.len - a.len);
          if (longest.length > 3) longest.pop();
        }
      }
      if (isInertTask(r)) continue;
      if (completesItself(r)) anySelf = true;
      else {
        anyPlain = true;
        if (r.allow_skip) anySkip = true;
      }
    }
    const noop = () => undefined;
    return html`
      <div class="task-row virt-sizer" aria-hidden="true">
        ${this._bulkMode ? html`<span></span>` : nothing}
        <span class="cell-badges">
          <span class="status-badge"><ha-svg-icon .path=${mdiCircleMedium}></ha-svg-icon><span class="status-label">${widest}</span></span>
          ${anyDisabled ? html`<span class="badge-disabled">${t("disabled", L)}</span>` : nothing}
          ${anyNfc ? html`<span class="nfc-badge"><ha-svg-icon .path=${mdiNfcVariant}></ha-svg-icon></span>` : nothing}
          ${anyPriority ? html`<span class="priority-badge"><ha-svg-icon .path=${mdiChevronDoubleUp}></ha-svg-icon></span>` : nothing}
        </span>
        ${oneLine
          ? html`<span class="cell object-name">${longestObject}</span>
              <span class="cell task-name virt-names">${longest.map(({ row }) => html`<span>${this._listRef(row.entry_id, row.task_id)}${renderTaskTitle(row.task_name, row.next_event_titles, row.trigger_detail)}</span>`)}</span>`
          : html`<span></span><span></span>`}
        <span></span><span></span><span></span>
        <span class="row-actions virt-actions">
          ${anyPlain ? this._renderRowActions(L, noop, noop, anySkip) : nothing}
          ${anySelf ? this._renderRowActions(L, noop, noop, false, false, true) : nothing}
        </span>
      </div>
    `;
  }

  private _renderBulkBar(rows: TaskRow[], L: string) {
    const n = this._bulkSelected.size;
    const allSelected = rows.length > 0 && rows.every((r) => this._bulkSelected.has(this._bulkKey(r)));
    return html`
      <div class="bulk-bar">
        ${checkField({ cls: "bulk-selectall", checked: allSelected, onChange: () => this._bulkSelectAll(rows) }, html`${t("bulk_select_all", L)}`)}
        <span class="bulk-count">${t("bulk_n_selected", L).replace("{n}", String(n))}</span>
        <span class="bulk-actions">
          <ha-button appearance="filled" .disabled=${n === 0 || this._actionLoading}
            @click=${() => this._bulkComplete(rows)}>
            <ha-icon icon="mdi:check"></ha-icon> ${t("complete", L)}
          </ha-button>
          <ha-button appearance="plain" .disabled=${n === 0 || this._actionLoading}
            @click=${() => this._bulkArchive(rows)}>
            <ha-icon icon="mdi:archive-outline"></ha-icon> ${t("archive", L)}
          </ha-button>
          <span class="bulk-more-wrapper">
            ${(() => {
              const entries: MenuEntry[] = [
                { label: t("move_task", L), cls: "bulk-move", action: () => void this._bulkMove(rows) },
                { label: `${t("bulk_assign", L)}…`, cls: "bulk-assign", action: () => void this._bulkEdit("assign", rows) },
                { label: `${t("labels", L)}…`, cls: "bulk-labels", action: () => void this._bulkEdit("labels", rows) },
                { label: `${t("edit", L)}…`, cls: "bulk-edit", action: () => void this._bulkEdit("edit", rows) },
                { label: `${t("pause_task", L)}…`, cls: "bulk-pause", action: () => void this._bulkPause(rows) },
                { label: t("resume_task", L), cls: "bulk-resume", action: () => this._bulkResume(rows) },
              ];
              const disabled = n === 0 || this._actionLoading;
              return menuIsHa()
                ? renderHaMenu(html`<ha-button slot="trigger" appearance="plain" class="bulk-more" title=${t("more_actions", L)} aria-label=${t("more_actions", L)} .disabled=${disabled}>
                    <ha-icon icon="mdi:dots-vertical"></ha-icon>
                  </ha-button>`, entries)
                : html`<ha-button appearance="plain" class="bulk-more" title=${t("more_actions", L)} aria-label=${t("more_actions", L)} .disabled=${disabled}
                    @click=${(e: Event) => { e.stopPropagation(); this._bulkMenuOpen = !this._bulkMenuOpen; }}>
                    <ha-icon icon="mdi:dots-vertical"></ha-icon>
                  </ha-button>
                  ${this._bulkMenuOpen ? renderPopupMenu(entries, () => { this._bulkMenuOpen = false; }) : nothing}`;
            })()}
          </span>
        </span>
      </div>
    `;
  }

  private _renderGroupedTasks(rows: TaskRow[], L: string) {
    const groups = new Map<string, TaskRow[]>();
    const noneLabel = t("unassigned", L);
    for (const row of rows) {
      let keys: string[] = [];
      if (this._groupByMode === "area") {
        keys = [areaLabel(row.area_id, this.hass?.areas, t("no_area", L))];
      } else if (this._groupByMode === "user") {
        // A shared task with nobody responsible is listed under each of its
        // people, as the person filter lists it (D#110).
        const names = taskUserIds(row).map((id) => this._userService?.getUserName(id)).filter((n): n is string => !!n);
        keys = names.length > 0 ? [...new Set(names)] : [noneLabel];
      } else if (this._groupByMode === "group") {
        keys = row.group_names.length > 0 ? row.group_names : [noneLabel];
      } else if (this._groupByMode === "object") {
        // #150(3): group the dashboard by the owning object/device.
        keys = [row.object_name];
      }
      for (const k of keys) {
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k)!.push(row);
      }
    }
    const sorted = [...groups.entries()].sort(([a], [b]) => {
      // Push "unassigned" / "no area" to bottom
      if (a === noneLabel && b !== noneLabel) return 1;
      if (b === noneLabel && a !== noneLabel) return -1;
      return a.localeCompare(b);
    });
    const icon = this._groupByMode === "area" ? mdiMapMarkerOutline
      : this._groupByMode === "group" ? mdiFolderOutline
      : this._groupByMode === "object" ? mdiCubeOutline
      : mdiAccountOutline;
    // Windowed like the flat table once the open sections hold
    // VIRTUAL_MIN_ROWS rows. Every section card and its header stay (a few
    // dozen, and their own heights keep every position honest); only the
    // rows inside each card are cut to the scroll window, spacers above and
    // below them. A 160-task list grouped by area drew every row on each
    // return to it (perf 2026-11-02).
    const openRows = sorted.reduce((n, [key, r]) => n + (this._collapsedGroups.has(key) ? 0 : r.length), 0);
    const virtual = openRows >= VIRTUAL_MIN_ROWS;
    this._virtGroups = virtual ? sorted.map(([key, r]) => ({ key, keys: this._collapsedGroups.has(key) ? [] : r.map(rowKey) })) : [];
    const sig = this._virtGroups.map((g) => `${g.key}\u0001${g.keys.join("\u0002")}`).join("\u0003");
    // A new list (filter, sort, data) may need its own few passes to settle.
    if (sig !== this._virtGroupSig) this._virtPasses = 0;
    this._virtGroupSig = sig;
    // Until a pass has measured a section, the first 40 rows from the top.
    let budget = 40;
    this._virtGroupDrawn = this._virtGroups.map((g) => {
      const n = g.keys.length;
      const asked = this._virtGroupWin.get(g.key);
      if (asked) {
        const start = Math.min(asked[0], n);
        return [start, Math.max(start, Math.min(asked[1], n))] as const;
      }
      const end = Math.min(n, budget);
      budget -= end;
      return [0, end] as const;
    });
    this._virtRenderedSig = virtual ? `${this._rowsGeneration}:g:${this._virtGroupDrawn.map((w) => w.join("-")).join(",")}` : "";
    // ONE grid owns the column tracks for every section (each section card
    // and its row block are column subgrids), so the badge/object/name
    // columns line up across sections no matter which badges a section
    // carries — per-section tables started the task name up to 60px apart
    // ("OK"-only vs overdue+ok sections). A <details> can't sit in that
    // chain (Chrome's ::details-content box breaks subgrid), hence the
    // div-based disclosure with its own collapsed state.
    return html`
      <div class="task-table grouped${this._bulkMode ? " bulk" : ""}${virtual ? " virtual" : ""}${this._groupByMode === "object" ? " no-object" : ""}">
        ${this._renderTaskHead()}
        ${virtual ? this._renderVirtSizerRow(rows) : nothing}
        ${sorted.map(([key, taskRows], i) => {
          const open = !this._collapsedGroups.has(key);
          return html`
            <div class="group-section" ?open=${open}>
              <div
                class="group-section-header"
                role="button"
                tabindex="0"
                aria-expanded=${open ? "true" : "false"}
                @click=${() => this._toggleGroup(key)}
                @keydown=${onActivationKey(() => this._toggleGroup(key))}
              >
                <ha-svg-icon .path=${icon}></ha-svg-icon>
                <span>${key}</span>
                <span class="group-section-count">(${taskRows.length})</span>
              </div>
              ${open
                ? html`<div class="group-rows">${virtual
                    ? this._renderGroupWindow(this._virtGroups[i].keys, this._virtGroupDrawn[i], taskRows)
                    : this._renderRows(taskRows)}</div>`
                : nothing}
            </div>
          `;
        })}
      </div>
    `;
  }

  /** One section's drawn rows, between spacers that stand for the rest. */
  private _renderGroupWindow(keys: string[], [start, end]: readonly [number, number], rows: TaskRow[]) {
    const offsets = this._virtGroupHeights.offsets(keys);
    const padTop = offsets[start];
    const padBottom = offsets[keys.length] - offsets[end];
    return html`
      ${padTop > 0 ? html`<div class="virt-spacer" style="height:${padTop}px"></div>` : nothing}
      ${this._renderRows(rows.slice(start, end))}
      ${padBottom > 0 ? html`<div class="virt-spacer" style="height:${padBottom}px"></div>` : nothing}
    `;
  }

  private _toggleGroup(key: string): void {
    const next = new Set(this._collapsedGroups);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this._collapsedGroups = next;
  }

  // (#67) Localised warranty label, shared by the detail meta + table cell.
  private _warrantyLabel(ws: ReturnType<typeof warrantyStatus>, iso: string, L: string): string {
    if (ws.kind === "expired") return t("warranty_expired", L);
    if (ws.kind === "expiring") {
      return t("warranty_expires_in", L).replace("{days}", String(ws.days ?? 0));
    }
    return t("warranty_valid_until", L).replace("{date}", formatDate(iso, L));
  }

  // (#67) Warranty status as a coloured chip in the object detail meta.
  private _renderWarrantyMeta(iso: string, L: string) {
    const ws = warrantyStatus(iso);
    return html`<p class="meta">${t("warranty", L)}:
      <span class="warranty-chip warranty-${ws.kind}">${this._warrantyLabel(ws, iso, L)}</span></p>`;
  }

  /** One dropdown of a filter bar (the dashboard's, the objects view's):
   *  the native select under its small caption, or with the beta UI Home
   *  Assistant's own select carrying the caption as its label. The beta's
   *  filter bars were the one place still on the browser's select. */
  private _filterSelect(label: string, value: string, onChange: (e: Event) => void, options: unknown) {
    const field = selectField({ label, value, onChange }, options);
    return selectIsHa()
      ? html`<div class="filter-field">${field}</div>`
      : html`<label class="filter-field"><span class="filter-label">${label}</span>${field}</label>`;
  }

  private _renderAllObjects() {
    const L = this._lang;
    const isOperator = this._isOperator;
    // (#67) Table mode is desktop-only; narrow viewports always fall back to
    // cards (the table's many columns don't fit a phone).
    const tableMode = this._objectViewMode === "table" && !this.narrow;
    // v2.10.0: how many objects are archived (drives the reveal toggle below).
    const archivedObjCount = this._objects.filter((o) => o.object.archived).length;

    const visible = this._objects.filter((o) => this._showArchived || !o.object.archived);
    // #225: a sub-object sits inside its parent when the parent is in the
    // same list; select mode lists every object on its own, so each can be
    // ticked.
    const arrange = (objs: MaintenanceObjectResponse[]) =>
      this._arrangeObjects(objs, !this._objBulkMode);
    const all = arrange(visible);

    // Group by area for objects view — each area its own tree: a car in the
    // garage sits inside Vehicles only where Vehicles is listed too.
    const groupedByArea = (): Array<[string, MaintenanceObjectResponse[]]> => {
      const map = new Map<string, MaintenanceObjectResponse[]>();
      for (const obj of visible) {
        const key = areaLabel(obj.object.area_id, this.hass?.areas, t("no_area", L));
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(obj);
      }
      return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
    };

    return html`
      <div class="sibling-views">
        <button class="sibling-view-chip" @click=${() => this._showAllParts()}>
          <ha-icon icon="mdi:package-variant-closed"></ha-icon> ${t("all_parts", L)}
        </button>
        <button class="sibling-view-chip" data-view="all_areas" @click=${() => this._showAllAreas()}>
          <ha-icon icon="mdi:floor-plan"></ha-icon> ${t("all_areas", L)}
        </button>
      </div>
      <div class="filter-bar">
        ${this._filterSelect(t("sort_label", L), this._objectSortMode, (e: Event) => {
              this._objectSortMode = (e.target as HTMLSelectElement).value as ObjectSortMode;
              try { lsSet(LS_KEYS.objectSort, this._objectSortMode); } catch { /* private mode */ }
              // A pick here is the sort the user wants now: the table's column sort steps back.
              this._setObjTableSort(null);
            }, html`
            <option value="alphabetical" ?selected=${this._objectSortMode === "alphabetical"}>${t("sort_alphabetical", L)}</option>
            <option value="due_soonest" ?selected=${this._objectSortMode === "due_soonest"}>${t("sort_due_soonest", L)}</option>
            <option value="task_count" ?selected=${this._objectSortMode === "task_count"}>${t("sort_task_count", L)}</option>
        `)}
        ${!this.narrow ? html`
          <div class="view-toggle" role="group" aria-label="${t("view_mode_label", L)}">
            <button
              class="view-toggle-btn${!tableMode ? ' active' : ''}"
              title="${t("view_cards", L)}"
              @click=${() => this._setObjectViewMode("cards")}
            ><ha-icon icon="mdi:view-grid-outline"></ha-icon></button>
            <button
              class="view-toggle-btn${tableMode ? ' active' : ''}"
              title="${t("view_table", L)}"
              @click=${() => this._setObjectViewMode("table")}
            ><ha-icon icon="mdi:table"></ha-icon></button>
          </div>
        ` : nothing}
        ${!tableMode ? html`
        ${this._filterSelect(t("group_by_label", L), this._groupByMode, (e: Event) => {
              this._groupByMode = (e.target as HTMLSelectElement).value as GroupByMode;
              try { lsSet(LS_KEYS.groupBy, this._groupByMode); } catch { /* private mode */ }
            }, html`
            <option value="none" ?selected=${this._groupByMode === "none"}>${t("groupby_none", L)}</option>
            <option value="area" ?selected=${this._groupByMode === "area"}>${t("groupby_area", L)}</option>
        `)}
        ` : nothing}
        ${!isOperator ? html`
          <ha-button
            @click=${() => this._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openCreate())}
          >
            ${t("new_object", L)}
          </ha-button>
        ` : nothing}
        <ha-button appearance="plain" @click=${() => this._exportObjectsCsv()}>
          <ha-icon icon="mdi:file-delimited-outline"></ha-icon> ${t("settings_export_csv", L)}
        </ha-button>
        ${!isOperator ? html`
          <ha-button appearance="plain" class="bulk-toggle obj-bulk-toggle ${this._objBulkMode ? "active" : ""}" @click=${() => this._toggleObjBulkMode()}>
            <ha-icon icon="mdi:checkbox-multiple-marked-outline"></ha-icon>
            ${this._objBulkMode ? t("cancel", L) : t("bulk_select", L)}
          </ha-button>
        ` : nothing}
        ${archivedObjCount > 0 ? html`
          <ha-button
            class="archived-toggle ${this._showArchived ? "active" : ""}"
            @click=${() => { this._showArchived = !this._showArchived; }}
          >
            <ha-icon icon="mdi:archive-outline"></ha-icon>
            ${this._showArchived ? t("hide_archived", L) : `${t("show_archived", L)} (${archivedObjCount})`}
          </ha-button>
        ` : nothing}
      </div>
      ${this._objBulkMode ? this._renderObjBulkBar(all.roots, L) : nothing}
      ${tableMode
        ? this._renderObjectsTable(all)
        : this._groupByMode === "area"
        ? html`
          ${groupedByArea().map(([area, objs]) => {
            const tree = arrange(objs);
            return html`
            ${collapsible({
              cls: "group-section",
              open: true,
              headerCls: "group-section-header",
              header: html`
                <ha-icon icon="mdi:map-marker-outline"></ha-icon>
                <span>${area}</span>
                <span class="group-section-count">(${objs.length})</span>`,
            }, html`
              <div class="objects-grid">${tree.roots.map((o) => this._renderObjectCard(o, tree))}</div>
            `)}
          `;
          })}
        `
        : html`<div class="objects-grid">${all.roots.map((o) => this._renderObjectCard(o, all))}</div>`}
    `;
  }

  /** #225: `objs` as a sorted tree (`nest` false: every object at the top
   *  level). A parent sorts by what is inside it too: Vehicles holding the
   *  overdue car comes first when sorted by due date. */
  private _arrangeObjects(objs: MaintenanceObjectResponse[], nest = true): ObjectTree {
    const tree: ObjectTree = nest ? buildObjectTree(objs) : { roots: [...objs], children: new Map() };
    const byName = (a: MaintenanceObjectResponse, b: MaintenanceObjectResponse) => a.object.name.localeCompare(b.object.name);
    if (this._objectSortMode === "alphabetical") {
      sortTree(tree, byName);
      return tree;
    }
    const key = new Map<string, number>();
    for (const o of objs) {
      const below = subtreeOf(tree, o);
      if (this._objectSortMode === "task_count") {
        key.set(o.entry_id, below.reduce((n, x) => n + x.tasks.length, 0));
      } else {
        // due_soonest: the soonest due date anywhere inside.
        let m = Infinity;
        for (const x of below) {
          for (const tk of x.tasks) {
            const d = tk.days_until_due;
            if (d !== null && d !== undefined && d < m) m = d;
          }
        }
        key.set(o.entry_id, m);
      }
    }
    const k = (o: MaintenanceObjectResponse) => key.get(o.entry_id) ?? 0;
    sortTree(tree, this._objectSortMode === "task_count"
      ? (a, b) => k(b) - k(a) || byName(a, b)
      : (a, b) => k(a) - k(b) || byName(a, b));
    return tree;
  }

  /** One object card — the All-objects grid and an object page's
   *  sub-objects. #225: the objects inside it are chips that open them; it
   *  is marked overdue when anything inside it is. */
  private _renderObjectCard(obj: MaintenanceObjectResponse, tree: ObjectTree) {
    const L = this._lang;
    const kids = tree.children.get(obj.entry_id) ?? [];
    const isOverdue = (o: MaintenanceObjectResponse) => o.tasks.some((tk) => isUrgentStatus(tk.status));
    const overdueInside = (o: MaintenanceObjectResponse) => subtreeOf(tree, o).some(isOverdue);
    const overdue = overdueInside(obj);
    // Select mode belongs to the All-objects view, not an object page.
    const bulk = this._objBulkMode && this._view === "all_objects";
    return html`
      <div class="object-card${overdue ? ' object-card-overdue' : ''}${bulk ? ' selectable' : ''}${bulk && this._objBulkSelected.has(obj.entry_id) ? ' bulk-selected' : ''}"
        data-entry-id=${obj.entry_id}
        @click=${() => (bulk ? this._toggleObjBulk(obj.entry_id) : this._showObject(obj.entry_id))}>
        ${bulk
          ? html`<label class="obj-bulk-check bulk-check" @click=${(e: Event) => e.stopPropagation()}>
              <input type="checkbox" .checked=${this._objBulkSelected.has(obj.entry_id)} @change=${() => this._toggleObjBulk(obj.entry_id)} />
            </label>`
          : nothing}
        ${overdue ? html`<span class="overdue-dot" title="${t("has_overdue", L)}"></span>` : nothing}
        <div class="object-card-header">
          <span class="object-card-name">${this._objRef(obj.object)}${obj.object.name}</span>
          ${obj.object.paused
            ? html`<span class="paused-badge" title="${t("object_paused_badge", L)}${obj.object.paused_until ? ` — ${formatDate(obj.object.paused_until, L)}` : ""}">
                <ha-icon icon="mdi:pause-circle-outline"></ha-icon>
              </span>`
            : nothing}
          ${obj.object.document_count
            ? html`<span class="doc-badge" title="${docBadgeTitle(obj.object.document_count, L)}">
                <ha-icon icon="mdi:paperclip"></ha-icon>${obj.object.document_count}
              </span>`
            : nothing}
          <span class="object-card-count">${kids.length && !obj.tasks.length
            ? countText("sub_objects_count", "sub_objects_count_one", kids.length, L)
            : countText("templates_task_count", "templates_task_count_one", obj.tasks.length, L)}</span>
        </div>
        ${obj.object.manufacturer || obj.object.model
          ? html`<div class="object-card-meta">${[obj.object.manufacturer, obj.object.model].filter(Boolean).join(" ")}</div>`
          : nothing}
        ${kids.length
          ? html`<div class="object-card-children" aria-label=${t("sub_objects", L)}>
              ${kids.map((k) => {
                const inside = tree.children.get(k.entry_id)?.length ?? 0;
                return html`<button class="object-child-chip${overdueInside(k) ? " overdue" : ""}"
                  data-entry-id=${k.entry_id}
                  title=${overdueInside(k) ? `${k.object.name}: ${t("has_overdue", L)}` : k.object.name}
                  @click=${(e: Event) => { e.stopPropagation(); this._showObject(k.entry_id); }}
                  ><span class="object-child-name">${k.object.name}</span>${inside ? html`<span class="object-child-count">${inside}</span>` : nothing}</button>`;
              })}
            </div>`
          : obj.tasks.length === 0
          ? html`<div class="object-card-empty">${t("no_tasks_yet", L)}</div>`
          : nothing}
      </div>
    `;
  }

  private _setObjectViewMode(mode: "cards" | "table"): void {
    this._objectViewMode = mode;
    try { lsSet(LS_KEYS.objectView, mode); } catch { /* private mode */ }
  }

  // ── #130: instance-wide parts overview ────────────────────────────────────

  private _renderAllParts() {
    const L = this._lang;
    const all = this._allParts;
    const found = all ? this._searchAllParts(all) : null;
    const rows = found ? found.rows : null;
    // The table needs the panel's width. A phone or a tight panel gets the
    // list of the parts card: its rows fit, and a form opens below its row
    // (in the table's stock cell the Bought form ended outside the screen).
    const asList = this.narrow || this.tight;
    return html`
      <div class="sibling-views">
        <button class="sibling-view-chip" @click=${() => this._showAllObjects()}>
          <ha-icon icon="mdi:devices"></ha-icon> ${t("all_objects", L)}
        </button>
        <button class="sibling-view-chip" data-view="all_areas" @click=${() => this._showAllAreas()}>
          <ha-icon icon="mdi:floor-plan"></ha-icon> ${t("all_areas", L)}
        </button>
      </div>
      <div class="filter-bar parts-filter-bar">
        <label class="parts-find">
          <ha-icon icon="mdi:barcode-scan"></ha-icon>
          <input
            type="search"
            class="search-input parts-find-input"
            enterkeyhint="search"
            autocomplete="off"
            aria-label=${t("parts_find_placeholder", L)}
            placeholder=${t("parts_find_placeholder", L)}
            .value=${this._partsQuery}
            @input=${(e: Event) => { this._partsQuery = (e.target as HTMLInputElement).value; this._partsCodeTarget = ""; this._partsForm = null; }}
            @keydown=${(e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void this._onPartsFind(); } }}
          />
        </label>
        <ha-button appearance="plain" @click=${() => this._exportPartsCsv()}>
          <ha-icon icon="mdi:file-delimited-outline"></ha-icon> ${t("settings_export_csv", L)}
        </ha-button>
      </div>
      ${this._renderPartsCodeUnknown(found, L)}
      ${rows === null || all === null
        ? html`<div class="empty-state">…</div>`
        : all.length === 0
        ? html`<div class="empty-state">${t("parts_section", L)}: 0</div>`
        : rows.length === 0
        ? (found?.code ? nothing : html`<div class="empty-state">${t("parts_find_none", L)}</div>`)
        : asList
        ? html`<maintenance-parts-list
            class="all-parts-list"
            linked
            .hass=${this.hass}
            .rows=${rows}
            .form=${this._isOperator ? null : this._partsForm}
            @part-form-changed=${(e: CustomEvent<OpenPartForm | null>) => (this._partsForm = e.detail)}
            @part-open=${(e: CustomEvent<{ entryId: string }>) => this._showObject(e.detail.entryId)}
            @parts-changed=${(e: CustomEvent<{ bought: boolean }>) => this._afterPartBooked(e.detail.bought)}
          ></maintenance-parts-list>`
        : this._renderAllPartsTable(rows, L)}
    `;
  }

  /** The table of a wide panel. A part's two actions have a column of their
   *  own beside the stock they change, so they stand under each other in
   *  every row; the form opens in a row of its own below the part. Both sat
   *  in the stock cell, behind an amount and a date of any width. */
  private _renderAllPartsTable(rows: PartsOverviewRow[], L: string) {
    const currency = this._currencySymbol;
    const write = !this._isOperator;
    return html`
      <div class="objects-table-wrap">
        <table class="objects-table all-parts-table">
          <thead>
            <tr>
              <th>${t("part_name", L)}</th>
              <th>${t("part_stock", L)}</th>
              ${write ? html`<th class="ap-actions" aria-label=${t("actions", L)}></th>` : nothing}
              <th>${t("part_reorder_threshold", L)}</th>
              <th>${t("part_cost", L)}</th>
              <th>${t("part_storage_location", L)}</th>
              <th>${t("parts_used_by", L)}</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((row) => {
              const key = `${row.entry_id}|${row.part_id}`;
              const open = write && this._partsForm?.key === key ? this._partsForm.kind : null;
              const chip = row.stock !== null ? renderExpiryChip(row.batches, row.unit, L) : nothing;
              return html`
                <tr class="objects-table-row ${open ? "ap-open" : ""}" data-part=${key} @click=${() => this._showObject(row.entry_id)}>
                  <td class="ap-name">
                    <span class="objects-table-name">${this._objRef(this._getObject(row.entry_id)?.object)}${row.name}</span>
                    ${row.low
                      ? html`<ha-icon class="part-low-icon" icon="mdi:cart-arrow-down"
                          title="${t("part_reorder_threshold", L)}: ${row.reorder_threshold}"></ha-icon>`
                      : nothing}
                    ${row.object_name || chip !== nothing
                      ? html`<span class="ap-meta">${row.object_name ? html`<span class="ap-object">${row.object_name}</span>` : nothing}${chip}</span>`
                      : nothing}
                  </td>
                  <td class="all-parts-stock">${row.stock !== null ? formatQty(row.stock, row.unit, L) : "—"}</td>
                  ${write
                    ? html`<td class="ap-actions"
                        @click=${(e: Event) => e.stopPropagation()}
                        @part-form-open=${(e: CustomEvent<PartFormOpenDetail>) => this._togglePartsForm(key, e.detail.kind)}>
                        <span class="ap-actions-inner">${this._renderAllPartsUse(row, open === "use")}${this._renderAllPartsBought(row, open === "buy")}</span>
                      </td>`
                    : nothing}
                  <td>${row.reorder_threshold ?? "—"}</td>
                  <td>${row.cost != null
                    ? row.package_size
                      ? `${formatCost(row.cost, currency, L)} / ${formatQty(row.package_size, row.unit ?? undefined, L)}`
                      : formatCost(row.cost, currency, L)
                    : "—"}</td>
                  <td class="ap-storage">${row.storage_location || "—"}</td>
                  <td class="ap-used">
                    ${row.consumers.length === 0
                      ? "—"
                      : row.consumers.map((c) => html`
                          <span
                            class="part-consumer-chip${c.pooled ? " pooled" : ""}"
                            title=${`${c.object_name ?? ""}: ${c.task_name ?? c.task_id} (×${c.quantity})`}
                          >${c.pooled ? `${c.object_name} · ` : ""}${c.task_name ?? c.task_id}</span>
                        `)}
                  </td>
                </tr>
                ${!open
                  ? nothing
                  : open !== "uncounted"
                  ? html`<tr class="ap-form-row" data-form-for=${key}>
                      <td colspan="7">${this._renderAllPartsForm(row, open)}</td>
                    </tr>`
                  // A barcode and Enter on a part whose stock is not counted:
                  // no form, the sentence that says why (U10-7). Only while
                  // that is true.
                  : typeof row.stock === "number"
                  ? nothing
                  : html`<tr class="ap-form-row ap-not-counted" data-note-for=${key}>
                      <td colspan="7"><span role="status" style="font-size:13px;color:var(--secondary-text-color)">${t("parts_code_not_counted", L)}</span></td>
                    </tr>`}
              `;
            })}
          </tbody>
        </table>
      </div>
    `;
  }

  /** A pill of the actions column: the form it asks for opens below the
   *  row, and the same pill closes it again. */
  private _togglePartsForm(key: string, kind: PartFormKind): void {
    const same = this._partsForm?.key === key && this._partsForm.kind === kind;
    this._partsForm = same ? null : { key, kind };
    if (!same) this._revealPartsForm();
  }

  /** The form of the table is closed: the focus goes back to its pill
   *  (not after a barcode's purchase, when the find field takes it). */
  private _closePartsForm(only: OpenPartForm, refocus = true): void {
    const was = this._partsForm;
    // A form closes its own row: a booking that comes back after another
    // part's form was opened leaves that one alone.
    if (!was || was.key !== only.key || was.kind !== only.kind) return;
    this._partsForm = null;
    if (!refocus) return;
    void this.updateComplete.then(() => {
      const row = [...(this.shadowRoot?.querySelectorAll<HTMLElement>(".all-parts-table tr[data-part]") ?? [])].find((r) => r.dataset.part === was.key);
      row?.querySelector<HTMLElement>(was.kind === "buy" ? "td.ap-actions ms-part-purchase" : "td.ap-actions ms-part-use")?.focus();
    });
  }

  private _revealPartsForm(): void {
    void this.updateComplete.then(() =>
      this.shadowRoot?.querySelector(".ap-form-row")?.scrollIntoView({ block: "nearest" }),
    );
  }

  /** #226: some of a part used outside a task, right where its stock is
   *  read — the washer fluid on the garage shelf topped up in either car. */
  private _renderAllPartsUse(row: PartsOverviewRow, current: boolean) {
    if (!(typeof row.stock === "number" && row.stock > 0)) return nothing;
    return html`<ms-part-use
      ?current=${current}
      .hass=${this.hass}
      .entryId=${row.entry_id}
      .sparePart=${{ id: row.part_id, unit: row.unit ?? undefined, package_size: row.package_size ?? undefined }}
    ></ms-part-use>`;
  }

  /** #238: a purchase beside the stock it goes into. */
  private _renderAllPartsBought(row: PartsOverviewRow, current: boolean) {
    if (typeof row.stock !== "number") return nothing;
    return html`<ms-part-purchase
      ?current=${current}
      .hass=${this.hass}
      .entryId=${row.entry_id}
      .sparePart=${this._purchasablePart(row)}
    ></ms-part-purchase>`;
  }

  private _purchasablePart(row: PartsOverviewRow) {
    return {
      id: row.part_id, unit: row.unit ?? undefined, package_size: row.package_size ?? undefined,
      // A part on order: what was ordered, as on the object's own page
      // (bug audit 2026-11-14, S9-2).
      cost: row.cost ?? undefined, restock_quantity: row.on_order?.quantity ?? row.restock_quantity ?? undefined,
      shelf_life_days: row.shelf_life_days ?? undefined, reuse: row.reuse ?? undefined,
    };
  }

  /** The open form of a part, in the row below it. Keyed: another part's
   *  form starts from that part's amounts, not from what was typed before. */
  private _renderAllPartsForm(row: PartsOverviewRow, kind: PartFormKind) {
    const fleet = !!this._getObject(row.entry_id)?.object.battery_fleet;
    const onUse = partCostMode(row, this._partsCostMode, fleet) === "use";
    const mine: OpenPartForm = { key: `${row.entry_id}|${row.part_id}`, kind };
    return keyed(
      `${row.entry_id}|${row.part_id}|${kind}`,
      kind === "buy"
        ? html`<ms-part-purchase
            form-only
            .hass=${this.hass}
            .entryId=${row.entry_id}
            .sparePart=${this._purchasablePart(row)}
            .currencySymbol=${this._currencySymbol}
            ?onUse=${onUse}
            @part-bought=${() => this._afterPartBooked(true, mine)}
            @part-form-close=${() => this._closePartsForm(mine)}
          ></ms-part-purchase>`
        : html`<ms-part-use
            form-only
            .hass=${this.hass}
            .entryId=${row.entry_id}
            .sparePart=${{ id: row.part_id, unit: row.unit ?? undefined, package_size: row.package_size ?? undefined }}
            ?notBooked=${onUse}
            @part-used=${() => this._afterPartBooked(false, mine)}
            @part-form-close=${() => this._closePartsForm(mine)}
          ></ms-part-use>`,
    );
  }

  // ── #294: find a part by its name or barcode ──────────────────────────────

  private _searchAllParts(all: PartsOverviewRow[]): PartSearch<PartsOverviewRow> {
    return searchParts(all, this._partsQuery, (row) => [row.name, row.object_name, row.mpn, row.vendor, row.storage_location]);
  }

  /** Enter in the find field; a handheld scanner sends it after the digits.
   *  A barcode that exactly one part carries opens that part's "Bought" with
   *  the amount selected, so the number bought is all that is typed.
   *
   *  Not for a part whose stock is not counted: no pill offers "Bought" for
   *  it, and the purchase started the count at what was bought (ten on the
   *  shelf, two booked, a stock of 2 with its low mark and buy reminder).
   *  The line below the part says why nothing opens (bug review 2026-12-05,
   *  U10-7). */
  private async _onPartsFind(): Promise<void> {
    const all = this._allParts;
    if (!all || this._isOperator) return;
    const found = this._searchAllParts(all);
    if (!found.code || found.rows.length !== 1) return;
    const row = found.rows[0];
    // The table shows the form in a row below the part, the list of a
    // narrow panel on a line below it: one state for both.
    this._partsForm = { key: `${row.entry_id}|${row.part_id}`, kind: typeof row.stock === "number" ? "buy" : "uncounted" };
    this._revealPartsForm();
  }

  /** After a booking the form is gone and the counts are read again. A
   *  purchase found by barcode leaves the field empty and focused: the next
   *  thing can be scanned. */
  private _afterPartBooked(bought: boolean, only: OpenPartForm | null = null): void {
    const byBarcode = bought && !!cleanGtin(this._partsQuery);
    // The table's form closes here; the list of a narrow panel closed its
    // own and said so (part-form-changed).
    if (only) this._closePartsForm(only, !byBarcode);
    if (byBarcode) {
      this._partsQuery = "";
      void this.updateComplete.then(() => this.shadowRoot?.querySelector<HTMLInputElement>(".parts-find-input")?.focus());
    }
    void this._loadAllParts();
    void this._loadData();
  }

  /** A barcode no part carries yet: say so, and let whoever may edit parts
   *  add it to one (another brand of the same thing). */
  private _renderPartsCodeUnknown(found: PartSearch<PartsOverviewRow> | null, L: string) {
    if (!found?.code || found.rows.length > 0) return nothing;
    const all = this._allParts ?? [];
    const code = found.code;
    return html`
      <div class="parts-code-unknown" role="status">
        <ha-icon icon="mdi:barcode-off"></ha-icon>
        <div class="parts-code-unknown-body">
          <span class="parts-code-unknown-text">${t("parts_code_unknown", L).replace("{code}", code)}</span>
          ${this._isOperator || all.length === 0 ? nothing : html`
            <div class="parts-code-add-row">
              <select class="parts-code-target" aria-label=${t("parts_code_choose", L)}
                @change=${(e: Event) => { this._partsCodeTarget = (e.target as HTMLSelectElement).value; }}>
                <option value="" ?selected=${!this._partsCodeTarget}>${t("parts_code_choose", L)}</option>
                ${all.map((row) => {
                  const key = `${row.entry_id}|${row.part_id}`;
                  return html`<option value=${key} ?selected=${this._partsCodeTarget === key}>${row.name}${row.object_name ? ` · ${row.object_name}` : ""}</option>`;
                })}
              </select>
              <ha-button appearance="filled" class="parts-code-add" .disabled=${!this._partsCodeTarget}
                @click=${() => void this._addPartCode(code)}>${t("parts_code_add", L)}</ha-button>
            </div>`}
        </div>
      </div>`;
  }

  private async _addPartCode(code: string): Promise<void> {
    const row = (this._allParts ?? []).find((r) => `${r.entry_id}|${r.part_id}` === this._partsCodeTarget);
    if (!row) return;
    const ok = await runWs(
      this,
      { type: "maintenance_supporter/part/update", entry_id: row.entry_id, part_id: row.part_id, name: row.name, alt_gtins: [...(row.alt_gtins ?? []), code] },
      { lang: this._lang, onError: (m) => this._showToast(m) },
    );
    if (ok === undefined) return;
    this._partsCodeTarget = "";
    // The barcode finds its part now: straight on to the purchase.
    this._partsFindPending = true;
    await this._loadAllParts();
    void this._loadData();
  }

  // ── #191: areas ──────────────────────────────────────────────────────────

  private _renderAllAreas() {
    const L = this._lang;
    this._ensureAreaUi();
    return html`
      <div class="sibling-views">
        <button class="sibling-view-chip" @click=${() => this._showAllObjects()}>
          <ha-icon icon="mdi:devices"></ha-icon> ${t("all_objects", L)}
        </button>
        <button class="sibling-view-chip" @click=${() => this._showAllParts()}>
          <ha-icon icon="mdi:package-variant-closed"></ha-icon> ${t("all_parts", L)}
        </button>
      </div>
      <maintenance-areas-view
        .hass=${this.hass}
        .objects=${this._objects}
        .showArchived=${this._showArchived}
        .currencySymbol=${this._currencySymbol}
        @open-area=${(e: CustomEvent<{ areaKey: string }>) => this._showArea(e.detail.areaKey)}
        @archived-toggle=${() => { this._showArchived = !this._showArchived; }}
      ></maintenance-areas-view>
    `;
  }

  private _renderArea() {
    if (!this._selectedAreaId) return nothing;
    const L = this._lang;
    this._ensureAreaUi();
    return html`
      <maintenance-area-view
        .hass=${this.hass}
        .areaKey=${this._selectedAreaId}
        .objects=${this._objects}
        .showArchived=${this._showArchived}
        .currencySymbol=${this._currencySymbol}
        .userName=${(id: string) => this._userService?.getUserName(id) ?? null}
        @open-object=${(e: CustomEvent<{ entryId: string }>) => this._showObject(e.detail.entryId)}
        @open-task=${(e: CustomEvent<{ entryId: string; taskId: string }>) => this._showTask(e.detail.entryId, e.detail.taskId)}
      ></maintenance-area-view>
    `;
  }

  /** Client-side CSV of the loaded overview rows (the objects table's CSV is
   *  server-built; the parts rows are already fully materialized here). */
  private _exportPartsCsv(): void {
    const rows = this._allParts || [];
    const esc = (v: unknown): string => {
      const s = v == null ? "" : String(v);
      return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = ["name", "object", "stock", "unit", "reorder_threshold", "unit_cost", "storage_location", "vendor", "used_by"];
    const lines = [header.join(",")];
    for (const row of rows) {
      lines.push([
        esc(row.name),
        esc(row.object_name),
        esc(row.stock),
        esc(row.unit),
        esc(row.reorder_threshold),
        esc(row.cost),
        esc(row.storage_location),
        esc(row.vendor),
        esc(row.consumers.map((c) => `${c.object_name ?? ""}/${c.task_name ?? c.task_id}×${c.quantity}`).join(" | ")),
      ].join(","));
    }
    const ts = haToday();
    downloadTextFile(lines.join("\n"), `maintenance_parts_${ts}.csv`, "text/csv;charset=utf-8");
  }

  // (#67 / Phase 3) Download all objects as a one-row-per-object CSV.
  private async _exportObjectsCsv(): Promise<void> {
    const result = await runWs<{ csv: string }>(this, { type: "maintenance_supporter/objects/csv" }, { onError: (m) => this._showToast(m) });
    if (!result) return;
    const ts = haToday();
    downloadTextFile(result.csv, `maintenance_objects_${ts}.csv`, "text/csv;charset=utf-8");
  }

  // (#67) Tabular All-Objects view honouring the configured columns. Desktop
  // only — the caller falls back to cards on narrow viewports. #225: drawn as
  // a tree, a parent's rows folded until it is opened (remembered per
  // browser).
  private _renderObjectsTable(tree: ObjectTree) {
    const L = this._lang;
    const cols = this._objectsTableColumns;
    const sort = this._objTableSort;
    if (sort) sortTree(tree, this._objColumnCompare(sort.key, sort.dir));
    const rows = treeRows(tree, (id) => this._objTreeOpen.has(id));
    // With a tree in the table, names without a chevron line up behind a
    // spacer where it would sit.
    const align = tree.children.size > 0;
    return html`
      <div class="objects-table-wrap">
        <table class="objects-table">
          <thead>
            <tr>
              ${this._objBulkMode ? html`<th class="oc-bulk"></th>` : nothing}
              ${cols.map((key) => {
                const def = OBJECT_COLUMNS.find((c) => c.key === key);
                // The actions column header stays blank (icon-only cells).
                if (!def || def.key === "actions") return html`<th class="oc-${key}"></th>`;
                // Every other header sorts by its column, as the areas table
                // does; a second tap turns the order round.
                const active = sort?.key === key;
                return html`<th class="oc-${key}" aria-sort=${active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none"}>
                  <button class="area-sort ${active ? "active" : ""}" title=${t("sort_label", L)} @click=${() => this._setObjTableSort(key)}>
                    ${t(def.labelKey, L)}
                    ${active ? html`<ha-icon icon=${sort!.dir === "asc" ? "mdi:arrow-up" : "mdi:arrow-down"}></ha-icon>` : nothing}
                  </button>
                </th>`;
              })}
            </tr>
          </thead>
          <tbody>
            ${rows.map(({ obj, depth }) => html`
              <tr class="objects-table-row${this._objBulkMode && this._objBulkSelected.has(obj.entry_id) ? ' bulk-selected' : ''}${depth ? ' sub-object-row' : ''}"
                data-entry-id=${obj.entry_id}
                @click=${() => (this._objBulkMode ? this._toggleObjBulk(obj.entry_id) : this._showObject(obj.entry_id))}>
                ${this._objBulkMode
                  ? html`<td class="oc-bulk"><input type="checkbox" .checked=${this._objBulkSelected.has(obj.entry_id)}
                      @click=${(e: Event) => e.stopPropagation()} @change=${() => this._toggleObjBulk(obj.entry_id)} /></td>`
                  : nothing}
                ${cols.map((key) => key === "name"
                  ? this._renderObjectNameCell(obj, L, depth, tree.children.get(obj.entry_id)?.length ?? 0, align)
                  : this._renderObjectCell(key, obj, L))}
              </tr>
            `)}
          </tbody>
        </table>
      </div>
    `;
  }

  /** Sort the objects table by a column (null: back to the Sort dropdown's
   *  order). The same column again turns the order round; a new one starts
   *  ascending, the task count with the most first. */
  private _setObjTableSort(key: string | null): void {
    const cur = this._objTableSort;
    this._objTableSort = key === null
      ? null
      : cur?.key === key
      ? { key, dir: cur.dir === "asc" ? "desc" : "asc" }
      : { key, dir: key === "task_count" ? "desc" : "asc" };
    const s = this._objTableSort;
    lsSet(LS_KEYS.objectTableSort, s ? `${s.key}:${s.dir}` : "");
  }

  /** What the objects table sorts a column by: the value its cell shows
   *  (null for an empty cell, which sorts last either way). */
  private _objColumnValue(key: string, obj: MaintenanceObjectResponse): string | number | null {
    const o = obj.object;
    switch (key) {
      case "name": return o.name;
      case "ref_no": return objectRef(o) || null;
      case "area_id": return o.area_id ? areaLabel(o.area_id, this.hass?.areas, "") || null : null;
      case "documentation_url": return isSafeLink(o.documentation_url) || (o.manual_docs || []).length ? 1 : null;
      case "notes": return notesPlainText(o.notes) || null;
      case "task_count": return obj.tasks.length;
      default: {
        const v = (o as unknown as Record<string, unknown>)[key];
        return typeof v === "string" && v.trim() ? v : null;
      }
    }
  }

  private _objColumnCompare(key: string, dir: "asc" | "desc"): (a: MaintenanceObjectResponse, b: MaintenanceObjectResponse) => number {
    const sign = dir === "asc" ? 1 : -1;
    const byName = (a: MaintenanceObjectResponse, b: MaintenanceObjectResponse) => a.object.name.localeCompare(b.object.name, this._lang);
    return (a, b) => {
      const va = this._objColumnValue(key, a);
      const vb = this._objColumnValue(key, b);
      if (va === null || vb === null) return va === vb ? byName(a, b) : va === null ? 1 : -1;
      const c = typeof va === "number" && typeof vb === "number"
        ? va - vb
        : String(va).localeCompare(String(vb), this._lang, { numeric: true, sensitivity: "base" });
      return c * sign || byName(a, b);
    };
  }

  /** The table's name cell — #225: indented by its depth, with a chevron
   *  that opens or folds the objects inside it. */
  private _renderObjectNameCell(obj: MaintenanceObjectResponse, L: string, depth = 0, kids = 0, align = false) {
    const o = obj.object;
    const open = this._objTreeOpen.has(obj.entry_id);
    const label = open ? t("sub_objects_hide", L) : t("sub_objects_show", L);
    return html`<td class="oc-name" style=${depth ? `padding-left: ${12 + depth * 22}px` : ""}>
      ${kids
        ? html`<button class="object-tree-toggle" type="button" aria-expanded=${open ? "true" : "false"}
            aria-label=${label} title=${label}
            @click=${(e: Event) => { e.stopPropagation(); this._toggleObjTree(obj.entry_id); }}
            ><ha-icon icon=${open ? "mdi:chevron-down" : "mdi:chevron-right"}></ha-icon></button>`
        : align ? html`<span class="object-tree-spacer"></span>` : nothing}
      <span class="objects-table-name">${this._objRef(o)}${o.name}</span>
      ${kids && !open ? html`<span class="object-tree-count" title=${t("sub_objects", L)}>${kids}</span>` : nothing}
      ${o.document_count
        ? html`<span class="doc-badge" title="${docBadgeTitle(o.document_count, L)}">
            <ha-icon icon="mdi:paperclip"></ha-icon>${o.document_count}
          </span>`
        : nothing}
    </td>`;
  }

  private _toggleObjTree(entryId: string): void {
    const next = new Set(this._objTreeOpen);
    if (next.has(entryId)) next.delete(entryId);
    else next.add(entryId);
    this._objTreeOpen = next;
    lsSet(LS_KEYS.objectTreeOpen, JSON.stringify([...next]));
  }

  private _renderObjectCell(key: string, obj: MaintenanceObjectResponse, L: string) {
    const o = obj.object;
    switch (key) {
      case "name":
        return this._renderObjectNameCell(obj, L);
      case "manufacturer":
        return html`<td class="oc-manufacturer">${o.manufacturer || "—"}</td>`;
      case "model":
        return html`<td class="oc-model">${o.model || "—"}</td>`;
      case "serial_number":
        return html`<td class="oc-serial_number">${o.serial_number || "—"}</td>`;
      case "installation_date":
        return html`<td class="oc-installation_date">${o.installation_date ? formatDate(o.installation_date, L) : "—"}</td>`;
      case "warranty_expiry":
        return html`<td class="oc-warranty_expiry">${this._renderWarrantyCell(o.warranty_expiry, L)}</td>`;
      case "area_id": {
        const area = areaLabel(o.area_id, this.hass?.areas, "—");
        return html`<td class="oc-area_id">${area}</td>`;
      }
      case "documentation_url": {
        // Fallback: an UPLOADED manual (category "manual") is the object's
        // manual just as much as the legacy URL field — an object with its
        // handbook attached must not render "—" here (prod: Easee vs Epson).
        const manualDoc = (o.manual_docs || [])[0];
        return html`<td class="oc-documentation_url">${
          isSafeLink(o.documentation_url)
            ? html`<a href=${o.documentation_url} target="_blank" rel="noopener noreferrer"
                @click=${(e: Event) => e.stopPropagation()}><ha-icon icon="mdi:file-document-outline"></ha-icon></a>`
            : manualDoc
              ? html`<a href="#" title=${manualDoc.title}
                  @click=${(e: Event) => { e.preventDefault(); e.stopPropagation(); this._openManualDoc(manualDoc); }}
                  ><ha-icon icon="mdi:file-document-outline"></ha-icon></a>`
              : "—"
        }</td>`;
      }
      case "notes": {
        // One line: the notes' text without their markdown (the object page
        // renders it).
        const plain = notesPlainText(o.notes);
        return html`<td class="oc-notes" title=${plain}>${plain || "—"}</td>`;
      }
      case "task_count":
        return html`<td class="oc-task_count">${obj.tasks.length}</td>`;
      case "ref_no":
        return html`<td class="oc-ref_no">${objectRef(o) ? `#${objectRef(o)}` : "—"}</td>`;
      case "actions":
        return html`<td class="oc-actions">
          <button type="button" class="row-icon-btn obj-table-qr" title="${t("qr_code", L)}" aria-label=${t("qr_code", L)}
            @click=${(e: Event) => { e.stopPropagation(); this._openQrForObject(obj.entry_id, o.name); }}><ha-svg-icon .path=${mdiQrcode}></ha-svg-icon></button>
        </td>`;
      default:
        return html`<td></td>`;
    }
  }

  // Warranty chip for a table cell — like _renderWarrantyMeta but renders an
  // em-dash placeholder when the object has no warranty date.
  private _renderWarrantyCell(iso: string | null | undefined, L: string) {
    const ws = warrantyStatus(iso);
    if (ws.kind === "none") return html`<span class="warranty-none">—</span>`;
    return html`<span class="warranty-chip warranty-${ws.kind}">${this._warrantyLabel(ws, iso as string, L)}</span>`;
  }

  private async _onSettingsChanged(): Promise<void> {
    await this._loadData();
  }

  private _renderGroupsSection() {
    if (!this._features.groups) return nothing;
    const entries = Object.entries(this._groups);
    const L = this._lang;

    return html`
      <div class="groups-section">
        <div class="groups-header">
          <h3>${t("groups", L)}</h3>
          <ha-button appearance="plain" @click=${() => this._openGroupCreate()}>
            ${t("new_group", L)}
          </ha-button>
        </div>
        ${entries.length === 0
          ? html`<div class="hint">${t("no_groups", L)}</div>`
          : html`
            <div class="groups-grid">
              ${entries.map(([gid, group]) => {
                const taskNames = group.task_refs
                  .map((ref) => this._getTask(ref.entry_id, ref.task_id)?.name)
                  .filter(Boolean);
                return html`
                  <div class="group-card">
                    <div class="group-card-head">
                      <div class="group-card-name">${group.name}</div>
                      <div class="group-card-actions">
                        <ha-icon-button title="${t("edit", L)}" @click=${() => this._openGroupEdit(gid)}>
                          <ha-svg-icon path="M20.71 7.04c.39-.39.39-1.04 0-1.41l-2.34-2.34c-.37-.39-1.02-.39-1.41 0l-1.84 1.83 3.75 3.75M3 17.25V21h3.75L17.81 9.93l-3.75-3.75L3 17.25z"></ha-svg-icon>
                        </ha-icon-button>
                        <ha-icon-button title="${t("delete", L)}" @click=${() => this._deleteGroup(gid, group.name)}>
                          <ha-svg-icon path="M19 4h-3.5l-1-1h-5l-1 1H5v2h14M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12z"></ha-svg-icon>
                        </ha-icon-button>
                      </div>
                    </div>
                    ${group.description ? html`<div class="group-card-desc">${group.description}</div>` : nothing}
                    <div class="group-card-tasks">
                      ${taskNames.length > 0
                        ? taskNames.map((n) => html`<span class="group-task-chip">${n}</span>`)
                        : html`<span style="font-size:12px;color:var(--secondary-text-color)">${t("no_tasks_short", L)}</span>`}
                    </div>
                  </div>
                `;
              })}
            </div>
          `}
      </div>
    `;
  }

  private _openGroupCreate(): void {
    this.shadowRoot!.querySelector<MaintenanceGroupDialog>("maintenance-group-dialog")?.openCreate();
  }

  private _openGroupEdit(groupId: string): void {
    const group = this._groups[groupId];
    if (!group) return;
    this.shadowRoot!.querySelector<MaintenanceGroupDialog>("maintenance-group-dialog")?.openEdit(groupId, group);
  }

  private async _deleteGroup(groupId: string, name: string): Promise<void> {
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const ok = await dlg?.confirm({
      title: t("delete_group", this._lang),
      message: t("delete_group_confirm", this._lang).replace("{name}", name),
      confirmText: t("delete", this._lang),
      danger: true,
    });
    if (!ok) return;
    await this._runAction({
      type: "maintenance_supporter/group/delete",
      group_id: groupId,
    });
  }

  /** Budget as KPI tiles in the stats strip (#125) — replaces the old
   *  full-width budget row. Same semantics as before, incl. #104: a budget
   *  WITHOUT a maximum still shows its plain spent total (no denominator,
   *  no bar), so "what did I spend" always has an answer. Being part of the
   *  strip, the tiles now show on every tab — budget is a global figure
   *  like the overdue count. */
  private _renderBudgetTiles() {
    const b = this._budget;
    if (!b) return nothing;
    const L = this._lang;
    const cs = this._currencySymbol;
    const tile = (label: string, spent: number, budget: number | null) => {
      if (budget !== null) {
        const { pct, level } = budgetLevel(spent, budget, b.alert_threshold_pct);
        const color = { danger: "var(--error-color, #f44336)", warning: "var(--warning-color, #ff9800)", ok: "var(--success-color, #4caf50)" }[level];
        return html`
          <div class="stat-item budget-tile" title="${label}: ${formatCost(spent, cs, L)} / ${formatCost(budget, cs, L)}">
            <span class="stat-value budget-tile-value">${formatCost(spent, cs, L)}</span>
            <span class="budget-tile-max">/ ${formatCost(budget, cs, L)}</span>
            <div class="budget-tile-bar"><div style="width:${pct}%; background:${color}"></div></div>
            <span class="stat-label">${label}</span>
          </div>
        `;
      }
      return html`
        <div class="stat-item budget-tile" title="${label}: ${formatCost(spent, cs, L)}">
          <span class="stat-value budget-tile-value">${formatCost(spent, cs, L)}</span>
          <span class="stat-label">${label}</span>
        </div>
      `;
    };
    return html`
      ${tile(t("budget_monthly", L), b.monthly_spent || 0, b.monthly_budget > 0 ? b.monthly_budget : null)}
      ${tile(t("budget_yearly", L), b.yearly_spent || 0, b.yearly_budget > 0 ? b.yearly_budget : null)}
    `;
  }

  /** The task rows, each bound to its task (keyed) and drawn again only
   *  when the row or what every row reads changed: a scroll step draws just
   *  the rows it brings in (perf 2026-11-02). */
  private _renderRows(rows: TaskRow[]) {
    // The selection marks a row in the split view only: a task opened as a
    // page and left again redrew every row of the kept list on the way back.
    const split = this._splitActive();
    const deps = [
      this._lang, isLocaleLoaded(this._lang), this.hass?.locale, this._bulkMode, this._bulkSelected,
      split && this._selectedEntryId, split && this._selectedTaskId,
      split, this._miniStatsData, this._actionLoading, this._rowActionStyle, this.narrow, this.tight,
    ];
    return repeat(rows, rowKey, (row) => guard([row, ...deps], () => this._renderOverviewRow(row)));
  }

  private _renderOverviewRow(row: TaskRow) {
    const L = this._lang;
    // The days bar: over a fixed interval, or over one cycle of a weekdays /
    // nth-weekday / day-of-month / calendar task (#274), which has none.
    const span = row.schedule_type === "time_based" || row.cycle_days ? cycleSpanDays(row) : 0;
    const hasDaysBar = span > 0;
    let pct = 0;
    let barColor = STATUS_COLORS.ok;
    let daysOverflow = false;
    if (hasDaysBar && row.days_until_due !== null) {
      const p = daysProgress(row.interval_days, row.days_until_due, row.interval_unit, span);
      pct = p.pct;
      daysOverflow = p.overflow;
      if (row.status === "overdue") barColor = STATUS_COLORS.overdue;
      else if (row.status === "due_soon") barColor = STATUS_COLORS.due_soon;
    }

    const areaName = row.area_id ? this.hass?.areas?.[row.area_id]?.name : null;
    const people = this._peopleOf(row).filter((p) => p !== null);
    const hasSub = row.group_names.length > 0 || areaName || people.length > 0;

    const bulkSelected = this._bulkMode && this._bulkSelected.has(this._bulkKey(row));
    return html`
      <div class="task-row${!row.enabled ? ' task-disabled' : ''}${bulkSelected ? ' bulk-selected' : ''}${this._splitActive() && row.entry_id === this._selectedEntryId && row.task_id === this._selectedTaskId ? ' selected' : ''}">
        ${this._bulkMode ? html`
          <label class="cell bulk-check" @click=${(e: Event) => e.stopPropagation()}>
            <input type="checkbox" .checked=${bulkSelected} @change=${() => this._toggleBulkRow(row)} />
          </label>
        ` : nothing}
        <span class="cell-badges">
          ${this._statusBadge(row)}
          ${!row.enabled ? html`<span class="badge-disabled">${t("disabled", L)}</span>` : nothing}
          ${row.nfc_tag_id ? html`<span class="nfc-badge" title="${t("nfc_linked", L)}"><ha-svg-icon .path=${mdiNfcVariant}></ha-svg-icon></span>` : nothing}
          ${row.priority === "high" ? html`<span class="priority-badge priority-high" title="${t("priority_high", L)}"><ha-svg-icon .path=${mdiChevronDoubleUp}></ha-svg-icon></span>` : nothing}
          ${row.priority === "low" ? html`<span class="priority-badge priority-low" title="${t("priority_low", L)}"><ha-svg-icon .path=${mdiChevronDoubleDown}></ha-svg-icon></span>` : nothing}
        </span>
        <span class="row-head">
          <span class="cell object-name" @click=${(e: Event) => { e.stopPropagation(); this._showObject(row.entry_id); }}>${row.object_name}</span>
          <span class="cell task-name" @click=${() => this._showTask(row.entry_id, row.task_id)}>${this._listRef(row.entry_id, row.task_id)}${renderTaskTitle(row.task_name, row.next_event_titles, row.trigger_detail)}</span>
        </span>
        <span class="task-sub${hasSub ? '' : ' task-sub-empty'}">
          ${row.group_names.length > 0 ? html`
            <span class="sub-chip" title="${t("groups", L)}">
              <ha-svg-icon .path=${mdiFolderOutline}></ha-svg-icon>${row.group_names.join(", ")}
            </span>` : nothing}
          ${areaName ? html`
            <span class="sub-chip">
              <ha-svg-icon .path=${mdiMapMarkerOutline}></ha-svg-icon>${areaName}
            </span>` : nothing}
          ${renderPeopleChip(people, "sub-chip")}
          ${(row.labels || []).map((label) => html`
            <span class="sub-chip label-chip" title="${t("labels", L)}">
              <ha-svg-icon .path=${mdiTagOutline}></ha-svg-icon>${label}
            </span>`)}
        </span>
        <span class="cell type">${taskTypeLabel(row.type, L)}</span>
        <span class="due-cell" @click=${() => this._showTask(row.entry_id, row.task_id)}>
          ${renderDueText(row.days_until_due, row.last_performed, L)}
          ${hasDaysBar
            ? html`<div class="days-bar"><div class="days-bar-fill${daysOverflow ? " overflow" : ""}" style="width:${pct}%;background:${barColor}"></div></div>`
            : nothing}
          ${row.trigger_config
            ? renderTriggerProgress(row, { trend: computeTrend(row, this._miniStatsData), lang: L })
            : !hasDaysBar && row.trigger_active
            ? html`<span style="color:var(--maint-triggered-color);font-weight:600">⚡</span>`
            : nothing}
          ${renderMiniSparkline(row, this._miniStatsData, this._lang)}
        </span>
        ${this._renderRowActions(L, () => this._openCompleteDialogForRow(row), () => this._promptSkipTask(row.entry_id, row.task_id), row.allow_skip, this._isQuick(row), completesItself(row), isInertTask(row))}
      </div>
    `;
  }

  /** DESIGN PROTOTYPE (#145 wish 1): row actions as bare icons (current) or
   *  as labelled colour-coded buttons. Switch: localStorage "msp-action-style"
   *  = "buttons" — evaluation only, no settings plumbing yet. */
  private _actionStyle(): string {
    return this._rowActionStyle;
  }

  /** The #145 banner's two ways out: keep the buttons (just dismiss) or go
   *  back to icons (style + dismiss in one write). Admin-only, like every
   *  global setting. */
  private async _dismissRowActionNotice(backToIcons: boolean): Promise<void> {
    const settings: Record<string, unknown> = { row_action_notice_pending: false };
    if (backToIcons) settings.row_action_style = "icons";
    const ok = await runWs(this, { type: "maintenance_supporter/global/update", settings }, { onError: (m) => this._showToast(m) });
    if (ok === undefined) return;
    this._rowActionNotice = false;
    if (backToIcons) {
      this._rowActionStyle = "icons";
      rememberRowActionStyle("icons");
    }
    invalidateSettingsCache();
  }

  /** #145: row actions as HA buttons — labelled (accent/success + outlined
   *  warning, the task-detail pairing) or, for "buttons_compact" on narrow screens,
   *  icon-only — or the classic icon pair when the household chose "icons". */
  /** A row's Complete (+ Skip). `quick` (#233): the task completes in one
   *  tap, and the icon forms show an open circle to tick off (the to-do
   *  idiom) instead of a check that reads as done already. `selfCompleting`
   *  (D#250): only its sensor completes the task now, and the row says so
   *  instead (helpers/completes-itself); its page still has Complete.
   *  `inert`: archived, switched off or paused, the server refuses both,
   *  and the row's badges already say why (the card's isInertTask rule). */
  private _renderRowActions(L: string, onComplete: () => void, onSkip?: () => void, allowSkip = true, quick = false, selfCompleting = false, inert = false): TemplateResult {
    if (inert) return html`<span class="row-actions"></span>`;
    if (selfCompleting) {
      return html`<span class="row-actions"><span class="self-completing" title=${t("completes_itself_help", L)}>${t("completes_itself", L)}</span></span>`;
    }
    const style = this._actionStyle();
    const completeIcon = quick ? mdiCheckboxBlankCircleOutline : mdiCheck;
    const completeTitle = quick ? t("qr_action_quick_complete", L) : t("complete", L);
    if (style === "buttons" || style === "buttons_compact") {
      const iconOnly = style === "buttons_compact" && (this.narrow || this.tight);
      if (iconOnly) {
        // Compact narrow form: two icon-only ha-buttons — solid green
        // Complete, outlined orange Skip (#150). Skip wears HA's warning
        // variant on every surface, so the colour reads the same whether
        // or not the word is there.
        return html`
          <span class="row-actions as-buttons compact">
            <ha-button size="small" appearance="accent" variant="success" title="${completeTitle}" aria-label="${completeTitle}" @click=${(e: Event) => { e.stopPropagation(); onComplete(); }}>
              <ha-svg-icon .path=${completeIcon}></ha-svg-icon>
            </ha-button>
            ${allowSkip ? html`
              <ha-button size="small" appearance="outlined" variant="warning" title="${t("skip", L)}" aria-label="${t("skip", L)}" ?disabled=${this._actionLoading} @click=${(e: Event) => { e.stopPropagation(); onSkip?.(); }}>
                <ha-svg-icon .path=${mdiSkipNext}></ha-svg-icon>
              </ha-button>` : nothing}
          </span>`;
      }
      return html`
        <span class="row-actions as-buttons">
          <ha-button size="small" appearance="accent" variant="success" title="${completeTitle}" @click=${(e: Event) => { e.stopPropagation(); onComplete(); }}>
            <ha-svg-icon slot="start" .path=${mdiCheck}></ha-svg-icon>${t("complete", L)}
          </ha-button>
          ${allowSkip ? html`
            <ha-button size="small" appearance="outlined" variant="warning" title="${t("skip", L)}" ?disabled=${this._actionLoading} @click=${(e: Event) => { e.stopPropagation(); onSkip?.(); }}>
              <ha-svg-icon slot="start" .path=${mdiSkipNext}></ha-svg-icon>${t("skip", L)}
            </ha-button>` : nothing}
        </span>`;
    }
    // Plain buttons with the glyph inside, drawn like an ha-icon-button
    // (.row-icon-btn). One ha-icon-button takes ~2.7 ms to create (three
    // shadow roots and a form-associated button), and a list draw made 48
    // of them: ~130 ms of each return to the list on a real home
    // (perf 2026-11-02).
    return html`
      <span class="row-actions">
        <button type="button" class="row-icon-btn btn-complete${quick ? " quick" : ""}" title="${completeTitle}" aria-label=${completeTitle}
          @click=${(e: Event) => { e.stopPropagation(); onComplete(); }}><ha-svg-icon .path=${quick ? mdiCheckboxBlankCircleOutline : mdiCheck}></ha-svg-icon></button>
        ${allowSkip ? html`
          <button type="button" class="row-icon-btn btn-skip" title="${t("skip", L)}" aria-label=${t("skip", L)} ?disabled=${this._actionLoading}
            @click=${(e: Event) => { e.stopPropagation(); onSkip?.(); }}><ha-svg-icon .path=${mdiSkipNext}></ha-svg-icon></button>` : nothing}
      </span>`;
  }

  /** #233: does the row's task complete in one tap? */
  private _isQuick(row: TaskRow): boolean {
    return quickCompleteOn(this._getTask(row.entry_id, row.task_id));
  }

  private _openCompleteDialogForRow(row: TaskRow): void {
    const obj = this._objects.find(o => o.entry_id === row.entry_id);
    const task = obj?.tasks.find(t => t.id === row.task_id);
    this._openCompleteDialog(
      row.entry_id, row.task_id, row.task_name,
      this._features.checklists ? task?.checklist : undefined,
      this._features.adaptive && !!task?.adaptive_config?.enabled
    );
  }

  /**
   * Render a compact trigger progress bar for overview rows.
   * Works for threshold (value vs limit), counter (value/delta vs target), state_change (count vs target).
   */
  private _renderObjectDetail() {
    if (!this._selectedEntryId) return nothing;
    const obj = this._getObject(this._selectedEntryId);
    if (!obj) return html`<p>Object not found.</p>`;
    // Drawn for real: nothing left for the idle warm-up.
    this._objectWarmedUp = true;
    const content = this._renderObjectPage(obj);
    if (!this._objectSplitActive()) return content;
    const docked = this._selectedTaskId && this._getTask(obj.entry_id, this._selectedTaskId);
    return html`
      <div class="split-layout object-split">
        <div class="split-list">${content}</div>
        <div class="split-pane">
          ${docked
            ? this._renderTaskDetail()
            : html`<div class="split-pane-empty"><ha-icon icon="mdi:cursor-default-click-outline"></ha-icon><p>${t("split_select_hint", this._lang)}</p></div>`}
        </div>
      </div>
    `;
  }

  /** The object page itself. `warm`: the idle warm-up's hidden copy, whose
   *  sections get no object id. */
  private _renderObjectPage(obj: MaintenanceObjectResponse, warm = false) {
    const o = obj.object;
    const sectionId = warm ? "" : obj.entry_id;
    const L = this._lang;

    const isOperator = this._isOperator;

    // v2.10.0: archived tasks are hidden in the object detail too, unless the
    // shared show-archived toggle is on; a per-detail toggle reveals them when
    // this object has any (e.g. a task archived individually on an active object).
    const archivedInObj = obj.tasks.filter((tk) => tk.archived).length;
    const visibleTasks = obj.tasks.filter((tk) => this._showArchived || !tk.archived);
    // #225: the objects inside this one, under the same archive rule as the
    // All-objects view (this object itself always counts, archived or not).
    const tree = this._arrangeObjects(this._objects.filter((x) => x.entry_id === obj.entry_id || this._showArchived || !x.object.archived));
    const kids = tree.children.get(obj.entry_id) ?? [];
    const canNest = !isOperator && nests(obj);

    const headerPart = html`
        <div class="detail-header">
          <h2>${o.name} ${renderRefChip(objectRef(o), t("ref_number", L))}</h2>
          <div class="action-buttons">
            ${!isOperator ? html`
              <ha-button appearance="filled" @click=${() => {
                void this._ui<MaintenanceTaskDialog>("maintenance-task-dialog")
                  .then((d) => d?.openCreate(obj.entry_id));
              }}>${t("add_task", L)}</ha-button>
              <ha-button appearance="plain" @click=${() => {
                void this._ui<MaintenanceObjectDialog>("maintenance-object-dialog")
                  .then((d) => d?.openEdit(obj.entry_id, o));
              }}>${t("edit", L)}</ha-button>
            ` : nothing}
            <div class="more-menu-wrapper">
              ${menuIsHa()
                ? renderHaMenu(html`<ha-icon-button slot="trigger" .disabled=${this._actionLoading} .label=${t("more_actions", L)} .path=${MORE_PATH}></ha-icon-button>`,
                    this._objMenuEntries(obj, canNest, isOperator, L, true))
                : html`<ha-icon-button .disabled=${this._actionLoading} .label=${t("more_actions", L)} .path=${MORE_PATH} @click=${() => this._toggleObjMenu()}></ha-icon-button>
                  ${this._objMenuOpen ? renderPopupMenu(this._objMenuEntries(obj, canNest, isOperator, L, false), () => this._closeObjMenu()) : nothing}
                  ${this._subObjMenu === "more" && canNest ? this._renderSubObjMenu(obj.entry_id, L) : nothing}`}
            </div>
          </div>
        </div>
        ${o.paused
          ? html`<p class="meta paused-meta">
              <ha-icon icon="mdi:pause-circle-outline"></ha-icon>
              ${t("object_paused_badge", L)}${o.paused_until
                ? html` — ${t("paused_until_label", L)} ${formatDate(o.paused_until, L)}`
                : nothing}
            </p>`
          : nothing}
    `;
    const metaPart = html`
        ${o.manufacturer || o.model
          ? html`<p class="meta">${[o.manufacturer, o.model].filter(Boolean).join(" ")}</p>`
          : nothing}
        ${o.serial_number ? html`<p class="meta">${t("serial_number_label", L)}: ${o.serial_number}</p>` : nothing}
        ${this._renderLineageLink(o.predecessor_entry_id, t("object_replaces", L))}
        ${this._renderLineageLink(o.replaced_by_entry_id, t("object_replaced_by", L))}
        ${o.area_id
          ? html`<p class="meta">${t("area", L)}:
              <a href="#" class="object-area-link" @click=${(e: Event) => { e.preventDefault(); this._showArea(o.area_id!); }}
                >${areaDisplayName(o.area_id, this.hass?.areas, t("no_area", L))}</a></p>`
          : nothing}
        ${o.place
          ? html`<p class="meta place-meta">
              <ha-icon icon="mdi:map-marker-outline"></ha-icon>
              ${t("filter_place", L)}: ${o.place_name || o.place}${o.remind_on_site ? html` · ${t("remind_on_site", L)}` : nothing}
              ${o.place_missing ? html`<span class="place-missing-badge">${t("place_missing", L)}</span>` : nothing}
            </p>`
          : nothing}
        ${isSafeLink(o.documentation_url)
          ? html`<p class="meta">${t("documentation_url_label", L)}:
              <a href=${o.documentation_url} target="_blank" rel="noopener noreferrer">${o.documentation_url}</a>
            </p>`
          : (o.manual_docs || []).length
            ? html`<p class="meta">${t("documentation_url_label", L)}:
                ${o.manual_docs!.slice(0, 3).map(
                  (m, i) => html`${i > 0 ? " · " : ""}<a href="#"
                    @click=${(e: Event) => { e.preventDefault(); this._openManualDoc(m); }}>${m.title}</a>`,
                )}${o.manual_docs!.length > 3
                  ? html` … +${o.manual_docs!.length - 3}`
                  : nothing}
              </p>`
            : nothing}
        ${o.installation_date ? html`<p class="meta">${t("installed", L)}: ${formatDate(o.installation_date, L)}</p>` : nothing}
        ${o.warranty_expiry ? this._renderWarrantyMeta(o.warranty_expiry, L) : nothing}
        ${o.notes
          ? html`<div class="object-notes">
              <div class="object-notes-label">${t("object_notes_label", L)}</div>
              <div class="object-notes-body">${renderNotesMarkdown(o.notes)}</div>
            </div>`
          : nothing}
    `;
    const childrenPart = html`
        ${kids.length ? this._renderObjectSection("children", t("sub_objects", L), kids.length, () => html`
        <h3 class="sub-objects-head"><span>${t("sub_objects", L)} (${kids.length})</span>${canNest ? html`
          <span class="sub-object-add-wrap">
            ${menuIsHa()
              ? renderHaMenu(html`<ha-button slot="trigger" appearance="plain" class="add-sub-object">
                    <ha-icon icon="mdi:plus"></ha-icon> ${t("add_sub_object", L)}
                    <ha-icon icon="mdi:menu-down"></ha-icon>
                  </ha-button>`, this._subObjEntries(obj.entry_id, L), { placement: "bottom-start" })
              : html`<ha-button appearance="plain" class="add-sub-object" @click=${() => this._toggleSubObjMenu("head")}>
                  <ha-icon icon="mdi:plus"></ha-icon> ${t("add_sub_object", L)}
                  <ha-icon icon="mdi:menu-down"></ha-icon>
                </ha-button>
                ${this._subObjMenu === "head" ? this._renderSubObjMenu(obj.entry_id, L) : nothing}`}
          </span>` : nothing}</h3>
        <div class="objects-grid sub-objects">${kids.map((k) => this._renderObjectCard(k, tree))}</div>
        `) : nothing}
    `;
    const tasksPart = html`
        ${this._renderObjectSection("tasks", t("tasks", L), visibleTasks.length, () => html`
        <h3>${t("tasks", L)} (${visibleTasks.length})${archivedInObj > 0 ? html`
          <ha-button
            class="archived-toggle ${this._showArchived ? "active" : ""}"
            appearance="plain"
            @click=${() => { this._showArchived = !this._showArchived; }}
          >
            <ha-icon icon="mdi:archive-outline"></ha-icon>
            ${this._showArchived ? t("hide_archived", L) : `${t("show_archived", L)} (${archivedInObj})`}
          </ha-button>` : nothing}</h3>
        ${obj.tasks.length === 0
          ? html`<div class="empty-state-centered">
              <p class="empty">${t("no_tasks_yet", L)}</p>
              <ha-button appearance="filled" @click=${() => {
                void this._ui<MaintenanceTaskDialog>("maintenance-task-dialog")
                  .then((d) => d?.openCreate(obj.entry_id));
              }}>${t("add_first_task", L)}</ha-button>
            </div>`
          : html`<div class="task-table object-tasks">${[...visibleTasks].sort((a, b) =>
              statusRank(a.status) - statusRank(b.status) || (a.days_until_due ?? 99999) - (b.days_until_due ?? 99999),
            ).map((task) => html`
              <div class="task-row${!task.enabled ? ' task-disabled' : ''}${this._objectSplitActive() && task.id === this._selectedTaskId ? ' selected' : ''}">
                <span class="cell-badges">
                  ${this._statusBadge(task)}
                  ${!task.enabled ? html`<span class="badge-disabled">${t("disabled", L)}</span>` : nothing}
                  ${task.nfc_tag_id ? html`<span class="nfc-badge" title="${t("nfc_linked", L)}"><ha-icon icon="mdi:nfc-variant"></ha-icon></span>` : nothing}
                  ${task.document_count
                    ? html`<span class="doc-badge" title="${docBadgeTitle(task.document_count, L)}"><ha-icon icon="mdi:paperclip"></ha-icon>${task.document_count}</span>`
                    : nothing}
                </span>
                <span class="cell task-name" @click=${() => this._showTask(obj.entry_id, task.id)}>${this._listRef(obj.entry_id, task.id)}${renderTaskTitle(task.name, task.next_event_titles, triggerDetailText(task, this._lang))}</span>
                <span class="task-sub${taskUserIds(task).length ? '' : ' task-sub-empty'}">${renderUserBadge(task, (id) => this._userService?.getUserName(id) ?? null, (id) => this._userService?.getPerson(id) ?? null)}</span>
                <span class="cell type">${taskTypeLabel(task.type, L)}</span>
                <span class="due-cell" @click=${() => this._showTask(obj.entry_id, task.id)}>
                  ${renderDueText(task.days_until_due, task.last_performed, L)}
                  ${task.trigger_config
                    ? renderTriggerProgress(task, { trend: computeTrend(task, this._miniStatsData), lang: L })
                    : nothing}
                  ${renderMiniSparkline(task, this._miniStatsData, this._lang)}
                </span>
                ${this._renderRowActions(
                  L,
                  () => this._openCompleteDialog(obj.entry_id, task.id, task.name, this._features.checklists ? task.checklist : undefined, this._features.adaptive && !!task.adaptive_config?.enabled),
                  () => this._promptSkipTask(obj.entry_id, task.id),
                  task.allow_skip,
                  quickCompleteOn(task),
                  completesItself(task),
                  isInertTask(task),
                )}
              </div>
            `)}</div>`}
        `)}
    `;
    const docsPart = html`
        ${this._renderObjectSection("documents", t("documents", L), typeof o.document_count === "number" ? o.document_count : null, () => html`
        <maintenance-documents-section
          .hass=${this.hass}
          .entryId=${sectionId}
          .canWrite=${!isOperator}
        ></maintenance-documents-section>
        `)}
    `;
    const partsPart = html`
        ${(obj.parts || []).length || !isOperator ? this._renderObjectSection("parts", t("parts_section", L), (obj.parts || []).length, () => html`
        <maintenance-parts-section
          .hass=${this.hass}
          .entryId=${sectionId}
          .parts=${obj.parts || []}
          .canWrite=${!isOperator}
          .currencySymbol=${this._currencySymbol}
          .partsCostMode=${this._partsCostMode}
          .fleet=${!!o.battery_fleet}
          .moveTargets=${this._objects
            .filter((x) => x.entry_id !== sectionId && !x.object.battery_fleet && !x.object.archived_at)
            .map((x) => ({ entry_id: x.entry_id, name: x.object.name }))
            .sort((a, b) => a.name.localeCompare(b.name))}
          @parts-changed=${() => this._loadData()}
        ></maintenance-parts-section>
        `) : nothing}
    `;
    const historyPart = html`
        ${obj.tasks.some((tk) => (tk.times_performed || 0) > 0 || (tk.history || []).length > 0) ? this._renderObjectSection("history", t("object_history_section", L), null, () => html`
        <maintenance-object-history-section
          .hass=${this.hass}
          .entryId=${sectionId}
          .object=${o}
          .tasks=${obj.tasks}
          .currencySymbol=${this._currencySymbol}
          .userName=${(id: string) => this._userService?.getUserName(id) ?? null}
          @open-task=${(e: CustomEvent<{ taskId: string }>) => this._showTask(obj.entry_id, e.detail.taskId)}
        ></maintenance-object-history-section>
        `) : nothing}
    `;

    // Wide (beta): the work on the left (sub-objects, tasks, history), what
    // the object is and has on the right (its data, documents, parts).
    const hasMeta = !!(o.manufacturer || o.model || o.serial_number || o.predecessor_entry_id || o.replaced_by_entry_id || o.area_id
      || o.place || isSafeLink(o.documentation_url) || (o.manual_docs || []).length || o.installation_date || o.warranty_expiry || o.notes);
    // 2.118 (D#85): what the object's template has learned since — asked
    // only for the real page (the warm-up copy has no entry id).
    const templatePart = o.template_id && !isOperator
      ? html`<maintenance-template-updates .hass=${this.hass} .entryId=${sectionId}
          @template-updates-applied=${() => this._loadData()}></maintenance-template-updates>`
      : nothing;
    const page = this.wide && betaUi()
      ? html`${headerPart}${templatePart}
          <div class="object-columns">
            <div class="object-col">${childrenPart}${tasksPart}${historyPart}</div>
            <div class="object-col">${hasMeta ? html`<div class="object-meta">${metaPart}</div>` : nothing}${docsPart}${partsPart}</div>
          </div>`
      : html`${headerPart}${templatePart}${metaPart}${childrenPart}${tasksPart}${docsPart}${partsPart}${historyPart}`;
    return html`<div class="detail-section">${page}</div>`;
  }

  /** #179: one foldable block of the object page. Open = the section renders
   *  itself (its own heading, buttons, list) with the chevron in the gutter
   *  beside its heading; collapsed = only a heading row (title, count,
   *  chevron) — the section's component is not in the DOM at all, so no
   *  thumbnails load and there is nothing to scroll past. A visit-only
   *  override (search hit, `?section=` link) opens a collapsed section
   *  without rewriting the saved set. Callers skip the block where the
   *  section itself would render nothing (parts for an operator without
   *  parts, history without a single entry) — a chevron beside nothing. */
  private _renderObjectSection(section: ObjectSection, title: string, count: number | null, body: () => unknown) {
    const L = this._lang;
    const open = this._objectSectionOverride === section || !this._objectSectionsCollapsed.has(section);
    const label = open ? t("section_collapse", L) : t("section_expand", L);
    return html`
      <div class="obj-section ${section} ${open ? "open" : "collapsed"}" data-section=${section}>
        <button class="obj-section-toggle" type="button"
          aria-expanded=${open ? "true" : "false"}
          aria-label=${label} title=${label}
          @click=${() => this._toggleObjectSection(section)}>
          <ha-icon icon=${open ? "mdi:chevron-up" : "mdi:chevron-down"}></ha-icon>
        </button>
        ${open
          ? html`<div class="obj-section-body">${body()}</div>`
          : html`<h3 class="obj-section-title" @click=${() => this._toggleObjectSection(section)}>
              ${title}${count !== null ? html`<span class="obj-section-count">${count}</span>` : nothing}
            </h3>`}
      </div>
    `;
  }

  /**
   * Render compact task header with status chip and action buttons.
   */
  // Object-detail ⋮ menu — same click-away pattern as the task-detail menu.
  /** #125: the one "New ▾" menu replacing the six action buttons. Same
   *  popup pattern as the object/task menus; on narrow it lives in the
   *  mobile-controls row and replaced the old collapsed actions bar. */
  private _renderNewMenu(L: string, fab = false) {
    const button = (slot: boolean) => html`
      <ha-button appearance=${fab ? "accent" : "filled"} class="new-menu-button${fab ? " ms-fab" : ""}" size=${fab ? "large" : nothing} slot=${slot ? "trigger" : nothing}
        @click=${slot ? nothing : (e: Event) => { e.stopPropagation(); this._toggleNewMenu(); }}>
        <ha-icon icon="mdi:plus"></ha-icon> ${t("add", L)}
        <ha-icon icon="mdi:menu-down"></ha-icon>
      </ha-button>`;
    const entries: MenuEntry[] = [
      { label: t("new_task", L), icon: "mdi:clipboard-plus-outline", action: () => void this._ui<MaintenanceTaskDialog>("maintenance-task-dialog").then((d) => d?.openCreate("", this._objects)) },
      { label: t("new_object", L).replace(/^\+\s*/, ""), icon: "mdi:package-variant-closed-plus", action: () => void this._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openCreate()) },
      { label: t("templates_from", L), icon: "mdi:view-grid-plus-outline", action: () => void this._openTemplateGallery() },
      "divider",
      { label: t("adopt_problem_button", L), icon: "mdi:alert-circle-check-outline", action: () => this._openAdoptProblemSensors() },
      { label: t("setups_button", L), icon: "mdi:auto-fix", action: () => this._openSuggestedSetups() },
      this._batteryFleetSetupAvailable && { label: t("battery_fleet_setup_button", L), icon: "mdi:battery-sync", action: () => void this._setupBatteryFleet() },
    ];
    return html`
      <div class="new-menu-wrapper${fab ? " ms-fab-wrapper" : ""}">
        ${menuIsHa()
          ? renderHaMenu(button(true), entries, fab ? { placement: "top-end" } : {})
          : html`${button(false)}${this._newMenuOpen ? renderPopupMenu(entries, () => this._closeNewMenu(), "new-menu-popup") : nothing}`}
      </div>
    `;
  }

  /** Shared popup mechanic (DRY audit 2026-08: this closer was copy-pasted
   *  three times): flip the flag, and while open arm a one-shot document
   *  click that closes it again. The setTimeout defers past the click that
   *  opened the menu. */
  private _togglePopup(key: string, get: () => boolean, set: (v: boolean) => void): void {
    const open = !get();
    set(open);
    // A pick inside the menu stops its click, so the closer armed last time
    // never ran: the next click on ⋮ opened the menu and that closer shut it
    // in the same click, arming another (bug audit 2026-10-17, P-5). The
    // button's handler runs before the click reaches the document.
    this._dropPopupCloser(key);
    if (open) {
      setTimeout(() => {
        if (!get()) return; // closed by a pick before the closer was armed
        const handler = () => { set(false); this._dropPopupCloser(key); };
        this._popupClosers.set(key, handler);
        document.addEventListener("click", handler);
      }, 0);
    }
  }

  /** The document closer armed for each popup (see _togglePopup). */
  private readonly _popupClosers = new Map<string, () => void>();

  private _dropPopupCloser(key: string): void {
    const handler = this._popupClosers.get(key);
    if (handler) document.removeEventListener("click", handler);
    this._popupClosers.delete(key);
  }

  private _toggleNewMenu(): void {
    this._togglePopup("new", () => this._newMenuOpen, (v) => { this._newMenuOpen = v; });
  }

  private _closeNewMenu(): void {
    this._newMenuOpen = false;
  }

  // ── #125: getting-started chips ──────────────────────────────────────────
  // Dismissible onboarding hints while the instance is YOUNG (few objects/
  // tasks — deliberately a maturity signal, not install age). The fleet chip
  // is content-driven instead (available && not configured), mirroring the
  // old inline button's own retirement rule. Nothing ever moves: the New
  // menu is the stable home from day one; these are visibly temporary.

  /** Young = the discovery hints still earn their place. Fleet objects don't
   *  count — a one-click fleet setup shouldn't age the install by itself. */
  private _isYoungInstall(): boolean {
    const objs = this._objects.filter((o) => !o.object?.battery_fleet);
    const tasks = objs.reduce((n, o) => n + o.tasks.length, 0);
    return objs.length < 3 && tasks < 8;
  }

  private _gsDismissed(): Set<string> {
    try {
      return new Set(JSON.parse(lsGet(LS_KEYS.gettingStartedDismissed) || "[]"));
    } catch {
      return new Set();
    }
  }

  private _dismissGettingStarted(id: string): void {
    const next = this._gsDismissed();
    next.add(id);
    try { lsSet(LS_KEYS.gettingStartedDismissed, JSON.stringify([...next])); } catch { /* storage blocked */ }
    this.requestUpdate();
  }

  /** Discovery counts for the chips — fetched ONCE per panel life and ONLY
   *  while the install is young, so mature installs pay nothing. */
  private _maybeLoadResetOffers(): void {
    if (this._resetOffersLoaded) return;
    this._resetOffersLoaded = true;
    this.hass.connection
      .sendMessagePromise<{ offers: unknown[] }>({ type: "maintenance_supporter/integration_setups/reset_offers" })
      .then((r) => { this._resetOffersCount = (r.offers || []).length; })
      .catch(() => { this._resetOffersCount = 0; });
  }

  private _maybeLoadGettingStarted(): void {
    this._maybeLoadResetOffers();
    if (this._gsLoaded || !this._isYoungInstall()) return;
    this._gsLoaded = true;
    this.hass.connection
      .sendMessagePromise<{ setups: unknown[] }>({ type: "maintenance_supporter/integration_setups/discover" })
      .then((r) => { this._gsSetupsCount = (r.setups || []).length; })
      .catch(() => { this._gsSetupsCount = 0; });
    this.hass.connection
      .sendMessagePromise<{ sensors: unknown[] }>({ type: "maintenance_supporter/problem_sensors/discover" })
      .then((r) => { this._gsAdoptCount = (r.sensors || []).length; })
      .catch(() => { this._gsAdoptCount = 0; });
  }

  private _renderGettingStartedChips(L: string) {
    const dismissed = this._gsDismissed();
    const young = this._isYoungInstall();
    const chips: { id: string; icon: string; text: string; run: () => void }[] = [];
    if (young && this._gsSetupsCount > 0 && !dismissed.has("setups")) {
      chips.push({
        id: "setups", icon: "mdi:auto-fix",
        text: countText("gs_setups_chip", "gs_setups_chip_one", this._gsSetupsCount, L),
        run: () => this._openSuggestedSetups(),
      });
    }
    if (young && this._gsAdoptCount > 0 && !dismissed.has("adopt")) {
      chips.push({
        id: "adopt", icon: "mdi:alert-circle-check-outline",
        text: countText("gs_adopt_chip", "gs_adopt_chip_one", this._gsAdoptCount, L),
        run: () => this._openAdoptProblemSensors(),
      });
    }
    if (this._resetOffersCount > 0 && !dismissed.has("resets")) {
      chips.push({
        id: "resets", icon: "mdi:counter",
        text: countText("gs_reset_chip", "gs_reset_chip_one", this._resetOffersCount, L),
        run: () => this._openSuggestedSetups(),
      });
    }
    if (this._batteryFleetSetupAvailable && !dismissed.has("fleet")) {
      chips.push({
        id: "fleet", icon: "mdi:battery-sync",
        text: t("gs_fleet_chip", L),
        run: () => this._setupBatteryFleet(),
      });
    }
    if (chips.length === 0) return nothing;
    return html`
      <div class="gs-chips-wrap">
        <div class="gs-chips-label">${t("gs_label", L)}</div>
        <div class="gs-chips">
          ${chips.map((c) => html`
            <div class="gs-chip" @click=${() => c.run()}>
              <ha-icon icon="${c.icon}"></ha-icon>
              <span>${c.text}</span>
              <span class="gs-chip-x" title="${t("dismiss", L)}"
                @click=${(e: Event) => { e.stopPropagation(); this._dismissGettingStarted(c.id); }}>
                <ha-icon icon="mdi:close"></ha-icon>
              </span>
            </div>
          `)}
        </div>
      </div>
    `;
  }

  private _toggleObjMenu(): void {
    this._togglePopup("object", () => this._objMenuOpen, (v) => { this._objMenuOpen = v; });
  }

  private _closeObjMenu(): void {
    this._objMenuOpen = false;
  }

  private _toggleMoreMenu(): void {
    this._togglePopup("more", () => this._moreMenuOpen, (v) => { this._moreMenuOpen = v; });
  }

  private _closeMoreMenu(): void {
    this._moreMenuOpen = false;
  }

  private get _sparklineCtx(): SparklineContext {
    return {
      lang: this._lang,
      hass: this.hass,
      detailStatsData: this._detailStatsData,
      hasStatsService: !!this._statsService,
      historyFallbackIds: this._statsService?.historyFallbackIds,
      isCounterEntity: isCounterTrigger,
      rangeDays: this._chartRangeDays,
      setRangeDays: (days) => this._setChartRange(days),
      hideOutliers: this._hideOutliers,
      setHideOutliers: (hide) => this._setHideOutliers(hide),
      entryId: this._selectedEntryId ?? undefined,
    };
  }

  private _toggleSection(key: string): void {
    const next = new Set(this._collapsedSections);
    if (next.has(key)) next.delete(key); else next.add(key);
    this._collapsedSections = next;
    try { lsSet(LS_KEYS.collapsedSections, JSON.stringify([...next])); } catch { /* private mode */ }
  }

  /** Build the context the history renderers need from panel state. */
  private _historyCtx(): HistoryContext {
    // v2.20 (#83): reading tasks show value + delta per entry. The delta is
    // against the chronologically PREVIOUS entry that carries a reading.
    const task = this._selectedEntryId && this._selectedTaskId
      ? this._getObject(this._selectedEntryId)?.tasks.find((tk) => tk.id === this._selectedTaskId)
      : undefined;
    // Payload diet: the summary's history is truncated to the recent window —
    // the reading DELTAS must come from the full record (the oldest visible
    // reading would otherwise lose or falsify its delta), which
    // _fetchFullHistory loads for the open task.
    const fh = this._fullHistory;
    const fullHistory =
      fh && fh.entryId === this._selectedEntryId && fh.taskId === this._selectedTaskId && fh.entries.length > (task?.history || []).length
        ? fh.entries
        : task?.history || [];
    const readings = fullHistory
      .filter((h) => h.reading_value != null)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    return {
      lang: this._lang,
      hass: this.hass,
      filter: this._historyFilter,
      search: this._historySearch,
      currencySymbol: this._currencySymbol,
      setFilter: (f) => { this._historyFilter = f; },
      setSearch: (s) => { this._historySearch = s; },
      // Write tier (task/history/update): no pencil for a read-only member.
      openEdit: this._isOperator ? undefined : (entry) => this._openHistoryEdit(entry),
      readingUnit: task?.reading_unit ?? null,
      triggerUnit: triggerUnit(this.hass, task) || null,
      stateRule: isStateRule(task),
      task: task ? { trigger_config: task.trigger_config, history: fullHistory } : null,
      taskRef: taskRef(this._selectedEntryId ? this._getObject(this._selectedEntryId)?.object : null, task),
      // #139: name the phase badge on entries stamped with a phase_id.
      phaseNames: Object.fromEntries(
        Object.entries(task?.phases || {}).map(([id, def]) => [id, def.name]),
      ),
      readingDelta: (entry) => {
        const idx = readings.findIndex((h) => h.timestamp === entry.timestamp);
        if (idx <= 0) return null;
        return (entry.reading_value as number) - (readings[idx - 1].reading_value as number);
      },
      // #161 phase 2: per-slot delta against the previous entry that
      // carried the same slot (a skipped meter does not break the chain).
      readingSlotDelta: (entry, slotId) => readingSlotDelta(fullHistory, entry, slotId),
    };
  }

  /** Build the context the task-detail renderers need from panel state.
   *  Dialog-opening callbacks stay panel-side (the dialogs live in THIS
   *  shadow root), so the extracted module never touches a dialog itself. */
  private _taskDetailCtx(entryId = this._selectedEntryId!, taskId = this._selectedTaskId!): TaskDetailContext {
    const obj = this._getObject(entryId);
    return {
      lang: this._lang,
      hass: this.hass,
      entryId,
      taskId,
      objectName: obj?.object.name || "",
      taskRef: taskRef(obj?.object, obj?.tasks.find((tk) => tk.id === taskId)),
      objectDocUrl: obj?.object?.documentation_url ?? null,
      objectManualDocs: obj?.object?.manual_docs ?? [],
      openManualDoc: (doc) => this._openManualDoc(doc),
      setChecklistItem: (item, done) => this._setChecklistItem(entryId, taskId, item, done),
      setPhaseCursor: (cursor) => {
        void this._runAction({
          type: "maintenance_supporter/task/set_phase",
          entry_id: entryId, task_id: taskId, cursor,
        });
      },
      isOperator: this._isOperator,
      actionLoading: this._actionLoading,
      moreMenuOpen: this._moreMenuOpen,
      activeTab: this._activeTab,
      features: this._features,
      mirrorTodoDefault: this._mirrorTodoDefault,
      todoPersonLists: this._todoPersonLists,
      objectMirrorLists: obj?.object.mirror_todo_entities ?? [],
      currencySymbol: this._currencySymbol,
      collapsedSections: this._collapsedSections,
      costDurationToggle: this._costDurationToggle,
      suggestionDismissed: this._dismissedSuggestions.has(`${entryId}_${taskId}`),
      sparkline: this._sparklineCtx,
      history: this._historyCtx(),
      getUserName: (id) => this._userService?.getUserName(id) ?? null,
      getPerson: (id) => this._userService?.getPerson(id) ?? null,
      setActiveTab: (tab) => { this._activeTab = tab; },
      toggleSection: (key) => this._toggleSection(key),
      setCostDurationToggle: (v) => { this._costDurationToggle = v; },
      showTaskView: () => this._showFullTaskPage(entryId, taskId),
      showObject: () => this._showObject(entryId),
      toggleMoreMenu: () => this._toggleMoreMenu(),
      closeMoreMenu: () => this._closeMoreMenu(),
      openEdit: (tk) => { void this._ui<MaintenanceTaskDialog>("maintenance-task-dialog").then((d) => d?.openEdit(entryId, tk)); },
      openComplete: (tk, opts) => this._openCompleteDialog(entryId, taskId, tk.name, this._features.checklists ? tk.checklist : undefined, this._features.adaptive && !!tk.adaptive_config?.enabled, opts),
      promptSkip: () => this._promptSkipTask(entryId, taskId),
      toggleArchive: (archived) => this._toggleArchiveTask(entryId, taskId, archived),
      togglePause: (paused) => this._togglePauseTask(entryId, taskId, paused),
      openQr: (taskName) => this._openQrForTask(entryId, taskId, obj?.object.name || "", taskName),
      duplicateTask: () => this._duplicateTask(entryId, taskId),
      moveTask: () => this._moveTask(entryId, taskId),
      promptReset: () => this._promptResetTask(entryId, taskId),
      promptPostpone: () => this._promptPostponeTask(entryId, taskId),
      snoozeTask: () => this._snoozeTask(entryId, taskId),
      printWorksheet: () => this._printTaskWorksheet(entryId, taskId),
      deleteTask: () => this._deleteTask(entryId, taskId),
      applySuggestion: (interval) => this._applySuggestion(entryId, taskId, interval),
      reanalyze: () => this._reanalyzeInterval(entryId, taskId),
      dismissSuggestion: () => this._dismissSuggestion(entryId, taskId),
      openSeasonalOverrides: (tk) => this._openSeasonalOverrides(tk),
    };
  }

  /** Full history for the OPEN task (list payloads are truncated to the
   *  most recent window). null until loaded; a failure — e.g. an older
   *  backend without `task/history` — falls back to the truncated list. */
  @state() private _fullHistory: { entryId: string; taskId: string; entries: HistoryEntry[] } | null = null;

  private async _fetchFullHistory(entryId: string, taskId: string): Promise<void> {
    let entries: HistoryEntry[] | null;
    try {
      entries = await fetchTaskHistory<HistoryEntry>(this.hass, entryId, taskId);
    } catch {
      entries = null;
    }
    // Only for the task still open: a failed fetch of the task left before
    // used to clear the history just loaded for the one opened since.
    if (this._selectedEntryId === entryId && this._selectedTaskId === taskId) {
      this._fullHistory = entries ? { entryId, taskId, entries } : null;
    }
  }

  private _renderTaskDetail() {
    if (!this._selectedEntryId || !this._selectedTaskId) return nothing;
    const task = this._getTask(this._selectedEntryId, this._selectedTaskId);
    if (!task) return html`<p>Task not found.</p>`;
    const fh = this._fullHistory;
    const detailTask =
      fh && fh.entryId === this._selectedEntryId && fh.taskId === this._selectedTaskId && fh.entries.length > (task.history || []).length
        ? { ...task, history: fh.entries }
        : task;
    return html`<maintenance-task-detail-view
      .task=${detailTask}
      .ctx=${this._taskDetailCtx()}
    ></maintenance-task-detail-view>`;
  }

  /** v2.2.0: open the in-place history-edit dialog for the given entry.
   *  After save, the dialog fires `history-entry-saved` which we listen
   *  for in the template to trigger a data refresh. */
  private _openHistoryEdit(entry: HistoryEntry): void {
    if (!this._selectedEntryId || !this._selectedTaskId) return;
    const editTask = this._getTask(this._selectedEntryId, this._selectedTaskId);
    const draft: HistoryEntryDraft = buildHistoryEntryDraft(this._selectedEntryId, this._selectedTaskId, entry, editTask);
    this.shadowRoot
      ?.querySelector<MaintenanceHistoryEditDialog>("maintenance-history-edit-dialog")
      ?.openEdit(draft);
  }

  /** Triggered by the dialog after a successful WS save. Refresh the loaded
   *  data so the user sees the updated entry. */
  private _onHistoryEntrySaved = async (): Promise<void> => {
    await this._loadData();
  };

  static styles = [sharedStyles, topLayerStyles, panelStyles, expiryChipStyles];
}
