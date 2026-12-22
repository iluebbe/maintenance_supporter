/** What the task dialog sends: the task/create | task/update message built
 *  from the form, the nested schedule of the calendar kinds, the draft
 *  schedule of the "next dates" preview, and the two Store-managed
 *  follow-ups (environmental sensor, adaptive tuning). Pure functions of
 *  the form (see form-state.ts); the dialog sends what they return. */

import { parseDurationMinutes } from "../helpers/duration";
import { cleanNotificationTexts } from "../helpers/notification-texts";
import { cleanReadingSlots } from "../helpers/reading-slots";
import { onFailPayload } from "../helpers/result-check";
import { cleanWeekdays } from "../helpers/rotation-turns";
import { EWA_ALPHA_RANGE, SCHEDULE_OFFSET_MAX_DAYS } from "../helpers/setting-ranges";
import { applyTypeFields } from "../helpers/trigger-fields";
import type { TaskPartLink, TriggerConfig } from "../types";
import { buildActionData } from "./completion-actions";
import { draftToCondition, endsByItself, keptDueDate, keptSchedule, mirrorChoiceOf, ownRuleFields, typeFieldsOf } from "./form-state";
import type { TaskForm } from "./form-state";
import type { HostOf } from "./host";
import { CALENDAR_KINDS, SCHEDULE_TIME_KINDS } from "./vocab";

