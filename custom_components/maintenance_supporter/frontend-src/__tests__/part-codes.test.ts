/**
 * #294: a part's barcodes, and a purchase found by one.
 *
 * "If a phone could be used to scan the UPC symbol of a product and search
 * for that item, she would only have to add the number purchased. There may
 * need to be additional UPC symbols available for a part, different brands
 * she may buy."
 *
 * The find field of All parts takes a name or a barcode (typed, pasted, or
 * sent by a handheld scanner, which types the digits and presses Enter).
 * tests/test_part_codes.py reads the same vectors for helpers/parts.py.
 */

import { expect } from "@open-wc/testing";
import { altGtinsList, altGtinsText, cleanGtin, gtinKey, partCodeKeys, searchParts } from "../helpers/part-codes.js";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";
import vectors from "./fixtures/part-code-vectors.json";

interface Vector { note: string; raw: string; code: string | null; key: string | null }

describe("a barcode, the shared vectors (#294)", () => {
  it("gives every expected value", () => {
    const all = vectors.codes as Vector[];
    expect(all.length).to.be.greaterThan(10);
    for (const v of all) {
      const code = cleanGtin(v.raw);
      expect(code, v.note).to.equal(v.code);
      expect(code === null ? null : gtinKey(code), v.note).to.equal(v.key);
    }
  });
});

interface Sample { name: string; object: string; gtin: string | null; alt_gtins: string[] | null; mpn: string; place: string }

const PODS: Sample = { name: "Dishwasher pods", object: "Dishwasher", gtin: "4006381333931", alt_gtins: ["036000291452"], mpn: "POD-60", place: "Pantry" };
const OIL: Sample = { name: "Oil filter", object: "Car", gtin: null, alt_gtins: null, mpn: "W 712/95", place: "Garage shelf" };
const SALT: Sample = { name: "Dishwasher salt", object: "Dishwasher", gtin: "5012345678900", alt_gtins: [], mpn: "", place: "Pantry" };
const PARTS = [PODS, OIL, SALT];
const texts = (row: Sample) => [row.name, row.object, row.mpn, row.place];

describe("finding a part (#294)", () => {
  it("a part answers to its GTIN and its further barcodes, each once", () => {
    expect(partCodeKeys(PODS)).to.deep.equal(["04006381333931", "00036000291452"]);
    expect(partCodeKeys({ gtin: "036000291452", alt_gtins: ["0036000291452"] }), "one product in two lengths").to.deep.equal(["00036000291452"]);
    expect(partCodeKeys(OIL)).to.deep.equal([]);
  });

  it("a barcode finds the part that carries it, by any of its codes", () => {
    expect(searchParts(PARTS, "4006381333931", texts)).to.deep.equal({ rows: [PODS], code: "4006381333931" });
    expect(searchParts(PARTS, "036000291452", texts).rows, "the other brand").to.deep.equal([PODS]);
    expect(searchParts(PARTS, "0036000291452", texts).rows, "as a scanner reads the UPC in EAN-13 form").to.deep.equal([PODS]);
    expect(searchParts(PARTS, " 5012345 678900 ", texts).rows).to.deep.equal([SALT]);
  });

  it("a barcode nobody carries finds nothing, and says it was one", () => {
    expect(searchParts(PARTS, "96385074", texts)).to.deep.equal({ rows: [], code: "96385074" });
  });

  it("any other text is words that must all occur", () => {
    expect(searchParts(PARTS, "dishwasher", texts).rows).to.deep.equal([PODS, SALT]);
    expect(searchParts(PARTS, "dish salt", texts).rows).to.deep.equal([SALT]);
    expect(searchParts(PARTS, "GARAGE", texts).rows).to.deep.equal([OIL]);
    expect(searchParts(PARTS, "w 712", texts).rows, "a part number").to.deep.equal([OIL]);
    expect(searchParts(PARTS, "400638", texts).rows, "the first digits of a barcode").to.deep.equal([PODS]);
    expect(searchParts(PARTS, "nothing", texts)).to.deep.equal({ rows: [], code: null });
    expect(searchParts(PARTS, "  ", texts).rows.length, "an empty field shows all").to.equal(3);
  });

  it("the form's list of further barcodes, there and back", () => {
    expect(altGtinsText(["036000291452", "5012345678900"])).to.equal("036000291452, 5012345678900");
    expect(altGtinsText(null)).to.equal("");
    expect(altGtinsList("036000291452, 5 012345 678900;\n96385074 ,")).to.deep.equal(["036000291452", "5 012345 678900", "96385074"]);
    expect(altGtinsList("  ")).to.deep.equal([]);
  });
});

// ─── the All parts view ─────────────────────────────────────────────────────

interface Row { part_id: string; entry_id: string; alt_gtins: string[]; [field: string]: unknown }

