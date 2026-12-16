/**
 * Phase 4 of the migration plan: the settings page's redraw gate.
 *
 * Home Assistant hands the page a new `hass` with every state change in the
 * home (the panel passes on about one a second). The page drew itself again
 * for each. It now draws for a `hass` whose only change is `states` only
 * when something it draws from the states has changed
 * (helpers/hass-changes.ts StatesRedrawGate with `reads`,
 * settings/hass-reads.ts).
 *
 * - A state change of an entity the page does not show draws nothing.
 * - Every kind of change the page does show draws: a to-do list added,
 *   removed or renamed, another language, user, theme, service registry,
 *   entity/device/area registry or configuration, a property or a state of
 *   the page itself, and what a draw reads besides `hass` (the language's
 *   table arriving, the day, a templates read that is due again, one of
 *   Home Assistant's elements being registered).
 * - What is being typed or was just changed is never lost or shown late.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../components/settings-view.js";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { sameReads, StatesRedrawGate } from "../helpers/hass-changes.js";
import { haToday } from "../helpers/ha-time.js";
import { isLocaleLoaded, setLocale } from "../helpers/locale-core.js";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { settingsDrawnReads } from "../settings/hass-reads.js";
import { createMockHass, DEFAULT_SETTINGS_RESPONSE, type SentMessage, type WsHandler } from "./_test-utils.js";

const TEMPLATES = "maintenance_supporter/templates";
const UPDATE = "maintenance_supporter/global/update";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const asked = (sent: SentMessage[], type: string): number => sent.filter((m) => m.type === type).length;

type Hass = Record<string, unknown> & { states: Record<string, unknown> };

const entity = (id: string, name: string, state = "0") => ({ entity_id: id, state, attributes: { friendly_name: name } });

const STATES = {
  "todo.shopping": entity("todo.shopping", "Shopping"),
  "todo.chores": entity("todo.chores", "Chores"),
  "sensor.power": entity("sensor.power", "Power", "120"),
};

const SETTINGS = {
  ...DEFAULT_SETTINGS_RESPONSE,
  general: { ...DEFAULT_SETTINGS_RESPONSE.general, mirror_todo_default_entities: [] as string[] },
};

interface Mounted {
  el: MaintenanceSettingsView;
  sent: SentMessage[];
  /** How often the page was drawn since `reset()`. */
  draws: () => number;
  reset: () => void;
  /** The page's `hass` with these fields replaced. */
  give: (patch: Record<string, unknown>) => Promise<void>;
  /** A `hass` whose only change is `states`. */
  states: (patch: Record<string, unknown>) => Promise<void>;
}

async function mount(opts: { handlers?: Record<string, WsHandler>; settings?: unknown; hass?: Record<string, unknown>; language?: string } = {}): Promise<Mounted> {
  invalidateSettingsCache();
  const { hass, sent } = createMockHass({
    handlers: opts.handlers,
    settingsResponse: (opts.settings ?? SETTINGS) as typeof DEFAULT_SETTINGS_RESPONSE,
    states: STATES as never,
    language: opts.language,
  });
  const first = { ...hass, user: { id: "u1", is_admin: false }, config: { location_name: "Home" }, entities: {}, themes: {}, services: {}, ...opts.hass };
  const el = await fixture<MaintenanceSettingsView>(
    html`<maintenance-settings-view .hass=${first} .features=${DEFAULT_SETTINGS_RESPONSE.features}></maintenance-settings-view>`,
  );
  await waitUntil(() => el.shadowRoot!.querySelector('[data-section="settings"]'), "the page is drawn");
  await tick();
  let n = 0;
  const view = el as unknown as { render(): unknown };
  const render = view.render.bind(el);
  view.render = () => { n++; return render(); };
  const give = async (patch: Record<string, unknown>): Promise<void> => {
    el.hass = { ...(el.hass as unknown as Hass), ...patch } as never;
    await el.updateComplete;
  };
  return {
    el, sent, draws: () => n, reset: () => { n = 0; }, give,
    states: (patch) => give({ states: { ...(el.hass as unknown as Hass).states, ...patch } }),
  };
}

const mirrorLists = (el: MaintenanceSettingsView): string[] =>
  [...el.shadowRoot!.querySelectorAll(".mirror-todo-default-list .setting-label")].map((e) => e.textContent!.trim());

