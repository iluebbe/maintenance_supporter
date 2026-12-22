/** One object's page: its header and menus, the folding sections (#179)
 * and, on a wide panel, the task docked beside them. */

import { html, nothing } from "lit";
import { isSafeLink } from "../helpers/url";
import { objectRef, renderRefChip } from "../helpers/reference";
import { t, formatDate, taskTypeLabel } from "../styles";
import { taskUserIds } from "../helpers/assignees";
import { quickCompleteOn } from "../helpers/quick-complete";
import { completesItself } from "../helpers/completes-itself";
import { renderNotesMarkdown } from "../helpers/notes-markdown";
import { renderTaskTitle, triggerDetailText } from "../helpers/event-titles";
import { areaDisplayName } from "../helpers/area-history";
import { menuIsHa, renderHaMenu, renderPopupMenu, type MenuEntry } from "../helpers/menu";
import type { MaintenanceObjectResponse } from "../types";
import type { MaintenanceObjectDialog } from "../components/object-dialog";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import { renderTriggerProgress, renderMiniSparkline, computeTrend, renderDueText } from "../renderers/progress";
import { renderUserBadge } from "../renderers/task-detail";
import { nests } from "../helpers/object-tree";
import { mayHaveLifecycleHistory } from "../helpers/object-history";
import { isInertTask, statusRank } from "../status-constants";
import { arrangeObjects, type ObjectsViewHost, renderObjectCard, renderWarrantyMeta } from "./objects-view";
import { type PrintHost, printObjectReport } from "./print";
import { renderTaskDetail, type TaskDetailHost } from "./task-detail-context";
import { renderOrderButton, renderRowActions, type TaskTableHost } from "./task-table";
import { docBadgeTitle, MORE_PATH, type ObjectSection } from "./types";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";
import { clickOnActivationKey } from "../helpers/keyboard";

/** What this module reads and calls on the panel. */
export type ObjectDetailHost = Pick<
  MaintenanceSupporterPanel,
  | "hass" | "wide" | "_actionLoading" | "_addSubObject" | "_closeObjMenu" | "_closeSubObjMenu" | "_currencySymbol"
  | "_deleteObject" | "_duplicateObject" | "_features" | "_gallery" | "_getObject" | "_getTask" | "_isOperator"
  | "_lang" | "_listRef" | "_loadData" | "_miniStatsData" | "_moveHereChoices" | "_moveObjectHere" | "_objects"
  | "_objectSectionOverride" | "_objectSectionsCollapsed" | "_objectSplitActive" | "_objectWarmedUp" | "_objMenuOpen"
  | "_openCompleteDialog" | "_openManualDoc" | "_openQrForObject" | "_partOrderAction" | "_partsCostMode"
  | "_promptSkipTask"
  | "_replaceObject" | "_selectedEntryId" | "_selectedTaskId" | "_showArchived" | "_showArea" | "_showObject"
  | "_showTask" | "_statusBadge" | "_subObjMenu" | "_toggleArchiveObject" | "_toggleObjectSection" | "_toggleObjMenu"
  | "_togglePauseObject" | "_toggleSubObjMenu" | "_ui" | "_userService"
> & ObjectsViewHost & PrintHost & TaskDetailHost & TaskTableHost;

/** #179: `section` opens one collapsed section for this visit (a search
 *  hit, a `?section=` link) and scrolls to it; the saved set is untouched. */
/** Replacement lineage (object ⋮ → Replace): the retired unit and its
 *  successor point at each other — stored since the feature shipped, but
 *  neither page linked the other (audit 2026-09-28). An object that is no
 *  longer loaded (deleted) shows nothing. */
function renderLineageLink(host: ObjectDetailHost, entryId: string | null | undefined, label: string) {
  const other = entryId ? host._objects.find((x) => x.entry_id === entryId) : undefined;
  if (!other) return nothing;
  return html`<p class="meta">${label}:
    <a href="#" class="object-lineage-link" @click=${(e: Event) => { e.preventDefault(); host._showObject(other.entry_id); }}
      >${other.object.name}</a></p>`;
}

