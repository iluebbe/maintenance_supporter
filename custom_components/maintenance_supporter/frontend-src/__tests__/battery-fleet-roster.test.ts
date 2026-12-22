/**
 * The battery fleet's full roster (discussion #113).
 *
 * The exclude control used to render only on rows in the `low` list, so a
 * device could be dismissed from the fleet ONLY while it was already nagging —
 * and by the time the reporter looked, the fleet task had auto-completed and
 * dropped the device from that list again, leaving no way to exclude it at
 * all. A robot vacuum that recharges itself has to be excludable while it is
 * perfectly healthy.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/battery-fleet-section.js";
import type { MaintenanceBatteryFleetSection } from "../components/battery-fleet-section";
import { createMockHass } from "./_test-utils.js";
import { formatDate, setProfilePrefs } from "../styles";
import { addDaysIso, haToday } from "../helpers/ha-time";
import { setViewport } from "@web/test-runner-commands";

const LOW = {
  entity_id: "sensor.lock_battery_plus", device_name: "Front Lock",
  battery_type: "AA", quantity: 2, level: 8, days_until: null,
};
const HEALTHY = {
  entity_id: "sensor.vacuum_battery_plus", device_name: "Robot Vacuum",
  battery_type: "Li-ion", quantity: 1, level: 96, days_until: null,
};

function overview(extra: Record<string, unknown> = {}) {
  return {
    available: true, has_battery_notes: true, configured: true, task_ok: true,
    total: 2,
    low: [LOW],
    soon: [],
    all: [
      { ...LOW, status: "low" },
      { ...HEALTHY, status: "ok" },
    ],
    needs_now: { AA: 2 }, needs_soon: {}, types: ["AA", "Li-ion"], excluded: [],
    ...extra,
  };
}

/** The fleet's actions are write tier — the section shows them to writers only. */
const ADMIN = { id: "u_admin", name: "Admin", is_admin: true };

async function mount(ov: unknown = overview(), history: Record<string, unknown> = {}, user: unknown = ADMIN) {
  const calls: Array<Record<string, unknown>> = [];
  const { hass, serviceCalls } = createMockHass({
    handlers: {
      "maintenance_supporter/battery_fleet/overview": () => ov,
      "maintenance_supporter/battery_fleet/overview_history": () => ({ series: history }),
      "maintenance_supporter/battery_fleet/set_excluded": (msg: Record<string, unknown>) => {
        calls.push(msg);
        return { success: true };
      },
      "maintenance_supporter/battery_fleet/set_included": (msg: Record<string, unknown>) => {
        calls.push(msg);
        return { success: true };
      },
      "maintenance_supporter/battery_fleet/set_track_self_charging": (msg: Record<string, unknown>) => {
        calls.push(msg);
        return { success: true };
      },
      "maintenance_supporter/battery_fleet/set_due_without_sensor": (msg: Record<string, unknown>) => {
        calls.push(msg);
        return { success: true };
      },
      "maintenance_supporter/battery_fleet/mark_replaced": (msg: Record<string, unknown>) => {
        calls.push(msg);
        return { marked: 1, pressed: 1, consumed: {} };
      },
      "maintenance_supporter/battery_fleet/record_replacement": (msg: Record<string, unknown>) => {
        calls.push(msg);
        return { recorded: true, already_recorded: false, consumed: { batt_aa: 2 } };
      },
    },
  });
  (hass as unknown as { user: unknown }).user = user;
  const el = await fixture<MaintenanceBatteryFleetSection>(
    html`<maintenance-battery-fleet-section .hass=${hass}></maintenance-battery-fleet-section>`,
  );
  await el.updateComplete;
  // The overview is fetched asynchronously on first hass update.
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
  return { el, calls, serviceCalls };
}

const roster = (el: MaintenanceBatteryFleetSection) => el.shadowRoot!.querySelector("details.bf-roster");

