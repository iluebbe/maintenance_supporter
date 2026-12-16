/**
 * The decisions of 2026-12-06 on what the code review had left open.
 *
 * - A one-time task with a sensor rule reads as sensor-based. The task dialog
 *   dropped its date on every save; the date now stays as the task's
 *   schedule row, can be changed and can be removed there.
 * - The vacation preview lists what falls due before the departure as a
 *   group of its own.
 * - The state timeline judged an alert's hold time by the part of it inside
 *   the window; an alert that began before the window counts in full, and
 *   one that already stood when the records begin stays an alert.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/task-dialog.js";
import "../components/settings-view.js";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { buildRuleRows, scheduleSentence, type RuleDraft } from "../helpers/task-rules.js";
import { emptyTypeFields } from "../helpers/trigger-fields.js";
import { alertRule, segmentsOf, type AlertRule, type RecordedState } from "../helpers/state-timeline.js";
import { formatDate } from "../styles";
import { DEFAULT_FEATURES, DEFAULT_SETTINGS_RESPONSE, createMockHass, openTaskSection } from "./_test-utils.js";

// ─── A one-time task with a sensor rule ────────────────────────────────────

interface Priv {
  _savePayload(): Record<string, unknown>;
  _removeRule(id: string): void;
  _setScheduleType(value: string): void;
  _previewScheduleDict(): Record<string, unknown> | null;
  _scheduleType: string;
  _intervalDays: string;
  _dueDate: string;
}

const RULE_TASK = {
  id: "t1",
  name: "Inspect the seal",
  type: "inspection",
  warning_days: 7,
  enabled: true,
  schedule_type: "sensor_based",
  due_date: "2027-01-05",
  interval_days: null,
  schedule: { kind: "one_time", due_date: "2027-01-05" },
  trigger_config: { type: "threshold", entity_id: "sensor.level", entity_ids: ["sensor.level"], trigger_below: 10 },
};

async function edit(task: Record<string, unknown>) {
  const mock = createMockHass({});
  const el = await fixture<MaintenanceTaskDialog>(
    html`<maintenance-task-dialog .hass=${mock.hass}></maintenance-task-dialog>`,
  );
  await el.openEdit("e1", task as never);
  await el.updateComplete;
  return { el, p: el as unknown as Priv, root: () => el.shadowRoot! };
}

function draft(over: Partial<RuleDraft> = {}): RuleDraft {
  return {
    name: "Inspect the seal", enabled: true, typeLabel: "Inspection",
    scheduleType: "sensor_based", intervalDays: "", intervalUnit: "days", intervalAnchor: "completion",
    dueDate: "", weekdays: [], nth: "1", nthWeekday: "5", domDay: "1", domLastDay: false, calendarEntity: "",
    warningDays: "7",
    trigger: { ...emptyTypeFields(), type: "threshold", below: "10" } as never, triggerEntityIds: ["sensor.level"],
    triggerCombinator: "any", entityLogic: "any", compoundLogic: "AND", compoundCount: 0, compoundEntityIds: [],
    completeWhenEntity: "", completeWhenState: "", completeWhenFor: "", completeWhenAnyTime: false,
    quickOn: false, requiredCount: 0, allowSkip: true, requireTagScan: false, checklistCount: 0, partsCount: 0,
    responsibleUserId: null, pool: [], rotation: "", notifyEnabled: true, mirrorLists: [],
    ...over,
  };
}

const CTX = { lang: "en", entityName: (id: string) => id, userName: (id: string) => id };

describe("a one-time task with a sensor rule keeps its date in the task dialog", () => {
  it("sends the date back on a save that leaves the schedule alone", async () => {
    const { p } = await edit(RULE_TASK);
    const data = p._savePayload();
    expect(data.schedule_type).to.equal("sensor_based");
    expect(data.due_date, "null here made the task a manual one").to.equal("2027-01-05");
    expect(data.interval_days).to.equal(null);
    // Since 2026-12-07 the date is said as the nested schedule too: the
    // flat date alone holds only for a task stored as a one-time task, and
    // the editor makes such a task from any other (phase1-editor.test.ts).
    expect(data.schedule).to.deep.equal({ kind: "one_time", due_date: "2027-01-05" });
    expect(p._previewScheduleDict()).to.deep.equal({ kind: "one_time", due_date: "2027-01-05" });
  });

  it("shows the date as a field that can be changed and emptied", async () => {
    const { el, p, root } = await edit(RULE_TASK);
    await openTaskSection(el, "schedule");
    const field = root().querySelector<HTMLElement & { value: string }>(".schedule-section ms-date-field.due-date-field");
    expect(field !== null, "the date field of the schedule section").to.equal(true);
    expect(field!.value).to.equal("2027-01-05");
    field!.dispatchEvent(new CustomEvent("value-changed", { detail: { value: "2027-02-01" } }));
    await el.updateComplete;
    expect(p._savePayload().due_date).to.equal("2027-02-01");
    field!.dispatchEvent(new CustomEvent("value-changed", { detail: { value: "" } }));
    await el.updateComplete;
    expect(p._savePayload().due_date, "an emptied field takes the date away").to.equal(null);
    expect(root().querySelector(".schedule-section ms-date-field.due-date-field") !== null, "the field stays, to type a date anew").to.equal(true);
  });

  it("a safety interval takes the date's place, another type starts over", async () => {
    const { el, p, root } = await edit(RULE_TASK);
    p._intervalDays = "90";
    await el.updateComplete;
    const withInterval = p._savePayload();
    expect(withInterval.due_date).to.equal(null);
    expect(withInterval.interval_days).to.equal(90);
    await openTaskSection(el, "schedule");
    expect(root().querySelector(".rules-sidebar.open .schedule-section") !== null, "the schedule's section is open").to.equal(true);
    expect(root().querySelector(".schedule-section ms-date-field.due-date-field") === null, "no date field beside an interval").to.equal(true);

    p._intervalDays = "";
    p._setScheduleType("manual");
    p._setScheduleType("sensor_based");
    await el.updateComplete;
    expect(p._savePayload().due_date, "a type picked by hand does not bring the date back").to.equal(null);
  });

  it("is a row of its own, with a remove button that takes the date away", async () => {
    const { el, p, root } = await edit(RULE_TASK);
    const row = root().querySelector<HTMLElement>('.rule-row[data-row="schedule"]');
    expect(row !== null).to.equal(true);
    expect(row!.querySelector(".rule-text")!.textContent).to.match(/Once, on .*2027/);
    const remove = row!.querySelector<HTMLElement>(".rule-remove");
    expect(remove !== null, "the date can be removed").to.equal(true);
    remove!.click();
    await el.updateComplete;
    expect(p._savePayload().due_date).to.equal(null);
    expect(p._savePayload().schedule_type).to.equal("sensor_based");
    const after = root().querySelector<HTMLElement>('.rule-row[data-row="schedule"]')!;
    expect(after.querySelector(".rule-text")!.textContent).to.contain("Only when the sensor rule says so");
    expect(after.querySelector(".rule-remove") === null, "nothing left to remove").to.equal(true);
  });

  it("removing the sensor rule leaves a plain one-time task with its date (follow-up F1)", async () => {
    const { el, p, root } = await edit(RULE_TASK);
    const remove = root().querySelector<HTMLElement>('.rule-row[data-row="trigger"] .rule-remove');
    expect(remove !== null, "the sensor rule can be removed").to.equal(true);
    remove!.click();
    await el.updateComplete;
    const payload = p._savePayload();
    expect(payload.schedule_type, "it became a manual task").to.equal("one_time");
    expect(payload.due_date, "the date was sent as null").to.equal("2027-01-05");
    expect(payload.trigger_config).to.equal(null);
    const row = root().querySelector<HTMLElement>('.rule-row[data-row="schedule"]')!;
    expect(row.querySelector(".rule-text")!.textContent).to.match(/Once, on .*2027/);
    // The date's own row still takes the date away: a manual task then.
    row.querySelector<HTMLElement>(".rule-remove")!.click();
    await el.updateComplete;
    expect(p._savePayload().schedule_type).to.equal("manual");
    expect(p._savePayload().due_date).to.equal(null);
  });

  it("removing the sensor rule beside a safety interval or an emptied date is as before (follow-up F1)", async () => {
    const interval = await edit(RULE_TASK);
    interval.p._intervalDays = "90";
    await interval.el.updateComplete;
    interval.p._removeRule("trigger");
    expect(interval.p._savePayload().schedule_type).to.equal("time_based");
    expect(interval.p._savePayload().interval_days).to.equal(90);
    expect(interval.p._savePayload().due_date).to.equal(null);

    const emptied = await edit(RULE_TASK);
    emptied.p._dueDate = "";
    await emptied.el.updateComplete;
    emptied.p._removeRule("trigger");
    expect(emptied.p._savePayload().schedule_type, "no date left to keep").to.equal("manual");

    const plain = await edit({ ...RULE_TASK, due_date: null, schedule: { kind: "manual" } });
    plain.p._removeRule("trigger");
    expect(plain.p._savePayload().schedule_type).to.equal("manual");
  });

  it("leaves a plain sensor task and a plain one-time task as they were", async () => {
    const sensor = await edit({ ...RULE_TASK, due_date: null, schedule: { kind: "manual" } });
    expect(sensor.p._savePayload().due_date).to.equal(null);
    expect(sensor.root().querySelector('.rule-row[data-row="schedule"] .rule-remove') === null).to.equal(true);
    const once = await edit({ ...RULE_TASK, schedule_type: "one_time", trigger_config: null });
    const data = once.p._savePayload();
    expect(data.schedule_type).to.equal("one_time");
    expect(data.due_date).to.equal("2027-01-05");
    // Only a task that was loaded with a sensor rule keeps its date beside one.
    once.p._scheduleType = "sensor_based";
    expect(once.p._savePayload().due_date).to.equal(null);
  });

  it("reads as its date in the rule rows, and as the safety interval once there is one", () => {
    expect(scheduleSentence(draft({ dueDate: "2027-01-05" }), "en")).to.match(/^Once, on .*2027/);
    expect(scheduleSentence(draft(), "en")).to.equal("Only when the sensor rule says so");
    expect(scheduleSentence(draft({ dueDate: "2027-01-05", intervalDays: "90" }), "en")).to.contain("At the latest every 90 days");
    const row = (d: RuleDraft) => buildRuleRows(d, CTX).find((r) => r.id === "schedule")!;
    expect(row(draft({ dueDate: "2027-01-05" }))).to.deep.include({ removable: true, icon: "mdi:calendar-check" });
    expect(row(draft()).removable).to.equal(false);
    expect(row(draft()).icon).to.not.equal("mdi:calendar-check");
    expect(row(draft({ dueDate: "2027-01-05", intervalDays: "90" })).icon).to.not.equal("mdi:calendar-check");
  });
});

// ─── The vacation preview's two groups ─────────────────────────────────────

async function previewOf(rows: Array<Record<string, unknown>>) {
  const settingsResponse = {
    ...DEFAULT_SETTINGS_RESPONSE,
    vacation: { ...DEFAULT_SETTINGS_RESPONSE.vacation, start: "2099-06-10", end: "2099-06-20", window_end: "2099-06-20" },
  };
  const { hass } = createMockHass({
    settingsResponse,
    handlers: { "maintenance_supporter/vacation/preview": () => ({ rows, window_end: "2099-06-20" }) },
  });
  const el = await fixture<MaintenanceSettingsView>(html`
    <maintenance-settings-view .hass=${hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>
  `);
  await new Promise((r) => setTimeout(r, 50));
  await el.updateComplete;
  const section = el.shadowRoot!.querySelector<HTMLElement>(".vacation-section")!;
  section.querySelector<HTMLButtonElement>(".vac-preview-toolbar button")!.click();
  await new Promise((r) => setTimeout(r, 30));
  await el.updateComplete;
  return section;
}

const previewRow = (task_id: string, extra: Record<string, unknown> = {}) => ({
  task_id,
  entry_id: "e1",
  object_name: "Pool",
  task_name: task_id,
  kind: "time_based",
  confidence: "deterministic",
  events: [{ date: "2099-06-12", status: "due_soon" }],
  will_suppress: true,
  allow_skip: true,
  ...extra,
});

describe("vacation preview: what falls due before the departure", () => {
  it("lists it as a group of its own, before the tasks of the trip", async () => {
    const section = await previewOf([
      previewRow("Away one"),
      previewRow("Before", { before_departure: true, events: [{ date: "2099-06-04", status: "due_soon" }, { date: "2099-06-07", status: "overdue" }] }),
      previewRow("Away two", { before_departure: false }),
    ]);
    const groups = [...section.querySelectorAll<HTMLElement>(".vac-preview-group")];
    expect(groups.map((g) => g.dataset.group)).to.deep.equal(["before", "during"]);
    expect(groups.map((g) => g.textContent!.trim())).to.deep.equal(["Due before you leave", "While you are away"]);
    const lists = [...section.querySelectorAll(".vac-preview-list")];
    expect(lists.length).to.equal(2);
    const names = (list: Element) => [...list.querySelectorAll(".vac-preview-name")].map((n) => n.textContent!.replace(/\s+/g, " ").trim());
    expect(names(lists[0])).to.deep.equal(["Pool · Before"]);
    expect(names(lists[1])).to.deep.equal(["Pool · Away one", "Pool · Away two"]);
    // Written as dates are elsewhere in the panel (2026-12-14), not as ISO text.
    expect(lists[0].querySelector(".vac-preview-events")!.textContent)
      .to.contain(formatDate("2099-06-04", "en")).and.to.contain(formatDate("2099-06-07", "en"));
    // Each task once, with its buttons.
    expect(section.querySelectorAll(".vac-preview-row").length).to.equal(3);
    expect(lists[0].querySelectorAll(".vac-preview-actions button").length).to.equal(3);
    expect(section.querySelector(".vac-preview-count")!.textContent).to.contain("3");
  });

  it("names only that group when nothing else is affected", async () => {
    const section = await previewOf([previewRow("Before", { before_departure: true })]);
    expect([...section.querySelectorAll<HTMLElement>(".vac-preview-group")].map((g) => g.dataset.group)).to.deep.equal(["before"]);
    expect(section.querySelectorAll(".vac-preview-list").length).to.equal(1);
  });

  it("stays one list without a heading when no task falls due before", async () => {
    const section = await previewOf([previewRow("Away one"), previewRow("Away two", { before_departure: false })]);
    expect(section.querySelectorAll(".vac-preview-group").length).to.equal(0);
    expect(section.querySelectorAll(".vac-preview-list").length).to.equal(1);
    expect(section.querySelectorAll(".vac-preview-row").length).to.equal(2);
  });
});

// ─── The timeline's hold time at the window's left edge ────────────────────

const MIN = 60_000;
const H = 60 * MIN;
const DAY = 24 * H;
const HELD: AlertRule = { ...alertRule({ type: "state_change", trigger_from_state: "off", trigger_to_state: "on", trigger_target_changes: 1 })!, holdMs: 30 * MIN };
const st = (at: number, s: string): RecordedState => ({ s, lu: at / 1000 });

describe("state timeline: an alert that began before the window", () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const t0 = now - DAY;

  it("stays an alert when it already stood at the window's start", () => {
    // The first row is the state at the start of the window: on, for how long is not known.
    const segs = segmentsOf([st(t0, "on"), st(t0 + 5 * MIN, "off")], HELD, t0, now);
    expect(segs).to.deep.equal([
      { start: t0, end: t0 + 5 * MIN, kind: "alarm" },
      { start: t0 + 5 * MIN, end: now, kind: "ok" },
    ]);
    // The same with the row stamped before the window.
    const older = segmentsOf([st(t0 - 3 * H, "on"), st(t0 + 5 * MIN, "off")], HELD, t0, now);
    expect(older[0]).to.deep.equal({ start: t0, end: t0 + 5 * MIN, kind: "alarm" });
  });

  it("counts an alert from its real start, also when that lies before the window", () => {
    const long = segmentsOf([st(t0 - 3 * H, "off"), st(t0 - 2 * H, "on"), st(t0 + 5 * MIN, "off")], HELD, t0, now);
    expect(long[0], "two hours of alert, five minutes of them visible").to.deep.equal({ start: t0, end: t0 + 5 * MIN, kind: "alarm" });
    const blip = segmentsOf([st(t0 - 3 * H, "off"), st(t0 - 2 * MIN, "on"), st(t0 + 5 * MIN, "off")], HELD, t0, now);
    expect(blip, "seven minutes in all: never fired").to.deep.equal([{ start: t0, end: now, kind: "ok" }]);
    // Recorded twice before the window (an attribute changed): still one alert of 45 minutes.
    const twice = segmentsOf([st(t0 - 3 * H, "off"), st(t0 - 40 * MIN, "on"), st(t0 - 10 * MIN, "on"), st(t0 + 5 * MIN, "off")], HELD, t0, now);
    expect(twice[0]).to.deep.equal({ start: t0, end: t0 + 5 * MIN, kind: "alarm" });
    // The same for an alert without a known start.
    const standing = segmentsOf([st(t0 - 3 * H, "on"), st(t0 - 2 * MIN, "on"), st(t0 + 5 * MIN, "off")], HELD, t0, now);
    expect(standing[0]).to.deep.equal({ start: t0, end: t0 + 5 * MIN, kind: "alarm" });
  });

  it("judges an alert inside the window as before", () => {
    const blip = segmentsOf([st(t0, "off"), st(t0 + H, "on"), st(t0 + H + 5 * MIN, "off")], HELD, t0, now);
    expect(blip).to.deep.equal([{ start: t0, end: now, kind: "ok" }]);
    const fired = segmentsOf([st(t0, "off"), st(t0 + H, "on"), st(t0 + 2 * H, "off")], HELD, t0, now);
    expect(fired.map((s) => s.kind)).to.deep.equal(["ok", "alarm", "ok"]);
    // Recorded twice in a row (an attribute changed): one alert, judged whole.
    const twice = segmentsOf([st(t0, "off"), st(t0 + H, "on"), st(t0 + H + 20 * MIN, "on"), st(t0 + H + 40 * MIN, "off")], HELD, t0, now);
    expect(twice).to.deep.equal([
      { start: t0, end: t0 + H, kind: "ok" },
      { start: t0 + H, end: t0 + H + 40 * MIN, kind: "alarm" },
      { start: t0 + H + 40 * MIN, end: now, kind: "ok" },
    ]);
    // An alert that still lasts is an alert, however short.
    const open = segmentsOf([st(t0, "off"), st(now - 2 * MIN, "on")], HELD, t0, now);
    expect(open[open.length - 1]).to.deep.equal({ start: now - 2 * MIN, end: now, kind: "alarm" });
    // A sensor first seen inside the window: its short alert has a known start.
    const late = segmentsOf([st(t0 + H, "on"), st(t0 + H + 5 * MIN, "off")], HELD, t0, now);
    expect(late.some((s) => s.kind === "alarm")).to.equal(false);
  });
});
