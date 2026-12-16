/**
 * Task rows show Complete / Skip as buttons: the household's style, and
 * "buttons_compact" where nobody chose one. Plain icons were the third style
 * and, from 2.116.0 to 2.126.1, what rows showed while nobody had chosen;
 * they went with 2.127.0 (user decision 2026-12-16).
 */

import { expect } from "@open-wc/testing";
import { FALLBACK_SETTINGS, parseSettings, ROW_ACTION_STYLES, shownRowActionStyle } from "../helpers/settings-cache";
import vectors from "./fixtures/row-action-style-vectors.json";

describe("row actions: buttons", () => {
  it("there are two styles, and the default is one of them", () => {
    expect([...ROW_ACTION_STYLES]).to.deep.equal(["buttons_compact", "buttons"]);
    expect(FALLBACK_SETTINGS.rowActionStyle).to.equal("buttons_compact");
  });

  it("reads the stored options as the options flow does (shared vectors, BI7-A1)", () => {
    // tests/test_row_action_style.py checks the same vectors against
    // shown_row_action_style.
    expect(vectors.vectors.length).to.be.greaterThan(5);
    for (const v of vectors.vectors) {
      const o = v.options as Record<string, unknown>;
      expect(shownRowActionStyle(o.row_action_style as string | undefined), v.note).to.equal(v.expected);
    }
  });

  it("an older server's answer is read the same way", () => {
    // It names the stored style and says whether somebody chose it.
    for (const chosen of [true, false]) {
      const parsed = parseSettings({ general: { row_action_style: "icons", row_action_style_set: chosen } } as never);
      expect(parsed.rowActionStyle).to.equal("buttons_compact");
    }
  });

  it("the parsed features do not carry the retired switch of the classic look", () => {
    const parsed = parseSettings({ features: { beta_editor: true, budget: true } } as never);
    expect("beta_editor" in parsed.features).to.equal(false);
    expect(parsed.features.budget).to.equal(true);
    expect("beta_editor" in FALLBACK_SETTINGS.features).to.equal(false);
  });
});
