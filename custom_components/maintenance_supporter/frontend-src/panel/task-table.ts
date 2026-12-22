/** The task list of the overview: the flat table, the grouped one, their
 * rows and the row actions. Both are windowed over the scroll position;
 * the window itself is kept by panel/virtual-list-controller.ts. */

import { html, nothing, type TemplateResult } from "lit";
import { clickOnActivationKey, onActivationKey } from "../helpers/keyboard";
import { checkField } from "../helpers/check-field";
import { repeat } from "lit/directives/repeat.js";
import { guard } from "lit/directives/guard.js";
import { mdiAccountOutline, mdiCheck, mdiCheckboxBlankCircleOutline, mdiChevronDoubleDown, mdiChevronDoubleUp, mdiCircleMedium, mdiCubeOutline, mdiFolderOutline, mdiMapMarkerOutline, mdiNfcVariant, mdiSkipNext, mdiTagOutline, mdiTruckDelivery, mdiTruckDeliveryOutline } from "@mdi/js";
import { STATUS_COLORS, t, isLocaleLoaded, taskTypeLabel } from "../styles";
import { taskUserIds } from "../helpers/assignees";
import { quickCompleteOn } from "../helpers/quick-complete";
import { completesItself } from "../helpers/completes-itself";
import { cycleSpanDays, daysProgress } from "../helpers/interval";
import { renderTaskTitle, taskTitleText } from "../helpers/event-titles";
import { areaLabel, byGroupName } from "../helpers/area-history";
import type { MaintenanceTask, TaskRow } from "../types";
import { renderTriggerProgress, renderMiniSparkline, computeTrend, renderDueText } from "../renderers/progress";
import { renderPeopleChip } from "../helpers/person";
import { VIRTUAL_MIN_ROWS } from "../helpers/virtual-window";
import { statusKey, statusLabel } from "../renderers/status";
import { isInertTask } from "../status-constants";
import { buyTaskPart, orderText } from "../helpers/part-order";
import { rowKey, type SortMode } from "./types";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this module reads and calls on the panel. */
export type TaskTableHost = Pick<
  MaintenanceSupporterPanel,
  | "hass" | "narrow" | "tight" | "_actionLoading" | "_bulk" | "_collapsedGroups" | "_features" | "_getTask"
  | "_groupByMode" | "_isOperator" | "_lang" | "_listRef" | "_miniStatsData" | "_objects" | "_openCompleteDialog"
  | "_partOrderAction" | "_peopleOf"
  | "_promptSkipTask" | "_rowActionStyle" | "_rowsGeneration" | "_selectedEntryId" | "_selectedTaskId"
  | "_setSortMode" | "_showObject" | "_showTask" | "_sortMode" | "_splitActive" | "_statusBadge" | "_userService"
  | "_virt"
>;

/** The flat dashboard task table. Below VIRTUAL_MIN_ROWS every row renders
 *  directly. Above it, only the scroll window is in the DOM, on phones
 *  too: they were left out while the window assumed one row height, and
 *  since rows are measured one by one (RowHeights) nothing keeps them out.
 *  A 160-task phone list drew every row, ~6,000 elements, on each return
 *  to it (perf 2026-11-02). Two grid-spanning
 *  spacers keep the scrollbar honest, and a hidden "sizer" row pins the
 *  content-sized badge column to the widest badge set across ALL rows so
 *  the shared subgrid tracks can't jitter as rows enter/leave the window. */
export function renderTaskTable(host: TaskTableHost, rows: TaskRow[]) {
  const bulkCls = host._bulk.mode ? " bulk" : "";
  host._virt.totalRows = rows.length;
  if (rows.length < VIRTUAL_MIN_ROWS) {
    host._virt.renderedSig = "";
    return html`
      <div class="task-table${bulkCls}">
        ${renderTaskHead(host)}
        ${renderRows(host, rows)}
      </div>
    `;
  }
  const total = rows.length;
  const keys = rows.map(rowKey);
  // A new list (filter, sort, data) may need its own few passes to settle.
  if (keys.length !== host._virt.keys.length || keys.some((k, i) => k !== host._virt.keys[i])) {
    host._virt.passes = 0;
  }
  host._virt.keys = keys;
  const offsets = host._virt.heights.offsets(keys);
  let start = Math.max(0, Math.min(host._virt.start, total));
  let end = host._virt.end > 0 ? Math.min(host._virt.end, total) : Math.min(total, 40);
  if (end < start) { start = 0; end = Math.min(total, 40); }
  host._virt.renderedStart = start;
  host._virt.renderedSig = `${host._rowsGeneration}:${start}:${end}:${total}`;
  const padTop = offsets[start];
  const padBottom = offsets[total] - offsets[end];
  return html`
    <div class="task-table${bulkCls} virtual">
      ${renderTaskHead(host)}
      ${renderVirtSizerRow(host, rows)}
      ${padTop > 0 ? html`<div class="virt-spacer" style="height:${padTop}px"></div>` : nothing}
      ${renderRows(host, rows.slice(start, end))}
      ${padBottom > 0 ? html`<div class="virt-spacer" style="height:${padBottom}px"></div>` : nothing}
    </div>
  `;
}

