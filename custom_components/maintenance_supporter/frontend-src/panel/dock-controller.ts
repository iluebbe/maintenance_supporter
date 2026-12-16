/** Escape closes the task docked beside a list (the dashboard from 1500 px,
 *  the object page), as it closes everything else that opens over or beside
 *  one. What is in front of it goes first: a dialog, a menu, the search, a
 *  field being typed in. */

import type { ReactiveController } from "lit";
import { isTyping } from "../helpers/keyboard";
import { layerOpen } from "../helpers/top-layer";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this controller reads and calls on the panel. */
export type DockHost = Pick<
  MaintenanceSupporterPanel,
  | "addController" | "_closeDockedTask" | "_moreMenuOpen" | "_palette"
>;

export class DockController implements ReactiveController {
  constructor(private readonly host: DockHost) {
    host.addController(this);
  }

  hostConnected(): void {
    window.addEventListener("keydown", this._onKeydown);
  }

  hostDisconnected(): void {
    window.removeEventListener("keydown", this._onKeydown);
  }

  private _onKeydown = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
    if (this.host._palette.open || this.host._moreMenuOpen || isTyping(e) || layerOpen()) return;
    if (this.host._closeDockedTask()) e.preventDefault();
  };
}
