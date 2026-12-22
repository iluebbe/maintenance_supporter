/** The panel's header: back arrow, breadcrumbs and the magnifier that
 * opens the global search. Rendered into the panel's own shadow root. */

import { html, nothing } from "lit";
import { t } from "../styles";
import { areaDisplayName } from "../helpers/area-history";
import { ancestorsOf } from "../helpers/object-tree";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";
import { clickOnActivationKey } from "../helpers/keyboard";

/** What this module reads and calls on the panel. */
export type HeaderHost = Pick<
  MaintenanceSupporterPanel,
  | "embedded" | "hass" | "narrow" | "_getObject" | "_getTask" | "_lang" | "_objects" | "_palette"
  | "_selectedAreaId" | "_selectedEntryId" | "_selectedTaskId" | "_showAllAreas" | "_showAllObjects" | "_showObject"
  | "_showOverview" | "_view"
>;

export const MDI_MAGNIFY = "M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z";

/** The magnifier that opens the global search (#171) — in the header
 *  wherever the header is on screen, in the overview's tab bar on wide
 *  screens (no header there), so it is one tap away on every view. */
export function renderSearchButton(host: HeaderHost, cls: string) {
  const L = host._lang;
  return html`<ha-icon-button
    class=${cls}
    .path=${MDI_MAGNIFY}
    .label=${t("search_open", L)}
    title=${t("search_open", L)}
    @click=${() => host._palette.show()}
  ></ha-icon-button>`;
}

export function renderHeader(host: HeaderHost) {
  const crumbs: { label: string; action?: () => void }[] = [
    { label: t("maintenance", host._lang), action: () => host._showOverview() },
  ];
  // #225: the objects this one sits inside, outermost first.
  const ancestors = (host._view === "object" || host._view === "task") && host._selectedEntryId
    ? ancestorsOf(host._objects, host._selectedEntryId)
    : [];
  for (const a of ancestors) crumbs.push({ label: a.object.name, action: () => host._showObject(a.entry_id) });
  if (host._view === "object" && host._selectedEntryId) {
    const obj = host._getObject(host._selectedEntryId);
    crumbs.push({ label: obj?.object.name || "Object" });
  }
  if (host._view === "task" && host._selectedEntryId && host._selectedTaskId) {
    const obj = host._getObject(host._selectedEntryId);
    crumbs.push({
      label: obj?.object.name || "Object",
      action: () => host._showObject(host._selectedEntryId!),
    });
    const task = host._getTask(host._selectedEntryId, host._selectedTaskId);
    crumbs.push({ label: task?.name || "Task" });
  }
  // The three lists name themselves here, All parts and All areas under
  // All objects, where their chips are: each page had a second back arrow
  // with its title right below this one (prod look 2026-11-23).
  if (host._view === "all_objects") crumbs.push({ label: t("all_objects", host._lang) });
  if (host._view === "all_parts" || host._view === "all_areas") {
    crumbs.push({ label: t("all_objects", host._lang), action: () => host._showAllObjects() });
    crumbs.push({ label: t(host._view, host._lang) });
  }
  if (host._view === "area" && host._selectedAreaId) {
    crumbs.push({ label: t("all_objects", host._lang), action: () => host._showAllObjects() });
    crumbs.push({ label: t("all_areas", host._lang), action: () => host._showAllAreas() });
    crumbs.push({ label: areaDisplayName(host._selectedAreaId, host.hass?.areas, t("no_area", host._lang)) });
  }

  return html`
    <div class="header">
      ${host.narrow && !host.embedded ? html`<ha-menu-button .hass=${host.hass} .narrow=${host.narrow}></ha-menu-button>` : nothing}
      ${host._view !== "overview"
        ? html`<ha-icon-button
            .label=${t("back", host._lang)}
            .path=${"M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z"}
            @click=${() => {
              if (host._view === "task") host._showObject(host._selectedEntryId!);
              else if (host._view === "area") host._showAllAreas();
              else if (host._view === "all_parts" || host._view === "all_areas") host._showAllObjects();
              // #225: a sub-object's page goes up to the object it is in.
              else if (host._view === "object" && ancestors.length) host._showObject(ancestors[ancestors.length - 1].entry_id);
              else host._showOverview(true);
            }}
          ></ha-icon-button>`
        : nothing}
      <div class="breadcrumbs">
        ${/* On a phone: the title alone, as Home Assistant's own
             sub-pages show it (the back arrow climbs) — the parents had
             shrunk to nothing between their slashes. */
        (host.narrow ? crumbs.slice(-1) : crumbs).map(
          (c, i) => html`
            ${i > 0 ? html`<span class="sep">/</span>` : nothing}
            ${c.action
              ? html`<a role="button" tabindex="0" @keydown=${clickOnActivationKey} @click=${c.action}>${c.label}</a>`
              : html`<span class="current">${c.label}</span>`}
          `
        )}
      </div>
      ${renderSearchButton(host, "header-search")}
    </div>
  `;
}
