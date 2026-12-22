/** Task dialog, the task itself: object (new task), name, type, notes, the
 *  folded details and the enabled switch. */

import { html, nothing } from "lit";
import { checkField } from "../helpers/check-field";
import { collapsible } from "../helpers/collapsible";
import { selectField, selectIsHa } from "../helpers/select-field";
import { TASK_PRIORITIES } from "../helpers/task-choices";
import { t } from "../styles";
import type { HostOf } from "./host";
import { MAINTENANCE_TYPE_KEYS } from "./vocab";

/** What this module reads and sets of the dialog. */
export type IdentityHost = HostOf<
  | "_consumesParts" | "_consumesQtyText" | "_customIcon" | "_detailsOpen" | "_documentationUrl" | "_enabled"
  | "_entryId" | "hass" | "_labels" | "_loadForeignPools" | "_loadParts" | "_name" | "_notes"
  | "_objectChoices" | "_onFailDue" | "_onFailPause" | "_priority" | "_taskId" | "_type"
>;

export function renderIdentity(host: IdentityHost, L: string) {
  return html`
        ${host._taskId === null && host._objectChoices.length > 0 ? html`
          <div class="select-row">
            ${selectIsHa() ? nothing : html`<label>${t("object", L)}</label>`}
            ${selectField({ label: t("object", L), value: host._entryId, onChange: (e: Event) => {
                host._entryId = (e.target as HTMLSelectElement).value;
                host._consumesParts = {};
                host._consumesQtyText = {};
                // D#321: the tasks a failed result named are the other object's.
                host._onFailDue = "";
                host._onFailPause = [];
                host._loadParts();
                // The new owner drops out of the shared-pool list and the old
                // one joins it, so this has to be recomputed too (#111).
                host._loadForeignPools();
              } }, html`
              ${host._objectChoices.map(
                (o) => html`<option value=${o.entry_id} ?selected=${o.entry_id === host._entryId}>${o.name}</option>`
              )}
            `)}
          </div>
        ` : nothing}
        <ms-textfield
          label="${t("task_name", L)}"
          required
          .value=${host._name}
          @input=${(e: Event) => (host._name = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${t("maintenance_type", L)}</label>`}
          ${selectField({ label: t("maintenance_type", L), value: host._type, onChange: (e: Event) => (host._type = (e.target as HTMLSelectElement).value) }, html`
            ${MAINTENANCE_TYPE_KEYS.map(
              (key) => html`<option value=${key} ?selected=${key === host._type}>${t(key, L)}</option>`
            )}
          `)}
        </div>
        <ms-textfield
          label="${t("notes_optional", L)}"
          multiline
          .rows=${3}
          .helper=${t("notes_markdown_hint", L)}
          .value=${host._notes}
          @input=${(e: Event) => (host._notes = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        ${renderDetails(host, L)}
        ${checkField({ cls: "toggle-row", checked: host._enabled, onChange: (e: Event) => (host._enabled = (e.target as HTMLInputElement).checked) }, html`${t("task_enabled", L)}`)}
  `;
}

/** #216 follow-up: what further describes the work sits with the name, the
 *  notes first and the rarely changed rest folded below them. */
export function renderDetails(host: IdentityHost, L: string) {
  return html`
    ${collapsible({ cls: "details-section", open: host._detailsOpen, header: t("task_section_details", L) }, html`
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${t("priority", L)}</label>`}
        ${selectField({ label: t("priority", L), value: host._priority, onChange: (e: Event) => (host._priority = (e.target as HTMLSelectElement).value) }, html`
          ${TASK_PRIORITIES.map(
            (key) => html`<option value=${key} ?selected=${key === host._priority}>${t("priority_" + key, L)}</option>`
          )}
        `)}
      </div>
      <ms-textfield
        label="${t("labels", L)}"
        placeholder="${t("labels_placeholder", L)}"
        helper="${t("labels_help", L)}"
        .value=${host._labels}
        @input=${(e: Event) => (host._labels = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <ms-textfield
        label="${t("documentation_url_optional", L)}"
        .value=${host._documentationUrl}
        @input=${(e: Event) => (host._documentationUrl = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <ha-icon-picker
        .hass=${host.hass}
        label="${t("custom_icon_optional", L)}"
        .value=${host._customIcon}
        @value-changed=${(e: CustomEvent) =>
          (host._customIcon = (e.detail.value as string) || "")}
      ></ha-icon-picker>
    `)}
  `;
}
