/** Progress renderers shared by the dashboard rows, the object-detail view and
 *  the task-detail overview tab.
 *
 * These are pure of component state — everything they need is passed in — so
 * they live outside the panel (which keeps the 2.5k-line panel focused on
 * routing/data) yet still render into its shadow root, where the CSS lives.
 *
 * - renderTriggerProgress: a "current / target" bar for a sensor trigger
 *   (threshold / counter / state_change / runtime / compound).
 * - renderMiniSparkline: a tiny 60x20 trend line for overview rows.
 * - renderDaysProgress: the detailed last→next due bar for the detail view.
 */

import { html, nothing } from "lit";
import { t, formatDate, formatDueDays, formatLastDone, formatNumber, formatUnit, withUnit } from "../styles";
import { fmtVal, px } from "./chart-utils";
import { cycleSpanDays, daysProgress } from "../helpers/interval";
import { daysBetweenIso, stampMs } from "../helpers/ha-time";
import { compoundLogic, isCounterTrigger, isIdleRule, miniSeriesKey, primaryTriggerEntity, seriesEntity } from "../helpers/trigger-entities";
import type { MaintenanceTask, TaskRow, StatisticsPoint } from "../types";

const MINI_SPARKLINE_W = 60;
const MINI_SPARKLINE_H = 20;
const MAX_MINI_POINTS = 30;

export type TrendState = "approaching" | "stable" | "easing";
const TREND_GLYPHS: Record<TrendState, string> = { approaching: "\u2197", stable: "\u2192", easing: "\u2198" };

/** #150 follow-up: on narrow/tight rows the squeezed sparkline is unreadable
 *  — this reduces the same points to the one question the curve answered:
 *  is the value heading TOWARD the threshold, holding, or easing away?
 *  Direction is relative to the threshold (a dropping salt level and a
 *  rising runtime are both "approaching"). null = no arrow (no direction,
 *  compound, or fewer than two points). */
export function computeTrend(
  row: TaskRow | MaintenanceTask,
  miniStatsData: Map<string, StatisticsPoint[]>,
): TrendState | null {
  const tc = row.trigger_config;
  const entityId = primaryTriggerEntity(tc);
  // The battery fleet's row tells "N to replace", not one battery's curve.
  if (!tc || !entityId || row.battery_fleet_task) return null;
  let toward: 1 | -1;
  const type = tc.type || "threshold";
  if (type === "threshold") {
    if (tc.trigger_above != null && tc.trigger_below != null) {
      // Between two limits, the nearer one counts: a pressure falling to its
      // lower limit read as "easing" (bug round 2026-12-22, H8).
      const now = row.trigger_current_value;
      toward = now != null && now - tc.trigger_below < tc.trigger_above - now ? -1 : 1;
    }
    else if (tc.trigger_above != null) toward = 1;
    else if (tc.trigger_below != null) toward = -1;
    else return null; // discrete = / \u2260 levels have no gradient
  } else if (type === "counter" || type === "runtime" || type === "state_change") {
    toward = 1; // these accumulate toward their target
  } else {
    return null; // compound: conditions may point both ways
  }
  const statsPoints = miniStatsData.get(miniSeriesKey(seriesEntity(tc) ?? "", isCounterTrigger(tc))) || [];
  // Runtime and state_change accumulate SINCE the last completion — the
  // history's trigger_value is the count at the previous trigger, a point
  // from before the reset. Falling back to it read a freshly reset task
  // (100 h at the trigger, 20 h now) as "easing" while the hours climb
  // (bug review 2026-09-04). Recorder stats and the live value only.
  const resetsOnCompletion = type === "runtime" || type === "state_change";
  let points: { ts: number; val: number }[] =
    statsPoints.length >= 2
      ? statsPoints.map((p) => ({ ts: p.ts, val: p.val }))
      : resetsOnCompletion
        ? []
        : (row.history || [])
            .filter((h) => h.trigger_value != null)
            .map((h) => ({ ts: stampMs(h.timestamp), val: h.trigger_value as number }));
  if (row.trigger_current_value != null) points = [...points, { ts: Date.now(), val: row.trigger_current_value }];
  if (points.length < 2) return null;
  points.sort((a, b) => a.ts - b.ts);
  const vals = points.map((p) => p.val);
  const range = Math.max(...vals) - Math.min(...vals);
  const delta = vals[vals.length - 1] - vals[0];
  // Significance is judged against the JOURNEY to the threshold, not the
  // series' own noise band: a sensor crawling 50.0 -> 50.15 under a
  // 60-threshold is flat, even though that move spans most of its range.
  // A delta counter's series is the RAW reading (odometer), so its finish
  // line is baseline + interval — judged against the bare interval, a car
  // at 100 000 km with a 15 000 km service interval read "stable" forever
  // (bug review 2026-09-04).
  const counterTarget =
    tc.trigger_delta_mode && row.trigger_baseline_value != null && tc.trigger_target_value != null
      ? row.trigger_baseline_value + tc.trigger_target_value
      : tc.trigger_target_value;
  const target =
    type === "threshold" ? (toward > 0 ? tc.trigger_above : tc.trigger_below)
    : type === "counter" ? counterTarget
    : type === "runtime" ? tc.trigger_runtime_hours
    : tc.trigger_target_changes;
  const base = typeof target === "number" ? Math.max(Math.abs(target - vals[0]), range) : range;
  if (base === 0 || Math.abs(delta) < base * (typeof target === "number" ? 0.05 : 0.15)) return "stable";
  return Math.sign(delta) === toward ? "approaching" : "easing";
}

