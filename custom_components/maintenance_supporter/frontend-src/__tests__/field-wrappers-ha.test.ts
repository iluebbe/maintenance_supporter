/**
 * The field wrappers where Home Assistant's elements are there: our surfaces
 * use HA's own components (ha-dropdown menus, ha-adaptive-dialog and HA's
 * dialog header, ha-expansion-panel, ha-alert, ha-select, ha-input,
 * ha-checkbox, ha-tab-group, HA's toast) and wire their events the way HA
 * fires them (probed live on 2026.7.2, 2026.10.4 and 2026.11).
 *
 * Until 2.127.0 a household switch ("classic look") chose between these and
 * our own markup. The switch is gone: each wrapper asks only whether HA's
 * element is registered. field-wrappers-fallback.test.ts pins the other
 * state (an element missing), and both files save the same task to the same
 * message (_wrapper-cases.ts).
 *
 * HA's components do not exist in the test runner: bare stand-ins are
 * registered here (this file runs in its own page), events are dispatched
 * as HA dispatches them.
 */

import { expect } from "@open-wc/testing";
import { html } from "lit";
import { haHas } from "../helpers/ha-has";
import { renderHaMenu, menuIsHa, type MenuEntry } from "../helpers/menu";
import { renderModalShell, shellIsHa } from "../helpers/modal-shell";
import { collapsible } from "../helpers/collapsible";
import { notice } from "../helpers/notice";
import { selectField, selectIsHa } from "../helpers/select-field";
import { checkField } from "../helpers/check-field";
import { renderTabBar } from "../helpers/tab-bar";
import { haToast } from "../helpers/toast";
import "../components/ms-textfield";
import type { MsHaSelect } from "../components/ms-ha-select";
import { WRAPPER_TASK_SAVE, clickThroughRows, mountTemplate as mount, openWrapperTask } from "./_wrapper-cases.js";

const HA_TAGS = ["ha-dropdown", "ha-dropdown-item", "wa-divider", "ha-adaptive-dialog", "ha-select", "ha-input", "ha-switch",
  "ha-checkbox", "ha-settings-row", "ha-expansion-panel", "ha-alert", "ha-tab-group", "ha-tab-group-tab"];
for (const tag of HA_TAGS) {
  if (!customElements.get(tag)) customElements.define(tag, class extends HTMLElement {});
}