describe("Phase 4: a state change the settings page does not show draws nothing", () => {
  it("another entity's state, again and again", async () => {
    const m = await mount();
    for (let i = 0; i < 5; i++) await m.states({ "sensor.power": entity("sensor.power", "Power", String(121 + i)) });
    await m.states({ "light.new": entity("light.new", "New light", "on") });
    expect(m.draws(), "not drawn").to.equal(0);
    expect((m.el.hass as unknown as Hass).states["light.new"] !== undefined, "and the page holds the newest hass").to.equal(true);
  });

  it("a to-do list whose items changed, not its name", async () => {
    const m = await mount();
    await m.states({ "todo.shopping": entity("todo.shopping", "Shopping", "3") });
    expect(m.draws()).to.equal(0);
  });

  it("the next draw, whatever starts it, uses the newest hass and says it changed", async () => {
    const m = await mount();
    const seen: boolean[] = [];
    const view = m.el as unknown as { updated(changed: Map<string, unknown>): void };
    const updated = view.updated.bind(m.el);
    view.updated = (changed) => { seen.push(changed.has("hass")); updated(changed); };
    await m.states({ "sensor.power": entity("sensor.power", "Power", "7") });
    expect(seen, "held: no update ran").to.deep.equal([]);
    (m.el as unknown as { _importCsv: string })._importCsv = "x";
    await m.el.updateComplete;
    expect(m.draws()).to.equal(1);
    expect(seen, "the held hass went along as changed").to.deep.equal([true]);
  });
});

