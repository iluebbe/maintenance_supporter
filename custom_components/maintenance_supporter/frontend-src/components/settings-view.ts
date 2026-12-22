/** Settings view component for the Maintenance Supporter panel. */

import { LitElement, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant, AdvancedFeatures, BudgetStatus, HAUser } from "../types";
import { t, langOf, syncCurrencyDecimals, formatNumber } from "../styles";
import { offerPrintLink, signApiPath } from "../helpers/document-url";
import { downloadUrl } from "../helpers/download";
import { importSkipped, importWarnings, isCsvExport, type ImportSkipped, type ImportWarnings } from "../helpers/import-format";
import { UserService } from "../user-service";
import { OBJECT_COLUMNS, sanitizeColumns } from "../helpers/object-columns";
import { downloadTextFile } from "../helpers/download";
import { invalidateSettingsCache } from "../helpers/settings-cache";
import { VACATION_BUFFER_DAYS_RANGE } from "../helpers/setting-ranges";
import { haToast } from "../helpers/toast";
import { focusInvalidDate } from "../helpers/date-fields";
import { haToday } from "../helpers/ha-time";
import { runWs } from "../helpers/ws-run";
import { DOCS_ARCHIVE_MAX_BYTES, postMultipart } from "../helpers/photo-upload";
import type { HomeProfile } from "../helpers/home-profile";
import { quickCompleteOn } from "../helpers/quick-complete";
import "./ms-date-field";
import { confirmAction } from "../helpers/confirm";
import { StatesRedrawGate, type DrawnReads } from "../helpers/hass-changes";
import { SettingDrafts } from "../settings/drafts";
import { settingsDrawnReads } from "../settings/hass-reads";
import type { SettingsViewHost } from "../settings/host";
import { renderArchive } from "../settings/section-archive";
import { renderBudget } from "../settings/section-budget";
import { renderFeatures } from "../settings/section-features";
import { renderGeneral } from "../settings/section-general";
import { renderHomeProfile } from "../settings/section-home-profile";
import { renderImportExport } from "../settings/section-import-export";
import { renderNotifications } from "../settings/section-notifications";
import { renderObjectsColumns } from "../settings/section-objects-columns";
import { renderMemberAvatars, renderPanelAccess, renderSharedDevices } from "../settings/section-people";
import { qrPrintSheet, renderPrintQr } from "../settings/section-print-qr";
import { renderTemplateToggles } from "../settings/section-templates";
import { renderVacation } from "../settings/section-vacation";
import { settingsViewStyles } from "../settings/styles";
import type {
  ObjectRow,
  PersonNotifyTarget,
  QrCode,
  SettingsResponse,
  TemplateRow,
  VacationPreviewRow,
  VacationTask,
} from "../settings/types";

/** How long a failed templates read waits before a draw asks again: about
 *  the seconds a restarted Home Assistant does not know our commands. */
const TEMPLATES_RETRY_MS = 10_000;

export class MaintenanceSettingsView extends LitElement implements SettingsViewHost {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public features!: AdvancedFeatures;
  @property({ attribute: false }) public budget: BudgetStatus | null = null;

  @state() _settings: SettingsResponse | null = null;
  @state() private _loading = true;
  /** The page's first read was refused or got no answer. */
  @state() private _loadFailed = false;
  @state() _importCsv = "";
  /** People an import's tasks pointed at that match nobody on this instance
   *  (by name) — their assignments were cleared; shown until the next import. */
  @state() _importUnmatched: string[] = [];
  /** D#309: the objects the last import left out, by reason. */
  @state() _importSkipped: ImportSkipped[] = [];
  @state() _importWarnings: ImportWarnings[] = [];
  /** Phase 3: what the lists above come from when it was a check and no
   *  import (`dry_run`): how many objects an import would create, and
   *  whether it would apply settings. Null after an import. */
  @state() _importChecked: { count: number; settings: boolean } | null = null;
  @state() _importLoading = false;
  @state() _includeHistory = true;
  /** D#253: the history CSV's optional date range (YYYY-MM-DD, "" = open). */
  @state() _historyCsvFrom = "";
  @state() _historyCsvTo = "";
  @state() _testingNotification = false;
  @state() _personTargets: PersonNotifyTarget[] = [];
  @state() _testingUser = "";
  @state() _users: HAUser[] = [];
  @state() _savedViews: Array<{ id: string; name: string }> = [];

  // Vacation mode section state (v1.2.0)
  @state() _vacEnabled = false;
  @state() _vacStart = "";
  @state() _vacEnd = "";
  @state() _vacBuffer = 3;
  @state() _vacExempt = new Set<string>();
  @state() _vacIsActive = false;
  @state() _vacWindowEnd: string | null = null;
  @state() _vacAllTasks: VacationTask[] = [];
  @state() _vacPreview: VacationPreviewRow[] = [];
  @state() _vacPreviewLoading = false;
  /** The preview on screen is the answer for the dates set (also when it
   *  lists nothing). */
  @state() _vacPreviewLoaded = false;
  /** A preview row's Complete/Skip is in flight — the buttons disable so a
   *  double-tap cannot send the completion twice (DRY audit 2026-09-12). */
  @state() _previewBusy = false;
  @state() private _vacSaving = false;

  // Print QR codes section state
  @state() _qrObjects: ObjectRow[] = [];
  @state() _qrSelectedEntries = new Set<string>();
  @state() _qrActions = new Set<string>(["view"]);
  @state() _qrUrlMode: "server" | "local" | "companion" = "companion";
  @state() _qrBatchLoading = false;
  @state() _qrBatchResults: QrCode[] = [];
  @state() _qrObjectsLoaded = false;

