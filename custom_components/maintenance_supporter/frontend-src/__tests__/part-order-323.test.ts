/** #323: *Ordered...* / *Cancel order* on the buy reminder itself.
 *
 *  The order of a part (#261) was recorded on the parts shelf only. The list
 *  is what one looks at while doing things: the reminder's row, the task's
 *  page and a card's quick actions record the order now, in the shelf's
 *  small form (a dialog here), and take it back.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import { mdiTruckDelivery, mdiTruckDeliveryOutline } from "@mdi/js";
import "../components/confirm-dialog.js";
import "../components/part-order-dialog.js";
import "../components/task-quick-actions-dialog.js";
import type { MaintenanceConfirmDialog } from "../components/confirm-dialog";
import type { MaintenancePartOrderDialog } from "../components/part-order-dialog";
import type { MaintenanceTaskQuickActionsDialog } from "../components/task-quick-actions-dialog";
import { buyTaskPart, cancelPartOrder, orderText, recordPartOrder } from "../helpers/part-order.js";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { renderOrderButton, renderRowActions, type TaskTableHost } from "../panel/task-table.js";
import { taskDetailCtx, type TaskDetailHost } from "../panel/task-detail-context.js";
import { renderTaskDetail } from "../renderers/task-detail.js";
import { t } from "../styles.js";
import type { HomeAssistant, MaintenancePart } from "../types";
import { DEFAULT_SETTINGS_RESPONSE, createMockHass } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";

type Sent = Record<string, unknown> & { type: string };
type Priv = HTMLElement & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const ORDER = { quantity: 2, expected: "2026-12-21", ordered_at: "2026-12-18T10:00:00+00:00" };

function oil(over: Partial<MaintenancePart> = {}): MaintenancePart {
  return { id: "p1", name: "Engine oil", unit: "l", restock_quantity: 5, stock: 1, on_order: null, ...over } as MaintenancePart;
}

function orderDialog(): MaintenancePartOrderDialog | null {
  return document.querySelector<MaintenancePartOrderDialog>("maintenance-part-order-dialog");
}

function quickForm(dlg: MaintenancePartOrderDialog): Priv {
  return dlg.shadowRoot!.querySelector("ms-part-quick-form") as Priv;
}

function cleanUp(): void {
  document.querySelectorAll("maintenance-part-order-dialog, maintenance-confirm-dialog[data-ms-lovelace-confirm]").forEach((d) => d.remove());
}

describe("#323: which part a reminder is for, and what is on order", () => {
  const objects = [
    { entry_id: "e1", parts: [oil(), oil({ id: "p2", name: "Filter" })] },
    { entry_id: "e2", parts: [oil({ id: "p9", name: "Salt" })] },
  ];

  it("finds the part of a buy reminder in its own object", () => {
    expect(buyTaskPart(objects, "e1", { part_ref: { part_id: "p2" } })?.name).to.equal("Filter");
    expect(buyTaskPart(objects, "e2", { part_ref: { part_id: "p9" } })?.name).to.equal("Salt");
  });

  it("is null for a plain task, a part that is gone and another object's part", () => {
    expect(buyTaskPart(objects, "e1", { part_ref: null })).to.equal(null);
    expect(buyTaskPart(objects, "e1", {})).to.equal(null);
    expect(buyTaskPart(objects, "e1", null)).to.equal(null);
    expect(buyTaskPart(objects, "e1", { part_ref: { part_id: "gone" } })).to.equal(null);
    expect(buyTaskPart(objects, "e1", { part_ref: { part_id: "p9" } })).to.equal(null);
    expect(buyTaskPart(objects, "nowhere", { part_ref: { part_id: "p1" } })).to.equal(null);
  });

  it("says what is on order, with the day when one is known", () => {
    expect(orderText({ quantity: 2 }, "en")).to.equal(t("part_ordered", "en").replace("{qty}", "2"));
    const dated = orderText(ORDER, "en");
    expect(dated).to.contain("2");
    expect(dated).to.not.contain("{");
    expect(dated).to.not.equal(orderText({ quantity: 2 }, "en"));
  });
});

describe("#323: the dialog with the shelf's form", () => {
  afterEach(cleanUp);

  async function open(part = oil(), handlers: Record<string, (msg: Sent) => unknown> = {}) {
    const { hass, sent } = createMockHass({
      handlers: { "maintenance_supporter/part/order": () => ({ on_order: ORDER, task_id: "t1" }), ...handlers } as never,
    });
    const answer = recordPartOrder(hass as unknown as HomeAssistant, "e1", part, "en");
    await waitUntil(() => !!orderDialog()?.shadowRoot?.querySelector("ms-part-quick-form"), "the form is there");
    const dlg = orderDialog()!;
    await quickForm(dlg).updateComplete;
    return { dlg, answer, sent: sent as Sent[] };
  }

  it("asks how many and when, starting at the restock amount, in the form without its own box", async () => {
    const { dlg, answer } = await open();
    const form = quickForm(dlg);
    expect(form.hasAttribute("bare")).to.equal(true);
    expect(form.label).to.equal(t("part_order_qty", "en"));
    expect(form.dateLabel).to.equal(t("part_order_date", "en"));
    expect(form.confirmLabel).to.equal(t("part_order_confirm", "en"));
    expect(form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!.value).to.equal("5");
    expect(getComputedStyle(form.shadowRoot!.querySelector(".part-form")!).borderTopWidth).to.equal("0px");
    form.dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
    expect(await answer, "closed: nothing recorded").to.equal(false);
  });

  it("names the part in its title", async () => {
    const { dlg, answer } = await open();
    const title = t("part_order_title", "en").replace("{name}", "Engine oil");
    const own = dlg.shadowRoot!.querySelector(".title")?.textContent;
    const ha = (dlg.shadowRoot!.querySelector("ha-adaptive-dialog") as Priv | null)?.headerTitle;
    expect(own ?? ha).to.equal(title);
    quickForm(dlg).dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
    await answer;
  });

  it("counts packages for a part bought in packages", async () => {
    const { dlg, answer } = await open(oil({ package_size: 4, restock_quantity: 8 }));
    expect(quickForm(dlg).label).to.contain("4");
    expect(quickForm(dlg).label).to.not.equal(t("part_order_qty", "en"));
    quickForm(dlg).dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
    await answer;
  });

  it("records the order with the amount and the day", async () => {
    const { dlg, answer, sent } = await open();
    quickForm(dlg).dispatchEvent(new CustomEvent("quick-commit", { detail: { amount: 2, date: "2026-12-21" }, bubbles: true, composed: true }));
    expect(await answer).to.equal(true);
    const msg = sent.find((m) => m.type === "maintenance_supporter/part/order")!;
    expect(msg).to.include({ entry_id: "e1", part_id: "p1", quantity: 2, expected_date: "2026-12-21" });
    await dlg.updateComplete;
    expect(dlg.shadowRoot!.querySelector("ms-part-quick-form") === null, "closed").to.equal(true);
  });

  it("leaves the day out when none was given", async () => {
    const { dlg, answer, sent } = await open();
    quickForm(dlg).dispatchEvent(new CustomEvent("quick-commit", { detail: { amount: 3, date: "" }, bubbles: true, composed: true }));
    await answer;
    const msg = sent.find((m) => m.type === "maintenance_supporter/part/order")!;
    expect("expected_date" in msg).to.equal(false);
    expect(msg.quantity).to.equal(3);
  });

  it("stays open and says why when the server refuses", async () => {
    const { dlg, answer } = await open(oil(), {
      "maintenance_supporter/part/order": () => { throw { code: "invalid_input", message: "The delivery day is too far away" }; },
    });
    let settled = false;
    void answer.then(() => { settled = true; });
    quickForm(dlg).dispatchEvent(new CustomEvent("quick-commit", { detail: { amount: 2, date: "2099-01-01" }, bubbles: true, composed: true }));
    await waitUntil(() => !!quickForm(dlg).error, "the reason is shown");
    expect(settled, "not answered yet").to.equal(false);
    expect(dlg.shadowRoot!.querySelector("ms-part-quick-form") !== null, "still open").to.equal(true);
    quickForm(dlg).dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
    expect(await answer).to.equal(false);
  });

  it("a second question answers the first with no", async () => {
    const { answer } = await open();
    const { hass } = createMockHass({});
    const second = recordPartOrder(hass as unknown as HomeAssistant, "e1", oil({ id: "p2", name: "Filter" }), "en");
    expect(await answer).to.equal(false);
    await waitUntil(() => !!orderDialog()?.shadowRoot?.querySelector("ms-part-quick-form"));
    expect(document.querySelectorAll("maintenance-part-order-dialog").length, "one dialog").to.equal(1);
    quickForm(orderDialog()!).dispatchEvent(new CustomEvent("part-form-close", { bubbles: true, composed: true }));
    expect(await second).to.equal(false);
  });
});

describe("#323: taking an order back", () => {
  afterEach(cleanUp);
  const confirmDlg = () => document.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog[data-ms-lovelace-confirm]");
  const buttons = () => [...confirmDlg()!.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")];

  function mock(handlers: Record<string, (msg: Sent) => unknown> = {}) {
    const { hass, sent } = createMockHass({
      handlers: { "maintenance_supporter/part/order_cancel": () => ({ success: true }), ...handlers } as never,
    });
    return { hass: hass as unknown as HomeAssistant, sent: sent as Sent[] };
  }
  const cancels = (sent: Sent[]) => sent.filter((m) => m.type === "maintenance_supporter/part/order_cancel");

  it("cancels at once where the button says so in words", async () => {
    const { hass, sent } = mock();
    expect(await cancelPartOrder(hass, "e1", oil({ on_order: ORDER }), { lang: "en" })).to.equal(true);
    expect(cancels(sent)).to.have.length(1);
    expect(cancels(sent)[0]).to.include({ entry_id: "e1", part_id: "p1" });
    expect(confirmDlg() === null, "no question").to.equal(true);
  });

  it("asks first where it is a glyph, naming the part and the order", async () => {
    const { hass, sent } = mock();
    const done = cancelPartOrder(hass, "e1", oil({ on_order: ORDER }), { lang: "en", ask: true });
    await waitUntil(() => buttons().length > 0, "the question is asked");
    const text = confirmDlg()!.shadowRoot!.textContent ?? "";
    // The action is the title: a part's name in it pushed the verb off a phone's edge.
    expect((confirmDlg() as unknown as { _title: string })._title).to.equal(t("part_order_cancel", "en"));
    expect(text).to.contain(`Engine oil · ${orderText(ORDER, "en")}`);
    // "Cancel" beside "Cancel order" would say the same thing twice.
    expect(buttons().map((b) => b.textContent!.trim())).to.deep.equal([t("back", "en"), t("part_order_cancel", "en")]);
    expect(cancels(sent), "nothing sent before the answer").to.have.length(0);
    buttons()[buttons().length - 1].click();
    expect(await done).to.equal(true);
    expect(cancels(sent)).to.have.length(1);
  });

  it("the next question says Cancel again", async () => {
    const { hass } = mock();
    const first = cancelPartOrder(hass, "e1", oil({ on_order: ORDER }), { lang: "en", ask: true });
    await waitUntil(() => buttons().length > 0);
    buttons()[0].click();
    await first;
    const { confirmAction } = await import("../helpers/confirm.js");
    const second = confirmAction(hass, { title: "Delete?", message: "It is gone then." });
    await waitUntil(() => buttons().length > 0);
    await confirmDlg()!.updateComplete;
    expect(buttons()[0].textContent!.trim()).to.equal(t("cancel", "en"));
    buttons()[0].click();
    expect(await second).to.equal(false);
  });

  it("keeps the order on No", async () => {
    const { hass, sent } = mock();
    const done = cancelPartOrder(hass, "e1", oil({ on_order: ORDER }), { lang: "en", ask: true });
    await waitUntil(() => buttons().length > 0);
    buttons()[0].click();
    expect(await done).to.equal(false);
    expect(cancels(sent)).to.have.length(0);
  });

  it("says why when the server refuses", async () => {
    const { hass } = mock({ "maintenance_supporter/part/order_cancel": () => { throw { code: "not_found", message: "Part not found" }; } });
    let said = "";
    expect(await cancelPartOrder(hass, "e1", oil({ on_order: ORDER }), { lang: "en", onError: (m) => { said = m; } })).to.equal(false);
    expect(said).to.not.equal("");
  });
});

describe("#323: the row of a buy reminder", () => {
  afterEach(cleanUp);

  function host(over: Record<string, unknown> = {}) {
    const calls: unknown[][] = [];
    const base = {
      _actionLoading: false,
      _isOperator: false,
      _objects: [{ entry_id: "e1", parts: [oil()], tasks: [] }],
      _partOrderAction: async (...args: unknown[]) => { calls.push(args); },
      ...over,
    };
    return { host: base as unknown as TaskTableHost, calls };
  }
  const BUY = { id: "t1", part_ref: { part_id: "p1" } };
  function draw(h: TaskTableHost, taskLike: { id: string; part_ref?: { part_id: string } | null } | null = BUY): HTMLElement {
    const box = document.createElement("div");
    render(renderOrderButton(h, "en", "e1", taskLike), box);
    return box;
  }
  const button = (box: HTMLElement) => box.querySelector<HTMLElement>("ha-button.row-order");
  const glyph = (box: HTMLElement) => (box.querySelector("ha-button.row-order ha-svg-icon") as HTMLElement & { path?: string }).path;

  it("offers Ordered... and opens the order, asking before it takes one back", async () => {
    const { host: h, calls } = host();
    const box = draw(h);
    expect(button(box)!.getAttribute("title")).to.equal(t("part_order_btn", "en"));
    expect(button(box)!.getAttribute("aria-label")).to.equal(t("part_order_btn", "en"));
    expect(glyph(box)).to.equal(mdiTruckDeliveryOutline);
    expect(button(box)!.classList.contains("on-order")).to.equal(false);
    button(box)!.click();
    expect(calls).to.deep.equal([["e1", "t1", true]]);
  });

  it("is filled while something is on order and says what, and that a tap cancels", () => {
    const { host: h } = host({ _objects: [{ entry_id: "e1", parts: [oil({ on_order: ORDER })], tasks: [] }] });
    const box = draw(h);
    expect(glyph(box)).to.equal(mdiTruckDelivery);
    expect(button(box)!.classList.contains("on-order")).to.equal(true);
    const label = button(box)!.getAttribute("aria-label")!;
    expect(label).to.contain(t("part_order_cancel", "en"));
    expect(label).to.contain(orderText(ORDER, "en"));
    expect(box.querySelector(".order-word")!.textContent).to.equal(t("part_order_cancel", "en"));
  });

  it("is not there for a plain task, a part that is gone, or who may not write", () => {
    expect(button(draw(host().host, { id: "t2", part_ref: null })) === null).to.equal(true);
    expect(button(draw(host().host, { id: "t3", part_ref: { part_id: "gone" } })) === null).to.equal(true);
    expect(button(draw(host().host, null)) === null).to.equal(true);
    expect(button(draw(host({ _isOperator: true }).host)) === null).to.equal(true);
  });

  it("waits while another action runs", () => {
    const box = draw(host({ _actionLoading: true }).host);
    expect(button(box)!.hasAttribute("disabled")).to.equal(true);
  });

  it("leads, so Complete and Skip keep their place, with words and as glyphs", () => {
    const { host: h } = host({ _rowActionStyle: "buttons", narrow: false, tight: false });
    const box = document.createElement("div");
    const order = renderOrderButton(h, "en", "e1", BUY);
    render(renderRowActions(h, "en", () => undefined, () => undefined, true, false, false, false, order), box);
    let kids = [...box.querySelectorAll(".row-actions > ha-button")];
    expect(kids).to.have.length(3);
    expect(kids[0].classList.contains("row-order")).to.equal(true);
    expect(kids[1].getAttribute("variant")).to.equal("success");
    expect(kids[2].getAttribute("variant")).to.equal("warning");

    (h as unknown as Record<string, unknown>)._rowActionStyle = "buttons_compact";
    (h as unknown as Record<string, unknown>).narrow = true;
    render(renderRowActions(h, "en", () => undefined, () => undefined, true, false, false, false, order), box);
    kids = [...box.querySelectorAll(".row-actions.compact > ha-button")];
    expect(kids).to.have.length(3);
    expect(kids[0].classList.contains("row-order")).to.equal(true);
    expect(kids[1].getAttribute("variant")).to.equal("success");
  });

  it("a row without one is drawn as before", () => {
    const { host: h } = host({ _rowActionStyle: "buttons", narrow: false, tight: false });
    const box = document.createElement("div");
    render(renderRowActions(h, "en", () => undefined, () => undefined, true), box);
    expect(box.querySelectorAll(".row-actions > ha-button")).to.have.length(2);
    expect(box.querySelector(".row-order") === null).to.equal(true);
  });
});

describe("#323: the panel", () => {
  afterEach(cleanUp);

  async function panel(part: MaintenancePart, opts: { user?: { id: string; is_admin: boolean } } = {}) {
    resetTaskSeq();
    const state = { part };
    const buy = task({ name: part.on_order ? "Receive Engine oil" : "Buy Engine oil", schedule_type: "one_time", part_ref: { part_id: "p1" } });
    const plain = task({ name: "Change the oil" });
    const objects = () => [{ ...obj("e1", [buy, plain], "Garage"), parts: [state.part] }];
    const { el, sent } = await mountPanel(objects(), {
      "maintenance_supporter/objects": () => ({ objects: objects() }),
      "maintenance_supporter/part/order": () => { state.part = { ...state.part, on_order: ORDER }; return { on_order: ORDER, task_id: buy.id }; },
      "maintenance_supporter/part/order_cancel": () => { state.part = { ...state.part, on_order: null }; return { success: true }; },
    }, opts);
    return { el: el as Priv, sent: sent as Sent[], buy, plain };
  }
  const rowsWithOrder = (el: Priv) => [...sr(el).querySelectorAll(".task-row:not(.virt-sizer) ha-button.row-order")] as HTMLElement[];

  it("the list offers the order on the reminder's row only", async () => {
    const { el } = await panel(oil());
    el._setOverviewTab?.("dashboard");
    await el.updateComplete;
    await tick();
    const rows = [...sr(el).querySelectorAll<HTMLElement>(".task-row:not(.virt-sizer)")];
    const withOrder = rows.filter((r) => r.querySelector("ha-button.row-order"));
    expect(withOrder, "one row").to.have.length(1);
    expect(withOrder[0].textContent).to.contain("Buy Engine oil");
  });

  it("records the order from the row and draws the row again", async () => {
    const { el, sent } = await panel(oil());
    el._setOverviewTab?.("dashboard");
    await el.updateComplete;
    await tick();
    rowsWithOrder(el)[0].click();
    await waitUntil(() => !!orderDialog()?.shadowRoot?.querySelector("ms-part-quick-form"), "the form opens");
    const loadsBefore = sent.filter((m) => m.type === "maintenance_supporter/objects").length;
    quickForm(orderDialog()!).dispatchEvent(new CustomEvent("quick-commit", { detail: { amount: 2, date: "2026-12-21" }, bubbles: true, composed: true }));
    await waitUntil(() => sent.filter((m) => m.type === "maintenance_supporter/objects").length > loadsBefore, "the list loads again");
    await waitUntil(() => rowsWithOrder(el)[0]?.classList.contains("on-order"), "the row shows the order");
    expect(sent.find((m) => m.type === "maintenance_supporter/part/order")).to.include({ entry_id: "e1", part_id: "p1", quantity: 2 });
  });

  it("the row asks before it takes the order back", async () => {
    const { el, sent } = await panel(oil({ on_order: ORDER }));
    el._setOverviewTab?.("dashboard");
    await el.updateComplete;
    await tick();
    rowsWithOrder(el)[0].click();
    const dlg = () => document.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog[data-ms-lovelace-confirm]");
    await waitUntil(() => (dlg()?.shadowRoot?.querySelectorAll(".dialog-actions ha-button").length ?? 0) > 0, "the question");
    expect(sent.some((m) => m.type === "maintenance_supporter/part/order_cancel")).to.equal(false);
    const btns = [...dlg()!.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")];
    btns[btns.length - 1].click();
    await waitUntil(() => sent.some((m) => m.type === "maintenance_supporter/part/order_cancel"), "cancelled");
    await waitUntil(() => rowsWithOrder(el)[0] && !rowsWithOrder(el)[0].classList.contains("on-order"), "the row is back");
  });

  it("the task's page has the button in words, and cancels without a question", async () => {
    const { el, sent, buy } = await panel(oil({ on_order: ORDER }));
    const box = document.createElement("div");
    const drawPage = () => render(renderTaskDetail(el._getTask("e1", buy.id), taskDetailCtx(el as unknown as TaskDetailHost, "e1", buy.id)), box);
    drawPage();
    const btn = box.querySelector<HTMLElement>(".task-header-actions ha-button.part-order")!;
    expect(btn.textContent!.trim()).to.equal(t("part_order_cancel", "en"));
    expect(btn.getAttribute("title")).to.equal(orderText(ORDER, "en"));
    const badge = box.querySelector(".postponed-badge.on-order")!;
    expect(badge.textContent).to.contain(orderText(ORDER, "en"));
    btn.click();
    await waitUntil(() => sent.some((m) => m.type === "maintenance_supporter/part/order_cancel"), "cancelled at once");
    await waitUntil(() => el._getTask("e1", buy.id) && !el._objects[0].parts[0].on_order, "loaded again");
    drawPage();
    expect(box.querySelector<HTMLElement>(".task-header-actions ha-button.part-order")!.textContent!.trim()).to.equal(t("part_order_btn", "en"));
    expect(box.querySelector(".postponed-badge.on-order") === null).to.equal(true);
  });

  it("the page shows one date, not the order's day twice", async () => {
    const { el, buy } = await panel(oil({ on_order: ORDER }));
    const box = document.createElement("div");
    const withOverride = (due: string) => ({ ...el._getTask("e1", buy.id), due_override: due });
    render(renderTaskDetail(withOverride("2026-12-21"), taskDetailCtx(el as unknown as TaskDetailHost, "e1", buy.id)), box);
    expect(box.querySelectorAll(".task-header .postponed-badge:not(.paused-until)")).to.have.length(1);
    // Postponed to another day by hand: both are said.
    render(renderTaskDetail(withOverride("2026-12-28"), taskDetailCtx(el as unknown as TaskDetailHost, "e1", buy.id)), box);
    expect(box.querySelectorAll(".task-header .postponed-badge:not(.paused-until)")).to.have.length(2);
  });

  it("a plain task's page has no order button, nor has a reader's", async () => {
    const { el, plain } = await panel(oil());
    const box = document.createElement("div");
    render(renderTaskDetail(el._getTask("e1", plain.id), taskDetailCtx(el as unknown as TaskDetailHost, "e1", plain.id)), box);
    expect(box.querySelector(".part-order") === null).to.equal(true);

    const reader = await panel(oil(), { user: { id: "kid", is_admin: false } });
    render(renderTaskDetail(reader.el._getTask("e1", reader.buy.id), taskDetailCtx(reader.el as unknown as TaskDetailHost, "e1", reader.buy.id)), box);
    expect(box.querySelector(".part-order") === null, "no button for a reader").to.equal(true);
    reader.el._setOverviewTab?.("dashboard");
    await reader.el.updateComplete;
    await tick();
    expect(rowsWithOrder(reader.el), "nor in the list").to.have.length(0);
    // Nor does the action itself do anything for a reader.
    await reader.el._partOrderAction("e1", reader.buy.id);
    await tick();
    expect(!!orderDialog()?.shadowRoot?.querySelector("ms-part-quick-form"), "no form for a reader").to.equal(false);
  });
});

describe("#323: a card's quick actions", () => {
  afterEach(cleanUp);

  async function quick(part: MaintenancePart, user: { id: string; is_admin: boolean } = { id: "admin", is_admin: true }) {
    invalidateSettingsCache();
    const state = { part };
    const { hass, sent } = createMockHass({
      settingsResponse: DEFAULT_SETTINGS_RESPONSE as never,
      handlers: {
        "maintenance_supporter/object": () => ({
          entry_id: "e1", object: { id: "o1", name: "Garage" },
          parts: [state.part],
          tasks: [{
            id: "t1", name: "Buy Engine oil", type: "custom", schedule_type: "one_time", warning_days: 0,
            status: "due_soon", enabled: true, archived: false, is_done: false, days_until_due: 0, history: [], checklist: [],
            part_ref: { part_id: "p1" },
          }],
        }),
        "maintenance_supporter/part/order": () => { state.part = { ...state.part, on_order: ORDER }; return { on_order: ORDER, task_id: "t1" }; },
        "maintenance_supporter/part/order_cancel": () => { state.part = { ...state.part, on_order: null }; return { success: true }; },
      } as never,
    });
    (hass as Record<string, unknown>).user = user;
    const el = await fixture<MaintenanceTaskQuickActionsDialog>(html`
      <maintenance-task-quick-actions-dialog .hass=${hass}></maintenance-task-quick-actions-dialog>`);
    await el.openFor("e1", "t1");
    await el.updateComplete;
    return { el, sent: sent as Sent[] };
  }
  const orderBtn = (el: MaintenanceTaskQuickActionsDialog) => el.shadowRoot!.querySelector<HTMLElement>(".qa-part-order");

  it("records the order and then offers to cancel it", async () => {
    const { el, sent } = await quick(oil());
    expect(orderBtn(el)!.textContent!.trim()).to.equal(t("part_order_btn", "en"));
    const fired: string[] = [];
    el.addEventListener("task-action-fired", (e) => fired.push((e as CustomEvent).detail.action));
    orderBtn(el)!.click();
    await waitUntil(() => !!orderDialog()?.shadowRoot?.querySelector("ms-part-quick-form"), "the form opens");
    quickForm(orderDialog()!).dispatchEvent(new CustomEvent("quick-commit", { detail: { amount: 2, date: "" }, bubbles: true, composed: true }));
    await waitUntil(() => orderBtn(el)?.textContent?.trim() === t("part_order_cancel", "en"), "the button turns");
    expect(fired).to.deep.equal(["order"]);
    expect(orderBtn(el)!.getAttribute("title")).to.equal(orderText(ORDER, "en"));

    orderBtn(el)!.click();
    await waitUntil(() => orderBtn(el)?.textContent?.trim() === t("part_order_btn", "en"), "and back");
    expect(fired).to.deep.equal(["order", "order_cancel"]);
    expect(sent.filter((m) => m.type.startsWith("maintenance_supporter/part/order")).map((m) => m.type)).to.deep.equal([
      "maintenance_supporter/part/order", "maintenance_supporter/part/order_cancel",
    ]);
  });

  it("is not offered to who may not write", async () => {
    const { el } = await quick(oil(), { id: "kid", is_admin: false });
    expect(orderBtn(el) === null).to.equal(true);
  });
});
