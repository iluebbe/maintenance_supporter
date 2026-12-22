/** The All objects page: the cards, the table with its configurable
 * columns (#67), the tree of sub-objects (#225) and the CSV export. */

import { html, nothing } from "lit";
import { isSafeLink } from "../helpers/url";
import { checkField } from "../helpers/check-field";
import { objectRef } from "../helpers/reference";
import { mdiQrcode } from "@mdi/js";
import { t, formatDate, countText } from "../styles";
import { LS_KEYS, lsSet } from "../helpers/storage-keys";
import { warrantyStatus } from "../helpers/warranty";
import { OBJECT_COLUMNS } from "../helpers/object-columns";
import { downloadTextFile } from "../helpers/download";
import { notesPlainText } from "../helpers/notes-markdown";
import { areaLabel, byGroupName } from "../helpers/area-history";
import type { MaintenanceObjectResponse } from "../types";
import type { MaintenanceObjectDialog } from "../components/object-dialog";
import { haToday } from "../helpers/ha-time";
import { buildObjectTree, sortTree, subtreeOf, treeRows, type ObjectTree } from "../helpers/object-tree";
import { runWs } from "../helpers/ws-run";
import { isUrgentStatus } from "../status-constants";
import { collapsible } from "../helpers/collapsible";
import { filterSelect } from "./list-toolbar";
import { docBadgeTitle, type GroupByMode, type ObjectSortMode } from "./types";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";
import { clickOnActivationKey } from "../helpers/keyboard";

/** What this module reads and calls on the panel. */
export type ObjectsViewHost = Pick<
  MaintenanceSupporterPanel,
  | "hass" | "narrow" | "_bulk" | "_groupByMode" | "_isOperator" | "_lang" | "_objects" | "_objectSortMode"
  | "_objectsTableColumns" | "_objectViewMode" | "_objRef" | "_objTableSort" | "_objTreeOpen" | "_openManualDoc"
  | "_openQrForObject" | "_showAllAreas" | "_showAllParts" | "_showArchived" | "_showObject" | "_showToast" | "_ui"
  | "_view"
>;

// (#67) Localised warranty label, shared by the detail meta + table cell.
function warrantyLabel(ws: ReturnType<typeof warrantyStatus>, iso: string, L: string): string {
  if (ws.kind === "expired") return t("warranty_expired", L);
  if (ws.kind === "expiring") {
    return ws.days ? countText("warranty_expires_in", "warranty_expires_in_one", ws.days, L, "days") : t("warranty_expires_today", L);
  }
  return t("warranty_valid_until", L).replace("{date}", formatDate(iso, L));
}

// (#67) Warranty status as a coloured chip in the object detail meta.
export function renderWarrantyMeta(iso: string, L: string) {
  const ws = warrantyStatus(iso);
  return html`<p class="meta">${t("warranty", L)}:
    <span class="warranty-chip warranty-${ws.kind}">${warrantyLabel(ws, iso, L)}</span></p>`;
}

