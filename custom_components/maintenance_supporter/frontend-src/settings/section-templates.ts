/** Settings: the template gallery, which templates it offers. */

import { html, nothing } from "lit";
import { t } from "../styles";
import { checkField } from "../helpers/check-field";
import { onActivationKey } from "../helpers/keyboard";
import type { SettingsViewHost } from "./host";
import { switchRow, switchesAreHa } from "./fields";

type Host = Pick<SettingsViewHost, "_allTemplates" | "_drafted" | "_settings" | "_templateCategories" | "_toggleTemplate" | "_toggleTemplateGroup" | "_toggleTplGroupOpen" | "_tplOpenGroups">;

export function renderTemplateToggles(host: Host, L: string) {
  // Drafted: each switch sends the whole list of hidden templates (M22, `_drafts`).
  const hidden = new Set(host._drafted("disabled_template_ids", host._settings!.disabled_template_ids || []));
  // v2.27: cluster by category (declaration order = display order) so the
  // growing catalog stays scannable — each group gets a header with its
  // icon, an enabled/total count and a toggle-all checkbox.
  const byCat = new Map<string, typeof host._allTemplates>();
  for (const catId of Object.keys(host._templateCategories)) byCat.set(catId, []);
  for (const tpl of host._allTemplates) {
    if (!byCat.has(tpl.category)) byCat.set(tpl.category, []);
    byCat.get(tpl.category)!.push(tpl);
  }
  const catName = (catId: string) =>
    (host._templateCategories[catId]?.["name_" + L] as string)
    || (host._templateCategories[catId]?.name_en as string)
    || catId;
  return html`
    <div class="settings-section" data-section="templates">
      <h3>${t("settings_templates_label", L)}</h3>
      <p class="section-desc">${t("settings_templates_hint", L)}</p>
      ${[...byCat.entries()].filter(([, tpls]) => tpls.length > 0).map(([catId, tpls]) => {
        const enabled = tpls.filter((tpl) => !hidden.has(tpl.id)).length;
        // Collapsed by default (user request): the gallery lists 30+
        // templates — folded groups with an enabled/total count keep the
        // settings page short; expand only what you're curating.
        const open = host._tplOpenGroups.has(catId);
        return html`
          <div class="tpl-group">
            <div
              class="tpl-group-head"
              role="button"
              tabindex="0"
              @click=${() => host._toggleTplGroupOpen(catId)}
              @keydown=${onActivationKey(() => host._toggleTplGroupOpen(catId))}
            >
              <ha-icon class="tpl-chevron" icon=${open ? "mdi:chevron-down" : "mdi:chevron-right"}></ha-icon>
              <ha-icon icon=${(host._templateCategories[catId]?.icon as string) || "mdi:folder-outline"}></ha-icon>
              <span class="tpl-group-name">${catName(catId)}</span>
              <span class="tpl-group-count">${enabled}/${tpls.length}</span>
              <span class="tpl-group-check" @click=${(e: Event) => e.stopPropagation()} @keydown=${(e: Event) => e.stopPropagation()}>
                ${checkField({ title: t("settings_templates_toggle_group", L), checked: enabled === tpls.length,
                  onChange: (e: Event) => host._toggleTemplateGroup(tpls.map((tpl) => tpl.id), (e.target as HTMLInputElement).checked) }, nothing)}
              </span>
            </div>
            ${open
              ? tpls.map((tpl) => html`
                  ${switchesAreHa()
                    ? switchRow(tpl.name, undefined, !hidden.has(tpl.id), (on) => host._toggleTemplate(tpl.id, on), "tpl-row")
                    : html`${checkField({ cls: "setting-row tpl-row", checked: !hidden.has(tpl.id), onChange: (e: Event) => host._toggleTemplate(tpl.id, (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${tpl.name}</span>`)}`}
                `)
              : nothing}
          </div>
        `;
      })}
    </div>
  `;
}
