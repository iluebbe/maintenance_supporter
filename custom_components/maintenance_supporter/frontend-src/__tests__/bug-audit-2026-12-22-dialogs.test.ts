/**
 * Bug audit 2026-12-22, the dialogs.
 *
 * R3   "Failed makes X due at once" only where the server does that.
 * R4   A task a failed result made due is not "Postponed".
 * D1   A sensor rule keeps the season and the series end of the interval;
 * T1   a weekday or monthly schedule beside a rule goes back as it came.
 * D2   A template's task keeps its fixed date, its season and its note.
 * D3   Escape in a date being typed does not reach the dialog around it.
 * D4   12.05, Backspace, 7 is 12.07 in the history entry editor.
 * D5   Reset and Pause (the prompt) stop at a date typed wrong (P1).
 * D6   A named reading is read the way its hint is written.
 * D7   "By device" looks again on every opening.
 * D8   Completion data that is no JSON object is refused; JSON left over
 *      from another service does not beat the fields shown.
 * D9   A late answer leaves the dialog opened since alone.
 * D10  No "New task" without an object it can go into.
 * D11  An emptied amount of a part is refused, not kept in silence.
 * D12  A refused save brings its reason into view.
 * T3   A state rule on an attribute shows and starts on the attribute.
 * T7   "Triggered as soon as you save" only where that is so.
 * T9   A runtime rule's state may hold a comma.
 */

import { expect, fixture, html } from "@open-wc/testing";
import { sendKeys } from "@web/test-runner-commands";
import { render } from "lit";
import "../components/confirm-dialog.js";
import "../components/complete-dialog.js";
import "../components/history-edit-dialog.js";
import "../components/ms-date-field.js";
import "../components/object-dialog.js";
import "../components/task-dialog.js";
import "../maintenance-card.js";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import type { MaintenanceConfirmDialog } from "../components/confirm-dialog";
import type { HistoryEntryDraft, MaintenanceHistoryEditDialog } from "../components/history-edit-dialog";
import type { MsDateField } from "../components/ms-date-field";
import type { MaintenanceObjectDialog } from "../components/object-dialog";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import { __resetSettingsCacheForTests } from "../dialog-mount.js";
import { hasObjectForTask } from "../helpers/object-tree.js";
import { broughtForward, failedOutcome, failedOutcomeText } from "../helpers/result-check.js";
import { sensorStartingDue, type StateRuleDraft } from "../helpers/state-rule-start.js";
import { applyTypeFields, typeFieldsFromConfig } from "../helpers/trigger-fields.js";
import type { MaintenanceSupporterCard } from "../maintenance-card";
import { renderNewMenu, type CreateMenuHost } from "../panel/create-menu.js";
import { taskDetailCtx, type TaskDetailHost } from "../panel/task-detail-context.js";
import { formatNumber, numberText, parseNumber, setProfilePrefs, t } from "../styles.js";
import type { TriggerConfig } from "../types";
import { captureToasts, createMockHass, openTaskSection, type CreateMockHassOptions, type SentMessage } from "./_test-utils.js";

type Priv = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

async function taskDialog(opts: CreateMockHassOptions = {}) {
  const mock = createMockHass(opts);
  const el = await fixture<MaintenanceTaskDialog>(html`<maintenance-task-dialog .hass=${mock.hass}></maintenance-task-dialog>`);
  return { el, p: el as unknown as Priv, root: () => el.shadowRoot!, ...mock };
}

const BASE = { id: "t1", name: "Descale", type: "cleaning", schedule_type: "time_based", interval_days: 30, warning_days: 7, enabled: true };
const RULE: TriggerConfig = { type: "threshold", entity_id: "sensor.x", entity_ids: ["sensor.x"], trigger_above: 5 };
const updates = (sent: SentMessage[]) => sent.filter((m) => m.type === "maintenance_supporter/task/update");
const creates = (sent: SentMessage[]) => sent.filter((m) => m.type === "maintenance_supporter/task/create");

afterEach(() => setProfilePrefs({ number_format: "language" } as never));

// ── D#321 ─────────────────────────────────────────────────────────────

