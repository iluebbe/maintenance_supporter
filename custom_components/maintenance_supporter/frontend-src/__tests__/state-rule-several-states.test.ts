/**
 * A state rule's From and To side each take one state or several (#167
 * follow-up).
 *
 * `trigger_from_state` / `trigger_to_state` were one optional string each.
 * One state is still stored as that string, several as a list, none means
 * any state. Pinned here, on the panel's side:
 *   - the typed field (ms-state-chips), with real keys: a state is part of
 *     the value while it is typed, Enter makes it a chip, Backspace in the
 *     empty field takes the last chip away, every chip has a named remove
 *     button, and it fits a phone;
 *   - the task dialog: entering several states, removing one, what it
 *     saves, loading a stored list (flat rule and compound condition),
 *     Home Assistant's picker in its multiple mode where it is available;
 *   - every reader of the two fields: the rule's sentence in two languages,
 *     the live hint, what ends the rule, the state timeline, the 0/1 view.
 */

import { expect, fixture, html } from "@open-wc/testing";
import { sendKeys } from "@web/test-runner-commands";
import "../components/task-dialog.js";
import "../components/ms-state-chips.js";
import type { MsStateChips } from "../components/ms-state-chips";
import { canHoldUntilDone, isStateLatch } from "../helpers/completes-itself";
import { MAX_TRIGGER_STATES, fieldStates, stateList, statesField, storedStates } from "../helpers/state-list";
import { alertRule, isAlert } from "../helpers/state-timeline";
import { conditionText } from "../helpers/task-rules";
import { applyTypeFields, typeFieldsFromConfig } from "../helpers/trigger-fields";
import de from "../locales/de.json";
import { stateChangeView } from "../renderers/sparkline";
import { formatOrList, setLocale } from "../styles";
import type { TriggerConfig } from "../types";
import { createMockHass, openTaskSection } from "./_test-utils.js";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

/** The field the keys go to, inside the chip field's text field. */
function inputOf(chips: MsStateChips): HTMLInputElement {
  const input = chips.shadowRoot!.querySelector("ms-textfield")?.shadowRoot?.querySelector("input");
  if (!input) throw new Error("the chip field shows no input");
  return input;
}

async function typeInto(chips: MsStateChips, ...keys: string[]): Promise<void> {
  inputOf(chips).focus();
  for (const key of keys) {
    if (key === "Enter" || key === "Backspace" || key === "Tab") await sendKeys({ press: key });
    else await sendKeys({ type: key });
    await tick();
  }
  await chips.updateComplete;
}

const chipTexts = (chips: MsStateChips): string[] =>
  [...chips.shadowRoot!.querySelectorAll(".chip-text")].map((n) => n.textContent || "");
const removeButtons = (chips: MsStateChips): HTMLButtonElement[] => [...chips.shadowRoot!.querySelectorAll<HTMLButtonElement>(".chip-x")];

async function mountChips(values: string[] = []): Promise<{ chips: MsStateChips; reported: string[][] }> {
  const reported: string[][] = [];
  const chips = await fixture<MsStateChips>(html`
    <ms-state-chips .label=${"To state (optional)"} .values=${values}
      @states-changed=${(e: CustomEvent<{ value: string[] }>) => reported.push(e.detail.value)}></ms-state-chips>`);
  await chips.updateComplete;
  return { chips, reported };
}

