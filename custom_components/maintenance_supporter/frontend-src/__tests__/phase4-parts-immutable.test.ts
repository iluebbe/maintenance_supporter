/**
 * Phase 4 of the migration plan: the parts shelf no longer writes into the
 * parts its parent hands it.
 *
 * What the server booked (the stock after a correction, a use, a purchase,
 * "ready again" or a disposal, an order placed or cancelled) was written
 * into the `parts` objects of the parent, for the shelf to show it before
 * the panel's refresh arrives. It is shown as fast as before, from a layer
 * of the shelf's own:
 *
 * - every such action works on deep-frozen parts, shows what was booked at
 *   once and leaves the parent's objects as they were;
 * - a refused action shows nothing new (nothing was written before either);
 * - the parent's next object for a part replaces what was booked for it; the
 *   same object handed over again keeps it, as the write into it did.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/parts-section";
import type { MaintenancePartsSection } from "../components/parts-section";
import type { MaintenancePart } from "../types";

const WIPES: MaintenancePart = { id: "p_wipes", name: "Antiseptic wipes", unit: "pcs", stock: 5, reorder_threshold: 2, restock_quantity: 2, cost: 4.5, is_low: false };
const CELLS: MaintenancePart = { id: "p_cells", name: "AA Eneloop", stock: 4, restoring: 2, reuse: "charge", is_low: false };
const SALT: MaintenancePart = { id: "p_salt", name: "Dishwasher salt", unit: "kg", stock: 4, is_low: false, on_order: { quantity: 3, expected: "2027-01-15" } };

type El = HTMLElement & { updateComplete: Promise<unknown> };
type Sent = Record<string, unknown>;

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value as object)) deepFreeze(inner);
  }
  return value;
}

/** Fresh parts, deep-frozen, and their JSON as handed over. */
function frozenParts(): { parts: MaintenancePart[]; before: string } {
  const parts = deepFreeze([WIPES, CELLS, SALT].map((p) => JSON.parse(JSON.stringify(p)) as MaintenancePart));
  return { parts, before: JSON.stringify(parts) };
}

interface Priv {
  _booked: ReadonlyMap<string, unknown>;
  _restock(part: MaintenancePart, qty: number): Promise<void>;
  _onUsed(part: MaintenancePart, detail: { partId: string; stock: number; restoring: number }): void;
  _openEdit(part: MaintenancePart): void;
}
const priv = (el: MaintenancePartsSection): Priv => el as unknown as Priv;

async function mount(reply: (msg: Sent) => unknown = () => ({ success: true })) {
  const sent: Sent[] = [];
  const hass = {
    language: "en",
    connection: {
      sendMessagePromise: async (msg: Sent) => {
        sent.push(msg);
        return reply(msg);
      },
    },
  };
  const { parts, before } = frozenParts();
  const el = await fixture<MaintenancePartsSection>(html`
    <maintenance-parts-section .hass=${hass as never} .entryId=${"e1"} .parts=${parts} .canWrite=${true} .currencySymbol=${"€"}
    ></maintenance-parts-section>
  `);
  await el.updateComplete;
  let changed = 0;
  el.addEventListener("parts-changed", () => { changed++; });
  return { el, sent, parts, before, changedCount: () => changed };
}

const root = (el: MaintenancePartsSection) => el.shadowRoot!;
const rowOf = (el: MaintenancePartsSection, name: string) =>
  [...root(el).querySelectorAll<HTMLElement>(".part-row")].find((r) => r.textContent!.includes(name))!;
const badge = (el: MaintenancePartsSection, name: string) =>
  rowOf(el, name).querySelector(".stock-badge")!.textContent!.replace(/\s+/g, " ").trim();
const formOf = (row: HTMLElement) => row.querySelector<El>(".part-do-form > *");
const settle = async (el: El) => { await new Promise((r) => setTimeout(r, 20)); await el.updateComplete; };

async function open(el: MaintenancePartsSection, name: string, trigger: (row: HTMLElement) => HTMLElement): Promise<El> {
  trigger(rowOf(el, name)).click();
  await el.updateComplete;
  const form = formOf(rowOf(el, name))!;
  await form.updateComplete;
  return form;
}