describe("R3: what the completion dialog says a failed result does", () => {
  const TEST = { id: "test", name: "Test", ask_result: true, on_fail: { due: "rep", pause: ["clean"], pause_self: true } };
  const REPLACE = { id: "rep", name: "Replace" };
  const CLEAN = { id: "clean", name: "Clean" };
  const outcome = (rep: object = {}, clean: object = {}) =>
    failedOutcome(TEST as never, [TEST, { ...REPLACE, ...rep }, { ...CLEAN, ...clean }] as never);

  it("nothing follows for a task that is archived, off, done or paused", () => {
    for (const over of [{ archived_at: "2026-01-01" }, { enabled: false }, { is_done: true }, { paused_at: "2026-01-01" }, { paused_at: "2026-01-01", paused_for: { other: "2026-01-01" } }]) {
      expect(outcome(over), JSON.stringify(over)).to.deep.equal({ due: "Replace", paused: [], nothing: true });
    }
    const text = failedOutcomeText(outcome({ is_done: true })!, "en");
    expect(text).to.contain("“Replace” cannot become due");
    expect(text).to.not.contain("at once");
    // One that waits for this very task is let go first.
    expect(outcome({ paused_at: "2026-01-01", paused_for: { test: "2026-01-01" } })?.nothing).to.equal(undefined);
    expect(outcome({ paused_at: "2026-01-01", paused_for: { test: "2026-01-01", other: "2026-01-01" } })?.nothing, "it waits for another one as well").to.equal(true);
  });

  it("nothing follows for a task that needs its sensor beside its schedule while the sensor is quiet", () => {
    const both = { trigger_config: { ...RULE, trigger_combinator: "all" }, interval_days: 90, trigger_active: false, status: "ok" };
    expect(outcome(both)?.nothing).to.equal(true);
    expect(outcome({ ...both, trigger_active: true })?.nothing).to.equal(undefined);
    expect(outcome({ ...both, status: "overdue" })?.nothing, "due already: the others wait for it").to.equal(undefined);
    // The server asks for the rule's "all" alone (bug round 2026-12-22, F2).
    expect(outcome({ ...both, interval_days: null })?.nothing, "weekdays or a date beside it").to.equal(true);
    expect(outcome({ ...both, trigger_config: RULE })?.nothing, "whichever comes first").to.equal(undefined);
  });

  it("the paused ones: without a task the server does not pause", () => {
    expect(outcome()?.paused).to.deep.equal(["Clean", "Test"]);
    expect(outcome({}, { archived_at: "2026-01-01" })?.paused).to.deep.equal(["Test"]);
    expect(outcome({}, { paused_at: "2026-01-01" })?.paused).to.deep.equal(["Test"]);
    expect(outcome({}, { paused_at: "2026-01-01", paused_for: { test: "2026-01-01" } })?.paused).to.deep.equal(["Clean", "Test"]);
    expect(outcome({}, { paused_at: "2026-01-01", paused_for: { other: "2026-01-01" } })?.paused, "it waits for this one too").to.deep.equal(["Clean", "Test"]);
  });

  it("no sentence for a completion dated before the last one", async () => {
    const el = await fixture<MaintenanceCompleteDialog>(html`<maintenance-complete-dialog .hass=${createMockHass().hass as never}></maintenance-complete-dialog>`);
    Object.assign(el, { entryId: "e1", taskId: "test", lang: "en", askResult: true, failedOutcome: outcome(), lastPerformed: "2026-12-10" });
    el.open();
    await el.updateComplete;
    const notes = () => el.shadowRoot!.querySelectorAll(".result-note").length;
    expect(notes()).to.equal(1);
    (el as unknown as Priv)._completedAt = "2026-12-09T10:00";
    await el.updateComplete;
    expect(notes()).to.equal(0);
    (el as unknown as Priv)._completedAt = "2026-12-10T10:00";
    await el.updateComplete;
    expect(notes()).to.equal(1);
  });
});

describe("R4: a task brought forward by a failed result is not postponed", () => {
  const REPLACE = { ...BASE, id: "rep", name: "Replace", status: "overdue", days_until_due: 0, due_override: "2026-12-22" };
  const waiting = { ...BASE, id: "test", name: "Test", status: "paused", paused: true, paused_at: "2026-12-22T10:00:00+00:00", paused_for: { rep: "2026-12-22" }, days_until_due: null };

  it("as long as another task waits for it", () => {
    expect(broughtForward("rep", [waiting])).to.equal(true);
    expect(broughtForward("rep", [{ ...waiting, paused_at: null }])).to.equal(false);
    expect(broughtForward("rep", [{ ...waiting, paused_for: { other: "2026-01-01" } }])).to.equal(false);
    expect(broughtForward("rep", null)).to.equal(false);
    const ctxOf = (tasks: unknown[]) => taskDetailCtx({
      _getObject: () => ({ entry_id: "e1", object: { name: "Alarm" }, tasks }), hass: createMockHass().hass,
      _lang: "en", _features: {}, _dismissedSuggestions: new Set(), _collapsedSections: new Set(),
    } as unknown as TaskDetailHost, "e1", "rep");
    expect(ctxOf([REPLACE, waiting]).broughtForward).to.equal(true);
    expect(ctxOf([REPLACE]).broughtForward).to.equal(false);
  });

  it("the card has no clock on it", async () => {
    const count = async (tasks: unknown[]) => {
      __resetSettingsCacheForTests();
      const { hass } = createMockHass({ handlers: { "maintenance_supporter/objects": () => ({ objects: [{ entry_id: "e1", object: { id: "e1", name: "Alarm" }, tasks }] }) } });
      const el = await fixture<MaintenanceSupporterCard>(html`<maintenance-supporter-card></maintenance-supporter-card>`);
      el.setConfig({ type: "custom:maintenance-supporter-card", show_documents: false, filter_status: [] } as never);
      el.hass = hass as never;
      await tick(80);
      await el.updateComplete;
      expect(el.shadowRoot!.querySelectorAll(".task-name").length).to.equal(tasks.length);
      return el.shadowRoot!.querySelectorAll(".postponed-icon").length;
    };
    expect(await count([REPLACE])).to.equal(1);
    expect(await count([REPLACE, waiting])).to.equal(0);
  });
});