describe("one state or several: the stored shape (helpers/state-list)", () => {
  it("reads a string, a list and nothing", () => {
    expect(stateList("off")).to.deep.equal(["off"]);
    expect(stateList([" off ", "Standby", "OFF", ""])).to.deep.equal(["off", "Standby"]);
    expect(stateList(null)).to.deep.equal([]);
    expect(stateList(undefined)).to.deep.equal([]);
    expect(stateList([])).to.deep.equal([]);
  });

  it("stores one state as the string, several as the list, none as nothing", () => {
    expect(storedStates(["off"])).to.equal("off");
    expect(storedStates(["off", "standby"])).to.deep.equal(["off", "standby"]);
    expect(storedStates([])).to.equal(undefined);
  });

  it("keeps a side in the dialog as one string, a state per line", () => {
    expect(statesField("off")).to.equal("off");
    expect(statesField(["Wash, rinse", "dry"])).to.equal("Wash, rinse\ndry");
    expect(fieldStates("Wash, rinse\ndry")).to.deep.equal(["Wash, rinse", "dry"]);
    expect(fieldStates("")).to.deep.equal([]);
    expect(fieldStates("off")).to.deep.equal(["off"]);
  });

  it("storage → form → storage is the identity for one state and for several", () => {
    const rules: TriggerConfig[] = [
      { type: "state_change", trigger_from_state: "off", trigger_to_state: "on" },
      { type: "state_change", trigger_from_state: ["off", "standby"], trigger_to_state: "running", trigger_target_changes: 3 },
      { type: "state_change", trigger_to_state: ["error", "stuck"], trigger_for_minutes: 5 },
    ];
    for (const rule of rules) {
      const out = { type: rule.type } as TriggerConfig;
      applyTypeFields(out, typeFieldsFromConfig(rule));
      expect(out).to.deep.equal({ trigger_for_minutes: 0, ...rule });
    }
    // An empty list is any state: the key is left out.
    const any = { type: "state_change" } as TriggerConfig;
    applyTypeFields(any, typeFieldsFromConfig({ type: "state_change", trigger_from_state: [], trigger_to_state: ["on"] }));
    expect(any).to.deep.equal({ type: "state_change", trigger_to_state: "on", trigger_for_minutes: 0 });
  });
});