describe("battery fleet roster", () => {
  beforeEach(() => localStorage.removeItem("ms_bf_roster_sort"));

  it("lists a healthy device that appears in neither low nor soon", async () => {
    const { el } = await mount();
    const names = [...roster(el)!.querySelectorAll(".bf-dev")].map((n) => n.textContent?.trim());
    expect(names).to.deep.equal(["Front Lock", "Robot Vacuum"]);
  });

  it("offers exclude on the healthy device, which is the whole point", async () => {
    const { el, calls } = await mount();
    const rows = [...roster(el)!.querySelectorAll(".bf-row")];
    const vacuumRow = rows.find((r) => /Robot Vacuum/.test(r.textContent || ""));
    expect(vacuumRow, "the healthy device has no row").to.not.equal(undefined);

    const button = vacuumRow!.querySelector<HTMLButtonElement>("button.bf-exclude");
    expect(button, "a healthy device cannot be excluded").to.not.equal(null);
    button!.click();
    await el.updateComplete;

    expect(calls).to.have.lengthOf(1);
    expect(calls[0].entity_id).to.equal("sensor.vacuum_battery_plus");
    expect(calls[0].excluded).to.equal(true);
  });

  it("marks each row with its status so the list can be read at a glance", async () => {
    const { el } = await mount();
    const chips = [...roster(el)!.querySelectorAll(".bf-status")].map((n) => n.className);
    expect(chips.some((c) => c.includes("bf-low"))).to.equal(true);
    expect(chips.some((c) => c.includes("bf-ok"))).to.equal(true);
  });

  it("opens by default (D#162); a remembered collapse stays collapsed", async () => {
    try { localStorage.removeItem("msp-bf-roster-open"); } catch { /* ignore */ }
    const { el } = await mount();
    expect((roster(el) as HTMLDetailsElement).open).to.equal(true);
    try { localStorage.setItem("msp-bf-roster-open", "0"); } catch { /* ignore */ }
    const { el: el2 } = await mount();
    expect((roster(el2) as HTMLDetailsElement).open).to.equal(false);
    try { localStorage.removeItem("msp-bf-roster-open"); } catch { /* ignore */ }
  });

  it("lists the due-soon batteries as rows under the soon summary (D#162)", async () => {
    const soon = { ...HEALTHY, entity_id: "sensor.doorbell_battery_plus", device_name: "Doorbell", days_until: 12, can_mark_replaced: true, level: 40 };
    const { el } = await mount(overview({ total: 3, soon: [soon], needs_soon: { AA: 1 }, all: [{ ...LOW, status: "low" }, { ...soon, status: "soon" }, { ...HEALTHY, status: "ok" }] }));
    const rows = el.shadowRoot!.querySelectorAll(".bf-soon-rows .bf-row");
    expect(rows.length).to.equal(1);
    expect(rows[0].textContent).to.contain("Doorbell");
    expect(rows[0].querySelector(".bf-mark.bf-replaced"), "replaced action on the soon row").to.exist;
  });

  it("phone: the percentage sits on the name line and the Replaced action on line 2 - soon rows and roster alike (D#162, maisun's iPhone)", async () => {
    await setViewport({ width: 400, height: 860 });
    try {
      const soon = { ...HEALTHY, entity_id: "sensor.doorbell_battery_plus", device_name: "Doorbell", days_until: 12, can_mark_replaced: true, level: 13 };
      const { el } = await mount(overview({ total: 2, soon: [soon], needs_soon: { AA: 1 }, all: [{ ...soon, status: "soon" }, { ...HEALTHY, status: "ok" }] }));
      for (const scope of [".bf-soon-rows", ".bf-roster"]) {
        const row = [...el.shadowRoot!.querySelectorAll<HTMLElement>(`${scope} .bf-row`)].find((r) => /Doorbell/.test(r.textContent || ""))!;
        const level = row.querySelector<HTMLElement>(".bf-level")!;
        const btn = row.querySelector<HTMLElement>(".bf-mark.bf-replaced")!;
        const date = row.querySelector<HTMLElement>(".bf-predicted")!;
        expect(getComputedStyle(level).gridRowStart, `${scope}: percentage on the name line`).to.equal("1");
        expect(getComputedStyle(btn).gridRowStart, `${scope}: action on line 2`).to.equal("2");
        expect(getComputedStyle(btn).gridColumnStart, `${scope}: action in the percentage slot`).to.equal("7");
        expect(getComputedStyle(date).gridRowStart, `${scope}: date on line 2`).to.equal("2");
        const lr = level.getBoundingClientRect(), br = btn.getBoundingClientRect();
        expect(lr.bottom <= br.top + 1 || lr.right <= br.left + 1 || br.right <= lr.left + 1, `${scope}: no overlap between percentage and action`).to.equal(true);
      }
    } finally {
      await setViewport({ width: 800, height: 600 });
    }
  });

  it("the ~date tooltip names the lifetime and its source; a row with a level parks Replaced in the action column", async () => {
    const soon = { ...HEALTHY, entity_id: "sensor.doorbell_battery_plus", device_name: "Doorbell", days_until: 12, level: 40, can_mark_replaced: true, lifetime_months: 18, lifetime_source: "learned_model", lifetime_samples: 5 };
    const { el } = await mount(overview({ total: 2, all: [{ ...soon, status: "soon" }, { ...HEALTHY, status: "ok" }] }));
    const pred = el.shadowRoot!.querySelector<HTMLElement>(".bf-roster .bf-predicted")!;
    expect(pred.title).to.contain("18 months").and.to.contain("learned from 5 replacements on devices of this model");
    const btn = el.shadowRoot!.querySelector<HTMLElement>(".bf-roster .bf-row .bf-level + .bf-mark.bf-replaced")!;
    expect(btn, "replaced button follows the level cell").to.exist;
    expect(getComputedStyle(btn).gridColumnStart).to.equal("8");
  });

it("shows the predicted replacement date where a forecast exists (#114)", async () => {
    const soon = { ...HEALTHY, entity_id: "sensor.doorbell_battery_plus", device_name: "Doorbell", days_until: 12 };
    const { el } = await mount(overview({
      total: 3,
      all: [
        { ...LOW, status: "low" },          // no forecast left — nothing to show
        { ...soon, status: "soon" },
        { ...HEALTHY, status: "ok" },       // days_until null — nothing to show
      ],
    }));
    const rows = [...roster(el)!.querySelectorAll(".bf-row")];
    const withDate = rows.filter((r) => r.querySelector(".bf-predicted"));
    expect(withDate).to.have.lengthOf(1);
    expect(withDate[0].textContent).to.contain("Doorbell");
    const chip = withDate[0].querySelector(".bf-predicted")!;
    // Starts with the estimate tilde and contains a plausible year.
    expect(chip.textContent!.trim().startsWith("~")).to.equal(true);
    expect(chip.getAttribute("title")).to.match(/Expected around/);
  });

  it("marks a trend-based date and names source + confidence in the tooltip (#114 c)", async () => {
    const trendRow = {
      ...HEALTHY, entity_id: "sensor.cam_battery_plus", device_name: "Yard Cam",
      days_until: 21, predicted_source: "trend", prediction_confidence: "high",
    };
    const tableRow = {
      ...HEALTHY, entity_id: "sensor.bell_battery_plus", device_name: "Doorbell",
      days_until: 25, predicted_source: "typical", prediction_confidence: null,
    };
    const { el } = await mount(overview({
      total: 2,
      all: [{ ...trendRow, status: "soon" }, { ...tableRow, status: "soon" }],
    }));
    const chips = [...roster(el)!.querySelectorAll(".bf-predicted")];
    expect(chips).to.have.lengthOf(2);
    const trend = chips.find((c) => c.classList.contains("bf-trend"))!;
    expect(trend, "trend chip carries the marker class").to.exist;
    expect(trend.getAttribute("title")).to.match(/discharge trend/);
    expect(trend.getAttribute("title")).to.match(/high confidence/);
    const table = chips.find((c) => !c.classList.contains("bf-trend"))!;
    expect(table.getAttribute("title")).to.match(/Expected around/);
  });

  it("renders the predicted date in the HA profile date format, not the browser locale (#163)", async () => {
    // The chip used to go through a bare Intl.DateTimeFormat(lang) — an
    // English UI with Profile → Date format = DD/MM/YYYY still showed
    // 09/23/2026 — and the standalone card never fed the profile prefs into
    // formatDate at all. Both go through syncLocaleFromHass + formatDate now.
    const soon = { ...HEALTHY, entity_id: "sensor.doorbell_battery_plus", device_name: "Doorbell", days_until: 12 };
    const { hass } = createMockHass({
      handlers: {
        "maintenance_supporter/battery_fleet/overview": () =>
          overview({ total: 1, all: [{ ...soon, status: "soon" }] }),
        "maintenance_supporter/battery_fleet/overview_history": () => ({ series: {} }),
      },
    });
    (hass as unknown as { locale: unknown }).locale = { date_format: "DMY", time_format: "24" };
    try {
      const el = await fixture<MaintenanceBatteryFleetSection>(
        html`<maintenance-battery-fleet-section .hass=${hass}></maintenance-battery-fleet-section>`,
      );
      await el.updateComplete;
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
      const chip = roster(el)!.querySelector(".bf-predicted")!;
      // HA's day, not the browser's: between the two midnights they differ.
      const [y, m, d] = addDaysIso(haToday(), 12).split("-");
      expect(chip.textContent!.trim()).to.equal(`~${d}/${m}/${y}`);
    } finally {
      setProfilePrefs({ date_format: undefined, time_format: undefined }, null);
    }
  });

  it("renders nothing when an older backend sends no roster", async () => {
    const { all, ...withoutRoster } = overview() as Record<string, unknown>;
    void all;
    const { el } = await mount(withoutRoster);
    expect(roster(el)).to.equal(null);
  });

  async function openRoster(el: MaintenanceBatteryFleetSection) {
    const details = roster(el) as HTMLDetailsElement;
    details.open = true;
    details.dispatchEvent(new Event("toggle"));
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
  }

  it("draws a sparkline from the lazy history, with a dotted trend projection", async () => {
    const now = Math.floor(Date.now() / 1000);
    const trendRow = {
      ...HEALTHY, entity_id: "sensor.cam_battery_plus", device_name: "Yard Cam",
      days_until: 21, predicted_source: "trend", prediction_confidence: "high",
    };
    const points: [number, number][] = Array.from({ length: 30 }, (_, i) => [now - (30 - i) * 86400, 90 - i]);
    const { el } = await mount(
      overview({ total: 2, all: [{ ...trendRow, status: "soon" }, { ...HEALTHY, status: "ok" }] }),
      {
        "sensor.cam_battery_plus": { points, threshold: 20 },
        // The healthy row has history but NO trend — line yes, projection no.
        "sensor.vacuum_battery_plus": { points, threshold: 20 },
      },
    );
    await openRoster(el);
    const sparks = [...roster(el)!.querySelectorAll("svg.bf-spark")];
    expect(sparks).to.have.lengthOf(2);
    const camRow = [...roster(el)!.querySelectorAll(".bf-row")].find((r) => /Yard Cam/.test(r.textContent || ""))!;
    expect(camRow.querySelector(".bf-spark-line"), "the level line").to.not.equal(null);
    expect(camRow.querySelector(".bf-spark-proj"), "trend rows project to the threshold").to.not.equal(null);
    // An HTML element inside the svg is there and draws nothing (audit 2026-12-22).
    expect(camRow.querySelector(".bf-spark-proj")!.namespaceURI).to.equal("http://www.w3.org/2000/svg");
    const vacuumRow = [...roster(el)!.querySelectorAll(".bf-row")].find((r) => /Robot Vacuum/.test(r.textContent || ""))!;
    expect(vacuumRow.querySelector(".bf-spark-proj"), "no trend, no projection").to.equal(null);
  });

  it("one battery is counted as one", async () => {
    const { el } = await mount(overview({ total: 1, all: [{ ...HEALTHY, status: "ok" }] }));
    expect(el.shadowRoot!.querySelector(".bf-total")!.textContent).to.equal("1 battery tracked");
  });

  it("renders rows unchanged when a battery has no history", async () => {
    const { el } = await mount(overview(), {});
    await openRoster(el);
    expect(roster(el)!.querySelectorAll("svg.bf-spark")).to.have.lengthOf(0);
    expect(roster(el)!.querySelectorAll(".bf-row")).to.have.lengthOf(2);
  });

  it("defaults to urgency (issue #123): emptiest low first, then soonest forecast", async () => {
    const soonRow = {
      ...HEALTHY, entity_id: "sensor.bell_battery_plus", device_name: "Aaa Doorbell",
      days_until: 12, status: "soon",
    };
    // Two lows: Zz Sensor at 3 % must beat Front Lock at 8 % despite the name.
    const emptier = { ...LOW, entity_id: "sensor.zz_battery_plus", device_name: "Zz Sensor", level: 3 };
    // The backend delivers `all` name-sorted — the fixture mirrors that.
    const { el } = await mount(overview({
      total: 4,
      all: [{ ...soonRow }, { ...LOW, status: "low" }, { ...HEALTHY, status: "ok" }, { ...emptier, status: "low" }],
    }));
    await openRoster(el);
    const names = () => [...roster(el)!.querySelectorAll(".bf-dev")].map((n) => n.textContent?.trim());
    expect(names(), "urgency is the default; lows sort by level").to.deep.equal(
      ["Zz Sensor", "Front Lock", "Aaa Doorbell", "Robot Vacuum"],
    );

    const buttons = [...roster(el)!.querySelectorAll<HTMLButtonElement>("button.bf-sort")];
    expect(buttons).to.have.lengthOf(2);
    buttons[1].click(); // second chip = name mode
    await el.updateComplete;
    expect(names()).to.deep.equal(["Aaa Doorbell", "Front Lock", "Robot Vacuum", "Zz Sensor"]);
    expect(localStorage.getItem("ms_bf_roster_sort"), "the choice persists").to.equal("name");
    buttons[0].click();
    await el.updateComplete;
    expect(names()[0]).to.equal("Zz Sensor");
    expect(localStorage.getItem("ms_bf_roster_sort")).to.equal("urgency");
  });

  it("honours a previously stored sort choice on mount", async () => {
    localStorage.setItem("ms_bf_roster_sort", "name");
    const { el } = await mount();
    await openRoster(el);
    const active = roster(el)!.querySelector("button.bf-sort-active")!;
    expect(active.textContent).to.match(/name/i);
    localStorage.removeItem("ms_bf_roster_sort");
  });

  it("filters the roster via the shopping-line type chips", async () => {
    const { el } = await mount();
    const chip = el.shadowRoot!.querySelector<HTMLButtonElement>("button.bf-type-chip")!;
    expect(chip.textContent).to.contain("AA");
    chip.click();
    await el.updateComplete;
    expect((roster(el) as HTMLDetailsElement).open, "filtering opens the roster").to.equal(true);
    let names = [...roster(el)!.querySelectorAll(".bf-dev")].map((n) => n.textContent?.trim());
    expect(names).to.deep.equal(["Front Lock"], "only the AA device remains");
    chip.click();
    await el.updateComplete;
    names = [...roster(el)!.querySelectorAll(".bf-dev")].map((n) => n.textContent?.trim());
    expect(names).to.deep.equal(["Front Lock", "Robot Vacuum"], "clicking again clears the filter");
  });

  it("renders a level bar colored by charge", async () => {
    const { el } = await mount();
    await openRoster(el);
    const rows = [...roster(el)!.querySelectorAll(".bf-row")];
    const lockBar = rows.find((r) => /Front Lock/.test(r.textContent || ""))!.querySelector(".bf-bar-fill")!;
    const vacuumBar = rows.find((r) => /Robot Vacuum/.test(r.textContent || ""))!.querySelector(".bf-bar-fill")!;
    expect(lockBar.className).to.contain("bf-bar-bad"); // 8 %
    expect(vacuumBar.className).to.contain("bf-bar-good"); // 96 %
    expect((vacuumBar as HTMLElement).style.width).to.equal("96%");
  });

  it("colors the level bar against the battery's OWN threshold, not a fixed 20", async () => {
    const at30 = { ...HEALTHY, entity_id: "sensor.t1_battery_plus", device_name: "Thermo High", level: 30, low_threshold: 35 };
    const at50 = { ...HEALTHY, entity_id: "sensor.t2_battery_plus", device_name: "Thermo Mid", level: 50, low_threshold: 35 };
    const { el } = await mount(overview({
      total: 2,
      all: [{ ...at30, status: "ok" }, { ...at50, status: "ok" }],
    }));
    await openRoster(el);
    const rows = [...roster(el)!.querySelectorAll(".bf-row")];
    const bar30 = rows.find((r) => /Thermo High/.test(r.textContent || ""))!.querySelector(".bf-bar-fill")!;
    const bar50 = rows.find((r) => /Thermo Mid/.test(r.textContent || ""))!.querySelector(".bf-bar-fill")!;
    expect(bar30.className, "30 % is red when the note says low at 35").to.contain("bf-bar-bad");
    expect(bar50.className, "50 % sits in the 35+20 approach band").to.contain("bf-bar-warn");
  });

  it("offers a one-click record for a detected unrecorded swap (backend records + consumes, #181)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { el, calls, serviceCalls } = await mount(overview(), {
      "sensor.vacuum_battery_plus": {
        points: [[now - 86400, 15], [now - 43200, 100]] as [number, number][],
        threshold: 20,
        jump: { at: now - 43200, from: 15, to: 100, device_id: "dev123" },
      },
    });
    await openRoster(el);
    const btn = roster(el)!.querySelector<HTMLButtonElement>("button.bf-jump");
    expect(btn, "the jump chip renders").to.not.equal(null);
    expect(btn!.getAttribute("title")).to.match(/record this replacement/i);
    btn!.click();
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    // The panel no longer calls Battery Notes itself: the backend command
    // records the date AND consumes the type-part cells (one code path).
    expect(serviceCalls, "no direct service call from the panel").to.have.lengthOf(0);
    const recorded = calls.filter((c) => c.type === "maintenance_supporter/battery_fleet/record_replacement");
    expect(recorded).to.have.lengthOf(1);
    expect(recorded[0].entity_id).to.equal("sensor.vacuum_battery_plus");
    expect(String(recorded[0].replaced_at)).to.contain("T");
    expect(roster(el)!.querySelector("button.bf-jump"), "recorded → chip gone").to.equal(null);
  });

  it("labels the mark action on a low rechargeable as recharging, not replacing", async () => {
    const lowPack = { ...LOW, entity_id: "sensor.cam2_battery_plus", device_name: "Yard Cam 2", battery_type: "BATTERY PACK", rechargeable: true };
    const { el } = await mount(overview({
      total: 2,
      low: [LOW, lowPack],
      all: [{ ...LOW, status: "low" }, { ...lowPack, status: "low" }],
    }));
    const lowRows = [...el.shadowRoot!.querySelectorAll(".bf-rows")[0].querySelectorAll(".bf-row")];
    const packRow = lowRows.find((r) => /Yard Cam 2/.test(r.textContent || ""))!;
    const plainRow = lowRows.find((r) => /Front Lock/.test(r.textContent || ""))!;
    expect(packRow.querySelector("button.bf-mark:not(.bf-exclude)")!.getAttribute("title")).to.match(/recharged/i);
    expect(plainRow.querySelector("button.bf-mark:not(.bf-exclude)")!.getAttribute("title")).to.not.match(/recharged/i);
  });
});


