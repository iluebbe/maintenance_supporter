/** Settings: the Notifications section, with the quiet hours. */

import { html, nothing } from "lit";
import { t } from "../styles";
import { selectField } from "../helpers/select-field";
import { NOTIFICATION_LANGUAGE_AUTO, NOTIFICATION_LANGUAGES, notificationLanguageName } from "../helpers/notification-languages";
import { normLang } from "../helpers/locale-core";
import { checkField } from "../helpers/check-field";
import { toggleWeekday, weekdayChips } from "../helpers/weekday-chips";
import type { SettingsResponse } from "./types";
import type { SettingsViewHost } from "./host";
import { intSetting, type IntSettingHost } from "./fields";

type Host = Pick<SettingsViewHost, "_drafted" | "_savedViews" | "_settings" | "_updateSetting" | "_writeDrafted" | "hass"> & IntSettingHost;

/** D#298: the completion news goes out at all (the mode is not off). The
 *  select for the task's people is drawn only then: it changes nothing
 *  while no completion is announced. */
function completionNewsOn(n: SettingsResponse["notifications"]): boolean {
  return !!n.completed && n.completed !== "off";
}

/** D#298: who else hears of a completion. A server that sends nothing (or
 *  a value nobody knows) means the household service only. */
function completedPeople(n: SettingsResponse["notifications"]): string {
  return n.completed_people === "others" || n.completed_people === "everyone" ? n.completed_people : "household";
}

/** D#277: other quiet hours on the days picked as the weekend. On such a
 *  day its morning ends and its evening starts at these times, so the
 *  night into Saturday ends at the weekend's end. */
