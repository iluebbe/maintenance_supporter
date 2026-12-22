/**
 * The second bug round of 2026-12-22 (round 12), the panel, the cards and the
 * dialogs. F1 and F2 have their cases in bug-audit-2026-12-22-dialogs.test.ts,
 * J7 in panel-deeplink.test.ts, the backend side in
 * tests/test_bug_audit_2026_12_22_r12.py.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { LitElement, render } from "lit";
import "../components/battery-fleet-section.js";
import "../components/budget-section-card.js";
import "../components/camera-capture.js";
import "../components/complete-dialog.js";
import "../components/group-dialog.js";
import "../components/groups-section-card.js";
import "../components/history-photo.js";
import "../components/object-history-section.js";
import "../components/object-quick-actions-dialog.js";
import "../components/part-order-dialog.js";
import "../components/parts-section.js";
import "../components/task-quick-actions-dialog.js";
import "../components/vacation-section-card.js";
import "../maintenance-calendar-card.js";
import "../maintenance-card.js";
import "../maintenance-dashboard-strategy.js";
import { CARD_REFRESH_MS, CARD_RETRY_MS, CardRefresh } from "../helpers/card-refresh.js";
import { HASS_STATES_REDRAW_MS, StatesRedrawGate } from "../helpers/hass-changes.js";
import { failedOutcome, failedOutcomeText } from "../helpers/result-check.js";
import { buildTaskWorksheetHtml, type WorksheetLabels } from "../helpers/worksheet.js";
import { printTaskWorksheet, type PrintHost } from "../panel/print.js";
import { miniSeriesKey } from "../helpers/trigger-entities.js";
import { computeTrend } from "../renderers/progress.js";
import { renderCompletionActionsSection, type CompletionActionsHost } from "../task-dialog/completion-actions.js";
import { t } from "../styles.js";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";
import { createMockHass, type CreateMockHassOptions, type SentMessage, type WsHandler } from "./_test-utils.js";

type Priv = HTMLElement & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function deferred<T = unknown>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function hassOf(handlers: Record<string, WsHandler>, opts: CreateMockHassOptions = {}) {
  const mock = createMockHass({ handlers, ...opts });
  (mock.hass as unknown as Record<string, unknown>).user = { id: "u1", is_admin: true };
  return mock;
}

/** `Date.now` moved on by `ms` while `run` runs. */
async function later<T>(ms: number, run: () => Promise<T>): Promise<T> {
  const real = Date.now;
  Date.now = () => real.call(Date) + ms;
  try {
    return await run();
  } finally {
    Date.now = real;
  }
}

const of = (sent: SentMessage[], type: string) => sent.filter((m) => m.type === `maintenance_supporter/${type}`);

// ── F: the newest functions ───────────────────────────────────────────────

describe("round 12, F2: a failure of an earlier day than the follow-up's last completion", () => {
  const TEST = { id: "test", name: "Test", ask_result: true, on_fail: { due: "rep", pause: [], pause_self: true } };
  it("says that nothing follows, as the server leaves the follow-up alone", () => {
    const outcome = failedOutcome(TEST as never, [TEST, { id: "rep", name: "Replace", last_performed: "2026-12-10T08:00:00" }] as never)!;
    expect(failedOutcomeText(outcome, "en", "2026-12-09")).to.contain("cannot become due");
    for (const day of ["2026-12-10", "2026-12-11", undefined]) expect(failedOutcomeText(outcome, "en", day)).to.contain("due at once");
  });
});

describe("round 12, F7: another completion service", () => {
  it("that describes no fields sends none of the one before", async () => {
    const host = {
      hass: { services: { light: { turn_on: { fields: { brightness: {} } } }, script: { hello: {} } }, language: "en" },
      _lang: "en", completionActionsEnabled: true, _actionService: "light.turn_on", _actionTarget: null, _actionData: { brightness: 80 }, _actionDataJson: "",
      requestUpdate: () => undefined,
    } as unknown as CompletionActionsHost & { _actionData: object; _actionService: string };
    const box = document.createElement("div");
    render(renderCompletionActionsSection(host, "en"), box);
    const picker = box.querySelector("ha-service-picker")!;
    const pick = (value: string) => picker.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
    pick("light.turn_on");
    expect(host._actionData, "the same one again").to.deep.equal({ brightness: 80 });
    pick("script.hello");
    expect(host._actionData).to.deep.equal({});
  });
});

