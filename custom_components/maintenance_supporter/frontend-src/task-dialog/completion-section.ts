/** Task dialog, the completion section: reading unit and slots, checklist,
 *  the parts a completion uses, required details, NFC tag, skip lock,
 *  Quick complete and "done when". The phases and the completion action
 *  are modules of their own. */

import { html, nothing } from "lit";
import { REQUIRED_COMPLETION_KEYS, REQUIRED_COMPLETION_LABELS } from "../components/required-completion-labels";
import { checkField } from "../helpers/check-field";
import { collapsible } from "../helpers/collapsible";
import { duplicateReadingSlotIds, MAX_READING_SLOTS, newReadingSlotId } from "../helpers/reading-slots";
import { selectField, selectIsHa } from "../helpers/select-field";
import { COMPLETE_WHEN_FOR_MINUTES_RANGE } from "../helpers/setting-ranges";
import { t } from "../styles";
import { renderCompletionActionsSection } from "./completion-actions";
import type { CompletionActionsHost } from "./completion-actions";
import { renderStateField, section } from "./fields";
import type { FieldsHost } from "./fields";
import { quickCompletePrefill } from "./form-state";
import type { HostOf } from "./host";
import { renderConsumesRow } from "./parts-picker";
import type { PartsPickerHost } from "./parts-picker";
import { renderPhasesEditor } from "./phases-editor";
import type { PhasesHost } from "./phases-editor";

/** What this module reads and sets of the dialog. */
export type CompletionHost = HostOf<
  | "_allowSkip" | "_askResult" | "_availableTags" | "checklistsEnabled" | "_checklistText" | "_completeWhenAnyTime"
  | "_completeWhenEntity" | "_completeWhenFor" | "_completeWhenState" | "_entityPickerFallback"
  | "_foreignOwners" | "hass" | "_isFleetTask" | "_loadTags" | "_nfcTagId" | "_onFailDue" | "_onFailPause"
  | "_onFailPauseSelf" | "parts" | "_partsLoadFailed" | "_siblingTasks"
  | "_patchReading" | "_qcCost" | "_qcDuration" | "_qcFeedback" | "_qcNotes" | "_qcValuesOpen" | "_quickOn"
  | "_readings" | "_readingsOpen" | "_readingUnit" | "_requiredCompletion" | "_requireTagScan" | "_sharedPoolsOpen"
  | "_toggleRequired" | "_type"
> & CompletionActionsHost & FieldsHost & PartsPickerHost & PhasesHost;

