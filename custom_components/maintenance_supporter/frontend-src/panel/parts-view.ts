/** The All parts page (#130): the instance-wide parts table, its find
 * field for a name or a barcode (#294), the Use and Bought forms and the
 * CSV export. */

import { html, nothing } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { t, formatCost, formatQty } from "../styles";
import { downloadTextFile } from "../helpers/download";
import { haToday } from "../helpers/ha-time";
import { partCostMode } from "../helpers/parts-cost";
import type { PartFormKind, PartFormOpenDetail } from "../components/ms-part-purchase";
import type { OpenPartForm } from "../components/parts-list";
import { cleanGtin, searchParts, type PartSearch } from "../helpers/part-codes";
import { renderExpiryChip } from "../helpers/part-expiry";
import { runWs } from "../helpers/ws-run";
import type { PartsOverviewRow } from "./types";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";
import { clickOnActivationKey } from "../helpers/keyboard";

/** What this module reads and calls on the panel. */
export type PartsViewHost = Pick<
  MaintenanceSupporterPanel,
  | "hass" | "narrow" | "shadowRoot" | "tight" | "updateComplete" | "_allParts" | "_currencySymbol" | "_getObject"
  | "_isOperator" | "_lang" | "_loadAllParts" | "_loadData" | "_objRef" | "_partsCodeTarget" | "_partsCostMode"
  | "_partsFindPending" | "_partsForm" | "_partsQuery" | "_showAllAreas" | "_showAllObjects" | "_showObject"
  | "_showToast"
>;

export function renderAllParts(host: PartsViewHost) {
  const L = host._lang;
  const all = host._allParts;
  const found = all ? searchAllParts(host, all) : null;
  const rows = found ? found.rows : null;
  // The table needs the panel's width. A phone or a tight panel gets the
  // list of the parts card: its rows fit, and a form opens below its row
  // (in the table's stock cell the Bought form ended outside the screen).
  const asList = host.narrow || host.tight;
  return html`
    <div class="sibling-views">
      <button class="sibling-view-chip" @click=${() => host._showAllObjects()}>
        <ha-icon icon="mdi:devices"></ha-icon> ${t("all_objects", L)}
      </button>
      <button class="sibling-view-chip" data-view="all_areas" @click=${() => host._showAllAreas()}>
        <ha-icon icon="mdi:floor-plan"></ha-icon> ${t("all_areas", L)}
      </button>
    </div>
    <div class="filter-bar parts-filter-bar">
      <label class="parts-find">
        <ha-icon icon="mdi:barcode-scan"></ha-icon>
        <input
          type="search"
          class="search-input parts-find-input"
          enterkeyhint="search"
          autocomplete="off"
          aria-label=${t("parts_find_placeholder", L)}
          placeholder=${t("parts_find_placeholder", L)}
          .value=${host._partsQuery}
          @input=${(e: Event) => { host._partsQuery = (e.target as HTMLInputElement).value; host._partsCodeTarget = ""; host._partsForm = null; }}
          @keydown=${(e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void onPartsFind(host); } }}
        />
      </label>
      <ha-button appearance="plain" @click=${() => exportPartsCsv(host)}>
        <ha-icon icon="mdi:file-delimited-outline"></ha-icon> ${t("settings_export_csv", L)}
      </ha-button>
    </div>
    ${renderPartsCodeUnknown(host, found, L)}
    ${rows === null || all === null
      ? html`<div class="empty-state">…</div>`
      : all.length === 0
      ? html`<div class="empty-state">${t("parts_section", L)}: 0</div>`
      : rows.length === 0
      ? (found?.code ? nothing : html`<div class="empty-state">${t("parts_find_none", L)}</div>`)
      : asList
      ? html`<maintenance-parts-list
          class="all-parts-list"
          linked
          .hass=${host.hass}
          .rows=${rows}
          .form=${host._isOperator ? null : host._partsForm}
          @part-form-changed=${(e: CustomEvent<OpenPartForm | null>) => (host._partsForm = e.detail)}
          @part-open=${(e: CustomEvent<{ entryId: string }>) => host._showObject(e.detail.entryId)}
          @parts-changed=${(e: CustomEvent<{ bought: boolean }>) => afterPartBooked(host, e.detail.bought)}
        ></maintenance-parts-list>`
      : renderAllPartsTable(host, rows, L)}
  `;
}

/** The table of a wide panel. A part's two actions have a column of their
 *  own beside the stock they change, so they stand under each other in
 *  every row; the form opens in a row of its own below the part. Both sat
 *  in the stock cell, behind an amount and a date of any width. */