/** Whole days for a due-date reading (days left, fractional): a date later
 *  today reads as today, one 30 hours away as 2 days. */
export function dueDaysOf(daysLeft: number): number {
  return daysLeft > 0 ? Math.ceil(daysLeft) : Math.trunc(daysLeft) || 0;
}

/** Units a list row scales up, once the larger figure of its "a / b unit"
 *  label is big enough: seconds and minutes read as hours, metres as
 *  kilometres. */
const GLANCE_UNITS: Record<string, { from: number; factor: number; unit: string }> = {
  s: { from: 7200, factor: 3600, unit: "h" },
  min: { from: 120, factor: 60, unit: "h" },
  m: { from: 1000, factor: 1000, unit: "km" },
};

/** Both figures of a row's progress label in a unit that reads at a glance.
 *  A robot's filter counted in seconds read "484,512 / 0 s" (135 hours) and
 *  a car's interval in metres "0 / 300,000 m" (300 km) (prod look
 *  2026-11-23). The task's own page keeps the sensor's unit. */
export function glanceUnits(a: number, b: number, unit: string): { a: number; b: number; unit: string } {
  const g = GLANCE_UNITS[unit];
  if (!g || Math.max(Math.abs(a), Math.abs(b)) < g.from) return { a, b, unit };
  return { a: a / g.factor, b: b / g.factor, unit: g.unit };
}

/** An idle rule's days so far and its target, "2.3" and "7 days": the list
 *  row and the task page's rule card say the same. */
export function idleDaysText(quiet: number, target: number, lang?: string): { progress: string; target: string } {
  return { progress: formatNumber(Math.max(0, quiet), lang, { maximumFractionDigits: 1 }), target: formatUnit(target, "day", lang ?? "en") };
}

