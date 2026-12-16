/** Task dialog: the task phases editor (#139), the definitions and the
 *  order of the cycle. */

import { html, nothing } from "lit";
import { REQUIRED_COMPLETION_KEYS, REQUIRED_COMPLETION_LABELS } from "../components/required-completion-labels";
import { checkField } from "../helpers/check-field";
import { collapsible } from "../helpers/collapsible";
import { selectField } from "../helpers/select-field";
import { PART_QTY_RANGE } from "../helpers/setting-ranges";
import { typed } from "../helpers/typed-value";
import { t } from "../styles";
import type { HostOf } from "./host";

/** What this module reads and sets of the dialog. */
export type PhasesHost = HostOf<
  | "_addPhaseDef" | "checklistsEnabled" | "parts" | "_patchPhaseDef" | "_phaseDefs" | "_phaseSeq"
  | "_phasesOpen" | "_removePhaseDef"
>;

export function renderPhasesEditor(host: PhasesHost, L: string) {
  const defName = (id: string) => host._phaseDefs.find((d) => d.id === id)?.name || id;
  return html`
    ${collapsible({ cls: "phases-section", open: host._phasesOpen, header: t("phases_section", L) }, html`
    <div class="field-help">${t("phases_hint", L)}</div>
    ${host._phaseDefs.map((d) => html`
      <div class="phase-def">
        <div class="phase-def-head">
          <ms-textfield
            label="${t("phase_name", L)}"
            .value=${d.name}
            @input=${(e: Event) => host._patchPhaseDef(d.id, { name: (e.target as HTMLInputElement).value })}
          ></ms-textfield>
          ${host.parts.length ? html`
            ${selectField({ label: t("spare_part", L), cls: "phase-part", value: d.partId, onChange: (e: Event) => {
                const partId = (e.target as HTMLSelectElement).value;
                host._patchPhaseDef(d.id, d.partQty ? { partId } : { partId, partQty: "1" });
              } }, html`
              <option value="">—</option>
              ${host.parts.map((p) => html`<option value=${p.id} ?selected=${p.id === d.partId}>${p.name}</option>`)}
            `)}
            ${d.partId ? html`
              <!-- The typed text as-is: a "|| '1'" here rewrote a cleared
                   field to 1 and the next digit gave "13" (bug audit
                   2026-09-26 #2); an empty field saves as 1. -->
              <input class="phase-qty" aria-label=${t("quantity", L)} type="number" min=${PART_QTY_RANGE[0]} step="0.01" placeholder="1" .value=${typed(d.partQty)}
                @input=${(e: Event) => host._patchPhaseDef(d.id, { partQty: (e.target as HTMLInputElement).value })} />
            ` : nothing}
          ` : nothing}
          <ha-icon-button class="phase-remove" .label=${t("remove", L)} @click=${() => host._removePhaseDef(d.id)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon>
          </ha-icon-button>
        </div>
        ${host.checklistsEnabled ? html`
          <textarea
            class="checklist-textarea phase-checklist"
            rows="2"
            placeholder="${t("checklist_placeholder", L)}"
            .value=${d.checklistText}
            @input=${(e: Event) => host._patchPhaseDef(d.id, { checklistText: (e.target as HTMLTextAreaElement).value })}
          ></textarea>
        ` : nothing}
        ${checkField({ cls: "req-option phase-req-toggle", checked: d.reqOverride, onChange: (e: Event) => host._patchPhaseDef(d.id, { reqOverride: (e.target as HTMLInputElement).checked }) }, html`<span>${t("phase_require_override", L)}</span>`)}
        ${d.reqOverride ? html`
          <div class="required-completion phase-req-fields">
            ${REQUIRED_COMPLETION_KEYS.map((field) => html`
              ${checkField({ cls: "req-option", checked: d.reqFields.includes(field), onChange: (e: Event) => {
                    const on = (e.target as HTMLInputElement).checked;
                    const next = new Set(d.reqFields);
                    if (on) next.add(field); else next.delete(field);
                    host._patchPhaseDef(d.id, { reqFields: [...next] });
                  } }, html`<span>${t(REQUIRED_COMPLETION_LABELS[field], L)}</span>`)}
            `)}
          </div>
        ` : nothing}
      </div>
    `)}
    <ha-button appearance="plain" @click=${host._addPhaseDef}>
      <ha-icon icon="mdi:plus"></ha-icon> ${t("phase_add", L)}
    </ha-button>
    ${host._phaseDefs.some((d) => d.name.trim()) ? html`
      <div class="phase-seq-label">${t("phase_sequence_label", L)}</div>
      <div class="phase-seq">
        ${host._phaseSeq.map((id, i) => html`
          <span class="phase-chip">
            ${i + 1}. ${defName(id)}
            <button class="phase-chip-x" @click=${() => {
              host._phaseSeq = host._phaseSeq.filter((_, idx) => idx !== i);
            }}>✕</button>
          </span>
        `)}
        ${selectField({ label: t("phase_sequence_add_step", L), cls: "phase-seq-add", value: "", onChange: (e: Event) => {
            const id = (e.target as HTMLSelectElement).value;
            if (id) host._phaseSeq = [...host._phaseSeq, id];
            (e.target as HTMLSelectElement).value = "";
          } }, html`
          <option value="">+ ${t("phase_sequence_add_step", L)}</option>
          ${host._phaseDefs.filter((d) => d.name.trim()).map((d) => html`<option value=${d.id}>${d.name}</option>`)}
        `)}
      </div>
    ` : nothing}
    `)}
  `;
}
