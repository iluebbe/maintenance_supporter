/** Deep links into the panel: the query a QR code, a dashboard button or
 * a notification opens it with (`?entry_id=`, `?tab=`, `?view=`,
 * `?barcode=`, `?ms_action=` …), the card's presets (#174), and the view a
 * reload comes back to. Each link is followed once and taken off the
 * address. */

import type { ReactiveController } from "lit";
import { OVERVIEW_TABS, type OverviewTab } from "../helpers/overview-tabs";
import { LS_KEYS, lsSet } from "../helpers/storage-keys";
import { areaKeyOf } from "../helpers/area-history";
import type { MaintenanceObjectDialog } from "../components/object-dialog";
import { OBJECT_SECTIONS, type ObjectSection, type PanelState, SORT_MODES, type SortMode, STATUS_FILTERS, type View } from "./types";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this controller reads and calls on the panel. */
export type DeepLinkHost = Pick<
  MaintenanceSupporterPanel,
  | "addController" | "embedded" | "hass" | "panel" | "presets" | "shadowRoot" | "_activeViewId" | "_applyPanelState"
  | "_applyView" | "_ensureLazyUi" | "_features" | "_filterByStatus" | "_getObject" | "_getTask"
  | "_handleQuickComplete" | "_moreMenuOpen" | "_objects" | "_openCompleteDialog" | "_overviewTab"
  | "_partsCodeTarget" | "_partsFindPending" | "_partsQuery" | "_promptSkipTask" | "_savedViews"
  | "_scrollContentToTop" | "_selectedAreaId" | "_selectedEntryId" | "_selectedTaskId" | "_setOverviewTab"
  | "_showAllAreas" | "_showAllParts" | "_showArea" | "_showObject" | "_showOverview" | "_showTask" | "_sortMode"
  | "_ui" | "_view"
>;

const OVERVIEW: PanelState = { msp_view: "overview", msp_entry: null, msp_task: null };

export class DeepLinkController implements ReactiveController {
  /** Once per element instance — deliberately NOT reset on disconnect: HA
   *  re-attaches the card element on edit-mode toggles and view switches,
   *  and a reset flipped a user who had moved off the preset tab back onto
   *  it every time (bug audit 2026-09-12). */
  presetsApplied = false;
  /** #174: the pathname the panel was mounted on. Embedded, deep links are
   *  only ours while the page is still on that path — HA fires
   *  `location-changed` before it swaps the DOM, so a card that is about to
   *  be detached would otherwise consume another view's `?tab=` (bug audit
   *  2026-09-12). */
  mountPath: string | null = null;
  handled = false;
  /** The view a reload left on this history entry (see the panel's updated()). */
  reloadState: PanelState | null = null;
  /** Set while an in-app deep link (see onLocationChanged) is routed: the
   *  panel's _pushPanelState replaces HA's freshly pushed entry instead of
   *  pushing. */
  inPlace = false;
  /** Objects + saved views have arrived at least once — deep links that
   *  reference them are routable. */
  initialLoadDone = false;

  constructor(private readonly host: DeepLinkHost) {
    host.addController(this);
  }

  hostConnected(): void {
    this.mountPath = window.location.pathname;
  }

  /** `presetsApplied` survives on purpose (see its declaration). */
  hostDisconnected(): void {
    this.initialLoadDone = false;
    this.handled = false;
  }

  /** The view a reload left on this history entry, taken back once the
   *  objects are in; a deep link in the URL wins, and an object or task
   *  deleted meanwhile lands on the overview. */
  restoreAfterReload(linked: boolean): void {
    const s = this.reloadState;
    this.reloadState = null;
    if (!s?.msp_view || linked || this.handled) return;
    if (this._gone(s)) {
      history.replaceState(OVERVIEW, "");
      return;
    }
    this.host._applyPanelState(s);
  }

  /** Whether what a history entry shows was deleted since. */
  private _gone(s: PanelState): boolean {
    return ((s.msp_view === "object" || s.msp_view === "task") && !this.host._getObject(s.msp_entry ?? "")) ||
      (s.msp_view === "task" && !this.host._getTask(s.msp_entry ?? "", s.msp_task ?? "")) ||
      (s.msp_view === "area" && !this.host._objects.some((o) => areaKeyOf(o.object) === s.msp_area));
  }

  /** The entry Back or Forward went to, or what takes its place when that was
   *  deleted since: a task's object, else the overview. The entry is changed
   *  with it. Before the objects are in, nothing is known to be gone. */
  stillThere(s: PanelState): PanelState {
    if (!this.initialLoadDone || !this._gone(s)) return s;
    const next: PanelState = s.msp_view === "task" && this.host._getObject(s.msp_entry ?? "")
      ? { msp_view: "object", msp_entry: s.msp_entry, msp_task: null }
      : OVERVIEW;
    history.replaceState(next, "");
    return next;
  }

