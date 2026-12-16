/**
 * Phase 5 of the migration plan: the notification walk's switch.
 *
 * "Send the next task after a button" sits with the other reminder rules in
 * the settings. Off unless the server says otherwise (an older server does
 * not send the field), it writes `notification_walk_enabled`, and its hint
 * says what still applies.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../components/settings-view.js";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { createMockHass, DEFAULT_SETTINGS_RESPONSE, type WsHandler } from "./_test-utils.js";

const SETTINGS = "maintenance_supporter/settings";
const UPDATE = "maintenance_supporter/global/update";
const LABEL = "Send the next task after a button";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function withWalk(value: boolean | undefined): unknown {
  const notifications: Record<string, unknown> = { ...(DEFAULT_SETTINGS_RESPONSE.notifications as Record<string, unknown>) };
  if (value === undefined) delete notifications.walk_enabled;
  else notifications.walk_enabled = value;
  // The reminder rules are drawn while notifications are switched on.
  const general = { ...(DEFAULT_SETTINGS_RESPONSE.general as Record<string, unknown>), notifications_enabled: true };
  return { ...DEFAULT_SETTINGS_RESPONSE, general, notifications };
}

async function mount(settings: unknown, handlers: Record<string, WsHandler> = {}) {
  invalidateSettingsCache();
  const { hass, sent } = createMockHass({ handlers: { [SETTINGS]: () => settings, ...handlers } });
  const el = await fixture<MaintenanceSettingsView>(
    html`<maintenance-settings-view .hass=${hass} .features=${DEFAULT_SETTINGS_RESPONSE.features}></maintenance-settings-view>`,
  );
  await waitUntil(() => rowOf(el) !== null, "the switch is drawn");
  return { el, sent };
}

/** The switch's row: the setting row whose label is the walk's. */
function rowOf(el: MaintenanceSettingsView): HTMLElement | null {
  const labels = Array.from(el.shadowRoot!.querySelectorAll<HTMLElement>(".setting-row .setting-label"));
  const label = labels.find((node) => node.textContent?.trim() === LABEL);
  return label ? label.closest<HTMLElement>(".setting-row") : null;
}

function boxOf(row: HTMLElement): HTMLInputElement {
  const box = row.querySelector<HTMLInputElement>('input[type="checkbox"], ha-checkbox, ha-switch');
  if (!box) throw new Error("the walk's row has no box");
  return box;
}

describe("Phase 5: the notification walk's switch", () => {
  it("is off where the server sends nothing or false, and on where it says so", async () => {
    for (const [value, expected] of [[undefined, false], [false, false], [true, true]] as const) {
      const { el } = await mount(withWalk(value));
      expect(boxOf(rowOf(el)!).checked, `server sent ${String(value)}`).to.equal(expected);
    }
  });

  it("writes notification_walk_enabled", async () => {
    const { el, sent } = await mount(withWalk(false), { [UPDATE]: () => withWalk(true) });
    const box = boxOf(rowOf(el)!);
    box.checked = true;
    box.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    await waitUntil(() => sent.some((m) => m.type === UPDATE), "the change is sent");
    const update = sent.find((m) => m.type === UPDATE) as unknown as { settings?: Record<string, unknown> } & Record<string, unknown>;
    const written = update.settings ?? update;
    expect(written.notification_walk_enabled, JSON.stringify(update)).to.equal(true);
    await tick();
  });

  it("says in its hint what still applies", async () => {
    const { el } = await mount(withWalk(false));
    const hint = rowOf(el)!.nextElementSibling as HTMLElement | null;
    expect(hint?.classList.contains("setting-hint"), "a hint follows the row").to.equal(true);
    const text = hint!.textContent ?? "";
    for (const word of ["Complete", "Skip", "Snooze", "Quiet hours", "vacation mode", "daily limit"]) {
      expect(text.includes(word), `the hint names ${word}`).to.equal(true);
    }
  });

});
