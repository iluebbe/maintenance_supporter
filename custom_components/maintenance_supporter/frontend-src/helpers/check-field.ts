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
  /** May answer with a promise: resolving to false, the change was refused
   *  and the box goes back (`snapBack`). */
  onChange: (e: Event) => unknown;
  /** What the box stands for, where several share one handler. */
  value?: string;
  /** Its tooltip, and its name where the label is nothing. */
  title?: string;
  /** Plain markup: the box after the text. */
  boxAfter?: boolean;
}

/** A refused change shows the old state again. The browser flips a box or a
 *  switch before the server is asked; with the state unchanged Lit writes
 *  nothing, and it stayed flipped (bug audit 2026-12-22). Not `live()`: a
 *  redraw while the answer is out would flip it back and forth. */
export function snapBack(e: Event, onChange: (e: Event) => unknown): void {
  const box = (e.currentTarget ?? e.target) as HTMLInputElement;
  const asked = box.checked;
  const answer = onChange(e);
  // Only a promise is an answer: `() => (this.x = box.checked)` gives false too.
  if (!(answer instanceof Promise)) return;
  void answer.then((ok) => {
    if (ok === false && box.checked === asked) box.checked = !asked;
  });
}

export function checkField(o: CheckFieldOptions, label: unknown): TemplateResult {
  // Lit calls a handler on its component, and some handlers are plain methods.
  const onChange = function (this: unknown, e: Event) { snapBack(e, (ev) => o.onChange.call(this, ev)); };
  const bare = label === nothing;
  const name = bare ? o.title ?? nothing : nothing;
  if (haHas("ha-checkbox")) {
    const ha = html`<ha-checkbox class=${bare ? `bare-box ${o.inputCls ?? ""}` : o.inputCls ?? nothing} value=${o.value ?? nothing} title=${o.title ?? nothing} aria-label=${name}
      .checked=${o.checked} .disabled=${!!o.disabled} @change=${onChange}>${label}</ha-checkbox>`;
    return o.cls ? html`<span class=${o.cls}>${ha}</span>` : ha;
  }
  const box = html`<input type="checkbox" class=${o.inputCls ?? nothing} value=${o.value ?? nothing} title=${o.title ?? nothing} aria-label=${name}
    .checked=${o.checked} ?disabled=${!!o.disabled} @change=${onChange} />`;
  if (bare) return o.cls ? html`<span class=${o.cls}>${box}</span>` : box;
  return o.boxAfter
    ? html`<label class=${o.cls ?? nothing}>${label}${box}</label>`
    : html`<label class=${o.cls ?? nothing}>${box}${label}</label>`;
}