// ── the task dialog: schedules beside a sensor rule ───────────────────

describe("D1/T1: a sensor rule leaves the schedule beside it alone", () => {
  it("the season and the series end of an interval go along", async () => {
    const { el, p, sent, root } = await taskDialog();
    await el.openEdit("e1", { ...BASE, interval_days: 14, schedule: { kind: "interval", every: 14, unit: "days", season_months: [4, 5], ends: { count: 6 } } } as never);
    p._setSensorRule("threshold", "sensor.x");
    p._triggerAbove = "5";
    await openTaskSection(el, "schedule");
    expect(root().querySelectorAll(".season-chip.selected").length, "what is saved is shown").to.equal(2);
    await p._save();
    const msg = updates(sent)[0];
    expect(msg.schedule_type).to.equal("sensor_based");
    expect(msg.interval_days).to.equal(14);
    expect(msg.schedule).to.deep.equal({ kind: "interval", season_months: [4, 5], ends: { count: 6 } });
  });

  const MONDAYS = { kind: "weekdays", weekdays: [0], offset: 1, season_months: [4, 5] };
  const sensorTask = (schedule: object) => ({ ...BASE, schedule_type: "sensor_based", interval_days: null, schedule, trigger_config: RULE }) as never;

  it("a calendar schedule goes back unchanged", async () => {
    for (const schedule of [MONDAYS, { kind: "day_of_month", day: 1, months: [9] }, { kind: "nth_weekday", nth: -1, weekday: 4 }, { kind: "calendar", entity_id: "calendar.bins" }]) {
      const { el, p, sent } = await taskDialog();
      await el.openEdit("e1", sensorTask(schedule));
      p._notes = "changed";
      await p._save();
      expect(updates(sent)[0].schedule, schedule.kind).to.deep.equal(schedule);
      expect(updates(sent)[0].trigger_config).to.deep.include({ type: "threshold" });
    }
  });

  it("the row and the preview name it; it can be removed or replaced", async () => {
    const { el, p, sent, root } = await taskDialog();
    await el.openEdit("e1", sensorTask(MONDAYS));
    await el.updateComplete;
    const row = () => root().querySelector('[data-rule="schedule"]')?.textContent ?? root().querySelector(".content")!.textContent!;
    expect(row()).to.contain(t("recurrence_on_days", "en"));
    expect(p._previewScheduleDict()).to.deep.equal(MONDAYS);
    p._intervalDays = "30";
    expect(p._savePayload().schedule.kind, "a safety interval takes its place").to.equal("interval");
    p._intervalDays = "";
    p._removeRule("schedule");
    await p._save();
    // Said outright: left out, the server keeps it (bug round 2026-12-22, F1).
    expect(updates(sent)[0].schedule).to.equal(null);
  });

  it("without the sensor rule it is the schedule", async () => {
    const { el, p, sent } = await taskDialog();
    await el.openEdit("e1", sensorTask({ kind: "day_of_month", day: 1, months: [9] }));
    p._removeRule("trigger");
    await p._save();
    expect(updates(sent)[0].schedule_type).to.equal("day_of_month");
    expect(updates(sent)[0].schedule).to.deep.equal({ kind: "day_of_month", day: 1, months: [9] });
  });

  it("nothing of it rides into the next new task", async () => {
    const { el, p } = await taskDialog();
    await el.openEdit("e1", sensorTask(MONDAYS));
    await el.openCreate("e1");
    p._setSensorRule("threshold", "sensor.x");
    p._intervalDays = "";
    expect("schedule" in p._savePayload()).to.equal(false);
  });
});

describe("D2: a new task from a template", () => {
  const choice = (over: object) => ({ template: "Heating", name: "Inspection", type: "inspection", schedule_type: "time_based", interval_days: 365, warning_days: 21, ...over });

  it("keeps the fixed date, the season and the note", async () => {
    const { el, p, sent } = await taskDialog();
    await el.openCreate("e1");
    p._applyTemplateTask(choice({ schedule: { kind: "day_of_month", day: 1, months: [9] }, notes: "Book early." }));
    await p._save();
    const msg = creates(sent)[0];
    expect(msg.schedule).to.deep.equal({ kind: "day_of_month", day: 1, months: [9] });
    expect(msg.schedule_type).to.equal("day_of_month");
    expect(msg.notes).to.equal("Book early.");
    expect(msg.warning_days).to.equal(21);
  });

  it("a seasonal interval, then a plain one picked instead", async () => {
    const { el, p } = await taskDialog();
    await el.openCreate("e1");
    p._applyTemplateTask(choice({ interval_days: 14, schedule: { kind: "interval", every: 14, season_months: [4, 5] }, notes: "n" }));
    expect(p._savePayload()).to.deep.include({ schedule_type: "time_based", interval_days: 14, interval_unit: "days", schedule: { kind: "interval", season_months: [4, 5] } });
    p._applyTemplateTask(choice({ schedule: null, notes: null }));
    expect(p._savePayload()).to.deep.include({ interval_days: 365, notes: null, schedule: { kind: "interval" } });
  });

  it("the list says the date, not 365 days", async () => {
    const { el, p, root } = await taskDialog({ handlers: { "maintenance_supporter/templates": () => ({ templates: [{ name: "Heating", tasks: [choice({ schedule: { kind: "day_of_month", day: 1, months: [9] } })] }] }) } });
    await el.openCreate("e1");
    await p._loadTemplateChoices();
    p._betaStep = "template";
    await el.updateComplete;
    const desc = root().querySelector(".template-task .chooser-desc")!.textContent!;
    expect(desc).to.not.contain("365");
    expect(desc).to.contain("Sep");
  });
});

