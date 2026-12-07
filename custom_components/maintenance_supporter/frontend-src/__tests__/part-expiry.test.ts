/**
 * D#292: shelf life and expiry dates of spare parts.
 *
 * "Maybe I bought a part that has an expiration date. You could have two
 * identical parts with different expiration dates."
 *
 * The stock stays one number; the server keeps the part of it that has a
 * date. The panel: a shelf life on the part, an expiry date in Bought and
 * in a buy task's completion (the date the shelf life gives, or the one on
 * the package), and the next date beside the stock.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/parts-section";
import type { MaintenancePartsSection } from "../components/parts-section";
import "../components/ms-part-purchase";
import type { MsPartPurchase } from "../components/ms-part-purchase";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import "../components/complete-dialog";
import { buildCompleteDialogArgs } from "../helpers/complete-dialog-args.js";
import { addDaysIso, haToday } from "../helpers/ha-time";
import {
  PART_EXPIRY_WARNING_DAYS, batchLines, expiryFromShelfLife, expiryState, renderExpiryChip, sortedBatches, usableOn,
} from "../helpers/part-expiry.js";
import type { MaintenanceObjectResponse, MaintenancePart, MaintenanceTask } from "../types";

const TODAY = "2026-11-28";
const MARCH = "2027-03-01";
const JUNE = "2027-06-30";

describe("an expiry date (D#292)", () => {
  it("is good, soon or past; the date itself is the last good day", () => {
    expect(expiryState(MARCH, TODAY)).to.equal("ok");
    expect(expiryState(addDaysIso(TODAY, PART_EXPIRY_WARNING_DAYS + 1), TODAY)).to.equal("ok");
    expect(expiryState(addDaysIso(TODAY, PART_EXPIRY_WARNING_DAYS), TODAY)).to.equal("soon");
    expect(expiryState(TODAY, TODAY), "today is still good").to.equal("soon");
    expect(expiryState(addDaysIso(TODAY, -1), TODAY)).to.equal("expired");
  });

  it("of a purchase follows the part's shelf life", () => {
    expect(expiryFromShelfLife(TODAY, 730)).to.equal("2028-11-27");
    expect(expiryFromShelfLife("2026-11-21", 30)).to.equal("2026-12-21");
    expect(expiryFromShelfLife(TODAY, null)).to.equal("");
    expect(expiryFromShelfLife(TODAY, 0)).to.equal("");
    expect(expiryFromShelfLife(TODAY, undefined)).to.equal("");
  });

  it("the batches come the earliest first, whatever the order they arrive in", () => {
    const batches = [{ quantity: 3, expires: JUNE }, { quantity: 2, expires: MARCH }, { quantity: 0, expires: TODAY }];
    expect(sortedBatches(batches).map((b) => b.expires)).to.deep.equal([MARCH, JUNE]);
    expect(sortedBatches(null)).to.deep.equal([]);
  });

  it("what of the stock is still good on a day", () => {
    const batches = [{ quantity: 2, expires: MARCH }, { quantity: 3, expires: JUNE }];
    expect(usableOn(6, batches, MARCH), "its date is its last good day").to.equal(6);
    expect(usableOn(6, batches, "2027-04-01")).to.equal(4);
    expect(usableOn(6, batches, "2027-07-01"), "one has no date").to.equal(1);
    expect(usableOn(6, [], "2099-01-01")).to.equal(6);
    expect(usableOn(null, batches, MARCH)).to.equal(null);
  });

  it("each batch as a line, for the chip's tooltip", () => {
    const batches = [{ quantity: 2, expires: "2026-11-20" }, { quantity: 3, expires: JUNE }];
    const lines = batchLines(batches, "pcs", "en", TODAY);
    expect(lines.length).to.equal(2);
    expect(lines[0]).to.match(/^2 pcs expired on /);
    expect(lines[1]).to.match(/^3 pcs until /);
  });

  it("the chip shows the earliest date and counts the others", async () => {
    const one = await fixture<HTMLElement>(html`<div>${renderExpiryChip([{ quantity: 2, expires: MARCH }], "pcs", "en", TODAY)}</div>`);
    const chip = one.querySelector(".expiry-chip")!;
    expect(chip.classList.contains("ok")).to.equal(true);
    expect(chip.querySelector(".expiry-more") === null).to.equal(true);
    expect(chip.getAttribute("title")).to.match(/^2 pcs until /);

    const two = await fixture<HTMLElement>(html`<div>${renderExpiryChip([{ quantity: 3, expires: JUNE }, { quantity: 2, expires: addDaysIso(TODAY, 5) }], "pcs", "en", TODAY)}</div>`);
    expect(two.querySelector(".expiry-chip")!.classList.contains("soon")).to.equal(true);
    expect(two.querySelector(".expiry-more")!.textContent).to.equal("+1");
    expect(two.querySelector(".expiry-chip")!.getAttribute("title")!.split("\n").length).to.equal(2);

    const gone = await fixture<HTMLElement>(html`<div>${renderExpiryChip([{ quantity: 1, expires: "2026-11-01" }], null, "en", TODAY)}</div>`);
    expect(gone.querySelector(".expiry-chip")!.classList.contains("expired")).to.equal(true);

    const none = await fixture<HTMLElement>(html`<div>${renderExpiryChip([], "pcs", "en", TODAY)}</div>`);
    expect(none.querySelector(".expiry-chip") === null, "stock without a date").to.equal(true);
  });
});

// ─── Bought ─────────────────────────────────────────────────────────────────

interface Sent { type: string; [key: string]: unknown }

async function bought(part: Partial<MaintenancePart>) {
  const sent: Sent[] = [];
  const hass = {
    language: "en",
    connection: {
      sendMessagePromise: async (msg: Sent) => {
        sent.push(msg);
        return { task_id: "t_buy", stock: 5, cost: null };
      },
    },
  };
  const el = await fixture<MsPartPurchase>(html`
    <ms-part-purchase form-only .hass=${hass as never} .entryId=${"e1"} .sparePart=${{ id: "wipes", unit: "pcs", ...part } as never}></ms-part-purchase>
  `);
  await el.updateComplete;
  return { el, sent };
}

const expiresField = (el: MsPartPurchase) => el.shadowRoot!.querySelector<HTMLElement & { value: string }>(".f.expires ms-date-field");
const addButton = (el: MsPartPurchase) => el.shadowRoot!.querySelector<HTMLButtonElement>('.add[data-add="expires"]');
/** The day it was bought: today unless asked for. */
const boughtOnField = async (el: MsPartPurchase) => {
  el.shadowRoot!.querySelector<HTMLButtonElement>('.add[data-add="date"]')?.click();
  await el.updateComplete;
  return el.shadowRoot!.querySelector<HTMLElement>(".f.bought-on ms-date-field")!;
};
const confirm = async (el: MsPartPurchase) => {
  el.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill.confirm")!.click();
  await new Promise((r) => setTimeout(r, 20));
  await el.updateComplete;
};
const pick = async (field: HTMLElement, value: string) => {
  field.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
  await (field.getRootNode() as ShadowRoot & { host: MsPartPurchase }).host.updateComplete;
};

