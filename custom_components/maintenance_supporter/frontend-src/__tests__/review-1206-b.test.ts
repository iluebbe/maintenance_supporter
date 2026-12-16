/**
 * Review 2026-12-06 (an outside review of v2.126.0, each finding verified):
 * the frontend lane.
 *
 * H14  The battery roster's 30-day history (sparklines, "record
 *      replacement") loaded only from the roster's toggle, and Home
 *      Assistant's expansion panel fires none for a panel that starts open.
 * H15  Home Assistant's dropdown (ms-ha-select) bound with `live` kept
 *      showing a pick the server refused.
 * H16  Closing the complete dialog or the history edit dialog while its save
 *      was running deleted the photos that save was attaching.
 * H17  The photo previews of a saved or cancelled dialog stayed in memory.
 * H18  The task's documents: while the next task's list loaded, the
 *      documents of the task shown before stayed on offer.
 * H19  The parts list dropped the read after a booking when the minute's
 *      refresh was out, and that older answer drew the old stock.
 * M22  Settings: the other list settings lost the first of two quick changes
 *      (the weekend's days and the people's lists were fixed on 2026-12-05).
 *
 * The H14 tests on Home Assistant's expansion panel and all of H15 are the
 * last in this file: they register stand-ins for Home Assistant's elements,
 * and a page cannot unregister one. Everything before them reads the plain
 * markup the wrappers draw where an element is missing.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import "../components/battery-fleet-section.js";
import "../components/complete-dialog.js";
import "../components/history-edit-dialog.js";
import "../components/parts-list.js";
import "../components/settings-view.js";
import "../components/task-documents.js";
import type { MaintenanceBatteryFleetSection } from "../components/battery-fleet-section";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import type { HistoryEntryDraft, MaintenanceHistoryEditDialog } from "../components/history-edit-dialog";
import type { MsHaSelect } from "../components/ms-ha-select";
import type { MaintenancePartsList, PartListRow } from "../components/parts-list";
import type { MaintenanceSettingsView } from "../components/settings-view";
import type { MaintenanceTaskDocuments } from "../components/task-documents";
import { DEFAULT_OBJECTS_TABLE_COLUMNS, OBJECT_COLUMNS } from "../helpers/object-columns.js";
import { AVATAR_PALETTE } from "../helpers/person.js";
import { PhotoUploadController } from "../helpers/photo-upload-controller.js";
import { selectField } from "../helpers/select-field.js";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { createMockHass, DEFAULT_FEATURES, DEFAULT_SETTINGS_RESPONSE, type SentMessage, type WsHandler } from "./_test-utils.js";

/** Home Assistant's components do not exist in the test runner: a bare
 *  stand-in, registered by the tests at the end of this file. From then on
 *  every wrapper in this page draws Home Assistant's element. */