export function renderCompletionSection(host: CompletionHost, L: string) {
  return section("completion-section", t("task_section_completion", L), html`
        ${host._type === "reading"
          ? renderReadingFields(host, L)
          // D#313: every other kind can record a value too (the odometer at
          // a service); folded away until the task has one.
          : collapsible({ cls: "details-section readings-any-type", open: host._readingsOpen, header: t("readings_any_type", L) }, html`
              <p class="field-help">${t("readings_any_type_help", L)}</p>
              ${renderReadingFields(host, L)}
            `)}
        ${host.checklistsEnabled ? html`
          <label class="field-label" for="checklist-textarea">${t("checklist_steps_optional", L)}</label>
          <textarea
            id="checklist-textarea"
            class="checklist-textarea"
            rows="5"
            placeholder="${t("checklist_placeholder", L)}"
            .value=${host._checklistText}
            @input=${(e: Event) => (host._checklistText = (e.target as HTMLTextAreaElement).value)}
          ></textarea>
          <div class="field-help">${t("checklist_help", L)}</div>
        ` : nothing}
        ${host._partsLoadFailed
          ? html`<div class="field-help parts-load-failed">${t("parts_load_failed", L)}</div>`
          : nothing}
        ${host._isFleetTask
          ? html`<div class="field-help parts-fleet-hint">${t("task_parts_fleet_hint", L)}</div>`
          : host.parts.length || host._foreignOwners.length
          ? html`
              <div class="field">
                <label>${t("consumes_parts_label", L)}</label>
                ${host.parts.map((part) => renderConsumesRow(host, part))}
                ${host._foreignOwners.length
                  ? html`
                      ${collapsible({ cls: "shared-pools", open: host._sharedPoolsOpen, header: t("shared_parts_other_objects", L) }, html`
                        <div class="field-help">${t("shared_parts_help", L)}</div>
                        ${host._foreignOwners.map(
                          (owner) => html`
                            <div class="shared-pool-owner">${owner.name}</div>
                            ${owner.parts.map((part) =>
                              renderConsumesRow(host, part, owner.entry_id),
                            )}
                          `,
                        )}
                      `)}
                    `
                  : nothing}
              </div>
            `
          : nothing}
        <div class="field-label">${t("require_on_completion", L)}</div>
        <div class="required-completion">
          ${REQUIRED_COMPLETION_KEYS.map((field) => html`
            ${checkField({ cls: "req-option", checked: host._requiredCompletion.includes(field), onChange: (e: Event) => host._toggleRequired(field, (e.target as HTMLInputElement).checked) }, html`<span>${t(REQUIRED_COMPLETION_LABELS[field], L)}</span>`)}
          `)}
        </div>
        ${host._availableTags.length > 0
          ? html`
            <div class="select-row">
              ${selectIsHa() ? nothing : html`<label>${t("nfc_tag_id_optional", L)}</label>`}
              ${selectField({ label: t("nfc_tag_id_optional", L), value: host._nfcTagId, onChange: (e: Event) => (host._nfcTagId = (e.target as HTMLSelectElement).value) }, html`
                <option value="" ?selected=${!host._nfcTagId}>${t("no_nfc_tag", L)}</option>
                ${host._availableTags.map(
                  (tag) => html`<option value=${tag.id} ?selected=${tag.id === host._nfcTagId}>${tag.name}</option>`
                )}
              `)}
              <button type="button" class="link-button" @click=${host._loadTags}
                title="${t("nfc_tags_refresh", L)}">↻</button>
            </div>
          `
          : html`
            <ms-textfield
              label="${t("nfc_tag_id_optional", L)}"
              .value=${host._nfcTagId}
              @input=${(e: Event) => (host._nfcTagId = (e.target as HTMLInputElement).value)}
            ></ms-textfield>
            <div class="field-help">
              ${t("nfc_tags_empty_help", L)}
              <a href="/config/tags">${t("nfc_tags_open_settings", L)}</a>
              ·
              <button type="button" class="link-button" @click=${host._loadTags}>
                ${t("nfc_tags_refresh", L)}
              </button>
            </div>
          `
        }
        ${checkField({ cls: "req-option", checked: host._requireTagScan, onChange: (e: Event) => (host._requireTagScan = (e.target as HTMLInputElement).checked) }, html`<span>${t("require_tag_scan", L)}</span>`)}
        ${host._requireTagScan ? html`<div class="field-help">${t("require_tag_scan_help", L)}</div>` : nothing}
        ${checkField({ cls: "req-option", checked: !host._allowSkip, onChange: (e: Event) => (host._allowSkip = !(e.target as HTMLInputElement).checked) }, html`<span>${t("disallow_skip", L)}</span>`)}
        ${!host._allowSkip ? html`<div class="field-help">${t("disallow_skip_help", L)}</div>` : nothing}
        ${renderResultCheck(host, L)}
        ${renderQuickComplete(host, L)}
        ${renderCompleteWhen(host, L)}
        ${renderPhasesEditor(host, L)}
        ${renderCompletionActionsSection(host, L)}
  `);
}

/** The unit of a single value and the named readings. */
function renderReadingFields(host: CompletionHost, L: string) {
  return html`
    <ms-textfield
      class="reading-unit-field"
      label="${t("reading_unit_label", L)}"
      .value=${host._readingUnit}
      @input=${(e: Event) => (host._readingUnit = (e.target as HTMLInputElement).value)}
    ></ms-textfield>
    <div class="field-help">${t("reading_unit_help", L)}</div>
    ${renderReadingsEditor(host, L)}
  `;
}

export function renderReadingsEditor(host: CompletionHost, L: string) {
  const dupes = duplicateReadingSlotIds(host._readings);
  return html`
    <div class="readings-editor">
      <div class="field-label">${t("readings_section", L)}</div>
      <div class="field-help">${t("readings_hint", L)}</div>
      ${host._readings.map((s) => html`
        ${dupes.has(s.id) ? html`<div class="field-help reading-dup">${t("reading_duplicate_name", L)}</div>` : nothing}
        <div class="reading-row">
          <ms-textfield
            class="reading-name"
            label="${t("reading_name_label", L)}"
            .value=${s.name}
            @input=${(e: Event) => host._patchReading(s.id, { name: (e.target as HTMLInputElement).value })}
          ></ms-textfield>
          <ms-textfield
            class="reading-unit"
            label="${t("reading_unit_short", L)}"
            .value=${s.unit || ""}
            @input=${(e: Event) => host._patchReading(s.id, { unit: (e.target as HTMLInputElement).value })}
          ></ms-textfield>
          <ha-icon-button class="phase-remove reading-remove" .label=${t("remove", L)} @click=${() => (host._readings = host._readings.filter((x) => x.id !== s.id))}>
            <ha-icon icon="mdi:delete-outline"></ha-icon>
          </ha-icon-button>
        </div>
      `)}
      ${host._readings.length < MAX_READING_SLOTS ? html`
        <ha-button appearance="plain" class="reading-add"
          @click=${() => (host._readings = [...host._readings, { id: newReadingSlotId(), name: "", unit: host._readings.length ? host._readings[host._readings.length - 1].unit : host._readingUnit }])}>
          <ha-icon icon="mdi:plus"></ha-icon> ${t("reading_add", L)}
        </ha-button>` : nothing}
    </div>
  `;
}