describe("field wrappers with HA's elements: the components and their events", () => {
  it("each wrapper asks for its own element, nothing else decides", () => {
    for (const tag of HA_TAGS) expect(haHas(tag), tag).to.equal(true);
    expect(haHas("ha-not-a-thing")).to.equal(false);
    expect([menuIsHa(), shellIsHa(), selectIsHa()]).to.deep.equal([true, true, true]);
    // The household switch of the classic look left no trace a page could set.
    expect("__msBetaUi" in window).to.equal(false);
  });

  it("a menu is HA's ha-dropdown; wa-select runs the picked item", async () => {
    const ran: string[] = [];
    const entries: MenuEntry[] = [
      { label: "Edit", action: () => ran.push("edit") },
      false,
      "divider",
      { label: "Delete", danger: true, cls: "del", action: () => ran.push("delete") },
    ];
    const host = await mount(renderHaMenu(html`<button slot="trigger">⋮</button>`, entries));
    const dd = host.querySelector("ha-dropdown")!;
    const items = [...dd.querySelectorAll("ha-dropdown-item")];
    expect(items.map((i) => i.textContent!.trim())).to.deep.equal(["Edit", "Delete"]);
    expect(!!dd.querySelector("wa-divider"), "the divider").to.equal(true);
    expect(items[1].getAttribute("variant")).to.equal("danger");
    dd.dispatchEvent(new CustomEvent("wa-select", { detail: { item: items[1] }, bubbles: true, composed: true }));
    expect(ran).to.deep.equal(["delete"]);
  });

  it("a hand-built dialog is HA's ha-adaptive-dialog with the title in its header", async () => {
    let closed = 0;
    const host = await mount(renderModalShell(() => { closed += 1; }, html`<p class="body">Hi</p>`, { title: "Saved views" }));
    const d = host.querySelector("ha-adaptive-dialog") as HTMLElement & { headerTitle?: string };
    expect(d.headerTitle).to.equal("Saved views");
    expect(d.hasAttribute("open")).to.equal(true);
    expect(!!d.querySelector(".body")).to.equal(true);
    expect(!!host.querySelector(".modal-layer"), "not our own frame").to.equal(false);
    // A nested component's `closed` bubbles: only the dialog's own closes it.
    d.querySelector(".body")!.dispatchEvent(new CustomEvent("closed", { bubbles: true, composed: true }));
    expect(closed).to.equal(0);
    d.dispatchEvent(new CustomEvent("closed"));
    expect(closed).to.equal(1);
  });

  it("a folding section is ha-expansion-panel; only its own expanded-changed counts", async () => {
    const seen: boolean[] = [];
    const host = await mount(collapsible({ cls: "phases-section", open: true, header: "Phases", onToggle: (o) => seen.push(o) }, html`<div class="inside"></div>`));
    const panel = host.querySelector("ha-expansion-panel.phases-section") as HTMLElement & { expanded?: boolean };
    expect(panel.expanded).to.equal(true);
    expect(panel.querySelector('[slot="header"]')?.textContent).to.equal("Phases");
    expect(!!host.querySelector("details"), "no <details>").to.equal(false);
    panel.querySelector(".inside")!.dispatchEvent(new CustomEvent("expanded-changed", { detail: { expanded: false }, bubbles: true }));
    panel.dispatchEvent(new CustomEvent("expanded-changed", { detail: { expanded: false } }));
    expect(seen).to.deep.equal([false]);
  });

  it("an error is HA's ha-alert, without our .error frame", async () => {
    const host = await mount(notice("warning", "Careful"));
    const alert = host.querySelector("ha-alert")!;
    expect(alert.getAttribute("alert-type")).to.equal("warning");
    expect(alert.classList.contains("error")).to.equal(false);
    expect((await mount(notice("error", "Broken"))).querySelector("ha-alert")!.getAttribute("alert-type")).to.equal("error");
  });

  it("a dropdown is ha-select fed by the <option> template; `selected` fires change with the value", async () => {
    let picked = "";
    const host = await mount(selectField({ label: "Priority", value: "normal", onChange: (e) => { picked = (e.target as HTMLSelectElement).value; } },
      html`<option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option>`));
    const wrap = host.querySelector("ms-ha-select") as MsHaSelect;
    await wrap.updateComplete;
    const inner = wrap.shadowRoot!.querySelector("ha-select") as HTMLElement & { options?: unknown; value?: string; label?: string };
    expect(inner.options).to.deep.equal([{ value: "low", label: "Low" }, { value: "normal", label: "Normal" }, { value: "high", label: "High" }]);
    expect(inner.value).to.equal("normal");
    expect(inner.label).to.equal("Priority");
    inner.dispatchEvent(new CustomEvent("selected", { detail: { value: "high" } }));
    expect(picked).to.equal("high");
  });

  it("a dropdown without a value takes the option marked selected, as a native select", async () => {
    const host = await mount(selectField({ onChange: () => {} }, html`<option value="a">A</option><option value="b" selected>B</option>`));
    const wrap = host.querySelector("ms-ha-select") as MsHaSelect;
    await wrap.updateComplete;
    expect((wrap.shadowRoot!.querySelector("ha-select") as HTMLElement & { value?: string }).value).to.equal("b");
  });

  it("a text field is HA's ha-input; one input event with our value reaches the consumer", async () => {
    const seen: string[] = [];
    const host = await mount(html`<ms-textfield label="Name" helper="Hint" .value=${"Filter"} @input=${(e: Event) => seen.push((e.target as HTMLInputElement).value)}></ms-textfield>`);
    const field = host.querySelector("ms-textfield") as HTMLElement & { updateComplete: Promise<unknown> };
    await field.updateComplete;
    const input = field.shadowRoot!.querySelector("ha-input") as HTMLElement & { value?: string; label?: string; hint?: string };
    expect(input.label).to.equal("Name");
    expect(input.hint).to.equal("Hint");
    expect(input.value).to.equal("Filter");
    input.value = "Filter 2";
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    expect(seen).to.deep.equal(["Filter 2"]);
  });

  it("notes stay our own textarea (HA's ha-input has no multi-line mode)", async () => {
    const host = await mount(html`<ms-textfield multiline label="Notes"></ms-textfield>`);
    const field = host.querySelector("ms-textfield") as HTMLElement & { updateComplete: Promise<unknown> };
    await field.updateComplete;
    expect(!!field.shadowRoot!.querySelector("textarea")).to.equal(true);
    expect(!!field.shadowRoot!.querySelector("ha-input")).to.equal(false);
  });

  it("a checkbox is ha-checkbox with its label inside; change reads target.checked", async () => {
    let on = false;
    const host = await mount(checkField({ cls: "req-option", checked: false, onChange: (e) => { on = (e.target as HTMLInputElement).checked; } }, html`<span>Notes</span>`));
    // The place's class (styled as the old label: flex, space-between) sits
    // on a wrapper; on the ha-checkbox host it pushed the box to the middle.
    expect(host.querySelector("ha-checkbox.req-option") === null).to.equal(true);
    const wrap = host.querySelector(".req-option") as HTMLElement;
    expect(wrap.localName).to.equal("span");
    expect(wrap.children.length).to.equal(1);
    const box = wrap.querySelector(":scope > ha-checkbox") as HTMLElement & { checked?: boolean };
    expect(box.textContent).to.contain("Notes");
    box.checked = true;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    expect(on).to.equal(true);
  });

  it("tabs are ha-tab-group; wa-tab-show switches, the trailing button stays", async () => {
    const picked: string[] = [];
    const host = await mount(renderTabBar([{ key: "overview", label: "Overview" }, { key: "trace", label: "Trace", cls: "trace-tab" }],
      "overview", (k) => picked.push(k), html`<button class="search">⌕</button>`));
    const group = host.querySelector("ha-tab-group") as HTMLElement & { active?: string };
    expect(group.active).to.equal("overview");
    // No scroll arrows: deciding on them read the group's width as it
    // attached and laid out the whole page being built (perf 2026-11-02).
    expect(group.hasAttribute("without-scroll-controls")).to.equal(true);
    expect(host.querySelector("ha-tab-group-tab.trace-tab")?.getAttribute("panel")).to.equal("trace");
    expect(!!host.querySelector(".tab-bar .search")).to.equal(true);
    group.dispatchEvent(new CustomEvent("wa-tab-show", { detail: { name: "trace" } }));
    expect(picked).to.deep.equal(["trace"]);
    // The tab already shown is no switch.
    group.dispatchEvent(new CustomEvent("wa-tab-show", { detail: { name: "overview" } }));
    expect(picked).to.deep.equal(["trace"]);
  });

  it("a toast is HA's, with Undo as its action", () => {
    const heard: Array<Record<string, unknown>> = [];
    const el = document.createElement("div");
    document.body.appendChild(el);
    const listen = (e: Event) => heard.push((e as CustomEvent).detail);
    window.addEventListener("hass-notification", listen);
    haToast(el, "Task archived", { text: "Undo", action: () => {} });
    window.removeEventListener("hass-notification", listen);
    el.remove();
    expect(heard[0].message).to.equal("Task archived");
    expect((heard[0].action as { text: string }).text).to.equal("Undo");
  });
});

