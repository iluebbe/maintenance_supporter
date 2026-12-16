/**
 * Shared test utilities for the panel/card component test suites.
 *
 * Centralises the things that were previously duplicated across the per-file
 * `mockHass()` helpers in settings-view-vacation.test.ts /
 * settings-view-print-qr.test.ts / task-dialog-completion-actions.test.ts:
 *
 *   - DEFAULT_FEATURES — the AdvancedFeatures shape with everything OFF
 *   - DEFAULT_SETTINGS_RESPONSE — what the backend's
 *     `maintenance_supporter/settings` WS handler returns out of the box
 *   - createMockHass(...) — returns a stub `{hass, sent, serviceCalls}`
 *     with sendMessagePromise/callService captures and a small handler
 *     map for the most common WS endpoints. Per-suite overrides can be
 *     added via the `handlers` option.
 *
 * Underscore-prefixed filename so web-test-runner's `__tests__/**\/*.test.ts`
 * glob skips it (it's a helper, not a suite).
 */

export interface SentMessage {
  type: string;
  [key: string]: unknown;
}

export interface ServiceCall {
  domain: string;
  service: string;
  data?: Record<string, unknown>;
  /** v2.3.x — separate target arg (matches HA's callService(d, s, data, target)
   *  signature + the production action_listener.py path). Older tests asserted
   *  on data.entity_id; that pattern is now legacy — assert on target.entity_id. */
  target?: Record<string, unknown>;
}

/** Same shape as `frontend-src/types.ts::AdvancedFeatures`. */
export interface MockFeatures {
  adaptive: boolean;
  seasonal: boolean;
  environmental: boolean;
  budget: boolean;
  groups: boolean;
  checklists: boolean;
  schedule_time: boolean;
  completion_actions: boolean;
  places: boolean;
}

export const DEFAULT_FEATURES: MockFeatures = {
  adaptive: false, seasonal: false,
  environmental: false, budget: false, groups: false,
  checklists: false, schedule_time: false, completion_actions: false, places: false,
};

/**
 * Default response for `maintenance_supporter/settings` — mirrors the shape
 * that `_build_full_settings()` in `websocket/dashboard.py` produces with
 * defaults. Override sub-objects via spread when a test needs a specific value:
 *
 *   const settings = { ...DEFAULT_SETTINGS_RESPONSE, vacation: {...DEFAULT_SETTINGS_RESPONSE.vacation, enabled: true} };
 */
export const DEFAULT_SETTINGS_RESPONSE = {
  // `beta_editor`: the classic look's retired switch. The server still
  // sends it (true) for browser tabs on an older bundle; the panel reads
  // past it.
  features: { ...DEFAULT_FEATURES, beta_editor: true },
  admin_panel_user_ids: [] as string[],
  shared_device_user_ids: [] as string[],
  operator_write_enabled: false,
  general: {
    default_warning_days: 7,
    notifications_enabled: false,
    notify_service: "",
    notify_targets: [] as string[],
    panel_enabled: false,
  },
  notifications: {
    due_soon_enabled: true, due_soon_interval_hours: 24,
    overdue_enabled: true, overdue_interval_hours: 12,
    triggered_enabled: true, triggered_interval_hours: 0,
    quiet_hours_enabled: true, quiet_hours_start: "22:00", quiet_hours_end: "08:00",
    max_per_day: 0, bundling_enabled: false, bundle_threshold: 2, walk_enabled: false,
    completed_people: "household",
    title_style: "default",
    title_prefix: "",
    language: "auto",
  },
  actions: {
    complete_enabled: false, skip_enabled: false,
    snooze_enabled: false, snooze_duration_hours: 4,
  },
  budget: {
    monthly: 0, yearly: 0, alerts_enabled: false,
    alert_threshold_pct: 80, currency: "EUR", currency_symbol: "€",
  },
  vacation: {
    enabled: false, start: null as string | null, end: null as string | null,
    buffer_days: 3, exempt_task_ids: [] as string[],
    is_active: false, window_end: null as string | null,
  },
};

