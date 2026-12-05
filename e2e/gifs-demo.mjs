/** Explainer/onboarding GIFs — reproducible, like the docs screenshots.
 *
 * Records the key flows against the seeded ha-shots demo instance (port 8131,
 * dark mode, faketime-pinned dates; see shots-demo.mjs for the seed) and
 * converts them to looping GIFs under docs/images/gifs/:
 *
 *   create-from-template.gif   From template → gallery → object created
 *   complete-task.gif          overdue task → Complete → done
 *   calendar-object-filter.gif Calendar tab → filter to one object
 *   sensor-trigger.gif         WHY a task is due: the threshold behind it
 *   schedule-preview.gif       change the cadence, next dates recompute live
 *   object-report.gif          the printable report, hidden in the ⋮ menu
 *   required-details.gif       Complete stays disabled until details are given
 *   parts-auto-buy.gif         stock crosses its threshold → "Buy ..." appears
 *   duty-rotation.gif          a shared chore hands over to the next person
 *   battery-fleet.gif          the fleet roster: typed rows, sparklines, ~dates
 *   qr-quick-complete.gif      scanned QR deep link → silent complete + toast
 *   tag-scan-required.gif      a tag-gated task: the dialog warns, the server refuses
 *   shopping-list-sync.gif     buy reminder in the household to-do list → check-off restocks
 *   notification-event.gif     your own notification rule: the event and its payload in Developer tools
 *   calendar-schedule.gif      a task that follows the waste-collection calendar (#187)
 *   objects-bulk-select.gif    Select mode in All objects: tick two, Delete, confirm (#188)
 *   counter-reset.gif          complete a robot's brush task → the robot's own counter resets (2.95)
 *   areas.gif                  All objects → All areas → an area's history and costs (#191)
 *   bulk-edit.gif              three tasks, one person for all of them, the rows change together, Undo (D#199)
 *   sub-objects.gif            a chip on Garden's card opens the mower, the breadcrumb and back arrow climb (#225)
 * The demo robots come from docker/demo_roborock_fixture (mounted as
 * custom_components/roborock in ha-shots; see shots-demo.mjs).
 *
 * A clip earns its place by showing a CAUSAL CHAIN or a hiding place — not by
 * filming a form being filled in, which a screenshot says better.
 *
 * Two of these need seed ingredients from shots-demo.mjs that exist only for
 * them: a part stocked ONE above its reorder threshold (so a single completion
 * crosses it) and a task with required_completion_fields.
 *
 * Prereqs: ha-shots + playwright-server running, demo seed present
 * (node e2e/shots-demo.mjs seeds a wiped instance). Re-run per release to
 * refresh the GIFs — never hand-record them.
 *
 * ffmpeg: uses Playwright's bundled build (ms-playwright/ffmpeg-*) or a
 * PATH ffmpeg; override with the FFMPEG env var.
 */

import { execFileSync, execSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { watchdog, haLogin, wsClient } from "./ws-client.mjs";
import { seedSubObjects, unseedSubObjects } from "./demo-sub-objects.mjs";

const REST = "http://127.0.0.1:8131";
const HA = "http://ha-shots:8123";
const PW_WS = "ws://127.0.0.1:3000/";
// The client_id must be the origin the BROWSER will use, not the host-side
// REST one: the frontend stores `clientId` alongside the token and bounces to
// /auth/authorize when the two disagree, which looks exactly like "the panel
// never mounted".
const CID = HA + "/";
// Anchored to THIS FILE, not cwd: run from the repo root or from e2e/, the
// GIFs land in <repo>/docs/images/gifs either way (a cwd-relative path once
// wrote them a directory ABOVE the repo).
const REPO_ROOT = join(new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"), "..");
const VIDEO_DIR = join(REPO_ROOT, "docs", "images", "gifs", ".video-tmp");
const GIF_DIR = join(REPO_ROOT, "docs", "images", "gifs");
const log = (...a) => console.log(...a);
watchdog(60 * 60e3, "gifs-demo"); // 21 clips at ~2 min each (a restarted server per clip); 40 min cut off the last one

// ── ffmpeg discovery ────────────────────────────────────────────────────────
// Playwright's bundled ffmpeg is a minimal build WITHOUT the gif muxer —
// use the full ffmpeg-static build (e2e devDependency) or FFMPEG env/PATH.
async function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  try {
    const mod = await import("ffmpeg-static");
    if (mod.default && existsSync(mod.default)) return mod.default;
  } catch {
    // fall through to PATH
  }
  return "ffmpeg";
}

/** Seconds of video in the webm (ffmpeg prints "Duration: hh:mm:ss.xx"). */
async function videoSeconds(videoPath) {
  try {
    execFileSync(await findFfmpeg(), ["-i", videoPath], { stdio: "pipe" });
  } catch (e) {
    // ffmpeg -i without an output exits non-zero; the header is on stderr.
    const m = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(String(e.stderr || ""));
    if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }
  return null;
}

async function toGif(videoPath, name, trimSeconds, tailSeconds = null) {
  const out = join(GIF_DIR, `${name}.gif`);
  // The browser paints no frames while a flow waits idle, so a recording can
  // be shorter than the wall clock and the measured trim lands past its end
  // (counter-reset, 2.97: trim 46 s in a 28 s video → an empty GIF). What
  // follows the mark plays in real time — count back from the end then.
  const total = await videoSeconds(videoPath);
  if (total !== null && trimSeconds > total - 2 && tailSeconds !== null) {
    const backFromEnd = Math.max(0, total - tailSeconds - 0.7);
    log(`  video ${total.toFixed(1)}s < trim ${trimSeconds.toFixed(1)}s — counting back from the end: ${backFromEnd.toFixed(1)}s`);
    trimSeconds = backFromEnd;
  }
  // Cut everything before the measured action start (login/loading), then
  // 8 fps and a 100-colour palette — the saving comes from frame rate and
  // palette, never from scaling the text down. 1120 wide (was 960,
  // 2026-08-30): at 960 the wide task-row grid sat in its squeeze band and
  // the docs GIFs showed clipped/overlapping chips.
  const filters = "fps=8,scale=1120:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=100[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3";
  execFileSync(await findFfmpeg(), ["-y", "-ss", trimSeconds.toFixed(1), "-i", videoPath, "-vf", filters, "-loop", "0", out], { stdio: "pipe" });
  log(`  gif -> ${out} (trim ${trimSeconds.toFixed(1)}s)`);
}

// ── demo login (same flow as shots-demo.mjs) ────────────────────────────────
const login = () => haLogin(REST, { user: "demo", pass: "demo-pass-1", cid: CID });

const panelOf = () => document
  .querySelector("home-assistant")?.shadowRoot
  ?.querySelector("home-assistant-main")?.shadowRoot
  ?.querySelector("ha-drawer partial-panel-resolver ha-panel-custom maintenance-supporter-panel");

const tokensInit = ({ t, ha }) => {
  // Init scripts run on EVERY navigation — never overwrite the REAL tokens
  // the UI-login fallback stored, or the next goto bounces to /auth again.
  if (localStorage.getItem("hassTokens")) return;
  const tok = { access_token: t, token_type: "Bearer", expires_in: 1800, hassUrl: ha,
    clientId: ha + "/", expires: Date.now() + 1800e3, refresh_token: "x" };
  localStorage.setItem("hassTokens", JSON.stringify(tok));
};

async function openPanel(p) {
  await p.goto(HA + "/maintenance-supporter", { waitUntil: "domcontentloaded", timeout: 30000 });
  await p.waitForTimeout(3000);
  // Token injection can bounce to /auth/authorize on this instance (known
  // since the v2.37 docs run) — log in through the real UI then.
  if (p.url().includes("/auth/authorize")) {
    log("  UI login (token bounce)");
    await p.locator('input[name="username"]').first().fill("demo");
    await p.locator('input[name="password"]').first().fill("demo-pass-1");
    await p.locator("mwc-button, ha-button, button", { hasText: /log in/i }).first().click();
    await p.waitForTimeout(4000);
    if (!p.url().includes("maintenance-supporter")) {
      await p.goto(HA + "/maintenance-supporter", { waitUntil: "domcontentloaded", timeout: 30000 });
    }
  }
  // Poll until the panel's shadow root exists (cold instance can be slow).
  for (let i = 0; i < 25; i++) {
    const ready = await p.evaluate((fnStr) => !!eval(`(${fnStr})`)()?.shadowRoot, panelOf.toString());
    if (ready) break;
    await p.waitForTimeout(1000);
  }
  await p.waitForTimeout(2500); // settle data + first render
}

/** Click the first leaf element whose text matches, inside the panel shadow root. */
async function clickInPanel(p, regexSrc, scope = "") {
  const r = await p.evaluate(({ fnStr, regexSrc, scope }) => {
    const panel = eval(`(${fnStr})`)();
    if (!panel?.shadowRoot) return "no panel";
    const root = scope ? panel.shadowRoot.querySelector(scope) : panel.shadowRoot;
    if (!root) return "no scope " + scope;
    const re = new RegExp(regexSrc, "i");
    const nodes = [...root.querySelectorAll("ha-button, button, .tab, [class*='task'], .popup-menu-item, mwc-button, ha-dropdown-item")]
      .filter((el) => re.test((el.textContent || "").trim()));
    if (!nodes.length) return "no match " + regexSrc;
    nodes[0].click();
    return "clicked";
  }, { fnStr: panelOf.toString(), regexSrc, scope });
  log(`  click /${regexSrc}/ -> ${r}`);
  return r === "clicked";
}

/** One flow = one fresh playwright-server connection + context (the dockered
 *  server wedges on long-lived connections / second pages — known since the
 *  docs-shots work). The login happens inside the recording and is trimmed
 *  away precisely: flows call mark() once the UI is ready, and ffmpeg cuts
 *  at that measured offset. */
async function record(token, name, flow) {
  try { execSync("docker restart playwright-server", { stdio: "pipe" }); } catch { /* not fatal */ }
  // Docker's port proxy ACCEPTS before the npx run-server inside is actually
  // listening ("socket hang up" on connect), and the startup time varies —
  // retry the connect instead of trusting a fixed wait.
  let browser = null;
  for (let i = 0; i < 12 && !browser; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    browser = await chromium.connect(PW_WS, { timeout: 15000 }).catch(() => null);
  }
  if (!browser) throw new Error("playwright-server never came back after restart");
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 860 },
    // Every flow gets a FRESH browser profile, and HA's default theme mode is
    // "auto" — it follows the OS. Without this the recordings came out light
    // while all 30 screenshots are dark, because shots-demo.mjs sets
    // colorScheme on its contexts and this one did not.
    colorScheme: "dark",
    recordVideo: { dir: VIDEO_DIR, size: { width: 1440, height: 860 } },
  });
  const p = await ctx.newPage();
  // F5 keeps the panel's page since 2.116 (history state); every visit here starts fresh.
  await p.addInitScript(() => { try { history.replaceState(null, ""); } catch { /* ignore */ } });
  await p.addInitScript(tokensInit, { t: token, ha: HA });
  const t0 = Date.now();
  let actionAt = 0;
  const mark = () => { actionAt = Date.now(); };
  log(`▶ ${name}`);
  try {
    await flow(p, mark);
    await p.waitForTimeout(1800); // hold the end frame
  } finally {
    const video = p.video();
    // Wall seconds from the mark to the end — real-time video, see toGif.
    const tail = actionAt ? (Date.now() - actionAt) / 1000 : null;
    await ctx.close(); // flushes the webm
    if (video) {
      // saveAs streams through the live connection — close the browser AFTER.
      const local = join(VIDEO_DIR, `${name}.webm`);
      await video.saveAs(local);
      const trim = actionAt ? Math.max(0, (actionAt - t0) / 1000 - 0.7) : 2;
      await toGif(local, name, trim, tail);
    }
    await browser.close().catch(() => {});
  }
}

