/** Reusable confirmation dialog wrapping <ha-dialog>. */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../types";
import { langOf, t, nativeFieldStyles } from "../styles";
import { selectField, selectIsHa } from "../helpers/select-field";
import { checkField } from "../helpers/check-field";
import { accessibleLabelProp, dialogTitleSlot, headerTitleProp } from "../helpers/dialog-title";

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  /** The word of the button that does nothing (Cancel). Another one where
   *  the question itself is about cancelling: "Cancel" beside "Cancel
   *  order" reads as the same thing twice (#323). */
  cancelText?: string;
  danger?: boolean;
}

export interface PromptOptions extends ConfirmOptions {
  inputLabel?: string;
  inputType?: string; // "text" | "date" etc.
  inputValue?: string;
  /** Render a <select> instead of a text input (task/move picks an object). */
  options?: { value: string; label: string }[];
  /** Runs on Confirm in place of closing: resolves with what is wrong (it
   *  is shown under the field and the dialog stays open, with what was
   *  typed) or with null (the dialog closes, confirmed). The reschedule
   *  prompt closed on an empty date without a word, and on a past one with
   *  only a toast, the date gone (browser walkthrough 2026-12-13). */
  submit?: (value: string) => Promise<string | null>;
}

export interface PromptResult {
  confirmed: boolean;
  value: string;
}

/** #247: a yes/no question with one more choice below the message, ticked
 *  at first (delete a buy task: "also turn off the part's buy reminder"). */
export interface CheckOptions extends ConfirmOptions {
  check: string;
}

export interface CheckResult {
  confirmed: boolean;
  checked: boolean;
}