export type WsHandler = (msg: SentMessage) => Promise<unknown> | unknown;

/** The rows of the task dialog; "add" is the rule picker. */
export type TaskSection = "task" | "schedule" | "trigger" | "completion" | "people" | "notifications" | "todo" | "add";

/** The task dialog shows one section at a time: the row picked on the left
 *  opens it in the sidebar, and a new task starts on a start screen. This
 *  puts an open dialog on its rule rows with `section` open (null: none),
 *  the way a click on that row does, and waits for the draw. A test that
 *  is about the click itself clicks `.rule-row[data-row=…] .rule-main`. */
export async function openTaskSection(dlg: Element | null | undefined, section: TaskSection | null): Promise<void> {
  const d = dlg as unknown as { _betaStep: string; _ruleSel: string | null; updateComplete: Promise<unknown> };
  d._betaStep = "form";
  d._ruleSel = section;
  await d.updateComplete;
}

export interface SentToast {
  message: string;
  duration?: number;
  action?: { text: string; action: () => void };
}

/** The toasts `el` (or anything inside it) hands to Home Assistant from now
 *  on: `hass-notification` events, which HA shows at the foot of the screen.
 *  The panel and the settings have no toast of their own any more. */
export function captureToasts(el: EventTarget): SentToast[] {
  const seen: SentToast[] = [];
  el.addEventListener("hass-notification", (e) => { seen.push((e as CustomEvent<SentToast>).detail); });
  return seen;
}

/** A dialog's title: it stands in Home Assistant's dialog header
 *  (`headerTitle` of ha-dialog / ha-adaptive-dialog), not in our markup. */
export function dialogTitle(root: ParentNode | null | undefined): string | undefined {
  const dlg = root?.querySelector("ha-dialog, ha-adaptive-dialog") as (Element & { headerTitle?: string }) | null;
  // Where ha-dialog can be named apart from its title, the title is our own
  // element in its headerTitle slot (helpers/dialog-title.ts).
  const own = dlg?.querySelector(':scope > [slot="headerTitle"]');
  return own ? own.textContent ?? undefined : dlg?.headerTitle;
}

export interface CreateMockHassResult {
  hass: {
    language: string;
    connection: {
      sendMessagePromise: (msg: SentMessage) => Promise<unknown>;
      subscribeMessage: (cb: (event: unknown) => void, msg: SentMessage, options?: Record<string, unknown>) => Promise<() => void>;
      addEventListener: (event: ConnectionEvent, cb: () => void) => void;
      removeEventListener: (event: ConnectionEvent, cb: () => void) => void;
    };
    callService: (
      domain: string, service: string,
      data?: Record<string, unknown>, target?: Record<string, unknown>,
    ) => Promise<void>;
    services?: Record<string, Record<string, unknown>>;
    states?: Record<string, unknown>;
  };
  sent: SentMessage[];
  serviceCalls: ServiceCall[];
  /** Captured subscribeMessage registrations — push events via `.push(ev)`. */
  subscriptions: Array<{ msg: SentMessage; options?: Record<string, unknown>; push: (event: unknown) => void }>;
  /** Fire a connection event, as Home Assistant's connection does on a
   *  reconnect ("disconnected", then "ready"). */
  fire: (event: ConnectionEvent) => void;
}

export type ConnectionEvent = "ready" | "disconnected";

/**
 * Pick a value in an `<ms-date-field>` the way HA's selector would report it
 * (#163): the wrapper renders `<ha-selector>` (undefined under web-test-runner,
 * so it is an inert unknown element) and converts the selector's own value
 * format — "YYYY-MM-DD", "HH:MM:SS", "YYYY-MM-DD HH:MM:SS" — into the value
 * contract the consumers store. Dispatching on the inner selector exercises
 * that conversion end-to-end.
 */
export function pickDateField(field: Element | null, haValue: string | undefined): void {
  if (!field) throw new Error("pickDateField: no <ms-date-field>");
  const sel = field.shadowRoot?.querySelector("ha-selector");
  if (!sel) throw new Error("pickDateField: <ms-date-field> rendered no <ha-selector>");
  sel.dispatchEvent(new CustomEvent("value-changed", {
    bubbles: true, composed: true, detail: { value: haValue },
  }));
}