  /** Something was opened while the objects of a reload were still on their
   *  way: it stays, and the page from before the reload does not come over
   *  it. `docked`: beside the list, which has no entry of its own. */
  opened(docked = false): void {
    if (!this.reloadState) return;
    this.reloadState = null;
    if (docked) history.replaceState(OVERVIEW, "");
  }

  /** In-app navigation to the panel while it is already mounted (#160): HA's
   *  navigate() — a dashboard button's navigation_path, a notification tap
   *  with the app open — fires `location-changed` and, since the panel path
   *  is unchanged, neither remounts us nor hands over a new route object
   *  (verified on HA 2026.7: the route stays identical for a query-only
   *  navigation). The URL is the only signal, so re-read the deep-link
   *  params from it. Navigations away from the panel are not ours. */
  onLocationChanged(): void {
    if (!this.initialLoadDone || !window.location.search) return;
    // Embedded in a card (#174): the dashboard's path is ours, whatever it
    // is — but only the one we were mounted on. A navigation to ANOTHER
    // view carrying `?tab=` fires while this element is still attached and
    // must be left alone (bug audit 2026-09-12).
    if (this.host.embedded && this.mountPath !== null && window.location.pathname !== this.mountPath) return;
    if (!this.host.embedded) {
      const base = `/${typeof this.host.panel?.url_path === "string" ? this.host.panel.url_path : "maintenance-supporter"}`;
      const path = window.location.pathname;
      if (path !== base && !path.startsWith(`${base}/`)) return;
    }
    this.handled = false;
    // HA's navigate() already pushed the entry for this URL (state null), so
    // the show*() helpers must take that entry over instead of stacking a
    // second one — Back from a deep-linked task page needed two presses, the
    // first landing on the state-less entry _onPopState ignores (bug review
    // 2026-09-04 follow-up, same class as the overview branch).
    this.inPlace = true;
    try {
      this.handle();
    } finally {
      this.inPlace = false;
    }
    // Whatever the link did — a tab switch, a dialog, an unknown value — the
    // entry has to describe the view now on screen; a later Back onto a
    // state-less entry would restore nothing and leave the task page up.
    const state = history.state as { msp_view?: View } | null;
    if (!state?.msp_view) {
      history.replaceState({ msp_view: this.host._view, msp_entry: this.host._selectedEntryId, msp_task: this.host._selectedTaskId, msp_area: this.host._selectedAreaId }, "");
    }
  }

