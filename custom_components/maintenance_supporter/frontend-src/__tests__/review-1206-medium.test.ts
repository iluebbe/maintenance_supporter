/**
 * Review 2026-12-06 (an outside review of v2.126.0, each finding verified):
 * the frontend's medium findings and two small ones.
 *
 * Toast  One imported object read "1 objects imported successfully."
 * M24    Settings, vacation: a date the server refused (an end before the
 *        start) stayed in its field, over the stored one.
 * L7b    Settings, QR codes: Generate could be pressed with nothing to print.
 * M23    The panel asked the full settings with every load, three scans of
 *        the whole home it throws away; it asks `lite` now, and a server from
 *        before `lite` the old way.
 * L7d    The expiry field's "month and year" read "03 / 2027" and full-width
 *        digits as the FIRST of the month.
 * M26.1  A task card whose saved view could not be read stayed unscoped until
 *        the page was loaded again.
 * M25    The task dialog: the "trigger and interval" dropdown of a dialog
 *        that stays open kept the pick made for the task before, and the
 *        people were asked on the connection the dialog first saw.
 * M28.2  State timeline: a mark's tooltip gave an alert's end as a time of
 *        day only, also when it ended days later.
 * M29.1  A due-date trigger's date was shown as an instant on this device's
 *        clock: a day off from Home Assistant's in another zone.
 * M29.2  Documents: opening an image that has no thumbnail did nothing when
 *        the signing failed (an unhandled rejection).
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import "../components/documents-section.js";
import "../components/ms-date-field.js";
import "../components/settings-view.js";
import "../components/state-timeline.js";
import "../components/task-dialog.js";
import "../maintenance-card.js";
import type { MaintenanceDocumentsSection } from "../components/documents-section";
import type { MsDateField } from "../components/ms-date-field";
import type { MaintenanceSettingsView } from "../components/settings-view";
import type { MaintenanceStateTimeline } from "../components/state-timeline";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import { parseTypedDate, tidyTypedDate } from "../helpers/date-parse.js";
import { addDaysIso, browserTimeZone, haToday, stampMs, ymdIn } from "../helpers/ha-time.js";
import { askSettingsLite, invalidateSettingsCache } from "../helpers/settings-cache.js";
import { alertRule, type RecordedState } from "../helpers/state-timeline.js";
import { renderTaskDetail, type TaskDetailContext } from "../renderers/task-detail.js";
import { formatDate, formatDateTime, formatTimeOfDay, setProfilePrefs } from "../styles.js";
import type { HomeAssistant, MaintenanceTask } from "../types";
import {
  createMockHass,
  DEFAULT_FEATURES,
  DEFAULT_SETTINGS_RESPONSE,
  pickDateField,
  type SentMessage,
  type WsHandler,
} from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, task as panelTask } from "./_panel-utils.js";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const MIN = 60_000;
const H = 60 * MIN;
const DAY = 24 * H;
const KIRITIMATI = "Pacific/Kiritimati"; // UTC+14, no DST
const GMT_MINUS_12 = "Etc/GMT+12"; // UTC-12 (POSIX sign), no DST

const SETTINGS = "maintenance_supporter/settings";
const asked = (sent: SentMessage[], type: string): SentMessage[] => sent.filter((m) => m.type === type);

beforeEach(() => {
  invalidateSettingsCache();
  resetTaskSeq();
  const host = window as unknown as Record<string, unknown>;
  delete host.__msObjectsFetch;
  delete host.__msStatisticsFetch;
  localStorage.removeItem("msp-objects-cache");
});

afterEach(() => {
  setProfilePrefs({ date_format: undefined, time_format: undefined, number_format: undefined, time_zone: undefined }, null, null);
});

async function settingsView(hass: unknown): Promise<MaintenanceSettingsView> {
  return fixture<MaintenanceSettingsView>(
    html`<maintenance-settings-view .hass=${hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>`,
  );
}

// ─── the import's toast ─────────────────────────────────────────────────

describe("the import's toast: one object is not \"1 objects\"", () => {
  const CSV = "object_name,task_name\nOther,Example Two";

  /** What the page says after an import that created `created` objects. */
  async function toastsAfter(created: number): Promise<string[]> {
    const reply = () => ({ created });
    const { hass } = createMockHass({
      handlers: { "maintenance_supporter/csv/import": reply, "maintenance_supporter/json/import": reply },
    });
    const el = await settingsView(hass);
    await tick(50);
    const priv = el as unknown as {
      _importCsv: string;
      _importCsvAction: () => Promise<void>;
      _showToast: (msg: string) => void;
    };
    const toasts: string[] = [];
    priv._showToast = (msg: string) => { toasts.push(msg); };
    priv._importCsv = CSV;
    await priv._importCsvAction();
    return toasts;
  }

  it("exactly one object reads in the singular", async () => {
    expect(await toastsAfter(1)).to.deep.equal(["1 object imported successfully."]);
  });

  it("several objects, and none, keep the counted plural", async () => {
    expect(await toastsAfter(2)).to.deep.equal(["2 objects imported successfully."]);
    expect(await toastsAfter(11), "no singular for a count that ends in 1").to.deep.equal(["11 objects imported successfully."]);
    expect(await toastsAfter(0)).to.deep.equal(["0 objects imported successfully."]);
  });
});

// ─── M24: a refused vacation date ───────────────────────────────────────

