/** Dialog for creating/editing a maintenance task. */

import { LitElement, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { CreatedRef, HomeAssistant, MaintenanceTask, NotificationTextKind, NotificationTexts, ReadingSlot, TaskPartLink, TaskSchedule, TriggerType, HAUser } from "../types";
import { formStyles, nativeFieldStyles, t, langOf } from "../styles";
import { UserService } from "../user-service";
import { runWs } from "../helpers/ws-run";
import "./ms-textfield";
import type { WeekdayAssignees } from "../helpers/rotation-turns";
import type { OpenedRule } from "../helpers/state-rule-start";
import { applyTypeFields, isTemplateRefusal, typeFieldsFromConfig, type TriggerTypeFields } from "../helpers/trigger-fields";
import type { MirrorMode } from "../helpers/mirror-lists";
import type { RuleChoice, RuleDraft, RuleRowId, RuleSuggestion } from "../helpers/task-rules";
import { rulesStyles } from "./task-rules-styles";
import "./ms-date-field";
import { focusInvalidDate } from "../helpers/date-fields";
import "./ms-cost-input";
import { notice, revealNotice } from "../helpers/notice";
import { haToast } from "../helpers/toast";
import type { PartsOwner, TemplateTaskChoice } from "../task-dialog/host";
import { siblingTasks, type SiblingTask } from "../helpers/result-check";
import { CALENDAR_KINDS, MAINTENANCE_TYPE_KEYS } from "../task-dialog/vocab";
import {
  ADAPTIVE_DEFAULTS,
  ADAPTIVE_UNSET,
  adaptiveChanged,
  adaptiveSnapshotOf,
  applyConsumesQtyText,
  completeWhenHoldError,
  emptyCondition,
  environmentalChanged,
  isIncomplete,
  keptDueDate,
  keptSchedule,
  loadSchedule,
  loadTask,
  ownRuleFields,
  resetFormFields,
  resetTriggerFields,
  ruleDraftOf,
  saveBlocker,
  setTypeFields,
  typeFieldsOf,
  type CompoundConditionDraft,
} from "../task-dialog/form-state";
import { adaptiveMessage, buildSavePayload, environmentalMessage, previewScheduleDict } from "../task-dialog/save-payload";
import { checkCompletionAction } from "../task-dialog/completion-actions";
import { shownAttributeEntities } from "../task-dialog/trigger-section";
import { renderRules } from "../task-dialog/rules-view";
import { renderChooser, renderCopyPick, renderTemplatePick } from "../task-dialog/start-screen";
import { taskDialogStyles } from "../task-dialog/styles";
import { accessibleLabelProp, dialogTitleSlot, headerTitleProp } from "../helpers/dialog-title";

/** mdi:arrow-left for the back button of the steps under the start screen. */
const BACK_PATH = "M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z";

// The shared per-type fields live in helpers/trigger-fields (the beta
// editor's rule row reads them too); re-exported for the tests.
export { applyTypeFields, typeFieldsFromConfig };
export type { TriggerTypeFields };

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
  /** The dialog is rule rows with a sidebar, like the HA 2026.11 automation
   *  editor, and a start screen for a new task (until 2.127.0 one of two
   *  forms: the classic one showed every section at once).
   *  The row whose section the sidebar shows; "add" = the rule picker. */
  @state() _ruleSel: RuleRowId | "add" | null = null;
  @state() _addTab: "type" | "device" = "type";
  /** A new task: the start screen, a template's task or a task to copy is
   *  picked first, then the rules. */
  @state() _betaStep: "choose" | "template" | "copy" | "form" = "form";
  @state() _chooserFilter = "";
  @state() _templateChoices: TemplateTaskChoice[] | null = null;
  @state() _copyChoices: Array<{ entryId: string; objectName: string; task: MaintenanceTask; archived?: boolean }> | null = null;
  /** Beta: the object's device (or area) whose entities suggest rules. */
  @state() _objectDevice: { entryId: string; deviceId: string | null; areaId: string | null } | null = null;
  /** #273: the object's to-do lists for its tasks, read with its parts. */
  @state() private _objectMirror: { entryId: string; lists: string[] } | null = null;
  /** The object's spare parts — offered as "consumes parts" checkboxes. */
  @state() parts: Array<{ id: string; name: string; unit?: string }> = [];
  /** #111: OTHER objects that own spare parts, so a task can draw on a shared
   *  pool (three vacuums, one box of dust bags). Grouped by owner in the UI —
   *  which pool a link means must never be a guess. */
  @state() _foreignOwners: Array<{
    entry_id: string;
    name: string;
    parts: Array<{ id: string; name: string; unit?: string }>;
  }> = [];
  @state() _open = false;
  // #129: flips the trigger entity pickers back to comma text fields when the
  // HA picker fails to lay out in this mount context (see _probeEntityPickers).
  @state() _entityPickerFallback = false;
  private _pickerProbeTimer: ReturnType<typeof setTimeout> | undefined;
  private _pickerProbeStrikes = 0;
  @state() private _loading = false;
  @state() _error = "";
  /** The task saved but a Store-managed sub-save (environmental entity,
   *  adaptive tuning) was rejected — shown without closing the dialog. */
  @state() private _warning = "";
  @state() _entryId = "";
  @state() _taskId: string | null = null; // null = create
  /** #235: tasks edited one after another (the problem sensors just
   *  adopted). Save opens the next one, Skip moves on without saving, Cancel
   *  ends the series; empty outside a series. */
  @state() private _series: Array<{ entryId: string; task: MaintenanceTask }> = [];
  @state() private _seriesIndex = 0;
  /** #181: the battery fleet task takes its quantities from Battery Notes per
   *  device — the parts picker is hidden for it (links there would be ignored). */
  @state() _isFleetTask = false;
  // When openCreate is called without an entry_id and a list of objects is supplied,
  // the dialog renders an Object selector dropdown so the user can pick the parent.
  @state() _objectChoices: Array<{ entry_id: string; name: string }> = [];

  // Task fields
  @state() _name = "";
  @state() _type = "custom";
  @state() _scheduleType = "time_based";
  @state() _intervalDays = "30";
  @state() _intervalUnit = "days";
  @state() _dueDate = "";
  /** A one-time task that also has a sensor rule reads as sensor-based. Its
   *  date stays with it (review 2026-12-06, H8): shown in the schedule
   *  section, sent back on save, gone once it is removed there. */
  @state() _keepsDate = false;
  /** The weekday, monthly or calendar schedule a sensor-based task was
   *  loaded with: sent back as it came (null: none, or replaced). */
  @state() _keptSchedule: TaskSchedule | null = null;
  @state() _warningDays = "7";
  @state() _earliestCompletionDays = "";
  @state() _intervalAnchor: "completion" | "planned" = "completion";
  // Calendar kinds (Phase 4): weekdays (0=Mon…6=Sun), nth_weekday, day_of_month
  @state() _weekdays: number[] = [];
  @state() _nth = "1";          // "1".."5" or "-1" (last)
  @state() _nthWeekday = "5";   // Saturday
  @state() _domDay = "1";
  // (#83) end-of-month options: last day / business-day rollback / ±N offset.
  @state() _domLastDay = false;
  @state() _domBusiness = false;
  @state() _calOffset = "0";
  // Months an nth_weekday / day_of_month pattern is restricted to (the
  // yearly template tasks: "the 1st of September"). Dropped on every save
  // before this field existed, so an edit made them monthly (bug audit
  // 2026-10-16). _hadCalMonths: the loaded task had a restriction, so an
  // emptied selection is sent as [] (the backend keeps an omitted one).
  @state() _calMonths: number[] = [];
  _hadCalMonths = false;
  // #187: the HA calendar entity whose events are the occurrences ("calendar" kind).
  @state() _calendarEntity = "";
  // Recurrence extras (apply to interval + calendar kinds): a seasonal active
  // window and a finite-series end condition.
  @state() _seasonMonths: number[] = [];
  @state() _endsMode: "never" | "count" | "until" = "never";
  @state() _endsCount = "";
  @state() _endsUntil = "";
  // #83: live "next dates" preview — dates come from the BACKEND engine via
  // schedule/preview (never a frontend reimplementation; the #103 lesson).
  @state() _schedulePreview: string[] = [];
  @state() _schedulePreviewEnded = false;
  private _previewTimer: ReturnType<typeof setTimeout> | undefined;
  private _previewSeq = 0;
  @state() _notes = "";
  @state() _documentationUrl = "";
  @state() _customIcon = "";
  /** #185: mdi icon for this task's push notifications ("" = type default). */
  @state() _notifyIcon = "";
  /** #252: the task's own notification texts, as typed (cleaned on save). */
  @state() _notifyTexts: NotificationTexts = {};
  /** Their section opens on a task that has one, decided once per open like
   *  the Details (bug audit 2026-11-08, E8-3). */
  @state() _notifyTextsOpen = false;
  @state() _priority = "normal";
  @state() _labels = "";
  /** #216: the Details disclosure opens on a task that has any of its fields
   *  set — decided once per open, so clearing the last one while typing
   *  does not fold it away under the cursor. */
  @state() _detailsOpen = false;
  /** D#183: external todo.* lists the task is mirrored into while due. */
  @state() _mirrorTodoEntities: string[] = [];
  /** #231: the default lists, the task's own (the picker), or none. */
  @state() _mirrorTodoMode: MirrorMode = "default";
  // D#229: the entity (and its state) whose change completes the due task.
  @state() _completeWhenEntity = "";
  @state() _completeWhenState = "";
  /** D#240: also when not due; the minutes the state must hold ("" = none). */
  @state() _completeWhenAnyTime = false;
  @state() _completeWhenFor = "";
  @state() _enabled = true;

  // Trigger fields
  @state() _triggerEntityId = "";
  @state() _triggerEntityIds: string[] = [];
  @state() _triggerEntityLogic: "any" | "all" = "any";
  @state() _triggerAttribute = "";
  @state() _triggerType: TriggerType = "threshold";
  @state() _triggerAbove = "";
  @state() _triggerBelow = "";
  @state() _triggerEquals = "";
  @state() _triggerNotEquals = "";
  @state() _triggerForMinutes = "0";
  /** Trigger vs. safety interval: "any" = whichever first (default), "all" = both required. */
  @state() _triggerCombinator: "any" | "all" = "any";
  @state() _triggerTargetValue = "";
  @state() _triggerDeltaMode = false;
  @state() _triggerBaselineValue = "";
  // The LIVE counting anchor from the read-model (Store baseline — moves on
  // completion). Display-only: adopted delta tasks have no config baseline,
  // so without this the edit dialog would show an empty start-value field
  // even though counting is anchored at e.g. 27,000 km.
  @state() _liveBaselineValue: number | null = null;
  // #325: the rule the task had when the editor opened it (null for a new
  // task or a copy). Tells whether a state rule starts due on save.
  _openedRule: OpenedRule | null = null;
  @state() _autoCompleteOnRecovery = false;
  // D#229: a single-shot state change stays triggered until the task is done.
  @state() _holdUntilDone = false;
  @state() _triggerFromState = "";
  @state() _triggerToState = "";
  @state() _triggerTargetChanges = "";
  @state() _triggerRuntimeHours = "";
  @state() _triggerDaysBefore = "0";
  /** D#275: the idle rule's quiet days and what counts as quiet. */
  @state() _triggerIdleDays = "7";
  @state() _triggerIdleMode: "no_change" | "unavailable" = "no_change";
  /** A template rule's Jinja text, and the server's refusal of it (at the
   *  field until the text is edited). */
  @state() _triggerTemplate = "";
  @state() _templateError = "";
  @state() _triggerRuntimeMaxSession = "";
  // Comma-separated "running" states for the runtime trigger (#103) —
  // empty = the backend default ["on"]. Must roundtrip on edit: adopted
  // tasks ship e.g. ["mowing"], and dropping it on save silently stops
  // the accumulation.
  @state() _triggerOnStates = "";
  /** #228: an attribute of the watched entity shown with the task while the
   *  trigger is active ("" = none). */
  @state() _triggerDetailAttribute = "";
  // Compound trigger (type === "compound"): a list of conditions + AND/OR logic
  @state() _compoundLogic: "AND" | "OR" = "AND";
  @state() _compoundConditions: CompoundConditionDraft[] = [];

  // Entity attribute introspection
  @state() _suggestedAttributes: string[] = [];
  @state() _availableAttributes: Array<{ name: string; value: unknown; numeric: boolean }> = [];
  @state() _entityDomain = "";

  // NFC
  @state() _lastPerformed = "";
  @state() _nfcTagId = "";
  @state() _requireTagScan = false;
  @state() _allowSkip = true;
  /** D#321: completing asks whether it passed or failed; a failed result
   *  makes `_onFailDue` due and pauses `_onFailPause` (and the task itself). */
  @state() _askResult = false;
  @state() _onFailDue = "";
  @state() _onFailPause: string[] = [];
  @state() _onFailPauseSelf = false;
  /** The object's other tasks, the choices of that rule. */
  @state() _siblingTasks: SiblingTask[] = [];
  @state() _notifyEnabled = true;
  // v2.20 (#83): unit for `reading`-type tasks ("kWh", "m³", ...)
  @state() _readingUnit = "";
  /** D#313: the fold-out of a task that is not a reading; open while it has a unit or readings. */
  @state() _readingsOpen = false;
  // #161 phase 2: named reading slots — several values per completion.
  @state() _readings: ReadingSlot[] = [];
  /** The picked links, keyed by `partLinkKey` — the (entry_id, part_id) pair,
   *  since the same part id can exist on two objects (battery fleet). */
  @state() _consumesParts: Record<string, TaskPartLink> = {};
  /** The shared-pool section opens on a task that draws on one, decided
   *  once per open: unticking the last shared part folded the section
   *  shut under the cursor (bug audit 2026-11-08, E8-3). */
  @state() _sharedPoolsOpen = false;
  /** The TYPED quantity per picked part (same key), parsed on save. The
   *  field wrote back a parsed number on every keystroke — clearing "2" to
   *  type "3" snapped to "1" first, giving "13" (bug audit 2026-09-26 #2;
   *  the complete dialog's `_usedQtyText` got the same fix). */
  @state() _consumesQtyText: Record<string, string> = {};
  @state() _partsLoadFailed = false;
  @state() _availableTags: Array<{id: string; name: string}> = [];

  // User assignment
  @state() _responsibleUserId: string | null = null;
  // What an edit loaded for the two LIVE fields other surfaces change while
  // the dialog is open — a completion (NFC, voice, another user) moves the
  // anchor and rotates the assignee. Sent back only when edited here, else
  // Save rolled that completion back (bug audit 2026-09-26).
  _loadedLastPerformed = "";
  _loadedResponsibleUserId: string | null = null;
  @state() _assigneePool: string[] = [];
  @state() _rotationStrategy = "";
  /** D#284: by_weekday's person per weekday (0 = Monday; null = anyone). */
  @state() _weekdayAssignees: WeekdayAssignees = [null, null, null, null, null, null, null];
  @state() _availableUsers: HAUser[] = [];

  // Checklist (newline-separated steps, one per line)
  @state() _checklistText = "";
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
  @state() _phaseDefs: Array<{
    id: string; name: string; checklistText: string; partId: string; partQty: string;
    reqOverride: boolean; reqFields: string[];
    extraParts: TaskPartLink[]; carry: Record<string, unknown>;
  }> = [];
  @state() _phaseSeq: string[] = [];
  /** Details this task demands on completion — enforced by the backend on
   *  every surface, so a button press or voice command cannot bypass it. */
  @state() _requiredCompletion: string[] = [];

  // Schedule time (HH:MM, advanced feature)
  @state() _scheduleTime = "";
  // The picker only shows once this is ticked (#168 follow-up) — most tasks
  // are due "on the day", so the form stays lean. Unticking clears the time.
  @state() _scheduleTimeOn = false;

  // v1.3.0: on_complete_action (gated by completionActionsEnabled)
  // v1.3.1: _actionData is the parsed object (was: _actionDataJson string)
  // so ha-form can drive the data fields when the service schema is known.
  @state() _actionService = "";
  @state() _actionTargetEntity = "";
  /** The stored target as it came, and the entity the field started with.
   *  The field edits one entity, but the API and imports accept several
   *  entities, devices, areas, labels and floors — rebuilding the target
   *  from the field dropped them on every save, a rename included (audit
   *  2026-09-28). An untouched field sends the stored target back verbatim. */
  _actionTargetStored: Record<string, unknown> | null = null;
  _actionTargetInitial = "";
  /** 2.95: not when the task completes itself (a reset wired by discovery). */
  @state() _actionSkipAuto = false;
  /** 2.95: the task already has an action (suggested setups wire counter
   *  resets without the feature toggle) — its section shows regardless, so
   *  what runs on completion stays visible and removable. */
  @state() _actionPresent = false;
  @state() _actionData: Record<string, unknown> = {};
  @state() _actionDataJsonFallback = "";
  @state() _actionTesting = false;
  @state() _actionTestResult: "" | "ok" | "error" = "";
  @state() _actionTestError = "";

  // #233: Quick complete (the switch) and its prefill (quick_complete_defaults)
  @state() _quickOn = false;
  @state() _qcNotes = "";
  @state() _qcCost = "";
  @state() _qcDuration = "";
  @state() _qcFeedback: "" | "needed" | "not_needed" | "not_sure" = "";
  /** The prefill section opens on a task that has one (once per open). */
  @state() _qcValuesOpen = false;

  // Environmental entity (adaptive_config)
  @state() _environmentalEntity = "";
  @state() _environmentalAttribute = "";
  _environmentalInitial = ""; // for change detection on save
  _environmentalAttributeInitial = "";
  // Adaptive tuning (parity with the options flow's adaptive step) — Store-
  // managed like the environmental binding, saved through task/set_adaptive.
  @state() _adaptiveEnabled = false;
  /** Its section opens on a task that has adaptive scheduling on (once per
   *  open): switching it off in there closed the section (E8-3). */
  @state() _adaptiveOpen = false;
  @state() _adaptiveAlpha: string = ADAPTIVE_DEFAULTS.alpha;
  @state() _adaptiveMin: string = ADAPTIVE_DEFAULTS.min;
  @state() _adaptiveMax: string = ADAPTIVE_DEFAULTS.max;
  @state() _adaptiveSeasonal = true;
  @state() _adaptivePrediction = true;
  _adaptiveInitial = "";
  /** The task had adaptive scheduling on when the dialog opened — its
   *  section stays reachable even with the Adaptive feature off. */
  _adaptiveWasEnabled = false;
  /** The phases section opens on a task that has phases (once per open):
   *  removing the last one closed it, the Add button with it (E8-3). */
  @state() _phasesOpen = false;

  private _userService: UserService | null = null;

  /** Raised by every open and close: the answer to a save of an earlier
   *  session does not touch the form that is open now. */
  private _session = 0;

  /** A form is opened, or the open one closed. */
  private _begin(): void {
    this._session++;
    this._loading = false;
    this._error = "";
    this._templateError = "";
    this._warning = "";
    // The object may have been linked to a device since it was looked at.
    this._objectDevice = null;
  }

  get _lang(): string {
    return langOf(this.hass);
  }

  public async openCreate(
    entryId: string,
    objects?: Array<{ entry_id: string; object: { name: string; archived?: boolean; archived_at?: string | null } }>,
    /** With `objects`: the one to propose (what the list behind shows). */
    proposed?: string | null,
  ): Promise<void> {
    this._series = [];
    this._entryId = entryId;
    this._taskId = null;
    this._isFleetTask = false;
    this._begin();
    // If no entryId is preset but caller passed objects, expose them as a dropdown.
    // Sort alphabetically by name so the user doesn't have to scan for a target
    // object in creation order (#40). The proposed object, else the first
    // after the sort, is the default, so save can work without forced UI.
    // An archived object gets no new tasks (the backend refuses them): it
    // was offered, first in the list when its name sorted first (bug audit
    // 2026-10-16).
    const live = (objects || []).filter((o) => !o.object.archived && !o.object.archived_at);
    if (!entryId && live.length > 0) {
      this._objectChoices = live
        .map(o => ({ entry_id: o.entry_id, name: o.object.name }))
        .sort((a, b) => a.name.localeCompare(b.name));
      this._entryId = (this._objectChoices.find((o) => o.entry_id === proposed) ?? this._objectChoices[0]).entry_id;
    } else {
      this._objectChoices = [];
    }
    this._resetFields();
    // The dialog lives as long as the panel: a list read for an earlier new
    // task lacked the tasks made since, copied a task as it was before its
    // last edit, and a failed read stayed empty (bug audit 2026-11-08, E8-4).
    this._templateChoices = null;
    this._copyChoices = null;
    this._betaStep = "choose";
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
    // (`.content` can be the scroll box itself, or sit in the dialog's.)
    const content = this.shadowRoot?.querySelector<HTMLElement>(".content");
    if (content) {
      content.scrollTop = 0;
      content.scrollIntoView({ block: "start" });
    }
  }

  private _skipSeriesItem(): void {
    void this._editSeriesItem(this._seriesIndex + 1);
  }

  private async _edit(entryId: string, task: MaintenanceTask): Promise<void> {
    this._entryId = entryId;
    this._taskId = task.id;
    this._begin();
    this._betaStep = "form";
    this._ruleSel = null;
    this._addTab = "type";
    // The object picker belongs to CREATE only. openCreate("", objects) left
    // the choices behind, so Create → Cancel → Edit showed the dropdown in
    // edit mode — and picking another object re-pointed _entryId while
    // _taskId kept the old task (audit 2026-08-29).
    this._objectChoices = [];
    loadTask(this, task);
    // A task without a rule got the empty one: an attribute fetch still
    // running must not land (P-10, as in _resetTriggerFields).
    if (!task.trigger_config) ++this._attrSeq;

    // Fetch entity attributes if trigger entity is set
    if (this._triggerEntityId) {
      this._fetchEntityAttributes(this._triggerEntityId);
    }

    await Promise.all([this._loadUsers(), this._loadTags(), this._loadParts(), this._loadForeignPools()]);
    this._open = true;
  }

  private _resetFields(): void {
    resetFormFields(this);
    ++this._attrSeq; // an attribute fetch still running must not land (P-10)
  }

  private _resetTriggerFields(): void {
    ++this._attrSeq; // an attribute fetch still running must not land (P-10)
    resetTriggerFields(this);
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

  _toggleAssignee(userId: string): void {
    this._assigneePool = this._assigneePool.includes(userId)
      ? this._assigneePool.filter((u) => u !== userId)
      : [...this._assigneePool, userId];
  }

  /** The Test button: checks the configured action without firing it
   *  (task-dialog/completion-actions) and shows the verdict for a while. */
  async _testAction(): Promise<void> {
    const { error, showMs } = checkCompletionAction(this);
    this._actionTestResult = error === null ? "ok" : "error";
    if (error !== null) this._actionTestError = error;
    setTimeout(() => { this._actionTestResult = ""; this._actionTestError = ""; }, showMs);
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

  async _loadParts(): Promise<void> {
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
    // D#321: the tasks of the object picked before are no choice here.
    this._siblingTasks = [];
    if (known) {
      this.parts = known.parts || [];
      this._partsLoadFailed = false;
      this._objectMirror = { entryId, lists: known.object?.mirror_todo_entities ?? [] };
      this._siblingTasks = this._siblingsOf(known.tasks);
      return;
    }
    try {
      const result = (await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/object",
        entry_id: entryId,
      })) as { parts?: Array<{ id: string; name: string; unit?: string }>; object?: { mirror_todo_entities?: string[] }; tasks?: PartsOwner["tasks"] };
      if (entryId !== this._entryId) return;
      this.parts = result.parts || [];
      this._partsLoadFailed = false;
      this._siblingTasks = this._siblingsOf(result.tasks);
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

  /** D#321: the object's other tasks; the ones the rule names stay, also
   *  retired, so the form shows what is stored. */
  private _siblingsOf(tasks: PartsOwner["tasks"]): SiblingTask[] {
    return siblingTasks(tasks, this._taskId, [this._onFailDue, ...this._onFailPause]);
  }

  /** #111: the other objects' spare-part pools this task could draw on.
   *
   *  A sibling of `_loadParts`, run in the SAME Promise.all rather than nested
   *  inside it: chaining it after the own-parts fetch delays the dialog opening
   *  by a further round trip for a list that is secondary to it.
   *
   *  Failure is soft on purpose — the own-parts picker is the primary path and
   *  must not disappear because this second call did not come back. */
  async _loadForeignPools(): Promise<void> {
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

  async _loadTags(): Promise<void> {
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
  @state() _conditionAttrOptions: Record<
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

  async _fetchEntityAttributes(entityId: string): Promise<void> {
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

  _toggleRequired(field: string, on: boolean): void {
    const next = new Set(this._requiredCompletion);
    if (on) next.add(field);
    else next.delete(field);
    this._requiredCompletion = [...next];
  }

  // ── Reading slots (#161 phase 2) ─────────────────────────────────────

  _patchReading(id: string, patch: Partial<ReadingSlot>): void {
    this._readings = this._readings.map((s) => (s.id === id ? { ...s, ...patch } : s));
  }

  // ── Task phases (#139) ───────────────────────────────────────────────

  private _phaseSlug(name: string): string {
    const base = name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "phase";
    let slug = base;
    let n = 2;
    while (this._phaseDefs.some((d) => d.id === slug)) slug = `${base}-${n++}`;
    return slug;
  }

  _addPhaseDef(): void {
    const id = this._phaseSlug(`phase-${this._phaseDefs.length + 1}`);
    this._phaseDefs = [...this._phaseDefs, { id, name: "", checklistText: "", partId: "", partQty: "", reqOverride: false, reqFields: [], extraParts: [], carry: {} }];
  }

  _removePhaseDef(id: string): void {
    this._phaseDefs = this._phaseDefs.filter((d) => d.id !== id);
    this._phaseSeq = this._phaseSeq.filter((s) => s !== id);
  }

  _patchPhaseDef(
    id: string,
    patch: Partial<{ name: string; checklistText: string; partId: string; partQty: string; reqOverride: boolean; reqFields: string[] }>,
  ): void {
    this._phaseDefs = this._phaseDefs.map((d) => (d.id === id ? { ...d, ...patch } : d));
  }

  /** A refused save: the server's reason on the error line; what it says
   *  about a template rule's text at that field, with the rule's section
   *  open and the reason brought into view (on a phone Save is a screen
   *  below the field). */
  private _showSaveError(message: string, error: unknown): void {
    if (isTemplateRefusal(error) && this._scheduleType === "sensor_based" && this._triggerType === "template") {
      this._templateError = message;
      this._ruleSel = "trigger";
      void this.updateComplete.then(() =>
        this.shadowRoot?.querySelector(".template-error")?.scrollIntoView({ block: "center" }));
      return;
    }
    this._error = message;
  }

  private async _save(): Promise<void> {
    if (this._loading) return;  // synchronous re-entry guard (double-click)
    this._error = "";
    // A date typed wrong stays in its field, in red: the task is not saved
    // with the date that stood there before.
    if (focusInvalidDate(this.shadowRoot)) {
      this._error = t("date_type_invalid", this._lang);
      return;
    }
    if (isIncomplete(this)) return;
    // What the form itself refuses (task-dialog/form-state), in this order:
    // the first one found goes on the error line and nothing is sent.
    const blocker = saveBlocker(this);
    if (blocker !== null) {
      this._error = blocker;
      return;
    }
    if (!applyConsumesQtyText(this)) return;
    const holdError = completeWhenHoldError(this);
    if (holdError !== null) {
      this._error = holdError;
      return;
    }
    this._loading = true;
    this._templateError = "";
    // What is saved, taken before the answer: closed and opened for another
    // task meanwhile, the form is that one's. The answer closed it and the
    // settings below were read from it.
    const session = this._session;
    const mine = () => session === this._session;
    const { _taskId: taskId, _entryId: entryId } = this;
    const name = this._name.trim();
    const environmental = this._scheduleType === "sensor_based" && environmentalChanged(this)
      ? { message: environmentalMessage(this, ""), entity: this._environmentalEntity, attribute: this._environmentalAttribute }
      : null;
    const adaptive = adaptiveChanged(this) ? { message: adaptiveMessage(this, ""), snapshot: adaptiveSnapshotOf(this) } : null;
    let next: number | undefined;
    try {
      // helpers/ws-run runWs: a refusal (or a payload that failed to build)
      // lands on the error line as the server's reason / "Save failed".
      const result = await runWs<{ task_id?: string }>(
        this,
        () => this.hass.connection.sendMessagePromise<{ task_id?: string }>(this._savePayload()),
        { fallbackKey: "save_error", onError: (m, e) => {
          if (mine()) this._showSaveError(m, e);
          else haToast(this, `${name}: ${m}`);
        } },
      );
      if (result === undefined) return;
      const savedTaskId = taskId || result?.task_id;

      // A rejected sub-save is non-fatal (the task itself is saved) but not
      // silent any more: it becomes a warning line and the dialog stays
      // open so the user sees it (DRY round 2026-09 — both catches swallowed).
      if (mine()) this._warning = "";
      const subSaveFailed = (detail: string) => {
        const warning = t("subsave_warning", this._lang).replace("{detail}", detail);
        if (mine()) this._warning = warning;
        else haToast(this, `${name}: ${warning}`);
      };
      // Environmental entity lives in adaptive_config (Store-managed),
      // so it has a dedicated endpoint. Only call it when something
      // actually changed, and only for sensor_based tasks.
      if (savedTaskId && environmental) {
        const ok = await runWs(this, { ...environmental.message, task_id: savedTaskId }, { onError: subSaveFailed });
        if (ok !== undefined && mine()) {
          this._environmentalInitial = environmental.entity;
          this._environmentalAttributeInitial = environmental.attribute;
        }
      }

      // Adaptive tuning is Store-managed like the environmental binding —
      // dedicated endpoint, only called when something actually changed.
      if (savedTaskId && adaptive) {
        const ok = await runWs(this, { ...adaptive.message, task_id: savedTaskId }, { onError: subSaveFailed });
        if (ok !== undefined && mine()) this._adaptiveInitial = adaptive.snapshot;
      }

      const current = mine();
      if (!current) {
        // Another form, or none: it is left as it is.
      } else if (this._warning) {
        // Keep the dialog open on the (now existing) task so a retry is an
        // update, never a second create; the panel still refreshes.
        if (savedTaskId) this._taskId = savedTaskId;
      } else if (this._seriesIndex + 1 < this._series.length) {
        next = this._seriesIndex + 1;
      } else {
        this._open = false;
        this._series = [];
      }
      // A new task, once the dialog is out of the way: the panel offers to
      // open it.
      const created: CreatedRef | undefined = !taskId && !(current && this._open) && savedTaskId && entryId
        ? { entryId, taskId: savedTaskId, name }
        : undefined;
      this.dispatchEvent(new CustomEvent("task-saved", { detail: { created } }));
    } finally {
      if (mine()) this._loading = false;
    }
    if (next !== undefined) await this._editSeriesItem(next);
  }

  /** The task/create | task/update message from the form (validated above;
   *  task-dialog/save-payload builds it). */
  private _savePayload(): Record<string, unknown> {
    return buildSavePayload(this);
  }

  /** The schedule type picked in the form. Switching to time-based seeds
   *  the interval the Add rule choice gives: the field it shows starts
   *  empty for a task that had none (bug audit 2026-11-08, W8-1). */
  _setScheduleType(value: string): void {
    if (value === "time_based" && !(parseInt(this._intervalDays, 10) > 0)) this._intervalDays = "30";
    this._scheduleType = value;
    // A type picked by hand starts over: the date of a one-time task rides
    // a sensor rule only as long as the task is left as it was loaded.
    this._keepsDate = false;
  }

  private _close(): void {
    this._begin();
    this._open = false;
    this._series = [];
    if (this._pickerProbeTimer !== undefined) {
      clearTimeout(this._pickerProbeTimer);
      this._pickerProbeTimer = undefined;
    }
    this._pickerProbeStrikes = 0;
  }

  /** Immutably patch one compound condition and trigger a re-render. */
  _patchCondition(index: number, patch: Partial<CompoundConditionDraft>): void {
    this._compoundConditions = this._compoundConditions.map((c, i) =>
      i === index ? { ...c, ...patch } : c
    );
  }

  _addCondition(): void {
    this._compoundConditions = [...this._compoundConditions, emptyCondition()];
  }

  _removeCondition(index: number): void {
    this._compoundConditions = this._compoundConditions.filter((_, i) => i !== index);
    // A compound down to one condition is a plain sensor rule again (the
    // backend refuses a compound with fewer than two).
    if (this._compoundConditions.length === 1) this._flattenCompound();
  }

  private _flattenCompound(): void {
    const [only] = this._compoundConditions;
    if (!only) return;
    const ids = only.entityIds.split(",").map((s) => s.trim()).filter(Boolean);
    const { entityIds: _ids, carry, ...fields } = only;
    this._compoundConditions = [];
    setTypeFields(this, fields);
    this._triggerEntityId = ids[0] || "";
    this._triggerEntityIds = ids;
    // The condition's own settings are the flat rule's fields again
    // (_ownRuleFields; bug audit 2026-11-08, E8-2).
    this._triggerEntityLogic = carry.entity_logic === "all" ? "all" : "any";
    this._triggerBaselineValue = carry.trigger_baseline_value?.toString() || "";
    this._triggerRuntimeMaxSession = carry.trigger_runtime_max_session_seconds?.toString() || "";
    if (ids[0]) void this._fetchEntityAttributes(ids[0]);
  }

  _toggleWeekday(i: number): void {
    this._weekdays = this._weekdays.includes(i)
      ? this._weekdays.filter((d) => d !== i)
      : [...this._weekdays, i];
  }

  /** The draft schedule the "next dates" preview asks the backend about
   *  (task-dialog/save-payload); null = nothing to preview. */
  private _previewScheduleDict(): Record<string, unknown> | null {
    return previewScheduleDict(this);
  }

  private static readonly _PREVIEW_RELEVANT = new Set([
    "_open", "_scheduleType", "_intervalDays", "_intervalUnit", "_intervalAnchor",
    "_dueDate", "_keepsDate", "_keptSchedule", "_weekdays", "_nth", "_nthWeekday", "_domDay", "_domLastDay",
    "_domBusiness", "_calOffset", "_calMonths", "_calendarEntity", "_seasonMonths", "_endsMode", "_endsCount",
    "_endsUntil", "_lastPerformed",
  ]);

  /** The entities whose attributes were asked for last (see willUpdate). */
  private _attrEntitiesAsked = "";

  /** The attribute dropdowns of the sensor rule section read a cache
   *  (_conditionAttrOptions). Its fetches start here, when the entities the
   *  section shows change (another rule picked, an entity added, the section
   *  opened), not while rendering: render() has no side effect. An entity
   *  already asked for, or answered, is not asked again. */
  protected willUpdate(changed: Map<PropertyKey, unknown>): void {
    super.willUpdate(changed);
    if (!this.hass) return;
    const ids = shownAttributeEntities(this);
    const asked = ids.join(",");
    if (asked === this._attrEntitiesAsked) return;
    this._attrEntitiesAsked = asked;
    for (const id of ids) this._fetchConditionAttributes(id);
  }

  protected updated(changed: Map<PropertyKey, unknown>): void {
    super.updated?.(changed);
    this._scheduleEntityPickerProbe();
    // A wrong date has the focus and its own line at its field.
    if ((changed.has("_error") && this._error && this._error !== t("date_type_invalid", this._lang)) || (changed.has("_warning") && this._warning)) {
      revealNotice(this.shadowRoot);
    }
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

  _toggleCalMonth(m: number): void {
    this._calMonths = this._calMonths.includes(m)
      ? this._calMonths.filter((x) => x !== m)
      : [...this._calMonths, m];
  }

  _toggleSeasonMonth(m: number): void {
    this._seasonMonths = this._seasonMonths.includes(m)
      ? this._seasonMonths.filter((x) => x !== m)
      : [...this._seasonMonths, m];
  }

  _setNotifyText(kind: NotificationTextKind, field: "title" | "message", value: string): void {
    this._notifyTexts = { ...this._notifyTexts, [kind]: { ...this._notifyTexts[kind], [field]: value } };
  }

  /** The form state as the rule rows read it (task-dialog/form-state). */
  _ruleDraft(): RuleDraft {
    return ruleDraftOf(this);
  }

  /** #273: the object's lists, once they are known for this dialog's object. */
  get _objectMirrorLists(): string[] {
    return this._objectMirror && this._objectMirror.entryId === this._entryId ? this._objectMirror.lists : [];
  }

  _userName(userId: string): string {
    return this._availableUsers.find((u) => u.id === userId)?.name ?? userId;
  }

  _selectRule(sel: RuleRowId | "add" | null): void {
    // A date typed wrong in the open section would go with the section,
    // before anybody saw its red line, and Save would find no field to
    // ask: the section stays until the date is one or the entry is given
    // up (Escape, or the field emptied).
    if (focusInvalidDate(this.shadowRoot)) return;
    this._ruleSel = this._ruleSel === sel ? null : sel;
    if (sel === "add") void this._loadObjectDevice();
  }

  /** Remove a rule: the sensor rule leaves the interval as the schedule (or
   *  none), a weekday or monthly schedule kept beside it as the schedule,
   *  and a one-time task that had a sensor rule its date: it is a
   *  plain one-time task then (it became a manual one and lost the date;
   *  review 2026-12-06, H8, follow-up F1). The schedule of a sensor-based
   *  task is its safety interval, any other schedule leaves the task
   *  without one. */
  _removeRule(id: RuleRowId): void {
    if (id === "trigger") {
      this._resetTriggerFields();
      this._scheduleType = keptDueDate(this) ? "one_time"
        : parseInt(this._intervalDays, 10) > 0 ? "time_based"
        : keptSchedule(this)?.kind ?? "manual";
      this._keepsDate = false;
      this._keptSchedule = null;
    } else if (id === "schedule") {
      if (this._scheduleType === "sensor_based") {
        this._intervalDays = "";
        this._keepsDate = false;
        this._keptSchedule = null;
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
      this._compoundConditions = [{ entityIds: ids.join(", "), ...typeFieldsOf(this), carry: ownRuleFields(this, ids) }];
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
   *  stays as its safety interval and a one-time task's date as its date
   *  (the task is due on that day or when the rule says so; the rule used
   *  to take the date's place), any other schedule goes. */
  private _setSensorRule(type: TriggerType, entityId = ""): void {
    if (this._scheduleType !== "time_based" && this._scheduleType !== "sensor_based") this._intervalDays = "";
    if (this._scheduleType !== "sensor_based") {
      this._keepsDate = this._scheduleType === "one_time" && !!this._dueDate;
      this._keptSchedule = null;
    }
    this._scheduleType = "sensor_based";
    this._resetTriggerFields();
    this._triggerType = type;
    this._dropSeededInterval();
    if (type === "compound") this._compoundConditions = [emptyCondition()];
    if (entityId) {
      this._triggerEntityId = entityId;
      this._triggerEntityIds = [entityId];
      this._seedUpdateRule();
      void this._fetchEntityAttributes(entityId);
    }
  }

  /** A date rule gives the day itself: the 30 days every new task starts
   *  with would have an inspection of next March due in a month. An
   *  interval somebody set stays as the safety interval. */
  _dropSeededInterval(): void {
    if (this._triggerType !== "due_date" || this._taskId) return;
    if (this._intervalDays === "30" && this._intervalUnit === "days") this._intervalDays = "";
  }

  /** An update entity is on while an update waits and goes back to off once
   *  it is installed, and installing it is the task. A fresh state rule on
   *  one starts as off → on, recorded as done when it ends: with "back to
   *  OK" the install left nothing in the history. */
  _seedUpdateRule(): void {
    if (this._triggerType !== "state_change" || this._triggerEntityIds.length !== 1 || !this._triggerEntityId.startsWith("update.")) return;
    if (this._triggerFromState.trim() || this._triggerToState.trim()) return;
    this._triggerFromState = "off";
    this._triggerToState = "on";
    this._autoCompleteOnRecovery = true;
    this._holdUntilDone = false;
  }

  _applyChoice(c: RuleChoice): void {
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

  _applySuggestion(s: RuleSuggestion): void {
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
  async _loadObjectDevice(): Promise<void> {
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

  async _loadTemplateChoices(): Promise<void> {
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

  async _loadCopyChoices(): Promise<void> {
    if (this._copyChoices !== null) return;
    try {
      const res = await this.hass.connection.sendMessagePromise<{
        objects?: Array<{ entry_id: string; object: { name: string; archived?: boolean }; tasks?: MaintenanceTask[] }>;
      }>({ type: "maintenance_supporter/objects" });
      // An archived task, or a task of an archived object, is still one to
      // copy from (the replaced appliance's tasks). Unmarked, it stood in
      // the list as a second "Buy oil filter" (browser walkthrough
      // 2026-12-13): marked now, and after the live ones.
      this._copyChoices = (res?.objects ?? []).flatMap((o) =>
        (o.tasks ?? [])
          .filter((tk) => !tk.battery_fleet_task && !tk.part_ref)
          .map((task) => ({ entryId: o.entry_id, objectName: o.object.name, task, archived: !!(o.object.archived || task.archived) })),
      ).sort((a, b) => Number(a.archived) - Number(b.archived));
    } catch {
      this._copyChoices = [];
    }
  }

  _applyTemplateTask(tt: TemplateTaskChoice): void {
    this._name = tt.name;
    this._type = MAINTENANCE_TYPE_KEYS.includes(tt.type) ? tt.type : "custom";
    // The fixed date or the season, as the gallery creates the task here.
    const sched = tt.schedule ?? null;
    loadSchedule(this, sched);
    this._notes = tt.notes || "";
    const every = sched?.kind === "interval" ? sched.every : tt.interval_days;
    const days = every && every > 0 ? String(every) : "";
    if (tt.schedule_type === "sensor_based") {
      this._scheduleType = "sensor_based";
      this._intervalDays = days;
    } else if (sched && CALENDAR_KINDS.includes(sched.kind)) {
      this._scheduleType = sched.kind;
    } else if (tt.schedule_type === "manual" || !days) {
      this._scheduleType = "manual";
    } else {
      this._scheduleType = "time_based";
      this._intervalDays = days;
      this._intervalUnit = (sched?.kind === "interval" && sched.unit) || "days";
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
  async _applyCopy(item: { entryId: string; task: MaintenanceTask }): Promise<void> {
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
    // D#321: the question comes along, what follows a failed result names
    // tasks around the copied one and does not.
    this._onFailDue = "";
    this._onFailPause = [];
    this._onFailPauseSelf = false;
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

  render() {
    if (!this._open) return html``;
    const L = this._lang;
    const title = this._taskId ? t("edit_task", L) : t("new_task", L);
    const hasNext = this._seriesIndex + 1 < this._series.length;
    const step = this._betaStep;
    return html`
      <ha-dialog open class="beta-dialog" .headerTitle=${headerTitleProp(title)} .accessibleLabel=${accessibleLabelProp(title)}
        .headerSubtitle=${this._series.length > 1
          ? t("task_series_position", L).replace("{n}", String(this._seriesIndex + 1)).replace("{total}", String(this._series.length))
          : undefined}
        @closed=${this._close}>
        ${dialogTitleSlot(title)}
        <!-- HA's header (2026): the title beside the close button; on a
             step under the start screen HA's back arrow takes its place. -->
        ${step === "template" || step === "copy"
          ? html`<ha-icon-button slot="headerNavigationIcon" class="beta-back" .path=${BACK_PATH} .label=${t("back", L)}
              @click=${() => { this._betaStep = "choose"; }}></ha-icon-button>`
          : nothing}
        <div class="content beta-content">
          ${this._error ? notice("error", this._error) : nothing}
          ${this._warning ? notice("warning", this._warning) : nothing}
          ${step === "choose" ? renderChooser(this, L)
            : step === "template" ? renderTemplatePick(this, L)
            : step === "copy" ? renderCopyPick(this, L)
            : renderRules(this, L)}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>${t("cancel", L)}</ha-button>
          ${step === "form" && hasNext
            ? html`<ha-button appearance="plain" class="series-skip" .disabled=${this._loading} @click=${this._skipSeriesItem}>
                ${t("task_series_skip", L)}
              </ha-button>`
            : nothing}
          ${step === "form"
            ? html`<ha-button @click=${this._save} .disabled=${this._loading || isIncomplete(this)}>
                ${this._loading ? t("saving", L) : t(hasNext ? "task_series_save_next" : "save", L)}
              </ha-button>`
            : nothing}
        </div>
      </ha-dialog>
    `;
  }

  static styles = [nativeFieldStyles, formStyles, rulesStyles, taskDialogStyles];
}

if (!customElements.get("maintenance-task-dialog")) {
  customElements.define("maintenance-task-dialog", MaintenanceTaskDialog);
}
