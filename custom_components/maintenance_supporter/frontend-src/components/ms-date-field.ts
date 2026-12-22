/** ms-date-field — date / time / date+time input that follows the HA profile
 *  date and time format (#163).
 *
 *  Native `<input type="date|time|datetime-local">` renders in the BROWSER's
 *  locale: an en-US browser shows 09/02/2026 and 12:30 PM no matter what the
 *  user picked under Profile → Date format / Time format, and no attribute or
 *  CSS changes that. HA's own pickers do honour the profile, so this wrapper
 *  renders `<ha-selector>` with a date / time / datetime selector — the same
 *  reliably-registered route the dialogs already use for entity and device
 *  pickers (see dialog-no-lazy-load-elements.test.ts). ha-selector lazy-loads
 *  ha-date-input / ha-time-input itself and, since HA 2026.6, reads the locale
 *  from HA's Lit context — so the element must sit inside HA's provider tree
 *  (panel, Lovelace card, or a dialog-mount'ed dialog), never on document.body.
 *
 *  Value contract (what the consumers store / send over WS):
 *    date      "YYYY-MM-DD"
 *    time      "HH:MM"
 *    datetime  "YYYY-MM-DDTHH:MM:SS"   (local, no zone — as before)
 *  "" means empty. The HA selectors speak "YYYY-MM-DD", "HH:MM:SS" and
 *  "YYYY-MM-DD HH:MM:SS"; the conversion lives here only. Fires a bubbling
 *  `value-changed` with `detail.value` in the contract format.
 *
 *  `clearable` adds a ✕ that resets to "" — HA's date selector has no empty
 *  state of its own, and the datetime selector only ever reports a value once
 *  BOTH halves are set, so optional fields need the explicit clear.
 *
 *  `compact` (dates only) is one line for small forms: the date as text in
 *  the profile's format, typed or picked. Home Assistant's own field is
 *  84 px high with its hint line and cannot be made smaller from outside, so
 *  beside 36 px inputs it never lined up (the Bought form of a part). The
 *  calendar button opens Home Assistant's picker without showing that field;
 *  only when it cannot be found (another Home Assistant version) the field
 *  is swapped in to be tapped.
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../types";
import { formatDate, t } from "../styles";
import { parseTypedDate, tidyTypedDate } from "../helpers/date-parse";

export type DateFieldKind = "date" | "time" | "datetime";

/** Contract value → the HA selector's value (undefined = empty). */
export function toSelectorValue(kind: DateFieldKind, value: string): string | undefined {
  if (!value) return undefined;
  switch (kind) {
    case "date":
      return value.split("T")[0];
    case "time":
      return value.length === 5 ? `${value}:00` : value;
    case "datetime": {
      const [d, tm = "00:00:00"] = value.split("T");
      return `${d} ${tm.length === 5 ? `${tm}:00` : tm}`;
    }
  }
}

/** The HA selector's value → contract value ("" = empty). */
export function fromSelectorValue(kind: DateFieldKind, value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  switch (kind) {
    case "date":
      return value.slice(0, 10);
    case "time":
      return value.slice(0, 5);
    case "datetime": {
      const [d, tm = "00:00:00"] = value.split(" ");
      return `${d}T${tm.length === 5 ? `${tm}:00` : tm}`;
    }
  }
}

