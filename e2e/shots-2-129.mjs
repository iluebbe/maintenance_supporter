/** The docs pictures of 2.129 on the seeded demo, dark theme: passed or
 *  failed (discussion #321).
 *
 *  - complete-dialog-result.png: the complete dialog of a test that asks for
 *    its result, *Failed* chosen, and under the two buttons what that does.
 *  - task-dialog-result.png: the task editor's *Completing it* fields with
 *    the question ticked, the task a failed result makes due and the tasks
 *    it pauses until then.
 *  - result-failed-tasks.png: the object's tasks after the failed test: the
 *    replacement is due, the test and the cleaning are paused.
 *  - history-result.png: the task history with *Failed* and *Passed* beside
 *    the entries.
 *
 *  A "Hallway Smoke Alarm" with three tasks and two passed tests is put on
 *  the demo before the browser opens; the failed test is recorded through
 *  the page for the last two pictures. The object is deleted again in the
 *  finally, so the other scripts keep the demo they know.
 *  Prereqs: seeded ha-shots (restarted after backend changes) +
 *  playwright-server running. Some pictures only:
 *  node shots-2-129.mjs complete-dialog-result.png,task-dialog-result.png */
import { chromium } from "@playwright/test";
import { haLogin, watchdog, wsClient } from "./ws-client.mjs";

const REST = "http://127.0.0.1:8131", HA = "http://ha-shots:8123", PW_WS = "ws://127.0.0.1:3000/";
const OUT = new URL("../docs/images/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const D = "maintenance_supporter";
const ALARM = "Hallway Smoke Alarm";
const TEST = "Test the Alarm", VENTS = "Vacuum the Vents", REPLACE = "Replace the Alarm";
const FAILED_NOTE = "No sound from the horn, even with a fresh battery.";
const log = (...a) => console.log(...a);
const only = process.argv[2];
const want = (name) => !only || only.split(",").includes(name);
watchdog(10 * 60e3, "2.129 shots");

const DEEP = `const deep = (pred) => { const st=[document.documentElement]; const o=[]; let n=0;
  while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
    if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
    for (const k of (el.children || [])) st.push(k); } return o; };
  window.__deep = deep;
  window.__panel = deep((el) => el.tagName === "MAINTENANCE-SUPPORTER-PANEL")[0];
  window.__byClass = (name) => deep((el) => el.classList && el.classList.contains(name));
  window.__dialog = () => deep((el) => el.tagName === "MAINTENANCE-TASK-DIALOG")[0];
  window.__complete = () => deep((el) => el.tagName === "MAINTENANCE-COMPLETE-DIALOG")[0];`;

const token = await haLogin(REST, { user: "demo", pass: "demo-pass-1", cid: HA + "/" });
const api = await wsClient(REST, token);
const failures = [];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const daysAgo = (n) => new Date(Date.now() - n * 864e5);
const objects = async () => (await api.send({ type: `${D}/objects` })).objects || [];

async function unseed() {
  for (const o of (await objects()).filter((x) => x.object?.name === ALARM)) await api.send({ type: `${D}/object/delete`, entry_id: o.entry_id });
}

// ── Seed, all before the browser (a WS call after the page opens hangs) ──
const ids = {};
try {
  await unseed(); // a crashed earlier run
  await pause(1500);
  ids.alarm = (await api.send({ type: `${D}/object/create`, name: ALARM, manufacturer: "Ei Electronics", model: "Ei650" })).entry_id;
  await pause(1500);
  const create = async (fields) => (await api.send({ type: `${D}/task/create`, entry_id: ids.alarm, schedule_type: "time_based", ...fields })).task_id;
  ids.replace = await create({ name: REPLACE, task_type: "replacement", interval_days: 3650, last_performed: daysAgo(1500).toISOString().slice(0, 10) });
  ids.vents = await create({ name: VENTS, task_type: "cleaning", interval_days: 180, last_performed: daysAgo(70).toISOString().slice(0, 10) });
  ids.test = await create({
    name: TEST, task_type: "inspection", interval_days: 30,
    ask_result: true, on_fail: { due: ids.replace, pause: [ids.vents], pause_self: true },
  });
  await pause(2000);
  // Two tests that passed, so the history has more to say than the failure.
  for (const days of [61, 31]) {
    await api.send({ type: `${D}/task/complete`, entry_id: ids.alarm, task_id: ids.test, result: "passed", completed_at: daysAgo(days).toISOString() });
    await pause(1200);
  }
  const test = (await api.send({ type: `${D}/object`, entry_id: ids.alarm })).tasks.find((t) => t.id === ids.test);
  log("seeded:", JSON.stringify({ ask_result: test?.ask_result, on_fail: test?.on_fail, history: (test?.history || []).map((h) => h.result) }));
  if (!test?.ask_result || !test?.on_fail?.due) throw new Error("the test does not ask for its result");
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
    }, { d: DEEP, id: ids.alarm }).catch(() => false);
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

