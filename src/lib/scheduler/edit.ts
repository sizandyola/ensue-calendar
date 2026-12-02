/**
 * Pure helpers for drag, resize and keyboard edits (PRD SC-13) and limits (SC-19).
 */
import { addDays, addMinutes, diffInCalendarDays, startOfDay } from "../date/math";
import type { CalendarEvent } from "./model";

export interface BlockedRange {
  start: Date;
  end: Date;
  label?: string;
}

export interface EditLimits {
  minDate?: Date | null;
  maxDate?: Date | null;
  blocked?: readonly BlockedRange[];
}

/** Round minutes to the nearest multiple of `step`. */
export function snapMinutes(minutes: number, step: number): number {
  const s = Math.max(1, step);
  return Math.round(minutes / s) * s;
}

/** Same duration, new start. */
export function moveEvent<T>(event: CalendarEvent<T>, start: Date): CalendarEvent<T> {
  const duration = event.end.getTime() - event.start.getTime();
  return { ...event, start, end: new Date(start.getTime() + duration) };
}

/** Shift by whole calendar days, keeping wall-clock times (month view drops, keyboard Alt+←/→). */
export function shiftEventDays<T>(event: CalendarEvent<T>, days: number): CalendarEvent<T> {
  return { ...event, start: addDays(event.start, days), end: addDays(event.end, days) };
}

/** New end, never shorter than `minMinutes` (timed) or one day (all-day). */
export function resizeEvent<T>(event: CalendarEvent<T>, end: Date, minMinutes = 15): CalendarEvent<T> {
  if (event.allDay) {
    const lastDay = startOfDay(end);
    const minEnd = addDays(startOfDay(event.start), 1);
    const exclusive = addDays(lastDay, 1);
    return { ...event, end: exclusive < minEnd ? minEnd : exclusive };
  }
  const minEnd = addMinutes(event.start, minMinutes);
  return { ...event, end: end < minEnd ? minEnd : end };
}

/** Inside [minDate, maxDate] (calendar days) and not overlapping a blocked range? */
export function isRangeAllowed(start: Date, end: Date, limits: EditLimits): boolean {
  const { minDate, maxDate, blocked = [] } = limits;
  if (minDate && diffInCalendarDays(start, minDate) < 0) return false;
  const last = end > start ? new Date(end.getTime() - 1) : end;
  if (maxDate && diffInCalendarDays(last, maxDate) > 0) return false;
  return !blocked.some((b) => start < b.end && end > b.start);
}

/** Accepts `{ start, end, label }` with `Date` or ISO strings; drops invalid entries. */
export function coerceBlocked(input: unknown): BlockedRange[] {
  if (!Array.isArray(input)) return [];
  const out: BlockedRange[] = [];
  for (const item of input) {
    const o = item as { start?: unknown; end?: unknown; label?: unknown };
    const start = o?.start instanceof Date ? o.start : typeof o?.start === "string" ? new Date(o.start) : null;
    const end = o?.end instanceof Date ? o.end : typeof o?.end === "string" ? new Date(o.end) : null;
    if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) continue;
    out.push({ start, end, label: typeof o.label === "string" ? o.label : undefined });
  }
  return out;
}
