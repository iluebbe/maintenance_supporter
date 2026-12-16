/** Settings: the columns of the objects table (#67). */

import { html } from "lit";
import { t } from "../styles";
import { OBJECT_COLUMNS, sanitizeColumns } from "../helpers/object-columns";
import { checkField } from "../helpers/check-field";
import type { SettingsViewHost } from "./host";

type Host = Pick<SettingsViewHost, "_drafted" | "_settings" | "_toggleColumn">;

export function renderObjectsColumns(host: Host, L: string) {
  // Drafted: each box sends the whole list of columns (M22, `_drafts`).
  const selected = sanitizeColumns(host._drafted("objects_table_columns", host._settings!.objects_table_columns));
  return html`
    <div class="settings-section" data-section="objects_table_columns">
      <h3>${t("objects_table_columns_label", L)}</h3>
      <p class="section-desc">${t("objects_table_columns_hint", L)}</p>
      ${OBJECT_COLUMNS.map((col) => html`
        ${checkField({ cls: "setting-row", checked: selected.includes(col.key), disabled: !!col.required, onChange: (e: Event) => host._toggleColumn(col.key, (e.target as HTMLInputElement).checked), boxAfter: true }, html`<span class="setting-label">${t(col.labelKey, L)}</span>`)}
      `)}
    </div>
  `;
}