/** The failed test, recorded once, through the page's own connection. */
const FAIL_THE_TEST = `async (panel, ids, note) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const task = () => (panel._objects.find((o) => o.entry_id === ids.alarm)?.tasks || []).find((t) => t.id === ids.test);
  if (!task()?.paused) {
    await panel.hass.connection.sendMessagePromise({ type: "maintenance_supporter/task/complete", entry_id: ids.alarm, task_id: ids.test, result: "failed", notes: note });
    for (let i = 0; i < 40 && !task()?.paused; i++) await sleep(300);
  }
}`;

async function shoot(name, prepare, { verify, clip } = {}) {
  if (!want(name) || failures.includes("seed")) return;
  log("STEP", name);
  try {
    await openPanel();
    await p.evaluate(prepare, { d: DEEP, ids, note: FAILED_NOTE, fail: FAIL_THE_TEST });
    await p.waitForTimeout(2000);
    const ok = verify ? await p.evaluate(verify, { d: DEEP, ids, note: FAILED_NOTE }) : true;
    if (!ok) throw new Error("what the picture is about did not render");
    await p.screenshot({ path: OUT + name, ...(clip ? { clip: await clipOf(clip) } : {}) });
    log("SHOT", name);
  } catch (e) {
    failures.push(name);
    log("FAIL", name, String(e && e.message || e).slice(0, 200));
  }
}