// ── H: the task's page and the list ───────────────────────────────────────

describe("round 12, H7 and H8", () => {
  it("a task that is OK has no amber day count", async () => {
    resetTaskSeq();
    const weekly = task({ status: "ok", days_until_due: 6, interval_days: 7, warning_days: 7 });
    const { el } = await mountPanel([obj("e1", [weekly, task({ status: "due_soon", days_until_due: 2 })])]);
    await tick(40);
    const amber = async (id: string) => {
      (el as unknown as Priv)._showTask("e1", id);
      await tick(40);
      return sr(el).querySelectorAll(".kpi-card.warning").length;
    };
    expect(await amber("t1")).to.equal(0);
    expect(await amber("t2")).to.equal(1);
  });

  it("between two limits the nearer one is what the value heads for", () => {
    const row = (now: number) => ({ trigger_config: { type: "threshold", entity_id: "sensor.p", trigger_below: 1, trigger_above: 2 }, trigger_current_value: now, history: [] });
    const key = miniSeriesKey("sensor.p", false);
    const falling = new Map([[key, [{ ts: 1, val: 1.5 }, { ts: 2, val: 1.3 }, { ts: 3, val: 1.05 }]]]);
    expect(computeTrend(row(1.05) as never, falling as never)).to.equal("approaching");
    const rising = new Map([[key, [{ ts: 1, val: 1.5 }, { ts: 2, val: 1.7 }, { ts: 3, val: 1.95 }]]]);
    expect(computeTrend(row(1.95) as never, rising as never)).to.equal("approaching");
  });
});

// ── K1: out of the page ───────────────────────────────────────────────────

class GateProbe extends LitElement {
  static properties = { hass: { attribute: false } };
  declare hass: object;
  draws = 0;
  told = 0;
  private readonly _gate = new StatesRedrawGate(this);
  protected shouldUpdate(changed: Map<string, unknown>): boolean { return !this._gate.hold(changed); }
  willUpdate(changed: Map<string, unknown>): void { this._gate.release(changed); }
  updated(changed: Map<string, unknown>): void { this.draws++; if (changed.has("hass") && this.isConnected) this.told++; }
  render() { return html`x`; }
}
customElements.define("ms-gate-probe-r12", GateProbe);

describe("round 12, K1: taken out of the page", () => {
  const base = { language: "en", connection: {}, states: { a: 1 } };

  it("a held change draws nothing and is told on the way back", async () => {
    const el = await fixture<GateProbe>(html`<ms-gate-probe-r12 .hass=${base}></ms-gate-probe-r12>`);
    const before = [el.draws, el.told];
    el.hass = { ...base, states: { a: 2 } };
    await tick();
    expect([el.draws, el.told], "held: only states changed").to.deep.equal(before);
    const parent = el.parentElement!;
    el.remove();
    await tick(HASS_STATES_REDRAW_MS + 150);
    expect(el.draws, "nobody looks at it").to.equal(before[0]);
    parent.append(el);
    await el.updateComplete;
    expect([el.draws, el.told]).to.deep.equal([before[0] + 1, before[1] + 1]);
  });

  it("the card follows nothing while it is away, and again once it is back", async () => {
    const mock = hassOf({ "maintenance_supporter/objects": () => ({ objects: [] }) });
    const el = await fixture<Priv>(html`<maintenance-supporter-card></maintenance-supporter-card>`);
    el.setConfig({ type: "custom:maintenance-supporter-card" });
    el.hass = mock.hass;
    await tick(40);
    expect(el._follow.started).to.equal(true);
    const parent = el.parentElement!;
    el.remove();
    el.hass = { ...mock.hass, language: "de" };
    await tick(40);
    expect(el._follow.started).to.equal(false);
    parent.append(el);
    await tick(40);
    expect(el._follow.started).to.equal(true);
  });
});

// ── K2, K3: an answer that comes late ─────────────────────────────────────

