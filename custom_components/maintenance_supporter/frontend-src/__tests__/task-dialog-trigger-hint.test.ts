/**
 * <maintenance-task-dialog>: the live "what happens next" trigger hint.
 *
 * The sensor-based trigger form reads the bound entity's CURRENT state and
 * spells out the semantics (a delta counter counts from the current reading,
 * not from zero, and restarts after each completion). Pins: the hint renders
 * with the live value + computed due point, updates per trigger type, and
 * stays absent when no entity/state is available.
 *
 * The hint is in the sensor rule's section (the row "trigger"), which the
 * tests open: the dialog shows one section at a time.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/task-dialog.js";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import { createMockHass, openTaskSection } from "./_test-utils.js";

async function mountCreate(states: Record<string, unknown>, language = "en"): Promise<MaintenanceTaskDialog> {
  const { hass } = createMockHass({ states, language });
  const el = await fixture<MaintenanceTaskDialog>(html`
    <maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>
  `);
  el.openCreate("e1", []);
  await el.updateComplete;
  (el as any)._scheduleType = "sensor_based";
  // Past the start screen, on the sensor rule's section.
  await openTaskSection(el, "trigger");
  return el;
}

const hint = (el: MaintenanceTaskDialog): string | null =>
  el.shadowRoot!.querySelector(".trigger-live-hint:not(.starts-due)")?.textContent?.trim() ?? null;

describe("task-dialog live trigger hint", () => {
  it("delta counter: shows current reading, computed due point, and restart semantics", async () => {
    const el = await mountCreate({
      "sensor.pump_hours": { state: "660", attributes: { unit_of_measurement: "h" } },
    });
    (el as any)._triggerEntityId = "sensor.pump_hours";
    (el as any)._triggerEntityIds = ["sensor.pump_hours"];
    (el as any)._triggerType = "counter";
    (el as any)._triggerDeltaMode = true;
    (el as any)._triggerTargetValue = "100";
    await el.updateComplete;
    const text = hint(el)!;
    expect(text, "hint rendered").to.not.equal(null);
    expect(text).to.include("660 h"); // current reading
    expect(text).to.include("760 h"); // computed due point (660 + 100)
  });

  it("threshold: shows current value and the above-target", async () => {
    const el = await mountCreate({
      "sensor.pressure": { state: "1.2", attributes: { unit_of_measurement: "bar" } },
    });
    (el as any)._triggerEntityId = "sensor.pressure";
    (el as any)._triggerEntityIds = ["sensor.pressure"];
    (el as any)._triggerType = "threshold";
    (el as any)._triggerAbove = "1.5";
    await el.updateComplete;
    const text = hint(el)!;
    expect(text).to.include("1.2 bar");
    expect(text).to.include("1.5 bar");
  });

  it("threshold: names the = and ≠ limits too (consistency audit 2026-10-16)", async () => {
    // All limits are OR-combined; the hint named only above / below, and an
    // =-only trigger showed no hint at all.
    const el = await mountCreate({
      "sensor.filter_days_left": { state: "42", attributes: { unit_of_measurement: "d" } },
    });
    (el as any)._triggerEntityId = "sensor.filter_days_left";
    (el as any)._triggerEntityIds = ["sensor.filter_days_left"];
    (el as any)._triggerType = "threshold";
    (el as any)._triggerBelow = "3";
    (el as any)._triggerEquals = "360";
    await el.updateComplete;
    let text = hint(el)!;
    expect(text).to.include("falls below 3 d");
    expect(text).to.include("reads exactly 360 d");

    (el as any)._triggerBelow = "";
    (el as any)._triggerEquals = "";
    (el as any)._triggerNotEquals = "0";
    await el.updateComplete;
    text = hint(el)!;
    expect(text, "a ≠-only trigger still gets its hint").to.not.equal(null);
    expect(text).to.include("anything but 0 d");
  });

  it("writes a percentage the way Home Assistant does (DRY audit 2026-11-07, FE7-B4)", async () => {
    const tank = { "sensor.tank": { state: "58", attributes: { unit_of_measurement: "%" } } };
    for (const [lang, now, limit] of [["en", "58%", "60%"], ["de", "58 %", "60 %"]]) {
      const el = await mountCreate(tank, lang);
      (el as any)._triggerEntityId = "sensor.tank";
      (el as any)._triggerEntityIds = ["sensor.tank"];
      (el as any)._triggerType = "threshold";
      (el as any)._triggerBelow = "60";
      await el.updateComplete;
      const text = hint(el)!;
      expect(text, lang).to.include(now);
      expect(text, lang).to.include(limit);
    }
  });

  it("formats the figures in the user's number format (bug review 2026-09-04)", async () => {
    // Decimal comma + thousands separators for a de user — like the entity
    // card next to the dialog; the hint used raw String(n).
    const el = await mountCreate(
      {
        "sensor.odometer": { state: "100000", attributes: { unit_of_measurement: "km" } },
        "sensor.pressure": { state: "1.25", attributes: { unit_of_measurement: "bar" } },
      },
      "de",
    );
    (el as any)._triggerEntityId = "sensor.odometer";
    (el as any)._triggerEntityIds = ["sensor.odometer"];
    (el as any)._triggerType = "counter";
    (el as any)._triggerDeltaMode = true;
    (el as any)._triggerTargetValue = "15000";
    await el.updateComplete;
    let text = hint(el)!;
    expect(text).to.include("100.000 km");
    expect(text).to.include("115.000 km");
    expect(text).to.include("15.000 km");

    (el as any)._triggerEntityId = "sensor.pressure";
    (el as any)._triggerEntityIds = ["sensor.pressure"];
    (el as any)._triggerType = "threshold";
    (el as any)._triggerAbove = "1.5";
    await el.updateComplete;
    text = hint(el)!;
    expect(text).to.include("1,3 bar"); // 1.25 rounded to one decimal, decimal comma
    expect(text).to.include("1,5 bar");
  });

  it("renders nothing without a bound entity or without targets", async () => {
    const el = await mountCreate({
      "sensor.pressure": { state: "1.2", attributes: {} },
    });
    (el as any)._triggerType = "threshold";
    (el as any)._triggerAbove = "1.5"; // target set, but NO entity
    await el.updateComplete;
    expect(!!el.shadowRoot!.querySelector(".rules-sidebar.open .trigger-section"), "the sensor rule's section is open").to.equal(true);
    expect(hint(el)).to.equal(null);

    (el as any)._triggerEntityId = "sensor.pressure";
    (el as any)._triggerEntityIds = ["sensor.pressure"];
    (el as any)._triggerAbove = ""; // entity set, but no target
    await el.updateComplete;
    expect(hint(el)).to.equal(null);
  });

  it("#156: below > above shows the overlap warning and blocks save (the limits are OR-ed)", async () => {
    const { hass, sent } = createMockHass({
      states: { "sensor.low_count": { state: "1", attributes: { unit_of_measurement: "batteries" } } },
      handlers: { "maintenance_supporter/task/create": () => ({ task_id: "new1" }) },
    });
    const el = await fixture<MaintenanceTaskDialog>(html`
      <maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>
    `);
    el.openCreate("e1", []);
    await el.updateComplete;
    (el as any)._scheduleType = "sensor_based";
    await openTaskSection(el, "trigger");
    (el as any)._name = "Replace batteries";
    (el as any)._triggerEntityId = "sensor.low_count";
    (el as any)._triggerEntityIds = ["sensor.low_count"];
    (el as any)._triggerType = "threshold";
    (el as any)._triggerAbove = "0";
    (el as any)._triggerBelow = "5";
    await el.updateComplete;
    const warn = el.shadowRoot!.querySelector(".trigger-live-hint.warn");
    expect(!!warn, "overlap warning rendered").to.equal(true);
    expect(warn!.textContent).to.include("can never recover");
    // The regular hint still lists both limits above the warning.
    expect(hint(el)).to.include("0 batteries");

    await (el as any)._save();
    expect(sent.some((m) => m.type === "maintenance_supporter/task/create"), "save blocked").to.be.false;
    expect(el.shadowRoot!.querySelector(".error")?.textContent).to.include("can never recover");

    // A real band (below < above) or equal limits carry no warning.
    (el as any)._triggerBelow = "0";
    await el.updateComplete;
    expect(!!el.shadowRoot!.querySelector(".trigger-live-hint.warn")).to.equal(false);
    (el as any)._triggerAbove = "5";
    await el.updateComplete;
    expect(!!el.shadowRoot!.querySelector(".trigger-live-hint.warn")).to.equal(false);
  });

  it("editing a delta task uses the since-last-completion wording (baseline is not the current reading)", async () => {
    const { hass } = createMockHass({
      states: { "sensor.pump_hours": { state: "660", attributes: { unit_of_measurement: "h" } } },
    });
    const el = await fixture<MaintenanceTaskDialog>(html`
      <maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>
    `);
    await el.openEdit("e1", {
      id: "t1", name: "Service", type: "custom",
      schedule_type: "sensor_based", warning_days: 7, enabled: true,
      trigger_config: {
        type: "counter", entity_id: "sensor.pump_hours", entity_ids: ["sensor.pump_hours"],
        trigger_target_value: 100, trigger_delta_mode: true,
      },
    } as any);
    await openTaskSection(el, "trigger");
    const text = hint(el)!;
    expect(text, "hint rendered in edit mode").to.not.equal(null);
    // Must NOT claim the count starts at the current reading (the stored
    // baseline is the last completion, not "now") — no computed 760 h.
    expect(text).to.not.include("760");
    expect(text).to.include("100 h");
  });
});

describe("task-dialog state-change latch hint (#167)", () => {
  const latchHint = (el: MaintenanceTaskDialog): boolean =>
    [...el.shadowRoot!.querySelectorAll(".field-help")].some((n) => /latch/i.test(n.textContent || ""));

  it("explains the latch (incl. the from-only recovery) for a single transition with a pattern", async () => {
    const el = await mountCreate({ "sensor.dock_error": { state: "ok", attributes: {} } });
    (el as any)._triggerEntityId = "sensor.dock_error";
    (el as any)._triggerEntityIds = ["sensor.dock_error"];
    (el as any)._triggerType = "state_change";
    (el as any)._triggerFromState = "ok";
    (el as any)._triggerTargetChanges = "1";
    await el.updateComplete;
    expect(latchHint(el), "from-only, target 1").to.equal(true);

    (el as any)._triggerTargetChanges = "3";
    await el.updateComplete;
    expect(latchHint(el), "a counter is no latch").to.equal(false);

    (el as any)._triggerTargetChanges = "";
    (el as any)._triggerFromState = "";
    await el.updateComplete;
    expect(latchHint(el), "no pattern = no latch semantics").to.equal(false);
  });
});

describe("task-dialog live trigger hint: states in Home Assistant's words", () => {
  const SALT = "binary_sensor.dishwasher_salt";
  const shown: Record<string, string> = { on: "Problem", off: "OK" };
  const attributeShown: Record<string, string> = { eco: "Eco" };

  /** Home Assistant's own wording functions, as the panel's hass has them. */
  function wordsLikeHa(el: MaintenanceTaskDialog): void {
    const hass = (el as any).hass;
    hass.formatEntityState = (_so: unknown, state: string) => shown[state] ?? state;
    hass.formatEntityAttributeValue = (_so: unknown, _attribute: string, value: string) => attributeShown[value] ?? value;
  }

  async function stateRule(to: string, states: Record<string, unknown>, attribute = ""): Promise<string> {
    const el = await mountCreate(states);
    wordsLikeHa(el);
    const id = Object.keys(states)[0];
    (el as any)._triggerEntityId = id;
    (el as any)._triggerEntityIds = [id];
    (el as any)._triggerType = "state_change";
    (el as any)._triggerToState = to;
    (el as any)._triggerTargetChanges = "1";
    (el as any)._triggerAttribute = attribute;
    await el.updateComplete;
    return hint(el)!;
  }

  it("a state rule names the state it waits for and the current one as Home Assistant shows them", async () => {
    const text = await stateRule("off", { [SALT]: { state: "on", attributes: { device_class: "problem" } } });
    expect(text).to.include("change(s) to “OK”");
    expect(text).to.include("Current state: Problem.");
    expect(text, "no stored state is left in the line").to.not.match(/\b(on|off)\b/);
  });

  it("several states it waits for are each said in words", async () => {
    const text = await stateRule("on\noff", { [SALT]: { state: "unavailable", attributes: {} } });
    expect(text).to.include("Problem");
    expect(text).to.include("OK");
    expect(text).to.not.match(/“[^”]*\b(on|off)\b[^”]*”/);
  });

  it("a rule on an attribute names the attribute's value, and unknown when the entity has none", async () => {
    const text = await stateRule("eco", { "climate.hall": { state: "heat", attributes: { preset_mode: "eco" } } }, "preset_mode");
    expect(text).to.include("change(s) to “Eco”");
    expect(text).to.include("Current state: Eco.");
    expect(text, "the entity's own state is not what the rule reads").to.not.include("heat");

    const without = await stateRule("eco", { "climate.hall": { state: "heat", attributes: {} } }, "preset_mode");
    expect(without).to.include("change(s) to “Eco”");
    expect(without).to.include("Current state: unknown.");
    expect(without).to.not.include("heat");
  });

  it("a state that Home Assistant has no words for stays as it is stored", async () => {
    const text = await stateRule("docked", { "sensor.dock": { state: "cleaning", attributes: {} } });
    expect(text).to.include("change(s) to “docked”");
    expect(text).to.include("Current state: cleaning.");
  });

  it("a runtime rule says the current state in words", async () => {
    const el = await mountCreate({ "switch.pump": { state: "on", attributes: {} } });
    wordsLikeHa(el);
    (el as any)._triggerEntityId = "switch.pump";
    (el as any)._triggerEntityIds = ["switch.pump"];
    (el as any)._triggerType = "runtime";
    (el as any)._triggerRuntimeHours = "100";
    await el.updateComplete;
    expect(hint(el)).to.include("Current state: Problem.");
  });
});