/** Fill a quick form's amount and confirm it. */
async function commit(el: MaintenancePartsSection, form: El, amount: string): Promise<void> {
  const input = form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!;
  input.value = amount;
  input.dispatchEvent(new Event("input"));
  await form.updateComplete;
  form.shadowRoot!.querySelector<HTMLButtonElement>(".part-pill.confirm")!.click();
  await settle(el);
}

const adjust = (row: HTMLElement) => row.querySelector<HTMLElement>('[data-form-trigger$="|adjust"]')!;
const usePill = (row: HTMLElement) => row.querySelector<HTMLElement>(".part-do ms-part-use")!.shadowRoot!.querySelector<HTMLElement>(".use-pill")!;
const buyPill = (row: HTMLElement) => row.querySelector<HTMLElement>(".part-do ms-part-purchase")!.shadowRoot!.querySelector<HTMLElement>(".buy-pill")!;

describe("Phase 4: the shelf shows what was booked without writing into the parent's parts", () => {
  it("a correction of the stock", async () => {
    const m = await mount((msg) => (msg.type === "maintenance_supporter/part/restock" ? { stock: 7 } : {}));
    expect(badge(m.el, "Antiseptic wipes")).to.equal("5 pcs/2");
    expect(root(m.el).querySelector(".inventory-value")!.textContent, "5 × 4.50").to.contain("23 €");
    const form = await open(m.el, "Antiseptic wipes", adjust);
    await commit(m.el, form, "2");

    expect(m.sent.map((s) => [s.type, s.part_id, s.delta])).to.deep.equal([["maintenance_supporter/part/restock", "p_wipes", 2]]);
    expect(badge(m.el, "Antiseptic wipes"), "the booked stock, at once").to.equal("7 pcs/2");
    expect(root(m.el).querySelector(".inventory-value")!.textContent, "the value follows: 7 × 4.50").to.contain("32 €");
    expect(root(m.el).querySelector(".part-do-form") === null, "the form closed").to.equal(true);
    expect(m.changedCount(), "the panel is told once").to.equal(1);
    // The parent's parts: the same array, the same objects, not a value changed.
    expect(m.el.parts === m.parts).to.equal(true);
    expect(JSON.stringify(m.parts)).to.equal(m.before);
    // The part's own forms count from the booked stock, the other rows keep the parent's objects.
    const row = rowOf(m.el, "Antiseptic wipes");
    expect((row.querySelector(".part-do ms-part-use") as unknown as { sparePart: MaintenancePart }).sparePart.stock).to.equal(7);
    expect((rowOf(m.el, "AA Eneloop").querySelector(".part-do ms-part-use") as unknown as { sparePart: MaintenancePart }).sparePart === m.parts[1],
      "a part nothing was booked for is the parent's object").to.equal(true);
    // The edit form opened now starts from the booked stock.
    row.querySelector<HTMLElement>('ha-icon-button[title="Edit"]')!.click();
    await m.el.updateComplete;
    const stockField = [...root(m.el).querySelectorAll<HTMLLabelElement>(".part-edit .group-stock label.form-field")][0].querySelector("input")!;
    expect(stockField.value).to.equal("7");
  });

  it("ready again", async () => {
    const m = await mount((msg) => (msg.type === "maintenance_supporter/part/ready_again" ? { stock: 6, restoring: 0 } : {}));
    const row = rowOf(m.el, "AA Eneloop");
    expect(row.querySelector(".part-waiting .waiting-badge") !== null, "two are charging").to.equal(true);
    row.querySelector<HTMLElement>(".part-waiting button.ready-again:not(.dispose)")!.click();
    await settle(m.el);
    expect(badge(m.el, "AA Eneloop")).to.equal("6");
    expect(rowOf(m.el, "AA Eneloop").querySelector(".part-waiting .waiting-badge:not(.order-badge)") === null, "none is waiting any more").to.equal(true);
    expect(m.changedCount()).to.equal(1);
    expect(JSON.stringify(m.parts)).to.equal(m.before);
  });

  it("a disposal", async () => {
    const m = await mount((msg) => (msg.type === "maintenance_supporter/part/dispose" ? { stock: 4, restoring: 1 } : {}));
    const waiting = () => rowOf(m.el, "AA Eneloop").querySelector(".part-waiting .waiting-badge")!.textContent!.trim();
    const before = waiting();
    const form = await open(m.el, "AA Eneloop", (row) => row.querySelector<HTMLElement>(".part-waiting .dispose")!);
    await commit(m.el, form, "1");
    expect(m.sent.map((s) => [s.type, s.quantity])).to.deep.equal([["maintenance_supporter/part/dispose", 1]]);
    expect(waiting(), "one fewer is waiting").to.not.equal(before);
    expect(waiting()).to.contain("1");
    expect(m.changedCount()).to.equal(1);
    expect(JSON.stringify(m.parts)).to.equal(m.before);
  });

  it("a use outside a task", async () => {
    const m = await mount();
    const form = await open(m.el, "AA Eneloop", usePill);
    form.dispatchEvent(new CustomEvent("part-used", { detail: { partId: "p_cells", stock: 3, restoring: 3 }, bubbles: true, composed: true }));
    await settle(m.el);
    expect(badge(m.el, "AA Eneloop")).to.equal("3");
    expect(rowOf(m.el, "AA Eneloop").querySelector(".part-waiting .waiting-badge")!.textContent).to.contain("3");
    expect(m.changedCount()).to.equal(1);
    expect(JSON.stringify(m.parts)).to.equal(m.before);
  });

  it("a purchase", async () => {
    const m = await mount();
    const form = await open(m.el, "Antiseptic wipes", buyPill);
    form.dispatchEvent(new CustomEvent("part-bought", { detail: { partId: "p_wipes", stock: 9 }, bubbles: true, composed: true }));
    await settle(m.el);
    expect(badge(m.el, "Antiseptic wipes")).to.equal("9 pcs/2");
    expect(m.changedCount()).to.equal(1);
    expect(JSON.stringify(m.parts)).to.equal(m.before);
  });

  it("an order placed, and one cancelled", async () => {
    const m = await mount((msg) =>
      msg.type === "maintenance_supporter/part/order" ? { on_order: { quantity: msg.quantity, expected: null } } : { success: true });
    const orderBadge = (name: string) => rowOf(m.el, name).querySelector(".order-badge");
    expect(orderBadge("Antiseptic wipes") === null).to.equal(true);
    const form = await open(m.el, "Antiseptic wipes", (row) => row.querySelector<HTMLElement>(".part-do .order-open")!);
    await commit(m.el, form, "4");
    expect(orderBadge("Antiseptic wipes")!.textContent!.trim(), "on order, at once").to.contain("4");
    expect(rowOf(m.el, "Antiseptic wipes").querySelector(".order-open") === null).to.equal(true);

    // The salt came on order from the parent: cancelled, it shows none.
    expect(orderBadge("Dishwasher salt") !== null).to.equal(true);
    rowOf(m.el, "Dishwasher salt").querySelector<HTMLElement>("button.order-cancel")!.click();
    await settle(m.el);
    expect(m.sent.map((s) => s.type)).to.deep.equal(["maintenance_supporter/part/order", "maintenance_supporter/part/order_cancel"]);
    expect(orderBadge("Dishwasher salt") === null, "no order any more").to.equal(true);
    expect(rowOf(m.el, "Dishwasher salt").querySelector(".order-open") !== null, "a new one can be recorded").to.equal(true);
    expect(orderBadge("Antiseptic wipes") !== null, "the other part's order stands").to.equal(true);
    expect(m.changedCount()).to.equal(2);
    expect(JSON.stringify(m.parts)).to.equal(m.before);
  });

  it("two bookings for one part add up", async () => {
    const m = await mount((msg) =>
      msg.type === "maintenance_supporter/part/order" ? { on_order: { quantity: msg.quantity, expected: null } } : { stock: 7 });
    await commit(m.el, await open(m.el, "Antiseptic wipes", (row) => row.querySelector<HTMLElement>(".part-do .order-open")!), "4");
    await commit(m.el, await open(m.el, "Antiseptic wipes", adjust), "2");
    expect(badge(m.el, "Antiseptic wipes")).to.equal("7 pcs/2");
    expect(rowOf(m.el, "Antiseptic wipes").querySelector(".order-badge") !== null, "the order is still shown").to.equal(true);
    expect(JSON.stringify(m.parts)).to.equal(m.before);
  });
});

