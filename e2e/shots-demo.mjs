/** Fresh-HA demo seed + dark-mode documentation screenshots.
 *
 * Boots against the throwaway ha-shots instance (port 8131): onboards HA,
 * adds the integration, seeds a realistic English demo dataset (mixed
 * statuses, rich history with costs, priorities, labels, checklists,
 * warranties, calendar kinds, sensor triggers with 30 days of imported
 * statistics, two demo users with rotation, an uploaded PDF manual),
 * switches the theme to dark, and captures the full documentation
 * screenshot set (desktop + mobile) into docs/images/.
 *
 * Companion config: docker/.shots-config/configuration.yaml must define the
 * template sensors referenced below (hvac_airflow, pump_pressure,
 * pump_runtime, smoke_detector_*_battery, water_meter) and
 * input_boolean.pool_pump_power. Temporary tool — rerun any time the docs
 * imagery needs refreshing.
 *
 * Since 2.95 the ha-shots container also mounts docker/demo_roborock_fixture
 * as custom_components/roborock (two demo robots keyed like core Roborock) —
 * the Suggested setups / counter-reset shots and GIF need a catalogued
 * integration. Recreate ha-shots with the extra
 *   -v <repo>/docker/demo_roborock_fixture:/config/custom_components/roborock:ro
 * (the empty custom_components/roborock mount point is gitignored).
 * Since 2.100 also docker/demo_plant_fixture as custom_components/plant
 * (two plants keyed like Plant Monitor, for the plant setups shot):
 *   -v <repo>/docker/demo_plant_fixture:/config/custom_components/plant:ro
 */
import { chromium } from "@playwright/test";
import fs from "fs";
import { wsClient, watchdog, onboardOrLogin, ensureIntegration } from "./ws-client.mjs";

const REST = "http://127.0.0.1:8131";           // host-side REST
const HA = "http://ha-shots:8123";              // browser-side (docker net)
const PW_WS = "ws://127.0.0.1:3000/";
// The client_id must be the origin the BROWSER uses, not the host-side REST
// one: the frontend stores clientId next to the token and bounces to
// /auth/authorize when they disagree, which reads as "panel never mounted".
const CID = HA + "/";
const USER = "demo", PASS = "demo-pass-1";
const OUT = new URL("../docs/images/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

const LOG = new URL("./shots-demo.log", import.meta.url);
fs.writeFileSync(LOG, "");
const log = (...a) => { const line = a.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" "); fs.appendFileSync(LOG, line + String.fromCharCode(10)); console.log(line); };
process.on("unhandledRejection", (e) => { log("UNHANDLED", String(e && e.stack || e)); process.exit(2); });
// The docker playwright-server browser can wedge silently (evaluate that
// never resolves) — a watchdog turns a silent hang into a loggable failure.
const wd = watchdog(20 * 60e3, "shots-demo run");

const j = (r) => r.json();
const iso = (offsetDays) => { const d = new Date(Date.now() + offsetDays * 864e5); return d.toISOString().slice(0, 10); };
const ts = (offsetDays) => new Date(Date.now() + offsetDays * 864e5).toISOString();