describe("Bought: the date on the package (D#292)", () => {
  it("a part with a shelf life comes with its date, and books it", async () => {
    const { el, sent } = await bought({ shelf_life_days: 730 });
    expect(expiresField(el)!.value).to.equal(addDaysIso(haToday(), 730));
    expect(addButton(el) === null, "the field is there already").to.equal(true);
    await confirm(el);
    expect(sent[0].type).to.equal("maintenance_supporter/part/purchase");
    expect(sent[0].expires).to.equal(addDaysIso(haToday(), 730));
  });

  it("a receipt from last week moves the date the shelf life gave", async () => {
    const { el, sent } = await bought({ shelf_life_days: 30 });
    const lastWeek = addDaysIso(haToday(), -7);
    await pick(await boughtOnField(el), lastWeek);
    expect(expiresField(el)!.value).to.equal(addDaysIso(lastWeek, 30));
    await confirm(el);
    expect([sent[0].date, sent[0].expires]).to.deep.equal([lastWeek, addDaysIso(lastWeek, 30)]);
  });

  it("the date on the package beats the shelf life, and stays when the day bought changes", async () => {
    const { el, sent } = await bought({ shelf_life_days: 730 });
    await pick(expiresField(el)!, MARCH);
    await pick(await boughtOnField(el), addDaysIso(haToday(), -3));
    expect(expiresField(el)!.value, "typed, so it no longer follows").to.equal(MARCH);
    await confirm(el);
    expect(sent[0].expires).to.equal(MARCH);
  });

  it("a part without a shelf life is asked for a date only on request", async () => {
    const { el, sent } = await bought({});
    expect(expiresField(el) === null).to.equal(true);
    expect(addButton(el)!.textContent).to.contain("Add expiry date");
    await confirm(el);
    expect("expires" in sent[0], "nothing asked, nothing sent").to.equal(false);

    const again = await bought({});
    addButton(again.el)!.click();
    await again.el.updateComplete;
    await pick(expiresField(again.el)!, JUNE);
    await confirm(again.el);
    expect(again.sent[0].expires).to.equal(JUNE);
  });

  it("a cleared date is no date", async () => {
    const { el, sent } = await bought({});
    addButton(el)!.click();
    await el.updateComplete;
    await pick(expiresField(el)!, JUNE);
    await pick(expiresField(el)!, "");
    await confirm(el);
    expect("expires" in sent[0]).to.equal(false);
  });

  it("an emptied date on a part with a shelf life says so: no date, not the shelf life's", async () => {
    // Bug review 2026-12-05, U10-4: left out, the server dates the purchase
    // by the shelf life, and the form had shown no date.
    const { el, sent } = await bought({ shelf_life_days: 90 });
    expect(expiresField(el)!.value, "prefilled").to.equal(addDaysIso(haToday(), 90));
    await pick(expiresField(el)!, "");
    await confirm(el);
    expect(sent[0].expires).to.equal(null);
  });

  it("a date before the day it was bought is refused before anything is sent", async () => {
    const { el, sent } = await bought({});
    addButton(el)!.click();
    await el.updateComplete;
    await pick(expiresField(el)!, addDaysIso(haToday(), -1));
    await confirm(el);
    expect(sent.length).to.equal(0);
    expect(el.shadowRoot!.textContent).to.contain("before the day it was bought");
    await pick(expiresField(el)!, addDaysIso(haToday(), 10));
    await confirm(el);
    expect(sent.length).to.equal(1);
  });

  it("a reusable part has no such date", async () => {
    const { el, sent } = await bought({ reuse: "charge", shelf_life_days: 365 });
    expect(expiresField(el) === null).to.equal(true);
    expect(addButton(el) === null).to.equal(true);
    await confirm(el);
    expect("expires" in sent[0]).to.equal(false);
  });
});

