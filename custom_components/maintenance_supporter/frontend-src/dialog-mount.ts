/** Standalone dialog mounting helper.
 *
 * Mounts the existing MaintenanceObjectDialog / MaintenanceTaskDialog into
 * <home-assistant>'s shadow root — the same place HA's own dialogs live —
 * so they can be opened from any Lovelace context without the user
 * navigating to the panel first.
 *
 * The mount point matters (#129): HA's modern components (ha-entity-picker
 * and friends) resolve data through Lit context — `context-request` events
 * that bubble UP the DOM to providers on the <home-assistant> element. A
 * dialog on document.body is a SIBLING tree of <home-assistant>, the events
 * never reach the providers, and such components upgrade to an empty shadow
 * root. Mounting inside <home-assistant>'s shadow root keeps the provider
 * chain intact; document.body remains only as a last-resort fallback.
 *
 * Usage from a strategy or card click handler:
 *
 *   import { openCreateObjectDialog, openTaskDialog } from "./dialog-mount";
 *   openCreateObjectDialog();
 *
 * The hass instance is pulled from <home-assistant>.hass at open time and
 * re-injected on every Lovelace re-render so the dialog stays connected to
 * a fresh WS connection across HA reconnects.
 *
 * Each dialog is created once and re-used. Closing the dialog (via its own
 * Cancel/Save buttons) unsets ``_open`` internally; we never destroy it.
 *
 * The dialogs load when one is first opened (LOADERS): the card and the
 * calendar card bundles, which Home Assistant loads on every page, used to
 * evaluate all seven up front, ~100 ms of a phone's page load before
 * anything was clicked (perf 2026-11-05). The element is created and given
 * `hass` at once; what opens it runs when its class is defined.
 */

import type { MaintenanceObjectDialog } from "./components/object-dialog";
import type { MaintenanceTaskDialog } from "./components/task-dialog";
import type {
  MaintenanceHistoryEditDialog,
  HistoryEntryDraft,
} from "./components/history-edit-dialog";
import type { MaintenanceCompleteDialog, TaskCompletedDetail } from "./components/complete-dialog";
import { offerUndoToast } from "./helpers/undo-completion";
import type { MaintenanceQrDialog } from "./components/qr-dialog";
import type { MaintenanceTaskQuickActionsDialog } from "./components/task-quick-actions-dialog";
import type { MaintenanceObjectQuickActionsDialog } from "./components/object-quick-actions-dialog";
import type { HomeAssistant, MaintenanceObject } from "./types";
import { ensureLocale, isLocaleLoaded, langOf, setProfilePrefs } from "./styles";
import { fillAndOpenCompleteDialog, type CompleteDialogArgs } from "./helpers/complete-dialog-args";
import { fetchSettingsOnce, invalidateSettingsCache, type SettingsCache } from "./helpers/settings-cache";

const OBJECT_DIALOG_TAG = "maintenance-object-dialog";
const TASK_DIALOG_TAG = "maintenance-task-dialog";
const HISTORY_EDIT_DIALOG_TAG = "maintenance-history-edit-dialog";
const COMPLETE_DIALOG_TAG = "maintenance-complete-dialog";
const QR_DIALOG_TAG = "maintenance-qr-dialog";
const QUICK_ACTIONS_DIALOG_TAG = "maintenance-task-quick-actions-dialog";
const OBJECT_QUICK_ACTIONS_DIALOG_TAG = "maintenance-object-quick-actions-dialog";

/** Each dialog's module, imported on its first open. */
const LOADERS: Record<string, () => Promise<unknown>> = {
  [OBJECT_DIALOG_TAG]: () => import("./components/object-dialog"),
  [TASK_DIALOG_TAG]: () => import("./components/task-dialog"),
  [COMPLETE_DIALOG_TAG]: () => import("./components/complete-dialog"),
  [HISTORY_EDIT_DIALOG_TAG]: () => import("./components/history-edit-dialog"),
  [QR_DIALOG_TAG]: () => import("./components/qr-dialog"),
  [QUICK_ACTIONS_DIALOG_TAG]: () => import("./components/task-quick-actions-dialog"),
  [OBJECT_QUICK_ACTIONS_DIALOG_TAG]: () => import("./components/object-quick-actions-dialog"),
};

/** Run `use` once `tag` is defined: at once when it is (custom elements are
 *  first-wins, so another bundle may have defined it), else when its module
 *  has loaded, which upgrades the element already mounted. A failed load
 *  leaves the dialog closed. */
