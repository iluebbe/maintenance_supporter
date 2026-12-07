/**
 * Bug review 2026-12-05 (round 10 of v2.126.0): the panel and the cards.
 *
 * F10-2  Calendar, "My tasks": a rotating task on a weekday schedule showed
 *        only the viewer's dates among the schedule's next five, although the
 *        rotation's turns reach as far as it takes for everybody to have five.
 * F10-3  A page opened in the seconds after a restart read its settings
 *        again once the server answered (2.121.2), and nothing else: the
 *        panel had no people and never judged its version banners, the task
 *        card dropped its saved view, both cards had no statistics.
 * F10-4  The runtime bars stand for Home Assistant's days, and the labels
 *        under them (and a week's last day in its tooltip) were formatted as
 *        instants in the browser's zone: a day off in another zone.
 * F10-5  A calendar card on a view of its own never learned the look: its
 *        filters stayed browser selects in the new look.
 * F10-6  With a person's id as its `user_filter` the calendar card's chip
 *        read "All users" over that person's dates.
 * F10-7  Settings: two quick taps on the weekend's day chips (or two people's
 *        to-do lists picked in a row) lost the first change, because each
 *        write was computed from the last render.
 * F10-8  The AND/OR timeline said "counts up until the service" of every
 *        condition it could not draw: an attribute, an idle time, a date.
 * R10-8  Calendar, past dates under a person filter: the history of a task
 *        shared with several people followed whoever holds it today.
 * D10-10 Traditional Chinese with a server country other than TW, HK or MO
 *        had its date words in Simplified (and Simplified in TW the reverse).
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import "../maintenance-card.js";
import "../maintenance-calendar-card.js";
import "../components/runtime-bars.js";
import "../components/settings-view.js";
import "../components/state-timeline.js";
import type { MaintenanceRuntimeBars } from "../components/runtime-bars";
import type { MaintenanceSettingsView } from "../components/settings-view";
import type { MaintenanceStateTimeline, TimelineCondition } from "../components/state-timeline";
import { buildCalendarBuckets, buildPastBuckets, MAX_OCCURRENCES_PER_TASK } from "../helpers/calendar-bucket.js";
import { addDaysIso, browserTimeZone, haToday, ymdIn } from "../helpers/ha-time.js";
import { setBetaUi } from "../helpers/beta-ui.js";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { conditionCounts, conditionRule } from "../helpers/state-timeline.js";
import { renderTriggerSection, type SparklineContext } from "../renderers/sparkline.js";
import { formatDate, setProfilePrefs, weekdayName } from "../styles.js";
import type { HomeAssistant, MaintenanceTask, StatisticsPoint, TriggerConfig } from "../types";
import { createMockHass, DEFAULT_FEATURES, DEFAULT_SETTINGS_RESPONSE, type SentMessage, type WsHandler } from "./_test-utils.js";
import { mountPanel, obj, resetTaskSeq, task as panelTask } from "./_panel-utils.js";

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

// ─── F10-2: a rotation on a weekday schedule under "My tasks" ───────────

describe("F10-2: My tasks reaches past the schedule's five dates for a rotation", () => {
  // Dishes, Mon to Fri, by weekday: Anna Mon/Wed/Fri, Ben Tue/Thu. The lists
  // are what the server sends on Monday 2026-12-07 (helpers/schedule.py
  // upcoming_occurrences and helpers/rotation_turns.py upcoming_turns).
  const TURNS = [
    ["2026-12-07", "anna"], ["2026-12-08", "ben"], ["2026-12-09", "anna"], ["2026-12-10", "ben"], ["2026-12-11", "anna"],
    ["2026-12-14", "anna"], ["2026-12-15", "ben"], ["2026-12-16", "anna"], ["2026-12-17", "ben"], ["2026-12-18", "anna"],
    ["2026-12-21", "anna"], ["2026-12-22", "ben"],
  ].map(([date, user_id]) => ({ date, user_id }));
  const WEEK = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"];
  const dishes = (over: Record<string, unknown> = {}) => ({
    id: "t1", name: "Dishes", enabled: true, status: "due_soon", schedule_type: "time_based",
    schedule: { kind: "weekdays", weekdays: [0, 1, 2, 3, 4] },
    next_due: "2026-12-07", days_until_due: 0, assignee_pool: ["anna", "ben"], rotation_strategy: "by_weekday",
    responsible_user_id: "anna", upcoming_dates: WEEK, upcoming_turns: TURNS, history: [],
    ...over,
  });
  const dates = (task: unknown, user: string | null, window = 30): string[] =>
    buildCalendarBuckets([{ entry_id: "e", object: { name: "Kitchen" }, tasks: [task] }] as never, "2026-12-07", window, user)
      .flatMap((b) => b.events.map((ev) => ev.date));

  it("each person sees five dates of their own, not their share of this week", () => {
    expect(dates(dishes(), "ben"), "Ben: Tuesdays and Thursdays on into the third week")
      .to.deep.equal(["2026-12-08", "2026-12-10", "2026-12-15", "2026-12-17", "2026-12-22"]);
    expect(dates(dishes(), "anna"), "Anna's first five")
      .to.deep.equal(["2026-12-07", "2026-12-09", "2026-12-11", "2026-12-14", "2026-12-16"]);
    expect(dates(dishes(), "anna").length).to.equal(MAX_OCCURRENCES_PER_TASK);
    expect(dates(dishes(), "ben", 7), "the window still ends it").to.deep.equal(["2026-12-08", "2026-12-10"]);
    expect(dates(dishes(), null), "everybody's view keeps the schedule's five").to.deep.equal(WEEK);
  });

  it("turns that end before the schedule's dates do not shorten the calendar", () => {
    // Overdue for months: the server's turns hold the missed date and little
    // after it, the schedule's dates are counted from today.
    const late = dishes({ status: "overdue", next_due: "2026-08-31", days_until_due: -98, upcoming_turns: [TURNS[0], TURNS[1]].map((turn, i) => (i ? turn : { date: "2026-08-31", user_id: "anna" })) });
    expect(dates(late, null), "today and the four after it").to.deep.equal(WEEK);
    // A random rotation knows the current turn only.
    const random = dishes({ rotation_strategy: "random", upcoming_turns: [TURNS[0]] });
    expect(dates(random, null)).to.deep.equal(WEEK);
    expect(dates(random, "ben"), "the dates nobody is named for are everybody's").to.deep.equal(WEEK.slice(1));
  });
});

// ─── F10-3: the whole first load is repeated, not only the settings ─────

describe("F10-3: a first load that failed is repeated whole once the server answers", () => {
  beforeEach(() => {
    resetTaskSeq();
    invalidateSettingsCache();
    const host = window as unknown as Record<string, unknown>;
    delete host.__msObjectsFetch;
    delete host.__msStatisticsFetch;
    localStorage.removeItem("msp-objects-cache");
  });

  /** Unknown command until `up.now`: the integration is still loading. */
  function loading(answer: () => unknown, up: { now: boolean }) {
    return () => {
      if (!up.now) throw { code: "unknown_command", message: "Unknown command." };
      return answer();
    };
  }
  const asked = (sent: SentMessage[], type: string): number => sent.filter((m) => m.type === `maintenance_supporter/${type}`).length;
  const isSubscribe = (x: { msg: SentMessage }): boolean => x.msg.type === "maintenance_supporter/subscribe";

  it("the panel: the people and the version check come with the repeated load", async () => {
    const up = { now: false };
    const objects = [obj("e1", [panelTask({ name: "Descale", responsible_user_id: "u1" })])];
    const { el, sent, subscriptions } = await mountPanel(objects, {
      "maintenance_supporter/objects": loading(() => ({ objects }), up),
      "maintenance_supporter/settings": loading(() => DEFAULT_SETTINGS_RESPONSE, up),
      "maintenance_supporter/groups": loading(() => ({ groups: {} }), up),
      "maintenance_supporter/views/list": loading(() => ({ views: [] }), up),
      "maintenance_supporter/users/list": loading(() => ({ users: [{ id: "u1", name: "Anna" }] }), up),
      "maintenance_supporter/version": loading(() => ({ version: "2.126.0", installed_version: "2.127.0", restart_pending: true }), up),
    });
    const panel = el as unknown as {
      _userService: { getUserName(id: string): string | null };
      _usersVersion: number;
      _restartPendingVersion: string | null;
    };
    expect(panel._userService.getUserName("u1"), "nobody after the failed load").to.equal(null);
    expect(panel._restartPendingVersion).to.equal(null);
    const drawnWith = panel._usersVersion;

    up.now = true;
    const sub = subscriptions.find(isSubscribe)!;
    sub.push({ objects });
    await waitUntil(() => panel._userService.getUserName("u1") === "Anna", "the people are read again");
    await waitUntil(() => panel._usersVersion > drawnWith, "and the rows are drawn with them");
    await waitUntil(() => panel._restartPendingVersion === "2.127.0", "the version is checked again");
    await tick(30);

    // Complete now: another list asks for neither again.
    const settled = [asked(sent, "users/list"), asked(sent, "version")];
    sub.push({ objects });
    await tick(30);
    expect([asked(sent, "users/list"), asked(sent, "version")], "no reload once it is complete").to.deep.equal(settled);
    el.remove();
  });

  const cardObjects = [{
    entry_id: "e5", object: { id: "o5", name: "Pump" },
    tasks: [
      { id: "t1", name: "Clean the filter", type: "cleaning", schedule_type: "time_based", interval_days: 30, warning_days: 7, status: "due_soon", days_until_due: 1, next_due: addDaysIso(haToday(), 1), labels: ["pool"], responsible_user_id: "u1", history: [{ timestamp: `${addDaysIso(haToday(), -29)}T10:00:00+00:00`, type: "completed", cost: 12 }], enabled: true },
      { id: "t2", name: "Oil the hinge", type: "custom", schedule_type: "time_based", interval_days: 30, warning_days: 7, status: "due_soon", days_until_due: 2, next_due: addDaysIso(haToday(), 2), labels: [], history: [], enabled: true },
    ],
  }];

  function cardHass(up: { now: boolean }) {
    return createMockHass({
      handlers: {
        "maintenance_supporter/objects": loading(() => ({ objects: cardObjects }), up),
        "maintenance_supporter/statistics": loading(() => ({ budget: { currency_symbol: "CHF" } }), up),
        "maintenance_supporter/settings": loading(() => DEFAULT_SETTINGS_RESPONSE, up),
        "maintenance_supporter/views/list": loading(() => ({ views: [{ id: "v1", name: "Pool", filters: { status: "", user_id: null, label: "pool", archived: false, sort_mode: "", group_by: "" } }] }), up),
        "maintenance_supporter/users/list": loading(() => ({ users: [{ id: "u1", name: "Anna" }] }), up),
      },
    });
  }

  it("the task card: its saved view, the statistics and the people are read with the subscription's list", async () => {
    const up = { now: false };
    const { hass, sent, subscriptions } = cardHass(up);
    const host = await fixture<HTMLElement>(html`<div></div>`);
    const card = host.appendChild(document.createElement("maintenance-supporter-card")) as HTMLElement & {
      hass: unknown; updateComplete: Promise<unknown>; setConfig(c: Record<string, unknown>): void;
      _viewFilters: { label?: string | null } | null; _stats: unknown; _userNames: Record<string, string>; _firstLoadDone: boolean;
    };
    card.setConfig({ type: "custom:maintenance-supporter-card", view_id: "v1" });
    card.hass = { ...hass, states: {}, user: { id: "u1", is_admin: true } };
    const subs = () => subscriptions.filter(isSubscribe);
    await waitUntil(() => subs().length === 1, "subscribed");
    await waitUntil(() => card._firstLoadDone, "the first load is over", { timeout: 3000 });
    expect(card._viewFilters === null && card._stats === null, "nothing could be read").to.equal(true);

    up.now = true;
    subs()[0].push({ objects: cardObjects });
    await waitUntil(() => card._viewFilters?.label === "pool", "the saved view is read again");
    await waitUntil(() => card._stats !== null, "the statistics too");
    await waitUntil(() => card._userNames.u1 === "Anna", "and the people");
    await card.updateComplete;
    const text = card.shadowRoot!.textContent!;
    expect(text.includes("Clean the filter"), "the view's task").to.equal(true);
    expect(text.includes("Oil the hinge"), "a task outside the view's scope").to.equal(false);

    // A load that worked is not repeated by the next list.
    await tick(30);
    const settled = [asked(sent, "views/list"), asked(sent, "statistics"), asked(sent, "objects")];
    subs()[0].push({ objects: cardObjects });
    await tick(30);
    expect([asked(sent, "views/list"), asked(sent, "statistics"), asked(sent, "objects")]).to.deep.equal(settled);
    card.remove();
  });

  it("the calendar card: the statistics (the household's currency) are read with the subscription's list", async () => {
    const up = { now: false };
    const { hass, sent, subscriptions } = cardHass(up);
    const host = await fixture<HTMLElement>(html`<div></div>`);
    const card = host.appendChild(document.createElement("maintenance-supporter-calendar-card")) as HTMLElement & {
      hass: unknown; updateComplete: Promise<unknown>; setConfig(c: Record<string, unknown>): void; _stats: unknown;
    };
    card.setConfig({ type: "custom:maintenance-supporter-calendar-card", window_days: 365 });
    card.hass = { ...hass, states: {}, user: { id: "u1", is_admin: true } };
    const subs = () => subscriptions.filter(isSubscribe);
    await waitUntil(() => subs().length === 1, "subscribed");
    await waitUntil(() => asked(sent, "statistics") === 1, "the first load asked");
    await tick(20);
    expect(card._stats === null, "nothing could be read").to.equal(true);

    up.now = true;
    subs()[0].push({ objects: cardObjects });
    await waitUntil(() => card._stats !== null, "the statistics are read again");
    await card.updateComplete;
    const cost = card.shadowRoot!.querySelector(".cal-event-cost")?.textContent ?? "";
    expect(cost.includes("CHF"), `the household's currency, not the default: "${cost}"`).to.equal(true);

    await tick(30);
    const settled = asked(sent, "statistics");
    // Past the time a first load takes another surface's answer
    // (helpers/objects-fetch): a repeated load would ask the server.
    (window as unknown as { __msStatisticsFetch: { at: number } }).__msStatisticsFetch.at = 0;
    subs()[0].push({ objects: cardObjects });
    await tick(30);
    expect(asked(sent, "statistics"), "a load that worked is not repeated").to.equal(settled);
    card.remove();
  });
});

