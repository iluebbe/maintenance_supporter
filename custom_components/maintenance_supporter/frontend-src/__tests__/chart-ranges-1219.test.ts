/**
 * The task page's sensor chart and its range chips. Found 19.12.2026 on an
 * instance whose statistics had ended months before: 90 days chosen, nine
 * days drawn, the year switched off.
 *
 *   - whether a series is recorder history is told per window. One mark per
 *     sensor told of whichever window was fetched last, so a year of
 *     statistics taken from the cache was drawn under "no long-term
 *     statistics" and ended where the statistics end, without today's point
 *   - a series that starts inside its window switches the longer ranges off
 *     only when no older statistics lie behind a gap
 */

import { expect, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import { StatisticsService } from "../statistics-service";
import { beginsInside } from "../renderers/chart-utils";
import { renderTriggerSection, type SparklineContext } from "../renderers/sparkline.js";
import { miniSeriesKey } from "../helpers/trigger-entities";
import type { MaintenanceTask, StatisticsPoint } from "../types";
import { createMockHass, type SentMessage } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, task as panelTask } from "./_panel-utils.js";

const METER = "sensor.car_odometer";
const DAY = 86_400_000;
const RANGE_KEY = "msp-chart-range";

const daysBack = (msg: SentMessage): number =>
  Math.round((Date.now() - Date.parse(String((msg as unknown as { start_time: string }).start_time))) / DAY);
const idsOf = (msg: SentMessage): string[] => (msg as unknown as { statistic_ids?: string[] }).statistic_ids ?? [];

/** Daily rows from 350 to 170 days ago: the statistics ended half a year ago. */
function oldRows() {
  return Array.from({ length: 181 }, (_, i) => ({
    start: Date.now() - (350 - i) * DAY,
    end: Date.now() - (349 - i) * DAY,
    state: 50_000 + i * 30,
  }));
}

/** A sensor with statistics in the year's window only, and the recorder's
 *  last nine days in front of them. `log` notes every request. */
function gapHandlers(log: string[] = [], rows = oldRows()) {
  return {
    "recorder/statistics_during_period": (msg: SentMessage) => {
      const mine = idsOf(msg).length === 1 && idsOf(msg)[0] === METER;
      if (mine) log.push(`statistics ${daysBack(msg)} d`);
      return mine && daysBack(msg) > 300 ? { [METER]: rows } : {};
    },
    "history/history_during_period": (msg: SentMessage) => {
      log.push(`history ${daysBack(msg)} d`);
      return { [METER]: [{ s: "55372", lu: (Date.now() - 9 * DAY) / 1000 }] };
    },
  };
}

function service(handlers: Record<string, (msg: SentMessage) => unknown>) {
  const { hass } = createMockHass({ handlers });
  return new StatisticsService(hass as never);
}

describe("chart ranges: where a series comes from, per window", () => {
  it("a window taken from the cache keeps its own answer", async () => {
    const svc = service(gapHandlers());
    await svc.getDetailStats(METER, true, 365);
    expect(svc.detailFromHistory(METER, true, 365)).to.equal(false);
    await svc.getDetailStats(METER, true, 90);
    expect(svc.detailFromHistory(METER, true, 90)).to.equal(true);
    const again = await svc.getDetailStats(METER, true, 365);
    expect(again.length, "the year's statistics, from the cache").to.equal(181);
    expect(svc.detailFromHistory(METER, true, 365), "the year is statistics, whatever was fetched since").to.equal(false);
    expect(svc.detailFromHistory(METER, true, 90)).to.equal(true);
  });

  it("the order the answers arrive in changes nothing", async () => {
    const svc = service(gapHandlers());
    // 90 days takes two requests (statistics, then history) and lands last.
    await Promise.all([svc.getDetailStats(METER, true, 90), svc.getDetailStats(METER, true, 365)]);
    expect(svc.detailFromHistory(METER, true, 365)).to.equal(false);
    expect(svc.detailFromHistory(METER, true, 90)).to.equal(true);
  });

  it("a window never fetched, or the other series of the sensor, is not history", async () => {
    const svc = service(gapHandlers());
    await svc.getDetailStats(METER, true, 90);
    expect(svc.detailFromHistory(METER, true, 30)).to.equal(false);
    expect(svc.detailFromHistory(METER, false, 90), "the level series was not fetched").to.equal(false);
    expect(svc.detailFromHistory("sensor.other", true, 90)).to.equal(false);
  });
});

