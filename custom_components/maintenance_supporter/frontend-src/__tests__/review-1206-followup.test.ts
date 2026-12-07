/**
 * Review 2026-12-06, the reviewer's follow-up audit (section 7.3): the three
 * frontend leftovers.
 *
 * F4   The task dialog on a dashboard: the form for a new task waited for
 *      the settings and, on the dialog's first open, for its module, and
 *      then opened over what had been clicked meanwhile. The editor checked
 *      after its read, not after the module's load.
 * F3   Settings: the members' avatars were drawn from the stored settings
 *      alone, so refused initials stayed in their field and a picked colour
 *      showed only after the answer; "Use default" in the battery lifetimes
 *      showed the override it had just dropped until the answer.
 * H17  A dialog taken out of the page without a close kept its photo
 *      previews in memory.
 *
 * `maintenance-task-dialog` is NOT imported here on purpose: the first F4
 * test needs its module still unloaded, so that test stays the first one of
 * this file that opens the task dialog.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../components/complete-dialog.js";
import "../components/settings-view.js";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { openCreateTaskDialog, openEditTaskDialog } from "../dialog-mount.js";
import { setBetaUi } from "../helpers/beta-ui.js";
import { AVATAR_PALETTE } from "../helpers/person.js";
import { PhotoUploadController } from "../helpers/photo-upload-controller.js";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { createMockHass, DEFAULT_FEATURES, DEFAULT_SETTINGS_RESPONSE, type SentMessage, type WsHandler } from "./_test-utils.js";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

/** Everything that is already answered runs; nothing that needs the network
 *  (a module's load) can. */