export class MaintenanceConfirmDialog extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _open = false;
  @state() private _title = "";
  @state() private _message = "";
  @state() private _confirmText = "";
  @state() private _cancelText = "";
  @state() private _danger = false;
  @state() private _inputLabel = "";
  @state() private _inputType = "";
  @state() private _options: { value: string; label: string }[] | null = null;
  @state() private _inputValue = "";
  @state() private _check = "";
  @state() private _checked = true;
  /** What `submit` found wrong with the value. */
  @state() private _error = "";
  @state() private _busy = false;
  private _submit: ((value: string) => Promise<string | null>) | null = null;

  private _resolve: ((value: boolean) => void) | null = null;
  private _promptResolve: ((value: PromptResult) => void) | null = null;
  private _checkResolve: ((value: CheckResult) => void) | null = null;

  /** Open with one question; the caller hands in the one resolver it waits on. */
  private _show(opts: PromptOptions & { check?: string }): void {
    this._title = opts.title;
    this._message = opts.message;
    this._confirmText = opts.confirmText || "OK";
    this._cancelText = opts.cancelText || "";
    this._danger = opts.danger || false;
    this._inputLabel = opts.inputLabel || "";
    this._inputType = opts.inputType || "";
    this._options = opts.options && opts.options.length ? opts.options : null;
    this._inputValue = opts.inputValue || "";
    this._check = opts.check || "";
    this._checked = true;
    this._submit = opts.submit ?? null;
    this._error = "";
    this._busy = false;
    this._resolve = null;
    this._promptResolve = null;
    this._checkResolve = null;
    this._open = true;
  }

  public confirm(opts: ConfirmOptions): Promise<boolean> {
    this._show(opts);
    return new Promise<boolean>((resolve) => (this._resolve = resolve));
  }

  public confirmWithCheck(opts: CheckOptions): Promise<CheckResult> {
    this._show(opts);
    return new Promise<CheckResult>((resolve) => (this._checkResolve = resolve));
  }

  public prompt(opts: PromptOptions): Promise<PromptResult> {
    this._show(opts);
    return new Promise<PromptResult>((resolve) => (this._promptResolve = resolve));
  }

  private _cancel(): void {
    this._open = false;
    if (this._promptResolve) {
      this._promptResolve({ confirmed: false, value: "" });
      this._promptResolve = null;
    }
    this._checkResolve?.({ confirmed: false, checked: false });
    this._checkResolve = null;
    this._resolve?.(false);
    this._resolve = null;
  }

  private async _confirmAction(): Promise<void> {
    // The browser's date field reports a half or impossible date as "",
    // which means "today" to Reset and "no end" to Pause.
    const field = this.shadowRoot?.querySelector<HTMLInputElement>("input.field-input");
    if (field?.validity?.badInput) {
      this._error = t("date_type_invalid", langOf(this.hass));
      field.focus();
      return;
    }
    if (this._submit && this._promptResolve) {
      if (this._busy) return;
      const asked = this._promptResolve;
      this._busy = true;
      let error: string | null = null;
      try {
        error = await this._submit(this._inputValue);
      } finally {
        // Another question asked meanwhile has its own flag.
        if (this._promptResolve === asked) this._busy = false;
      }
      // Cancelled, or asked something else, while the answer was on its way.
      if (!this._open || this._promptResolve !== asked) return;
      if (error) {
        this._error = error;
        await this.updateComplete;
        this.shadowRoot?.querySelector<HTMLElement>(".field-input")?.focus();
        return;
      }
    }
    this._open = false;
    if (this._promptResolve) {
      this._promptResolve({ confirmed: true, value: this._inputValue });
      this._promptResolve = null;
    }
    this._checkResolve?.({ confirmed: true, checked: this._checked });
    this._checkResolve = null;
    this._resolve?.(true);
    this._resolve = null;
  }

  render() {
    if (!this._open) return nothing;
    const lang = langOf(this.hass);
    return html`
      <ha-dialog open .headerTitle=${headerTitleProp(this._title)} .accessibleLabel=${accessibleLabelProp(this._title)} @closed=${this._cancel}>
        ${dialogTitleSlot(this._title)}
        <div class="content">
          ${this._message}
          ${this._check
            ? checkField({ cls: "confirm-check", checked: this._checked, onChange: (e: Event) => (this._checked = (e.target as HTMLInputElement).checked) }, this._check)
            : nothing}
          ${this._inputLabel ? html`
            <!-- Native <input> rather than <ha-textfield>: HA loads
                 ha-textfield lazily for its own panels, so inside this custom
                 panel it can be unregistered and render with zero height —
                 the prompt then shows no field at all (caught live testing
                 the pause/replace prompts; same fix as complete-dialog). -->
            <label class="field">
              <span class="field-label">${this._inputLabel}</span>
              ${this._options
                ? html`${selectField({ cls: "field-input field-select", onChange: (e: Event) => (this._inputValue = (e.target as HTMLSelectElement).value) }, html`
                    ${this._options.map((o) => html`<option value=${o.value} ?selected=${o.value === this._inputValue}>${o.label}</option>`)}
                  `)}`
                : html`<input class="field-input"
                    type="${this._inputType || "text"}"
                    aria-invalid=${this._error ? "true" : "false"}
                    .value=${this._inputValue}
                    @input=${(e: Event) => {
                      this._inputValue = (e.target as HTMLInputElement).value;
                      this._error = "";
                    }} />`}
            </label>
            ${this._error ? html`<div class="field-error" role="alert">${this._error}</div>` : nothing}
          ` : nothing}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._cancel}>
            ${this._cancelText || t("cancel", lang)}
          </ha-button>
          <ha-button
            class="${this._danger ? "danger" : ""}"
            variant=${this._danger ? "danger" : "brand"}
            .disabled=${this._busy}
            @click=${this._confirmAction}
          >
            ${this._confirmText}
          </ha-button>
        </div>
      </ha-dialog>
    `;
  }

  static styles = [nativeFieldStyles, css`
    /* shared native-field scaffold from nativeFieldStyles; the prompt input
       follows the message text, hence the extra top margin here */
    .field { margin-top: 12px; }
    .confirm-check { display: flex; align-items: center; gap: 8px; cursor: pointer; }
    .field-error { color: var(--error-color, #db4437); font-size: 13px; margin-top: -6px; }
    .content {
      padding: 8px 0;
      /* Never wider than a 320 px phone leaves beside the dialog's own
         24 px on each side: the fixed floor cut the fields off there. */
      min-width: min(280px, calc(100vw - 48px));
      line-height: 1.5;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 16px;
    }
    ha-textfield {
      display: block;
    }
    ha-button.danger {
      --mdc-theme-primary: var(--error-color, #f44336);
    }
  `];
}

if (!customElements.get("maintenance-confirm-dialog")) {
  customElements.define("maintenance-confirm-dialog", MaintenanceConfirmDialog);
}
