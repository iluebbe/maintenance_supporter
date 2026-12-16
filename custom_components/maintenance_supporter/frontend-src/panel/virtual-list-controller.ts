/** The scroll window of the overview's task list (large installs): only
 * the rows in view are in the DOM, spacers keep the scrollbar honest. The
 * window is recomputed from the scroll position of `.content`, once per
 * frame; panel/task-table.ts draws it and records what it drew here. */

import type { ReactiveController } from "lit";
import { computeWindow, RowHeights, sectionWindow } from "../helpers/virtual-window";
import { reactiveState } from "../helpers/controller-state";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this controller reads and calls on the panel. */
export type VirtualListHost = Pick<
  MaintenanceSupporterPanel,
  | "addController" | "requestUpdate" | "shadowRoot"
>;

export class VirtualListController implements ReactiveController {
  // Virtualized dashboard task table (large installs): only rows in the
  // scroll window are in the DOM; spacers keep the scrollbar honest. The
  // window is recomputed from `.content` scroll/resize (rAF-throttled).
  start = 0;
  end = 0; // 0 = uninitialized → initial slice
  /** Measured height of every row that has been on screen, by row key. */
  heights = new RowHeights();
  /** Row keys of the table in render order, and where the rendered slice
   *  starts, so a window pass can tell which row each element is. */
  keys: string[] = [];
  renderedStart = 0;
  /** Window moves since the last scroll/resize or list change (loop guard). */
  passes = 0;
  totalRows = 0;
  private _scrollAttached = false;
  raf = 0;
  /** The grouped list, windowed like the flat one: each open section's row
   *  keys in render order, the slice of each that is drawn, and the slices
   *  the last window pass asked for (by section label). */
  groups: Array<{ key: string; keys: string[] }> = [];
  groupDrawn: Array<readonly [number, number]> = [];
  groupWin: ReadonlyMap<string, readonly [number, number]> = new Map();
  groupHeights = new RowHeights();
  groupSig = "";
  contentScrollTop = 0;
  /** The virtual table's rendered slice, and the one last measured. */
  renderedSig = "";
  private _measuredSig = "";

  constructor(private readonly host: VirtualListHost) {
    host.addController(this);
    reactiveState(this, host, "virt", ["start", "end", "groupWin"]);
  }

  hostConnected(): void {
    window.addEventListener("resize", this.onScroll, { passive: true });
  }