export function renderTriggerProgress(row: TaskRow | MaintenanceTask, opts?: { trend?: TrendState | null; lang?: string }) {
  const tc = row.trigger_config ?? null;
  if (!tc) return nothing;

  const triggerType = tc.type || "threshold";
  const unit = row.trigger_entity_info?.unit_of_measurement ?? "";

  let pct = 0;
  let label = "";
  // The unit of an "a / b unit" label: its own span, so a phone row can put
  // it on a second line instead of cutting it off (trigger check 2026-10-16).
  let labelUnit = "";

  if (triggerType === "threshold") {
    const val = row.trigger_current_value ?? null;
    if (val == null) return nothing;
    const above = tc.trigger_above;
    const below = tc.trigger_below;
    if (above != null && below != null) {
      // Both limits = a band the reading must stay inside (OR-ed on the
      // server): the bar measures the distance from the band's centre, so a
      // reading near EITHER edge fills it. Measuring from `below` up to
      // `above` painted a reading just under `below` as 0 % / green
      // although it had already triggered (bug review 2026-09-04).
      const mid = (above + below) / 2;
      const half = Math.abs(above - below) / 2 || 1;
      pct = Math.min(100, Math.max(0, (Math.abs(val - mid) / half) * 100));
      const nearer = Math.abs(val - above) <= Math.abs(val - below) ? above : below;
      const g = glanceUnits(val, nearer, unit);
      label = `${fmtVal(g.a, "", opts?.lang)} / ${formatNumber(g.b, opts?.lang)}`;
      labelUnit = g.unit;
    } else if (above != null) {
      // Progress toward the upper limit, from a sign-aware floor: 0 for a
      // positive limit; for a negative one (freezer "warn above −15 °C")
      // the entity's min or 2× the limit — anchoring at 0 put the floor
      // ABOVE the limit and rendered every safe reading as a full red bar
      // (bug review 2026-09-04).
      const entityMin = row.trigger_entity_info?.min;
      const low = above > 0 ? 0 : entityMin != null && entityMin < above ? entityMin : above < 0 ? 2 * above : -100;
      const range = above - low || 1;
      pct = Math.min(100, Math.max(0, ((val - low) / range) * 100));
      const g = glanceUnits(val, above, unit);
      label = `${fmtVal(g.a, "", opts?.lang)} / ${formatNumber(g.b, opts?.lang)}`;
      labelUnit = g.unit;
    } else if (below != null) {
      // Progress toward the lower limit (inverted: lower is worse), from a
      // sign-aware ceiling: the entity max, else 2× the limit for a
      // positive one and 0 for a negative one (2× a negative limit is BELOW
      // it). A fixed ceiling — val*2 made the bar wander with the reading.
      const entityMax = row.trigger_entity_info?.max;
      const high = entityMax != null && entityMax > below ? entityMax : below > 0 ? below * 2 : below < 0 ? 0 : 100;
      const range = high - below || 1;
      pct = Math.min(100, Math.max(0, ((high - val) / range) * 100));
      const g = glanceUnits(val, below, unit);
      label = `${fmtVal(g.a, "", opts?.lang)} / ${formatNumber(g.b, opts?.lang)}`;
      labelUnit = g.unit;
    } else if (tc.trigger_equals != null || tc.trigger_not_equals != null) {
      // Discrete = / ≠ levels have no meaningful gradient — binary bar,
      // same treatment as compound.
      const target = tc.trigger_equals != null ? `= ${fmtVal(tc.trigger_equals, unit, opts?.lang)}` : `≠ ${fmtVal(tc.trigger_not_equals ?? 0, unit, opts?.lang)}`;
      label = `${fmtVal(val, "", opts?.lang)} (${target})`;
      pct = row.trigger_active ? 100 : 0;
    } else {
      return nothing;
    }
  } else if (triggerType === "counter") {
    const target = tc.trigger_target_value || 1;
    let val: number | null;
    if (tc.trigger_delta_mode) {
      // Delta mode: NEVER fall back to the raw counter — a lifetime odometer
      // at 27,000 km with a 15,000 km interval would render as a full red
      // "27000/15000" bar right after adoption, before the baseline reaches
      // the read-model (issue #102). Compute from the baseline if the delta
      // itself isn't exposed yet; show nothing rather than lie.
      val = row.trigger_current_delta ?? null;
      if (val == null && row.trigger_baseline_value != null && row.trigger_current_value != null) {
        val = row.trigger_current_value - row.trigger_baseline_value;
      }
    } else {
      val = row.trigger_current_value ?? null;
    }
    if (val == null) return nothing;
    pct = Math.min(100, Math.max(0, (val / target) * 100));
    const g = glanceUnits(val, target, unit);
    label = `${fmtVal(g.a, "", opts?.lang)} / ${formatNumber(g.b, opts?.lang)}`;
    labelUnit = g.unit;
  } else if (triggerType === "state_change") {
    const target = tc.trigger_target_changes || 1;
    const val = row.trigger_current_value ?? null;
    if (val == null) return nothing;
    pct = Math.min(100, Math.max(0, (val / target) * 100));
    label = `${formatNumber(val, opts?.lang, 0)} / ${formatNumber(target, opts?.lang, 0)}`;
  } else if (triggerType === "runtime") {
    const target = tc.trigger_runtime_hours || 100;
    const val = row.trigger_current_value ?? null;
    if (val == null) return nothing;
    pct = Math.min(100, Math.max(0, (val / target) * 100));
    label = `${fmtVal(val, "", opts?.lang)}h / ${formatNumber(target, opts?.lang)}h`;
  } else if (triggerType === "due_date") {
    // The reading is the days left until the date the device reports: the
    // bar fills over the last month before the lead time runs out.
    const val = row.trigger_current_value ?? null;
    if (val == null) return nothing;
    const lead = tc.trigger_days_before ?? 0;
    pct = val <= lead ? 100 : Math.max(0, 100 - ((val - lead) / 30) * 100);
    label = formatDueDays(dueDaysOf(val), opts?.lang);
  } else if (triggerType === "idle") {
    const target = tc.trigger_idle_days ?? 0;
    const val = row.trigger_current_value ?? null;
    if (val == null || target <= 0) return nothing;
    pct = Math.min(100, Math.max(0, (val / target) * 100));
    const words = idleDaysText(val, target, opts?.lang);
    label = `${words.progress} / ${words.target}`;
  } else if (triggerType === "compound") {
    const logic = compoundLogic(tc);
    const condCount = tc.conditions?.length || 0;
    label = `${logic} (${condCount})`;
    pct = row.trigger_active ? 100 : 0;
  } else {
    return nothing;
  }

  // The battery-fleet task's sensor counts the batteries to replace against
  // an "above 0" limit — the generic label read "4.0 / 0 batteries", like a
  // broken ratio, and the zero limit's 100-wide scale painted an empty fleet
  // as a full red bar. Say what the number means and fill toward the count
  // that triggers.
  if (row.battery_fleet_task && triggerType === "threshold" && row.trigger_current_value != null) {
    const count = Math.round(row.trigger_current_value);
    const limit = tc.trigger_above ?? 0;
    pct = count > limit ? 100 : limit > 0 ? Math.max(0, (count / (limit + 1)) * 100) : 0;
    label = t("battery_fleet_progress", opts?.lang ?? "en").replace("{n}", formatNumber(count, opts?.lang, 0));
    labelUnit = "";
  }

  const triggerOverflow = pct >= 100;
  const barColor = pct > 90 ? "var(--error-color, #f44336)"
                 : pct > 70 ? "var(--warning-color, #ff9800)"
                 : "var(--primary-color)";

  return html`
    <div class="trigger-progress">
      <div class="trigger-progress-bar">
        <div class="trigger-progress-fill${triggerOverflow ? " overflow" : ""}" style="width:${pct}%;background:${barColor}"></div>
      </div>
      <span class="trigger-progress-label"><span class="trigger-progress-text"><span class="tp-num">${label}</span>${labelUnit
        ? html` <span class="tp-unit">${labelUnit}</span>`
        : nothing}</span>${opts?.trend
        ? html`<i class="trend-arrow trend-${opts.trend}" title="${t(`trend_${opts.trend}`, opts.lang ?? "en")}" aria-label="${t(`trend_${opts.trend}`, opts.lang ?? "en")}">${TREND_GLYPHS[opts.trend]}</i>`
        : nothing}</span>
    </div>
  `;
}

