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
 *  px in the complete dialog and the settings, live on 2026.11).
 *
 *  Every box goes through here (walkthrough 2026-12-12: half of them were
 *  the browser's own); a box without a label of its own (`label` nothing: a
 *  row's tick) takes a `title`. The round chips with a hidden or tinted box
 *  (the card editor's status filter, the QR print's actions) are chips. */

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
  /** What the box stands for, where several share one handler. */
  value?: string;
  /** Its tooltip, and its name where the label is nothing. */
  title?: string;
  /** Plain markup: the box after the text. */
  boxAfter?: boolean;
}

export function checkField(o: CheckFieldOptions, label: unknown): TemplateResult {
  const bare = label === nothing;
  const name = bare ? o.title ?? nothing : nothing;
  if (haHas("ha-checkbox")) {
    const ha = html`<ha-checkbox class=${bare ? `bare-box ${o.inputCls ?? ""}` : o.inputCls ?? nothing} value=${o.value ?? nothing} title=${o.title ?? nothing} aria-label=${name}
      .checked=${o.checked} .disabled=${!!o.disabled} @change=${o.onChange}>${label}</ha-checkbox>`;
    return o.cls ? html`<span class=${o.cls}>${ha}</span>` : ha;
  }
  const box = html`<input type="checkbox" class=${o.inputCls ?? nothing} value=${o.value ?? nothing} title=${o.title ?? nothing} aria-label=${name}
    .checked=${o.checked} ?disabled=${!!o.disabled} @change=${o.onChange} />`;
  if (bare) return o.cls ? html`<span class=${o.cls}>${box}</span>` : box;
  return o.boxAfter
    ? html`<label class=${o.cls ?? nothing}>${label}${box}</label>`
    : html`<label class=${o.cls ?? nothing}>${box}${label}</label>`;
}
