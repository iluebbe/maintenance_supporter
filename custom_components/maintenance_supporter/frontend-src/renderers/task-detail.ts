/** Task-detail sub-view: header, tab bar, overview tab (KPIs, meta, charts,
 * analysis cards), history tab, and the documents section.
 *
 * Extracted from the panel (renderers/ pattern, like history.ts). State the
 * panel owns — the active tab, collapsed sections, feature flags — plus the
 * ~20 action callbacks (complete/skip/archive/QR/edit/…) are passed in via
 * TaskDetailContext. Dialog ownership deliberately STAYS in the panel: every
 * dialog-opening callback runs panel-side against the panel's shadow root, so
 * this module renders into the panel's root and never needs its own dialogs.
 */

import { html, nothing } from "lit";
import { isSafeLink } from "../helpers/url";
import { checkField } from "../helpers/check-field";
import { menuIsHa, renderHaMenu, renderPopupMenu, type MenuEntry } from "../helpers/menu";
import { renderNotesMarkdown } from "../helpers/notes-markdown";
import { renderPeopleAvatars, type PersonDisplay } from "../helpers/person";
import { taskUserIds } from "../helpers/assignees";
import { renderUpcomingTurns } from "../helpers/rotation-turns";
import { quickCompleteOn } from "../helpers/quick-complete";
import { isInertTask } from "../status-constants";
import { entityName } from "../helpers/trigger-entities";
import { stateInWords } from "../helpers/state-text";
import { t, formatDate, formatDayCount, formatNumber, formatCost, formatDuration, scheduleFact } from "../styles";
import { renderRefChip } from "../helpers/reference";
import { haTimeZone, ymdIn } from "../helpers/ha-time";
import type { AdvancedFeatures, CompleteWhen, HomeAssistant, MaintenancePart, MaintenanceTask, ManualDocRef } from "../types";
import { renderTriggerSection, type SparklineContext } from "./sparkline";
import { dueDaysOf } from "./progress";
import { aboutDays, renderPredictionSection } from "./prediction";
import { renderWeibullSection } from "./weibull";
import { renderRecommendationBars } from "./recommendation";
import { renderSeasonalCardCompact, renderSeasonalCardExpanded } from "./seasonal";
import { renderCostDurationCard } from "./charts";
import { renderDaysProgress } from "./progress";
import { newestFirst, renderHistoryEntry, renderHistoryFilters, renderHistoryList, type HistoryContext } from "./history";
import { renderStatusBadge } from "./status";
import { clampPhaseCursor, effectivePhase, hasPhases } from "../helpers/phases";
import { renderTaskTitle, triggerDetailText } from "../helpers/event-titles";
import { orderText } from "../helpers/part-order";
import "../components/task-documents";
import "../components/task-trace-view";
import { renderTabBar as tabBar } from "../helpers/tab-bar";
import { mirrorListsOf } from "../helpers/mirror-lists";
import { clickOnActivationKey } from "../helpers/keyboard";

