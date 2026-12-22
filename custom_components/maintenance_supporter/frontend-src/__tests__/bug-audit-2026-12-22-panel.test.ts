/**
 * Bug audit 2026-12-22, panel lane: a refused change stays on screen, a
 * selection acts on rows nobody sees, Back lands on what was deleted, and
 * charts that told of the wrong series, day or range.
 */

import { expect, fixture, html } from "@open-wc/testing";
import { render } from "lit";
import "../components/trigger-chart.js";
import "../components/settings-view.js";
import "../maintenance-card.js";
import "../maintenance-card-editor.js";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { historyNoteText } from "../helpers/history-note";
import { miniSeriesKey } from "../helpers/trigger-entities";
import { warrantyStatus } from "../helpers/warranty";
import { checkField } from "../helpers/check-field";
import { renderWarrantyMeta } from "../panel/objects-view";
import { printTaskWorksheet, type PrintHost } from "../panel/print";
import { renderMiniSparkline } from "../renderers/progress";
import { renderTriggerSection, type SparklineContext } from "../renderers/sparkline";
import { StatisticsService } from "../statistics-service";
import { setLocale } from "../styles";
import type { MaintenanceTask, StatisticsPoint, TaskRow } from "../types";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";
import { createMockHass, DEFAULT_FEATURES, DEFAULT_SETTINGS_RESPONSE, type SentMessage, type WsHandler } from "./_test-utils.js";

const DAY = 86_400_000;
const PATH = window.location.pathname;
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const refused = () => { throw { code: "invalid_format", message: "refused" }; };

interface Panel extends HTMLElement {
  updateComplete: Promise<unknown>;
  hass: unknown;
  _view: string;
  _selectedEntryId: string | null;
  _selectedTaskId: string | null;
  _objects: Array<{ entry_id: string; tasks: Array<{ id: string }> }>;
  _listSearch: string;
  _detailStatsData: Map<string, unknown>;
  _bulk: { mode: boolean; selected: Set<string>; objMode: boolean; objSelected: Set<string> };
  _showTask: (e: string, t: string) => void;
  _showObject: (e: string) => void;
  _showAllObjects: () => void;
  _splitActive: () => boolean;
}

async function settle(el: { updateComplete: Promise<unknown> }, ms = 40): Promise<void> {
  await wait(ms);
  await el.updateComplete;
}

async function panelWith(objects: unknown[], handlers: Record<string, WsHandler> = {}, opts = {}) {
  const made = await mountPanel(objects, handlers, opts);
  return { ...made, el: made.el as unknown as Panel };
}

const entryState = () => history.state as { msp_view?: string; msp_task?: string | null } | null;

// ── refused changes ───────────────────────────────────────────────────────