describe("chart ranges: where a sensor's statistics begin", () => {
  it("answers from the longest range's statistics alone, once", async () => {
    const log: string[] = [];
    const rows = oldRows();
    const svc = service(gapHandlers(log, rows));
    expect(await svc.getStatisticsBegin(METER, true)).to.equal(rows[0].start);
    expect(await svc.getStatisticsBegin(METER, true)).to.equal(rows[0].start);
    expect(log, "one request, and none to the recorder's history").to.deep.equal(["statistics 365 d"]);
  });

  it("leaves the year's rows where the year's chip finds them", async () => {
    const log: string[] = [];
    const svc = service(gapHandlers(log));
    await svc.getStatisticsBegin(METER, true);
    const year = await svc.getDetailStats(METER, true, 365);
    expect(year.length).to.equal(181);
    expect(log).to.deep.equal(["statistics 365 d"]);
    expect(svc.detailFromHistory(METER, true, 365)).to.equal(false);
  });

  it("is null for a sensor without statistics, and asks no history for it", async () => {
    const log: string[] = [];
    const svc = service({
      "recorder/statistics_during_period": (msg) => { log.push(`statistics ${daysBack(msg)} d`); return {}; },
      "history/history_during_period": (msg) => { log.push(`history ${daysBack(msg)} d`); return {}; },
    });
    expect(await svc.getStatisticsBegin("binary_sensor.door", false)).to.equal(null);
    expect(await svc.getStatisticsBegin("binary_sensor.door", false)).to.equal(null);
    expect(log, "asked once, and never the recorder's history").to.deep.equal(["statistics 365 d"]);
  });

  it("asks again after the cache was cleared, and is null when the request fails", async () => {
    const log: string[] = [];
    const svc = service(gapHandlers(log));
    await svc.getStatisticsBegin(METER, true);
    svc.clearCache();
    await svc.getStatisticsBegin(METER, true);
    expect(log.length).to.equal(2);
    const broken = service({ "recorder/statistics_during_period": () => { throw new Error("down"); } });
    expect(await broken.getStatisticsBegin(METER, true)).to.equal(null);
  });
});

describe("chart ranges: beginsInside", () => {
  const now = Date.UTC(2026, 11, 19, 12);
  it("names the start of a series that begins well inside its window", () => {
    expect(beginsInside([{ ts: now - 9 * DAY }, { ts: now }], 30, now)).to.equal(now - 9 * DAY);
  });
  it("is null for a series that fills its window, to a day", () => {
    expect(beginsInside([{ ts: now - 30 * DAY }, { ts: now }], 30, now)).to.equal(null);
    expect(beginsInside([{ ts: now - 29 * DAY }, { ts: now }], 30, now)).to.equal(null);
    expect(beginsInside([{ ts: now - 29 * DAY + 1 }, { ts: now }], 30, now)).to.equal(now - 29 * DAY + 1);
  });
  it("is null without points or without their times", () => {
    expect(beginsInside([], 30, now)).to.equal(null);
    expect(beginsInside([{ v: 1 }] as never, 30, now)).to.equal(null);
  });
});

// ── the renderer ────────────────────────────────────────────────────────

function ctx(overrides: Partial<SparklineContext> = {}): SparklineContext {
  return {
    lang: "en",
    detailStatsData: new Map<string, StatisticsPoint[]>(),
    hasStatsService: true,
    isCounterEntity: () => true,
    rangeDays: 30,
    setRangeDays: () => undefined,
    hideOutliers: false,
    setHideOutliers: () => undefined,
    ...overrides,
  };
}

function counterTask(): MaintenanceTask {
  return {
    id: "t1", name: "Oil change", history: [], trigger_active: false,
    trigger_config: { type: "counter", entity_id: METER, trigger_target_value: 15_000, trigger_delta_mode: true },
    trigger_current_value: 55_372,
    trigger_baseline_value: 45_000,
  } as unknown as MaintenanceTask;
}

interface ChartEl extends HTMLElement {
  points: { ts: number; val: number }[];
  dataStart: number | null;
  updateComplete: Promise<unknown>;
}

async function mountSection(c: SparklineContext): Promise<{ host: HTMLElement; chart: ChartEl }> {
  const host = document.createElement("div");
  host.className = "chart-ranges-host";
  document.body.appendChild(host);
  render(renderTriggerSection(counterTask(), c), host);
  const chart = host.querySelector("maintenance-trigger-chart") as ChartEl;
  await chart.updateComplete;
  return { host, chart };
}

