/** A checkbox with its label: Home Assistant's ha-checkbox, which takes the
 *  label as its content and has `.checked` itself (fires `change`; probed
 *  on 2026.7.2 … 2026.11). Where HA has not registered it (helpers/ha-has):
 *  a plain `<label><input type="checkbox">…</label>`, box before or after
 *  the text. `onChange` reads `e.target.checked` in both.
 *
 *  The class stays on a `<span>` around the ha-checkbox, not on the
 *  ha-checkbox itself: the places style it as the old label (`display: flex`,
 *  `flex: 1`, `justify-content: space-between`), and on the ha-checkbox host
 *  that layout pushed box and text towards the middle of the row (195 to 400
 *  px in the complete dialog and the settings, live on 2026.11). */

import { html, nothing, type TemplateResult } from "lit";
import { haHas } from "./ha-has";

export interface CheckFieldOptions {
  /** The label's class. */
  cls?: string;
  /** The plain input's own class. */
  inputCls?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (e: Event) => void;
  /** Plain markup: the box after the text. */
  boxAfter?: boolean;
}

export function checkField(o: CheckFieldOptions, label: unknown): TemplateResult {
  if (haHas("ha-checkbox")) {
    const ha = html`<ha-checkbox .checked=${o.checked} .disabled=${!!o.disabled} @change=${o.onChange}>${label}</ha-checkbox>`;
    return o.cls ? html`<span class=${o.cls}>${ha}</span>` : ha;
  }
  const box = html`<input type="checkbox" class=${o.inputCls ?? nothing} .checked=${o.checked} ?disabled=${!!o.disabled} @change=${o.onChange} />`;
  return o.boxAfter
    ? html`<label class=${o.cls ?? nothing}>${label}${box}</label>`
    : html`<label class=${o.cls ?? nothing}>${box}${label}</label>`;
}
