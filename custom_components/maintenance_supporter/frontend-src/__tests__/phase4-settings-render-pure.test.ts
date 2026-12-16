/**
 * Phase 4 of the migration plan: the settings page's `render()` has no
 * effect.
 *
 * The home profile and the template gallery asked for the templates from
 * inside their render functions (behind a flag). The read is now asked for
 * when the sections are about to be drawn (`willUpdate`); the flag and the
 * pause after a failed read are the same.
 *
 * (a) `render()` on a prepared element sends nothing.
 * (b) The templates are still read when the sections become visible, once.
 * (c) They are read again where they were before: after the dwelling or
 *     the region was changed.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import "../components/settings-view.js";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { createMockHass, DEFAULT_SETTINGS_RESPONSE, type SentMessage, type WsHandler } from "./_test-utils.js";

const SETTINGS = "maintenance_supporter/settings";
const TEMPLATES = "maintenance_supporter/templates";
const UPDATE = "maintenance_supporter/global/update";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const asked = (sent: SentMessage[], type: string): number => sent.filter((m) => m.type === type).length;

const PROFILE = {
  dwelling: "house",
  dwelling_detected: "house",
  dwelling_reasons: [],
  country: "US",
  hemisphere: "north",
  climate: { koppen: "Cfb", coldest_c: 0, warmest_c: 18 },
  traits: [],
  regions: [{ code: "US-CA", name: "California" }, { code: "US-NY", name: "New York" }],
  region_detected_name: "California",
};
const TEMPLATES_ANSWER = {
  templates: [{ id: "tpl1", name: "Descale", category: "kitchen" }],
  categories: { kitchen: { name_en: "Kitchen" } },
  profile: PROFILE,
};

interface Priv {
  _settings: unknown;
  _loading: boolean;
  _templatesRequested: boolean;
  render(): unknown;
}
const priv = (el: MaintenanceSettingsView): Priv => el as unknown as Priv;

async function mount(handlers: Record<string, WsHandler> = {}) {
  invalidateSettingsCache();
  const { hass, sent } = createMockHass({ handlers: { [TEMPLATES]: () => TEMPLATES_ANSWER, ...handlers } });
  const el = await fixture<MaintenanceSettingsView>(
    html`<maintenance-settings-view .hass=${hass} .features=${DEFAULT_SETTINGS_RESPONSE.features}></maintenance-settings-view>`,
  );
  return { el, sent, hass };
}

const drawn = (el: MaintenanceSettingsView) => waitUntil(() => el.shadowRoot!.querySelector('[data-section="templates"]'), "the sections are drawn");

describe("Phase 4: the settings page's render() has no effect", () => {
  it("(a) render() on a prepared element sends nothing", () => {
    const { hass, sent } = createMockHass({ handlers: { [TEMPLATES]: () => TEMPLATES_ANSWER } });
    // Never connected: no update runs, only what the test calls.
    const el = document.createElement("maintenance-settings-view") as MaintenanceSettingsView;
    el.hass = hass as never;
    el.features = DEFAULT_SETTINGS_RESPONSE.features as never;
    priv(el)._settings = DEFAULT_SETTINGS_RESPONSE;
    priv(el)._loading = false;

    const host = document.createElement("div");
    for (let i = 0; i < 3; i++) render(priv(el).render(), host);

    // It is the page with its sections that was drawn, the two that show the templates' read among them.
    expect(host.querySelector('[data-section="home_profile"]') !== null, "the home profile").to.equal(true);
    expect(host.querySelector('[data-section="templates"]') !== null, "the template gallery").to.equal(true);
    expect(sent.map((m) => m.type), "nothing was sent").to.deep.equal([]);
    expect(priv(el)._templatesRequested, "and nothing is marked as asked for").to.equal(false);
  });

  it("(a) render() on a mounted page whose templates are still to be read sends nothing", async () => {
    const { el, sent } = await mount();
    await drawn(el);
    await tick();
    // As after a changed dwelling, before its read: the next read is due.
    priv(el)._templatesRequested = false;
    const before = sent.length;
    priv(el).render();
    priv(el).render();
    await tick();
    expect(sent.length, "render() alone asks for nothing").to.equal(before);
  });

  it("(b) the templates are read when the sections become visible, once", async () => {
    let answerSettings!: (v: unknown) => void;
    const { el, sent, hass } = await mount({ [SETTINGS]: () => new Promise((resolve) => { answerSettings = resolve; }) });
    await tick();
    expect(el.shadowRoot!.querySelector(".settings-loading") !== null, "still loading").to.equal(true);
    expect(asked(sent, TEMPLATES), "nothing is asked for a page that shows no section").to.equal(0);

    answerSettings(DEFAULT_SETTINGS_RESPONSE);
    await drawn(el);
    await waitUntil(() => el.shadowRoot!.querySelectorAll(".tpl-group").length === 1, "the gallery shows what was read");
    expect(asked(sent, TEMPLATES), "asked once").to.equal(1);

    // Further draws, whatever starts them, ask nothing.
    for (let i = 0; i < 3; i++) {
      el.requestUpdate();
      await el.updateComplete;
      el.hass = { ...hass } as never;
      await el.updateComplete;
    }
    await tick();
    expect(asked(sent, TEMPLATES), "still once").to.equal(1);
  });

  it("(b) a page whose settings could not be read asks for no templates", async () => {
    const { el, sent } = await mount({ [SETTINGS]: () => { throw { code: "unknown_command", message: "Unknown command." }; } });
    await waitUntil(() => el.shadowRoot!.querySelector(".settings-load-error"), "the failure is said");
    await tick();
    expect(asked(sent, TEMPLATES)).to.equal(0);
  });

  it("(c) a changed dwelling reads the templates again, a refused one does not", async () => {
    let refuse = false;
    const { el, sent } = await mount({
      [UPDATE]: (msg) => {
        if (refuse) throw { code: "invalid_format", message: "refused" };
        return { ...DEFAULT_SETTINGS_RESPONSE, ...(msg.settings as Record<string, unknown>) };
      },
    });
    await drawn(el);
    await waitUntil(() => asked(sent, TEMPLATES) === 1, "the first read");

    const select = el.shadowRoot!.querySelector<HTMLSelectElement>("select.home-type")!;
    select.value = "apartment";
    select.dispatchEvent(new Event("change"));
    await waitUntil(() => asked(sent, TEMPLATES) === 2, "read again after the change");
    expect((sent.find((m) => m.type === UPDATE) as SentMessage).settings).to.deep.equal({ home_type: "apartment" });
    await tick();
    expect(asked(sent, TEMPLATES), "once per change").to.equal(2);

    refuse = true;
    select.value = "house";
    select.dispatchEvent(new Event("change"));
    await waitUntil(() => asked(sent, UPDATE) === 2, "the second change was sent");
    await tick();
    expect(asked(sent, TEMPLATES), "a refused change reads nothing").to.equal(2);
  });

  it("(c) a changed region reads the templates again", async () => {
    const { el, sent } = await mount({
      [UPDATE]: (msg) => ({ ...DEFAULT_SETTINGS_RESPONSE, ...(msg.settings as Record<string, unknown>) }),
    });
    await drawn(el);
    await waitUntil(() => el.shadowRoot!.querySelector("select.home-region"), "the region picker");
    const select = el.shadowRoot!.querySelector<HTMLSelectElement>("select.home-region")!;
    expect(asked(sent, TEMPLATES)).to.equal(1);
    select.value = "US-NY";
    select.dispatchEvent(new Event("change"));
    await waitUntil(() => asked(sent, TEMPLATES) === 2, "read again after the change");
    expect((sent.find((m) => m.type === UPDATE) as SentMessage).settings).to.deep.equal({ home_region: "US-NY" });
  });
});
