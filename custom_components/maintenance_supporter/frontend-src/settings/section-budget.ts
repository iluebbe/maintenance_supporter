/** Settings: the Budget section. */

import { html, nothing } from "lit";
import { t } from "../styles";
import { checkField } from "../helpers/check-field";
import { typed } from "../helpers/typed-value";
import type { SettingsViewHost } from "./host";
import { intSetting, type IntSettingHost } from "./fields";

type Host = Pick<SettingsViewHost, "_settings" | "_updateSetting"> & IntSettingHost;

export function renderBudget(host: Host, L: string) {
  const b = host._settings!.budget;
  // A refused amount (-50) gives way to the stored one, as the other typed
  // settings do.
  const save = (e: Event, key: string, stored: number) => {
    const input = e.target as HTMLInputElement;
    void host._updateSetting(key, parseFloat(input.value) || 0).then((ok) => { if (!ok) input.value = String(stored); });
  };
  return html`
    <div class="settings-section" data-section="budget">
      <h3>${t("settings_budget", L)}</h3>
      <label class="setting-row">
        <span class="setting-label">${t("settings_budget_monthly", L)}</span>
        <input type="number" min="0" step="0.01" .value=${typed(String(b.monthly))}
          @change=${(e: Event) => save(e, "budget_monthly", b.monthly)} />
      </label>
      <label class="setting-row">
        <span class="setting-label">${t("settings_budget_yearly", L)}</span>
        <input type="number" min="0" step="0.01" .value=${typed(String(b.yearly))}
          @change=${(e: Event) => save(e, "budget_yearly", b.yearly)} />
      </label>
      ${checkField({ cls: "setting-row", checked: b.alerts_enabled, onChange: (e: Event) => host._updateSetting("budget_alerts_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_budget_alerts", L)}</span>`)}
      ${b.alerts_enabled ? html`
        <label class="setting-row sub-row">
          <span class="setting-desc">${t("settings_budget_threshold", L)}</span>
          ${intSetting(host, "budget_alert_threshold", b.alert_threshold_pct)}
        </label>
      ` : nothing}
    </div>
  `;
}
