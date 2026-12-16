/** Roadmap round of December 2026, behaviour in the panel: a row opens its
 *  task wherever it is clicked, a new object or task can be opened from the
 *  message about it, and the task docked beside a list closes on Escape and
 *  leaves the list alone when it is deleted.
 */

import { expect, waitUntil } from "@open-wc/testing";
import { captureToasts, DEFAULT_SETTINGS_RESPONSE } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";

type PanelPriv = HTMLElement & {
  updateComplete: Promise<unknown>;
  _view: string;
  _selectedEntryId: string | null;
  _selectedTaskId: string | null;
  _bulk: { mode: boolean; toggleMode(): void; selected: Set<string> };
  _palette: { open: boolean };
  _deleteTask(entryId: string, taskId: string): Promise<void>;
  _showObject(entryId: string): void;
};

const pause = (ms = 60) => new Promise((r) => setTimeout(r, ms));

async function mountAt(width: number, objects: unknown[] = [obj("e1", [task({ status: "overdue" }), task()])]) {
  const r = await mountPanel(objects, {
    "maintenance_supporter/settings": () => DEFAULT_SETTINGS_RESPONSE,
    "maintenance_supporter/task/delete": () => ({ success: true }),
  });
  const el = r.el as PanelPriv;
  el.style.width = `${width}px`;
  await pause(120);
  await el.updateComplete;
  return { ...r, el };
}

const row = (el: HTMLElement, n = 0) => sr(el).querySelectorAll<HTMLElement>(".task-row:not(.virt-sizer)")[n];

