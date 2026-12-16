/** Task dialog, the notifications section: the mute, the icon and the
 *  task's own texts. */

import { html, nothing } from "lit";
import { checkField } from "../helpers/check-field";
import { collapsible } from "../helpers/collapsible";
import { NOTIFICATION_TEXT_KINDS, NOTIFICATION_TEXT_PLACEHOLDERS, NOTIFY_TEXT_KIND_HINTS } from "../helpers/notification-texts";
import { defaultNotifyIcon } from "../helpers/notify-icons";
import { t } from "../styles";
import { section } from "./fields";
import type { HostOf } from "./host";

/** What this module reads and sets of the dialog. */
export type NotificationsHost = HostOf<
  | "hass" | "_notifyEnabled" | "_notifyIcon" | "_notifyTexts" | "_notifyTextsOpen" | "_scheduleType"
  | "_setNotifyText" | "_type"
>;

/** #216 follow-up: notifications are their own section — next to the
 *  shared-with list, "No notifications" read as one of its people. */
export function renderNotificationsSection(host: NotificationsHost, L: string) {
  return section("notifications-section", t("task_section_notifications", L), html`
        ${checkField({ cls: "req-option", checked: !host._notifyEnabled, onChange: (e: Event) => (host._notifyEnabled = !(e.target as HTMLInputElement).checked) }, html`<span>${t("no_notifications", L)}</span>`)}
        ${!host._notifyEnabled ? html`<div class="field-help">${t("no_notifications_help", L)}</div>` : nothing}
        <ha-icon-picker
          class="notify-icon-picker"
          .hass=${host.hass}
          label="${t("notify_icon", L)}"
          .value=${host._notifyIcon}
          @value-changed=${(e: CustomEvent) =>
            (host._notifyIcon = (e.detail.value as string) || "")}
        ></ha-icon-picker>
        <div class="field-help notify-icon-help">
          <ha-icon icon=${host._notifyIcon.trim() || defaultNotifyIcon(host._type)}></ha-icon>
          ${t("notify_icon_hint", L).replace("{default}", defaultNotifyIcon(host._type))}
        </div>
        ${renderNotifyTexts(host, L)}
  `);
}

/** #252: the task's own notification texts, a title and a message per
 *  kind; an empty field keeps the standard text. Triggered only where
 *  the task has a sensor rule (or a text for it already). */
export function renderNotifyTexts(host: NotificationsHost, L: string) {
  const kinds = NOTIFICATION_TEXT_KINDS.filter((k) => k !== "triggered" || host._scheduleType === "sensor_based" || !!host._notifyTexts.triggered);
  return collapsible({ cls: "notify-texts", open: host._notifyTextsOpen, header: t("notify_texts", L) }, html`
    <p class="field-help">${t("notify_texts_hint", L)}</p>
    ${kinds.map((kind) => html`
      <div class="notify-text" data-kind=${kind}>
        <div class="notify-text-kind">${t(kind, L)}</div>
        <ms-textfield class="notify-text-title" label=${t("notify_texts_title", L)} .value=${host._notifyTexts[kind]?.title ?? ""}
          @input=${(e: Event) => host._setNotifyText(kind, "title", (e.target as HTMLInputElement).value)}></ms-textfield>
        <ms-textfield class="notify-text-message" label=${t("notify_texts_message", L)} multiline .rows=${2} .value=${host._notifyTexts[kind]?.message ?? ""}
          @input=${(e: Event) => host._setNotifyText(kind, "message", (e.target as HTMLInputElement).value)}></ms-textfield>
        <div class="field-help">${t("notify_texts_placeholders", L).replace("{list}", NOTIFICATION_TEXT_PLACEHOLDERS[kind].map((p) => `{${p}}`).join(" "))}${NOTIFY_TEXT_KIND_HINTS[kind] ? ` ${t(NOTIFY_TEXT_KIND_HINTS[kind], L)}` : ""}${NOTIFICATION_TEXT_PLACEHOLDERS[kind].includes("days_since") ? ` ${t("notify_texts_days_since_hint", L)}` : ""}</div>
      </div>`)}
  `);
}