// ─── F10-4: the runtime bars' days ──────────────────────────────────────

describe("F10-4: the runtime bars are labelled with Home Assistant's days", () => {
  const KIRITIMATI = "Pacific/Kiritimati"; // UTC+14, no DST
  const GMT_MINUS_12 = "Etc/GMT+12"; // UTC-12 (POSIX sign), no DST
  const DAY = 86_400_000;
  const PUMP = "switch.pump";

  afterEach(() => setProfilePrefs({ date_format: undefined, time_format: undefined, number_format: undefined, time_zone: undefined }, null, null));

  /** "Dec 5" of a day, straight from the engine. */
  const short = (day: string): string =>
    new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

  /** The bars of a pump that ran, with Home Assistant in `haZone` and the
   *  profile showing times on this device's clock (the default). */
  async function bars(haZone: string, rangeDays: number, firstDaysAgo: number): Promise<{ root: ShadowRoot; first: string }> {
    setProfilePrefs({ time_zone: "local" }, null, haZone);
    const now = Date.now();
    const rows = [
      { s: "off", lu: (now - firstDaysAgo * DAY) / 1000 },
      { s: "on", lu: (now - DAY) / 1000 },
      { s: "off", lu: (now - DAY + 3_600_000) / 1000 },
    ];
    const fake = { language: "en", states: {}, connection: { sendMessagePromise: async () => ({ [PUMP]: rows }) } };
    const el = await fixture<MaintenanceRuntimeBars>(html`<maintenance-runtime-bars style="width: 600px"
      .hass=${fake as never} .entityId=${PUMP} .rangeDays=${rangeDays} .lang=${"en"}></maintenance-runtime-bars>`);
    await waitUntil(() => el.shadowRoot!.querySelector(".rb-bars"), "the states arrive");
    return { root: el.shadowRoot!, first: ymdIn(now - firstDaysAgo * DAY, haZone) };
  }

  it("a day's label is the day of its bar, west of Home Assistant too", async () => {
    // Home Assistant's midnight is the day before on this device's clock.
    const haZone = browserTimeZone() !== KIRITIMATI ? KIRITIMATI : GMT_MINUS_12;
    const { root, first } = await bars(haZone, 30, 3);
    const labels = [...root.querySelectorAll(".rb-x span")].map((n) => n.textContent!.trim());
    expect(labels[0], "the first bar's day").to.equal(short(first));
    expect(labels[labels.length - 1], "today's bar").to.equal(short(haToday()));
    // The tooltip of the same bar names the same day.
    const lastBar = [...root.querySelectorAll<HTMLElement>(".rb-col")].pop()!;
    expect(lastBar.title.startsWith(formatDate(haToday(), "en")), lastBar.title).to.equal(true);
  });

  it("a week's tooltip ends on its seventh day, east of Home Assistant too", async () => {
    // Home Assistant's last minute of a day is the next day on this device's clock.
    const haZone = browserTimeZone() !== GMT_MINUS_12 ? GMT_MINUS_12 : KIRITIMATI;
    const { root, first } = await bars(haZone, 90, 80);
    const week = root.querySelector<HTMLElement>(".rb-col")!;
    expect(week.title.split(":")[0], "the first week").to.equal(`${formatDate(first, "en")} – ${formatDate(addDaysIso(first, 6), "en")}`);
  });
});

