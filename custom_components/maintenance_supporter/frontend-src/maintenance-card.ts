/** Maintenance Supporter Lovelace Card. */

import { LitElement, html, css, nothing } from "lit";
import { StatesRedrawGate } from "./helpers/hass-changes";
import { fetchObjects, fetchStatistics } from "./helpers/objects-fetch";
import { ObjectsFollower, firstObjects, liveObjects } from "./helpers/objects-hub";
import { mergeSubscriptionEvent } from "./helpers/subscription-merge";
import { CURRENT_USER, taskIsFor, taskUserIds } from "./helpers/assignees";
import { quickComplete, quickCompleteOn } from "./helpers/quick-complete";
import { completesItself } from "./helpers/completes-itself";
import { property, state } from "lit/decorators.js";
import {
  mdiCalendarClock, mdiCheck, mdiCheckboxBlankCircleOutline, mdiFileDocumentOutline, mdiLinkVariant, mdiPlaylistPlus, mdiPlusBox,
} from "@mdi/js";
import { syncLocaleFromHass, sharedStyles, t, ensureLocale, isLocaleLoaded, setProfilePrefs, formatDueDays, langOf, currencySymbolOf, syncCurrencyDecimals, taskTypeLabel} from "./styles";
import { openSignedDocument } from "./helpers/document-url";
import { isPhotoDocument } from "./helpers/document-categories";
import { isSafeLink } from "./helpers/url";
import { registerCustomCard } from "./helpers/register-card";
import { healCardRegistry } from "./helpers/registry-heal";
import { localizePickerWhenReady } from "./helpers/picker-i18n";
import type {
  HomeAssistant,
  MaintenanceObjectResponse,
  MaintenanceTask,
  StatisticsResponse,
  CardConfig,
  SavedView,
  SavedViewFilters,
} from "./types";
import { UserService } from "./user-service";
import { personOf, renderPeopleAvatars, type PersonDisplay } from "./helpers/person";
import { phaseLabel } from "./helpers/phases";
import { renderTaskTitle, triggerDetailText } from "./helpers/event-titles";
import { buildCompleteDialogArgs, fillAndOpenCompleteDialog } from "./helpers/complete-dialog-args";
import { fetchSettingsOnce, FALLBACK_SETTINGS, type SettingsCache } from "./helpers/settings-cache";
import { canWrite } from "./helpers/permissions";
import { statusColor } from "./renderers/status";
import { renderLastDone } from "./renderers/progress";
import { ACTIONABLE_STATUSES, isActionableStatus, isInertTask, statusRank } from "./status-constants";
import type { MaintenanceCompleteDialog, TaskCompletedDetail } from "./components/complete-dialog";
import { confirmQuickComplete, offerUndoToast } from "./helpers/undo-completion";
import { hasObjectForTask } from "./helpers/object-tree";
import { broughtForward } from "./helpers/result-check";
import { clickOnActivationKey } from "./helpers/keyboard";
// The Battery Fleet card ships in this globally-loaded bundle so it is
// available on every dashboard without another extra_module_url entry.
import "./components/battery-fleet-card";
import "./components/parts-card";
import {
  openCreateObjectDialog,
  openCreateTaskDialog,
  openTaskQuickActions,
} from "./dialog-mount";

interface CardDoc {
  id: string;
  title: string;
  kind: string;
  url?: string | null;
}

/** A document as `documents/list` sends it, as far as the card reads it. */
interface CardDocument extends CardDoc {
  object_id?: string;
  task_ids?: string[];
  tags?: string[];
}

/** Document chips on one task row before the rest is counted ("+N"). */
const MAX_ROW_CHIPS = 2;

/** How long the first rows wait for their document chips and people. */
const FIRST_DRAW_WAIT_MS = 600;

interface FlatTask {
  entry_id: string;
  object_name: string;
  task: MaintenanceTask;
}

/** How long after a failed request the documents are asked for again. */
const DOCS_RETRY_MS = 60_000;

/** How many documents are linked to the object's tasks. */
const linkCount = (obj: MaintenanceObjectResponse): number => obj.tasks.reduce((sum, tk) => sum + (tk.document_count ?? 0), 0);