describe("M24: a vacation date the server refuses does not stay in its field", () => {
  const STORED = { ...DEFAULT_SETTINGS_RESPONSE.vacation, enabled: true, start: "2099-06-10", end: "2099-06-20" };
  const REFUSED = { code: "invalid_date", message: "The end is before the start" };
  const UPDATE = "maintenance_supporter/vacation/update";
  const STATE = "maintenance_supporter/vacation/state";
  type DateField = HTMLElement & { value: string; updateComplete: Promise<unknown> };

  /** The settings page with a stored vacation; every `vacation/update` is
   *  held until the test answers it. */
  async function vacation() {
    const writes: Array<{ msg: SentMessage; answer: (v: unknown) => void; refuse: () => void }> = [];
    const { hass, sent } = createMockHass({
      settingsResponse: { ...DEFAULT_SETTINGS_RESPONSE, vacation: STORED },
      handlers: {
        [UPDATE]: (msg) => new Promise((resolve, reject) => {
          writes.push({ msg, answer: resolve, refuse: () => reject(REFUSED) });
        }),
        [STATE]: () => STORED,
        "maintenance_supporter/vacation/preview": () => ({ rows: [], window_end: null }),
      },
    });
    const el = await settingsView(hass);
    const fields = (): DateField[] => [...el.shadowRoot!.querySelectorAll<DateField>(".vacation-section .vac-grid ms-date-field")];
    await waitUntil(() => fields().length === 2 && fields()[1].value === STORED.end, "the stored dates are drawn");
    const kept = el as unknown as { _vacStart: string; _vacEnd: string };
    /** The refusal was answered and the stored state read back and drawn. */
    const readBack = async (): Promise<void> => {
      await waitUntil(() => asked(sent, STATE).length === 1, "the stored state is read back");
      await tick();
      await el.updateComplete;
    };
    return { el, fields, writes, kept, readBack };
  }

  it("an end before the start: kept while the save runs, then the stored end shows again", async () => {
    const { el, fields, writes, kept, readBack } = await vacation();
    pickDateField(fields()[1], "2099-06-01");
    expect(kept._vacEnd, "kept at once, like the switch").to.equal("2099-06-01");
    await el.updateComplete;
    expect(fields()[1].value).to.equal("2099-06-01");
    expect(writes.map((w) => w.msg.end)).to.deep.equal(["2099-06-01"]);

    writes[0].refuse();
    await readBack();
    expect(kept._vacEnd).to.equal(STORED.end);
    expect(fields()[1].value, "the refused date is gone from the field").to.equal(STORED.end);
    expect(fields()[0].value, "the start was never touched").to.equal(STORED.start);
  });

  it("a start after the end: the stored start shows again", async () => {
    const { el, fields, writes, kept, readBack } = await vacation();
    pickDateField(fields()[0], "2099-07-01");
    expect(kept._vacStart, "kept at once").to.equal("2099-07-01");
    await el.updateComplete;
    expect(writes.map((w) => w.msg.start)).to.deep.equal(["2099-07-01"]);

    writes[0].refuse();
    await readBack();
    expect(kept._vacStart).to.equal(STORED.start);
    expect(fields()[0].value, "the refused date is gone from the field").to.equal(STORED.start);
  });

  it("a date the server takes stays", async () => {
    const { el, fields, writes, kept } = await vacation();
    pickDateField(fields()[1], "2099-06-25");
    writes[0].answer({ ...STORED, end: "2099-06-25", window_end: "2099-06-25" });
    await tick();
    await el.updateComplete;
    expect(kept._vacEnd).to.equal("2099-06-25");
    expect(fields()[1].value).to.equal("2099-06-25");
  });
});

// ─── L7b: nothing to print ──────────────────────────────────────────────

describe("L7b: the QR batch cannot be generated while its estimate is 0", () => {
  async function qrSection(objects: Array<{ entry_id: string; name: string; tasks: number }>) {
    const { hass, sent } = createMockHass({
      handlers: {
        "maintenance_supporter/objects": () => ({
          objects: objects.map((o) => ({
            entry_id: o.entry_id,
            object: { name: o.name },
            tasks: Array.from({ length: o.tasks }, (_, i) => ({ id: `${o.entry_id}_t${i}`, name: `Task ${i}` })),
          })),
        }),
      },
    });
    const el = await settingsView(hass);
    await waitUntil(() => el.shadowRoot!.querySelector(".qr-print-section button"), "the section is drawn");
    el.shadowRoot!.querySelector<HTMLButtonElement>(".qr-print-section button")!.click();
    await waitUntil(() => el.shadowRoot!.querySelector(".qr-filter-actions button"), "the objects are loaded");
    await el.updateComplete;
    const root = el.shadowRoot!;
    return {
      el,
      sent,
      generate: () => root.querySelector<HTMLButtonElement>(".qr-filter-actions button")!,
      estimate: () => root.querySelector(".qr-estimate strong")!.textContent!.trim(),
      objectBox: (i: number) => root.querySelectorAll<HTMLInputElement>(".qr-object-list input[type=checkbox]")[i],
    };
  }

  it("objects without a task: the estimate is 0 and the button is off", async () => {
    const { generate, estimate } = await qrSection([{ entry_id: "e1", name: "Shelf", tasks: 0 }]);
    expect(estimate()).to.equal("0");
    expect(generate().disabled, "nothing to generate").to.equal(true);
  });

  it("the button follows the ticked objects: off for the one without tasks, on again with the other", async () => {
    // Sorted by name: Pool Pump (3 tasks), then Shelf (none).
    const { el, generate, estimate, objectBox } = await qrSection([
      { entry_id: "e1", name: "Pool Pump", tasks: 3 },
      { entry_id: "e2", name: "Shelf", tasks: 0 },
    ]);
    expect(estimate()).to.equal("3");
    expect(generate().disabled, "three codes to print").to.equal(false);

    objectBox(0).click(); // Pool Pump off: only the shelf is left
    await el.updateComplete;
    expect(estimate()).to.equal("0");
    expect(generate().disabled, "an action is ticked, but there is no task to print it for").to.equal(true);

    objectBox(0).click();
    await el.updateComplete;
    expect(estimate()).to.equal("3");
    expect(generate().disabled).to.equal(false);
  });
});