// ── flows ─────────────────────────────────────────────────────────────────────────

/** Poll for a selector inside the panel shadow root. */
async function pollPanel(p, selector, tries = 12) {
  for (let i = 0; i < tries; i++) {
    const found = await p.evaluate(({ fnStr, selector }) => {
      const panel = eval(`(${fnStr})`)();
      return !!panel?.shadowRoot?.querySelector(selector);
    }, { fnStr: panelOf.toString(), selector });
    if (found) return true;
    await p.waitForTimeout(700);
  }
  return false;
}

const flowTemplate = async (p, mark) => {
  await openPanel(p);
  mark();
  // #125: the template gallery lives in the "Add" menu now.
  await clickInPanel(p, "add", ".new-menu-wrapper");
  await p.waitForTimeout(700);
  await clickInPanel(p, "from template");
  await pollPanel(p, ".template-grid .template-card");
  await p.waitForTimeout(1200); // let the gallery render fully
  const picked = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const cards = [...panel.shadowRoot.querySelectorAll(".template-grid .template-card")];
    const target = cards.find((c) => /bicycle/i.test(c.textContent || "")) || cards[0];
    if (!target) return "no cards";
    target.scrollIntoView({ block: "center" });
    target.click();
    return "picked " + (target.textContent || "").trim().slice(0, 30);
  }, panelOf.toString());
  log("  " + picked);
  await p.waitForTimeout(4000); // object created → panel jumps to it
};

const flowComplete = async (p, mark) => {
  await openPanel(p);
  mark();
  const r = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const rows = [...panel.shadowRoot.querySelectorAll(".task-row")];
    // A task this clip can finish in one click, decided from the task data:
    // not one only a tag scan may complete (the clip showed the refusal),
    // none that demands details (the button stays disabled), no meter
    // reading, no shopping reminder, not the impeller task the parts
    // clip needs. Overdue first, else due soon (a re-record after the other
    // clips has no overdue one left).
    const plain = [];
    for (const o of panel._objects || []) {
      for (const t of o.tasks || []) {
        if (t.require_tag_scan || (t.required_completion_fields || []).length || t.type === "reading" || t.part_ref) continue;
        if (/impeller/i.test(t.name)) continue;
        plain.push([o.object.name, t.name]);
      }
    }
    // Names repeat across objects (two "Descale" tasks) — match both.
    const isPlain = (el) => {
      const task = (el.querySelector(".task-name")?.textContent || "").split("·")[0].trim();
      return plain.some(([obj, name]) => name === task && (el.textContent || "").includes(obj));
    };
    const pick = (re) => rows.find((el) => re.test(el.textContent || "") && isPlain(el));
    const row = pick(/overdue/i) || pick(/due soon/i);
    if (!row) return "no overdue or due-soon row";
    row.scrollIntoView({ block: "center" });
    const name = row.querySelector(".task-name") || row;
    name.click();
    return "opened " + (name.textContent || "").trim().slice(0, 30);
  }, panelOf.toString());
  log("  " + r);
  await p.waitForTimeout(2500);
  await clickInPanel(p, "^complete$");
  await p.waitForTimeout(2200);
  const submitted = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-complete-dialog");
    const root = dlg?.shadowRoot || panel.shadowRoot;
    const btn = [...root.querySelectorAll("ha-button, button, mwc-button")]
      .find((b) => /^(complete|save|confirm)/i.test((b.textContent || "").trim()));
    if (!btn) return "no submit";
    btn.click();
    return "submitted";
  }, panelOf.toString());
  log("  " + submitted);
  await p.waitForTimeout(3200);
};

