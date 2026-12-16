/** Settings: archive and retention (v2.10.0). */

import { html } from "lit";
import { t } from "../styles";
import type { SettingsViewHost } from "./host";
import { intSetting, type IntSettingHost } from "./fields";

type Host = Pick<SettingsViewHost, "_settings"> & IntSettingHost;

export function renderArchive(host: Host, L: string) {
  const a = host._settings!.archive ?? { oneoff_days: 14, delete_archived_oneoff_days: 0 };
  return html`
    <div class="settings-section" data-section="archive">
      <h3>${t("settings_archive", L)}</h3>
      <p class="section-desc">${t("settings_archive_desc", L)}</p>
      <label class="setting-row">
        <span class="setting-label">${t("settings_archive_oneoff_days", L)}</span>
        ${intSetting(host, "archive_oneoff_days", a.oneoff_days)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${t("settings_delete_archived_oneoff_days", L)}</span>
        ${intSetting(host, "delete_archived_oneoff_days", a.delete_archived_oneoff_days)}
      </label>
    </div>
  `;
}