export interface TaskDetailContext {
  lang: string;
  hass: HomeAssistant;
  entryId: string;
  taskId: string;
  /** Parent object's display name (breadcrumb + object-manual label). */
  objectName: string;
  /** #170: the task's reference ("8.3"), null until the backend numbered it. */
  taskRef?: string | null;
  /** Parent object's documentation_url (raw; sanitised here). */
  objectDocUrl: string | null | undefined;
  /** Parent object's manual-tagged documents — the fallback for the manual
   *  row when documentation_url is empty (same rule as the objects table). */
  objectManualDocs: ManualDocRef[];
  /** Opens a manual document (signed path / weblink) — panel-owned. */
  openManualDoc: (doc: ManualDocRef) => void;
  /** #73: persist one checklist tick (panel sends the full state via WS). */
  /** Resolves to false when the server refused the tick. */
  setChecklistItem: (item: string, done: boolean) => unknown;
  /** #139: re-point the phase cursor (operator repair / mid-cycle adoption). */
  setPhaseCursor: (cursor: number) => void;
  isOperator: boolean;
  /** #323: the part a buy reminder is for (null for any other task), and
   *  the action that records its order or takes it back. */
  buyPart?: MaintenancePart | null;
  /** D#321: the name of the task this one is paused for (a failed result
   *  paused it until that task is done); null otherwise. */
  waitsFor?: string[];
  /** D#321: a failed result made the task due; its moved date is no
   *  postponement. */
  broughtForward?: boolean;
  partOrder?: () => void;
  actionLoading: boolean;
  moreMenuOpen: boolean;
  activeTab: "overview" | "history" | "trace";
  features: AdvancedFeatures;
  /** #231: the to-do mirror's default lists — a task without its own shows them. */
  mirrorTodoDefault?: string[];
  /** #273: the people's own lists and the object's lists. */
  todoPersonLists?: Record<string, string>;
  objectMirrorLists?: string[];
  currencySymbol: string;
  collapsedSections: Set<string>;
  costDurationToggle: "cost" | "duration" | "both";
  /** Whether the interval suggestion for THIS task was dismissed this session. */
  suggestionDismissed: boolean;
  /** Sub-contexts for the chart + history renderers. */
  sparkline: SparklineContext;
  history: HistoryContext;
  getUserName: (userId: string) => string | null;
  /** #169 follow-up: avatar + name of a member (null = unknown / not loaded). */
  getPerson?: (userId: string) => PersonDisplay | null;
  // ── Panel-owned state mutations ────────────────────────────────────────
  setActiveTab: (tab: "overview" | "history" | "trace") => void;
  toggleSection: (key: string) => void;
  setCostDurationToggle: (v: "cost" | "duration" | "both") => void;
  showTaskView: () => void;
  showObject: () => void;
  toggleMoreMenu: () => void;
  closeMoreMenu: () => void;
  // ── Panel-owned actions (dialogs live in the panel's shadow root) ──────
  openEdit: (task: MaintenanceTask) => void;
  /** `details` (#233): open the dialog even for a Quick-complete task. */
  openComplete: (task: MaintenanceTask, opts?: { details?: boolean }) => void;
  promptSkip: () => void;
  toggleArchive: (archived: boolean) => void;
  /** #193: pause (asks for an optional resume date) or resume this task. */
  togglePause: (paused: boolean) => void;
  openQr: (taskName: string) => void;
  duplicateTask: () => void;
  /** Forum #23: move the task to another object. */
  moveTask: () => void;
  promptReset: () => void;
  promptPostpone: () => void;
  snoozeTask: () => void;
  /** v2.21: open the printable one-pager for this task. */
  printWorksheet: () => void;
  deleteTask: () => void;
  applySuggestion: (interval: number) => void;
  reanalyze: () => void;
  dismissSuggestion: () => void;
  openSeasonalOverrides: (task: MaintenanceTask) => void;
}

/** User badge for a task: whoever it is meant for (the responsible person,
 *  else everyone it is shared with, #232). Also used by the object-detail
 *  task list, so it takes the lookup directly. */
export function renderUserBadge(
  task: MaintenanceTask,
  getUserName: (userId: string) => string | null,
  getPerson?: (userId: string) => PersonDisplay | null,
) {
  const ids = taskUserIds(task);
  if (ids.length === 0) return nothing;
  const people = ids.map((id) => getPerson?.(id) ?? null);
  if (people.every((p) => p !== null)) {
    return html`<span class="user-badge">${renderPeopleAvatars(people)}${people.map((p) => p!.name).join(", ")}</span>`;
  }
  const userName = ids.map((id) => getUserName(id)).filter(Boolean).join(", ");
  if (!userName) return nothing;
  return html`
    <span class="user-badge">
      <ha-icon icon="mdi:account"></ha-icon>
      ${userName}
    </span>
  `;
}

/** D#229: "Done when Washer door changes to on", with D#240's options:
 *  "… for 5 min, also when not due". */
export function completeWhenTitle(rule: CompleteWhen, entityName: string, L: string, state = rule.to_state): string {
  let title = t("complete_when_badge", L).split("{entity}").join(entityName).split("{state}").join(state);
  if (rule.for_minutes) title += ` ${t("complete_when_badge_for", L).replace("{minutes}", String(rule.for_minutes))}`;
  if (rule.any_time) title += `, ${t("complete_when_badge_any_time", L)}`;
  return title;
}

const MORE_PATH = "M12,16A2,2 0 0,1 14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18A2,2 0 0,1 12,16M12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12A2,2 0 0,1 12,10M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4Z";