function renderAllPartsTable(host: PartsViewHost, rows: PartsOverviewRow[], L: string) {
  const currency = host._currencySymbol;
  const write = !host._isOperator;
  return html`
    <div class="objects-table-wrap">
      <table class="objects-table all-parts-table">
        <thead>
          <tr>
            <th>${t("part_name", L)}</th>
            <th>${t("part_stock", L)}</th>
            ${write ? html`<th class="ap-actions" aria-label=${t("actions", L)}></th>` : nothing}
            <th>${t("part_reorder_threshold", L)}</th>
            <th>${t("part_cost", L)}</th>
            <th>${t("part_storage_location", L)}</th>
            <th>${t("parts_used_by", L)}</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((row) => {
            const key = `${row.entry_id}|${row.part_id}`;
            const open = write && host._partsForm?.key === key ? host._partsForm.kind : null;
            const chip = row.stock !== null ? renderExpiryChip(row.batches, row.unit, L) : nothing;
            return html`
              <tr class="objects-table-row ${open ? "ap-open" : ""}" data-part=${key} @click=${() => host._showObject(row.entry_id)}>
                <td class="ap-name">
                  <span class="objects-table-name" role="button" tabindex="0" @keydown=${clickOnActivationKey}>${host._objRef(host._getObject(row.entry_id)?.object)}${row.name}</span>
                  ${row.low
                    ? html`<ha-icon class="part-low-icon" icon="mdi:cart-arrow-down"
                        title="${t("part_reorder_threshold", L)}: ${row.reorder_threshold}"></ha-icon>`
                    : nothing}
                  ${row.object_name || chip !== nothing
                    ? html`<span class="ap-meta">${row.object_name ? html`<span class="ap-object">${row.object_name}</span>` : nothing}${chip}</span>`
                    : nothing}
                </td>
                <td class="all-parts-stock">${row.stock !== null ? formatQty(row.stock, row.unit, L) : "—"}</td>
                ${write
                  ? html`<td class="ap-actions"
                      @click=${(e: Event) => e.stopPropagation()}
                      @part-form-open=${(e: CustomEvent<PartFormOpenDetail>) => togglePartsForm(host, key, e.detail.kind)}>
                      <span class="ap-actions-inner">${renderAllPartsUse(host, row, open === "use")}${renderAllPartsBought(host, row, open === "buy")}</span>
                    </td>`
                  : nothing}
                <td>${row.reorder_threshold ?? "—"}</td>
                <td>${row.cost != null
                  ? row.package_size
                    ? `${formatCost(row.cost, currency, L)} / ${formatQty(row.package_size, row.unit ?? undefined, L)}`
                    : formatCost(row.cost, currency, L)
                  : "—"}</td>
                <td class="ap-storage">${row.storage_location || "—"}</td>
                <td class="ap-used">
                  ${row.consumers.length === 0
                    ? "—"
                    : row.consumers.map((c) => html`
                        <span
                          class="part-consumer-chip${c.pooled ? " pooled" : ""}"
                          title=${`${c.object_name ?? ""}: ${c.task_name ?? c.task_id} (×${c.quantity})`}
                        >${c.pooled ? `${c.object_name} · ` : ""}${c.task_name ?? c.task_id}</span>
                      `)}
                </td>
              </tr>
              ${!open
                ? nothing
                : open !== "uncounted"
                ? html`<tr class="ap-form-row" data-form-for=${key}>
                    <td colspan="7">${renderAllPartsForm(host, row, open)}</td>
                  </tr>`
                // A barcode and Enter on a part whose stock is not counted:
                // no form, the sentence that says why (U10-7). Only while
                // that is true.
                : typeof row.stock === "number"
                ? nothing
                : html`<tr class="ap-form-row ap-not-counted" data-note-for=${key}>
                    <td colspan="7"><span role="status" style="font-size:13px;color:var(--secondary-text-color)">${t("parts_code_not_counted", L)}</span></td>
                  </tr>`}
            `;
          })}
        </tbody>
      </table>
    </div>
  `;
}

/** A pill of the actions column: the form it asks for opens below the
 *  row, and the same pill closes it again. */
function togglePartsForm(host: PartsViewHost, key: string, kind: PartFormKind): void {
  const same = host._partsForm?.key === key && host._partsForm.kind === kind;
  host._partsForm = same ? null : { key, kind };
  if (!same) revealPartsForm(host);
}

/** The form of the table is closed: the focus goes back to its pill
 *  (not after a barcode's purchase, when the find field takes it). */
