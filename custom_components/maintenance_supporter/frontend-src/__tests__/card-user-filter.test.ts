/**
 * `filter_users` (#310): a task card for one person's tasks.
 *
 * The ids as configured, OR semantics like the other list filters, with
 * `current_user` standing for whoever is logged in on the screen. A task is
 * meant for its responsible person; with nobody responsible, for everyone it
 * is shared with (helpers/assignees). A task without a person never matches.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../maintenance-card.js";
import "../maintenance-card-editor.js";
import type { MaintenanceSupporterCard } from "../maintenance-card";
import type { CardConfig } from "../types";

const T = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id, name, status: "overdue", days_until_due: -1, type: "service", ...extra,
});

const OBJECTS = [
  {
    entry_id: "e1",
    object: { id: "e1", name: "Kitchen" },
    tasks: [
      T("t1", "Descale kettle", { responsible_user_id: "anna" }),
      T("t2", "Empty bin", { responsible_user_id: "ben", assignee_pool: ["anna", "ben"] }), // a rotation, Ben's turn
      T("t3", "Water plants", { assignee_pool: ["anna", "cleo"] }), // shared, nobody responsible
      T("t4", "Clean filter"), // nobody
      T("t5", "Wipe oven", { responsible_user_id: "cleo", priority: "high" }),
    ],
  },
];

const USERS = [
  { id: "ben", name: "Ben" },
  { id: "anna", name: "Anna" },
  { id: "cleo", name: "Cleo" },
];

const VIEWS = [
  { id: "v-anna", name: "Anna", filters: { status: "", user_id: "anna", label: null, priority: null, archived: false, sort_mode: "due_date", group_by: "none" } },
];

function mockHass(userId: string | null = "anna", users: unknown = USERS) {
  return {
    language: "en",
    user: userId ? { id: userId, name: "Tester", is_admin: true, is_owner: true } : undefined,
    connection: {
      sendMessagePromise: async (msg: { type: string }) => {
        if (msg.type === "maintenance_supporter/objects") return { objects: OBJECTS };
        if (msg.type === "maintenance_supporter/views/list") return { views: VIEWS };
        if (msg.type === "maintenance_supporter/users/list") {
          if (users === null) throw new Error("no users");
          return { users };
        }
        return { overdue: 0, due_soon: 0, triggered: 0, ok: 0, total: 0 };
      },
      subscribeMessage: async () => () => {},
    },
  };
}

async function mount(config: Record<string, unknown> = {}, userId: string | null = "anna") {
  const el = await fixture<MaintenanceSupporterCard>(
    html`<maintenance-supporter-card></maintenance-supporter-card>`
  );
  el.setConfig({ type: "custom:maintenance-supporter-card", show_actions: false, ...config } as never);
  el.hass = mockHass(userId) as never;
  await waitUntil(
    () => el.shadowRoot!.querySelectorAll(".task-name, .empty-card").length > 0,
    "card renders",
    { timeout: 2000 }
  );
  await el.updateComplete;
  return el;
}

const names = (el: MaintenanceSupporterCard) =>
  [...el.shadowRoot!.querySelectorAll(".task-name")].map((n) => n.textContent?.trim() || "").sort();

describe("maintenance-card person filter (#310)", () => {
  it("shows every task when no person is set", async () => {
    expect(names(await mount())).to.have.lengthOf(5);
    expect(names(await mount({ filter_users: [] }))).to.have.lengthOf(5);
  });

  it("one person: their own tasks and the ones shared with them while nobody is responsible", async () => {
    const el = await mount({ filter_users: ["anna"] });
    expect(names(el)).to.deep.equal(["Descale kettle", "Water plants"]);
  });

  it("a rotation counts for whoever's turn it is, not for the rest of the pool", async () => {
    expect(names(await mount({ filter_users: ["ben"] }))).to.deep.equal(["Empty bin"]);
    // Anna is in that pool, and it is not her turn.
    expect(names(await mount({ filter_users: ["anna"] }))).to.not.include("Empty bin");
  });

  it("several people: a task for any of them", async () => {
    const el = await mount({ filter_users: ["ben", "cleo"] });
    expect(names(el)).to.deep.equal(["Empty bin", "Water plants", "Wipe oven"]);
  });

  it("a task without a person never matches", async () => {
    for (const filter_users of [["anna"], ["ben"], ["cleo"], ["anna", "ben", "cleo"]]) {
      expect(names(await mount({ filter_users }))).to.not.include("Clean filter");
    }
  });

  it("current_user is whoever is logged in on this screen", async () => {
    expect(names(await mount({ filter_users: ["current_user"] }, "anna"))).to.deep.equal(["Descale kettle", "Water plants"]);
    expect(names(await mount({ filter_users: ["current_user"] }, "cleo"))).to.deep.equal(["Water plants", "Wipe oven"]);
  });

  it("current_user next to a fixed person keeps both", async () => {
    const el = await mount({ filter_users: ["current_user", "ben"] }, "cleo");
    expect(names(el)).to.deep.equal(["Empty bin", "Water plants", "Wipe oven"]);
  });

  it("current_user with nobody logged in matches nothing instead of everything", async () => {
    const el = await mount({ filter_users: ["current_user"] }, null);
    expect(names(el)).to.deep.equal([]);
    expect(!!el.shadowRoot!.querySelector(".empty-card")).to.equal(true);
  });

  it("an id nobody carries matches nothing", async () => {
    expect(names(await mount({ filter_users: ["gone"] }))).to.deep.equal([]);
  });

  it("is ANDed with the other filters", async () => {
    expect(names(await mount({ filter_users: ["cleo"], filter_priority: ["high"] }))).to.deep.equal(["Wipe oven"]);
    expect(names(await mount({ filter_users: ["ben"], filter_priority: ["high"] }))).to.deep.equal([]);
  });

  it("is ANDed with a saved view's person", async () => {
    // Anna's view and Cleo's card: only what is meant for both.
    expect(names(await mount({ filter_users: ["cleo"], view_id: "v-anna" }))).to.deep.equal(["Water plants"]);
  });
});

describe("maintenance-card editor: people (#310)", () => {
  async function editor(config: Record<string, unknown> = {}, users: unknown = USERS) {
    const el = await fixture<HTMLElement & { setConfig(c: CardConfig): void; hass: unknown; updateComplete: Promise<boolean> }>(
      html`<maintenance-supporter-card-editor></maintenance-supporter-card-editor>`
    );
    el.setConfig({ type: "custom:maintenance-supporter-card", ...config } as CardConfig);
    const changes: CardConfig[] = [];
    el.addEventListener("config-changed", (e) => changes.push((e as CustomEvent).detail.config));
    el.hass = mockHass("anna", users);
    await waitUntil(() => el.shadowRoot!.querySelectorAll(".object-row").length > 0, "editor renders", { timeout: 2000 });
    // The users arrive after the objects and the views.
    await new Promise((r) => setTimeout(r, 30));
    await el.updateComplete;
    return { el, changes };
  }
  const rows = (el: HTMLElement) =>
    [...el.shadowRoot!.querySelectorAll<HTMLElement>(".users-field .object-row")].map((r) => ({
      text: r.querySelector("span")!.textContent!.trim(),
      checked: r.querySelector<HTMLInputElement>("input")!.checked,
      stale: r.classList.contains("stale"),
    }));
  const tick = async (el: HTMLElement & { updateComplete: Promise<boolean> }, id: string, on: boolean) => {
    const box = el.shadowRoot!.querySelector<HTMLInputElement>(`.users-field input[data-user="${id}"]`)!;
    box.checked = on;
    box.dispatchEvent(new Event("change"));
    await el.updateComplete;
  };

  it("offers whoever is looking first, then the people by name", async () => {
    const { el } = await editor();
    expect(rows(el).map((r) => r.text)).to.deep.equal(["Whoever is looking at the card", "Anna", "Ben", "Cleo"]);
    expect(rows(el).some((r) => r.checked)).to.equal(false);
    expect(el.shadowRoot!.querySelector(".users-field .field-help")!.textContent).to.contain("everyone's tasks");
  });

  it("ticking writes the ids, unticking the last one removes the key", async () => {
    const { el, changes } = await editor();
    await tick(el, "current_user", true);
    expect(changes.at(-1)!.filter_users).to.deep.equal(["current_user"]);
    await tick(el, "ben", true);
    expect(changes.at(-1)!.filter_users).to.deep.equal(["current_user", "ben"]);
    await tick(el, "current_user", false);
    expect(changes.at(-1)!.filter_users).to.deep.equal(["ben"]);
    await tick(el, "ben", false);
    expect("filter_users" in changes.at(-1)!).to.equal(false);
  });

  it("shows what is configured as ticked", async () => {
    const { el } = await editor({ filter_users: ["cleo", "current_user"] });
    expect(rows(el).filter((r) => r.checked).map((r) => r.text)).to.deep.equal(["Whoever is looking at the card", "Cleo"]);
  });

  it("an id nobody carries any more stays visible and can only be unticked", async () => {
    const { el, changes } = await editor({ filter_users: ["gone", "anna"] });
    const stale = rows(el).filter((r) => r.stale);
    expect(stale).to.deep.equal([{ text: "gone", checked: true, stale: true }]);
    const box = el.shadowRoot!.querySelector<HTMLInputElement>(".users-field .object-row.stale input")!;
    box.dispatchEvent(new Event("change"));
    expect(changes.at(-1)!.filter_users).to.deep.equal(["anna"]);
  });

  it("without the list of people the field stays away, unless something is configured", async () => {
    const none = await editor({}, null);
    expect(!!none.el.shadowRoot!.querySelector(".users-field")).to.equal(false);
    const set = await editor({ filter_users: ["anna"] }, null);
    // Nothing is called stale while the list could not be read.
    expect(rows(set.el)).to.deep.equal([{ text: "Whoever is looking at the card", checked: false, stale: false }]);
  });
});
