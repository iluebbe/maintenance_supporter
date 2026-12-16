/** Task dialog: one row of the "consumes parts" picker. */

import { html, nothing } from "lit";
import { checkField } from "../helpers/check-field";
import { partLinkKey } from "../helpers/shared-parts";
import { typed } from "../helpers/typed-value";
import { t, unitLabel } from "../styles";
import type { TaskPartLink } from "../types";
import type { HostOf } from "./host";
import { CONSUMES_QTY_RANGE } from "./vocab";

/** What this module reads and sets of the dialog. */
export type PartsPickerHost = HostOf<
  | "_consumesParts" | "_consumesQtyText" | "_lang"
>;

/** One "consumes parts" checkbox + quantity.
 *
 *  `ownerEntryId` is undefined for the object's own parts and set for a pool
 *  owned by another object (#111) — that argument is the ONLY difference
 *  between the two lists, which is why they share this renderer. */
export function renderConsumesRow(
  host: PartsPickerHost,
  part: { id: string; name: string; unit?: string },
  ownerEntryId?: string,
) {
  const key = partLinkKey({ part_id: part.id, entry_id: ownerEntryId });
  const link = host._consumesParts[key];
  const base: TaskPartLink = ownerEntryId
    ? { part_id: part.id, quantity: 1, entry_id: ownerEntryId }
    : { part_id: part.id, quantity: 1 };
  return html`
    <div class="consumes-row">
      ${checkField({ cls: "consumes-check", checked: link !== undefined, onChange: (e: Event) => {
            const next = { ...host._consumesParts };
            if ((e.target as HTMLInputElement).checked) next[key] = next[key] || base;
            else {
              delete next[key];
              const text = { ...host._consumesQtyText };
              delete text[key];
              host._consumesQtyText = text;
            }
            host._consumesParts = next;
          } }, html`<span>${part.name}${part.unit ? ` (${unitLabel(part.unit, host._lang)})` : ""}</span>`)}
      ${link !== undefined
        ? html`<input
            class="consumes-qty"
            aria-label=${`${part.name}: ${t("quantity", host._lang)}`}
            type="number"
            min=${CONSUMES_QTY_RANGE[0]}
            max=${CONSUMES_QTY_RANGE[1]}
            step="0.01"
            .value=${typed(host._consumesQtyText[key] ?? String(link.quantity))}
            @input=${(e: Event) => {
              // Keep the text as typed; a valid number also updates the
              // link, an empty / partial one is judged on save.
              const raw = (e.target as HTMLInputElement).value;
              host._consumesQtyText = { ...host._consumesQtyText, [key]: raw };
              const v = parseFloat(raw.replace(",", "."));
              if (Number.isFinite(v) && v >= CONSUMES_QTY_RANGE[0]) {
                host._consumesParts = { ...host._consumesParts, [key]: { ...base, quantity: v } };
              }
            }}
          />`
        : nothing}
    </div>
  `;
}