/** The range chips of a chart, by their days: whether each can be chosen. */
function chipsOpen(chart: ChartEl): Record<string, boolean> {
  const chips = [...chart.shadowRoot!.querySelectorAll<HTMLButtonElement>(".range-chip:not(.outlier-chip)")];
  return Object.fromEntries(["7", "30", "90", "365"].map((d, i) => [d, !chips[i].disabled]));
}

describe("chart ranges: the task page's chart", () => {
  afterEach(() => document.body.querySelectorAll(".chart-ranges-host").forEach((d) => d.remove()));

  const yearOfStatistics: StatisticsPoint[] = oldRows().map((r) => ({ ts: r.start, val: r.state }));
  const recorderDays = (): StatisticsPoint[] => [{ ts: Date.now() - 9 * DAY, val: 55_372 }, { ts: Date.now(), val: 55_372 }];

  it("draws statistics up to today and says nothing of the recorder", async () => {
    const asked: Array<[string, boolean]> = [];
    const { host, chart } = await mountSection(ctx({
      rangeDays: 365,
      detailStatsData: new Map([[METER, yearOfStatistics]]),
      fromHistory: (entityId, isCounter) => { asked.push([entityId, isCounter]); return false; },
    }));
    const last = [...chart.points].sort((a, b) => a.ts - b.ts).pop()!;
    expect(Date.now() - last.ts, "the line reaches today").to.be.lessThan(60_000);
    expect(last.val, "today's reading, counted from the baseline").to.equal(10_372);
    expect(host.querySelector(".chart-note")).to.not.exist;
    expect(asked.every(([id, counter]) => id === METER && counter), "asked for the counter series of the rule's sensor").to.equal(true);
    expect(asked.length).to.be.greaterThan(0);
  });

  it("keeps the note and adds no second end to a series of recorder history", async () => {
    const { host, chart } = await mountSection(ctx({
      rangeDays: 90,
      detailStatsData: new Map([[METER, recorderDays()]]),
      fromHistory: () => true,
    }));
    expect(chart.points.length).to.equal(2);
    expect(host.querySelector(".chart-note")).to.exist;
  });

  it("switches the longer ranges off over a series that starts inside its window", async () => {
    for (const statisticsBegin of [undefined, new Map<string, number | null>(), new Map<string, number | null>([[miniSeriesKey(METER, true), null]])]) {
      const { chart, host } = await mountSection(ctx({
        detailStatsData: new Map([[METER, recorderDays()]]), fromHistory: () => true, statisticsBegin,
      }));
      expect(chipsOpen(chart)).to.deep.equal({ "7": true, "30": true, "90": false, "365": false });
      host.remove();
    }
  });

  it("leaves them open when older statistics lie behind a gap", async () => {
    const begin = Date.now() - 350 * DAY;
    const { chart } = await mountSection(ctx({
      detailStatsData: new Map([[METER, recorderDays()]]),
      fromHistory: () => true,
      statisticsBegin: new Map([[miniSeriesKey(METER, true), begin]]),
    }));
    expect(chart.dataStart).to.equal(begin);
    expect(chipsOpen(chart)).to.deep.equal({ "7": true, "30": true, "90": true, "365": true });
  });

  it("goes by the counter's own series, not by the sensor's level series", async () => {
    const { chart } = await mountSection(ctx({
      detailStatsData: new Map([[METER, recorderDays()]]),
      fromHistory: () => true,
      statisticsBegin: new Map([[miniSeriesKey(METER, false), Date.now() - 350 * DAY]]),
    }));
    expect(chipsOpen(chart)["365"]).to.equal(false);
  });

  it("knows nothing of the longer ranges while the series fills its window", async () => {
    const { chart } = await mountSection(ctx({
      rangeDays: 7,
      detailStatsData: new Map([[METER, [{ ts: Date.now() - 7 * DAY, val: 55_372 }, { ts: Date.now(), val: 55_372 }]]]),
      fromHistory: () => true,
      statisticsBegin: new Map([[miniSeriesKey(METER, true), Date.now() - 350 * DAY]]),
    }));
    expect(chart.dataStart).to.equal(null);
    expect(chipsOpen(chart)).to.deep.equal({ "7": true, "30": true, "90": true, "365": true });
  });
});

// ── the panel ───────────────────────────────────────────────────────────

function deepAll(root: ParentNode, selector: string): Element[] {
  const out = [...root.querySelectorAll(selector)];
  for (const el of root.querySelectorAll("*")) if (el.shadowRoot) out.push(...deepAll(el.shadowRoot, selector));
  return out;
}

interface PanelEl extends HTMLElement {
  updateComplete: Promise<unknown>;
  _showTask: (entryId: string, taskId: string) => void;
  _setChartRange: (days: number) => void;
  _statisticsBegin: Map<string, number | null>;
}

