/** TypeScript interfaces for the Maintenance Supporter frontend. */

// ── Closed vocabularies (mirror const.py's StrEnums; DRY round 2026-09 turned
// the comment-only unions into real types). WS payloads arrive typed through
// the sendMessagePromise<T> generic — no runtime cast, no per-comparison cast.

/** const.MaintenanceStatus — `paused` is coordinator-injected for a paused object. */
export type MaintenanceStatus = "ok" | "due_soon" | "overdue" | "triggered" | "archived" | "paused";
/** const.HistoryEntryType */
export type HistoryEntryType = "completed" | "skipped" | "missed" | "reset" | "triggered" | "trigger_removed" | "trigger_replaced" | "updated";
/** const.MaintenanceTypeEnum */
export type MaintenanceType = "cleaning" | "inspection" | "replacement" | "calibration" | "service" | "reading" | "custom";
/** The nested calendar recurrence kinds (schedule-model v2); `calendar` (#187)
 *  = one occurrence per event of a HA calendar entity. */
export type CalendarKind = "weekdays" | "nth_weekday" | "day_of_month" | "calendar";
/** const.ScheduleType plus the calendar kinds the dialog exposes as schedule types. */
export type ScheduleType = "time_based" | "sensor_based" | "one_time" | "manual" | CalendarKind;
/** TaskSchedule.kind — the flat kinds plus the calendar kinds. */
export type ScheduleKind = "interval" | "one_time" | "manual" | CalendarKind;
/** const.TriggerType */
export type TriggerType = "threshold" | "counter" | "state_change" | "runtime" | "due_date" | "idle" | "template" | "compound";
export type IntervalUnit = "days" | "weeks" | "months" | "years";
export type DocumentKind = "file" | "weblink";
export type Confidence = "low" | "medium" | "high";
export type DegradationTrend = "rising" | "falling" | "stable" | "insufficient_data";
export type SeasonalReason = "learned" | "manual";

export interface MaintenanceObject {
  id: string;
  name: string;
  /** #170: reference number ("8") — assigned once by the backend, never reused. */
  ref_no?: number | null;
  area_id?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  serial_number?: string | null;
  installation_date?: string | null;
  /** (#67): warranty expiry date (ISO YYYY-MM-DD) for asset tracking */
  warranty_expiry?: string | null;
  /** 2.94: the template the object was made from; 2.118 asks it what it has
   *  learned since (components/template-updates). */
  template_id?: string | null;
  // 2.19: attach to an existing HA device / nest under another object
  ha_device_id?: string | null;
  parent_entry_id?: string | null;
  /** 2026-10 places: an HA zone the object is maintained at (null = home),
   *  its name, whether the zone is gone (then: as at home), and whether the
   *  object's reminders wait until somebody is there. */
  place?: string | null;
  place_name?: string | null;
  place_missing?: boolean;
  remind_on_site?: boolean;
  /** #273: the to-do lists the object's tasks go to (between a task's own and the default lists). */
  mirror_todo_entities?: string[];
  /** v1.4.0 (#43): optional link to PDF manual / vendor page for the object */
  documentation_url?: string | null;
  /** v1.4.10 (#46): free-form notes — part numbers, procedures, etc. */
  notes?: string | null;
  /** v2.10.0 archive: archived (retire-but-retain) state; archived = archived_at != null. */
  archived?: boolean;
  archived_at?: string | null;
  /** v2.20 (N3) seasonal pause: paused = paused_at != null; paused_until is
   *  the optional auto-resume date. */
  paused?: boolean;
  paused_at?: string | null;
  paused_until?: string | null;
  /** v2.20 (N1) replace-flow lineage (both directions). */
  predecessor_entry_id?: string | null;
  replaced_by_entry_id?: string | null;
  /** (roadmap P2) number of attached documents (files + web-links); drives the
   *  objects-table paperclip badge. Computed server-side, not persisted. */
  document_count?: number;
  /** Attached documents tagged as manuals — the fallback for the "manual"
   *  column/header when documentation_url is unset. Computed server-side. */
  manual_docs?: ManualDocRef[];
  /** Battery-fleet markers (v2.53 field audit): true on THE fleet object;
   *  excluded = entity_ids manually excluded from the fleet roster. */
  battery_fleet?: boolean;
  battery_fleet_excluded?: string[];
}

/** Slim reference to a manual-tagged document (subset of MaintenanceDocument). */
export interface ManualDocRef {
  id: string;
  title: string;
  kind: DocumentKind;
  url?: string | null;
}

