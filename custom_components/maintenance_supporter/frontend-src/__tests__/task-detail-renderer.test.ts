/** Tests for the extracted task-detail renderers (renderers/task-detail).
 *
 * The cluster moved out of maintenance-panel.ts as free functions + a
 * TaskDetailContext of ~20 panel-owned callbacks. These tests pin the
 * behaviour the extraction must preserve:
 *   - header renders name / object breadcrumb / status chip / actions
 *   - Complete / Skip route to the panel callbacks with the task
 *   - operator mode: only Complete/Skip; the more-menu carries just QR + worksheet
 *   - the more-menu items (edit/qr/worksheet/duplicate/…/archive/delete) fire callbacks
 *   - tab bar switches via setActiveTab; history tab renders the timeline
 *   - KPI bar shows warning days + currency; user badge resolves names
 */

import { expect } from "@open-wc/testing";
import { render } from "lit";
import {
  renderTaskDetail,
  renderUserBadge,
  type TaskDetailContext,
} from "../renderers/task-detail.js";
import type { MaintenanceTask } from "../types";
import { createMockHass } from "./_test-utils.js";

function task(overrides: Record<string, unknown> = {}): MaintenanceTask {
  return {
    id: "t1",
    name: "Filter Wechsel",
    type: "cleaning",
    enabled: true,
    status: "due_soon",
    schedule_type: "time_based",
    interval_days: 30,
    warning_days: 7,
    days_until_due: 3,
    next_due: "2026-07-10",
    last_performed: "2026-06-10",
    times_performed: 2,
    total_cost: 50,
    average_duration: 20,
    history: [],
    checklist: [],
    is_done: false,
    archived: false,
    trigger_active: false,
    ...overrides,
  } as unknown as MaintenanceTask;
}

function ctx(overrides: Partial<TaskDetailContext> = {}): TaskDetailContext {
  const { hass } = createMockHass({
    fallback: () => ({ documents: [] }),
  });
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
    features: {
      adaptive: false, seasonal: false,
      environmental: false, budget: false, groups: false,
      checklists: false, schedule_time: false, completion_actions: false, places: false,
    },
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
    ...overrides,
  };
}

function mount(t: MaintenanceTask, c: TaskDetailContext): HTMLElement {
  const host = document.createElement("div");
  document.body.appendChild(host);
  render(renderTaskDetail(t, c), host);
  return host;
}