async function microtasks(n = 60): Promise<void> {
  for (let i = 0; i < n; i++) await Promise.resolve();
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const REFUSED = { code: "not_allowed", message: "refused" };

afterEach(() => {
  setBetaUi(false);
  invalidateSettingsCache();
  document.querySelectorAll("home-assistant, maintenance-task-dialog").forEach((el) => el.remove());
});

// ─── F4: the later click opens ──────────────────────────────────────────

describe("F4: of two opens of the task dialog on a dashboard, the later one opens", () => {
  const TAG = "maintenance-task-dialog";
  const OBJECT = "maintenance_supporter/object";
  const SETTINGS = "maintenance_supporter/settings";
  type Dialog = HTMLElement & {
    openEdit: (entryId: string, task: unknown) => Promise<void>;
    openCreate: (entryId: string) => void;
  };

  /** Home Assistant's root with `hass`, and a task dialog that only says
   *  what was opened. The opens are the element's own properties, so they
   *  stay in place when the dialog's class arrives. */
  function dashboard(handlers: Record<string, WsHandler> = {}) {
    invalidateSettingsCache();
    const { hass, sent } = createMockHass({
      handlers: {
        [OBJECT]: (m) => ({ tasks: [{ id: "t1", name: `Task of ${m.entry_id as string}` }] }),
        ...handlers,
      },
    });
    const root = document.createElement("home-assistant") as HTMLElement & { hass?: unknown };
    root.attachShadow({ mode: "open" });
    root.hass = hass;
    document.body.appendChild(root);
    const opened: string[] = [];
    const dlg = document.createElement(TAG) as Dialog;
    dlg.openEdit = async (entryId: string) => { opened.push(`edit ${entryId}`); };
    dlg.openCreate = (entryId: string) => { opened.push(`new in ${entryId}`); };
    document.body.appendChild(dlg);
    return { opened, sent };
  }

  // FIRST: the dialog's module is not loaded yet.
  it("the dialog's first open, its module still loading: of three clicks the last one opens, alone", async function () {
    this.timeout(30000);
    expect(customElements.get(TAG) === undefined, "this test needs the dialog's module unloaded").to.equal(true);
    const { opened } = dashboard();

    // Each click has its answers (the task, the settings) within the same
    // turn and then waits for the module, which the first of them asked for.
    expect(openEditTaskDialog("first", "t1")).to.equal(true);
    await microtasks();
    expect(openCreateTaskDialog("second")).to.equal(true);
    await microtasks();
    expect(openEditTaskDialog("third", "t1")).to.equal(true);
    await microtasks();
    expect(customElements.get(TAG) === undefined, "all three clicks were made during the module's load").to.equal(true);
    expect(opened).to.deep.equal([]);

    await customElements.whenDefined(TAG);
    await tick(80);
    expect(opened).to.deep.equal(["edit third"]);
  });

  it("New and at once Edit, the settings not read yet: the editor opens, the form does not", async () => {
    const settings = deferred<unknown>();
    const { opened, sent } = dashboard({ [SETTINGS]: () => settings.promise });
    openCreateTaskDialog("e9");
    openEditTaskDialog("e1", "t1");
    await waitUntil(() => sent.some((m) => m.type === OBJECT), "the task is being read");
    await tick();
    expect(opened, "both wait for the settings").to.deep.equal([]);

    settings.resolve(DEFAULT_SETTINGS_RESPONSE);
    await waitUntil(() => opened.length >= 1, "the editor opens");
    await tick(60);
    expect(opened).to.deep.equal(["edit e1"]);
  });

  it("New for one object and at once for another: the form opens once, for the second", async () => {
    const settings = deferred<unknown>();
    const { opened } = dashboard({ [SETTINGS]: () => settings.promise });
    openCreateTaskDialog("e1");
    openCreateTaskDialog("e2");
    await tick();
    settings.resolve(DEFAULT_SETTINGS_RESPONSE);
    await waitUntil(() => opened.length >= 1, "the form opens");
    await tick(60);
    expect(opened).to.deep.equal(["new in e2"]);

    // A single click still opens, however long its settings take.
    invalidateSettingsCache();
    const alone = deferred<unknown>();
    const second = createMockHass({ handlers: { [SETTINGS]: () => alone.promise } });
    (document.querySelector("home-assistant") as HTMLElement & { hass: unknown }).hass = second.hass;
    openCreateTaskDialog("e3");
    await tick(40);
    expect(opened).to.have.lengthOf(1);
    alone.resolve(DEFAULT_SETTINGS_RESPONSE);
    await waitUntil(() => opened.length === 2, "the only click opens");
    expect(opened[1]).to.equal("new in e3");
  });
});

// ─── F3: the settings rows drawn from the draft ─────────────────────────

describe("F3: a settings row shows its change on its way and the server's value after a refusal", () => {
  type Write = { settings: Record<string, unknown>; answer: (v: unknown) => void; refuse: () => void };

  /** The settings page, with every `global/update` held until the test
   *  answers it. */
  async function settingsView(settings: unknown, handlers: Record<string, WsHandler> = {}) {
    const writes: Write[] = [];
    const { hass } = createMockHass({
      settingsResponse: settings as never,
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
  const sentOf = (writes: Write[], key: string): unknown[] => writes.map((w) => w.settings[key]);

  const PEOPLE = {
    "maintenance_supporter/users/list": () => ({
      users: [{ id: "u1", name: "Jane", is_admin: false }, { id: "u2", name: "Bob", is_admin: false, initials: "BB" }],
    }),
  };
  const BOB_HAS_INITIALS = { ...DEFAULT_SETTINGS_RESPONSE, member_display: { u2: { initials: "BB" } } };

  async function members(settings: unknown = BOB_HAS_INITIALS) {
    const view = await settingsView(settings, PEOPLE);
    const rows = (): HTMLElement[] => [...view.el.shadowRoot!.querySelectorAll<HTMLElement>(".member-avatar-row")];
    await waitUntil(() => rows().length === 2, "a row per member");
    await tick();
    const initials = (i: number): HTMLInputElement => rows()[i].querySelector<HTMLInputElement>(".member-initials")!;
    const enter = (i: number, text: string): void => {
      initials(i).value = text;
      initials(i).dispatchEvent(new Event("change"));
    };
    const marked = (i: number): string => rows()[i].querySelector(".member-swatch.selected")?.getAttribute("title") ?? "";
    const resetOffered = (i: number): boolean => rows()[i].querySelector(".member-reset") !== null;
    return { ...view, rows, initials, enter, marked, resetOffered };
  }

  it("the members' initials: a refused entry goes back to the stored initials, or to the empty field", async () => {
    const { el, writes, initials, enter } = await members();
    expect([initials(0).value, initials(1).value]).to.deep.equal(["", "BB"]);

    enter(1, "XYZ");
    await el.updateComplete;
    expect(sentOf(writes, "member_display")).to.deep.equal([{ u2: { initials: "XYZ" } }]);
    expect(initials(1).value, "the entry stands while its write is out").to.equal("XYZ");
    writes[0].refuse();
    await waitUntil(() => initials(1).value === "BB", "the stored initials show once the write was refused");

    // A member without initials of their own: the field is empty again and
    // shows the default as its placeholder.
    enter(0, "Q");
    await el.updateComplete;
    expect(initials(0).value).to.equal("Q");
    writes[1].refuse();
    await waitUntil(() => initials(0).value === "", "the field is empty again");
    expect(initials(1).value, "the other member's field is left alone").to.equal("BB");
  });

  it("the members' initials: an accepted entry shows as the server stored it", async () => {
    const { el, writes, initials, enter } = await members();
    enter(0, " jd ");
    await el.updateComplete;
    writes[0].answer({ ...BOB_HAS_INITIALS, member_display: { u1: { initials: "jd" }, u2: { initials: "BB" } } });
    await waitUntil(() => initials(0).value === "jd", "the server's initials, trimmed");
    expect(initials(1).value).to.equal("BB");
  });

  it("the members' colours: the picked swatch is marked and Reset offered at once, and both go back after a refusal", async () => {
    const { el, writes, rows, marked, resetOffered } = await members(DEFAULT_SETTINGS_RESPONSE);
    const before = marked(0);
    const bobBefore = marked(1);
    expect(AVATAR_PALETTE.some((c) => c === before), "a default colour is marked").to.equal(true);
    expect(resetOffered(0)).to.equal(false);
    const pick = AVATAR_PALETTE.findIndex((c) => c !== before);

    rows()[0].querySelectorAll<HTMLElement>(".member-swatch")[pick].click();
    await el.updateComplete;
    expect(sentOf(writes, "member_display")).to.deep.equal([{ u1: { color: AVATAR_PALETTE[pick] } }]);
    expect(marked(0), "marked before the server answers").to.equal(AVATAR_PALETTE[pick]);
    expect(resetOffered(0), "an own colour can be reset").to.equal(true);
    expect([marked(1), resetOffered(1)], "the other member is left alone").to.deep.equal([bobBefore, false]);

    writes[0].refuse();
    await waitUntil(() => marked(0) === before, "the member's colour is marked again once the write was refused");
    expect(resetOffered(0)).to.equal(false);
  });

  const TYPES = [
    { type: "CR2032", default_months: 18, in_fleet: true },
    { type: "AA", default_months: 12, in_fleet: true },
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

  async function lifetimes() {
    const view = await settingsView(withLifetimes({ CR2032: 24 }));
    const row = (type: string): HTMLElement =>
      [...view.el.shadowRoot!.querySelectorAll<HTMLElement>(".bl-row")].find((r) => r.querySelector(".bl-type")!.textContent!.trim().split(" ")[0] === type)!;
    await waitUntil(() => view.el.shadowRoot!.querySelectorAll(".bl-row").length === 2, "the lifetime table is drawn");
    const monthsOf = (type: string): string => row(type).querySelector<HTMLInputElement>("input.bl-months")!.value;
    const useDefault = (type: string): void => row(type).querySelector<HTMLButtonElement>("button.bl-reset")!.click();
    return { ...view, row, monthsOf, useDefault };
  }

  it("battery lifetimes: Use default shows the default at once, and it stays when the server took it", async () => {
    const { el, writes, monthsOf, useDefault } = await lifetimes();
    expect([monthsOf("CR2032"), monthsOf("AA")]).to.deep.equal(["24", "12"]);
    useDefault("CR2032");
    await el.updateComplete;
    expect(sentOf(writes, "battery_lifetime_months")).to.deep.equal([{}]);
    expect(monthsOf("CR2032"), "the default, not the override on its way out").to.equal("18");
    expect(monthsOf("AA"), "a type without an override keeps its months").to.equal("12");

    writes[0].answer(withLifetimes({}));
    await tick();
    await el.updateComplete;
    expect([monthsOf("CR2032"), monthsOf("AA")]).to.deep.equal(["18", "12"]);
  });

  it("battery lifetimes: a refused Use default shows the override again", async () => {
    const { el, writes, monthsOf, useDefault } = await lifetimes();
    useDefault("CR2032");
    await el.updateComplete;
    expect(monthsOf("CR2032")).to.equal("18");
    writes[0].refuse();
    await waitUntil(() => monthsOf("CR2032") === "24", "the server's months show once the write was refused");
  });
});

// ─── H17 follow-up: a dialog taken out of the page ──────────────────────

describe("H17 follow-up: a dialog taken out of the page gives its previews back, and nothing but them", () => {
  const DISCARD = "maintenance_supporter/documents/discard_upload";
  const discards = (sent: SentMessage[]): unknown[] => sent.filter((m) => m.type === DISCARD).map((m) => m.doc_id);
  const png = (name: string): File => new File(["png"], name, { type: "image/png" });

  let created: string[] = [];
  let revoked: string[] = [];
  let realCreate: typeof URL.createObjectURL;
  let realRevoke: typeof URL.revokeObjectURL;
  let realFetch: typeof window.fetch;
  /** The upload route: answers with d1, d2, … once `uploads` lets it. */
  let uploads: Promise<unknown> = Promise.resolve();

  beforeEach(() => {
    created = [];
    revoked = [];
    uploads = Promise.resolve();
    realCreate = URL.createObjectURL;
    realRevoke = URL.revokeObjectURL;
    realFetch = window.fetch;
    URL.createObjectURL = () => {
      created.push(`blob:preview-${created.length + 1}`);
      return created[created.length - 1];
    };
    URL.revokeObjectURL = (url: string) => { revoked.push(url); };
    let n = 0;
    window.fetch = (async () => {
      await uploads;
      n += 1;
      return { ok: true, status: 200, json: async () => ({ id: `d${n}` }) } as Response;
    }) as typeof window.fetch;
  });
  afterEach(() => {
    URL.createObjectURL = realCreate;
    URL.revokeObjectURL = realRevoke;
    window.fetch = realFetch;
  });

  const givenBack = (): string[] => [...new Set(revoked)].sort();
  const previews = (photos: PhotoUploadController): string[] => photos.photos.map((p) => p.preview);

  /** A session with one photo from before it ("old") and, unless `empty`,
   *  two picked in it (d1, d2). */
  async function session(empty = false) {
    const { hass, sent } = createMockHass();
    const host = { addController: () => undefined, removeController: () => undefined, requestUpdate: () => undefined, updateComplete: Promise.resolve(true) };
    const photos = new PhotoUploadController(host, { entryId: () => "e1", hass: () => hass as never });
    photos.reset(["old"]);
    if (!empty) {
      await photos.addFiles([png("a.png"), png("b.png")]);
      expect(previews(photos)).to.deep.equal(["", "blob:preview-1", "blob:preview-2"]);
      expect(revoked, "kept while the dialog shows them").to.deep.equal([]);
    }
    return { photos, sent };
  }

  it("out of the page: the previews are given back; the photos stay, and Cancel still discards the uploads", async () => {
    const { photos, sent } = await session();
    photos.hostDisconnected();
    expect(givenBack()).to.deep.equal(["blob:preview-1", "blob:preview-2"]);
    expect(previews(photos), "no address that no longer works is kept").to.deep.equal(["", "", ""]);
    expect(photos.ids, "what a save on its way is about to attach").to.deep.equal(["old", "d1", "d2"]);
    expect(photos.uploadedIds).to.deep.equal(["d1", "d2"]);
    await tick();
    expect(discards(sent), "leaving the page discards nothing").to.deep.equal([]);

    photos.discardOrphans();
    await tick();
    expect(discards(sent), "the session's uploads, not the photo from before it").to.deep.equal(["d1", "d2"]);
  });

  it("back in the page: each photo picked in this session has a preview again, the one from before it none", async () => {
    const { photos, sent } = await session();
    photos.hostDisconnected();
    photos.hostConnected();
    expect(created).to.have.lengthOf(4);
    expect(previews(photos)).to.deep.equal(["", "blob:preview-3", "blob:preview-4"]);
    expect(photos.ids).to.deep.equal(["old", "d1", "d2"]);

    // Saved: the second round of previews is given back like the first.
    photos.markAttached();
    expect(givenBack()).to.deep.equal([...created].sort());
    await tick();
    expect(discards(sent)).to.deep.equal([]);
  });

  it("an upload that lands while the dialog is out of the page: listed, its preview made when the dialog is back", async () => {
    const { photos, sent } = await session(true);
    const gate = deferred<unknown>();
    uploads = gate.promise;
    const adding = photos.addFiles([png("a.png")]);
    photos.hostDisconnected();
    gate.resolve(null);
    await adding;
    expect(photos.ids, "the upload belongs to the session still").to.deep.equal(["old", "d1"]);
    expect(photos.uploadedIds).to.deep.equal(["d1"]);
    expect(created, "no preview for a dialog nobody sees").to.deep.equal([]);
    await tick();
    expect(discards(sent)).to.deep.equal([]);

    photos.hostConnected();
    expect(previews(photos)).to.deep.equal(["", "blob:preview-1"]);
    // Back in the page, a picked file has its preview at once again.
    uploads = Promise.resolve();
    await photos.addFiles([png("b.png")]);
    expect(previews(photos)).to.deep.equal(["", "blob:preview-1", "blob:preview-2"]);
  });

  it("told it is in the page without having left it: the previews stay as they are", async () => {
    const { photos } = await session();
    photos.hostConnected();
    expect(created, "no second preview over one that is shown").to.have.lengthOf(2);
    expect(previews(photos)).to.deep.equal(["", "blob:preview-1", "blob:preview-2"]);
    expect(revoked).to.deep.equal([]);
  });

  it("a session that ended before the dialog left: coming back makes no preview", async () => {
    const { photos } = await session();
    photos.markAttached();
    photos.hostDisconnected();
    photos.hostConnected();
    expect(created, "the two of the session, none after it").to.have.lengthOf(2);
    expect(givenBack()).to.deep.equal(["blob:preview-1", "blob:preview-2"]);
  });

  it("the complete dialog moved to another parent: the first preview is given back, the photo shows again and is completed with", async () => {
    const { hass, sent } = createMockHass({ handlers: { "maintenance_supporter/task/complete": () => ({ success: true }) } });
    const el = await fixture<MaintenanceCompleteDialog>(html`
      <maintenance-complete-dialog .hass=${hass} .entryId=${"entry1"} .taskId=${"task1"}
        .taskName=${"Filter"} .lang=${"en"}></maintenance-complete-dialog>
    `);
    el.open();
    await el.updateComplete;
    const tiles = (): HTMLImageElement[] => [...el.shadowRoot!.querySelectorAll<HTMLImageElement>(".photo-preview img")];
    const input = el.shadowRoot!.querySelector<HTMLInputElement>('.photo-pick-gallery input[type="file"]')!;
    const dt = new DataTransfer();
    dt.items.add(png("a.png"));
    input.files = dt.files;
    input.dispatchEvent(new Event("change"));
    await waitUntil(() => tiles().length === 1, "the photo is uploaded");
    expect(tiles()[0].getAttribute("src")).to.equal("blob:preview-1");

    const elsewhere = document.createElement("div");
    document.body.appendChild(elsewhere);
    try {
      elsewhere.appendChild(el);
      expect(revoked).to.deep.equal(["blob:preview-1"]);
      await el.updateComplete;
      expect(tiles().map((img) => img.getAttribute("src")), "drawn again with the new preview").to.deep.equal(["blob:preview-2"]);
      await tick();
      expect(discards(sent), "the move discards nothing").to.deep.equal([]);

      const buttons = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")];
      buttons[buttons.length - 1].click();
      await waitUntil(() => sent.some((m) => m.type === "maintenance_supporter/task/complete"), "the completion is sent");
      expect(sent.find((m) => m.type === "maintenance_supporter/task/complete")!.photo_doc_ids).to.deep.equal(["d1"]);
      await tick();
      expect(givenBack(), "saved: the second preview is given back too").to.deep.equal(["blob:preview-1", "blob:preview-2"]);
      expect(discards(sent)).to.deep.equal([]);
    } finally {
      elsewhere.remove();
    }
  });
});