  // Export/Import selective-object picker state
  @state() _exportObjects: ObjectRow[] = [];
  @state() _exportSelectedEntries = new Set<string>();
  @state() _exportObjectsLoaded = false;
  @state() _docArchiveLoading = false;

  private _loaded = false;
  private _userService: UserService | null = null;

  private get _lang(): string {
    return langOf(this.hass);
  }

  /** Whether the sections are drawn: not "Loading…", not the failed read. */
  private get _sectionsShown(): boolean {
    return !this._loading && !this._loadFailed && !!this._settings;
  }

  /** Home Assistant hands the page a new `hass` with every state change in
   *  the home. One whose only change is `states` is drawn only when what
   *  the page draws from the states has changed (`_drawnReads`); any other
   *  change of `hass`, of a property or of the page's own state draws as
   *  before. */
  private readonly _statesGate = new StatesRedrawGate(this, (hass) => this._drawnReads(hass as HomeAssistant));

  /** What a draw reads that a `hass` with only new `states` can change
   *  (settings/hass-reads.ts), and whether a failed templates read is due
   *  again: that one is asked by the next draw after its pause
   *  (`_loadTemplates`), so the pause's end is a reason to draw. */
  private _drawnReads(hass: HomeAssistant): DrawnReads {
    const general = this._settings?.general;
    return [
      ...settingsDrawnReads(hass, [
        general?.shopping_list_entity || "",
        ...this._drafted("mirror_todo_default_entities", general?.mirror_todo_default_entities ?? []),
        ...Object.values(this._drafted("todo_person_lists", general?.todo_person_lists ?? {})),
      ]),
      this._templatesRetryDue,
    ];
  }

  /** A draw asked for outright (a draft, a refused value that snaps back)
   *  is never held back: it names no changed property, so one that falls
   *  into the same update as a new `hass` would look like that `hass` alone.
   *  (Lit calls this from its constructor, before the gate exists.) */
  override requestUpdate(...args: Parameters<LitElement["requestUpdate"]>): void {
    if (args[0] === undefined) this._statesGate?.drawNext();
    super.requestUpdate(...args);
  }

  protected shouldUpdate(changedProps: Map<string, unknown>): boolean {
    return !this._statesGate.hold(changedProps);
  }

  protected willUpdate(changedProps: Map<string, unknown>): void {
    super.willUpdate(changedProps);
    this._statesGate.release(changedProps);
    // The home profile and the template gallery draw what the templates read
    // brought. It is asked for here, when the sections are about to be drawn,
    // and not by drawing them: `render()` reads and has no effect. The read
    // guards itself (once; again only after a pause when it failed).
    if (this._sectionsShown) void this._loadTemplates();
  }

  updated(changedProps: Map<string, unknown>): void {
    super.updated(changedProps);
    if (changedProps.has("hass") && this.hass && !this._loaded) {
      this._loaded = true;
      this._userService = new UserService(this.hass);
      this._loadSettings();
      this._loadUsers();
    } else if (changedProps.has("hass") && this.hass && this._userService) {
      this._userService.updateHass(this.hass);
    }
  }

  private async _loadUsers(): Promise<void> {
    if (!this._userService) return;
    // A `hass` that was not drawn did not pass `updated()`.
    this._userService.updateHass(this.hass);
    try {
      this._users = await this._userService.getUsers();
    } catch {
      this._users = [];
    }
    this._loadNotifyTargets();
  }

  /** Which notify services each household member resolves to.
   *
   *  Resolved by the backend through the same helper the reminder path uses,
   *  so the list shown here is the list that will actually be used.
   */
  private async _loadNotifyTargets(): Promise<void> {
    try {
      const res = await this.hass.connection.sendMessagePromise<{ targets: PersonNotifyTarget[] }>({
        type: "maintenance_supporter/notify/user_targets",
      });
      this._personTargets = res.targets || [];
    } catch {
      this._personTargets = [];
    }
  }

