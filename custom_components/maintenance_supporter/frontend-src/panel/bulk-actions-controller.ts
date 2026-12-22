/** Multi-select and its actions: the task list's selection (v2.15) and
 * the All objects view's (#188), the one loop both run their actions
 * through, and the two selection bars. */

import { html, nothing } from "lit";
import { countText, t } from "../styles";
import { menuIsHa, renderHaMenu, renderPopupMenu, type MenuEntry } from "../helpers/menu";
import type { MaintenanceObjectResponse, TaskRow } from "../types";
import type { MaintenanceConfirmDialog } from "../components/confirm-dialog";
import type { BulkChanges, BulkMode, MaintenanceBulkEditDialog } from "../components/bulk-edit-dialog";
import { bulkResultMessage, codedFailures, runWs, runWsEach, type WsEachFailure } from "../helpers/ws-run";
import { completesItself } from "../helpers/completes-itself";
import { checkField } from "../helpers/check-field";
import { reactiveState } from "../helpers/controller-state";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this controller reads and calls on the panel. */
export type BulkActionsHost = Pick<
  MaintenanceSupporterPanel,
  | "hass" | "requestUpdate" | "shadowRoot" | "_actionLoading" | "_getObject" | "_lang" | "_loadData" | "_objects"
  | "_showToast" | "_showUndoToast" | "_ui" | "_userService"
>;

export class BulkActionsController {
  // v2.15.0: bulk selection on the dashboard task list (multi-select +
  // complete/archive). Keys are `${entry_id}:${task_id}`.
  mode = false;
  selected = new Set<string>();
  /** #188: multi-select in the All-objects view (delete / archive many at once). */
  objMode = false;
  objSelected = new Set<string>();
  /** #188: the task selection bar's overflow menu (Move to another object…). */
  menuOpen = false;

  constructor(private readonly host: BulkActionsHost) {
    reactiveState(this, host, "bulk", ["mode", "selected", "objMode", "objSelected", "menuOpen"]);
  }

  key(row: TaskRow): string {
    return `${row.entry_id}:${row.task_id}`;
  }

  /** The ticked ones of what the list shows. A tick outlives its row (a
   *  search or a filter hides it, it was deleted elsewhere): what the bar
   *  counts and its buttons change is only what is on screen. */
  private _ticked(rows: TaskRow[]): TaskRow[] {
    return rows.filter((r) => this.selected.has(this.key(r)));
  }

  private _tickedObjs(objs: MaintenanceObjectResponse[]): string[] {
    return objs.map((o) => o.entry_id).filter((id) => this.objSelected.has(id));
  }

  toggleMode(): void {
    this.mode = !this.mode;
    this.menuOpen = false;
    if (!this.mode) this.selected = new Set();
  }

  toggleRow(row: TaskRow): void {
    const key = this.key(row);
    const next = new Set(this.selected);
    if (next.has(key)) next.delete(key); else next.add(key);
    this.selected = next;
  }

  selectAll(rows: TaskRow[]): void {
    const keys = rows.map((r) => this.key(r));
    const allSelected = keys.every((k) => this.selected.has(k));
    this.selected = allSelected ? new Set() : new Set(keys);
  }

  /** THE bulk loop of both selection modes (task rows, objects): one WS call
   *  per item (helpers/ws-run runWsEach — the endpoints are per item), ONE
   *  refresh at the end, and one toast with the successful count plus how
   *  many failed and why. The task and the object loop were identical
   *  copies that swallowed every reason (DRY audit 2026-09-26). The undo
   *  receives the items that went through. */
  private async _runItems<K>(
    items: K[],
    build: (item: K) => Record<string, unknown>,
    doneMsg: (n: number) => string,
    endSelection: () => void,
    undo?: (done: K[]) => void,
  ): Promise<void> {
    if (items.length === 0) return;
    this.host._actionLoading = true;
    const { done, failed } = await runWsEach(this.host, items, build);
    this.host._actionLoading = false;
    endSelection();
    await this.host._loadData();
    const msg = bulkResultMessage(doneMsg(done.length), failed, this.host._lang);
    if (undo && done.length > 0) this.host._showUndoToast(msg, () => undo(done));
    else this.host._showToast(msg);
  }

