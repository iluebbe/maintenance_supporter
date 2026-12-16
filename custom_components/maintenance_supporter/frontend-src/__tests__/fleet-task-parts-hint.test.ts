/**
 * #181: the battery fleet task has nothing to link — its quantities come from
 * Battery Notes per device. Editing it hides the parts picker and shows the
 * hint instead; an ordinary task keeps the picker. Both sit in the dialog's
 * "Completing it" section, which the tests open.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/task-dialog.js";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import { createMockHass, openTaskSection } from "./_test-utils.js";

const VACUUM = "entry_vacuum";
const BRUSH = { id: "part_brush", name: "Side brush", unit: "pcs", stock: 2 };
const BASE_TASK = {
  id: "t1",
  name: "Service",
  type: "custom",
  schedule_type: "time_based",
  interval_days: 30,
  warning_days: 7,
  enabled: true,
};

async function mountTaskDialog() {
  const { hass } = createMockHass({
    handlers: {
      "maintenance_supporter/object": () => ({ parts: [BRUSH] }),
      "maintenance_supporter/objects": () => ({ objects: [{ entry_id: VACUUM, object: { name: "Vacuum" }, parts: [BRUSH] }] }),
    },
  });
  const el = await fixture<MaintenanceTaskDialog>(html`
    <maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>
  `);
  await el.updateComplete;
  return el;
}

const settle = async (el: MaintenanceTaskDialog) => {
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 20));
  await el.updateComplete;
};

describe("task-dialog: battery fleet task parts (#181)", () => {
  it("hides the picker and shows the hint for the fleet task", async () => {
    const el = await mountTaskDialog();
    await el.openEdit(VACUUM, { ...BASE_TASK, battery_fleet_task: true } as any);
    await settle(el);
    await openTaskSection(el, "completion");
    expect(!!el.shadowRoot!.querySelector(".completion-section .parts-fleet-hint"), "hint rendered").to.equal(true);
    expect(!!el.shadowRoot!.querySelector(".consumes-row"), "no picker rows").to.equal(false);
  });

  it("keeps the picker for an ordinary task, also after a fleet task was edited", async () => {
    const el = await mountTaskDialog();
    await el.openEdit(VACUUM, { ...BASE_TASK, battery_fleet_task: true } as any);
    await settle(el);
    await el.openEdit(VACUUM, { ...BASE_TASK } as any);
    await settle(el);
    await openTaskSection(el, "completion");
    expect(!!el.shadowRoot!.querySelector(".parts-fleet-hint")).to.equal(false);
    expect(!!el.shadowRoot!.querySelector(".completion-section .consumes-row"), "picker back").to.equal(true);
    await el.openCreate(VACUUM);
    await settle(el);
    await openTaskSection(el, "completion");
    expect(!!el.shadowRoot!.querySelector(".completion-section .consumes-row"), "create shows the picker").to.equal(true);
    expect(!!el.shadowRoot!.querySelector(".parts-fleet-hint"), "create never shows the hint").to.equal(false);
  });
});