const ROWS: Row[] = [
  {
    part_id: "p1", entry_id: "e1", object_name: "Dishwasher", name: "Dishwasher pods", unit: "box", cost: 9.99,
    storage_location: "Pantry", vendor: "Finish", mpn: null, gtin: "4006381333931", alt_gtins: ["036000291452"],
    reorder_threshold: 1, restock_quantity: 2, stock: 1, low: true, consumers: [],
  },
  {
    part_id: "p2", entry_id: "e2", object_name: "Car", name: "Oil filter", unit: null, cost: null,
    storage_location: "Garage shelf", vendor: null, mpn: "W 712/95", gtin: null, alt_gtins: [],
    reorder_threshold: null, stock: 3, low: false, consumers: [],
  },
];

interface Sent { type: string; [key: string]: unknown }

async function allParts(opts: { admin?: boolean; search?: string; sent?: Sent[]; narrow?: boolean } = {}) {
  const sent = opts.sent ?? [];
  let rows = ROWS;
  const handlers = {
    "maintenance_supporter/parts/overview": () => ({ parts: rows, count: rows.length }),
    "maintenance_supporter/part/update": (msg: Sent) => {
      sent.push(msg);
      rows = rows.map((r) => (r.part_id === msg.part_id ? { ...r, alt_gtins: msg.alt_gtins as string[] } : r));
      return { success: true };
    },
    "maintenance_supporter/part/purchase": (msg: Sent) => {
      sent.push(msg);
      return { task_id: "buy1", stock: 5, cost: null };
    },
  };
  if (opts.search !== undefined) history.replaceState(null, "", `${location.pathname}${opts.search}`);
  const { el } = await mountPanel([obj("e1", [task()]), obj("e2", [task()])], handlers, opts.admin === false ? { user: { id: "u2", is_admin: false } } : undefined);
  // the table of a wide panel, unless a test asks for the list of a narrow one
  (el as any).tight = false;
  (el as any).narrow = opts.narrow === true;
  const settle = async () => {
    await (el as any).updateComplete;
    await new Promise((r) => setTimeout(r, 30));
    await (el as any).updateComplete;
  };
  return { el, sent, settle };
}

const field = (el: HTMLElement) => sr(el).querySelector<HTMLInputElement>(".parts-find-input")!;
const names = (el: HTMLElement) => [...sr(el).querySelectorAll(".all-parts-table tbody tr .objects-table-name")].map((n) => n.textContent!.trim());
/** The parts whose Bought form is open: its row stands below the part. */
const boughtOpen = (el: HTMLElement) =>
  [...sr(el).querySelectorAll<HTMLElement>(".ap-form-row")].filter((r) => r.querySelector("ms-part-purchase[form-only]")).map((r) => r.dataset.formFor);

async function type(el: HTMLElement, text: string, settle: () => Promise<void>, enter = false): Promise<void> {
  const input = field(el);
  input.value = text;
  input.dispatchEvent(new Event("input"));
  await settle();
  if (enter) {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await settle();
  }
}