// ─── F10-5: the calendar card's filters in the new look ─────────────────

describe("F10-5: a calendar card on its own draws its filters in the household's look", () => {
  const NEW_LOOK = { ...DEFAULT_SETTINGS_RESPONSE, features: { ...DEFAULT_SETTINGS_RESPONSE.features, beta_editor: true } };
  type CalendarCard = HTMLElement & {
    hass: unknown; objects?: unknown[]; updateComplete: Promise<unknown>; setConfig(c: Record<string, unknown>): void;
  };

  before(() => {
    // Home Assistant's dropdown, as its frontend registers it.
    for (const tag of ["ha-dropdown", "ha-dropdown-item", "wa-divider"]) {
      if (!customElements.get(tag)) customElements.define(tag, class extends HTMLElement {});
    }
  });
  beforeEach(() => {
    invalidateSettingsCache();
    // Nobody on the page has read the settings yet.
    delete (window as unknown as Record<string, unknown>).__msBetaUi;
  });
  afterEach(() => setBetaUi(false));

  const chip = (card: CalendarCard): boolean => card.shadowRoot!.querySelector("ha-dropdown .cal-filter-chip") !== null;
  const select = (card: CalendarCard): boolean => card.shadowRoot!.querySelector("select.cal-user-filter") !== null;

  it("reads the settings with its first load: Home Assistant's menus, no browser selects", async () => {
    const { hass, sent } = createMockHass({ settingsResponse: NEW_LOOK });
    const host = await fixture<HTMLElement>(html`<div></div>`);
    const card = host.appendChild(document.createElement("maintenance-supporter-calendar-card")) as CalendarCard;
    card.setConfig({ type: "custom:maintenance-supporter-calendar-card" });
    card.hass = { ...hass, states: {}, user: { id: "u1", is_admin: true } };
    await waitUntil(() => sent.some((m) => m.type === "maintenance_supporter/settings"), "the card asks for the settings itself");
    await waitUntil(() => chip(card), "the filter is a chip with Home Assistant's menu");
    expect(select(card), "no browser select beside it").to.equal(false);
    card.remove();
  });

  it("draws again when the look becomes known elsewhere on the page", async () => {
    const { hass } = createMockHass({ settingsResponse: NEW_LOOK });
    const host = await fixture<HTMLElement>(html`<div></div>`);
    const card = host.appendChild(document.createElement("maintenance-supporter-calendar-card")) as CalendarCard;
    card.setConfig({ type: "custom:maintenance-supporter-calendar-card" });
    // In the panel's Calendar tab the card is handed its objects and loads nothing.
    card.objects = [];
    card.hass = { ...hass, states: {}, user: { id: "u1", is_admin: true } };
    await card.updateComplete;
    await tick(20);
    expect(select(card) && !chip(card), "the look is not known yet").to.equal(true);
    setBetaUi(true); // the panel's (a task card's) settings read
    await tick(0);
    await card.updateComplete;
    expect(chip(card) && !select(card), "the chips follow without another reason to draw").to.equal(true);
    card.remove();
    // A removed card no longer listens.
    let drawn = 0;
    (card as unknown as { requestUpdate: () => void }).requestUpdate = () => { drawn += 1; };
    setBetaUi(false);
    expect(drawn, "no redraw of a card that left the page").to.equal(0);
  });
});