describe("battery fleet manual include (#135)", () => {
  it("renders the add-battery picker inside the roster", async () => {
    const { el } = await mount();
    const details = roster(el)!;
    expect(details.querySelector(".bf-add ha-selector")).to.exist;
  });

  it("picking an entity sends set_included immediately", async () => {
    const { el, calls } = await mount();
    const selector = roster(el)!.querySelector(".bf-add ha-selector")!;
    selector.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: "sensor.side_gate_cell" } }),
    );
    await new Promise((r) => setTimeout(r, 0));
    const call = calls.find((c) => c.type === "maintenance_supporter/battery_fleet/set_included");
    expect(call).to.exist;
    expect(call!.entity_id).to.equal("sensor.side_gate_cell");
    expect(call!.included).to.equal(true);
  });

  it("an empty picker change is a no-op", async () => {
    const { el, calls } = await mount();
    const selector = roster(el)!.querySelector(".bf-add ha-selector")!;
    selector.dispatchEvent(new CustomEvent("value-changed", { detail: { value: "" } }));
    await new Promise((r) => setTimeout(r, 0));
    expect(calls.some((c) => c.type === "maintenance_supporter/battery_fleet/set_included")).to.equal(false);
  });
});


describe("battery fleet track-self-charging toggle (#135)", () => {
  const toggle = (el: MaintenanceBatteryFleetSection) =>
    roster(el)!.querySelector<HTMLInputElement>(".bf-track-self input");

  it("renders unchecked by default and reflects the server state", async () => {
    const { el } = await mount();
    expect(toggle(el)).to.exist;
    expect(toggle(el)!.checked).to.equal(false);

    const { el: el2 } = await mount(overview({ track_self_charging: true }));
    expect(toggle(el2)!.checked).to.equal(true);
  });

  it("checking it sends set_track_self_charging", async () => {
    const { el, calls } = await mount();
    toggle(el)!.click();
    await new Promise((r) => setTimeout(r, 0));
    const call = calls.find((c) => c.type === "maintenance_supporter/battery_fleet/set_track_self_charging");
    expect(call).to.exist;
    expect(call!.enabled).to.equal(true);
  });

  it("unchecking sends enabled=false", async () => {
    const { el, calls } = await mount(overview({ track_self_charging: true }));
    toggle(el)!.click();
    await new Promise((r) => setTimeout(r, 0));
    const call = calls.find((c) => c.type === "maintenance_supporter/battery_fleet/set_track_self_charging");
    expect(call).to.exist;
    expect(call!.enabled).to.equal(false);
  });
});


