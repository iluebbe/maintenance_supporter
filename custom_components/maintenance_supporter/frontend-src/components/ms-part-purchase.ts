/**
 * #238: the Bought… pill, for a purchase recorded at any time.
 *
 * On sale before the reorder threshold is reached: the pill opens a small
 * form for how many (packages of a part bought in packages, the restock
 * amount prefilled) and the price each or the total (the part's price
 * prefilled, either one follows the other). `part/purchase` books it as the
 * completion of the part's buy task, so it goes into the stock and the
 * spending like a completed reminder. Fires `part-bought` with the new stock.
 *
 * What a purchase rarely needs is one tap away instead of always there: the
 * day (a receipt from last week), an expiry date (D#292; shown at once for a
 * part with a shelf life, which dates the purchase itself) and a note. The
 * form used to show all of it, on lines of unequal height.
 *
 * For a part that counts as spending when used, the form says the purchase
 * is stock and goes into the part's average price.
 *
 * The element is one of two things. By default it is the pill: a click
 * asks the host with `part-form-open` to show the form. With `form-only` it
 * is the form, open from the start; `part-form-close` says it is done or
 * was cancelled. So the pill keeps its place in a row (a table cell, a
 * narrow card, the line of a part's actions) and the form gets a line of
 * its own below the part, at a width it can use. The pill used to turn
 * into the form where it stood: in a table cell that was outside the
 * screen on a phone, and in every row somewhere else.
 */

import { LitElement, html, css, nothing } from "lit";
import { expiryFromShelfLife } from "../helpers/part-expiry";
import { property, state } from "lit/decorators.js";
import { t, langOf, formatQty } from "../styles";
import { runWs } from "../helpers/ws-run";
import { haToday } from "../helpers/ha-time";
import { packagesBought, restockUnits, round2 } from "../helpers/parts-cost";
import type { HomeAssistant, MaintenancePart } from "../types";
import "./ms-date-field";
import type { MsDateField } from "./ms-date-field";
import { notice } from "../helpers/notice";
import { commitOnEnter } from "../helpers/keyboard";
import { partFormStyles, partPillStyles } from "./part-pill-styles";
import { typed } from "../helpers/typed-value";

export type PurchasablePart = Pick<MaintenancePart, "id" | "unit" | "package_size" | "cost" | "restock_quantity"> &
  // D#292: a part with a shelf life dates its purchases; a reusable one never
  Partial<Pick<MaintenancePart, "shelf_life_days" | "reuse">>;

export interface PartBoughtDetail {
  partId: string;
  stock: number;
}

/** A part's two small forms. */
export type PartFormKind = "buy" | "use";

/** `part-form-open`'s detail: which of the two is asked for. */
export interface PartFormOpenDetail {
  kind: PartFormKind;
}

/** What one purchase buys by default: the part's restock amount (packages
 *  of a part bought in packages), else one. */
export function defaultPurchaseQuantity(part: Pick<MaintenancePart, "restock_quantity">): number {
  return packagesBought(part);
}

const numOf = (s: string): number => (s.trim() === "" ? NaN : parseFloat(s));

