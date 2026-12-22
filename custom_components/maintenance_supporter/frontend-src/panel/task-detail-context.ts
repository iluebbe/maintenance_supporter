/** The task page's glue: the contexts renderers/task-detail.ts,
 * renderers/history.ts and renderers/sparkline.ts draw from, built from
 * the panel's state, and the element that shows them. Dialog-opening
 * callbacks run panel-side: the dialogs live in the panel's shadow root. */

import { html, nothing } from "lit";
import { taskRef } from "../helpers/reference";
import { t } from "../styles";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import type { SparklineContext } from "../renderers/sparkline";
import type { HistoryContext } from "../renderers/history";
import type { TaskDetailContext } from "../renderers/task-detail";
import { isCounterTrigger, isStateRule, triggerUnit } from "../helpers/trigger-entities";
import { readingSlotDelta } from "../helpers/reading-slots";
import { buyTaskPart } from "../helpers/part-order";
import { broughtForward, waitsForNames } from "../helpers/result-check";
import { type PrintHost, printTaskWorksheet } from "./print";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this module reads and calls on the panel. */
export type TaskDetailHost = Pick<
  MaintenanceSupporterPanel,
  | "hass" | "_actionLoading" | "_activeTab" | "_applySuggestion" | "_chartRangeDays" | "_closeMoreMenu"
  | "_collapsedSections" | "_costDurationToggle" | "_currencySymbol" | "_deleteTask" | "_detailStatsData"
  | "_statisticsBegin"
  | "_dismissedSuggestions" | "_dismissSuggestion" | "_duplicateTask" | "_features" | "_fullHistory" | "_getObject"
  | "_getTask" | "_hideOutliers" | "_historyFilter" | "_historySearch" | "_isOperator" | "_lang"
  | "_mirrorTodoDefault" | "_moreMenuOpen" | "_moveTask" | "_openCompleteDialog" | "_openHistoryEdit"
  | "_openManualDoc" | "_openQrForTask" | "_openSeasonalOverrides" | "_partOrderAction" | "_promptPostponeTask"
  | "_promptResetTask"
  | "_promptSkipTask" | "_reanalyzeInterval" | "_runAction" | "_selectedEntryId" | "_selectedTaskId"
  | "_setChartRange" | "_setChecklistItem" | "_setHideOutliers" | "_showFullTaskPage" | "_showObject" | "_snoozeTask"
  | "_statsService" | "_todoPersonLists" | "_toggleArchiveTask" | "_toggleMoreMenu" | "_togglePauseTask"
  | "_toggleSection" | "_ui" | "_userService"
> & PrintHost;

function sparklineCtx(host: TaskDetailHost): SparklineContext {
  return {
    lang: host._lang,
    hass: host.hass,
    detailStatsData: host._detailStatsData,
    hasStatsService: !!host._statsService,
    fromHistory: (entityId, isCounter) =>
      host._statsService?.detailFromHistory(entityId, isCounter, host._chartRangeDays) ?? false,
    statisticsBegin: host._statisticsBegin,
    isCounterEntity: isCounterTrigger,
    rangeDays: host._chartRangeDays,
    setRangeDays: (days) => host._setChartRange(days),
    hideOutliers: host._hideOutliers,
    setHideOutliers: (hide) => host._setHideOutliers(hide),
    entryId: host._selectedEntryId ?? undefined,
  };
}

/** Build the context the history renderers need from panel state. */
export function historyCtx(host: TaskDetailHost): HistoryContext {
  // v2.20 (#83): reading tasks show value + delta per entry. The delta is
  // against the chronologically PREVIOUS entry that carries a reading.
  const task = host._selectedEntryId && host._selectedTaskId
    ? host._getObject(host._selectedEntryId)?.tasks.find((tk) => tk.id === host._selectedTaskId)
    : undefined;
  // Payload diet: the summary's history is truncated to the recent window —
  // the reading DELTAS must come from the full record (the oldest visible
  // reading would otherwise lose or falsify its delta), which
  // _fetchFullHistory loads for the open task.
  const fh = host._fullHistory;
  const fullHistory =
    fh && fh.entryId === host._selectedEntryId && fh.taskId === host._selectedTaskId && fh.entries.length > (task?.history || []).length
      ? fh.entries
      : task?.history || [];
  const readings = fullHistory
    .filter((h) => h.reading_value != null)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return {
    lang: host._lang,
    hass: host.hass,
    filter: host._historyFilter,
    search: host._historySearch,
    currencySymbol: host._currencySymbol,
    setFilter: (f) => { host._historyFilter = f; },
    setSearch: (s) => { host._historySearch = s; },
    // Write tier (task/history/update): no pencil for a read-only member.
    openEdit: host._isOperator ? undefined : (entry) => host._openHistoryEdit(entry),
    readingUnit: task?.reading_unit ?? null,
    triggerUnit: triggerUnit(host.hass, task) || null,
    stateRule: isStateRule(task),
    task: task ? { trigger_config: task.trigger_config, history: fullHistory } : null,
    taskRef: taskRef(host._selectedEntryId ? host._getObject(host._selectedEntryId)?.object : null, task),
    // #139: name the phase badge on entries stamped with a phase_id.
    phaseNames: Object.fromEntries(
      Object.entries(task?.phases || {}).map(([id, def]) => [id, def.name]),
    ),
    readingDelta: (entry) => {
      const idx = readings.findIndex((h) => h.timestamp === entry.timestamp);
      if (idx <= 0) return null;
      return (entry.reading_value as number) - (readings[idx - 1].reading_value as number);
    },
    // #161 phase 2: per-slot delta against the previous entry that
    // carried the same slot (a skipped meter does not break the chain).
    readingSlotDelta: (entry, slotId) => readingSlotDelta(fullHistory, entry, slotId),
  };
}

