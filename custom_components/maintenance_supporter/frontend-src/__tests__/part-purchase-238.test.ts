/**
 * #238: record a spare part purchase at any time, with what was paid. Pins:
 *   - the parts shelf shows a *Bought…* pill on a counted part, an empty one
 *     too (not on an uncounted one, not for a reader)
 *   - it opens a form below the part's actions with the restock amount and
 *     the part's price; the total follows the price each and the price each
 *     a typed total. The pill keeps its place, marked; a second click closes
 *   - the day, an expiry date and a note are asked for only on request
 *   - part/purchase carries the quantity, the total as cost, a past day and
 *     the note (today's date and an empty note are left out); the stock
 *     shows the server's count and the panel reloads
 *   - a nonsense quantity is marked and sends nothing; Escape closes; a
 *     refusal stays open with the reason
 *   - a part that counts when used says the purchase is stock at an average
 *     price
 *   - the All-parts view has the same pill in a column of its own beside
 *     the stock, the form in a row below the part, and a click on either
 *     does not open the row's object; a narrow panel shows the parts as a
 *     list instead of the table
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/parts-section";
import type { MaintenancePartsSection } from "../components/parts-section";
import { defaultPurchaseQuantity } from "../components/ms-part-purchase";
import { haToday } from "../helpers/ha-time";
import type { MaintenancePart } from "../types";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";

const FLUID: MaintenancePart = { id: "p_fluid", name: "Washer fluid", unit: "l", package_size: 5, cost: 10, restock_quantity: 2, stock: 12, is_low: false };
const FILTER: MaintenancePart = { id: "p_filter", name: "Water filter", cost: 8, stock: 0, is_low: true };
const CATALOG: MaintenancePart = { id: "p_cat", name: "Cabin filter", is_low: false };
const INK: MaintenancePart = { id: "p_ink", name: "Ink", stock: 3, cost_mode: "purchase", is_low: false };

type Purchase = HTMLElement & { updateComplete: Promise<unknown> };

async function mountShelf(opts: { canWrite?: boolean; house?: "purchase" | "use"; fleet?: boolean; reply?: (msg: Record<string, unknown>) => unknown } = {}) {
  const sent: Array<Record<string, unknown>> = [];
  const hass = {
    language: "en",
    connection: {
      sendMessagePromise: async (msg: Record<string, unknown>) => {
        sent.push(msg);
        if (opts.reply) return opts.reply(msg);
        if (msg.type === "maintenance_supporter/part/purchase") return { task_id: "t_buy", stock: 22, cost: 18 };
        return { success: true };
      },
    },
  };
  const el = await fixture<MaintenancePartsSection>(html`
    <maintenance-parts-section
      .hass=${hass as never}
      .entryId=${"e1"}
      .parts=${[FLUID, FILTER, CATALOG, INK].map((p) => ({ ...p }))}
      .canWrite=${opts.canWrite ?? true}
      .currencySymbol=${"€"}
      .partsCostMode=${opts.house ?? "purchase"}
      .fleet=${opts.fleet ?? false}
    ></maintenance-parts-section>
  `);
  await el.updateComplete;
  return { el, sent };
}

const rowOf = (el: HTMLElement, name: string) =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement>(".part-row")].find((r) => r.textContent!.includes(name))!;
/** The pill: the first of the row's two purchase elements. */
const buyOf = (row: HTMLElement) => row.querySelector<Purchase>("ms-part-purchase:not([form-only])");
/** The form the pill asked the shelf for, below the part's actions. */
const formOf = (row: HTMLElement) => row.querySelector<Purchase>(".part-do-form ms-part-purchase[form-only]");
const hostOf = (node: HTMLElement) => (node.getRootNode() as ShadowRoot).host as unknown as Purchase;
const settle = async (el: { updateComplete: Promise<unknown> }) => { await new Promise((r) => setTimeout(r, 20)); await el.updateComplete; };
const field = (buy: Purchase, cls: string) => buy.shadowRoot!.querySelector<HTMLInputElement>(`input.${cls}`)!;