// ─── M23: the panel's settings read ─────────────────────────────────────

describe("M23: the panel reads the settings without the Settings page's scans", () => {
  const OLD_SERVER = { code: "invalid_format", message: "extra keys not allowed @ data['lite']" };
  const LOADING = { code: "unknown_command", message: "Unknown command." };
  type Panel = { _loadIncomplete: boolean; _defaultWarningDays: number };
  const withWarningDays = (days: number) => ({
    ...DEFAULT_SETTINGS_RESPONSE,
    general: { ...DEFAULT_SETTINGS_RESPONSE.general, default_warning_days: days },
  });

  /** A connection that answers the settings with `answer`. */
  function connection(answer: (msg: SentMessage) => unknown) {
    const sent: SentMessage[] = [];
    const hass = {
      connection: {
        sendMessagePromise: async (msg: SentMessage) => {
          sent.push(msg);
          return answer(msg);
        },
      },
    } as unknown as HomeAssistant;
    return { hass, sent };
  }

  it("askSettingsLite asks with lite and hands the answer on", async () => {
    const { hass, sent } = connection(() => withWarningDays(11));
    const answer = await askSettingsLite(hass);
    expect(sent).to.deep.equal([{ type: SETTINGS, lite: true }]);
    expect(answer.general?.default_warning_days).to.equal(11);
  });

  it("askSettingsLite asks a server from before lite the old way", async () => {
    const { hass, sent } = connection((msg) => {
      if (msg.lite) throw OLD_SERVER;
      return withWarningDays(11);
    });
    const answer = await askSettingsLite(hass);
    expect(sent).to.deep.equal([{ type: SETTINGS, lite: true }, { type: SETTINGS }]);
    expect(answer.general?.default_warning_days).to.equal(11);
  });

  it("askSettingsLite keeps any other error an error, without a second request", async () => {
    const { hass, sent } = connection(() => { throw LOADING; });
    let caught: unknown = null;
    await askSettingsLite(hass).catch((err: unknown) => { caught = err; });
    expect(caught === LOADING, "the server's own error comes through").to.equal(true);
    expect(sent).to.deep.equal([{ type: SETTINGS, lite: true }]);
  });

  it("the panel's load asks lite, never the full read", async () => {
    const objects = [obj("e1", [panelTask()])];
    const { el, sent } = await mountPanel(objects, { [SETTINGS]: () => withWarningDays(11) });
    const panel = el as unknown as Panel;
    await waitUntil(() => panel._defaultWarningDays === 11, "the settings are in");
    const reads = asked(sent, SETTINGS);
    expect(reads.length, "the settings were read").to.be.at.least(1);
    expect(reads.filter((m) => m.lite !== true), "no read with the notify targets and battery scans").to.deep.equal([]);
    expect(panel._loadIncomplete).to.equal(false);
    el.remove();
  });

  it("the panel on a server from before lite: asked the old way, and the load is complete", async () => {
    const objects = [obj("e1", [panelTask()])];
    const { el, sent } = await mountPanel(objects, {
      [SETTINGS]: (msg) => {
        if (msg.lite) throw OLD_SERVER;
        return withWarningDays(11);
      },
    });
    const panel = el as unknown as Panel;
    await waitUntil(() => panel._defaultWarningDays === 11, "the settings of the old server are in");
    expect(asked(sent, SETTINGS).map((m) => m.lite === true), "lite first, then the plain read").to.deep.equal([true, false]);
    expect(panel._loadIncomplete).to.equal(false);
    el.remove();
  });

  it("the panel while the integration still loads: one request, and the load counts as incomplete", async () => {
    const objects = [obj("e1", [panelTask()])];
    const { el, sent } = await mountPanel(objects, { [SETTINGS]: () => { throw LOADING; } });
    const panel = el as unknown as Panel;
    await tick(30);
    expect(asked(sent, SETTINGS), "not asked again the old way").to.deep.equal([{ type: SETTINGS, lite: true }]);
    expect(panel._loadIncomplete, "to be read again once the server answers").to.equal(true);
    expect(panel._defaultWarningDays, "the default until then").to.equal(7);
    el.remove();
  });
});

// ─── L7d: month and year on a package ───────────────────────────────────