// After 2.97.1: the toast of a Complete offers Undo — the same one-click
// completion as complete-task, then Undo takes it back (history, cycle
// anchor, parts), so this clip leaves the instance as it found it.
const flowUndoComplete = async (p, mark) => {
  await flowComplete(p, mark);
  const undone = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    // Ours (classic) or Undo in Home Assistant's toast (the new look, 2.116).
    let btn = panel.shadowRoot.querySelector(".toast-undo");
    if (!btn) {
      const walk = (root) => {
        for (const el of root.querySelectorAll("*")) {
          if (el.localName === "ha-toast" && el.shadowRoot?.querySelector(".toast.visible")) return el;
          const inner = el.shadowRoot && walk(el.shadowRoot);
          if (inner) return inner;
        }
        return null;
      };
      const toast = walk(document);
      btn = toast && [...toast.querySelectorAll("ha-button, mwc-button, button")].find((b) => /undo/i.test(b.textContent || ""));
    }
    if (!btn) return "no undo";
    btn.click();
    return "undo";
  }, panelOf.toString());
  log("  " + undone);
  await p.waitForTimeout(3200);
};

const flowCalendarFilter = async (p, mark) => {
  // The object filter lives on the standalone CALENDAR CARD (v2.40) — show
  // it on the demo dashboard rather than the panel tab. Panel first: its UI
  // login (token bounce) authenticates the session for the dashboard too.
  await openPanel(p);
  await p.goto(HA + "/demo-cards", { waitUntil: "domcontentloaded", timeout: 30000 });
  await p.waitForTimeout(6000);
  mark();
  const deepFindCard = () => {
    const stack = [document.documentElement];
    let n = 0;
    while (stack.length && n < 80000) {
      const el = stack.pop(); n++;
      if (!el) continue;
      if (el.tagName === "MAINTENANCE-SUPPORTER-CALENDAR-CARD") return el;
      if (el.shadowRoot) stack.push(...el.shadowRoot.children);
      stack.push(...el.children);
    }
    return null;
  };
  // The custom-card module loads lazily — poll until the element upgraded.
  let found = "no calendar card";
  for (let i = 0; i < 20; i++) {
    found = await p.evaluate((fnStr) => {
      const card = eval(`(${fnStr})`)();
      if (!card) return "no calendar card";
      card.scrollIntoView({ block: "center" });
      return "card found";
    }, deepFindCard.toString());
    if (found === "card found") break;
    await p.waitForTimeout(1000);
  }
  log("  " + found);
  await p.waitForTimeout(1800);
  // The new look (2.125.1) shows each filter as a chip with a menu: open the
  // objects' one and pick the car, the way a person does.
  const chip = p.locator("maintenance-supporter-calendar-card .cal-filter-chip").filter({ hasText: /all objects/i }).first();
  let sel;
  if (await chip.count()) {
    await chip.click();
    await p.waitForTimeout(1200);
    const item = p.locator("ha-dropdown-item").filter({ hasText: /family car/i }).locator("visible=true").first();
    if (await item.count()) {
      await item.hover();
      await p.waitForTimeout(700);
      await item.click();
      await p.waitForTimeout(600);
      const now = (await p.locator("maintenance-supporter-calendar-card .cal-filter-chip.active").first().textContent().catch(() => "") || "").replace(/\s+/g, " ").trim();
      sel = /family car/i.test(now) ? "filtered to " + now + " (chip menu)" : "the chip reads \"" + now + "\" after the pick";
    } else {
      sel = "no Family Car in the objects menu";
    }
  } else {
    sel = await p.evaluate((fnStr) => {
      const card = eval(`(${fnStr})`)();
      const selects = [...(card?.shadowRoot?.querySelectorAll("select.cal-user-filter") || [])];
      const objSel = selects.find((s) => [...s.options].some((o) => /family car/i.test(o.textContent || "")));
      if (!objSel) return "no object dropdown (" + selects.length + " selects)";
      const opt = [...objSel.options].find((o) => /family car/i.test(o.textContent || ""));
      objSel.value = opt.value;
      objSel.dispatchEvent(new Event("change", { bubbles: true }));
      return "filtered to " + opt.textContent;
    }, deepFindCard.toString());
  }
  log("  " + sel);
  await p.waitForTimeout(3000);
};

// ── helpers shared by the flows below ──────────────────────────────────────

/** Scroll a task row into view by name; optionally press its row action. */
async function onRow(p, nameRe, action = "show") {
  const r = await p.evaluate(({ fnStr, nameRe, action }) => {
    const panel = eval(`(${fnStr})`)();
    const re = new RegExp(nameRe, "i");
    const row = [...panel.shadowRoot.querySelectorAll(".task-row")]
      .find((el) => re.test(el.querySelector(".task-name")?.textContent || ""));
    if (!row) return "no row " + nameRe;
    row.scrollIntoView({ block: "center" });
    if (action === "show") return "showed";
    // Row actions are HA buttons since 2.69 (icon style keeps .btn-*); the
    // DRY round 3 (2.84) dropped the class on the button variants → match
    // by variant as well.
    const btn = row.querySelector(action === "complete"
      ? ".btn-complete, .row-actions ha-button[variant='success']"
      : ".btn-skip, .row-actions ha-button[variant='warning']");
    if (!btn) return "no " + action + " button";
    btn.click();
    return action + "d";
  }, { fnStr: panelOf.toString(), nameRe, action });
  log(`  row /${nameRe}/ ${action} -> ${r}`);
  return r;
}

/** Open a task's EDIT dialog through the panel's own dialog API.
 *  Clicking through detail views is far more brittle, and shots-demo.mjs
 *  already drives the panel this way. */
async function openTaskEditor(p, objectRe, taskRe) {
  const r = await p.evaluate(async ({ fnStr, objectRe, taskRe }) => {
    const panel = eval(`(${fnStr})`)();
    const oRe = new RegExp(objectRe, "i"), tRe = new RegExp(taskRe, "i");
    const obj = (panel._objects || []).find((o) => oRe.test(o.object?.name || ""));
    if (!obj) return "no object " + objectRe;
    const task = (obj.tasks || []).find((t) => tRe.test(t.name || ""));
    if (!task) return "no task " + taskRe;
    const dlg = panel.shadowRoot.querySelector("maintenance-task-dialog");
    if (!dlg) return "no task dialog";
    await dlg.openEdit(obj.entry_id, task);
    return "opened " + task.name;
  }, { fnStr: panelOf.toString(), objectRe, taskRe });
  log("  " + r);
  return r.startsWith("opened");
}

/** Scroll something inside the task dialog's shadow root into view. */
async function revealInTaskDialog(p, selector) {
  const r = await p.evaluate(async ({ fnStr, selector }) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-task-dialog");
    let el = dlg?.shadowRoot?.querySelector(selector);
    // The new look (2.116) edits a task as rule rows: the fields are in the
    // sidebar of the rule they belong to — open the one that holds them.
    if (!el && dlg?.shadowRoot?.querySelector(".beta-content")) {
      for (const rule of ["trigger", "schedule", "completion", "notifications", "people", "task"]) {
        dlg._ruleSel = rule;
        dlg.requestUpdate();
        await dlg.updateComplete;
        el = dlg.shadowRoot.querySelector(selector);
        if (el) break;
      }
    }
    if (!el) return "not found " + selector;
    el.scrollIntoView({ block: "center" });
    return "revealed " + selector;
  }, { fnStr: panelOf.toString(), selector });
  log("  " + r);
  return r.startsWith("revealed");
}

