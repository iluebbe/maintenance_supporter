/** Field renderers several sections of the task dialog share: the section
 *  frame, the entity-bound state pickers, the attribute dropdown, the idle
 *  rule's fields and the interval unit. */

import { html, nothing } from "lit";
import { selectField, selectIsHa } from "../helpers/select-field";
import { fieldStates, MAX_TRIGGER_STATES, stateList, statesField, type StatesValue } from "../helpers/state-list";
import { TRIGGER_IDLE_DAYS_RANGE } from "../helpers/setting-ranges";
import { t } from "../styles";
import "../components/ms-state-chips";
import type { HostOf } from "./host";

/** What this module reads and sets of the dialog. */
export type FieldsHost = HostOf<
  | "_entityPickerFallback" | "hass" | "_intervalUnit" | "_lang"
>;

/** #216: the dialog answers one question per section, in the order a task
 *  is set up — what it is (no heading; the notes, then the folded
 *  details), when it is due and may be done, what sets it off (sensor
 *  tasks only), what completing it takes, who does it, and who hears
 *  about it. A new field joins the section whose
 *  question it answers; one most tasks never need goes behind a
 *  disclosure inside it (like the adaptive scheduling and the completion
 *  action). The fields had grown in the order they were added. */
export function section(cls: string, title: string, content: unknown) {
  return html`<section class="form-section ${cls}">
    <h3 class="section-title">${title}</h3>
    ${content}
  </section>`;
}

/** State field bound to an entity (#129 follow-up): HA's state selector
 *  suggests the entity's known states instead of free text. Falls back to
 *  the plain textfield without an entity or when the pickers are broken in
 *  this context (same _entityPickerFallback flag). */
export function renderStateField(host: FieldsHost, args: {
  label: string;
  value: string;
  entityId: string;
  onInput: (v: string) => void;
}) {
  if (host._entityPickerFallback || !args.entityId) {
    return html`
      <ms-textfield
        label=${args.label}
        .value=${args.value}
        @input=${(e: Event) => args.onInput((e.target as HTMLInputElement).value)}
      ></ms-textfield>
    `;
  }
  return html`
    <ha-form
      class="state-picker-form"
      .hass=${host.hass}
      .schema=${[{ name: "s", selector: { state: { entity_id: args.entityId } } }]}
      .data=${{ s: args.value }}
      .computeLabel=${() => args.label}
      @value-changed=${(e: CustomEvent) =>
        args.onInput(((e.detail.value as { s?: string }).s || "").trim())}
    ></ha-form>
  `;
}

/** One side of a state rule, which takes one state or several (#167
 *  follow-up). `value` is the dialog's field: one state per line
 *  (helpers/state-list.ts). Bound to an entity it is Home Assistant's state
 *  picker in its multiple mode, which offers the entity's known states;
 *  without an entity, or where the pickers are broken in this context, the
 *  typed chip field (components/ms-state-chips.ts). */
export function renderStatesField(host: FieldsHost, args: {
  label: string;
  value: string;
  entityId: string;
  onInput: (v: string) => void;
}) {
  if (host._entityPickerFallback || !args.entityId) {
    return html`
      <ms-state-chips
        class="state-chips"
        .label=${args.label}
        .lang=${host._lang}
        .values=${fieldStates(args.value)}
        @states-changed=${(e: CustomEvent<{ value: string[] }>) => args.onInput(statesField(e.detail.value))}
      ></ms-state-chips>
    `;
  }
  return html`
    <ha-form
      class="state-picker-form"
      .hass=${host.hass}
      .schema=${[{ name: "s", selector: { state: { entity_id: args.entityId, multiple: true } } }]}
      .data=${{ s: fieldStates(args.value) }}
      .computeLabel=${() => args.label}
      @value-changed=${(e: CustomEvent) =>
        args.onInput(statesField(stateList((e.detail.value as { s?: StatesValue }).s).slice(0, MAX_TRIGGER_STATES)))}
    ></ha-form>
  `;
}

/** The states a runtime rule counts: the fields of From and To, but as many
 *  states as the rule names (the server has no limit for them). */
