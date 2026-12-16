/** Settings → General: what Battery Notes reports, and the typical battery
 *  lifetimes per type. */

import { html, nothing } from "lit";
import { t } from "../styles";
import { collapsible } from "../helpers/collapsible";
import { typed } from "../helpers/typed-value";
import type { SettingsViewHost } from "./host";

export type BatteryHost = Pick<SettingsViewHost, "_drafted" | "_settings" | "_writeDrafted">;

/** D#162 follow-up: the typical-lifetime table — fleet types first, each
 *  with its effective months and where they come from; editing a value
 *  writes the household override, "Use default" removes it. Only batteries
 *  WITHOUT a percentage use these (the hint says so). */
export function renderBatteryLifetimes(host: BatteryHost, L: string) {
  const rows = host._settings?.general?.battery_lifetimes;
  if (!rows || !rows.length) return nothing;
  // Each edit sends the whole map: two types changed in a row sent the map
  // of the last render twice, and the first change was lost. A row shows
  // the months being written while a write of the table is out, and the
  // next edit starts from them (review 2026-12-06, M22; `_drafts`).
  const stored = host._settings?.general?.battery_lifetime_months ?? {};
  const overrides = host._drafted("battery_lifetime_months", stored);
  // A type the map being written no longer names runs on its default:
  // while "Use default" was on its way the row still showed the override
  // it had just dropped (review 2026-12-06, follow-up F3).
  const shown = (r: NonNullable<typeof rows>[number]): number => (overrides === stored ? r.months : overrides[r.type] ?? r.default_months);
  const sourceLabel = (r: NonNullable<typeof rows>[number]) => t("lifetime_source_" + r.source, L);
  const unit = t("settings_battery_lifetime_months", L);
  const learnedLine = (r: NonNullable<typeof rows>[number]) =>
    r.learned_models.length
      ? html`<div class="bl-learned">${t("settings_battery_lifetime_learned_models", L).replace(
          "{list}",
          r.learned_models.map((m) => `${m.model} ${m.months} ${unit} (${m.samples})`).join(" · "),
        )}</div>`
      : nothing;
  // No live() on the month inputs (bug audit 2026-09-12, #176 class): the
  // view re-renders on every hass assignment and live() reset a half-typed
  // value to the stored months. An out-of-range entry snaps back by
  // writing the input directly instead. A rejected one snaps back through
  // the draft: the row shows the entry while its write is out and the
  // server's months once it was refused. (Writing a number remembered
  // from before the write was wrong when a later edit of the same row was
  // still out.)
  const commit = (type: string, input: HTMLInputElement, before: number) => {
    const months = Number.parseInt(input.value, 10);
    if (!Number.isFinite(months) || months < 1 || months > 240) { input.value = String(before); return; }
    void host._writeDrafted("battery_lifetime_months", stored, (current) => ({ ...current, [type]: months }));
  };
  const reset = (type: string) => {
    void host._writeDrafted("battery_lifetime_months", stored, (current) => {
      const next = { ...current };
      delete next[type];
      return next;
    });
  };
  const fleetRows = rows.filter((r) => r.in_fleet);
  const otherRows = rows.filter((r) => !r.in_fleet);
  const row = (r: NonNullable<typeof rows>[number]) => html`
    <div class="bl-row ${r.source === "override" ? "bl-override" : ""}">
      <span class="bl-type">${r.type}${r.in_fleet ? html` <span class="bl-fleet">${t("settings_battery_lifetime_in_fleet", L)}</span>` : nothing}</span>
      <input class="bl-months" type="number" min="1" max="240" .value=${typed(String(shown(r)))}
        @change=${(e: Event) => commit(r.type, e.target as HTMLInputElement, shown(r))} />
      <span class="bl-unit">${t("settings_battery_lifetime_months", L)}</span>
      <span class="bl-source">${sourceLabel(r)}</span>
      ${r.source === "override"
        ? html`<button type="button" class="bl-reset" @click=${() => reset(r.type)}>${t("settings_battery_lifetime_reset", L)}</button>`
        : nothing}
      ${learnedLine(r)}
    </div>`;
  return html`
    <h4 class="bl-title">${t("settings_battery_lifetimes", L)}</h4>
    <div class="setting-hint">${t("settings_battery_lifetimes_hint", L)}</div>
    <div class="bl-table">
      ${fleetRows.map(row)}
      ${otherRows.length
        ? html`${collapsible({ cls: "bl-more", header: html`${otherRows.length} ×` }, html`${otherRows.map(row)}`)}`
        : nothing}
    </div>
  `;
}

/** #146 follow-up: what Battery Notes currently reports, with the rule
 *  spelled out — warn-toned when its default sits above our floor (then a
 *  lowered floor would silently change nothing for noted batteries). */
export function renderBatteryNotesHint(host: BatteryHost, L: string) {
  const bn = host._settings?.general?.battery_notes;
  if (!bn || !bn.devices) return nothing;
  const floor = host._settings?.general?.battery_low_percent ?? 20;
  const warn = bn.default > floor;
  const summary = t("bn_summary", L)
    .replace("{name}", "Battery Notes")
    .replace("{pct}", String(bn.default))
    .replace("{n}", String(bn.devices));
  const rule = (warn ? t("bn_above_floor", L).replace("{name}", "Battery Notes") : t("bn_floor_decides", L))
    .replace("{floor}", String(floor));
  // The integration name becomes the link, the rest stays text. ja/zh
  // punctuate with the fullwidth colon — an ASCII-only split linked the
  // whole sentence and then duplicated its last character (bug review
  // 2026-09-04).
  const cut = summary.search(/[:：]/);
  const linkText = cut < 0 ? summary : summary.slice(0, cut);
  const rest = cut < 0 ? "" : summary.slice(cut);
  return html`
    <div class="bn-note${warn ? " warn" : ""}">
      <ha-icon icon="${warn ? "mdi:alert-outline" : "mdi:battery-heart-variant"}"></ha-icon>
      <span>
        <a class="bn-link" href="/config/integrations/integration/battery_notes">${linkText}</a>${rest}
        ${bn.overrides.length
          ? html` · ${t("bn_overrides", L).replace("{n}", String(bn.overrides.length + bn.more))}
              ${bn.overrides.map((o, i) => html`${i ? " · " : " "}${o.device_id
                ? html`<a class="bn-link" href="/config/devices/device/${o.device_id}">${o.name}</a>`
                : o.name} (${o.threshold} %)`)}
              ${bn.more ? html` <span class="bn-more">${t("bn_more", L).replace("{n}", String(bn.more))}</span>` : nothing}`
          : nothing}
        <span class="bn-sub">${rule}</span>
      </span>
    </div>`;
}
