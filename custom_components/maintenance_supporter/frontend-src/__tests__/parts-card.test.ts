/**
 * The parts card (#294): a household's spare parts on a dashboard.
 *
 * "It would be nice to have a simple view. She doesn't want to see that I
 * have 3 jugs of windshield washer fluid; she only cares about the parts
 * she works with."
 *
 * A thin ha-card around the parts list: stock per part, Used and Bought, a
 * find field for a name or a barcode, and a filter by objects.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { MaintenanceSupporterPartsCard, MaintenanceSupporterPartsCardEditor, PARTS_CARD_TAG, type PartsCardConfig } from "../components/parts-card.js";
import { listedParts, type MaintenancePartsList, type PartListRow } from "../components/parts-list.js";
import { localizePickerEntries } from "../helpers/picker-i18n.js";
import { registeredCustomCards } from "../helpers/register-card.js";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { createMockHass } from "./_test-utils.js";
import "../components/parts-list.js";

const PODS: PartListRow = {
  part_id: "p1", entry_id: "e1", object_name: "Dishwasher", name: "Dishwasher pods", unit: "box", cost: 9.99,
  storage_location: "Pantry", gtin: "4006381333931", alt_gtins: ["036000291452"], reorder_threshold: 1, restock_quantity: 2, stock: 1, low: true,
};
const SALT: PartListRow = { part_id: "p2", entry_id: "e1", object_name: "Dishwasher", name: "Dishwasher salt", stock: 4, low: false };
const FLUID: PartListRow = { part_id: "p3", entry_id: "e2", object_name: "Car", name: "Washer fluid", unit: "jug", stock: 3, low: false };
const MANUAL: PartListRow = { part_id: "p4", entry_id: "e2", object_name: "Car", name: "Wiper blades", stock: null, low: false };
const ALL = [PODS, SALT, FLUID, MANUAL];

interface Sent { type: string; [key: string]: unknown }

async function mount(config: Partial<PartsCardConfig> = {}, opts: { admin?: boolean; sent?: Sent[] } = {}) {
  invalidateSettingsCache();
  const sent = opts.sent ?? [];
  const { hass } = createMockHass({
    handlers: {
      "maintenance_supporter/parts/overview": () => ({ parts: ALL, count: ALL.length }),
      "maintenance_supporter/part/purchase": (msg: Sent) => { sent.push(msg); return { task_id: "buy1", stock: 4, cost: null }; },
      "maintenance_supporter/part/use": (msg: Sent) => { sent.push(msg); return { stock: 0, restoring: 0 }; },
    },
  });
  (hass as unknown as { user: unknown }).user = { id: "u1", name: "U", is_admin: opts.admin !== false, is_owner: false };
  const el = await fixture<MaintenanceSupporterPartsCard>(html`<maintenance-supporter-parts-card .hass=${hass}></maintenance-supporter-parts-card>`);
  el.setConfig({ type: `custom:${PARTS_CARD_TAG}`, ...config });
  await el.updateComplete;
  const list = el.shadowRoot!.querySelector<MaintenancePartsList>("maintenance-parts-list")!;
  await waitUntil(() => list.shadowRoot?.querySelector(".rows, .empty"), "the list drew");
  await waitUntil(() => !list.shadowRoot!.querySelector(".empty")?.textContent?.includes("…"), "the parts loaded");
  await list.updateComplete;
  return { el, list, sent };
}

const names = (list: MaintenancePartsList) => [...list.shadowRoot!.querySelectorAll(".row .name")].map((n) => n.textContent!.trim());
const field = (list: MaintenancePartsList) => list.shadowRoot!.querySelector<HTMLInputElement>(".find-input");

async function type(list: MaintenancePartsList, text: string, enter = false): Promise<void> {
  const input = field(list)!;
  input.value = text;
  input.dispatchEvent(new Event("input"));
  await list.updateComplete;
  if (enter) {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await list.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    await list.updateComplete;
  }
}

describe("which parts a card lists (#294)", () => {
  it("every part, the parts of some objects, or only what is running low", () => {
    expect(listedParts(ALL, [], false)).to.deep.equal(ALL);
    expect(listedParts(ALL, ["e2"], false), "by entry id").to.deep.equal([FLUID, MANUAL]);
    expect(listedParts(ALL, ["Dishwasher"], false), "by name, as hand-written YAML has it").to.deep.equal([PODS, SALT]);
    expect(listedParts(ALL, [], true)).to.deep.equal([PODS]);
    expect(listedParts(ALL, ["e2"], true)).to.deep.equal([]);
  });
});

describe("the parts card (#294)", () => {
  it("lists each part with where it belongs and what is in stock", async () => {
    const { el, list } = await mount({ title: "Supplies" });
    expect((el.shadowRoot!.querySelector("ha-card") as unknown as { header?: string }).header).to.equal("Supplies");
    expect(names(list)).to.deep.equal(["Dishwasher pods", "Dishwasher salt", "Washer fluid", "Wiper blades"]);
    const rows = [...list.shadowRoot!.querySelectorAll(".row")];
    expect(rows[0].querySelector(".sub")!.textContent).to.equal("Dishwasher · Pantry");
    expect(rows[0].querySelector(".stock")!.textContent!.replace(/\s+/g, " ").trim()).to.equal("1 box");
    expect(rows[0].classList.contains("low")).to.equal(true);
    expect(rows[0].querySelector(".low-icon"), "running low").to.exist;
    expect(rows[1].querySelector(".low-icon") === null).to.equal(true);
    expect(rows[3].querySelector(".stock")!.textContent!.trim(), "a part that is not counted").to.equal("—");
  });

  it("offers Used and Bought on a counted part, nothing on one that is not counted", async () => {
    const { list } = await mount();
    const rows = [...list.shadowRoot!.querySelectorAll(".row")];
    expect(rows[0].querySelector("ms-part-use")).to.exist;
    expect(rows[0].querySelector("ms-part-purchase")).to.exist;
    expect(rows[3].querySelector(".actions") === null, "no stock to move").to.equal(true);
  });

  it("shows only the parts of the card's objects", async () => {
    const { list } = await mount({ filter_objects: ["e1"] });
    expect(names(list)).to.deep.equal(["Dishwasher pods", "Dishwasher salt"]);
  });

  it("shows only what is running low", async () => {
    const { list } = await mount({ low_only: true });
    expect(names(list)).to.deep.equal(["Dishwasher pods"]);
  });

  it("the find field filters, and a barcode with Enter opens Bought", async () => {
    const sent: Sent[] = [];
    const { list } = await mount({}, { sent });
    await type(list, "fluid");
    expect(names(list)).to.deep.equal(["Washer fluid"]);
    await type(list, "036000291452", true);
    expect(names(list)).to.deep.equal(["Dishwasher pods"]);
    const pill = list.shadowRoot!.querySelector<HTMLElement>(".row .form ms-part-purchase[form-only]")!;
    await (pill as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    expect(list.shadowRoot!.querySelector<HTMLElement>(".row .actions ms-part-purchase")!.hasAttribute("current"), "its pill is marked").to.equal(true);
    const qty = pill.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!;
    expect(qty.value).to.equal("2");
    qty.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true, cancelable: true }));
    await waitUntil(() => sent.some((m) => m.type === "maintenance_supporter/part/purchase"), "the purchase went out");
    const purchase = sent.find((m) => m.type === "maintenance_supporter/part/purchase")!;
    expect([purchase.entry_id, purchase.part_id, purchase.quantity]).to.deep.equal(["e1", "p1", 2]);
    await waitUntil(() => field(list)!.value === "", "ready for the next barcode");
  });

  it("says when nothing matches, and when a barcode is nobody's", async () => {
    const { list } = await mount();
    await type(list, "toaster");
    expect(list.shadowRoot!.querySelector(".empty")!.textContent).to.contain("No part matches");
    await type(list, "5012345678900");
    expect(list.shadowRoot!.querySelector(".empty")!.textContent).to.contain("No part has the barcode 5012345678900");
  });

  it("a barcode of another object's part is not found on a card for one object", async () => {
    const { list } = await mount({ filter_objects: ["e2"] });
    await type(list, "4006381333931", true);
    expect(names(list)).to.deep.equal([]);
  });

  it("can do without the find field", async () => {
    const { list } = await mount({ show_find: false });
    expect(field(list) === null).to.equal(true);
    expect(names(list).length).to.equal(4);
  });

  it("a member who may not edit parts reads the stock, without buttons", async () => {
    const { list } = await mount({}, { admin: false });
    expect(names(list).length).to.equal(4);
    expect(list.shadowRoot!.querySelectorAll("ms-part-use, ms-part-purchase").length).to.equal(0);
  });

  it("is in the card picker, in the user's language", () => {
    const entry = registeredCustomCards().find((c) => c.type === PARTS_CARD_TAG)!;
    expect(entry, "registered").to.exist;
    localizePickerEntries("en");
    expect(entry.name).to.equal("Maintenance Supporter — Parts");
    expect(entry.description).to.contain("barcode");
  });

  it("draws nothing without hass instead of throwing", async () => {
    const el = await fixture<MaintenanceSupporterPartsCard>(html`<maintenance-supporter-parts-card></maintenance-supporter-parts-card>`);
    expect(el.shadowRoot!.querySelector("ha-card") === null).to.equal(true);
    expect(MaintenanceSupporterPartsCard.getStubConfig()).to.deep.equal({ type: `custom:${PARTS_CARD_TAG}` });
  });
});

// ─── alignment ──────────────────────────────────────────────────────────────

describe("the parts list keeps its columns", () => {
  const EMPTY: PartListRow = { part_id: "p5", entry_id: "e2", object_name: "Car", name: "Two-component epoxy adhesive, slow curing", unit: "tube", stock: 0, low: true };
  const DATED: PartListRow = {
    part_id: "p6", entry_id: "e1", object_name: "First-aid kit", name: "Antiseptic wipes", unit: "pcs", stock: 5, low: false,
    storage_location: "Bathroom cabinet", shelf_life_days: 730, batches: [{ quantity: 5, expires: "2099-03-03" }],
  };
  const ROWS = [DATED, SALT, EMPTY, FLUID, MANUAL];
  type El = HTMLElement & { updateComplete: Promise<unknown> };

  async function listAt(width: number, props: { rows?: PartListRow[]; linked?: boolean } = {}) {
    invalidateSettingsCache();
    const { hass } = createMockHass({ handlers: { "maintenance_supporter/part/use": () => ({ stock: 2, restoring: 0 }) } });
    (hass as unknown as { user: unknown }).user = { id: "u1", name: "U", is_admin: true, is_owner: false };
    const wrap = await fixture<HTMLElement>(html`<div style="width:${width}px">
      <maintenance-parts-list .hass=${hass} .rows=${props.rows ?? ROWS} ?linked=${props.linked ?? false}></maintenance-parts-list>
    </div>`);
    const list = wrap.querySelector<MaintenancePartsList>("maintenance-parts-list")!;
    await waitUntil(() => list.shadowRoot?.querySelector(".rows"), "the list drew");
    await new Promise((r) => setTimeout(r, 30));
    await list.updateComplete;
    return list;
  }

  const rowsOf = (list: MaintenancePartsList) => [...list.shadowRoot!.querySelectorAll<HTMLElement>(".row")];
  const box = (el: Element | null) => el!.getBoundingClientRect();
  const near = (a: number, b: number) => Math.abs(a - b) < 1;
  const allNear = (values: number[]) => values.every((v) => near(v, values[0]));

  it("the amounts and the buttons stand under each other, whatever a row holds", async () => {
    const list = await listAt(520);
    const rows = rowsOf(list);
    expect(allNear(rows.map((r) => box(r.querySelector(".stock")).right)), "every amount ends at the same place").to.equal(true);
    const counted = rows.filter((r) => r.querySelector(".actions"));
    expect(counted.length).to.equal(4);
    expect(allNear(counted.map((r) => box(r.querySelector("ms-part-purchase")).left)), "Bought, also where nothing is left to use").to.equal(true);
    expect(allNear(counted.map((r) => box(r.querySelector("ms-part-purchase")).right))).to.equal(true);
    const withUse = counted.filter((r) => r.querySelector("ms-part-use"));
    expect(withUse.length, "not the empty tube").to.equal(3);
    expect(allNear(withUse.map((r) => box(r.querySelector("ms-part-use")).left))).to.equal(true);
    // the name, the amount and the buttons share a line
    for (const r of counted) expect(box(r.querySelector(".actions")).top < box(r.querySelector(".main")).bottom, "one line").to.equal(true);
  });

  it("the expiry date stands under the name, not between the amount and the buttons", async () => {
    const list = await listAt(520);
    const row = rowsOf(list)[0];
    expect(row.querySelector(".main .meta .expiry-chip"), "with where the part belongs").to.exist;
    expect(row.querySelector(".stock .expiry-chip") === null).to.equal(true);
    expect(row.querySelector(".stock")!.textContent!.replace(/\s+/g, " ").trim()).to.equal("5 pcs");
    expect(rowsOf(list)[4].querySelector(".meta .sub")!.textContent).to.equal("Car");
  });

  it("a narrow card puts the buttons on a line of their own, in every row alike", async () => {
    const list = await listAt(300);
    const counted = rowsOf(list).filter((r) => r.querySelector(".actions"));
    const pill = counted[0].querySelector<El>("ms-part-purchase")!.shadowRoot!.querySelector(".buy-pill")!;
    expect(box(pill).height >= 36, "the size of a finger").to.equal(true);
    for (const r of counted) {
      expect(box(r.querySelector(".actions")).top >= box(r.querySelector(".main")).bottom - 1, "below the name").to.equal(true);
      expect(box(r.querySelector(".actions")).right <= box(r).right + 1, "inside the card").to.equal(true);
    }
    expect(allNear(counted.map((r) => box(r.querySelector("ms-part-purchase")).right))).to.equal(true);
    expect(allNear(rowsOf(list).map((r) => box(r.querySelector(".stock")).right))).to.equal(true);
    expect(list.scrollWidth <= list.clientWidth, "nothing to scroll sideways").to.equal(true);
  });

  for (const width of [520, 300]) {
    it(`a form opens on a line below its row and inside the list (${width} px)`, async () => {
      const list = await listAt(width);
      const row = rowsOf(list)[0];
      const pill = row.querySelector<El>(".actions ms-part-purchase")!;
      const before = box(pill).left;
      pill.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill")!.click();
      await list.updateComplete;
      const form = row.querySelector<El>(".form ms-part-purchase[form-only]")!;
      await form.updateComplete;
      expect(near(box(pill).left, before), "the pill stays where it was").to.equal(true);
      expect(pill.hasAttribute("current")).to.equal(true);
      const panel = box(form.shadowRoot!.querySelector(".part-form"));
      expect(panel.top >= box(row.querySelector(".actions")).bottom - 1, "below the row's line").to.equal(true);
      expect(panel.left >= box(row).left - 1 && panel.right <= box(row).right + 1, "inside the list").to.equal(true);
      // the three amounts share a line, whatever the width
      const tops = [...form.shadowRoot!.querySelectorAll(".grid.amounts input")].map((i) => box(i).top);
      expect(tops.length).to.equal(3);
      expect(allNear(tops), "amount, price and total on one line").to.equal(true);
      const heights = [...form.shadowRoot!.querySelectorAll("input")].map((i) => box(i).height);
      expect(allNear(heights), "one height for every field").to.equal(true);
      // a part with a shelf life dates its purchase: the field is the form's size
      const expires = form.shadowRoot!.querySelector<El>(".f.expires ms-date-field")!;
      await expires.updateComplete;
      expect(near(box(expires.shadowRoot!.querySelector(".row.box")).height, heights[0])).to.equal(true);
      expect(list.scrollWidth <= list.clientWidth, "nothing to scroll sideways").to.equal(true);
    });
  }

  it("one form at a time; the same pill closes it", async () => {
    const list = await listAt(520);
    const rows = rowsOf(list);
    const click = async (row: HTMLElement, tag: string, cls: string) => {
      row.querySelector<El>(`.actions ${tag}`)!.shadowRoot!.querySelector<HTMLButtonElement>(cls)!.click();
      await list.updateComplete;
    };
    await click(rows[0], "ms-part-purchase", ".buy-pill");
    await click(rows[1], "ms-part-use", ".use-pill");
    expect(list.shadowRoot!.querySelectorAll(".form").length).to.equal(1);
    expect(rows[1].querySelector(".form ms-part-use[form-only]")).to.exist;
    await click(rows[1], "ms-part-use", ".use-pill");
    expect(list.shadowRoot!.querySelector(".form") === null).to.equal(true);

    // Escape in the form: closed, and the focus is back on its pill
    await click(rows[1], "ms-part-use", ".use-pill");
    const form = rows[1].querySelector<El>(".form ms-part-use[form-only]")!;
    await form.updateComplete;
    form.shadowRoot!.querySelector("input")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await list.updateComplete;
    await new Promise((r) => setTimeout(r, 20));
    expect(list.shadowRoot!.querySelector(".form") === null).to.equal(true);
    const pill = rows[1].querySelector<El>(".actions ms-part-use")!;
    expect(list.shadowRoot!.activeElement === pill && pill.shadowRoot!.activeElement === pill.shadowRoot!.querySelector(".use-pill"), "focus on the pill").to.equal(true);
  });

  it("a form that is done closes itself, not one opened after it", async () => {
    const list = await listAt(520);
    const rows = rowsOf(list);
    rows[0].querySelector<El>(".actions ms-part-purchase")!.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill")!.click();
    await list.updateComplete;
    const first = rows[0].querySelector<El>(".form ms-part-purchase[form-only]")!;
    await first.updateComplete;
    // another part's form is opened while the first is still there
    rows[1].querySelector<El>(".actions ms-part-use")!.shadowRoot!.querySelector<HTMLButtonElement>(".use-pill")!.click();
    await list.updateComplete;
    expect(rows[1].querySelector(".form ms-part-use[form-only]") !== null).to.equal(true);
    // the first one's late word (its booking came back, or its Escape)
    first.dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
    first.dispatchEvent(new CustomEvent("part-bought", { detail: { partId: "p6", stock: 7 }, bubbles: true, composed: true }));
    await list.updateComplete;
    expect(rows[1].querySelector(".form ms-part-use[form-only]") !== null, "the open form stays").to.equal(true);
  });

  it("booking says so to a host that handed the rows in", async () => {
    const list = await listAt(520);
    const changes: Array<{ bought: boolean }> = [];
    list.addEventListener("parts-changed", (e) => changes.push((e as CustomEvent<{ bought: boolean }>).detail));
    const row = rowsOf(list)[1];
    row.querySelector<El>(".actions ms-part-use")!.shadowRoot!.querySelector<HTMLButtonElement>(".use-pill")!.click();
    await list.updateComplete;
    const form = row.querySelector<El>(".form ms-part-use[form-only]")!;
    await form.updateComplete;
    form.shadowRoot!.querySelector<HTMLButtonElement>(".use-pill.confirm")!.click();
    await waitUntil(() => changes.length === 1, "the host heard of it");
    expect(changes[0].bought).to.equal(false);
    await list.updateComplete;
    expect(list.shadowRoot!.querySelector(".form") === null, "the form is gone").to.equal(true);
    expect(list.shadowRoot!.querySelector(".find") === null, "the host has the find field").to.equal(true);
  });

  it("a name opens its object only where there is one to go to", async () => {
    const card = await listAt(520);
    expect(card.shadowRoot!.querySelector(".name.link") === null).to.equal(true);
    const linked = await listAt(520, { linked: true });
    const opened: string[] = [];
    linked.addEventListener("part-open", (e) => opened.push((e as CustomEvent<{ entryId: string }>).detail.entryId));
    linked.shadowRoot!.querySelectorAll<HTMLButtonElement>("button.name.link")[2].click();
    expect(opened).to.deep.equal(["e2"]);
  });
});

describe("the parts card's editor (#294)", () => {
  async function editor(config: Partial<PartsCardConfig> = {}) {
    const { hass } = createMockHass({
      handlers: {
        "maintenance_supporter/objects": () => ({
          objects: [
            { entry_id: "e1", object: { name: "Dishwasher" }, tasks: [], parts: [{ id: "p1", name: "Pods" }] },
            { entry_id: "e2", object: { name: "Car" }, tasks: [], parts: [{ id: "p3", name: "Fluid" }] },
            { entry_id: "e3", object: { name: "Lamp" }, tasks: [], parts: [] },
          ],
        }),
      },
    });
    const el = await fixture<MaintenanceSupporterPartsCardEditor>(html`<maintenance-supporter-parts-card-editor .hass=${hass}></maintenance-supporter-parts-card-editor>`);
    el.setConfig({ type: `custom:${PARTS_CARD_TAG}`, ...config });
    const changes: PartsCardConfig[] = [];
    el.addEventListener("config-changed", (e) => changes.push((e as CustomEvent<{ config: PartsCardConfig }>).detail.config));
    await waitUntil(() => el.shadowRoot!.querySelector(".object-list"), "the objects loaded");
    await el.updateComplete;
    return { el, changes };
  }

  it("offers the objects that have parts", async () => {
    const { el } = await editor();
    expect([...el.shadowRoot!.querySelectorAll(".object-list .check-row span")].map((s) => s.textContent)).to.deep.equal(["Car", "Dishwasher"]);
  });

  it("stores a choice, and keeps the defaults out of the YAML", async () => {
    const { el, changes } = await editor();
    const boxes = () => [...el.shadowRoot!.querySelectorAll<HTMLInputElement>(".object-list input")];
    boxes()[1].checked = true;
    boxes()[1].dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(changes.at(-1)).to.deep.equal({ type: `custom:${PARTS_CARD_TAG}`, filter_objects: ["e1"] });
    const low = el.shadowRoot!.querySelector<HTMLInputElement>(".low-only input")!;
    low.checked = true;
    low.dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(changes.at(-1)).to.deep.equal({ type: `custom:${PARTS_CARD_TAG}`, filter_objects: ["e1"], low_only: true });
    const find = el.shadowRoot!.querySelector<HTMLInputElement>(".show-find input")!;
    expect(find.checked, "on unless switched off").to.equal(true);
    find.checked = false;
    find.dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(changes.at(-1)!.show_find).to.equal(false);
    // back to the defaults: the keys are gone again
    find.checked = true;
    find.dispatchEvent(new Event("change"));
    low.checked = false;
    low.dispatchEvent(new Event("change"));
    boxes()[1].checked = false;
    boxes()[1].dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(changes.at(-1)).to.deep.equal({ type: `custom:${PARTS_CARD_TAG}` });
  });

  it("unticks an object that the YAML names by its name", async () => {
    const { el, changes } = await editor({ filter_objects: ["Car", "e1"] });
    const boxes = [...el.shadowRoot!.querySelectorAll<HTMLInputElement>(".object-list input")];
    expect(boxes.map((b) => b.checked)).to.deep.equal([true, true]);
    boxes[0].checked = false;
    boxes[0].dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(changes.at(-1)!.filter_objects).to.deep.equal(["e1"]);
  });
});