function meterTask() {
  return panelTask({
    name: "Oil change", schedule_type: "sensor_based",
    trigger_config: { type: "counter", entity_id: METER, trigger_target_value: 15_000, trigger_delta_mode: true },
    trigger_current_value: 55_372, trigger_baseline_value: 45_000,
  });
}

async function openTask(handlers: Record<string, (msg: SentMessage) => unknown>): Promise<PanelEl> {
  resetTaskSeq();
  const t = meterTask();
  const { el } = await mountPanel([obj("e1", [t])], handlers);
  const panel = el as unknown as PanelEl;
  panel._showTask("e1", t.id);
  await panel.updateComplete;
  return panel;
}

const chartOf = (panel: PanelEl): ChartEl | undefined => deepAll(panel.shadowRoot!, "maintenance-trigger-chart")[0] as ChartEl | undefined;
const pointsOf = (panel: PanelEl): number => chartOf(panel)?.points.length ?? 0;
const noteOf = (panel: PanelEl): Element | undefined => deepAll(panel.shadowRoot!, ".chart-note")[0];

describe("chart ranges: on the task page", () => {
  beforeEach(() => localStorage.removeItem(RANGE_KEY));
  afterEach(() => localStorage.removeItem(RANGE_KEY));

  it("a year, 90 days, a year again: the year is drawn whole both times", async () => {
    const panel = await openTask(gapHandlers());
    panel._setChartRange(365);
    await waitUntil(() => pointsOf(panel) > 100, "the year's statistics");
    panel._setChartRange(90);
    await waitUntil(() => pointsOf(panel) === 2 && !!noteOf(panel), "90 days: the recorder's days, with the note");
    panel._setChartRange(365);
    await waitUntil(() => pointsOf(panel) > 100, "the year again, from the cache");
    await chartOf(panel)!.updateComplete;
    const last = [...chartOf(panel)!.points].sort((a, b) => a.ts - b.ts).pop()!;
    expect(Date.now() - last.ts, "the line reaches today").to.be.lessThan(60_000);
    expect(noteOf(panel), "no note about the recorder under statistics").to.not.exist;
  });

  it("opened at 30 days over a gap, the year can be chosen", async () => {
    const log: string[] = [];
    const panel = await openTask(gapHandlers(log));
    await waitUntil(() => pointsOf(panel) === 2, "the recorder's days");
    await waitUntil(() => panel._statisticsBegin.size === 1, "asked where the statistics begin");
    await panel.updateComplete;
    await chartOf(panel)!.updateComplete;
    expect(chipsOpen(chartOf(panel)!)["365"]).to.equal(true);
    expect(log.filter((l) => l === "statistics 365 d").length, "asked once").to.equal(1);
  });

  it("a sensor without any statistics keeps the longer ranges off", async () => {
    const panel = await openTask({
      "recorder/statistics_during_period": () => ({}),
      "history/history_during_period": () => ({ [METER]: [{ s: "55372", lu: (Date.now() - 9 * DAY) / 1000 }] }),
    });
    await waitUntil(() => pointsOf(panel) === 2, "the recorder's days");
    await waitUntil(() => panel._statisticsBegin.size === 1, "asked where the statistics begin");
    expect(panel._statisticsBegin.get(miniSeriesKey(METER, true))).to.equal(null);
    await panel.updateComplete;
    await chartOf(panel)!.updateComplete;
    expect(chipsOpen(chartOf(panel)!)).to.deep.equal({ "7": true, "30": true, "90": false, "365": false });
  });

  it("a series that fills its range asks nothing more", async () => {
    const log: string[] = [];
    const hourly = Array.from({ length: 121 }, (_, i) => ({ start: Date.now() - 30 * DAY + i * 6 * 3_600_000, state: 50_000 + i }));
    const panel = await openTask({
      "recorder/statistics_during_period": (msg) => {
        const mine = idsOf(msg).length === 1 && idsOf(msg)[0] === METER && (msg as unknown as { period: string }).period === "hour";
        if (idsOf(msg).includes(METER)) log.push(`statistics ${daysBack(msg)} d ${(msg as unknown as { period: string }).period}`);
        return mine ? { [METER]: hourly } : {};
      },
    });
    await waitUntil(() => pointsOf(panel) > 100, "the month's statistics");
    await new Promise((r) => setTimeout(r, 30));
    expect(panel._statisticsBegin.size).to.equal(0);
    expect(log.some((l) => l.startsWith("statistics 365 d"))).to.equal(false);
  });
});