/** The list's header row, as Home Assistant's tables have one: the
 *  columns named, the ones the list can sort by sort on a tap (the active
 *  one with HA's arrow). In the same subgrid as the rows, so it lines up. */
function renderTaskHead(host: TaskTableHost) {
  if (host.narrow || host.tight) return nothing;
  const L = host._lang;
  const th = (label: string, cls: string, sort?: SortMode) => sort
    ? html`<button class="th ${cls} sortable ${host._sortMode === sort ? "active" : ""}" type="button" role="columnheader"
        aria-sort=${host._sortMode === sort ? "ascending" : "none"} @click=${() => host._setSortMode(sort)}>
        ${host._sortMode === sort ? html`<ha-icon icon="mdi:arrow-up"></ha-icon>` : nothing}<span>${label}</span></button>`
    : html`<span class="th ${cls}" role="columnheader">${label}</span>`;
  return html`
    <div class="task-head" role="row">
      ${host._bulk.mode ? html`<span></span>` : nothing}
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
function renderVirtSizerRow(host: TaskTableHost, rows: TaskRow[]) {
  const L = host._lang;
  const oneLine = !host.narrow && !host.tight;
  let widest = "";
  let widestType = "";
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
  let anyOrder = false;
  const buyRows = buyReminderKeys(host);
  for (const r of rows) {
    const label = statusLabel(statusKey(r), L);
    if (label.length > widest.length) widest = label;
    const type = taskTypeLabel(r.type, L);
    if (type.length > widestType.length) widestType = type;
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
      if (buyRows.has(rowKey(r))) anyOrder = true;
    }
  }
  const noop = () => undefined;
  return html`
    <div class="task-row virt-sizer" aria-hidden="true">
      ${host._bulk.mode ? html`<span></span>` : nothing}
      <span class="cell-badges">
        <span class="status-badge"><ha-svg-icon .path=${mdiCircleMedium}></ha-svg-icon><span class="status-label">${widest}</span></span>
        ${anyDisabled ? html`<span class="badge-disabled">${t("disabled", L)}</span>` : nothing}
        ${anyNfc ? html`<span class="nfc-badge"><ha-svg-icon .path=${mdiNfcVariant}></ha-svg-icon></span>` : nothing}
        ${anyPriority ? html`<span class="priority-badge"><ha-svg-icon .path=${mdiChevronDoubleUp}></ha-svg-icon></span>` : nothing}
      </span>
      ${oneLine
        ? html`<span class="cell object-name">${longestObject}</span>
            <span class="cell task-name virt-names">${longest.map(({ row }) => html`<span>${host._listRef(row.entry_id, row.task_id)}${renderTaskTitle(row.task_name, row.next_event_titles, row.trigger_detail)}</span>`)}</span>`
        : html`<span></span><span></span>`}
      <span></span><span class="cell type">${widestType}</span><span></span>
      <span class="row-actions virt-actions">
        ${anyPlain ? renderRowActions(host, L, noop, noop, anySkip, false, false, false, anyOrder ? orderButton(L, false, "", true, noop) : nothing) : nothing}
        ${anySelf ? renderRowActions(host, L, noop, noop, false, false, true) : nothing}
      </span>
    </div>
  `;
}

export function renderGroupedTasks(host: TaskTableHost, rows: TaskRow[], L: string) {
  const groups = new Map<string, TaskRow[]>();
  // What belongs nowhere goes to the bottom, under the name its grouping gives it.
  const noneLabel = t(host._groupByMode === "area" ? "no_area" : "unassigned", L);
  for (const row of rows) {
    let keys: string[] = [];
    if (host._groupByMode === "area") {
      keys = [areaLabel(row.area_id, host.hass?.areas, noneLabel)];
    } else if (host._groupByMode === "user") {
      // A shared task with nobody responsible is listed under each of its
      // people, as the person filter lists it (D#110).
      const names = taskUserIds(row).map((id) => host._userService?.getUserName(id)).filter((n): n is string => !!n);
      keys = names.length > 0 ? [...new Set(names)] : [noneLabel];
    } else if (host._groupByMode === "group") {
      keys = row.group_names.length > 0 ? row.group_names : [noneLabel];
    } else if (host._groupByMode === "object") {
      // #150(3): group the dashboard by the owning object/device.
      keys = [row.object_name];
    }
    for (const k of keys) {
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(row);
    }
  }
  const sorted = [...groups.entries()].sort(byGroupName(noneLabel));
  const icon = host._groupByMode === "area" ? mdiMapMarkerOutline
    : host._groupByMode === "group" ? mdiFolderOutline
    : host._groupByMode === "object" ? mdiCubeOutline
    : mdiAccountOutline;
  // Windowed like the flat table once the open sections hold
  // VIRTUAL_MIN_ROWS rows. Every section card and its header stay (a few
  // dozen, and their own heights keep every position honest); only the
  // rows inside each card are cut to the scroll window, spacers above and
  // below them. A 160-task list grouped by area drew every row on each
  // return to it (perf 2026-11-02).
  const openRows = sorted.reduce((n, [key, r]) => n + (host._collapsedGroups.has(key) ? 0 : r.length), 0);
  const virtual = openRows >= VIRTUAL_MIN_ROWS;
  host._virt.groups = virtual ? sorted.map(([key, r]) => ({ key, keys: host._collapsedGroups.has(key) ? [] : r.map(rowKey) })) : [];
  const sig = host._virt.groups.map((g) => `${g.key}\u0001${g.keys.join("\u0002")}`).join("\u0003");
  // A new list (filter, sort, data) may need its own few passes to settle.
  if (sig !== host._virt.groupSig) host._virt.passes = 0;
  host._virt.groupSig = sig;
  // Until a pass has measured a section, the first 40 rows from the top.
  let budget = 40;
  host._virt.groupDrawn = host._virt.groups.map((g) => {
    const n = g.keys.length;
    const asked = host._virt.groupWin.get(g.key);
    if (asked) {
      const start = Math.min(asked[0], n);
      return [start, Math.max(start, Math.min(asked[1], n))] as const;
    }
    const end = Math.min(n, budget);
    budget -= end;
    return [0, end] as const;
  });
  host._virt.renderedSig = virtual ? `${host._rowsGeneration}:g:${host._virt.groupDrawn.map((w) => w.join("-")).join(",")}` : "";
  // ONE grid owns the column tracks for every section (each section card
  // and its row block are column subgrids), so the badge/object/name
  // columns line up across sections no matter which badges a section
  // carries — per-section tables started the task name up to 60px apart
  // ("OK"-only vs overdue+ok sections). A <details> can't sit in that
  // chain (Chrome's ::details-content box breaks subgrid), hence the
  // div-based disclosure with its own collapsed state.
  return html`
    <div class="task-table grouped${host._bulk.mode ? " bulk" : ""}${virtual ? " virtual" : ""}${host._groupByMode === "object" ? " no-object" : ""}">
      ${renderTaskHead(host)}
      ${virtual ? renderVirtSizerRow(host, rows) : nothing}
      ${sorted.map(([key, taskRows], i) => {
        const open = !host._collapsedGroups.has(key);
        return html`
          <div class="group-section" ?open=${open}>
            <div
              class="group-section-header"
              role="button"
              tabindex="0"
              aria-expanded=${open ? "true" : "false"}
              @click=${() => toggleGroup(host, key)}
              @keydown=${onActivationKey(() => toggleGroup(host, key))}
            >
              <ha-svg-icon .path=${icon}></ha-svg-icon>
              <span>${key}</span>
              <span class="group-section-count">(${taskRows.length})</span>
            </div>
            ${open
              ? html`<div class="group-rows">${virtual
                  ? renderGroupWindow(host, host._virt.groups[i].keys, host._virt.groupDrawn[i], taskRows)
                  : renderRows(host, taskRows)}</div>`
              : nothing}
          </div>
        `;
      })}
    </div>
  `;
}

/** One section's drawn rows, between spacers that stand for the rest. */
function renderGroupWindow(host: TaskTableHost, keys: string[], [start, end]: readonly [number, number], rows: TaskRow[]) {
  const offsets = host._virt.groupHeights.offsets(keys);
  const padTop = offsets[start];
  const padBottom = offsets[keys.length] - offsets[end];
  return html`
    ${padTop > 0 ? html`<div class="virt-spacer" style="height:${padTop}px"></div>` : nothing}
    ${renderRows(host, rows.slice(start, end))}
    ${padBottom > 0 ? html`<div class="virt-spacer" style="height:${padBottom}px"></div>` : nothing}
  `;
}

function toggleGroup(host: TaskTableHost, key: string): void {
  const next = new Set(host._collapsedGroups);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  host._collapsedGroups = next;
}

/** The task rows, each bound to its task (keyed) and drawn again only
 *  when the row or what every row reads changed: a scroll step draws just
 *  the rows it brings in (perf 2026-11-02). */
function renderRows(host: TaskTableHost, rows: TaskRow[]) {
  // The selection marks a row in the split view only: a task opened as a
  // page and left again redrew every row of the kept list on the way back.
  const split = host._splitActive();
  const deps = [
    host._lang, isLocaleLoaded(host._lang), host.hass?.locale, host._bulk.mode, host._bulk.selected,
    split && host._selectedEntryId, split && host._selectedTaskId,
    split, host._miniStatsData, host._actionLoading, host._rowActionStyle, host.narrow, host.tight,
  ];
  return repeat(rows, rowKey, (row) => guard([row, ...deps], () => renderOverviewRow(host, row)));
}

function renderOverviewRow(host: TaskTableHost, row: TaskRow) {
  const L = host._lang;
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

  const areaName = row.area_id ? host.hass?.areas?.[row.area_id]?.name : null;
  const people = host._peopleOf(row).filter((p) => p !== null);
  const hasSub = row.group_names.length > 0 || areaName || people.length > 0;

  const bulkSelected = host._bulk.mode && host._bulk.selected.has(host._bulk.key(row));
  // The whole row opens the task, as on the Today tab (a click between the
  // cells did nothing); while selecting it ticks the row, as a card does on
  // the objects page. By keyboard the task's name is the way in (its key
  // press clicks the row), or the row's checkbox while selecting.
  const open = () => (host._bulk.mode ? host._bulk.toggleRow(row) : host._showTask(row.entry_id, row.task_id));
  return html`
    <div @click=${open} class="task-row${!row.enabled ? ' task-disabled' : ''}${bulkSelected ? ' bulk-selected' : ''}${host._splitActive() && row.entry_id === host._selectedEntryId && row.task_id === host._selectedTaskId ? ' selected' : ''}">
      ${host._bulk.mode ? html`
        <span class="cell bulk-check" @click=${(e: Event) => e.stopPropagation()}>
          ${checkField({ checked: bulkSelected, title: row.task_name, onChange: () => host._bulk.toggleRow(row) }, nothing)}
        </span>
      ` : nothing}
      <span class="cell-badges">
        ${host._statusBadge(row)}
        ${!row.enabled ? html`<span class="badge-disabled">${t("disabled", L)}</span>` : nothing}
        ${row.nfc_tag_id ? html`<span class="nfc-badge" title="${t("nfc_linked", L)}"><ha-svg-icon .path=${mdiNfcVariant}></ha-svg-icon></span>` : nothing}
        ${row.priority === "high" ? html`<span class="priority-badge priority-high" title="${t("priority_high", L)}"><ha-svg-icon .path=${mdiChevronDoubleUp}></ha-svg-icon></span>` : nothing}
        ${row.priority === "low" ? html`<span class="priority-badge priority-low" title="${t("priority_low", L)}"><ha-svg-icon .path=${mdiChevronDoubleDown}></ha-svg-icon></span>` : nothing}
      </span>
      <span class="row-head">
        <span class="cell object-name" @click=${(e: Event) => { if (host._bulk.mode) return; e.stopPropagation(); host._showObject(row.entry_id); }}>${row.object_name}</span>
        <span class="cell task-name" role=${host._bulk.mode ? nothing : "button"} tabindex=${host._bulk.mode ? nothing : "0"} @keydown=${clickOnActivationKey}>${host._listRef(row.entry_id, row.task_id)}${renderTaskTitle(row.task_name, row.next_event_titles, row.trigger_detail)}</span>
      </span>
      <span class="task-sub${hasSub ? '' : ' task-sub-empty'}">
        ${row.group_names.length > 0 ? html`
          <span class="sub-chip" title="${t("groups", L)}: ${row.group_names.join(", ")}">
            <ha-svg-icon .path=${mdiFolderOutline}></ha-svg-icon><span class="chip-text">${row.group_names.join(", ")}</span>
          </span>` : nothing}
        ${areaName ? html`
          <span class="sub-chip" title=${areaName}>
            <ha-svg-icon .path=${mdiMapMarkerOutline}></ha-svg-icon><span class="chip-text">${areaName}</span>
          </span>` : nothing}
        ${renderPeopleChip(people, "sub-chip")}
        ${(row.labels || []).map((label) => html`
          <span class="sub-chip label-chip" title="${t("labels", L)}: ${label}">
            <ha-svg-icon .path=${mdiTagOutline}></ha-svg-icon><span class="chip-text">${label}</span>
          </span>`)}
      </span>
      <span class="cell type">${taskTypeLabel(row.type, L)}</span>
      <span class="due-cell">
        ${renderDueText(row.days_until_due, row.last_performed, L)}
        ${hasDaysBar
          ? html`<div class="days-bar"><div class="days-bar-fill${daysOverflow ? " overflow" : ""}" style="width:${pct}%;background:${barColor}"></div></div>`
          : nothing}
        ${row.trigger_config
          ? renderTriggerProgress(row, { trend: computeTrend(row, host._miniStatsData), lang: L })
          : !hasDaysBar && row.trigger_active
          ? html`<span style="color:var(--maint-triggered-color);font-weight:600">⚡</span>`
          : nothing}
        ${renderMiniSparkline(row, host._miniStatsData, host._lang)}
      </span>
      ${renderRowActions(host, L, () => openCompleteDialogForRow(host, row), () => host._promptSkipTask(row.entry_id, row.task_id), row.allow_skip, isQuick(host, row), completesItself(row), isInertTask(row),
        renderOrderButton(host, L, row.entry_id, host._getTask(row.entry_id, row.task_id)))}
    </div>
  `;
}

/** A row's Complete (+ Skip) as HA buttons (#145): accent/success and
 *  outlined warning, the task page's pair, with their words, or for
 *  "buttons_compact" where the row is narrow as round ones without text.
 *  `quick` (#233): the task completes in one tap, and the round form shows
 *  an open circle to tick off (the to-do idiom) instead of a check that
 *  reads as done already. `selfCompleting` (D#250): only its sensor
 *  completes the task now, and the row says so instead
 *  (helpers/completes-itself); its page still has Complete. `inert`:
 *  archived, switched off or paused, the server refuses both, and the row's
 *  badges already say why (the card's isInertTask rule). `order` (#323):
 *  a buy reminder's order button (renderOrderButton). It leads, so
 *  Complete and Skip stand where they stand in every other row. */
export function renderRowActions(host: TaskTableHost, L: string, onComplete: () => void, onSkip?: () => void, allowSkip = true, quick = false, selfCompleting = false, inert = false, order: TemplateResult | typeof nothing = nothing): TemplateResult {
  if (inert) return html`<span class="row-actions"></span>`;
  // The row opens the task on a click: what lands between the buttons, or on
  // a disabled one, must not.
  const stop = (e: Event) => e.stopPropagation();
  if (selfCompleting) {
    return html`<span class="row-actions"><span class="self-completing" title=${t("completes_itself_help", L)}>${t("completes_itself", L)}</span></span>`;
  }
  const completeTitle = quick ? t("qr_action_quick_complete", L) : t("complete", L);
  if (host._rowActionStyle !== "buttons" && (host.narrow || host.tight)) {
    // Skip wears HA's warning variant on every surface, so the colour reads
    // the same whether or not the word is there (#150).
    return html`
      <span class="row-actions as-buttons compact" @click=${stop}>
        ${order}
        <ha-button size="small" appearance="accent" variant="success" title="${completeTitle}" aria-label="${completeTitle}" @click=${() => onComplete()}>
          <ha-svg-icon .path=${quick ? mdiCheckboxBlankCircleOutline : mdiCheck}></ha-svg-icon>
        </ha-button>
        ${allowSkip ? html`
          <ha-button size="small" appearance="outlined" variant="warning" title="${t("skip", L)}" aria-label="${t("skip", L)}" ?disabled=${host._actionLoading} @click=${() => onSkip?.()}>
            <ha-svg-icon .path=${mdiSkipNext}></ha-svg-icon>
          </ha-button>` : nothing}
      </span>`;
  }
  return html`
    <span class="row-actions as-buttons" @click=${stop}>
      ${order}
      <ha-button size="small" appearance="accent" variant="success" title="${completeTitle}" @click=${() => onComplete()}>
        <ha-svg-icon slot="start" .path=${mdiCheck}></ha-svg-icon>${t("complete", L)}
      </ha-button>
      ${allowSkip ? html`
        <ha-button size="small" appearance="outlined" variant="warning" title="${t("skip", L)}" ?disabled=${host._actionLoading} @click=${() => onSkip?.()}>
          <ha-svg-icon slot="start" .path=${mdiSkipNext}></ha-svg-icon>${t("skip", L)}
        </ha-button>` : nothing}
    </span>`;
}

/** The keys (rowKey) of the buy reminders a writer can record an order on. */
function buyReminderKeys(host: Pick<TaskTableHost, "_isOperator" | "_objects">): Set<string> {
  const keys = new Set<string>();
  if (host._isOperator) return keys;
  for (const obj of host._objects) {
    if (!obj.parts?.length) continue;
    for (const task of obj.tasks) {
      if (buyTaskPart([obj], obj.entry_id, task)) keys.add(rowKey({ entry_id: obj.entry_id, task_id: task.id }));
    }
  }
  return keys;
}

function orderButton(L: string, onOrder: boolean, said: string, disabled: boolean, onClick: () => void): TemplateResult {
  const word = onOrder ? t("part_order_cancel", L) : t("part_order_btn", L);
  const label = onOrder ? `${word} (${said})` : word;
  return html`
    <ha-button size="small" appearance=${onOrder ? "filled" : "outlined"} variant="neutral" class="row-order ${onOrder ? "on-order" : ""}"
      title=${label} aria-label=${label} ?disabled=${disabled} @click=${() => onClick()}>
      <span class="order-face"><ha-svg-icon .path=${onOrder ? mdiTruckDelivery : mdiTruckDeliveryOutline}></ha-svg-icon><span class="order-word">${word}</span></span>
    </ha-button>`;
}

/** #323: the row of a buy reminder records the order of its part. A glyph
 *  before Complete and Skip: a third word there would take the room of the
 *  task's name in every row of the list (where the buttons stack, on a
 *  phone, it has its word and goes below them). *Ordered...* opens the shelf's small form in a
 *  dialog; while something is on order the glyph is filled and takes the
 *  order back, after a question. For who may write only, as on the shelf. */
export function renderOrderButton(
  host: Pick<TaskTableHost, "_actionLoading" | "_isOperator" | "_objects" | "_partOrderAction">,
  L: string,
  entryId: string,
  task: Pick<MaintenanceTask, "id" | "part_ref"> | null | undefined,
): TemplateResult | typeof nothing {
  if (host._isOperator || !task) return nothing;
  const part = buyTaskPart(host._objects, entryId, task);
  if (!part) return nothing;
  const order = part.on_order ?? null;
  return orderButton(L, !!order, order ? orderText(order, L) : "", host._actionLoading, () => { void host._partOrderAction(entryId, task.id, true); });
}

/** #233: does the row's task complete in one tap? */
export function isQuick(host: TaskTableHost, row: TaskRow): boolean {
  return quickCompleteOn(host._getTask(row.entry_id, row.task_id));
}

export function openCompleteDialogForRow(host: TaskTableHost, row: TaskRow): void {
  const obj = host._objects.find(o => o.entry_id === row.entry_id);
  const task = obj?.tasks.find(t => t.id === row.task_id);
  host._openCompleteDialog(
    row.entry_id, row.task_id, row.task_name,
    host._features.checklists ? task?.checklist : undefined,
    host._features.adaptive && !!task?.adaptive_config?.enabled
  );
}