describe("Phase 4: a refused action shows nothing new", () => {
  it("a refused correction leaves the stock, the form and the parent's parts as they were", async () => {
    const m = await mount(() => { throw { code: "invalid_input", message: "refused" }; });
    const form = await open(m.el, "Antiseptic wipes", adjust);
    await commit(m.el, form, "2");
    expect(m.sent.length).to.equal(1);
    expect(badge(m.el, "Antiseptic wipes")).to.equal("5 pcs/2");
    expect(formOf(rowOf(m.el, "Antiseptic wipes")) !== null, "the form stays open, with the reason").to.equal(true);
    expect(m.changedCount()).to.equal(0);
    expect(priv(m.el)._booked.size).to.equal(0);
    expect(JSON.stringify(m.parts)).to.equal(m.before);
  });

  it("a refused cancelling keeps the order", async () => {
    const m = await mount(() => { throw { code: "invalid_input", message: "refused" }; });
    rowOf(m.el, "Dishwasher salt").querySelector<HTMLElement>("button.order-cancel")!.click();
    await settle(m.el);
    expect(rowOf(m.el, "Dishwasher salt").querySelector(".order-badge") !== null).to.equal(true);
    expect(m.changedCount()).to.equal(0);
    expect(JSON.stringify(m.parts)).to.equal(m.before);
  });
});