// ── dates ─────────────────────────────────────────────────────────────

describe("D3: Escape gives up the typed date, not the dialog", () => {
  it("the key does not leave the field", async () => {
    const box = await fixture<HTMLElement>(html`<div><ms-date-field kind="date" lang="en"></ms-date-field></div>`);
    const el = box.querySelector<MsDateField>("ms-date-field")!;
    (el as unknown as Priv)._typing = true;
    await el.updateComplete;
    let reached = 0;
    const seen = () => { reached++; };
    document.addEventListener("keydown", seen);
    try {
      const input = el.shadowRoot!.querySelector<HTMLInputElement>("input")!;
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true, cancelable: true }));
      await el.updateComplete;
      expect(reached).to.equal(0);
      expect((el as unknown as Priv)._typing).to.equal(false);
    } finally {
      document.removeEventListener("keydown", seen);
    }
  });
});

describe("D5/P1: the prompt stops at a date typed wrong", () => {
  it("half a date does not confirm; emptied or complete it does", async () => {
    const el = await fixture<MaintenanceConfirmDialog>(html`<maintenance-confirm-dialog .hass=${createMockHass().hass as never}></maintenance-confirm-dialog>`);
    let result: { confirmed: boolean; value: string } | null = null;
    void el.prompt({ title: "Reset", message: "", inputLabel: "Date", inputType: "date" }).then((r) => { result = r; });
    await el.updateComplete;
    const input = el.shadowRoot!.querySelector<HTMLInputElement>("input.field-input")!;
    input.focus();
    await sendKeys({ type: "02" });
    expect(input.validity.badInput, "the browser sees half a date").to.equal(true);
    await (el as unknown as Priv)._confirmAction();
    await tick();
    await el.updateComplete;
    expect(result).to.equal(null);
    expect(el.shadowRoot!.querySelector(".field-error")?.textContent).to.equal(t("date_type_invalid", "en"));
    input.value = "2026-12-01";
    input.dispatchEvent(new Event("input"));
    await (el as unknown as Priv)._confirmAction();
    await tick();
    expect(result).to.deep.equal({ confirmed: true, value: "2026-12-01" });
  });
});

// ── typed numbers ─────────────────────────────────────────────────────

describe("D6: a typed number is read the way numbers are shown", () => {
  it("in the profile's format", () => {
    expect(parseNumber("12.400,2", "de")).to.equal(12400.2);
    expect(parseNumber("12,400.2", "en")).to.equal(12400.2);
    expect(parseNumber("12\u202f400,2", "fr")).to.equal(12400.2);
    expect(parseNumber("12'400.2", "en")).to.equal(12400.2);
    expect(parseNumber("1.234.567", "de")).to.equal(1234567);
    expect(parseNumber("12.400", "de")).to.equal(12400);
    expect(parseNumber("12.400", "en")).to.equal(12.4);
    expect(parseNumber("1.234", "fr"), "a dot groups nothing in French").to.equal(1.234);
  });

  it("either decimal mark where it cannot be a group", () => {
    for (const lang of ["de", "en", "fr"]) {
      expect(parseNumber("12,5", lang)).to.equal(12.5);
      expect(parseNumber("12.5", lang)).to.equal(12.5);
      expect(parseNumber("0.125", lang)).to.equal(0.125);
      expect(parseNumber("-3", lang)).to.equal(-3);
    }
    expect(parseNumber("12,400.2", "de"), "both marks: the last one is the decimal").to.equal(12400.2);
  });

  it("nothing for what is no number", () => {
    for (const text of ["", "abc", "12a", "1.2.3", "1,2.3,4", ".", "--1", "12.34.567"]) expect(parseNumber(text, "de"), text).to.equal(null);
  });

  it("what is written into a field is read back as the same number", () => {
    for (const lang of ["de", "en", "fr", "hi", "sl"]) {
      for (const n of [1.234, 1234.567, 0.5, 12000, -4.25]) {
        expect(parseNumber(numberText(n, lang), lang), `${lang} ${n}`).to.equal(n);
        expect(parseNumber(formatNumber(n, lang, { maximumFractionDigits: 3 }), lang), `${lang} shown ${n}`).to.equal(n);
      }
    }
  });

  async function readings(lang: string, value: string) {
    const { hass, sent } = createMockHass({ language: lang } as never);
    const el = await fixture<MaintenanceCompleteDialog>(html`<maintenance-complete-dialog .hass=${hass as never}></maintenance-complete-dialog>`);
    Object.assign(el, { entryId: "e1", taskId: "t1", lang, readings: [{ id: "m", name: "Meter" }] });
    el.open();
    (el as unknown as Priv)._readingValues = { m: value };
    await (el as unknown as Priv)._complete();
    await el.updateComplete;
    return { el, msg: sent.find((m) => m.type === "maintenance_supporter/task/complete") };
  }

  it("the completion dialog stores the meter, and refuses what is none", async () => {
    expect((await readings("de", "12.400,2")).msg?.reading_values).to.deep.equal({ m: 12400.2 });
    const { el, msg } = await readings("en", "abc");
    expect(msg).to.equal(undefined);
    expect((el as unknown as Priv)._error).to.equal("Meter: invalid value");
  });
});

