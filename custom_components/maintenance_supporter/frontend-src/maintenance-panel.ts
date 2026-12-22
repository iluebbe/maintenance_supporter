/** Maintenance Supporter Sidebar Panel. */

import { LitElement, html, nothing, render } from "lit";
import { isSafeLink } from "./helpers/url";
import { matchesQuery } from "./helpers/search-match";
import { objectRef, renderRefChip, taskRef, type HasRef } from "./helpers/reference";
import { applySubscriptionEvent, type SubscriptionEvent } from "./helpers/subscription-merge";
import { isStaleBundle, pendingRestartVersion, type ServerVersion } from "./helpers/bundle-version";
import { windowMixesVersions } from "./helpers/locale-core";
import { customElement, property, state } from "lit/decorators.js";
import { cache } from "lit/directives/cache.js";
import { StatesRedrawGate } from "./helpers/hass-changes";
import { syncLocaleFromHass, sharedStyles, currencySymbolOf, t, formatDayCount, countText, langOf, syncCurrencyDecimals } from "./styles";
import type { OverviewTab } from "./helpers/overview-tabs";
import { LS_KEYS, lsGet, lsSet } from "./helpers/storage-keys";
import { openSignedDocument } from "./helpers/document-url";
import { readObjectsCache, writeObjectsCache } from "./helpers/objects-cache";
import { askDeleteTask } from "./helpers/delete-task";
import { buyTaskPart, cancelPartOrder, recordPartOrder } from "./helpers/part-order";
import { hydrateObjects } from "./helpers/hydrate-objects";
import { subscribeAcrossReconnects } from "./helpers/live-subscription";
import { taskIsFor, taskUserIds } from "./helpers/assignees";
import { quickComplete, quickCompleteOn } from "./helpers/quick-complete";
import { DEFAULT_OBJECTS_TABLE_COLUMNS, KNOWN_OBJECT_COLUMNS, sanitizeColumns } from "./helpers/object-columns";
import { effectivePhase } from "./helpers/phases";
import { triggerDetailText } from "./helpers/event-titles";
import { buildCompleteDialogArgs, fillAndOpenCompleteDialog } from "./helpers/complete-dialog-args";
import { panelStyles } from "./panel-styles";
import { topLayerStyles } from "./helpers/top-layer";