function standIn(tag: string, ctor: CustomElementConstructor = class extends HTMLElement {}): void {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const ADMIN = { id: "u_admin", name: "Admin", is_admin: true };
const REFUSED = { code: "not_allowed", message: "refused" };

const DISCARD = "maintenance_supporter/documents/discard_upload";
const discards = (sent: SentMessage[]) => sent.filter((m) => m.type === DISCARD).map((m) => ({ entry_id: m.entry_id, doc_id: m.doc_id }));

/** The multipart upload route, answering with these document ids in turn. */
function stubUpload(ids: string[]) {
  const realFetch = window.fetch;
  let n = 0;
  window.fetch = (async () => ({ ok: true, status: 200, json: async () => ({ id: ids[n++] ?? `up-${n}` }) }) as Response) as typeof window.fetch;
  return () => { window.fetch = realFetch; };
}

const GALLERY = '.photo-pick-gallery input[type="file"]';

function pickFiles(root: ParentNode, names: string[]): void {
  const input = root.querySelector<HTMLInputElement>(GALLERY)!;
  const dt = new DataTransfer();
  for (const name of names) dt.items.add(new File(["png"], name, { type: "image/png" }));
  input.files = dt.files;
  input.dispatchEvent(new Event("change"));
}

afterEach(() => {
  localStorage.removeItem("msp-bf-roster-open");
});

// ─── H14: the roster's history ──────────────────────────────────────────

const FLEET_HISTORY = "maintenance_supporter/battery_fleet/overview_history";
const LOW = {
  entity_id: "sensor.lock_battery_plus", device_name: "Front Lock",
  battery_type: "AA", quantity: 2, level: 8, days_until: null,
};
const HEALTHY = {
  entity_id: "sensor.vacuum_battery_plus", device_name: "Robot Vacuum",
  battery_type: "Li-ion", quantity: 1, level: 96, days_until: null,
};
const FLEET_OVERVIEW = {
  available: true, has_battery_notes: true, configured: true, task_ok: true, total: 2,
  low: [LOW], soon: [],
  all: [{ ...LOW, status: "low" }, { ...HEALTHY, status: "ok" }],
  needs_now: { AA: 2 }, needs_soon: {}, types: ["AA", "Li-ion"], excluded: [],
};

async function fleet() {
  invalidateSettingsCache();
  const now = Math.floor(Date.now() / 1000);
  const points = Array.from({ length: 30 }, (_, i) => [now - (30 - i) * 86400, 90 - i]);
  const { hass, sent } = createMockHass({
    handlers: {
      "maintenance_supporter/battery_fleet/overview": () => FLEET_OVERVIEW,
      [FLEET_HISTORY]: () => ({ series: { [HEALTHY.entity_id]: { points, threshold: 20 } } }),
    },
  });
  (hass as unknown as { user: unknown }).user = ADMIN;
  const el = await fixture<MaintenanceBatteryFleetSection>(
    html`<maintenance-battery-fleet-section .hass=${hass}></maintenance-battery-fleet-section>`,
  );
  await waitUntil(() => el.shadowRoot!.querySelector(".bf-roster"), "the roster is drawn");
  await tick(40);
  await el.updateComplete;
  const asked = (): number => sent.filter((m) => m.type === FLEET_HISTORY).length;
  return { el, asked };
}
const sparks = (el: MaintenanceBatteryFleetSection): number => el.shadowRoot!.querySelectorAll(".bf-roster svg.bf-spark").length;

// Where Home Assistant has no expansion panel the roster is a <details>,
// which fires `toggle` on mount when it starts open.
describe("H14: the battery roster's history loads when the roster is drawn open", () => {
  it("the plain <details>: the open roster's own toggle on mount does not ask a second time", async () => {
    const { el, asked } = await fleet();
    const details = el.shadowRoot!.querySelector<HTMLDetailsElement>("details.bf-roster")!;
    expect(details.open).to.equal(true);
    expect(asked(), "one request, whoever asked first").to.equal(1);
    expect(sparks(el)).to.equal(1);
  });

  it("the plain <details>: a roster remembered as folded loads on unfolding", async () => {
    localStorage.setItem("msp-bf-roster-open", "0");
    const { el, asked } = await fleet();
    const details = el.shadowRoot!.querySelector<HTMLDetailsElement>("details.bf-roster")!;
    expect(details.open).to.equal(false);
    expect(asked()).to.equal(0);

    details.open = true; // the browser fires `toggle`
    await waitUntil(() => asked() === 1, "unfolding loads it");
    await tick();
    await el.updateComplete;
    expect(asked()).to.equal(1);
    expect(sparks(el)).to.equal(1);
  });
});

// ─── H16: closing while the save runs ───────────────────────────────────

describe("H16: closing a dialog while its save runs leaves that save's photos alone", () => {
  async function completeDialog(answer: WsHandler) {
    const { hass, sent } = createMockHass({ handlers: { "maintenance_supporter/task/complete": answer } });
    const el = await fixture<MaintenanceCompleteDialog>(html`
      <maintenance-complete-dialog .hass=${hass} .entryId=${"entry1"} .taskId=${"task1"}
        .taskName=${"Filter"} .lang=${"en"}></maintenance-complete-dialog>
    `);
    el.open();
    await el.updateComplete;
    const restore = stubUpload(["up-1"]);
    try {
      pickFiles(el.shadowRoot!, ["a.png"]);
      await waitUntil(() => el.shadowRoot!.querySelectorAll(".photo-preview").length === 1, "the photo is uploaded");
    } finally {
      restore();
    }
    const buttons = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")];
    const complete = (): void => buttons[buttons.length - 1].click();
    const cancel = (): void => buttons[0].click();
    const completing = (): boolean => sent.some((m) => m.type === "maintenance_supporter/task/complete");
    return { el, sent, complete, cancel, completing };
  }

  it("the complete dialog, Cancel during the completion: the photos stay and the completion keeps them", async () => {
    const gate = deferred<unknown>();
    const { el, sent, complete, cancel, completing } = await completeDialog(() => gate.promise);
    let completed = 0;
    el.addEventListener("task-completed", () => { completed += 1; });
    complete();
    await waitUntil(completing, "the completion is on its way");
    cancel();
    await tick();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("ha-dialog") === null, "the dialog closed").to.equal(true);
    expect(discards(sent), "nothing is discarded under the running save").to.deep.equal([]);

    gate.resolve({ success: true });
    await waitUntil(() => completed === 1, "the completion is reported");
    await tick();
    expect(sent.find((m) => m.type === "maintenance_supporter/task/complete")!.photo_doc_ids).to.deep.equal(["up-1"]);
    expect(discards(sent), "attached, not discarded").to.deep.equal([]);
  });

  it("the complete dialog, closed by Escape or the backdrop, and the server refuses: the photos are discarded then", async () => {
    const gate = deferred<unknown>();
    const { el, sent, complete, completing } = await completeDialog(() => gate.promise);
    complete();
    await waitUntil(completing, "the completion is on its way");
    el.shadowRoot!.querySelector("ha-dialog")!.dispatchEvent(new CustomEvent("closed"));
    await tick();
    expect(discards(sent), "not yet").to.deep.equal([]);

    gate.reject(REFUSED);
    await waitUntil(() => discards(sent).length === 1, "the refused save discards its photos");
    expect(discards(sent)).to.deep.equal([{ entry_id: "entry1", doc_id: "up-1" }]);
  });

  const DRAFT: HistoryEntryDraft = {
    entry_id: "e1", task_id: "t1",
    original_timestamp: "2026-08-01T10:00:00",
    type: "completed", timestamp: "2026-08-01T10:00:00",
    notes: null, cost: null, duration: null, completed_by: null,
  };
  const UPDATE = "maintenance_supporter/task/history/update";

  async function historyDialog(answer: WsHandler) {
    const { hass, sent } = createMockHass({
      handlers: {
        "maintenance_supporter/parts/overview": () => ({ parts: [] }),
        [UPDATE]: answer,
        "auth/sign_path": () => ({ path: "/api/maintenance_supporter/document/x?authSig=y" }),
      },
    });
    const el = await fixture<MaintenanceHistoryEditDialog>(html`
      <maintenance-history-edit-dialog .hass=${hass}></maintenance-history-edit-dialog>
    `);
    el.openEdit({ ...DRAFT });
    await el.updateComplete;
    const restore = stubUpload(["n1"]);
    try {
      pickFiles(el.shadowRoot!, ["a.png"]);
      await waitUntil(() => el.shadowRoot!.querySelectorAll(".photo-tile").length === 1, "the photo is uploaded");
    } finally {
      restore();
    }
    const save = (): Promise<void> => (el as unknown as { _save(): Promise<void> })._save();
    const saving = (): boolean => sent.some((m) => m.type === UPDATE);
    return { el, sent, save, saving };
  }

  it("the history edit dialog, backdrop during the save: the photo stays and the entry keeps it", async () => {
    const gate = deferred<unknown>();
    const { el, sent, save, saving } = await historyDialog(() => gate.promise);
    const saved = save();
    await waitUntil(saving, "the save is on its way");
    el.shadowRoot!.querySelector<HTMLElement>(".backdrop")!.click();
    await tick();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".dialog") === null, "the dialog closed").to.equal(true);
    expect(discards(sent), "nothing is discarded under the running save").to.deep.equal([]);

    gate.resolve({ success: true });
    await saved;
    await tick();
    expect(sent.find((m) => m.type === UPDATE)!.photo_doc_ids).to.deep.equal(["n1"]);
    expect(discards(sent), "attached, not discarded").to.deep.equal([]);
  });

  it("the history edit dialog, closed during a save the server refuses: the photo is discarded then", async () => {
    const gate = deferred<unknown>();
    const { el, sent, save, saving } = await historyDialog(() => gate.promise);
    const saved = save();
    await waitUntil(saving, "the save is on its way");
    el.close();
    await tick();
    expect(discards(sent), "not yet").to.deep.equal([]);

    gate.reject(REFUSED);
    await saved;
    await waitUntil(() => discards(sent).length === 1, "the refused save discards its photo");
    expect(discards(sent)).to.deep.equal([{ entry_id: "e1", doc_id: "n1" }]);
  });
});

