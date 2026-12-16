/**
 * Panel: task-row actions are HA buttons (#145): labelled, and round ones
 * without text in a narrow list unless the household chose the words there
 * too. A style stored from before 2.127.0 ("icons") reads as the default.
 */

import { expect, waitUntil } from "@open-wc/testing";
import { DEFAULT_SETTINGS_RESPONSE, type WsHandler } from "./_test-utils.js";
import { setViewport } from "@web/test-runner-commands";
import { mountPanel, obj, resetTaskSeq, task } from "./_panel-utils.js";

type PanelPriv = HTMLElement & { updateComplete: Promise<unknown> };

function settingsWith(general: Record<string, unknown>): WsHandler {
  return () => ({
    ...DEFAULT_SETTINGS_RESPONSE,
    general: { ...DEFAULT_SETTINGS_RESPONSE.general, ...general },
  });
}

async function mount(general: Record<string, unknown>, extra: Record<string, WsHandler> = {}) {
  const objects = [obj("e1", [task({ status: "overdue", days_until_due: -2 }), task()])];
  const r = await mountPanel(objects, { "maintenance_supporter/settings": settingsWith(general), ...extra });
  await new Promise((res) => setTimeout(res, 60));
  await (r.el as PanelPriv).updateComplete;
  return r;
}

describe("row actions style (#145)", () => {
  beforeEach(async () => {
    resetTaskSeq();
    localStorage.clear();
    localStorage.setItem("msp-overview-tab", "dashboard");
    await setViewport({ width: 1400, height: 900 });
  });
  afterEach(() => setViewport({ width: 800, height: 600 }));

  const actions = (el: HTMLElement) => el.shadowRoot!.querySelector(".task-row:not(.virt-sizer) .row-actions")!;

  for (const [stored, narrow, round] of [
    ["buttons_compact", false, false], ["buttons_compact", true, true],
    ["buttons", false, false], ["buttons", true, false],
    ["icons", false, false], ["icons", true, true],
    [undefined, false, false], [undefined, true, true],
  ] as const) {
    it(`${stored ?? "nothing"} stored, ${narrow ? "phone" : "desktop"}: ${round ? "round" : "labelled"} buttons`, async () => {
      const { el } = await mount({ row_action_style: stored });
      (el as unknown as { narrow: boolean }).narrow = narrow;
      await (el as PanelPriv).updateComplete;
      await waitUntil(() => !!actions(el)?.querySelector("ha-button"), "buttons rendered");
      const buttons = [...actions(el).querySelectorAll("ha-button")];
      expect(buttons.length).to.equal(2);
      expect(actions(el).classList.contains("compact")).to.equal(round);
      expect(buttons.map((b) => b.textContent!.trim())).to.deep.equal(round ? ["", ""] : ["Complete", "Skip"]);
      // Without its word a button is named for screen readers.
      if (round) expect(buttons.map((b) => b.getAttribute("aria-label"))).to.deep.equal(["Complete", "Skip"]);
      expect(actions(el).querySelectorAll("button").length, "no bare icon").to.equal(0);
    });
  }

  it("shows no banner, also with the flag of an older version in the answer", async () => {
    const { el } = await mount({ row_action_style: "buttons_compact", row_action_notice_pending: true });
    expect(el.shadowRoot!.querySelectorAll(".update-banner").length).to.equal(0);
  });
});