  /** One WS message per selected task row. */
  private _run(
    rows: TaskRow[],
    build: (row: TaskRow) => Record<string, unknown>,
    doneMsg: (n: number) => string,
    undo?: (done: TaskRow[]) => void,
  ): Promise<void> {
    return this._runItems(
      this._ticked(rows),
      build,
      doneMsg,
      () => {
        this.selected = new Set();
        this.mode = false;
      },
      undo,
    );
  }

  /** #188: move every selected task to one object (the single-task move's
   *  prompt, then task/move per row; rows already there are skipped). */
  async move(rows: TaskRow[]): Promise<void> {
    const targets = this.host._objects
      .filter((o) => !o.object.archived_at)
      .sort((a, b) => (a.object.name || "").localeCompare(b.object.name || ""));
    if (!targets.length || this._ticked(rows).length === 0) return;
    const dlg = this.host.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const result = await dlg?.prompt({
      title: t("move_task_title", this.host._lang),
      message: t("bulk_move_message", this.host._lang),
      confirmText: t("move_task_title", this.host._lang),
      inputLabel: t("move_task_target", this.host._lang),
      inputValue: targets[0].entry_id,
      options: targets.map((o) => ({ value: o.entry_id, label: o.object.name || o.entry_id })),
    });
    if (!result?.confirmed || !result.value) return;
    const target = result.value;
    await this._run(
      rows.filter((r) => r.entry_id !== target),
      (row) => ({ type: "maintenance_supporter/task/move", entry_id: row.entry_id, task_id: row.task_id, target_entry_id: target }),
      (n) => countText("bulk_moved", "bulk_moved_one", n, this.host._lang),
    );
  }

  // ── #188: bulk select in the All-objects view ──────────────────────────
  toggleObjMode(): void {
    this.objMode = !this.objMode;
    if (!this.objMode) this.objSelected = new Set();
  }

  toggleObj(entryId: string): void {
    const next = new Set(this.objSelected);
    if (next.has(entryId)) next.delete(entryId);
    else next.add(entryId);
    this.objSelected = next;
  }

  objSelectAll(objs: MaintenanceObjectResponse[]): void {
    const ids = objs.map((o) => o.entry_id);
    const all = ids.length > 0 && ids.every((id) => this.objSelected.has(id));
    this.objSelected = all ? new Set() : new Set(ids);
  }

  /** One WS call per selected object, sequentially (config entries are
   *  removed one at a time on the backend). */
  private _runObj(
    ids: string[],
    type: string,
    doneMsg: (n: number) => string,
    undo?: (ids: string[]) => Promise<void>,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    return this._runItems(
      ids,
      (id) => ({ type, entry_id: id, ...extra }),
      doneMsg,
      () => {
        this.objSelected = new Set();
        this.objMode = false;
      },
      undo ? (done) => { void undo(done); } : undefined,
    );
  }

  async objDelete(objs: MaintenanceObjectResponse[]): Promise<void> {
    const ids = this._tickedObjs(objs);
    const n = ids.length;
    if (n === 0) return;
    const dlg = this.host.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const ok = await dlg?.confirm({
      title: t("delete", this.host._lang),
      message: countText("bulk_delete_objects_confirm", "bulk_delete_objects_confirm_one", n, this.host._lang),
      confirmText: t("delete", this.host._lang),
      danger: true,
    });
    if (!ok) return;
    await this._runObj(ids, "maintenance_supporter/object/delete", (k) => countText("bulk_objects_deleted", "bulk_objects_deleted_one", k, this.host._lang));
  }