/** The task/create | task/update message from the form (validated above). */
export function buildSavePayload(form: TaskForm): Record<string, unknown> {
  const data: Record<string, unknown> = {
    type: form._taskId
      ? "maintenance_supporter/task/update"
      : "maintenance_supporter/task/create",
    entry_id: form._entryId,
    name: form._name,
    task_type: form._type,
    schedule_type: form._scheduleType,
    // `0` is a legal, meaningful value — "no due-soon window, go straight
    // from ok to overdue" (backend range is 0–365). The old
    // `parseInt(...) || 7` treated it as falsy and silently rewrote a
    // stored 0 to 7 on EVERY save, even when the user never touched the
    // field. Same class as bug #42, but worse: it needed no user action.
    // Only a genuinely unparseable field falls back, and to the
    // configured default rather than a hardcoded 7.
    warning_days: Number.isNaN(parseInt(form._warningDays, 10))
      ? form.defaultWarningDays
      : Math.max(0, parseInt(form._warningDays, 10)),
  };
  const ecd = form._earliestCompletionDays.trim();
  data.earliest_completion_days = ecd === "" ? null : Math.max(0, parseInt(ecd, 10) || 0);

  if (form._taskId) data.task_id = form._taskId;

  if (form._scheduleType === "one_time") {
    data.due_date = form._dueDate || null;
    data.interval_days = null;
  } else if (CALENDAR_KINDS.includes(form._scheduleType)) {
    // Calendar kinds are sent as the nested schedule; the backend prefers
    // it over the flat fields and clears any stale interval/due_date.
    data.schedule = { ...buildSchedule(form), ...recurrenceExtras(form) };
    data.interval_days = null;
    if (form._taskId) data.due_date = null;
  } else {
    // Switching away from one-time clears the stale due_date on edit; a
    // one-time task with a sensor rule sends its date back and stays one.
    // It says so as the nested schedule too: the flat date beside
    // "sensor_based" holds only for a task that is stored as a one-time
    // task already. A new task, and one that had another schedule, was
    // stored without the date (helpers/schedule.py normalize_task_storage).
    const keptDate = keptDueDate(form);
    if (form._taskId) data.due_date = keptDate || null;
    if (keptDate) data.schedule = { kind: "one_time", due_date: keptDate };
    if (form._scheduleType !== "manual" && form._intervalDays) {
      data.interval_days = parseInt(form._intervalDays, 10);
      data.interval_unit = form._intervalUnit;
      data.interval_anchor = form._intervalAnchor;
      // Season / finite-series ride a minimal nested schedule alongside the
      // flat interval fields; the backend carries them onto the interval it
      // derives from the flat fields (they can't be expressed flatly).
      // Always send an authoritative nested schedule for interval tasks so
      // an edit that clears season/ends actually clears them. Beside a
      // sensor rule too: the server dropped them from a message without.
      data.schedule = { kind: "interval", ...recurrenceExtras(form) };
    } else {
      if (form._taskId) {
        data.interval_days = null;
        data.interval_anchor = "completion";
      }
      // The weekday or monthly schedule beside a sensor rule goes back as it
      // was loaded: the form has no fields for it, and it was gone after any
      // save.
      const kept = keptSchedule(form);
      if (kept) data.schedule = { ...kept };
      // Its row taken away from the rules: said outright, or the server keeps
      // it, as it does for a dialog that knows nothing of it (bug round
      // 2026-12-22, F1).
      else if (form._taskId && !keptDate && form._scheduleType === "sensor_based") data.schedule = null;
    }
  }

  data.notes = form._notes || null;
  data.documentation_url = form._documentationUrl || null;
  data.custom_icon = form._customIcon || null;
  // #185: null clears the override (the update path pops the key).
  data.notify_icon = form._notifyIcon.trim() || null;
  // #252: null = the standard texts (the update path pops the key).
  data.notification_texts = cleanNotificationTexts(form._notifyTexts);
  data.priority = form._priority;
  data.labels = form._labels
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  // D#183: always sent — [] clears the mirror targets. #231: with default
  // lists the choice decides (other lists left empty = none); without, the
  // picker alone, and an opt-out made earlier stays.
  const mirror = mirrorChoiceOf(form);
  data.mirror_todo_entities = mirror.entities;
  data.mirror_todo_use_default = mirror.useDefault;
  data.enabled = form._enabled;
  if (!form._taskId || form._lastPerformed !== form._loadedLastPerformed) {
    data.last_performed = form._lastPerformed || null;
  }
  data.nfc_tag_id = form._nfcTagId || null;
  data.require_tag_scan = form._requireTagScan;
  data.allow_skip = form._allowSkip;
  // D#321: always sent, null clears the rule (the server keeps only tasks
  // of this object in it).
  data.ask_result = form._askResult;
  data.on_fail = onFailPayload(form._askResult, { due: form._onFailDue, pause: form._onFailPause, pauseSelf: form._onFailPauseSelf });
  // D#229: null clears the rule (an entity without a state is no rule).
  // D#240: the options only when set.
  const holdMinutes = parseInt(form._completeWhenFor, 10);
  data.complete_when = form._completeWhenEntity && form._completeWhenState.trim()
    ? {
        entity_id: form._completeWhenEntity,
        to_state: form._completeWhenState.trim(),
        ...(form._completeWhenAnyTime ? { any_time: true } : {}),
        ...(holdMinutes > 0 ? { for_minutes: holdMinutes } : {}),
      }
    : null;
  data.notify_enabled = form._notifyEnabled;
  data.reading_unit = form._readingUnit.trim() || null;
  // #161 phase 2: always sent — [] clears the slots (single-value task).
  // Sent as hydrated even when the editor is hidden (type != reading), so
  // a no-op edit never wipes stored slots (the #42/#50 wipe class).
  data.readings = cleanReadingSlots(form._readings);
  // Task phases (#139): always sent — null clears a removed cycle.
  {
    const defs: Record<string, unknown> = {};
    for (const d of form._phaseDefs) {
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
    const seq = form._phaseSeq.filter((id) => id in defs);
    data.phases = Object.keys(defs).length && seq.length ? defs : null;
    data.phase_sequence = data.phases ? seq : null;
  }
  // Only send when a picker was actually rendered. A failed parts load
  // leaves both lists empty, and sending [] then would silently wipe links
  // the user never saw. entry_id is written ONLY for a foreign pick, so an
  // own-parts task saves byte-identically to before (#111).
  if (form.parts.length || form._foreignOwners.length) {
    data.consumes_parts = Object.values(form._consumesParts).map((l) =>
      l.entry_id
        ? { part_id: l.part_id, quantity: l.quantity, entry_id: l.entry_id }
        : { part_id: l.part_id, quantity: l.quantity },
    );
  }
  if (!form._taskId || form._responsibleUserId !== form._loadedResponsibleUserId) {
    data.responsible_user_id = form._responsibleUserId;
  }
  data.assignee_pool = form._assigneePool;
  data.required_completion_fields = form._requiredCompletion;
  data.rotation_strategy =
    form._assigneePool.length >= 2 && form._rotationStrategy
      ? form._rotationStrategy
      : null;
  // D#284: the days of a by-weekday rotation, for the people it is shared
  // with; kept under another rotation, so switching back finds them.
  data.weekday_assignees = data.rotation_strategy ? cleanWeekdays(form._weekdayAssignees, form._assigneePool) : null;

  if (form._scheduleType === "sensor_based" && form._triggerType === "compound") {
    // Compound: a group of conditions joined by AND/OR. Each condition
    // carries its own entity + type + params; the top-level entity picker
    // does not apply here.
    const conditions = form._compoundConditions
      .map(draftToCondition)
      .filter((c): c is TriggerConfig => c !== null);
    if (conditions.length > 0) {
      const triggerConfig: TriggerConfig = {
        type: "compound",
        compound_logic: form._compoundLogic,
        conditions,
      };
      if (form._autoCompleteOnRecovery) triggerConfig.auto_complete_on_recovery = true;
      if (form._triggerCombinator === "all") triggerConfig.trigger_combinator = "all";
      if (form._triggerDetailAttribute) triggerConfig.detail_attribute = form._triggerDetailAttribute;
      data.trigger_config = triggerConfig;
    } else if (form._taskId) {
      data.trigger_config = null;
    }
  } else if (form._scheduleType === "sensor_based" && form._triggerType === "template") {
    // A template rule watches no entity of its own: its text is the rule
    // (an entity left in the form by another type is not sent). An
    // unchanged text is sent as it was loaded, so the server sees no new
    // template (a new one needs an administrator and is rendered once).
    const text = form._triggerTemplate.trim();
    if (text) {
      const triggerConfig: TriggerConfig = { type: "template", value_template: text };
      if (form._holdUntilDone) triggerConfig.trigger_hold_until_done = true;
      else if (form._autoCompleteOnRecovery) triggerConfig.auto_complete_on_recovery = true;
      if (form._triggerCombinator === "all") triggerConfig.trigger_combinator = "all";
      data.trigger_config = triggerConfig;
    } else if (form._taskId) {
      data.trigger_config = null;
    }
  } else if (form._scheduleType === "sensor_based" && form._triggerEntityId) {
    const entityIds = form._triggerEntityIds.length > 0
      ? form._triggerEntityIds
      : [form._triggerEntityId];
    const triggerConfig: TriggerConfig = {
      entity_id: entityIds[0],
      entity_ids: entityIds,
      type: form._triggerType,
    };
    // The per-type fields: the same rules a compound condition uses.
    applyTypeFields(triggerConfig, typeFieldsOf(form));
    // D#229: holding until done and completing on recovery are one choice.
    if (form._holdUntilDone && endsByItself(form)) triggerConfig.trigger_hold_until_done = true;
    else if (form._autoCompleteOnRecovery) triggerConfig.auto_complete_on_recovery = true;
    if (form._triggerCombinator === "all") triggerConfig.trigger_combinator = "all";
    if (form._triggerDetailAttribute) triggerConfig.detail_attribute = form._triggerDetailAttribute;
    Object.assign(triggerConfig, ownRuleFields(form, entityIds));

    data.trigger_config = triggerConfig;
  } else if (form._taskId) {
    data.trigger_config = null;
  }

  // Schedule time only sent when feature is enabled — null clears.
  // Every date-driven kind takes one (#168), not only the interval; an
  // unticked checkbox (or a ticked one with an empty picker) clears it.
  if (form.scheduleTimeEnabled && SCHEDULE_TIME_KINDS.includes(form._scheduleType)) {
    const t = form._scheduleTimeOn ? form._scheduleTime.trim() : "";
    data.schedule_time = /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : null;
  }

  if (form.checklistsEnabled) {
    const items = form._checklistText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 100);
    data.checklist = items.length ? items : null;
  }

  // v1.3.0: on_complete_action + quick_complete_defaults (gated; the
  // action also when the task already had one — 2.95)
  if (form.completionActionsEnabled || form._actionPresent) {
    const svc = form._actionService.trim();
    if (svc && /^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(svc)) {
      const action: Record<string, unknown> = { service: svc };
      const tgt = form._actionTargetEntity.trim();
      if (form._actionTargetStored && tgt === form._actionTargetInitial) {
        action.target = JSON.parse(JSON.stringify(form._actionTargetStored));
      } else if (tgt) {
        action.target = { entity_id: tgt };
      }
      const dataDict = buildActionData(form);
      if (Object.keys(dataDict).length > 0) {
        action.data = dataDict;
      }
      if (form._actionSkipAuto) action.skip_auto = true;
      data.on_complete_action = action;
    } else {
      data.on_complete_action = null;
    }
  }
  {
    // #233: off is null; on is the prefill, an empty object for none.
    const qcd: Record<string, unknown> = {};
    if (form._qcNotes.trim()) qcd.notes = form._qcNotes.trim();
    const cost = parseFloat(form._qcCost);
    if (!isNaN(cost)) qcd.cost = cost;
    const dur = parseDurationMinutes(form._qcDuration);
    if (dur !== null) qcd.duration = dur;
    if (form._qcFeedback) qcd.feedback = form._qcFeedback;
    data.quick_complete_defaults = form._quickOn ? qcd : null;
  }

  return data;
}

