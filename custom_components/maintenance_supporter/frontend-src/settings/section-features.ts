/** Settings: the feature switches (the page's first section). */

import { html } from "lit";
import type { AdvancedFeatures } from "../types";
import { t } from "../styles";
import type { SettingsViewHost } from "./host";
import { switchRow } from "./fields";

type Host = Pick<SettingsViewHost, "_settings" | "_updateSetting">;

export function renderFeatures(host: Host, L: string) {
  const f = host._settings!.features;
  // data-section="settings" makes this the default landing target for
  // generic "open settings" deep links. Groups CRUD lives in the global
  // options flow (Configure button on the integration entry) so a
  // "groups" target also lands here as the closest match.
  const items: { key: keyof AdvancedFeatures; settingKey: string; label: string; desc: string }[] = [
    { key: "adaptive", settingKey: "advanced_adaptive_visible", label: t("feat_adaptive", L), desc: t("feat_adaptive_desc", L) },
    { key: "seasonal", settingKey: "advanced_seasonal_visible", label: t("feat_seasonal", L), desc: t("feat_seasonal_desc", L) },
    { key: "environmental", settingKey: "advanced_environmental_visible", label: t("feat_environmental", L), desc: t("feat_environmental_desc", L) },
    { key: "budget", settingKey: "advanced_budget_visible", label: t("feat_budget", L), desc: t("feat_budget_desc", L) },
    { key: "groups", settingKey: "advanced_groups_visible", label: t("feat_groups", L), desc: t("feat_groups_desc", L) },
    { key: "checklists", settingKey: "advanced_checklists_visible", label: t("feat_checklists", L), desc: t("feat_checklists_desc", L) },
    { key: "schedule_time", settingKey: "advanced_schedule_time_visible", label: t("feat_schedule_time", L), desc: t("feat_schedule_time_desc", L) },
    { key: "completion_actions", settingKey: "advanced_completion_actions_visible", label: t("feat_completion_actions", L), desc: t("feat_completion_actions_desc_v2", L) },
    { key: "places", settingKey: "advanced_places_visible", label: t("feat_places", L), desc: t("feat_places_desc", L) },
  ];

  return html`
    <div class="settings-section" data-section="settings" data-section-alt="groups">
      <h3>${t("settings_features", L)}</h3>
      <p class="section-desc">${t("settings_features_desc", L)}</p>
      ${items.map((item) => switchRow(item.label, item.desc, f[item.key], (on) => host._updateSetting(item.settingKey, on)))}
    </div>
  `;
}
