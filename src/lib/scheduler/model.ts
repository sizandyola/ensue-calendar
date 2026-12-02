/**
 * Scheduler event model (PRD SC-3). Consumers keep their own models and pass `eventMapper`.
 */
import { addMinutes, diffInCalendarDays, startOfDay } from "../date/math";
import { isValidDate } from "../date/is-valid-date";

export interface CalendarEvent<T = unknown> {
  id: string | number;
  title: string;
  start: Date;
  /** Exclusive end instant. For all-day events an end on the last day itself or at the following midnight both work. */
  end: Date;
  allDay?: boolean;
  location?: string;
  description?: string;
  /** CSS colour for this event (overrides the category colour). */
  color?: string;
  /** Id of an entry in the scheduler's `categories` (SC-14). */
  categoryId?: string | number;
  /** Per-event read-only (SC-19). */
  isReadonly?: boolean;
  /** The consumer's original item (or any payload). */
  data?: T;
}

export interface EventCategory {
  id: string | number;
  label: string;
  color: string;
}

export type EventMapper<I = unknown, T = unknown> = (item: I) => CalendarEvent<T> | null | undefined;

const isMidnight = (d: Date) =>
  d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0;

/**
 * Normalise events: map consumer items, drop invalid ones, ensure `end > start` (zero-length timed events get
 * 1 minute so they stay visible), all-day events cover whole days. Never mutates the input.
 */
export function normalizeEvents<I, T>(
  items: readonly I[] | null | undefined,
  mapper?: EventMapper<I, T> | null,
): CalendarEvent<T>[] {
  const out: CalendarEvent<T>[] = [];
  for (const item of items ?? []) {
    const ev = mapper ? mapper(item) : (item as unknown as CalendarEvent<T>);
    if (!ev || !isValidDate(ev.start) || !isValidDate(ev.end) || ev.id === undefined || ev.id === null) continue;
    let { start, end } = ev;
    if (end < start) [start, end] = [end, start];
    if (ev.allDay) {
      start = startOfDay(start);
      // An inclusive last day (e.g. end = same day) becomes the following midnight.
      end =
        isMidnight(end) && end > start
          ? end
          : startOfDay(new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1));
    } else if (end.getTime() === start.getTime()) {
      end = addMinutes(start, 1);
    }
    out.push({ ...ev, title: ev.title ?? "", start, end });
  }
  return out;
}

/** Last calendar day an event touches (an end exactly at midnight belongs to the previous day). */
export function lastEventDay(ev: Pick<CalendarEvent, "start" | "end">): Date {
  const end = isMidnight(ev.end) && ev.end > ev.start ? new Date(ev.end.getTime() - 1) : ev.end;
  return startOfDay(end);
}

/** Overlaps the half-open interval [from, to)? */
export function overlaps(ev: Pick<CalendarEvent, "start" | "end">, from: Date, to: Date): boolean {
  return ev.start < to && ev.end > from;
}

/**
 * All-day events and timed events longer than 24 wall-clock hours go to the all-day row (SC-5).
 * SC-11: a timed event from midnight to the next midnight stays timed, also on 23/25-hour DST days.
 */
export function isSpanning(ev: Pick<CalendarEvent, "start" | "end" | "allDay">): boolean {
  if (ev.allDay) return true;
  const days = diffInCalendarDays(ev.end, ev.start);
  const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 + d.getMilliseconds() / 60000;
  return days * 1440 + minutes(ev.end) - minutes(ev.start) > 1440;
}

/** Sort by start, then longer first, then title. */
export function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  return (
    a.start.getTime() - b.start.getTime() ||
    b.end.getTime() - b.start.getTime() - (a.end.getTime() - a.start.getTime()) ||
    a.title.localeCompare(b.title)
  );
}