describe("battery fleet sensorless notes (discussion #162)", () => {
  // A Battery Notes note on a device that reports NO battery level: read
  // from its type sensor, no level, never offline, forecast-only.
  const NO_SENSOR_OK = {
    entity_id: "sensor.hall_temp_battery_type", device_name: "Hall Temp",
    battery_type: "CR2032", quantity: 1, level: null, days_until: 200,
    predicted_source: "typical", no_sensor: true, last_replaced: "2026-08-01",
  };
  const NO_SENSOR_DUE = {
    ...NO_SENSOR_OK, entity_id: "sensor.door_battery_type", device_name: "Door",
    days_until: -40, forecast_overdue: true,
  };
  const ov = () => overview({
    total: 3,
    low: [LOW, NO_SENSOR_DUE],
    all: [{ ...LOW, status: "low" }, { ...NO_SENSOR_DUE, status: "low" }, { ...NO_SENSOR_OK, status: "ok" }],
    needs_now: { AA: 2, CR2032: 1 },
    types: ["AA", "CR2032"],
  });
  const rowOf = (scope: Element, name: string) =>
    [...scope.querySelectorAll(".bf-row")].find((r) => new RegExp(name).test(r.textContent || ""))!;

  async function openRoster(el: MaintenanceBatteryFleetSection) {
    const details = roster(el) as HTMLDetailsElement;
    details.open = true;
    details.dispatchEvent(new Event("toggle"));
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
  }

  it("flags such rows with a No-sensor chip instead of a level, in the low list and the roster", async () => {
    const { el } = await mount(ov());
    await openRoster(el);
    const lowList = el.shadowRoot!.querySelectorAll(".bf-rows")[0];
    const due = rowOf(lowList, "Door");
    expect(due.querySelector(".bf-nosensor")!.textContent!.trim()).to.equal("No sensor");
    expect(due.querySelector(".bf-level"), "no percentage to show").to.equal(null);
    expect(due.querySelector(".bf-bar"), "no level bar").to.equal(null);
    expect(rowOf(lowList, "Front Lock").querySelector(".bf-nosensor"), "a normal row has no chip").to.equal(null);

    const r = roster(el)!;
    expect(rowOf(r, "Hall Temp").querySelector(".bf-nosensor")).to.not.equal(null);
    expect(rowOf(r, "Front Lock").querySelector(".bf-nosensor")).to.equal(null);
  });

  it("labels a due-by-forecast row Due (not Low) and keeps the passed date visible", async () => {
    const { el } = await mount(ov());
    await openRoster(el);
    const r = roster(el)!;
    expect(rowOf(r, "Door").querySelector(".bf-status")!.textContent!.trim()).to.equal("Due");
    expect(rowOf(r, "Front Lock").querySelector(".bf-status")!.textContent!.trim()).to.equal("Low");
    expect(rowOf(r, "Hall Temp").querySelector(".bf-status")!.textContent!.trim()).to.equal("Healthy");
    const date = rowOf(r, "Door").querySelector(".bf-predicted")!;
    expect(date.classList.contains("bf-overdue")).to.equal(true);
  });

  it("offers a Replaced action on every sensorless roster row that marks just that battery", async () => {
    const { el, calls } = await mount(ov());
    await openRoster(el);
    const r = roster(el)!;
    expect(rowOf(r, "Front Lock").querySelector("button.bf-mark:not(.bf-exclude)"), "sensor rows keep the jump-only slot").to.equal(null);
    const btn = rowOf(r, "Hall Temp").querySelector<HTMLButtonElement>("button.bf-mark:not(.bf-exclude)")!;
    expect(btn.getAttribute("title")).to.match(/replaced/i);
    expect(btn.classList.contains("bf-replaced"), "the Replaced action, not the low list's mark").to.equal(true);
    btn.click();
    await new Promise((r2) => setTimeout(r2, 0));
    const call = calls.find((c) => c.type === "maintenance_supporter/battery_fleet/mark_replaced");
    expect(call).to.exist;
    expect(call!.entity_ids).to.deep.equal(["sensor.hall_temp_battery_type"]);
  });

  it("offers the Replaced action on any Battery Notes row that has a replaced button — a low-only binary row too (D#162 follow-up)", async () => {
    // maisun's 30 Xiaomi devices: no level, but a Battery Notes low binary
    // and a replaced button → same action as a sensorless row.
    const LOW_ONLY = {
      entity_id: "binary_sensor.bathroom_window_battery_plus_low", device_name: "Bathroom Window",
      battery_type: "CR1632", quantity: 1, level: null, days_until: 0, forecast_overdue: true,
      predicted_source: "typical", can_mark_replaced: true, last_replaced: "2024-01-01",
    };
    const { el, calls } = await mount(overview({
      total: 2,
      soon: [LOW_ONLY],
      all: [{ ...LOW_ONLY, status: "soon" }, { ...LOW, status: "low" }],
      types: ["AA", "CR1632"],
    }));
    await openRoster(el);
    const r = roster(el)!;
    const btn = rowOf(r, "Bathroom Window").querySelector<HTMLButtonElement>("button.bf-replaced")!;
    expect(btn, "Replaced action on the low-only binary row").to.exist;
    expect(rowOf(r, "Bathroom Window").querySelector(".bf-nosensor"), "not a No-sensor row").to.equal(null);
    expect(rowOf(r, "Front Lock").querySelector("button.bf-replaced"), "no button reported → no action").to.equal(null);
    btn.click();
    await new Promise((r2) => setTimeout(r2, 0));
    const call = calls.find((c) => c.type === "maintenance_supporter/battery_fleet/mark_replaced");
    expect(call!.entity_ids).to.deep.equal(["binary_sensor.bathroom_window_battery_plus_low"]);
  });

  it("renders the due-without-sensor toggle ON by default (absent field = on) and sends the opt-out", async () => {
    const toggle = (e: MaintenanceBatteryFleetSection) =>
      roster(e)!.querySelector<HTMLInputElement>(".bf-due-nosensor input");
    const { el, calls } = await mount(ov());
    expect(toggle(el)!.checked, "absent → on").to.equal(true);
    const { el: off } = await mount(overview({ due_without_sensor: false }));
    expect(toggle(off)!.checked).to.equal(false);

    toggle(el)!.click();
    await new Promise((r) => setTimeout(r, 0));
    const call = calls.find((c) => c.type === "maintenance_supporter/battery_fleet/set_due_without_sensor");
    expect(call).to.exist;
    expect(call!.enabled).to.equal(false);
  });
});