const draftEntry = (over: Partial<HistoryEntryDraft> = {}): HistoryEntryDraft => ({
  entry_id: "e1", task_id: "t1", original_timestamp: "2026-08-01T10:00:00", type: "completed", timestamp: "2026-08-01T10:00:00",
  notes: null, cost: null, duration: null, completed_by: null, ...over,
});

async function historyDialog(entry: HistoryEntryDraft) {
  const { hass, sent } = createMockHass({
    handlers: { "maintenance_supporter/parts/overview": () => ({ parts: [{ part_id: "p1", name: "Filter", entry_id: "e1", object_name: "Machine", consumers: [] }] }) },
  });
  const el = await fixture<MaintenanceHistoryEditDialog>(html`<maintenance-history-edit-dialog .hass=${hass}></maintenance-history-edit-dialog>`);
  el.openEdit(entry);
  await tick(20);
  await el.updateComplete;
  return { el, p: el as unknown as Priv, sent, saved: () => sent.find((m) => m.type === "maintenance_supporter/task/history/update") };
}

/** Backspace at the end of the field, then a digit, with real keys. */
async function correctLastDigit(input: HTMLInputElement, digit: string): Promise<void> {
  input.focus();
  await sendKeys({ press: "End" });
  await sendKeys({ press: "Backspace" });
  await tick(20);
  await sendKeys({ type: digit });
  await tick(20);
}

describe("D4/D11/D6: the history entry editor keeps what is typed", () => {
  it("the cost: 12.05, Backspace, 7 is 12.07", async () => {
    const { el, p, saved } = await historyDialog(draftEntry({ cost: 12.05 }));
    const cost = el.shadowRoot!.querySelector("ms-cost-input")!;
    await correctLastDigit(cost.shadowRoot!.querySelector<HTMLInputElement>("input[type=number]")!, "7");
    await p._save();
    expect(saved()?.cost).to.equal(12.07);
  });

  it("the reading: 1234.05, Backspace, 7 is 1234.07", async () => {
    const { el, p, saved } = await historyDialog(draftEntry({ reading_value: 1234.05, task_type: "reading" }));
    await correctLastDigit(el.shadowRoot!.querySelector<HTMLInputElement>('input[step="any"]')!, "7");
    await p._save();
    expect(saved()?.reading_value).to.equal(1234.07);
  });

  it("a part's amount: 1.05 the same way; emptied or 0 is refused", async () => {
    const used = { used_parts: [{ part_id: "p1", name: "Filter", quantity: 1.05 }] };
    const { el, p, saved } = await historyDialog(draftEntry(used));
    const qty = () => el.shadowRoot!.querySelector<HTMLInputElement>(".part-qty")!;
    await correctLastDigit(qty(), "7");
    expect(qty().value).to.equal("1.07");
    for (const wrong of ["", "0", "99999"]) {
      qty().value = wrong;
      qty().dispatchEvent(new Event("input"));
      await p._save();
      expect(saved(), `amount "${wrong}"`).to.equal(undefined);
      expect(p._error).to.contain(formatNumber(10000, "en"));
    }
    qty().value = "1.07";
    qty().dispatchEvent(new Event("input"));
    await p._save();
    expect((saved()?.used_parts as Array<{ quantity: number }>)[0].quantity).to.equal(1.07);
  });

  it("a part ticked again starts at 1, whatever was typed before", async () => {
    const { el, p, saved } = await historyDialog(draftEntry({ used_parts: [{ part_id: "p1", name: "Filter", quantity: 4 }] }));
    const qty = el.shadowRoot!.querySelector<HTMLInputElement>(".part-qty")!;
    qty.value = "";
    qty.dispatchEvent(new Event("input"));
    const box = el.shadowRoot!.querySelector<HTMLInputElement>(".part-row-edit input[type=checkbox]")!;
    box.click();
    await el.updateComplete;
    box.click();
    await el.updateComplete;
    await p._save();
    expect((saved()?.used_parts as Array<{ quantity: number }>)[0].quantity).to.equal(1);
  });

  it("a named reading that is no number is refused; an untouched one is no change", async () => {
    const { p, sent, saved } = await historyDialog(draftEntry({ reading_values: [{ id: "m", name: "Meter", value: 1.234 }] as never }));
    p._readingText = { m: "abc" };
    await p._save();
    expect(p._error).to.equal("Meter: invalid value");
    p._readingText = { m: "1.234" };
    await p._save();
    expect(saved()).to.equal(undefined);
    expect(sent.some((m) => String(m.type).includes("history"))).to.equal(false);
  });
});

