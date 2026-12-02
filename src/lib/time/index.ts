/**
 * Time-of-day helpers for the time and date-time pickers (PRD TP-1 – TP-4).
 */
import { parseISODate } from "../format/iso";
import { formatDate } from "../format/pattern";
import type { DateValidity } from "../calendar/validity";

export const MINUTES_PER_DAY = 1440;

export function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/** `day` at `minutes` after midnight (seconds and ms cleared). */
export function atMinutes(day: Date, minutes: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes, 0, 0);
}

/**
 * Accepts a `Date`, `"HH:mm"` / `"HH:mm:ss"` (today at that time) or an ISO date-time; `null` otherwise.
 * Used for time-picker `value`, `min`, `max` attributes.
 */
export function coerceTime(input: unknown, reference: Date = new Date()): Date | null {
  if (input instanceof Date) return Number.isNaN(input.getTime()) ? null : input;
  if (typeof input !== "string" || !input.trim()) return null;
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(input.trim());
  if (m) {
    const [h, min, s = "0"] = [+m[1], +m[2], m[3]];
    if (h > 23 || min > 59 || +s > 59) return null;
    return new Date(reference.getFullYear(), reference.getMonth(), reference.getDate(), h, min, +s);
  }
  return parseISODate(input);
}

export interface TimeSlot {
  date: Date;
  /** Minutes after midnight (wall clock). */
  minutes: number;
  /** Stable id, `HH:mm`. */
  key: string;
  label: string;
  isDisabled: boolean;
  isSelected: boolean;
}

export interface TimeSlotOptions {
  /** The day the slots belong to. */
  day: Date;
  /** Minutes between slots (TP-2, default 30). */
  step?: number;
  /** Earliest / latest allowed instant (compared exactly, so they only bite on their own day). */
  min?: Date | null;
  max?: Date | null;
  selected?: Date | null;
  format: string;
  locale?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** One slot every `step` minutes from 00:00; DST-skipped wall times are dropped (no duplicates). */
export function buildTimeSlots(options: TimeSlotOptions): TimeSlot[] {
  const { day, min, max, selected, format, locale = "en-US" } = options;
  const step = Math.max(1, Math.min(MINUTES_PER_DAY, Math.floor(options.step ?? 30)));
  const slots: TimeSlot[] = [];
  const seen = new Set<number>();
  for (let m = 0; m < MINUTES_PER_DAY; m += step) {
    const date = atMinutes(day, m);
    if (minutesOfDay(date) !== m || seen.has(date.getTime())) continue; // skipped by DST
    seen.add(date.getTime());
    slots.push({
      date,
      minutes: m,
      key: `${pad(Math.floor(m / 60))}:${pad(m % 60)}`,
      label: formatDate(date, format, locale),
      isDisabled: (!!min && date < min) || (!!max && date > max),
      isSelected: !!selected && selected.getTime() === date.getTime(),
    });
  }
  return slots;
}

/** Index of the slot closest to `date`'s time of day (for initial focus). */
export function nearestSlot(slots: TimeSlot[], date: Date): number {
  const target = minutesOfDay(date);
  let best = 0;
  for (let i = 0; i < slots.length; i++) {
    if (Math.abs(slots[i].minutes - target) < Math.abs(slots[best].minutes - target)) best = i;
  }
  return best;
}

export type TimeValidity = Omit<DateValidity, "filter">;

/** Time picker validity: `min`/`max` compare the time of day only (TP-2). */
export function validateTime(
  value: Date | null | undefined,
  options: { min?: Date | null; max?: Date | null; required?: boolean; parseError?: boolean },
): TimeValidity {
  const v: TimeValidity = { valid: true };
  if (options.parseError) v.parse = true;
  else if (!value) {
    if (options.required) v.required = true;
  } else {
    const t = value.getHours() * 3600 + value.getMinutes() * 60 + value.getSeconds();
    const sec = (d: Date) => d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
    if (options.min && t < sec(options.min)) v.min = true;
    if (options.max && t > sec(options.max)) v.max = true;
  }
  v.valid = !(v.required || v.parse || v.min || v.max);
  return v;
}

/** Date-time picker validity: exact `min`/`max`, `dateFilter` by day (TP-3). */
export function validateDateTime(
  value: Date | null | undefined,
  options: {
    min?: Date | null;
    max?: Date | null;
    dateFilter?: ((d: Date) => boolean) | null;
    required?: boolean;
    parseError?: boolean;
  },
): DateValidity {
  const v: DateValidity = { valid: true };
  if (options.parseError) v.parse = true;
  else if (!value) {
    if (options.required) v.required = true;
  } else {
    if (options.min && value < options.min) v.min = true;
    if (options.max && value > options.max) v.max = true;
    if (options.dateFilter && !options.dateFilter(value)) v.filter = true;
  }
  v.valid = !(v.required || v.parse || v.min || v.max || v.filter);
  return v;
}
