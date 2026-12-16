/** What the settings page gets from the server and keeps between draws:
 *  the shapes the view (components/settings-view.ts) and its section
 *  modules share. */

import type { AdvancedFeatures } from "../types";

/** One household member and the notify services they actually resolve to.
 *  Empty `services` means no Companion device is linked, so their reminders
 *  fall back to the household notification service. */
export interface PersonNotifyTarget {
  user_id: string;
  name: string;
  services: string[];
}

/* Settings response shape from WS maintenance_supporter/settings */
export interface SettingsResponse {
  features: AdvancedFeatures;
  admin_panel_user_ids?: string[];
  /** #233 follow-up: accounts several people use (a kitchen tablet). */
  shared_device_user_ids?: string[];
  /** #169 follow-up: per-member avatar overrides. */
  member_display?: Record<string, { initials?: string; color?: string }>;
  operator_write_enabled?: boolean;
  objects_table_columns?: string[];
  /** v2.21: template-gallery curation — hidden template ids. */
  disabled_template_ids?: string[];
  /** v2.93: home profile dwelling type — auto | house | apartment. */
  home_type?: string;
  home_region?: string;
  general: {
    default_warning_days: number;
    notifications_enabled: boolean;
    notify_service: string;
    // Shared pickable-target list computed server-side (build_notify_targets),
    // so the picker matches the options-flow dropdown exactly. Optional for
    // backward-compat with an older backend that didn't send it.
    notify_targets?: string[];
    /** v2.67: todo.* entity the buy-task shopping sync mirrors into ("" = off). */
    shopping_list_entity?: string;
    /** #231: the to-do lists every task without its own is mirrored into. */
    mirror_todo_default_entities?: string[];
    /** #273: user id → that person's own to-do list. */
    todo_person_lists?: Record<string, string>;
    panel_enabled: boolean;
    panel_title: string;
    /** 2.94: the sidebar title an empty field means (server language). */
    panel_title_default?: string;
    /** Opt-in copy of the shipped Assist sentences into the config dir. */
    install_assist_sentences?: boolean;
    /** #146: household "low" floors (percent) for discovery + battery fleet. */
    default_consumable_threshold?: number;
    battery_low_percent?: number;
    /** #180: a low battery counts as replaced only once its level is above this. */
    battery_recovered_percent?: number;
    battery_low_delay_minutes?: number;
    battery_auto_record_recovery?: boolean;
    /** D#182: shopping-search URL with {q} ("" = automatic) + the automatic value in effect. */
    part_search_url_template?: string;
    part_search_url_default?: string;
    /** D#162 follow-up: per-type lifetime overrides + the computed catalog. */
    battery_lifetime_months?: Record<string, number>;
    battery_lifetimes?: {
      type: string;
      months: number;
      source: "override" | "table" | "default";
      default_months: number;
      override_months: number | null;
      /** What the fleet learned for this type, per device model (never applied type-wide). */
      learned_models: { model: string; model_key: string; months: number; samples: number }[];
      in_fleet: boolean;
    }[];
    /** Computed: what Battery Notes reports (null when not installed). */
    battery_notes?: {
      default: number;
      devices: number;
      overrides: { name: string; device_id: string | null; threshold: number }[];
      more: number;
    } | null;
    /** #145: how task rows show Complete / Skip. */
    row_action_style?: "buttons_compact" | "buttons";
    /** #170: reference numbers in front of names in every list. */
    ref_numbers_in_lists?: boolean;
  };
  notifications: {
    due_soon_enabled: boolean;
    due_soon_interval_hours: number;
    overdue_enabled: boolean;
    overdue_interval_hours: number;
    triggered_enabled: boolean;
    triggered_interval_hours: number;
    quiet_hours_enabled: boolean;
    quiet_hours_start: string;
    quiet_hours_end: string;
    /** D#277: other quiet hours on the days picked as the weekend (0 = Monday). */
    quiet_hours_weekend_enabled?: boolean;
    quiet_hours_weekend_start?: string;
    quiet_hours_weekend_end?: string;
    quiet_hours_weekend_days?: number[];
    max_per_day: number;
    bundling_enabled: boolean;
    /** After a reminder's button, the next task's reminder at once. */
    walk_enabled?: boolean;
    bundle_threshold: number;
    reminder_lead_days: number[];
    scope_view_id: string;
    /** #165: your own notification rule — event-only delivery + extra-data template. */
    event_only?: boolean;
    /** #173 follow-up: completion notifications — off | automatic | all. */
    completed?: string;
    /** D#298: who else hears of a completion — household | others | everyone. */
    completed_people?: string;
    extra_data?: string;
    /** #44: default | object_name | task_name — was only in the Configure dialog. */
    title_style?: string;
    /** D#248: in front of every title, any style ("" = none). */
    title_prefix?: string;
    /** #251: "auto" (Home Assistant's) or a notification table language. */
    language?: string;
  };
  actions: {
    complete_enabled: boolean;
    skip_enabled: boolean;
    snooze_enabled: boolean;
    snooze_duration_hours: number;
    weekly_digest_enabled: boolean;
    warranty_reminder_enabled: boolean;
    warranty_reminder_days: number;
  };
  budget: {
    monthly: number;
    yearly: number;
    alerts_enabled: boolean;
    alert_threshold_pct: number;
    currency: string;
    currency_symbol: string;
    /** Decimal places for every displayed amount (0 = whole numbers). */
    currency_decimals?: number;
    /** #104: spare parts count when bought ("purchase") or used ("use"). */
    parts_cost_mode?: string;
  };
  // v2.10.0 archive automation (panel-managed). Optional for forward-compat
  // with a backend that predates the feature.
  archive?: {
    oneoff_days: number;
    delete_archived_oneoff_days: number;
  };
  vacation: {
    enabled: boolean;
    start: string | null;
    end: string | null;
    buffer_days: number;
    exempt_task_ids: string[];
    is_active: boolean;
    window_end: string | null;
  };
}

export interface VacationPreviewRow {
  task_id: string;
  entry_id: string;
  object_name: string;
  task_name: string;
  kind: "time_based" | "sensor_based";
  confidence: "deterministic" | "estimated" | "unpredictable";
  events: Array<{ date: string; status: "due_soon" | "overdue" | "triggered_est" }>;
  will_suppress: boolean;
  /** Everything the row says happens before the first day away. */
  before_departure?: boolean;
  /** The task's own skip rule (#150); absent on older backends = allowed. */
  allow_skip?: boolean;
}

/** One object in the pickers of the QR batch and the export: its tasks
 *  counted, and those among them with quick-complete defaults (#192). */
export interface ObjectRow {
  entry_id: string;
  name: string;
  task_count: number;
  quick_count: number;
}

/** One generated QR code of the print batch. */
export interface QrCode {
  entry_id: string;
  task_id: string;
  object_name: string;
  task_name: string;
  action: string;
  svg: string;
}

/** One task in the list of those a vacation leaves alone. */
export interface VacationTask {
  entry_id: string;
  object_name: string;
  task_id: string;
  task_name: string;
}

/** One template of the gallery, as the templates read lists it. */
export interface TemplateRow {
  id: string;
  name: string;
  category: string;
  disabled?: boolean;
}