  /** D#199: one Home Assistant area for every selected object (after a big
   *  template import, the step that otherwise takes one dialog per object). */
  async objArea(objs: MaintenanceObjectResponse[]): Promise<void> {
    const ids = this._tickedObjs(objs);
    if (ids.length === 0) return;
    const areas = Object.values(this.host.hass?.areas || {}).sort((a, b) => a.name.localeCompare(b.name));
    const dlg = this.host.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const result = await dlg?.prompt({
      title: t("area", this.host._lang),
      message: t("bulk_n_selected", this.host._lang).replace("{n}", String(ids.length)),
      confirmText: t("save", this.host._lang),
      inputLabel: t("area", this.host._lang),
      inputValue: "",
      options: [{ value: "", label: t("no_area", this.host._lang) }, ...areas.map((a) => ({ value: a.area_id, label: a.name }))],
    });
    if (!result?.confirmed) return;
    const before = new Map(ids.map((id) => [id, this.host._getObject(id)?.object.area_id ?? null]));
    void this._runObj(
      ids,
      "maintenance_supporter/object/update",
      (n) => countText("bulk_objects_area", "bulk_objects_area_one", n, this.host._lang),
      async (done) => {
        for (const id of done) {
          try {
            await this.host.hass.connection.sendMessagePromise({
              type: "maintenance_supporter/object/update", entry_id: id, area_id: before.get(id) ?? null,
            });
          } catch { /* best effort */ }
        }
        await this.host._loadData();
      },
      { area_id: result.value || null },
    );
  }

  objArchive(objs: MaintenanceObjectResponse[]): void {
    void this._runObj(
      this._tickedObjs(objs),
      "maintenance_supporter/object/archive",
      (k) => countText("bulk_objects_archived", "bulk_objects_archived_one", k, this.host._lang),
      async (ids) => {
        for (const id of ids) {
          try {
            await this.host.hass.connection.sendMessagePromise({ type: "maintenance_supporter/object/unarchive", entry_id: id, undo: true });
          } catch { /* best effort */ }
        }
        await this.host._loadData();
      },
    );
  }

  renderObjBar(objs: MaintenanceObjectResponse[], L: string) {
    const n = this._tickedObjs(objs).length;
    const allSelected = objs.length > 0 && objs.every((o) => this.objSelected.has(o.entry_id));
    return html`
      <div class="bulk-bar obj-bulk-bar">
        ${checkField({ cls: "bulk-selectall", checked: allSelected, onChange: () => this.objSelectAll(objs) }, html`${t("bulk_select_all", L)}`)}
        <span class="bulk-count">${t("bulk_n_selected", L).replace("{n}", String(n))}</span>
        <span class="bulk-actions">
          <ha-button appearance="plain" class="obj-bulk-area" .disabled=${n === 0 || this.host._actionLoading} @click=${() => void this.objArea(objs)}>
            <ha-icon icon="mdi:floor-plan"></ha-icon> ${t("area", L)}…
          </ha-button>
          <ha-button appearance="plain" class="obj-bulk-archive" .disabled=${n === 0 || this.host._actionLoading} @click=${() => this.objArchive(objs)}>
            <ha-icon icon="mdi:archive-outline"></ha-icon> ${t("archive", L)}
          </ha-button>
          <ha-button appearance="filled" variant="danger" class="obj-bulk-delete" .disabled=${n === 0 || this.host._actionLoading} @click=${() => this.objDelete(objs)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon> ${t("delete", L)}
          </ha-button>
        </span>
      </div>
    `;
  }

  /** Complete every ticked row, with one Undo for all of them: the rows
   *  share a mark the server keeps them together by (task/complete's
   *  `batch`). A task its sensor completes has no Complete in its row
   *  (D#250, helpers/completes-itself); ticked with the others (Select
   *  all) it was completed all the same, and the toast offered no Undo
   *  while bulk labels and a single Complete did (browser walkthrough
   *  2026-12-13). It is left out now, and the toast says how many were. */
  complete(rows: TaskRow[]): void {
    const L = this.host._lang;
    const ticked = this._ticked(rows);
    const own = ticked.filter((r) => completesItself(r)).length;
    const left = own ? t("bulk_left_self", L).replace("{n}", String(own)) : "";
    if (own && own === ticked.length) {
      this.host._showToast(left);
      return;
    }
    const batch = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    void this._run(
      rows.filter((r) => !completesItself(r)),
      (row) => ({ type: "maintenance_supporter/task/complete", entry_id: row.entry_id, task_id: row.task_id, batch }),
      (n) => {
        const done = countText("bulk_completed", "bulk_completed_one", n, L);
        return left ? `${done} · ${left}` : done;
      },
      (done) => void this._undoCompleted(done, batch),
    );
  }