async function openBuy(row: HTMLElement) {
  buyOf(row)!.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill")!.click();
  await hostOf(row).updateComplete;
  const form = formOf(row)!;
  await form.updateComplete;
  return form;
}

/** What the form leaves out until it is asked for. */
async function add(buy: Purchase, what: "date" | "expires" | "notes") {
  buy.shadowRoot!.querySelector<HTMLButtonElement>(`.add[data-add="${what}"]`)!.click();
  await buy.updateComplete;
}

async function type(buy: Purchase, cls: string, value: string) {
  const input = field(buy, cls);
  input.value = value;
  input.dispatchEvent(new Event("input"));
  await buy.updateComplete;
}

describe("record a purchase (#238)", () => {
  it("one pill per counted part, an empty one too, for a writer", async () => {
    const { el } = await mountShelf();
    expect(buyOf(rowOf(el, "Washer fluid")), "counted").to.exist;
    expect(buyOf(rowOf(el, "Water filter")), "empty: the case for buying").to.exist;
    expect(buyOf(rowOf(el, "Cabin filter")) === null, "not counted").to.equal(true);
    const pill = buyOf(rowOf(el, "Washer fluid"))!.shadowRoot!.querySelector(".buy-pill")!;
    expect(pill.textContent!.trim()).to.equal("Bought…");
    expect(pill.getAttribute("title")).to.contain("Record a purchase");

    const reader = await mountShelf({ canWrite: false });
    expect(reader.el.shadowRoot!.querySelector("ms-part-purchase") === null, "a reader cannot buy").to.equal(true);
  });

  it("prefills the restock amount and the price; the total and the price each follow each other", async () => {
    const { el } = await mountShelf();
    const buy = await openBuy(rowOf(el, "Washer fluid"));
    expect(field(buy, "qty").value, "the restock amount: 2 jugs").to.equal("2");
    expect(field(buy, "price").value, "the part's price per jug").to.equal("10");
    expect(field(buy, "total").value).to.equal("20");
    const text = buy.shadowRoot!.textContent!;
    expect(text).to.contain("Packages of 5 l");
    expect(text).to.contain("Price per package");
    expect(text).to.contain("Adds 10 l to the stock");

    await type(buy, "qty", "3");
    expect(field(buy, "total").value, "3 × 10").to.equal("30");
    expect(buy.shadowRoot!.textContent!).to.contain("Adds 15 l to the stock");
    await type(buy, "total", "22.5");
    expect(field(buy, "price").value, "22.50 / 3").to.equal("7.5");
    await type(buy, "price", "");
    expect(field(buy, "total").value, "no price, no total").to.equal("");

    expect(defaultPurchaseQuantity({ restock_quantity: null })).to.equal(1);
    expect(defaultPurchaseQuantity({ restock_quantity: 0 })).to.equal(1);
  });

  it("the pill keeps its place and marks its form; the same pill closes it, the other form replaces it", async () => {
    const { el } = await mountShelf();
    const row = rowOf(el, "Washer fluid");
    const pill = buyOf(row)!;
    expect(row.querySelector(".part-do ms-part-purchase") === pill, "in the line of the part's actions").to.equal(true);
    expect(row.querySelector(".part-name ms-part-purchase") === null, "no longer behind the name and the stock").to.equal(true);
    expect(pill.hasAttribute("current")).to.equal(false);

    const form = await openBuy(row);
    expect(buyOf(row) === pill, "the pill is still there").to.equal(true);
    expect(pill.hasAttribute("current"), "and says its form is open").to.equal(true);
    expect(pill.shadowRoot!.querySelector(".buy-pill")!.getAttribute("aria-expanded")).to.equal("true");
    expect(row.classList.contains("form-open"), "the row's icons stay at the name").to.equal(true);
    expect(el.shadowRoot!.activeElement === form && form.shadowRoot!.activeElement === field(form, "qty"), "the amount is ready to type").to.equal(true);

    // the Use pill of the same part: its form takes the place
    row.querySelector<Purchase>("ms-part-use")!.shadowRoot!.querySelector<HTMLButtonElement>(".use-pill")!.click();
    await el.updateComplete;
    expect(formOf(row) === null, "one form at a time").to.equal(true);
    expect(row.querySelector(".part-do-form ms-part-use[form-only]")).to.exist;
    expect(pill.hasAttribute("current")).to.equal(false);

    pill.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill")!.click();
    await el.updateComplete;
    expect(formOf(row)).to.exist;
    pill.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill")!.click();
    await el.updateComplete;
    expect(formOf(row) === null, "the same pill closes it").to.equal(true);
    expect(row.classList.contains("form-open")).to.equal(false);

    // another part's Bought moves the form there
    await openBuy(row);
    const other = await openBuy(rowOf(el, "Water filter"));
    expect(formOf(row) === null).to.equal(true);
    expect(field(other, "price").value, "that part's price, not what was typed before").to.equal("8");
  });

  it("asks for the amount and the price; the day, an expiry date and a note only on request", async () => {
    const { el } = await mountShelf();
    const buy = await openBuy(rowOf(el, "Washer fluid"));
    const root = buy.shadowRoot!;
    expect([...root.querySelectorAll(".grid.amounts input")].map((i) => i.className.trim())).to.deep.equal(["qty", "price", "total"]);
    expect(root.querySelector("ms-date-field") === null, "bought today, no date on the package").to.equal(true);
    expect(root.querySelector(".notes-input") === null).to.equal(true);
    expect([...root.querySelectorAll<HTMLElement>(".more .add")].map((b) => b.textContent!.trim()))
      .to.deep.equal(["Another day", "Add expiry date", "Add a note"]);

    await add(buy, "date");
    expect(root.querySelector(".f.bought-on ms-date-field")).to.exist;
    expect(root.querySelector<HTMLElement & { compact: boolean }>(".f.bought-on ms-date-field")!.compact, "one line, like the fields beside it").to.equal(true);
    await add(buy, "notes");
    expect(root.querySelector(".notes-input")).to.exist;
    expect([...root.querySelectorAll<HTMLElement>(".more .add")].map((b) => b.dataset.add)).to.deep.equal(["expires"]);
    await add(buy, "expires");
    expect(root.querySelector(".more") === null, "nothing left to add").to.equal(true);

    // the two buttons: cancel, then the one that books, filled
    const actions = [...root.querySelectorAll<HTMLElement>(".foot .actions ha-button")];
    expect(actions.map((b) => b.textContent!.trim())).to.deep.equal(["Cancel", "Record purchase"]);
    expect(actions[1].classList.contains("confirm")).to.equal(true);
  });

  it("sends the purchase and shows the server's stock", async () => {
    const { el, sent } = await mountShelf();
    let changed = 0;
    el.addEventListener("parts-changed", () => changed++);
    const buy = await openBuy(rowOf(el, "Washer fluid"));
    await type(buy, "total", "18");
    await add(buy, "notes");
    await type(buy, "notes-input", "  Hardware store  ");
    field(buy, "notes-input").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    await settle(buy);
    await settle(el);
    expect(sent.filter((m) => m.type === "maintenance_supporter/part/purchase")).to.deep.equal([
      { type: "maintenance_supporter/part/purchase", entry_id: "e1", part_id: "p_fluid", quantity: 2, cost: 18, notes: "Hardware store" },
    ]);
    expect(rowOf(el, "Washer fluid").querySelector(".stock-badge")!.textContent).to.contain("22");
    expect(changed, "the panel reloads").to.equal(1);
    expect(formOf(rowOf(el, "Washer fluid")) === null, "closed again").to.equal(true);
    expect(buyOf(rowOf(el, "Washer fluid"))!.hasAttribute("current")).to.equal(false);
  });

  it("a past day goes along, today and a missing price do not", async () => {
    const { el, sent } = await mountShelf();
    const buy = await openBuy(rowOf(el, "Water filter"));
    expect(field(buy, "qty").value, "one without a restock amount").to.equal("1");
    await add(buy, "date");
    const date = buy.shadowRoot!.querySelector<HTMLElement & { value: string }>(".f.bought-on ms-date-field")!;
    expect(date.value, "today").to.equal(haToday());
    date.dispatchEvent(new CustomEvent("value-changed", { detail: { value: "2026-01-15" } }));
    await type(buy, "price", "");
    buy.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill.confirm")!.click();
    await settle(buy);
    expect(sent.find((m) => m.type === "maintenance_supporter/part/purchase")).to.deep.equal({
      type: "maintenance_supporter/part/purchase", entry_id: "e1", part_id: "p_filter", quantity: 1, date: "2026-01-15",
    });
  });

  it("a nonsense quantity is marked and sends nothing; Escape closes", async () => {
    const { el, sent } = await mountShelf();
    const buy = await openBuy(rowOf(el, "Water filter"));
    for (const bad of ["0", "-2", ""]) {
      await type(buy, "qty", bad);
      buy.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill.confirm")!.click();
      await settle(buy);
      expect(field(buy, "qty").classList.contains("invalid"), `"${bad}" marked`).to.equal(true);
    }
    await type(buy, "qty", "1");
    await type(buy, "total", "-3");
    buy.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill.confirm")!.click();
    await settle(buy);
    expect(field(buy, "total").classList.contains("invalid"), "a negative total").to.equal(true);
    expect(sent.some((m) => m.type === "maintenance_supporter/part/purchase")).to.equal(false);
    field(buy, "qty").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
    await el.updateComplete;
    const row = rowOf(el, "Water filter");
    expect(formOf(row) === null).to.equal(true);
    const pill = buyOf(row)!;
    expect(pill.shadowRoot!.querySelector(".buy-pill")).to.exist;
    // the focus is back on the pill, not nowhere
    await settle(el);
    expect(el.shadowRoot!.activeElement === pill && pill.shadowRoot!.activeElement === pill.shadowRoot!.querySelector(".buy-pill"), "focus on the pill").to.equal(true);
  });

  it("Cancel closes without sending", async () => {
    const { el, sent } = await mountShelf();
    const row = rowOf(el, "Water filter");
    const buy = await openBuy(row);
    buy.shadowRoot!.querySelector<HTMLButtonElement>(".part-pill.cancel")!.click();
    await el.updateComplete;
    expect(formOf(row) === null).to.equal(true);
    expect(sent.some((m) => m.type === "maintenance_supporter/part/purchase")).to.equal(false);
  });

  it("a refusal stays open with the reason", async () => {
    const { el } = await mountShelf({
      reply: (msg) => {
        if (msg.type === "maintenance_supporter/part/purchase") throw { code: "part_owner_archived", message: "Garage shelf is archived" };
        return {};
      },
    });
    const buy = await openBuy(rowOf(el, "Water filter"));
    buy.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill.confirm")!.click();
    await settle(buy);
    expect(buy.shadowRoot!.querySelector(".error"), "the reason").to.exist;
    expect(buy.shadowRoot!.querySelector(".buy-form"), "still open").to.exist;
  });

  it("says the purchase is stock at an average price for a part that counts when used", async () => {
    const house = await mountShelf({ house: "use" });
    const fluid = await openBuy(rowOf(house.el, "Washer fluid"));
    expect(fluid.shadowRoot!.querySelector(".note")!.textContent).to.contain("average");
    const ink = await openBuy(rowOf(house.el, "Ink"));
    expect(ink.shadowRoot!.querySelector(".note") === null, "this part counts when bought").to.equal(true);

    const bought = await mountShelf({ house: "purchase" });
    expect((await openBuy(rowOf(bought.el, "Washer fluid"))).shadowRoot!.querySelector(".note") === null).to.equal(true);

    const fleet = await mountShelf({ house: "use", fleet: true });
    expect((await openBuy(rowOf(fleet.el, "Washer fluid"))).shadowRoot!.querySelector(".note") === null, "fleet cells count when bought").to.equal(true);
  });
});