  handle(): void {
    if (this.handled) return;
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
      this.handled = true;
      cleanMsActionUrl();
      void this.host._ui<MaintenanceObjectDialog>("maintenance-object-dialog")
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
      this.handled = true;
      cleanMsActionUrl();
      this.host._partsQuery = partCode.slice(0, 80);
      this.host._partsCodeTarget = "";
      this.host._partsFindPending = true;
      this.host._showAllParts();
      return;
    }
    if (msAction === "open_vacation"
        || msAction === "open_budget"
        || msAction === "open_groups"
        || msAction === "open_settings") {
      this.handled = true;
      cleanMsActionUrl();
      // The Settings tab is admin-only (the tab bar hides it, the server
      // refuses its writes) — a non-admin following a banner link lands on
      // the dashboard instead of a tab-less settings view (bug review
      // 2026-09-04).
      if (!this.host.hass?.user?.is_admin) return;
      // Switch to the Settings tab — that's where Vacation/Budget/Groups live.
      this.host._overviewTab = "settings";
      // Hint the settings-view which sub-section to scroll to (its own
      // settings-view component reads this on attribute change). The view is
      // a lazy chunk — wait for it before poking at the element.
      void this.host._ensureLazyUi().then(() => requestAnimationFrame(() => {
        const settingsView = this.host.shadowRoot?.querySelector(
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
    if (this.host.embedded && !this.presetsApplied) {
      this.presetsApplied = true;
      const pt = this.host.presets?.tab ?? "";
      const pv = (this.host.presets?.view ?? "").trim();
      if (!params.has("tab") && (OVERVIEW_TABS as readonly string[]).includes(pt) && (pt !== "settings" || this.host.hass?.user?.is_admin)) {
        this.host._overviewTab = pt as OverviewTab;
      }
      if (!params.has("view") && pv) {
        const wanted = pv.toLowerCase();
        const match = this.host._savedViews.find((v) => v.id === pv) ?? this.host._savedViews.find((v) => v.name.trim().toLowerCase() === wanted);
        if (match) {
          this.host._overviewTab = "dashboard";
          this.host._applyView(match.id);
        }
      }
    }
    const tab = params.get("tab");
    const view = params.get("view");
    const sort = params.get("sort");
    const status = params.get("status");
    if (tab !== null || view !== null || sort !== null || status !== null) {
      cleanMsActionUrl();
      if (this.host._view !== "overview") {
        // In-app navigation to the overview from a task/object page: HA's
        // navigate() already pushed the entry for this location, so switch
        // in place — _showOverview()'s own push put a blank entry between
        // the two pages and Back needed two presses (bug review 2026-09-04).
        this.host._view = "overview";
        this.host._selectedEntryId = null;
        this.host._selectedTaskId = null;
        this.host._moreMenuOpen = false;
        this.host._scrollContentToTop();
      }
      // `?tab=settings` for a non-admin is an unknown value: the tab bar
      // hides Settings for them, and _setOverviewTab would have persisted
      // the choice across reloads (bug review 2026-09-04).
      if ((OVERVIEW_TABS as readonly string[]).includes(tab ?? "") && (tab !== "settings" || this.host.hass?.user?.is_admin)) {
        this.host._setOverviewTab(tab as OverviewTab);
      }
      if (view !== null) {
        const wanted = view.trim().toLowerCase();
        const match = this.host._savedViews.find((v) => v.id === view)
          ?? this.host._savedViews.find((v) => v.name.trim().toLowerCase() === wanted);
        if (match) {
          // Tab first: _applyView flips to the dashboard without persisting.
          if (this.host._overviewTab !== "dashboard") this.host._setOverviewTab("dashboard");
          this.host._applyView(match.id);
        }
      }
      if ((SORT_MODES as readonly string[]).includes(sort ?? "")) {
        this.host._sortMode = sort as SortMode;
        this.host._activeViewId = "";
        lsSet(LS_KEYS.taskSort, this.host._sortMode);
      }
      if (STATUS_FILTERS.includes(status ?? "")) {
        if (this.host._overviewTab !== "dashboard") this.host._setOverviewTab("dashboard");
        this.host._filterByStatus(status as string);
      }
    }

    // #191: `?area=<area_id>` opens that area's page (a dashboard button per
    // room); an area no object sits in lands on the areas list instead.
    const areaParam = params.get("area");
    if (areaParam && !params.get("entry_id")) {
      this.handled = true;
      cleanMsActionUrl();
      if (this.host._objects.some((o) => areaKeyOf(o.object) === areaParam)) this.host._showArea(areaParam);
      else this.host._showAllAreas();
      return;
    }

    let entryId = params.get("entry_id");
    if (!entryId) return;
    this.handled = true;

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

    // Validate that the referenced object exists. A task moved to another
    // object keeps its id, and its printed codes name the old object: they
    // opened that one's page without a word (bug round 2026-12-22, J7).
    const named = this.host._getObject(entryId);
    const moved = taskId && !named?.tasks.some((t) => t.id === taskId)
      ? this.host._objects.find((o) => o.tasks.some((t) => t.id === taskId))
      : undefined;
    const obj = moved ?? named;
    if (!obj) {
      this.host._showOverview();
      return;
    }

    entryId = obj.entry_id;

    // Navigate to the right view
    if (taskId) {
      const task = obj.tasks.find((t) => t.id === taskId);
      if (!task) {
        this.host._showObject(entryId, section);
        return;
      }
      this.host._showTask(entryId, taskId);
      if (action === "complete") {
        // The printed "Complete" QR IS the scan (docs: proof of presence) —
        // without via_tag_scan a require_tag_scan task refused the very
        // completion its own sticker opened (bug audit 2026-09-26).
        requestAnimationFrame(() => {
          this.host._openCompleteDialog(entryId, taskId, task.name, this.host._features.checklists ? task.checklist : undefined, this.host._features.adaptive && !!task.adaptive_config?.enabled, { viaTagScan: true });
        });
      } else if (action === "skip") {
        // The settings view prints "Skip" QR codes too; the scan used to
        // land on the plain task page with no skip prompt.
        requestAnimationFrame(() => {
          if (task.allow_skip !== false) void this.host._promptSkipTask(entryId, taskId);
        });
      } else if (action === "quick_complete") {
        // v1.3.0: silent complete using pre-configured defaults; falls back
        // to the normal dialog if the task has none.
        requestAnimationFrame(() => {
          this.host._handleQuickComplete(entryId, taskId, task);
        });
      }
    } else {
      this.host._showObject(entryId, section);
    }
  }
}
