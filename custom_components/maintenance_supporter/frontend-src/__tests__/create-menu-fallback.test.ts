/**
 * The overview's create button sits at the window's bottom right, as on Home
 * Assistant's list pages. Its menu is HA's ha-dropdown; where that element
 * is missing (this page registers none of HA's elements) the menu is our own
 * popup, and it has to open inside the window: upwards from the button.
 *
 * Found while the classic look was removed (2.127.0): the popup was written
 * for a button at the top of the page and opened below it, so from the
 * corner button it lay outside the window, and a core without ha-dropdown
 * could reach neither New task nor New object from the overview.
 */

import { expect } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "../maintenance-panel.js";
import { menuIsHa } from "../helpers/menu";
import { mountPanel, obj, sr, task } from "./_panel-utils.js";

type Panel = HTMLElement & { updateComplete: Promise<unknown>; narrow: boolean };

async function openMenu(el: Panel): Promise<{ popup: DOMRect; button: DOMRect; items: string[] }> {
  const button = sr(el).querySelector<HTMLElement>(".ms-fab-wrapper .new-menu-button")!;
  expect(!!button, "the create button").to.equal(true);
  button.click();
  await el.updateComplete;
  const popup = sr(el).querySelector<HTMLElement>(".ms-fab-wrapper .popup-menu.new-menu-popup")!;
  expect(!!popup, "our own popup").to.equal(true);
  const items = [...popup.querySelectorAll<HTMLElement>("[role=menuitem]")].map((i) => i.textContent!.trim());
  return { popup: popup.getBoundingClientRect(), button: button.getBoundingClientRect(), items };
}

function expectInsideWindow(popup: DOMRect, button: DOMRect): void {
  expect(popup.height, "the popup is drawn").to.be.greaterThan(60);
  expect(popup.top, "top edge inside the window").to.be.at.least(0);
  expect(popup.bottom, "bottom edge inside the window").to.be.at.most(window.innerHeight);
  expect(popup.left, "left edge inside the window").to.be.at.least(0);
  expect(popup.right, "right edge inside the window").to.be.at.most(window.innerWidth);
  expect(popup.bottom, "above the button, not over it").to.be.at.most(button.top);
  expect(Math.abs(popup.right - button.right), "ends at the button's right edge").to.be.below(2);
}

describe("overview: the create menu without Home Assistant's dropdown", () => {
  afterEach(async () => {
    await setViewport({ width: 1280, height: 800 });
  });

  it("opens upwards from the corner button, inside the window", async () => {
    expect(menuIsHa(), "this page has no ha-dropdown").to.equal(false);
    await setViewport({ width: 1280, height: 800 });
    const { el } = await mountPanel([obj("e1", [task({ status: "ok" })])]);
    const { popup, button, items } = await openMenu(el as Panel);
    expect(items.slice(0, 3)).to.deep.equal(["New Maintenance Task", "New Object", "From template"]);
    expect(window.innerHeight - button.bottom, "the button sits at the window's foot").to.be.below(40);
    expectInsideWindow(popup, button);
  });

  it("on a phone as well", async () => {
    await setViewport({ width: 390, height: 800 });
    const { el } = await mountPanel([obj("e1", [task({ status: "ok" })])]);
    (el as Panel).narrow = true;
    await (el as Panel).updateComplete;
    const { popup, button } = await openMenu(el as Panel);
    expectInsideWindow(popup, button);
  });

  it("a pick closes the popup and runs", async () => {
    await setViewport({ width: 1280, height: 800 });
    const { el } = await mountPanel([obj("e1", [task({ status: "ok" })])]);
    await openMenu(el as Panel);
    expect((el as unknown as { _gallery: { open: boolean } })._gallery.open).to.equal(false);
    const template = [...sr(el).querySelectorAll<HTMLElement>(".ms-fab-wrapper .popup-menu [role=menuitem]")][2];
    template.click();
    await (el as Panel).updateComplete;
    expect(!!sr(el).querySelector(".ms-fab-wrapper .popup-menu"), "closed").to.equal(false);
    expect((el as unknown as { _gallery: { open: boolean } })._gallery.open, "the template gallery was asked for").to.equal(true);
  });
});