/** #225: Add sub-object: a new object, one from a template, or one that
 *  exists already, moved inside. */
function renderSubObjMenu(host: ObjectDetailHost, parentEntryId: string, L: string) {
  return renderPopupMenu(subObjEntries(host, parentEntryId, L), () => host._closeSubObjMenu(),
    `sub-object-menu${host._subObjMenu === "head" ? " sub-object-menu-head" : ""}`);
}

/** #225's three ways to add a sub-object. `prefix` names them where they
 *  stand among other items (HA's object menu: no menu inside a menu). */
function subObjEntries(host: ObjectDetailHost, parentEntryId: string, L: string, prefix = ""): MenuEntry[] {
  const named = (label: string) => (prefix ? `${prefix}: ${label}` : label);
  return [
    { label: named(t("new_object", L).replace(/^\+\s*/, "")), icon: "mdi:package-variant-closed-plus", cls: "sub-object-new", action: () => host._addSubObject(parentEntryId) },
    { label: named(t("templates_from", L)), icon: "mdi:view-grid-plus-outline", cls: "sub-object-template", action: () => void host._gallery.show(parentEntryId) },
    host._moveHereChoices(parentEntryId).length > 0 && {
      label: named(t("sub_object_move_here", L)), icon: "mdi:folder-move-outline", cls: "sub-object-move", action: () => void host._moveObjectHere(parentEntryId),
    },
  ];
}

/** The object's ⋮ menu. `flatSub`: HA's dropdown lists the sub-object
 *  choices in place of the item that opens our second popup. */
function objMenuEntries(host: ObjectDetailHost, obj: MaintenanceObjectResponse, canNest: boolean, isOperator: boolean, L: string, flatSub: boolean): MenuEntry[] {
  const o = obj.object;
  const writer = !isOperator;
  return [
    { label: t("qr_code", L), action: () => host._openQrForObject(obj.entry_id, o.name) },
    { label: t("report_button", L), action: () => printObjectReport(host, obj.entry_id) },
    writer && !o.battery_fleet && { label: t("duplicate", L), action: () => host._duplicateObject(obj.entry_id) },
    ...(writer && canNest
      ? flatSub
        ? subObjEntries(host, obj.entry_id, L, t("add_sub_object", L))
        : [{ label: t("add_sub_object", L), cls: "add-sub-object-item", action: () => host._toggleSubObjMenu("more") }]
      : []),
    writer && !o.archived && { label: o.paused ? t("resume_object", L) : t("pause_object", L), action: () => host._togglePauseObject(obj.entry_id, !!o.paused) },
    writer && !o.archived && !o.battery_fleet && { label: `${t("replace_object", L)}…`, action: () => host._replaceObject(obj.entry_id, o) },
    writer && { label: o.archived ? t("unarchive_object", L) : t("archive_object", L), action: () => host._toggleArchiveObject(obj.entry_id, !!o.archived) },
    writer && "divider",
    writer && { label: t("delete", L), danger: true, action: () => host._deleteObject(obj.entry_id) },
  ];
}

/**
 * Render a compact trigger progress bar for overview rows.
 * Works for threshold (value vs limit), counter (value/delta vs target), state_change (count vs target).
 */
export function renderObjectDetail(host: ObjectDetailHost) {
  if (!host._selectedEntryId) return nothing;
  const obj = host._getObject(host._selectedEntryId);
  if (!obj) return html`<p>${t("ws_err_not_found", host._lang)}</p>`;
  // Drawn for real: nothing left for the idle warm-up.
  host._objectWarmedUp = true;
  const content = renderObjectPage(host, obj);
  if (!host._objectSplitActive()) return content;
  const docked = host._selectedTaskId && host._getTask(obj.entry_id, host._selectedTaskId);
  return html`
    <div class="split-layout object-split">
      <div class="split-list">${content}</div>
      <div class="split-pane">
        ${docked
          ? renderTaskDetail(host)
          : html`<div class="split-pane-empty"><ha-icon icon="mdi:cursor-default-click-outline"></ha-icon><p>${t("split_select_hint", host._lang)}</p></div>`}
      </div>
    </div>
  `;
}

