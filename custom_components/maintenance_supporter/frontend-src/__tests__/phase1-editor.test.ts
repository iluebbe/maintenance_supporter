/**
 * Two leftovers of the task editor (ROADMAP, 2026-12-07).
 *
 * 1. A one-time task with a sensor rule could be stored and edited, but not
 *    made in the task dialog: adding a sensor rule to a one-time task
 *    replaced its date. The date now stays beside the rule, both are rows,
 *    and Save says both, as the nested schedule: the flat date beside
 *    "sensor_based" holds only for a task stored as a one-time task already.
 *
 * 2. A date typed into <ms-date-field> that is no date stays in the field,
 *    in red, without a value. The Save click only blurred the field, and
 *    the form saved the date that stood there before. Every form with a
 *    date field and a Save or confirm button asks its date fields first
 *    (helpers/date-fields).
 *
 * The dialogs are driven as a user does: clicks on the rows, the picker and
 * the real Save button, typed text with its input and blur events.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/task-dialog.js";
import "../components/object-dialog.js";
import "../components/task-quick-actions-dialog.js";
import "../components/vacation-section-card.js";
import "../components/ms-part-quick-form.js";
import "../components/ms-date-field.js";
import "../components/settings-view.js";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import type { MaintenanceObjectDialog } from "../components/object-dialog";
import type { MsDateField } from "../components/ms-date-field";
import { focusInvalidDate } from "../helpers/date-fields.js";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { ruleChoices } from "../helpers/task-rules.js";
import { createMockHass, DEFAULT_FEATURES, DEFAULT_SETTINGS_RESPONSE, pickDateField, type CreateMockHassOptions, type SentMessage } from "./_test-utils.js";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function must<T>(found: T | null | undefined, what: string): T {
  if (found === null || found === undefined) throw new Error(`not there: ${what}`);
  return found;
}

afterEach(() => {
  invalidateSettingsCache();
});

// ─── Driving a form ────────────────────────────────────────────────────────

type Litish = HTMLElement & { updateComplete: Promise<unknown> };

/** Type into an <ms-textfield>, as a keyboard does. */
async function typeText(host: Litish, selector: string, value: string): Promise<void> {
  const field = must(host.shadowRoot!.querySelector<Litish>(selector), selector);
  await field.updateComplete;
  const input = must(field.shadowRoot!.querySelector<HTMLInputElement>("input, textarea"), `${selector} input`);
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await host.updateComplete;
}

const typedInput = (field: MsDateField) => field.shadowRoot!.querySelector<HTMLInputElement>("input.typed");

/** Type a date into a date field: through its keyboard button (the compact
 *  field is a text field already). `leave` = the blur a click elsewhere
 *  brings; without it the text is still being typed. */
async function typeDate(field: MsDateField, text: string, leave = true): Promise<void> {
  await field.updateComplete;
  if (!typedInput(field)) {
    must(field.shadowRoot!.querySelector<HTMLElement>("button.type-toggle"), "the keyboard button").click();
    await field.updateComplete;
  }
  const input = must(typedInput(field), "the typed input");
  input.dispatchEvent(new Event("focus"));
  await field.updateComplete;
  input.value = text;
  input.dispatchEvent(new Event("input"));
  if (leave) input.dispatchEvent(new Event("blur"));
  await field.updateComplete;
}

const redLine = (field: MsDateField) => field.shadowRoot!.querySelector(".helper.invalid")?.textContent ?? "";

// ─── The task dialog ───────────────────────────────────────────────────────

const ONCE = {
  id: "t1",
  name: "Inspect the seal",
  type: "inspection",
  warning_days: 7,
  enabled: true,
  schedule_type: "one_time",
  due_date: "2027-01-05",
  interval_days: null,
  schedule: { kind: "one_time", due_date: "2027-01-05" },
};

const RULE = { type: "threshold", entity_id: "sensor.level", entity_ids: ["sensor.level"], trigger_below: 10 };

/** The same task as it is stored with a sensor rule: it reads as sensor-based. */
const ONCE_WITH_RULE = { ...ONCE, schedule_type: "sensor_based", trigger_config: RULE };

const DEVICE: CreateMockHassOptions & { entities: Record<string, unknown> } = {
  handlers: {
    "maintenance_supporter/objects": () => ({ objects: [{ entry_id: "e1", object: { name: "Tank", ha_device_id: "d1", area_id: null }, tasks: [] }] }),
  },
  states: { "sensor.level": { state: "42", attributes: { friendly_name: "Level", unit_of_measurement: "%" } } },
  entities: { "sensor.level": { device_id: "d1", platform: "demo" } },
};

