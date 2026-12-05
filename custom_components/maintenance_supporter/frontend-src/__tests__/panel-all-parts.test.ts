/**
 * All-parts view (#130): the instance-wide parts table.
 *
 * Pins: the view loads `parts/overview` and renders one row per part with
 * owner (under the part's name), stock (unit-suffixed), low indicator and
 * consumer chips (pooled links dashed/prefixed); a row click navigates to the
 * owning object; a panel too tight for the table lists the same parts; the
 * All-objects view carries the sibling chip that opens this view.
 */

import { expect } from "@open-wc/testing";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";

const ROWS = [
  {
    part_id: "p1", entry_id: "e1", object_name: "Shelf", name: "Dust bags",
    unit: "pcs", cost: 12.5, storage_location: "Basement", vendor: null,
    reorder_threshold: 2, stock: 1, low: true,
    consumers: [
      { entry_id: "e1", object_name: "Shelf", task_id: "t1", task_name: "Service", quantity: 1, pooled: false },
      { entry_id: "e2", object_name: "Vacuum", task_id: "t2", task_name: "Clean", quantity: 2, pooled: true },
    ],
  },
  {
    part_id: "p2", entry_id: "e2", object_name: "Vacuum", name: "Filter",
    unit: null, cost: null, storage_location: null, vendor: null,
    reorder_threshold: null, stock: null, low: false, consumers: [],
  },
];

const handlers = {
  "maintenance_supporter/parts/overview": () => ({ parts: ROWS, count: ROWS.length }),
};

describe("all-parts view (#130)", () => {
  beforeEach(() => resetTaskSeq());

  /** The view as a wide panel shows it (the test page is narrower), or a tight one. */
  async function allParts(tight = false) {
    const { el } = await mountPanel([obj("e1", [task()])], handlers);
    Object.assign(el, { tight, narrow: false });
    (el as any)._showAllParts();
    await (el as any).updateComplete;
    await new Promise((r) => setTimeout(r, 20));
    await (el as any).updateComplete;
    return el;
  }

  it("renders the table with stock, low icon and consumer chips", async () => {
    const el = await allParts();

    const rows = sr(el).querySelectorAll(".objects-table tbody tr");
    expect(rows.length).to.equal(2);
    expect(rows[0].textContent).to.contain("Dust bags");
    expect(rows[0].querySelector(".ap-name .ap-object")!.textContent, "the owner, under the name").to.equal("Shelf");
    expect(rows[0].querySelector(".all-parts-stock")!.textContent!.trim()).to.equal("1 pcs");
    expect(rows[0].querySelector(".part-low-icon"), "low icon on row 1").to.exist;
    const chips = rows[0].querySelectorAll(".part-consumer-chip");
    expect(chips.length).to.equal(2);
    expect(chips[1].classList.contains("pooled")).to.equal(true);
    expect(chips[1].textContent).to.contain("Vacuum");
    expect(rows[1].querySelector(".part-low-icon") === null, "no low icon without threshold").to.equal(true);
  });

  it("a panel too tight for the table lists the same parts", async () => {
    const el = await allParts(true);
    expect(sr(el).querySelector(".objects-table") === null, "no table to scroll sideways").to.equal(true);
    const list = sr(el).querySelector<HTMLElement & { updateComplete: Promise<unknown> }>("maintenance-parts-list.all-parts-list")!;
    await list.updateComplete;
    const rows = [...list.shadowRoot!.querySelectorAll<HTMLElement>(".row")];
    expect(rows.map((r) => r.querySelector(".name")!.textContent!.trim())).to.deep.equal(["Dust bags", "Filter"]);
    expect(rows[0].querySelector(".sub")!.textContent).to.equal("Shelf · Basement");
    expect(rows[0].querySelector(".stock")!.textContent!.trim()).to.equal("1 pcs");
    expect(rows[0].querySelector(".low-icon"), "low icon on row 1").to.exist;
    expect(rows[1].querySelector(".stock")!.textContent!.trim(), "not counted").to.equal("—");
  });

  it("row click navigates to the owning object", async () => {
    const el = await allParts();
    (sr(el).querySelector(".objects-table tbody tr") as HTMLElement).click();
    await (el as any).updateComplete;
    expect((el as any)._view).to.equal("object");
    expect((el as any)._selectedEntryId).to.equal("e1");
  });

  it("the All-objects view links here via the sibling chip", async () => {
    const { el } = await mountPanel([obj("e1", [task()])], handlers);
    (el as any)._showAllObjects();
    await (el as any).updateComplete;
    const chip = sr(el).querySelector(".sibling-view-chip") as HTMLElement;
    expect(chip, "sibling chip present").to.exist;
    chip.click();
    await (el as any).updateComplete;
    expect((el as any)._view).to.equal("all_parts");
  });
});