/** The task's ⋮ menu, listed once for our popup and HA's dropdown. */
function taskMenuEntries(task: MaintenanceTask, ctx: TaskDetailContext, L: string): MenuEntry[] {
  const writer = !ctx.isOperator;
  // Archived, switched off or paused: the server refuses complete / skip /
  // reset / postpone, and the task sends no reminder to snooze.
  const live = !isInertTask(task);
  return [
    writer && { label: t("edit", L), action: () => ctx.openEdit(task) },
    live && quickCompleteOn(task) && { label: t("complete_with_details", L), cls: "complete-details", action: () => ctx.openComplete(task, { details: true }) },
    { label: t("qr_code", L), action: () => ctx.openQr(task.name) },
    { label: t("worksheet", L), action: () => ctx.printWorksheet() },
    // The recommendation card carries Re-analyze too, but only once a
    // differing suggestion exists — the analysis it is meant to trigger was
    // unreachable before (audit 2026-09-28).
    ctx.features.adaptive && task.adaptive_config?.enabled && { label: t("reanalyze", L), cls: "reanalyze", action: () => ctx.reanalyze() },
    writer && { label: t("duplicate", L), action: () => ctx.duplicateTask() },
    writer && { label: t("move_task", L), action: () => ctx.moveTask() },
    // Reset / Postpone / Snooze are household actions (read tier,
    // helpers/permissions HOUSEHOLD_ACTIONS): offered to everyone, like
    // Complete / Skip and the Lovelace quick-actions Reset.
    live && { label: t("reset", L), action: () => ctx.promptReset() },
    live && { label: `${t("postpone", L)}…`, action: () => ctx.promptPostpone() },
    live && { label: t("snooze", L), action: () => ctx.snoozeTask() },
    writer && !task.archived && { label: task.paused ? t("resume_task", L) : `${t("pause_task", L)}…`, action: () => ctx.togglePause(!!task.paused) },
    writer && { label: task.archived ? t("unarchive", L) : t("archive", L), action: () => ctx.toggleArchive(!!task.archived) },
    writer && "divider",
    writer && { label: t("delete", L), danger: true, action: () => ctx.deleteTask() },
  ];
}