export function renderAllObjects(host: ObjectsViewHost) {
  const L = host._lang;
  const isOperator = host._isOperator;
  // (#67) Table mode is desktop-only; narrow viewports always fall back to
  // cards (the table's many columns don't fit a phone).
  const tableMode = host._objectViewMode === "table" && !host.narrow;
  // v2.10.0: how many objects are archived (drives the reveal toggle below).
  const archivedObjCount = host._objects.filter((o) => o.object.archived).length;

  const visible = host._objects.filter((o) => host._showArchived || !o.object.archived);
  // #225: a sub-object sits inside its parent when the parent is in the
  // same list; select mode lists every object on its own, so each can be
  // ticked.
  const arrange = (objs: MaintenanceObjectResponse[]) =>
    arrangeObjects(host, objs, !host._bulk.objMode);
  const all = arrange(visible);

  // Group by area for objects view — each area its own tree: a car in the
  // garage sits inside Vehicles only where Vehicles is listed too.
  const groupedByArea = (): Array<[string, MaintenanceObjectResponse[]]> => {
    const map = new Map<string, MaintenanceObjectResponse[]>();
    const noArea = t("no_area", L);
    for (const obj of visible) {
      const key = areaLabel(obj.object.area_id, host.hass?.areas, noArea);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(obj);
    }
    return [...map.entries()].sort(byGroupName(noArea));
  };

  return html`
    <div class="sibling-views">
      <button class="sibling-view-chip" @click=${() => host._showAllParts()}>
        <ha-icon icon="mdi:package-variant-closed"></ha-icon> ${t("all_parts", L)}
      </button>
      <button class="sibling-view-chip" data-view="all_areas" @click=${() => host._showAllAreas()}>
        <ha-icon icon="mdi:floor-plan"></ha-icon> ${t("all_areas", L)}
      </button>
    </div>
    <div class="filter-bar">
      ${filterSelect(t("sort_label", L), host._objectSortMode, (e: Event) => {
            host._objectSortMode = (e.target as HTMLSelectElement).value as ObjectSortMode;
            try { lsSet(LS_KEYS.objectSort, host._objectSortMode); } catch { /* private mode */ }
            // A pick here is the sort the user wants now: the table's column sort steps back.
            setObjTableSort(host, null);
          }, html`
          <option value="alphabetical" ?selected=${host._objectSortMode === "alphabetical"}>${t("sort_alphabetical", L)}</option>
          <option value="due_soonest" ?selected=${host._objectSortMode === "due_soonest"}>${t("sort_due_soonest", L)}</option>
          <option value="task_count" ?selected=${host._objectSortMode === "task_count"}>${t("sort_task_count", L)}</option>
      `)}
      ${!host.narrow ? html`
        <div class="view-toggle" role="group" aria-label="${t("view_mode_label", L)}">
          <button
            class="view-toggle-btn${!tableMode ? ' active' : ''}"
            title="${t("view_cards", L)}"
            @click=${() => setObjectViewMode(host, "cards")}
          ><ha-icon icon="mdi:view-grid-outline"></ha-icon></button>
          <button
            class="view-toggle-btn${tableMode ? ' active' : ''}"
            title="${t("view_table", L)}"
            @click=${() => setObjectViewMode(host, "table")}
          ><ha-icon icon="mdi:table"></ha-icon></button>
        </div>
      ` : nothing}
      ${!tableMode ? html`
      ${filterSelect(t("group_by_label", L), host._groupByMode, (e: Event) => {
            host._groupByMode = (e.target as HTMLSelectElement).value as GroupByMode;
            try { lsSet(LS_KEYS.groupBy, host._groupByMode); } catch { /* private mode */ }
          }, html`
          <option value="none" ?selected=${host._groupByMode === "none"}>${t("groupby_none", L)}</option>
          <option value="area" ?selected=${host._groupByMode === "area"}>${t("groupby_area", L)}</option>
      `)}
      ` : nothing}
      ${!isOperator ? html`
        <ha-button
          @click=${() => host._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openCreate())}
        >
          ${t("new_object", L)}
        </ha-button>
      ` : nothing}
      <ha-button appearance="plain" @click=${() => exportObjectsCsv(host)}>
        <ha-icon icon="mdi:file-delimited-outline"></ha-icon> ${t("settings_export_csv", L)}
      </ha-button>
      ${!isOperator ? html`
        <ha-button appearance="plain" class="bulk-toggle obj-bulk-toggle ${host._bulk.objMode ? "active" : ""}" @click=${() => host._bulk.toggleObjMode()}>
          <ha-icon icon="mdi:checkbox-multiple-marked-outline"></ha-icon>
          ${host._bulk.objMode ? t("cancel", L) : t("bulk_select", L)}
        </ha-button>
      ` : nothing}
      ${archivedObjCount > 0 ? html`
        <ha-button
          class="archived-toggle ${host._showArchived ? "active" : ""}"
          @click=${() => { host._showArchived = !host._showArchived; }}
        >
          <ha-icon icon="mdi:archive-outline"></ha-icon>
          ${host._showArchived ? t("hide_archived", L) : `${t("show_archived", L)} (${archivedObjCount})`}
        </ha-button>
      ` : nothing}
    </div>
    ${host._bulk.objMode ? host._bulk.renderObjBar(visible, L) : nothing}
    ${tableMode
      ? renderObjectsTable(host, all)
      : host._groupByMode === "area"
      ? html`
        ${groupedByArea().map(([area, objs]) => {
          const tree = arrange(objs);
          return html`
          ${collapsible({
            cls: "group-section",
            open: true,
            headerCls: "group-section-header",
            header: html`
              <ha-icon icon="mdi:map-marker-outline"></ha-icon>
              <span>${area}</span>
              <span class="group-section-count">(${objs.length})</span>`,
          }, html`
            <div class="objects-grid">${tree.roots.map((o) => renderObjectCard(host, o, tree))}</div>
          `)}
        `;
        })}
      `
      : html`<div class="objects-grid">${all.roots.map((o) => renderObjectCard(host, o, all))}</div>`}
  `;
}