describe("roadmap round 2026-12-16: rows, the docked task, what was just created", () => {
  beforeEach(() => {
    resetTaskSeq();
    localStorage.clear();
    localStorage.setItem("msp-overview-tab", "dashboard");
  });

  describe("a row opens its task", () => {
    for (const cell of ["", ".cell.type", ".cell-badges", ".task-sub", ".cell.task-name", ".due-cell"]) {
      it(`on ${cell || "the space between the cells"}, with one step back`, async () => {
        const { el } = await mountAt(1000);
        const before = history.length;
        const target = cell ? row(el).querySelector<HTMLElement>(cell)! : row(el);
        target.click();
        await el.updateComplete;
        expect(el._view).to.equal("task");
        expect(el._selectedTaskId).to.equal("t1");
        expect(history.length, "one step, not two").to.equal(Math.min(before + 1, 50));
      });
    }

    it("the object's name still opens the object, and the room between the buttons nothing", async () => {
      const { el } = await mountAt(1000);
      row(el).querySelector<HTMLElement>(".row-actions")!.click();
      await el.updateComplete;
      expect(el._view).to.equal("overview");
      row(el).querySelector<HTMLElement>(".cell.object-name")!.click();
      await el.updateComplete;
      expect(el._view).to.equal("object");
      expect(el._selectedTaskId === null).to.equal(true);
    });

    it("on the object's page too", async () => {
      const { el } = await mountAt(1000);
      el._showObject("e1");
      await el.updateComplete;
      await waitUntil(() => !!sr(el).querySelector(".object-tasks .task-row"), "the object's rows");
      sr(el).querySelector<HTMLElement>(".object-tasks .task-row .cell.type")!.click();
      await el.updateComplete;
      expect(el._view).to.equal("task");
    });

    it("while selecting, a click ticks the row; its box does not tick twice", async () => {
      const { el } = await mountAt(1000);
      el._bulk.toggleMode();
      await el.updateComplete;
      row(el).querySelector<HTMLElement>(".cell.task-name")!.click();
      await el.updateComplete;
      expect([el._view, el._bulk.selected.size]).to.deep.equal(["overview", 1]);
      row(el, 1).querySelector<HTMLInputElement>(".bulk-check input")!.click();
      await el.updateComplete;
      expect(el._bulk.selected.size).to.equal(2);
      row(el, 1).querySelector<HTMLElement>(".cell.type")!.click();
      await el.updateComplete;
      expect(el._bulk.selected.size).to.equal(1);
    });
  });

  describe("the docked task", () => {
    const dock = async () => {
      const r = await mountAt(1700);
      row(r.el).click();
      await r.el.updateComplete;
      await waitUntil(() => !!sr(r.el).querySelector(".split-pane maintenance-task-detail-view"), "docked");
      return r;
    };
    const escape = (from: EventTarget = window) => {
      const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true, cancelable: true });
      from.dispatchEvent(e);
      return e;
    };
    const docked = (el: PanelPriv) => !!sr(el).querySelector(".split-pane maintenance-task-detail-view");

    it("closes on Escape, the list stays", async () => {
      const { el } = await dock();
      const e = escape();
      await el.updateComplete;
      expect([docked(el), el._view, e.defaultPrevented]).to.deep.equal([false, "overview", true]);
      expect(escape().defaultPrevented, "nothing docked, nothing taken").to.equal(false);
    });

    it("not while one types, while a dialog is open, or when something in front took the key", async () => {
      const { el } = await dock();
      const search = sr(el).querySelector<HTMLInputElement>("input")!;
      escape(search);
      expect(docked(el), "typed in a field").to.equal(true);

      const taken = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      taken.preventDefault();
      window.dispatchEvent(taken);
      await el.updateComplete;
      expect(docked(el), "already used").to.equal(true);

      const host = document.createElement("div");
      host.attachShadow({ mode: "open" }).innerHTML = "<dialog>more info</dialog>";
      document.body.append(host);
      try {
        host.shadowRoot!.querySelector("dialog")!.show();
        escape();
        await el.updateComplete;
        expect(docked(el), "behind a dialog").to.equal(true);
        host.shadowRoot!.querySelector("dialog")!.close();
        escape();
        await el.updateComplete;
        expect(docked(el), "the dialog is closed, still in the page").to.equal(false);
      } finally {
        host.remove();
      }
    });

    it("deleted, it leaves the list where it was", async () => {
      const { el } = await dock();
      const dlg = sr(el).querySelector("maintenance-confirm-dialog") as unknown as { confirm: () => Promise<boolean> };
      dlg.confirm = async () => true;
      await el._deleteTask("e1", "t1");
      await el.updateComplete;
      expect([el._view, docked(el)]).to.deep.equal(["overview", false]);
    });

    it("on its own page, deleting it still goes to the object", async () => {
      const { el } = await mountAt(1000);
      row(el).click();
      await el.updateComplete;
      const dlg = sr(el).querySelector("maintenance-confirm-dialog") as unknown as { confirm: () => Promise<boolean> };
      dlg.confirm = async () => true;
      await el._deleteTask("e1", "t1");
      await el.updateComplete;
      expect(el._view).to.equal("object");
    });

    it("stays beside the page's last block; the create button floats over the list", async () => {
      const { el } = await dock();
      const list = sr(el).querySelector<HTMLElement>(".split-list")!;
      for (const block of [".ms-fab-wrapper", "maintenance-storage-section-card", ".ms-fab-space"]) {
        expect(!!list.querySelector(block), `${block} in the list's column`).to.equal(true);
        expect(sr(el).querySelectorAll(block).length, block).to.equal(1);
      }
      // The test window is narrower than the panel in it, so the distance
      // itself is nothing here: that it is measured, and that the button
      // keeps it, is what can be checked.
      const beside = Math.max(0, Math.round(document.documentElement.clientWidth - list.getBoundingClientRect().right));
      expect(list.style.getPropertyValue("--ms-fab-right")).to.equal(`${beside}px`);
      list.style.setProperty("--ms-fab-right", "300px");
      const fab = getComputedStyle(list.querySelector<HTMLElement>(".ms-fab-wrapper")!);
      expect([fab.position, fab.right], "at the list's right edge").to.deep.equal(["fixed", "316px"]);
    });
  });

  describe("what was just created", () => {
    it("is named, with a button that opens it", async () => {
      const { el } = await mountAt(1000);
      const toasts = captureToasts(el);
      const taskDialog = sr(el).querySelector("maintenance-task-dialog")!;
      taskDialog.dispatchEvent(new CustomEvent("task-saved", { detail: { created: { entryId: "e1", taskId: "t2", name: "Clean {name} $& filter" } } }));
      await waitUntil(() => toasts.length > 0, "a message");
      expect(toasts[0].message).to.equal("Created: Clean {name} $& filter");
      expect(toasts[0].action?.text).to.equal("Open");
      toasts[0].action!.action();
      await el.updateComplete;
      expect([el._view, el._selectedTaskId]).to.deep.equal(["task", "t2"]);

      const objectDialog = sr(el).querySelector("maintenance-object-dialog")!;
      objectDialog.dispatchEvent(new CustomEvent("object-saved", { detail: { created: { entryId: "e1", name: "Pool Pump" } } }));
      await waitUntil(() => toasts.length > 1, "a second message");
      toasts[1].action!.action();
      await el.updateComplete;
      expect([el._view, el._selectedEntryId]).to.deep.equal(["object", "e1"]);
    });

    it("an edit says nothing of the kind", async () => {
      const { el } = await mountAt(1000);
      const toasts = captureToasts(el);
      sr(el).querySelector("maintenance-task-dialog")!.dispatchEvent(new CustomEvent("task-saved", { detail: {} }));
      sr(el).querySelector("maintenance-task-dialog")!.dispatchEvent(new CustomEvent("task-saved"));
      sr(el).querySelector("maintenance-object-dialog")!.dispatchEvent(new CustomEvent("object-saved", { detail: {} }));
      await pause();
      expect(toasts.length).to.equal(0);
    });
  });
});