describe("audit 2026-12-22: a refused change shows the stored state again", () => {
  async function settings(handlers: Record<string, WsHandler>, over: Record<string, unknown> = {}) {
    const { hass, sent } = createMockHass({
      settingsResponse: { ...DEFAULT_SETTINGS_RESPONSE, ...over } as typeof DEFAULT_SETTINGS_RESPONSE, handlers,
    });
    const el = await fixture<MaintenanceSettingsView>(html`
      <maintenance-settings-view .hass=${hass} .features=${{ ...DEFAULT_FEATURES, budget: true }}></maintenance-settings-view>`);
    await settle(el, 50);
    return { el, sent };
  }

  it("P11: a feature switch and a checkbox go back, and an accepted one stays", async () => {
    const { el } = await settings({ "maintenance_supporter/global/update": refused });
    const boxes = [...el.shadowRoot!.querySelectorAll<HTMLInputElement>('[data-section="settings"] input[type=checkbox], [data-section="budget"] input[type=checkbox]')];
    expect(boxes.length).to.be.greaterThan(2);
    for (const box of boxes) {
      const before = box.checked;
      box.click();
      await settle(el, 5);
      expect(box.checked).to.equal(before);
    }
    const ok = await settings({ "maintenance_supporter/global/update": () => DEFAULT_SETTINGS_RESPONSE });
    const box = ok.el.shadowRoot!.querySelector<HTMLInputElement>('[data-section="settings"] input[type=checkbox]')!;
    box.click();
    await settle(ok.el, 5);
    expect(ok.sent.some((m) => m.type === "maintenance_supporter/global/update")).to.equal(true);
  });

  it("P11: only a promise is an answer; a handler's assigned false is not", async () => {
    let on = true;
    const host = await fixture(html`<div>${checkField({ checked: true, onChange: (e: Event) => (on = (e.target as HTMLInputElement).checked) }, "x")}</div>`);
    host.querySelector("input")!.click();
    await wait(5);
    expect(on).to.equal(false);
    expect(host.querySelector("input")!.checked).to.equal(false);
  });

  it("P11: a refused budget shows the stored amount", async () => {
    const { el } = await settings(
      { "maintenance_supporter/global/update": refused },
      { budget: { ...DEFAULT_SETTINGS_RESPONSE.budget, monthly: 80 } },
    );
    const input = el.shadowRoot!.querySelector<HTMLInputElement>('[data-section="budget"] input[type=number]')!;
    input.value = "-50";
    input.dispatchEvent(new Event("change"));
    await settle(el, 10);
    expect(input.value).to.equal("80");
  });

  it("P11: a refused tick of the task page's checklist goes back", async () => {
    resetTaskSeq();
    const { el } = await panelWith([obj("e1", [task({ checklist: ["A", "B"] })])], {
      "maintenance_supporter/task/checklist_progress": refused,
      "maintenance_supporter/settings": () => ({ ...DEFAULT_SETTINGS_RESPONSE, features: { ...DEFAULT_FEATURES, checklists: true } }),
    });
    el._showTask("e1", "t1");
    await settle(el);
    const box = sr(el).querySelector<HTMLInputElement>(".checklist-preview-list input")!;
    box.click();
    expect(box.checked, "at once").to.equal(true);
    await settle(el);
    expect(box.checked, "refused").to.equal(false);
  });

  it("P12: the vacation preview's button follows the list, both ways", async () => {
    const { el } = await settings({
      "maintenance_supporter/vacation/update": (m: SentMessage) => ({ ...DEFAULT_SETTINGS_RESPONSE.vacation, enabled: true, start: "2099-06-10", end: "2099-06-20", ...m }),
      "maintenance_supporter/vacation/preview": () => ({ window_end: null, rows: [{
        task_id: "t1", entry_id: "e1", object_name: "Pool", task_name: "Filter", kind: "time_based",
        events: [{ date: "2099-06-12", status: "due_soon" }], will_suppress: true,
      }] }),
    }, { vacation: { ...DEFAULT_SETTINGS_RESPONSE.vacation, enabled: true, start: "2099-06-10", end: "2099-06-20" } });
    const section = el.shadowRoot!.querySelector(".vacation-section")!;
    section.querySelector<HTMLButtonElement>(".vac-preview-toolbar button")!.click();
    await settle(el);
    const row = () => section.querySelector(".vac-preview-row")!;
    const button = () => row().querySelector<HTMLButtonElement>(".vac-preview-actions button:last-child")!;
    expect(row().classList.contains("exempt")).to.equal(false);
    button().click();
    await settle(el);
    expect(row().classList.contains("exempt"), "exempted").to.equal(true);
    button().click();
    await settle(el);
    expect(row().classList.contains("exempt"), "and taken back").to.equal(false);
  });

  it("I6: a check's answer about a text changed meanwhile is not shown", async () => {
    let answer: (v: unknown) => void = () => undefined;
    const { el } = await settings({ "maintenance_supporter/json/import": () => new Promise((r) => { answer = r; }) });
    const root = el.shadowRoot!;
    const area = root.querySelector<HTMLTextAreaElement>(".import-section .import-area")!;
    const type = async (text: string) => { area.value = text; area.dispatchEvent(new Event("input")); await el.updateComplete; };
    await type('{"objects": [1]}');
    root.querySelector<HTMLButtonElement>(".import-check-btn")!.click();
    await wait(5);
    await type('{"objects": [1, 2]}');
    answer({ dry_run: true, created: 1, total: 1, imported: [{ name: "Pump", task_count: 1 }], errors: [] });
    await settle(el);
    // Not the element itself: chai would print it, and never finish.
    expect(!!root.querySelector(".import-checked")).to.equal(false);
  });
});

// ── selection ─────────────────────────────────────────────────────────────