/** #252: the kinds of notification a task can word itself; due_today (#280,
 *  D#283) is the due-soon reminder on the due date itself. */
export type NotificationTextKind = "due_soon" | "due_today" | "overdue" | "triggered" | "completed";

/** #252: a task's own title and/or message for one kind; one left out takes the standard text. */
export interface NotificationText {
  title?: string;
  message?: string;
}

/** #252: kind → its own texts; absent = the standard texts. */
export type NotificationTexts = Partial<Record<NotificationTextKind, NotificationText>>;

/** D#321: what follows a failed result (helpers/result-check). `due`: the
 *  task of the same object that becomes due at once; `pause`: tasks that
 *  pause until it is done, `pause_self` the task itself. */
export interface OnFail {
  due: string;
  pause?: string[];
  pause_self?: boolean;
}

/** D#229: one entity and the state that completes the task while it is due. */
export interface CompleteWhen {
  entity_id: string;
  to_state: string;
  /** D#240: completes the task when it is not due as well. */
  any_time?: boolean;
  /** D#240: the state must hold this many minutes first. */
  for_minutes?: number;
}

export interface TriggerConfig {
  entity_id?: string;
  entity_ids?: string[];
  entity_logic?: "any" | "all";
  attribute?: string | null;
  type?: TriggerType;
  trigger_above?: number | null;
  trigger_below?: number | null;
  trigger_equals?: number | null;
  trigger_not_equals?: number | null;
  /** "any" (default) = trigger or safety interval, whichever first; "all" = both required. */
  trigger_combinator?: string;
  trigger_for_minutes?: number;
  trigger_target_value?: number;
  trigger_delta_mode?: boolean;
  trigger_baseline_value?: number | null;
  /** One state, or several (#167 follow-up; helpers/state-list.ts). */
  trigger_from_state?: string | string[] | null;
  trigger_to_state?: string | string[] | null;
  trigger_target_changes?: number;
  /** D#229: a single-shot state change stays triggered until the task is done. */
  trigger_hold_until_done?: boolean;
  trigger_runtime_hours?: number;
  /** due_date: fire this many days before the date the entity reports. */
  /** D#275: quiet for this many days; what counts as quiet. */
  trigger_idle_days?: number;
  trigger_idle_mode?: "no_change" | "unavailable";
  /** A template rule: the Jinja text that must give true or false. It
   *  watches no entity of its own. */
  value_template?: string;
  trigger_days_before?: number;
  /** #149: a single session books at most this many seconds. */
  trigger_runtime_max_session_seconds?: number;
  /** States (or attribute values) that count as "running" — default ["on"]. */
  trigger_on_states?: string[];
  compound_logic?: "AND" | "OR";
  conditions?: Array<TriggerConfig>;
  /** Record a completion when the trigger clears itself (#53). */
  auto_complete_on_recovery?: boolean;
  /** #228: an attribute of the watched entity shown with the task while triggered. */
  detail_attribute?: string | null;
}

export interface TriggerEntityInfo {
  entity_id: string;
  friendly_name: string;
  unit_of_measurement?: string | null;
  min?: number | null;
  max?: number | null;
  step?: number | null;
}

/** #161 phase 2: one named reading a `reading` task records per completion. */
export interface ReadingSlot {
  id: string;
  name: string;
  unit?: string | null;
}

/** #161 phase 2: a slot's value on a completion — name/unit are a snapshot
 *  taken at completion time, `id` is what deltas match on. */
export interface ReadingValue {
  id: string;
  name: string;
  unit?: string | null;
  value: number;
}

