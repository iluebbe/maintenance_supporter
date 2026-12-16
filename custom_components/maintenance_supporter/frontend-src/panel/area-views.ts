/** The areas page and one area's page (#191): both are elements of a
 * lazy chunk, these only place them. */

import { html, nothing } from "lit";
import { t } from "../styles";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this module reads and calls on the panel. */
export type AreaViewsHost = Pick<
  MaintenanceSupporterPanel,
  | "hass" | "_currencySymbol" | "_ensureAreaUi" | "_lang" | "_objects" | "_selectedAreaId" | "_showAllObjects"
  | "_showAllParts" | "_showArchived" | "_showArea" | "_showObject" | "_showTask" | "_userService"
>;

export function renderAllAreas(host: AreaViewsHost) {
  const L = host._lang;
  host._ensureAreaUi();
  return html`
    <div class="sibling-views">
      <button class="sibling-view-chip" @click=${() => host._showAllObjects()}>
        <ha-icon icon="mdi:devices"></ha-icon> ${t("all_objects", L)}
      </button>
      <button class="sibling-view-chip" @click=${() => host._showAllParts()}>
        <ha-icon icon="mdi:package-variant-closed"></ha-icon> ${t("all_parts", L)}
      </button>
    </div>
    <maintenance-areas-view
      .hass=${host.hass}
      .objects=${host._objects}
      .showArchived=${host._showArchived}
      .currencySymbol=${host._currencySymbol}
      @open-area=${(e: CustomEvent<{ areaKey: string }>) => host._showArea(e.detail.areaKey)}
      @archived-toggle=${() => { host._showArchived = !host._showArchived; }}
    ></maintenance-areas-view>
  `;
}

export function renderArea(host: AreaViewsHost) {
  if (!host._selectedAreaId) return nothing;
  const L = host._lang;
  host._ensureAreaUi();
  return html`
    <maintenance-area-view
      .hass=${host.hass}
      .areaKey=${host._selectedAreaId}
      .objects=${host._objects}
      .showArchived=${host._showArchived}
      .currencySymbol=${host._currencySymbol}
      .userName=${(id: string) => host._userService?.getUserName(id) ?? null}
      @open-object=${(e: CustomEvent<{ entryId: string }>) => host._showObject(e.detail.entryId)}
      @open-task=${(e: CustomEvent<{ entryId: string; taskId: string }>) => host._showTask(e.detail.entryId, e.detail.taskId)}
    ></maintenance-area-view>
  `;
}