// ─── H17: the previews of a session that ended ──────────────────────────

describe("H17: a photo session that ends gives its previews back", () => {
  let created: string[] = [];
  let revoked: string[] = [];
  let realCreate: typeof URL.createObjectURL;
  let realRevoke: typeof URL.revokeObjectURL;
  let restoreFetch: () => void;

  beforeEach(() => {
    created = [];
    revoked = [];
    realCreate = URL.createObjectURL;
    realRevoke = URL.revokeObjectURL;
    URL.createObjectURL = () => {
      created.push(`blob:preview-${created.length + 1}`);
      return created[created.length - 1];
    };
    URL.revokeObjectURL = (url: string) => { revoked.push(url); };
    restoreFetch = stubUpload(["d1", "d2"]);
  });
  afterEach(() => {
    URL.createObjectURL = realCreate;
    URL.revokeObjectURL = realRevoke;
    restoreFetch();
  });

  async function session() {
    const { hass, sent } = createMockHass();
    const host = { addController: () => undefined, removeController: () => undefined, requestUpdate: () => undefined, updateComplete: Promise.resolve(true) };
    const photos = new PhotoUploadController(host, { entryId: () => "e1", hass: () => hass as never });
    photos.reset();
    await photos.addFiles([new File(["a"], "a.png", { type: "image/png" }), new File(["b"], "b.png", { type: "image/png" })]);
    expect(created, "a preview per picked file").to.have.lengthOf(2);
    expect(revoked, "kept while the dialog shows them").to.deep.equal([]);
    return { photos, sent };
  }
  const givenBack = (): string[] => [...new Set(revoked)].sort();

  it("saved: the previews are revoked, the documents stay", async () => {
    const { photos, sent } = await session();
    photos.markAttached();
    expect(givenBack()).to.deep.equal([...created].sort());
    expect(discards(sent)).to.deep.equal([]);
  });

  it("cancelled: the previews are revoked with the uploads", async () => {
    const { photos, sent } = await session();
    photos.discardOrphans();
    expect(givenBack()).to.deep.equal([...created].sort());
    await tick();
    expect(discards(sent).map((d) => d.doc_id)).to.deep.equal(["d1", "d2"]);
  });
});

// ─── H18: the task's documents ──────────────────────────────────────────

