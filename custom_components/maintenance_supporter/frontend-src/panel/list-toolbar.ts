/** The task list's toolbar and the filter pane beside the list. The
 * filter state itself stays on the panel (saved views, deep links and the
 * rows read it). */

import { html, nothing } from "lit";
import { countText, t } from "../styles";
import { menuIsHa, renderHaMenu } from "../helpers/menu";
import { TASK_PRIORITIES_HIGH_FIRST } from "../helpers/task-choices";
import { selectField, selectIsHa } from "../helpers/select-field";
import { GROUP_BY_MODES, type GroupByMode, SORT_MODES, type SortMode, STATUS_FILTERS } from "./types";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this module reads and calls on the panel. */
export type ListToolbarHost = Pick<
  MaintenanceSupporterPanel,
  | "narrow" | "_activeViewId" | "_allLabels" | "_allPlaces" | "_applyView" | "_bulk" | "_clearFilters" | "_features"
  | "_filterLabel" | "_filterPaneOpen" | "_filterPlace" | "_filterPriority" | "_filterStatus" | "_filterUser"
  | "_groupByMode" | "_listSearch" | "_listSearchDraft" | "_onListSearchInput" | "_openSavedViewsDialog"
  | "_paneSections" | "_savedViews" | "_setGroupBy" | "_setListSearch" | "_setSortMode" | "_showArchived"
  | "_sortMode" | "_toggleFilterPane"
>;

/** The overview's toolbar as Home Assistant's list pages have it
 *  (Settings › Entities, 2026.11): Filters, selection mode, a search over
 *  the list, Group by and Sort by, one row of 32-px chips. The six
 *  dropdowns it replaces took two rows of 56 px, and HA's select showed an
 *  "All" choice as an empty field (2026-11-01). */
export function renderListToolbar(host: ListToolbarHost, total: number, activeFilters: number, isOperator: boolean, L: string) {
  const groupLabel: Record<GroupByMode, string> = {
    none: t("groupby_none", L), area: t("sort_area", L), group: t("sort_group", L), user: t("sort_assigned_user", L), object: t("object", L),
  };
  const sortLabel: Record<SortMode, string> = {
    due_date: t("sort_due_date", L), object: t("sort_object", L), type: t("sort_type", L), task_name: t("sort_task_name", L),
    area: t("sort_area", L), assigned_user: t("sort_assigned_user", L), group: t("sort_group", L),
  };
  const chip = (label: string, icon?: string, title?: string) => html`<button class="ms-chip" slot="trigger" type="button" title=${title ?? nothing} aria-label=${title ?? nothing}>
    ${icon ? html`<ha-icon icon=${icon}></ha-icon>` : nothing}${label ? html`<span>${label}</span>` : nothing}<ha-icon class="ms-chip-caret" icon="mdi:menu-down"></ha-icon></button>`;
  const groups = GROUP_BY_MODES.filter((g) => g !== "group" || host._features.groups);
  const sorts = SORT_MODES.filter((s) => s !== "group" || host._features.groups);
  const g = host._groupByMode;
  // On a phone the two chips carry an icon and the choice instead of
  // "Group by …" and "Sort by …": spelled out, they took a toolbar line
  // of their own and the first task started at 46 % of the screen (prod
  // look 2026-11-23). The words stay as the chips' names.
  const groupBy = g === "none" ? t("group_by_label", L) : `${t("group_by_label", L)} ${groupLabel[g]}`;
  const sortBy = t("beta_sort_by", L).replace("{sort}", sortLabel[host._sortMode]);
  return html`
    <div class="ms-toolbar">
      ${host._filterPaneOpen ? nothing : html`
        <button class="ms-chip ${activeFilters ? "active" : ""}" type="button" aria-expanded="false" @click=${() => host._toggleFilterPane()}>
          <ha-icon icon="mdi:filter-variant"></ha-icon><span>${t("beta_filters", L)}</span>
          ${activeFilters ? html`<span class="ms-chip-badge">${activeFilters}</span>` : nothing}
        </button>`}
      ${!isOperator && total > 0 ? html`
        <button class="ms-chip icon-only ${host._bulk.mode ? "active" : ""}" type="button" title=${t("bulk_select", L)} aria-label=${t("bulk_select", L)}
          aria-pressed=${host._bulk.mode ? "true" : "false"} @click=${() => host._bulk.toggleMode()}>
          <ha-icon icon="mdi:order-bool-ascending-variant"></ha-icon>
        </button>` : nothing}
      <label class="ms-search">
        <ha-icon icon="mdi:magnify"></ha-icon>
        <input type="search" .value=${host._listSearchDraft} placeholder=${countText("beta_search_tasks", "beta_search_tasks_one", total, L, "count")}
          aria-label=${countText("beta_search_tasks", "beta_search_tasks_one", total, L, "count")}
          @input=${(e: Event) => host._onListSearchInput((e.target as HTMLInputElement).value)} />
        ${host._listSearch || host._listSearchDraft ? html`<button class="ms-search-clear" type="button" aria-label=${t("clear", L)} title=${t("clear", L)}
          @click=${() => host._setListSearch("")}><ha-icon icon="mdi:close"></ha-icon></button>` : nothing}
      </label>
      ${menuIsHa()
        ? html`
          ${renderHaMenu(host.narrow ? chip(g === "none" ? "" : groupLabel[g], "mdi:format-list-group", groupBy) : chip(groupBy),
            groups.map((mode) => ({ label: groupLabel[mode], selected: mode === g, action: () => host._setGroupBy(mode) })), { cls: "ms-chip-menu" })}
          ${renderHaMenu(host.narrow ? chip(sortLabel[host._sortMode], "mdi:sort", sortBy) : chip(sortBy),
            sorts.map((mode) => ({ label: sortLabel[mode], selected: mode === host._sortMode, action: () => host._setSortMode(mode) })), { cls: "ms-chip-menu" })}`
        // Home Assistant has no ha-dropdown registered: the two choices
        // as plain dropdowns, so the list can still be grouped and sorted.
        : html`
          ${filterSelect(t("group_by_label", L), g, (e: Event) => host._setGroupBy((e.target as HTMLSelectElement).value as GroupByMode), html`
            ${groups.map((mode) => html`<option value=${mode} ?selected=${mode === g}>${groupLabel[mode]}</option>`)}`, "ms-toolbar-group")}
          ${filterSelect(t("sort_label", L), host._sortMode, (e: Event) => host._setSortMode((e.target as HTMLSelectElement).value as SortMode), html`
            ${sorts.map((mode) => html`<option value=${mode} ?selected=${mode === host._sortMode}>${sortLabel[mode]}</option>`)}`, "ms-toolbar-sort")}`}
    </div>
  `;
}

