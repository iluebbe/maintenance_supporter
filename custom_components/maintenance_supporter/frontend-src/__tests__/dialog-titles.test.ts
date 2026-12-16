/** Dialog titles (2026-10-03).
 *
 * Home Assistant's <ha-dialog> draws nothing for a `heading` attribute: the
 * group dialog, the seasonal factors and the new bulk edit opened without a
 * title in a real instance (the docs picture of the bulk edit came out with
 * none). Every dialog then drew its title as an element of its own
 * (.dialog-title); since 2.127.0 every dialog hands it to the dialog's header
 * instead, as the `headerTitle` property Home Assistant's dialog draws.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/group-dialog.js";
import "../components/seasonal-overrides-dialog.js";
import "../components/bulk-edit-dialog.js";
import "../components/confirm-dialog.js";
import "../components/object-dialog.js";
import "../components/qr-dialog.js";
import "../components/complete-dialog.js";
import "../components/task-dialog.js";
import type { MaintenanceGroupDialog } from "../components/group-dialog";
import type { SeasonalOverridesDialog } from "../components/seasonal-overrides-dialog";
import type { MaintenanceBulkEditDialog } from "../components/bulk-edit-dialog";
import { createMockHass, dialogTitle } from "./_test-utils.js";

async function sources(): Promise<Record<string, string>> {
  return (await (await fetch("/__source-manifest")).json()) as Record<string, string>;
}

const titleOf = (el: Element) => dialogTitle(el.shadowRoot);

describe("dialog titles", () => {
  it("no component hands its title to ha-dialog's heading", async () => {
    const offenders: string[] = [];
    for (const [path, text] of Object.entries(await sources())) {
      for (let at = text.indexOf("heading="); at !== -1; at = text.indexOf("heading=", at + 1)) {
        // The attribute belongs to the tag opened last before it.
        if (text.startsWith("<ha-dialog", text.lastIndexOf("<", at))) offenders.push(path);
      }
    }
    expect(offenders).to.deep.equal([]);
  });

  it("the group, seasonal and bulk dialogs give their title to the dialog's header", async () => {
    const { hass } = createMockHass();
    const group = await fixture<MaintenanceGroupDialog>(html`<maintenance-group-dialog .hass=${hass} .objects=${[]}></maintenance-group-dialog>`);
    group.openCreate();
    await group.updateComplete;
    expect(titleOf(group)).to.equal("New group");

    const seasonal = await fixture<SeasonalOverridesDialog>(html`<maintenance-seasonal-overrides-dialog .hass=${hass}></maintenance-seasonal-overrides-dialog>`);
    seasonal.open("e1", "t1", null);
    await seasonal.updateComplete;
    expect(titleOf(seasonal)).to.equal("Seasonal factors (override)");

    const bulk = await fixture<MaintenanceBulkEditDialog>(html`<maintenance-bulk-edit-dialog .hass=${hass}></maintenance-bulk-edit-dialog>`);
    void bulk.open("labels", [{ entry_id: "e1", task_id: "t1", labels: [] }] as never[], []);
    await bulk.updateComplete;
    expect(titleOf(bulk)).to.equal("Labels");
  });

  it("the confirm, object, QR, complete and task dialogs do too, and none draws a title line of its own", async () => {
    const { hass } = createMockHass();
    type Any = HTMLElement & { updateComplete: Promise<unknown>; [k: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
    const mount = async (tag: string): Promise<Any> => {
      const el = document.createElement(tag) as Any;
      el.hass = hass;
      (await fixture<HTMLElement>(html`<div></div>`)).appendChild(el);
      await el.updateComplete;
      return el;
    };
    const opened: Any[] = [];

    const confirm = await mount("maintenance-confirm-dialog");
    void confirm.confirm({ title: "Delete the boiler?", message: "Really?", confirmText: "Delete" });
    await confirm.updateComplete;
    expect(titleOf(confirm)).to.equal("Delete the boiler?");
    opened.push(confirm);

    const object = await mount("maintenance-object-dialog");
    object.openCreate();
    await object.updateComplete;
    expect(titleOf(object)).to.equal("+ New Object");
    object.openEdit("e1", { name: "Boiler" });
    await object.updateComplete;
    expect(titleOf(object)).to.equal("Edit Object");
    opened.push(object);

    const qr = await mount("maintenance-qr-dialog");
    qr.openForObject("e1", "Boiler");
    await qr.updateComplete;
    expect(titleOf(qr)).to.equal("QR Code: Boiler");
    opened.push(qr);

    const complete = await mount("maintenance-complete-dialog");
    complete.entryId = "e1";
    complete.taskId = "t1";
    complete.taskName = "Descale";
    complete.open();
    await complete.updateComplete;
    expect(titleOf(complete)).to.match(/Descale$/);
    opened.push(complete);

    const task = await mount("maintenance-task-dialog");
    await task.openEdit("e1", { id: "t1", name: "Descale", type: "cleaning", schedule_type: "time_based", interval_days: 30, warning_days: 7, enabled: true });
    await task.updateComplete;
    expect(titleOf(task)).to.equal("Edit Task");
    opened.push(task);

    for (const el of opened) {
      expect(!!el.shadowRoot!.querySelector(".dialog-title"), `${el.localName}: no title line of its own`).to.equal(false);
    }
  });
});