export interface HistoryEntry {
  timestamp: string;
  /** #170: completion number within the task ("8.3-2"); skips carry none. */
  ref_no?: number | null;
  type: HistoryEntryType;
  notes?: string | null;
  cost?: number | null;
  duration?: number | null;
  trigger_value?: number | null;
  /** A state rule's firing: the transition it counted, an update entity's
   *  versions (trigger_value is only the count of changes). */
  /** A state rule's firing (from, to) or, on an automatic completion, what
   *  ended it (state); the sensor (entity) and an update's versions. */
  trigger_change?: { from?: string; to?: string; installed?: string; latest?: string; entity?: string; state?: string } | null;
  checklist_state?: Record<string, boolean> | null;
  feedback?: string | null;
  /** D#321: how a test or an inspection went. */
  result?: "passed" | "failed" | null;
  completed_by?: string | null;
  /** The account the completion was entered on when it counts for
   *  somebody else: a shared device (completed_by is whoever was on duty,
   *  #233 follow-up) or the person the dialog named (#293). */
  completed_via?: string | null;
  /** #293: the person whose turn it was and still is; somebody else did it. */
  stood_in_for?: string | null;
  /** Pre-#161 single completion photo — read for old entries, never written. */
  photo_doc_id?: string | null;
  /** #161: every photo attached to this completion (see helpers/history-photos). */
  photo_doc_ids?: string[] | null;
  /** v2.20 (#83): recorded value for `reading`-type tasks. */
  reading_value?: number | null;
  /** #161 phase 2: per-slot snapshot of a task with reading slots. */
  reading_values?: ReadingValue[] | null;
  /** #99/#130: the completion's part consumption (entry_id set for pooled);
   *  #104: `unit_cost` is the part's price per unit when it was booked. */
  /** #222: cost_basis "purchase" on a link = that part counted at purchase
   *  (its value is not in parts_cost). */
  used_parts?: Array<{ part_id: string; name?: string; quantity: number; entry_id?: string; unit_cost?: number; cost_basis?: "purchase" }> | null;
  /** #104: value of the parts this completion used (Σ quantity × unit_cost). */
  parts_cost?: number | null;
  /** #104: "use" = booked while spare parts counted when used — the parts
   *  value counts, a purchase's own price does not. */
  cost_basis?: "use" | null;
  /** #104: this completion was a buy reminder (a purchase). */
  purchase?: boolean;
  /** v2.37: completion recorded by the system itself (trigger recovered),
   *  not performed by a user in the UI. */
  auto?: boolean;
  /** #139: which cycle phase this LATEST completion recorded (backfills
   *  carry none — they never advanced the cursor). */
  phase_id?: string | null;
  /** A reset: the day it reset the task to (the timestamp is when it was entered). */
  reset_date?: string | null;
}

export interface AdaptiveConfig {
  enabled: boolean;
  ewa_alpha?: number;
  min_interval_days?: number;
  max_interval_days?: number;
  smoothed_interval?: number;
  feedback_count?: number;
  seasonal_enabled?: boolean;
  seasonal_overrides?: Record<number, number> | null;
  // Sensor prediction (Phase 3)
  sensor_prediction_enabled?: boolean;
  environmental_entity?: string | null;
  environmental_attribute?: string | null;
}

export interface IntervalAnalysis {
  average_actual?: number | null;
  ewa_prediction?: number | null;
  weibull_beta?: number | null;
  weibull_eta?: number | null;
  weibull_r_squared?: number | null;
  data_points?: number;
  reason?: string | null;
  seasonal_factor?: number | null;
  seasonal_factors?: number[] | null;
  seasonal_reason?: SeasonalReason | null;
  confidence_interval_low?: number | null;
  confidence_interval_high?: number | null;
}

/** Nested recurrence object (schedule-model v2). The flat fields above remain
 *  for the interval/one_time kinds; the calendar kinds (weekdays / nth_weekday /
 *  day_of_month) can only be expressed here. weekday: 0=Mon … 6=Sun. */
export interface TaskSchedule {
  kind: ScheduleKind;
  every?: number | null;
  unit?: string;
  anchor?: string;
  due_date?: string | null;
  weekdays?: number[];
  nth?: number;       // 1..5, or -1 = last
  weekday?: number;
  day?: number;       // 1..31, or -1 = last day of the month (#83)
  months?: number[];
  /** (#83) day_of_month only: roll a weekend date back to Friday. */
  business?: boolean;
  /** (#187) calendar kind only: the `calendar.*` entity whose events are the occurrences. */
  entity_id?: string | null;
  /** (#83) shift the computed occurrence by ±N days (clamped ±15). */
  offset?: number;
  /** Seasonal active window — months (1..12) the task may be due in. */
  season_months?: number[];
  /** Finite-series end condition: after N completions and/or past a date. */
  ends?: { count?: number; until?: string };
}

