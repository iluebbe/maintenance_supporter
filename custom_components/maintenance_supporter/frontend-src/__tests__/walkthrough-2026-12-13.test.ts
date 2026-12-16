/**
 * Found by playing further user journeys in a browser (2026-12-13):
 *
 *  - The reschedule prompt closed on an empty date without a word, and on a
 *    past one with only a toast, the date gone.
 *  - Bulk Complete also completed a task its sensor completes (no Complete
 *    in its row), and its toast had no Undo.
 *  - "Copy an existing task" listed archived tasks unmarked, between the
 *    live ones.
 *  - An archived object's page said nowhere that it is archived and offered
 *    "+ Task".
 *  - Vacation: a new start after the old end was refused; a preview without
 *    a task said nothing; its dates stood as 2026-12-13.
 *  - The open timeline tab went on showing the cycle before.
 *  - Home Assistant's menu ran past a phone's edge with a long item.
 *  - The card editor's entity filter was a label with nothing under it.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../components/confirm-dialog.js";
import "../components/settings-view.js";
import "../components/task-dialog.js";
import "../components/task-documents.js";
import "../components/task-trace-view.js";
import "../maintenance-card-editor.js";
import type { MaintenanceConfirmDialog, PromptResult } from "../components/confirm-dialog";
import type { MaintenanceSettingsView } from "../components/settings-view";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import type { MaintenanceTaskTrace } from "../components/task-trace-view";
import { taskRevision } from "../helpers/task-revision";
import { formatDate, haMenuStyles, sharedStyles, t } from "../styles";
import { DEFAULT_FEATURES, DEFAULT_SETTINGS_RESPONSE, captureToasts, createMockHass, pickDateField, type SentMessage } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

type PanelPriv = HTMLElement & {
  updateComplete: Promise<unknown>;
  _bulk: { mode: boolean; selected: Set<string> };
  _showObject(entryId: string, section?: string | null): void;
  _promptPostponeTask(entryId: string, taskId: string): Promise<void>;
};

const confirmButton = (dlg: Element) => dlg.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")[1];
const cancelButton = (dlg: Element) => dlg.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")[0];
const fieldError = (dlg: Element) => dlg.shadowRoot!.querySelector(".field-error")?.textContent?.trim() ?? null;
const isOpen = (dlg: Element) => !!dlg.shadowRoot!.querySelector("ha-dialog");

async function typeInto(dlg: Element & { updateComplete: Promise<unknown> }, value: string) {
  const input = dlg.shadowRoot!.querySelector<HTMLInputElement>(".field-input")!;
  input.value = value;
  input.dispatchEvent(new Event("input"));
  await dlg.updateComplete;
}

describe("browser walkthrough 2026-12-13", () => {
  beforeEach(() => {
    resetTaskSeq();
    localStorage.clear();
    localStorage.setItem("msp-overview-tab", "dashboard");
  });
  afterEach(() => localStorage.clear());

  describe("a prompt that checks its value", () => {
    async function mountPrompt(submit: (value: string) => Promise<string | null>) {
      const { hass } = createMockHass();
      const dlg = await fixture<MaintenanceConfirmDialog>(html`<maintenance-confirm-dialog .hass=${hass}></maintenance-confirm-dialog>`);
      let result: PromptResult | null = null;
      void dlg.prompt({ title: "Reschedule", message: "To which day?", inputLabel: "New due date", inputType: "date", submit }).then((r) => { result = r; });
      await dlg.updateComplete;
      return { dlg, result: () => result };
    }

    it("stays open with what is wrong under the field, and what was typed in it", async () => {
      const asked: string[] = [];
      const { dlg, result } = await mountPrompt(async (value) => {
        asked.push(value);
        return value === "2020-01-01" ? "That day is gone" : null;
      });
      await typeInto(dlg, "2020-01-01");
      confirmButton(dlg).click();
      await tick();
      await dlg.updateComplete;
      expect(asked).to.deep.equal(["2020-01-01"]);
      expect(isOpen(dlg), "still open").to.equal(true);
      expect(fieldError(dlg)).to.equal("That day is gone");
      const input = dlg.shadowRoot!.querySelector<HTMLInputElement>(".field-input")!;
      expect(input.value, "the date is still there").to.equal("2020-01-01");
      expect(input.getAttribute("aria-invalid")).to.equal("true");
      expect(dlg.shadowRoot!.querySelector(".field-error")!.getAttribute("role")).to.equal("alert");
      expect(result(), "not answered yet").to.equal(null);
    });

    it("typing takes the complaint away, and a value that passes closes it", async () => {
      const { dlg, result } = await mountPrompt(async (value) => (value === "2099-01-01" ? null : "No"));
      confirmButton(dlg).click();
      await tick();
      await dlg.updateComplete;
      expect(fieldError(dlg)).to.equal("No");
      await typeInto(dlg, "2099-01-01");
      expect(fieldError(dlg), "gone with the first keystroke").to.equal(null);
      confirmButton(dlg).click();
      await tick();
      await dlg.updateComplete;
      expect(isOpen(dlg)).to.equal(false);
      expect(result()).to.deep.equal({ confirmed: true, value: "2099-01-01" });
    });

    it("cancelled while the check is on its way stays cancelled", async () => {
      let answer: (v: string | null) => void = () => undefined;
      const { dlg, result } = await mountPrompt(() => new Promise((resolve) => { answer = resolve; }));
      confirmButton(dlg).click();
      await dlg.updateComplete;
      cancelButton(dlg).click();
      await dlg.updateComplete;
      expect(result()).to.deep.equal({ confirmed: false, value: "" });
      answer("Too late");
      await tick();
      await dlg.updateComplete;
      expect(isOpen(dlg), "the late complaint opens nothing").to.equal(false);
    });

    it("a late answer neither closes nor answers the question asked after it", async () => {
      let answer: (v: string | null) => void = () => undefined;
      const { dlg } = await mountPrompt(() => new Promise((resolve) => { answer = resolve; }));
      confirmButton(dlg).click();
      await dlg.updateComplete;
      cancelButton(dlg).click();
      await dlg.updateComplete;
      let second: PromptResult | null = null;
      void dlg.prompt({ title: "Next", message: "Another one", inputLabel: "Name" }).then((r) => { second = r; });
      await dlg.updateComplete;
      answer(null);
      await tick();
      await dlg.updateComplete;
      expect(isOpen(dlg), "the next question is still open").to.equal(true);
      expect(second, "and not answered").to.equal(null);
    });

    it("a second press while the check runs asks once", async () => {
      let calls = 0;
      let answer: (v: string | null) => void = () => undefined;
      const { dlg } = await mountPrompt(() => { calls += 1; return new Promise((resolve) => { answer = resolve; }); });
      confirmButton(dlg).click();
      confirmButton(dlg).click();
      await tick();
      expect(calls).to.equal(1);
      answer(null);
      await tick();
    });

    it("a prompt without a check closes as it always did", async () => {
      const { hass } = createMockHass();
      const dlg = await fixture<MaintenanceConfirmDialog>(html`<maintenance-confirm-dialog .hass=${hass}></maintenance-confirm-dialog>`);
      let result: PromptResult | null = null;
      void dlg.prompt({ title: "T", message: "M", inputLabel: "L" }).then((r) => { result = r; });
      await dlg.updateComplete;
      confirmButton(dlg).click();
      await tick();
      expect(result).to.deep.equal({ confirmed: true, value: "" });
    });
  });

  describe("rescheduling a task", () => {
    async function openPrompt(postpone: (msg: SentMessage) => unknown) {
      const { el, sent } = await mountPanel([obj("e1", [task({ status: "overdue" })])], { "maintenance_supporter/task/postpone": postpone });
      const panel = el as unknown as PanelPriv;
      const toasts = captureToasts(panel);
      void panel._promptPostponeTask("e1", "t1");
      const dlg = sr(panel).querySelector("maintenance-confirm-dialog") as MaintenanceConfirmDialog;
      await dlg.updateComplete;
      return { panel, dlg, toasts, sent: sent as SentMessage[] };
    }
    const postpones = (sent: SentMessage[]) => sent.filter((m) => m.type === "maintenance_supporter/task/postpone");

    it("an empty date is said under the field, and nothing is sent", async () => {
      const { dlg, sent, toasts } = await openPrompt(() => ({ success: true }));
      confirmButton(dlg).click();
      await tick();
      await dlg.updateComplete;
      expect(isOpen(dlg)).to.equal(true);
      expect(fieldError(dlg)).to.equal(t("err_required", "en").replace("{field}", t("postpone_date_label", "en")));
      expect(postpones(sent)).to.deep.equal([]);
      expect(toasts).to.deep.equal([]);
    });

    it("a refused date stays in the open prompt with the server's reason", async () => {
      const { dlg, sent, toasts } = await openPrompt(() => { throw { code: "home_assistant_error", message: "That day is gone" }; });
      await typeInto(dlg, "2020-01-01");
      confirmButton(dlg).click();
      await tick(60);
      await dlg.updateComplete;
      expect(postpones(sent).map((m) => m.until)).to.deep.equal(["2020-01-01"]);
      expect(isOpen(dlg), "still open").to.equal(true);
      expect(fieldError(dlg)).to.contain("That day is gone");
      expect(dlg.shadowRoot!.querySelector<HTMLInputElement>(".field-input")!.value).to.equal("2020-01-01");
      expect(toasts, "said in the dialog, not in a toast").to.deep.equal([]);
    });

    it("a date that goes through closes the prompt and says so", async () => {
      const { dlg, sent, toasts } = await openPrompt(() => ({ success: true }));
      await typeInto(dlg, "2099-02-01");
      confirmButton(dlg).click();
      await tick(80);
      await dlg.updateComplete;
      expect(postpones(sent)).to.deep.equal([{ type: "maintenance_supporter/task/postpone", entry_id: "e1", task_id: "t1", until: "2099-02-01" }]);
      expect(isOpen(dlg)).to.equal(false);
      expect(toasts.map((x) => x.message)).to.deep.equal([t("postponed", "en")]);
    });
  });

  describe("bulk Complete", () => {
    const SELF = { trigger_active: true, status: "triggered", trigger_config: { type: "threshold", entity_id: "sensor.tank", trigger_below: 10, auto_complete_on_recovery: true } };

    async function selectAll(tasks: unknown[], handlers: Record<string, (m: SentMessage) => unknown> = {}) {
      const { el, sent } = await mountPanel([obj("e1", tasks, "Boiler")], handlers);
      const panel = el as unknown as PanelPriv;
      const toasts = captureToasts(panel);
      sr(panel).querySelector<HTMLElement>(".ms-toolbar .ms-chip.icon-only")!.click();
      await panel.updateComplete;
      sr(panel).querySelector<HTMLInputElement>(".bulk-bar .bulk-selectall input")!.click();
      await panel.updateComplete;
      return { panel, toasts, sent: sent as SentMessage[] };
    }
    const press = async (panel: PanelPriv) => {
      sr(panel).querySelector<HTMLElement>(".bulk-bar .bulk-actions ha-button")!.click();
      await tick(80);
      await panel.updateComplete;
    };
    const of = (sent: SentMessage[], type: string) => sent.filter((m) => m.type === `maintenance_supporter/task/${type}`);

    it("leaves out a task its sensor completes, and says how many", async () => {
      const { panel, sent, toasts } = await selectAll([task({ name: "Descale" }), task({ name: "Refill tank", ...SELF }), task({ name: "Filter" })]);
      expect(panel._bulk.selected.size).to.equal(3);
      await press(panel);
      expect(of(sent, "complete").map((m) => m.task_id)).to.deep.equal(["t1", "t3"]);
      expect(toasts.length).to.equal(1);
      expect(toasts[0].message).to.equal(
        `${t("bulk_completed", "en").replace("{n}", "2")} · ${t("bulk_left_self", "en").replace("{n}", "1")}`,
      );
      expect(panel._bulk.mode, "selection ends").to.equal(false);
    });

    it("says nothing about leaving out when nothing was", async () => {
      const { panel, toasts } = await selectAll([task(), task()]);
      await press(panel);
      expect(toasts[0].message).to.equal(t("bulk_completed", "en").replace("{n}", "2"));
    });

    it("only self-completing tasks ticked: nothing is sent, the toast says why, the ticks stay", async () => {
      const { panel, sent, toasts } = await selectAll([task(SELF)]);
      await press(panel);
      expect(of(sent, "complete")).to.deep.equal([]);
      expect(toasts.map((x) => x.message)).to.deep.equal([t("bulk_left_self", "en").replace("{n}", "1")]);
      expect(toasts[0].action, "nothing to undo").to.equal(undefined);
      expect(panel._bulk.mode).to.equal(true);
    });

    it("marks its rows as one run and takes them back newest first", async () => {
      const { panel, sent, toasts } = await selectAll([task(), task(), task()], { "maintenance_supporter/task/undo": () => ({ success: true, action_ran: false }) });
      await press(panel);
      const marks = of(sent, "complete").map((m) => m.batch);
      expect(marks.length).to.equal(3);
      expect(typeof marks[0] === "string" && (marks[0] as string).length > 5 && (marks[0] as string).length <= 64, "a mark the server takes").to.equal(true);
      expect(new Set(marks).size, "one mark for the run").to.equal(1);
      expect(toasts[0].action?.text).to.equal(t("undo", "en"));

      toasts[0].action!.action();
      await tick(80);
      await panel.updateComplete;
      expect(of(sent, "undo").map((m) => m.task_id)).to.deep.equal(["t3", "t2", "t1"]);
      expect(of(sent, "undo").every((m) => m.batch === marks[0] && m.entry_id === "e1")).to.equal(true);
      expect(toasts[1].message).to.equal(t("bulk_undone", "en").replace("{n}", "3"));
    });

    it("two runs carry two marks", async () => {
      const first = await selectAll([task()]);
      await press(first.panel);
      const second = await selectAll([task()]);
      await press(second.panel);
      expect(of(first.sent, "complete")[0].batch).to.not.equal(of(second.sent, "complete")[0].batch);
    });

    it("says when a completion action had already run", async () => {
      const { panel, toasts } = await selectAll([task(), task()], {
        "maintenance_supporter/task/undo": (m) => ({ success: true, action_ran: m.task_id === "t1" }),
      });
      await press(panel);
      toasts[0].action!.action();
      await tick(80);
      expect(toasts[1].message).to.equal(t("bulk_undone_action_ran", "en").replace("{n}", "2"));
    });

    it("counts what did not come back, with the reason", async () => {
      const { panel, toasts } = await selectAll([task(), task()], {
        "maintenance_supporter/task/undo": (m) => {
          if (m.task_id === "t1") throw { code: "home_assistant_error", message: "Changed meanwhile" };
          return { success: true, action_ran: false };
        },
      });
      await press(panel);
      toasts[0].action!.action();
      await tick(80);
      expect(toasts[1].message).to.contain(t("bulk_undone", "en").replace("{n}", "1"));
      expect(toasts[1].message).to.contain(t("bulk_failed", "en").replace("{n}", "1").replace("{reason}", "").trim().split(":")[0]);
      expect(toasts[1].message).to.contain("Changed meanwhile");
    });

    it("a row that failed to complete is not asked back", async () => {
      const { panel, sent, toasts } = await selectAll([task(), task()], {
        "maintenance_supporter/task/complete": (m) => {
          if (m.task_id === "t2") throw { code: "home_assistant_error", message: "Details needed" };
          return { success: true };
        },
        "maintenance_supporter/task/undo": () => ({ success: true }),
      });
      await press(panel);
      toasts[0].action!.action();
      await tick(80);
      expect(of(sent, "undo").map((m) => m.task_id)).to.deep.equal(["t1"]);
    });
  });

  describe("copying an existing task", () => {
    it("marks what is archived and lists it after the live tasks", async () => {
      const T = (id: string, name: string, extra: Record<string, unknown> = {}) => ({ id, name, type: "custom", warning_days: 7, enabled: true, ...extra });
      const { hass } = createMockHass({
        handlers: {
          "maintenance_supporter/objects": () => ({ objects: [
            { entry_id: "old", object: { name: "Old printer", archived: true }, tasks: [T("a", "Check toner")] },
            { entry_id: "car", object: { name: "Car" }, tasks: [T("b", "Buy oil filter", { archived: true }), T("c", "Oil change")] },
          ] }),
        },
      });
      const el = await fixture<MaintenanceTaskDialog>(html`<maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>`);
      await el.openCreate("car");
      await el.updateComplete;
      el.shadowRoot!.querySelector<HTMLElement>(".chooser-copy")!.click();
      await tick();
      await el.updateComplete;
      const rows = [...el.shadowRoot!.querySelectorAll(".copy-task")].map((row) => ({
        name: row.querySelector(".chooser-title")!.textContent,
        desc: row.querySelector(".chooser-desc")!.textContent!.replace(/\s+/g, " ").trim(),
        marked: !!row.querySelector(".chooser-archived"),
      }));
      expect(rows).to.deep.equal([
        { name: "Oil change", desc: "Car", marked: false },
        { name: "Check toner", desc: `Old printer · ${t("archived", "en")}`, marked: true },
        { name: "Buy oil filter", desc: `Car · ${t("archived", "en")}`, marked: true },
      ]);
    });
  });

  describe("an archived object's page", () => {
    async function page(archived: boolean) {
      const o = obj("e1", [task()], "Old printer");
      const { el } = await mountPanel([archived ? { ...o, object: { ...o.object, archived: true, archived_at: "2026-12-01T10:00:00+00:00" } } : o]);
      const panel = el as unknown as PanelPriv;
      panel._showObject("e1");
      await panel.updateComplete;
      await waitUntil(() => !!sr(panel).querySelector(".detail-header"), "object page drawn");
      return sr(panel);
    }

    it("says that it is archived and offers no new task", async () => {
      const root = await page(true);
      const badge = root.querySelector(".archived-meta");
      expect(badge?.textContent?.trim()).to.equal(t("archived", "en"));
      // Booleans: chai printing a DOM element takes the whole file down.
      expect(!!root.querySelector(".detail-header .object-add-task"), "no + Task").to.equal(false);
    });

    it("a live object has the button and no badge", async () => {
      const root = await page(false);
      expect(!!root.querySelector(".archived-meta"), "no badge").to.equal(false);
      expect(root.querySelector(".detail-header .object-add-task")?.textContent?.trim()).to.equal(t("add_task", "en"));
    });
  });

  describe("vacation", () => {
    async function mount(opts: { start?: string | null; end?: string | null; rows?: unknown[] } = {}) {
      const vacation = { ...DEFAULT_SETTINGS_RESPONSE.vacation, start: opts.start ?? null, end: opts.end ?? null, window_end: opts.end ?? null };
      const state = { ...vacation };
      const { hass, sent } = createMockHass({
        settingsResponse: { ...DEFAULT_SETTINGS_RESPONSE, vacation },
        handlers: {
          "maintenance_supporter/vacation/update": (msg) => {
            if (msg.start !== undefined) state.start = msg.start as string | null;
            if (msg.end !== undefined) state.end = msg.end as string | null;
            return { ...state };
          },
          "maintenance_supporter/vacation/preview": () => ({ rows: opts.rows ?? [], window_end: null }),
        },
      });
      const el = await fixture<MaintenanceSettingsView>(html`<maintenance-settings-view .hass=${hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>`);
      await tick(50);
      await el.updateComplete;
      const section = el.shadowRoot!.querySelector<HTMLElement>(".vacation-section")!;
      const fields = () => [...section.querySelectorAll("ms-date-field")] as Array<HTMLElement & { value: string }>;
      const updates = () => (sent as SentMessage[]).filter((m) => m.type === "maintenance_supporter/vacation/update").map(({ type: _t, ...rest }) => rest);
      return { el, section, fields, updates };
    }
    const preview = async (el: MaintenanceSettingsView, section: HTMLElement) => {
      section.querySelector<HTMLButtonElement>(".vac-preview-toolbar button")!.click();
      await tick(30);
      await el.updateComplete;
    };

    it("a new start after the old end takes the end along, in one save", async () => {
      const { el, fields, updates } = await mount({ start: "2099-07-04", end: "2099-07-18" });
      pickDateField(fields()[0], "2099-12-20");
      await tick(30);
      await el.updateComplete;
      expect(updates()).to.deep.equal([{ start: "2099-12-20", end: "2099-12-20" }]);
      expect(fields().map((f) => f.value)).to.deep.equal(["2099-12-20", "2099-12-20"]);
    });

    it("a new end before the old start takes the start along", async () => {
      const { el, fields, updates } = await mount({ start: "2099-07-04", end: "2099-07-18" });
      pickDateField(fields()[1], "2099-03-01");
      await tick(30);
      await el.updateComplete;
      expect(updates()).to.deep.equal([{ end: "2099-03-01", start: "2099-03-01" }]);
    });

    it("a date that keeps the order moves alone", async () => {
      const { el, fields, updates } = await mount({ start: "2099-07-04", end: "2099-07-18" });
      pickDateField(fields()[0], "2099-07-10");
      await tick(30);
      await el.updateComplete;
      pickDateField(fields()[1], "2099-07-10");
      await tick(30);
      await el.updateComplete;
      expect(updates()).to.deep.equal([{ start: "2099-07-10" }, { end: "2099-07-10" }]);
    });

    it("a preview without a task says so, and only once it was asked for", async () => {
      const { el, section } = await mount({ start: "2099-07-04", end: "2099-07-18" });
      expect(!!section.querySelector(".vac-preview-count"), "nothing claimed before the preview").to.equal(false);
      await preview(el, section);
      const count = section.querySelector(".vac-preview-count");
      expect(count?.textContent?.trim()).to.equal(`0 ${t("vacation_preview_affected", "en")}`);
      expect(count?.getAttribute("role")).to.equal("status");
    });

    it("other dates take the old preview away", async () => {
      const row = { task_id: "t1", entry_id: "e1", object_name: "Pool", task_name: "Filter", kind: "time_based", events: [{ date: "2099-07-12", status: "due_soon" }], will_suppress: true };
      const { el, section, fields } = await mount({ start: "2099-07-04", end: "2099-07-18", rows: [row] });
      await preview(el, section);
      expect(section.querySelectorAll(".vac-preview-row").length).to.equal(1);
      pickDateField(fields()[1], "2099-07-20");
      await tick(30);
      await el.updateComplete;
      expect(section.querySelectorAll(".vac-preview-row").length).to.equal(0);
      expect(!!section.querySelector(".vac-preview-count"), "the count went with the rows").to.equal(false);
    });

    it("writes its days the way the rest of the panel does", async () => {
      const row = { task_id: "t1", entry_id: "e1", object_name: "Pool", task_name: "Filter", kind: "time_based", events: [{ date: "2099-07-12", status: "due_soon" }], will_suppress: true };
      const { el, section } = await mount({ start: "2099-07-04", end: "2099-07-18", rows: [row] });
      await preview(el, section);
      const text = section.querySelector(".vac-preview-events")!.textContent!;
      expect(formatDate("2099-07-12", "en")).to.not.equal("2099-07-12");
      expect(text).to.contain(formatDate("2099-07-12", "en"));
      expect(text).to.not.contain("2099-07-12");
    });
  });

  describe("the open timeline tab", () => {
    const H = (timestamp: string, type: string) => ({ timestamp, type });
    const FIRST = { events: [], history: [H("2026-12-01T08:00:00+00:00", "triggered")] };
    const LATER = { events: [], history: [...FIRST.history, H("2026-12-02T09:00:00+00:00", "completed"), H("2026-12-03T10:00:00+00:00", "triggered")] };

    async function mount(answers: unknown[]) {
      let n = 0;
      const { hass, sent } = createMockHass({
        handlers: {
          "maintenance_supporter/task/trace": () => {
            const answer = answers[Math.min(n, answers.length - 1)];
            n += 1;
            if (answer instanceof Error) throw answer;
            return answer;
          },
        },
      });
      const el = await fixture<MaintenanceTaskTrace>(html`
        <maintenance-task-trace .hass=${hass} .entryId=${"e1"} .taskId=${"t1"} .task=${{ trigger_active: true, history: FIRST.history } as never}></maintenance-task-trace>`);
      await tick(0);
      await el.updateComplete;
      const reads = () => (sent as SentMessage[]).filter((m) => m.type === "maintenance_supporter/task/trace").length;
      const set = async (taskLike: unknown) => {
        (el as unknown as { task: unknown }).task = taskLike;
        await el.updateComplete;
        await tick(10);
        await el.updateComplete;
      };
      return { el, root: el.shadowRoot!, reads, set };
    }
    const cycleLabel = (root: ShadowRoot) => root.querySelector(".trace-cycle-label")?.textContent?.replace(/\s+/g, " ").trim();

    it("reads the record again when the task triggers, ends or gets a history entry", async () => {
      const { root, reads, set } = await mount([FIRST, LATER]);
      expect(reads()).to.equal(1);
      const before = cycleLabel(root);
      await set({ trigger_active: true, history: LATER.history });
      expect(reads(), "read again").to.equal(2);
      expect(cycleLabel(root), "the new cycle is the one shown").to.not.equal(before);
    });

    it("a redraw that changes nothing of the task reads nothing", async () => {
      const { reads, set } = await mount([FIRST]);
      await set({ trigger_active: true, history: [...FIRST.history] });
      expect(reads()).to.equal(1);
    });

    it("an older cycle that was paged to stays the one shown", async () => {
      const { el, root, reads, set } = await mount([LATER, { events: [], history: [...LATER.history, H("2026-12-04T11:00:00+00:00", "completed")] }]);
      (root.querySelector(".trace-older") as HTMLElement).click();
      await el.updateComplete;
      const shown = cycleLabel(root);
      await set({ trigger_active: false, history: [...LATER.history, H("2026-12-04T11:00:00+00:00", "completed")] });
      expect(reads()).to.equal(2);
      expect(cycleLabel(root)).to.equal(shown);
    });

    it("a step that was open closes when the newest cycle is another one", async () => {
      const { el, root, set } = await mount([FIRST, LATER]);
      (root.querySelector(".trace-step") as HTMLElement).click();
      await el.updateComplete;
      expect(!!root.querySelector(".trace-step.selected"), "the step is open").to.equal(true);
      await set({ trigger_active: true, history: LATER.history });
      expect(!!root.querySelector(".trace-step.selected"), "it was the cycle before's").to.equal(false);
    });

    it("and stays open when the read brings no new cycle", async () => {
      const { el, root, reads, set } = await mount([FIRST, FIRST]);
      (root.querySelector(".trace-step") as HTMLElement).click();
      await el.updateComplete;
      await set({ trigger_active: false, history: FIRST.history });
      expect(reads()).to.equal(2);
      expect(!!root.querySelector(".trace-step.selected")).to.equal(true);
    });

    it("keeps what is on screen while it reads, and when the read fails", async () => {
      const { root, reads, set } = await mount([FIRST, new Error("offline")]);
      const before = root.querySelector(".trace-steps")?.textContent;
      expect(before, "a cycle is drawn").to.be.a("string");
      await set({ trigger_active: false, history: FIRST.history });
      expect(reads()).to.equal(2);
      expect(root.querySelector(".trace-steps")?.textContent).to.equal(before);
    });

    it("the revision is the trigger state and the history's end", () => {
      const a = taskRevision({ trigger_active: false, history: [] });
      expect(taskRevision({ trigger_active: true, history: [] })).to.not.equal(a);
      expect(taskRevision({ trigger_active: false, history: [H("2026-12-01T08:00:00+00:00", "completed")] as never })).to.not.equal(a);
      expect(taskRevision(null)).to.equal(a);
    });
  });

  describe("Home Assistant's menu on a phone", () => {
    // The variable is the one that works: the menu's own rule reads it with
    // !important, which no rule on the part can beat (seen live).
    const capped = (css: string) =>
      /ha-dropdown\s*\{[^}]*--auto-size-available-width:\s*calc\(100vw - 20px\)/.test(css)
      && /ha-dropdown::part\(menu\)\s*\{[^}]*max-width:\s*calc\(100vw - 20px\)/.test(css);

    it("is capped at the window wherever the panel and the cards draw one", () => {
      expect(capped(haMenuStyles.cssText)).to.equal(true);
      expect(capped(sharedStyles.cssText)).to.equal(true);
    });

    it("and in the documents section, which has its own styles", () => {
      const styles = (customElements.get("maintenance-task-documents") as unknown as { styles: { cssText: string } }).styles;
      expect(capped(styles.cssText)).to.equal(true);
    });
  });

  describe("the card editor's entity filter", () => {
    it("draws Home Assistant's entity selector for our sensors, and passes the pick on", async () => {
      const hass = {
        language: "en",
        user: { id: "u1", name: "Tester", is_admin: true },
        connection: {
          sendMessagePromise: async (msg: { type: string }) => {
            if (msg.type === "maintenance_supporter/objects") {
              return { objects: [{ entry_id: "e1", object: { id: "e1", name: "Kitchen" }, tasks: [
                { id: "t1", name: "Descale", sensor_entity_id: "sensor.kitchen_descale", binary_sensor_entity_id: "binary_sensor.kitchen_descale_overdue" },
              ] }] };
            }
            if (msg.type === "maintenance_supporter/views/list") return { views: [] };
            if (msg.type === "maintenance_supporter/users/list") return { users: [] };
            return {};
          },
          subscribeMessage: async () => () => {},
        },
      };
      const el = await fixture<HTMLElement & { hass: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown> }>(
        html`<maintenance-supporter-card-editor></maintenance-supporter-card-editor>`,
      );
      el.setConfig({ type: "custom:maintenance-supporter-card", entity_ids: ["sensor.kitchen_descale"] });
      el.hass = hass;
      await waitUntil(() => !!el.shadowRoot!.querySelector("ha-selector.entity-filter"), "entity filter drawn");
      await tick(40);
      await el.updateComplete;
      const sel = el.shadowRoot!.querySelector("ha-selector.entity-filter") as HTMLElement & { selector: unknown; value: unknown; required: unknown };
      expect(!!el.shadowRoot!.querySelector("ha-entities-picker"), "not the picker HA has not registered there").to.equal(false);
      expect(sel.selector).to.deep.equal({ entity: { multiple: true, include_entities: ["sensor.kitchen_descale", "binary_sensor.kitchen_descale_overdue"] } });
      expect(sel.value).to.deep.equal(["sensor.kitchen_descale"]);
      expect(sel.required, "an empty filter means all: no required mark").to.equal(false);

      const configs: Array<Record<string, unknown>> = [];
      el.addEventListener("config-changed", (e) => configs.push((e as CustomEvent).detail.config));
      const raw: Event[] = [];
      el.addEventListener("value-changed", (e) => raw.push(e));
      sel.dispatchEvent(new CustomEvent("value-changed", { bubbles: true, composed: true, detail: { value: ["binary_sensor.kitchen_descale_overdue"] } }));
      await el.updateComplete;
      expect(configs.length).to.equal(1);
      expect(configs[0].entity_ids).to.deep.equal(["binary_sensor.kitchen_descale_overdue"]);
      expect(raw.length, "the selector's own event stops in the editor").to.equal(0);
    });
  });
});
