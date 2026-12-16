/** Settings: the home profile (dwelling, climate, region) the templates
 *  follow. Drawn from what the templates read brought along. */

import { html, nothing } from "lit";
import { t } from "../styles";
import { countryName, detectionReasons, dwellingLabel, type HomeProfile } from "../helpers/home-profile";
import { selectField } from "../helpers/select-field";
import type { SettingsViewHost } from "./host";

type Host = Pick<SettingsViewHost, "_homeProfile" | "_setHomeRegion" | "_setHomeType" | "_settings">;

export function renderHomeProfile(host: Host, L: string) {
  const p = host._homeProfile;
  const setting = host._settings!.home_type || "auto";
  const c = p?.climate;
  const climate = c && c.koppen
    ? t("home_climate_value", L)
        .replace("{koppen}", c.koppen)
        .replace("{cold}", String(c.coldest_c ?? "–"))
        .replace("{warm}", String(c.warmest_c ?? "–"))
    : t("home_climate_unknown", L);
  const country = countryName(p?.country, L);
  return html`
    <div class="settings-section" data-section="home_profile">
      <h3>${t("home_profile_title", L)}</h3>
      <p class="section-desc">${t("home_profile_hint", L)}</p>
      <label class="setting-row">
        <span class="setting-label">${t("home_type_label", L)}</span>
        ${selectField({ cls: "home-type", value: setting, live: true, onChange: (e: Event) => void host._setHomeType((e.target as HTMLSelectElement).value) }, html`
          <option value="auto" ?selected=${setting === "auto"}>
            ${t("home_type_auto", L).replace("{detected}", dwellingLabel(p?.dwelling_detected ?? "unknown", L))}
          </option>
          <option value="house" ?selected=${setting === "house"}>${t("home_dwelling_house", L)}</option>
          <option value="apartment" ?selected=${setting === "apartment"}>${t("home_dwelling_apartment", L)}</option>
        `)}
      </label>
      ${p && p.dwelling_reasons.length
        ? html`<div class="setting-hint home-detected">
            ${t("home_detected_from", L).replace("{reasons}", detectionReasons(p.dwelling_reasons, L))}
          </div>`
        : nothing}
      <div class="setting-row home-climate">
        <span class="setting-label">${t("home_climate_label", L)}</span>
        <span class="home-climate-value">${country ? `${country} · ` : ""}${climate}</span>
      </div>
      ${p?.regions?.length ? renderHomeRegion(host, p, L) : nothing}
      ${p?.hemisphere === "south" ? html`<div class="setting-hint">${t("home_hemisphere_south", L)}</div>` : nothing}
      ${p && p.traits.length
        ? html`<div class="home-traits">
            ${p.traits.map((tr) => html`<span class="home-trait">${t(`home_trait_${tr}`, L)}</span>`)}
          </div>`
        : nothing}
    </div>
  `;
}

/** 2.94: the state / province whose rules the templates follow — shown
 *  only where the country has such rules (data/regions). */
function renderHomeRegion(host: Host, p: HomeProfile, L: string) {
  const regions = p.regions || [];
  const setting = host._settings!.home_region || "auto";
  const value = regions.some((r) => r.code === setting) ? setting : "auto";
  const detected = p.region_detected_name || t("home_region_none", L);
  return html`
    <label class="setting-row">
      <span class="setting-label">${t("home_region_label", L)}</span>
      ${selectField({ cls: "home-region", value: value, live: true, onChange: (e: Event) => void host._setHomeRegion((e.target as HTMLSelectElement).value) }, html`
        <option value="auto" ?selected=${value === "auto"}>${t("home_type_auto", L).replace("{detected}", detected)}</option>
        ${regions.map((r) => html`<option value=${r.code} ?selected=${value === r.code}>${r.name}</option>`)}
      `)}
    </label>
    <div class="setting-hint">${t("home_region_hint", L)}</div>
  `;
}
