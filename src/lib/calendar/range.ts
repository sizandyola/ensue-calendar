/**
 * Date ranges (PRD RP-1, RP-2, RP-4): coercion from attributes/properties, normalisation of custom
 * selections, validity and display. Preset ranges keep their exact times; custom ranges cover whole days.
 */
import type { DateRange } from "../../types";
import { diffInCalendarDays, endOfDay, startOfDay } from "../date/math";
import { parseISODate, toISOLocalString } from "../format/iso";
import { formatDate } from "../format/pattern";
import type { DateConstraints } from "./month-grid";

const asDate = (v: unknown): Date | null => {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "string") return parseISODate(v);
  return null;
};

/**
 * Accepts `{ start, end }`, `[start, end]`, `"start/end"` (ISO 8601 interval) or its JSON form; dates may be
 * `Date` or ISO strings. Returns `null` for anything incomplete; swaps reversed ends.
 */
export function coerceRange(input: unknown): DateRange | null {
  if (input === null || input === undefined || input === "") return null;
  let start: Date | null = null;
  let end: Date | null = null;
  if (typeof input === "string") {
    const text = input.trim();
    if (text.startsWith("{") || text.startsWith("[")) {
      try {
        return coerceRange(JSON.parse(text));
      } catch {
        return null;
      }
    }
    const [a, b] = text.split("/");
    start = asDate(a);
    end = asDate(b);
  } else if (Array.isArray(input)) {
    start = asDate(input[0]);
    end = asDate(input[1]);
  } else if (typeof input === "object") {
    const o = input as { start?: unknown; end?: unknown };
    start = asDate(o.start);
    end = asDate(o.end);
  }
  if (!start || !end) return null;
  return start.getTime() <= end.getTime() ? { start, end } : { start: end, end: start };
}

/** A custom calendar selection covers whole days: start of the first day … end of the last (RP-2). */
export function wholeDays(a: Date, b: Date): DateRange {
  const [first, last] = diffInCalendarDays(a, b) <= 0 ? [a, b] : [b, a];
  return { start: startOfDay(first), end: endOfDay(last) };
}

export function sameRange(a: DateRange | null | undefined, b: DateRange | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return a.start.getTime() === b.start.getTime() && a.end.getTime() === b.end.getTime();
}

export interface RangeValidity {
  valid: boolean;
  required?: true;
  min?: true;
  max?: true;
}

/** `min`: start day before `min`; `max`: end day after `max` (calendar days). */
export function validateRange(
  value: DateRange | null | undefined,
  options: Pick<DateConstraints, "min" | "max"> & { required?: boolean },
): RangeValidity {
  const v: RangeValidity = { valid: true };
  if (!value) {
    if (options.required) v.required = true;
  } else {
    if (options.min && diffInCalendarDays(value.start, options.min) < 0) v.min = true;
    if (options.max && diffInCalendarDays(value.end, options.max) > 0) v.max = true;
  }
  v.valid = !(v.required || v.min || v.max);
  return v;
}

export function sameRangeValidity(a: RangeValidity, b: RangeValidity): boolean {
  return a.valid === b.valid && a.required === b.required && a.min === b.min && a.max === b.max;
}

/** `"3/1/2026 – 3/31/2026"` with the date pattern (single day ranges show one date). */
export function formatRange(value: DateRange, pattern: string, locale = "en-US", separator = " – "): string {
  const a = formatDate(value.start, pattern, locale);
  const b = formatDate(value.end, pattern, locale);
  return a === b ? a : `${a}${separator}${b}`;
}

/** Form value: local ISO interval `YYYY-MM-DDTHH:mm:ss/YYYY-MM-DDTHH:mm:ss`. */
export function serializeRange(value: DateRange | null): string | null {
  return value ? `${toISOLocalString(value.start)}/${toISOLocalString(value.end)}` : null;
}