describe("ms-state-chips: one state or several, typed with real keys", () => {
  it("a state is part of the value while it is typed: one state needs no extra step", async () => {
    const { chips, reported } = await mountChips();
    await typeInto(chips, "on");
    expect(reported[reported.length - 1]).to.deep.equal(["on"]);
    expect(chipTexts(chips), "not a chip before Enter").to.deep.equal([]);
    expect(inputOf(chips).value).to.equal("on");
  });

  it("Enter makes the typed state a chip and clears the field for the next one", async () => {
    const { chips, reported } = await mountChips();
    await typeInto(chips, "error", "Enter");
    expect(chipTexts(chips)).to.deep.equal(["error"]);
    expect(inputOf(chips).value).to.equal("");
    await typeInto(chips, "stuck");
    expect(reported[reported.length - 1]).to.deep.equal(["error", "stuck"]);
    await typeInto(chips, "Enter");
    expect(chipTexts(chips)).to.deep.equal(["error", "stuck"]);
    expect(reported[reported.length - 1]).to.deep.equal(["error", "stuck"]);
  });

  it("Backspace in the empty field takes the last chip away, in a filled one a letter", async () => {
    const { chips, reported } = await mountChips(["error", "stuck"]);
    await typeInto(chips, "ab", "Backspace");
    expect(inputOf(chips).value).to.equal("a");
    expect(chipTexts(chips), "a letter, not a chip").to.deep.equal(["error", "stuck"]);
    await typeInto(chips, "Backspace");
    expect(inputOf(chips).value).to.equal("");
    expect(chipTexts(chips)).to.deep.equal(["error", "stuck"]);
    await typeInto(chips, "Backspace");
    expect(chipTexts(chips)).to.deep.equal(["error"]);
    expect(reported[reported.length - 1]).to.deep.equal(["error"]);
    await typeInto(chips, "Backspace");
    expect(chipTexts(chips)).to.deep.equal([]);
    expect(reported[reported.length - 1]).to.deep.equal([]);
  });

  it("every chip has a remove button with its own name, and the keys go on to the field", async () => {
    const { chips, reported } = await mountChips(["error", "stuck"]);
    const buttons = removeButtons(chips);
    expect(buttons.map((b) => b.getAttribute("aria-label"))).to.deep.equal(["Remove: error", "Remove: stuck"]);
    expect(buttons.every((b) => b.type === "button")).to.equal(true);
    buttons[0].click();
    await chips.updateComplete;
    await tick();
    expect(chipTexts(chips)).to.deep.equal(["stuck"]);
    expect(reported[reported.length - 1]).to.deep.equal(["stuck"]);
    expect(chips.shadowRoot!.activeElement?.localName, "focus back in the field").to.equal("ms-textfield");
  });

  it("a chip is removed by keyboard alone: Tab to its button, Enter", async () => {
    const { chips, reported } = await mountChips(["error", "stuck"]);
    await typeInto(chips, "Tab");
    expect((chips.shadowRoot!.activeElement as HTMLElement | null)?.getAttribute("aria-label")).to.equal("Remove: error");
    await sendKeys({ press: "Enter" });
    await chips.updateComplete;
    expect(chipTexts(chips)).to.deep.equal(["stuck"]);
    expect(reported[reported.length - 1]).to.deep.equal(["stuck"]);
  });

  it("leaving the field makes the typed state a chip", async () => {
    const { chips } = await mountChips(["error"]);
    await typeInto(chips, "stuck");
    inputOf(chips).blur();
    await chips.updateComplete;
    expect(chipTexts(chips)).to.deep.equal(["error", "stuck"]);
  });

  it("a state with a comma is one state, and a state is not named twice", async () => {
    const { chips, reported } = await mountChips();
    await typeInto(chips, "Wash, rinse", "Enter", "on", "Enter", "ON", "Enter");
    expect(chipTexts(chips)).to.deep.equal(["Wash, rinse", "on"]);
    expect(reported[reported.length - 1]).to.deep.equal(["Wash, rinse", "on"]);
  });

  it("a list set from outside replaces the chips; its own report coming back does not", async () => {
    const { chips, reported } = await mountChips(["error"]);
    await typeInto(chips, "stu");
    // The dialog hands the reported list back on its next render.
    chips.values = [...reported[reported.length - 1]];
    await chips.updateComplete;
    expect(chipTexts(chips), "the state being typed stays in the field").to.deep.equal(["error"]);
    expect(inputOf(chips).value).to.equal("stu");
    // A stored rule, a reset form.
    chips.values = ["ok", "idle"];
    await chips.updateComplete;
    expect(chipTexts(chips)).to.deep.equal(["ok", "idle"]);
    expect(inputOf(chips).value).to.equal("");
    chips.values = [];
    await chips.updateComplete;
    expect(chipTexts(chips)).to.deep.equal([]);
  });

  it("takes no more states than the server does", async () => {
    const most = Array.from({ length: MAX_TRIGGER_STATES }, (_, i) => `s${i}`);
    const { chips } = await mountChips(most.slice(0, -1));
    await typeInto(chips, "last", "Enter");
    expect(chipTexts(chips)).to.have.length(MAX_TRIGGER_STATES);
    expect(!!chips.shadowRoot!.querySelector("ms-textfield"), "no field for a ninth").to.equal(false);
    expect(chips.shadowRoot!.querySelector(".label-only")?.textContent).to.equal("To state (optional)");
    removeButtons(chips)[0].click();
    await chips.updateComplete;
    expect(!!chips.shadowRoot!.querySelector("ms-textfield"), "the field is back").to.equal(true);
  });

  it("fits a phone: long states wrap and shorten, the remove buttons stay in reach", async () => {
    const long = "a_very_long_state_name_that_does_not_fit_on_a_small_phone_screen_at_all";
    const box = await fixture<HTMLDivElement>(html`
      <div style="width: 300px">
        <ms-state-chips .label=${"To state (optional)"} .values=${["error", long, "stuck", "docked", "returning"]}></ms-state-chips>
      </div>`);
    const chips = box.querySelector("ms-state-chips") as MsStateChips;
    await chips.updateComplete;
    const right = box.getBoundingClientRect().right + 0.5;
    expect(chips.scrollWidth, "nothing sticks out").to.be.at.most(chips.clientWidth);
    for (const chip of chips.shadowRoot!.querySelectorAll(".chip")) {
      expect(chip.getBoundingClientRect().right, chip.textContent || "").to.be.at.most(right);
    }
    for (const button of removeButtons(chips)) {
      const rect = button.getBoundingClientRect();
      expect(rect.right, "button inside").to.be.at.most(right);
      expect(Math.min(rect.width, rect.height), "a target a thumb hits").to.be.at.least(24);
    }
    expect(chipTexts(chips)).to.include(long);
  });
});

type Dialog = HTMLElement & {
  updateComplete: Promise<unknown>;
  openEdit(entryId: string, task: unknown): Promise<void>;
  _entityPickerFallback: boolean;
  _triggerFromState: string;
  _triggerToState: string;
  _save(): Promise<void>;
};

type HaFormLike = HTMLElement & {
  schema: Array<{ name: string; selector: { state?: { entity_id: string; multiple?: boolean } } }>;
  data: { s?: unknown };
};

const ROBOT = "sensor.robot";

