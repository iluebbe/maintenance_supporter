/**
 * Spare parts & consumables section on the object detail page.
 *
 * Shows the object's parts list (stock badge, storage location, identifiers,
 * shopping link), lets admins add/edit/delete parts, adjust stock
 * (inventory correction / manual restock), use some outside a task
 * (#226, ms-part-use) and record a purchase (#238, ms-part-purchase).
 * Follows the documents-section
 * conventions: standalone LitElement fed by the panel, native <input>s in the
 * inline form (the ha-textfield-in-custom-panel trap), t() i18n.
 *
 * After a create/delete (entity set changes → backend reloads the entry) it
 * fires "parts-changed" so the panel re-fetches objects; what a stock
 * adjustment booked is shown at once from the WS response, laid over the
 * part without writing into the panel's object (`_booked`).
 */

import { LitElement, html, css, nothing } from "lit";
import { altGtinsList, altGtinsText } from "../helpers/part-codes";
import { checkField } from "../helpers/check-field";
import { expiryChipStyles, renderExpiryChip } from "../helpers/part-expiry";
import { isPartLink } from "../helpers/url";
import { property, state } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import { t, ensureLocale, langOf, formatCost, formatDate, formatNumber, formatQty, storedUnit, unitLabel } from "../styles";
import { reuseWaitingText } from "../helpers/part-reuse";
import { runWs } from "../helpers/ws-run";
import { orderText } from "../helpers/part-order";
import type { HomeAssistant, MaintenancePart } from "../types";
import { packagesBought, partCostMode, restockUnits, unitPrice, type PartsCostMode } from "../helpers/parts-cost";
// Per-part document links (v2.26) — the task-documents component in part mode.
import "./task-documents";
// #226: use some outside a task.
import "./ms-part-use";
import type { PartUsedDetail } from "./ms-part-use";
// #238: a purchase at any time, with what was paid.
import "./ms-part-purchase";
import type { PartBoughtDetail, PartFormKind, PartFormOpenDetail } from "./ms-part-purchase";
import "./ms-part-quick-form";
import type { QuickCommitDetail } from "./ms-part-quick-form";
import { confirmAction } from "../helpers/confirm";
import { notice } from "../helpers/notice";
import { renderNotesMarkdown } from "../helpers/notes-markdown";
import { typed } from "../helpers/typed-value";
// #265: several parts ordered by e-mail in one message.
import { isMailOrderPart, orderMails } from "../helpers/order-mail";

/** #208: what readies a used part again (helpers/parts.py REUSE_KINDS). */
export const REUSE_KINDS = ["charge", "sharpen", "clean", "dry", "refill", "restore"] as const;
/** helpers/parts.py MAX_PART_NOTES — both pinned by tests/test_frontend_const_parity.py. */
export const MAX_PART_NOTES = 500;

interface PartForm {
  id?: string;
  name: string;
  vendor: string;
  mpn: string;
  gtin: string;
  /** #294: the further barcodes, separated by commas. */
  alt_gtins: string;
  storage_location: string;
  product_url: string;
  unit: string;
  cost: string;
  stock: string;
  /** #208: "" = used up, else what readies a used one again. */
  reuse: string;
  restoring: string;
  /** D#292: days a newly bought one keeps; "" = it does not expire. */
  shelf_life_days: string;
  /** #222: "" = the household setting, else "purchase" / "use". */
  cost_mode: string;
  reorder_threshold: string;
  restock_quantity: string;
  package_size: string;
  auto_buy_task: boolean;
  notes: string;
}

const EMPTY_FORM: PartForm = {
  name: "",
  vendor: "",
  mpn: "",
  gtin: "",
  alt_gtins: "",
  storage_location: "",
  product_url: "",
  unit: "",
  cost: "",
  stock: "",
  reuse: "",
  restoring: "",
  shelf_life_days: "",
  cost_mode: "",
  reorder_threshold: "",
  restock_quantity: "",
  package_size: "",
  auto_buy_task: true,
  notes: "",
};

/** The small forms a part's actions open on the shelf: the two the other
 *  parts lists have, and the three only the shelf offers. */
type ShelfFormKind = PartFormKind | "order" | "dispose" | "adjust";

