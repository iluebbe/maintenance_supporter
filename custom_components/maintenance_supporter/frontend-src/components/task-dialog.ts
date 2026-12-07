/** Dialog for creating/editing a maintenance task. */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { AdaptiveConfig, HomeAssistant, MaintenanceTask, NotificationTextKind, NotificationTexts, ReadingSlot, TaskPartLink, TriggerConfig, HAUser } from "../types";
import { countText, ellipsize, formatDate, formatHold, formatNumber, formatUnit, formStyles, nativeFieldStyles, t, weekdayName, monthName, langOf, withUnit } from "../styles";
import { UserService } from "../user-service";
import { partLinkKey } from "../helpers/shared-parts";
import { MAX_READING_SLOTS, cleanReadingSlots, duplicateReadingSlotIds, newReadingSlotId } from "../helpers/reading-slots";
import {
  ENVIRONMENTAL_PICKER_DOMAINS,
  TRIGGER_PICKER_DOMAINS,
} from "../helpers/trigger-domains";

import { runWs } from "../helpers/ws-run";
import {
  EWA_ALPHA_RANGE,
  PART_QTY_RANGE,
  SCHEDULE_OFFSET_MAX_DAYS,
  TRIGGER_DAYS_BEFORE_RANGE,
  TRIGGER_IDLE_DAYS_RANGE,
  COMPLETE_WHEN_FOR_MINUTES_RANGE,
  TRIGGER_FOR_MINUTES_RANGE,
  TRIGGER_TARGET_CHANGES_RANGE,
  WARNING_DAYS_RANGE,
} from "../helpers/setting-ranges";
import { parseDurationMinutes } from "../helpers/duration";
import { quickCompleteOn } from "../helpers/quick-complete";
import { canHoldUntilDone, isStateLatch } from "../helpers/completes-itself";
import type { TriggerType } from "../types";
import { REQUIRED_COMPLETION_KEYS, REQUIRED_COMPLETION_LABELS } from "./required-completion-labels";
import "./ms-textfield";
import { defaultNotifyIcon } from "../helpers/notify-icons";
import { NOTIFICATION_TEXT_KINDS, NOTIFICATION_TEXT_PLACEHOLDERS, NOTIFY_TEXT_KIND_HINTS, cleanNotificationTexts, ownTextKinds } from "../helpers/notification-texts";
import { BY_WEEKDAY, cleanWeekdays, restLine, toggleWeekdayOwner, type WeekdayAssignees } from "../helpers/rotation-turns";
import { weekdayChips } from "../helpers/weekday-chips";
import { compoundLogic, entityName, primaryTriggerEntity, triggerEntityIds, triggerUnit } from "../helpers/trigger-entities";
import { applyTypeFields, emptyTypeFields, typeFieldsFromConfig, type TriggerTypeFields } from "../helpers/trigger-fields";
import { ROTATION_STRATEGIES, TASK_PRIORITIES } from "../helpers/task-choices";
import { MAX_MIRROR_TODO_LISTS, mirrorChoice, mirrorTargets, ownTodoLists, type MirrorMode } from "../helpers/mirror-lists";
import {
  buildRuleRows,
  deviceEntityFacts,
  ruleChoices,
  suggestionsFor,
  type RuleChoice,
  type RuleDraft,
  type RuleRowId,
  type RuleSuggestion,
} from "../helpers/task-rules";
import { rulesStyles } from "./task-rules-styles";
import "./ms-date-field";
import "./ms-cost-input";
import { collapsible } from "../helpers/collapsible";
import { notice } from "../helpers/notice";
import { selectField, selectIsHa } from "../helpers/select-field";
import { checkField } from "../helpers/check-field";
import { typed } from "../helpers/typed-value";

/** mdi:delete-outline and mdi:close for the beta editor's icon buttons. */
const DELETE_PATH = "M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z";
const CLOSE_PATH = "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";
const BACK_PATH = "M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z";

/** A template's task as the start screen offers it (maintenance_supporter/templates). */
interface TemplateTaskChoice {
  template: string;
  name: string;
  type: string;
  schedule_type: string;
  interval_days: number | null;
  warning_days: number | null;
}

const MAINTENANCE_TYPE_KEYS = ["cleaning", "inspection", "replacement", "calibration", "service", "reading", "custom"];
const SCHEDULE_TYPE_KEYS = ["time_based", "weekdays", "nth_weekday", "day_of_month", "calendar", "sensor_based", "one_time", "manual"];
// The nested calendar kinds — the three date patterns plus, since #187, a HA
// calendar entity (one occurrence per event). Mirrors _CALENDAR_KINDS in
// helpers/schedule.py (tripwire: tests/test_cross_layer_vocab.py).
const CALENDAR_KINDS = ["weekdays", "nth_weekday", "day_of_month", "calendar"];
// #168: kinds that produce a due DATE and therefore take a time of day
// (mirrors SCHEDULE_TIME_KINDS in config_flow_helpers.py).
const SCHEDULE_TIME_KINDS = ["time_based", "one_time", ...CALENDAR_KINDS];
const TRIGGER_TYPE_KEYS = ["threshold", "counter", "state_change", "runtime", "due_date", "idle"];
// "due_date" alone is the one-time task's date field — the trigger type
// carries its own label.
const triggerTypeLabel = (key: string, L: string): string => t(key === "due_date" ? "trigger_type_due_date" : key === "idle" ? "trigger_type_idle" : key, L);
// The type selector additionally offers "compound" (a group of conditions
// joined by AND/OR); its per-condition sub-type is limited to the flat kinds.
const TRIGGER_TYPE_KEYS_WITH_COMPOUND = [...TRIGGER_TYPE_KEYS, "compound"];
// Backend defaults for the adaptive tuning fields (ewa_alpha / min / max days).
const ADAPTIVE_DEFAULTS = { alpha: "0.3", min: "7", max: "365" } as const;
/** The adaptive fields as one comparable value (save only what changed). */
function adaptiveSnapshot(...fields: [boolean, string, string, string, boolean, boolean]): string {
  return JSON.stringify(fields);
}
/** A task without adaptive tuning: off, the defaults, seasonal and the
 *  sensor prediction on. */
const ADAPTIVE_UNSET = adaptiveSnapshot(false, ADAPTIVE_DEFAULTS.alpha, ADAPTIVE_DEFAULTS.min, ADAPTIVE_DEFAULTS.max, true, true);
// Bounds of a consumes_parts quantity (the field's min/max, the same range
// the completion's used_parts accept) — validated on save with a message,
// never silently replaced. One TS source, pinned to Python.
const CONSUMES_QTY_RANGE = PART_QTY_RANGE;

/** One condition of a compound trigger — a flat trigger the user edits inline.
 *  String-typed like the top-level fields (form inputs); coerced on save. */
interface CompoundConditionDraft extends TriggerTypeFields {
  entityIds: string; // comma-separated raw input
  /** Original keys this editor has no fields for (attribute, baseline, ...).
   *  Spread back on save so a compound roundtrip never drops them (#103 class). */
  carry: Partial<TriggerConfig>;
}

function emptyCondition(): CompoundConditionDraft {
  return { entityIds: "", ...emptyTypeFields(), carry: {} };
}

/** Keys the compound editor owns via its own form fields — everything else
 *  travels through `carry` untouched. */
const MANAGED_CONDITION_KEYS = new Set([
  "entity_id", "entity_ids", "type", "attribute",
  "trigger_above", "trigger_below", "trigger_equals", "trigger_not_equals", "trigger_for_minutes",
  "trigger_target_value", "trigger_delta_mode",
  "trigger_from_state", "trigger_to_state", "trigger_target_changes",
  "trigger_runtime_hours", "trigger_on_states",
  "trigger_days_before",
  // D#275: the idle rule's quiet days and what counts as quiet.
  "trigger_idle_days", "trigger_idle_mode",
]);

// The shared per-type fields live in helpers/trigger-fields (the beta
// editor's rule row reads them too); re-exported for the tests.
export { applyTypeFields, typeFieldsFromConfig };
export type { TriggerTypeFields };

/** Map a persisted compound condition (storage shape) to an editable draft. */
function conditionToDraft(c: TriggerConfig): CompoundConditionDraft {
  const ids = triggerEntityIds(c);
  return {
    entityIds: ids.join(", "),
    ...typeFieldsFromConfig(c),
    carry: Object.fromEntries(
      Object.entries(c).filter(([k]) => !MANAGED_CONDITION_KEYS.has(k) && !k.startsWith("_")),
    ) as Partial<TriggerConfig>,
  };
}

/** Build the persisted condition (storage shape) from an editable draft.
 *  Returns null when the condition has no entity (skip it). */
function draftToCondition(d: CompoundConditionDraft): TriggerConfig | null {
  const ids = d.entityIds.split(",").map((s) => s.trim()).filter(Boolean);
  if (ids.length === 0) return null;
  const c: TriggerConfig = { ...(d.carry || {}), entity_id: ids[0], entity_ids: ids, type: d.type };
  applyTypeFields(c, d);
  return c;
}

/** Short localized weekday names (0=Mon … 6=Sun) — uses the shared weekdayName (DRY). */
function weekdayNames(lang?: string): string[] {
  return Array.from({ length: 7 }, (_, i) => weekdayName(i, lang, "short"));
}

/** Short localized month names, indexed 0=Jan … 11=Dec. */
function monthNames(lang?: string): string[] {
  return Array.from({ length: 12 }, (_, i) => monthName(i, lang, "short"));
}

/** #228: an attribute's value as a short preview for the Show-with-the-task
 *  choices ("Trulicity: 3 left"); the server formats the real detail. */
function attributePreview(value: unknown): string {
  const text = Array.isArray(value)
    ? value.filter((v) => v !== null && v !== undefined && v !== "").join(", ")
    : value !== null && typeof value === "object" ? "" : value === undefined || value === null ? "" : String(value);
  return ellipsize(text);
}

/** What the dialog reads of an object: its name and its spare parts. */
interface PartsOwner {
  entry_id: string;
  object?: { name?: string; mirror_todo_entities?: string[] };
  parts?: Array<{ id: string; name: string; unit?: string }>;
}

