/**
 * Tolerant text matching for the panel's search surfaces (#171) — the
 * TypeScript twin of helpers/search_match.py; keep the two in step
 * (tests/test_search_match.py + __tests__/search-match.test.ts pin the same
 * examples).
 *
 * Folding (case, diacritics, a few ligatures — length-preserving), German
 * digraph query variants (spuel → spul, strasse → strase, the original is
 * always kept too), word matching by exact / prefix / substring / one typo,
 * and the AND rule: every query word must match somewhere in the candidate,
 * order does not matter.
 */

const LIGATURES: Record<string, string> = {
  "ß": "s", "ẞ": "s", "æ": "a", "œ": "o", "ø": "o", "đ": "d", "ð": "d", "þ": "t", "ł": "l", "ı": "i",
  // Russian writes "ё" as "е" more often than not, so the two are one letter
  // to a search (review 2026-12-06).
  "ё": "е",
};

export const SCORE_EXACT = 10;
export const SCORE_PREFIX = 7;
export const SCORE_SUBSTRING = 4;
export const SCORE_FUZZY = 2;
const FUZZY_MIN_LEN = 5;
const SUBSTRING_MIN_LEN = 3;

// A word is a run of letters and digits of ANY script (review 2026-12-06, H1):
// with [a-z0-9] a Cyrillic, Chinese or Hindi query had no token at all and
// every search surface answered with nothing. A-Z stays out because the fold
// lower-cases: a capital is only what a sign like "™" ("TM") decomposes to,
// and such a sign never was part of a word. The twin uses [^\W_A-Z].
//
// A combining mark continues a word and never starts one (review 2026-12-06):
// Devanagari and the other Indic scripts, Thai, pointed Arabic and Hebrew
// write vowels and other signs as marks, and with letters and digits alone
// such a word fell apart at every sign ("फ़िल्टर" gave फ / ल / टर).
const WORD_RE = /(?:(?![A-Z])[\p{L}\p{N}])(?:(?![A-Z])[\p{L}\p{N}\p{M}])*/gu;
// Where the fold drops accents anyway, a mark that is left after composing is
// an accent too (a Russian stress mark, the dot of a lower-cased "İ"): gone,
// as a composed "é" loses its accent. The digits are in for a keycap sign.
// A capture, no lookbehind: older iOS web views do not parse one.
const ACCENT_RE = /([0-9a-z\u00c0-\u024f\u1e00-\u1eff\u0370-\u03ff\u1f00-\u1fff\u0400-\u0482\u048a-\u052f])\p{M}+/gu;
// Han, kana and Hangul. These are written without spaces between the words, so
// a short query has to be found inside a longer run ("濾網" in "更換濾網").
const CJK_RE = /[぀-ヿ㐀-䶿一-鿿가-힣豈-﫿\u{20000}-\u{3ffff}]/u;

// The one letter whose lower case is two characters ("i" and a combining
// dot): taken as "i" first, so the fold keeps the length (the twin's snippet
// offsets depend on it).
const DOTTED_CAPITAL_I = /\u0130/g;
const isGreek = (ch: string): boolean => ch >= "\u0370" && ch <= "\u03ff";

/** Lower-case, strip diacritics, map ligatures — one char in, one char out. */
export function fold(text: string): string {
  let out = "";
  for (const ch of text.replace(DOTTED_CAPITAL_I, "i").toLowerCase()) {
    if (ch.charCodeAt(0) < 128 && ch.length === 1) { out += ch; continue; }
    const mapped = LIGATURES[ch];
    if (mapped) { out += mapped; continue; }
    const base = ch.normalize("NFKD")[0] || ch;
    // A Greek letter loses its accent like a Latin one; a Cyrillic one keeps
    // what makes it another letter ("й").
    out += base.charCodeAt(0) < 128 || isGreek(base) ? base : ch;
  }
  return out;
}

/** `text` as the matcher reads it: composed first (NFC), so a letter typed or
 *  stored in pieces ("u" plus a combining diaeresis, as macOS writes file
 *  names) is the same letter, then folded, then without the marks that only
 *  accent a Latin, Greek or Cyrillic letter. Unlike fold() this may change
 *  the length. */
function matchable(text: string): string {
  return fold(text.normalize("NFC")).replace(ACCENT_RE, "$1");
}

export function words(text: string): string[] {
  return matchable(text).match(WORD_RE) || [];
}