/** The filter pane beside the list, as Home Assistant's: a folding
 *  section per filter with its choices ticked on the right, the number of
 *  active filters on the Filters chip, one tap to clear them all. Our
 *  filters hold one choice each, so a tick replaces the last one and a
 *  second tap takes it back. Saved views and archived tasks join them. */
export function renderFilterPane(host: ListToolbarHost, people: Array<{ id: string; name: string | null }>, archivedCount: number, isOperator: boolean, L: string) {
  const option = (label: unknown, on: boolean, pick: () => void) => html`
    <button class="ms-pane-option ${on ? "on" : ""}" type="button" role="menuitemcheckbox" aria-checked=${on ? "true" : "false"} @click=${pick}>
      <span class="ms-pane-option-label">${label}</span>
      <ha-icon icon=${on ? "mdi:checkbox-marked" : "mdi:checkbox-blank-outline"}></ha-icon>
    </button>`;
  const section = (key: string, title: string, active: boolean, body: unknown) => html`
    <ha-expansion-panel class="ms-pane-section" .expanded=${active || host._paneSections.has(key)}
      @expanded-changed=${(e: CustomEvent<{ expanded: boolean }>) => {
        if (e.target !== e.currentTarget) return;
        const next = new Set(host._paneSections);
        if (e.detail.expanded) next.add(key);
        else next.delete(key);
        host._paneSections = next;
      }}>
      <div slot="header" class="ms-pane-section-head">${title}${active ? html`<span class="ms-chip-badge">1</span>` : nothing}</div>
      <div class="ms-pane-options">${body}</div>
    </ha-expansion-panel>`;
  const set = (apply: () => void) => () => { apply(); host._activeViewId = ""; };
  const anyActive = !!(host._filterStatus || host._filterUser || host._filterLabel || host._filterPlace || host._filterPriority || host._activeViewId);
  return html`
    <aside class="ms-filter-pane" aria-label=${t("beta_filters", L)}>
      <div class="ms-pane-head">
        <button class="ms-chip active" type="button" aria-expanded="true" @click=${() => host._toggleFilterPane()}>
          <ha-icon icon="mdi:filter-variant"></ha-icon><span>${t("beta_filters", L)}</span>
        </button>
        ${anyActive ? html`<ha-icon-button class="ms-pane-clear" .label=${t("beta_filters_clear", L)} title=${t("beta_filters_clear", L)}
          .path=${"M14.76,20.83L17.6,18L14.76,15.17L16.17,13.76L19,16.57L21.83,13.76L23.24,15.17L20.41,18L23.24,20.83L21.83,22.24L19,19.4L16.17,22.24L14.76,20.83M12,12V19.88C12.04,20.18 11.94,20.5 11.71,20.71C11.32,21.1 10.69,21.1 10.3,20.71L8.29,18.7C8.06,18.47 7.96,18.16 8,17.87V12H7.97L2.21,4.62C1.87,4.19 1.95,3.56 2.38,3.22C2.57,3.08 2.78,3 3,3H17C17.22,3 17.43,3.08 17.62,3.22C18.05,3.56 18.13,4.19 17.79,4.62L12.03,12H12Z"}
          @click=${() => host._clearFilters()}></ha-icon-button>` : nothing}
      </div>
      ${host._savedViews.length || !isOperator ? section("views", t("views_label", L), !!host._activeViewId, html`
        ${host._savedViews.map((v) => option(v.name, host._activeViewId === v.id, () => host._applyView(host._activeViewId === v.id ? "" : v.id)))}
        ${!isOperator ? html`<button class="ms-pane-link" type="button" @click=${() => host._openSavedViewsDialog()}>${t("views_manage", L)}</button>` : nothing}
      `) : nothing}
      ${section("status", t("beta_filter_status", L), !!host._filterStatus, STATUS_FILTERS.map((s) =>
        option(t(s, L), host._filterStatus === s, set(() => { host._filterStatus = host._filterStatus === s ? "" : s; }))))}
      ${section("user", t("user_label", L), !!host._filterUser, html`
        ${option(t("my_tasks", L), host._filterUser === "current_user", set(() => { host._filterUser = host._filterUser === "current_user" ? null : "current_user"; }))}
        ${people.map((p) => option(p.name ?? p.id, host._filterUser === p.id, set(() => { host._filterUser = host._filterUser === p.id ? null : p.id; })))}
      `)}
      ${host._allLabels.length ? section("label", t("label_filter", L), !!host._filterLabel, host._allLabels.map((lb) =>
        option(lb, host._filterLabel === lb, set(() => { host._filterLabel = host._filterLabel === lb ? null : lb; })))) : nothing}
      ${host._features.places && host._allPlaces.length ? section("place", t("filter_place", L), !!host._filterPlace, html`
        ${option(t("place_home", L), host._filterPlace === "home", set(() => { host._filterPlace = host._filterPlace === "home" ? "" : "home"; }))}
        ${host._allPlaces.map((pl) => option(pl.name, host._filterPlace === pl.id, set(() => { host._filterPlace = host._filterPlace === pl.id ? "" : pl.id; })))}
      `) : nothing}
      ${section("priority", t("priority", L), !!host._filterPriority, TASK_PRIORITIES_HIGH_FIRST.map((pr) =>
        option(t(`priority_${pr}`, L), host._filterPriority === pr, set(() => { host._filterPriority = host._filterPriority === pr ? "" : pr; }))))}
      ${archivedCount > 0 ? section("archived", t("show_archived", L), host._showArchived,
        option(`${t("show_archived", L)} (${archivedCount})`, host._showArchived, set(() => { host._showArchived = !host._showArchived; }))) : nothing}
    </aside>
  `;
}

/** One dropdown of a filter bar (the objects view's, the list toolbar's
 *  fallback): Home Assistant's own select carrying the caption as its
 *  label, or the native select under its small caption where HA has none
 *  registered. */
export function filterSelect(label: string, value: string, onChange: (e: Event) => void, options: unknown, cls = "") {
  const field = selectField({ label, value, onChange }, options);
  const name = `filter-field${cls ? " " + cls : ""}`;
  return selectIsHa()
    ? html`<div class=${name}>${field}</div>`
    : html`<label class=${name}><span class="filter-label">${label}</span>${field}</label>`;
}