/** The object page itself. `warm`: the idle warm-up's hidden copy, whose
 *  sections get no object id. */
export function renderObjectPage(host: ObjectDetailHost, obj: MaintenanceObjectResponse, warm = false) {
  const o = obj.object;
  const sectionId = warm ? "" : obj.entry_id;
  const L = host._lang;

  const isOperator = host._isOperator;

  // v2.10.0: archived tasks are hidden in the object detail too, unless the
  // shared show-archived toggle is on; a per-detail toggle reveals them when
  // this object has any (e.g. a task archived individually on an active object).
  const archivedInObj = obj.tasks.filter((tk) => tk.archived).length;
  const visibleTasks = obj.tasks.filter((tk) => host._showArchived || !tk.archived);
  // #225: the objects inside this one, under the same archive rule as the
  // All-objects view (this object itself always counts, archived or not).
  const tree = arrangeObjects(host, host._objects.filter((x) => x.entry_id === obj.entry_id || host._showArchived || !x.object.archived));
  const kids = tree.children.get(obj.entry_id) ?? [];
  const canNest = !isOperator && nests(obj);

  const headerPart = html`
      <div class="detail-header">
        <h2>${o.name} ${renderRefChip(objectRef(o), t("ref_number", L))}</h2>
        <div class="action-buttons">
          ${!isOperator ? html`
            ${o.archived ? nothing : html`<ha-button appearance="filled" class="object-add-task" @click=${() => {
              void host._ui<MaintenanceTaskDialog>("maintenance-task-dialog")
                .then((d) => d?.openCreate(obj.entry_id));
            }}>${t("add_task", L)}</ha-button>`}
            <ha-button appearance="plain" @click=${() => {
              void host._ui<MaintenanceObjectDialog>("maintenance-object-dialog")
                .then((d) => d?.openEdit(obj.entry_id, o));
            }}>${t("edit", L)}</ha-button>
          ` : nothing}
          <div class="more-menu-wrapper">
            ${menuIsHa()
              ? renderHaMenu(html`<ha-icon-button slot="trigger" .disabled=${host._actionLoading} .label=${t("more_actions", L)} .path=${MORE_PATH}></ha-icon-button>`,
                  objMenuEntries(host, obj, canNest, isOperator, L, true))
              : html`<ha-icon-button .disabled=${host._actionLoading} .label=${t("more_actions", L)} .path=${MORE_PATH} @click=${() => host._toggleObjMenu()}></ha-icon-button>
                ${host._objMenuOpen ? renderPopupMenu(objMenuEntries(host, obj, canNest, isOperator, L, false), () => host._closeObjMenu()) : nothing}
                ${host._subObjMenu === "more" && canNest ? renderSubObjMenu(host, obj.entry_id, L) : nothing}`}
          </div>
        </div>
      </div>
      ${o.archived
        ? html`<p class="meta archived-meta"><ha-icon icon="mdi:archive-outline"></ha-icon> ${t("archived", L)}</p>`
        : nothing}
      ${o.paused
        ? html`<p class="meta paused-meta">
            <ha-icon icon="mdi:pause-circle-outline"></ha-icon>
            ${t("object_paused_badge", L)}${o.paused_until
              ? html` — ${t("paused_until_label", L)} ${formatDate(o.paused_until, L)}`
              : nothing}
          </p>`
        : nothing}
  `;
  const metaPart = html`
      ${o.manufacturer || o.model
        ? html`<p class="meta">${[o.manufacturer, o.model].filter(Boolean).join(" ")}</p>`
        : nothing}
      ${o.serial_number ? html`<p class="meta">${t("serial_number_label", L)}: ${o.serial_number}</p>` : nothing}
      ${renderLineageLink(host, o.predecessor_entry_id, t("object_replaces", L))}
      ${renderLineageLink(host, o.replaced_by_entry_id, t("object_replaced_by", L))}
      ${o.area_id
        ? html`<p class="meta">${t("area", L)}:
            <a href="#" class="object-area-link" @click=${(e: Event) => { e.preventDefault(); host._showArea(o.area_id!); }}
              >${areaDisplayName(o.area_id, host.hass?.areas, t("no_area", L))}</a></p>`
        : nothing}
      ${o.place
        ? html`<p class="meta place-meta">
            <ha-icon icon="mdi:map-marker-outline"></ha-icon>
            ${t("filter_place", L)}: ${o.place_name || o.place}${o.remind_on_site ? html` · ${t("remind_on_site", L)}` : nothing}
            ${o.place_missing ? html`<span class="place-missing-badge">${t("place_missing", L)}</span>` : nothing}
          </p>`
        : nothing}
      ${isSafeLink(o.documentation_url)
        ? html`<p class="meta">${t("documentation_url_label", L)}:
            <a href=${o.documentation_url} target="_blank" rel="noopener noreferrer">${o.documentation_url}</a>
          </p>`
        : (o.manual_docs || []).length
          ? html`<p class="meta">${t("documentation_url_label", L)}:
              ${o.manual_docs!.slice(0, 3).map(
                (m, i) => html`${i > 0 ? " · " : ""}<a href="#"
                  @click=${(e: Event) => { e.preventDefault(); host._openManualDoc(m); }}>${m.title}</a>`,
              )}${o.manual_docs!.length > 3
                ? html` … +${o.manual_docs!.length - 3}`
                : nothing}
            </p>`
          : nothing}
      ${o.installation_date ? html`<p class="meta">${t("installed", L)}: ${formatDate(o.installation_date, L)}</p>` : nothing}
      ${o.warranty_expiry ? renderWarrantyMeta(o.warranty_expiry, L) : nothing}
      ${o.notes
        ? html`<div class="object-notes">
            <div class="object-notes-label">${t("object_notes_label", L)}</div>
            <div class="object-notes-body">${renderNotesMarkdown(o.notes)}</div>
          </div>`
        : nothing}
  `;
  const childrenPart = html`
      ${kids.length ? renderObjectSection(host, "children", t("sub_objects", L), kids.length, () => html`
      <h3 class="sub-objects-head"><span>${t("sub_objects", L)} (${kids.length})</span>${canNest ? html`
        <span class="sub-object-add-wrap">
          ${menuIsHa()
            ? renderHaMenu(html`<ha-button slot="trigger" appearance="plain" class="add-sub-object">
                  <ha-icon icon="mdi:plus"></ha-icon> ${t("add_sub_object", L)}
                  <ha-icon icon="mdi:menu-down"></ha-icon>
                </ha-button>`, subObjEntries(host, obj.entry_id, L), { placement: "bottom-start" })
            : html`<ha-button appearance="plain" class="add-sub-object" @click=${() => host._toggleSubObjMenu("head")}>
                <ha-icon icon="mdi:plus"></ha-icon> ${t("add_sub_object", L)}
                <ha-icon icon="mdi:menu-down"></ha-icon>
              </ha-button>
              ${host._subObjMenu === "head" ? renderSubObjMenu(host, obj.entry_id, L) : nothing}`}
        </span>` : nothing}</h3>
      <div class="objects-grid sub-objects">${kids.map((k) => renderObjectCard(host, k, tree))}</div>
      `) : nothing}
  `;
  const tasksPart = html`
      ${renderObjectSection(host, "tasks", t("tasks", L), visibleTasks.length, () => html`
      <h3>${t("tasks", L)} (${visibleTasks.length})${archivedInObj > 0 ? html`
        <ha-button
          class="archived-toggle ${host._showArchived ? "active" : ""}"
          appearance="plain"
          @click=${() => { host._showArchived = !host._showArchived; }}
        >
          <ha-icon icon="mdi:archive-outline"></ha-icon>
          ${host._showArchived ? t("hide_archived", L) : `${t("show_archived", L)} (${archivedInObj})`}
        </ha-button>` : nothing}</h3>
      ${obj.tasks.length === 0
        ? html`<div class="empty-state-centered">
            <p class="empty">${t("no_tasks_yet", L)}</p>
            ${isOperator || o.archived ? nothing : html`<ha-button appearance="filled" class="add-first-task" @click=${() => {
              void host._ui<MaintenanceTaskDialog>("maintenance-task-dialog")
                .then((d) => d?.openCreate(obj.entry_id));
            }}>${t("add_first_task", L)}</ha-button>`}
          </div>`
        : html`<div class="task-table object-tasks">${[...visibleTasks].sort((a, b) =>
            statusRank(a.status) - statusRank(b.status) || (a.days_until_due ?? 99999) - (b.days_until_due ?? 99999),
          ).map((task) => html`
            <div @click=${() => host._showTask(obj.entry_id, task.id)} class="task-row${!task.enabled ? ' task-disabled' : ''}${host._objectSplitActive() && task.id === host._selectedTaskId ? ' selected' : ''}">
              <span class="cell-badges">
                ${host._statusBadge(task)}
                ${!task.enabled ? html`<span class="badge-disabled">${t("disabled", L)}</span>` : nothing}
                ${task.nfc_tag_id ? html`<span class="nfc-badge" title="${t("nfc_linked", L)}"><ha-icon icon="mdi:nfc-variant"></ha-icon></span>` : nothing}
                ${task.document_count
                  ? html`<span class="doc-badge" title="${docBadgeTitle(task.document_count, L)}"><ha-icon icon="mdi:paperclip"></ha-icon>${task.document_count}</span>`
                  : nothing}
              </span>
              <span class="cell task-name" role="button" tabindex="0" @keydown=${clickOnActivationKey}>${host._listRef(obj.entry_id, task.id)}${renderTaskTitle(task.name, task.next_event_titles, triggerDetailText(task, host._lang))}</span>
              <span class="task-sub${taskUserIds(task).length ? '' : ' task-sub-empty'}">${renderUserBadge(task, (id) => host._userService?.getUserName(id) ?? null, (id) => host._userService?.getPerson(id) ?? null)}</span>
              <span class="cell type">${taskTypeLabel(task.type, L)}</span>
              <span class="due-cell">
                ${renderDueText(task.days_until_due, task.last_performed, L)}
                ${task.trigger_config
                  ? renderTriggerProgress(task, { trend: computeTrend(task, host._miniStatsData), lang: L })
                  : nothing}
                ${renderMiniSparkline(task, host._miniStatsData, host._lang)}
              </span>
              ${renderRowActions(host,
                L,
                () => host._openCompleteDialog(obj.entry_id, task.id, task.name, host._features.checklists ? task.checklist : undefined, host._features.adaptive && !!task.adaptive_config?.enabled),
                () => host._promptSkipTask(obj.entry_id, task.id),
                task.allow_skip,
                quickCompleteOn(task),
                completesItself(task),
                isInertTask(task),
                renderOrderButton(host, L, obj.entry_id, task),
              )}
            </div>
          `)}</div>`}
      `)}
  `;
  const docsPart = html`
      ${renderObjectSection(host, "documents", t("documents", L), typeof o.document_count === "number" ? o.document_count : null, () => html`
      <maintenance-documents-section
        .hass=${host.hass}
        .entryId=${sectionId}
        .canWrite=${!isOperator}
      ></maintenance-documents-section>
      `)}
  `;
  const partsPart = html`
      ${(obj.parts || []).length || !isOperator ? renderObjectSection(host, "parts", t("parts_section", L), (obj.parts || []).length, () => html`
      <maintenance-parts-section
        .hass=${host.hass}
        .entryId=${sectionId}
        .parts=${obj.parts || []}
        .canWrite=${!isOperator}
        .currencySymbol=${host._currencySymbol}
        .partsCostMode=${host._partsCostMode}
        .fleet=${!!o.battery_fleet}
        .moveTargets=${host._objects
          .filter((x) => x.entry_id !== sectionId && !x.object.battery_fleet && !x.object.archived_at)
          .map((x) => ({ entry_id: x.entry_id, name: x.object.name }))
          .sort((a, b) => a.name.localeCompare(b.name))}
        @parts-changed=${() => host._loadData()}
      ></maintenance-parts-section>
      `) : nothing}
  `;
  const historyPart = html`
      ${obj.tasks.some(mayHaveLifecycleHistory) ? renderObjectSection(host, "history", t("object_history_section", L), null, () => html`
      <maintenance-object-history-section
        .hass=${host.hass}
        .entryId=${sectionId}
        .object=${o}
        .tasks=${obj.tasks}
        .currencySymbol=${host._currencySymbol}
        .userName=${(id: string) => host._userService?.getUserName(id) ?? null}
        @open-task=${(e: CustomEvent<{ taskId: string }>) => host._showTask(obj.entry_id, e.detail.taskId)}
      ></maintenance-object-history-section>
      `) : nothing}
  `;

  // Wide: the work on the left (sub-objects, tasks, history), what
  // the object is and has on the right (its data, documents, parts).
  const hasMeta = !!(o.manufacturer || o.model || o.serial_number || o.predecessor_entry_id || o.replaced_by_entry_id || o.area_id
    || o.place || isSafeLink(o.documentation_url) || (o.manual_docs || []).length || o.installation_date || o.warranty_expiry || o.notes);
  // 2.118 (D#85): what the object's template has learned since — asked
  // only for the real page (the warm-up copy has no entry id).
  const templatePart = o.template_id && !isOperator
    ? html`<maintenance-template-updates .hass=${host.hass} .entryId=${sectionId}
        @template-updates-applied=${() => host._loadData()}></maintenance-template-updates>`
    : nothing;
  const page = host.wide
    ? html`${headerPart}${templatePart}
        <div class="object-columns">
          <div class="object-col">${childrenPart}${tasksPart}${historyPart}</div>
          <div class="object-col">${hasMeta ? html`<div class="object-meta">${metaPart}</div>` : nothing}${docsPart}${partsPart}</div>
        </div>`
    : html`${headerPart}${templatePart}${metaPart}${childrenPart}${tasksPart}${docsPart}${partsPart}${historyPart}`;
  return html`<div class="detail-section">${page}</div>`;
}

