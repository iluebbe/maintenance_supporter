/** The link a person uses where code cannot open a new tab (#299).
 *
 * `openSignedDocument` opens a blank tab inside the click and fills it once
 * the signature has arrived. Home Assistant's iOS and macOS apps never give a
 * page a window: they hand the address of a new one to the browser, and the
 * blank tab has none. The eye on a document did nothing at all there, without
 * an error. Opening the signed address after the wait is no way out either,
 * a WebView lets a script open a window only inside a tap.
 *
 * A link the person uses is a navigation every WebView and popup blocker lets
 * through. So the signed address is offered as one: a small bar above
 * everything else, gone when it is used or closed and when the signature runs
 * out. Built by hand and styled inline: it lives beside Home Assistant's own
 * dialogs, outside any of our shadow roots (the mount of helpers/confirm).
 */

import { t } from "../styles";

const MARK = "data-ms-document-link";

function host(): ShadowRoot | HTMLElement {
  return document.querySelector("home-assistant")?.shadowRoot ?? document.body;
}

/** The bar that is on screen, if any. */
export function documentLinkBar(): HTMLElement | null {
  return host().querySelector<HTMLElement>(`[${MARK}]`);
}

/** Offer `url` as a link; it is taken away after `ttlMs` (the life of the
 *  signature) at the latest. One bar: a second document replaces the first.
 *  `textKey`: what the bar says (a page to print says where to print it). */
export function offerDocumentLink(url: string, lang: string, ttlMs: number, textKey = "doc_open_no_tab"): HTMLElement {
  documentLinkBar()?.remove();

  const bar = document.createElement("div");
  bar.setAttribute(MARK, "");
  bar.setAttribute("popover", "manual");
  bar.setAttribute("role", "dialog");
  const open = t("doc_open", lang);
  const text = t(textKey, lang).replace("{open}", open);
  bar.setAttribute("aria-label", text);
  // Inline, and every box value of the browser's popover sheet named: the
  // bar shows as a fixed layer too where popovers are missing.
  bar.style.cssText = [
    "position: fixed",
    "inset: auto 16px calc(16px + env(safe-area-inset-bottom, 0px)) 16px",
    "z-index: 2147483000",
    "box-sizing: border-box",
    "width: auto",
    "height: auto",
    "max-width: 460px",
    "margin: 0 auto",
    "display: flex",
    "align-items: center",
    "gap: 12px",
    "padding: 10px 8px 10px 16px",
    "overflow: visible",
    "border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12))",
    "border-radius: 12px",
    "background: var(--card-background-color, #fff)",
    "color: var(--primary-text-color, #212121)",
    "box-shadow: 0 6px 24px rgba(0, 0, 0, 0.28)",
    "font: 14px/1.4 var(--ha-font-family-body, Roboto, system-ui, sans-serif)",
  ].join("; ");

  const label = document.createElement("span");
  label.textContent = text;
  label.style.cssText = "flex: 1 1 auto; min-width: 0";

  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = open;
  link.style.cssText = [
    "flex: none",
    "display: inline-flex",
    "align-items: center",
    "min-height: 36px",
    "padding: 0 16px",
    "border-radius: 18px",
    "background: var(--primary-color, #03a9f4)",
    "color: var(--text-primary-color, #fff)",
    "font-weight: 500",
    "text-decoration: none",
  ].join("; ");

  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "✕";
  close.setAttribute("aria-label", t("doc_close", lang));
  close.style.cssText = [
    "flex: none",
    "width: 36px",
    "height: 36px",
    "border: 0",
    "border-radius: 50%",
    "background: none",
    "color: var(--secondary-text-color, #727272)",
    "font: inherit",
    "cursor: pointer",
  ].join("; ");

  const timer = setTimeout(() => bar.remove(), ttlMs);
  const dismiss = () => {
    clearTimeout(timer);
    bar.remove();
  };
  // After the navigation has begun: a link taken out of the page inside its
  // own click is a navigation that never starts.
  link.addEventListener("click", () => setTimeout(dismiss, 0));
  close.addEventListener("click", dismiss);
  bar.addEventListener("keydown", (e) => {
    if (e.key === "Escape") dismiss();
  });

  bar.append(label, link, close);
  host().appendChild(bar);
  try {
    bar.showPopover?.();
  } catch {
    // no popovers here: the fixed layer it is styled as
  }
  link.focus({ preventScroll: true });
  return bar;
}