// ─── F10-6: a person's id as the calendar card's user_filter ────────────

describe("F10-6: a calendar card filtered to one person names that person", () => {
  type CalendarCard = HTMLElement & {
    hass: unknown; updateComplete: Promise<unknown>; setConfig(c: Record<string, unknown>): void;
  };
  const calTask = (id: string, name: string, user: string) => ({
    id, name, type: "custom", schedule_type: "time_based", interval_days: 400, warning_days: 7, status: "due_soon",
    days_until_due: 1, next_due: addDaysIso(haToday(), 1), responsible_user_id: user, history: [], enabled: true,
  });
  const objects = [{ entry_id: "e1", object: { id: "o1", name: "Home" }, tasks: [calTask("t1", "Water the plants", "ben"), calTask("t2", "Sort the mail", "anna")] }];

  before(() => {
    for (const tag of ["ha-dropdown", "ha-dropdown-item", "wa-divider"]) {
      if (!customElements.get(tag)) customElements.define(tag, class extends HTMLElement {});
    }
  });
  beforeEach(() => {
    invalidateSettingsCache();
    const host = window as unknown as Record<string, unknown>;
    delete host.__msObjectsFetch;
    delete host.__msStatisticsFetch;
  });
  afterEach(() => setBetaUi(false));

  const PEOPLE = { users: [{ id: "anna", name: "Anna" }, { id: "ben", name: "Ben" }] };

  async function calendar(newLook: boolean, people: () => unknown, userFilter = "ben"): Promise<CalendarCard> {
    const { hass } = createMockHass({
      settingsResponse: { ...DEFAULT_SETTINGS_RESPONSE, features: { ...DEFAULT_SETTINGS_RESPONSE.features, beta_editor: newLook } },
      handlers: {
        "maintenance_supporter/objects": () => ({ objects }),
        "maintenance_supporter/users/list": people,
      },
    });
    const host = await fixture<HTMLElement>(html`<div></div>`);
    const card = host.appendChild(document.createElement("maintenance-supporter-calendar-card")) as CalendarCard;
    card.setConfig({ type: "custom:maintenance-supporter-calendar-card", user_filter: userFilter });
    card.hass = { ...hass, states: {}, user: { id: "anna", is_admin: true } };
    await waitUntil(() => card.shadowRoot!.querySelector(".cal-event"), "the calendar is drawn");
    await waitUntil(() => (card.shadowRoot!.querySelector("ha-dropdown") !== null) === newLook, "in its look");
    return card;
  }
  const tasks = (card: CalendarCard): string[] => [...card.shadowRoot!.querySelectorAll(".cal-event-task")].map((n) => n.textContent!.trim());
  const chip = (card: CalendarCard): string => card.shadowRoot!.querySelector(".cal-filter-chip span")!.textContent!.trim();
  const items = (card: CalendarCard): Element[] => [...card.shadowRoot!.querySelectorAll("ha-dropdown.cal-filter-menu ha-dropdown-item")];
  const pick = async (card: CalendarCard, index: number): Promise<void> => {
    const item = items(card)[index];
    item.closest("ha-dropdown")!.dispatchEvent(new CustomEvent("wa-select", { detail: { item }, bubbles: true, composed: true }));
    await card.updateComplete;
  };

  it("the chip says who, and the menu leads back to that person", async () => {
    // The second read of the people waits until the test answers it.
    let asked = 0;
    let answerLater: (v: unknown) => void = () => undefined;
    const card = await calendar(true, () => (++asked === 1 ? PEOPLE : new Promise((resolve) => { answerLater = resolve; })));
    await waitUntil(() => chip(card) === "Ben", "the person's name once the people are read");
    expect(tasks(card), "Ben's dates").to.deep.equal(["Water the plants"]);
    expect(items(card).map((i) => i.textContent!.trim())).to.deep.equal(["All Users", "My Tasks", "Ben"]);
    expect(items(card).map((i) => i.classList.contains("selected")), "the choice in force is marked").to.deep.equal([false, false, true]);

    await pick(card, 0);
    expect(chip(card)).to.equal("All Users");
    expect(tasks(card).length, "everybody's dates").to.equal(2);
    expect(items(card).map((i) => i.textContent!.trim()), "the person is still offered").to.deep.equal(["All Users", "My Tasks", "Ben"]);
    await pick(card, 2);
    expect(chip(card)).to.equal("Ben");
    expect(tasks(card)).to.deep.equal(["Water the plants"]);

    // Another person in the config (the editor hands it to the same card):
    // never under the previous person's name.
    card.setConfig({ type: "custom:maintenance-supporter-calendar-card", user_filter: "anna" });
    await card.updateComplete;
    await waitUntil(() => asked === 2, "the people are read for the new person");
    await card.updateComplete;
    expect(chip(card), "until the name is in").to.equal("One person");
    answerLater(PEOPLE);
    await waitUntil(() => chip(card) === "Anna", "then her name");
    card.remove();
  });

  it("a late answer for the person configured before does not take the name away", async () => {
    const answers: Array<(v: unknown) => void> = [];
    const card = await calendar(true, () => new Promise((resolve) => { answers.push(resolve); }));
    await waitUntil(() => answers.length === 1, "asked for Ben");
    card.setConfig({ type: "custom:maintenance-supporter-calendar-card", user_filter: "anna" });
    await waitUntil(() => answers.length === 2, "asked for Anna");
    answers[1](PEOPLE);
    await waitUntil(() => chip(card) === "Anna", "her name");
    answers[0](PEOPLE);
    await tick(10);
    await card.updateComplete;
    expect(chip(card), "the first answer comes last").to.equal("Anna");
    card.remove();
  });

  it("an account whose name cannot be read is one person, not all users", async () => {
    const card = await calendar(true, () => { throw { code: "unknown_error", message: "no" }; });
    await tick(20);
    await card.updateComplete;
    expect(chip(card)).to.equal("One person");
    expect(tasks(card)).to.deep.equal(["Water the plants"]);
    card.remove();
  });

  it("My tasks in the config stays one of the two choices and asks for nobody's name", async () => {
    let asked = 0;
    const card = await calendar(true, () => { asked += 1; return PEOPLE; }, "current_user");
    await tick(20);
    await card.updateComplete;
    expect(chip(card)).to.equal("My Tasks");
    expect(items(card).map((i) => i.textContent!.trim())).to.deep.equal(["All Users", "My Tasks"]);
    expect(tasks(card), "the viewer's dates").to.deep.equal(["Sort the mail"]);
    expect(asked, "no read of the people").to.equal(0);
    card.remove();
  });

  it("the classic look's select shows the person too", async () => {
    const card = await calendar(false, () => PEOPLE);
    const select = card.shadowRoot!.querySelector<HTMLSelectElement>("select.cal-user-filter")!;
    await waitUntil(() => select.selectedOptions[0]?.textContent?.trim() === "Ben", "the select names the person");
    expect(select.value).to.equal("ben");
    card.remove();
  });
});