describe("battery fleet: a household member without write access (audit 2026-09-29)", () => {
  it("sees the fleet but none of the write-tier actions", async () => {
    const member = { id: "u_member", name: "Anna", is_admin: false };
    const ov = overview({
      task_ok: false,
      excluded: [{ entity_id: "sensor.old_remote_battery", device_name: "Old remote" }],
    });
    const { el } = await mount(ov, {}, member);
    const sr = el.shadowRoot!;
    expect(sr.textContent, "the fleet itself is visible").to.contain("Front Lock");
    expect(sr.querySelectorAll("button.bf-mark"), "no mark / exclude / include / record").to.have.length(0);
    expect(sr.querySelector(".bf-actions"), "no mark all").to.equal(null);
    expect(sr.querySelector(".bf-repair ha-button"), "no repair").to.equal(null);
    expect(sr.querySelector(".bf-add"), "no add battery").to.equal(null);
    expect(sr.querySelector(".bf-track-self"), "no fleet options").to.equal(null);
    expect(sr.textContent, "excluded devices stay listed").to.contain("Old remote");
  });
});

// Prod report 2026-10-13: the Replaced action jumped 40 px between rows with
// and without a percentage (column 7 vs 8), and the three lists put their
// action and date columns at different x - only the roster has the eye.
describe("battery fleet: actions and dates line up", () => {
  const WITH_LEVEL = {
    entity_id: "sensor.motion_bath_battery_plus", device_name: "Motion Bath",
    battery_type: "AAA", quantity: 2, level: 100, days_until: 0, forecast_overdue: true,
    predicted_source: "typical", can_mark_replaced: true,
  };
  const OFFLINE = {
    entity_id: "sensor.window_hall_battery_plus", device_name: "Window Hall",
    battery_type: "CR1632", quantity: 1, level: null, available: false, days_until: 0, forecast_overdue: true,
    predicted_source: "typical", can_mark_replaced: true,
  };
  const LATER = {
    entity_id: "sensor.leak_cellar_battery_plus", device_name: "Leak Cellar",
    battery_type: "AAA", quantity: 2, level: 66, days_until: 170, predicted_source: "trend",
    prediction_confidence: "high", can_mark_replaced: true,
  };
  const ov = () => overview({
    total: 4,
    soon: [WITH_LEVEL, OFFLINE],
    needs_soon: { AAA: 2, CR1632: 1 },
    all: [{ ...LOW, status: "low" }, { ...WITH_LEVEL, status: "soon" }, { ...OFFLINE, status: "soon" }, { ...LATER, status: "ok" }],
    types: ["AA", "AAA", "CR1632"],
  });
  const lists = (el: MaintenanceBatteryFleetSection) => {
    const sr = el.shadowRoot!;
    const [buy, soon] = [...sr.querySelectorAll(".bf-card > .bf-rows")];
    return { buy, soon, all: roster(el)!.querySelector(".bf-rows")! };
  };
  const row = (list: Element, name: string) =>
    [...list.querySelectorAll<HTMLElement>(".bf-row")].find((r) => r.textContent!.includes(name))!;
  const x = (el: Element | null, edge: "left" | "right" = "left") => Math.round(el!.getBoundingClientRect()[edge]);
  const replaced = (r: Element) => r.querySelector(".bf-mark.bf-replaced");

  afterEach(async () => {
    await setViewport({ width: 800, height: 600 });
  });

  it("desktop: Replaced sits in one column with or without a percentage, and every list's action, date and eye share their x", async () => {
    await setViewport({ width: 1200, height: 900 });
    const { el } = await mount(ov());
    const { buy, soon, all } = lists(el);
    for (const [label, list] of [["soon", soon], ["roster", all]] as const) {
      const a = replaced(row(list, "Motion Bath")), b = replaced(row(list, "Window Hall"));
      expect(a && b, `${label}: both rows offer Replaced`).to.be.ok;
      expect(x(b), `${label}: offline row's Replaced vs the row with a percentage`).to.equal(x(a));
      expect(getComputedStyle(b!).gridColumnStart, `${label}: the row-action column`).to.equal("8");
    }
    const action = x(replaced(row(soon, "Motion Bath")));
    expect(x(replaced(row(all, "Leak Cellar"))), "roster action = soon action").to.equal(action);
    expect(x(row(buy, "Front Lock").querySelector(".bf-mark:not(.bf-exclude)")), "buy-now action = soon action").to.equal(action);
    const dateRight = x(row(soon, "Motion Bath").querySelector(".bf-predicted"), "right");
    expect(x(row(all, "Motion Bath").querySelector(".bf-predicted"), "right"), "roster date ends where the soon date ends").to.equal(dateRight);
    expect(x(row(all, "Leak Cellar").querySelector(".bf-predicted"), "right"), "a date without the overdue icon too").to.equal(dateRight);
    expect(x(row(buy, "Front Lock").querySelector(".bf-exclude")), "buy-now eye = roster eye")
      .to.equal(x(row(all, "Leak Cellar").querySelector(".bf-exclude")));
  });

  it("phone: Replaced keeps one slot with or without a percentage", async () => {
    await setViewport({ width: 400, height: 860 });
    const { el } = await mount(ov());
    const { soon, all } = lists(el);
    for (const [label, list] of [["soon", soon], ["roster", all]] as const) {
      const a = replaced(row(list, "Motion Bath"))!, b = replaced(row(list, "Window Hall"))!;
      expect(getComputedStyle(b).gridColumnStart, `${label}: the percentage slot on line 2`).to.equal("7");
      expect(getComputedStyle(b).gridRowStart, `${label}: line 2`).to.equal("2");
      expect(x(b), `${label}: same x as the row with a percentage`).to.equal(x(a));
      expect(x(b, "right") <= x(list, "right") + 1, `${label}: inside the list`).to.equal(true);
    }
  });
});

