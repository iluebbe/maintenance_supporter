/** Which importer a pasted export belongs to (Settings → Import).
 *
 * A CSV export is recognised by an ``object_name`` cell in its header line,
 * wherever the column sits. The check used to be ``startsWith("object_name")``,
 * and since 2.100.0 the export's first column is ``object_entry_id``: the
 * panel sent its own CSV export to the JSON/YAML importer, which refused it.
 * A UTF-8 byte-order mark (a spreadsheet's "CSV UTF-8" save) and quoted
 * header cells are tolerated; JSON (`{`/`[`) and YAML (`version: …`) never
 * have a bare ``object_name`` cell in their first line.
 *
 * A spreadsheet set to a comma-decimal language saves with semicolons. The
 * importer reads those (helpers/csv_handler.py), but the header was split
 * on commas only here, so such a file never reached it: it went to the
 * JSON/YAML importer, which refused it (bug audit 2026-11-14, I9-2). The
 * delimiter is picked by the importer's own rule.
 */
export type ImportSkipKind = "exists" | "invalid" | "error";

/** The objects of one reason an import left out. */
export interface ImportSkipped {
  kind: ImportSkipKind;
  names: string[];
  /** How many more than ``names`` shows. */
  more: number;
}

/** The importer's reasons that mean "this entry of the file is not usable". */
const INVALID_REASONS = new Set(["missing name", "not an object", "invalid object data", "malformed data"]);
const SKIP_ORDER: ImportSkipKind[] = ["exists", "invalid", "error"];
/** A whole backup sent twice would name every object. */
export const IMPORT_SKIPPED_SHOWN = 15;

/** The objects an import left out, grouped by why (D#309).
 *
 * Both importers answer with ``errors: [{name, reason}]`` beside ``created``,
 * and the page showed the count alone: a file whose object exists already
 * got "0 objects imported successfully" and nothing else. ``already_configured``
 * is the config flow's abort for a name that is taken; anything the page does
 * not know reads as an unexpected error, which points at the log.
 */
export function importSkipped(errors: unknown): ImportSkipped[] {
  const names: Record<ImportSkipKind, string[]> = { exists: [], invalid: [], error: [] };
  for (const item of Array.isArray(errors) ? errors : []) {
    if (!item || typeof item !== "object") continue;
    const { name, reason } = item as { name?: unknown; reason?: unknown };
    const kind: ImportSkipKind =
      reason === "already_configured" ? "exists" : INVALID_REASONS.has(String(reason)) ? "invalid" : "error";
    names[kind].push(typeof name === "string" && name.trim() ? name.trim() : "?");
  }
  return SKIP_ORDER.filter((kind) => names[kind].length).map((kind) => ({
    kind,
    names: names[kind].slice(0, IMPORT_SKIPPED_SHOWN),
    more: Math.max(0, names[kind].length - IMPORT_SKIPPED_SHOWN),
  }));
}

export function isCsvExport(content: string): boolean {
  const header = content.replace(/^\uFEFF/, "").trimStart().split(/\r?\n/, 1)[0] ?? "";
  const count = (ch: string) => header.split(ch).length - 1;
  const delimiter = count(";") > count(",") ? ";" : ",";
  return header
    .split(delimiter)
    .some((cell) => cell.trim().replace(/^"(.*)"$/, "$1") === "object_name");
}
