/** The overview page: the KPI row, the tab bar and its Today and Tasks
 * tabs (the calendar and the settings are elements of their own). */

import { html, nothing } from "lit";
import { cache } from "lit/directives/cache.js";
import { keyed } from "lit/directives/keyed.js";
import { t, formatDueDays, formatCost } from "../styles";
import type { OverviewTab } from "../helpers/overview-tabs";
import { taskUserIds } from "../helpers/assignees";
import { completesItself } from "../helpers/completes-itself";
import { renderTaskTitle } from "../helpers/event-titles";
import type { TaskRow } from "../types";
import type { MaintenanceObjectDialog } from "../components/object-dialog";
import { renderLastDone } from "../renderers/progress";
import { renderPeopleChip, type PersonDisplay } from "../helpers/person";
import { budgetLevel } from "../helpers/budget-level";
import { isInertTask } from "../status-constants";
import { renderTabBar } from "../helpers/tab-bar";
import { type CreateMenuHost, renderGettingStartedChips, renderNewMenu } from "./create-menu";
import { type GroupsSectionHost, renderGroupsSection } from "./groups-section";
import { type HeaderHost, renderSearchButton } from "./header-view";
import { type ListToolbarHost, renderFilterPane, renderListToolbar } from "./list-toolbar";
import { renderTaskDetail, type TaskDetailHost } from "./task-detail-context";
import { isQuick, openCompleteDialogForRow, renderGroupedTasks, renderOrderButton, renderRowActions, renderTaskTable, type TaskTableHost } from "./task-table";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";
import { clickOnActivationKey } from "../helpers/keyboard";

/** What this module reads and calls on the panel. */
export type OverviewHost = Pick<
  MaintenanceSupporterPanel,
  | "embedded" | "hass" | "narrow" | "wide" | "_activeViewId" | "_budget" | "_bulk" | "_currencySymbol" | "_features"
  | "_filterByStatus" | "_filterLabel" | "_filterPaneOpen" | "_filterPlace" | "_filterPriority" | "_filterStatus"
  | "_filterUser" | "_gallery" | "_getTask" | "_groupByMode" | "_isOperator" | "_lang" | "_listRef" | "_objects"
  | "_onCalendarLlCustom" | "_onCalendarOpenTask" | "_onSettingsChanged" | "_overviewTab" | "_peopleOf"
  | "_rowsFiltered" | "_selectedEntryId" | "_selectedTaskId" | "_setOverviewTab" | "_showAllObjects" | "_showObject"
  | "_showTask" | "_splitActive" | "_stats" | "_taskRows" | "_ui" | "_userService" | "_viewEntry"
> & CreateMenuHost & GroupsSectionHost & HeaderHost & ListToolbarHost & TaskDetailHost & TaskTableHost;

