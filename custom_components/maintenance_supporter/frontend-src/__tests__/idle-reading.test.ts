/**
 * Bug review 2026-12-05, F10-1: the reading of a rule on "nothing happened
 * for N days" is the days of quiet, not a value of the sensor it watches.
 *   - the row's small trend line is the sensor's own series, without the
 *     days as one more point (a water meter seemed to drop to zero)
 *   - without statistics there is no line of the days either
 *   - a firing's value is left out of the history and the trace, as a
 *     change count is ("Trigger value: 7 m³")
 *   - the classic look says the days as days, without the sensor's unit
 */

import { expect, fixture, html } from "@open-wc/testing";
import { nothing, render } from "lit";
import { isIdleRule, isStateRule, miniSeriesKey } from "../helpers/trigger-entities.js";
import { triggerValueText } from "../helpers/trigger-value.js";
import { renderMiniSparkline } from "../renderers/progress.js";
import type { HistoryEntry, StatisticsPoint, TaskRow } from "../types";

const DAY = 86400e3;
const METER = "sensor.water_meter";
const stats = (...vals: number[]) =>
  new Map([[miniSeriesKey(METER, false), vals.map((val, i) => ({ ts: Date.now() - (vals.length - i) * DAY, val })) as StatisticsPoint[]]]);

const row = (type: string, more: Record<string, unknown> = {}) =>
  ({ trigger_config: { type, entity_ids: [METER], trigger_idle_days: 7 }, trigger_current_value: 2.3, ...more }) as unknown as TaskRow;

async function pointsOf(task: TaskRow, data: Map<string, StatisticsPoint[]>): Promise<number> {
  const host = await fixture<HTMLDivElement>(html`<div></div>`);
  render(renderMiniSparkline(task, data, "en"), host);
  const line = host.querySelector("polyline");
  return line ? line.getAttribute("points")!.trim().split(/\s+/).length : 0;
}

describe("a rule on quiet days: its reading is days (bug review 2026-12-05, F10-1)", () => {
  it("knows the kind", () => {
    expect(isIdleRule({ type: "idle" })).to.equal(true);
    expect(isIdleRule({ type: "threshold" })).to.equal(false);
    expect(isIdleRule(null)).to.equal(false);
  });

  it("the small trend line is the meter's series alone", async () => {
    const data = stats(1520.1, 1521.7, 1523.4);
    expect(await pointsOf(row("idle"), data), "three days of the meter").to.equal(3);
    expect(await pointsOf(row("threshold"), data), "a threshold adds its reading of now").to.equal(4);
  });

  it("without statistics the days draw no line", () => {
    const history = [
      { type: "triggered", timestamp: new Date(Date.now() - 20 * DAY).toISOString(), trigger_value: 7 },
      { type: "triggered", timestamp: new Date(Date.now() - 5 * DAY).toISOString(), trigger_value: 7.2 },
    ];
    expect(renderMiniSparkline(row("idle", { history }), new Map(), "en") === nothing, "no line of days").to.equal(true);
    expect(renderMiniSparkline(row("threshold", { history }), new Map(), "en") === nothing, "a threshold draws its firings").to.equal(false);
  });

  it("a firing does not read as a value of the meter", () => {
    const firing = { type: "triggered", timestamp: new Date().toISOString(), trigger_value: 7 } as unknown as HistoryEntry;
    const idle = { trigger_config: { type: "idle" as const, entity_ids: [METER] } };
    expect(isStateRule(idle)).to.equal(true);
    expect(triggerValueText(firing, "en", { unit: "m³", stateRule: isStateRule(idle) })).to.equal("");
    const threshold = { trigger_config: { type: "threshold" as const, entity_ids: [METER] } };
    expect(triggerValueText(firing, "en", { unit: "m³", stateRule: isStateRule(threshold) })).to.contain("7 m³");
  });
});