/** A mini sparkline for overview rows (tiny trend line). */
export function renderMiniSparkline(
  row: TaskRow | MaintenanceTask,
  miniStatsData: Map<string, StatisticsPoint[]>,
  lang: string,
) {
  const entityId = primaryTriggerEntity(row.trigger_config);
  // The battery fleet's row tells "N to replace", not one battery's curve.
  if (!entityId || row.battery_fleet_task) return nothing;

  // PRIMARY: HA recorder statistics (daily, last 14 days)
  const statsPoints = miniStatsData.get(miniSeriesKey(seriesEntity(row.trigger_config) ?? "", isCounterTrigger(row.trigger_config))) || [];

  let points: { ts: number; val: number }[] = [];

  if (statsPoints.length >= 2) {
    points = statsPoints.map((p) => ({ ts: p.ts, val: p.val }));
  } else {
    // FALLBACK: original behavior from task history
    if (!row.history) return nothing;
    // A rule on quiet days has no readings of its own to draw (F10-1).
    if (isIdleRule(row.trigger_config)) return nothing;
    for (const h of row.history) {
      if (h.trigger_value != null) {
        points.push({ ts: stampMs(h.timestamp), val: h.trigger_value });
      }
    }
  }

  if (row.trigger_current_value != null && !isIdleRule(row.trigger_config)) {
    points.push({ ts: Date.now(), val: row.trigger_current_value });
  }
  if (points.length < 2) return nothing;
  points.sort((a, b) => a.ts - b.ts);

  const W = MINI_SPARKLINE_W, H = MINI_SPARKLINE_H;
  const vals = points.map((p) => p.val);
  let minV = Math.min(...vals), maxV = Math.max(...vals);
  const range = maxV - minV || 1;
  minV -= range * 0.1; maxV += range * 0.1;
  const tsMin = points[0].ts, tsMax = points[points.length - 1].ts;
  const tsR = tsMax - tsMin || 1;

  const toX = (ts: number) => ((ts - tsMin) / tsR) * W;
  const toY = (v: number) => 2 + (1 - (v - minV) / (maxV - minV)) * (H - 4);

  // Downsample for tiny SVG
  let renderPoints = points;
  if (renderPoints.length > MAX_MINI_POINTS) {
    const step = Math.ceil(renderPoints.length / MAX_MINI_POINTS);
    renderPoints = renderPoints.filter((_, i) => i % step === 0 || i === renderPoints.length - 1);
  }

  const pts = renderPoints.map((p) => `${px(toX(p.ts))},${px(toY(p.val))}`).join(" ");
  // Match the detail chart's semantics: an actively-triggered sensor tints red.
  const stroke = row.trigger_active
    ? "var(--error-color, #f44336)"
    : "var(--primary-color)";

  return html`
    <svg class="mini-sparkline" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${t("chart_mini_sparkline", lang)}">
      <polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round" />
    </svg>
  `;
}