export function renderOverview(host: OverviewHost) {
  const L = host._lang;
  const isAdmin = !!host.hass?.user?.is_admin;
  const s = host._stats;
  // Only true HA admins get the Settings tab: global config, feature toggles,
  // vacation and import live there and stay admin-only server-side. Operators
  // (incl. allowlisted ones with full content CRUD) and plain users can't open
  // it. The Calendar tab IS visible to everyone (read-only view).
  if (!isAdmin && host._overviewTab === "settings") {
    host._overviewTab = "dashboard";
  }
  return html`
    ${s
      ? html`
          <div class="stats-bar">
            <div class="stat-item clickable" role="button" tabindex="0" @keydown=${clickOnActivationKey}
                 @click=${() => host._showAllObjects()}
                 title=${t("show_all_objects", L)}>
              <span class="stat-value">${s.total_objects}</span>
              <span class="stat-label">${t("objects", L)}</span>
            </div>
            <div class="stat-item clickable" role="button" tabindex="0" @keydown=${clickOnActivationKey}
                 @click=${() => host._filterByStatus("")}
                 title=${t("show_all_tasks", L)}>
              <span class="stat-value">${s.total_tasks}</span>
              <span class="stat-label">${t("tasks", L)}</span>
            </div>
            <div class="stat-item clickable ${host._filterStatus === "overdue" && host._overviewTab === "dashboard" ? "active" : ""}" role="button" tabindex="0" @keydown=${clickOnActivationKey}
                 aria-pressed=${host._filterStatus === "overdue" && host._overviewTab === "dashboard" ? "true" : "false"}
                 @click=${() => host._filterByStatus("overdue")}
                 title=${t("filter_to_overdue", L)}>
              <span class="stat-value" style="color: var(--error-color)">${s.overdue}</span>
              <span class="stat-label">${t("overdue", L)}</span>
            </div>
            <div class="stat-item clickable ${host._filterStatus === "due_soon" && host._overviewTab === "dashboard" ? "active" : ""}" role="button" tabindex="0" @keydown=${clickOnActivationKey}
                 aria-pressed=${host._filterStatus === "due_soon" && host._overviewTab === "dashboard" ? "true" : "false"}
                 @click=${() => host._filterByStatus("due_soon")}
                 title=${t("filter_to_due_soon", L)}>
              <span class="stat-value" style="color: var(--warning-color)">${s.due_soon}</span>
              <span class="stat-label">${t("due_soon", L)}</span>
            </div>
            <div class="stat-item clickable ${host._filterStatus === "triggered" && host._overviewTab === "dashboard" ? "active" : ""}" role="button" tabindex="0" @keydown=${clickOnActivationKey}
                 aria-pressed=${host._filterStatus === "triggered" && host._overviewTab === "dashboard" ? "true" : "false"}
                 @click=${() => host._filterByStatus("triggered")}
                 title=${t("filter_to_triggered", L)}>
              <span class="stat-value" style="color: #ff5722">${s.triggered}</span>
              <span class="stat-label">${t("triggered", L)}</span>
            </div>
            ${host._features.budget ? renderBudgetTiles(host) : nothing}
          </div>
        `
      : nothing}
    ${renderTabBar<OverviewTab>([
      { key: "today", label: t("tab_today", L) },
      { key: "dashboard", label: t("dashboard", L) },
      { key: "calendar", label: t("tab_calendar", L) },
      isAdmin && { key: "settings", label: t("settings", L) },
    ], host._overviewTab, (tab) => host._setOverviewTab(tab), host.narrow ? nothing : renderSearchButton(host, "tab-search"))}
    ${/* Today and Tasks are kept too, so going back and forth between
         them draws neither again. The calendar and the settings are keyed
         to the visit, built afresh on every tab switch to them and on
         every return to the overview. The calendar draws the panel's
         own objects; the settings load theirs when they attach. */
    cache(host._overviewTab === "today"
      ? renderToday(host)
      : host._overviewTab === "dashboard"
      ? renderDashboard(host)
      : keyed(host._viewEntry, host._overviewTab === "calendar"
      ? html`
          <div @ll-custom=${host._onCalendarLlCustom} @maintenance-supporter-open-task=${host._onCalendarOpenTask}>
            <maintenance-supporter-calendar-card
              .hass=${host.hass}
              .objects=${host._objects}
              .stats=${host._stats}
            ></maintenance-supporter-calendar-card>
          </div>
        `
      : html`<maintenance-settings-view
          .hass=${host.hass}
          .features=${host._features}
          .budget=${host._budget}
          @settings-changed=${host._onSettingsChanged}
        ></maintenance-settings-view>`))}
  `;
}

