/** Settings: the General section. */

import { html, nothing } from "lit";
import { t } from "../styles";
import { ROW_ACTION_STYLES, shownRowActionStyle } from "../helpers/settings-cache";
import { SETTING_INT_RANGES } from "../helpers/setting-ranges";
import { selectField } from "../helpers/select-field";
import { checkField } from "../helpers/check-field";
import { typed } from "../helpers/typed-value";
import type { SettingsViewHost } from "./host";
import { intSetting, type IntSettingHost } from "./fields";
import { renderBatteryNotesHint, renderBatteryLifetimes, type BatteryHost } from "./section-battery";
import { renderMirrorTodoDefault, renderPersonLists, todoEntities, type TodoListsHost } from "./section-todo-lists";

type Host = Pick<SettingsViewHost, "_compactReferenceNumbers" | "_compacting" | "_personTargets" | "_sendTestNotification" | "_settings" | "_testingNotification" | "_testingUser" | "_updateSetting" | "hass"> & IntSettingHost & BatteryHost & TodoListsHost;

// Keep in lockstep with const.BUDGET_CURRENCIES (keys + order). Parity is
// enforced by tests/test_frontend_const_parity.py (drift fails CI).
const CURRENCIES = [
  "EUR", "USD", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD", "CNY", "INR", "BRL",
  "CZK", "PLN", "RUB", "SEK", "NOK", "DKK", "UAH", "ZAR",
];

/** The currency_decimals <select> options — derived from the registry range
 *  (0..3), not a literal list. */
const CURRENCY_DECIMAL_OPTIONS: readonly number[] = (([lo, hi]) =>
  Array.from({ length: hi - lo + 1 }, (_, i) => lo + i))(SETTING_INT_RANGES.currency_decimals);