/** Build the nested `schedule` object for the selected calendar kind. */
export function buildSchedule(form: TaskForm): Record<string, unknown> {
  const withOffset = (schedule: Record<string, unknown>) => {
    const off = parseInt(form._calOffset, 10) || 0;
    if (off) schedule.offset = Math.max(-SCHEDULE_OFFSET_MAX_DAYS, Math.min(off, SCHEDULE_OFFSET_MAX_DAYS));
    return schedule;
  };
  const withMonths = (schedule: Record<string, unknown>) => {
    if (form._calMonths.length || form._hadCalMonths) {
      schedule.months = [...form._calMonths].sort((a, b) => a - b);
    }
    return withOffset(schedule);
  };
  if (form._scheduleType === "weekdays") {
    return withOffset({ kind: "weekdays", weekdays: [...form._weekdays].sort((a, b) => a - b) });
  }
  if (form._scheduleType === "nth_weekday") {
    return withMonths({
      kind: "nth_weekday",
      nth: parseInt(form._nth, 10),
      weekday: parseInt(form._nthWeekday, 10),
    });
  }
  if (form._scheduleType === "calendar") {
    // #187: once per event of the picked HA calendar entity.
    return withOffset({ kind: "calendar", entity_id: form._calendarEntity.trim() });
  }
  // (#83) "last day" wins over the day number; business rolls weekends back.
  const schedule: Record<string, unknown> = {
    kind: "day_of_month",
    day: form._domLastDay ? -1 : (parseInt(form._domDay, 10) || 1),
  };
  if (form._domBusiness) schedule.business = true;
  return withMonths(schedule);
}

