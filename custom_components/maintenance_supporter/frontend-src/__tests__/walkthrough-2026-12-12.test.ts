/**
 * Found by playing the panel through in a browser on a freshly built
 * instance (2026-12-12):
 *
 *  - Picking a date in the complete dialog closed the task docked beside the
 *    dashboard list. Home Assistant's date picker puts an entry on the
 *    history and steps back off it when it closes; the entry it lands on is
 *    the overview's own, which does not record the docked task, and applying
 *    it cleared the selection.
 *  - An object whose tasks had only fired their sensor rule drew the arrow of
 *    its history section with nothing under it.
 *  - A search without a hit said there were no maintenance tasks yet and
 *    asked for an object to be created, above 150 tasks.
 */

import { expect, waitUntil } from "@open-wc/testing";
import { DEFAULT_SETTINGS_RESPONSE } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, task } from "./_panel-utils.js";

const PAGE_PATH = window.location.pathname;

type PanelPriv = HTMLElement & {
  updateComplete: Promise<unknown>;
  _view: string;
  _selectedEntryId: string | null;
  _selectedTaskId: string | null;
  _objectSectionOverride: string | null;
  _listSearch: string;
  _filterStatus: string;
  _showObject(entryId: string, section?: string | null): void;
  _showTask(entryId: string, taskId: string): void;
};

/** What a dialog of Home Assistant's own does around its life: an entry of
 *  its own on the history, and a step back off it when it closes. */
function haDialogOpensAndCloses(): Promise<void> {
  history.replaceState({ ...(history.state as Record<string, unknown> | null), opensDialog: true }, "");
  history.pushState({ dialog: "ha-dialog-date-picker", open: true }, "");
  return new Promise((resolve) => {
    window.addEventListener("popstate", () => resolve(), { once: true });
    history.back();
  });
}

async function settle(el: PanelPriv) {
  await new Promise((r) => setTimeout(r, 30));
  await el.updateComplete;
}

async function mountWide(objects: unknown[]) {
  const r = await mountPanel(objects, { "maintenance_supporter/settings": () => DEFAULT_SETTINGS_RESPONSE });
  const el = r.el as PanelPriv;
  el.style.width = "1700px";
  await new Promise((res) => setTimeout(res, 120));
  await el.updateComplete;
  return el;
}

