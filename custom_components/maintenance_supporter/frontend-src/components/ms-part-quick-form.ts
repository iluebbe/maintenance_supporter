/**
 * The small form behind a part's other actions on the parts shelf:
 * *Ordered…* (#261), *Dispose* (#218) and *Adjust stock*.
 *
 * Each of them was a field squeezed into the part's row: an amount without a
 * label (a tooltip said what it counts), for an order Home Assistant's tall
 * date field beside it, a tick or a cross as the only buttons. *Adjust
 * stock* replaced one of the row's icons and did not say whether the number
 * is the new count or a change.
 *
 * This is the form *Use* and *Bought…* open: a labelled amount, for an order
 * the delivery day on the same line, a line that says what the booking does,
 * and Cancel and the action as two buttons. The shelf shows it below the
 * part and does the booking itself: `quick-commit` carries the amount and
 * the date, `part-form-close` says it was cancelled.
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { t, unitLabel } from "../styles";
import type { HomeAssistant } from "../types";
import { notice } from "../helpers/notice";
import "./ms-date-field";
import { focusInvalidDate } from "../helpers/date-fields";
import { partFormStyles, partPillStyles } from "./part-pill-styles";

export interface QuickCommitDetail {
  amount: number;
  /** "YYYY-MM-DD", or "" without a date. */
  date: string;
}

export class MsPartQuickForm extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;
  @property() public lang = "en";
  /** What the amount counts. */
  @property() public label = "";
  /** The amount the form starts with. */
  @property() public value = "1";
  @property() public unit = "";
  /** The largest amount there is to book (the waiting pile). */
  @property({ attribute: false }) public max: number | null = null;
  /** A date beside the amount (the delivery day of an order); "" = none. */
  @property({ attribute: "date-label" }) public dateLabel = "";
  @property({ attribute: "confirm-label" }) public confirmLabel = "";
  @property({ attribute: "confirm-icon" }) public confirmIcon = "mdi:check";
  /** The action takes something away for good. */
  @property({ type: Boolean }) public danger = false;
  @property() public hint = "";
  /** Whether an amount can be booked; by default any above zero. */
  @property({ attribute: false }) public check: (amount: number) => boolean = (n) => n > 0;
  /** What the booking does with this amount ("5 pcs → 7 pcs"). */
  @property({ attribute: false }) public preview?: (amount: number) => string;
  @property({ type: Boolean }) public busy = false;
  /** Why the booking was refused. */
  @property() public error = "";
  /** In a dialog (#323): the dialog is the box, the form brings none. */
  @property({ type: Boolean, reflect: true }) public bare = false;

  @state() private _qty = "";
  @state() private _date = "";
  @state() private _invalid = false;

  constructor() {
    super();
    // A click in here is the form's, not the row's.
    this.addEventListener("click", (e) => e.stopPropagation());
  }

  protected firstUpdated(): void {
    // The field gets its value once and is read from then on, never written
    // to: while it holds a minus sign or "1." a number field reports "",
    // and writing that back emptied it ("-1" arrived as "1").
    this._qty = this.value;
    const input = this.shadowRoot?.querySelector<HTMLInputElement>("input.qty");
    if (!input) return;
    input.value = this.value;
    input.select();
  }

  public override focus(): void {
    this.shadowRoot?.querySelector<HTMLInputElement>("input.qty")?.focus();
  }

  private _amount(): number | null {
    const n = this._qty.trim() === "" ? NaN : Number(this._qty);
    if (!Number.isFinite(n) || !this.check(n)) return null;
    if (this.max !== null && n > this.max) return null;
    return n;
  }

  private _commit(): void {
    if (this.busy) return;
    const amount = this._amount();
    this._invalid = amount === null;
    if (amount === null) return;
    // A date typed wrong says so under its field: not booked without it.
    if (focusInvalidDate(this.shadowRoot)) return;
    this.dispatchEvent(new CustomEvent<QuickCommitDetail>("quick-commit", {
      detail: { amount, date: this._date },
      bubbles: true,
      composed: true,
    }));
  }

  private _cancel(): void {
    this.dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
  }

  private _keys(e: KeyboardEvent): void {
    // Our own field only: Enter in the date field commits the day.
    if ((e.target as HTMLElement | null)?.tagName !== "INPUT") return;
    if (e.key === "Enter") this._commit();
    else if (e.key === "Escape") this._cancel();
  }

  protected render() {
    const L = this.lang;
    const amount = this._amount();
    const field = html`
      <label class="f amount">
        <span>${this.label}</span>
        <span class="amount-line">
          <input
            class="qty ${this._invalid ? "invalid" : ""}"
            type="number"
            step="any"
            inputmode="decimal"
            max=${this.max ?? nothing}
            @input=${(e: Event) => { this._qty = (e.target as HTMLInputElement).value; this._invalid = false; }}
          />
          ${this.unit ? html`<span class="unit">${unitLabel(this.unit, L)}</span>` : nothing}
        </span>
      </label>`;
    const buttons = html`
      <span class="actions">
        <ha-button size="small" appearance="plain" variant="neutral" class="part-pill cancel" @click=${() => this._cancel()}>${t("cancel", L)}</ha-button>
        <ha-button size="small" appearance="accent" variant=${this.danger ? "danger" : "brand"} class="part-pill confirm" .disabled=${this.busy} @click=${() => this._commit()}>
          <ha-icon icon=${this.confirmIcon}></ha-icon>${this.confirmLabel}
        </ha-button>
      </span>`;
    const said = html`
      ${this.preview && amount !== null ? html`<div class="note preview">${this.preview(amount)}</div>` : nothing}
      ${this.hint ? html`<div class="note hint">${this.hint}</div>` : nothing}
      ${this.error ? notice("error", this.error) : nothing}`;
    return html`
      <div class="part-form quick-form ${this.dateLabel ? "dated" : "plain"}" @keydown=${(e: KeyboardEvent) => this._keys(e)}>
        ${this.dateLabel
          ? html`<div class="grid fields">
                ${field}
                <div class="f date">
                  <span>${this.dateLabel}</span>
                  <ms-date-field compact clearable kind="date" .hass=${this.hass} .lang=${L} .value=${this._date}
                    @value-changed=${(e: CustomEvent) => (this._date = (e.detail.value as string) || "")}></ms-date-field>
                </div>
              </div>
              ${said}
              <div class="foot"><span></span>${buttons}</div>`
          : html`<div class="foot">${field}${buttons}</div>
              ${said}`}
      </div>
    `;
  }

  static styles = [partPillStyles, partFormStyles, css`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
    }
    /* an amount and two buttons on one line, no further apart than a glance */
    .quick-form.plain {
      max-width: 380px;
    }
    .quick-form.plain .foot {
      align-items: flex-end;
    }
    .quick-form.dated {
      max-width: 460px;
    }
    /* the amount keeps its width, the date takes the rest */
    .grid.fields {
      grid-template-columns: minmax(96px, 1fr) minmax(150px, 2fr);
    }
    .amount-line {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .quick-form.plain .amount-line input {
      width: 96px;
    }
    .preview {
      font-variant-numeric: tabular-nums;
    }
    :host([bare]) .part-form.quick-form {
      max-width: none;
      margin: 0;
      padding: 0;
      border: none;
      background: none;
    }
  `];
}

if (!customElements.get("ms-part-quick-form")) {
  customElements.define("ms-part-quick-form", MsPartQuickForm);
}
