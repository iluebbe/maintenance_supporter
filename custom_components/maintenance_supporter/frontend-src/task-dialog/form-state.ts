/** The task dialog's form state as plain functions of the form: load a task
 *  into the fields, the empty form, what the fields say (is it complete,
 *  which date does it keep, does the rule end by itself), what stops a save
 *  and what differs from the loaded task.
 *
 *  The fields themselves stay reactive state of the dialog element (tests
 *  and live scripts set them there, under their underscore names); every
 *  function here takes the element, or any object with the fields it
 *  names, as `form`. Nothing here keeps state of its own. */

import { canHoldUntilDone, isStateLatch } from "../helpers/completes-itself";
import { parseDurationMinutes } from "../helpers/duration";
import { mirrorChoice } from "../helpers/mirror-lists";
import { ownTextKinds } from "../helpers/notification-texts";
import { quickCompleteOn } from "../helpers/quick-complete";
import { asksResult } from "../helpers/result-check";
import { cleanWeekdays } from "../helpers/rotation-turns";
import { COMPLETE_WHEN_FOR_MINUTES_RANGE } from "../helpers/setting-ranges";
import { partLinkKey } from "../helpers/shared-parts";
import { fieldStates } from "../helpers/state-list";
import { openedRule } from "../helpers/state-rule-start";
import type { RuleDraft } from "../helpers/task-rules";
import { compoundLogic, entityName, primaryTriggerEntity, triggerEntityIds, triggerUnit } from "../helpers/trigger-entities";
import { applyTypeFields, emptyTypeFields, typeFieldsFromConfig } from "../helpers/trigger-fields";
import type { TriggerTypeFields } from "../helpers/trigger-fields";
import { formatNumber, t } from "../styles";
import type { AdaptiveConfig, MaintenanceTask, TaskSchedule, TriggerConfig } from "../types";
import { actionDataError } from "./completion-actions";
import type { HostOf } from "./host";
import { CALENDAR_KINDS, CONSUMES_QTY_RANGE } from "./vocab";

/** The form: every field a task is loaded into, the empty form resets and
 *  the save reads, with the settings and lists they depend on. The dialog
 *  element is one; the smaller functions below name just their fields. */
export type TaskForm = HostOf<
  | "_actionData" | "_actionDataJsonFallback" | "_actionPresent" | "_actionService" | "_actionSkipAuto"
  | "_actionTargetEntity" | "_actionTargetInitial" | "_actionTargetStored" | "_actionTestError"
  | "_actionTesting" | "_actionTestResult" | "_adaptiveAlpha" | "_adaptiveEnabled" | "_adaptiveInitial"
  | "_adaptiveMax" | "_adaptiveMin" | "_adaptiveOpen" | "_adaptivePrediction" | "_adaptiveSeasonal"
  | "_adaptiveWasEnabled" | "_allowSkip" | "_assigneePool" | "_autoCompleteOnRecovery"
  | "_availableAttributes" | "_calendarEntity" | "_calMonths" | "_calOffset" | "checklistsEnabled"
  | "_checklistText" | "_completeWhenAnyTime" | "_completeWhenEntity" | "_completeWhenFor"
  | "_completeWhenState" | "completionActionsEnabled" | "_compoundConditions" | "_compoundLogic"
  | "_consumesParts" | "_consumesQtyText" | "_customIcon" | "defaultWarningDays" | "_detailsOpen"
  | "_documentationUrl" | "_domBusiness" | "_domDay" | "_domLastDay" | "_dueDate" | "_earliestCompletionDays"
  | "_enabled" | "_endsCount" | "_endsMode" | "_endsUntil" | "_entityDomain" | "_entryId"
  | "_environmentalAttribute" | "_environmentalAttributeInitial" | "_environmentalEntity"
  | "_environmentalInitial" | "_foreignOwners" | "_hadCalMonths" | "hass" | "_holdUntilDone"
  | "_intervalAnchor" | "_intervalDays" | "_intervalUnit" | "_isFleetTask" | "_keepsDate" | "_keptSchedule" | "_labels"
  | "_lang" | "_lastPerformed" | "_liveBaselineValue" | "_loadedLastPerformed" | "_loadedResponsibleUserId"
  | "mirrorTodoDefault" | "_mirrorTodoEntities" | "_mirrorTodoMode" | "_name" | "_nfcTagId" | "_notes"
  | "_notifyEnabled" | "_notifyIcon" | "_notifyTexts" | "_notifyTextsOpen" | "_nth" | "_nthWeekday"
  | "_openedRule" | "_askResult" | "_onFailDue" | "_onFailPause" | "_onFailPauseSelf"
  | "_objectMirrorLists" | "parts" | "_phaseDefs" | "_phaseSeq" | "_phasesOpen" | "_priority" | "_qcCost"
  | "_qcDuration" | "_qcFeedback" | "_qcNotes" | "_qcValuesOpen" | "_quickOn" | "_readings" | "_readingsOpen" | "_readingUnit"
  | "_requiredCompletion" | "_requireTagScan" | "_responsibleUserId" | "_rotationStrategy" | "_scheduleTime"
  | "scheduleTimeEnabled" | "_scheduleTimeOn" | "_scheduleType" | "_seasonMonths" | "_sharedPoolsOpen"
  | "_suggestedAttributes" | "_taskId" | "todoPersonLists" | "_triggerAbove" | "_triggerAttribute"
  | "_triggerBaselineValue" | "_triggerBelow" | "_triggerCombinator" | "_triggerDaysBefore"
  | "_triggerDeltaMode" | "_triggerDetailAttribute" | "_triggerEntityId" | "_triggerEntityIds"
  | "_triggerEntityLogic" | "_triggerEquals" | "_triggerForMinutes" | "_triggerFromState"
  | "_triggerIdleDays" | "_triggerIdleMode" | "_triggerNotEquals" | "_triggerOnStates"
  | "_triggerRuntimeHours" | "_triggerRuntimeMaxSession" | "_triggerTargetChanges" | "_triggerTargetValue"
  | "_triggerTemplate" | "_triggerToState" | "_triggerType" | "_type" | "_warningDays" | "_weekdayAssignees"
  | "_weekdays"
