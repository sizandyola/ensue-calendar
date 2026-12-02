/**
 * Global defaults and per-instance resolution (PRD SH-1 – SH-3, SH-6). Framework-free: components subscribe
 * to changes so a language switch at runtime re-renders every mounted element.
 */
import type { CalendarTheme } from "../../types";
import type { DayOfWeek } from "../date/math";
import { getLocaleFirstDayOfWeek } from "../format/intl";
import { DEFAULT_LABELS, type CalendarLabels, type PresetLabels } from "./labels";

export interface CalendarDefaults {
  /** BCP 47 locale for names and `Intl` formatting. */
  locale: string;
  /** 0 = Sunday … 6 = Saturday, or `'locale'` to follow the locale (SH-3). Default Sunday. */
  firstDayOfWeek: DayOfWeek | "locale";
  /** Pattern for date fields (see `formatDate`). */
  dateFormat: string;
  /** Pattern for time fields. */
  timeFormat: string;
  /** Pattern for date-time fields (TP-3). */
  dateTimeFormat: string;
  theme: CalendarTheme;
  labels: CalendarLabels;
}

/** Partial input accepted by `setCalendarDefaults` and per-instance overrides; labels merge deeply. */
export type CalendarConfigInput = Partial<Omit<CalendarDefaults, "labels">> & {
  labels?: Partial<Omit<CalendarLabels, "presets">> & { presets?: Partial<PresetLabels> };
};

/** Fully resolved configuration a component renders with. */
export interface ResolvedCalendarConfig extends Omit<CalendarDefaults, "firstDayOfWeek"> {
  firstDayOfWeek: DayOfWeek;
}

const BUILT_IN: CalendarDefaults = {
  locale: "en-US",
  firstDayOfWeek: 0,
  dateFormat: "M/d/yyyy",
  timeFormat: "h:mm a",
  dateTimeFormat: "M/d/yyyy h:mm a",
  theme: "auto",
  labels: DEFAULT_LABELS,
};

let current: CalendarDefaults = BUILT_IN;
const listeners = new Set<() => void>();

function merge(base: CalendarDefaults, input: CalendarConfigInput | undefined): CalendarDefaults {
  if (!input) return base;
  const defined = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
  return {
    ...base,
    ...defined,
    labels: {
      ...base.labels,
      ...input.labels,
      presets: { ...base.labels.presets, ...input.labels?.presets },
    },
  } as CalendarDefaults;
}

/** The current global defaults. */
export function getCalendarDefaults(): Readonly<CalendarDefaults> {
  return current;
}

/** Merge `input` into the global defaults and re-render mounted components. */
export function setCalendarDefaults(input: CalendarConfigInput): void {
  current = merge(current, input);
  listeners.forEach((fn) => fn());
}

/** Restore the built-in defaults (English, Sunday, `M/d/yyyy`). */
export function resetCalendarDefaults(): void {
  current = BUILT_IN;
  listeners.forEach((fn) => fn());
}

/** Called after every change of the global defaults. Returns an unsubscribe function. */
export function subscribeCalendarDefaults(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Global defaults overlaid with per-instance overrides, `'locale'` first-day resolved to a number. */
export function resolveCalendarConfig(overrides?: CalendarConfigInput): ResolvedCalendarConfig {
  const merged = merge(current, overrides);
  const firstDayOfWeek =
    merged.firstDayOfWeek === "locale"
      ? (getLocaleFirstDayOfWeek(merged.locale) as DayOfWeek)
      : ((((Number(merged.firstDayOfWeek) % 7) + 7) % 7) as DayOfWeek);
  return { ...merged, firstDayOfWeek };
}