function closePartsForm(host: PartsViewHost, only: OpenPartForm, refocus = true): void {
  const was = host._partsForm;
  // A form closes its own row: a booking that comes back after another
  // part's form was opened leaves that one alone.
  if (!was || was.key !== only.key || was.kind !== only.kind) return;
  host._partsForm = null;
  if (!refocus) return;
  void host.updateComplete.then(() => {
    const row = [...(host.shadowRoot?.querySelectorAll<HTMLElement>(".all-parts-table tr[data-part]") ?? [])].find((r) => r.dataset.part === was.key);
    row?.querySelector<HTMLElement>(was.kind === "buy" ? "td.ap-actions ms-part-purchase" : "td.ap-actions ms-part-use")?.focus();
  });
}

function revealPartsForm(host: PartsViewHost): void {
  void host.updateComplete.then(() =>
    host.shadowRoot?.querySelector(".ap-form-row")?.scrollIntoView({ block: "nearest" }),
  );
}

/** #226: some of a part used outside a task, right where its stock is
 *  read — the washer fluid on the garage shelf topped up in either car. */
function renderAllPartsUse(host: PartsViewHost, row: PartsOverviewRow, current: boolean) {
  if (!(typeof row.stock === "number" && row.stock > 0)) return nothing;
  return html`<ms-part-use
    ?current=${current}
    .hass=${host.hass}
    .entryId=${row.entry_id}
    .sparePart=${usablePart(row)}
  ></ms-part-use>`;
}

/** #238: a purchase beside the stock it goes into. */
function renderAllPartsBought(host: PartsViewHost, row: PartsOverviewRow, current: boolean) {
  if (typeof row.stock !== "number") return nothing;
  return html`<ms-part-purchase
    ?current=${current}
    .hass=${host.hass}
    .entryId=${row.entry_id}
    .sparePart=${purchasablePart(row)}
  ></ms-part-purchase>`;
}

function usablePart(row: PartsOverviewRow) {
  return { id: row.part_id, unit: row.unit ?? undefined, package_size: row.package_size ?? undefined, stock: row.stock ?? undefined };
}

function purchasablePart(row: PartsOverviewRow) {
  return {
    id: row.part_id, unit: row.unit ?? undefined, package_size: row.package_size ?? undefined,
    // A part on order: what was ordered, as on the object's own page
    // (bug audit 2026-11-14, S9-2).
    cost: row.cost ?? undefined, restock_quantity: row.on_order?.quantity ?? row.restock_quantity ?? undefined,
    shelf_life_days: row.shelf_life_days ?? undefined, reuse: row.reuse ?? undefined,
  };
}

/** The open form of a part, in the row below it. Keyed: another part's
 *  form starts from that part's amounts, not from what was typed before. */
function renderAllPartsForm(host: PartsViewHost, row: PartsOverviewRow, kind: PartFormKind) {
  const fleet = !!host._getObject(row.entry_id)?.object.battery_fleet;
  const onUse = partCostMode(row, host._partsCostMode, fleet) === "use";
  const mine: OpenPartForm = { key: `${row.entry_id}|${row.part_id}`, kind };
  return keyed(
    `${row.entry_id}|${row.part_id}|${kind}`,
    kind === "buy"
      ? html`<ms-part-purchase
          form-only
          .hass=${host.hass}
          .entryId=${row.entry_id}
          .sparePart=${purchasablePart(row)}
          .currencySymbol=${host._currencySymbol}
          ?onUse=${onUse}
          @part-bought=${() => afterPartBooked(host, true, mine)}
          @part-form-close=${() => closePartsForm(host, mine)}
        ></ms-part-purchase>`
      : html`<ms-part-use
          form-only
          .hass=${host.hass}
          .entryId=${row.entry_id}
          .sparePart=${usablePart(row)}
          ?notBooked=${onUse}
          @part-used=${() => afterPartBooked(host, false, mine)}
          @part-form-close=${() => closePartsForm(host, mine)}
        ></ms-part-use>`,
  );
}

function searchAllParts(host: PartsViewHost, all: PartsOverviewRow[]): PartSearch<PartsOverviewRow> {
  return searchParts(all, host._partsQuery, (row) => [row.name, row.object_name, row.mpn, row.vendor, row.storage_location]);
}

/** Enter in the find field; a handheld scanner sends it after the digits.
 *  A barcode that exactly one part carries opens that part's "Bought" with
 *  the amount selected, so the number bought is all that is typed.
 *
 *  Not for a part whose stock is not counted: no pill offers "Bought" for
 *  it, and the purchase started the count at what was bought (ten on the
 *  shelf, two booked, a stock of 2 with its low mark and buy reminder).
 *  The line below the part says why nothing opens (bug review 2026-12-05,
 *  U10-7). */