describe("L7d: month and year typed with spaces or full-width digits end the month", () => {
  async function typed(text: string, monthEnd: boolean): Promise<{ events: string[]; invalid: boolean }> {
    const events: string[] = [];
    const el = await fixture<MsDateField>(html`<ms-date-field compact kind="date" lang="en" ?month-end=${monthEnd} .value=${""}
      @value-changed=${(e: CustomEvent) => events.push(e.detail.value)}></ms-date-field>`);
    await el.updateComplete;
    const field = el.shadowRoot!.querySelector<HTMLInputElement>("input.typed")!;
    field.dispatchEvent(new Event("focus"));
    await el.updateComplete;
    field.value = text;
    field.dispatchEvent(new Event("input"));
    await el.updateComplete;
    field.dispatchEvent(new Event("blur"));
    await el.updateComplete;
    return { events, invalid: el.invalid };
  }

  const FULL_WIDTH = "０３／２０２７"; // "03/2027" in full-width characters

  it("tidyTypedDate is what every pattern reads: plain digits, no spaces around the separators", () => {
    expect(tidyTypedDate("03 / 2027")).to.equal("03/2027");
    expect(tidyTypedDate(FULL_WIDTH)).to.equal("03/2027");
    expect(tidyTypedDate("  15. 03. 2027.  ")).to.equal("15.03.2027");
    expect(tidyTypedDate("03.27")).to.equal("03.27");
  });

  it("an expiry field reads every spelling of March 2027 as its last day", async () => {
    for (const text of ["03 / 2027", "03/2027", "03.27", FULL_WIDTH, " 3 - 2027 "]) {
      const { events, invalid } = await typed(text, true);
      expect(events, `"${text}"`).to.deep.equal(["2027-03-31"]);
      expect(invalid, `"${text}" is a date`).to.equal(false);
    }
    // The leap day, typed with spaces.
    expect((await typed("02 / 2028", true)).events).to.deep.equal(["2028-02-29"]);
  });

  it("a field that is no expiry date reads them as the plain parser does: the first, or no date", async () => {
    for (const text of ["03 / 2027", "03/2027", FULL_WIDTH]) {
      expect(parseTypedDate(text, "en"), `"${text}" in the parser`).to.equal("2027-03-01");
      expect((await typed(text, false)).events, `"${text}" in the field`).to.deep.equal(["2027-03-01"]);
    }
    // A two-digit year is only a package's spelling.
    expect(parseTypedDate("03.27", "en")).to.equal(null);
    const short = await typed("03.27", false);
    expect(short.events).to.deep.equal([]);
    expect(short.invalid).to.equal(true);
  });
});

// ─── M26.1: a card whose saved view could not be read ───────────────────

describe("M26.1: a task card whose saved view could not be read asks again", () => {
  const VIEWS = "maintenance_supporter/views/list";
  const cardObjects = [{
    entry_id: "e5", object: { id: "o5", name: "Pump" },
    tasks: [
      { id: "t1", name: "Clean the filter", type: "cleaning", schedule_type: "time_based", interval_days: 30, warning_days: 7, status: "due_soon", days_until_due: 1, next_due: addDaysIso(haToday(), 1), labels: ["pool"], history: [], enabled: true },
      { id: "t2", name: "Oil the hinge", type: "custom", schedule_type: "time_based", interval_days: 30, warning_days: 7, status: "due_soon", days_until_due: 2, next_due: addDaysIso(haToday(), 2), labels: [], history: [], enabled: true },
    ],
  }];
  type Card = HTMLElement & {
    hass: unknown; updateComplete: Promise<unknown>; setConfig(c: Record<string, unknown>): void;
    _viewFilters: { label?: string | null } | null; _stats: unknown; _firstLoadDone: boolean; _loadIncomplete: boolean;
  };

  /** A card on a page whose objects and statistics answer; the saved views
   *  only while `views.up`. */
  async function card(config: Record<string, unknown>, views: { up: boolean }) {
    const { hass, sent, subscriptions } = createMockHass({
      handlers: {
        "maintenance_supporter/objects": () => ({ objects: cardObjects }),
        "maintenance_supporter/statistics": () => ({ budget: { currency_symbol: "CHF" } }),
        [VIEWS]: () => {
          if (!views.up) throw { code: "unknown_error", message: "Unknown error" };
          return { views: [{ id: "v1", name: "Pool", filters: { status: "", user_id: null, label: "pool", archived: false, sort_mode: "", group_by: "" } }] };
        },
      },
    });
    const host = await fixture<HTMLElement>(html`<div></div>`);
    const el = host.appendChild(document.createElement("maintenance-supporter-card")) as Card;
    el.setConfig({ type: "custom:maintenance-supporter-card", show_assignee: false, ...config });
    el.hass = { ...hass, states: {}, user: { id: "u1", is_admin: true } };
    const subs = () => subscriptions.filter((x) => x.msg.type === "maintenance_supporter/subscribe");
    await waitUntil(() => subs().length === 1, "subscribed");
    await waitUntil(() => el._firstLoadDone, "the first load is over", { timeout: 3000 });
    await el.updateComplete;
    const text = (): string => el.shadowRoot!.textContent!;
    return { el, sent, list: () => subs()[0].push({ objects: cardObjects }), text };
  }

  it("the view failed alone: the load counts as incomplete, and the next list reads the view", async () => {
    const views = { up: false };
    const { el, sent, list, text } = await card({ view_id: "v1" }, views);
    expect(el._stats !== null, "the statistics did arrive").to.equal(true);
    expect(text().includes("Clean the filter") && text().includes("Oil the hinge"), "the objects did arrive, unscoped").to.equal(true);
    expect(el._loadIncomplete, "the view is still owed").to.equal(true);

    views.up = true;
    list();
    await waitUntil(() => el._viewFilters?.label === "pool", "the saved view is read again");
    await waitUntil(() => !el._loadIncomplete, "and the load is complete");
    await el.updateComplete;
    expect(text().includes("Clean the filter"), "the view's task").to.equal(true);
    expect(text().includes("Oil the hinge"), "a task outside the view's scope").to.equal(false);

    // Complete now: the next list asks for nothing.
    await tick(30);
    const settled = asked(sent, VIEWS).length;
    list();
    await tick(30);
    expect(asked(sent, VIEWS).length).to.equal(settled);
    el.remove();
  });

  it("a view that still cannot be read is owed after the repeated load too", async () => {
    const views = { up: false };
    const { el, sent, list } = await card({ view_id: "v1" }, views);
    const before = asked(sent, VIEWS).length;
    list();
    await waitUntil(() => asked(sent, VIEWS).length > before, "the view is asked again");
    await tick(30);
    expect(el._loadIncomplete).to.equal(true);
    el.remove();
  });

  it("a card without a saved view owes nothing, whatever the views answer", async () => {
    const { el, sent } = await card({}, { up: false });
    expect(el._loadIncomplete).to.equal(false);
    expect(asked(sent, VIEWS).length, "no view to ask for").to.equal(0);
    el.remove();
  });

  it("a view that was read leaves the load complete", async () => {
    const { el, text } = await card({ view_id: "v1" }, { up: true });
    expect(el._viewFilters?.label).to.equal("pool");
    expect(el._loadIncomplete).to.equal(false);
    expect(text().includes("Oil the hinge")).to.equal(false);
    el.remove();
  });
});