// ─── a buy task's completion ───────────────────────────────────────────────

const buyTask = { id: "t_buy", name: "Buy: Antiseptic wipes", part_ref: { part_id: "wipes" } } as unknown as MaintenanceTask;
const kit = (part: Partial<MaintenancePart>): MaintenanceObjectResponse[] =>
  [{ entry_id: "e1", object: { name: "First-aid kit" }, tasks: [buyTask], parts: [{ id: "wipes", name: "Antiseptic wipes", unit: "pcs", stock: 0, is_low: true, ...part }] }] as unknown as MaintenanceObjectResponse[];

async function buyDialog(part: Partial<MaintenancePart>) {
  const sent: Sent[] = [];
  const el = await fixture<MaintenanceCompleteDialog>(html`<maintenance-complete-dialog></maintenance-complete-dialog>`);
  el.hass = { language: "en", locale: { language: "en" }, connection: { sendMessagePromise: async (msg: Sent) => { sent.push(msg); return { success: true, undo: true }; } } } as never;
  const args = buildCompleteDialogArgs({ entryId: "e1", taskId: "t_buy", taskName: buyTask.name, task: buyTask, objects: kit(part), lang: "en" });
  el.entryId = "e1";
  el.taskId = "t_buy";
  el.taskName = buyTask.name;
  el.lang = "en";
  el.restockDefault = args.restock_default ?? null;
  el.restockShelfLife = args.restock_shelf_life ?? null;
  el.restockDated = !!args.restock_dated;
  el.restockPackage = args.restock_package ?? "";
  el.restockPackageSize = args.restock_package_size ?? null;
  el.restockUnit = args.restock_unit ?? "";
  el.open();
  await el.updateComplete;
  return { el, sent, args };
}