describe("audit 2026-12-22: a selection acts on what is on screen", () => {
  beforeEach(() => { resetTaskSeq(); localStorage.clear(); });

  const table = async () => {
    const made = await panelWith([obj("e1", [task({ name: "Oil" }), task({ name: "Filter" })], "Boiler")]);
    made.el._bulk.mode = true;
    await made.el.updateComplete;
    return made;
  };

  it("P7: while selecting, a click on the object's name ticks the row", async () => {
    const { el } = await table();
    sr(el).querySelector<HTMLElement>(".task-row .object-name")!.click();
    await el.updateComplete;
    expect(el._view).to.equal("overview");
    expect(el._bulk.selected.size).to.equal(1);
  });

  it("P8: the task bar counts and changes only the rows the search leaves", async () => {
    const { el, sent } = await table();
    el._bulk.selected = new Set(["e1:t1", "e1:t2"]);
    el._listSearch = "Filter";
    await settle(el);
    expect(sr(el).querySelectorAll(".task-row").length).to.equal(1);
    expect(sr(el).querySelector(".bulk-bar .bulk-count")!.textContent).to.match(/\b1\b/);
    el._listSearch = "nothing like it";
    await settle(el);
    expect(sr(el).querySelector(".bulk-bar .bulk-count")?.textContent ?? "0").to.match(/\b0\b/);
    expect(sent.some((m) => m.type.startsWith("maintenance_supporter/task/"))).to.equal(false);
  });

  it("P8: Delete asks for and deletes only the objects still in the list", async () => {
    const { el, sent } = await panelWith(
      [obj("e1", [], "Boiler"), obj("e2", [], "Car")], { "maintenance_supporter/object/delete": () => ({ success: true }) });
    el._showAllObjects();
    await el.updateComplete;
    sr(el).querySelector<HTMLElement>(".obj-bulk-toggle")!.click();
    el._bulk.objSelected = new Set(["e1", "e2"]);
    el._objects = el._objects.filter((o) => o.entry_id !== "e2");
    await settle(el);
    expect(sr(el).querySelector(".obj-bulk-bar .bulk-count")!.textContent).to.match(/\b1\b/);
    (sr(el).querySelector("maintenance-confirm-dialog") as unknown as { confirm: () => Promise<boolean> }).confirm = async () => true;
    sr(el).querySelector<HTMLElement>(".obj-bulk-delete")!.click();
    await settle(el, 80);
    expect(sent.filter((m) => m.type === "maintenance_supporter/object/delete").map((m) => m.entry_id)).to.deep.equal(["e1"]);
  });
});

// ── navigation ────────────────────────────────────────────────────────────