// ─── F10-7: quick changes of a list setting ─────────────────────────────

describe("F10-7: quick changes of a list setting each start from the one before", () => {
  type Write = { settings: Record<string, unknown>; answer: (v: unknown) => void; refuse: () => void };

  /** The settings page, with every `global/update` held until the test
   *  answers it. */
  async function settingsView(settings: unknown, handlers: Record<string, WsHandler> = {}, states: Record<string, unknown> = {}) {
    const writes: Write[] = [];
    const { hass } = createMockHass({
      settingsResponse: settings as never,
      states,
      handlers: {
        "maintenance_supporter/global/update": (msg) => new Promise((resolve, reject) => {
          writes.push({
            settings: msg.settings as Record<string, unknown>,
            answer: resolve,
            refuse: () => reject({ code: "invalid_settings", message: "refused" }),
          });
        }),
        ...handlers,
      },
    });
    const el = await fixture<MaintenanceSettingsView>(html`<maintenance-settings-view .hass=${hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>`);
    return { el, writes };
  }
  const drawn = async (el: MaintenanceSettingsView): Promise<void> => {
    await tick(10);
    await el.updateComplete;
  };

  const WEEKEND = {
    ...DEFAULT_SETTINGS_RESPONSE,
    general: { ...DEFAULT_SETTINGS_RESPONSE.general, notifications_enabled: true },
    notifications: { ...DEFAULT_SETTINGS_RESPONSE.notifications, quiet_hours_enabled: true, quiet_hours_weekend_enabled: true, quiet_hours_weekend_days: [5, 6] },
  };
  const withDays = (days: number[]) => ({ ...WEEKEND, notifications: { ...WEEKEND.notifications, quiet_hours_weekend_days: days } });
  const chips = (el: MaintenanceSettingsView): HTMLButtonElement[] =>
    [...el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".quiet-weekend-days .weekday-chip")];
  const shown = (el: MaintenanceSettingsView): number[] =>
    chips(el).filter((c) => c.classList.contains("selected")).map((c) => Number(c.dataset.day));
  const sentDays = (writes: Write[]): unknown[] => writes.map((w) => w.settings.quiet_hours_weekend_days);

  it("Friday on and Sunday off before the first answer: both are sent, and the chips show each tap at once", async () => {
    const { el, writes } = await settingsView(WEEKEND);
    await waitUntil(() => chips(el).length === 7, "the weekend's days are drawn");
    expect(shown(el)).to.deep.equal([5, 6]);

    chips(el)[4].click();
    await el.updateComplete;
    expect(shown(el), "Friday shows before the server answers").to.deep.equal([4, 5, 6]);
    chips(el)[6].click();
    await el.updateComplete;
    expect(sentDays(writes), "the second write starts from the first").to.deep.equal([[4, 5, 6], [4, 5]]);
    expect(shown(el)).to.deep.equal([4, 5]);

    // The first answer is the state after the first tap: the chips keep the
    // second tap, whose write is still out.
    writes[0].answer(withDays([4, 5, 6]));
    await drawn(el);
    expect(shown(el), "not back to the first answer").to.deep.equal([4, 5]);
    writes[1].answer(withDays([4, 5]));
    await drawn(el);
    expect(shown(el)).to.deep.equal([4, 5]);
  });

  it("the draft goes with the last answer: after a refusal the server's days show, and the next tap starts from them", async () => {
    const { el, writes } = await settingsView(WEEKEND);
    await waitUntil(() => chips(el).length === 7, "the weekend's days are drawn");
    // Two taps without a redraw between them: the second starts from the
    // first all the same, not from what is drawn.
    const [saturday, sunday] = [chips(el)[5], chips(el)[6]];
    saturday.click();
    sunday.click();
    expect(sentDays(writes)).to.deep.equal([[6], []]);
    await el.updateComplete;
    expect(shown(el)).to.deep.equal([]);

    writes[0].answer(withDays([6]));
    await drawn(el);
    expect(shown(el), "the second write is still out").to.deep.equal([]);
    writes[1].refuse();
    await waitUntil(() => shown(el).length === 1, "the server's days show once the last write was refused");
    expect(shown(el)).to.deep.equal([6]);

    chips(el)[4].click();
    expect(sentDays(writes)[2], "from the server's days, not from the dropped draft").to.deep.equal([4, 6]);
    writes[2].answer(withDays([4, 6]));
    await drawn(el);
    expect(shown(el)).to.deep.equal([4, 6]);
  });

  it("two people's to-do lists picked in a row: the second write carries the first, and no row jumps back", async () => {
    const states = {
      "todo.jane": { entity_id: "todo.jane", state: "0", attributes: { friendly_name: "Jane's list" } },
      "todo.bob": { entity_id: "todo.bob", state: "0", attributes: { friendly_name: "Bob's list" } },
    };
    const withLists = (lists: Record<string, string>) => ({
      ...DEFAULT_SETTINGS_RESPONSE,
      general: { ...DEFAULT_SETTINGS_RESPONSE.general, todo_person_lists: lists },
    });
    const { el, writes } = await settingsView(DEFAULT_SETTINGS_RESPONSE, {
      "maintenance_supporter/users/list": () => ({ users: [{ id: "u1", name: "Jane" }, { id: "u2", name: "Bob" }] }),
    }, states);
    await waitUntil(() => el.shadowRoot!.querySelectorAll(".todo-person-list").length === 2, "a row per person");
    const select = (user: string): HTMLSelectElement =>
      el.shadowRoot!.querySelector<HTMLSelectElement>(`.todo-person-list[data-user="${user}"] select`)!;
    const pick = async (user: string, list: string): Promise<void> => {
      select(user).value = list;
      select(user).dispatchEvent(new Event("change"));
      await el.updateComplete;
    };
    const picked = (): string[] => [select("u1").value, select("u2").value];

    await pick("u1", "todo.jane");
    await pick("u2", "todo.bob");
    expect(writes.map((w) => w.settings.todo_person_lists)).to.deep.equal([{ u1: "todo.jane" }, { u1: "todo.jane", u2: "todo.bob" }]);

    // The first answer knows Jane's list only: Bob's row keeps his pick.
    writes[0].answer(withLists({ u1: "todo.jane" }));
    await drawn(el);
    expect(picked(), "a write is still out").to.deep.equal(["todo.jane", "todo.bob"]);
    writes[1].answer(withLists({ u1: "todo.jane", u2: "todo.bob" }));
    await drawn(el);
    expect(picked()).to.deep.equal(["todo.jane", "todo.bob"]);
  });
});