export class MaintenanceSupporterCard extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  /** A change of only `states` redraws at most once a second, as in the
   *  panel (helpers/hass-changes): each card redrew on every state change
   *  in the home, 15 to 27 times in 10 s on one (perf 2026-11-05). */
  private readonly _statesGate = new StatesRedrawGate(this);

  protected shouldUpdate(changedProps: Map<string, unknown>): boolean {
    return !this._statesGate.hold(changedProps);
  }

  willUpdate(changedProps: Map<string, unknown>): void {
    super.willUpdate(changedProps);
    this._statesGate.release(changedProps);
  }

  @state() private _config: CardConfig = { type: "custom:maintenance-supporter-card" };
  /** Household settings (feature switches gate the complete dialog, the
   *  write delegation gates the header's create buttons) — page cache. */
  @state() private _settings: SettingsCache = FALLBACK_SETTINGS;
  /** The first object list has arrived (or failed). Until then the card
   *  shows a loading line — it used to flash "No maintenance tasks yet" and
   *  then an unscoped list before the saved view's scope landed. */
  @state() private _firstLoadDone = false;
  @state() private _objects: MaintenanceObjectResponse[] = [];
  @state() private _stats: StatisticsResponse | null = null;
  @state() private _viewFilters: SavedViewFilters | null = null;
  /** id → display name for the assignee badge. Empty until users/list
   *  resolves; the badge stays hidden rather than showing a raw uuid. */
  @state() private _userNames: Record<string, string> = {};
  /** #169 follow-up: id → avatar (initials + colour) for the badge. */
  private _userPersons: Record<string, PersonDisplay> = {};
  private _userService: UserService | null = null;
  private _userNamesLoaded = false;
  /** entry_id → (task_id → documents) for the row chips. */
  @state() private _taskDocs: Record<string, Record<string, CardDoc[]>> = {};
  /** Per object, how many document links its tasks had when they were read,
   *  and when to ask again after a request that failed. Read once and never
   *  again, a manual linked later had no chip and a deleted one kept its own
   *  until the page was reloaded (bug round 2026-12-22, K10). */
  private _docsLoadedFor = new Map<string, { links: number; retryAt: number }>();
  /** The document and people requests that are out, for the first draw. */
  private _docsInFlight: Promise<void> = Promise.resolve();
  private _namesInFlight: Promise<void> = Promise.resolve();

  private get _lang(): string {
    return langOf(this.hass);
  }

  /** Home Assistant awaits the editor; it loads only when a card is edited
   *  (this bundle loads on every page, perf 2026-11-05). */
  static async getConfigElement(): Promise<HTMLElement> {
    await import("./maintenance-card-editor");
    return document.createElement("maintenance-supporter-card-editor");
  }

  static getStubConfig() {
    // Opinionated default: when a user picks "Maintenance Supporter" from the
    // card picker, show only the actionable tasks (overdue + triggered + due
    // soon, max 10) — not the full task list which is overwhelming on first
    // add. The user can broaden the filter via the editor afterwards.
    return {
      type: "custom:maintenance-supporter-card",
      show_header: true,
      show_actions: true,
      filter_status: [...ACTIONABLE_STATUSES],
      max_items: 10,
    };
  }

  setConfig(config: CardConfig): void {
    const viewChanged = config.view_id !== this._config.view_id;
    this._config = config;
    // Config can change after the initial load (editor preview) — re-resolve
    // the referenced view then; the initial resolve happens in _loadData.
    if (viewChanged && this._follow.started && this.hass) {
      this._loadViewFilters();
    }
  }

  getCardSize(): number {
    return 3;
  }

  /** This card's watch of the page's one objects subscription
   *  (helpers/objects-hub). */
  private _follow = new ObjectsFollower((event) => {
    const next = mergeSubscriptionEvent(this._objects, event);
    if (next !== null) this._objects = next;
    // The subscription's list: the server answers. Settings that could not
    // be read at the page's start (opened seconds after a restart, while
    // the integration was still loading) stayed at the fallback for the
    // page's life: no create buttons for a delegated operator, no checklist
    // in the completion dialog. Read again here; a read that worked is
    // cached, so this asks only when it must (bug audit 2026-11-14, F9-5).
    // The rest of that load failed with them and nothing asked again: the
    // saved view's scope was dropped (a "My tasks" card listed every task),
    // the statistics and the people stayed empty. The whole load runs again,
    // settings included (bug review 2026-12-05, F10-3).
    if (event.objects && this.hass && this._loadIncomplete) {
      this._userNamesLoaded = false;
      void this._loadData();
    } else if (event.objects && this.hass) this._readSettings();
  }, () => void this._loadData());
  /** The last load did not get its objects, its statistics or its saved
   *  view: it is run again with the subscription's next list. */
  private _loadIncomplete = false;

  /** The feature switches and the write delegation (cached settings). */
  private _readSettings(): void {
    void fetchSettingsOnce(this.hass).then((s) => { this._settings = s; }).catch(() => undefined);
  }

  connectedCallback(): void {
    super.connectedCallback();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._follow.stop();
  }

  updated(changedProps: Map<string, unknown>): void {
    super.updated(changedProps);
    syncLocaleFromHass(this, changedProps);
    // Assignee names: resolved once, only when the config allows it AND some
    // task actually carries a responsible user. The condition is checked
    // synchronously here — an unconditional call whose promise triggered a
    // re-render looped the element forever. Assigning `_userNames` (@state)
    // is what re-renders once the list arrives.
    if (
      this.hass &&
      !this._userNamesLoaded &&
      this._config.show_assignee !== false &&
      this._objects.some((o) => o.tasks.some((tk) => taskUserIds(tk).length > 0))
    ) {
      void this._loadUserNames();
    }
    void this._loadMissingDocuments();
    // Not once it is out of the page: nobody would end that (K1).
    if (changedProps.has("hass") && this.hass && this.isConnected) this._follow.sync(this.hass.connection);
  }

  private async _loadData(): Promise<void> {
    this._readSettings();
    // The saved view's scope loads alongside the objects and lands FIRST, so
    // the first list paint is already scoped — the rows used to flash
    // unfiltered until the view round-trip finished.
    const viewScope = this._loadViewFilters();
    const first = !this._firstLoadDone;
    // The names for the assignee badges go out with the first requests, not
    // a round trip after the rows (cheap; skipped when the badge is off).
    if (first && this.hass && this._config.show_assignee !== false && !this._userNamesLoaded) {
      void this._loadUserNames();
    }
    let docs: Promise<void> = Promise.resolve();
    try {
      const [objResult, statsResult] = await Promise.all([
        // The first load takes what the page has: the subscription's list,
        // or the strategy's (another card's) answers.
        first ? firstObjects(this.hass) : fetchObjects(this.hass),
        fetchStatistics(this.hass, { first }),
      ]);
      await viewScope;
      // What the subscription brought while the view's scope loaded is newer.
      this._objects = (first && liveObjects(this.hass.connection)) || objResult;
      // Before the rows are drawn, not after (updated() would ask then).
      docs = this._loadMissingDocuments();
      this._stats = statsResult;
      syncCurrencyDecimals(this._stats.budget);
      this._loadIncomplete = false;
    } catch {
      // WS not available yet
      this._loadIncomplete = true;
    }
    // The objects can come from the page's own list while the view is
    // still on the wire: a view that failed alone left the card unscoped
    // until the page was loaded again (review 2026-12-06, M26).
    if (!(await viewScope)) this._loadIncomplete = true;
    // The first rows come with their document chips and people: both
    // answers landed 40 to 90 ms after the rows, half the rows grew by a
    // line and every button below moved up to 94 px (prod look 2026-11-23).
    // Not for long: an answer that takes its time fills in as before.
    if (first) {
      await Promise.race([
        Promise.all([docs, this._namesInFlight]),
        new Promise((resolve) => setTimeout(resolve, FIRST_DRAW_WAIT_MS)),
      ]);
    }
    this._firstLoadDone = true;
  }

  /** Display names of whoever the task is meant for, or "" when the badge
   *  must stay hidden (feature off, nobody assigned, or no name resolved).
   *  That is the responsible person (with a rotation whoever is up next,
   *  the pointer the engine advances on every completion), else everyone
   *  it is shared with (#232). */
  private _assigneeName(task: MaintenanceTask): string {
    if (this._config.show_assignee === false) return "";
    return taskUserIds(task).map((id) => this._userNames[id]).filter(Boolean).join(", ");
  }

  /** Their avatars, next to {@link _assigneeName}. */
  private _assigneeAvatars(task: MaintenanceTask) {
    return renderPeopleAvatars(taskUserIds(task).map((id) => this._userPersons[id]));
  }

  /** Resolve display names for the assignee badge (best-effort).
   *
   *  `users/list` is a READ-tier command, so the household members this card
   *  is built for can call it without admin rights. A failure (or a task
   *  whose user was deleted) leaves the name unresolved and the badge simply
   *  does not render — never a raw user id. */
  private _loadUserNames(): Promise<void> {
    this._userNamesLoaded = true;
    if (!this._userService) this._userService = new UserService(this.hass);
    else this._userService.updateHass(this.hass);
    this._namesInFlight = this._userService.getUsers().then((users) => {
      this._userPersons = Object.fromEntries(users.map((u) => [u.id, personOf(u)!]));
      this._userNames = Object.fromEntries(users.map((u) => [u.id, u.name]));
    }).catch(() => {
      // leave whatever we had; the badge hides for unresolved ids
    });
    return this._namesInFlight;
  }

  /** Documents: same shape of guard as the names — once per object and count
   *  of links, and only for objects that have (or had) a document attached to
   *  one of their tasks; all of them in one request (one per object was 28 on every
   *  mount on one home, perf 2026-11-05). */
  private _loadMissingDocuments(): Promise<void> {
    if (!this.hass || this._config.show_documents === false) return this._docsInFlight;
    const missing = this._objects.filter((obj) => {
      const known = this._docsLoadedFor.get(obj.entry_id);
      return linkCount(obj) !== (known?.links ?? 0) || (!!known?.retryAt && Date.now() >= known.retryAt);
    });
    if (missing.length) {
      // With what is already on its way (updated() may have asked first).
      this._docsInFlight = Promise.all([this._docsInFlight, this._loadDocuments(missing)]).then(() => undefined, () => undefined);
    }
    return this._docsInFlight;
  }

  /** Fetch these objects' documents in one request and index them by
   *  object and task.
   *
   *  `documents/list` is READ tier, like `users/list` — the household members
   *  this card is for may call it. A server from before `entry_ids` (updated,
   *  not yet restarted) is asked once per object, as before. A failure leaves
   *  the rows without chips rather than breaking the card. */
  private async _loadDocuments(objects: MaintenanceObjectResponse[]): Promise<void> {
    for (const obj of objects) this._docsLoadedFor.set(obj.entry_id, { links: linkCount(obj), retryAt: 0 });
    const ask = (params: Record<string, unknown>) =>
      this.hass.connection.sendMessagePromise({ type: "maintenance_supporter/documents/list", ...params }) as Promise<{ documents: CardDocument[] }>;
    // Only what THIS load asked for, merged when it is in: a copy of the
    // whole map taken before the answer wiped the chips a second load
    // brought meanwhile, and those objects are not asked again (bug audit
    // 2026-11-08, C8-2).
    const next: Record<string, Record<string, CardDoc[]>> = {};
    for (const obj of objects) next[obj.entry_id] = {};
    const file = (entryId: string, doc: CardDocument) => {
      // Completion photos are linked to their task too; a row of
      // "photo-2026…" chips is no way to the manual.
      if (isPhotoDocument(doc)) return;
      for (const taskId of doc.task_ids || []) {
        (next[entryId][taskId] ||= []).push({ id: doc.id, title: doc.title, kind: doc.kind, url: doc.url });
      }
    };
    try {
      const res = await ask({ entry_ids: objects.map((o) => o.entry_id) });
      const entryOf = new Map(objects.map((o) => [o.object.id, o.entry_id]));
      for (const doc of res.documents || []) {
        const entryId = entryOf.get(doc.object_id ?? "");
        if (entryId) file(entryId, doc);
      }
    } catch {
      await Promise.all(objects.map(async (obj) => {
        try {
          for (const doc of (await ask({ entry_id: obj.entry_id })).documents || []) file(obj.entry_id, doc);
        } catch {
          // No chips for this object now (what it had stays); asked again.
          delete next[obj.entry_id];
          const known = this._docsLoadedFor.get(obj.entry_id);
          if (known) known.retryAt = Date.now() + DOCS_RETRY_MS;
        }
      }));
    }
    this._taskDocs = { ...this._taskDocs, ...next };
  }

  /** Chips to render on a row: linked documents plus the task's own manual
   *  link, which is the same "the manual is one tap away" affordance. */
  private _docsFor(entryId: string, task: MaintenanceTask): CardDoc[] {
    if (this._config.show_documents === false) return [];
    const linked = this._taskDocs[entryId]?.[task.id] || [];
    const out = [...linked];
    if (task.documentation_url) {
      out.push({ id: `url:${task.id}`, title: t("documentation_label", this._lang), kind: "weblink", url: task.documentation_url });
    }
    return out;
  }

  /** A row's document chips: at most two, the rest as "+N" — not a button:
   *  a tap on it opens the task like the row does, where every document is
   *  listed (its tooltip names them). */
  private _renderDocChips(entryId: string, task: MaintenanceTask) {
    const docs = this._docsFor(entryId, task);
    if (!docs.length) return nothing;
    const rest = docs.slice(MAX_ROW_CHIPS);
    return html`<div class="doc-chips">
      ${docs.slice(0, MAX_ROW_CHIPS).map((doc) => html`
        <button
          type="button"
          class="doc-chip"
          title="${doc.title}"
          @click=${(e: Event) => { e.stopPropagation(); void this._openDoc(doc); }}
        >
          <ha-svg-icon .path=${doc.kind === "weblink" ? mdiLinkVariant : mdiFileDocumentOutline}></ha-svg-icon>
          <span>${doc.title}</span>
        </button>
      `)}
      ${rest.length
        ? html`<span class="doc-chip doc-more" title="${rest.map((d) => d.title).join("\n")}">+${rest.length}</span>`
        : nothing}
    </div>`;
  }

  /** Open a chip: a web link directly, a stored file through a signed path
   *  (the same route the panel uses, so it works in the Companion app). */
  private async _openDoc(doc: CardDoc): Promise<void> {
    if (doc.kind === "weblink" && doc.url) {
      // Same guarded sink as every other weblink opener: never hand a
      // blocked scheme to window.open (defense-in-depth against a link
      // stored before the server-side scheme check existed).
      if (isSafeLink(doc.url)) window.open(doc.url, "_blank", "noopener");
      return;
    }
    try {
      await openSignedDocument(this.hass, doc.id);
    } catch {
      /* silent — the card has no error surface */
    }
  }

  /** Resolve the configured saved view's filters (best-effort). A missing or
   *  deleted view degrades to "no view filter" — same fallback semantics as
   *  the backend's notification routing, never an inexplicably empty card. */
  private async _loadViewFilters(): Promise<boolean> {
    if (!this._config.view_id) {
      this._viewFilters = null;
      return true;
    }
    try {
      const res = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/views/list",
      }) as { views: SavedView[] };
      const view = (res.views || []).find((v) => v.id === this._config.view_id);
      this._viewFilters = view ? view.filters : null;
      return true;
    } catch {
      this._viewFilters = null;
      return false;
    }
  }

  /** Every task the card's filters (and saved view) select, sorted — the
   *  rows before the `max_items` cap, and what the header badges count. */
  private get _selectedTasks(): FlatTask[] {
    const tasks: FlatTask[] = [];
    const {
      filter_status,
      filter_objects,
      entity_ids,
      filter_due_min_days,
      filter_due_max_days,
      filter_labels,
      filter_priority,
      filter_areas,
      filter_users,
    } = this._config;
    const entityFilter = entity_ids?.length ? new Set(entity_ids) : null;
    // People (#310): the ids as configured, with `current_user` standing for
    // whoever is logged in on this screen, as it does in a saved view.
    // One person written without a list in YAML is a text, not an array.
    const userFilter = filter_users?.length
      ? new Set(([] as string[]).concat(filter_users).map((id) => (id === CURRENT_USER ? (this.hass.user?.id ?? "") : id)).filter(Boolean))
      : null;
    const hasDueRange =
      filter_due_min_days !== undefined || filter_due_max_days !== undefined;
    // Saved-view scope: unlike the panel (where applying a view REPLACES the
    // filter state), the card ANDs the view's task-selecting filters with its
    // own config — the card's filters are static YAML, not transient UI state.
    // The view's `current_user` sentinel resolves against the logged-in user
    // here (client-side), which the backend notification routing cannot do.
    const vf = this._viewFilters;
    const viewUser =
      vf?.user_id === CURRENT_USER ? (this.hass.user?.id ?? null) : (vf?.user_id ?? null);

    for (const obj of this._objects) {
      // A view's place (FE5-A4): object-level, like the panel's filter.
      if (vf?.place && (obj.object.place || "home") !== vf.place) continue;
      // An object by its entry id (what the editor writes since 2.104 — a
      // rename keeps it), or by name (older configs, hand-written YAML).
      if (filter_objects?.length && !filter_objects.includes(obj.entry_id) && !filter_objects.includes(obj.object.name)) continue;
      // Areas (C8): object-level, so it selects whole objects like
      // filter_objects does — "the tasks for this room". An object with no
      // area_id can never satisfy a non-empty list.
      if (filter_areas?.length) {
        const areaId = obj.object.area_id;
        if (!areaId || !filter_areas.includes(areaId)) continue;
      }
      for (const task of obj.tasks) {
        // Completed one-time tasks ("done") are hidden from the active list.
        if (task.is_done) continue;
        // v2.10.0: archived tasks (and tasks of an archived object) are inert —
        // never shown on the Lovelace card.
        if (task.archived || obj.object.archived) continue;
        if (filter_status?.length && !filter_status.includes(task.status)) continue;
        // Labels: a task passes when it carries at least one configured label.
        if (filter_labels?.length && !(task.labels || []).some((lb) => filter_labels.includes(lb))) continue;
        // Priority (#134): OR over the configured levels; no explicit
        // priority on the task means "normal" (the model default).
        if (filter_priority?.length && !filter_priority.includes(task.priority || "normal")) continue;
        // People (#310): the task is meant for at least one of them.
        if (userFilter && !taskUserIds(task).some((id) => userFilter.has(id))) continue;
        // entity_ids: HA-native filter — match the task's sensor or
        // binary_sensor entity_id. Both fields come pre-resolved from the
        // backend WS response (see _build_task_summary in websocket/__init__.py).
        if (entityFilter) {
          const matches = (task.sensor_entity_id && entityFilter.has(task.sensor_entity_id))
            || (task.binary_sensor_entity_id && entityFilter.has(task.binary_sensor_entity_id));
          if (!matches) continue;
        }
        // due-days range — used by group_by=due_date strategy buckets.
        // Tasks without a numeric days_until_due are excluded from any
        // ranged view; they show up in unfiltered or status-only views.
        if (hasDueRange) {
          const days = task.days_until_due;
          if (days === null || days === undefined) continue;
          if (filter_due_min_days !== undefined && days < filter_due_min_days) continue;
          if (filter_due_max_days !== undefined && days > filter_due_max_days) continue;
        }
        if (vf) {
          if (vf.status && task.status !== vf.status) continue;
          if (vf.label && !(task.labels || []).includes(vf.label)) continue;
          if (vf.priority && (task.priority || "normal") !== vf.priority) continue;
          if (viewUser && !taskIsFor(task, viewUser)) continue;
        }
        tasks.push({ entry_id: obj.entry_id, object_name: obj.object.name, task });
      }
    }

    tasks.sort((a, b) => {
      const byStatus = statusRank(a.task.status) - statusRank(b.task.status);
      if (byStatus !== 0) return byStatus;
      // Within a status, soonest-due first; tasks without a due date go last.
      return (a.task.days_until_due ?? Infinity) - (b.task.days_until_due ?? Infinity);
    });
    return tasks;
  }

  /** After a completion: reload, and — when the server remembered it for
   *  this person — Home Assistant's own toast offers Undo (the card has no
   *  toast of its own). */
  private _onCompleted = async (e: CustomEvent<TaskCompletedDetail>): Promise<void> => {
    await this._loadData();
    const d = e.detail;
    if (d?.undo) offerUndoToast(this, this.hass, d, this._lang, () => void this._loadData());
  };

  /** The row's Complete action — the SAME derivation the panel uses (phase
   *  override, parts incl. shared pools, tag-scan gate, restock default,
   *  checklist ticks, feature gating) through helpers/complete-dialog-args.
   *  A task with Quick complete (#233) completes in one tap instead. */
  private _openComplete(entryId: string, task: MaintenanceTask, details = false): void {
    if (!details && quickCompleteOn(task)) {
      void this._quickComplete(entryId, task);
      return;
    }
    const open = () => {
      const dlg = this.shadowRoot!.querySelector<MaintenanceCompleteDialog>("maintenance-complete-dialog")!;
      fillAndOpenCompleteDialog(
        dlg,
        buildCompleteDialogArgs({
          entryId,
          taskId: task.id,
          taskName: task.name,
          task,
          objects: this._objects,
          lang: this._lang,
          features: this._settings.features,
          currencySymbol: currencySymbolOf(this._stats?.budget),
          partsCostMode: this._settings.partsCostMode,
        }),
        this._lang,
      );
    };
    // The dialog loads on the first Complete (it upgrades the element the
    // card already drew); another bundle may have defined it before.
    if (customElements.get("maintenance-complete-dialog")) open();
    else void import("./components/complete-dialog").then(open);
  }

  /** #233: one tap, then Home Assistant's toast with Undo (the card has no
   *  toast of its own) — or the dialog, when the task needs it after all. */
  private async _quickComplete(entryId: string, task: MaintenanceTask): Promise<void> {
    const outcome = await quickComplete(this.hass, entryId, task.id, this._lang);
    if (outcome.result === "dialog") {
      this._openComplete(entryId, task, true);
      return;
    }
    if (outcome.result === "failed" || outcome.result === "already") {
      this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: outcome.message }, bubbles: true, composed: true }));
      return;
    }
    await this._loadData();
    confirmQuickComplete(this, this.hass, { entryId, taskId: task.id, taskName: task.name }, outcome.undo, this._lang, () => void this._loadData());
  }

  /** Header badges from the LIVE object list — the statistics call ran once
   *  per load, so the subscription updated the rows while the badges kept
   *  the old counts (bug audit 2026-09-26). A task counts in the bucket of
   *  its status, over the tasks the card selects: a card filtered to one
   *  room showed the whole home's counts (audit 2026-09-29). */
  private _headerCounts(tasks: FlatTask[]): { overdue: number; due_soon: number; triggered: number } {
    const counts = { overdue: 0, due_soon: 0, triggered: 0 };
    for (const { task } of tasks) {
      if (isActionableStatus(task.status)) {
        counts[task.status] += 1;
      }
    }
    return counts;
  }

  /** Open the per-task quick-actions dialog (Complete / Skip / Reset / Edit /
   *  QR / Delete) — full per-task panel parity. Mounted on document.body via
   *  the shared dialog-mount helper, so the card works on any dashboard
   *  without depending on the strategy bundle's ll-custom handler. */
  private _openTaskDetail(entryId: string, taskId: string): void {
    openTaskQuickActions(entryId, taskId);
  }

  render() {
    const L = this._lang;
    const title = this._config.title || t("maintenance", L);
    const showHeader = this._config.show_header !== false;
    // #145 / #234: a card may show the round check or the open circle to
    // tick off instead of the labelled button the task rows have.
    const useButtons = this._config.action_style !== "icons";
    const showActions = this._config.show_actions !== false;
    // Creating objects/tasks is write tier — the panel's canWrite rule.
    // #234: its own switch (unset = show_actions), so a kitchen tablet can
    // keep Complete without the create buttons.
    const showCreate = (this._config.show_create ?? showActions) && canWrite(this.hass?.user, this._settings.access);
    const compact = this._config.compact || false;
    const selected = this._selectedTasks;
    const { max_items } = this._config;
    const tasks = max_items && max_items > 0 ? selected.slice(0, max_items) : selected;
    const s = this._objects.length || this._stats ? this._headerCounts(selected) : null;

    return html`
      <ha-card>
        <div class="card-header">
          <h1>${title}</h1>
          <div class="header-right">
            ${showHeader && s
              ? html`
                  <div class="header-stats">
                    ${s.overdue > 0 ? html`<span class="badge overdue">${s.overdue}</span>` : nothing}
                    ${s.due_soon > 0 ? html`<span class="badge due_soon">${s.due_soon}</span>` : nothing}
                    ${s.triggered > 0 ? html`<span class="badge triggered">${s.triggered}</span>` : nothing}
                  </div>
                `
              : nothing}
            ${showCreate
              ? html`
                  <button type="button" class="row-icon-btn hdr-add" title="${t("new_object", L)}" aria-label=${t("new_object", L)}
                    @click=${() => openCreateObjectDialog()}><ha-svg-icon .path=${mdiPlusBox}></ha-svg-icon></button>
                  ${hasObjectForTask(this._objects)
                    ? html`<button type="button" class="row-icon-btn hdr-add" title="${t("add_task", L)}" aria-label=${t("add_task", L)}
                        @click=${() => openCreateTaskDialog("", this._objects)}><ha-svg-icon .path=${mdiPlaylistPlus}></ha-svg-icon></button>`
                    : nothing}
                `
              : nothing}
          </div>
        </div>
        ${!this._firstLoadDone
          ? html`<div class="card-loading">${t("loading", L)}</div>`
          : tasks.length === 0
          ? this._objects.some((o) => o.tasks.length > 0)
            ? html`<div class="empty-card">
                <!-- (#86) tasks exist but none match the filter (default:
                     actionable-only) — "all caught up", NOT "no tasks yet". -->
                <div class="all-caught-up">✓ ${t("card_all_caught_up", L)}</div>
              </div>`
            : html`<div class="empty-card">
                <div>${t("card_no_tasks_title", L)}</div>
                <a class="empty-link" href="/maintenance-supporter">${t("card_no_tasks_cta", L)}</a>
              </div>`
          : html`
              <div class="task-list ${compact ? "compact" : ""}">
                ${tasks.map(
                  ({ entry_id, object_name, task }) => html`
                    <div class="task-item clickable"
                         @click=${() => this._openTaskDetail(entry_id, task.id)}
                         title="${t("open_task", L)}">
                      <div class="status-dot" style="background: ${statusColor(task)}"></div>
                      <div class="task-info">
                        <div class="task-name" role="button" tabindex="0" @keydown=${clickOnActivationKey}>
                          ${compact && this._assigneeName(task)
                            ? html`<span class="compact-assignee" title="${this._assigneeName(task)}">${this._assigneeAvatars(task)}</span>`
                            : nothing}${renderTaskTitle(task.name, task.next_event_titles, triggerDetailText(task, this._lang))}
                          ${(task as any).due_override && !broughtForward(task.id, this._objects.find((o) => o.entry_id === entry_id)?.tasks)
                            ? html`<ha-svg-icon
                                class="postponed-icon"
                                .path=${mdiCalendarClock}
                                title="${t("postponed", L)}"
                              ></ha-svg-icon>`
                            : nothing}
                        </div>
                        ${!compact
                          ? html`<div class="task-meta">
                              ${object_name} · ${taskTypeLabel(task.type, L)}${phaseLabel(task) ? html` · ${phaseLabel(task)}` : nothing}${this._assigneeName(task)
                                ? html` · <span class="assignee"
                                    >${this._assigneeAvatars(task)}${this._assigneeName(task)}</span
                                  >`
                                : nothing}
                            </div>`
                          : nothing}
                      </div>
                      ${this._renderDocChips(entry_id, task)}
                      <div class="task-due">
                        ${task.days_until_due !== null && task.days_until_due !== undefined
                          ? task.days_until_due < 0
                            ? html`<span class="overdue-text">${formatDueDays(task.days_until_due, L)}</span>`
                            : formatDueDays(task.days_until_due, L)
                          : task.trigger_active
                          ? "⚡"
                          : renderLastDone(task.last_performed, L) ?? "—"}
                      </div>
                      ${showActions && isInertTask(task)
                        ? html`<span class="inert-label">${t(task.enabled === false ? "disabled" : "paused", L)}</span>`
                        : showActions && completesItself(task)
                        ? html`<span class="inert-label" title=${t("completes_itself_help", L)}>${t("completes_itself", L)}</span>`
                        : showActions && useButtons
                        ? html`
                            <ha-button
                              size="small"
                              appearance="accent"
                              variant="success"
                              class="complete-btn-text"
                              title="${quickCompleteOn(task) ? t("qr_action_quick_complete", L) : t("complete", L)}"
                              @click=${(e: Event) => {
                                e.stopPropagation();
                                this._openComplete(entry_id, task);
                              }}
                            >
                              <ha-svg-icon slot="start" .path=${mdiCheck}></ha-svg-icon>${t("complete", L)}
                            </ha-button>
                          `
                        : showActions
                        ? html`
                            <!-- A plain button drawn like an ha-icon-button, which is
                                 far too heavy to create per row (perf 2026-11-05: a card
                                 of 163 tasks made 165 of them and 616 ha-icon). -->
                            <button
                              type="button"
                              class="row-icon-btn complete-btn${quickCompleteOn(task) ? " quick" : ""}"
                              title="${quickCompleteOn(task) ? t("qr_action_quick_complete", L) : t("complete", L)}"
                              aria-label=${quickCompleteOn(task) ? t("qr_action_quick_complete", L) : t("complete", L)}
                              @click=${(e: Event) => {
                                // Stop the row's open-task handler from also firing
                                e.stopPropagation();
                                this._openComplete(entry_id, task);
                              }}
                            ><!-- #233: an open circle to tick off; a check read as done already --><ha-svg-icon
                              .path=${quickCompleteOn(task) ? mdiCheckboxBlankCircleOutline : mdiCheck}></ha-svg-icon></button>
                          `
                        : nothing}
                    </div>
                  `
                )}
              </div>
            `}
      </ha-card>
      <maintenance-complete-dialog
        .hass=${this.hass}
        @task-completed=${this._onCompleted}
      ></maintenance-complete-dialog>
    `;
  }

  static styles = [
    sharedStyles,
    css`
      ha-card { overflow: hidden; }

      .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px 16px 8px;
      }

      .card-header h1 { margin: 0; font-size: 18px; font-weight: 500; }
      .header-right { display: flex; align-items: center; gap: 6px; }
      .header-stats { display: flex; gap: 6px; }
      .hdr-add {
        display: inline-flex;
        --ha-icon-button-size: 32px;
        --mdc-icon-size: 20px;
        color: var(--primary-color);
      }

      .badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 22px;
        height: 22px;
        border-radius: 11px;
        font-size: 12px;
        font-weight: 600;
        color: white;
        padding: 0 6px;
      }

      .badge.overdue { background: var(--error-color, #f44336); }
      .badge.due_soon { background: var(--warning-color, #ff9800); }
      .badge.triggered { background: #ff5722; }

      .card-loading {
        padding: 24px 16px;
        text-align: center;
        color: var(--secondary-text-color);
      }
      .empty-card {
        padding: 24px 16px;
        text-align: center;
        color: var(--secondary-text-color);
        display: flex;
        flex-direction: column;
        gap: 10px;
        align-items: center;
      }
      .empty-link {
        color: var(--primary-color);
        text-decoration: none;
        font-size: 13px;
      }
      .empty-link:hover { text-decoration: underline; }
      .all-caught-up { color: var(--success-color, #4caf50); font-weight: 500; }
      /* The list measures itself: a dashboard column on a wide screen needs
         the narrow row layout as much as a phone does. */
      .task-list { padding: 0 16px 16px; container: ms-tasks / inline-size; }

      .task-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 0;
        border-bottom: 1px solid var(--divider-color);
      }
      .task-item:last-child { border-bottom: none; }
      .task-list.compact .task-item { padding: 4px 0; }
      /* Row click opens the task editor (in-place via the strategy bundle's
         ll-custom handler). Hover state hints that the row is interactive. */
      .task-item.clickable { cursor: pointer; transition: background 0.12s; }
      .task-item.clickable:hover {
        background: color-mix(in srgb, var(--primary-text-color) 6%, transparent);
      }

      .status-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
      .task-info { flex: 1; min-width: 0; }
      .task-name { font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .postponed-icon { --mdc-icon-size: 14px; color: var(--secondary-text-color); vertical-align: text-bottom; margin-inline-start: 4px; }
      .task-meta { font-size: 12px; color: var(--secondary-text-color); }
      .assignee, .compact-assignee {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
        vertical-align: middle;
      }
      .assignee .person-avatar, .compact-assignee .person-avatar { width: 16px; height: 16px; font-size: 8.5px; }
      /* #234: compact rows have no meta line — the person sits before the
         task as their avatar (the name in the tooltip), so a row stays one
         line. */
      .compact-assignee {
        margin-inline-end: 6px;
      }
      /* #234: Complete sized to a compact row */
      .task-list.compact .complete-btn {
        --ha-icon-button-size: 28px;
      }
      .task-list.compact .complete-btn-text {
        --ha-button-height: 28px;
        --wa-form-control-padding-inline: 8px;
        min-width: 0;
      }

      /* One line of chips that shrinks before the name does; a chip's label
         ends in an ellipsis (on the span — a flex button clips its text
         without one). */
      .doc-chips {
        display: flex;
        flex: 0 1 auto;
        min-width: 0;
        max-width: 40%;
        gap: 4px;
        overflow: hidden;
      }
      .doc-chip {
        display: inline-flex;
        align-items: center;
        flex: 0 1 auto;
        min-width: 0;
        gap: 3px;
        max-width: 22ch;
        padding: 1px 6px;
        border: 1px solid var(--divider-color, #e0e0e0);
        border-radius: var(--ha-border-radius-lg, 12px);
        background: none;
        color: var(--secondary-text-color);
        font: inherit;
        font-size: 11px;
        cursor: pointer;
        white-space: nowrap;
      }
      .doc-chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
      .doc-chip:hover { color: var(--primary-color); border-color: var(--primary-color); }
      .doc-chip ha-svg-icon { --mdc-icon-size: 12px; width: 12px; height: 12px; flex: none; }
      .doc-more { flex: none; }
      /* Narrow (a phone, a dashboard column): the chips get a line of their
         own under the task. Beside it, three of them left the task's name
         one letter wide and broke its object and type over three lines. */
      @container ms-tasks (max-width: 600px) {
        .task-item { flex-wrap: wrap; row-gap: 2px; }
        .doc-chips {
          order: 1;
          flex: 1 0 100%;
          max-width: none;
          box-sizing: border-box;
          padding-inline-start: 20px;
        }
      }
      /* nowrap: the due label is localized via formatDueDays ("5 d overdue",
         "5 T überfällig") — without it a narrow phone card wraps that onto a
         second line and the row grows taller. The name column ellipsizes
         instead, which it already does by design. */
      .task-due { font-size: 13px; color: var(--secondary-text-color); min-width: 40px; text-align: right; white-space: nowrap; }
      .overdue-text { color: var(--error-color); font-weight: 500; }

      .complete-btn {
        display: inline-flex;
        --ha-icon-button-size: 32px;
        --mdc-icon-size: 18px;
        /* Green like the panel's check and the labelled button: it was the
           theme's blue here, so Complete had two colours on one screen. */
        color: var(--maint-ok-color, var(--success-color, #4caf50));
      }
      .complete-btn-text { --ha-button-font-size: 13px; flex: none; white-space: nowrap; }
      .complete-btn-text ha-svg-icon { --mdc-icon-size: 18px; }
      /* In the button's place on a task nothing may be done to (paused, off). */
      .inert-label { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; flex: none; }
    `,
  ];
}

// Module-bottom registration so esbuild's tree-shaker doesn't drop the
// element class when the only reference is the @customElement decorator
// (which triggered this exact bug for the dialog components — issue #32:
// "card not showing in the card selector, busy spinner only").
if (!customElements.get("maintenance-supporter-card")) {
  customElements.define("maintenance-supporter-card", MaintenanceSupporterCard);
}

// #174: the whole panel as a card — a tiny wrapper that lazy-imports the
// panel bundle HA registered for the sidebar (same module, defined once).
import "./maintenance-panel-card";

// Register as custom card so the Lovelace card picker lists it.
registerCustomCard({
  type: "maintenance-supporter-card",
  name: "Maintenance Supporter",
  description: "Overview of your maintenance tasks with quick actions.",
  preview: true,
});
// The picker entries of every bundle, in the user's language once HA is up.
localizePickerWhenReady();
// HA's boot-time registry swap can strand these definitions (audit 2026-09-29).
healCardRegistry(
  ["maintenance-supporter-card", "maintenance-battery-fleet-card", "maintenance-supporter-panel-card", "maintenance-supporter-parts-card"],
  import.meta.url,
);
