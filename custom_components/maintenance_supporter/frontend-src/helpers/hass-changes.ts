import type { ReactiveController, ReactiveControllerHost } from "lit";

/** Which `hass` changes a surface has to redraw for. Home Assistant hands
 *  every panel and card a new `hass` object on each state change anywhere
 *  in the home, sharing every other field with the one before; in a busy
 *  home that is many a second (perf 2026-11-02). */

/** A surface that draws no entity state of its own redraws for a change of
 *  only `states` at most this often. */
export const HASS_STATES_REDRAW_MS = 1000;

/** Whether `cur` differs from `old` in `states` and in nothing else. The
 *  same states with a new object (a copy) is not such a change: the caller
 *  redraws as before. */
export function onlyStatesChanged(old: object, cur: object): boolean {
  const a = old as Record<string, unknown>;
  const b = cur as Record<string, unknown>;
  if (a === b || a.states === b.states) return false;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (key !== "states" && a[key] !== b[key]) return false;
  }
  return true;
}

interface GateHost extends ReactiveControllerHost {
  readonly hasUpdated: boolean;
  /** False once the element was taken out of the page. */
  readonly isConnected?: boolean;
  hass?: object;
}

/** What a surface draws that is neither one of its own properties nor a
 *  field of `hass` other than `states`: the entities it lists and what it
 *  shows of them, and whatever else its draw reads (the day, a registry). A
 *  flat list; two of them are the same when every entry is (`===`). */
export type DrawnReads = readonly unknown[];

export function sameReads(a: DrawnReads | undefined, b: DrawnReads): boolean {
  if (!a || a.length !== b.length) return false;
  for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** That rule for one element (the panel and every card): from
 *  `shouldUpdate`, `hold()` keeps back an update whose only change is a
 *  `hass` with new `states`, until HASS_STATES_REDRAW_MS after the last
 *  draw; then it draws once with the newest `hass`. Any other change draws
 *  at once and, through `release()` in `willUpdate`, takes the held change
 *  along as the changed `hass`.
 *
 *  With `reads` (the settings page): a surface that can say what it draws
 *  from the states. Such a change is then held for as long as `reads` gives
 *  what it gave at the last draw, with no timer: nothing the surface shows
 *  has changed. When it gives something else the change draws at once. The
 *  host hands on a name-less `requestUpdate()` through `drawNext()`: such a
 *  request carries no changed property, so one that falls into the same
 *  update as a new `hass` would be held with it. */
export class StatesRedrawGate implements ReactiveController {
  /** The predecessor of the held change, handed on as the changed value. */
  private _held: object | undefined;
  private _timer = 0;
  private _lastDraw = 0;
  /** With `reads`: what it gave at the last draw. */
  private _drawn: DrawnReads | undefined;
  /** A draw was asked for outright (`drawNext`): the next update draws. */
  private _asked = false;
  /** Drawn while out of the page: back in it, the host is told of `hass`
   *  once more, so that what follows it (a subscription) starts then. */
  private _drawnAway = false;

  constructor(
    private readonly host: GateHost,
    private readonly reads?: (hass: object) => DrawnReads,
  ) {
    host.addController(this);
  }

  /** The next update draws whatever it carries (call from the host's
   *  `requestUpdate` when it was given no property name). */
  drawNext(): void {
    this._asked = true;
  }

  /** Whether to hold this update back (call from `shouldUpdate`). */
  hold(changed: Map<PropertyKey, unknown>): boolean {
    if (this._asked || !this.host.hasUpdated || changed.size !== 1 || !changed.has("hass")) return false;
    const old = changed.get("hass") as object | undefined;
    const cur = this.host.hass;
    if (!old || !cur || !onlyStatesChanged(old, cur)) return false;
    if (this.reads) {
      if (!sameReads(this._drawn, this.reads(cur))) return false;
      this._held ??= old;
      return true;
    }
    const wait = HASS_STATES_REDRAW_MS - (performance.now() - this._lastDraw);
    if (wait <= 0) return false;
    this._held ??= old;
    if (!this._timer && this.host.isConnected !== false) {
      this._timer = window.setTimeout(() => {
        this._timer = 0;
        this.host.requestUpdate();
      }, wait);
    }
    return true;
  }

  /** A held change goes with this update, whatever started it (call first
   *  in `willUpdate`). */
  release(changed: Map<PropertyKey, unknown>): void {
    if (this._held) {
      if (!changed.has("hass")) changed.set("hass", this._held);
      this._held = undefined;
    }
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = 0;
    }
  }

  /** Out of the page, a held change waits for the way back. Its timer drew
   *  the detached card or panel, which took the change for a start, loaded
   *  and subscribed again, and nobody ended that (bug round 2026-12-22, K1). */
  hostDisconnected(): void {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = 0;
    }
  }

  hostConnected(): void {
    if (!this._held && !this._drawnAway) return;
    this._drawnAway = false;
    (this.host as unknown as { requestUpdate(name: string): void }).requestUpdate("hass");
  }

  /** An update that draws has begun: it is the one that was asked for. */
  hostUpdate(): void {
    this._asked = false;
  }

  hostUpdated(): void {
    this._lastDraw = performance.now();
    if (this.host.isConnected === false) this._drawnAway = true;
    if (this.reads && this.host.hass) this._drawn = this.reads(this.host.hass);
  }
}
