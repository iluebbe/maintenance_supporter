/** The panel's two printable pages: an object's report and a task's
 * worksheet. Both open in a tab of their own. */

import { taskRef } from "../helpers/reference";
import { t, formatDate, formatRecurrence, formatCost, scheduleFact } from "../styles";
import { openHtmlInNewTab, preopenTab, signApiPath } from "../helpers/document-url";
import { buildObjectReportHtml, type ReportLabels } from "../helpers/report";
import { buildTaskWorksheetHtml, type WorksheetExcerpt, type WorksheetLabels } from "../helpers/worksheet";
import { describePartLink } from "../helpers/shared-parts";
import { effectivePhase } from "../helpers/phases";
import { docDisplayName } from "../helpers/document-categories";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this module reads and calls on the panel. */
export type PrintHost = Pick<
  MaintenanceSupporterPanel,
  | "hass" | "_actionLoading" | "_currencySymbol" | "_getObject" | "_lang" | "_objects"
>;

/** Open a printable maintenance report for the object in a new tab (the user
 *  prints / saves as PDF from there). Self-contained HTML, no dependency. */
export function printObjectReport(host: PrintHost, entryId: string): void {
  const resp = host._getObject(entryId);
  if (!resp) return;
  const L = host._lang;
  const labels: ReportLabels = {
    title: t("report_title", L),
    generated: t("report_generated", L),
    manufacturer: t("manufacturer", L),
    model: t("model", L),
    serial: t("serial_number_label", L),
    installed: t("installed", L),
    warranty: t("warranty", L),
    area: t("area", L),
    notes: t("report_notes", L),
    tasksHeading: t("tasks", L),
    colTask: t("task_name", L),
    colType: t("report_col_type", L),
    colStatus: t("report_col_status", L),
    colSchedule: t("report_col_schedule", L),
    colLastDone: t("last_performed", L),
    colNextDue: t("next_due", L),
    colCost: t("cost", L),
    colTimes: t("report_times_done", L),
    totalCost: t("report_total_cost", L),
    scheduleLabel: (task) => formatRecurrence(task, L),
    none: "—",
    statusLabel: (s: string) => t(s, L),
    typeLabel: (ty: string) => t(ty, L),
  };
  const html = buildObjectReportHtml(
    resp.object, resp.tasks, labels,
    (iso) => (iso ? formatDate(iso, L) : ""),
    (amount) => formatCost(amount, host._currencySymbol, L),
    new Date().toISOString(),
  );
  openHtmlInNewTab(html, null, L, host.hass);
}

// v2.21: printable one-pager for a task — details, checklist tick boxes,
// QR pair, and (when a linked PDF manual has a page hint for this task) a
// link to the server-cut manual excerpt. Opens in a new tab for printing.
export async function printTaskWorksheet(host: PrintHost, entryId: string, taskId: string): Promise<void> {
  const obj = host._getObject(entryId);
  const task = obj?.tasks.find((tk) => tk.id === taskId);
  if (!obj || !task) return;
  // The tab opens NOW, in the click's synchronous part — after the QR /
  // documents awaits below a window.open is no gesture any more and
  // popup blockers swallowed the sheet (bug audit 2026-09-26 #2).
  const tab = preopenTab();
  let shown = false;
  host._actionLoading = true;
  try {
    const qrBase: Record<string, unknown> = {
      type: "maintenance_supporter/qr/generate",
      entry_id: entryId, task_id: taskId, url_mode: "server",
    };
    const [qrView, qrComplete] = await Promise.all([
      host.hass.connection.sendMessagePromise<{ svg_data_uri?: string }>({ ...qrBase, action: "view" }).catch(() => null),
      host.hass.connection.sendMessagePromise<{ svg_data_uri?: string }>({ ...qrBase, action: "complete" }).catch(() => null),
    ]);

    // Manual excerpt: first linked PDF with a page hint for this task.
    let excerpt: WorksheetExcerpt | null = null;
    try {
      const docs = await host.hass.connection.sendMessagePromise<{
        documents: Array<{ id: string; kind: string; mime?: string; title?: string;
          filename?: string; task_ids?: string[]; task_pages?: Record<string, number> }>;
      }>({ type: "maintenance_supporter/documents/list", entry_id: entryId });
      const manual = (docs.documents || []).find(
        (d) => d.kind === "file" && d.mime === "application/pdf"
          && (d.task_ids || []).includes(taskId) && d.task_pages?.[taskId],
      );
      if (manual) {
        const start = manual.task_pages![taskId];
        const count = 4;
        const signed = {
          path: await signApiPath(
            host.hass,
            `/api/maintenance_supporter/document/${manual.id}/excerpt?start=${start}&count=${count}`,
            3600,
          ),
        };
        excerpt = {
          title: docDisplayName(manual) || "Manual",
          startPage: start, endPage: start + count - 1,
          // Absolute URL: the sheet lives on a blob: page, where a
          // relative /api/... href cannot resolve (caught live).
          url: new URL(signed.path, window.location.origin).toString(),
          vendorBase: new URL("/maintenance_supporter_vendor", window.location.origin).toString(),
        };
      }
    } catch { /* worksheet works without the excerpt */ }

    const L = host._lang;
    const labels: WorksheetLabels = {
      title: t("worksheet", L),
      object: t("object", L),
      type: t("maintenance_type", L),
      interval: scheduleFact(task, L).label,
      nextDue: t("next_due", L),
      lastDone: t("last_performed", L),
      priority: t("priority", L),
      phase: t("phase_current", L),
      checklist: t("checklist", L),
      notes: t("notes_label", L),
      scanView: t("worksheet_scan_view", L),
      scanComplete: t("worksheet_scan_complete", L),
      manualExcerpt: t("worksheet_manual_excerpt", L),
      pages: t("worksheet_pages", L),
      excerptApart: t("worksheet_excerpt_apart", L),
      printedOn: t("worksheet_printed", L),
      never: t("worksheet_never", L),
      typeLabel: (ty: string) => t(ty, L),
      statusLabel: (st: string) => t(st, L),
      priorityLabel: (p: string) => t(`priority_${p}`, L),
      parts: t("consumes_parts_label", L),
    };
    // Required parts as checkable lines: qty × name (owner) (stock unit) —
    // location. A pool owned by another object (#111) names that object, and
    // a link that resolves to nothing prints "Unknown part" rather than the
    // blank line the old own-parts-only lookup produced.
    // For a task with a cycle, those of the step that is due (K5).
    const partsLines = (effectivePhase(task)?.consumesParts ?? task.consumes_parts ?? []).map((link) =>
      describePartLink(link, obj.entry_id, host._objects, L),
    );
    const sheet = (pages: WorksheetExcerpt | null) => buildTaskWorksheetHtml(
      task, obj.object.name, labels,
      (iso) => formatDate(iso, L),
      (tk) => scheduleFact(tk, L).value,
      qrView?.svg_data_uri || null,
      qrComplete?.svg_data_uri || null,
      pages,
      new Date().toISOString(),
      partsLines,
      taskRef(obj.object, task),
    );
    // Without a tab the sheet comes back from the server, where it may run no
    // script: the manual's pages were missing there without a word.
    openHtmlInNewTab(sheet(excerpt), tab, L, host.hass, () => sheet(excerpt && { ...excerpt, vendorBase: undefined }));
    shown = true;
  } finally {
    if (!shown) tab?.close();
    host._actionLoading = false;
  }
}