// ── the task dialog and what is around it ─────────────────────────────

describe("D7: the object's device is looked up on every opening", () => {
  it("linked meanwhile, it is found", async () => {
    let device: string | null = null;
    const { el, p } = await taskDialog({ handlers: { "maintenance_supporter/objects": () => ({ objects: [{ entry_id: "e1", object: { name: "Pump", ha_device_id: device } }] }) } });
    await el.openCreate("e1");
    await p._loadObjectDevice();
    expect(p._objectDevice.deviceId).to.equal(null);
    device = "dev1";
    await el.openCreate("e1");
    await p._loadObjectDevice();
    expect(p._objectDevice.deviceId).to.equal("dev1");
    device = "dev2";
    await el.openEdit("e1", BASE as never);
    await p._loadObjectDevice();
    expect(p._objectDevice.deviceId).to.equal("dev2");
  });
});

describe("D8: the data of the completion action", () => {
  async function withAction(service: string, json: string, data: object = {}) {
    const d = await taskDialog();
    (d.hass as unknown as Priv).services = { script: { flush: { fields: {} } }, light: { turn_on: { fields: { brightness: { selector: { number: {} } } } } } };
    d.el.completionActionsEnabled = true;
    await d.el.openEdit("e1", BASE as never);
    Object.assign(d.p, { _actionService: service, _actionDataJsonFallback: json, _actionData: data });
    return d;
  }

  it("text that is no JSON object is refused by Save and by Test", async () => {
    for (const text of ["{entity_id: light.x}", "[1]", "5"]) {
      const { p, sent } = await withAction("script.flush", text);
      await p._save();
      expect(updates(sent).length, text).to.equal(0);
      expect(p._error).to.equal("Data (JSON, optional): invalid value");
      await p._testAction();
      expect(p._actionTestResult).to.equal("error");
    }
    const { p, sent } = await withAction("script.flush", '{"a": 1}');
    await p._save();
    expect((updates(sent)[0].on_complete_action as Priv).data).to.deep.equal({ a: 1 });
  });

  it("without a service there is no data to refuse", async () => {
    const { p, sent } = await withAction("", "{broken");
    await p._save();
    expect(updates(sent).length).to.equal(1);
  });

  it("text left over from another service does not beat the fields", async () => {
    for (const text of ['{"a": 1}', "{broken"]) {
      const { p, sent } = await withAction("light.turn_on", text, { brightness: 80 });
      await p._save();
      expect((updates(sent)[0].on_complete_action as Priv).data).to.deep.equal({ brightness: 80 });
    }
  });
});

describe("D9: a late answer and the dialog opened since", () => {
  it("task: the newer form stays, the older task's settings are still sent", async () => {
    const answer = deferred<unknown>();
    const { el, p, sent } = await taskDialog({ handlers: { "maintenance_supporter/task/update": () => answer.promise } as never });
    let savedEvents = 0;
    el.addEventListener("task-saved", () => { savedEvents++; });
    await el.openEdit("e1", { ...BASE, name: "A" } as never);
    p._adaptiveEnabled = true;
    const saving = p._save();
    p._close();
    await el.openEdit("e2", { ...BASE, id: "t2", name: "B" } as never);
    p._name = "B typed";
    expect(p._loading, "the new form can be saved").to.equal(false);
    answer.resolve({});
    await saving;
    expect(p._open).to.equal(true);
    expect(p._name).to.equal("B typed");
    expect(p._taskId).to.equal("t2");
    expect(savedEvents).to.equal(1);
    const adaptive = sent.find((m) => m.type === "maintenance_supporter/task/set_adaptive");
    expect(adaptive).to.deep.include({ entry_id: "e1", task_id: "t1", enabled: true });
  });

  it("task: a new one is named as itself, and a refusal is a toast", async () => {
    let answer = deferred<unknown>();
    const { el, p } = await taskDialog({ handlers: { "maintenance_supporter/task/create": () => answer.promise } as never });
    const created: unknown[] = [];
    el.addEventListener("task-saved", (e) => created.push((e as CustomEvent).detail.created));
    const toasts = captureToasts(el);
    const saveNew = async () => {
      await el.openCreate("e1");
      p._name = "A";
      const saving = p._save();
      await el.openEdit("e2", { ...BASE, id: "t2", name: "B" } as never);
      return saving;
    };
    let saving = saveNew();
    await tick(20);
    answer.resolve({ task_id: "new" });
    await saving;
    expect(created).to.deep.equal([{ entryId: "e1", taskId: "new", name: "A" }]);
    answer = deferred();
    saving = saveNew();
    await tick(20);
    answer.reject({ code: "x", message: "Refused" });
    await saving;
    expect(p._error).to.equal("");
    expect(p._open).to.equal(true);
    expect(toasts.length).to.equal(1);
    expect(toasts[0].message.startsWith("A: ")).to.equal(true);
  });

  it("object: the same", async () => {
    let answer = deferred<unknown>();
    const { hass } = createMockHass({ handlers: { "maintenance_supporter/object/update": () => answer.promise, "maintenance_supporter/object/replace": () => answer.promise } as never });
    const el = await fixture<MaintenanceObjectDialog>(html`<maintenance-object-dialog .hass=${hass}></maintenance-object-dialog>`);
    const p = el as unknown as Priv;
    const toasts = captureToasts(el);
    let events = 0;
    el.addEventListener("object-saved", () => { events++; });
    el.addEventListener("object-replaced", () => { events++; });
    el.openEdit("e1", { name: "A" } as never);
    let saving = p._save();
    p._close();
    el.openEdit("e2", { name: "B" } as never);
    expect(p._loading).to.equal(false);
    answer.resolve({});
    await saving;
    expect([p._open, p._name, events]).to.deep.equal([true, "B", 1]);

    answer = deferred();
    el.openReplace("e1", { name: "A" } as never);
    saving = p._replace();
    el.openEdit("e2", { name: "B" } as never);
    answer.reject({ code: "x", message: "Refused" });
    await saving;
    expect([p._open, p._error, toasts.length]).to.deep.equal([true, "", 1]);
    expect(toasts[0].message.startsWith("A: ")).to.equal(true);
  });
});

