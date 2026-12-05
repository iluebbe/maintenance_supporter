/** Expiry dates of a part's stock (discussion #292).
 *
 * "Maybe I bought a part that has an expiration date. You could have two
 * identical parts with different expiration dates."
 *
 * The stock stays one number. Beside it the server keeps the part of it
 * that has a date (`batches`, the earliest first); what is left has none.
 * A purchase dates what it brings in: the date on the package, or the day
 * it was bought plus the part's shelf life. Use takes what expires first,
 * and the morning after its date a batch leaves the stock.
 *
 * Twin of `helpers/parts.py` (batch_expiry, usable_on); the warning days
 * are pinned by tests/test_frontend_const_parity.py.
 */

import { html, css, nothing, type TemplateResult } from "lit";
import { formatDate, formatQty, t } from "../styles";
import { addDaysIso, daysBetweenIso, haToday } from "./ha-time";

/** helpers/parts.py PART_EXPIRY_WARNING_DAYS. */
export const PART_EXPIRY_WARNING_DAYS = 14;

export interface PartBatch {
  quantity: number;
  /** The last good day, YYYY-MM-DD. */
  expires: string;
  warned?: boolean;
}

export type ExpiryState = "ok" | "soon" | "expired";

/** How a date stands today: good, within the warning days, or past. The
 *  date itself is the last good day, as on a package. */
export function expiryState(expires: string, today: string = haToday()): ExpiryState {
  const days = daysBetweenIso(today, expires);
  return days < 0 ? "expired" : days <= PART_EXPIRY_WARNING_DAYS ? "soon" : "ok";
}

/** The batches, the earliest first (the server sorts them; a hand-made
 *  payload may not). */
export function sortedBatches(batches: readonly PartBatch[] | null | undefined): PartBatch[] {
  return [...(batches ?? [])]
    .filter((b) => b && typeof b.expires === "string" && typeof b.quantity === "number" && b.quantity > 0)
    .sort((a, b) => a.expires.localeCompare(b.expires));
}

/** When a purchase of `boughtOn` expires by the part's shelf life; "" for a
 *  part that has none. */
export function expiryFromShelfLife(boughtOn: string, shelfLifeDays: number | null | undefined): string {
  return typeof shelfLifeDays === "number" && shelfLifeDays > 0 && boughtOn ? addDaysIso(boughtOn, Math.floor(shelfLifeDays)) : "";
}

/** What of the stock is still good on `day` (a task's due date); null for
 *  a part that is not counted. */
export function usableOn(stock: number | null | undefined, batches: readonly PartBatch[] | null | undefined, day: string): number | null {
  if (typeof stock !== "number") return null;
  const gone = sortedBatches(batches).filter((b) => b.expires < day).reduce((sum, b) => sum + b.quantity, 0);
  return Math.max(0, Math.round((stock - gone) * 100) / 100);
}

/** "2 pcs until Mar 1, 2027", one line per batch: the chip's tooltip. */
export function batchLines(batches: readonly PartBatch[] | null | undefined, unit: string | null | undefined, lang: string, today: string = haToday()): string[] {
  return sortedBatches(batches).map((b) =>
    t(expiryState(b.expires, today) === "expired" ? "part_expired_on" : "part_expires_until", lang)
      .replace("{qty}", formatQty(b.quantity, unit ?? undefined, lang))
      .replace("{date}", formatDate(b.expires, lang)),
  );
}

/** The earliest date of a part's stock as a small chip, coloured when it
 *  is within the warning days or past; every batch in its tooltip. */
export function renderExpiryChip(batches: readonly PartBatch[] | null | undefined, unit: string | null | undefined, lang: string, today: string = haToday()): TemplateResult | typeof nothing {
  const sorted = sortedBatches(batches);
  if (!sorted.length) return nothing;
  const first = sorted[0];
  const state = expiryState(first.expires, today);
  return html`<span class="expiry-chip ${state}" title=${batchLines(sorted, unit, lang, today).join("\n")}>
    <ha-icon icon=${state === "expired" ? "mdi:timer-sand-complete" : "mdi:timer-sand"}></ha-icon>${formatDate(first.expires, lang)}${sorted.length > 1
      ? html`<span class="expiry-more">+${sorted.length - 1}</span>`
      : nothing}
  </span>`;
}

export const expiryChipStyles = css`
  .expiry-chip {
    display: inline-flex; align-items: center; gap: 2px;
    margin-left: 6px; padding: 1px 6px; border-radius: 10px;
    font-size: 12px; font-weight: 400; line-height: 1.5; white-space: nowrap; vertical-align: middle;
    color: var(--secondary-text-color);
    background: var(--secondary-background-color, #f5f5f5);
  }
  .expiry-chip ha-icon { --mdc-icon-size: 13px; }
  .expiry-chip.soon { color: var(--warning-color, #ff9800); }
  .expiry-chip.expired { color: var(--error-color, #f44336); }
  .expiry-more { margin-left: 3px; opacity: 0.75; }
`;