// ─── M25: the task dialog ───────────────────────────────────────────────

describe("M25: the task dialog's combinator dropdown and its people follow the dialog's state", () => {
  const COMBINATOR = 'select[aria-label="Combine trigger and interval"]';
  const sensorTask = (id: string, combinator: "any" | "all") => ({
    id, name: `Task ${id}`, type: "custom", schedule_type: "sensor_based", interval_days: 30, warning_days: 7, enabled: true,
    trigger_config: {
      type: "threshold", entity_id: "sensor.dust", entity_ids: ["sensor.dust"], trigger_above: 80,
      ...(combinator === "all" ? { trigger_combinator: "all" } : {}),
    },
  }) as unknown as MaintenanceTask;
  type DialogState = { _triggerCombinator: "any" | "all" };

  async function dialog(hass: unknown): Promise<MaintenanceTaskDialog> {
    const el = await fixture<MaintenanceTaskDialog>(html`<maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>`);
    await el.updateComplete;
    return el;
  }
  const combinator = (el: MaintenanceTaskDialog): HTMLSelectElement | null => el.shadowRoot!.querySelector<HTMLSelectElement>(COMBINATOR);
  /** The dropdown is in the trigger's section, which a click on its row opens. */
  const triggerRow = (el: MaintenanceTaskDialog): HTMLElement => el.shadowRoot!.querySelector<HTMLElement>('.rule-row[data-row="trigger"] .rule-main')!;

  it("a series: the pick made for one task does not stay on the next task's dropdown", async () => {
    const { hass } = createMockHass();
    const el = await dialog(hass);
    await el.openEditSeries([
      { entryId: "e1", task: sensorTask("a", "any") },
      { entryId: "e1", task: sensorTask("b", "any") },
      { entryId: "e1", task: sensorTask("c", "all") },
    ]);
    expect(combinator(el) === null, "a task opens on its rows, no section open").to.equal(true);
    triggerRow(el).click();
    await waitUntil(() => combinator(el), "the first task's trigger is drawn");
    await tick();
    const select = combinator(el)!;
    expect(select.value).to.equal("any");

    // Picked by hand for the first task.
    select.value = "all";
    select.dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect((el as unknown as DialogState)._triggerCombinator).to.equal("all");

    // Skipped: the dialog stays open and moves on to the second task. A
    // task closes the open section, so the dropdown is normally drawn anew;
    // with the row opened again before the dialog has drawn, it stays
    // mounted, which is where the pick stayed.
    el.shadowRoot!.querySelector<HTMLElement>(".series-skip")!.click();
    triggerRow(el).click();
    await waitUntil(() => (el as unknown as DialogState)._triggerCombinator === "any", "the second task is loaded");
    await tick();
    await el.updateComplete;
    expect(combinator(el) === select, "the same dropdown, still mounted").to.equal(true);
    expect(select.value, "the second task's own rule, not the pick before").to.equal("any");

    // And on to a task stored with the other rule, the way a hand gets
    // there: the task opens on its rows, and its section is opened then.
    el.shadowRoot!.querySelector<HTMLElement>(".series-skip")!.click();
    await waitUntil(() => (el as unknown as DialogState)._triggerCombinator === "all", "the third task is loaded");
    await tick();
    await el.updateComplete;
    expect(combinator(el) === null, "the third task opens on its rows").to.equal(true);
    triggerRow(el).click();
    await waitUntil(() => combinator(el), "the third task's trigger is drawn");
    await tick();
    expect(combinator(el)!.value).to.equal("all");
  });

  it("the people are asked on today's connection, not on the one the dialog first saw", async () => {
    const USERS = "maintenance_supporter/users/list";
    const ANNA = { id: "u1", name: "Anna", is_admin: false };
    const BEN = { id: "u2", name: "Ben", is_admin: false };
    const first = { alive: true };
    const before = createMockHass({
      handlers: {
        [USERS]: () => {
          if (!first.alive) throw { code: "not_found", message: "Connection lost" };
          return { users: [ANNA] };
        },
      },
    });
    const el = await dialog(before.hass);
    const people = (): string[] => (el as unknown as { _availableUsers: Array<{ name: string }> })._availableUsers.map((u) => u.name);
    await el.openCreate("e1");
    expect(people()).to.deep.equal(["Anna"]);

    // Home Assistant restarted: a new connection, the old one answers
    // nothing any more, and the minute the list is kept for is over.
    first.alive = false;
    const after = createMockHass({ handlers: { [USERS]: () => ({ users: [ANNA, BEN] }) } });
    (el as unknown as { hass: unknown }).hass = after.hass;
    await el.updateComplete;
    (el as unknown as { _userService: { cacheTimestamp: number } })._userService.cacheTimestamp = 0;

    await el.openCreate("e1");
    expect(asked(after.sent, USERS).length, "asked where Home Assistant is now").to.equal(1);
    expect(asked(before.sent, USERS).length, "the old connection is left alone").to.equal(1);
    expect(people()).to.deep.equal(["Anna", "Ben"]);
  });
});