describe("Phase 4: a change the settings page shows draws", () => {
  it("a to-do list is added", async () => {
    const m = await mount();
    expect(mirrorLists(m.el)).to.deep.equal(["Chores", "Shopping"]);
    await m.states({ "todo.garden": entity("todo.garden", "Garden") });
    expect(m.draws()).to.equal(1);
    expect(mirrorLists(m.el)).to.deep.equal(["Chores", "Garden", "Shopping"]);
  });

  it("a to-do list is removed", async () => {
    const m = await mount();
    const { "todo.chores": _gone, ...rest } = (m.el.hass as unknown as Hass).states;
    await m.give({ states: rest });
    expect(m.draws()).to.equal(1);
    expect(mirrorLists(m.el)).to.deep.equal(["Shopping"]);
  });

  it("a to-do list is renamed", async () => {
    const m = await mount();
    await m.states({ "todo.chores": entity("todo.chores", "Household") });
    expect(m.draws()).to.equal(1);
    expect(mirrorLists(m.el)).to.deep.equal(["Household", "Shopping"]);
  });

  it("a picked list that is no todo.* entity is renamed", async () => {
    const settings = { ...SETTINGS, general: { ...SETTINGS.general, mirror_todo_default_entities: ["input_text.list"] } };
    const m = await mount({ settings });
    expect(mirrorLists(m.el)).to.deep.equal(["input_text.list", "Chores", "Shopping"]);
    await m.states({ "input_text.list": entity("input_text.list", "Old list") });
    expect(m.draws()).to.equal(1);
    expect(mirrorLists(m.el)).to.deep.equal(["Old list", "Chores", "Shopping"]);
  });

  it("the language", async () => {
    const m = await mount();
    setLocale("de", { settings_features: "Funktionen" });
    await m.give({ language: "de" });
    expect(m.draws()).to.equal(1);
    expect(m.el.shadowRoot!.querySelector('[data-section="settings"] h3')!.textContent!.trim()).to.equal("Funktionen");
  });

  it("the user", async () => {
    const m = await mount();
    expect(m.el.shadowRoot!.querySelector("button.compact-refs") === null).to.equal(true);
    await m.give({ user: { id: "u1", is_admin: true } });
    expect(m.draws()).to.equal(1);
    expect(m.el.shadowRoot!.querySelector("button.compact-refs") !== null, "the admin's button").to.equal(true);
  });

  it("the entity registry", async () => {
    const m = await mount();
    await m.give({ entities: { "todo.chores": { platform: "maintenance_supporter" } } });
    expect(m.draws()).to.equal(1);
    expect(mirrorLists(m.el), "our own list is left out").to.deep.equal(["Shopping"]);
  });

  it("the configuration", async () => {
    const settings = { ...SETTINGS, general: { ...SETTINGS.general, notifications_enabled: true } };
    const m = await mount({ settings });
    await m.give({ config: { location_name: "Cabin" } });
    expect(m.draws()).to.equal(1);
    expect(m.el.shadowRoot!.querySelector<HTMLOptionElement>("#ms-title-prefix option")!.value).to.equal("Cabin");
  });

  for (const key of ["themes", "selectedTheme", "services", "devices", "areas", "locale", "panels"]) {
    it(`a new ${key}`, async () => {
      const m = await mount();
      await m.give({ [key]: { changed: true } });
      expect(m.draws()).to.equal(1);
    });
  }

  it("a new hass with the same states, and one with new states and something else", async () => {
    const m = await mount();
    await m.give({});
    expect(m.draws(), "a copy draws, as before").to.equal(1);
    await m.give({ states: { ...STATES }, themes: { again: true } });
    expect(m.draws()).to.equal(2);
  });

  it("a property and a state of the page itself", async () => {
    const m = await mount();
    m.el.features = { ...DEFAULT_SETTINGS_RESPONSE.features, budget: true } as never;
    await m.el.updateComplete;
    expect(m.draws()).to.equal(1);
    expect(m.el.shadowRoot!.querySelector('[data-section="budget"]') !== null).to.equal(true);
    m.el.budget = { monthly: 1 } as never;
    await m.el.updateComplete;
    expect(m.draws()).to.equal(2);
    (m.el as unknown as { _importCsv: string })._importCsv = "object_name";
    await m.el.updateComplete;
    expect(m.draws()).to.equal(3);
    // Together with a hass that would be held alone.
    m.el.hass = { ...(m.el.hass as unknown as Hass), states: { ...STATES, "sensor.power": entity("sensor.power", "Power", "1") } } as never;
    (m.el as unknown as { _importCsv: string })._importCsv = "";
    await m.el.updateComplete;
    expect(m.draws()).to.equal(4);
  });

  it("the language's table arrives", async () => {
    expect(isLocaleLoaded("sk"), "Slovak is a language of ours, not read yet").to.equal(false);
    const m = await mount({ language: "sk" });
    const heading = () => m.el.shadowRoot!.querySelector('[data-section="settings"] h3')!.textContent!.trim();
    expect(heading()).to.equal("Advanced Features");
    await m.states({ "sensor.power": entity("sensor.power", "Power", "1") });
    expect(m.draws(), "nothing arrived yet").to.equal(0);
    setLocale("sk", { settings_features: "Funkcie" });
    await m.states({ "sensor.power": entity("sensor.power", "Power", "2") });
    expect(m.draws()).to.equal(1);
    expect(heading()).to.equal("Funkcie");
  });

  it("the day changes: a vacation that has ended says so", async () => {
    const today = haToday();
    const settings = { ...SETTINGS, vacation: { ...SETTINGS.vacation, enabled: true, start: today, end: today, window_end: today } };
    const m = await mount({ settings });
    expect(m.el.shadowRoot!.querySelector(".vac-badge.stale") === null).to.equal(true);
    const now = Date.now;
    Date.now = () => now() + 2 * 86400000;
    try {
      await m.states({ "sensor.power": entity("sensor.power", "Power", "1") });
    } finally {
      Date.now = now;
    }
    expect(m.draws()).to.equal(1);
    expect(m.el.shadowRoot!.querySelector(".vac-badge.stale") !== null, "ended").to.equal(true);
  });

  it("a templates read that failed is due again", async () => {
    const up = { now: false };
    const m = await mount({
      handlers: {
        [TEMPLATES]: () => {
          if (!up.now) throw { code: "unknown_command", message: "Unknown command." };
          return { templates: [{ id: "tpl1", name: "Descale", category: "kitchen" }], categories: { kitchen: { name_en: "Kitchen" } } };
        },
      },
    });
    expect(asked(m.sent, TEMPLATES)).to.equal(1);
    up.now = true;
    await m.states({ "sensor.power": entity("sensor.power", "Power", "1") });
    expect(m.draws(), "within the pause: held").to.equal(0);
    (m.el as unknown as { _templatesRetryAt: number })._templatesRetryAt = Date.now() - 1;
    await m.states({ "sensor.power": entity("sensor.power", "Power", "2") });
    await waitUntil(() => m.el.shadowRoot!.querySelectorAll(".tpl-group").length === 1, "the templates are drawn");
    expect(asked(m.sent, TEMPLATES)).to.equal(2);
  });
});