function task(triggerConfig: Record<string, unknown>) {
  const entities = triggerConfig.type === "compound" ? {} : { entity_id: ROBOT, entity_ids: [ROBOT] };
  return {
    id: "t1", name: "Free the robot", type: "custom", schedule_type: "sensor_based", warning_days: 7, enabled: true,
    trigger_config: { ...entities, ...triggerConfig },
  };
}

async function openRule(triggerConfig: Record<string, unknown>, opts: { typed?: boolean } = {}) {
  const { hass, sent } = createMockHass({
    states: { [ROBOT]: { state: "ok" } },
    handlers: { "maintenance_supporter/task/update": () => ({ success: true }) },
  });
  const el = await fixture<Dialog>(html`<maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>`);
  await el.updateComplete;
  await el.openEdit("entry_x", task(triggerConfig));
  if (opts.typed) el._entityPickerFallback = true;
  await openTaskSection(el, "trigger");
  await el.updateComplete;
  const saved = async (): Promise<Record<string, unknown>> => {
    await el._save();
    const update = [...sent].reverse().find((m) => m.type === "maintenance_supporter/task/update");
    const rule = update?.trigger_config as Record<string, unknown> | undefined;
    expect(rule, "the rule was sent").to.exist;
    return rule!;
  };
  return { el, saved };
}

const chipFields = (el: Dialog): MsStateChips[] => [...el.shadowRoot!.querySelectorAll<MsStateChips>("ms-state-chips")];
const stateForms = (el: Dialog): HaFormLike[] => [...el.shadowRoot!.querySelectorAll<HaFormLike>("ha-form.state-picker-form")];