export interface MaintenanceTask {
  id: string;
  name: string;
  /** #170: reference number within the object ("8.3" = object 8, task 3). */
  ref_no?: number | null;
  type: MaintenanceType;
  enabled: boolean;
  /** #150: false = the skip lock — Skip hidden everywhere, server refuses. */
  allow_skip?: boolean;
  /** #173: false = this task sends no reminders (dashboard/entities unaffected). */
  notify_enabled?: boolean;
  /** #185: mdi icon for this task's push notifications; null/absent = the type's default. */
  notify_icon?: string | null;
  /** #252: the task's own notification texts; null/absent = the standard ones. */
  notification_texts?: NotificationTexts | null;
  schedule_type: ScheduleType;
  interval_days?: number | null;
  interval_unit?: IntervalUnit;
  due_date?: string | null; // one-time task due date (ISO)
  interval_anchor?: "completion" | "planned";
  /** Planned anchor: the grid date the next occurrence is counted from. */
  last_planned_due?: string | null;
  /** The day of month a clamped planned anchor stands for (31 → 28 Feb). */
  planned_day?: number | null;
  schedule?: TaskSchedule; // nested recurrence (calendar kinds read this)
  /** #274: days in one cycle of a calendar kind (its due bar); null otherwise. */
  cycle_days?: number | null;
  /** (#187) calendar kind: the picked calendar's friendly name (summary-only). */
  schedule_entity_name?: string | null;
  schedule_time?: string | null;  // "HH:MM" or null/undefined = midnight
  warning_days: number;
  last_performed?: string | null;
  notes?: string | null;
  documentation_url?: string | null;
  checklist?: string[];
  /** #73: in-cycle ticks ({item text: bool}); persists server-side, resets on
   *  complete/skip. */
  checklist_progress?: Record<string, boolean>;
  labels?: string[];
  /** D#183: external todo.* lists the task is mirrored into while it is due. */
  mirror_todo_entities?: string[];
  /** #231: false keeps a task without its own lists off the default lists. */
  mirror_todo_use_default?: boolean;
  /** D#229: the task completes itself when this entity changes to the state, while due. */
  complete_when?: CompleteWhen | null;
  assignee_pool?: string[];
  rotation_strategy?: string | null;
  /** D#284: by_weekday's person per weekday (0 = Monday; null = anyone). */
  weekday_assignees?: Array<string | null> | null;
  /** D#284: whose turn the coming dates are (empty without a rotation). */
  upcoming_turns?: Array<{ date: string; user_id: string | null }>;
  /** Details this task demands on completion (v2.44): notes/cost/duration/photo/user. */
  required_completion_fields?: string[];
  earliest_completion_days?: number | null;
  // v1.3.0: completion-action + quick-complete (gated by completion_actions feature)
  on_complete_action?: {
    service: string;                          // "domain.service"
    target?: {
      entity_id?: string | string[]; device_id?: string | string[]; area_id?: string | string[];
      label_id?: string | string[]; floor_id?: string | string[];
    };
    data?: Record<string, unknown>;
    /** 2.95: not when the task completes itself (a counter reset). */
    skip_auto?: boolean;
  } | null;
  quick_complete_defaults?: {
    notes?: string;
    cost?: number;
    duration?: number;
    feedback?: "needed" | "not_needed" | "not_sure";
  } | null;
  trigger_config?: TriggerConfig | null;
  trigger_entity_info?: TriggerEntityInfo | null;
  trigger_entity_infos?: TriggerEntityInfo[] | null;
  /** Battery Fleet: the single aggregate task renders the battery section. */
  battery_fleet_task?: boolean;
  /** LIST payloads carry only the most recent window (payload diet) — the
   *  task detail fetches the full record via `task/history`. */
  history: HistoryEntry[];
  /** Total entries that exist, including those beyond the list window. */
  history_count?: number;
  // Computed
  status: MaintenanceStatus;
  /** True for a one-time task that has been completed (done; never re-arms). */
  is_done?: boolean;
  /** v2.10.0 archive: archived = archived_at != null; reason is manual|auto|object. */
  archived?: boolean;
  archived_at?: string | null;
  archived_reason?: string | null;
  /** #193: this task's own pause (a paused object is on the object). */
  paused?: boolean;
  paused_at?: string | null;
  paused_until?: string | null;
  /** D#321: the tasks whose completion ends this pause, each with the
   *  day its test failed (a failed result set it). */
  paused_for?: Record<string, string> | null;
  days_until_due?: number | null;
  next_due?: string | null;
  /** #189: titles of the calendar events behind next_due (calendar kind). */
  next_event_titles?: string[];
  /** #266: coming due dates (ISO) of a calendar-kind schedule, and of an
   *  interval with a season, an end or the planned anchor, from the engine. */
  upcoming_dates?: string[];
  /** Per-occurrence postpone: the ISO date the current cycle was deferred to. */
  due_override?: string | null;
  trigger_active: boolean;
  /** #228: the trigger's detail attribute's value, while the trigger is active. */
  trigger_detail?: string | null;
  /** The decimals in it (written with a point), for the viewer's number format. */
  trigger_detail_numbers?: string[] | null;
  trigger_current_value?: number | null;
  trigger_current_delta?: number | null;
  trigger_baseline_value?: number | null;
  trigger_entity_state?: string;
  /** A template rule that gives no answer: why (a result that is not true
   *  or false, an error, an entity without a state). Gone with the next
   *  answer. */
  trigger_problem?: string | null;
  times_performed: number;
  /** Net of credits (#200): a negative cost is money back. */
  total_cost: number;
  /** Per completion with the credits left out; null without a completion. */
  average_cost?: number | null;
  average_duration?: number | null;
  // Adaptive scheduling
  adaptive_config?: AdaptiveConfig | null;
  suggested_interval?: number | null;
  interval_confidence?: Confidence | null;
  interval_analysis?: IntervalAnalysis | null;
  // Seasonal scheduling (top-level convenience)
  seasonal_factor?: number | null;
  seasonal_factors?: number[] | null;
  // Sensor-driven predictions (Phase 3)
  degradation_rate?: number | null;
  degradation_trend?: DegradationTrend | null;
  degradation_r_squared?: number | null;
  /** How many prior service cycles the degradation rate learned from
   *  (sawtooth sensors); 0 = current window only. */
  prediction_cycles?: number;
  days_until_threshold?: number | null;
  threshold_prediction_date?: string | null;
  threshold_prediction_confidence?: Confidence | null;
  environmental_factor?: number | null;
  environmental_entity?: string | null;
  environmental_correlation?: number | null;
  sensor_prediction_urgency?: boolean;
  // User assignment
  responsible_user_id?: string | null;
  custom_icon?: string | null;
  nfc_tag_id?: string | null;
  /** Proof of presence: completion only via NFC/QR scan on the thing. */
  require_tag_scan?: boolean;
  /** D#321: completing it asks whether it passed or failed. */
  ask_result?: boolean;
  /** D#321: what a failed result does (null: nothing). */
  on_fail?: OnFail | null;
  /** Number of documents linked to this task (paperclip badge on the row). */
  document_count?: number;
  /** v2.20 (#83): display unit for `reading`-type tasks ("kWh", "m³", ...). */
  reading_unit?: string | null;
  /** #161 phase 2: reading slots ([] = single value with reading_unit). */
  readings?: ReadingSlot[] | null;
  priority?: string | null;
  entity_slug?: string | null;
  // Auto-derived sensor + binary_sensor entity_ids (since 1.0.45)
  sensor_entity_id?: string | null;
  binary_sensor_entity_id?: string | null;
  /** Spare parts consumed by completing this task. */
  consumes_parts?: TaskPartLink[] | null;
  /** Present on an auto-created "buy" reminder: the owning part. */
  part_ref?: { part_id: string } | null;
  /** Task phases (#139): cyclic content rotation on one shared cadence. */
  phases?: Record<string, TaskPhaseDef> | null;
  phase_sequence?: string[] | null;
  phase_cursor?: number;
  /** Backend-resolved phase currently due (null for phase-less tasks). */
  current_phase?: { id: string; name: string; index: number; count: number } | null;
}