async function taskDialog(opts: CreateMockHassOptions & { entities?: Record<string, unknown> } = {}) {
  const mock = createMockHass({
    ...opts,
    handlers: { "maintenance_supporter/task/create": () => ({ task_id: "new" }), ...opts.handlers },
  });
  if (opts.entities) (mock.hass as unknown as { entities: unknown }).entities = opts.entities;
  const el = await fixture<MaintenanceTaskDialog>(
    html`<maintenance-task-dialog .hass=${mock.hass}></maintenance-task-dialog>`,
  );
  const root = () => el.shadowRoot!;
  const click = async (selector: string) => {
    must(root().querySelector<HTMLElement>(selector), selector).click();
    await el.updateComplete;
  };
  const saves = () => mock.sent.filter((m) => m.type === "maintenance_supporter/task/update" || m.type === "maintenance_supporter/task/create");
  /** The real Save button. */
  const save = async () => {
    await click(".dialog-actions ha-button:not([appearance])");
    await tick();
    await el.updateComplete;
  };
  const rowText = (id: string) => root().querySelector(`.rule-row[data-row="${id}"] .rule-sentence`)?.textContent?.trim() ?? null;
  const rowIds = () => [...root().querySelectorAll(".rule-row")].map((r) => r.getAttribute("data-row"));
  return { el, root, click, save, saves, rowText, rowIds, ...mock };
}

async function editTask(task: Record<string, unknown>, opts: Parameters<typeof taskDialog>[0] = {}) {
  const d = await taskDialog(opts);
  await d.el.openEdit("e1", task as never);
  await d.el.updateComplete;
  return d;
}

type Dialog = Awaited<ReturnType<typeof taskDialog>>;

const TRIGGER_CHOICE = '.add-choice[data-kind="trigger"][data-value="threshold"]';
const scheduleChoice = (kind: string) => `.add-choice[data-kind="schedule"][data-value="${kind}"]`;
const REPLACES = "Replaces the current schedule";

/** Add rule › By type › Threshold. */
async function addThresholdRule(d: Dialog): Promise<void> {
  await d.click(".rule-add");
  await d.click(TRIGGER_CHOICE);
}

/** The sensor and its limit, in the rule's section: Home Assistant's entity
 *  picker reports the pick, the limit is typed. */
async function fillRule(d: Dialog): Promise<void> {
  const picker = must(d.root().querySelector(".rules-sidebar.open .trigger-section ha-form.entity-picker-form"), "the entity picker");
  picker.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { trigger_entities: ["sensor.level"] } } }));
  await d.el.updateComplete;
  await typeText(d.el, ".trigger-section ms-textfield[label='Trigger below']", "10");
}

const dueField = (d: Dialog) => d.root().querySelector<MsDateField>(".schedule-section ms-date-field.due-date-field");

