/**
 * The task dialog's render() has no side effect.
 *
 * The attribute dropdowns of the sensor rule section (a compound rule's
 * conditions, "Show with the task", the environmental sensor) read a cache
 * of entity attributes. Until the dialog was split (task-dialog/*.ts) the
 * three templates asked for a missing entry themselves, while rendering.
 * The dialog now asks in willUpdate, when the entities the section shows
 * change; the cache guard (one request per entity, also while it runs and
 * after it failed) is the same.
 *
 * Pinned here:
 *   (a) rendering again does not ask again;
 *   (b) the request still goes out when an entity changes, and for a task
 *       opened with such an entity, as soon as its section is on screen
 *       (never before: the request was always the section's);
 *   (c) render() called by hand on a prepared element asks for nothing.
 */

import { expect, fixture, html } from "@open-wc/testing";
import { render as litRender } from "lit";
import "../components/task-dialog.js";
import { createMockHass, openTaskSection, type CreateMockHassResult, type WsHandler } from "./_test-utils.js";

const ATTRIBUTES = "maintenance_supporter/entity/attributes";

type Dialog = HTMLElement & {
  hass: unknown;
  environmentalFeature: boolean;
  updateComplete: Promise<unknown>;
  requestUpdate(): void;
  render(): unknown;
  openEdit(entryId: string, task: unknown): Promise<void>;
  _open: boolean;
  _betaStep: string;
  _ruleSel: string | null;
  _scheduleType: string;
  _triggerType: string;
  _name: string;
  _triggerEntityId: string;
  _triggerEntityIds: string[];
  _environmentalEntity: string;
  _compoundConditions: Array<Record<string, unknown>>;
  _patchCondition(index: number, patch: Record<string, unknown>): void;
  _addCondition(): void;
};

const COMPOUND_TASK = {
  id: "t1", name: "Pump", type: "custom", enabled: true, schedule_type: "sensor_based", warning_days: 7,
  trigger_config: {
    type: "compound", compound_logic: "AND",
    conditions: [
      { type: "threshold", entity_id: "sensor.flow", entity_ids: ["sensor.flow"], trigger_below: 2 },
      { type: "threshold", entity_id: "sensor.pressure", entity_ids: ["sensor.pressure"], trigger_above: 5 },
    ],
  },
  adaptive_config: { environmental_entity: "sensor.outdoor" },
};

const FLAT_TASK = {
  id: "t2", name: "Filter", type: "custom", enabled: true, schedule_type: "sensor_based", warning_days: 7,
  trigger_config: { type: "threshold", entity_id: "sensor.dust", entity_ids: ["sensor.dust"], trigger_above: 40 },
};

/** The entity attribute requests sent so far, by entity. */
function asked(mock: CreateMockHassResult): string[] {
  return mock.sent.filter((m) => m.type === ATTRIBUTES).map((m) => String(m.entity_id));
}

const answer: WsHandler = (msg) => ({
  domain: "sensor",
  suggested_attributes: [`${String(msg.entity_id).split(".")[1]}_level`],
  available_attributes: [{ name: `${String(msg.entity_id).split(".")[1]}_level`, value: 1, numeric: true }],
});

async function mountDialog(handler: WsHandler = answer): Promise<{ el: Dialog; mock: CreateMockHassResult }> {
  const mock = createMockHass({ handlers: { [ATTRIBUTES]: handler } });
  const host = await fixture<HTMLElement>(html`<div></div>`);
  const el = document.createElement("maintenance-task-dialog") as Dialog;
  el.hass = mock.hass;
  el.environmentalFeature = true;
  host.appendChild(el);
  return { el, mock };
}

/** Let the answers land and the dialog draw them. */
async function settle(el: Dialog): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
}

