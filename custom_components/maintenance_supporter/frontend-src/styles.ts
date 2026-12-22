/** Shared CSS styles and i18n for the Maintenance Supporter frontend. */

import { css } from "lit";
import EN from "./locales/en.json";

// Display fallback when the backend hasn't sent a currency symbol. The backend
// derives the real symbol from const.BUDGET_CURRENCIES[DEFAULT_BUDGET_CURRENCY].
export const DEFAULT_CURRENCY_SYMBOL = "€";

/** The display symbol of a currency-bearing response block (`budget` in
 *  settings / stats, a BudgetStatus) — the ONE fallback rule. Seven call
 *  sites had forked into "€" (panel) vs "" (cards, complete dialog), so the
 *  cards rendered a bare "12" where the panel showed "12 €" (DRY audit
 *  2026-09-12). */
export function currencySymbolOf(budget: { currency_symbol?: string | null } | null | undefined): string {
  return budget?.currency_symbol || DEFAULT_CURRENCY_SYMBOL;
}

// Moved to the dependency-free status-constants.ts so the dashboard strategy
// bundle can share them without pulling Lit in; re-exported here so every
// existing `from "./styles"` import keeps working.
export { HISTORY_TYPE_COLORS, STATUS_COLORS, STATUS_ICONS, historyTypeColor } from "./status-constants";

/* ─── i18n ─── */

// English is bundled (imported above) as the always-available fallback so
// the panel renders instantly with a complete table — never an
// untranslated-key flash, even if a locale fetch fails. The other languages
// live in served JSON (frontend/locales/<lang>.json) and are fetched on
// demand by ensureLocale(), so a translation edit needs no bundle rebuild.
// The store and lookup live in the Lit-free helpers/locale-core.ts (the
// dashboard strategy uses them too); re-exported here so every existing
// `from "./styles"` import keeps working.
import { ensureLocale, isLocaleLoaded, normLang, seedEnglish, t, type Translations } from "./helpers/locale-core";
import { primeBackendErrors } from "./helpers/backend-errors";
import { daysBetweenIso, displayTimeZone, haTimeZone, haToday, minuteIn, stampDate, stampMs, ymdIn } from "./helpers/ha-time";
export { ensureLocale, isLocaleLoaded, langOf, seedEnglish, setLocale, t } from "./helpers/locale-core";
seedEnglish(EN as Translations);

/** The per-`updated()` locale boot every top-level surface needs: date/time
 * prefs follow the HA profile (#97) — its time zone included — while
 * schedule dates follow HA's own zone (helpers/ha-time), and the user's UI
 * language is lazily fetched with a re-render once it arrives (EN is
 * bundled, so strings read in English until then rather than as raw keys).
 * Was copy-pasted across the panel and both cards (drift audit 2026-08). */
export function syncLocaleFromHass(
  host: {
    hass?: { language?: string; locale?: unknown; config?: { country?: string | null; time_zone?: string | null } };
    requestUpdate: () => void;
  },
  changedProps: Map<string, unknown>,
): void {
  if (changedProps.has("hass")) {
    setProfilePrefs(
      host.hass?.locale as Parameters<typeof setProfilePrefs>[0],
      host.hass?.config?.country,
      host.hass?.config?.time_zone,
    );
  }
  const lang = host.hass?.language;
  if (lang && !isLocaleLoaded(lang)) {
    // Re-render only when the table really arrived: this runs in every
    // updated(), so re-rendering after a failed fetch fetched again at once.
    ensureLocale(lang).then(() => {
      if (isLocaleLoaded(lang)) host.requestUpdate();
    });
  }
  // Refusals the backend sends with a translation key read in this language.
  primeBackendErrors(host.hass as Parameters<typeof primeBackendErrors>[0]);
}

/** Map language table key to BCP-47 locale for date formatting. */
function langToLocale(lang?: string): string {
  const l = normLang(lang);
  const map: Record<string, string> = {
    de: "de-DE", en: "en-US", nl: "nl-NL", fr: "fr-FR", it: "it-IT", es: "es-ES", pt: "pt-PT", ru: "ru-RU", uk: "uk-UA", zh: "zh-CN",
    da: "da-DK", fi: "fi-FI", nb: "nb-NO", ja: "ja-JP", hi: "hi-IN",
    // pl/cs/sv were missing and silently fell back to en-US — Polish users
    // saw MM/DD dates (caught by the live multi-language check, 2026-07-19).
    pl: "pl-PL", cs: "cs-CZ", sv: "sv-SE",
    "pt-br": "pt-BR", hu: "hu-HU", ko: "ko-KR", tr: "tr-TR", sk: "sk-SK", "zh-hant": "zh-TW", sl: "sl-SI",
  };
  return map[l] ?? "en-US";
}

/** HA per-user format prefs (issue #97, #163).
 *
 * hass.locale.date_format ("language"|"system"|"DMY"|"MDY"|"YMD"),
 * time_format ("language"|"system"|"12"|"24") and number_format ("language"|
 * "system"|"comma_decimal"|"decimal_comma"|"space_comma"|"none") are frontend
 * PROFILE settings — deriving the format from the UI language alone showed
 * en users mm/dd/yyyy even with dd/mm/yyyy configured. Stored on a window
 * singleton because each bundle (panel / cards / dialog-mount) gets its own
 * module scope; every surface calls setProfilePrefs() on hass updates and
 * whichever runs first wins for all of them. (The window key keeps its
 * original name so a stale cached bundle still shares the object.)
 */
interface ProfilePrefs {
  date?: string;
  time?: string;
  number?: string;
  country?: string;
  /** The profile "Time zone" option ("local" | "server") and
   *  hass.config.time_zone — read by helpers/ha-time (HA's clock for the
   *  schedule, the display zone for timestamps). */
  timeZone?: string;
  serverTimeZone?: string;
}
const _w = window as unknown as { __msDateTimePrefs?: ProfilePrefs };
const DT_PREFS: ProfilePrefs = (_w.__msDateTimePrefs ??= {});
/** Currency display prefs shared across bundles (a window singleton like the
 *  date/time prefs): the global `currency_decimals` setting. Synced from every
 *  response that carries a currency block (settings, budget_status,
 *  statistics) so every amount — KPIs, budgets, costs, printables — rounds
 *  the same way. Default 0 = whole numbers. */
const MONEY_PREFS: { decimals?: number } = ((_w as unknown as { __msMoneyPrefs?: { decimals?: number } }).__msMoneyPrefs ??= {});

export function setCurrencyDecimals(decimals: number | null | undefined): void {
  MONEY_PREFS.decimals = typeof decimals === "number" && Number.isInteger(decimals) && decimals >= 0 && decimals <= 3 ? decimals : 0;
}

export function currencyDecimals(): number {
  return MONEY_PREFS.decimals ?? 0;
}

/** Take the decimals from a currency-bearing response block, when present. */
export function syncCurrencyDecimals(src: { currency_decimals?: number | null } | null | undefined): void {
  if (src && src.currency_decimals !== undefined && src.currency_decimals !== null) setCurrencyDecimals(Number(src.currency_decimals));
}

/** Feed HA's per-user date/time/number formats and time zone option into
 *  the formatters below. `country` is the SERVER's configured country
 *  (#140): with the profile date format left on "language" it regionalizes
 *  the language default — "en" + AU renders DD/MM/YYYY instead of the hard
 *  en-US mapping. `serverTimeZone` is hass.config.time_zone, the clock every
 *  schedule date runs on (helpers/ha-time); it is kept even without a locale
 *  (a test mock, an old core). For both, undefined keeps the stored value. */
export function setProfilePrefs(
  locale?: { date_format?: string; time_format?: string; number_format?: string; time_zone?: string },
  country?: string | null,
  serverTimeZone?: string | null,
): void {
  if (serverTimeZone !== undefined) DT_PREFS.serverTimeZone = serverTimeZone || undefined;
  if (!locale) return;
  DT_PREFS.date = locale.date_format;
  DT_PREFS.time = locale.time_format;
  DT_PREFS.number = locale.number_format;
  DT_PREFS.timeZone = locale.time_zone;
  if (country !== undefined) DT_PREFS.country = country || undefined;
}

/** Locale for the profile number format — mirrors HA's own
 *  numberFormatToLocale so our figures match the entity cards next to them:
 *  the three explicit styles pin a representative locale, "system" is the
 *  browser, and the "language" default is the UI language WITHOUT the
 *  server-country regionalization dates get (#140) — HA formats "de" as
 *  1.234,56 whatever the country. */
function numberLocale(lang?: string): string | string[] | undefined {
  switch (DT_PREFS.number) {
    case "comma_decimal": return ["en-US", "en"];
    case "decimal_comma": return ["de", "es", "it"];
    case "space_comma": return ["fr", "sv", "cs"];
    case "system": return undefined;
    default: return langToLocale(lang);
  }
}

/** Format a number for display honouring the HA profile number format.
 *  `digits` pins the fraction digits (a number = exactly that many, like
 *  toFixed) or passes raw Intl options; the default is at most 2, no trailing
 *  zeros. "none" mirrors HA: plain digits, no grouping, trailing zeros
 *  dropped. Every human-facing number in the UI goes through here — SVG
 *  coordinates use chart-utils px() instead, which must stay locale-free. */
/** A count sentence with its own singular for exactly one ("1 devices"
 *  read in every language, 2.95); other counts fill `{placeholder}` in the
 *  viewer's number format. Keys stay literal at the call sites, so the locale
 *  hygiene scan sees them. The panel and the area view each had a copy, and
 *  the panel's printed raw digits (DRY audit 2026-10-12). */
export function countText(key: string, oneKey: string, n: number, lang: string, placeholder = "n"): string {
  return n === 1 ? t(oneKey, lang) : t(key, lang).replace(`{${placeholder}}`, formatNumber(n, lang));
}

/** Intl formatters are slow to build and quick to use: one per locale and
 *  options, kept for the session. The task page built thousands per render
 *  (a chart formats every point) and a list scroll hundreds; on a
 *  mid-range phone that was most of a click's time (perf 2026-11-02). A
 *  locale Intl refuses throws here as it did at the call sites. */
const NUMBER_FORMATS = new Map<string, Intl.NumberFormat>();
const DATE_FORMATS = new Map<string, Intl.DateTimeFormat>();

