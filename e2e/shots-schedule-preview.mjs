/** Screenshot: the live schedule preview with the #83 configuration
 *  (2nd Saturday, seasonal window Jan+Jul) — clipped to the dialog. On the
 *  seeded, dark ha-shots instance like the rest of the docs set.
 *  node shots-schedule-preview.mjs ../docs/images */
import { chromium } from "@playwright/test";
import { haLogin, watchdog, wsClient, hassTokensInit } from "./ws-client.mjs";

const HA = "http://ha-shots:8123", REST = "http://127.0.0.1:8131", PW_WS = "ws://127.0.0.1:3000/";
const OUT = process.argv[2] || ".";
const log = (...a) => console.log(...a);
watchdog(5 * 60e3, "schedule preview shot");

const token = await haLogin(REST, { user: "demo", pass: "demo-pass-1", cid: HA + "/" });
const api = await wsClient(REST, token);
let browser;
try {
  browser = await chromium.connect(PW_WS);
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1100 }, deviceScaleFactor: 2, colorScheme: "dark" });
  const p = await ctx.newPage();
  // F5 keeps the panel's page since 2.116 (history state); every visit here starts fresh.
  await p.addInitScript(() => { try { history.replaceState(null, ""); } catch { /* ignore */ } });
  await p.addInitScript(hassTokensInit, { t: token, ha: HA });
  await p.goto(HA + "/maintenance-supporter", { waitUntil: "domcontentloaded", timeout: 30000 });
  // The panel and its objects, however long a busy machine takes.
  await p.waitForFunction(() => document
    .querySelector("home-assistant")?.shadowRoot
    ?.querySelector("home-assistant-main")?.shadowRoot
    ?.querySelector("ha-drawer partial-panel-resolver ha-panel-custom maintenance-supporter-panel")?._objects?.length > 0, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const rect = await p.evaluate(async () => {
    const panel = document
      .querySelector("home-assistant")?.shadowRoot
      ?.querySelector("home-assistant-main")?.shadowRoot
      ?.querySelector("ha-drawer partial-panel-resolver ha-panel-custom maintenance-supporter-panel");
    if (!panel?.shadowRoot) return { err: "panel not found" };
    // Dialogs are lazy: _ui() loads it on first use (the element stands in
    // the page before that, without its methods).
    const dlg = await panel._ui("maintenance-task-dialog");
    const objsResp = await panel.hass.connection.sendMessagePromise({ type: "maintenance_supporter/objects" });
    const entryId = objsResp.objects[0]?.entry_id;
    if (!entryId) return { err: "no objects" };
    await dlg.openCreate(entryId, []);
    dlg._name = "Change smoke detector batteries";
    dlg._scheduleType = "nth_weekday";
    dlg._nth = "2";
    dlg._nthWeekday = "5"; // Saturday
    dlg._seasonMonths = [1, 7];
    // Past the start screen, the schedule rule's fields (and its preview)
    // open in the sidebar.
    dlg._betaStep = "form";
    dlg._ruleSel = "schedule";
    await dlg.updateComplete;
    let box = null; // after the debounce and the server's answer
    for (let i = 0; i < 60 && !box?.textContent.trim(); i++) {
      await new Promise((r) => setTimeout(r, 300));
      box = dlg.shadowRoot.querySelector(".schedule-preview");
    }
    if (!box) return { err: "preview box missing" };
    box.scrollIntoView({ block: "center" });
    await new Promise((r) => setTimeout(r, 200));
    // The dialog is an <ha-dialog>; clip to its content area intersected
    // with the viewport (the content can be taller than the screen).
    const c = dlg.shadowRoot.querySelector(".beta-content").getBoundingClientRect();
    const x = Math.max(0, c.x - 24), y = Math.max(0, c.y - 56);
    const width = Math.min(window.innerWidth - x, c.width + 48);
    const height = Math.min(window.innerHeight - y, c.height + 72);
    return { x, y, width, height, text: box.textContent.replace(/\s+/g, " ").trim() };
  });
  log("probe:", JSON.stringify(rect));
  if (rect.err) throw new Error(rect.err);
  const clip = rect.width > 100 && rect.height > 100
    ? { x: Math.max(0, rect.x), y: Math.max(0, rect.y), width: Math.min(rect.width, 1400), height: Math.min(rect.height, 1100) }
    : undefined;
  await p.screenshot({ path: `${OUT}/schedule-preview.png`, ...(clip ? { clip } : {}) });
  log("SHOT SAVED");
} finally {
  await api.close();
  if (browser) await browser.close();
}
