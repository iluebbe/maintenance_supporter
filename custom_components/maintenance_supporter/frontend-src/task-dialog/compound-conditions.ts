/** Task dialog, a compound sensor rule: AND/OR and the list of conditions,
 *  each with its entities, attribute, type and per-type fields. */

import { html, nothing } from "lit";
import { checkField } from "../helpers/check-field";
import { selectField, selectIsHa } from "../helpers/select-field";
import { TRIGGER_DAYS_BEFORE_RANGE } from "../helpers/setting-ranges";
import { TRIGGER_PICKER_DOMAINS } from "../helpers/trigger-domains";
import { t } from "../styles";
import type { TriggerType } from "../types";
import { renderAttributeSelect, renderIdleFields, renderOnStatesField, renderStatesField } from "./fields";
import type { FieldsHost } from "./fields";
import type { CompoundConditionDraft } from "./form-state";
import type { HostOf } from "./host";
import { CONDITION_TYPE_KEYS, triggerTypeLabel } from "./vocab";

/** What this module reads and sets of the dialog. */
export type CompoundHost = HostOf<
  | "_addCondition" | "_compoundConditions" | "_compoundLogic" | "_conditionAttrOptions"
  | "_entityPickerFallback" | "hass" | "_lang" | "_patchCondition" | "_removeCondition"
> & FieldsHost;

/** Compound trigger editor: AND/OR logic + a list of inline conditions. */
export function renderCompoundEditor(host: CompoundHost) {
  const L = host._lang;
  return html`
    <div class="select-row">
      ${selectIsHa() ? nothing : html`<label>${t("compound_logic", L)}</label>`}
      ${selectField({ label: t("compound_logic", L), value: host._compoundLogic, onChange: (e: Event) => (host._compoundLogic = (e.target as HTMLSelectElement).value as "AND" | "OR") }, html`
        <option value="AND" ?selected=${host._compoundLogic === "AND"}>${t("compound_logic_and", L)}</option>
        <option value="OR" ?selected=${host._compoundLogic === "OR"}>${t("compound_logic_or", L)}</option>
      `)}
    </div>
    <div class="field-help">${t("compound_help", L)}</div>
    ${host._compoundConditions.length === 0
      ? html`<div class="field-help">${t("compound_no_conditions", L)}</div>`
      : host._compoundConditions.map((c, i) => renderCondition(host, c, i))}
    <button type="button" class="secondary-btn" @click=${() => host._addCondition()}>
      + ${t("compound_add_condition", L)}
    </button>
  `;
}