/** #225: `objs` as a sorted tree (`nest` false: every object at the top
 *  level). A parent sorts by what is inside it too: Vehicles holding the
 *  overdue car comes first when sorted by due date. */
export function arrangeObjects(host: ObjectsViewHost, objs: MaintenanceObjectResponse[], nest = true): ObjectTree {
  const tree: ObjectTree = nest ? buildObjectTree(objs) : { roots: [...objs], children: new Map() };
  const byName = (a: MaintenanceObjectResponse, b: MaintenanceObjectResponse) => a.object.name.localeCompare(b.object.name);
  if (host._objectSortMode === "alphabetical") {
    sortTree(tree, byName);
    return tree;
  }
  const key = new Map<string, number>();
  for (const o of objs) {
    const below = subtreeOf(tree, o);
    if (host._objectSortMode === "task_count") {
      key.set(o.entry_id, below.reduce((n, x) => n + x.tasks.length, 0));
    } else {
      // due_soonest: the soonest due date anywhere inside.
      let m = Infinity;
      for (const x of below) {
        for (const tk of x.tasks) {
          const d = tk.days_until_due;
          if (d !== null && d !== undefined && d < m) m = d;
        }
      }
      key.set(o.entry_id, m);
    }
  }
  const k = (o: MaintenanceObjectResponse) => key.get(o.entry_id) ?? 0;
  sortTree(tree, host._objectSortMode === "task_count"
    ? (a, b) => k(b) - k(a) || byName(a, b)
    : (a, b) => k(a) - k(b) || byName(a, b));
  return tree;
}

/** One object card — the All-objects grid and an object page's
 *  sub-objects. #225: the objects inside it are chips that open them; it
 *  is marked overdue when anything inside it is. */
export function renderObjectCard(host: ObjectsViewHost, obj: MaintenanceObjectResponse, tree: ObjectTree) {
  const L = host._lang;
  const kids = tree.children.get(obj.entry_id) ?? [];
  const isOverdue = (o: MaintenanceObjectResponse) => o.tasks.some((tk) => isUrgentStatus(tk.status));
  const overdueInside = (o: MaintenanceObjectResponse) => subtreeOf(tree, o).some(isOverdue);
  const overdue = overdueInside(obj);
  // Select mode belongs to the All-objects view, not an object page.
  const bulk = host._bulk.objMode && host._view === "all_objects";
  return html`
    <div class="object-card${overdue ? ' object-card-overdue' : ''}${bulk ? ' selectable' : ''}${bulk && host._bulk.objSelected.has(obj.entry_id) ? ' bulk-selected' : ''}"
      data-entry-id=${obj.entry_id}
      @click=${() => (bulk ? host._bulk.toggleObj(obj.entry_id) : host._showObject(obj.entry_id))}>
      ${bulk
        ? html`<span class="obj-bulk-check bulk-check" @click=${(e: Event) => e.stopPropagation()}>
            ${checkField({ checked: host._bulk.objSelected.has(obj.entry_id), title: obj.object.name, onChange: () => host._bulk.toggleObj(obj.entry_id) }, nothing)}
          </span>`
        : nothing}
      ${overdue ? html`<span class="overdue-dot" title="${t("has_overdue", L)}"></span>` : nothing}
      <div class="object-card-header">
        <span class="object-card-name" role=${bulk ? nothing : "button"} tabindex=${bulk ? nothing : "0"} @keydown=${clickOnActivationKey}>${host._objRef(obj.object)}${obj.object.name}</span>
        ${obj.object.paused
          ? html`<span class="paused-badge" title="${t("object_paused_badge", L)}${obj.object.paused_until ? ` — ${formatDate(obj.object.paused_until, L)}` : ""}">
              <ha-icon icon="mdi:pause-circle-outline"></ha-icon>
            </span>`
          : nothing}
        ${obj.object.document_count
          ? html`<span class="doc-badge" title="${docBadgeTitle(obj.object.document_count, L)}">
              <ha-icon icon="mdi:paperclip"></ha-icon>${obj.object.document_count}
            </span>`
          : nothing}
        <span class="object-card-count">${kids.length && !obj.tasks.length
          ? countText("sub_objects_count", "sub_objects_count_one", kids.length, L)
          : countText("templates_task_count", "templates_task_count_one", obj.tasks.length, L)}</span>
      </div>
      ${obj.object.manufacturer || obj.object.model
        ? html`<div class="object-card-meta">${[obj.object.manufacturer, obj.object.model].filter(Boolean).join(" ")}</div>`
        : nothing}
      ${kids.length
        ? html`<div class="object-card-children" aria-label=${t("sub_objects", L)}>
            ${kids.map((k) => {
              const inside = tree.children.get(k.entry_id)?.length ?? 0;
              return html`<button class="object-child-chip${overdueInside(k) ? " overdue" : ""}"
                data-entry-id=${k.entry_id}
                title=${overdueInside(k) ? `${k.object.name}: ${t("has_overdue", L)}` : k.object.name}
                @click=${(e: Event) => { e.stopPropagation(); host._showObject(k.entry_id); }}
                ><span class="object-child-name">${k.object.name}</span>${inside ? html`<span class="object-child-count">${inside}</span>` : nothing}</button>`;
            })}
          </div>`
        : obj.tasks.length === 0
        ? html`<div class="object-card-empty">${t("no_tasks_yet", L)}</div>`
        : nothing}
    </div>
  `;
}