/** Mobile-first focus list: what needs attention now, grouped by urgency. */
function renderToday(host: OverviewHost) {
  const L = host._lang;
  const rows = host._rowsFiltered(false); // excludes archived + disabled; no status filter (P5)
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
      ${renderTodaySection(host, "today_overdue", overdue, "overdue")}
      ${renderTodaySection(host, "triggered", triggered, "triggered")}
      ${renderTodaySection(host, "today_due_today", dueToday, "due_soon")}
      ${renderTodaySection(host, "today_this_week", thisWeek, "")}
    </div>
  `;
}

function renderTodaySection(host: OverviewHost, titleKey: string, rows: TaskRow[], cls: string) {
  if (rows.length === 0) return nothing;
  const L = host._lang;
  // #169: name the responsible person like the dashboard rows do — as the
  // member's avatar (initials in their colour) plus the name; narrow
  // layouts keep only the avatar. With the person filter active every
  // row belongs to the same person, so the chip would only repeat the
  // filter — leave it out then. A task shared with several people names
  // each of them (#232).
  const peopleOf = (row: TaskRow): Array<PersonDisplay | null> =>
    host._filterUser ? [] : host._peopleOf(row);
  return html`
    <div class="today-section">
      <div class="today-section-header ${cls}">
        <span>${t(titleKey, L)}</span><span class="today-badge">${rows.length}</span>
      </div>
      ${rows.map((row) => html`
        <div class="today-row" @click=${() => host._showTask(row.entry_id, row.task_id)}>
          <span class="today-dot ${row.trigger_active ? "triggered" : row.status}"></span>
          <div class="today-main">
            <div class="today-task" role="button" tabindex="0" @keydown=${clickOnActivationKey}>${host._listRef(row.entry_id, row.task_id)}${renderTaskTitle(row.task_name, row.next_event_titles, row.trigger_detail)}</div>
            <div class="today-object">
              <span class="today-object-text">${row.object_name} · ${row.days_until_due == null
                // No due date (a triggered sensor task): when it was last
                // done, like the dashboard's due column, not a bare dash.
                ? renderLastDone(row.last_performed, L) ?? "—"
                : formatDueDays(row.days_until_due, L)}</span>
              ${renderPeopleChip(peopleOf(row), "today-person")}
            </div>
          </div>
          ${renderRowActions(host, L, () => openCompleteDialogForRow(host, row), undefined, false, isQuick(host, row), completesItself(row), isInertTask(row),
            renderOrderButton(host, L, row.entry_id, host._getTask(row.entry_id, row.task_id)))}
        </div>
      `)}
    </div>
  `;
}

function renderDashboard(host: OverviewHost) {
  const s = host._stats;
  const rows = host._taskRows;
  const L = host._lang;
  const isOperator = host._isOperator;
  // v2.10.0: count archived tasks so the reveal toggle can show how many are
  // hidden (and hide itself entirely when there is nothing archived).
  const archivedCount = host._objects.reduce(
    (n, o) => n + o.tasks.filter((tk) => tk.archived).length, 0,
  );
  // The people someone can filter by: everyone a task is meant for, plus
  // the person a saved view narrows to — otherwise that view leaves the
  // select blank while it filters.
  const filterPeople = new Set<string>();
  for (const o of host._objects) {
    for (const tk of o.tasks) for (const id of taskUserIds(tk)) filterPeople.add(id);
  }
  if (host._filterUser && host._filterUser !== "current_user") filterPeople.add(host._filterUser);
  const personOptions = [...filterPeople]
    .map((id) => ({ id, name: host._userService?.getUserName(id) ?? null }))
    .filter((p) => p.name !== null || p.id === host._filterUser)
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));

  // Filters actively narrowing the list — shown on the collapsed toggle so
  // "why is my list short?" has a visible answer even with filters hidden.
  const activeFilterCount =
    (host._filterStatus ? 1 : 0) +
    (host._filterUser ? 1 : 0) +
    (host._filterLabel ? 1 : 0) +
    (host._filterPlace ? 1 : 0) +
    (host._filterPriority ? 1 : 0) +
    (host._activeViewId ? 1 : 0);

  // Filter pane open below 2200 px of panel: no empty task pane
  // beside it, the three columns left the list a third of the width and
  // names wrapped over five lines (2026-11-01). A tapped task docks again.
  const docked = !!(host._selectedEntryId && host._selectedTaskId && host._getTask(host._selectedEntryId, host._selectedTaskId));
  const showSplit = host._splitActive() && !(host._filterPaneOpen && !host.wide && !docked);
  const hints = !isOperator ? renderGettingStartedChips(host, L) : nothing;
  // A search or a filter without a hit is not an empty installation: the
  // list said "no maintenance tasks yet, create an object" above 150 tasks
  // (browser walkthrough 2026-12-12).
  const narrowedToNothing = rows.length === 0
    && (activeFilterCount > 0 || host._listSearch.trim() !== "")
    && host._objects.some((o) => o.tasks.length > 0);
  // What follows the list. Beside a docked task it stays in the list's
  // column: below both, it ended the pane's room, and the page went on
  // without the task one was reading (browser walkthrough 2026-12-12).
  const after = html`
    ${!isOperator ? renderNewMenu(host, L, !host.embedded) : nothing}

    ${host._features.groups && !isOperator ? renderGroupsSection(host) : nothing}
    ${!isOperator
      ? html`<maintenance-storage-section-card
          .hass=${host.hass}
          .objects=${host._objects}
          @open-object=${(e: CustomEvent<{ entry_id?: string }>) => {
            const eid = e.detail?.entry_id;
            if (eid) host._showObject(eid);
          }}
        ></maintenance-storage-section-card>`
      : nothing}
    ${/* Room for the floating create button under the LAST block: it was
         under the list, so at the end of the page the button lay on the
         storage card below it (prod look 2026-11-23). */
    !isOperator && !host.embedded ? html`<div class="ms-fab-space"></div>` : nothing}
  `;
  const splitShown = showSplit && rows.length > 0;
  const list = html`
    ${rows.length === 0
      ? html`
          <div class="empty-state">
            <ha-svg-icon path="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"></ha-svg-icon>
            <p>${t(narrowedToNothing ? "palette_no_results" : "no_tasks", L)}</p>
            ${!isOperator && host._objects.length === 0 ? html`
              <p class="empty-onboard-hint">${t("onboard_hint", L)}</p>
              <div class="empty-onboard-actions">
                <ha-button appearance="filled" @click=${() => host._gallery.show()}>
                  <ha-icon icon="mdi:view-grid-plus-outline"></ha-icon> ${t("templates_from", L)}
                </ha-button>
                <ha-button appearance="plain" @click=${() => host._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openCreate())}>
                  ${t("new_object", L)}
                </ha-button>
              </div>
            ` : nothing}
          </div>
        `
      : html`
          ${host._bulk.mode ? host._bulk.renderBar(rows, L) : nothing}
          ${showSplit
            ? html`
                <div class="split-layout">
                  <div class="split-list">
                    ${host._groupByMode === "none" ? renderTaskTable(host, rows) : renderGroupedTasks(host, rows, L)}
                    ${after}
                  </div>
                  <div class="split-pane">
                    ${host._selectedEntryId && host._selectedTaskId && host._getTask(host._selectedEntryId, host._selectedTaskId)
                      ? renderTaskDetail(host)
                      : html`<div class="split-pane-empty"><ha-icon icon="mdi:cursor-default-click-outline"></ha-icon><p>${t("split_select_hint", L)}</p></div>`}
                  </div>
                </div>
              `
            : host._groupByMode === "none"
            ? renderTaskTable(host, rows)
            : renderGroupedTasks(host, rows, L)}
        `}
  `;
  // Home Assistant's list page: toolbar, filter pane, create button at
  // the bottom right.
  return html`
    <div class="ms-list-layout ${host._filterPaneOpen ? "with-pane" : ""}">
      ${host._filterPaneOpen ? renderFilterPane(host, personOptions, archivedCount, isOperator, L) : nothing}
      <div class="ms-list-main">
        ${renderListToolbar(host, host._rowsFiltered(true, false).length, activeFilterCount, isOperator, L)}
        ${hints}${list}
      </div>
    </div>
    ${splitShown ? nothing : after}
  `;
}

/** Budget as KPI tiles in the stats strip (#125) — replaces the old
 *  full-width budget row. Same semantics as before, incl. #104: a budget
 *  WITHOUT a maximum still shows its plain spent total (no denominator,
 *  no bar), so "what did I spend" always has an answer. Being part of the
 *  strip, the tiles now show on every tab — budget is a global figure
 *  like the overdue count. */
function renderBudgetTiles(host: OverviewHost) {
  const b = host._budget;
  if (!b) return nothing;
  const L = host._lang;
  const cs = host._currencySymbol;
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