describe("Phase 4: what is typed or was just changed is never lost or shown late", () => {
  it("a half-typed number stays through held and drawn changes, and is sent as typed", async () => {
    const m = await mount({ handlers: { [UPDATE]: (msg) => ({ ...SETTINGS, general: { ...SETTINGS.general, ...(msg.settings as object) } }) } });
    const input = () => m.el.shadowRoot!.querySelector<HTMLInputElement>('.settings-section label.setting-row input[type="number"]')!;
    const field = input();
    expect(field.value).to.equal("7");
    field.value = "1";
    field.dispatchEvent(new Event("input"));

    await m.states({ "sensor.power": entity("sensor.power", "Power", "1") });
    expect(input().value, "after a held change").to.equal("1");
    await m.states({ "todo.garden": entity("todo.garden", "Garden") });
    await m.give({ themes: { dark: true } });
    m.el.features = { ...DEFAULT_SETTINGS_RESPONSE.features } as never;
    await m.el.updateComplete;
    expect(m.draws(), "three draws").to.equal(3);
    expect(input() === field, "the same field").to.equal(true);
    expect(field.value, "after three draws").to.equal("1");

    field.value = "12";
    // A held change right before the field is left.
    m.el.hass = { ...(m.el.hass as unknown as Hass), states: { ...(m.el.hass as unknown as Hass).states, "sensor.power": entity("sensor.power", "Power", "9") } } as never;
    field.dispatchEvent(new Event("change"));
    expect(asked(m.sent, UPDATE), "sent at once").to.equal(1);
    expect((m.sent.find((x) => x.type === UPDATE) as SentMessage).settings).to.deep.equal({ default_warning_days: 12 });
    await waitUntil(() => (m.el as unknown as { _settings: typeof SETTINGS })._settings.general.default_warning_days === 12, "the answer");
    await m.el.updateComplete;
    expect(input().value).to.equal("12");
  });

  it("a ticked list shows at once, also when a state change falls into the same update", async () => {
    let answer!: (v: unknown) => void;
    const m = await mount({ handlers: { [UPDATE]: () => new Promise((resolve) => { answer = resolve; }) } });
    const box = (id: string) => m.el.shadowRoot!.querySelector<HTMLInputElement>(`.mirror-todo-default-list input[value="${id}"]`)!;
    const other = { "sensor.power": entity("sensor.power", "Power", "1") };

    // The state change first, then the tick: one update, whose only changed property is `hass`.
    m.el.hass = { ...(m.el.hass as unknown as Hass), states: { ...(m.el.hass as unknown as Hass).states, ...other } } as never;
    box("todo.chores").checked = true;
    box("todo.chores").dispatchEvent(new Event("change"));
    await m.el.updateComplete;
    expect(m.draws(), "drawn").to.equal(1);
    expect(asked(m.sent, UPDATE)).to.equal(1);
    // The draft is what is drawn: the other box starts from it.
    box("todo.shopping").checked = true;
    box("todo.shopping").dispatchEvent(new Event("change"));
    expect(m.sent.filter((x) => x.type === UPDATE).map((x) => (x.settings as { mirror_todo_default_entities: string[] }).mirror_todo_default_entities))
      .to.deep.equal([["todo.chores"], ["todo.chores", "todo.shopping"]]);
    answer(SETTINGS);
  });

  it("a refused change goes back to the stored value, also under a state change", async () => {
    let refuse!: (e: unknown) => void;
    const m = await mount({ handlers: { [UPDATE]: () => new Promise((_resolve, reject) => { refuse = reject; }) } });
    const box = () => m.el.shadowRoot!.querySelector<HTMLInputElement>('.mirror-todo-default-list input[value="todo.chores"]')!;
    box().checked = true;
    box().dispatchEvent(new Event("change"));
    await m.el.updateComplete;
    expect(box().checked, "shown while the write is out").to.equal(true);
    m.reset();

    // The refusal and a state change in the same turn.
    m.el.hass = { ...(m.el.hass as unknown as Hass), states: { ...(m.el.hass as unknown as Hass).states, "sensor.power": entity("sensor.power", "Power", "5") } } as never;
    refuse({ code: "invalid_format", message: "refused" });
    await waitUntil(() => !box().checked, "the box is as the server has it");
    expect(m.draws() >= 1, "drawn").to.equal(true);
  });

  it("a draw asked for outright is drawn with a state change in the same update", async () => {
    const m = await mount();
    m.el.hass = { ...(m.el.hass as unknown as Hass), states: { ...(m.el.hass as unknown as Hass).states, "sensor.power": entity("sensor.power", "Power", "1") } } as never;
    m.el.requestUpdate();
    await m.el.updateComplete;
    expect(m.draws(), "hass first").to.equal(1);
    m.el.requestUpdate();
    m.el.hass = { ...(m.el.hass as unknown as Hass), states: { ...(m.el.hass as unknown as Hass).states, "sensor.power": entity("sensor.power", "Power", "2") } } as never;
    await m.el.updateComplete;
    expect(m.draws(), "the request first").to.equal(2);
    // And it was that one draw that was asked for: the next state change is held again.
    await m.states({ "sensor.power": entity("sensor.power", "Power", "3") });
    expect(m.draws()).to.equal(2);
  });
});

