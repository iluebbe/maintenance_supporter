/** Settings: export and import, with the import's "check first" (phase 3)
 *  and the documents archive. */

import { html, nothing } from "lit";
import { t } from "../styles";
import { IMPORT_WARNINGS_SHOWN, type ImportSkipKind } from "../helpers/import-format";
import { collapsible } from "../helpers/collapsible";
import { checkField } from "../helpers/check-field";
import type { SettingsViewHost } from "./host";

type Host = Pick<SettingsViewHost, "_clearImportResult" | "_docArchiveLoading" | "_exportCsv" | "_exportDocsArchive" | "_exportHistoryCsv" | "_exportJson" | "_exportObjects" | "_exportObjectsLoaded" | "_exportSelectedEntries" | "_exportSettings" | "_exportYaml" | "_historyCsvFrom" | "_historyCsvTo" | "_importChecked" | "_importCsv" | "_importCsvAction" | "_importDocsArchive" | "_importLoading" | "_importSkipped" | "_importUnmatched" | "_importWarnings" | "_includeHistory" | "_loadExportObjects" | "_sendImport" | "_toggleExportObject" | "_triggerDocsArchiveImport" | "hass">;

/** D#309: one sentence per reason an import left objects out. */
const IMPORT_SKIPPED_TEXT: Record<ImportSkipKind, string> = {
  exists: "settings_import_skipped_exists",
  invalid: "settings_import_skipped_invalid",
  error: "settings_import_skipped_error",
};

export function renderImportExport(host: Host, L: string) {
  return html`
    <div class="settings-section">
      <h3>${t("settings_import_export", L)}</h3>
      <div class="settings-actions">
        ${checkField({ cls: "export-history-toggle", checked: host._includeHistory, onChange: (e: Event) => { host._includeHistory = (e.target as HTMLInputElement).checked; } }, html`${t("settings_include_history", L)}`)}
      </div>
      <div class="settings-actions">
        ${!host._exportObjectsLoaded
          ? html`<button @click=${() => host._loadExportObjects()}>${t("settings_export_selection", L)}</button>`
          : html`
            ${collapsible({ cls: "qr-filter-panel", header: t("settings_export_selection", L) }, html`
              <div class="qr-object-list">
                ${host._exportObjects.length === 0
                  ? html`<div class="hint">${t("no_objects", L)}</div>`
                  : host._exportObjects.map((obj) => html`
                    ${checkField({ cls: "qr-object-row", checked: host._exportSelectedEntries.size === 0 || host._exportSelectedEntries.has(obj.entry_id), onChange: (e: Event) => host._toggleExportObject(obj.entry_id, (e.target as HTMLInputElement).checked) }, html`<span>${obj.name}</span>
                      <span class="qr-task-count">${obj.task_count}</span>`)}
                  `)}
              </div>
            `)}
          `}
      </div>
      <div class="settings-actions">
        <button @click=${() => host._exportJson()}>${t("settings_export_json", L)}</button>
        <button @click=${() => host._exportYaml()}>${t("settings_export_yaml", L)}</button>
        <button @click=${() => host._exportCsv()}>${t("settings_export_csv", L)}</button>
        <button @click=${() => host._exportSettings()}>${t("settings_export_settings", L)}</button>
      </div>
      <div class="settings-actions history-csv-block">
        <ms-date-field class="history-csv-date history-csv-from" kind="date" clearable .hass=${host.hass} .lang=${L}
          .label=${t("settings_export_history_from", L)} .value=${host._historyCsvFrom}
          @value-changed=${(e: CustomEvent) => { host._historyCsvFrom = (e.detail.value as string) || ""; }}></ms-date-field>
        <ms-date-field class="history-csv-date history-csv-to" kind="date" clearable .hass=${host.hass} .lang=${L}
          .label=${t("settings_export_history_to", L)} .value=${host._historyCsvTo}
          @value-changed=${(e: CustomEvent) => { host._historyCsvTo = (e.detail.value as string) || ""; }}></ms-date-field>
        <button class="history-csv-btn" @click=${() => host._exportHistoryCsv()}>${t("settings_export_history_csv", L)}</button>
      </div>
      <div class="settings-actions docs-archive-block">
        <h4>${t("settings_docs_archive", L)}</h4>
        <p class="section-desc">${t("settings_docs_archive_hint", L)}</p>
        <div class="settings-actions">
          <button ?disabled=${host._docArchiveLoading} @click=${() => host._exportDocsArchive()}>
            ${t("settings_docs_export_btn", L)}
          </button>
          <button ?disabled=${host._docArchiveLoading} @click=${() => host._triggerDocsArchiveImport()}>
            ${host._docArchiveLoading ? "…" : t("settings_docs_import_btn", L)}
          </button>
          <input class="docs-archive-file" type="file" accept=".zip" hidden
            @change=${(e: Event) => host._importDocsArchive(e)} />
        </div>
      </div>
      <div class="import-section">
        <textarea class="import-area" .value=${host._importCsv}
          placeholder=${t("settings_import_placeholder", L)}
          @input=${(e: Event) => {
            host._importCsv = (e.target as HTMLTextAreaElement).value;
            // What a check found holds for the text it read.
            if (host._importChecked) host._clearImportResult();
          }}
        ></textarea>
        <div class="settings-actions">
          <button class="import-check-btn" ?disabled=${!host._importCsv.trim() || host._importLoading}
            @click=${() => host._sendImport(true)}>
            ${host._importLoading ? "…" : t("settings_import_check_btn", L)}
          </button>
          <button class="import-btn" ?disabled=${!host._importCsv.trim() || host._importLoading}
            @click=${() => host._importCsvAction()}>
            ${host._importLoading ? "…" : t("settings_import_btn", L)}
          </button>
        </div>
        ${host._importChecked
          ? html`<div class="import-notice import-checked" role="status">
              ${t("settings_import_check_result", L).replace("{count}", String(host._importChecked.count))}
              ${host._importChecked.settings ? html` ${t("settings_import_check_settings", L)}` : nothing}
            </div>`
          : nothing}
        ${host._importSkipped.map((group) => html`
          <div class="import-notice import-skipped" data-kind=${group.kind}>
            ${t(IMPORT_SKIPPED_TEXT[group.kind], L).replace(
              "{names}",
              group.names.join(", ") + (group.more ? `, … (+${group.more})` : ""),
            )}
          </div>`)}
        ${host._importWarnings.length
          ? html`<div class="import-notice import-warnings">
              ${t(host._importChecked ? "settings_import_check_warnings" : "settings_import_warnings", L)}
              <ul>
                ${host._importWarnings.slice(0, IMPORT_WARNINGS_SHOWN).map((group) => group.warnings.map((warning) => html`
                  <li><strong>${group.name}</strong>: ${warning}</li>`))}
                ${host._importWarnings.length > IMPORT_WARNINGS_SHOWN
                  ? html`<li>… (+${host._importWarnings.length - IMPORT_WARNINGS_SHOWN})</li>`
                  : nothing}
              </ul>
            </div>`
          : nothing}
        ${host._importUnmatched.length
          ? html`<div class="import-notice import-unmatched">
              ${t(host._importChecked ? "settings_import_check_unmatched_users" : "settings_import_unmatched_users", L)
                .replace("{names}", host._importUnmatched.join(", "))}
            </div>`
          : nothing}
      </div>
    </div>
  `;
}
