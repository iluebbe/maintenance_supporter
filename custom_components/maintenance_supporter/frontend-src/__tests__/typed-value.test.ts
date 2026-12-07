/**
 * Bug review 2026-12-05, U10-2: a number typed into a number field arrives
 * as typed. Real keystrokes, because the fault lives in what the browser
 * reports while a number is half typed ("" for "-" and ".", "12" for "12."):
 *   - ".5" over a selected amount is half a unit, not five
 *   - "12.5", Backspace, "7" is 12.7, not 712
 *   - a minus sign typed first stays
 *   - a value set from outside still arrives, also the one written last
 *   - a field stored on `change` keeps a half-typed number through a redraw
 *   - Use, Bought, the cost field, the shared text field and the part form
 */

import { expect, fixture, html } from "@open-wc/testing";
import { sendKeys } from "@web/test-runner-commands";
import { LitElement } from "lit";
import "../components/parts-section";
import "../components/ms-cost-input";
import "../components/ms-textfield";
import type { MaintenancePartsSection } from "../components/parts-section";
import { typed } from "../helpers/typed-value";
import type { MaintenancePart } from "../types";

class TypedProbe extends LitElement {
  static properties = { amount: { type: String }, stored: { type: String } };
  declare amount: string;
  declare stored: string;
  constructor() {
    super();
    this.amount = "1";
    this.stored = "30";
  }
  render() {
    return html`
      <input class="follows" type="number" step="any" .value=${typed(this.amount)}
        @input=${(e: Event) => { this.amount = (e.target as HTMLInputElement).value; }} />
      <input class="on-change" type="number" .value=${typed(this.stored)}
        @change=${(e: Event) => { this.stored = (e.target as HTMLInputElement).value; }} />`;
  }
}
if (!customElements.get("typed-probe")) customElements.define("typed-probe", TypedProbe);

type Host = HTMLElement & { updateComplete: Promise<unknown> };
const settle = async (el: Host) => { await new Promise((r) => setTimeout(r, 20)); await el.updateComplete; };

/** Types over the whole content of a field, key by key. */
async function typeOver(input: HTMLInputElement, keys: string[]): Promise<void> {
  input.focus();
  input.select();
  for (const key of keys) {
    if (key.length === 1) await sendKeys({ type: key });
    else await sendKeys({ press: key });
    await new Promise((r) => setTimeout(r, 15));
  }
}

const FLUID: MaintenancePart = { id: "p_fluid", name: "Washer fluid", unit: "l", stock: 200, is_low: false };

async function mountShelf() {
  const sent: Array<Record<string, unknown>> = [];
  const hass = {
    language: "en",
    connection: {
      sendMessagePromise: async (msg: Record<string, unknown>) => {
        sent.push(msg);
        if (msg.type === "maintenance_supporter/part/use") return { stock: 1, restoring: 0 };
        if (msg.type === "maintenance_supporter/part/purchase") return { stock: 1 };
        return { success: true };
      },
    },
  };
  const el = await fixture<MaintenancePartsSection>(html`
    <maintenance-parts-section .hass=${hass as never} .entryId=${"e1"} .parts=${[{ ...FLUID }]} .canWrite=${true}
    ></maintenance-parts-section>`);
  await el.updateComplete;
  const row = el.shadowRoot!.querySelector<HTMLElement>(".part-row")!;
  return { el, sent, row };
}

async function openForm(el: MaintenancePartsSection, row: HTMLElement, tag: "ms-part-use" | "ms-part-purchase"): Promise<Host> {
  row.querySelector<Host>(`${tag}:not([form-only])`)!.shadowRoot!.querySelector<HTMLButtonElement>("button")!.click();
  await settle(el);
  const form = row.querySelector<Host>(`.part-do-form ${tag}[form-only]`)!;
  await settle(form);
  return form;
}

