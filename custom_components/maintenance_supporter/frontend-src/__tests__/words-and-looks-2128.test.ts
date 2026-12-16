/** Roadmap round of December 2026, what is said and how it looks: a schedule
 *  is only an "interval" where it is one, a rule's states stand in words, an
 *  idle rule shows how far it is, more used than in stock is said, chips and
 *  dialog titles end in an ellipsis, and every box and every form's buttons
 *  are Home Assistant's.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import "../components/complete-dialog.js";
import "../components/ms-cost-input.js";
import "../components/ms-part-use.js";
import "../components/object-dialog.js";
import "../components/task-dialog.js";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import type { MaintenanceObjectDialog } from "../components/object-dialog";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import { ellipsizeAdaptiveTitle } from "../helpers/dialog-title.js";
import { ruleStateWords, stateInWords } from "../helpers/state-text.js";
import { completionSentence, conditionText, triggerSentence, type RuleDraft } from "../helpers/task-rules.js";
import { triggerValueText } from "../helpers/trigger-value.js";
import { renderHistoryEntry } from "../renderers/history.js";
import { renderTriggerProgress } from "../renderers/progress.js";
import { scheduleFact } from "../styles.js";
import type { HistoryEntry, HomeAssistant, TaskRow, TriggerConfig } from "../types";
import { createMockHass, DEFAULT_SETTINGS_RESPONSE } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";

const WORDS: Record<string, string> = { on: "Problem", off: "OK" };
const DOOR = "binary_sensor.door";
const hassWithWords = () => ({
  language: "en",
  states: { [DOOR]: { entity_id: DOOR, state: "off", attributes: {} } },
  formatEntityState: (_so: unknown, state: string) => WORDS[state] ?? state,
  formatEntityAttributeValue: (_so: unknown, attribute: string, value: string) => `${attribute}:${value}`,
}) as unknown as HomeAssistant;

describe("the schedule as a fact", () => {
  it("is an interval only where it repeats after a span", () => {
    expect(scheduleFact({ schedule_type: "time_based", interval_days: 90 } as never, "en").label).to.equal("Interval");
    expect(scheduleFact({ schedule: { kind: "interval", every: 3, unit: "months" }, schedule_type: "time_based" } as never, "en").label).to.equal("Interval");
    for (const other of [
      { schedule: { kind: "weekdays", weekdays: [0] }, schedule_type: "time_based" },
      { schedule: { kind: "day_of_month", day: 3 }, schedule_type: "time_based" },
      { schedule_type: "sensor_based", interval_days: 180 },
      { schedule_type: "manual" },
    ]) {
      expect(scheduleFact(other as never, "en").label, JSON.stringify(other)).to.equal("Schedule");
    }
  });

  it("a one-time task is one, not its due date again", () => {
    for (const once of [{ schedule: { kind: "one_time", due_date: "2026-12-20" }, schedule_type: "one_time" }, { schedule_type: "one_time", due_date: "2026-12-20" }]) {
      const { label, value } = scheduleFact(once as never, "en");
      expect([label, value]).to.deep.equal(["Schedule", "One-time"]);
    }
  });
});

describe("states in words", () => {
  const rule = { type: "state_change", entity_ids: [DOOR], trigger_from_state: "off", trigger_to_state: "on" } as unknown as TriggerConfig;

  it("as Home Assistant names them; an entity that is gone keeps what is stored", () => {
    const hass = hassWithWords();
    expect(stateInWords(hass, DOOR, "on")).to.equal("Problem");
    expect(stateInWords(hass, DOOR, "open", "handle")).to.equal("handle:open");
    expect(stateInWords(hass, "binary_sensor.gone", "on")).to.equal("on");
    expect(stateInWords({ ...hass, formatEntityState: () => { throw new Error("no"); } } as never, DOOR, "on")).to.equal("on");
    expect(stateInWords(undefined, DOOR, "on")).to.equal("on");
  });

  it("in the rule's sentence and in the history", () => {
    const words = ruleStateWords(hassWithWords(), rule);
    expect(conditionText(rule, null, "en", (s) => words(DOOR, s))).to.equal("changes from OK · changes to Problem");
    expect(conditionText(rule, null, "en")).to.equal("changes from off · changes to on");
    const entry = { type: "triggered", timestamp: "2026-12-01T10:00:00+00:00", trigger_change: { entity: DOOR, from: "off", to: "on" } } as unknown as HistoryEntry;
    const said = triggerValueText(entry, "en", { stateRule: true, stateWords: words });
    expect(said).to.contain("OK → Problem");
    // The history's entry brings the words along itself.
    const box = document.createElement("div");
    render(renderHistoryEntry(entry, {
      lang: "en", hass: hassWithWords(), filter: null, search: "", currencySymbol: "€", setFilter: () => undefined, setSearch: () => undefined,
      task: { trigger_config: rule },
    } as never), box);
    expect(box.textContent).to.contain("OK → Problem");
  });

  it("in the editor's row, with the sensor the draft names", () => {
    const draft = {
      triggerEntityIds: [DOOR], triggerUnit: null, compoundLogic: "AND", compoundCount: 0,
      trigger: { type: "state_change", fromState: "", toState: "on", targetChanges: "", forMinutes: "", attribute: "" },
    } as unknown as Parameters<typeof triggerSentence>[0];
    expect(triggerSentence(draft, "en", (id, s) => `${id}=${s}`)).to.equal(`changes to ${DOOR}=on`);
    expect(triggerSentence(draft, "en")).to.equal("changes to on");
  });
});

describe("how a task gets done, in the editor's row", () => {
  const ctx = { lang: "en", entityName: (id: string) => id, userName: (id: string) => id };
  const text = (over: Partial<RuleDraft>) => completionSentence({
    scheduleType: "sensor_based", completeWhenEntity: "", completeWhenState: "", completeWhenFor: "", allowSkip: true,
    quickOn: false, requiredCount: 0, checklistCount: 0, partsCount: 0, requireTagScan: false, ...over,
  } as RuleDraft, ctx).text;

  it("a rule that records the completion itself is not \"by hand\"", () => {
    expect(text({ completesOnRecovery: true })).to.equal("Auto-complete when the sensor recovers");
    expect(text({ completesOnRecovery: false })).to.match(/^By hand/);
    expect(text({ completesOnRecovery: true, scheduleType: "time_based" }), "a rule that was switched off").to.match(/^By hand/);
    expect(text({ completesOnRecovery: true, completeWhenEntity: "sensor.x", completeWhenState: "done" })).to.contain("sensor.x");
  });
});

describe("the cost field", () => {
  it("keeps room for the amount where its column is narrow", async () => {
    const box = await fixture<HTMLElement>(html`<div style="width: 150px"><ms-cost-input .lang=${"de"} .value=${"12"}></ms-cost-input></div>`);
    const el = box.querySelector("ms-cost-input")!;
    await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    expect(el.shadowRoot!.querySelector(".amount")!.getBoundingClientRect().width).to.be.at.least(88);
  });
});

describe("an idle rule's progress", () => {
  const draw = (over: Record<string, unknown>) => {
    const box = document.createElement("div");
    render(renderTriggerProgress({ trigger_config: { type: "idle", entity_ids: ["sensor.meter"], trigger_idle_days: 7 }, ...over } as unknown as TaskRow, { lang: "en" }), box);
    return box;
  };

  it("stands in the row: days so far of the days asked for", () => {
    const box = draw({ trigger_current_value: 2.31, trigger_entity_info: { unit_of_measurement: "m³" } });
    const said = box.textContent!.replace(/\s+/g, " ").trim();
    expect(said).to.contain("2.3 / 7 days");
    expect(said, "not in the meter's unit").to.not.contain("m³");
    const fill = box.querySelector<HTMLElement>(".trigger-progress-fill")!;
    expect(parseFloat(fill.style.width)).to.be.within(32, 34);
  });

  it("nothing known, nothing drawn", () => {
    expect(draw({ trigger_current_value: null }).querySelector(".trigger-progress") === null).to.equal(true);
  });
});

describe("more used than in stock", () => {
  it("is said under the amount when completing, and still goes through", async () => {
    const { hass, sent } = createMockHass({ handlers: { "maintenance_supporter/task/complete": () => ({ success: true }) } });
    const el = await fixture<MaintenanceCompleteDialog>(html`
      <maintenance-complete-dialog .hass=${hass} .entryId=${"e1"} .taskId=${"t1"} .taskName=${"Service"} .lang=${"en"}
        .parts=${[{ id: "oil", name: "Oil", unit: "l", stock: 2, is_low: false }]}
        .consumesParts=${[{ part_id: "oil", quantity: 1 }]}></maintenance-complete-dialog>`);
    el.open();
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(!!root.querySelector(".used-part-row"), "the part's row").to.equal(true);
    expect(root.querySelector(".over-stock") === null, "one of two").to.equal(true);
    const qty = root.querySelector<HTMLInputElement>(".used-part-qty")!;
    qty.value = "3";
    qty.dispatchEvent(new Event("input"));
    qty.dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(root.querySelector(".over-stock")!.textContent).to.equal("Only 2 l in stock");
    expect(sent.length, "nothing sent yet").to.equal(0);
  });

  it("is said in the Used form", async () => {
    const el = await fixture<HTMLElement & { updateComplete: Promise<unknown> }>(html`
      <ms-part-use form-only .hass=${{ language: "en" } as never} .entryId=${"e1"} .sparePart=${{ id: "p", unit: "l", stock: 2 }}></ms-part-use>`);
    await el.updateComplete;
    const root = el.shadowRoot!;
    const input = root.querySelector<HTMLInputElement>("input")!;
    const type = async (v: string) => {
      input.value = v;
      input.dispatchEvent(new Event("input"));
      await el.updateComplete;
    };
    await type("2");
    expect(root.querySelector(".over-stock") === null).to.equal(true);
    await type("2.5");
    expect(root.querySelector(".over-stock")!.textContent).to.equal("Only 2 l in stock");
  });
});

describe("what a dialog created", () => {
  it("an object: its entry and name; an edit names nothing", async () => {
    const { hass } = createMockHass({ handlers: {
      "maintenance_supporter/object/create": () => ({ entry_id: "new1" }),
      "maintenance_supporter/object/update": () => ({ success: true }),
    } });
    const el = await fixture<MaintenanceObjectDialog>(html`<maintenance-object-dialog .hass=${hass} .objects=${[]}></maintenance-object-dialog>`);
    const seen: unknown[] = [];
    el.addEventListener("object-saved", (e) => seen.push((e as CustomEvent).detail?.created));
    const priv = el as unknown as { _name: string; _save: () => Promise<void> };
    el.openCreate();
    await el.updateComplete;
    priv._name = " Dryer ";
    await priv._save();
    el.openEdit("new1", { name: "Dryer" } as never);
    await el.updateComplete;
    await priv._save();
    expect(seen).to.deep.equal([{ entryId: "new1", name: "Dryer" }, undefined]);
  });

  it("a task: its object, id and name", async () => {
    const { hass } = createMockHass({ handlers: {
      "maintenance_supporter/settings": () => DEFAULT_SETTINGS_RESPONSE,
      "maintenance_supporter/task/create": () => ({ task_id: "t9" }),
      "maintenance_supporter/task/update": () => ({}),
    } });
    const el = await fixture<MaintenanceTaskDialog>(html`<maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>`);
    const seen: unknown[] = [];
    el.addEventListener("task-saved", (e) => seen.push((e as CustomEvent).detail?.created));
    const priv = el as unknown as { _name: string; _save: () => Promise<void> };
    await el.openCreate("e1");
    await el.updateComplete;
    priv._name = "Clean the filter";
    await priv._save();
    await waitUntil(() => seen.length === 1, "saved");
    await el.openEdit("e1", { id: "t9", name: "Clean the filter", type: "custom", schedule_type: "time_based", interval_days: 30, warning_days: 7 } as never);
    await el.updateComplete;
    await priv._save();
    await waitUntil(() => seen.length === 2, "saved again");
    expect(seen).to.deep.equal([{ entryId: "e1", taskId: "t9", name: "Clean the filter" }, undefined]);
  });
});

describe("the task list's cells", () => {
  beforeEach(() => {
    resetTaskSeq();
    localStorage.clear();
    localStorage.setItem("msp-overview-tab", "dashboard");
  });

  const mountAt = async (width: number, over: Record<string, unknown>, opts: { narrow?: boolean } = {}) => {
    const { el } = await mountPanel([obj("e1", [task(over)])], { "maintenance_supporter/settings": () => DEFAULT_SETTINGS_RESPONSE });
    el.style.width = `${width}px`;
    if (opts.narrow) (el as unknown as { narrow: boolean }).narrow = true;
    await new Promise((r) => setTimeout(r, 120));
    await el.updateComplete;
    await waitUntil(() => !!sr(el).querySelector(".task-row .sub-chip"), "a chip");
    return sr(el).querySelector<HTMLElement>(".task-row:not(.virt-sizer)")!;
  };

  it("a chip too long for its track ends in an ellipsis, its icon whole", async () => {
    const row = await mountAt(1000, { labels: ["Allergy sufferers and other long words that never fit"] });
    const chip = row.querySelector<HTMLElement>(".label-chip")!;
    const text = chip.querySelector<HTMLElement>(".chip-text")!;
    expect(text.scrollWidth, "the text is cut").to.be.greaterThan(text.clientWidth);
    expect(getComputedStyle(text).textOverflow).to.equal("ellipsis");
    expect(text.getBoundingClientRect().right, "inside its chip").to.be.at.most(chip.getBoundingClientRect().right);
    expect(chip.title).to.contain("that never fit");
    expect(getComputedStyle(chip.querySelector("ha-svg-icon")!).flexShrink).to.equal("0");
  });

  it("the type column is as wide as its widest name", async () => {
    const row = await mountAt(1300, { labels: ["a"], type: "custom" });
    const type = row.querySelector<HTMLElement>(".cell.type")!;
    type.textContent = "Benutzerdefiniertes";
    type.style.whiteSpace = "nowrap";
    expect(type.scrollWidth, "nothing over the column's edge").to.be.at.most(type.clientWidth);
  });
});

describe("dialog titles of Home Assistant's adaptive dialog", () => {
  it("get an ellipsis once its header is there", async () => {
    const dialog = document.createElement("div");
    dialog.attachShadow({ mode: "open" });
    document.body.append(dialog);
    try {
      ellipsizeAdaptiveTitle(dialog);
      ellipsizeAdaptiveTitle(undefined);
      const sheet = document.createElement("div");
      sheet.attachShadow({ mode: "open" }).innerHTML = '<span id="ha-dialog-title">Filter</span>';
      dialog.shadowRoot!.append(sheet);
      const title = sheet.shadowRoot!.querySelector<HTMLElement>("#ha-dialog-title")!;
      await waitUntil(() => title.style.textOverflow === "ellipsis", "styled");
      expect([title.style.display, title.style.whiteSpace, title.style.overflow]).to.deep.equal(["block", "nowrap", "hidden"]);
    } finally {
      dialog.remove();
    }
  });
});