/** Scroll the trigger CONFIGURATION into view — the entity and the threshold
 *  that make a sensor-based task come due. Anchored on the heading text so it
 *  cannot land on an unrelated select row. */
async function revealTriggerConfig(p) {
  const r = await p.evaluate(async (fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-task-dialog");
    const root = dlg?.shadowRoot;
    if (!root) return "no dialog";
    // The new look (2.116): the sensor rule's fields open in its sidebar.
    if (root.querySelector(".beta-content")) {
      dlg._ruleSel = "trigger";
      dlg.requestUpdate();
      await dlg.updateComplete;
      await new Promise((res) => setTimeout(res, 400));
    }
    const head = [...root.querySelectorAll("h3, .sidebar-title, .beta-sidebar-title")]
      .find((h) => /trigger/i.test(h.textContent || ""));
    const target = head || root.querySelector(".trigger-live-hint");
    if (!target) return "no trigger section";
    target.scrollIntoView({ block: "start" });
    return "revealed " + (target.textContent || "").trim().slice(0, 40);
  }, panelOf.toString());
  log("  " + r);
  return r.startsWith("revealed");
}

/** Type into a field of the complete dialog by name: "notes" (a text area
 *  since #202) or "cost" (the amount inside the Cost | Credit field, #200). */
async function fillCompleteField(p, field, value) {
  const r = await p.evaluate(({ fnStr, field, value }) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-complete-dialog");
    const root = dlg?.shadowRoot;
    const el = field === "notes"
      ? root?.querySelector("textarea.field-input")
      : root?.querySelector("ms-cost-input")?.shadowRoot?.querySelector("input.amount");
    if (!el) return "no field " + field;
    el.scrollIntoView({ block: "center" });
    el.focus();
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return "filled " + field;
  }, { fnStr: panelOf.toString(), field, value });
  log("  " + r);
  return r.startsWith("filled");
}

/** Is the complete dialog's submit button currently disabled? */
async function completeDisabled(p) {
  return p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-complete-dialog");
    const btn = [...(dlg?.shadowRoot?.querySelectorAll("ha-button, button, mwc-button") || [])]
      .find((b) => /^(complete|save|confirm)/i.test((b.textContent || "").trim()));
    return btn ? !!(btn.disabled || btn.hasAttribute("disabled")) : null;
  }, panelOf.toString());
}

async function submitComplete(p) {
  const r = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-complete-dialog");
    const btn = [...(dlg?.shadowRoot?.querySelectorAll("ha-button, button, mwc-button") || [])]
      .find((b) => /^(complete|save|confirm)/i.test((b.textContent || "").trim()));
    if (!btn) return "no submit";
    btn.click();
    return "submitted";
  }, panelOf.toString());
  log("  " + r);
  return r === "submitted";
}

// ── the five flows added for the v2.44 docs round ──────────────────────────

/** WHY is this task due? Because a sensor says so. The differentiator that
 *  text explains worst: start on the triggered row, then reveal the threshold
 *  that produced it. */
const flowSensorTrigger = async (p, mark) => {
  await openPanel(p);
  // These flows reach the panel through the UI-login fallback, and a dialog
  // opened too soon after that renders before the theme has settled — it came
  // out light against a dark panel. Give it a moment.
  await p.waitForTimeout(4000);
  mark();
  await onRow(p, "replace filter");
  await p.waitForTimeout(2200);           // let the reader see "Triggered"
  await openTaskEditor(p, "HVAC", "replace filter");
  await p.waitForTimeout(2500);
  // The trigger configuration is what explains the Triggered badge. Anchor on
  // its heading, NOT on .select-row — that matched "Maintenance type", the
  // first select in the dialog, and the payoff never came into frame.
  await revealTriggerConfig(p);
  await p.waitForTimeout(3400);
};

/** The best causal chain in the product: completing a task eats a part, the
 *  stock crosses its reorder threshold, and the "Buy ..." reminder appears by
 *  itself. Seeded at stock 2 / threshold 1 so one completion crosses it. */
const flowPartsAutoBuy = async (p, mark) => {
  await openPanel(p);
  mark();
  await onRow(p, "clean impeller");
  await p.waitForTimeout(1400);
  await onRow(p, "clean impeller", "complete");
  await p.waitForTimeout(2200);
  await submitComplete(p);
  await p.waitForTimeout(4500);           // reconcile + list refresh
  await onRow(p, "buy pump filter");      // the reminder that created itself
  await p.waitForTimeout(3000);
};

/** A task can demand details before it counts as done (2.44). The Complete
 *  button stays disabled until they are there — that is the whole story. */
const flowRequiredDetails = async (p, mark) => {
  await openPanel(p);
  mark();
  await onRow(p, "descale", "complete");
  await p.waitForTimeout(2400);
  log("  complete disabled before filling: " + (await completeDisabled(p)));
  await fillCompleteField(p, "notes", "Ran two descaling cycles, rinsed twice");
  await p.waitForTimeout(1200);
  await fillCompleteField(p, "cost", "8.90");
  await p.waitForTimeout(1400);
  log("  complete disabled after filling: " + (await completeDisabled(p)));
  await submitComplete(p);
  await p.waitForTimeout(3000);
};

/** Changing the cadence recomputes the next dates live — the moment people
 *  get wrong when setting a schedule up. */
const flowSchedulePreview = async (p, mark) => {
  await openPanel(p);
  await p.waitForTimeout(4000);           // theme settle — see flowSensorTrigger
  mark();
  await openTaskEditor(p, "Family Car", "change oil");
  await p.waitForTimeout(2500);
  await revealInTaskDialog(p, ".schedule-preview");
  await p.waitForTimeout(1800);
  const changed = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-task-dialog");
    const root = dlg?.shadowRoot;
    // The interval box is an <ms-textfield> — a custom element with its OWN
    // shadow root, so a plain input[type=number] query on the dialog finds
    // nothing. Drive the inner input: its event is composed, so it reaches
    // the @input listener bound on the host.
    const host = [...(root?.querySelectorAll("ms-textfield") || [])]
      .find((el) => /interval/i.test(el.getAttribute("label") || ""));
    if (!host) return "no interval field";
    // The new look (2.116) wraps Home Assistant's ha-input, one shadow root
    // deeper: find the native input through every shadow root below the host.
    const deepInput = (node) => {
      const stack = [node];
      while (stack.length) {
        const n = stack.pop();
        if (!n) continue;
        if (n.localName === "input") return n;
        if (n.shadowRoot) stack.push(n.shadowRoot);
        for (const c of n.children || []) stack.push(c);
      }
      return null;
    };
    const el = host.shadowRoot ? deepInput(host.shadowRoot) : null;
    if (!el) return "interval field has no inner input";
    host.scrollIntoView({ block: "center" });
    el.focus();
    el.value = "90";
    el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    return "interval -> 90";
  }, panelOf.toString());
  log("  " + changed);
  // Bring the recomputed dates back into frame — the interval box and the
  // preview line are far enough apart that typing scrolled the payoff away,
  // and the payoff IS the point of this clip.
  await p.waitForTimeout(900);
  await revealInTaskDialog(p, ".schedule-preview");
  await p.waitForTimeout(3400);           // hold on the recomputed dates
};

