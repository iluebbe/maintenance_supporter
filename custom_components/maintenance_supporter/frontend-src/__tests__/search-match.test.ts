/**
 * The tolerant matcher (#171) — twin of tests/test_search_match.py. Both
 * sides run the SAME examples (fixtures/search-match-examples.json) so the
 * panel's local groups and the server's document/history groups agree on
 * what "matches"; a case added to the fixture runs on both sides.
 */

import { expect } from "@open-wc/testing";
import {
  SCORE_EXACT, SCORE_FUZZY, SCORE_PREFIX, SCORE_SUBSTRING,
  compact, fieldScore, fold, matchesQuery, queryTokens, scoreFields, substringAllowed, withinOneEdit, wordScore, words,
} from "../helpers/search-match.js";
import { DOC_FILTER_MIN, filterDocuments } from "../helpers/document-filter.js";
// A static import, not fetch(): web-test-runner's esbuild plugin serves
// .json files as JS modules (`var _comment = …`), which fetch() would see.
import examples from "./fixtures/search-match-examples.json";

interface Examples {
  fold_length_preserving: string[];
  fold: Array<[string, string]>;
  words: Array<[string, string[]]>;
  compact: Array<[string, string]>;
  query_tokens: Array<[string, string[][]]>;
  within_one_edit: Array<[string, string, boolean]>;
  word_score: Array<[string[], string, string]>;
  field_score: Array<[string[], string, string]>;
  score_fields: {
    fields: Array<[string, number]>;
    hits: string[];
    misses: string[];
    order_independent: Array<[string, string]>;
    name_outranks_notes: { query: string; in_name: Array<[string, number]>; in_notes: Array<[string, number]> };
  };
  score_fields_scripts: Array<{ fields: Array<[string, number]>; hits: string[]; misses: string[] }>;
}

const SCORES: Record<string, number> = { EXACT: SCORE_EXACT, PREFIX: SCORE_PREFIX, SUBSTRING: SCORE_SUBSTRING, FUZZY: SCORE_FUZZY, NONE: 0 };
const toFields = (rows: Array<[string, number]>) => rows.map(([text, weight]) => ({ text, weight }));

const ex = examples as unknown as Examples;
// Hindi "filter" as it is typed: the nukta, a vowel sign and a virama are
// combining marks between the four consonants.
const HINDI_FILTER = "फ़िल्टर";
const THAI_CHANGE_FILTER = "เปลี่ยนไส้กรอง";
const THAI_FILTER = "ไส้กรอง";