describe("round 12, K2: a late answer and the dialog opened since", () => {
  const TASKS = [task({ id: "a", name: "A" }), task({ id: "b", name: "B" })];
  const OBJECT = { entry_id: "e1", object: { name: "Pump" }, tasks: TASKS, parts: [] };

  for (const refused of [false, true]) {
    it(`the task's quick actions (${refused ? "refused" : "done"})`, async () => {
      const answer = deferred();
      const { hass, sent } = hassOf({ "maintenance_supporter/object": () => OBJECT, "maintenance_supporter/task/skip": () => answer.promise });
      const el = await fixture<Priv>(html`<maintenance-task-quick-actions-dialog .hass=${hass}></maintenance-task-quick-actions-dialog>`);
      const fired: unknown[] = [];
      el.addEventListener("task-action-fired", (e) => fired.push((e as CustomEvent).detail));
      await el.openFor("e1", "a");
      const skipping = el._onSkipConfirm();
      el.close();
      await el.openFor("e1", "b");
      if (refused) answer.reject({ code: "x", message: "no" });
      else answer.resolve({});
      await skipping;
      await el.updateComplete;
      expect(of(sent, "task/skip")[0].task_id).to.equal("a");
      expect(fired).to.deep.equal(refused ? [] : [{ entry_id: "e1", task_id: "a", action: "skip" }]);
      expect([el._taskId, el._error, el._busy], "B's dialog stays as it is").to.deep.equal(["b", "", false]);
      expect(el._task?.name).to.equal("B");
    });
  }

  it("the question for an order", async () => {
    const answer = deferred();
    const { hass, sent } = hassOf({ "maintenance_supporter/part/order": () => answer.promise });
    const el = await fixture<Priv>(html`<maintenance-part-order-dialog .hass=${hass}></maintenance-part-order-dialog>`);
    const part = (id: string) => ({ id, name: id, restock_quantity: 1, stock: 0, on_order: null });
    void el.ask({ lang: "en", entryId: "e1", part: part("one") });
    await tick();
    const recording = el._record({ amount: 1, date: "" });
    void el.ask({ lang: "en", entryId: "e1", part: part("two") });
    await tick();
    const second = el._question;
    answer.resolve({});
    await recording;
    expect(of(sent, "part/order").length).to.equal(1);
    expect(el._question === second && second !== null, "the second question is still asked").to.equal(true);
  });

  it("a group", async () => {
    const answer = deferred();
    const { hass } = hassOf({ "maintenance_supporter/group/update": () => answer.promise });
    const el = await fixture<Priv>(html`<maintenance-group-dialog .hass=${hass} .objects=${[]}></maintenance-group-dialog>`);
    el.openEdit("g1", { name: "One", task_refs: [] });
    const saving = el._save();
    el._close();
    el.openEdit("g2", { name: "Two", task_refs: [] });
    expect(el._loading).to.equal(false);
    answer.resolve({});
    await saving;
    expect([el._open, el._name]).to.deep.equal([true, "Two"]);
  });

  it("a part's form", async () => {
    const answer = deferred();
    const { hass } = hassOf({ "maintenance_supporter/part/update": () => answer.promise });
    const parts = ["p1", "p2"].map((id) => ({ id, name: id, stock: 1, restock_quantity: 1 }));
    const el = await fixture<Priv>(html`<maintenance-parts-section .hass=${hass} .entryId=${"e1"} .parts=${parts} .canWrite=${true}></maintenance-parts-section>`);
    el._openEdit(parts[0]);
    const saving = el._save();
    el._openEdit(parts[1]);
    answer.resolve({});
    await saving;
    expect(el._editing?.id).to.equal("p2");
  });
});

describe("round 12, K3: Delete asks for the object it names", () => {
  it("and does nothing once another one is open", async () => {
    const slow = deferred();
    const objects: Record<string, object> = {
      e1: { entry_id: "e1", object: { name: "One" }, tasks: [] }, e2: { entry_id: "e2", object: { name: "Two" }, tasks: [] },
    };
    const { hass, sent } = hassOf({
      "maintenance_supporter/object": (m) => objects[m.entry_id as string],
      "maintenance_supporter/object/delete": () => ({}),
    }, { fallback: () => slow.promise } as CreateMockHassOptions);
    const el = await fixture<Priv>(html`<maintenance-object-quick-actions-dialog .hass=${hass}></maintenance-object-quick-actions-dialog>`);
    await el.openFor("e1");
    const deleting = el._onDelete();
    await tick();
    expect(el._busy, "a second tap waits").to.equal(true);
    await el.openFor("e2");
    expect(el._busy).to.equal(false);
    slow.resolve({});
    await tick(60);
    const question = document.querySelector<Priv>("maintenance-confirm-dialog[data-ms-lovelace-confirm]");
    expect(question?._open ?? false, "nobody is asked").to.equal(false);
    await deleting;
    expect(of(sent, "object/delete")).to.deep.equal([]);
    expect(el._entryId).to.equal("e2");
  });
});

