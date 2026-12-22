/**
 * Shared by field-wrappers-ha.test.ts and field-wrappers-fallback.test.ts:
 * the two files run the same task through the task dialog, once with Home
 * Assistant's elements registered and once without, and both must send this
 * one message. A test page cannot unregister an element, so the comparison
 * of the two runtime states lives in this constant.
 */

import { fixture, html } from "@open-wc/testing";
import { render } from "lit";
import "../components/task-dialog.js";
import { createMockHass } from "./_test-utils.js";

export const WRAPPER_TASK = {
  id: "t1", name: "Filter", type: "cleaning", enabled: true, schedule_type: "time_based", interval_days: 30,
  warning_days: 7, priority: "high", labels: ["a"], notes: "n", required_completion_fields: ["notes"], allow_skip: false,
  complete_when: { entity_id: "binary_sensor.door", to_state: "on", for_minutes: 2 },
};

/** What saving WRAPPER_TASK unchanged sends. */
export const WRAPPER_TASK_SAVE = [{
  type: "maintenance_supporter/task/update",
  entry_id: "e1",
  name: "Filter",
  task_type: "cleaning",
  schedule_type: "time_based",
  warning_days: 7,
  earliest_completion_days: null,
  task_id: "t1",
  due_date: null,
  interval_days: 30,
  interval_unit: "days",
  interval_anchor: "completion",
  schedule: { kind: "interval" },
  notes: "n",
  documentation_url: null,
  custom_icon: null,
  notify_icon: null,
  notification_texts: null,
  priority: "high",
  labels: ["a"],
  mirror_todo_entities: [],
  mirror_todo_use_default: true,
  enabled: true,
  nfc_tag_id: null,
  require_tag_scan: false,
  allow_skip: false,
  // D#321: always sent; a task that does not ask has no rule.
  ask_result: false,
  on_fail: null,
  complete_when: { entity_id: "binary_sensor.door", to_state: "on", for_minutes: 2 },
  notify_enabled: true,
  reading_unit: null,
  readings: [],
  phases: null,
  phase_sequence: null,
  assignee_pool: [],
  required_completion_fields: ["notes"],
  rotation_strategy: null,
  weekday_assignees: null,
  trigger_config: null,
  checklist: null,
  quick_complete_defaults: null,
}];

export async function mountTemplate(tpl: unknown): Promise<HTMLElement> {
  const host = await fixture<HTMLElement>(html`<div></div>`);
  render(tpl, host);
  await new Promise((r) => setTimeout(r, 0));
  return host;
}

export interface OpenedTaskDialog {
  el: HTMLElement & { updateComplete: Promise<unknown> };
  root: ShadowRoot;
  sent: Array<Record<string, unknown>>;
  save(): Promise<void>;
}

/** The task dialog open on WRAPPER_TASK. */
export async function openWrapperTask(): Promise<OpenedTaskDialog> {
  const mock = createMockHass({});
  const host = await fixture<HTMLElement>(html`<div></div>`);
  const el = document.createElement("maintenance-task-dialog") as HTMLElement & {
    hass: unknown; checklistsEnabled: boolean; updateComplete: Promise<unknown>;
    openEdit(e: string, t: unknown): Promise<void>;
  };
  el.hass = mock.hass;
  el.checklistsEnabled = true;
  host.appendChild(el);
  await el.openEdit("e1", { ...WRAPPER_TASK });
  await el.updateComplete;
  return { el, root: el.shadowRoot!, sent: mock.sent as Array<Record<string, unknown>>, save: () => (el as unknown as { _save(): Promise<void> })._save() };
}

/** Open every row's section once, so every control of it has rendered. */
export async function clickThroughRows(d: OpenedTaskDialog): Promise<string[]> {
  const opened: string[] = [];
  const rows = [...d.root.querySelectorAll<HTMLElement>(".rule-row")].map((r) => r.getAttribute("data-row") ?? "");
  for (const id of rows) {
    const main = d.root.querySelector<HTMLElement>(`.rule-row[data-row="${id}"] .rule-main`);
    if (!main) continue;
    if (main.getAttribute("aria-expanded") !== "true") main.click();
    await d.el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    if (d.root.querySelector(".rules-sidebar.open")) opened.push(id);
  }
  return opened;
}