/** The printable per-object report — a feature nobody finds, because it sits
 *  in the object's ⋮ menu. window.open is redirected into THIS tab so the
 *  sheet lands in the recording (Playwright videos are per page). */
const flowObjectReport = async (p, mark) => {
  await openPanel(p);
  mark();
  const shown = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const obj = (panel._objects || []).find((o) => /family car/i.test(o.object?.name || ""));
    if (!obj) return "no object";
    panel._showObject(obj.entry_id);
    return "opened " + obj.object.name;
  }, panelOf.toString());
  log("  " + shown);
  await p.waitForTimeout(2600);
  await p.evaluate(() => { window.open = (url) => { window.location.href = url; return null; }; });
  const menu = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const btn = panel.shadowRoot.querySelector(".more-menu-wrapper ha-icon-button");
    if (!btn) return "no ⋮";
    btn.scrollIntoView({ block: "center" });
    btn.click();
    return "menu open";
  }, panelOf.toString());
  log("  " + menu);
  await p.waitForTimeout(1600);
  await clickInPanel(p, "^report$");
  await p.waitForTimeout(4000);           // the sheet renders in this tab
};

/** Shared chores rotate: completing one hands the duty to the next person. */
const flowDutyRotation = async (p, mark) => {
  await openPanel(p);
  mark();
  await onRow(p, "wipe door seal");
  await p.waitForTimeout(2400);           // the current duty badge is readable
  await onRow(p, "wipe door seal", "complete");
  await p.waitForTimeout(2000);
  await submitComplete(p);
  await p.waitForTimeout(4000);
  await onRow(p, "wipe door seal");       // badge now names the next person
  await p.waitForTimeout(3000);
};

/** ONE task for the whole battery fleet: the shopping list groups what to
 *  buy ("2× AA"), and the collapsed roster hides every tracked battery with
 *  its level bar and predicted date. */
const flowBatteryFleet = async (p, mark) => {
  await openPanel(p);
  mark();
  const r = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const rows = [...panel.shadowRoot.querySelectorAll(".task-row")];
    const row = rows.find((el) => /replace low batteries/i.test(el.textContent || ""));
    if (!row) return "no fleet task row";
    row.scrollIntoView({ block: "center" });
    (row.querySelector(".task-name") || row).click();
    return "opened fleet task";
  }, panelOf.toString());
  log("  " + r);
  await p.waitForTimeout(3500);            // overview + trends load
  const expanded = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const section = panel.shadowRoot.querySelector("maintenance-battery-fleet-section");
    // A <details> (classic) or Home Assistant's ha-expansion-panel (the new look).
    const details = section?.shadowRoot?.querySelector(".bf-roster");
    if (!details) return "no roster";
    details.scrollIntoView({ block: "center" });
    if (details.localName === "ha-expansion-panel") {
      details.expanded = true;
      details.dispatchEvent(new CustomEvent("expanded-changed", { detail: { expanded: true } }));
    } else {
      details.open = true;
      details.dispatchEvent(new Event("toggle"));
    }
    return "roster expanded";
  }, panelOf.toString());
  log("  " + expanded);
  await p.waitForTimeout(2500);
  await p.evaluate((fnStr) => {            // let the roster's tail scroll by
    const panel = eval(`(${fnStr})`)();
    const section = panel.shadowRoot.querySelector("maintenance-battery-fleet-section");
    const rows = section?.shadowRoot?.querySelectorAll(".bf-roster [class*=bf-]");
    rows?.[rows.length - 1]?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, panelOf.toString());
  await p.waitForTimeout(2500);
};

/** A scanned QR code completes the task hands-free: the deep link carries
 *  entry+task+action, the stored quick-complete defaults fill cost/duration/
 *  notes, and the only UI is the confirmation toast. MUTATES (completes the
 *  HVAC filter task) — keep it last. */
const flowQrQuickComplete = async (p, mark) => {
  await openPanel(p);
  // Resolve the deep link the printed QR encodes (the HVAC filter task ships
  // quick_complete_defaults in the demo seed).
  const target = await p.evaluate(async (fnStr) => {
    const panel = eval(`(${fnStr})`)();
    for (const ob of panel?._objects || []) {
      for (const tk of ob.tasks || []) {
        if (tk.quick_complete_defaults) return { entry: ob.entry_id, task: tk.id };
      }
    }
    return null;
  }, panelOf.toString()).catch(() => null);
  if (!target) { log("  no quick-complete task"); return; }
  mark();
  // 2.95 (#192): the task's QR dialog offers the lightning-bolt code itself.
  await p.evaluate(({ fnStr, target }) => {
    const panel = eval(`(${fnStr})`)();
    const ob = panel._objects.find((o) => o.entry_id === target.entry);
    const tk = ob.tasks.find((t) => t.id === target.task);
    panel._openQrForTask(target.entry, target.task, ob.object.name, tk.name);
  }, { fnStr: panelOf.toString(), target });
  await p.waitForTimeout(4500);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(600);
  await p.goto(
    `${HA}/maintenance-supporter?entry_id=${target.entry}&task_id=${target.task}&action=quick_complete`,
    { waitUntil: "domcontentloaded", timeout: 30000 },
  );
  // The panel routes to the task, fires task/quick_complete silently and
  // confirms with a toast — hold long enough to read it.
  await p.waitForTimeout(6000);
};

/** (2.67) Proof of presence: a task only a tag scan may complete. The
 *  complete dialog says so up front, and the server refuses the button — the
 *  causal chain is "you are not at the detector, so this does not count". */
const flowTagScanRequired = async (p, mark) => {
  await openPanel(p);
  mark();
  await onRow(p, "press test buttons");
  await p.waitForTimeout(1400);
  await onRow(p, "press test buttons", "complete");
  await p.waitForTimeout(2800);          // read the notice
  await submitComplete(p);
  await p.waitForTimeout(3500);          // the refusal lands in the dialog
};

/** (2.67) Shopping-list sync: the buy reminder already sits in the household
 *  to-do list; checking it off THERE completes the reminder and restocks the
 *  part — the panel's "Buy ..." row is gone when we come back. */
const flowShoppingListSync = async (p, mark) => {
  await openPanel(p);
  mark();
  await onRow(p, "buy water filter");
  await p.waitForTimeout(2200);
  await p.goto(`${HA}/todo?entity_id=todo.shopping_list`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(4500);
  const r = await p.evaluate(() => {
    const deep = (pred) => { const st = [document.documentElement]; const o = []; let n = 0;
      while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
        if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
        for (const k of (el.children || [])) st.push(k); } return o; };
    const near = (el, re) => { let x = el; for (let i = 0; i < 6 && x; i++) { if (re.test(x.textContent || "")) return true; x = x.parentElement || (x.getRootNode && x.getRootNode().host) || null; } return false; };
    const box = deep((el) => /^(HA-CHECKBOX|MWC-CHECKBOX|MD-CHECKBOX)$/.test(el.tagName))
      .find((b) => near(b, /water filter/i));
    if (!box) return "no row";
    box.click();
    return "checked";
  });
  log("  todo row -> " + r);
  await p.waitForTimeout(5000);          // sync completes the reminder + restocks
  await openPanel(p);
  await p.waitForTimeout(2500);
  await onRow(p, "buy water filter");    // gone: the reminder completed itself
  await p.waitForTimeout(2500);
};

/** One node-side WS call against the demo instance (settings toggles, the
 *  "Send test" the flow below fires while the browser is on another page). */