describe("task-detail renderer", () => {
  afterEach(() => {
    document.body.querySelectorAll("div").forEach((el) => {
      if (el.parentElement === document.body) el.remove();
    });
  });

  it("renders header with task name, object breadcrumb, and status chip", () => {
    const host = mount(task(), ctx());
    expect(host.querySelector(".task-name-breadcrumb")!.textContent).to.include("Filter Wechsel");
    expect(host.querySelector(".object-name-breadcrumb")!.textContent).to.include("Pool Pump");
    const chip = host.querySelector(".status-chip")!;
    // The status key itself (renderers/status.ts), no longer the "warning" alias.
    expect(chip.classList.contains("due_soon")).to.be.true;
  });

  it("Complete routes to openComplete with the task; Skip to promptSkip", () => {
    let completed: MaintenanceTask | null = null;
    let skipped = 0;
    const host = mount(task(), ctx({
      openComplete: (tk) => { completed = tk; },
      promptSkip: () => { skipped++; },
    }));
    const buttons = [...host.querySelectorAll(".task-header-actions ha-button")];
    (buttons[0] as HTMLElement).click(); // Complete (accent/success)
    (buttons[1] as HTMLElement).click(); // Skip
    expect(completed).to.not.be.null;
    expect(completed!.name).to.equal("Filter Wechsel");
    expect(skipped).to.equal(1);
    // Same pairing as the task rows and the quick-actions dialog (#150
    // follow-up): filled green Complete, outlined orange Skip.
    expect(buttons[0].getAttribute("appearance")).to.equal("accent");
    expect(buttons[0].getAttribute("variant")).to.equal("success");
    expect(buttons[1].getAttribute("appearance")).to.equal("outlined");
    expect(buttons[1].getAttribute("variant")).to.equal("warning");
  });

  it("operator mode: only Complete/Skip buttons; menu carries QR, worksheet and the household actions", () => {
    const host = mount(task(), ctx({ isOperator: true, moreMenuOpen: true }));
    // The ⋮ stays (QR + worksheet moved into it), but write actions don't.
    // Reset / Postpone / Snooze are READ tier on the server (any household
    // member) — hiding them was the audit 2026-09-26 finding FE-A3.
    expect(host.querySelector(".more-menu-wrapper"), "menu present").to.exist;
    const buttons = [...host.querySelectorAll(".task-header-actions ha-button")];
    expect(buttons.length).to.equal(2); // Complete + Skip only
    const items = [...host.querySelectorAll(".popup-menu-item")].map((i) => i.textContent?.trim() || "");
    expect(items.length).to.equal(5);
    expect(items.join(" ")).to.match(/reset/i);
    expect(items.join(" ")).to.not.match(/edit|archive|delete|duplicate|move/i);
  });

  it("open more-menu lists edit/qr/worksheet/duplicate/reset/postpone/snooze/pause/archive/delete and fires callbacks", () => {
    const calls: string[] = [];
    const host = mount(task(), ctx({
      moreMenuOpen: true,
      closeMoreMenu: () => calls.push("close"),
      deleteTask: () => calls.push("delete"),
      promptPostpone: () => calls.push("postpone"),
      snoozeTask: () => calls.push("snooze"),
      printWorksheet: () => calls.push("worksheet"),
      togglePause: (paused) => calls.push(paused ? "resume" : "pause"),
      toggleArchive: () => calls.push("archive"),
    }));
    const items = [...host.querySelectorAll(".popup-menu-item")];
    // edit, qr, worksheet, duplicate, move (#23), reset, postpone, snooze, pause (#193), archive, delete
    expect(items.length).to.equal(11);
    (items[6] as HTMLElement).click(); // postpone
    (items[7] as HTMLElement).click(); // snooze
    (items[2] as HTMLElement).click(); // work sheet (v2.21)
    (items[8] as HTMLElement).click(); // pause this one task (#193)
    (items[9] as HTMLElement).click(); // archive (demoted from the header)
    (items[10] as HTMLElement).click(); // delete (danger)
    expect(calls).to.deep.equal([
      "close", "postpone", "close", "snooze", "close", "worksheet", "close", "pause", "close", "archive", "close", "delete",
    ]);
  });

  it("a paused task offers Resume and names its resume date (#193)", () => {
    const calls: string[] = [];
    const host = mount(task({ paused: true, paused_until: "2027-03-01", status: "paused" } as never), ctx({
      moreMenuOpen: true,
      togglePause: (paused) => calls.push(paused ? "resume" : "pause"),
    }));
    const resume = [...host.querySelectorAll<HTMLElement>(".popup-menu-item")].find((i) => i.textContent?.trim() === "Resume");
    expect(resume, "Resume offered").to.exist;
    resume!.click();
    expect(calls).to.deep.equal(["resume"]);
    expect(host.querySelector(".paused-until")?.textContent).to.include("until");
  });

  it("a paused or switched-off task has no Complete or Skip, nor Reset, Postpone and Snooze (FE7-A1)", () => {
    // The server refuses them (helpers.pause.is_task_inert) and the card
    // never offered them (isInertTask): the page did (DRY audit 2026-11-07).
    for (const inert of [{ paused: true, status: "paused" }, { enabled: false }, { archived: true }]) {
      const host = mount(task(inert as never), ctx({ moreMenuOpen: true }));
      const buttons = [...host.querySelectorAll(".task-header-actions ha-button")].map((b) => b.textContent?.trim());
      expect(buttons, JSON.stringify(inert)).to.not.include.members(["Complete", "Skip"]);
      const items = [...host.querySelectorAll(".popup-menu-item")].map((i) => i.textContent?.trim() || "");
      for (const word of ["Reset", "Postpone…", "Snooze"]) expect(items, `${word} ${JSON.stringify(inert)}`).to.not.include(word);
      expect(items, "the QR code stays").to.include("QR Code");
    }
  });

  it("shows a bell-off badge for a muted task (#173), and none otherwise", () => {
    const muted = mount(task({ notify_enabled: false }), ctx());
    expect(muted.querySelector(".muted-badge")).to.exist;
    const loud = mount(task(), ctx());
    expect(loud.querySelector(".muted-badge")).to.not.exist;
  });

  it("shows a postponed badge when the task has a due_override, and none otherwise", () => {
    const plain = mount(task(), ctx());
    expect(plain.querySelector(".postponed-badge")).to.be.null;
    const postponed = mount(task({ due_override: "2026-06-20" }), ctx());
    const badge = postponed.querySelector(".postponed-badge");
    expect(badge, "postponed badge").to.exist;
    expect(badge!.textContent).to.match(/2026|20/);
    // A failed result brought it forward (bug audit 2026-12-22, R4).
    const forward = mount(task({ due_override: "2026-06-20" }), ctx({ broughtForward: true }));
    expect(forward.querySelectorAll(".postponed-badge").length).to.equal(0);
  });

  it("tab bar switches via setActiveTab; history tab renders the timeline", () => {
    let tab = "";
    const host = mount(task(), ctx({ setActiveTab: (t2) => { tab = t2; } }));
    const tabs = [...host.querySelectorAll(".tab-bar .tab")];
    (tabs[1] as HTMLElement).click();
    expect(tab).to.equal("history");

    const host2 = mount(task({
      history: [{ timestamp: "2026-06-10T10:00:00+00:00", type: "completed", notes: "done" }],
    }), ctx({ activeTab: "history" }));
    expect(host2.querySelector(".history-timeline")).to.not.be.null;
    expect(host2.querySelector(".kpi-bar")).to.be.null;
  });

  it("history tab offers 'add past completion' routing to openComplete (#142)", () => {
    let completed: MaintenanceTask | null = null;
    const t2 = task();
    const host = mount(t2, ctx({
      activeTab: "history",
      openComplete: (tk) => { completed = tk; },
    }));
    const btn = host.querySelector(".history-add-past-btn") as HTMLElement;
    expect(btn, "add-past button").to.exist;
    btn.click();
    expect(completed).to.equal(t2);
  });

  it("no 'add past completion' on an archived, switched-off or paused task: the server refuses it (bug audit 2026-11-08, E8-5)", () => {
    for (const inert of [{ archived: true }, { enabled: false }, { status: "paused" }]) {
      const host = mount(task(inert), ctx({ activeTab: "history" }));
      expect(host.querySelector(".history-add-past-btn") === null, JSON.stringify(inert)).to.be.true;
      host.remove();
    }
  });

  it("object-manual row falls back to an attached manual when the URL is empty", () => {
    let opened: unknown = null;
    const host = mount(task(), ctx({
      objectDocUrl: null,
      objectManualDocs: [{ id: "d1", title: "Pump Handbook", kind: "file" }],
      openManualDoc: (d) => { opened = d; },
    }));
    const link = [...host.querySelectorAll(".task-meta-link a")]
      .find((a) => a.textContent?.includes("Pool Pump")) as HTMLElement | undefined;
    expect(link, "fallback manual link rendered").to.exist;
    expect(link!.getAttribute("title")).to.equal("Pump Handbook");
    link!.click();
    expect((opened as { id?: string })?.id).to.equal("d1");
  });

  it("the URL field still wins over attached manuals", () => {
    const host = mount(task(), ctx({
      objectDocUrl: "https://vendor.example/manual",
      objectManualDocs: [{ id: "d1", title: "Pump Handbook", kind: "file" }],
    }));
    const link = [...host.querySelectorAll(".task-meta-link a")]
      .find((a) => a.textContent?.includes("Pool Pump")) as HTMLElement | undefined;
    expect(link, "manual row rendered").to.exist;
    expect(link!.getAttribute("href")).to.equal("https://vendor.example/manual");
  });

  it("offers the seasonal factors for editing only to who may write (audit 2026-12-22)", () => {
    const features = { ...ctx().features, seasonal: true };
    const seasonal = task({ seasonal_factors: Array(12).fill(1.1) } as Partial<MaintenanceTask>);
    const offered = (isOperator: boolean) => !!mount(seasonal, ctx({ features, isOperator })).querySelector(".seasonal-actions");
    expect([offered(false), offered(true)]).to.deep.equal([true, false]);
  });

  it("checklist ticks render from progress and fire setChecklistItem (#73)", () => {
    const calls: Array<[string, boolean]> = [];
    const host = mount(
      task({ checklist: ["Drain", "Clean", "Refill"], checklist_progress: { Clean: true } }),
      ctx({
        features: {
          adaptive: false, seasonal: false,
          environmental: false, budget: false, groups: false,
          checklists: true, schedule_time: false, completion_actions: false, places: false,
        },
        setChecklistItem: (item, done) => calls.push([item, done]),
      }),
    );
    const header = host.querySelector(".checklist-preview-header")!;
    expect(header.textContent).to.include("1/3");
    const boxes = [...host.querySelectorAll<HTMLInputElement>(".checklist-preview-list input")];
    expect(boxes.length).to.equal(3);
    expect(boxes[1].checked).to.be.true;
    expect(boxes[0].checked).to.be.false;
    expect(host.querySelectorAll(".checklist-preview-list li.checked").length).to.equal(1);

    boxes[0].click();
    expect(calls).to.deep.equal([["Drain", true]]);
  });

  it("a due-date trigger's date fills the due tiles (trigger check 2026-10-16)", () => {
    const host = mount(
      task({
        next_due: null, days_until_due: null, schedule_type: "sensor_based",
        trigger_config: { type: "due_date", entity_id: "sensor.filter_due", trigger_days_before: 3 },
        trigger_current_value: 2.4,
      }),
      ctx(),
    );
    const cards = [...host.querySelectorAll(".kpi-bar .kpi-card")];
    expect(cards[0].querySelector(".kpi-value")!.textContent).to.not.equal("—");
    expect(cards[0].textContent).to.include("Reported by the sensor");
    expect(cards[1].querySelector(".kpi-value-large")!.textContent!.trim()).to.equal("3");
    expect(cards[1].classList.contains("warning"), "within the trigger's lead time").to.be.true;
  });

  it("KPI bar shows warning days and currency symbol", () => {
    const host = mount(task(), ctx({ currencySymbol: "$" }));
    const kpi = host.querySelector(".kpi-bar")!;
    expect(kpi.textContent).to.include("7");
    expect(kpi.textContent).to.include("$");
  });

  it("renderUserBadge resolves the name (and hides when unknown)", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    render(renderUserBadge(task({ responsible_user_id: "u1" }) , (id) => (id === "u1" ? "Ingmar" : null)), host);
    expect(host.textContent).to.include("Ingmar");
    render(renderUserBadge(task({ responsible_user_id: "u2" }), () => null), host);
    expect(host.textContent!.trim()).to.equal("");
  });
});