describe("H18: the task's documents offer nothing of the task shown before", () => {
  const LIST = "maintenance_supporter/documents/list";
  const doc = (id: string, title: string, taskIds: string[]) =>
    ({ id, kind: "file", title, filename: `${id}.pdf`, mime: "application/pdf", size: 10, tags: [], task_ids: taskIds });
  type Priv = { _docs: unknown[]; _loaded: boolean; _attachId: string; _filter: string; _error: string; _link(): void; _load(): Promise<void> };
  const titles = (el: MaintenanceTaskDocuments): string[] =>
    [...el.shadowRoot!.querySelectorAll(".tdoc-row .tdoc-title")].map((n) => n.textContent!.trim());

  it("a list that could not be read says so (follow-up F2)", async () => {
    let fail = true;
    const { hass } = createMockHass({
      handlers: {
        [LIST]: () => {
          if (fail) throw { code: "unknown_error", message: "The list could not be read" };
          return { documents: [] };
        },
      },
    });
    const el = await fixture<MaintenanceTaskDocuments>(html`
      <maintenance-task-documents .hass=${hass} .entryId=${"eA"} .taskId=${"tA"} .canWrite=${true}></maintenance-task-documents>
    `);
    const p = el as unknown as Priv;
    await waitUntil(() => p._loaded, "the read ended");
    await el.updateComplete;
    const line = el.shadowRoot!.querySelector(".task-docs .tdoc-error");
    expect(line !== null, "the error was set and never drawn").to.equal(true);
    expect(line!.textContent).to.include("The list could not be read");
    expect(titles(el)).to.deep.equal([]);
    // An object without documents still draws nothing at all.
    fail = false;
    await p._load();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".task-docs") === null, "an empty list is no section").to.equal(true);
  });

  it("moving on to another task clears the list, the pick, the filter and the error before the new list is in", async () => {
    const answers: Record<string, ReturnType<typeof deferred<{ documents: unknown[] }>>> = {};
    const { hass, sent } = createMockHass({
      handlers: { [LIST]: (msg) => (answers[msg.entry_id as string] = deferred<{ documents: unknown[] }>()).promise },
    });
    const el = await fixture<MaintenanceTaskDocuments>(html`
      <maintenance-task-documents .hass=${hass} .entryId=${"eA"} .taskId=${"tA"} .canWrite=${true}></maintenance-task-documents>
    `);
    await waitUntil(() => answers.eA !== undefined, "object A asked");
    answers.eA.resolve({ documents: [doc("dA", "Pump manual", ["tA"]), doc("dA2", "Pump invoice", [])] });
    await waitUntil(() => titles(el).length === 1, "object A's linked document is drawn");
    const p = el as unknown as Priv;
    // A document picked for attaching, a filter typed, an error shown.
    p._attachId = "dA2";
    p._filter = "pump";
    p._error = "Could not open";
    await el.updateComplete;

    el.entryId = "eB";
    el.taskId = "tB";
    await el.updateComplete;
    await waitUntil(() => answers.eB !== undefined, "object B asked");
    await el.updateComplete;
    expect(p._docs.length, "object A's documents are gone").to.equal(0);
    expect(p._loaded, "nothing is loaded yet").to.equal(false);
    expect(p._attachId, "the pick").to.equal("");
    expect(p._filter, "the filter").to.equal("");
    expect(p._error, "the error line").to.equal("");
    expect(el.shadowRoot!.querySelector(".task-docs") === null, "nothing is drawn while the list is out").to.equal(true);
    // The attach that was one click away for object A writes nothing now.
    p._link();
    await tick();
    expect(sent.some((m) => m.type === "maintenance_supporter/documents/update"), "no document of A gets B's task").to.equal(false);

    answers.eB.resolve({ documents: [doc("dB", "Boiler manual", ["tB"])] });
    await waitUntil(() => titles(el).length === 1, "object B's document is drawn");
    expect(titles(el)).to.deep.equal(["Boiler manual"]);
  });

  it("a list that could not be read offers nothing", async () => {
    let down = false;
    const { hass } = createMockHass({
      handlers: {
        [LIST]: () => {
          if (down) throw REFUSED;
          return { documents: [doc("dA", "Pump manual", ["tA"])] };
        },
      },
    });
    const el = await fixture<MaintenanceTaskDocuments>(html`
      <maintenance-task-documents .hass=${hass} .entryId=${"eA"} .taskId=${"tA"} .canWrite=${true}></maintenance-task-documents>
    `);
    await waitUntil(() => titles(el).length === 1, "the list is drawn");
    down = true;
    const p = el as unknown as Priv;
    await p._load();
    await el.updateComplete;
    expect(p._docs.length, "the list that could not be confirmed is not kept").to.equal(0);
    expect(titles(el)).to.deep.equal([]);
  });
});

// ─── H19: the read after a booking ──────────────────────────────────────

describe("H19: the parts list reads once more after a booking made during a load", () => {
  const OVERVIEW = "maintenance_supporter/parts/overview";
  const salt = (stock: number): PartListRow => ({ part_id: "p1", entry_id: "e1", object_name: "Dishwasher", name: "Dishwasher salt", stock, low: false });
  type Answer = ReturnType<typeof deferred<{ parts: PartListRow[] }>>;
  type Priv = { _load(): Promise<void>; _booked(bought: boolean, key: string, kind: "use" | "buy"): void };

  async function partsList() {
    invalidateSettingsCache();
    const answers: Answer[] = [];
    const { hass } = createMockHass({
      handlers: {
        [OVERVIEW]: () => {
          answers.push(deferred<{ parts: PartListRow[] }>());
          return answers[answers.length - 1].promise;
        },
      },
    });
    (hass as unknown as { user: unknown }).user = ADMIN;
    const el = await fixture<MaintenancePartsList>(html`<maintenance-parts-list .hass=${hass}></maintenance-parts-list>`);
    await waitUntil(() => answers.length >= 1, "the first read is out");
    return { el, answers, hass };
  }
  const stock = (el: MaintenancePartsList): string => el.shadowRoot!.querySelector(".row .stock")?.textContent?.trim() ?? "";

  it("the answer from before the booking does not stay: the list is read again, once", async () => {
    const { el, answers } = await partsList();
    answers[0].resolve({ parts: [salt(4)] });
    await waitUntil(() => stock(el) === "4", "the list is drawn");
    const p = el as unknown as Priv;

    void p._load(); // the minute's refresh
    await waitUntil(() => answers.length === 2, "the refresh is out");
    p._booked(false, "e1|p1", "use"); // one was used meanwhile
    await tick();
    expect(answers.length, "no second read beside the one that is out").to.equal(2);

    answers[1].resolve({ parts: [salt(4)] }); // read before the booking
    await waitUntil(() => answers.length === 3, "read once more when the refresh is in");
    answers[2].resolve({ parts: [salt(3)] });
    await waitUntil(() => stock(el) === "3", "the stock after the booking shows");
    await tick();
    expect(answers.length, "once, not in a loop").to.equal(3);
  });

  it("Home Assistant's state updates during a load ask for nothing more", async () => {
    const { el, answers, hass } = await partsList();
    el.hass = { ...hass } as never;
    await el.updateComplete;
    el.hass = { ...hass } as never;
    await el.updateComplete;
    answers[0].resolve({ parts: [salt(4)] });
    await waitUntil(() => stock(el) === "4", "the list is drawn");
    await tick();
    expect(answers.length, "one read for the mount").to.equal(1);
  });

  it("a list moved in the page during its load asks for nothing more", async () => {
    const { el, answers } = await partsList();
    const parent = el.parentElement!;
    el.remove();
    parent.appendChild(el);
    await el.updateComplete;
    answers[0].resolve({ parts: [salt(4)] });
    await waitUntil(() => stock(el) === "4", "the list is drawn");
    await tick();
    expect(answers.length).to.equal(1);
  });
});