// A tiny but structurally complete one-page PDF ("Owner's Manual") so the
// documents section has a real file entry with a plausible size.
// `pages`: extra page texts (2.78, #171) — the text layer the full-text
// search indexes, so a demo query can land on page 2 with a snippet.
function minimalPdf(title, pages = []) {
  const texts = [title, ...pages];
  const fontId = 3 + 2 * texts.length;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${texts.map((_, i) => `${3 + 2 * i} 0 R`).join(" ")}] /Count ${texts.length} >>`,
  ];
  texts.forEach((text, i) => {
    const content = `BT /F1 ${i === 0 ? 24 : 12} Tf 72 770 Td (${text.replace(/[()\\]/g, (m) => "\\" + m)}) Tj ET`;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${4 + 2 * i} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`);
    objs.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  let body = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => { offsets.push(body.length); body += `${i + 1} 0 obj ${o} endobj\n`; });
  const xref = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
    + offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
    + `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // Pad with comment lines so the file size reads like a real manual (~2.4 MB).
  return body + ("%" + "x".repeat(1023) + "\n").repeat(2400);
}

// ── Demo dataset ─────────────────────────────────────────────────────────────

function history(everyDays, count, { cost = [25, 60], dur = [15, 45], lastDaysAgo }) {
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    const daysAgo = lastDaysAgo + i * everyDays + ((i * 7) % 5) - 2; // slight jitter
    out.push({
      timestamp: ts(-daysAgo),
      type: "completed",
      cost: Math.round((cost[0] + ((i * 37) % (cost[1] - cost[0]))) * 100) / 100,
      duration: dur[0] + ((i * 13) % (dur[1] - dur[0])),
      notes: i === 0 ? "Replaced with OEM part" : "",
    });
  }
  return out;
}

const IMPORT = {
  objects: [
    {
      object: { name: "HVAC System", manufacturer: "Daikin", model: "Altherma 3", area_id: null,
        installation_date: iso(-900), warranty_expiry: iso(500), notes: "Filter size: 500x300mm, MERV 13" },
      tasks: [
        { name: "Replace Filter", type: "replacement", schedule_type: "sensor_based",
          warning_days: 14, last_performed: iso(-84),
          trigger_config: { type: "threshold", entity_id: "sensor.hvac_airflow", trigger_below: 60 },
          checklist: ["Turn off the unit", "Vacuum the filter compartment", "Insert new filter (airflow arrow up)", "Reset the filter counter"],
          history: history(90, 6, { cost: [18, 30], dur: [10, 20], lastDaysAgo: 84 }) },
        { name: "Inspect Ducts", type: "inspection", schedule_type: "time_based", interval_days: 365,
          warning_days: 30, last_performed: iso(-300),
          history: history(365, 2, { cost: [120, 180], dur: [60, 90], lastDaysAgo: 300 }) },
      ],
    },
    {
      object: { name: "Family Car", manufacturer: "Skoda", model: "Octavia Combi",
        installation_date: iso(-1400), warranty_expiry: iso(210), notes: "Plate: HH-MS 2170" },
      tasks: [
        { name: "Change Oil", type: "service", schedule_type: "time_based", interval_days: 365,
          warning_days: 21, last_performed: iso(-352),
          history: history(365, 4, { cost: [95, 140], dur: [45, 60], lastDaysAgo: 352 }) },
        { name: "Rotate Tires", type: "service", schedule_type: "time_based", interval_days: 180,
          warning_days: 14, last_performed: iso(-40),
          history: history(180, 4, { cost: [25, 40], dur: [30, 40], lastDaysAgo: 40 }) },
        { name: "Book Roadworthiness Test", type: "inspection", schedule_type: "one_time", due_date: iso(18), warning_days: 21 },
      ],
    },
    {
      object: { name: "Pool Pump", manufacturer: "Speck", model: "BADU 90",
        installation_date: iso(-700), notes: "Impeller spare in garage shelf B3" },
      tasks: [
        { name: "Clean Impeller", type: "cleaning", schedule_type: "time_based", interval_days: 30,
          warning_days: 7, last_performed: iso(-44),
          history: history(30, 8, { cost: [0, 5], dur: [15, 25], lastDaysAgo: 44 }) },
        { name: "Check Pressure", type: "inspection", schedule_type: "time_based", interval_days: 7,
          warning_days: 2, last_performed: iso(-3),
          trigger_config: { type: "threshold", entity_id: "sensor.pump_pressure", trigger_above: 1.5 },
          history: history(7, 10, { cost: [0, 2], dur: [5, 8], lastDaysAgo: 3 }) },
        // Compound trigger demo: service when EITHER 200h runtime is reached
        // OR the filter pressure climbs past 1.5 bar.
        { name: "Book Pump Service", type: "service", schedule_type: "sensor_based",
          warning_days: 7, last_performed: iso(-120),
          trigger_config: { type: "compound", compound_logic: "OR", conditions: [
            { type: "runtime", entity_id: "sensor.pump_runtime", entity_ids: ["sensor.pump_runtime"], trigger_runtime_hours: 200 },
            { type: "threshold", entity_id: "sensor.pump_pressure", entity_ids: ["sensor.pump_pressure"], trigger_above: 1.5 },
          ] },
          history: history(180, 2, { cost: [60, 90], dur: [45, 60], lastDaysAgo: 120 }) },
      ],
    },
    {
      object: { name: "Washing Machine", manufacturer: "Miele", model: "WWD 320",
        installation_date: iso(-400), warranty_expiry: iso(26) },
      tasks: [
        { name: "Descale", type: "cleaning", schedule_type: "time_based", interval_days: 90,
          warning_days: 10, last_performed: iso(-86),
          history: history(90, 4, { cost: [6, 9], dur: [10, 15], lastDaysAgo: 86 }) },
        { name: "Wipe Door Seal", type: "cleaning", schedule_type: "time_based", interval_days: 14,
          warning_days: 3, last_performed: iso(-5),
          history: history(14, 6, { cost: [0, 1], dur: [3, 5], lastDaysAgo: 5 }) },
      ],
    },
    {
      object: { name: "Espresso Machine", manufacturer: "ECM", model: "Synchronika",
        installation_date: iso(-600), warranty_expiry: iso(-40), notes: "Use only descaler approved for E61 groups" },
      tasks: [
        { name: "Descale", type: "cleaning", schedule_type: "time_based", interval_days: 60,
          warning_days: 7, last_performed: iso(-71),
          history: history(60, 9, { cost: [7, 11], dur: [25, 35], lastDaysAgo: 71 }) },
        { name: "Backflush Brew Group", type: "cleaning", schedule_type: "time_based", interval_days: 7,
          warning_days: 2, last_performed: iso(-4),
          history: history(7, 12, { cost: [0, 2], dur: [5, 10], lastDaysAgo: 4 }) },
      ],
    },
    {
      object: { name: "Utility Meters", manufacturer: "Stadtwerke", model: "Basement meter cabinet",
        notes: "Water + electricity readings go into the utility spreadsheet" },
      tasks: [
        // Reading task type + end-of-month scheduling (last business day).
        { name: "Read Water Meter", type: "reading",
          schedule: { kind: "day_of_month", day: -1, business: true }, warning_days: 3,
          last_performed: iso(-28) },
        { name: "Read Electricity Meter", type: "reading",
          schedule: { kind: "day_of_month", day: -1 }, warning_days: 3,
          last_performed: iso(-28) },
      ],
    },
    {
      object: { name: "Smoke Detectors", manufacturer: "Ei Electronics", model: "Ei650 x6" },
      tasks: [
        { name: "Press Test Buttons", type: "inspection",
          schedule: { kind: "nth_weekday", nth: 1, weekday: 5 }, warning_days: 2,
          last_performed: iso(-26),
          history: history(30, 5, { cost: [0, 1], dur: [10, 12], lastDaysAgo: 26 }) },
        // Multi-entity threshold demo: replace batteries when ANY detector
        // battery drops below 15 %.
        { name: "Replace Batteries", type: "replacement", schedule_type: "sensor_based",
          warning_days: 30, last_performed: iso(-340),
          trigger_config: { type: "threshold",
            entity_id: "sensor.smoke_detector_hall_battery",
            entity_ids: ["sensor.smoke_detector_hall_battery", "sensor.smoke_detector_kitchen_battery"],
            entity_logic: "any", trigger_below: 15 },
          history: history(365, 2, { cost: [18, 25], dur: [20, 25], lastDaysAgo: 340 }) },
      ],
    },
  ],
};

// Post-import patches: priority/labels/actions aren't part of the import
// whitelist — applied via task/update after import.
const PATCHES = [
  { object: "HVAC System", task: "Replace Filter", set: { priority: "high", labels: ["air quality", "seasonal"],
    quick_complete_defaults: { notes: "Standard filter swap", cost: 24.9, duration: 15 } } },
  { object: "Smoke Detectors", task: "Press Test Buttons", set: { priority: "high", labels: ["safety"] } },
  { object: "Smoke Detectors", task: "Replace Batteries", set: { priority: "high", labels: ["safety"] } },
  { object: "Pool Pump", task: "Clean Impeller", set: { labels: ["summer"],
    on_complete_action: { service: "input_boolean.turn_on", target: { entity_id: "input_boolean.pool_pump_power" } } } },
  { object: "Espresso Machine", task: "Descale", set: { labels: ["kitchen"] } },
  { object: "Family Car", task: "Change Oil", set: { priority: "high" } },
  { object: "Washing Machine", task: "Wipe Door Seal", set: { priority: "low" } },
];

// ── Main ─────────────────────────────────────────────────────────────────────

log("ONBOARD");
const token = await onboardOrLogin(REST, { user: USER, pass: PASS, cid: CID });
await ensureIntegration(REST, token);
log("INTEGRATION READY");

// Seed via node-side WS (browser-free). The seed used to run as one giant
// in-page evaluate; the dockered playwright-server wedges on those often
// enough that the whole run died — plain WS from node has no browser in the loop.
const api = await wsClient(REST, token);
// A readiness curl without a valid token leaves HA's own "login attempt failed"
// notification behind — a sidebar badge in every shot. Clear it first.
await api.send({ type: "call_service", domain: "persistent_notification", service: "dismiss_all" }).catch(() => null);
// Retry-friendly: a wedged browser step aborts the run AFTER seeding — a
// rerun must not seed on top of the existing dataset.
const preSeeded = ((await api.send({ type: "maintenance_supporter/objects" })).objects || []).length > 0;
log(preSeeded ? "SEED SKIPPED — instance already seeded" : "SEED START");
const seed = preSeeded ? null : await (async () => {
  const importPayload = IMPORT, patches = PATCHES;
  const send = api.send;

  // Demo household members → user badges + rotation in the shots.
  const anna = await send({ type: "config/auth/create", name: "Anna", group_ids: ["system-users"] });
  const ben = await send({ type: "config/auth/create", name: "Ben", group_ids: ["system-users"] });
  const annaId = anna.user.id, benId = ben.user.id;

  // 30 days of hourly recorder statistics so trigger sparklines have a real
  // curve: airflow degrading 95% → ~54% (below the 60% threshold →
  // TRIGGERED), pump pressure oscillating 1.1–1.4 bar (ok), pump runtime
  // climbing 118h → 187h, detector batteries slowly draining 97% → ~78%.
  const hourMs = 3600e3;
  const nowH = Math.floor(Date.now() / hourMs) * hourMs;
  const series = { airflow: [], pressure: [], runtime: [], battHall: [], battKitchen: [] };
  for (let i = 30 * 24; i >= 1; i--) {
    const start = new Date(nowH - i * hourMs).toISOString();
    const tPos = 1 - i / (30 * 24); // 0 → 1 over the window
    const push = (arr, v, digits = 1) => {
      const r = Math.round(v * 10 ** digits) / 10 ** digits;
      arr.push({ start, mean: r, min: r, max: r });
    };
    push(series.airflow, 95 - 41 * tPos + 2.5 * Math.sin(i / 5));
    push(series.pressure, 1.15 + 0.22 * Math.sin(i / 9) + 0.08 * Math.sin(i / 3.1), 2);
    push(series.runtime, 118 + 69.5 * tPos);
    push(series.battHall, 97 - 19 * tPos, 0);
    push(series.battKitchen, 98 - 17 * tPos, 0);
  }
  const importStats = (statistic_id, unit, stats) => send({
    type: "recorder/import_statistics",
    metadata: { has_mean: true, has_sum: false, name: null, source: "recorder", statistic_id, unit_of_measurement: unit },
    stats,
  });
  await importStats("sensor.hvac_airflow", "%", series.airflow);
  await importStats("sensor.pump_pressure", "bar", series.pressure);
  await importStats("sensor.pump_runtime", "h", series.runtime);
  await importStats("sensor.smoke_detector_hall_battery", "%", series.battHall);
  await importStats("sensor.smoke_detector_kitchen_battery", "%", series.battKitchen);

  // Route user assignments through the patch list (ids only known now).
  patches.push(
    { object: "HVAC System", task: "Replace Filter", set: { responsible_user_id: annaId } },
    { object: "Family Car", task: "Change Oil", set: { responsible_user_id: benId } },
    { object: "Smoke Detectors", task: "Press Test Buttons", set: { responsible_user_id: annaId } },
    { object: "Washing Machine", task: "Wipe Door Seal", set: {
      responsible_user_id: annaId, assignee_pool: [annaId, benId], rotation_strategy: "round_robin" } },
    { object: "Espresso Machine", task: "Descale", set: { responsible_user_id: benId } },
  );

  const imp = await send({ type: "maintenance_supporter/json/import", json_content: JSON.stringify(importPayload) });
  // Dark theme for everyone.
  await send({ type: "call_service", domain: "frontend", service: "set_theme", service_data: { name: "default", mode: "dark" } });
  // Budget + features for richer screenshots.
  await send({ type: "maintenance_supporter/global/update", settings: {
    advanced_budget_visible: true, advanced_checklists_visible: true,
    advanced_completion_actions_visible: true,
    budget_monthly: 150.0, budget_yearly: 1500.0, budget_alerts_enabled: true,
    budget_currency: "EUR", panel_enabled: true,
  } });
  // Apply patches (priority / labels / users / actions).
  const objs = await send({ type: "maintenance_supporter/objects" });
  let patched = 0;
  for (const patch of patches) {
    const o = objs.objects.find((x) => x.object.name === patch.object);
    const t2 = o && o.tasks.find((x) => x.name === patch.task);
    if (!t2) continue;
    await send({ type: "maintenance_supporter/task/update", entry_id: o.entry_id, task_id: t2.id, ...patch.set });
    patched++;
  }
  const car = objs.objects.find((x) => x.object.name === "Family Car");
  const oil = car && car.tasks.find((x) => x.name === "Change Oil");

  // (v2.22) Showcase the new scheduling markings in the docs shots:
  //  - postpone a single occurrence → "postponed" indicator on the card row
  //  - a seasonal window on a recurring reading task → season month chips
  //    render selected in the schedule dialog (task-dialog-schedule.png)
  try {
    if (car && oil) {
      await send({ type: "maintenance_supporter/task/postpone", entry_id: car.entry_id, task_id: oil.id, until: iso(21) });
    }
    const um = objs.objects.find((x) => x.object.name === "Utility Meters");
    const wm = um && um.tasks.find((x) => x.name === "Read Water Meter");
    if (um && wm) {
      const sched = wm.schedule && typeof wm.schedule === "object" ? wm.schedule : { kind: "interval", every: 30, unit: "days" };
      await send({ type: "maintenance_supporter/task/update", entry_id: um.entry_id, task_id: wm.id,
        schedule: { ...sched, season_months: [4, 5, 6, 7, 8, 9, 10] } });
    }
  } catch (e) { log("v2.22 marking seed skipped:", String(e && e.message || e)); }

  // (2.23) Spare parts on the Espresso Machine: a stocked descaler wired to
  // the descaling task, a water filter AT its threshold (the auto "Buy ..."
  // reminder shows up on the dashboard), and a catalog-only seal.
  try {
    const em = objs.objects.find((x) => x.object.name === "Espresso Machine");
    if (em) {
      const desc = await send({
        type: "maintenance_supporter/part/create", entry_id: em.entry_id,
        name: "Descaling tablets", vendor: "Jura", mpn: "62535",
        gtin: "7610917625352", storage_location: "Utility cabinet, box 2",
        unit: "pcs", cost: 8.9, stock: 6, reorder_threshold: 1,
        restock_quantity: 6, auto_buy_task: true,
      });
      await send({
        type: "maintenance_supporter/part/create", entry_id: em.entry_id,
        name: "Water filter cartridge", vendor: "Jura", mpn: "71794",
        storage_location: "Utility cabinet, box 2", unit: "pcs", cost: 15.5,
        stock: 1, reorder_threshold: 1, restock_quantity: 3, auto_buy_task: true,
      });
      await send({
        type: "maintenance_supporter/part/create", entry_id: em.entry_id,
        name: "Brew group seal", vendor: "Jura", mpn: "63308",
        product_url: "https://www.jura.com/en/customer-care",
      });
      const descTask = em.tasks.find((x) => x.name === "Descale");
      if (descTask) {
        await send({
          type: "maintenance_supporter/task/update", entry_id: em.entry_id,
          task_id: descTask.id, name: descTask.name, task_type: descTask.type,
          consumes_parts: [{ part_id: desc.part_id, quantity: 1 }],
          // (2.44) Demands a note and the cost before it counts as done — the
          // required-completion GIF records the Complete button staying
          // disabled until they are filled. Deliberately NOT the first overdue
          // row, which flowComplete in gifs-demo.mjs completes in one tap.
          required_completion_fields: ["notes", "cost"],
        });
      }
    }
  } catch (e) { log("parts seed skipped:", String(e && e.message || e)); }

  // A pool-pump cartridge sitting ONE above its reorder threshold, consumed by
  // the overdue Clean Impeller task. Completing that task therefore crosses the
  // threshold live and the "Buy ..." reminder appears on its own — which is
  // the whole point of the parts-auto-buy GIF. It has to be its own part:
  // the Espresso Machine's stock feeds parts-section.png, and dropping that
  // to 2 would rewrite a screenshot to serve a recording.
  try {
    const pump = objs.objects.find((x) => x.object.name === "Pool Pump");
    if (pump) {
      const cart = await send({
        type: "maintenance_supporter/part/create", entry_id: pump.entry_id,
        name: "Pump filter cartridge", vendor: "Intex", mpn: "29005",
        storage_location: "Garden shed, shelf A", unit: "pcs", cost: 12.4,
        stock: 2, reorder_threshold: 1, restock_quantity: 4, auto_buy_task: true,
      });
      const impeller = pump.tasks.find((x) => /impeller/i.test(x.name));
      if (impeller) {
        await send({
          type: "maintenance_supporter/task/update", entry_id: pump.entry_id,
          task_id: impeller.id, name: impeller.name, task_type: impeller.type,
          consumes_parts: [{ part_id: cart.part_id, quantity: 1 }],
        });
      }
    }
  } catch (e) { log("pump part seed skipped:", String(e && e.message || e)); }

  return { patched, objects: objs.objects.length, carEntry: car && car.entry_id, oilTaskId: oil && oil.id };
})();
log("SEED OK", JSON.stringify(seed));

// (2.89) Idempotent extras — a calendar-driven task (#187, a Local Calendar
// "Waste collection" with fortnightly pickups) and a notification-icon
// override (#185). Guarded like the 2.67 block, so re-runs converge.
{
  const hdr = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  try {
    const states = await fetch(REST + "/api/states", { headers: hdr }).then(j);
    let calId = (states.find((s) => s.entity_id === "calendar.waste_collection") || {}).entity_id;
    let needEvents = !calId;
    if (!calId) {
      const flow = await fetch(REST + "/api/config/config_entries/flow", { method: "POST", headers: hdr,
        body: JSON.stringify({ handler: "local_calendar", show_advanced_options: false }) }).then(j);
      const done = await fetch(REST + "/api/config/config_entries/flow/" + flow.flow_id, { method: "POST", headers: hdr,
        body: JSON.stringify({ calendar_name: "Waste collection" }) }).then(j);
      log("v2.89 seed: local_calendar flow ->", done.type);
      await new Promise((r) => setTimeout(r, 3000));
      calId = "calendar.waste_collection";
    } else {
      const ev = await api.send({ type: "call_service", domain: "calendar", service: "get_events", target: { entity_id: calId }, return_response: true,
        service_data: { start_date_time: new Date().toISOString().slice(0, 10) + " 00:00:00", end_date_time: new Date(Date.now() + 200 * 864e5).toISOString().slice(0, 10) + " 00:00:00" } }).catch(() => null);
      const n = ev && ev.response && ev.response[calId] ? ev.response[calId].events.length : 0;
      needEvents = n < 3;
    }
    if (needEvents) {
      const day = 864e5, start = Date.now() + 3 * day;
      for (let i = 0; i < 12; i++) {
        const d = new Date(start + i * 14 * day), e = new Date(d.getTime() + day);
        await api.send({ type: "call_service", domain: "calendar", service: "create_event", target: { entity_id: calId },
          service_data: { summary: i % 2 ? "Paper & recycling" : "Residual waste", start_date: d.toISOString().slice(0, 10), end_date: e.toISOString().slice(0, 10) } });
      }
    }
    const objsNow = await api.send({ type: "maintenance_supporter/objects" });
    let house = (objsNow.objects || []).find((x) => x.object.name === "Household");
    if (!house) {
      const c = await api.send({ type: "maintenance_supporter/object/create", name: "Household" });
      house = { entry_id: c.entry_id, tasks: [] };
    }
    if (!house.tasks.some((t) => t.name === "Put the bins out")) {
      await api.send({ type: "maintenance_supporter/task/create", entry_id: house.entry_id, name: "Put the bins out",
        task_type: "custom", schedule_type: "calendar", schedule: { kind: "calendar", entity_id: calId, offset: -1 } });
      log("v2.89 seed: calendar task on Household");
    }
  } catch (e) { log("v2.89 calendar seed skipped:", String(e && e.message || e)); }
  try {
    const objs3 = await api.send({ type: "maintenance_supporter/objects" });
    const sd = (objs3.objects || []).find((x) => x.object.name === "Smoke Detectors");
    const tb = sd && sd.tasks.find((x) => x.name === "Press Test Buttons");
    if (sd && tb && !tb.notify_icon) {
      await api.send({ type: "maintenance_supporter/task/update", entry_id: sd.entry_id, task_id: tb.id,
        name: tb.name, task_type: tb.type, notify_icon: "mdi:fire-alert" });
      log("v2.89 seed: notify_icon on Press Test Buttons");
    }
  } catch (e) { log("v2.89 icon seed skipped:", String(e && e.message || e)); }
}

// (2.67) Idempotent extras — they run on a pre-seeded instance too, each
// guarded by a state check, so a re-run converges instead of duplicating.
// Kept OUTSIDE the preSeeded gate on purpose: the three v2.67 features need
// their own ingredients (a tag-gated task, markdown notes, a to-do list) and
// the instances that carry the old seed must grow them without a wipe.
{
  const objs2 = await api.send({ type: "maintenance_supporter/objects" });
  const find = (on, tn) => {
    const o = (objs2.objects || []).find((x) => x.object.name === on);
    return o ? { o, t: o.tasks.find((x) => x.name === tn) } : { o: null, t: null };
  };
  // a) Proof of presence: the smoke-detector test can only be ticked off AT
  //    the detector (NFC sticker on the hall unit).
  try {
    const { o, t } = find("Smoke Detectors", "Press Test Buttons");
    if (o && t && !t.require_tag_scan) {
      await api.send({ type: "maintenance_supporter/task/update", entry_id: o.entry_id, task_id: t.id,
        name: t.name, task_type: t.type, nfc_tag_id: "smoke-hall-01", require_tag_scan: true });
      log("v2.67 seed: require_tag_scan on Press Test Buttons");
    }
  } catch (e) { log("v2.67 tag-scan seed skipped:", String(e && e.message || e)); }
  // b) Markdown notes on the car and its oil change.
  try {
    const { o, t } = find("Family Car", "Change Oil");
    if (o && !/\*\*/.test(o.object.notes || "")) {
      await api.send({ type: "maintenance_supporter/object/update", entry_id: o.entry_id,
        notes: "**Plate:** HH-MS 2170\n\n- Spare key: garage drawer\n- Winter tyres: [tyre hotel](https://example.com/tyres), rack 12\n- Insurance claim hotline: 0800 1234567" });
    }
    if (o && t && !/\*\*/.test(t.notes || "")) {
      await api.send({ type: "maintenance_supporter/task/update", entry_id: o.entry_id, task_id: t.id,
        name: t.name, task_type: t.type,
        notes: "**5W-30 longlife**, 4.3 l. Warm the engine first.\n\n1. Drain plug **25 Nm**, new copper washer\n2. Filter: [MANN W 712/95](https://example.com/w712-95)\n3. Reset the service indicator (hold OK for 10 s)" });
    }
    log("v2.67 seed: markdown notes");
  } catch (e) { log("v2.67 markdown seed skipped:", String(e && e.message || e)); }
  // c) Shopping-list sync: a Local To-do list + the global option. The espresso
  //    water filter sits AT its threshold, so its buy reminder mirrors at once.
  try {
    const hdr = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    const states = await fetch(REST + "/api/states", { headers: hdr }).then(j);
    let listId = (states.find((s) => s.entity_id === "todo.shopping_list") || {}).entity_id;
    if (!listId) {
      const flow = await fetch(REST + "/api/config/config_entries/flow", { method: "POST", headers: hdr,
        body: JSON.stringify({ handler: "local_todo", show_advanced_options: false }) }).then(j);
      const done = await fetch(REST + "/api/config/config_entries/flow/" + flow.flow_id, { method: "POST", headers: hdr,
        body: JSON.stringify({ todo_list_name: "Shopping list" }) }).then(j);
      log("v2.67 seed: local_todo flow ->", done.type);
      listId = "todo.shopping_list";
    }
    await api.send({ type: "maintenance_supporter/global/update", settings: { shopping_list_entity: listId } });
    // Keep the water filter AT its threshold across re-runs: the sync GIF
    // checks its reminder off, which restocks it to 4.
    const em = (objs2.objects || []).find((x) => x.object.name === "Espresso Machine");
    if (em) {
      const full = await api.send({ type: "maintenance_supporter/object", entry_id: em.entry_id });
      const wf = (full.parts || []).find((x) => /water filter/i.test(x.name));
      if (wf && Number(wf.stock) !== 1) {
        await api.send({ type: "maintenance_supporter/part/restock", entry_id: em.entry_id, part_id: wf.id, absolute: 1 });
        log("v2.67 seed: water filter back at threshold");
      }
    }
    log("v2.67 seed: shopping list ->", listId);
  } catch (e) { log("v2.67 shopping seed skipped:", String(e && e.message || e)); }
  // d) (2.75, #161) Reading slots on the water meter — one row per meter —
  //    plus three months of readings, so the history shows per-slot deltas
  //    and the complete dialog its "last: …" hints.
  try {
    const { o, t } = find("Utility Meters", "Read Water Meter");
    if (o && t && !(t.readings || []).length) {
      await api.send({ type: "maintenance_supporter/task/update", entry_id: o.entry_id, task_id: t.id,
        name: t.name, task_type: t.type,
        readings: [{ name: "Cold water", unit: "m³" }, { name: "Hot water", unit: "m³" }, { name: "Garden tap", unit: "m³" }] });
      const full = await api.send({ type: "maintenance_supporter/object", entry_id: o.entry_id });
      const wm = (full.tasks || []).find((x) => x.id === t.id);
      const [cold, hot, garden] = wm.readings;
      // Oldest first; the last one lands on the seeded last_performed day.
      const series = [[-84, 1182.4, 341.9, 27.1], [-56, 1196.0, 349.2, 33.8], [-28, 1209.7, 356.0, 41.5]];
      for (const [days, c, h, g] of series) {
        await api.send({ type: "maintenance_supporter/task/complete", entry_id: o.entry_id, task_id: t.id,
          completed_at: new Date(Date.now() + days * 864e5).toISOString().slice(0, 19),
          reading_values: { [cold.id]: c, [hot.id]: h, [garden.id]: g } });
      }
      log("v2.75 seed: reading slots + 3 readings on the water meter");
    }
  } catch (e) { log("v2.75 reading seed skipped:", String(e && e.message || e)); }
  // e) (2.76, #169) Member avatars: Anna gets her own initials + colour so the
  //    settings shot shows an override next to Ben's derived default.
  try {
    const users = (await api.send({ type: "maintenance_supporter/users/list" })).users || [];
    const anna = users.find((u) => u.name === "Anna");
    const settings = await api.send({ type: "maintenance_supporter/settings" });
    // Orange on purpose: Ben's hash-derived default happens to be the pink
    // one, and the shot must show two members told apart.
    const want = { initials: "AN", color: "#ef6c00" };
    const have = (settings.member_display || {})[anna.id] || {};
    if (anna && (have.initials !== want.initials || have.color !== want.color)) {
      await api.send({ type: "maintenance_supporter/global/update",
        settings: { member_display: { ...(settings.member_display || {}), [anna.id]: want } } });
      log("v2.76 seed: Anna's avatar override");
    }
  } catch (e) { log("v2.76 avatar seed skipped:", String(e && e.message || e)); }
  // f) (2.78, #171) A two-page workshop manual on the Family Car whose second
  //    page carries a fault code — the search screenshot finds it by content.
  try {
    const car = (await api.send({ type: "maintenance_supporter/objects" })).objects.find((x) => x.object.name === "Family Car");
    const docs = car ? (await api.send({ type: "maintenance_supporter/documents/list", entry_id: car.entry_id })).documents || [] : [];
    if (car && !docs.some((d) => d.title === "Workshop manual")) {
      const fd2 = new FormData();
      fd2.append("entry_id", car.entry_id); fd2.append("title", "Workshop manual"); fd2.append("tags", "manual");
      fd2.append("file", new Blob([minimalPdf("Skoda Octavia - Workshop manual", [
        "Section 7 - Engine management. Fault code P0420: catalyst efficiency below threshold - check the rear oxygen sensor before replacing the catalytic converter.",
        "Section 8 - Brakes. Replace brake fluid every two years regardless of mileage.",
      ])], { type: "application/pdf" }), "octavia-workshop-manual.pdf");
      await fetch(REST + "/api/maintenance_supporter/document/upload", { method: "POST", headers: { Authorization: "Bearer " + token }, body: fd2 }).then(j);
      log("v2.78 seed: workshop manual with a text layer");
    }
  } catch (e) { log("v2.78 manual seed skipped:", String(e && e.message || e)); }
}

// (2.95) Idempotent extras — the area pages (#191) need objects in Home
// Assistant areas, and the counter resets need a catalogued integration:
// docker/demo_roborock_fixture is mounted as custom_components/roborock (two
// robots keyed like core Roborock, reset buttons shipped disabled). The Q7's
// tasks are imported the way a pre-2.95 adoption left them — no reset, no
// fingerprint, one renamed — so the Suggested setups dialog shows its
// "reset counters on completion" offers; the S8 stays un-adopted.
{
  const send = api.send;
  const authJson = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  // A fresh instance raises "country not configured" — a Settings badge in
  // every shot. The demo has no country on purpose (no country notes).
  await send({ type: "repairs/ignore_issue", domain: "homeassistant", issue_id: "country_not_configured", ignore: true }).catch(() => null);
  try {
    const entries = await fetch(REST + "/api/config/config_entries/entry", { headers: authJson }).then(j);
    if (!entries.some((e) => e.domain === "roborock")) {
      await fetch(REST + "/api/config/config_entries/flow", { method: "POST", headers: authJson, body: JSON.stringify({ handler: "roborock" }) }).then(j);
      await new Promise((r) => setTimeout(r, 4000));
      log("v2.95 seed: demo Roborock integration");
    }
    const objs = (await send({ type: "maintenance_supporter/objects" })).objects || [];
    if (!objs.some((o) => o.object.name === "Roborock Q7")) {
      const reg = await send({ type: "config/entity_registry/list" });
      const q7 = (key) => (reg.find((e) => e.platform === "roborock" && e.unique_id === `q7_${key}`) || {}).entity_id;
      const task = (name, key) => ({
        name, type: "replacement", schedule_type: "sensor_based", warning_days: 7,
        trigger_config: { type: "threshold", entity_id: q7(key), entity_ids: [q7(key)], trigger_below: 24, entity_logic: "any", auto_complete_on_recovery: true },
      });
      await send({ type: "maintenance_supporter/json/import", json_content: JSON.stringify({ version: 1, objects: [{
        object: { name: "Roborock Q7", manufacturer: "Roborock", model: "Q7" },
        tasks: [
          task("Replace Main Brush", "main_brush_time_left"),
          task("Replace Side Brush", "side_brush_time_left"),
          task("Clean Sensors", "sensor_time_left"),
          task("Q7: new filter", "filter_time_left"),
        ],
      }] }) });
      log("v2.95 seed: Roborock Q7 with pre-2.95 tasks");
    }
  } catch (e) { log("v2.95 robot seed skipped:", String(e && e.message || e)); }
  try {
    const areas = await send({ type: "config/area_registry/list" });
    const areaId = async (name) => {
      let area = areas.find((a) => a.name.toLowerCase() === name.toLowerCase());
      if (!area) {
        area = await send({ type: "config/area_registry/create", name });
        areas.push(area); // the next object of this area must find it
      }
      return area.area_id;
    };
    const plan = {
      "Family Car": "Garage", "HVAC System": "Utility room", "Washing Machine": "Utility room",
      "Utility Meters": "Utility room", "Espresso Machine": "Kitchen", "Smoke Detectors": "Hallway",
      "Pool Pump": "Garden", "Roborock Q7": "Living Room",
    };
    const objs = (await send({ type: "maintenance_supporter/objects" })).objects || [];
    let placed = 0;
    for (const [name, area] of Object.entries(plan)) {
      const o = objs.find((x) => x.object.name === name);
      if (o && !o.object.area_id) {
        await send({ type: "maintenance_supporter/object/update", entry_id: o.entry_id, area_id: await areaId(area) });
        placed++;
      }
    }
    if (placed) log(`v2.95 seed: ${placed} objects placed in areas`);
  } catch (e) { log("v2.95 area seed skipped:", String(e && e.message || e)); }
}

// (2.96) Idempotent extras — the features the docs had no picture of: a
// lawn mower whose blades run a flip/flip/replace cycle (phases) and whose
// deck cleaning learns a longer interval (an adaptive recommendation), a
// task group, a saved view on Anna, a vacation six weeks out, and a retired
// dehumidifier replaced by its successor (lineage links). The new tasks are
// not due soon, so the dashboard and the GIF flows keep their rows.
{
  const send = api.send;
  try {
    await send({ type: "maintenance_supporter/global/update", settings: {
      advanced_adaptive_visible: true, advanced_groups_visible: true, advanced_seasonal_visible: true,
    } });
    const objs = (await send({ type: "maintenance_supporter/objects" })).objects || [];
    if (!objs.some((o) => o.object.name === "Lawn Mower")) {
      const phaseRuns = ["flip", "flip", "replace", "flip", "flip"];
      await send({ type: "maintenance_supporter/json/import", json_content: JSON.stringify({ version: 1, objects: [
        { object: { name: "Lawn Mower", manufacturer: "Husqvarna", model: "Automower 430X" },
          tasks: [
            { id: "blades", name: "Mower blades", type: "service", schedule_type: "time_based", interval_days: 30,
              warning_days: 5, last_performed: iso(-12),
              phases: { flip: { name: "Flip the blades", checklist: ["Lift the mower", "Turn each blade"] },
                replace: { name: "Replace the blades", required_completion_fields: ["cost"] } },
              phase_sequence: ["flip", "flip", "replace"], phase_cursor: 2,
              history: phaseRuns.map((phase, i) => ({ timestamp: ts(-12 - (phaseRuns.length - 1 - i) * 30), type: "completed",
                phase_id: phase, cost: phase === "replace" ? 24.9 : 0, duration: phase === "replace" ? 25 : 10 })) },
            { id: "deck", name: "Clean the deck", type: "cleaning", schedule_type: "time_based", interval_days: 14,
              warning_days: 3, last_performed: iso(-6),
              // Five "not needed" answers given at completion — the analysis
              // recommends only once feedback came in (DEFAULT_ADAPTIVE_MIN_COMPLETIONS).
              adaptive_config: { enabled: true, ewa_alpha: 0.4, min_interval_days: 7, max_interval_days: 60, feedback_count: 5 },
              history: [6, 27, 48, 70, 91, 112].map((d) => ({ timestamp: ts(-d), type: "completed", duration: 15, feedback: "not_needed" })).reverse() },
          ] },
        { entry_id: "old-dehumidifier", object: { name: "Dehumidifier (2019)", manufacturer: "Trotec", model: "TTK 70",
            archived_at: ts(-40), replaced_by_entry_id: "new-dehumidifier" },
          tasks: [{ name: "Empty the tank", type: "cleaning", schedule_type: "time_based", interval_days: 7, warning_days: 1, last_performed: iso(-45) }] },
        { entry_id: "new-dehumidifier", object: { name: "Dehumidifier", manufacturer: "Trotec", model: "TTK 72 E",
            installation_date: iso(-40), predecessor_entry_id: "old-dehumidifier" },
          tasks: [{ name: "Clean the air filter", type: "cleaning", schedule_type: "time_based", interval_days: 30, warning_days: 3, last_performed: iso(-9) }] },
      ] }) });
      log("v2.96 seed: lawn mower (phases + adaptive) and the dehumidifier lineage");
    }
    const all = (await send({ type: "maintenance_supporter/objects" })).objects || [];
    const ref = (on, tn) => {
      const o = all.find((x) => x.object.name === on);
      const t = o && o.tasks.find((x) => x.name === tn);
      return o && t ? { entry_id: o.entry_id, task_id: t.id } : null;
    };
    const groups = (await send({ type: "maintenance_supporter/groups" })).groups || {};
    if (!Object.values(groups).some((g) => g.name === "Weekly chores")) {
      const refs = [ref("Washing Machine", "Wipe Door Seal"), ref("Espresso Machine", "Backflush Brew Group"), ref("Pool Pump", "Check Pressure")].filter(Boolean);
      await send({ type: "maintenance_supporter/group/create", name: "Weekly chores", description: "The quick ones", task_refs: refs });
      log("v2.96 seed: group Weekly chores");
    }
    const views = (await send({ type: "maintenance_supporter/views/list" })).views || [];
    if (!views.some((v) => v.name === "Anna's tasks")) {
      const users = (await send({ type: "maintenance_supporter/users/list" })).users || [];
      const anna = users.find((u) => u.name === "Anna");
      if (anna) {
        await send({ type: "maintenance_supporter/views/save", name: "Anna's tasks", filters: { user_id: anna.id, sort_mode: "due_date", group_by: "none" } });
        log("v2.96 seed: saved view Anna's tasks");
      }
    }
    const vac = await send({ type: "maintenance_supporter/vacation/state" }).catch(() => null);
    if (!vac || !vac.enabled) {
      await send({ type: "maintenance_supporter/vacation/update", enabled: true, start: iso(42), end: iso(56), buffer_days: 2 });
      log("v2.96 seed: vacation in six weeks");
    }
    const areas = await send({ type: "config/area_registry/list" });
    let garden = areas.find((a) => a.name === "Garden");
    if (!garden) garden = await send({ type: "config/area_registry/create", name: "Garden" });
    const mower = all.find((x) => x.object.name === "Lawn Mower");
    if (mower && !mower.object.area_id) {
      await send({ type: "maintenance_supporter/object/update", entry_id: mower.entry_id, area_id: garden.area_id });
    }
  } catch (e) { log("v2.96 seed skipped:", String(e && e.message || e)); }
}

// (2.97) Idempotent extras — a credit (#200): the old winter tyres sold,
// booked on the Family Car's tyre task as money back, with a note over two
// lines (#202). Backdated between two rotations, so it is a pure backfill:
// the schedule, the dashboard rows and the GIF flows stay as they were.
{
  const send = api.send;
  try {
    const all = (await send({ type: "maintenance_supporter/objects" })).objects || [];
    const car = all.find((x) => x.object.name === "Family Car");
    const tyres = car && car.tasks.find((x) => x.name === "Rotate Tires");
    if (tyres) {
      const { history } = await send({ type: "maintenance_supporter/task/history", entry_id: car.entry_id, task_id: tyres.id });
      if (!history.some((h) => typeof h.cost === "number" && h.cost < 0)) {
        await send({ type: "maintenance_supporter/task/complete", entry_id: car.entry_id, task_id: tyres.id,
          completed_at: ts(-110), cost: -80, duration: 20,
          notes: "Old winter set sold\n4 × 205/55 R16, 5 mm tread left" });
        log("v2.97 seed: a credit on the tyres");
      }
    }
  } catch (e) { log("v2.97 seed skipped:", String(e && e.message || e)); }
}

// (2.100) Idempotent extras — #204: two plants of the demo Plant Monitor
// (docker/demo_plant_fixture, the Monstera reports a problem) for the
// Suggested setups picture; D#203: an object with tasks without a due date,
// whose due column says when they were last done.
{
  const send = api.send;
  const authJson = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  try {
    const entries = await fetch(REST + "/api/config/config_entries/entry", { headers: authJson }).then(j);
    if (!entries.some((e) => e.domain === "plant")) {
      await fetch(REST + "/api/config/config_entries/flow", { method: "POST", headers: authJson, body: JSON.stringify({ handler: "plant" }) }).then(j);
      await new Promise((r) => setTimeout(r, 3000));
      log("v2.100 seed: demo Plant Monitor");
    }
  } catch (e) { log("v2.100 plant seed skipped:", String(e && e.message || e)); }
  try {
    const all = (await send({ type: "maintenance_supporter/objects" })).objects || [];
    if (!all.some((o) => o.object.name === "Home Office PC")) {
      const pc = await send({ type: "maintenance_supporter/object/create", name: "Home Office PC", manufacturer: "Custom build" });
      const day = (n) => ts(-n).slice(0, 10);
      for (const t of [
        { name: "Dust the Case Inside", task_type: "cleaning", schedule_type: "manual", last_performed: day(23) },
        { name: "Replace Thermal Paste", task_type: "replacement", schedule_type: "manual" },
        { name: "Clean Keyboard", task_type: "cleaning", schedule_type: "time_based", interval_days: 30, last_performed: day(12) },
        { name: "Back Up the Photos", task_type: "service", schedule_type: "time_based", interval_days: 30, last_performed: day(9) },
      ]) {
        await send({ type: "maintenance_supporter/task/create", entry_id: pc.entry_id, ...t });
      }
      log("v2.100 seed: Home Office PC with tasks without a due date");
    }
  } catch (e) { log("v2.100 PC seed skipped:", String(e && e.message || e)); }
}

// Documents: upload a PDF manual to the Family Car + add a web link, and
// link the manual to the Change Oil task (page 12).
if (seed) {
log("DOCUMENTS");
const fd = new FormData();
fd.append("entry_id", seed.carEntry);
fd.append("title", "Owner's Manual");
fd.append("tags", "manual");
fd.append("file", new Blob([minimalPdf("Skoda Octavia - Owner's Manual")], { type: "application/pdf" }), "octavia-owners-manual.pdf");
const up = await fetch(REST + "/api/maintenance_supporter/document/upload", {
  method: "POST", headers: { Authorization: "Bearer " + token }, body: fd,
}).then(j);
log("DOC UPLOADED", JSON.stringify(up).slice(0, 200));
{
  const docId = up.doc_id || (up.doc && up.doc.doc_id) || up.id;
  await api.send({ type: "maintenance_supporter/documents/add_link", entry_id: seed.carEntry,
    url: "https://www.skoda-auto.com/service/maintenance", title: "Service schedule (web)", tags: ["service"] });
  if (docId && seed.oilTaskId) {
    await api.send({ type: "maintenance_supporter/documents/update", doc_id: docId,
      task_ids: [seed.oilTaskId], task_pages: { [seed.oilTaskId]: 12 } });
  }
  api.close();
}
} else { api.close(); }

// Browser only from here on — everything above is REST/WS from node. The
// page never visits /lovelace (a fresh 2026.6 instance redirects it to the
// new /home dashboard, which wedged the dockered browser); every shot step
// navigates to its own URL.
const b = await chromium.connect(PW_WS, { timeout: 20000 });
const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, colorScheme: "dark" });
// F5 keeps the panel's page since 2.116 (history state); every visit here starts fresh.
await ctx.addInitScript(() => { try { history.replaceState(null, ""); } catch { /* ignore */ } });
await ctx.addInitScript(({ t, ha }) => {
  localStorage.setItem("hassTokens", JSON.stringify({
    access_token: t, token_type: "Bearer", expires_in: 1800,
    hassUrl: ha, clientId: ha + "/", expires: Date.now() + 9e11, refresh_token: "",
  }));
  localStorage.setItem("msp-overview-tab", "dashboard");
}, { t: token, ha: HA });
const p = await ctx.newPage();
log("PAGE OPEN");

await p.waitForTimeout(6000); // let the coordinator evaluate the new triggers

// ── Screenshots (desktop) ────────────────────────────────────────────────────
fs.mkdirSync(OUT, { recursive: true });
const deepFindPanel = `
  const deep = (pred) => { const st=[document.documentElement]; const o=[]; let n=0;
    while (st.length && n < 60000) { const el = st.pop(); n++; if (!el) continue;
      if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
      for (const k of (el.children || [])) st.push(k); } return o; };
  window.__panel = deep((el) => el.tagName === "MAINTENANCE-SUPPORTER-PANEL")[0];
