/** v2.4.0 — Interactive Budget Section Card.
 *
 *  Replaces the read-only markdown budget card. Lets the admin set
 *  monthly_budget / yearly_budget inline. Read-only progress bars for
 *  current spending. Uses ``maintenance_supporter/global/update`` with
 *  the budget_monthly / budget_yearly settings keys.
 */

import { LitElement, html, css, nothing } from "lit";
import { StatesRedrawGate } from "../helpers/hass-changes";
import { property, state } from "lit/decorators.js";
import { t, syncLocaleFromHass, currencySymbolOf, langOf, formatCost, syncCurrencyDecimals} from "../styles";
import { registerCustomCard } from "../helpers/register-card";
import { runWs } from "../helpers/ws-run";
import { CardRefresh } from "../helpers/card-refresh";
import { sectionCardSharedStyles } from "./section-card-shared-styles";
import type { BudgetStatus, HomeAssistant } from "../types";
import { budgetLevel } from "../helpers/budget-level";
import { notice } from "../helpers/notice";
import { typed } from "../helpers/typed-value";

interface CardConfig { type: string; title?: string; }

export class MaintenanceBudgetSectionCard extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  /** A change of only `states` redraws at most once a second, as in the
   *  panel (helpers/hass-changes): each card redrew on every state change
   *  in the home, 15 to 27 times in 10 s on one (perf 2026-11-05). */
  private readonly _statesGate = new StatesRedrawGate(this);

  protected shouldUpdate(changedProps: Map<string, unknown>): boolean {
    return !this._statesGate.hold(changedProps);
  }

  willUpdate(changedProps: Map<string, unknown>): void {
    super.willUpdate(changedProps);
    this._statesGate.release(changedProps);
  }

  @state() private _config: CardConfig = { type: "" };
  @state() private _status: BudgetStatus | null = null;
  @state() private _busy = false;
  @state() private _error = "";
  @state() private _localMonthly = "";
  @state() private _localYearly = "";
  @state() private _dirty = false;

  private readonly _refresh = new CardRefresh(() => this._load(true), () => this._dirty || this._busy);

  setConfig(config: CardConfig): void {
    this._config = config;
  }

  getCardSize(): number {
    return 2;
  }

  private get _lang(): string {
    return langOf(this.hass);
  }

  private get _isAdmin(): boolean {
    return (this.hass?.user?.is_admin ?? true) as boolean;
  }

  updated(changedProps: Map<string, unknown>): void {
    super.updated(changedProps);
    // Standalone card: nothing else feeds the profile number format in (#163).
    syncLocaleFromHass(this, changedProps);
    if (changedProps.has("hass") && this.hass) this._refresh.sync();
  }

  /** `refresh`: read in the background; an error is shown only while there
   *  is nothing else, and what somebody types meanwhile stays. */
  private async _load(refresh = false): Promise<boolean> {
    const r = await runWs<BudgetStatus>(this, { type: "maintenance_supporter/budget_status" }, {
      onError: (m) => { if (!refresh || !this._status) this._error = m; },
    });
    if (!r) return false;
    if (!this._status) this._error = "";
    this._status = r;
    syncCurrencyDecimals(r);
    if (refresh && this._dirty) return true;
    this._localMonthly = r.monthly_budget ? String(r.monthly_budget) : "";
    this._localYearly = r.yearly_budget ? String(r.yearly_budget) : "";
    this._dirty = false;
    return true;
  }

  private async _save(): Promise<void> {
    if (!this._isAdmin) return;
    this._error = "";
    // An emptied field means "remove this budget" and must SEND 0 (the
    // backend's off-state) — omitting the key kept the old value, so a
    // budget could never be cleared from this card (bug audit 2026-08-22).
    const m = this._localMonthly.trim() === "" ? 0 : parseFloat(this._localMonthly);
    const y = this._localYearly.trim() === "" ? 0 : parseFloat(this._localYearly);
    const settings: Record<string, number> = {};
    if (!isNaN(m) && m >= 0) settings.budget_monthly = m;
    if (!isNaN(y) && y >= 0) settings.budget_yearly = y;
    await runWs(this, { type: "maintenance_supporter/global/update", settings }, {
      busy: (b) => { this._busy = b; },
      reload: () => this._load(),
      onError: (msg) => { this._error = msg; },
    });
  }

  private _onDeepLink(): void {
    const path = "/maintenance-supporter?ms_action=open_budget";
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed"));
  }

  render() {
    const L = this._lang;
    const s = this._status;
    if (!s) {
      return html`<ha-card>${this._error ? notice("error", this._error) : html`<div class="loading">${t("loading", L)}</div>`}</ha-card>`;
    }
    const sym = currencySymbolOf(s);
    const tracks = [
      {
        label: t("budget_monthly", L),
        spent: s.monthly_spent || 0,
        budget: s.monthly_budget || 0,
      },
      {
        label: t("budget_yearly", L),
        spent: s.yearly_spent || 0,
        budget: s.yearly_budget || 0,
      },
    ];

    return html`
      <ha-card>
        <div class="card-content">
          <div class="header">
            <div class="title">
              <span class="emoji">💰</span>
              <span>${this._config.title || t("settings_budget", L)}</span>
            </div>
            <span class="currency">${sym}</span>
          </div>

          ${this._error ? notice("error", this._error) : nothing}

          ${tracks.map((track) => {
            // #104: budget tracking without a maximum — a bar needs a
            // denominator, so show the plain spent total instead of "9 / 0 €"
            // over an always-empty bar. Mirrors the panel's spent-only lines.
            if (!(track.budget > 0)) {
              return html`
                <div class="track spent-only">
                  <div class="track-label-row">
                    <label>${track.label}</label>
                    <span class="track-numbers ok">${formatCost(track.spent, sym, L)}</span>
                  </div>
                </div>
              `;
            }
            // The amber step is the CONFIGURED budget_alert_threshold — the
            // panel's budget tiles share the rule.
            const { pct, level: warn } = budgetLevel(track.spent, track.budget, s.alert_threshold_pct);
            return html`
              <div class="track">
                <div class="track-label-row">
                  <label>${track.label}</label>
                  <span class="track-numbers ${warn}">
                    ${
                      // Spent and budget must round alike: the spent half was
                      // pinned to 0 decimals while the budget followed the
                      // "Decimal places for amounts" setting ("65 / 100.00 €";
                      // bug audit 2026-09-12). formatCost without a symbol =
                      // the setting-driven decimals, symbol once at the end.
                      formatCost(track.spent, undefined, L)
                    } / ${formatCost(track.budget, sym, L)}
                  </span>
                </div>
                <div class="bar"><div class="bar-fill ${warn}" style="width:${pct}%"></div></div>
              </div>
            `;
          })}

          ${this._isAdmin
            ? html`
                <div class="inputs-row">
                  <div class="input-field">
                    <label>${t("budget_monthly_set", L)}</label>
                    <div class="input-wrap">
                      <input type="number" min="0" step="1"
                        .value=${typed(this._localMonthly)}
                        ?disabled=${this._busy}
                        @input=${(e: Event) => {
                          this._localMonthly = (e.target as HTMLInputElement).value;
                          this._dirty = true;
                        }} />
                      <span class="input-suffix">${sym}</span>
                    </div>
                  </div>
                  <div class="input-field">
                    <label>${t("budget_yearly_set", L)}</label>
                    <div class="input-wrap">
                      <input type="number" min="0" step="1"
                        .value=${typed(this._localYearly)}
                        ?disabled=${this._busy}
                        @input=${(e: Event) => {
                          this._localYearly = (e.target as HTMLInputElement).value;
                          this._dirty = true;
                        }} />
                      <span class="input-suffix">${sym}</span>
                    </div>
                  </div>
                </div>
                <div class="actions">
                  <button class="btn ${this._dirty ? "primary" : "muted"}"
                    @click=${this._save}
                    ?disabled=${this._busy || !this._dirty}>
                    <ha-icon icon="${this._dirty ? "mdi:content-save" : "mdi:check"}"></ha-icon>
                    ${this._dirty
                      ? t("save", L)
                      : t("saved", L)}
                  </button>
                  <button class="btn link" @click=${this._onDeepLink}>
                    ${t("budget_advanced", L)}
                  </button>
                </div>
              `
            : html`
                <button class="btn link" @click=${this._onDeepLink}>
                  ${t("budget_open_panel", L)}
                </button>
              `}
        </div>
      </ha-card>
    `;
  }

  static styles = [sectionCardSharedStyles, css`
    .currency {
      font-size: 14px; font-weight: 600;
      color: var(--secondary-text-color);
      background: var(--secondary-background-color);
      padding: 2px 10px; border-radius: 999px;
    }
    .track { display: flex; flex-direction: column; gap: 4px; }
    .track-label-row {
      display: flex; align-items: center; justify-content: space-between;
    }
    .track-label-row label {
      font-size: 12px; color: var(--secondary-text-color);
      text-transform: uppercase; letter-spacing: 0.5px;
    }
    .track-numbers { font-size: 13px; font-weight: 600; }
    .track-numbers.ok { color: var(--primary-text-color); }
    .track-numbers.warning { color: var(--warning-color, #ff9800); }
    .track-numbers.danger { color: var(--error-color, #f44336); }
    .bar {
      height: 6px; background: var(--secondary-background-color);
      border-radius: 3px; overflow: hidden;
    }
    .bar-fill { height: 100%; transition: width 0.3s; border-radius: 3px; }
    .bar-fill.ok { background: var(--primary-color); }
    .bar-fill.warning { background: var(--warning-color, #ff9800); }
    .bar-fill.danger { background: var(--error-color, #f44336); }
    /* minmax(0, …): a bare 1fr never shrinks below the number inputs'
       natural width — the row was 420 px wide on a phone (2026-09-27). */
    .inputs-row {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
      padding-top: 4px; border-top: 1px solid var(--divider-color);
    }
    .input-field { display: flex; flex-direction: column; gap: 4px; }
    .input-field label {
      font-size: 11px; color: var(--secondary-text-color);
      text-transform: uppercase; letter-spacing: 0.3px;
    }
    .input-wrap { position: relative; display: flex; align-items: center; }
    .input-wrap input {
      flex: 1; min-width: 0; width: 100%; box-sizing: border-box; padding: 6px 32px 6px 8px; font-size: 13px;
      background: var(--secondary-background-color, #2c2c2c);
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-md, 8px);
      font-family: inherit;
    }
    .input-suffix {
      position: absolute; right: 8px;
      color: var(--secondary-text-color); font-size: 13px;
      pointer-events: none;
    }
    .actions { display: flex; gap: 8px; align-items: center; }
  `];
}

if (!customElements.get("maintenance-budget-section-card")) {
  customElements.define(
    "maintenance-budget-section-card",
    MaintenanceBudgetSectionCard,
  );
}

registerCustomCard({
  type: "maintenance-budget-section-card",
  name: "Maintenance Supporter — Budget",
  description: "Edit the monthly and yearly budget right on the dashboard.",
  preview: false,
});