describe("field wrappers with HA's elements: the task dialog", () => {
  it("an unchanged task: the controls are HA's, the message the one the plain controls send", async () => {
    const d = await openWrapperTask();
    const opened = await clickThroughRows(d);
    expect(opened, "every row opened its section").to.include.members(["task", "schedule", "completion", "people", "notifications"]);
    // The sections drew HA's controls, not ours.
    d.root.querySelector<HTMLElement>('.rule-row[data-row="task"] .rule-main')!.click();
    await d.el.updateComplete;
    expect(!!d.root.querySelector(".rules-sidebar ms-ha-select"), "a dropdown is ha-select").to.equal(true);
    expect(!!d.root.querySelector(".rules-sidebar select"), "no native select left in the task section").to.equal(false);
    expect(!!d.root.querySelector(".rules-sidebar ha-expansion-panel"), "the details fold as HA's panel").to.equal(true);
    const from = d.sent.length;
    await d.save();
    expect(d.sent.slice(from)).to.deep.equal(WRAPPER_TASK_SAVE);
  });

  it("a choice in HA's dropdown reaches the save", async () => {
    const d = await openWrapperTask();
    d.root.querySelector<HTMLElement>('.rule-row[data-row="task"] .rule-main')!.click();
    await d.el.updateComplete;
    const wraps = [...d.root.querySelectorAll<MsHaSelect>(".rules-sidebar ms-ha-select")];
    const priority = wraps.find((w) => w.label === "Priority")!;
    await priority.updateComplete;
    priority.shadowRoot!.querySelector("ha-select")!.dispatchEvent(new CustomEvent("selected", { detail: { value: "low" } }));
    await d.el.updateComplete;
    const from = d.sent.length;
    await d.save();
    const msg = d.sent.slice(from).find((m) => m.type === "maintenance_supporter/task/update")!;
    expect(msg.priority).to.equal("low");
    expect({ ...msg, priority: "high" }, "nothing else changed").to.deep.equal(WRAPPER_TASK_SAVE[0]);
  });
});
