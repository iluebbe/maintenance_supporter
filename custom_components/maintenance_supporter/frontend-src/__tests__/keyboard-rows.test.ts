/**
 * Rows, tiles, breadcrumbs and chips by keyboard (P17 of the bug audit
 * 2026-12-22), and "No area" at the end of a list grouped by area (P16).
 * That no click-only element comes back is tests/test_keyboard_reach.py's.
 */

import { expect, waitUntil } from "@open-wc/testing";
import { DEFAULT_SETTINGS_RESPONSE } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, task } from "./_panel-utils.js";

type Priv = HTMLElement & Record<string, unknown> & { updateComplete: Promise<unknown>; requestUpdate(): void; _bulk: Record<string, unknown> };

const AREAS = { kitchen: { area_id: "kitchen", name: "Kitchen" }, zoo: { area_id: "zoo", name: "Zoo" } };

async function mount(tab: string) {
  resetTaskSeq();
  localStorage.clear();
  localStorage.setItem("msp-overview-tab", tab);
  const inArea = (id: string, name: string, area: string | null) => {
    const o = obj(id, [task({ status: "overdue", days_until_due: -1 })], name);
    (o.object as Record<string, unknown>).area_id = area;
    return o;
  };
  const { el } = await mountPanel([inArea("e1", "Oven", "kitchen"), inArea("e2", "Shed", null), inArea("e3", "Fence", "zoo")], {
    "maintenance_supporter/settings": () => DEFAULT_SETTINGS_RESPONSE,
  });
  const p = el as unknown as Priv;
  p.style.width = "1200px";
  p.hass = { ...(p.hass as object), areas: AREAS };
  await p.updateComplete;
  return { p, root: el.shadowRoot! };
}

function press(target: Element | null | undefined, key = "Enter"): void {
  expect(target, "there is something to press").to.exist;
  expect((target as HTMLElement).tabIndex, "Tab reaches it").to.equal(0);
  target!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, composed: true, cancelable: true }));
}

describe("the keyboard reaches what a click opens", () => {
  it("a task in the list, by its name; the row's own buttons stay theirs", async () => {
    const { p, root } = await mount("dashboard");
    await waitUntil(() => root.querySelectorAll(".task-row .task-name[role=button]").length === 3);
    // A key pressed on Complete is that button's, not the row's.
    root.querySelector(".task-row .row-actions ha-button")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    expect(p._view).to.equal("overview");
    press(root.querySelector(".task-row .task-name[role=button]"));
    await p.updateComplete;
    expect(p._selectedTaskId, "the task is open").to.be.a("string");
  });

  it("while selecting, the row's checkbox is the one stop", async () => {
    const { p, root } = await mount("dashboard");
    await waitUntil(() => root.querySelectorAll(".task-row .task-name").length >= 3);
    p._bulk.mode = true;
    p.requestUpdate();
    await waitUntil(() => !!root.querySelector(".task-row .bulk-check"));
    expect(root.querySelectorAll(".task-row .task-name[tabindex]").length).to.equal(0);
  });

  it("a task under Today, and a tile that filters", async () => {
    const { p, root } = await mount("today");
    await waitUntil(() => !!root.querySelector(".today-row .today-task"));
    const tile = [...root.querySelectorAll(".stat-item.clickable")].find((x) => x.textContent!.includes("Overdue"));
    press(tile, " ");
    await p.updateComplete;
    expect(p._filterStatus).to.equal("overdue");
    const pressed = [...root.querySelectorAll(".stat-item.clickable")].filter((x) => x.getAttribute("aria-pressed") === "true");
    expect(pressed.length).to.equal(1);
    p._overviewTab = "today";
    await p.updateComplete;
    press(root.querySelector(".today-row .today-task"));
    await p.updateComplete;
    expect(p._view).to.equal("task");
    // And back up by the breadcrumbs.
    press([...root.querySelectorAll(".breadcrumbs a")].at(-1));
    await p.updateComplete;
    expect(p._view).to.equal("object");
  });

  it("an object's card and an object's row", async () => {
    for (const mode of ["cards", "table"]) {
      const { p, root } = await mount("dashboard");
      p._view = "all_objects";
      p._objectViewMode = mode;
      await p.updateComplete;
      press(root.querySelector(mode === "cards" ? ".object-card-name" : ".objects-table-row .objects-table-name"));
      await p.updateComplete;
      expect(p._view, mode).to.equal("object");
    }
  });
});

describe("grouped by area, No area stands last", () => {
  it("in the task list and in All objects", async () => {
    const { p, root } = await mount("dashboard");
    p._groupByMode = "area";
    await p.updateComplete;
    await waitUntil(() => root.querySelectorAll(".group-section").length === 3);
    expect([...root.querySelectorAll(".group-section-header > span:first-of-type")].map((x) => x.textContent)).to.deep.equal(["Kitchen", "Zoo", "No area"]);
    p._view = "all_objects";
    p._objectViewMode = "cards";
    await p.updateComplete;
    const text = root.querySelector(".content")!.textContent!;
    expect(text.indexOf("Zoo")).to.be.greaterThan(text.indexOf("Kitchen"));
    expect(text.lastIndexOf("No area")).to.be.greaterThan(text.indexOf("Zoo"));
  });
});