export class MsDateField extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;
  @property() public kind: DateFieldKind = "date";
  @property() public label = "";
  @property() public value = "";
  @property() public helper?: string;
  @property({ type: Boolean }) public clearable = false;
  @property({ type: Boolean }) public disabled = false;
  @property({ type: Boolean }) public required = false;
  /** UI language for the ✕ tooltip (consumers pass their own `lang`). */
  @property() public lang = "en";
  /** One line for small forms; see the module comment. */
  @property({ type: Boolean, reflect: true }) public compact = false;
  /** Month and year alone ("03/2027") mean the last day of that month, as
   *  an expiry date printed that way does; without this the first. */
  @property({ type: Boolean, attribute: "month-end" }) public monthEnd = false;

  // Forum #23: HA's date dialog steps month by month and its text field is
  // read-only — a 1978 installation date was hundreds of clicks away. The
  // keyboard toggle swaps in a plain text input; Enter/blur commit through
  // parseTypedDate (ISO, bare year, or the profile's own order).
  @state() private _typing = false;
  @state() private _typed = "";
  @state() private _typedInvalid = false;
  /** Something was typed since the text went into the input. A field that
   *  only has the focus holds the date it showed when it got it, and its
   *  form may have set another since: that text is no entry (settle). */
  private _byHand = false;
  /** compact: the text is being edited (else it shows the value). */
  @state() private _editing = false;
  /** compact: Home Assistant's picker is in the DOM, out of sight. */
  @state() private _pickerWanted = false;
  /** compact: the picker could not be opened from here, so it is shown. */
  @state() private _pickerShown = false;

  /** The text typed last is no date: a form does not book while it stands. */
  public get invalid(): boolean {
    return this._typedInvalid;
  }

  /** What leaving the field does, for a form that saves: an entry still
   *  being typed is taken (a Save does not always come after the field's
   *  blur: a click made by a script, a key). Only what was typed is one.
   *  False while the entry is no date; it stays in the field then, in red
   *  (helpers/date-fields). */
  public settle(): boolean {
    if (this._byHand) {
      if (this.compact && this.kind === "date") this._commitCompact();
      else this._commitTyped();
    }
    return !this._typedInvalid;
  }

  public override focus(): void {
    this.shadowRoot?.querySelector<HTMLElement>("input.typed, ha-selector:not(.out-of-sight)")?.focus();
  }

  /** Typed text → "YYYY-MM-DD", or null. */
  private _parse(text: string): string | null {
    // month and year as a package has them: 03/2027, 03.2027, 03-2027, 03/27
    const month = this.monthEnd ? tidyTypedDate(text).match(/^(\d{1,2})[./-](\d{4}|\d{2})$/) : null;
    if (month) {
      const m = Number(month[1]);
      const y = month[2].length === 2 ? 2000 + Number(month[2]) : Number(month[2]);
      if (m < 1 || m > 12 || y < 1000) return null;
      const last = new Date(y, m, 0).getDate();
      return `${y}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
    }
    return parseTypedDate(text, this.lang);
  }

  private _compactText(): string {
    return this._editing ? this._typed : this.value ? formatDate(this.value, this.lang) : "";
  }

  private _onCompactFocus(e: Event): void {
    if (this._editing) return;
    this._typed = this.value ? formatDate(this.value, this.lang) : "";
    this._byHand = false;
    this._editing = true;
    // typing replaces the date; the caret can still be placed by a click.
    // (the event's target is gone once it has been dispatched)
    const input = e.target as HTMLInputElement | null;
    void this.updateComplete.then(() => input?.select());
  }

  private _commitCompact(): void {
    if (!this._editing) return;
    const text = this._typed.trim();
    const shown = this.value ? formatDate(this.value, this.lang) : "";
    if (text === shown || (!text && !this.clearable)) {
      this._editing = false;
      this._typedInvalid = false;
      return;
    }
    if (!text) {
      this._editing = false;
      this._typedInvalid = false;
      this._emit("");
      return;
    }
    const parsed = this._parse(text);
    if (!parsed) {
      this._typedInvalid = true;
      return;
    }
    this._editing = false;
    this._typedInvalid = false;
    this._emit(parsed);
  }

  private _onCompactKey(e: KeyboardEvent): void {
    if (e.key === "Enter") {
      // commits the day; whether Enter also sends the form is the form's
      this._commitCompact();
    } else if (e.key === "Escape" && this._editing) {
      e.preventDefault();
      e.stopPropagation();
      this._editing = false;
      this._typedInvalid = false;
    }
  }

  /** The calendar button: open Home Assistant's own picker. Its field opens
   *  the calendar on a click; ours is kept out of sight and clicked here. */
  private async _pick(): Promise<void> {
    this._editing = false;
    this._typedInvalid = false;
    this._pickerWanted = true;
    await this.updateComplete;
    // The selector loads its date part on first use: up to two seconds.
    for (let i = 0; i < 25; i++) {
      const field = this.shadowRoot
        ?.querySelector("ha-selector")
        ?.shadowRoot?.querySelector("ha-selector-date")
        ?.shadowRoot?.querySelector("ha-date-input")
        ?.shadowRoot?.querySelector<HTMLElement>("ha-input, ha-textfield");
      if (field) {
        field.click();
        return;
      }
      await new Promise((r) => setTimeout(r, 80));
    }
    // Not found: show Home Assistant's field itself, to be tapped.
    this._pickerShown = true;
  }

  private _onPicked(e: CustomEvent): void {
    this._onSelectorChange(e);
    this._pickerShown = false;
  }

  private _startTyping(): void {
    this._typed = this.value;
    this._byHand = false;
    this._typedInvalid = false;
    this._typing = true;
    void this.updateComplete.then(() => this.shadowRoot?.querySelector<HTMLInputElement>("input.typed")?.focus());
  }

  private _commitTyped(): void {
    // Not typing: the blur of an input that is being taken out of the page
    // (Escape gave the entry up, Enter took it; the browser sends a blur for
    // a focused input it removes), or a form asking a field nobody types
    // in. The text typed last is no entry then: after Escape it was taken
    // as the date after all, or marked the field as wrong.
    if (!this._typing) return;
    if (!this._typed.trim()) {
      this._typing = false;
      return;
    }
    const parsed = parseTypedDate(this._typed, this.lang);
    if (!parsed) {
      this._typedInvalid = true;
      return;
    }
    this._typing = false;
    this._typedInvalid = false;
    this._emit(parsed);
  }

  private _onTypedKey(e: KeyboardEvent): void {
    if (e.key === "Enter") {
      e.preventDefault();
      this._commitTyped();
    } else if (e.key === "Escape") {
      e.preventDefault();
      // It gives up the entry, not the dialog around it: Home Assistant's
      // dialog closes on an Escape that reaches the document.
      e.stopPropagation();
      this._typing = false;
      this._typedInvalid = false;
    }
  }

  private _selector() {
    switch (this.kind) {
      case "date":
        return { date: {} };
      case "time":
        return { time: { no_second: true } };
      case "datetime":
        return { datetime: {} };
    }
  }

  private _onSelectorChange(e: CustomEvent): void {
    // The raw ha-selector event must not reach the consumer — it carries the
    // selector's own value format.
    e.stopPropagation();
    this._emit(fromSelectorValue(this.kind, (e.detail as { value?: unknown })?.value));
  }

  private _clear(): void {
    this._emit("");
  }

  private _emit(value: string): void {
    if (value === this.value) return;
    this.value = value;
    this.dispatchEvent(
      new CustomEvent("value-changed", { bubbles: true, composed: true, detail: { value } }),
    );
  }

  private _renderCompact() {
    const picker = html`<ha-selector
      class=${this._pickerShown ? "" : "out-of-sight"}
      .hass=${this.hass}
      .selector=${this._selector()}
      .value=${toSelectorValue(this.kind, this.value)}
      .disabled=${this.disabled}
      @value-changed=${this._onPicked}
    ></ha-selector>`;
    return html`
      <div class="field">
        ${this.label
          ? html`<span class="label">${this.label}${this.required ? html`<span class="req">*</span>` : nothing}</span>`
          : nothing}
        <div class="row ${this._pickerShown ? "" : "box"} ${this._typedInvalid ? "invalid" : ""}">
          ${this._pickerShown
            ? html`${picker}
                <button type="button" class="type-toggle" title=${t("date_type_toggle", this.lang)} aria-label=${t("date_type_toggle", this.lang)}
                  @click=${() => (this._pickerShown = false)}>
                  <ha-icon icon="mdi:keyboard-outline"></ha-icon>
                </button>`
            : html`<input class="typed" type="text" autocomplete="off"
                  .value=${this._compactText()}
                  ?disabled=${this.disabled}
                  aria-invalid=${this._typedInvalid ? "true" : "false"}
                  @focus=${this._onCompactFocus}
                  @input=${(e: Event) => { this._typed = (e.target as HTMLInputElement).value; this._byHand = true; this._editing = true; this._typedInvalid = false; }}
                  @keydown=${this._onCompactKey}
                  @blur=${this._commitCompact} />
                ${this.clearable && this.value && !this.disabled
                  ? html`<button type="button" class="clear" title=${t("clear", this.lang)} aria-label=${t("clear", this.lang)} @click=${this._clear}>
                      <ha-icon icon="mdi:close"></ha-icon>
                    </button>`
                  : nothing}
                ${this.disabled
                  ? nothing
                  : html`<button type="button" class="pick" title=${t("date_pick_toggle", this.lang)} aria-label=${t("date_pick_toggle", this.lang)}
                      @click=${() => void this._pick()}>
                      <ha-icon icon="mdi:calendar"></ha-icon>
                    </button>`}
                ${this._pickerWanted ? picker : nothing}`}
        </div>
        ${this._typedInvalid
          ? html`<span class="helper invalid">${t("date_type_invalid", this.lang)}</span>`
          : this.helper ? html`<span class="helper">${this.helper}</span>` : nothing}
      </div>
    `;
  }

  render() {
    if (this.compact && this.kind === "date") return this._renderCompact();
    return html`
      <div class="field">
        ${this.label
          ? html`<span class="label">${this.label}${this.required ? html`<span class="req">*</span>` : nothing}</span>`
          : nothing}
        <div class="row">
          ${this._typing
            ? html`<input class="typed" type="text" inputmode="numeric" autocomplete="off"
                .value=${this._typed}
                placeholder=${formatDate("1978-03-15", this.lang)}
                aria-invalid=${this._typedInvalid ? "true" : "false"}
                @input=${(e: Event) => { this._typed = (e.target as HTMLInputElement).value; this._byHand = true; this._typedInvalid = false; }}
                @keydown=${this._onTypedKey}
                @blur=${this._commitTyped} />`
            : html`<ha-selector
                .hass=${this.hass}
                .selector=${this._selector()}
                .value=${toSelectorValue(this.kind, this.value)}
                .required=${this.required}
                .disabled=${this.disabled}
                @value-changed=${this._onSelectorChange}
              ></ha-selector>`}
          ${this.kind === "date" && !this.disabled && !this._typing
            ? html`<button type="button" class="type-toggle" title=${t("date_type_toggle", this.lang)} aria-label=${t("date_type_toggle", this.lang)} @click=${this._startTyping}>
                <ha-icon icon="mdi:keyboard-outline"></ha-icon>
              </button>`
            : nothing}
          ${this.clearable && this.value && !this.disabled && !this._typing
            ? html`<button type="button" class="clear" title=${t("clear", this.lang)} aria-label=${t("clear", this.lang)} @click=${this._clear}>
                <ha-icon icon="mdi:close"></ha-icon>
              </button>`
            : nothing}
        </div>
        ${this._typedInvalid
          ? html`<span class="helper invalid">${t("date_type_invalid", this.lang)}</span>`
          : this.helper ? html`<span class="helper">${this.helper}</span>` : nothing}
      </div>
    `;
  }

  static styles = css`
    :host { display: block; }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .label {
      font-size: 12px;
      color: var(--secondary-text-color, #888);
      font-weight: 500;
    }
    .req { color: var(--error-color, #f44336); margin-left: 2px; }
    .row {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    ha-selector {
      flex: 1;
      min-width: 0;
    }
    /* compact: one box the size of the inputs beside it, the buttons
       inside. Two dates side by side then end at the same place, whether
       one of them can be cleared or not. */
    :host([compact]) .row.box {
      position: relative;
      box-sizing: border-box;
      height: var(--ms-field-height, 36px);
      gap: 0;
      padding-inline-end: 3px;
      border: 1px solid var(--divider-color, #ccc);
      border-radius: var(--ms-field-radius, 6px);
      /* a dialog's fields are filled: its date field is filled like them */
      background: var(--ms-field-bg, var(--card-background-color, #fff));
    }
    :host([compact]) .row.box.invalid {
      border-color: var(--error-color, #f44336);
    }
    :host([compact]) .row.box:has(input.typed:focus) {
      outline: 2px solid var(--primary-color);
      outline-offset: -1px;
    }
    :host([compact]) .row.box input.typed {
      height: 100%;
      padding: 0 4px 0 10px;
      border: none;
      border-radius: 6px;
      background: transparent;
      font-size: 14px;
      outline: none;
    }
    :host([compact]) .clear,
    :host([compact]) .type-toggle,
    :host([compact]) .pick {
      width: 28px;
      height: 28px;
      --mdc-icon-size: 18px;
    }
    /* Home Assistant's picker, there to be clicked from the button: it
       takes no room and no tab stop of its own shows. */
    ha-selector.out-of-sight {
      position: absolute;
      width: 0;
      height: 0;
      overflow: hidden;
      visibility: hidden;
      pointer-events: none;
    }
    .clear, .type-toggle, .pick {
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      padding: 0;
      border: none;
      border-radius: 50%;
      background: transparent;
      color: var(--secondary-text-color);
      cursor: pointer;
      --mdc-icon-size: 20px;
    }
    .clear:hover, .type-toggle:hover, .pick:hover { background: rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.08); }
    .clear:focus-visible, .type-toggle:focus-visible, .pick:focus-visible { outline: 2px solid var(--primary-color); }
    /* The dialogs' .field-help: one help-text style (#216). */
    .helper {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .helper.invalid { color: var(--error-color, #f44336); }
    input.typed {
      flex: 1;
      min-width: 0;
      height: 40px;
      box-sizing: border-box;
      padding: 0 12px;
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font: inherit;
    }
    input.typed[aria-invalid="true"] { border-color: var(--error-color, #f44336); }
    input.typed:focus { outline: 2px solid var(--primary-color); outline-offset: -1px; }
  `;
}

if (!customElements.get("ms-date-field")) {
  customElements.define("ms-date-field", MsDateField);
}
