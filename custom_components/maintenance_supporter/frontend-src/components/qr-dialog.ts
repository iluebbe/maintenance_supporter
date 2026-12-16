/** Dialog for generating, printing, and downloading QR codes.
 *
 * For tasks: shows two QR codes side-by-side — "Info" (ℹ) and "Complete" (✓)
 * with embedded icons, plus the lightning-bolt "Quick-complete" code when the
 * task has quick-complete defaults (#192: the code existed since 1.3.0 but no
 * dialog ever offered it). For objects: shows a single "Info" QR.
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../types";
import { ellipsize, formatCost, formatDuration, langOf, t } from "../styles";
import { quickCompleteValues, type QuickCompleteValues } from "../helpers/quick-complete";
import { downloadTextFile } from "../helpers/download";
// document.write contexts: the apostrophe too (its own copy left it out).
import { offerPrintLink } from "../helpers/document-url";
import { escapeHtml } from "../helpers/html-escape";
import { notice } from "../helpers/notice";
import { accessibleLabelProp, dialogTitleSlot, headerTitleProp } from "../helpers/dialog-title";

interface QrResult {
  svg_data_uri: string;
  url: string;
  label: {
    object_name: string;
    manufacturer: string;
    model: string;
    task_name: string | null;
  };
}

/** Sanitize a data URI for safe use in an img src attribute. */
function sanitizeDataUri(uri: string): string {
  if (!uri.startsWith("data:image/svg+xml,") && !uri.startsWith("data:image/png;base64,")) {
    return "";
  }
  return escapeHtml(uri);
}

