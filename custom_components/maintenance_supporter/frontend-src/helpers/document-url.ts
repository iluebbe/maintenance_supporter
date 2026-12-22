/** Signed URLs for the document API — one implementation of the
 * `auth/sign_path` dance that was hand-copied across seven call sites
 * (documents section, task documents, storage card, history photo,
 * settings archive export), with the popup/fragment handling drifting
 * between them.
 *
 * A plain <img>/<a> can't send the auth header, so every document fetch
 * mints a short-lived signed path first (Companion-WebView-safe).
 */

import type { HomeAssistant } from "../types";
import { langOf, t } from "../styles";
import { offerDocumentLink } from "./document-link";
import { downloadUrl } from "./download";
import { escapeHtml } from "./html-escape";
import { haToast } from "./toast";

/** How long a signed document path lives, in seconds. */
const SIGNED_SECONDS = 300;

/** Mint a short-lived signed path for an API route. */
export async function signApiPath(hass: HomeAssistant, path: string, expires = 300): Promise<string> {
  const signed = await hass.connection.sendMessagePromise<{ path: string }>({
    type: "auth/sign_path",
    path,
    expires,
  });
  return signed.path;
}

/** Signed path for one document blob. */
export async function signDocumentPath(hass: HomeAssistant, docId: string, expires = 300): Promise<string> {
  return signApiPath(hass, `/api/maintenance_supporter/document/${docId}`, expires);
}

/** Open a signed document in a new tab.
 *
 * The blank tab opens FIRST (popup blockers only allow window.open inside the
 * click's synchronous part), then navigates once the signature arrives — as an
 * ABSOLUTE URL, because a fragment on a root-relative path won't resolve
 * against the popup's about:blank base. On failure the tab is closed and the
 * error re-thrown for the caller's error display.
 *
 * No tab at all (#299: Home Assistant's iOS and macOS apps give a page no
 * window, a browser may block every popup): the address is offered as a link
 * to use, for as long as its signature holds. The eye did nothing there.
 */
export async function openSignedDocument(hass: HomeAssistant, docId: string, fragment = ""): Promise<void> {
  const win = window.open("about:blank", "_blank");
  try {
    const path = await signDocumentPath(hass, docId, SIGNED_SECONDS);
    const url = new URL(path + fragment, window.location.origin).href;
    if (win) win.location.href = url;
    else offerDocumentLink(url, langOf(hass), (SIGNED_SECONDS - 20) * 1000);
  } catch (e) {
    if (win) win.close();
    throw e;
  }
}

/** Download a signed document via the Companion-safe anchor helper. */
export async function downloadSignedDocument(hass: HomeAssistant, docId: string, filename: string): Promise<void> {
  downloadUrl(await signDocumentPath(hass, docId, 30), filename);
}

/** Open a generated HTML page (report / worksheet) in a new tab via a blob
 * URL. One home for the open + deferred-revoke recipe the panel carried
 * twice (drift audit 2026-08); the 60 s revoke delay gives slow tabs time
 * to load before the blob disappears.
 *
 * A page that needs WS round trips first (worksheet, service booklet) passes
 * the tab `preopenTab()` opened inside the click's synchronous part — a
 * window.open after an await is no longer a user gesture and popup
 * blockers (Safari, Firefox strict) swallowed it (bug audit 2026-09-26 #2).
 * Without a usable tab it opens one itself, as before.
 *
 * No tab at all (Home Assistant's iOS and macOS apps give a page no window,
 * a browser may block every popup): the answer is false. A blob address is
 * no way out there: the app hands a link's address to the browser, and a
 * blob address means nothing outside the page that made it. With `hass` the
 * page is left with the server and offered as a link (`offerPrintLink`);
 * without it, or when that fails, a toast says that the page needs a tab
 * (review 2026-12-06, L7f). `withoutScript`: the page for that way, where
 * it differs (it runs no script there). */
export function openHtmlInNewTab(
  html: string, tab: Window | null = null, lang?: string, hass?: HomeAssistant, withoutScript?: () => string,
): boolean {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const shown = tab && !tab.closed ? tab : window.open(url, "_blank");
  if (!shown) {
    URL.revokeObjectURL(url);
    if (hass) void offerPrintLink(hass, withoutScript?.() ?? html, lang || langOf(hass));
    else sayNoPrintTab(lang);
    return false;
  }
  if (shown === tab) tab.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

/** The largest page the server keeps for printing, as it is sent and kept
 *  (packed where the browser can pack), and unpacked: the TS twins of
 *  helpers/print_pages.py MAX_PAGE_BYTES and MAX_PAGE_UNPACKED_BYTES
 *  (tests/test_print_pages.py). A larger one is not sent: a WebSocket
 *  message past four megabytes ends the connection. */
export const PRINT_PAGE_MAX_BYTES = 2 * 1024 * 1024;
export const PRINT_PAGE_MAX_UNPACKED_BYTES = 16 * 1024 * 1024;

/** `page` packed (gzip), or null where the browser cannot pack (Safari
 *  before 16.4) or packing fails. A sheet of QR codes is the reason: a code
 *  is 29 kB of drawing, a household's two hundred are six megabytes, and
 *  they pack to a tenth. */
async function gzipped(page: Blob): Promise<Uint8Array | null> {
  const Packer = (globalThis as { CompressionStream?: new (format: string) => unknown }).CompressionStream;
  if (typeof Packer !== "function" || typeof page.stream !== "function") return null;
  try {
    const packed = page.stream().pipeThrough(new Packer("gzip") as ReadableWritablePair<Uint8Array, Uint8Array>);
    return new Uint8Array(await new Response(packed).arrayBuffer());
  } catch {
    return null;
  }
}

/** Bytes as base64, in pieces: `String.fromCharCode(...bytes)` of a
 *  megabyte is more arguments than a call takes. */
function base64Of(bytes: Uint8Array): string {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  }
  return btoa(text);
}

