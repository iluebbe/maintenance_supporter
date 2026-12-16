/** Settings: print QR codes (v1.1.0), the section and the sheet it prints. */

import { html, nothing } from "lit";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { t } from "../styles";
import { escapeHtml } from "../helpers/html-escape";
import { collapsible } from "../helpers/collapsible";
import { selectField } from "../helpers/select-field";
import { checkField } from "../helpers/check-field";
import type { SettingsViewHost } from "./host";
import type { QrCode } from "./types";

type Host = Pick<SettingsViewHost, "_generateBatch" | "_loadQrObjects" | "_printQrs" | "_qrActions" | "_qrBatchLoading" | "_qrBatchResults" | "_qrObjects" | "_qrObjectsLoaded" | "_qrSelectedEntries" | "_qrUrlMode" | "_toggleQrAction" | "_toggleQrObject">;

/** The objects the batch prints for: the ticked ones, or all when none is. */
function qrSelectedRows(host: Pick<Host, "_qrObjects" | "_qrSelectedEntries">): Array<{ entry_id: string; task_count: number; quick_count: number }> {
  return host._qrSelectedEntries.size === 0 ? host._qrObjects : host._qrObjects.filter((o) => host._qrSelectedEntries.has(o.entry_id));
}

export function renderPrintQr(host: Host, L: string) {
  const rows = qrSelectedRows(host);
  const taskCount = rows.reduce((n, o) => n + o.task_count, 0);
  // #192: the quick-complete code only exists for tasks with defaults —
  // offered when the chosen objects have any (not tied to the completion-
  // actions switch: defaults set before it was turned off still work).
  const quickCount = rows.reduce((n, o) => n + o.quick_count, 0);
  // One code per TASK and action (the estimate multiplied OBJECTS, so the
  // 200 warning came too late and the server refused the batch).
  const estimatedQrs = [...host._qrActions].reduce((n, a) => n + (a === "quick_complete" ? quickCount : taskCount), 0);
  const actionCount = host._qrActions.size;
  const overLimit = estimatedQrs > 200;

  return html`
    <div class="settings-section qr-print-section">
      <h3>${t("qr_print_title", L)}</h3>
      <p class="section-desc">${t("qr_print_desc", L)}</p>

      ${!host._qrObjectsLoaded
        ? html`<button @click=${() => host._loadQrObjects()}>${t("qr_print_load", L)}</button>`
        : html`
          ${collapsible({ cls: "qr-filter-panel", open: true, header: t("qr_print_filter", L) }, html`

            <div class="qr-filter-group">
              <div class="qr-filter-label">${t("qr_print_objects", L)}</div>
              <div class="qr-object-list">
                ${host._qrObjects.length === 0
                  ? html`<div class="hint">${t("no_objects", L)}</div>`
                  : host._qrObjects.map((obj) => html`
                    ${checkField({ cls: "qr-object-row", checked: host._qrSelectedEntries.size === 0 || host._qrSelectedEntries.has(obj.entry_id), onChange: (e: Event) => host._toggleQrObject(obj.entry_id, (e.target as HTMLInputElement).checked) }, html`<span>${obj.name}</span>
                      <span class="qr-task-count">${obj.task_count}</span>`)}
                  `)}
              </div>
            </div>

            <div class="qr-filter-group">
              <div class="qr-filter-label">${t("qr_print_actions", L)}</div>
              <div class="qr-action-chips">
                ${["view", "complete", "skip", "quick_complete"].map((a) => {
                  const quickNone = a === "quick_complete" && quickCount === 0;
                  return html`
                  <label class="qr-action-chip ${host._qrActions.has(a) && !quickNone ? "active" : ""} ${quickNone ? "disabled" : ""}"
                    title=${quickNone ? t("qr_print_quick_off", L) : nothing}>
                    <input type="checkbox"
                      .checked=${host._qrActions.has(a) && !quickNone}
                      .disabled=${quickNone}
                      @change=${(e: Event) => host._toggleQrAction(a, (e.target as HTMLInputElement).checked)} />
                    ${t("qr_action_" + a, L)}${a === "quick_complete" && quickCount > 0 ? ` (${quickCount})` : ""}
                  </label>
                `;
                })}
              </div>
              ${quickCount === 0 ? html`<div class="hint qr-quick-hint">${t("qr_print_quick_off", L)}</div>` : nothing}
            </div>

            <div class="qr-filter-group">
              <div class="qr-filter-label">${t("qr_print_url_mode", L)}</div>
              ${selectField({ value: host._qrUrlMode, onChange: (e: Event) => { host._qrUrlMode = (e.target as HTMLSelectElement).value as typeof host._qrUrlMode; } }, html`
                <option value="companion">${t("qr_mode_companion", L)}</option>
                <option value="local">${t("qr_mode_local", L)}</option>
                <option value="server">${t("qr_mode_server", L)}</option>
              `)}
            </div>

            <div class="qr-filter-group qr-filter-actions">
              <div class="qr-estimate ${overLimit ? "error" : ""}">
                ${t("qr_print_estimate", L)}: <strong>${estimatedQrs}</strong>
                ${overLimit ? html` — ${t("qr_print_over_limit", L)}` : nothing}
              </div>
              <button
                ?disabled=${host._qrBatchLoading || overLimit || actionCount === 0 || estimatedQrs === 0}
                @click=${() => host._generateBatch()}>
                ${host._qrBatchLoading ? t("qr_print_generating", L) : t("qr_print_generate", L)}
              </button>
            </div>
          `)}

          ${host._qrBatchResults.length > 0
            ? html`
              <div class="qr-results-toolbar">
                <span>${host._qrBatchResults.length} ${t("qr_print_ready", L)}</span>
                <button @click=${() => host._printQrs()}>${t("qr_print_print_button", L)}</button>
              </div>
              <div class="qr-print-grid">
                ${host._qrBatchResults.map((q) => html`
                  <div class="qr-print-cell">
                    <div class="qr-svg">${unsafeHTML(q.svg)}</div>
                    <div class="qr-label">
                      <div class="qr-label-obj">${q.object_name}</div>
                      <div class="qr-label-task">${q.task_name}</div>
                      <div class="qr-label-action">${t("qr_action_" + q.action, L)}</div>
                    </div>
                  </div>
                `)}
              </div>
            `
            : nothing}
        `}
    </div>
  `;
}