describe("All parts: find by name or barcode (#294)", () => {
  beforeEach(() => resetTaskSeq());
  afterEach(() => history.replaceState(null, "", location.pathname));

  it("the field filters the table as it is typed into", async () => {
    const { el, settle } = await allParts();
    (el as any)._showAllParts();
    await settle();
    expect(names(el)).to.deep.equal(["Dishwasher pods", "Oil filter"]);
    await type(el, "garage", settle);
    expect(names(el)).to.deep.equal(["Oil filter"]);
    await type(el, "toaster", settle);
    expect(names(el)).to.deep.equal([]);
    expect(sr(el).querySelector(".empty-state")!.textContent).to.contain("No part matches");
    expect(sr(el).querySelector(".parts-code-unknown") === null, "a word is no barcode").to.equal(true);
  });

  it("a scanned barcode and Enter open that part's Bought, the amount ready to type", async () => {
    const { el, settle, sent } = await allParts();
    (el as any)._showAllParts();
    await settle();
    // the other brand's code, as a handheld scanner sends it
    await type(el, "036000291452", settle, true);
    expect(names(el)).to.deep.equal(["Dishwasher pods"]);
    expect(boughtOpen(el)).to.deep.equal(["e1|p1"]);
    const pill = sr(el).querySelector<HTMLElement>(".ap-form-row ms-part-purchase[form-only]")!;
    const qty = pill.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!;
    expect(qty.value, "what one purchase usually buys").to.equal("2");
    expect(pill.shadowRoot!.activeElement === qty, "selected: the number bought is all that is typed").to.equal(true);
    qty.value = "3";
    qty.dispatchEvent(new Event("input"));
    qty.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true, cancelable: true }));
    await settle();
    const purchase = sent.find((m) => m.type === "maintenance_supporter/part/purchase")!;
    expect([purchase.entry_id, purchase.part_id, purchase.quantity]).to.deep.equal(["e1", "p1", 3]);
    // ready for the next one
    expect(field(el).value).to.equal("");
    expect(names(el)).to.deep.equal(["Dishwasher pods", "Oil filter"]);
  });

  it("Enter on a name opens nothing: that is a search, not a purchase", async () => {
    const { el, settle } = await allParts();
    (el as any)._showAllParts();
    await settle();
    await type(el, "oil", settle, true);
    expect(names(el)).to.deep.equal(["Oil filter"]);
    expect(boughtOpen(el)).to.deep.equal([]);
  });

  it("an unknown barcode is added to a part, then goes on to its Bought", async () => {
    const { el, settle, sent } = await allParts();
    (el as any)._showAllParts();
    await settle();
    await type(el, "5012345678900", settle, true);
    const box = sr(el).querySelector(".parts-code-unknown")!;
    expect(box.querySelector(".parts-code-unknown-text")!.textContent).to.equal("No part has the barcode 5012345678900.");
    expect(names(el)).to.deep.equal([]);
    // a notice, and below it where to add the barcode
    const select = box.querySelector<HTMLSelectElement>(".parts-code-add-row .parts-code-target")!;
    expect(box.querySelector(".parts-code-add-row .parts-code-add")).to.exist;
    expect([...select.options].map((o) => o.textContent!.trim())).to.deep.equal(["Which part is it?", "Dishwasher pods · Dishwasher", "Oil filter · Car"]);
    const add = box.querySelector<HTMLElement & { disabled: boolean }>(".parts-code-add")!;
    expect(add.disabled, "nothing chosen yet").to.equal(true);
    select.value = "e1|p1";
    select.dispatchEvent(new Event("change"));
    await settle();
    (sr(el).querySelector(".parts-code-add") as HTMLElement).click();
    await settle();
    await settle();
    const update = sent.find((m) => m.type === "maintenance_supporter/part/update")!;
    expect(update.entry_id).to.equal("e1");
    expect(update.part_id).to.equal("p1");
    expect(update.name, "the command wants the name").to.equal("Dishwasher pods");
    expect(update.alt_gtins, "added to the ones it had").to.deep.equal(["036000291452", "5012345678900"]);
    expect(sr(el).querySelector(".parts-code-unknown") === null).to.equal(true);
    expect(names(el)).to.deep.equal(["Dishwasher pods"]);
    expect(boughtOpen(el)).to.deep.equal(["e1|p1"]);
  });

  it("a member who may not edit parts reads that the barcode is unknown, and no more", async () => {
    const { el, settle } = await allParts({ admin: false });
    (el as any)._showAllParts();
    await settle();
    await type(el, "5012345678900", settle, true);
    const box = sr(el).querySelector(".parts-code-unknown")!;
    expect(box.textContent).to.contain("No part has the barcode 5012345678900");
    expect(box.querySelector(".parts-code-target") === null).to.equal(true);
    expect(box.querySelector(".parts-code-add") === null).to.equal(true);
    // a known one is found, but there is no Bought for them to open
    await type(el, "4006381333931", settle, true);
    expect(names(el)).to.deep.equal(["Dishwasher pods"]);
    expect(sr(el).querySelectorAll("ms-part-purchase").length).to.equal(0);
  });

  it("on a narrow panel the scanned barcode opens the form in the list, below its part", async () => {
    const { el, settle, sent } = await allParts({ narrow: true });
    (el as any)._showAllParts();
    await settle();
    expect(sr(el).querySelector(".all-parts-table") === null, "no table to scroll sideways").to.equal(true);
    await type(el, "036000291452", settle, true);
    const list = sr(el).querySelector<HTMLElement & { updateComplete: Promise<unknown> }>("maintenance-parts-list.all-parts-list")!;
    await list.updateComplete;
    await settle();
    const rows = [...list.shadowRoot!.querySelectorAll<HTMLElement>(".row")];
    expect(rows.map((r) => r.dataset.part)).to.deep.equal(["e1|p1"]);
    const form = rows[0].querySelector<HTMLElement & { updateComplete: Promise<unknown> }>(".form ms-part-purchase[form-only]")!;
    await form.updateComplete;
    const qty = form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!;
    expect(qty.value).to.equal("2");
    qty.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true, cancelable: true }));
    await settle();
    await settle();
    expect(sent.some((m) => m.type === "maintenance_supporter/part/purchase")).to.equal(true);
    expect(field(el).value, "ready for the next one").to.equal("");
  });

  it("?code= opens All parts with the barcode looked up", async () => {
    const { el, settle } = await allParts({ search: "?code=4006381333931" });
    await settle();
    await settle();
    expect((el as any)._view).to.equal("all_parts");
    expect(field(el).value).to.equal("4006381333931");
    expect(names(el)).to.deep.equal(["Dishwasher pods"]);
    expect(boughtOpen(el)).to.deep.equal(["e1|p1"]);
    expect(location.search, "one look-up per link").to.equal("");
  });
});
