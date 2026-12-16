/**
 * Lovelace card: Complete is the labelled button the task rows have (#145);
 * a card set to `action_style: icons` shows the round check, or the open
 * circle to tick off (#234). The household's row style says only whether a
 * phone's task list has round buttons, and changes nothing on a card.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../maintenance-card.js";
import type { MaintenanceSupporterCard } from "../maintenance-card";
import { __resetSettingsCacheForTests } from "../dialog-mount.js";

const OBJECTS = [
  {
    entry_id: "e1",
    object: { id: "e1", name: "Dishwasher" },
    tasks: [{ id: "t1", name: "Clean filter", status: "overdue", days_until_due: -1, type: "service" }],
  },
];

function mockHass(rowActionStyle: string) {
  return {
    language: "en",
    user: { id: "u1", name: "Tester", is_admin: true, is_owner: true },
    areas: {},
    connection: {
      sendMessagePromise: async (msg: { type: string }) => {
        if (msg.type === "maintenance_supporter/objects") return { objects: OBJECTS };
        if (msg.type === "maintenance_supporter/settings") return { general: { row_action_style: rowActionStyle } };
        return { overdue: 0, due_soon: 0, triggered: 0, ok: 0, total: 0 };
      },
      subscribeMessage: async () => () => {},
    },
  };
}

async function mount(config: Record<string, unknown>, rowActionStyle: string) {
  const el = await fixture<MaintenanceSupporterCard>(html`<maintenance-supporter-card></maintenance-supporter-card>`);
  el.setConfig({ type: "custom:maintenance-supporter-card", show_actions: true, show_documents: false, ...config } as never);
  el.hass = mockHass(rowActionStyle) as never;
  await waitUntil(() => el.shadowRoot!.querySelectorAll(".task-name").length > 0, "card renders", { timeout: 2000 });
  await new Promise((r) => setTimeout(r, 40));
  await el.updateComplete;
  return el;
}

const haButtons = (el: MaintenanceSupporterCard) => el.shadowRoot!.querySelectorAll("ha-button.complete-btn-text").length;
const iconButtons = (el: MaintenanceSupporterCard) => el.shadowRoot!.querySelectorAll("button.complete-btn").length;

describe("card action_style (#145)", () => {
  beforeEach(() => __resetSettingsCacheForTests());

  it("shows the labelled button, whatever the household's row style is", async () => {
    for (const style of ["buttons_compact", "buttons", "icons"]) {
      __resetSettingsCacheForTests();
      const el = await mount({}, style);
      expect(haButtons(el), style).to.equal(1);
      expect(iconButtons(el), style).to.equal(0);
    }
  });

  it("the card's own action_style: icons shows the round check", async () => {
    const icons = await mount({ action_style: "icons" }, "buttons_compact");
    expect(iconButtons(icons)).to.equal(1);
    expect(haButtons(icons)).to.equal(0);
    const buttons = await mount({ action_style: "buttons" }, "buttons_compact");
    expect(haButtons(buttons)).to.equal(1);
    expect(iconButtons(buttons)).to.equal(0);
  });

  it("show_actions: false hides both forms", async () => {
    const el = await mount({ show_actions: false }, "buttons_compact");
    expect(haButtons(el) + iconButtons(el)).to.equal(0);
  });
});
