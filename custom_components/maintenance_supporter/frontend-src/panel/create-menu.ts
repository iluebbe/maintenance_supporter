/** The one "Add" menu of the overview (#125) and the getting-started
 * chips above the list. */

import { html, nothing } from "lit";
import { t, countText } from "../styles";
import { LS_KEYS, lsGet, lsSet } from "../helpers/storage-keys";
import { menuIsHa, renderHaMenu, renderPopupMenu, type MenuEntry } from "../helpers/menu";
import { hasObjectForTask } from "../helpers/object-tree";
import type { MaintenanceObjectDialog } from "../components/object-dialog";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";
import { clickOnActivationKey } from "../helpers/keyboard";

/** What this module reads and calls on the panel. */
export type CreateMenuHost = Pick<
  MaintenanceSupporterPanel,
  | "requestUpdate" | "_batteryFleetSetupAvailable" | "_closeNewMenu" | "_gallery" | "_gsAdoptCount"
  | "_gsSetupsCount" | "_isYoungInstall" | "_newMenuOpen" | "_objects" | "_openAdoptProblemSensors"
  | "_openSuggestedSetups" | "_resetOffersCount" | "_selectedEntryId" | "_setupBatteryFleet" | "_toggleNewMenu" | "_ui"
>;

/** #125: the one "New ▾" menu replacing the six action buttons. Same
 *  popup pattern as the object/task menus. `fab`: the floating button at
 *  the window's bottom right, as on Home Assistant's list pages. */
export function renderNewMenu(host: CreateMenuHost, L: string, fab = false) {
  const button = (slot: boolean) => html`
    <ha-button appearance=${fab ? "accent" : "filled"} class="new-menu-button${fab ? " ms-fab" : ""}" size=${fab ? "large" : nothing} slot=${slot ? "trigger" : nothing}
      @click=${slot ? nothing : (e: Event) => { e.stopPropagation(); host._toggleNewMenu(); }}>
      <ha-icon icon="mdi:plus"></ha-icon> ${t("add", L)}
      <ha-icon icon="mdi:menu-down"></ha-icon>
    </ha-button>`;
  const entries: MenuEntry[] = [
    hasObjectForTask(host._objects) && { label: t("new_task", L), icon: "mdi:clipboard-plus-outline", action: () => void host._ui<MaintenanceTaskDialog>("maintenance-task-dialog").then((d) => d?.openCreate("", host._objects, host._selectedEntryId)) },
    { label: t("new_object", L).replace(/^\+\s*/, ""), icon: "mdi:package-variant-closed-plus", action: () => void host._ui<MaintenanceObjectDialog>("maintenance-object-dialog").then((d) => d?.openCreate()) },
    { label: t("templates_from", L), icon: "mdi:view-grid-plus-outline", action: () => void host._gallery.show() },
    "divider",
    { label: t("adopt_problem_button", L), icon: "mdi:alert-circle-check-outline", action: () => host._openAdoptProblemSensors() },
    { label: t("setups_button", L), icon: "mdi:auto-fix", action: () => host._openSuggestedSetups() },
    host._batteryFleetSetupAvailable && { label: t("battery_fleet_setup_button", L), icon: "mdi:battery-sync", action: () => void host._setupBatteryFleet() },
  ];
  return html`
    <div class="new-menu-wrapper${fab ? " ms-fab-wrapper" : ""}">
      ${menuIsHa()
        ? renderHaMenu(button(true), entries, fab ? { placement: "top-end" } : {})
        : html`${button(false)}${host._newMenuOpen ? renderPopupMenu(entries, () => host._closeNewMenu(), "new-menu-popup") : nothing}`}
    </div>
  `;
}

function gsDismissed(): Set<string> {
  try {
    return new Set(JSON.parse(lsGet(LS_KEYS.gettingStartedDismissed) || "[]"));
  } catch {
    return new Set();
  }
}

function dismissGettingStarted(host: CreateMenuHost, id: string): void {
  const next = gsDismissed();
  next.add(id);
  try { lsSet(LS_KEYS.gettingStartedDismissed, JSON.stringify([...next])); } catch { /* storage blocked */ }
  host.requestUpdate();
}

export function renderGettingStartedChips(host: CreateMenuHost, L: string) {
  const dismissed = gsDismissed();
  const young = host._isYoungInstall();
  const chips: { id: string; icon: string; text: string; run: () => void }[] = [];
  if (young && host._gsSetupsCount > 0 && !dismissed.has("setups")) {
    chips.push({
      id: "setups", icon: "mdi:auto-fix",
      text: countText("gs_setups_chip", "gs_setups_chip_one", host._gsSetupsCount, L),
      run: () => host._openSuggestedSetups(),
    });
  }
  if (young && host._gsAdoptCount > 0 && !dismissed.has("adopt")) {
    chips.push({
      id: "adopt", icon: "mdi:alert-circle-check-outline",
      text: countText("gs_adopt_chip", "gs_adopt_chip_one", host._gsAdoptCount, L),
      run: () => host._openAdoptProblemSensors(),
    });
  }
  if (host._resetOffersCount > 0 && !dismissed.has("resets")) {
    chips.push({
      id: "resets", icon: "mdi:counter",
      text: countText("gs_reset_chip", "gs_reset_chip_one", host._resetOffersCount, L),
      run: () => host._openSuggestedSetups(),
    });
  }
  if (host._batteryFleetSetupAvailable && !dismissed.has("fleet")) {
    chips.push({
      id: "fleet", icon: "mdi:battery-sync",
      text: t("gs_fleet_chip", L),
      run: () => host._setupBatteryFleet(),
    });
  }
  if (chips.length === 0) return nothing;
  return html`
    <div class="gs-chips-wrap">
      <div class="gs-chips-label">${t("gs_label", L)}</div>
      <div class="gs-chips">
        ${chips.map((c) => html`
          <div class="gs-chip" @click=${() => c.run()}>
            <ha-icon icon="${c.icon}"></ha-icon>
            <span role="button" tabindex="0" @keydown=${clickOnActivationKey}>${c.text}</span>
            <span class="gs-chip-x" title="${t("dismiss", L)}" aria-label=${t("dismiss", L)} role="button" tabindex="0" @keydown=${clickOnActivationKey}
              @click=${(e: Event) => { e.stopPropagation(); dismissGettingStarted(host, c.id); }}>
              <ha-icon icon="mdi:close"></ha-icon>
            </span>
          </div>
        `)}
      </div>
    </div>
  `;
}