/** D#321: a test or an inspection asks whether it passed. A failed result
 *  can make another task of the object due at once, and pause tasks (this
 *  one too) until that task is done: the smoke alarm that fails its test
 *  is replaced, and nobody tests or cleans it until then. */
export function renderResultCheck(host: CompletionHost, L: string) {
  const others = host._siblingTasks;
  const due = others.some((o) => o.id === host._onFailDue) ? host._onFailDue : "";
  const togglePause = (id: string, on: boolean) => {
    host._onFailPause = on ? [...host._onFailPause.filter((x) => x !== id), id] : host._onFailPause.filter((x) => x !== id);
  };
  return html`
    ${checkField({ cls: "req-option ask-result-switch", checked: host._askResult, onChange: (e: Event) => (host._askResult = (e.target as HTMLInputElement).checked) }, html`<span>${t("ask_result_label", L)}</span>`)}
    ${host._askResult
      ? html`
          <div class="field-help">${t("ask_result_help", L)}</div>
          ${others.length
            ? html`
                <div class="select-row on-fail-due">
                  ${selectIsHa() ? nothing : html`<label>${t("on_fail_label", L)}</label>`}
                  ${selectField({ label: t("on_fail_label", L), value: due, onChange: (e: Event) => (host._onFailDue = (e.target as HTMLSelectElement).value) }, html`
                    <option value="" ?selected=${!due}>${t("on_fail_none", L)}</option>
                    ${others.map((o) => html`<option value=${o.id} ?selected=${o.id === due}>${o.name}</option>`)}
                  `)}
                </div>
                ${due
                  ? html`
                      <div class="field-label">${t("on_fail_pause_label", L)}</div>
                      <div class="required-completion on-fail-pause">
                        ${checkField({ cls: "req-option on-fail-pause-self", checked: host._onFailPauseSelf, onChange: (e: Event) => (host._onFailPauseSelf = (e.target as HTMLInputElement).checked) }, html`<span>${t("on_fail_pause_self", L)}</span>`)}
                        ${others.filter((o) => o.id !== due).map((o) => html`
                          ${checkField({ cls: "req-option", checked: host._onFailPause.includes(o.id), onChange: (e: Event) => togglePause(o.id, (e.target as HTMLInputElement).checked) }, html`<span>${o.name}</span>`)}
                        `)}
                      </div>
                      <div class="field-help">${t("on_fail_help", L)}</div>
                    `
                  : nothing}
              `
            : html`<div class="field-help on-fail-no-tasks">${t("on_fail_no_tasks", L)}</div>`}
        `
      : nothing}
  `;
}

/** #233: Quick complete, the switch and its prefill. The hints say what
 *  a one-tap completion cannot answer: a required photo or a detail the
 *  prefill leaves empty (the dialog opens for it), a tag scan (only the
 *  tag or the QR code on the thing), the checklist and readings (not
 *  asked). "Who did it" needs no hint: the person tapping answers it. */