describe("task dialog: a sensor rule beside the date of a one-time task", () => {
  it("a rule picked from the object's device: the date stays, both are rows, Save sends both", async () => {
    const d = await editTask(ONCE, DEVICE);
    expect(d.rowIds()).to.not.include("trigger");
    await d.click(".rule-add");
    await d.click(".add-tab-device");
    await tick();
    await d.el.updateComplete;
    await d.click('.device-entity[data-entity="sensor.level"] .add-choice[data-type="threshold"]');

    expect(d.rowIds()).to.include.members(["schedule", "trigger"]);
    expect(d.rowText("schedule"), "the date is still the task's schedule").to.match(/^Once, on .*2027/);
    expect(d.root().querySelector('.rule-row[data-row="trigger"] .rule-chip')?.textContent).to.equal("Level");
    expect(d.root().querySelector(".rules-sidebar.open .trigger-section") !== null, "the new rule opens").to.equal(true);

    await typeText(d.el, ".trigger-section ms-textfield[label='Trigger below']", "10");
    await d.save();
    expect(d.saves().length).to.equal(1);
    const msg = d.saves()[0];
    expect(msg.type).to.equal("maintenance_supporter/task/update");
    expect(msg.schedule, "the stored schedule: one-time, with its date").to.deep.equal({ kind: "one_time", due_date: "2027-01-05" });
    expect(msg.due_date).to.equal("2027-01-05");
    expect(msg.interval_days).to.equal(null);
    expect(msg.trigger_config).to.include({ type: "threshold", entity_id: "sensor.level", trigger_below: 10 });
  });

  it("the date field stays in the schedule's section and a changed date is the one saved", async () => {
    const d = await editTask(ONCE);
    await addThresholdRule(d);
    await fillRule(d);
    await d.click('.rule-row[data-row="schedule"] .rule-main');
    const field = must(dueField(d), "the date field beside the sensor rule");
    expect(field.value).to.equal("2027-01-05");
    await typeDate(field, "2027-03-01");
    await d.el.updateComplete;
    expect(d.rowText("schedule")).to.match(/^Once, on .*2027/);
    await d.save();
    const msg = d.saves()[0];
    expect(msg.schedule).to.deep.equal({ kind: "one_time", due_date: "2027-03-01" });
    expect(msg.due_date).to.equal("2027-03-01");
    expect(msg.trigger_config).to.include({ entity_id: "sensor.level", trigger_below: 10 });
  });

  it("a new task: a date, then a sensor rule; the create says both", async () => {
    const d = await taskDialog();
    await d.el.openCreate("e1");
    await d.el.updateComplete;
    await d.click(".chooser-scratch");
    await typeText(d.el, "ms-textfield[label='Task name']", "Descale");
    await d.click(".rule-add");
    await d.click(scheduleChoice("one_time"));
    await typeDate(must(dueField(d), "the date field of the new one-time task"), "2027-01-05");
    await d.el.updateComplete;
    expect(d.rowText("schedule")).to.match(/^Once, on .*2027/);

    await d.click(".rule-add");
    expect(d.root().querySelector(`${TRIGGER_CHOICE} .add-choice-note`) === null, "nothing is replaced: no note").to.equal(true);
    await d.click(TRIGGER_CHOICE);
    await fillRule(d);
    expect(d.rowIds()).to.include.members(["schedule", "trigger"]);
    expect(d.rowText("schedule")).to.match(/^Once, on .*2027/);

    await d.save();
    expect(d.saves().length).to.equal(1);
    const msg = d.saves()[0];
    expect(msg.type).to.equal("maintenance_supporter/task/create");
    expect(msg.name).to.equal("Descale");
    // The flat fields alone made a manual task of it: no date was stored.
    expect(msg.schedule).to.deep.equal({ kind: "one_time", due_date: "2027-01-05" });
    expect(msg.interval_days, "no interval beside the date").to.equal(undefined);
    expect(msg.trigger_config).to.include({ type: "threshold", entity_id: "sensor.level", trigger_below: 10 });
  });

  it("a task stored with both, saved unchanged, loses neither", async () => {
    const d = await editTask(ONCE_WITH_RULE);
    expect(d.rowIds()).to.include.members(["schedule", "trigger"]);
    expect(d.rowText("schedule")).to.match(/^Once, on .*2027/);
    await d.save();
    const msg = d.saves()[0];
    expect(msg.type).to.equal("maintenance_supporter/task/update");
    expect(msg.schedule).to.deep.equal({ kind: "one_time", due_date: "2027-01-05" });
    expect(msg.due_date).to.equal("2027-01-05");
    expect(msg.trigger_config).to.include({ type: "threshold", entity_id: "sensor.level", trigger_below: 10 });
  });

  it("the picker says a sensor rule replaces a schedule only where it does", async () => {
    const once = await editTask(ONCE);
    await once.click(".rule-add");
    expect(once.root().querySelectorAll('.add-choice[data-kind="trigger"]').length).to.be.greaterThan(3);
    expect(once.root().querySelectorAll('.add-choice[data-kind="trigger"] .add-choice-note').length, "beside a date: no note").to.equal(0);

    const weekly = await editTask({ ...ONCE, schedule_type: "weekdays", due_date: null, schedule: { kind: "weekdays", weekdays: [0] } });
    await weekly.click(".rule-add");
    expect(weekly.root().querySelector(`${TRIGGER_CHOICE} .add-choice-note`)?.textContent).to.equal(REPLACES);

    const effect = (d: Parameters<typeof ruleChoices>[0], key: string) =>
      Object.fromEntries(ruleChoices(d).map((c) => [`${c.kind}:${c.value}`, c.effect]))[key];
    const base = { intervalDays: "", triggerType: "threshold" as const };
    expect(effect({ ...base, scheduleType: "one_time", dueDate: "2027-01-05" }, "trigger:counter")).to.equal("set");
    expect(effect({ ...base, scheduleType: "one_time", dueDate: "" }, "trigger:counter"), "no date to keep").to.equal("replace");
    expect(effect({ ...base, scheduleType: "one_time" }, "trigger:counter")).to.equal("replace");
    expect(effect({ ...base, scheduleType: "weekdays", dueDate: "2027-01-05" }, "trigger:counter"), "a date left over from another type").to.equal("replace");
  });

  it("a one-time task without a date keeps none: the sensor rule replaces it", async () => {
    const d = await taskDialog();
    await d.el.openCreate("e1");
    await d.el.updateComplete;
    await d.click(".chooser-scratch");
    await typeText(d.el, "ms-textfield[label='Task name']", "Descale");
    await d.click(".rule-add");
    await d.click(scheduleChoice("one_time"));
    expect(dueField(d) !== null, "the one-time task asks for its date").to.equal(true);
    await d.click(".rule-add");
    expect(d.root().querySelector(`${TRIGGER_CHOICE} .add-choice-note`)?.textContent).to.equal(REPLACES);
    await d.click(TRIGGER_CHOICE);
    expect(d.rowText("schedule")).to.equal("Only when the sensor rule says so");
    await d.click('.rule-row[data-row="schedule"] .rule-main');
    expect(d.root().querySelector(".rules-sidebar.open .schedule-section") !== null).to.equal(true);
    expect(dueField(d) === null, "a plain sensor task: no date field").to.equal(true);
    await d.save();
    const msg = d.saves()[0];
    expect(msg.schedule_type).to.equal("sensor_based");
    expect(msg.schedule).to.equal(undefined);
    expect("due_date" in msg).to.equal(false);
  });

  it("beside a kept date a safety interval says that it replaces it, and One-time is not offered again", async () => {
    const d = await editTask(ONCE);
    await addThresholdRule(d);
    await d.click(".rule-add");
    expect(d.root().querySelector(`${scheduleChoice("time_based")} .add-choice-note`)?.textContent).to.equal(REPLACES);
    expect(d.root().querySelector(scheduleChoice("one_time")) === null, "it has its date already").to.equal(true);
    expect(d.root().querySelector(scheduleChoice("weekdays")) !== null).to.equal(true);

    await d.click(scheduleChoice("time_based"));
    expect(d.rowText("schedule")).to.equal("At the latest every 30 days");
    await d.click(".rule-add");
    expect(d.root().querySelector(scheduleChoice("one_time")) !== null, "the interval took the date's place: One-time is a choice again").to.equal(true);
    await d.save();
    const msg = d.saves()[0];
    expect(msg.interval_days).to.equal(30);
    expect(msg.due_date).to.equal(null);
    expect(msg.schedule, "no one-time schedule beside the interval").to.deep.equal({ kind: "interval" });

    // A sensor task without a date: the interval is added, One-time replaces.
    const plain = await editTask({ ...ONCE_WITH_RULE, due_date: null, schedule: { kind: "manual" } });
    await plain.click(".rule-add");
    expect(plain.root().querySelector(`${scheduleChoice("time_based")} .add-choice-note`)?.textContent).to.equal("Adds a safety interval");
    expect(plain.root().querySelector(`${scheduleChoice("one_time")} .add-choice-note`)?.textContent).to.equal(REPLACES);
  });

  it("the rule added and removed again leaves the one-time task; the date removed, a sensor task", async () => {
    const back = await editTask(ONCE);
    await addThresholdRule(back);
    await fillRule(back);
    await back.click('.rule-row[data-row="trigger"] .rule-remove');
    expect(back.rowIds()).to.not.include("trigger");
    expect(back.rowText("schedule")).to.match(/^Once, on .*2027/);
    await back.save();
    const once = back.saves()[0];
    expect(once.schedule_type).to.equal("one_time");
    expect(once.due_date).to.equal("2027-01-05");
    expect(once.trigger_config).to.equal(null);
    expect(once.schedule).to.equal(undefined);

    const sensor = await editTask(ONCE);
    await addThresholdRule(sensor);
    await fillRule(sensor);
    await sensor.click('.rule-row[data-row="schedule"] .rule-remove');
    expect(sensor.rowText("schedule")).to.equal("Only when the sensor rule says so");
    await sensor.save();
    const msg = sensor.saves()[0];
    expect(msg.schedule_type).to.equal("sensor_based");
    expect(msg.due_date).to.equal(null);
    expect(msg.schedule).to.equal(undefined);
    expect(msg.trigger_config).to.include({ entity_id: "sensor.level" });
  });

  it("the schedule type picked by hand, in the schedule's section, takes the date away as it did", async () => {
    // Only a rule from the picker keeps the date beside it.
    const d = await editTask(ONCE);
    await d.click('.rule-row[data-row="schedule"] .rule-main');
    expect(dueField(d) !== null, "the one-time task's date field").to.equal(true);
    const select = must(d.root().querySelector<HTMLSelectElement>(".schedule-section .select-row select"), "the schedule type");
    expect(select.value).to.equal("one_time");
    select.value = "sensor_based";
    select.dispatchEvent(new Event("change"));
    await d.el.updateComplete;
    expect(d.root().querySelector(".rules-sidebar.open .schedule-section") !== null, "the schedule's section is still open").to.equal(true);
    expect(dueField(d) === null).to.equal(true);
    await d.save();
    const msg = d.saves()[0];
    expect(msg.schedule_type).to.equal("sensor_based");
    expect(msg.due_date).to.equal(null);
    expect(msg.schedule).to.equal(undefined);
  });
});