const finish = async (el: MaintenanceCompleteDialog) => {
  await (el as unknown as { _complete(): Promise<void> })._complete();
};

describe("completing a buy task: the date on the package (D#292)", () => {
  it("every surface hands the part's shelf life to the dialog", async () => {
    const { args } = await buyDialog({ shelf_life_days: 730 });
    expect([args.restock_shelf_life, args.restock_dated]).to.deep.equal([730, true]);
    const reusable = await buyDialog({ reuse: "charge" });
    expect(reusable.args.restock_dated).to.equal(false);
    const plain = { id: "t2", name: "Descale" } as unknown as MaintenanceTask;
    const other = buildCompleteDialogArgs({ entryId: "e1", taskId: "t2", taskName: "Descale", task: plain, objects: kit({}), lang: "en" });
    expect([other.restock_shelf_life, other.restock_dated]).to.deep.equal([null, false]);
  });

  it("the date the shelf life gives is shown and sent", async () => {
    const { el, sent } = await buyDialog({ shelf_life_days: 730 });
    const field = el.shadowRoot!.querySelector<HTMLElement & { value: string }>(".restock-expires ms-date-field")!;
    expect(field.value).to.equal(addDaysIso(haToday(), 730));
    await finish(el);
    expect(sent[0].type).to.equal("maintenance_supporter/task/complete");
    expect(sent[0].restock_expires).to.equal(addDaysIso(haToday(), 730));
  });

  it("without a shelf life the date is asked for only on request", async () => {
    const { el, sent } = await buyDialog({});
    expect(el.shadowRoot!.querySelector(".restock-expires") === null).to.equal(true);
    const add = el.shadowRoot!.querySelector<HTMLButtonElement>(".restock-expires-add")!;
    expect(add.textContent).to.contain("Add expiry date");
    add.click();
    await el.updateComplete;
    el.shadowRoot!.querySelector(".restock-expires ms-date-field")!.dispatchEvent(new CustomEvent("value-changed", { detail: { value: JUNE } }));
    await el.updateComplete;
    await finish(el);
    expect(sent[0].restock_expires).to.equal(JUNE);
  });

  it("the date is the one-line field of Bought: month and year mean the end of that month", async () => {
    const { el, sent } = await buyDialog({ shelf_life_days: 730 });
    const field = el.shadowRoot!.querySelector<HTMLElement & { compact: boolean; monthEnd: boolean; updateComplete: Promise<unknown> }>(".restock-expires ms-date-field")!;
    await field.updateComplete;
    expect([field.compact, field.monthEnd]).to.deep.equal([true, true]);
    expect(field.shadowRoot!.querySelector("ha-selector") === null, "no tall picker in the dialog").to.equal(true);
    // a year that stays ahead of the day the test runs
    const year = new Date().getFullYear() + 2;
    const input = field.shadowRoot!.querySelector<HTMLInputElement>("input.typed")!;
    input.dispatchEvent(new Event("focus"));
    await field.updateComplete;
    input.value = `06/${year}`;
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("blur"));
    await el.updateComplete;
    await finish(el);
    expect(sent[0].restock_expires).to.equal(`${year}-06-30`);
  });

  it("a date typed wrong is not booked with the one that stood there", async () => {
    const { el, sent } = await buyDialog({ shelf_life_days: 730 });
    const field = el.shadowRoot!.querySelector<HTMLElement & { invalid: boolean; updateComplete: Promise<unknown> }>(".restock-expires ms-date-field")!;
    await field.updateComplete;
    const input = field.shadowRoot!.querySelector<HTMLInputElement>("input.typed")!;
    input.dispatchEvent(new Event("focus"));
    await field.updateComplete;
    input.value = "soon";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("blur"));
    await field.updateComplete;
    expect(field.invalid).to.equal(true);
    await finish(el);
    expect(sent.length, "nothing completed").to.equal(0);
    input.value = "";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("blur"));
    await el.updateComplete;
    await finish(el);
    expect(sent.length).to.equal(1);
    // U10-4: a part with a shelf life, the field emptied: "no date" is said,
    // or the server would date the purchase by the shelf life.
    expect(sent[0].restock_expires, "cleared: no date").to.equal(null);
  });

  it("without a shelf life and without a date nothing is said about one", async () => {
    const { el, sent } = await buyDialog({});
    await finish(el);
    expect("restock_expires" in sent[0]).to.equal(false);
  });

  it("a date before the day it was bought is refused before anything is sent", async () => {
    // Bug review 2026-12-05, U10-1: 03/26 for 03/27 was booked, and the
    // morning pass took the purchase off the stock again.
    const { el, sent } = await buyDialog({ shelf_life_days: 730 });
    const field = el.shadowRoot!.querySelector<HTMLElement>(".restock-expires ms-date-field")!;
    field.dispatchEvent(new CustomEvent("value-changed", { detail: { value: addDaysIso(haToday(), -1) } }));
    await el.updateComplete;
    await finish(el);
    await el.updateComplete;
    expect(sent.length).to.equal(0);
    expect(el.shadowRoot!.textContent).to.contain("before the day it was bought");
    field.dispatchEvent(new CustomEvent("value-changed", { detail: { value: haToday() } }));
    await el.updateComplete;
    await finish(el);
    expect(sent.length).to.equal(1);
    expect(sent[0].restock_expires).to.equal(haToday());
  });

  it("the day it was bought is the day of a back-dated completion", async () => {
    const { el, sent } = await buyDialog({ shelf_life_days: 730 });
    const boughtOn = addDaysIso(haToday(), -10);
    (el as unknown as { _completedAt: string })._completedAt = `${boughtOn}T09:00`;
    const field = el.shadowRoot!.querySelector<HTMLElement>(".restock-expires ms-date-field")!;
    field.dispatchEvent(new CustomEvent("value-changed", { detail: { value: addDaysIso(haToday(), -3) } }));
    await el.updateComplete;
    await finish(el);
    expect(sent.length, "after the purchase, before today: taken").to.equal(1);
    expect(sent[0].restock_expires).to.equal(addDaysIso(haToday(), -3));
  });

  it("says what the purchase adds to the stock, packages times their size", async () => {
    const boxes = await buyDialog({ unit: "kg", package_size: 2, restock_quantity: 3 });
    expect([boxes.args.restock_package_size, boxes.args.restock_unit]).to.deep.equal([2, "kg"]);
    const adds = () => boxes.el.shadowRoot!.querySelector(".restock-adds");
    expect(adds()!.textContent).to.equal("Adds 6 kg to the stock");
    const qty = boxes.el.shadowRoot!.querySelector<HTMLInputElement>(".restock-adds")!.parentElement!.querySelector<HTMLInputElement>("input")!;
    qty.value = "1.5";
    qty.dispatchEvent(new Event("input"));
    await boxes.el.updateComplete;
    expect(adds()!.textContent).to.equal("Adds 3 kg to the stock");
    qty.value = "";
    qty.dispatchEvent(new Event("input"));
    await boxes.el.updateComplete;
    expect(adds() === null, "no amount, nothing to say").to.equal(true);

    const single = await buyDialog({ restock_quantity: 4 });
    expect([single.args.restock_package_size, single.args.restock_unit]).to.deep.equal([null, "pcs"]);
    expect(single.el.shadowRoot!.querySelector(".restock-adds")!.textContent).to.equal("Adds 4 pcs to the stock");
    const plain = { id: "t2", name: "Descale" } as unknown as MaintenanceTask;
    const other = buildCompleteDialogArgs({ entryId: "e1", taskId: "t2", taskName: "Descale", task: plain, objects: kit({}), lang: "en" });
    expect([other.restock_package_size, other.restock_unit], "no buy task, nothing handed over").to.deep.equal([null, ""]);
  });

  it("a reusable part's buy task has no date to ask for", async () => {
    const { el, sent } = await buyDialog({ reuse: "charge", shelf_life_days: 100 });
    expect(el.shadowRoot!.querySelector(".restock-expires, .restock-expires-add") === null).to.equal(true);
    await finish(el);
    expect("restock_expires" in sent[0]).to.equal(false);
  });
});