export function compact(text: string): string {
  return words(text).join("");
}

/** May `token` match in the middle of a word? Three characters and more, or
 *  any token with a Han, kana or Hangul character: there a word of one or two
 *  characters is normal and sits inside a run without spaces (review
 *  2026-12-06, H1). */
export function substringAllowed(token: string): boolean {
  return token.length >= SUBSTRING_MIN_LEN || CJK_RE.test(token);
}

function collapseDigraphs(token: string): string {
  return token.replace(/ue/g, "u").replace(/oe/g, "o").replace(/ae/g, "a").replace(/ss/g, "s");
}

/** Query → tokens, each with its spelling variants (original first). */
export function queryTokens(query: string): string[][] {
  const out: string[][] = [];
  for (const raw of words(query)) {
    const variants = [raw];
    const collapsed = collapseDigraphs(raw);
    if (collapsed && collapsed !== raw) variants.push(collapsed);
    out.push(variants);
  }
  return out;
}

/** Optimal-string-alignment distance ≤ 1 (insert / delete / substitute / adjacent swap). */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la === lb) {
    const diffs: number[] = [];
    for (let i = 0; i < la; i++) if (a[i] !== b[i]) diffs.push(i);
    if (diffs.length === 1) return true;
    if (diffs.length === 2 && diffs[1] === diffs[0] + 1) {
      const i = diffs[0];
      return a[i] === b[i + 1] && a[i + 1] === b[i];
    }
    return false;
  }
  const [longer, shorter] = la > lb ? [a, b] : [b, a];
  let i = 0, j = 0, skipped = false;
  while (i < longer.length && j < shorter.length) {
    if (longer[i] === shorter[j]) { i++; j++; }
    else if (skipped) return false;
    else { skipped = true; i++; }
  }
  return true;
}

export function wordScore(variants: string[], word: string): number {
  let best = 0;
  for (const tok of variants) {
    if (!tok) continue;
    if (word === tok) return SCORE_EXACT;
    if (word.startsWith(tok)) { best = Math.max(best, SCORE_PREFIX); continue; }
    if (substringAllowed(tok) && word.includes(tok)) { best = Math.max(best, SCORE_SUBSTRING); continue; }
    if (tok.length >= FUZZY_MIN_LEN && best < SCORE_FUZZY) {
      if (withinOneEdit(tok, word) || (word.length > tok.length && withinOneEdit(tok, word.slice(0, tok.length)))) best = SCORE_FUZZY;
    }
  }
  return best;
}

export function fieldScore(variants: string[], text: string): number {
  let best = 0;
  for (const w of words(text)) {
    best = Math.max(best, wordScore(variants, w));
    if (best === SCORE_EXACT) return best;
  }
  if (best < SCORE_SUBSTRING) {
    const flat = compact(text);
    for (const tok of variants) if (substringAllowed(tok) && flat.includes(tok)) return SCORE_SUBSTRING;
  }
  return best;
}

export interface WeightedField { text: string | null | undefined; weight: number }

/** Does `text` match `query` under the same rules as the server's search
 *  (fold-tolerant, every query word must hit, order free)? For a client-side
 *  filter that has to agree with a server hit — the task history's notes
 *  filter is pre-filled from a global-search history hit, and a plain
 *  `includes()` there left the tab empty for "spuelung" vs "Spülung" or a
 *  reordered query (bug audit 2026-09-12). A query without any word token
 *  (punctuation only) falls back to a folded substring test. */
export function matchesQuery(text: string | null | undefined, query: string): boolean {
  if (!text) return false;
  const tokens = queryTokens(query);
  if (!tokens.length) {
    const needle = fold(query.trim());
    return needle.length > 0 && fold(text).includes(needle);
  }
  return scoreFields(tokens, [{ text, weight: 1 }]) > 0;
}

/** 0 = at least one token matched nothing; otherwise the weighted sum over tokens. */
export function scoreFields(tokens: string[][], fields: WeightedField[]): number {
  if (!tokens.length) return 0;
  const live = fields.filter((f) => f.text);
  let total = 0;
  for (const variants of tokens) {
    let best = 0;
    for (const f of live) {
      const s = fieldScore(variants, f.text as string) * f.weight;
      if (s > best) best = s;
    }
    if (best === 0) return 0;
    total += best;
  }
  return total;
}
