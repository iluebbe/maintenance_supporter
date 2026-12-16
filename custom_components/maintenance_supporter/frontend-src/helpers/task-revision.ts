/** What makes a view of a task's record load again: its trigger state or
 *  its history changed. The state timeline loaded again on it; the open
 *  timeline tab did not, and went on showing the cycle before until the tab
 *  was changed (browser walkthrough 2026-12-13). */

import type { MaintenanceTask } from "../types";

export function taskRevision(task: Pick<MaintenanceTask, "trigger_active" | "history"> | null | undefined): string {
  const history = task?.history || [];
  return `${task?.trigger_active ? 1 : 0}|${history.length}|${history[history.length - 1]?.timestamp ?? ""}`;
}