/** When a task was last done, "done 23 d ago", with the date as its tooltip
 *  (D#203) — or null for a task never done. The due column and the
 *  dashboard card share it (the card kept its own copy). */
export function renderLastDone(lastPerformed: string | null | undefined, lang: string, cls = "last-done") {
  const done = formatLastDone(lastPerformed, lang);
  return done
    ? html`<span class="${cls}" title="${t("last_performed", lang)}: ${formatDate(lastPerformed, lang)}">${done}</span>`
    : null;
}

/** The due column's text: days until due, or, for a task without a due date
 *  (manual, sensor-only, paused), when it was last done (D#203) — muted, so
 *  it never reads as a status. A bare dash only for a task never done. */
export function renderDueText(
  days: number | null | undefined,
  lastPerformed: string | null | undefined,
  lang: string,
  cls = "due-text",
) {
  const done = days == null ? renderLastDone(lastPerformed, lang, `${cls} last-done`) : null;
  return done ?? html`<span class="${cls}">${formatDueDays(days, lang)}</span>`;
}

/** A detailed days-progress bar (last performed → next due) for the detail view. */
export function renderDaysProgress(task: MaintenanceTask, lang: string) {
  const L = lang;
  // Unit-aware (issue #59): a "1 year" task has span ≈365 d, not 1 d. A
  // weekdays / nth-weekday / day-of-month / calendar task runs over one cycle
  // (#274).
  const cycle = cycleSpanDays(task);
  if (task.days_until_due == null || cycle <= 0) return nothing;

  // A task that needs its trigger too is due at the later of the two (#260):
  // its bar runs from the last time to that date.
  const legsSpan = task.trigger_config?.trigger_combinator === "all" && task.last_performed && task.next_due
    ? daysBetweenIso(task.last_performed.slice(0, 10), task.next_due)
    : null;
  const { pct, overflow: daysOverflow } = daysProgress(
    task.interval_days, task.days_until_due, task.interval_unit, legsSpan ?? cycle,
  );

  let barColor = "var(--success-color, #4caf50)";
  if (task.status === "overdue") barColor = "var(--error-color, #f44336)";
  else if (task.status === "due_soon") barColor = "var(--warning-color, #ff9800)";

  return html`
    <div class="days-progress">
      <div class="days-progress-labels">
        <span>${task.last_performed ? `${t("last_performed", L)}: ${formatDate(task.last_performed, L)}` : ""}</span>
        <span>${task.next_due ? `${t("next_due", L)}: ${formatDate(task.next_due, L)}` : ""}</span>
      </div>
      <div class="days-progress-bar" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100" aria-label="${t("days_progress", L)}">
        <div class="days-progress-fill${daysOverflow ? " overflow" : ""}" style="width:${pct}%;background:${barColor}"></div>
      </div>
      <div class="days-progress-text">${formatDueDays(task.days_until_due, L)}</div>
    </div>
  `;
}