function whenDefined(tag: string, use: () => void): void {
  if (customElements.get(tag)) {
    use();
    return;
  }
  LOADERS[tag]().then(use, (err: unknown) => {
    // eslint-disable-next-line no-console
    console.warn(`maintenance_supporter: ${tag} did not load`, err);
  });
}

interface HassRoot extends HTMLElement {
  hass?: HomeAssistant;
}

function getHass(): HomeAssistant | undefined {
  const root = document.querySelector<HassRoot>("home-assistant");
  return root?.hass;
}

/** Where dialogs live: <home-assistant>'s shadow root (context providers
 *  reachable), falling back to document.body if HA's root ever goes away. */
function dialogHost(): ShadowRoot | HTMLElement {
  return document.querySelector("home-assistant")?.shadowRoot ?? document.body;
}

function getOrCreate<T extends HTMLElement>(tag: string): T {
  const host = dialogHost();
  let el = host.querySelector<T>(tag) ?? document.body.querySelector<T>(tag);
  if (!el) {
    el = document.createElement(tag) as T;
    host.appendChild(el);
  } else if (el.parentNode !== host) {
    // Adopt a dialog mounted by an older bundle onto document.body.
    host.appendChild(el);
  }
  return el;
}

function syncHass(el: HTMLElement & { hass?: HomeAssistant }): boolean {
  const hass = getHass();
  if (!hass) return false;
  el.hass = hass;
  // Dialogs opened from the dashboard strategy live in a lazily-loaded chunk
  // that never ran the panel's ensureLocale — so without this the popup renders
  // in English even when the rest of HA is localized. Fetch the user's locale
  // (idempotent + cached) and force a re-render once it's in, so the first paint
  // (which may be English) is corrected to the user's language.
  const lang = langOf(hass);
  if (!isLocaleLoaded(lang)) {
    void ensureLocale(lang).then(() => {
      (el as unknown as { requestUpdate?: () => void }).requestUpdate?.();
    });
  }
  // Same story for the profile date/time format (#163): on a strategy
  // dashboard no panel or card may ever have fed hass.locale into the prefs
  // singleton, so formatDate inside the dialog would fall back to the
  // language default and ignore a DMY/MDY/YMD profile setting. Likewise
  // HA's time zone, which a back-dated completion's "now" runs on.
  setProfilePrefs(hass.locale as Parameters<typeof setProfilePrefs>[0], hass.config?.country, hass.config?.time_zone);
  return true;
}

/** The settings the Lovelace-mounted dialogs read (feature-gated sections,
 *  default warning days): see helpers/settings-cache.ts — one fetch per
 *  page, shared across bundles, invalidated by whoever writes global/update. */

/** The household's row-action style for surfaces outside the panel (the
 *  Lovelace card follows it unless its own `action_style` is set). */
export function getRowActionStyle(hass: HomeAssistant): Promise<string> {
  return fetchSettingsOnce(hass).then((s) => s.rowActionStyle);
}

/** Test hook: the settings cache is page-wide (one fetch per page), which
 *  makes component tests with DIFFERENT settings share the first answer. */
export function __resetSettingsCacheForTests(): void {
  invalidateSettingsCache();
}

export function openCreateObjectDialog(): boolean {
  const dlg = getOrCreate<MaintenanceObjectDialog>(OBJECT_DIALOG_TAG);
  if (!syncHass(dlg)) return false;
  whenDefined(OBJECT_DIALOG_TAG, () => {
    dlg.openCreate();
    void applyObjectDialogSettings(dlg);
  });
  return true;
}

/** 2026-10 places: the object dialog shows its place fields by the same
 *  feature switch as in the panel. Opened at once; the fields appear when
 *  the (page-wide cached) settings are in. */
async function applyObjectDialogSettings(dlg: MaintenanceObjectDialog): Promise<void> {
  const hass = getHass();
  if (!hass) return;
  dlg.placesEnabled = (await fetchSettingsOnce(hass)).features.places;
}

export function openEditObjectDialog(
  entryId: string,
  obj: MaintenanceObject,
): boolean {
  const dlg = getOrCreate<MaintenanceObjectDialog>(OBJECT_DIALOG_TAG);
  if (!syncHass(dlg)) return false;
  whenDefined(OBJECT_DIALOG_TAG, () => {
    dlg.openEdit(entryId, obj);
    void applyObjectDialogSettings(dlg);
  });
  return true;
}

/** The task dialog is one element, and its editor reads the task from the
 *  server before it opens: each open is numbered, and a task whose answer
 *  is no longer the latest open's opens nothing. Counted on the element:
 *  every bundle carries this module, the element is shared (review
 *  2026-12-06, M27). */
type Asked = HTMLElement & { __msAsk?: number };