class PageTooLarge extends Error {}

/** A page to print with a line on how to print it, above everything else and
 *  not printed. The page the server gives back runs no script (it has no
 *  right at all under Home Assistant's address), so the print dialog does
 *  not open by itself there. */
export function withPrintHint(html: string, lang: string): string {
  const hint =
    `<div class="ms-print-hint" style="margin:0 0 12px;padding:10px 14px;border-radius:8px;background:#eef4fb;color:#1a1a1a;` +
    `font:14px/1.4 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;text-align:left">${escapeHtml(t("print_page_hint", lang))}</div>` +
    `<style>@media print{.ms-print-hint{display:none!important}}</style>`;
  const body = /<body[^>]*>/i.exec(html);
  if (!body) return hint + html;
  const at = body.index + body[0].length;
  return html.slice(0, at) + hint + html.slice(at);
}

/** Leave a page to print with the server and offer its address as a link
 *  (helpers/print_pages.py, views.py PrintPageView).
 *
 *  For where no tab opens: Home Assistant's iOS and macOS apps hand the
 *  address of a new page to the browser, and a page that exists only in the
 *  panel's memory has none (#299). The server keeps it for a few minutes and
 *  gives it back under a signed address, to the one who left it only.
 *
 *  True when the link is on screen. Otherwise the toast says why not: the
 *  page is too large (fewer items help), or it needs a tab as before (the
 *  server is older than the panel, the connection is gone). `say: false`
 *  leaves that to a caller with a place of its own for it. */
export async function offerPrintLink(hass: HomeAssistant, html: string, lang: string, say = true): Promise<boolean> {
  try {
    const page = withPrintHint(html, lang);
    const plain = new Blob([page]);
    if (plain.size > PRINT_PAGE_MAX_UNPACKED_BYTES) throw new PageTooLarge();
    const packed = await gzipped(plain);
    if ((packed ? packed.byteLength : plain.size) > PRINT_PAGE_MAX_BYTES) throw new PageTooLarge();
    const kept = await hass.connection.sendMessagePromise<{ page_id?: unknown; expires_in?: unknown }>({
      type: "maintenance_supporter/print/stash",
      ...(packed ? { gzip: base64Of(packed) } : { html: page }),
    });
    // An answer that names no page is no page: a link to nothing is worse
    // than the toast.
    if (typeof kept?.page_id !== "string" || !kept.page_id) throw new Error("no page");
    const seconds = typeof kept.expires_in === "number" && kept.expires_in > 30 ? kept.expires_in : SIGNED_SECONDS;
    const path = await signApiPath(hass, `/api/maintenance_supporter/print/${encodeURIComponent(kept.page_id)}`, seconds);
    if (typeof path !== "string" || !path) throw new Error("no signature");
    offerDocumentLink(new URL(path, window.location.origin).href, lang, (seconds - 20) * 1000, "print_open_no_tab");
    return true;
  } catch (err) {
    // Too large is its own sentence: another browser would not help, fewer
    // items do.
    const tooLarge = err instanceof PageTooLarge || (err as { code?: unknown } | null)?.code === "page_too_large";
    if (say) sayNoPrintTab(lang, tooLarge ? "print_page_too_large" : "print_no_tab");
    return false;
  }
}

/** Say that the page to print got no tab, in Home Assistant's own toast:
 *  every page these printables are opened from shows it. */
function sayNoPrintTab(lang?: string, textKey = "print_no_tab"): void {
  const root = document.querySelector<HTMLElement & { hass?: HomeAssistant }>("home-assistant");
  haToast(root ?? window, t(textKey, lang || langOf(root?.hass)));
}

/** Open the blank tab a later `openHtmlInNewTab(html, tab)` fills — call it
 *  BEFORE the first await of a click handler; close it (`tab?.close()`)
 *  when nothing is shown after all. Null when the browser refused. */
export function preopenTab(): Window | null {
  return window.open("about:blank", "_blank");
}