describe("D10: New task needs an object", () => {
  const LIVE = { entry_id: "e1", object: { name: "Pump" }, tasks: [] };
  const GONE = { entry_id: "e2", object: { name: "Old", archived: true, archived_at: "2026-01-01" }, tasks: [] };
  const labels = (objects: unknown[]) => {
    const box = document.createElement("div");
    render(renderNewMenu({ _objects: objects, _newMenuOpen: true, _batteryFleetSetupAvailable: false, _toggleNewMenu: () => undefined, _closeNewMenu: () => undefined } as unknown as CreateMenuHost, "en"), box);
    return [...box.querySelectorAll(".popup-menu-item")].map((i) => i.textContent!.trim());
  };

  it("the Add menu leaves the entry out until there is one", () => {
    expect(hasObjectForTask([GONE])).to.equal(false);
    expect(hasObjectForTask(null)).to.equal(false);
    expect(labels([LIVE, GONE])).to.include(t("new_task", "en"));
    expect(labels([GONE])).to.not.include(t("new_task", "en"));
    expect(labels([]).length).to.be.greaterThan(0);
  });

  it("the card's button too; New object stays", async () => {
    const buttons = async (objects: unknown[]) => {
      __resetSettingsCacheForTests();
      const { hass } = createMockHass({ handlers: { "maintenance_supporter/objects": () => ({ objects }) } });
      (hass as unknown as Priv).user = { id: "u1", is_admin: true };
      const el = await fixture<MaintenanceSupporterCard>(html`<maintenance-supporter-card></maintenance-supporter-card>`);
      el.setConfig({ type: "custom:maintenance-supporter-card", show_actions: true, show_create: true } as never);
      el.hass = hass as never;
      await tick(80);
      await el.updateComplete;
      return [...el.shadowRoot!.querySelectorAll(".hdr-add")].map((b) => b.getAttribute("title"));
    };
    expect(await buttons([LIVE])).to.deep.equal([t("new_object", "en"), t("add_task", "en")]);
    expect(await buttons([GONE])).to.deep.equal([t("new_object", "en")]);
  });
});

describe("D12: a refused save brings its reason into view", () => {
  /** What was scrolled into view while `run` ran. */
  async function scrolled(run: () => Promise<void>): Promise<string[]> {
    const seen: string[] = [];
    const real = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scroll(this: Element) { seen.push(this.textContent!.trim()); };
    try {
      await run();
    } finally {
      Element.prototype.scrollIntoView = real;
    }
    return seen;
  }

  it("the task dialog, every time", async () => {
    const { el, p } = await taskDialog();
    await el.openEdit("e1", { ...BASE, schedule_type: "calendar", schedule: { kind: "calendar", entity_id: "" } } as never);
    const save = () => scrolled(async () => { await p._save(); await el.updateComplete; });
    expect(await save()).to.deep.equal([t("calendar_entity_required", "en")]);
    expect(await save(), "refused again for the same reason").to.deep.equal([t("calendar_entity_required", "en")]);
  });

  it("the completion dialog and the object dialog", async () => {
    const { hass } = createMockHass({ handlers: { "maintenance_supporter/object/update": () => Promise.reject({ code: "x", message: "Refused" }) } as never });
    const el = await fixture<MaintenanceCompleteDialog>(html`<maintenance-complete-dialog .hass=${hass as never}></maintenance-complete-dialog>`);
    Object.assign(el, { entryId: "e1", taskId: "t1", lang: "en", restockDefault: 1 });
    el.open();
    (el as unknown as Priv)._restockQty = "0";
    expect((await scrolled(async () => { await (el as unknown as Priv)._complete(); await el.updateComplete; })).length).to.equal(1);

    const objects = await fixture<MaintenanceObjectDialog>(html`<maintenance-object-dialog .hass=${hass}></maintenance-object-dialog>`);
    objects.openEdit("e1", { name: "A" } as never);
    await objects.updateComplete;
    expect((await scrolled(async () => { await (objects as unknown as Priv)._save(); await objects.updateComplete; })).length).to.equal(1);
  });
});