export function renderQuickComplete(host: CompletionHost, L: string) {
  const prefilled = quickCompletePrefill(host);
  const open = host._requiredCompletion.filter((field) => !prefilled[field]);
  const notAsked = !!host._checklistText.trim() || host._readings.length > 0 || !!host._readingUnit.trim();
  return html`
    ${checkField({ cls: "req-option quick-complete-switch", checked: host._quickOn, onChange: (e: Event) => (host._quickOn = (e.target as HTMLInputElement).checked) }, html`<span>${t("quick_complete_label", L)}</span>`)}
    ${host._quickOn
      ? html`
          <div class="field-help">${t("quick_complete_help", L)}</div>
          ${open.length
            ? html`<div class="field-help quick-complete-note">${t("quick_complete_needs_dialog", L)
                .replace("{fields}", open.map((field) => t(REQUIRED_COMPLETION_LABELS[field], L)).join(", "))}</div>`
            : nothing}
          ${host._requireTagScan ? html`<div class="field-help quick-complete-note">${t("quick_complete_tag_hint", L)}</div>` : nothing}
          ${notAsked ? html`<div class="field-help">${t("quick_complete_not_asked", L)}</div>` : nothing}
          ${collapsible({ cls: "ca-section quick-complete-values", open: host._qcValuesOpen, header: t("quick_complete_values", L) }, html`
            <p class="field-help">${t("quick_complete_values_help", L)}</p>
            <ms-textfield
              label="${t("quick_complete_defaults_notes", L)}"
              .value=${host._qcNotes}
              @input=${(e: Event) => { host._qcNotes = (e.target as HTMLInputElement).value; }}
            ></ms-textfield>
            <div class="qc-cost">
              <span class="qc-cost-label">${t("quick_complete_defaults_cost", L)}</span>
              <ms-cost-input .lang=${L} .value=${host._qcCost}
                @value-changed=${(e: CustomEvent<{ value: string }>) => { host._qcCost = e.detail.value; }}></ms-cost-input>
            </div>
            <ms-textfield
              label="${t("quick_complete_defaults_duration", L)}"
              type="number" min="0" step="1"
              .value=${host._qcDuration}
              @input=${(e: Event) => { host._qcDuration = (e.target as HTMLInputElement).value; }}
            ></ms-textfield>
            ${selectField({ label: t("was_maintenance_needed", L), cls: "qc-feedback", value: host._qcFeedback, onChange: (e: Event) => { host._qcFeedback = (e.target as HTMLSelectElement).value as "" | "needed" | "not_needed" | "not_sure"; } }, html`
              <option value="">${t("quick_complete_defaults_feedback_none", L)}</option>
              <option value="needed">${t("quick_complete_defaults_feedback_needed", L)}</option>
              <option value="not_needed">${t("quick_complete_defaults_feedback_not_needed", L)}</option>
              <option value="not_sure">${t("feedback_not_sure", L)}</option>
            `)}
          `)}
        `
      : nothing}
  `;
}

/** D#229: the task completes itself when one entity changes to a state
 *  while the task is due (the washer's door opens). A new entity clears
 *  the state, which belonged to the old one. D#240: also when not due
 *  (every run of the robot vacuum counts), and the state may have to hold
 *  for some minutes first. */
export function renderCompleteWhen(host: CompletionHost, L: string) {
  return html`
    <div class="field complete-when-field">
      ${host._entityPickerFallback ? html`
        <ms-textfield
          label="${t("complete_when", L)}"
          placeholder="binary_sensor.washer_door"
          .value=${host._completeWhenEntity}
          @input=${(e: Event) => (host._completeWhenEntity = (e.target as HTMLInputElement).value.trim())}
        ></ms-textfield>
      ` : html`
        <ha-form
          class="entity-picker-form"
          .hass=${host.hass}
          .schema=${[{ name: "complete_when", selector: { entity: {} } }]}
          .data=${{ complete_when: host._completeWhenEntity }}
          .computeLabel=${() => t("complete_when", L)}
          @value-changed=${(e: CustomEvent) => {
            const id = ((e.detail.value as { complete_when?: string }).complete_when || "").trim();
            if (id !== host._completeWhenEntity) host._completeWhenState = "";
            host._completeWhenEntity = id;
          }}
        ></ha-form>`}
      ${host._completeWhenEntity ? renderStateField(host, {
        label: t("complete_when_state", L),
        value: host._completeWhenState,
        entityId: host._completeWhenEntity,
        onInput: (v) => (host._completeWhenState = v),
      }) : nothing}
      ${host._completeWhenEntity ? html`
        <ms-textfield
          class="complete-when-for"
          label="${t("for_at_least_minutes", L)}"
          type="number"
          min="0"
          max=${COMPLETE_WHEN_FOR_MINUTES_RANGE[1]}
          .value=${host._completeWhenFor}
          @input=${(e: Event) => (host._completeWhenFor = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        ${checkField({ cls: "req-option complete-when-any-time", checked: host._completeWhenAnyTime, onChange: (e: Event) => (host._completeWhenAnyTime = (e.target as HTMLInputElement).checked) }, html`<span>${t("complete_when_any_time", L)}</span>`)}
      ` : nothing}
      <div class="field-help">${t("complete_when_help", L)}</div>
    </div>
  `;
}