// ─── F10-8: a condition the AND/OR timeline does not draw ───────────────

describe("F10-8: only a condition that counts is said to count up until the service", () => {
  const DRAWN: TriggerConfig[] = [
    { type: "threshold", entity_id: "sensor.humidity", trigger_above: 70 },
    { type: "state_change", entity_id: "binary_sensor.window", trigger_to_state: "on" },
  ];
  const COUNTING: TriggerConfig[] = [
    { type: "counter", entity_id: "sensor.pages", trigger_target_value: 100 },
    { type: "runtime", entity_id: "switch.pump", trigger_runtime_hours: 500 },
    { type: "state_change", entity_id: "binary_sensor.door", trigger_to_state: "on", trigger_target_changes: 5 },
  ];
  const NOT_DRAWN: TriggerConfig[] = [
    { type: "threshold", entity_id: "climate.bath", attribute: "current_temperature", trigger_below: 16 },
    { type: "idle", entity_id: "sensor.mailbox", trigger_idle_days: 14 },
    { type: "due_date", entity_id: "sensor.inspection", trigger_days_before: 7 },
    { type: "state_change", entity_id: "binary_sensor.flap" },
    { type: "threshold", entity_id: "sensor.pressure" },
  ];

  it("the helper tells a count from a condition that is only not drawn", () => {
    expect(COUNTING.map(conditionCounts), "a counter, a runtime, five changes").to.deep.equal([true, true, true]);
    expect(NOT_DRAWN.map(conditionCounts), "an attribute, idle, a date, no from/to, no limits").to.deep.equal([false, false, false, false, false]);
    expect(DRAWN.map(conditionCounts), "a condition with a course").to.deep.equal([false, false]);
    // Neither kind has a course to draw.
    expect([...COUNTING, ...NOT_DRAWN].map((c) => conditionRule(c) === null)).to.deep.equal(Array(8).fill(true));
    expect(DRAWN.map((c) => conditionRule(c) === null)).to.deep.equal([false, false]);
    // What counts is the kind of rule: a counter on an attribute counts too.
    expect(conditionCounts({ type: "counter", entity_id: "sensor.printer", attribute: "pages", trigger_target_value: 100 })).to.equal(true);
  });

  it("the task page hands each condition's kind to the timeline", () => {
    const ctx: SparklineContext = {
      lang: "en",
      hass: { language: "en", states: {}, connection: { sendMessagePromise: async () => ({}) } } as unknown as HomeAssistant,
      detailStatsData: new Map<string, StatisticsPoint[]>(),
      hasStatsService: true,
      isCounterEntity: () => false,
      rangeDays: 30,
      setRangeDays: () => undefined,
      hideOutliers: false,
      setHideOutliers: () => undefined,
    };
    const task = {
      id: "t1", name: "Air the bath", history: [], trigger_active: false,
      trigger_config: { type: "compound", compound_logic: "AND", conditions: [DRAWN[0], NOT_DRAWN[0], COUNTING[1], NOT_DRAWN[1], NOT_DRAWN[2]] },
    } as unknown as MaintenanceTask;
    const host = document.createElement("div");
    document.body.appendChild(host);
    render(renderTriggerSection(task, ctx), host);
    const timeline = host.querySelector("maintenance-state-timeline") as MaintenanceStateTimeline | null;
    const handed = timeline ? timeline.conditions.map((c) => [c.rule !== null, c.counts]) : null;
    host.remove();
    expect(handed, "[drawn, counts] of humidity, an attribute, a runtime, idle, a date")
      .to.deep.equal([[true, false], [false, false], [false, true], [false, false], [false, false]]);
  });

  it("the timeline says of an attribute only that it is not drawn, and of a runtime that it counts", async () => {
    const now = Date.now();
    const HUMIDITY = "sensor.humidity";
    const answer = { [HUMIDITY]: [{ s: "50", lu: (now - 2 * 86_400_000) / 1000 }, { s: "75", lu: (now - 3_600_000) / 1000 }] };
    const fake = { language: "en", states: {}, connection: { sendMessagePromise: async () => answer } } as unknown as HomeAssistant;
    const conditions: TimelineCondition[] = [
      { label: "Humidity: above 70 %", entityIds: [HUMIDITY], logic: "any", rule: conditionRule(DRAWN[0]), counts: false },
      { label: "Bath: below 16", entityIds: ["climate.bath"], logic: "any", rule: null, counts: false },
      { label: "Pump: runs for 500 hours", entityIds: ["switch.pump"], logic: "any", rule: null, counts: true },
    ];
    const el = await fixture<MaintenanceStateTimeline>(html`<maintenance-state-timeline style="width: 800px"
      .hass=${fake} .conditions=${conditions} .compoundLogic=${"AND"} .rangeDays=${7} .lang=${"en"}></maintenance-state-timeline>`);
    const root = el.shadowRoot!;
    await waitUntil(() => root.querySelector(".tl-lanes"), "the states arrive");
    const notes = [...root.querySelector(".tl-lanes")!.querySelectorAll(".tl-nocourse")].map((n) => n.textContent!.trim());
    expect(notes).to.deep.equal(["no course to draw", "counts up until the service: no course to draw"]);
  });
});