/** One phase definition (#139). A set field OVERRIDES the task-level field
 *  for completions performed while this phase is due; unset falls through. */
export interface TaskPhaseDef {
  name: string;
  notes?: string;
  checklist?: string[];
  consumes_parts?: TaskPartLink[];
  required_completion_fields?: string[];
}

/** One entry of a task's `consumes_parts`.
 *
 *  `entry_id` ABSENT = the part belongs to the task's own object. That is what
 *  every link written before #111 looks like and what is still written for own
 *  parts — nothing emits an entry_id for them. PRESENT = the task draws on a
 *  stock pool owned by that other object (three vacuums, one box of dust bags),
 *  and completing the task decrements the other object's stock.
 */
export interface TaskPartLink {
  part_id: string;
  quantity: number;
  entry_id?: string;
}

/** A spare part / consumable on an object (full definition + derived state). */
export interface MaintenancePart {
  id: string;
  name: string;
  mpn?: string;
  gtin?: string | null;
  /** #294: further barcodes this part answers to (another brand, another
   *  pack size); a purchase is found by any of them. */
  alt_gtins?: string[] | null;
  vendor?: string;
  storage_location?: string;
  product_url?: string;
  notes?: string;
  unit?: string;
  cost?: number | null;
  reorder_threshold?: number | null;
  restock_quantity?: number | null;
  /** #98 follow-up: units per bought package (500 for a 500 ml can) —
   *  restock_quantity then counts packages and cost is per package. */
  package_size?: number | null;
  auto_buy_task?: boolean;
  doc_id?: string | null;
  /** #208: what readies a used one again (charge, sharpen, clean, dry,
   *  refill, restore); null/absent = the part is used up. */
  reuse?: string | null;
  /** D#292: days a newly bought one keeps; null/absent = it does not expire. */
  shelf_life_days?: number | null;
  /** D#292: the dated part of the stock, the earliest date first. */
  batches?: Array<{ quantity: number; expires: string; warned?: boolean }>;
  /** D#292: tasks of this object that will find too little of the part
   *  still good on their due date, although there is enough today. */
  short_for?: Array<{ task_id: string; task_name: string; due: string; needed: number; usable: number }>;
  /** #222: when this part counts as spending; null/absent = the household
   *  setting (Settings → General → Spare parts count as spending). */
  cost_mode?: "purchase" | "use" | null;
  /** Tracked on-hand count; null = catalog-only (not tracked). For a
   *  reusable part: the ready ones. */
  stock?: number | null;
  /** #208: used ones of a reusable part waiting to be ready again. */
  restoring?: number;
  /** Derived: tracked stock at/below the reorder threshold. */
  is_low?: boolean;
  /** Derived: product_url or the configured shopping-search link. */
  shopping_url?: string;
  /** #265: a part ordered by e-mail — its lines of an order; null otherwise. */
  order_lines?: string[] | null;
  /** #261: ordered and not here yet (quantity counts packages for a part
   *  bought in packages); null/absent = nothing on order. */
  on_order?: { quantity: number; expected?: string | null; ordered_at?: string; note?: string | null } | null;
}