  /** Take a bulk Complete back: newest first, so a part two rows drew on
   *  goes back in the order it went out (the server refuses to overwrite a
   *  later change). One toast: how many came back, how many did not and
   *  why, and that a completion action already ran. */
  private async _undoCompleted(done: TaskRow[], batch: string): Promise<void> {
    const L = this.host._lang;
    const failed: Array<WsEachFailure<TaskRow>> = [];
    let back = 0;
    let actionRan = false;
    this.host._actionLoading = true;
    for (const row of [...done].reverse()) {
      let message = "";
      const res = await runWs<{ action_ran?: boolean } | null>(
        this.host,
        { type: "maintenance_supporter/task/undo", entry_id: row.entry_id, task_id: row.task_id, batch },
        { onError: (m) => { message = m; } },
      );
      if (res === undefined) failed.push({ item: row, message });
      else {
        back += 1;
        if (res?.action_ran) actionRan = true;
      }
    }
    this.host._actionLoading = false;
    await this.host._loadData();
    const msg = t(actionRan ? "bulk_undone_action_ran" : "bulk_undone", L).replace("{n}", String(back));
    this.host._showToast(bulkResultMessage(msg, failed, L));
  }

  archive(rows: TaskRow[]): void {
    void this._run(
      rows,
      (row) => ({ type: "maintenance_supporter/task/archive", entry_id: row.entry_id, task_id: row.task_id }),
      (n) => countText("bulk_archived", "bulk_archived_one", n, this.host._lang),
      // The undo unarchives exactly the rows that were archived, keeping
      // their dates (undo: no fresh cycle).
      async (done) => {
        for (const k of done) {
          try {
            await this.host.hass.connection.sendMessagePromise({
              type: "maintenance_supporter/task/unarchive", entry_id: k.entry_id, task_id: k.task_id, undo: true,
            });
          } catch { /* best effort */ }
        }
        await this.host._loadData();
      },
    );
  }

  /** D#199: one change — assignment, labels or settings — to every selected
   *  task. tasks/update_many writes and reloads each object once (looping
   *  task/update reloaded an object once per task) and answers with the
   *  replaced values, which become the undo. */
  async edit(mode: BulkMode, rows: TaskRow[]): Promise<void> {
    const selected = this._ticked(rows);
    if (selected.length === 0) return;
    const dlg = await this.host._ui<MaintenanceBulkEditDialog>("maintenance-bulk-edit-dialog");
    const users = this.host._userService ? await this.host._userService.getUsers() : [];
    const changes = await dlg?.open(mode, selected, users);
    if (!changes) return;
    await this._sendUpdate(selected.map((r) => ({ entry_id: r.entry_id, task_id: r.task_id })), changes);
  }

  private async _sendUpdate(
    items: Array<{ entry_id: string; task_id: string; changes?: BulkChanges }>,
    changes: BulkChanges | null,
  ): Promise<void> {
    const res = await runWs<{
      updated: unknown[];
      failed: Array<{ entry_id: string; task_id: string; code: string }>;
      previous: Array<{ entry_id: string; task_id: string; changes: BulkChanges }>;
    }>(this.host, { type: "maintenance_supporter/tasks/update_many", items, ...(changes ? { changes } : {}) }, {
      busy: (b) => { this.host._actionLoading = b; },
      onError: (m) => this.host._showToast(m),
    });
    if (!res) return;
    const isUndo = changes === null;
    if (!isUndo) {
      this.selected = new Set();
      this.mode = false;
    }
    await this.host._loadData();
    const failed = codedFailures(res.failed, this.host._lang);
    const msg = bulkResultMessage(countText("bulk_updated", "bulk_updated_one", res.updated.length, this.host._lang), failed, this.host._lang);
    if (!isUndo && res.previous.length > 0) {
      this.host._showUndoToast(msg, () => void this._sendUpdate(res.previous, null));
    } else {
      this.host._showToast(msg);
    }
  }