// ─── R10-8: past dates of a shared task under a person filter ───────────

describe("R10-8: the past calendar under a person filter follows who did it", () => {
  // The day is handed in, no clock is read.
  const TODAY = "2026-12-07";
  const day = (daysAgo: number): string => addDaysIso(TODAY, -daysAgo);
  const done = (daysAgo: number, by: string | null, more: Record<string, unknown> = {}) => ({
    timestamp: `${day(daysAgo)}T08:30:00`, type: "completed", ...(by ? { completed_by: by } : {}), ...more,
  });
  const bins = (history: unknown[], over: Record<string, unknown> = {}) => ({
    id: "t1", name: "Take the bins out", enabled: true, status: "ok", schedule_type: "time_based", interval_days: 7,
    next_due: "2026-12-10", days_until_due: 3, assignee_pool: ["anna", "lena"], rotation_strategy: "round_robin",
    responsible_user_id: "lena", history, ...over,
  });
  /** [day, the person the event names] of the past 30 days. */
  const past = (task: unknown, user: string | null): Array<[string, string | null]> =>
    buildPastBuckets([{ entry_id: "e", object: { name: "Home" }, tasks: [task] }] as never, TODAY, 30, user)
      .flatMap((b) => b.events.map((ev): [string, string | null] => [ev.date, ev.responsible_user_id]));

  it("a rotation: last week's completion is the person's who did it, not today's holder's", () => {
    // Anna took the bins out six days ago; it is Lena's turn now.
    const task = bins([done(13, "lena"), done(6, "anna")]);
    expect(past(task, "anna"), "Anna sees hers").to.deep.equal([[day(6), "anna"]]);
    expect(past(task, "lena"), "Lena sees hers, not Anna's").to.deep.equal([[day(13), "lena"]]);
    expect(past(task, null), "everybody's view names each entry's person").to.deep.equal([[day(13), "lena"], [day(6), "anna"]]);
  });

  it("somebody standing in: the completion is theirs", () => {
    // Mum, who is not one of the two, did Anna's turn; the turn stayed Anna's.
    const task = bins([done(3, "mum", { stood_in_for: "anna" })], { responsible_user_id: "anna" });
    expect(past(task, "anna"), "not under the person whose turn it was").to.deep.equal([]);
    expect(past(task, "mum")).to.deep.equal([[day(3), "mum"]]);
  });

  it("an entry that names nobody keeps the task's rule", () => {
    const task = bins([done(9, null), { timestamp: `${day(5)}T07:00:00`, type: "skipped" }, done(2, "anna")]);
    expect(past(task, "lena"), "today's holder").to.deep.equal([[day(9), "lena"], [day(5), "lena"]]);
    expect(past(task, "anna"), "only what she did").to.deep.equal([[day(2), "anna"]]);
    // Shared with nobody on duty: such an entry is each one's, a named one its person's.
    const gutters = bins([done(9, null), done(2, "anna")], { rotation_strategy: null, responsible_user_id: null });
    expect(past(gutters, "lena")).to.deep.equal([[day(9), null]]);
    expect(past(gutters, "anna")).to.deep.equal([[day(9), null], [day(2), "anna"]]);
  });

  it("a task of one person stays that person's, whoever did it", () => {
    const boiler = bins([done(4, "lena")], { assignee_pool: [], rotation_strategy: null, responsible_user_id: "anna" });
    expect(past(boiler, "anna")).to.deep.equal([[day(4), "anna"]]);
    expect(past(boiler, "lena")).to.deep.equal([]);
    const alone = bins([done(4, "lena")], { assignee_pool: ["anna"], rotation_strategy: null, responsible_user_id: null });
    expect(past(alone, "anna"), "shared with one person only").to.deep.equal([[day(4), null]]);
    expect(past(alone, "lena")).to.deep.equal([]);
  });
});