describe("Phase 4: the parent's next object for a part replaces what was booked", () => {
  async function booked() {
    const m = await mount((msg) => (msg.type === "maintenance_supporter/part/restock" ? { stock: 7 } : {}));
    await commit(m.el, await open(m.el, "Antiseptic wipes", adjust), "2");
    expect(badge(m.el, "Antiseptic wipes")).to.equal("7 pcs/2");
    return m;
  }

  it("the refreshed parts are shown as they come", async () => {
    const m = await booked();
    m.el.parts = deepFreeze(m.parts.map((p) => ({ ...p, ...(p.id === "p_wipes" ? { stock: 8 } : {}) })));
    await m.el.updateComplete;
    expect(badge(m.el, "Antiseptic wipes"), "the parent's value").to.equal("8 pcs/2");
    expect(priv(m.el)._booked.size, "nothing is kept for it").to.equal(0);
  });

  it("the same objects handed over again keep it, a new object for another part too", async () => {
    const m = await booked();
    m.el.parts = deepFreeze([...m.parts]);
    await m.el.updateComplete;
    expect(badge(m.el, "Antiseptic wipes"), "as the write into the object did").to.equal("7 pcs/2");
    m.el.parts = deepFreeze([m.parts[0], { ...m.parts[1], stock: 1 }, m.parts[2]]);
    await m.el.updateComplete;
    expect(badge(m.el, "Antiseptic wipes")).to.equal("7 pcs/2");
    expect(badge(m.el, "AA Eneloop")).to.equal("1");
  });

  it("a part that is gone takes what was booked for it along", async () => {
    const m = await booked();
    m.el.parts = deepFreeze(m.parts.filter((p) => p.id !== "p_wipes"));
    await m.el.updateComplete;
    expect(priv(m.el)._booked.size).to.equal(0);
    expect(root(m.el).querySelectorAll(".part-row").length).to.equal(2);
  });

  it("an answer for an object the parent has replaced meanwhile shows nothing and takes nothing away", async () => {
    let answer!: (v: unknown) => void;
    const m = await mount((msg) =>
      msg.type === "maintenance_supporter/part/restock" ? new Promise((resolve) => { answer = resolve; }) : {});
    const running = priv(m.el)._restock(m.el.parts[0], 2);
    // The panel's refresh comes first, with a newer object for the part.
    const newer = deepFreeze([{ ...m.parts[0], stock: 9 }, m.parts[1], m.parts[2]]);
    m.el.parts = newer;
    await m.el.updateComplete;
    // Something is booked on the newer object (a use: its form has its own busy flag).
    priv(m.el)._onUsed(m.el.parts[0], { partId: "p_wipes", stock: 8, restoring: 0 });
    await m.el.updateComplete;
    expect(badge(m.el, "Antiseptic wipes")).to.equal("8 pcs/2");
    answer({ stock: 7 });
    await running;
    await settle(m.el);
    expect(badge(m.el, "Antiseptic wipes"), "the older object's answer is not laid over the newer one").to.equal("8 pcs/2");
    expect(JSON.stringify(newer[0].stock)).to.equal("9");
  });
});