describe("task dialog: rendering asks for nothing", () => {
  it("(a) drawing the sensor rule section again does not ask again", async () => {
    const { el, mock } = await mountDialog();
    await el.openEdit("e1", structuredClone(COMPOUND_TASK));
    await openTaskSection(el, "trigger");
    await settle(el);
    // Each condition's entity and the environmental sensor, once each: the
    // "Show with the task" field reads the same entities' answers.
    expect(asked(mock)).to.deep.equal(["sensor.flow", "sensor.pressure", "sensor.outdoor"]);
    // The answers reached the dropdowns.
    const options = [...el.shadowRoot!.querySelectorAll("option")].map((o) => o.getAttribute("value"));
    expect(options).to.include.members(["flow_level", "pressure_level", "outdoor_level"]);

    for (let i = 0; i < 3; i++) {
      el.requestUpdate();
      await el.updateComplete;
    }
    el._name = "Pump, renamed";
    await settle(el);
    // Closing the section and opening it again draws it anew.
    await openTaskSection(el, "task");
    await openTaskSection(el, "trigger");
    await settle(el);
    expect(asked(mock)).to.deep.equal(["sensor.flow", "sensor.pressure", "sensor.outdoor"]);
  });

  it("(a) neither while the request runs, nor after it failed", async () => {
    let fail: (e: Error) => void = () => undefined;
    const pending = new Promise<unknown>((_resolve, reject) => { fail = reject; });
    const { el, mock } = await mountDialog(() => pending);
    await el.openEdit("e1", structuredClone(COMPOUND_TASK));
    await openTaskSection(el, "trigger");
    el.requestUpdate();
    await el.updateComplete;
    el.requestUpdate();
    await el.updateComplete;
    expect(asked(mock)).to.deep.equal(["sensor.flow", "sensor.pressure", "sensor.outdoor"]);

    fail(new Error("no such entity"));
    await settle(el);
    el.requestUpdate();
    await el.updateComplete;
    await openTaskSection(el, "task");
    await openTaskSection(el, "trigger");
    await settle(el);
    expect(asked(mock)).to.deep.equal(["sensor.flow", "sensor.pressure", "sensor.outdoor"]);
    // A failed read leaves the text field, as before.
    expect(el.shadowRoot!.querySelector(".detail-attribute-input") !== null).to.equal(true);
  });

  it("(b) a task opened with such entities: asked when its section comes on screen, not before", async () => {
    const { el, mock } = await mountDialog();
    await el.openEdit("e1", structuredClone(COMPOUND_TASK));
    await settle(el);
    // Open on the rows, no section: nothing asked yet (a compound rule has
    // no primary entity, so the opening itself asks for none either).
    expect(el._ruleSel).to.equal(null);
    expect(asked(mock)).to.deep.equal([]);
    await openTaskSection(el, "schedule");
    await settle(el);
    expect(asked(mock)).to.deep.equal([]);

    await openTaskSection(el, "trigger");
    await settle(el);
    expect(asked(mock)).to.deep.equal(["sensor.flow", "sensor.pressure", "sensor.outdoor"]);
  });

  it("(b) a task opened with its sensor rule section already on screen", async () => {
    const { el, mock } = await mountDialog();
    // The section stays selected over the opening (what a caller that
    // opens the dialog on the rule does).
    await el.openEdit("e1", structuredClone(COMPOUND_TASK));
    el._ruleSel = "trigger";
    await settle(el);
    expect(asked(mock)).to.deep.equal(["sensor.flow", "sensor.pressure", "sensor.outdoor"]);
  });

  it("(b) a changed entity is asked for, once: a condition's, a new condition's, the environmental sensor", async () => {
    const { el, mock } = await mountDialog();
    await el.openEdit("e1", structuredClone(COMPOUND_TASK));
    await openTaskSection(el, "trigger");
    await settle(el);
    const before = asked(mock).length;

    el._patchCondition(0, { entityIds: "sensor.level, sensor.spare" });
    await settle(el);
    // The condition's first entity (its attribute field) and every entity
    // of it ("Show with the task").
    expect(asked(mock).slice(before)).to.deep.equal(["sensor.level", "sensor.spare"]);

    el._addCondition();
    await settle(el);
    expect(asked(mock).slice(before)).to.deep.equal(["sensor.level", "sensor.spare"]);
    el._patchCondition(2, { entityIds: "sensor.third" });
    await settle(el);
    expect(asked(mock).slice(before)).to.deep.equal(["sensor.level", "sensor.spare", "sensor.third"]);

    el._environmentalEntity = "sensor.indoor";
    await settle(el);
    expect(asked(mock).slice(before)).to.deep.equal(["sensor.level", "sensor.spare", "sensor.third", "sensor.indoor"]);

    // Back to an entity already answered: no second request.
    el._environmentalEntity = "sensor.outdoor";
    el._patchCondition(0, { entityIds: "sensor.flow" });
    await settle(el);
    expect(asked(mock).slice(before)).to.deep.equal(["sensor.level", "sensor.spare", "sensor.third", "sensor.indoor"]);
    const options = [...el.shadowRoot!.querySelectorAll("option")].map((o) => o.getAttribute("value"));
    expect(options).to.include.members(["flow_level", "third_level", "outdoor_level"]);
  });

  it("(b) a plain sensor rule: its entity for \"Show with the task\", and the next one picked", async () => {
    const { el, mock } = await mountDialog();
    await el.openEdit("e1", structuredClone(FLAT_TASK));
    await settle(el);
    // The opening reads the rule's entity for its own attribute field.
    expect(asked(mock)).to.deep.equal(["sensor.dust"]);
    await openTaskSection(el, "trigger");
    await settle(el);
    // The section's own cache asks once more (as it always did), then stays.
    expect(asked(mock)).to.deep.equal(["sensor.dust", "sensor.dust"]);
    el.requestUpdate();
    await settle(el);
    expect(asked(mock)).to.deep.equal(["sensor.dust", "sensor.dust"]);
    expect(el.shadowRoot!.querySelector(".detail-attribute-select") !== null).to.equal(true);

    el._triggerEntityId = "sensor.pollen";
    el._triggerEntityIds = ["sensor.pollen", "sensor.dust"];
    await settle(el);
    expect(asked(mock)).to.deep.equal(["sensor.dust", "sensor.dust", "sensor.pollen"]);
  });

  it("(b) an entity changed while the section is closed is asked for when it opens", async () => {
    const { el, mock } = await mountDialog();
    await el.openEdit("e1", structuredClone(COMPOUND_TASK));
    await openTaskSection(el, "trigger");
    await settle(el);
    const before = asked(mock).length;
    await openTaskSection(el, "task");
    el._environmentalEntity = "sensor.cellar";
    await settle(el);
    expect(asked(mock).slice(before)).to.deep.equal([]);
    await openTaskSection(el, "trigger");
    await settle(el);
    expect(asked(mock).slice(before)).to.deep.equal(["sensor.cellar"]);
  });

  it("(c) render() called by hand sends nothing", async () => {
    let calls = 0;
    const count = () => { calls += 1; return new Promise<unknown>(() => undefined); };
    // Never connected: no update cycle runs, only the render() calls below.
    const el = document.createElement("maintenance-task-dialog") as Dialog;
    el.hass = {
      language: "en",
      states: {},
      callWS: count,
      callService: count,
      connection: { sendMessagePromise: count, subscribeMessage: count, addEventListener: () => undefined, removeEventListener: () => undefined },
    };
    el.environmentalFeature = true;
    el._open = true;
    el._betaStep = "form";
    el._ruleSel = "trigger";
    el._scheduleType = "sensor_based";
    el._triggerType = "compound";
    el._addCondition();
    el._addCondition();
    el._patchCondition(0, { entityIds: "sensor.flow" });
    el._patchCondition(1, { entityIds: "sensor.pressure" });
    el._environmentalEntity = "sensor.outdoor";

    const into = document.createElement("div");
    litRender(el.render(), into);
    litRender(el.render(), into);
    // The section with its three attribute fields was drawn …
    expect(into.querySelectorAll(".compound-condition").length).to.equal(2);
    expect(into.querySelector(".detail-attribute-input") !== null).to.equal(true);
    expect(into.querySelectorAll("ms-textfield").length).to.be.greaterThan(3);
    // … and nothing went out.
    expect(calls).to.equal(0);

    // The plain rule's fields the same.
    el._compoundConditions = [];
    el._triggerType = "threshold";
    el._triggerEntityId = "sensor.dust";
    el._triggerEntityIds = ["sensor.dust"];
    litRender(el.render(), into);
    expect(into.querySelector(".detail-attribute-input") !== null).to.equal(true);
    expect(calls).to.equal(0);
  });
});
