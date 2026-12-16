/** Documents linked to a maintenance task — or (v2.26) to a spare part.
 *
 * A filtered view over the object's document pool via each doc's `task_ids`
 * (task mode) or `part_ids` (part mode, set `partId` instead of `taskId`):
 * link/unlink existing object documents and open/download them. Full upload +
 * management lives at the object level (documents-section); this keeps the
 * manual / datasheet right where the work happens. Per-task PDF page hints
 * exist only in task mode. Hides itself entirely when the object has no
 * documents at all.
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { t, ensureLocale, langOf, haMenuStyles } from "../styles";
import { runWs } from "../helpers/ws-run";
import { downloadUrl } from "../helpers/download";
import { downloadSignedDocument, openSignedDocument } from "../helpers/document-url";
import { isSafeLink } from "../helpers/url";
import { formatBytes } from "../helpers/format-bytes";
import { docCategory, docDisplayName, CATEGORY_ICONS } from "../helpers/document-categories";
import { DOC_FILTER_MIN, filterDocuments } from "../helpers/document-filter";
import type { HomeAssistant } from "../types";
import { onActivationKey } from "../helpers/keyboard";
import { menuIsHa, renderHaMenu } from "../helpers/menu";
import { typed } from "../helpers/typed-value";

interface Doc {
  id: string;
  kind: "file" | "weblink";
  title: string;
  filename?: string;
  url?: string;
  mime?: string;
  size?: number;
  tags?: string[];
  task_ids?: string[];
  task_pages?: Record<string, number>;
  part_ids?: string[];
}

export class MaintenanceTaskDocuments extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public entryId!: string;
  @property({ attribute: false }) public taskId?: string;
  /** Part mode: link docs to this spare part (via `part_ids`) instead of a task. */
  @property({ attribute: false }) public partId?: string;
  @property({ type: Boolean }) public canWrite = false;

  @state() private _docs: Doc[] = [];
  @state() private _loaded = false;
  @state() private _busy = false;
  @state() private _error = "";
  @state() private _attachId = "";
  // Local filter (#171) — shown once the linked list is long enough to need one.
  @state() private _filter = "";

  private _loadedKey = "";
  private _localeReady = false;

  private get _lang(): string {
    return langOf(this.hass);
  }

  /** The id linked docs reference — a task id or (part mode) a part id. */
  private get _refId(): string {
    return this.partId || this.taskId || "";
  }

  /** The doc metadata field the link lives in. */
  private get _linkField(): "task_ids" | "part_ids" {
    return this.partId ? "part_ids" : "task_ids";
  }

  /** Shown for another task (or part) than the one the list was read for. */
  private _movedOn(): boolean {
    return !!this.hass && !!this.entryId && !!this._refId && this._loadedKey !== `${this.entryId}|${this._refId}`;
  }

  willUpdate(changed: Map<string, unknown>): void {
    super.willUpdate(changed);
    // The element is reused from task to task. Until the new list is in,
    // the documents of the task shown before stayed on offer: attaching one
    // wrote this task's id into a document of the other object. Its pick,
    // its filter and its error line stay behind as well. Before the draw,
    // so that not one frame shows them under the new task (review
    // 2026-12-06, H18); `updated` then reads the new list.
    if (!this._movedOn()) return;
    this._docs = [];
    this._loaded = false;
    this._attachId = "";
    this._filter = "";
    this._error = "";
  }

  updated(changed: Map<string, unknown>): void {
    super.updated(changed);
    if (this.hass && !this._localeReady) {
      this._localeReady = true;
      void ensureLocale(this._lang).then(() => this.requestUpdate());
    }
    if (this._movedOn()) {
      this._loadedKey = `${this.entryId}|${this._refId}`;
      void this._load();
    }
  }

  /** Only the newest load may land. The element is reused from task to
   *  task: an answer for the object shown before, arriving last, listed
   *  that object's documents under this task, and attaching one wrote this
   *  task's id into a document of the other object (bug audit 2026-11-14,
   *  F9-6). */
  private _loadSeq = 0;

  private async _load(): Promise<void> {
    const seq = ++this._loadSeq;
    let failure = "";
    const r = await runWs<{ documents: Doc[] }>(
      this,
      { type: "maintenance_supporter/documents/list", entry_id: this.entryId },
      { onError: (m) => { failure = m; } },
    );
    if (seq !== this._loadSeq) return;
    if (failure) this._error = failure;
    this._loaded = true;
    if (r === undefined) {
      // A list that could not be read offers nothing (H18).
      this._docs = [];
      return;
    }
    this._docs = r?.documents || [];
    this._error = "";
  }

  /** A document write — helpers/ws-run runWs with the busy flag, the error
   *  line and the list reload. */
  private async _update(payload: Record<string, unknown>): Promise<void> {
    this._error = "";
    await runWs(this, { type: "maintenance_supporter/documents/update", ...payload }, {
      busy: (b) => { this._busy = b; },
      reload: () => this._load(),
      onError: (m) => { this._error = m; },
    });
  }

  /** The signed open / download helpers, their failure on the error line. */
  private async _signed(call: () => Promise<unknown>): Promise<void> {
    await runWs(this, call, { onError: (m) => { this._error = m; } });
  }

  private _links(doc: Doc): string[] {
    return doc[this._linkField] || [];
  }

  private _linked(): Doc[] {
    return this._docs.filter((d) => this._links(d).includes(this._refId));
  }

  private _available(): Doc[] {
    return this._docs.filter((d) => !this._links(d).includes(this._refId));
  }

  private async _setLinks(doc: Doc, ids: string[]): Promise<void> {
    await this._update({ doc_id: doc.id, [this._linkField]: ids });
  }

  private _link(): void {
    const doc = this._docs.find((d) => d.id === this._attachId);
    if (!doc) return;
    this._attachId = "";
    void this._setLinks(doc, [...this._links(doc), this._refId]);
  }

  private _unlink(doc: Doc): void {
    void this._setLinks(doc, this._links(doc).filter((x) => x !== this._refId));
  }

  private _isPdf(doc: Doc): boolean {
    return doc.mime === "application/pdf" || (doc.filename || "").toLowerCase().endsWith(".pdf");
  }

  /** The page this doc should open at for the current task, if set (PDFs only;
   *  page hints are a task-mode concept — none in part mode). */
  private _pageFor(doc: Doc): number | undefined {
    return this._isPdf(doc) && this.taskId ? doc.task_pages?.[this.taskId] : undefined;
  }

  private async _open(doc: Doc): Promise<void> {
    if (doc.kind === "weblink") {
      // Defense-in-depth: the add-link WS path already refuses non-http(s)
      // schemes, but a weblink stored before that check (or via a future
      // path) must never reach window.open as javascript:/data: — guard the
      // sink too, like documents-section does.
      if (isSafeLink(doc.url)) window.open(doc.url, "_blank", "noopener");
      return;
    }
    // A per-task page hint jumps straight to the relevant page via the PDF
    // viewer's #page=N fragment (client-side, so it never breaks the signature).
    const page = this._pageFor(doc);
    await this._signed(() => openSignedDocument(this.hass, doc.id, page ? `#page=${page}` : ""));
  }

  /** Set (page >= 1) or clear (0) the jump-to page for this doc's task link. */
  private async _setPage(doc: Doc, page: number): Promise<void> {
    if (!this.taskId) return;
    await this._update({ doc_id: doc.id, task_pages: { [this.taskId]: page } });
  }

  private async _download(doc: Doc): Promise<void> {
    await this._signed(() => downloadSignedDocument(this.hass, doc.id, doc.filename || doc.title || "document"));
  }

  render() {
    // Hide entirely for objects with no documents — no clutter on every task.
    if (!this._loaded) return nothing;
    const L = this._lang;
    if (this._docs.length === 0) {
      // A list that could not be read says so: its error was set and never
      // shown, the section was simply missing (review 2026-12-06, H18,
      // follow-up F2).
      return this._error
        ? html`<div class="task-docs">
            <h3><ha-icon icon="mdi:paperclip"></ha-icon> ${t("documents", L)}</h3>
            <div class="tdoc-error">${this._error}</div>
          </div>`
        : nothing;
    }
    const linked = this._linked();
    const available = this._available();
    return html`
      <div class="task-docs">
        <h3><ha-icon icon="mdi:paperclip"></ha-icon> ${t("documents", L)} (${linked.length})</h3>
        ${this._error ? html`<div class="tdoc-error">${this._error}</div>` : nothing}
        ${linked.length >= DOC_FILTER_MIN
          ? html`<div class="doc-filter">
              <ha-icon icon="mdi:magnify"></ha-icon>
              <input type="search" aria-label=${t("doc_search", L)} placeholder=${t("doc_search", L)}
                .value=${this._filter} @input=${(e: Event) => (this._filter = (e.target as HTMLInputElement).value)} />
            </div>`
          : nothing}
        ${linked.length === 0
          ? html`<div class="tdoc-empty">${t(this.partId ? "doc_part_none" : "doc_task_none", L)}</div>`
          : (() => {
              const shown = filterDocuments(linked, this._filter);
              return shown.length === 0
                ? html`<div class="tdoc-empty">${t("doc_search_none", L)}</div>`
                : html`<div class="tdoc-list">${shown.map((d) => this._renderRow(d, L))}</div>`;
            })()}
        ${this.canWrite && available.length
          ? menuIsHa()
          // One button with Home Assistant's menu of the documents left to
          // link; picking one links it. It was the browser's own select
          // plus a button, the only native control on the task's page.
          ? html`<div class="tdoc-attach">${renderHaMenu(
              html`<button class="tdoc-btn" slot="trigger" type="button" ?disabled=${this._busy}>
                <ha-icon icon="mdi:link-variant-plus"></ha-icon> ${t("doc_link_existing", L)}
              </button>`,
              available.map((d) => ({ label: docDisplayName(d), action: () => { this._attachId = d.id; this._link(); } })),
              { placement: "bottom-start" },
            )}</div>`
          : html`<div class="tdoc-attach">
              <select
                class="tdoc-select"
                ?disabled=${this._busy}
                @change=${(e: Event) => (this._attachId = (e.target as HTMLSelectElement).value)}
              >
                <option value="" ?selected=${!this._attachId}>${t("doc_link_existing", L)}</option>
                ${available.map(
                  (d) => html`<option value=${d.id} ?selected=${d.id === this._attachId}>${docDisplayName(d)}</option>`,
                )}
              </select>
              <button class="tdoc-btn" ?disabled=${this._busy || !this._attachId} @click=${this._link}>
                <ha-icon icon="mdi:link-variant-plus"></ha-icon> ${t("doc_attach", L)}
              </button>
            </div>`
          : nothing}
      </div>
    `;
  }

  private _renderRow(doc: Doc, L: string) {
    const isFile = doc.kind === "file";
    const isPdf = this._isPdf(doc);
    const page = this._pageFor(doc);
    const cat = docCategory(doc);
    const meta = isFile ? formatBytes(doc.size, L) : t("doc_link_badge", L);
    return html`
      <div class="tdoc-row">
        <ha-icon class="tdoc-icon" icon=${isFile ? CATEGORY_ICONS[cat] : "mdi:link-variant"}></ha-icon>
        <div
          class="tdoc-info"
          role="button"
          tabindex="0"
          title=${page ? `${t("doc_open", L)} · ${t("doc_page", L)} ${page}` : t("doc_open", L)}
          @click=${() => this._open(doc)}
          @keydown=${onActivationKey(() => void this._open(doc))}
        >
          <div class="tdoc-title">${docDisplayName(doc)}</div>
          ${(doc as { description?: string }).description ? html`<div class="tdoc-desc">${(doc as { description?: string }).description}</div>` : nothing}
          <div class="tdoc-meta">
            ${meta}${page ? html` · <span class="tdoc-pagetag">${t("doc_page", L)} ${page}</span>` : nothing}
          </div>
        </div>
        ${this.canWrite && isPdf && this.taskId
          ? html`<input
              class="tdoc-page"
              type="number"
              min="1"
              inputmode="numeric"
              aria-label=${t("doc_page", L)}
              title=${t("doc_page", L)}
              placeholder=${t("doc_page", L)}
              .value=${typed(page ? String(page) : "")}
              ?disabled=${this._busy}
              @change=${(e: Event) => {
                const v = parseInt((e.target as HTMLInputElement).value, 10);
                void this._setPage(doc, Number.isFinite(v) && v >= 1 ? v : 0);
              }}
            />`
          : nothing}
        <button class="icon-btn" title=${t("doc_open", L)} @click=${() => this._open(doc)}>
          <ha-icon icon=${isFile ? "mdi:eye-outline" : "mdi:open-in-new"}></ha-icon>
        </button>
        ${isFile
          ? html`<button class="icon-btn" title=${t("doc_download", L)} @click=${() => this._download(doc)}>
              <ha-icon icon="mdi:download"></ha-icon>
            </button>`
          : nothing}
        ${this.canWrite
          ? html`<button class="icon-btn" title=${t("doc_unlink", L)} ?disabled=${this._busy} @click=${() => this._unlink(doc)}>
              <ha-icon icon="mdi:link-variant-off"></ha-icon>
            </button>`
          : nothing}
      </div>
    `;
  }

  static styles = css`
    ${haMenuStyles}
    :host { display: block; }
    .task-docs { margin-top: 20px; }
    h3 {
      display: flex; align-items: center; gap: 6px; margin: 0 0 8px;
      font-size: 15px; color: var(--primary-text-color);
    }
    h3 ha-icon { --mdc-icon-size: 18px; color: var(--secondary-text-color, #888); }
    .tdoc-empty { color: var(--secondary-text-color, #888); font-size: 13px; padding: 2px 0 8px; }
    .tdoc-error { color: var(--error-color, #f44336); font-size: 13px; margin: 4px 0; }
    .tdoc-list { display: flex; flex-direction: column; gap: 4px; }
    .doc-filter { display: flex; align-items: center; gap: 6px; margin: 4px 0 8px; }
    .doc-filter ha-icon { --mdc-icon-size: 18px; color: var(--secondary-text-color, #888); }
    .doc-filter input {
      flex: 1; min-width: 0; font: inherit; font-size: 13px; padding: 6px 8px; border-radius: var(--ha-border-radius-md, 8px);
      border: 1px solid var(--divider-color); background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
    }
    .doc-filter input:focus { outline: none; border-color: var(--primary-color); }
    .tdoc-row {
      display: flex; align-items: center; gap: 10px; padding: 6px 10px;
      border: 1px solid var(--divider-color); border-radius: 8px;
    }
    .tdoc-icon { color: var(--primary-color); --mdc-icon-size: 22px; flex: none; }
    .tdoc-info { flex: 1; min-width: 0; cursor: pointer; border-radius: var(--ha-border-radius-md, 8px); }
    .tdoc-info:hover .tdoc-title { text-decoration: underline; }
    .tdoc-info:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .tdoc-title { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tdoc-meta { font-size: 12px; color: var(--secondary-text-color, #888); }
    .tdoc-desc { font-size: 12px; color: var(--secondary-text-color, #888); white-space: pre-line; }
    .tdoc-pagetag { color: var(--primary-color); font-weight: 500; }
    .tdoc-page {
      flex: none; width: 76px; padding: 5px 8px; border-radius: var(--ha-border-radius-md, 8px); font: inherit; font-size: 13px;
      background: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
      color: var(--primary-text-color); border: 1px solid var(--divider-color);
    }
    .tdoc-page:disabled { opacity: 0.5; }
    .icon-btn {
      display: inline-flex; align-items: center; justify-content: center;
      width: 34px; height: 34px; border-radius: 8px; cursor: pointer;
      background: transparent; border: none; color: var(--primary-text-color);
    }
    .icon-btn:hover { background: var(--secondary-background-color, rgba(0, 0, 0, 0.06)); }
    .icon-btn[disabled] { opacity: 0.4; pointer-events: none; }
    .icon-btn ha-icon { --mdc-icon-size: 20px; }
    .tdoc-attach { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
    .tdoc-select {
      flex: 1; min-width: 160px; padding: 6px 10px; border-radius: var(--ha-border-radius-md, 8px); font: inherit;
      background: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
      color: var(--primary-text-color); border: 1px solid var(--divider-color);
    }
    .tdoc-btn {
      display: inline-flex; align-items: center; gap: 6px; cursor: pointer;
      padding: 6px 12px; border-radius: var(--ha-border-radius-md, 8px); font: inherit; font-size: 13px;
      background: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
      color: var(--primary-text-color); border: 1px solid var(--divider-color);
    }
    .tdoc-btn ha-icon { --mdc-icon-size: 18px; }
    .tdoc-btn[disabled] { opacity: 0.5; pointer-events: none; }
  `;
}

if (!customElements.get("maintenance-task-documents")) {
  customElements.define("maintenance-task-documents", MaintenanceTaskDocuments);
}
