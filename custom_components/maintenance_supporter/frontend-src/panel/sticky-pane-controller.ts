/** Split view (2026-09-02): the docked detail pane is scroll-aware sticky
 * (helpers/sticky-pane). It never scrolls on its own; a pane taller than
 * the viewport is pinned by its bottom edge while scrolling down and by
 * its top edge while scrolling up. */

import type { ReactiveController } from "lit";
import { INITIAL_STICKY, nextStickyState, stickyStateOnSelect, stickyTop, type StickyState } from "../helpers/sticky-pane";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this controller reads and calls on the panel. */
export type StickyPaneHost = Pick<
  MaintenanceSupporterPanel,
  | "addController" | "shadowRoot"
>;

export class StickyPaneController implements ReactiveController {
  // Split view (2026-09-02): the docked detail pane is scroll-aware sticky
  // (helpers/sticky-pane) — it never scrolls on its own; a pane taller than
  // the viewport is pinned by its bottom edge while scrolling down and by
  // its top edge while scrolling up.
  private _state: StickyState = INITIAL_STICKY;
  private _selectPending = false;
  private _raf = 0;
  private _attached = false;
  private _observer: ResizeObserver | null = null;

  constructor(private readonly host: StickyPaneHost) {
    host.addController(this);
  }

  hostDisconnected(): void {
    this.detach();
  }

  /** Split view: (de)attach the scroll-aware docking of the detail pane and
   *  apply the current state to the just-rendered DOM. */
  sync(content: Element | null | undefined): void {
    const pane = this.host.shadowRoot?.querySelector<HTMLElement>(".split-pane");
    if (!pane || !content) {
      if (this._attached) this.detach();
      return;
    }
    if (!this._attached) {
      content.addEventListener("scroll", this._onScroll, { passive: true });
      window.addEventListener("resize", this._onScroll);
      if (typeof ResizeObserver !== "undefined") this._observer = new ResizeObserver(this._onScroll);
      this._attached = true;
    }
    // Observing an already-observed node is a no-op; a re-created pane
    // (split left and came back) gets picked up here.
    this._observer?.observe(pane);
    this._update();
  }

  detach(): void {
    this.host.shadowRoot?.querySelector(".content")?.removeEventListener("scroll", this._onScroll);
    window.removeEventListener("resize", this._onScroll);
    this._observer?.disconnect();
    this._observer = null;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    this._attached = false;
    this._state = INITIAL_STICKY;
    this._selectPending = false;
  }

  /** rAF-throttled scroll/resize/pane-resize handler for the docked pane. */
  private _onScroll = (): void => {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      this._update();
    });
  };

  /** Measure scroller/pane/list and apply the next docking state as inline
   *  `top` + `margin-top` on the (sticky) pane. */
  private _update(): void {
    const sr = this.host.shadowRoot;
    const content = sr?.querySelector<HTMLElement>(".content");
    const pane = sr?.querySelector<HTMLElement>(".split-pane");
    const layout = sr?.querySelector<HTMLElement>(".split-layout");
    const list = sr?.querySelector<HTMLElement>(".split-list");
    if (!content || !pane || !layout || !list) return;
    // Viewport y of the scroller's content origin — turns client rects
    // into scrollTop-space offsets.
    const origin = content.getBoundingClientRect().top - content.scrollTop;
    const m = {
      scrollTop: content.scrollTop,
      viewH: content.clientHeight,
      paneH: pane.offsetHeight,
      listH: list.offsetHeight,
      layoutTop: layout.getBoundingClientRect().top - origin,
      renderedTop: pane.getBoundingClientRect().top - origin,
    };
    // Fresh selection: the detail view fills in asynchronously (its own
    // update + WS loads), so keep re-parking on every pane resize until the
    // user scrolls — from then on the direction machine owns the state.
    if (this._selectPending && m.scrollTop === this._state.lastScrollTop) {
      this._state = stickyStateOnSelect(m);
    } else {
      this._selectPending = false;
      this._state = nextStickyState(this._state, m);
    }
    const next = this._state;
    // The create button floats at the list's right edge.
    const right = document.documentElement.clientWidth - list.getBoundingClientRect().right;
    list.style.setProperty("--ms-fab-right", `${Math.max(0, Math.round(right))}px`);
    pane.style.top = `${stickyTop(next.mode, m)}px`;
    pane.style.marginTop = next.marginTop > 0 ? `${next.marginTop}px` : "";
  }

  /** A new selection parks the pane where the user is looking, whatever the
   *  pane was doing before (see stickyStateOnSelect). */
  reset(): void {
    const content = this.host.shadowRoot?.querySelector<HTMLElement>(".content");
    this._state = { ...INITIAL_STICKY, lastScrollTop: content?.scrollTop ?? 0 };
    this._selectPending = true;
  }
}