function renderTaskHeader(task: MaintenanceTask, ctx: TaskDetailContext) {
  const L = ctx.lang;
  const isOperator = ctx.isOperator;
  // #323: what is on order of the part this reminder is for.
  const order = ctx.buyPart?.on_order ?? null;

  return html`
    <div class="task-header">
      <div class="task-header-title">
        <span class="task-name-breadcrumb" role="button" tabindex="0" @keydown=${clickOnActivationKey} @click=${() => ctx.showTaskView()}>${renderTaskTitle(task.name, task.next_event_titles, triggerDetailText(task, L))}</span>
        ${renderRefChip(ctx.taskRef ?? null, t("ref_number", L))}
        <span class="object-name-breadcrumb" role="button" tabindex="0" @keydown=${clickOnActivationKey} @click=${() => ctx.showObject()}>${ctx.objectName}</span>
        ${renderStatusBadge(task, L, "chip")}
        ${task.paused && task.paused_until ? html`<span class="postponed-badge paused-until" title="${t("task_paused", L)}">
          <ha-icon icon="mdi:pause-circle-outline"></ha-icon>${t("paused_until_label", L)} ${formatDate(task.paused_until, L)}
        </span>` : nothing}
        ${task.paused ? (ctx.waitsFor ?? []).map((name) => html`<span class="postponed-badge paused-until paused-for" title="${t("task_paused", L)}">
          <ha-icon icon="mdi:pause-circle-outline"></ha-icon>${t("paused_for_label", L).split("{task}").join(name)}
        </span>`) : nothing}
        ${order ? html`<span class="postponed-badge on-order" title="${t("part_order_hint", L)}">
          <ha-icon icon="mdi:truck-delivery-outline"></ha-icon>${orderText(order, L)}
        </span>` : nothing}
        ${task.due_override && !ctx.broughtForward && task.due_override !== order?.expected ? html`<span class="postponed-badge" title="${t("postponed_to", L)}">
          <ha-icon icon="mdi:calendar-arrow-right"></ha-icon>${formatDate(task.due_override, L)}
        </span>` : nothing}
        ${renderUserBadge(task, ctx.getUserName, ctx.getPerson)}
        ${task.notify_enabled === false
          ? html`<span class="nfc-badge muted-badge" title="${t("no_notifications", L)}"><ha-icon icon="mdi:bell-off-outline"></ha-icon></span>`
          : nothing}
        ${renderMirrorBadge(task, ctx, L)}
        ${task.complete_when?.entity_id
          ? html`<span class="nfc-badge complete-when-badge" title="${completeWhenTitle(
              task.complete_when,
              entityName(ctx.hass, task.complete_when.entity_id),
              L,
              stateInWords(ctx.hass, task.complete_when.entity_id, task.complete_when.to_state),
            )}"><ha-icon icon="mdi:check-circle-outline"></ha-icon></span>`
          : nothing}
        ${quickCompleteOn(task)
          ? html`<span class="nfc-badge quick-complete-badge" title="${t("quick_complete_help", L)}"><ha-icon icon="mdi:flash-outline"></ha-icon> ${t("quick_complete_label", L)}</span>`
          : nothing}
        ${task.nfc_tag_id
          ? html`<span class="nfc-badge" title="${t("nfc_tag_id", L)}: ${task.nfc_tag_id}"><ha-icon icon="mdi:nfc-variant"></ha-icon> NFC</span>`
          : !isOperator ? html`<span class="nfc-badge unlinked" title="${t("nfc_link_hint", L)}" aria-label=${t("nfc_link_hint", L)} role="button" tabindex="0" @keydown=${clickOnActivationKey}
              @click=${() => ctx.openEdit(task)}>
              <ha-icon icon="mdi:nfc-variant"></ha-icon>
            </span>` : nothing
        }
      </div>
      <div class="task-header-actions">
        ${isInertTask(task)
          ? nothing
          : html`<ha-button appearance="accent" variant="success" @click=${() => ctx.openComplete(task)}>${t("complete", L)}</ha-button>
            ${task.allow_skip !== false
              ? html`<ha-button appearance="outlined" variant="warning" .disabled=${ctx.actionLoading} @click=${() => ctx.promptSkip()}>${t("skip", L)}</ha-button>`
              : nothing}
            ${ctx.buyPart && !isOperator
              ? html`<ha-button appearance="outlined" variant="neutral" class="part-order ${order ? "cancel" : "record"}" .disabled=${ctx.actionLoading}
                  title=${order ? orderText(order, L) : t("part_order_hint", L)} @click=${() => ctx.partOrder?.()}>${order ? t("part_order_cancel", L) : t("part_order_btn", L)}</ha-button>`
              : nothing}`}
        <div class="more-menu-wrapper">
          ${menuIsHa()
            ? renderHaMenu(html`<ha-icon-button slot="trigger" .disabled=${ctx.actionLoading} .label=${t("more_actions", L)} .path=${MORE_PATH}></ha-icon-button>`,
                taskMenuEntries(task, ctx, L))
            : html`<ha-icon-button .disabled=${ctx.actionLoading} .label=${t("more_actions", L)} .path=${MORE_PATH} @click=${() => ctx.toggleMoreMenu()}></ha-icon-button>
              ${ctx.moreMenuOpen ? renderPopupMenu(taskMenuEntries(task, ctx, L), () => ctx.closeMoreMenu()) : nothing}`}
        </div>
      </div>
    </div>
  `;
}

function renderTabBar(ctx: TaskDetailContext) {
  const L = ctx.lang;
  return tabBar([
    { key: "overview", label: t("overview", L) },
    { key: "history", label: t("history", L) },
    { key: "trace", label: t("beta_trace", L), cls: "trace-tab" },
  ], ctx.activeTab, (tab) => ctx.setActiveTab(tab));
}

/** Wrap a task-detail analysis card in a collapsible section. The section
 *  header owns the title (the wrapped card's own title is hidden via CSS —
 *  `.collapsible-body` — so it isn't shown twice). Remembered per key. */
function collapsible(key: string, titleKey: string, body: unknown, ctx: TaskDetailContext) {
  const collapsed = ctx.collapsedSections.has(key);
  return html`
    <div class="collapsible ${collapsed ? "collapsed" : ""}">
      <button class="collapsible-head" @click=${() => ctx.toggleSection(key)}
        aria-expanded=${collapsed ? "false" : "true"}>
        <ha-icon icon="${collapsed ? "mdi:chevron-right" : "mdi:chevron-down"}"></ha-icon>
        <span>${t(titleKey, ctx.lang)}</span>
      </button>
      ${collapsed ? nothing : html`<div class="collapsible-body">${body}</div>`}
    </div>
  `;
}

/** Interactive checklist (#73): steps can be ticked off DURING the cycle
 *  without completing the task — progress persists server-side (survives
 *  reloads, prefills the complete dialog) and resets when the task is
 *  completed or skipped. Only rendered when the Checklists feature is
 *  enabled and steps are set. */
/** #139: the cycle strip — every step of the phase sequence as a chip, the
 *  step currently due highlighted, each phase's last completion underneath.
 *  Operators can re-point the cursor (mis-click repair, mid-cycle adoption). */
function renderPhasesCard(task: MaintenanceTask, ctx: TaskDetailContext) {
  if (!hasPhases(task)) return nothing;
  const L = ctx.lang;
  const seq = task.phase_sequence!;
  const cursor = clampPhaseCursor(task.phase_cursor, seq.length);
  // Last completion per phase id — history is append-ordered, so walk it
  // backwards and keep the first hit.
  const lastByPhase = new Map<string, string>();
  for (let i = task.history.length - 1; i >= 0; i--) {
    const h = task.history[i];
    if (h.phase_id && h.type === "completed" && !lastByPhase.has(h.phase_id)) {
      lastByPhase.set(h.phase_id, h.timestamp);
    }
  }
  return html`
    <div class="phases-card">
      <div class="phases-card-header">
        <ha-icon icon="mdi:rotate-right"></ha-icon>
        <span>${t("phase_sequence_label", L)}</span>
      </div>
      <div class="phases-strip">
        ${seq.map((id, i) => {
          const name = task.phases?.[id]?.name || id;
          const last = lastByPhase.get(id);
          return html`
            <div class="phase-step ${i === cursor ? "current" : ""}" role=${i === cursor ? nothing : "button"} tabindex=${i === cursor ? nothing : "0"} @keydown=${clickOnActivationKey}
              title=${i === cursor ? t("phase_current", L) : t("phase_set", L)}
              @click=${() => { if (i !== cursor) ctx.setPhaseCursor(i); }}>
              <span class="phase-step-name">${i + 1}. ${name}</span>
              ${last ? html`<span class="phase-step-last">${formatDate(last, L)}</span>` : nothing}
            </div>
          `;
        })}
      </div>
    </div>
  `;
}

function renderChecklistCard(task: MaintenanceTask, ctx: TaskDetailContext) {
  if (!ctx.features.checklists) return nothing;
  // #139: a phased task shows the checklist of the phase currently due.
  const items = effectivePhase(task)?.checklist ?? (task.checklist || []);
  if (items.length === 0) return nothing;
  const L = ctx.lang;
  const progress = task.checklist_progress || {};
  const done = items.filter((item) => progress[item]).length;
  return html`
    <div class="checklist-preview-card">
      <div class="checklist-preview-header">
        <ha-icon icon="mdi:format-list-checks"></ha-icon>
        <span>${t("checklist", L)} (${done}/${items.length})</span>
      </div>
      <ol class="checklist-preview-list">
        ${items.map((item) => html`
          <li class=${progress[item] ? "checked" : ""}>
            ${checkField({ checked: !!progress[item], onChange: (e: Event) => ctx.setChecklistItem(item, (e.target as HTMLInputElement).checked) }, html`<span>${item}</span>`)}
          </li>
        `)}
      </ol>
    </div>
  `;
}

/** Task notes, task documentation URL, and (since v1.4.1) the parent object's
 *  documentation_url for quick access to the device manual without having to
 *  navigate back to the object detail. */
function renderTaskMeta(task: MaintenanceTask, ctx: TaskDetailContext) {
  const safeTaskUrl = isSafeLink(task.documentation_url)
    ? task.documentation_url : null;
  const safeObjUrl = isSafeLink(ctx.objectDocUrl) ? ctx.objectDocUrl : null;
  // Same fallback rule as the objects table: an UPLOADED manual (category
  // "manual") stands in when the object's URL field is empty.
  const manualDoc = safeObjUrl ? null : (ctx.objectManualDocs || [])[0];
  if (!task.notes && !safeTaskUrl && !safeObjUrl && !manualDoc) return nothing;
  const L = ctx.lang;
  return html`
    <div class="task-meta-card">
      ${task.notes ? html`
        <div class="task-meta-row">
          <ha-icon icon="mdi:note-text-outline"></ha-icon>
          <span class="task-meta-notes">${renderNotesMarkdown(task.notes)}</span>
        </div>
      ` : nothing}
      ${safeTaskUrl ? html`
        <div class="task-meta-row task-meta-link">
          <ha-icon icon="mdi:open-in-new"></ha-icon>
          <a href="${safeTaskUrl}" target="_blank" rel="noopener noreferrer">${t("documentation_label", L)}</a>
        </div>
      ` : nothing}
      ${safeObjUrl ? html`
        <div class="task-meta-row task-meta-link">
          <ha-icon icon="mdi:book-open-variant"></ha-icon>
          <a href="${safeObjUrl}" target="_blank" rel="noopener noreferrer">${t("documentation_url_label", L)} (${ctx.objectName})</a>
        </div>
      ` : manualDoc ? html`
        <div class="task-meta-row task-meta-link">
          <ha-icon icon="mdi:book-open-variant"></ha-icon>
          <a href="#" title=${manualDoc.title}
            @click=${(e: Event) => { e.preventDefault(); ctx.openManualDoc(manualDoc); }}
            >${t("documentation_url_label", L)} (${ctx.objectName})</a>
        </div>
      ` : nothing}
    </div>
  `;
}

/** KPI bar with 7 cards. */
function renderKPIBar(task: MaintenanceTask, ctx: TaskDetailContext) {
  const L = ctx.lang;
  // Per completion with the credits left out (#200: a sale is no job); the
  // old division where a payload predates the field.
  // No completion with a cost yet reads "—" like the area view, not "0"
  // (DRY audit 2026-10-12, FE5-A8).
  const avgCost = task.average_cost !== undefined
    ? task.average_cost
    : task.times_performed > 0 ? task.total_cost / task.times_performed : null;
  // A task due when its device says so (a due-date trigger) has no date of
  // its own: both tiles showed "—" while the trigger read "2 days" (trigger
  // check 2026-10-16). They show the device's date then, marked as such.
  const tc = task.trigger_config;
  const fromSensor = task.next_due == null && tc?.type === "due_date" && task.trigger_current_value != null;
  // The day of that instant where Home Assistant is, as every other due
  // date: shown as an instant, a viewer west of it read the day before. A
  // minute of slack for the rounded days (review 2026-12-06, M29).
  const nextDue = fromSensor
    ? ymdIn(Date.now() + (task.trigger_current_value as number) * 86_400_000 + 60_000, haTimeZone())
    : task.next_due;
  const daysUntil = fromSensor ? dueDaysOf(task.trigger_current_value as number) : task.days_until_due;
  const warnWithin = fromSensor ? (tc?.trigger_days_before ?? 0) : task.warning_days;
  const schedule = scheduleFact(task, L);
  const daysClass = daysUntil !== null && daysUntil !== undefined
    // The status caps the warning days to the interval: a weekly task just
    // done is OK, and its tile was amber (bug round 2026-12-22, H7).
    ? (daysUntil < 0 ? "overdue" : (daysUntil <= warnWithin && task.status !== "ok" ? "warning" : ""))
    : "";
  // A task its sensor makes due has no date either, but the forecast below
  // knows when the limit is reached: the two tiles read "—" above a card
  // that said "~1312 days, 27.06.2030" (prod look 2026-11-23). They show
  // the forecast then, marked as one.
  const forecastDays = nextDue == null && (task.days_until_threshold ?? 0) > 0 ? aboutDays(task.days_until_threshold) : null;

  return html`
    <div class="kpi-bar">
      <div class="kpi-card">
        <div class="kpi-label">${t("next_due", L)}</div>
        <div class="kpi-value">${nextDue ? formatDate(nextDue, L) : forecastDays !== null && task.threshold_prediction_date ? formatDate(task.threshold_prediction_date, L) : "—"}</div>
        ${fromSensor
          ? html`<div class="kpi-subtext">${t("kpi_reported_by_sensor", L)}</div>`
          : forecastDays !== null && task.threshold_prediction_date
          ? html`<div class="kpi-subtext kpi-capital">${t("cal_predicted", L)}</div>`
          : ctx.features.schedule_time && task.schedule_time
            ? html`<div class="kpi-subtext">${t("at_time", L)} ${task.schedule_time}</div>`
            : nothing}
      </div>
      <div class="kpi-card ${daysClass}">
        <div class="kpi-label">${t("days_until_due", L)}</div>
        <div class="kpi-value-large">${daysUntil !== null && daysUntil !== undefined ? daysUntil : forecastDays !== null ? `~${formatNumber(forecastDays, L)}` : "—"}</div>
        ${(daysUntil === null || daysUntil === undefined) && forecastDays !== null
          ? html`<div class="kpi-subtext kpi-capital">${t("cal_predicted", L)}</div>`
          : nothing}
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${schedule.label}</div>
        <div class="kpi-value">${schedule.value}</div>
        ${ctx.features.adaptive && task.suggested_interval && task.suggested_interval !== task.interval_days ? html`
          <div class="kpi-subtext">${t("recommended", L)}: ${task.suggested_interval}${task.interval_analysis?.confidence_interval_low != null ? ` (${task.interval_analysis.confidence_interval_low}–${task.interval_analysis.confidence_interval_high})` : ""}</div>
        ` : nothing}
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t("warning", L)}</div>
        <div class="kpi-value">${formatDayCount(task.warning_days, L)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t("last_performed", L)}</div>
        <div class="kpi-value">${task.last_performed ? formatDate(task.last_performed, L) : "—"}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t("avg_cost", L)}</div>
        <div class="kpi-value">${avgCost != null ? formatCost(avgCost, ctx.currencySymbol, L) : "—"}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t("avg_duration", L)}</div>
        <div class="kpi-value">${task.average_duration ? formatDuration(Math.round(task.average_duration), L) : "—"}</div>
      </div>
    </div>
  `;
}

function renderRecommendationCard(task: MaintenanceTask, ctx: TaskDetailContext) {
  const L = ctx.lang;

  if (!ctx.features.adaptive || !task.suggested_interval
      || task.suggested_interval === task.interval_days) {
    return nothing;
  }
  if (ctx.suggestionDismissed) return nothing;

  const suggested = task.suggested_interval;
  return html`
    <div class="recommendation-card">
      <h4>${t("suggested_interval", L)}</h4>
      ${renderRecommendationBars(
        task.interval_days, suggested,
        task.interval_confidence || "medium", L,
      )}
      <div class="recommendation-actions">
        ${ctx.isOperator
          ? nothing /* task/apply_suggestion is write tier — the server refuses a read-only member */
          : html`<ha-button appearance="filled" class="apply-suggestion"
              @click=${() => ctx.applySuggestion(suggested)}>
              ${t("apply_suggestion", L)}
            </ha-button>`}
        <ha-button appearance="plain"
          @click=${() => ctx.reanalyze()}>
          ${t("reanalyze", L)}
        </ha-button>
        <ha-button appearance="plain"
          @click=${() => ctx.dismissSuggestion()}>
          ${t("dismiss_suggestion", L)}
        </ha-button>
      </div>
    </div>
  `;
}

function renderRecentActivities(task: MaintenanceTask, ctx: TaskDetailContext) {
  const L = ctx.lang;
  // By timestamp, not array order: a backdated completion (#133) is appended
  // last but belongs further down (bug audit 2026-09-26).
  const recent = newestFirst(task.history).slice(0, 3);

  if (recent.length === 0) {
    return nothing;
  }

  // The shared history row (compact, no pencil — editing lives on the
  // History tab); the panel's history context carries the deltas, phase
  // names and the task ref for the "#8.3-2" chip.
  return html`
    <div class="recent-activities">
      <h3>${t("recent_activities", L)}</h3>
      ${recent.map((entry) => renderHistoryEntry(entry, ctx.history, { compact: true, showEdit: false }))}
      <div class="activity-show-all">
        <ha-button appearance="plain" @click=${() => ctx.setActiveTab("history")}>${t("show_all", L)} →</ha-button>
      </div>
    </div>
  `;
}

export function renderOverviewTab(task: MaintenanceTask, ctx: TaskDetailContext) {
  const L = ctx.lang;

  // Check if we have recommendation / seasonal content
  const hasRecommendation = ctx.features.adaptive && task.suggested_interval && task.suggested_interval !== task.interval_days;
  const hasSeasonal = ctx.features.seasonal && task.seasonal_factor && task.seasonal_factor !== 1.0;
  const hasLeftColumn = hasRecommendation || hasSeasonal;

  // Analysis content: Weibull/Seasonal expanded (only when data is available)
  const hasWeibullData = ctx.features.adaptive
    && task.interval_analysis?.weibull_beta != null
    && task.interval_analysis?.weibull_eta != null;
  const hasSeasonalData = ctx.features.seasonal
    && (task.seasonal_factors?.length === 12
      || task.interval_analysis?.seasonal_factors?.length === 12);

  return html`
    <div class="tab-content overview-tab">
      ${task.battery_fleet_task
        ? html`<maintenance-battery-fleet-section .hass=${ctx.hass}></maintenance-battery-fleet-section>`
        : nothing}
      ${renderKPIBar(task, ctx)}
      ${renderUpcomingTurns(task.upcoming_turns, ctx.lang, ctx.getPerson, ctx.getUserName)}
      ${renderTaskMeta(task, ctx)}
      ${task.battery_fleet_task
        ? nothing
        : html`
            ${renderDaysProgress(task, ctx.lang)}
            ${renderTriggerSection(task, ctx.sparkline)}
            ${renderPredictionSection(task, L, ctx.features)}
          `}
      <div class="two-column-layout ${hasLeftColumn ? '' : 'single-column'}">
        ${hasLeftColumn ? html`
          <div class="left-column">
            ${renderRecommendationCard(task, ctx)}
            ${renderSeasonalCardCompact(task, L, ctx.features)}
          </div>
        ` : nothing}
        <div class="right-column">
          ${renderCostDurationCard(task, L, ctx.costDurationToggle, (v) => ctx.setCostDurationToggle(v), ctx.currencySymbol)}
        </div>
      </div>
      ${hasWeibullData
        ? collapsible("weibull", "weibull_reliability_curve", renderWeibullSection(task, L), ctx)
        : nothing}
      ${hasSeasonalData
        ? collapsible("seasonal", "seasonal_chart_title", html`
            ${renderSeasonalCardExpanded(task, L)}
            ${ctx.isOperator ? nothing : html`<div class="seasonal-actions">
              <ha-button appearance="plain" @click=${() => ctx.openSeasonalOverrides(task)}>
                ${t("edit_seasonal_overrides", L)}
              </ha-button>
            </div>`}
          `, ctx)
        : nothing}
      ${renderPhasesCard(task, ctx)}
      ${renderChecklistCard(task, ctx)}
      ${renderRecentActivities(task, ctx)}
    </div>
  `;
}

function renderHistoryTab(task: MaintenanceTask, ctx: TaskDetailContext) {
  // A past completion is a completion: the server refuses it on an archived,
  // switched-off or paused task, as the header's Complete (bug audit
  // 2026-11-08, E8-5).
  return html`
    <div class="tab-content history-tab">
      ${isInertTask(task) ? nothing : html`<div class="history-add-past">
        <ha-button appearance="plain" class="history-add-past-btn" @click=${() => ctx.openComplete(task, { details: true })}>
          <ha-icon icon="mdi:calendar-plus"></ha-icon>
          ${t("history_add_past", ctx.lang)}
        </ha-button>
      </div>`}
      ${renderHistoryFilters(task, ctx.history)}
      ${renderHistoryList(task, ctx.history)}
    </div>
  `;
}

function renderTabContent(task: MaintenanceTask, ctx: TaskDetailContext) {
  switch (ctx.activeTab) {
    case "overview":
      return renderOverviewTab(task, ctx);
    case "history":
      return renderHistoryTab(task, ctx);
    case "trace":
      return html`<div class="tab-content trace-tab-content">
          <maintenance-task-trace .hass=${ctx.hass} .entryId=${ctx.entryId} .taskId=${ctx.taskId} .task=${task}
            .currencySymbol=${ctx.currencySymbol} .taskRef=${ctx.taskRef ?? null} .userName=${ctx.getUserName}></maintenance-task-trace>
        </div>`;
    default:
      return nothing;
  }
}

/** The complete task-detail view. Renders into the PANEL's shadow root (this
 *  is a render function, not a component) so the panel's dialogs and styles
 *  keep working unchanged. */
/** D#183 / #231 / #273: the lists the task goes onto while due — its own,
 *  else its object's or the default lists (named as such) unless it opted
 *  out, and the own lists of the people it is for. */
function renderMirrorBadge(task: MaintenanceTask, ctx: TaskDetailContext, L: string) {
  const own = task.mirror_todo_entities ?? [];
  const lists = mirrorListsOf(task, ctx.mirrorTodoDefault, ctx.objectMirrorLists, ctx.todoPersonLists);
  if (!lists.length) return nothing;
  const names = lists.map((eid) => entityName(ctx.hass, eid)).join(", ");
  const title = own.length ? `${t("task_mirror_todo", L)}: ${names}` : t("task_mirror_todo_default", L).replace("{lists}", names);
  return html`<span class="nfc-badge mirror-badge ${own.length ? "" : "inherited"}" title=${title}><ha-icon icon="mdi:clipboard-list-outline"></ha-icon></span>`;
}

export function renderTaskDetail(task: MaintenanceTask, ctx: TaskDetailContext) {
  return html`
    <div class="detail-section">
      ${renderTaskHeader(task, ctx)}
      ${renderTabBar(ctx)}
      ${renderTabContent(task, ctx)}
      <maintenance-task-documents
        .hass=${ctx.hass}
        .entryId=${ctx.entryId}
        .taskId=${ctx.taskId}
        .canWrite=${!ctx.isOperator}
      ></maintenance-task-documents>
    </div>
  `;
}