// ─── D10-10: the script of the date words ───────────────────────────────

describe("D10-10: the server's country does not change a language's script", () => {
  afterEach(() => setProfilePrefs({ date_format: undefined, time_format: undefined, number_format: undefined, time_zone: undefined }, null, null));

  /** The profile's date format left on "language", Home Assistant in `country`. */
  const inCountry = (country: string | null): void => setProfilePrefs({ date_format: "language" }, country);
  const FRIDAY = 4;

  it("Traditional Chinese keeps its date words outside TW, HK and MO", () => {
    for (const country of ["DE", "US", "CN", "TW", "HK"]) {
      inCountry(country);
      expect(weekdayName(FRIDAY, "zh-Hant", "short"), `zh-Hant, server in ${country}`).to.equal("週五");
    }
    inCountry(null);
    expect(weekdayName(FRIDAY, "zh-Hant", "short"), "no country").to.equal("週五");
  });

  it("Simplified Chinese keeps its own in TW, HK and MO", () => {
    for (const country of ["TW", "HK", "MO", "DE", "CN"]) {
      inCountry(country);
      expect(weekdayName(FRIDAY, "zh-Hans", "short"), `zh-Hans, server in ${country}`).to.equal("周五");
    }
    inCountry(null);
    expect(weekdayName(FRIDAY, "zh-Hans", "short"), "no country").to.equal("周五");
  });

  it("the country still orders the numbers of a date", () => {
    inCountry("HK");
    expect(formatDate("2026-08-10", "zh-Hant")).to.equal("10/08/2026");
    expect(formatDate("2026-08-10", "zh-Hans"), "Simplified in Hong Kong").to.equal("10/08/2026");
    inCountry("TW");
    expect(formatDate("2026-08-10", "zh-Hant")).to.equal("2026/08/10");
  });

  it("every other language resolves as before: the language with the server's country", () => {
    const cases: Array<[lang: string, country: string, tag: string]> = [
      ["en", "AU", "en-AU"], ["en", "US", "en-US"], ["de", "AT", "de-AT"], ["de", "CH", "de-CH"], ["fr", "CA", "fr-CA"],
      ["nl", "BE", "nl-BE"], ["pt-BR", "PT", "pt-PT"], ["pt-BR", "BR", "pt-BR"], ["pt", "BR", "pt-BR"], ["sv", "FI", "sv-FI"],
      ["ja", "JP", "ja-JP"], ["ko", "KR", "ko-KR"],
    ];
    const august = new Date(Date.UTC(2026, 7, 10));
    const aFriday = new Date(Date.UTC(2024, 0, 5));
    for (const [lang, country, tag] of cases) {
      inCountry(country);
      const numeric = new Intl.DateTimeFormat(tag, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(august);
      const weekday = new Intl.DateTimeFormat(tag, { weekday: "short", timeZone: "UTC" }).format(aFriday);
      expect(formatDate("2026-08-10", lang), `${lang}, server in ${country}`).to.equal(numeric);
      expect(weekdayName(FRIDAY, lang, "short"), `${lang}, server in ${country}`).to.equal(weekday);
    }
    // Two of them in so many words.
    inCountry("AU");
    expect(formatDate("2026-08-10", "en")).to.equal("10/08/2026");
    inCountry("CA");
    expect(formatDate("2026-08-10", "fr")).to.equal("2026-08-10");
  });
});
