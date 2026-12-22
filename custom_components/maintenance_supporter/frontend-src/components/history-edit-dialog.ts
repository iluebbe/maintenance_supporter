/** Dialog for editing an existing history entry (timestamp / notes / cost /
 *  duration / completed_by / photos). Backed by maintenance_supporter/task/history/update.
 *
 *  Opened from:
 *    - Task detail page → history tab → Edit button per entry
 *    - Calendar past-window event click (via ll-custom dispatch from
 *      maintenance-supporter-calendar-card)
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { t, langOf, formatNumber, haTimeZoneHint, numberText, parseNumber } from "../styles";
import { checkField } from "../helpers/check-field";
import type { HomeAssistant, ReadingSlot, ReadingValue } from "../types";
import { runWs } from "../helpers/ws-run";
import { haWallTime } from "../helpers/ha-time";
import { PART_QTY_RANGE } from "../helpers/setting-ranges";
import { focusModalShell, modalShellStyles, renderModalShell, shellIsHa } from "../helpers/modal-shell";
import { PhotoUploadController, type ReleasedUploads } from "../helpers/photo-upload-controller";
import { haToast } from "../helpers/toast";
import { parseDurationMinutes } from "../helpers/duration";
import { confirmAction } from "../helpers/confirm";
import "./ms-date-field";
import "./ms-cost-input";
import "./history-photo";
import "./ms-photo-picker";
import { photoPickerStyles } from "./ms-photo-picker";
import { notice } from "../helpers/notice";
import { typed } from "../helpers/typed-value";

export interface HistoryEntryDraft {
  entry_id: string;
  task_id: string;
  original_timestamp: string;   // identifies the entry on save
  type: string;                  // for display only — read-only
  timestamp: string;
  notes: string | null;
  cost: number | null;
  duration: number | null;
  completed_by: string | null;
  // #130: the entry's recorded part consumption ({part_id, name, quantity,
  // entry_id? for pooled parts}); absent/empty = nothing consumed.
  used_parts?: Array<{ part_id: string; name?: string; quantity: number; entry_id?: string }> | null;
  // #161: the entry's completion photos (callers fold the pre-multi-photo
  // `photo_doc_id` scalar in via helpers/history-photos.historyPhotoIds).
  photo_doc_ids?: string[] | null;
  // #161 phase 2: the entry's readings — the v2.20 scalar and/or the
  // per-slot snapshot — plus the task's current slots, so a meter that
  // was skipped at completion can be filled in afterwards. task_type /
  // reading_unit decide whether the scalar field shows on an entry
  // that recorded nothing.
  reading_value?: number | null;
  reading_values?: ReadingValue[] | null;
  readings?: ReadingSlot[] | null;
  task_type?: string | null;
  reading_unit?: string | null;
}

/** One selectable part option in the edit dialog — the object's own parts
 *  plus pooled parts this task links to, fetched via parts/overview. */
interface PartOption {
  part_id: string;
  name: string;
  entry_id: string;      // owning object
  foreign: boolean;      // pooled (#111) — carried into the saved link
  object_name: string | null;
}

