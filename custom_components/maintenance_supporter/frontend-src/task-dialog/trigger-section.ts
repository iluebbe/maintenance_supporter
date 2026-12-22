/** Task dialog, the sensor rule section: the rule type, its entities and
 *  per-type fields, the live hint, what happens when the rule ends, "Show
 *  with the task", the safety interval and the environmental sensor. A
 *  compound rule's conditions are compound-conditions.ts. */

import { html, nothing } from "lit";
import { checkField } from "../helpers/check-field";
import { selectField, selectIsHa } from "../helpers/select-field";
import { TRIGGER_DAYS_BEFORE_RANGE, TRIGGER_FOR_MINUTES_RANGE, TRIGGER_TARGET_CHANGES_RANGE } from "../helpers/setting-ranges";
import { ENVIRONMENTAL_PICKER_DOMAINS, TRIGGER_PICKER_DOMAINS } from "../helpers/trigger-domains";
import { fieldStates } from "../helpers/state-list";
import { sensorStartingDue, watchedValue } from "../helpers/state-rule-start";
import { stateInWords } from "../helpers/state-text";
import { entityName } from "../helpers/trigger-entities";
import { countText, ellipsize, formatDate, formatHold, formatNumber, formatOrList, t, withUnit } from "../styles";
import type { TriggerType } from "../types";
import { renderCompoundEditor } from "./compound-conditions";
import type { CompoundHost } from "./compound-conditions";
import { renderAttributeSelect, renderIdleFields, renderOnStatesField, renderStatesField, renderUnitSelect, section } from "./fields";
import type { FieldsHost } from "./fields";
import { endsByItself, ruleIsStateLatch, thresholdLimitsOverlap } from "./form-state";
import type { HostOf } from "./host";
import { TRIGGER_TYPE_KEYS_WITH_COMPOUND, triggerTypeLabel } from "./vocab";

/** What this module reads and sets of the dialog. */
export type TriggerHost = HostOf<
  | "_autoCompleteOnRecovery" | "_availableAttributes" | "_betaStep" | "_compoundConditions"
  | "_conditionAttrOptions" | "_dropSeededInterval" | "_entityPickerFallback" | "_environmentalAttribute" | "_environmentalEntity"
  | "environmentalFeature" | "_environmentalInitial" | "_fetchEntityAttributes" | "hass" | "_holdUntilDone"
  | "_intervalDays" | "_lang" | "_liveBaselineValue" | "_open" | "_openedRule" | "_ruleSel" | "_scheduleType"
  | "_seedUpdateRule" | "_suggestedAttributes" | "_taskId" | "_templateError" | "_triggerAbove" | "_triggerAttribute"
  | "_triggerBaselineValue" | "_triggerBelow" | "_triggerCombinator" | "_triggerDaysBefore"
  | "_triggerDeltaMode" | "_triggerDetailAttribute" | "_triggerEntityId" | "_triggerEntityIds"
  | "_triggerEntityLogic" | "_triggerEquals" | "_triggerForMinutes" | "_triggerFromState"
  | "_triggerIdleDays" | "_triggerIdleMode" | "_triggerNotEquals" | "_triggerOnStates"
  | "_triggerRuntimeHours" | "_triggerRuntimeMaxSession" | "_triggerTargetChanges" | "_triggerTargetValue"
  | "_triggerTemplate" | "_triggerToState" | "_triggerType"
> & CompoundHost & FieldsHost;

/** The example under a template rule's field (also the config flow's:
 *  config_flow_trigger.TEMPLATE_RULE_EXAMPLE). */
export const TEMPLATE_RULE_EXAMPLE = "{{ states('sensor.filter_hours') | float(0) > 500 }}";

/** #228: an attribute's value as a short preview for the Show-with-the-task
 *  choices ("Trulicity: 3 left"); the server formats the real detail. */