function nextAsk(dlg: Asked): number {
  dlg.__msAsk = (dlg.__msAsk ?? 0) + 1;
  return dlg.__msAsk;
}

function isLatestAsk(dlg: Asked, asked: number): boolean {
  return dlg.__msAsk === asked;
}

export function openCreateTaskDialog(
  entryId = "",
  objects?: Array<{ entry_id: string; object: { name: string } }>,
): boolean {
  const dlg = getOrCreate<MaintenanceTaskDialog>(TASK_DIALOG_TAG);
  if (!syncHass(dlg)) return false;
  const hass = getHass();
  if (!hass) return false;
  // An open like the editor's: a task still being read for the editor must
  // not open over this form.
  const asked = nextAsk(dlg);
  void (async () => {
    const settings = await fetchSettingsOnce(hass);
    const dlgFull = dlg as MaintenanceTaskDialog & {
      openCreate: (
        entryId: string,
        objects?: Array<{ entry_id: string; object: { name: string } }>,
      ) => void;
    };
    // openCreate NEEDS a target: a bare call left _entryId undefined and
    // _objectChoices empty — no object picker, and save failed on the
    // backend's required entry_id (bug audit 2026-08-22). Callers pass the
    // entry (quick-actions) or their object list (card header button).
    whenDefined(TASK_DIALOG_TAG, () => {
      // And the other way round: this form waited for the settings and, on
      // the dialog's first open, for its module, and opened over what was
      // clicked meanwhile. Asked here, at the last moment before it opens
      // (review 2026-12-06, follow-up F4).
      if (!isLatestAsk(dlg, asked)) return;
      applyTaskDialogSettings(dlgFull, settings);
      dlgFull.openCreate(entryId, objects);
    });
  })();
  return true;
}

/** The settings the task dialog renders by — the same on both open paths
 *  (and the panel's, which binds them from its own copy). */
function applyTaskDialogSettings(dlg: MaintenanceTaskDialog, settings: SettingsCache): void {
  dlg.checklistsEnabled = settings.features.checklists;
  dlg.scheduleTimeEnabled = settings.features.schedule_time;
  dlg.completionActionsEnabled = settings.features.completion_actions;
  dlg.adaptiveFeature = settings.features.adaptive;
  dlg.seasonalFeature = settings.features.seasonal;
  dlg.environmentalFeature = settings.features.environmental;
  dlg.defaultWarningDays = settings.defaultWarningDays;
  dlg.mirrorTodoDefault = settings.mirrorTodoDefault;
  dlg.todoPersonLists = settings.todoPersonLists;
  dlg.betaEditor = settings.features.beta_editor;
}

export function openEditTaskDialog(
  entryId: string,
  taskId: string,
): boolean {
  const dlg = getOrCreate<MaintenanceTaskDialog>(TASK_DIALOG_TAG);
  if (!syncHass(dlg)) return false;

  // openEdit on the panel-side expects a FULL MaintenanceTask (it accesses
  // task.warning_days.toString(), task.checklist, task.adaptive_config etc.
  // unconditionally on hydrate). For the Lovelace-mount path we only have
  // (entry_id, task_id) at the click site, so we MUST fetch the full task
  // via WS before calling openEdit.
  //
  // Earlier the comment claimed "the dialog re-loads task data via WS in
  // its own openEdit handler when given just an id" — that was aspirational
  // but never implemented. Calling openEdit with a stub `{id: taskId}`
  // crashed silently with TypeError: Cannot read properties of undefined
  // (reading 'toString'). Reported as #50-followup ("strategy dashboard
  // edit button geht nicht mehr").
  //
  // The fetch is fire-and-forget — boolean return is kept for back-compat
  // (true = mount succeeded, false = no hass yet). Errors during fetch are
  // logged + the dialog stays closed.
  const hass = getHass();
  if (!hass) return false;
  const asked = nextAsk(dlg);
  void (async () => {
    try {
      // Fetch features + task in parallel — both are needed before openEdit.
      // Without features, the completion-action / checklist / schedule-time
      // sections stay hidden (their @property defaults to false), which is
      // the "im Dashboard nicht alles wie im Panel" symptom.
      const [r, settings] = await Promise.all([
        hass.connection.sendMessagePromise<{
          tasks?: Array<{ id: string } & Record<string, unknown>>;
        }>({ type: "maintenance_supporter/object", entry_id: entryId }),
        fetchSettingsOnce(hass),
      ]);
      const fullTask = (r.tasks || []).find((t) => t.id === taskId);
      if (!fullTask) {
        // eslint-disable-next-line no-console
        console.warn(`openEditTaskDialog: task ${taskId} not found in entry ${entryId}`);
        return;
      }
      const dlgFull = dlg as MaintenanceTaskDialog & {
        openEdit: (entryId: string, task: unknown) => Promise<void>;
      };
      whenDefined(TASK_DIALOG_TAG, () => {
        // Two rows clicked in a row: the slower answer opened last, over the
        // task clicked last (review 2026-12-06, M27). Asked here, at the
        // last moment before the editor opens, not after the read: on the
        // dialog's first open its module is still loading then, and a click
        // made during that load is the one that opens (follow-up F4).
        if (!isLatestAsk(dlg, asked)) return;
        applyTaskDialogSettings(dlgFull, settings);
        void dlgFull.openEdit(entryId, fullTask);
      });
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn("openEditTaskDialog: failed to load task/features", e);
    }
  })();
  return true;
}