// ─── M28.2: an alert that ends on another day ───────────────────────────

describe("M28.2: a mark's tooltip says the day an alert ended when it is not the day it began", () => {
  const ROUTER = "update.router";
  const RULE = alertRule({ type: "state_change", trigger_from_state: "off", trigger_to_state: "on", trigger_target_changes: 1 })!;
  const st = (at: number, s: string): RecordedState => ({ s, lu: at / 1000 });
  const iso = (ms: number): string => new Date(ms).toISOString();
  /** A minute of this device's clock, `daysAgo` days back. */
  const local = (daysAgo: number, hour: number, minute: number): number => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    return d.getTime();
  };

  /** The tooltips of the overview's marks for these alerts. */
  async function tooltips(alerts: Array<[number, number]>): Promise<string[]> {
    const rows = [st(Date.now() - 20 * DAY, "off"), ...alerts.flatMap(([start, end]) => [st(start, "on"), st(end, "off")])];
    const hass = {
      language: "en",
      states: {},
      connection: { sendMessagePromise: async () => ({ [ROUTER]: rows }) },
    } as unknown as HomeAssistant;
    const el = await fixture<MaintenanceStateTimeline>(html`<maintenance-state-timeline style="width: 800px"
      .hass=${hass} .entityIds=${[ROUTER]} .rule=${RULE} .history=${[]} .rangeDays=${30} .lang=${"en"}></maintenance-state-timeline>`);
    await waitUntil(() => el.shadowRoot!.querySelector(".tl-lanes .tl-mark"), "the alerts are drawn");
    return [...el.shadowRoot!.querySelector(".tl-lanes")!.querySelectorAll<HTMLElement>(".tl-mark")].map((m) => m.title);
  }
  const begins = (titles: string[], text: string): boolean => titles.some((title) => title.startsWith(text));

  it("an alert of three days: date and time on both ends", async () => {
    const start = local(5, 22, 10);
    const end = local(2, 6, 40);
    const titles = await tooltips([[start, end]]);
    const want = `${formatDateTime(iso(start), "en")} – ${formatDateTime(iso(end), "en")} · `;
    expect(begins(titles, want), `"${want}" in ${JSON.stringify(titles)}`).to.equal(true);
  });

  it("an alert that ends on the day it began: its end is a time of day", async () => {
    const start = local(3, 12, 5);
    const end = local(3, 12, 50);
    const titles = await tooltips([[start, end]]);
    const want = `${formatDateTime(iso(start), "en")} – ${formatTimeOfDay(new Date(end), "en")} · `;
    expect(begins(titles, want), `"${want}" in ${JSON.stringify(titles)}`).to.equal(true);
  });

  it("the day is the one the times are shown in: Home Assistant's clock when the profile says so", async () => {
    // Two hours that cross midnight on Home Assistant's clock and none on
    // this device's.
    const here = browserTimeZone();
    const hour = Math.floor(Date.now() / H) * H;
    let zone = "";
    let start = 0;
    for (const z of [KIRITIMATI, GMT_MINUS_12]) {
      for (let back = 30; back < 30 + 48 && !zone; back++) {
        const at = hour - back * H;
        if (ymdIn(at, z) !== ymdIn(at + 2 * H, z) && ymdIn(at, here) === ymdIn(at + 2 * H, here)) {
          zone = z;
          start = at;
        }
      }
    }
    expect(zone !== "", "a zone whose midnight is not this device's").to.equal(true);
    setProfilePrefs({ time_zone: "server" }, null, zone);
    const end = start + 2 * H;
    const titles = await tooltips([[start, end]]);
    const want = `${formatDateTime(iso(start), "en")} – ${formatDateTime(iso(end), "en")} · `;
    expect(begins(titles, want), `"${want}" in ${JSON.stringify(titles)}`).to.equal(true);
  });
});

// ─── M29.1: the device's due date is a day of Home Assistant's calendar ─