function attributePreview(value: unknown): string {
  const text = Array.isArray(value)
    ? value.filter((v) => v !== null && v !== undefined && v !== "").join(", ")
    : value !== null && typeof value === "object" ? "" : value === undefined || value === null ? "" : String(value);
  return ellipsize(text);
}

/** The watched entities "Show with the task" offers attributes of: every
 *  condition's for a compound trigger. */
function detailAttributeEntities(host: TriggerHost): string[] {
  // A template rule watches no entity (the form may still hold those of
  // the type it was switched from).
  if (host._triggerType === "template") return [];
  return host._triggerType === "compound"
    ? host._compoundConditions.flatMap((c) => c.entityIds.split(",").map((s) => s.trim()).filter(Boolean))
    : (host._triggerEntityIds.length ? host._triggerEntityIds : [host._triggerEntityId]).filter(Boolean);
}

/** The entities whose attributes the trigger section offers while it is on
 *  screen, in the order it shows them: each compound condition's first
 *  entity, the watched entities of "Show with the task", the environmental
 *  sensor. The dialog asks for their attributes when this list changes
 *  (willUpdate); rendering only reads what has arrived. Mirrors the
 *  conditions under which renderTriggerSection shows each field. */
export function shownAttributeEntities(host: TriggerHost): string[] {
  if (!host._open || host._betaStep !== "form" || host._ruleSel !== "trigger" || host._scheduleType !== "sensor_based") return [];
  const ids: string[] = [];
  if (host._triggerType === "compound") {
    for (const c of host._compoundConditions) {
      const firstId = c.entityIds.split(",")[0]?.trim() || "";
      if (firstId) ids.push(firstId);
    }
  }
  ids.push(...detailAttributeEntities(host));
  if ((host.environmentalFeature || host._environmentalInitial) && host._environmentalEntity) ids.push(host._environmentalEntity);
  return ids;
}

export function renderTriggerSection(host: TriggerHost, L: string) {
  if (host._scheduleType !== "sensor_based") return nothing;
  return section("trigger-section", t("task_section_trigger", L), html`
        ${renderTriggerFields(host)}
        ${host._scheduleType === "sensor_based" && (host.environmentalFeature || host._environmentalInitial) ? html`
          ${host._entityPickerFallback ? html`
            <ms-textfield
              label="${t("environmental_entity_optional", L)}"
              helper="${t("environmental_entity_helper", L)}"
              .value=${host._environmentalEntity}
              @input=${(e: Event) => (host._environmentalEntity = (e.target as HTMLInputElement).value.trim())}
            ></ms-textfield>
          ` : html`
          <ha-form
            class="entity-picker-form"
            .hass=${host.hass}
            .schema=${[{
              name: "environmental_entity",
              selector: { entity: { domain: ENVIRONMENTAL_PICKER_DOMAINS } },
            }]}
            .data=${{ environmental_entity: host._environmentalEntity }}
            .computeLabel=${() => t("environmental_entity_optional", L)}
            .computeHelper=${() => t("environmental_entity_helper", L)}
            @value-changed=${(e: CustomEvent) => {
              host._environmentalEntity = ((e.detail.value as { environmental_entity?: string }).environmental_entity || "").trim();
            }}
          ></ha-form>`}
          ${host._environmentalEntity ? renderEnvironmentalAttribute(host, L) : nothing}
        ` : nothing}
  `);
}

