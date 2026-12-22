/**
 * #323: *Ordered...* on a buy reminder.
 *
 * The parts shelf opens its small form below the part. A task row has no
 * room below it (the list is a grid, drawn by window in a long one), and
 * the task's page and the quick actions of a card are no shelf either: the
 * same form in a dialog, so the question is the same one everywhere.
 *
 * One instance, mounted where every dialog outside the panel is
 * (helpers/part-order): `ask()` resolves true once the order is recorded.
 */

import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { formatQty, t } from "../styles";
import { focusModalShell, modalShellStyles, renderModalShell, shellIsHa } from "../helpers/modal-shell";
import { packagesBought } from "../helpers/parts-cost";
import { runWs } from "../helpers/ws-run";
import type { HomeAssistant, MaintenancePart } from "../types";
import "./ms-part-quick-form";
import type { QuickCommitDetail } from "./ms-part-quick-form";

export interface PartOrderQuestion {
  entryId: string;
  part: MaintenancePart;
  lang: string;
}

export class MaintenancePartOrderDialog extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _question: PartOrderQuestion | null = null;
  @state() private _busy = false;
  @state() private _error = "";

  private _resolve: ((recorded: boolean) => void) | null = null;

  public ask(question: PartOrderQuestion): Promise<boolean> {
    // A second question while one is open: the first was not answered.
    this._resolve?.(false);
    this._question = question;
    this._busy = false;
    this._error = "";
    return new Promise((resolve) => { this._resolve = resolve; });
  }

  private _close(recorded: boolean): void {
    if (!this._question) return;
    this._question = null;
    this._resolve?.(recorded);
    this._resolve = null;
  }

  protected updated(changed: Map<string, unknown>): void {
    if (!changed.has("_question") || !this._question) return;
    focusModalShell(this.shadowRoot);
    // The amount is what one types first.
    void this.updateComplete.then(() => this.shadowRoot?.querySelector<HTMLElement>("ms-part-quick-form")?.focus());
  }

  private async _record(detail: QuickCommitDetail): Promise<void> {
    const question = this._question;
    if (!question || this._busy) return;
    this._error = "";
    const result = await runWs(
      this,
      {
        type: "maintenance_supporter/part/order",
        entry_id: question.entryId,
        part_id: question.part.id,
        quantity: detail.amount,
        ...(detail.date ? { expected_date: detail.date } : {}),
      },
      {
        lang: question.lang,
        // Only while this question is the one on the screen: a late answer
        // closed the next one as recorded (bug round 2026-12-22, K2).
        busy: (b) => { if (this._question === question) this._busy = b; },
        onError: (m) => { if (this._question === question) this._error = m; },
      },
    );
    if (result !== undefined && this._question === question) this._close(true);
  }

  protected render() {
    const question = this._question;
    if (!question) return nothing;
    const { part, lang: L } = question;
    const size = typeof part.package_size === "number" && part.package_size > 0 ? part.package_size : null;
    const title = t("part_order_title", L).replace("{name}", part.name);
    return renderModalShell(() => this._close(false), html`
      ${shellIsHa() ? nothing : html`<div class="title">${title}</div>`}
      <ms-part-quick-form
        bare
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
        @quick-commit=${(e: CustomEvent<QuickCommitDetail>) => this._record(e.detail)}
        @part-form-close=${() => this._close(false)}
      ></ms-part-quick-form>
    `, { title });
  }

  static styles = [modalShellStyles, css`
    :host {
      --ms-modal-max-width: 460px;
      --ms-modal-gap: 12px;
      --ms-modal-z: 1000;
    }
    .title {
      font-size: 18px;
      font-weight: 500;
      overflow-wrap: anywhere;
    }
  `];
}

if (!customElements.get("maintenance-part-order-dialog")) {
  customElements.define("maintenance-part-order-dialog", MaintenancePartOrderDialog);
}