/** Sanitize a string for use in a filename (remove OS-invalid chars). */
function sanitizeFilename(s: string): string {
  return s.replace(/[/\\:*?"<>|#%]+/g, "").replace(/\s+/g, "-").toLowerCase().substring(0, 100);
}

export class MaintenanceQrDialog extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  /** Set by the panel; the dashboard path (dialog-mount) leaves it empty, and
   *  the old "en" default then beat the user's language there (audit
   *  2026-09-29) — _dialogLang falls back to hass.language instead. */
  @property() public lang = "";

  private get _dialogLang(): string {
    return this.lang || langOf(this.hass);
  }

  @state() private _open = false;
  @state() private _loading = false;
  @state() private _error = "";
  @state() private _viewResult: QrResult | null = null;
  @state() private _completeResult: QrResult | null = null;
  @state() private _quickResult: QrResult | null = null;
  /** #233: the task's Quick complete prefill (null while the switch is off). */
  @state() private _quickValues: QuickCompleteValues | null = null;
  @state() private _urlMode: "companion" | "local" | "server" = "companion";
  /** Why Print showed nothing ("" = no such note); gone with the next open. */
  @state() private _printNote = "";

  private _entryId = "";
  private _taskId: string | null = null;
  private _objectName = "";
  private _taskName = "";
  private _generateSeq = 0;

  public openForObject(entryId: string, objectName: string): void {
    this._entryId = entryId;
    this._taskId = null;
    this._objectName = objectName;
    this._taskName = "";
    this._urlMode = "companion";
    this._error = "";
    this._viewResult = null;
    this._completeResult = null;
    this._quickResult = null;
    this._open = true;
    this._generate();
  }

  public openForTask(
    entryId: string,
    taskId: string,
    objectName: string,
    taskName: string,
  ): void {
    this._entryId = entryId;
    this._taskId = taskId;
    this._objectName = objectName;
    this._taskName = taskName;
    this._urlMode = "companion";
    this._error = "";
    this._viewResult = null;
    this._completeResult = null;
    this._quickResult = null;
    this._open = true;
    this._generate();
  }

  private async _generate(): Promise<void> {
    const seq = ++this._generateSeq;
    this._loading = true;
    this._error = "";
    this._printNote = "";
    this._viewResult = null;
    this._completeResult = null;
    this._quickResult = null;
    this._quickValues = null;
    try {
      const base: Record<string, unknown> = {
        type: "maintenance_supporter/qr/generate",
        entry_id: this._entryId,
        url_mode: this._urlMode,
      };
      if (this._taskId) base.task_id = this._taskId;

      // Always request "view" QR; also request "complete" if this is a task
      const promises: Promise<unknown>[] = [
        this.hass.connection.sendMessagePromise({ ...base, action: "view" }),
      ];
      if (this._taskId) {
        promises.push(
          this.hass.connection.sendMessagePromise({ ...base, action: "complete" }),
        );
        // The one-tap code only when the task's Quick complete is on (#233)
        // — for any other task it would just open the complete dialog.
        this._quickValues = await this._quickCompleteValues();
        if (seq !== this._generateSeq) return;
        if (this._quickValues) {
          promises.push(
            this.hass.connection.sendMessagePromise({ ...base, action: "quick_complete" }),
          );
        }
      }

      const results = await Promise.all(promises);
      if (seq !== this._generateSeq) return;

      this._viewResult = results[0] as QrResult;
      if (results.length > 1) {
        this._completeResult = results[1] as QrResult;
      }
      if (results.length > 2) {
        this._quickResult = results[2] as QrResult;
      }
    } catch (err: unknown) {
      if (seq !== this._generateSeq) return;
      const code = (err as Record<string, unknown>)?.code;
      const msg = (err as Record<string, unknown>)?.message;
      this._error = code === "no_url" || (typeof msg === "string" && msg.includes("No Home Assistant URL"))
        ? t("qr_error_no_url", this._dialogLang)
        : t("qr_error", this._dialogLang);
    } finally {
      if (seq === this._generateSeq) this._loading = false;
    }
  }

  private async _quickCompleteValues(): Promise<QuickCompleteValues | null> {
    try {
      const obj = await this.hass.connection.sendMessagePromise<{
        tasks?: Array<{ id: string; quick_complete_defaults?: QuickCompleteValues | null }>;
      }>({ type: "maintenance_supporter/object", entry_id: this._entryId });
      return quickCompleteValues((obj.tasks || []).find((tk) => tk.id === this._taskId));
    } catch {
      return null;
    }
  }

  /** What the quick code records: the prefill, or the completion alone. */
  private _quickRecords(L: string): string {
    const v: QuickCompleteValues = this._quickValues ?? {};
    const parts = [
      v.notes ? `\u201c${ellipsize(v.notes)}\u201d` : "",
      // The dialog knows no household currency: the amount (in its
      // decimals) with its label.
      v.cost != null ? `${t("quick_complete_defaults_cost", L)} ${formatCost(v.cost, undefined, L)}` : "",
      v.duration != null ? formatDuration(v.duration, L) : "",
    ].filter(Boolean);
    return parts.length ? t("qr_quick_records", L).replace("{values}", parts.join(", ")) : t("qr_quick_records_nothing", L);
  }

  private _setUrlMode(mode: "companion" | "local" | "server"): void {
    if (this._urlMode === mode) return;
    this._urlMode = mode;
    this._generate();
  }

  private _print(): void {
    if (!this._viewResult) return;
    const r = this._viewResult;
    const title = r.label.task_name
      ? `${r.label.object_name} — ${r.label.task_name}`
      : r.label.object_name;
    const subtitle = [r.label.manufacturer, r.label.model]
      .filter(Boolean)
      .join(" ");
    const w = window.open("", "_blank", "width=600,height=500");
    const L = this._dialogLang;
    this._printNote = "";
    const safeTitle = escapeHtml(title);
    const safeSub = escapeHtml(subtitle);

    const hasComplete = !!this._completeResult;
    const hasQuick = !!this._quickResult;
    const viewLabel = escapeHtml(t("qr_action_view", L));
    const completeLabel = escapeHtml(t("qr_action_complete", L));
    const quickLabel = escapeHtml(t("qr_action_quick_complete", L));

    // `live`: in a window of our own the sheet asks for the print dialog
    // itself. The page the server gives back runs no script.
    const sheet = (live: boolean): string => `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="color-scheme" content="light">
<title>${safeTitle}</title>
<style>
  /* Printable sheet — must not inherit the phone's dark theme. The QR images
     carry their own white quiet zone and stay scannable either way, but the
     labels below are explicit dark greys and would vanish on a WebView's dark
     canvas. Same reasoning as helpers/report.ts. */
  :root{color-scheme:light}
  body{font-family:sans-serif;text-align:center;padding:20px;background:#fff;color:#1a1a1a}
  h2{margin:0 0 4px}
  .sub{color:#666;font-size:14px;margin-bottom:16px}
  .qr-row{display:flex;justify-content:center;gap:24px;margin:12px 0}
  .qr-col{display:flex;flex-direction:column;align-items:center;gap:6px}
  .qr-col img{width:${hasQuick ? "170px" : hasComplete ? "200px" : "280px"}}
  .qr-label{font-size:13px;font-weight:500;color:#333}
  .url{font-size:10px;color:#999;word-break:break-all;margin-top:8px;max-width:480px}
</style></head><body>
<h2>${safeTitle}</h2>
${safeSub ? `<div class="sub">${safeSub}</div>` : ""}
<div class="qr-row">
  <div class="qr-col">
    <img src="${sanitizeDataUri(r.svg_data_uri)}" alt="QR Info" />
    <div class="qr-label">${viewLabel}</div>
  </div>
  ${hasComplete ? `<div class="qr-col">
    <img src="${sanitizeDataUri(this._completeResult!.svg_data_uri)}" alt="QR Complete" />
    <div class="qr-label">${completeLabel}</div>
  </div>` : ""}
  ${hasQuick ? `<div class="qr-col">
    <img src="${sanitizeDataUri(this._quickResult!.svg_data_uri)}" alt="QR Quick-complete" />
    <div class="qr-label">${quickLabel}</div>
  </div>` : ""}
</div>
<div class="url">${escapeHtml(r.url)}</div>
${live ? "<script>setTimeout(()=>window.print(),300)<\/script>" : ""}
</body></html>`;
    if (!w) {
      // No window (Home Assistant's iOS and macOS apps, a popup blocker):
      // Print did nothing at all (review 2026-12-06, L7f). The sheet is
      // left with the server and offered as a link; where that fails it is
      // said in the dialog, which stays open with the codes and their
      // downloads.
      void offerPrintLink(this.hass, sheet(false), L, false).then((offered) => {
        if (!offered) this._printNote = t("print_no_tab", L);
      });
      return;
    }
    w.document.write(sheet(true));
    w.document.close();
  }

  private _downloadSvg(result: QrResult, suffix: string): void {
    const svgContent = decodeURIComponent(
      result.svg_data_uri.replace("data:image/svg+xml,", ""),
    );
    const name = this._taskName
      ? `${this._objectName}-${this._taskName}`
      : this._objectName;
    // helpers/download.ts, not a hand-rolled anchor: the detached-anchor +
    // immediate-revoke pattern this used silently fails in the Companion
    // WebView (drift audit 2026-08 caught the bypass).
    downloadTextFile(svgContent, `qr-${sanitizeFilename(name)}-${suffix}.svg`, "image/svg+xml");
  }

  private _close(): void {
    this._open = false;
    this._viewResult = null;
    this._completeResult = null;
    this._quickResult = null;
    this._error = "";
    this._loading = false;
  }

  render() {
    if (!this._open) return html``;
    const L = this._dialogLang;
    const heading = this._taskName
      ? `${t("qr_code", L)}: ${this._objectName} — ${this._taskName}`
      : `${t("qr_code", L)}: ${this._objectName}`;
    const hasResults = !!this._viewResult;
    return html`
      <ha-dialog open .headerTitle=${headerTitleProp(heading)} .accessibleLabel=${accessibleLabelProp(heading)} @closed=${this._close}>
        ${dialogTitleSlot(heading)}
        <div class="content">
          ${this._loading
            ? html`<div class="loading">${t("qr_generating", L)}</div>`
            : this._error
              ? notice("error", this._error)
              : hasResults
                ? html`
                    <div class="qr-pair">
                      <div class="qr-item">
                        <img
                          class="qr-image ${this._completeResult ? "small" : ""}"
                          src="${this._viewResult!.svg_data_uri}"
                          alt="QR Info"
                        />
                        <div class="qr-item-label">${t("qr_action_view", L)}</div>
                        <button class="dl-btn"
                          @click=${() => this._downloadSvg(this._viewResult!, "info")}>
                          <ha-icon icon="mdi:download"></ha-icon>
                          ${t("qr_download", L)}
                        </button>
                      </div>
                      ${this._completeResult
                        ? html`
                            <div class="qr-item">
                              <img
                                class="qr-image small"
                                src="${this._completeResult.svg_data_uri}"
                                alt="QR Complete"
                              />
                              <div class="qr-item-label">${t("qr_action_complete", L)}</div>
                              <button class="dl-btn"
                                @click=${() => this._downloadSvg(this._completeResult!, "complete")}>
                                <ha-icon icon="mdi:download"></ha-icon>
                                ${t("qr_download", L)}
                              </button>
                            </div>
                          `
                        : nothing}
                      ${this._quickResult
                        ? html`
                            <div class="qr-item quick">
                              <img
                                class="qr-image small"
                                src="${this._quickResult.svg_data_uri}"
                                alt="QR Quick-complete"
                              />
                              <div class="qr-item-label">${t("qr_action_quick_complete", L)}</div>
                              <div class="qr-quick-records">${this._quickRecords(L)}</div>
                              <button class="dl-btn"
                                @click=${() => this._downloadSvg(this._quickResult!, "quick-complete")}>
                                <ha-icon icon="mdi:download"></ha-icon>
                                ${t("qr_download", L)}
                              </button>
                            </div>
                          `
                        : nothing}
                    </div>
                    ${this._taskId && !this._quickResult
                      ? html`<div class="qr-quick-off">${t("qr_quick_complete_off", L)}</div>`
                      : nothing}
                    <div class="url-display">${this._viewResult!.url}</div>
                  `
                : nothing}
          ${this._printNote ? notice("warning", this._printNote) : nothing}
          <div class="action-row">
            <label>${t("qr_url_mode", L)}</label>
            <div class="action-toggle">
              <button class="toggle-btn ${this._urlMode === "companion" ? "active" : ""}"
                @click=${() => this._setUrlMode("companion")}>${t("qr_mode_companion", L)}</button>
              <button class="toggle-btn ${this._urlMode === "local" ? "active" : ""}"
                @click=${() => this._setUrlMode("local")}>${t("qr_mode_local", L)}</button>
              <button class="toggle-btn ${this._urlMode === "server" ? "active" : ""}"
                @click=${() => this._setUrlMode("server")}>${t("qr_mode_server", L)}</button>
            </div>
          </div>
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${t("cancel", L)}
          </ha-button>
          <ha-button
            @click=${this._print}
            .disabled=${!hasResults}
          >
            ${t("qr_print", L)}
          </ha-button>
        </div>
      </ha-dialog>
    `;
  }

  static styles = css`
    .content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      /* Never wider than a 320 px phone leaves beside the dialog's own
         24 px on each side: the fixed floor cut the fields off there. */
      min-width: min(300px, calc(100vw - 48px));
    }
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 16px;
    }
    .qr-pair {
      display: flex;
      flex-wrap: wrap; /* three codes (quick-complete, #192) wrap on a phone */
      gap: 20px;
      justify-content: center;
      width: 100%;
    }
    .qr-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    .qr-image {
      width: 240px;
      height: 240px;
      image-rendering: pixelated;
    }
    .qr-image.small {
      width: 180px;
      height: 180px;
    }
    /* #233: what the quick code records; how to get one */
    .qr-quick-records,
    .qr-quick-off {
      font-size: 12px;
      color: var(--secondary-text-color);
      text-align: center;
    }
    .qr-quick-off {
      margin-top: 8px;
    }
    .qr-item-label {
      max-width: 180px;
      font-size: 12px;
      font-weight: 500;
      color: var(--secondary-text-color);
      text-align: center;
    }
    .dl-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: none;
      border: 1px solid var(--divider-color, #e0e0e0);
      cursor: pointer;
      font-size: 13px;
      color: var(--primary-text-color);
      padding: 6px 14px;
      border-radius: 18px;
      transition: background 0.2s, border-color 0.2s;
    }
    .dl-btn:hover {
      background: var(--secondary-background-color, #f5f5f5);
      border-color: var(--primary-color);
    }
    .dl-btn ha-icon {
      --mdc-icon-size: 18px;
    }
    .url-display {
      font-size: 11px;
      color: var(--secondary-text-color);
      word-break: break-all;
      text-align: center;
      max-width: 400px;
    }
    .loading {
      padding: 40px 0;
      color: var(--secondary-text-color);
    }
    .error {
      padding: 20px 0;
      color: var(--error-color, #f44336);
    }
    .action-row {
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 100%;
    }
    .action-row label {
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .action-toggle {
      display: flex;
      gap: 4px;
      background: var(--divider-color, #e0e0e0);
      border-radius: var(--ha-border-radius-md, 8px);
      padding: 3px;
    }
    .toggle-btn {
      flex: 1;
      padding: 8px 12px;
      border: none;
      background: transparent;
      color: var(--primary-text-color);
      cursor: pointer;
      border-radius: 4px;
      font-size: 13px;
      transition: all 0.2s;
      line-height: 1.3;
    }
    .toggle-btn:hover {
      background: rgba(0, 0, 0, 0.05);
    }
    .toggle-btn.active {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
    }
  `;
}

if (!customElements.get("maintenance-qr-dialog")) {
  customElements.define("maintenance-qr-dialog", MaintenanceQrDialog);
}
