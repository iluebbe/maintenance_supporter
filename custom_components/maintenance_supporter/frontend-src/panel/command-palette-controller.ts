/** The panel's global search (#171), "/" or the header's magnifier:
 * what is typed, the hits from the loaded data and from the server, the
 * keyboard, and the overlay itself. */

import { type ReactiveController, html, nothing } from "lit";
import { isSafeLink } from "../helpers/url";
import { queryTokens, scoreFields, substringAllowed } from "../helpers/search-match";
import { objectRef, parseRef, taskRef } from "../helpers/reference";
import { t, formatDate } from "../styles";
import { openSignedDocument } from "../helpers/document-url";
import { docDisplayName } from "../helpers/document-categories";
import { topLayer } from "../helpers/top-layer";
import { reactiveState } from "../helpers/controller-state";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this controller reads and calls on the panel. */
export type CommandPaletteHost = Pick<
  MaintenanceSupporterPanel,
  | "addController" | "hass" | "requestUpdate" | "shadowRoot" | "updateComplete" | "_activeTab" | "_historySearch"
  | "_lang" | "_objects" | "_showObject" | "_showTask"
>;

// Global search (#171): what the panel needs to know about a hit — enough
// to render one row and to act on it (open the page / the document).
export interface SearchHit {
  kind: "object" | "task" | "part" | "document" | "content" | "history";
  entryId: string;
  taskId?: string;
  docId?: string;
  docKind?: string | null;
  url?: string | null;
  page?: number | null;
  /** #170: the hit's reference ("8.3", "8.3-2") when numbered. */
  ref?: string | null;
  label: string;
  sub: string;
  snippet?: string;
  score: number;
  icon: string;
}

export interface RemoteDocHit {
  id: string; entry_id: string; object_name: string; kind: string; title?: string | null; filename?: string | null;
  url?: string | null; tags?: string[]; match: "meta" | "content"; page?: number | null; snippet?: string; score: number;
}

export interface RemoteHistoryHit {
  entry_id: string; task_id: string; task_name: string; object_name: string; timestamp?: string | null;
  type?: string | null; snippet: string; score: number; ref?: string | null;
}

export const SEARCH_MIN_CHARS = 2;

/** Is `q` enough to search for? Two characters, or one that is a word of
 *  its own: a single ideograph such as 泵 (review 2026-12-06, H1). */
export const searchable = (q: string): boolean => q.length >= SEARCH_MIN_CHARS || (q.length > 0 && substringAllowed(q));

export const SEARCH_DEBOUNCE_MS = 250;

export const SEARCH_GROUP_CAP = { objects: 6, tasks: 10, parts: 6, documents: 8, history: 6 } as const;

export class CommandPaletteController implements ReactiveController {
  // v2.15.0: command palette ("/" since 2.18.1 — Ctrl+K clashed with HA's own
  // global search); 2.78 (#171): the panel's global search — a magnifier in
  // the header opens it too, results are grouped (objects / tasks / parts
  // from the loaded data, documents + history notes from the server).
  open = false;
  query = "";
  active = 0;
  remote: { query: string; documents: RemoteDocHit[]; history: RemoteHistoryHit[] } | null = null;
  timer: ReturnType<typeof setTimeout> | null = null;
  private _seq = 0;

  constructor(private readonly host: CommandPaletteHost) {
    host.addController(this);
    reactiveState(this, host, "palette", ["open", "query", "active", "remote"]);
  }

  hostConnected(): void {
    window.addEventListener("keydown", this._onKeydown);
  }

  /** A pending search must not fire into a detached panel: it would send a
   *  WS query for a closed palette (bug audit 2026-09-12). */
  hostDisconnected(): void {
    window.removeEventListener("keydown", this._onKeydown);
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
  }

