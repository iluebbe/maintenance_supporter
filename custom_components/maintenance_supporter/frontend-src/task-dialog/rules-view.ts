/** Task dialog, the form itself: one row per rule (a sentence each, the
 *  summary of its section), the sidebar with the selected row's section and
 *  the "Add rule" picker. */

import { html, nothing } from "lit";
import { buildRuleRows, deviceEntityFacts, ruleChoices, suggestionsFor } from "../helpers/task-rules";
import type { RuleChoice, RuleRowId } from "../helpers/task-rules";
import { stateInWords } from "../helpers/state-text";
import { entityName } from "../helpers/trigger-entities";
import { t } from "../styles";
import { renderCompletionSection } from "./completion-section";
import type { CompletionHost } from "./completion-section";
import { keptDueDate, keptSchedule, ruleDraftOf } from "./form-state";
import type { TaskForm } from "./form-state";
import type { HostOf } from "./host";
import { renderIdentity } from "./identity-section";
import type { IdentityHost } from "./identity-section";
import { renderNotificationsSection } from "./notifications-section";
import type { NotificationsHost } from "./notifications-section";
import { renderPeopleSection } from "./people-section";
import type { PeopleHost } from "./people-section";
import { renderScheduleSection } from "./schedule-section";
import type { ScheduleHost } from "./schedule-section";
import { renderTodoSection } from "./todo-section";
import type { TodoHost } from "./todo-section";
import { renderTriggerSection } from "./trigger-section";
import type { TriggerHost } from "./trigger-section";
import { triggerTypeLabel } from "./vocab";

/** What this module reads and sets of the dialog. */
export type RulesHost = HostOf<
  | "_addTab" | "_applyChoice" | "_applySuggestion" | "_dueDate" | "_entryId" | "hass" | "_intervalDays"
  | "_keepsDate" | "_loadObjectDevice" | "_objectDevice" | "_removeRule" | "_ruleSel" | "_scheduleType"
  | "_selectRule" | "_triggerType" | "_userName"
> & CompletionHost & IdentityHost & NotificationsHost & PeopleHost & ScheduleHost & TodoHost & TriggerHost & TaskForm;

/** mdi:delete-outline and mdi:close for the beta editor's icon buttons. */
const DELETE_PATH = "M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z";
const CLOSE_PATH = "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";

/** The rows on the left, the selected one's section on the right (on a
 *  phone: right below the row). CSS `order` places the sidebar after the
 *  selected row, so both layouts come from one list. */
