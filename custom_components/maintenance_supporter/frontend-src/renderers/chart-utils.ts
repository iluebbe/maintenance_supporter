/** Shared chart helpers: nice axis ticks and consistent number/date formats. */

import { formatDateShort, formatTimeOfDay, formatNumber, withUnit } from "../styles";
import { displayTimeZone, ymdIn } from "../helpers/ha-time";

/** SVG / CSS coordinate: one decimal, ALWAYS a dot — never a user-facing
 *  number. The only place outside styles.ts allowed to call toFixed (tripwire
 *  rule D); human-facing figures go through formatNumber. */
export function px(n: number): string {
  return n.toFixed(1);
}

/** Round axis ticks covering [min, max] — the classic "nice numbers" loop.
 *  Returns the tick values plus the (possibly widened) nice domain, so the
 *  chart can plot against the same bounds the labels describe. `integer`
 *  keeps the step at 1 or more: a count of changes read 0 / 0.5 / 1 / 1.5. */
export function niceTicks(
  min: number,
  max: number,
  targetCount = 4,
  integer = false,
): { ticks: number[]; niceMin: number; niceMax: number } {
  if (!isFinite(min) || !isFinite(max)) return { ticks: [], niceMin: 0, niceMax: 1 };
  if (min === max) {
    // Degenerate domain: pad around the value so the line isn't glued to an edge.
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const span = max - min;
  const step0 = Math.pow(10, Math.floor(Math.log10(span / Math.max(1, targetCount))));
  let step = step0;
  for (const m of [1, 2, 5, 10]) {
    step = step0 * m;
    if (span / step <= targetCount + 0.5) break;
  }
  if (integer && step < 1) step = 1;
  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  // Epsilon guards float drift (0.30000000000000004 style) at tick boundaries.
  for (let v = niceMin; v <= niceMax + step * 1e-6; v += step) {
    ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  }
  return { ticks, niceMin, niceMax };
}

/** Compact, consistent number format: 1.2M / 88k / 730 / 7.5 / 0.42 —
 *  decimal separator per the HA profile number format. */
export function fmtNum(v: number, lang?: string): string {
  const a = Math.abs(v);
  const max = (d: number) => ({ maximumFractionDigits: d });
  if (a >= 1_000_000) return formatNumber(v / 1_000_000, lang, max(a >= 10_000_000 ? 0 : 1)) + "M";
  if (a >= 10_000) return formatNumber(v / 1000, lang, max(0)) + "k";
  if (a >= 1000) return formatNumber(v / 1000, lang, max(1)) + "k";
  if (a >= 100) return formatNumber(v, lang, max(0));
  if (a >= 1) return formatNumber(v, lang, max(1));
  if (a === 0) return "0";
  return formatNumber(v, lang, max(2));
}

/** A reading with the decimals it has: none from 100 up, one from 1, two
 *  below 1 — "100 / 100 cycles", not "100.0", and a 0.01 h runtime target
 *  no longer reads "0" (trigger check 2026-10-16). Tooltips and the task
 *  page's progress use it, and so do the list rows. */
export function fmtVal(v: number, unit: string, lang?: string): string {
  const a = Math.abs(v);
  const s = formatNumber(v, lang, { maximumFractionDigits: a >= 100 ? 0 : a >= 1 || a === 0 ? 1 : 2 });
  return withUnit(s, unit, lang);
}

/** A y-axis tick with as many decimals as the tick step needs: a 0.005 step
 *  printed "0.01" twice. Large values keep fmtNum's k / M. */
export function fmtTick(v: number, step: number, lang?: string): string {
  if (Math.abs(v) >= 1000 || !(step > 0)) return fmtNum(v, lang);
  const digits = Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)));
  return formatNumber(v, lang, { maximumFractionDigits: digits });
}

/** An x-axis tick: the clock time when the plotted range is shorter than two
 *  days — every tick read "Oct 16" on a fresh install — else the date. */
export function fmtXTick(ts: number, lang: string, tsMin: number, tsMax: number): string {
  if (tsMax - tsMin < 2 * 86_400_000) return formatTimeOfDay(new Date(ts), lang);
  return fmtDateTick(ts, lang, needsYear(tsMin, tsMax));
}

/** Short date tick: "3. Juli" / "Jul 3", with year appended when the plotted
 *  range spans more than ~10 months (disambiguates "Jun … Feb" sequences). */
export function fmtDateTick(ts: number, lang: string, withYear: boolean): string {
  return formatDateShort(new Date(ts), lang, withYear);
}

/** Date+time for crosshair/tooltip labels — the clock half follows the HA
 *  profile time format (#163). */
export function fmtDateTime(ts: number, lang: string): string {
  const d = new Date(ts);
  return `${formatDateShort(d, lang)}, ${formatTimeOfDay(d, lang)}`;
}

/** Whether date ticks need the year: the range crosses a calendar-year
 *  boundary (a "Jun … Feb" sequence would otherwise read backwards) — in
 *  the zone the ticks are shown in. */
export function needsYear(tsMin: number, tsMax: number): boolean {
  if (!Number.isFinite(tsMin) || !Number.isFinite(tsMax)) return false;
  const zone = displayTimeZone();
  return ymdIn(tsMin, zone).slice(0, 4) !== ymdIn(tsMax, zone).slice(0, 4);
}

/** Whether a range chip would show nothing a shorter one does not: the
 *  data begin at `dataStart`, and a shorter chip of `chips` already reaches
 *  back to it (the recorder keeps ~10 days, so 30 days, 90 days and a year
 *  drew the same chart). Null `dataStart`: not known, every chip counts. */
export function rangeAddsNothing(days: number, chips: readonly number[], dataStart: number | null, now: number): boolean {
  if (dataStart === null || !Number.isFinite(dataStart)) return false;
  return chips.some((d) => d < days && now - d * 86_400_000 <= dataStart);
}

/** Where a series begins, when that lies well inside its window (more than
 *  a day after the window opens), else null: the series fills its window and
 *  says nothing of what a longer one would add. */
export function beginsInside(points: readonly { ts: number }[], days: number, now: number): number | null {
  let first = Infinity;
  for (const p of points) if (p.ts < first) first = p.ts;
  return Number.isFinite(first) && first > now - days * 86_400_000 + 86_400_000 ? first : null;
}

/** Evenly-spaced x-axis tick timestamps (first/last inclusive). */
export function timeTicks(tsMin: number, tsMax: number, count: number): number[] {
  if (count < 2 || tsMax <= tsMin) return [tsMin, tsMax];
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(tsMin + ((tsMax - tsMin) * i) / (count - 1));
  return out;
}
