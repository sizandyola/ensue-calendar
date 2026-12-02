/**
 * Pattern formatting and parsing (PRD SH-2), e.g. `M/d/yyyy`, `MM/dd/yyyy hh:mm a`.
 *
 * | Token | Meaning | Example |
 * |---|---|---|
 * | `yyyy` / `yy` | year, 4 / 2 digits | 2026 / 26 |
 * | `MMMM` / `MMM` / `MM` / `M` | month name / short name / 2-digit / number | December / Dec / 03 / 3 |
 * | `dd` / `d` | day of month | 05 / 5 |
 * | `EEEE` / `EEE` | weekday name / short name | Wednesday / Wed |
 * | `HH` / `H` | hour 0–23 | 09 / 9 |
 * | `hh` / `h` | hour 1–12 | 09 / 9 |
 * | `mm` / `m` | minute | 05 / 5 |
 * | `ss` / `s` | second | 07 / 7 |
 * | `a` | AM/PM marker of the locale | PM |
 * | `'text'` | literal text (`''` for a quote) | |
 */
import { getDayPeriods, getMonthNames, getWeekdayNames } from "./intl";

type Token =
  | "yyyy"
  | "yy"
  | "MMMM"
  | "MMM"
  | "MM"
  | "M"
  | "dd"
  | "d"
  | "EEEE"
  | "EEE"
  | "HH"
  | "H"
  | "hh"
  | "h"
  | "mm"
  | "m"
  | "ss"
  | "s"
  | "a";

type Part = { token: Token } | { literal: string };

const TOKEN_RE = /yyyy|yy|MMMM|MMM|MM|M|dd|d|EEEE|EEE|HH|H|hh|h|mm|m|ss|s|a|'(?:[^']|'')*'|./g;
const partsCache = new Map<string, Part[]>();