describe("task dialog: a state rule with several From / To states", () => {
  it("several states are typed with real keys, and the rule saves them as a list", async () => {
    const { el, saved } = await openRule({ type: "state_change" }, { typed: true });
    const [from, to] = chipFields(el);
    expect([from.label, to.label]).to.deep.equal(["From state (optional)", "To state (optional)"]);

    await typeInto(to, "error", "Enter", "stuck");
    await el.updateComplete;
    expect(el._triggerToState, "the state being typed counts").to.equal("error\nstuck");
    await typeInto(from, "ok");
    await el.updateComplete;
    expect(el._triggerFromState).to.equal("ok");

    const rule = await saved();
    expect(rule.trigger_to_state).to.deep.equal(["error", "stuck"]);
    expect(rule.trigger_from_state, "one state stays the plain string").to.equal("ok");
  });

  it("one state is typed as before and saved as the string it always was", async () => {
    const { el, saved } = await openRule({ type: "state_change" }, { typed: true });
    await typeInto(chipFields(el)[1], "on");
    await el.updateComplete;
    const rule = await saved();
    expect(rule.trigger_to_state).to.equal("on");
    expect("trigger_from_state" in rule, "any state: no key").to.equal(false);
  });

  it("a stored list loads as chips, and removing one saves what is left", async () => {
    const { el, saved } = await openRule({ type: "state_change", trigger_from_state: "ok", trigger_to_state: ["error", "stuck", "lost"] }, { typed: true });
    expect(el._triggerToState).to.equal("error\nstuck\nlost");
    const [from, to] = chipFields(el);
    expect(chipTexts(from)).to.deep.equal(["ok"]);
    expect(chipTexts(to)).to.deep.equal(["error", "stuck", "lost"]);

    removeButtons(to)[1].click();
    await to.updateComplete;
    await el.updateComplete;
    expect(el._triggerToState).to.equal("error\nlost");
    expect((await saved()).trigger_to_state).to.deep.equal(["error", "lost"]);

    removeButtons(to)[0].click();
    await to.updateComplete;
    await el.updateComplete;
    expect((await saved()).trigger_to_state, "one left: the string").to.equal("lost");
  });

  it("a stored rule saves unchanged: a list stays a list, a string a string", async () => {
    for (const stored of [
      { trigger_from_state: ["off", "standby"], trigger_to_state: "running" },
      { trigger_to_state: ["error", "stuck"] },
      { trigger_from_state: "off", trigger_to_state: "on" },
    ]) {
      const { saved } = await openRule({ type: "state_change", trigger_target_changes: 1, ...stored });
      const rule = await saved();
      expect(rule.trigger_from_state).to.deep.equal((stored as Record<string, unknown>).trigger_from_state);
      expect(rule.trigger_to_state).to.deep.equal(stored.trigger_to_state);
    }
  });

  it("with an entity, each side is Home Assistant's state picker in its multiple mode", async () => {
    const { el, saved } = await openRule({ type: "state_change", trigger_to_state: ["error", "stuck"] });
    const [from, to] = stateForms(el);
    expect(chipFields(el), "no typed field beside the picker").to.have.length(0);
    for (const form of [from, to]) {
      expect(form.schema[0].selector.state).to.deep.equal({ entity_id: ROBOT, multiple: true });
    }
    expect(from.data.s).to.deep.equal([]);
    expect(to.data.s).to.deep.equal(["error", "stuck"]);

    from.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { s: ["ok", "idle"] } }, bubbles: true }));
    to.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { s: ["error"] } }, bubbles: true }));
    await el.updateComplete;
    expect(el._triggerFromState).to.equal("ok\nidle");
    const rule = await saved();
    expect(rule.trigger_from_state).to.deep.equal(["ok", "idle"]);
    expect(rule.trigger_to_state).to.equal("error");

    // Emptied: any state.
    to.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { s: [] } }, bubbles: true }));
    await el.updateComplete;
    expect("trigger_to_state" in (await saved())).to.equal(false);
  });

  it("a compound rule's state condition takes several states the same way", async () => {
    const stored = {
      type: "compound", compound_logic: "AND",
      conditions: [
        { type: "threshold", entity_id: "sensor.level", entity_ids: ["sensor.level"], trigger_above: 30 },
        { type: "state_change", entity_id: ROBOT, entity_ids: [ROBOT], trigger_from_state: "ok", trigger_to_state: ["error", "stuck"], trigger_target_changes: 1 },
      ],
    };
    // Saved as loaded (the dialog closes on a save, so each save has its own).
    const untouched = await openRule(stored, { typed: true });
    const unchanged = (await untouched.saved()).conditions as Array<Record<string, unknown>>;
    expect(unchanged[1].trigger_from_state).to.equal("ok");
    expect(unchanged[1].trigger_to_state).to.deep.equal(["error", "stuck"]);

    const { el, saved } = await openRule(stored, { typed: true });
    const [from, to] = chipFields(el);
    expect(chipTexts(from)).to.deep.equal(["ok"]);
    expect(chipTexts(to)).to.deep.equal(["error", "stuck"]);
    await typeInto(from, "idle");
    await el.updateComplete;
    const edited = (await saved()).conditions as Array<Record<string, unknown>>;
    expect(edited[1].trigger_from_state).to.deep.equal(["ok", "idle"]);
    expect(edited[1].trigger_to_state).to.deep.equal(["error", "stuck"]);
  });

  it("the rule's row and the live hint name every state", async () => {
    const { el } = await openRule({ type: "state_change", trigger_from_state: "ok", trigger_to_state: ["error", "stuck"], trigger_target_changes: 1 }, { typed: true });
    const sentences = [...el.shadowRoot!.querySelectorAll(".rule-sentence")].map((n) => n.textContent || "");
    expect(sentences.some((s) => s.includes("changes from ok · changes to error or stuck")), sentences.join(" | ")).to.equal(true);
    const hint = el.shadowRoot!.querySelector(".trigger-live-hint")?.textContent || "";
    expect(hint).to.contain("“error or stuck”");
    const help = [...el.shadowRoot!.querySelectorAll(".field-help")].map((n) => n.textContent || "");
    expect(help.some((h) => h.startsWith("Each field takes one state or several")), "says that several can be given").to.equal(true);
    // One transition with states on a side is a latch, with one state or several.
    expect(help.some((h) => /latch/i.test(h))).to.equal(true);
    expect(!!el.shadowRoot!.querySelector(".trigger-end"), "what happens when it ends is offered").to.equal(true);
  });
});