function numberFormat(locale: string | string[] | undefined, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${String(locale ?? "")}|${JSON.stringify(opts)}`;
  let f = NUMBER_FORMATS.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, opts);
    NUMBER_FORMATS.set(key, f);
  }
  return f;
}

function dateFormat(locale: string | undefined, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale ?? ""}|${JSON.stringify(opts)}`;
  let f = DATE_FORMATS.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, opts);
    DATE_FORMATS.set(key, f);
  }
  return f;
}

/** A number with its unit in the language's own plural: "30 days", "30 Tage",
 *  "30 дней" (the ECMA-402 units). The beta task editor's rule sentences
 *  read intervals and durations through here. */
export function formatUnit(n: number, unit: "day" | "week" | "month" | "year" | "hour" | "minute", lang?: string): string {
  const opts: Intl.NumberFormatOptions = { style: "unit", unit, unitDisplay: "long", maximumFractionDigits: 2 };
  try {
    return numberFormat(numberLocale(lang), opts).format(n);
  } catch {
    return `${formatNumber(n, lang)} ${unit}`;
  }
}

const LIST_FORMATS = new Map<string, Intl.ListFormat>();

/** A choice of several in the language's own words: "off or standby",
 *  "aus oder Standby", "off ou standby". A state rule's From and To
 *  states (#167 follow-up); one item is itself. */
export function formatOrList(items: readonly string[], lang?: string): string {
  if (items.length < 2) return items[0] ?? "";
  const locale = langToLocale(lang);
  try {
    let f = LIST_FORMATS.get(locale);
    if (!f) {
      f = new Intl.ListFormat(locale, { style: "long", type: "disjunction" });
      LIST_FORMATS.set(locale, f);
    }
    return f.format(items);
  } catch {
    return items.join(", ");
  }
}

/** #255: a hold counted in minutes, said in the units it reads best in
 *  and to the minute: minutes below two hours, hours and minutes below
 *  two days, days, hours and minutes from there (21600 is "15 days",
 *  125 "2 hours 5 minutes"). Never rounded: it is what the rule waits
 *  for. The rule sentence, the hint below the task dialog's field and
 *  the chart's legend say it the same way. */
export function formatHold(minutes: number, lang?: string): string {
  if (!(minutes >= 120)) return formatUnit(minutes, "minute", lang);
  const days = minutes >= 2880 ? Math.floor(minutes / 1440) : 0;
  const rest = minutes - days * 1440;
  const hours = Math.floor(rest / 60);
  const parts: Array<[number, "day" | "hour" | "minute"]> = [[days, "day"], [hours, "hour"], [rest - hours * 60, "minute"]];
  return parts.filter(([n]) => n > 0).map(([n, unit]) => formatUnit(n, unit, lang)).join(" ");
}

export function formatNumber(n: number, lang?: string, digits?: number | Intl.NumberFormatOptions): string {
  if (!Number.isFinite(n)) return String(n);
  const opts: Intl.NumberFormatOptions =
    typeof digits === "number"
      ? { minimumFractionDigits: digits, maximumFractionDigits: digits }
      : { maximumFractionDigits: 2, ...digits };
  if (DT_PREFS.number === "none") {
    const f = Math.pow(10, opts.maximumFractionDigits ?? 2);
    return String(Math.round(n * f) / f);
  }
  try {
    return numberFormat(numberLocale(lang), opts).format(n);
  } catch {
    return numberFormat(undefined, opts).format(n);
  }
}

/** The marks `formatNumber` writes numbers with. */
function numberMarks(lang?: string): { group: string; decimal: string } {
  if (DT_PREFS.number === "none") return { group: "", decimal: "." };
  let parts: Intl.NumberFormatPart[];
  try {
    parts = numberFormat(numberLocale(lang), {}).formatToParts(1234567.8);
  } catch {
    parts = numberFormat(undefined, {}).formatToParts(1234567.8);
  }
  const mark = (type: "group" | "decimal") => parts.find((p) => p.type === type)?.value ?? "";
  return { group: mark("group"), decimal: mark("decimal") || "." };
}

/** A number for a text field: all its digits, no groups, the decimal mark of
 *  the profile. `parseNumber` reads it back as the same number. */
export function numberText(n: number, lang?: string): string {
  return String(n).replace(".", numberMarks(lang).decimal);
}

/** A number typed into a text field, or null when it is none. Read the way
 *  `formatNumber` writes it: "12.400,2" is 12400.2 in a German profile. A
 *  mark that cannot be a group separator is the decimal mark, so "12,5" and
 *  "12.5" are 12.5 in every profile. */
export function parseNumber(text: string, lang?: string): number | null {
  const s = text.normalize("NFKC").replace(/[\s'\u2019]/g, "").replace(/^\u2212/, "-");
  if (!/^[+-]?[\d.,]*\d[\d.,]*$/.test(s)) return null;
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  let decimal = last >= 0 ? s[last] : "";
  const other = decimal === "." ? "," : ".";
  // Digits in threes (with commas also in twos before the last three, as in India).
  const grouped = (part: string, mark: string) => new RegExp(`^[+-]?[1-9]\\d{0,2}(\\${mark}\\d{${mark === "," ? "2,3" : "3"}})*\\${mark}\\d{3}$`).test(part);
  if (decimal && !s.includes(other)) {
    const several = s.indexOf(decimal) !== last;
    if (grouped(s, decimal) && (several || decimal === numberMarks(lang).group)) decimal = "";
    else if (several) return null;
  }
  const [whole, fraction = ""] = decimal ? [s.slice(0, last), s.slice(last + 1)] : [s];
  const mark = /[.,]/.exec(whole)?.[0];
  if (mark && (mark === decimal || !grouped(whole, mark))) return null;
  const n = parseFloat(`${whole.replace(/[.,]/g, "")}.${fraction}`);
  return Number.isFinite(n) ? n : null;
}

/** A text cut to ``max`` characters with "…" at the end, whole when it fits:
 *  a preview in a choice or a summary line. The task dialog's attribute
 *  preview and the QR dialog's note each cut by hand (DRY audit 2026-10-30,
 *  FE6-B11). */
export function ellipsize(text: string, max = 40): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Languages that put a space before "%" — Home Assistant's own list
 *  (blankBeforePercent), so "below 60 %" reads like the state next to it. */
const BLANK_BEFORE_PERCENT = ["cs", "de", "fi", "fr", "sk", "sv"];

/** A number with its unit the way Home Assistant writes a state: "60%" in
 *  English, "60 %" in German, "21°", "8,000 km". Every reading with its unit
 *  goes through here: the rule sentences, a firing's value, the trace, the
 *  charts and the readings. Four copies always put a space, so one trace
 *  showed "below 60%" next to "58 %" (DRY audit 2026-11-07, FE7-B4). */
export function withUnit(value: string, unit: string | null | undefined, lang?: string): string {
  if (!unit) return value;
  if (unit === "%") return BLANK_BEFORE_PERCENT.includes((lang || "en").split("-")[0]) ? `${value} %` : `${value}%`;
  if (unit === "°") return `${value}°`;
  return `${value} ${unit}`;
}

/** Amount + currency symbol ("13 €" / "12.50 €"; the symbol is optional) —
 *  every cost figure in the UI and the printables goes through here. The
 *  fraction digits come from the global `currency_decimals` setting (default
 *  0) unless a caller pins them. A credit (#200) is a negative amount; one
 *  that rounds away prints "0", never Intl's "-0". */
/** One history entry's amount: a credit (#200 — negative) reads "Credit:
 *  50 €" wherever an entry is listed. The task history said so; the object
 *  history, the area view and its printable record printed "-50 €" (DRY audit
 *  2026-10-12, FE5-A8). Totals keep the signed form. */
export function formatEntryCost(amount: number, symbol?: string, lang?: string): string {
  return amount < 0 ? `${t("cost_kind_credit", lang ?? "en")}: ${formatCost(-amount, symbol, lang)}` : formatCost(amount, symbol, lang);
}

export function formatCost(amount: number, symbol?: string, lang?: string, digits?: number): string {
  const d = digits ?? currencyDecimals();
  const shown = Math.abs(amount) < 0.5 / Math.pow(10, d) ? 0 : amount;
  const num = formatNumber(shown, lang, d);
  return symbol ? `${num} ${symbol}` : num;
}

/** A quantity with its optional unit ("6 pcs", "1,5 l" under a decimal-comma
 *  profile) — spare-part stock and quantities everywhere. Four surfaces had
 *  interpolated the raw number (`${stock} ${unit}`), bypassing the profile
 *  number format (DRY audit 2026-09-26; tripwired in dry-round4.test.ts). */
export function formatQty(n: number, unit?: string | null, lang?: string): string {
  return withUnit(formatNumber(n, lang), unitLabel(unit, lang), lang);
}

/** A part's unit for display. "pcs" is what the battery list writes into
 *  the parts it creates, whatever the language: it reads in the profile's
 *  ("0 Stk."). Any other unit is the household's own word. */
export function unitLabel(unit: string | null | undefined, lang?: string): string | null | undefined {
  return unit === "pcs" ? t("unit_pieces", lang) : unit;
}

/** The unit to store for what the part form's field says: the field shows
 *  "pcs" in the profile's language, and that word is stored as "pcs". */
export function storedUnit(text: string, lang?: string): string | null {
  const unit = text.trim();
  return unit === t("unit_pieces", lang) ? "pcs" : unit || null;
}

/** A task's type for display. The built-in types are translated; any other
 *  is the household's own word (the type is free text on the wire) and
 *  reads as typed, with a capital and without underscores: "lubrication"
 *  stood in lower case between "Reinigung" and "Inspektion". */
export function taskTypeLabel(type: string | null | undefined, lang?: string): string {
  if (!type) return "";
  const known = t(type, lang);
  if (known !== type) return known;
  const words = type.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** BCP-47 locale for the "language" default: the UI language regionalized
 *  by the server country when Intl knows the combination (#140). Explicit
 *  profile formats (DMY/MDY/YMD/system) never reach this path. */
const RESOLVED_LOCALES = new Map<string, string>();

/** The script a language key stands for. The server country regionalizes a
 *  language, it never changes its script: Traditional Chinese on a server in
 *  Germany was formatted as zh-DE, which Intl reads as Simplified (the short
 *  weekday read 周五 beside Traditional texts), and Simplified on a server in
 *  Taiwan as zh-TW, which is Traditional (bug review 2026-12-05, D10-10). */
const LANG_SCRIPTS: Readonly<Record<string, string>> = { zh: "Hans", "zh-hant": "Hant" };

function resolveLocale(lang?: string): string {
  const country = DT_PREFS.country;
  const key = `${lang ?? ""}|${country ?? ""}`;
  const known = RESOLVED_LOCALES.get(key);
  if (known !== undefined) return known;
  let locale = langToLocale(lang);
  if (country && /^[A-Za-z]{2}$/.test(country)) {
    const table = normLang(lang);
    const script = LANG_SCRIPTS[table];
    const candidate = `${table.split("-")[0]}${script ? `-${script}` : ""}-${country.toUpperCase()}`;
    try {
      dateFormat(candidate, {});
      locale = candidate;
    } catch {
      // syntactically invalid tag — keep the language mapping
    }
  }
  RESOLVED_LOCALES.set(key, locale);
  return locale;
}

/** The profile's numeric date of an instant, read in `timeZone` — the
 *  display zone for a timestamp, UTC for a date-only value pinned to UTC
 *  midnight. The explicit orders are built from formatToParts (ha-time
 *  ymdIn): getDate()/getMonth() read the BROWSER's zone whatever the
 *  profile says. */
function _formatDateObj(d: Date, lang: string | undefined, timeZone: string): string {
  const order = DT_PREFS.date;
  if (order === "DMY" || order === "MDY" || order === "YMD") {
    const [yyyy, mm, dd] = ymdIn(d, timeZone).split("-");
    return order === "DMY" ? `${dd}/${mm}/${yyyy}` : order === "MDY" ? `${mm}/${dd}/${yyyy}` : `${yyyy}-${mm}-${dd}`;
  }
  // "system" = the browser's locale; "language" or unset = the UI language,
  // regionalized by the server country (#140).
  const locale = order === "system" ? undefined : resolveLocale(lang);
  return dateFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone }).format(d);
}

/** Time of day of an instant honouring the HA profile time format (12/24h)
 *  and its time zone. Every clock-time string in the UI goes through here —
 *  chart crosshairs included (#163: a bare toLocaleDateString({hour,
 *  minute}) ignored the profile). */
export function formatTimeOfDay(d: Date, lang?: string, seconds = false): string {
  const timeZone = displayTimeZone();
  // With seconds: a trace step's exact time, as HA's own trace shows it.
  const parts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}) };
  switch (DT_PREFS.time) {
    case "12": return dateFormat(resolveLocale(lang), { ...parts, hour12: true, timeZone }).format(d);
    case "24": return dateFormat(resolveLocale(lang), { ...parts, hour12: false, timeZone }).format(d);
    case "system": return dateFormat(undefined, { ...parts, timeZone }).format(d);
    default: return dateFormat(resolveLocale(lang), { ...parts, timeZone }).format(d);
  }
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Format a date string (ISO) honouring the HA profile date format. A
 *  date-only value ("YYYY-MM-DD": next_due, warranty, …) has no zone and
 *  keeps its day whatever the zones say; a timestamp shows its day in the
 *  profile's time zone (helpers/ha-time — a zone-less one is HA local time). */
