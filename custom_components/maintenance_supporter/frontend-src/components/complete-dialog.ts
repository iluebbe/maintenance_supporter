/** Dialog for completing a maintenance task with optional notes, cost, duration. */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { HAUser, HomeAssistant, ReadingSlot, TaskPartLink } from "../types";
import { lastReadingBefore, type ReadingHistoryEntry } from "../helpers/reading-slots";
import { t, langOf, nativeFieldStyles, formatCost, formatNumber, formatQty, haTimeZoneHint, parseNumber } from "../styles";
import { runWs } from "../helpers/ws-run";
import { alreadyRecordedMessage } from "../helpers/undo-completion";
import { haNowMinute, haToday, stampMs } from "../helpers/ha-time";
import { PART_QTY_RANGE, RESTOCK_QTY_RANGE } from "../helpers/setting-ranges";
import { partLinkKey, type LinkedPart } from "../helpers/shared-parts";
import { partCostMode, round2, unitPrice, type PartsCostMode } from "../helpers/parts-cost";
import { REQUIRED_COMPLETION_LABELS } from "./required-completion-labels";
import { PhotoUploadController, type ReleasedUploads } from "../helpers/photo-upload-controller";
import { haToast } from "../helpers/toast";
import { parseDurationMinutes } from "../helpers/duration";
import "./ms-date-field";
import { focusInvalidDate } from "../helpers/date-fields";
import "./ms-cost-input";
import "./ms-photo-picker";
import { photoPickerStyles } from "./ms-photo-picker";
import type { QuickCompleteValues } from "../helpers/quick-complete";
import { notice, revealNotice } from "../helpers/notice";
import { checkField } from "../helpers/check-field";
import { awayOf, defaultDoneBy, doneByChoices, keepsTurnFor, type RotatingTask } from "../helpers/stand-in";
import { expiryFromShelfLife } from "../helpers/part-expiry";
import { personOf, renderPersonAvatar } from "../helpers/person";
import { UserService } from "../user-service";
import { personStyles } from "../styles";
import { typed } from "../helpers/typed-value";
import { accessibleLabelProp, dialogTitleSlot, headerTitleProp } from "../helpers/dialog-title";
import { COMPLETION_RESULTS, RESULT_ICONS, RESULT_LABELS, failedOutcomeText, type CompletionResult, type FailedOutcome } from "../helpers/result-check";

/** The server's bounds (websocket USED_PARTS_FIELD quantity / task/complete
 *  restock_quantity) — validated on save with a message, never dropped.
 *  One TS source (helpers/setting-ranges), pinned to Python. */
const USED_QTY_RANGE = PART_QTY_RANGE;

/** `task-completed`'s detail: which task, and whether the server remembered
 *  the completion so the opener may offer Undo. */
export interface TaskCompletedDetail {
  entryId: string;
  taskId: string;
  taskName: string;
  undo: boolean;
}