describe("the All-parts view's Bought… pill (#238)", () => {
  beforeEach(() => resetTaskSeq());

  const rows = () => [
    { part_id: "p_fluid", entry_id: "e1", object_name: "Garage shelf", name: "Washer fluid", unit: "l", package_size: 5,
      cost: 10, restock_quantity: 2, reorder_threshold: 5, stock: 0, low: true, consumers: [] },
    { part_id: "p_cat", entry_id: "e1", object_name: "Garage shelf", name: "Cabin filter", unit: null,
      reorder_threshold: null, stock: null, low: false, consumers: [] },
  ];

  async function openAllParts(user?: { id: string; is_admin: boolean }, narrow = false) {
    let overview = 0;
    const { el, sent } = await mountPanel([obj("e1", [task()], "Garage shelf")], {
      "maintenance_supporter/parts/overview": () => { overview++; return { parts: rows(), count: 2 }; },
      "maintenance_supporter/part/purchase": () => ({ task_id: "t_buy", stock: 10, cost: 20 }),
    }, user ? { user } : {});
    (el as any).narrow = narrow;
    (el as any).tight = false;
    (el as any)._showAllParts();
    await settle(el);
    await settle(el);
    return { el, sent: sent as Array<Record<string, unknown>>, overviews: () => overview };
  }

  const partRows = (el: HTMLElement) => [...sr(el).querySelectorAll<HTMLElement>(".objects-table tbody tr.objects-table-row")];

  it("sits in its own column beside a counted stock, empty too, and books the row's part without opening its object", async () => {
    const { el, sent, overviews } = await openAllParts();
    const trs = partRows(el);
    const buy = trs[0].querySelector<Purchase>("td.ap-actions ms-part-purchase")!;
    expect(buy, "pill in the actions column").to.exist;
    expect(trs[0].querySelector(".all-parts-stock")!.textContent!.trim(), "the stock cell holds the stock alone").to.equal("0 l");
    expect(trs[1].querySelector("ms-part-purchase") === null, "an uncounted part has none").to.equal(true);
    expect(trs[1].querySelector("td.ap-actions"), "but keeps the column").to.exist;
    expect(sr(el).querySelector(".ap-form-row") === null).to.equal(true);

    buy.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill")!.click();
    await settle(el);
    expect((el as any)._view, "the click stays in the view").to.equal("all_parts");
    const formRow = sr(el).querySelector<HTMLElement>(".ap-form-row")!;
    expect(formRow.previousElementSibling === trs[0], "the row right below its part").to.equal(true);
    expect(formRow.dataset.formFor).to.equal("e1|p_fluid");
    expect(formRow.querySelector("td")!.colSpan, "across the table").to.equal(sr(el).querySelectorAll(".objects-table thead th").length);
    expect(trs[0].classList.contains("ap-open")).to.equal(true);
    expect(buy.hasAttribute("current")).to.equal(true);
    const form = formRow.querySelector<Purchase>("ms-part-purchase[form-only]")!;
    await form.updateComplete;
    expect(field(form, "price").value, "the row's price").to.equal("10");
    form.shadowRoot!.querySelector<HTMLElement>(".part-form")!.click();
    expect((el as any)._view, "a click in the form is no click on the row").to.equal("all_parts");

    const before = overviews();
    form.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill.confirm")!.click();
    await settle(form);
    await settle(el);
    expect(sent.find((m) => m.type === "maintenance_supporter/part/purchase")).to.deep.equal({
      type: "maintenance_supporter/part/purchase", entry_id: "e1", part_id: "p_fluid", quantity: 2, cost: 20,
    });
    expect((el as any)._view).to.equal("all_parts");
    expect(overviews(), "the table reloads").to.be.greaterThan(before);
    expect(sr(el).querySelector(".ap-form-row") === null, "the form is gone").to.equal(true);
  });

  it("the same pill closes the form; a click between the pills does not open the object", async () => {
    const { el } = await openAllParts();
    const cell = partRows(el)[0].querySelector<HTMLElement>("td.ap-actions")!;
    const pill = cell.querySelector<Purchase>("ms-part-purchase")!.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill")!;
    pill.click();
    await settle(el);
    expect(sr(el).querySelector(".ap-form-row")).to.exist;
    pill.click();
    await settle(el);
    expect(sr(el).querySelector(".ap-form-row") === null).to.equal(true);

    // Cancel gives the focus back to the pill that opened the form
    pill.click();
    await settle(el);
    const form = sr(el).querySelector<Purchase>(".ap-form-row ms-part-purchase[form-only]")!;
    await form.updateComplete;
    form.shadowRoot!.querySelector<HTMLButtonElement>(".part-pill.cancel")!.click();
    await settle(el);
    expect(sr(el).querySelector(".ap-form-row") === null).to.equal(true);
    const host = cell.querySelector<Purchase>("ms-part-purchase")!;
    expect(sr(el).activeElement === host && host.shadowRoot!.activeElement === pill, "focus on the pill").to.equal(true);
    cell.click();
    await settle(el);
    expect((el as any)._view).to.equal("all_parts");
  });

  it("a form that is done closes its own row, not one opened after it", async () => {
    const { el } = await openAllParts();
    const cell = partRows(el)[0].querySelector<HTMLElement>("td.ap-actions")!;
    cell.querySelector<Purchase>("ms-part-purchase")!.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill")!.click();
    await settle(el);
    const first = sr(el).querySelector<Purchase>(".ap-form-row ms-part-purchase[form-only]")!;
    // the other form of the same part is opened while the first is still there
    (el as any)._partsForm = { key: "e1|p_fluid", kind: "use" };
    await settle(el);
    first.dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
    await settle(el);
    expect((el as any)._partsForm, "the open form stays").to.deep.equal({ key: "e1|p_fluid", kind: "use" });
  });

  it("the object stands under the part's name, so the table keeps seven columns", async () => {
    const { el } = await openAllParts();
    const heads = [...sr(el).querySelectorAll<HTMLElement>(".objects-table thead th")];
    expect(heads.map((th) => th.textContent!.trim() || th.getAttribute("aria-label")))
      .to.deep.equal(["Name", "Stock", "Actions", "Reorder at", "Unit price", "Storage location", "Used by"]);
    expect(partRows(el)[0].querySelector(".ap-name .ap-meta .ap-object")!.textContent).to.equal("Garage shelf");
  });

  it("a narrow panel shows the parts as a list, with the form below its part", async () => {
    const { el, sent, overviews } = await openAllParts(undefined, true);
    expect(sr(el).querySelector(".objects-table") === null, "no table to scroll sideways").to.equal(true);
    const list = sr(el).querySelector<Purchase>("maintenance-parts-list.all-parts-list")!;
    await settle(list);
    const rowEls = [...list.shadowRoot!.querySelectorAll<HTMLElement>(".row")];
    expect(rowEls.map((r) => r.querySelector(".name")!.textContent!.trim())).to.deep.equal(["Washer fluid", "Cabin filter"]);
    expect(list.shadowRoot!.querySelector(".find") === null, "the panel's own find field is the one").to.equal(true);

    rowEls[0].querySelector<Purchase>("ms-part-purchase")!.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill")!.click();
    await settle(list);
    const form = rowEls[0].querySelector<Purchase>(".form ms-part-purchase[form-only]")!;
    await form.updateComplete;
    expect(field(form, "qty").value).to.equal("2");
    const before = overviews();
    form.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill.confirm")!.click();
    await settle(form);
    await settle(el);
    expect(sent.some((m) => m.type === "maintenance_supporter/part/purchase")).to.equal(true);
    expect(overviews(), "the panel reads the parts again").to.be.greaterThan(before);

    // the name opens the object, as a row of the table does
    const again = sr(el).querySelector<Purchase>("maintenance-parts-list.all-parts-list")!;
    await settle(again);
    again.shadowRoot!.querySelector<HTMLButtonElement>(".name.link")!.click();
    await settle(el);
    expect((el as any)._view).to.equal("object");
  });

  it("is not there for a reader", async () => {
    const { el } = await openAllParts({ id: "op-1", is_admin: false });
    expect(sr(el).querySelector(".objects-table tbody tr")).to.exist;
    expect(sr(el).querySelector("ms-part-purchase") === null).to.equal(true);
  });
});