/** v2.2.0: open the history-entry editor in place, e.g. from a calendar
 *  card past-event click. The caller fetches the existing entry data via
 *  the maintenance_supporter/object WS first (or uses what the calendar
 *  event already carries). */
export function openHistoryEditDialog(draft: HistoryEntryDraft): boolean {
  const dlg = getOrCreate<MaintenanceHistoryEditDialog>(HISTORY_EDIT_DIALOG_TAG);
  if (!syncHass(dlg)) return false;
  whenDefined(HISTORY_EDIT_DIALOG_TAG, () => dlg.openEdit(draft));
  return true;
}

/** v2.3.0: open the rich complete-dialog from any Lovelace context.
 *
 *  Takes the full argument bag (`buildCompleteDialogArgs` derives it from a
 *  task + object list). Every dialog field is assigned — the dialog is a
 *  singleton, so an omitted field must reset, never leak the previous
 *  task's value (tag-scan gate, restock default, checklist ticks included). */
export function openCompleteDialog(args: CompleteDialogArgs): boolean {
  const dlg = getOrCreate<MaintenanceCompleteDialog>(COMPLETE_DIALOG_TAG);
  if (!syncHass(dlg)) return false;
  // The Undo the panel and the card offer after a completion: this dialog
  // (a card row's quick actions, a strategy row, the calendar card) had
  // nobody listening to its task-completed event, so it offered none (DRY
  // audit 2026-10-12, FE5-A1). Wired once per dialog element.
  const wired = dlg as MaintenanceCompleteDialog & { __msUndoWired?: boolean };
  if (!wired.__msUndoWired) {
    wired.__msUndoWired = true;
    dlg.addEventListener("task-completed", (e: Event) => {
      const detail = (e as CustomEvent<TaskCompletedDetail>).detail;
      const hass = getHass();
      if (detail?.undo && hass) offerUndoToast(dlg, hass, detail, langOf(hass), () => undefined);
    });
  }
  whenDefined(COMPLETE_DIALOG_TAG, () => fillAndOpenCompleteDialog(dlg, args, langOf(getHass())));
  return true;
}

/** v2.3.0: open the QR dialog for a single task. */
export function openQrDialog(args: {
  entry_id: string;
  task_id: string;
  task_name: string;
  object_name: string;
}): boolean {
  const dlg = getOrCreate<MaintenanceQrDialog>(QR_DIALOG_TAG);
  if (!syncHass(dlg)) return false;
  whenDefined(QR_DIALOG_TAG, () => dlg.openForTask(args.entry_id, args.task_id, args.object_name, args.task_name));
  return true;
}

/** v2.3.0: open the task quick-actions dialog (Complete/Skip/Reset/Edit/QR/Delete).
 *  This is the primary entry point from a card row click. */
export function openTaskQuickActions(entryId: string, taskId: string): boolean {
  const dlg = getOrCreate<MaintenanceTaskQuickActionsDialog>(
    QUICK_ACTIONS_DIALOG_TAG,
  );
  if (!syncHass(dlg)) return false;
  whenDefined(QUICK_ACTIONS_DIALOG_TAG, () => void dlg.openFor(entryId, taskId));
  return true;
}

/** v2.3.0 Phase 3: open the object quick-actions dialog (Edit/Add-task/Delete + read-only meta + task list). */
export function openObjectQuickActions(entryId: string): boolean {
  const dlg = getOrCreate<MaintenanceObjectQuickActionsDialog>(
    OBJECT_QUICK_ACTIONS_DIALOG_TAG,
  );
  if (!syncHass(dlg)) return false;
  whenDefined(OBJECT_QUICK_ACTIONS_DIALOG_TAG, () => void dlg.openFor(entryId));
  return true;
}