export class MsPartPurchase extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public entryId!: string;
  @property({ attribute: false }) public sparePart!: PurchasablePart;
  @property({ attribute: false }) public currencySymbol = "€";
  /** The part counts as spending when used: a purchase is stock, and its
   *  price goes into the part's average price. Said while the form is open. */
  @property({ type: Boolean }) public onUse = false;
  /** The form instead of the pill, open from the start. */
  @property({ type: Boolean, attribute: "form-only", reflect: true }) public formOnly = false;
  /** The pill whose form the host shows right now. */
  @property({ type: Boolean, reflect: true }) public current = false;

  @state() private _open = false;
  @state() private _qty = "";
  @state() private _price = "";
  @state() private _total = "";
  @state() private _date = "";
  /** The day is asked for: it was not bought today. */
  @state() private _dateShown = false;
  /** D#292: the date on the package ("" = none, or by the shelf life). */
  @state() private _expires = "";
  /** The expiry field is shown: the part has a shelf life, or it was asked for. */
  @state() private _expiresShown = false;
  /** The date is still the one the shelf life gave, so it follows the day bought. */
  private _expiresAuto = false;
  @state() private _notes = "";
  @state() private _notesShown = false;
  @state() private _invalid = "";
  @state() private _busy = false;
  @state() private _error = "";

  constructor() {
    super();
    // The All-parts row opens its object on a click: a click in here is ours.
    this.addEventListener("click", (e) => e.stopPropagation());
  }

  private get _lang(): string {
    return langOf(this.hass);
  }

  protected firstUpdated(): void {
    // The amount is selected (#294): a barcode found this part, only the
    // number bought is left to type.
    if (this.formOnly) this._start();
  }

  /** The pill's button, or the form's first field: a host puts the focus
   *  back on the pill when its form closes. */
  public override focus(): void {
    this.shadowRoot?.querySelector<HTMLElement>("button, input")?.focus();
  }

  private _askHost(): void {
    this.dispatchEvent(new CustomEvent<PartFormOpenDetail>("part-form-open", { detail: { kind: "buy" }, bubbles: true, composed: true }));
  }

  private _start(): void {
    const part = this.sparePart;
    this._qty = String(defaultPurchaseQuantity(part));
    this._price = typeof part.cost === "number" ? String(part.cost) : "";
    this._total = "";
    this._followPrice();
    this._date = haToday();
    this._dateShown = false;
    // a reusable part (charged, sharpened, used again) has no expiry
    this._expires = part.reuse ? "" : expiryFromShelfLife(this._date, part.shelf_life_days);
    this._expiresAuto = this._expires !== "";
    this._expiresShown = this._expires !== "";
    this._notes = "";
    this._notesShown = false;
    this._invalid = "";
    this._error = "";
    this._open = true;
    void this.updateComplete.then(() => this.shadowRoot?.querySelector<HTMLInputElement>("input.qty")?.select());
  }

  private _close(): void {
    this._open = false;
    this.dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
  }

  /** The total follows the quantity and the price each. */
  private _followPrice(): void {
    const q = numOf(this._qty), p = numOf(this._price);
    if (Number.isFinite(q) && Number.isFinite(p)) this._total = String(round2(q * p));
    else if (this._price.trim() === "") this._total = "";
  }

  /** ... and the price each a typed total. */
  private _followTotal(): void {
    const q = numOf(this._qty), total = numOf(this._total);
    if (Number.isFinite(q) && q > 0 && Number.isFinite(total)) this._price = String(round2(total / q));
    else if (this._total.trim() === "") this._price = "";
  }

  private async _record(): Promise<void> {
    // Enter plus a click on the button: _busy is set before the first await.
    if (this._busy) return;
    const qty = numOf(this._qty);
    const total = numOf(this._total);
    if (!Number.isFinite(qty) || qty <= 0) {
      this._invalid = "qty";
      return;
    }
    if (this._total.trim() !== "" && (!Number.isFinite(total) || total < 0)) {
      this._invalid = "total";
      return;
    }
    // A date typed wrong says so under its field: not booked with the day
    // that stood there before.
    const wrongDate = [...(this.shadowRoot?.querySelectorAll<MsDateField>("ms-date-field") ?? [])].find((f) => f.invalid);
    if (wrongDate) {
      wrongDate.focus();
      return;
    }
    // D#292: what was bought cannot have expired before.
    if (this._expires && this._expires < (this._date || haToday())) {
      this._invalid = "expires";
      this._error = t("part_expires_too_early", this._lang);
      return;
    }
    this._invalid = "";
    const msg: Record<string, unknown> = {
      type: "maintenance_supporter/part/purchase",
      entry_id: this.entryId,
      part_id: this.sparePart.id,
      quantity: qty,
    };
    // What was paid is the total: the price each is rounded, the receipt is not.
    if (this._total.trim() !== "") msg.cost = round2(total);
    if (this._date && this._date !== haToday()) msg.date = this._date;
    // The date shown is the date booked, whether typed or from the shelf
    // life. An emptied field on a part with a shelf life says "no date":
    // left out, the server would date the purchase by the shelf life.
    if (this._expires) msg.expires = this._expires;
    else if (!this.sparePart.reuse && this.sparePart.shelf_life_days) msg.expires = null;
    if (this._notes.trim()) msg.notes = this._notes.trim();
    const result = await runWs<{ task_id: string; stock: number; cost: number | null }>(this, msg, {
      busy: (b) => { this._busy = b; },
      onError: (m) => { this._error = m; },
    });
    if (result === undefined) return;
    this.dispatchEvent(new CustomEvent<PartBoughtDetail>("part-bought", {
      detail: { partId: this.sparePart.id, stock: result?.stock ?? 0 },
      bubbles: true,
      composed: true,
    }));
    this._close();
  }

  private _keys(e: KeyboardEvent): void {
    // Our own fields only: Enter in a date field commits the day.
    if ((e.target as HTMLElement | null)?.tagName !== "INPUT") return;
    commitOnEnter(() => void this._record(), () => this._close())(e);
  }

  /** What the form leaves out until it is asked for. */
  private _add(what: "date" | "expires" | "notes"): void {
    if (what === "date") this._dateShown = true;
    else if (what === "expires") this._expiresShown = true;
    else this._notesShown = true;
    const target = what === "notes" ? "input.notes-input" : `.f.${what === "date" ? "bought-on" : "expires"} ms-date-field`;
    void this.updateComplete.then(() => {
      const el = this.shadowRoot?.querySelector<HTMLElement>(target);
      (el?.shadowRoot?.querySelector<HTMLElement>("input") ?? el)?.focus();
    });
  }

  protected render() {
    const L = this._lang;
    if (!this.formOnly) {
      return html`<button class="buy-pill part-pill" title=${t("part_bought_hint", L)}
        aria-expanded=${this.current ? "true" : "false"}
        @click=${() => this._askHost()}>
        <ha-icon icon="mdi:cart-plus"></ha-icon>${t("part_bought", L)}
      </button>`;
    }
    if (!this._open) return nothing;
    const part = this.sparePart;
    const size = typeof part.package_size === "number" && part.package_size > 0 ? part.package_size : null;
    const qty = numOf(this._qty);
    const cur = this.currencySymbol;
    const dated = !part.reuse;
    const more: Array<["date" | "expires" | "notes", string, string]> = [];
    if (!this._dateShown) more.push(["date", "mdi:calendar-edit", t("part_bought_other_day", L)]);
    if (dated && !this._expiresShown) more.push(["expires", "mdi:timer-sand", t("part_expires_add", L)]);
    if (!this._notesShown) more.push(["notes", "mdi:note-plus-outline", t("part_bought_add_note", L)]);
    return html`
      <div class="part-form buy-form" @keydown=${(e: KeyboardEvent) => this._keys(e)}>
        <div class="grid amounts">
          <label class="f">
            <span>${size ? t("part_bought_packages", L).replace("{size}", formatQty(size, part.unit, L)) : t("part_bought_quantity", L)}</span>
            <input class="qty ${this._invalid === "qty" ? "invalid" : ""}" type="number" min="0" step="any" inputmode="decimal"
              .value=${typed(this._qty)}
              @input=${(e: Event) => { this._qty = (e.target as HTMLInputElement).value; this._followPrice(); }} />
          </label>
          <label class="f">
            <span>${size ? t("part_bought_price_package", L) : t("part_bought_price_each", L)} (${cur})</span>
            <input class="price" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${typed(this._price)}
              @input=${(e: Event) => { this._price = (e.target as HTMLInputElement).value; this._followPrice(); }} />
          </label>
          <label class="f">
            <span>${t("part_bought_total", L)} (${cur})</span>
            <input class="total ${this._invalid === "total" ? "invalid" : ""}" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${typed(this._total)}
              @input=${(e: Event) => { this._total = (e.target as HTMLInputElement).value; this._followTotal(); }} />
          </label>
        </div>
        ${this._dateShown || (dated && this._expiresShown)
          ? html`<div class="grid dates">
              ${this._dateShown
                ? html`<div class="f date bought-on">
                    <span>${t("part_bought_date", L)}</span>
                    <ms-date-field compact kind="date" .hass=${this.hass} .lang=${L} .value=${this._date}
                      @value-changed=${(e: CustomEvent) => {
                        this._date = (e.detail.value as string) || haToday();
                        // a date the shelf life gave follows the day it was bought
                        if (this._expiresAuto) this._expires = expiryFromShelfLife(this._date, part.shelf_life_days);
                      }}></ms-date-field>
                  </div>`
                : nothing}
              ${dated && this._expiresShown
                ? html`<div class="f date expires">
                    <span>${t("part_expires", L)}</span>
                    <ms-date-field compact month-end clearable kind="date" .hass=${this.hass} .lang=${L} .value=${this._expires}
                      @value-changed=${(e: CustomEvent) => {
                        this._expires = (e.detail.value as string) || "";
                        this._expiresAuto = false;
                        if (this._invalid === "expires") { this._invalid = ""; this._error = ""; }
                      }}></ms-date-field>
                  </div>`
                : nothing}
            </div>`
          : nothing}
        ${this._notesShown
          ? html`<label class="f notes">
              <span>${t("notes_label", L)}</span>
              <input class="notes-input" type="text" maxlength="2000" placeholder=${t("part_bought_note", L)}
                .value=${this._notes}
                @input=${(e: Event) => (this._notes = (e.target as HTMLInputElement).value)} />
            </label>`
          : nothing}
        ${more.length
          ? html`<div class="more">
              ${more.map(([what, icon, label]) => html`<button type="button" class="add" data-add=${what} @click=${() => this._add(what)}>
                <ha-icon icon=${icon}></ha-icon>${label}
              </button>`)}
            </div>`
          : nothing}
        ${this.onUse ? html`<div class="note">${t("part_bought_on_use", L)}</div>` : nothing}
        ${this._error ? notice("error", this._error) : nothing}
        <div class="foot">
          <span class="adds">
            ${Number.isFinite(qty) && qty > 0
              ? t("part_bought_adds", L).replace("{qty}", formatQty(restockUnits(part, qty), part.unit, L))
              : nothing}
          </span>
          <span class="actions">
            <button class="part-pill cancel" @click=${() => this._close()}>${t("cancel", L)}</button>
            <button class="buy-pill part-pill confirm" .disabled=${this._busy} @click=${() => this._record()}>
              <ha-icon icon="mdi:check"></ha-icon>${t("part_bought_confirm", L)}
            </button>
          </span>
        </div>
      </div>
    `;
  }

  static styles = [partPillStyles, partFormStyles, css`
    :host {
      display: inline-flex;
      max-width: 100%;
      white-space: normal;
    }
    :host([form-only]) {
      display: block;
      width: 100%;
      min-width: 0;
    }
    /* amount, price each, total: three equal columns at every width; a
       label that does not fit wraps, and the inputs still share a line */
    .grid.amounts {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    /* the two dates: side by side where there is room, else one per line */
    .grid.dates {
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    }
  `];
}

if (!customElements.get("ms-part-purchase")) {
  customElements.define("ms-part-purchase", MsPartPurchase);
}
