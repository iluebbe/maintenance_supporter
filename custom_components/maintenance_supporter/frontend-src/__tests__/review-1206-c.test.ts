/**
 * Review 2026-12-06 (an outside review of v2.126.0), the frontend lane's
 * second wave.
 *
 * L7f  A printable said nothing where no window opens (Home Assistant's iOS
 *      and macOS apps, a popup blocker): the print buttons seemed dead.
 * L7a  Settings: a first read that failed left "Loading…" (in English) for
 *      good, and the templates were not asked again after a failed read.
 * M27  Late answers: a save answered after its dialog was opened anew closed
 *      that new dialog and took its photos along; an open under a running
 *      save deleted that save's photos; of two rows clicked in a row the
 *      slower answer opened last; an older load of the panel landing last
 *      put the older data back.
 * F10-1 (bug review 2026-12-05), the tests it still lacked: the detail
 *      chart's guard and what the sensor rule card says for a rule on quiet
 *      days.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import "../components/complete-dialog.js";
import "../components/history-edit-dialog.js";
import "../components/qr-dialog.js";
import "../components/settings-view.js";
import "../components/task-dialog.js";
import "../maintenance-calendar-card.js";
import type { MaintenanceCompleteDialog, TaskCompletedDetail } from "../components/complete-dialog";
import type { HistoryEntryDraft, MaintenanceHistoryEditDialog } from "../components/history-edit-dialog";
import type { MaintenanceQrDialog } from "../components/qr-dialog";
import type { MaintenanceSettingsView } from "../components/settings-view";
import type { ChartPoint } from "../components/trigger-chart";
import { openCreateTaskDialog, openEditTaskDialog } from "../dialog-mount.js";
import { openHtmlInNewTab } from "../helpers/document-url.js";
import { setLocale } from "../helpers/locale-core.js";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { renderTriggerSection, type SparklineContext } from "../renderers/sparkline.js";
import type { MaintenanceTask, StatisticsPoint } from "../types";
import { createMockHass, DEFAULT_SETTINGS_RESPONSE, type SentMessage, type WsHandler } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, task as panelTask } from "./_panel-utils.js";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const REFUSED = { code: "not_allowed", message: "refused" };
const NO_TAB = "A new tab could not be opened here, and the page to print needs one. Try a browser that allows pop-ups for Home Assistant.";

/** Run `fn` with `window.open` answering `win`; returns what it was asked for. */
async function withWindowOpen(win: unknown, fn: () => Promise<void> | void): Promise<string[]> {
  const asked: string[] = [];
  const orig = window.open;
  window.open = ((url: string) => { asked.push(url); return win as Window | null; }) as typeof window.open;
  try {
    await fn();
  } finally {
    window.open = orig;
  }
  return asked;
}

/** Home Assistant's toasts, as its root hears them. */
function toasts() {
  const said: string[] = [];
  const from: EventTarget[] = [];
  const listen = (e: Event): void => {
    said.push((e as CustomEvent<{ message: string }>).detail.message);
    from.push(e.target!);
  };
  window.addEventListener("hass-notification", listen);
  return { said, from, stop: () => window.removeEventListener("hass-notification", listen) };
}

function haRoot(hass: unknown, shadow = false): HTMLElement {
  const root = document.createElement("home-assistant") as HTMLElement & { hass?: unknown };
  if (shadow) root.attachShadow({ mode: "open" });
  root.hass = hass;
  document.body.appendChild(root);
  return root;
}

afterEach(() => {
  document.querySelectorAll("home-assistant").forEach((el) => el.remove());
});

// ─── L7f: a printable without a window ──────────────────────────────────