  hostDisconnected(): void {
    window.removeEventListener("resize", this.onScroll);
    this.host.shadowRoot?.querySelector(".content")?.removeEventListener("scroll", this.onScroll);
    this._scrollAttached = false;
    // Back to 0 as well: a frame cancelled here left the handle set, and
    // the list re-attached later never measured again.
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** From the panel's `updated`: the scroll listener, once `.content`
   *  exists (lit keeps the node stable across renders). */
  attach(content: Element | null | undefined): void {
    if (content && !this._scrollAttached) {
      content.addEventListener("scroll", this.onScroll, { passive: true });
      this._scrollAttached = true;
    }
  }

  /** From the panel's `updated`, after each draw: reconcile the window with
   *  the just-rendered DOM (measures the new rows, clamps). Only sets state
   *  when the window actually moved, a bounded number of times per scroll,
   *  so this can't loop.
   *
   *  Measuring forces a layout: not after a `hass` change that drew the
   *  same slice of the same rows again (`hassOnly`). And not at once: the
   *  HA elements in fresh rows draw themselves only after the hook, so
   *  measuring there laid out a half-built list and the frame laid it out
   *  again (45-115 ms per list draw on a real home, perf 2026-11-02). The
   *  next frame measures the finished rows once. */
  measureAfterDraw(hassOnly: boolean): void {
    if (!hassOnly || this.renderedSig !== this._measuredSig) {
      this._measuredSig = this.renderedSig;
      this.schedule();
    }
  }

  /** rAF-throttled scroll/resize handler for the virtualized task table. */
  onScroll = (e?: Event): void => {
    // The offset as it scrolls: a change of page takes the list's from here.
    // Reading it then laid the whole list out once more on its way out
    // (style dirty from the tap), 15 ms on a phone (perf 2026-11-02).
    if (e?.currentTarget instanceof HTMLElement) this.contentScrollTop = e.currentTarget.scrollTop;
    this.passes = 0;
    this.schedule();
  };

  /** Reconcile the virtual window in the next frame, once per frame. */
  schedule(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.updateWindow();
    });
  }

  /** Recompute the rendered window of the virtualized task table from the
   *  live scroll position. No-op unless the virtual table is in the DOM. */
  updateWindow(): void {
    const content = this.host.shadowRoot?.querySelector<HTMLElement>(".content");
    const table = this.host.shadowRoot?.querySelector<HTMLElement>(".task-table.virtual");
    if (!content || !table) return;
    if (table.classList.contains("grouped")) {
      this._updateGroupedWindow(content, table);
      return;
    }
    // Every rendered row's height goes into the cache under its key (the
    // hidden sizer row is not a data row). The window then comes from the
    // real offsets of the rows above the scroll position, so scrolling down
    // lands on the right row however tall the rows before it were.
    this.heights.setWidth(table.clientWidth);
    const rendered = table.querySelectorAll<HTMLElement>(".task-row:not(.virt-sizer)");
    rendered.forEach((el, i) => {
      const key = this.keys[this.renderedStart + i];
      if (key !== undefined) this.heights.record(key, el.offsetHeight);
    });
    // From the sizer row: the rows start below the table's header row.
    const anchor = table.querySelector<HTMLElement>(".virt-sizer") ?? table;
    const listTop =
      anchor.getBoundingClientRect().top - content.getBoundingClientRect().top + content.scrollTop;
    const w = computeWindow({
      scrollTop: content.scrollTop,
      viewportHeight: content.clientHeight,
      listTop,
      offsets: this.heights.offsets(this.keys),
      total: this.totalRows,
    });
    if (w.start === this.start && w.end === this.end) return;
    // Each pass turns estimated heights into measured ones, so the window
    // settles within a few passes. The cap is insurance against a row whose
    // height depends on the window (a 125-task install froze on such a loop,
    // 2026-10-13): the window then holds until the next scroll.
    if (this.passes >= 8) return;
    this.passes++;
    this.start = w.start;
    this.end = w.end;
  }

  /** The grouped list's window pass: the same measuring, per section. Each
   *  section's rows start where its row block sits in the DOM (the cards and
   *  headers are all there), so a section's window is the flat one's with
   *  that block as the list top; a section well off screen draws no row. */
  private _updateGroupedWindow(content: HTMLElement, table: HTMLElement): void {
    const groups = this.groups;
    const sections = table.querySelectorAll<HTMLElement>(":scope > .group-section");
    const blocks = groups.map((_, i) => sections[i]?.querySelector<HTMLElement>(":scope > .group-rows") ?? null);
    const heights = this.groupHeights;
    heights.setWidth(table.clientWidth);
    blocks.forEach((block, i) => {
      const start = this.groupDrawn[i]?.[0] ?? 0;
      block?.querySelectorAll<HTMLElement>(":scope > .task-row").forEach((el, j) => {
        const key = groups[i].keys[start + j];
        if (key !== undefined) heights.record(key, el.offsetHeight);
      });
    });
    const origin = content.getBoundingClientRect().top - content.scrollTop;
    const next = new Map<string, readonly [number, number]>();
    blocks.forEach((block, i) => {
      const g = groups[i];
      if (!block || g.keys.length === 0) return;
      next.set(g.key, sectionWindow({
        scrollTop: content.scrollTop,
        viewportHeight: content.clientHeight,
        listTop: block.getBoundingClientRect().top - origin,
        offsets: heights.offsets(g.keys),
        total: g.keys.length,
      }));
    });
    const cur = this.groupWin;
    if (next.size === cur.size && [...next].every(([k, w]) => cur.get(k)?.[0] === w[0] && cur.get(k)?.[1] === w[1])) return;
    if (this.passes >= 8) return;
    this.passes++;
    this.groupWin = next;
  }
}