export function formatDate(iso: string | null | undefined, lang?: string): string {
  if (!iso) return "—";
  try {
    const day = DATE_ONLY.exec(iso);
    if (day) return _formatDateObj(new Date(Date.UTC(+day[1], +day[2] - 1, +day[3])), lang, "UTC");
    return _formatDateObj(new Date(stampMs(iso)), lang, displayTimeZone());
  } catch {
    return iso;
  }
}

/** Format a datetime string (ISO) honouring the HA profile date/time formats
 *  and time zone (a zone-less value is HA local time; a date-only one has no
 *  time of day to show). */
export function formatDateTime(iso: string | null | undefined, lang?: string, seconds = false): string {
  if (!iso) return "—";
  if (DATE_ONLY.test(iso)) return formatDate(iso, lang);
  try {
    const d = new Date(stampMs(iso));
    return _formatDateObj(d, lang, displayTimeZone()) + " " + formatTimeOfDay(d, lang, seconds);
  } catch {
    return iso;
  }
}

/** The hint under a field whose value is HA local time (a back-dated
 *  completion, a history entry's timestamp): it names HA's zone when the
 *  times shown everywhere else run on another clock — a device elsewhere
 *  with the profile's "local" zone — and is "" otherwise. Compared by the
 *  clock, not by name: "Europe/Berlin" and "Europe/Zurich" agree. */
export function haTimeZoneHint(lang?: string, at: number = Date.now()): string {
  const zone = haTimeZone();
  if (minuteIn(at, zone) === minuteIn(at, displayTimeZone())) return "";
  return t("ha_time_zone_hint", lang).replace("{zone}", zone);
}

/** Format "days until due" in localized manner. */
export function formatDueDays(days: number | null | undefined, lang?: string): string {
  if (days === null || days === undefined) return "—";
  const l = lang || "en";
  if (days < 0) return `${Math.abs(days)} ${t("d_overdue", l)}`;
  if (days === 0) return t("today", l);
  return formatDayCount(days, l);
}

/** A number of days in the language's plural form: "1 day", "3 days",
 *  "3 дня". The places that wrote `${n} ${t("days")}` read "1 Tage" or
 *  "1 päivää" (language check 2026-11-01). */
export function formatDayCount(n: number, lang?: string): string {
  const l = lang || "en";
  return `${n} ${t(pluralKey(n, l, { one: "day", few: "days_few", other: "days" }), l)}`;
}

/** Which of a count's locale keys the language's plural rule picks: "3
 *  дней" / "22 дней" / "21 дней" in Russian, Ukrainian and Czech, where 2–4
 *  (and 22–24 …) take their own form and 21 the singular (bug audit
 *  2026-10-16, FE-6). The keys are named in full, so a search finds them. */
const PLURAL_RULES = new Map<string, Intl.PluralRules>();

export function pluralKey(n: number, lang: string, keys: { one: string; few: string; other: string }): string {
  let form = n === 1 ? "one" : "other";
  try {
    let rules = PLURAL_RULES.get(lang);
    if (!rules) {
      rules = new Intl.PluralRules(lang);
      PLURAL_RULES.set(lang, rules);
    }
    form = rules.select(n);
  } catch {
    // an unknown language tag: the English rule above
  }
  return form === "one" ? keys.one : form === "few" ? keys.few : keys.other;
}

/** "done 23 d ago" / "done today" on HA's calendar — what the due column
 *  shows for a task without a due date (manual, sensor-only, paused) instead
 *  of a bare dash (D#203). null when the task was never done. */
export function formatLastDone(lastPerformed: string | null | undefined, lang?: string): string | null {
  const day = stampDate(lastPerformed);
  if (!day) return null;
  const days = daysBetweenIso(day, haToday());
  if (!Number.isFinite(days)) return null;
  if (days <= 0) return t("last_done_today", lang || "en");
  return t("last_done_days_ago", lang || "en").replace("{n}", String(days));
}

/** Localized interval label, e.g. "3 Months" / "7 Days" (issue #59 — was
 *  hard-coded to days). Uses the unit_* keys from the schedule dialog. */
export function formatInterval(
  intervalDays: number | null | undefined,
  unit?: string | null,
  lang?: string,
): string {
  if (intervalDays === null || intervalDays === undefined) return "—";
  return `${intervalDays} ${t("unit_" + (unit || "days"), lang)}`;
}

/** A duration in minutes, e.g. "45 min" — profile-aware number plus the
 *  localised unit. Five surfaces carried their own `${x} min` / `${x}m`
 *  (DRY round 2026-09; tripwired in profile-format-single-source.test.ts). */
export function formatDuration(minutes: number | null | undefined, lang?: string): string {
  if (minutes === null || minutes === undefined) return "—";
  return `${formatNumber(minutes, lang, { maximumFractionDigits: 1 })} ${t("minutes_short", lang)}`;
}

/** Localized weekday name (0=Mon … 6=Sun) via Intl — 2024-01-01 is a Monday.
 *  Single source for the dialog selectors AND formatRecurrence (DRY).
 *
 *  Name-only helpers (weekday / month / "Jul 3") follow the UI language like
 *  HA's own formatDateShort does — the profile date_format only orders
 *  NUMERIC dates. They still live here, not in the consumers: styles.ts is
 *  the only module allowed to call Intl for dates and numbers (see
 *  __tests__/profile-format-single-source.test.ts, #163). */
export function weekdayName(i: number, lang?: string, style: "long" | "short" = "long"): string {
  return dateFormat(resolveLocale(lang), { weekday: style, timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i)));
}

/** Localized month name (0=Jan … 11=Dec). */
export function monthName(i: number, lang?: string, style: "long" | "short" = "long"): string {
  return dateFormat(resolveLocale(lang), { month: style, timeZone: "UTC" }).format(new Date(Date.UTC(2024, i, 1)));
}

/** Weekday / month name of a local Date (calendar day rows). */
export function formatWeekday(d: Date, lang?: string, style: "long" | "short" = "long"): string {
  return weekdayName((d.getDay() + 6) % 7, lang, style);
}
export function formatMonth(d: Date, lang?: string, style: "long" | "short" = "long"): string {
  return monthName(d.getMonth(), lang, style);
}

/** A day as weekday and short date ("Fri, Nov 20" / "Fr., 20. Nov.") for
 *  lists of coming days, where the weekday matters (D#284's next turns). A
 *  date-only value keeps its day whatever the zones say. */
