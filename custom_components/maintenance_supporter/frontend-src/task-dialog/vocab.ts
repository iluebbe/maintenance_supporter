/** The task dialog's vocabulary: the kinds a task, a schedule and a sensor
 *  rule can be, as its dropdowns offer them and its save path tells them
 *  apart. Pinned to the backend by tests/test_frontend_const_parity.py and
 *  tests/test_cross_layer_vocab.py. */

import { t } from "../styles";
import { PART_QTY_RANGE } from "../helpers/setting-ranges";

export const MAINTENANCE_TYPE_KEYS = ["cleaning", "inspection", "replacement", "calibration", "service", "reading", "custom"];
export const SCHEDULE_TYPE_KEYS = ["time_based", "weekdays", "nth_weekday", "day_of_month", "calendar", "sensor_based", "one_time", "manual"];
// The nested calendar kinds — the three date patterns plus, since #187, a HA
// calendar entity (one occurrence per event). Mirrors _CALENDAR_KINDS in
// helpers/schedule.py (tripwire: tests/test_cross_layer_vocab.py).
export const CALENDAR_KINDS = ["weekdays", "nth_weekday", "day_of_month", "calendar"];
// #168: kinds that produce a due DATE and therefore take a time of day
// (mirrors SCHEDULE_TIME_KINDS in config_flow_helpers.py).
export const SCHEDULE_TIME_KINDS = ["time_based", "one_time", ...CALENDAR_KINDS];
export const TRIGGER_TYPE_KEYS = ["threshold", "counter", "state_change", "runtime", "due_date", "idle", "template"];
// "due_date" alone is the one-time task's date field — the trigger type
// carries its own label.
export const triggerTypeLabel = (key: string, L: string): string => t(key === "due_date" ? "trigger_type_due_date" : key === "idle" ? "trigger_type_idle" : key === "template" ? "trigger_type_template" : key, L);
// The type selector additionally offers "compound" (a group of conditions
// joined by AND/OR); its per-condition sub-type is limited to the flat kinds.
export const TRIGGER_TYPE_KEYS_WITH_COMPOUND = [...TRIGGER_TYPE_KEYS, "compound"];
// A template is a rule of its own: the server refuses it as a condition of
// an AND/OR rule, so the condition editor does not offer it.
export const CONDITION_TYPE_KEYS = TRIGGER_TYPE_KEYS.filter((key) => key !== "template");
// Bounds of a consumes_parts quantity (the field's min/max, the same range
// the completion's used_parts accept) — validated on save with a message,
// never silently replaced. One TS source, pinned to Python.
export const CONSUMES_QTY_RANGE = PART_QTY_RANGE;