// ─── The date field and the helper ─────────────────────────────────────────

async function dateField(opts: { value?: string; compact?: boolean; clearable?: boolean } = {}) {
  const events: string[] = [];
  const el = await fixture<MsDateField>(html`<ms-date-field kind="date" lang="en" ?compact=${opts.compact ?? false}
    ?clearable=${opts.clearable ?? false} .value=${opts.value ?? ""}
    @value-changed=${(e: CustomEvent) => events.push(e.detail.value)}></ms-date-field>`);
  await el.updateComplete;
  return { el, events };
}

describe("ms-date-field: settle, what a saving form asks", () => {
  it("an entry that is no date stays after the blur, in red, and the field says so", async () => {
    const { el, events } = await dateField({ value: "2026-09-03" });
    expect(el.settle(), "nothing typed").to.equal(true);
    await typeDate(el, "soon");
    expect(el.invalid).to.equal(true);
    expect(el.settle()).to.equal(false);
    await el.updateComplete;
    expect(typedInput(el)?.value, "the entry stays to be corrected").to.equal("soon");
    expect(redLine(el)).to.contain("Not a valid date");
    expect(el.value, "the old value is not given up").to.equal("2026-09-03");
    expect(events).to.deep.equal([]);
  });

  it("takes an entry that is still being typed: a date is the value, no date marks the field", async () => {
    const good = await dateField({ value: "2026-09-03" });
    await typeDate(good.el, "1978", false);
    expect(good.events, "not left yet").to.deep.equal([]);
    expect(good.el.settle()).to.equal(true);
    expect(good.events).to.deep.equal(["1978-01-01"]);

    const bad = await dateField({ value: "2026-09-03" });
    await typeDate(bad.el, "soon", false);
    expect(bad.el.invalid, "not left yet").to.equal(false);
    expect(bad.el.settle()).to.equal(false);
    await bad.el.updateComplete;
    expect(redLine(bad.el)).to.contain("Not a valid date");
    expect(bad.events).to.deep.equal([]);
  });

  it("the one-line field too", async () => {
    const good = await dateField({ value: "2026-09-03", compact: true });
    await typeDate(good.el, "2027-03-15", false);
    expect(good.el.settle()).to.equal(true);
    expect(good.events).to.deep.equal(["2027-03-15"]);

    const bad = await dateField({ value: "2026-09-03", compact: true });
    await typeDate(bad.el, "soon", false);
    expect(bad.el.settle()).to.equal(false);
    await bad.el.updateComplete;
    expect(redLine(bad.el)).to.contain("Not a valid date");
    expect(bad.events).to.deep.equal([]);
  });

  it("Escape gives the entry up in a field that has the focus: the blur of its removed input counts for nothing", async () => {
    // The browser sends a blur for a focused input it takes out of the
    // page: after Escape a date was the value after all, and a text that is
    // none marked the field as wrong, with nothing left to correct.
    const escape = async (el: MsDateField) => {
      const input = must(typedInput(el), "the typed input");
      input.focus();
      expect(el.shadowRoot!.activeElement === input, "the input has the focus").to.equal(true);
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      await el.updateComplete;
      await el.updateComplete;
      expect(typedInput(el) === null, "typing is over").to.equal(true);
    };
    const good = await dateField({ value: "2026-09-03" });
    await typeDate(good.el, "1978", false);
    await escape(good.el);
    expect(good.events, "given up, not taken").to.deep.equal([]);
    expect(good.el.value).to.equal("2026-09-03");

    const bad = await dateField({ value: "2026-09-03" });
    await typeDate(bad.el, "soon", false);
    await escape(bad.el);
    expect(bad.el.invalid).to.equal(false);
    expect(redLine(bad.el)).to.equal("");
    expect(bad.el.settle()).to.equal(true);
  });

  it("a text nobody typed is no entry: the date a form set while the field showed its text stays", async () => {
    // The one-line field holds its date as text from the focus on, the
    // other one from the keyboard button on. Asked then, it said the date
    // of that moment again and took the form's newer one away (a purchase
    // lost the day it was made on).
    const line = await dateField({ value: "2026-09-03", compact: true });
    await typeDate(line.el, "2026-09-04");
    expect(line.events).to.deep.equal(["2026-09-04"]);
    must(typedInput(line.el), "the input").dispatchEvent(new Event("focus"));
    await line.el.updateComplete;
    line.el.value = "2026-01-15";
    await line.el.updateComplete;
    expect(line.el.settle()).to.equal(true);
    expect(line.events, "the date of the focus is not said again").to.deep.equal(["2026-09-04"]);
    expect(line.el.value).to.equal("2026-01-15");

    const box = await dateField({ value: "2026-09-03" });
    await typeDate(box.el, "1978");
    expect(box.events).to.deep.equal(["1978-01-01"]);
    must(box.el.shadowRoot!.querySelector<HTMLElement>("button.type-toggle"), "the keyboard button").click();
    await box.el.updateComplete;
    box.el.value = "2026-01-15";
    await box.el.updateComplete;
    expect(box.el.settle()).to.equal(true);
    expect(box.events, "the date of the button is not said again").to.deep.equal(["1978-01-01"]);
    expect(box.el.value).to.equal("2026-01-15");
  });

  it("does not bring back a text typed earlier", async () => {
    const { el, events } = await dateField({ value: "2026-09-03" });
    await typeDate(el, "1978");
    expect(events).to.deep.equal(["1978-01-01"]);
    // Picked in the calendar afterwards.
    pickDateField(el, "2026-10-10");
    expect(events).to.deep.equal(["1978-01-01", "2026-10-10"]);
    expect(el.settle()).to.equal(true);
    expect(events, "the typed year is not the value again").to.deep.equal(["1978-01-01", "2026-10-10"]);
    expect(el.value).to.equal("2026-10-10");
  });
});