describe("audit 2026-12-22: Back, reload and leaving the page", () => {
  beforeEach(() => { resetTaskSeq(); localStorage.clear(); });
  afterEach(() => { localStorage.clear(); history.replaceState(null, "", PATH); });

  const pop = (state: unknown) => {
    history.replaceState(state, "", PATH);
    window.dispatchEvent(new PopStateEvent("popstate", { state }));
  };

  it("P9: what was opened while a reload still loads is not replaced", async () => {
    history.replaceState({ msp_view: "task", msp_entry: "e1", msp_task: "t2", msp_area: null }, "", PATH);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => { release = r; });
    const objects = [obj("e1", [task(), task()]), obj("e2", [task()], "Car")];
    const { el } = await panelWith(objects, { "maintenance_supporter/objects": async () => { await gate; return { objects }; } });
    el._showObject("e2");
    release();
    await settle(el, 80);
    expect([el._view, el._selectedEntryId]).to.deep.equal(["object", "e2"]);
  });

  it("P9: Back while a reload still loads ends on the entry stepped to", async () => {
    history.replaceState({ msp_view: "task", msp_entry: "e1", msp_task: "t2", msp_area: null }, "", PATH);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => { release = r; });
    const objects = [obj("e1", [task(), task()])];
    const { el } = await panelWith(objects, { "maintenance_supporter/objects": async () => { await gate; return { objects }; } });
    pop({ msp_view: "object", msp_entry: "e1", msp_task: null, msp_area: null });
    release();
    await settle(el, 80);
    expect([el._view, el._selectedTaskId]).to.deep.equal(["object", null]);
  });

  it("P14: Back onto a deleted task shows its object, onto a deleted object the overview", async () => {
    const { el } = await panelWith([obj("e1", [task()])]);
    pop({ msp_view: "task", msp_entry: "e1", msp_task: "gone", msp_area: null });
    await el.updateComplete;
    expect([el._view, el._selectedEntryId, el._selectedTaskId]).to.deep.equal(["object", "e1", null]);
    expect(entryState()?.msp_view, "the entry says so too").to.equal("object");
    pop({ msp_view: "task", msp_entry: "gone", msp_task: "t1", msp_area: null });
    await el.updateComplete;
    expect(el._view).to.equal("overview");
    expect(entryState()?.msp_view).to.equal("overview");
  });

  it("P14: a task deleted while its page is open is named in the panel's language", async () => {
    const { el } = await panelWith([obj("e1", [task()])]);
    el._showTask("e1", "t1");
    await settle(el);
    el._objects = [{ ...el._objects[0], tasks: [] }];
    await el.updateComplete;
    expect(sr(el).textContent).to.not.contain("Task not found.");
    expect(sr(el).textContent).to.contain("it may have been deleted meanwhile");
  });

  it("P10: put back into the page, the panel asks the version again and the open task keeps a chart", async () => {
    const start = Date.now() - 5 * DAY;
    const { el, sent } = await panelWith([obj("e1", [task({
      schedule_type: "sensor_based", trigger_config: { type: "threshold", entity_id: "sensor.salt", trigger_below: 10 }, trigger_current_value: 40,
    })])], {
      "maintenance_supporter/version": () => ({ version: "1" }),
      "recorder/statistics_during_period": () => ({ "sensor.salt": [0, 1, 2, 3].map((i) => ({ start: start + i * DAY, mean: 50 - i, min: 49 - i, max: 51 - i })) }),
    });
    el._showTask("e1", "t1");
    await settle(el);
    expect(el._detailStatsData.get("sensor.salt")).to.exist;
    const asked = () => sent.filter((m) => m.type === "maintenance_supporter/version").length;
    const before = asked();
    // Out and back in, as Home Assistant does with a hidden tab.
    const parent = el.parentElement!;
    parent.removeChild(el);
    expect(el._detailStatsData.size, "nothing kept that the next service does not know").to.equal(0);
    // Docked beside the list: the history entry says overview, so nothing
    // but the load itself asks for its series.
    history.replaceState({ msp_view: "overview", msp_entry: null, msp_task: null }, "", PATH);
    el._view = "overview";
    el._splitActive = () => true;
    parent.appendChild(el);
    el.hass = { ...(el.hass as object) };
    await settle(el, 120);
    expect(asked()).to.be.greaterThan(before);
    expect([el._view, el._selectedTaskId]).to.deep.equal(["overview", "t1"]);
    expect(el._detailStatsData.get("sensor.salt"), "asked for again").to.exist;
  });
});

describe("audit 2026-12-22: buttons only for who may use them (P13)", () => {
  beforeEach(() => resetTaskSeq());

  it("an operator and an archived object get no Add first task", async () => {
    const at = async (o: ReturnType<typeof obj>, opts = {}) => {
      const { el } = await panelWith([o], {}, opts);
      el._showObject("e1");
      await settle(el);
      return [...sr(el).querySelectorAll("ha-button")].some((b) => /add first task/i.test(b.textContent ?? ""));
    };
    expect(await at(obj("e1", []))).to.equal(true);
    expect(await at(obj("e1", []), { user: { id: "op", is_admin: false } })).to.equal(false);
    const archived = obj("e1", []);
    expect(await at({ ...archived, object: { ...archived.object, archived: true, archived_at: "2026-01-01" } as never })).to.equal(false);
  });
});

// ── charts ────────────────────────────────────────────────────────────────