try {
  // 1. The dialog asks first; Failed is chosen and says what it starts.
  await shoot("complete-dialog-result.png", async ({ d, ids }) => {
    eval(d);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const panel = window.__panel;
    panel._showObject(ids.alarm);
    await sleep(800);
    const task = panel._objects.find((o) => o.entry_id === ids.alarm).tasks.find((t) => t.id === ids.test);
    panel._openCompleteDialog(ids.alarm, task.id, task.name, undefined, false);
    let dlg = null;
    for (let i = 0; i < 30 && !dlg?.shadowRoot?.querySelector(".result-btn"); i++) {
      await sleep(250);
      dlg = window.__complete();
    }
    dlg.shadowRoot.querySelector(".result-btn.result-failed").click();
    await dlg.updateComplete;
  }, {
    verify: ({ d }) => {
      eval(d);
      const root = window.__complete()?.shadowRoot;
      const chosen = root?.querySelector(".result-btn.selected")?.textContent?.trim();
      const says = root?.querySelector(".result-note")?.textContent?.trim() || "";
      console.log("check: chosen", chosen, "| note", says);
      return chosen === "Failed" && /Replace the Alarm/.test(says) && /Vacuum the Vents/.test(says);
    },
  });

  // 2. The editor: the question, the task to make due, the tasks to pause.
  await shoot("task-dialog-result.png", async ({ d, ids }) => {
    eval(d);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const panel = window.__panel;
    const obj = panel._objects.find((o) => o.entry_id === ids.alarm);
    const dlg = panel.shadowRoot.querySelector("maintenance-task-dialog") || (await panel._ui("maintenance-task-dialog"));
    await dlg.openEdit(ids.alarm, obj.tasks.find((t) => t.id === ids.test));
    // A rule shows as a sentence; its fields open with the row.
    await sleep(600);
    dlg._ruleSel = "completion";
    for (let i = 0; i < 30 && !dlg.shadowRoot.querySelector(".on-fail-pause"); i++) await sleep(300);
    const list = dlg.shadowRoot.querySelector(".on-fail-pause");
    list?.scrollIntoView({ block: "center" });
    // Only the pane with the fields scrolls to the list: what else moved
    // with it (the rules on the left) goes back to its top.
    let inner = true;
    for (let el = list; el; el = el.parentElement || el.getRootNode()?.host) {
      if (el.scrollTop > 0) { if (!inner) el.scrollTop = 0; inner = false; }
    }
  }, {
    verify: ({ d }) => {
      eval(d);
      const dlg = window.__dialog();
      const root = dlg?.shadowRoot;
      const asks = !!root?.querySelector(".ask-result-switch ha-checkbox")?.checked;
      const ticked = [...(root?.querySelectorAll(".on-fail-pause ha-checkbox") || [])].filter((box) => box.checked).map((box) => box.textContent.trim());
      const box = root?.querySelector(".ask-result-switch")?.getBoundingClientRect();
      console.log("check: asks", asks, "| paused", ticked.join(", "), "| question at", Math.round(box?.y ?? -1));
      // The question itself has to be in the picture, above the list.
      return dlg && dlg._open !== false && asks && ticked.length === 2 && !!box && box.y > 60 && box.bottom < innerHeight;
    },
  });

  // 3. After the failed test: the replacement is due, two tasks wait for it.
  await shoot("result-failed-tasks.png", async ({ d, ids, note, fail }) => {
    eval(d);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const panel = window.__panel;
    // eslint-disable-next-line no-new-func
    await new Function("return (" + fail + ")")()(panel, ids, note);
    panel._showObject(ids.alarm);
    for (let i = 0; i < 40 && window.__byClass("object-tasks").length < 1; i++) await sleep(300);
    await sleep(900);
    window.__byClass("object-tasks")[0]?.scrollIntoView({ block: "center" });
  }, {
    // The object's task list under its heading, as wide as the panel, ending with its last row.
    clip: `() => { const table = window.__byClass("object-tasks")[0]; const t = table.getBoundingClientRect(); const r = window.__panel.getBoundingClientRect();
      const head = table.previousElementSibling ? table.previousElementSibling.getBoundingClientRect() : t;
      const top = (head.height > 0 && t.y - head.y < 90 ? head.y : t.y) - 14;
      return { x: r.x, y: top, width: r.width, height: t.bottom - top + 4 }; }`,
    verify: ({ d, ids }) => {
      eval(d);
      const tasks = window.__panel._objects.find((o) => o.entry_id === ids.alarm)?.tasks || [];
      const of = (id) => tasks.find((t) => t.id === id) || {};
      const rows = window.__byClass("task-row").filter((row) => row.closest(".object-tasks"));
      console.log("check: rows", rows.length, "| test paused", !!of(ids.test).paused, "| vents paused", !!of(ids.vents).paused, "| replace", of(ids.replace).status, of(ids.replace).days_until_due);
      return rows.length === 3 && !!of(ids.test).paused && !!of(ids.vents).paused && !of(ids.replace).paused && of(ids.replace).days_until_due <= 0;
    },
  });

  // 4. The history says how each test went.
  await shoot("history-result.png", async ({ d, ids, note, fail }) => {
    eval(d);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const panel = window.__panel;
    // eslint-disable-next-line no-new-func
    await new Function("return (" + fail + ")")()(panel, ids, note);
    panel._showTask(ids.alarm, ids.test);
    const failed = () => window.__byClass("history-result").find((el) => el.classList.contains("failed"));
    for (let i = 0; i < 60 && !failed(); i++) await sleep(300);
    window.__failed = failed;
    failed()?.closest(".history-entry")?.scrollIntoView({ block: "center" });
  }, {
    // The failed entry and the passed one below it, as wide as the history.
    clip: `() => { const e = window.__failed().closest(".history-entry"); const a = e.getBoundingClientRect();
      const next = e.nextElementSibling && e.nextElementSibling.classList.contains("history-entry") ? e.nextElementSibling.getBoundingClientRect() : a;
      const w = (e.closest(".history-timeline") || e.parentElement).getBoundingClientRect();
      return { x: w.x - 16, y: a.y - 16, width: w.width + 32, height: next.bottom - a.y + 20 }; }`,
    verify: ({ d }) => {
      eval(d);
      // The newest entry is the failed test, and the one below it passed.
      const entry = window.__failed?.()?.closest(".history-entry");
      const newest = entry?.parentElement?.querySelector(".history-entry");
      const below = entry?.nextElementSibling?.querySelector(".history-result")?.textContent?.trim();
      console.log("check: failed entry", !!entry, "| is the newest", newest === entry, "| below it", below);
      return !!entry && newest === entry && below === "Passed";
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
