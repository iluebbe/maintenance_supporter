/** A part's barcodes, and finding a part by one (#294).
 *
 * "If a phone could be used to scan the UPC symbol of a product and search
 * for that item, she would only have to add the number purchased. There may
 * need to be additional UPC symbols available for a part, different brands
 * she may buy."
 *
 * A part has its GTIN and further barcodes (`alt_gtins`). The find field of
 * *All parts* takes a name or a barcode: typed, pasted, or sent by a
 * handheld scanner, which types the digits and presses Enter. A barcode is
 * compared in its 14-digit form, so the 12 digits one scanner reads (UPC-A)
 * and the 13 of the next (EAN-13 with a leading zero) are one product.
 *
 * Twin of `helpers/parts.py` validate_gtin + gtin_key; both read
 * `__tests__/fixtures/part-code-vectors.json`.
 */

/** A part's two barcode fields. */
export interface CodedPart {
  gtin?: string | null;
  alt_gtins?: string[] | null;
}

const GTIN_LENGTHS = new Set([8, 12, 13, 14]);

/** Digits typed full-width (an input method in that mode) as the ASCII
 *  digits a scanner sends. The server (helpers/parts.py _ascii_digits) also
 *  reads the digits of other scripts, which this normal form leaves as they
 *  are: typed into the find field they are no barcode, saved through the
 *  part's form they are stored as ASCII. */
const asciiDigits = (text: string): string => text.normalize("NFKC");

/** The digits of a GTIN (EAN-13, UPC-A, EAN-8, GTIN-14) with a correct check
 *  digit, spaces and dashes dropped; null for anything else.
 *
 *  The digits come back as ASCII whatever they were typed as: full-width
 *  ones were no barcode here, the server stored them as typed, and a scan
 *  never found that part. Decimal digits only, as the server's isdecimal():
 *  the normal form alone would also make a digit of a superscript (bug
 *  review 2026-12-05, U10-9). */
export function cleanGtin(raw: string | null | undefined): string | null {
  const typed = (raw ?? "").replace(/[\s-]/g, "");
  if (!/^\p{Nd}+$/u.test(typed)) return null;
  const digits = asciiDigits(typed);
  if (!/^\d+$/.test(digits) || !GTIN_LENGTHS.has(digits.length)) return null;
  // GS1: from the right, the check digit is position 1; even positions
  // weigh 3, odd ones 1.
  let total = 0;
  for (let i = digits.length - 2, position = 2; i >= 0; i--, position++) {
    total += Number(digits[i]) * (position % 2 === 0 ? 3 : 1);
  }
  return (10 - (total % 10)) % 10 === Number(digits[digits.length - 1]) ? digits : null;
}

/** One product, one key: the GTIN padded to 14 digits. */
export function gtinKey(code: string): string {
  return code.padStart(14, "0");
}

/** Every barcode a part answers to, as keys. A code stored before the
 *  server turned full-width digits into ASCII ones is read as its ASCII
 *  digits, so its part is found without anybody saving it again (bug
 *  review 2026-12-05, U10-9). */
export function partCodeKeys(part: CodedPart): string[] {
  const codes = [part.gtin, ...(part.alt_gtins ?? [])].filter((c): c is string => typeof c === "string" && c !== "");
  return [...new Set(codes.map((code) => gtinKey(asciiDigits(code))))];
}

/** The further barcodes as the form shows them, and back: a list separated
 *  by commas (a code itself may be typed with spaces). */
export function altGtinsText(codes: readonly string[] | null | undefined): string {
  return (codes ?? []).join(", ");
}

export function altGtinsList(text: string): string[] {
  return text.split(/[,;\n]+/).map((code) => code.trim()).filter(Boolean);
}

export interface PartSearch<T> {
  rows: T[];
  /** The query as a barcode, when it is one. */
  code: string | null;
}

/** The rows a query leaves. A barcode finds the parts that carry it and no
 *  other; any other text is words that must all occur in the row's texts
 *  (name, object, part number, vendor, place, the digits of its barcodes).
 *
 *  A number that passes the check digit but that no part carries may be a
 *  part number: one in ten numbers of 8, 12, 13 or 14 digits passes, and the
 *  part found by "1234567" vanished with the last digit of "12345670"
 *  behind "No part has the barcode". It is looked for in the texts then;
 *  found there, it was a search (`code` null, so Enter opens no Bought).
 *  The digits of the barcodes stay out of that: a whole code inside a
 *  longer one is another product (bug review 2026-12-05, U10-8). */
export function searchParts<T extends CodedPart>(rows: readonly T[], query: string, textsOf: (row: T) => Array<string | null | undefined>): PartSearch<T> {
  const q = query.trim();
  if (!q) return { rows: [...rows], code: null };
  const words = q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const byWords = (codes: boolean): T[] =>
    rows.filter((row) => {
      const hay = [...textsOf(row), ...(codes ? [row.gtin, ...(row.alt_gtins ?? [])] : [])].filter(Boolean).join(" ").toLocaleLowerCase();
      return words.every((word) => hay.includes(word));
    });
  const code = cleanGtin(q);
  if (code) {
    const key = gtinKey(code);
    const carrying = rows.filter((row) => partCodeKeys(row).includes(key));
    if (carrying.length) return { rows: carrying, code };
    const named = byWords(false);
    return named.length ? { rows: named, code: null } : { rows: [], code };
  }
  return { rows: byWords(true), code: null };
}
