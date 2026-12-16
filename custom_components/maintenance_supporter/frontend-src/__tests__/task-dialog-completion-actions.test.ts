/**
 * Lit component tests for the v1.3.0 completion-actions sections of
 * <maintenance-task-dialog>: on_complete_action + quick_complete_defaults.
 *
 * The two sections are gated behind `completionActionsEnabled`. Save-payload
 * shape is what the WS contract pins on the backend (test_completion_actions.py
 * + test_ws_roundtrip.py); these tests pin the UI side: gating, hydration of
 * existing values, and outgoing payload shape.
 *
 * Both sit in the dialog's Completion section, which the tests open (the
 * dialog shows one section at a time, a new task its start screen first).
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/task-dialog.js";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import {
  type CreateMockHassResult,
  type SentMessage,
  type ServiceCall,
  createMockHass,
  openTaskSection,
} from "./_test-utils.js";

// v1.3.1: minimal service registry so the schema-driven data form can
// resolve `light.toggle` to a known field set.
const SERVICES_FIXTURE = {
  light: {
    toggle: {
      fields: {
        brightness: { selector: { number: { min: 0, max: 255 } }, required: false },
        transition: { selector: { number: { min: 0, max: 60 } }, required: false },
      },
    },
    turn_on: {
      fields: {
        brightness: { selector: { number: { min: 0, max: 255 } }, required: false },
      },
    },
  },
  button: { press: {} }, // no fields → fallback JSON textfield
};

function mockHass(): CreateMockHassResult {
  return createMockHass({
    services: SERVICES_FIXTURE,
    handlers: {
      "maintenance_supporter/task/create": () => ({ task_id: "newtask123" }),
      "maintenance_supporter/task/update": () => ({}),
    },
  });
}

async function mountDialog(opts: { completionActions?: boolean } = {}): Promise<{
  el: MaintenanceTaskDialog;
  sent: SentMessage[];
  serviceCalls: ServiceCall[];
}> {
  const { hass, sent, serviceCalls } = mockHass();
  const el = await fixture<MaintenanceTaskDialog>(html`
    <maintenance-task-dialog
      .hass=${hass}
      ?completion-actions-enabled=${opts.completionActions ?? false}
    ></maintenance-task-dialog>
  `);
  await el.updateComplete;
  return { el, sent, serviceCalls };
}

function caSections(el: MaintenanceTaskDialog): NodeListOf<HTMLElement> {
  return el.shadowRoot!.querySelectorAll<HTMLElement>("details.ca-section");
}

describe("task-dialog completion-actions sections", () => {
  it("hides both sections when feature flag is off", async () => {
    const { el } = await mountDialog({ completionActions: false });
    await el.openCreate("entry_x");
    await openTaskSection(el, "completion");
    expect(el.shadowRoot!.querySelector(".rules-sidebar.open .completion-section"), "the completion section is open").to.exist;
    expect(caSections(el).length, "no .ca-section when gated off").to.equal(0);
  });

  it("renders the action section when the feature flag is on; Quick complete is its own switch (#233)", async () => {
    const { el } = await mountDialog({ completionActions: true });
    await el.openCreate("entry_x");
    await openTaskSection(el, "completion");
    const sections = caSections(el);
    expect(sections.length, "the action section; the prefill only once switched on").to.equal(1);
    expect(sections[0].querySelector("summary")?.textContent || "")
      .to.match(/action|aktion/i);
    expect(el.shadowRoot!.querySelector(".quick-complete-switch")).to.exist;
  });

  it("hydrates on_complete_action from an existing task on openEdit", async () => {
    const { el } = await mountDialog({ completionActions: true });
    await el.openEdit("entry_x", {
      id: "t1",
      name: "Edit hydration",
      type: "custom",
      schedule_type: "time_based",
      interval_days: 30,
      warning_days: 7,
      enabled: true,
      on_complete_action: {
        service: "light.turn_on",
        target: { entity_id: "light.workshop" },
        data: { brightness: 200 },
      },
      quick_complete_defaults: {
        notes: "Quick note",
        cost: 4.5,
        duration: 10,
        feedback: "needed",
      },
    } as any);
    await openTaskSection(el, "completion");

    // v1.3.1: service field is now an <ha-service-picker> (not a textfield).
    const servicePicker = el.shadowRoot!
      .querySelector<HTMLElement & { value: string }>(
        "details.ca-section ha-service-picker",
      );
    expect(servicePicker?.value, "service picker hydrated").to.equal("light.turn_on");

    // Internal state pins the parsed data dict — ha-form gets it via .data prop.
    expect((el as any)._actionData.brightness, "data hydrated").to.equal(200);

    // Quick-complete fields are in the prefill panel (#233: shown while the
    // switch is on, which the stored prefill means).
    // v2.3.x: ha-textfield → ms-textfield to dodge HA's lazy-load (issues #46/#50).
    const qcPanel = el.shadowRoot!.querySelector<HTMLElement>("details.quick-complete-values")!;
    const qcInputs = qcPanel.querySelectorAll<HTMLElement & { value: string }>(
      "ms-textfield",
    );
    expect(qcInputs[0]?.value, "qc notes").to.equal("Quick note");
    // The cost has its own element (#200: Cost | Credit and the amount).
    const qcCost = qcPanel.querySelector<HTMLElement & { value: string }>("ms-cost-input");
    expect(qcCost?.value, "qc cost").to.equal("4.5");
    expect(qcInputs[1]?.value, "qc duration").to.equal("10");

    const qcSelect = qcPanel.querySelector<HTMLSelectElement>("select.qc-feedback");
    expect(qcSelect?.value, "qc feedback").to.equal("needed");
  });

  it("Test button validates without firing the action (no callService side effect)", async () => {
    // User feedback: *"setzt Test auch den zustand? dann würde beim
    // testen bereits so getan als ob eine Wartung ausgeführt wurde —
    // das ist nicht gut"*. The Test button must validate the
    // configuration without actually firing the service-call (which
    // for input_button.press / counter.increment / etc would have real
    // side-effects, e.g. resetting a vacuum's dirty-time sensor).
    const { hass, serviceCalls } = createMockHass({ services: SERVICES_FIXTURE });
    (hass as any).states = { "light.workshop": { entity_id: "light.workshop", state: "off" } };
    const el = await fixture<MaintenanceTaskDialog>(html`
      <maintenance-task-dialog
        .hass=${hass}
        ?completion-actions-enabled=${true}
      ></maintenance-task-dialog>
    `);
    await el.openCreate("entry_x");
    (el as any)._actionService = "light.toggle";
    (el as any)._actionTargetEntity = "light.workshop";
    await openTaskSection(el, "completion");

    const testBtn = el.shadowRoot!.querySelector<HTMLButtonElement>(
      "details.ca-section .ca-test-row button",
    );
    testBtn!.click();
    await new Promise((r) => setTimeout(r, 30));

    expect(serviceCalls.length, "no real service-call dispatched (validate-only)").to.equal(0);
    expect((el as any)._actionTestResult).to.equal("ok");
  });

  it("Test button blocks save + shows error on service/entity domain-mismatch", async () => {
    // Issue #50 follow-up: user picked button.press service + input_button.*
    // entity. HA's service-call would silently log "Referenced entities ...
    // missing or not currently available" — looks like success but never
    // fires. Up-front check catches the mismatch.
    const { el } = await mountDialog({ completionActions: true });
    await el.openCreate("entry_x");
    (el as any)._actionService = "button.press";
    (el as any)._actionTargetEntity = "input_button.foo";
    await openTaskSection(el, "completion");

    const testBtn = el.shadowRoot!.querySelector<HTMLButtonElement>(
      "details.ca-section .ca-test-row button",
    );
    testBtn!.click();
    await new Promise((r) => setTimeout(r, 30));
    await el.updateComplete;

    expect((el as any)._actionTestResult).to.equal("error");
    const errMsg = (el as any)._actionTestError as string;
    expect(errMsg, "error message names both domains")
      .to.match(/button\.\*.*input_button\.\*|input_button\.\*.*button\.\*/);
  });

  it("Test button allows cross-domain services (homeassistant.turn_on, scene.*)", async () => {
    const { hass } = createMockHass({
      services: { homeassistant: { turn_on: {} }, light: { toggle: {} } },
    });
    // Override hass.states so the entity-exists check passes
    (hass as any).states = { "light.kitchen": { entity_id: "light.kitchen", state: "off" } };
    const el = await fixture<MaintenanceTaskDialog>(html`
      <maintenance-task-dialog
        .hass=${hass}
        ?completion-actions-enabled=${true}
      ></maintenance-task-dialog>
    `);
    await el.openCreate("entry_x");
    (el as any)._actionService = "homeassistant.turn_on";
    (el as any)._actionTargetEntity = "light.kitchen";
    await openTaskSection(el, "completion");

    const testBtn = el.shadowRoot!.querySelector<HTMLButtonElement>(
      "details.ca-section .ca-test-row button",
    );
    testBtn!.click();
    await new Promise((r) => setTimeout(r, 30));

    expect((el as any)._actionTestResult).to.equal("ok");
    expect((el as any)._actionTestError).to.equal("");
  });

  it("Test button errors when service is not registered in hass.services", async () => {
    const { el } = await mountDialog({ completionActions: true });
    await el.openCreate("entry_x");
    (el as any)._actionService = "imaginary.nope"; // not in SERVICES_FIXTURE
    await openTaskSection(el, "completion");
    const testBtn = el.shadowRoot!.querySelector<HTMLButtonElement>(
      "details.ca-section .ca-test-row button",
    );
    testBtn!.click();
    await new Promise((r) => setTimeout(r, 30));
    expect((el as any)._actionTestResult).to.equal("error");
    expect((el as any)._actionTestError).to.match(/not registered|nicht/i);
  });

  it("renders ha-form when the picked service has a schema", async () => {
    const { el } = await mountDialog({ completionActions: true });
    await el.openCreate("entry_x");
    (el as any)._actionService = "light.toggle";
    await openTaskSection(el, "completion");
    const actionSection = caSections(el)[0]!;
    // Two ha-form elements expected: the entity picker (always) + the
    // data-form (only when service has a schema, like light.toggle does).
    expect(
      actionSection.querySelector("ha-form.ca-data-form"),
      "data ha-form rendered for schemaed service",
    ).to.exist;
    expect(
      actionSection.querySelector("ms-textfield"),
      "no JSON fallback textfield when schema present",
    ).to.not.exist;
  });

  it("falls back to JSON textfield when the service has no schema", async () => {
    const { el } = await mountDialog({ completionActions: true });
    await el.openCreate("entry_x");
    (el as any)._actionService = "button.press"; // services.button.press has no fields
    await openTaskSection(el, "completion");
    const actionSection = caSections(el)[0]!;
    // v2.3.x: there's now an entity-picker ha-form (always present) PLUS
    // the optional data-form ha-form (only when service has a schema).
    // Disambiguate via the .ca-data-form class — the bare ha-form is the
    // entity picker and is always present.
    expect(
      actionSection.querySelector("ha-form.ca-data-form"),
      "no DATA ha-form when service has no fields",
    ).to.not.exist;
    expect(
      actionSection.querySelector("ms-textfield"),
      "JSON fallback textfield rendered (now ms-textfield)",
    ).to.exist;
  });

  it("Test button is disabled when service is empty", async () => {
    const { el } = await mountDialog({ completionActions: true });
    await el.openCreate("entry_x");
    await openTaskSection(el, "completion");
    const btn = el.shadowRoot!.querySelector<HTMLButtonElement>(
      "details.ca-section .ca-test-row button",
    );
    expect(btn?.disabled, "test button disabled with no service").to.be.true;
  });
});