  private async _loadSettings(): Promise<void> {
    this._loading = true;
    this._loadFailed = false;
    try {
      const result = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/settings",
      });
      this._settings = result as SettingsResponse;
      syncCurrencyDecimals(this._settings.budget);
      this._hydrateVacationFromSettings();
    } catch {
      // Without the settings there is no page to draw: say so and offer the
      // read again. It kept saying "Loading…" (review 2026-12-06, L7a).
      this._loadFailed = !this._settings;
    }
    // Saved views feed the notification-scope picker (best-effort).
    try {
      const v = await this.hass.connection.sendMessagePromise<{ views: Array<{ id: string; name: string }> }>({
        type: "maintenance_supporter/views/list",
      });
      this._savedViews = v.views || [];
    } catch {
      /* ignore */
    }
    this._loading = false;
  }

  private _hydrateVacationFromSettings(): void {
    const v = this._settings?.vacation;
    if (!v) return;
    this._vacEnabled = v.enabled;
    this._vacStart = v.start || "";
    this._vacEnd = v.end || "";
    this._vacBuffer = v.buffer_days;
    this._vacExempt = new Set(v.exempt_task_ids || []);
    this._vacIsActive = v.is_active;
    this._vacWindowEnd = v.window_end;
  }

  /** Merge one member's override into the map and save; null resets the member. */
  async _setMemberAvatar(userId: string, patch: { initials?: string; color?: string } | null): Promise<void> {
    // From the draft: each change sends the whole map, and a second member
    // changed before the first answer sent the map of the last render, so
    // the first member's change was lost (review 2026-12-06, M22).
    await this._writeDrafted("member_display", this._settings?.member_display || {}, (drafted) => {
      const current = { ...drafted };
      if (patch === null) {
        delete current[userId];
      } else {
        const next = { ...(current[userId] || {}), ...patch };
        if ("initials" in patch && !(patch.initials || "").trim()) delete next.initials;
        if (Object.keys(next).length) current[userId] = next;
        else delete current[userId];
      }
      return current;
    });
    // The avatars come back resolved through users/list — refresh the cache.
    this._userService?.updateHass(this.hass);
    try {
      this._users = (await this._userService?.getUsers(true)) ?? this._users;
    } catch {
      /* keep the stale list; the next open reloads it */
    }
  }

  /** Resolves true when the server accepted the value, false on a reject
   *  (the caller decides how to snap its control back). */
  async _updateSetting(key: string, value: unknown): Promise<boolean> {
    const result = await this._ws<SettingsResponse>({
      type: "maintenance_supporter/global/update",
      settings: { [key]: value },
    });
    if (result) {
      this._settings = result;
      syncCurrencyDecimals(this._settings.budget);
      // The card / Lovelace dialogs read their copy through a page-wide
      // cache — drop it so they follow the change without a reload.
      invalidateSettingsCache();
      this._showToast(t("settings_saved", this._lang));
      this.dispatchEvent(new CustomEvent("settings-changed"));
      return true;
    } else {
      // The control already shows the rejected value (the browser changed it
      // before we asked the server). `_settings` is unchanged, so a plain
      // re-render would not touch the DOM — the selects bind their value
      // through `live()` precisely so this re-render snaps them back. Typed
      // inputs do NOT use live() (bug audit 2026-09-12: the view re-renders
      // on every hass assignment, and live() reset a half-typed number to
      // the stored value mid-typing — the #176 class); their callers snap
      // `input.value` back themselves when this resolves false.
      this.requestUpdate();
      return false;
    }
  }

  /** The list and map settings as changed while their writes are out
   *  (settings/drafts.ts): a change shows at once, the next one starts from
   *  it, and the server's value shows again once the last write of its key
   *  was answered or refused. */
  private readonly _drafts = new SettingDrafts(this, (key, value) => this._updateSetting(key, value));

  _drafted<T>(key: string, stored: T): T {
    return this._drafts.drafted(key, stored);
  }

  _writeDrafted<T>(key: string, stored: T, change: (current: T) => T): Promise<boolean> {
    return this._drafts.write(key, stored, change);
  }

  _sendTestNotification = async (userId?: string): Promise<void> => {
    if (userId) this._testingUser = userId;
    else this._testingNotification = true;
    try {
      const res = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/global/test_notification",
        ...(userId ? { user_id: userId } : {}),
      }) as { success: boolean; message?: string };
      const msg = res.message
        || (res.success ? t("test_notification_success", this._lang) : t("test_notification_failed", this._lang));
      this._showToast(msg);
    } catch {
      this._showToast(t("test_notification_failed", this._lang));
    } finally {
      if (userId) this._testingUser = "";
      else this._testingNotification = false;
    }
  };

  /** Home Assistant's own toast, at the foot of the screen. */
  private _showToast(msg: string): void {
    haToast(this, msg);
  }

  /** One WS round-trip; a rejection becomes a toast carrying the server's
   *  localized reason ("Limit reached", "Invalid date", …) and resolves
   *  undefined. The silent best-effort loaders above deliberately do NOT
   *  use this — they want a fallback value, not a toast. */
  private _ws<T = unknown>(
    payload: Record<string, unknown>,
    fallbackKey?: string,
    busy?: (busy: boolean) => void,
  ): Promise<T | undefined> {
    return runWs<T>(this, payload, { fallbackKey, busy, onError: (msg) => this._showToast(msg) });
  }

  @state() _compacting = false;

  /** #170: renumber every object, task and completion sequentially — an
   *  explicit, admin-only action behind a confirm (printed booklets keep the
   *  old numbers, so this is never done silently). */
  async _compactReferenceNumbers(): Promise<void> {
    const L = this._lang;
    if (this._compacting) return;
    const ok = await confirmAction(this.hass, {
      title: t("settings_compact_refs", L),
      message: t("settings_compact_refs_confirm", L),
      confirmText: t("settings_compact_refs", L),
      danger: true,
    });
    if (!ok) return;
    const res = await this._ws<{ objects: number; tasks: number; completions: number }>(
      { type: "maintenance_supporter/reference_numbers/compact" },
      "action_error",
      (b) => { this._compacting = b; },
    );
    if (!res) return;
    this._showToast(
      t("settings_compact_refs_done", L)
        .replace("{objects}", String(res.objects))
        .replace("{tasks}", String(res.tasks))
        .replace("{completions}", String(res.completions)),
    );
  }

  /** Bounded integer settings: an out-of-range entry used to be dropped
   *  silently while the field kept showing it (bug review 2026-09-04). Now
   *  it is named in a toast and the field snaps back to the stored value;
   *  a server reject snaps back the same way — by writing `input.value`
   *  directly, since these inputs no longer bind through `live()` (bug
   *  audit 2026-09-12). */
  _onBoundedIntChange(e: Event, key: string, min: number, max: number, current: number): void {
    const input = e.target as HTMLInputElement;
    const v = parseInt(input.value, 10);
    if (Number.isInteger(v) && v >= min && v <= max) {
      void this._updateSetting(key, v).then((ok) => { if (!ok) input.value = String(current); });
      return;
    }
    this._showToast(
      t("settings_value_out_of_range", this._lang).replace("{min}", String(min)).replace("{max}", String(max)),
    );
    input.value = String(current);
  }

  private _downloadFile(content: string, filename: string, mime: string): void {
    // Companion-app safe download (target=_blank + DOM + deferred revoke).
    downloadTextFile(content, filename, mime);
  }

  // --- Render ---

  render() {
    const L = this._lang;
    if (this._loadFailed && !this._loading) {
      return html`<div class="settings-section settings-load-failed">
        <p class="settings-load-error" role="alert">${t("settings_load_failed", L)}</p>
        <button class="ha-button secondary settings-retry" @click=${() => { void this._loadSettings(); }}>${t("retry", L)}</button>
      </div>`;
    }
    if (!this._sectionsShown || !this._settings) {
      return html`<div class="settings-loading">${t("loading", L)}</div>`;
    }

    return html`
      ${renderFeatures(this, L)}
      ${renderPanelAccess(this, L)}
      ${renderSharedDevices(this, L)}
      ${renderMemberAvatars(this, L)}
      ${renderGeneral(this, L)}
      ${renderObjectsColumns(this, L)}
      ${this._settings.general.notifications_enabled ? renderNotifications(this, L) : nothing}
      ${this.features.budget ? renderBudget(this, L) : nothing}
      ${renderArchive(this, L)}
      ${renderVacation(this, L)}
      ${renderPrintQr(this, L)}
      ${renderImportExport(this, L)}
      ${renderHomeProfile(this, L)}
      ${renderTemplateToggles(this, L)}
    `;
  }

  /** v2.3.0 Phase 6: deep-link target. Called by the panel after a section
   *  strategy banner click navigates here with ms_action=open_<key>.
   *  Scrolls the requested settings section into view; no-op if not found. */
  public scrollToSection(target: string): void {
    requestAnimationFrame(() => {
      const sr = this.shadowRoot;
      if (!sr) return;
      const el = sr.querySelector<HTMLElement>(`[data-section="${target}"]`)
        ?? sr.querySelector<HTMLElement>(`[data-section-alt="${target}"]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  // --- Templates: the gallery's curation (v2.21) and the home profile (v2.93) ---

  @state() _allTemplates: TemplateRow[] = [];
  @state() _templateCategories: Record<string, Record<string, string>> = {};
  /** v2.93: served with the templates read (see helpers/home-profile.ts). */
  @state() _homeProfile: HomeProfile | null = null;
  @state() _tplOpenGroups: Set<string> = new Set();

  // One-shot request guard: keyed on a plain flag, NOT on the result being
  // non-empty — an empty catalog answer would otherwise re-trigger the load
  // with every draw forever (Lit update loop; caught by the settings tests).
  private _templatesRequested = false;
  /** When a templates read that failed may be asked again (0 = none failed). */
  private _templatesRetryAt = 0;

  /** A templates read failed and its pause is over. */
  private get _templatesRetryDue(): boolean {
    return !!this._templatesRetryAt && Date.now() >= this._templatesRetryAt;
  }

  private async _loadTemplates(): Promise<void> {
    if (this._templatesRequested && !this._templatesRetryDue) return;
    this._templatesRequested = true;
    this._templatesRetryAt = 0;
    try {
      const res = await this.hass.connection.sendMessagePromise<{
        templates: TemplateRow[];
        categories: Record<string, Record<string, string>>;
        profile?: HomeProfile;
      }>({
        type: "maintenance_supporter/templates",
        language: this._lang,
      });
      this._allTemplates = res.templates || [];
      this._templateCategories = res.categories || {};
      this._homeProfile = res.profile ?? null;
    } catch {
      // The sections draw empty, and a later draw of the page asks again.
      // The flag stayed set, so nothing did until the page was opened anew
      // (review 2026-12-06, L7a). After a pause, not from the next draw: a
      // draw can follow at once, and one after another. The pause's end is
      // itself a reason to draw at the next state change (`_drawnReads`).
      this._templatesRetryAt = Date.now() + TEMPLATES_RETRY_MS;
    }
  }

  async _setHomeRegion(value: string): Promise<void> {
    if (await this._updateSetting("home_region", value)) {
      // The region changes intervals and which checks exist — refetch.
      this._templatesRequested = false;
      await this._loadTemplates();
    }
  }

  async _setHomeType(value: string): Promise<void> {
    if (await this._updateSetting("home_type", value)) {
      // The dwelling drives the recommendations — refetch the profile.
      this._templatesRequested = false;
      await this._loadTemplates();
    }
  }

  _toggleTemplate(id: string, visible: boolean): void {
    // From the draft: two templates switched off in a row sent [a] and then
    // [b], and the first came back (review 2026-12-06, M22).
    this._writeDrafted("disabled_template_ids", this._settings!.disabled_template_ids || [], (current) => {
      const hidden = new Set(current);
      if (visible) hidden.delete(id);
      else hidden.add(id);
      return [...hidden];
    });
  }

  /** Expand/collapse one gallery group (collapsed by default). */
  _toggleTplGroupOpen(catId: string): void {
    const next = new Set(this._tplOpenGroups);
    if (next.has(catId)) next.delete(catId);
    else next.add(catId);
    this._tplOpenGroups = next;
  }

  /** Toggle-all for one category group in the template gallery. */
  _toggleTemplateGroup(ids: string[], visible: boolean): void {
    // From the draft, as one template's switch above (M22).
    this._writeDrafted("disabled_template_ids", this._settings!.disabled_template_ids || [], (current) => {
      const hidden = new Set(current);
      for (const id of ids) {
        if (visible) hidden.delete(id);
        else hidden.add(id);
      }
      return [...hidden];
    });
  }

  _toggleColumn(key: string, on: boolean): void {
    // From the draft: two boxes ticked in a row each sent the list of the
    // last render, and the first tick was lost (review 2026-12-06, M22).
    this._writeDrafted("objects_table_columns", this._settings!.objects_table_columns, (columns) => {
      const current = new Set(sanitizeColumns(columns));
      if (on) current.add(key);
      else current.delete(key);
      // Persist in canonical order; required columns are always kept.
      return OBJECT_COLUMNS
        .filter((c) => c.required || current.has(c.key))
        .map((c) => c.key);
    });
  }

  // --- Vacation actions ---

  async _loadAllTasksForVacation(): Promise<void> {
    const result = await this._ws<{ objects: Array<{
      entry_id: string;
      object: { name: string };
      tasks: Array<{ id: string; name: string }>;
    }> }>({ type: "maintenance_supporter/objects" });
    if (!result) return;
    const flat: VacationTask[] = [];
    for (const obj of result.objects || []) {
      for (const t of obj.tasks || []) {
        flat.push({
          entry_id: obj.entry_id,
          object_name: obj.object.name || "",
          task_id: t.id,
          task_name: t.name || "",
        });
      }
    }
    this._vacAllTasks = flat;
  }

  /** Changes made while a save is on its way: sent right after it. They
   *  were dropped, and their checkbox stayed ticked although nothing was
   *  saved (bug audit 2026-10-16, P7). */
  private _vacQueued: Record<string, unknown> | null = null;

  private async _saveVacation(patch: Record<string, unknown>): Promise<void> {
    if (this._vacSaving) {
      this._vacQueued = { ...(this._vacQueued ?? {}), ...patch };
      return;
    }
    this._vacSaving = true;
    try {
      const result = await this._ws<SettingsResponse["vacation"]>({
        type: "maintenance_supporter/vacation/update",
        ...patch,
      });
      if (!result) {
        // Refused (the toast says why): the toggle or tick set at once
        // stayed as if saved (bug audit 2026-10-16, P7). The server's state
        // is read back; a queued save answers with it anyway.
        // Silent (no onError): the refusal already has its toast.
        if (!this._vacQueued) {
          const current = await runWs<SettingsResponse["vacation"]>(this, { type: "maintenance_supporter/vacation/state" });
          if (current) this._applyVacationState(current);
        }
        return;
      }
      this._applyVacationState(result);
      // Notify the panel (so the Vacation tab can appear/disappear)
      this.dispatchEvent(new CustomEvent("settings-changed"));
    } finally {
      this._vacSaving = false;
      const queued = this._vacQueued;
      this._vacQueued = null;
      if (queued) void this._saveVacation(queued);
    }
  }

  /** Server is the source of truth — re-hydrated from it, except what a
   *  queued change is about to overwrite. */
  private _applyVacationState(v: SettingsResponse["vacation"]): void {
    const queued = this._vacQueued ?? {};
    if (!("enabled" in queued)) this._vacEnabled = v.enabled;
    if (!("start" in queued)) this._vacStart = v.start || "";
    if (!("end" in queued)) this._vacEnd = v.end || "";
    if (!("buffer_days" in queued)) this._vacBuffer = v.buffer_days;
    if (!("exempt_task_ids" in queued)) this._vacExempt = new Set(v.exempt_task_ids || []);
    this._vacIsActive = v.is_active;
    this._vacWindowEnd = v.window_end;
  }

  _toggleVacationEnabled(on: boolean): void {
    this._vacEnabled = on;
    this._saveVacation({ enabled: on });
  }

  _setVacationDate(which: "start" | "end", value: string): void {
    // Kept at once, like the switch: the field has written the date into
    // itself, and a refused one (an end before the start) goes back to the
    // stored date only when the state changes back from it. Unchanged, the
    // field went on showing the refused date (review 2026-12-06, M24).
    if (which === "start") this._vacStart = value;
    else this._vacEnd = value;
    const patch: Record<string, unknown> = {};
    patch[which] = value || null;
    // The other date follows one that passes it. A new start after the old
    // end (the next trip) was refused until the end had been moved first
    // (browser walkthrough 2026-12-13); both go in one save now. ISO days
    // compare as text.
    if (value && this._vacStart && this._vacEnd && this._vacStart > this._vacEnd) {
      const other = which === "start" ? "end" : "start";
      if (other === "end") this._vacEnd = value;
      else this._vacStart = value;
      patch[other] = value;
    }
    // What the preview listed was for the dates before.
    this._vacPreview = [];
    this._vacPreviewLoaded = false;
    this._saveVacation(patch);
  }

  /** Out of range used to be dropped SILENTLY here while the Lovelace
   *  vacation card sent it and showed the server's error — now both reject
   *  it up front with the same message (DRY audit 2026-09-26). */
  _setVacationBuffer(e: Event): void {
    const input = e.target as HTMLInputElement;
    const [min, max] = VACATION_BUFFER_DAYS_RANGE;
    const v = Number(input.value);
    if (input.value.trim() !== "" && Number.isInteger(v) && v >= min && v <= max) {
      this._saveVacation({ buffer_days: v });
      return;
    }
    this._showToast(
      t("settings_value_out_of_range", this._lang).replace("{min}", String(min)).replace("{max}", String(max)),
    );
    input.value = String(this._vacBuffer);
  }

  _toggleVacationExempt(taskId: string, on: boolean): void {
    const next = new Set(this._vacExempt);
    if (on) next.add(taskId); else next.delete(taskId);
    // Kept at once: a second tick before the first save answered built on
    // the old list and undid the first (P7).
    this._vacExempt = next;
    this._saveVacation({ exempt_task_ids: [...next] });
  }

  async _loadVacationPreview(): Promise<void> {
    const result = await this._ws<{ rows: VacationPreviewRow[] }>(
      { type: "maintenance_supporter/vacation/preview" },
      undefined,
      (busy) => { this._vacPreviewLoading = busy; },
    );
    if (result) {
      this._vacPreview = result.rows || [];
      this._vacPreviewLoaded = true;
    }
  }

  async _previewActionComplete(row: VacationPreviewRow): Promise<void> {
    if (this._previewBusy) return;
    this._previewBusy = true;
    try {
      const ok = await this._ws({
        type: "maintenance_supporter/task/complete",
        entry_id: row.entry_id,
        task_id: row.task_id,
      });
      if (ok === undefined) return;
      this._showToast(t("vacation_marked_complete", this._lang));
      await this._loadVacationPreview();
    } finally {
      this._previewBusy = false;
    }
  }

  async _previewActionSkip(row: VacationPreviewRow): Promise<void> {
    if (this._previewBusy) return;
    this._previewBusy = true;
    try {
      const ok = await this._ws({
        type: "maintenance_supporter/task/skip",
        entry_id: row.entry_id,
        task_id: row.task_id,
        reason: "Skipped before vacation",
      });
      if (ok === undefined) return;
      this._showToast(t("vacation_marked_skip", this._lang));
      await this._loadVacationPreview();
    } finally {
      this._previewBusy = false;
    }
  }

  async _endVacationNow(): Promise<void> {
    const result = await this._ws<SettingsResponse["vacation"]>({ type: "maintenance_supporter/vacation/end_now" });
    if (!result) return;
    this._vacEnabled = result.enabled;
    this._vacEnd = result.end || "";
    this._vacIsActive = result.is_active;
    this._vacWindowEnd = result.window_end;
    this.dispatchEvent(new CustomEvent("settings-changed"));
    this._showToast(t("vacation_ended", this._lang));
  }

  async _loadQrObjects(): Promise<void> {
    const rows = await this._loadObjectRows();
    if (!rows) return;
    this._qrObjects = rows;
    this._qrObjectsLoaded = true;
  }

  /** {entry_id, name, task_count, quick_count} of every object, name-sorted —
   *  the QR batch and the export section both pick objects from this list.
   *  ``quick_count``: tasks with quick-complete defaults (#192), the only
   *  ones a quick-complete code is printed for. */
  private async _loadObjectRows(): Promise<ObjectRow[] | undefined> {
    const result = await this._ws<{
      objects: Array<{ entry_id: string; object: { name: string }; tasks: Array<{ quick_complete_defaults?: Record<string, unknown> | null }> }>;
    }>({
      type: "maintenance_supporter/objects",
    });
    if (!result) return undefined;
    return (result.objects || []).map((o) => ({
      entry_id: o.entry_id,
      name: o.object.name,
      task_count: (o.tasks || []).length,
      quick_count: (o.tasks || []).filter((tk) => quickCompleteOn(tk)).length,
    })).sort((a, b) => a.name.localeCompare(b.name));
  }

  _toggleQrObject(entryId: string, on: boolean): void {
    const next = new Set(this._qrSelectedEntries);
    // First toggle off "all implicit" by materialising the current all-selected state
    if (next.size === 0) {
      for (const o of this._qrObjects) next.add(o.entry_id);
    }
    if (on) next.add(entryId); else next.delete(entryId);
    // If user re-selects everything, collapse back to "empty = all"
    if (next.size === this._qrObjects.length) next.clear();
    this._qrSelectedEntries = next;
  }

  _toggleQrAction(action: string, on: boolean): void {
    const next = new Set(this._qrActions);
    if (on) next.add(action); else next.delete(action);
    this._qrActions = next;
  }

  async _generateBatch(): Promise<void> {
    this._qrBatchLoading = true;
    this._qrBatchResults = [];
    try {
      const msg: Record<string, unknown> = {
        type: "maintenance_supporter/qr/batch_generate",
        actions: [...this._qrActions],
        url_mode: this._qrUrlMode,
      };
      if (this._qrSelectedEntries.size > 0) {
        msg.entry_ids = [...this._qrSelectedEntries];
      }
      const result = await this._ws<{ qrs: QrCode[] }>(msg);
      if (!result) return;
      this._qrBatchResults = result.qrs || [];
      if (this._qrBatchResults.length === 0) {
        this._showToast(t("qr_print_empty", this._lang));
      }
    } finally {
      this._qrBatchLoading = false;
    }
  }

  _printQrs(): void {
    // Open a clean popup window with only the QR grid + print stylesheet.
    // The earlier `window.print()` approach inherited the full HA shell
    // (sidebar, top bar, menu) because @media print rules in this Lit
    // component's shadow DOM don't reach those outer elements.
    if (this._qrBatchResults.length === 0) return;
    const L = this._lang;
    const sheet = (live: boolean): string => qrPrintSheet(this._qrBatchResults, L, live);
    const win = window.open("", "_blank", "width=900,height=1100");
    if (!win) {
      // No window (Home Assistant's iOS and macOS apps, a popup blocker):
      // the sheet is left with the server and offered as a link. Only where
      // that fails, the legacy in-place print, so the person still gets
      // *something* (with the HA shell around it, as they reported).
      void offerPrintLink(this.hass, sheet(false), L, false).then((offered) => {
        if (!offered) window.print();
      });
      return;
    }
    win.document.open();
    win.document.write(sheet(true));
    win.document.close();
  }

  // --- Export / Import actions ---

  private get _selectedEntryIds(): string[] | undefined {
    return this._exportSelectedEntries.size ? [...this._exportSelectedEntries] : undefined;
  }

  async _loadExportObjects(): Promise<void> {
    const rows = await this._loadObjectRows();
    if (!rows) return;
    this._exportObjects = rows;
    this._exportObjectsLoaded = true;
  }

  _toggleExportObject(entryId: string, on: boolean): void {
    const next = new Set(this._exportSelectedEntries);
    if (next.size === 0) {
      for (const o of this._exportObjects) next.add(o.entry_id);
    }
    if (on) next.add(entryId); else next.delete(entryId);
    if (next.size === this._exportObjects.length) next.clear();
    this._exportSelectedEntries = next;
  }

  async _exportJson(): Promise<void> {
    const ids = this._selectedEntryIds;
    const result = await this._ws<{ data: string }>({
      type: "maintenance_supporter/export",
      format: "json",
      include_history: this._includeHistory,
      ...(ids ? { entry_ids: ids } : {}),
    });
    if (!result) return;
    // Dated by HA's day, like every date inside the export.
    const ts = haToday();
    this._downloadFile(result.data, `maintenance_export_${ts}.json`, "application/json");
    this._showToast(t("settings_export_success", this._lang));
  }

  /** The SECOND export: the global entry's settings (groups, saved views,
   *  vacation, notification/budget settings, feature toggles) — the objects
   *  export deliberately excludes them. Re-import via the regular import. */
  async _exportSettings(): Promise<void> {
    const result = await this._ws<{ data: string }>({ type: "maintenance_supporter/settings/export" });
    if (!result) return;
    const ts = haToday();
    this._downloadFile(result.data, `maintenance_settings_${ts}.json`, "application/json");
    this._showToast(t("settings_export_success", this._lang));
  }

  async _exportYaml(): Promise<void> {
    const ids = this._selectedEntryIds;
    const result = await this._ws<{ data: string }>({
      type: "maintenance_supporter/export",
      format: "yaml",
      include_history: this._includeHistory,
      ...(ids ? { entry_ids: ids } : {}),
    });
    if (!result) return;
    const ts = haToday();
    this._downloadFile(result.data, `maintenance_export_${ts}.yaml`, "application/yaml");
    this._showToast(t("settings_export_success", this._lang));
  }

  async _exportCsv(): Promise<void> {
    const ids = this._selectedEntryIds;
    const result = await this._ws<{ csv: string }>({
      type: "maintenance_supporter/csv/export",
      ...(ids ? { entry_ids: ids } : {}),
    });
    if (!result) return;
    const ts = haToday();
    this._downloadFile(result.csv, `maintenance_export_${ts}.csv`, "text/csv");
    this._showToast(t("settings_export_success", this._lang));
  }

  /** D#253: the history as CSV, one row per entry, for the chosen objects
   *  and (optionally) a date range. */
  async _exportHistoryCsv(): Promise<void> {
    // A date typed wrong stays in its field, in red: no export with the
    // date that stood there before (or with none). Only this block's two
    // fields are asked; the vacation dates above save as they change.
    if (focusInvalidDate(this.shadowRoot?.querySelector(".history-csv-block"))) return;
    const ids = this._selectedEntryIds;
    const result = await this._ws<{ csv: string }>({
      type: "maintenance_supporter/csv/history",
      ...(ids ? { entry_ids: ids } : {}),
      ...(this._historyCsvFrom ? { date_from: this._historyCsvFrom } : {}),
      ...(this._historyCsvTo ? { date_to: this._historyCsvTo } : {}),
    });
    if (!result) return;
    this._downloadFile(result.csv, `maintenance_history_${haToday()}.csv`, "text/csv");
    this._showToast(t("settings_export_success", this._lang));
  }

  _clearImportResult(): void {
    this._importChecked = null;
    this._importUnmatched = [];
    this._importSkipped = [];
    this._importWarnings = [];
  }

  async _importCsvAction(): Promise<void> {
    await this._sendImport(false);
  }

  /** Send the pasted text to its importer. `dryRun`: the importer goes
   *  through the file and answers what an import would do, and changes
   *  nothing (phase 3). An import creates object after object and cannot be
   *  taken back as a whole; what it leaves out and drops was known only
   *  afterwards. The answer has the same fields, so it is shown by the same
   *  lists, under a line that says it was a check. */
  async _sendImport(dryRun: boolean): Promise<void> {
    const content = this._importCsv.trim();
    if (!content) return;
    // A CSV export has an "object_name" header cell; anything else (JSON
    // `{`/`[` or YAML `version:`) goes to the structured importer, which
    // parses JSON and YAML alike.
    const isCsv = isCsvExport(content);
    this._clearImportResult();
    const result = await this._ws<{
      created: number; unmatched_users?: string[]; errors?: unknown; imported?: unknown; settings_applied?: unknown; dry_run?: unknown;
    }>(
      {
        ...(isCsv
          ? { type: "maintenance_supporter/csv/import", csv_content: content }
          : { type: "maintenance_supporter/json/import", json_content: content }),
        // Only sent for a check: a server older than the panel refuses a
        // field it does not know, and so cannot take a check for an import.
        ...(dryRun ? { dry_run: true } : {}),
      },
      undefined,
      (busy) => { this._importLoading = busy; },
    );
    if (!result) return;
    // The text was changed while the check ran: its answer is about the old one.
    if (dryRun && this._importCsv.trim() !== content) return;
    const count = result.created ?? 0;
    if (dryRun) {
      // An answer that does not say it was a dry run was an import: said
      // as one (it cannot happen with this server; it must not be shown as
      // "nothing was changed" if it ever does).
      if (result.dry_run === true) {
        this._importSkipped = importSkipped(result.errors);
        this._importWarnings = importWarnings(result.imported);
        this._importUnmatched = Array.isArray(result.unmatched_users) ? result.unmatched_users : [];
        this._importChecked = { count, settings: Array.isArray(result.settings_applied) && result.settings_applied.length > 0 };
        return;
      }
    }
    // D#309: the reply names the objects it left out; "0 objects imported
    // successfully" was all the page said of a file whose object exists
    // already. With something left out the text stays, to be corrected and
    // sent again (what did arrive is left out the next time, by its name).
    const skipped = importSkipped(result.errors);
    // A file of settings alone imports no object: "0 objects imported
    // successfully" said nothing of what it did (D10-2).
    const settingsOnly = count === 0 && Array.isArray(result.settings_applied) && result.settings_applied.length > 0;
    if (settingsOnly) {
      this._showToast(t("settings_import_settings_applied", this._lang));
    } else if (count > 0 || !skipped.length) {
      // "1 objects imported" read wrong in every language with a plural.
      this._showToast(t(count === 1 ? "settings_import_success_one" : "settings_import_success", this._lang).replace("{count}", String(count)));
    }
    this._importSkipped = skipped;
    this._importWarnings = importWarnings(result.imported);
    this._importUnmatched = Array.isArray(result.unmatched_users) ? result.unmatched_users : [];
    if (!skipped.length) this._importCsv = "";
    this.dispatchEvent(new CustomEvent("settings-changed"));
  }

  // --- Documents archive (ZIP with file contents) ---

  async _exportDocsArchive(): Promise<void> {
    this._docArchiveLoading = true;
    try {
      const raw = this._selectedEntryIds;
      const q = raw ? `?entry_ids=${encodeURIComponent(raw.join(","))}` : "";
      const signed = await signApiPath(this.hass, `/api/maintenance_supporter/documents/archive${q}`);
      downloadUrl(signed, "maintenance-documents.zip");
    } catch {
      this._showToast(t("action_error", this._lang));
    }
    this._docArchiveLoading = false;
  }

  _triggerDocsArchiveImport(): void {
    const input = this.renderRoot.querySelector(".docs-archive-file") as HTMLInputElement | null;
    input?.click();
  }

  async _importDocsArchive(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this._docArchiveLoading = true;
    try {
      const form = new FormData();
      form.append("file", file, file.name);
      const result = await postMultipart<{
        blobs_written: number; documents_created: number; files_missing?: number; objects_unmatched?: string[];
        documents_left_out?: number; documents_cap?: number;
      }>(
        this.hass, "/api/maintenance_supporter/documents/archive", form, "docs_archive_too_large", ["docs_archive_no_manifest"],
      );
      const parts = [
        t("settings_docs_import_success", this._lang)
          .replace("{blobs}", String(result.blobs_written ?? 0))
          .replace("{docs}", String(result.documents_created ?? 0)),
      ];
      // Documents whose file the archive did not carry are not created —
      // said, so a file left out when zipping again is noticed.
      if (result.files_missing) {
        parts.push(t("settings_docs_import_missing", this._lang).replace("{n}", String(result.files_missing)));
      }
      // An object takes as many documents as an upload gives it: the ones
      // past that are named, or the restore reads as complete.
      if (result.documents_left_out) {
        parts.push(
          t("settings_docs_import_left_out", this._lang)
            .replace("{n}", String(result.documents_left_out))
            .replace("{max}", String(result.documents_cap ?? "")),
        );
      }
      // An archived object no object here matches: its documents were
      // skipped, which read as a plain success (bug audit 2026-10-16, F10).
      if (result.objects_unmatched?.length) {
        parts.push(t("settings_docs_import_unmatched", this._lang).replace("{names}", result.objects_unmatched.join(", ")));
      }
      this._showToast(parts.join(" · "));
      this.dispatchEvent(new CustomEvent("settings-changed"));
    } catch (e) {
      // A 413 names the limit; anything else stays the generic message.
      this._showToast(
        e instanceof Error && e.message === "docs_archive_too_large"
          ? t("docs_archive_too_large", this._lang)
            .replace("{max}", `${formatNumber(DOCS_ARCHIVE_MAX_BYTES / (1024 * 1024), this._lang)} MB`)
          : e instanceof Error && e.message === "docs_archive_no_manifest"
            ? t("docs_archive_no_manifest", this._lang)
            : t("action_error", this._lang),
      );
    }
    input.value = "";
    this._docArchiveLoading = false;
  }

  // --- Styles ---

  static styles = settingsViewStyles;
}

if (!customElements.get("maintenance-settings-view")) {
  customElements.define("maintenance-settings-view", MaintenanceSettingsView);
}