export async function onPartsFind(host: PartsViewHost): Promise<void> {
  const all = host._allParts;
  if (!all || host._isOperator) return;
  const found = searchAllParts(host, all);
  if (!found.code || found.rows.length !== 1) return;
  const row = found.rows[0];
  // The table shows the form in a row below the part, the list of a
  // narrow panel on a line below it: one state for both.
  host._partsForm = { key: `${row.entry_id}|${row.part_id}`, kind: typeof row.stock === "number" ? "buy" : "uncounted" };
  revealPartsForm(host);
}

/** After a booking the form is gone and the counts are read again. A
 *  purchase found by barcode leaves the field empty and focused: the next
 *  thing can be scanned. */
function afterPartBooked(host: PartsViewHost, bought: boolean, only: OpenPartForm | null = null): void {
  const byBarcode = bought && !!cleanGtin(host._partsQuery);
  // The table's form closes here; the list of a narrow panel closed its
  // own and said so (part-form-changed).
  if (only) closePartsForm(host, only, !byBarcode);
  if (byBarcode) {
    host._partsQuery = "";
    void host.updateComplete.then(() => host.shadowRoot?.querySelector<HTMLInputElement>(".parts-find-input")?.focus());
  }
  void host._loadAllParts();
  void host._loadData();
}

/** A barcode no part carries yet: say so, and let whoever may edit parts
 *  add it to one (another brand of the same thing). */
function renderPartsCodeUnknown(host: PartsViewHost, found: PartSearch<PartsOverviewRow> | null, L: string) {
  if (!found?.code || found.rows.length > 0) return nothing;
  const all = host._allParts ?? [];
  const code = found.code;
  return html`
    <div class="parts-code-unknown" role="status">
      <ha-icon icon="mdi:barcode-off"></ha-icon>
      <div class="parts-code-unknown-body">
        <span class="parts-code-unknown-text">${t("parts_code_unknown", L).replace("{code}", code)}</span>
        ${host._isOperator || all.length === 0 ? nothing : html`
          <div class="parts-code-add-row">
            <select class="parts-code-target" aria-label=${t("parts_code_choose", L)}
              @change=${(e: Event) => { host._partsCodeTarget = (e.target as HTMLSelectElement).value; }}>
              <option value="" ?selected=${!host._partsCodeTarget}>${t("parts_code_choose", L)}</option>
              ${all.map((row) => {
                const key = `${row.entry_id}|${row.part_id}`;
                return html`<option value=${key} ?selected=${host._partsCodeTarget === key}>${row.name}${row.object_name ? ` · ${row.object_name}` : ""}</option>`;
              })}
            </select>
            <ha-button appearance="filled" class="parts-code-add" .disabled=${!host._partsCodeTarget}
              @click=${() => void addPartCode(host, code)}>${t("parts_code_add", L)}</ha-button>
          </div>`}
      </div>
    </div>`;
}

async function addPartCode(host: PartsViewHost, code: string): Promise<void> {
  const row = (host._allParts ?? []).find((r) => `${r.entry_id}|${r.part_id}` === host._partsCodeTarget);
  if (!row) return;
  const ok = await runWs(
    host,
    { type: "maintenance_supporter/part/update", entry_id: row.entry_id, part_id: row.part_id, name: row.name, alt_gtins: [...(row.alt_gtins ?? []), code] },
    { lang: host._lang, onError: (m) => host._showToast(m) },
  );
  if (ok === undefined) return;
  host._partsCodeTarget = "";
  // The barcode finds its part now: straight on to the purchase.
  host._partsFindPending = true;
  await host._loadAllParts();
  void host._loadData();
}

/** Client-side CSV of the loaded overview rows (the objects table's CSV is
 *  server-built; the parts rows are already fully materialized here). */
function exportPartsCsv(host: PartsViewHost): void {
  const rows = host._allParts || [];
  const esc = (v: unknown): string => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ["name", "object", "stock", "unit", "reorder_threshold", "unit_cost", "storage_location", "vendor", "used_by"];
  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push([
      esc(row.name),
      esc(row.object_name),
      esc(row.stock),
      esc(row.unit),
      esc(row.reorder_threshold),
      esc(row.cost),
      esc(row.storage_location),
      esc(row.vendor),
      esc(row.consumers.map((c) => `${c.object_name ?? ""}/${c.task_name ?? c.task_id}×${c.quantity}`).join(" | ")),
    ].join(","));
  }
  const ts = haToday();
  downloadTextFile(lines.join("\n"), `maintenance_parts_${ts}.csv`, "text/csv;charset=utf-8");
}
