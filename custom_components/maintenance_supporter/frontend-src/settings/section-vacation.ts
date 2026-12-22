/** Settings: vacation mode (v1.2.0), with the tasks left out of it and the
 *  preview of what falls due. */

import { html, nothing } from "lit";
import { formatDate, t } from "../styles";
import { VACATION_BUFFER_DAYS_RANGE } from "../helpers/setting-ranges";
import { vacationPhase } from "../helpers/vacation-phase";
import { collapsible } from "../helpers/collapsible";
import { checkField } from "../helpers/check-field";
import { typed } from "../helpers/typed-value";
import type { VacationPreviewRow } from "./types";
import type { SettingsViewHost } from "./host";

type Host = Pick<SettingsViewHost, "_endVacationNow" | "_loadAllTasksForVacation" | "_loadVacationPreview" | "_previewActionComplete" | "_previewActionSkip" | "_previewBusy" | "_setVacationBuffer" | "_setVacationDate" | "_toggleVacationEnabled" | "_toggleVacationExempt" | "_vacAllTasks" | "_vacBuffer" | "_vacEnabled" | "_vacEnd" | "_vacExempt" | "_vacIsActive" | "_vacPreview" | "_vacPreviewLoaded" | "_vacPreviewLoading" | "_vacStart" | "_vacWindowEnd" | "hass">;

export function renderVacation(host: Host, L: string) {
  // The vacation card's rule, by Home Assistant's day (helpers/vacation-phase).
  const isStale = vacationPhase({ enabled: host._vacEnabled, is_active: host._vacIsActive, window_end: host._vacWindowEnd }) === "ended";
  const exemptCount = host._vacExempt.size;
  return html`
    <div class="settings-section vacation-section" data-section="vacation">
      <h3>
        ${t("vacation_title", L)}
        ${host._vacIsActive
          ? html`<span class="vac-badge active">${t("vacation_active", L)}</span>`
          : nothing}
        ${isStale
          ? html`<span class="vac-badge stale">${t("vacation_ended", L)}</span>`
          : nothing}
      </h3>
      <p class="section-desc">${t("vacation_desc", L)}</p>

      ${checkField({ cls: "vac-toggle", checked: host._vacEnabled, onChange: (e: Event) => host._toggleVacationEnabled((e.target as HTMLInputElement).checked) }, html`${t("vacation_enable", L)}`)}

      <div class="vac-grid">
        <div class="vac-field">
          <span class="filter-label">${t("vacation_start", L)}</span>
          <ms-date-field
            kind="date"
            clearable
            .hass=${host.hass}
            .lang=${L}
            .value=${host._vacStart}
            @value-changed=${(e: CustomEvent) => host._setVacationDate("start", e.detail.value as string)}
          ></ms-date-field>
        </div>
        <div class="vac-field">
          <span class="filter-label">${t("vacation_end", L)}</span>
          <ms-date-field
            kind="date"
            clearable
            .hass=${host.hass}
            .lang=${L}
            .value=${host._vacEnd}
            @value-changed=${(e: CustomEvent) => host._setVacationDate("end", e.detail.value as string)}
          ></ms-date-field>
        </div>
        <label class="vac-field">
          <span class="filter-label">${t("vacation_buffer", L)}</span>
          <input type="number" min=${VACATION_BUFFER_DAYS_RANGE[0]} max=${VACATION_BUFFER_DAYS_RANGE[1]} .value=${typed(String(host._vacBuffer))}
            @change=${(e: Event) => host._setVacationBuffer(e)} />
        </label>
      </div>

      ${collapsible({ cls: "vac-exempt-panel", header: html`
          ${t("vacation_exempt_title", L)}
          ${exemptCount > 0 ? html`<span class="section-badge">${exemptCount}</span>` : nothing}
        ` }, html`
        <p class="section-desc">${t("vacation_exempt_desc", L)}</p>
        ${host._vacAllTasks.length === 0
          ? html`<button @click=${() => host._loadAllTasksForVacation()}>${t("vacation_load_tasks", L)}</button>`
          : html`
            <div class="vac-task-list">
              ${renderVacationTaskList(host, L)}
            </div>
          `}
      `)}

      ${host._vacStart && host._vacEnd ? html`
        <div class="vac-preview-toolbar">
          <button @click=${() => host._loadVacationPreview()} ?disabled=${host._vacPreviewLoading}>
            ${host._vacPreviewLoading ? "…" : t("vacation_preview_btn", L)}
          </button>
          ${host._vacPreview.length > 0 || host._vacPreviewLoaded
            ? html`<span class="vac-preview-count" role="status">${host._vacPreview.length} ${t("vacation_preview_affected", L)}</span>`
            : nothing}
        </div>
        ${host._vacPreview.length > 0 ? renderVacationPreview(host, L) : nothing}
      ` : nothing}

      ${host._vacIsActive || isStale
        ? html`<button class="vac-end-now" @click=${() => host._endVacationNow()}>
            ${t("vacation_end_now", L)}
          </button>`
        : nothing}
    </div>
  `;
}

function renderVacationTaskList(host: Host, L: string) {
  // Group by object_name; within each object sort by task_name (alphabetical, #40-style)
  const byObj = new Map<string, typeof host._vacAllTasks>();
  for (const t of host._vacAllTasks) {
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
          ${checkField({ cls: "vac-task-row", checked: host._vacExempt.has(task.task_id), onChange: (e: Event) => host._toggleVacationExempt(task.task_id, (e.target as HTMLInputElement).checked) }, html`<span>${task.task_name}</span>`)}
        `)}
    </div>
  `);
}

/** What falls due before the departure is a group of its own, first: it
 *  is to be done before leaving. Without such a task the list stands
 *  alone, as it always did. */
function renderVacationPreview(host: Host, L: string) {
  const before = host._vacPreview.filter((row) => row.before_departure === true);
  if (!before.length) return renderVacationPreviewRows(host, host._vacPreview, L);
  const during = host._vacPreview.filter((row) => row.before_departure !== true);
  return html`
    <div class="vac-preview-group" data-group="before">${t("vacation_preview_before", L)}</div>
    ${renderVacationPreviewRows(host, before, L)}
    ${during.length
      ? html`
          <div class="vac-preview-group" data-group="during">${t("vacation_preview_during", L)}</div>
          ${renderVacationPreviewRows(host, during, L)}
        `
      : nothing}
  `;
}

function renderVacationPreviewRows(host: Host, rows: VacationPreviewRow[], L: string) {
  return html`
    <div class="vac-preview-list">
      ${rows.map((row) => {
        const eventLabel = row.events.map((e) => {
          const statusKey = `vacation_event_${e.status}`;
          return `${formatDate(e.date, L)} (${t(statusKey, L)})`;
        }).join(" · ");
        // The list as ticked, not the loaded preview's word: a tap on the
        // button changes the list, and could not be taken back here.
        const isExempt = host._vacExempt.has(row.task_id);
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
              <button .disabled=${host._previewBusy} @click=${() => host._previewActionComplete(row)}>${t("qr_action_complete", L)}</button>
              ${row.kind === "time_based" && row.allow_skip !== false
                ? html`<button .disabled=${host._previewBusy} @click=${() => host._previewActionSkip(row)}>${t("qr_action_skip", L)}</button>`
                : nothing}
              <button class=${isExempt ? "vac-notify-on" : ""}
                @click=${() => host._toggleVacationExempt(row.task_id, !isExempt)}>
                ${isExempt ? t("vacation_action_unsilence", L) : t("vacation_action_notify", L)}
              </button>
            </div>
          </div>
        `;
      })}
    </div>
  `;
}
