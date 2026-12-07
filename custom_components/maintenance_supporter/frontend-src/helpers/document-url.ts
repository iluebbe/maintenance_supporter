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
 * a browser may block every popup): the page said nothing and the print
 * button seemed dead. It says so now and answers false (review 2026-12-06,
 * L7f). The link `openSignedDocument` offers there is no way out for these
 * pages: the app hands a link's address to the browser, and a blob address
 * means nothing outside the page that made it. */
export function openHtmlInNewTab(html: string, tab: Window | null = null, lang?: string): boolean {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const shown = tab && !tab.closed ? tab : window.open(url, "_blank");
  if (!shown) {
    URL.revokeObjectURL(url);
    sayNoPrintTab(lang);
    return false;
  }
  if (shown === tab) tab.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

/** Say that the page to print got no tab, in Home Assistant's own toast:
 *  every page these printables are opened from shows it. */
function sayNoPrintTab(lang?: string): void {
  const root = document.querySelector<HTMLElement & { hass?: HomeAssistant }>("home-assistant");
  haToast(root ?? window, t("print_no_tab", lang || langOf(root?.hass)));
}

/** Open the blank tab a later `openHtmlInNewTab(html, tab)` fills — call it
 *  BEFORE the first await of a click handler; close it (`tab?.close()`)
 *  when nothing is shown after all. Null when the browser refused. */
export function preopenTab(): Window | null {
  return window.open("about:blank", "_blank");
}