describe("the readers of the two fields take a list", () => {
  before(() => setLocale("de", de as Record<string, string>));

  it("the rule's sentence lists several states in the reader's language", () => {
    const rule: TriggerConfig = { type: "state_change", trigger_from_state: ["off", "standby"], trigger_to_state: "running" };
    expect(conditionText(rule, "", "en")).to.equal("changes from off or standby · changes to running");
    expect(conditionText(rule, "", "de")).to.equal("wechselt von off oder standby · wechselt zu running");
    const three: TriggerConfig = { type: "state_change", trigger_to_state: ["error", "stuck", "lost"], trigger_target_changes: 3 };
    expect(conditionText(three, "", "en")).to.equal("changes to error, stuck, or lost · 3 times");
    expect(conditionText(three, "", "de")).to.contain("wechselt zu error, stuck oder lost");
    // One state and none read as before.
    expect(conditionText({ type: "state_change", trigger_to_state: "paper_jam" }, "", "en")).to.equal("changes to paper_jam");
    expect(conditionText({ type: "state_change", trigger_to_state: ["paper_jam"] }, "", "en")).to.equal("changes to paper_jam");
    expect(conditionText({ type: "state_change", trigger_from_state: [], trigger_to_state: [] }, "", "en")).to.equal("changes state");
  });

  it("a choice of several is said in the language's own words", () => {
    expect(formatOrList([], "en")).to.equal("");
    expect(formatOrList(["on"], "en")).to.equal("on");
    expect(formatOrList(["on", "off"], "en")).to.equal("on or off");
    expect(formatOrList(["on", "off"], "de")).to.equal("on oder off");
    expect(formatOrList(["on", "off"], "fr")).to.equal("on ou off");
    expect(formatOrList(["on", "off"], "ja")).to.equal("onまたはoff");
  });

  it("a rule with states on a side is a latch, an empty list is no state", () => {
    const latch = (rule: Record<string, unknown>) => isStateLatch({ type: "state_change", ...rule } as TriggerConfig);
    expect(latch({ trigger_to_state: ["error", "stuck"] })).to.equal(true);
    expect(latch({ trigger_from_state: ["off", "standby"], trigger_target_changes: 1 })).to.equal(true);
    expect(latch({ trigger_to_state: ["error", "stuck"], trigger_target_changes: 3 })).to.equal(false);
    expect(latch({ trigger_from_state: [], trigger_to_state: [] }), "[] is true in JavaScript").to.equal(false);
    expect(canHoldUntilDone({ type: "state_change", trigger_from_state: [], trigger_to_state: [] })).to.equal(false);
    expect(canHoldUntilDone({ type: "state_change", trigger_to_state: ["error", "stuck"] })).to.equal(true);
  });

  it("the state timeline's alert is any of the To states, else none of the From states", () => {
    const to = alertRule({ type: "state_change", trigger_to_state: ["Error", "stuck "], trigger_target_changes: 1 })!;
    expect(to).to.deep.include({ kind: "state", to: ["error", "stuck"], from: null });
    expect([isAlert("error", to), isAlert("STUCK", to), isAlert("ok", to), isAlert("unavailable", to)]).to.deep.equal([true, true, false, null]);

    const from = alertRule({ type: "state_change", trigger_from_state: ["off", "standby"] })!;
    expect(from).to.deep.include({ to: null, from: ["off", "standby"] });
    expect([isAlert("off", from), isAlert("standby", from), isAlert("running", from)]).to.deep.equal([false, false, true]);

    // One state stays the string it was; a list of one is that state; an empty list is no rule.
    expect(alertRule({ type: "state_change", trigger_to_state: ["on"] })).to.deep.include({ to: "on", from: null });
    expect(alertRule({ type: "state_change", trigger_from_state: [], trigger_to_state: [] })).to.equal(null);
  });

  it("the 0/1 view of a binary sensor takes a list on one level and gives up on a mixed one", () => {
    const points = [{ ts: 0, val: 0 }, { ts: 1000, val: 0 }, { ts: 1000, val: 1 }, { ts: 2000, val: 1 }];
    const opts = { since: 0, current: 1, now: 3000 };
    const one = stateChangeView(points, { trigger_to_state: "on", trigger_target_changes: 1 }, opts);
    const same = stateChangeView(points, { trigger_to_state: ["on", "open"], trigger_target_changes: 1 }, opts);
    expect(same).to.deep.equal(one);
    expect(same?.mode).to.equal("alarm");
    expect(stateChangeView(points, { trigger_to_state: ["on", "off"], trigger_target_changes: 1 }, opts), "both levels").to.equal(null);
    expect(stateChangeView(points, { trigger_to_state: ["on", "error"], trigger_target_changes: 1 }, opts), "no level").to.equal(null);
    expect(stateChangeView(points, { trigger_from_state: [], trigger_to_state: [], trigger_target_changes: 5 }, opts)?.mode).to.equal("count");
  });
});