export interface CreateMockHassOptions {
  /** Override the default settings response (deep-merge not done — pass full shape). */
  settingsResponse?: typeof DEFAULT_SETTINGS_RESPONSE;
  /** Per-WS-type handlers — return a value or Promise. Wins over built-in defaults. */
  handlers?: Record<string, WsHandler>;
  /** Answers every WS type no handler and no built-in default covers. */
  fallback?: WsHandler;
  /** Optional `hass.services` registry (for ha-service-picker / schema-driven forms). */
  services?: Record<string, Record<string, unknown>>;
  /** Optional `hass.states` (entity_id → state) — e.g. for notify-entity pickers. */
  states?: Record<string, unknown>;
  /** Override `hass.language`. Defaults to "en". */
  language?: string;
}

/**
 * Build a stub `hass` object suitable for mounting Lit components in
 * @open-wc/testing fixtures. Captures all outgoing WS messages in `sent`
 * and all service calls in `serviceCalls` so tests can assert on them.
 *
 * Built-in handlers (overridable via `opts.handlers`):
 *   - maintenance_supporter/settings → DEFAULT_SETTINGS_RESPONSE (or the override)
 *   - maintenance_supporter/users/list → {users: []}
 *   - maintenance_supporter/objects → {objects: []}
 *   - maintenance_supporter/tags/list → {tags: []}
 *   - default for anything else → {}
 */
export function createMockHass(opts: CreateMockHassOptions = {}): CreateMockHassResult {
  const sent: SentMessage[] = [];
  const serviceCalls: ServiceCall[] = [];
  const settings = opts.settingsResponse ?? DEFAULT_SETTINGS_RESPONSE;

  const sendMessagePromise = async (msg: SentMessage): Promise<unknown> => {
    sent.push(msg);
    const override = opts.handlers?.[msg.type];
    if (override) return await override(msg);
    if (msg.type === "maintenance_supporter/settings") return settings;
    if (msg.type === "maintenance_supporter/users/list") return { users: [] };
    if (msg.type === "maintenance_supporter/objects") return { objects: [] };
    if (msg.type === "maintenance_supporter/tags/list") return { tags: [] };
    if (opts.fallback) return await opts.fallback(msg);
    return {};
  };

  const callService = async (
    domain: string, service: string,
    data?: Record<string, unknown>, target?: Record<string, unknown>,
  ): Promise<void> => {
    serviceCalls.push({ domain, service, data, target });
  };

  // Captured subscriptions: tests push events into components via
  // `subscriptions.find(...).push(event)`.
  const subscriptions: Array<{ msg: SentMessage; options?: Record<string, unknown>; push: (event: unknown) => void }> = [];
  const subscribeMessage = async (
    cb: (event: unknown) => void,
    msg: SentMessage,
    options?: Record<string, unknown>,
  ): Promise<() => void> => {
    const entry = { msg, options, push: (event: unknown) => cb(event) };
    subscriptions.push(entry);
    return () => {
      const i = subscriptions.indexOf(entry);
      if (i >= 0) subscriptions.splice(i, 1);
    };
  };

  const listeners: Record<ConnectionEvent, Array<() => void>> = { ready: [], disconnected: [] };
  const addEventListener = (event: ConnectionEvent, cb: () => void): void => { listeners[event].push(cb); };
  const removeEventListener = (event: ConnectionEvent, cb: () => void): void => {
    listeners[event] = listeners[event].filter((x) => x !== cb);
  };
  const fire = (event: ConnectionEvent): void => [...listeners[event]].forEach((cb) => cb());

  return {
    hass: {
      language: opts.language ?? "en",
      connection: { sendMessagePromise, subscribeMessage, addEventListener, removeEventListener },
      callService,
      services: opts.services,
      states: opts.states,
    },
    sent,
    serviceCalls,
    subscriptions,
    fire,
  };
}