/** Build the context the task-detail renderers need from panel state.
 *  Dialog-opening callbacks stay panel-side (the dialogs live in THIS
 *  shadow root), so the extracted module never touches a dialog itself. */
export function taskDetailCtx(host: TaskDetailHost, entryId = host._selectedEntryId!, taskId = host._selectedTaskId!): TaskDetailContext {
  const obj = host._getObject(entryId);
  return {
    lang: host._lang,
    hass: host.hass,
    entryId,
    taskId,
    objectName: obj?.object.name || "",
    taskRef: taskRef(obj?.object, obj?.tasks.find((tk) => tk.id === taskId)),
    objectDocUrl: obj?.object?.documentation_url ?? null,
    objectManualDocs: obj?.object?.manual_docs ?? [],
    openManualDoc: (doc) => host._openManualDoc(doc),
    setChecklistItem: (item, done) => host._setChecklistItem(entryId, taskId, item, done),
    setPhaseCursor: (cursor) => {
      void host._runAction({
        type: "maintenance_supporter/task/set_phase",
        entry_id: entryId, task_id: taskId, cursor,
      });
    },
    isOperator: host._isOperator,
    buyPart: obj ? buyTaskPart([obj], entryId, obj.tasks.find((tk) => tk.id === taskId)) : null,
    waitsFor: waitsForNames(obj?.tasks.find((tk) => tk.id === taskId), obj?.tasks),
    broughtForward: broughtForward(taskId, obj?.tasks),
    partOrder: () => { void host._partOrderAction(entryId, taskId); },
    actionLoading: host._actionLoading,
    moreMenuOpen: host._moreMenuOpen,
    activeTab: host._activeTab,
    features: host._features,
    mirrorTodoDefault: host._mirrorTodoDefault,
    todoPersonLists: host._todoPersonLists,
    objectMirrorLists: obj?.object.mirror_todo_entities ?? [],
    currencySymbol: host._currencySymbol,
    collapsedSections: host._collapsedSections,
    costDurationToggle: host._costDurationToggle,
    suggestionDismissed: host._dismissedSuggestions.has(`${entryId}_${taskId}`),
    sparkline: sparklineCtx(host),
    history: historyCtx(host),
    getUserName: (id) => host._userService?.getUserName(id) ?? null,
    getPerson: (id) => host._userService?.getPerson(id) ?? null,
    setActiveTab: (tab) => { host._activeTab = tab; },
    toggleSection: (key) => host._toggleSection(key),
    setCostDurationToggle: (v) => { host._costDurationToggle = v; },
    showTaskView: () => host._showFullTaskPage(entryId, taskId),
    showObject: () => host._showObject(entryId),
    toggleMoreMenu: () => host._toggleMoreMenu(),
    closeMoreMenu: () => host._closeMoreMenu(),
    openEdit: (tk) => { void host._ui<MaintenanceTaskDialog>("maintenance-task-dialog").then((d) => d?.openEdit(entryId, tk)); },
    openComplete: (tk, opts) => host._openCompleteDialog(entryId, taskId, tk.name, host._features.checklists ? tk.checklist : undefined, host._features.adaptive && !!tk.adaptive_config?.enabled, opts),
    promptSkip: () => host._promptSkipTask(entryId, taskId),
    toggleArchive: (archived) => host._toggleArchiveTask(entryId, taskId, archived),
    togglePause: (paused) => host._togglePauseTask(entryId, taskId, paused),
    openQr: (taskName) => host._openQrForTask(entryId, taskId, obj?.object.name || "", taskName),
    duplicateTask: () => host._duplicateTask(entryId, taskId),
    moveTask: () => host._moveTask(entryId, taskId),
    promptReset: () => host._promptResetTask(entryId, taskId),
    promptPostpone: () => host._promptPostponeTask(entryId, taskId),
    snoozeTask: () => host._snoozeTask(entryId, taskId),
    printWorksheet: () => printTaskWorksheet(host, entryId, taskId),
    deleteTask: () => host._deleteTask(entryId, taskId),
    applySuggestion: (interval) => host._applySuggestion(entryId, taskId, interval),
    reanalyze: () => host._reanalyzeInterval(entryId, taskId),
    dismissSuggestion: () => host._dismissSuggestion(entryId, taskId),
    openSeasonalOverrides: (tk) => host._openSeasonalOverrides(tk),
  };
}

export function renderTaskDetail(host: TaskDetailHost) {
  if (!host._selectedEntryId || !host._selectedTaskId) return nothing;
  const task = host._getTask(host._selectedEntryId, host._selectedTaskId);
  if (!task) return html`<p>${t("ws_err_not_found", host._lang)}</p>`;
  const fh = host._fullHistory;
  const detailTask =
    fh && fh.entryId === host._selectedEntryId && fh.taskId === host._selectedTaskId && fh.entries.length > (task.history || []).length
      ? { ...task, history: fh.entries }
      : task;
  return html`<maintenance-task-detail-view
    .task=${detailTask}
    .ctx=${taskDetailCtx(host)}
  ></maintenance-task-detail-view>`;
}