// ── K4, K5: photos and the work sheet ─────────────────────────────────────

describe("round 12, K4: a photo whose address has run out", () => {
  it("is signed once more; one that is gone is not asked for again", async () => {
    // (a picture that does load: the failures are this test's own)
    let nth = 0;
    const { hass, sent } = hassOf({ "auth/sign_path": () => ({ path: `data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==#${++nth}` }) });
    const el = await fixture<Priv>(html`<maintenance-history-photo .hass=${hass} .docId=${"d1"}></maintenance-history-photo>`);
    const signed = () => sent.filter((m) => m.type === "auth/sign_path").length;
    await tick();
    await el.updateComplete;
    expect(signed()).to.equal(1);
    el._onImageError();
    await tick();
    expect([signed(), el._failed]).to.deep.equal([2, false]);
    el._onImageError();
    await tick();
    expect([signed(), el._failed], "failed again at once").to.deep.equal([2, true]);
  });
});

describe("round 12, K5: the work sheet of a task with a cycle", () => {
  const PHASED = {
    checklist: ["the task's own"], consumes_parts: [{ part_id: "p1", quantity: 1 }],
    phases: { disks: { name: "Disks", checklist: ["take the disks out"], consumes_parts: [{ part_id: "p2", quantity: 2 }] }, blades: { name: "Blades" } },
    phase_sequence: ["blades", "disks"], phase_cursor: 1,
  };

  it("has the step that is due, its checklist and its parts", async () => {
    resetTaskSeq();
    const { hass } = hassOf({ "maintenance_supporter/qr/generate": () => ({}), "maintenance_supporter/documents/list": () => ({ documents: [] }) });
    const o = { ...obj("e1", [task(PHASED)]), parts: [{ id: "p1", name: "Filter" }, { id: "p2", name: "Disk set" }] };
    const host = { hass, _lang: "en", _actionLoading: false, _currencySymbol: "€", _objects: [o], _getObject: () => o } as unknown as PrintHost;
    let page = "";
    const tab = { document: { write: (x: string) => { page += x; }, open: () => undefined, close: () => undefined }, location: {}, close: () => undefined, opener: null };
    const [open, make] = [window.open, URL.createObjectURL];
    let blob: Blob | null = null;
    window.open = (() => tab) as unknown as typeof window.open;
    URL.createObjectURL = (b: Blob | MediaSource) => { blob = b as Blob; return make.call(URL, b); };
    try {
      await printTaskWorksheet(host, "e1", "t1");
      await tick(40);
    } finally {
      window.open = open;
      URL.createObjectURL = make;
    }
    page += blob ? await (blob as Blob).text() : "";
    expect(page).to.contain("2/2 · Disks");
    expect(page).to.contain("take the disks out").and.to.not.contain("the task&#39;s own");
    expect(page).to.not.contain("the task's own");
    expect(page).to.contain("Disk set").and.to.not.contain("Filter");
  });

  it("a plain task's sheet is as it was", () => {
    const labels = new Proxy({}, { get: (_t, key) => (String(key).endsWith("Label") ? (x: string) => x : String(key)) }) as WorksheetLabels;
    const page = buildTaskWorksheetHtml(task({ checklist: ["one"] }) as never, "Pump", labels, (x) => x, () => "", null, null, null, "2026-12-22", []);
    expect(page).to.contain("one").and.to.not.contain(">phase<");
  });
});

// ── K6: cards that stay open ──────────────────────────────────────────────

