/**
 * D#313: a value on completion for every kind of task.
 *
 * The odometer at a service, the hour meter at an oil change: the backend,
 * the options dialog and voice took a unit or named readings on any task;
 * the task editor offered them on the *reading* kind only, so a service
 * task's value had no unit in the history. Pins:
 *   - the task editor shows the unit and the named readings on every kind,
 *     folded away on the others until the task has one
 *   - the completion dialog asks for the single value when the task has a
 *     unit, whatever its kind
 *   - the history editor offers the value on such a task's entry that
 *     recorded none
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/task-dialog.js";
import "../components/complete-dialog.js";
import "../components/history-edit-dialog.js";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import type { HistoryEntryDraft, MaintenanceHistoryEditDialog } from "../components/history-edit-dialog";
import { createMockHass, openTaskSection } from "./_test-utils.js";

const SLOTS = [
  { id: "odo", name: "Odometer", unit: "km" },
  { id: "hours", name: "Hour meter", unit: "h" },
];

describe("task dialog: a value on completion for every kind (D#313)", () => {
  async function open(taskOver: Record<string, unknown>) {
    const { hass, sent } = createMockHass({ handlers: { "maintenance_supporter/task/update": () => ({ success: true }) } });
    const el = await fixture<MaintenanceTaskDialog>(html`<maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>`);
    await el.updateComplete;
    await el.openEdit("entry_x", {
      id: "t1", name: "Oil change", type: "service", schedule_type: "time_based",
      interval_days: 365, warning_days: 14, enabled: true, ...taskOver,
    } as never);
    await el.updateComplete;
    await openTaskSection(el, "completion");
    const root = el.shadowRoot!;
    const fold = root.querySelector<HTMLDetailsElement>(".readings-any-type");
    const save = async () => {
      await (el as unknown as { _save: () => Promise<void> })._save();
      return sent.find((m) => m.type === "maintenance_supporter/task/update") as Record<string, unknown>;
    };
    return { el, root, fold, save };
  }
  const unitField = (root: ShadowRoot) => root.querySelector<HTMLElement & { value: string }>(".reading-unit-field");
  const isOpen = (fold: HTMLDetailsElement | null) => !!fold && (fold.open || (fold as unknown as { expanded?: boolean }).expanded === true);

  it("a service task has the fields in a fold-out that starts closed", async () => {
    const { root, fold } = await open({});
    expect(!!fold, "the fold-out is there").to.equal(true);
    expect(isOpen(fold)).to.equal(false);
    expect(fold!.textContent).to.contain("Record a value on completion");
    expect(fold!.textContent).to.contain("odometer");
    expect(!!fold!.querySelector(".reading-unit-field"), "the unit sits inside").to.equal(true);
    expect(!!fold!.querySelector(".readings-editor"), "the named readings sit inside").to.equal(true);
    expect(root.querySelectorAll(".reading-unit-field").length, "once").to.equal(1);
  });

  for (const type of ["cleaning", "inspection", "replacement", "calibration", "custom"]) {
    it(`a ${type} task has them too`, async () => {
      const { fold } = await open({ type });
      expect(!!fold && !!fold.querySelector(".reading-unit-field")).to.equal(true);
    });
  }

  it("a reading task keeps them in the open, without the fold-out", async () => {
    const { root, fold } = await open({ type: "reading" });
    expect(!!fold).to.equal(false);
    expect(!!unitField(root)).to.equal(true);
    expect(!!root.querySelector(".readings-editor")).to.equal(true);
  });

  it("the fold-out is open on a task that has a unit, and shows it", async () => {
    const { root, fold } = await open({ reading_unit: "km" });
    expect(isOpen(fold)).to.equal(true);
    expect(unitField(root)!.value).to.equal("km");
  });

  it("the fold-out is open on a task that has named readings, one row each", async () => {
    const { root, fold, save } = await open({ readings: SLOTS });
    expect(isOpen(fold)).to.equal(true);
    expect(root.querySelectorAll(".readings-any-type .reading-row").length).to.equal(2);
    expect((await save()).readings).to.deep.equal(SLOTS);
  });

  it("a unit typed on a service task is saved", async () => {
    const { el, root, save } = await open({});
    const field = unitField(root)!;
    field.value = " km ";
    field.dispatchEvent(new Event("input"));
    await el.updateComplete;
    const update = await save();
    expect(update.reading_unit).to.equal("km");
    expect(update.readings).to.deep.equal([]);
  });

  it("a reading added on a service task is saved with its unit", async () => {
    const { el, root, save } = await open({});
    root.querySelector<HTMLElement>(".readings-any-type .reading-add")!.click();
    await el.updateComplete;
    const row = root.querySelector(".readings-any-type .reading-row")!;
    const [name, unit] = [row.querySelector<HTMLElement & { value: string }>(".reading-name")!, row.querySelector<HTMLElement & { value: string }>(".reading-unit")!];
    name.value = "Odometer";
    name.dispatchEvent(new Event("input"));
    unit.value = "km";
    unit.dispatchEvent(new Event("input"));
    await el.updateComplete;
    const readings = (await save()).readings as Array<{ name: string; unit: string }>;
    expect(readings.map((r) => [r.name, r.unit])).to.deep.equal([["Odometer", "km"]]);
  });

  it("a task without either sends none, as before", async () => {
    const { save } = await open({});
    const update = await save();
    expect(update.reading_unit).to.equal(null);
    expect(update.readings).to.deep.equal([]);
  });

  it("the quick-complete hint says a single value is not asked for either", async () => {
    const asked = await open({ quick_complete_defaults: {} });
    expect(asked.root.querySelector(".completion-section")!.textContent).to.not.contain("does not ask for the checklist or the readings");
    const unit = await open({ quick_complete_defaults: {}, reading_unit: "km" });
    expect(unit.root.querySelector(".completion-section")!.textContent).to.contain("does not ask for the checklist or the readings");
  });
});

describe("completion dialog: the single value follows the unit (D#313)", () => {
  async function mount(taskType: string, readingUnit: string, readings: typeof SLOTS = []) {
    const { hass, sent } = createMockHass({ handlers: { "maintenance_supporter/task/complete": () => ({ success: true }) } });
    const el = await fixture<MaintenanceCompleteDialog>(html`
      <maintenance-complete-dialog
        .hass=${hass} .entryId=${"entry1"} .taskId=${"task1"} .taskName=${"Oil change"} .lang=${"en"}
        .taskType=${taskType} .readingUnit=${readingUnit} .readings=${readings} .readingHistory=${[]}
      ></maintenance-complete-dialog>`);
    el.open();
    await el.updateComplete;
    const labels = [...el.shadowRoot!.querySelectorAll<HTMLElement>("label.field")].filter((l) => (l.textContent || "").includes("Reading value"));
    return { el, sent, labels };
  }
  const complete = async (el: MaintenanceCompleteDialog) => {
    const buttons = [...el.shadowRoot!.querySelectorAll(".dialog-actions ha-button")];
    (buttons[buttons.length - 1] as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 10));
  };

  it("a service task with a unit is asked for the value, named with the unit", async () => {
    const { el, sent, labels } = await mount("service", "km");
    expect(labels.length).to.equal(1);
    expect(labels[0].textContent).to.contain("Reading value (km)");
    const input = labels[0].querySelector<HTMLInputElement>("input")!;
    input.value = "48210.5";
    input.dispatchEvent(new Event("input"));
    await el.updateComplete;
    await complete(el);
    const msg = sent.find((m) => m.type === "maintenance_supporter/task/complete") as Record<string, unknown>;
    expect(msg.reading_value).to.equal(48210.5);
    expect("reading_values" in msg).to.equal(false);
  });

  it("the value stays optional: nothing typed sends none", async () => {
    const { el, sent } = await mount("service", "km");
    await complete(el);
    const msg = sent.find((m) => m.type === "maintenance_supporter/task/complete") as Record<string, unknown>;
    expect(!!msg, "the completion went out").to.equal(true);
    expect("reading_value" in msg).to.equal(false);
  });

  it("a service task without a unit is asked for nothing", async () => {
    expect((await mount("service", "")).labels.length).to.equal(0);
  });

  it("a reading task is asked as before, with and without a unit", async () => {
    expect((await mount("reading", "")).labels.length).to.equal(1);
    expect((await mount("reading", "kWh")).labels[0].textContent).to.contain("Reading value (kWh)");
  });

  it("named readings come before the single value on any kind", async () => {
    const { el, labels } = await mount("service", "km", SLOTS);
    expect(labels.length).to.equal(0);
    expect(el.shadowRoot!.querySelectorAll(".readings-block .reading-field").length).to.equal(2);
  });
});

describe("history editor: the value on an entry that recorded none (D#313)", () => {
  function draft(partial: Partial<HistoryEntryDraft> = {}): HistoryEntryDraft {
    return {
      entry_id: "e1", task_id: "t1", original_timestamp: "2026-02-01T10:00:00",
      type: "completed", timestamp: "2026-02-01T10:00:00",
      notes: null, cost: null, duration: null, completed_by: null, ...partial,
    };
  }
  async function shown(partial: Partial<HistoryEntryDraft>) {
    const { hass } = createMockHass({ handlers: { "maintenance_supporter/parts/overview": () => ({ parts: [] }) } });
    const el = await fixture<MaintenanceHistoryEditDialog>(html`<maintenance-history-edit-dialog .hass=${hass}></maintenance-history-edit-dialog>`);
    el.openEdit(draft(partial));
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 20));
    await el.updateComplete;
    return el.shadowRoot!.textContent || "";
  }

  it("a service task with a unit: the field is offered, named with the unit", async () => {
    expect(await shown({ task_type: "service", reading_unit: "km" })).to.contain("Reading value (km)");
  });

  it("a service task without a unit and without a value: no field", async () => {
    expect(await shown({ task_type: "service", reading_unit: null })).to.not.contain("Reading value");
  });

  it("a recorded value is always shown, a reading task always asked", async () => {
    expect(await shown({ task_type: "service", reading_value: 7 })).to.contain("Reading value");
    expect(await shown({ task_type: "reading" })).to.contain("Reading value");
  });
});