// ─── M22: quick changes of the other list settings ──────────────────────

describe("M22: quick changes of a list setting each start from the one before", () => {
  type Write = { settings: Record<string, unknown>; answer: (v: unknown) => void; refuse: () => void };

  /** The settings page, with every `global/update` held until the test
   *  answers it. */
  async function settingsView(settings: unknown, handlers: Record<string, WsHandler> = {}, states: Record<string, unknown> = {}) {
    const writes: Write[] = [];
    const { hass } = createMockHass({
      settingsResponse: settings as never,
      states,
      handlers: {
        "maintenance_supporter/global/update": (msg) => new Promise((resolve, reject) => {
          writes.push({ settings: msg.settings as Record<string, unknown>, answer: resolve, refuse: () => reject(REFUSED) });
        }),
        ...handlers,
      },
    });
    const el = await fixture<MaintenanceSettingsView>(html`<maintenance-settings-view .hass=${hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>`);
    return { el, writes };
  }
  const drawn = async (el: MaintenanceSettingsView): Promise<void> => {
    await tick(10);
    await el.updateComplete;
  };
  const sentOf = (writes: Write[], key: string): unknown[] => writes.map((w) => w.settings[key]);

  const PEOPLE = {
    "maintenance_supporter/users/list": () => ({ users: [{ id: "u1", name: "Jane", is_admin: false }, { id: "u2", name: "Bob", is_admin: false }] }),
  };
  /** A person's on/off box in one section. */
  const personBox = (el: MaintenanceSettingsView, section: string, name: string): HTMLInputElement | null =>
    [...el.shadowRoot!.querySelectorAll<HTMLElement>(`${section} label.setting-row`)]
      .find((row) => row.querySelector(".setting-label")?.textContent?.trim() === name && row.querySelector('input[type="checkbox"]'))
      ?.querySelector<HTMLInputElement>('input[type="checkbox"]') ?? null;
  const badge = (box: HTMLInputElement): string => box.closest(".settings-section")!.querySelector(".section-badge")?.textContent?.trim() ?? "";

  for (const [what, key, section, base] of [
    ["who may edit", "admin_panel_user_ids", ".settings-section:not(.shared-devices):not(.member-avatars)", { ...DEFAULT_SETTINGS_RESPONSE, operator_write_enabled: true }],
    ["the shared devices", "shared_device_user_ids", ".settings-section.shared-devices", DEFAULT_SETTINGS_RESPONSE],
  ] as const) {
    it(`${what}: two people switched on in a row are both sent, and the count shows each at once`, async () => {
      const { el, writes } = await settingsView(base, PEOPLE);
      await waitUntil(() => personBox(el, section, "Jane") && personBox(el, section, "Bob"), "a box per person");
      personBox(el, section, "Jane")!.click();
      personBox(el, section, "Bob")!.click();
      expect(sentOf(writes, key), "the second write starts from the first").to.deep.equal([["u1"], ["u1", "u2"]]);
      await el.updateComplete;
      expect(badge(personBox(el, section, "Jane")!), "both count before the server answers").to.equal("2");

      // The first answer knows Jane only: Bob's switch is still on its way.
      writes[0].answer({ ...base, [key]: ["u1"] });
      await drawn(el);
      expect(badge(personBox(el, section, "Jane")!), "not back to the first answer").to.equal("2");
      writes[1].answer({ ...base, [key]: ["u1", "u2"] });
      await drawn(el);
      expect(badge(personBox(el, section, "Jane")!)).to.equal("2");
      expect(personBox(el, section, "Bob")!.checked).to.equal(true);
    });
  }

  const TEMPLATES = {
    "maintenance_supporter/templates": () => ({
      templates: [
        { id: "t_a", name: "Boiler", category: "c1" },
        { id: "t_b", name: "Radiator", category: "c1" },
        { id: "t_c", name: "Softener", category: "c2" },
      ],
      categories: { c1: { name_en: "Heating" }, c2: { name_en: "Water" } },
    }),
  };
  const withHidden = (ids: string[]) => ({ ...DEFAULT_SETTINGS_RESPONSE, disabled_template_ids: ids });
  const group = (el: MaintenanceSettingsView, i: number): HTMLElement => el.shadowRoot!.querySelectorAll<HTMLElement>(".tpl-group")[i];
  const groupCount = (el: MaintenanceSettingsView, i: number): string => group(el, i).querySelector(".tpl-group-count")!.textContent!.trim();
  const unfold = async (el: MaintenanceSettingsView, i: number): Promise<void> => {
    group(el, i).querySelector<HTMLElement>(".tpl-group-head")!.click();
    await el.updateComplete;
  };
  const templateBox = (el: MaintenanceSettingsView, i: number, n: number): HTMLInputElement =>
    group(el, i).querySelectorAll<HTMLInputElement>("label.tpl-row input")[n];

  it("templates: one switched off and then a whole group, then one of it back on: each write carries the ones before", async () => {
    const { el, writes } = await settingsView(DEFAULT_SETTINGS_RESPONSE, TEMPLATES);
    await waitUntil(() => el.shadowRoot!.querySelectorAll(".tpl-group").length === 2, "the two groups are drawn");
    await unfold(el, 0);
    await unfold(el, 1);
    expect([groupCount(el, 0), groupCount(el, 1)]).to.deep.equal(["2/2", "1/1"]);

    templateBox(el, 1, 0).click(); // Softener off
    group(el, 0).querySelector<HTMLInputElement>(".tpl-group-head input")!.click(); // all of Heating off
    expect(sentOf(writes, "disabled_template_ids"), "the group's write keeps the template before it").to.deep.equal([["t_c"], ["t_c", "t_a", "t_b"]]);
    await el.updateComplete;
    expect([groupCount(el, 0), groupCount(el, 1)], "the counts follow each switch at once").to.deep.equal(["0/2", "0/1"]);

    templateBox(el, 0, 0).click(); // Boiler back on
    expect(sentOf(writes, "disabled_template_ids")[2], "from the group's write, not from what the server last said").to.deep.equal(["t_c", "t_b"]);

    writes[0].answer(withHidden(["t_c"]));
    await drawn(el);
    expect([groupCount(el, 0), groupCount(el, 1)], "two writes are still out").to.deep.equal(["1/2", "0/1"]);
    writes[1].answer(withHidden(["t_c", "t_a", "t_b"]));
    writes[2].answer(withHidden(["t_c", "t_b"]));
    await drawn(el);
    expect([groupCount(el, 0), groupCount(el, 1)]).to.deep.equal(["1/2", "0/1"]);
  });

  const columnBox = (el: MaintenanceSettingsView, key: string): HTMLInputElement =>
    el.shadowRoot!.querySelectorAll<HTMLInputElement>('[data-section="objects_table_columns"] label.setting-row input')[OBJECT_COLUMNS.findIndex((c) => c.key === key)];
  const columnsWith = (...extra: string[]): string[] =>
    OBJECT_COLUMNS.map((c) => c.key).filter((k) => DEFAULT_OBJECTS_TABLE_COLUMNS.includes(k) || extra.includes(k));

  it("the objects table's columns: two ticked in a row are both sent", async () => {
    const { el, writes } = await settingsView(DEFAULT_SETTINGS_RESPONSE);
    await waitUntil(() => el.shadowRoot!.querySelector('[data-section="objects_table_columns"] input'), "the columns are drawn");
    expect(columnBox(el, "ref_no").checked).to.equal(false);
    columnBox(el, "ref_no").click();
    columnBox(el, "notes").click();
    expect(sentOf(writes, "objects_table_columns")).to.deep.equal([columnsWith("ref_no"), columnsWith("ref_no", "notes")]);
  });

  it("the objects table's columns: a refused tick goes back", async () => {
    const { el, writes } = await settingsView(DEFAULT_SETTINGS_RESPONSE);
    await waitUntil(() => el.shadowRoot!.querySelector('[data-section="objects_table_columns"] input'), "the columns are drawn");
    columnBox(el, "ref_no").click();
    await el.updateComplete;
    expect(columnBox(el, "ref_no").checked).to.equal(true);
    writes[0].refuse();
    await waitUntil(() => !columnBox(el, "ref_no").checked, "the server's columns show once the write was refused");
  });

  const LISTS = {
    "todo.home": { entity_id: "todo.home", state: "0", attributes: { friendly_name: "Home" } },
    "todo.garden": { entity_id: "todo.garden", state: "0", attributes: { friendly_name: "Garden" } },
  };
  const listBox = (el: MaintenanceSettingsView, id: string): HTMLInputElement | null =>
    el.shadowRoot!.querySelector<HTMLInputElement>(`.mirror-todo-default-list input[data-list="${id}"]`);

  it("the to-do lists every task goes onto: two ticked in a row are both sent", async () => {
    const { el, writes } = await settingsView(DEFAULT_SETTINGS_RESPONSE, {}, LISTS);
    await waitUntil(() => listBox(el, "todo.home") && listBox(el, "todo.garden"), "a box per list");
    listBox(el, "todo.home")!.click();
    listBox(el, "todo.garden")!.click();
    expect(sentOf(writes, "mirror_todo_default_entities")).to.deep.equal([["todo.home"], ["todo.home", "todo.garden"]]);
  });

  it("the to-do lists every task goes onto: a refused tick goes back", async () => {
    const { el, writes } = await settingsView(DEFAULT_SETTINGS_RESPONSE, {}, LISTS);
    await waitUntil(() => listBox(el, "todo.home"), "a box per list");
    listBox(el, "todo.home")!.click();
    await el.updateComplete;
    expect(listBox(el, "todo.home")!.checked).to.equal(true);
    writes[0].refuse();
    await waitUntil(() => !listBox(el, "todo.home")!.checked, "the server's lists show once the write was refused");
  });

  it("the members' avatars: a colour for one member and initials for the next are both sent, and the avatars are read again after each answer", async () => {
    let asked = 0;
    const { el, writes } = await settingsView(DEFAULT_SETTINGS_RESPONSE, {
      "maintenance_supporter/users/list": () => {
        asked += 1;
        return PEOPLE["maintenance_supporter/users/list"]();
      },
    });
    const rows = (): HTMLElement[] => [...el.shadowRoot!.querySelectorAll<HTMLElement>(".member-avatar-row")];
    await waitUntil(() => rows().length === 2, "a row per member");
    await tick();
    const before = asked;

    rows()[0].querySelectorAll<HTMLElement>(".member-swatch")[5].click();
    const initials = rows()[1].querySelector<HTMLInputElement>(".member-initials")!;
    initials.value = "BB";
    initials.dispatchEvent(new Event("change"));
    const jane = { u1: { color: AVATAR_PALETTE[5] } };
    const both = { ...jane, u2: { initials: "BB" } };
    expect(sentOf(writes, "member_display"), "the second write starts from the first").to.deep.equal([jane, both]);
    await tick();
    expect(asked, "the avatars wait for the write's answer").to.equal(before);

    writes[0].answer({ ...DEFAULT_SETTINGS_RESPONSE, member_display: jane });
    await waitUntil(() => asked === before + 1, "read again after the first answer");
    writes[1].answer({ ...DEFAULT_SETTINGS_RESPONSE, member_display: both });
    await waitUntil(() => asked === before + 2, "and after the second");
  });

  const TYPES = [
    { type: "CR2032", default_months: 18, in_fleet: true },
    { type: "AA", default_months: 12, in_fleet: true },
    { type: "CR2450", default_months: 24, in_fleet: false },
  ];
  /** The settings as the server answers them for these overrides. */
  const withLifetimes = (months: Record<string, number>) => ({
    ...DEFAULT_SETTINGS_RESPONSE,
    general: {
      ...DEFAULT_SETTINGS_RESPONSE.general,
      battery_lifetime_months: months,
      battery_lifetimes: TYPES.map((r) => ({
        ...r, months: months[r.type] ?? r.default_months, source: r.type in months ? "override" : "table",
        override_months: months[r.type] ?? null, learned_models: [],
      })),
    },
  });
  const lifetimeRow = (el: MaintenanceSettingsView, type: string): HTMLElement =>
    [...el.shadowRoot!.querySelectorAll<HTMLElement>(".bl-row")].find((r) => r.querySelector(".bl-type")!.textContent!.trim().split(" ")[0] === type)!;
  const monthsOf = (el: MaintenanceSettingsView, type: string): string => lifetimeRow(el, type).querySelector<HTMLInputElement>("input.bl-months")!.value;
  const enterMonths = (el: MaintenanceSettingsView, type: string, months: string): void => {
    const input = lifetimeRow(el, type).querySelector<HTMLInputElement>("input.bl-months")!;
    input.value = months;
    input.dispatchEvent(new Event("change"));
  };
  async function lifetimes() {
    const view = await settingsView(withLifetimes({ CR2032: 24 }));
    await waitUntil(() => view.el.shadowRoot!.querySelectorAll(".bl-row").length === 3, "the lifetime table is drawn");
    return view;
  }

  it("battery lifetimes: two types changed in a row are both sent, and Use default starts from them", async () => {
    const { el, writes } = await lifetimes();
    enterMonths(el, "AA", "10");
    enterMonths(el, "CR2450", "30");
    lifetimeRow(el, "CR2032").querySelector<HTMLButtonElement>("button.bl-reset")!.click();
    expect(sentOf(writes, "battery_lifetime_months")).to.deep.equal([
      { CR2032: 24, AA: 10 },
      { CR2032: 24, AA: 10, CR2450: 30 },
      { AA: 10, CR2450: 30 },
    ]);
  });

  it("battery lifetimes: the answer to an earlier entry does not take a later entry of the same row away", async () => {
    const { el, writes } = await lifetimes();
    enterMonths(el, "AA", "10");
    await el.updateComplete;
    enterMonths(el, "AA", "9");
    await el.updateComplete;
    expect(sentOf(writes, "battery_lifetime_months")).to.deep.equal([{ CR2032: 24, AA: 10 }, { CR2032: 24, AA: 9 }]);

    writes[0].answer(withLifetimes({ CR2032: 24, AA: 10 }));
    await drawn(el);
    expect(monthsOf(el, "AA"), "the second entry is still on its way").to.equal("9");
    writes[1].answer(withLifetimes({ CR2032: 24, AA: 9 }));
    await drawn(el);
    expect(monthsOf(el, "AA")).to.equal("9");
  });

  it("battery lifetimes: a refused value goes back to the server's months", async () => {
    const { el, writes } = await lifetimes();
    enterMonths(el, "AA", "10");
    await el.updateComplete;
    expect(monthsOf(el, "AA")).to.equal("10");
    writes[0].refuse();
    await waitUntil(() => monthsOf(el, "AA") === "12", "the server's months show once the write was refused");
  });

  it("battery lifetimes: an earlier entry refused while a later one is out leaves the later one standing", async () => {
    const { el, writes } = await lifetimes();
    enterMonths(el, "AA", "10");
    await el.updateComplete;
    enterMonths(el, "AA", "9");
    await el.updateComplete;
    writes[0].refuse();
    await drawn(el);
    expect(monthsOf(el, "AA"), "not back to the months from before both entries").to.equal("9");
    writes[1].answer(withLifetimes({ CR2032: 24, AA: 9 }));
    await drawn(el);
    expect(monthsOf(el, "AA")).to.equal("9");
  });
});