export interface MaintenanceObjectResponse {
  entry_id: string;
  object: MaintenanceObject;
  tasks: MaintenanceTask[];
  parts?: MaintenancePart[];
}

export interface StatisticsResponse {
  total_objects: number;
  total_tasks: number;
  overdue: number;
  due_soon: number;
  triggered: number;
  total_cost: number;
  budget?: { currency?: string; currency_symbol?: string; currency_decimals?: number } | null;
}

/** A saved filter view: the panel task-list's filter/sort/group state, named
 * and shared across users. Mirrors helpers/saved_views.py. */
export interface SavedViewFilters {
  status: string;
  user_id: string | null;
  /** Only tasks carrying this label (v2.26); null = no label filter. */
  label?: string | null;
  /** Only tasks of this priority (#134): low|normal|high; "" = no filter. */
  priority?: string;
  /** Only objects at this place: "home" or a zone; "" = anywhere. */
  place?: string;
  archived: boolean;
  sort_mode: string;
  group_by: string;
}

export interface SavedView {
  id: string;
  name: string;
  filters: SavedViewFilters;
}

export interface CardConfig {
  type: string;
  title?: string;
  /** #145: how the row's Complete action looks: the labelled button
   *  (also when omitted), or a bare check / open circle (#234). */
  action_style?: "icons" | "buttons";
  show_header?: boolean;
  max_items?: number;
  filter_status?: string[];
  filter_objects?: string[];
  // HA-native entity_ids: pattern (since 1.0.45). When set, only tasks whose
  // sensor or binary_sensor entity_id matches one of these are shown. Combines
  // additively with filter_status / filter_objects.
  entity_ids?: string[];
  // Range filter on task.days_until_due (since 1.7.0). Inclusive on both
  // ends. Used by the dashboard strategy's group_by=due_date buckets:
  //   Today:      min=0, max=0
  //   This Week:  min=1, max=7
  //   This Month: min=8, max=30
  //   Later:      min=31
  //   Overdue:    max=-1
  // Tasks with null/undefined days_until_due (e.g. sensor-triggered without
  // a computed next_due) are excluded when either bound is set.
  filter_due_min_days?: number;
  filter_due_max_days?: number;
  compact?: boolean;
  show_actions?: boolean;
  // #234: the New object / New task buttons on their own. Unset follows
  // show_actions, so a card without completion buttons keeps none.
  show_create?: boolean;
  // Whose turn is it (v2.43): show the task's responsible user on each row.
  // Defaults to ON — with rotations the row is the only place a household
  // sees who is up next. Rows without an assignee simply render nothing.
  show_assignee?: boolean;
  // Labels to limit the card to (v2.44). A task passes when it carries at
  // least one of them — same OR semantics as filter_status / filter_objects.
  filter_labels?: string[];
  // Priorities to limit the card to (#134): low|normal|high. Same OR
  // semantics; a task without an explicit priority counts as "normal".
  filter_priority?: string[];
  // People to limit the card to (#310): HA user ids, and `current_user` for
  // whoever is looking at the card. A task passes when it is meant for at
  // least one of them (its responsible person; with nobody responsible,
  // everyone it is shared with). A task without a person never matches.
  filter_users?: string[];
  // HA area ids to limit the card to (C8). A task passes when its parent
  // OBJECT sits in one of these areas — same OR semantics as filter_objects,
  // and ANDed with every other filter. Objects without an area never match a
  // non-empty list. Empty / unset = no area filtering.
  filter_areas?: string[];
  // Show the task's linked documents (and its documentation link) as chips
  // on the row, so the manual is one tap away. Defaults to ON; rows without
  // a document render nothing extra.
  show_documents?: boolean;
  // Saved-view scope (v2.26): apply a saved view's task-selecting filters
  // (status / user / label) ON TOP of the card's own filters. The view's
  // sort/group dimensions are panel display state and are not applied here.
  // A deleted view id degrades to "no view filter" instead of an empty card.
  view_id?: string;
}

