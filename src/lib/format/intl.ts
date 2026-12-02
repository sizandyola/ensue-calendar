/** Cached `Intl` helpers (PRD SH-2). Creating formatters is expensive; components call these per cell. */

const formatterCache = new Map<string, Intl.DateTimeFormat>();

export function getDateTimeFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let fmt = formatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, options);
    formatterCache.set(key, fmt);
  }
  return fmt;
}

/** Locale-aware formatting through `Intl.DateTimeFormat`. */
export function formatIntl(date: Date, options: Intl.DateTimeFormatOptions, locale = "en-US"): string {
  return getDateTimeFormat(locale, options).format(date);
}

const namesCache = new Map<string, string[]>();

function cached(key: string, build: () => string[]): string[] {
  let names = namesCache.get(key);
  if (!names) {
    names = build();
    namesCache.set(key, names);
  }
  return names;
}

/** Month names January … December for `locale`. */
export function getMonthNames(locale = "en-US", width: "long" | "short" | "narrow" = "long"): string[] {
  return cached(`m|${locale}|${width}`, () => {
    const fmt = getDateTimeFormat(locale, { month: width });
    return Array.from({ length: 12 }, (_, m) => fmt.format(new Date(2026, m, 1)));
  });
}

/** Weekday names, index 0 = Sunday, for `locale`. */
export function getWeekdayNames(locale = "en-US", width: "long" | "short" | "narrow" = "long"): string[] {
  return cached(`w|${locale}|${width}`, () => {
    const fmt = getDateTimeFormat(locale, { weekday: width });
    // 2026-02-01 is a Sunday
    return Array.from({ length: 7 }, (_, d) => fmt.format(new Date(2026, 1, 1 + d)));
  });
}

/** AM/PM markers for `locale` (falls back to "AM"/"PM" when the locale has none). */
export function getDayPeriods(locale = "en-US"): [string, string] {
  const [am, pm] = cached(`p|${locale}`, () => {
    const fmt = getDateTimeFormat(locale, { hour: "numeric", hour12: true });
    const period = (h: number) => fmt.formatToParts(new Date(2026, 0, 1, h)).find((p) => p.type === "dayPeriod")?.value;
    return [period(9) ?? "AM", period(21) ?? "PM"];
  });
  return [am, pm];
}

/** The locale's preferred first day of week (0 = Sunday), or `fallback` when the runtime cannot tell (SH-3). */
export function getLocaleFirstDayOfWeek(locale = "en-US", fallback = 0): number {
  try {
    const loc = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const info = loc.getWeekInfo?.() ?? loc.weekInfo;
    return info ? info.firstDay % 7 : fallback; // Intl uses 1 = Monday … 7 = Sunday
  } catch {
    return fallback;
  }
}