`;

const failures = [];
// Some pictures only (node shots-demo.mjs a.png,b.png): the seed and its
// extras still run, every other step is skipped. A step that leans on the
// page an earlier step left open has to open the panel itself.
const only = process.argv[2] ? process.argv[2].split(",") : null;
async function step(name, fn) {
  if (only && !only.includes(name)) return;
  log("STEP", name);
  try { await fn(); log("OK", name); }
  catch (e) { failures.push(name); log("FAIL", name, String(e && e.message || e).slice(0, 300)); }
}

async function openPanel(tab) {
  await p.goto(HA + "/maintenance-supporter", { waitUntil: "domcontentloaded" });
  // Poll until the panel component is actually mounted — the faketime dev
  // image boots/renders slower than the plain one; a fixed wait was flaky.
  let mounted = false;
  for (let i = 0; i < 30 && !mounted; i++) {
    await p.waitForTimeout(1000);
    mounted = await p.evaluate(({ finder }) => {
      eval(finder);
      return !!window.__panel && Array.isArray(window.__panel._objects) && window.__panel._objects.length > 0;
    }, { finder: deepFindPanel }).catch(() => false);
  }
  await p.waitForTimeout(1500);
  if (tab) {
    await p.evaluate(({ finder, t2 }) => {
      eval(finder);
      const panel = window.__panel;
      panel._setOverviewTab ? panel._setOverviewTab(t2) : (panel._overviewTab = t2);
    }, { finder: deepFindPanel, t2: tab });
    await p.waitForTimeout(1200);
  }
}

async function shot(name, page = p) {
  await page.screenshot({ path: OUT + name });
  log("SHOT", name);
}

// Open the task dialog in edit mode for a named task, optionally scrolling a
// section heading into view (matched by rendered text).
// `rule`: a task is edited as rule rows; the row's fields open in the
// sidebar (task | schedule | trigger | completion | people | notifications),
// where the scroll target is then looked for.
async function openTaskDialog(objName, taskName, scrollToText, retry = false, rule = null) {
  await p.evaluate(({ finder, objName, taskName, scrollToText, rule }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === objName);
    const t2 = o.tasks.find((x) => x.name === taskName);
    const dlg = panel.shadowRoot.querySelector("maintenance-task-dialog");
    dlg.openEdit(o.entry_id, t2);
    if (rule) {
      setTimeout(() => {
        if (dlg.shadowRoot.querySelector(".beta-content")) {
          dlg._ruleSel = rule;
          dlg.requestUpdate();
        }
      }, 500);
    }
    if (scrollToText) {
      // The action section is folded (Home Assistant's ha-expansion-panel):
      // open the matching one and scroll its header into view. Plain section
      // headings (h3, e.g. "Sensor trigger" since #216) match too: since the
      // dialog grew (entity pickers, adaptive section) the default scroll
      // position no longer happens to show the trigger area.
      setTimeout(() => {
        const targets = [
          ...dlg.shadowRoot.querySelectorAll("ha-expansion-panel > [slot=header]"),
          ...dlg.shadowRoot.querySelectorAll("h3"),
        ];
        for (const el of targets) {
          if (new RegExp(scrollToText, "i").test(el.textContent || "")) {
            if (el.parentElement.tagName === "HA-EXPANSION-PANEL") el.parentElement.expanded = true;
            el.scrollIntoView({ block: "start" });
            break;
          }
        }
      }, 900);
    }
  }, { finder: deepFindPanel, objName, taskName, scrollToText: scrollToText || null, rule });
  await p.waitForTimeout(2000);
  // An Escape on the previous dialog closes it only after its animation: an
  // openEdit that lands before that is undone by the late "closed" event
  // (multi-entity-trigger.png showed the bare dashboard, 2026-10-22).
  const open = await p.evaluate(({ finder }) => {
    eval(finder);
    const dlg = window.__panel.shadowRoot.querySelector("maintenance-task-dialog");
    return !!dlg && dlg._open && !!dlg.shadowRoot.querySelector("ha-dialog");
  }, { finder: deepFindPanel });
  if (!open) {
    if (retry) throw new Error(`task dialog for ${taskName} did not open`);
    await p.waitForTimeout(800);
    return openTaskDialog(objName, taskName, scrollToText, true, rule);
  }
}

async function closeDialogs() {
  await p.keyboard.press("Escape");
  await p.waitForTimeout(1200);
}

// 1. Dashboard overview — sparklines, user badges, priorities, Triggered KPI
await step("overview.png", async () => {
  await openPanel("dashboard");
  await p.waitForTimeout(2500); // mini-sparkline stats fetch
  await shot("overview.png");
});

// 2. Today view
await step("today-view.png", async () => {
  await openPanel("today");
  await shot("today-view.png");
});

// 3. Calendar tab (30-day window: real + projected events)
await step("calendar-tab.png", async () => {
  await openPanel("calendar");
  await p.waitForTimeout(1500);
  await shot("calendar-tab.png");
});

// 4. Object detail (Family Car — warranty chip + tasks + documents section)
await step("object-detail.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const car = panel._objects.find((o) => o.object.name === "Family Car");
    panel._showObject(car.entry_id);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(2500);
  await shot("object-detail.png");
});

// 4b. Documents section (scrolled into view on the object detail page)
await step("documents-section.png", async () => {
  await p.evaluate(({ finder }) => {
    eval(finder);
    const root = window.__panel.shadowRoot;
    const docs = root.querySelector("maintenance-documents-section");
    if (docs) docs.scrollIntoView({ block: "start" });
  }, { finder: deepFindPanel });
  await p.waitForTimeout(800);
  await shot("documents-section.png");
});

// Spare parts section on the object detail (2.23) — the Espresso Machine's
// shelf: stocked descaler, LOW water filter, catalog-only seal.
await step("parts-section.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "Espresso Machine");
    panel._showObject(o.entry_id);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(1500);
  await p.evaluate(({ finder }) => {
    eval(finder);
    const root = window.__panel.shadowRoot;
    const parts = root.querySelector("maintenance-parts-section");
    if (parts) parts.scrollIntoView({ block: "center" });
  }, { finder: deepFindPanel });
  await p.waitForTimeout(800);
  await shot("parts-section.png");
});

// The auto-created "Buy ..." reminder's complete dialog with the editable
// "Quantity bought" field (2.23).
await step("parts-buy-dialog.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "Espresso Machine");
    const buy = o.tasks.find((x) => x.part_ref);
    panel._openCompleteDialog(o.entry_id, buy.id, buy.name, buy.checklist, false);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(1500);
  await shot("parts-buy-dialog.png");
  await closeDialogs();
});

// 5. Task detail (HVAC Replace Filter — TRIGGERED, sparkline, checklist)
await step("task-detail.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "HVAC System");
    const t2 = o.tasks.find((x) => x.name === "Replace Filter");
    panel._showTask(o.entry_id, t2.id);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(3000);
  await shot("task-detail.png");
});

// 6. Task history tab (the espresso machine's Descale — rich cost history + chart)
await step("task-history.png", async () => {
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "Espresso Machine");
    const t2 = o.tasks.find((x) => x.name === "Descale");
    panel._showTask(o.entry_id, t2.id);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(2000);
  await p.evaluate(({ finder }) => { eval(finder); window.__panel._activeTab = "history"; }, { finder: deepFindPanel });
  await p.waitForTimeout(1500);
  await shot("task-history.png");
});

// 7. Complete dialog (the espresso machine's Descale — required notes+cost, the ticked
// "parts used" section, and the one-click cost suggestion from the priced
// descaler tablets under the cost field).
await step("complete-dialog.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "Espresso Machine");
    const t2 = o.tasks.find((x) => x.name === "Descale");
    panel._openCompleteDialog(o.entry_id, t2.id, t2.name, t2.checklist, false);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(2500); // lazy dialog chunk + parts render
  await shot("complete-dialog.png");
  await closeDialogs();
});

// 7b. (2.75, #161) Meter reading round: two completion photos on the latest
// reading (drawn on a canvas in the browser and uploaded like the panel
// does — the multipart route needs the bearer token from the page), then
// the history tab with per-slot deltas + the thumbnail strip, and the
// complete dialog with one field per slot and the two photo pickers.
async function showWaterMeter(tab) {
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "Utility Meters");
    const t2 = o.tasks.find((x) => x.name === "Read Water Meter");
    panel._showTask(o.entry_id, t2.id);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(2500);
  if (tab) {
    await p.evaluate(({ finder, tab }) => { eval(finder); window.__panel._activeTab = tab; }, { finder: deepFindPanel, tab });
    await p.waitForTimeout(2500); // signed thumbnails
  }
}
await step("task-history-readings.png", async () => {
  await openPanel("dashboard");
  const seeded = await p.evaluate(async ({ finder, ha }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "Utility Meters");
    const t2 = o.tasks.find((x) => x.name === "Read Water Meter");
    const full = await panel.hass.connection.sendMessagePromise({ type: "maintenance_supporter/object", entry_id: o.entry_id });
    const task = (full.tasks || []).find((x) => x.id === t2.id);
    const done = (task.history || []).filter((h) => h.type === "completed").sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const latest = done[done.length - 1];
    if (!latest) return "no completion";
    if ((latest.photo_doc_ids || []).length) return "already";
    const token = JSON.parse(localStorage.getItem("hassTokens")).access_token;
    const draw = (label, digits, tint) => {
      const c = document.createElement("canvas"); c.width = 720; c.height = 540;
      const g = c.getContext("2d");
      g.fillStyle = tint; g.fillRect(0, 0, 720, 540);
      g.fillStyle = "#1b1f24"; g.beginPath(); g.roundRect(60, 90, 600, 360, 28); g.fill();
      g.fillStyle = "#e8eaed"; g.font = "bold 28px sans-serif"; g.fillText(label, 100, 150);
      g.fillStyle = "#0d0f12"; g.beginPath(); g.roundRect(100, 190, 520, 130, 12); g.fill();
      g.fillStyle = "#f5f5f5"; g.font = "bold 92px monospace";
      let x = 118; for (const ch of digits) { g.fillStyle = ch === "." ? "#ff7043" : "#f5f5f5"; g.fillText(ch, x, 290); x += ch === "." ? 32 : 60; }
      g.fillStyle = "#9aa0a6"; g.font = "22px sans-serif"; g.fillText("m³   Q3 2.5   Nr. 08-4471", 100, 380);
      g.strokeStyle = "#ff7043"; g.lineWidth = 6; g.beginPath(); g.arc(560, 380, 34, 0, Math.PI * 2); g.stroke();
      return new Promise((res) => c.toBlob(res, "image/jpeg", 0.86));
    };
    const ids = [];
    for (const [label, digits, tint, file] of [["COLD WATER", "01209.7", "#2f3e4e", "cold-water.jpg"], ["HOT WATER", "00356.0", "#4e3a2f", "hot-water.jpg"]]) {
      const blob = await draw(label, digits, tint);
      const fd = new FormData(); fd.append("entry_id", o.entry_id); fd.append("tags", "photo"); fd.append("file", blob, file);
      const r = await fetch(ha + "/api/maintenance_supporter/document/upload", { method: "POST", headers: { Authorization: "Bearer " + token }, body: fd }).then((x) => x.json());
      if (r.id) ids.push(r.id);
    }
    await panel.hass.connection.sendMessagePromise({ type: "maintenance_supporter/task/history/update", entry_id: o.entry_id, task_id: t2.id, original_timestamp: latest.timestamp, photo_doc_ids: ids });
    return ids.length + " photos";
  }, { finder: deepFindPanel, ha: HA });
  log("v2.75 photos:", seeded);
  await openPanel("dashboard");
  await showWaterMeter("history");
  await shot("task-history-readings.png");
});

// 7d. (2.78, #171) Global search: the tab-bar magnifier opens it, a fault
// code typed in finds the workshop manual by its contents (page + snippet).
await step("search.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => { eval(finder); window.__panel.shadowRoot.querySelector(".tab-search").click(); }, { finder: deepFindPanel });
  await p.waitForTimeout(400);
  let found = false;
  for (let i = 0; i < 20 && !found; i++) {
    await p.evaluate(({ finder }) => { eval(finder); const input = window.__panel.shadowRoot.querySelector(".palette-input"); input.value = "p0420 catalyst"; input.dispatchEvent(new Event("input")); }, { finder: deepFindPanel });
    await p.waitForTimeout(1200);
    found = await p.evaluate(({ finder }) => { eval(finder); return !!window.__panel.shadowRoot.querySelector(".palette-page"); }, { finder: deepFindPanel });
    if (!found) await p.waitForTimeout(2000); // extraction may still be running
  }
  await shot("search.png");
  await p.keyboard.press("Escape");
});

await step("complete-dialog-readings.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "Utility Meters");
    const t2 = o.tasks.find((x) => x.name === "Read Water Meter");
    panel._openCompleteDialog(o.entry_id, t2.id, t2.name, undefined, false);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(2500);
  await shot("complete-dialog-readings.png");
  await closeDialogs();
});

// 7c. (2.76, #169) Settings → Member avatars, clipped to the section.
await step("member-avatars.png", async () => {
  await openPanel("settings");
  await p.waitForTimeout(2500);
  const section = await p.evaluateHandle(({ finder }) => {
    eval(finder);
    const view = window.__panel.shadowRoot.querySelector("maintenance-settings-view");
    const el = view && view.shadowRoot.querySelector(".member-avatars");
    if (el) el.scrollIntoView({ block: "center" });
    return el;
  }, { finder: deepFindPanel });
  await p.waitForTimeout(800);
  const el = section.asElement();
  if (!el) throw new Error("member-avatars section not found");
  await el.screenshot({ path: OUT + "member-avatars.png" });
  log("SHOT member-avatars.png");
});

// 7d. (2.80, #165) Settings → Your own notification rule, clipped to the
// section. Notifications are switched on ONLY for this shot (event-only, so
// nothing is delivered and no sidebar badge appears in the other shots).
await step("notification-rule.png", async () => {
  const tpl = '{"category": "maintenance", "critical": {{ priority == "high" }}, "navigate_to": "{{ url }}"}';
  // The node-side WS client is closed by now — go through the panel's hass.
  const update = (settings) => p.evaluate(({ finder, settings }) => {
    eval(finder);
    return window.__panel.hass.callWS({ type: "maintenance_supporter/global/update", settings });
  }, { finder: deepFindPanel, settings });
  await openPanel("settings");
  await update({ notifications_enabled: true, notify_service: "notify.persistent_notification",
    notify_event_only: true, notify_extra_data: tpl });
  try {
    await openPanel("settings");
    await p.waitForTimeout(2500);
    const section = await p.evaluateHandle(({ finder }) => {
      eval(finder);
      const view = window.__panel.shadowRoot.querySelector("maintenance-settings-view");
      const el = view && view.shadowRoot.querySelector(".notify-rule");
      if (el) { el.style.padding = "10px 14px"; el.scrollIntoView({ block: "center" }); } // breathing room for the clip
      return el;
    }, { finder: deepFindPanel });
    await p.waitForTimeout(800);
    const el = section.asElement();
    if (!el) throw new Error("notify-rule section not found");
    await el.screenshot({ path: OUT + "notification-rule.png" });
    log("SHOT notification-rule.png");
  } finally {
    await update({ notifications_enabled: false, notify_service: "", notify_event_only: false, notify_extra_data: "" });
  }
});

// 8. Objects table (warranty chips green/amber/red, sortable columns)
await step("objects-table.png", async () => {
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    panel._view = "all_objects";
    panel._objectViewMode = "table";
  }, { finder: deepFindPanel });
  await p.waitForTimeout(1500);
  await shot("objects-table.png");
});

// 8b. All-parts view (#130): instance-wide inventory with consumer chips
await step("all-parts.png", async () => {
  // Opens the panel itself: shot alone, no earlier step has left it open.
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    window.__panel._showAllParts();
  }, { finder: deepFindPanel });
  await p.waitForTimeout(2000);
  await shot("all-parts.png");
});

// 8c. (2.89, #188) Select mode in All objects — two objects ticked, the bar offers Delete / Archive
await step("objects-bulk-select.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    panel._view = "all_objects";
    panel._objectViewMode = "cards";
    panel._bulk.objMode = true;
    panel._bulk.objSelected = new Set(panel._objects.filter((o) => /Pool Pump|Washing Machine/.test(o.object.name)).map((o) => o.entry_id));
  }, { finder: deepFindPanel });
  await p.waitForTimeout(1500);
  const ticked = await p.evaluate(() => window.__panel.shadowRoot.querySelectorAll(".object-card.bulk-selected").length);
  if (ticked !== 2) throw new Error(`two objects should be ticked, the page shows ${ticked}`);
  await shot("objects-bulk-select.png");
  await p.evaluate(({ finder }) => { eval(finder); window.__panel._bulk.objMode = false; window.__panel._bulk.objSelected = new Set(); }, { finder: deepFindPanel });
});

// 8d. (2.89, #187) Task dialog — a calendar entity as the schedule, next dates from its events
await step("task-dialog-calendar.png", async () => {
  await openPanel("dashboard");
  await openTaskDialog("Household", "Put the bins out", null, false, "schedule");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const dlg = window.__panel.shadowRoot.querySelector("maintenance-task-dialog");
    // Frame the schedule-type select at the top: type, calendar picker, hint,
    // offset and the next-dates preview then share one screen.
    const label = [...dlg.shadowRoot.querySelectorAll("label")].find((l) => /^schedule type/i.test((l.textContent || "").trim()));
    const el = label || dlg.shadowRoot.querySelector("ha-form");
    if (el) el.scrollIntoView({ block: "start" });
  }, { finder: deepFindPanel });
  await p.waitForTimeout(1500);
  await shot("task-dialog-calendar.png");
  await closeDialogs();
});

// 8e. (2.89, #185) Task dialog — notification icon override with preview + type default
await step("task-dialog-notify-icon.png", async () => {
  await openPanel("dashboard");
  await openTaskDialog("Smoke Detectors", "Press Test Buttons", null, false, "notifications");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const dlg = window.__panel.shadowRoot.querySelector("maintenance-task-dialog");
    const el = dlg.shadowRoot.querySelector(".notify-icon-picker");
    if (el) el.scrollIntoView({ block: "center" });
  }, { finder: deepFindPanel });
  await p.waitForTimeout(1500);
  await shot("task-dialog-notify-icon.png");
  await closeDialogs();
});

// 9. Settings tab (features, notifications, budget)
await step("settings-view.png", async () => {
  await openPanel("settings");
  await p.waitForTimeout(2000);
  await shot("settings-view.png");
});

// 10. Task dialog — Reading type + end-of-month schedule (last business day)
await step("task-dialog-schedule.png", async () => {
  await openPanel("dashboard");
  await openTaskDialog("Utility Meters", "Read Water Meter", null, false, "schedule");
  await shot("task-dialog-schedule.png");
  await closeDialogs();
});

// 11. Multi-entity trigger (Smoke Detectors battery — ANY-of-two threshold)
await step("multi-entity-trigger.png", async () => {
  await openPanel("dashboard");
  await openTaskDialog("Smoke Detectors", "Replace Batteries", "sensor trigger", false, "trigger");
  await shot("multi-entity-trigger.png");
  await closeDialogs();
});

// 12. Compound trigger (Book Pump Service — runtime OR pressure)
await step("compound-trigger.png", async () => {
  await openTaskDialog("Pool Pump", "Book Pump Service", "sensor trigger", false, "trigger");
  await shot("compound-trigger.png");
  await closeDialogs();
});

// 13. Completion action editor (Clean Impeller — turn pump back on)
await step("task-dialog-action.png", async () => {
  await openTaskDialog("Pool Pump", "Clean Impeller", "on complete", false, "completion");
  await shot("task-dialog-action.png");
  await closeDialogs();
});

// 14. Quick complete (Replace Filter): since #233 a switch in the
// Completion section with its prefill fold below it, no longer a <details>
// of its own, so scroll to the switch instead of a summary text.
await step("task-dialog-quick-complete.png", async () => {
  await openPanel("dashboard");
  await openTaskDialog("HVAC System", "Replace Filter", null, false, "completion");
  const found = await p.evaluate(({ finder }) => {
    eval(finder);
    const dlg = window.__panel.shadowRoot.querySelector("maintenance-task-dialog");
    // HA's ha-checkbox and ha-expansion-panel in the completion rule's
    // sidebar.
    const sw = dlg?.shadowRoot?.querySelector(".quick-complete-switch");
    const fold = dlg?.shadowRoot?.querySelector(".quick-complete-values");
    if (!sw || !fold) return false;
    fold.expanded = true;
    sw.scrollIntoView({ block: "start" });
    return sw.querySelector("ha-checkbox")?.checked === true;
  }, { finder: deepFindPanel });
  if (!found) throw new Error("the Quick complete switch is not on for Replace Filter");
  await p.waitForTimeout(800);
  await shot("task-dialog-quick-complete.png");
  await closeDialogs();
});

// 15. QR dialog (Family Car Change Oil)
await step("qr-dialog.png", async () => {
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    // 2.95 (#192): a task with quick-complete defaults — the dialog adds
    // the lightning-bolt code next to Info and Complete.
    const o = panel._objects.find((x) => x.object.name === "HVAC System");
    const t2 = o.tasks.find((x) => x.name === "Replace Filter");
    panel._openQrForTask(o.entry_id, t2.id, "HVAC System", t2.name);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(2500);
  await shot("qr-dialog.png");
  await closeDialogs();
});

// 15b. (2.95) Suggested setups: the Q7's tasks from before 2.95 offered their
// counter reset (the renamed one unticked), the S8's duties name the reset.
await step("suggested-setups-resets.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => { eval(finder); window.__panel._openSuggestedSetups(); }, { finder: deepFindPanel });
  await p.waitForTimeout(3500);
  await shot("suggested-setups-resets.png");
  // Escape does not reach this dialog's ha-dialog — close it directly, or it
  // lies over the next shots.
  await p.evaluate(() => {
    const st = [document.documentElement]; let n = 0;
    while (st.length && n < 60000) {
      const el = st.pop(); n++; if (!el) continue;
      if (el.tagName === "MAINTENANCE-SUGGESTED-SETUPS-DIALOG") el._close ? el._close() : (el._open = false);
      if (el.shadowRoot) st.push(el.shadowRoot);
      for (const k of (el.children || [])) st.push(k);
    }
  });
  await p.waitForTimeout(800);
});

// 15c. (2.95, #191) All areas, one area's page and its printable report.
await step("areas.png", async () => {
  await p.evaluate(({ finder }) => { eval(finder); window.__panel._showAllAreas(); }, { finder: deepFindPanel });
  await p.waitForTimeout(2500);
  await shot("areas.png");
});
await step("area-detail.png", async () => {
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const car = panel._objects.find((x) => x.object.name === "Family Car");
    panel._showArea(car.object.area_id);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(5000); // full histories load lazily
  await shot("area-detail.png");
});
await step("area-report.png", async () => {
  const popupPromise = ctx.waitForEvent("page", { timeout: 30000 });
  await p.evaluate(({ finder }) => {
    eval(finder);
    const view = window.__panel.shadowRoot.querySelector("maintenance-area-view");
    view._print();
  }, { finder: deepFindPanel });
  const report = await popupPromise;
  await report.waitForLoadState("load");
  await report.setViewportSize({ width: 1000, height: 1300 });
  await report.waitForTimeout(1500);
  await report.screenshot({ path: OUT + "area-report.png" });
  log("SHOT area-report.png");
  await report.close();
});

// 16. Entity attributes — Developer tools -> States with a task sensor
// selected (HA 2026.6's more-info dialog no longer shows an attributes panel).
await step("entity-attributes.png", async () => {
  await p.goto(HA + "/developer-tools/state", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(6000);
  await p.evaluate(() => {
    const deep = (pred) => { const st = [document.documentElement]; const o = []; let n = 0;
      while (st.length && n < 200000) { const el = st.pop(); n++; if (!el) continue;
        if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
        for (const k of (el.children || [])) st.push(k); } return o; };
    const hass = document.querySelector("home-assistant").hass;
    const id = Object.keys(hass.states).find((k) => k.startsWith("sensor.") && k.includes("oil_change"));
    // HA 2026.10.4 calls the States page "tools-state" (it was
    // "developer-tools-state").
    const devState = deep((el) => el.tagName === "TOOLS-STATE" || el.tagName === "DEVELOPER-TOOLS-STATE")[0];
    devState._entityIdChanged({ detail: { value: id } });
  });
  await p.waitForTimeout(2500);
  await shot("entity-attributes.png");
});

// 17. Lovelace card — a dedicated storage-mode dashboard (saving the default
// config has no effect: HA 2026 renders its auto home dashboard on /lovelace).
await step("lovelace-card.png", async () => {
  await openPanel();
  await p.evaluate(async () => {
    const hass = document.querySelector("home-assistant").hass;
    const send = (m) => hass.connection.sendMessagePromise(m);
    const dashboards = await send({ type: "lovelace/dashboards/list" });
    if (!dashboards.some((d) => d.url_path === "demo-cards")) {
      await send({ type: "lovelace/dashboards/create", url_path: "demo-cards", title: "Demo",
        require_admin: false, show_in_sidebar: true, mode: "storage" });
    }
    await send({ type: "lovelace/config/save", url_path: "demo-cards",
      config: { views: [{ title: "Cards", path: "cards", cards: [
        { type: "custom:maintenance-supporter-card", show_header: true, show_actions: true,
          filter_status: ["overdue", "triggered", "due_soon"], max_items: 8 },
      ] }] } });
  });
  await p.goto(HA + "/demo-cards", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(8000);
  // Clip to the card so the shot isn't a mostly-empty dashboard.
  const rect = await p.evaluate(() => {
    const deep = (pred) => { const st = [document.documentElement]; const o = []; let n = 0;
      while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
        if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
        for (const k of (el.children || [])) st.push(k); } return o; };
    const card = deep((el) => el.tagName === "MAINTENANCE-SUPPORTER-CARD")[0];
    if (!card) return null;
    const r = card.getBoundingClientRect();
    return { x: Math.max(0, r.x - 16), y: Math.max(0, r.y - 16), width: Math.min(r.width + 32, 1600), height: Math.min(r.height + 32, 1000) };
  });
  if (!rect || rect.width < 100) throw new Error("card not rendered");
  await p.screenshot({ path: OUT + "lovelace-card.png", clip: rect });
  log("SHOT lovelace-card.png (clipped)");
});

// 17b. The whole panel as a card (#174) — a panel view on the demo dashboard.
await step("panel-card.png", async () => {
  await p.evaluate(async () => {
    const hass = document.querySelector("home-assistant").hass;
    const send = (m) => hass.connection.sendMessagePromise(m);
    const dashboards = await send({ type: "lovelace/dashboards/list" });
    if (!dashboards.some((d) => d.url_path === "demo-cards")) {
      await send({ type: "lovelace/dashboards/create", url_path: "demo-cards", title: "Demo",
        require_admin: false, show_in_sidebar: true, mode: "storage" });
    }
    const cur = await send({ type: "lovelace/config", url_path: "demo-cards" }).catch(() => null);
    const views = (cur && cur.views ? cur.views : []).filter((v) => v.path !== "maintenance");
    views.push({ title: "Maintenance", path: "maintenance", type: "panel", cards: [
      { type: "custom:maintenance-supporter-panel-card", tab: "today" },
    ] });
    await send({ type: "lovelace/config/save", url_path: "demo-cards", config: { ...(cur || {}), views } });
  });
  await p.goto(HA + "/demo-cards/maintenance", { waitUntil: "domcontentloaded" });
  let ready = false;
  for (let i = 0; i < 30 && !ready; i++) {
    await p.waitForTimeout(1000);
    ready = await p.evaluate(() => {
      const deep = (pred) => { const st = [document.documentElement]; const o = []; let n = 0;
        while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
          if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
          for (const k of (el.children || [])) st.push(k); } return o; };
      const panel = deep((el) => el.tagName === "MAINTENANCE-SUPPORTER-PANEL" && el.embedded)[0];
      return !!panel && Array.isArray(panel._objects) && panel._objects.length > 0;
    }).catch(() => false);
  }
  if (!ready) throw new Error("panel card not rendered");
  await p.waitForTimeout(1500);
  await shot("panel-card.png");
});

// 18. HA-native calendar entity (month view)
await step("calendar.png", async () => {
  await p.goto(HA + "/calendar", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(6000);
  await shot("calendar.png");
});

// 19. Native To-do list entity
await step("todo-list.png", async () => {
  // The integration's own list, not whichever list HA opens first. (The
  // 2.67 steps below were once pasted INSIDE this step, so the shot showed
  // the last page they opened, the oil-change task.)
  await p.goto(HA + "/todo?entity_id=todo.maintenance", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(6000);
  await shot("todo-list.png");
});

// 19b. (2.67) Shopping-list sync — the espresso buy reminder mirrored into
// the household's Local To-do list (the sync only ever touches its own rows).
await step("shopping-list-sync.png", async () => {
  await p.goto(HA + "/todo?entity_id=todo.shopping_list", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(6000);
  await shot("shopping-list-sync.png");
});

// 19b'. (2.67) The Settings > General dropdown that picks the shopping list.
await step("settings-shopping-list.png", async () => {
  await openPanel("settings");
  await p.waitForTimeout(2000);
  await p.evaluate(({ finder }) => {
    eval(finder);
    const sv = window.__panel.shadowRoot.querySelector("maintenance-settings-view");
    const root = sv && sv.shadowRoot ? sv.shadowRoot : window.__panel.shadowRoot;
    const row = [...root.querySelectorAll(".setting-row")].find((el) => /shopping list/i.test(el.textContent || ""));
    if (row) row.scrollIntoView({ block: "center" });
  }, { finder: deepFindPanel });
  await p.waitForTimeout(1200);
  await shot("settings-shopping-list.png");
});

// 19c. (2.67) Proof of presence: the task dialog's "Require tag scan" toggle
// (next to the NFC tag field) and the complete dialog's up-front notice.
await step("task-dialog-tag-scan.png", async () => {
  await openPanel("dashboard");
  await openTaskDialog("Smoke Detectors", "Press Test Buttons", null, false, "completion");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const dlg = window.__panel.shadowRoot.querySelector("maintenance-task-dialog");
    const el = [...dlg.shadowRoot.querySelectorAll("label, span, div")]
      .find((x) => /only complete by scanning|scanning the tag/i.test(x.textContent || "") && x.children.length < 4);
    if (el) el.scrollIntoView({ block: "center" });
  }, { finder: deepFindPanel });
  await p.waitForTimeout(1200);
  await shot("task-dialog-tag-scan.png");
  await closeDialogs();
});
await step("complete-dialog-tag-scan.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "Smoke Detectors");
    const t2 = o.tasks.find((x) => x.name === "Press Test Buttons");
    panel._openCompleteDialog(o.entry_id, t2.id, t2.name, t2.checklist, false);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(2500);
  await shot("complete-dialog-tag-scan.png");
  await closeDialogs();
});

// 19d. (2.67) Markdown notes rendered on the oil-change task detail.
await step("task-notes-markdown.png", async () => {
  await openPanel("dashboard");
  await p.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "Family Car");
    const t2 = o.tasks.find((x) => x.name === "Change Oil");
    panel._showTask(o.entry_id, t2.id);
  }, { finder: deepFindPanel });
  await p.waitForTimeout(3000);
  await shot("task-notes-markdown.png");
});

// 20. Config flow (integration options via Settings → Integrations)
await step("config-flow.png", async () => {
  await p.goto(HA + "/config/integrations/integration/maintenance_supporter", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(5000);
  const clicked = await p.evaluate(() => {
    const deep = (pred) => { const st = [document.documentElement]; const o = []; let n = 0;
      while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
        if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
        for (const k of (el.children || [])) st.push(k); } return o; };
    // The global settings entry (unique per install) carries the gear-icon
    // configure button; object entries do too — the first is fine.
    const label = (el) => (el.getAttribute && (el.getAttribute("aria-label") || el.getAttribute("label") || el.title) || "") + " " + (el.textContent || "");
    const cand = deep((el) => ["HA-BUTTON", "MWC-BUTTON", "HA-ICON-BUTTON"].includes(el.tagName) && /configur|options/i.test(label(el)));
    if (cand[0]) { cand[0].click(); return true; }
    return false;
  });
  if (!clicked) throw new Error("no configure button found");
  await p.waitForTimeout(3500);
  await shot("config-flow.png");
  await closeDialogs();
});

// ── Mobile shots ────────────────────────────────────────────────────────────
// NOTE: creating a second context on a long-lived playwright-server can wedge
// silently (observed 2026-07-05). If mobile steps hang, restart the
// playwright-server container and run e2e/shots-fix.mjs, which shoots mobile
// first on a fresh connection.
const mctx = await b.newContext({ viewport: { width: 400, height: 860 }, colorScheme: "dark", isMobile: true, hasTouch: true });
// F5 keeps the panel's page since 2.116 (history state); every visit here starts fresh.
await mctx.addInitScript(() => { try { history.replaceState(null, ""); } catch { /* ignore */ } });
await mctx.addInitScript(({ t, ha }) => {
  localStorage.setItem("hassTokens", JSON.stringify({
    access_token: t, token_type: "Bearer", expires_in: 1800,
    hassUrl: ha, clientId: ha + "/", expires: Date.now() + 9e11, refresh_token: "",
  }));
  localStorage.setItem("msp-overview-tab", "today");
}, { t: token, ha: HA });
const mp = await mctx.newPage();

await step("mobile-overview.png", async () => {
  await mp.goto(HA + "/maintenance-supporter", { waitUntil: "domcontentloaded" });
  await mp.waitForTimeout(6000);
  await shot("mobile-overview.png", mp);
});

await step("mobile-task.png", async () => {
  await mp.evaluate(({ finder }) => {
    eval(finder);
    const panel = window.__panel;
    const o = panel._objects.find((x) => x.object.name === "HVAC System");
    const t2 = o.tasks.find((x) => x.name === "Replace Filter");
    panel._showTask(o.entry_id, t2.id);
  }, { finder: deepFindPanel });
  await mp.waitForTimeout(3000);
  await shot("mobile-task.png", mp);
});

log(failures.length ? "DONE WITH FAILURES: " + failures.join(", ") : "DONE ALL OK");
clearTimeout(wd);
await b.close();
process.exit(failures.length ? 1 : 0);
