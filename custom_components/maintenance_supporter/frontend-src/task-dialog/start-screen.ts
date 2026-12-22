/** Task dialog, a new task's start screen: from scratch, from a sensor,
 *  from a template's task or as a copy, with the lists to pick from. */

import { html, nothing } from "lit";
import { selectField, selectIsHa } from "../helpers/select-field";
import { formatNumber, formatRecurrence, t } from "../styles";
import type { HostOf } from "./host";

/** What this module reads and sets of the dialog. */
export type StartScreenHost = HostOf<
  | "_addTab" | "_applyCopy" | "_applyTemplateTask" | "_betaStep" | "_chooserFilter" | "_consumesParts"
  | "_consumesQtyText" | "_copyChoices" | "_entryId" | "_loadCopyChoices" | "_loadForeignPools"
  | "_loadObjectDevice" | "_loadParts" | "_loadTemplateChoices" | "_objectChoices" | "_ruleSel" | "_taskId"
  | "_templateChoices"
>;

export function renderChooser(host: StartScreenHost, L: string) {
  const item = (cls: string, icon: string, title: string, desc: string, go: () => void) => html`
    <button type="button" class="chooser-item ${cls}" @click=${go}>
      <ha-icon icon=${icon}></ha-icon>
      <span class="chooser-text">
        <span class="chooser-title">${title}</span>
        <span class="chooser-desc">${desc}</span>
      </span>
      <ha-icon icon="mdi:chevron-right"></ha-icon>
    </button>`;
  return html`
    ${renderObjectChoice(host, L)}
    <div class="chooser">
      ${item("chooser-scratch", "mdi:pencil", t("beta_new_scratch", L), t("beta_new_scratch_desc", L), () => {
        host._betaStep = "form";
        host._ruleSel = "task";
      })}
      ${item("chooser-sensor", "mdi:auto-fix", t("beta_new_from_sensor", L), t("beta_new_from_sensor_desc", L), () => {
        host._betaStep = "form";
        host._ruleSel = "add";
        host._addTab = "device";
        void host._loadObjectDevice();
      })}
      ${item("chooser-template", "mdi:text-box-outline", t("templates_from", L), t("beta_new_from_template_desc", L), () => {
        host._betaStep = "template";
        host._chooserFilter = "";
        void host._loadTemplateChoices();
      })}
      ${item("chooser-copy", "mdi:content-copy", t("beta_new_copy", L), t("beta_new_copy_desc", L), () => {
        host._betaStep = "copy";
        host._chooserFilter = "";
        void host._loadCopyChoices();
      })}
    </div>`;
}

/** The object a new task goes to, when the dialog was opened without one. */
export function renderObjectChoice(host: StartScreenHost, L: string) {
  if (host._taskId !== null || host._objectChoices.length === 0) return nothing;
  return html`
    <div class="select-row">
      ${selectIsHa() ? nothing : html`<label>${t("object", L)}</label>`}
      ${selectField({ label: t("object", L), value: host._entryId, onChange: (e: Event) => {
          host._entryId = (e.target as HTMLSelectElement).value;
          host._consumesParts = {};
          host._consumesQtyText = {};
          void host._loadParts();
          void host._loadForeignPools();
        } }, html`
        ${host._objectChoices.map((o) => html`<option value=${o.entry_id} ?selected=${o.entry_id === host._entryId}>${o.name}</option>`)}
      `)}
    </div>`;
}

export function renderSearch(host: StartScreenHost, L: string) {
  return html`<input type="search" class="chooser-search" aria-label=${t("beta_new_search", L)} placeholder=${t("beta_new_search", L)}
    .value=${host._chooserFilter} @input=${(e: Event) => { host._chooserFilter = (e.target as HTMLInputElement).value; }} />`;
}

export function renderTemplatePick(host: StartScreenHost, L: string) {
  if (host._templateChoices === null) return html`<div class="chooser-empty">…</div>`;
  const q = host._chooserFilter.trim().toLowerCase();
  const list = host._templateChoices.filter((tt) => !q || `${tt.name} ${tt.template}`.toLowerCase().includes(q)).slice(0, 200);
  return html`
    ${renderSearch(host, L)}
    <div class="chooser">
      ${list.length ? list.map((tt) => html`
        <button type="button" class="chooser-item template-task" @click=${() => host._applyTemplateTask(tt)}>
          <ha-icon icon=${tt.schedule_type === "sensor_based" ? "mdi:gauge" : "mdi:calendar-sync"}></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${tt.name}</span>
            <span class="chooser-desc">${tt.template}${tt.schedule
              ? html` · ${formatRecurrence({ schedule: tt.schedule }, L)}`
              : tt.interval_days ? html` · ${formatNumber(tt.interval_days, L)} ${t("unit_days", L)}` : nothing}</span>
          </span>
        </button>`) : html`<div class="chooser-empty">—</div>`}
    </div>`;
}

export function renderCopyPick(host: StartScreenHost, L: string) {
  if (host._copyChoices === null) return html`<div class="chooser-empty">…</div>`;
  const q = host._chooserFilter.trim().toLowerCase();
  const list = host._copyChoices.filter((c) => !q || `${c.task.name} ${c.objectName}`.toLowerCase().includes(q)).slice(0, 200);
  return html`
    ${renderSearch(host, L)}
    <div class="chooser">
      ${list.length ? list.map((c) => html`
        <button type="button" class="chooser-item copy-task" @click=${() => void host._applyCopy(c)}>
          <ha-icon icon="mdi:content-copy"></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${c.task.name}</span>
            <span class="chooser-desc">${c.objectName}${c.archived ? html` · <span class="chooser-archived">${t("archived", L)}</span>` : nothing}</span>
          </span>
        </button>`) : html`<div class="chooser-empty">—</div>`}
    </div>`;
}