/** The sheet the QR batch is printed from: a page of its own with only the
 *  grid and a print stylesheet (a `window.print()` of the panel took the
 *  whole Home Assistant shell along). `live`: in a window of our own the
 *  sheet has a Print button and asks for the print dialog itself; the page
 *  the server gives back runs no script, so it gets neither. */
export function qrPrintSheet(results: readonly QrCode[], L: string, live: boolean): string {
  const cells = results.map((q) => {
    const actionLabel = t("qr_action_" + q.action, L);
    // Each cell: SVG + 3 label lines (object / task / action). The SVG
    // string already comes from the backend; embed verbatim.
    // (Indented as it always was: the sheet's text is left as it is.)
    return `
        <div class="cell">
          <div class="qr">${q.svg}</div>
          <div class="label">
            <div class="obj">${escapeHtml(q.object_name)}</div>
            <div class="task">${escapeHtml(q.task_name)}</div>
            <div class="action">${escapeHtml(actionLabel)}</div>
          </div>
        </div>`;
  }).join("");

  const title = t("qr_print_title", L);
  return `<!DOCTYPE html>
<html lang="${escapeHtml(L)}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; color: #000; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { padding: 8mm; }
    .toolbar { padding-bottom: 6mm; display: flex; justify-content: space-between; align-items: center; }
    .toolbar h1 { font-size: 14pt; margin: 0; font-weight: 600; }
    .toolbar button { font: inherit; padding: 6px 14px; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
    .cell { border: 1px solid #ddd; border-radius: 4px; padding: 4mm; display: flex; flex-direction: column; align-items: center; gap: 3mm; page-break-inside: avoid; break-inside: avoid; }
    .cell .qr { width: 100%; max-width: 50mm; }
    .cell .qr svg { width: 100%; height: auto; display: block; }
    .label { text-align: center; width: 100%; font-size: 9pt; line-height: 1.25; word-break: break-word; }
    .label .obj { font-weight: 600; }
    .label .task { color: #444; }
    .label .action { color: #777; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.04em; margin-top: 2mm; }
    @media print {
      .toolbar { display: none; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>${escapeHtml(title)} — ${results.length}</h1>
    ${live ? `<button onclick="window.print()">${escapeHtml(t("qr_print_print_button", L))}</button>` : ""}
  </div>
  <div class="grid">${cells}</div>
  ${live ? `<script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 250); });</script>` : ""}
</body>
</html>`;
}