describe("round 12, K6: a card asks again", () => {
  it("after a minute, sooner after a failure, not under somebody's hands", async () => {
    let answer = false;
    let busy = false;
    let asked = 0;
    const refresh = new CardRefresh(async () => { asked++; return answer; }, () => busy);
    refresh.sync();
    refresh.sync();
    await tick();
    expect(asked, "one at a time").to.equal(1);
    refresh.sync();
    expect(asked, "not at once").to.equal(1);
    answer = true;
    await later(CARD_RETRY_MS + 1000, async () => { refresh.sync(); await tick(); expect(asked).to.equal(2); });
    await later(2 * CARD_RETRY_MS + 2000, async () => { refresh.sync(); expect(asked, "it worked: a minute").to.equal(2); });
    busy = true;
    await later(CARD_REFRESH_MS * 3, async () => { refresh.sync(); expect(asked).to.equal(2); busy = false; refresh.sync(); expect(asked).to.equal(3); });
  });

  const FLEET = { available: true, configured: true, task_ok: true, total: 1, low: [], soon: [], all: [], needs_now: {}, needs_soon: {}, types: ["AA"], excluded: [] };
  const CARDS: Array<[string, string, object, object, (el: Priv) => string]> = [
    ["maintenance-budget-section-card", "budget_status", { monthly_budget: 10, monthly_spent: 1, yearly_budget: 0, yearly_spent: 0, currency_symbol: "€" }, { monthly_budget: 10, monthly_spent: 7, yearly_budget: 0, yearly_spent: 0, currency_symbol: "€" }, (el) => String(el._status?.monthly_spent)],
    ["maintenance-vacation-section-card", "vacation/state", { enabled: false, buffer_days: 3 }, { enabled: true, buffer_days: 3 }, (el) => String(el._state?.enabled)],
    ["maintenance-groups-section-card", "groups", { groups: {} }, { groups: { g: { name: "G", task_refs: [] } } }, (el) => Object.keys(el._groups).join()],
    ["maintenance-battery-fleet-section", "battery_fleet/overview", FLEET, { ...FLEET, total: 7 }, (el) => String((el._ov as { total: number } | null)?.total)],
  ];
  for (const [tag, type, first, second, read] of CARDS) {
    it(`${tag}: a first request that failed is not the last, and a change arrives`, async () => {
      let answer: object | null = null;
      const { hass } = hassOf({ [`maintenance_supporter/${type}`]: () => { if (!answer) throw { code: "x", message: "starting up" }; return answer; } });
      const el = document.createElement(tag) as Priv;
      const again = async () => { el.hass = { ...hass, language: "en", stamp: Math.random() }; await tick(40); };
      const box = await fixture<HTMLElement>(html`<div></div>`);
      el.hass = hass;
      box.append(el);
      await tick(40);
      expect(el.shadowRoot!.textContent, "the reason is on the card").to.contain("starting up");
      answer = first;
      await later(CARD_RETRY_MS + 1000, again);
      expect(el.shadowRoot!.textContent).to.not.contain("starting up");
      const before = read(el);
      answer = second;
      await later(CARD_REFRESH_MS + CARD_RETRY_MS + 5000, again);
      expect(read(el)).to.not.equal(before);
    });
  }

  it("what somebody types is not read over", async () => {
    let state = { enabled: false, buffer_days: 3, start: "2026-08-01", end: "2026-08-14" };
    const { hass } = hassOf({ "maintenance_supporter/vacation/state": () => state });
    const el = await fixture<Priv>(html`<maintenance-vacation-section-card .hass=${hass}></maintenance-vacation-section-card>`);
    await tick();
    el._localStart = "2026-09-01";
    el._dirty = true;
    state = { ...state, start: "2026-08-02" };
    await el._load(true);
    expect(el._localStart).to.equal("2026-09-01");
  });
});

// ── K7 to K13 ─────────────────────────────────────────────────────────────