export function renderRules(host: RulesHost, L: string) {
  const rows = buildRuleRows(ruleDraftOf(host), {
    lang: L,
    entityName: (id) => entityName(host.hass, id),
    userName: (id) => host._userName(id),
    stateWords: (id, state, attribute) => stateInWords(host.hass, id, state, attribute),
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const groups: Array<{ title: string; ids: RuleRowId[]; add?: boolean }> = [
    { title: t("task_section_task", L), ids: ["task"] },
    { title: t("task_section_schedule", L), ids: ["schedule", "trigger"], add: true },
    { title: t("task_section_completion", L), ids: ["completion"] },
    { title: t("task_section_people", L), ids: ["people"] },
    { title: t("task_section_notifications", L), ids: ["notifications"] },
    { title: t("task_section_todo", L), ids: ["todo"] },
  ];
  let order = 0;
  let sidebarOrder = 1;
  const items: unknown[] = [];
  for (const g of groups) {
    order += 2;
    items.push(html`<h3 class="rules-group-title" style="order:${order}">${g.title}</h3>`);
    for (const id of g.ids) {
      const row = byId.get(id);
      if (!row) continue;
      order += 2;
      if (host._ruleSel === id) sidebarOrder = order + 1;
      const selected = host._ruleSel === id;
      items.push(html`
        <div class="rule-row ${selected ? "selected" : ""}" data-row=${row.id} style="order:${order}">
          <button type="button" class="rule-main" aria-expanded=${selected ? "true" : "false"} @click=${() => host._selectRule(row.id)}>
            <ha-icon icon=${row.icon}></ha-icon>
            <span class="rule-text">
              <span class="rule-sentence">${row.text}</span>
              ${row.chips.map((c) => html`<span class="rule-chip">${c}</span>`)}
              ${row.badges.length ? html`<span class="rule-badges">${row.badges.map((b) => html`<span class="rule-badge">${b}</span>`)}</span>` : nothing}
            </span>
          </button>
          ${row.removable ? html`
            <ha-icon-button class="rule-remove" .path=${DELETE_PATH} .label=${t("remove", L)} title=${t("remove", L)}
              @click=${() => host._removeRule(row.id)}></ha-icon-button>` : nothing}
        </div>`);
    }
    if (g.add) {
      order += 2;
      if (host._ruleSel === "add") sidebarOrder = order + 1;
      items.push(html`
        <button type="button" class="rule-add" style="order:${order}" aria-expanded=${host._ruleSel === "add" ? "true" : "false"}
          @click=${() => host._selectRule("add")}>
          <ha-icon icon="mdi:plus"></ha-icon>${t("beta_rules_add_rule", L)}
        </button>`);
    }
  }
  const sel = host._ruleSel;
  return html`
    <div class="rules-layout">
      ${items}
      <aside class="rules-sidebar ${sel ? "open" : ""}" style="order:${sidebarOrder}" aria-label=${sel ? sidebarTitle(sel, L) : t("beta_rules_select_hint", L)}>
        ${sel
          ? html`
              <div class="sidebar-head">
                <ha-icon-button .path=${CLOSE_PATH} .label=${t("close", L)} @click=${() => host._selectRule(null)}></ha-icon-button>
                <span class="sidebar-title">${sidebarTitle(sel, L)}</span>
              </div>
              <div class="sidebar-body">${renderSidebarBody(host, sel, L)}</div>`
          : html`<div class="sidebar-hint">${t("beta_rules_select_hint", L)}</div>`}
      </aside>
    </div>`;
}

export function sidebarTitle(sel: RuleRowId | "add", L: string): string {
  switch (sel) {
    case "task": return t("task_section_task", L);
    case "schedule": return t("task_section_schedule", L);
    case "trigger": return t("task_section_trigger", L);
    case "completion": return t("task_section_completion", L);
    case "people": return t("task_section_people", L);
    case "notifications": return t("task_section_notifications", L);
    case "todo": return t("task_section_todo", L);
    default: return t("beta_rules_add_rule", L);
  }
}

export function renderSidebarBody(host: RulesHost, sel: RuleRowId | "add", L: string) {
  switch (sel) {
    case "task": return renderIdentity(host, L);
    case "schedule": return renderScheduleSection(host, L);
    case "trigger": return renderTriggerSection(host, L);
    case "completion": return renderCompletionSection(host, L);
    case "people": return renderPeopleSection(host, L);
    case "notifications": return renderNotificationsSection(host, L);
    case "todo": return renderTodoSection(host, L);
    default: return renderAddPicker(host, L);
  }
}

export function renderAddPicker(host: RulesHost, L: string) {
  const tabs = html`
    <div class="add-tabs" role="tablist" aria-label=${t("beta_rules_add_rule", L)}>
      <button type="button" role="tab" class="add-tab-type" aria-selected=${host._addTab === "type" ? "true" : "false"}
        @click=${() => { host._addTab = "type"; }}>${t("beta_rules_by_type", L)}</button>
      <button type="button" role="tab" class="add-tab-device" aria-selected=${host._addTab === "device" ? "true" : "false"}
        @click=${() => { host._addTab = "device"; void host._loadObjectDevice(); }}>${t("beta_rules_by_device", L)}</button>
    </div>`;
  if (host._addTab === "type") {
    const choices = ruleChoices({
      scheduleType: host._scheduleType,
      intervalDays: host._intervalDays,
      triggerType: host._triggerType,
      dueDate: host._scheduleType === "sensor_based" ? keptDueDate(host) : host._dueDate,
      canTemplate: !!host.hass?.user?.is_admin,
    });
    const item = (c: RuleChoice) => {
      const note = choiceNote(host, c, L);
      return html`
        <button type="button" class="add-choice" data-kind=${c.kind} data-value=${c.value} @click=${() => host._applyChoice(c)}>
          <ha-icon icon=${c.icon}></ha-icon>
          <span class="add-choice-text">
            <span>${c.kind === "trigger" ? triggerTypeLabel(c.value, L) : t(c.value, L)}</span>
            ${note ? html`<span class="add-choice-note">${note}</span>` : nothing}
          </span>
        </button>`;
    };
    return html`${tabs}
      <div class="add-group">${t("task_section_schedule", L)}</div>
      ${choices.filter((c) => c.kind === "schedule").map(item)}
      ${choices.some((c) => c.kind === "trigger") ? html`<div class="add-group">${t("task_section_trigger", L)}</div>` : nothing}
      ${choices.filter((c) => c.kind === "trigger").map(item)}`;
  }
  const dev = host._objectDevice;
  if (dev === null || dev.entryId !== host._entryId) return html`${tabs}<div class="field-help">…</div>`;
  if (!dev.deviceId && !dev.areaId) return html`${tabs}<div class="field-help beta-no-device">${t("beta_rules_no_device", L)}</div>`;
  const facts = deviceEntityFacts(host.hass, { deviceId: dev.deviceId, areaId: dev.areaId, ownPlatform: "maintenance_supporter" });
  if (!facts.length) {
    return html`${tabs}<div class="field-help beta-no-device">${t(dev.deviceId ? "beta_rules_no_device_entities" : "beta_rules_no_area_entities", L)}</div>`;
  }
  // The device's own entities first, under their own heading; the rest of
  // the area after them (2026-10-31: the device's are the likeliest).
  const areaId = dev.areaId || (dev.deviceId ? host.hass.devices?.[dev.deviceId]?.area_id : null) || "";
  const areaName = host.hass.areas?.[areaId]?.name || areaId;
  const hasDevice = facts.some((f) => f.group === "device");
  // A template rule joins no other rule, and a tap here must not replace
  // it without a word: beside one, an entity offers only "Done when".
  const templateRule = host._scheduleType === "sensor_based" && host._triggerType === "template";
  const heading = (f: (typeof facts)[number], i: number) => {
    if (i > 0 && facts[i - 1].group === f.group) return nothing;
    const text = f.group === "device"
      ? t("beta_rules_group_device", L)
      : t(hasDevice ? "beta_rules_group_area_more" : "beta_rules_group_area", L).replace("{area}", areaName);
    return html`<div class="add-group device-group" data-group=${f.group}>${text}</div>`;
  };
  return html`${tabs}
    ${facts.map((f, i) => html`${heading(f, i)}
      <div class="device-entity" data-entity=${f.entityId} data-group=${f.group}>
        <div class="device-entity-name">${f.name}</div>
        <div class="device-entity-choices">
          ${suggestionsFor(f).filter((s) => !templateRule || s.target === "done_when").map((s) => html`
            <button type="button" class="add-choice" data-target=${s.target} data-type=${s.triggerType ?? ""} @click=${() => host._applySuggestion(s)}>
              <ha-icon icon=${s.icon}></ha-icon>
              <span>${s.target === "done_when" ? t("beta_rules_done_when_suggest", L) : triggerTypeLabel(s.triggerType ?? "", L)}</span>
            </button>`)}
        </div>
      </div>`)}`;
}

export function choiceNote(host: RulesHost, c: RuleChoice, L: string): string {
  if (c.effect === "replace") return t("beta_rules_replaces", L);
  if (c.effect === "combine") return t("beta_rules_combines", L);
  // Beside a date or a schedule the task kept, the safety interval takes its place.
  if (c.effect === "safety") return t(keptDueDate(host) || keptSchedule(host) ? "beta_rules_replaces" : "beta_rules_adds_safety", L);
  return "";
}