describe("search-match (#171) — shared examples", () => {
  it("the shared fixture loaded (guards the Python twin's assumption that both read one file)", () => {
    expect(ex.word_score.length).to.be.greaterThan(3);
    expect(ex.score_fields.hits.length).to.be.greaterThan(0);
  });

  it("fold is length-preserving and strips diacritics", () => {
    for (const s of ex.fold_length_preserving) expect(fold(s).length, s).to.equal(s.length);
    for (const [input, expected] of ex.fold) expect(fold(input)).to.equal(expected);
  });

  it("words / compact", () => {
    for (const [input, expected] of ex.words) expect(words(input)).to.deep.equal(expected);
    for (const [input, expected] of ex.compact) expect(compact(input)).to.equal(expected);
  });

  it("query tokens carry digraph variants and keep the original", () => {
    for (const [input, expected] of ex.query_tokens) expect(queryTokens(input), input).to.deep.equal(expected);
  });

  it("withinOneEdit", () => {
    for (const [a, b, expected] of ex.within_one_edit) expect(withinOneEdit(a, b), `${a} ~ ${b}`).to.equal(expected);
  });

  it("word score ladder", () => {
    for (const [variants, word, score] of ex.word_score) {
      expect(wordScore(variants, word), `${variants.join("/")} in ${word}`).to.equal(SCORES[score]);
    }
  });

  it("field score folds diacritics and separators", () => {
    for (const [variants, text, score] of ex.field_score) {
      expect(fieldScore(variants, text), `${variants.join("/")} in ${text}`).to.equal(SCORES[score]);
    }
  });

  it("every token must hit, order does not matter, names outrank notes", () => {
    const sf = ex.score_fields;
    const fields = toFields(sf.fields);
    for (const q of sf.hits) expect(scoreFields(queryTokens(q), fields), q).to.be.greaterThan(0);
    for (const q of sf.misses) expect(scoreFields(queryTokens(q), fields), q).to.equal(0);
    for (const [a, b] of sf.order_independent) expect(scoreFields(queryTokens(a), fields)).to.equal(scoreFields(queryTokens(b), fields));
    expect(scoreFields([], fields)).to.equal(0);
    const n = sf.name_outranks_notes;
    const inName = scoreFields(queryTokens(n.query), toFields(n.in_name));
    const inNotes = scoreFields(queryTokens(n.query), toFields(n.in_notes));
    expect(inName).to.be.greaterThan(inNotes);
    expect(inNotes).to.be.greaterThan(0);
  });

  // Review 2026-12-06, H1: the word class was [a-z0-9], so a Cyrillic,
  // Chinese, Japanese, Korean or Hindi query had no token and found nothing.
  // The Latin set in the same list pins that nothing changed for it.
  it("H1: every script has words and finds its text", () => {
    expect(ex.score_fields_scripts.length).to.be.greaterThan(5);
    for (const c of ex.score_fields_scripts) {
      const fields = toFields(c.fields);
      for (const q of c.hits) {
        expect(queryTokens(q).length, `tokens of ${q}`).to.be.greaterThan(0);
        expect(scoreFields(queryTokens(q), fields), q).to.be.greaterThan(0);
      }
      for (const q of c.misses) expect(scoreFields(queryTokens(q), fields), q).to.equal(0);
    }
  });

  it("H1: a short token matches inside a word only where words have no spaces", () => {
    for (const tok of ["濾網", "網", "フィ", "필터", "e24", "фил"]) expect(substringAllowed(tok), tok).to.equal(true);
    for (const tok of ["er", "ьт", "टर", "24"]) expect(substringAllowed(tok), tok).to.equal(false);
    expect(wordScore(["濾網"], "更換濾網")).to.equal(SCORE_SUBSTRING);
    expect(wordScore(["er"], "filter")).to.equal(0);
  });

  // Review 2026-12-06, second round: marks were no word characters, so a
  // Hindi, Thai or pointed Arabic word fell apart at every vowel sign. The
  // shared fixture has the cases of both sides; these are the reasons.
  it("marks: a word keeps its combining marks", () => {
    expect(words(`${HINDI_FILTER} बदलें`)).to.deep.equal([HINDI_FILTER, "बदलें"]);
    expect(queryTokens(HINDI_FILTER)).to.deep.equal([[HINDI_FILTER]]);
    // The two letters the word used to end in are no word of their own any more.
    expect(fieldScore(["टर"], HINDI_FILTER)).to.equal(0);
    expect(fieldScore([HINDI_FILTER.slice(0, 4)], HINDI_FILTER)).to.equal(SCORE_PREFIX);
    // A mark continues a word, it never starts one.
    expect(words("\u0301abc \u0301 \u093f")).to.deep.equal(["abc"]);
    expect(compact(`${HINDI_FILTER}-2`)).to.equal(`${HINDI_FILTER}2`);
  });

  it("marks: a letter in pieces is the same letter", () => {
    expect(words("Ku\u0308hlschrank")).to.deep.equal(["kuhlschrank"]);
    expect(words("\u095eिल्टर")).to.deep.equal([HINDI_FILTER]);
    expect(words("か\u3099き")).to.deep.equal(["がき"]);
    expect(words("\u1111\u1175\u11af\u1110\u1165")).to.deep.equal(["필터"]);
    expect(words("Ёж, ёж, е\u0308ж, еж")).to.deep.equal(["еж", "еж", "еж", "еж"]);
    // Й and И stay two letters: only the accents the fold always dropped go.
    expect(words("й и\u0306 и")).to.deep.equal(["й", "й", "и"]);
    expect(words("за\u0301мок")).to.deep.equal(["замок"]);
    expect(scoreFields(queryTokens("kühlschrank abtauen"), [{ text: "Ku\u0308hlschrank abtauen", weight: 1 }])).to.equal(2 * SCORE_EXACT);
  });
});

