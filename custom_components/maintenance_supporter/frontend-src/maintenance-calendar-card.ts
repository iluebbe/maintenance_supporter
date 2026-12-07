/** Maintenance Supporter — Calendar Card.
 *
 * Standalone Lovelace card extracted from the panel's Calendar tab (v1.5.0+).
 * All the visuals: 7/14/30/365 day window chips, per-event source icons
 * (clock vs trending-up), prediction-confidence pill, projected recurrences
 * at 55% opacity, today-pill highlight, empty-day collapsing in the year view.
 *
 * Click on an event opens the task quick-actions dialog (future events) or
 * the history-edit dialog (past events) DIRECTLY via the shared dialog-mount
 * — so clicks work on any dashboard, with or without the strategy bundle.
 * When the dialog helper cannot mount, an ``ll-custom`` event
 * (``{type: "maintenance-supporter:open-task", entry_id, task_id}``) is
 * dispatched as the fallback for the strategy bundle's document listener.
 *
 * Card config:
 *
 *   type: custom:maintenance-supporter-calendar-card
 *   title: My maintenance calendar  # optional
 *   window_days: 30                  # 7 | 14 | 30 | 365 — default 30
 *   show_window_chips: true          # default true; hide for embedded use
 *   show_user_filter: true           # default true
 *   user_filter: ""                  # "" | "current_user" | "<uuid>"
 *   show_object_filter: true         # default true; dropdown appears with 2+ objects
 *   object_filter: ""                # "" | "<entry_id>" | "<object name>" — or a LIST of
 *                                    # them to restrict the card to several objects; the
 *                                    # dropdown then narrows within that set (Discussion #83)
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import {
  buildCalendarBuckets,
  buildPastBuckets,
  pastHistoryGaps,
  pastHistoryKey,
  type CalendarEvent,
  type HistoryEntryShape,
} from "./helpers/calendar-bucket";
import { haToday } from "./helpers/ha-time";
import { calendarStyles } from "./calendar-styles";
import { onBetaUiChange } from "./helpers/beta-ui";
import { menuIsHa, renderHaMenu } from "./helpers/menu";
import { syncLocaleFromHass, sharedStyles, currencySymbolOf, t, ensureLocale, isLocaleLoaded, setProfilePrefs, formatDueDays, formatInterval, formatWeekday, formatMonth, langOf, formatCost, syncCurrencyDecimals} from "./styles";
import { registerCustomCard } from "./helpers/register-card";
import { healCardRegistry } from "./helpers/registry-heal";
import { loadHistoryEntryDraft } from "./helpers/history-draft";
import { canWrite } from "./helpers/permissions";
import { fetchSettingsOnce } from "./helpers/settings-cache";
import { openHistoryEditDialog, openTaskQuickActions } from "./dialog-mount";
import { EDITABLE_HISTORY_TYPES, STATUS_ICONS } from "./status-constants";
import { fetchTaskHistory } from "./helpers/task-history-fetch";
import { fetchStatistics } from "./helpers/objects-fetch";
import { ObjectsFollower, firstObjects, liveObjects } from "./helpers/objects-hub";
import { mergeSubscriptionEvent } from "./helpers/subscription-merge";
import { StatesRedrawGate } from "./helpers/hass-changes";
import type {
  HomeAssistant,
  MaintenanceObjectResponse,
  StatisticsResponse,
} from "./types";

type WindowDays = 7 | 14 | 30 | 365;
type PastDays = 30 | 90;

interface CalendarCardConfig {
  type: string;
  title?: string;
  window_days?: WindowDays;
  show_window_chips?: boolean;
  show_user_filter?: boolean;
  user_filter?: string;
  /** Discussion #83 — in-card object dropdown + optional preselect. */
  show_object_filter?: boolean;
  object_filter?: string | string[];
  /** v2.2.0 — when set, the card renders past N days from history instead
   *  of forward N days from next_due. Mutually exclusive with window_days. */
  past_days?: PastDays;
}

