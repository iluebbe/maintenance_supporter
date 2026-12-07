/** Spare parts as a short list (#294): the body of the parts card, and the
 * All parts view of the panel on a narrow screen.
 *
 * "It would be nice to have a simple view. She doesn't want to see that I
 * have 3 jugs of windshield washer fluid; she only cares about the parts
 * she works with."
 *
 * One row per part: its name, where it belongs and the next expiry date;
 * what is in stock; and the two things a household does with it, take some
 * (*Use*) and book a purchase (*Bought…*). The rows share their columns, so
 * the amounts and the buttons stand under each other whatever a row holds;
 * below a width of 400 px the buttons take a line of their own in every row,
 * not only in those that would not fit, and are the size of a finger. A
 * form opens on a line below its row, at the list's full width.
 *
 * The find field takes a name or a barcode; a barcode and Enter (what a
 * handheld scanner sends) open that part's *Bought…* with the amount
 * selected. A part whose stock is not counted has no *Bought…*: the line
 * below it says so instead.
 *
 * By itself the list loads `parts/overview` and the household settings, like
 * the battery fleet section. Given `rows` by a host it shows those and says
 * `parts-changed` when something was booked. Which form is open is the
 * `form` property: a host may set it (a barcode it looked up) and hears
 * `part-form-changed` when a pill or the form itself changes it.
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import type { HomeAssistant } from "../types";
import { formatQty, langOf, syncLocaleFromHass, t } from "../styles";
import { cleanGtin, searchParts } from "../helpers/part-codes";
import { expiryChipStyles, renderExpiryChip, type PartBatch } from "../helpers/part-expiry";
import { canWrite } from "../helpers/permissions";
import { partCostMode, type PartsCostMode } from "../helpers/parts-cost";
import { currencySymbolOf } from "../styles";
import { fetchSettingsOnce, FALLBACK_SETTINGS, type SettingsCache } from "../helpers/settings-cache";
import type { PartFormKind, PartFormOpenDetail } from "./ms-part-purchase";
import "./ms-part-use";
import "./ms-part-purchase";

/** One row of `parts/overview`, as far as the list reads it. */
export interface PartListRow {
  part_id: string;
  entry_id: string;
  object_name: string | null;
  name: string;
  unit?: string | null;
  cost?: number | null;
  package_size?: number | null;
  restock_quantity?: number | null;
  storage_location?: string | null;
  vendor?: string | null;
  mpn?: string | null;
  gtin?: string | null;
  alt_gtins?: string[] | null;
  /** D#292: the shelf life, and the dated part of the stock. */
  shelf_life_days?: number | null;
  reuse?: string | null;
  batches?: PartBatch[];
  reorder_threshold?: number | null;
  cost_mode?: PartsCostMode | null;
  stock: number | null;
  low: boolean;
  /** A part of the battery fleet (its cells count when used). */
  fleet?: boolean;
  on_order?: { quantity: number; expected?: string | null } | null;
}

/** The one open form of a list or table of parts: which part ("entry|part"),
 *  and which of its two forms. "uncounted" is no form: the sentence that
 *  answers a barcode and Enter on a part whose stock is not counted, in the
 *  form's place (bug review 2026-12-05, U10-7). */
export interface OpenPartForm {
  key: string;
  kind: PartFormKind | "uncounted";
}

/** A change elsewhere (a completion, another person) reaches the list
 *  within this time while its dashboard is open. */
const REFRESH_MS = 60_000;

export const partKey = (row: Pick<PartListRow, "entry_id" | "part_id">): string => `${row.entry_id}|${row.part_id}`;

/** The rows a card shows: its objects (by entry id or by name, as the task
 *  card's filter reads them) and, when asked, only what is running low. */
export function listedParts(rows: readonly PartListRow[], objects: readonly string[], lowOnly: boolean): PartListRow[] {
  return rows.filter(
    (row) =>
      (objects.length === 0 || objects.includes(row.entry_id) || (!!row.object_name && objects.includes(row.object_name))) &&
      (!lowOnly || row.low),
  );
}

