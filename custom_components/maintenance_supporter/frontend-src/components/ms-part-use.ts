/**
 * #226: the Use pill, for some of a part used outside a task.
 *
 * The washer fluid topped up between two oil changes, a cell for the kitchen
 * scale: the pill opens a count field, one by default, a whole package for a
 * part bought in packages.
 * `part/use` takes it off the stock like a completion's parts, so a reusable
 * part's used ones go on the pile and the reorder threshold and the buy
 * reminder follow. Fires `part-used` with the new counts.
 *
 * Nothing is valued: there is no completion to book a price on. For a part
 * that counts as spending when used, the open field says so.
 *
 * Like the Bought pill (ms-part-purchase) it is the pill by default, which
 * asks the host with `part-form-open`, and the form with `form-only`
 * (`part-form-close` when done or cancelled).
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { formatQty, t, langOf, unitLabel } from "../styles";
import { runWs } from "../helpers/ws-run";
import type { HomeAssistant, MaintenancePart } from "../types";
import { notice } from "../helpers/notice";
import { commitOnEnter } from "../helpers/keyboard";
import { partFormStyles, partPillStyles } from "./part-pill-styles";
import type { PartFormOpenDetail } from "./ms-part-purchase";
import { typed } from "../helpers/typed-value";

export type UsablePart = Pick<MaintenancePart, "id" | "unit" | "package_size" | "stock">;

export interface PartUsedDetail {
  partId: string;
  stock: number;
  restoring: number;
}

/** What one use takes by default: a package of a part bought in packages
 *  (the jug that is empty), else one. */
export function defaultUseQuantity(part: Pick<MaintenancePart, "package_size">): number {
  const size = part.package_size;
  return typeof size === "number" && Number.isFinite(size) && size > 0 ? size : 1;
}

export class MsPartUse extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public entryId!: string;
  @property({ attribute: false }) public sparePart!: UsablePart;
  /** The part counts as spending when used, which a use outside a task
   *  does not book: said while the field is open. */
  @property({ type: Boolean }) public notBooked = false;
  /** The form instead of the pill, open from the start. */
  @property({ type: Boolean, attribute: "form-only", reflect: true }) public formOnly = false;
  /** The pill whose form the host shows right now. */
  @property({ type: Boolean, reflect: true }) public current = false;

  @state() private _open = false;
  @state() private _qty = "";
  @state() private _invalid = false;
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
    if (this.formOnly) this._start();
  }

  /** The pill's button, or the form's first field: a host puts the focus
   *  back on the pill when its form closes. */
  public override focus(): void {
    this.shadowRoot?.querySelector<HTMLElement>("button, input")?.focus();
  }

  private _askHost(): void {
    this.dispatchEvent(new CustomEvent<PartFormOpenDetail>("part-form-open", { detail: { kind: "use" }, bubbles: true, composed: true }));
  }

  private _start(): void {
    this._qty = String(defaultUseQuantity(this.sparePart));
    this._invalid = false;
    this._error = "";
    this._open = true;
    void this.updateComplete.then(() => this.shadowRoot?.querySelector<HTMLInputElement>("input")?.select());
  }

  private _close(): void {
    this._open = false;
    this.dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
  }

  private async _use(): Promise<void> {
    // Enter plus a click on the button: _busy is set before the first await.
    if (this._busy) return;
    const qty = parseFloat(this._qty);
    if (!Number.isFinite(qty) || qty <= 0) {
      this._invalid = true;
      return;
    }
    this._invalid = false;
    const result = await runWs<{ stock: number; restoring: number }>(
      this,
      { type: "maintenance_supporter/part/use", entry_id: this.entryId, part_id: this.sparePart.id, quantity: qty },
      { busy: (b) => { this._busy = b; }, onError: (m) => { this._error = m; } },
    );
    if (result === undefined) return;
    this.dispatchEvent(new CustomEvent<PartUsedDetail>("part-used", {
      detail: { partId: this.sparePart.id, stock: result?.stock ?? 0, restoring: result?.restoring ?? 0 },
      bubbles: true,
      composed: true,
    }));
    this._close();
  }

  protected render() {
    const L = this._lang;
    if (!this.formOnly) {
      return html`<button class="use-pill part-pill" title=${t("part_use_hint", L)}
        aria-expanded=${this.current ? "true" : "false"}
        @click=${() => this._askHost()}>
        <ha-icon icon="mdi:package-variant-minus"></ha-icon>${t("part_use", L)}
      </button>`;
    }
    if (!this._open) return nothing;
    const stock = this.sparePart.stock;
    const over = typeof stock === "number" && parseFloat(this._qty) > stock;
    return html`
      <div class="part-form use-form">
        <div class="foot">
          <label class="amount">
            <span class="f-label">${t("part_use_how_many", L)}</span>
            <span class="use-field">
              <input
                class=${this._invalid ? "invalid" : ""}
                type="number"
                min="0"
                step="any"
                inputmode="decimal"
                .value=${typed(this._qty)}
                @input=${(e: Event) => (this._qty = (e.target as HTMLInputElement).value)}
                @keydown=${commitOnEnter(() => void this._use(), () => this._close())}
              />
              ${this.sparePart.unit ? html`<span class="unit">${unitLabel(this.sparePart.unit, L)}</span>` : nothing}
            </span>
          </label>
          <span class="actions">
            <ha-button size="small" appearance="plain" variant="neutral" class="part-pill cancel use-cancel" @click=${() => this._close()}>${t("cancel", L)}</ha-button>
            <ha-button size="small" appearance="accent" class="use-pill part-pill confirm" title=${t("part_use_hint", L)} .disabled=${this._busy} @click=${() => this._use()}>
              <ha-icon icon="mdi:check"></ha-icon>${t("part_use", L)}
            </ha-button>
          </span>
        </div>
        ${over
          ? html`<div class="note over-stock" role="status">${t("part_over_stock", L).replace("{qty}", formatQty(stock, this.sparePart.unit, L))}</div>`
          : nothing}
        ${this.notBooked ? html`<div class="note">${t("part_use_not_booked", L)}</div>` : nothing}
        ${this._error ? notice("error", this._error) : nothing}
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
    /* one line: how much on the left, the two buttons on the right, and
       no further apart than a glance */
    .use-form {
      max-width: 380px;
    }
    .use-form .foot {
      align-items: flex-end;
    }
    .amount {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .f-label {
      font-size: 12px;
      line-height: 1.3;
      color: var(--secondary-text-color);
    }
    .use-field {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .use-field input {
      width: 96px;
    }
    .use-form .over-stock {
      color: color-mix(in srgb, var(--warning-color, #ff9800) 55%, var(--primary-text-color, #212121));
    }
  `];
}

if (!customElements.get("ms-part-use")) {
  customElements.define("ms-part-use", MsPartUse);
}