export class MaintenanceHistoryEditDialog extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _open = false;
  @state() private _saving = false;
  @state() private _error = "";
  @state() private _draft: HistoryEntryDraft | null = null;

  // Original snapshot so we can detect "no change" and skip the WS call
  private _originalSnapshot: HistoryEntryDraft | null = null;

  private get _lang(): string {
    return langOf(this.hass);
  }

  // #130: selectable parts + the edited selection (part key -> quantity;
  // 0/absent = not consumed). Key = `${entry_id}:${part_id}` (pool-safe).
  @state() private _partOptions: PartOption[] | null = null;
  @state() private _partQty: Record<string, number> = {};
  // The amounts as typed, beside the numbers they stand for: a field that
  // got its number back lost what was half typed ("12.0" on the way from
  // 12.05 to 12.07 became "12", and the 7 made it 127). A part's amount is
  // judged on save.
  @state() private _costText = "";
  @state() private _readingValueText = "";
  @state() private _partQtyText: Record<string, string> = {};
  private _partQtyOriginal = "";
  /** Bumped by every openEdit() and close(): an async answer started under
   *  an older value belongs to a dialog session that is gone. The draft's
   *  identity could not tell — every keystroke replaces `_draft` (`_set`),
   *  so typing before parts/overview answered dropped the parts section
   *  and the save skipped used_parts (bug audit 2026-09-26 #2). */
  private _openGen = 0;

  // #161: the edited photo list (seeded with the entry's photos; the docs
  // THIS session uploaded are dropped again by an abandoned edit, a removed
  // pre-existing photo is only detached — the file stays in the object's
  // documents); the original as a JSON key for the "did it change" check.
  private readonly _photos = new PhotoUploadController(this, {
    entryId: () => this._draft?.entry_id ?? "",
    hass: () => this.hass,
  });
  private _photosOriginal = "";
  /** A save or delete is on its way and the uploads are still this dialog's
   *  list: closing leaves them to the write's end (H16), an open hands them
   *  to it (M27). False again once the answer is in, and as soon as they
   *  are handed over: the answer then belongs to a dialog that is gone. */
  private _writeHoldsPhotos = false;
  /** The uploads handed to the write on its way by an open under it. */
  private _writeUploads: ReleasedUploads | null = null;

  // #161 phase 2: the reading rows (entry snapshot ∪ task slots) with the
  // typed text per slot id; the original numbers as a JSON key.
  @state() private _readingRows: ReadingSlot[] = [];
  @state() private _readingText: Record<string, string> = {};
  private _readingsOriginal = "";

  /** Open the dialog with the given history-entry data. The caller must
   *  pass `original_timestamp` (the entry's current timestamp before edit)
   *  so the backend can find the entry. */
  public openEdit(draft: HistoryEntryDraft): void {
    this._openGen++;
    if (this._writeHoldsPhotos) {
      // The save or delete of the entry it showed is still on its way
      // (closed and opened again before the answer, or opened for another
      // entry under it): the uploads are that write's, and its end settles
      // them. The reset below dropped them from the bookkeeping, and the
      // answer then closed the dialog opened since (review 2026-12-06, M27).
      this._writeUploads = this._photos.release();
      this._writeHoldsPhotos = false;
    } else if (this._open) {
      // Opened for another entry over one being edited: what was uploaded
      // for that one is referenced by nothing.
      this._photos.discardOrphans();
    }
    this._draft = { ...draft };
    this._originalSnapshot = { ...draft };
    this._error = "";
    this._open = true;
    this._partOptions = null;
    this._partQty = {};
    this._partQtyText = {};
    this._partQtyOriginal = "";
    this._costText = draft.cost != null ? String(draft.cost) : "";
    this._readingValueText = draft.reading_value != null ? String(draft.reading_value) : "";
    this._photos.reset(draft.photo_doc_ids ?? []);
    this._photosOriginal = JSON.stringify(this._photos.ids);
    this._seedReadings(draft);
    void this._loadPartOptions();
  }

  private _seedReadings(draft: HistoryEntryDraft): void {
    // Task slot order first (matches the complete dialog), then snapshot
    // slots the task no longer has — with the entry's own name/unit.
    const rows: ReadingSlot[] = [];
    const seen = new Set<string>();
    for (const s of draft.readings ?? []) {
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      rows.push({ id: s.id, name: s.name, unit: s.unit ?? null });
    }
    for (const v of draft.reading_values ?? []) {
      if (seen.has(v.id)) continue;
      seen.add(v.id);
      rows.push({ id: v.id, name: v.name, unit: v.unit ?? null });
    }
    this._readingRows = rows;
    const text: Record<string, string> = {};
    for (const v of draft.reading_values ?? []) text[v.id] = numberText(v.value, this._lang);
    this._readingText = text;
    this._readingsOriginal = JSON.stringify(this._readingNumbers());
  }

  /** {slot id: number} for every row with a parsable value. */
  private _readingNumbers(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const row of this._readingRows) {
      const raw = (this._readingText[row.id] ?? "").trim();
      if (raw === "") continue;
      const num = parseNumber(raw, this._lang);
      if (num !== null) out[row.id] = num;
    }
    return out;
  }

  /** What a save cannot take: a reading that is no number, an amount of a
   *  part that is empty or out of the server's range (it kept the old one
   *  without a word). Null when all is well. */
  private _typedError(): string | null {
    const L = this._lang;
    for (const row of this._readingRows) {
      const raw = (this._readingText[row.id] ?? "").trim();
      if (raw !== "" && parseNumber(raw, L) === null) {
        return t("err_invalid_value", L).replace("{field}", () => row.name);
      }
    }
    for (const [key, text] of Object.entries(this._partQtyText)) {
      if (!(this._partQty[key] > 0)) continue; // unticked
      const qty = parseFloat(text);
      if (!(qty >= PART_QTY_RANGE[0] && qty <= PART_QTY_RANGE[1])) {
        return t("settings_value_out_of_range", L)
          .replace("{min}", formatNumber(PART_QTY_RANGE[0], L))
          .replace("{max}", formatNumber(PART_QTY_RANGE[1], L));
      }
    }
    return null;
  }

  /** The object's own parts + pooled parts this task draws on — from the
   *  instance-wide overview so pooled owners resolve without extra calls. */
  private async _loadPartOptions(): Promise<void> {
    // The entry as opened: entry_id / task_id / used_parts never change
    // while the dialog is open (only the edited fields do).
    const draft = this._draft;
    if (!draft) return;
    const gen = this._openGen;
    try {
      const result = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/parts/overview",
      }) as {
        parts: Array<{
          part_id: string; name: string; entry_id: string; object_name: string | null;
          consumers: Array<{ entry_id: string; task_id: string }>;
        }>;
      };
      // The dialog was closed or reopened for ANOTHER entry while this was in
      // flight: its options (and quantities) belong to that other entry now
      // (bug audit 2026-09-26 — out-of-order answers). Edits typed in the
      // meantime do NOT count as another session.
      if (gen !== this._openGen) return;
      const options: PartOption[] = [];
      for (const row of result.parts || []) {
        const own = row.entry_id === draft.entry_id;
        const linked = row.consumers.some((c) => c.entry_id === draft.entry_id && c.task_id === draft.task_id);
        if (!own && !linked) continue;
        options.push({
          part_id: row.part_id,
          name: row.name,
          entry_id: row.entry_id,
          foreign: !own,
          object_name: row.object_name,
        });
      }
      // Recorded parts whose catalog entry vanished stay selectable so a
      // correction can still zero them out.
      for (const link of draft.used_parts || []) {
        const owner = link.entry_id || draft.entry_id;
        if (!options.some((o) => o.part_id === link.part_id && o.entry_id === owner)) {
          options.push({
            part_id: link.part_id,
            name: link.name || link.part_id,
            entry_id: owner,
            foreign: owner !== draft.entry_id,
            object_name: null,
          });
        }
      }
      const qty: Record<string, number> = {};
      for (const link of draft.used_parts || []) {
        qty[`${link.entry_id || draft.entry_id}:${link.part_id}`] = link.quantity ?? 1;
      }
      this._partOptions = options;
      this._partQty = qty;
      this._partQtyOriginal = this._partSelectionKey();
    } catch {
      if (gen !== this._openGen) return;
      this._partOptions = [];  // parts UI unavailable — the rest still edits
    }
  }

  private _partSelectionKey(): string {
    return JSON.stringify(
      Object.entries(this._partQty)
        .filter(([, q]) => q > 0)
        .sort(([a], [b]) => a.localeCompare(b)),
    );
  }

  public close(): void {
    this._openGen++;
    this._open = false;
    this._error = "";
    this._draft = null;
    this._originalSnapshot = null;
    // Closed (backdrop, Escape) while the save is on its way: its photos
    // are not orphans yet. Discarded here, they were deleted under the entry
    // that was about to name them. The write's own end attaches them, or
    // discards them when the server refused (review 2026-12-06, H16). Only
    // while they are that write's: the uploads of a dialog opened under
    // another entry's running write are orphans like any other (M27).
    if (this._writeHoldsPhotos) return;
    // Cancelled after uploading: nothing references those files.
    this._photos.discardOrphans();
  }

  private _set<K extends keyof HistoryEntryDraft>(
    key: K, value: HistoryEntryDraft[K],
  ): void {
    if (!this._draft) return;
    this._draft = { ...this._draft, [key]: value };
  }

  /** #170: remove the entry altogether (after a confirm). The backend
   *  re-anchors last_performed on what remains; photos stay in the object's
   *  documents, and the parts the entry used go back to stock — the confirm
   *  names them. */
  private async _delete(): Promise<void> {
    if (!this._draft || !this._originalSnapshot) return;
    const gen = this._openGen;
    const L = this._lang;
    const used =(this._originalSnapshot.used_parts || []).filter((u) => u.quantity > 0);
    const parts = used.map((u) => `${formatNumber(u.quantity, L)}× ${u.name || u.part_id}`).join(", ");
    // The confirm dialog, not the browser's native modal — this dialog is
    // also mounted on dashboards (DRY audit 2026-09-26).
    const confirmed = await confirmAction(this.hass, {
      title: t("history_delete_entry", L),
      message: parts
        ? `${t("history_delete_confirm_entry", L)} ${t("history_delete_returns_parts", L).replace("{parts}", parts)}`
        : t("history_delete_confirm_entry", L),
      confirmText: t("delete", L),
      danger: true,
    });
    // Closed, or opened for another entry, while the question stood: the
    // answer is about an entry the dialog no longer shows, and `_draft`
    // would name the other one (M27).
    if (!confirmed || gen !== this._openGen || !this._draft || !this._originalSnapshot) return;
    const draft = this._draft;
    this._error = "";
    const sent = await this._runWs({
      type: "maintenance_supporter/task/history/delete",
      entry_id: draft.entry_id,
      task_id: draft.task_id,
      timestamp: this._originalSnapshot.original_timestamp,
    }, false);
    if (!sent) return;
    this.dispatchEvent(
      new CustomEvent("history-entry-saved", {
        detail: { entry_id: draft.entry_id, task_id: draft.task_id, deleted: true },
        bubbles: true,
        composed: true,
      }),
    );
    // Not the dialog opened since for another entry (M27).
    if (sent.mine) this.close();
  }

  /** helpers/ws-run runWs bound to the Save/Delete busy flag and the error
   *  line. Undefined when the server refused; else whether the dialog is
   *  still the one that sent it (`mine`: no open since, M27). `attaches`:
   *  the write names the uploads (a save), so they outlive it. */
  private async _runWs(payload: Record<string, unknown>, attaches: boolean): Promise<{ mine: boolean } | undefined> {
    this._writeHoldsPhotos = true;
    const res = await runWs(this, payload, {
      busy: (b) => { this._saving = b; },
      // In the dialog that sent it. Once that one is closed or shows another
      // entry, in Home Assistant's toast: the line was set on a dialog
      // nobody saw, or under the next entry.
      onError: (m) => {
        if (this._writeHoldsPhotos && this._open) this._error = m;
        else haToast(this, m);
      },
    });
    const mine = this._writeHoldsPhotos;
    const handedOver = this._writeUploads;
    this._writeHoldsPhotos = false;
    this._writeUploads = null;
    if (res === undefined) {
      // Refused. The dialog that sent it keeps its uploads for another try.
      // Closed meanwhile (the close left them to this end, H16) or opened
      // anew (they were handed to this write), nobody is left to cancel them.
      if (!mine) handedOver?.discard();
      else if (!this._open) this._photos.discardOrphans();
      return undefined;
    }
    // Handed over to a delete: the entry is gone and nothing names them.
    if (!mine && !attaches) handedOver?.discard();
    return { mine };
  }

  private async _save(): Promise<void> {
    if (!this._draft || !this._originalSnapshot) return;
    // Save waits for a photo still uploading — it would miss the patch and
    // stay behind as an orphan (bug audit 2026-09-26 #2).
    if (this._saving || this._photos.uploading) return;
    this._error = "";
    this._photos.clearError();
    const typedError = this._typedError();
    if (typedError !== null) {
      this._error = typedError;
      return;
    }
    const draft = this._draft;
    const original = this._originalSnapshot;
    const patch: Record<string, unknown> = {
      type: "maintenance_supporter/task/history/update",
      entry_id: draft.entry_id,
      task_id: draft.task_id,
      original_timestamp: original.original_timestamp,
    };
    // Only send fields that actually changed — keeps the patch minimal
    // and the WS schema happy (it treats missing as "no change").
    if (draft.timestamp !== original.timestamp) {
      patch.timestamp = draft.timestamp;
    }
    if (draft.notes !== original.notes) {
      patch.notes = draft.notes;
    }
    if (draft.cost !== original.cost) {
      patch.cost = draft.cost;
    }
    if (draft.duration !== original.duration) {
      patch.duration = draft.duration;
    }
    if (draft.completed_by !== original.completed_by) {
      patch.completed_by = draft.completed_by;
    }
    // #130: send the parts selection only when it actually changed — the
    // backend reconciles stock by the delta, so a no-op must stay silent.
    if (this._partOptions !== null && this._partSelectionKey() !== this._partQtyOriginal) {
      patch.used_parts = (this._partOptions || [])
        .filter((o) => (this._partQty[`${o.entry_id}:${o.part_id}`] || 0) > 0)
        .map((o) => ({
          part_id: o.part_id,
          quantity: this._partQty[`${o.entry_id}:${o.part_id}`],
          ...(o.foreign ? { entry_id: o.entry_id } : {}),
        }));
    }
    // #161 phase 2: readings. The scalar rides the changed-field check
    // like notes; the slot map is sent whole when any value differs —
    // the backend replaces the snapshot, a missing id means "unread".
    if (draft.reading_value !== original.reading_value) {
      patch.reading_value = draft.reading_value ?? null;
    }
    if (this._readingRows.length > 0 && JSON.stringify(this._readingNumbers()) !== this._readingsOriginal) {
      const numbers = this._readingNumbers();
      const map: Record<string, number | null> = {};
      for (const row of this._readingRows) map[row.id] = numbers[row.id] ?? null;
      patch.reading_values = map;
    }
    // #161: the photo list, only when it differs from what we opened with.
    if (JSON.stringify(this._photos.ids) !== this._photosOriginal) {
      patch.photo_doc_ids = this._photos.ids;
    }
    // Nothing changed → close without WS call
    const changedKeys = Object.keys(patch).filter(
      (k) => !["type", "entry_id", "task_id", "original_timestamp"].includes(k),
    );
    if (changedKeys.length === 0) {
      this.close();
      return;
    }
    const sent = await this._runWs(patch, true);
    if (!sent) return;
    // Saved: they belong to the entry now. Not the uploads of a dialog
    // opened since: those are still that one's to keep or cancel (M27).
    if (sent.mine) this._photos.markAttached();
    // Notify upstream so they can refresh
    this.dispatchEvent(
      new CustomEvent("history-entry-saved", {
        detail: {
          entry_id: draft.entry_id,
          task_id: draft.task_id,
          new_timestamp: draft.timestamp,
        },
        bubbles: true,
        composed: true,
      }),
    );
    // Not the dialog opened since for another entry (M27).
    if (sent.mine) this.close();
  }

  render() {
    if (!this._open || !this._draft) return nothing;
    const L = this._lang;
    const d = this._draft;
    const error = this._error || this._photos.errorText(L);
    return renderModalShell(() => this.close(), html`
        ${shellIsHa() ? nothing : html`<h2>${t("history_edit_title", L)}</h2>`}
        <div class="entry-type">
          <ha-icon icon="mdi:tag-outline"></ha-icon>
          <span>${t(d.type, L) || d.type}</span>
        </div>
        <ms-date-field
          kind="datetime"
          required
          .hass=${this.hass}
          .lang=${L}
          .label=${t("history_edit_timestamp", L)}
          .helper=${haTimeZoneHint(L)}
          .value=${haWallTime(d.timestamp)}
          @value-changed=${(e: CustomEvent) => {
            // Always "YYYY-MM-DDTHH:MM:SS" from the field; the naive value
            // means HA local time — the backend reads it so. The field
            // therefore shows HA's wall clock (an imported "+00:00" stamp's
            // own digits were UTC) and names HA's zone when the history
            // list shows another one (the profile's "local" zone).
            const v = e.detail.value as string;
            if (v) this._set("timestamp", v);
          }}
        ></ms-date-field>
        <label>
          <span>${t("notes_label", L)}</span>
          <textarea
            rows="3"
            @input=${(e: Event) => {
              const v = (e.target as HTMLTextAreaElement).value;
              this._set("notes", v ? v : null);
            }}
            .value=${d.notes ?? ""}></textarea>
        </label>
        <div class="row">
          <div class="cost-field">
            <span>${t("cost", L)}</span>
            <ms-cost-input .lang=${L} .value=${this._costText}
              @value-changed=${(e: CustomEvent<{ value: string }>) => {
                const v = e.detail.value;
                this._costText = v;
                this._set("cost", v ? Number(v) : null);
              }}></ms-cost-input>
          </div>
          <label>
            <span>${t("duration", L)}</span>
            <input type="number" min="0" step="1" inputmode="numeric"
              .value=${typed(d.duration != null ? String(d.duration) : "")}
              @input=${(e: Event) => {
                // Whole minutes, like the server stores them (helpers/duration).
                this._set("duration", parseDurationMinutes((e.target as HTMLInputElement).value));
              }} />
          </label>
        </div>
        ${this._renderReadings(d, L)}
        ${this._partOptions && this._partOptions.length > 0 ? html`
          <div class="parts-block">
            <span class="parts-title">${t("complete_parts_used", L)}</span>
            ${this._partOptions.map((o) => {
              const key = `${o.entry_id}:${o.part_id}`;
              const qty = this._partQty[key] || 0;
              return html`
                <div class="part-row-edit">
                  ${checkField({ cls: "part-label", checked: qty > 0, onChange: (e: Event) => {
                    const on = (e.target as HTMLInputElement).checked;
                    this._partQty = { ...this._partQty, [key]: on ? 1 : 0 };
                    const { [key]: _typed, ...others } = this._partQtyText;
                    this._partQtyText = others;
                  } }, html`<span>${o.name}${o.foreign && o.object_name ? ` (${o.object_name})` : ""}</span>`)}
                  ${qty > 0 ? html`
                    <input class="part-qty" type="number" min=${PART_QTY_RANGE[0]} max=${PART_QTY_RANGE[1]} step="0.01"
                      .value=${typed(this._partQtyText[key] ?? String(qty))}
                      @input=${(e: Event) => {
                        const text = (e.target as HTMLInputElement).value;
                        this._partQtyText = { ...this._partQtyText, [key]: text };
                        const v = parseFloat(text);
                        if (!isNaN(v) && v > 0) this._partQty = { ...this._partQty, [key]: v };
                      }} />
                  ` : nothing}
                </div>
              `;
            })}
          </div>
        ` : nothing}
        <div class="photos-block">
          <span class="parts-title">${t("completion_photos", L)}</span>
          ${this._photos.photos.length > 0 ? html`
            <div class="photo-strip">
              ${this._photos.photos.map((p) => html`
                <div class="photo-tile">
                  <maintenance-history-photo .hass=${this.hass} .docId=${p.id}></maintenance-history-photo>
                  <button type="button" class="photo-remove" title=${t("remove", L)}
                    @click=${() => this._photos.remove(p.id)}>✕</button>
                </div>`)}
            </div>` : nothing}
          ${!this._photos.full
            ? html`<ms-photo-picker .lang=${L} .busy=${this._photos.uploading} .remaining=${this._photos.remaining}
                @files-picked=${(e: CustomEvent<{ files: File[] }>) => this._photos.addFiles(e.detail.files)}
              ></ms-photo-picker>`
            : html`<span class="photos-hint">${t("photos_limit", L).replace("{max}", String(this._photos.max))}</span>`}
          <span class="photos-hint">${t("history_edit_photos_hint", L)}</span>
        </div>
        ${error ? notice("error", error) : nothing}
        <div class="actions">
          <ha-button appearance="plain" variant="danger" class="delete-entry" @click=${this._delete} .disabled=${this._saving} title=${t("history_delete_entry", L)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon> ${t("history_delete_entry", L)}
          </ha-button>
          <div class="decide">
            <ha-button appearance="plain" variant="neutral" class="cancel" @click=${this.close} .disabled=${this._saving}>
              ${t("cancel", L)}
            </ha-button>
            <ha-button appearance="accent" class="save" @click=${this._save} .disabled=${this._saving || this._photos.uploading}
              title=${this._photos.uploading ? t("uploading", L) : ""}>
              ${this._saving ? t("saving", L) : t("save", L)}
            </ha-button>
          </div>
        </div>
    `, { title: t("history_edit_title", L) });
  }

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("_open") && this._open) focusModalShell(this.shadowRoot);
  }

  /** #161 phase 2: per-slot rows for a slot task (entry snapshot ∪ current
   *  slots), else the scalar field on a reading task / an entry that has one. */
  private _renderReadings(d: HistoryEntryDraft, L: string) {
    if (this._readingRows.length > 0) {
      return html`
        <div class="readings-block">
          <span class="parts-title">${t("readings_section", L)}</span>
          ${this._readingRows.map((row) => html`
            <label class="reading-row-edit">
              <span class="reading-row-name">${row.name}${row.unit ? ` (${row.unit})` : ""}</span>
              <input type="text" inputmode="decimal" class="reading-row-input"
                .value=${this._readingText[row.id] ?? ""}
                @input=${(e: Event) => {
                  this._readingText = { ...this._readingText, [row.id]: (e.target as HTMLInputElement).value };
                }} />
            </label>
          `)}
        </div>`;
    }
    if (d.reading_value == null && d.task_type !== "reading" && !d.reading_unit) return nothing;
    return html`
      <label>
        <span>${t("reading_value_label", L)}${d.reading_unit ? ` (${d.reading_unit})` : ""}</span>
        <input type="number" step="any"
          .value=${typed(this._readingValueText)}
          @input=${(e: Event) => {
            const v = (e.target as HTMLInputElement).value;
            this._readingValueText = v;
            const num = v === "" ? NaN : Number(v);
            this._set("reading_value", isNaN(num) ? null : num);
          }} />
      </label>`;
  }

  static styles = [photoPickerStyles, modalShellStyles, css`
    :host { display: contents; --ms-modal-max-height: 90vh; --ms-modal-gap: 12px; }
    h2 { margin: 0; font-size: 18px; font-weight: 500; }
    .entry-type {
      display: flex; align-items: center; gap: 6px;
      color: var(--secondary-text-color); font-size: 13px;
    }
    /* #216 consistency pass: the field label of ms-textfield / ms-date-field
       (12 px, 500, secondary) — this dialog's were 13 px, normal weight. */
    label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
    label:not([class]) > span,
    .cost-field > span { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }
    .cost-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    /* Two columns only where the cost switch leaves room for its amount. */
    .row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); gap: 12px; }
    input, textarea {
      padding: 8px 10px; font-size: 14px;
      background: var(--secondary-background-color, #2c2c2c);
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color, #444);
      border-radius: var(--ha-border-radius-md, 8px);
      width: 100%; box-sizing: border-box;
      font-family: inherit;
    }
    .delete-entry { margin-inline-end: auto; }
    /* Cancel and Save stay side by side when a phone has no room for three. */
    .decide { display: flex; gap: 8px; margin-inline-start: auto; }
    .delete-entry ha-icon { --mdc-icon-size: 18px; }
    .actions {
      display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end;
      margin-top: 8px;
    }
    .error {
      color: var(--error-color, #d32f2f);
      font-size: 13px; padding: 8px;
      background: rgba(211,47,47,0.1);
      border-radius: var(--ha-border-radius-md, 8px);
    }
    /* #130: parts on the entry */
    .parts-block {
      display: flex; flex-direction: column; gap: 6px;
      border: 1px solid var(--divider-color, #444);
      border-radius: var(--ha-border-radius-md, 8px); padding: 8px;
    }
    .parts-title { color: var(--secondary-text-color); font-size: 12px; font-weight: 500; }
    .part-row-edit {
      display: flex; flex-direction: row; align-items: center; gap: 8px;
      font-size: 14px;
    }
    .part-row-edit input[type="checkbox"] { width: auto; }
    .part-row-edit .part-label {
      flex: 1; display: flex; flex-direction: row; align-items: center; gap: 8px;
      color: var(--primary-text-color); font-size: 14px;
    }
    .part-qty { width: 76px; }
    /* #161 phase 2: readings on the entry */
    .readings-block {
      display: flex; flex-direction: column; gap: 6px;
      border: 1px solid var(--divider-color, #444);
      border-radius: var(--ha-border-radius-md, 8px); padding: 8px;
    }
    .reading-row-edit {
      display: flex; flex-direction: row; align-items: center; gap: 8px;
      font-size: 14px;
    }
    .reading-row-name { flex: 1; color: var(--primary-text-color); min-width: 0; }
    .reading-row-input { width: 140px; font-variant-numeric: tabular-nums; }
    /* #161: photos on the entry */
    .photos-block {
      display: flex; flex-direction: column; gap: 6px;
      border: 1px solid var(--divider-color, #444);
      border-radius: var(--ha-border-radius-md, 8px); padding: 8px;
    }
    .photo-strip { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 6px; }
    .photo-tile { position: relative; width: fit-content; }
    .photo-remove {
      position: absolute; top: -4px; right: -8px;
      width: 22px; height: 22px; border-radius: 50%; border: none;
      background: var(--error-color, #db4437); color: #fff;
      cursor: pointer; font-size: 11px; line-height: 1; padding: 0;
    }
    /* the camera / gallery pickers come from photoPickerStyles (ms-photo-picker) */
    .photos-hint { font-size: 12px; color: var(--secondary-text-color); }
  `];
}

if (!customElements.get("maintenance-history-edit-dialog")) {
  customElements.define(
    "maintenance-history-edit-dialog",
    MaintenanceHistoryEditDialog,
  );
}