>;

// Backend defaults for the adaptive tuning fields (ewa_alpha / min / max days).
export const ADAPTIVE_DEFAULTS = { alpha: "0.3", min: "7", max: "365" } as const;
/** The adaptive fields as one comparable value (save only what changed). */
export function adaptiveSnapshot(...fields: [boolean, string, string, string, boolean, boolean]): string {
  return JSON.stringify(fields);
}
/** A task without adaptive tuning: off, the defaults, seasonal and the
 *  sensor prediction on. */
export const ADAPTIVE_UNSET = adaptiveSnapshot(false, ADAPTIVE_DEFAULTS.alpha, ADAPTIVE_DEFAULTS.min, ADAPTIVE_DEFAULTS.max, true, true);

export function adaptiveSnapshotOf(form: HostOf<"_adaptiveAlpha" | "_adaptiveEnabled" | "_adaptiveMax" | "_adaptiveMin" | "_adaptivePrediction" | "_adaptiveSeasonal">): string {
  return adaptiveSnapshot(
    form._adaptiveEnabled, form._adaptiveAlpha, form._adaptiveMin,
    form._adaptiveMax, form._adaptiveSeasonal, form._adaptivePrediction,
  );
}

/** The adaptive tuning differs from what the task had (it is saved through
 *  its own endpoint, and only then). */
export function adaptiveChanged(form: TaskForm): boolean {
  return adaptiveSnapshotOf(form) !== form._adaptiveInitial;
}

/** The environmental sensor or its attribute differs from what the task had. */
export function environmentalChanged(form: HostOf<"_environmentalAttribute" | "_environmentalAttributeInitial" | "_environmentalEntity" | "_environmentalInitial">): boolean {
  return form._environmentalEntity !== form._environmentalInitial
    || form._environmentalAttribute !== form._environmentalAttributeInitial;
}

/** One condition of a compound trigger — a flat trigger the user edits inline.
 *  String-typed like the top-level fields (form inputs); coerced on save. */
export interface CompoundConditionDraft extends TriggerTypeFields {
  entityIds: string; // comma-separated raw input
  /** Original keys this editor has no fields for (attribute, baseline, ...).
   *  Spread back on save so a compound roundtrip never drops them (#103 class). */
  carry: Partial<TriggerConfig>;
}

export function emptyCondition(): CompoundConditionDraft {
  return { entityIds: "", ...emptyTypeFields(), carry: {} };
}

/** Keys the compound editor owns via its own form fields — everything else
 *  travels through `carry` untouched. */
export const MANAGED_CONDITION_KEYS = new Set([
  "entity_id", "entity_ids", "type", "attribute",
  "trigger_above", "trigger_below", "trigger_equals", "trigger_not_equals", "trigger_for_minutes",
  "trigger_target_value", "trigger_delta_mode",
  "trigger_from_state", "trigger_to_state", "trigger_target_changes",
  "trigger_runtime_hours", "trigger_on_states",
  "trigger_days_before",
  // D#275: the idle rule's quiet days and what counts as quiet.
  "trigger_idle_days", "trigger_idle_mode",
]);