function setObjectViewMode(host: ObjectsViewHost, mode: "cards" | "table"): void {
  host._objectViewMode = mode;
  try { lsSet(LS_KEYS.objectView, mode); } catch { /* private mode */ }
}

// (#67 / Phase 3) Download all objects as a one-row-per-object CSV.
async function exportObjectsCsv(host: ObjectsViewHost): Promise<void> {
  const result = await runWs<{ csv: string }>(host, { type: "maintenance_supporter/objects/csv" }, { onError: (m) => host._showToast(m) });
  if (!result) return;
  const ts = haToday();
  downloadTextFile(result.csv, `maintenance_objects_${ts}.csv`, "text/csv;charset=utf-8");
}

// (#67) Tabular All-Objects view honouring the configured columns. Desktop
// only — the caller falls back to cards on narrow viewports. #225: drawn as
// a tree, a parent's rows folded until it is opened (remembered per
// browser).
function renderObjectsTable(host: ObjectsViewHost, tree: ObjectTree) {
  const L = host._lang;
  const cols = host._objectsTableColumns;
  const sort = host._objTableSort;
  if (sort) sortTree(tree, objColumnCompare(host, sort.key, sort.dir));
  const rows = treeRows(tree, (id) => host._objTreeOpen.has(id));
  // With a tree in the table, names without a chevron line up behind a
  // spacer where it would sit.
  const align = tree.children.size > 0;
  return html`
    <div class="objects-table-wrap">
      <table class="objects-table">
        <thead>
          <tr>
            ${host._bulk.objMode ? html`<th class="oc-bulk"></th>` : nothing}
            ${cols.map((key) => {
              const def = OBJECT_COLUMNS.find((c) => c.key === key);
              // The actions column header stays blank (icon-only cells).
              if (!def || def.key === "actions") return html`<th class="oc-${key}"></th>`;
              // Every other header sorts by its column, as the areas table
              // does; a second tap turns the order round.
              const active = sort?.key === key;
              return html`<th class="oc-${key}" aria-sort=${active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none"}>
                <button class="area-sort ${active ? "active" : ""}" title=${t("sort_label", L)} @click=${() => setObjTableSort(host, key)}>
                  ${t(def.labelKey, L)}
                  ${active ? html`<ha-icon icon=${sort!.dir === "asc" ? "mdi:arrow-up" : "mdi:arrow-down"}></ha-icon>` : nothing}
                </button>
              </th>`;
            })}
          </tr>
        </thead>
        <tbody>
          ${rows.map(({ obj, depth }) => html`
            <tr class="objects-table-row${host._bulk.objMode && host._bulk.objSelected.has(obj.entry_id) ? ' bulk-selected' : ''}${depth ? ' sub-object-row' : ''}"
              data-entry-id=${obj.entry_id}
              @click=${() => (host._bulk.objMode ? host._bulk.toggleObj(obj.entry_id) : host._showObject(obj.entry_id))}>
              ${host._bulk.objMode
                ? html`<td class="oc-bulk" @click=${(e: Event) => e.stopPropagation()}>
                    ${checkField({ checked: host._bulk.objSelected.has(obj.entry_id), title: obj.object.name, onChange: () => host._bulk.toggleObj(obj.entry_id) }, nothing)}</td>`
                : nothing}
              ${cols.map((key) => key === "name"
                ? renderObjectNameCell(host, obj, L, depth, tree.children.get(obj.entry_id)?.length ?? 0, align)
                : renderObjectCell(host, key, obj, L))}
            </tr>
          `)}
        </tbody>
      </table>
    </div>
  `;
}

/** Sort the objects table by a column (null: back to the Sort dropdown's
 *  order). The same column again turns the order round; a new one starts
 *  ascending, the task count with the most first. */
function setObjTableSort(host: ObjectsViewHost, key: string | null): void {
  const cur = host._objTableSort;
  host._objTableSort = key === null
    ? null
    : cur?.key === key
    ? { key, dir: cur.dir === "asc" ? "desc" : "asc" }
    : { key, dir: key === "task_count" ? "desc" : "asc" };
  const s = host._objTableSort;
  lsSet(LS_KEYS.objectTableSort, s ? `${s.key}:${s.dir}` : "");
}

/** What the objects table sorts a column by: the value its cell shows
 *  (null for an empty cell, which sorts last either way). */
function objColumnValue(host: ObjectsViewHost, key: string, obj: MaintenanceObjectResponse): string | number | null {
  const o = obj.object;
  switch (key) {
    case "name": return o.name;
    case "ref_no": return objectRef(o) || null;
    case "area_id": return o.area_id ? areaLabel(o.area_id, host.hass?.areas, "") || null : null;
    case "documentation_url": return isSafeLink(o.documentation_url) || (o.manual_docs || []).length ? 1 : null;
    case "notes": return notesPlainText(o.notes) || null;
    case "task_count": return obj.tasks.length;
    default: {
      const v = (o as unknown as Record<string, unknown>)[key];
      return typeof v === "string" && v.trim() ? v : null;
    }
  }
}

function objColumnCompare(host: ObjectsViewHost, key: string, dir: "asc" | "desc"): (a: MaintenanceObjectResponse, b: MaintenanceObjectResponse) => number {
  const sign = dir === "asc" ? 1 : -1;
  const byName = (a: MaintenanceObjectResponse, b: MaintenanceObjectResponse) => a.object.name.localeCompare(b.object.name, host._lang);
  return (a, b) => {
    const va = objColumnValue(host, key, a);
    const vb = objColumnValue(host, key, b);
    if (va === null || vb === null) return va === vb ? byName(a, b) : va === null ? 1 : -1;
    const c = typeof va === "number" && typeof vb === "number"
      ? va - vb
      : String(va).localeCompare(String(vb), host._lang, { numeric: true, sensitivity: "base" });
    return c * sign || byName(a, b);
  };
}

/** The table's name cell — #225: indented by its depth, with a chevron
 *  that opens or folds the objects inside it. */
function renderObjectNameCell(host: ObjectsViewHost, obj: MaintenanceObjectResponse, L: string, depth = 0, kids = 0, align = false) {
  const o = obj.object;
  const open = host._objTreeOpen.has(obj.entry_id);
  const label = open ? t("sub_objects_hide", L) : t("sub_objects_show", L);
  return html`<td class="oc-name" style=${depth ? `padding-left: ${12 + depth * 22}px` : ""}>
    ${kids
      ? html`<button class="object-tree-toggle" type="button" aria-expanded=${open ? "true" : "false"}
          aria-label=${label} title=${label}
          @click=${(e: Event) => { e.stopPropagation(); toggleObjTree(host, obj.entry_id); }}
          ><ha-icon icon=${open ? "mdi:chevron-down" : "mdi:chevron-right"}></ha-icon></button>`
      : align ? html`<span class="object-tree-spacer"></span>` : nothing}
    <span class="objects-table-name" role=${host._bulk.objMode ? nothing : "button"} tabindex=${host._bulk.objMode ? nothing : "0"} @keydown=${clickOnActivationKey}>${host._objRef(o)}${o.name}</span>
    ${kids && !open ? html`<span class="object-tree-count" title=${t("sub_objects", L)}>${kids}</span>` : nothing}
    ${o.document_count
      ? html`<span class="doc-badge" title="${docBadgeTitle(o.document_count, L)}">
          <ha-icon icon="mdi:paperclip"></ha-icon>${o.document_count}
        </span>`
      : nothing}
  </td>`;
}

function toggleObjTree(host: ObjectsViewHost, entryId: string): void {
  const next = new Set(host._objTreeOpen);
  if (next.has(entryId)) next.delete(entryId);
  else next.add(entryId);
  host._objTreeOpen = next;
  lsSet(LS_KEYS.objectTreeOpen, JSON.stringify([...next]));
}

function renderObjectCell(host: ObjectsViewHost, key: string, obj: MaintenanceObjectResponse, L: string) {
  const o = obj.object;
  switch (key) {
    case "name":
      return renderObjectNameCell(host, obj, L);
    case "manufacturer":
      return html`<td class="oc-manufacturer">${o.manufacturer || "—"}</td>`;
    case "model":
      return html`<td class="oc-model">${o.model || "—"}</td>`;
    case "serial_number":
      return html`<td class="oc-serial_number">${o.serial_number || "—"}</td>`;
    case "installation_date":
      return html`<td class="oc-installation_date">${o.installation_date ? formatDate(o.installation_date, L) : "—"}</td>`;
    case "warranty_expiry":
      return html`<td class="oc-warranty_expiry">${renderWarrantyCell(o.warranty_expiry, L)}</td>`;
    case "area_id": {
      const area = areaLabel(o.area_id, host.hass?.areas, "—");
      return html`<td class="oc-area_id">${area}</td>`;
    }
    case "documentation_url": {
      // Fallback: an UPLOADED manual (category "manual") is the object's
      // manual just as much as the legacy URL field — an object with its
      // handbook attached must not render "—" here (prod: Easee vs Epson).
      const manualDoc = (o.manual_docs || [])[0];
      return html`<td class="oc-documentation_url">${
        isSafeLink(o.documentation_url)
          ? html`<a href=${o.documentation_url} target="_blank" rel="noopener noreferrer"
              @click=${(e: Event) => e.stopPropagation()}><ha-icon icon="mdi:file-document-outline"></ha-icon></a>`
          : manualDoc
            ? html`<a href="#" title=${manualDoc.title}
                @click=${(e: Event) => { e.preventDefault(); e.stopPropagation(); host._openManualDoc(manualDoc); }}
                ><ha-icon icon="mdi:file-document-outline"></ha-icon></a>`
            : "—"
      }</td>`;
    }
    case "notes": {
      // One line: the notes' text without their markdown (the object page
      // renders it).
      const plain = notesPlainText(o.notes);
      return html`<td class="oc-notes" title=${plain}>${plain || "—"}</td>`;
    }
    case "task_count":
      return html`<td class="oc-task_count">${obj.tasks.length}</td>`;
    case "ref_no":
      return html`<td class="oc-ref_no">${objectRef(o) ? `#${objectRef(o)}` : "—"}</td>`;
    case "actions":
      return html`<td class="oc-actions">
        <button type="button" class="row-icon-btn obj-table-qr" title="${t("qr_code", L)}" aria-label=${t("qr_code", L)}
          @click=${(e: Event) => { e.stopPropagation(); host._openQrForObject(obj.entry_id, o.name); }}><ha-svg-icon .path=${mdiQrcode}></ha-svg-icon></button>
      </td>`;
    default:
      return html`<td></td>`;
  }
}

// Warranty chip for a table cell — like renderWarrantyMeta but renders an
// em-dash placeholder when the object has no warranty date.
function renderWarrantyCell(iso: string | null | undefined, L: string) {
  const ws = warrantyStatus(iso);
  if (ws.kind === "none") return html`<span class="warranty-none">—</span>`;
  return html`<span class="warranty-chip warranty-${ws.kind}">${warrantyLabel(ws, iso as string, L)}</span>`;
}