async function wsSend(token, msg) {
  const api = await wsClient(REST, token);
  try {
    return await api.send(msg);
  } catch (e) {
    // The inline client resolved `undefined` on a failed result; keep the
    // flows non-fatal but make the failure visible in the log.
    log("  wsSend failed:", e.message);
    return undefined;
  } finally {
    api.close();
  }
}

/** #165: the notification event. Settings → "Your own notification rule"
 *  (toggle on, a template in the box), then Developer tools → Events listens
 *  to `maintenance_supporter_notification`, and the Settings test — fired
 *  from node while the recording stays on the listener — lands there with
 *  the merged payload. The chain nobody sees otherwise: the event exists,
 *  and this is what is inside it. Notifications are switched on only for
 *  this clip (event-only, so nothing is delivered). */
const flowNotificationEvent = (token) => async (p, mark) => {
  const tpl = '{"category": "maintenance", "critical": {{ priority == "high" }}, "navigate_to": "{{ url }}"}';
  // A stray persistent notification (HA's own "login attempt failed" from an
  // unauthenticated readiness curl) would put a badge on every frame.
  await wsSend(token, { type: "call_service", domain: "persistent_notification", service: "dismiss_all" });
  await wsSend(token, { type: "maintenance_supporter/global/update", settings: {
    notifications_enabled: true, notify_service: "notify.persistent_notification",
    notify_event_only: false, notify_extra_data: "",
  } });
  try {
    await openPanel(p);
    await p.waitForTimeout(1500);
    await p.evaluate((fnStr) => { const panel = eval(`(${fnStr})`)(); panel._setOverviewTab ? panel._setOverviewTab("settings") : (panel._overviewTab = "settings"); }, panelOf.toString());
    await p.waitForTimeout(2500);
    mark();
    const r = await p.evaluate((fnStr) => {
      const panel = eval(`(${fnStr})`)();
      const view = panel.shadowRoot.querySelector("maintenance-settings-view");
      const sec = view?.shadowRoot?.querySelector(".notify-rule");
      if (!sec) return "no section";
      sec.scrollIntoView({ block: "center" });
      return "scrolled";
    }, panelOf.toString());
    log("  " + r);
    await p.waitForTimeout(1600);
    // Tick "Only fire the event" — the real checkbox, so the write goes through the UI.
    await p.evaluate((fnStr) => {
      const panel = eval(`(${fnStr})`)();
      const view = panel.shadowRoot.querySelector("maintenance-settings-view");
      // The real checkbox: a native input (classic) or HA's ha-checkbox (the new look).
      (view.shadowRoot.querySelector(".notify-rule ha-checkbox") || view.shadowRoot.querySelector(".notify-rule input[type=checkbox]")).click();
    }, panelOf.toString());
    await p.waitForTimeout(1400);
    await p.evaluate(({ fnStr, tpl }) => {
      const panel = eval(`(${fnStr})`)();
      const view = panel.shadowRoot.querySelector("maintenance-settings-view");
      const ta = view.shadowRoot.querySelector("textarea.notify-extra");
      ta.focus(); ta.value = tpl;
      ta.dispatchEvent(new Event("change", { bubbles: true }));
    }, { fnStr: panelOf.toString(), tpl });
    await p.waitForTimeout(2200);
    // Developer tools → Events → listen.
    await p.goto(`${HA}/developer-tools/event`, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(3500);
    const l = await p.evaluate(() => {
      const deep = (pred) => { const st = [document.documentElement]; const o = []; let n = 0;
        while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
          if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
          for (const k of (el.children || [])) st.push(k); } return o; };
      const card = deep((el) => el.tagName === "EVENT-SUBSCRIBE-CARD")[0];
      if (!card) return "no subscribe card";
      // HA 2026.7: <ha-input> wraps Web Awesome's <wa-input>, whose native
      // <input> sits two shadow roots down — drive that one; its input event
      // is composed and walks back up to the card's listener.
      const inner = (root) => { const st = [root]; let n = 0;
        while (st.length && n < 5000) { const el = st.pop(); n++; if (!el) continue;
          if (el.tagName === "INPUT") return el; if (el.shadowRoot) st.push(el.shadowRoot);
          for (const k of (el.children || [])) st.push(k); } return null; };
      const host = card.shadowRoot.querySelector("ha-input, ha-textfield");
      const input = host ? inner(host) : null;
      if (!input) return "no field";
      input.focus();
      input.value = "maintenance_supporter_notification";
      input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
      card.scrollIntoView({ block: "start" });
      return "typed";
    });
    log("  event field -> " + l);
    await p.waitForTimeout(1200);
    const b = await p.evaluate(() => {
      const deep = (pred) => { const st = [document.documentElement]; const o = []; let n = 0;
        while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
          if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
          for (const k of (el.children || [])) st.push(k); } return o; };
      const card = deep((el) => el.tagName === "EVENT-SUBSCRIBE-CARD")[0];
      const btn = [...card.shadowRoot.querySelectorAll("ha-button, mwc-button, button")].find((x) => /start listening/i.test(x.textContent || ""));
      if (!btn) return "no button";
      if (btn.disabled || btn.hasAttribute("disabled")) return "button still disabled";
      btn.click();
      return "listening";
    });
    log("  " + b);
    await p.waitForTimeout(1800);
    // The Settings "Send test", fired from node — the browser stays on the listener.
    const t = await wsSend(token, { type: "maintenance_supporter/global/test_notification" });
    log("  send test -> " + JSON.stringify(t).slice(0, 80));
    await p.waitForTimeout(2500);
    // The payload's tail is the point (target, title, message, data with the
    // template's keys) — bring the END of the event card into view.
    await p.evaluate(() => {
      const deep = (pred) => { const st = [document.documentElement]; const o = []; let n = 0;
        while (st.length && n < 80000) { const el = st.pop(); n++; if (!el) continue;
          if (pred(el)) o.push(el); if (el.shadowRoot) st.push(el.shadowRoot);
          for (const k of (el.children || [])) st.push(k); } return o; };
      const card = deep((el) => el.tagName === "EVENT-SUBSCRIBE-CARD")[0];
      const ev = card?.shadowRoot?.querySelector(".events-card");
      if (ev) ev.scrollIntoView({ block: "end", behavior: "smooth" });
    });
    await p.waitForTimeout(4500);           // hold on the event payload
  } finally {
    await wsSend(token, { type: "maintenance_supporter/global/update", settings: {
      notifications_enabled: false, notify_service: "", notify_event_only: false, notify_extra_data: "",
    } });
  }
};

// ── demo-cards dashboard: ensure BOTH cards (task card + calendar card) ─────
async function ensureDemoCards(token) {
  const api = await wsClient(REST, token);
  // The inline client ignored the save result; a failure stays non-fatal.
  await api.send({ type: "lovelace/config/save", url_path: "demo-cards",
    config: { views: [{ title: "Cards", path: "cards", cards: [
      { type: "custom:maintenance-supporter-card", show_header: true, show_actions: true,
        filter_status: ["overdue", "triggered", "due_soon"], max_items: 8 },
      { type: "custom:maintenance-supporter-calendar-card", window_days: 30 },
    ] } ] } }).catch((e) => log("  ensureDemoCards failed:", e.message));
  api.close();
}

// ── main ────────────────────────────────────────────────────────────────────
mkdirSync(GIF_DIR, { recursive: true });
mkdirSync(VIDEO_DIR, { recursive: true });
const token = await login();
await ensureDemoCards(token);
/** #187: a task that follows the waste-collection calendar — open it, show
 *  the calendar picker and the next pickup dates, drop the -1 day offset and
 *  watch the dates move onto the pickup days. */