export class MaintenanceCalendarCard extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  /** The objects (and statistics) of a host that has them already, the
   *  panel's Calendar tab: the card then neither loads nor subscribes; it
   *  fetched 1.2 MB on every visit to the tab (perf 2026-11-05). */
  @property({ attribute: false }) public objects?: MaintenanceObjectResponse[];
  @property({ attribute: false }) public stats?: StatisticsResponse | null;
  @state() private _config: CalendarCardConfig = {
    type: "custom:maintenance-supporter-calendar-card",
  };
  @state() private _objects: MaintenanceObjectResponse[] = [];
  @state() private _stats: StatisticsResponse | null = null;
  @state() private _windowDays: WindowDays = 30;
  @state() private _pastDays: PastDays | 0 = 0; // 0 = forward mode
  @state() private _userFilter = "";
  @state() private _objectFilter = "";
  // 2+ configured object_filter values — restricts the card to this set.
  private _configuredObjects: string[] = [];
  /** Past mode: full histories of the tasks whose list payload (last 20
   *  entries) may not reach back over the whole window. */
  @state() private _pastHistory: Record<string, HistoryEntryShape[]> = {};
  private _pastHistorySig = "";
  private _pastSeq = 0;

  /** This card's watch of the page's one objects subscription
   *  (helpers/objects-hub): only what changed arrives, empty keys stripped
   *  (the full payload on every refresh was 13 MB in 10 minutes on a home
   *  of 36 objects, perf 2026-11-06). */
  private _follow = new ObjectsFollower((event) => {
    const next = mergeSubscriptionEvent(this._objects, event);
    if (next !== null) this._objects = next;
    // The subscription's list: the server answers. A first load that failed
    // (the page opened seconds after a restart) left the statistics unread,
    // so costs kept the default currency for the page's life: load again
    // (bug review 2026-12-05, F10-3).
    if (event.objects && this.hass && this._loadIncomplete) void this._loadData();
  }, () => void this._loadData());
  /** The last load failed: it is run again with the subscription's next list. */
  private _loadIncomplete = false;
  /** The card draws no entity state: a change of only `states` redraws
   *  at most once a second, as in the panel. */
  private readonly _statesGate = new StatesRedrawGate(this);

  static getConfigElement() {
    return document.createElement("maintenance-supporter-calendar-card-editor");
  }

  static getStubConfig() {
    // Opinionated default: 30-day rolling window, both controls visible.
    return {
      type: "custom:maintenance-supporter-calendar-card",
      window_days: 30,
      show_window_chips: true,
      show_user_filter: true,
    };
  }

  setConfig(config: CalendarCardConfig): void {
    this._config = { ...config };
    // The config decides the window every time it changes: removing
    // past_days in the editor left the card in its past view (audit
    // 2026-09-29).
    this._windowDays = config.window_days && [7, 14, 30, 365].includes(config.window_days)
      ? (config.window_days as WindowDays)
      : 30;
    this._pastDays = config.past_days && [30, 90].includes(config.past_days) ? (config.past_days as PastDays) : 0;
    // Like the window above: the config decides the filters every time — the
    // editor DELETES user_filter when it goes back to "All users", and a
    // card kept its old filter (bug audit 2026-09-29).
    this._userFilter = typeof config.user_filter === "string" ? config.user_filter : "";
    if (typeof config.object_filter === "string") {
      this._objectFilter = config.object_filter;
      this._configuredObjects = [];
    } else if (Array.isArray(config.object_filter)) {
      const values = config.object_filter.filter((v): v is string => typeof v === "string" && v !== "");
      // One entry behaves exactly like the string form (pre-select, dropdown
      // over all objects); two or more RESTRICT the card to that set and the
      // dropdown narrows within it — the multi-object parity with the task
      // card's filter_objects that #83 asked for.
      this._objectFilter = values.length === 1 ? values[0] : "";
      this._configuredObjects = values.length > 1 ? values : [];
    } else {
      this._objectFilter = "";
      this._configuredObjects = [];
    }
  }

  getCardSize(): number {
    return 6;
  }

  private get _lang(): string {
    return langOf(this.hass);
  }

  /** An entry edited or deleted anywhere on the page (the history-edit
   *  dialog's composed event reaches window). An edit of an entry OLDER than
   *  the listed window leaves the list payload — and so the refetch
   *  signature — untouched, so a fetched full history of that task is
   *  reloaded here (bug audit 2026-09-26 #2). */
  private readonly _onHistorySaved = (ev: Event): void => {
    const d = (ev as CustomEvent<{ entry_id?: string; task_id?: string }>).detail;
    if (!d?.entry_id || !d.task_id || !(pastHistoryKey(d.entry_id, d.task_id) in this._pastHistory)) return;
    this._pastHistorySig = "";
    void this._loadPastHistories();
  };

  /** The look decides how the filters are drawn (`menuIsHa`), and it is
   *  known only once somebody on the page has read the settings: the card
   *  left that to a task card or the panel, so on a view of its own the
   *  filters stayed browser selects in the new look, and next to a task
   *  card they changed a moment after they were drawn without this card
   *  drawing again. It reads the settings with its first load and draws
   *  again when the look changes (bug review 2026-12-05, F10-5). */
  private _offBetaUi: (() => void) | null = null;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("history-entry-saved", this._onHistorySaved);
    this._offBetaUi = onBetaUiChange(() => this.requestUpdate());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("history-entry-saved", this._onHistorySaved);
    this._offBetaUi?.();
    this._offBetaUi = null;
    this._follow.stop();
  }

  protected shouldUpdate(changedProps: Map<string, unknown>): boolean {
    return !this._statesGate.hold(changedProps);
  }

  willUpdate(changedProps: Map<string, unknown>): void {
    super.willUpdate(changedProps);
    this._statesGate.release(changedProps);
    if (changedProps.has("objects") && this.objects) this._objects = this.objects;
    if (changedProps.has("stats") && this.stats) {
      this._stats = this.stats;
      syncCurrencyDecimals(this.stats.budget);
    }
  }

  updated(changedProps: Map<string, unknown>): void {
    super.updated(changedProps);
    syncLocaleFromHass(this, changedProps);
    if (this.hass && this._pastDays > 0 && (changedProps.has("_objects") || changedProps.has("_pastDays"))) {
      void this._loadPastHistories();
    }
    if (changedProps.has("hass") && this.hass && this.objects === undefined) this._follow.sync(this.hass.connection);
    const person = this._configuredPerson;
    if (this.hass && person && person !== this._personAskedFor) {
      this._personAskedFor = person;
      void this._loadPersonName(person);
    }
  }

  /** `user_filter: <a user's id>` in the config: the one person the card is
   *  filtered to. The filter offered "All users" and "My tasks" only, so its
   *  chip read "All users" over that person's dates, and after picking
   *  another choice there was no way back. The person is a third choice,
   *  by name once the people are read, "One person" until then or for an
   *  account that is gone (bug review 2026-12-05, F10-6). */
  private get _configuredPerson(): string {
    const value = this._config.user_filter;
    return typeof value === "string" && value !== "current_user" ? value : "";
  }
  @state() private _person: { id: string; name: string } | null = null;
  private _personAskedFor = "";

  /** `users/list` is read tier: whoever sees the card may ask. A failure
   *  leaves the neutral label. */
  private async _loadPersonName(userId: string): Promise<void> {
    try {
      const res = await this.hass.connection.sendMessagePromise<{ users?: Array<{ id: string; name: string }> }>({
        type: "maintenance_supporter/users/list",
      });
      const name = (res.users || []).find((u) => u.id === userId)?.name;
      // Not an answer for the person the config named before.
      if (name && userId === this._configuredPerson) this._person = { id: userId, name };
    } catch {
      // "One person" stays.
    }
  }

  private async _loadData(): Promise<void> {
    // F10-5: the page's one settings read (cached), for the look.
    void fetchSettingsOnce(this.hass);
    try {
      const [objResult, statsResult] = await Promise.all([
        // What the page has: the subscription's list, or the strategy's
        // (another card's) answers.
        firstObjects(this.hass),
        fetchStatistics(this.hass, { first: true }),
      ]);
      // What the subscription brought while the statistics were out is
      // newer: the first list overwrote a change merged meanwhile, as the
      // task card's did not (bug audit 2026-11-08, C8-1).
      this._objects = liveObjects(this.hass.connection) ?? objResult;
      this._stats = statsResult;
      syncCurrencyDecimals(this._stats.budget);
      this._loadIncomplete = false;
    } catch {
      // WS not available yet
      this._loadIncomplete = true;
    }
  }

  /** Fetch the full history of every task `pastHistoryGaps` names (refetch
   *  only when that set or its entry counts change); only the newest round
   *  may land. */
  private async _loadPastHistories(): Promise<void> {
    const gaps = pastHistoryGaps(this._objects, haToday(), this._pastDays || 30);
    const sig = gaps.map((g) => g.sig).join("|");
    if (sig === this._pastHistorySig) return;
    this._pastHistorySig = sig;
    const seq = ++this._pastSeq;
    const results = await Promise.all(gaps.map(async (g) => {
      try {
        // A reply without a list is no answer either: it emptied the window.
        const history = await fetchTaskHistory<HistoryEntryShape>(this.hass, g.entryId, g.taskId);
        return history ? ([g.key, history] as const) : null;
      } catch {
        return null; // degrade to the listed window for this task
      }
    }));
    if (seq !== this._pastSeq) return;
    this._pastHistory = Object.fromEntries(results.filter((r): r is readonly [string, HistoryEntryShape[]] => r !== null));
  }

  private _onEventClick(ev: CalendarEvent): void {
    // Past events carry a history_timestamp — those open the history-edit
    // dialog instead of the task editor. Future / next_due events open the
    // task quick-actions. Dialogs open DIRECTLY via the shared dialog-mount
    // (same fix the task card got): the ll-custom event this used to
    // dispatch is only handled by the strategy bundle's document listener,
    // so on a plain dashboard the clicks silently did nothing. ll-custom
    // stays as the fallback when the dialog helper cannot mount.
    // Only what the task's history lets you edit: a triggered or missed
    // entry opened the editor — with Delete — for a record the sensors and
    // the schedule wrote (bug audit 2026-10-16, FE-5).
    const click = ++this._clickSeq;
    if (ev.history_timestamp && EDITABLE_HISTORY_TYPES.includes(String(ev.history_type || "completed"))) {
      void this._openHistoryEntry(ev, click);
      return;
    }
    this._openTask(ev);
  }

  /** Counts the clicks on events. A past entry is read from the server
   *  before its editor opens: of two clicks in a row the slower answer
   *  opened last, over what was clicked last (review 2026-12-06, M27). */
  private _clickSeq = 0;

  private _openTask(ev: CalendarEvent): void {
    // Embedded in the panel, the panel opens the task page itself and
    // claims the request; the quick-actions dialog opened on top of it
    // instead (bug audit 2026-10-16, FE-4).
    const claim = new CustomEvent("maintenance-supporter-open-task", {
      detail: { entry_id: ev.entry_id, task_id: ev.task_id },
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    if (!this.dispatchEvent(claim)) return;
    if (openTaskQuickActions(ev.entry_id, ev.task_id)) return;
    this.dispatchEvent(
      new CustomEvent("ll-custom", {
        detail: {
          type: "maintenance-supporter:open-task",
          entry_id: ev.entry_id,
          task_id: ev.task_id,
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Fetch the recorded entry and open the history-edit dialog directly
   *  (mirrors the strategy shim's ll-custom "edit-history" path). */
  private async _openHistoryEntry(ev: CalendarEvent, click: number): Promise<void> {
    // Editing a history entry is write tier: a household member without
    // write access gets the task's quick actions (read view) instead of an
    // editor whose Save the server refuses (bug audit 2026-09-27).
    try {
      const settings = await fetchSettingsOnce(this.hass);
      if (!canWrite(this.hass?.user, settings.access)) {
        this._openTask(ev);
        return;
      }
    } catch {
      /* settings unavailable — keep the editor; the server still decides */
    }
    try {
      const draft = await loadHistoryEntryDraft(this.hass, ev.entry_id, ev.task_id, ev.history_timestamp!);
      // Another event was clicked while this one was read: that one opens.
      if (click !== this._clickSeq) return;
      if (!draft) return;
      if (openHistoryEditDialog(draft)) return;
    } catch {
      /* fall through to the ll-custom fallback below */
    }
    this.dispatchEvent(
      new CustomEvent("ll-custom", {
        detail: {
          type: "maintenance-supporter:edit-history",
          entry_id: ev.entry_id,
          task_id: ev.task_id,
          original_timestamp: ev.history_timestamp,
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    if (!this.hass) return nothing;

    const L = this._lang;
    const showChips = this._config.show_window_chips !== false;
    const showUserFilter = this._config.show_user_filter !== false;
    const title = this._config.title;

    let userFilter: string | null = null;
    if (this._userFilter) {
      // No UserService here (lives in panel only) — current_user resolves
      // via hass.user when the user picks "my tasks".
      userFilter = this._userFilter === "current_user"
        ? (this.hass?.user?.id ?? null)
        : this._userFilter;
    }

    // Object filter (#83): the config value may be an entry_id or an object
    // NAME (friendlier in hand-written YAML) — resolve against the loaded
    // objects; an unknown value falls back to "all" instead of a blank card.
    const resolve = (value: string): string | null => {
      const needle = value.toLowerCase();
      const match = this._objects.find(
        (o) => o.entry_id === value || o.object.name.toLowerCase() === needle,
      );
      return match?.entry_id ?? null;
    };
    // A configured LIST restricts the card to that set; unknown names resolve
    // to nothing and an entirely-unresolved list falls back to all objects
    // rather than a blank card (same rule the single value always had).
    const configuredIds = new Set(
      this._configuredObjects.map(resolve).filter((id): id is string => id !== null),
    );
    const base = configuredIds.size
      ? this._objects.filter((o) => configuredIds.has(o.entry_id))
      : this._objects;
    const showObjectFilter = this._config.show_object_filter !== false && base.length > 1;
    const filterEntryId = this._objectFilter ? resolve(this._objectFilter) : null;
    const objects =
      filterEntryId && base.some((o) => o.entry_id === filterEntryId)
        ? base.filter((o) => o.entry_id === filterEntryId)
        : base;

    // HA's today: next_due and the overdue status count from it, so the
    // window and the Today marker must too — the browser's date is a day
    // off around midnight on a device in another zone.
    const todayIso = haToday();
    const isPast = this._pastDays > 0;
    const buckets = isPast
      ? buildPastBuckets(objects, todayIso, this._pastDays, userFilter, this._pastHistory)
      : buildCalendarBuckets(objects, todayIso, this._windowDays, userFilter);

    // Year view AND past views collapse empty days — past windows can be
    // sparse (most days have no maintenance recorded), so listing "no events"
    // for 30 rows is noise.
    const hideEmptyDays = this._windowDays === 365 || isPast;
    const visibleBuckets = hideEmptyDays
      ? buckets.filter((b) => b.events.length > 0)
      : buckets;

    const renderEvent = (ev: CalendarEvent) => {
      const statusClass = `cal-status-${ev.status}`;
      const projClass = ev.projected ? "cal-event-projected" : "";
      const overdueDays = ev.status === "overdue" && ev.days_until_due != null
        ? formatDueDays(ev.days_until_due, L)
        : "";
      // Days read "every N days" (the calendar's own wording, singular for
      // 1); other units go through the shared interval formatter.
      const recurEvery = ev.projected && ev.interval_days
        ? html`<span class="cal-event-recur">${
            ev.interval_unit && ev.interval_unit !== "days"
              ? formatInterval(ev.interval_days, ev.interval_unit, L)
              : ev.interval_days === 1
                ? t("cal_every_day", L)
                : t("cal_every_n_days", L).replace("{n}", String(ev.interval_days))
          }</span>`
        : nothing;
      const isSensor = ev.schedule_type === "sensor_based";
      const sourceIcon = isSensor
        ? html`<ha-icon class="cal-event-icon cal-source-sensor"
                title="${t("cal_source_sensor", L)}" icon="mdi:trending-up"></ha-icon>`
        : html`<ha-icon class="cal-event-icon cal-source-time"
                title="${ev.adaptive_enabled ? t("cal_source_time_adaptive", L) : t("cal_source_time", L)}"
                icon="${ev.adaptive_enabled ? "mdi:clock-time-four-outline" : "mdi:clock-outline"}"></ha-icon>`;
      const predictionSubtitle = isSensor && ev.prediction_confidence
        && ev.status !== "triggered" && !ev.projected
        ? html`<span class="cal-event-prediction cal-conf-${ev.prediction_confidence}"><span class="cal-pred-word">${t("cal_predicted", L)} · </span>${t(`cal_confidence_${ev.prediction_confidence}`, L)}</span>`
        : nothing;
      const currencySymbol = currencySymbolOf(this._stats?.budget);
      // Past mode: ev.history_type is the actual event ('completed', 'skipped',
      // 'reset', 'triggered', 'trigger_replaced'). Showing the derived status
      // ('OK' for a completion) was confusing — discussion #49 user-feedback:
      // *"im Panel sind die alten Auslösungen drin nicht die completion oder
      // skips"* — completion events looked like they hadn't happened because
      // the badge said "OK" (current task status) not "Completed" (the
      // actual past event). In past mode we now label with the event type.
      // Forward mode still uses the projected status (overdue/due_soon/etc).
      const badgeLabel = ev.history_type
        ? t(ev.history_type, L)
        : t(ev.status, L);
      return html`
        <div class="cal-event ${projClass}"
          @click=${() => this._onEventClick(ev)}>
          ${sourceIcon}
          <span class="cal-status-pill ${statusClass}" title=${badgeLabel}><ha-icon class="cal-state-icon"
            icon=${STATUS_ICONS[ev.history_type ?? ev.status] ?? "mdi:circle-medium"}></ha-icon><span class="cal-state-label">${badgeLabel}</span></span>
          <div class="cal-event-body">
            <div class="cal-event-title"><span class="cal-event-object">${ev.object_name}</span><span class="cal-event-sep"> · </span><span class="cal-event-task">${ev.task_name}</span>${overdueDays ? html`<span class="cal-event-due"><span class="cal-paren"> (</span>${overdueDays}<span class="cal-paren">)</span></span>` : nothing}</div>
            ${predictionSubtitle}
            ${recurEvery}
          </div>
          ${ev.avg_cost != null && ev.avg_cost !== 0
            ? html`<span class="cal-event-cost">${formatCost(ev.avg_cost, currencySymbol, L)}</span>`
            : nothing}
        </div>
      `;
    };

    const renderDayRow = (bucket: { date: string; events: CalendarEvent[] }) => {
      const [y, m, d] = bucket.date.split("-").map(Number);
      const date = new Date(y, m - 1, d);
      const isToday = bucket.date === todayIso;
      const weekday = formatWeekday(date, L, "short");
      const monthLabel = formatMonth(date, L, "long");
      return html`
        <div class="cal-day-row">
          <div class="cal-day-pill ${isToday ? "cal-today" : ""}">
            <span class="cal-pill-weekday">${weekday}</span>
            <span class="cal-pill-day">${date.getDate()}</span>
          </div>
          <div class="cal-day-content">
            <div class="cal-day-header">
              <span class="cal-day-month">${monthLabel}</span>
              ${isToday ? html`<span class="cal-day-today-badge">${t("today", L)}</span>` : nothing}
            </div>
            ${bucket.events.length === 0
              ? html`<div class="cal-empty">${t("cal_no_events", L)}</div>`
              : bucket.events.map(renderEvent)}
          </div>
        </div>
      `;
    };

    return html`
      <ha-card .header=${title}>
        ${showChips || showUserFilter || showObjectFilter
          ? html`
              <div class="cal-controls">
                ${showChips
                  ? html`
                      <div class="cal-window-chips cal-past-chips" title="${t("cal_past_windows", L)}">
                        ${[30, 90].map((p) => html`
                          <button class="cal-window-chip cal-past-chip ${this._pastDays === p ? "active" : ""}"
                            @click=${() => {
                              this._pastDays = p as PastDays;
                            }}>
                            −${rangeLabel(p, L)}
                          </button>
                        `)}
                      </div>
                      <span class="cal-chip-separator" aria-hidden="true"></span>
                      <div class="cal-window-chips" title="${t("cal_forward_windows", L)}">
                        ${[7, 14, 30, 365].map((w) => html`
                          <button class="cal-window-chip ${this._pastDays === 0 && this._windowDays === w ? "active" : ""}"
                            @click=${() => {
                              this._windowDays = w as WindowDays;
                              this._pastDays = 0;
                            }}>
                            +${rangeLabel(w, L)}
                          </button>
                        `)}
                      </div>
                    `
                  : nothing}
                ${showUserFilter || showObjectFilter
                  ? html`<div class="cal-filters">
                      ${showUserFilter ? this._renderUserFilter(L) : nothing}
                      ${showObjectFilter ? this._renderObjectFilter(L, base, filterEntryId) : nothing}
                    </div>`
                  : nothing}
              </div>
            `
          : nothing}
        <div class="cal-rolling">
          ${visibleBuckets.length === 0 && hideEmptyDays
            ? html`<div class="cal-empty">${t("cal_no_events", L)}</div>`
            : visibleBuckets.map(renderDayRow)}
        </div>
      </ha-card>
    `;
  }

  /** The two filters: a chip with Home Assistant's menu, as the task list
   *  has for Group by and Sort by; the browser's own select where HA's
   *  dropdown is not there (the classic look, an older core). */
  private _renderUserFilter(L: string) {
    const choices = [{ value: "", label: t("all_users", L) }, { value: "current_user", label: t("my_tasks", L) }];
    const person = this._configuredPerson;
    if (person) choices.push({ value: person, label: this._person?.id === person ? this._person.name : t("bulk_assign_one", L) });
    return this._renderFilter(choices, this._userFilter, (value) => { this._userFilter = value; });
  }

  private _renderObjectFilter(L: string, objects: MaintenanceObjectResponse[], selected: string | null) {
    const choices = [
      { value: "", label: t("all_objects", L) },
      ...[...objects].sort((a, b) => a.object.name.localeCompare(b.object.name)).map((o) => ({ value: o.entry_id, label: o.object.name })),
    ];
    return this._renderFilter(choices, selected ?? "", (value) => { this._objectFilter = value; });
  }

  private _renderFilter(choices: { value: string; label: string }[], current: string, pick: (value: string) => void) {
    if (!menuIsHa()) {
      return html`
        <select class="cal-user-filter" .value=${current}
          @change=${(e: Event) => pick((e.target as HTMLSelectElement).value)}>
          ${choices.map((c) => html`<option value=${c.value} ?selected=${c.value === current}>${c.label}</option>`)}
        </select>`;
    }
    const active = choices.find((c) => c.value === current) ?? choices[0];
    return renderHaMenu(
      html`<button class="cal-filter-chip ${current ? "active" : ""}" slot="trigger" type="button">
        <span>${active.label}</span><ha-icon icon="mdi:menu-down"></ha-icon></button>`,
      choices.map((c) => ({ label: c.label, selected: c.value === current, action: () => pick(c.value) })),
      { cls: "cal-filter-menu" },
    );
  }

  static styles = [
    sharedStyles,
    calendarStyles,
    css`
      :host { display: block; }
      ha-card { padding: 0; overflow: hidden; }
    `,
  ];
}

/** A window's chip in the profile's language, built from the charts' range
 *  labels ("7T", "1J"): the calendar wrote its own English "d" and "y"
 *  beside them (prod look 2026-11-23). 14 days has no label of its own and
 *  takes the 7-day one's unit. */
function rangeLabel(days: number, lang: string): string {
  if (days === 365) return t("chart_range_1y", lang);
  if (days === 7 || days === 30 || days === 90) return t(`chart_range_${days}d`, lang);
  return t("chart_range_7d", lang).replace("7", String(days));
}

// ── Calendar Card Editor ────────────────────────────────────────────────────
//
// Visual config: pick window_days from a dropdown, toggle the in-card chips
// and user-filter on/off. Same pattern as MaintenanceSupporterCardEditor —
// LitElement with setConfig + dispatched config-changed.

const WINDOW_DAY_KEYS: Array<{ value: WindowDays; key: string }> = [
  { value: 7, key: "cal_editor_window_week" },
  { value: 14, key: "cal_editor_window_fortnight" },
  { value: 30, key: "cal_editor_window_month" },
  { value: 365, key: "cal_editor_window_year" },
];
/** past_days had no editor control and silently beat the window picked
 *  here (audit 2026-09-29) — the past windows share the one dropdown. */
const PAST_DAY_KEYS: Array<{ value: PastDays; key: string }> = [
  { value: 30, key: "cal_editor_window_past_30" },
  { value: 90, key: "cal_editor_window_past_90" },
];

class MaintenanceCalendarCardEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() private _config: CalendarCardConfig = {
    type: "custom:maintenance-supporter-calendar-card",
  };

  private get _lang(): string {
    return langOf(this.hass);
  }

  setConfig(config: CalendarCardConfig): void {
    this._config = { ...config };
  }

  /** The editor renders before the locale JSON is fetched — re-render once
   *  it lands so the labels localize (same pattern as the card itself). */
  updated(): void {
    const lang = this._lang;
    if (lang && !isLocaleLoaded(lang)) {
      void ensureLocale(lang).then(() => {
        if (isLocaleLoaded(lang)) this.requestUpdate();
      });
    }
  }

  private _valueChanged(key: keyof CalendarCardConfig, value: unknown): void {
    const newConfig = { ...this._config, [key]: value } as CalendarCardConfig;
    // Drop default-equivalent values so saved YAML stays minimal
    if (key === "show_window_chips" && value === true) {
      delete (newConfig as unknown as Record<string, unknown>).show_window_chips;
    }
    if (key === "show_user_filter" && value === true) {
      delete (newConfig as unknown as Record<string, unknown>).show_user_filter;
    }
    if (key === "show_object_filter" && value === true) {
      delete (newConfig as unknown as Record<string, unknown>).show_object_filter;
    }
    if (key === "title" && (!value || (typeof value === "string" && value.trim() === ""))) {
      delete (newConfig as unknown as Record<string, unknown>).title;
    }
    if (key === "user_filter" && value === "") {
      delete (newConfig as unknown as Record<string, unknown>).user_filter;
    }
    this._emit(newConfig);
  }

  /** One dropdown, two keys: "past-N" writes past_days, a number writes
   *  window_days — each drops the other, since past_days wins in the card. */
  private _windowChanged(value: string): void {
    const next = { ...this._config } as unknown as Record<string, unknown>;
    if (value.startsWith("past-")) {
      next.past_days = Number(value.slice(5));
      delete next.window_days;
    } else {
      next.window_days = Number(value);
      delete next.past_days;
    }
    this._emit(next as unknown as CalendarCardConfig);
  }

  private _emit(newConfig: CalendarCardConfig): void {
    this._config = newConfig;
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: newConfig },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    const L = this._lang;
    const currentWindow = this._config.past_days ? `past-${this._config.past_days}` : `${this._config.window_days ?? 30}`;
    const showChips = this._config.show_window_chips !== false;
    const showUserFilter = this._config.show_user_filter !== false;
    const userFilter = this._config.user_filter ?? "";
    const title = this._config.title ?? "";
    return html`
      <div class="editor">
        <div class="row">
          <label for="title">${t("card_title", L)}</label>
          <input
            id="title"
            type="text"
            .value=${title}
            @input=${(e: Event) =>
              this._valueChanged("title", (e.target as HTMLInputElement).value)}
          />
        </div>
        <div class="row">
          <label for="window">${t("cal_editor_window", L)}</label>
          <select
            id="window"
            @change=${(e: Event) => this._windowChanged((e.target as HTMLSelectElement).value)}
          >
            ${WINDOW_DAY_KEYS.map(
              (o) =>
                html`<option value="${o.value}" ?selected=${`${o.value}` === currentWindow}>${t(o.key, L)}</option>`,
            )}
            ${PAST_DAY_KEYS.map(
              (o) =>
                html`<option value="past-${o.value}" ?selected=${`past-${o.value}` === currentWindow}>${t(o.key, L)}</option>`,
            )}
          </select>
        </div>
        <div class="row toggle">
          <label for="chips">${t("cal_editor_show_chips", L)}</label>
          <input
            id="chips"
            type="checkbox"
            .checked=${showChips}
            @change=${(e: Event) =>
              this._valueChanged(
                "show_window_chips",
                (e.target as HTMLInputElement).checked,
              )}
          />
        </div>
        <div class="hint">${t("cal_editor_chips_hint", L)}</div>
        <div class="row toggle">
          <label for="userf">${t("cal_editor_show_user_filter", L)}</label>
          <input
            id="userf"
            type="checkbox"
            .checked=${showUserFilter}
            @change=${(e: Event) =>
              this._valueChanged(
                "show_user_filter",
                (e.target as HTMLInputElement).checked,
              )}
          />
        </div>
        <div class="row">
          <label for="userv">${t("cal_editor_default_user", L)}</label>
          <select
            id="userv"
            @change=${(e: Event) =>
              this._valueChanged(
                "user_filter",
                (e.target as HTMLSelectElement).value,
              )}
          >
            <option value="" ?selected=${userFilter === ""}>${t("all_users", L)}</option>
            <option value="current_user" ?selected=${userFilter === "current_user"}>
              ${t("cal_editor_my_tasks", L)}
            </option>
          </select>
        </div>
        <div class="row toggle">
          <label for="objf">${t("cal_editor_show_object_filter", L)}</label>
          <input
            id="objf"
            type="checkbox"
            .checked=${this._config.show_object_filter !== false}
            @change=${(e: Event) =>
              this._valueChanged(
                "show_object_filter",
                (e.target as HTMLInputElement).checked,
              )}
          />
        </div>
        <div class="hint">${t("cal_editor_object_hint", L)}</div>
      </div>
    `;
  }

  static styles = css`
    :host { display: block; padding: 8px 0; }
    .editor { display: flex; flex-direction: column; gap: 12px; }
    .row { display: flex; flex-direction: column; gap: 4px; }
    .row.toggle {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    label { font-weight: 500; color: var(--primary-text-color); font-size: 14px; }
    input[type="text"], select {
      padding: 8px;
      font-size: 14px;
      background: var(--card-background-color, white);
      color: var(--primary-text-color, black);
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 4px;
    }
    .hint {
      margin-top: -4px;
      font-size: 12px;
      color: var(--secondary-text-color, #666);
    }
  `;
}

if (!customElements.get("maintenance-supporter-calendar-card")) {
  customElements.define(
    "maintenance-supporter-calendar-card",
    MaintenanceCalendarCard,
  );
}
if (!customElements.get("maintenance-supporter-calendar-card-editor")) {
  customElements.define(
    "maintenance-supporter-calendar-card-editor",
    MaintenanceCalendarCardEditor,
  );
}

// Register with HACS / customCards so the picker shows it
// The type MUST match the registered element tag exactly (custom:X → tag X),
// or the picker entry resolves to a non-existent element and the strategy's
// calendar mode throws a config error.
// HA's boot-time registry swap can strand these definitions (audit 2026-09-29).
healCardRegistry(["maintenance-supporter-calendar-card"], import.meta.url);

registerCustomCard({
  type: "maintenance-supporter-calendar-card",
  name: "Maintenance Supporter — Calendar",
  description:
    "Rolling calendar of maintenance tasks with 7/14/30/365 day windows, source icons, and prediction-confidence pills.",
  preview: true,
});

export {};
