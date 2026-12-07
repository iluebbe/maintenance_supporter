/** Settings view component for the Maintenance Supporter panel. */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { live } from "lit/directives/live.js";
import type { HomeAssistant, AdvancedFeatures, BudgetStatus, HAUser } from "../types";
import { t, langOf, personStyles, syncCurrencyDecimals, formatNumber } from "../styles";
import { signApiPath } from "../helpers/document-url";
import { downloadUrl } from "../helpers/download";
import {
  IMPORT_WARNINGS_SHOWN,
  importSkipped,
  importWarnings,
  isCsvExport,
  type ImportSkipKind,
  type ImportSkipped,
  type ImportWarnings,
} from "../helpers/import-format";
import { UserService } from "../user-service";
import { AVATAR_PALETTE, personOf, renderPersonAvatar } from "../helpers/person";
import { OBJECT_COLUMNS, sanitizeColumns } from "../helpers/object-columns";
import { downloadTextFile } from "../helpers/download";
import { escapeHtml } from "../helpers/html-escape";
import { effectiveRowActionStyle, invalidateSettingsCache, ROW_ACTION_STYLES } from "../helpers/settings-cache";
import { SETTING_INT_RANGES, VACATION_BUFFER_DAYS_RANGE, settingIntRange } from "../helpers/setting-ranges";
import { ToastTimer, haToast } from "../helpers/toast";
import { betaUi, betaWith, haHas, onBetaUiChange, setBetaUi } from "../helpers/beta-ui";
import { haToday } from "../helpers/ha-time";
import { runWs } from "../helpers/ws-run";
import { DOCS_ARCHIVE_MAX_BYTES, postMultipart } from "../helpers/photo-upload";
import { countryName, detectionReasons, dwellingLabel, type HomeProfile } from "../helpers/home-profile";
import { vacationPhase } from "../helpers/vacation-phase";
import { quickCompleteOn } from "../helpers/quick-complete";
import { MAX_MIRROR_TODO_LISTS, isOwnTodoList } from "../helpers/mirror-lists";
import { entityName } from "../helpers/trigger-entities";
import "./ms-date-field";
import { confirmAction } from "../helpers/confirm";
import { collapsible } from "../helpers/collapsible";
import { selectField, selectIsHa } from "../helpers/select-field";
import { NOTIFICATION_LANGUAGE_AUTO, NOTIFICATION_LANGUAGES, notificationLanguageName } from "../helpers/notification-languages";
import { normLang } from "../helpers/locale-core";
import { checkField } from "../helpers/check-field";
import { toggleWeekday, weekdayChipStyles, weekdayChips } from "../helpers/weekday-chips";
import { onActivationKey } from "../helpers/keyboard";
import { typed } from "../helpers/typed-value";

/** D#309: one sentence per reason an import left objects out. */
const IMPORT_SKIPPED_TEXT: Record<ImportSkipKind, string> = {
  exists: "settings_import_skipped_exists",
  invalid: "settings_import_skipped_invalid",
  error: "settings_import_skipped_error",
};

/** One household member and the notify services they actually resolve to.
 *  Empty `services` means no Companion device is linked, so their reminders
 *  fall back to the household notification service. */
interface PersonNotifyTarget {
  user_id: string;
  name: string;
  services: string[];
}

/* Settings response shape from WS maintenance_supporter/settings */
interface SettingsResponse {
  features: AdvancedFeatures;
  admin_panel_user_ids?: string[];
  /** #233 follow-up: accounts several people use (a kitchen tablet). */
  shared_device_user_ids?: string[];
  /** #169 follow-up: per-member avatar overrides. */
  member_display?: Record<string, { initials?: string; color?: string }>;
  operator_write_enabled?: boolean;
  objects_table_columns?: string[];
  /** v2.21: template-gallery curation — hidden template ids. */
  disabled_template_ids?: string[];
  /** v2.93: home profile dwelling type — auto | house | apartment. */
  home_type?: string;
  home_region?: string;
  general: {
    default_warning_days: number;
    notifications_enabled: boolean;
    notify_service: string;
    // Shared pickable-target list computed server-side (build_notify_targets),
    // so the picker matches the options-flow dropdown exactly. Optional for
    // backward-compat with an older backend that didn't send it.
    notify_targets?: string[];
    /** v2.67: todo.* entity the buy-task shopping sync mirrors into ("" = off). */
    shopping_list_entity?: string;
    /** #231: the to-do lists every task without its own is mirrored into. */
    mirror_todo_default_entities?: string[];
    /** #273: user id → that person's own to-do list. */
    todo_person_lists?: Record<string, string>;
    panel_enabled: boolean;
    panel_title: string;
    /** 2.94: the sidebar title an empty field means (server language). */
    panel_title_default?: string;
    /** Opt-in copy of the shipped Assist sentences into the config dir. */
    install_assist_sentences?: boolean;
    /** #146: household "low" floors (percent) for discovery + battery fleet. */
    default_consumable_threshold?: number;
    battery_low_percent?: number;
    /** #180: a low battery counts as replaced only once its level is above this. */
    battery_recovered_percent?: number;
    battery_low_delay_minutes?: number;
    battery_auto_record_recovery?: boolean;
    /** D#182: shopping-search URL with {q} ("" = automatic) + the automatic value in effect. */
    part_search_url_template?: string;
    part_search_url_default?: string;
    /** D#162 follow-up: per-type lifetime overrides + the computed catalog. */
    battery_lifetime_months?: Record<string, number>;
    battery_lifetimes?: {
      type: string;
      months: number;
      source: "override" | "table" | "default";
      default_months: number;
      override_months: number | null;
      /** What the fleet learned for this type, per device model (never applied type-wide). */
      learned_models: { model: string; model_key: string; months: number; samples: number }[];
      in_fleet: boolean;
    }[];
    /** Computed: what Battery Notes reports (null when not installed). */
    battery_notes?: {
      default: number;
      devices: number;
      overrides: { name: string; device_id: string | null; threshold: number }[];
      more: number;
    } | null;
    /** #145: how task rows show Complete / Skip. */
    row_action_style?: "buttons_compact" | "buttons" | "icons";
    row_action_style_set?: boolean;
    /** #170: reference numbers in front of names in every list. */
    ref_numbers_in_lists?: boolean;
    row_action_notice_pending?: boolean;
  };
  notifications: {
    due_soon_enabled: boolean;
    due_soon_interval_hours: number;
    overdue_enabled: boolean;
    overdue_interval_hours: number;
    triggered_enabled: boolean;
    triggered_interval_hours: number;
    quiet_hours_enabled: boolean;
    quiet_hours_start: string;
    quiet_hours_end: string;
    /** D#277: other quiet hours on the days picked as the weekend (0 = Monday). */
    quiet_hours_weekend_enabled?: boolean;
    quiet_hours_weekend_start?: string;
    quiet_hours_weekend_end?: string;
    quiet_hours_weekend_days?: number[];
    max_per_day: number;
    bundling_enabled: boolean;
    bundle_threshold: number;
    reminder_lead_days: number[];
    scope_view_id: string;
    /** #165: your own notification rule — event-only delivery + extra-data template. */
    event_only?: boolean;
    /** #173 follow-up: completion notifications — off | automatic | all. */
    completed?: string;
    extra_data?: string;
    /** #44: default | object_name | task_name — was only in the Configure dialog. */
    title_style?: string;
    /** D#248: in front of every title, any style ("" = none). */
    title_prefix?: string;
    /** #251: "auto" (Home Assistant's) or a notification table language. */
    language?: string;
  };
  actions: {
    complete_enabled: boolean;
    skip_enabled: boolean;
    snooze_enabled: boolean;
    snooze_duration_hours: number;
    weekly_digest_enabled: boolean;
    warranty_reminder_enabled: boolean;
    warranty_reminder_days: number;
  };
  budget: {
    monthly: number;
    yearly: number;
    alerts_enabled: boolean;
    alert_threshold_pct: number;
    currency: string;
    currency_symbol: string;
    /** Decimal places for every displayed amount (0 = whole numbers). */
    currency_decimals?: number;
    /** #104: spare parts count when bought ("purchase") or used ("use"). */
    parts_cost_mode?: string;
  };
  // v2.10.0 archive automation (panel-managed). Optional for forward-compat
  // with a backend that predates the feature.
  archive?: {
    oneoff_days: number;
    delete_archived_oneoff_days: number;
  };
  vacation: {
    enabled: boolean;
    start: string | null;
    end: string | null;
    buffer_days: number;
    exempt_task_ids: string[];
    is_active: boolean;
    window_end: string | null;
  };
}

interface VacationPreviewRow {
  task_id: string;
  entry_id: string;
  object_name: string;
  task_name: string;
  kind: "time_based" | "sensor_based";
  confidence: "deterministic" | "estimated" | "unpredictable";
  events: Array<{ date: string; status: "due_soon" | "overdue" | "triggered_est" }>;
  will_suppress: boolean;
  /** Everything the row says happens before the first day away. */
  before_departure?: boolean;
  /** The task's own skip rule (#150); absent on older backends = allowed. */
  allow_skip?: boolean;
}

// Keep in lockstep with const.BUDGET_CURRENCIES (keys + order). Parity is
// enforced by tests/test_frontend_const_parity.py (drift fails CI).
const CURRENCIES = [
  "EUR", "USD", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD", "CNY", "INR", "BRL",
  "CZK", "PLN", "RUB", "SEK", "NOK", "DKK", "UAH", "ZAR",
];

/** The currency_decimals <select> options — derived from the registry range
 *  (0..3), not a literal list. */
const CURRENCY_DECIMAL_OPTIONS: readonly number[] = (([lo, hi]) =>
  Array.from({ length: hi - lo + 1 }, (_, i) => lo + i))(SETTING_INT_RANGES.currency_decimals);

/** How long a failed templates read waits before a draw asks again: about
 *  the seconds a restarted Home Assistant does not know our commands. */
const TEMPLATES_RETRY_MS = 10_000;

