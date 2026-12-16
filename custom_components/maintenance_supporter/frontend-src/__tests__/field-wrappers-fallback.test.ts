/**
 * The field wrappers where Home Assistant's elements are missing: each of
 * the eight wrappers (menu, modal frame, folding section, notice, dropdown,
 * text field, checkbox, tab bar) draws plain markup that works on its own.
 * A Home Assistant version without one of the elements, or a page that has
 * not loaded it yet, gets a working control instead of an empty tag.
 *
 * Until 2.127.0 this markup was also the "classic look" a household could
 * switch to. The switch is gone; the fallbacks stay. This file registers
 * none of HA's elements (it runs in its own page);
 * field-wrappers-ha.test.ts pins the other state, and both files save the
 * same task to the same message (_wrapper-cases.ts).
 */

import { expect } from "@open-wc/testing";
import { html } from "lit";
import { haHas } from "../helpers/ha-has";
import { renderPopupMenu, menuIsHa } from "../helpers/menu";
import { renderModalShell, shellIsHa } from "../helpers/modal-shell";
import { collapsible } from "../helpers/collapsible";
import { notice } from "../helpers/notice";
import { selectField, selectIsHa } from "../helpers/select-field";
import { checkField } from "../helpers/check-field";
import { renderTabBar } from "../helpers/tab-bar";
import "../components/ms-textfield";
import { WRAPPER_TASK_SAVE, clickThroughRows, mountTemplate as mount, openWrapperTask } from "./_wrapper-cases.js";

const HA_TAGS = ["ha-dropdown", "ha-adaptive-dialog", "ha-select", "ha-input", "ha-checkbox", "ha-expansion-panel", "ha-alert", "ha-tab-group"];

describe("field wrappers without HA's elements: plain markup that works", () => {
  it("this page has none of them, and every wrapper says so", () => {
    for (const tag of HA_TAGS) expect(haHas(tag), tag).to.equal(false);
    expect([menuIsHa(), shellIsHa(), selectIsHa()]).to.deep.equal([false, false, false]);
  });

  it("a menu is our popup, closing before its action", async () => {
    const ran: string[] = [];
    const host = await mount(renderPopupMenu([
      { label: "QR", cls: "qr", action: () => ran.push("qr") },
      "divider",
      false,
      { label: "Delete", danger: true, action: () => ran.push("delete") },
    ], () => ran.push("close")));
    const items = [...host.querySelectorAll<HTMLElement>(".popup-menu [role=menuitem]")];
    expect(items.map((i) => i.textContent!.trim())).to.deep.equal(["QR", "Delete"]);
    expect(host.querySelectorAll(".popup-menu-divider").length).to.equal(1);
    expect(items[1].classList.contains("danger")).to.equal(true);
    (host.querySelector(".popup-menu-item.qr") as HTMLElement).click();
    expect(ran).to.deep.equal(["close", "qr"]);
  });

  it("a hand-built dialog is our own frame: backdrop and Escape close it", async () => {
    let closed = 0;
    const host = await mount(renderModalShell(() => { closed += 1; }, html`<p class="body">Hi</p>`, { title: "Saved views" }));
    expect(!!host.querySelector("ha-adaptive-dialog")).to.equal(false);
    const frame = host.querySelector<HTMLElement>(".modal-layer .dialog")!;
    expect(frame.getAttribute("role")).to.equal("dialog");
    expect(frame.getAttribute("aria-modal")).to.equal("true");
    expect(!!frame.querySelector(".body")).to.equal(true);
    host.querySelector<HTMLElement>(".modal-layer .backdrop")!.click();
    expect(closed).to.equal(1);
    frame.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(closed).to.equal(2);
    frame.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(closed, "only Escape").to.equal(2);
  });

  it("a folding section is <details>; opening and closing reaches the place", async () => {
    const seen: boolean[] = [];
    const host = await mount(collapsible({ cls: "phases-section", open: true, header: "Phases", headerCls: "phases-head", onToggle: (o) => seen.push(o) }, html`<div class="inside"></div>`));
    expect(!!host.querySelector("ha-expansion-panel")).to.equal(false);
    const details = host.querySelector("details.phases-section") as HTMLDetailsElement;
    expect(details.open).to.equal(true);
    expect(details.querySelector("summary.phases-head")?.textContent).to.equal("Phases");
    expect(!!details.querySelector(".inside")).to.equal(true);
    // The browser fires `toggle` itself, a moment after the state changed
    // (also once for a section that starts open).
    const settle = () => new Promise((r) => setTimeout(r, 30));
    await settle();
    seen.length = 0;
    details.open = false;
    await settle();
    expect(seen).to.deep.equal([false]);
    details.open = true;
    await settle();
    expect(seen).to.deep.equal([false, true]);
    // Without a listener the section still folds.
    const quiet = await mount(collapsible({ header: "More" }, html`<p>x</p>`));
    expect((quiet.querySelector("details") as HTMLDetailsElement).open).to.equal(false);
  });

  it("an error is our .error box, a warning marked as one", async () => {
    const err = (await mount(notice("error", "Broken"))).querySelector("div")!;
    expect([...err.classList]).to.deep.equal(["error"]);
    expect(err.textContent).to.equal("Broken");
    const warn = (await mount(notice("warning", "Careful"))).querySelector("div")!;
    expect([...warn.classList]).to.deep.equal(["error", "warning"]);
    expect(!!document.querySelector("ha-alert")).to.equal(false);
  });

  it("a dropdown is a native select that has its value on the first render (options are a child part)", async () => {
    let picked = "";
    const host = await mount(selectField({ label: "Priority", cls: "prio", value: "high", onChange: (e) => { picked = (e.target as HTMLSelectElement).value; } },
      html`<option value="low">Low</option><option value="high">High</option>`));
    await new Promise((r) => setTimeout(r, 0));
    expect(!!host.querySelector("ms-ha-select")).to.equal(false);
    const select = host.querySelector("select.prio") as HTMLSelectElement;
    expect(select.value).to.equal("high");
    expect(select.getAttribute("aria-label")).to.equal("Priority");
    select.value = "low";
    select.dispatchEvent(new Event("change"));
    expect(picked).to.equal("low");
  });

  it("a dropdown without a value takes the option marked selected", async () => {
    const host = await mount(selectField({ onChange: () => {} }, html`<option value="a">A</option><option value="b" selected>B</option>`));
    expect((host.querySelector("select") as HTMLSelectElement).value).to.equal("b");
  });

  it("a text field is a native input; the consumer reads the typed value from the event", async () => {
    const seen: string[] = [];
    const host = await mount(html`<ms-textfield label="Name" .value=${"Filter"} @input=${(e: Event) => seen.push((e.target as HTMLInputElement).value)}></ms-textfield>`);
    const field = host.querySelector("ms-textfield") as HTMLElement & { updateComplete: Promise<unknown> };
    await field.updateComplete;
    expect(!!field.shadowRoot!.querySelector("ha-input")).to.equal(false);
    const input = field.shadowRoot!.querySelector("input") as HTMLInputElement;
    expect(input.value).to.equal("Filter");
    input.value = "Filter 2";
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    // The browser's own composed event passes the field as well as ours:
    // each one a consumer hears reads the typed value from the field.
    expect(seen.length).to.be.greaterThan(0);
    expect([...new Set(seen)]).to.deep.equal(["Filter 2"]);
    expect((field as unknown as { value: string }).value).to.equal("Filter 2");
  });

  it("a checkbox is a native box inside its label, before the text or after it", async () => {
    let on = false;
    const host = await mount(checkField({ cls: "req-option", inputCls: "box", checked: false, onChange: (e) => { on = (e.target as HTMLInputElement).checked; } }, html`<span>Notes</span>`));
    expect(!!host.querySelector("ha-checkbox")).to.equal(false);
    const label = host.querySelector("label.req-option") as HTMLLabelElement;
    expect([...label.children].map((c) => c.localName)).to.deep.equal(["input", "span"]);
    const box = label.querySelector("input.box") as HTMLInputElement;
    expect(box.checked).to.equal(false);
    box.click();
    expect(on).to.equal(true);

    const after = await mount(checkField({ checked: true, disabled: true, boxAfter: true, onChange: () => {} }, html`<span>Exempt</span>`));
    const l2 = after.querySelector("label") as HTMLLabelElement;
    expect([...l2.children].map((c) => c.localName)).to.deep.equal(["span", "input"]);
    const b2 = l2.querySelector("input") as HTMLInputElement;
    expect([b2.checked, b2.disabled]).to.deep.equal([true, true]);
  });

  it("tabs are our .tab-bar; a click switches, the trailing button stays", async () => {
    const picked: string[] = [];
    const host = await mount(renderTabBar([{ key: "overview", label: "Overview" }, false, { key: "trace", label: "Trace", cls: "trace-tab" }],
      "overview", (k) => picked.push(k), html`<button class="search">⌕</button>`));
    expect(!!host.querySelector("ha-tab-group")).to.equal(false);
    const tabs = [...host.querySelectorAll<HTMLElement>(".tab-bar .tab")];
    expect(tabs.map((x) => x.textContent!.trim())).to.deep.equal(["Overview", "Trace"]);
    expect(tabs.map((x) => x.classList.contains("active"))).to.deep.equal([true, false]);
    expect(!!host.querySelector(".tab-bar .search")).to.equal(true);
    host.querySelector<HTMLElement>(".tab-bar .tab.trace-tab")!.click();
    expect(picked).to.deep.equal(["trace"]);
  });
});

