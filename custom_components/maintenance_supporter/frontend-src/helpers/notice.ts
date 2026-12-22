/** A message in a form or dialog — an error, a warning: Home Assistant's
 *  ha-alert (icon, colour and shape of HA's own messages), or, where HA has
 *  not registered it (helpers/ha-has), our `.error` box. The alert carries
 *  its own class, so a surface's `.error` styles do not frame it twice. */

import { html, type TemplateResult } from "lit";
import { haHas } from "./ha-has";

export function notice(kind: "error" | "warning", content: unknown): TemplateResult {
  if (haHas("ha-alert")) {
    return html`<ha-alert alert-type=${kind} class="notice notice-${kind}">${content}</ha-alert>`;
  }
  return html`<div class=${kind === "warning" ? "error warning" : "error"}>${content}</div>`;
}

/** Bring the message at the top of a dialog into view. On a phone Save is a
 *  screen below it, and a refused save changed nothing the user could see. */
export function revealNotice(root: ParentNode | null | undefined): void {
  root?.querySelector(".content > .notice, .content > .error")?.scrollIntoView?.({ block: "nearest" });
}
