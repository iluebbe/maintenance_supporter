/**
 * Settings → Notifications → "Completion news for the task's people"
 * (discussion #298): who else hears that a task is done, besides the
 * household service.
 *
 * The select is drawn only while completion notifications are on (it changes
 * nothing while none is sent), shows the household service where the server
 * sends nothing, and writes `notify_completed_people` through global/update.
 */
import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../components/settings-view.js";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { DEFAULT_FEATURES, DEFAULT_SETTINGS_RESPONSE, createMockHass } from "./_test-utils.js";

const UPDATE = "maintenance_supporter/global/update";

describe("settings: completion news for the task's people (D#298)", () => {
  /** `notifications` is laid over the defaults; a value of `undefined`
   *  takes the field out, as an older server sends it. */
  async function mount(notifications: Record<string, unknown> = {}) {
    invalidateSettingsCache();
    const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS_RESPONSE.notifications, ...notifications };
    for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key];
    let settings = {
      ...DEFAULT_SETTINGS_RESPONSE,
      general: { ...DEFAULT_SETTINGS_RESPONSE.general, notifications_enabled: true },
      notifications: merged,
    };
    const updates: Record<string, unknown>[] = [];
    const { hass } = createMockHass({
      handlers: {
        "maintenance_supporter/settings": () => settings,
        [UPDATE]: (msg) => {
          const s = msg.settings as Record<string, unknown>;
          updates.push(s);
          settings = {
            ...settings,
            notifications: {
              ...settings.notifications,
              ...("notify_completed" in s ? { completed: s.notify_completed } : {}),
              ...("notify_completed_people" in s ? { completed_people: s.notify_completed_people } : {}),
            },
          };
          return settings;
        },
      },
    });
    const el = await fixture<MaintenanceSettingsView>(html`
      <maintenance-settings-view .hass=${hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>
    `);
    await waitUntil(() => mode(el) !== null, "the notification settings are drawn");
    await el.updateComplete;
    return { el, updates };
  }

  const mode = (el: MaintenanceSettingsView) => el.shadowRoot!.querySelector<HTMLSelectElement>("select.notify-completed");
  const people = (el: MaintenanceSettingsView) => el.shadowRoot!.querySelector<HTMLSelectElement>("select.notify-completed-people");

  async function pick(el: MaintenanceSettingsView, select: HTMLSelectElement, value: string) {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
    await el.updateComplete;
  }

  it("is not drawn while completion notifications are off", async () => {
    for (const completed of [undefined, "off"]) {
      const { el } = await mount({ completed, completed_people: "everyone" });
      expect(people(el) === null, `completed: ${String(completed)}`).to.equal(true);
      expect(el.shadowRoot!.textContent).to.not.contain("Completion news for the task's people");
    }
  });

  it("is drawn for both modes that send, right below the mode, with its three choices and its hint", async () => {
    for (const completed of ["automatic", "all"]) {
      const { el } = await mount({ completed });
      const select = people(el);
      expect(select === null, `completed: ${completed}`).to.equal(false);
      expect([...select!.options].map((o) => o.value)).to.deep.equal(["household", "others", "everyone"]);
      expect([...select!.options].map((o) => o.textContent?.trim())).to.deep.equal([
        "Household service only",
        "Also the task's other people",
        "Also everyone of the task, and always whoever completed it",
      ]);
      const row = select!.closest<HTMLElement>(".setting-row")!;
      expect(row.textContent).to.contain("Completion news for the task's people");
      const hint = row.nextElementSibling as HTMLElement;
      expect(hint.classList.contains("setting-hint")).to.equal(true);
      expect(hint.textContent).to.contain("on their own phones").and.to.contain("counts once");
      // Below the mode's own row and hint.
      const modeHint = mode(el)!.closest<HTMLElement>(".setting-row")!.nextElementSibling;
      expect(modeHint?.nextElementSibling === row, "the row follows the mode's hint").to.equal(true);
    }
  });

  it("shows the household service where the server sends nothing or a value nobody knows", async () => {
    for (const completed_people of [undefined, "household", "somebody", ""]) {
      const { el } = await mount({ completed: "all", completed_people });
      expect(people(el)!.value, `server sent ${String(completed_people)}`).to.equal("household");
    }
  });

  it("shows the stored choice", async () => {
    for (const completed_people of ["others", "everyone"]) {
      const { el } = await mount({ completed: "all", completed_people });
      expect(people(el)!.value).to.equal(completed_people);
    }
  });

  it("writes notify_completed_people", async () => {
    const { el, updates } = await mount({ completed: "all" });
    await pick(el, people(el)!, "others");
    expect(updates).to.deep.equal([{ notify_completed_people: "others" }]);
    expect(people(el)!.value).to.equal("others");
  });

  it("comes and goes with the mode, and keeps its choice", async () => {
    const { el, updates } = await mount({ completed: "off", completed_people: "everyone" });
    expect(people(el) === null).to.equal(true);
    await pick(el, mode(el)!, "all");
    await waitUntil(() => people(el) !== null, "the select is drawn once completions are announced");
    expect(people(el)!.value).to.equal("everyone");
    await pick(el, mode(el)!, "off");
    await waitUntil(() => people(el) === null, "the select leaves with the mode");
    // Turning the mode off writes the mode only: the choice stays stored.
    expect(updates).to.deep.equal([{ notify_completed: "all" }, { notify_completed: "off" }]);
  });
});