  /** Pause every selected task that runs (one date for all, optional). */
  async pause(rows: TaskRow[]): Promise<void> {
    const running = this._ticked(rows).filter((r) => r.status !== "paused");
    if (running.length === 0) return;
    const dlg = this.host.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
    const result = await dlg?.prompt({
      title: t("pause_task", this.host._lang),
      message: t("pause_task_prompt", this.host._lang),
      confirmText: t("pause_task", this.host._lang),
      inputLabel: t("pause_until_label", this.host._lang),
      inputType: "date",
    });
    if (!result?.confirmed) return;
    void this._run(
      running,
      (row) => ({
        type: "maintenance_supporter/task/pause", entry_id: row.entry_id, task_id: row.task_id,
        ...(result.value ? { until: result.value } : {}),
      }),
      (n) => countText("bulk_paused", "bulk_paused_one", n, this.host._lang),
      async (done) => {
        for (const k of done) {
          try {
            await this.host.hass.connection.sendMessagePromise({
              type: "maintenance_supporter/task/resume", entry_id: k.entry_id, task_id: k.task_id, undo: true,
            });
          } catch { /* best effort */ }
        }
        await this.host._loadData();
      },
    );
  }

  /** Resume every selected paused task — each starts a fresh cycle. */
  resume(rows: TaskRow[]): void {
    void this._run(
      rows.filter((r) => r.status === "paused"),
      (row) => ({ type: "maintenance_supporter/task/resume", entry_id: row.entry_id, task_id: row.task_id }),
      (n) => countText("bulk_resumed", "bulk_resumed_one", n, this.host._lang),
    );
  }

  renderBar(rows: TaskRow[], L: string) {
    const n = this._ticked(rows).length;
    const allSelected = rows.length > 0 && rows.every((r) => this.selected.has(this.key(r)));
    return html`
      <div class="bulk-bar">
        ${checkField({ cls: "bulk-selectall", checked: allSelected, onChange: () => this.selectAll(rows) }, html`${t("bulk_select_all", L)}`)}
        <span class="bulk-count">${t("bulk_n_selected", L).replace("{n}", String(n))}</span>
        <span class="bulk-actions">
          <ha-button appearance="filled" .disabled=${n === 0 || this.host._actionLoading}
            @click=${() => this.complete(rows)}>
            <ha-icon icon="mdi:check"></ha-icon> ${t("complete", L)}
          </ha-button>
          <ha-button appearance="plain" .disabled=${n === 0 || this.host._actionLoading}
            @click=${() => this.archive(rows)}>
            <ha-icon icon="mdi:archive-outline"></ha-icon> ${t("archive", L)}
          </ha-button>
          <span class="bulk-more-wrapper">
            ${(() => {
              const entries: MenuEntry[] = [
                { label: t("move_task", L), cls: "bulk-move", action: () => void this.move(rows) },
                { label: `${t("bulk_assign", L)}…`, cls: "bulk-assign", action: () => void this.edit("assign", rows) },
                { label: `${t("labels", L)}…`, cls: "bulk-labels", action: () => void this.edit("labels", rows) },
                { label: `${t("edit", L)}…`, cls: "bulk-edit", action: () => void this.edit("edit", rows) },
                { label: `${t("pause_task", L)}…`, cls: "bulk-pause", action: () => void this.pause(rows) },
                { label: t("resume_task", L), cls: "bulk-resume", action: () => this.resume(rows) },
              ];
              const disabled = n === 0 || this.host._actionLoading;
              return menuIsHa()
                ? renderHaMenu(html`<ha-button slot="trigger" appearance="plain" class="bulk-more" title=${t("more_actions", L)} aria-label=${t("more_actions", L)} .disabled=${disabled}>
                    <ha-icon icon="mdi:dots-vertical"></ha-icon>
                  </ha-button>`, entries)
                : html`<ha-button appearance="plain" class="bulk-more" title=${t("more_actions", L)} aria-label=${t("more_actions", L)} .disabled=${disabled}
                    @click=${(e: Event) => { e.stopPropagation(); this.menuOpen = !this.menuOpen; }}>
                    <ha-icon icon="mdi:dots-vertical"></ha-icon>
                  </ha-button>
                  ${this.menuOpen ? renderPopupMenu(entries, () => { this.menuOpen = false; }) : nothing}`;
            })()}
          </span>
        </span>
      </div>
    `;
  }
}
