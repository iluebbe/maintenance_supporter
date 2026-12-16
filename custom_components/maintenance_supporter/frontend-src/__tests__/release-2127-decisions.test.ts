/**
 * What was decided before the 2.127.0 release (2026-12-16):
 *
 *  - One of something has its own wording ("1 Aufgaben fortgesetzt").
 *  - The delete question names the object; "Replace…" is a menu entry, the
 *    dialog's button says "Replace".
 *  - Postpone and Snooze stand below each other in the task menu: no
 *    language has one word for both.
 *  - "Or every 30 days" was the first row of a task's rules.
 *  - A part's unit reads in the profile's language in the forms too.
 *  - A date rule kept the 30 days a new task starts with, so an inspection
 *    of next March was due in a month.
 *  - A new task proposes the object that is open, not the first one.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../components/task-dialog.js";
import "../components/parts-section.js";
import "../components/ms-part-quick-form.js";
import "../components/ms-part-use.js";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import de from "../locales/de.json";
import { countText, setLocale, storedUnit, t, unitLabel } from "../styles";
import { renderNewMenu, type CreateMenuHost } from "../panel/create-menu";
import { createMockHass, type SentMessage } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

type Priv<T> = T & { updateComplete: Promise<unknown> } & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("release 2.127.0: wording", () => {
  // What holds for all 24 languages is checked in tests/test_release_2127_texts.py.
  before(() => setLocale("de", de as Record<string, string>));

  it("one has its own form", () => {
    expect(countText("bulk_resumed", "bulk_resumed_one", 1, "de")).to.equal("1 Aufgabe fortgesetzt");
    expect(countText("bulk_resumed", "bulk_resumed_one", 3, "de")).to.equal("3 Aufgaben fortgesetzt");
    expect(countText("beta_search_tasks", "beta_search_tasks_one", 1, "en", "count")).to.equal("Search 1 task");
    expect(countText("beta_search_tasks", "beta_search_tasks_one", 12, "en", "count")).to.equal("Search 12 tasks");
  });

  it("the safety interval's line can stand alone", () => {
    expect(t("beta_rules_safety_any", "en")).to.equal("At the latest every {interval}");
    expect(t("beta_rules_safety_any", "de")).to.equal("Spätestens alle {interval}");
  });
});

describe("release 2.127.0: bulk messages and the toolbar", () => {
  beforeEach(() => {
    resetTaskSeq();
    localStorage.clear();
    localStorage.setItem("msp-overview-tab", "dashboard");
  });
  afterEach(() => localStorage.clear());

  it("the search field of a home with one task", async () => {
    const { el } = await mountPanel([obj("e1", [task()])]);
    const input = () => sr(el).querySelector<HTMLInputElement>(".ms-search input")!;
    await waitUntil(() => !!input(), "toolbar");
    expect(input().placeholder).to.equal("Search 1 task");
    expect(input().getAttribute("aria-label")).to.equal("Search 1 task");
  });

  it("resuming one paused task", async () => {
    const one = task({ status: "paused", paused: true });
    const { el } = await mountPanel([obj("e1", [one, task()])], { "maintenance_supporter/task/resume": () => ({ success: true }) });
    const p = el as Priv<HTMLElement>;
    const said: string[] = [];
    p._showToast = (m: string) => { said.push(m); };
    p._bulk.mode = true;
    p._bulk.selected = new Set([`e1:${one.id}`]);
    const rows = [{ entry_id: "e1", task_id: one.id, status: "paused" }];
    p._bulk.resume(rows);
    await waitUntil(() => said.length > 0, "toast");
    expect(said[0]).to.equal("1 task resumed");
  });
});

describe("release 2.127.0: a part's unit in the forms", () => {
  before(() => setLocale("de", de as Record<string, string>));

  it("the household's 'pcs' reads in the language and is stored as it was", () => {
    expect(unitLabel("pcs", "de")).to.equal("Stk.");
    expect(storedUnit("Stk.", "de")).to.equal("pcs");
    expect(storedUnit(" ml ", "de")).to.equal("ml");
    expect(storedUnit("  ", "de")).to.equal(null);
    expect(storedUnit("pcs", "de")).to.equal("pcs");
  });

  it("beside the quantity of both forms", async () => {
    const quick = await fixture<Priv<HTMLElement>>(html`<ms-part-quick-form .lang=${"de"} .unit=${"pcs"} .label=${"Anzahl"}></ms-part-quick-form>`);
    expect(quick.shadowRoot!.querySelector(".unit")!.textContent).to.equal("Stk.");
    const { hass } = createMockHass({ language: "de" });
    const use = await fixture<Priv<HTMLElement>>(html`<ms-part-use form-only .hass=${hass as never} .entryId=${"e1"} .sparePart=${{ id: "p1", unit: "pcs" }}></ms-part-use>`);
    await use.updateComplete;
    expect(use.shadowRoot!.querySelector(".unit")!.textContent).to.equal("Stk.");
  });

  it("the part's own form shows the word and saves what was stored", async () => {
    const { hass, sent } = createMockHass({ language: "de", handlers: { "maintenance_supporter/part/update": () => ({ success: true }) } });
    const el = await fixture<Priv<HTMLElement>>(html`<maintenance-parts-section .hass=${hass as never} .entryId=${"e1"} .canWrite=${true}
      .parts=${[{ id: "p1", name: "Filter", unit: "pcs", stock: 2 }]}></maintenance-parts-section>`);
    await el.updateComplete;
    el._openEdit(el.parts[0]);
    await el.updateComplete;
    expect(el._editing.unit).to.equal("Stk.");
    await el._save();
    const save = (sent as SentMessage[]).find((m) => m.type === "maintenance_supporter/part/update")!;
    expect(save.unit).to.equal("pcs");
  });
});

describe("release 2.127.0: a new task", () => {
  async function dialog() {
    const { hass } = createMockHass();
    const el = await fixture<Priv<MaintenanceTaskDialog>>(html`<maintenance-task-dialog .hass=${hass as never}></maintenance-task-dialog>`);
    return el;
  }
  const HOME = [
    { entry_id: "e-zebra", object: { name: "Zebra crossing" } },
    { entry_id: "e-car", object: { name: "Car" } },
    { entry_id: "e-old", object: { name: "Boiler", archived: true } },
  ];

  it("a date rule starts without the 30 days of a new task", async () => {
    const el = await dialog();
    await el.openCreate("e1");
    expect(el._intervalDays).to.equal("30");
    el._applyChoice({ kind: "trigger", value: "due_date", effect: "replace", icon: "mdi:calendar" });
    expect(el._triggerType).to.equal("due_date");
    expect(el._intervalDays, "the date says when").to.equal("");
    // Any other rule keeps them as its safety interval, as before.
    await el.openCreate("e1");
    el._applyChoice({ kind: "trigger", value: "counter", effect: "replace", icon: "mdi:calendar" });
    expect(el._intervalDays).to.equal("30");
  });

  it("the same when the type is changed in the rule", async () => {
    const el = await dialog();
    await el.openCreate("e1");
    el._applyChoice({ kind: "trigger", value: "threshold", effect: "replace", icon: "mdi:calendar" });
    el._betaStep = "form";
    el._ruleSel = "trigger";
    el.requestUpdate();
    await el.updateComplete;
    await tick();
    const select = [...el.shadowRoot!.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "due_date"))!;
    select.value = "due_date";
    select.dispatchEvent(new Event("change"));
    expect(el._triggerType).to.equal("due_date");
    expect(el._intervalDays).to.equal("");
  });

  it("an interval somebody set stays, and so does a stored task's", async () => {
    const el = await dialog();
    await el.openCreate("e1");
    el._intervalDays = "730";
    el._applyChoice({ kind: "trigger", value: "due_date", effect: "replace", icon: "mdi:calendar" });
    expect(el._intervalDays).to.equal("730");
    await el.openEdit("e1", { id: "t1", name: "Inspection", type: "inspection", schedule_type: "time_based", interval_days: 30, interval_unit: "days", warning_days: 7 } as never);
    el._applyChoice({ kind: "trigger", value: "due_date", effect: "replace", icon: "mdi:calendar" });
    expect(el._intervalDays, "this task's own 30 days").to.equal("30");
  });

  it("proposes the open object, and the first one when there is none or it is archived", async () => {
    const el = await dialog();
    await el.openCreate("", HOME, "e-zebra");
    expect(el._entryId).to.equal("e-zebra");
    await el.openCreate("", HOME);
    expect(el._entryId).to.equal("e-car");
    await el.openCreate("", HOME, "e-old");
    expect(el._entryId).to.equal("e-car");
  });

  it("the Add menu hands over the object of the task that is open beside the list", async () => {
    const asked: unknown[][] = [];
    const host = {
      _objects: HOME, _selectedEntryId: "e-zebra", _newMenuOpen: true, _batteryFleetSetupAvailable: false,
      _ui: async () => ({ openCreate: (...args: unknown[]) => { asked.push(args); } }),
      _toggleNewMenu: () => undefined, _closeNewMenu: () => undefined,
    } as unknown as CreateMenuHost;
    const menu = await fixture<HTMLElement>(html`<div>${renderNewMenu(host, "en")}</div>`);
    // "New task" is the menu's first entry.
    menu.querySelector<HTMLElement>(".popup-menu-item")!.click();
    await tick();
    expect(asked).to.deep.equal([["", HOME, "e-zebra"]]);
  });
});