describe("a number arrives as it was typed (bug review 2026-12-05, U10-2)", () => {
  it("the binding: a leading separator, a Backspace onto the separator, a minus sign", async () => {
    const el = await fixture<TypedProbe>(html`<typed-probe></typed-probe>`);
    const input = el.shadowRoot!.querySelector<HTMLInputElement>("input.follows")!;
    expect(input.value, "the first value arrives").to.equal("1");

    await typeOver(input, [".", "5"]);
    expect(Number(input.value), "half a unit").to.equal(0.5);
    expect(Number(el.amount)).to.equal(0.5);

    await typeOver(input, ["1", "2", ".", "5", "Backspace", "7"]);
    expect(input.value).to.equal("12.7");
    expect(el.amount).to.equal("12.7");

    await typeOver(input, ["-", "3"]);
    expect(input.value).to.equal("-3");
  });

  it("the binding: a value set from outside arrives, also the one written last", async () => {
    const el = await fixture<TypedProbe>(html`<typed-probe></typed-probe>`);
    const input = el.shadowRoot!.querySelector<HTMLInputElement>("input.follows")!;
    el.amount = "9";
    await el.updateComplete;
    expect(input.value).to.equal("9");
    // "9" is what was written last; the user types "4", a reset to "9" follows
    await typeOver(input, ["4"]);
    expect(el.amount).to.equal("4");
    el.amount = "9";
    await el.updateComplete;
    expect(input.value, "written again although it is the last value written").to.equal("9");
    el.amount = "";
    await el.updateComplete;
    expect(input.value).to.equal("");
  });

  it("the binding: a field stored on change keeps a half-typed number through a redraw", async () => {
    const el = await fixture<TypedProbe>(html`<typed-probe></typed-probe>`);
    const input = el.shadowRoot!.querySelector<HTMLInputElement>("input.on-change")!;
    await typeOver(input, ["4"]);
    el.requestUpdate();
    await el.updateComplete;
    expect(input.value, "not set back to the stored 30").to.equal("4");
    expect(el.stored, "stored on change only").to.equal("30");
  });

  it("Use: .5 over the selected amount is half a litre", async () => {
    const { el, sent, row } = await mountShelf();
    const form = await openForm(el, row, "ms-part-use");
    const input = form.shadowRoot!.querySelector<HTMLInputElement>("input")!;
    await typeOver(input, [".", "5", "Enter"]);
    await settle(form);
    expect(sent.filter((m) => m.type === "maintenance_supporter/part/use").map((m) => m.quantity)).to.deep.equal([0.5]);
  });

  it("Use: 12.5, Backspace, 7 is 12.7", async () => {
    const { el, sent, row } = await mountShelf();
    const form = await openForm(el, row, "ms-part-use");
    const input = form.shadowRoot!.querySelector<HTMLInputElement>("input")!;
    await typeOver(input, ["1", "2", ".", "5", "Backspace", "7", "Enter"]);
    await settle(form);
    expect(sent.filter((m) => m.type === "maintenance_supporter/part/use").map((m) => m.quantity)).to.deep.equal([12.7]);
  });

  it("Bought: the amount and the price", async () => {
    const { el, sent, row } = await mountShelf();
    const form = await openForm(el, row, "ms-part-purchase");
    const qty = form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!;
    await typeOver(qty, [".", "5"]);
    expect(Number(qty.value)).to.equal(0.5);
    const price = form.shadowRoot!.querySelector<HTMLInputElement>("input.price")!;
    await typeOver(price, ["1", "2", ".", "5", "Backspace", "7"]);
    expect(price.value).to.equal("12.7");
    await sendKeys({ press: "Enter" });
    await settle(form);
    const booked = sent.filter((m) => m.type === "maintenance_supporter/part/purchase");
    expect(booked.length).to.equal(1);
    expect(booked[0].quantity).to.equal(0.5);
    expect(booked[0].cost, "half a litre at 12.70").to.equal(6.35);
  });

  it("the cost field", async () => {
    const el = await fixture<Host & { value: string }>(html`<ms-cost-input .lang=${"en"} .value=${"3"}></ms-cost-input>`);
    await el.updateComplete;
    const input = el.shadowRoot!.querySelector<HTMLInputElement>("input.amount")!;
    await typeOver(input, ["1", "2", ".", "5", "Backspace", "7"]);
    expect(el.value).to.equal("12.7");
    await typeOver(input, [".", "5"]);
    expect(Number(el.value)).to.equal(0.5);
  });

  it("the shared text field as a number", async () => {
    const el = await fixture<Host & { value: string }>(html`<ms-textfield type="number" step="any" .value=${"10"}></ms-textfield>`);
    await el.updateComplete;
    const input = el.shadowRoot!.querySelector<HTMLInputElement>("input")!;
    await typeOver(input, ["-", "5"]);
    expect(el.value, "a threshold of 10 changed to -5").to.equal("-5");
    await typeOver(input, ["1", ".", "5", "Backspace", "7"]);
    expect(el.value).to.equal("1.7");
  });

  it("the part form's number fields", async () => {
    const { el, row } = await mountShelf();
    row.querySelector<HTMLElement>("ha-icon-button[title='Edit']")!.click();
    await settle(el);
    const input = el.shadowRoot!.querySelector<HTMLInputElement>(".part-edit .form-field input[type='number']");
    expect(input !== null, "the edit form shows a number field").to.equal(true);
    await typeOver(input!, ["1", "2", ".", "5", "Backspace", "7"]);
    expect(input!.value).to.equal("12.7");
  });
});