export function renderGeneral(host: Host, L: string) {
  const g = host._settings!.general;
  // What the rows show now: icons while nobody chose.
  const rowStyle = shownRowActionStyle(g.row_action_style);
  // Suggestible notify targets for the picker below come from the backend
  // (build_notify_targets → general.notify_targets): legacy notify services +
  // notify entities minus the generic send_message, plus the current saved
  // value. Sharing the server list keeps this picker in lockstep with the
  // options-flow dropdown. The <datalist> keeps the input free-text so
  // custom / not-yet-loaded values still work.
  const notifyServices = g.notify_targets ?? [];
  const b = host._settings!.budget;
  return html`
    <div class="settings-section">
      <h3>${t("settings_general", L)}</h3>
      <label class="setting-row">
        <span class="setting-label">${t("settings_default_warning", L)}</span>
        <!-- No live() on the typed number inputs below (bug audit
             2026-09-12, #176 class): a hass re-render must not reset a
             half-typed value; rejects snap back via _onBoundedIntChange. -->
        <!-- 0 = no warning window (due soon only on the due date) — #145. -->
        ${intSetting(host, "default_warning_days", g.default_warning_days)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${t("settings_consumable_threshold", L)}</span>
        ${intSetting(host, "default_consumable_threshold", g.default_consumable_threshold ?? 10)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${t("settings_battery_low_percent", L)}</span>
        ${intSetting(host, "battery_low_percent", g.battery_low_percent ?? 20)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${t("settings_battery_recovered_percent", L)}</span>
        ${intSetting(host, "battery_recovered_percent", g.battery_recovered_percent ?? 50)}
      </label>
      <div class="setting-hint">${t("settings_battery_recovered_percent_hint", L)}</div>
      <label class="setting-row">
        <span class="setting-label">${t("settings_battery_low_delay", L)}</span>
        ${intSetting(host, "battery_low_delay_minutes", g.battery_low_delay_minutes ?? 0)}
      </label>
      <div class="setting-hint">${t("settings_battery_low_delay_hint", L)}</div>
      ${checkField({ cls: "setting-row", inputCls: "auto-record-recovery", checked: g.battery_auto_record_recovery === true, onChange: (e: Event) => host._updateSetting("battery_auto_record_recovery", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_battery_auto_record", L)}</span>`)}
      <div class="setting-hint">${t("settings_battery_auto_record_hint", L)}</div>
      ${renderBatteryNotesHint(host, L)}
      ${renderBatteryLifetimes(host, L)}
      <div class="setting-hint">${t("settings_thresholds_hint", L)}</div>
      <label class="setting-row">
        <span class="setting-label">${t("settings_part_search_url", L)}</span>
        <!-- D#182: no live() — same typed-input rule as the numbers above; the
             placeholder shows the automatic template (country, then language). -->
        <input type="url" class="part-search-url" .value=${g.part_search_url_template ?? ""}
          placeholder=${g.part_search_url_default ?? ""}
          @change=${(e: Event) => host._updateSetting("part_search_url_template", (e.target as HTMLInputElement).value.trim())} />
      </label>
      <div class="setting-hint">${t("settings_part_search_url_hint", L)}</div>
      <label class="setting-row wide-choice">
        <span class="setting-label">${t("settings_row_actions", L)}</span>
        ${selectField({ value: rowStyle, live: true, onChange: (e: Event) => host._updateSetting("row_action_style", (e.target as HTMLSelectElement).value) }, html`
          ${ROW_ACTION_STYLES.map((v) => html`
            <option value=${v} ?selected=${rowStyle === v}>${t(`row_actions_${v}`, L)}</option>`)}
        `)}
      </label>
      ${checkField({ cls: "setting-row", inputCls: "refs-in-lists", checked: g.ref_numbers_in_lists === true, onChange: (e: Event) => host._updateSetting("ref_numbers_in_lists", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_ref_numbers_in_lists", L)}</span>`)}
      <div class="setting-hint">${t("settings_ref_numbers_in_lists_hint", L)}</div>
      ${host.hass?.user?.is_admin
        ? html`<div class="setting-row">
            <span class="setting-label">${t("settings_compact_refs", L)}</span>
            <button class="btn compact-refs" ?disabled=${host._compacting} @click=${() => host._compactReferenceNumbers()}>
              <ha-icon icon="mdi:sort-numeric-ascending"></ha-icon> ${t("settings_compact_refs", L)}
            </button>
          </div>
          <div class="setting-hint">${t("settings_compact_refs_hint", L)}</div>`
        : nothing}
      <label class="setting-row">
        <span class="setting-label">${t("settings_currency", L)}</span>
        ${selectField({ value: b.currency, live: true, onChange: (e: Event) => host._updateSetting("budget_currency", (e.target as HTMLSelectElement).value) }, html`
          ${CURRENCIES.map((c) => html`<option value=${c} ?selected=${b.currency === c}>${c}</option>`)}
        `)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${t("settings_currency_decimals", L)}</span>
        ${selectField({ cls: "currency-decimals", value: String(b.currency_decimals ?? 0), live: true, onChange: (e: Event) => host._updateSetting("currency_decimals", Number((e.target as HTMLSelectElement).value)) }, html`
          ${CURRENCY_DECIMAL_OPTIONS.map((d) => html`<option value=${String(d)} ?selected=${(b.currency_decimals ?? 0) === d}>${d}</option>`)}
        `)}
      </label>
      <div class="setting-hint">${t("settings_currency_decimals_hint", L)}</div>
      <label class="setting-row">
        <span class="setting-label">${t("settings_parts_cost_mode", L)}</span>
        ${selectField({ cls: "parts-cost-mode", value: b.parts_cost_mode === "use" ? "use" : "purchase", live: true, onChange: (e: Event) => host._updateSetting("parts_cost_mode", (e.target as HTMLSelectElement).value) }, html`
          <option value="purchase" ?selected=${b.parts_cost_mode !== "use"}>${t("settings_parts_cost_purchase", L)}</option>
          <option value="use" ?selected=${b.parts_cost_mode === "use"}>${t("settings_parts_cost_use", L)}</option>
        `)}
      </label>
      <div class="setting-hint">${t("settings_parts_cost_mode_hint", L)}</div>
      ${checkField({ cls: "setting-row", checked: g.panel_enabled, onChange: (e: Event) => host._updateSetting("panel_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_panel_enabled", L)}</span>`)}
      ${g.panel_enabled ? html`
        <label class="setting-row">
          <span class="setting-label">${t("settings_panel_title", L)}</span>
          <input type="text" .value=${g.panel_title ?? ""}
            placeholder=${g.panel_title_default || "Maintenance"}
            maxlength="50"
            @change=${(e: Event) => host._updateSetting("panel_title", (e.target as HTMLInputElement).value.trim())} />
        </label>
      ` : ""}
      ${checkField({ cls: "setting-row", checked: g.install_assist_sentences ?? false, onChange: (e: Event) => host._updateSetting("install_assist_sentences", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_install_assist_sentences", L)}</span>`)}
      <div class="setting-hint">${t("settings_install_assist_sentences_hint", L)}</div>
      ${checkField({ cls: "setting-row", checked: g.notifications_enabled, onChange: (e: Event) => host._updateSetting("notifications_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_notifications", L)}</span>`)}
      ${g.notifications_enabled ? html`
        <label class="setting-row">
          <span class="setting-label">${t("settings_notify_service", L)}</span>
          <input type="text" list="ms-notify-services" .value=${g.notify_service}
            @change=${(e: Event) => host._updateSetting("notify_service", (e.target as HTMLInputElement).value.trim())} />
          <datalist id="ms-notify-services">
            ${notifyServices.map((s) => html`<option value=${s}></option>`)}
          </datalist>
        </label>
        <div class="setting-row">
          <span class="setting-label">${t("test_notification", L)}</span>
          <button class="ha-button secondary"
            ?disabled=${(!g.notify_service && !host._settings?.notifications?.event_only) || host._testingNotification}
            @click=${() => host._sendTestNotification()}>
            ${host._testingNotification ? t("testing", L) : t("send_test", L)}
          </button>
        </div>
        ${host._personTargets.length ? html`
          <div class="notify-per-person">
            <span class="setting-label">${t("notify_per_person", L)}</span>
            ${host._personTargets.map((target) => html`
              <div class="notify-person-row">
                <span class="notify-person-name">${target.name}</span>
                <span class="notify-person-target ${target.services.length ? "" : "muted"}">
                  ${target.services.length ? target.services.join(", ") : t("notify_no_own_device", L)}
                </span>
                <button class="ha-button secondary"
                  ?disabled=${!target.services.length || host._testingUser === target.user_id}
                  @click=${() => host._sendTestNotification(target.user_id)}>
                  ${host._testingUser === target.user_id ? t("testing", L) : t("send_test", L)}
                </button>
              </div>
            `)}
          </div>
        ` : nothing}
      ` : nothing}

      <label class="setting-row">
        <span class="setting-label" title=${t("settings_shopping_list_help", L)}>${t("settings_shopping_list", L)}</span>
        ${selectField({ value: g.shopping_list_entity || "", live: true, onChange: (e: Event) => host._updateSetting("shopping_list_entity", (e.target as HTMLSelectElement).value) }, html`
          <option value="" ?selected=${!g.shopping_list_entity}>${t("shopping_list_none", L)}</option>
          ${todoEntities(host.hass, g.shopping_list_entity || "").map((id) => html`
            <option value=${id} ?selected=${g.shopping_list_entity === id}>${id}</option>
          `)}
        `)}
      </label>
      ${renderMirrorTodoDefault(host, L, g.mirror_todo_default_entities ?? [])}
      ${renderPersonLists(host, L, g.todo_person_lists ?? {})}
    </div>
  `;
}