describe("M29.1: a due-date trigger's date is the day where Home Assistant is", () => {
  const hosts: HTMLElement[] = [];
  afterEach(() => {
    while (hosts.length) hosts.pop()!.remove();
  });

  function context(): TaskDetailContext {
    const { hass } = createMockHass({ fallback: () => ({ documents: [] }) });
    return {
      lang: "en",
      hass: hass as TaskDetailContext["hass"],
      entryId: "entry1",
      taskId: "t1",
      objectName: "Pool Pump",
      objectDocUrl: null,
      objectManualDocs: [],
      openManualDoc: () => {},
      setPhaseCursor: () => {},
      moveTask: () => {},
      setChecklistItem: () => {},
      isOperator: false,
      actionLoading: false,
      moreMenuOpen: false,
      activeTab: "overview",
      features: { ...DEFAULT_FEATURES },
      currencySymbol: "€",
      collapsedSections: new Set(),
      costDurationToggle: "both",
      suggestionDismissed: false,
      sparkline: {
        lang: "en",
        detailStatsData: new Map(),
        hasStatsService: false,
        isCounterEntity: () => false,
        rangeDays: 30,
        setRangeDays: () => undefined,
        hideOutliers: false,
        setHideOutliers: () => undefined,
      },
      history: {
        lang: "en",
        hass: hass as TaskDetailContext["hass"],
        filter: null,
        search: "",
        currencySymbol: "€",
        setFilter: () => undefined,
        setSearch: () => undefined,
        openEdit: () => undefined,
      },
      getUserName: () => null,
      setActiveTab: () => undefined,
      toggleSection: () => undefined,
      setCostDurationToggle: () => undefined,
      showTaskView: () => undefined,
      showObject: () => undefined,
      toggleMoreMenu: () => undefined,
      closeMoreMenu: () => undefined,
      openEdit: () => undefined,
      openComplete: () => undefined,
      promptSkip: () => undefined,
      toggleArchive: () => undefined,
      togglePause: () => undefined,
      openQr: () => undefined,
      duplicateTask: () => undefined,
      promptReset: () => undefined,
      promptPostpone: () => undefined,
      snoozeTask: () => undefined,
      printWorksheet: () => undefined,
      deleteTask: () => undefined,
      applySuggestion: () => undefined,
      reanalyze: () => undefined,
      dismissSuggestion: () => undefined,
      openSeasonalOverrides: () => undefined,
    };
  }

  /** The "Next due" tile of a task its device makes due in `days` days. */
  function dueTile(days: number): { date: string; note: string } {
    const task = {
      id: "t1", name: "Change the filter", type: "cleaning", enabled: true, status: "ok",
      schedule_type: "sensor_based", interval_days: null, warning_days: 7,
      next_due: null, days_until_due: null, last_performed: null,
      times_performed: 0, total_cost: 0, average_duration: null,
      history: [], checklist: [], is_done: false, archived: false, trigger_active: false,
      trigger_config: { type: "due_date", entity_id: "sensor.filter_due", trigger_days_before: 3 },
      trigger_current_value: days,
    } as unknown as MaintenanceTask;
    const host = document.createElement("div");
    document.body.appendChild(host);
    hosts.push(host);
    render(renderTaskDetail(task, context()), host);
    const card = host.querySelector(".kpi-bar .kpi-card")!;
    return { date: card.querySelector(".kpi-value")!.textContent!.trim(), note: card.textContent! };
  }

  /** A zone whose calendar is not this device's. */
  const awayZone = (): string => (browserTimeZone() !== KIRITIMATI ? KIRITIMATI : GMT_MINUS_12);
  /** The same day ten minutes before and after `at`: not at a midnight. */
  const steady = (at: number, zone: string): boolean => ymdIn(at - 10 * MIN, zone) === ymdIn(at + 10 * MIN, zone);

  it("a device in another zone shows Home Assistant's day, not the instant on its own clock", () => {
    const zone = awayZone();
    const here = browserTimeZone();
    setProfilePrefs({ time_zone: "local" }, null, zone);
    // An instant a day or more ahead that is one day there and another here.
    const now = Date.now();
    let due = 0;
    for (let ahead = 30; ahead < 30 + 48 && !due; ahead++) {
      const at = now + ahead * H;
      if (ymdIn(at, zone) !== ymdIn(at, here) && steady(at, zone) && steady(at, here)) due = at;
    }
    expect(due > 0, "an hour the two calendars disagree on").to.equal(true);

    const tile = dueTile((due - now) / DAY);
    expect(tile.note).to.include("Reported by the sensor");
    expect(tile.date, "Home Assistant's day").to.equal(formatDate(ymdIn(due, zone), "en"));
    expect(tile.date === formatDate(ymdIn(due, here), "en"), "not this device's day").to.equal(false);
  });

  it("days rounded half a minute short of Home Assistant's midnight still name the day that begins", () => {
    const zone = awayZone();
    setProfilePrefs({ time_zone: "local" }, null, zone);
    const day = addDaysIso(haToday(), 3);
    const midnight = stampMs(`${day}T00:00:00`); // zone-less: Home Assistant's clock
    const tile = dueTile((midnight - 30_000 - Date.now()) / DAY);
    expect(tile.date).to.equal(formatDate(day, "en"));
  });

  it("the profile's own time zone does not move the day either", () => {
    const zone = awayZone();
    setProfilePrefs({ time_zone: "server" }, null, zone);
    const day = addDaysIso(haToday(), 2);
    const noon = stampMs(`${day}T12:00:00`);
    expect(dueTile((noon - Date.now()) / DAY).date).to.equal(formatDate(day, "en"));
  });
});

// ─── M29.2: an image that cannot be signed ──────────────────────────────