export function formatDayShort(iso: string, lang?: string): string {
  const day = DATE_ONLY.exec(iso);
  if (!day) return formatDate(iso, lang);
  const d = new Date(Date.UTC(+day[1], +day[2] - 1, +day[3]));
  return dateFormat(resolveLocale(lang), { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(d);
}

/** Short day+month of a date-only value ("Jul 3" / "3. Juli"): the shape of
 *  formatDateShort for a day that is no instant, so it keeps its day
 *  whatever the zones say. The ticks under bars that stand for HA days read
 *  the day before in a browser west of Home Assistant (bug review
 *  2026-12-05, F10-4). */
export function formatDayMonthShort(iso: string, lang?: string): string {
  const day = DATE_ONLY.exec(iso);
  if (!day) return formatDate(iso, lang);
  const d = new Date(Date.UTC(+day[1], +day[2] - 1, +day[3]));
  return dateFormat(resolveLocale(lang), { month: "short", day: "numeric", timeZone: "UTC" }).format(d);
}

/** Short day+month of an instant ("Jul 3" / "3. Juli") in the profile's
 *  time zone, with a 2-digit year when the caller's range needs
 *  disambiguating — chart axis ticks and tooltips. */
export function formatDateShort(d: Date, lang?: string, withYear = false): string {
  const shape: Intl.DateTimeFormatOptions = withYear ? { month: "short", day: "numeric", year: "2-digit" } : { month: "short", day: "numeric" };
  return dateFormat(resolveLocale(lang), { ...shape, timeZone: displayTimeZone() }).format(d);
}

/** Recurrence shape carried on the WS payload (see types.TaskSchedule). */
interface RecurrenceLike {
  schedule?: {
    kind?: string; every?: number | null; unit?: string;
    weekdays?: number[]; nth?: number; weekday?: number; day?: number; months?: number[];
    business?: boolean; offset?: number; entity_id?: string | null;
  } | null;
  interval_days?: number | null;
  interval_unit?: string | null;
  due_date?: string | null;
  schedule_type?: string;
  /** (#187) calendar kind: friendly name of the driving calendar entity. */
  schedule_entity_name?: string | null;
}

/** A task's recurrence as a localized human label, for ANY schedule kind.
 *  The single recurrence formatter (DRY) — interval / weekdays / nth_weekday /
 *  day_of_month / one_time / manual. Used by the panel, card, and quick-actions. */
/** What a calendar pattern adds to its day: its shift ("+2d", #83) and the
 *  months it keeps to (" · Sep" for a yearly task). The recurrence text and
 *  the editor's schedule row say it the same way; the row left both out
 *  (DRY audit 2026-11-07, FE7-A4). */
export function calendarSuffix(s: { offset?: number | null; months?: number[] | null } | null | undefined, lang?: string, withMonths = true): string {
  const off = s?.offset ? ` ${s.offset > 0 ? "+" : "−"}${Math.abs(s.offset)}d` : "";
  const months = withMonths && s?.months?.length
    ? ` · ${[...s.months].sort((a, b) => a - b).map((m) => monthName(m - 1, lang, "short")).join(", ")}`
    : "";
  return off + months;
}

/** The schedule as a labelled fact (the task page's tile, the quick actions,
 *  the worksheet). Only a plain interval is called one: the "Buy …" task
 *  said "Interval: 12/20/2026", its due date, which stands beside it as
 *  *Next due* anyway (browser walkthrough 2026-12-12). */
export function scheduleFact(task: RecurrenceLike, lang?: string): { label: string; value: string } {
  const kind = task.schedule?.kind;
  if (kind === "one_time" || (!kind && task.schedule_type === "one_time")) {
    return { label: t("task_section_schedule", lang), value: t("one_time", lang) };
  }
  const plain = task.schedule_type !== "sensor_based" && (kind ? kind === "interval" : task.interval_days != null);
  return { label: t(plain ? "interval" : "task_section_schedule", lang), value: formatRecurrence(task, lang) };
}

export function formatRecurrence(task: RecurrenceLike, lang?: string): string {
  const s = task.schedule;
  // A sensor-driven task is not "Manual": say so, and append the safety
  // interval when one is set (the KPI card read "Manual" for the HVAC filter
  // in the docs shot — reported as "schief").
  if (task.schedule_type === "sensor_based") {
    const base = t("sensor_based", lang);
    const every = s && s.kind === "interval" && s.every ? s.every : task.interval_days;
    return every ? `${base} · ${formatInterval(every, (s && s.kind === "interval" ? s.unit : task.interval_unit) || "days", lang)}` : base;
  }
  // (#83) ±N-day shift suffix shared by the calendar kinds, and the month
  // restriction of a pattern: "Day 1 · Sep" for a yearly task.
  const off = calendarSuffix(s, lang, false);
  const inMonths = calendarSuffix({ months: s?.months }, lang);
  switch (s?.kind) {
    case "weekdays":
      return ((s.weekdays || []).map((d) => weekdayName(d, lang, "short")).join(" & ") || "—") + off;
    case "nth_weekday": {
      if (s.weekday == null || s.nth == null) return "—";
      const ord = s.nth === -1 ? t("ord_last", lang) : t("ord_" + s.nth, lang);
      return `${ord} ${weekdayName(s.weekday, lang, "long")}${off}${inMonths}`;
    }
    case "day_of_month": {
      if (s.day == null) return "—";
      // (#83) -1 = last day of the month; business rolls weekends back to Friday.
      const base = s.day === -1
        ? t(s.business ? "last_business_day_month" : "last_day_month", lang)
        : `${t("day_word", lang)} ${s.day}`;
      return base + off + inMonths;
    }
    case "calendar":
      // (#187) "Calendar: Bio waste" — the summary carries the friendly name;
      // fall back to the entity_id when the calendar is not loaded.
      return `${t("calendar_entity_label", lang)}: ${task.schedule_entity_name || s.entity_id || "—"}${off}`;
    case "one_time":
      return task.due_date ? formatDate(task.due_date, lang) : t("one_time", lang);
    case "manual":
      return t("manual", lang);
    case "interval":
      return formatInterval(s.every, s.unit, lang);
  }
  // legacy / no nested schedule
  if (task.schedule_type === "one_time") return task.due_date ? formatDate(task.due_date, lang) : t("one_time", lang);
  if (task.schedule_type === "manual") return t("manual", lang);
  // Sensor-driven tasks have a trigger, not a calendar/interval — label them as
  // such instead of "—" (regression when the report moved to formatRecurrence).
  if (task.schedule_type === "sensor_based") return t("sensor_based", lang);
  return task.interval_days != null ? formatInterval(task.interval_days, task.interval_unit, lang) : "—";
}

/** Dispatch HA native "More Info" dialog for an entity. */
export function fireMoreInfo(ev: Event, entityId: string) {
  (ev.currentTarget as HTMLElement).dispatchEvent(
    new CustomEvent("hass-more-info", {
      detail: { entityId },
      bubbles: true,
      composed: true,
    })
  );
}

/** Native-input field scaffolding for dialogs rendered in the custom-panel
 * context, where <ha-textfield> is not registered (the documented
 * complete-dialog trap). Shared so the twin copies in confirm-dialog and
 * complete-dialog can't drift — they already had (12px vs 8px margins). */
export const nativeFieldStyles = css`
  .field { display: flex; flex-direction: column; gap: 4px; }
  /* The label of ms-textfield / ms-date-field: every field label reads alike. */
  .field-label { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }
  .field-input {
    padding: 8px 10px; font-size: 14px;
    background: var(--secondary-background-color, rgba(0,0,0,0.06));
    color: var(--primary-text-color);
    border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-md, 8px);
    font-family: inherit; width: 100%; box-sizing: border-box;
  }
  .field-input:focus { outline: none; border-color: var(--primary-color); }
`;

/** The form vocabulary of the larger dialogs (#216): a section per question
 *  with a heading that stands out while scrolling, one label style (the
 *  ms-textfield one), one help-text style, option rows (checkbox + text)
 *  and selects that look like the text fields next to them. Each dialog had
 *  grown its own sizes — 12 px labels next to 14 px ones, browser-default
 *  inputs between styled ones. Use with nativeFieldStyles. */
export const formStyles = css`
  .form-section { display: flex; flex-direction: column; gap: 12px; }
  .section-title {
    margin: 8px 0 0;
    padding-top: 14px;
    border-top: 1px solid var(--divider-color);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
    color: var(--primary-text-color);
  }
  .select-row { display: flex; flex-direction: column; gap: 4px; }
  .select-row > label,
  .field > label { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }
  .select-row select {
    padding: 8px 10px;
    font-size: 14px;
    font-family: inherit;
    background: var(--secondary-background-color, rgba(0,0,0,0.06));
    color: var(--primary-text-color);
    border: 1px solid var(--divider-color);
    border-radius: var(--ha-border-radius-md, 8px);
  }
  .select-row select:focus { outline: none; border-color: var(--primary-color); }
  /* #216 follow-up: the open list took the select's grey fill and the chosen
     entry the system blue. The entries carry the card's colors; where a
     select can be styled (appearance: base-select), the list and the chosen
     entry look like HA's own menus. */
  .select-row select option {
    background-color: var(--card-background-color, #fff);
    color: var(--primary-text-color);
  }
  @supports (appearance: base-select) {
    .select-row select,
    .select-row select::picker(select) {
      appearance: base-select;
    }
    .select-row select::picker(select) {
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-md, 8px);
      padding: 4px 0;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
    }
    .select-row select option {
      padding: 8px 12px;
    }
    .select-row select option:hover,
    .select-row select option:focus-visible {
      background-color: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
    }
    .select-row select option:checked {
      background-color: color-mix(in srgb, var(--primary-color) 15%, transparent);
      color: var(--primary-color);
    }
  }
  .field-help { font-size: 12px; color: var(--secondary-text-color); }
  .option-row,
  .req-option,
  .toggle-row,
  .checkbox-row,
  .pool-item {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    cursor: pointer;
  }
  .option-row input[type="checkbox"],
  .req-option input[type="checkbox"],
  .toggle-row input[type="checkbox"],
  .checkbox-row input[type="checkbox"],
  .pool-item input[type="checkbox"] { width: 16px; height: 16px; margin: 0; flex: none; cursor: pointer; }
`;

/** Household member avatar (#169 follow-up): initials in the member's
 *  palette colour. Part of sharedStyles (panel, card, dialogs) and pulled
 *  in on its own by surfaces with their own stylesheet (settings view). */
export const personStyles = css`
  .person-chip { display: inline-flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; vertical-align: middle; }
  .person-avatar {
    width: 22px; height: 22px; border-radius: 50%; flex: none;
    display: inline-flex; align-items: center; justify-content: center;
    background: var(--person-color, #546e7a); color: #fff;
    font-size: 10.5px; font-weight: 600; letter-spacing: 0.02em; line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .person-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  /* #232: everyone a shared task is for, the circles overlapping a little */
  .people-avatars { display: inline-flex; flex: none; }
  .people-avatars .person-avatar + .person-avatar {
    margin-inline-start: -5px;
    box-shadow: 0 0 0 1.5px var(--card-background-color, var(--primary-background-color, #fff));
  }
`;

/** #170: the muted reference-number chip ("#8.3") — shared by every surface. */
export const refStyles = css`
  .ref-chip {
    display: inline-block; font-size: 11.5px; font-weight: 500; line-height: 1; padding: 3px 6px;
    border-radius: var(--ha-border-radius-md, 8px); border: 1px solid var(--divider-color); color: var(--secondary-text-color);
    font-variant-numeric: tabular-nums; letter-spacing: .02em; vertical-align: middle; white-space: nowrap;
    user-select: all;
  }
  /* #189: "· Residual waste, Paper" after a calendar-driven task's name. */
  .event-titles { color: var(--secondary-text-color); font-weight: 400; }
`;

/** Home Assistant's dropdown sizes its menu to the longest item, and a long
 *  one ("Add sub-object: Move an existing object here" in German, 473 px)
 *  ran past a 390 px phone's edge and scrolled the page sideways (browser
 *  walkthrough 2026-12-13). Capped at the window, the label wraps. For every
 *  root that draws helpers/menu's renderHaMenu.
 *
 *  The menu caps itself with `max-width: var(--auto-size-available-width)
 *  !important`, and its popup fills that variable only when it sizes
 *  sideways, which ha-dropdown does not ask for (auto-size="vertical"): the
 *  cap is empty. A rule on the part cannot win against the menu's own
 *  !important (seen live on core 2026.10.4), the variable set on the host
 *  can. The part rule stays for a core whose menu has no such rule. The
 *  20 px are the popup's own distance to the window's edge, 10 px a side. */
export const haMenuStyles = css`
  ha-dropdown { --auto-size-available-width: calc(100vw - 20px); }
  ha-dropdown::part(menu) { max-width: calc(100vw - 20px); }
`;

export const sharedStyles = css`
  ${personStyles}
  ${refStyles}
  ${haMenuStyles}
  :host {
    --maint-ok-color: var(--success-color, #4caf50);
    --maint-due-soon-color: var(--warning-color, #ff9800);
    --maint-overdue-color: var(--error-color, #f44336);
    /* Theme-token first so it follows dark/custom themes (was a bare #ff5722,
       inconsistent with STATUS_COLORS.triggered which already tokenised it). */
    --maint-triggered-color: var(--deep-orange-color, #ff5722);
  }

  .status-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 500;
    color: white;
    white-space: nowrap;
    /* Fixed minimum so OK / Due Soon / Overdue / Triggered pills are uniform
       width in the task table — keeps the object-name column aligned. */
    min-width: 70px;
    box-sizing: border-box;
  }
  /* Shape icon so status is not conveyed by colour alone (accessibility). */
  .status-badge ha-icon,
  .status-badge ha-svg-icon { --mdc-icon-size: 14px; margin-left: -1px; }

  /* Light-background statuses (green/orange/grey) carry DARK text: white on
     them fails even the 3:1 WCAG UI-contrast floor (2.2–2.8:1), while the
     saturated statuses below keep white (≥3.1:1). Matches the calendar pills. */
  .status-badge.ok { background-color: var(--maint-ok-color); color: #000; }
  .status-badge.due_soon { background-color: var(--maint-due-soon-color); color: #000; }
  .status-badge.overdue { background-color: var(--maint-overdue-color); }
  .status-badge.triggered { background-color: var(--maint-triggered-color); }
  /* Completed one-time task ("done") — muted blue-grey. */
  .status-badge.done { background-color: var(--maint-done-color, #78909c); }
  /* D#203: a manual task without a due date — an outline in the muted grey of
     its "done 23 d ago", so it does not read as a green, on-schedule OK. */
  .status-badge.no_due { background-color: var(--maint-no-due-background, transparent); color: var(--secondary-text-color, #727272); box-shadow: inset 0 0 0 1px currentColor; }
  /* v2.10.0: archived (retire-but-retain) — neutral grey, clearly inert. */
  .status-badge.archived { background-color: var(--disabled-color, #9e9e9e); color: #000; }
  /* v2.20 (N3): paused — frozen but present, info blue. */
  .status-badge.paused { background-color: var(--info-color, #2196f3); }

  /* v1.4.7: 5-column grid so all 5 KPIs (Objects/Tasks/Overdue/Due Soon/
     Triggered) always stay in one row. The previous flex-wrap layout was
     wrapping the 5th item (Triggered, the widest label) onto its own row
     on narrow viewports because the natural width of the items pushed past
     the container width. Grid forces equal 1/5 distribution regardless of
     label length. */
  .stats-bar {
    display: grid;
    /* auto-fit instead of a fixed 5: with the budget feature on, two KPI
       tiles join the strip (#125) — and on narrow screens the tiles wrap
       instead of crushing. */
    grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
    gap: 16px;
    padding: 16px;
  }

  .stat-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
  }
  .stat-item .stat-label {
    /* Allow long labels to ellipsis rather than overflow the grid cell. */
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .stat-item.clickable { cursor: pointer; border-radius: 8px; padding: 4px 8px; transition: background 0.15s, box-shadow 0.15s; }
  .stat-item.clickable:hover { background: var(--secondary-background-color); }
  /* v2.1.0 — KPIs that map to a status filter highlight when active so the
     user can see at a glance which filter is on, even after scrolling away. */
  .stat-item.clickable.active {
    background: var(--secondary-background-color);
    box-shadow: inset 0 -3px 0 var(--primary-color);
  }

  .objects-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 16px;
    padding: 16px 0;
  }
  .object-card {
    padding: 16px;
    background: var(--card-background-color);
    border-radius: 8px;
    cursor: pointer;
    border: 1px solid var(--divider-color);
    transition: transform 0.15s, box-shadow 0.15s;
    /* Large installs (100+ objects): skip rendering off-screen cards. The
       intrinsic size keeps the scrollbar stable while they're skipped. */
    content-visibility: auto;
    contain-intrinsic-size: auto 120px;
  }
  .object-card:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
  /* The name, then its badges and the count: beside a short name, on a
     line of their own under a long one. One row squeezed both: the count
     broke into "5 / Aufgaben" beside a name on two lines, or the name
     broke inside a word. */
  .object-card-header { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
  .object-card-name { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; font-weight: 500; font-size: 16px; }
  .object-card-count { flex: none; white-space: nowrap; color: var(--secondary-text-color); font-size: 13px; }
  .object-card-header .doc-badge, .object-card-header .paused-badge { flex: none; margin-left: 0; }
  /* Room for the overdue dot in the top right corner: it sat on the last
     letter of the count in 30 of 36 cards (prod look 2026-11-23). */
  .object-card-overdue .object-card-header { padding-inline-end: 14px; }
  .object-card-meta { color: var(--secondary-text-color); font-size: 13px; margin-top: 4px; }
  .object-card-empty { color: var(--warning-color); font-size: 13px; margin-top: 8px; font-style: italic; }

  /* Overdue indicator dot on object cards (#35) */
  .object-card { position: relative; }
  /* #188: bulk select in the All-objects view */
  .object-card.bulk-selected, .objects-table-row.bulk-selected {
    outline: 2px solid var(--primary-color); outline-offset: -2px;
    background: color-mix(in srgb, var(--primary-color) 10%, transparent);
  }
  .object-card.selectable { padding-left: 44px; }
  .obj-bulk-check { position: absolute; top: 15px; left: 12px; z-index: 1; }
  .obj-bulk-check input, .oc-bulk input { width: 17px; height: 17px; cursor: pointer; accent-color: var(--primary-color); }
  .oc-bulk { width: 28px; }
  .obj-bulk-bar { margin: 0 0 12px; }
  .object-card-overdue { border-left: 3px solid var(--error-color); }
  .overdue-dot {
    position: absolute;
    top: 12px;
    right: 12px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--error-color);
    box-shadow: 0 0 0 2px var(--card-background-color);
  }

  /* #225: the objects inside an object — chips on its card that open them,
     and the objects table drawn as a tree. */
  .object-card-children { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .object-child-chip {
    display: inline-flex; align-items: center; gap: 5px;
    min-width: 0; max-width: 100%; min-height: 26px; padding: 2px 10px;
    font: inherit; font-size: 12px;
    border: 1px solid var(--divider-color); border-radius: 13px;
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.04));
    color: var(--primary-text-color);
    cursor: pointer;
  }
  .object-child-chip:hover { border-color: var(--primary-color); color: var(--primary-color); }
  .object-child-chip.overdue::before {
    content: ""; flex: none; width: 7px; height: 7px; border-radius: 50%;
    background: var(--error-color);
  }
  .object-child-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .object-child-count { flex: none; font-size: 11px; color: var(--secondary-text-color); }
  .object-child-count::before { content: "· "; }
  .object-tree-toggle {
    display: inline-flex; align-items: center; justify-content: center;
    width: 24px; height: 24px; margin: -2px 2px -2px 0; padding: 0;
    vertical-align: middle;
    border: none; border-radius: 50%; background: transparent;
    color: var(--secondary-text-color); cursor: pointer;
  }
  .object-tree-toggle:hover { background: var(--secondary-background-color, rgba(0, 0, 0, 0.06)); color: var(--primary-text-color); }
  .object-tree-toggle ha-icon { --mdc-icon-size: 18px; }
  .object-tree-spacer { display: inline-block; width: 26px; }
  .object-tree-count {
    margin-left: 6px; padding: 0 7px; border-radius: var(--ha-border-radius-lg, 12px);
    font-size: 12px; vertical-align: middle;
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
    color: var(--secondary-text-color);
  }
  .sub-objects-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
  /* Right-aligned even when the heading wraps on a phone, so the menu below
     it, anchored to its right edge, stays on screen. */
  .sub-object-add-wrap { position: relative; margin-left: auto; }
  .sub-object-menu { font-weight: normal; }
  .sub-object-menu .popup-menu-item ha-icon { color: var(--secondary-text-color); flex: none; }
  .popup-menu.sub-object-menu-head,
  :host([narrow]) .popup-menu.sub-object-menu-head { right: 0; left: auto; min-width: 256px; }
  .objects-grid.sub-objects { padding-top: 0; }

  /* Group-by collapsible sections (#35 + #36) */
  .group-section {
    margin: 12px 0;
    border: 1px solid var(--divider-color);
    border-radius: 8px;
    background: var(--card-background-color);
  }
  .group-section[open] { padding-bottom: 8px; }
  .group-section-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px;
    cursor: pointer;
    font-weight: 500;
    list-style: none;
    user-select: none;
  }
  .group-section-header::-webkit-details-marker { display: none; }
  .group-section-header::before {
    content: "▶";
    font-size: 10px;
    color: var(--secondary-text-color);
    transition: transform 0.15s;
  }
  .group-section[open] .group-section-header::before { transform: rotate(90deg); }
  .group-section-count {
    color: var(--secondary-text-color);
    font-size: 13px;
    font-weight: 400;
  }
  .group-section .objects-grid,
  .group-section .task-table {
    padding: 0 12px;
  }

  .empty-state-centered { text-align: center; padding: 32px 16px; }
  .empty-state-centered ha-button { margin-top: 16px; }

  .stat-value {
    font-size: 24px;
    /* Its own line height: with the font's, the strip grew by a pixel per
       line of tiles when Roboto replaced the fallback font, and the whole
       page below moved (cold load on a phone, 2026-11-23). */
    line-height: 1.2;
    font-weight: bold;
    color: var(--primary-text-color);
  }

  .stat-label {
    font-size: 12px;
    color: var(--secondary-text-color);
  }

  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px;
  }

  .card-header h1 {
    margin: 0;
    font-size: 20px;
    font-weight: 500;
  }

  .action-buttons {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .action-buttons ha-button {
    --ha-button-font-size: 13px;
  }

  .history-timeline { padding: 0 16px 16px; }

  .history-entry {
    display: flex;
    gap: 12px;
    padding: 8px 0;
    border-bottom: 1px solid var(--divider-color);
    /* Long histories: skip painting off-screen entries (flex, not subgrid, so
       safe — subgrid task rows can't use this without breaking alignment). */
    content-visibility: auto;
    contain-intrinsic-size: auto 48px;
  }
  .history-entry:last-child { border-bottom: none; }
  /* Dense variant (quick-actions dialog, overview "recent activities"):
     no status-icon column, tighter padding, smaller type. */
  .history-entry.compact {
    padding: 6px 0;
    font-size: 13px;
    contain-intrinsic-size: auto 40px;
  }
  .history-entry.compact .history-readings { font-size: 12px; }

  .history-icon {
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    color: white;
  }

  /* The background comes from HISTORY_TYPE_COLORS (renderers/history.ts). */

  .history-content { flex: 1; min-width: 0; }

  /* v2.2.0 — row holds the type label + the small Edit button */
  .history-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  /* v2.37 — marks completions the system recorded itself (trigger recovered).
     margin-right:auto keeps it left beside the type label while the edit
     button stays pinned right by the row's space-between. */
  .history-auto-badge {
    margin-right: auto;
    font-size: 11px;
    padding: 1px 8px;
    border-radius: var(--ha-border-radius-lg, 12px);
    background: var(--secondary-background-color);
    color: var(--secondary-text-color);
    white-space: nowrap;
  }
  /* #139 — names the cycle phase a completion recorded. Shares the auto-badge
     look; carries the left-pinning margin itself unless the auto badge (which
     already has it) follows. */
  .history-phase-badge {
    margin-right: auto;
    font-size: 11px;
    padding: 1px 8px;
    border-radius: var(--ha-border-radius-lg, 12px);
    background: var(--secondary-background-color);
    color: var(--secondary-text-color);
    white-space: nowrap;
  }
  .history-phase-badge:has(+ .history-auto-badge) {
    margin-right: 0;
  }
  /* D#321 — passed or failed, beside the entry's kind. The icon carries the
     colour and the shape; the word stays in the text colour. */
  .history-result {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-left: 8px;
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    vertical-align: middle;
  }
  .history-result ha-icon { --mdc-icon-size: 15px; }
  .history-result.passed ha-icon { color: var(--success-color, #4caf50); }
  .history-result.failed ha-icon { color: var(--error-color, #f44336); }
  /* #161 — a completion can carry several photos; thumbnails wrap. */
  .history-photos {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  /* #161 phase 2 — named readings of a completion: a compact
     name / value grid, wrapping into columns on wide screens. */
  .history-readings {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 280px));
    gap: 2px 24px;
    margin: 4px 0;
    font-size: 13px;
  }
  .history-reading {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }
  .history-reading-name {
    color: var(--secondary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .history-reading-value {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .history-edit-btn {
    background: transparent;
    color: var(--secondary-text-color);
    border: none;
    border-radius: 4px;
    padding: 4px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    transition: background 0.15s, color 0.15s;
  }
  .history-edit-btn:hover {
    background: var(--secondary-background-color);
    color: var(--primary-color);
  }
  .history-edit-btn ha-icon { --mdc-icon-size: 16px; }

  .history-date {
    font-size: 12px;
    color: var(--secondary-text-color);
  }

  /* A note keeps its line breaks — what was done, one line each (#202) —
     and a long link wraps instead of widening the card. */
  .history-notes { white-space: pre-wrap; overflow-wrap: anywhere; }
  .history-notes ha-markdown { white-space: normal; }

  .history-details {
    display: flex;
    gap: 12px;
    font-size: 13px;
    color: var(--secondary-text-color);
    margin-top: 4px;
  }
  .history-details .history-credit { color: var(--success-color, #4caf50); }

  /* History filter chips */
  .history-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
  }

  .filter-chip {
    display: inline-flex;
    align-items: center;
    padding: 4px 12px;
    border-radius: 16px;
    font-size: 12px;
    cursor: pointer;
    background: var(--secondary-background-color, #f5f5f5);
    color: var(--primary-text-color);
    border: 1px solid var(--divider-color);
    transition: all 0.2s;
    user-select: none;
  }

  .filter-chip:hover { background: var(--divider-color); }

  .filter-chip.active {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
    border-color: var(--primary-color);
  }

  .filter-chip.clear {
    font-style: italic;
    opacity: 0.7;
  }

  /* Cost/Duration history chart */
  .history-chart {
    width: 100%;
    height: 200px;
    display: block;
  }

  .chart-legend {
    display: flex;
    justify-content: center;
    gap: 16px;
    margin-top: 4px;
    font-size: 11px;
    color: var(--secondary-text-color);
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .legend-swatch {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 2px;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 48px 16px;
    color: var(--secondary-text-color);
  }

  .empty-state ha-svg-icon {
    --mdc-icon-size: 48px;
    margin-bottom: 16px;
  }

  /* Sparkline chart */
  .sparkline-container { position: relative; margin: 8px 0; }

  .sparkline-svg {
    width: 100%;
    height: 140px;
    display: block;
  }

  /* Trigger info card */
  .trigger-card {
    background: var(--card-background-color, #fff);
    border-radius: 12px;
    padding: 12px 16px;
    margin: 8px 0;
    border: 1px solid var(--divider-color);
  }

  /* Beta UI: the sensor rule as a Home Assistant card (renderers/sparkline.ts
     renderSensorRule) — rows as HA's entities card draws them: a 40 px state
     badge, 16 px gap, the name at 14 px with the condition below it, the
     state on the right; a tap opens more-info. */
  .sensor-rule-head {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
  }
  .sensor-rule-title {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    font-size: 16px;
    font-weight: 500;
  }
  .sensor-rule-sub { font-size: 12px; font-weight: 400; color: var(--secondary-text-color); }
  .sensor-rows { display: flex; flex-direction: column; margin: 0 -8px; }
  .sensor-row {
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 48px;
    padding: 4px 8px;
    border-radius: var(--ha-border-radius-lg, 12px);
    cursor: pointer;
  }
  .sensor-row:hover { background: var(--secondary-background-color); }
  .sensor-row:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  /* What a click opens and a key press too (helpers/keyboard): the ring of
     HA's buttons. No weight of its own, a place that draws another keeps it. */
  :where([role="button"]):focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; border-radius: 4px; }
  /* Names that end in an ellipsis are cut at their box, some at their row's. */
  .task-name:focus-visible, .today-task:focus-visible { outline-offset: -1px; }
  .sensor-badge { flex: none; }
  ha-icon.sensor-badge { width: 40px; display: flex; justify-content: center; color: var(--state-icon-color); }
  .sensor-info { flex: 1; min-width: 0; }
  .sensor-name { font-size: 14px; color: var(--primary-text-color); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sensor-cond { font-size: 12px; color: var(--secondary-text-color); overflow-wrap: anywhere; }
  .sensor-state { flex: none; max-width: 45%; font-size: 14px; color: var(--primary-text-color); text-align: end; overflow-wrap: anywhere; }
  /* The sensor's recent course (renderSensorTrend), like HA's tile trend graph. */
  .sensor-trend { flex: none; width: 88px; height: 28px; overflow: visible; }
  .sensor-trend-line { fill: none; stroke: var(--primary-color); stroke-width: 1.5; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
  .sensor-trend-area { fill: var(--primary-color); opacity: 0.12; stroke: none; }
  .sensor-trend-limit { stroke: var(--error-color, #db4437); stroke-width: 1; stroke-dasharray: 3 3; vector-effect: non-scaling-stroke; opacity: 0.8; }
  .sensor-trend.past .sensor-trend-line { stroke: var(--error-color, #db4437); }
  .sensor-trend.past .sensor-trend-area { fill: var(--error-color, #db4437); }
  @media (max-width: 420px) { .sensor-trend { width: 56px; } }
  .sensor-rule-foot { display: flex; justify-content: flex-end; margin-top: 4px; }
  .sensor-rule-more { color: var(--primary-color); font-size: 14px; font-weight: 500; text-decoration: none; }
  .sensor-rule-more:hover { text-decoration: underline; }
  /* A template rule on the task page: its text as written (fixed-width,
     wrapping, a capped height that scrolls), then what it says now. */
  .template-rule-text {
    margin: 0 0 8px;
    padding: 8px 10px;
    max-height: 160px;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-family: var(--code-font-family, monospace);
    font-size: 13px;
    line-height: 1.4;
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
    border-radius: var(--ha-border-radius-md, 8px);
  }
  .template-rule-verdict { font-size: 14px; }
  .template-rule-problem { font-size: 14px; color: var(--warning-color, #ff9800); overflow-wrap: anywhere; }

  .entity-link {
    cursor: pointer;
    text-decoration: underline dotted;
    text-underline-offset: 2px;
  }
  .entity-link:hover {
    color: var(--primary-color);
    text-decoration: underline solid;
  }

  /* Counter progress ("8,507 / 15,000 km · 57 %" + bar) */
  .counter-progress { margin: 6px 0 4px; }
  .counter-progress-nums {
    display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap;
  }
  .counter-progress-main { font-size: 26px; font-weight: 700; color: var(--primary-text-color); }
  .counter-progress-target { font-size: 15px; font-weight: 500; color: var(--secondary-text-color); }
  .counter-progress-pct { font-size: 15px; font-weight: 700; }
  .counter-progress-pct.ok { color: var(--success-color, #4caf50); }
  .counter-progress-pct.near { color: var(--warning-color, #ff9800); }
  .counter-progress-pct.over { color: var(--error-color, #f44336); }
  .counter-progress-bar {
    height: 8px; border-radius: 4px; margin: 6px 0 4px; overflow: hidden;
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.08));
  }
  .counter-progress-fill { height: 100%; border-radius: 4px; transition: width 0.3s ease; }
  .counter-progress-fill.ok { background: var(--success-color, #4caf50); }
  .counter-progress-fill.near { background: var(--warning-color, #ff9800); }
  .counter-progress-fill.over { background: var(--error-color, #f44336); }
  .counter-progress-caption { font-size: 12px; color: var(--secondary-text-color); }

  /* Note under a chart that fell back to sparse maintenance-event values */
  .chart-note {
    display: flex; align-items: center; gap: 6px; margin-top: 2px;
    font-size: 12px; color: var(--secondary-text-color);
  }
  .chart-note ha-icon { --mdc-icon-size: 15px; flex: none; }

  /* Row action buttons */
  .row-actions {
    display: flex;
    gap: 0;
    flex-shrink: 0;
    margin-left: auto;
  }

  /* A glyph button in a row (the card's check, the table's QR code): a
     plain button drawn like an ha-icon-button, which is far too heavy to
     create per row (perf 2026-11-05). */
  .row-icon-btn {
    align-items: center;
    justify-content: center;
    flex: none;
    box-sizing: border-box;
    width: var(--ha-icon-button-size, 48px);
    height: var(--ha-icon-button-size, 48px);
    padding: 0;
    border: none;
    border-radius: 50%;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .row-icon-btn:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
  .row-icon-btn:active { background: color-mix(in srgb, currentColor 20%, transparent); }
  .row-icon-btn:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  .row-icon-btn:disabled { opacity: 0.38; cursor: default; background: none; }

  /* D#250: only its sensor completes the task — a word instead of buttons. */
  .row-actions .self-completing {
    align-self: center;
    padding: 0 8px;
    font-size: 12px;
    color: var(--secondary-text-color);
    white-space: nowrap;
  }

  /* Days bar for overview */
  .due-cell {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    min-width: 90px;
    gap: 2px;
  }

  .due-text { font-size: 13px; }
  /* The cell is right-aligned; a date that wraps in a narrow column
     ("63 d / overdue") ends flush right like the bar and the value under it,
     instead of starting each line at a different spot from row to row. */
  .due-cell .due-text { text-align: end; }
  /* D#203: a task without a due date shows when it was last done — muted,
     so it never reads as a status. */
  .due-text.last-done { color: var(--secondary-text-color); }

  .days-bar {
    width: 100%;
    height: 3px;
    background: var(--divider-color);
    border-radius: 2px;
    overflow: hidden;
  }

  .days-bar-fill {
    height: 100%;
    border-radius: 2px;
    transition: width 0.3s;
  }

  /* Trigger progress bar (overview rows). width:100% — the due-cell doesn't
     stretch its children (align-items: flex-end), so without it the bar
     shrinks to its label and reads shorter than the days-bar in other rows. */
  .trigger-progress {
    display: flex;
    flex-direction: column;
    gap: 2px;
    /* #150 follow-up (2026-08-31, maisun's mobile screenshot): the box used
       to carry min-width: 90px — in the narrow grid the due column is
       fit-content(100px) and right-aligned, so on cells narrower than 90px
       the box overhung LEFT across the object name. It now tracks the cell
       with no floor, and the label ellipsizes inside. */
    align-self: stretch;
    max-width: 100%;
    min-width: 0;
    width: 100%;
  }

  .trigger-progress-bar {
    width: 100%;
    height: 6px;
    background: var(--divider-color);
    border-radius: 3px;
    overflow: hidden;
  }

  .trigger-progress-fill {
    height: 100%;
    border-radius: 2px;
    transition: width 0.3s;
  }

  .trigger-progress-label {
    font-size: 12px;
    color: var(--secondary-text-color);
    text-align: right;
    max-width: 100%;
    white-space: nowrap;
    /* The text ellipsizes, the trend arrow keeps its place: inline, the
       arrow pushed the unit out on a phone ("100.0 / 100 …", trigger check
       2026-10-16). */
    display: flex;
    justify-content: flex-end;
    min-width: 0;
  }
  .trigger-progress-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tp-num, .tp-unit { white-space: nowrap; }

  /* #150 follow-up: 3-state trend arrow — replaces the sparkline on
     narrow/tight rows (panel-styles toggles visibility per regime). */
  .trend-arrow {
    display: none;
    flex: none;
    align-self: flex-end; /* after the unit when it wrapped to a second line */
    font-style: normal;
    font-weight: 700;
    margin-left: 4px;
  }
  .trend-approaching { color: var(--warning-color, #ff9800); }
  .trend-stable { color: var(--secondary-text-color); }
  .trend-easing { color: var(--success-color, #4caf50); }


  /* Days progress bar (detail view) */
  .days-progress {
    margin: 8px 0 16px;
    padding: 12px 16px;
    background: var(--card-background-color, #fff);
    border-radius: 12px;
    border: 1px solid var(--divider-color);
  }

  .days-progress-labels {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    color: var(--secondary-text-color);
    margin-bottom: 6px;
  }

  .days-progress-bar {
    width: 100%;
    height: 6px;
    background: var(--divider-color);
    border-radius: 3px;
    overflow: hidden;
  }

  .days-progress-fill {
    height: 100%;
    border-radius: 3px;
    transition: width 0.3s;
  }

  .days-progress-text {
    font-size: 13px;
    font-weight: 500;
    text-align: center;
    margin-top: 6px;
    color: var(--primary-text-color);
  }

  /* Mini-sparkline in overview rows */
  .mini-sparkline {
    width: 60px;
    /* Same class of bug as the trigger-progress floor (#150 follow-up): in
       due cells narrower than the fixed width the right-aligned SVG used to
       overhang LEFT (phone-360 sweep). preserveAspectRatio="none" lets it
       just squeeze. */
    max-width: 100%;
    height: 20px;
    display: block;
    margin-top: 2px;
    opacity: 0.7;
  }

  /* Overflow indicator for overdue progress bars */
  .days-bar-fill.overflow,
  .days-progress-fill.overflow,
  .trigger-progress-fill.overflow {
    background-image: repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 3px,
      rgba(255,255,255,0.2) 3px,
      rgba(255,255,255,0.2) 6px
    );
    animation: overflow-pulse 2s ease-in-out infinite;
  }

  @keyframes overflow-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.7; }
  }

  /* Budget KPI tiles in the stats strip (#125) — replaced the full-width
     budget-bars row. The spent amount inherits .stat-value's full 24px bold
     so the budget tiles read exactly like the other KPI chips (user report
     2026-08-24: the old 15px override made them visibly smaller); only the
     "/ max" suffix stays secondary. */
  .stat-item.budget-tile .budget-tile-value {
    white-space: nowrap;
  }
  /* The counts beside them are buttons with 4 px of padding: without it
     the two amounts stood 4 px higher than the five counts. */
  .stat-item.budget-tile { padding: 4px 8px; }
  /* The "/ max" ratio is its OWN small line between value and bar — inline
     it overflowed the ~150px grid cell into the neighbouring tile once the
     value took the full 24px. */
  .budget-tile-max {
    font-size: 11px;
    line-height: 1.2;
    color: var(--secondary-text-color);
    white-space: nowrap;
  }
  .budget-tile-bar {
    width: 100%;
    max-width: 130px;
    height: 4px;
    border-radius: 2px;
    background: var(--divider-color);
    overflow: hidden;
    margin-top: 5px;
  }
  .budget-tile-bar > div {
    height: 100%;
    border-radius: 2px;
    transition: width 0.3s;
  }

  /* Groups section */
  .groups-section {
    padding: 8px 16px 16px;
  }

  .groups-section h3 {
    font-size: 14px;
    font-weight: 500;
    color: var(--secondary-text-color);
    margin: 0 0 8px;
  }

  .groups-grid {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }

  .group-card {
    background: var(--card-background-color, #fff);
    border: 1px solid var(--divider-color);
    border-radius: 12px;
    padding: 12px 16px;
    min-width: 180px;
    flex: 1;
    max-width: 300px;
    cursor: default;
  }

  .group-card-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
  }

  .group-card-name {
    font-weight: 500;
    font-size: 14px;
    margin-bottom: 4px;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .group-card-actions {
    display: flex;
    flex-shrink: 0;
    gap: 0;
  }
  .group-card-actions ha-icon-button {
    display: inline-flex;
    --ha-icon-button-size: 28px;
    --mdc-icon-button-size: 28px;
    --mdc-icon-size: 16px;
    color: var(--secondary-text-color);
  }

  .groups-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }
  .groups-header h3 { margin: 0; }

  .seasonal-actions {
    display: flex;
    justify-content: flex-end;
    padding: 4px 0;
  }

  .group-card-desc {
    font-size: 12px;
    color: var(--secondary-text-color);
    margin-bottom: 8px;
  }

  .group-card-tasks {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .group-task-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    padding: 2px 8px;
    border-radius: var(--ha-border-radius-lg, 12px);
    background: var(--secondary-background-color, #f5f5f5);
    color: var(--primary-text-color);
    max-width: 100%;
    overflow-wrap: anywhere;
  }

  /* Adaptive scheduling suggestion badge */
  .suggestion-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 16px;
    font-size: 12px;
    font-weight: 500;
    background: var(--info-color, #2196f3);
    color: white;
    margin-left: 8px;
  }

  .suggestion-actions {
    display: flex;
    gap: 8px;
    margin-top: 8px;
  }

  .suggestion-actions ha-button {
    --ha-button-font-size: 12px;
  }

  .confidence-dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .confidence-dot.low { background: var(--secondary-text-color); }
  .confidence-dot.medium { background: var(--warning-color, #ff9800); }
  .confidence-dot.high { background: var(--success-color, #4caf50); }

  /* (The complete-dialog's .feedback-* rules live in complete-dialog.ts —
     this sheet carried a dead byte-identical copy until the 2026-08 drift
     audit; complete-dialog never imports sharedStyles.) */

  /* Seasonal chart */
  .seasonal-chart {
    padding: 12px 16px;
    margin: 8px 0;
    background: var(--card-background-color, #fff);
    border-radius: 12px;
    border: 1px solid var(--divider-color);
  }

  .seasonal-chart-title {
    font-size: 13px;
    font-weight: 500;
    color: var(--secondary-text-color);
    margin-bottom: 8px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .seasonal-chart-title .source-tag {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 8px;
    background: var(--secondary-background-color, #f5f5f5);
    color: var(--secondary-text-color);
    font-weight: 400;
  }

  .seasonal-chart svg {
    width: 100%;
    height: 100px;
    display: block;
  }

  .seasonal-labels {
    display: flex;
    justify-content: space-between;
    padding: 0 2px;
    margin-top: 4px;
  }

  .seasonal-label {
    font-size: 10px;
    color: var(--secondary-text-color);
    text-align: center;
    flex: 1;
  }

  .seasonal-label.active-month {
    font-weight: 700;
    color: var(--primary-color);
  }

  .seasonal-factor-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: var(--ha-border-radius-lg, 12px);
    font-size: 11px;
    font-weight: 500;
    background: var(--secondary-background-color, #f5f5f5);
    color: var(--secondary-text-color);
    margin-left: 6px;
  }

  .seasonal-factor-tag.short {
    background: rgba(76, 175, 80, 0.15);
    color: var(--success-color, #4caf50);
  }

  .seasonal-factor-tag.long {
    background: rgba(255, 152, 0, 0.15);
    color: var(--warning-color, #ff9800);
  }

  /* --- Sensor Prediction Section (Phase 3) --- */

  .prediction-section {
    margin: 16px 0;
    padding: 12px 16px;
    background: var(--card-background-color, #fff);
    border-radius: 12px;
    border: 1px solid var(--divider-color, #e0e0e0);
  }

  /* Text in the theme's text colour, the warning colour on the icon, as HA's
     own warning alert does: orange on light orange read at 1.75:1. */
  .prediction-urgency-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    margin-bottom: 12px;
    border-radius: 8px;
    background: rgba(255, 152, 0, 0.15);
    color: var(--primary-text-color);
    font-size: 13px;
    font-weight: 500;
  }
  .prediction-urgency-banner ha-svg-icon {
    --mdc-icon-size: 18px;
    flex-shrink: 0;
    color: var(--warning-color, #ff9800);
  }

  .prediction-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--primary-text-color);
    margin-bottom: 10px;
  }
  .prediction-title ha-svg-icon {
    --mdc-icon-size: 16px;
    color: var(--primary-color);
  }

  .prediction-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .prediction-item {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--secondary-text-color);
  }
  .prediction-item ha-svg-icon {
    --mdc-icon-size: 14px;
    color: var(--secondary-text-color);
    flex-shrink: 0;
  }

  .prediction-label {
    font-weight: 500;
  }

  .prediction-value {
    font-weight: 600;
    color: var(--primary-text-color);
  }
  .prediction-value.rising { color: var(--error-color, #f44336); }
  .prediction-value.falling { color: var(--info-color, #2196f3); }
  .prediction-value.stable { color: var(--success-color, #4caf50); }
  /* Mixed toward the text colour: plain warning orange on a light card read
     at 1.96:1 for the bold "~1 day" (4.5:1 wanted); the hue stays. */
  .prediction-value.exceeded { color: color-mix(in srgb, var(--error-color, #f44336) 70%, var(--primary-text-color, #212121)); font-weight: 700; }
  .prediction-value.urgent { color: color-mix(in srgb, var(--warning-color, #ff9800) 55%, var(--primary-text-color, #212121)); font-weight: 700; }

  .prediction-rate {
    font-size: 11px;
    opacity: 0.7;
    font-family: monospace;
  }

  .prediction-date {
    font-size: 11px;
    opacity: 0.7;
  }

  .prediction-cycles {
    font-size: 11px;
    opacity: 0.7;
  }

  .prediction-entity {
    font-size: 10px;
    opacity: 0.6;
    font-family: monospace;
  }

  /* --- Weibull Reliability Section (Phase 4) --- */

  .weibull-section {
    margin: 16px 0;
    padding: 12px 16px;
    background: var(--card-background-color, #fff);
    border-radius: 12px;
    border: 1px solid var(--divider-color, #e0e0e0);
  }

  .weibull-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--primary-text-color);
    margin-bottom: 10px;
  }
  .weibull-title ha-svg-icon {
    --mdc-icon-size: 16px;
    color: var(--primary-color);
  }

  .weibull-chart svg {
    width: 100%;
    height: 160px;
    display: block;
  }

  .weibull-info-row {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    margin-top: 10px;
  }

  .weibull-info-item {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--secondary-text-color);
  }

  .weibull-info-value {
    font-weight: 600;
    color: var(--primary-text-color);
  }

  /* Beta interpretation badge */
  .beta-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 10px;
    border-radius: 12px;
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
  }
  .beta-badge ha-svg-icon {
    --mdc-icon-size: 14px;
  }

  .beta-badge.early_failures {
    background: rgba(244, 67, 54, 0.15);
    color: var(--error-color, #f44336);
  }
  .beta-badge.random_failures {
    background: var(--secondary-background-color, #f5f5f5);
    color: var(--secondary-text-color);
  }
  .beta-badge.wear_out {
    background: rgba(255, 152, 0, 0.15);
    color: var(--warning-color, #ff9800);
  }
  .beta-badge.highly_predictable {
    background: rgba(76, 175, 80, 0.15);
    color: var(--success-color, #4caf50);
  }

  /* Confidence interval range bar */
  .confidence-range {
    margin-top: 12px;
  }

  .confidence-range-title {
    font-size: 12px;
    font-weight: 500;
    color: var(--secondary-text-color);
    margin-bottom: 6px;
  }

  .confidence-bar {
    position: relative;
    width: 100%;
    height: 8px;
    background: var(--divider-color, #e0e0e0);
    border-radius: 4px;
    overflow: visible;
  }

  .confidence-fill {
    position: absolute;
    height: 100%;
    border-radius: 4px;
    background: var(--primary-color, #03a9f4);
    opacity: 0.25;
  }

  .confidence-marker {
    position: absolute;
    top: -4px;
    width: 3px;
    height: 16px;
    border-radius: 1px;
    transform: translateX(-50%);
  }
  .confidence-marker.recommended {
    background: var(--success-color, #4caf50);
  }
  .confidence-marker.current {
    background: var(--primary-color, #03a9f4);
  }

  .confidence-labels {
    display: flex;
    justify-content: space-between;
    margin-top: 4px;
  }

  .confidence-text {
    font-size: 10px;
    color: var(--secondary-text-color);
  }
  .confidence-text.low {
    text-align: left;
  }
  .confidence-text.high {
    text-align: right;
  }

  .task-disabled { opacity: 0.5; }
  .badge-disabled {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 8px;
    background: var(--disabled-color, #9e9e9e);
    color: white;
  }

  /* ── Shared responsive styles (panel + card) ── */
  @media (max-width: 600px) {
    .due-cell { min-width: 70px; }

    .trigger-card { padding: 10px 12px; }

    .prediction-grid { flex-direction: column; gap: 8px; }

    .weibull-info-row { flex-direction: column; gap: 8px; }

    /* Budget tiles on narrow screens (#125): the spent amount keeps the
       full chip size (consistency, user report 2026-08-24); the "/ max"
       suffix is hidden instead — the bar and the title carry the ratio. */
    .budget-tile-max { display: none; }

    /* #206 — one group per row. flex: 1 with min-width 0 put every group
       into ONE row: three groups were 96 px each on a 360 px phone, and the
       delete button of one lay over the next group. The buttons get the
       same 44 px targets as the task rows, apart from each other; the
       negative margin lets them reach into the card's padding instead of
       pushing the tasks down. Not to the right: reaching 8 px past the head
       there made the head wider than its card (clip check 2026-11-01). */
    .group-card { flex: 1 1 100%; min-width: 0; max-width: 100%; }
    .group-card-actions { gap: 8px; margin: -8px 0; }
    .group-card-actions ha-icon-button {
      --ha-icon-button-size: 44px;
      --mdc-icon-button-size: 44px;
      --mdc-icon-size: 22px;
    }

    .filter-chip { padding: 6px 12px; font-size: 13px; }

    .history-details { flex-wrap: wrap; gap: 6px; }

    .sparkline-container { max-width: 100%; overflow: hidden; }
    .sparkline-svg { height: 100px; }

    /* #150 — phones get a FIXED 10-track grid instead of auto-fit: the five
       KPI tiles span 2 tracks each (= one full row on any width ≥ 320 px),
       the two budget tiles span 5 each (= a full second row). auto-fit with
       a px floor rewrapped to 3-4 columns on 360-412 px phones and left one
       or two tiles orphaned on their own row. */
    .stats-bar { grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 6px; padding: 12px; }
    /* min-width: 0 (NOT a fixed floor) — a fixed min-width re-enables the
       grid's auto minimum, so the 5 KPI tracks couldn't shrink below their
       label text and the last KPI clipped off-screen on phones (the header
       only *looked* cut — .content scrolls sideways, but nothing hints so).
       With 0 the tracks compress and the labels wrap to a second line. */
    .stat-item { min-width: 0; grid-column: span 2; }
    .stat-item.budget-tile { grid-column: span 5; }
    .stat-item.clickable { padding: 4px 2px; }
    /* ~60 px tracks: multi-word labels wrap at the space, single overlong
       words (nl "Achterstallig") hyphenate where the browser can and hard-
       break as the last resort — never clip. */
    .stat-item .stat-label { font-size: 11px; white-space: normal; text-align: center; line-height: 1.2; hyphens: auto; overflow-wrap: anywhere; }
    .stat-value { font-size: 20px; }
  }
`;