export interface GroupTaskRef {
  entry_id: string;
  task_id: string;
}

export interface MaintenanceGroup {
  name: string;
  description: string;
  task_refs: GroupTaskRef[];
}

export interface BudgetStatus {
  monthly_budget: number;
  monthly_spent: number;
  yearly_budget: number;
  yearly_spent: number;
  alert_threshold_pct: number;
  currency_symbol: string;
  /** Decimal places for every displayed amount (0 = whole numbers). */
  currency_decimals?: number;
}

export interface AdvancedFeatures {
  adaptive: boolean;
  seasonal: boolean;
  environmental: boolean;
  budget: boolean;
  groups: boolean;
  checklists: boolean;
  schedule_time: boolean;
  /** v1.3.0: gates per-task on_complete_action + quick_complete_defaults UI. */
  completion_actions: boolean;
  /** 2026-10: an object's place (an HA zone) and "remind only on site". */
  places: boolean;
}

/** A single point in a recorder statistics time series. */
export interface StatisticsPoint {
  ts: number;       // epoch ms
  val: number;      // mean (threshold) or state (counter)
  min?: number;
  max?: number;
}

/** Cached statistics result for a single entity. */
export interface EntityStatisticsCache {
  entityId: string;
  fetchedAt: number;
  period: "hour" | "day";
  points: StatisticsPoint[];
  /** The points are recorder state history: the window held no long-term
   *  statistics (#141). */
  fromHistory?: boolean;
}

/** Shape of a single row from HA recorder/statistics_during_period response */
export interface HAStatisticsRow {
  start: number;    // epoch ms
  end: number;
  mean?: number | null;
  min?: number | null;
  max?: number | null;
  state?: number | null;
  sum?: number | null;
}

// Flatten task with parent object info for table display
export interface TaskRow {
  entry_id: string;
  task_id: string;
  object_name: string;
  task_name: string;
  type: string;
  schedule_type: string;
  status: string;
  days_until_due: number | null;
  next_due: string | null;
  /** D#203: shown as "done N d ago" when the task has no due date. */
  last_performed?: string | null;
  trigger_active: boolean;
  trigger_detail?: string | null;
  trigger_current_value: number | null;
  trigger_current_delta: number | null;
  trigger_baseline_value?: number | null;
  trigger_config: TriggerConfig | null;
  trigger_entity_info: TriggerEntityInfo | null;
  times_performed: number;
  total_cost: number;
  interval_days: number | null;
  interval_unit?: string | null;
  interval_anchor: "completion" | "planned" | null;
  /** #274: days in one cycle of a calendar kind (its due bar). */
  cycle_days?: number | null;
  is_done: boolean;
  archived: boolean;
  history: HistoryEntry[];
  enabled: boolean;
  /** #150: false = skip locked for this task. */
  allow_skip: boolean;
  /** #173: false = no reminders for this task. */
  notify_enabled: boolean;
  /** #185: per-task notification icon override; null/absent = the type's default. */
  notify_icon?: string | null;
  /** #252: the task's own notification texts; null/absent = the standard ones. */
  notification_texts?: NotificationTexts | null;
  nfc_tag_id: string | null;
  priority: string;
  labels: string[];
  area_id: string | null;
  responsible_user_id: string | null;
  /** "Shared with": with nobody responsible, the task is meant for each (D#110). */
  assignee_pool?: string[] | null;
  group_names: string[];
  /** #189: titles of the calendar events behind next_due (calendar kind). */
  next_event_titles: string[];
  /** The battery-fleet task (its progress label counts batteries to replace). */
  battery_fleet_task?: boolean;
}