export class MaintenancePartsSection extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public entryId!: string;
  @property({ attribute: false }) public parts: MaintenancePart[] = [];
  @property({ type: Boolean }) public canWrite = false;
  @property({ attribute: false }) public currencySymbol = "€";
  /** #222: the household's mode — what "as in Settings" stands for. */
  @property({ attribute: false }) public partsCostMode: PartsCostMode = "purchase";
  /** The battery fleet's cells count when bought whatever is chosen (S-6),
   *  so its parts offer no choice. */
  @property({ type: Boolean }) public fleet = false;
  /** #262: the objects a part of this one can move to. */
  @property({ attribute: false }) public moveTargets: { entry_id: string; name: string }[] = [];

  @state() private _editing: PartForm | null = null;
  /** The form as it was opened — an edit sends the stock only when changed. */
  private _opened: PartForm | null = null;
  @state() private _busy = false;
  @state() private _error = "";
  /** The one open small form of the shelf: which part, and which of its
   *  actions (Use #226, Bought #238, Ordered #261, Dispose #218, Adjust
   *  stock). Each had a field and a state of its own in the part's row. */
  @state() private _formFor: { id: string; kind: ShelfFormKind } | null = null;
  @state() private _docsFor: string | null = null;
  /** #262: the object chosen in the open form's "Move to" list. */
  @state() private _moveTo = "";
  /** #265: the parts ticked for an order e-mail. */
  @state() private _mailPick: ReadonlySet<string> = new Set();
  /** What the server booked for a part since the parent last handed it
   *  over, by part id: the counts after a correction, a use, a purchase,
   *  "ready again" or a disposal, and an order placed or cancelled. Shown at
   *  once; the panel's refresh follows (parts-changed). The counts were
   *  written into the parent's objects, so whatever else drew the same
   *  object changed with it without being told (phase 4). An entry stands
   *  for the object it was booked on (`of`) and goes when the parent hands
   *  over another one for that part. */
  @state() private _booked: ReadonlyMap<string, { of: MaintenancePart; patch: Partial<MaintenancePart> }> = new Map();
  /** `parts` with what was booked laid over it: what the section draws. */
  private _shown: MaintenancePart[] = [];
  /** The parent's object behind a part of `_shown` that was laid over. */
  private readonly _sourceOf = new WeakMap<MaintenancePart, MaintenancePart>();

  private get _lang(): string {
    return langOf(this.hass);
  }

  public connectedCallback(): void {
    super.connectedCallback();
    // Lazy-load the locale bundle for t() (same pattern as documents-section).
    void ensureLocale(this._lang).then(() => this.requestUpdate());
  }

  /** The object page reuses this element from object to object. A form
   *  left open went along: "Add part" typed on one object was saved on the
   *  next, and an edit sent that one's id with the first one's part (bug
   *  audit 2026-11-14, F9-7). What is open belongs to the object it was
   *  opened on. */
  protected willUpdate(changed: Map<string, unknown>): void {
    super.willUpdate(changed);
    if (!this.hasUpdated || changed.has("parts") || changed.has("_booked")) this._layBooked();
    // The part whose edit form is open is gone (deleted or moved, here or
    // by somebody else). The form is drawn at its part's row, so it went
    // with the row, but still counted as open and kept "Add part" hidden
    // (bug review 2026-12-05, U10-6).
    const editedId = this._editing?.id;
    if (changed.has("parts") && editedId && !this.parts.some((p) => p.id === editedId)) {
      this._editing = null;
      this._moveTo = "";
    }
    if (!changed.has("entryId") || changed.get("entryId") === undefined) return;
    this._editing = null;
    this._opened = null;
    this._moveTo = "";
    this._formFor = null;
    this._docsFor = null;
    this._mailPick = new Set();
    this._error = "";
  }

  /** `_shown` from `parts` and `_booked`. What was booked on an object the
   *  parent no longer hands over is dropped: its newer object stands. A
   *  part nothing was booked for is the parent's own object, unchanged. */
  private _layBooked(): void {
    let booked = this._booked;
    if (booked.size) {
      const current = new Set(this.parts);
      const kept = new Map([...booked].filter(([, entry]) => current.has(entry.of)));
      if (kept.size !== booked.size) this._booked = booked = kept;
    }
    this._shown = booked.size
      ? this.parts.map((part) => {
          const entry = booked.get(part.id);
          if (!entry) return part;
          const shown = { ...part, ...entry.patch };
          this._sourceOf.set(shown, part);
          return shown;
        })
      : this.parts;
  }

  /** The server booked this for `part`: shown at once, without writing to
   *  the parent's object. `part` is a row's part (of `_shown`) or the
   *  parent's own. Booked on an object the parent has replaced meanwhile,
   *  it shows nothing, as a write to that object showed nothing. */
  private _book(part: MaintenancePart, patch: Partial<MaintenancePart>): void {
    const of = this._sourceOf.get(part) ?? part;
    if (!this.parts.includes(of)) return;
    const before = this._booked.get(of.id);
    const next = new Map(this._booked);
    next.set(of.id, { of, patch: { ...(before?.of === of ? before.patch : {}), ...patch } });
    this._booked = next;
  }

  /** #265: the parts that can go into an order e-mail. Ticking starts at two:
   *  a single one has its own e-mail behind its name. */
  private get _mailParts(): MaintenancePart[] {
    const parts = this._shown.filter((p) => isMailOrderPart(p));
    return parts.length >= 2 ? parts : [];
  }

  private _toggleMailPick(part: MaintenancePart, on: boolean): void {
    const next = new Set(this._mailPick);
    if (on) next.add(part.id);
    else next.delete(part.id);
    this._mailPick = next;
  }

  /** #265: one link per supplier address for the ticked parts. A sent one
   *  unticks its parts — after the click, since removing the link before
   *  the browser follows it would cancel the e-mail. */
  private _renderMailBar(mailParts: MaintenancePart[]) {
    const L = this._lang;
    const mails = orderMails(mailParts.filter((p) => this._mailPick.has(p.id)));
    if (!mails.length) return nothing;
    return html`
      <div class="mail-bar">
        ${mails.map(
          (m) => html`<a class="mail-order" href=${m.url} target="_blank" rel="noopener noreferrer"
            @click=${() => setTimeout(() => {
              const next = new Set(this._mailPick);
              for (const id of m.partIds) next.delete(id);
              this._mailPick = next;
            })}
            ><ha-icon icon="mdi:email-fast-outline"></ha-icon>${t("part_mail_order", L)
              .replace("{n}", formatNumber(m.partIds.length, L, 0))
              .replace("{address}", m.address)}</a>`,
        )}
        <ha-icon-button class="mail-clear" title=${t("part_mail_clear", L)} @click=${() => (this._mailPick = new Set())}
          ><ha-icon icon="mdi:close"></ha-icon
        ></ha-icon-button>
      </div>
    `;
  }

  private _notifyChanged(): void {
    this.dispatchEvent(new CustomEvent("parts-changed", { bubbles: true, composed: true }));
  }

  /** helpers/ws-run runWs bound to the busy flag and the error line;
   *  undefined = refused (the reason is on the error line). */
  private _send<T>(msg: Record<string, unknown>): Promise<T | null | undefined> {
    const entryId = this.entryId;
    this._error = "";
    return runWs<T>(this, msg, {
      busy: (b) => { this._busy = b; },
      onError: (m) => { if (entryId === this.entryId) this._error = m; },
    });
  }

  /** Which opening of the edit form this is: a save that answers late does
   *  not throw away the form opened since (bug round 2026-12-22, K2). */
  private _formSession = 0;

  private _openAdd(): void {
    this._formSession++;
    this._editing = { ...EMPTY_FORM };
    this._opened = null;
    this._moveTo = "";
    this._formFor = null;
    this._error = "";
    this._revealEditForm();
  }

  /** #262: move the part being edited to the chosen object, with its
   *  stock, the links of the tasks that use it and its history. */
  private async _move(): Promise<void> {
    const f = this._editing;
    if (this._busy || !f?.id || !this._moveTo) return;
    const session = this._formSession;
    const result = await this._send<{ success: boolean }>({
      type: "maintenance_supporter/part/move",
      entry_id: this.entryId,
      part_id: f.id,
      target_entry_id: this._moveTo,
    });
    if (result === undefined) return;
    if (session === this._formSession) {
      this._editing = null;
      this._moveTo = "";
    }
    this._notifyChanged();
  }

  private _openEdit(part: MaintenancePart): void {
    this._formSession++;
    this._editing = {
      id: part.id,
      name: part.name,
      vendor: part.vendor || "",
      mpn: part.mpn || "",
      gtin: part.gtin || "",
      alt_gtins: altGtinsText(part.alt_gtins),
      storage_location: part.storage_location || "",
      product_url: part.product_url || "",
      unit: unitLabel(part.unit, this._lang) || "",
      cost: part.cost != null ? String(part.cost) : "",
      stock: part.stock != null ? String(part.stock) : "",
      reuse: part.reuse || "",
      restoring: part.restoring ? String(part.restoring) : "",
      shelf_life_days: part.shelf_life_days != null ? String(part.shelf_life_days) : "",
      cost_mode: part.cost_mode || "",
      reorder_threshold: part.reorder_threshold != null ? String(part.reorder_threshold) : "",
      restock_quantity: part.restock_quantity != null ? String(part.restock_quantity) : "",
      package_size: part.package_size != null ? String(part.package_size) : "",
      auto_buy_task: !!part.auto_buy_task,
      notes: part.notes || "",
    };
    this._opened = { ...this._editing };
    this._moveTo = "";
    this._formFor = null;
    this._error = "";
    this._revealEditForm();
  }

  private _formValue(f: PartForm): Record<string, unknown> {
    const num = (s: string): number | null => (s.trim() === "" ? null : Number(s));
    return {
      entry_id: this.entryId,
      name: f.name.trim(),
      vendor: f.vendor.trim() || null,
      mpn: f.mpn.trim() || null,
      gtin: f.gtin.trim() || null,
      alt_gtins: altGtinsList(f.alt_gtins),
      storage_location: f.storage_location.trim() || null,
      product_url: f.product_url.trim() || null,
      unit: storedUnit(f.unit, this._lang),
      cost: num(f.cost),
      stock: num(f.stock),
      reuse: f.reuse || null,
      ...(f.reuse ? { restoring: num(f.restoring) ?? 0 } : {}),
      // a reusable part (charged, sharpened, used again) has no expiry
      shelf_life_days: f.reuse ? null : num(f.shelf_life_days),
      ...(this.fleet ? {} : { cost_mode: f.cost_mode || null }),
      reorder_threshold: num(f.reorder_threshold),
      restock_quantity: num(f.restock_quantity),
      package_size: num(f.package_size),
      auto_buy_task: f.auto_buy_task,
      notes: f.notes.trim() || null,
    };
  }

  private async _save(): Promise<void> {
    const f = this._editing;
    if (this._busy || !f || !f.name.trim()) return;
    const session = this._formSession;
    const payload = this._formValue(f);
    const opened = this._opened;
    if (f.id && opened) {
      // Only a count the form changed: stock and pile move with every
      // completion and "ready again", and the values from when the form was
      // opened overwrote them (bug audit 2026-10-16, P3).
      if (f.stock === opened.stock) delete payload.stock;
      if (f.restoring === opened.restoring && f.reuse === opened.reuse) delete payload.restoring;
    }
    const type = f.id ? "maintenance_supporter/part/update" : "maintenance_supporter/part/create";
    const result = await this._send<{ part_id?: string }>(f.id ? { type, part_id: f.id, ...payload } : { type, ...payload });
    if (result !== undefined) {
      if (session === this._formSession) this._editing = null;
      this._notifyChanged();
    }
  }

  private async _delete(part: MaintenancePart): Promise<void> {
    // Deleting a part drops its stock tracking, task links and buy reminder —
    // destructive enough to warrant an explicit confirmation (user request).
    const ok = await confirmAction(this.hass, {
      title: t("delete", this._lang),
      message: t("part_delete_confirm", this._lang).replace("{name}", part.name),
      confirmText: t("delete", this._lang),
      danger: true,
    });
    if (!ok) return;
    const result = await this._send<{ success: boolean }>({
      type: "maintenance_supporter/part/delete",
      entry_id: this.entryId,
      part_id: part.id,
    });
    if (result === undefined) return;
    // Its edit form goes with it, at once: left open it hid "Add part"
    // (bug review 2026-12-05, U10-6).
    if (this._editing?.id === part.id) {
      this._editing = null;
      this._moveTo = "";
    }
    this._notifyChanged();
  }

  private async _restock(part: MaintenancePart, qty: number): Promise<void> {
    // Enter + a click on the button (or a double Enter) fired two restocks —
    // the stock went up twice (bug audit 2026-09-26). _send sets _busy before
    // its first await, so the second call lands here and stops.
    if (this._busy) return;
    const result = await this._send<{ stock: number }>({
      type: "maintenance_supporter/part/restock",
      entry_id: this.entryId,
      part_id: part.id,
      delta: qty,
    });
    // A refusal stays in the open form, with the reason.
    if (result === undefined) return;
    this._closePartForm(part.id, "adjust");
    // Instant local feedback; the panel refresh follows via parts-changed.
    this._book(part, { stock: result?.stock });
    this._notifyChanged();
  }

  /** #208: the used ones of a reusable part are ready again (charged,
   *  sharpened, ...) — back from the pile to the stock. */
  private async _readyAgain(part: MaintenancePart): Promise<void> {
    if (this._busy) return;
    const result = await this._send<{ stock: number; restoring: number }>({
      type: "maintenance_supporter/part/ready_again",
      entry_id: this.entryId,
      part_id: part.id,
    });
    if (result) {
      this._book(part, { stock: result.stock, restoring: result.restoring });
      this._notifyChanged();
    }
  }

  /** #218: used ones that cannot be made ready again (a dead cell, a blade
   *  past sharpening) leave the pile without going back to the stock. */
  private async _dispose(part: MaintenancePart, qty: number): Promise<void> {
    if (this._busy) return;
    const result = await this._send<{ stock: number; restoring: number }>({
      type: "maintenance_supporter/part/dispose",
      entry_id: this.entryId,
      part_id: part.id,
      quantity: qty,
    });
    if (result === undefined) return;
    this._closePartForm(part.id, "dispose");
    if (result) {
      this._book(part, { stock: result.stock, restoring: result.restoring });
      this._notifyChanged();
    }
  }

  /** #226: some used outside a task — the counts the server booked. */
  private _onUsed(part: MaintenancePart, detail: PartUsedDetail): void {
    this._book(part, { stock: detail.stock, restoring: detail.restoring });
    this._notifyChanged();
  }

  /** The Use pill: for a counted part with some in stock. */
  private _renderUse(part: MaintenancePart) {
    if (!this.canWrite || !(typeof part.stock === "number" && part.stock > 0)) return nothing;
    return html`<ms-part-use
      ?current=${this._formFor?.id === part.id && this._formFor.kind === "use"}
      data-form-trigger=${`${part.id}|use`}
      .hass=${this.hass}
      .entryId=${this.entryId}
      .sparePart=${part}
    ></ms-part-use>`;
  }

  /** The form a part's action asked for, on a line of its own below the
   *  part's actions. Keyed: another form, or another part's, starts afresh. */
  private _renderPartForm(part: MaintenancePart) {
    if (!this.canWrite || this._formFor?.id !== part.id) return nothing;
    const L = this._lang;
    const kind = this._formFor.kind;
    const onUse = partCostMode(part, this.partsCostMode, this.fleet) === "use";
    const close = () => this._closePartForm(part.id, kind);
    const size = typeof part.package_size === "number" && part.package_size > 0 ? part.package_size : null;
    const stock = typeof part.stock === "number" ? part.stock : 0;
    let form;
    if (kind === "use") {
      form = html`<ms-part-use
        form-only
        .hass=${this.hass}
        .entryId=${this.entryId}
        .sparePart=${part}
        ?notBooked=${onUse}
        @part-used=${(e: CustomEvent<PartUsedDetail>) => this._onUsed(part, e.detail)}
        @part-form-close=${close}
      ></ms-part-use>`;
    } else if (kind === "buy") {
      form = html`<ms-part-purchase
        form-only
        .hass=${this.hass}
        .entryId=${this.entryId}
        .sparePart=${part.on_order ? { ...part, restock_quantity: part.on_order.quantity } : part}
        .currencySymbol=${this.currencySymbol}
        ?onUse=${onUse}
        @part-bought=${(e: CustomEvent<PartBoughtDetail>) => this._onBought(part, e.detail)}
        @part-form-close=${close}
      ></ms-part-purchase>`;
    } else if (kind === "order") {
      // #261: what was ordered (packages of a part bought in packages) and
      // when it arrives; the reminder waits until then.
      form = html`<ms-part-quick-form
        data-kind="order"
        .hass=${this.hass}
        .lang=${L}
        .label=${size ? t("part_bought_packages", L).replace("{size}", formatQty(size, part.unit, L)) : t("part_order_qty", L)}
        .value=${String(packagesBought(part))}
        .dateLabel=${t("part_order_date", L)}
        .hint=${t("part_order_hint", L)}
        .confirmLabel=${t("part_order_confirm", L)}
        confirm-icon="mdi:truck-check-outline"
        .busy=${this._busy}
        .error=${this._error}
        @quick-commit=${(e: CustomEvent<QuickCommitDetail>) => this._order(part, e.detail.amount, e.detail.date)}
        @part-form-close=${close}
      ></ms-part-quick-form>`;
    } else if (kind === "dispose") {
      form = html`<ms-part-quick-form
        data-kind="dispose"
        danger
        .lang=${L}
        .label=${t("part_dispose_how_many", L)}
        .value=${"1"}
        .unit=${part.unit || ""}
        .max=${part.restoring ?? 0}
        .hint=${t("part_dispose_hint", L)}
        .confirmLabel=${t("part_dispose", L)}
        confirm-icon="mdi:trash-can-outline"
        .busy=${this._busy}
        .error=${this._error}
        @quick-commit=${(e: CustomEvent<QuickCommitDetail>) => this._dispose(part, e.detail.amount)}
        @part-form-close=${close}
      ></ms-part-quick-form>`;
    } else {
      // A correction: the count was wrong, or something came or went that
      // was neither used nor bought. A change, up or down; the line below
      // says what the stock will be. One restock is the part's packages ×
      // package size (#98 follow-up). The server books no stock below zero,
      // so the line says zero too: stock 5, change -8 read "New stock: -3"
      // and booked 0 (bug review 2026-12-05, U10-11).
      form = html`<ms-part-quick-form
        data-kind="adjust"
        .lang=${L}
        .label=${t("part_adjust_by", L)}
        .value=${String(restockUnits(part))}
        .unit=${part.unit || ""}
        .check=${(n: number) => n !== 0}
        .preview=${(n: number) => t("part_adjust_new", L).replace("{qty}", formatQty(Math.max(0, Math.round((stock + n) * 1e6) / 1e6), part.unit, L))}
        .confirmLabel=${t("part_restock", L)}
        .busy=${this._busy}
        .error=${this._error}
        @quick-commit=${(e: CustomEvent<QuickCommitDetail>) => this._restock(part, e.detail.amount)}
        @part-form-close=${close}
      ></ms-part-quick-form>`;
    }
    return html`<div class="part-do-form">${keyed(`${part.id}|${kind}`, form)}</div>`;
  }

  /** An error that the open form says itself (the edit form, or one of the
   *  small forms the shelf books for): not a second time above the list. */
  private get _errorInForm(): boolean {
    const kind = this._formFor?.kind;
    return !!this._editing || kind === "order" || kind === "dispose" || kind === "adjust";
  }

  /** A form is closed (booked, cancelled, Escape): the focus goes back to
   *  what opened it instead of nowhere. Only the form that says so: a
   *  booking that comes back after another form was opened left that one
   *  closed (found live: Bought on one part, Use on the next). */
  private _closePartForm(id: string, kind: ShelfFormKind): void {
    const was = this._formFor;
    if (!was || was.id !== id || was.kind !== kind) return;
    this._formFor = null;
    const key = `${was.id}|${was.kind}`;
    void this.updateComplete.then(() =>
      [...(this.shadowRoot?.querySelectorAll<HTMLElement>("[data-form-trigger]") ?? [])]
        .find((el) => el.dataset.formTrigger === key)
        ?.focus(),
    );
  }

  /** An action of a part: its form opens, the same action closes it again. */
  private _togglePartForm(part: MaintenancePart, kind: ShelfFormKind): void {
    const same = this._formFor?.id === part.id && this._formFor.kind === kind;
    this._formFor = same ? null : { id: part.id, kind };
    this._error = "";
    if (same) return;
    void this.updateComplete.then(() =>
      this.shadowRoot?.querySelector(".part-do-form")?.scrollIntoView({ block: "nearest" }),
    );
  }

  /** The edit form is shown: in view, the name ready to type. */
  private _revealEditForm(): void {
    void this.updateComplete.then(() => {
      const form = this.shadowRoot?.querySelector<HTMLElement>(".part-form");
      form?.scrollIntoView({ block: "nearest" });
      form?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    });
  }

  /** #238: bought — the stock the server booked; the panel reloads for
   *  the done buy task and the spending. */
  private _onBought(part: MaintenancePart, detail: PartBoughtDetail): void {
    this._book(part, { stock: detail.stock });
    this._notifyChanged();
  }

  /** The Bought… pill: for a counted part, an empty one too. */
  private _renderBought(part: MaintenancePart) {
    if (!this.canWrite || typeof part.stock !== "number") return nothing;
    return html`<ms-part-purchase
      ?current=${this._formFor?.id === part.id && this._formFor.kind === "buy"}
      data-form-trigger=${`${part.id}|buy`}
      .hass=${this.hass}
      .entryId=${this.entryId}
      .sparePart=${part}
    ></ms-part-purchase>`;
  }

  private _renderDispose(part: MaintenancePart, L: string) {
    const open = this._formFor?.id === part.id && this._formFor.kind === "dispose";
    return html`<button class="ready-again dispose ${open ? "current" : ""}" title=${t("part_dispose_hint", L)}
      aria-expanded=${open ? "true" : "false"} data-form-trigger=${`${part.id}|dispose`} .disabled=${this._busy}
      @click=${() => this._togglePartForm(part, "dispose")}>
      <ha-icon icon="mdi:trash-can-outline"></ha-icon>${t("part_dispose", L)}
    </button>`;
  }

  /** #261: the part was ordered and arrives later. */
  private async _order(part: MaintenancePart, qty: number, date: string): Promise<void> {
    if (this._busy) return;
    const result = await this._send<{ on_order: MaintenancePart["on_order"] }>({
      type: "maintenance_supporter/part/order",
      entry_id: this.entryId,
      part_id: part.id,
      quantity: qty,
      ...(date ? { expected_date: date } : {}),
    });
    if (result === undefined) return;
    this._closePartForm(part.id, "order");
    this._book(part, { on_order: result?.on_order ?? { quantity: qty, expected: date || null } });
    this._notifyChanged();
  }

  /** #261: the order fell through. */
  private async _cancelOrder(part: MaintenancePart): Promise<void> {
    if (this._busy) return;
    const result = await this._send<{ success: boolean }>({
      type: "maintenance_supporter/part/order_cancel",
      entry_id: this.entryId,
      part_id: part.id,
    });
    if (result === undefined) return;
    this._book(part, { on_order: null });
    this._notifyChanged();
  }

  /** #261: the order of a part: what is on order and until when, or the
   *  pill that opens the form to record one. */
  private _renderOrder(part: MaintenancePart, L: string) {
    const order = part.on_order;
    if (order) {
      const text = orderText(order, L);
      return html`<div class="part-waiting part-order">
        <span class="waiting-badge order-badge" title=${t("part_order_hint", L)}
          ><ha-icon icon="mdi:truck-delivery-outline"></ha-icon>${text}</span
        >
        ${this.canWrite
          ? html`<button class="ready-again dispose order-cancel" .disabled=${this._busy} @click=${() => this._cancelOrder(part)}>
              <ha-icon icon="mdi:close"></ha-icon>${t("part_order_cancel", L)}
            </button>`
          : nothing}
      </div>`;
    }
    if (!this.canWrite || this.fleet) return nothing;
    const open = this._formFor?.id === part.id && this._formFor.kind === "order";
    return html`<div class="part-waiting part-order">
      <button class="ready-again dispose order-open ${open ? "current" : ""}" title=${t("part_order_hint", L)}
        aria-expanded=${open ? "true" : "false"} data-form-trigger=${`${part.id}|order`} .disabled=${this._busy}
        @click=${() => this._togglePartForm(part, "order")}>
        <ha-icon icon="mdi:truck-delivery-outline"></ha-icon>${t("part_order_btn", L)}
      </button>
    </div>`;
  }

  private _identLine(part: MaintenancePart): string {
    const more = part.alt_gtins?.length ? ` +${part.alt_gtins.length}` : "";
    return [part.vendor, part.mpn ? `MPN: ${part.mpn}` : "", part.gtin ? `GTIN: ${part.gtin}${more}` : ""]
      .filter(Boolean)
      .join(" · ");
  }

  private _renderRow(part: MaintenancePart, picking = false) {
    const L = this._lang;
    const tracked = part.stock !== null && part.stock !== undefined;
    const ident = this._identLine(part);
    const docsOpen = this._docsFor === part.id;
    const use = this._renderUse(part), bought = this._renderBought(part), order = this._renderOrder(part, L);
    const form = this._renderPartForm(part);
    return html`
      <div class="part-row ${part.is_low ? "low" : ""} ${form !== nothing ? "form-open" : ""}">
        ${picking
          ? isMailOrderPart(part)
            ? checkField({ inputCls: "mail-pick", title: t("part_mail_pick", L), checked: this._mailPick.has(part.id),
                onChange: (e: Event) => this._toggleMailPick(part, (e.target as HTMLInputElement).checked) }, nothing)
            : html`<span class="mail-pick"></span>`
          : nothing}
        <ha-icon class="part-icon" icon=${part.is_low ? "mdi:cart-arrow-down" : "mdi:package-variant-closed"}></ha-icon>
        <div class="part-main">
          <div class="part-name">
            ${isPartLink(part.shopping_url)
              ? html`<a href=${part.shopping_url} target="_blank" rel="noopener noreferrer">${part.name}</a>`
              : part.name}
            ${tracked
              ? html`<span class="stock-badge ${part.is_low ? "low" : ""}"
                  >${formatQty(part.stock!, part.unit, L)}${part.reorder_threshold != null
                    ? html`<span class="threshold">/${formatNumber(part.reorder_threshold, L)}</span>`
                    : nothing}</span
                >`
              : nothing}
            ${tracked ? renderExpiryChip(part.batches, part.unit, L) : nothing}
          </div>
          ${tracked && part.reuse && (part.restoring ?? 0) > 0
            ? html`<div class="part-waiting">
                <span class="waiting-badge">${reuseWaitingText(part.reuse, part.restoring!, L)}</span>
                ${this.canWrite
                  ? html`<button class="ready-again" title=${t("part_ready_again_hint", L)} .disabled=${this._busy}
                        @click=${() => this._readyAgain(part)}>
                        <ha-icon icon="mdi:check"></ha-icon>${t(`part_reuse_${part.reuse}`, L)}
                      </button>
                      ${this._renderDispose(part, L)}`
                  : nothing}
              </div>`
            : nothing}
          ${(part.short_for ?? []).map(
            (row) => html`<div class="part-short-for">
              <ha-icon icon="mdi:timer-sand-complete"></ha-icon>${t("part_short_for_task", L)
                .replace("{task}", row.task_name)
                .replace("{date}", formatDate(row.due, L))
                .replace("{usable}", formatQty(row.usable, part.unit, L))
                .replace("{needed}", formatQty(row.needed, part.unit, L))}
            </div>`,
          )}
          ${use !== nothing || bought !== nothing || order !== nothing
            ? html`<div class="part-do"
                @part-form-open=${(e: CustomEvent<PartFormOpenDetail>) => this._togglePartForm(part, e.detail.kind)}
              >${use}${bought}${order}</div>`
            : nothing}
          ${form}
          <div class="part-meta">
            ${ident ? html`<span>${ident}</span>` : nothing}
            ${part.storage_location
              ? html`<span class="loc"><ha-icon icon="mdi:map-marker-outline"></ha-icon>${part.storage_location}</span>`
              : nothing}
          </div>
          ${part.notes ? html`<div class="part-notes">${renderNotesMarkdown(part.notes)}</div>` : nothing}
        </div>
        <ha-icon-button
          title=${t("documents", L)}
          class=${docsOpen ? "docs-open" : ""}
          @click=${() => (this._docsFor = docsOpen ? null : part.id)}
          ><ha-icon icon="mdi:paperclip"></ha-icon
        ></ha-icon-button>
        ${this.canWrite
          ? html`
              <ha-icon-button
                title=${t("part_restock", L)}
                class=${this._formFor?.id === part.id && this._formFor.kind === "adjust" ? "docs-open" : ""}
                data-form-trigger=${`${part.id}|adjust`}
                .disabled=${this._busy}
                @click=${() => this._togglePartForm(part, "adjust")}
                ><ha-icon icon="mdi:plus-minus-variant"></ha-icon
              ></ha-icon-button>
              <ha-icon-button title=${t("edit", L)} .disabled=${this._busy} @click=${() => this._openEdit(part)}
                ><ha-icon icon="mdi:pencil"></ha-icon
              ></ha-icon-button>
              <ha-icon-button title=${t("delete", L)} .disabled=${this._busy} @click=${() => this._delete(part)}
                ><ha-icon icon="mdi:delete-outline"></ha-icon
              ></ha-icon-button>
            `
          : nothing}
      </div>
      ${this._editing?.id === part.id ? html`<div class="part-edit">${this._renderForm()}</div>` : nothing}
      ${docsOpen
        ? html`<div class="part-docs">
            <maintenance-task-documents
              .hass=${this.hass}
              .entryId=${this.entryId}
              .partId=${part.id}
              .canWrite=${this.canWrite}
            ></maintenance-task-documents>
          </div>`
        : nothing}
    `;
  }

  private _field(label: string, key: keyof PartForm, opts: { type?: string; placeholder?: string; wide?: boolean } = {}) {
    const f = this._editing!;
    return html`
      <label class="form-field ${opts.wide ? "wide" : ""}">
        <span>${label}</span>
        <input
          type=${opts.type || "text"}
          .value=${typed(String(f[key] ?? ""))}
          placeholder=${opts.placeholder || ""}
          @input=${(e: Event) => {
            (this._editing as unknown as Record<string, unknown>)[key] = (e.target as HTMLInputElement).value;
            this.requestUpdate();
          }}
        />
      </label>
    `;
  }

  /** #222: when this part counts as spending — the household's choice
   *  unless the part makes its own (pool chemicals in the year they were
   *  bought, bulbs in the room where they went in). */
  private _renderCostMode(L: string) {
    const f = this._editing!;
    const modeName = (mode: string) => t(mode === "use" ? "settings_parts_cost_use" : "settings_parts_cost_purchase", L);
    return html`
      <label class="form-field span-2">
        <span>${t("part_cost_mode", L)}</span>
        <select
          class="cost-mode-select"
          .value=${f.cost_mode}
          @change=${(e: Event) => {
            this._editing = { ...this._editing!, cost_mode: (e.target as HTMLSelectElement).value };
          }}
        >
          <option value="" ?selected=${!f.cost_mode}>${t("part_cost_mode_house", L).replace("{mode}", modeName(this.partsCostMode))}</option>
          <option value="purchase" ?selected=${f.cost_mode === "purchase"}>${modeName("purchase")}</option>
          <option value="use" ?selected=${f.cost_mode === "use"}>${modeName("use")}</option>
        </select>
      </label>
      <div class="form-hint">${t("part_cost_mode_hint", L)}</div>
    `;
  }

  private _renderForm() {
    const L = this._lang;
    const f = this._editing!;
    return html`
      <div class="part-form">
        <div class="form-grid form-group group-what">
          <div class="form-group-title">${t("part_group_what", L)}</div>
          ${this._field(t("part_name", L), "name")}
          ${this._field(t("part_vendor", L), "vendor")}
          ${this._field("MPN", "mpn")}
          ${this._field("GTIN / EAN", "gtin", { placeholder: "4006381333931" })}
          ${this._field(t("part_alt_gtins", L), "alt_gtins", { placeholder: "036000291452, 5012345678900", wide: true })}
          <div class="form-hint">${t("part_alt_gtins_hint", L)}</div>
          ${this._field(t("part_storage_location", L), "storage_location")}
          ${this._field(t("part_product_url", L), "product_url", { placeholder: "https://… / mailto:…" })}
        </div>
        <div class="form-grid form-group group-stock">
          <div class="form-group-title">${t("part_group_stock", L)}</div>
          ${this._field(t("part_stock", L), "stock", { type: "number" })}
          ${this._field(t("part_unit", L), "unit")}
          ${this._field(t("part_reorder_threshold", L), "reorder_threshold", { type: "number" })}
          <label class="form-field row-start">
            <span>${t("part_reuse", L)}</span>
            <select
              class="reuse-select"
              .value=${f.reuse}
              @change=${(e: Event) => {
                this._editing = { ...this._editing!, reuse: (e.target as HTMLSelectElement).value };
              }}
            >
              <option value="" ?selected=${!f.reuse}>${t("part_reuse_none", L)}</option>
              ${REUSE_KINDS.map(
                (kind) => html`<option value=${kind} ?selected=${f.reuse === kind}>${t(`part_reuse_${kind}`, L)}</option>`,
              )}
            </select>
          </label>
          ${f.reuse ? this._field(t("part_restoring", L), "restoring", { type: "number" }) : nothing}
          ${f.reuse ? html`<div class="form-hint">${t("part_reuse_hint", L)}</div>` : nothing}
          ${f.reuse ? nothing : this._field(t("part_shelf_life", L), "shelf_life_days", { type: "number" })}
          ${f.reuse ? nothing : html`<div class="form-hint">${t("part_shelf_life_hint", L)}</div>`}
        </div>
        <div class="form-grid form-group group-buying">
          <div class="form-group-title">${t("part_group_buying", L)}</div>
          ${this._field(t("part_cost", L), "cost", { type: "number" })}
          ${this._field(t("part_package_size", L), "package_size", { type: "number" })}
          ${this._field(
            f.package_size.trim() ? t("part_restock_packages", L) : t("part_restock_quantity", L),
            "restock_quantity",
            { type: "number" },
          )}
          ${checkField({ cls: "form-field checkbox", checked: f.auto_buy_task, onChange: (e: Event) => {
            this._editing = { ...f, auto_buy_task: (e.target as HTMLInputElement).checked };
          } }, html`<span>${t("part_auto_buy", L)}</span>`)}
          ${f.package_size.trim()
            ? html`<div class="form-hint">${t("part_package_hint", L)}</div>`
            : nothing}
          ${this.fleet ? nothing : this._renderCostMode(L)}
        </div>
        <div class="form-grid form-group group-notes">
          <!-- Documented and searched since the parts feature, but the form
               never had a field — only the API and imports could set it
               (audit 2026-09-28). -->
          <label class="form-field notes">
            <span>${t("notes_label", L)}</span>
            <textarea
              rows="2"
              maxlength=${MAX_PART_NOTES}
              .value=${f.notes}
              @input=${(e: Event) => {
                this._editing = { ...this._editing!, notes: (e.target as HTMLTextAreaElement).value };
              }}
            ></textarea>
          </label>
          <div class="form-hint">${t("notes_markdown_hint", L)}</div>
        </div>
        ${f.id && !this.fleet && this.moveTargets.length
          ? html`
              <div class="part-move">
                <label class="form-field">
                  <span>${t("part_move_label", L)}</span>
                  <select
                    class="move-select"
                    .value=${this._moveTo}
                    @change=${(e: Event) => {
                      this._moveTo = (e.target as HTMLSelectElement).value;
                    }}
                  >
                    <option value="" ?selected=${!this._moveTo}>${t("part_move_choose", L)}</option>
                    ${this.moveTargets.map(
                      (o) => html`<option value=${o.entry_id} ?selected=${this._moveTo === o.entry_id}>${o.name}</option>`,
                    )}
                  </select>
                </label>
                <ha-button class="move-btn" appearance="plain" .disabled=${this._busy || !this._moveTo} @click=${() => this._move()}
                  >${t("part_move_btn", L)}</ha-button
                >
                <div class="form-hint">${t("part_move_hint", L)}</div>
              </div>
            `
          : nothing}
        ${this._error ? notice("error", this._error) : nothing}
        <div class="form-actions">
          <ha-button appearance="plain" @click=${() => (this._editing = null)}>${t("cancel", L)}</ha-button>
          <ha-button .disabled=${this._busy || !f.name.trim()} @click=${() => this._save()}
            >${t("save", L)}</ha-button
          >
        </div>
      </div>
    `;
  }

  /** Inventory value = Σ unit cost × tracked stock (#104). Parts without a
   *  price or without tracked stock contribute nothing; null = no part has
   *  both, so the chip stays hidden rather than showing a misleading 0. */
  private _inventoryValue(): number | null {
    let sum = 0, any = false;
    for (const p of this._shown) {
      // Per unit: a package price spread over its contents (#98 follow-up).
      const cost = unitPrice(p);
      const stock = typeof p.stock === "number" ? p.stock : null;
      if (cost !== null && stock !== null) { sum += cost * stock; any = true; }
    }
    return any ? sum : null;
  }

  protected render() {
    const L = this._lang;
    if (!this.parts.length && !this.canWrite) return nothing;
    const mailParts = this._mailParts;
    return html`
      <div class="section-head">
        <h3>
          <ha-icon icon="mdi:package-variant"></ha-icon>
          ${t("parts_section", L)} (${this.parts.length})
          ${this._inventoryValue() !== null
            ? html`<span class="inventory-value" title=${t("parts_inventory_value", L)}
                >${t("parts_inventory_value", L)}:
                ${formatCost(this._inventoryValue()!, this.currencySymbol, L)}</span>`
            : nothing}
        </h3>
        ${this.canWrite && !this._editing
          ? html`<ha-button appearance="plain" @click=${() => this._openAdd()}>
              <ha-icon icon="mdi:plus"></ha-icon> ${t("part_add", L)}
            </ha-button>`
          : nothing}
      </div>
      ${this._error && !this._errorInForm ? notice("error", this._error) : nothing}
      ${this._editing && !this._editing.id ? this._renderForm() : nothing}
      ${this._renderMailBar(mailParts)}
      ${this._shown.map((part) => this._renderRow(part, mailParts.length > 0))}
    `;
  }

  static styles = css`
    ${expiryChipStyles}
    /* D#292: too little of it will be good when a task is due */
    .part-short-for {
      display: flex;
      align-items: flex-start;
      gap: 4px;
      margin-top: 2px;
      font-size: 12px;
      line-height: 1.4;
      color: var(--warning-color, #ff9800);
    }
    .part-short-for ha-icon {
      --mdc-icon-size: 14px;
      flex: none;
      margin-top: 1px;
    }
    :host {
      display: block;
      margin: 12px 0;
      container-type: inline-size;
    }
    /* What can be done with a part, on a line of its own: Use, Bought and
       Ordered start at the same place in every row. They stood behind the
       name, the stock and the expiry date, so wherever those ended. */
    .part-do {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 8px;
      margin-top: 6px;
    }
    .part-do .part-order {
      margin-top: 0;
    }
    /* #226/#238: the open form, below the actions. The row's icons then
       stay at the part's name instead of the middle of the form, and on a
       narrow shelf they step down a line to give the form the width. */
    .part-row.form-open {
      align-items: flex-start;
    }
    .part-row.form-open .part-icon {
      margin-top: 12px;
    }
    .part-row.form-open .part-main {
      padding-top: 10px;
    }
    .part-row.form-open .mail-pick {
      margin-top: 15px;
    }
    /* A phone: the row's four icon buttons took half the width and left
       the part a column of some 100 px, its name a word per line and its
       actions one above the other. They stand below the part, in every row. */
    @container (max-width: 520px) {
      /* div.: the row's own rule further down centres its items */
      div.part-row {
        flex-wrap: wrap;
        justify-content: flex-end;
        align-items: flex-start;
      }
      /* the icon (and a mail tick) beside it, nothing else on that line */
      .part-row .part-main {
        flex: 1 1 calc(100% - 70px);
      }
      .part-row.form-open .part-icon,
      .part-row.form-open .mail-pick {
        margin-top: 0;
      }
      .part-row.form-open .part-main {
        padding-top: 0;
      }
      .part-row ha-icon-button {
        --ha-icon-button-size: 40px;
        --mdc-icon-button-size: 40px;
      }
      .part-do {
        --part-pill-height: 36px;
        --part-pill-font-size: 13px;
        --part-pill-pad: 14px;
      }
      .part-do .ready-again,
      .part-waiting .ready-again {
        min-height: 36px;
        padding: 2px 14px;
        font-size: 13px;
        border-radius: 999px;
      }
    }
    .inventory-value {
      margin-left: 8px;
      font-size: 0.75em;
      font-weight: 400;
      color: var(--secondary-text-color);
      white-space: nowrap;
    }
    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .section-head ha-button {
      flex: none;
      white-space: nowrap;
    }
    /* The narrowest phones (320 px, a fold's cover): the button below the
       title. Beside a long title ("Teile & Verbrauchsmaterial") it stood
       past the edge of the page. */
    @container (max-width: 310px) {
      .section-head {
        flex-wrap: wrap;
      }
    }
    /* A phone: the value of the shelf below its title instead of beside it,
       where the title broke into three lines. */
    @container (max-width: 520px) {
      h3 {
        flex-wrap: wrap;
        row-gap: 0;
      }
      .inventory-value {
        flex-basis: 100%;
        margin-left: 30px;
      }
    }
    h3 {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 8px 0;
    }
    .part-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 4px;
      border-bottom: 1px solid var(--divider-color);
    }
    .part-row.low .part-icon {
      color: var(--warning-color, #ff9800);
    }
    /* #265: the tick for an order e-mail; a row without one keeps the room. */
    .mail-pick {
      flex: 0 0 18px;
      width: 18px;
      height: 18px;
      margin: 0;
    }
    .mail-bar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px 12px;
      padding: 6px 4px;
    }
    .mail-order {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--primary-color);
      font-weight: 500;
      text-decoration: none;
      overflow-wrap: anywhere;
    }
    .mail-clear {
      margin-left: auto;
    }
    .part-main {
      flex: 1;
      min-width: 0;
    }
    .part-name {
      font-weight: 500;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px 8px;
    }
    .part-name a {
      color: var(--primary-color);
      text-decoration: none;
    }
    .stock-badge {
      font-size: 12px;
      padding: 1px 8px;
      border-radius: var(--ha-border-radius-lg, 12px);
      background: var(--secondary-background-color);
    }
    .stock-badge.low {
      background: var(--warning-color, #ff9800);
      color: var(--text-primary-color, #fff);
    }
    .stock-badge .threshold {
      opacity: 0.7;
    }
    .part-meta {
      font-size: 12px;
      color: var(--secondary-text-color);
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .part-meta .loc ha-icon {
      --mdc-icon-size: 13px;
    }
    .part-waiting {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 4px;
    }
    .waiting-badge {
      font-size: 12px;
      padding: 1px 8px;
      border-radius: var(--ha-border-radius-lg, 12px);
      background: var(--secondary-background-color, #eee);
      color: var(--primary-text-color);
    }
    .ready-again {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font: inherit;
      font-size: 12px;
      padding: 2px 10px;
      min-height: 28px;
      border-radius: 14px;
      border: 1px solid var(--primary-color);
      background: transparent;
      color: var(--primary-color);
      cursor: pointer;
    }
    .ready-again ha-icon {
      --mdc-icon-size: 16px;
    }
    .order-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .order-badge ha-icon {
      --mdc-icon-size: 16px;
    }
    .ready-again.dispose {
      border-color: var(--divider-color, #ccc);
      color: var(--secondary-text-color);
    }
    /* the action whose form is open below, like the Use and Bought pills */
    .ready-again.current {
      border-color: var(--primary-color);
      color: var(--primary-color);
      background: color-mix(in srgb, var(--primary-color) 10%, transparent);
    }
    .reuse-select,
    .cost-mode-select,
    .move-select {
      box-sizing: border-box;
      width: 100%;
      height: 36px;
      padding: 0 8px;
      font: inherit;
      font-size: 14px;
      border-radius: 6px;
      border: 1px solid var(--divider-color, #ccc);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
    }
    .docs-open {
      color: var(--primary-color);
    }
    .part-docs {
      padding: 0 4px 8px 34px;
      border-bottom: 1px solid var(--divider-color);
    }
    /* The edit form of a part stands at the part it edits (it opened above
       the whole list, far from a part further down); a new part's at the top. */
    .part-edit {
      padding: 8px 4px 4px 34px;
      border-bottom: 1px solid var(--divider-color);
    }
    @container (max-width: 520px) {
      .part-edit {
        padding-left: 0;
        padding-right: 0;
      }
    }
    .part-form {
      display: flex;
      flex-direction: column;
      gap: 16px;
      /* four fields a line at most: on a 1600 px panel the form ran to six
         columns, two of them empty, and a 1200 px field for a few barcodes */
      max-width: 920px;
      box-sizing: border-box;
      border: 1px solid var(--divider-color);
      border-radius: 10px;
      padding: 14px;
      margin-bottom: 8px;
      background: var(--card-background-color, #fff);
    }
    /* What it is, what is in stock, how it is bought: eighteen fields in one
       run read as a list to work through. */
    .form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 10px 12px;
      align-items: end;
    }
    .form-group-title {
      grid-column: 1 / -1;
      font-size: 13px;
      font-weight: 500;
      color: var(--primary-text-color);
    }
    .form-field.row-start {
      grid-column-start: 1;
    }
    /* a list whose choices are sentences: two columns where there are two */
    @container (min-width: 480px) {
      .form-field.span-2 {
        grid-column: span 2;
      }
    }
    .form-hint {
      grid-column: 1 / -1;
      font-size: 12px;
      color: var(--secondary-text-color);
      line-height: 1.4;
    }
    .form-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    /* one height for every control of the form, as in the small forms */
    .form-field input[type="text"],
    .form-field input[type="number"] {
      box-sizing: border-box;
      width: 100%;
      height: 36px;
      padding: 0 10px;
      font: inherit;
      font-size: 14px;
      border: 1px solid var(--divider-color);
      border-radius: 6px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
    }
    .form-field input:focus,
    .form-field select:focus,
    .form-field textarea:focus {
      outline: 2px solid var(--primary-color);
      outline-offset: -1px;
    }
    /* a field that holds a list: the whole row, like its hint below */
    .form-field.wide {
      grid-column: 1 / -1;
    }
    .form-field.notes {
      grid-column: 1 / -1;
    }
    .form-field textarea {
      box-sizing: border-box;
      width: 100%;
      padding: 8px 10px;
      border: 1px solid var(--divider-color);
      border-radius: 6px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      font: inherit;
      font-size: 14px;
      resize: vertical;
    }
    .part-notes {
      font-size: 12px;
      color: var(--secondary-text-color);
      white-space: pre-line;
      overflow-wrap: anywhere;
      margin-top: 2px;
    }
    .part-notes ha-markdown { white-space: normal; }
    .form-field.checkbox {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      min-height: 36px;
      font-size: 13px;
      color: var(--primary-text-color);
    }
    .form-field.checkbox input {
      width: 18px;
      height: 18px;
      margin: 0;
      flex: none;
    }
    .form-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .part-move {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--divider-color);
    }
    .part-move .form-field {
      flex: 1 1 200px;
      min-width: 0;
    }
    .part-move .form-hint {
      flex-basis: 100%;
    }
    .error {
      color: var(--error-color);
      font-size: 13px;
      margin: 4px 0;
    }
  `;
}

if (!customElements.get("maintenance-parts-section")) {
  customElements.define("maintenance-parts-section", MaintenancePartsSection);
}