export class MaintenancePartsList extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  /** Entry ids or object names; empty = every object. */
  @property({ attribute: false }) public objects: string[] = [];
  @property({ type: Boolean }) public lowOnly = false;
  /** The find field (name or barcode). */
  @property({ type: Boolean }) public find = true;
  /** Rows a host hands in (null = still loading there), already filtered
   *  and searched by it. Left alone, the list loads and searches its own. */
  @property({ attribute: false }) public rows: PartListRow[] | null | undefined = undefined;
  /** A part's name opens its object (`part-open`), as a row of the panel's
   *  table does. A dashboard card has nowhere to go. */
  @property({ type: Boolean }) public linked = false;

  @state() private _own: PartListRow[] | null = null;
  @state() private _query = "";
  @state() private _settings: SettingsCache = FALLBACK_SETTINGS;
  /** The one open form, or none. */
  @property({ attribute: false }) public form: OpenPartForm | null = null;
  private _loading = false;
  /** A load was asked for while one was out (see `_load`). */
  private _loadAgain = false;
  private _loadedAt = 0;

  private get _hosted(): boolean {
    return this.rows !== undefined;
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hass && !this._loading) void this._load();
  }

  updated(changed: Map<string, unknown>): void {
    super.updated(changed);
    // Dates and amounts follow the profile, and the user's language is
    // fetched here: a dashboard may hold no other surface of ours.
    syncLocaleFromHass(this, changed);
    if (changed.has("form") && this.form) {
      this.shadowRoot?.querySelector(".form")?.scrollIntoView({ block: "nearest" });
    }
    // (not while a load is out: that one is this refresh, and `_load` reads
    // a call it gets meanwhile once more, H19)
    if (!changed.has("hass") || !this.hass || this._loading) return;
    if (this._loadedAt === 0 || Date.now() - this._loadedAt > REFRESH_MS) void this._load();
  }

  private async _load(): Promise<void> {
    if (!this.hass?.connection) return;
    if (this._loading) {
      // Asked for while a load is out (a booking during the minute's
      // refresh): that answer may be from before the booking and drew the
      // old stock over it. Remembered, and read once more when it is in
      // (review 2026-12-06, H19).
      this._loadAgain = true;
      return;
    }
    this._loading = true;
    try {
      const [res, settings] = await Promise.all([
        this._hosted
          ? Promise.resolve(null)
          : this.hass.connection.sendMessagePromise<{ parts?: PartListRow[] }>({ type: "maintenance_supporter/parts/overview" }),
        fetchSettingsOnce(this.hass),
      ]);
      if (!this._hosted) this._own = res?.parts ?? [];
      this._settings = settings;
    } catch {
      // Keep what is shown; a first load that failed shows the empty state.
      if (!this._hosted && this._own === null) this._own = [];
    } finally {
      this._loading = false;
      this._loadedAt = Date.now();
    }
    if (this._loadAgain) {
      this._loadAgain = false;
      void this._load();
    }
  }

  private _shown(): { rows: PartListRow[]; code: string | null } | null {
    if (this._hosted) return this.rows ? { rows: this.rows, code: null } : null;
    if (this._own === null) return null;
    const listed = listedParts(this._own, this.objects, this.lowOnly);
    return searchParts(listed, this._query, (row) => [row.name, row.object_name, row.mpn, row.vendor, row.storage_location]);
  }

  /** A part's form opens on the line below its row, or closes. Closed, the
   *  focus goes back to the pill that opened it instead of nowhere. */
  private _setForm(form: OpenPartForm | null): void {
    const was = this.form;
    this.form = form;
    this.dispatchEvent(new CustomEvent<OpenPartForm | null>("part-form-changed", { detail: form, bubbles: true, composed: true }));
    // (the sentence of a part that is not counted was opened by no pill)
    if (form || !was || was.kind === "uncounted") return;
    void this.updateComplete.then(() => {
      const row = [...(this.shadowRoot?.querySelectorAll<HTMLElement>(".row") ?? [])].find((r) => r.dataset.part === was.key);
      row?.querySelector<HTMLElement>(was.kind === "buy" ? ".actions ms-part-purchase" : ".actions ms-part-use")?.focus();
    });
  }

  /** Enter in the find field: a barcode that one part carries opens that
   *  part's Bought, the amount selected.
   *
   *  Not for a part whose stock is not counted. No pill offers Bought for
   *  it, and the purchase started the count at what was bought: ten on the
   *  shelf, two booked, a stock of 2 with its low mark and buy reminder.
   *  The line below the part says why nothing opens (bug review 2026-12-05,
   *  U10-7). */
  private _onFind(): void {
    const found = this._shown();
    if (!found?.code || found.rows.length !== 1) return;
    const row = found.rows[0];
    this._setForm({ key: partKey(row), kind: typeof row.stock === "number" ? "buy" : "uncounted" });
  }

  /** The find field was typed into. The sentence of a part that is not
   *  counted answered the barcode that stood there, and goes with it. */
  private _onQuery(query: string): void {
    this._query = query;
    if (this.form?.kind === "uncounted") this._setForm(null);
  }

  /** A form says it is done. Only its own place is given up: a booking
   *  that comes back after another form was opened leaves that one alone. */
  private _closeForm(key: string, kind: PartFormKind): void {
    if (this.form?.key === key && this.form.kind === kind) this._setForm(null);
  }

  private _booked(bought: boolean, key: string, kind: PartFormKind): void {
    this._closeForm(key, kind);
    if (bought && cleanGtin(this._query)) {
      this._query = "";
      void this.updateComplete.then(() => this.shadowRoot?.querySelector<HTMLInputElement>(".find-input")?.focus());
    }
    this.dispatchEvent(new CustomEvent("parts-changed", { detail: { bought }, bubbles: true, composed: true }));
    if (!this._hosted) void this._load();
  }

  private _renderForm(row: PartListRow, kind: PartFormKind, mode: PartsCostMode) {
    const part = { id: row.part_id, unit: row.unit ?? undefined, package_size: row.package_size ?? undefined };
    // keyed: another part's form (or the other form of this part) starts
    // from that part's defaults, not from what was typed in the last one
    return keyed(
      `${partKey(row)}|${kind}`,
      kind === "buy"
        ? html`<ms-part-purchase
            form-only
            .hass=${this.hass}
            .entryId=${row.entry_id}
            .sparePart=${{ ...part, cost: row.cost ?? undefined, restock_quantity: row.on_order?.quantity ?? row.restock_quantity ?? undefined,
              shelf_life_days: row.shelf_life_days ?? undefined, reuse: row.reuse ?? undefined }}
            .currencySymbol=${currencySymbolOf(this._settings.budget)}
            ?onUse=${mode === "use"}
            @part-bought=${() => this._booked(true, partKey(row), kind)}
            @part-form-close=${() => this._closeForm(partKey(row), kind)}
          ></ms-part-purchase>`
        : html`<ms-part-use
            form-only
            .hass=${this.hass}
            .entryId=${row.entry_id}
            .sparePart=${part}
            ?notBooked=${mode === "use"}
            @part-used=${() => this._booked(false, partKey(row), kind)}
            @part-form-close=${() => this._closeForm(partKey(row), kind)}
          ></ms-part-use>`,
    );
  }

  /** The line below a part: its open form, or the sentence that its stock
   *  is not counted. That one only while it is true: a count that was
   *  started meanwhile leaves the line empty (U10-7). */
  private _renderFormLine(row: PartListRow, open: OpenPartForm["kind"] | null, counted: boolean, mode: PartsCostMode, L: string) {
    if (!open) return nothing;
    if (open !== "uncounted") return html`<div class="form">${this._renderForm(row, open, mode)}</div>`;
    return counted ? nothing : html`<div class="form not-counted" role="status">${t("parts_code_not_counted", L)}</div>`;
  }

  private _renderRow(row: PartListRow, write: boolean, L: string) {
    const key = partKey(row);
    const counted = typeof row.stock === "number";
    const mode = partCostMode(row, this._settings.partsCostMode, !!row.fleet);
    const open = this.form?.key === key ? this.form.kind : null;
    const sub = [row.object_name, row.storage_location].filter(Boolean).join(" · ");
    const part = { id: row.part_id, unit: row.unit ?? undefined, package_size: row.package_size ?? undefined };
    const chip = counted ? renderExpiryChip(row.batches, row.unit, L) : nothing;
    return html`
      <div class="row ${row.low ? "low" : ""} ${open ? "open" : ""}" data-part=${key}>
        <div class="main">
          ${this.linked
            ? html`<button type="button" class="name link"
                @click=${() => this.dispatchEvent(new CustomEvent("part-open", { detail: { entryId: row.entry_id }, bubbles: true, composed: true }))}
              >${row.name}</button>`
            : html`<span class="name">${row.name}</span>`}
          ${sub || chip !== nothing
            ? html`<span class="meta">${sub ? html`<span class="sub">${sub}</span>` : nothing}${chip}</span>`
            : nothing}
        </div>
        <div class="stock" title=${row.low && row.reorder_threshold != null ? `${t("part_reorder_threshold", L)}: ${row.reorder_threshold}` : ""}>
          ${row.low ? html`<ha-icon class="low-icon" icon="mdi:cart-arrow-down"></ha-icon>` : nothing}
          ${counted ? formatQty(row.stock as number, row.unit ?? undefined, L) : "—"}
        </div>
        ${write && counted
          ? html`<div class="actions"
              @part-form-open=${(e: CustomEvent<PartFormOpenDetail>) => {
                // the pill of the open form closes it again
                this._setForm(open === e.detail.kind ? null : { key, kind: e.detail.kind });
              }}>
              ${(row.stock as number) > 0
                ? html`<ms-part-use ?current=${open === "use"} .hass=${this.hass} .entryId=${row.entry_id} .sparePart=${part}></ms-part-use>`
                : nothing}
              <ms-part-purchase ?current=${open === "buy"} .hass=${this.hass} .entryId=${row.entry_id} .sparePart=${part}></ms-part-purchase>
            </div>`
          : nothing}
        ${this._renderFormLine(row, write ? open : null, counted, mode, L)}
      </div>`;
  }

  render() {
    if (!this.hass) return nothing;
    const L = langOf(this.hass);
    const write = canWrite(this.hass.user, this._settings.access);
    const found = this._shown();
    return html`
      ${this.find && !this._hosted
        ? html`<label class="find">
            <ha-icon icon="mdi:barcode-scan"></ha-icon>
            <input
              type="search"
              class="find-input"
              enterkeyhint="search"
              autocomplete="off"
              aria-label=${t("parts_find_placeholder", L)}
              placeholder=${t("parts_find_placeholder", L)}
              .value=${this._query}
              @input=${(e: Event) => this._onQuery((e.target as HTMLInputElement).value)}
              @keydown=${(e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); this._onFind(); } }}
            />
          </label>`
        : nothing}
      ${found === null
        ? html`<div class="empty">…</div>`
        : found.rows.length === 0
        ? this._hosted
          ? nothing
          : html`<div class="empty">${found.code
              ? t("parts_code_unknown", L).replace("{code}", found.code)
              : this._query.trim() ? t("parts_find_none", L) : t("parts_card_empty", L)}</div>`
        : html`<div class="rows">${found.rows.map((row) => this._renderRow(row, write, L))}</div>`}
    `;
  }

  static styles = [expiryChipStyles, css`
    :host {
      display: block;
      container-type: inline-size;
      container-name: parts-list;
    }
    .find {
      position: relative;
      display: block;
      margin: 0 0 8px;
    }
    .find ha-icon {
      position: absolute;
      inset-inline-start: 10px;
      top: 50%;
      transform: translateY(-50%);
      --mdc-icon-size: 18px;
      color: var(--secondary-text-color);
      pointer-events: none;
    }
    .find-input {
      box-sizing: border-box;
      width: 100%;
      height: 40px;
      /* The room for the icon is at the inline start, where the icon is:
         as a left padding it left the text under the icon in Hebrew and
         Arabic (bug review 2026-12-05, U10-12). */
      padding: 0 10px;
      padding-inline-start: 36px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font: inherit;
      font-size: 14px;
    }
    .find-input:focus {
      outline: none;
      border-color: var(--primary-color);
    }
    /* Three columns every row shares (subgrid): the part, its stock, its
       buttons. So the amounts and the buttons stand under each other. */
    .rows {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto;
      column-gap: 12px;
    }
    .row {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      grid-template-areas:
        "main stock actions"
        "form form form";
      align-items: center;
      padding: 10px 0;
      border-top: 1px solid var(--divider-color);
    }
    .row:first-child {
      border-top: none;
    }
    .main {
      grid-area: main;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .name {
      font-size: 14px;
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .name.link {
      align-self: flex-start;
      padding: 0;
      border: none;
      background: none;
      color: var(--primary-text-color);
      font: inherit;
      font-size: 14px;
      font-weight: 500;
      line-height: 1.3;
      text-align: start;
      cursor: pointer;
    }
    .name.link:hover {
      color: var(--primary-color);
    }
    .name.link:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 2px 8px;
      min-width: 0;
    }
    .sub {
      font-size: 12px;
      line-height: 1.3;
      color: var(--secondary-text-color);
      overflow-wrap: anywhere;
    }
    .meta .expiry-chip {
      margin-left: 0;
    }
    .stock {
      grid-area: stock;
      justify-self: end;
      font-size: 14px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .row.low .stock {
      color: var(--warning-color, #ff9800);
      font-weight: 500;
    }
    .low-icon {
      --mdc-icon-size: 16px;
      vertical-align: -3px;
      margin-inline-end: 2px;
    }
    /* Use, then Bought, from the right edge: a part with nothing left to
       use keeps Bought in the same place as the rows above it. */
    .actions {
      grid-area: actions;
      display: flex;
      justify-content: flex-end;
      gap: 6px;
    }
    .form {
      grid-area: form;
      min-width: 0;
      padding-top: 6px;
    }
    .form.not-counted {
      font-size: 13px;
      line-height: 1.4;
      color: var(--secondary-text-color);
    }
    .empty {
      padding: 12px 0;
      color: var(--secondary-text-color);
      font-size: 14px;
    }
    /* A narrow card or a phone: the buttons take a line of their own, in
       every row alike, under the amount they change. */
    @container parts-list (max-width: 400px) {
      .rows {
        grid-template-columns: minmax(0, 1fr) auto;
      }
      .row {
        grid-template-areas:
          "main stock"
          "actions actions"
          "form form";
      }
      .actions {
        padding-top: 8px;
        gap: 8px;
        --part-pill-height: 36px;
        --part-pill-font-size: 13px;
        --part-pill-pad: 14px;
      }
    }
    /* No subgrid (an old WebView): each row lays its own columns out. */
    @supports not (grid-template-columns: subgrid) {
      .rows {
        display: block;
      }
      .row {
        grid-template-columns: minmax(0, 1fr) auto auto;
        column-gap: 12px;
      }
      @container parts-list (max-width: 400px) {
        .row {
          grid-template-columns: minmax(0, 1fr) auto;
        }
      }
    }
  `];
}

if (!customElements.get("maintenance-parts-list")) {
  customElements.define("maintenance-parts-list", MaintenancePartsList);
}