describe("search-match (#171) — panel-only", () => {
  it("filterDocuments: empty query = unchanged list, otherwise ranked matches", () => {
    const docs = [
      { id: "a", title: "Garantie", filename: "g.pdf", tags: ["warranty"] },
      { id: "b", title: "Bedienungsanleitung", filename: "m.pdf", tags: ["manual"] },
      { id: "c", title: "Rechnung", filename: "anleitung-kurz.pdf", tags: [] },
    ];
    expect(filterDocuments(docs, "")).to.equal(docs);
    expect(filterDocuments(docs, "anleit").map((d) => d.id)).to.have.members(["b", "c"]);
    expect(filterDocuments(docs, "warrenty").map((d) => d.id)).to.deep.equal(["a"]); // one typo
    expect(filterDocuments(docs, "garantie manual")).to.deep.equal([]);
    expect(DOC_FILTER_MIN).to.equal(8);
  });

  // Review 2026-12-06, H1: a query without a Latin letter had no token, so the
  // documents filter showed every document and the notes filter (and the
  // list's search box) fell back to a plain substring test.
  it("H1: filterDocuments filters by a query in any script", () => {
    const docs = [
      { id: "ru", title: "Инструкция по эксплуатации", filename: "manual.pdf", tags: ["manual"] },
      { id: "zh", title: "洗碗機說明書", filename: "更換濾網.pdf", tags: [] },
      { id: "hi", title: "फ़िल्टर बदलें", filename: "hi.pdf", tags: [] },
      { id: "de", title: "Garantie", filename: "g.pdf", tags: ["warranty"] },
    ];
    expect(filterDocuments(docs, "инструкция").map((d) => d.id)).to.deep.equal(["ru"]);
    expect(filterDocuments(docs, "эксплуат инстр").map((d) => d.id)).to.deep.equal(["ru"]);
    expect(filterDocuments(docs, "濾網").map((d) => d.id)).to.deep.equal(["zh"]);
    expect(filterDocuments(docs, "說明書").map((d) => d.id)).to.deep.equal(["zh"]);
    expect(filterDocuments(docs, "फ़िल्टर").map((d) => d.id)).to.deep.equal(["hi"]);
    expect(filterDocuments(docs, "冰箱")).to.deep.equal([]);
    expect(filterDocuments(docs, "garantie").map((d) => d.id)).to.deep.equal(["de"]);
    // Punctuation only is still no query.
    expect(filterDocuments(docs, " - ")).to.equal(docs);
  });

  it("H1: matchesQuery ANDs the words of a query in any script, in any order", () => {
    expect(matchesQuery("Замена фильтра насоса", "насос фильтр")).to.equal(true);
    expect(matchesQuery("Замена фильтра насоса", "фильтр холодильник")).to.equal(false);
    expect(matchesQuery("更換濾網，清潔噴臂", "噴臂 濾網")).to.equal(true);
    expect(matchesQuery("更換濾網，清潔噴臂", "濾網 冰箱")).to.equal(false);
    expect(matchesQuery("Fehlercode E-24, 更換濾網", "E24 濾網")).to.equal(true);
    expect(matchesQuery("Fehlercode E-25, 更換濾網", "E24 濾網")).to.equal(false);
  });

  it("marks: the documents filter and the notes filter find a word with its marks", () => {
    const docs = [
      { id: "hi", title: `${HINDI_FILTER} बदलें`, filename: "hi.pdf", tags: [] },
      { id: "th", title: THAI_CHANGE_FILTER, filename: "th.pdf", tags: [] },
      // A file name as macOS stores it: "u" and a combining diaeresis.
      { id: "mac", title: "Anleitung", filename: "Ku\u0308hlschrank.pdf", tags: [] },
      { id: "ru", title: "Тёплый пол", filename: "ru.pdf", tags: [] },
    ];
    const ids = (q: string) => filterDocuments(docs, q).map((d) => d.id);
    expect(ids(HINDI_FILTER)).to.deep.equal(["hi"]);
    expect(ids("टर")).to.deep.equal([]);
    expect(ids(THAI_FILTER)).to.deep.equal(["th"]);
    expect(ids("kühlschrank")).to.deep.equal(["mac"]);
    expect(ids("kühlschrnak")).to.deep.equal(["mac"]); // one typo, in a word that is whole
    expect(ids("тепл")).to.deep.equal(["ru"]);
    expect(matchesQuery(`${THAI_CHANGE_FILTER} E24`, `e24 ${THAI_FILTER}`)).to.equal(true);
    expect(matchesQuery("Тёплый пол", "пол тепл")).to.equal(true);
    expect(matchesQuery("Теплый пол", "тёплый")).to.equal(true);
    expect(matchesQuery(HINDI_FILTER, "टर")).to.equal(false);
  });
});
