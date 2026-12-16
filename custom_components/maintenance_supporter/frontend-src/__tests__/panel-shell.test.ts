import { expect } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";
import { addDaysIso, haToday } from "../helpers/ha-time";

/** The toolbar's selection chip (the tick-boxes icon beside Filters). */
const selectionChip = (el: HTMLElement) => sr(el).querySelector<HTMLElement>(".ms-toolbar .ms-chip.icon-only")!;

describe("panel shell", () => {
  beforeEach(() => {
    resetTaskSeq();
    localStorage.clear();
    localStorage.setItem("msp-overview-tab", "dashboard");
  });
  afterEach(() => localStorage.clear());

  it("bulk select-all covers visible rows only and bulk Complete sends one call per selection", async () => {
    const { el, sent } = await mountPanel([
      obj("e1", [
        task({ name: "Active A" }),
        task({ name: "Active B" }),
        task({ name: "Active C" }),
        task({ name: "Gone", archived: true }),
      ]),
    ]);

    // Enter bulk mode.
    expect(selectionChip(el).getAttribute("aria-pressed")).to.equal("false");
    selectionChip(el).click();
    await el.updateComplete;
    expect(sr(el).querySelector(".bulk-bar"), "bulk bar visible").to.exist;
    expect(selectionChip(el).getAttribute("aria-pressed")).to.equal("true");

    // Select all → exactly the 3 visible (non-archived) rows get checkboxes.
    sr(el).querySelector<HTMLInputElement>(".bulk-selectall input")!.click();
    await el.updateComplete;
    const checked = [...sr(el).querySelectorAll<HTMLInputElement>(".bulk-check input")]
      .filter((c) => c.checked);
    expect(checked.length).to.equal(3);

    // Bulk Complete → one task/complete per selected task, none for archived.
    const completeBtn = sr(el).querySelector<HTMLElement>(".bulk-actions ha-button")!;
    completeBtn.click();
    await new Promise((r) => setTimeout(r, 40));
    await el.updateComplete;

    const completes = sent.filter((m) => m.type === "maintenance_supporter/task/complete");
    expect(completes.length).to.equal(3);
    expect(new Set(completes.map((m) => m.task_id))).to.deep.equal(
      new Set(["t1", "t2", "t3"]),
    );
    // Bulk mode exits after the action.
    expect(sr(el).querySelector(".bulk-bar")).to.be.null;
  });

  it("bulk Archive sends task/archive for the manually selected rows only", async () => {
    const { el, sent } = await mountPanel([
      obj("e1", [task({ name: "One" }), task({ name: "Two" }), task({ name: "Three" })]),
    ]);

    selectionChip(el).click();
    await el.updateComplete;

    // Tick rows 1 and 3 via their row checkboxes.
    const boxes = [...sr(el).querySelectorAll<HTMLInputElement>(".bulk-check input")];
    boxes[0].click();
    boxes[2].click();
    await el.updateComplete;

    // Second bulk action button is Archive.
    const actions = [...sr(el).querySelectorAll<HTMLElement>(".bulk-actions ha-button")];
    actions[1].click();
    await new Promise((r) => setTimeout(r, 40));
    await el.updateComplete;

    const archives = sent.filter((m) => m.type === "maintenance_supporter/task/archive");
    expect(archives.length).to.equal(2);
    expect(new Set(archives.map((m) => m.task_id))).to.deep.equal(new Set(["t1", "t3"]));
    expect(sent.filter((m) => m.type === "maintenance_supporter/task/complete").length)
      .to.equal(0);
  });

  it("'/' opens the command palette, filters, and navigates to the task", async () => {
    const { el } = await mountPanel([
      obj("e1", [task({ name: "Filter Wechsel" }), task({ name: "Pumpe prüfen" })]),
    ]);

    // Ctrl+K must NOT open it — that's HA's own global-search hotkey and the
    // panel used to shadow it (changed in 2.18.1).
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
    await el.updateComplete;
    expect(sr(el).querySelector(".palette-input"), "Ctrl+K stays HA's").to.be.null;

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "/" }));
    await el.updateComplete;
    const input = sr(el).querySelector<HTMLInputElement>(".palette-input");
    expect(input, "palette opened").to.exist;

    input!.value = "Filter";
    input!.dispatchEvent(new Event("input"));
    await el.updateComplete;

    const results = [...sr(el).querySelectorAll(".palette-results .palette-label")]
      .map((r) => r.textContent?.trim());
    expect(results).to.include("Filter Wechsel");
    expect(results).to.not.include("Pumpe prüfen");

    // Click the task result → task detail renders.
    const hit = [...sr(el).querySelectorAll<HTMLElement>(".palette-results > *")]
      .find((r) => /Filter Wechsel/.test(r.textContent || ""))!;
    hit.click();
    await new Promise((r) => setTimeout(r, 20));
    await el.updateComplete;
    expect(sr(el).querySelector(".palette-input"), "palette closed").to.be.null;
    expect(sr(el).querySelector(".task-header"), "task detail rendered").to.exist;
    expect(sr(el).querySelector(".task-name-breadcrumb")!.textContent)
      .to.include("Filter Wechsel");
  });

  it("'/' while typing in a text field does not open the palette", async () => {
    const { el } = await mountPanel([
      obj("e1", [task({ name: "Filter Wechsel" })]),
    ]);
    const field = document.createElement("input");
    document.body.appendChild(field);
    try {
      field.dispatchEvent(
        new KeyboardEvent("keydown", { key: "/", bubbles: true, composed: true }),
      );
      await el.updateComplete;
      expect(sr(el).querySelector(".palette-input")).to.be.null;
    } finally {
      field.remove();
    }
  });

  it("Today view buckets overdue / due-today / this-week and hides later tasks", async () => {
    localStorage.setItem("msp-overview-tab", "today");
    const { el } = await mountPanel([
      obj("e1", [
        task({ name: "Late", status: "overdue", days_until_due: -3 }),
        task({ name: "Now", status: "due_soon", days_until_due: 0 }),
        task({ name: "Soon", status: "due_soon", days_until_due: 3 }),
        task({ name: "Later", status: "ok", days_until_due: 20 }),
      ]),
    ]);

    const view = sr(el).querySelector(".today-view");
    expect(view, "today view rendered").to.exist;
    const sections = [...sr(el).querySelectorAll(".today-section")];
    const byHeader = (re: RegExp) =>
      sections.find((s) => re.test(s.querySelector(".today-section-header")!.textContent || ""));

    const textOf = (s: Element | undefined) =>
      [...(s?.querySelectorAll(".today-task") || [])].map((t2) => t2.textContent?.trim());

    const all = sections.flatMap((s) => textOf(s));
    expect(all).to.include("Late");
    expect(all).to.include("Now");
    expect(all).to.include("Soon");
    expect(all).to.not.include("Later");
    // Overdue section leads with the late task.
    const overdueSection = byHeader(/overdue|überfällig/i);
    expect(textOf(overdueSection)).to.include("Late");
  });

  it("Today view keeps triggered tasks apart from overdue ones (consistency audit 2026-10-16)", async () => {
    // One "Overdue" list held both: it read 8 under a header saying 4 overdue
    // and 4 triggered, and the triggered rows showed a bare dash.
    localStorage.setItem("msp-overview-tab", "today");
    // HA's day: the UTC date is a day off for hours around midnight.
    const nineDaysAgo = addDaysIso(haToday(), -9);
    const { el } = await mountPanel([
      obj("e1", [
        task({ name: "Late", status: "overdue", days_until_due: -3 }),
        task({ name: "Clogged", status: "triggered", trigger_active: true, days_until_due: null, last_performed: nineDaysAgo }),
      ]),
    ]);
    const sections = [...sr(el).querySelectorAll(".today-section")];
    const byClass = (cls: string) =>
      sections.find((s) => s.querySelector(".today-section-header")!.classList.contains(cls));
    const names = (s: Element | undefined) =>
      [...(s?.querySelectorAll(".today-task") || [])].map((t2) => t2.textContent?.trim());
    expect(names(byClass("overdue"))).to.deep.equal(["Late"]);
    expect(names(byClass("triggered"))).to.deep.equal(["Clogged"]);
    const sub = byClass("triggered")!.querySelector(".today-object-text")!.textContent!;
    expect(sub).to.include("done 9 d ago");
  });

  it("Today rows name the responsible person, except under the person filter (#169)", async () => {
    localStorage.setItem("msp-overview-tab", "today");
    const { el } = await mountPanel(
      [
        obj("e1", [
          task({ name: "Assigned", status: "overdue", days_until_due: -1, responsible_user_id: "u-anna" }),
          task({ name: "Nobody", status: "overdue", days_until_due: -2 }),
        ]),
      ],
      { "maintenance_supporter/users/list": () => ({ users: [{ id: "u-anna", name: "Anna" }] }) },
    );
    await new Promise((r) => setTimeout(r, 30));
    await el.updateComplete;
    const rowOf = (name: string) =>
      [...sr(el).querySelectorAll(".today-row")].find((r) => r.querySelector(".today-task")?.textContent?.trim() === name)!;
    expect(rowOf("Assigned").querySelector(".today-person")!.textContent).to.include("Anna");
    expect(rowOf("Nobody").querySelector(".today-person")).to.equal(null);

    // Filtering by that person makes the chip redundant — every row is hers.
    (el as unknown as { _filterUser: string | null })._filterUser = "u-anna";
    await el.updateComplete;
    expect(sr(el).querySelector(".today-person")).to.equal(null);
  });

  it("the person filter lists the responsible people and shows a saved view's person", async () => {
    const { el } = await mountPanel(
      [
        obj("e1", [
          task({ name: "Hers", responsible_user_id: "u-anna" }),
          task({ name: "His", responsible_user_id: "u-ben" }),
          task({ name: "Nobody's" }),
        ]),
      ],
      {
        "maintenance_supporter/users/list": () => ({ users: [{ id: "u-anna", name: "Anna" }, { id: "u-ben", name: "Ben" }, { id: "u-idle", name: "Idle" }] }),
        "maintenance_supporter/views/list": () => ({ views: [{ id: "v-anna", name: "Anna's tasks", filters: { user_id: "u-anna" } }] }),
      },
    );
    await new Promise((r) => setTimeout(r, 30));
    await el.updateComplete;
    // The filters live in the pane behind the Filters chip.
    sr(el).querySelector<HTMLElement>(".ms-toolbar .ms-chip")!.click();
    await el.updateComplete;
    // The pane's person section: the one that offers "My Tasks".
    const label = (o: Element) => o.querySelector(".ms-pane-option-label")!.textContent!.trim();
    const userOptions = () => {
      const section = [...sr(el).querySelectorAll(".ms-filter-pane .ms-pane-section")]
        .find((s) => [...s.querySelectorAll(".ms-pane-option")].some((o) => label(o) === "My Tasks"))!;
      return [...section.querySelectorAll<HTMLButtonElement>(".ms-pane-option")];
    };
    const ticked = () => userOptions().filter((o) => o.getAttribute("aria-checked") === "true").map(label);
    // Everyone responsible for a task, by name — not people without tasks.
    expect(userOptions().map(label)).to.deep.equal(["My Tasks", "Anna", "Ben"]);
    expect(ticked()).to.deep.equal([]);

    // A saved view that narrows to one person shows that person — the filter
    // used to stay blank because only "All" and "My tasks" existed.
    (el as unknown as { _applyView(id: string): void })._applyView("v-anna");
    await el.updateComplete;
    expect(ticked()).to.deep.equal(["Anna"]);
    const rows = [...sr(el).querySelectorAll(".task-name")].map((n) => n.textContent!.trim());
    expect(rows.some((r) => r.includes("Hers"))).to.equal(true);
    expect(rows.some((r) => r.includes("His") || r.includes("Nobody"))).to.equal(false);

    // Picking a person by hand filters the same way.
    userOptions().find((o) => label(o) === "Ben")!.click();
    await el.updateComplete;
    expect((el as unknown as { _filterUser: string | null })._filterUser).to.equal("u-ben");
    expect(ticked()).to.deep.equal(["Ben"]);
  });

  it("without Home Assistant's dropdown, Group by and Sort by are plain dropdowns in the toolbar", async () => {
    // This file registers none of Home Assistant's elements: the toolbar's
    // two menus fall back to the browser's select, so a core that lacks
    // ha-dropdown can still group and sort (overview-beta-toolbar.test.ts
    // has the chips).
    expect(!!customElements.get("ha-dropdown"), "no ha-dropdown here").to.equal(false);
    const { el } = await mountPanel([
      obj("e1", [task({ name: "Zeta", days_until_due: 1 })], "Boiler"),
      obj("e2", [task({ name: "Alpha", days_until_due: 5 })], "Car"),
    ]);
    const p = el as unknown as { _sortMode: string; _groupByMode: string; updateComplete: Promise<unknown> };
    const bar = sr(el).querySelector(".ms-toolbar")!;
    expect(bar.querySelectorAll("ha-dropdown").length, "no menu that would not open").to.equal(0);
    const group = bar.querySelector<HTMLSelectElement>(".filter-field.ms-toolbar-group select")!;
    const sort = bar.querySelector<HTMLSelectElement>(".filter-field.ms-toolbar-sort select")!;
    expect(group.value).to.equal("none");
    expect(sort.value).to.equal("due_date");
    expect([...sort.options].map((o) => o.value)).to.include.members(["due_date", "object", "task_name"]);
    const names = () => [...sr(el).querySelectorAll(".task-table .task-row:not(.virt-sizer) .cell.task-name")].map((n) => n.textContent!.trim());
    expect(names()).to.deep.equal(["Zeta", "Alpha"]);

    sort.value = "task_name";
    sort.dispatchEvent(new Event("change"));
    await p.updateComplete;
    expect(p._sortMode).to.equal("task_name");
    expect(localStorage.getItem("maintenance_supporter_sort")).to.equal("task_name");
    expect(names()).to.deep.equal(["Alpha", "Zeta"]);

    group.value = "object";
    group.dispatchEvent(new Event("change"));
    await p.updateComplete;
    expect(p._groupByMode).to.equal("object");
    expect(localStorage.getItem("maintenance_supporter_groupby")).to.equal("object");
    expect(!!sr(el).querySelector(".task-table.grouped"), "the list is grouped").to.equal(true);
  });

  it("Today person chip stays readable on a phone next to a long object name (#169)", async () => {
    localStorage.setItem("msp-overview-tab", "today");
    await setViewport({ width: 360, height: 800 });
    try {
      const { el } = await mountPanel(
        [
          obj("e1", [task({ name: "Descale and clean the filter thoroughly", status: "overdue", days_until_due: -248, responsible_user_id: "u-max" })],
            "Dishwasher in the basement utility room 12345"),
        ],
        { "maintenance_supporter/users/list": () => ({ users: [{ id: "u-max", name: "Maximiliane Schneider-Hoffmann" }] }) },
      );
      await new Promise((r) => setTimeout(r, 30));
      await el.updateComplete;
      const line = sr(el).querySelector<HTMLElement>(".today-object")!;
      const chip = line.querySelector<HTMLElement>(".today-person")!;
      const lineBox = line.getBoundingClientRect();
      const chipBox = chip.getBoundingClientRect();
      // Narrow: the avatar alone (initials in the member's colour), fully inside the line.
      const avatar = chip.querySelector<HTMLElement>(".person-avatar")!;
      expect(avatar.textContent!.trim()).to.equal("MS");
      expect(getComputedStyle(chip.querySelector(".person-name")!).display, "name hidden on narrow").to.equal("none");
      const visible = Math.min(chipBox.right, lineBox.right) - Math.max(chipBox.left, lineBox.left);
      expect(visible, "avatar visible inside the line").to.be.greaterThan(16);
      expect(chipBox.right, "chip does not overflow the line").to.be.at.most(lineBox.right + 1);
      // The object text gave way (ellipsis), not the person.
      const text = line.querySelector<HTMLElement>(".today-object-text")!;
      expect(text.scrollWidth).to.be.greaterThan(text.clientWidth);
      expect(chip.getAttribute("title")).to.equal("Maximiliane Schneider-Hoffmann");
    } finally {
      await setViewport({ width: 1280, height: 800 });
    }
  });

  it("virtualizes the table above the threshold and moves the window on scroll", async () => {
    const many = Array.from({ length: 150 }, (_, i) =>
      task({ name: `Bulk ${String(i).padStart(3, "0")}`, days_until_due: (i % 40) + 1 }),
    );
    const { el } = await mountPanel([obj("e1", many)]);

    const table = sr(el).querySelector(".task-table");
    expect(table, "table rendered").to.exist;
    expect(table!.classList.contains("virtual"), "virtual mode active").to.be.true;

    const domRows = () =>
      [...sr(el).querySelectorAll(".task-table .task-row:not(.virt-sizer)")];
    expect(domRows().length).to.be.lessThan(120);
    expect(domRows().length).to.be.greaterThan(5);

    // Scroll the content container → the window shifts and a top spacer grows.
    const content = sr(el).querySelector<HTMLElement>(".content")!;
    content.scrollTop = 3000;
    content.dispatchEvent(new Event("scroll"));
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await new Promise((r) => setTimeout(r, 30));
    await el.updateComplete;

    const spacer = sr(el).querySelector<HTMLElement>(".task-table .virt-spacer");
    expect(spacer, "top spacer present after scroll").to.exist;
    expect(parseInt(spacer!.style.height, 10)).to.be.greaterThan(0);
    const firstName = domRows()[0]?.querySelector(".task-name")?.textContent?.trim();
    expect(firstName).to.not.equal("Bulk 000");
  });
});