function renderWeekendQuietHours(host: Host, n: SettingsResponse["notifications"], L: string) {
  const on = !!n.quiet_hours_weekend_enabled;
  const stored = n.quiet_hours_weekend_days ?? [5, 6];
  // The chips show a tap before the server answers (F10-7, `_drafts`).
  const days = host._drafted("quiet_hours_weekend_days", stored);
  return html`
    ${checkField({ cls: "setting-row sub-row quiet-weekend-toggle", checked: on, onChange: (e: Event) => host._updateSetting("quiet_hours_weekend_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-desc">${t("settings_quiet_weekend", L)}</span>`)}
    ${on ? html`
      <div class="setting-row sub-row quiet-weekend-row quiet-weekend">
        ${weekdayChips({ lang: L, selected: days, label: t("settings_quiet_weekend_days", L), cls: "quiet-weekend-days", onToggle: (day) => host._writeDrafted("quiet_hours_weekend_days", stored, (current) => toggleWeekday(current, day)) })}
      </div>
      <div class="setting-row sub-row quiet-weekend-row">
        <span class="setting-desc">${t("settings_quiet_start", L)}</span>
        <ms-date-field kind="time" required .hass=${host.hass} .lang=${L} class="quiet-weekend-start"
          .value=${n.quiet_hours_weekend_start ?? "23:00"}
          @value-changed=${(e: CustomEvent) => { const v = e.detail.value as string; if (v) host._updateSetting("quiet_hours_weekend_start", v); }}
        ></ms-date-field>
      </div>
      <div class="setting-row sub-row quiet-weekend-row">
        <span class="setting-desc">${t("settings_quiet_end", L)}</span>
        <ms-date-field kind="time" required .hass=${host.hass} .lang=${L} class="quiet-weekend-end"
          .value=${n.quiet_hours_weekend_end ?? "10:00"}
          @value-changed=${(e: CustomEvent) => { const v = e.detail.value as string; if (v) host._updateSetting("quiet_hours_weekend_end", v); }}
        ></ms-date-field>
      </div>
      <div class="setting-hint sub-hint quiet-weekend-hint">${t("settings_quiet_weekend_hint", L)}</div>
    ` : nothing}`;
}

export function renderNotifications(host: Host, L: string) {
  const n = host._settings!.notifications;
  const a = host._settings!.actions;
  return html`
    <div class="settings-section">
      <h3>${t("settings_notifications", L)}</h3>

      ${checkField({ cls: "setting-row", checked: n.due_soon_enabled, onChange: (e: Event) => host._updateSetting("notify_due_soon_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span>
          <span class="setting-label">${t("settings_notify_due_soon", L)}</span>
        </span>`)}
      ${n.due_soon_enabled ? html`
        <label class="setting-row sub-row">
          <span class="setting-desc">${t("settings_interval_hours", L)}</span>
          ${intSetting(host, "notify_due_soon_interval_hours", n.due_soon_interval_hours)}
        </label>
      ` : nothing}

      ${checkField({ cls: "setting-row", checked: n.overdue_enabled, onChange: (e: Event) => host._updateSetting("notify_overdue_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span>
          <span class="setting-label">${t("settings_notify_overdue", L)}</span>
        </span>`)}
      ${n.overdue_enabled ? html`
        <label class="setting-row sub-row">
          <span class="setting-desc">${t("settings_interval_hours", L)}</span>
          ${intSetting(host, "notify_overdue_interval_hours", n.overdue_interval_hours)}
        </label>
      ` : nothing}

      ${checkField({ cls: "setting-row", checked: n.triggered_enabled, onChange: (e: Event) => host._updateSetting("notify_triggered_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span>
          <span class="setting-label">${t("settings_notify_triggered", L)}</span>
        </span>`)}
      ${n.triggered_enabled ? html`
        <label class="setting-row sub-row">
          <span class="setting-desc">${t("settings_interval_hours", L)}</span>
          ${intSetting(host, "notify_triggered_interval_hours", n.triggered_interval_hours)}
        </label>
      ` : nothing}

      ${checkField({ cls: "setting-row", checked: n.quiet_hours_enabled, onChange: (e: Event) => host._updateSetting("quiet_hours_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_quiet_hours", L)}</span>`)}
      ${n.quiet_hours_enabled ? html`
        <div class="setting-row sub-row">
          <span class="setting-desc">${t("settings_quiet_start", L)}</span>
          <ms-date-field
            kind="time"
            required
            .hass=${host.hass}
            .lang=${L}
            .value=${n.quiet_hours_start}
            @value-changed=${(e: CustomEvent) => { const v = e.detail.value as string; if (v) host._updateSetting("quiet_hours_start", v); }}
          ></ms-date-field>
        </div>
        <div class="setting-row sub-row">
          <span class="setting-desc">${t("settings_quiet_end", L)}</span>
          <ms-date-field
            kind="time"
            required
            .hass=${host.hass}
            .lang=${L}
            .value=${n.quiet_hours_end}
            @value-changed=${(e: CustomEvent) => { const v = e.detail.value as string; if (v) host._updateSetting("quiet_hours_end", v); }}
          ></ms-date-field>
        </div>
        ${renderWeekendQuietHours(host, n, L)}
      ` : nothing}

      <label class="setting-row">
        <span class="setting-label">${t("settings_max_per_day", L)}</span>
        ${intSetting(host, "max_notifications_per_day", n.max_per_day)}
      </label>
      <!-- Every Snooze uses it — the task menu, a card, voice, the phone's
           button — so it is not tied to the Snooze action button (D#193:
           it only showed while that button was on). -->
      <label class="setting-row snooze-duration">
        <span class="setting-label">${t("settings_snooze_hours", L)}</span>
        ${intSetting(host, "snooze_duration_hours", a.snooze_duration_hours)}
      </label>
      <div class="setting-hint">${t("settings_snooze_hours_hint", L)}</div>

      ${checkField({ cls: "setting-row", checked: n.bundling_enabled, onChange: (e: Event) => host._updateSetting("notification_bundling_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_bundling", L)}</span>`)}
      ${n.bundling_enabled ? html`
        <label class="setting-row sub-row">
          <span class="setting-desc">${t("settings_bundle_threshold", L)}</span>
          ${intSetting(host, "notification_bundle_threshold", n.bundle_threshold)}
        </label>
      ` : nothing}
      ${checkField({ cls: "setting-row", checked: !!n.walk_enabled, onChange: (e: Event) => host._updateSetting("notification_walk_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_walk", L)}</span>`)}
      <div class="setting-hint">${t("settings_walk_hint", L)}</div>
      <label class="setting-row">
        <span class="setting-label">${t("settings_reminder_leads", L)}</span>
        <input type="text" placeholder="14, 3, 0"
          .value=${(n.reminder_lead_days || []).join(", ")}
          @change=${(e: Event) => {
            const leads = (e.target as HTMLInputElement).value
              .split(",")
              .map((s) => parseInt(s.trim(), 10))
              .filter((v) => Number.isInteger(v) && v >= 0 && v <= 365);
            host._updateSetting("reminder_lead_days", [...new Set(leads)]);
          }} />
      </label>
      <div class="setting-hint">${t("settings_reminder_leads_hint", L)}</div>
      <label class="setting-row">
        <span class="setting-label">${t("settings_notify_scope", L)}</span>
        ${selectField({ value: n.scope_view_id || "", live: true, onChange: (e: Event) => host._updateSetting("notify_scope_view_id", (e.target as HTMLSelectElement).value) }, html`
          <option value="" ?selected=${!n.scope_view_id}>${t("settings_notify_scope_all", L)}</option>
          ${host._savedViews.map(
            (v) => html`<option value=${v.id} ?selected=${n.scope_view_id === v.id}>${v.name}</option>`
          )}
        `)}
      </label>
      <div class="setting-hint">${t("settings_notify_scope_hint", L)}</div>
      <label class="setting-row">
        <span class="setting-label">${t("settings_notify_completed", L)}</span>
        ${selectField({ cls: "notify-completed", value: n.completed || "off", live: true, onChange: (e: Event) => host._updateSetting("notify_completed", (e.target as HTMLSelectElement).value) }, html`
          <option value="off">${t("notify_completed_off", L)}</option>
          <option value="automatic">${t("notify_completed_automatic", L)}</option>
          <option value="all">${t("notify_completed_all", L)}</option>
        `)}
      </label>
      <div class="setting-hint">${t("settings_notify_completed_hint", L)}</div>
      ${completionNewsOn(n) ? html`
        <label class="setting-row sub-row wide-choice">
          <span class="setting-desc">${t("settings_notify_completed_people", L)}</span>
          ${selectField({ cls: "notify-completed-people", value: completedPeople(n), live: true, onChange: (e: Event) => host._updateSetting("notify_completed_people", (e.target as HTMLSelectElement).value) }, html`
            <option value="household">${t("notify_completed_people_household", L)}</option>
            <option value="others">${t("notify_completed_people_others", L)}</option>
            <option value="everyone">${t("notify_completed_people_everyone", L)}</option>
          `)}
        </label>
        <div class="setting-hint">${t("settings_notify_completed_people_hint", L)}</div>
      ` : nothing}
      <label class="setting-row">
        <span class="setting-label">${t("settings_title_style", L)}</span>
        ${selectField({ cls: "notify-title-style", value: n.title_style || "default", live: true, onChange: (e: Event) => host._updateSetting("notification_title_style", (e.target as HTMLSelectElement).value) }, html`
          <option value="default">${t("title_style_default", L)}</option>
          <option value="object_name">${t("title_style_object_name", L)}</option>
          <option value="task_name">${t("title_style_task_name", L)}</option>
        `)}
      </label>
      <div class="setting-hint">${t("settings_title_style_hint", L)}</div>
      <label class="setting-row">
        <span class="setting-label">${t("settings_title_prefix", L)}</span>
        <!-- D#248: the home's name (Settings → System → General) as a suggestion. -->
        <input class="notify-title-prefix" type="text" list="ms-title-prefix" maxlength="40" .value=${n.title_prefix ?? ""}
          @change=${(e: Event) => host._updateSetting("notification_title_prefix", (e.target as HTMLInputElement).value.trim())} />
        <datalist id="ms-title-prefix">
          ${host.hass?.config?.location_name ? html`<option value=${host.hass.config.location_name}></option>` : nothing}
        </datalist>
      </label>
      <div class="setting-hint">${t("settings_title_prefix_hint", L)}</div>
      <label class="setting-row">
        <span class="setting-label">${t("settings_notification_language", L)}</span>
        ${selectField({ cls: "notify-language", value: n.language || NOTIFICATION_LANGUAGE_AUTO, live: true, onChange: (e: Event) => host._updateSetting("notification_language", (e.target as HTMLSelectElement).value) }, html`
          <option value=${NOTIFICATION_LANGUAGE_AUTO}>${t("notification_language_auto", L).replace("{language}", notificationLanguageName(normLang(host.hass?.config?.language ?? undefined)))}</option>
          ${NOTIFICATION_LANGUAGES.map(([code, name]) => html`<option value=${code}>${name}</option>`)}
        `)}
      </label>
      <div class="setting-hint">${t("settings_notification_language_hint", L)}</div>

      <div class="notify-rule">
      <h4 style="margin: 16px 0 8px; font-size: 14px;">${t("settings_notify_rule", L)}</h4>
      <div class="setting-hint">${t("settings_notify_rule_hint", L)}</div>
      ${checkField({ cls: "setting-row", checked: !!n.event_only, onChange: (e: Event) => host._updateSetting("notify_event_only", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_notify_event_only", L)}</span>`)}
      <div class="setting-hint">${t("settings_notify_event_only_hint", L)}</div>
      <label class="setting-row setting-row-block">
        <span class="setting-label">${t("settings_notify_extra_data", L)}</span>
        <!-- No live(): the view re-renders on every hass update and live()
             would snap the DOM back to the stored value mid-typing (#176). -->
        <textarea class="import-area notify-extra" .value=${n.extra_data || ""} maxlength="2000" spellcheck="false"
          placeholder=${'{"category": "maintenance", "critical": {{ priority == "high" }}, "navigate_to": "{{ url }}"}'}
          @change=${(e: Event) => host._updateSetting("notify_extra_data", (e.target as HTMLTextAreaElement).value)}
        ></textarea>
      </label>
      <div class="setting-hint">${t("settings_notify_extra_data_hint", L)}</div>
      </div>

      <h4 style="margin: 16px 0 8px; font-size: 14px;">${t("settings_actions", L)}</h4>
      ${checkField({ cls: "setting-row", checked: a.complete_enabled, onChange: (e: Event) => host._updateSetting("action_complete_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_action_complete", L)}</span>`)}
      ${checkField({ cls: "setting-row", checked: a.skip_enabled, onChange: (e: Event) => host._updateSetting("action_skip_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_action_skip", L)}</span>`)}
      ${checkField({ cls: "setting-row", checked: a.snooze_enabled, onChange: (e: Event) => host._updateSetting("action_snooze_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_action_snooze", L)}</span>`)}
      ${checkField({ cls: "setting-row", checked: a.weekly_digest_enabled, onChange: (e: Event) => host._updateSetting("weekly_digest_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_weekly_digest", L)}</span>`)}
      <div class="setting-hint">${t("settings_weekly_digest_hint", L)}</div>
      ${checkField({ cls: "setting-row", checked: a.warranty_reminder_enabled, onChange: (e: Event) => host._updateSetting("warranty_reminder_enabled", (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t("settings_warranty_reminder", L)}</span>`)}
      ${a.warranty_reminder_enabled ? html`
        <label class="setting-row sub-row">
          <span class="setting-desc">${t("settings_warranty_reminder_days", L)}</span>
          ${intSetting(host, "warranty_reminder_days", a.warranty_reminder_days)}
        </label>
      ` : nothing}
      <div class="setting-hint">${t("settings_warranty_reminder_hint", L)}</div>
    </div>
  `;
}