function tokenize(pattern: string): Part[] {
  let parts = partsCache.get(pattern);
  if (parts) return parts;
  parts = [];
  for (const [m] of pattern.matchAll(TOKEN_RE)) {
    if (m.startsWith("'") && m.length > 1) {
      parts.push({ literal: m === "''" ? "'" : m.slice(1, -1).replaceAll("''", "'") });
    } else if (/^[yMdEHhmsa]/.test(m) && m !== "'") {
      parts.push({ token: m as Token });
    } else {
      const last = parts.at(-1);
      if (last && "literal" in last) last.literal += m;
      else parts.push({ literal: m });
    }
  }
  partsCache.set(pattern, parts);
  return parts;
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** Format `date` with a pattern. Names and AM/PM come from `locale`. */
export function formatDate(date: Date, pattern: string, locale = "en-US"): string {
  const h = date.getHours();
  return tokenize(pattern)
    .map((part) => {
      if ("literal" in part) return part.literal;
      switch (part.token) {
        case "yyyy":
          return pad(date.getFullYear(), 4);
        case "yy":
          return pad(date.getFullYear() % 100);
        case "MMMM":
          return getMonthNames(locale, "long")[date.getMonth()];
        case "MMM":
          return getMonthNames(locale, "short")[date.getMonth()];
        case "MM":
          return pad(date.getMonth() + 1);
        case "M":
          return String(date.getMonth() + 1);
        case "dd":
          return pad(date.getDate());
        case "d":
          return String(date.getDate());
        case "EEEE":
          return getWeekdayNames(locale, "long")[date.getDay()];
        case "EEE":
          return getWeekdayNames(locale, "short")[date.getDay()];
        case "HH":
          return pad(h);
        case "H":
          return String(h);
        case "hh":
          return pad(h % 12 || 12);
        case "h":
          return String(h % 12 || 12);
        case "mm":
          return pad(date.getMinutes());
        case "m":
          return String(date.getMinutes());
        case "ss":
          return pad(date.getSeconds());
        case "s":
          return String(date.getSeconds());
        case "a":
          return getDayPeriods(locale)[h < 12 ? 0 : 1];
      }
    })
    .join("");
}

export interface ParseOptions {
  locale?: string;
  /** Supplies the parts the pattern lacks (e.g. the date for `h:mm a`). Defaults to today at 00:00. */
  reference?: Date;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Intl output uses no-break spaces (e.g. es-ES "p. m."); typed text uses normal ones. */
const normSpaces = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
const namesRe = (names: string[]) =>
  `(${[...names]
    .map(normSpaces)
    .sort((a, b) => b.length - a.length)
    .map(escapeRe)
    .join("|")})`;

/**
 * Parse `text` with a pattern; returns `null` when it does not match or names an impossible date
 * (Feb 30, hour 25, …). Numeric fields accept 1–2 digits whatever the token width, so typing
 * `1/5/2026` into `MM/dd/yyyy` works (DP-3). Names and AM/PM match case-insensitively.
 */
export function parseDate(text: string, pattern: string, options: ParseOptions = {}): Date | null {
  const locale = options.locale ?? "en-US";
  const parts = tokenize(pattern);
  const fields: Token[] = [];
  let source = "^\\s*";
  for (const part of parts) {
    if ("literal" in part) {
      source += part.literal.trim() === "" ? "\\s*" : `\\s*${escapeRe(part.literal.trim())}\\s*`;
      continue;
    }
    fields.push(part.token);
    switch (part.token) {
      case "yyyy":
        source += "(\\d{4})";
        break;
      case "yy":
        source += "(\\d{2})";
        break;
      case "MMMM":
        source += namesRe(getMonthNames(locale, "long"));
        break;
      case "MMM":
        source += namesRe(getMonthNames(locale, "short"));
        break;
      case "EEEE":
        source += namesRe(getWeekdayNames(locale, "long"));
        break;
      case "EEE":
        source += namesRe(getWeekdayNames(locale, "short"));
        break;
      case "a":
        // Locale markers plus plain ASCII am/pm (typed on any keyboard, e.g. "pm" for es-ES "p. m.").
        source += namesRe([...getDayPeriods(locale), "a.m.", "p.m.", "am", "pm"]);
        break;
      default:
        source += "(\\d{1,2})";
    }
  }
  const match = new RegExp(source + "\\s*$", "i").exec(normSpaces(text));
  if (!match) return null;

  const ref = options.reference ?? new Date(new Date().setHours(0, 0, 0, 0));
  let year = ref.getFullYear();
  let month = ref.getMonth();
  let day = ref.getDate();
  let hour = 0;
  let minute = 0;
  let second = 0;
  let pm: boolean | null = null;
  let hour12 = false;
  const hasDate = fields.some((f) => /^[yMd]/.test(f));
  const hasTime = fields.some((f) => /^[Hhms]/.test(f));
  if (!hasDate && !hasTime) return null; // time-only patterns keep the reference day

  const lower = (s: string) => normSpaces(s).toLocaleLowerCase(locale);
  for (let i = 0; i < fields.length; i++) {
    const raw = match[i + 1];
    const n = Number(raw);
    switch (fields[i]) {
      case "yyyy":
        year = n;
        break;
      case "yy":
        year = 2000 + n;
        break;
      case "MMMM":
        month = getMonthNames(locale, "long").map(lower).indexOf(lower(raw));
        break;
      case "MMM":
        month = getMonthNames(locale, "short").map(lower).indexOf(lower(raw));
        break;
      case "MM":
      case "M":
        if (n < 1 || n > 12) return null;
        month = n - 1;
        break;
      case "dd":
      case "d":
        if (n < 1 || n > 31) return null;
        day = n;
        break;
      case "HH":
      case "H":
        if (n > 23) return null;
        hour = n;
        break;
      case "hh":
      case "h":
        if (n < 1 || n > 12) return null;
        hour = n % 12;
        hour12 = true;
        break;
      case "mm":
      case "m":
        if (n > 59) return null;
        minute = n;
        break;
      case "ss":
      case "s":
        if (n > 59) return null;
        second = n;
        break;
      case "a":
        pm = lower(raw) === lower(getDayPeriods(locale)[1]) || /^p\.?m\.?$/i.test(raw);
        break;
      // EEE / EEEE are informational and not validated against the date
    }
  }
  if (hour12 && pm) hour += 12;

  const result = new Date(year, month, day, hour, minute, second, 0);
  // Reject roll-over (Feb 30 → Mar 2). A wall-clock time skipped by DST is shifted by the runtime.
  if (result.getFullYear() !== year || result.getMonth() !== month || result.getDate() !== day) return null;
  return result;
}