describe("focusInvalidDate: the date fields of a form", () => {
  async function form() {
    const events: Array<[string, string]> = [];
    const el = await fixture<HTMLElement>(html`<div @value-changed=${(e: CustomEvent) => events.push([(e.target as HTMLElement).id, e.detail.value])}>
      <ms-date-field id="a" kind="date" lang="en" .value=${"2026-01-01"}></ms-date-field>
      <ms-date-field id="b" kind="date" lang="en" .value=${"2026-02-02"}></ms-date-field>
      <ms-date-field id="c" kind="datetime" lang="en" .value=${"2026-01-10T14:30:00"}></ms-date-field>
    </div>`);
    const field = (id: string) => el.querySelector<MsDateField>(`#${id}`)!;
    await Promise.all(["a", "b", "c"].map((id) => field(id).updateComplete));
    return { el, events, field };
  }

  it("nothing typed wrong: the form saves", async () => {
    const { el } = await form();
    expect(focusInvalidDate(el)).to.equal(false);
    expect(focusInvalidDate(null)).to.equal(false);
    expect(focusInvalidDate(undefined)).to.equal(false);
  });

  it("one field wrong: the form does not save and that field gets the focus", async () => {
    const { el, field } = await form();
    await typeDate(field("b"), "soon");
    const focused: string[] = [];
    for (const id of ["a", "b", "c"]) field(id).focus = () => { focused.push(id); };
    expect(focusInvalidDate(el)).to.equal(true);
    expect(focused).to.deep.equal(["b"]);
  });

  it("an entry still being typed is taken when the form asks, and a wrong one found", async () => {
    const good = await form();
    await typeDate(good.field("b"), "1978", false);
    expect(focusInvalidDate(good.el)).to.equal(false);
    expect(good.events).to.deep.equal([["b", "1978-01-01"]]);

    const bad = await form();
    await typeDate(bad.field("b"), "soon", false);
    expect(focusInvalidDate(bad.el)).to.equal(true);
    expect(bad.events).to.deep.equal([]);
  });

  it("a field of an older bundle, without settle, is read by what its blur left", async () => {
    const { el, field } = await form();
    await typeDate(field("a"), "soon");
    (field("a") as unknown as { settle: unknown }).settle = undefined;
    (field("b") as unknown as { settle: unknown }).settle = undefined;
    expect(focusInvalidDate(el)).to.equal(true);
    await typeDate(field("a"), "1978");
    expect(focusInvalidDate(el)).to.equal(false);
  });
});

