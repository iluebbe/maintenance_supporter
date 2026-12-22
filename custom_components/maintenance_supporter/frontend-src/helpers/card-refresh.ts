/** When a section card asks the server for its numbers again.
 *
 *  The budget, vacation, groups and battery cards read them once per page: a
 *  dashboard that stays open showed the state of the morning, and a first
 *  request that failed (Home Assistant still starting) left "Loading…" until
 *  the page was reloaded (bug round 2026-12-22, K6). The parts list has asked
 *  once a minute since 2.126; this is that rule for the others.
 */

/** A change elsewhere reaches the card within this time. */
export const CARD_REFRESH_MS = 60_000;
/** After a request that failed. */
export const CARD_RETRY_MS = 5_000;

export class CardRefresh {
  private _askedAt = 0;
  private _out = false;
  private _failed = false;

  constructor(
    /** Asks the server; false when it failed. */
    private readonly read: () => Promise<boolean>,
    /** Somebody is typing or saving: not under their hands. */
    private readonly busy: () => boolean,
  ) {}

  /** Call from `updated` when `hass` changed (it does with every state
   *  change in the home, so no timer is needed). */
  sync(): void {
    if (this._out) return;
    if (this._askedAt) {
      if (Date.now() - this._askedAt < (this._failed ? CARD_RETRY_MS : CARD_REFRESH_MS)) return;
      if (this.busy()) return;
    }
    void this.run();
  }

  /** Ask now. */
  async run(): Promise<void> {
    this._out = true;
    try {
      this._failed = !(await this.read());
    } finally {
      this._out = false;
      this._askedAt = Date.now();
    }
  }
}