// HomeAssistant type (minimal for our needs)
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed: string;
  last_updated: string;
}

/** What a dialog just created, for the panel's "Created: … / Open". */
export interface CreatedRef {
  entryId: string;
  /** A task; without it the object itself. */
  taskId?: string;
  name: string;
}

export interface HomeAssistant {
  connection: {
    // Result defaults to `any` (home-assistant-js-websocket ergonomics):
    // call sites annotate `<T>` where the shape matters.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sendMessagePromise<Result = any>(msg: Record<string, unknown>): Promise<Result>;
    subscribeMessage(
      callback: (msg: unknown) => void,
      subscribeMsg: Record<string, unknown>,
      options?: Record<string, unknown>
    ): Promise<() => void>;
    /** "ready" fires after a reconnect (a Home Assistant restart),
     *  "disconnected" when the socket closed. Optional: test stubs leave
     *  them out. */
    addEventListener?(event: "ready" | "disconnected", callback: () => void): void;
    removeEventListener?(event: "ready" | "disconnected", callback: () => void): void;
  };
  callService(
    domain: string,
    service: string,
    data?: Record<string, unknown>
  ): Promise<void>;
  states: Record<string, HassEntity>;
  areas?: Record<string, { area_id: string; name: string; icon?: string | null }>;
  /** The entity registry's display entries — `platform` names the
   *  integration an entity belongs to. */
  entities?: Record<string, {
    entity_id?: string;
    platform?: string;
    device_id?: string | null;
    area_id?: string | null;
    entity_category?: string | null;
    hidden?: boolean;
  }>;
  /** The device registry's display entries (the beta editor's device suggestions). */
  devices?: Record<string, { id?: string; name?: string | null; name_by_user?: string | null; area_id?: string | null }>;
  /**
   * HA service registry, mirroring the structure exposed to the frontend.
   * Used by the task-dialog action section to drive ha-service-picker
   * (autocomplete) + ha-form (schema-driven data fields).
   */
  services?: Record<string, Record<string, {
    name?: string;
    description?: string;
    target?: Record<string, unknown>;
    fields?: Record<string, {
      name?: string;
      description?: string;
      required?: boolean;
      example?: unknown;
      default?: unknown;
      selector?: Record<string, unknown>;
    }>;
  }>>;
  language: string;
  // date_format/time_format are HA's per-user PROFILE settings ("language" |
  // "system" | "DMY" | "MDY" | "YMD" resp. "language" | "system" | "12" | "24")
  // — issue #97: dates must follow them, not just the UI language.
  // time_zone is the profile's "Time zone": "local" (the browser's, HA's
  // default) or "server" — the zone timestamps are SHOWN in.
  locale?: { language: string; number_format?: string; date_format?: string; time_format?: string; time_zone?: string };
  /** Server config — country (#140) feeds the "language"-default date
   *  format ("en" + AU → en-AU → DD/MM/YYYY); time_zone is HA's own zone,
   *  the one next_due / days_until_due count in (helpers/ha-time).
   *  location_name: the home's name, offered as the title prefix (D#248).
   *  language: Home Assistant's own, the notifications' "auto" (#251). */
  config?: { country?: string | null; time_zone?: string | null; location_name?: string | null; language?: string | null };
  localize(key: string, ...args: unknown[]): string;
  user?: { id: string; name: string; is_admin: boolean; is_owner: boolean };
  /** HA's registered panels; a custom panel carries its module URL under
   *  `config._panel_custom` (the panel card imports ours from there, #174). */
  panels?: Record<string, { url_path?: string; title?: string | null; config?: { _panel_custom?: { name?: string; module_url?: string } } | null }>;
  /** Current access token — used for authenticated `fetch()` to our HTTP
   *  document views (a WebSocket frame can't carry a multipart file upload).
   *  It expires after 30 minutes; `helpers/photo-upload.ts authFetch`
   *  renews it first. */
  auth?: { data?: { access_token?: string }; expired?: boolean; refreshAccessToken?: () => Promise<void> };
}

export interface HAUser {
  id: string;
  name: string;
  /** #169 follow-up: avatar (override or derived), sent to every caller. */
  initials?: string;
  color?: string;
  // Only returned to admin callers of users/list; absent for non-admins.
  is_admin?: boolean;
  is_owner?: boolean;
  /** #293: an account several people use (Settings → Shared devices); the
   *  completion dialog does not offer it as a person. */
  is_shared_device?: boolean;
}