describe("L7f: a page to print says so where no tab opens", () => {
  let realCreate: typeof URL.createObjectURL;
  let realRevoke: typeof URL.revokeObjectURL;
  let revoked: string[] = [];

  beforeEach(() => {
    revoked = [];
    realCreate = URL.createObjectURL;
    realRevoke = URL.revokeObjectURL;
    URL.createObjectURL = () => "blob:printable-1";
    URL.revokeObjectURL = (url: string) => { revoked.push(url); };
  });
  afterEach(() => {
    URL.createObjectURL = realCreate;
    URL.revokeObjectURL = realRevoke;
  });

  it("no tab at all: a toast says it, the answer is false and the page's address is given back", async () => {
    const heard = toasts();
    let shown = true;
    const asked = await withWindowOpen(null, () => { shown = openHtmlInNewTab("<p>report</p>", null, "en"); });
    heard.stop();
    expect(asked, "a tab is still tried").to.deep.equal(["blob:printable-1"]);
    expect(shown).to.equal(false);
    expect(heard.said).to.deep.equal([NO_TAB]);
    expect(revoked, "nothing will read the page").to.deep.equal(["blob:printable-1"]);
  });

  it("the tab opened inside the click is filled, and nothing is said", async () => {
    const heard = toasts();
    const tab = { closed: false, location: { href: "about:blank" } };
    let shown = false;
    const asked = await withWindowOpen(null, () => { shown = openHtmlInNewTab("<p>report</p>", tab as unknown as Window, "en"); });
    heard.stop();
    expect(shown).to.equal(true);
    expect(tab.location.href).to.equal("blob:printable-1");
    expect(asked, "no second tab").to.deep.equal([]);
    expect(heard.said).to.deep.equal([]);
    expect(revoked, "kept for the tab to load").to.deep.equal([]);
  });

  it("without a language from the caller the toast speaks Home Assistant's, from its root", async () => {
    // as locales/de.json has it (a test page loads English alone)
    setLocale("de", { print_no_tab: "Hier ließ sich kein neuer Tab öffnen, und die Druckseite braucht einen." });
    const root = haRoot({ language: "de" });
    const heard = toasts();
    await withWindowOpen(null, () => { openHtmlInNewTab("<p>report</p>"); });
    heard.stop();
    expect(heard.said).to.deep.equal(["Hier ließ sich kein neuer Tab öffnen, und die Druckseite braucht einen."]);
    expect(heard.from[0] === root, "sent where Home Assistant listens").to.equal(true);
  });

  const QR = {
    svg_data_uri: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%2F%3E",
    url: "https://ha.example/maintenance-supporter?entry_id=e1",
    label: { object_name: "Pump", manufacturer: "", model: "", task_name: "Filter" },
  };

  async function qrDialog() {
    const { hass } = createMockHass({
      handlers: {
        "maintenance_supporter/qr/generate": () => QR,
        "maintenance_supporter/object": () => ({ tasks: [{ id: "t1" }] }),
      },
    });
    const el = await fixture<MaintenanceQrDialog>(html`<maintenance-qr-dialog .hass=${hass} .lang=${"en"}></maintenance-qr-dialog>`);
    el.openForTask("e1", "t1", "Pump", "Filter");
    await waitUntil(() => el.shadowRoot!.querySelectorAll("img.qr-image").length === 2, "the codes are drawn");
    const buttons = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")];
    const print = (): void => buttons[buttons.length - 1].click();
    const note = (): string => el.shadowRoot!.querySelector(".content > .error")?.textContent?.trim() ?? "";
    return { el, print, note };
  }

  it("the QR dialog: Print without a window says so in the dialog, and the codes stay", async () => {
    // (The server of this test keeps no page to print: phase3-print-link
    // has the case where it does.)
    const { el, print, note } = await qrDialog();
    await withWindowOpen(null, print);
    await waitUntil(() => note() === NO_TAB, "said in the dialog");
    expect(el.shadowRoot!.querySelectorAll("img.qr-image").length, "still there, with their downloads").to.equal(2);
    expect(el.shadowRoot!.querySelectorAll(".dl-btn").length).to.equal(2);
  });

  it("the QR dialog: with a window the sheet is written and nothing is said; a note from before goes", async () => {
    const { el, print, note } = await qrDialog();
    await withWindowOpen(null, print);
    await waitUntil(() => note() === NO_TAB, "said in the dialog");

    let written = "";
    const win = { document: { write: (s: string) => { written += s; }, close: () => undefined } };
    await withWindowOpen(win, print);
    await el.updateComplete;
    expect(written).to.contain("Pump");
    expect(note(), "the window opened this time").to.equal("");
  });
});

// ─── L7a: the settings page's first read ────────────────────────────────