// ── rules ─────────────────────────────────────────────────────────────

describe("T3/T7: what a state rule reads, and whether it starts due", () => {
  const CLIMATE = "climate.living";
  const states = {
    [CLIMATE]: { state: "heat", attributes: { hvac_action: "Heating", eco: true } },
    "sensor.a": { state: "on" }, "sensor.b": { state: "off" },
    "climate.gone": { state: "unavailable", attributes: { hvac_action: "heating" } },
  };
  const draft = (over: Partial<StateRuleDraft>): StateRuleDraft => ({ entityIds: [CLIMATE], from: "", to: "heating", changes: "", ...over });

  it("a rule on an attribute reads the attribute", () => {
    expect(sensorStartingDue(states, draft({ attribute: "hvac_action" }), null)).to.equal(CLIMATE);
    expect(sensorStartingDue(states, draft({ attribute: "hvac_action", to: "heat" }), null), "the state is not asked").to.equal(null);
    expect(sensorStartingDue(states, draft({ attribute: "eco", to: "true" }), null)).to.equal(CLIMATE);
    expect(sensorStartingDue(states, draft({ attribute: "missing", to: "unknown" }), null)).to.equal(null);
    expect(sensorStartingDue(states, draft({ entityIds: ["climate.gone"], attribute: "hvac_action" }), null)).to.equal(null);
  });

  it("with all entities required, every one must read the state", () => {
    const both = draft({ entityIds: ["sensor.a", "sensor.b"], to: "on" });
    expect(sensorStartingDue(states, both, null)).to.equal("sensor.a");
    expect(sensorStartingDue(states, { ...both, entityLogic: "all" }, null)).to.equal(null);
    expect(sensorStartingDue(states, { ...both, to: "on\noff", entityLogic: "all" }, null)).to.equal("sensor.a");
  });

  async function hints(fields: object) {
    const { el, p, root, hass } = await taskDialog({ states: states as never });
    (hass as unknown as Priv).states = states;
    await el.openCreate("e1");
    p._setSensorRule("state_change", CLIMATE);
    Object.assign(p, { _intervalDays: "", ...fields });
    await openTaskSection(el, "trigger");
    return { starts: root().querySelector(".starts-due")?.textContent ?? null, now: root().querySelector(".trigger-live-hint:not(.starts-due)")?.textContent ?? "" };
  }

  it("the editor's lines name the attribute's value", async () => {
    const on = await hints({ _triggerAttribute: "hvac_action", _triggerToState: "heating" });
    expect(on.starts).to.contain("Heating");
    expect(on.now).to.contain("Heating");
    const missing = await hints({ _triggerAttribute: "missing", _triggerToState: "heating" });
    expect(missing.starts).to.equal(null);
    expect(missing.now).to.contain("unknown");
    const gone = await hints({ _triggerEntityId: "climate.gone", _triggerEntityIds: ["climate.gone"], _triggerAttribute: "hvac_action", _triggerToState: "heating" });
    expect(gone.now).to.contain("unavailable");
  });

  it("no promise where the interval is required too, or another sensor is off", async () => {
    expect((await hints({ _triggerToState: "heat" })).starts).to.not.equal(null);
    expect((await hints({ _triggerToState: "heat", _triggerCombinator: "all", _intervalDays: "30" })).starts).to.equal(null);
    expect((await hints({ _triggerToState: "heat", _triggerCombinator: "all" })).starts, "no interval: nothing else is required").to.not.equal(null);
    expect((await hints({ _triggerToState: "on", _triggerEntityIds: ["sensor.a", "sensor.b"], _triggerEntityLogic: "all" })).starts).to.equal(null);
  });
});

describe("T9: a runtime rule's states", () => {
  it("a comma in a state survives loading and saving, and more than eight fit", () => {
    const many = ["wash, rinse", ...Array.from({ length: 9 }, (_, i) => `s${i}`)];
    const out = { type: "runtime" } as TriggerConfig;
    applyTypeFields(out, typeFieldsFromConfig({ type: "runtime", trigger_runtime_hours: 5, trigger_on_states: many } as TriggerConfig));
    expect(out.trigger_on_states).to.deep.equal(many);
  });

  it("the typed field takes several", async () => {
    const { el, p, root } = await taskDialog();
    await el.openCreate("e1");
    p._setSensorRule("runtime");
    p._triggerRuntimeHours = "5";
    p._triggerOnStates = "wash, rinse";
    await openTaskSection(el, "trigger");
    const chips = root().querySelector<HTMLElement & { values: string[] }>("ms-state-chips.on-states")!;
    expect(chips.values).to.deep.equal(["wash, rinse"]);
    chips.dispatchEvent(new CustomEvent("states-changed", { detail: { value: ["wash, rinse", "spin"] } }));
    expect(p._triggerOnStates).to.equal("wash, rinse\nspin");
  });
});
