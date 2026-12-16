/**
 * The life cycle of a part on an object's parts shelf, as one way of working.
 *
 * Every action of a part opens its form in the same place, below the part's
 * actions, and what opened it stays where it is, marked:
 *   - Use, Bought…, Ordered…, Dispose and Adjust stock share that place: one
 *     form at a time, the same action closes it, another replaces it
 *   - Adjust stock no longer turns one of the row's icons into a field
 *     without a name: it asks for a change, up or down, and says what the
 *     stock will be
 *   - a refusal is said in the form that caused it and leaves it open
 *   - Cancel and Escape give the focus back to what opened the form
 *   - the edit form opens at the part it edits, a new part's at the top; its
 *     fields stand in three groups, each control the same height
 *   - the object page moving on closes whatever is open
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/parts-section";
import type { MaintenancePartsSection } from "../components/parts-section";
import type { MaintenancePart } from "../types";

const WIPES: MaintenancePart = { id: "p_wipes", name: "Antiseptic wipes", unit: "pcs", stock: 5, reorder_threshold: 2, restock_quantity: 2, cost: 4.5, is_low: false };
const CELLS: MaintenancePart = { id: "p_cells", name: "AA Eneloop", stock: 4, restoring: 2, reuse: "charge", is_low: false };
const SALT: MaintenancePart = { id: "p_salt", name: "Dishwasher salt", unit: "kg", package_size: 2, restock_quantity: 3, stock: 4, is_low: false };
const SEAL: MaintenancePart = { id: "p_seal", name: "Brew group seal", is_low: false };

type El = HTMLElement & { updateComplete: Promise<unknown> };
type Sent = Record<string, unknown>;

async function mount(opts: { reply?: (msg: Sent) => unknown; moveTargets?: boolean } = {}) {
  const sent: Sent[] = [];
  const hass = {
    language: "en",
    connection: {
      sendMessagePromise: async (msg: Sent) => {
        sent.push(msg);
        if (opts.reply) return opts.reply(msg);
        if (msg.type === "maintenance_supporter/part/restock") return { stock: 7 };
        if (msg.type === "maintenance_supporter/part/order") return { on_order: { quantity: msg.quantity, expected: msg.expected_date ?? null } };
        return { success: true, part_id: "p_new" };
      },
    },
  };
  const el = await fixture<MaintenancePartsSection>(html`
    <maintenance-parts-section
      .hass=${hass as never}
      .entryId=${"e1"}
      .parts=${[WIPES, CELLS, SALT, SEAL].map((p) => ({ ...p }))}
      .canWrite=${true}
      .currencySymbol=${"€"}
      .moveTargets=${opts.moveTargets ? [{ entry_id: "e2", name: "Car" }] : []}
    ></maintenance-parts-section>
  `);
  await el.updateComplete;
  return { el, sent };
}

const root = (el: MaintenancePartsSection) => el.shadowRoot!;
const rowOf = (el: MaintenancePartsSection, name: string) =>
  [...root(el).querySelectorAll<HTMLElement>(".part-row")].find((r) => r.textContent!.includes(name))!;
const formOf = (row: HTMLElement) => row.querySelector<El>(".part-do-form > *");
const settle = async (el: El) => { await new Promise((r) => setTimeout(r, 20)); await el.updateComplete; };
const adjustButton = (row: HTMLElement) => row.querySelector<HTMLElement>('[data-form-trigger$="|adjust"]')!;

async function open(el: MaintenancePartsSection, row: HTMLElement, trigger: HTMLElement): Promise<El> {
  trigger.click();
  await el.updateComplete;
  const form = formOf(row)!;
  await form.updateComplete;
  return form;
}

async function type(form: El, value: string) {
  const input = form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!;
  input.value = value;
  input.dispatchEvent(new Event("input"));
  await form.updateComplete;
}

describe("the shelf has one place for a part's forms", () => {
  it("Use, Bought, Ordered, Dispose and Adjust stock open there, one at a time", async () => {
    const { el } = await mount();
    const row = rowOf(el, "AA Eneloop");
    const triggers: Array<[string, HTMLElement, string]> = [
      ["use", row.querySelector<HTMLElement>(".part-do ms-part-use")!.shadowRoot!.querySelector<HTMLElement>(".use-pill")!, "ms-part-use"],
      ["buy", row.querySelector<HTMLElement>(".part-do ms-part-purchase")!.shadowRoot!.querySelector<HTMLElement>(".buy-pill")!, "ms-part-purchase"],
      ["order", row.querySelector<HTMLElement>(".part-do .order-open")!, "ms-part-quick-form"],
      ["dispose", row.querySelector<HTMLElement>(".part-waiting .dispose")!, "ms-part-quick-form"],
      ["adjust", adjustButton(row), "ms-part-quick-form"],
    ];
    for (const [kind, trigger, tag] of triggers) {
      const form = await open(el, row, trigger);
      expect(root(el).querySelectorAll(".part-do-form").length, `${kind}: one form`).to.equal(1);
      expect(form.tagName.toLowerCase(), kind).to.equal(tag);
      if (tag === "ms-part-quick-form") expect(form.dataset.kind).to.equal(kind);
      expect(row.classList.contains("form-open"), `${kind}: the row makes room`).to.equal(true);
    }
    // the last one's own trigger closes it
    adjustButton(row).click();
    await el.updateComplete;
    expect(root(el).querySelector(".part-do-form") === null).to.equal(true);
    expect(row.classList.contains("form-open")).to.equal(false);
  });

  it("no action turns into a field inside the row any more", async () => {
    const { el } = await mount();
    const row = rowOf(el, "Antiseptic wipes");
    const before = [...row.querySelectorAll("ha-icon-button")].length;
    await open(el, row, adjustButton(row));
    expect([...row.querySelectorAll("ha-icon-button")].length, "the row keeps its four icons").to.equal(before);
    expect(row.querySelector(":scope > input") === null, "no field among them").to.equal(true);
    expect(adjustButton(row).classList.contains("docs-open"), "the icon is marked instead").to.equal(true);
    row.querySelector<HTMLElement>(".part-do .order-open")!.click();
    await el.updateComplete;
    expect(row.querySelector(".part-do .order-open") !== null, "Ordered… stays in its line").to.equal(true);
    expect(row.querySelector(".part-do ms-date-field") === null, "and no date field stands in it").to.equal(true);
  });
});

describe("Adjust stock says what it does", () => {
  it("asks for a change, up or down, and shows the stock it gives", async () => {
    const { el, sent } = await mount();
    const row = rowOf(el, "Antiseptic wipes");
    const form = await open(el, row, adjustButton(row));
    const sr = form.shadowRoot!;
    expect(sr.querySelector(".f.amount > span")!.textContent).to.equal("Change by (+ or −)");
    expect(sr.querySelector<HTMLInputElement>("input.qty")!.value, "one restock").to.equal("2");
    expect(sr.querySelector(".unit")!.textContent).to.equal("pcs");
    expect(sr.querySelector(".preview")!.textContent).to.equal("New stock: 7 pcs");
    expect([...sr.querySelectorAll<HTMLElement>(".actions ha-button")].map((b) => b.textContent!.trim())).to.deep.equal(["Cancel", "Adjust stock"]);

    await type(form, "-1.5");
    expect(sr.querySelector(".preview")!.textContent, "down as well, fractions too").to.equal("New stock: 3.5 pcs");
    await type(form, "0");
    expect(sr.querySelector(".preview") === null, "no change, nothing to show").to.equal(true);
    sr.querySelector<HTMLButtonElement>(".part-pill.confirm")!.click();
    await form.updateComplete;
    expect(sr.querySelector("input.qty")!.classList.contains("invalid"), "zero is no change").to.equal(true);
    expect(sent.length).to.equal(0);

    await type(form, "2");
    sr.querySelector<HTMLInputElement>("input.qty")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    await settle(el);
    expect(sent).to.deep.equal([{ type: "maintenance_supporter/part/restock", entry_id: "e1", part_id: "p_wipes", delta: 2 }]);
    expect(formOf(row) === null, "booked and closed").to.equal(true);
    expect(row.querySelector(".stock-badge")!.textContent, "the server's count").to.contain("7");
  });

  it("a minus sign being typed stays in the field", async () => {
    // While a number field holds "-" or "1." it reports the value "". The
    // form stored that and wrote it back, which emptied the field: "-1"
    // arrived as "1" (found by typing it in the live life cycle).
    const { el } = await mount();
    const row = rowOf(el, "Antiseptic wipes");
    const form = await open(el, row, adjustButton(row));
    const input = form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!;
    const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
    let writes = 0;
    Object.defineProperty(input, "value", {
      configurable: true,
      get() { return native.get!.call(this); },
      set(v: string) { writes++; native.set!.call(this, v); },
    });
    // the browser's state after "-" was typed over the selected "2"
    native.set!.call(input, "");
    input.dispatchEvent(new Event("input"));
    await form.updateComplete;
    await new Promise((r) => setTimeout(r, 20));
    expect(writes, "the form does not write into the field while it is typed in").to.equal(0);
    native.set!.call(input, "-1");
    input.dispatchEvent(new Event("input"));
    await form.updateComplete;
    expect(writes).to.equal(0);
    expect(form.shadowRoot!.querySelector(".preview")!.textContent).to.equal("New stock: 4 pcs");
  });

  it("starts a count for a part that had none", async () => {
    const { el } = await mount();
    const row = rowOf(el, "Brew group seal");
    const form = await open(el, row, adjustButton(row));
    expect(form.shadowRoot!.querySelector(".preview")!.textContent).to.equal("New stock: 1");
  });

  it("one restock of a part bought in packages is its packages times their size", async () => {
    const { el } = await mount();
    const row = rowOf(el, "Dishwasher salt");
    const form = await open(el, row, adjustButton(row));
    expect(form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!.value, "3 packages of 2 kg").to.equal("6");
    expect(form.shadowRoot!.querySelector(".preview")!.textContent).to.equal("New stock: 10 kg");
  });
});

describe("Ordered: an amount and a day, with their names", () => {
  it("packages for a part bought in packages; the day is optional", async () => {
    const { el, sent } = await mount();
    const row = rowOf(el, "Dishwasher salt");
    const form = await open(el, row, row.querySelector<HTMLElement>(".part-do .order-open")!);
    const sr = form.shadowRoot!;
    expect(sr.querySelector(".f.amount > span")!.textContent).to.equal("Packages of 2 kg");
    expect(sr.querySelector<HTMLInputElement>("input.qty")!.value).to.equal("3");
    expect(sr.querySelector(".hint")!.textContent).to.contain("the buy reminder waits");
    expect([...sr.querySelectorAll<HTMLElement>(".actions ha-button")].map((b) => b.textContent!.trim())).to.deep.equal(["Cancel", "Record order"]);
    sr.querySelector<HTMLButtonElement>(".part-pill.confirm")!.click();
    await settle(el);
    expect(sent).to.deep.equal([{ type: "maintenance_supporter/part/order", entry_id: "e1", part_id: "p_salt", quantity: 3 }]);
    expect(formOf(rowOf(el, "Dishwasher salt")) === null).to.equal(true);
    expect(rowOf(el, "Dishwasher salt").querySelector(".order-badge")!.textContent).to.contain("On order: 3");
  });
});

describe("a refusal, Cancel and Escape", () => {
  it("a refusal is said in the form and leaves it open", async () => {
    const { el } = await mount({
      reply: (msg) => {
        if (msg.type === "maintenance_supporter/part/restock") throw { code: "invalid_input", message: "The stock cannot go below zero" };
        return {};
      },
    });
    const row = rowOf(el, "Antiseptic wipes");
    const form = await open(el, row, adjustButton(row));
    await type(form, "-9");
    form.shadowRoot!.querySelector<HTMLButtonElement>(".part-pill.confirm")!.click();
    await settle(el);
    await form.updateComplete;
    expect(formOf(row) === form, "still open, what was typed kept").to.equal(true);
    expect(form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!.value).to.equal("-9");
    expect(form.shadowRoot!.textContent, "the reason, where it happened").to.contain("cannot go below zero");
    expect(root(el).querySelector(":scope > .error, :scope > ha-alert") === null, "and not a second time above the list").to.equal(true);
  });

  for (const [kind, how] of [["adjust", "Cancel"], ["order", "Escape"], ["dispose", "Cancel"]] as const) {
    it(`${how} closes ${kind} without booking, and the focus is back on what opened it`, async () => {
      const { el, sent } = await mount();
      const row = rowOf(el, "AA Eneloop");
      const trigger = kind === "adjust" ? adjustButton(row) : row.querySelector<HTMLElement>(kind === "order" ? ".order-open" : ".part-waiting .dispose")!;
      const form = await open(el, row, trigger);
      if (how === "Cancel") form.shadowRoot!.querySelector<HTMLButtonElement>(".part-pill.cancel")!.click();
      else form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
      await settle(el);
      expect(formOf(row) === null).to.equal(true);
      expect(sent.length).to.equal(0);
      // ha-icon-button is no element in this page: a button can be asked
      if (trigger.tagName === "BUTTON") expect(root(el).activeElement === trigger, "focus on the trigger").to.equal(true);
    });
  }
});

describe("a booking that comes back late", () => {
  it("closes its own form only: another one opened meanwhile stays", async () => {
    // Found live: Bought booked on one part, Use opened on the next, and the
    // Use form vanished when the purchase came back.
    let release!: (value: unknown) => void;
    const gate = new Promise((r) => { release = r; });
    const { el, sent } = await mount({ reply: (msg) => (msg.type === "maintenance_supporter/part/restock" ? gate : {}) });
    const first = rowOf(el, "Antiseptic wipes");
    const adjust = await open(el, first, adjustButton(first));
    adjust.shadowRoot!.querySelector<HTMLButtonElement>(".part-pill.confirm")!.click();
    await adjust.updateComplete;
    expect(sent.length, "the booking is on its way").to.equal(1);

    // meanwhile: Use on another part
    const second = rowOf(el, "AA Eneloop");
    second.querySelector<HTMLElement>(".part-do ms-part-use")!.shadowRoot!.querySelector<HTMLElement>(".use-pill")!.click();
    await el.updateComplete;
    expect(formOf(second) !== null, "the other form is open").to.equal(true);

    release({ stock: 7 });
    await settle(el);
    await settle(el);
    expect(formOf(rowOf(el, "AA Eneloop")) !== null, "and still is when the booking comes back").to.equal(true);
    expect(rowOf(el, "Antiseptic wipes").querySelector(".stock-badge")!.textContent, "the booking itself arrived").to.contain("7");
  });
});

describe("the edit form", () => {
  const priv = (el: MaintenancePartsSection) => el as unknown as { _openEdit(p: MaintenancePart): void; _openAdd(): void; _formFor: unknown };

  it("opens at the part it edits, a new part's at the top", async () => {
    const { el } = await mount();
    priv(el)._openEdit(el.parts[2]);
    await el.updateComplete;
    const form = root(el).querySelector<HTMLElement>(".part-form")!;
    expect(form.parentElement!.classList.contains("part-edit"), "in the part's own block").to.equal(true);
    expect(form.parentElement!.previousElementSibling === rowOf(el, "Dishwasher salt"), "right below its row").to.equal(true);
    expect(root(el).querySelectorAll(".part-form").length).to.equal(1);

    priv(el)._openAdd();
    await el.updateComplete;
    const added = root(el).querySelector<HTMLElement>(".part-form")!;
    expect(added.parentNode === root(el), "no part to stand at: straight in the section").to.equal(true);
    expect((added.compareDocumentPosition(rowOf(el, "Antiseptic wipes")) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0, "above the list").to.equal(true);
    expect(root(el).querySelectorAll(".part-form").length, "the edited part's form gave way").to.equal(1);
  });

  it("the name is ready to type, and an open small form gives way", async () => {
    const { el } = await mount();
    const row = rowOf(el, "Antiseptic wipes");
    await open(el, row, adjustButton(row));
    priv(el)._openEdit(el.parts[0]);
    await settle(el);
    expect(priv(el)._formFor, "one thing at a time").to.equal(null);
    const first = root(el).querySelector<HTMLInputElement>(".part-form input")!;
    expect(first.value).to.equal("Antiseptic wipes");
    expect(root(el).activeElement === first, "the name has the focus").to.equal(true);
  });

  it("three groups: what it is, what is in stock, how it is bought", async () => {
    const { el } = await mount({ moveTargets: true });
    priv(el)._openEdit(el.parts[0]);
    await el.updateComplete;
    const groups = [...root(el).querySelectorAll<HTMLElement>(".part-form .form-group")];
    expect(groups.map((g) => g.querySelector(".form-group-title")?.textContent ?? "")).to.deep.equal(["The part", "In stock", "Buying", ""]);
    const labels = (g: HTMLElement) => [...g.querySelectorAll<HTMLElement>(".form-field > span")].map((s) => s.textContent!.trim());
    expect(labels(groups[0])).to.deep.equal(["Name", "Manufacturer", "MPN", "GTIN / EAN", "Further barcodes", "Storage location", "Product URL"]);
    expect(labels(groups[1])).to.deep.equal(["Stock", "Unit", "Reorder at", "After use", "Shelf life (days)"]);
    expect(labels(groups[2])).to.deep.equal(["Unit price", "Package size (units)", "Restock quantity", "Auto-create buy task when low", "Counts as spending"]);
    expect(labels(groups[3])).to.deep.equal(["Notes"]);
    expect(root(el).querySelector(".part-form .part-move .move-select") !== null, "moving the part, below them").to.equal(true);
  });

  it("every field and list of the form has the same height", async () => {
    const { el } = await mount({ moveTargets: true });
    priv(el)._openEdit(el.parts[0]);
    await el.updateComplete;
    const controls = [...root(el).querySelectorAll<HTMLElement>('.part-form input[type="text"], .part-form input[type="number"], .part-form select')];
    expect(controls.length).to.be.greaterThan(12);
    const heights = new Set(controls.map((c) => Math.round(c.getBoundingClientRect().height)));
    expect([...heights], "one height").to.deep.equal([36]);
  });

  it("a refused save is said in the form", async () => {
    const { el } = await mount({ reply: () => { throw { code: "invalid_input", message: "A part with this name exists" }; } });
    priv(el)._openEdit(el.parts[3]);
    await el.updateComplete;
    [...root(el).querySelectorAll<HTMLElement>(".part-form .form-actions ha-button")].at(-1)!.click();
    await settle(el);
    const form = root(el).querySelector(".part-form")!;
    expect(form !== null, "still open").to.equal(true);
    expect(form.textContent).to.contain("A part with this name exists");
    expect([...root(el).children].some((c) => !c.classList.contains("part-edit") && c !== form && c.textContent!.includes("A part with this name exists") && !c.contains(form)),
      "not a second time above the list").to.equal(false);
  });
});

describe("the object page moving on", () => {
  it("closes an open small form with the edit form", async () => {
    const { el, sent } = await mount();
    const row = rowOf(el, "Antiseptic wipes");
    await open(el, row, adjustButton(row));
    el.entryId = "e2";
    el.parts = [{ ...WIPES }];
    await el.updateComplete;
    expect(root(el).querySelector(".part-do-form") === null, "the form does not come along").to.equal(true);
    expect(sent.length).to.equal(0);
  });
});