describe("audit 2026-12-22: charts", () => {
  type Chart = HTMLElement & { points: Array<{ ts: number; val: number }>; updateComplete: Promise<unknown> };

  function context(over: Partial<SparklineContext> = {}): SparklineContext {
    return {
      lang: "en", detailStatsData: new Map<string, StatisticsPoint[]>(), hasStatsService: true,
      isCounterEntity: () => false, rangeDays: 30, setRangeDays: () => undefined,
      hideOutliers: false, setHideOutliers: () => undefined, ...over,
    };
  }

  async function section(t: Partial<MaintenanceTask>, c: SparklineContext) {
    const host = await fixture<HTMLElement>(html`<div></div>`);
    render(renderTriggerSection({ id: "t1", name: "T", history: [], trigger_active: false, ...t } as unknown as MaintenanceTask, c), host);
    const chart = host.querySelector("maintenance-trigger-chart") as Chart | null;
    await chart?.updateComplete;
    return { host, chart };
  }

  const heating = { type: "threshold", entity_id: "climate.hall", attribute: "current_temperature", trigger_above: 25 } as never;
  const states: StatisticsPoint[] = Array.from({ length: 6 }, (_, i) => ({ ts: Date.now() - (6 - i) * DAY, val: i % 2 }));
  const noted = [22, 23, 24].map((trigger_value, i) => ({ timestamp: new Date(Date.now() - (9 - i) * DAY).toISOString(), type: "completed", trigger_value }));

  it("P4: a rule on an attribute is drawn from its own values, not from the entity's states", async () => {
    const { host, chart } = await section(
      { trigger_config: heating, trigger_current_value: 24.5, history: noted as never },
      context({ detailStatsData: new Map([["climate.hall", states]]), fromHistory: () => true }),
    );
    expect(chart!.points.map((p) => p.val)).to.deep.equal([22, 23, 24, 24.5]);
    expect(host.querySelector(".chart-note")!.textContent).to.contain("No long-term statistics");
  });

  it("P4: nor its line in the list", async () => {
    const row = { trigger_config: heating, trigger_current_value: null, history: [] } as unknown as TaskRow;
    const host = await fixture<HTMLElement>(html`<div></div>`);
    render(renderMiniSparkline(row, new Map([[miniSeriesKey("climate.hall", false), states]]), "en"), host);
    expect(!!host.querySelector("svg")).to.equal(false);
  });

  it("P4: the panel asks for no series of such an entity", async () => {
    resetTaskSeq();
    const { el, sent } = await panelWith([obj("e1", [task({ schedule_type: "sensor_based", trigger_config: heating, trigger_current_value: 24 })])]);
    el._showTask("e1", "t1");
    await settle(el);
    expect(sent.filter((m) => /^(recorder|history)\//.test(m.type) && JSON.stringify(m).includes("climate.hall"))).to.deep.equal([]);
  });

  it("P5: a range without data says so and keeps the chips that lead out of it", async () => {
    const asked: number[] = [];
    const { chart } = await section(
      { trigger_config: { type: "threshold", entity_id: "sensor.salt", trigger_below: 10 } as never, trigger_current_value: 40 },
      context({ rangeDays: 7, detailStatsData: new Map([["sensor.salt", []]]), setRangeDays: (d) => asked.push(d) }),
    );
    expect(chart, "the chart stays").to.exist;
    expect(chart!.shadowRoot!.querySelector(".chart-empty")!.textContent).to.contain("No data in this range");
    const chips = [...chart!.shadowRoot!.querySelectorAll<HTMLButtonElement>(".range-chip:not(.outlier-chip)")];
    chips[chips.length - 1].click();
    expect(asked).to.deep.equal([365]);
  });

  it("P2: a projection that leaves the axis keeps the slope of the readings", async () => {
    const now = Date.now();
    const points = Array.from({ length: 11 }, (_, i) => ({ ts: now - (10 - i) * DAY, val: 40 - 2 * i }));
    const chart = await fixture<Chart>(html`<maintenance-trigger-chart .points=${points} .lang=${"en"} .rangeDays=${30} .forceZero=${true}
      .projection=${[{ ts: now, val: 20 }, { ts: now + 30 * DAY, val: -40 }]}></maintenance-trigger-chart>`);
    await settle(chart);
    const line = chart.shadowRoot!.querySelector('line[stroke-dasharray="4,3"]')!;
    const at = (a: string) => Number(line.getAttribute(a));
    const drawn = chart.shadowRoot!.querySelector("polyline")!.getAttribute("points")!.trim().split(/\s+/).map((p) => p.split(",").map(Number));
    const [first, last] = [drawn[0], drawn[drawn.length - 1]];
    const readings = (last[1] - first[1]) / (last[0] - first[0]);
    const projected = (at("y2") - at("y1")) / (at("x2") - at("x1"));
    expect(projected).to.be.closeTo(readings, Math.abs(readings) * 0.05);
  });

  it("P6: a switch with more than a thousand changes keeps every one of them", async () => {
    const nowS = Date.now() / 1000;
    const rows = Array.from({ length: 1200 }, (_, i) => ({ s: i % 2 ? "on" : "off", lu: nowS - (1200 - i) * 600 }));
    const { hass } = createMockHass({ handlers: {
      "recorder/statistics_during_period": () => ({}),
      "history/history_during_period": () => ({ "binary_sensor.door": rows }),
    } });
    const points = await new StatisticsService(hass as never).getDetailStats("binary_sensor.door", true, 30);
    const rises = points.filter((p, i) => i > 0 && p.val === 1 && points[i - 1].val === 0).length;
    expect(rises).to.equal(600);
  });
});

// ── one work sheet, two readers; words ────────────────────────────────────

describe("audit 2026-12-22: the work sheet that comes back from the server (I5)", () => {
  it("runs no script and says to print the manual's pages from the PDF", async () => {
    resetTaskSeq();
    const { hass, sent } = createMockHass({ handlers: {
      "maintenance_supporter/qr/generate": () => ({}),
      "maintenance_supporter/documents/list": () => ({ documents: [{ id: "d1", kind: "file", mime: "application/pdf", title: "Manual", task_ids: ["t1"], task_pages: { t1: 4 } }] }),
      "maintenance_supporter/print/stash": () => ({ page_id: "p", expires_in: 300 }),
      "auth/sign_path": (m: SentMessage) => ({ path: `${m.path}?authSig=x` }),
    } });
    const o = obj("e1", [task()]);
    const host = { hass, _lang: "en", _actionLoading: false, _currencySymbol: "€", _objects: [o], _getObject: () => o } as unknown as PrintHost;
    const orig = window.open;
    window.open = (() => null) as typeof window.open;
    try {
      await printTaskWorksheet(host, "e1", "t1");
      await wait();
    } finally {
      window.open = orig;
    }
    const stash = sent.find((m) => m.type === "maintenance_supporter/print/stash")!;
    const bytes = Uint8Array.from(atob(stash.gzip as string), (c) => c.charCodeAt(0));
    const page = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
    expect(page).to.contain("excerpt?start=4");
    expect(page).to.not.contain("<script");
    expect(page).to.contain("open the PDF and print them separately");
    document.querySelectorAll("a[href*='print/p']").forEach((a) => a.parentElement?.remove());
  });
});

describe("audit 2026-12-22: words and the card", () => {
  it("P16: a task skipped before a vacation is told in the reader's language", () => {
    setLocale("de", { hist_note_skipped_vacation: "Vor dem Urlaub übersprungen" });
    expect(historyNoteText("Skipped before vacation", "de")).to.equal("Vor dem Urlaub übersprungen");
  });

  it("P16: a warranty ends today, in 1 day, in 2 days", async () => {
    const iso = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    const chip = async (days: number) => {
      const host = await fixture<HTMLElement>(html`<div>${renderWarrantyMeta(iso(days), "en")}</div>`);
      return host.querySelector(".warranty-chip")!.textContent;
    };
    expect(warrantyStatus(iso(0)).kind).to.equal("expiring");
    expect([await chip(0), await chip(1), await chip(2)]).to.deep.equal(["expires today", "expires in 1 day", "expires in 2 days"]);
  });

  it("P15: one person written as a text filters like a list of one", async () => {
    const { hass } = createMockHass({ handlers: { "maintenance_supporter/objects": () => ({ objects: [
      obj("e1", [task({ name: "Descale", status: "overdue", responsible_user_id: "anna" }), task({ name: "Empty bin", status: "overdue", responsible_user_id: "ben" })]),
    ] }) } });
    type CardEl = HTMLElement & { setConfig: (c: unknown) => void; hass: unknown; updateComplete: Promise<unknown> };
    const card = await fixture<CardEl>(html`<maintenance-supporter-card></maintenance-supporter-card>`);
    card.setConfig({ type: "custom:maintenance-supporter-card", filter_users: "anna" });
    card.hass = hass;
    await settle(card, 60);
    expect([...card.shadowRoot!.querySelectorAll(".task-name")].map((n) => n.textContent!.trim())).to.deep.equal(["Descale"]);
    const editor = await fixture<CardEl & { _config: { filter_users: unknown } }>(html`<maintenance-supporter-card-editor></maintenance-supporter-card-editor>`);
    editor.setConfig({ type: "custom:maintenance-supporter-card", filter_users: "anna" });
    expect(editor._config.filter_users).to.deep.equal(["anna"]);
  });
});