  private _onKeydown = (e: KeyboardEvent): void => {
    // "/" opens the search (GitHub/Discourse convention; Shift+7 on a German
    // layout still yields key === "/"). Deliberately NOT Ctrl/Cmd+K: that is
    // HA's own global-search hotkey, and this window-level preventDefault
    // would shadow it whenever the panel is open.
    if (
      e.key === "/"
      && !e.ctrlKey && !e.metaKey && !e.altKey
      && !this.open
    ) {
      const target = e.composedPath()[0];
      const typing = target instanceof HTMLElement
        && (target.tagName === "INPUT" || target.tagName === "TEXTAREA"
          || target.tagName === "SELECT" || target.isContentEditable);
      if (typing) return;
      e.preventDefault();
      this.show();
      return;
    }
    if (!this.open) return;
    const results = this.results;
    if (e.key === "Escape") { e.preventDefault(); this.close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); this.active = Math.min(this.active + 1, results.length - 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); this.active = Math.max(this.active - 1, 0); }
    else if (e.key === "Enter") { e.preventDefault(); const r = results[this.active]; if (r) this._select(r); }
  };

  show(): void {
    this.query = "";
    this.active = 0;
    this.open = true;
    this.remote = null;
    this.host.updateComplete.then(() => {
      this.host.shadowRoot?.querySelector<HTMLInputElement>(".palette-input")?.focus();
    });
  }

  close(): void {
    this.open = false;
    this.query = "";
    this.remote = null;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
  }

  private _onInput(value: string): void {
    this.query = value;
    this.active = 0;
    // Documents and history notes live on the server — ask once the user
    // pauses, and drop answers that arrive for an older query.
    if (this.timer) clearTimeout(this.timer);
    const q = value.trim();
    if (!searchable(q)) { this.remote = null; return; }
    this.timer = setTimeout(() => {
      this.timer = null;
      const seq = ++this._seq;
      this.host.hass.connection.sendMessagePromise<{ documents: RemoteDocHit[]; history: RemoteHistoryHit[] }>({
        type: "maintenance_supporter/search", query: q, limit: SEARCH_GROUP_CAP.documents,
      }).then((res) => {
        if (seq !== this._seq || !this.open) return;
        this.remote = { query: q, documents: res.documents || [], history: res.history || [] };
      }).catch(() => {
        // The local groups still answer; the server groups just stay empty.
        // Record the (empty) answer for this query — `waiting` is derived
        // from `remote.query === q`, so a swallowed error left the
        // "Searching…" footer / placeholder up forever (bug audit
        // 2026-09-12).
        if (seq !== this._seq || !this.open) return;
        this.remote = { query: q, documents: [], history: [] };
      });
    }, SEARCH_DEBOUNCE_MS);
  }

  /** Objects, tasks and parts from the data the panel already holds, plus the
   *  server's document and history-note hits — grouped, each group ranked
   *  and capped. The flat array is what the keyboard walks. */
  get results(): SearchHit[] {
    const L = this.host._lang;
    const q = this.query.trim();
    // A one-digit reference ("8") is a complete query; text needs two chars.
    if (!searchable(q) && !parseRef(q)) return [];
    const tokens = queryTokens(q);
    if (!tokens.length) return [];
    const objects: SearchHit[] = [];
    const tasks: SearchHit[] = [];
    const parts: SearchHit[] = [];
    // #170: a typed reference ("8", "8.3", "8.3-2") names things exactly —
    // the object (with its tasks), one task, or (via the server) one
    // completion. Only when nothing carries that number does the text
    // matching below get its turn.
    const ref = parseRef(q);
    if (ref) {
      for (const obj of this.host._objects) {
        const o = obj.object;
        if (o.ref_no !== ref.object) continue;
        const oref = objectRef(o)!;
        // A number on paper outlives the archive: an archived object or task
        // still answers to its reference (with an "Archived" note), while the
        // text search below keeps hiding archived things.
        const archivedNote = (flag: boolean | undefined, base: string) => (flag ? [base, t("archived", L)].filter(Boolean).join(" · ") : base);
        if (ref.task == null) {
          objects.push({ kind: "object", entryId: obj.entry_id, label: o.name || "", sub: archivedNote(o.archived, t("object", L)), score: 1000, icon: "mdi:package-variant-closed", ref: oref });
        }
        for (const task of obj.tasks) {
          if (ref.task != null && task.ref_no !== ref.task) continue;
          tasks.push({ kind: "task", entryId: obj.entry_id, taskId: task.id, label: task.name || "", sub: archivedNote(task.archived || o.archived, o.name || ""), score: ref.task == null ? 900 : 1000, icon: "mdi:clipboard-check-outline", ref: taskRef(o, task) });
        }
      }
      if (objects.length || tasks.length) {
        const remoteRef = this.remote && this.remote.query === q ? this.remote : null;
        const hits: SearchHit[] = [...objects, ...tasks.slice(0, SEARCH_GROUP_CAP.tasks)];
        for (const h of remoteRef?.history.slice(0, 1) ?? []) {
          hits.push({ kind: "history", entryId: h.entry_id, taskId: h.task_id, label: h.task_name || "", sub: [h.object_name, h.timestamp ? formatDate(h.timestamp, L) : ""].filter(Boolean).join(" · "), snippet: h.snippet || "", score: h.score, icon: "mdi:note-text-outline", ref: h.ref ?? null });
        }
        return hits;
      }
    }
    for (const obj of this.host._objects) {
      const o = obj.object;
      if (o.archived) continue;
      const oname = o.name || "";
      const oscore = scoreFields(tokens, [
        { text: oname, weight: 3 }, { text: o.manufacturer, weight: 2 }, { text: o.model, weight: 2 },
        { text: o.serial_number, weight: 2 }, { text: o.notes, weight: 1 },
      ]);
      if (oscore > 0) {
        const detail = [o.manufacturer, o.model].filter(Boolean).join(" ");
        objects.push({ kind: "object", entryId: obj.entry_id, label: oname, sub: detail || t("object", L), score: oscore, icon: "mdi:package-variant-closed", ref: objectRef(o) });
      }
      for (const task of obj.tasks) {
        if (task.archived) continue;
        const labels = (task.labels || []).join(" ");
        const tscore = scoreFields(tokens, [
          { text: task.name, weight: 3 }, { text: oname, weight: 2 }, { text: labels, weight: 2 }, { text: task.notes, weight: 1 },
        ]);
        if (tscore > 0) {
          const labelSub = (task.labels || []).length ? `  #${(task.labels || []).join(" #")}` : "";
          tasks.push({ kind: "task", entryId: obj.entry_id, taskId: task.id, label: task.name || "", sub: oname + labelSub, score: tscore, icon: "mdi:clipboard-check-outline", ref: taskRef(o, task) });
        }
      }
      for (const part of obj.parts || []) {
        const pscore = scoreFields(tokens, [
          { text: part.name, weight: 3 }, { text: part.mpn, weight: 2 }, { text: part.vendor, weight: 1 },
          { text: part.storage_location, weight: 1 }, { text: part.notes, weight: 1 },
          // #294: a barcode typed into the search finds its part
          { text: [part.gtin, ...(part.alt_gtins ?? [])].filter(Boolean).join(" "), weight: 2 },
        ]);
        if (pscore > 0) {
          parts.push({ kind: "part", entryId: obj.entry_id, label: part.name || "", sub: [oname, part.mpn].filter(Boolean).join(" · "), score: pscore, icon: "mdi:cog-outline" });
        }
      }
    }
    const byScore = (a: SearchHit, b: SearchHit) => b.score - a.score || a.label.localeCompare(b.label);
    const out: SearchHit[] = [
      ...objects.sort(byScore).slice(0, SEARCH_GROUP_CAP.objects),
      ...tasks.sort(byScore).slice(0, SEARCH_GROUP_CAP.tasks),
      ...parts.sort(byScore).slice(0, SEARCH_GROUP_CAP.parts),
    ];
    const remote = this.remote && this.remote.query === q ? this.remote : null;
    if (remote) {
      // Metadata hits ("Documents") before content hits ("In documents") —
      // the server ranks across both, the groups keep each ranked run.
      const docs = remote.documents.slice(0, SEARCH_GROUP_CAP.documents);
      for (const d of [...docs.filter((x) => x.match !== "content"), ...docs.filter((x) => x.match === "content")]) {
        out.push({
          kind: d.match === "content" ? "content" : "document",
          entryId: d.entry_id, docId: d.id, docKind: d.kind, url: d.url, page: d.page ?? null,
          label: docDisplayName(d), sub: d.object_name || "", snippet: d.snippet || "",
          score: d.score, icon: d.kind === "weblink" ? "mdi:link-variant" : "mdi:file-document-outline",
        });
      }
      for (const h of remote.history.slice(0, SEARCH_GROUP_CAP.history)) {
        out.push({
          kind: "history", entryId: h.entry_id, taskId: h.task_id, label: h.task_name || "", ref: h.ref ?? null,
          sub: [h.object_name, h.timestamp ? formatDate(h.timestamp, L) : ""].filter(Boolean).join(" · "),
          snippet: h.snippet || "", score: h.score, icon: h.type === "skipped" ? "mdi:skip-next-circle-outline" : "mdi:note-text-outline",
        });
      }
    }
    return out;
  }

  private _select(r: SearchHit): void {
    const query = this.query.trim();
    this.close();
    switch (r.kind) {
      case "task":
        if (r.taskId) this.host._showTask(r.entryId, r.taskId);
        return;
      case "history":
        if (!r.taskId) return;
        this.host._showTask(r.entryId, r.taskId);
        // Land on the history tab with the notes filter pre-filled, so the
        // matching entry is on screen instead of somewhere down the timeline.
        this.host._activeTab = "history";
        this.host._historySearch = query;
        return;
      case "document":
      case "content":
        if (r.docKind === "weblink") {
          if (isSafeLink(r.url)) window.open(r.url!, "_blank", "noopener");
        } else if (r.docId) {
          // A content hit opens the PDF on the matching page (browser viewers
          // honour #page=N; the Companion app's external viewer may not).
          void openSignedDocument(this.host.hass, r.docId, r.page ? `#page=${r.page}` : "").catch(() => { /* helper closed its tab */ });
        }
        // #179: the file opens in its own tab; the panel lands on the object's
        // documents — unfolded for this visit even when the user keeps that
        // section collapsed — so the hit has its context when the tab returns.
        this.host._showObject(r.entryId, "documents");
        return;
      case "part":
        this.host._showObject(r.entryId, "parts");
        return;
      default:
        this.host._showObject(r.entryId);
    }
  }

  render() {
    if (!this.open) return nothing;
    const L = this.host._lang;
    const results = this.results;
    const q = this.query.trim();
    const groupTitle: Record<SearchHit["kind"], string> = {
      object: t("objects", L), task: t("tasks", L), part: t("search_group_parts", L),
      document: t("documents", L), content: t("search_group_content", L), history: t("search_group_history", L),
    };
    const waiting = searchable(q) && (!this.remote || this.remote.query !== q);
    let lastKind: SearchHit["kind"] | null = null;
    return html`
      <div class="palette-backdrop top-layer" popover="manual" ${topLayer} @click=${() => this.close()}>
        <div class="palette" role="dialog" aria-label=${t("search_open", L)} @click=${(e: Event) => e.stopPropagation()}>
          <input
            class="palette-input"
            type="text"
            placeholder="${t("palette_placeholder", L)}"
            .value=${this.query}
            @input=${(e: Event) => this._onInput((e.target as HTMLInputElement).value)}
          />
          <div class="palette-results">
            ${!searchable(q) && !parseRef(q)
              ? html`<div class="palette-empty">${t("search_empty_hint", L)}</div>`
              : results.length === 0
                ? html`<div class="palette-empty">${waiting ? t("search_searching", L) : t("palette_no_results", L)}</div>`
                : results.map((r, i) => {
                    const header = r.kind !== lastKind ? html`<div class="palette-group">${groupTitle[r.kind]}</div>` : nothing;
                    lastKind = r.kind;
                    return html`
                      ${header}
                      <div class="palette-item ${i === this.active ? "active" : ""} ${r.snippet ? "has-snippet" : ""}"
                        @mouseenter=${() => { this.active = i; }}
                        @click=${() => this._select(r)}>
                        <ha-icon icon="${r.icon}"></ha-icon>
                        <div class="palette-main">
                          <div class="palette-line">
                            <span class="palette-label">${r.label}</span>
                            ${r.ref ? html`<span class="ref-chip">#${r.ref}</span>` : nothing}
                            ${r.page ? html`<span class="palette-page">${t("search_page", L).replace("{page}", String(r.page))}</span>` : nothing}
                            <span class="palette-sub">${r.sub}</span>
                          </div>
                          ${r.snippet ? html`<div class="palette-snippet">${r.snippet}</div>` : nothing}
                        </div>
                      </div>
                    `;
                  })}
            ${results.length > 0 && waiting ? html`<div class="palette-group palette-waiting">${t("search_searching", L)}</div>` : nothing}
          </div>
          <div class="palette-hint">${t("palette_hint", L)}</div>
        </div>
      </div>
    `;
  }
}