/** #179: one foldable block of the object page. Open = the section renders
 *  itself (its own heading, buttons, list) with the chevron in the gutter
 *  beside its heading; collapsed = only a heading row (title, count,
 *  chevron) — the section's component is not in the DOM at all, so no
 *  thumbnails load and there is nothing to scroll past. A visit-only
 *  override (search hit, `?section=` link) opens a collapsed section
 *  without rewriting the saved set. Callers skip the block where the
 *  section itself would render nothing (parts for an operator without
 *  parts, history without a single entry) — a chevron beside nothing. */
function renderObjectSection(host: ObjectDetailHost, section: ObjectSection, title: string, count: number | null, body: () => unknown) {
  const L = host._lang;
  const open = host._objectSectionOverride === section || !host._objectSectionsCollapsed.has(section);
  const label = open ? t("section_collapse", L) : t("section_expand", L);
  return html`
    <div class="obj-section ${section} ${open ? "open" : "collapsed"}" data-section=${section}>
      <button class="obj-section-toggle" type="button"
        aria-expanded=${open ? "true" : "false"}
        aria-label=${label} title=${label}
        @click=${() => host._toggleObjectSection(section)}>
        <ha-icon icon=${open ? "mdi:chevron-up" : "mdi:chevron-down"}></ha-icon>
      </button>
      ${open
        ? html`<div class="obj-section-body">${body()}</div>`
        : html`<h3 class="obj-section-title" @click=${() => host._toggleObjectSection(section)}>
            ${title}${count !== null ? html`<span class="obj-section-count">${count}</span>` : nothing}
          </h3>`}
    </div>
  `;
}
