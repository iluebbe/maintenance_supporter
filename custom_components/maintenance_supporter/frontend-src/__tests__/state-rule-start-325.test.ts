/** Discussion #325: a state rule made on a state that already matches.
 *
 *  A rule "changes to present" on a sensor that reads "present" already
 *  waited for the next change: the task stayed OK while the timeline beside
 *  it said the state had been there since yesterday. Such a rule starts due
 *  now (helpers/state_rule_start.py), and the editor says so before the
 *  save. Pinned here: when the editor's twin of the server's rule says so
 *  (helpers/state-rule-start), and the sentence in the editor.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/task-dialog.js";
import { openedRule, sensorStartingDue, type OpenedRule, type StateRuleDraft } from "../helpers/state-rule-start.js";
import { t } from "../styles.js";
import { createMockHass, openTaskSection } from "./_test-utils.js";

const RINSE = "sensor.rinse_aid";
const SALT = "sensor.salt";
const STATES = { [RINSE]: { state: "present" }, [SALT]: { state: "ok" } };

function draft(over: Partial<StateRuleDraft> = {}): StateRuleDraft {
  return { entityIds: [RINSE], from: "", to: "present", changes: "", ...over };
}

function opened(over: Partial<OpenedRule> = {}): OpenedRule {
  return { type: "state_change", entityIds: [RINSE], from: [], to: ["present"], changes: 1, triggered: false, ...over };
}

describe("D#325: when a state rule starts due", () => {
  it("a new rule on a sensor that reads its To-state already", () => {
    expect(sensorStartingDue(STATES, draft(), null)).to.equal(RINSE);
  });

  it("compares the state as the server does: case and spaces do not count", () => {
    expect(sensorStartingDue({ [RINSE]: { state: "Present" } }, draft({ to: " present " }), null)).to.equal(RINSE);
    expect(sensorStartingDue(STATES, draft({ to: "PRESENT" }), null)).to.equal(RINSE);
  });

  it("any of several To-states, and the first of several sensors that reads one", () => {
    expect(sensorStartingDue(STATES, draft({ to: "low\npresent" }), null)).to.equal(RINSE);
    expect(sensorStartingDue(STATES, draft({ entityIds: [SALT, RINSE] }), null)).to.equal(RINSE);
    expect(sensorStartingDue(STATES, draft({ entityIds: [SALT, RINSE], to: "ok\npresent" }), null)).to.equal(SALT);
  });

  it("not while the sensor reads something else, or nothing usable", () => {
    expect(sensorStartingDue(STATES, draft({ to: "empty" }), null)).to.equal(null);
    expect(sensorStartingDue({ [RINSE]: { state: "unavailable" } }, draft({ to: "unavailable" }), null)).to.equal(null);
    expect(sensorStartingDue({ [RINSE]: { state: "unknown" } }, draft({ to: "unknown" }), null)).to.equal(null);
    expect(sensorStartingDue({}, draft(), null)).to.equal(null);
    expect(sensorStartingDue(null, draft(), null)).to.equal(null);
  });

  it("not a rule that waits for more: a From-side, several changes, no To-side", () => {
    expect(sensorStartingDue(STATES, draft({ from: "empty" }), null)).to.equal(null);
    expect(sensorStartingDue(STATES, draft({ changes: "2" }), null)).to.equal(null);
    expect(sensorStartingDue(STATES, draft({ to: "" }), null)).to.equal(null);
    expect(sensorStartingDue(STATES, draft({ changes: "1" }), null)).to.equal(RINSE);
  });

  it("a rule that is only saved again starts nothing", () => {
    expect(sensorStartingDue(STATES, draft(), opened())).to.equal(null);
    expect(sensorStartingDue(STATES, draft({ to: "Present" }), opened()), "the same state, typed another way").to.equal(null);
    expect(sensorStartingDue(STATES, draft({ changes: "1" }), opened())).to.equal(null);
  });

  it("a rule whose wait was changed does, unless the task is triggered", () => {
    expect(sensorStartingDue(STATES, draft(), opened({ to: ["empty"] }))).to.equal(RINSE);
    expect(sensorStartingDue(STATES, draft(), opened({ from: ["empty"] })), "the From-side was taken out").to.equal(RINSE);
    expect(sensorStartingDue(STATES, draft(), opened({ changes: 3 }))).to.equal(RINSE);
    expect(sensorStartingDue(STATES, draft(), opened({ attribute: "level" })), "it read an attribute").to.equal(RINSE);
    expect(sensorStartingDue(STATES, draft(), opened({ to: ["empty"], triggered: true }))).to.equal(null);
  });

  it("another kind of rule before, or other sensors, is a fresh rule", () => {
    expect(sensorStartingDue(STATES, draft(), opened({ type: "threshold" }))).to.equal(RINSE);
    expect(sensorStartingDue(STATES, draft(), opened({ entityIds: [SALT] }))).to.equal(RINSE);
    // In their order, as the server compares them.
    expect(sensorStartingDue(STATES, draft({ entityIds: [RINSE, SALT] }), opened({ entityIds: [SALT, RINSE] }))).to.equal(RINSE);
    expect(sensorStartingDue(STATES, draft(), opened({ type: "threshold", triggered: true })), "the server starts it over").to.equal(RINSE);
  });

  it("reads the rule a task was opened with", () => {
    expect(openedRule(null, false)).to.equal(null);
    expect(openedRule(undefined, true)).to.equal(null);
    expect(openedRule({ type: "state_change", entity_id: RINSE, trigger_to_state: ["low", "present"], trigger_from_state: "ok", trigger_target_changes: 2 } as never, true)).to.deep.equal({
      type: "state_change", entityIds: [RINSE], from: ["ok"], to: ["low", "present"], changes: 2, triggered: true,
    });
    expect(openedRule({ type: "state_change", entity_ids: [RINSE, SALT], trigger_to_state: "present" } as never, false)).to.deep.equal({
      type: "state_change", entityIds: [RINSE, SALT], from: [], to: ["present"], changes: 1, triggered: false,
    });
  });
});

type Dialog = HTMLElement & {
  updateComplete: Promise<unknown>;
  openEdit(entryId: string, task: unknown): Promise<void>;
  openCreate(entryId: string): Promise<void>;
  _entityPickerFallback: boolean;
  _scheduleType: string;
  _triggerType: string;
  _triggerEntityId: string;
  _triggerEntityIds: string[];
  _triggerFromState: string;
  _triggerToState: string;
  _triggerTargetChanges: string;
  _triggerForMinutes: string;
};

function task(rule: Record<string, unknown>, over: Record<string, unknown> = {}) {
  return {
    id: "t1", name: "Refill rinse aid", type: "custom", schedule_type: "sensor_based", warning_days: 7, enabled: true,
    trigger_config: { entity_id: RINSE, entity_ids: [RINSE], type: "state_change", trigger_target_changes: 1, ...rule },
    ...over,
  };
}

async function editor(): Promise<Dialog> {
  const { hass } = createMockHass({
    states: { [RINSE]: { state: "present", attributes: { friendly_name: "Rinse aid" } }, [SALT]: { state: "ok" } },
  });
  const el = await fixture<Dialog>(html`<maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>`);
  await el.updateComplete;
  return el;
}

async function shown(el: Dialog): Promise<string | null> {
  el._entityPickerFallback = true;
  await openTaskSection(el, "trigger");
  await el.updateComplete;
  return el.shadowRoot!.querySelector(".trigger-live-hint.starts-due")?.textContent?.trim() ?? null;
}

describe("D#325: the editor says that the rule starts due", () => {
  it("a rule changed to the state the sensor reads: triggered as soon as it is saved", async () => {
    const el = await editor();
    await el.openEdit("e1", task({ trigger_to_state: "empty" }));
    expect(await shown(el), "it waits for another state: nothing to say").to.equal(null);
    el._triggerToState = "present";
    const said = await shown(el);
    expect(said).to.equal(t("state_rule_starts_due", "en").replace("{name}", "Rinse aid").replace("{state}", "present"));
    expect(el.shadowRoot!.querySelector(".trigger-live-hint.starts-due")!.getAttribute("role")).to.equal("status");
  });

  it("with a hold time it says that the state has to last", async () => {
    const el = await editor();
    await el.openEdit("e1", task({ trigger_to_state: "empty" }));
    el._triggerToState = "present";
    el._triggerForMinutes = "30";
    expect(await shown(el)).to.equal(t("state_rule_starts_due_hold", "en").replace("{name}", "Rinse aid").replace("{state}", "present"));
  });

  it("says nothing for the rule as it was saved, nor while the task is triggered", async () => {
    const el = await editor();
    await el.openEdit("e1", task({ trigger_to_state: "present" }));
    expect(await shown(el), "saved again: starts nothing").to.equal(null);

    await el.openEdit("e1", task({ trigger_to_state: "empty" }, { trigger_active: true }));
    el._triggerToState = "present";
    expect(await shown(el), "triggered: its count stays").to.equal(null);
  });

  it("says nothing once a From-side or a count makes the rule wait", async () => {
    const el = await editor();
    await el.openEdit("e1", task({ trigger_to_state: "empty" }));
    el._triggerToState = "present";
    el._triggerFromState = "empty";
    expect(await shown(el)).to.equal(null);
    el._triggerFromState = "";
    el._triggerTargetChanges = "3";
    expect(await shown(el)).to.equal(null);
    el._triggerTargetChanges = "1";
    expect(await shown(el)).to.not.equal(null);
  });

  it("a new task: the rule is fresh, whatever was opened before", async () => {
    const el = await editor();
    await el.openEdit("e1", task({ trigger_to_state: "present" }));
    await el.openCreate("e1");
    el._scheduleType = "sensor_based";
    el._triggerType = "state_change";
    el._triggerEntityId = RINSE;
    el._triggerEntityIds = [RINSE];
    el._triggerToState = "present";
    el._triggerTargetChanges = "1";
    expect(await shown(el)).to.contain("Rinse aid");
  });
});