/** One compound condition row: entity + sub-type + type-specific params. */
export function renderCondition(host: CompoundHost, c: CompoundConditionDraft, i: number) {
  const L = host._lang;
  const num = i + 1;
  return html`
    <div class="compound-condition">
      <div class="compound-condition-head">
        <span class="compound-condition-title">${t("compound_condition", L)} ${num}</span>
        <button
          type="button"
          class="icon-btn"
          title="${t("compound_remove_condition", L)}"
          @click=${() => host._removeCondition(i)}
        >✕</button>
      </div>
      ${host._entityPickerFallback ? html`
        <ms-textfield
          label="${t("entity_id", L)} (${t("comma_separated", L)})"
          .value=${c.entityIds}
          @input=${(e: Event) => host._patchCondition(i, { entityIds: (e.target as HTMLInputElement).value })}
        ></ms-textfield>
      ` : html`
      <ha-form
        class="entity-picker-form"
        .hass=${host.hass}
        .schema=${[{
          name: "condition_entities",
          selector: { entity: { multiple: true, domain: TRIGGER_PICKER_DOMAINS } },
        }]}
        .data=${{ condition_entities: c.entityIds.split(",").map((s) => s.trim()).filter(Boolean) }}
        .computeLabel=${() => t("entity_id", L)}
        @value-changed=${(e: CustomEvent) => {
          const ids = ((e.detail.value as { condition_entities?: string[] }).condition_entities || []).filter(Boolean);
          host._patchCondition(i, { entityIds: ids.join(", ") });
        }}
      ></ha-form>`}
      ${renderConditionAttribute(host, c, i)}
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${t("trigger_type", L)}</label>`}
        ${selectField({ label: t("trigger_type", L), value: c.type, onChange: (e: Event) => host._patchCondition(i, { type: (e.target as HTMLSelectElement).value as TriggerType }) }, html`
          ${CONDITION_TYPE_KEYS.map(
            (key) => html`<option value=${key} ?selected=${key === c.type}>${triggerTypeLabel(key, L)}</option>`
          )}
        `)}
      </div>
      ${renderConditionTypeFields(host, c, i)}
    </div>
  `;
}

/** Attribute selector for one compound condition — the same live-fetched
 *  dropdown the flat editor has, keyed by the condition's first entity. */
export function renderConditionAttribute(host: CompoundHost, c: CompoundConditionDraft, i: number) {
  const firstId = c.entityIds.split(",")[0]?.trim() || "";
  const opts = firstId ? host._conditionAttrOptions[firstId] : undefined;
  return renderAttributeSelect(host, {
    label: t("attribute_optional", host._lang),
    value: c.attribute,
    suggested: opts?.suggested ?? [],
    available: opts?.available ?? [],
    onSelect: (v) => host._patchCondition(i, { attribute: v }),
  });
}

/** Type-specific inputs for a single compound condition (mirrors the flat
 *  per-type fields, bound to the condition draft). */
export function renderConditionTypeFields(host: CompoundHost, c: CompoundConditionDraft, i: number) {
  const L = host._lang;
  if (c.type === "threshold") {
    return html`
      <ms-textfield label="${t("trigger_above", L)}" type="number" .value=${c.above}
        @input=${(e: Event) => host._patchCondition(i, { above: (e.target as HTMLInputElement).value })}></ms-textfield>
      <ms-textfield label="${t("trigger_below", L)}" type="number" .value=${c.below}
        @input=${(e: Event) => host._patchCondition(i, { below: (e.target as HTMLInputElement).value })}></ms-textfield>
      <ms-textfield label="${t("trigger_equals", L)}" type="number" .value=${c.equals}
        @input=${(e: Event) => host._patchCondition(i, { equals: (e.target as HTMLInputElement).value })}></ms-textfield>
      <ms-textfield label="${t("trigger_not_equals", L)}" type="number" .value=${c.notEquals}
        @input=${(e: Event) => host._patchCondition(i, { notEquals: (e.target as HTMLInputElement).value })}></ms-textfield>
      <ms-textfield label="${t("for_minutes", L)}" type="number" .value=${c.forMinutes}
        @input=${(e: Event) => host._patchCondition(i, { forMinutes: (e.target as HTMLInputElement).value })}></ms-textfield>
    `;
  }
  if (c.type === "counter") {
    return html`
      <ms-textfield label="${t("target_value", L)}" type="number" .value=${c.targetValue}
        @input=${(e: Event) => host._patchCondition(i, { targetValue: (e.target as HTMLInputElement).value })}></ms-textfield>
      ${checkField({ checked: c.deltaMode, onChange: (e: Event) => host._patchCondition(i, { deltaMode: (e.target as HTMLInputElement).checked }) }, html`${t("delta_mode", L)}`)}
    `;
  }
  if (c.type === "state_change") {
    const condEntity = c.entityIds.split(",")[0]?.trim() || "";
    return html`
      ${renderStatesField(host, {
        label: t("from_state_optional", L),
        value: c.fromState,
        entityId: condEntity,
        onInput: (v) => host._patchCondition(i, { fromState: v }),
      })}
      ${renderStatesField(host, {
        label: t("to_state_optional", L),
        value: c.toState,
        entityId: condEntity,
        onInput: (v) => host._patchCondition(i, { toState: v }),
      })}
      <ms-textfield label="${t("target_changes", L)}" type="number" .value=${c.targetChanges}
        @input=${(e: Event) => host._patchCondition(i, { targetChanges: (e.target as HTMLInputElement).value })}></ms-textfield>
      <ms-textfield label="${t("for_minutes", L)}" type="number" .value=${c.forMinutes}
        @input=${(e: Event) => host._patchCondition(i, { forMinutes: (e.target as HTMLInputElement).value })}></ms-textfield>
    `;
  }
  if (c.type === "runtime") {
    const condEntity = c.entityIds.split(",")[0]?.trim() || "";
    return html`
      <ms-textfield label="${t("runtime_hours", L)}" type="number" .value=${c.runtimeHours}
        @input=${(e: Event) => host._patchCondition(i, { runtimeHours: (e.target as HTMLInputElement).value })}></ms-textfield>
      ${renderOnStatesField(host, {
        value: c.onStates,
        entityId: condEntity,
        onInput: (v) => host._patchCondition(i, { onStates: v }),
      })}
    `;
  }
  if (c.type === "due_date") {
    return html`
      <ms-textfield label="${t("days_before", L)}" type="number" step="1"
        min=${TRIGGER_DAYS_BEFORE_RANGE[0]} max=${TRIGGER_DAYS_BEFORE_RANGE[1]} .value=${c.daysBefore}
        @input=${(e: Event) => host._patchCondition(i, { daysBefore: (e.target as HTMLInputElement).value })}></ms-textfield>
    `;
  }
  if (c.type === "idle") {
    return renderIdleFields(L, c.idleDays, c.idleMode, (patch) => host._patchCondition(i, patch));
  }
  return nothing;
}