const flowCalendarSchedule = async (p, mark) => {
  await openPanel(p);
  await p.waitForTimeout(4000);           // theme settle — see flowSensorTrigger
  mark();
  await openTaskEditor(p, "Household", "bins");
  await p.waitForTimeout(2500);
  await revealInTaskDialog(p, ".schedule-preview");
  await p.waitForTimeout(2400);
  const changed = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-task-dialog");
    const root = dlg?.shadowRoot;
    const host = [...(root?.querySelectorAll("ms-textfield") || [])]
      .find((el) => /offset/i.test(el.getAttribute("label") || ""));
    // The new look wraps HA's ha-input, one shadow root deeper.
    const deepInput = (node) => {
      const stack = [node];
      while (stack.length) {
        const n = stack.pop();
        if (!n) continue;
        if (n.localName === "input") return n;
        if (n.shadowRoot) stack.push(n.shadowRoot);
        for (const c of n.children || []) stack.push(c);
      }
      return null;
    };
    const el = host ? (host.shadowRoot ? deepInput(host.shadowRoot) : null)
      : [...(root?.querySelectorAll("input[type=number]") || [])].find((i) => /offset/i.test((i.closest("label, .field")?.textContent) || ""));
    if (!el) return "no offset field";
    (host || el).scrollIntoView({ block: "center" });
    el.focus();
    el.value = "0";
    el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    return "offset -> 0";
  }, panelOf.toString());
  log("  " + changed);
  await p.waitForTimeout(900);
  await revealInTaskDialog(p, ".schedule-preview");
  await p.waitForTimeout(3200);
};

/** #188: Select mode in All objects — two retired devices ticked, Delete,
 *  the confirm names the count, both are gone. The two objects are created
 *  right before the take (and deleted by it), so the seed stays clean. */
const flowObjectsBulkSelect = (token) => async (p, mark) => {
  for (const nm of ["Old Printer", "Old Router"]) {
    const have = await wsSend(token, { type: "maintenance_supporter/objects" });
    if (!(have.objects || []).some((o) => o.object.name === nm)) await wsSend(token, { type: "maintenance_supporter/object/create", name: nm });
  }
  await openPanel(p);
  await p.waitForTimeout(3500);
  await p.evaluate((fnStr) => { eval(`(${fnStr})`)()._showAllObjects(); }, panelOf.toString());
  await p.waitForTimeout(1800);
  mark();
  await clickInPanel(p, "select", ".filter-bar");
  await p.waitForTimeout(1000);
  for (const nm of ["Old Printer", "Old Router"]) {
    await p.evaluate(({ fnStr, nm }) => {
      const panel = eval(`(${fnStr})`)();
      const card = [...panel.shadowRoot.querySelectorAll(".object-card")].find((c) => (c.textContent || "").includes(nm));
      if (card) { card.scrollIntoView({ block: "center" }); card.click(); }
    }, { fnStr: panelOf.toString(), nm });
    await p.waitForTimeout(1000);
  }
  await p.evaluate((fnStr) => { eval(`(${fnStr})`)().shadowRoot.querySelector(".obj-bulk-bar")?.scrollIntoView({ block: "start" }); }, panelOf.toString());
  await p.waitForTimeout(900);
  await clickInPanel(p, "delete", ".obj-bulk-bar");
  await p.waitForTimeout(1800);
  const confirmed = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-confirm-dialog");
    const btn = [...(dlg?.shadowRoot?.querySelectorAll("ha-button, mwc-button, button") || [])].find((b) => /delete/i.test(b.textContent || ""));
    if (!btn) return "no confirm button";
    btn.click();
    return "confirmed";
  }, panelOf.toString());
  log("  " + confirmed);
  await p.waitForTimeout(3500);
};

/** (2.95) The robot counts its brush itself — completing the task here now
 *  presses the robot's reset button, so the counter starts again at full
 *  life. Causal chain: Complete → the integration's counter jumps back. The
 *  resets are connected beforehand (the Suggested setups offer, shown in the
 *  screenshot) and the just-enabled buttons get their reload time. */
const flowCounterReset = (token) => async (p, mark) => {
  const offers = (await wsSend(token, { type: "maintenance_supporter/integration_setups/reset_offers" }))?.offers || [];
  const wire = offers.filter((o) => !o.renamed).map((o) => ({ entry_id: o.entry_id, task_id: o.task_id }));
  if (wire.length) {
    await wsSend(token, { type: "maintenance_supporter/integration_setups/wire_resets", items: wire });
    log(`  wired ${wire.length} resets — waiting for the buttons to load`);
    await p.waitForTimeout(36000);
  }
  await openPanel(p);
  const opened = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const ob = panel._objects.find((o) => o.object.name === "Roborock Q7");
    const tk = ob?.tasks.find((t) => t.name === "Replace Main Brush");
    if (!tk) return "no task";
    panel._showTask(ob.entry_id, tk.id);
    return "opened";
  }, panelOf.toString());
  log("  " + opened);
  await p.waitForTimeout(2500);
  mark();
  await p.waitForTimeout(2500);          // 3 h left, triggered
  // The whole word: "^complete" first hit the header's action row (its text
  // starts with the button's), and a click on the row does nothing.
  await clickInPanel(p, "^complete$");
  await p.waitForTimeout(2200);
  await submitComplete(p);
  await p.waitForTimeout(7000);          // reset pressed → 300 h, OK
};

/** (#191) Areas are one chip away from All objects: the area list, then one
 *  area's merged history with cost per month and per object. */
const flowAreas = async (p, mark) => {
  await openPanel(p);
  mark();
  await p.evaluate((fnStr) => { eval(`(${fnStr})`)()._showAllObjects(); }, panelOf.toString());
  await p.waitForTimeout(2200);
  await clickInPanel(p, "all areas");
  await p.waitForTimeout(2800);
  const r = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const list = panel.shadowRoot.querySelector("maintenance-areas-view");
    // both area views render into light DOM (createRenderRoot = this)
    const row = [...((list?.shadowRoot || list)?.querySelectorAll("tr.objects-table-row") || [])].find((tr) => /garage/i.test(tr.textContent || ""));
    if (!row) return "no garage row";
    row.click();
    return "opened garage";
  }, panelOf.toString());
  log("  " + r);
  await p.waitForTimeout(5000);          // histories load, bars + tables
  await p.evaluate((fnStr) => {
    const view = eval(`(${fnStr})`)().shadowRoot.querySelector("maintenance-area-view");
    const all = [...((view?.shadowRoot || view)?.querySelectorAll(".area-range-chips .filter-chip") || [])].pop();
    all?.click();
  }, panelOf.toString());
  await p.waitForTimeout(3500);
};

/** (2.108, #225) Sub-objects: Garden is marked for the overdue pool pump
 *  inside it, a chip on its card opens the mower, the mower's page names
 *  the chain and lists its charging station, and the back arrow climbs up
 *  again. A hiding place: the cars and tools are inside their parent's card.
 *  The hierarchy is seeded for this clip and taken out after it. */
/** Chrome records a frame only when the page paints: a view that just stands
 *  there shrinks to one frame, and the clip jumps past it (the All objects
 *  grid of sub-objects.gif lasted 40 ms). A 2-px dot in the corner, invisible
 *  against the dark theme, changes every 100 ms so the recording keeps the
 *  wall clock. Call it once the page is open; a navigation removes it. */