// ─── the part form and the part row ────────────────────────────────────────

async function shelf(parts: MaintenancePart[]) {
  const sent: Sent[] = [];
  const hass = { language: "en", connection: { sendMessagePromise: async (msg: Sent) => { sent.push(msg); return { success: true }; } } };
  const el = await fixture<MaintenancePartsSection>(html`
    <maintenance-parts-section .hass=${hass as never} .entryId=${"e1"} .parts=${parts} .canWrite=${true} .currencySymbol=${"€"}></maintenance-parts-section>
  `);
  await el.updateComplete;
  return { el, sent };
}

describe("the parts shelf (D#292)", () => {
  const WIPES: MaintenancePart = {
    id: "wipes", name: "Antiseptic wipes", unit: "pcs", stock: 5, is_low: false, shelf_life_days: 730,
    batches: [{ quantity: 2, expires: MARCH }, { quantity: 3, expires: JUNE }],
  };
  const GLOVES: MaintenancePart = { id: "gloves", name: "Gloves", stock: 10, is_low: false, batches: [] };

  it("shows the next date beside the stock, and none for stock without one", async () => {
    const { el } = await shelf([WIPES, GLOVES]);
    const rows = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".part-row")];
    const chip = rows[0].querySelector(".expiry-chip")!;
    expect(chip, "the wipes").to.exist;
    expect(chip.querySelector(".expiry-more")!.textContent).to.equal("+1");
    expect(rows[1].querySelector(".expiry-chip") === null, "the gloves").to.equal(true);
  });

  it("says which task will find too little of it still good", async () => {
    const epoxy: MaintenancePart = {
      id: "epoxy", name: "Epoxy", unit: "tube", stock: 1, is_low: false, batches: [{ quantity: 1, expires: MARCH }],
      short_for: [{ task_id: "t1", task_name: "Seal the hull", due: "2027-03-20", needed: 1, usable: 0 }],
    };
    const { el } = await shelf([epoxy, GLOVES]);
    const rows = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".part-row")];
    const hint = rows[0].querySelector(".part-short-for")!;
    expect(hint.textContent!.replace(/\s+/g, " ").trim()).to.match(/^Only 0 tube of the 1 tube needed will still be good when “Seal the hull” is due on /);
    expect(rows[1].querySelector(".part-short-for") === null).to.equal(true);
  });

  it("the form has the shelf life, and saves it", async () => {
    const { el, sent } = await shelf([WIPES]);
    (el as unknown as { _openEdit(p: MaintenancePart): void })._openEdit(WIPES);
    await el.updateComplete;
    const form = el.shadowRoot!.querySelector(".part-form")!;
    expect(form.textContent).to.contain("Shelf life (days)");
    expect(form.textContent).to.contain("use takes what expires first");
    const editing = (el as unknown as { _editing: Record<string, string> })._editing;
    expect(editing.shelf_life_days).to.equal("730");
    (el as unknown as { _editing: Record<string, string> })._editing = { ...editing, shelf_life_days: "365" };
    await (el as unknown as { _save(): Promise<void> })._save();
    const update = sent.find((m) => m.type === "maintenance_supporter/part/update")!;
    expect(update.shelf_life_days).to.equal(365);
  });

  it("a reusable part has no shelf life to set, and saves none", async () => {
    const cell: MaintenancePart = { id: "aa", name: "AA cells", stock: 4, is_low: false, reuse: "charge", shelf_life_days: null };
    const { el, sent } = await shelf([cell]);
    (el as unknown as { _openEdit(p: MaintenancePart): void })._openEdit(cell);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".part-form")!.textContent).to.not.contain("Shelf life (days)");
    await (el as unknown as { _save(): Promise<void> })._save();
    expect(sent.find((m) => m.type === "maintenance_supporter/part/update")!.shelf_life_days).to.equal(null);
  });
});
