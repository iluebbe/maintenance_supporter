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