export function renderOnStatesField(host: FieldsHost, args: { value: string; entityId: string; onInput: (v: string) => void }) {
  const L = host._lang;
  if (host._entityPickerFallback || !args.entityId) {
    return html`
      <ms-state-chips
        class="state-chips on-states"
        .label=${t("runtime_on_states", L)}
        .lang=${L}
        .max=${Infinity}
        .values=${fieldStates(args.value)}
        @states-changed=${(e: CustomEvent<{ value: string[] }>) => args.onInput(statesField(e.detail.value))}
      ></ms-state-chips>
    `;
  }
  return html`
    <ha-form
      class="state-picker-form"
      .hass=${host.hass}
      .schema=${[{ name: "s", selector: { state: { entity_id: args.entityId, multiple: true } } }]}
      .data=${{ s: fieldStates(args.value) }}
      .computeLabel=${() => t("runtime_on_states", L)}
      @value-changed=${(e: CustomEvent) =>
        args.onInput(statesField((e.detail.value as { s?: StatesValue }).s))}
    ></ha-form>
  `;
}

/** Shared attribute selector: "use entity state" + suggested★ + remaining
 *  attributes (non-numeric flagged), textfield fallback when none known. */
export function renderAttributeSelect(host: FieldsHost, cfg: {
  label: string;
  value: string;
  suggested: string[];
  available: { name: string; numeric: boolean }[];
  onSelect: (value: string) => void;
}) {
  const L = host._lang;
  if (cfg.available.length > 0) {
    return html`
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${cfg.label}</label>`}
        ${selectField({ label: cfg.label, value: cfg.value, onChange: (e: Event) => cfg.onSelect((e.target as HTMLSelectElement).value) }, html`
          <option value="" ?selected=${!cfg.value}>${t("use_entity_state", L)}</option>
          ${cfg.suggested.map(
            (attr) => html`<option value=${attr} ?selected=${attr === cfg.value}>${attr} ★</option>`
          )}
          ${cfg.available
            .filter((a) => !cfg.suggested.includes(a.name))
            .map(
              (a) => html`<option value=${a.name} ?selected=${a.name === cfg.value}>${a.name}${a.numeric ? "" : " (non-numeric)"}</option>`
            )}
        `)}
      </div>
    `;
  }
  return html`
    <ms-textfield
      label="${cfg.label}"
      .value=${cfg.value}
      @input=${(e: Event) => cfg.onSelect((e.target as HTMLInputElement).value.trim())}
    ></ms-textfield>
  `;
}

/** D#275: how many quiet days, and whether quiet means no change or the
 *  entity being unavailable (kept apart: an offline device is not an
 *  idle one). */
export function renderIdleFields(
  L: string,
  days: string,
  mode: "no_change" | "unavailable",
  onChange: (patch: { idleDays?: string; idleMode?: "no_change" | "unavailable" }) => void,
) {
  return html`
    <div class="select-row idle-mode">
      ${selectIsHa() ? nothing : html`<label>${t("idle_mode", L)}</label>`}
      ${selectField({ label: t("idle_mode", L), value: mode, onChange: (e: Event) => onChange({ idleMode: (e.target as HTMLSelectElement).value === "unavailable" ? "unavailable" : "no_change" }) }, html`
        <option value="no_change" ?selected=${mode === "no_change"}>${t("idle_mode_no_change", L)}</option>
        <option value="unavailable" ?selected=${mode === "unavailable"}>${t("idle_mode_unavailable", L)}</option>
      `)}
    </div>
    <ms-textfield class="idle-days" label="${t("idle_days", L)}" type="number" step="1"
      min=${TRIGGER_IDLE_DAYS_RANGE[0]} max=${TRIGGER_IDLE_DAYS_RANGE[1]} .value=${days}
      @input=${(e: Event) => onChange({ idleDays: (e.target as HTMLInputElement).value })}></ms-textfield>
    <div class="field-help">${t(mode === "unavailable" ? "idle_help_unavailable" : "idle_help_no_change", L)}</div>
  `;
}

/** Shared interval-unit dropdown (DRY: time-based interval + sensor safety
 *  interval). Bound to _intervalUnit; options localized via unit_* keys. */
export function renderUnitSelect(host: FieldsHost) {
  const L = host._lang;
  return html`
    <div class="select-row">
      ${selectIsHa() ? nothing : html`<label>${t("interval_unit", L)}</label>`}
      ${selectField({ label: t("interval_unit", L), value: host._intervalUnit, onChange: (e: Event) => (host._intervalUnit = (e.target as HTMLSelectElement).value) }, html`
        ${["days", "weeks", "months", "years"].map(
          (u) => html`<option value=${u} ?selected=${u === host._intervalUnit}>${t("unit_" + u, L)}</option>`
        )}
      `)}
    </div>`;
}