describe("Phase 4: the gate itself", () => {
  it("sameReads compares entry by entry", () => {
    expect(sameReads(undefined, [])).to.equal(false);
    expect(sameReads([], [])).to.equal(true);
    expect(sameReads(["a", 1, true], ["a", 1, true])).to.equal(true);
    expect(sameReads(["a", 1], ["a", 1, undefined])).to.equal(false);
    expect(sameReads(["a", "b"], ["a", "c"])).to.equal(false);
  });

  it("the settings page's list: the to-do lists by name, the picked lists, not other entities", () => {
    const base = settingsDrawnReads({ language: "en", states: STATES }, []);
    expect(sameReads(base, settingsDrawnReads({ language: "en", states: { ...STATES, "sensor.power": entity("sensor.power", "Power", "1") } }, []))).to.equal(true);
    expect(sameReads(base, settingsDrawnReads({ language: "en", states: { ...STATES, "sensor.other": entity("sensor.other", "Other") } }, []))).to.equal(true);
    expect(sameReads(base, settingsDrawnReads({ language: "en", states: { ...STATES, "todo.chores": entity("todo.chores", "Chores", "9") } }, []))).to.equal(true);
    expect(sameReads(base, settingsDrawnReads({ language: "en", states: { ...STATES, "todo.chores": entity("todo.chores", "Household") } }, []))).to.equal(false);
    expect(sameReads(base, settingsDrawnReads({ language: "en", states: { ...STATES, "todo.x": entity("todo.x", "X") } }, []))).to.equal(false);
    const picked = settingsDrawnReads({ language: "en", states: STATES }, ["sensor.power"]);
    expect(sameReads(picked, settingsDrawnReads({ language: "en", states: { ...STATES, "sensor.power": entity("sensor.power", "Power", "1") } }, ["sensor.power"]))).to.equal(true);
    expect(sameReads(picked, settingsDrawnReads({ language: "en", states: { ...STATES, "sensor.power": entity("sensor.power", "Watts") } }, ["sensor.power"]))).to.equal(false);
    expect(sameReads(settingsDrawnReads({}, []), settingsDrawnReads({ states: {} }, [])), "no states at all").to.equal(true);
  });

  it("without `reads` the gate holds as it does for the panel and the cards; a draw asked for outright goes through", () => {
    const calls: string[] = [];
    const host = {
      hasUpdated: true,
      hass: { states: {}, language: "en" } as object,
      addController: () => undefined,
      removeController: () => undefined,
      requestUpdate: () => { calls.push("requestUpdate"); },
      updateComplete: Promise.resolve(true),
    };
    const gate = new StatesRedrawGate(host);
    gate.hostUpdated();
    const old = host.hass;
    host.hass = { ...old, states: { a: 1 } };
    expect(gate.hold(new Map([["hass", old]])), "held").to.equal(true);
    gate.drawNext();
    expect(gate.hold(new Map([["hass", old]])), "not when a draw was asked for").to.equal(false);
    gate.hostUpdate();
    expect(gate.hold(new Map([["hass", old]])), "held again after that draw").to.equal(true);
    const changed = new Map<PropertyKey, unknown>();
    gate.release(changed);
    expect(changed.get("hass"), "the held change goes along").to.equal(old);
  });
});

// Last: an element registered here stays registered for the rest of the page.
describe("Phase 4: one of Home Assistant's elements is registered later", () => {
  it("the page draws with it at the next state change", async () => {
    expect(customElements.get("ha-expansion-panel"), "not registered in the test runner").to.equal(undefined);
    const m = await mount();
    expect(m.el.shadowRoot!.querySelector("details.vac-exempt-panel") !== null, "plain markup").to.equal(true);
    await m.states({ "sensor.power": entity("sensor.power", "Power", "1") });
    expect(m.draws()).to.equal(0);
    customElements.define("ha-expansion-panel", class extends HTMLElement {});
    await m.states({ "sensor.power": entity("sensor.power", "Power", "2") });
    expect(m.draws()).to.equal(1);
    expect(m.el.shadowRoot!.querySelector("ha-expansion-panel.vac-exempt-panel") !== null, "Home Assistant's panel").to.equal(true);
  });
});