describe("L7a: the settings page says when its first read failed, and asks again", () => {
  const SETTINGS = "maintenance_supporter/settings";
  const TEMPLATES = "maintenance_supporter/templates";
  const asked = (sent: SentMessage[], type: string): number => sent.filter((m) => m.type === type).length;

  async function settingsView(handlers: Record<string, WsHandler>, language = "en") {
    invalidateSettingsCache();
    const { hass, sent } = createMockHass({ handlers, language });
    const el = await fixture<MaintenanceSettingsView>(
      html`<maintenance-settings-view .hass=${hass} .features=${DEFAULT_SETTINGS_RESPONSE.features}></maintenance-settings-view>`,
    );
    return { el, sent };
  }

  it("a failed read shows a line and a button, not a page that loads for good", async () => {
    const up = { now: false };
    const { el, sent } = await settingsView({
      [SETTINGS]: () => {
        if (!up.now) throw { code: "unknown_command", message: "Unknown command." };
        return DEFAULT_SETTINGS_RESPONSE;
      },
    });
    await waitUntil(() => el.shadowRoot!.querySelector(".settings-load-error"), "the failure is said");
    expect(el.shadowRoot!.querySelector(".settings-load-error")!.textContent!.trim()).to.equal("The settings could not be loaded.");
    expect(el.shadowRoot!.querySelector(".settings-loading") === null, "no Loading… beside it").to.equal(true);
    const retry = el.shadowRoot!.querySelector<HTMLButtonElement>("button.settings-retry")!;
    expect(retry.textContent!.trim()).to.equal("Try again");

    // Still refused: the line is back after the second try.
    retry.click();
    await waitUntil(() => asked(sent, SETTINGS) === 2, "asked again");
    await waitUntil(() => el.shadowRoot!.querySelector(".settings-load-error"), "said again");

    up.now = true;
    el.shadowRoot!.querySelector<HTMLButtonElement>("button.settings-retry")!.click();
    await waitUntil(() => el.shadowRoot!.querySelector('[data-section="settings"]'), "the page is drawn");
    expect(el.shadowRoot!.querySelector(".settings-load-error") === null, "the line is gone").to.equal(true);
    expect(asked(sent, SETTINGS)).to.equal(3);
  });

  it("while it loads it says so in the person's language", async () => {
    // as locales/de.json has it (a test page loads English alone)
    setLocale("de", { loading: "Laden…" });
    const gate = deferred<unknown>();
    const { el } = await settingsView({ [SETTINGS]: () => gate.promise }, "de");
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".settings-loading")!.textContent!.trim()).to.equal("Laden…");
    gate.resolve(DEFAULT_SETTINGS_RESPONSE);
    await waitUntil(() => el.shadowRoot!.querySelector('[data-section="settings"]'), "the page is drawn");
  });

  it("the templates: a failed read is asked again by a later draw, after a pause", async () => {
    const up = { now: false };
    const { el, sent } = await settingsView({
      [TEMPLATES]: () => {
        if (!up.now) throw { code: "unknown_command", message: "Unknown command." };
        return { templates: [{ id: "tpl1", name: "Descale", category: "kitchen" }], categories: { kitchen: { name_en: "Kitchen" } } };
      },
    });
    await waitUntil(() => el.shadowRoot!.querySelector('[data-section="templates"]'), "the page is drawn");
    await tick();
    expect(asked(sent, TEMPLATES), "asked once").to.equal(1);
    expect(el.shadowRoot!.querySelectorAll(".tpl-group").length).to.equal(0);

    // Home Assistant draws the page with every state change: not a request each.
    up.now = true;
    for (let i = 0; i < 3; i++) {
      el.requestUpdate();
      await el.updateComplete;
    }
    await tick();
    expect(asked(sent, TEMPLATES), "not within the pause").to.equal(1);

    // The pause is over.
    const view = el as unknown as { _templatesRetryAt: number };
    expect(view._templatesRetryAt > Date.now(), "a pause was set").to.equal(true);
    view._templatesRetryAt = Date.now() - 1;
    el.requestUpdate();
    await waitUntil(() => el.shadowRoot!.querySelectorAll(".tpl-group").length === 1, "the templates are drawn");
    expect(asked(sent, TEMPLATES)).to.equal(2);

    // Read now: further draws ask nothing.
    el.requestUpdate();
    await el.updateComplete;
    await tick();
    expect(asked(sent, TEMPLATES)).to.equal(2);
  });
});

// ─── M27: the dialogs and a save answered late ──────────────────────────

const DISCARD = "maintenance_supporter/documents/discard_upload";
const discards = (sent: SentMessage[]) => sent.filter((m) => m.type === DISCARD).map((m) => ({ entry_id: m.entry_id, doc_id: m.doc_id }));

/** The multipart upload route, answering with these document ids in turn. */
function stubUpload(ids: string[]) {
  const realFetch = window.fetch;
  let n = 0;
  window.fetch = (async () => ({ ok: true, status: 200, json: async () => ({ id: ids[n++] ?? `up-${n}` }) }) as Response) as typeof window.fetch;
  return () => { window.fetch = realFetch; };
}

async function upload(el: HTMLElement, id: string, tile: string): Promise<void> {
  const restore = stubUpload([id]);
  try {
    const before = el.shadowRoot!.querySelectorAll(tile).length;
    const input = el.shadowRoot!.querySelector<HTMLInputElement>('.photo-pick-gallery input[type="file"]')!;
    const dt = new DataTransfer();
    dt.items.add(new File(["png"], `${id}.png`, { type: "image/png" }));
    input.files = dt.files;
    input.dispatchEvent(new Event("change"));
    await waitUntil(() => el.shadowRoot!.querySelectorAll(tile).length === before + 1, `${id} is uploaded`);
  } finally {
    restore();
  }
}

