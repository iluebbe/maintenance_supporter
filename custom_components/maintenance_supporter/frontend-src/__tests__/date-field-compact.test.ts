/**
 * The compact date field: one line for small forms.
 *
 * Home Assistant's date field is 84 px high with its hint line, and no
 * outside style makes it smaller. Beside 36 px inputs it never lined up: the
 * Bought form of a part had its dates a line higher than its amounts.
 * `compact` shows the date as text in the profile's format, typed or picked:
 *   - a typed date is taken on blur or Enter, in the forms typed entry knows
 *   - month and year alone mean the last day of that month where asked for
 *     (an expiry date as printed on a package)
 *   - text that is no date says so, changes nothing, and is visible to the
 *     form as `invalid`; Escape puts the date back
 *   - the calendar button opens Home Assistant's own picker without showing
 *     its field; what is picked there comes back as the value
 *   - the Bought form does not book while a date is typed wrong
 */
import { expect, fixture, html } from "@open-wc/testing";
import "../components/ms-date-field.js";
import type { MsDateField } from "../components/ms-date-field";
import "../components/ms-part-purchase.js";
import type { MsPartPurchase } from "../components/ms-part-purchase";
import { formatDate } from "../styles.js";

// Home Assistant's selector chain, as far as the field reaches into it.
let opened = 0;
class FakeHaInput extends HTMLElement {
  connectedCallback(): void { this.addEventListener("click", () => opened++); }
}
function nest(tag: string, child: string): void {
  if (customElements.get(tag)) return;
  customElements.define(tag, class extends HTMLElement {
    connectedCallback(): void {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" }).appendChild(document.createElement(child));
    }
  });
}
if (!customElements.get("ha-input")) customElements.define("ha-input", FakeHaInput);
nest("ha-date-input", "ha-input");
nest("ha-selector-date", "ha-date-input");
nest("ha-selector", "ha-selector-date");

async function mount(value = "", opts: { clearable?: boolean; monthEnd?: boolean } = {}) {
  const events: string[] = [];
  const el = await fixture<MsDateField>(html`<ms-date-field compact kind="date" lang="en"
    ?clearable=${opts.clearable ?? false} ?month-end=${opts.monthEnd ?? false} .value=${value}
    @value-changed=${(e: CustomEvent) => events.push(e.detail.value)}></ms-date-field>`);
  await el.updateComplete;
  return { el, events };
}

const input = (el: MsDateField) => el.shadowRoot!.querySelector<HTMLInputElement>("input.typed")!;

async function typeIn(el: MsDateField, text: string, end: "blur" | "Enter" | "none" = "blur") {
  const field = input(el);
  field.dispatchEvent(new Event("focus"));
  await el.updateComplete;
  field.value = text;
  field.dispatchEvent(new Event("input"));
  await el.updateComplete;
  if (end === "blur") field.dispatchEvent(new Event("blur"));
  if (end === "Enter") field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
  await el.updateComplete;
}