describe("M29.2: opening an image whose address cannot be signed says so", () => {
  const SIGN = "auth/sign_path";
  const IMG = {
    id: "img1", kind: "file", title: "Nameplate", filename: "p.jpg",
    mime: "image/jpeg", size: 100, tags: ["photo"], added_at: "2026-01-01T00:00:00",
  };
  const REFUSED = { code: "unauthorized", message: "Signing refused" };
  // An address the test page can load (a 1x1 GIF) and one it cannot.
  const SIGNED = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  const RAN_OUT = "/api/maintenance_supporter/document/img1?authSig=old";

  async function section(sign: WsHandler) {
    const { hass, sent } = createMockHass({
      handlers: {
        "maintenance_supporter/documents/list": () => ({ documents: [IMG] }),
        [SIGN]: sign,
      },
    });
    const el = await fixture<MaintenanceDocumentsSection>(html`
      <maintenance-documents-section .hass=${hass} .entryId=${"e1"} .canWrite=${false}></maintenance-documents-section>
    `);
    await waitUntil(() => el.shadowRoot!.querySelector(".doc-row"), "the list is drawn");
    await waitUntil(() => asked(sent, SIGN).length === 1, "the thumbnail was asked for");
    await tick();
    await el.updateComplete;
    const root = el.shadowRoot!;
    return {
      el,
      signs: () => asked(sent, SIGN).length,
      eye: () => root.querySelector<HTMLButtonElement>(".doc-row-actions button.icon-btn")!,
      hasThumb: () => root.querySelector("img.doc-thumb") !== null,
      lightbox: () => root.querySelector<HTMLImageElement>(".lightbox img.lightbox-img"),
      error: () => root.querySelector(".doc-msg.error")?.textContent?.trim() ?? "",
    };
  }

  /** Rejections nobody handled while `run` was at work. */
  async function unhandledDuring(run: () => Promise<void>): Promise<unknown[]> {
    const seen: unknown[] = [];
    const note = (e: PromiseRejectionEvent): void => {
      seen.push(e.reason);
      e.preventDefault();
    };
    window.addEventListener("unhandledrejection", note);
    try {
      await run();
      await tick(30);
    } finally {
      window.removeEventListener("unhandledrejection", note);
    }
    return seen;
  }

  it("no thumbnail and the signing fails: the reason is on the section's error line", async () => {
    const s = await section(() => { throw REFUSED; });
    expect(s.hasThumb(), "the thumbnail could not be signed either").to.equal(false);
    expect(s.error(), "a missing thumbnail is no error").to.equal("");

    const unhandled = await unhandledDuring(async () => {
      s.eye().click();
      await waitUntil(() => s.signs() === 2, "the click asks for the address");
      await tick(30);
      await s.el.updateComplete;
    });
    expect(s.error(), "the click says why nothing opened").to.include("Signing refused");
    expect(s.lightbox() === null, "nothing to show").to.equal(true);
    expect(unhandled.length, "no rejection left unhandled").to.equal(0);
  });

  it("no thumbnail and the signing works on the click: the lightbox opens with the signed address", async () => {
    let calls = 0;
    const s = await section(() => {
      if (++calls === 1) throw REFUSED;
      return { path: SIGNED };
    });
    expect(s.hasThumb()).to.equal(false);
    s.eye().click();
    await waitUntil(() => s.lightbox(), "the lightbox opens");
    expect(s.lightbox()!.getAttribute("src")).to.equal(SIGNED);
    expect(s.error()).to.equal("");
  });

  it("with a thumbnail the lightbox opens at once, without another request", async () => {
    const s = await section(() => ({ path: SIGNED }));
    await waitUntil(() => s.hasThumb(), "the thumbnail is drawn");
    expect(s.signs()).to.equal(1);
    s.eye().click();
    await waitUntil(() => s.lightbox(), "the lightbox opens");
    await tick(30);
    expect(s.lightbox()!.getAttribute("src")).to.equal(SIGNED);
    expect(s.signs(), "the thumbnail's address is used").to.equal(1);
  });

  it("a thumbnail whose address ran out is signed anew, and the lightbox shows the new one (follow-up T2)", async () => {
    let calls = 0;
    const s = await section(() => ({ path: ++calls === 1 ? RAN_OUT : SIGNED }));
    await waitUntil(() => s.signs() === 2, "the failed image asks for a new address");
    await waitUntil(() => s.el.shadowRoot!.querySelector("img.doc-thumb")?.getAttribute("src") === SIGNED, "the thumbnail has the new address");
    await tick(60);
    expect(s.signs(), "once per address").to.equal(2);
    s.eye().click();
    await waitUntil(() => s.lightbox(), "the lightbox opens");
    expect(s.lightbox()!.getAttribute("src")).to.equal(SIGNED);
  });

  it("an image in the lightbox whose address ran out is signed anew (follow-up T2)", async () => {
    let calls = 0;
    const s = await section(() => {
      calls += 1;
      if (calls === 1) throw REFUSED; // no thumbnail
      return { path: calls === 2 ? RAN_OUT : SIGNED };
    });
    expect(s.hasThumb()).to.equal(false);
    s.eye().click();
    await waitUntil(() => s.lightbox()?.getAttribute("src") === SIGNED, "the lightbox has the new address");
    expect(s.signs()).to.equal(3);
  });

  it("a file that is gone asks for one more address, then its row shows the icon (follow-up T2)", async () => {
    let calls = 0;
    const s = await section(() => ({ path: `${RAN_OUT}${++calls}` }));
    await waitUntil(() => s.signs() === 2, "one more address is asked for");
    await waitUntil(() => !s.hasThumb(), "the row falls back to the icon");
    await tick(80);
    expect(s.signs(), "no loop of requests").to.equal(2);
  });
});