describe("field wrappers without HA's elements: the task dialog", () => {
  it("an unchanged task: plain controls, the message the one HA's controls send", async () => {
    const d = await openWrapperTask();
    const opened = await clickThroughRows(d);
    expect(opened, "every row opened its section").to.include.members(["task", "schedule", "completion", "people", "notifications"]);
    d.root.querySelector<HTMLElement>('.rule-row[data-row="task"] .rule-main')!.click();
    await d.el.updateComplete;
    expect(!!d.root.querySelector(".rules-sidebar select"), "a dropdown is a native select").to.equal(true);
    expect(!!d.root.querySelector(".rules-sidebar ms-ha-select"), "not HA's").to.equal(false);
    expect(!!d.root.querySelector(".rules-sidebar details"), "the details fold as <details>").to.equal(true);
    const from = d.sent.length;
    await d.save();
    expect(d.sent.slice(from)).to.deep.equal(WRAPPER_TASK_SAVE);
  });

  it("a choice in the native dropdown reaches the save", async () => {
    const d = await openWrapperTask();
    d.root.querySelector<HTMLElement>('.rule-row[data-row="task"] .rule-main')!.click();
    await d.el.updateComplete;
    const priority = [...d.root.querySelectorAll<HTMLSelectElement>(".rules-sidebar select")].find((s) => [...s.options].some((o) => o.value === "high") && s.value === "high")!;
    expect(!!priority, "the priority dropdown").to.equal(true);
    priority.value = "low";
    priority.dispatchEvent(new Event("change", { bubbles: true }));
    await d.el.updateComplete;
    const from = d.sent.length;
    await d.save();
    const msg = d.sent.slice(from).find((m) => m.type === "maintenance_supporter/task/update")!;
    expect(msg.priority).to.equal("low");
    expect({ ...msg, priority: "high" }, "nothing else changed").to.deep.equal(WRAPPER_TASK_SAVE[0]);
  });
});