describe("browser walkthrough 2026-12-12", () => {
  beforeEach(() => {
    resetTaskSeq();
    localStorage.clear();
    localStorage.setItem("msp-overview-tab", "dashboard");
  });
  afterEach(() => {
    localStorage.clear();
    history.replaceState(null, "", PAGE_PATH);
  });

  describe("a Home Assistant dialog closing over the panel", () => {
    it("leaves the task docked beside the dashboard list", async () => {
      const el = await mountWide([obj("e1", [task({ status: "overdue" }), task()])]);
      const root = el.shadowRoot!;
      await waitUntil(() => !!root.querySelector(".split-pane"), "split pane rendered");
      (root.querySelector(".task-row .cell.task-name") as HTMLElement).click();
      await el.updateComplete;
      await waitUntil(() => !!root.querySelector(".split-pane maintenance-task-detail-view"), "detail docked");
      const docked = el._selectedTaskId;
      expect(docked, "a task is docked").to.be.a("string");

      await haDialogOpensAndCloses();
      await settle(el);

      expect(el._view).to.equal("overview");
      expect(el._selectedTaskId, "still the docked task").to.equal(docked);
      expect(el._selectedEntryId).to.equal("e1");
      expect(!!root.querySelector(".split-pane maintenance-task-detail-view"), "detail still docked").to.equal(true);
      expect(!!root.querySelector(".task-row.selected"), "row still marked").to.equal(true);
    });

    it("leaves an object page's opened section open", async () => {
      const el = await mountWide([obj("e1", [task({ times_performed: 2 })])]);
      el._showObject("e1", "history");
      await settle(el);
      expect(el._view).to.equal("object");
      expect(el._objectSectionOverride).to.equal("history");

      await haDialogOpensAndCloses();
      await settle(el);

      expect(el._view).to.equal("object");
      expect(el._selectedEntryId).to.equal("e1");
      expect(el._objectSectionOverride, "section still opened").to.equal("history");
    });

    it("Back from an object page still returns to the list and drops the selection", async () => {
      const el = await mountWide([obj("e1", [task()])]);
      el._showObject("e1");
      await settle(el);
      expect(el._view).to.equal("object");

      await new Promise<void>((resolve) => {
        window.addEventListener("popstate", () => resolve(), { once: true });
        history.back();
      });
      await settle(el);

      expect(el._view).to.equal("overview");
      expect(el._selectedEntryId).to.equal(null);
    });

    it("Back from one object page to another shows the other object", async () => {
      const el = await mountWide([obj("e1", [task()]), obj("e2", [task()], "Boiler")]);
      el._showObject("e1");
      await settle(el);
      el._showObject("e2");
      await settle(el);
      expect(el._selectedEntryId).to.equal("e2");

      await new Promise<void>((resolve) => {
        window.addEventListener("popstate", () => resolve(), { once: true });
        history.back();
      });
      await settle(el);

      expect(el._view).to.equal("object");
      expect(el._selectedEntryId, "the entry's own object").to.equal("e1");
    });
  });

  describe("an object's history section", () => {
    const fired = { timestamp: "2026-12-01T10:00:00+00:00", type: "triggered" };
    const skipped = { timestamp: "2026-12-02T10:00:00+00:00", type: "skipped" };

    async function historySectionFor(taskOver: Record<string, unknown>): Promise<boolean> {
      const el = await mountWide([obj("e1", [task(taskOver)])]);
      el._showObject("e1");
      await settle(el);
      expect(!!el.shadowRoot!.querySelector(".obj-section.tasks, .obj-section"), "object page rendered").to.equal(true);
      return !!el.shadowRoot!.querySelector('.obj-section[data-section="history"]');
    }

    it("is left out when the tasks have only fired their rule", async () => {
      expect(await historySectionFor({ history: [fired, fired], history_count: 2 })).to.equal(false);
    });

    it("is shown for a skip", async () => {
      expect(await historySectionFor({ history: [fired, skipped], history_count: 2 })).to.equal(true);
    });

    it("is shown for a completed task", async () => {
      expect(await historySectionFor({ times_performed: 1, history: [], history_count: 0 })).to.equal(true);
    });

    it("is shown when more history exists than the list carries", async () => {
      expect(await historySectionFor({ history: [fired], history_count: 40 })).to.equal(true);
    });
  });

  describe("a task's key figures", () => {
    it("give each tile the room of a one-word value", async () => {
      // "Sensorbasiert" is 100 px of text at the value's size; at the bar
      // width of the walkthrough (794 px) six tiles of 122 px left it 96.
      const el = await mountWide([obj("e1", [task({ times_performed: 1 })])]);
      el._showTask("e1", "t1");
      await settle(el);
      const root = el.shadowRoot!;
      await waitUntil(() => !!root.querySelector(".kpi-bar .kpi-card"), "key figures rendered");
      const bar = root.querySelector<HTMLElement>(".kpi-bar")!;
      bar.style.width = "794px";
      await settle(el);
      const rooms = [...bar.querySelectorAll<HTMLElement>(".kpi-card")].map((card) => {
        const cs = getComputedStyle(card);
        return card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      });
      expect(rooms.length).to.be.greaterThan(3);
      expect(Math.min(...rooms), `tile rooms ${rooms.join(", ")}`).to.be.at.least(100);
    });
  });

  describe("the dashboard's empty list", () => {
    const emptyText = (el: PanelPriv) => (el.shadowRoot!.querySelector(".empty-state p")?.textContent ?? "").trim();

    it("says there is no match when a search finds nothing", async () => {
      const el = await mountWide([obj("e1", [task({ name: "Mow lawn" })])]);
      el._listSearch = "zzzz";
      await settle(el);
      expect(emptyText(el)).to.equal("No matches");
    });

    it("says there is no match when a filter leaves nothing", async () => {
      const el = await mountWide([obj("e1", [task({ name: "Mow lawn", status: "ok" })])]);
      el._filterStatus = "overdue";
      await settle(el);
      expect(emptyText(el)).to.equal("No matches");
    });

    it("still invites to create an object when there is none", async () => {
      const el = await mountWide([]);
      await settle(el);
      expect(emptyText(el)).to.contain("No maintenance tasks yet");
    });

    it("still says there are no tasks when a search runs over objects without tasks", async () => {
      const el = await mountWide([obj("e1", [])]);
      el._listSearch = "zzzz";
      await settle(el);
      expect(emptyText(el)).to.contain("No maintenance tasks yet");
    });
  });
});
