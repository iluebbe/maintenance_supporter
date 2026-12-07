/** `.value=${typed(state)}`: the value binding of a field the user types into.
 *
 *  A number field reports "" while it holds "-" or ".", and "12" while it
 *  shows "12.". A plain `.value=${state}` binding writes that report back as
 *  soon as it differs from what Lit wrote last, which takes the sign or the
 *  separator away under the user's hands: ".5" was booked as 5, and "12.5",
 *  Backspace, "7" as 712 (bug review 2026-12-05, U10-2).
 *
 *  This binding writes only when the state changed AND the field does not
 *  report it already. Typing never writes; a value set from outside still
 *  arrives. Unlike `live()` it leaves a half-typed field alone while the
 *  state stands still (a field stored on `change` in a view that re-renders
 *  on every `hass` assignment). */

import { noChange } from "lit";
import { Directive, directive, PartType, type PartInfo, type PropertyPart } from "lit/directive.js";
import { setCommittedValue } from "lit/directive-helpers.js";

const NEVER = Symbol("never bound");

class TypedValue extends Directive {
  private _last: unknown = NEVER;

  constructor(info: PartInfo) {
    super(info);
    if (info.type !== PartType.PROPERTY || info.name !== "value") {
      throw new Error("typed() binds the value property: .value=${typed(x)}");
    }
  }

  render(value: string | number | null | undefined): unknown {
    return value;
  }

  override update(part: PropertyPart, [value]: [string | number | null | undefined]): unknown {
    if (value === this._last) return noChange;
    this._last = value;
    const text = value == null ? "" : String(value);
    if ((part.element as HTMLInputElement).value === text) return noChange;
    // Lit skips a value equal to the one it wrote last; the field may hold
    // something else by now, so that memory is dropped.
    setCommittedValue(part);
    return text;
  }
}

export const typed = directive(TypedValue);