// ─── The forms ─────────────────────────────────────────────────────────────

describe("a date typed wrong blocks Save: the task dialog", () => {
  it("the date of a one-time task: nothing is saved, the field stays red, the corrected date is", async () => {
    const d = await editTask(ONCE);
    await d.click('.rule-row[data-row="schedule"] .rule-main');
    const field = must(dueField(d), "the date field");
    await typeDate(field, "soon");
    await d.save();
    expect(d.saves().length, "not with the date that stood there before").to.equal(0);
    expect(d.root().querySelector(".content .error")?.textContent).to.contain("Not a valid date");
    expect(dueField(d) === field, "the same field, still there").to.equal(true);
    expect(typedInput(field)?.value).to.equal("soon");
    expect(redLine(field)).to.contain("Not a valid date");

    await typeDate(field, "2027-02-01");
    await d.save();
    expect(d.saves().length).to.equal(1);
    expect(d.saves()[0].due_date).to.equal("2027-02-01");
  });

  it("the section with a date typed wrong stays open until the date is one or the entry is given up", async () => {
    // Another row, the same row, Add rule or the close button took the
    // section away with the field in it, before its red line was seen, and
    // Save found no field to ask.
    const d = await editTask(ONCE);
    await d.click('.rule-row[data-row="schedule"] .rule-main');
    const field = must(dueField(d), "the date field");
    await typeDate(field, "soon");
    const open = () => d.root().querySelector(".rules-sidebar.open .schedule-section") !== null;
    const ways = ['.rule-row[data-row="notifications"] .rule-main', '.rule-row[data-row="schedule"] .rule-main', ".rule-add", ".sidebar-head ha-icon-button"];
    for (const way of ways) {
      await d.click(way);
      expect(open(), way).to.equal(true);
      expect(dueField(d) === field, way).to.equal(true);
      expect(redLine(field), way).to.contain("Not a valid date");
    }

    // Escape gives the entry up: the section can go.
    must(typedInput(field), "the typed input").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await field.updateComplete;
    await d.click('.rule-row[data-row="notifications"] .rule-main');
    expect(open()).to.equal(false);
    expect(d.root().querySelector(".rules-sidebar.open .notifications-section") !== null).to.equal(true);

    // A date that is one goes with the close button, and is the task's date.
    await d.click('.rule-row[data-row="schedule"] .rule-main');
    await typeDate(must(dueField(d), "the date field again"), "2027-02-01", false);
    await d.click(".sidebar-head ha-icon-button");
    expect(d.root().querySelector(".rules-sidebar.open") === null).to.equal(true);
    await d.save();
    expect(d.saves().length).to.equal(1);
    expect(d.saves()[0].due_date).to.equal("2027-02-01");
  });

  it("the last performed date: blocked while wrong, and an entry still being typed is saved", async () => {
    const task = { ...ONCE, schedule_type: "time_based", due_date: null, interval_days: 30, schedule: { kind: "interval", every: 30 }, last_performed: "2020-05-01" };
    const d = await editTask(task);
    await d.click('.rule-row[data-row="schedule"] .rule-main');
    const field = must(d.root().querySelector<MsDateField>(".schedule-section ms-date-field[clearable]"), "last performed");
    expect(field.value).to.equal("2020-05-01");
    // The Save comes without the field's blur (a click made by a script).
    await typeDate(field, "soon", false);
    await d.save();
    expect(d.saves().length).to.equal(0);
    expect(d.root().querySelector(".content .error")?.textContent).to.contain("Not a valid date");
    expect(redLine(field)).to.contain("Not a valid date");

    await typeDate(field, "2020-03-15", false);
    await d.save();
    expect(d.saves().length).to.equal(1);
    expect(d.saves()[0].last_performed, "the typed date, not the one that stood there").to.equal("2020-03-15");
  });
});