/** The season/finite-series extras to attach to a recurring schedule. Empty
 *  values are omitted, so a clean schedule stays clean (and, since the sent
 *  schedule is authoritative, an omitted extra clears a previously-set one). */
export function recurrenceExtras(form: HostOf<"_endsCount" | "_endsMode" | "_endsUntil" | "_seasonMonths">): { season_months?: number[]; ends?: { count?: number; until?: string } } {
  const extras: { season_months?: number[]; ends?: { count?: number; until?: string } } = {};
  if (form._seasonMonths.length) extras.season_months = [...form._seasonMonths].sort((a, b) => a - b);
  if (form._endsMode === "count") {
    const n = parseInt(form._endsCount, 10);
    if (n >= 1) extras.ends = { count: n };
  } else if (form._endsMode === "until" && form._endsUntil) {
    extras.ends = { until: form._endsUntil };
  }
  return extras;
}

/** The draft schedule in engine (Schedule.to_dict) form — MIRRORS the
 *  _save mapping; keep both in sync when adding schedule fields. Null =
 *  nothing to preview (manual, or trigger-only without an interval). */
export function previewScheduleDict(form: TaskForm): Record<string, unknown> | null {
  if (form._scheduleType === "one_time") {
    return form._dueDate ? { kind: "one_time", due_date: form._dueDate } : null;
  }
  if (form._scheduleType === "calendar" && !form._calendarEntity.trim()) return null;
  if (CALENDAR_KINDS.includes(form._scheduleType)) {
    return { ...buildSchedule(form), ...recurrenceExtras(form) };
  }
  const every = parseInt(form._intervalDays, 10);
  if (keptDueDate(form)) return { kind: "one_time", due_date: keptDueDate(form) };
  const kept = keptSchedule(form);
  if (kept) return { ...kept };
  if (form._scheduleType === "manual" || !every || every <= 0) return null;
  return {
    kind: "interval",
    every,
    unit: form._intervalUnit,
    anchor: form._intervalAnchor,
    ...recurrenceExtras(form),
  };
}

/** Environmental entity lives in adaptive_config (Store-managed), so it has
 *  a dedicated endpoint: the message that sets it for the saved task. */
export function environmentalMessage(form: HostOf<"_entryId" | "_environmentalAttribute" | "_environmentalEntity">, taskId: string): Record<string, unknown> {
  return {
    type: "maintenance_supporter/task/set_environmental_entity",
    entry_id: form._entryId,
    task_id: taskId,
    environmental_entity: form._environmentalEntity || null,
    environmental_attribute: form._environmentalAttribute || null,
  };
}

/** Adaptive tuning is Store-managed like the environmental binding: the
 *  message for its dedicated endpoint. A value out of range is left out
 *  (the backend keeps what it has). */
export function adaptiveMessage(form: TaskForm, taskId: string): Record<string, unknown> {
  const alpha = parseFloat(form._adaptiveAlpha);
  const minIv = parseInt(form._adaptiveMin, 10);
  const maxIv = parseInt(form._adaptiveMax, 10);
  return {
    type: "maintenance_supporter/task/set_adaptive",
    entry_id: form._entryId,
    task_id: taskId,
    enabled: form._adaptiveEnabled,
    ...(alpha >= EWA_ALPHA_RANGE[0] && alpha <= EWA_ALPHA_RANGE[1] ? { ewa_alpha: alpha } : {}),
    ...(!isNaN(minIv) && minIv >= 1 ? { min_interval_days: minIv } : {}),
    ...(!isNaN(maxIv) && maxIv >= 1 ? { max_interval_days: maxIv } : {}),
    seasonal_enabled: form._adaptiveSeasonal,
    sensor_prediction_enabled: form._adaptivePrediction,
  };
}
