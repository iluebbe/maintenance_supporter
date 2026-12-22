/** How the task dialog's modules see the dialog.
 *
 *  The dialog element owns the state: ~150 reactive fields that tests and
 *  the live end-to-end scripts set and read on the element, under their
 *  underscore names. Its sections are render functions and its form rules
 *  plain functions (this folder); each takes the element as `host` /
 *  `form`, typed as the few members it names (`HostOf<...>`), so the
 *  compiler keeps a module from reaching for anything else and a function
 *  can be tried on a plain object with just those members. */

import type { MaintenanceTaskDialog } from "../components/task-dialog";
import type { TaskSchedule } from "../types";

/** The members of the dialog a module reads, sets or calls. */
export type HostOf<K extends keyof MaintenanceTaskDialog> = Pick<MaintenanceTaskDialog, K>;

/** A template's task as the start screen offers it (maintenance_supporter/templates). */
export interface TemplateTaskChoice {
  template: string;
  name: string;
  type: string;
  schedule_type: string;
  interval_days: number | null;
  /** The fixed date or the season creating it in this home gives it (null:
   *  the plain interval). An older server sends neither. */
  schedule?: TaskSchedule | null;
  warning_days: number | null;
  notes?: string | null;
}

/** What the dialog reads of an object: its name, its spare parts and
 *  (D#321) its tasks, for what follows a failed result. */
export interface PartsOwner {
  entry_id: string;
  object?: { name?: string; mirror_todo_entities?: string[] };
  parts?: Array<{ id: string; name: string; unit?: string }>;
  tasks?: Array<{ id: string; name: string; archived_at?: string | null }>;
}