describe("the compact date field", () => {
  it("is one line: the date as text, a calendar button, and none of Home Assistant's field", async () => {
    const { el } = await mount("2027-03-15");
    expect(input(el).value).to.equal(formatDate("2027-03-15", "en"));
    expect(el.shadowRoot!.querySelector("button.pick"), "the calendar").to.exist;
    expect(el.shadowRoot!.querySelector("ha-selector") === null, "not until it is asked for").to.equal(true);
    expect(el.shadowRoot!.querySelector("button.type-toggle") === null, "typing needs no toggle here").to.equal(true);
    expect(el.shadowRoot!.querySelector("button.clear") === null, "not clearable").to.equal(true);
    const box = el.shadowRoot!.querySelector<HTMLElement>(".row.box")!;
    expect(getComputedStyle(box).height, "the height of the inputs beside it").to.equal("36px");
    expect(box.contains(el.shadowRoot!.querySelector("button.pick")), "the calendar inside the box, at its end").to.equal(true);
    expect(box.lastElementChild!.classList.contains("pick")).to.equal(true);
  });

  it("takes a typed date on blur and on Enter, and shows it in the profile's format", async () => {
    const { el, events } = await mount("2027-03-15");
    await typeIn(el, "2028-11-27");
    expect(events).to.deep.equal(["2028-11-27"]);
    expect(input(el).value).to.equal(formatDate("2028-11-27", "en"));
    await typeIn(el, "01.02.2029", "Enter");
    expect(events).to.deep.equal(["2028-11-27", "2029-02-01"]);
    // the same date again is no change
    await typeIn(el, formatDate("2029-02-01", "en"));
    expect(events.length).to.equal(2);
  });

  it("month and year alone: the first of the month, or its last day for a date on a package", async () => {
    const plain = await mount("");
    await typeIn(plain.el, "03/2027");
    expect(plain.events).to.deep.equal(["2027-03-01"]);

    const expiry = await mount("", { monthEnd: true });
    await typeIn(expiry.el, "03/2027");
    await typeIn(expiry.el, "02.2028");
    await typeIn(expiry.el, "11-2027");
    await typeIn(expiry.el, "04/29");
    expect(expiry.events, "the leap day too").to.deep.equal(["2027-03-31", "2028-02-29", "2027-11-30", "2029-04-30"]);
    await typeIn(expiry.el, "13/2027");
    expect(expiry.el.invalid, "no thirteenth month").to.equal(true);
    // a whole date is still a whole date
    await typeIn(expiry.el, "2030-06-15");
    expect(expiry.events.at(-1)).to.equal("2030-06-15");
  });

  it("text that is no date says so and changes nothing; Escape puts the date back", async () => {
    const { el, events } = await mount("2027-03-15");
    expect(el.invalid).to.equal(false);
    await typeIn(el, "next week");
    expect(events).to.deep.equal([]);
    expect(el.value).to.equal("2027-03-15");
    expect(el.invalid, "visible to the form").to.equal(true);
    expect(input(el).getAttribute("aria-invalid")).to.equal("true");
    expect(el.shadowRoot!.querySelector(".row.box")!.classList.contains("invalid"), "the box is marked").to.equal(true);
    expect(el.shadowRoot!.querySelector(".helper.invalid")!.textContent).to.contain("Not a valid date");
    expect(input(el).value, "what was typed stays to be corrected").to.equal("next week");

    input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true, cancelable: true }));
    await el.updateComplete;
    expect(el.invalid).to.equal(false);
    expect(input(el).value).to.equal(formatDate("2027-03-15", "en"));
  });

  it("Escape while typing stays in the field: the form around it is not closed", async () => {
    const { el } = await mount("2027-03-15");
    let reached = 0;
    el.parentElement!.addEventListener("keydown", () => reached++);
    await typeIn(el, "20", "none");
    input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true, cancelable: true }));
    expect(reached).to.equal(0);
  });

  it("an emptied field clears a clearable date and puts back one that is not", async () => {
    const kept = await mount("2027-03-15");
    await typeIn(kept.el, "");
    expect(kept.events).to.deep.equal([]);
    expect(input(kept.el).value).to.equal(formatDate("2027-03-15", "en"));

    const cleared = await mount("2027-03-15", { clearable: true });
    await typeIn(cleared.el, "");
    expect(cleared.events).to.deep.equal([""]);
    expect(cleared.el.shadowRoot!.querySelector("button.clear") === null, "nothing left to clear").to.equal(true);

    const button = await mount("2027-03-15", { clearable: true });
    button.el.shadowRoot!.querySelector<HTMLButtonElement>("button.clear")!.click();
    await button.el.updateComplete;
    expect(button.events).to.deep.equal([""]);
    expect(input(button.el).value).to.equal("");
  });

  it("the calendar button opens Home Assistant's picker without showing its field", async () => {
    const { el, events } = await mount("2027-03-15");
    opened = 0;
    el.shadowRoot!.querySelector<HTMLButtonElement>("button.pick")!.click();
    for (let i = 0; i < 20 && opened === 0; i++) await new Promise((r) => setTimeout(r, 30));
    expect(opened, "its field was clicked").to.equal(1);
    const selector = el.shadowRoot!.querySelector<HTMLElement>("ha-selector")!;
    expect(selector.classList.contains("out-of-sight")).to.equal(true);
    expect(getComputedStyle(selector).visibility, "no tab stop of its own").to.equal("hidden");
    expect(input(el), "our line stays").to.exist;

    // what is picked in the dialog comes back through the selector
    selector.dispatchEvent(new CustomEvent("value-changed", { detail: { value: "2027-04-02" }, bubbles: true, composed: true }));
    await el.updateComplete;
    expect(events).to.deep.equal(["2027-04-02"]);
    expect(input(el).value).to.equal(formatDate("2027-04-02", "en"));
  });

  it("a field that is not compact is Home Assistant's, as before", async () => {
    const el = await fixture<MsDateField>(html`<ms-date-field kind="date" lang="en" .value=${"2027-03-15"}></ms-date-field>`);
    expect(el.shadowRoot!.querySelector("ha-selector")).to.exist;
    expect(el.shadowRoot!.querySelector("input.typed") === null).to.equal(true);
    expect(el.shadowRoot!.querySelector("button.type-toggle")).to.exist;
  });
});

describe("Bought: a date typed wrong is not booked", () => {
  it("stays open with the field marked until the date is one", async () => {
    const sent: Array<Record<string, unknown>> = [];
    const hass = { language: "en", connection: { sendMessagePromise: async (msg: Record<string, unknown>) => { sent.push(msg); return { task_id: "t", stock: 3, cost: null }; } } };
    const el = await fixture<MsPartPurchase>(html`<ms-part-purchase form-only .hass=${hass as never} .entryId=${"e1"}
      .sparePart=${{ id: "wipes", unit: "pcs", shelf_life_days: 30 } as never}></ms-part-purchase>`);
    await el.updateComplete;
    const expires = el.shadowRoot!.querySelector<MsDateField>(".f.expires ms-date-field")!;
    await expires.updateComplete;
    expect(expires.compact).to.equal(true);
    await typeIn(expires, "soon");
    const confirm = async () => {
      el.shadowRoot!.querySelector<HTMLButtonElement>(".buy-pill.confirm")!.click();
      await new Promise((r) => setTimeout(r, 20));
      await el.updateComplete;
    };
    await confirm();
    expect(sent.length, "not with the date that stood there before").to.equal(0);
    expect(el.shadowRoot!.querySelector(".buy-form"), "still open").to.exist;

    // a year that stays ahead of the day the test runs
    const year = new Date().getFullYear() + 2;
    await typeIn(expires, `06/${year}`);
    await el.updateComplete;
    await confirm();
    expect(sent.length).to.equal(1);
    expect(sent[0].expires, "the end of the month on the package").to.equal(`${year}-06-30`);
  });
});