// Prod report 2026-10-13: every overdue row in "Needed soon" read today's
// date (the server clamps days_until to 0 for a passed forecast, B1), and
// every percentage was red, a full battery included.
describe("battery fleet: a passed forecast and the percentage's colour", () => {
  const PASSED = {
    entity_id: "sensor.motion_bath_battery_plus", device_name: "Motion Bath",
    battery_type: "AAA", quantity: 2, level: 100, days_until: 0, forecast_days: -40,
    forecast_overdue: true, predicted_source: "typical", low_threshold: 20,
  };
  const BAND = {
    entity_id: "sensor.thermo_battery_plus", device_name: "Thermo",
    battery_type: "CR2032", quantity: 1, level: 50, days_until: 12, forecast_days: 12,
    predicted_source: "typical", low_threshold: 35,
  };
  const ov = () => overview({
    total: 4,
    soon: [PASSED, BAND],
    needs_soon: { AAA: 2, CR2032: 1 },
    all: [{ ...LOW, status: "low" }, { ...PASSED, status: "soon" }, { ...BAND, status: "soon" }, { ...HEALTHY, status: "ok" }],
    types: ["AA", "AAA", "CR2032", "Li-ion"],
  });
  const dateIn = (days: number) => `~${formatDate(addDaysIso(haToday(), days), "en")}`;
  const rowIn = (list: Element, name: string) =>
    [...list.querySelectorAll<HTMLElement>(".bf-row")].find((r) => r.querySelector(".bf-dev")!.textContent!.trim() === name)!;

  it("a passed forecast shows its own date, not today's, in the soon list and the roster", async () => {
    const { el } = await mount(ov());
    const sr = el.shadowRoot!;
    for (const [label, list] of [["soon", sr.querySelector(".bf-soon-rows")!], ["roster", roster(el)!]] as const) {
      const chip = rowIn(list, "Motion Bath").querySelector(".bf-predicted")!;
      expect(chip.classList.contains("bf-overdue"), `${label}: still marked overdue`).to.equal(true);
      expect(chip.textContent!.trim(), `${label}: the date the forecast ran out`).to.equal(dateIn(-40));
      expect(chip.textContent!.trim(), `${label}: not today`).to.not.equal(dateIn(0));
      expect(rowIn(list, "Thermo").querySelector(".bf-predicted")!.textContent!.trim(), `${label}: a future one unchanged`).to.equal(dateIn(12));
    }
  });

  it("a server from before forecast_days still dates from days_until", async () => {
    const oldPassed: Record<string, unknown> = { ...PASSED };
    const oldBand: Record<string, unknown> = { ...BAND };
    delete oldPassed.forecast_days;
    delete oldBand.forecast_days;
    const { el } = await mount(overview({
      total: 2, soon: [oldPassed, oldBand],
      all: [{ ...oldPassed, status: "soon" }, { ...oldBand, status: "soon" }],
    }));
    const r = roster(el)!;
    expect(rowIn(r, "Thermo").querySelector(".bf-predicted")!.textContent!.trim()).to.equal(dateIn(12));
    expect(rowIn(r, "Motion Bath").querySelector(".bf-predicted")!.textContent!.trim()).to.equal(dateIn(0));
  });

  it("the percentage takes its bar's colour: plain when healthy, amber in the band, red at the threshold", async () => {
    const { el } = await mount(ov());
    const sr = el.shadowRoot!;
    const lowList = sr.querySelector(".bf-rows")!;
    const cases: Array<[string, Element, string, string]> = [
      ["soon, 100 %", sr.querySelector(".bf-soon-rows")!, "Motion Bath", "good"],
      ["soon, 50 % at threshold 35", sr.querySelector(".bf-soon-rows")!, "Thermo", "warn"],
      ["low, 8 %", lowList, "Front Lock", "bad"],
      ["roster, 100 %", roster(el)!, "Motion Bath", "good"],
      ["roster, 96 %", roster(el)!, "Robot Vacuum", "good"],
      ["roster, 8 %", roster(el)!, "Front Lock", "bad"],
    ];
    const tone = (name: string) => {
      const probe = document.createElement("span");
      probe.style.color = name;
      sr.appendChild(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    };
    const red = tone("var(--error-color, #f44336)");
    const amber = tone("var(--warning-color, #ff9800)");
    for (const [label, list, name, want] of cases) {
      const row = rowIn(list, name);
      const level = row.querySelector<HTMLElement>(".bf-level")!;
      expect(row.querySelector(".bf-bar-fill")!.className, `${label}: the bar`).to.contain(`bf-bar-${want}`);
      expect(level.className, `${label}: the number agrees with its bar`).to.contain(`bf-level-${want}`);
      const color = getComputedStyle(level).color;
      if (want === "bad") expect(color, `${label}: red`).to.equal(red);
      else if (want === "warn") expect(color, `${label}: amber`).to.equal(amber);
      else {
        expect(color, `${label}: plain text, no alarm`).to.equal(getComputedStyle(row).color);
        expect(color, `${label}: not red`).to.not.equal(red);
      }
    }
  });
});

// #223: a CR2032 that has read 100 % all along is healthy, even after its
// type's typical lifetime ran out — the server lists it as `ok` with the
// passed date; the roster shows it as a quiet hint, not a warning.
describe("battery fleet: a healthy level past the typical lifetime (#223)", () => {
  const DIMMER = {
    entity_id: "sensor.dimmer_battery_plus", device_name: "Great Room Dimmer",
    battery_type: "CR2032", quantity: 1, level: 100, days_until: null, forecast_days: -102,
    forecast_overdue: true, predicted_source: "typical", low_threshold: 20,
  };
  const STALE_LOW_ONLY = {
    entity_id: "binary_sensor.window_battery_plus_low", device_name: "Window",
    battery_type: "CR1632", quantity: 1, level: null, days_until: 0, forecast_days: -40,
    forecast_overdue: true, predicted_source: "typical",
  };
  const ov = () => overview({
    total: 3,
    soon: [STALE_LOW_ONLY],
    needs_soon: { CR1632: 1 },
    all: [{ ...LOW, status: "low" }, { ...DIMMER, status: "ok" }, { ...STALE_LOW_ONLY, status: "soon" }],
    types: ["AA", "CR1632", "CR2032"],
  });
  const rowIn = (list: Element, name: string) =>
    [...list.querySelectorAll<HTMLElement>(".bf-row")].find((r) => r.querySelector(".bf-dev")!.textContent!.trim() === name)!;

  it("reads Healthy, with the passed date muted and explained", async () => {
    const { el } = await mount(ov());
    el.style.setProperty("--secondary-text-color", "rgb(10, 20, 30)");
    const r = roster(el)!;
    (r as HTMLDetailsElement).open = true;
    await el.updateComplete;
    const dimmer = rowIn(r, "Great Room Dimmer");
    expect(dimmer.querySelector(".bf-status")!.textContent!.trim()).to.equal("Healthy");
    const chip = dimmer.querySelector<HTMLElement>(".bf-predicted")!;
    expect(chip.classList.contains("bf-quiet")).to.equal(true);
    expect(chip.title).to.match(/Predicted date passed/);
    expect(getComputedStyle(chip).color, "muted, not the warning tint").to.equal("rgb(10, 20, 30)");
    // A row nothing measures still warns.
    const windowChip = rowIn(r, "Window").querySelector<HTMLElement>(".bf-predicted")!;
    expect(windowChip.classList.contains("bf-quiet")).to.equal(false);
    expect(getComputedStyle(windowChip).color).to.equal("rgb(255, 152, 0)");
    // And it is not among the batteries needed soon.
    const soonNames = [...el.shadowRoot!.querySelectorAll(".bf-soon-rows .bf-dev")].map((n) => n.textContent!.trim());
    expect(soonNames).to.deep.equal(["Window"]);
  });
});

// Last in the file on purpose: it registers a stand-in for Home Assistant's
// expansion panel, and from then on every roster in this page is drawn with
// it (the tests above read the plain <details> fallback).
describe("battery fleet roster with Home Assistant's expansion panel", () => {
  it("a type chip unfolds Home Assistant's expansion panel as well (where HA's element is there)", async () => {
    if (!customElements.get("ha-expansion-panel")) {
      customElements.define("ha-expansion-panel", class extends HTMLElement { expanded = false; });
    }
    localStorage.setItem("msp-bf-roster-open", "0");
    try {
      const { el } = await mount();
      const panel = el.shadowRoot!.querySelector<HTMLElement & { expanded: boolean }>("ha-expansion-panel.bf-roster");
      expect(panel !== null, "the roster is HA's panel").to.equal(true);
      expect(panel!.expanded, "remembered as folded").to.equal(false);
      el.shadowRoot!.querySelector<HTMLButtonElement>("button.bf-type-chip")!.click();
      await el.updateComplete;
      expect(panel!.expanded, "filtering unfolds it").to.equal(true);
      expect(localStorage.getItem("msp-bf-roster-open")).to.equal("1");
    } finally {
      localStorage.removeItem("msp-bf-roster-open");
    }
  });
});
