/** The docs pictures of 2.128 on the seeded demo, dark theme:
 *
 *  - part-order-reminder.png (#323): the Family Car's tasks with two buy
 *    reminders. The cabin air filter is on order, so its reminder reads
 *    *Receive …* and its truck button is filled; the wiper blades still read
 *    *Buy …* and offer the order.
 *  - history-note-markdown.png (D#320): a completion's note in the task
 *    history with bold words, a list and a link.
 *  - state-rule-starts-due.png (D#325): the task editor on a rule "changes to
 *    Problem" whose sensor reads *Problem* already, with the line that says
 *    the task is triggered as soon as it is saved.
 *
 *  Two parts on the Family Car, a "Dishwasher" object with its salt sensor
 *  and the note of one completion are put on the demo before the browser
 *  opens and taken off again in the finally, so the other scripts keep the
 *  demo they know.
 *  Prereqs: seeded ha-shots (restarted after backend changes) +
 *  playwright-server running. Some pictures only:
 *  node shots-2-128.mjs part-order-reminder.png,history-note-markdown.png */
import { chromium } from "@playwright/test";
import { haLogin, watchdog, wsClient } from "./ws-client.mjs";

const REST = "http://127.0.0.1:8131", HA = "http://ha-shots:8123", PW_WS = "ws://127.0.0.1:3000/";
const OUT = new URL("../docs/images/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const D = "maintenance_supporter";
const FILTER = "Cabin air filter", BLADES = "Wiper blades", WASHER = "Dishwasher", SALT = "binary_sensor.dishwasher_salt";
/** The completion whose note the history picture shows: the first that exists. */
const NOTED = [["Espresso Machine", "Descale"], ["Family Car", "Change Oil"]];
const NOTE = [
  "**Took two rounds**, the first rinse came out cloudy.",
  "",
  "- Two tablets instead of one",
  "- Tank rinsed twice afterwards",
  "",
  "How it goes: [the maker's descaling guide](https://example.com/espresso/descaling)",
].join("\n");
const log = (...a) => console.log(...a);
const only = process.argv[2];
const want = (name) => !only || only.split(",").includes(name);
watchdog(10 * 60e3, "2.128 shots");

const DEEP = `const deep = (pred) => { const st=[document.documentElement]; const o=[]; let n=0;
  while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
    if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
    for (const k of (el.children || [])) st.push(k); } return o; };
  window.__deep = deep;
  window.__panel = deep((el) => el.tagName === "MAINTENANCE-SUPPORTER-PANEL")[0];
  window.__byClass = (name) => deep((el) => el.classList && el.classList.contains(name));
  window.__dialog = () => deep((el) => el.tagName === "MAINTENANCE-TASK-DIALOG")[0];`;

const token = await haLogin(REST, { user: "demo", pass: "demo-pass-1", cid: HA + "/" });
const api = await wsClient(REST, token);
const failures = [];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const objects = async () => (await api.send({ type: `${D}/objects` })).objects || [];
const full = async (entryId) => api.send({ type: `${D}/object`, entry_id: entryId }).catch(() => ({}));
const rest = (path, method, body) => fetch(`${REST}${path}`, {
  method,
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

/** The newest completion of the first task of NOTED that has one. */
async function notedCompletion() {
  const objs = await objects();
  for (const [objectName, taskName] of NOTED) {
    const obj = objs.find((o) => o.object?.name === objectName);
    if (!obj) continue;
    const task = ((await full(obj.entry_id)).tasks || []).find((t) => t.name === taskName);
    const done = (task?.history || []).filter((h) => h.type === "completed").sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    if (done.length) return { entry_id: obj.entry_id, task_id: task.id, entry: done[done.length - 1] };
  }
  return null;
}

const setNote = (c, notes) => api.send({
  type: `${D}/task/history/update`, entry_id: c.entry_id, task_id: c.task_id, original_timestamp: c.entry.timestamp, notes,
});

// The note the completion had, to put back. A run that died left ours there:
// the seed gives these completions no note, so that one is taken off.
let noted = null;
let noteBefore = null;

async function unseed() {
  const objs = await objects();
  const car = objs.find((o) => o.object?.name === "Family Car");
  if (car) {
    for (const part of ((await full(car.entry_id)).parts || [])) {
      if (part.name === FILTER || part.name === BLADES) await api.send({ type: `${D}/part/delete`, entry_id: car.entry_id, part_id: part.id });
    }
  }
  for (const o of objs.filter((x) => x.object?.name === WASHER)) await api.send({ type: `${D}/object/delete`, entry_id: o.entry_id });
  await rest(`/api/states/${SALT}`, "DELETE").catch(() => {});
  const c = noted || (await notedCompletion());
  if (c && (noted || c.entry.notes === NOTE)) await setNote(c, noted ? noteBefore : null);
}

// ── Seed, all before the browser (a WS call after the page opens hangs) ──
const ids = {};
try {
  await unseed(); // a crashed earlier run
  await pause(1500);
  const car = (await objects()).find((o) => o.object?.name === "Family Car");
  if (!car) throw new Error("no Family Car on the demo");
  ids.car = car.entry_id;
  const filter = (await api.send({
    type: `${D}/part/create`, entry_id: ids.car, name: FILTER, vendor: "Mann-Filter", mpn: "CUK 2939",
    storage_location: "Garage shelf", cost: 24.9, stock: 0, reorder_threshold: 1, restock_quantity: 2, auto_buy_task: true,
  })).part_id;
  await pause(2500);
  await api.send({
    type: `${D}/part/create`, entry_id: ids.car, name: BLADES, vendor: "Bosch", mpn: "A 297 S",
    storage_location: "Garage shelf", cost: 31.5, stock: 0, reorder_threshold: 1, restock_quantity: 1, auto_buy_task: true,
  });
  await pause(2500);
  await api.send({ type: `${D}/part/order`, entry_id: ids.car, part_id: filter, quantity: 2, expected_date: inDays(4) });
  await pause(2500);
  const reminders = ((await full(ids.car)).tasks || []).map((t) => t.name).filter((n) => /cabin air filter|wiper blades/i.test(n));
  log("reminders:", reminders.join(" | "));
  if (reminders.length !== 2) throw new Error("the Family Car has no two buy reminders");

  noted = await notedCompletion();
  if (!noted) throw new Error("no completion to put a note on");
  noteBefore = noted.entry.notes ?? null;
  ids.noted = { entry_id: noted.entry_id, task_id: noted.task_id };
  await setNote(noted, NOTE);

  // A problem sensor that reads "Problem" already, and a rule that so far waits for it to end.
  await rest(`/api/states/${SALT}`, "POST", { state: "on", attributes: { device_class: "problem", friendly_name: "Dishwasher salt" } });
  ids.washer = (await api.send({ type: `${D}/object/create`, name: WASHER, manufacturer: "Bosch", model: "Serie 6" })).entry_id;
  await pause(1500);
  await api.send({
    type: `${D}/task/create`, entry_id: ids.washer, name: "Refill the Salt", task_type: "service", schedule_type: "sensor_based",
    trigger_config: { type: "state_change", entity_id: SALT, entity_ids: [SALT], trigger_to_state: "off", trigger_target_changes: 1 },
  });
  await pause(2500);
  ids.washerTask = (await objects()).find((o) => o.entry_id === ids.washer)?.tasks?.[0]?.id;
  if (!ids.washerTask) throw new Error("the Dishwasher has no task");
} catch (e) {
  log("FAIL seed", String(e && e.message || e).slice(0, 200));
  failures.push("seed");
}

const b = await chromium.connect(PW_WS, { timeout: 20000 });
const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, colorScheme: "dark" });
// F5 keeps the panel's page since 2.116 (history state); every visit here starts fresh.
await ctx.addInitScript(() => { try { history.replaceState(null, ""); } catch { /* ignore */ } });
await ctx.addInitScript(({ t, ha }) => {
  localStorage.setItem("hassTokens", JSON.stringify({
    access_token: t, token_type: "Bearer", expires_in: 1800,
    hassUrl: ha, clientId: ha + "/", expires: Date.now() + 9e11, refresh_token: "",
  }));
  localStorage.setItem("msp-overview-tab", '"dashboard"');
}, { t: token, ha: HA });
const p = await ctx.newPage();
p.on("console", (m) => { if (m.type() === "log" && m.text().startsWith("check:")) log("page:", m.text()); });

async function openPanel() {
  await p.goto(HA + "/maintenance-supporter", { waitUntil: "domcontentloaded" });
  for (let i = 0; i < 30; i++) {
    await p.waitForTimeout(1000);
    const ok = await p.evaluate(({ d, id }) => {
      eval(d);
      return !!window.__panel && Array.isArray(window.__panel._objects) && window.__panel._objects.some((o) => o.entry_id === id);
    }, { d: DEEP, id: ids.washer }).catch(() => false);
    if (ok) break;
  }
  await p.waitForTimeout(1200);
}

/** What `finder` returns ({x, y, width, height} in the page), kept inside the window. */
async function clipOf(finder) {
  return p.evaluate(({ d, finder }) => {
    eval(d);
    // eslint-disable-next-line no-new-func
    const r = new Function("return (" + finder + ")()")();
    const x = Math.max(0, Math.floor(r.x)), y = Math.max(0, Math.floor(r.y));
    return { x, y, width: Math.min(Math.ceil(r.width), innerWidth - x), height: Math.min(Math.ceil(r.height), innerHeight - y) };
  }, { d: DEEP, finder });
}

async function shoot(name, prepare, { verify, clip } = {}) {
  if (!want(name) || failures.includes("seed")) return;
  log("STEP", name);
  try {
    await openPanel();
    await p.evaluate(prepare, { d: DEEP, ids });
    await p.waitForTimeout(2000);
    const ok = verify ? await p.evaluate(verify, { d: DEEP, ids }) : true;
    if (!ok) throw new Error("what the picture is about did not render");
    await p.screenshot({ path: OUT + name, ...(clip ? { clip: await clipOf(clip) } : {}) });
    log("SHOT", name);
  } catch (e) {
    failures.push(name);
    log("FAIL", name, String(e && e.message || e).slice(0, 200));
  }
}

try {
  // 1. A reminder that says Receive, and the truck button in front of Complete.
  await shoot("part-order-reminder.png", async ({ d, ids }) => {
    eval(d);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__panel._showObject(ids.car);
    for (let i = 0; i < 40 && window.__byClass("row-order").length < 2; i++) await sleep(300);
    window.__byClass("object-tasks")[0]?.scrollIntoView({ block: "center" });
  }, {
    // The object's task list under its heading, as wide as the panel. It ends
    // with the last row: the buttons below belong to something else.
    clip: `() => { const table = window.__byClass("object-tasks")[0]; const t = table.getBoundingClientRect(); const r = window.__panel.getBoundingClientRect();
      const head = table.previousElementSibling ? table.previousElementSibling.getBoundingClientRect() : t;
      const top = (head.height > 0 && t.y - head.y < 90 ? head.y : t.y) - 14;
      return { x: r.x, y: top, width: r.width, height: t.bottom - top + 4 }; }`,
    verify: ({ d }) => {
      eval(d);
      const rows = window.__byClass("task-row").filter((row) => row.closest(".object-tasks"));
      const of = (re) => rows.find((row) => re.test(row.textContent || ""));
      const receive = of(/Receive Cabin air filter/), buy = of(/Buy Wiper blades/);
      console.log("check: rows", rows.length, "receive", !!receive, "buy", !!buy);
      return !!receive?.querySelector(".row-order.on-order") && !!buy?.querySelector(".row-order:not(.on-order)");
    },
  });

  // 2. A completion's note as Markdown: bold, a list, a link.
  await shoot("history-note-markdown.png", async ({ d, ids }) => {
    eval(d);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__panel._showTask(ids.noted.entry_id, ids.noted.task_id);
    // The note's words are drawn inside ha-markdown's own tree: go by what it was given.
    const note = () => window.__byClass("history-notes").find((el) => /Took two rounds/.test(el.querySelector("ha-markdown")?.content || ""));
    const drawn = () => window.__deep((el) => el.tagName === "LI" && /Two tablets/.test(el.textContent || "")).length > 0;
    for (let i = 0; i < 60 && !(note() && drawn()); i++) await sleep(300);
    window.__note = note;
    note()?.closest(".history-entry")?.scrollIntoView({ block: "center" });
  }, {
    // The noted entry and the one below it, as wide as the history.
    clip: `() => { const e = window.__note().closest(".history-entry"); const a = e.getBoundingClientRect();
      const next = e.nextElementSibling && e.nextElementSibling.classList.contains("history-entry") ? e.nextElementSibling.getBoundingClientRect() : a;
      const w = (e.closest(".history-timeline") || e.parentElement).getBoundingClientRect();
      return { x: w.x - 16, y: a.y - 16, width: w.width + 32, height: next.bottom - a.y + 20 }; }`,
    verify: ({ d }) => {
      eval(d);
      const note = window.__note?.();
      const md = note?.querySelector("ha-markdown");
      // Everything drawn for the note, through the shadow trees below it.
      const inside = [];
      const walk = (root) => { for (const el of root.querySelectorAll("*")) { inside.push(el); if (el.shadowRoot) walk(el.shadowRoot); } };
      if (md) { walk(md); if (md.shadowRoot) walk(md.shadowRoot); }
      const has = (tag) => inside.some((el) => el.tagName === tag);
      console.log("check: note", !!note, "markdown", !!md, "li", has("LI"), "a", has("A"), "strong", has("STRONG"));
      return !!md && has("LI") && has("A") && has("STRONG");
    },
  });

  // 3. The editor says that the rule finds its state there already.
  await shoot("state-rule-starts-due.png", async ({ d, ids }) => {
    eval(d);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const panel = window.__panel;
    const obj = panel._objects.find((o) => o.entry_id === ids.washer);
    const dlg = panel.shadowRoot.querySelector("maintenance-task-dialog") || (await panel._ui("maintenance-task-dialog"));
    await dlg.openEdit(ids.washer, obj.tasks[0]);
    // A rule shows as a sentence; its fields open with the row.
    await sleep(600);
    dlg._ruleSel = "trigger";
    await sleep(600);
    // What the rule waits for, changed to the state the sensor reads.
    dlg._triggerToState = "on";
    for (let i = 0; i < 30 && !dlg.shadowRoot.querySelector(".starts-due"); i++) await sleep(300);
    const hint = dlg.shadowRoot.querySelector(".starts-due");
    hint?.scrollIntoView({ block: "center" });
    // Only the rule's own pane scrolls to the line: what else moved with it
    // (the task's fields on the left) goes back to its top.
    let inner = true;
    for (let el = hint; el; el = el.parentElement || el.getRootNode()?.host) {
      if (el.scrollTop > 0) { if (!inner) el.scrollTop = 0; inner = false; }
    }
  }, {
    verify: ({ d }) => {
      eval(d);
      const dlg = window.__dialog();
      const hint = dlg?.shadowRoot?.querySelector(".starts-due")?.textContent || "";
      console.log("check: hint", hint.trim());
      return dlg && dlg._open !== false && /Dishwasher salt reads .Problem. right now/.test(hint);
    },
  });
} finally {
  await ctx.close().catch(() => {});
  await unseed().catch((e) => log("FAIL unseed", String(e && e.message || e).slice(0, 200)));
}

api.close();
await b.close();
if (failures.length) {
  console.error("FAILED:", failures.join(", "));
  process.exit(1);
}
process.exit(0);