/** Map a persisted compound condition (storage shape) to an editable draft. */
export function conditionToDraft(c: TriggerConfig): CompoundConditionDraft {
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
export function draftToCondition(d: CompoundConditionDraft): TriggerConfig | null {
  const ids = d.entityIds.split(",").map((s) => s.trim()).filter(Boolean);
  if (ids.length === 0) return null;
  const c: TriggerConfig = { ...(d.carry || {}), entity_id: ids[0], entity_ids: ids, type: d.type };
  applyTypeFields(c, d);
  return c;
}

// ── Loading a task, the empty form ────────────────────────────────────

/** A nested schedule into the form: a loaded task's, or the one a template's
 *  task is created with. The calendar kinds live nowhere else; season and
 *  series end belong to an interval too. */
export function loadSchedule(form: TaskForm, sched: TaskSchedule | null | undefined): void {
  form._weekdays = sched?.kind === "weekdays" ? [...(sched.weekdays ?? [])] : [];
  form._nth = sched?.kind === "nth_weekday" ? String(sched.nth ?? 1) : "1";
  form._nthWeekday = sched?.kind === "nth_weekday" ? String(sched.weekday ?? 5) : "5";
  form._domDay = sched?.kind === "day_of_month" && (sched.day ?? 1) >= 1 ? String(sched.day ?? 1) : "1";
  form._domLastDay = sched?.kind === "day_of_month" && sched.day === -1;
  form._domBusiness = sched?.kind === "day_of_month" && sched.business === true;
  form._calMonths = (sched?.kind === "day_of_month" || sched?.kind === "nth_weekday") && Array.isArray(sched.months)
    ? [...sched.months]
    : [];
  form._hadCalMonths = form._calMonths.length > 0;
  form._calendarEntity = sched?.kind === "calendar" ? (sched.entity_id || "") : "";
  form._calOffset = sched?.offset ? String(sched.offset) : "0";
  // Recurrence extras — read from the nested schedule wherever it lives.
  form._seasonMonths = Array.isArray(sched?.season_months) ? [...sched!.season_months] : [];
  const ends = sched?.ends;
  if (ends && typeof ends.count === "number") {
    form._endsMode = "count"; form._endsCount = String(ends.count); form._endsUntil = "";
  } else if (ends && typeof ends.until === "string") {
    form._endsMode = "until"; form._endsUntil = ends.until; form._endsCount = "";
  } else {
    form._endsMode = "never"; form._endsCount = ""; form._endsUntil = "";
  }
}

/** Load a task into the form fields (the dialog's edit and copy). Every
 *  field is set, in the order the dialog always set them; a task without
 *  a sensor rule gets the empty rule. */
export function loadTask(form: TaskForm, task: MaintenanceTask): void {
  form._openedRule = openedRule(task.trigger_config, task.trigger_active === true);
  form._isFleetTask = task.battery_fleet_task === true;
  form._name = task.name;
  form._type = task.type;
  form._scheduleType = task.schedule_type;
  // Preserve null (= no safety interval set) instead of forcing "30".
  // Bug #42: the old `?.toString() || "30"` fallback reverted a cleared
  // safety_interval back to 30 on next edit, silently overwriting the
  // user's intent the moment they touched any other field and saved.
  form._intervalDays = task.interval_days != null ? String(task.interval_days) : "";
  form._intervalUnit = task.interval_unit || "days";
  form._dueDate = task.due_date || "";
  form._keepsDate = task.schedule_type === "sensor_based" && !!task.due_date;
  loadSchedule(form, task.schedule);
  form._keptSchedule = task.schedule_type === "sensor_based" && CALENDAR_KINDS.includes(task.schedule?.kind ?? "")
    ? (task.schedule as TaskSchedule)
    : null;
  form._warningDays = task.warning_days.toString();
  form._earliestCompletionDays =
    task.earliest_completion_days != null ? String(task.earliest_completion_days) : "";
  form._intervalAnchor = task.interval_anchor || "completion";
  form._notes = task.notes || "";
  form._documentationUrl = task.documentation_url || "";
  form._customIcon = task.custom_icon || "";
  form._notifyIcon = task.notify_icon || "";
  form._notifyTexts = Object.fromEntries(Object.entries(task.notification_texts ?? {}).map(([k, v]) => [k, { ...v }]));
  form._notifyTextsOpen = ownTextKinds(form._notifyTexts).length > 0;
  form._priority = task.priority || "normal";
  form._labels = (task.labels || []).join(", ");
  form._mirrorTodoEntities = [...(task.mirror_todo_entities || [])];
  form._mirrorTodoMode = form._mirrorTodoEntities.length ? "own" : task.mirror_todo_use_default === false ? "none" : "default";
  form._completeWhenEntity = task.complete_when?.entity_id || "";
  form._completeWhenState = task.complete_when?.to_state || "";
  form._completeWhenAnyTime = !!task.complete_when?.any_time;
  form._completeWhenFor = task.complete_when?.for_minutes ? String(task.complete_when.for_minutes) : "";
  form._enabled = task.enabled !== false;
  form._lastPerformed = task.last_performed || "";
  form._loadedLastPerformed = form._lastPerformed;
  form._nfcTagId = task.nfc_tag_id || "";
  form._requireTagScan = !!task.require_tag_scan;
  form._allowSkip = task.allow_skip !== false;
  // D#321: the rule is read whole; one of a task that does not ask is none.
  form._askResult = asksResult(task);
  form._onFailDue = (form._askResult && task.on_fail?.due) || "";
  form._onFailPause = form._onFailDue ? [...(task.on_fail?.pause ?? [])] : [];
  form._onFailPauseSelf = !!form._onFailDue && task.on_fail?.pause_self === true;
  form._notifyEnabled = task.notify_enabled !== false;
  form._readingUnit = task.reading_unit || "";
  form._readings = (task.readings || []).map((s) => ({ ...s }));
  form._readingsOpen = !!form._readingUnit || form._readings.length > 0;
  // Whole link, entry_id included — hydrating only part_id would turn every
  // shared-pool link into an own-part link on the next save (#111).
  form._consumesParts = Object.fromEntries(
    (task.consumes_parts || []).map((l) => [partLinkKey(l), { ...l }]),
  );
  form._sharedPoolsOpen = hasForeignPick(form);
  form._consumesQtyText = {};
  form._responsibleUserId = task.responsible_user_id || null;
  form._loadedResponsibleUserId = form._responsibleUserId;
  form._assigneePool = [...(task.assignee_pool || [])];
  form._rotationStrategy = task.rotation_strategy || "";
  form._weekdayAssignees = cleanWeekdays(task.weekday_assignees, form._assigneePool);

  form._checklistText = (task.checklist || []).join("\n");
  form._phaseDefs = Object.entries(task.phases || {}).map(([id, def]) => {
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
  form._phasesOpen = form._phaseDefs.length > 0;
  form._phaseSeq = [...(task.phase_sequence || [])];
  form._requiredCompletion = [...(task.required_completion_fields || [])];
  form._scheduleTime = task.schedule_time || "";
  form._scheduleTimeOn = !!task.schedule_time;

  // v1.3.0: hydrate on_complete_action + quick_complete_defaults
  const oca = task.on_complete_action;
  if (oca && oca.service) {
    form._actionService = oca.service;
    const tgt = oca.target?.entity_id;
    form._actionTargetEntity = Array.isArray(tgt) ? (tgt[0] || "") : (tgt || "");
    form._actionTargetStored = oca.target && typeof oca.target === "object"
      ? JSON.parse(JSON.stringify(oca.target)) as Record<string, unknown>
      : null;
    form._actionTargetInitial = form._actionTargetEntity;
    form._actionData = (oca.data && typeof oca.data === "object") ? { ...oca.data } : {};
    form._actionDataJsonFallback = "";
    form._actionSkipAuto = oca.skip_auto === true;
    form._actionPresent = true;
  } else {
    form._actionService = "";
    form._actionTargetEntity = "";
    form._actionTargetStored = null;
    form._actionTargetInitial = "";
    form._actionData = {};
    form._actionDataJsonFallback = "";
    form._actionSkipAuto = false;
    form._actionPresent = false;
  }
  const qcd = task.quick_complete_defaults;
  form._quickOn = quickCompleteOn(task);
  form._qcNotes = qcd?.notes || "";
  form._qcCost = qcd?.cost != null ? String(qcd.cost) : "";
  form._qcDuration = qcd?.duration != null ? String(qcd.duration) : "";
  form._qcFeedback = (qcd?.feedback as "needed" | "not_needed" | "not_sure" | undefined) || "";
  form._qcValuesOpen = quickCompletePrefilled(form);

  const ac: Partial<AdaptiveConfig> = task.adaptive_config || {};
  form._environmentalEntity = ac.environmental_entity || "";
  form._environmentalAttribute = ac.environmental_attribute || "";
  form._environmentalInitial = form._environmentalEntity;
  form._environmentalAttributeInitial = form._environmentalAttribute;
  form._adaptiveEnabled = !!ac.enabled;
  form._adaptiveOpen = form._adaptiveEnabled;
  form._adaptiveAlpha = ac.ewa_alpha?.toString() ?? ADAPTIVE_DEFAULTS.alpha;
  form._adaptiveMin = ac.min_interval_days?.toString() ?? ADAPTIVE_DEFAULTS.min;
  form._adaptiveMax = ac.max_interval_days?.toString() ?? ADAPTIVE_DEFAULTS.max;
  form._adaptiveSeasonal = ac.seasonal_enabled !== false;
  form._adaptivePrediction = ac.sensor_prediction_enabled !== false;
  form._adaptiveInitial = adaptiveSnapshotOf(form);
  form._adaptiveWasEnabled = form._adaptiveEnabled;

  if (task.trigger_config) {
    const tc = task.trigger_config;
    // A trigger stored with only the plural entity_ids (e.g. the Battery
    // Fleet task) must still hydrate the singular field — the save path
    // gates on _triggerEntityId and would otherwise NULL the whole trigger
    // on an unrelated edit (issue #106).
    form._triggerEntityId = primaryTriggerEntity(tc) || "";
    form._triggerEntityIds = triggerEntityIds(tc);
    form._triggerEntityLogic = tc.entity_logic || "any";
    setTypeFields(form, typeFieldsFromConfig(tc));
    form._triggerCombinator = tc.trigger_combinator === "all" ? "all" : "any";
    // Flat-form-only fields (a compound condition carries them via `carry`).
    form._triggerBaselineValue = tc.trigger_baseline_value?.toString() || "";
    form._liveBaselineValue = task.trigger_baseline_value ?? null;
    form._autoCompleteOnRecovery = tc.auto_complete_on_recovery || false;
    form._holdUntilDone = tc.trigger_hold_until_done === true;
    form._triggerRuntimeMaxSession = tc.trigger_runtime_max_session_seconds?.toString() || "";
    form._triggerDetailAttribute = tc.detail_attribute || "";
    if (tc.type === "compound") {
      form._compoundLogic = compoundLogic(tc);
      form._compoundConditions = (tc.conditions || []).map(conditionToDraft);
    } else {
      form._compoundLogic = "AND";
      form._compoundConditions = [];
    }
  } else {
    resetTriggerFields(form);
  }

  form._detailsOpen =
    form._priority !== "normal" || !!form._labels.trim() || !!form._documentationUrl.trim() || !!form._customIcon;
}

/** The fields of a new, empty task. */
export function resetFormFields(form: TaskForm): void {
  form._openedRule = null;
  form._detailsOpen = false;
  form._name = "";
  form._type = "custom";
  form._scheduleType = "time_based";
  form._intervalDays = "30";
  form._intervalUnit = "days";
  form._dueDate = "";
  form._keepsDate = false;
  form._keptSchedule = null;
  form._warningDays = String(form.defaultWarningDays);
  form._earliestCompletionDays = "";
  form._intervalAnchor = "completion";
  form._weekdays = [];
  form._nth = "1";
  form._nthWeekday = "5";
  form._domDay = "1";
  form._domLastDay = false;
  form._domBusiness = false;
  form._calOffset = "0";
  form._calMonths = [];
  form._hadCalMonths = false;
  form._calendarEntity = "";
  form._seasonMonths = [];
  form._endsMode = "never";
  form._endsCount = "";
  form._endsUntil = "";
  form._notes = "";
  form._documentationUrl = "";
  form._customIcon = "";
  form._notifyIcon = "";
  form._notifyTexts = {};
  form._notifyTextsOpen = false;
  form._priority = "normal";
  form._labels = "";
  form._mirrorTodoEntities = [];
  form._mirrorTodoMode = "default";
  form._completeWhenEntity = "";
  form._completeWhenState = "";
  form._completeWhenAnyTime = false;
  form._completeWhenFor = "";
  form._enabled = true;
  form._lastPerformed = "";
  form._nfcTagId = "";
  form._requireTagScan = false;
  form._allowSkip = true;
  form._askResult = false;
  form._onFailDue = "";
  form._onFailPause = [];
  form._onFailPauseSelf = false;
  // "No notifications" of the task edited before carried into the next
  // New task (bug audit 2026-10-16, P2).
  form._notifyEnabled = true;
  form._readingUnit = "";
  form._readings = [];
  form._readingsOpen = false;
  form._consumesParts = {};
  form._sharedPoolsOpen = false;
  form._consumesQtyText = {};
  form._responsibleUserId = null;
  form._assigneePool = [];
  form._rotationStrategy = "";
  form._weekdayAssignees = [null, null, null, null, null, null, null];
  form._checklistText = "";
  form._phaseDefs = [];
  form._phasesOpen = false;
  form._phaseSeq = [];
  form._requiredCompletion = [];
  form._scheduleTime = "";
  form._scheduleTimeOn = false;
  form._environmentalEntity = "";
  form._environmentalAttribute = "";
  form._environmentalInitial = "";
  form._environmentalAttributeInitial = "";
  form._adaptiveEnabled = false;
  form._adaptiveOpen = false;
  form._adaptiveAlpha = ADAPTIVE_DEFAULTS.alpha;
  form._adaptiveMin = ADAPTIVE_DEFAULTS.min;
  form._adaptiveMax = ADAPTIVE_DEFAULTS.max;
  form._adaptiveSeasonal = true;
  form._adaptivePrediction = true;
  form._adaptiveInitial = adaptiveSnapshotOf(form);
  form._adaptiveWasEnabled = false;
  // v1.3.0
  form._actionService = "";
  form._actionTargetEntity = "";
  form._actionTargetStored = null;
  form._actionTargetInitial = "";
  form._actionData = {};
  form._actionDataJsonFallback = "";
  form._actionSkipAuto = false;
  form._actionPresent = false;
  form._actionTesting = false;
  form._actionTestResult = "";
  form._actionTestError = "";
  form._quickOn = false;
  form._qcNotes = "";
  form._qcCost = "";
  form._qcDuration = "";
  form._qcFeedback = "";
  form._qcValuesOpen = false;
  resetTriggerFields(form);
}

/** The flat trigger form's shared per-type fields as one struct — the
 *  same shape a compound condition draft edits (typeFieldsFromConfig /
 *  applyTypeFields are the one rule set for both). */
export function typeFieldsOf(form: TaskForm): TriggerTypeFields {
  return {
    type: form._triggerType,
    attribute: form._triggerAttribute,
    above: form._triggerAbove,
    below: form._triggerBelow,
    equals: form._triggerEquals,
    notEquals: form._triggerNotEquals,
    forMinutes: form._triggerForMinutes,
    targetValue: form._triggerTargetValue,
    deltaMode: form._triggerDeltaMode,
    fromState: form._triggerFromState,
    toState: form._triggerToState,
    targetChanges: form._triggerTargetChanges,
    runtimeHours: form._triggerRuntimeHours,
    onStates: form._triggerOnStates,
    daysBefore: form._triggerDaysBefore,
    idleDays: form._triggerIdleDays,
    idleMode: form._triggerIdleMode,
    template: form._triggerTemplate,
  };
}

export function setTypeFields(form: TaskForm, f: TriggerTypeFields): void {
  form._triggerType = f.type;
  form._triggerAttribute = f.attribute;
  form._triggerAbove = f.above;
  form._triggerBelow = f.below;
  form._triggerEquals = f.equals;
  form._triggerNotEquals = f.notEquals;
  form._triggerForMinutes = f.forMinutes;
  form._triggerTargetValue = f.targetValue;
  form._triggerDeltaMode = f.deltaMode;
  form._triggerFromState = f.fromState;
  form._triggerToState = f.toState;
  form._triggerTargetChanges = f.targetChanges;
  form._triggerRuntimeHours = f.runtimeHours;
  form._triggerOnStates = f.onStates;
  form._triggerDaysBefore = f.daysBefore;
  form._triggerIdleDays = f.idleDays;
  form._triggerIdleMode = f.idleMode;
  form._triggerTemplate = f.template;
}

/** The empty sensor rule, and nothing known about its entity's attributes. */
export function resetTriggerFields(form: TaskForm): void {
  form._triggerEntityId = "";
  form._triggerEntityIds = [];
  form._triggerEntityLogic = "any";
  form._suggestedAttributes = [];
  form._availableAttributes = [];
  form._entityDomain = "";
  setTypeFields(form, emptyCondition());
  form._triggerCombinator = "any";
  form._triggerBaselineValue = "";
  form._liveBaselineValue = null;
  form._autoCompleteOnRecovery = false;
  form._holdUntilDone = false;
  form._triggerRuntimeMaxSession = "";
  form._triggerDetailAttribute = "";
  form._compoundLogic = "AND";
  form._compoundConditions = [];
}

// ── What the fields say ───────────────────────────────────────────────

/** A one-time task without its date: the backend refuses it (DRY audit
 *  2026-10-12, BI5-A5), so Save waits for the date. */
export function missingDueDate(form: HostOf<"_dueDate" | "_scheduleType">): boolean {
  return form._scheduleType === "one_time" && !form._dueDate;
}

/** A time-based task without its interval: the backend refuses it too
 *  (it used to make a manual task of it), so Save waits for the interval
 *  (bug audit 2026-11-08, W8-1). */
export function missingInterval(form: HostOf<"_intervalDays" | "_scheduleType">): boolean {
  return form._scheduleType === "time_based" && !(parseInt(form._intervalDays, 10) > 0);
}

/** "On weekdays" without a day: it was saved, and a task on no weekday
 *  never has a due date, so it read OK for good with no reminder. Save
 *  waits for a day, like the two above (bug audit 2026-11-14, F9-3). The
 *  other calendar kinds always carry their pattern (the nth weekday and
 *  the day of the month have defaults, the calendar entity is checked on
 *  save). */
export function missingWeekdays(form: HostOf<"_scheduleType" | "_weekdays">): boolean {
  return form._scheduleType === "weekdays" && form._weekdays.length === 0;
}

/** A template rule without its text: the backend refuses it, and saved
 *  as "no rule" it would quietly take the rule off the task. Save waits
 *  for the text (the rule's row says "Write a template"). */
export function missingTemplate(form: HostOf<"_scheduleType" | "_triggerTemplate" | "_triggerType">): boolean {
  return form._scheduleType === "sensor_based" && form._triggerType === "template" && !form._triggerTemplate.trim();
}

/** What Save waits for: a name and the schedule's own date, interval or
 *  weekdays, a template rule's text. */
export function isIncomplete(form: HostOf<"_dueDate" | "_intervalDays" | "_name" | "_scheduleType" | "_triggerTemplate" | "_triggerType" | "_weekdays">): boolean {
  return !form._name.trim() || missingDueDate(form) || missingInterval(form) || missingWeekdays(form) || missingTemplate(form);
}

/** The date a sensor-based task keeps from being a one-time task. A safety
 *  interval takes its place (a task has one schedule). */
export function keptDueDate(form: HostOf<"_dueDate" | "_intervalDays" | "_keepsDate" | "_scheduleType">): string {
  return showsKeptDate(form) ? form._dueDate : "";
}

/** Its field stays while it is emptied, so the date can be typed anew. */
export function showsKeptDate(form: HostOf<"_intervalDays" | "_keepsDate" | "_scheduleType">): boolean {
  return form._keepsDate && form._scheduleType === "sensor_based" && !(parseInt(form._intervalDays, 10) > 0);
}

/** The weekday, monthly or calendar schedule a sensor-based task had when it
 *  was loaded. The form shows it but has no fields for it beside a rule; a
 *  safety interval takes its place, like a kept date's. */
export function keptSchedule(form: HostOf<"_intervalDays" | "_keptSchedule" | "_scheduleType">): TaskSchedule | null {
  return form._scheduleType === "sensor_based" && !(parseInt(form._intervalDays, 10) > 0) ? form._keptSchedule : null;
}

/** The rule being edited, as far as what ends it goes. */
export function endShape(form: HostOf<"_triggerFromState" | "_triggerTargetChanges" | "_triggerToState" | "_triggerType">) {
  return {
    type: form._triggerType,
    trigger_target_changes: form._triggerTargetChanges === "" ? undefined : Number(form._triggerTargetChanges),
    trigger_from_state: fieldStates(form._triggerFromState),
    trigger_to_state: fieldStates(form._triggerToState),
  };
}

/** D#229: a plain state-change trigger with one transition and a from- or
 *  to-state is a latch that ends by itself when the state ends — the one
 *  trigger that can instead hold until the task is done. */
export function ruleIsStateLatch(form: HostOf<"_triggerFromState" | "_triggerTargetChanges" | "_triggerToState" | "_triggerType">): boolean {
  return isStateLatch(endShape(form));
}

/** D#229: the triggers that end by themselves and so may instead hold
 *  until the task is done: the state latch, a threshold (the value back in
 *  range) and a date from a sensor (a later date reported). A counter and
 *  a runtime only end with a completion (helpers/completes-itself). */
export function endsByItself(form: HostOf<"_triggerFromState" | "_triggerTargetChanges" | "_triggerToState" | "_triggerType">): boolean {
  return canHoldUntilDone(endShape(form));
}

/** #156: above/below are OR-ed server-side — `below > above` makes every
 *  reading a hit, so the trigger never clears (and never auto-completes). */
export function thresholdLimitsOverlap(form: HostOf<"_triggerAbove" | "_triggerBelow">): boolean {
  const above = parseFloat(form._triggerAbove);
  const below = parseFloat(form._triggerBelow);
  return !isNaN(above) && !isNaN(below) && below > above;
}

/** The rule's own settings beside its per-type fields: how its entities
 *  combine, the counting start value (#102) and the session cap (#149).
 *  A flat rule saves them, a compound condition keeps them in its carry
 *  (the backend's conditions read them); combining two rules dropped them
 *  (bug audit 2026-11-08, E8-2). Holding until done is not one of them:
 *  it is a plain rule's, the server drops it from a condition (D#229). */
export function ownRuleFields(form: HostOf<"_triggerBaselineValue" | "_triggerDeltaMode" | "_triggerEntityLogic" | "_triggerRuntimeMaxSession" | "_triggerType">, entityIds: string[]): Partial<TriggerConfig> {
  const own: Partial<TriggerConfig> = {};
  // Multi-entity: store entity_logic for all trigger types
  if (entityIds.length > 1) own.entity_logic = form._triggerEntityLogic;
  if (form._triggerType === "counter" && form._triggerDeltaMode && form._triggerBaselineValue) {
    // #102: optional counting start value ("last service was at X").
    // Empty = count from the reading at creation / keep the live
    // baseline; the backend clears stale Store state when it changes.
    const b = parseFloat(form._triggerBaselineValue);
    if (!isNaN(b) && b >= 0) own.trigger_baseline_value = b;
  } else if (form._triggerType === "runtime" && form._triggerRuntimeMaxSession) {
    // #149: per-session cap (seconds) against sensors stuck ON.
    const v = parseInt(form._triggerRuntimeMaxSession, 10);
    if (!isNaN(v) && v > 0) own.trigger_runtime_max_session_seconds = v;
  }
  return own;
}

/** A task already drawing on a shared pool opens that section expanded — a
 *  collapsed disclosure would hide a link that is very much active. */
export function hasForeignPick(form: HostOf<"_consumesParts">): boolean {
  return Object.values(form._consumesParts).some((l) => !!l.entry_id);
}

/** Which completion fields the Quick complete prefill answers. */
export function quickCompletePrefill(form: HostOf<"_qcCost" | "_qcDuration" | "_qcNotes">): Record<string, boolean> {
  return {
    notes: !!form._qcNotes.trim(),
    cost: !isNaN(parseFloat(form._qcCost)),
    duration: parseDurationMinutes(form._qcDuration) !== null,
    photo: false,
    user: true,
  };
}

/** The prefill sets a value (notes, cost, duration or the feedback). */
export function quickCompletePrefilled(form: HostOf<"_qcCost" | "_qcDuration" | "_qcFeedback" | "_qcNotes">): boolean {
  const p = quickCompletePrefill(form);
  return p.notes || p.cost || p.duration || !!form._qcFeedback;
}

/** What the save sends for the to-do lists, and the lists the task then
 *  goes onto while due (the notifications row's chips). */
export function mirrorChoiceOf(form: TaskForm) {
  return mirrorChoice(form.hass, form._mirrorTodoMode, form.mirrorTodoDefault, form._mirrorTodoEntities, form._objectMirrorLists, form.todoPersonLists, {
    responsible_user_id: form._responsibleUserId,
    assignee_pool: form._assigneePool,
  });
}

/** The form state as the rule rows read it (helpers/task-rules). */
export function ruleDraftOf(form: TaskForm): RuleDraft {
  const flatIds = form._triggerEntityIds.length ? form._triggerEntityIds : form._triggerEntityId ? [form._triggerEntityId] : [];
  return {
    name: form._name,
    enabled: form._enabled,
    typeLabel: t(form._type, form._lang),
    scheduleType: form._scheduleType,
    keptKind: keptSchedule(form)?.kind ?? "",
    intervalDays: form._intervalDays,
    intervalUnit: form._intervalUnit,
    intervalAnchor: form._intervalAnchor,
    dueDate: form._scheduleType === "sensor_based" ? keptDueDate(form) : form._dueDate,
    weekdays: form._weekdays,
    nth: form._nth,
    nthWeekday: form._nthWeekday,
    domDay: form._domDay,
    domLastDay: form._domLastDay,
    domBusiness: form._domBusiness,
    calOffset: form._calOffset,
    calMonths: form._calMonths,
    calendarEntity: form._calendarEntity ? entityName(form.hass, form._calendarEntity) : "",
    warningDays: form._warningDays,
    trigger: typeFieldsOf(form),
    triggerEntityIds: flatIds,
    triggerUnit: triggerUnit(form.hass, { trigger_config: { type: form._triggerType, entity_id: flatIds[0] } }),
    triggerCombinator: form._triggerCombinator,
    entityLogic: form._triggerEntityLogic,
    compoundLogic: form._compoundLogic,
    compoundCount: form._compoundConditions.length,
    compoundEntityIds: form._compoundConditions.flatMap((c) => c.entityIds.split(",").map((s) => s.trim()).filter(Boolean)),
    completeWhenEntity: form._completeWhenEntity,
    completeWhenState: form._completeWhenState,
    completeWhenFor: form._completeWhenFor,
    completeWhenAnyTime: form._completeWhenAnyTime,
    quickOn: form._quickOn,
    requiredCount: form._requiredCompletion.length,
    allowSkip: form._allowSkip,
    requireTagScan: form._requireTagScan,
    askResult: form._askResult,
    completesOnRecovery: form._autoCompleteOnRecovery && !form._holdUntilDone,
    checklistCount: form.checklistsEnabled ? form._checklistText.split("\n").filter((s) => s.trim()).length : 0,
    partsCount: Object.keys(form._consumesParts).length,
    responsibleUserId: form._responsibleUserId,
    pool: form._assigneePool,
    rotation: form._rotationStrategy,
    notifyEnabled: form._notifyEnabled,
    ownTexts: ownTextKinds(form._notifyTexts).length > 0,
    mirrorLists: mirrorChoiceOf(form).lists,
  };
}

// ── Before a save ─────────────────────────────────────────────────────

/** What stops a save of a complete form, as the sentence for the error
 *  line (null: nothing does): adaptive limits the wrong way round,
 *  threshold limits that overlap, completion data that is no JSON object, a
 *  calendar schedule without its calendar.
 *  The typed part quantities and the hold of "done when" are judged after
 *  these (applyConsumesQtyText, completeWhenHoldError). */
export function saveBlocker(form: TaskForm): string | null {
  if (adaptiveChanged(form)) {
    const minIv = parseInt(form._adaptiveMin, 10);
    const maxIv = parseInt(form._adaptiveMax, 10);
    if (!isNaN(minIv) && !isNaN(maxIv) && minIv > maxIv) {
      return `${t("adaptive_min_interval", form._lang)} > ${t("adaptive_max_interval", form._lang)}`;
    }
  }
  if (form._triggerType === "threshold" && thresholdLimitsOverlap(form)) {
    return t("trigger_hint_overlap", form._lang);
  }
  if (form.completionActionsEnabled || form._actionPresent) {
    const dataError = actionDataError(form);
    if (dataError !== null) return dataError;
  }
  if (form._scheduleType === "calendar" && !form._calendarEntity.trim().startsWith("calendar.")) {
    // #187: the backend would store entity_id null (a task without dates).
    return t("calendar_entity_required", form._lang);
  }
  return null;
}

/** Parse the typed part quantities (see _consumesQtyText) into the links
 *  before a save. Out of range = a message and false (nothing is sent),
 *  never a silent 1. */
export function applyConsumesQtyText(form: HostOf<"_consumesParts" | "_consumesQtyText" | "_error" | "_lang">): boolean {
  const next = { ...form._consumesParts };
  for (const key of Object.keys(next)) {
    const raw = form._consumesQtyText[key];
    if (raw === undefined) continue;
    const qty = parseFloat(raw.replace(",", "."));
    if (!Number.isFinite(qty) || qty < CONSUMES_QTY_RANGE[0] || qty > CONSUMES_QTY_RANGE[1]) {
      const fmt = (n: number) => formatNumber(n, form._lang, { maximumFractionDigits: 2 });
      form._error = t("settings_value_out_of_range", form._lang)
        .replace("{min}", fmt(CONSUMES_QTY_RANGE[0]))
        .replace("{max}", fmt(CONSUMES_QTY_RANGE[1]));
      return false;
    }
    next[key] = { ...next[key], quantity: qty };
  }
  form._consumesParts = next;
  return true;
}

/** D#240: the backend keeps at most a day, and cut a longer hold down
 *  without a word (DRY audit 2026-10-30, X6-A2). */
export function completeWhenHoldError(form: HostOf<"_completeWhenEntity" | "_completeWhenFor" | "_lang">): string | null {
  if (form._completeWhenEntity && parseInt(form._completeWhenFor, 10) > COMPLETE_WHEN_FOR_MINUTES_RANGE[1]) {
    return t("settings_value_out_of_range", form._lang)
      .replace("{min}", "1")
      .replace("{max}", formatNumber(COMPLETE_WHEN_FOR_MINUTES_RANGE[1], form._lang));
  }
  return null;
}