describe("M27: the complete dialog opened anew while its completion is on its way", () => {
  const COMPLETE = "maintenance_supporter/task/complete";

  async function completing(answer: WsHandler) {
    const { hass, sent } = createMockHass({ handlers: { [COMPLETE]: answer } });
    const el = await fixture<MaintenanceCompleteDialog>(html`
      <maintenance-complete-dialog .hass=${hass} .entryId=${"entry1"} .taskId=${"task1"}
        .taskName=${"Filter"} .lang=${"en"}></maintenance-complete-dialog>
    `);
    el.open();
    await el.updateComplete;
    await upload(el, "up-1", ".photo-preview");
    const buttons = (): HTMLElement[] => [...el.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")];
    const cancel = (): void => buttons()[0].click();
    const done: TaskCompletedDetail[] = [];
    el.addEventListener("task-completed", (e) => done.push((e as CustomEvent<TaskCompletedDetail>).detail));
    buttons()[buttons().length - 1].click();
    await waitUntil(() => sent.some((m) => m.type === COMPLETE), "the completion is on its way");
    /** What an opener does for the next task. */
    const openNext = async (): Promise<void> => {
      el.entryId = "entry2";
      el.taskId = "task2";
      el.taskName = "Hinge";
      el.open();
      await el.updateComplete;
    };
    const isOpen = (): boolean => el.shadowRoot!.querySelector("ha-dialog") !== null;
    const previews = (): number => el.shadowRoot!.querySelectorAll(".photo-preview").length;
    const errorLine = (): string => (el as unknown as { _error: string })._error;
    return { el, sent, cancel, done, openNext, isOpen, previews, errorLine };
  }

  it("opened for another task: the first task's photos stay, and its answer leaves the new dialog alone", async () => {
    const gate = deferred<unknown>();
    const { el, sent, cancel, done, openNext, isOpen, previews } = await completing(() => gate.promise);
    await openNext();
    expect(discards(sent), "nothing is deleted under the running completion").to.deep.equal([]);
    expect(previews(), "the new dialog starts without photos").to.equal(0);
    await upload(el, "up-2", ".photo-preview");

    gate.resolve({ success: true, undo: true });
    await waitUntil(() => done.length === 1, "the completion is reported");
    await tick();
    await el.updateComplete;
    expect(done[0], "for the task it was sent for").to.deep.equal({ entryId: "entry1", taskId: "task1", taskName: "Filter", undo: true });
    expect(sent.find((m) => m.type === COMPLETE)!.photo_doc_ids).to.deep.equal(["up-1"]);
    expect(isOpen(), "the second task's dialog is still open").to.equal(true);
    expect(previews(), "with its photo").to.equal(1);
    expect(discards(sent)).to.deep.equal([]);

    // Its photo session is alive: cancelling discards its own upload.
    cancel();
    await tick();
    expect(discards(sent)).to.deep.equal([{ entry_id: "entry2", doc_id: "up-2" }]);
  });

  it("opened for another task and the server refuses: the first task's photos are discarded, the reason is a toast", async () => {
    const gate = deferred<unknown>();
    const { el, sent, done, openNext, isOpen, previews, errorLine } = await completing(() => gate.promise);
    await openNext();
    await upload(el, "up-2", ".photo-preview");
    const heard = toasts();

    gate.reject(REFUSED);
    await waitUntil(() => discards(sent).length === 1, "the refused completion discards its photos");
    await tick();
    await el.updateComplete;
    heard.stop();
    expect(discards(sent), "against the object they went to").to.deep.equal([{ entry_id: "entry1", doc_id: "up-1" }]);
    expect(done).to.deep.equal([]);
    expect(isOpen()).to.equal(true);
    expect(previews(), "the second task keeps its photo").to.equal(1);
    expect(errorLine(), "no error under the second task").to.equal("");
    expect(heard.said.length, "said once, where it is seen").to.equal(1);
  });

  it("closed and opened again before the answer: the answer does not close it or end its photo session", async () => {
    const gate = deferred<unknown>();
    const { el, sent, cancel, done, isOpen, previews } = await completing(() => gate.promise);
    cancel();
    await el.updateComplete;
    expect(isOpen()).to.equal(false);
    el.open(); // the same task again
    await el.updateComplete;
    expect(isOpen()).to.equal(true);
    expect(discards(sent), "the first save still carries its photo").to.deep.equal([]);
    await upload(el, "up-2", ".photo-preview");

    gate.resolve({ success: true });
    await waitUntil(() => done.length === 1, "the completion is reported");
    await tick();
    await el.updateComplete;
    expect(isOpen(), "still open").to.equal(true);
    expect(previews()).to.equal(1);
    cancel();
    await tick();
    expect(discards(sent), "only what the second dialog uploaded").to.deep.equal([{ entry_id: "entry1", doc_id: "up-2" }]);
  });

  it("the second dialog closed while the first completion still runs: its own photos are discarded at once", async () => {
    const gate = deferred<unknown>();
    const { el, sent, cancel, openNext } = await completing(() => gate.promise);
    await openNext();
    await upload(el, "up-2", ".photo-preview");
    cancel();
    await tick();
    expect(discards(sent), "the running save is not its save").to.deep.equal([{ entry_id: "entry2", doc_id: "up-2" }]);
    gate.resolve({ success: true });
    await tick();
    expect(discards(sent), "the first task's photo is attached").to.deep.equal([{ entry_id: "entry2", doc_id: "up-2" }]);
  });
});

describe("M27: the history edit dialog opened anew while its write is on its way", () => {
  const UPDATE = "maintenance_supporter/task/history/update";
  const DELETE = "maintenance_supporter/task/history/delete";
  const DRAFT: HistoryEntryDraft = {
    entry_id: "e1", task_id: "t1",
    original_timestamp: "2026-08-01T10:00:00",
    type: "completed", timestamp: "2026-08-01T10:00:00",
    notes: null, cost: null, duration: null, completed_by: null,
  };
  const OTHER: HistoryEntryDraft = { ...DRAFT, entry_id: "e2", task_id: "t2", original_timestamp: "2026-09-01T10:00:00", timestamp: "2026-09-01T10:00:00" };
  const CONFIRM = "maintenance-confirm-dialog[data-ms-lovelace-confirm]";

  afterEach(() => { document.querySelectorAll(CONFIRM).forEach((el) => el.remove()); });

  async function editing(answers: Record<string, WsHandler>) {
    const { hass, sent } = createMockHass({
      handlers: {
        "maintenance_supporter/parts/overview": () => ({ parts: [] }),
        "auth/sign_path": () => ({ path: "/api/maintenance_supporter/document/x?authSig=y" }),
        ...answers,
      },
    });
    const el = await fixture<MaintenanceHistoryEditDialog>(html`
      <maintenance-history-edit-dialog .hass=${hass}></maintenance-history-edit-dialog>
    `);
    el.openEdit({ ...DRAFT });
    await el.updateComplete;
    await upload(el, "n1", ".photo-tile");
    const priv = el as unknown as { _save(): Promise<void>; _delete(): Promise<void>; _draft: HistoryEntryDraft | null; _error: string };
    const saved: Array<Record<string, unknown>> = [];
    el.addEventListener("history-entry-saved", (e) => saved.push((e as CustomEvent<Record<string, unknown>>).detail));
    const openOther = async (): Promise<void> => {
      el.openEdit({ ...OTHER });
      await el.updateComplete;
    };
    const isOpen = (): boolean => el.shadowRoot!.querySelector(".dialog") !== null;
    const tiles = (): number => el.shadowRoot!.querySelectorAll(".photo-tile").length;
    /** Answer the delete question once it stands. */
    const answerConfirm = async (): Promise<void> => {
      await waitUntil(() => document.querySelector(CONFIRM), "the question is asked");
      (document.querySelector(CONFIRM) as unknown as { _confirmAction(): void })._confirmAction();
    };
    return { el, sent, priv, saved, openOther, isOpen, tiles, answerConfirm };
  }

  it("closed and opened for another entry before the answer: the save's end leaves the new dialog alone", async () => {
    const gate = deferred<unknown>();
    const { el, sent, priv, saved, openOther, isOpen, tiles } = await editing({ [UPDATE]: () => gate.promise });
    const saving = priv._save();
    await waitUntil(() => sent.some((m) => m.type === UPDATE), "the save is on its way");
    el.close();
    await openOther();
    await upload(el, "n2", ".photo-tile");
    expect(discards(sent)).to.deep.equal([]);

    gate.resolve({ success: true });
    await saving;
    await tick();
    await el.updateComplete;
    expect(saved.map((d) => d.entry_id), "reported for the entry it was sent for").to.deep.equal(["e1"]);
    expect(isOpen(), "the other entry's dialog is still open").to.equal(true);
    expect(priv._draft?.entry_id).to.equal("e2");
    expect(tiles(), "with its photo").to.equal(1);
    expect(discards(sent), "the saved photo is attached").to.deep.equal([]);

    // Its photo session is alive: closing discards its own upload.
    el.close();
    await tick();
    expect(discards(sent)).to.deep.equal([{ entry_id: "e2", doc_id: "n2" }]);
  });

  it("opened for another entry under a save the server refuses: the first entry's upload is discarded, the reason is a toast", async () => {
    const gate = deferred<unknown>();
    const { el, sent, priv, saved, openOther, isOpen } = await editing({ [UPDATE]: () => gate.promise });
    const saving = priv._save();
    await waitUntil(() => sent.some((m) => m.type === UPDATE), "the save is on its way");
    await openOther(); // without a close in between
    expect(discards(sent), "not deleted under the running save").to.deep.equal([]);
    const heard = toasts();

    gate.reject(REFUSED);
    await saving;
    await waitUntil(() => discards(sent).length === 1, "the refused save discards its upload");
    await el.updateComplete;
    heard.stop();
    expect(discards(sent)).to.deep.equal([{ entry_id: "e1", doc_id: "n1" }]);
    expect(saved).to.deep.equal([]);
    expect(isOpen()).to.equal(true);
    expect(priv._error, "no error under the other entry").to.equal("");
    expect(heard.said.length).to.equal(1);
  });

  it("the second dialog closed while the first save still runs: its own upload is discarded at once", async () => {
    const gate = deferred<unknown>();
    const { el, sent, priv, openOther } = await editing({ [UPDATE]: () => gate.promise });
    const saving = priv._save();
    await waitUntil(() => sent.some((m) => m.type === UPDATE), "the save is on its way");
    await openOther();
    await upload(el, "n2", ".photo-tile");
    el.close();
    await tick();
    expect(discards(sent), "the running save is not its save").to.deep.equal([{ entry_id: "e2", doc_id: "n2" }]);
    gate.resolve({ success: true });
    await saving;
    await tick();
    expect(discards(sent), "the first entry's photo is attached").to.deep.equal([{ entry_id: "e2", doc_id: "n2" }]);
  });

  it("deleted, then closed and opened for another entry: the delete's end does not close the new dialog", async () => {
    const gate = deferred<unknown>();
    const { el, sent, priv, saved, openOther, isOpen, answerConfirm } = await editing({ [DELETE]: () => gate.promise });
    const deleting = priv._delete();
    await answerConfirm();
    await waitUntil(() => sent.some((m) => m.type === DELETE), "the delete is on its way");
    el.close();
    await openOther();

    gate.resolve({ success: true });
    await deleting;
    await tick();
    await el.updateComplete;
    expect(saved, "reported for the entry that was deleted").to.deep.equal([{ entry_id: "e1", task_id: "t1", deleted: true }]);
    expect(isOpen(), "the other entry's dialog is still open").to.equal(true);
    expect(priv._draft?.entry_id).to.equal("e2");
    expect(discards(sent), "the deleted entry's unsaved upload is named by nothing").to.deep.equal([{ entry_id: "e1", doc_id: "n1" }]);
  });

  it("opened for another entry while the delete question stands: nothing is deleted", async () => {
    const { el, sent, priv, openOther, isOpen, answerConfirm } = await editing({});
    const deleting = priv._delete();
    await waitUntil(() => document.querySelector(CONFIRM), "the question is asked");
    await openOther();
    await answerConfirm();
    await deleting;
    await tick();
    expect(sent.filter((m) => m.type === DELETE), "the answer was about the entry shown before").to.deep.equal([]);
    expect(isOpen()).to.equal(true);
    expect(priv._draft?.entry_id).to.equal("e2");
    el.close();
  });

  it("opened for another entry over one being edited: what was uploaded for the first is discarded", async () => {
    const { el, sent, openOther, tiles } = await editing({});
    await openOther();
    await tick();
    expect(discards(sent)).to.deep.equal([{ entry_id: "e1", doc_id: "n1" }]);
    expect(tiles()).to.equal(0);
    el.close();
  });
});

// ─── M27: two rows clicked in a row ─────────────────────────────────────

describe("M27: of two clicks in a row, the one clicked last opens", () => {
  const OBJECT = "maintenance_supporter/object";
  const STAMP = "2026-09-01T10:00:00+00:00";

  /** Home Assistant with an object read that is slow for "slow" alone. */
  function hassWithSlowObject(slow: Promise<unknown>, answer: (entryId: string) => unknown) {
    invalidateSettingsCache();
    const { hass, sent } = createMockHass({
      handlers: {
        [OBJECT]: async (m) => {
          if (m.entry_id === "slow") await slow;
          return answer(m.entry_id as string);
        },
        "maintenance_supporter/task/history": () => ({ history: [] }),
        "maintenance_supporter/statistics": () => ({}),
      },
    });
    (hass as unknown as { user: unknown }).user = { id: "a1", is_admin: true };
    return { hass, sent };
  }
  const withHistory = (entryId: string) => ({
    entry_id: entryId, object: { id: `o-${entryId}`, name: entryId },
    tasks: [{ id: "t1", name: "Task", type: "custom", history: [{ timestamp: STAMP, type: "completed" }] }],
  });

  afterEach(() => {
    document.querySelectorAll("maintenance-task-dialog, maintenance-history-edit-dialog").forEach((el) => el.remove());
  });

  it("the task editor from a dashboard: the slower answer does not open over the later click", async () => {
    const gate = deferred<unknown>();
    const { hass } = hassWithSlowObject(gate.promise, (entryId) => ({ tasks: [{ id: "t1", name: `Task of ${entryId}` }] }));
    haRoot(hass, true);
    const opened: string[] = [];
    const dlg = document.createElement("maintenance-task-dialog") as HTMLElement & { openEdit: (entryId: string, task: unknown) => Promise<void> };
    dlg.openEdit = async (entryId: string) => { opened.push(entryId); };
    document.body.appendChild(dlg);

    expect(openEditTaskDialog("slow", "t1")).to.equal(true);
    expect(openEditTaskDialog("fast", "t1")).to.equal(true);
    await waitUntil(() => opened.length === 1, "the later click opens");
    gate.resolve(null);
    await tick(60);
    expect(opened).to.deep.equal(["fast"]);

    // A single click still opens, however long it takes.
    const alone = deferred<unknown>();
    const second = hassWithSlowObject(alone.promise, (entryId) => ({ tasks: [{ id: "t1", name: `Task of ${entryId}` }] }));
    (document.querySelector("home-assistant") as HTMLElement & { hass: unknown }).hass = second.hass;
    openEditTaskDialog("slow", "t1");
    await tick(40);
    alone.resolve(null);
    await waitUntil(() => opened.length === 2, "the only click opens");
    expect(opened[1]).to.equal("slow");
  });

  it("the task editor from a dashboard: a task still being read does not open over the form for a new task", async () => {
    const gate = deferred<unknown>();
    const { hass, sent } = hassWithSlowObject(gate.promise, (entryId) => ({ tasks: [{ id: "t1", name: `Task of ${entryId}` }] }));
    haRoot(hass, true);
    const opened: string[] = [];
    const dlg = document.createElement("maintenance-task-dialog") as HTMLElement & {
      openEdit: (entryId: string, task: unknown) => Promise<void>; openCreate: (entryId: string) => void;
    };
    dlg.openEdit = async (entryId: string) => { opened.push(`edit ${entryId}`); };
    dlg.openCreate = (entryId: string) => { opened.push(`new in ${entryId}`); };
    document.body.appendChild(dlg);

    openEditTaskDialog("slow", "t1");
    await waitUntil(() => sent.some((m) => m.type === OBJECT), "the task is being read");
    openCreateTaskDialog("e9");
    await waitUntil(() => opened.length === 1, "the form opens");
    gate.resolve(null);
    await tick(60);
    expect(opened).to.deep.equal(["new in e9"]);
  });

  it("the calendar card: a past entry read slowly does not open over the one clicked after it", async () => {
    const gate = deferred<unknown>();
    const { hass, sent } = hassWithSlowObject(gate.promise, withHistory);
    const card = document.createElement("maintenance-supporter-calendar-card") as HTMLElement & {
      setConfig: (c: unknown) => void; hass: unknown; _onEventClick: (ev: unknown) => void;
    };
    card.setConfig({ type: "custom:maintenance-supporter-calendar-card" });
    card.hass = hass;
    document.body.appendChild(card);
    // No Home Assistant root here: the editor cannot mount and the card
    // hands the entry on as an event, which says what would have opened.
    const handedOn: string[] = [];
    card.addEventListener("ll-custom", (e) => {
      const d = (e as CustomEvent<{ type: string; entry_id: string }>).detail;
      if (d.type === "maintenance-supporter:edit-history") handedOn.push(d.entry_id);
    });
    try {
      await waitUntil(() => sent.some((m) => m.type === "maintenance_supporter/objects"), "the card loaded", { timeout: 2000 });
      card._onEventClick({ entry_id: "slow", task_id: "t1", history_timestamp: STAMP });
      // Nothing opens, so another event is clicked.
      await waitUntil(() => sent.some((m) => m.type === OBJECT && m.entry_id === "slow"), "the first entry is being read");
      card._onEventClick({ entry_id: "fast", task_id: "t1", history_timestamp: STAMP });
      await waitUntil(() => handedOn.length === 1, "the later click opens");
      gate.resolve(null);
      await tick(60);
      expect(handedOn).to.deep.equal(["fast"]);
    } finally {
      card.remove();
    }
  });

  it("the dashboard strategy: the same for its edit-history action", async () => {
    const gate = deferred<unknown>();
    const { hass } = hassWithSlowObject(gate.promise, withHistory);
    haRoot(hass);
    await import("../maintenance-dashboard-strategy.js"); // registers the document's handler
    const opened: string[] = [];
    const dlg = document.createElement("maintenance-history-edit-dialog") as HTMLElement & { openEdit: (draft: HistoryEntryDraft) => void };
    dlg.openEdit = (draft: HistoryEntryDraft) => { opened.push(draft.entry_id); };
    document.body.appendChild(dlg);
    const fire = (entryId: string): void => {
      document.dispatchEvent(new CustomEvent("ll-custom", {
        detail: { type: "maintenance-supporter:edit-history", entry_id: entryId, task_id: "t1", original_timestamp: STAMP },
        bubbles: true, composed: true,
      }));
    };
    fire("slow");
    fire("fast");
    await waitUntil(() => opened.length === 1, "the later click opens", { timeout: 4000 });
    gate.resolve(null);
    await tick(60);
    expect(opened).to.deep.equal(["fast"]);
  });

  it("the dashboard strategy: a read that fails late does not take the page away from the later dialog (follow-up F5)", async () => {
    const before = location.href;
    let left = 0;
    const note = (): void => { left += 1; };
    window.addEventListener("location-changed", note);
    const fire = (entryId: string): void => {
      document.dispatchEvent(new CustomEvent("ll-custom", {
        detail: { type: "maintenance-supporter:edit-history", entry_id: entryId, task_id: "t1", original_timestamp: STAMP },
        bubbles: true, composed: true,
      }));
    };
    const opened: string[] = [];
    const dlg = document.createElement("maintenance-history-edit-dialog") as HTMLElement & { openEdit: (draft: HistoryEntryDraft) => void };
    dlg.openEdit = (draft: HistoryEntryDraft) => { opened.push(draft.entry_id); };
    document.body.appendChild(dlg);
    try {
      const gate = deferred<unknown>();
      const { hass } = hassWithSlowObject(gate.promise, withHistory);
      haRoot(hass);
      await import("../maintenance-dashboard-strategy.js");
      fire("slow");
      fire("fast");
      await waitUntil(() => opened.length === 1, "the later click opens", { timeout: 4000 });
      gate.reject({ code: "unknown_error", message: "gone" });
      await tick(60);
      expect(left, "the page went to the panel under the open dialog").to.equal(0);
      expect(location.href).to.equal(before);

      // A read that fails with nothing asked after it still goes to the panel.
      document.querySelectorAll("home-assistant").forEach((el) => el.remove());
      const alone = deferred<unknown>();
      haRoot(hassWithSlowObject(alone.promise, withHistory).hass);
      fire("slow");
      await tick(30);
      alone.reject({ code: "unknown_error", message: "gone" });
      await waitUntil(() => left === 1, "the fallback of a failed read", { timeout: 2000 });
    } finally {
      window.removeEventListener("location-changed", note);
      history.replaceState(null, "", before);
    }
  });
});

// ─── M27: the panel's loads ─────────────────────────────────────────────

describe("M27: an older load of the panel that lands last is not taken", () => {
  beforeEach(() => {
    resetTaskSeq();
    invalidateSettingsCache();
    const host = window as unknown as Record<string, unknown>;
    delete host.__msObjectsFetch;
    delete host.__msStatisticsFetch;
    localStorage.removeItem("msp-objects-cache");
  });

  it("the newer answer stays; a single load is taken as ever", async () => {
    const answers: Array<() => unknown> = [];
    const first = [obj("e1", [panelTask()], "At first")];
    const { el } = await mountPanel(first, {
      "maintenance_supporter/objects": () => (answers.length ? answers.shift()!() : { objects: first }),
    });
    const panel = el as unknown as { _loadData(): Promise<void>; _objects: Array<{ object: { name: string } }> };
    const names = (): string[] => panel._objects.map((o) => o.object.name);
    expect(names()).to.deep.equal(["At first"]);

    const slow = deferred<unknown>();
    answers.push(() => slow.promise, () => ({ objects: [obj("e1", [panelTask()], "Newer")] }));
    const older = panel._loadData();
    const newer = panel._loadData();
    await newer;
    expect(names(), "the newer load is in").to.deep.equal(["Newer"]);

    slow.resolve({ objects: [obj("e1", [panelTask()], "Older")] });
    await older;
    expect(names(), "the older answer landed last and is dropped").to.deep.equal(["Newer"]);

    answers.push(() => ({ objects: [obj("e1", [panelTask()], "Later")] }));
    await panel._loadData();
    expect(names(), "the next load is taken").to.deep.equal(["Later"]);

    // An answer in hand is drawn although a newer load is still out: loads
    // asked faster than they answer must not leave the page standing.
    const out = deferred<unknown>();
    answers.push(() => ({ objects: [obj("e1", [panelTask()], "In hand")] }), () => out.promise);
    const quick = panel._loadData();
    const pending = panel._loadData();
    await quick;
    expect(names(), "taken while the newer one is out").to.deep.equal(["In hand"]);
    out.resolve({ objects: [obj("e1", [panelTask()], "Newest")] });
    await pending;
    expect(names()).to.deep.equal(["Newest"]);
    el.remove();
  });
});

// ─── F10-1: the tests it lacked ─────────────────────────────────────────

describe("F10-1: a rule on quiet days in the sensor rule card", () => {
  const DAY = 86400e3;
  const METER = "sensor.water_meter";

  function ctx(stats: number[] | null): SparklineContext {
    const detailStatsData = new Map<string, StatisticsPoint[]>();
    if (stats) detailStatsData.set(METER, stats.map((val, i) => ({ ts: Date.now() - (stats.length - i) * DAY, val })) as StatisticsPoint[]);
    return {
      lang: "en",
      detailStatsData,
      hasStatsService: true,
      isCounterEntity: () => false,
      rangeDays: 30,
      setRangeDays: () => undefined,
      hideOutliers: false,
      setHideOutliers: () => undefined,
    };
  }
  const sensorTask = (type: string, more: Record<string, unknown> = {}): MaintenanceTask => ({
    id: "t1", name: "Task", history: [], trigger_active: false,
    trigger_config: { type, entity_ids: [METER], trigger_idle_days: 7, trigger_above: 5000 },
    trigger_entity_info: { entity_id: METER, friendly_name: "Water meter", unit_of_measurement: "m³" },
    trigger_current_value: 2.37,
    ...more,
  }) as unknown as MaintenanceTask;

  async function card(t: MaintenanceTask, c: SparklineContext): Promise<HTMLElement> {
    const host = await fixture<HTMLDivElement>(html`<div></div>`);
    render(renderTriggerSection(t, c), host);
    return host;
  }
  const chartValues = (host: HTMLElement): number[] =>
    ((host.querySelector("maintenance-trigger-chart") as unknown as { points: ChartPoint[] } | null)?.points ?? []).map((p) => p.val);

  it("the chart: the meter's series ends at its last reading, not at the days of quiet", async () => {
    const series = [1520.1, 1521.7, 1523.4];
    expect(chartValues(await card(sensorTask("idle"), ctx(series))), "the meter alone").to.deep.equal(series);
    expect(chartValues(await card(sensorTask("threshold"), ctx(series))), "a threshold adds its reading of now").to.deep.equal([...series, 2.37]);
  });

  it("the chart without statistics: the days noted at each firing run on to today's", async () => {
    const history = [
      { type: "triggered", timestamp: new Date(Date.now() - 20 * DAY).toISOString(), trigger_value: 7 },
      { type: "triggered", timestamp: new Date(Date.now() - 5 * DAY).toISOString(), trigger_value: 7.2 },
    ];
    expect(chartValues(await card(sensorTask("idle", { history }), ctx([])))).to.deep.equal([7, 7.2, 2.37]);
  });

  // The card has no value row of its own (the one that read "2.37 m³" for
  // the days of quiet went with the classic card): the sensor's row says the
  // rule, and the days in it must not wear the meter's unit either.
  it("the sensor row says days, without the meter's unit", async () => {
    const idle = await card(sensorTask("idle"), ctx(null));
    const rule = idle.querySelector(".sensor-row .sensor-cond")!.textContent!.trim();
    expect(rule).to.equal("no change for 7 days");
    expect(idle.querySelector(".trigger-card")!.textContent, "the days of quiet are no reading of the meter").to.not.match(/2[.,]3\d?\s*m³/);

    const threshold = await card(sensorTask("threshold"), ctx(null));
    const limit = threshold.querySelector(".sensor-row .sensor-cond")!.textContent!.trim();
    expect(limit).to.not.contain("day");
    expect(limit, "a threshold keeps the unit").to.contain("m³");
  });
});