// ─── with Home Assistant's elements (last in the file on purpose) ───────

describe("H14: the roster as Home Assistant's expansion panel has its history when it is drawn open", () => {
  before(() => standIn("ha-expansion-panel", class extends HTMLElement { expanded = false; }));

  it("an open roster has its sparklines without a fold and unfold, from one request", async () => {
    const { el, asked } = await fleet();
    const panel = el.shadowRoot!.querySelector<HTMLElement & { expanded: boolean }>("ha-expansion-panel.bf-roster");
    expect(panel !== null, "the roster is Home Assistant's panel").to.equal(true);
    expect(panel!.expanded, "open unless it was folded before").to.equal(true);
    expect(asked(), "asked once, without a toggle").to.equal(1);
    expect(sparks(el), "the sparkline is drawn").to.equal(1);

    // Folded and unfolded by hand afterwards: nothing is asked again.
    panel!.dispatchEvent(new CustomEvent("expanded-changed", { detail: { expanded: false } }));
    panel!.dispatchEvent(new CustomEvent("expanded-changed", { detail: { expanded: true } }));
    await tick();
    expect(asked()).to.equal(1);
  });

  it("a roster remembered as folded asks nothing until it is unfolded", async () => {
    localStorage.setItem("msp-bf-roster-open", "0");
    const { el, asked } = await fleet();
    const panel = el.shadowRoot!.querySelector<HTMLElement & { expanded: boolean }>("ha-expansion-panel.bf-roster")!;
    expect(panel.expanded).to.equal(false);
    expect(asked(), "a folded list needs no history").to.equal(0);

    panel.dispatchEvent(new CustomEvent("expanded-changed", { detail: { expanded: true } }));
    await tick();
    await el.updateComplete;
    expect(asked(), "unfolding loads it").to.equal(1);
    expect(sparks(el)).to.equal(1);
  });
});