export function renderTriggerFields(host: TriggerHost) {
  if (host._scheduleType !== "sensor_based") return nothing;
  const L = host._lang;

  const isCompound = host._triggerType === "compound";
  const isTemplate = host._triggerType === "template";
  // A template can read every state in Home Assistant: only an
  // administrator is offered the type (the server refuses a new or changed
  // template from anyone else). A stored one stays in the list, so the
  // select shows what the task has.
  const admin = !!host.hass?.user?.is_admin;
  const types = TRIGGER_TYPE_KEYS_WITH_COMPOUND.filter((key) => key !== "template" || admin || isTemplate);
  return html`
    <div class="select-row">
      ${selectIsHa() ? nothing : html`<label>${t("trigger_type", L)}</label>`}
      ${selectField({ label: t("trigger_type", L), value: host._triggerType, onChange: (e: Event) => {
        host._triggerType = (e.target as HTMLSelectElement).value as TriggerType;
        host._dropSeededInterval();
        host._seedUpdateRule();
      } }, html`
        ${types.map(
          (key) => html`<option value=${key} ?selected=${key === host._triggerType}>${triggerTypeLabel(key, L)}</option>`
        )}
      `)}
    </div>
    ${isCompound ? renderCompoundEditor(host) : isTemplate ? renderTemplateFields(host, L, admin) : html`
      ${host._entityPickerFallback ? html`
        <ms-textfield
          label="${t("entity_id", L)} (${t("comma_separated", L)})"
          .value=${host._triggerEntityIds.length > 0 ? host._triggerEntityIds.join(", ") : host._triggerEntityId}
          @input=${(e: Event) => {
            const raw = (e.target as HTMLInputElement).value;
            const ids = raw.split(",").map((s: string) => s.trim()).filter(Boolean);
            host._triggerEntityId = ids[0] || "";
            host._triggerEntityIds = ids;
            host._seedUpdateRule();
            if (ids[0]) host._fetchEntityAttributes(ids[0]);
          }}
        ></ms-textfield>
      ` : html`
      <ha-form
        class="entity-picker-form"
        .hass=${host.hass}
        .schema=${[{
          name: "trigger_entities",
          selector: { entity: { multiple: true, domain: TRIGGER_PICKER_DOMAINS } },
        }]}
        .data=${{
          trigger_entities: host._triggerEntityIds.length > 0
            ? host._triggerEntityIds
            : host._triggerEntityId ? [host._triggerEntityId] : [],
        }}
        .computeLabel=${() => t("entity_id", L)}
        @value-changed=${(e: CustomEvent) => {
          const ids = ((e.detail.value as { trigger_entities?: string[] }).trigger_entities || []).filter(Boolean);
          host._triggerEntityId = ids[0] || "";
          host._triggerEntityIds = ids;
          host._seedUpdateRule();
          if (ids[0]) host._fetchEntityAttributes(ids[0]);
          else host._fetchEntityAttributes("");
        }}
      ></ha-form>`}
      ${host._triggerEntityIds.length > 1 ? html`
        <div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${t("entity_logic", L)}</label>`}
          ${selectField({ label: t("entity_logic", L), value: host._triggerEntityLogic, onChange: (e: Event) => (host._triggerEntityLogic = (e.target as HTMLSelectElement).value as "any" | "all") }, html`
            <option value="any" ?selected=${host._triggerEntityLogic === "any"}>${t("entity_logic_any", L)}</option>
            <option value="all" ?selected=${host._triggerEntityLogic === "all"}>${t("entity_logic_all", L)}</option>
          `)}
        </div>
      ` : nothing}
      ${renderAttributeSelect(host, {
        label: t("attribute_optional", L),
        value: host._triggerAttribute,
        suggested: host._suggestedAttributes,
        available: host._availableAttributes,
        onSelect: (v) => (host._triggerAttribute = v),
      })}
      ${renderTriggerTypeFields(host)}
      ${renderTriggerLiveHint(host)}
    `}
    ${renderDetailAttributeSelect(host, L)}
    ${endsByItself(host) ? renderTriggerEnd(host, L) : html`
      ${checkField({ checked: host._autoCompleteOnRecovery, onChange: (e: Event) => (host._autoCompleteOnRecovery = (e.target as HTMLInputElement).checked) }, html`${t("auto_complete_on_recovery", L)}`)}
      <div class="field-help">${t("auto_complete_on_recovery_help", L)}</div>
    `}
    <ms-textfield
      label="${t("safety_interval", L)}"
      type="number"
      .value=${host._intervalDays}
      @input=${(e: Event) => (host._intervalDays = (e.target as HTMLInputElement).value)}
    ></ms-textfield>
    ${host._intervalDays ? renderUnitSelect(host) : nothing}
    ${host._intervalDays
      ? html`
          <div class="select-row">
            ${selectIsHa() ? nothing : html`<label>${t("trigger_combinator", L)}</label>`}
            ${selectField({ label: t("trigger_combinator", L), value: host._triggerCombinator, onChange: (e: Event) => (host._triggerCombinator = (e.target as HTMLSelectElement).value as "any" | "all") }, html`
              <option value="any" ?selected=${host._triggerCombinator === "any"}>${t("trigger_combinator_any", L)}</option>
              <option value="all" ?selected=${host._triggerCombinator === "all"}>${t("trigger_combinator_all", L)}</option>
            `)}
          </div>
        `
      : nothing}
  `;
}

/** A template rule: its Jinja text, which must give true or false. No
 *  entity picker, no attribute and no "Show with the task": it watches no
 *  entity of its own. The server's refusal of the text stands at the field
 *  until the text is edited. Anyone but an administrator reads the text
 *  and cannot change it. */
export function renderTemplateFields(host: TriggerHost, L: string, admin: boolean) {
  return html`
    <ms-textfield
      class="template-field"
      multiline
      rows="4"
      label=${t("trigger_type_template", L)}
      .value=${host._triggerTemplate}
      ?disabled=${!admin}
      @input=${(e: Event) => {
        host._triggerTemplate = (e.target as HTMLTextAreaElement).value;
        host._templateError = "";
      }}
    ></ms-textfield>
    ${host._templateError ? html`<div class="template-error" role="alert">${host._templateError}</div>` : nothing}
    ${admin
      ? html`<div class="field-help template-help">${t("trigger_template_help", L)} <code>${TEMPLATE_RULE_EXAMPLE}</code></div>`
      : html`<div class="field-help template-admin-only">${t("trigger_template_admin_only", L)}</div>`}
  `;
}

export function renderTriggerTypeFields(host: TriggerHost) {
  const L = host._lang;
  if (host._triggerType === "threshold") {
    return html`
      <ms-textfield
        label="${t("trigger_above", L)}"
        type="number"
        step="any"
        .value=${host._triggerAbove}
        @input=${(e: Event) => (host._triggerAbove = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <ms-textfield
        label="${t("trigger_below", L)}"
        type="number"
        step="any"
        .value=${host._triggerBelow}
        @input=${(e: Event) => (host._triggerBelow = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <ms-textfield
        label="${t("trigger_equals", L)}"
        type="number"
        step="any"
        .value=${host._triggerEquals}
        @input=${(e: Event) => (host._triggerEquals = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <ms-textfield
        label="${t("trigger_not_equals", L)}"
        type="number"
        step="any"
        .value=${host._triggerNotEquals}
        @input=${(e: Event) => (host._triggerNotEquals = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <ms-textfield
        label="${t("for_at_least_minutes", L)}"
        type="number"
        min=${TRIGGER_FOR_MINUTES_RANGE[0]}
        max=${TRIGGER_FOR_MINUTES_RANGE[1]}
        .value=${host._triggerForMinutes}
        @input=${(e: Event) => (host._triggerForMinutes = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      ${holdReadable(host, L)}
    `;
  }
  if (host._triggerType === "counter") {
    return html`
      <ms-textfield
        label="${t("target_value", L)}"
        type="number"
        step="any"
        .value=${host._triggerTargetValue}
        @input=${(e: Event) => (host._triggerTargetValue = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      ${checkField({ checked: host._triggerDeltaMode, onChange: (e: Event) => (host._triggerDeltaMode = (e.target as HTMLInputElement).checked) }, html`${t("delta_mode", L)}`)}
      ${host._triggerDeltaMode
        ? html`
            <ms-textfield
              label="${t("baseline_start_value", L)}"
              type="number"
              step="any"
              .value=${host._triggerBaselineValue}
              @input=${(e: Event) => (host._triggerBaselineValue = (e.target as HTMLInputElement).value)}
            ></ms-textfield>
            <div class="field-help">
              ${host._taskId ? t("baseline_start_help_edit", L) : t("baseline_start_help", L)}
              ${host._taskId && host._liveBaselineValue != null
                ? html`<div class="baseline-effective">
                    ${t("baseline_current_effective", L).replace(
                      "{value}",
                      String(host._liveBaselineValue),
                    )}
                  </div>`
                : nothing}
            </div>
          `
        : nothing}
    `;
  }
  if (host._triggerType === "state_change") {
    return html`
      ${renderStatesField(host, {
        label: t("from_state_optional", L),
        value: host._triggerFromState,
        entityId: host._triggerEntityId,
        onInput: (v) => (host._triggerFromState = v),
      })}
      <div class="field-help">${t("state_value_help", L)}</div>
      ${renderStatesField(host, {
        label: t("to_state_optional", L),
        value: host._triggerToState,
        entityId: host._triggerEntityId,
        onInput: (v) => (host._triggerToState = v),
      })}
      <div class="field-help">${t("state_several_help", L)}</div>
      ${startsDueHint(host, L)}
      <ms-textfield
        label="${t("target_changes", L)}"
        type="number"
        min=${TRIGGER_TARGET_CHANGES_RANGE[0]}
        .value=${host._triggerTargetChanges}
        @input=${(e: Event) => (host._triggerTargetChanges = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <div class="field-help">${t("target_changes_help", L)}</div>
      ${(host._triggerTargetChanges || "1") === "1" && (host._triggerFromState || host._triggerToState)
        ? html`<div class="field-help">${t("state_latch_help", L)}</div>`
        : nothing}
      <ms-textfield
        label="${t("for_at_least_minutes", L)}"
        type="number"
        min=${TRIGGER_FOR_MINUTES_RANGE[0]}
        .value=${host._triggerForMinutes}
        @input=${(e: Event) => (host._triggerForMinutes = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      ${holdReadable(host, L)}
      <div class="field-help">${t("for_minutes_state_help", L)}</div>
    `;
  }
  if (host._triggerType === "runtime") {
    return html`
      <ms-textfield
        label="${t("runtime_hours", L)}"
        type="number"
        step="1"
        .value=${host._triggerRuntimeHours}
        @input=${(e: Event) => (host._triggerRuntimeHours = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <ms-textfield
        label="${t("runtime_max_session", L)}"
        type="number"
        step="1"
        .value=${host._triggerRuntimeMaxSession}
        @input=${(e: Event) => (host._triggerRuntimeMaxSession = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <div class="field-help">${t("runtime_max_session_help", L)}</div>
      ${renderOnStatesField(host, {
        value: host._triggerOnStates,
        entityId: host._triggerEntityId,
        onInput: (v) => (host._triggerOnStates = v),
      })}
      <div class="field-help">${t("runtime_on_states_help", L)}</div>
    `;
  }
  if (host._triggerType === "idle") {
    return renderIdleFields(L, host._triggerIdleDays, host._triggerIdleMode, (p) => {
      if (p.idleDays !== undefined) host._triggerIdleDays = p.idleDays;
      if (p.idleMode !== undefined) host._triggerIdleMode = p.idleMode;
    });
  }
  if (host._triggerType === "due_date") {
    return html`
      <ms-textfield
        label="${t("days_before", L)}"
        type="number"
        step="1"
        min=${TRIGGER_DAYS_BEFORE_RANGE[0]}
        max=${TRIGGER_DAYS_BEFORE_RANGE[1]}
        .value=${host._triggerDaysBefore}
        @input=${(e: Event) => (host._triggerDaysBefore = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      <div class="field-help">${t("days_before_help", L)}</div>
    `;
  }
  return nothing;
}

/** Live "what happens next" hint for sensor-based triggers.
 *
 * Reads the bound entity's CURRENT state client-side (the dialog already
 * holds `hass`) and spells out the trigger semantics against it — clearing
 * the most common usage-meter confusion: a delta counter counts from the
 * sensor's current reading (not from zero) and restarts after each
 * completion. Renders nothing when there's no entity/state to read.
 */
export function renderTriggerLiveHint(host: TriggerHost) {
  if (host._triggerType === "compound") return nothing;
  const overlap = host._triggerType === "threshold" && thresholdLimitsOverlap(host)
    ? html`<div class="trigger-live-hint warn">${t("trigger_hint_overlap", host._lang)}</div>`
    : nothing;
  const entityId = host._triggerEntityId || host._triggerEntityIds[0];
  if (!entityId || !host.hass?.states) return overlap;
  const st = host.hass.states[entityId];
  if (!st) return overlap;
  const L = host._lang;

  const unitAttr = st.attributes?.unit_of_measurement;
  const raw = host._triggerAttribute
    ? st.attributes?.[host._triggerAttribute]
    : st.state;
  const num = typeof raw === "number" ? raw : parseFloat(String(raw));
  const hasNum = raw !== "unknown" && raw !== "unavailable" && raw != null && !isNaN(num);
  // Profile number format like every other figure (#163) — the hint used
  // to print "1.2" next to a "1,2 bar" entity card (bug review 2026-09-04).
  const fmt = (v: number) => formatNumber(v, L, { maximumFractionDigits: 1 });
  const withU = (v: number) => withUnit(fmt(v), typeof unitAttr === "string" ? unitAttr : "", L);

  const parts: string[] = [];
  if (host._triggerType === "threshold") {
    const above = parseFloat(host._triggerAbove);
    const below = parseFloat(host._triggerBelow);
    // The = / ≠ limits fire too (all limits are OR-combined); the hint
    // named only above / below and said nothing for an =-only trigger
    // (consistency audit 2026-10-16).
    const equals = parseFloat(host._triggerEquals);
    const notEquals = parseFloat(host._triggerNotEquals);
    if ([above, below, equals, notEquals].every((v) => isNaN(v))) return nothing;
    if (hasNum) parts.push(t("trigger_hint_now", L).replace("{value}", withU(num)));
    if (!isNaN(above)) parts.push(t("trigger_hint_above", L).replace("{target}", withU(above)));
    if (!isNaN(below)) parts.push(t("trigger_hint_below", L).replace("{target}", withU(below)));
    if (!isNaN(equals)) parts.push(t("trigger_hint_equals", L).replace("{target}", withU(equals)));
    if (!isNaN(notEquals)) parts.push(t("trigger_hint_not_equals", L).replace("{target}", withU(notEquals)));
  } else if (host._triggerType === "counter") {
    const target = parseFloat(host._triggerTargetValue);
    if (isNaN(target)) return nothing;
    if (host._triggerDeltaMode) {
      if (host._taskId) {
        // Editing: the baseline is the reading at the last completion (or
        // task creation), not the current value — don't imply otherwise.
        parts.push(t("trigger_hint_counter_delta_edit", L).replace("{target}", withU(target)));
      } else if (hasNum) {
        parts.push(
          t("trigger_hint_counter_delta", L)
            .replace("{value}", withU(num))
            .replace("{due}", withU(num + target))
            .replace("{target}", withU(target)),
        );
      } else {
        parts.push(t("trigger_hint_counter_delta_edit", L).replace("{target}", withU(target)));
      }
    } else {
      if (hasNum) parts.push(t("trigger_hint_now", L).replace("{value}", withU(num)));
      parts.push(t("trigger_hint_counter_abs", L).replace("{target}", withU(target)));
    }
  } else if (host._triggerType === "runtime") {
    const hours = parseFloat(host._triggerRuntimeHours);
    if (isNaN(hours)) return nothing;
    parts.push(t("trigger_hint_runtime", L).replace("{hours}", fmt(hours)));
    // The runtime counts the attribute's values where one is picked.
    parts.push(t("trigger_hint_state_now", L).replace("{value}", currentInWords(host, entityId)));
  } else if (host._triggerType === "state_change") {
    // In the words Home Assistant shows, like the rule's row and the line
    // that says the rule starts due: this one said "on" right under "reads
    // Problem" (seen on a docs picture of 2.128.0). A rule on an attribute
    // reads the attribute, so that is the value named as the current one.
    const attribute = host._triggerAttribute || null;
    const words = (state: string) => stateInWords(host.hass, entityId, state, attribute);
    const n = parseInt(host._triggerTargetChanges, 10) || 1;
    const to = formatOrList(fieldStates(host._triggerToState).map(words), L);
    parts.push(
      (to
        ? t("trigger_hint_state_change_to", L).replace("{state}", to)
        : t("trigger_hint_state_change", L)
      ).replace("{count}", String(n)),
    );
    parts.push(t("trigger_hint_state_now", L).replace("{value}", currentInWords(host, entityId)));
  } else if (host._triggerType === "due_date") {
    const days = parseInt(host._triggerDaysBefore, 10) || 0;
    parts.push(
      days === 0 ? t("trigger_hint_due_date_same_day", L)
      : countText("trigger_hint_due_date", "trigger_hint_due_date_one", days, L, "days"),
    );
    const reported = raw == null ? "" : String(raw);
    if (reported && !isNaN(Date.parse(reported))) {
      parts.push(t("trigger_hint_due_date_now", L).replace("{date}", formatDate(reported, L)));
    }
  }
  if (!parts.length) return overlap;
  return html`<div class="trigger-live-hint">${parts.join(" ")}</div>${overlap}`;
}

/** What the rule reads from the entity now, in Home Assistant's words: its
 *  attribute where the rule names one. An entity that is unavailable or
 *  unknown says so, and so does an attribute it does not have. */
function currentInWords(host: TriggerHost, entityId: string): string {
  const st = host.hass.states[entityId];
  const attribute = host._triggerAttribute || null;
  const value = watchedValue(st, attribute);
  if (value !== null) return stateInWords(host.hass, entityId, value, attribute);
  return stateInWords(host.hass, entityId, st && watchedValue(st) === null ? st.state : "unknown");
}

/** #325: a rule "changes to X" on a sensor that reads X already is
 *  triggered when it is saved (after its hold time, when one is set). Said
 *  before the save, in the words Home Assistant shows for the state. */
function startsDueHint(host: TriggerHost, L: string) {
  // With both required, the rule alone does not make the task due.
  if (host._triggerCombinator === "all" && parseInt(host._intervalDays, 10) > 0) return nothing;
  const attribute = host._triggerAttribute;
  const entityIds = host._triggerEntityIds.length ? host._triggerEntityIds : host._triggerEntityId ? [host._triggerEntityId] : [];
  const entityId = sensorStartingDue(
    host.hass?.states,
    { entityIds, from: host._triggerFromState, to: host._triggerToState, changes: host._triggerTargetChanges, attribute, entityLogic: host._triggerEntityLogic },
    host._taskId ? host._openedRule : null,
  );
  if (!entityId) return nothing;
  const held = parseInt(host._triggerForMinutes, 10) > 0;
  const text = t(held ? "state_rule_starts_due_hold" : "state_rule_starts_due", L)
    .replace("{name}", entityName(host.hass, entityId))
    .replace("{state}", stateInWords(host.hass, entityId, watchedValue(host.hass?.states?.[entityId], attribute) ?? "", attribute));
  return html`<div class="trigger-live-hint starts-due" role="status">${text}</div>`;
}

/** #255: a long hold typed in minutes, said in hours or days ("21600" is
 *  15 days); nothing for a short one, which reads fine as minutes. */
export function holdReadable(host: TriggerHost, L: string) {
  const minutes = parseInt(host._triggerForMinutes, 10);
  if (!Number.isFinite(minutes) || minutes < 120) return nothing;
  return html`<div class="field-help hold-readable">= ${formatHold(minutes, L)}</div>`;
}

/** D#229: what happens when the trigger ends by itself — the task goes back
 *  to OK, is recorded as done (#53), or stays triggered until someone (or
 *  its Done when entity) completes it. One choice: the last two exclude
 *  each other, the server refuses both. */
export function renderTriggerEnd(host: TriggerHost, L: string) {
  const end = host._holdUntilDone ? "hold" : host._autoCompleteOnRecovery ? "done" : "ok";
  const labels = { ok: "trigger_end_ok", done: "trigger_end_done", hold: "trigger_end_hold" } as const;
  const choose = (v: keyof typeof labels) => {
    host._autoCompleteOnRecovery = v === "done";
    host._holdUntilDone = v === "hold";
  };
  const latch = ruleIsStateLatch(host);
  const title = t(latch ? "trigger_end" : host._triggerType === "due_date" ? "trigger_end_date" : host._triggerType === "template" ? "trigger_end_template" : "trigger_end_value", L);
  return html`
    <div class="trigger-end" role="radiogroup" aria-label=${title}>
      <div class="field-label">${title}</div>
      ${(Object.keys(labels) as Array<keyof typeof labels>).map((v) => html`
        <label class="trigger-end-option">
          <input type="radio" name="trigger-end" value=${v} .checked=${end === v} @change=${() => choose(v)} />
          ${t(labels[v], L)}
        </label>
      `)}
      ${end === "done" ? html`<div class="field-help">${t("auto_complete_on_recovery_help", L)}</div>` : nothing}
      ${end === "hold" ? html`<div class="field-help">${t(latch ? "trigger_end_hold_help" : "trigger_end_hold_help_level", L)}</div>` : nothing}
    </div>
  `;
}

/** #228: Show with the task — an attribute of the watched entities (every
 *  condition's for a compound trigger) whose value says what the active
 *  trigger is about: which medicine runs low. Any attribute, numeric or
 *  not, each with its value now; a text field while none are known. */
export function renderDetailAttributeSelect(host: TriggerHost, L: string) {
  const ids = detailAttributeEntities(host);
  if (!ids.length) return nothing;
  const states = host.hass?.states ?? {};
  const names = new Map<string, string>(); // attribute → its value now, for the label
  for (const id of ids) {
    for (const a of host._conditionAttrOptions[id]?.available ?? []) {
      if (!names.has(a.name)) names.set(a.name, attributePreview(states[id]?.attributes?.[a.name]));
    }
  }
  const value = host._triggerDetailAttribute;
  if (value && !names.has(value)) names.set(value, "");
  const label = t("trigger_detail_attribute", L);
  const field = names.size
    ? html`
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${label}</label>`}
        ${selectField({ label: label, cls: "detail-attribute-select", value: value, onChange: (e: Event) => (host._triggerDetailAttribute = (e.target as HTMLSelectElement).value) }, html`
          <option value="" ?selected=${!value}>${t("trigger_detail_none", L)}</option>
          ${[...names.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, now]) =>
            html`<option value=${name} ?selected=${name === value}>${now ? `${name}: ${now}` : name}</option>`)}
        `)}
      </div>`
    : html`
      <ms-textfield class="detail-attribute-input" label=${label} .value=${value}
        @input=${(e: Event) => (host._triggerDetailAttribute = (e.target as HTMLInputElement).value.trim())}></ms-textfield>`;
  return html`${field}<div class="field-help">${t("trigger_detail_attribute_help", L)}</div>`;
}

/** Environmental attribute — the same live-fetched dropdown the flat and
 *  compound attribute fields use, keyed by the environmental entity. */
export function renderEnvironmentalAttribute(host: TriggerHost, L: string) {
  const opts = host._conditionAttrOptions[host._environmentalEntity];
  return renderAttributeSelect(host, {
    label: t("environmental_attribute_optional", L),
    value: host._environmentalAttribute,
    suggested: opts?.suggested ?? [],
    available: opts?.available ?? [],
    onSelect: (v) => (host._environmentalAttribute = v),
  });
}