export class MaintenanceSettingsView extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public features!: AdvancedFeatures;
  @property({ attribute: false }) public budget: BudgetStatus | null = null;

  @state() private _settings: SettingsResponse | null = null;
  @state() private _loading = true;
  /** The page's first read was refused or got no answer. */
  @state() private _loadFailed = false;
  @state() private _importCsv = "";
  /** People an import's tasks pointed at that match nobody on this instance
   *  (by name) — their assignments were cleared; shown until the next import. */
  @state() private _importUnmatched: string[] = [];
  /** D#309: the objects the last import left out, by reason. */
  @state() private _importSkipped: ImportSkipped[] = [];
  @state() private _importWarnings: ImportWarnings[] = [];
  @state() private _importLoading = false;
  @state() private _includeHistory = true;
  /** D#253: the history CSV's optional date range (YYYY-MM-DD, "" = open). */
  @state() private _historyCsvFrom = "";
  @state() private _historyCsvTo = "";
  @state() private _toast = "";
  @state() private _testingNotification = false;
  @state() private _personTargets: PersonNotifyTarget[] = [];
  @state() private _testingUser = "";
  @state() private _users: HAUser[] = [];
  @state() private _savedViews: Array<{ id: string; name: string }> = [];

  // Vacation mode section state (v1.2.0)
  @state() private _vacEnabled = false;
  @state() private _vacStart = "";
  @state() private _vacEnd = "";
  @state() private _vacBuffer = 3;
  @state() private _vacExempt = new Set<string>();
  @state() private _vacIsActive = false;
  @state() private _vacWindowEnd: string | null = null;
  @state() private _vacAllTasks: Array<{ entry_id: string; object_name: string; task_id: string; task_name: string }> = [];
  @state() private _vacPreview: VacationPreviewRow[] = [];
  @state() private _vacPreviewLoading = false;
  /** A preview row's Complete/Skip is in flight — the buttons disable so a
   *  double-tap cannot send the completion twice (DRY audit 2026-09-12). */
  @state() private _previewBusy = false;
  @state() private _vacSaving = false;

  // Print QR codes section state
  @state() private _qrObjects: Array<{ entry_id: string; name: string; task_count: number; quick_count: number }> = [];
  @state() private _qrSelectedEntries = new Set<string>();
  @state() private _qrActions = new Set<string>(["view"]);
  @state() private _qrUrlMode: "server" | "local" | "companion" = "companion";
  @state() private _qrBatchLoading = false;
  @state() private _qrBatchResults: Array<{
    entry_id: string; task_id: string;
    object_name: string; task_name: string;
    action: string; svg: string;
  }> = [];
  @state() private _qrObjectsLoaded = false;

  // Export/Import selective-object picker state
  @state() private _exportObjects: Array<{ entry_id: string; name: string; task_count: number; quick_count: number }> = [];
  @state() private _exportSelectedEntries = new Set<string>();
  @state() private _exportObjectsLoaded = false;
  @state() private _docArchiveLoading = false;

  private _loaded = false;
  private _userService: UserService | null = null;

  private get _lang(): string {
    return langOf(this.hass);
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

  /** #146 follow-up: what Battery Notes currently reports, with the rule
   *  spelled out — warn-toned when its default sits above our floor (then a
   *  lowered floor would silently change nothing for noted batteries). */
  /** D#162 follow-up: the typical-lifetime table — fleet types first, each
   *  with its effective months and where they come from; editing a value
   *  writes the household override, "Use default" removes it. Only batteries
   *  WITHOUT a percentage use these (the hint says so). */
  private _renderBatteryLifetimes(L: string) {
    const rows = this._settings?.general?.battery_lifetimes;
    if (!rows || !rows.length) return nothing;
    // Each edit sends the whole map: two types changed in a row sent the map
    // of the last render twice, and the first change was lost. A row shows
    // the months being written while a write of the table is out, and the
    // next edit starts from them (review 2026-12-06, M22; `_drafts`).
    const stored = this._settings?.general?.battery_lifetime_months ?? {};
    const overrides = this._drafted("battery_lifetime_months", stored);
    // A type the map being written no longer names runs on its default:
    // while "Use default" was on its way the row still showed the override
    // it had just dropped (review 2026-12-06, follow-up F3).
    const shown = (r: NonNullable<typeof rows>[number]): number => (overrides === stored ? r.months : overrides[r.type] ?? r.default_months);
    const sourceLabel = (r: NonNullable<typeof rows>[number]) => t("lifetime_source_" + r.source, L);
    const unit = t("settings_battery_lifetime_months", L);
    const learnedLine = (r: NonNullable<typeof rows>[number]) =>
      r.learned_models.length
        ? html`<div class="bl-learned">${t("settings_battery_lifetime_learned_models", L).replace(
            "{list}",
            r.learned_models.map((m) => `${m.model} ${m.months} ${unit} (${m.samples})`).join(" · "),
          )}</div>`
        : nothing;
    // No live() on the month inputs (bug audit 2026-09-12, #176 class): the
    // view re-renders on every hass assignment and live() reset a half-typed
    // value to the stored months. An out-of-range entry snaps back by
    // writing the input directly instead. A rejected one snaps back through
    // the draft: the row shows the entry while its write is out and the
    // server's months once it was refused. (Writing a number remembered
    // from before the write was wrong when a later edit of the same row was
    // still out.)
    const commit = (type: string, input: HTMLInputElement, before: number) => {
      const months = Number.parseInt(input.value, 10);
      if (!Number.isFinite(months) || months < 1 || months > 240) { input.value = String(before); return; }
      void this._writeDrafted("battery_lifetime_months", stored, (current) => ({ ...current, [type]: months }));
    };
    const reset = (type: string) => {
      void this._writeDrafted("battery_lifetime_months", stored, (current) => {
        const next = { ...current };
        delete next[type];
        return next;
      });
    };
    const fleetRows = rows.filter((r) => r.in_fleet);
    const otherRows = rows.filter((r) => !r.in_fleet);
    const row = (r: NonNullable<typeof rows>[number]) => html`
      <div class="bl-row ${r.source === "override" ? "bl-override" : ""}">
        <span class="bl-type">${r.type}${r.in_fleet ? html` <span class="bl-fleet">${t("settings_battery_lifetime_in_fleet", L)}</span>` : nothing}</span>
        <input class="bl-months" type="number" min="1" max="240" .value=${typed(String(shown(r)))}
          @change=${(e: Event) => commit(r.type, e.target as HTMLInputElement, shown(r))} />
        <span class="bl-unit">${t("settings_battery_lifetime_months", L)}</span>
        <span class="bl-source">${sourceLabel(r)}</span>
        ${r.source === "override"
          ? html`<button type="button" class="bl-reset" @click=${() => reset(r.type)}>${t("settings_battery_lifetime_reset", L)}</button>`
          : nothing}
        ${learnedLine(r)}
      </div>`;
    return html`
      <h4 class="bl-title">${t("settings_battery_lifetimes", L)}</h4>
      <div class="setting-hint">${t("settings_battery_lifetimes_hint", L)}</div>
      <div class="bl-table">
        ${fleetRows.map(row)}
        ${otherRows.length
          ? html`${collapsible({ cls: "bl-more", header: html`${otherRows.length} ×` }, html`${otherRows.map(row)}`)}`
          : nothing}
      </div>
    `;
  }

  private _renderBatteryNotesHint(L: string) {
    const bn = this._settings?.general?.battery_notes;
    if (!bn || !bn.devices) return nothing;
    const floor = this._settings?.general?.battery_low_percent ?? 20;
    const warn = bn.default > floor;
    const summary = t("bn_summary", L)
      .replace("{name}", "Battery Notes")
      .replace("{pct}", String(bn.default))
      .replace("{n}", String(bn.devices));
    const rule = (warn ? t("bn_above_floor", L).replace("{name}", "Battery Notes") : t("bn_floor_decides", L))
      .replace("{floor}", String(floor));
    // The integration name becomes the link, the rest stays text. ja/zh
    // punctuate with the fullwidth colon — an ASCII-only split linked the
    // whole sentence and then duplicated its last character (bug review
    // 2026-09-04).
    const cut = summary.search(/[:：]/);
    const linkText = cut < 0 ? summary : summary.slice(0, cut);
    const rest = cut < 0 ? "" : summary.slice(cut);
    return html`
      <div class="bn-note${warn ? " warn" : ""}">
        <ha-icon icon="${warn ? "mdi:alert-outline" : "mdi:battery-heart-variant"}"></ha-icon>
        <span>
          <a class="bn-link" href="/config/integrations/integration/battery_notes">${linkText}</a>${rest}
          ${bn.overrides.length
            ? html` · ${t("bn_overrides", L).replace("{n}", String(bn.overrides.length + bn.more))}
                ${bn.overrides.map((o, i) => html`${i ? " · " : " "}${o.device_id
                  ? html`<a class="bn-link" href="/config/devices/device/${o.device_id}">${o.name}</a>`
                  : o.name} (${o.threshold} %)`)}
                ${bn.more ? html` <span class="bn-more">${t("bn_more", L).replace("{n}", String(bn.more))}</span>` : nothing}`
            : nothing}
          <span class="bn-sub">${rule}</span>
        </span>
      </div>`;
  }

  /** #169 follow-up: Settings → household members — the avatar each member
   *  gets in task lists (initials + a palette colour). Defaults come from
   *  the backend (name / user id); an override is stored per user id. */
  private _renderMemberAvatars(L: string) {
    if (!this._users.length) return nothing;
    // Through the draft, as `_setMemberAvatar` writes: a row shows its
    // change while the write is out and the server's value once that was
    // refused. Read from the settings alone, nothing changed between the two
    // and refused initials stayed in their field (review 2026-12-06,
    // follow-up F3). `typed`, not `live`: this is a field typed into.
    const overrides = this._drafted("member_display", this._settings?.member_display || {});
    return html`
      <div class="settings-section member-avatars" data-section="member_avatars">
        <h3>${t("member_avatars", L)}</h3>
        <p class="section-desc">${t("member_avatars_hint", L)}</p>
        ${this._users.map((u) => {
          const person = personOf(u)!;
          const override = overrides[u.id] || {};
          // The avatar itself follows the members' list, read again after
          // the answer; the swatch marks a colour picked just now at once.
          const picked = override.color ?? person.color;
          return html`
            <div class="member-avatar-row">
              ${renderPersonAvatar(person)}
              <span class="member-avatar-name">${u.name}</span>
              <input class="member-initials" type="text" maxlength="3" autocomplete="off"
                aria-label="${t("member_initials", L)}"
                placeholder="${person.initials}"
                .value=${typed(override.initials ?? "")}
                @change=${(e: Event) => this._setMemberAvatar(u.id, { initials: (e.target as HTMLInputElement).value })} />
              <span class="member-palette" role="radiogroup" aria-label="${t("member_color", L)}">
                ${AVATAR_PALETTE.map((color) => html`
                  <button type="button" class="member-swatch${picked === color ? " selected" : ""}"
                    style="--person-color: ${color}" title=${color} aria-label=${color}
                    @click=${() => this._setMemberAvatar(u.id, { color })}></button>`)}
              </span>
              ${override.initials || override.color
                ? html`<button class="ha-button secondary member-reset" @click=${() => this._setMemberAvatar(u.id, null)}>${t("member_avatar_reset", L)}</button>`
                : nothing}
            </div>`;
        })}
      </div>`;
  }

  /** Merge one member's override into the map and save; null resets the member. */
  private async _setMemberAvatar(userId: string, patch: { initials?: string; color?: string } | null): Promise<void> {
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
    try {
      this._users = (await this._userService?.getUsers(true)) ?? this._users;
    } catch {
      /* keep the stale list; the next open reloads it */
    }
  }

  /** Resolves true when the server accepted the value, false on a reject
   *  (the caller decides how to snap its control back). */
  private async _updateSetting(key: string, value: unknown): Promise<boolean> {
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
      // The beta UI follows its switch at once, this page included.
      if (key === "advanced_beta_editor_visible") setBetaUi(value === true);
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

  /** A list setting as tapped while its writes are out, by setting key (bug
   *  review 2026-12-05, F10-7). A tap on the weekend's day chips sends the
   *  whole list, and the list came from the last render: Fri on and Sun off
   *  in quick succession sent [4, 5, 6] and then [5], and Friday was lost.
   *  The draft shows a tap at once, the next tap starts from it, and it is
   *  dropped when the last write of its key has answered or was refused:
   *  from then on the server's value shows again. `_writeDrafted` resolves
   *  as its write does (`_updateSetting`), for a caller that has to wait
   *  for it (M22). */
  private readonly _drafts = new Map<string, { value: unknown; writes: number }>();

  private _drafted<T>(key: string, stored: T): T {
    const draft = this._drafts.get(key);
    return draft ? (draft.value as T) : stored;
  }

  private _writeDrafted<T>(key: string, stored: T, change: (current: T) => T): Promise<boolean> {
    const value = change(this._drafted(key, stored));
    this._drafts.set(key, { value, writes: (this._drafts.get(key)?.writes ?? 0) + 1 });
    this.requestUpdate();
    const answered = (): void => {
      const draft = this._drafts.get(key);
      if (!draft) return;
      if (draft.writes > 1) this._drafts.set(key, { ...draft, writes: draft.writes - 1 });
      else this._drafts.delete(key);
      this.requestUpdate();
    };
    return this._updateSetting(key, value).finally(answered);
  }

  private _sendTestNotification = async (userId?: string): Promise<void> => {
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

  private readonly _toastTimer = new ToastTimer();

  private _showToast(msg: string): void {
    if (betaUi()) {
      haToast(this, msg);
      return;
    }
    this._toast = msg;
    this._toastTimer.schedule(() => { this._toast = ""; });
  }

  /** The beta switch lives on this page: its rows redraw as it flips. */
  private _offBetaUi: (() => void) | null = null;

  connectedCallback(): void {
    super.connectedCallback();
    this._offBetaUi = onBetaUiChange(() => this.requestUpdate());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._offBetaUi?.();
    this._offBetaUi = null;
    // A pending hide must not fire into a detached view (DRY audit 2026-09-26).
    this._toastTimer.clear();
    this._toast = "";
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

  @state() private _compacting = false;

  /** #170: renumber every object, task and completion sequentially — an
   *  explicit, admin-only action behind a confirm (printed booklets keep the
   *  old numbers, so this is never done silently). */
  private async _compactReferenceNumbers(): Promise<void> {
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
  private _onBoundedIntChange(e: Event, key: string, min: number, max: number, current: number): void {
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

  /** A bounded-integer setting input. min/max come from the registry mirror
   *  (helpers/setting-ranges.ts — the backend's exact bounds, which the WS
   *  sanitiser enforces by silently DROPPING an out-of-range value), and an
   *  out-of-range or cleared entry snaps back with a toast instead of
   *  sending a default. */
  private _intSetting(key: string, current: number) {
    const [lo, hi] = settingIntRange(key);
    return html`<input type="number" min=${lo} max=${hi} .value=${typed(String(current))}
      @change=${(e: Event) => this._onBoundedIntChange(e, key, lo, hi, current)} />`;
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
    if (this._loading || !this._settings) {
      return html`<div class="settings-loading">${t("loading", L)}</div>`;
    }

    return html`
      ${this._renderFeatures(L)}
      ${this._renderPanelAccess(L)}
      ${this._renderSharedDevices(L)}
      ${this._renderMemberAvatars(L)}
      ${this._renderGeneral(L)}
      ${this._renderObjectsColumns(L)}
      ${this._settings.general.notifications_enabled ? this._renderNotifications(L) : nothing}
      ${this.features.budget ? this._renderBudget(L) : nothing}
      ${this._renderArchive(L)}
      ${this._renderVacation(L)}
      ${this._renderPrintQr(L)}
      ${this._renderImportExport(L)}
      ${this._renderHomeProfile(L)}
      ${this._renderTemplateToggles(L)}
      ${this._toast ? html`<div class="settings-toast">${this._toast}</div>` : nothing}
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

  // --- Section: Panel Access (1.0.44+) ---

  private _renderPanelAccess(L: string) {
    // Each switch sends the whole list: two people switched on in a row
    // sent [a] and then [b], and the first was lost. The draft shows a
    // switch at once and the next one starts from it (review 2026-12-06,
    // M22; `_drafts`).
    const stored = this._settings!.admin_panel_user_ids || [];
    const selected = new Set(this._drafted("admin_panel_user_ids", stored));
    const nonAdmins = this._users.filter((u) => !u.is_admin);
    // v2.8.4: the allowlist only takes effect while delegation is on. Default
    // off → content edits stay admin-only; we hide the user list so selecting
    // someone while nothing applies can't read as "they can now edit".
    const writeEnabled = this._settings!.operator_write_enabled ?? false;

    const toggle = (uid: string, on: boolean): void => {
      this._writeDrafted("admin_panel_user_ids", stored, (current) => {
        const next = new Set(current);
        if (on) next.add(uid); else next.delete(uid);
        return [...next];
      });
    };

    return html`
      <div class="settings-section">
        <h3>${t("settings_panel_access", L)} ${writeEnabled && selected.size > 0 ? html`<span class="section-badge">${selected.size}</span>` : nothing}</h3>
        <p class="section-desc">${t("settings_panel_access_desc", L)}</p>
        ${this._switchRow(t("settings_operator_write", L), t("settings_operator_write_desc", L), writeEnabled,
          (on) => this._updateSetting("operator_write_enabled", on))}
        ${!writeEnabled
          ? nothing
          : nonAdmins.length === 0
            ? html`<div class="setting-row hint">${t("no_non_admin_users", L)}</div>`
            : nonAdmins.map((u) => html`
              ${this._switchRow(u.name || u.id.slice(0, 8), u.is_owner ? t("owner_label", L) : "", selected.has(u.id), (on) => toggle(u.id, on))}
            `)}
      </div>
    `;
  }

  // --- Section: Shared devices (#233 follow-up) ---

  /** Accounts several people use: a completion from one counts for
   *  whoever is on duty, and the history notes the device. Any account
   *  can be one (a tablet is often its own person in Home Assistant). */
  private _renderSharedDevices(L: string) {
    // Drafted like the panel's list above: each switch sends the whole list (M22).
    const stored = this._settings!.shared_device_user_ids || [];
    const selected = new Set(this._drafted("shared_device_user_ids", stored));
    const toggle = (uid: string, on: boolean): void => {
      this._writeDrafted("shared_device_user_ids", stored, (current) => {
        const next = new Set(current);
        if (on) next.add(uid); else next.delete(uid);
        return [...next];
      });
    };
    return html`
      <div class="settings-section shared-devices">
        <h3>${t("settings_shared_devices", L)} ${selected.size > 0 ? html`<span class="section-badge">${selected.size}</span>` : nothing}</h3>
        <p class="section-desc">${t("settings_shared_devices_desc", L)}</p>
        ${this._users.map((u) => html`
          ${this._switchRow(u.name || u.id.slice(0, 8), undefined, selected.has(u.id), (on) => toggle(u.id, on))}
        `)}
      </div>
    `;
  }

  // --- Section: Features ---

  /** On/off rows are HA's ha-settings-row + ha-switch (beta UI). */
  private _switchesAreHa(): boolean {
    return betaWith("ha-settings-row") && haHas("ha-switch");
  }

  /** An on/off setting: our label + checkbox, or with the beta UI Home
   *  Assistant's settings row with a switch, as in HA's own settings. */
  private _switchRow(label: unknown, desc: unknown, checked: boolean, onChange: (on: boolean) => void, cls = "") {
    if (this._switchesAreHa()) {
      return html`
        <ha-settings-row class="ha-setting-row${cls ? " " + cls : ""}">
          <span slot="heading">${label}</span>
          ${desc ? html`<span slot="description">${desc}</span>` : nothing}
          <ha-switch .checked=${checked} @change=${(e: Event) => onChange((e.target as HTMLInputElement).checked)}></ha-switch>
        </ha-settings-row>`;
    }
    return html`
      <label class="setting-row${cls ? " " + cls : ""}">
        <span>
          <span class="setting-label">${label}</span>
          ${desc !== undefined ? html`<span class="setting-desc">${desc}</span>` : nothing}
        </span>
        <input type="checkbox" .checked=${checked} @change=${(e: Event) => onChange((e.target as HTMLInputElement).checked)} />
      </label>`;
  }

  private _renderFeatures(L: string) {
    const f = this._settings!.features;
    // data-section="settings" makes this the default landing target for
    // generic "open settings" deep links. Groups CRUD lives in the global
    // options flow (Configure button on the integration entry) so a
    // "groups" target also lands here as the closest match.
    const items: { key: keyof AdvancedFeatures; settingKey: string; label: string; desc: string }[] = [
      { key: "adaptive", settingKey: "advanced_adaptive_visible", label: t("feat_adaptive", L), desc: t("feat_adaptive_desc", L) },
      { key: "seasonal", settingKey: "advanced_seasonal_visible", label: t("feat_seasonal", L), desc: t("feat_seasonal_desc", L) },
      { key: "environmental", settingKey: "advanced_environmental_visible", label: t("feat_environmental", L), desc: t("feat_environmental_desc", L) },
      { key: "budget", settingKey: "advanced_budget_visible", label: t("feat_budget", L), desc: t("feat_budget_desc", L) },
      { key: "groups", settingKey: "advanced_groups_visible", label: t("feat_groups", L), desc: t("feat_groups_desc", L) },
      { key: "checklists", settingKey: "advanced_checklists_visible", label: t("feat_checklists", L), desc: t("feat_checklists_desc", L) },
      { key: "schedule_time", settingKey: "advanced_schedule_time_visible", label: t("feat_schedule_time", L), desc: t("feat_schedule_time_desc", L) },
      { key: "completion_actions", settingKey: "advanced_completion_actions_visible", label: t("feat_completion_actions", L), desc: t("feat_completion_actions_desc_v2", L) },
      { key: "places", settingKey: "advanced_places_visible", label: t("feat_places", L), desc: t("feat_places_desc", L) },
      { key: "beta_editor", settingKey: "advanced_beta_editor_visible", label: t("feat_beta_editor", L), desc: t("feat_beta_editor_desc", L) },
    ];

    return html`
      <div class="settings-section" data-section="settings" data-section-alt="groups">
        <h3>${t("settings_features", L)}</h3>
        <p class="section-desc">${t("settings_features_desc", L)}</p>
        ${items.map((item) => this._switchRow(item.label, item.desc, f[item.key], (on) => this._updateSetting(item.settingKey, on)))}
      </div>
    `;
  }

  // --- Section: Objects table columns (#67) ---

  // --- Section: Template gallery curation (v2.21) ---

  @state() private _allTemplates: Array<{ id: string; name: string; category: string; disabled?: boolean }> = [];
  @state() private _templateCategories: Record<string, Record<string, string>> = {};
  /** v2.93: served with the templates read (see helpers/home-profile.ts). */
  @state() private _homeProfile: HomeProfile | null = null;
  @state() private _tplOpenGroups: Set<string> = new Set();

  // One-shot request guard: keyed on a plain flag, NOT on the result being
  // non-empty — an empty catalog answer would otherwise re-trigger the load
  // from render() forever (Lit update loop; caught by the settings tests).
  private _templatesRequested = false;
  /** When a templates read that failed may be asked again (0 = none failed). */
  private _templatesRetryAt = 0;

  private async _loadTemplates(): Promise<void> {
    if (this._templatesRequested && !(this._templatesRetryAt && Date.now() >= this._templatesRetryAt)) return;
    this._templatesRequested = true;
    this._templatesRetryAt = 0;
    try {
      const res = await this.hass.connection.sendMessagePromise<{
        templates: Array<{ id: string; name: string; category: string; disabled?: boolean }>;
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
      // (review 2026-12-06, L7a). After a pause, not from the next draw:
      // every state change in Home Assistant draws this page.
      this._templatesRetryAt = Date.now() + TEMPLATES_RETRY_MS;
    }
  }

  // --- Section: Home profile (v2.93) ---

  private _renderHomeProfile(L: string) {
    this._loadTemplates();
    const p = this._homeProfile;
    const setting = this._settings!.home_type || "auto";
    const c = p?.climate;
    const climate = c && c.koppen
      ? t("home_climate_value", L)
          .replace("{koppen}", c.koppen)
          .replace("{cold}", String(c.coldest_c ?? "–"))
          .replace("{warm}", String(c.warmest_c ?? "–"))
      : t("home_climate_unknown", L);
    const country = countryName(p?.country, L);
    return html`
      <div class="settings-section" data-section="home_profile">
        <h3>${t("home_profile_title", L)}</h3>
        <p class="section-desc">${t("home_profile_hint", L)}</p>
        <label class="setting-row">
          <span class="setting-label">${t("home_type_label", L)}</span>
          ${selectField({ cls: "home-type", value: setting, live: true, onChange: (e: Event) => void this._setHomeType((e.target as HTMLSelectElement).value) }, html`
            <option value="auto" ?selected=${setting === "auto"}>
              ${t("home_type_auto", L).replace("{detected}", dwellingLabel(p?.dwelling_detected ?? "unknown", L))}
            </option>
            <option value="house" ?selected=${setting === "house"}>${t("home_dwelling_house", L)}</option>
            <option value="apartment" ?selected=${setting === "apartment"}>${t("home_dwelling_apartment", L)}</option>
          `)}
        </label>
        ${p && p.dwelling_reasons.length
          ? html`<div class="setting-hint home-detected">
              ${t("home_detected_from", L).replace("{reasons}", detectionReasons(p.dwelling_reasons, L))}
            </div>`
          : nothing}
        <div class="setting-row home-climate">
          <span class="setting-label">${t("home_climate_label", L)}</span>
          <span class="home-climate-value">${country ? `${country} · ` : ""}${climate}</span>
        </div>
        ${p?.regions?.length ? this._renderHomeRegion(p, L) : nothing}
        ${p?.hemisphere === "south" ? html`<div class="setting-hint">${t("home_hemisphere_south", L)}</div>` : nothing}
        ${p && p.traits.length
          ? html`<div class="home-traits">
              ${p.traits.map((tr) => html`<span class="home-trait">${t(`home_trait_${tr}`, L)}</span>`)}
            </div>`
          : nothing}
      </div>
    `;
  }

  /** 2.94: the state / province whose rules the templates follow — shown
   *  only where the country has such rules (data/regions). */
  private _renderHomeRegion(p: HomeProfile, L: string) {
    const regions = p.regions || [];
    const setting = this._settings!.home_region || "auto";
    const value = regions.some((r) => r.code === setting) ? setting : "auto";
    const detected = p.region_detected_name || t("home_region_none", L);
    return html`
      <label class="setting-row">
        <span class="setting-label">${t("home_region_label", L)}</span>
        ${selectField({ cls: "home-region", value: value, live: true, onChange: (e: Event) => void this._setHomeRegion((e.target as HTMLSelectElement).value) }, html`
          <option value="auto" ?selected=${value === "auto"}>${t("home_type_auto", L).replace("{detected}", detected)}</option>
          ${regions.map((r) => html`<option value=${r.code} ?selected=${value === r.code}>${r.name}</option>`)}
        `)}
      </label>
      <div class="setting-hint">${t("home_region_hint", L)}</div>
    `;
  }

  private async _setHomeRegion(value: string): Promise<void> {
    if (await this._updateSetting("home_region", value)) {
      // The region changes intervals and which checks exist — refetch.
      this._templatesRequested = false;
      await this._loadTemplates();
    }
  }

  private async _setHomeType(value: string): Promise<void> {
    if (await this._updateSetting("home_type", value)) {
      // The dwelling drives the recommendations — refetch the profile.
      this._templatesRequested = false;
      await this._loadTemplates();
    }
  }

  private _renderTemplateToggles(L: string) {
    this._loadTemplates();
    // Drafted: each switch sends the whole list of hidden templates (M22, `_drafts`).
    const hidden = new Set(this._drafted("disabled_template_ids", this._settings!.disabled_template_ids || []));
    // v2.27: cluster by category (declaration order = display order) so the
    // growing catalog stays scannable — each group gets a header with its
    // icon, an enabled/total count and a toggle-all checkbox.
    const byCat = new Map<string, typeof this._allTemplates>();
    for (const catId of Object.keys(this._templateCategories)) byCat.set(catId, []);
    for (const tpl of this._allTemplates) {
      if (!byCat.has(tpl.category)) byCat.set(tpl.category, []);
      byCat.get(tpl.category)!.push(tpl);
    }
    const catName = (catId: string) =>
      (this._templateCategories[catId]?.["name_" + L] as string)
      || (this._templateCategories[catId]?.name_en as string)
      || catId;
    return html`
      <div class="settings-section" data-section="templates">
        <h3>${t("settings_templates_label", L)}</h3>
        <p class="section-desc">${t("settings_templates_hint", L)}</p>
        ${[...byCat.entries()].filter(([, tpls]) => tpls.length > 0).map(([catId, tpls]) => {
          const enabled = tpls.filter((tpl) => !hidden.has(tpl.id)).length;
          // Collapsed by default (user request): the gallery lists 30+
          // templates — folded groups with an enabled/total count keep the
          // settings page short; expand only what you're curating.
          const open = this._tplOpenGroups.has(catId);
          return html`
            <div class="tpl-group">
              <div
                class="tpl-group-head"
                role="button"
                tabindex="0"
                @click=${() => this._toggleTplGroupOpen(catId)}
                @keydown=${onActivationKey(() => this._toggleTplGroupOpen(catId))}
              >
                <ha-icon class="tpl-chevron" icon=${open ? "mdi:chevron-down" : "mdi:chevron-right"}></ha-icon>
                <ha-icon icon=${(this._templateCategories[catId]?.icon as string) || "mdi:folder-outline"}></ha-icon>
                <span class="tpl-group-name">${catName(catId)}</span>
                <span class="tpl-group-count">${enabled}/${tpls.length}</span>
                <input
                  type="checkbox"
                  title=${t("settings_templates_toggle_group", L)}
                  .checked=${enabled === tpls.length}
                  @click=${(e: Event) => e.stopPropagation()}
                  @change=${(e: Event) =>
                    this._toggleTemplateGroup(tpls.map((tpl) => tpl.id), (e.target as HTMLInputElement).checked)}
                />
              </div>
              ${open
                ? tpls.map((tpl) => html`
                    ${this._switchesAreHa()
                      ? this._switchRow(tpl.name, undefined, !hidden.has(tpl.id), (on) => this._toggleTemplate(tpl.id, on), "tpl-row")
                      : html`${checkField({ cls: "setting-row tpl-row", checked: !hidden.has(tpl.id), onChange: (e: Event) => this._toggleTemplate(tpl.id, (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${tpl.name}</span>`)}`}
                  `)
                : nothing}
            </div>
          `;
        })}
      </div>
    `;
  }

  private _toggleTemplate(id: string, visible: boolean): void {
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
  private _toggleTplGroupOpen(catId: string): void {
    const next = new Set(this._tplOpenGroups);
    if (next.has(catId)) next.delete(catId);
    else next.add(catId);
    this._tplOpenGroups = next;
  }

  /** Toggle-all for one category group in the template gallery. */
  private _toggleTemplateGroup(ids: string[], visible: boolean): void {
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

  private _renderObjectsColumns(L: string) {
    // Drafted: each box sends the whole list of columns (M22, `_drafts`).
    const selected = sanitizeColumns(this._drafted("objects_table_columns", this._settings!.objects_table_columns));
    return html`
      <div class="settings-section" data-section="objects_table_columns">
        <h3>${t("objects_table_columns_label", L)}</h3>
        <p class="section-desc">${t("objects_table_columns_hint", L)}</p>
        ${OBJECT_COLUMNS.map((col) => html`
          ${checkField({ cls: "setting-row", checked: selected.includes(col.key), disabled: !!col.required, onChange: (e: Event) => this._toggleColumn(col.key, (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t(col.labelKey, L)}</span>`)}
        `)}
      </div>
    `;
  }

  private _toggleColumn(key: string, on: boolean): void {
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

  // --- Section: General ---

  private _renderGeneral(L: string) {
    const g = this._settings!.general;
    // What the rows show now: with the beta UI icons while nobody chose.
    const rowStyle = effectiveRowActionStyle(g.row_action_style, g.row_action_style_set, !!this.features?.beta_editor);
    // Suggestible notify targets for the picker below come from the backend
    // (build_notify_targets → general.notify_targets): legacy notify services +
    // notify entities minus the generic send_message, plus the current saved
    // value. Sharing the server list keeps this picker in lockstep with the
    // options-flow dropdown. The <datalist> keeps the input free-text so
    // custom / not-yet-loaded values still work.
    const notifyServices = g.notify_targets ?? [];
    const b = this._settings!.budget;
    return html`
      <div class="settings-section">
        <h3>${t("settings_general", L)}</h3>
        <label class="setting-row">
          <span class="setting-label">${t("settings_default_warning", L)}</span>
          <!-- No live() on the typed number inputs below (bug audit
               2026-09-12, #176 class): a hass re-render must not reset a
               half-typed value; rejects snap back via _onBoundedIntChange. -->
          <!-- 0 = no warning window (due soon only on the due date) — #145. -->
          ${this._intSetting("default_warning_days", g.default_warning_days)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${t("settings_consumable_threshold", L)}</span>
          ${this._intSetting("default_consumable_threshold", g.default_consumable_threshold ?? 10)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${t("settings_battery_low_percent", L)}</span>
          ${this._intSetting("battery_low_percent", g.battery_low_percent ?? 20)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${t("settings_battery_recovered_percent", L)}</span>
          ${this._intSetting("battery_recovered_percent", g.battery_recovered_percent ?? 50)}
        </label>
        <div class="setting-hint">${t("settings_battery_recovered_percent_hint", L)}</div>
        <label class="setting-row">
          <span class="setting-label">${t("settings_battery_low_delay", L)}</span>
          ${this._intSetting("battery_low_delay_minutes", g.battery_low_delay_minutes ?? 0)}
        </label>
        <div class="setting-hint">${t("settings_battery_low_delay_hint", L)}</div>
        ${checkField({ cls: "setting-row", inputCls: "auto-record-recovery", checked: g.battery_auto_record_recovery === true, onChange: (e: Event) => this._updateSetting("battery_auto_record_recovery", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_battery_auto_record", L)}</span>`)}
        <div class="setting-hint">${t("settings_battery_auto_record_hint", L)}</div>
        ${this._renderBatteryNotesHint(L)}
        ${this._renderBatteryLifetimes(L)}
        <div class="setting-hint">${t("settings_thresholds_hint", L)}</div>
        <label class="setting-row">
          <span class="setting-label">${t("settings_part_search_url", L)}</span>
          <!-- D#182: no live() — same typed-input rule as the numbers above; the
               placeholder shows the automatic template (country, then language). -->
          <input type="url" class="part-search-url" .value=${g.part_search_url_template ?? ""}
            placeholder=${g.part_search_url_default ?? ""}
            @change=${(e: Event) => this._updateSetting("part_search_url_template", (e.target as HTMLInputElement).value.trim())} />
        </label>
        <div class="setting-hint">${t("settings_part_search_url_hint", L)}</div>
        <label class="setting-row">
          <span class="setting-label">${t("settings_row_actions", L)}</span>
          ${selectField({ value: rowStyle, live: true, onChange: (e: Event) => this._updateSetting("row_action_style", (e.target as HTMLSelectElement).value) }, html`
            ${ROW_ACTION_STYLES.map((v) => html`
              <option value=${v} ?selected=${rowStyle === v}>${t(`row_actions_${v}`, L)}</option>`)}
          `)}
        </label>
        ${checkField({ cls: "setting-row", inputCls: "refs-in-lists", checked: g.ref_numbers_in_lists === true, onChange: (e: Event) => this._updateSetting("ref_numbers_in_lists", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_ref_numbers_in_lists", L)}</span>`)}
        <div class="setting-hint">${t("settings_ref_numbers_in_lists_hint", L)}</div>
        ${this.hass?.user?.is_admin
          ? html`<div class="setting-row">
              <span class="setting-label">${t("settings_compact_refs", L)}</span>
              <button class="btn compact-refs" ?disabled=${this._compacting} @click=${this._compactReferenceNumbers}>
                <ha-icon icon="mdi:sort-numeric-ascending"></ha-icon> ${t("settings_compact_refs", L)}
              </button>
            </div>
            <div class="setting-hint">${t("settings_compact_refs_hint", L)}</div>`
          : nothing}
        <label class="setting-row">
          <span class="setting-label">${t("settings_currency", L)}</span>
          ${selectField({ value: b.currency, live: true, onChange: (e: Event) => this._updateSetting("budget_currency", (e.target as HTMLSelectElement).value) }, html`
            ${CURRENCIES.map((c) => html`<option value=${c} ?selected=${b.currency === c}>${c}</option>`)}
          `)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${t("settings_currency_decimals", L)}</span>
          ${selectField({ cls: "currency-decimals", value: String(b.currency_decimals ?? 0), live: true, onChange: (e: Event) => this._updateSetting("currency_decimals", Number((e.target as HTMLSelectElement).value)) }, html`
            ${CURRENCY_DECIMAL_OPTIONS.map((d) => html`<option value=${String(d)} ?selected=${(b.currency_decimals ?? 0) === d}>${d}</option>`)}
          `)}
        </label>
        <div class="setting-hint">${t("settings_currency_decimals_hint", L)}</div>
        <label class="setting-row">
          <span class="setting-label">${t("settings_parts_cost_mode", L)}</span>
          ${selectField({ cls: "parts-cost-mode", value: b.parts_cost_mode === "use" ? "use" : "purchase", live: true, onChange: (e: Event) => this._updateSetting("parts_cost_mode", (e.target as HTMLSelectElement).value) }, html`
            <option value="purchase" ?selected=${b.parts_cost_mode !== "use"}>${t("settings_parts_cost_purchase", L)}</option>
            <option value="use" ?selected=${b.parts_cost_mode === "use"}>${t("settings_parts_cost_use", L)}</option>
          `)}
        </label>
        <div class="setting-hint">${t("settings_parts_cost_mode_hint", L)}</div>
        ${checkField({ cls: "setting-row", checked: g.panel_enabled, onChange: (e: Event) => this._updateSetting("panel_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_panel_enabled", L)}</span>`)}
        ${g.panel_enabled ? html`
          <label class="setting-row">
            <span class="setting-label">${t("settings_panel_title", L)}</span>
            <input type="text" .value=${g.panel_title ?? ""}
              placeholder=${g.panel_title_default || "Maintenance"}
              maxlength="50"
              @change=${(e: Event) => this._updateSetting("panel_title", (e.target as HTMLInputElement).value.trim())} />
          </label>
        ` : ""}
        ${checkField({ cls: "setting-row", checked: g.install_assist_sentences ?? false, onChange: (e: Event) => this._updateSetting("install_assist_sentences", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_install_assist_sentences", L)}</span>`)}
        <div class="setting-hint">${t("settings_install_assist_sentences_hint", L)}</div>
        ${checkField({ cls: "setting-row", checked: g.notifications_enabled, onChange: (e: Event) => this._updateSetting("notifications_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_notifications", L)}</span>`)}
        ${g.notifications_enabled ? html`
          <label class="setting-row">
            <span class="setting-label">${t("settings_notify_service", L)}</span>
            <input type="text" list="ms-notify-services" .value=${g.notify_service}
              @change=${(e: Event) => this._updateSetting("notify_service", (e.target as HTMLInputElement).value.trim())} />
            <datalist id="ms-notify-services">
              ${notifyServices.map((s) => html`<option value=${s}></option>`)}
            </datalist>
          </label>
          <div class="setting-row">
            <span class="setting-label">${t("test_notification", L)}</span>
            <button class="ha-button secondary"
              ?disabled=${(!g.notify_service && !this._settings?.notifications?.event_only) || this._testingNotification}
              @click=${() => this._sendTestNotification()}>
              ${this._testingNotification ? t("testing", L) : t("send_test", L)}
            </button>
          </div>
          ${this._personTargets.length ? html`
            <div class="notify-per-person">
              <span class="setting-label">${t("notify_per_person", L)}</span>
              ${this._personTargets.map((target) => html`
                <div class="notify-person-row">
                  <span class="notify-person-name">${target.name}</span>
                  <span class="notify-person-target ${target.services.length ? "" : "muted"}">
                    ${target.services.length ? target.services.join(", ") : t("notify_no_own_device", L)}
                  </span>
                  <button class="ha-button secondary"
                    ?disabled=${!target.services.length || this._testingUser === target.user_id}
                    @click=${() => this._sendTestNotification(target.user_id)}>
                    ${this._testingUser === target.user_id ? t("testing", L) : t("send_test", L)}
                  </button>
                </div>
              `)}
            </div>
          ` : nothing}
        ` : nothing}

        <label class="setting-row">
          <span class="setting-label" title=${t("settings_shopping_list_help", L)}>${t("settings_shopping_list", L)}</span>
          ${selectField({ value: g.shopping_list_entity || "", live: true, onChange: (e: Event) => this._updateSetting("shopping_list_entity", (e.target as HTMLSelectElement).value) }, html`
            <option value="" ?selected=${!g.shopping_list_entity}>${t("shopping_list_none", L)}</option>
            ${this._todoEntities(g.shopping_list_entity || "").map((id) => html`
              <option value=${id} ?selected=${g.shopping_list_entity === id}>${id}</option>
            `)}
          `)}
        </label>
        ${this._renderMirrorTodoDefault(L, g.mirror_todo_default_entities ?? [])}
        ${this._renderPersonLists(L, g.todo_person_lists ?? {})}
      </div>
    `;
  }

  /** #273: each person's own to-do list. Their tasks appear on it too, and
   *  a tick there completes the task as them. */
  private _renderPersonLists(L: string, stored: Readonly<Record<string, string>>) {
    const people = this._users;
    if (!people.length) return nothing;
    // A row's pick shows before the server answers, and the next row's pick
    // starts from it: each pick sends the whole map (F10-7, `_drafts`).
    const picked = this._drafted("todo_person_lists", stored);
    const lists = this._todoEntities("").filter((id) => !isOwnTodoList(this.hass, id));
    for (const id of Object.values(picked)) if (!lists.includes(id)) lists.unshift(id);
    const set = (userId: string, entity: string): void => {
      this._writeDrafted("todo_person_lists", stored, (current) => {
        const next: Record<string, string> = { ...current };
        if (entity) next[userId] = entity;
        else delete next[userId];
        return next;
      });
    };
    return html`
        <div class="setting-row todo-person-lists">
          <span>
            <span class="setting-label">${t("settings_todo_person_lists", L)}</span>
            <span class="setting-desc">${t("settings_todo_person_lists_help", L)}</span>
          </span>
        </div>
        ${people.map((u) => html`
          <label class="setting-row sub-row todo-person-list" data-user=${u.id}>
            <span class="setting-label">${u.name}</span>
            ${selectField({ value: picked[u.id] ?? "", live: true, onChange: (e: Event) => set(u.id, (e.target as HTMLSelectElement).value) }, html`
              <option value="" ?selected=${!picked[u.id]}>${t("settings_todo_person_none", L)}</option>
              ${lists.map((id) => html`<option value=${id} ?selected=${picked[u.id] === id}>${entityName(this.hass, id)}</option>`)}
            `)}
          </label>`)}
    `;
  }

  /** #231: the to-do lists every task without its own goes onto while due —
   *  one checkbox per list (not our own Maintenance list, which takes no
   *  rows), at most as many as a task may name. */
  private _renderMirrorTodoDefault(L: string, stored: string[]) {
    // A box shows its tick before the server answers, and the next box
    // starts from it: each tick sends the whole list, and two lists ticked
    // in a row sent [a] and then [b] (review 2026-12-06, M22; `_drafts`).
    const picked = this._drafted("mirror_todo_default_entities", stored);
    const lists = this._todoEntities("").filter((id) => !isOwnTodoList(this.hass, id));
    for (const id of [...picked].reverse()) if (!lists.includes(id)) lists.unshift(id);
    const full = picked.length >= MAX_MIRROR_TODO_LISTS;
    const toggle = (id: string, on: boolean): void => {
      this._writeDrafted("mirror_todo_default_entities", stored, (current) => (on ? [...current, id] : current.filter((x) => x !== id)));
    };
    return html`
        <div class="setting-row mirror-todo-default">
          <span>
            <span class="setting-label">${t("settings_mirror_todo_default", L)}</span>
            <span class="setting-desc">${t("settings_mirror_todo_default_help", L)}</span>
          </span>
        </div>
        ${lists.length
          ? lists.map((id) => html`
            <label class="setting-row mirror-todo-default-list">
              <span class="setting-label">${entityName(this.hass, id)}</span>
              <input type="checkbox" data-list=${id} .checked=${picked.includes(id)}
                ?disabled=${full && !picked.includes(id)}
                @change=${(e: Event) => toggle(id, (e.target as HTMLInputElement).checked)} />
            </label>`)
          : html`<div class="setting-row hint">${t("settings_mirror_todo_default_none", L)}</div>`}
    `;
  }

  /** All todo.* entities, plus the saved value even when its integration
   *  hasn't loaded (so an offline pick isn't silently dropped from the UI). */
  private _todoEntities(current: string): string[] {
    const ids = Object.keys(this.hass?.states || {}).filter((id) => id.startsWith("todo.")).sort();
    if (current && !ids.includes(current)) ids.unshift(current);
    return ids;
  }

  // --- Section: Notifications ---

  /** D#277: other quiet hours on the days picked as the weekend. On such a
   *  day its morning ends and its evening starts at these times, so the
   *  night into Saturday ends at the weekend's end. */
  private _renderWeekendQuietHours(n: SettingsResponse["notifications"], L: string) {
    const on = !!n.quiet_hours_weekend_enabled;
    const stored = n.quiet_hours_weekend_days ?? [5, 6];
    // The chips show a tap before the server answers (F10-7, `_drafts`).
    const days = this._drafted("quiet_hours_weekend_days", stored);
    return html`
      ${checkField({ cls: "setting-row sub-row quiet-weekend-toggle", checked: on, onChange: (e: Event) => this._updateSetting("quiet_hours_weekend_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-desc">${t("settings_quiet_weekend", L)}</span>`)}
      ${on ? html`
        <div class="setting-row sub-row quiet-weekend-row quiet-weekend">
          ${weekdayChips({ lang: L, selected: days, label: t("settings_quiet_weekend_days", L), cls: "quiet-weekend-days", onToggle: (day) => this._writeDrafted("quiet_hours_weekend_days", stored, (current) => toggleWeekday(current, day)) })}
        </div>
        <div class="setting-row sub-row quiet-weekend-row">
          <span class="setting-desc">${t("settings_quiet_start", L)}</span>
          <ms-date-field kind="time" required .hass=${this.hass} .lang=${L} class="quiet-weekend-start"
            .value=${n.quiet_hours_weekend_start ?? "23:00"}
            @value-changed=${(e: CustomEvent) => { const v = e.detail.value as string; if (v) this._updateSetting("quiet_hours_weekend_start", v); }}
          ></ms-date-field>
        </div>
        <div class="setting-row sub-row quiet-weekend-row">
          <span class="setting-desc">${t("settings_quiet_end", L)}</span>
          <ms-date-field kind="time" required .hass=${this.hass} .lang=${L} class="quiet-weekend-end"
            .value=${n.quiet_hours_weekend_end ?? "10:00"}
            @value-changed=${(e: CustomEvent) => { const v = e.detail.value as string; if (v) this._updateSetting("quiet_hours_weekend_end", v); }}
          ></ms-date-field>
        </div>
        <div class="setting-hint sub-hint quiet-weekend-hint">${t("settings_quiet_weekend_hint", L)}</div>
      ` : nothing}`;
  }

  private _renderNotifications(L: string) {
    const n = this._settings!.notifications;
    const a = this._settings!.actions;
    return html`
      <div class="settings-section">
        <h3>${t("settings_notifications", L)}</h3>

        ${checkField({ cls: "setting-row", checked: n.due_soon_enabled, onChange: (e: Event) => this._updateSetting("notify_due_soon_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span>
            <span class="setting-label">${t("settings_notify_due_soon", L)}</span>
          </span>`)}
        ${n.due_soon_enabled ? html`
          <label class="setting-row sub-row">
            <span class="setting-desc">${t("settings_interval_hours", L)}</span>
            ${this._intSetting("notify_due_soon_interval_hours", n.due_soon_interval_hours)}
          </label>
        ` : nothing}

        ${checkField({ cls: "setting-row", checked: n.overdue_enabled, onChange: (e: Event) => this._updateSetting("notify_overdue_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span>
            <span class="setting-label">${t("settings_notify_overdue", L)}</span>
          </span>`)}
        ${n.overdue_enabled ? html`
          <label class="setting-row sub-row">
            <span class="setting-desc">${t("settings_interval_hours", L)}</span>
            ${this._intSetting("notify_overdue_interval_hours", n.overdue_interval_hours)}
          </label>
        ` : nothing}

        ${checkField({ cls: "setting-row", checked: n.triggered_enabled, onChange: (e: Event) => this._updateSetting("notify_triggered_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span>
            <span class="setting-label">${t("settings_notify_triggered", L)}</span>
          </span>`)}
        ${n.triggered_enabled ? html`
          <label class="setting-row sub-row">
            <span class="setting-desc">${t("settings_interval_hours", L)}</span>
            ${this._intSetting("notify_triggered_interval_hours", n.triggered_interval_hours)}
          </label>
        ` : nothing}

        ${checkField({ cls: "setting-row", checked: n.quiet_hours_enabled, onChange: (e: Event) => this._updateSetting("quiet_hours_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_quiet_hours", L)}</span>`)}
        ${n.quiet_hours_enabled ? html`
          <div class="setting-row sub-row">
            <span class="setting-desc">${t("settings_quiet_start", L)}</span>
            <ms-date-field
              kind="time"
              required
              .hass=${this.hass}
              .lang=${L}
              .value=${n.quiet_hours_start}
              @value-changed=${(e: CustomEvent) => { const v = e.detail.value as string; if (v) this._updateSetting("quiet_hours_start", v); }}
            ></ms-date-field>
          </div>
          <div class="setting-row sub-row">
            <span class="setting-desc">${t("settings_quiet_end", L)}</span>
            <ms-date-field
              kind="time"
              required
              .hass=${this.hass}
              .lang=${L}
              .value=${n.quiet_hours_end}
              @value-changed=${(e: CustomEvent) => { const v = e.detail.value as string; if (v) this._updateSetting("quiet_hours_end", v); }}
            ></ms-date-field>
          </div>
          ${this._renderWeekendQuietHours(n, L)}
        ` : nothing}

        <label class="setting-row">
          <span class="setting-label">${t("settings_max_per_day", L)}</span>
          ${this._intSetting("max_notifications_per_day", n.max_per_day)}
        </label>
        <!-- Every Snooze uses it — the task menu, a card, voice, the phone's
             button — so it is not tied to the Snooze action button (D#193:
             it only showed while that button was on). -->
        <label class="setting-row snooze-duration">
          <span class="setting-label">${t("settings_snooze_hours", L)}</span>
          ${this._intSetting("snooze_duration_hours", a.snooze_duration_hours)}
        </label>
        <div class="setting-hint">${t("settings_snooze_hours_hint", L)}</div>

        ${checkField({ cls: "setting-row", checked: n.bundling_enabled, onChange: (e: Event) => this._updateSetting("notification_bundling_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_bundling", L)}</span>`)}
        ${n.bundling_enabled ? html`
          <label class="setting-row sub-row">
            <span class="setting-desc">${t("settings_bundle_threshold", L)}</span>
            ${this._intSetting("notification_bundle_threshold", n.bundle_threshold)}
          </label>
        ` : nothing}
        <label class="setting-row">
          <span class="setting-label">${t("settings_reminder_leads", L)}</span>
          <input type="text" placeholder="14, 3, 0"
            .value=${(n.reminder_lead_days || []).join(", ")}
            @change=${(e: Event) => {
              const leads = (e.target as HTMLInputElement).value
                .split(",")
                .map((s) => parseInt(s.trim(), 10))
                .filter((v) => Number.isInteger(v) && v >= 0 && v <= 365);
              this._updateSetting("reminder_lead_days", [...new Set(leads)]);
            }} />
        </label>
        <div class="setting-hint">${t("settings_reminder_leads_hint", L)}</div>
        <label class="setting-row">
          <span class="setting-label">${t("settings_notify_scope", L)}</span>
          ${selectField({ value: n.scope_view_id || "", live: true, onChange: (e: Event) => this._updateSetting("notify_scope_view_id", (e.target as HTMLSelectElement).value) }, html`
            <option value="" ?selected=${!n.scope_view_id}>${t("settings_notify_scope_all", L)}</option>
            ${this._savedViews.map(
              (v) => html`<option value=${v.id} ?selected=${n.scope_view_id === v.id}>${v.name}</option>`
            )}
          `)}
        </label>
        <div class="setting-hint">${t("settings_notify_scope_hint", L)}</div>
        <label class="setting-row">
          <span class="setting-label">${t("settings_notify_completed", L)}</span>
          ${selectField({ cls: "notify-completed", value: n.completed || "off", live: true, onChange: (e: Event) => this._updateSetting("notify_completed", (e.target as HTMLSelectElement).value) }, html`
            <option value="off">${t("notify_completed_off", L)}</option>
            <option value="automatic">${t("notify_completed_automatic", L)}</option>
            <option value="all">${t("notify_completed_all", L)}</option>
          `)}
        </label>
        <div class="setting-hint">${t("settings_notify_completed_hint", L)}</div>
        <label class="setting-row">
          <span class="setting-label">${t("settings_title_style", L)}</span>
          ${selectField({ cls: "notify-title-style", value: n.title_style || "default", live: true, onChange: (e: Event) => this._updateSetting("notification_title_style", (e.target as HTMLSelectElement).value) }, html`
            <option value="default">${t("title_style_default", L)}</option>
            <option value="object_name">${t("title_style_object_name", L)}</option>
            <option value="task_name">${t("title_style_task_name", L)}</option>
          `)}
        </label>
        <div class="setting-hint">${t("settings_title_style_hint", L)}</div>
        <label class="setting-row">
          <span class="setting-label">${t("settings_title_prefix", L)}</span>
          <!-- D#248: the home's name (Settings → System → General) as a suggestion. -->
          <input class="notify-title-prefix" type="text" list="ms-title-prefix" maxlength="40" .value=${n.title_prefix ?? ""}
            @change=${(e: Event) => this._updateSetting("notification_title_prefix", (e.target as HTMLInputElement).value.trim())} />
          <datalist id="ms-title-prefix">
            ${this.hass?.config?.location_name ? html`<option value=${this.hass.config.location_name}></option>` : nothing}
          </datalist>
        </label>
        <div class="setting-hint">${t("settings_title_prefix_hint", L)}</div>
        <label class="setting-row">
          <span class="setting-label">${t("settings_notification_language", L)}</span>
          ${selectField({ cls: "notify-language", value: n.language || NOTIFICATION_LANGUAGE_AUTO, live: true, onChange: (e: Event) => this._updateSetting("notification_language", (e.target as HTMLSelectElement).value) }, html`
            <option value=${NOTIFICATION_LANGUAGE_AUTO}>${t("notification_language_auto", L).replace("{language}", notificationLanguageName(normLang(this.hass?.config?.language ?? undefined)))}</option>
            ${NOTIFICATION_LANGUAGES.map(([code, name]) => html`<option value=${code}>${name}</option>`)}
          `)}
        </label>
        <div class="setting-hint">${t("settings_notification_language_hint", L)}</div>

        <div class="notify-rule">
        <h4 style="margin: 16px 0 8px; font-size: 14px;">${t("settings_notify_rule", L)}</h4>
        <div class="setting-hint">${t("settings_notify_rule_hint", L)}</div>
        ${checkField({ cls: "setting-row", checked: !!n.event_only, onChange: (e: Event) => this._updateSetting("notify_event_only", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_notify_event_only", L)}</span>`)}
        <div class="setting-hint">${t("settings_notify_event_only_hint", L)}</div>
        <label class="setting-row setting-row-block">
          <span class="setting-label">${t("settings_notify_extra_data", L)}</span>
          <!-- No live(): the view re-renders on every hass update and live()
               would snap the DOM back to the stored value mid-typing (#176). -->
          <textarea class="import-area notify-extra" .value=${n.extra_data || ""} maxlength="2000" spellcheck="false"
            placeholder=${'{"category": "maintenance", "critical": {{ priority == "high" }}, "navigate_to": "{{ url }}"}'}
            @change=${(e: Event) => this._updateSetting("notify_extra_data", (e.target as HTMLTextAreaElement).value)}
          ></textarea>
        </label>
        <div class="setting-hint">${t("settings_notify_extra_data_hint", L)}</div>
        </div>

        <h4 style="margin: 16px 0 8px; font-size: 14px;">${t("settings_actions", L)}</h4>
        ${checkField({ cls: "setting-row", checked: a.complete_enabled, onChange: (e: Event) => this._updateSetting("action_complete_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_action_complete", L)}</span>`)}
        ${checkField({ cls: "setting-row", checked: a.skip_enabled, onChange: (e: Event) => this._updateSetting("action_skip_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_action_skip", L)}</span>`)}
        ${checkField({ cls: "setting-row", checked: a.snooze_enabled, onChange: (e: Event) => this._updateSetting("action_snooze_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_action_snooze", L)}</span>`)}
        ${checkField({ cls: "setting-row", checked: a.weekly_digest_enabled, onChange: (e: Event) => this._updateSetting("weekly_digest_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_weekly_digest", L)}</span>`)}
        <div class="setting-hint">${t("settings_weekly_digest_hint", L)}</div>
        ${checkField({ cls: "setting-row", checked: a.warranty_reminder_enabled, onChange: (e: Event) => this._updateSetting("warranty_reminder_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_warranty_reminder", L)}</span>`)}
        ${a.warranty_reminder_enabled ? html`
          <label class="setting-row sub-row">
            <span class="setting-desc">${t("settings_warranty_reminder_days", L)}</span>
            ${this._intSetting("warranty_reminder_days", a.warranty_reminder_days)}
          </label>
        ` : nothing}
        <div class="setting-hint">${t("settings_warranty_reminder_hint", L)}</div>
      </div>
    `;
  }

  // --- Section: Budget ---

  private _renderBudget(L: string) {
    const b = this._settings!.budget;
    return html`
      <div class="settings-section" data-section="budget">
        <h3>${t("settings_budget", L)}</h3>
        <label class="setting-row">
          <span class="setting-label">${t("settings_budget_monthly", L)}</span>
          <input type="number" min="0" step="0.01" .value=${typed(String(b.monthly))}
            @change=${(e: Event) => this._updateSetting("budget_monthly", parseFloat((e.target as HTMLInputElement).value) || 0)} />
        </label>
        <label class="setting-row">
          <span class="setting-label">${t("settings_budget_yearly", L)}</span>
          <input type="number" min="0" step="0.01" .value=${typed(String(b.yearly))}
            @change=${(e: Event) => this._updateSetting("budget_yearly", parseFloat((e.target as HTMLInputElement).value) || 0)} />
        </label>
        ${checkField({ cls: "setting-row", checked: b.alerts_enabled, onChange: (e: Event) => this._updateSetting("budget_alerts_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_budget_alerts", L)}</span>`)}
        ${b.alerts_enabled ? html`
          <label class="setting-row sub-row">
            <span class="setting-desc">${t("settings_budget_threshold", L)}</span>
            ${this._intSetting("budget_alert_threshold", b.alert_threshold_pct)}
          </label>
        ` : nothing}
      </div>
    `;
  }

  // --- Section: Archive & retention (v2.10.0) ---

  private _renderArchive(L: string) {
    const a = this._settings!.archive ?? { oneoff_days: 14, delete_archived_oneoff_days: 0 };
    return html`
      <div class="settings-section" data-section="archive">
        <h3>${t("settings_archive", L)}</h3>
        <p class="section-desc">${t("settings_archive_desc", L)}</p>
        <label class="setting-row">
          <span class="setting-label">${t("settings_archive_oneoff_days", L)}</span>
          ${this._intSetting("archive_oneoff_days", a.oneoff_days)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${t("settings_delete_archived_oneoff_days", L)}</span>
          ${this._intSetting("delete_archived_oneoff_days", a.delete_archived_oneoff_days)}
        </label>
      </div>
    `;
  }

  // --- Section: Import/Export ---

  // --- Section: Vacation mode (v1.2.0) ---

  private _renderVacation(L: string) {
    // The vacation card's rule, by Home Assistant's day (helpers/vacation-phase).
    const isStale = vacationPhase({ enabled: this._vacEnabled, is_active: this._vacIsActive, window_end: this._vacWindowEnd }) === "ended";
    const exemptCount = this._vacExempt.size;
    return html`
      <div class="settings-section vacation-section" data-section="vacation">
        <h3>
          ${t("vacation_title", L)}
          ${this._vacIsActive
            ? html`<span class="vac-badge active">${t("vacation_active", L)}</span>`
            : nothing}
          ${isStale
            ? html`<span class="vac-badge stale">${t("vacation_ended", L)}</span>`
            : nothing}
        </h3>
        <p class="section-desc">${t("vacation_desc", L)}</p>

        ${checkField({ cls: "vac-toggle", checked: this._vacEnabled, onChange: (e: Event) => this._toggleVacationEnabled((e.target as HTMLInputElement).checked) }, html`${t("vacation_enable", L)}`)}

        <div class="vac-grid">
          <div class="vac-field">
            <span class="filter-label">${t("vacation_start", L)}</span>
            <ms-date-field
              kind="date"
              clearable
              .hass=${this.hass}
              .lang=${L}
              .value=${this._vacStart}
              @value-changed=${(e: CustomEvent) => this._setVacationDate("start", e.detail.value as string)}
            ></ms-date-field>
          </div>
          <div class="vac-field">
            <span class="filter-label">${t("vacation_end", L)}</span>
            <ms-date-field
              kind="date"
              clearable
              .hass=${this.hass}
              .lang=${L}
              .value=${this._vacEnd}
              @value-changed=${(e: CustomEvent) => this._setVacationDate("end", e.detail.value as string)}
            ></ms-date-field>
          </div>
          <label class="vac-field">
            <span class="filter-label">${t("vacation_buffer", L)}</span>
            <input type="number" min=${VACATION_BUFFER_DAYS_RANGE[0]} max=${VACATION_BUFFER_DAYS_RANGE[1]} .value=${typed(String(this._vacBuffer))}
              @change=${(e: Event) => this._setVacationBuffer(e)} />
          </label>
        </div>

        ${collapsible({ cls: "vac-exempt-panel", header: html`
            ${t("vacation_exempt_title", L)}
            ${exemptCount > 0 ? html`<span class="section-badge">${exemptCount}</span>` : nothing}
          ` }, html`
          <p class="section-desc">${t("vacation_exempt_desc", L)}</p>
          ${this._vacAllTasks.length === 0
            ? html`<button @click=${this._loadAllTasksForVacation}>${t("vacation_load_tasks", L)}</button>`
            : html`
              <div class="vac-task-list">
                ${this._renderVacationTaskList(L)}
              </div>
            `}
        `)}

        ${this._vacStart && this._vacEnd ? html`
          <div class="vac-preview-toolbar">
            <button @click=${this._loadVacationPreview} ?disabled=${this._vacPreviewLoading}>
              ${this._vacPreviewLoading ? "…" : t("vacation_preview_btn", L)}
            </button>
            ${this._vacPreview.length > 0
              ? html`<span class="vac-preview-count">${this._vacPreview.length} ${t("vacation_preview_affected", L)}</span>`
              : nothing}
          </div>
          ${this._vacPreview.length > 0 ? this._renderVacationPreview(L) : nothing}
        ` : nothing}

        ${this._vacIsActive || isStale
          ? html`<button class="vac-end-now" @click=${this._endVacationNow}>
              ${t("vacation_end_now", L)}
            </button>`
          : nothing}
      </div>
    `;
  }

  private _renderVacationTaskList(L: string) {
    // Group by object_name; within each object sort by task_name (alphabetical, #40-style)
    const byObj = new Map<string, typeof this._vacAllTasks>();
    for (const t of this._vacAllTasks) {
      const arr = byObj.get(t.object_name) || [];
      arr.push(t);
      byObj.set(t.object_name, arr);
    }
    const sortedObjs = [...byObj.entries()]
      .sort(([a], [b]) => a.localeCompare(b));

    return sortedObjs.map(([objName, tasks]) => html`
      <div class="vac-task-group">
        <div class="vac-task-group-name">${objName || t("no_objects", L)}</div>
        ${tasks
          .sort((a, b) => a.task_name.localeCompare(b.task_name))
          .map((task) => html`
            ${checkField({ cls: "vac-task-row", checked: this._vacExempt.has(task.task_id), onChange: (e: Event) => this._toggleVacationExempt(task.task_id, (e.target as HTMLInputElement).checked) }, html`<span>${task.task_name}</span>`)}
          `)}
      </div>
    `);
  }

  /** What falls due before the departure is a group of its own, first: it
   *  is to be done before leaving. Without such a task the list stands
   *  alone, as it always did. */
  private _renderVacationPreview(L: string) {
    const before = this._vacPreview.filter((row) => row.before_departure === true);
    if (!before.length) return this._renderVacationPreviewRows(this._vacPreview, L);
    const during = this._vacPreview.filter((row) => row.before_departure !== true);
    return html`
      <div class="vac-preview-group" data-group="before">${t("vacation_preview_before", L)}</div>
      ${this._renderVacationPreviewRows(before, L)}
      ${during.length
        ? html`
            <div class="vac-preview-group" data-group="during">${t("vacation_preview_during", L)}</div>
            ${this._renderVacationPreviewRows(during, L)}
          `
        : nothing}
    `;
  }

  private _renderVacationPreviewRows(rows: VacationPreviewRow[], L: string) {
    return html`
      <div class="vac-preview-list">
        ${rows.map((row) => {
          const eventLabel = row.events.map((e) => {
            const statusKey = `vacation_event_${e.status}`;
            return `${e.date} (${t(statusKey, L)})`;
          }).join(" · ");
          const isExempt = !row.will_suppress;
          return html`
            <div class="vac-preview-row ${isExempt ? "exempt" : ""}">
              <div class="vac-preview-info">
                <div class="vac-preview-name">
                  <strong>${row.object_name}</strong> · ${row.task_name}
                  ${row.kind === "sensor_based"
                    ? html`<span class="vac-preview-kind">${t("vacation_sensor_based", L)}</span>`
                    : nothing}
                </div>
                <div class="vac-preview-events">${eventLabel}</div>
              </div>
              <div class="vac-preview-actions">
                <button .disabled=${this._previewBusy} @click=${() => this._previewActionComplete(row)}>${t("qr_action_complete", L)}</button>
                ${row.kind === "time_based" && row.allow_skip !== false
                  ? html`<button .disabled=${this._previewBusy} @click=${() => this._previewActionSkip(row)}>${t("qr_action_skip", L)}</button>`
                  : nothing}
                <button class=${isExempt ? "vac-notify-on" : ""}
                  @click=${() => this._toggleVacationExempt(row.task_id, !isExempt)}>
                  ${isExempt ? t("vacation_action_unsilence", L) : t("vacation_action_notify", L)}
                </button>
              </div>
            </div>
          `;
        })}
      </div>
    `;
  }

  // --- Vacation actions ---

  private async _loadAllTasksForVacation(): Promise<void> {
    const result = await this._ws<{ objects: Array<{
      entry_id: string;
      object: { name: string };
      tasks: Array<{ id: string; name: string }>;
    }> }>({ type: "maintenance_supporter/objects" });
    if (!result) return;
    const flat: typeof this._vacAllTasks = [];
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

  private _toggleVacationEnabled(on: boolean): void {
    this._vacEnabled = on;
    this._saveVacation({ enabled: on });
  }

  private _setVacationDate(which: "start" | "end", value: string): void {
    // Kept at once, like the switch: the field has written the date into
    // itself, and a refused one (an end before the start) goes back to the
    // stored date only when the state changes back from it. Unchanged, the
    // field went on showing the refused date (review 2026-12-06, M24).
    if (which === "start") this._vacStart = value;
    else this._vacEnd = value;
    const patch: Record<string, unknown> = {};
    patch[which] = value || null;
    this._saveVacation(patch);
  }

  /** Out of range used to be dropped SILENTLY here while the Lovelace
   *  vacation card sent it and showed the server's error — now both reject
   *  it up front with the same message (DRY audit 2026-09-26). */
  private _setVacationBuffer(e: Event): void {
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

  private _toggleVacationExempt(taskId: string, on: boolean): void {
    const next = new Set(this._vacExempt);
    if (on) next.add(taskId); else next.delete(taskId);
    // Kept at once: a second tick before the first save answered built on
    // the old list and undid the first (P7).
    this._vacExempt = next;
    this._saveVacation({ exempt_task_ids: [...next] });
  }

  private async _loadVacationPreview(): Promise<void> {
    const result = await this._ws<{ rows: VacationPreviewRow[] }>(
      { type: "maintenance_supporter/vacation/preview" },
      undefined,
      (busy) => { this._vacPreviewLoading = busy; },
    );
    if (result) this._vacPreview = result.rows || [];
  }

  private async _previewActionComplete(row: VacationPreviewRow): Promise<void> {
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

  private async _previewActionSkip(row: VacationPreviewRow): Promise<void> {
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

  private async _endVacationNow(): Promise<void> {
    const result = await this._ws<SettingsResponse["vacation"]>({ type: "maintenance_supporter/vacation/end_now" });
    if (!result) return;
    this._vacEnabled = result.enabled;
    this._vacEnd = result.end || "";
    this._vacIsActive = result.is_active;
    this._vacWindowEnd = result.window_end;
    this.dispatchEvent(new CustomEvent("settings-changed"));
    this._showToast(t("vacation_ended", this._lang));
  }

  // --- Section: Print QR codes (v1.1.0) ---

  /** The objects the batch prints for: the ticked ones, or all when none is. */
  private _qrSelectedRows(): Array<{ entry_id: string; task_count: number; quick_count: number }> {
    return this._qrSelectedEntries.size === 0 ? this._qrObjects : this._qrObjects.filter((o) => this._qrSelectedEntries.has(o.entry_id));
  }

  private _renderPrintQr(L: string) {
    const rows = this._qrSelectedRows();
    const taskCount = rows.reduce((n, o) => n + o.task_count, 0);
    // #192: the quick-complete code only exists for tasks with defaults —
    // offered when the chosen objects have any (not tied to the completion-
    // actions switch: defaults set before it was turned off still work).
    const quickCount = rows.reduce((n, o) => n + o.quick_count, 0);
    // One code per TASK and action (the estimate multiplied OBJECTS, so the
    // 200 warning came too late and the server refused the batch).
    const estimatedQrs = [...this._qrActions].reduce((n, a) => n + (a === "quick_complete" ? quickCount : taskCount), 0);
    const actionCount = this._qrActions.size;
    const overLimit = estimatedQrs > 200;

    return html`
      <div class="settings-section qr-print-section">
        <h3>${t("qr_print_title", L)}</h3>
        <p class="section-desc">${t("qr_print_desc", L)}</p>

        ${!this._qrObjectsLoaded
          ? html`<button @click=${this._loadQrObjects}>${t("qr_print_load", L)}</button>`
          : html`
            ${collapsible({ cls: "qr-filter-panel", open: true, header: t("qr_print_filter", L) }, html`

              <div class="qr-filter-group">
                <div class="qr-filter-label">${t("qr_print_objects", L)}</div>
                <div class="qr-object-list">
                  ${this._qrObjects.length === 0
                    ? html`<div class="hint">${t("no_objects", L)}</div>`
                    : this._qrObjects.map((obj) => html`
                      ${checkField({ cls: "qr-object-row", checked: this._qrSelectedEntries.size === 0 || this._qrSelectedEntries.has(obj.entry_id), onChange: (e: Event) => this._toggleQrObject(obj.entry_id, (e.target as HTMLInputElement).checked) }, html`<span>${obj.name}</span>
                        <span class="qr-task-count">${obj.task_count}</span>`)}
                    `)}
                </div>
              </div>

              <div class="qr-filter-group">
                <div class="qr-filter-label">${t("qr_print_actions", L)}</div>
                <div class="qr-action-chips">
                  ${["view", "complete", "skip", "quick_complete"].map((a) => {
                    const quickNone = a === "quick_complete" && quickCount === 0;
                    return html`
                    <label class="qr-action-chip ${this._qrActions.has(a) && !quickNone ? "active" : ""} ${quickNone ? "disabled" : ""}"
                      title=${quickNone ? t("qr_print_quick_off", L) : nothing}>
                      <input type="checkbox"
                        .checked=${this._qrActions.has(a) && !quickNone}
                        .disabled=${quickNone}
                        @change=${(e: Event) => this._toggleQrAction(a, (e.target as HTMLInputElement).checked)} />
                      ${t("qr_action_" + a, L)}${a === "quick_complete" && quickCount > 0 ? ` (${quickCount})` : ""}
                    </label>
                  `;
                  })}
                </div>
                ${quickCount === 0 ? html`<div class="hint qr-quick-hint">${t("qr_print_quick_off", L)}</div>` : nothing}
              </div>

              <div class="qr-filter-group">
                <div class="qr-filter-label">${t("qr_print_url_mode", L)}</div>
                ${selectField({ value: this._qrUrlMode, onChange: (e: Event) => { this._qrUrlMode = (e.target as HTMLSelectElement).value as typeof this._qrUrlMode; } }, html`
                  <option value="companion">${t("qr_mode_companion", L)}</option>
                  <option value="local">${t("qr_mode_local", L)}</option>
                  <option value="server">${t("qr_mode_server", L)}</option>
                `)}
              </div>

              <div class="qr-filter-group qr-filter-actions">
                <div class="qr-estimate ${overLimit ? "error" : ""}">
                  ${t("qr_print_estimate", L)}: <strong>${estimatedQrs}</strong>
                  ${overLimit ? html` — ${t("qr_print_over_limit", L)}` : nothing}
                </div>
                <button
                  ?disabled=${this._qrBatchLoading || overLimit || actionCount === 0 || estimatedQrs === 0}
                  @click=${this._generateBatch}>
                  ${this._qrBatchLoading ? t("qr_print_generating", L) : t("qr_print_generate", L)}
                </button>
              </div>
            `)}

            ${this._qrBatchResults.length > 0
              ? html`
                <div class="qr-results-toolbar">
                  <span>${this._qrBatchResults.length} ${t("qr_print_ready", L)}</span>
                  <button @click=${this._printQrs}>${t("qr_print_print_button", L)}</button>
                </div>
                <div class="qr-print-grid">
                  ${this._qrBatchResults.map((q) => html`
                    <div class="qr-print-cell">
                      <div class="qr-svg">${unsafeHTML(q.svg)}</div>
                      <div class="qr-label">
                        <div class="qr-label-obj">${q.object_name}</div>
                        <div class="qr-label-task">${q.task_name}</div>
                        <div class="qr-label-action">${t("qr_action_" + q.action, L)}</div>
                      </div>
                    </div>
                  `)}
                </div>
              `
              : nothing}
          `}
      </div>
    `;
  }

  private async _loadQrObjects(): Promise<void> {
    const rows = await this._loadObjectRows();
    if (!rows) return;
    this._qrObjects = rows;
    this._qrObjectsLoaded = true;
  }

  /** {entry_id, name, task_count, quick_count} of every object, name-sorted —
   *  the QR batch and the export section both pick objects from this list.
   *  ``quick_count``: tasks with quick-complete defaults (#192), the only
   *  ones a quick-complete code is printed for. */
  private async _loadObjectRows(): Promise<Array<{ entry_id: string; name: string; task_count: number; quick_count: number }> | undefined> {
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

  private _toggleQrObject(entryId: string, on: boolean): void {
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

  private _toggleQrAction(action: string, on: boolean): void {
    const next = new Set(this._qrActions);
    if (on) next.add(action); else next.delete(action);
    this._qrActions = next;
  }

  private async _generateBatch(): Promise<void> {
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
      const result = await this._ws<{
        qrs: Array<{
          entry_id: string; task_id: string;
          object_name: string; task_name: string;
          action: string; svg: string;
        }>;
      }>(msg);
      if (!result) return;
      this._qrBatchResults = result.qrs || [];
      if (this._qrBatchResults.length === 0) {
        this._showToast(t("qr_print_empty", this._lang));
      }
    } finally {
      this._qrBatchLoading = false;
    }
  }

  private _printQrs(): void {
    // Open a clean popup window with only the QR grid + print stylesheet.
    // The earlier `window.print()` approach inherited the full HA shell
    // (sidebar, top bar, menu) because @media print rules in this Lit
    // component's shadow DOM don't reach those outer elements.
    if (this._qrBatchResults.length === 0) return;
    const L = this._lang;
    const cells = this._qrBatchResults.map((q) => {
      const actionLabel = t("qr_action_" + q.action, L);
      // Each cell: SVG + 3 label lines (object / task / action). The SVG
      // string already comes from the backend; embed verbatim.
      return `
        <div class="cell">
          <div class="qr">${q.svg}</div>
          <div class="label">
            <div class="obj">${escapeHtml(q.object_name)}</div>
            <div class="task">${escapeHtml(q.task_name)}</div>
            <div class="action">${escapeHtml(actionLabel)}</div>
          </div>
        </div>`;
    }).join("");

    const title = t("qr_print_title", L);
    const html = `<!DOCTYPE html>
<html lang="${escapeHtml(L)}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; color: #000; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { padding: 8mm; }
    .toolbar { padding-bottom: 6mm; display: flex; justify-content: space-between; align-items: center; }
    .toolbar h1 { font-size: 14pt; margin: 0; font-weight: 600; }
    .toolbar button { font: inherit; padding: 6px 14px; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
    .cell { border: 1px solid #ddd; border-radius: 4px; padding: 4mm; display: flex; flex-direction: column; align-items: center; gap: 3mm; page-break-inside: avoid; break-inside: avoid; }
    .cell .qr { width: 100%; max-width: 50mm; }
    .cell .qr svg { width: 100%; height: auto; display: block; }
    .label { text-align: center; width: 100%; font-size: 9pt; line-height: 1.25; word-break: break-word; }
    .label .obj { font-weight: 600; }
    .label .task { color: #444; }
    .label .action { color: #777; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.04em; margin-top: 2mm; }
    @media print {
      .toolbar { display: none; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>${escapeHtml(title)} — ${this._qrBatchResults.length}</h1>
    <button onclick="window.print()">${escapeHtml(t("qr_print_print_button", L))}</button>
  </div>
  <div class="grid">${cells}</div>
  <script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 250); });</script>
</body>
</html>`;

    const win = window.open("", "_blank", "width=900,height=1100");
    if (!win) {
      // Popup blocker — fall back to the legacy in-place print so the user
      // still gets *something* (with the HA shell drawback they reported).
      window.print();
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  private _renderImportExport(L: string) {
    return html`
      <div class="settings-section">
        <h3>${t("settings_import_export", L)}</h3>
        <div class="settings-actions">
          ${checkField({ cls: "export-history-toggle", checked: this._includeHistory, onChange: (e: Event) => { this._includeHistory = (e.target as HTMLInputElement).checked; } }, html`${t("settings_include_history", L)}`)}
        </div>
        <div class="settings-actions">
          ${!this._exportObjectsLoaded
            ? html`<button @click=${this._loadExportObjects}>${t("settings_export_selection", L)}</button>`
            : html`
              ${collapsible({ cls: "qr-filter-panel", header: t("settings_export_selection", L) }, html`
                <div class="qr-object-list">
                  ${this._exportObjects.length === 0
                    ? html`<div class="hint">${t("no_objects", L)}</div>`
                    : this._exportObjects.map((obj) => html`
                      ${checkField({ cls: "qr-object-row", checked: this._exportSelectedEntries.size === 0 || this._exportSelectedEntries.has(obj.entry_id), onChange: (e: Event) => this._toggleExportObject(obj.entry_id, (e.target as HTMLInputElement).checked) }, html`<span>${obj.name}</span>
                        <span class="qr-task-count">${obj.task_count}</span>`)}
                    `)}
                </div>
              `)}
            `}
        </div>
        <div class="settings-actions">
          <button @click=${this._exportJson}>${t("settings_export_json", L)}</button>
          <button @click=${this._exportYaml}>${t("settings_export_yaml", L)}</button>
          <button @click=${this._exportCsv}>${t("settings_export_csv", L)}</button>
          <button @click=${this._exportSettings}>${t("settings_export_settings", L)}</button>
        </div>
        <div class="settings-actions history-csv-block">
          <ms-date-field class="history-csv-date history-csv-from" kind="date" clearable .hass=${this.hass} .lang=${L}
            .label=${t("settings_export_history_from", L)} .value=${this._historyCsvFrom}
            @value-changed=${(e: CustomEvent) => { this._historyCsvFrom = (e.detail.value as string) || ""; }}></ms-date-field>
          <ms-date-field class="history-csv-date history-csv-to" kind="date" clearable .hass=${this.hass} .lang=${L}
            .label=${t("settings_export_history_to", L)} .value=${this._historyCsvTo}
            @value-changed=${(e: CustomEvent) => { this._historyCsvTo = (e.detail.value as string) || ""; }}></ms-date-field>
          <button class="history-csv-btn" @click=${this._exportHistoryCsv}>${t("settings_export_history_csv", L)}</button>
        </div>
        <div class="settings-actions docs-archive-block">
          <h4>${t("settings_docs_archive", L)}</h4>
          <p class="section-desc">${t("settings_docs_archive_hint", L)}</p>
          <div class="settings-actions">
            <button ?disabled=${this._docArchiveLoading} @click=${this._exportDocsArchive}>
              ${t("settings_docs_export_btn", L)}
            </button>
            <button ?disabled=${this._docArchiveLoading} @click=${this._triggerDocsArchiveImport}>
              ${this._docArchiveLoading ? "…" : t("settings_docs_import_btn", L)}
            </button>
            <input class="docs-archive-file" type="file" accept=".zip" hidden
              @change=${this._importDocsArchive} />
          </div>
        </div>
        <div class="import-section">
          <textarea class="import-area" .value=${this._importCsv}
            placeholder=${t("settings_import_placeholder", L)}
            @input=${(e: Event) => { this._importCsv = (e.target as HTMLTextAreaElement).value; }}
          ></textarea>
          <div class="settings-actions">
            <button ?disabled=${!this._importCsv.trim() || this._importLoading}
              @click=${this._importCsvAction}>
              ${this._importLoading ? "…" : t("settings_import_btn", L)}
            </button>
          </div>
          ${this._importSkipped.map((group) => html`
            <div class="import-notice import-skipped" data-kind=${group.kind}>
              ${t(IMPORT_SKIPPED_TEXT[group.kind], L).replace(
                "{names}",
                group.names.join(", ") + (group.more ? `, … (+${group.more})` : ""),
              )}
            </div>`)}
          ${this._importWarnings.length
            ? html`<div class="import-notice import-warnings">
                ${t("settings_import_warnings", L)}
                <ul>
                  ${this._importWarnings.slice(0, IMPORT_WARNINGS_SHOWN).map((group) => group.warnings.map((warning) => html`
                    <li><strong>${group.name}</strong>: ${warning}</li>`))}
                  ${this._importWarnings.length > IMPORT_WARNINGS_SHOWN
                    ? html`<li>… (+${this._importWarnings.length - IMPORT_WARNINGS_SHOWN})</li>`
                    : nothing}
                </ul>
              </div>`
            : nothing}
          ${this._importUnmatched.length
            ? html`<div class="import-notice import-unmatched">
                ${t("settings_import_unmatched_users", L).replace("{names}", this._importUnmatched.join(", "))}
              </div>`
            : nothing}
        </div>
      </div>
    `;
  }

  // --- Export / Import actions ---

  private get _selectedEntryIds(): string[] | undefined {
    return this._exportSelectedEntries.size ? [...this._exportSelectedEntries] : undefined;
  }

  private async _loadExportObjects(): Promise<void> {
    const rows = await this._loadObjectRows();
    if (!rows) return;
    this._exportObjects = rows;
    this._exportObjectsLoaded = true;
  }

  private _toggleExportObject(entryId: string, on: boolean): void {
    const next = new Set(this._exportSelectedEntries);
    if (next.size === 0) {
      for (const o of this._exportObjects) next.add(o.entry_id);
    }
    if (on) next.add(entryId); else next.delete(entryId);
    if (next.size === this._exportObjects.length) next.clear();
    this._exportSelectedEntries = next;
  }

  private async _exportJson(): Promise<void> {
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
  private async _exportSettings(): Promise<void> {
    const result = await this._ws<{ data: string }>({ type: "maintenance_supporter/settings/export" });
    if (!result) return;
    const ts = haToday();
    this._downloadFile(result.data, `maintenance_settings_${ts}.json`, "application/json");
    this._showToast(t("settings_export_success", this._lang));
  }

  private async _exportYaml(): Promise<void> {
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

  private async _exportCsv(): Promise<void> {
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
  private async _exportHistoryCsv(): Promise<void> {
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

  private async _importCsvAction(): Promise<void> {
    const content = this._importCsv.trim();
    if (!content) return;
    // A CSV export has an "object_name" header cell; anything else (JSON
    // `{`/`[` or YAML `version:`) goes to the structured importer, which
    // parses JSON and YAML alike.
    const isCsv = isCsvExport(content);
    this._importUnmatched = [];
    this._importSkipped = [];
    this._importWarnings = [];
    const result = await this._ws<{ created: number; unmatched_users?: string[]; errors?: unknown; imported?: unknown; settings_applied?: unknown }>(
      isCsv
        ? { type: "maintenance_supporter/csv/import", csv_content: content }
        : { type: "maintenance_supporter/json/import", json_content: content },
      undefined,
      (busy) => { this._importLoading = busy; },
    );
    if (!result) return;
    const count = result.created ?? 0;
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

  private async _exportDocsArchive(): Promise<void> {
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

  private _triggerDocsArchiveImport(): void {
    const input = this.renderRoot.querySelector(".docs-archive-file") as HTMLInputElement | null;
    input?.click();
  }

  private async _importDocsArchive(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this._docArchiveLoading = true;
    try {
      const form = new FormData();
      form.append("file", file, file.name);
      const result = await postMultipart<{
        blobs_written: number; documents_created: number; files_missing?: number; objects_unmatched?: string[];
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

  static styles = [personStyles, weekdayChipStyles, css`
    .import-warnings ul {
      margin: 4px 0 0;
      padding-inline-start: 20px;
    }
    .import-notice {
      margin-top: 8px; padding: 8px 12px; border-radius: 8px;
      background: rgba(255, 152, 0, 0.1);
      border: 1px solid rgba(255, 152, 0, 0.35);
      font-size: 13.5px; line-height: 1.45;
      /* object names come from the file: a long one must not widen the page */
      overflow-wrap: anywhere;
    }
    .bn-note {
      display: flex; align-items: flex-start; gap: 10px;
      margin: 6px 0 10px; padding: 10px 12px; border-radius: 8px;
      background: rgba(3, 169, 244, 0.08);
      border: 1px solid rgba(3, 169, 244, 0.25);
      font-size: 13.5px; line-height: 1.45;
    }
    .bn-note ha-icon { --mdc-icon-size: 20px; flex: none; color: var(--primary-color); margin-top: 1px; }
    .bn-note.warn { background: rgba(255, 167, 38, 0.08); border-color: rgba(255, 167, 38, 0.35); }
    .bn-note.warn ha-icon { color: var(--warning-color, #ffa726); }
    .bn-link { color: var(--primary-color); text-decoration: none; }
    .bn-link:hover { text-decoration: underline; }
    .bn-more, .bn-sub { color: var(--secondary-text-color); }
    .bn-sub { display: block; font-size: 12.5px; margin-top: 2px; }

    :host { display: block; }

    .settings-loading {
      text-align: center;
      padding: 32px;
      color: var(--secondary-text-color);
    }
    /* The first read failed: the reason's line and the button to ask again. */
    .settings-load-failed { text-align: center; }
    .settings-load-error {
      margin: 0 0 12px;
      color: var(--error-color, #f44336);
    }

    .settings-section {
      margin-bottom: 24px;
      padding: 16px;
      background: var(--card-background-color, #fff);
      border-radius: 12px;
      border: 1px solid var(--divider-color, #e0e0e0);
    }
    .settings-section h3 {
      margin: 0 0 4px 0;
      font-size: 16px;
    }
    .home-climate-value { font-size: 14px; color: var(--secondary-text-color); text-align: right; }
    .home-traits { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .home-trait {
      font-size: 12px; padding: 3px 8px; border-radius: 12px;
      background: var(--secondary-background-color); color: var(--primary-text-color);
    }
    .section-desc {
      font-size: 13px;
      color: var(--secondary-text-color);
      margin: 0 0 16px 0;
    }

    .setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 0;
      border-bottom: 1px solid var(--divider-color, #e0e0e0);
      cursor: pointer;
      gap: 12px;
    }
    .notify-per-person {
      padding: 10px 0;
      border-bottom: 1px solid var(--divider-color, #e0e0e0);
    }
    .notify-person-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 6px 0 0;
      flex-wrap: wrap;
    }
    .notify-person-name {
      font-weight: 500;
      min-width: 120px;
    }
    .notify-person-target {
      flex: 1;
      min-width: 160px;
      font-size: 0.9em;
      word-break: break-word;
      color: var(--secondary-text-color, #727272);
    }
    .notify-person-target.muted {
      font-style: italic;
    }
    /* #169 follow-up: member avatar editor */
    .member-avatar-row { display: flex; align-items: center; gap: 10px; padding: 6px 0 0; flex-wrap: wrap; }
    .member-avatar-name { font-weight: 500; min-width: 120px; }
    .member-initials {
      width: 4.5em; padding: 4px 6px; text-align: center; text-transform: uppercase;
      border: 1px solid var(--divider-color, #e0e0e0); border-radius: var(--ms-radius-6, 6px);
      background: var(--card-background-color); color: var(--primary-text-color); font: inherit;
    }
    .member-palette { display: inline-flex; gap: 4px; flex-wrap: wrap; }
    .member-swatch {
      width: 20px; height: 20px; border-radius: 50%; border: 2px solid transparent; padding: 0;
      background: var(--person-color); cursor: pointer;
    }
    .member-swatch.selected { border-color: var(--primary-text-color); box-shadow: 0 0 0 2px var(--card-background-color) inset; }
    .member-reset { --ha-button-font-size: 12px; }
    /* v2.27: template gallery clustered by category */
    .tpl-group { margin-top: 14px; }
    .tpl-group-head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 0 6px;
      border-bottom: 2px solid var(--divider-color, #e0e0e0);
      cursor: pointer;
      font-weight: 600;
    }
    .tpl-group-head ha-icon { --mdc-icon-size: 18px; color: var(--primary-color); }
    .tpl-group-head .tpl-chevron { color: var(--secondary-text-color); }
    .tpl-group-head:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .tpl-group-name { flex: 1; }
    .tpl-group-count {
      font-size: 12px;
      color: var(--secondary-text-color);
      font-weight: 400;
    }
    .tpl-row { padding-left: 26px; }
    .setting-row:last-child { border-bottom: none; }
    .setting-row.sub-row {
      padding-left: 16px;
    }
    /* D#277: the weekend's quiet hours sit one step further in. */
    .setting-row.sub-row.quiet-weekend-row,
    .setting-hint.sub-hint { padding-left: 32px; }

    .setting-label { font-size: 14px; display: block; }
    .setting-desc { font-size: 12px; color: var(--secondary-text-color); display: block; }
    /* #216 consistency pass: used two dozen times and styled nowhere, so every hint
       read like the setting it explains (14 px, text colour). The help-text
       and field-label styles of the dialogs. */
    .setting-hint,
    .hint { font-size: 12px; line-height: 1.4; color: var(--secondary-text-color); margin: 4px 0 8px; }
    .filter-label { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }

    .setting-row input[type="checkbox"] {
      width: 18px; height: 18px; flex-shrink: 0;
    }
    .setting-row ms-date-field {
      flex: 0 0 auto;
      max-width: 60%;
    }
    .setting-row input[type="number"],
    .setting-row input[type="text"],
    .setting-row input[type="url"] {
      width: 120px;
      padding: 6px 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 14px;
      flex-shrink: 0;
    }
    .setting-row input[type="number"] {
      text-align: right;
    }
    /* A shop search template is a URL: room for it, not a number's 120 px. */
    .setting-row input.part-search-url {
      width: auto;
      flex: 1 1 200px;
      min-width: 0;
    }
    .setting-row select,
    .qr-filter-group select {
      padding: 6px 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 14px;
      /* May shrink: a select is as wide as its longest option, and German
         "Buttons (auf dem Handy nur Symbole)" pushed the row 75 px past a
         360 px screen (overflow sweep 2026-09-27). */
      flex: 0 1 auto;
      min-width: 0;
      max-width: 60%;
    }

    .settings-actions {
      display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px;
    }
    /* Heading, hint and buttons stacked — as a row the hint landed between
       the heading and the buttons, reading like a caption for neither. */
    .docs-archive-block {
      flex-direction: column;
      align-items: flex-start;
    }
    .history-csv-block {
      align-items: flex-end;
    }
    .history-csv-date {
      min-width: 160px;
    }
    .docs-archive-block h4, .docs-archive-block .section-desc { margin: 0; }
    /* The buttons outside an action row (and the .ha-button / .btn ones,
       a class nothing styled) showed the browser's grey default. */
    .settings-section button:not([class]),
    .settings-section button[class=""],
    .settings-section button.ha-button,
    .settings-section button.btn,
    .settings-section button.vac-end-now,
    .settings-section button.vac-notify-on,
    .settings-actions button {
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      cursor: pointer;
      font-size: 14px;
    }
    .settings-section button:not([class]):hover,
    .settings-section button[class=""]:hover,
    .settings-section button.ha-button:hover,
    .settings-section button.btn:hover,
    .settings-actions button:hover {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .settings-section button:not([class])[disabled],
    .settings-section button.btn[disabled],
    .settings-actions button[disabled] {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .export-history-toggle {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      cursor: pointer;
    }
    .export-history-toggle input { width: 16px; height: 16px; }

    .import-section { margin-top: 16px; }

    .setting-row-block { flex-direction: column; align-items: stretch; gap: 6px; }
    /* D#162 follow-up: battery lifetime table */
    .bl-title { margin: 16px 0 8px; font-size: 14px; }
    .bl-table { display: flex; flex-direction: column; gap: 4px; margin: 8px 0 12px; }
    .bl-row { display: grid; grid-template-columns: minmax(0, 1fr) 72px max-content minmax(0, 1.4fr) max-content; align-items: center; gap: 8px; padding: 4px 0; border-bottom: 1px solid var(--divider-color); }
    .bl-type { font-weight: 500; }
    .bl-fleet { font-size: 11px; color: var(--secondary-text-color); font-weight: 400; margin-left: 4px; }
    .bl-months { width: 72px; padding: 4px 6px; border: 1px solid var(--divider-color); border-radius: 4px; background: var(--card-background-color); color: var(--primary-text-color); font: inherit; }
    .bl-unit, .bl-source { font-size: 12px; color: var(--secondary-text-color); }
    .bl-override .bl-source { color: var(--primary-color); }
    .bl-learned { grid-column: 1 / -1; font-size: 12px; color: var(--secondary-text-color); }
    .bl-reset { background: none; border: 1px solid var(--divider-color); border-radius: 12px; padding: 2px 10px; font-size: 12px; color: var(--primary-text-color); cursor: pointer; }
    .bl-more > summary { cursor: pointer; font-size: 12px; color: var(--secondary-text-color); padding: 4px 0; }
    @media (max-width: 640px) {
      .bl-row { grid-template-columns: minmax(0, 1fr) 64px max-content; }
      .bl-source { grid-column: 1 / 3; }
      .bl-reset { grid-column: 3; justify-self: end; }
    }
    .notify-extra { min-height: 72px; font-family: var(--code-font-family, monospace); font-size: 12.5px; }
    .import-area {
      width: 100%;
      min-height: 120px;
      padding: 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 8px;
      font-family: monospace;
      font-size: 12px;
      resize: vertical;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      box-sizing: border-box;
    }

    .settings-toast {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      background: var(--primary-color, #03a9f4);
      color: #fff;
      padding: 10px 24px;
      border-radius: 8px;
      font-size: 14px;
      z-index: 1000;
      box-shadow: 0 2px 8px rgba(0,0,0,.3);
      animation: toast-in .3s ease;
    }
    @keyframes toast-in {
      from { opacity: 0; transform: translateX(-50%) translateY(16px); }
      to { opacity: 1; transform: translateX(-50%) translateY(0); }
    }

    /* ─── Vacation mode section (v1.2.0) ─── */

    .vacation-section h3 {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .vac-badge {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: var(--ms-radius-10, 10px);
    }
    .vac-badge.active {
      background: var(--success-color, #4caf50);
      color: #fff;
    }
    .vac-badge.stale {
      background: var(--warning-color, #ff9800);
      color: #fff;
    }
    .vac-toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      margin: 8px 0 12px;
    }
    .vac-grid {
      display: grid;
      /* The date fields carry a typing toggle and a clear button (2 × 36px)
         next to the picker — 160px left the date itself cut to "11/1". */
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 12px;
      margin-bottom: 12px;
    }
    .vac-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vac-field input {
      padding: 6px 8px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
    }
    .vac-exempt-panel {
      border: 1px solid var(--divider-color);
      border-radius: var(--ms-radius-6, 6px);
      padding: 10px;
      margin: 12px 0;
    }
    .vac-exempt-panel summary {
      cursor: pointer;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .section-badge {
      background: var(--primary-color, #03a9f4);
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      padding: 1px 8px;
      border-radius: var(--ms-radius-10, 10px);
    }
    .vac-task-list {
      max-height: 280px;
      overflow-y: auto;
      margin-top: 8px;
    }
    .vac-task-group {
      margin: 8px 0;
    }
    .vac-task-group-name {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--secondary-text-color);
      padding: 4px 0;
    }
    .vac-task-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 8px;
      cursor: pointer;
      border-radius: 4px;
    }
    .vac-task-row:hover { background: var(--secondary-background-color, rgba(127,127,127,0.1)); }
    .vac-preview-toolbar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 12px 0 8px;
    }
    .vac-preview-count {
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .vac-preview-group {
      font-size: 13px;
      font-weight: 500;
      color: var(--secondary-text-color);
      margin: 12px 0 6px;
    }
    .vac-preview-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vac-preview-row {
      display: flex;
      gap: 12px;
      padding: 10px 12px;
      background: var(--secondary-background-color, rgba(127,127,127,0.08));
      border-radius: var(--ms-radius-6, 6px);
      border-left: 3px solid var(--warning-color, #ff9800);
    }
    .vac-preview-row.exempt {
      border-left-color: var(--success-color, #4caf50);
    }
    .vac-preview-info { flex: 1; }
    .vac-preview-name { font-size: 14px; }
    .vac-preview-kind {
      font-size: 11px;
      color: var(--secondary-text-color);
      margin-left: 6px;
    }
    .vac-preview-events {
      font-size: 12px;
      color: var(--secondary-text-color);
      margin-top: 2px;
    }
    .vac-preview-actions {
      display: flex;
      gap: 6px;
      align-items: center;
      flex-wrap: wrap;
    }
    .vac-preview-actions button {
      font-size: 12px;
      padding: 4px 10px;
    }
    /* On a phone the buttons took the row's width and left the name a
       column of a few letters: the name gets its own line. */
    @media (max-width: 640px) {
      .vac-preview-row {
        flex-direction: column;
        gap: 8px;
      }
    }
    .vac-notify-on { background: var(--success-color, #4caf50) !important; color: #fff; }
    .vac-end-now {
      margin-top: 12px;
      background: var(--error-color, #f44336);
      color: #fff;
    }

    /* ─── Print QR codes section (v1.1.0) ─── */

    .qr-filter-panel {
      border: 1px solid var(--divider-color);
      border-radius: var(--ms-radius-6, 6px);
      padding: 12px;
      margin-top: 8px;
    }
    .qr-filter-panel > summary {
      cursor: pointer;
      font-weight: 500;
    }
    .qr-filter-group {
      margin-top: 12px;
    }
    .qr-filter-label {
      font-size: 11px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--secondary-text-color);
      margin-bottom: 4px;
    }
    .qr-object-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 4px 12px;
      max-height: 240px;
      overflow-y: auto;
    }
    .qr-object-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      cursor: pointer;
      border-radius: 4px;
    }
    .qr-object-row:hover { background: var(--secondary-background-color, rgba(127,127,127,0.1)); }
    .qr-object-row > span:nth-of-type(1) { flex: 1; }
    .qr-task-count {
      color: var(--secondary-text-color);
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }

    .qr-action-chips {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .qr-action-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 10px;
      border-radius: 14px;
      border: 1px solid var(--divider-color);
      cursor: pointer;
      user-select: none;
    }
    .qr-action-chip.disabled {
      opacity: 0.5;
      cursor: default;
    }
    .qr-action-chip.active {
      background: var(--primary-color, #03a9f4);
      color: #fff;
      border-color: transparent;
    }
    .qr-action-chip input { accent-color: currentColor; }

    .qr-filter-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .qr-estimate { font-size: 13px; }
    .qr-estimate.error { color: var(--error-color, #f44336); }

    .qr-results-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 16px;
      padding: 8px 12px;
      background: var(--secondary-background-color, rgba(127,127,127,0.1));
      border-radius: var(--ms-radius-6, 6px);
    }

    .qr-print-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 16px;
      margin-top: 16px;
    }
    .qr-print-cell {
      border: 1px solid var(--divider-color);
      border-radius: var(--ms-radius-6, 6px);
      padding: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      background: #fff;
      color: #000;
    }
    .qr-print-cell .qr-svg {
      width: 100%;
      max-width: 160px;
    }
    .qr-print-cell .qr-svg svg { width: 100%; height: auto; display: block; }
    .qr-label {
      margin-top: 6px;
      font-size: 11px;
      line-height: 1.3;
    }
    .qr-label-obj { font-weight: 600; }
    .qr-label-task { color: #444; }
    .qr-label-action {
      margin-top: 2px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      font-size: 10px;
      color: #777;
    }

    /* ─── Print stylesheet ─── */
    @media print {
      /* Strip everything except the QR grid itself */
      :host { color: #000; background: #fff; }
      .qr-print-section h3,
      .qr-print-section .section-desc,
      .qr-filter-panel,
      .qr-results-toolbar,
      .settings-section:not(.qr-print-section),
      .settings-toast {
        display: none !important;
      }
      .qr-print-section { padding: 0; margin: 0; }
      .qr-print-grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 12mm 8mm;
        margin: 0;
      }
      .qr-print-cell {
        border: none;
        padding: 0;
        page-break-inside: avoid;
      }
      .qr-print-cell .qr-svg { max-width: 48mm; }
      .qr-label { font-size: 9pt; }
    }
  `];
}

if (!customElements.get("maintenance-settings-view")) {
  customElements.define("maintenance-settings-view", MaintenanceSettingsView);
}