async function keepPainting(p) {
  await p.evaluate(() => {
    const dot = document.createElement("div");
    dot.style.cssText = "position:fixed;right:0;bottom:0;width:2px;height:2px;z-index:2147483647;pointer-events:none;background:#111";
    document.body.appendChild(dot);
    let on = false;
    setInterval(() => { on = !on; dot.style.background = on ? "#121212" : "#111"; }, 100);
  });
}

const flowSubObjects = (token) => Object.assign(async (p, mark) => {
  const api = await wsClient(REST, token);
  try {
    await unseedSubObjects(api);
    await seedSubObjects(api, log);
  } finally {
    api.close();
  }
  const clickChip = (re, scope) => p.evaluate(({ fnStr, re, scope }) => {
    const panel = eval(`(${fnStr})`)();
    const el = [...panel.shadowRoot.querySelectorAll(scope)].find((x) => new RegExp(re).test(x.textContent || ""));
    if (!el) return "no " + re;
    el.scrollIntoView({ block: "center" });
    el.click();
    return "opened " + re;
  }, { fnStr: panelOf.toString(), re, scope });
  const back = () => p.evaluate((fnStr) => {
    eval(`(${fnStr})`)().shadowRoot.querySelector(".header ha-icon-button")?.click();
  }, panelOf.toString());
  await openPanel(p);
  await keepPainting(p);
  await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    panel._objectViewMode = "cards";
    panel._groupByMode = "none";
    panel._objectSortMode = "due_soonest";
    panel._showAllObjects();
  }, panelOf.toString());
  await p.waitForTimeout(2500);
  mark();
  await p.waitForTimeout(2200);          // the parents with their chips
  log("  " + await clickChip("Lawn Mower", ".object-child-chip"));
  await p.waitForTimeout(3200);          // breadcrumb through Garden, the station first
  log("  " + await clickChip("Charging Station", ".sub-objects .object-card"));
  await p.waitForTimeout(3000);
  await back();
  await p.waitForTimeout(2200);
  await back();
  await p.waitForTimeout(3000);          // Garden's page: the mower and the pool pump
}, {
  // After the recording: taken out while it still ran, Garden's page turned
  // into "Object not found" for the clip's last two seconds.
  after: async () => {
    const api = await wsClient(REST, token);
    await unseedSubObjects(api).catch((e) => log("  unseed failed:", e.message));
    api.close();
  },
});

/** (2.97, D#199) Several tasks at once: three unassigned tasks ticked in
 *  the task list, one person given to all of them in one step — the three
 *  rows change together — and Undo puts back exactly what was there. Causal
 *  chain: one change → every selected row → undone; nothing stays changed. */
const flowBulkEdit = async (p, mark) => {
  await openPanel(p);
  await p.waitForTimeout(1500);
  mark();
  const toggled = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    // Classic button, or the selection chip of the new look's toolbar.
    const btn = panel.shadowRoot.querySelector(".bulk-toggle") || panel.shadowRoot.querySelector(".ms-toolbar .ms-chip.icon-only");
    if (!btn) return "no bulk toggle";
    btn.click();
    return "select mode";
  }, panelOf.toString());
  log("  " + toggled);
  await p.waitForTimeout(1200);
  for (let i = 0; i < 3; i++) {
    const r = await p.evaluate((fnStr) => {
      const panel = eval(`(${fnStr})`)();
      // Unassigned and not yet ticked: the new name is what the clip shows.
      const row = [...panel.shadowRoot.querySelectorAll(".task-row")].find((el) =>
        el.querySelector("label.cell.bulk-check input") && !el.classList.contains("bulk-selected") &&
        !el.querySelector(".person-chip, .person-avatar, .user-chip"));
      if (!row) return "no unassigned row";
      row.scrollIntoView({ block: "center" });
      row.querySelector("label.cell.bulk-check input").click();
      return "ticked";
    }, panelOf.toString());
    log("  " + r);
    await p.waitForTimeout(800);
  }
  await p.waitForTimeout(600);
  await p.evaluate((fnStr) => { eval(`(${fnStr})`)().shadowRoot.querySelector(".bulk-more")?.click(); }, panelOf.toString());
  await p.waitForTimeout(1200);
  await clickInPanel(p, "^assign", ".bulk-more-wrapper");
  await p.waitForTimeout(1800);
  const picked = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    const dlg = panel.shadowRoot.querySelector("maintenance-bulk-edit-dialog");
    const sel = dlg?.shadowRoot?.querySelector("select.person");
    if (!sel) return "no person select";
    const ben = [...sel.options].find((o) => /ben/i.test(o.textContent || ""));
    if (!ben) return "no Ben";
    sel.value = ben.value;
    sel.dispatchEvent(new Event("change"));
    return "Ben";
  }, panelOf.toString());
  log("  picked " + picked);
  await p.waitForTimeout(1400);
  await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    panel.shadowRoot.querySelector("maintenance-bulk-edit-dialog")?.shadowRoot?.querySelector("ha-button.apply")?.click();
  }, panelOf.toString());
  await p.waitForTimeout(4500);           // one write + reload per object, the list refreshes
  const undone = await p.evaluate((fnStr) => {
    const panel = eval(`(${fnStr})`)();
    // Ours (classic) or Undo in Home Assistant's toast (the new look, 2.116).
    let btn = panel.shadowRoot.querySelector(".toast-undo");
    if (!btn) {
      const walk = (root) => {
        for (const el of root.querySelectorAll("*")) {
          if (el.localName === "ha-toast" && el.shadowRoot?.querySelector(".toast.visible")) return el;
          const inner = el.shadowRoot && walk(el.shadowRoot);
          if (inner) return inner;
        }
        return null;
      };
      const toast = walk(document);
      btn = toast && [...toast.querySelectorAll("ha-button, mwc-button, button")].find((b) => /undo/i.test(b.textContent || ""));
    }
    if (!btn) return "no undo";
    btn.click();
    return "undo";
  }, panelOf.toString());
  log("  " + undone);
  await p.waitForTimeout(3800);
};

const FLOWS = {
  "create-from-template": flowTemplate,
  "complete-task": flowComplete,
  "undo-complete": flowUndoComplete,
  "calendar-object-filter": flowCalendarFilter,
  // Order matters: parts-auto-buy and duty-rotation COMPLETE tasks, which
  // changes the state the other flows record against. Each flow gets a fresh
  // browser but the same HA instance, so the mutating ones go last.
  "sensor-trigger": flowSensorTrigger,
  "schedule-preview": flowSchedulePreview,
  "object-report": flowObjectReport,
  "required-details": flowRequiredDetails,
  "battery-fleet": flowBatteryFleet,
  "parts-auto-buy": flowPartsAutoBuy,
  "duty-rotation": flowDutyRotation,
  // Completes the HVAC filter task via the QR deep link — the most mutating
  // flow of all, so it records dead last.
  "qr-quick-complete": flowQrQuickComplete,
  "tag-scan-required": flowTagScanRequired,
  "shopping-list-sync": flowShoppingListSync,
  "notification-event": flowNotificationEvent(token),
  "calendar-schedule": flowCalendarSchedule,
  "objects-bulk-select": flowObjectsBulkSelect(token),
  "bulk-edit": flowBulkEdit,
  "areas": flowAreas,
  "sub-objects": flowSubObjects(token),
  // Completes the Q7 brush task — mutating, so it records last.
  "counter-reset": flowCounterReset(token),
};
const only = process.argv[2];
for (const [name, flow] of Object.entries(FLOWS)) {
  if (only && name !== only) continue;
  try {
    await record(token, name, flow);
  } finally {
    if (flow.after) await flow.after();
  }
}
log("GIFS DONE");
