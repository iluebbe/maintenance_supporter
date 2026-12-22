/** D#321: passed or failed.
 *
 * A test or an inspection is done either way, but the two outcomes are not
 * the same thing. A task can ask for the result when it is completed; the
 * history keeps the answer. A failed one can make another task of the object
 * due at once and pause tasks until that one is done.
 *
 * Here: the rule's pure parts, the editor's section and payload, the
 * dialog's question, and every place the history says the answer.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import "../components/area-view.js";
import "../components/complete-dialog.js";
import "../components/object-history-section.js";
import "../components/task-dialog.js";
import type { MaintenanceAreaView } from "../components/area-view";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import type { MaintenanceObjectHistorySection } from "../components/object-history-section";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import { areaTotals, costBuckets, costByObject, mergeAreaHistory } from "../helpers/area-history.js";
import { buildAreaRecordHtml, type AreaRecordLabels } from "../helpers/area-record.js";
import { buildCompleteDialogArgs, fillAndOpenCompleteDialog, type CompleteDialogTarget } from "../helpers/complete-dialog-args.js";
import { mergeObjectHistory } from "../helpers/object-history.js";
import { taskDetailCtx, type TaskDetailHost } from "../panel/task-detail-context.js";
import { renderTaskDetail } from "../renderers/task-detail.js";
import {
  COMPLETION_RESULTS, asksResult, failedOutcome, failedOutcomeText, onFailPayload, resultOf, siblingTasks, waitsForNames,
} from "../helpers/result-check.js";
import { buildServiceRecordHtml, hasDetails, type ServiceRecordLabels } from "../helpers/service-record.js";
import { completionSentence, type RuleDraft } from "../helpers/task-rules.js";
import { FIELD_LABELS, historyItem } from "../helpers/task-trace.js";
import { renderHistoryEntry, type HistoryContext } from "../renderers/history.js";
import { buildSavePayload } from "../task-dialog/save-payload.js";
import type { HistoryEntry, MaintenanceTask } from "../types";
import { mountPanel, obj as panelObj, resetTaskSeq, task as panelTask } from "./_panel-utils.js";
import { createMockHass, type SentMessage } from "./_test-utils.js";

const TEST = { id: "t-test", name: "Test the alarm" };
const REPLACE = { id: "t-replace", name: "Replace the alarm" };
const CLEAN = { id: "t-clean", name: "Vacuum the vents" };
const OLD = { id: "t-old", name: "Old chore", archived_at: "2026-01-01T00:00:00+00:00" };
const TASKS = [TEST, REPLACE, CLEAN, OLD];

const asking = (extra: Partial<MaintenanceTask> = {}): MaintenanceTask => ({
  ...TEST, type: "inspection", enabled: true, schedule_type: "time_based", interval_days: 30, warning_days: 7,
  ask_result: true, on_fail: { due: REPLACE.id, pause: [CLEAN.id], pause_self: true }, ...extra,
} as MaintenanceTask);

describe("D#321: the rule's pure parts", () => {
  it("the answers are passed and failed, in that order", () => {
    expect([...COMPLETION_RESULTS]).to.deep.equal(["passed", "failed"]);
    expect(resultOf("failed")).to.equal("failed");
    expect(resultOf("passed")).to.equal("passed");
    for (const junk of [null, undefined, "", "FAILED", "ok", 1, true]) expect(resultOf(junk), String(junk)).to.equal(null);
  });

  it("only a true asks", () => {
    expect(asksResult({ ask_result: true })).to.equal(true);
    for (const task of [null, undefined, {}, { ask_result: false }, { ask_result: "true" as never }]) expect(asksResult(task)).to.equal(false);
  });

  it("the choices are the object's other tasks, without the retired ones", () => {
    expect(siblingTasks(TASKS, TEST.id)).to.deep.equal([REPLACE, CLEAN]);
    // A new task has no id yet: every task of the object is another one.
    expect(siblingTasks(TASKS, null).map((t) => t.id)).to.deep.equal([TEST.id, REPLACE.id, CLEAN.id]);
    // What the rule names stays in the list, so the form shows what is stored.
    expect(siblingTasks(TASKS, TEST.id, [OLD.id]).map((t) => t.id)).to.deep.equal([REPLACE.id, CLEAN.id, OLD.id]);
    expect(siblingTasks(null, TEST.id)).to.deep.equal([]);
  });

  it("the saved rule needs the question and a task to make due", () => {
    const draft = { due: REPLACE.id, pause: [CLEAN.id], pauseSelf: true };
    expect(onFailPayload(true, draft)).to.deep.equal({ due: REPLACE.id, pause: [CLEAN.id], pause_self: true });
    expect(onFailPayload(false, draft), "nobody says that it failed").to.equal(null);
    expect(onFailPayload(true, { ...draft, due: "" }), "nothing to make due").to.equal(null);
    // The task made due does not wait for itself, and no task is named twice.
    expect(onFailPayload(true, { due: REPLACE.id, pause: [REPLACE.id, CLEAN.id, CLEAN.id], pauseSelf: false }))
      .to.deep.equal({ due: REPLACE.id, pause: [CLEAN.id] });
    expect(onFailPayload(true, { due: REPLACE.id, pause: [], pauseSelf: false })).to.deep.equal({ due: REPLACE.id });
  });

  it("what a failed result does, in the tasks' names", () => {
    expect(failedOutcome(asking(), TASKS)).to.deep.equal({ due: REPLACE.name, paused: [CLEAN.name, TEST.name] });
    expect(failedOutcome(asking({ on_fail: { due: REPLACE.id } }), TASKS)).to.deep.equal({ due: REPLACE.name, paused: [] });
    // A paused task that is gone is left out; the task to make due gone: nothing follows.
    expect(failedOutcome(asking({ on_fail: { due: REPLACE.id, pause: ["gone"] } }), TASKS)).to.deep.equal({ due: REPLACE.name, paused: [] });
    expect(failedOutcome(asking({ on_fail: { due: "gone", pause_self: true } }), TASKS)).to.equal(null);
    expect(failedOutcome(asking({ ask_result: false }), TASKS), "it does not ask").to.equal(null);
    expect(failedOutcome(asking({ on_fail: null }), TASKS)).to.equal(null);
    expect(failedOutcome(null, TASKS)).to.equal(null);
  });

  it("says it in a sentence, with and without paused tasks", () => {
    expect(failedOutcomeText({ due: "Replace the alarm", paused: [] }, "en")).to.equal("Failed makes “Replace the alarm” due at once.");
    expect(failedOutcomeText({ due: "Replace the alarm", paused: ["Vacuum the vents", "Test the alarm"] }, "en"))
      .to.equal("Failed makes “Replace the alarm” due at once and pauses until it is done: Vacuum the vents, Test the alarm.");
    // A name is text, also one that looks like a pattern of String.replace.
    expect(failedOutcomeText({ due: "Cost $& more", paused: [] }, "en")).to.contain("“Cost $& more”");
  });

  it("names the task a paused task waits for", () => {
    const waiting = { paused_at: "2026-12-01T10:00:00+00:00", paused_for: { [REPLACE.id]: "2026-12-01" } };
    expect(waitsForNames(waiting, TASKS)).to.deep.equal([REPLACE.name]);
    expect(waitsForNames({ ...waiting, paused_for: { [REPLACE.id]: "2026-12-01", [CLEAN.id]: "2026-12-02" } }, TASKS)).to.have.members([REPLACE.name, CLEAN.name]);
    expect(waitsForNames({ ...waiting, paused_for: { gone: "2026-12-01" } }, TASKS)).to.deep.equal([]);
    expect(waitsForNames({ paused_at: null, paused_for: { [REPLACE.id]: "2026-12-01" } }, TASKS), "not paused").to.deep.equal([]);
    expect(waitsForNames({ paused_at: waiting.paused_at }, TASKS), "paused by hand").to.deep.equal([]);
  });
});

// ── the completion dialog ─────────────────────────────────────────────

async function openDialog(props: Partial<MaintenanceCompleteDialog> = {}) {
  const sent: SentMessage[] = [];
  const hass = { language: "en", user: { id: "u1" }, connection: { sendMessagePromise: async (m: SentMessage) => { sent.push(m); return {}; } } };
  const el = await fixture<MaintenanceCompleteDialog>(html`<maintenance-complete-dialog .hass=${hass as never}></maintenance-complete-dialog>`);
  Object.assign(el, { entryId: "e1", taskId: TEST.id, taskName: TEST.name, lang: "en", ...props });
  el.open();
  await el.updateComplete;
  return { el, sent };
}

const completeButton = (el: MaintenanceCompleteDialog) =>
  [...el.shadowRoot!.querySelectorAll("ha-button")].at(-1) as HTMLElement & { disabled?: boolean; title: string };
const resultButtons = (el: MaintenanceCompleteDialog) => [...el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".result-btn")];
const completions = (sent: SentMessage[]) => sent.filter((m) => m.type === "maintenance_supporter/task/complete");

describe("D#321: the completion dialog asks", () => {
  it("nothing for a task that does not ask", async () => {
    const { el, sent } = await openDialog();
    // A count, not the element: a failing assertion about an element that is
    // there after all can leave the whole file hanging instead of red.
    expect(el.shadowRoot!.querySelectorAll(".result-section").length).to.equal(0);
    expect(completeButton(el).disabled).to.not.equal(true);
    completeButton(el).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(completions(sent).length).to.equal(1);
    expect(completions(sent)[0]).to.not.have.property("result");
  });

  it("passed or failed, first, and waits for the answer", async () => {
    const { el, sent } = await openDialog({ askResult: true });
    const buttons = resultButtons(el);
    expect(buttons.map((b) => b.textContent!.trim())).to.deep.equal(["Passed", "Failed"]);
    expect(buttons.map((b) => b.getAttribute("aria-pressed")), "no answer is preset").to.deep.equal(["false", "false"]);
    // The question stands before everything else the dialog asks.
    const content = el.shadowRoot!.querySelector(".content")!;
    expect(content.firstElementChild!.classList.contains("result-section")).to.equal(true);
    expect(completeButton(el).disabled, "no answer yet").to.equal(true);
    expect(completeButton(el).title).to.equal("Choose passed or failed first.");

    buttons[1].click();
    await el.updateComplete;
    expect(resultButtons(el).map((b) => b.getAttribute("aria-pressed"))).to.deep.equal(["false", "true"]);
    expect(completeButton(el).disabled).to.not.equal(true);
    completeButton(el).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(completions(sent).map((m) => m.result)).to.deep.equal(["failed"]);
  });

  it("sends the answer picked last", async () => {
    const { el, sent } = await openDialog({ askResult: true });
    resultButtons(el)[1].click();
    resultButtons(el)[0].click();
    await el.updateComplete;
    completeButton(el).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(completions(sent).map((m) => m.result)).to.deep.equal(["passed"]);
  });

  it("a completion without the answer is not sent (Enter, a script)", async () => {
    const { el, sent } = await openDialog({ askResult: true });
    await (el as unknown as { _complete: () => Promise<void> })._complete();
    await el.updateComplete;
    expect(completions(sent)).to.deep.equal([]);
    expect(el.shadowRoot!.textContent).to.contain("Choose passed or failed first.");
  });

  it("says what a failed result does", async () => {
    const { el } = await openDialog({ askResult: true, failedOutcome: { due: REPLACE.name, paused: [CLEAN.name] } });
    expect(el.shadowRoot!.querySelector(".result-note")!.textContent!.trim())
      .to.equal("Failed makes “Replace the alarm” due at once and pauses until it is done: Vacuum the vents.");
    const plain = await openDialog({ askResult: true });
    expect(plain.el.shadowRoot!.querySelectorAll(".result-note").length).to.equal(0);
  });

  it("opened for another task, it starts without the answer of the first", async () => {
    const { el } = await openDialog({ askResult: true });
    resultButtons(el)[0].click();
    await el.updateComplete;
    el.taskId = "t-other";
    el.open();
    await el.updateComplete;
    expect(resultButtons(el).map((b) => b.getAttribute("aria-pressed"))).to.deep.equal(["false", "false"]);
    expect(completeButton(el).disabled).to.equal(true);
  });
});

describe("D#321: every opener hands the question to the dialog", () => {
  const OBJECTS = [{ entry_id: "e1", object: { name: "Hallway" }, parts: [], tasks: TASKS }];
  const args = (task: MaintenanceTask | null) =>
    buildCompleteDialogArgs({ entryId: "e1", taskId: TEST.id, taskName: TEST.name, task, objects: OBJECTS as never, lang: "en" });

  it("derives it from the task and the object's tasks", () => {
    const built = args(asking());
    expect(built.ask_result).to.equal(true);
    expect(built.failed_outcome).to.deep.equal({ due: REPLACE.name, paused: [CLEAN.name, TEST.name] });
    const plain = args(asking({ ask_result: false, on_fail: null }));
    expect(plain.ask_result).to.equal(false);
    expect(plain.failed_outcome).to.equal(null);
    expect(args(null).ask_result).to.equal(false);
  });

  it("assigns both on every open: the dialog is one per surface", () => {
    const dlg = { askResult: true, failedOutcome: { due: "x", paused: [] }, open: () => undefined } as unknown as CompleteDialogTarget;
    fillAndOpenCompleteDialog(dlg, args(asking({ ask_result: false, on_fail: null })), "en");
    expect(dlg.askResult, "the task before asked").to.equal(false);
    expect(dlg.failedOutcome).to.equal(null);
    fillAndOpenCompleteDialog(dlg, args(asking()), "en");
    expect(dlg.askResult).to.equal(true);
    expect(dlg.failedOutcome).to.deep.equal({ due: REPLACE.name, paused: [CLEAN.name, TEST.name] });
  });
});

// ── the task editor ───────────────────────────────────────────────────

type Form = {
  _askResult: boolean; _onFailDue: string; _onFailPause: string[]; _onFailPauseSelf: boolean;
  _siblingTasks: Array<{ id: string; name: string }>; _entryId: string; _betaStep: string; _ruleSel: string | null;
  _applyCopy: (item: { entryId: string; task: MaintenanceTask }) => Promise<void>;
};

async function editor(tasks: unknown[] = TASKS) {
  const objects = [
    { entry_id: "e1", object: { name: "Hallway" }, parts: [], tasks },
    { entry_id: "e2", object: { name: "Kitchen" }, parts: [], tasks: [{ id: "k1", name: "Descale" }] },
  ];
  const { hass, sent } = createMockHass({ handlers: { "maintenance_supporter/object": () => ({ parts: [], tasks }) } });
  const el = await fixture<MaintenanceTaskDialog>(html`<maintenance-task-dialog .hass=${hass} .objects=${objects}></maintenance-task-dialog>`);
  return { el, sent, form: el as unknown as Form, objects };
}

const payload = (el: MaintenanceTaskDialog) => buildSavePayload(el as never);

describe("D#321: the task editor", () => {
  it("reads the rule and sends it back unchanged", async () => {
    const { el, form } = await editor();
    await el.openEdit("e1", asking());
    expect(form._askResult).to.equal(true);
    expect([form._onFailDue, form._onFailPause, form._onFailPauseSelf]).to.deep.equal([REPLACE.id, [CLEAN.id], true]);
    expect(form._siblingTasks, "the object's other live tasks").to.deep.equal([REPLACE, CLEAN]);
    const data = payload(el);
    expect(data.ask_result).to.equal(true);
    expect(data.on_fail).to.deep.equal({ due: REPLACE.id, pause: [CLEAN.id], pause_self: true });
  });

  it("a task that does not ask sends false and no rule, always", async () => {
    const { el, form } = await editor();
    await el.openEdit("e1", asking({ ask_result: false, on_fail: null }));
    expect(form._askResult).to.equal(false);
    const data = payload(el);
    expect(data).to.include({ ask_result: false, on_fail: null });
    // A rule without the question is no rule: the form does not hold one
    // that ticking the question would bring back unseen.
    await el.openEdit("e1", asking({ ask_result: false }));
    expect([form._onFailDue, form._onFailPause, form._onFailPauseSelf]).to.deep.equal(["", [], false]);
  });

  it("picking another object for a new task drops the tasks named in the first", async () => {
    const { el, form, objects } = await editor();
    // Opened without an object: the form offers them, the first proposed.
    await el.openCreate("", objects, "e1");
    expect(form._entryId).to.equal("e1");
    Object.assign(form, { _askResult: true, _onFailDue: REPLACE.id, _onFailPause: [CLEAN.id], _betaStep: "form", _ruleSel: "task" });
    await el.updateComplete;
    const select = [...el.shadowRoot!.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "e2"));
    expect(select, "the object's select").to.exist;
    select!.value = "e2";
    select!.dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(form._entryId).to.equal("e2");
    expect([form._onFailDue, form._onFailPause]).to.deep.equal(["", []]);
    expect(form._askResult, "the question stays").to.equal(true);
  });

  it("switching the question off clears what follows", async () => {
    const { el, form } = await editor();
    await el.openEdit("e1", asking());
    form._askResult = false;
    expect(payload(el)).to.include({ ask_result: false, on_fail: null });
  });

  it("the next new task starts without the rule of the task edited before", async () => {
    const { el, form } = await editor();
    await el.openEdit("e1", asking());
    await el.openCreate("e1");
    expect([form._askResult, form._onFailDue, form._onFailPause, form._onFailPauseSelf]).to.deep.equal([false, "", [], false]);
    expect(form._siblingTasks.map((t) => t.id), "every task of the object is another one").to.deep.equal([TEST.id, REPLACE.id, CLEAN.id]);
  });

  it("a copy keeps the question and drops the tasks named around the copied one", async () => {
    const { el, form } = await editor();
    await el.openCreate("e2");
    await form._applyCopy({ entryId: "e1", task: asking() });
    expect(form._askResult).to.equal(true);
    expect([form._onFailDue, form._onFailPause, form._onFailPauseSelf]).to.deep.equal(["", [], false]);
    expect(form._entryId).to.equal("e2");
    expect(form._siblingTasks.map((t) => t.id)).to.deep.equal(["k1"]);
    expect(payload(el).on_fail).to.equal(null);
  });

  it("without the opener's list the object's tasks are fetched with its parts", async () => {
    const { hass, sent } = createMockHass({ handlers: { "maintenance_supporter/object": () => ({ parts: [], tasks: TASKS }) } });
    const el = await fixture<MaintenanceTaskDialog>(html`<maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>`);
    await el.openEdit("e1", asking());
    expect(sent.filter((m) => m.type === "maintenance_supporter/object").length).to.equal(1);
    expect((el as unknown as Form)._siblingTasks).to.deep.equal([REPLACE, CLEAN]);
  });

  it("shows the question, the task to make due and the tasks to pause", async () => {
    const { el, form } = await editor();
    await el.openEdit("e1", asking());
    form._betaStep = "form";
    form._ruleSel = "completion";
    await el.updateComplete;
    const root = el.shadowRoot!;
    const section = root.querySelector(".completion-section");
    expect(section, "the completion section is drawn").to.exist;
    const ask = section!.querySelector<HTMLInputElement>(".ask-result-switch input")!;
    expect(ask.checked).to.equal(true);
    const options = [...section!.querySelectorAll<HTMLOptionElement>(".on-fail-due option")];
    expect(options.map((o) => o.textContent!.trim())).to.deep.equal(["No task", REPLACE.name, CLEAN.name]);
    expect(options.find((o) => o.selected)!.value).to.equal(REPLACE.id);
    // The pause list: this task first, then the others without the one made due.
    const pause = [...section!.querySelectorAll<HTMLElement>(".on-fail-pause .req-option")];
    expect(pause.map((p) => p.textContent!.trim())).to.deep.equal(["This task", CLEAN.name]);
    expect(pause.map((p) => p.querySelector("input")!.checked)).to.deep.equal([true, true]);

    // Unticking a task takes it out of the saved rule.
    pause[1].querySelector("input")!.click();
    await el.updateComplete;
    expect(payload(el).on_fail).to.deep.equal({ due: REPLACE.id, pause_self: true });

    // The question off: the rest is gone.
    ask.click();
    await el.updateComplete;
    expect(root.querySelectorAll(".on-fail-due").length).to.equal(0);
    expect(root.querySelectorAll(".on-fail-pause").length).to.equal(0);
  });

  it("an object without another task says so instead of an empty list", async () => {
    const { el, form } = await editor([TEST]);
    await el.openEdit("e1", asking({ on_fail: null }));
    form._betaStep = "form";
    form._ruleSel = "completion";
    await el.updateComplete;
    const section = el.shadowRoot!.querySelector(".completion-section")!;
    expect(section.querySelectorAll(".on-fail-due").length).to.equal(0);
    expect(section.querySelector(".on-fail-no-tasks")!.textContent).to.contain("no other task yet");
  });

  it("the rules list names the question on the completion row", () => {
    const draft = { completeWhenEntity: "", completeWhenState: "", completeWhenFor: "", completeWhenAnyTime: false, quickOn: false, requiredCount: 0, checklistCount: 0, partsCount: 0, requireTagScan: false, allowSkip: true, scheduleType: "time_based" } as unknown as RuleDraft;
    const ctx = { lang: "en", entityName: (id: string) => id, userName: (id: string) => id } as never;
    expect(completionSentence({ ...draft, askResult: true }, ctx).badges).to.deep.equal(["Ask whether it passed or failed"]);
    expect(completionSentence(draft, ctx).badges).to.deep.equal([]);
  });
});

// ── the history ───────────────────────────────────────────────────────

describe("D#321: the history says the result", () => {
  const entry = (extra: Partial<HistoryEntry>): HistoryEntry => ({ type: "completed", timestamp: "2026-12-01T10:00:00+00:00", ...extra } as HistoryEntry);

  function mount(e: HistoryEntry): HTMLElement {
    const { hass } = createMockHass();
    const ctx: HistoryContext = {
      lang: "en", hass: hass as never, filter: null, search: "", currencySymbol: "€",
      setFilter: () => undefined, setSearch: () => undefined, openEdit: () => undefined,
    };
    const host = document.createElement("div");
    document.body.appendChild(host);
    render(renderHistoryEntry(e, ctx), host);
    return host;
  }

  it("beside the entry's kind, with an icon whose shape says it too", () => {
    const failed = mount(entry({ result: "failed" })).querySelector(".history-result")!;
    expect(failed.textContent!.trim()).to.equal("Failed");
    expect(failed.classList.contains("failed")).to.equal(true);
    expect((failed.querySelector("ha-icon") as unknown as { icon: string }).icon).to.equal("mdi:close-circle");
    // Inside the label: the row spreads its children apart.
    expect(failed.parentElement!.tagName).to.equal("STRONG");
    const passed = mount(entry({ result: "passed" })).querySelector(".history-result")!;
    expect(passed.textContent!.trim()).to.equal("Passed");
    expect((passed.querySelector("ha-icon") as unknown as { icon: string }).icon).to.equal("mdi:check-circle");
    expect(mount(entry({})).querySelectorAll(".history-result").length).to.equal(0);
    expect(mount(entry({ result: "junk" as never })).querySelectorAll(".history-result").length).to.equal(0);
  });

  it("the trace's step lists it with the details", () => {
    expect(historyItem(entry({ result: "failed" }), "en").details).to.deep.include({ label: "Result", value: "Failed" });
    expect(historyItem(entry({}), "en").details.map((d) => d.label)).to.not.include("Result");
    // And an edit of the two settings reads as the dialog labels them.
    expect(FIELD_LABELS.ask_result).to.equal("ask_result_label");
    expect(FIELD_LABELS.on_fail).to.equal("on_fail_label");
  });

  const merged = () => mergeObjectHistory([
    { id: TEST.id, name: TEST.name, history: [entry({ result: "failed" }), entry({ timestamp: "2026-11-01T10:00:00+00:00", result: "passed" }), entry({ timestamp: "2026-10-01T10:00:00+00:00" })] },
  ] as never);

  it("the object's history carries it", () => {
    expect(merged().map((e) => e.result)).to.deep.equal(["failed", "passed", null]);
  });

  it("the printed record prints it, also without the notes, and counts it as a detail", () => {
    const labels = new Proxy({}, {
      get: (_t, key) => (key === "results" ? { passed: "Passed", failed: "Failed" } : key === "entriesLabel" || key === "page" ? (n: number) => `${n}` : String(key)),
    }) as ServiceRecordLabels;
    const doc = (include?: Record<string, boolean>) => buildServiceRecordHtml(
      { name: "Hallway" } as never, merged(), labels, (iso) => iso.slice(0, 10), (m) => `${m} min`, (a) => `${a} €`, "2026-12-20T12:00:00Z",
      include ? { options: { layout: "chronological", include: { readings: true, parts: true, photos: true, documents: true, checklist: true, notes: true, costs: true, person: true, refs: true, qr: false, bare: true, docDescriptions: true, ...include } } } as never : undefined,
    );
    expect(doc()).to.contain('<td class="notes">Failed</td>');
    expect(doc()).to.contain('<td class="notes">Passed</td>');
    expect(doc({ notes: false }), "a record of a test is for its result").to.contain('<td class="notes">Failed</td>');
    const [failed, , bare] = merged();
    expect(hasDetails(failed)).to.equal(true);
    expect(hasDetails(bare)).to.equal(false);
  });

  it("the object's history list shows it beside the entry's kind", async () => {
    const history = [entry({ result: "failed" }), entry({ timestamp: "2026-11-01T10:00:00+00:00" })];
    const { hass } = createMockHass({ handlers: { "maintenance_supporter/task/history": () => ({ history }) } });
    const el = await fixture<MaintenanceObjectHistorySection>(html`
      <maintenance-object-history-section .hass=${hass as never} .entryId=${"e1"} .object=${{ name: "Hallway" } as never}
        .tasks=${[{ ...TEST, history }] as never} .currencySymbol=${"€"}></maintenance-object-history-section>`);
    await waitUntil(() => el.shadowRoot!.querySelectorAll(".row").length === 2, "both rows");
    const pills = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".row .type[class*=result-]")];
    expect(pills.map((p) => [p.className.trim(), p.textContent!.trim()])).to.deep.equal([["type result-failed", "Failed"]]);
  });

  const AREA = [{ entry_id: "e1", object: { name: "Hallway", area_id: "hall" }, tasks: [{ id: TEST.id, name: TEST.name, status: "ok", history_count: 2, history: [
    { timestamp: "2026-12-01T12:00:00", type: "completed", result: "failed", notes: "no sound" },
    { timestamp: "2026-11-01T12:00:00", type: "completed", result: "passed" },
  ] }] }];

  it("the area's report prints it before the note", () => {
    const entries = mergeAreaHistory(AREA as never, (_entryId, task) => task.history ?? []);
    const labels = new Proxy({}, { get: (_t, key) => (key === "results" ? { passed: "Passed", failed: "Failed" } : String(key)) }) as AreaRecordLabels;
    const text = (n: number) => String(n);
    const doc = buildAreaRecordHtml(
      {
        areaName: "Hall", from: "2026-11-01", to: "2026-12-31", totals: areaTotals(entries), byObject: costByObject(entries, AREA),
        buckets: costBuckets(entries, { from: "2026-11-01", to: "2026-12-31" }), entries, capped: false,
      },
      labels,
      { date: (iso) => iso.slice(0, 10), cost: text, entryCost: text, duration: text, bucket: (b) => String(b.key), share: text, number: text },
      "2026-12-20T12:00:00Z",
    );
    expect(doc).to.contain("Failed · no sound");
    expect(doc).to.match(/<td[^>]*>Passed<\/td>/);
  });

  it("the area's page leads the notes cell with it", async () => {
    const { hass } = createMockHass({ handlers: { "maintenance_supporter/task/history": () => ({ history: [] }) } });
    const el = await fixture<MaintenanceAreaView>(html`
      <maintenance-area-view .hass=${hass as never} .areaKey=${"hall"} .objects=${AREA as never} .currencySymbol=${"€"} .userName=${() => null}></maintenance-area-view>`);
    await (el as unknown as { _histories: { settled(): Promise<void> } })._histories.settled();
    await el.updateComplete;
    // Wall-clock independent: all time.
    [...el.querySelectorAll<HTMLButtonElement>(".area-range-chips .filter-chip")].at(-1)!.click();
    await el.updateComplete;
    const notes = [...el.querySelectorAll(".area-history-row")].map((row) => row.querySelector("td:last-child")!.textContent!.trim());
    expect(notes).to.deep.equal(["Failed · no sound", "Passed"]);
  });
});

// ── a task that waits ─────────────────────────────────────────────────

describe("D#321: a task paused by a failed result says what it waits for", () => {
  async function page(waiting: (replaceId: string) => Record<string, unknown>) {
    resetTaskSeq();
    const replace = panelTask({ name: REPLACE.name });
    const vents = panelTask({ name: CLEAN.name, status: "paused", paused: true, paused_at: "2026-12-01T10:00:00+00:00", ...waiting(replace.id) });
    const { el } = await mountPanel([panelObj("e1", [replace, vents], "Hallway")]);
    const host = el as unknown as TaskDetailHost & { _getTask: (entryId: string, taskId: string) => MaintenanceTask | undefined };
    const box = document.createElement("div");
    const ctx = taskDetailCtx(host, "e1", vents.id);
    render(renderTaskDetail(host._getTask("e1", vents.id) as MaintenanceTask, ctx), box);
    return { box, ctx };
  }

  it("on its page, in that task's name", async () => {
    const { box, ctx } = await page((replaceId) => ({ paused_for: { [replaceId]: "2026-12-01" } }));
    expect(ctx.waitsFor).to.deep.equal([REPLACE.name]);
    expect(box.querySelector(".paused-for")!.textContent!.replace(/\s+/g, " ").trim()).to.equal("until “Replace the alarm” is done");
  });

  it("not for a pause set by hand, nor when that task is gone", async () => {
    const byHand = await page(() => ({}));
    expect(byHand.ctx.waitsFor).to.deep.equal([]);
    expect(byHand.box.querySelectorAll(".paused-for").length).to.equal(0);
    const gone = await page(() => ({ paused_for: { gone: "2026-12-01" } }));
    expect(gone.box.querySelectorAll(".paused-for").length).to.equal(0);
  });
});