export class MaintenanceCompleteDialog extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property() public entryId = "";
  @property() public taskId = "";
  @property() public taskName = "";
  @property() public lang = "en";
  @property({ type: Array }) public checklist: string[] = [];
  @property({ type: Boolean }) public adaptiveEnabled = false;
  // v2.20 (#83): task type + unit drive the reading-value field below.
  @property() public taskType = "";
  @property() public readingUnit = "";
  /** #161 phase 2: the task's reading slots — one field each instead of
   *  the single value; [] keeps the scalar field. */
  @property({ attribute: false }) public readings: ReadingSlot[] = [];
  /** The task's dated slot snapshots (oldest first) — the "last: …" hint
   *  and the lower-than-last warning compare against the last value BEFORE
   *  the completion moment, so a backdated entry is judged by its own
   *  date rather than by the newest reading. */
  @property({ attribute: false }) public readingHistory: ReadingHistoryEntry[] = [];
  /** Buy task (part_ref): default restock quantity — shows an editable qty field. */
  @property({ attribute: false }) public restockDefault: number | null = null;
  /** #104 follow-up: the buy task's part unit cost — powers the cost
   *  suggestion (restock qty × unit cost). */
  @property({ attribute: false }) public restockUnitCost: number | null = null;
  /** #98: one package of the part ("400 ml") — the quantity counts packages. */
  @property({ attribute: false }) public restockPackage = "";
  /** The package as a number and the part's unit, for "Adds 6 kg to the stock". */
  @property({ attribute: false }) public restockPackageSize: number | null = null;
  @property({ attribute: false }) public restockUnit = "";
  /** D#292, buy task: the part's shelf life (days), and whether what is
   *  bought can carry an expiry date (not a reusable part). */
  @property({ attribute: false }) public restockShelfLife: number | null = null;
  @property({ type: Boolean }) public restockDated = false;
  /** The date on the package ("" = none). */
  @state() private _restockExpires = "";
  @state() private _restockExpiresShown = false;
  private _restockExpiresAuto = false;
  /** Currency symbol for the cost suggestion ("" = plain number). */
  @property() public currencySymbol = "";
  /** #104: when spare parts count ("purchase" | "use"). */
  @property({ attribute: false }) public partsCostMode: PartsCostMode = "purchase";
  /** #99: the parts offered on completion — enables the editable "parts used"
   *  section. Built by `partsForCompletion`: the object's own inventory plus
   *  every shared pool this task links to (#111), each tagged with its owner. */
  @property({ attribute: false }) public parts: LinkedPart[] = [];
  /** #99: the task's fixed consumes_parts links (prefill for the section).
   *  A link may carry an `entry_id` (#111) and MUST keep it through the edit —
   *  without it the completion would decrement the wrong inventory, or none. */
  @property({ attribute: false }) public consumesParts: TaskPartLink[] = [];
  /** "Consumes: 1× HEPA-Filter (Shelf B)" hint lines for consuming tasks. */
  @property({ type: Array }) public consumesInfo: string[] = [];
  /** Details this task demands before it counts as done (v2.44). The backend
   *  enforces the same list at every completion surface; blocking Save here
   *  just means the user never has to meet that rejection. */
  @property({ type: Array }) public requiredFields: string[] = [];
  /** #139: "2/4 · Flip blades" — which phase of the cycle this completion
   *  records. Purely informative; the backend advances the cursor itself. */
  @property() public phaseLabel = "";
  /** Proof of presence: the task completes only via NFC/QR scan — the
   *  dialog says so up front instead of relaying the server's refusal. */
  @property({ type: Boolean }) public requireTagScan = false;
  /** This open is the fallback of a QR/NFC scan (quick-complete refused for
   *  missing defaults/details): the completion carries `via_tag_scan` so the
   *  tag-scan gate counts the scan that got the user here, and the "scan
   *  required" note stays hidden — they just did. Set by open(); never
   *  survives into the next open. */
  @property({ type: Boolean }) public viaTagScan = false;
  /** D#321: the task asks whether it passed or failed; the completion
   *  waits for the answer. */
  @property({ type: Boolean }) public askResult = false;
  /** D#321: what a failed result does, in the tasks' names (null: nothing). */
  @property({ attribute: false }) public failedOutcome: FailedOutcome | null = null;
  @property({ attribute: false }) public lastPerformed: string | null = null;
  @state() private _open = false;
  @state() private _notes = "";
  @state() private _cost = "";
  @state() private _duration = "";
  @state() private _loading = false;
  @state() private _error = "";
  @state() private _checklistState: Record<string, boolean> = {};
  @state() private _feedback: string = "needed";
  /** D#321: the answer; none until one is picked (no answer is preset: a
   *  preset "passed" would be confirmed unread). */
  @state() private _result: CompletionResult | "" = "";
  /** #161: the photos attached so far (uploads of this session are dropped
   *  again on Cancel so an abandoned completion leaves no orphans). */
  private readonly _photos = new PhotoUploadController(this, {
    entryId: () => this.entryId,
    hass: () => this.hass,
  });
  @state() private _readingValue = "";
  /** #161 phase 2: typed text per slot id (parsed on save; "" = unread). */
  @state() private _readingValues: Record<string, string> = {};
  @state() private _restockQty = "";
  /** #133: optional backdated completion moment ("YYYY-MM-DDTHH:MM:SS" in
   *  HA local time — zone-less, the way the backend reads it; "" = now). */
  @state() private _completedAt = "";
  /** Keyed by `partLinkKey` — the (entry_id, part_id) pair — because two
   *  objects can carry the same part id, so part_id alone would merge pools. */
  @state() private _usedParts: Record<string, TaskPartLink> = {};
  /** The TYPED quantity per used part (same key). The field used to write
   *  back a parsed number on every keystroke — clearing "1" to type "3"
   *  snapped back to "1" first, giving "13" (bug audit 2026-09-26). The
   *  text is kept as typed and parsed on save. */
  @state() private _usedQtyText: Record<string, string> = {};

  /** #73: in-cycle ticks (keyed by item TEXT) recorded on the task detail —
   *  prefill the dialog so nobody re-ticks what is already done. */
  @property({ attribute: false }) public checklistPrefill: Record<string, boolean> = {};
  /** #233: the task's Quick complete prefill: what a completion without
   *  the dialog records is where this one starts too. */
  @property({ attribute: false }) public prefill: QuickCompleteValues | null = null;
  /** #293: the task's rotation (null = none). With one, the dialog asks who
   *  did it and says whether the person on duty keeps the turn. */
  @property({ attribute: false }) public rotation: RotatingTask | null = null;
  /** The household, for the names (null until loaded, [] when that failed:
   *  the row stays away and the server decides as it does without it). */
  @state() private _people: HAUser[] | null = null;
  /** The chosen person; null until the household is known. */
  @state() private _doneBy: string | null = null;
  /** The box's answer; null = untouched, the rule's default shows. */
  @state() private _keepTurn: boolean | null = null;
  private _userService: UserService | null = null;

  /** The task the open dialog was set up for ("entry|task"). */
  private _openFor = "";
  /** A completion is on its way and its photos are still this dialog's
   *  list: closing leaves them to the save's end (H16), an open that starts
   *  over hands them to it (M27). False again once the answer is in, and as
   *  soon as they are handed over: the answer then belongs to a dialog that
   *  is gone. */
  private _saveHoldsPhotos = false;
  /** The uploads handed to the completion on its way by an open that
   *  started over under it. */
  private _saveUploads: ReleasedUploads | null = null;

  public open(opts: { viaTagScan?: boolean } = {}): void {
    // Opened again for the task it shows: nothing to do. For ANOTHER task
    // it starts over: the opener has assigned that task's properties, and
    // the early return left them over the first task's parts selection,
    // restock amount, ticks and notes, which the save then sent for the
    // second (bug audit 2026-11-14, F9-2).
    const openFor = `${this.entryId}|${this.taskId}`;
    if (this._open && this._openFor === openFor) return;
    if (this._saveHoldsPhotos) {
      // The completion of what it showed is still on its way (opened for
      // another task under it, or closed and opened again before the
      // answer): the photos are that save's, and its end attaches them or
      // discards them. They were deleted here under the completion about to
      // name them, and the answer then closed the dialog opened since and
      // ended its photo session (review 2026-12-06, M27).
      this._saveUploads = this._photos.release();
      this._saveHoldsPhotos = false;
    } else if (this._open) {
      // The photos picked for the task it showed belong to no completion.
      this._photos.discardOrphans();
    }
    this._openFor = openFor;
    this._open = true;
    // Reset on every open — a plain open after a scan fallback must not
    // keep claiming proof of presence.
    this.viaTagScan = !!opts.viaTagScan;
    const prefill = this.prefill;
    this._notes = prefill?.notes ?? "";
    this._cost = prefill?.cost != null ? String(prefill.cost) : "";
    this._duration = prefill?.duration != null ? String(prefill.duration) : "";
    this._error = "";
    // The dialog's own state is INDEX-keyed (historical shape, flows into the
    // history entry as-is) — map the text-keyed in-cycle ticks onto indices.
    this._checklistState = Object.fromEntries(
      this.checklist
        .map((item, i) => [String(i), !!this.checklistPrefill[item]] as const)
        .filter(([, done]) => done),
    );
    this._feedback = prefill?.feedback ?? "needed";
    this._result = "";
    this._photos.reset();
    this._readingValue = "";
    this._readingValues = {};
    this._restockQty = this.restockDefault !== null ? String(this.restockDefault) : "";
    this._completedAt = "";
    this._restockExpires = this.restockDated ? expiryFromShelfLife(haToday(), this.restockShelfLife) : "";
    this._restockExpiresAuto = this._restockExpires !== "";
    this._restockExpiresShown = this._restockExpires !== "";
    // #99: prefill "parts used" with the task's fixed links — the user can
    // untick or adjust before completing. The whole link is kept, entry_id
    // included, so a shared pool survives the edit (#111).
    this._usedParts = Object.fromEntries(this.consumesParts.map((l) => [partLinkKey(l), { ...l }]));
    this._usedQtyText = {};
    this._doneBy = null;
    this._keepTurn = null;
    if (this.rotation) void this._loadPeople(openFor);
  }

  /** The household's names for the "Completed by" row. One list per dialog,
   *  cached by the service for a minute. */
  private async _loadPeople(openFor: string): Promise<void> {
    if (!this.hass?.connection) return;
    if (!this._userService) this._userService = new UserService(this.hass);
    else this._userService.updateHass(this.hass);
    const users = await this._userService.getUsers();
    // Closed meanwhile, or open for another task: that one asked itself.
    if (!this._open || this._openFor !== openFor || !this.rotation) return;
    this._people = users;
    // No names (the list failed): no row, nobody is named, the server decides.
    if (users.length > 0 && this._doneBy === null) this._doneBy = defaultDoneBy(this.rotation, this.hass.user?.id, users);
  }

  /** Does the person on duty keep the turn, as the row shows it? */
  private _keepsTurn(): boolean {
    if (!this.rotation || !this._doneBy) return false;
    return keepsTurnFor(this.rotation, this._doneBy, this._keepTurn, awayOf(this.rotation, this._people)) !== null;
  }

  /** #293: who did it, on a rotation. The viewer is chosen, so the usual
   *  case costs no tap; somebody else is one tap. Under it, only when the
   *  choice is not the person on duty: whether they keep the turn. */
  private _renderDoneBy(L: string) {
    const rotation = this.rotation;
    if (!rotation || (this._people !== null && this._people.length === 0)) return nothing;
    const people = this._people;
    const ids = people ? doneByChoices(rotation, this.hass?.user?.id, people) : (rotation.assignee_pool ?? []);
    const person = (id: string) => personOf(people?.find((u) => u.id === id));
    const onDuty = rotation.responsible_user_id ?? null;
    // Could the turn stay at all with this choice? Then the box is offered.
    // Not for a person on duty whose account is deactivated: the task moves on.
    const offered = !!this._doneBy && keepsTurnFor(rotation, this._doneBy, true, awayOf(rotation, people)) !== null;
    return html`
      <div class="done-by">
        <span class="field-label" id="done-by-label">${t("completed_by", L)}</span>
        <div class="done-by-chips" role="radiogroup" aria-labelledby="done-by-label">
          ${ids.map((id) => {
            const p = person(id);
            const selected = this._doneBy === id;
            return html`<button type="button" role="radio" aria-checked=${selected ? "true" : "false"}
              class="done-by-chip ${selected ? "selected" : ""} ${p ? "" : "pending"}"
              ?disabled=${!p}
              @click=${() => { this._doneBy = id; this._keepTurn = null; }}>
              ${p ? renderPersonAvatar(p) : html`<span class="person-avatar pending-avatar"></span>`}
              <span class="done-by-name">${p ? p.name : "\u2026"}</span>
              ${id === onDuty ? html`<span class="done-by-turn">${t("complete_turn_badge", L)}</span>` : nothing}
            </button>`;
          })}
        </div>
        ${offered && onDuty
          ? checkField(
              { cls: "keep-turn", checked: this._keepsTurn(), onChange: (e: Event) => { this._keepTurn = (e.target as HTMLInputElement).checked; } },
              html`<span>${t("complete_keeps_turn", L).replace("{name}", person(onDuty)?.name ?? "")}</span>`,
            )
          : nothing}
      </div>`;
  }

  /** "Value must be between {min} and {max}" with locale-formatted bounds. */
  private _rangeError(min: number, max: number): string {
    const L = this.lang;
    return t("settings_value_out_of_range", L)
      .replace("{min}", formatNumber(min, L, { maximumFractionDigits: 2 }))
      .replace("{max}", formatNumber(max, L, { maximumFractionDigits: 2 }));
  }

  private _toggleCheck(idx: number): void {
    const key = String(idx);
    this._checklistState = {
      ...this._checklistState,
      [key]: !this._checklistState[key],
    };
  }

  private _setFeedback(value: string): void {
    this._feedback = value;
  }

  private async _complete(): Promise<void> {
    // A photo still uploading would miss the completion and stay behind as
    // an orphan (bug audit 2026-09-26 #2) — the button is disabled meanwhile;
    // this guards Enter / a programmatic click as well.
    if (this._loading || this._photos.uploading) return;
    this._error = "";
    this._photos.clearError();
    // A date typed wrong says so under its field: the purchase is not booked
    // with the date that stood there before.
    if (focusInvalidDate(this.shadowRoot)) return;
    // D#321: the server takes a completion without a result (a button, a
    // tag and voice cannot answer); the dialog can, so it asks.
    if (this._resultMissing) {
      this._error = t("result_required", this.lang);
      return;
    }
    const data: Record<string, unknown> = {
      type: "maintenance_supporter/task/complete",
      entry_id: this.entryId,
      task_id: this.taskId,
    };
    // Trimmed like the required check reads it: a text area easily keeps a
    // trailing line break, which the history would show as an empty line.
    const notes = this._notes.trim();
    if (notes) data.notes = notes;
    if (this._cost) {
      // #200: a credit is negative; the server holds the bounds.
      const cost = parseFloat(this._cost);
      if (!isNaN(cost)) data.cost = cost;
    }
    // Whole minutes — the server coerces to int (helpers/duration).
    const dur = parseDurationMinutes(this._duration);
    if (dur !== null) data.duration = dur;
    if (this.checklist.length > 0) {
      data.checklist_state = this._checklistState;
    }
    if (this.adaptiveEnabled) {
      data.feedback = this._feedback;
    }
    if (this.askResult && this._result) data.result = this._result;
    if (this._photos.photos.length > 0) {
      data.photo_doc_ids = this._photos.ids;
    }
    // Scan fallback: the backend accepts via_tag_scan on task/complete so a
    // require_tag_scan task can still be finished from the dialog the scan
    // opened. Only ever sent when a scan actually happened.
    if (this.viaTagScan) {
      data.via_tag_scan = true;
    }
    if (this._completedAt) {
      // Client-side guard mirrors the backend rule — a picked future moment
      // fails fast with a localized message instead of a WS roundtrip. The
      // value is HA local time, so it is judged on HA's clock: read in the
      // browser's zone, a moment just past was "future" east of HA.
      if (stampMs(this._completedAt) > Date.now()) {
        this._error = t("completed_at_future_error", this.lang);
        return;
      }
      // Re-add seconds if the datetime-local input drops them (same
      // normalisation as the history-edit dialog).
      data.completed_at = this._completedAt.length === 16 ? `${this._completedAt}:00` : this._completedAt;
    }
    if (this.readings.length > 0) {
      // #161 phase 2: only the meters actually read go out; the backend
      // snapshots name + unit per slot id.
      const values: Record<string, number> = {};
      for (const slot of this.readings) {
        const raw = (this._readingValues[slot.id] ?? "").trim();
        if (raw === "") continue;
        const num = parseNumber(raw, this.lang);
        if (num === null) {
          // Left out without a word before: the meter was typed and is not
          // in the history.
          this._error = t("err_invalid_value", this.lang).replace("{field}", () => slot.name);
          return;
        }
        values[slot.id] = num;
      }
      if (Object.keys(values).length > 0) data.reading_values = values;
    } else if (this._readingValue !== "") {
      const rv = parseFloat(this._readingValue);
      if (!isNaN(rv)) data.reading_value = rv;
    }
    if (this.restockDefault !== null && this._restockQty.trim() !== "") {
      // Fractions are real purchases (0.5 kg, 2.5 l) — the old `>= 1` guard
      // dropped them silently and the part's default quantity was stocked
      // instead. Out of the server's range: say so, send nothing.
      const rq = parseFloat(this._restockQty.replace(",", "."));
      if (!Number.isFinite(rq) || rq < RESTOCK_QTY_RANGE[0] || rq > RESTOCK_QTY_RANGE[1]) {
        this._error = this._rangeError(...RESTOCK_QTY_RANGE);
        return;
      }
      data.restock_quantity = rq;
    }
    // D#292: the date on the package of what the buy task brought in.
    if (this.restockDefault !== null && this.restockDated) {
      if (this._restockExpires) {
        // What was bought cannot have expired before (as in Bought).
        const boughtOn = this._completedAt ? this._completedAt.slice(0, 10) : haToday();
        if (this._restockExpires < boughtOn) {
          this._error = t("part_expires_too_early", this.lang);
          return;
        }
        data.restock_expires = this._restockExpires;
      } else if (this.restockShelfLife) {
        // An emptied field says "no date"; left out, the shelf life dates it.
        data.restock_expires = null;
      }
    }
    // #99: with a parts section shown, send the explicit selection — it
    // replaces the automatic consumes_parts deduction (empty = none used).
    // entry_id travels only when the pool is somebody else's (#111), so an
    // own-part payload is byte-identical to what shipped before.
    if (this.parts.length > 0) {
      // The typed quantities, parsed now (see _usedQtyText).
      const used: TaskPartLink[] = [];
      for (const [key, link] of Object.entries(this._usedParts)) {
        const raw = this._usedQtyText[key];
        const qty = raw === undefined ? link.quantity : parseFloat(raw.replace(",", "."));
        if (!Number.isFinite(qty) || qty < USED_QTY_RANGE[0] || qty > USED_QTY_RANGE[1]) {
          this._error = this._rangeError(...USED_QTY_RANGE);
          return;
        }
        used.push({ ...link, quantity: qty });
      }
      data.used_parts = used
        .map((l) =>
          l.entry_id
            ? { part_id: l.part_id, quantity: l.quantity, entry_id: l.entry_id }
            : { part_id: l.part_id, quantity: l.quantity },
        );
    }
    // #293: what the row shows is what is sent, so the dialog and the
    // server cannot disagree. Without a row (no rotation, names not loaded)
    // nothing goes out and the server's own rule decides.
    if (this.rotation && this._doneBy) {
      data.done_by = this._doneBy;
      if (keepsTurnFor(this.rotation, this._doneBy, true, awayOf(this.rotation, this._people)) !== null) data.keep_turn = this._keepsTurn();
    }
    // Read now: by the answer the dialog may show another task (its opener
    // assigns that task's properties before it calls open()).
    const sentFor = { entryId: this.entryId, taskId: this.taskId, taskName: this.taskName };
    const lang = this.lang;
    this._saveHoldsPhotos = true;
    const res = await runWs(this, data, {
      busy: (b) => { this._loading = b; },
      lang,
      fallbackKey: "save_error",
      // In the dialog that sent it. Once that one is closed or shows another
      // task, in Home Assistant's toast: the line was set on a dialog nobody
      // saw, or under the next task.
      onError: (m) => {
        if (this._saveHoldsPhotos && this._open) this._error = m;
        else haToast(this, m);
      },
    });
    // Still the dialog that sent it: no open started over since (M27).
    const mine = this._saveHoldsPhotos;
    const handedOver = this._saveUploads;
    this._saveHoldsPhotos = false;
    this._saveUploads = null;
    if (res === undefined) {
      // Refused. The dialog that sent it keeps its photos for another try.
      // Closed meanwhile (the close left them to this end, H16) or started
      // over (they were handed to this save), nobody is left to cancel them.
      if (!mine) handedOver?.discard();
      else if (!this._open) this._photos.discardOrphans();
      return;
    }
    const already = alreadyRecordedMessage(res, lang);
    if (already) {
      // Nothing new was recorded (its photos with it): say so in Home
      // Assistant's toast, which every opener's page shows.
      if (mine) this._close();
      else handedOver?.discard();
      this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: already }, bubbles: true, composed: true }));
      return;
    }
    if (mine) {
      this._photos.markAttached(); // attached now — Cancel cleanup must not touch them
      this._open = false;
    }
    // The opener offers Undo when the server remembered the completion for
    // this person (task/undo, ten minutes, one level).
    const detail: TaskCompletedDetail = {
      ...sentFor,
      undo: (res as { undo?: boolean } | null)?.undo === true,
    };
    this.dispatchEvent(new CustomEvent<TaskCompletedDetail>("task-completed", { detail }));
  }

  /** #161 phase 2: one field per slot with the previous value as a hint;
   *  a value below the last one gets a warning (meters count up — a
   *  replaced meter or a typo), never a block. */
  private _renderReadingField(slot: ReadingSlot, L: string) {
    const at = this._completedAt ? stampMs(this._completedAt) : NaN;
    const last = lastReadingBefore(this.readingHistory, slot.id, isNaN(at) ? undefined : at);
    const unit = slot.unit || this.readingUnit;
    const raw = (this._readingValues[slot.id] ?? "").trim();
    const num = raw === "" ? null : parseNumber(raw, L);
    const below = last !== undefined && num !== null && num < last.value;
    const lastText = last !== undefined ? formatNumber(last.value, L, { maximumFractionDigits: 3 }) : "";
    return html`
      <label class="field reading-field">
        <span class="field-label">${slot.name}${unit ? ` (${unit})` : ""}</span>
        <input type="text" inputmode="decimal" class="field-input"
          placeholder=${last !== undefined ? t("reading_last", L).replace("{value}", lastText) : ""}
          .value=${this._readingValues[slot.id] ?? ""}
          @input=${(e: Event) => {
            this._readingValues = { ...this._readingValues, [slot.id]: (e.target as HTMLInputElement).value };
          }} />
        ${below ? html`<span class="reading-warn">${t("reading_below_last", L).replace("{value}", lastText)}</span>` : nothing}
      </label>`;
  }

  protected updated(changed: Map<PropertyKey, unknown>): void {
    super.updated(changed);
    // A wrong date has the focus and its own line at its field.
    if (changed.has("_error") && this._error && this._error !== t("date_type_invalid", this.lang)) revealNotice(this.shadowRoot);
  }

  /** Required details the user has not supplied yet (drives Save + markers). */
  private get _missingRequired(): string[] {
    const filled: Record<string, boolean> = {
      notes: this._notes.trim() !== "",
      cost: this._cost.trim() !== "",
      duration: this._duration.trim() !== "",
      photo: this._photos.photos.length > 0,
      // "Who did it" is filled in server-side from the authenticated
      // connection (websocket/tasks_actions.py), so the dialog satisfies it
      // as long as we ARE a logged-in user. Claiming it is always satisfied
      // was how a task requiring "user" ended up unclosable: Save stayed
      // enabled and the backend rejected the completion every time.
      user: !!this.hass?.user,
    };
    return this.requiredFields.filter((f) => !filled[f]);
  }

  /** D#321: the task asks for the result and none is picked yet. */
  private get _resultMissing(): boolean {
    return this.askResult && !this._result;
  }

  /** D#321: passed or failed, asked first: it is what the completion is about. */
  private _renderResult(L: string) {
    if (!this.askResult) return nothing;
    // Entered for a day before the last completion, a result changes nothing
    // now: the server only records it.
    const past = !!this._completedAt && !!this.lastPerformed && this._completedAt.slice(0, 10) < this.lastPerformed.slice(0, 10);
    return html`
      <div class="feedback-section result-section">
        <span class="feedback-label" id="result-question">${t("result_question", L)}<span class="req-mark" aria-hidden="true">*</span></span>
        <div class="feedback-buttons" role="group" aria-labelledby="result-question">
          ${COMPLETION_RESULTS.map((result) => html`
            <button
              type="button"
              class="feedback-btn result-btn result-${result} ${this._result === result ? "selected" : ""}"
              aria-pressed=${this._result === result ? "true" : "false"}
              @click=${() => { this._result = result; this._error = ""; }}
            ><ha-icon .icon=${RESULT_ICONS[result]}></ha-icon>${t(RESULT_LABELS[result], L)}</button>
          `)}
        </div>
        ${this.failedOutcome && !past ? html`<div class="result-note">${failedOutcomeText(this.failedOutcome, L, this._completedAt?.slice(0, 10))}</div>` : nothing}
      </div>
    `;
  }

  /** Does the task demand this detail? Its label then drops "(optional)" —
   *  "Notes (optional) *" contradicted itself. */
  private _demands(field: string): boolean {
    return this.requiredFields.includes(field);
  }

  /** Marker appended to a required field's label. */
  private _req(field: string) {
    return this._demands(field) ? html`<span class="req-mark" aria-hidden="true">*</span>` : nothing;
  }

  /** What the purchase adds to the stock, in the part's unit: the amount,
   *  times the package for a part bought in packages. Null while the amount
   *  is none. The Bought form says the same. */
  private _restockAdds(): number | null {
    if (this.restockDefault === null) return null;
    const qty = parseFloat(this._restockQty.replace(",", "."));
    if (!Number.isFinite(qty) || qty <= 0) return null;
    return Math.round(qty * (this.restockPackageSize ?? 1) * 1e6) / 1e6;
  }

  /** A buy task's price: restock qty (packages) × the part's price per
   *  package. Null without a price. */
  private _purchaseSuggestion(): number | null {
    if (this.restockDefault === null) return null;
    const qty = parseFloat(this._restockQty);
    if (this.restockUnitCost == null || !Number.isFinite(qty) || qty <= 0) return null;
    return round2(this.restockUnitCost * qty);
  }

  /** #104: the value of the SELECTED parts used (qty × each part's price per
   *  unit — a package price spread over its contents, #98). Follows the live
   *  selection. Null when no selected part carries a price. */
  /** The value of the ticked parts, split by when each counts (#222): the
   *  ones that count when used are booked with this completion, the others
   *  were counted when bought. null where nothing is priced. */
  private _partsValues(): { booked: number | null; info: number | null } {
    const out: { booked: number | null; info: number | null } = { booked: null, info: null };
    if (this.restockDefault !== null || !this.parts.length) return out;
    for (const link of Object.values(this._usedParts)) {
      const def = this.parts.find(
        (pt) => partLinkKey({ part_id: pt.id, entry_id: pt.entry_id }) === partLinkKey(link),
      );
      const price = unitPrice(def);
      if (price === null) continue;
      const side = partCostMode(def, this.partsCostMode) === "use" ? "booked" : "info";
      out[side] = (out[side] ?? 0) + price * (link.quantity || 1);
    }
    for (const side of ["booked", "info"] as const) {
      if (out[side] !== null) out[side] = round2(out[side]!);
    }
    return out;
  }

  /** Under the cost field. A buy task gets the one-click price suggestion
   *  (and, when parts count when used, the note that the price becomes the
   *  part's price). A completion that USES parts gets their value as a line
   *  — booked automatically when parts count when used, or named as counted
   *  at purchase. Suggesting it into the cost field (2.53) double-counted a
   *  household that books its purchases (Discussion #104). */
  private _renderCostSuggestion(L: string) {
    const purchase = this._purchaseSuggestion();
    if (this.restockDefault !== null) {
      const hint = this.partsCostMode === "use"
        ? html`<div class="cost-note">${t("cost_purchase_use_hint", L)}</div>`
        : nothing;
      if (this._cost.trim() !== "" || purchase == null || purchase <= 0) return hint;
      const amount = formatCost(purchase, this.currencySymbol, L);
      return html`<button
          type="button"
          class="cost-suggestion"
          @click=${() => (this._cost = String(round2(purchase)))}
        >${t("cost_from_parts", L).replace("{amount}", amount)}</button>${hint}`;
    }
    const { booked, info } = this._partsValues();
    const line = (value: number | null, key: string) =>
      value != null && value > 0
        ? html`<div class="cost-note">${t(key, L).replace("{amount}", formatCost(value, this.currencySymbol, L))}</div>`
        : nothing;
    return html`${line(booked, "cost_parts_booked")}${line(info, "cost_parts_info")}`;
  }

  private _close(): void {
    this._open = false;
    // Closed while the completion is on its way: its photos are not orphans
    // yet. Discarded here, they were deleted under the entry that was about
    // to name them. The save's own end attaches them, or discards them when
    // the server refused (review 2026-12-06, H16). Only while they are that
    // save's: the photos of a dialog opened under another task's running
    // save are orphans like any other (M27).
    if (this._saveHoldsPhotos) return;
    this._photos.discardOrphans();
  }

  /** Seed the backdate field with HA's current minute (seconds zeroed) —
   *  the field means HA local time. The browser's minute was refused as
   *  "future" east of HA and stored hours early west of it (next_due a day
   *  early once that crossed midnight). */
  private _pickCompletedAt(): void {
    this._setCompletedAt(`${haNowMinute()}:00`);
  }

  /** The completion moment: picked, changed or cleared. A date the shelf
   *  life gave follows the day of the completion, as it follows the day in
   *  Bought: a receipt from 20 days back was dated today plus the shelf
   *  life, 20 days longer than the rule says. A date from the package stays
   *  (bug review 2026-12-05, U10-5). */
  private _setCompletedAt(value: string): void {
    this._completedAt = value;
    if (!this._restockExpiresAuto) return;
    this._restockExpires = expiryFromShelfLife(value ? value.slice(0, 10) : haToday(), this.restockShelfLife);
  }

  render() {
    if (!this._open) return html``;
    const L = this.lang || langOf(this.hass);
    const error = this._error || this._photos.errorText(L);
    return html`
      <ha-dialog open .headerTitle=${headerTitleProp(`${t("complete_title", L)}${this.taskName}`)} .accessibleLabel=${accessibleLabelProp(`${t("complete_title", L)}${this.taskName}`)} @closed=${this._close}>
        ${dialogTitleSlot(`${t("complete_title", L)}${this.taskName}`)}
        ${this.phaseLabel ? html`<div class="phase-line">${t("phase_current", L)}: ${this.phaseLabel}</div>` : nothing}
        ${this.requireTagScan && !this.viaTagScan ? html`<div class="scan-required-note">${t("require_tag_scan_hint", L)}</div>` : nothing}
        <div class="content">
          ${error ? notice("error", error) : nothing}
          ${this._renderResult(L)}
          ${this.checklist.length > 0 ? html`
            <div class="checklist-section">
              <label class="checklist-label">${t("checklist", L)}</label>
              ${this.checklist.map((item, idx) => html`
                ${checkField({ cls: "checklist-item", checked: !!this._checklistState[String(idx)], onChange: () => this._toggleCheck(idx) }, html`<span>${item}</span>`)}
              `)}
            </div>
          ` : nothing}
          ${this.readings.length > 0
            ? html`<div class="readings-block">
                <span class="field-label">${t("readings_section", L)}</span>
                ${this.readings.map((slot) => this._renderReadingField(slot, L))}
              </div>`
            : this.taskType === "reading" || this.readingUnit
            ? html`
              <label class="field">
                <span class="field-label">${t("reading_value_label", L)}${this.readingUnit ? ` (${this.readingUnit})` : ""}</span>
                <input type="number" step="any" class="field-input"
                  .value=${typed(this._readingValue)}
                  @input=${(e: Event) => (this._readingValue = (e.target as HTMLInputElement).value)} />
              </label>`
            : nothing}
          ${this.parts.length
            ? html`<div class="used-parts">
                <span class="field-label">${t("complete_parts_used", L)}</span>
                ${this.parts.map((pt) => {
                  const key = partLinkKey({ part_id: pt.id, entry_id: pt.entry_id });
                  const link = this._usedParts[key];
                  const checked = link !== undefined;
                  const base: TaskPartLink = pt.entry_id
                    ? { part_id: pt.id, quantity: 1, entry_id: pt.entry_id }
                    : { part_id: pt.id, quantity: 1 };
                  const over = checked && typeof pt.stock === "number" && link.quantity > pt.stock;
                  return html`<div class="used-part-row">
                    ${checkField({ cls: "used-part-check", checked: checked, onChange: (e: Event) => {
                          const next = { ...this._usedParts };
                          if ((e.target as HTMLInputElement).checked) next[key] = next[key] || base;
                          else {
                            delete next[key];
                            const text = { ...this._usedQtyText };
                            delete text[key];
                            this._usedQtyText = text;
                          }
                          this._usedParts = next;
                        } }, html`<span
                        >${pt.name}${pt.owner_name
                          ? html`<span class="used-part-owner"> (${pt.owner_name})</span>`
                          : nothing}${pt.stock !== null && pt.stock !== undefined ? ` (${formatQty(pt.stock, pt.unit, L)})` : ""}</span
                      >`)}
                    ${checked
                      ? html`<input class="used-part-qty" type="number" min=${USED_QTY_RANGE[0]} max=${USED_QTY_RANGE[1]} step="0.01"
                          .value=${typed(this._usedQtyText[key] ?? String(link.quantity))}
                          @input=${(e: Event) => {
                            const raw = (e.target as HTMLInputElement).value;
                            this._usedQtyText = { ...this._usedQtyText, [key]: raw };
                            // A valid entry also feeds the live cost suggestion;
                            // an empty / partial one leaves the last number
                            // alone and is judged on save.
                            const v = parseFloat(raw.replace(",", "."));
                            if (Number.isFinite(v) && v >= USED_QTY_RANGE[0]) {
                              this._usedParts = { ...this._usedParts, [key]: { ...base, quantity: v } };
                            }
                          }} />`
                      : nothing}
                  </div>${over
                    ? html`<div class="over-stock" role="status">${t("part_over_stock", L).replace("{qty}", formatQty(pt.stock!, pt.unit, L))}</div>`
                    : nothing}`;
                })}
              </div>`
            : this.consumesInfo.length
              ? html`<div class="consumes-hint">
                  ${this.consumesInfo.map((line) => html`<div>${line}</div>`)}
                </div>`
              : nothing}
          ${this.restockDefault !== null
            ? html`
              <label class="field">
                <span class="field-label">${t("restock_quantity_label", L)}${this.restockPackage ? ` (× ${this.restockPackage})` : ""}</span>
                <input type="number" step="0.01" min=${RESTOCK_QTY_RANGE[0]} max=${RESTOCK_QTY_RANGE[1]} class="field-input"
                  .value=${typed(this._restockQty)}
                  @input=${(e: Event) => (this._restockQty = (e.target as HTMLInputElement).value)} />
                ${this._restockAdds() !== null
                  ? html`<span class="restock-adds">${t("part_bought_adds", L).replace("{qty}", formatQty(this._restockAdds()!, this.restockUnit || undefined, L))}</span>`
                  : nothing}
              </label>
              ${!this.restockDated
                ? nothing
                : this._restockExpiresShown
                ? html`<div class="field restock-expires">
                    <span class="field-label">${t("part_expires", L)}</span>
                    <ms-date-field compact month-end kind="date" clearable .hass=${this.hass} .lang=${L} .value=${this._restockExpires}
                      @value-changed=${(e: CustomEvent) => {
                        this._restockExpires = (e.detail.value as string) || "";
                        this._restockExpiresAuto = false;
                      }}></ms-date-field>
                  </div>`
                : html`<button type="button" class="backdate-pick restock-expires-add" @click=${() => (this._restockExpiresShown = true)}>
                    <ha-icon icon="mdi:timer-sand"></ha-icon>${t("part_expires_add", L)}
                  </button>`}`
            : nothing}
          <!-- Native <input>s rather than <ha-textfield>: when this dialog
               is opened from a Lovelace card via dialog-mount, ha-textfield
               isn't yet registered (HA loads it lazily when its own panels
               need it) so the elements render with zero height and the user
               only sees the title + Cancel/Complete buttons — the original
               bug report. Native inputs always render. -->
          <label class="field">
            <span class="field-label">${this._demands("notes") ? t("notes_label", L) : t("notes_optional", L)}${this._req("notes")}</span>
            <!-- Several lines (#202): what was done, one line each. The
                 history draws Markdown (D#320) and the printouts keep the
                 lines; no hint here, the dialog is short on purpose. -->
            <textarea class="field-input notes-input" rows="3"
              .value=${this._notes}
              @input=${(e: Event) => (this._notes = (e.target as HTMLTextAreaElement).value)}></textarea>
          </label>
          <div class="field">
            <span class="field-label">${this._demands("cost") ? t("cost", L) : t("cost_optional", L)}${this._req("cost")}</span>
            <ms-cost-input .lang=${L} .value=${this._cost}
              @value-changed=${(e: CustomEvent<{ value: string }>) => (this._cost = e.detail.value)}></ms-cost-input>
            ${this._renderCostSuggestion(L)}
          </div>
          <label class="field">
            <span class="field-label">${this._demands("duration") ? t("quick_complete_defaults_duration", L) : t("duration_minutes", L)}${this._req("duration")}</span>
            <input type="number" step="1" min="0" inputmode="numeric" class="field-input"
              .value=${typed(this._duration)}
              @input=${(e: Event) => (this._duration = (e.target as HTMLInputElement).value)} />
          </label>
          <div class="field">
            <span class="field-label">${t("completed_at_optional", L)}</span>
            ${this._completedAt
              ? html`<ms-date-field
                  kind="datetime"
                  clearable
                  .hass=${this.hass}
                  .lang=${L}
                  .value=${this._completedAt}
                  .helper=${haTimeZoneHint(L)}
                  @value-changed=${(e: CustomEvent) => this._setCompletedAt(e.detail.value as string)}
                ></ms-date-field>`
              : html`<button type="button" class="backdate-pick" @click=${this._pickCompletedAt}>
                  <ha-icon icon="mdi:calendar-clock"></ha-icon>${t("completed_at_pick", L)}
                </button>`}
          </div>
          <div class="field">
            <span class="field-label">${this._demands("photo") ? t("completion_photos", L) : t("completion_photos_optional", L)}${this._req("photo")}</span>
            ${this._photos.photos.length > 0
              ? html`<div class="photo-strip">
                  ${this._photos.photos.map((p) => html`
                    <div class="photo-preview">
                      <img src=${p.preview} alt="" />
                      <button type="button" class="photo-remove" @click=${() => this._photos.remove(p.id)}
                        title="${t("remove", L)}">✕</button>
                    </div>`)}
                </div>`
              : nothing}
            ${!this._photos.full
              ? html`<ms-photo-picker .lang=${L} .busy=${this._photos.uploading} .remaining=${this._photos.remaining}
                  @files-picked=${(e: CustomEvent<{ files: File[] }>) => this._photos.addFiles(e.detail.files)}
                ></ms-photo-picker>`
              : html`<div class="photo-limit">${t("photos_limit", L).replace("{max}", String(this._photos.max))}</div>`}
          </div>
          ${this._renderDoneBy(L)}
          ${this.adaptiveEnabled ? html`
            <div class="feedback-section">
              <label class="feedback-label">${t("was_maintenance_needed", L)}</label>
              <div class="feedback-buttons">
                <button
                  class="feedback-btn ${this._feedback === "needed" ? "selected" : ""}"
                  @click=${() => this._setFeedback("needed")}
                >${t("feedback_needed", L)}</button>
                <button
                  class="feedback-btn ${this._feedback === "not_needed" ? "selected" : ""}"
                  @click=${() => this._setFeedback("not_needed")}
                >${t("feedback_not_needed", L)}</button>
                <button
                  class="feedback-btn ${this._feedback === "not_sure" ? "selected" : ""}"
                  @click=${() => this._setFeedback("not_sure")}
                >${t("feedback_not_sure", L)}</button>
              </div>
            </div>
          ` : nothing}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${t("cancel", L)}
          </ha-button>
          <ha-button
            appearance="accent"
            variant="success"
            @click=${this._complete}
            .disabled=${this._loading || this._photos.uploading || this._missingRequired.length > 0 || this._resultMissing}
            title=${this._photos.uploading
              ? t("uploading", L)
              : this._missingRequired.length
              ? this._missingRequired.map((f) => t("err_required", L).replace("{field}", t(REQUIRED_COMPLETION_LABELS[f] ?? f, L))).join(" · ")
              : this._resultMissing
              ? t("result_required", L)
              : ""}
          >
            ${this._loading ? t("completing", L) : t("complete", L)}
          </ha-button>
        </div>
      </ha-dialog>
    `;
  }

  static styles = [nativeFieldStyles, photoPickerStyles, personStyles, css`
    .req-mark {
      color: var(--error-color, #f44336);
      margin-left: 2px;
      font-weight: 600;
    }
    .notes-input { resize: vertical; line-height: 1.4; }
    /* #104: one-click cost suggestion from parts — quiet link-style chip. */
    .cost-note {
      font-size: 12px;
      color: var(--secondary-text-color);
      margin-top: 4px;
      line-height: 1.4;
    }
    .cost-suggestion {
      align-self: flex-start;
      margin-top: 4px;
      padding: 0;
      border: none;
      background: none;
      color: var(--primary-color);
      font-size: 12.5px;
      cursor: pointer;
      text-decoration: underline dotted;
      text-underline-offset: 2px;
    }
    .scan-required-note {
      margin: -4px 0 12px;
      padding: 8px 10px;
      border-radius: var(--ha-border-radius-md, 8px);
      background: rgba(255, 152, 0, 0.12);
      color: var(--primary-text-color);
      font-size: 13px;
    }
    .phase-line {
      margin-top: -8px;
      padding-bottom: 12px;
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .content {
      display: flex;
      flex-direction: column;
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
    .consumes-hint {
      font-size: 13px;
      color: var(--secondary-text-color);
      border-left: 3px solid var(--primary-color);
      padding: 4px 8px;
      margin: 4px 0 8px;
    }
    /* #99: editable per-completion parts selection */
    .used-parts { margin: 4px 0 8px; display: flex; flex-direction: column; gap: 4px; }
    .used-part-row { display: flex; align-items: center; gap: 8px; }
    /* More than the stock holds may be right (a part nobody booked in): said,
       not refused. Under the amount, at its right edge. */
    .over-stock { font-size: 12px; line-height: 1.4; text-align: end; color: color-mix(in srgb, var(--warning-color, #ff9800) 55%, var(--primary-text-color, #212121)); }
    /* #216 consistency pass: the checklist rows' look (14 px, 18 px box). */
    .used-part-check {
      display: flex; align-items: center; gap: 8px; flex: 1;
      font-size: 14px; cursor: pointer;
    }
    .used-part-check input { width: 18px; height: 18px; cursor: pointer; }
    /* #111: whose stock this row draws on. Muted but never omitted — an
       unlabelled foreign pool is indistinguishable from an own part. */
    .used-part-owner { color: var(--secondary-text-color); }
    .used-part-qty {
      width: 76px; padding: 6px 8px; border-radius: var(--ha-border-radius-md, 8px); font: inherit; font-size: 14px;
      border: 1px solid var(--divider-color);
      background: var(--secondary-background-color, rgba(0,0,0,0.06));
      color: var(--primary-text-color);
    }
    .error {
      color: var(--error-color, #f44336);
      font-size: 13px;
    }
    /* .field/.field-label/.field-input come from nativeFieldStyles */
    /* the buy task's fields: what the amount adds, and the date on the
       package filled like the fields around it */
    .restock-adds {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .restock-expires ms-date-field {
      --ms-field-bg: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
      --ms-field-height: 34px;
      max-width: 240px;
    }
    /* #161 phase 2: the per-slot reading fields */
    .readings-block { display: flex; flex-direction: column; gap: 8px; }
    .readings-block > .field-label { margin-bottom: -4px; }
    .reading-warn {
      font-size: 12px;
      color: var(--warning-color, #ff9800);
    }
    /* .photo-pick / .photo-pickers / .photo-android-hint come from photoPickerStyles */
    /* #163: the backdate moment starts EMPTY (= now); the button seeds the
       HA date+time picker with the current minute instead of the picker's
       own 00:00 default, so a backdated completion never lands at midnight
       by accident. */
    .backdate-pick {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border: 1px dashed var(--divider-color);
      border-radius: 8px;
      background: transparent;
      cursor: pointer;
      font: inherit;
      font-size: 13px;
      color: var(--secondary-text-color);
      width: fit-content;
      --mdc-icon-size: 18px;
    }
    .backdate-pick:hover { border-color: var(--primary-color); }
    /* #161: several photos per completion — tiles wrap into a strip,
       the two pickers (camera / gallery) sit underneath while there is
       room left under the cap. */
    .photo-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin: 8px 0; /* room for the remove badges above the tiles */
    }
    .photo-limit {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .photo-preview {
      position: relative;
      width: fit-content;
    }
    /* Uniform tiles: a tiny or portrait shot must not collapse the strip. */
    .photo-preview img {
      width: 96px;
      height: 96px;
      object-fit: cover;
      border-radius: 8px;
      display: block;
      background: var(--secondary-background-color, rgba(0,0,0,0.06));
    }
    .photo-remove {
      position: absolute;
      top: -8px;
      right: -8px;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: none;
      background: var(--error-color, #db4437);
      color: #fff;
      cursor: pointer;
      font-size: 12px;
      line-height: 1;
    }
    .checklist-section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px 0;
      border-bottom: 1px solid var(--divider-color);
      margin-bottom: 4px;
    }
    /* The field label of every dialog (12 px, 500, secondary). */
    .checklist-label {
      font-weight: 500;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .checklist-item {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      padding: 4px 0;
      font-size: 14px;
    }
    .checklist-item input[type="checkbox"] {
      width: 18px;
      height: 18px;
      cursor: pointer;
    }
    .feedback-section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px 0;
      border-top: 1px solid var(--divider-color);
    }
    /* #293: who did it, on a rotation */
    .done-by {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px 0;
      border-top: 1px solid var(--divider-color);
    }
    .done-by-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .done-by-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      padding: 4px 12px 4px 6px;
      border: 1px solid var(--divider-color);
      border-radius: 18px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .done-by-chip:hover:not(.selected):not(:disabled) {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .done-by-chip.selected {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      border-color: var(--primary-color);
    }
    .done-by-chip:disabled {
      cursor: default;
      opacity: 0.6;
    }
    .done-by-chip .person-avatar {
      width: 24px;
      height: 24px;
      font-size: 11px;
    }
    .done-by-chip .pending-avatar {
      background: var(--divider-color);
    }
    .done-by-name {
      max-width: 14ch;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .done-by-turn {
      font-size: 11px;
      opacity: 0.75;
      padding-left: 2px;
    }
    .done-by-turn::before {
      content: "\u00b7 ";
    }
    .keep-turn {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      font-size: 14px;
    }
    .keep-turn input[type="checkbox"] {
      width: 18px;
      height: 18px;
      cursor: pointer;
    }
    .feedback-label {
      font-weight: 500;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .feedback-buttons {
      display: flex;
      gap: 8px;
    }
    .feedback-btn {
      flex: 1;
      padding: 8px 12px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 13px;
      cursor: pointer;
      text-align: center;
      transition: all 0.2s;
    }
    .feedback-btn:hover {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .feedback-btn.selected {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      border-color: var(--primary-color);
    }
    /* D#321: passed or failed, the first thing the dialog asks. */
    .result-section {
      border-top: none;
      padding-top: 0;
    }
    .result-section .feedback-label {
      font-size: 14px;
      color: var(--primary-text-color);
    }
    .result-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 44px;
      font-size: 14px;
      font-weight: 500;
    }
    .result-btn ha-icon { --mdc-icon-size: 20px; }
    .result-btn.result-passed ha-icon { color: var(--success-color, #4caf50); }
    .result-btn.result-failed ha-icon { color: var(--error-color, #f44336); }
    .result-btn.selected.result-passed {
      background: var(--success-color, #4caf50);
      border-color: var(--success-color, #4caf50);
    }
    .result-btn.selected.result-failed {
      background: var(--error-color, #f44336);
      border-color: var(--error-color, #f44336);
    }
    .result-btn.selected ha-icon { color: inherit; }
    .result-note {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
  `];
}

// Safe registration — avoids duplicate define when both panel and card load
if (!customElements.get("maintenance-complete-dialog")) {
  customElements.define("maintenance-complete-dialog", MaintenanceCompleteDialog);
}