describe("round 12, K7 to K13", () => {
  it("K7: a section for an area and some objects has both", async () => {
    const strategy = customElements.get("ll-strategy-section-maintenance-supporter-section") as unknown as { generate(config: object, hass: object): Promise<{ cards: unknown }> };
    const made = await strategy.generate({ type: "x", area_id: "kitchen", filter_objects: ["e1"] }, {});
    const card = (made.cards as Array<Record<string, unknown>>).find((c) => c.type === "custom:maintenance-supporter-card")!;
    expect([card.filter_areas, card.filter_objects]).to.deep.equal([["kitchen"], ["e1"]]);
  });

  it("K9: the calendar card's editor names a user written by hand", async () => {
    const { hass } = hassOf({}, { states: { "person.anna": { entity_id: "person.anna", state: "home", attributes: { user_id: "u7", friendly_name: "Anna" } } } } as never);
    const el = await fixture<Priv>(html`<maintenance-supporter-calendar-card-editor .hass=${hass}></maintenance-supporter-calendar-card-editor>`);
    const shown = async (user: string) => {
      el.setConfig({ type: "custom:maintenance-supporter-calendar-card", user_filter: user });
      await tick();
      const select = [...el.shadowRoot!.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "current_user"))!;
      return select.selectedOptions[0].textContent!.trim();
    };
    expect(await shown("u7")).to.equal("Anna");
    expect(await shown("nobody")).to.equal(t("bulk_assign_one", "en"));
    expect(await shown("current_user")).to.equal(t("cal_editor_my_tasks", "en"));
  });

  it("K10: a document linked or removed later is seen, a failed request is asked again", async () => {
    let count = 1;
    let fail = true;
    const { hass, sent } = hassOf({
      "maintenance_supporter/objects": () => ({ objects: [obj("e1", [task({ id: "t", document_count: count })])] }),
      "maintenance_supporter/documents/list": () => { if (fail) throw { code: "x", message: "no" }; return { documents: [{ id: "d", title: "Manual", kind: "file", task_ids: ["t"] }] }; },
    });
    const el = await fixture<Priv>(html`<maintenance-supporter-card></maintenance-supporter-card>`);
    el.setConfig({ type: "custom:maintenance-supporter-card" });
    el.hass = hass;
    await tick(60);
    // (the one request for all; refused, each object is asked by itself, as
    // a server from before `entry_ids` needs it)
    const asked = () => of(sent, "documents/list").filter((m) => m.entry_ids).length;
    expect(asked()).to.equal(1);
    const show = async (n: number) => { count = n; el._objects = [obj("e1", [task({ id: "t", document_count: n })])]; await el._loadMissingDocuments(); await tick(); };
    await show(1);
    expect(asked(), "not at once").to.equal(1);
    fail = false;
    await later(61_000, () => show(1));
    expect(asked()).to.equal(2);
    await show(1);
    expect(asked(), "nothing new").to.equal(2);
    await show(2);
    expect(asked(), "one more").to.equal(3);
    await show(0);
    expect(asked(), "the last one gone").to.equal(4);
  });

  it("K11: a viewfinder taken out of the page is closed, and without a picture takes none", async () => {
    const el = await fixture<Priv>(html`<ms-camera-capture .lang=${"en"}></ms-camera-capture>`);
    el._open = true;
    el._stream = null;
    let captured = 0;
    el.addEventListener("photo-captured", () => { captured++; });
    await el.updateComplete;
    await el._shoot();
    expect([captured, el._busy]).to.deep.equal([0, false]);
    el.remove();
    expect(el._open).to.equal(false);
  });

  it("K12: the object's history stops filtering by a task that is gone", async () => {
    const { hass } = hassOf({ "maintenance_supporter/task/history": () => ({ history: [{ timestamp: "2026-03-10T09:00:00+00:00", type: "completed" }] }) });
    const tasks = [{ id: "a", name: "A", history: [] }, { id: "b", name: "B", history: [] }];
    const el = await fixture<Priv>(html`<maintenance-object-history-section .hass=${hass} .entryId=${"e1"} .object=${{ name: "Car" }} .tasks=${tasks}></maintenance-object-history-section>`);
    await waitUntil(() => el.shadowRoot!.querySelectorAll(".row").length === 2);
    el._filterTask = "a";
    await el.updateComplete;
    expect(el.shadowRoot!.querySelectorAll(".row").length).to.equal(1);
    el.tasks = [tasks[1]];
    await tick(40);
    expect(el._filterTask).to.equal("");
    expect(el.shadowRoot!.querySelectorAll(".row").length).to.equal(1);
  });

  it("K13: a planned vacation has its days written as everywhere", async () => {
    const { hass } = hassOf({ "maintenance_supporter/vacation/state": () => ({ enabled: true, is_active: false, start: "2030-08-01", end: "2030-08-14", buffer_days: 3 }) });
    (hass as unknown as Record<string, unknown>).user = { id: "u2", is_admin: false };
    const el = await fixture<Priv>(html`<maintenance-vacation-section-card .hass=${hass}></maintenance-vacation-section-card>`);
    await tick(40);
    expect(el.shadowRoot!.textContent).to.contain("2030");
    expect(el.shadowRoot!.textContent).to.not.contain("2030-08-01");
  });
});