describe("a date typed wrong blocks Save: the other forms", () => {
  it("the object dialog", async () => {
    const { hass, sent } = createMockHass();
    const el = await fixture<MaintenanceObjectDialog>(html`<maintenance-object-dialog .hass=${hass as never} .objects=${[]}></maintenance-object-dialog>`);
    el.openEdit("e1", { name: "Boiler", installation_date: "2020-05-01", warranty_expiry: "2030-05-01" } as never);
    await el.updateComplete;
    const [installed, warranty] = [...el.shadowRoot!.querySelectorAll<MsDateField>("ms-date-field")];
    expect(warranty !== undefined, "two date fields").to.equal(true);
    const save = async () => {
      must(el.shadowRoot!.querySelector<HTMLElement>(".dialog-actions ha-button:not([appearance])"), "Save").click();
      await tick();
      await el.updateComplete;
    };
    const updates = () => sent.filter((m) => m.type === "maintenance_supporter/object/update");
    await typeDate(warranty, "soon");
    await save();
    expect(updates().length).to.equal(0);
    expect(el.shadowRoot!.querySelector(".content .error")?.textContent).to.contain("Not a valid date");
    expect(redLine(warranty)).to.contain("Not a valid date");

    await typeDate(warranty, "2031");
    await typeDate(installed, "1978");
    await save();
    expect(updates().length).to.equal(1);
    expect(updates()[0]).to.include({ installation_date: "1978-01-01", warranty_expiry: "2031-01-01" });
  });

  async function quickActions() {
    invalidateSettingsCache();
    const task = {
      id: "t1", name: "Filter", type: "custom", schedule_type: "time_based", interval_days: 30, warning_days: 7,
      status: "ok", enabled: true, archived: false, is_done: false, days_until_due: 10, next_due: "2026-10-10",
      last_performed: null, trigger_active: false, times_performed: 0, total_cost: 0, average_duration: null,
      history: [], checklist: [],
    };
    const { hass, sent } = createMockHass({
      handlers: {
        "maintenance_supporter/object": () => ({ entry_id: "e1", object: { id: "o1", name: "Pump" }, tasks: [task] }),
        "maintenance_supporter/task/postpone": () => ({ success: true }),
        "maintenance_supporter/task/reset": () => ({ success: true }),
      },
    });
    (hass as Record<string, unknown>).user = { id: "member", is_admin: false };
    const el = await fixture<Litish & { openFor: (e: string, t: string) => Promise<void> }>(html`
      <maintenance-task-quick-actions-dialog .hass=${hass}></maintenance-task-quick-actions-dialog>
    `);
    await el.openFor("e1", "t1");
    await el.updateComplete;
    const root = el.shadowRoot!;
    const field = () => must(root.querySelector<MsDateField>(".inline-form ms-date-field"), "the form's date field");
    const confirm = async () => {
      must(root.querySelector<HTMLElement>(".inline-form ha-button.confirm"), "the confirm button").click();
      await tick();
      await el.updateComplete;
    };
    const of = (type: string): SentMessage[] => sent.filter((m) => m.type === `maintenance_supporter/task/${type}`);
    return { el, root, field, confirm, of };
  }

  it("the quick actions' Reset", async () => {
    const { el, root, field, confirm, of } = await quickActions();
    must([...root.querySelectorAll<HTMLElement>(".actions ha-button")].find((b) => b.textContent!.trim() === "Reset"), "Reset").click();
    await el.updateComplete;
    await typeDate(field(), "soon");
    await confirm();
    expect(of("reset").length, "not reset to the date that stood there").to.equal(0);
    expect(root.querySelector(".error")?.textContent).to.contain("Not a valid date");
    expect(redLine(field())).to.contain("Not a valid date");

    await typeDate(field(), "2020-03-15");
    await confirm();
    expect(of("reset").length).to.equal(1);
    expect(of("reset")[0].date).to.equal("2020-03-15");
  });

  it("the quick actions' Postpone", async () => {
    const { el, root, field, confirm, of } = await quickActions();
    must(root.querySelector<HTMLElement>(".qa-postpone"), "Postpone").click();
    await el.updateComplete;
    pickDateField(field(), "2026-11-01");
    await el.updateComplete;
    await typeDate(field(), "soon");
    await confirm();
    expect(of("postpone").length, "not postponed to the date that stood there").to.equal(0);
    expect(root.querySelector(".error")?.textContent).to.contain("Not a valid date");

    await typeDate(field(), "2026-12-24");
    await confirm();
    expect(of("postpone").length).to.equal(1);
    expect(of("postpone")[0].until).to.equal("2026-12-24");
  });

  it("the vacation card", async () => {
    const state = { enabled: false, is_active: false, start: "2026-08-01", end: "2026-08-14", buffer_days: 7, exempt_task_ids: [] };
    const { hass, sent } = createMockHass({
      handlers: {
        "maintenance_supporter/vacation/state": () => state,
        "maintenance_supporter/vacation/update": (msg) => ({ ...state, ...msg }),
      },
    });
    (hass as Record<string, unknown>).user = { id: "u1", is_admin: true };
    const el = await fixture<Litish>(html`<maintenance-vacation-section-card .hass=${hass}></maintenance-vacation-section-card>`);
    await tick();
    await el.updateComplete;
    const root = el.shadowRoot!;
    const [start, end] = [...root.querySelectorAll<MsDateField>("ms-date-field")];
    expect(end !== undefined, "two date fields").to.equal(true);
    const save = async () => {
      must(root.querySelector<HTMLElement>(".actions .btn.primary"), "Save, armed").click();
      await tick();
      await el.updateComplete;
    };
    const updates = () => sent.filter((m) => m.type === "maintenance_supporter/vacation/update");
    await typeDate(start, "2026-09-01");
    await typeDate(end, "soon");
    await save();
    expect(updates().length, "not with the end that stood there").to.equal(0);
    expect(root.querySelector(".error")?.textContent).to.contain("Not a valid date");
    expect(redLine(end)).to.contain("Not a valid date");

    await typeDate(end, "2026-09-10");
    await save();
    expect(updates().length).to.equal(1);
    expect(updates()[0]).to.include({ start: "2026-09-01", end: "2026-09-10" });
  });

  it("a part's quick form with a date (an order's delivery day)", async () => {
    const commits: Array<{ amount: number; date: string }> = [];
    const el = await fixture<Litish>(html`<ms-part-quick-form lang="en" label="Ordered" date-label="Arrives" confirm-label="Order"
      @quick-commit=${(e: CustomEvent) => commits.push(e.detail)}></ms-part-quick-form>`);
    await el.updateComplete;
    const field = must(el.shadowRoot!.querySelector<MsDateField>("ms-date-field"), "the delivery day");
    const confirm = async () => {
      must(el.shadowRoot!.querySelector<HTMLElement>(".part-pill.confirm"), "confirm").click();
      await el.updateComplete;
    };
    await typeDate(field, "soon");
    await confirm();
    expect(commits.length).to.equal(0);
    expect(redLine(field)).to.contain("Not a valid date");
    await typeDate(field, "2027-03-15");
    await confirm();
    expect(commits).to.deep.equal([{ amount: 1, date: "2027-03-15" }]);
  });

  it("the settings' history export: no file with the range that stood there, and a wrong vacation date is not its business", async () => {
    const { hass, sent } = createMockHass({
      handlers: { "maintenance_supporter/settings": () => DEFAULT_SETTINGS_RESPONSE, "maintenance_supporter/csv/history": () => ({ csv: "a,b" }) },
    });
    const el = await fixture<Litish>(html`<maintenance-settings-view .hass=${hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>`);
    // The file itself is not the point here.
    (el as unknown as { _downloadFile: () => void })._downloadFile = () => undefined;
    const root = el.shadowRoot!;
    for (let i = 0; i < 100 && !root.querySelector(".history-csv-block"); i++) await tick();
    const from = must(root.querySelector<MsDateField>(".history-csv-from"), "the export's first day");
    const exportNow = async () => {
      must(root.querySelector<HTMLElement>(".history-csv-btn"), "Export").click();
      await tick();
      await el.updateComplete;
    };
    const exports = () => sent.filter((m) => m.type === "maintenance_supporter/csv/history");
    await typeDate(from, "last spring");
    await exportNow();
    expect(exports().length, "no export of everything instead").to.equal(0);
    expect(redLine(from)).to.contain("Not a valid date");
    await typeDate(from, "2026-03-01");
    // A date field elsewhere on the page with a wrong entry: the vacation
    // dates save as they change, the export does not wait for them.
    const other = [...root.querySelectorAll<MsDateField>("ms-date-field")].find((f) => !f.classList.contains("history-csv-date"));
    if (other) await typeDate(other, "soon");
    await exportNow();
    expect(exports().length).to.equal(1);
    expect(exports()[0].date_from).to.equal("2026-03-01");
  });
});