export class MaintenanceTaskDialog extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ type: Boolean, attribute: "checklists-enabled" }) public checklistsEnabled = false;
  @property({ type: Boolean, attribute: "schedule-time-enabled" }) public scheduleTimeEnabled = false;
  @property({ type: Boolean, attribute: "completion-actions-enabled" }) public completionActionsEnabled = false;
  /** Advanced features (Settings → Advanced Features): the dialog offers what
   *  the panel then shows — with Adaptive off it let you switch adaptive
   *  scheduling on while the feedback question and every result stayed
   *  hidden (audit 2026-09-28). What a task already has stays visible. */
  @property({ type: Boolean, attribute: "adaptive-feature" }) public adaptiveFeature = false;
  @property({ type: Boolean, attribute: "seasonal-feature" }) public seasonalFeature = false;
  @property({ type: Boolean, attribute: "environmental-feature" }) public environmentalFeature = false;
  @property({ type: Number, attribute: "default-warning-days" }) public defaultWarningDays = 7;
  /** #231: the household's default to-do lists (Settings → General): with
   *  some set, the mirror field asks default / other lists / none. */
  @property({ attribute: false }) public mirrorTodoDefault: string[] = [];
  /** #273: user id → that person's own to-do list (Settings → General). */
  @property({ attribute: false }) public todoPersonLists: Record<string, string> = {};
  /** 2026-10 beta (advanced_beta_editor_visible): the dialog as rule rows
   *  with a sidebar, like the HA 2026.11 automation editor, and a start
   *  screen for a new task. The sections, state and save are the same. */
  @property({ type: Boolean, attribute: "beta-editor" }) public betaEditor = false;
  /** Beta: the row whose section the sidebar shows; "add" = the rule picker. */
  @state() private _ruleSel: RuleRowId | "add" | null = null;
  @state() private _addTab: "type" | "device" = "type";
  /** Beta, a new task: the start screen, a template's task or a task to
   *  copy is picked first, then the rules. */
  @state() private _betaStep: "choose" | "template" | "copy" | "form" = "form";
  @state() private _chooserFilter = "";
  @state() private _templateChoices: TemplateTaskChoice[] | null = null;
  @state() private _copyChoices: Array<{ entryId: string; objectName: string; task: MaintenanceTask }> | null = null;
  /** Beta: the object's device (or area) whose entities suggest rules. */
  @state() private _objectDevice: { entryId: string; deviceId: string | null; areaId: string | null } | null = null;
  /** #273: the object's to-do lists for its tasks, read with its parts. */
  @state() private _objectMirror: { entryId: string; lists: string[] } | null = null;
  /** The object's spare parts — offered as "consumes parts" checkboxes. */
  @state() private parts: Array<{ id: string; name: string; unit?: string }> = [];
  /** #111: OTHER objects that own spare parts, so a task can draw on a shared
   *  pool (three vacuums, one box of dust bags). Grouped by owner in the UI —
   *  which pool a link means must never be a guess. */
  @state() private _foreignOwners: Array<{
    entry_id: string;
    name: string;
    parts: Array<{ id: string; name: string; unit?: string }>;
  }> = [];
  @state() private _open = false;
  // #129: flips the trigger entity pickers back to comma text fields when the
  // HA picker fails to lay out in this mount context (see _probeEntityPickers).
  @state() private _entityPickerFallback = false;
  private _pickerProbeTimer: ReturnType<typeof setTimeout> | undefined;
  private _pickerProbeStrikes = 0;
  @state() private _loading = false;
  @state() private _error = "";
  /** The task saved but a Store-managed sub-save (environmental entity,
   *  adaptive tuning) was rejected — shown without closing the dialog. */
  @state() private _warning = "";
  @state() private _entryId = "";
  @state() private _taskId: string | null = null; // null = create
  /** #235: tasks edited one after another (the problem sensors just
   *  adopted). Save opens the next one, Skip moves on without saving, Cancel
   *  ends the series; empty outside a series. */
  @state() private _series: Array<{ entryId: string; task: MaintenanceTask }> = [];
  @state() private _seriesIndex = 0;
  /** #181: the battery fleet task takes its quantities from Battery Notes per
   *  device — the parts picker is hidden for it (links there would be ignored). */
  @state() private _isFleetTask = false;
  // When openCreate is called without an entry_id and a list of objects is supplied,
  // the dialog renders an Object selector dropdown so the user can pick the parent.
  @state() private _objectChoices: Array<{ entry_id: string; name: string }> = [];

  // Task fields
  @state() private _name = "";
  @state() private _type = "custom";
  @state() private _scheduleType = "time_based";
  @state() private _intervalDays = "30";
  @state() private _intervalUnit = "days";
  @state() private _dueDate = "";
  /** A one-time task that also has a sensor rule reads as sensor-based. Its
   *  date stays with it (review 2026-12-06, H8): shown in the schedule
   *  section, sent back on save, gone once it is removed there. */
  @state() private _keepsDate = false;
  @state() private _warningDays = "7";
  @state() private _earliestCompletionDays = "";
  @state() private _intervalAnchor: "completion" | "planned" = "completion";
  // Calendar kinds (Phase 4): weekdays (0=Mon…6=Sun), nth_weekday, day_of_month
  @state() private _weekdays: number[] = [];
  @state() private _nth = "1";          // "1".."5" or "-1" (last)
  @state() private _nthWeekday = "5";   // Saturday
  @state() private _domDay = "1";
  // (#83) end-of-month options: last day / business-day rollback / ±N offset.
  @state() private _domLastDay = false;
  @state() private _domBusiness = false;
  @state() private _calOffset = "0";
  // Months an nth_weekday / day_of_month pattern is restricted to (the
  // yearly template tasks: "the 1st of September"). Dropped on every save
  // before this field existed, so an edit made them monthly (bug audit
  // 2026-10-16). _hadCalMonths: the loaded task had a restriction, so an
  // emptied selection is sent as [] (the backend keeps an omitted one).
  @state() private _calMonths: number[] = [];
  private _hadCalMonths = false;
  // #187: the HA calendar entity whose events are the occurrences ("calendar" kind).
  @state() private _calendarEntity = "";
  // Recurrence extras (apply to interval + calendar kinds): a seasonal active
  // window and a finite-series end condition.
  @state() private _seasonMonths: number[] = [];
  @state() private _endsMode: "never" | "count" | "until" = "never";
  @state() private _endsCount = "";
  @state() private _endsUntil = "";
  // #83: live "next dates" preview — dates come from the BACKEND engine via
  // schedule/preview (never a frontend reimplementation; the #103 lesson).
  @state() private _schedulePreview: string[] = [];
  @state() private _schedulePreviewEnded = false;
  private _previewTimer: ReturnType<typeof setTimeout> | undefined;
  private _previewSeq = 0;
  @state() private _notes = "";
  @state() private _documentationUrl = "";
  @state() private _customIcon = "";
  /** #185: mdi icon for this task's push notifications ("" = type default). */
  @state() private _notifyIcon = "";
  /** #252: the task's own notification texts, as typed (cleaned on save). */
  @state() private _notifyTexts: NotificationTexts = {};
  /** Their section opens on a task that has one, decided once per open like
   *  the Details (bug audit 2026-11-08, E8-3). */
  @state() private _notifyTextsOpen = false;
  @state() private _priority = "normal";
  @state() private _labels = "";
  /** #216: the Details disclosure opens on a task that has any of its fields
   *  set — decided once per open, so clearing the last one while typing
   *  does not fold it away under the cursor. */
  @state() private _detailsOpen = false;
  /** D#183: external todo.* lists the task is mirrored into while due. */
  @state() private _mirrorTodoEntities: string[] = [];
  /** #231: the default lists, the task's own (the picker), or none. */
  @state() private _mirrorTodoMode: MirrorMode = "default";
  // D#229: the entity (and its state) whose change completes the due task.
  @state() private _completeWhenEntity = "";
  @state() private _completeWhenState = "";
  /** D#240: also when not due; the minutes the state must hold ("" = none). */
  @state() private _completeWhenAnyTime = false;
  @state() private _completeWhenFor = "";
  @state() private _enabled = true;

  // Trigger fields
  @state() private _triggerEntityId = "";
  @state() private _triggerEntityIds: string[] = [];
  @state() private _triggerEntityLogic: "any" | "all" = "any";
  @state() private _triggerAttribute = "";
  @state() private _triggerType: TriggerType = "threshold";
  @state() private _triggerAbove = "";
  @state() private _triggerBelow = "";
  @state() private _triggerEquals = "";
  @state() private _triggerNotEquals = "";
  @state() private _triggerForMinutes = "0";
  /** Trigger vs. safety interval: "any" = whichever first (default), "all" = both required. */
  @state() private _triggerCombinator: "any" | "all" = "any";
  @state() private _triggerTargetValue = "";
  @state() private _triggerDeltaMode = false;
  @state() private _triggerBaselineValue = "";
  // The LIVE counting anchor from the read-model (Store baseline — moves on
  // completion). Display-only: adopted delta tasks have no config baseline,
  // so without this the edit dialog would show an empty start-value field
  // even though counting is anchored at e.g. 27,000 km.
  @state() private _liveBaselineValue: number | null = null;
  @state() private _autoCompleteOnRecovery = false;
  // D#229: a single-shot state change stays triggered until the task is done.
  @state() private _holdUntilDone = false;
  @state() private _triggerFromState = "";
  @state() private _triggerToState = "";
  @state() private _triggerTargetChanges = "";
  @state() private _triggerRuntimeHours = "";
  @state() private _triggerDaysBefore = "0";
  /** D#275: the idle rule's quiet days and what counts as quiet. */
  @state() private _triggerIdleDays = "7";
  @state() private _triggerIdleMode: "no_change" | "unavailable" = "no_change";
  @state() private _triggerRuntimeMaxSession = "";
  // Comma-separated "running" states for the runtime trigger (#103) —
  // empty = the backend default ["on"]. Must roundtrip on edit: adopted
  // tasks ship e.g. ["mowing"], and dropping it on save silently stops
  // the accumulation.
  @state() private _triggerOnStates = "";
  /** #228: an attribute of the watched entity shown with the task while the
   *  trigger is active ("" = none). */
  @state() private _triggerDetailAttribute = "";
  // Compound trigger (type === "compound"): a list of conditions + AND/OR logic
  @state() private _compoundLogic: "AND" | "OR" = "AND";
  @state() private _compoundConditions: CompoundConditionDraft[] = [];

  // Entity attribute introspection
  @state() private _suggestedAttributes: string[] = [];
  @state() private _availableAttributes: Array<{ name: string; value: unknown; numeric: boolean }> = [];
  @state() private _entityDomain = "";

  // NFC
  @state() private _lastPerformed = "";
  @state() private _nfcTagId = "";
  @state() private _requireTagScan = false;
  @state() private _allowSkip = true;
  @state() private _notifyEnabled = true;
  // v2.20 (#83): unit for `reading`-type tasks ("kWh", "m³", ...)
  @state() private _readingUnit = "";
  // #161 phase 2: named reading slots — several values per completion.
  @state() private _readings: ReadingSlot[] = [];
  /** The picked links, keyed by `partLinkKey` — the (entry_id, part_id) pair,
   *  since the same part id can exist on two objects (battery fleet). */
  @state() private _consumesParts: Record<string, TaskPartLink> = {};
  /** The shared-pool section opens on a task that draws on one, decided
   *  once per open: unticking the last shared part folded the section
   *  shut under the cursor (bug audit 2026-11-08, E8-3). */
  @state() private _sharedPoolsOpen = false;
  /** The TYPED quantity per picked part (same key), parsed on save. The
   *  field wrote back a parsed number on every keystroke — clearing "2" to
   *  type "3" snapped to "1" first, giving "13" (bug audit 2026-09-26 #2;
   *  the complete dialog's `_usedQtyText` got the same fix). */
  @state() private _consumesQtyText: Record<string, string> = {};
  @state() private _partsLoadFailed = false;
  @state() private _availableTags: Array<{id: string; name: string}> = [];

  // User assignment
  @state() private _responsibleUserId: string | null = null;
  // What an edit loaded for the two LIVE fields other surfaces change while
  // the dialog is open — a completion (NFC, voice, another user) moves the
  // anchor and rotates the assignee. Sent back only when edited here, else
  // Save rolled that completion back (bug audit 2026-09-26).
  private _loadedLastPerformed = "";
  private _loadedResponsibleUserId: string | null = null;
  @state() private _assigneePool: string[] = [];
  @state() private _rotationStrategy = "";
  /** D#284: by_weekday's person per weekday (0 = Monday; null = anyone). */
  @state() private _weekdayAssignees: WeekdayAssignees = [null, null, null, null, null, null, null];
  @state() private _availableUsers: HAUser[] = [];

  // Checklist (newline-separated steps, one per line)
  @state() private _checklistText = "";
  // Task phases (#139): editable defs + the cycle order. The v1 editor keeps
  // each phase to name + checklist + at most ONE own-object part (the mower
  // "14 new blades" case); richer per-phase config exists at the WS level.
  // `carry` holds def fields the editor has no form for (notes, future
  // keys) and `extraParts` any links beyond the first — both re-merged on
  // save so a no-op edit never wipes them (#106 pattern; same passthrough
  // idea as trigger_config's carry). Required completion fields are a real
  // form now (#139 follow-up): `reqOverride` distinguishes "inherit the
  // task's list" (off) from an explicit per-phase list — including the
  // meaningful EMPTY override "this phase demands nothing".
  @state() private _phaseDefs: Array<{
    id: string; name: string; checklistText: string; partId: string; partQty: string;
    reqOverride: boolean; reqFields: string[];
    extraParts: TaskPartLink[]; carry: Record<string, unknown>;
  }> = [];
  @state() private _phaseSeq: string[] = [];
  /** Details this task demands on completion — enforced by the backend on
   *  every surface, so a button press or voice command cannot bypass it. */
  @state() private _requiredCompletion: string[] = [];

  // Schedule time (HH:MM, advanced feature)
  @state() private _scheduleTime = "";
  // The picker only shows once this is ticked (#168 follow-up) — most tasks
  // are due "on the day", so the form stays lean. Unticking clears the time.
  @state() private _scheduleTimeOn = false;

  // v1.3.0: on_complete_action (gated by completionActionsEnabled)
  // v1.3.1: _actionData is the parsed object (was: _actionDataJson string)
  // so ha-form can drive the data fields when the service schema is known.
  @state() private _actionService = "";
  @state() private _actionTargetEntity = "";
  /** The stored target as it came, and the entity the field started with.
   *  The field edits one entity, but the API and imports accept several
   *  entities, devices, areas, labels and floors — rebuilding the target
   *  from the field dropped them on every save, a rename included (audit
   *  2026-09-28). An untouched field sends the stored target back verbatim. */
  private _actionTargetStored: Record<string, unknown> | null = null;
  private _actionTargetInitial = "";
  /** 2.95: not when the task completes itself (a reset wired by discovery). */
  @state() private _actionSkipAuto = false;
  /** 2.95: the task already has an action (suggested setups wire counter
   *  resets without the feature toggle) — its section shows regardless, so
   *  what runs on completion stays visible and removable. */
  @state() private _actionPresent = false;
  @state() private _actionData: Record<string, unknown> = {};
  @state() private _actionDataJsonFallback = "";
  @state() private _actionTesting = false;
  @state() private _actionTestResult: "" | "ok" | "error" = "";
  @state() private _actionTestError = "";

  // #233: Quick complete (the switch) and its prefill (quick_complete_defaults)
  @state() private _quickOn = false;
  @state() private _qcNotes = "";
  @state() private _qcCost = "";
  @state() private _qcDuration = "";
  @state() private _qcFeedback: "" | "needed" | "not_needed" | "not_sure" = "";
  /** The prefill section opens on a task that has one (once per open). */
  @state() private _qcValuesOpen = false;

  // Environmental entity (adaptive_config)
  @state() private _environmentalEntity = "";
  @state() private _environmentalAttribute = "";
  private _environmentalInitial = ""; // for change detection on save
  private _environmentalAttributeInitial = "";
  // Adaptive tuning (parity with the options flow's adaptive step) — Store-
  // managed like the environmental binding, saved through task/set_adaptive.
  @state() private _adaptiveEnabled = false;
  /** Its section opens on a task that has adaptive scheduling on (once per
   *  open): switching it off in there closed the section (E8-3). */
  @state() private _adaptiveOpen = false;
  @state() private _adaptiveAlpha: string = ADAPTIVE_DEFAULTS.alpha;
  @state() private _adaptiveMin: string = ADAPTIVE_DEFAULTS.min;
  @state() private _adaptiveMax: string = ADAPTIVE_DEFAULTS.max;
  @state() private _adaptiveSeasonal = true;
  @state() private _adaptivePrediction = true;
  private _adaptiveInitial = "";
  /** The task had adaptive scheduling on when the dialog opened — its
   *  section stays reachable even with the Adaptive feature off. */
  private _adaptiveWasEnabled = false;
  /** The phases section opens on a task that has phases (once per open):
   *  removing the last one closed it, the Add button with it (E8-3). */
  @state() private _phasesOpen = false;

  private _adaptiveSnapshot(): string {
    return adaptiveSnapshot(
      this._adaptiveEnabled, this._adaptiveAlpha, this._adaptiveMin,
      this._adaptiveMax, this._adaptiveSeasonal, this._adaptivePrediction,
    );
  }
  private _userService: UserService | null = null;

  private get _lang(): string {
    return langOf(this.hass);
  }

  public async openCreate(
    entryId: string,
    objects?: Array<{ entry_id: string; object: { name: string; archived?: boolean; archived_at?: string | null } }>,
  ): Promise<void> {
    this._series = [];
    this._entryId = entryId;
    this._taskId = null;
    this._isFleetTask = false;
    this._error = "";
    this._warning = "";
    // If no entryId is preset but caller passed objects, expose them as a dropdown.
    // Sort alphabetically by name so the user doesn't have to scan for a target
    // object in creation order (#40). First object after sort becomes the
    // default selection so save can work without forced UI.
    // An archived object gets no new tasks (the backend refuses them): it
    // was offered, first in the list when its name sorted first (bug audit
    // 2026-10-16).
    const live = (objects || []).filter((o) => !o.object.archived && !o.object.archived_at);
    if (!entryId && live.length > 0) {
      this._objectChoices = live
        .map(o => ({ entry_id: o.entry_id, name: o.object.name }))
        .sort((a, b) => a.name.localeCompare(b.name));
      this._entryId = this._objectChoices[0].entry_id;
    } else {
      this._objectChoices = [];
    }
    this._resetFields();
    // The dialog lives as long as the panel: a list read for an earlier new
    // task lacked the tasks made since, copied a task as it was before its
    // last edit, and a failed read stayed empty (bug audit 2026-11-08, E8-4).
    this._templateChoices = null;
    this._copyChoices = null;
    this._betaStep = this.betaEditor ? "choose" : "form";
    this._ruleSel = "task";
    this._addTab = "type";
    this._chooserFilter = "";
    await Promise.all([this._loadUsers(), this._loadTags(), this._loadParts(), this._loadForeignPools()]);
    this._open = true;
  }

  public async openEdit(entryId: string, task: MaintenanceTask): Promise<void> {
    this._series = [];
    await this._edit(entryId, task);
  }

  /** #235: edit `items` one after another. The toast after adopting problem
   *  sensors opened only the first of the tasks it had just created. */
  public async openEditSeries(items: Array<{ entryId: string; task: MaintenanceTask }>): Promise<void> {
    if (items.length === 0) return;
    this._series = items;
    await this._editSeriesItem(0);
  }

  private async _editSeriesItem(index: number): Promise<void> {
    const item = this._series[index];
    this._seriesIndex = index;
    await this._edit(item.entryId, item.task);
    // The dialog stays open: the next task starts at its top, not at the
    // buttons where the last one was saved.
    await this.updateComplete;
    this.shadowRoot?.querySelector(".dialog-title")?.scrollIntoView({ block: "start" });
  }

  private _skipSeriesItem(): void {
    void this._editSeriesItem(this._seriesIndex + 1);
  }

  private async _edit(entryId: string, task: MaintenanceTask): Promise<void> {
    this._entryId = entryId;
    this._taskId = task.id;
    this._error = "";
    this._warning = "";
    this._betaStep = "form";
    this._ruleSel = null;
    this._addTab = "type";
    // The object picker belongs to CREATE only. openCreate("", objects) left
    // the choices behind, so Create → Cancel → Edit showed the dropdown in
    // edit mode — and picking another object re-pointed _entryId while
    // _taskId kept the old task (audit 2026-08-29).
    this._objectChoices = [];
    this._isFleetTask = task.battery_fleet_task === true;
    this._name = task.name;
    this._type = task.type;
    this._scheduleType = task.schedule_type;
    // Preserve null (= no safety interval set) instead of forcing "30".
    // Bug #42: the old `?.toString() || "30"` fallback reverted a cleared
    // safety_interval back to 30 on next edit, silently overwriting the
    // user's intent the moment they touched any other field and saved.
    this._intervalDays = task.interval_days != null ? String(task.interval_days) : "";
    this._intervalUnit = task.interval_unit || "days";
    this._dueDate = task.due_date || "";
    this._keepsDate = task.schedule_type === "sensor_based" && !!task.due_date;
    // Calendar kinds read the nested schedule (the only place they live).
    const sched = task.schedule;
    this._weekdays = sched?.kind === "weekdays" ? [...(sched.weekdays ?? [])] : [];
    this._nth = sched?.kind === "nth_weekday" ? String(sched.nth ?? 1) : "1";
    this._nthWeekday = sched?.kind === "nth_weekday" ? String(sched.weekday ?? 5) : "5";
    this._domDay = sched?.kind === "day_of_month" && (sched.day ?? 1) >= 1 ? String(sched.day ?? 1) : "1";
    this._domLastDay = sched?.kind === "day_of_month" && sched.day === -1;
    this._domBusiness = sched?.kind === "day_of_month" && sched.business === true;
    this._calMonths = (sched?.kind === "day_of_month" || sched?.kind === "nth_weekday") && Array.isArray(sched.months)
      ? [...sched.months]
      : [];
    this._hadCalMonths = this._calMonths.length > 0;
    this._calendarEntity = sched?.kind === "calendar" ? (sched.entity_id || "") : "";
    this._calOffset = sched?.offset ? String(sched.offset) : "0";
    // Recurrence extras — read from the nested schedule wherever it lives.
    this._seasonMonths = Array.isArray(sched?.season_months) ? [...sched!.season_months] : [];
    const ends = sched?.ends;
    if (ends && typeof ends.count === "number") {
      this._endsMode = "count"; this._endsCount = String(ends.count); this._endsUntil = "";
    } else if (ends && typeof ends.until === "string") {
      this._endsMode = "until"; this._endsUntil = ends.until; this._endsCount = "";
    } else {
      this._endsMode = "never"; this._endsCount = ""; this._endsUntil = "";
    }
    this._warningDays = task.warning_days.toString();
    this._earliestCompletionDays =
      task.earliest_completion_days != null ? String(task.earliest_completion_days) : "";
    this._intervalAnchor = task.interval_anchor || "completion";
    this._notes = task.notes || "";
    this._documentationUrl = task.documentation_url || "";
    this._customIcon = task.custom_icon || "";
    this._notifyIcon = task.notify_icon || "";
    this._notifyTexts = Object.fromEntries(Object.entries(task.notification_texts ?? {}).map(([k, v]) => [k, { ...v }]));
    this._notifyTextsOpen = ownTextKinds(this._notifyTexts).length > 0;
    this._priority = task.priority || "normal";
    this._labels = (task.labels || []).join(", ");
    this._mirrorTodoEntities = [...(task.mirror_todo_entities || [])];
    this._mirrorTodoMode = this._mirrorTodoEntities.length ? "own" : task.mirror_todo_use_default === false ? "none" : "default";
    this._completeWhenEntity = task.complete_when?.entity_id || "";
    this._completeWhenState = task.complete_when?.to_state || "";
    this._completeWhenAnyTime = !!task.complete_when?.any_time;
    this._completeWhenFor = task.complete_when?.for_minutes ? String(task.complete_when.for_minutes) : "";
    this._enabled = task.enabled !== false;
    this._lastPerformed = task.last_performed || "";
    this._loadedLastPerformed = this._lastPerformed;
    this._nfcTagId = task.nfc_tag_id || "";
    this._requireTagScan = !!task.require_tag_scan;
    this._allowSkip = task.allow_skip !== false;
    this._notifyEnabled = task.notify_enabled !== false;
    this._readingUnit = task.reading_unit || "";
    this._readings = (task.readings || []).map((s) => ({ ...s }));
    // Whole link, entry_id included — hydrating only part_id would turn every
    // shared-pool link into an own-part link on the next save (#111).
    this._consumesParts = Object.fromEntries(
      (task.consumes_parts || []).map((l) => [partLinkKey(l), { ...l }]),
    );
    this._sharedPoolsOpen = this._hasForeignPick;
    this._consumesQtyText = {};
    this._responsibleUserId = task.responsible_user_id || null;
    this._loadedResponsibleUserId = this._responsibleUserId;
    this._assigneePool = [...(task.assignee_pool || [])];
    this._rotationStrategy = task.rotation_strategy || "";
    this._weekdayAssignees = cleanWeekdays(task.weekday_assignees, this._assigneePool);

    this._checklistText = (task.checklist || []).join("\n");
    this._phaseDefs = Object.entries(task.phases || {}).map(([id, def]) => {
      const {
        name: _n, checklist: _c, consumes_parts: _p, required_completion_fields: _r,
        ...carry
      } = def as unknown as Record<string, unknown>;
      // The editor's single part field is the first OWN link (no entry_id —
      // the picker only lists the object's own parts). Every other link,
      // shared pools (#111) first among them, rides along whole in
      // `extraParts` and is re-emitted on save: hydrating index 0 blindly
      // turned a phase whose first link is foreign into an own-part link
      // (or lost it) on the next save (audit 2026-08-29).
      const links = def.consumes_parts || [];
      const ownIdx = links.findIndex((l) => !l.entry_id);
      const own = ownIdx >= 0 ? links[ownIdx] : undefined;
      return {
        id,
        name: def.name || id,
        checklistText: (def.checklist || []).join("\n"),
        partId: own?.part_id || "",
        partQty: own?.quantity != null ? String(own.quantity) : "",
        reqOverride: def.required_completion_fields !== undefined,
        reqFields: [...(def.required_completion_fields || [])],
        extraParts: links.filter((_, i) => i !== ownIdx).map((l) => ({ ...l })),
        carry,
      };
    });
    this._phasesOpen = this._phaseDefs.length > 0;
    this._phaseSeq = [...(task.phase_sequence || [])];
    this._requiredCompletion = [...(task.required_completion_fields || [])];
    this._scheduleTime = task.schedule_time || "";
    this._scheduleTimeOn = !!task.schedule_time;

    // v1.3.0: hydrate on_complete_action + quick_complete_defaults
    const oca = task.on_complete_action;
    if (oca && oca.service) {
      this._actionService = oca.service;
      const tgt = oca.target?.entity_id;
      this._actionTargetEntity = Array.isArray(tgt) ? (tgt[0] || "") : (tgt || "");
      this._actionTargetStored = oca.target && typeof oca.target === "object"
        ? JSON.parse(JSON.stringify(oca.target)) as Record<string, unknown>
        : null;
      this._actionTargetInitial = this._actionTargetEntity;
      this._actionData = (oca.data && typeof oca.data === "object") ? { ...oca.data } : {};
      this._actionDataJsonFallback = "";
      this._actionSkipAuto = oca.skip_auto === true;
      this._actionPresent = true;
    } else {
      this._actionService = "";
      this._actionTargetEntity = "";
      this._actionTargetStored = null;
      this._actionTargetInitial = "";
      this._actionData = {};
      this._actionDataJsonFallback = "";
      this._actionSkipAuto = false;
      this._actionPresent = false;
    }
    const qcd = task.quick_complete_defaults;
    this._quickOn = quickCompleteOn(task);
    this._qcNotes = qcd?.notes || "";
    this._qcCost = qcd?.cost != null ? String(qcd.cost) : "";
    this._qcDuration = qcd?.duration != null ? String(qcd.duration) : "";
    this._qcFeedback = (qcd?.feedback as "needed" | "not_needed" | "not_sure" | undefined) || "";
    this._qcValuesOpen = this._qcPrefilled();

    const ac: Partial<AdaptiveConfig> = task.adaptive_config || {};
    this._environmentalEntity = ac.environmental_entity || "";
    this._environmentalAttribute = ac.environmental_attribute || "";
    this._environmentalInitial = this._environmentalEntity;
    this._environmentalAttributeInitial = this._environmentalAttribute;
    this._adaptiveEnabled = !!ac.enabled;
    this._adaptiveOpen = this._adaptiveEnabled;
    this._adaptiveAlpha = ac.ewa_alpha?.toString() ?? ADAPTIVE_DEFAULTS.alpha;
    this._adaptiveMin = ac.min_interval_days?.toString() ?? ADAPTIVE_DEFAULTS.min;
    this._adaptiveMax = ac.max_interval_days?.toString() ?? ADAPTIVE_DEFAULTS.max;
    this._adaptiveSeasonal = ac.seasonal_enabled !== false;
    this._adaptivePrediction = ac.sensor_prediction_enabled !== false;
    this._adaptiveInitial = this._adaptiveSnapshot();
    this._adaptiveWasEnabled = this._adaptiveEnabled;

    if (task.trigger_config) {
      const tc = task.trigger_config;
      // A trigger stored with only the plural entity_ids (e.g. the Battery
      // Fleet task) must still hydrate the singular field — the save path
      // gates on _triggerEntityId and would otherwise NULL the whole trigger
      // on an unrelated edit (issue #106).
      this._triggerEntityId = primaryTriggerEntity(tc) || "";
      this._triggerEntityIds = triggerEntityIds(tc);
      this._triggerEntityLogic = tc.entity_logic || "any";
      this._setTypeFields(typeFieldsFromConfig(tc));
      this._triggerCombinator = tc.trigger_combinator === "all" ? "all" : "any";
      // Flat-form-only fields (a compound condition carries them via `carry`).
      this._triggerBaselineValue = tc.trigger_baseline_value?.toString() || "";
      this._liveBaselineValue = task.trigger_baseline_value ?? null;
      this._autoCompleteOnRecovery = tc.auto_complete_on_recovery || false;
      this._holdUntilDone = tc.trigger_hold_until_done === true;
      this._triggerRuntimeMaxSession = tc.trigger_runtime_max_session_seconds?.toString() || "";
      this._triggerDetailAttribute = tc.detail_attribute || "";
      if (tc.type === "compound") {
        this._compoundLogic = compoundLogic(tc);
        this._compoundConditions = (tc.conditions || []).map(conditionToDraft);
      } else {
        this._compoundLogic = "AND";
        this._compoundConditions = [];
      }
    } else {
      this._resetTriggerFields();
    }

    // Fetch entity attributes if trigger entity is set
    if (this._triggerEntityId) {
      this._fetchEntityAttributes(this._triggerEntityId);
    }

    this._detailsOpen =
      this._priority !== "normal" || !!this._labels.trim() || !!this._documentationUrl.trim() || !!this._customIcon;
    await Promise.all([this._loadUsers(), this._loadTags(), this._loadParts(), this._loadForeignPools()]);
    this._open = true;
  }

  private _resetFields(): void {
    this._detailsOpen = false;
    this._name = "";
    this._type = "custom";
    this._scheduleType = "time_based";
    this._intervalDays = "30";
    this._intervalUnit = "days";
    this._dueDate = "";
    this._keepsDate = false;
    this._warningDays = String(this.defaultWarningDays);
    this._earliestCompletionDays = "";
    this._intervalAnchor = "completion";
    this._weekdays = [];
    this._nth = "1";
    this._nthWeekday = "5";
    this._domDay = "1";
    this._domLastDay = false;
    this._domBusiness = false;
    this._calOffset = "0";
    this._calMonths = [];
    this._hadCalMonths = false;
    this._calendarEntity = "";
    this._seasonMonths = [];
    this._endsMode = "never";
    this._endsCount = "";
    this._endsUntil = "";
    this._notes = "";
    this._documentationUrl = "";
    this._customIcon = "";
    this._notifyIcon = "";
    this._notifyTexts = {};
    this._notifyTextsOpen = false;
    this._priority = "normal";
    this._labels = "";
    this._mirrorTodoEntities = [];
    this._mirrorTodoMode = "default";
    this._completeWhenEntity = "";
    this._completeWhenState = "";
    this._completeWhenAnyTime = false;
    this._completeWhenFor = "";
    this._enabled = true;
    this._lastPerformed = "";
    this._nfcTagId = "";
    this._requireTagScan = false;
    this._allowSkip = true;
    // "No notifications" of the task edited before carried into the next
    // New task (bug audit 2026-10-16, P2).
    this._notifyEnabled = true;
    this._readingUnit = "";
    this._readings = [];
    this._consumesParts = {};
    this._sharedPoolsOpen = false;
    this._consumesQtyText = {};
    this._responsibleUserId = null;
    this._assigneePool = [];
    this._rotationStrategy = "";
    this._weekdayAssignees = [null, null, null, null, null, null, null];
    this._checklistText = "";
    this._phaseDefs = [];
    this._phasesOpen = false;
    this._phaseSeq = [];
    this._requiredCompletion = [];
    this._scheduleTime = "";
    this._scheduleTimeOn = false;
    this._environmentalEntity = "";
    this._environmentalAttribute = "";
    this._environmentalInitial = "";
    this._environmentalAttributeInitial = "";
    this._adaptiveEnabled = false;
    this._adaptiveOpen = false;
    this._adaptiveAlpha = ADAPTIVE_DEFAULTS.alpha;
    this._adaptiveMin = ADAPTIVE_DEFAULTS.min;
    this._adaptiveMax = ADAPTIVE_DEFAULTS.max;
    this._adaptiveSeasonal = true;
    this._adaptivePrediction = true;
    this._adaptiveInitial = this._adaptiveSnapshot();
    this._adaptiveWasEnabled = false;
    // v1.3.0
    this._actionService = "";
    this._actionTargetEntity = "";
    this._actionTargetStored = null;
    this._actionTargetInitial = "";
    this._actionData = {};
    this._actionDataJsonFallback = "";
    this._actionSkipAuto = false;
    this._actionPresent = false;
    this._actionTesting = false;
    this._actionTestResult = "";
    this._actionTestError = "";
    this._quickOn = false;
    this._qcNotes = "";
    this._qcCost = "";
    this._qcDuration = "";
    this._qcFeedback = "";
    this._qcValuesOpen = false;
    this._resetTriggerFields();
  }

  /** The flat trigger form's shared per-type fields as one struct — the
   *  same shape a compound condition draft edits (typeFieldsFromConfig /
   *  applyTypeFields are the one rule set for both). */
  private _typeFields(): TriggerTypeFields {
    return {
      type: this._triggerType,
      attribute: this._triggerAttribute,
      above: this._triggerAbove,
      below: this._triggerBelow,
      equals: this._triggerEquals,
      notEquals: this._triggerNotEquals,
      forMinutes: this._triggerForMinutes,
      targetValue: this._triggerTargetValue,
      deltaMode: this._triggerDeltaMode,
      fromState: this._triggerFromState,
      toState: this._triggerToState,
      targetChanges: this._triggerTargetChanges,
      runtimeHours: this._triggerRuntimeHours,
      onStates: this._triggerOnStates,
      daysBefore: this._triggerDaysBefore,
      idleDays: this._triggerIdleDays,
      idleMode: this._triggerIdleMode,
    };
  }

  private _setTypeFields(f: TriggerTypeFields): void {
    this._triggerType = f.type;
    this._triggerAttribute = f.attribute;
    this._triggerAbove = f.above;
    this._triggerBelow = f.below;
    this._triggerEquals = f.equals;
    this._triggerNotEquals = f.notEquals;
    this._triggerForMinutes = f.forMinutes;
    this._triggerTargetValue = f.targetValue;
    this._triggerDeltaMode = f.deltaMode;
    this._triggerFromState = f.fromState;
    this._triggerToState = f.toState;
    this._triggerTargetChanges = f.targetChanges;
    this._triggerRuntimeHours = f.runtimeHours;
    this._triggerOnStates = f.onStates;
    this._triggerDaysBefore = f.daysBefore;
    this._triggerIdleDays = f.idleDays;
    this._triggerIdleMode = f.idleMode;
  }

  private _resetTriggerFields(): void {
    ++this._attrSeq; // an attribute fetch still running must not land (P-10)
    this._triggerEntityId = "";
    this._triggerEntityIds = [];
    this._triggerEntityLogic = "any";
    this._suggestedAttributes = [];
    this._availableAttributes = [];
    this._entityDomain = "";
    this._setTypeFields(emptyCondition());
    this._triggerCombinator = "any";
    this._triggerBaselineValue = "";
    this._liveBaselineValue = null;
    this._autoCompleteOnRecovery = false;
    this._holdUntilDone = false;
    this._triggerRuntimeMaxSession = "";
    this._triggerDetailAttribute = "";
    this._compoundLogic = "AND";
    this._compoundConditions = [];
  }

  private async _loadUsers(): Promise<void> {
    if (!this._userService) {
      this._userService = new UserService(this.hass);
    } else this._userService.updateHass(this.hass);
    try {
      this._availableUsers = await this._userService.getUsers();
    } catch (error) {
      console.error("Failed to load users:", error);
      this._availableUsers = [];
    }
  }

  private _toggleAssignee(userId: string): void {
    this._assigneePool = this._assigneePool.includes(userId)
      ? this._assigneePool.filter((u) => u !== userId)
      : [...this._assigneePool, userId];
  }

  // v1.3.0: fire the configured action immediately so the user can verify
  // it works before saving the task. Doesn't persist anything.
  private async _testAction(): Promise<void> {
    // VALIDATE-ONLY — does NOT actually fire the service-call.
    //
    // Earlier this method called hass.callService(...) for real, which
    // had real side effects: counter.increment incremented the counter,
    // input_button.press fired the button (which on the user's vacuum
    // robot would actually reset the dirty-time sensor as if maintenance
    // had been performed). User pushback (correct):
    //   *"setzt Test auch den zustand? dann würde beim testen bereits so
    //   getan als ob eine Wartung ausgeführt wurde — das ist nicht gut"*
    //
    // The Test button is for verifying the *configuration* is correct
    // before saving — not for triggering the action. The user can mark
    // the task complete to actually fire it.
    //
    // Checks performed (all without side effects):
    //   1. Service format matches `domain.service` regex
    //   2. Service exists in hass.services registry
    //   3. Domain whitelist for cross-domain services
    //   4. Service-entity domain match (otherwise HA silently drops the
    //      call at fire-time with "Referenced entities ... missing or
    //      not currently available")
    //   5. Target entity exists in hass.states (when target set)
    const svc = this._actionService.trim();
    if (!svc || !/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(svc)) {
      this._actionTestResult = "error";
      this._actionTestError = t("action_test_bad_format", this._lang);
      setTimeout(() => { this._actionTestResult = ""; this._actionTestError = ""; }, 5000);
      return;
    }
    const [domain, name] = svc.split(".");

    // 2. Service exists?
    if (!this.hass?.services?.[domain]?.[name]) {
      this._actionTestResult = "error";
      this._actionTestError = t("action_test_unknown_service", this._lang).replace("{service}", svc);
      setTimeout(() => { this._actionTestResult = ""; this._actionTestError = ""; }, 8000);
      return;
    }

    const tgt = this._actionTargetEntity.trim();

    // 3 + 4. Cross-domain whitelist + domain match.
    // homeassistant.* / scene.* / notify.* / persistent_notification.*
    // legitimately accept cross-domain targets; everything else needs the
    // entity domain to match the service domain.
    if (tgt) {
      const entityDomain = tgt.split(".")[0];
      const crossDomainServices = new Set([
        "homeassistant", "scene", "notify", "persistent_notification",
      ]);
      if (entityDomain !== domain && !crossDomainServices.has(domain)) {
        this._actionTestResult = "error";
        this._actionTestError = t("action_test_domain_mismatch", this._lang)
          .replace("{service}", svc)
          .replace("{domain}", domain)
          .replace("{entity}", tgt)
          .replace("{entity_domain}", entityDomain)
          .replace("{suggestion}", `${entityDomain}.${name}`);
        setTimeout(() => { this._actionTestResult = ""; this._actionTestError = ""; }, 8000);
        return;
      }
      // 5. Entity exists?
      if (!this.hass.states?.[tgt]) {
        this._actionTestResult = "error";
        this._actionTestError = t("action_test_entity_missing", this._lang).replace("{entity}", tgt);
        setTimeout(() => { this._actionTestResult = ""; this._actionTestError = ""; }, 8000);
        return;
      }
    }

    // All checks passed — configuration is valid. The action will fire
    // when the task is marked complete (not now).
    this._actionTestResult = "ok";
    setTimeout(() => { this._actionTestResult = ""; this._actionTestError = ""; }, 5000);
  }

  // v1.3.1: derive the data dict from either the schema-driven _actionData
  // (preferred) or the JSON fallback textfield. Returns {} on any parse
  // problem so the caller still gets a usable empty object.
  private _buildActionData(): Record<string, unknown> {
    if (this._actionDataJsonFallback.trim()) {
      try {
        const parsed = JSON.parse(this._actionDataJsonFallback);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch { /* fallthrough to ha-form data */ }
    }
    return { ...this._actionData };
  }

  // v1.3.1: look up the selected service in hass.services and convert its
  // `fields` map into the schema shape ha-form expects. Returns null when
  // the service is unknown or has no fields metadata — caller falls back
  // to a free-form JSON textfield.
  private _serviceSchema(): Array<{
    name: string;
    required: boolean;
    selector: Record<string, unknown>;
  }> | null {
    const svc = this._actionService.trim();
    if (!svc || !/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(svc)) return null;
    const [domain, name] = svc.split(".");
    const fields = this.hass?.services?.[domain]?.[name]?.fields;
    if (!fields || Object.keys(fields).length === 0) return null;
    return Object.entries(fields).map(([fname, def]) => ({
      name: fname,
      required: !!def.required,
      selector: (def.selector as Record<string, unknown>) || { text: {} },
    }));
  }

  /** The stored target reaches beyond the one entity the field shows. */
  private _actionTargetExtended(): boolean {
    const st = this._actionTargetStored;
    if (!st) return false;
    return Object.entries(st).some(([key, v]) =>
      key === "entity_id" ? Array.isArray(v) && v.length > 1 : Array.isArray(v) ? v.length > 0 : !!v);
  }

  /** Names of everything the stored target points at, for the hint. */
  private _actionTargetSummary(): string {
    const st = this._actionTargetStored || {};
    const ids = (v: unknown): string[] =>
      (Array.isArray(v) ? v : [v]).filter((s): s is string => typeof s === "string" && !!s);
    const h = this.hass as unknown as {
      states?: Record<string, { attributes?: { friendly_name?: string } }>;
      devices?: Record<string, { name_by_user?: string | null; name?: string | null }>;
      areas?: Record<string, { name?: string }>;
      floors?: Record<string, { name?: string }>;
    };
    return [
      ...ids(st.entity_id).map((id) => entityName(this.hass, id)),
      ...ids(st.device_id).map((id) => h.devices?.[id]?.name_by_user || h.devices?.[id]?.name || id),
      ...ids(st.area_id).map((id) => h.areas?.[id]?.name || id),
      ...ids(st.floor_id).map((id) => h.floors?.[id]?.name || id),
      ...ids(st.label_id),
    ].join(", ");
  }

  /** Which completion fields the Quick complete prefill answers. */
  private _qcPrefill(): Record<string, boolean> {
    return {
      notes: !!this._qcNotes.trim(),
      cost: !isNaN(parseFloat(this._qcCost)),
      duration: parseDurationMinutes(this._qcDuration) !== null,
      photo: false,
      user: true,
    };
  }

  /** The prefill sets a value (notes, cost, duration or the feedback). */
  private _qcPrefilled(): boolean {
    const p = this._qcPrefill();
    return p.notes || p.cost || p.duration || !!this._qcFeedback;
  }

  /** #233: Quick complete, the switch and its prefill. The hints say what
   *  a one-tap completion cannot answer: a required photo or a detail the
   *  prefill leaves empty (the dialog opens for it), a tag scan (only the
   *  tag or the QR code on the thing), the checklist and readings (not
   *  asked). "Who did it" needs no hint: the person tapping answers it. */
  private _renderQuickComplete(L: string) {
    const prefilled = this._qcPrefill();
    const open = this._requiredCompletion.filter((field) => !prefilled[field]);
    const notAsked = !!this._checklistText.trim() || this._readings.length > 0;
    return html`
      ${checkField({ cls: "req-option quick-complete-switch", checked: this._quickOn, onChange: (e: Event) => (this._quickOn = (e.target as HTMLInputElement).checked) }, html`<span>${t("quick_complete_label", L)}</span>`)}
      ${this._quickOn
        ? html`
            <div class="field-help">${t("quick_complete_help", L)}</div>
            ${open.length
              ? html`<div class="field-help quick-complete-note">${t("quick_complete_needs_dialog", L)
                  .replace("{fields}", open.map((field) => t(REQUIRED_COMPLETION_LABELS[field], L)).join(", "))}</div>`
              : nothing}
            ${this._requireTagScan ? html`<div class="field-help quick-complete-note">${t("quick_complete_tag_hint", L)}</div>` : nothing}
            ${notAsked ? html`<div class="field-help">${t("quick_complete_not_asked", L)}</div>` : nothing}
            ${collapsible({ cls: "ca-section quick-complete-values", open: this._qcValuesOpen, header: t("quick_complete_values", L) }, html`
              <p class="field-help">${t("quick_complete_values_help", L)}</p>
              <ms-textfield
                label="${t("quick_complete_defaults_notes", L)}"
                .value=${this._qcNotes}
                @input=${(e: Event) => { this._qcNotes = (e.target as HTMLInputElement).value; }}
              ></ms-textfield>
              <div class="qc-cost">
                <span class="qc-cost-label">${t("quick_complete_defaults_cost", L)}</span>
                <ms-cost-input .lang=${L} .value=${this._qcCost}
                  @value-changed=${(e: CustomEvent<{ value: string }>) => { this._qcCost = e.detail.value; }}></ms-cost-input>
              </div>
              <ms-textfield
                label="${t("quick_complete_defaults_duration", L)}"
                type="number" min="0" step="1"
                .value=${this._qcDuration}
                @input=${(e: Event) => { this._qcDuration = (e.target as HTMLInputElement).value; }}
              ></ms-textfield>
              ${selectField({ label: t("was_maintenance_needed", L), cls: "qc-feedback", value: this._qcFeedback, onChange: (e: Event) => { this._qcFeedback = (e.target as HTMLSelectElement).value as "" | "needed" | "not_needed" | "not_sure"; } }, html`
                <option value="">${t("quick_complete_defaults_feedback_none", L)}</option>
                <option value="needed">${t("quick_complete_defaults_feedback_needed", L)}</option>
                <option value="not_needed">${t("quick_complete_defaults_feedback_not_needed", L)}</option>
                <option value="not_sure">${t("feedback_not_sure", L)}</option>
              `)}
            `)}
          `
        : nothing}
    `;
  }

  private _renderCompletionActionsSection(L: string) {
    if (!this.completionActionsEnabled && !this._actionPresent) return nothing;
    const schema = this._serviceSchema();
    return html`
      ${collapsible({ cls: "ca-section", header: t("on_complete_action_title", L) }, html`
        <p class="field-help">${t("on_complete_action_desc", L)}</p>
        <ha-service-picker
          .hass=${this.hass}
          .value=${this._actionService}
          @value-changed=${(e: CustomEvent) => {
            this._actionService = e.detail.value || "";
            // Schema changed → drop fields the new service doesn't accept.
            const newSchema = this._serviceSchema();
            if (newSchema) {
              const allowed = new Set(newSchema.map(f => f.name));
              this._actionData = Object.fromEntries(
                Object.entries(this._actionData).filter(([k]) => allowed.has(k)),
              );
            }
          }}
        ></ha-service-picker>
        <ha-form
          .hass=${this.hass}
          .schema=${[{
            name: "target_entity",
            selector: { entity: {} },
          }]}
          .data=${{ target_entity: this._actionTargetEntity }}
          .computeLabel=${() => t("on_complete_action_target", L)}
          @value-changed=${(e: CustomEvent) => {
            const v = e.detail.value as { target_entity?: string };
            this._actionTargetEntity = v.target_entity || "";
          }}
        ></ha-form>
        ${this._actionTargetExtended() && this._actionTargetEntity.trim() === this._actionTargetInitial
          ? html`<p class="field-help ca-target-more">${t("on_complete_action_target_more", L).replace("{targets}", this._actionTargetSummary())}</p>`
          : nothing}
        <p class="field-help ca-domain-hint">
          ${t("on_complete_action_target_hint", L)}
        </p>
        ${checkField({ cls: "ca-skip-auto", checked: this._actionSkipAuto, onChange: (e: Event) => { this._actionSkipAuto = (e.target as HTMLInputElement).checked; } }, html`<span>${t("on_complete_action_skip_auto", L)}</span>`)}
        ${schema
          ? html`
              <ha-form
                class="ca-data-form"
                .hass=${this.hass}
                .schema=${schema}
                .data=${this._actionData}
                @value-changed=${(e: CustomEvent) => {
                  this._actionData = { ...(e.detail.value as Record<string, unknown>) };
                }}
              ></ha-form>
            `
          : html`
              <ms-textfield
                label="${t("on_complete_action_data", L)}"
                placeholder="{}"
                .value=${this._actionDataJsonFallback}
                @input=${(e: Event) => { this._actionDataJsonFallback = (e.target as HTMLInputElement).value; }}
              ></ms-textfield>
            `}
        <div class="ca-test-row">
          <button type="button" ?disabled=${this._actionTesting || !this._actionService}
            @click=${this._testAction}>
            ${this._actionTesting ? "…" : t("on_complete_action_test", L)}
          </button>
          ${this._actionTestResult === "ok"
            ? html`<span class="ca-test-ok">${t("on_complete_action_test_success", L)}</span>`
            : nothing}
          ${this._actionTestResult === "error"
            ? html`<div class="ca-test-error-block">
                <span class="ca-test-error">${t("on_complete_action_test_failed", L)}</span>
                ${this._actionTestError
                  ? html`<div class="ca-test-error-detail">${this._actionTestError}</div>`
                  : nothing}
              </div>`
            : nothing}
        </div>
      `)}

    `;
  }

  /** The opener's live object list (the panel passes its own). The object's
   *  parts and the other objects' pools are read from it: every opening
   *  waited on two requests, one object with its whole history and the
   *  whole list (764 KB in a home with 160 tasks; 80-200 ms, once 1.2 s,
   *  perf 2026-11-02), for the same parts the list holds. Not reactive, it
   *  is read on opening. Without it (the card), or without the object in it
   *  yet, the dialog fetches as before. */
  public objects?: ReadonlyArray<PartsOwner>;

  /** The opener's list, when it holds the object the dialog is for. */
  private _knownObjects(entryId: string) {
    return this.objects?.some((o) => o.entry_id === entryId) ? this.objects : undefined;
  }

  private async _loadParts(): Promise<void> {
    // The object's parts back the "consumes parts" checkboxes. Self-loaded so
    // every dialog opener (panel, card, task detail) gets them without
    // threading props through.
    this.parts = [];
    // The object picked when the request went out: a late answer for one
    // picked before showed its parts, and a box ticked there was saved as an
    // own-part link of the new object (audit 2026-10-17, P-8).
    const entryId = this._entryId;
    if (!entryId) return;
    const known = this._knownObjects(entryId)?.find((o) => o.entry_id === entryId);
    if (known) {
      this.parts = known.parts || [];
      this._partsLoadFailed = false;
      this._objectMirror = { entryId, lists: known.object?.mirror_todo_entities ?? [] };
      return;
    }
    try {
      const result = (await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/object",
        entry_id: entryId,
      })) as { parts?: Array<{ id: string; name: string; unit?: string }>; object?: { mirror_todo_entities?: string[] } };
      if (entryId !== this._entryId) return;
      this.parts = result.parts || [];
      this._partsLoadFailed = false;
      // #273: the object's to-do lists come with it.
      this._objectMirror = { entryId, lists: result.object?.mirror_todo_entities ?? [] };
    } catch {
      if (entryId !== this._entryId) return;
      // Surface the failure: an empty-but-failed load must not just hide the
      // "consumes parts" section as if the object had no parts.
      this.parts = [];
      this._partsLoadFailed = true;
    }
  }

  /** #111: the other objects' spare-part pools this task could draw on.
   *
   *  A sibling of `_loadParts`, run in the SAME Promise.all rather than nested
   *  inside it: chaining it after the own-parts fetch delays the dialog opening
   *  by a further round trip for a list that is secondary to it.
   *
   *  Failure is soft on purpose — the own-parts picker is the primary path and
   *  must not disappear because this second call did not come back. */
  private async _loadForeignPools(): Promise<void> {
    this._foreignOwners = [];
    const entryId = this._entryId; // P-8, see _loadParts
    if (!entryId) return;
    try {
      const objects = this._knownObjects(entryId) ?? ((await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/objects",
      })) as { objects?: PartsOwner[] }).objects;
      if (entryId !== this._entryId) return;
      this._foreignOwners = (objects || [])
        .filter((o) => o.entry_id !== entryId && (o.parts || []).length > 0)
        .map((o) => ({
          entry_id: o.entry_id,
          name: o.object?.name || o.entry_id,
          parts: o.parts || [],
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      this._foreignOwners = [];
    }
  }

  private async _loadTags(): Promise<void> {
    try {
      const result = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/tags/list",
      }) as { tags: Array<{id: string; name: string}> };
      this._availableTags = result.tags || [];
    } catch {
      this._availableTags = [];
    }
  }

  /** Per-entity attribute options — generic entity_id-keyed cache, fetched
   *  lazily; serves the compound condition rows AND the environmental
   *  attribute dropdown. (Parity round: the flow's compound path always had
   *  an attribute step; the dialog only carried it without an editor.) */
  @state() private _conditionAttrOptions: Record<
    string,
    { suggested: string[]; available: Array<{ name: string; numeric: boolean }> }
  > = {};
  private _conditionAttrPending = new Set<string>();

  private _fetchConditionAttributes(entityId: string): void {
    if (!entityId || !this.hass) return;
    if (this._conditionAttrOptions[entityId] || this._conditionAttrPending.has(entityId)) return;
    this._conditionAttrPending.add(entityId);
    void this.hass.connection
      .sendMessagePromise({
        type: "maintenance_supporter/entity/attributes",
        entity_id: entityId,
      })
      .then((result) => {
        const r = result as {
          suggested_attributes: string[];
          available_attributes: Array<{ name: string; numeric: boolean }>;
        };
        this._conditionAttrOptions = {
          ...this._conditionAttrOptions,
          [entityId]: {
            suggested: r.suggested_attributes || [],
            available: r.available_attributes || [],
          },
        };
      })
      .catch(() => {
        this._conditionAttrOptions = {
          ...this._conditionAttrOptions,
          [entityId]: { suggested: [], available: [] },
        };
      });
  }

  /** Bumped per request and on every reset: only the newest answer lands
   *  (audit 2026-10-17, P-10 — a quick re-pick, or a reopen while the last
   *  fetch ran, left another entity's attributes in the dropdown). */
  private _attrSeq = 0;

  private async _fetchEntityAttributes(entityId: string): Promise<void> {
    const seq = ++this._attrSeq;
    if (!entityId || !this.hass) {
      this._suggestedAttributes = [];
      this._availableAttributes = [];
      this._entityDomain = "";
      return;
    }
    try {
      const result = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/entity/attributes",
        entity_id: entityId,
      }) as {
        domain: string;
        suggested_attributes: string[];
        available_attributes: Array<{ name: string; value: unknown; numeric: boolean }>;
      };
      if (seq !== this._attrSeq) return;
      this._entityDomain = result.domain || "";
      this._suggestedAttributes = result.suggested_attributes || [];
      this._availableAttributes = result.available_attributes || [];
    } catch {
      if (seq !== this._attrSeq) return;
      this._suggestedAttributes = [];
      this._availableAttributes = [];
      this._entityDomain = "";
    }
  }

  /** A task already drawing on a shared pool opens that section expanded — a
   *  collapsed disclosure would hide a link that is very much active. */
  private get _hasForeignPick(): boolean {
    return Object.values(this._consumesParts).some((l) => !!l.entry_id);
  }

  /** One "consumes parts" checkbox + quantity.
   *
   *  `ownerEntryId` is undefined for the object's own parts and set for a pool
   *  owned by another object (#111) — that argument is the ONLY difference
   *  between the two lists, which is why they share this renderer. */
  private _renderConsumesRow(
    part: { id: string; name: string; unit?: string },
    ownerEntryId?: string,
  ) {
    const key = partLinkKey({ part_id: part.id, entry_id: ownerEntryId });
    const link = this._consumesParts[key];
    const base: TaskPartLink = ownerEntryId
      ? { part_id: part.id, quantity: 1, entry_id: ownerEntryId }
      : { part_id: part.id, quantity: 1 };
    return html`
      <div class="consumes-row">
        ${checkField({ cls: "consumes-check", checked: link !== undefined, onChange: (e: Event) => {
              const next = { ...this._consumesParts };
              if ((e.target as HTMLInputElement).checked) next[key] = next[key] || base;
              else {
                delete next[key];
                const text = { ...this._consumesQtyText };
                delete text[key];
                this._consumesQtyText = text;
              }
              this._consumesParts = next;
            } }, html`<span>${part.name}${part.unit ? ` (${part.unit})` : ""}</span>`)}
        ${link !== undefined
          ? html`<input
              class="consumes-qty"
              aria-label=${`${part.name}: ${t("quantity", this._lang)}`}
              type="number"
              min=${CONSUMES_QTY_RANGE[0]}
              max=${CONSUMES_QTY_RANGE[1]}
              step="0.01"
              .value=${typed(this._consumesQtyText[key] ?? String(link.quantity))}
              @input=${(e: Event) => {
                // Keep the text as typed; a valid number also updates the
                // link, an empty / partial one is judged on save.
                const raw = (e.target as HTMLInputElement).value;
                this._consumesQtyText = { ...this._consumesQtyText, [key]: raw };
                const v = parseFloat(raw.replace(",", "."));
                if (Number.isFinite(v) && v >= CONSUMES_QTY_RANGE[0]) {
                  this._consumesParts = { ...this._consumesParts, [key]: { ...base, quantity: v } };
                }
              }}
            />`
          : nothing}
      </div>
    `;
  }

  /** Parse the typed part quantities (see _consumesQtyText) into the links
   *  before a save. Out of range = a message and false (nothing is sent),
   *  never a silent 1. */
  private _applyConsumesQtyText(): boolean {
    const next = { ...this._consumesParts };
    for (const key of Object.keys(next)) {
      const raw = this._consumesQtyText[key];
      if (raw === undefined) continue;
      const qty = parseFloat(raw.replace(",", "."));
      if (!Number.isFinite(qty) || qty < CONSUMES_QTY_RANGE[0] || qty > CONSUMES_QTY_RANGE[1]) {
        const fmt = (n: number) => formatNumber(n, this._lang, { maximumFractionDigits: 2 });
        this._error = t("settings_value_out_of_range", this._lang)
          .replace("{min}", fmt(CONSUMES_QTY_RANGE[0]))
          .replace("{max}", fmt(CONSUMES_QTY_RANGE[1]));
        return false;
      }
      next[key] = { ...next[key], quantity: qty };
    }
    this._consumesParts = next;
    return true;
  }

  private _toggleRequired(field: string, on: boolean): void {
    const next = new Set(this._requiredCompletion);
    if (on) next.add(field);
    else next.delete(field);
    this._requiredCompletion = [...next];
  }

  // ── Reading slots (#161 phase 2) ─────────────────────────────────────

  private _patchReading(id: string, patch: Partial<ReadingSlot>): void {
    this._readings = this._readings.map((s) => (s.id === id ? { ...s, ...patch } : s));
  }

  private _renderReadingsEditor(L: string) {
    const dupes = duplicateReadingSlotIds(this._readings);
    return html`
      <div class="readings-editor">
        <div class="field-label">${t("readings_section", L)}</div>
        <div class="field-help">${t("readings_hint", L)}</div>
        ${this._readings.map((s) => html`
          ${dupes.has(s.id) ? html`<div class="field-help reading-dup">${t("reading_duplicate_name", L)}</div>` : nothing}
          <div class="reading-row">
            <ms-textfield
              class="reading-name"
              label="${t("reading_name_label", L)}"
              .value=${s.name}
              @input=${(e: Event) => this._patchReading(s.id, { name: (e.target as HTMLInputElement).value })}
            ></ms-textfield>
            <ms-textfield
              class="reading-unit"
              label="${t("reading_unit_short", L)}"
              .value=${s.unit || ""}
              @input=${(e: Event) => this._patchReading(s.id, { unit: (e.target as HTMLInputElement).value })}
            ></ms-textfield>
            <ha-icon-button class="phase-remove reading-remove" .label=${t("remove", L)} @click=${() => (this._readings = this._readings.filter((x) => x.id !== s.id))}>
              <ha-icon icon="mdi:delete-outline"></ha-icon>
            </ha-icon-button>
          </div>
        `)}
        ${this._readings.length < MAX_READING_SLOTS ? html`
          <ha-button appearance="plain" class="reading-add"
            @click=${() => (this._readings = [...this._readings, { id: newReadingSlotId(), name: "", unit: this._readings.length ? this._readings[this._readings.length - 1].unit : this._readingUnit }])}>
            <ha-icon icon="mdi:plus"></ha-icon> ${t("reading_add", L)}
          </ha-button>` : nothing}
      </div>
    `;
  }

  // ── Task phases (#139) ───────────────────────────────────────────────

  private _phaseSlug(name: string): string {
    const base = name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "phase";
    let slug = base;
    let n = 2;
    while (this._phaseDefs.some((d) => d.id === slug)) slug = `${base}-${n++}`;
    return slug;
  }

  private _addPhaseDef(): void {
    const id = this._phaseSlug(`phase-${this._phaseDefs.length + 1}`);
    this._phaseDefs = [...this._phaseDefs, { id, name: "", checklistText: "", partId: "", partQty: "", reqOverride: false, reqFields: [], extraParts: [], carry: {} }];
  }

  private _removePhaseDef(id: string): void {
    this._phaseDefs = this._phaseDefs.filter((d) => d.id !== id);
    this._phaseSeq = this._phaseSeq.filter((s) => s !== id);
  }

  private _patchPhaseDef(
    id: string,
    patch: Partial<{ name: string; checklistText: string; partId: string; partQty: string; reqOverride: boolean; reqFields: string[] }>,
  ): void {
    this._phaseDefs = this._phaseDefs.map((d) => (d.id === id ? { ...d, ...patch } : d));
  }

  private _renderPhasesEditor(L: string) {
    const defName = (id: string) => this._phaseDefs.find((d) => d.id === id)?.name || id;
    return html`
      ${collapsible({ cls: "phases-section", open: this._phasesOpen, header: t("phases_section", L) }, html`
      <div class="field-help">${t("phases_hint", L)}</div>
      ${this._phaseDefs.map((d) => html`
        <div class="phase-def">
          <div class="phase-def-head">
            <ms-textfield
              label="${t("phase_name", L)}"
              .value=${d.name}
              @input=${(e: Event) => this._patchPhaseDef(d.id, { name: (e.target as HTMLInputElement).value })}
            ></ms-textfield>
            ${this.parts.length ? html`
              ${selectField({ label: t("spare_part", L), cls: "phase-part", value: d.partId, onChange: (e: Event) => {
                  const partId = (e.target as HTMLSelectElement).value;
                  this._patchPhaseDef(d.id, d.partQty ? { partId } : { partId, partQty: "1" });
                } }, html`
                <option value="">—</option>
                ${this.parts.map((p) => html`<option value=${p.id} ?selected=${p.id === d.partId}>${p.name}</option>`)}
              `)}
              ${d.partId ? html`
                <!-- The typed text as-is: a "|| '1'" here rewrote a cleared
                     field to 1 and the next digit gave "13" (bug audit
                     2026-09-26 #2); an empty field saves as 1. -->
                <input class="phase-qty" aria-label=${t("quantity", L)} type="number" min=${PART_QTY_RANGE[0]} step="0.01" placeholder="1" .value=${typed(d.partQty)}
                  @input=${(e: Event) => this._patchPhaseDef(d.id, { partQty: (e.target as HTMLInputElement).value })} />
              ` : nothing}
            ` : nothing}
            <ha-icon-button class="phase-remove" .label=${t("remove", L)} @click=${() => this._removePhaseDef(d.id)}>
              <ha-icon icon="mdi:delete-outline"></ha-icon>
            </ha-icon-button>
          </div>
          ${this.checklistsEnabled ? html`
            <textarea
              class="checklist-textarea phase-checklist"
              rows="2"
              placeholder="${t("checklist_placeholder", L)}"
              .value=${d.checklistText}
              @input=${(e: Event) => this._patchPhaseDef(d.id, { checklistText: (e.target as HTMLTextAreaElement).value })}
            ></textarea>
          ` : nothing}
          ${checkField({ cls: "req-option phase-req-toggle", checked: d.reqOverride, onChange: (e: Event) => this._patchPhaseDef(d.id, { reqOverride: (e.target as HTMLInputElement).checked }) }, html`<span>${t("phase_require_override", L)}</span>`)}
          ${d.reqOverride ? html`
            <div class="required-completion phase-req-fields">
              ${REQUIRED_COMPLETION_KEYS.map((field) => html`
                ${checkField({ cls: "req-option", checked: d.reqFields.includes(field), onChange: (e: Event) => {
                      const on = (e.target as HTMLInputElement).checked;
                      const next = new Set(d.reqFields);
                      if (on) next.add(field); else next.delete(field);
                      this._patchPhaseDef(d.id, { reqFields: [...next] });
                    } }, html`<span>${t(REQUIRED_COMPLETION_LABELS[field], L)}</span>`)}
              `)}
            </div>
          ` : nothing}
        </div>
      `)}
      <ha-button appearance="plain" @click=${this._addPhaseDef}>
        <ha-icon icon="mdi:plus"></ha-icon> ${t("phase_add", L)}
      </ha-button>
      ${this._phaseDefs.some((d) => d.name.trim()) ? html`
        <div class="phase-seq-label">${t("phase_sequence_label", L)}</div>
        <div class="phase-seq">
          ${this._phaseSeq.map((id, i) => html`
            <span class="phase-chip">
              ${i + 1}. ${defName(id)}
              <button class="phase-chip-x" @click=${() => {
                this._phaseSeq = this._phaseSeq.filter((_, idx) => idx !== i);
              }}>✕</button>
            </span>
          `)}
          ${selectField({ label: t("phase_sequence_add_step", L), cls: "phase-seq-add", value: "", onChange: (e: Event) => {
              const id = (e.target as HTMLSelectElement).value;
              if (id) this._phaseSeq = [...this._phaseSeq, id];
              (e.target as HTMLSelectElement).value = "";
            } }, html`
            <option value="">+ ${t("phase_sequence_add_step", L)}</option>
            ${this._phaseDefs.filter((d) => d.name.trim()).map((d) => html`<option value=${d.id}>${d.name}</option>`)}
          `)}
        </div>
      ` : nothing}
      `)}
    `;
  }

  private async _save(): Promise<void> {
    if (this._loading) return;  // synchronous re-entry guard (double-click)
    if (this._incomplete()) return;
    if (this._adaptiveSnapshot() !== this._adaptiveInitial) {
      const minIv = parseInt(this._adaptiveMin, 10);
      const maxIv = parseInt(this._adaptiveMax, 10);
      if (!isNaN(minIv) && !isNaN(maxIv) && minIv > maxIv) {
        this._error = `${t("adaptive_min_interval", this._lang)} > ${t("adaptive_max_interval", this._lang)}`;
        return;
      }
    }
    if (this._triggerType === "threshold" && this._thresholdLimitsOverlap()) {
      this._error = t("trigger_hint_overlap", this._lang);
      return;
    }
    if (this._scheduleType === "calendar" && !this._calendarEntity.trim().startsWith("calendar.")) {
      // #187: the backend would store entity_id null (a task without dates).
      this._error = t("calendar_entity_required", this._lang);
      return;
    }
    if (!this._applyConsumesQtyText()) return;
    if (this._completeWhenEntity && parseInt(this._completeWhenFor, 10) > COMPLETE_WHEN_FOR_MINUTES_RANGE[1]) {
      // D#240: the backend keeps at most a day, and cut a longer hold down
      // without a word (DRY audit 2026-10-30, X6-A2).
      this._error = t("settings_value_out_of_range", this._lang)
        .replace("{min}", "1")
        .replace("{max}", formatNumber(COMPLETE_WHEN_FOR_MINUTES_RANGE[1], this._lang));
      return;
    }
    this._loading = true;
    this._error = "";
    let next: number | undefined;
    try {
      // helpers/ws-run runWs: a refusal (or a payload that failed to build)
      // lands on the error line as the server's reason / "Save failed".
      const result = await runWs<{ task_id?: string }>(
        this,
        () => this.hass.connection.sendMessagePromise<{ task_id?: string }>(this._savePayload()),
        { fallbackKey: "save_error", onError: (m) => { this._error = m; } },
      );
      if (result === undefined) return;
      const savedTaskId = this._taskId || result?.task_id;

      // Environmental entity lives in adaptive_config (Store-managed),
      // so it has a dedicated endpoint. Only call it when something
      // actually changed, and only for sensor_based tasks.
      const envChanged =
        this._environmentalEntity !== this._environmentalInitial
        || this._environmentalAttribute !== this._environmentalAttributeInitial;
      // A rejected sub-save is non-fatal (the task itself is saved) but not
      // silent any more: it becomes a warning line and the dialog stays
      // open so the user sees it (DRY round 2026-09 — both catches swallowed).
      this._warning = "";
      const subSaveFailed = (detail: string) => {
        this._warning = t("subsave_warning", this._lang).replace("{detail}", detail);
      };
      if (
        savedTaskId
        && this._scheduleType === "sensor_based"
        && envChanged
      ) {
        const ok = await runWs(this, {
          type: "maintenance_supporter/task/set_environmental_entity",
          entry_id: this._entryId,
          task_id: savedTaskId,
          environmental_entity: this._environmentalEntity || null,
          environmental_attribute: this._environmentalAttribute || null,
        }, { onError: subSaveFailed });
        if (ok !== undefined) {
          this._environmentalInitial = this._environmentalEntity;
          this._environmentalAttributeInitial = this._environmentalAttribute;
        }
      }

      // Adaptive tuning is Store-managed like the environmental binding —
      // dedicated endpoint, only called when something actually changed.
      if (savedTaskId && this._adaptiveSnapshot() !== this._adaptiveInitial) {
        const alpha = parseFloat(this._adaptiveAlpha);
        const minIv = parseInt(this._adaptiveMin, 10);
        const maxIv = parseInt(this._adaptiveMax, 10);
        const ok = await runWs(this, {
          type: "maintenance_supporter/task/set_adaptive",
          entry_id: this._entryId,
          task_id: savedTaskId,
          enabled: this._adaptiveEnabled,
          ...(alpha >= EWA_ALPHA_RANGE[0] && alpha <= EWA_ALPHA_RANGE[1] ? { ewa_alpha: alpha } : {}),
          ...(!isNaN(minIv) && minIv >= 1 ? { min_interval_days: minIv } : {}),
          ...(!isNaN(maxIv) && maxIv >= 1 ? { max_interval_days: maxIv } : {}),
          seasonal_enabled: this._adaptiveSeasonal,
          sensor_prediction_enabled: this._adaptivePrediction,
        }, { onError: subSaveFailed });
        if (ok !== undefined) this._adaptiveInitial = this._adaptiveSnapshot();
      }

      if (this._warning) {
        // Keep the dialog open on the (now existing) task so a retry is an
        // update, never a second create; the panel still refreshes.
        if (savedTaskId) this._taskId = savedTaskId;
      } else if (this._seriesIndex + 1 < this._series.length) {
        next = this._seriesIndex + 1;
      } else {
        this._open = false;
        this._series = [];
      }
      this.dispatchEvent(new CustomEvent("task-saved"));
    } finally {
      this._loading = false;
    }
    if (next !== undefined) await this._editSeriesItem(next);
  }

  /** A one-time task without its date: the backend refuses it (DRY audit
   *  2026-10-12, BI5-A5), so Save waits for the date. */
  private _missingDueDate(): boolean {
    return this._scheduleType === "one_time" && !this._dueDate;
  }

  /** A time-based task without its interval: the backend refuses it too
   *  (it used to make a manual task of it), so Save waits for the interval
   *  (bug audit 2026-11-08, W8-1). */
  private _missingInterval(): boolean {
    return this._scheduleType === "time_based" && !(parseInt(this._intervalDays, 10) > 0);
  }

  /** "On weekdays" without a day: it was saved, and a task on no weekday
   *  never has a due date, so it read OK for good with no reminder. Save
   *  waits for a day, like the two above (bug audit 2026-11-14, F9-3). The
   *  other calendar kinds always carry their pattern (the nth weekday and
   *  the day of the month have defaults, the calendar entity is checked on
   *  save). */
  private _missingWeekdays(): boolean {
    return this._scheduleType === "weekdays" && this._weekdays.length === 0;
  }

  /** What Save waits for: a name and the schedule's own date, interval or
   *  weekdays. */
  private _incomplete(): boolean {
    return !this._name.trim() || this._missingDueDate() || this._missingInterval() || this._missingWeekdays();
  }

  /** The schedule type picked in the form. Switching to time-based seeds
   *  the interval the Add rule choice gives: the field it shows starts
   *  empty for a task that had none (bug audit 2026-11-08, W8-1). */
  private _setScheduleType(value: string): void {
    if (value === "time_based" && !(parseInt(this._intervalDays, 10) > 0)) this._intervalDays = "30";
    this._scheduleType = value;
    // A type picked by hand starts over: the date of a one-time task rides
    // a sensor rule only as long as the task is left as it was loaded.
    this._keepsDate = false;
  }

  /** The date a sensor-based task keeps from being a one-time task. A safety
   *  interval takes its place (a task has one schedule). */
  private _keptDueDate(): string {
    return this._showsKeptDate() ? this._dueDate : "";
  }

  /** Its field stays while it is emptied, so the date can be typed anew. */
  private _showsKeptDate(): boolean {
    return this._keepsDate && this._scheduleType === "sensor_based" && !(parseInt(this._intervalDays, 10) > 0);
  }

  /** The task/create | task/update message from the form (validated above). */
  private _savePayload(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      type: this._taskId
        ? "maintenance_supporter/task/update"
        : "maintenance_supporter/task/create",
      entry_id: this._entryId,
      name: this._name,
      task_type: this._type,
      schedule_type: this._scheduleType,
      // `0` is a legal, meaningful value — "no due-soon window, go straight
      // from ok to overdue" (backend range is 0–365). The old
      // `parseInt(...) || 7` treated it as falsy and silently rewrote a
      // stored 0 to 7 on EVERY save, even when the user never touched the
      // field. Same class as bug #42, but worse: it needed no user action.
      // Only a genuinely unparseable field falls back, and to the
      // configured default rather than a hardcoded 7.
      warning_days: Number.isNaN(parseInt(this._warningDays, 10))
        ? this.defaultWarningDays
        : Math.max(0, parseInt(this._warningDays, 10)),
    };
    const ecd = this._earliestCompletionDays.trim();
    data.earliest_completion_days = ecd === "" ? null : Math.max(0, parseInt(ecd, 10) || 0);

    if (this._taskId) data.task_id = this._taskId;

    if (this._scheduleType === "one_time") {
      data.due_date = this._dueDate || null;
      data.interval_days = null;
    } else if (CALENDAR_KINDS.includes(this._scheduleType)) {
      // Calendar kinds are sent as the nested schedule; the backend prefers
      // it over the flat fields and clears any stale interval/due_date.
      data.schedule = { ...this._buildSchedule(), ...this._recurrenceExtras() };
      data.interval_days = null;
      if (this._taskId) data.due_date = null;
    } else {
      // Switching away from one-time clears the stale due_date on edit; a
      // one-time task with a sensor rule sends its date back and stays one.
      if (this._taskId) data.due_date = this._keptDueDate() || null;
      if (this._scheduleType !== "manual" && this._intervalDays) {
        data.interval_days = parseInt(this._intervalDays, 10);
        data.interval_unit = this._intervalUnit;
        data.interval_anchor = this._intervalAnchor;
        // Season / finite-series ride a minimal nested schedule alongside the
        // flat interval fields; the backend carries them onto the interval it
        // derives from the flat fields (they can't be expressed flatly).
        // Always send an authoritative nested schedule for interval tasks so
        // an edit that clears season/ends actually clears them.
        if (this._scheduleType === "time_based") {
          data.schedule = { kind: "interval", ...this._recurrenceExtras() };
        }
      } else if (this._taskId) {
        data.interval_days = null;
        data.interval_anchor = "completion";
      }
    }

    data.notes = this._notes || null;
    data.documentation_url = this._documentationUrl || null;
    data.custom_icon = this._customIcon || null;
    // #185: null clears the override (the update path pops the key).
    data.notify_icon = this._notifyIcon.trim() || null;
    // #252: null = the standard texts (the update path pops the key).
    data.notification_texts = cleanNotificationTexts(this._notifyTexts);
    data.priority = this._priority;
    data.labels = this._labels
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    // D#183: always sent — [] clears the mirror targets. #231: with default
    // lists the choice decides (other lists left empty = none); without, the
    // picker alone, and an opt-out made earlier stays.
    const mirror = this._mirrorChoice();
    data.mirror_todo_entities = mirror.entities;
    data.mirror_todo_use_default = mirror.useDefault;
    data.enabled = this._enabled;
    if (!this._taskId || this._lastPerformed !== this._loadedLastPerformed) {
      data.last_performed = this._lastPerformed || null;
    }
    data.nfc_tag_id = this._nfcTagId || null;
    data.require_tag_scan = this._requireTagScan;
    data.allow_skip = this._allowSkip;
    // D#229: null clears the rule (an entity without a state is no rule).
    // D#240: the options only when set.
    const holdMinutes = parseInt(this._completeWhenFor, 10);
    data.complete_when = this._completeWhenEntity && this._completeWhenState.trim()
      ? {
          entity_id: this._completeWhenEntity,
          to_state: this._completeWhenState.trim(),
          ...(this._completeWhenAnyTime ? { any_time: true } : {}),
          ...(holdMinutes > 0 ? { for_minutes: holdMinutes } : {}),
        }
      : null;
    data.notify_enabled = this._notifyEnabled;
    data.reading_unit = this._readingUnit.trim() || null;
    // #161 phase 2: always sent — [] clears the slots (single-value task).
    // Sent as hydrated even when the editor is hidden (type != reading), so
    // a no-op edit never wipes stored slots (the #42/#50 wipe class).
    data.readings = cleanReadingSlots(this._readings);
    // Task phases (#139): always sent — null clears a removed cycle.
    {
      const defs: Record<string, unknown> = {};
      for (const d of this._phaseDefs) {
        if (!d.name.trim()) continue;
        const def: Record<string, unknown> = { ...d.carry, name: d.name.trim() };
        const items = d.checklistText.split("\n").map((s) => s.trim()).filter(Boolean);
        if (items.length) def.checklist = items;
        const links: TaskPartLink[] = [];
        if (d.partId) {
          const qty = parseFloat(d.partQty);
          links.push({ part_id: d.partId, quantity: Number.isFinite(qty) && qty > 0 ? qty : 1 });
        }
        // entry_id travels only when present (a shared pool, #111) — an
        // own-part link stays byte-identical to what shipped before.
        for (const l of d.extraParts) {
          links.push(
            l.entry_id
              ? { part_id: l.part_id, quantity: l.quantity, entry_id: l.entry_id }
              : { part_id: l.part_id, quantity: l.quantity },
          );
        }
        if (links.length) def.consumes_parts = links;
        // Override on → send the list, EMPTY included ("demands nothing");
        // off → omit the key so the task-level list falls through.
        if (d.reqOverride) def.required_completion_fields = [...d.reqFields];
        defs[d.id] = def;
      }
      const seq = this._phaseSeq.filter((id) => id in defs);
      data.phases = Object.keys(defs).length && seq.length ? defs : null;
      data.phase_sequence = data.phases ? seq : null;
    }
    // Only send when a picker was actually rendered. A failed parts load
    // leaves both lists empty, and sending [] then would silently wipe links
    // the user never saw. entry_id is written ONLY for a foreign pick, so an
    // own-parts task saves byte-identically to before (#111).
    if (this.parts.length || this._foreignOwners.length) {
      data.consumes_parts = Object.values(this._consumesParts).map((l) =>
        l.entry_id
          ? { part_id: l.part_id, quantity: l.quantity, entry_id: l.entry_id }
          : { part_id: l.part_id, quantity: l.quantity },
      );
    }
    if (!this._taskId || this._responsibleUserId !== this._loadedResponsibleUserId) {
      data.responsible_user_id = this._responsibleUserId;
    }
    data.assignee_pool = this._assigneePool;
    data.required_completion_fields = this._requiredCompletion;
    data.rotation_strategy =
      this._assigneePool.length >= 2 && this._rotationStrategy
        ? this._rotationStrategy
        : null;
    // D#284: the days of a by-weekday rotation, for the people it is shared
    // with; kept under another rotation, so switching back finds them.
    data.weekday_assignees = data.rotation_strategy ? cleanWeekdays(this._weekdayAssignees, this._assigneePool) : null;

    if (this._scheduleType === "sensor_based" && this._triggerType === "compound") {
      // Compound: a group of conditions joined by AND/OR. Each condition
      // carries its own entity + type + params; the top-level entity picker
      // does not apply here.
      const conditions = this._compoundConditions
        .map(draftToCondition)
        .filter((c): c is TriggerConfig => c !== null);
      if (conditions.length > 0) {
        const triggerConfig: TriggerConfig = {
          type: "compound",
          compound_logic: this._compoundLogic,
          conditions,
        };
        if (this._autoCompleteOnRecovery) triggerConfig.auto_complete_on_recovery = true;
        if (this._triggerCombinator === "all") triggerConfig.trigger_combinator = "all";
        if (this._triggerDetailAttribute) triggerConfig.detail_attribute = this._triggerDetailAttribute;
        data.trigger_config = triggerConfig;
      } else if (this._taskId) {
        data.trigger_config = null;
      }
    } else if (this._scheduleType === "sensor_based" && this._triggerEntityId) {
      const entityIds = this._triggerEntityIds.length > 0
        ? this._triggerEntityIds
        : [this._triggerEntityId];
      const triggerConfig: TriggerConfig = {
        entity_id: entityIds[0],
        entity_ids: entityIds,
        type: this._triggerType,
      };
      // The per-type fields: the same rules a compound condition uses.
      applyTypeFields(triggerConfig, this._typeFields());
      // D#229: holding until done and completing on recovery are one choice.
      if (this._holdUntilDone && this._endsByItself()) triggerConfig.trigger_hold_until_done = true;
      else if (this._autoCompleteOnRecovery) triggerConfig.auto_complete_on_recovery = true;
      if (this._triggerCombinator === "all") triggerConfig.trigger_combinator = "all";
      if (this._triggerDetailAttribute) triggerConfig.detail_attribute = this._triggerDetailAttribute;
      Object.assign(triggerConfig, this._ownRuleFields(entityIds));

      data.trigger_config = triggerConfig;
    } else if (this._taskId) {
      data.trigger_config = null;
    }

    // Schedule time only sent when feature is enabled — null clears.
    // Every date-driven kind takes one (#168), not only the interval; an
    // unticked checkbox (or a ticked one with an empty picker) clears it.
    if (this.scheduleTimeEnabled && SCHEDULE_TIME_KINDS.includes(this._scheduleType)) {
      const t = this._scheduleTimeOn ? this._scheduleTime.trim() : "";
      data.schedule_time = /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : null;
    }

    if (this.checklistsEnabled) {
      const items = this._checklistText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 100);
      data.checklist = items.length ? items : null;
    }

    // v1.3.0: on_complete_action + quick_complete_defaults (gated; the
    // action also when the task already had one — 2.95)
    if (this.completionActionsEnabled || this._actionPresent) {
      const svc = this._actionService.trim();
      if (svc && /^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(svc)) {
        const action: Record<string, unknown> = { service: svc };
        const tgt = this._actionTargetEntity.trim();
        if (this._actionTargetStored && tgt === this._actionTargetInitial) {
          action.target = JSON.parse(JSON.stringify(this._actionTargetStored));
        } else if (tgt) {
          action.target = { entity_id: tgt };
        }
        const dataDict = this._buildActionData();
        if (Object.keys(dataDict).length > 0) {
          action.data = dataDict;
        }
        if (this._actionSkipAuto) action.skip_auto = true;
        data.on_complete_action = action;
      } else {
        data.on_complete_action = null;
      }
    }
    {
      // #233: off is null; on is the prefill, an empty object for none.
      const qcd: Record<string, unknown> = {};
      if (this._qcNotes.trim()) qcd.notes = this._qcNotes.trim();
      const cost = parseFloat(this._qcCost);
      if (!isNaN(cost)) qcd.cost = cost;
      const dur = parseDurationMinutes(this._qcDuration);
      if (dur !== null) qcd.duration = dur;
      if (this._qcFeedback) qcd.feedback = this._qcFeedback;
      data.quick_complete_defaults = this._quickOn ? qcd : null;
    }

    return data;
  }

  private _close(): void {
    this._open = false;
    this._series = [];
    this._warning = "";
    if (this._pickerProbeTimer !== undefined) {
      clearTimeout(this._pickerProbeTimer);
      this._pickerProbeTimer = undefined;
    }
    this._pickerProbeStrikes = 0;
  }

  private _renderTriggerFields() {
    if (this._scheduleType !== "sensor_based") return nothing;
    const L = this._lang;

    const isCompound = this._triggerType === "compound";
    return html`
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${t("trigger_type", L)}</label>`}
        ${selectField({ label: t("trigger_type", L), value: this._triggerType, onChange: (e: Event) => {
          this._triggerType = (e.target as HTMLSelectElement).value as TriggerType;
          this._seedUpdateRule();
        } }, html`
          ${TRIGGER_TYPE_KEYS_WITH_COMPOUND.map(
            (key) => html`<option value=${key} ?selected=${key === this._triggerType}>${triggerTypeLabel(key, L)}</option>`
          )}
        `)}
      </div>
      ${isCompound ? this._renderCompoundEditor() : html`
        ${this._entityPickerFallback ? html`
          <ms-textfield
            label="${t("entity_id", L)} (${t("comma_separated", L)})"
            .value=${this._triggerEntityIds.length > 0 ? this._triggerEntityIds.join(", ") : this._triggerEntityId}
            @input=${(e: Event) => {
              const raw = (e.target as HTMLInputElement).value;
              const ids = raw.split(",").map((s: string) => s.trim()).filter(Boolean);
              this._triggerEntityId = ids[0] || "";
              this._triggerEntityIds = ids;
              this._seedUpdateRule();
              if (ids[0]) this._fetchEntityAttributes(ids[0]);
            }}
          ></ms-textfield>
        ` : html`
        <ha-form
          class="entity-picker-form"
          .hass=${this.hass}
          .schema=${[{
            name: "trigger_entities",
            selector: { entity: { multiple: true, domain: TRIGGER_PICKER_DOMAINS } },
          }]}
          .data=${{
            trigger_entities: this._triggerEntityIds.length > 0
              ? this._triggerEntityIds
              : this._triggerEntityId ? [this._triggerEntityId] : [],
          }}
          .computeLabel=${() => t("entity_id", L)}
          @value-changed=${(e: CustomEvent) => {
            const ids = ((e.detail.value as { trigger_entities?: string[] }).trigger_entities || []).filter(Boolean);
            this._triggerEntityId = ids[0] || "";
            this._triggerEntityIds = ids;
            this._seedUpdateRule();
            if (ids[0]) this._fetchEntityAttributes(ids[0]);
            else this._fetchEntityAttributes("");
          }}
        ></ha-form>`}
        ${this._triggerEntityIds.length > 1 ? html`
          <div class="select-row">
            ${selectIsHa() ? nothing : html`<label>${t("entity_logic", L)}</label>`}
            ${selectField({ label: t("entity_logic", L), value: this._triggerEntityLogic, onChange: (e: Event) => (this._triggerEntityLogic = (e.target as HTMLSelectElement).value as "any" | "all") }, html`
              <option value="any" ?selected=${this._triggerEntityLogic === "any"}>${t("entity_logic_any", L)}</option>
              <option value="all" ?selected=${this._triggerEntityLogic === "all"}>${t("entity_logic_all", L)}</option>
            `)}
          </div>
        ` : nothing}
        ${this._renderAttributeSelect({
          label: t("attribute_optional", L),
          value: this._triggerAttribute,
          suggested: this._suggestedAttributes,
          available: this._availableAttributes,
          onSelect: (v) => (this._triggerAttribute = v),
        })}
        ${this._renderTriggerTypeFields()}
        ${this._renderTriggerLiveHint()}
      `}
      ${this._renderDetailAttributeSelect(L)}
      ${this._endsByItself() ? this._renderTriggerEnd(L) : html`
        ${checkField({ checked: this._autoCompleteOnRecovery, onChange: (e: Event) => (this._autoCompleteOnRecovery = (e.target as HTMLInputElement).checked) }, html`${t("auto_complete_on_recovery", L)}`)}
        <div class="field-help">${t("auto_complete_on_recovery_help", L)}</div>
      `}
      <ms-textfield
        label="${t("safety_interval", L)}"
        type="number"
        .value=${this._intervalDays}
        @input=${(e: Event) => (this._intervalDays = (e.target as HTMLInputElement).value)}
      ></ms-textfield>
      ${this._intervalDays ? this._renderUnitSelect() : nothing}
      ${this._intervalDays
        ? html`
            <div class="select-row">
              ${selectIsHa() ? nothing : html`<label>${t("trigger_combinator", L)}</label>`}
              ${selectField({ label: t("trigger_combinator", L), value: this._triggerCombinator, onChange: (e: Event) => (this._triggerCombinator = (e.target as HTMLSelectElement).value as "any" | "all") }, html`
                <option value="any" ?selected=${this._triggerCombinator === "any"}>${t("trigger_combinator_any", L)}</option>
                <option value="all" ?selected=${this._triggerCombinator === "all"}>${t("trigger_combinator_all", L)}</option>
              `)}
            </div>
          `
        : nothing}
    `;
  }

  /** Immutably patch one compound condition and trigger a re-render. */
  private _patchCondition(index: number, patch: Partial<CompoundConditionDraft>): void {
    this._compoundConditions = this._compoundConditions.map((c, i) =>
      i === index ? { ...c, ...patch } : c
    );
  }

  private _addCondition(): void {
    this._compoundConditions = [...this._compoundConditions, emptyCondition()];
  }

  private _removeCondition(index: number): void {
    this._compoundConditions = this._compoundConditions.filter((_, i) => i !== index);
    // Beta: a compound down to one condition is a plain sensor rule again
    // (the backend refuses a compound with fewer than two).
    if (this.betaEditor && this._compoundConditions.length === 1) this._flattenCompound();
  }

  private _flattenCompound(): void {
    const [only] = this._compoundConditions;
    if (!only) return;
    const ids = only.entityIds.split(",").map((s) => s.trim()).filter(Boolean);
    const { entityIds: _ids, carry, ...fields } = only;
    this._compoundConditions = [];
    this._setTypeFields(fields);
    this._triggerEntityId = ids[0] || "";
    this._triggerEntityIds = ids;
    // The condition's own settings are the flat rule's fields again
    // (_ownRuleFields; bug audit 2026-11-08, E8-2).
    this._triggerEntityLogic = carry.entity_logic === "all" ? "all" : "any";
    this._triggerBaselineValue = carry.trigger_baseline_value?.toString() || "";
    this._triggerRuntimeMaxSession = carry.trigger_runtime_max_session_seconds?.toString() || "";
    if (ids[0]) void this._fetchEntityAttributes(ids[0]);
  }

  /** The rule's own settings beside its per-type fields: how its entities
   *  combine, the counting start value (#102) and the session cap (#149).
   *  A flat rule saves them, a compound condition keeps them in its carry
   *  (the backend's conditions read them); combining two rules dropped them
   *  (bug audit 2026-11-08, E8-2). Holding until done is not one of them:
   *  it is a plain rule's, the server drops it from a condition (D#229). */
  private _ownRuleFields(entityIds: string[]): Partial<TriggerConfig> {
    const own: Partial<TriggerConfig> = {};
    // Multi-entity: store entity_logic for all trigger types
    if (entityIds.length > 1) own.entity_logic = this._triggerEntityLogic;
    if (this._triggerType === "counter" && this._triggerDeltaMode && this._triggerBaselineValue) {
      // #102: optional counting start value ("last service was at X").
      // Empty = count from the reading at creation / keep the live
      // baseline; the backend clears stale Store state when it changes.
      const b = parseFloat(this._triggerBaselineValue);
      if (!isNaN(b) && b >= 0) own.trigger_baseline_value = b;
    } else if (this._triggerType === "runtime" && this._triggerRuntimeMaxSession) {
      // #149: per-session cap (seconds) against sensors stuck ON.
      const v = parseInt(this._triggerRuntimeMaxSession, 10);
      if (!isNaN(v) && v > 0) own.trigger_runtime_max_session_seconds = v;
    }
    return own;
  }

  /** Compound trigger editor: AND/OR logic + a list of inline conditions. */
  private _renderCompoundEditor() {
    const L = this._lang;
    return html`
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${t("compound_logic", L)}</label>`}
        ${selectField({ label: t("compound_logic", L), value: this._compoundLogic, onChange: (e: Event) => (this._compoundLogic = (e.target as HTMLSelectElement).value as "AND" | "OR") }, html`
          <option value="AND" ?selected=${this._compoundLogic === "AND"}>${t("compound_logic_and", L)}</option>
          <option value="OR" ?selected=${this._compoundLogic === "OR"}>${t("compound_logic_or", L)}</option>
        `)}
      </div>
      <div class="field-help">${t("compound_help", L)}</div>
      ${this._compoundConditions.length === 0
        ? html`<div class="field-help">${t("compound_no_conditions", L)}</div>`
        : this._compoundConditions.map((c, i) => this._renderCondition(c, i))}
      <button type="button" class="secondary-btn" @click=${() => this._addCondition()}>
        + ${t("compound_add_condition", L)}
      </button>
    `;
  }

  /** One compound condition row: entity + sub-type + type-specific params. */
  private _renderCondition(c: CompoundConditionDraft, i: number) {
    const L = this._lang;
    const num = i + 1;
    return html`
      <div class="compound-condition">
        <div class="compound-condition-head">
          <span class="compound-condition-title">${t("compound_condition", L)} ${num}</span>
          <button
            type="button"
            class="icon-btn"
            title="${t("compound_remove_condition", L)}"
            @click=${() => this._removeCondition(i)}
          >✕</button>
        </div>
        ${this._entityPickerFallback ? html`
          <ms-textfield
            label="${t("entity_id", L)} (${t("comma_separated", L)})"
            .value=${c.entityIds}
            @input=${(e: Event) => this._patchCondition(i, { entityIds: (e.target as HTMLInputElement).value })}
          ></ms-textfield>
        ` : html`
        <ha-form
          class="entity-picker-form"
          .hass=${this.hass}
          .schema=${[{
            name: "condition_entities",
            selector: { entity: { multiple: true, domain: TRIGGER_PICKER_DOMAINS } },
          }]}
          .data=${{ condition_entities: c.entityIds.split(",").map((s) => s.trim()).filter(Boolean) }}
          .computeLabel=${() => t("entity_id", L)}
          @value-changed=${(e: CustomEvent) => {
            const ids = ((e.detail.value as { condition_entities?: string[] }).condition_entities || []).filter(Boolean);
            this._patchCondition(i, { entityIds: ids.join(", ") });
          }}
        ></ha-form>`}
        ${this._renderConditionAttribute(c, i)}
        <div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${t("trigger_type", L)}</label>`}
          ${selectField({ label: t("trigger_type", L), value: c.type, onChange: (e: Event) => this._patchCondition(i, { type: (e.target as HTMLSelectElement).value as TriggerType }) }, html`
            ${TRIGGER_TYPE_KEYS.map(
              (key) => html`<option value=${key} ?selected=${key === c.type}>${triggerTypeLabel(key, L)}</option>`
            )}
          `)}
        </div>
        ${this._renderConditionTypeFields(c, i)}
      </div>
    `;
  }

  /** D#229: a plain state-change trigger with one transition and a from- or
   *  to-state is a latch that ends by itself when the state ends — the one
   *  trigger that can instead hold until the task is done. */
  /** The rule being edited, as far as what ends it goes. */
  private _endShape() {
    return {
      type: this._triggerType,
      trigger_target_changes: this._triggerTargetChanges === "" ? undefined : Number(this._triggerTargetChanges),
      trigger_from_state: this._triggerFromState.trim(),
      trigger_to_state: this._triggerToState.trim(),
    };
  }

  private _isStateLatch(): boolean {
    return isStateLatch(this._endShape());
  }

  /** D#229: the triggers that end by themselves and so may instead hold
   *  until the task is done: the state latch, a threshold (the value back in
   *  range) and a date from a sensor (a later date reported). A counter and
   *  a runtime only end with a completion (helpers/completes-itself). */
  private _endsByItself(): boolean {
    return canHoldUntilDone(this._endShape());
  }

  /** D#229: what happens when the trigger ends by itself — the task goes back
   *  to OK, is recorded as done (#53), or stays triggered until someone (or
   *  its Done when entity) completes it. One choice: the last two exclude
   *  each other, the server refuses both. */
  private _renderTriggerEnd(L: string) {
    const end = this._holdUntilDone ? "hold" : this._autoCompleteOnRecovery ? "done" : "ok";
    const labels = { ok: "trigger_end_ok", done: "trigger_end_done", hold: "trigger_end_hold" } as const;
    const choose = (v: keyof typeof labels) => {
      this._autoCompleteOnRecovery = v === "done";
      this._holdUntilDone = v === "hold";
    };
    const latch = this._isStateLatch();
    const title = t(latch ? "trigger_end" : this._triggerType === "due_date" ? "trigger_end_date" : "trigger_end_value", L);
    return html`
      <div class="trigger-end" role="radiogroup" aria-label=${title}>
        <div class="field-label">${title}</div>
        ${(Object.keys(labels) as Array<keyof typeof labels>).map((v) => html`
          <label class="trigger-end-option">
            <input type="radio" name="trigger-end" value=${v} .checked=${end === v} @change=${() => choose(v)} />
            ${t(labels[v], L)}
          </label>
        `)}
        ${end === "done" ? html`<div class="field-help">${t("auto_complete_on_recovery_help", L)}</div>` : nothing}
        ${end === "hold" ? html`<div class="field-help">${t(latch ? "trigger_end_hold_help" : "trigger_end_hold_help_level", L)}</div>` : nothing}
      </div>
    `;
  }

  /** D#229: the task completes itself when one entity changes to a state
   *  while the task is due (the washer's door opens). A new entity clears
   *  the state, which belonged to the old one. D#240: also when not due
   *  (every run of the robot vacuum counts), and the state may have to hold
   *  for some minutes first. */
  private _renderCompleteWhen(L: string) {
    return html`
      <div class="field complete-when-field">
        ${this._entityPickerFallback ? html`
          <ms-textfield
            label="${t("complete_when", L)}"
            placeholder="binary_sensor.washer_door"
            .value=${this._completeWhenEntity}
            @input=${(e: Event) => (this._completeWhenEntity = (e.target as HTMLInputElement).value.trim())}
          ></ms-textfield>
        ` : html`
          <ha-form
            class="entity-picker-form"
            .hass=${this.hass}
            .schema=${[{ name: "complete_when", selector: { entity: {} } }]}
            .data=${{ complete_when: this._completeWhenEntity }}
            .computeLabel=${() => t("complete_when", L)}
            @value-changed=${(e: CustomEvent) => {
              const id = ((e.detail.value as { complete_when?: string }).complete_when || "").trim();
              if (id !== this._completeWhenEntity) this._completeWhenState = "";
              this._completeWhenEntity = id;
            }}
          ></ha-form>`}
        ${this._completeWhenEntity ? this._renderStateField({
          label: t("complete_when_state", L),
          value: this._completeWhenState,
          entityId: this._completeWhenEntity,
          onInput: (v) => (this._completeWhenState = v),
        }) : nothing}
        ${this._completeWhenEntity ? html`
          <ms-textfield
            class="complete-when-for"
            label="${t("for_at_least_minutes", L)}"
            type="number"
            min="0"
            max=${COMPLETE_WHEN_FOR_MINUTES_RANGE[1]}
            .value=${this._completeWhenFor}
            @input=${(e: Event) => (this._completeWhenFor = (e.target as HTMLInputElement).value)}
          ></ms-textfield>
          ${checkField({ cls: "req-option complete-when-any-time", checked: this._completeWhenAnyTime, onChange: (e: Event) => (this._completeWhenAnyTime = (e.target as HTMLInputElement).checked) }, html`<span>${t("complete_when_any_time", L)}</span>`)}
        ` : nothing}
        <div class="field-help">${t("complete_when_help", L)}</div>
      </div>
    `;
  }

  /** State field bound to an entity (#129 follow-up): HA's state selector
   *  suggests the entity's known states instead of free text. Falls back to
   *  the plain textfield without an entity or when the pickers are broken in
   *  this context (same _entityPickerFallback flag). */
  private _renderStateField(args: {
    label: string;
    value: string;
    entityId: string;
    onInput: (v: string) => void;
  }) {
    if (this._entityPickerFallback || !args.entityId) {
      return html`
        <ms-textfield
          label=${args.label}
          .value=${args.value}
          @input=${(e: Event) => args.onInput((e.target as HTMLInputElement).value)}
        ></ms-textfield>
      `;
    }
    return html`
      <ha-form
        class="state-picker-form"
        .hass=${this.hass}
        .schema=${[{ name: "s", selector: { state: { entity_id: args.entityId } } }]}
        .data=${{ s: args.value }}
        .computeLabel=${() => args.label}
        @value-changed=${(e: CustomEvent) =>
          args.onInput(((e.detail.value as { s?: string }).s || "").trim())}
      ></ha-form>
    `;
  }

  /** Multi-state variant for runtime ON-states — keeps the internal
   *  comma-string representation so the save path stays unchanged. */
  private _renderOnStatesField(args: { value: string; entityId: string; onInput: (v: string) => void }) {
    const L = this._lang;
    if (this._entityPickerFallback || !args.entityId) {
      return html`
        <ms-textfield
          label="${t("runtime_on_states", L)}"
          placeholder="on"
          .value=${args.value}
          @input=${(e: Event) => args.onInput((e.target as HTMLInputElement).value)}
        ></ms-textfield>
      `;
    }
    return html`
      <ha-form
        class="state-picker-form"
        .hass=${this.hass}
        .schema=${[{ name: "s", selector: { state: { entity_id: args.entityId, multiple: true } } }]}
        .data=${{ s: (args.value || "").split(",").map((x) => x.trim()).filter(Boolean) }}
        .computeLabel=${() => t("runtime_on_states", L)}
        @value-changed=${(e: CustomEvent) =>
          args.onInput((((e.detail.value as { s?: string[] }).s) || []).join(", "))}
      ></ha-form>
    `;
  }

  /** Adaptive-scheduling tuning (parity with the options flow's adaptive
   *  step). Hidden for one-time/manual tasks — there is no recurrence to
   *  adapt. Collapsed unless adaptive is already enabled. */
  private _renderAdaptiveSection(L: string) {
    if (this._scheduleType === "one_time" || this._scheduleType === "manual") return nothing;
    if (!this.adaptiveFeature && !this._adaptiveWasEnabled) return nothing;
    return html`
      ${collapsible({ cls: "adaptive-section", open: this._adaptiveOpen, header: t("adaptive_section_title", L) }, html`
        ${checkField({ checked: this._adaptiveEnabled, onChange: (e: Event) => (this._adaptiveEnabled = (e.target as HTMLInputElement).checked) }, html`${t("adaptive_enabled", L)}`)}
        ${this._adaptiveEnabled ? html`
          <ms-textfield
            label="${t("adaptive_min_interval", L)}"
            type="number"
            min="1"
            .value=${this._adaptiveMin}
            @input=${(e: Event) => (this._adaptiveMin = (e.target as HTMLInputElement).value)}
          ></ms-textfield>
          <ms-textfield
            label="${t("adaptive_max_interval", L)}"
            type="number"
            min="1"
            .value=${this._adaptiveMax}
            @input=${(e: Event) => (this._adaptiveMax = (e.target as HTMLInputElement).value)}
          ></ms-textfield>
          <ms-textfield
            label="${t("adaptive_ewa_alpha", L)}"
            type="number"
            min=${EWA_ALPHA_RANGE[0]}
            max=${EWA_ALPHA_RANGE[1]}
            step="0.1"
            .value=${this._adaptiveAlpha}
            @input=${(e: Event) => (this._adaptiveAlpha = (e.target as HTMLInputElement).value)}
          ></ms-textfield>
          ${this.seasonalFeature ? html`${checkField({ checked: this._adaptiveSeasonal, onChange: (e: Event) => (this._adaptiveSeasonal = (e.target as HTMLInputElement).checked) }, html`${t("adaptive_seasonal_enabled", L)}`)}` : nothing}
          ${checkField({ checked: this._adaptivePrediction, onChange: (e: Event) => (this._adaptivePrediction = (e.target as HTMLInputElement).checked) }, html`${t("adaptive_prediction_enabled", L)}`)}
        ` : nothing}
      `)}
    `;
  }

  /** Shared attribute selector: "use entity state" + suggested★ + remaining
   *  attributes (non-numeric flagged), textfield fallback when none known. */
  private _renderAttributeSelect(cfg: {
    label: string;
    value: string;
    suggested: string[];
    available: { name: string; numeric: boolean }[];
    onSelect: (value: string) => void;
  }) {
    const L = this._lang;
    if (cfg.available.length > 0) {
      return html`
        <div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${cfg.label}</label>`}
          ${selectField({ label: cfg.label, value: cfg.value, onChange: (e: Event) => cfg.onSelect((e.target as HTMLSelectElement).value) }, html`
            <option value="" ?selected=${!cfg.value}>${t("use_entity_state", L)}</option>
            ${cfg.suggested.map(
              (attr) => html`<option value=${attr} ?selected=${attr === cfg.value}>${attr} ★</option>`
            )}
            ${cfg.available
              .filter((a) => !cfg.suggested.includes(a.name))
              .map(
                (a) => html`<option value=${a.name} ?selected=${a.name === cfg.value}>${a.name}${a.numeric ? "" : " (non-numeric)"}</option>`
              )}
          `)}
        </div>
      `;
    }
    return html`
      <ms-textfield
        label="${cfg.label}"
        .value=${cfg.value}
        @input=${(e: Event) => cfg.onSelect((e.target as HTMLInputElement).value.trim())}
      ></ms-textfield>
    `;
  }

  /** #228: Show with the task — an attribute of the watched entities (every
   *  condition's for a compound trigger) whose value says what the active
   *  trigger is about: which medicine runs low. Any attribute, numeric or
   *  not, each with its value now; a text field while none are known. */
  private _renderDetailAttributeSelect(L: string) {
    const ids = this._triggerType === "compound"
      ? this._compoundConditions.flatMap((c) => c.entityIds.split(",").map((s) => s.trim()).filter(Boolean))
      : (this._triggerEntityIds.length ? this._triggerEntityIds : [this._triggerEntityId]).filter(Boolean);
    if (!ids.length) return nothing;
    const states = this.hass?.states ?? {};
    const names = new Map<string, string>(); // attribute → its value now, for the label
    for (const id of ids) {
      this._fetchConditionAttributes(id);
      for (const a of this._conditionAttrOptions[id]?.available ?? []) {
        if (!names.has(a.name)) names.set(a.name, attributePreview(states[id]?.attributes?.[a.name]));
      }
    }
    const value = this._triggerDetailAttribute;
    if (value && !names.has(value)) names.set(value, "");
    const label = t("trigger_detail_attribute", L);
    const field = names.size
      ? html`
        <div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${label}</label>`}
          ${selectField({ label: label, cls: "detail-attribute-select", value: value, onChange: (e: Event) => (this._triggerDetailAttribute = (e.target as HTMLSelectElement).value) }, html`
            <option value="" ?selected=${!value}>${t("trigger_detail_none", L)}</option>
            ${[...names.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, now]) =>
              html`<option value=${name} ?selected=${name === value}>${now ? `${name}: ${now}` : name}</option>`)}
          `)}
        </div>`
      : html`
        <ms-textfield class="detail-attribute-input" label=${label} .value=${value}
          @input=${(e: Event) => (this._triggerDetailAttribute = (e.target as HTMLInputElement).value.trim())}></ms-textfield>`;
    return html`${field}<div class="field-help">${t("trigger_detail_attribute_help", L)}</div>`;
  }

  /** Environmental attribute — the same live-fetched dropdown the flat and
   *  compound attribute fields use, keyed by the environmental entity. */
  private _renderEnvironmentalAttribute(L: string) {
    this._fetchConditionAttributes(this._environmentalEntity);
    const opts = this._conditionAttrOptions[this._environmentalEntity];
    return this._renderAttributeSelect({
      label: t("environmental_attribute_optional", L),
      value: this._environmentalAttribute,
      suggested: opts?.suggested ?? [],
      available: opts?.available ?? [],
      onSelect: (v) => (this._environmentalAttribute = v),
    });
  }

  /** Attribute selector for one compound condition — the same live-fetched
   *  dropdown the flat editor has, keyed by the condition's first entity. */
  private _renderConditionAttribute(c: CompoundConditionDraft, i: number) {
    const firstId = c.entityIds.split(",")[0]?.trim() || "";
    if (firstId) this._fetchConditionAttributes(firstId);
    const opts = firstId ? this._conditionAttrOptions[firstId] : undefined;
    return this._renderAttributeSelect({
      label: t("attribute_optional", this._lang),
      value: c.attribute,
      suggested: opts?.suggested ?? [],
      available: opts?.available ?? [],
      onSelect: (v) => this._patchCondition(i, { attribute: v }),
    });
  }

  /** Type-specific inputs for a single compound condition (mirrors the flat
   *  per-type fields, bound to the condition draft). */
  private _renderConditionTypeFields(c: CompoundConditionDraft, i: number) {
    const L = this._lang;
    if (c.type === "threshold") {
      return html`
        <ms-textfield label="${t("trigger_above", L)}" type="number" .value=${c.above}
          @input=${(e: Event) => this._patchCondition(i, { above: (e.target as HTMLInputElement).value })}></ms-textfield>
        <ms-textfield label="${t("trigger_below", L)}" type="number" .value=${c.below}
          @input=${(e: Event) => this._patchCondition(i, { below: (e.target as HTMLInputElement).value })}></ms-textfield>
        <ms-textfield label="${t("trigger_equals", L)}" type="number" .value=${c.equals}
          @input=${(e: Event) => this._patchCondition(i, { equals: (e.target as HTMLInputElement).value })}></ms-textfield>
        <ms-textfield label="${t("trigger_not_equals", L)}" type="number" .value=${c.notEquals}
          @input=${(e: Event) => this._patchCondition(i, { notEquals: (e.target as HTMLInputElement).value })}></ms-textfield>
        <ms-textfield label="${t("for_minutes", L)}" type="number" .value=${c.forMinutes}
          @input=${(e: Event) => this._patchCondition(i, { forMinutes: (e.target as HTMLInputElement).value })}></ms-textfield>
      `;
    }
    if (c.type === "counter") {
      return html`
        <ms-textfield label="${t("target_value", L)}" type="number" .value=${c.targetValue}
          @input=${(e: Event) => this._patchCondition(i, { targetValue: (e.target as HTMLInputElement).value })}></ms-textfield>
        ${checkField({ checked: c.deltaMode, onChange: (e: Event) => this._patchCondition(i, { deltaMode: (e.target as HTMLInputElement).checked }) }, html`${t("delta_mode", L)}`)}
      `;
    }
    if (c.type === "state_change") {
      const condEntity = c.entityIds.split(",")[0]?.trim() || "";
      return html`
        ${this._renderStateField({
          label: t("from_state_optional", L),
          value: c.fromState,
          entityId: condEntity,
          onInput: (v) => this._patchCondition(i, { fromState: v }),
        })}
        ${this._renderStateField({
          label: t("to_state_optional", L),
          value: c.toState,
          entityId: condEntity,
          onInput: (v) => this._patchCondition(i, { toState: v }),
        })}
        <ms-textfield label="${t("target_changes", L)}" type="number" .value=${c.targetChanges}
          @input=${(e: Event) => this._patchCondition(i, { targetChanges: (e.target as HTMLInputElement).value })}></ms-textfield>
        <ms-textfield label="${t("for_minutes", L)}" type="number" .value=${c.forMinutes}
          @input=${(e: Event) => this._patchCondition(i, { forMinutes: (e.target as HTMLInputElement).value })}></ms-textfield>
      `;
    }
    if (c.type === "runtime") {
      const condEntity = c.entityIds.split(",")[0]?.trim() || "";
      return html`
        <ms-textfield label="${t("runtime_hours", L)}" type="number" .value=${c.runtimeHours}
          @input=${(e: Event) => this._patchCondition(i, { runtimeHours: (e.target as HTMLInputElement).value })}></ms-textfield>
        ${this._renderOnStatesField({
          value: c.onStates,
          entityId: condEntity,
          onInput: (v) => this._patchCondition(i, { onStates: v }),
        })}
      `;
    }
    if (c.type === "due_date") {
      return html`
        <ms-textfield label="${t("days_before", L)}" type="number" step="1"
          min=${TRIGGER_DAYS_BEFORE_RANGE[0]} max=${TRIGGER_DAYS_BEFORE_RANGE[1]} .value=${c.daysBefore}
          @input=${(e: Event) => this._patchCondition(i, { daysBefore: (e.target as HTMLInputElement).value })}></ms-textfield>
      `;
    }
    if (c.type === "idle") {
      return this._renderIdleFields(L, c.idleDays, c.idleMode, (patch) => this._patchCondition(i, patch));
    }
    return nothing;
  }

  /** D#275: how many quiet days, and whether quiet means no change or the
   *  entity being unavailable (kept apart: an offline device is not an
   *  idle one). */
  private _renderIdleFields(
    L: string,
    days: string,
    mode: "no_change" | "unavailable",
    onChange: (patch: { idleDays?: string; idleMode?: "no_change" | "unavailable" }) => void,
  ) {
    return html`
      <div class="select-row idle-mode">
        ${selectIsHa() ? nothing : html`<label>${t("idle_mode", L)}</label>`}
        ${selectField({ label: t("idle_mode", L), value: mode, onChange: (e: Event) => onChange({ idleMode: (e.target as HTMLSelectElement).value === "unavailable" ? "unavailable" : "no_change" }) }, html`
          <option value="no_change" ?selected=${mode === "no_change"}>${t("idle_mode_no_change", L)}</option>
          <option value="unavailable" ?selected=${mode === "unavailable"}>${t("idle_mode_unavailable", L)}</option>
        `)}
      </div>
      <ms-textfield class="idle-days" label="${t("idle_days", L)}" type="number" step="1"
        min=${TRIGGER_IDLE_DAYS_RANGE[0]} max=${TRIGGER_IDLE_DAYS_RANGE[1]} .value=${days}
        @input=${(e: Event) => onChange({ idleDays: (e.target as HTMLInputElement).value })}></ms-textfield>
      <div class="field-help">${t(mode === "unavailable" ? "idle_help_unavailable" : "idle_help_no_change", L)}</div>
    `;
  }

  /** Shared interval-unit dropdown (DRY: time-based interval + sensor safety
   *  interval). Bound to _intervalUnit; options localized via unit_* keys. */
  private _renderUnitSelect() {
    const L = this._lang;
    return html`
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${t("interval_unit", L)}</label>`}
        ${selectField({ label: t("interval_unit", L), value: this._intervalUnit, onChange: (e: Event) => (this._intervalUnit = (e.target as HTMLSelectElement).value) }, html`
          ${["days", "weeks", "months", "years"].map(
            (u) => html`<option value=${u} ?selected=${u === this._intervalUnit}>${t("unit_" + u, L)}</option>`
          )}
        `)}
      </div>`;
  }

  private _toggleWeekday(i: number): void {
    this._weekdays = this._weekdays.includes(i)
      ? this._weekdays.filter((d) => d !== i)
      : [...this._weekdays, i];
  }

  /** The draft schedule in engine (Schedule.to_dict) form — MIRRORS the
   *  _save mapping; keep both in sync when adding schedule fields. Null =
   *  nothing to preview (manual, or trigger-only without an interval). */
  private _previewScheduleDict(): Record<string, unknown> | null {
    if (this._scheduleType === "one_time") {
      return this._dueDate ? { kind: "one_time", due_date: this._dueDate } : null;
    }
    if (this._scheduleType === "calendar" && !this._calendarEntity.trim()) return null;
    if (CALENDAR_KINDS.includes(this._scheduleType)) {
      return { ...this._buildSchedule(), ...this._recurrenceExtras() };
    }
    const every = parseInt(this._intervalDays, 10);
    if (this._keptDueDate()) return { kind: "one_time", due_date: this._keptDueDate() };
    if (this._scheduleType === "manual" || !every || every <= 0) return null;
    return {
      kind: "interval",
      every,
      unit: this._intervalUnit,
      anchor: this._intervalAnchor,
      ...this._recurrenceExtras(),
    };
  }

  private static readonly _PREVIEW_RELEVANT = new Set([
    "_open", "_scheduleType", "_intervalDays", "_intervalUnit", "_intervalAnchor",
    "_dueDate", "_keepsDate", "_weekdays", "_nth", "_nthWeekday", "_domDay", "_domLastDay",
    "_domBusiness", "_calOffset", "_calMonths", "_calendarEntity", "_seasonMonths", "_endsMode", "_endsCount",
    "_endsUntil", "_lastPerformed",
  ]);

  protected updated(changed: Map<PropertyKey, unknown>): void {
    super.updated?.(changed);
    this._scheduleEntityPickerProbe();
    for (const key of changed.keys()) {
      if (MaintenanceTaskDialog._PREVIEW_RELEVANT.has(String(key))) {
        this._schedulePreviewRefresh();
        return;
      }
    }
  }

  /** #129 SAFETY NET (not the primary fix): HA's modern pickers resolve data
   *  via Lit context — events that must bubble up to providers on the
   *  <home-assistant> element. A dialog mounted outside that tree gets
   *  pickers that upgrade to an EMPTY shadow root. The root cause is solved
   *  by mounting dialogs inside <home-assistant>'s shadow root
   *  (dialog-mount.ts); this probe remains as defense in depth for unknown
   *  contexts: two consecutive zero-height measurements of the leaf pickers
   *  inside a visible dialog flip the trigger fields back to the
   *  comma-separated text inputs. */
  private _scheduleEntityPickerProbe(): void {
    if (
      this._entityPickerFallback
      || this._pickerProbeTimer !== undefined
      || !this._open
      || this._scheduleType !== "sensor_based"
    ) return;
    this._pickerProbeTimer = setTimeout(() => this._probeEntityPickers(), 1500);
  }

  private _probeEntityPickers(): void {
    this._pickerProbeTimer = undefined;
    if (this._entityPickerFallback || !this._open) return;
    const form = this.shadowRoot?.querySelector<HTMLElement>("ha-form.entity-picker-form");
    const dialogVisible = (this.shadowRoot?.querySelector<HTMLElement>(".content")?.offsetHeight ?? 0) > 0;
    if (!form || !dialogVisible) {
      this._pickerProbeStrikes = 0;
      return;
    }
    // The broken-context signature is subtle: the form (and even a
    // ha-entities-picker wrapper) may keep its label height while the
    // ha-entity-picker LEAVES upgrade to empty shadow roots — so collect the
    // leaf pickers across ALL picker forms and require every one to lay out.
    const collectLeaves = (el: Element | null, out: HTMLElement[], depth = 0): void => {
      if (!el || depth > 10) return;
      if ((el.tagName?.toLowerCase() ?? "") === "ha-entity-picker") out.push(el as HTMLElement);
      for (const root of [el.shadowRoot, el]) {
        if (!root) continue;
        for (const child of Array.from(root.children ?? [])) collectLeaves(child, out, depth + 1);
      }
    };
    const forms = [...(this.shadowRoot?.querySelectorAll<HTMLElement>("ha-form.entity-picker-form") ?? [])];
    const leaves: HTMLElement[] = [];
    for (const f of forms) collectLeaves(f, leaves);
    const broken = leaves.length === 0 || leaves.some((leaf) => leaf.offsetHeight === 0);
    if (form.offsetHeight === 0 || broken) {
      this._pickerProbeStrikes += 1;
      if (this._pickerProbeStrikes >= 2) {
        this._entityPickerFallback = true;
        return;
      }
      this._pickerProbeTimer = setTimeout(() => this._probeEntityPickers(), 700);
    } else {
      this._pickerProbeStrikes = 0;
    }
  }

  private _schedulePreviewRefresh(): void {
    if (this._previewTimer) clearTimeout(this._previewTimer);
    this._previewTimer = setTimeout(() => void this._fetchSchedulePreview(), 300);
  }

  private async _fetchSchedulePreview(): Promise<void> {
    const sched = this._open ? this._previewScheduleDict() : null;
    if (!sched) {
      // A request still in flight must not paint its dates after this
      // (switched to Manual, or the dialog closed — audit 2026-10-17, P-9).
      ++this._previewSeq;
      this._schedulePreview = [];
      this._schedulePreviewEnded = false;
      return;
    }
    const seq = ++this._previewSeq;
    try {
      const res = await this.hass.connection.sendMessagePromise<{
        occurrences: string[];
        series_ended: boolean;
      }>({
        type: "maintenance_supporter/schedule/preview",
        schedule: sched,
        ...(this._lastPerformed ? { last_performed: this._lastPerformed } : {}),
        // The task being edited: its postpone, planned anchor and creation
        // day shape the dates the backend previews (audit 2026-10-17, C-5).
        ...(this._taskId ? { entry_id: this._entryId, task_id: this._taskId } : {}),
      });
      if (seq !== this._previewSeq) return; // a newer edit superseded this
      this._schedulePreview = res.occurrences || [];
      this._schedulePreviewEnded = !!res.series_ended;
    } catch {
      // Transient WS error — keep the last preview instead of flickering.
    }
  }

  private _renderSchedulePreview() {
    if (this._schedulePreview.length === 0) return nothing;
    const L = this._lang;
    const time = this.scheduleTimeEnabled && this._scheduleTimeOn && this._scheduleTime ? ` ${this._scheduleTime}` : "";
    const chips = this._schedulePreview
      .map((iso, i) => {
        const js = new Date(`${iso}T12:00:00`).getDay(); // 0=Sun
        const wd = weekdayName(js === 0 ? 6 : js - 1, L, "short");
        return `${wd} ${formatDate(iso, L)}${i === 0 ? time : ""}`;
      })
      .join(" · ");
    const onTime =
      this._scheduleType === "time_based" && this._intervalAnchor === "completion"
        ? html`<div class="field-help">${t("schedule_preview_ontime", L)}</div>`
        : nothing;
    return html`
      <div class="trigger-live-hint schedule-preview">
        ${t("schedule_preview_title", L)}: ${chips}${this._schedulePreviewEnded
          ? html` <span class="field-help">${t("schedule_preview_ends", L)}</span>`
          : nothing}
        ${onTime}
      </div>
    `;
  }

  /** Build the nested `schedule` object for the selected calendar kind. */
  private _buildSchedule(): Record<string, unknown> {
    const withOffset = (schedule: Record<string, unknown>) => {
      const off = parseInt(this._calOffset, 10) || 0;
      if (off) schedule.offset = Math.max(-SCHEDULE_OFFSET_MAX_DAYS, Math.min(off, SCHEDULE_OFFSET_MAX_DAYS));
      return schedule;
    };
    const withMonths = (schedule: Record<string, unknown>) => {
      if (this._calMonths.length || this._hadCalMonths) {
        schedule.months = [...this._calMonths].sort((a, b) => a - b);
      }
      return withOffset(schedule);
    };
    if (this._scheduleType === "weekdays") {
      return withOffset({ kind: "weekdays", weekdays: [...this._weekdays].sort((a, b) => a - b) });
    }
    if (this._scheduleType === "nth_weekday") {
      return withMonths({
        kind: "nth_weekday",
        nth: parseInt(this._nth, 10),
        weekday: parseInt(this._nthWeekday, 10),
      });
    }
    if (this._scheduleType === "calendar") {
      // #187: once per event of the picked HA calendar entity.
      return withOffset({ kind: "calendar", entity_id: this._calendarEntity.trim() });
    }
    // (#83) "last day" wins over the day number; business rolls weekends back.
    const schedule: Record<string, unknown> = {
      kind: "day_of_month",
      day: this._domLastDay ? -1 : (parseInt(this._domDay, 10) || 1),
    };
    if (this._domBusiness) schedule.business = true;
    return withMonths(schedule);
  }

  /** The season/finite-series extras to attach to a recurring schedule. Empty
   *  values are omitted, so a clean schedule stays clean (and, since the sent
   *  schedule is authoritative, an omitted extra clears a previously-set one). */
  private _recurrenceExtras(): { season_months?: number[]; ends?: { count?: number; until?: string } } {
    const extras: { season_months?: number[]; ends?: { count?: number; until?: string } } = {};
    if (this._seasonMonths.length) extras.season_months = [...this._seasonMonths].sort((a, b) => a - b);
    if (this._endsMode === "count") {
      const n = parseInt(this._endsCount, 10);
      if (n >= 1) extras.ends = { count: n };
    } else if (this._endsMode === "until" && this._endsUntil) {
      extras.ends = { until: this._endsUntil };
    }
    return extras;
  }

  private _toggleCalMonth(m: number): void {
    this._calMonths = this._calMonths.includes(m)
      ? this._calMonths.filter((x) => x !== m)
      : [...this._calMonths, m];
  }

  /** The month restriction of an nth_weekday / day_of_month pattern. */
  private _renderCalMonths() {
    const L = this._lang;
    return html`
      <label class="field-label">${t("recurrence_months_label", L)}</label>
      <div class="field-help">${t("recurrence_months_hint", L)}</div>
      <div class="weekday-chips season-chips cal-month-chips">
        ${monthNames(L).map((name, i) => html`
          <button
            type="button"
            class="season-chip ${this._calMonths.includes(i + 1) ? "selected" : ""}"
            @click=${() => this._toggleCalMonth(i + 1)}
          >${name}</button>`)}
      </div>`;
  }

  private _toggleSeasonMonth(m: number): void {
    this._seasonMonths = this._seasonMonths.includes(m)
      ? this._seasonMonths.filter((x) => x !== m)
      : [...this._seasonMonths, m];
  }

  /** Seasonal window + finite-series end — shown for recurring (interval +
   *  calendar) kinds, where both apply. */
  private _renderRecurrenceExtras() {
    const L = this._lang;
    const recurring = this._scheduleType === "time_based" || CALENDAR_KINDS.includes(this._scheduleType);
    if (!recurring) return nothing;
    const months = monthNames(L);
    return html`
      <label class="field-label">${t("season_window_label", L)}</label>
      <div class="field-help">${t("season_window_hint", L)}</div>
      <div class="weekday-chips season-chips">
        ${months.map((name, i) => html`
          <button
            type="button"
            class="season-chip ${this._seasonMonths.includes(i + 1) ? "selected" : ""}"
            @click=${() => this._toggleSeasonMonth(i + 1)}
          >${name}</button>`)}
      </div>

      <label class="field-label">${t("series_end_label", L)}</label>
      <div class="select-row">
        ${selectField({ label: t("series_end_label", L), value: this._endsMode, onChange: (e: Event) => (this._endsMode = (e.target as HTMLSelectElement).value as "never" | "count" | "until") }, html`
          <option value="never" ?selected=${this._endsMode === "never"}>${t("series_end_never", L)}</option>
          <option value="count" ?selected=${this._endsMode === "count"}>${t("series_end_after_count", L)}</option>
          <option value="until" ?selected=${this._endsMode === "until"}>${t("series_end_until", L)}</option>
        `)}
      </div>
      ${this._endsMode === "count" ? html`
        <!-- max: MAX_SERIES_COUNT (const.py), what the history can count. -->
        <ms-textfield
          label="${t("series_end_count_label", L)}"
          type="number" min="1" max="500"
          .value=${this._endsCount}
          @input=${(e: Event) => (this._endsCount = (e.target as HTMLInputElement).value)}
        ></ms-textfield>` : nothing}
      ${this._endsMode === "until" ? html`
        <ms-date-field
          kind="date"
          .hass=${this.hass}
          .lang=${L}
          label="${t("series_end_until_label", L)}"
          .value=${this._endsUntil}
          @value-changed=${(e: CustomEvent) => (this._endsUntil = e.detail.value as string)}
        ></ms-date-field>` : nothing}
    `;
  }

  /** Per-kind field groups for the calendar recurrence kinds. */
  private _renderCalendarFields() {
    const L = this._lang;
    const days = weekdayNames(L);
    if (this._scheduleType === "weekdays") {
      return html`
        <label class="field-label">${t("recurrence_on_days", L)}</label>
        <div class="weekday-chips">
          ${days.map((name, i) => html`
            <button
              type="button"
              class="weekday-chip ${this._weekdays.includes(i) ? "selected" : ""}"
              @click=${() => this._toggleWeekday(i)}
            >${name}</button>`)}
        </div>
        ${this._missingWeekdays() ? html`<div class="field-help weekdays-required">${t("weekdays_required", L)}</div>` : nothing}
        ${this._renderCalOffsetField()}`;
    }
    if (this._scheduleType === "nth_weekday") {
      const nths: Array<[string, string]> = [
        ["1", t("ord_1", L)], ["2", t("ord_2", L)], ["3", t("ord_3", L)],
        ["4", t("ord_4", L)], ["5", t("ord_5", L)], ["-1", t("ord_last", L)],
      ];
      return html`
        <div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${t("recurrence_occurrence", L)}</label>`}
          ${selectField({ label: t("recurrence_occurrence", L), value: this._nth, onChange: (e: Event) => (this._nth = (e.target as HTMLSelectElement).value) }, html`
            ${nths.map(([v, lbl]) => html`<option value=${v} ?selected=${v === this._nth}>${lbl}</option>`)}
          `)}
        </div>
        <div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${t("recurrence_weekday", L)}</label>`}
          ${selectField({ label: t("recurrence_weekday", L), value: this._nthWeekday, onChange: (e: Event) => (this._nthWeekday = (e.target as HTMLSelectElement).value) }, html`
            ${days.map((name, i) => html`<option value=${String(i)} ?selected=${String(i) === this._nthWeekday}>${name}</option>`)}
          `)}
        </div>
        ${this._renderCalMonths()}
        ${this._renderCalOffsetField()}`;
    }
    if (this._scheduleType === "calendar") {
      // #187: pick the HA calendar. Same <ha-form> entity-selector idiom as the
      // trigger pickers (never <ha-entity-picker> directly — see the
      // dialog-no-lazy-load-elements tripwire), with the text fallback the
      // picker probe flips to in a broken context.
      return html`
        ${this._entityPickerFallback ? html`
          <ms-textfield
            label="${t("calendar_entity_label", L)}"
            helper="${t("calendar_entity_hint", L)}"
            .value=${this._calendarEntity}
            @input=${(e: Event) => (this._calendarEntity = (e.target as HTMLInputElement).value.trim())}
          ></ms-textfield>
        ` : html`
          <ha-form
            class="entity-picker-form calendar-entity-form"
            .hass=${this.hass}
            .schema=${[{ name: "calendar_entity", selector: { entity: { domain: "calendar" } } }]}
            .data=${{ calendar_entity: this._calendarEntity }}
            .computeLabel=${() => t("calendar_entity_label", L)}
            .computeHelper=${() => t("calendar_entity_hint", L)}
            @value-changed=${(e: CustomEvent) => {
              this._calendarEntity = ((e.detail.value as { calendar_entity?: string }).calendar_entity || "").trim();
            }}
          ></ha-form>`}
        ${this._renderCalOffsetField()}`;
    }
    if (this._scheduleType === "day_of_month") {
      return html`
        ${this._domLastDay ? nothing : html`
          <ms-textfield
            label="${t("recurrence_day", L)}"
            type="number"
            min="1"
            max="31"
            .value=${this._domDay}
            @input=${(e: Event) => (this._domDay = (e.target as HTMLInputElement).value)}
          ></ms-textfield>`}
        ${checkField({ cls: "checkbox-row", checked: this._domLastDay, onChange: (e: Event) => (this._domLastDay = (e.target as HTMLInputElement).checked) }, html`<span>${t("recurrence_last_day", L)}</span>`)}
        ${checkField({ cls: "checkbox-row", checked: this._domBusiness, onChange: (e: Event) => (this._domBusiness = (e.target as HTMLInputElement).checked) }, html`<span>${t("recurrence_business_day", L)}</span>`)}
        ${this._renderCalMonths()}
        ${this._renderCalOffsetField()}`;
    }
    return nothing;
  }

  /** (#83) ±N-day shift shared by all calendar kinds. */
  private _renderCalOffsetField() {
    const L = this._lang;
    return html`
      <ms-textfield
        label="${t("recurrence_offset", L)}"
        helper="${t("recurrence_offset_help", L)}"
        type="number"
        min=${-SCHEDULE_OFFSET_MAX_DAYS}
        max=${SCHEDULE_OFFSET_MAX_DAYS}
        .value=${this._calOffset}
        @input=${(e: Event) => (this._calOffset = (e.target as HTMLInputElement).value)}
      ></ms-textfield>`;
  }

  /** Live "what happens next" hint for sensor-based triggers.
   *
   * Reads the bound entity's CURRENT state client-side (the dialog already
   * holds `hass`) and spells out the trigger semantics against it — clearing
   * the most common usage-meter confusion: a delta counter counts from the
   * sensor's current reading (not from zero) and restarts after each
   * completion. Renders nothing when there's no entity/state to read.
   */
  /** #156: above/below are OR-ed server-side — `below > above` makes every
   *  reading a hit, so the trigger never clears (and never auto-completes). */
  private _thresholdLimitsOverlap(): boolean {
    const above = parseFloat(this._triggerAbove);
    const below = parseFloat(this._triggerBelow);
    return !isNaN(above) && !isNaN(below) && below > above;
  }

  private _renderTriggerLiveHint() {
    if (this._triggerType === "compound") return nothing;
    const overlap = this._triggerType === "threshold" && this._thresholdLimitsOverlap()
      ? html`<div class="trigger-live-hint warn">${t("trigger_hint_overlap", this._lang)}</div>`
      : nothing;
    const entityId = this._triggerEntityId || this._triggerEntityIds[0];
    if (!entityId || !this.hass?.states) return overlap;
    const st = this.hass.states[entityId];
    if (!st) return overlap;
    const L = this._lang;

    const unitAttr = st.attributes?.unit_of_measurement;
    const raw = this._triggerAttribute
      ? st.attributes?.[this._triggerAttribute]
      : st.state;
    const num = typeof raw === "number" ? raw : parseFloat(String(raw));
    const hasNum = raw !== "unknown" && raw !== "unavailable" && raw != null && !isNaN(num);
    // Profile number format like every other figure (#163) — the hint used
    // to print "1.2" next to a "1,2 bar" entity card (bug review 2026-09-04).
    const fmt = (v: number) => formatNumber(v, L, { maximumFractionDigits: 1 });
    const withU = (v: number) => withUnit(fmt(v), typeof unitAttr === "string" ? unitAttr : "", L);

    const parts: string[] = [];
    if (this._triggerType === "threshold") {
      const above = parseFloat(this._triggerAbove);
      const below = parseFloat(this._triggerBelow);
      // The = / ≠ limits fire too (all limits are OR-combined); the hint
      // named only above / below and said nothing for an =-only trigger
      // (consistency audit 2026-10-16).
      const equals = parseFloat(this._triggerEquals);
      const notEquals = parseFloat(this._triggerNotEquals);
      if ([above, below, equals, notEquals].every((v) => isNaN(v))) return nothing;
      if (hasNum) parts.push(t("trigger_hint_now", L).replace("{value}", withU(num)));
      if (!isNaN(above)) parts.push(t("trigger_hint_above", L).replace("{target}", withU(above)));
      if (!isNaN(below)) parts.push(t("trigger_hint_below", L).replace("{target}", withU(below)));
      if (!isNaN(equals)) parts.push(t("trigger_hint_equals", L).replace("{target}", withU(equals)));
      if (!isNaN(notEquals)) parts.push(t("trigger_hint_not_equals", L).replace("{target}", withU(notEquals)));
    } else if (this._triggerType === "counter") {
      const target = parseFloat(this._triggerTargetValue);
      if (isNaN(target)) return nothing;
      if (this._triggerDeltaMode) {
        if (this._taskId) {
          // Editing: the baseline is the reading at the last completion (or
          // task creation), not the current value — don't imply otherwise.
          parts.push(t("trigger_hint_counter_delta_edit", L).replace("{target}", withU(target)));
        } else if (hasNum) {
          parts.push(
            t("trigger_hint_counter_delta", L)
              .replace("{value}", withU(num))
              .replace("{due}", withU(num + target))
              .replace("{target}", withU(target)),
          );
        } else {
          parts.push(t("trigger_hint_counter_delta_edit", L).replace("{target}", withU(target)));
        }
      } else {
        if (hasNum) parts.push(t("trigger_hint_now", L).replace("{value}", withU(num)));
        parts.push(t("trigger_hint_counter_abs", L).replace("{target}", withU(target)));
      }
    } else if (this._triggerType === "runtime") {
      const hours = parseFloat(this._triggerRuntimeHours);
      if (isNaN(hours)) return nothing;
      parts.push(t("trigger_hint_runtime", L).replace("{hours}", fmt(hours)));
      parts.push(t("trigger_hint_state_now", L).replace("{value}", String(st.state)));
    } else if (this._triggerType === "state_change") {
      const n = parseInt(this._triggerTargetChanges, 10) || 1;
      const to = this._triggerToState.trim();
      parts.push(
        (to
          ? t("trigger_hint_state_change_to", L).replace("{state}", to)
          : t("trigger_hint_state_change", L)
        ).replace("{count}", String(n)),
      );
      parts.push(t("trigger_hint_state_now", L).replace("{value}", String(st.state)));
    } else if (this._triggerType === "due_date") {
      const days = parseInt(this._triggerDaysBefore, 10) || 0;
      parts.push(
        days === 0 ? t("trigger_hint_due_date_same_day", L)
        : countText("trigger_hint_due_date", "trigger_hint_due_date_one", days, L, "days"),
      );
      const reported = raw == null ? "" : String(raw);
      if (reported && !isNaN(Date.parse(reported))) {
        parts.push(t("trigger_hint_due_date_now", L).replace("{date}", formatDate(reported, L)));
      }
    }
    if (!parts.length) return overlap;
    return html`<div class="trigger-live-hint">${parts.join(" ")}</div>${overlap}`;
  }

  /** #255: a long hold typed in minutes, said in hours or days ("21600" is
   *  15 days); nothing for a short one, which reads fine as minutes. */
  private _holdReadable(L: string) {
    const minutes = parseInt(this._triggerForMinutes, 10);
    if (!Number.isFinite(minutes) || minutes < 120) return nothing;
    return html`<div class="field-help hold-readable">= ${formatHold(minutes, L)}</div>`;
  }

  private _renderTriggerTypeFields() {
    const L = this._lang;
    if (this._triggerType === "threshold") {
      return html`
        <ms-textfield
          label="${t("trigger_above", L)}"
          type="number"
          step="any"
          .value=${this._triggerAbove}
          @input=${(e: Event) => (this._triggerAbove = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ms-textfield
          label="${t("trigger_below", L)}"
          type="number"
          step="any"
          .value=${this._triggerBelow}
          @input=${(e: Event) => (this._triggerBelow = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ms-textfield
          label="${t("trigger_equals", L)}"
          type="number"
          step="any"
          .value=${this._triggerEquals}
          @input=${(e: Event) => (this._triggerEquals = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ms-textfield
          label="${t("trigger_not_equals", L)}"
          type="number"
          step="any"
          .value=${this._triggerNotEquals}
          @input=${(e: Event) => (this._triggerNotEquals = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ms-textfield
          label="${t("for_at_least_minutes", L)}"
          type="number"
          min=${TRIGGER_FOR_MINUTES_RANGE[0]}
          max=${TRIGGER_FOR_MINUTES_RANGE[1]}
          .value=${this._triggerForMinutes}
          @input=${(e: Event) => (this._triggerForMinutes = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        ${this._holdReadable(L)}
      `;
    }
    if (this._triggerType === "counter") {
      return html`
        <ms-textfield
          label="${t("target_value", L)}"
          type="number"
          step="any"
          .value=${this._triggerTargetValue}
          @input=${(e: Event) => (this._triggerTargetValue = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        ${checkField({ checked: this._triggerDeltaMode, onChange: (e: Event) => (this._triggerDeltaMode = (e.target as HTMLInputElement).checked) }, html`${t("delta_mode", L)}`)}
        ${this._triggerDeltaMode
          ? html`
              <ms-textfield
                label="${t("baseline_start_value", L)}"
                type="number"
                step="any"
                .value=${this._triggerBaselineValue}
                @input=${(e: Event) => (this._triggerBaselineValue = (e.target as HTMLInputElement).value)}
              ></ms-textfield>
              <div class="field-help">
                ${this._taskId ? t("baseline_start_help_edit", L) : t("baseline_start_help", L)}
                ${this._taskId && this._liveBaselineValue != null
                  ? html`<div class="baseline-effective">
                      ${t("baseline_current_effective", L).replace(
                        "{value}",
                        String(this._liveBaselineValue),
                      )}
                    </div>`
                  : nothing}
              </div>
            `
          : nothing}
      `;
    }
    if (this._triggerType === "state_change") {
      return html`
        ${this._renderStateField({
          label: t("from_state_optional", L),
          value: this._triggerFromState,
          entityId: this._triggerEntityId,
          onInput: (v) => (this._triggerFromState = v),
        })}
        <div class="field-help">${t("state_value_help", L)}</div>
        ${this._renderStateField({
          label: t("to_state_optional", L),
          value: this._triggerToState,
          entityId: this._triggerEntityId,
          onInput: (v) => (this._triggerToState = v),
        })}
        <ms-textfield
          label="${t("target_changes", L)}"
          type="number"
          min=${TRIGGER_TARGET_CHANGES_RANGE[0]}
          .value=${this._triggerTargetChanges}
          @input=${(e: Event) => (this._triggerTargetChanges = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <div class="field-help">${t("target_changes_help", L)}</div>
        ${(this._triggerTargetChanges || "1") === "1" && (this._triggerFromState || this._triggerToState)
          ? html`<div class="field-help">${t("state_latch_help", L)}</div>`
          : nothing}
        <ms-textfield
          label="${t("for_at_least_minutes", L)}"
          type="number"
          min=${TRIGGER_FOR_MINUTES_RANGE[0]}
          .value=${this._triggerForMinutes}
          @input=${(e: Event) => (this._triggerForMinutes = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        ${this._holdReadable(L)}
        <div class="field-help">${t("for_minutes_state_help", L)}</div>
      `;
    }
    if (this._triggerType === "runtime") {
      return html`
        <ms-textfield
          label="${t("runtime_hours", L)}"
          type="number"
          step="1"
          .value=${this._triggerRuntimeHours}
          @input=${(e: Event) => (this._triggerRuntimeHours = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ms-textfield
          label="${t("runtime_max_session", L)}"
          type="number"
          step="1"
          .value=${this._triggerRuntimeMaxSession}
          @input=${(e: Event) => (this._triggerRuntimeMaxSession = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <div class="field-help">${t("runtime_max_session_help", L)}</div>
        ${this._renderOnStatesField({
          value: this._triggerOnStates,
          entityId: this._triggerEntityId,
          onInput: (v) => (this._triggerOnStates = v),
        })}
        <div class="field-help">${t("runtime_on_states_help", L)}</div>
      `;
    }
    if (this._triggerType === "idle") {
      return this._renderIdleFields(L, this._triggerIdleDays, this._triggerIdleMode, (p) => {
        if (p.idleDays !== undefined) this._triggerIdleDays = p.idleDays;
        if (p.idleMode !== undefined) this._triggerIdleMode = p.idleMode;
      });
    }
    if (this._triggerType === "due_date") {
      return html`
        <ms-textfield
          label="${t("days_before", L)}"
          type="number"
          step="1"
          min=${TRIGGER_DAYS_BEFORE_RANGE[0]}
          max=${TRIGGER_DAYS_BEFORE_RANGE[1]}
          .value=${this._triggerDaysBefore}
          @input=${(e: Event) => (this._triggerDaysBefore = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <div class="field-help">${t("days_before_help", L)}</div>
      `;
    }
    return nothing;
  }

  /** #216: the dialog answers one question per section, in the order a task
   *  is set up — what it is (no heading; the notes, then the folded
   *  details), when it is due and may be done, what sets it off (sensor
   *  tasks only), what completing it takes, who does it, and who hears
   *  about it. A new field joins the section whose
   *  question it answers; one most tasks never need goes behind a
   *  disclosure inside it (like the adaptive scheduling and the completion
   *  action). The fields had grown in the order they were added. */
  private _section(cls: string, title: string, content: unknown) {
    return html`<section class="form-section ${cls}">
      <h3 class="section-title">${title}</h3>
      ${content}
    </section>`;
  }

  private _renderIdentity(L: string) {
    return html`
          ${this._taskId === null && this._objectChoices.length > 0 ? html`
            <div class="select-row">
              ${selectIsHa() ? nothing : html`<label>${t("object", L)}</label>`}
              ${selectField({ label: t("object", L), value: this._entryId, onChange: (e: Event) => {
                  this._entryId = (e.target as HTMLSelectElement).value;
                  this._consumesParts = {};
                  this._consumesQtyText = {};
                  this._loadParts();
                  // The new owner drops out of the shared-pool list and the old
                  // one joins it, so this has to be recomputed too (#111).
                  this._loadForeignPools();
                } }, html`
                ${this._objectChoices.map(
                  (o) => html`<option value=${o.entry_id} ?selected=${o.entry_id === this._entryId}>${o.name}</option>`
                )}
              `)}
            </div>
          ` : nothing}
          <ms-textfield
            label="${t("task_name", L)}"
            required
            .value=${this._name}
            @input=${(e: Event) => (this._name = (e.target as HTMLInputElement).value)}
          ></ms-textfield>
          <div class="select-row">
            ${selectIsHa() ? nothing : html`<label>${t("maintenance_type", L)}</label>`}
            ${selectField({ label: t("maintenance_type", L), value: this._type, onChange: (e: Event) => (this._type = (e.target as HTMLSelectElement).value) }, html`
              ${MAINTENANCE_TYPE_KEYS.map(
                (key) => html`<option value=${key} ?selected=${key === this._type}>${t(key, L)}</option>`
              )}
            `)}
          </div>
          <ms-textfield
            label="${t("notes_optional", L)}"
            multiline
            .rows=${3}
            .helper=${t("notes_markdown_hint", L)}
            .value=${this._notes}
            @input=${(e: Event) => (this._notes = (e.target as HTMLInputElement).value)}
          ></ms-textfield>
          ${this._renderDetails(L)}
          ${checkField({ cls: "toggle-row", checked: this._enabled, onChange: (e: Event) => (this._enabled = (e.target as HTMLInputElement).checked) }, html`${t("task_enabled", L)}`)}
    `;
  }

  /** #216 follow-up: what further describes the work sits with the name, the
   *  notes first and the rarely changed rest folded below them. */
  private _renderDetails(L: string) {
    return html`
      ${collapsible({ cls: "details-section", open: this._detailsOpen, header: t("task_section_details", L) }, html`
        <div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${t("priority", L)}</label>`}
          ${selectField({ label: t("priority", L), value: this._priority, onChange: (e: Event) => (this._priority = (e.target as HTMLSelectElement).value) }, html`
            ${TASK_PRIORITIES.map(
              (key) => html`<option value=${key} ?selected=${key === this._priority}>${t("priority_" + key, L)}</option>`
            )}
          `)}
        </div>
        <ms-textfield
          label="${t("labels", L)}"
          placeholder="${t("labels_placeholder", L)}"
          helper="${t("labels_help", L)}"
          .value=${this._labels}
          @input=${(e: Event) => (this._labels = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ms-textfield
          label="${t("documentation_url_optional", L)}"
          .value=${this._documentationUrl}
          @input=${(e: Event) => (this._documentationUrl = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ha-icon-picker
          .hass=${this.hass}
          label="${t("custom_icon_optional", L)}"
          .value=${this._customIcon}
          @value-changed=${(e: CustomEvent) =>
            (this._customIcon = (e.detail.value as string) || "")}
        ></ha-icon-picker>
      `)}
    `;
  }

  private _renderScheduleSection(L: string) {
    return this._section("schedule-section", t("task_section_schedule", L), html`
          <div class="select-row">
            ${selectIsHa() ? nothing : html`<label>${t("schedule_type", L)}</label>`}
            ${selectField({ label: t("schedule_type", L), value: this._scheduleType, onChange: (e: Event) => this._setScheduleType((e.target as HTMLSelectElement).value) }, html`
              ${SCHEDULE_TYPE_KEYS.map(
                (key) => html`<option value=${key} ?selected=${key === this._scheduleType}>${t(key, L)}</option>`
              )}
            `)}
          </div>
          ${this._scheduleType === "time_based"
            ? html`
                <ms-textfield
                  label="${t("interval_value", L)}"
                  type="number"
                  .value=${this._intervalDays}
                  @input=${(e: Event) => (this._intervalDays = (e.target as HTMLInputElement).value)}
                ></ms-textfield>
                ${this._missingInterval() ? html`<div class="field-help interval-required">${t("interval_required", L)}</div>` : nothing}
                ${this._renderUnitSelect()}
                <div class="select-row">
                  ${selectIsHa() ? nothing : html`<label>${t("interval_anchor", L)}</label>`}
                  ${selectField({ label: t("interval_anchor", L), value: this._intervalAnchor, onChange: (e: Event) => (this._intervalAnchor = (e.target as HTMLSelectElement).value as "completion" | "planned") }, html`
                    <option value="completion" ?selected=${this._intervalAnchor === "completion"}>${t("anchor_completion", L)}</option>
                    <option value="planned" ?selected=${this._intervalAnchor === "planned"}>${t("anchor_planned", L)}</option>
                  `)}
                  <div class="field-help anchor-help">${t("interval_anchor_hint", L)}</div>
                </div>
              `
            : nothing}
          ${this._renderCalendarFields()}
          ${this._scheduleType === "one_time" || this._showsKeptDate()
            ? html`
                <ms-date-field
                  class="due-date-field"
                  kind="date"
                  .hass=${this.hass}
                  .lang=${L}
                  label="${t("due_date", L)}"
                  .value=${this._dueDate}
                  @value-changed=${(e: CustomEvent) => (this._dueDate = e.detail.value as string)}
                ></ms-date-field>
              `
            : nothing}
          ${this.scheduleTimeEnabled && SCHEDULE_TIME_KINDS.includes(this._scheduleType) ? html`
            ${checkField({ cls: "checkbox-row schedule-time-toggle", checked: this._scheduleTimeOn, onChange: (e: Event) => (this._scheduleTimeOn = (e.target as HTMLInputElement).checked) }, html`<span>${t("schedule_time_toggle", L)}</span>`)}
            ${this._scheduleTimeOn ? html`
              <ms-date-field
                kind="time"
                .hass=${this.hass}
                .lang=${L}
                .value=${this._scheduleTime}
                helper="${t("schedule_time_help", L)}"
                @value-changed=${(e: CustomEvent) => (this._scheduleTime = e.detail.value as string)}
              ></ms-date-field>
            ` : nothing}
          ` : nothing}
          ${this._renderRecurrenceExtras()}
          ${this._renderSchedulePreview()}
          <ms-date-field
            kind="date"
            clearable
            .hass=${this.hass}
            .lang=${L}
            label="${t("last_performed_optional", L)}"
            .value=${this._lastPerformed}
            @value-changed=${(e: CustomEvent) => (this._lastPerformed = e.detail.value as string)}
          ></ms-date-field>
          <ms-textfield
            label="${t("warning_days", L)}"
            type="number"
            min=${WARNING_DAYS_RANGE[0]}
            max=${WARNING_DAYS_RANGE[1]}
            .value=${this._warningDays}
            @input=${(e: Event) => (this._warningDays = (e.target as HTMLInputElement).value)}
          ></ms-textfield>
          <ms-textfield
            label="${t("earliest_completion_days", L)}"
            helper="${t("earliest_completion_days_help", L)}"
            type="number"
            .value=${this._earliestCompletionDays}
            @input=${(e: Event) => (this._earliestCompletionDays = (e.target as HTMLInputElement).value)}
          ></ms-textfield>
          ${this._renderAdaptiveSection(L)}
    `);
  }

  private _renderTriggerSection(L: string) {
    if (this._scheduleType !== "sensor_based") return nothing;
    return this._section("trigger-section", t("task_section_trigger", L), html`
          ${this._renderTriggerFields()}
          ${this._scheduleType === "sensor_based" && (this.environmentalFeature || this._environmentalInitial) ? html`
            ${this._entityPickerFallback ? html`
              <ms-textfield
                label="${t("environmental_entity_optional", L)}"
                helper="${t("environmental_entity_helper", L)}"
                .value=${this._environmentalEntity}
                @input=${(e: Event) => (this._environmentalEntity = (e.target as HTMLInputElement).value.trim())}
              ></ms-textfield>
            ` : html`
            <ha-form
              class="entity-picker-form"
              .hass=${this.hass}
              .schema=${[{
                name: "environmental_entity",
                selector: { entity: { domain: ENVIRONMENTAL_PICKER_DOMAINS } },
              }]}
              .data=${{ environmental_entity: this._environmentalEntity }}
              .computeLabel=${() => t("environmental_entity_optional", L)}
              .computeHelper=${() => t("environmental_entity_helper", L)}
              @value-changed=${(e: CustomEvent) => {
                this._environmentalEntity = ((e.detail.value as { environmental_entity?: string }).environmental_entity || "").trim();
              }}
            ></ha-form>`}
            ${this._environmentalEntity ? this._renderEnvironmentalAttribute(L) : nothing}
          ` : nothing}
    `);
  }

  private _renderCompletionSection(L: string) {
    return this._section("completion-section", t("task_section_completion", L), html`
          ${this._type === "reading"
            ? html`
                <ms-textfield
                  label="${t("reading_unit_label", L)}"
                  .value=${this._readingUnit}
                  @input=${(e: Event) => (this._readingUnit = (e.target as HTMLInputElement).value)}
                ></ms-textfield>
                <div class="field-help">${t("reading_unit_help", L)}</div>
                ${this._renderReadingsEditor(L)}
              `
            : nothing}
          ${this.checklistsEnabled ? html`
            <label class="field-label" for="checklist-textarea">${t("checklist_steps_optional", L)}</label>
            <textarea
              id="checklist-textarea"
              class="checklist-textarea"
              rows="5"
              placeholder="${t("checklist_placeholder", L)}"
              .value=${this._checklistText}
              @input=${(e: Event) => (this._checklistText = (e.target as HTMLTextAreaElement).value)}
            ></textarea>
            <div class="field-help">${t("checklist_help", L)}</div>
          ` : nothing}
          ${this._partsLoadFailed
            ? html`<div class="field-help parts-load-failed">${t("parts_load_failed", L)}</div>`
            : nothing}
          ${this._isFleetTask
            ? html`<div class="field-help parts-fleet-hint">${t("task_parts_fleet_hint", L)}</div>`
            : this.parts.length || this._foreignOwners.length
            ? html`
                <div class="field">
                  <label>${t("consumes_parts_label", L)}</label>
                  ${this.parts.map((part) => this._renderConsumesRow(part))}
                  ${this._foreignOwners.length
                    ? html`
                        ${collapsible({ cls: "shared-pools", open: this._sharedPoolsOpen, header: t("shared_parts_other_objects", L) }, html`
                          <div class="field-help">${t("shared_parts_help", L)}</div>
                          ${this._foreignOwners.map(
                            (owner) => html`
                              <div class="shared-pool-owner">${owner.name}</div>
                              ${owner.parts.map((part) =>
                                this._renderConsumesRow(part, owner.entry_id),
                              )}
                            `,
                          )}
                        `)}
                      `
                    : nothing}
                </div>
              `
            : nothing}
          <div class="field-label">${t("require_on_completion", L)}</div>
          <div class="required-completion">
            ${REQUIRED_COMPLETION_KEYS.map((field) => html`
              ${checkField({ cls: "req-option", checked: this._requiredCompletion.includes(field), onChange: (e: Event) => this._toggleRequired(field, (e.target as HTMLInputElement).checked) }, html`<span>${t(REQUIRED_COMPLETION_LABELS[field], L)}</span>`)}
            `)}
          </div>
          ${this._availableTags.length > 0
            ? html`
              <div class="select-row">
                ${selectIsHa() ? nothing : html`<label>${t("nfc_tag_id_optional", L)}</label>`}
                ${selectField({ label: t("nfc_tag_id_optional", L), value: this._nfcTagId, onChange: (e: Event) => (this._nfcTagId = (e.target as HTMLSelectElement).value) }, html`
                  <option value="" ?selected=${!this._nfcTagId}>${t("no_nfc_tag", L)}</option>
                  ${this._availableTags.map(
                    (tag) => html`<option value=${tag.id} ?selected=${tag.id === this._nfcTagId}>${tag.name}</option>`
                  )}
                `)}
                <button type="button" class="link-button" @click=${this._loadTags}
                  title="${t("nfc_tags_refresh", L)}">↻</button>
              </div>
            `
            : html`
              <ms-textfield
                label="${t("nfc_tag_id_optional", L)}"
                .value=${this._nfcTagId}
                @input=${(e: Event) => (this._nfcTagId = (e.target as HTMLInputElement).value)}
              ></ms-textfield>
              <div class="field-help">
                ${t("nfc_tags_empty_help", L)}
                <a href="/config/tags">${t("nfc_tags_open_settings", L)}</a>
                ·
                <button type="button" class="link-button" @click=${this._loadTags}>
                  ${t("nfc_tags_refresh", L)}
                </button>
              </div>
            `
          }
          ${checkField({ cls: "req-option", checked: this._requireTagScan, onChange: (e: Event) => (this._requireTagScan = (e.target as HTMLInputElement).checked) }, html`<span>${t("require_tag_scan", L)}</span>`)}
          ${this._requireTagScan ? html`<div class="field-help">${t("require_tag_scan_help", L)}</div>` : nothing}
          ${checkField({ cls: "req-option", checked: !this._allowSkip, onChange: (e: Event) => (this._allowSkip = !(e.target as HTMLInputElement).checked) }, html`<span>${t("disallow_skip", L)}</span>`)}
          ${!this._allowSkip ? html`<div class="field-help">${t("disallow_skip_help", L)}</div>` : nothing}
          ${this._renderQuickComplete(L)}
          ${this._renderCompleteWhen(L)}
          ${this._renderPhasesEditor(L)}
          ${this._renderCompletionActionsSection(L)}
    `);
  }

  private _renderPeopleSection(L: string) {
    const byWeekday = this._assigneePool.length >= 2 && this._rotationStrategy === BY_WEEKDAY;
    return this._section("people-section", t("task_section_people", L), html`
          ${byWeekday ? html`<div class="field-help weekday-responsible">${t("rotation_weekday_responsible", L)}</div>` : html`<div class="select-row">
            ${selectIsHa() ? nothing : html`<label>${t("responsible_user", L)}</label>`}
            ${selectField({ label: t("responsible_user", L), value: this._responsibleUserId || "", onChange: (e: Event) => {
                const val = (e.target as HTMLSelectElement).value;
                this._responsibleUserId = val || null;
              } }, html`
              <option value="" ?selected=${!this._responsibleUserId}>${t("no_user_assigned", L)}</option>
              ${this._availableUsers.map(
                (user) => html`<option value=${user.id} ?selected=${user.id === this._responsibleUserId}>${user.name}</option>`
              )}
            `)}
          </div>`}
          ${this._availableUsers.length >= 2 ? html`
            <div class="field">
              <label>${t("task_shared_with", L)}</label>
              <div class="field-help">${t("task_shared_with_help", L)}</div>
              ${this._responsibleUserId && this._assigneePool.length > 0 && !(this._assigneePool.length >= 2 && this._rotationStrategy)
                ? html`<div class="field-help shared-responsible-wins">${t("task_shared_responsible_wins", L)}</div>`
                : nothing}
              <div class="assignee-pool">
                ${this._availableUsers.map((user) => html`
                  ${checkField({ cls: "pool-item", checked: this._assigneePool.includes(user.id), onChange: () => this._toggleAssignee(user.id) }, html`<span>${user.name}</span>`)}`)}
              </div>
            </div>
            ${this._assigneePool.length >= 2 ? html`
              <div class="select-row">
                ${selectIsHa() ? nothing : html`<label>${t("rotation_strategy", L)}</label>`}
                ${selectField({ label: t("rotation_strategy", L), value: this._rotationStrategy, onChange: (e: Event) => (this._rotationStrategy = (e.target as HTMLSelectElement).value) }, html`
                  <option value="" ?selected=${!this._rotationStrategy}>${t("rotation_none", L)}</option>
                  ${ROTATION_STRATEGIES.map(
                    (key) => html`<option value=${key} ?selected=${key === this._rotationStrategy}>${t("rotation_" + key, L)}</option>`
                  )}
                `)}
              </div>
              ${byWeekday ? this._renderWeekdayRotation(L) : nothing}` : nothing}
          ` : nothing}
    `);
  }

  /** D#284: each person's weekdays, one row of chips per person. A day
   *  belongs to one person (a click moves it); a day nobody has goes to
   *  everyone the task is shared with. Days the schedule never falls on
   *  cannot be picked. */
  private _renderWeekdayRotation(L: string) {
    const days = cleanWeekdays(this._weekdayAssignees, this._assigneePool);
    const never = this._scheduleType === "weekdays" && this._weekdays.length
      ? [0, 1, 2, 3, 4, 5, 6].filter((d) => !this._weekdays.includes(d))
      : [];
    const rest = restLine(days.map((owner, i) => (never.includes(i) ? "-" : owner)), L);
    return html`
      <div class="field weekday-rotation">
        <div class="field-help">${t("rotation_weekday_hint", L)}</div>
        ${this._assigneePool.map((userId) => html`
          <div class="weekday-rotation-row" data-user=${userId}>
            <span class="weekday-rotation-name">${this._userName(userId)}</span>
            ${weekdayChips({
              lang: L,
              selected: days.flatMap((owner, i) => (owner === userId ? [i] : [])),
              disabled: never,
              label: this._userName(userId),
              onToggle: (day) => (this._weekdayAssignees = toggleWeekdayOwner(days, day, userId)),
            })}
          </div>`)}
        ${rest ? html`<div class="field-help weekday-rotation-rest">${rest}</div>` : nothing}
      </div>`;
  }

  /** #216 follow-up: notifications are their own section — next to the
   *  shared-with list, "No notifications" read as one of its people. */
  private _renderNotificationsSection(L: string) {
    return this._section("notifications-section", t("task_section_notifications", L), html`
          ${checkField({ cls: "req-option", checked: !this._notifyEnabled, onChange: (e: Event) => (this._notifyEnabled = !(e.target as HTMLInputElement).checked) }, html`<span>${t("no_notifications", L)}</span>`)}
          ${!this._notifyEnabled ? html`<div class="field-help">${t("no_notifications_help", L)}</div>` : nothing}
          <ha-icon-picker
            class="notify-icon-picker"
            .hass=${this.hass}
            label="${t("notify_icon", L)}"
            .value=${this._notifyIcon}
            @value-changed=${(e: CustomEvent) =>
              (this._notifyIcon = (e.detail.value as string) || "")}
          ></ha-icon-picker>
          <div class="field-help notify-icon-help">
            <ha-icon icon=${this._notifyIcon.trim() || defaultNotifyIcon(this._type)}></ha-icon>
            ${t("notify_icon_hint", L).replace("{default}", defaultNotifyIcon(this._type))}
          </div>
          ${this._renderNotifyTexts(L)}
    `);
  }

  /** #273: the to-do lists, a section of their own (they sat at the end of
   *  the notifications, where nobody looked for them). */
  private _renderTodoSection(L: string) {
    return this._section("todo-section", t("task_section_todo", L), html`${this._renderMirrorTodo(L)}`);
  }

  /** #252: the task's own notification texts, a title and a message per
   *  kind; an empty field keeps the standard text. Triggered only where
   *  the task has a sensor rule (or a text for it already). */
  private _renderNotifyTexts(L: string) {
    const kinds = NOTIFICATION_TEXT_KINDS.filter((k) => k !== "triggered" || this._scheduleType === "sensor_based" || !!this._notifyTexts.triggered);
    return collapsible({ cls: "notify-texts", open: this._notifyTextsOpen, header: t("notify_texts", L) }, html`
      <p class="field-help">${t("notify_texts_hint", L)}</p>
      ${kinds.map((kind) => html`
        <div class="notify-text" data-kind=${kind}>
          <div class="notify-text-kind">${t(kind, L)}</div>
          <ms-textfield class="notify-text-title" label=${t("notify_texts_title", L)} .value=${this._notifyTexts[kind]?.title ?? ""}
            @input=${(e: Event) => this._setNotifyText(kind, "title", (e.target as HTMLInputElement).value)}></ms-textfield>
          <ms-textfield class="notify-text-message" label=${t("notify_texts_message", L)} multiline .rows=${2} .value=${this._notifyTexts[kind]?.message ?? ""}
            @input=${(e: Event) => this._setNotifyText(kind, "message", (e.target as HTMLInputElement).value)}></ms-textfield>
          <div class="field-help">${t("notify_texts_placeholders", L).replace("{list}", NOTIFICATION_TEXT_PLACEHOLDERS[kind].map((p) => `{${p}}`).join(" "))}${NOTIFY_TEXT_KIND_HINTS[kind] ? ` ${t(NOTIFY_TEXT_KIND_HINTS[kind], L)}` : ""}${NOTIFICATION_TEXT_PLACEHOLDERS[kind].includes("days_since") ? ` ${t("notify_texts_days_since_hint", L)}` : ""}</div>
        </div>`)}
    `);
  }

  private _setNotifyText(kind: NotificationTextKind, field: "title" | "message", value: string): void {
    this._notifyTexts = { ...this._notifyTexts, [kind]: { ...this._notifyTexts[kind], [field]: value } };
  }

  /** D#183 / #231: the to-do lists the due task is mirrored into. With
   *  default lists set the field asks first (default / other lists / none)
   *  and shows the picker for "other lists" only. */
  private _renderMirrorTodo(L: string) {
    const fromObject = this._objectMirrorLists;
    const defaults = fromObject.length ? fromObject : this.mirrorTodoDefault;
    const people = this._renderMirrorTodoPeople(L);
    if (!defaults.length) {
      return html`
          <div class="field mirror-todo-field">
            ${this._renderMirrorTodoPicker(L)}
            <div class="field-help">${t("task_mirror_todo_hint", L)}</div>
            ${people}
          </div>`;
    }
    const names = defaults.map((eid) => entityName(this.hass, eid)).join(", ");
    const labels = {
      default: t(fromObject.length ? "task_mirror_todo_object" : "task_mirror_todo_default", L).replace("{lists}", names),
      own: t("task_mirror_todo_own", L),
      none: t("task_mirror_todo_none", L),
    } as const;
    return html`
          <div class="field mirror-todo-field">
            <div class="mirror-todo-choice" role="radiogroup" aria-label=${t("task_mirror_todo", L)}>
              <div class="field-label">${t("task_mirror_todo", L)}</div>
              ${(Object.keys(labels) as Array<keyof typeof labels>).map((v) => html`
                <label class="mirror-todo-option">
                  <input type="radio" name="mirror-todo" value=${v} .checked=${this._mirrorTodoMode === v}
                    @change=${() => (this._mirrorTodoMode = v)} />
                  ${labels[v]}
                </label>
              `)}
            </div>
            ${this._mirrorTodoMode === "own" ? this._renderMirrorTodoPicker(L) : nothing}
            ${this._mirrorTodoMode !== "none" ? html`<div class="field-help">${t("task_mirror_todo_hint", L)}</div>` : nothing}
            ${this._mirrorTodoMode !== "none" ? people : nothing}
          </div>`;
  }

  /** #273: the people's own lists the task lands on as well. */
  private _renderMirrorTodoPeople(L: string) {
    const lists = [this._responsibleUserId ? [this._responsibleUserId] : this._assigneePool]
      .flat()
      .map((userId) => this.todoPersonLists[userId])
      .filter((id): id is string => !!id);
    if (!lists.length) return nothing;
    const names = [...new Set(lists)].map((eid) => entityName(this.hass, eid)).join(", ");
    return html`<div class="field-help mirror-todo-people">${t("task_mirror_todo_people", L).replace("{lists}", names)}</div>`;
  }

  private _renderMirrorTodoPicker(L: string) {
    return html`
            ${this._entityPickerFallback ? html`
              <ms-textfield
                label="${t("task_mirror_todo", L)}"
                placeholder="todo.family, todo.kids"
                .value=${this._mirrorTodoEntities.join(", ")}
                @input=${(e: Event) => {
                  this._mirrorTodoEntities = mirrorTargets(this.hass, (e.target as HTMLInputElement).value
                    .split(",").map((s: string) => s.trim()));
                }}
              ></ms-textfield>
            ` : html`
              <ha-form
                class="entity-picker-form"
                .hass=${this.hass}
                .schema=${[{
                  name: "mirror_todo_entities",
                  selector: { entity: { multiple: true, domain: ["todo"], exclude_entities: ownTodoLists(this.hass) } },
                }]}
                .data=${{ mirror_todo_entities: this._mirrorTodoEntities }}
                .computeLabel=${() => t("task_mirror_todo", L)}
                @value-changed=${(e: CustomEvent) => {
                  this._mirrorTodoEntities = mirrorTargets(this.hass, (e.detail.value as { mirror_todo_entities?: string[] }).mirror_todo_entities || []);
                }}
              ></ha-form>`}
            <div class="field-help mirror-todo-max">${t("task_mirror_todo_max", L).replace("{max}", String(MAX_MIRROR_TODO_LISTS))}</div>`;
  }

  // ── Beta editor (advanced_beta_editor_visible) ───────────────────────────

  /** The form state as the rule rows read it (helpers/task-rules). */
  private _ruleDraft(): RuleDraft {
    const flatIds = this._triggerEntityIds.length ? this._triggerEntityIds : this._triggerEntityId ? [this._triggerEntityId] : [];
    return {
      name: this._name,
      enabled: this._enabled,
      typeLabel: t(this._type, this._lang),
      scheduleType: this._scheduleType,
      intervalDays: this._intervalDays,
      intervalUnit: this._intervalUnit,
      intervalAnchor: this._intervalAnchor,
      dueDate: this._scheduleType === "sensor_based" ? this._keptDueDate() : this._dueDate,
      weekdays: this._weekdays,
      nth: this._nth,
      nthWeekday: this._nthWeekday,
      domDay: this._domDay,
      domLastDay: this._domLastDay,
      domBusiness: this._domBusiness,
      calOffset: this._calOffset,
      calMonths: this._calMonths,
      calendarEntity: this._calendarEntity ? entityName(this.hass, this._calendarEntity) : "",
      warningDays: this._warningDays,
      trigger: this._typeFields(),
      triggerEntityIds: flatIds,
      triggerUnit: triggerUnit(this.hass, { trigger_config: { type: this._triggerType, entity_id: flatIds[0] } }),
      triggerCombinator: this._triggerCombinator,
      entityLogic: this._triggerEntityLogic,
      compoundLogic: this._compoundLogic,
      compoundCount: this._compoundConditions.length,
      compoundEntityIds: this._compoundConditions.flatMap((c) => c.entityIds.split(",").map((s) => s.trim()).filter(Boolean)),
      completeWhenEntity: this._completeWhenEntity,
      completeWhenState: this._completeWhenState,
      completeWhenFor: this._completeWhenFor,
      completeWhenAnyTime: this._completeWhenAnyTime,
      quickOn: this._quickOn,
      requiredCount: this._requiredCompletion.length,
      allowSkip: this._allowSkip,
      requireTagScan: this._requireTagScan,
      checklistCount: this.checklistsEnabled ? this._checklistText.split("\n").filter((s) => s.trim()).length : 0,
      partsCount: Object.keys(this._consumesParts).length,
      responsibleUserId: this._responsibleUserId,
      pool: this._assigneePool,
      rotation: this._rotationStrategy,
      notifyEnabled: this._notifyEnabled,
      ownTexts: ownTextKinds(this._notifyTexts).length > 0,
      mirrorLists: this._mirrorChoice().lists,
    };
  }

  /** What the save sends for the to-do lists, and the lists the task then
   *  goes onto while due (the notifications row's chips). */
  private _mirrorChoice() {
    return mirrorChoice(this.hass, this._mirrorTodoMode, this.mirrorTodoDefault, this._mirrorTodoEntities, this._objectMirrorLists, this.todoPersonLists, {
      responsible_user_id: this._responsibleUserId,
      assignee_pool: this._assigneePool,
    });
  }

  /** #273: the object's lists, once they are known for this dialog's object. */
  private get _objectMirrorLists(): string[] {
    return this._objectMirror && this._objectMirror.entryId === this._entryId ? this._objectMirror.lists : [];
  }

  private _userName(userId: string): string {
    return this._availableUsers.find((u) => u.id === userId)?.name ?? userId;
  }

  private _sidebarTitle(sel: RuleRowId | "add", L: string): string {
    switch (sel) {
      case "task": return t("task_section_details", L);
      case "schedule": return t("task_section_schedule", L);
      case "trigger": return t("task_section_trigger", L);
      case "completion": return t("task_section_completion", L);
      case "people": return t("task_section_people", L);
      case "notifications": return t("task_section_notifications", L);
      case "todo": return t("task_section_todo", L);
      default: return t("beta_rules_add_rule", L);
    }
  }

  private _selectRule(sel: RuleRowId | "add" | null): void {
    this._ruleSel = this._ruleSel === sel ? null : sel;
    if (sel === "add") void this._loadObjectDevice();
  }

  /** Remove a rule: the sensor rule leaves the interval as the schedule (or
   *  none), and a one-time task that had a sensor rule its date: it is a
   *  plain one-time task then (it became a manual one and lost the date;
   *  review 2026-12-06, H8, follow-up F1). The schedule of a sensor-based
   *  task is its safety interval, any other schedule leaves the task
   *  without one. */
  private _removeRule(id: RuleRowId): void {
    if (id === "trigger") {
      this._resetTriggerFields();
      this._scheduleType = this._keptDueDate() ? "one_time" : parseInt(this._intervalDays, 10) > 0 ? "time_based" : "manual";
      this._keepsDate = false;
    } else if (id === "schedule") {
      if (this._scheduleType === "sensor_based") {
        this._intervalDays = "";
        this._keepsDate = false;
      } else {
        this._scheduleType = "manual";
      }
    }
    if (this._ruleSel === id) this._ruleSel = null;
  }

  /** A sensor rule joins the current one: both become conditions of a
   *  compound trigger that fires on either (the first one comes from the
   *  flat form, with its per-type fields). */
  private _combineTrigger(type: TriggerType, entityId = ""): void {
    if (this._triggerType !== "compound") {
      const ids = this._triggerEntityIds.length ? this._triggerEntityIds : this._triggerEntityId ? [this._triggerEntityId] : [];
      this._compoundConditions = [{ entityIds: ids.join(", "), ...this._typeFields(), carry: this._ownRuleFields(ids) }];
      this._compoundLogic = "OR";
      this._triggerType = "compound";
      this._triggerEntityId = "";
      this._triggerEntityIds = [];
      // They ride the condition now; a compound's own form has none of them
      // (nor a hold: D#229 holds a plain rule only).
      this._triggerEntityLogic = "any";
      this._holdUntilDone = false;
      this._triggerBaselineValue = "";
      this._triggerRuntimeMaxSession = "";
    }
    this._compoundConditions = [...this._compoundConditions, { ...emptyCondition(), type, entityIds: entityId }];
  }

  /** A sensor rule of `type` replaces the schedule: a time-based interval
   *  stays as its safety interval, any other schedule goes. */
  private _setSensorRule(type: TriggerType, entityId = ""): void {
    if (this._scheduleType !== "time_based" && this._scheduleType !== "sensor_based") this._intervalDays = "";
    if (this._scheduleType !== "sensor_based") this._keepsDate = false;
    this._scheduleType = "sensor_based";
    this._resetTriggerFields();
    this._triggerType = type;
    if (type === "compound") this._compoundConditions = [emptyCondition()];
    if (entityId) {
      this._triggerEntityId = entityId;
      this._triggerEntityIds = [entityId];
      this._seedUpdateRule();
      void this._fetchEntityAttributes(entityId);
    }
  }

  /** An update entity is on while an update waits and goes back to off once
   *  it is installed, and installing it is the task. A fresh state rule on
   *  one starts as off → on, recorded as done when it ends: with "back to
   *  OK" the install left nothing in the history. */
  private _seedUpdateRule(): void {
    if (this._triggerType !== "state_change" || this._triggerEntityIds.length !== 1 || !this._triggerEntityId.startsWith("update.")) return;
    if (this._triggerFromState.trim() || this._triggerToState.trim()) return;
    this._triggerFromState = "off";
    this._triggerToState = "on";
    this._autoCompleteOnRecovery = true;
    this._holdUntilDone = false;
  }

  private _applyChoice(c: RuleChoice): void {
    if (c.kind === "schedule") {
      if (c.effect === "safety") {
        if (!(parseInt(this._intervalDays, 10) > 0)) this._intervalDays = "30";
        this._ruleSel = "trigger";
        return;
      }
      if (this._scheduleType === "sensor_based") this._resetTriggerFields();
      this._setScheduleType(c.value);
      this._ruleSel = "schedule";
      return;
    }
    const type = c.value as TriggerType;
    if (c.effect === "combine") this._combineTrigger(type);
    else this._setSensorRule(type);
    this._ruleSel = "trigger";
  }

  private _applySuggestion(s: RuleSuggestion): void {
    if (s.target === "done_when") {
      if (s.entityId !== this._completeWhenEntity) this._completeWhenState = "";
      this._completeWhenEntity = s.entityId;
      this._ruleSel = "completion";
      return;
    }
    const type = s.triggerType ?? "threshold";
    const hasRule = this._scheduleType === "sensor_based" && (this._triggerType === "compound" || !!this._triggerEntityId);
    if (hasRule) this._combineTrigger(type, s.entityId);
    else this._setSensorRule(type, s.entityId);
    this._ruleSel = "trigger";
  }

  /** The object's linked device (else its area) for the "By device" tab. */
  private async _loadObjectDevice(): Promise<void> {
    const entryId = this._entryId;
    if (!entryId || this._objectDevice?.entryId === entryId) return;
    let deviceId: string | null = null;
    let areaId: string | null = null;
    try {
      const res = await this.hass.connection.sendMessagePromise<{
        objects?: Array<{ entry_id: string; object: { ha_device_id?: string | null; area_id?: string | null } }>;
      }>({ type: "maintenance_supporter/objects" });
      const obj = (res?.objects ?? []).find((o) => o.entry_id === entryId);
      deviceId = obj?.object.ha_device_id ?? null;
      areaId = obj?.object.area_id ?? null;
    } catch {
      // No suggestions then; the By type tab still works.
    }
    if (this._entryId === entryId) this._objectDevice = { entryId, deviceId, areaId };
  }

  private async _loadTemplateChoices(): Promise<void> {
    if (this._templateChoices !== null) return;
    try {
      const res = await this.hass.connection.sendMessagePromise<{
        templates?: Array<{ name: string; disabled?: boolean; tasks?: Array<Omit<TemplateTaskChoice, "template">> }>;
      }>({ type: "maintenance_supporter/templates", language: this._lang });
      this._templateChoices = (res?.templates ?? [])
        .filter((tpl) => !tpl.disabled)
        .flatMap((tpl) => (tpl.tasks ?? []).map((tt) => ({ ...tt, template: tpl.name })));
    } catch {
      this._templateChoices = [];
    }
  }

  private async _loadCopyChoices(): Promise<void> {
    if (this._copyChoices !== null) return;
    try {
      const res = await this.hass.connection.sendMessagePromise<{
        objects?: Array<{ entry_id: string; object: { name: string }; tasks?: MaintenanceTask[] }>;
      }>({ type: "maintenance_supporter/objects" });
      this._copyChoices = (res?.objects ?? []).flatMap((o) =>
        (o.tasks ?? [])
          .filter((tk) => !tk.battery_fleet_task && !tk.part_ref)
          .map((task) => ({ entryId: o.entry_id, objectName: o.object.name, task })),
      );
    } catch {
      this._copyChoices = [];
    }
  }

  private _applyTemplateTask(tt: TemplateTaskChoice): void {
    this._name = tt.name;
    this._type = MAINTENANCE_TYPE_KEYS.includes(tt.type) ? tt.type : "custom";
    const days = tt.interval_days && tt.interval_days > 0 ? String(tt.interval_days) : "";
    if (tt.schedule_type === "sensor_based") {
      this._scheduleType = "sensor_based";
      this._intervalDays = days;
    } else if (tt.schedule_type === "manual" || !days) {
      this._scheduleType = "manual";
    } else {
      this._scheduleType = "time_based";
      this._intervalDays = days;
      this._intervalUnit = "days";
    }
    if (tt.warning_days !== null && tt.warning_days !== undefined) this._warningDays = String(tt.warning_days);
    this._betaStep = "form";
    this._ruleSel = this._scheduleType === "sensor_based" ? "add" : "schedule";
    if (this._ruleSel === "add") {
      this._addTab = "device";
      void this._loadObjectDevice();
    }
  }

  /** Copy a task's settings into this new task (its object keeps the parts
   *  and tag of its own: those are left out). */
  private async _applyCopy(item: { entryId: string; task: MaintenanceTask }): Promise<void> {
    const target = this._entryId;
    const choices = this._objectChoices;
    await this._edit(item.entryId, item.task);
    this._taskId = null;
    this._entryId = target;
    this._objectChoices = choices;
    this._series = [];
    this._isFleetTask = false;
    this._lastPerformed = "";
    this._nfcTagId = "";
    this._consumesParts = {};
    this._sharedPoolsOpen = false;
    this._consumesQtyText = {};
    this._phaseDefs = this._phaseDefs.map((d) => ({ ...d, partId: "", partQty: "", extraParts: [] }));
    // The adaptive tuning and the environmental sensor are saved after the
    // create (task/create takes neither), and only when they differ from
    // what the task had: the new task has none (bug audit 2026-11-08, E8-1).
    this._adaptiveInitial = ADAPTIVE_UNSET;
    this._environmentalInitial = "";
    this._environmentalAttributeInitial = "";
    await Promise.all([this._loadParts(), this._loadForeignPools()]);
    this._betaStep = "form";
    this._ruleSel = "task";
  }

  private _choiceNote(c: RuleChoice, L: string): string {
    if (c.effect === "replace") return t("beta_rules_replaces", L);
    if (c.effect === "combine") return t("beta_rules_combines", L);
    if (c.effect === "safety") return t("beta_rules_adds_safety", L);
    return "";
  }

  private _renderAddPicker(L: string) {
    const tabs = html`
      <div class="add-tabs" role="tablist" aria-label=${t("beta_rules_add_rule", L)}>
        <button type="button" role="tab" class="add-tab-type" aria-selected=${this._addTab === "type" ? "true" : "false"}
          @click=${() => { this._addTab = "type"; }}>${t("beta_rules_by_type", L)}</button>
        <button type="button" role="tab" class="add-tab-device" aria-selected=${this._addTab === "device" ? "true" : "false"}
          @click=${() => { this._addTab = "device"; void this._loadObjectDevice(); }}>${t("beta_rules_by_device", L)}</button>
      </div>`;
    if (this._addTab === "type") {
      const choices = ruleChoices({ scheduleType: this._scheduleType, intervalDays: this._intervalDays, triggerType: this._triggerType });
      const item = (c: RuleChoice) => {
        const note = this._choiceNote(c, L);
        return html`
          <button type="button" class="add-choice" data-kind=${c.kind} data-value=${c.value} @click=${() => this._applyChoice(c)}>
            <ha-icon icon=${c.icon}></ha-icon>
            <span class="add-choice-text">
              <span>${c.kind === "trigger" ? triggerTypeLabel(c.value, L) : t(c.value, L)}</span>
              ${note ? html`<span class="add-choice-note">${note}</span>` : nothing}
            </span>
          </button>`;
      };
      return html`${tabs}
        <div class="add-group">${t("task_section_schedule", L)}</div>
        ${choices.filter((c) => c.kind === "schedule").map(item)}
        <div class="add-group">${t("task_section_trigger", L)}</div>
        ${choices.filter((c) => c.kind === "trigger").map(item)}`;
    }
    const dev = this._objectDevice;
    if (dev === null || dev.entryId !== this._entryId) return html`${tabs}<div class="field-help">…</div>`;
    if (!dev.deviceId && !dev.areaId) return html`${tabs}<div class="field-help beta-no-device">${t("beta_rules_no_device", L)}</div>`;
    const facts = deviceEntityFacts(this.hass, { deviceId: dev.deviceId, areaId: dev.areaId, ownPlatform: "maintenance_supporter" });
    if (!facts.length) {
      return html`${tabs}<div class="field-help beta-no-device">${t(dev.deviceId ? "beta_rules_no_device_entities" : "beta_rules_no_area_entities", L)}</div>`;
    }
    // The device's own entities first, under their own heading; the rest of
    // the area after them (2026-10-31: the device's are the likeliest).
    const areaId = dev.areaId || (dev.deviceId ? this.hass.devices?.[dev.deviceId]?.area_id : null) || "";
    const areaName = this.hass.areas?.[areaId]?.name || areaId;
    const hasDevice = facts.some((f) => f.group === "device");
    const heading = (f: (typeof facts)[number], i: number) => {
      if (i > 0 && facts[i - 1].group === f.group) return nothing;
      const text = f.group === "device"
        ? t("beta_rules_group_device", L)
        : t(hasDevice ? "beta_rules_group_area_more" : "beta_rules_group_area", L).replace("{area}", areaName);
      return html`<div class="add-group device-group" data-group=${f.group}>${text}</div>`;
    };
    return html`${tabs}
      ${facts.map((f, i) => html`${heading(f, i)}
        <div class="device-entity" data-entity=${f.entityId} data-group=${f.group}>
          <div class="device-entity-name">${f.name}</div>
          <div class="device-entity-choices">
            ${suggestionsFor(f).map((s) => html`
              <button type="button" class="add-choice" data-target=${s.target} data-type=${s.triggerType ?? ""} @click=${() => this._applySuggestion(s)}>
                <ha-icon icon=${s.icon}></ha-icon>
                <span>${s.target === "done_when" ? t("beta_rules_done_when_suggest", L) : triggerTypeLabel(s.triggerType ?? "", L)}</span>
              </button>`)}
          </div>
        </div>`)}`;
  }

  private _renderSidebarBody(sel: RuleRowId | "add", L: string) {
    switch (sel) {
      case "task": return this._renderIdentity(L);
      case "schedule": return this._renderScheduleSection(L);
      case "trigger": return this._renderTriggerSection(L);
      case "completion": return this._renderCompletionSection(L);
      case "people": return this._renderPeopleSection(L);
      case "notifications": return this._renderNotificationsSection(L);
      case "todo": return this._renderTodoSection(L);
      default: return this._renderAddPicker(L);
    }
  }

  /** The rows on the left, the selected one's section on the right (on a
   *  phone: right below the row). CSS `order` places the sidebar after the
   *  selected row, so both layouts come from one list. */
  private _renderRules(L: string) {
    const rows = buildRuleRows(this._ruleDraft(), {
      lang: L,
      entityName: (id) => entityName(this.hass, id),
      userName: (id) => this._userName(id),
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const groups: Array<{ title: string; ids: RuleRowId[]; add?: boolean }> = [
      { title: t("task_section_details", L), ids: ["task"] },
      { title: t("task_section_schedule", L), ids: ["schedule", "trigger"], add: true },
      { title: t("task_section_completion", L), ids: ["completion"] },
      { title: t("task_section_people", L), ids: ["people"] },
      { title: t("task_section_notifications", L), ids: ["notifications"] },
      { title: t("task_section_todo", L), ids: ["todo"] },
    ];
    let order = 0;
    let sidebarOrder = 1;
    const items: unknown[] = [];
    for (const g of groups) {
      order += 2;
      items.push(html`<h3 class="rules-group-title" style="order:${order}">${g.title}</h3>`);
      for (const id of g.ids) {
        const row = byId.get(id);
        if (!row) continue;
        order += 2;
        if (this._ruleSel === id) sidebarOrder = order + 1;
        const selected = this._ruleSel === id;
        items.push(html`
          <div class="rule-row ${selected ? "selected" : ""}" data-row=${row.id} style="order:${order}">
            <button type="button" class="rule-main" aria-expanded=${selected ? "true" : "false"} @click=${() => this._selectRule(row.id)}>
              <ha-icon icon=${row.icon}></ha-icon>
              <span class="rule-text">
                <span class="rule-sentence">${row.text}</span>
                ${row.chips.map((c) => html`<span class="rule-chip">${c}</span>`)}
                ${row.badges.length ? html`<span class="rule-badges">${row.badges.map((b) => html`<span class="rule-badge">${b}</span>`)}</span>` : nothing}
              </span>
            </button>
            ${row.removable ? html`
              <ha-icon-button class="rule-remove" .path=${DELETE_PATH} .label=${t("remove", L)} title=${t("remove", L)}
                @click=${() => this._removeRule(row.id)}></ha-icon-button>` : nothing}
          </div>`);
      }
      if (g.add) {
        order += 2;
        if (this._ruleSel === "add") sidebarOrder = order + 1;
        items.push(html`
          <button type="button" class="rule-add" style="order:${order}" aria-expanded=${this._ruleSel === "add" ? "true" : "false"}
            @click=${() => this._selectRule("add")}>
            <ha-icon icon="mdi:plus"></ha-icon>${t("beta_rules_add_rule", L)}
          </button>`);
      }
    }
    const sel = this._ruleSel;
    return html`
      <div class="rules-layout">
        ${items}
        <aside class="rules-sidebar ${sel ? "open" : ""}" style="order:${sidebarOrder}" aria-label=${sel ? this._sidebarTitle(sel, L) : t("beta_rules_select_hint", L)}>
          ${sel
            ? html`
                <div class="sidebar-head">
                  <ha-icon-button .path=${CLOSE_PATH} .label=${t("close", L)} @click=${() => { this._ruleSel = null; }}></ha-icon-button>
                  <span class="sidebar-title">${this._sidebarTitle(sel, L)}</span>
                </div>
                <div class="sidebar-body">${this._renderSidebarBody(sel, L)}</div>`
            : html`<div class="sidebar-hint">${t("beta_rules_select_hint", L)}</div>`}
        </aside>
      </div>`;
  }

  /** The object a new task goes to, when the dialog was opened without one. */
  private _renderObjectChoice(L: string) {
    if (this._taskId !== null || this._objectChoices.length === 0) return nothing;
    return html`
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${t("object", L)}</label>`}
        ${selectField({ label: t("object", L), value: this._entryId, onChange: (e: Event) => {
            this._entryId = (e.target as HTMLSelectElement).value;
            this._consumesParts = {};
            this._consumesQtyText = {};
            void this._loadParts();
            void this._loadForeignPools();
          } }, html`
          ${this._objectChoices.map((o) => html`<option value=${o.entry_id} ?selected=${o.entry_id === this._entryId}>${o.name}</option>`)}
        `)}
      </div>`;
  }

  private _renderChooser(L: string) {
    const item = (cls: string, icon: string, title: string, desc: string, go: () => void) => html`
      <button type="button" class="chooser-item ${cls}" @click=${go}>
        <ha-icon icon=${icon}></ha-icon>
        <span class="chooser-text">
          <span class="chooser-title">${title}</span>
          <span class="chooser-desc">${desc}</span>
        </span>
        <ha-icon icon="mdi:chevron-right"></ha-icon>
      </button>`;
    return html`
      ${this._renderObjectChoice(L)}
      <div class="chooser">
        ${item("chooser-scratch", "mdi:pencil", t("beta_new_scratch", L), t("beta_new_scratch_desc", L), () => {
          this._betaStep = "form";
          this._ruleSel = "task";
        })}
        ${item("chooser-sensor", "mdi:auto-fix", t("beta_new_from_sensor", L), t("beta_new_from_sensor_desc", L), () => {
          this._betaStep = "form";
          this._ruleSel = "add";
          this._addTab = "device";
          void this._loadObjectDevice();
        })}
        ${item("chooser-template", "mdi:text-box-outline", t("templates_from", L), t("beta_new_from_template_desc", L), () => {
          this._betaStep = "template";
          this._chooserFilter = "";
          void this._loadTemplateChoices();
        })}
        ${item("chooser-copy", "mdi:content-copy", t("beta_new_copy", L), t("beta_new_copy_desc", L), () => {
          this._betaStep = "copy";
          this._chooserFilter = "";
          void this._loadCopyChoices();
        })}
      </div>`;
  }

  private _renderSearch(L: string) {
    return html`<input type="search" class="chooser-search" aria-label=${t("beta_new_search", L)} placeholder=${t("beta_new_search", L)}
      .value=${this._chooserFilter} @input=${(e: Event) => { this._chooserFilter = (e.target as HTMLInputElement).value; }} />`;
  }

  private _renderTemplatePick(L: string) {
    if (this._templateChoices === null) return html`<div class="chooser-empty">…</div>`;
    const q = this._chooserFilter.trim().toLowerCase();
    const list = this._templateChoices.filter((tt) => !q || `${tt.name} ${tt.template}`.toLowerCase().includes(q)).slice(0, 200);
    return html`
      ${this._renderSearch(L)}
      <div class="chooser">
        ${list.length ? list.map((tt) => html`
          <button type="button" class="chooser-item template-task" @click=${() => this._applyTemplateTask(tt)}>
            <ha-icon icon=${tt.schedule_type === "sensor_based" ? "mdi:gauge" : "mdi:calendar-sync"}></ha-icon>
            <span class="chooser-text">
              <span class="chooser-title">${tt.name}</span>
              <span class="chooser-desc">${tt.template}${tt.interval_days ? html` · ${formatNumber(tt.interval_days, L)} ${t("unit_days", L)}` : nothing}</span>
            </span>
          </button>`) : html`<div class="chooser-empty">—</div>`}
      </div>`;
  }

  private _renderCopyPick(L: string) {
    if (this._copyChoices === null) return html`<div class="chooser-empty">…</div>`;
    const q = this._chooserFilter.trim().toLowerCase();
    const list = this._copyChoices.filter((c) => !q || `${c.task.name} ${c.objectName}`.toLowerCase().includes(q)).slice(0, 200);
    return html`
      ${this._renderSearch(L)}
      <div class="chooser">
        ${list.length ? list.map((c) => html`
          <button type="button" class="chooser-item copy-task" @click=${() => void this._applyCopy(c)}>
            <ha-icon icon="mdi:content-copy"></ha-icon>
            <span class="chooser-text">
              <span class="chooser-title">${c.task.name}</span>
              <span class="chooser-desc">${c.objectName}</span>
            </span>
          </button>`) : html`<div class="chooser-empty">—</div>`}
      </div>`;
  }

  private _renderBeta(L: string, title: string, hasNext: boolean) {
    const step = this._betaStep;
    return html`
      <ha-dialog open class="beta-dialog" .headerTitle=${title}
        .headerSubtitle=${this._series.length > 1
          ? t("task_series_position", L).replace("{n}", String(this._seriesIndex + 1)).replace("{total}", String(this._series.length))
          : undefined}
        @closed=${this._close}>
        <!-- HA's header (2026): the title beside the close button; on a
             step under the start screen HA's back arrow takes its place. -->
        ${step === "template" || step === "copy"
          ? html`<ha-icon-button slot="headerNavigationIcon" class="beta-back" .path=${BACK_PATH} .label=${t("back", L)}
              @click=${() => { this._betaStep = "choose"; }}></ha-icon-button>`
          : nothing}
        <div class="content beta-content">
          ${this._error ? notice("error", this._error) : nothing}
          ${this._warning ? notice("warning", this._warning) : nothing}
          ${step === "choose" ? this._renderChooser(L)
            : step === "template" ? this._renderTemplatePick(L)
            : step === "copy" ? this._renderCopyPick(L)
            : this._renderRules(L)}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>${t("cancel", L)}</ha-button>
          ${step === "form" && hasNext
            ? html`<ha-button appearance="plain" class="series-skip" .disabled=${this._loading} @click=${this._skipSeriesItem}>
                ${t("task_series_skip", L)}
              </ha-button>`
            : nothing}
          ${step === "form"
            ? html`<ha-button @click=${this._save} .disabled=${this._loading || this._incomplete()}>
                ${this._loading ? t("saving", L) : t(hasNext ? "task_series_save_next" : "save", L)}
              </ha-button>`
            : nothing}
        </div>
      </ha-dialog>
    `;
  }

  render() {
    if (!this._open) return html``;
    const L = this._lang;
    const title = this._taskId ? t("edit_task", L) : t("new_task", L);
    const hasNext = this._seriesIndex + 1 < this._series.length;
    if (this.betaEditor) return this._renderBeta(L, title, hasNext);
    return html`
      <ha-dialog open @closed=${this._close}>
        <div class="dialog-title">
          ${title}
          ${this._series.length > 1
            ? html`<span class="series-position">${t("task_series_position", L)
                .replace("{n}", String(this._seriesIndex + 1))
                .replace("{total}", String(this._series.length))}</span>`
            : nothing}
        </div>
        <div class="content">
          ${this._error ? notice("error", this._error) : nothing}
          ${this._warning ? notice("warning", this._warning) : nothing}
          ${this._renderIdentity(L)}
          ${this._renderScheduleSection(L)}
          ${this._renderTriggerSection(L)}
          ${this._renderCompletionSection(L)}
          ${this._renderPeopleSection(L)}
          ${this._renderNotificationsSection(L)}
          ${this._renderTodoSection(L)}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>${t("cancel", L)}</ha-button>
          ${hasNext
            ? html`<ha-button appearance="plain" class="series-skip" .disabled=${this._loading} @click=${this._skipSeriesItem}>
                ${t("task_series_skip", L)}
              </ha-button>`
            : nothing}
          <ha-button
            @click=${this._save}
            .disabled=${this._loading || this._incomplete()}
          >
            ${this._loading ? t("saving", L) : t(hasNext ? "task_series_save_next" : "save", L)}
          </ha-button>
        </div>
      </ha-dialog>
    `;
  }

  static styles = [nativeFieldStyles, formStyles, rulesStyles, css`
    .dialog-title {
      font-size: 18px;
      font-weight: 500;
      padding-bottom: 12px;
    }
    /* #129: entity/state pickers in the trigger form (ha-form + selector) */
    .entity-picker-form,
    .state-picker-form {
      display: block;
      margin: 8px 0;
    }
    /* #252: one block per kind of notification. */
    .notify-text {
      margin: 12px 0;
    }
    .notify-text-kind {
      font-weight: 500;
      margin-bottom: 4px;
    }
    /* D#229: one option per line — three sentences flowed into each other. */
    .trigger-end,
    .mirror-todo-choice {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin: 8px 0;
    }
    .trigger-end-option,
    .mirror-todo-option {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    /* v1.3.0: completion-action sections (.adaptive-section shares the shell
       but keeps its own class — tests count .ca-section elements) */
    .ca-section,
    .adaptive-section,
    .phases-section,
    .details-section {
      border: 1px solid var(--divider-color);
      border-radius: var(--ms-radius-6, 6px);
      padding: 8px 12px;
      margin-top: 8px;
    }
    .ca-section > summary,
    .adaptive-section > summary,
    .phases-section > summary,
    .details-section > summary {
      cursor: pointer;
      font-weight: 500;
    }
    .phases-section,
    .details-section {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .adaptive-section ms-textfield {
      width: 100%;
      margin-top: 8px;
      display: block;
    }
    .adaptive-section label {
      display: block;
      margin-top: 8px;
    }
    .ca-section ms-textfield,
    .ca-section ha-entity-picker,
    .ca-section ha-service-picker,
    .ca-section ha-form,
    .ca-section .qc-feedback {
      width: 100%;
      margin-top: 8px;
      display: block;
    }
    .ca-section .qc-feedback {
      padding: 8px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
    }
    .ca-test-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
    }
    .ca-test-ok { color: var(--success-color, #4caf50); font-size: 13px; }
    .ca-test-error { color: var(--error-color, #f44336); font-size: 13px; font-weight: 500; }
    .ca-test-error-block { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
    .ca-test-error-detail {
      font-size: 12px;
      color: var(--secondary-text-color);
      background: rgba(244, 67, 54, 0.08);
      padding: 6px 8px; border-radius: 4px;
      line-height: 1.4;
      word-break: break-word;
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 350px;
      max-height: 70vh;
      overflow-y: auto;
    }
    /* A phone, and a phone held sideways: 70 % of 390 px plus the title and
       the buttons was taller than the screen, so Save sat below its edge
       with nothing to scroll (2026-10-31). The dialog scrolls as a whole. */
    @media (max-width: 600px), (max-height: 500px) {
      .content {
        min-width: 0;
        max-height: none;
      }
    }
    .dialog-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 16px;
    }
    /* #233: what a one-tap completion cannot answer */
    .quick-complete-note {
      color: var(--warning-color, #ff9800);
    }
    /* #232: a responsible person outranks the people it is shared with */
    .shared-responsible-wins {
      color: var(--warning-color, #ff9800);
    }
    /* #235: "2 of 5" while a series of tasks is edited */
    .series-position {
      margin-inline-start: 8px;
      font-size: 14px;
      font-weight: 400;
      color: var(--secondary-text-color);
    }
    ms-textfield {
      display: block;
    }
    .checklist-textarea {
      width: 100%;
      min-height: 88px;
      padding: 8px;
      font-family: inherit;
      font-size: 14px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      resize: vertical;
      box-sizing: border-box;
    }
    .consumes-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 2px 0;
    }
    .phase-def {
      border: 1px solid var(--divider-color);
      border-radius: var(--ms-radius-6, 6px);
      padding: 8px;
      margin: 6px 0;
    }
    .phase-def-head {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .phase-def-head ms-textfield {
      flex: 1;
      min-width: 0;
    }
    .phase-part {
      max-width: 160px;
      padding: 6px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
    }
    .phase-qty {
      width: 64px;
      padding: 6px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
    }
    /* On a phone the name gets its own line: beside a part and its
     * quantity it was squeezed to nothing (audit 2026-10-17). */
    @media (max-width: 600px) {
      .phase-def-head {
        flex-wrap: wrap;
      }
      .phase-def-head ms-textfield {
        flex-basis: 100%;
      }
      .phase-part {
        flex: 1 1 0;
        min-width: 0;
        max-width: none;
      }
    }
    .phase-checklist {
      min-height: 56px;
      margin-top: 6px;
    }
    .phase-req-toggle {
      margin-top: 6px;
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .phase-req-fields {
      margin: 2px 0 0 22px;
      font-size: 13px;
    }
    .phase-remove {
      display: inline-flex;
      --ha-icon-button-size: 36px;
      --mdc-icon-button-size: 36px;
      color: var(--secondary-text-color);
    }
    /* #161 phase 2: reading slots — name wide, unit narrow, trash. */
    .readings-editor { margin-top: 14px; }
    .reading-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 4px 0;
    }
    .reading-row .reading-name { flex: 2; min-width: 0; }
    .reading-row .reading-unit { flex: 1; min-width: 0; max-width: 140px; }
    .reading-dup { color: var(--warning-color, #ff9800); margin-top: 6px; }
    .phase-seq-label {
      font-size: 12px;
      color: var(--secondary-text-color);
      margin-top: 8px;
    }
    .phase-seq {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      padding: 4px 0;
    }
    .phase-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 12px;
      background: var(--secondary-background-color);
      font-size: 13px;
    }
    .phase-chip-x {
      border: none;
      background: none;
      color: var(--secondary-text-color);
      cursor: pointer;
      padding: 0 2px;
      font-size: 12px;
    }
    .phase-seq-add {
      padding: 4px 8px;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
      background: transparent;
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .consumes-check {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1;
    }
    .consumes-qty {
      width: 64px;
      padding: 4px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
    }
    /* #111: other objects' pools sit behind a disclosure so the object's OWN
       parts stay the primary list; each group is headed by the owning object's
       name, so which pool a checkbox means is never a guess. */
    .shared-pools {
      margin-top: 6px;
    }
    .shared-pools > summary {
      cursor: pointer;
      padding: 2px 0;
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .shared-pool-owner {
      margin-top: 6px;
      font-size: 12px;
      font-weight: 500;
      color: var(--secondary-text-color);
    }
    .qc-cost { display: flex; flex-direction: column; gap: 4px; margin: 8px 0; }
    .qc-cost-label { font-size: 12px; color: var(--secondary-text-color); }
    .baseline-effective {
      margin-top: 2px;
      font-weight: 500;
      color: var(--primary-text-color);
    }
    /* Live computed trigger hint — reads the bound sensor and explains what
       happens next. Info-accented so it reads as guidance, not an error. */
    .trigger-live-hint {
      font-size: 12px;
      color: var(--secondary-text-color);
      border-left: 3px solid var(--info-color, #2196f3);
      background: rgba(33, 150, 243, 0.08);
      border-radius: 0 6px 6px 0;
      padding: 6px 10px;
      margin: 4px 0;
    }
    .trigger-live-hint.warn {
      color: var(--primary-text-color);
      border-left-color: var(--warning-color, #ff9800);
      background: rgba(255, 152, 0, 0.1);
    }
    .field-help a,
    .link-button {
      background: none;
      border: 0;
      padding: 0;
      color: var(--primary-color);
      cursor: pointer;
      font: inherit;
      text-decoration: underline;
    }
    .field-help a:hover,
    .link-button:hover {
      text-decoration: none;
    }
    /* Smaller refresh icon-button when shown next to the dropdown. */
    .select-row .link-button {
      margin-left: 8px;
      text-decoration: none;
      font-size: 16px;
    }
    .select-row .link-button:hover {
      color: var(--primary-color);
      opacity: 0.7;
    }
    .assignee-pool {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      margin-top: 4px;
    }
    .schedule-time-toggle {
      display: flex;
      margin: 8px 0 4px;
    }
    .weekday-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .weekday-chip {
      padding: 6px 12px;
      border: 1px solid var(--divider-color);
      border-radius: 16px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 13px;
      cursor: pointer;
    }
    .weekday-chip.selected {
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
      border-color: var(--primary-color, #03a9f4);
    }
    .weekday-chip:disabled {
      opacity: 0.45;
      cursor: default;
    }
    /* D#284: per person the name, below it the week on one line (the
       rule panel is narrow: beside the name the chips wrapped). */
    .weekday-rotation-row {
      display: grid;
      gap: 4px;
      margin: 8px 0;
    }
    .weekday-rotation-name {
      font-size: 14px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .weekday-rotation-row .weekday-chips { gap: 4px; }
    .weekday-rotation-row .weekday-chip { padding: 6px 8px; min-width: 42px; }
    .season-chip {
      padding: 6px 10px;
      border: 1px solid var(--divider-color);
      border-radius: 16px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 13px;
      cursor: pointer;
    }
    .season-chip.selected {
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
      border-color: var(--primary-color, #03a9f4);
    }
    .error.warning { color: var(--warning-color, #ff9800); }
    .error {
      color: var(--error-color, #f44336);
      font-size: 13px;
    }
    .required-completion {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 16px;
    }
  `];
}

if (!customElements.get("maintenance-task-dialog")) {
  customElements.define("maintenance-task-dialog", MaintenanceTaskDialog);
}
