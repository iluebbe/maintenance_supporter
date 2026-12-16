/**
 * Who a task is meant for (helpers/assignees.ts, the twin of
 * helpers/assignees.py) and the person filters that read it.
 *
 * Discussion #110: a chore "Shared with" two people and no rotation matched
 * neither person's filter (and notified neither phone). Pins:
 *   - the rule: the responsible person, else everyone it is shared with
 *   - the panel's person filter (a section of the filter pane) offers and
 *     matches the people it is shared with
 *   - the calendar's user filter, upcoming and past
 *   - the card's "my tasks" saved view
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { taskIsFor, taskUserIds } from "../helpers/assignees";
import { buildCalendarBuckets, buildPastBuckets } from "../helpers/calendar-bucket";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";
import "../maintenance-card.js";
import type { MaintenanceSupporterCard } from "../maintenance-card";

describe("assignees: who a task is meant for", () => {
  it("is the responsible person, else everyone it is shared with", () => {
    expect(taskUserIds({ responsible_user_id: "ben", assignee_pool: ["ann", "ben"] })).to.deep.equal(["ben"]);
    expect(taskUserIds({ responsible_user_id: null, assignee_pool: ["ann", "ben", "ann", ""] })).to.deep.equal(["ann", "ben"]);
    expect(taskUserIds({})).to.deep.equal([]);
    expect(taskIsFor({ assignee_pool: ["ann", "ben"] }, "ann")).to.equal(true);
    expect(taskIsFor({ responsible_user_id: "ben", assignee_pool: ["ann", "ben"] }, "ann")).to.equal(false);
    expect(taskIsFor({ assignee_pool: ["ann"] }, null)).to.equal(false);
  });
});

describe("calendar: the user filter includes shared tasks", () => {
  const TODAY = "2026-05-01";
  const calTask = (over: Record<string, unknown>) => ({
    id: "t", name: "Task", enabled: true, schedule_type: "time_based", interval_days: 30,
    status: "ok", next_due: "2026-05-02", days_until_due: 1, history: [],
    responsible_user_id: null, ...over,
  });
  const objs = (tasks: unknown[]) =>
    [{ entry_id: "e1", object: { id: "o1", name: "House" }, tasks }] as never;

  it("upcoming: shared with nobody on duty shows for each member, a rotation only for whose turn it is", () => {
    const tasks = [
      calTask({ id: "shared", assignee_pool: ["ann", "ben"] }),
      calTask({ id: "rota", assignee_pool: ["ann", "ben"], rotation_strategy: "round_robin", responsible_user_id: "ben" }),
      calTask({ id: "house" }),
    ];
    const ids = (user: string) =>
      buildCalendarBuckets(objs(tasks), TODAY, 7, user).flatMap((b) => b.events).map((e) => e.task_id).sort();
    expect([...new Set(ids("ann"))]).to.deep.equal(["shared"]);
    expect([...new Set(ids("ben"))]).to.deep.equal(["rota", "shared"]);
  });

  it("past: the same rule", () => {
    const done = [{ type: "completed", timestamp: "2026-04-28T10:00:00" }];
    const tasks = [
      calTask({ id: "shared", assignee_pool: ["ann", "ben"], history: done }),
      calTask({ id: "bens", responsible_user_id: "ben", history: done }),
    ];
    const ids = buildPastBuckets(objs(tasks), TODAY, 30, "ann").flatMap((b) => b.events).map((e) => e.task_id);
    expect(ids).to.deep.equal(["shared"]);
  });
});

describe("panel: the person filter includes shared tasks", () => {
  beforeEach(() => {
    resetTaskSeq();
    localStorage.clear();
    localStorage.setItem("msp-overview-tab", "dashboard");
  });
  afterEach(() => localStorage.clear());

  it("offers the people a task is shared with and lists the shared task under each", async () => {
    const { el } = await mountPanel(
      [
        obj("e1", [
          task({ name: "Clean gutters", assignee_pool: ["u-ann", "u-ben"] }),
          task({ name: "Descale kettle", responsible_user_id: "u-ann" }),
          task({ name: "Service boiler" }),
        ]),
      ],
      { "maintenance_supporter/users/list": () => ({ users: [{ id: "u-ann", name: "Ann" }, { id: "u-ben", name: "Ben" }] }) },
    );
    await new Promise((r) => setTimeout(r, 30));
    await el.updateComplete;
    // The person filter is a section of the filter pane, behind the Filters chip.
    sr(el).querySelector<HTMLElement>('.ms-toolbar .ms-chip[aria-expanded="false"]')!.click();
    await el.updateComplete;
    const label = (o: Element) => o.querySelector(".ms-pane-option-label")!.textContent!.trim();
    const userOptions = () => {
      const section = [...sr(el).querySelectorAll(".ms-filter-pane .ms-pane-section")]
        .find((s) => s.querySelector(".ms-pane-section-head")!.textContent!.trim().startsWith("User"))!;
      return [...section.querySelectorAll<HTMLElement>(".ms-pane-option")];
    };
    // "My Tasks" first, then the people. Ben is responsible for nothing, but
    // the gutters are shared with him.
    expect(userOptions().map(label)).to.deep.equal(["My Tasks", "Ann", "Ben"]);

    const rowsFor = async (name: string) => {
      const option = userOptions().find((o) => label(o) === name)!;
      option.click();
      await el.updateComplete;
      expect(userOptions().filter((o) => o.getAttribute("aria-checked") === "true").map(label), "the one person ticked").to.deep.equal([name]);
      return [...sr(el).querySelectorAll(".task-name")].map((n) => n.textContent!.trim());
    };
    const all = [...sr(el).querySelectorAll(".task-name")].map((n) => n.textContent!.trim());
    expect(all.some((r) => r.includes("Service boiler")), "unfiltered: every task").to.equal(true);
    const anns = await rowsFor("Ann");
    expect((el as unknown as { _filterUser: string | null })._filterUser).to.equal("u-ann");
    expect(anns.some((r) => r.includes("Clean gutters"))).to.equal(true);
    expect(anns.some((r) => r.includes("Descale kettle"))).to.equal(true);
    expect(anns.some((r) => r.includes("Service boiler"))).to.equal(false);
    const bens = await rowsFor("Ben");
    expect(bens.some((r) => r.includes("Clean gutters"))).to.equal(true);
    expect(bens.some((r) => r.includes("Descale kettle"))).to.equal(false);
  });

  it("groups a shared task under each of its people, as the filter lists it", async () => {
    const { el } = await mountPanel(
      [
        obj("e1", [
          task({ name: "Clean gutters", assignee_pool: ["u-ann", "u-ben"] }),
          task({ name: "Descale kettle", responsible_user_id: "u-ann" }),
          task({ name: "Mow lawn", assignee_pool: ["u-ann", "u-ben"], rotation_strategy: "round_robin", responsible_user_id: "u-ben" }),
          task({ name: "Service boiler" }),
        ]),
      ],
      { "maintenance_supporter/users/list": () => ({ users: [{ id: "u-ann", name: "Ann" }, { id: "u-ben", name: "Ben" }] }) },
    );
    await new Promise((r) => setTimeout(r, 30));
    // Group by is a plain dropdown in the toolbar where ha-dropdown is not registered (as here).
    const groupSelect = sr(el).querySelector<HTMLSelectElement>(".ms-toolbar .ms-toolbar-group select")!;
    expect(!!groupSelect.querySelector('option[value="user"]'), "offers grouping by person").to.equal(true);
    groupSelect.value = "user";
    groupSelect.dispatchEvent(new Event("change"));
    await el.updateComplete;
    const groups = Object.fromEntries(
      [...sr(el).querySelectorAll(".group-section")].map((g) => [
        g.querySelector(".group-section-header span")!.textContent!.trim(),
        [...g.querySelectorAll(".task-name")].map((n) => n.textContent!.trim()).join(" | "),
      ]),
    );
    expect(Object.keys(groups)).to.have.length(3);
    expect(groups["Ann"]).to.include("Clean gutters").and.to.include("Descale kettle").and.not.include("Mow lawn");
    expect(groups["Ben"]).to.include("Clean gutters").and.to.include("Mow lawn").and.not.include("Descale kettle");
    const nobody = Object.entries(groups).find(([k]) => k !== "Ann" && k !== "Ben")![1];
    expect(nobody).to.include("Service boiler").and.not.include("Clean gutters");
  });
});

describe("card: a 'my tasks' view includes shared tasks", () => {
  it("lists a task shared with the viewer while nobody is responsible", async () => {
    const T = (id: string, name: string, extra: Record<string, unknown> = {}) =>
      ({ id, name, status: "overdue", days_until_due: -1, type: "service", ...extra });
    const objects = [{
      entry_id: "e1", object: { id: "e1", name: "House" },
      tasks: [
        T("t1", "Clean gutters", { responsible_user_id: null, assignee_pool: ["u1", "u2"] }),
        T("t2", "Mow lawn", { responsible_user_id: "u2", assignee_pool: ["u1", "u2"], rotation_strategy: "round_robin" }),
        T("t3", "Service boiler", { responsible_user_id: null }),
      ],
    }];
    const views = [{ id: "vmine", name: "Mine", filters: { status: "", user_id: "current_user", label: null, archived: false, sort_mode: "due_date", group_by: "none" } }];
    const hass = {
      language: "en",
      user: { id: "u1", name: "Ann", is_admin: true, is_owner: true },
      connection: {
        sendMessagePromise: async (msg: { type: string }) => {
          if (msg.type === "maintenance_supporter/objects") return { objects };
          if (msg.type === "maintenance_supporter/views/list") return { views };
          return { overdue: 0, due_soon: 0, triggered: 0, ok: 0, total: 0 };
        },
        subscribeMessage: async () => () => {},
      },
    };
    const el = await fixture<MaintenanceSupporterCard>(
      html`<maintenance-supporter-card .hass=${hass as never}></maintenance-supporter-card>`,
    );
    el.setConfig({ type: "custom:maintenance-supporter-card", show_actions: false, view_id: "vmine" } as never);
    const names = () => [...el.shadowRoot!.querySelectorAll(".task-name")].map((n) => n.textContent?.trim() || "");
    await waitUntil(() => names().length === 1, "view filter applied", { timeout: 2000 });
    expect(names()).to.deep.equal(["Clean gutters"]);
  });
});
