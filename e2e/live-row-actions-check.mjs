/** Live check on ha-maint for the row actions (#145, 2.69; two styles since
 *  2.127.0):
 *
 *   1. settings answers `row_action_style`, refuses the retired "icons", and
 *      takes the retired banner flag without storing it;
 *   2. buttons_compact: labelled ha-buttons on a desktop, round ones without
 *      text on a phone, each with a name for screen readers;
 *   3. buttons: the words on the phone too.
 *
 *  Leaves the household on the style it had.
 */
import { chromium } from "@playwright/test";
import { hassTokensInit, loadToken, watchdog, wsClient } from "./ws-client.mjs";

const HA = "http://ha-maint:8123", REST = "http://127.0.0.1:8125", PW_WS = "ws://127.0.0.1:3000/";
const log = (...a) => console.log(...a);
const fail = (m) => { console.error("FAIL:", m); throw new Error(m); };
const assert = (cond, msg) => { if (!cond) fail(msg); log("  ok:", msg); };
watchdog(5 * 60e3, "row-actions live check");

const DEEP = `const deep = (pred) => { const st=[document.documentElement]; const o=[]; let n=0;
  while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
    if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
    for (const k of (el.children || [])) st.push(k); } return o; };
  window.__deep = deep;
  window.__panel = deep((el) => el.tagName === "MAINTENANCE-SUPPORTER-PANEL")[0];`;

const token = loadToken();
const api = await wsClient(REST, token);
let browser = null;
let restore = null;

const settings = async () => (await api.send({ type: "maintenance_supporter/settings" })).general;
const update = (s) => api.send({ type: "maintenance_supporter/global/update", settings: s });

try {
  // 1. payload
  const before = (await settings()).row_action_style;
  restore = before;
  assert(["buttons_compact", "buttons"].includes(before), `row_action_style answered (${before})`);
  const refused = await update({ row_action_style: "icons" }).then(() => false, () => true);
  assert(refused && (await settings()).row_action_style === before, "\"icons\" is refused and changes nothing");
  await update({ row_action_notice_pending: false });
  assert(!("row_action_notice_pending" in (await settings())), "the retired banner flag is taken and not answered");
  await update({ row_action_style: "buttons_compact" });

  browser = await chromium.connect(PW_WS, { timeout: 20000 });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(hassTokensInit, { t: token, ha: HA });
  const p = await ctx.newPage();

  const mounted = async () => {
    for (let i = 0; i < 30; i++) {
      await p.waitForTimeout(1000);
      const ok = await p.evaluate(({ d }) => { eval(d); return !!window.__panel && Array.isArray(window.__panel._objects) && window.__panel._objects.length > 0; }, { d: DEEP }).catch(() => false);
      if (ok) return;
    }
    fail("panel not mounted");
  };
  const rowKinds = () => p.evaluate(({ d }) => {
    eval(d);
    const panel = window.__panel;
    panel._setOverviewTab ? panel._setOverviewTab("dashboard") : (panel._overviewTab = "dashboard");
    return new Promise((r) => setTimeout(() => {
      const rows = [...panel.shadowRoot.querySelectorAll(".task-row:not(.virt-sizer) .row-actions")];
      const buttons = rows.flatMap((x) => [...x.querySelectorAll("ha-button")]);
      r({
        icon: panel.shadowRoot.querySelectorAll(".task-row .row-icon-btn").length,
        button: buttons.length,
        words: buttons.filter((b) => b.textContent.trim()).length,
        named: buttons.every((b) => b.textContent.trim() || b.getAttribute("aria-label")),
      });
    }, 800));
  }, { d: DEEP });

  // 2. buttons_compact
  await p.goto(HA + "/maintenance-supporter", { waitUntil: "domcontentloaded" });
  await mounted();
  let k = await rowKinds();
  assert(k.button > 0 && k.words === k.button && k.icon === 0, `desktop: ${k.button} labelled buttons, no bare icon`);
  await p.setViewportSize({ width: 400, height: 860 });
  await p.waitForTimeout(1500);
  k = await rowKinds();
  assert(k.button > 0 && k.words === 0 && k.named && k.icon === 0, `phone: ${k.button} round buttons, all named`);

  // 3. buttons
  await update({ row_action_style: "buttons" });
  await p.reload({ waitUntil: "domcontentloaded" });
  await mounted();
  k = await rowKinds();
  assert(k.button > 0 && k.words === k.button, `phone, "buttons": ${k.button} labelled buttons`);

  await ctx.close();
  log("ROW-ACTIONS LIVE CHECK: PASS");
} finally {
  if (restore) await update({ row_action_style: restore }).catch(() => undefined);
  if (browser) await browser.close().catch(() => undefined);
  api.close();
}
