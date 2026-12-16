/** A long dialog title ends in an ellipsis (2026-12-12).
 *
 * Home Assistant's dialog header cuts a long `headerTitle` at the edge with
 * nothing to show for it ("Complete: " + a long task name on every phone).
 * Where Home Assistant's ha-dialog can be named apart from its title
 * (`accessibleLabel`), the title is an element of our own in the
 * `headerTitle` slot, styled to end in an ellipsis, and the name a screen
 * reader hears goes in through `accessibleLabel`. Where it cannot (an older
 * core, or no ha-dialog at all), `headerTitle` stays as it was.
 *
 * This file runs in its own page: the stand-in for ha-dialog is registered
 * half way down, and everything after it sees it.
 */

import { expect, fixture, html } from "@open-wc/testing";
import { nothing } from "lit";
import "../components/complete-dialog.js";
import "../components/confirm-dialog.js";
import "../components/task-dialog.js";
import { accessibleLabelProp, dialogTitleSlot, headerTitleProp, ownsDialogTitle } from "../helpers/dialog-title";
import { createMockHass, dialogTitle } from "./_test-utils.js";

type Any = HTMLElement & { updateComplete: Promise<unknown>; [k: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

const LONG = "Clean the evaporator fins and flush the condensate drain before the heating season";

async function mount(tag: string): Promise<Any> {
  const { hass } = createMockHass();
  const el = document.createElement(tag) as Any;
  el.hass = hass;
  (await fixture<HTMLElement>(html`<div></div>`)).appendChild(el);
  await el.updateComplete;
  return el;
}

async function openComplete(): Promise<Any> {
  const el = await mount("maintenance-complete-dialog");
  el.entryId = "e1";
  el.taskId = "t1";
  el.taskName = LONG;
  el.open();
  await el.updateComplete;
  return el;
}

const haDialog = (el: Any) => el.shadowRoot!.querySelector("ha-dialog") as Any;
const ownTitle = (el: Any) => haDialog(el).querySelector<HTMLElement>(':scope > [slot="headerTitle"]');

async function sources(): Promise<Record<string, string>> {
  return (await (await fetch("/__source-manifest")).json()) as Record<string, string>;
}

describe("dialog title: where ha-dialog cannot be named apart from its title", () => {
  it("the helpers hand the title to headerTitle and draw nothing of their own", () => {
    expect(ownsDialogTitle()).to.equal(false);
    expect(headerTitleProp("A title")).to.equal("A title");
    expect(accessibleLabelProp("A title")).to.equal(undefined);
    expect(dialogTitleSlot("A title") === nothing).to.equal(true);
  });

  it("the complete dialog keeps Home Assistant's own title", async () => {
    const el = await openComplete();
    expect(haDialog(el).headerTitle).to.equal(`Complete: ${LONG}`);
    expect(haDialog(el).accessibleLabel).to.equal(undefined);
    expect(ownTitle(el) === null).to.equal(true);
  });
});

describe("dialog title: where ha-dialog takes a name of its own", () => {
  before(() => {
    // Home Assistant's ha-dialog declares `accessibleLabel` as a property on
    // its class; that is what the helper asks for.
    class HaDialogStandIn extends HTMLElement {}
    Object.defineProperty(HaDialogStandIn.prototype, "accessibleLabel", { value: undefined, writable: true, configurable: true });
    if (!customElements.get("ha-dialog")) customElements.define("ha-dialog", HaDialogStandIn);
  });

  it("the helpers hand the title to accessibleLabel and to an element in the headerTitle slot", () => {
    expect(ownsDialogTitle()).to.equal(true);
    expect(headerTitleProp("A title")).to.equal(undefined);
    expect(accessibleLabelProp("A title")).to.equal("A title");
    expect(dialogTitleSlot("A title") === nothing).to.equal(false);
    // No title, no empty element in the header.
    expect(dialogTitleSlot(undefined) === nothing).to.equal(true);
  });

  it("the complete dialog's long title is one line that ends in an ellipsis, with the whole text on hover", async () => {
    const el = await openComplete();
    const dlg = haDialog(el);
    const full = `Complete: ${LONG}`;
    expect(dlg.headerTitle).to.equal(undefined);
    expect(dlg.accessibleLabel).to.equal(full);
    const title = ownTitle(el)!;
    expect(title === null).to.equal(false);
    expect(title.textContent).to.equal(full);
    expect(title.getAttribute("title")).to.equal(full);
    const cs = getComputedStyle(title);
    expect([cs.display, cs.overflowX, cs.textOverflow, cs.whiteSpace]).to.deep.equal(["block", "hidden", "ellipsis", "nowrap"]);
    // In a 200 px header it is cut, not wider than the header.
    dlg.style.cssText = "display:block;width:200px";
    expect(title.clientWidth).to.be.at.most(200);
    expect(title.scrollWidth).to.be.greaterThan(title.clientWidth);
    // The test helper every other title test reads through sees it too.
    expect(dialogTitle(el.shadowRoot)).to.equal(full);
  });

  it("the confirm and the task dialog name themselves the same way", async () => {
    const confirm = await mount("maintenance-confirm-dialog");
    void confirm.confirm({ title: "Delete the boiler?", message: "Really?", confirmText: "Delete" });
    await confirm.updateComplete;
    expect(haDialog(confirm).accessibleLabel).to.equal("Delete the boiler?");
    expect(ownTitle(confirm)!.textContent).to.equal("Delete the boiler?");

    const task = await mount("maintenance-task-dialog");
    await task.openEdit("e1", { id: "t1", name: "Descale", type: "cleaning", schedule_type: "time_based", interval_days: 30, warning_days: 7, enabled: true });
    await task.updateComplete;
    expect(haDialog(task).headerTitle).to.equal(undefined);
    expect(haDialog(task).accessibleLabel).to.equal("Edit Task");
    expect(ownTitle(task)!.textContent).to.equal("Edit Task");
  });

  it("every ha-dialog in the sources takes its title through the helper", async () => {
    const offenders: string[] = [];
    let dialogs = 0;
    for (const [path, text] of Object.entries(await sources())) {
      if (path.includes("__tests__")) continue;
      for (let at = text.indexOf("<ha-dialog "); at !== -1; at = text.indexOf("<ha-dialog ", at + 1)) {
        const tag = text.slice(at, at + 400);
        // A mention in a comment has no property bindings.
        if (!tag.includes(".headerTitle=")) continue;
        dialogs += 1;
        const rest = text.slice(at, at + 1200);
        if (!tag.includes(".headerTitle=${headerTitleProp(") || !tag.includes(".accessibleLabel=${accessibleLabelProp(") || !rest.includes("${dialogTitleSlot(")) {
          offenders.push(path);
        }
      }
    }
    expect(offenders).to.deep.equal([]);
    expect(dialogs).to.be.at.least(10);
  });
});
