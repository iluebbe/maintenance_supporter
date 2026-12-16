/** ms-state-chips — one state or several, typed (#167 follow-up).
 *
 *  A state rule's From and To side each take several states. Where Home
 *  Assistant's own state picker is available the task dialog uses it in its
 *  multiple mode (task-dialog/fields.ts); this is the field for the rest: no
 *  entity chosen yet, or the pickers not loaded in this context.
 *
 *  One state is typed as before and is part of the value while it is typed:
 *  nothing has to be confirmed. Enter (or leaving the field) makes it a chip
 *  and clears the field for the next state; Backspace in the empty field
 *  takes the last chip away again, and every chip has its own remove button.
 *
 *  `values` in, `states-changed` out (`detail.value`: the states in the order
 *  entered, the one being typed last). A list set from outside (a stored
 *  rule, a reset form) replaces the chips; the element's own report coming
 *  back does not. */

import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { property, state } from "lit/decorators.js";
import { MAX_TRIGGER_STATES, stateList } from "../helpers/state-list";
import { t } from "../styles";
import "./ms-textfield";

export class MsStateChips extends LitElement {
  @property() public label = "";
  @property({ attribute: false }) public values: readonly string[] = [];
  @property() public lang = "en";
  /** The most states the field takes (the server refuses more). */
  @property({ type: Number }) public max = MAX_TRIGGER_STATES;

  @state() private _chips: string[] = [];
  @state() private _draft = "";
  /** What the last `states-changed` reported. */
  private _reported = "[]";

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("values")) return;
    const incoming = stateList(this.values);
    if (JSON.stringify(incoming) === this._reported) return;
    this._chips = incoming;
    this._draft = "";
    this._reported = JSON.stringify(incoming);
  }

  private _report(): void {
    const value = stateList([...this._chips, this._draft]);
    const reported = JSON.stringify(value);
    if (reported === this._reported) return;
    this._reported = reported;
    this.dispatchEvent(new CustomEvent("states-changed", { detail: { value }, bubbles: true, composed: true }));
  }

  /** No more states fit: the field is not shown. Removing it while it has
   *  the focus makes the browser report its last text once more (a change
   *  and a focusout from the node being taken out), which is not typing. */
  private get _full(): boolean {
    return this._chips.length >= this.max;
  }

  /** The typed state becomes a chip (one named already is not named twice). */
  private _commitDraft(): void {
    if (this._full || !this._draft.trim()) {
      this._draft = "";
      return;
    }
    this._chips = stateList([...this._chips, this._draft]);
    this._draft = "";
    this._report();
  }

  private _remove(index: number): void {
    this._chips = this._chips.filter((_, i) => i !== index);
    this._report();
    // The button is gone: the keys go on to the field.
    void this.updateComplete.then(() => this.focus());
  }

  private _onInput = (e: Event): void => {
    e.stopPropagation();
    if (this._full) return;
    this._draft = (e.target as HTMLInputElement).value ?? "";
    this._report();
  };

  private _onKeydown = (e: KeyboardEvent): void => {
    if (e.key === "Enter") {
      if (!this._draft.trim()) return;
      e.preventDefault();
      this._commitDraft();
    } else if (e.key === "Backspace" && this._draft === "" && this._chips.length) {
      e.preventDefault();
      this._chips = this._chips.slice(0, -1);
      this._report();
    }
  };

  /** The field the keys go to (the wrapper's own input, or Home Assistant's). */
  public override focus(): void {
    const field = this.shadowRoot?.querySelector("ms-textfield");
    field?.shadowRoot?.querySelector<HTMLElement>("input, ha-input")?.focus();
  }

  protected override render() {
    const full = this._full;
    const removeLabel = t("remove", this.lang);
    return html`
      ${full
        ? html`<div class="label-only">${this.label}</div>`
        : html`<ms-textfield
            .label=${this.label}
            .value=${this._draft}
            @input=${this._onInput}
            @change=${(e: Event) => e.stopPropagation()}
            @keydown=${this._onKeydown}
            @focusout=${() => this._commitDraft()}
          ></ms-textfield>`}
      ${this._chips.length
        ? html`
          <div class="chips" role="list" aria-label=${this.label}>
            ${this._chips.map((chip, i) => html`
              <span class="chip" role="listitem">
                <span class="chip-text">${chip}</span>
                <button type="button" class="chip-x" aria-label="${removeLabel}: ${chip}" title="${removeLabel}: ${chip}"
                  @click=${() => this._remove(i)}>✕</button>
              </span>`)}
          </div>`
        : nothing}
    `;
  }

  static styles = css`
    :host {
      display: block;
      min-width: 0;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
      padding: 2px 2px 2px 10px;
      border-radius: 14px;
      background: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
      color: var(--primary-text-color);
      font-size: 13px;
    }
    .chip-text {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chip-x {
      flex: none;
      width: 24px;
      height: 24px;
      border: none;
      border-radius: 50%;
      background: none;
      color: var(--secondary-text-color);
      cursor: pointer;
      font-size: 12px;
      line-height: 1;
      padding: 0;
    }
    .chip-x:hover,
    .chip-x:focus-visible {
      background: var(--divider-color, rgba(127, 127, 127, 0.3));
      color: var(--primary-text-color);
    }
    .chip-x:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 1px;
    }
    .label-only {
      font-size: 12px;
      color: var(--secondary-text-color, #888);
      font-weight: 500;
    }
  `;
}

if (!customElements.get("ms-state-chips")) {
  customElements.define("ms-state-chips", MsStateChips);
}