/** The list search follows the box after this pause in typing. */
const LIST_SEARCH_PAUSE_MS = 150;
import type {
  CreatedRef,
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
import { LONGEST_DAYS, StatisticsService } from "./statistics-service";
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
import "./components/storage-section-card";
import "./components/seasonal-overrides-dialog";
import type { SeasonalOverridesDialog } from "./components/seasonal-overrides-dialog";
import "./components/group-dialog";
import "./components/saved-views-dialog";
import type { MaintenanceSavedViewsDialog } from "./components/saved-views-dialog";
import { drawsItself, hasTrend, ruleSensors } from "./renderers/sparkline";
import { beginsInside } from "./renderers/chart-utils";
import { deleteObjectMessage } from "./helpers/delete-object-message";
import type { PersonDisplay } from "./helpers/person";
// The task-detail sub-view as a web component (light-DOM, panel styles apply).
// Side-effect import: type-only imports get tree-shaken and the element
// would never register.
import type { MaintenanceTaskDetailView } from "./components/task-detail-view";
import "./components/task-detail-view";
import { askSettingsLite, invalidateSettingsCache, parseSettings, rememberedRowActionStyle, rememberRowActionStyle, type SettingsWire } from "./helpers/settings-cache";
import type { PartsCostMode } from "./helpers/parts-cost";
import { canWrite } from "./helpers/permissions";
// #226: the All-parts view's Use pill (the parts shelf imports it too).
import "./components/ms-part-use";
import "./components/ms-part-purchase";
import "./components/parts-list";
import type { OpenPartForm } from "./components/parts-list";
import { expiryChipStyles } from "./helpers/part-expiry";
import { ancestorsOf, nests, objectPath } from "./helpers/object-tree";
import { renderStatusBadge, type StatusLike } from "./renderers/status";
import { haToast } from "./helpers/toast";
import { isCounterTrigger, miniSeriesKey, seriesEntity } from "./helpers/trigger-entities";
import { fetchTaskHistory } from "./helpers/task-history-fetch";
import { buildHistoryEntryDraft } from "./helpers/history-draft";
import { runWs } from "./helpers/ws-run";
import { snoozedMessage, type SnoozeResult } from "./helpers/snooze";
import { statusRank } from "./status-constants";
import { renderAllAreas, renderArea } from "./panel/area-views";
import { BulkActionsController } from "./panel/bulk-actions-controller";
import { CommandPaletteController } from "./panel/command-palette-controller";
import { DeepLinkController } from "./panel/deep-link-controller";
import { renderHeader } from "./panel/header-view";
import { renderObjectDetail, renderObjectPage } from "./panel/object-detail-view";
import { renderAllObjects } from "./panel/objects-view";
import { renderOverview } from "./panel/overview-view";
import { onPartsFind, renderAllParts } from "./panel/parts-view";
import { DockController } from "./panel/dock-controller";
import { StickyPaneController } from "./panel/sticky-pane-controller";
import { renderTaskDetail, taskDetailCtx } from "./panel/task-detail-context";
import { TemplateGalleryController } from "./panel/template-gallery-controller";
import { GROUP_BY_MODES, type GroupByMode, OBJECT_SECTIONS, type ObjectSection, type ObjectSortMode, type PanelLook, type PanelState, type PartsOverviewRow, SORT_MODES, type SortMode, type View } from "./panel/types";
import { VirtualListController } from "./panel/virtual-list-controller";

// OverviewTab + OVERVIEW_TABS live in helpers/overview-tabs.ts — shared with the panel card's tab preset (#174).

// Chart dimension constants for mini sparklines (overview)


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
   *  object page lays its sections out in two columns. */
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

  @state() _objects: MaintenanceObjectResponse[] = [];
  @state() _stats: StatisticsResponse | null = null;
  @state() _view: View = "overview";
  // #130: rows of the all-parts view; null until first load.
  @state() _allParts: PartsOverviewRow[] | null = null;
  /** #294: the find field of All parts, a name or a barcode. */
  @state() _partsQuery = "";
  /** The part an unknown barcode is to be added to ("entry|part"). */
  @state() _partsCodeTarget = "";
  /** The one open form of the All parts table: which part, which of its two. */
  @state() _partsForm: OpenPartForm | null = null;
  /** A ?code= deep link waits for the parts to load before it is looked up. */
  _partsFindPending = false;
  @state() _selectedEntryId: string | null = null;
  @state() _selectedTaskId: string | null = null;
  /** #191: the area on the `area` view (HA area id or area-history NO_AREA). */
  @state() _selectedAreaId: string | null = null;
  @state() _filterStatus = "";
  @state() _filterUser: string | null = null;
  @state() _filterLabel: string | null = null;
  // 2026-10 places: "" = all, "home" = objects without a place, else a zone id.
  @state() _filterPlace = "";
  /** #134: only tasks of this priority (low|normal|high); "" = no filter. */
  @state() _filterPriority = "";
  // v2.24: shared saved filter views + the id of the one currently applied ("" =
  // none; cleared the moment the user hand-edits any filter control).
  @state() _savedViews: SavedView[] = [];
  @state() _activeViewId = "";
  @state() private _unsub: (() => void) | null = null;
  @state() _chartRangeDays = (() => {
    try {
      const v = parseInt(lsGet(LS_KEYS.chartRange) || "", 10);
      return [7, 30, 90, 365].includes(v) ? v : 30;
    } catch {
      return 30;
    }
  })();
  @state() _hideOutliers = (() => {
    try { return lsGet(LS_KEYS.chartHideOutliers) === "1"; } catch { return false; }
  })();
  @state() _historyFilter: string | null = null;
  @state() _budget: BudgetStatus | null = null;

  get _currencySymbol(): string {
    return currencySymbolOf(this._budget);
  }

  @state() _groups: Record<string, MaintenanceGroup> = {};
  @state() _detailStatsData: Map<string, StatisticsPoint[]> = new Map();
  /** Where a sensor's long-term statistics begin (null: it has none), for the
   *  sensors whose chart series starts inside its range. */
  @state() _statisticsBegin: Map<string, number | null> = new Map();
  @state() _miniStatsData: Map<string, StatisticsPoint[]> = new Map();
  @state() _features: AdvancedFeatures = { adaptive: false, seasonal: false, environmental: false, budget: false, groups: false, checklists: false, schedule_time: false, completion_actions: false, places: false };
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
  @state() _mirrorTodoDefault: string[] = [];
  /** #273: user id → that person's own to-do list. */
  @state() _todoPersonLists: Record<string, string> = {};
  /** #145: global "Task row actions" style (buttons_compact | buttons). */
  /** Starts as this browser last saw it, so the first draw of the list
   *  already wears the household's style (helpers/settings-cache). */
  @state() _rowActionStyle = rememberedRowActionStyle();
  /** The feature switches, the budget and the reference numbers are known
   *  (from the last visit's cache or from the server): only then are they
   *  worth remembering for the next first draw. */
  private _lookKnown = false;
  /** #170: reference numbers in front of names in the lists (global setting). */
  @state() private _refsInLists = false;
  /** #104: when spare parts count — what the complete dialog says about them. */
  @state() _partsCostMode: PartsCostMode = "purchase";
  @state() _actionLoading = false;
  @state() _moreMenuOpen = false;
  @state() _objMenuOpen = false;
  /** #225: the Add sub-object choices, opened from the Sub-objects heading
   *  or from the ⋮ menu (where it takes the ⋮ menu's place). */
  @state() _subObjMenu: "head" | "more" | null = null;
  /** The overview (Home Assistant's list pages): the inline search over the
   *  task list, and whether the filter pane is open. */
  @state() _listSearch = "";
  /** What the search box holds: the list follows a moment after typing
   *  stops, not on every key (a list redraw per key cost a phone a click's
   *  time, perf 2026-11-02). */
  _listSearchDraft = "";
  private _listSearchTimer = 0;
  @state() _filterPaneOpen = lsGet(LS_KEYS.filterPane) === "1";
  /** The filter pane's sections the user opened (Status opens by default). */
  @state() _paneSections = new Set<string>(["status"]);
  // #125: the one "New" menu replacing the six action buttons, plus the
  // getting-started chip discovery counts (fetched once, young installs only).
  @state() _newMenuOpen = false;
  @state() _gsSetupsCount = 0;
  @state() _gsAdoptCount = 0;
  private _gsLoaded = false;
  // 2.95: tasks whose completion could also reset the integration's counter
  // — offered to every install (the fix for tasks adopted before), once.
  private _resetOffersLoaded = false;
  @state() _resetOffersCount = 0;
  // Battery Fleet: offer one-click setup only when Battery Notes is present
  // and the fleet isn't set up yet.
  @state() _batteryFleetSetupAvailable = false;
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
   *  registered yet, stayed on the defaults (features off, read-only for
   *  a delegated operator, no views or groups) until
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
  _dismissedSuggestions = new Set<string>();

  // Dashboard redesign state
  @state() _overviewTab: OverviewTab = (() => {
    try {
      const v = lsGet(LS_KEYS.overviewTab);
      return v === "today" || v === "calendar" ? v : "dashboard";
    } catch { return "dashboard"; }
  })();
  @state() _activeTab: "overview" | "history" | "trace" = "overview";
  @state() _costDurationToggle: "cost" | "duration" | "both" = "both";
  @state() _historySearch = "";
  @state() _sortMode: SortMode = "due_date";
  @state() _objectSortMode: ObjectSortMode = "alphabetical";
  /** The objects table's column sort, over the Sort dropdown's order while
   *  set (picking from the dropdown clears it). */
  @state() _objTableSort: { key: string; dir: "asc" | "desc" } | null = null;
  @state() _groupByMode: GroupByMode = "none";
  // (#67): All-Objects view mode (cards|table) + the configurable table
  // columns sourced from the global setting (sanitised; defaults until loaded).
  @state() _objectViewMode: "cards" | "table" = "cards";
  @state() _objectsTableColumns: string[] = DEFAULT_OBJECTS_TABLE_COLUMNS;
  // v2.10.0: archived tasks/objects are hidden until this toggle is on.
  @state() _showArchived = false;
  /** Back on a kept list (see _renderView): where it was scrolled, by view,
   *  and whether this view change should go back there. */
  private _listScroll = new Map<View, number>();
  private _restoreListScroll = false;
  /** Bumped on each change of page: the overview's calendar and settings
   *  are built afresh on a return, as they were before it was kept. */
  _viewEntry = 0;
  // Group-by sections collapsed by the user (keyed by section label). Cleared
  // when the group-by mode changes — labels mean something else then.
  @state() _collapsedGroups = new Set<string>();
  // v2.15.0: collapsed analysis sections on the task-detail overview tab,
  // remembered per section across visits.
  @state() _collapsedSections: Set<string> = (() => {
    try { return new Set(JSON.parse(lsGet(LS_KEYS.collapsedSections) || "[]")); }
    catch { return new Set(); }
  })();
  // #179: object-page sections the user folded away — one setting for every
  // object. A collapsed section's component is not rendered at all (no
  // thumbnails load, nothing to scroll past). `_objectSectionOverride` opens
  // one section for the current visit only (a search hit, a `?section=`
  // link) and leaves the saved set alone.
  @state() _objectSectionsCollapsed: Set<ObjectSection> = (() => {
    try {
      const raw: unknown = JSON.parse(lsGet(LS_KEYS.objectSections) || "[]");
      return new Set((Array.isArray(raw) ? raw : []).filter((s): s is ObjectSection => (OBJECT_SECTIONS as readonly unknown[]).includes(s)));
    } catch { return new Set<ObjectSection>(); }
  })();
  @state() _objectSectionOverride: ObjectSection | null = null;
  // #225: the objects table's parents opened to show the rows inside them —
  // folded by default, remembered per browser.
  @state() _objTreeOpen: Set<string> = (() => {
    try {
      const raw: unknown = JSON.parse(lsGet(LS_KEYS.objectTreeOpen) || "[]");
      return new Set((Array.isArray(raw) ? raw : []).filter((s): s is string => typeof s === "string"));
    } catch { return new Set<string>(); }
  })();
  // v1.5.0: Calendar tab state
  // v2.0.0: window-days + user-filter state moved into the
  // <maintenance-supporter-calendar-card> custom element — the panel just
  // renders the card and intercepts its ll-custom open-task events.

  _statsService: StatisticsService | null = null;
  _userService: UserService | null = null;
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
  _rowsGeneration = 0;
  /** A `hass` whose only change was `states` waits (see shouldUpdate). */
  private readonly _statesGate = new StatesRedrawGate(this);
  private _dataLoaded = false;
  private _lastConnection: HomeAssistant["connection"] | null = null;

  // The parts of the panel that keep their own state (panel/*-controller.ts).
  readonly _palette = new CommandPaletteController(this);
  readonly _gallery = new TemplateGalleryController(this);
  readonly _bulk = new BulkActionsController(this);
  readonly _virt = new VirtualListController(this);
  readonly _sticky = new StickyPaneController(this);
  readonly _dock = new DockController(this);
  readonly _links = new DeepLinkController(this);

  get _lang(): string {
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
  get _isOperator(): boolean {
    // No user yet (pre-hass state) → read-only, the safe default.
    return !canWrite(this.hass?.user, {
      operatorWriteEnabled: this._operatorWriteEnabled,
      operatorIds: this._adminPanelUserIds,
    });
  }

  private _popstateHandler = (e: PopStateEvent) => this._onPopState(e);
  private _locationChangedHandler = () => this._links.onLocationChanged();

  /** Lazy UI chunks (perf wave 2, item 5): the six dialogs + the settings
   *  view are code-split out of the entry bundle and fetched in parallel
   *  right after mount — the critical parse path shrinks while every open
   *  path goes through _ui(), so a click can never race a still-loading
   *  chunk. */
  private _lazyUi: Promise<unknown> | null = null;

  _ensureLazyUi(): Promise<unknown> {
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
  _objectWarmedUp = false;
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
    view.ctx = { ...taskDetailCtx(this, obj.entry_id, task.id), entryId: "" };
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
    render(renderObjectPage(this, obj, true), box, { host: this });
    // Cleared first, so the sections and HA's elements in it disconnect.
    requestAnimationFrame(() => {
      render(nothing, box);
      host.remove();
    });
  }

  /** The requested dialog element, guaranteed upgraded (chunk loaded). */
  async _ui<T extends Element>(tag: string): Promise<T | null> {
    await this._ensureLazyUi();
    return this.shadowRoot?.querySelector<T>(tag) ?? null;
  }

  connectedCallback(): void {
    super.connectedCallback();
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
    for (const key of [...this._popupClosers.keys()]) this._dropPopupCloser(key);
    this._tightObserver?.disconnect();
    this._tightObserver = null;
    if (this._unsub) {
      this._unsub();
      this._unsub = null;
    }
    this._dataLoaded = false;
    // Out of a hidden tab and back in, Home Assistant may have been updated
    // and restarted: nobody listened meanwhile, so the version is asked anew.
    this._staleChecked = false;
    this._watchConnection(null);
    // Pending timers must not fire into a detached element (bug audit
    // 2026-09-12). The controllers end theirs, and the listeners they set
    // up, in their own hostDisconnected.
    clearTimeout(this._listSearchTimer);
    this._statsService?.clearCache();
    this._statsService = null;
    // The service knows which series are the recorder's states; a new one
    // knows nothing of these.
    this._detailStatsData = new Map();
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
    if (changedProps.has("_groupByMode")) this._virt.groupWin = new Map();
    if (changedProps.has("_view")) {
      this._viewEntry++;
      // The list leaves the DOM with this update; its offset goes with it.
      const prev = changedProps.get("_view") as View | undefined;
      if (prev === "overview" || prev === "all_objects") this._listScroll.set(prev, this._virt.contentScrollTop);
    }
  }

  updated(changedProps: Map<string, unknown>): void {
    super.updated(changedProps);
    syncLocaleFromHass(this, changedProps);
    // Out of the page it starts nothing: it subscribed again, for good, and
    // wrote its own state into the history entry of the next page (K1).
    if (changedProps.has("hass") && this.hass && this.isConnected) {
      if (!this._dataLoaded) {
        this._dataLoaded = true;
        this._watchConnection(this.hass.connection);
        // A reload (F5) keeps the history entry and its state: back on the
        // page the user was on once the objects are in (the deep-link
        // controller's restoreAfterReload).
        // Otherwise seed the state so the back button returns to overview.
        // The reload always started over at the overview (2026-11-01).
        const prior = history.state as PanelState | null;
        if (!this.embedded && prior?.msp_view && prior.msp_view !== "overview") this._links.reloadState = prior;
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

    // Virtualized task table: its scroll listener, once `.content` exists.
    const content = this.shadowRoot?.querySelector(".content");
    this._virt.attach(content);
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
    // Then the window pass in the next frame, unless only `hass` changed
    // and the same slice of the same rows was drawn again.
    this._virt.measureAfterDraw(changedProps.size === 1 && changedProps.has("hass"));
    this._sticky.sync(content);
    // The warm-up found no task yet: once some arrive.
    if (changedProps.has("_objects") && this._lazyUi && !(this._warmedUp && this._objectWarmedUp)) this._scheduleWarmUp();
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

  async _loadData(): Promise<void> {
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
      // Put back into the page, a docked task has lost its series.
      if (!this._detailStatsData.size) this._fetchRuleStats(this._getTask(this._selectedEntryId!, this._selectedTaskId!));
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
      this._adminPanelUserIds = [...s.access.operatorIds];
      this._operatorWriteEnabled = s.access.operatorWriteEnabled;
      this._defaultWarningDays = s.defaultWarningDays;
      this._mirrorTodoDefault = s.mirrorTodoDefault;
      this._todoPersonLists = s.todoPersonLists;
      this._rowActionStyle = s.rowActionStyle;
      rememberRowActionStyle(s.rowActionStyle);
      this._refsInLists = s.refsInLists;
      this._objectsTableColumns = sanitizeColumns(s.objectsTableColumns);
      this._partsCostMode = s.partsCostMode;
    }

    // Fetch mini-sparkline data for overview (non-blocking)
    this._fetchMiniStatsForOverview();

    // Handle deep-link URL parameters (from QR code scan). Not after a load
    // without the objects: the link was taken as followed and dropped, with
    // nothing to open it on; the repeated load follows it (F9-5).
    if (!objResult && !this._links.initialLoadDone) return;
    this._links.initialLoadDone = true;
    const linked = !!window.location.search;
    this._links.handle();
    this._links.restoreAfterReload(linked);
  }

  /** Newest request per entity — quick range-chip clicks (7 → 30 → 90) put
   *  several fetches in flight, and a slower OLDER answer landed last and
   *  showed the wrong window under the new chip (bug audit 2026-09-26). */
  private _detailStatsSeq = new Map<string, number>();

  private async _fetchDetailStats(entityId: string, isCounter: boolean): Promise<void> {
    const service = this._statsService;
    if (!service) return;
    const seq = (this._detailStatsSeq.get(entityId) ?? 0) + 1;
    this._detailStatsSeq.set(entityId, seq);
    const points = await service.getDetailStats(entityId, isCounter, this._chartRangeDays);
    if (this._detailStatsSeq.get(entityId) !== seq || this._statsService !== service) return;
    const updated = new Map(this._detailStatsData);
    updated.set(entityId, points);
    this._detailStatsData = updated;
    void this._askStatisticsBegin(entityId, isCounter, points);
  }

  /** A series that starts inside its range switches the longer ranges off
   *  (they would draw the same), unless older statistics lie behind a gap:
   *  ask where the sensor's statistics begin (renderers/sparkline.ts). */
  private async _askStatisticsBegin(entityId: string, isCounter: boolean, points: StatisticsPoint[]): Promise<void> {
    const service = this._statsService;
    if (!service || this._chartRangeDays >= LONGEST_DAYS) return;
    if (beginsInside(points, this._chartRangeDays, Date.now()) === null) return;
    const begin = await service.getStatisticsBegin(entityId, isCounter);
    const key = miniSeriesKey(entityId, isCounter);
    if (this._statisticsBegin.has(key) && this._statisticsBegin.get(key) === begin) return;
    const known = new Map(this._statisticsBegin);
    known.set(key, begin);
    this._statisticsBegin = known;
  }

  /** The statistics a task page draws: its rule's first sensor for the
   *  chart, and every sensor of the rule for the small trend in each sensor
   *  row (renderers/sparkline.ts). An AND/OR rule has no first sensor at
   *  all. */
  private _fetchRuleStats(task: MaintenanceTask | null | undefined): void {
    const tc = task?.trigger_config;
    if (!tc) return;
    // The state timeline and the runtime bars load their sensors themselves;
    // a row of a state, code or runtime rule draws no trend (hasTrend).
    const entityId = drawsItself(tc) ? undefined : seriesEntity(tc);
    if (entityId) this._fetchDetailStats(entityId, isCounterTrigger(tc));
    for (const s of ruleSensors(tc)) {
      if (s.entityId !== entityId && hasTrend(s.cond)) void this._fetchDetailStats(s.entityId, isCounterTrigger(s.cond));
    }
  }

  /** Chart range chips (7/30/90/365 d): persist the choice and refetch the
   *  open task's stats at the new window. */
  _setChartRange(days: number): void {
    if (days === this._chartRangeDays) return;
    this._chartRangeDays = days;
    try { lsSet(LS_KEYS.chartRange, String(days)); } catch { /* private mode */ }
    const task = this._selectedEntryId && this._selectedTaskId
      ? this._getTask(this._selectedEntryId, this._selectedTaskId)
      : null;
    // The state timeline and the runtime bars load their own range.
    const entityId = drawsItself(task?.trigger_config) ? undefined : seriesEntity(task?.trigger_config);
    if (entityId) {
      // Drop the stale-range series so the chart shows its loading state.
      const updated = new Map(this._detailStatsData);
      updated.delete(entityId);
      this._detailStatsData = updated;
      void this._fetchDetailStats(entityId, isCounterTrigger(task!.trigger_config));
    }
  }

  _setHideOutliers(hide: boolean): void {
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
        const entityId = task.battery_fleet_task ? undefined : seriesEntity(task.trigger_config);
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
            writeObjectsCache(next, this._stats ?? null, this._lookKnown ? {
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
          // in historyCtx (panel/task-detail-context), so a pushed completion
          // stayed invisible there.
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

  get _taskRows(): TaskRow[] {
    return this._rowsFiltered(true);
  }

  /** The task rows under the panel's filters; ``filterStatus`` false leaves the
   *  status filter out — the Today tab's sections are statuses, and a
   *  status picked on the dashboard emptied it without a word (bug audit
   *  2026-10-16, P5). */
  _rowsFiltered(filterStatus: boolean, search = filterStatus): TaskRow[] {
    // Everything the rows below read, and how they are sorted.
    const inputs = [
      this._objects, this._groups, this._listSearch, this._showArchived, this._filterStatus, this._filterUser, this._filterLabel,
      this._filterPlace, this._filterPriority, this._sortMode, this.hass?.areas, this.hass?.user?.id, this._usersVersion,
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
    const query = search ? this._listSearch.trim() : "";
    for (const obj of this._objects) {
      for (const task of obj.tasks) {
        // The toolbar's search, over what a row shows.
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

  _getObject(entryId: string): MaintenanceObjectResponse | undefined {
    return this._objects.find((o) => o.entry_id === entryId);
  }

  _getTask(entryId: string, taskId: string): MaintenanceTask | undefined {
    const obj = this._getObject(entryId);
    return obj?.tasks.find((t) => t.id === taskId);
  }

  // --- Navigation ---

  /** #170: the "#8.3" chip in front of a list row's name, when the setting is on. */
  _listRef(entryId: string, taskId: string) {
    if (!this._refsInLists) return nothing;
    const obj = this._getObject(entryId);
    return renderRefChip(taskRef(obj?.object, obj?.tasks.find((tk) => tk.id === taskId)));
  }

  /** The "#8" chip in front of an object's name in cards / tables, when the setting is on. */
  _objRef(obj: HasRef | null | undefined) {
    return this._refsInLists ? renderRefChip(objectRef(obj)) : nothing;
  }

  /** Push a browser history entry so the back button navigates within the
   *  panel. An in-app deep link arrives on the entry HA's navigate() just
   *  pushed — that one is taken over instead (see the deep-link
   *  controller's onLocationChanged). */
  private _pushPanelState(view: View, entryId?: string | null, taskId?: string | null, areaId?: string | null): void {
    this._links.opened();
    const state = { msp_view: view, msp_entry: entryId || null, msp_task: taskId || null, msp_area: areaId || null };
    if (this._links.inPlace) history.replaceState(state, "");
    else history.pushState(state, "");
  }

  /** Handle browser back/forward button. */
  private _onPopState(e: PopStateEvent): void {
    const entry = e.state as PanelState | null;
    if (!entry?.msp_view) {
      // No panel state → we're leaving the panel, let HA handle it
      return;
    }
    // Back in the middle of a reload: the load ends on the entry stepped to.
    if (this._links.reloadState) this._links.reloadState = entry;
    // Back onto a task deleted since read "Task not found." and nothing else.
    const s = this._links.stillThere(entry);
    // A dialog of Home Assistant's own (the date picker opened from the
    // complete dialog, an entity's more-info) puts an entry on the history
    // and steps back off it when it closes. That lands on the entry of the
    // view already on screen, and applying it dropped what the entry does
    // not record: the task docked beside the dashboard list closed under
    // the dialog a date had just been picked for (browser walkthrough
    // 2026-12-12).
    if (this._showsPanelState(s)) return;
    this._applyPanelState(s);
  }

  /** Whether a history entry describes what is on screen. The task docked
   *  beside the dashboard list is not recorded on its entry (_showTask), so
   *  an overview entry without a task matches whatever is docked. */
  _showsPanelState(s: PanelState): boolean {
    if (s.msp_view !== this._view) return false;
    if (this._view === "overview" && !s.msp_entry && !s.msp_task) return true;
    return (s.msp_entry || null) === this._selectedEntryId
      && (s.msp_task || null) === this._selectedTaskId
      && (s.msp_area || null) === this._selectedAreaId;
  }

  /** Show the view a history entry describes, without pushing another one
   *  (back / forward, and a reload). */
  _applyPanelState(s: PanelState): void {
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
  _showOverview(back = false): void {
    this._pushPanelState("overview");
    if (back && this._view !== "overview") this._restoreListScroll = true;
    this._view = "overview";
    this._selectedEntryId = null;
    this._selectedTaskId = null;
    this._moreMenuOpen = false;
    if (!back) this._scrollContentToTop();
  }

  _showAllObjects(): void {
    this._pushPanelState("all_objects");
    this._view = "all_objects";
    this._bulk.objMode = false;
    this._bulk.objSelected = new Set();
    this._selectedEntryId = null;
    this._selectedTaskId = null;
    this._scrollContentToTop();
  }

  // #130: instance-wide parts inventory, sibling view of All objects.
  _showAllParts(): void {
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

  async _loadAllParts(): Promise<void> {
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
      void onPartsFind(this);
    }
  }

  // #191: the areas page (sibling of All objects / All parts) and one area.
  _showAllAreas(): void {
    this._pushPanelState("all_areas");
    this._view = "all_areas";
    this._selectedEntryId = null;
    this._selectedTaskId = null;
    this._scrollContentToTop();
  }

  _showArea(areaId: string): void {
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
  _ensureAreaUi(): void {
    // A failed chunk fetch (connection blip) is retried on the next render.
    this._areaUi ??= Promise.all([import("./components/areas-view"), import("./components/area-view")])
      .catch(() => { this._areaUi = null; });
  }

  /** v2.1.0 (Discussion #49 — @byoung79): tap a KPI value to auto-filter
   *  the task list. Empty string clears the filter (used by "Tasks" KPI). */
  _filterByStatus(status: string): void {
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
  get _allLabels(): string[] {
    const seen = new Set<string>();
    for (const obj of this._objects) {
      for (const task of obj.tasks) {
        for (const lb of task.labels || []) seen.add(lb);
      }
    }
    return [...seen].sort((a, b) => a.localeCompare(b));
  }

  /** 2026-10 places: the zones objects are maintained at, for the filter. */
  get _allPlaces(): { id: string; name: string }[] {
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
  _applyView(viewId: string): void {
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

  _openSavedViewsDialog(): void {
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
  _scrollContentToTop(): void {
    requestAnimationFrame(() => {
      const content = this.shadowRoot?.querySelector(".content");
      // At once: a smooth glide showed the new page at the old list's
      // offset first, and over the virtual list every frame of it drew
      // rows (perf 2026-11-02).
      if (content) content.scrollTop = 0;
    });
  }

  /** #225: a new object inside this one — the object dialog with its
   *  parent set. */
  _addSubObject(parentEntryId: string): void {
    void this._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openCreate(parentEntryId));
  }

  /** #225: the objects that can move inside `parentEntryId`: not itself,
   *  not one it sits inside (the server refuses the cycle), not one already
   *  directly inside it. Archived and battery-fleet objects stay out, as
   *  they have no Add sub-object of their own. Named by their path, like
   *  the object dialog's parent choices. */
  _moveHereChoices(parentEntryId: string): Array<{ value: string; label: string }> {
    const objs = this._objects;
    const above = new Set(ancestorsOf(objs, parentEntryId).map((o) => o.entry_id));
    return objs
      .filter((o) => o.entry_id !== parentEntryId && !above.has(o.entry_id) && o.object.parent_entry_id !== parentEntryId && nests(o))
      .map((o) => ({ value: o.entry_id, label: objectPath(objs, o) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  /** #225: Add sub-object › Move an existing object here. The object
   *  leaves the one it sat in, if any; what is inside it comes along. */
  async _moveObjectHere(parentEntryId: string): Promise<void> {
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

  _toggleSubObjMenu(anchor: "head" | "more"): void {
    if (this._subObjMenu && this._subObjMenu !== anchor) this._subObjMenu = null;
    this._togglePopup("sub-object", () => this._subObjMenu !== null, (v) => { this._subObjMenu = v ? anchor : null; });
  }

  _closeSubObjMenu(): void {
    this._subObjMenu = null;
  }

  _showObject(entryId: string, section: ObjectSection | null = null): void {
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
  _toggleObjectSection(section: ObjectSection): void {
    const next = new Set(this._objectSectionsCollapsed);
    const open = this._objectSectionOverride === section || !next.has(section);
    if (open) next.add(section); else next.delete(section);
    if (this._objectSectionOverride === section) this._objectSectionOverride = null;
    this._objectSectionsCollapsed = next;
    lsSet(LS_KEYS.objectSections, JSON.stringify([...next]));
  }

  /** Master-detail split is active: wide panel, dashboard tab, no bulk. */
  _splitActive(): boolean {
    return this.split && !this.narrow && !this.tight && this._view === "overview" && this._overviewTab === "dashboard" && !this._bulk.mode;
  }

  /** A task detail is on screen — the full page OR the docked split pane.
   *  The refetch gates keyed on `_view === "task"` alone left the docked
   *  detail's history frozen after a pushed completion or a data refresh
   *  (bug review 2026-09-04). */
  private _detailOpen(): boolean {
    return (this._view === "task" || this._splitActive() || this._objectSplitActive()) && !!this._selectedEntryId && !!this._selectedTaskId;
  }

  /** The object page as master-detail (wide panel): a task docks on
   *  the right like on the dashboard and the object page stays. At 2560 and
   *  4K the page ran one column across the whole width and every task opened
   *  as a page of its own. */
  _objectSplitActive(): boolean {
    return this.split && !this.narrow && !this.tight && this._view === "object" && !this._bulk.objMode;
  }

  /** The docked detail's breadcrumb opens the full task page (a no-op on
   *  the page itself). Assigning `_view` alone pushed no history entry —
   *  Back then left the panel instead of returning to the list — and kept
   *  the list's scroll offset (bug review 2026-09-04). The detail's tab,
   *  history filter and full history carry over: they are already loaded. */
  _showFullTaskPage(entryId: string, taskId: string): void {
    if (this._view === "task") return;
    this._pushPanelState("task", entryId, taskId);
    this._view = "task";
    this._selectedEntryId = entryId;
    this._selectedTaskId = taskId;
    this._scrollContentToTop();
  }

  _showTask(entryId: string, taskId: string): void {
    // Master-detail split (2026-09-01): same data prep, but no view switch
    // and no history entry — the detail docks on the right like a mail
    // client's preview pane. The detail's breadcrumb (showTaskView) still
    // opens the full page.
    // The object page docks its own tasks the same way; the entry keeps the
    // docked task, so a reload brings it back.
    const objectDock = this._objectSplitActive() && entryId === this._selectedEntryId;
    if (objectDock) history.replaceState({ ...(history.state as PanelState | null), msp_task: taskId }, "");
    if (this._splitActive() || objectDock) {
      this._links.opened(true);
      this._selectedEntryId = entryId;
      this._selectedTaskId = taskId;
      this._activeTab = "overview";
      this._historyFilter = null;
      this._historySearch = "";
      this._sticky.reset();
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

  /** The docked task goes away; the list beside it stays as it is. False:
   *  none is docked (its own page, a narrow panel). */
  _closeDockedTask(): boolean {
    const onObject = this._objectSplitActive();
    if (!this._selectedTaskId || !(onObject || this._splitActive())) return false;
    if (onObject) history.replaceState({ ...(history.state as PanelState | null), msp_task: null }, "");
    else this._selectedEntryId = null;
    this._selectedTaskId = null;
    this._moreMenuOpen = false;
    return true;
  }

  // --- Toast ---

  /** Home Assistant's own toast, at the foot of the screen as for every
   *  HA message. */
  _showToast(msg: string): void {
    haToast(this, msg);
  }

  /** A toast with an action button (label defaults to Undo). Used for
   *  reversible actions (archive) and follow-up shortcuts (configure the
   *  freshly adopted task). Longer-lived so the user has time to react. */
  private _showActionToast(msg: string, label: string, action: () => void): void {
    this._showUndoToast(msg, action, label);
  }

  /** `label`: the button's text when it is not Undo. */
  _showUndoToast(msg: string, undo: () => void, label = ""): void {
    haToast(this, msg, { text: label || t("undo", this._lang), action: undo });
  }

  // --- Adopt problem sensors ---

  _openAdoptProblemSensors(): void {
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
      this._showToast(msg);
    }
  }

  // --- Suggested setups (integration signatures, v2.28) ---

  async _setupBatteryFleet(): Promise<void> {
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
    this._showToast(t("battery_fleet_setup_done", this._lang));
  }

  _openSuggestedSetups(): void {
    void this._ui<MaintenanceSuggestedSetupsDialog>("maintenance-suggested-setups-dialog")
      .then((d) => d?.open());
  }

  private _onResetsWired(e: CustomEvent): void {
    const count = e.detail?.wired ?? 0;
    this._showToast(countText("reset_offers_done", "reset_offers_done_one", count, this._lang, "count"));
    this._resetOffersLoaded = false;
    this._resetOffersCount = 0;
    this._maybeLoadResetOffers();
    this._loadData();
  }

  private _onSetupsAdopted(e: CustomEvent): void {
    const tasks = e.detail?.tasks_created ?? 0;
    this._showToast(countText("setups_done", "setups_done_one", tasks, this._lang, "tasks"));
    this._loadData();
  }

  // --- Actions ---

  /** Run a mutating WS action: loading state, data reload, and — on failure —
   *  the SERVER's error message as the toast. The ~16 hand-written action
   *  methods had drifted (most swallowed the server message behind a generic
   *  "Action failed", three never set _actionLoading, one skipped the reload).
   *  Returns the result payload, or null when the call failed (toast shown). */
  async _runAction<T = Record<string, unknown>>(
    msg: Record<string, unknown>,
    opts?: { successToast?: string },
  ): Promise<T | null> {
    // helpers/ws-run runWs bound to the panel's busy flag, reload and toast.
    const res = await runWs<T>(this, msg, {
      busy: (b) => { this._actionLoading = b; },
      reload: () => this._loadData(),
      successToast: opts?.successToast,
      onSuccess: (m) => this._showToast(m),
      onError: (m) => this._showToast(m),
    });
    return res === undefined ? null : ((res ?? {}) as T);
  }

  async _deleteObject(entryId: string): Promise<void> {
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const ok = await dlg?.confirm({
      title: t("delete", this._lang),
      message: await deleteObjectMessage(this.hass, entryId, this._getObject(entryId)?.object.name ?? "", this._lang),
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

  async _duplicateObject(entryId: string): Promise<void> {
    const res = await this._runAction<{ entry_id?: string }>(
      { type: "maintenance_supporter/object/duplicate", entry_id: entryId },
      { successToast: t("object_duplicated", this._lang) },
    );
    if (res?.entry_id) this._showObject(res.entry_id);
  }

  async _deleteTask(entryId: string, taskId: string): Promise<void> {
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const extra = await askDeleteTask(dlg, this._getTask(entryId, taskId), this._lang);
    if (!extra) return;
    const res = await this._runAction({
      type: "maintenance_supporter/task/delete",
      entry_id: entryId,
      task_id: taskId,
      ...extra,
    });
    // Docked beside a list, the list stays; its own page has nothing left to
    // show and gives way to the object.
    if (res && !this._closeDockedTask()) this._showObject(entryId);
  }

  // v2.10.0: archive / unarchive a single task (reversible — no confirm).
  async _duplicateTask(entryId: string, taskId: string): Promise<void> {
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
  async _moveTask(entryId: string, taskId: string): Promise<void> {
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
  async _toggleArchiveTask(entryId: string, taskId: string, archived: boolean, undo = false): Promise<void> {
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
  async _togglePauseTask(entryId: string, taskId: string, paused: boolean, undo = false): Promise<void> {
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
  async _toggleArchiveObject(entryId: string, archived: boolean, undo = false): Promise<void> {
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
  async _togglePauseObject(entryId: string, paused: boolean, undo = false): Promise<void> {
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
  _replaceObject(entryId: string, obj: MaintenanceObject): void {
    void this._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openReplace(entryId, obj));
  }

  private _onObjectReplaced = async (e: CustomEvent<{ entry_id?: string; device_swap?: DeviceSwap }>): Promise<void> => {
    // " · ": the replaced line carries no full stop in every language.
    this._showToast([t("object_replaced", this._lang), this._deviceSwapText(e.detail.device_swap)].filter(Boolean).join(" · "));
    try { await this._loadData(); } catch { /* subscription will sync */ }
    if (e.detail.entry_id) this._showObject(e.detail.entry_id);
  };

  private _onObjectSaved = async (e: CustomEvent<{ device_swap?: DeviceSwap; created?: CreatedRef }>): Promise<void> => {
    const swap = this._deviceSwapText(e.detail?.device_swap);
    if (swap) this._showToast(swap);
    await this._onDialogEvent();
    this._offerCreated(e.detail?.created);
  };

  private _onTaskSaved = async (e: CustomEvent<{ created?: CreatedRef } | null>): Promise<void> => {
    await this._onDialogEvent();
    this._offerCreated(e.detail?.created);
  };

  /** "Created: Dryer" with *Open*: the dialog closed on a list that may be
   *  filtered, sorted or a page away, and nothing led to the new one. */
  private _offerCreated(created: CreatedRef | undefined): void {
    if (!created) return;
    this._showActionToast(t("created_named", this._lang).split("{name}").join(created.name), t("doc_open", this._lang), () => {
      if (created.taskId) this._showTask(created.entryId, created.taskId);
      else this._showObject(created.entryId);
    });
  }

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

  async _applySuggestion(entryId: string, taskId: string, interval: number): Promise<void> {
    await this._runAction({
      type: "maintenance_supporter/task/apply_suggestion",
      entry_id: entryId,
      task_id: taskId,
      interval: interval,
    });
  }

  _openSeasonalOverrides(task: MaintenanceTask): void {
    const dlg = this.shadowRoot!.querySelector<SeasonalOverridesDialog>("maintenance-seasonal-overrides-dialog");
    if (!dlg || !this._selectedEntryId) return;
    const overrides = task.adaptive_config?.seasonal_overrides as Record<number, number> | null | undefined;
    dlg.open(this._selectedEntryId, task.id, overrides);
  }

  async _reanalyzeInterval(entryId: string, taskId: string): Promise<void> {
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
      );
    } else {
      this._showToast(t("reanalyze_insufficient_data", this._lang));
    }
  }

  async _promptSkipTask(entryId: string, taskId: string): Promise<void> {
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

  /** #323: *Ordered...* / *Cancel order* on a buy reminder: record the
   *  order of its part in the shelf's small form, or take the order back
   *  (`ask`: with a question first, where the button is only a glyph). */
  async _partOrderAction(entryId: string, taskId: string, ask = false): Promise<void> {
    const part = buyTaskPart(this._objects, entryId, this._getTask(entryId, taskId));
    if (!part || !this.hass || this._isOperator) return;
    const done = part.on_order
      ? await cancelPartOrder(this.hass, entryId, part, {
          lang: this._lang,
          ask,
          busy: (b) => { this._actionLoading = b; },
          onError: (m) => this._showToast(m),
        })
      : await recordPartOrder(this.hass, entryId, part, this._lang);
    if (done) await this._loadData();
  }

  async _promptResetTask(entryId: string, taskId: string): Promise<void> {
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

  /** Move the due date; resolves with the server's refusal (a day gone,
   *  too far out, a task that is done) or null. */
  private async _postponeTask(entryId: string, taskId: string, until: string): Promise<string | null> {
    let refusal: string | null = null;
    await runWs(this, { type: "maintenance_supporter/task/postpone", entry_id: entryId, task_id: taskId, until }, {
      busy: (b) => { this._actionLoading = b; },
      reload: () => this._loadData(),
      successToast: t("postponed", this._lang),
      onSuccess: (m) => this._showToast(m),
      onError: (m) => { refusal = m; },
    });
    return refusal;
  }

  /** The prompt stays open until a date went through: an empty field and a
   *  refused date are said under the field, with the date still in it. */
  async _promptPostponeTask(entryId: string, taskId: string): Promise<void> {
    const dlg = this.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    if (!dlg) return;
    const label = t("postpone_date_label", this._lang);
    await dlg.prompt({
      title: t("postpone", this._lang),
      message: t("postpone_date_prompt", this._lang),
      confirmText: t("postpone", this._lang),
      inputLabel: label,
      inputType: "date",
      submit: (value) => (value
        ? this._postponeTask(entryId, taskId, value)
        : Promise.resolve(t("err_required", this._lang).replace("{field}", label))),
    });
  }

  async _snoozeTask(entryId: string, taskId: string): Promise<void> {
    // Now reloads like every sibling action — this was the one mutation that
    // skipped the refresh, leaving the snoozed due date stale until the next
    // poll.
    // #193: say for how long — the task itself shows no change.
    const res = await this._runAction<SnoozeResult>(
      { type: "maintenance_supporter/task/snooze", entry_id: entryId, task_id: taskId },
    );
    if (res) this._showToast(snoozedMessage(res, this._lang));
  }

  _dismissSuggestion(entryId?: string, taskId?: string): void {
    if (entryId && taskId) {
      this._dismissedSuggestions.add(`${entryId}_${taskId}`);
    }
    this.requestUpdate();
  }

  // v1.3.0: silent complete-via-QR. Tries the quick endpoint first; if the
  // task has no quick_complete_defaults configured, falls back to the
  // normal complete dialog so the user is never stuck after a scan.
  async _handleQuickComplete(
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
      this._showToast(outcome.message);
      return;
    }
    if (outcome.undo) this._offerUndo(entryId, taskId, t("quick_complete_success", this._lang));
    else this._showToast(t("quick_complete_success", this._lang));
    // Silent success: the list must reflect the completion right away — the
    // subscription delta may lag or be coalesced.
    try { await this._loadData(); } catch { /* subscription will sync */ }
  }

  /** Open a manual-tagged document from the objects table / object header:
   *  web-links directly, stored files through a signed path (the same
   *  Companion-safe recipe as the documents section). */
  _openManualDoc(doc: ManualDocRef): void {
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
   *  header and any other open surface agree. False: the server refused. */
  _setChecklistItem(entryId: string, taskId: string, item: string, done: boolean): Promise<boolean> {
    const key = `${entryId}/${taskId}`;
    this._checklistPending.set(key, { ...(this._checklistPending.get(key) ?? {}), [item]: done });
    const run = this._checklistChain.then(async () => {
      const task = this._getObject(entryId)?.tasks.find((x) => x.id === taskId);
      if (!task) return false;
      const pending = this._checklistPending.get(key) ?? {};
      const state: Record<string, boolean> = {};
      // #139: a phased task ticks the checklist of the phase currently due.
      const steps = effectivePhase(task)?.checklist ?? (task.checklist || []);
      for (const step of steps) {
        state[step] = step in pending ? pending[step] : (task.checklist_progress?.[step] ?? false);
      }
      const res = await this._runAction({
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
      // A tick that went down with an earlier refused send is refused too.
      return res !== null && state[item] === done;
    });
    this._checklistChain = run.catch(() => undefined);
    return run;
  }

  /** Every Complete in the panel. A task with Quick complete (#233)
   *  completes in one tap; `details` (Complete with details…, a past
   *  completion) and the QR scan's own fallback open the dialog. */
  _openCompleteDialog(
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

  _openQrForObject(entryId: string, objectName: string): void {
    void this._ui<MaintenanceQrDialog>("maintenance-qr-dialog")
      .then((dlg) => dlg?.openForObject(entryId, objectName));
  }

  _openQrForTask(entryId: string, taskId: string, objectName: string, taskName: string): void {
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
    this._showToast(res.message);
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
        ${this.narrow || this._view !== "overview" ? renderHeader(this) : nothing}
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
        @task-saved=${this._onTaskSaved}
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
      ${this._palette.render()}
      ${this._gallery.render()}
    `;
  }

  /** The page below the header. The overview and All objects are kept while
   *  another page is open (Lit's cache holds their DOM, detached), so Back
   *  puts the list back as it was, scrolled where it was, instead of building
   *  it again: the rows, the stats, the tab bar and the toolbar (perf
   *  2026-11-02). Any other page comes as an array, which the cache does not
   *  keep: it is built afresh and its sections load their data, as before. */
  private _renderView(): unknown {
    if (this._view === "overview") return renderOverview(this);
    if (this._view === "all_objects") return renderAllObjects(this);
    return [this._view === "all_parts"
      ? renderAllParts(this)
      : this._view === "all_areas"
      ? renderAllAreas(this)
      : this._view === "area"
      ? renderArea(this)
      : this._view === "object"
      ? renderObjectDetail(this)
      : renderTaskDetail(this)];
  }

  /** v2.0.0: intercept ll-custom open-task events from the embedded calendar
   *  card so we navigate within the panel (using _showTask) instead of
   *  letting the document-level dialog-mount handler open a duplicate
   *  dialog on top. The handler stops propagation so the document listener
   *  (registered by the dashboard-strategy bundle) doesn't also fire. */
  /** The embedded calendar card asks to open a task: the panel shows the
   *  task page and claims the request, so the card opens no dialog (FE-4). */
  _onCalendarOpenTask = (e: Event): void => {
    const detail = (e as CustomEvent<{ entry_id?: string; task_id?: string }>).detail;
    if (detail?.entry_id && detail.task_id) {
      e.preventDefault();
      e.stopPropagation();
      this._showTask(detail.entry_id, detail.task_id);
    }
  };

  _onCalendarLlCustom = (e: Event): void => {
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
  _statusBadge(task: StatusLike) {
    return renderStatusBadge(task, this._lang);
  }

  _setOverviewTab(tab: OverviewTab): void {
    this._overviewTab = tab;
    try { lsSet(LS_KEYS.overviewTab, tab); } catch { /* private mode */ }
    this._scrollContentToTop();
  }

  /** Everyone a task is meant for (helpers/assignees), as avatars: the
   *  responsible person, else everyone it is shared with (#232). */
  _peopleOf(task: { responsible_user_id?: string | null; assignee_pool?: string[] | null }): Array<PersonDisplay | null> {
    return taskUserIds(task).map((id) => this._userService?.getPerson(id) ?? null);
  }

  _toggleFilterPane(): void {
    this._filterPaneOpen = !this._filterPaneOpen;
    lsSet(LS_KEYS.filterPane, this._filterPaneOpen ? "1" : "");
  }

  _setGroupBy(mode: GroupByMode): void {
    this._groupByMode = mode;
    this._activeViewId = "";
    lsSet(LS_KEYS.groupBy, mode);
  }

  _setSortMode(mode: SortMode): void {
    this._sortMode = mode;
    this._activeViewId = "";
    lsSet(LS_KEYS.taskSort, mode);
  }

  _onListSearchInput(value: string): void {
    this._listSearchDraft = value;
    clearTimeout(this._listSearchTimer);
    this._listSearchTimer = window.setTimeout(() => this._setListSearch(this._listSearchDraft), LIST_SEARCH_PAUSE_MS);
  }

  /** The search in force at once (the clear button, the pause after typing). */
  _setListSearch(value: string): void {
    clearTimeout(this._listSearchTimer);
    this._listSearchDraft = value;
    this._listSearch = value;
  }

  /** Every filter of the overview off (the filter pane's clear button). */
  _clearFilters(): void {
    this._filterStatus = "";
    this._filterUser = null;
    this._filterLabel = null;
    this._filterPlace = "";
    this._filterPriority = "";
    this._activeViewId = "";
  }

  async _onSettingsChanged(): Promise<void> {
    await this._loadData();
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

  _toggleNewMenu(): void {
    this._togglePopup("new", () => this._newMenuOpen, (v) => { this._newMenuOpen = v; });
  }

  _closeNewMenu(): void {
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
  _isYoungInstall(): boolean {
    const objs = this._objects.filter((o) => !o.object?.battery_fleet);
    const tasks = objs.reduce((n, o) => n + o.tasks.length, 0);
    return objs.length < 3 && tasks < 8;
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

  _toggleObjMenu(): void {
    this._togglePopup("object", () => this._objMenuOpen, (v) => { this._objMenuOpen = v; });
  }

  _closeObjMenu(): void {
    this._objMenuOpen = false;
  }

  _toggleMoreMenu(): void {
    this._togglePopup("more", () => this._moreMenuOpen, (v) => { this._moreMenuOpen = v; });
  }

  _closeMoreMenu(): void {
    this._moreMenuOpen = false;
  }

  _toggleSection(key: string): void {
    const next = new Set(this._collapsedSections);
    if (next.has(key)) next.delete(key); else next.add(key);
    this._collapsedSections = next;
    try { lsSet(LS_KEYS.collapsedSections, JSON.stringify([...next])); } catch { /* private mode */ }
  }

  /** Full history for the OPEN task (list payloads are truncated to the
   *  most recent window). null until loaded; a failure — e.g. an older
   *  backend without `task/history` — falls back to the truncated list. */
  @state() _fullHistory: { entryId: string; taskId: string; entries: HistoryEntry[] } | null = null;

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

  /** v2.2.0: open the in-place history-edit dialog for the given entry.
   *  After save, the dialog fires `history-entry-saved` which we listen
   *  for in the template to trigger a data refresh. */
  _openHistoryEdit(entry: HistoryEntry): void {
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
