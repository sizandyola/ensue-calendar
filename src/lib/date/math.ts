/**
 * Date math on native `Date` (PRD SH-4). Every function works in local time, never mutates its
 * arguments and returns a new `Date`. Day/week/month/year arithmetic keeps the wall-clock time
 * across DST changes; hour/minute arithmetic is exact elapsed time (QA-2).
 */

/** Day of week, 0 = Sunday … 6 = Saturday. */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

const clone = (d: Date) => new Date(d.getTime());

// ── start / end ──────────────────────────────────────────────────────────────

export function startOfDay(date: Date): Date {
  const d = clone(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date): Date {
  const d = clone(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Start of the week containing `date`, for a week that begins on `firstDayOfWeek` (default Sunday). */
export function startOfWeek(date: Date, firstDayOfWeek: DayOfWeek = 0): Date {
  const d = startOfDay(date);
  const offset = (d.getDay() - firstDayOfWeek + 7) % 7;
  d.setDate(d.getDate() - offset);
  return d;
}

export function endOfWeek(date: Date, firstDayOfWeek: DayOfWeek = 0): Date {
  const d = startOfWeek(date, firstDayOfWeek);
  d.setDate(d.getDate() + 6);
  return endOfDay(d);
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function endOfMonth(date: Date): Date {
  return endOfDay(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

export function startOfYear(date: Date): Date {
  return new Date(date.getFullYear(), 0, 1);
}

export function endOfYear(date: Date): Date {
  return endOfDay(new Date(date.getFullYear(), 11, 31));
}

/** Number of days in the month of `date` (28–31). */
export function daysInMonth(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

// ── add ──────────────────────────────────────────────────────────────────────

/** Add calendar days; the time of day is kept across DST changes. */
export function addDays(date: Date, amount: number): Date {
  const d = clone(date);
  d.setDate(d.getDate() + amount);
  return d;
}

export function addWeeks(date: Date, amount: number): Date {
  return addDays(date, amount * 7);
}

/** Add months; the day is clamped to the target month's length (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: Date, amount: number): Date {
  const d = clone(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + amount);
  d.setDate(Math.min(day, daysInMonth(d)));
  return d;
}

export function addYears(date: Date, amount: number): Date {
  return addMonths(date, amount * 12);
}

/** Add exact elapsed hours (a DST day can make this cross a different wall-clock hour). */
export function addHours(date: Date, amount: number): Date {
  return new Date(date.getTime() + amount * 60 * MS_PER_MINUTE);
}

export function addMinutes(date: Date, amount: number): Date {
  return new Date(date.getTime() + amount * MS_PER_MINUTE);
}

// ── difference ───────────────────────────────────────────────────────────────

/** Whole calendar days from `right` to `left` (`left − right`), ignoring time of day and DST. */
export function diffInCalendarDays(left: Date, right: Date): number {
  const l = Date.UTC(left.getFullYear(), left.getMonth(), left.getDate());
  const r = Date.UTC(right.getFullYear(), right.getMonth(), right.getDate());
  return Math.round((l - r) / MS_PER_DAY);
}

/** Calendar months from `right` to `left`, ignoring the day of month. */
export function diffInCalendarMonths(left: Date, right: Date): number {
  return (left.getFullYear() - right.getFullYear()) * 12 + (left.getMonth() - right.getMonth());
}

/** Exact elapsed minutes from `right` to `left`, truncated toward zero. */
export function diffInMinutes(left: Date, right: Date): number {
  return Math.trunc((left.getTime() - right.getTime()) / MS_PER_MINUTE);
}

// ── compare ──────────────────────────────────────────────────────────────────

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function isSameYear(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear();
}

/** Sort comparator: negative when `a` is earlier, positive when later, 0 when equal. */
export function compareDates(a: Date, b: Date): number {
  return a.getTime() - b.getTime();
}

export function isBefore(a: Date, b: Date): boolean {
  return a.getTime() < b.getTime();
}

export function isAfter(a: Date, b: Date): boolean {
  return a.getTime() > b.getTime();
}

/** True when `date` lies in `[start, end]` (inclusive). */
export function isWithinRange(date: Date, start: Date, end: Date): boolean {
  const t = date.getTime();
  return t >= start.getTime() && t <= end.getTime();
}

/** Clamp `date` into `[min, max]`; either bound may be omitted. */
export function clampDate(date: Date, min?: Date | null, max?: Date | null): Date {
  if (min && date.getTime() < min.getTime()) return clone(min);
  if (max && date.getTime() > max.getTime()) return clone(max);
  return clone(date);
}

/** True when the calendar day of `date` is outside `[min, max]` (compared by day, not time). */
export function isDayOutOfBounds(date: Date, min?: Date | null, max?: Date | null): boolean {
  return (!!min && diffInCalendarDays(date, min) < 0) || (!!max && diffInCalendarDays(date, max) > 0);
}

// ── misc ─────────────────────────────────────────────────────────────────────

/** ISO-8601 week number (weeks start Monday; week 1 contains the year's first Thursday). Used by SC-14. */
export function getISOWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / MS_PER_DAY + 1) / 7);
}

/** Copy the time of day (h, m, s, ms) from `time` onto the calendar day of `day`. */
export function withTime(day: Date, time: Date): Date {
  const d = clone(day);
  d.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds());
  return d;
}
