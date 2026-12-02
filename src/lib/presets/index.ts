/**
 * Range presets (PRD RP-3, RP-9). Exposed as `@ensue/calendar-core/presets`.
 * Every preset is computed from `now` **when it is chosen** and keeps full time-of-day precision,
 * so hour-based presets are exact (the bug class behind scout-web KnownBugs F19).
 * Labels follow the global defaults (`labels.presets`) at the moment they are read, so a language
 * switch updates them; pass `label` to fix a custom one.
 */
import type { DateRange, RangePreset } from "../../types";
import { addDays, addHours, addMonths, endOfDay, endOfMonth, startOfDay, startOfMonth } from "../date/math";
import { getCalendarDefaults } from "../config/defaults";
import { formatLabel, type PresetLabels } from "../config/labels";

export type { RangePreset, DateRange } from "../../types";

export interface PresetOptions {
  /** Overrides the generated id. */
  id?: string;
  /** Fixed label; otherwise the current `labels.presets` entry is used. */
  label?: string;
}

/** Custom preset factory: validates the definition and returns it unchanged. */
export function definePreset(preset: RangePreset): RangePreset {
  if (!preset.id) throw new Error("definePreset: `id` is required");
  if (typeof preset.range !== "function") throw new Error(`definePreset(${preset.id}): \`range\` must be a function`);
  return preset;
}

function make(
  id: string,
  labelKey: keyof PresetLabels,
  n: number | undefined,
  range: (now: Date) => DateRange,
  options: PresetOptions,
): RangePreset {
  return definePreset({
    id: options.id ?? id,
    get label() {
      if (options.label !== undefined) return options.label;
      const { labels, locale } = getCalendarDefaults();
      return formatLabel(labels.presets[labelKey], n === undefined ? {} : { n }, locale);
    },
    range,
  });
}

function positive(n: number, name: string): number {
  if (!Number.isInteger(n) || n < 1) throw new Error(`${name}(n): n must be a positive integer, got ${n}`);
  return n;
}

/** `now − n hours … now`, exact to the millisecond. */
export function lastHours(n: number, options: PresetOptions = {}): RangePreset {
  positive(n, "lastHours");
  return make(`last-${n}-hours`, "lastHours", n, (now) => ({ start: addHours(now, -n), end: new Date(now) }), options);
}

/** Start of today … now. */
export function today(options: PresetOptions = {}): RangePreset {
  return make("today", "today", undefined, (now) => ({ start: startOfDay(now), end: new Date(now) }), options);
}

/** Start … end of yesterday (whole calendar day, 23/25 h on DST days). */
export function yesterday(options: PresetOptions = {}): RangePreset {
  return make(
    "yesterday",
    "yesterday",
    undefined,
    (now) => {
      const y = addDays(now, -1);
      return { start: startOfDay(y), end: endOfDay(y) };
    },
    options,
  );
}

/** Same time `n` calendar days ago … now (wall-clock time kept across DST). */
export function lastDays(n: number, options: PresetOptions = {}): RangePreset {
  positive(n, "lastDays");
  return make(`last-${n}-days`, "lastDays", n, (now) => ({ start: addDays(now, -n), end: new Date(now) }), options);
}

/** Start of this month … now. */
export function thisMonth(options: PresetOptions = {}): RangePreset {
  return make(
    "this-month",
    "thisMonth",
    undefined,
    (now) => ({ start: startOfMonth(now), end: new Date(now) }),
    options,
  );
}

/** Start … end of the previous calendar month. */
export function lastMonth(options: PresetOptions = {}): RangePreset {
  return make(
    "last-month",
    "lastMonth",
    undefined,
    (now) => {
      const prev = addMonths(startOfMonth(now), -1);
      return { start: prev, end: endOfMonth(prev) };
    },
    options,
  );
}

/** Same day and time `n` months ago (clamped to month length) … now. */
export function lastMonths(n: number, options: PresetOptions = {}): RangePreset {
  positive(n, "lastMonths");
  return make(
    `last-${n}-months`,
    "lastMonths",
    n,
    (now) => ({ start: addMonths(now, -n), end: new Date(now) }),
    options,
  );
}