// ─── H15: a refused pick in Home Assistant's dropdown ───────────────────

describe("H15: Home Assistant's dropdown goes back to the stored value after a refusal", () => {
  before(() => standIn("ha-select"));

  const OPTIONS = html`<option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option>`;

  async function dropdown(live: boolean) {
    const host = await fixture<HTMLElement>(html`<div></div>`);
    // What a place draws while the stored value is "normal": the first
    // draw, and again after a write the server refused.
    const draw = (): void => { render(selectField({ value: "normal", live, onChange: () => undefined }, OPTIONS), host); };
    draw();
    const wrap = host.querySelector("ms-ha-select") as MsHaSelect;
    await wrap.updateComplete;
    const inner = wrap.shadowRoot!.querySelector("ha-select") as HTMLElement & { value?: string };
    return { draw, wrap, inner };
  }

  it("bound with live: the next draw puts the stored value back", async () => {
    const { draw, wrap, inner } = await dropdown(true);
    expect(inner.value).to.equal("normal");
    inner.dispatchEvent(new CustomEvent("selected", { detail: { value: "high" } }));
    await wrap.updateComplete;
    expect(wrap.value, "the pick shows").to.equal("high");

    draw();
    await wrap.updateComplete;
    expect(wrap.value, "the refused pick is gone").to.equal("normal");
    expect(inner.value, "and Home Assistant's select shows the stored value").to.equal("normal");
  });

  it("not bound with live: a draw leaves the pick alone, as the native select does", async () => {
    const { draw, wrap } = await dropdown(false);
    wrap.shadowRoot!.querySelector("ha-select")!.dispatchEvent(new CustomEvent("selected", { detail: { value: "high" } }));
    await wrap.updateComplete;
    draw();
    await wrap.updateComplete;
    expect(wrap.value).to.equal("high");
  });

  it("the settings page: a refused setting does not stay in its dropdown", async () => {
    invalidateSettingsCache();
    const { hass, sent } = createMockHass({
      handlers: { "maintenance_supporter/global/update": () => { throw REFUSED; } },
    });
    const el = await fixture<MaintenanceSettingsView>(
      html`<maintenance-settings-view .hass=${hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>`,
    );
    await waitUntil(() => el.shadowRoot!.querySelector("ms-ha-select.currency-decimals"), "the settings are drawn with Home Assistant's dropdown");
    const wrap = el.shadowRoot!.querySelector<MsHaSelect>("ms-ha-select.currency-decimals")!;
    await wrap.updateComplete;
    const inner = wrap.shadowRoot!.querySelector("ha-select") as HTMLElement & { value?: string };
    expect(inner.value).to.equal("0");

    inner.dispatchEvent(new CustomEvent("selected", { detail: { value: "2" } }));
    expect(wrap.value).to.equal("2");
    await waitUntil(() => sent.some((m) => m.type === "maintenance_supporter/global/update"), "the write went out");
    await waitUntil(() => wrap.value === "0", "the refused value went back");
    await wrap.updateComplete;
    expect(inner.value).to.equal("0");
  });
});
