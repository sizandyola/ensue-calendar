/**
 * Pure scheduler layout (PRD SC-4, SC-5, SC-11, QA-2). No DOM: views render the positioned items.
 *
 * - Timed items (Day/Week): one segment per day column, positioned by **wall-clock minutes** so DST days keep a
 *   uniform grid; overlapping segments share the column width side by side, expanding right when free.
 * - Span items (all-day row, Month): one bar per row of days, stacked into rows; hidden days are skipped.
 */
import { addDays, diffInCalendarDays, startOfDay } from "../date/math";
import { compareEvents, isSpanning, lastEventDay, type CalendarEvent } from "./model";

export interface TimedItem<T = unknown> {
  event: CalendarEvent<T>;
  /** Segment boundaries within this day. */
  segmentStart: Date;
  segmentEnd: Date;
  /** Fractions (0–1) of the visible window. */
  top: number;
  height: number;
  /** Column within the overlap group, number of columns in the group, columns it may span. */
  column: number;
  columns: number;
  span: number;
  /** The event continues before this segment / after it (other day or outside the visible hours). */
  continuesBefore: boolean;
  continuesAfter: boolean;
}

export interface TimedLayoutOptions {
  /** Visible hours (SC-16), default 0–24. */
  startHour?: number;
  endHour?: number;
}

const minutesWithin = (d: Date, day: Date) =>
  diffInCalendarDays(d, day) > 0
    ? 1440
    : d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 + d.getMilliseconds() / 60000;

/** Lay out the timed (non-spanning) events of one day column. */
export function layoutDay<T>(
  events: readonly CalendarEvent<T>[],
  day: Date,
  options: TimedLayoutOptions = {},
): TimedItem<T>[] {
  const startHour = Math.max(0, Math.min(24, options.startHour ?? 0));
  const endHour = Math.max(startHour + 0.25, Math.min(24, options.endHour ?? 24));
  const ws = startHour * 60;
  const we = endHour * 60;
  const dayStart = startOfDay(day);
  const nextDay = addDays(dayStart, 1);

  type Seg = { item: TimedItem<T>; s: number; e: number };
  const segs: Seg[] = [];
  for (const event of [...events].sort(compareEvents)) {
    if (isSpanning(event)) continue;
    const segmentStart = event.start > dayStart ? event.start : dayStart;
    const segmentEnd = event.end < nextDay ? event.end : nextDay;
    if (segmentEnd <= segmentStart) continue;
    const rawS = minutesWithin(segmentStart, dayStart);
    const rawE = minutesWithin(segmentEnd, dayStart);
    const s = Math.max(ws, rawS);
    const e = Math.min(we, rawE);
    if (e <= s) continue; // outside the visible hours
    segs.push({
      s,
      e,
      item: {
        event,
        segmentStart,
        segmentEnd,
        top: (s - ws) / (we - ws),
        height: (e - s) / (we - ws),
        column: 0,
        columns: 1,
        span: 1,
        continuesBefore: event.start < dayStart || rawS < ws,
        continuesAfter: event.end > nextDay || rawE > we,
      },
    });
  }

  // Overlap groups: transitive clusters; greedy column assignment inside each.
  let cluster: Seg[] = [];
  let clusterEnd = -1;
  const flush = () => {
    if (!cluster.length) return;
    const columnEnds: number[] = [];
    for (const seg of cluster) {
      let col = columnEnds.findIndex((end) => end <= seg.s);
      if (col < 0) {
        col = columnEnds.length;
        columnEnds.push(seg.e);
      } else columnEnds[col] = seg.e;
      seg.item.column = col;
    }
    const columns = columnEnds.length;
    for (const seg of cluster) {
      seg.item.columns = columns;
      // Expand to the right while no later column overlaps.
      let span = 1;
      for (let c = seg.item.column + 1; c < columns; c++) {
        if (cluster.some((o) => o.item.column === c && o.s < seg.e && o.e > seg.s)) break;
        span++;
      }
      seg.item.span = span;
    }
    cluster = [];
    clusterEnd = -1;
  };
  for (const seg of segs.sort((a, b) => a.s - b.s || b.e - a.e)) {
    if (cluster.length && seg.s >= clusterEnd) flush();
    cluster.push(seg);
    clusterEnd = Math.max(clusterEnd, seg.e);
  }
  flush();
  return segs.map((s) => s.item);
}

export interface SpanItem<T = unknown> {
  event: CalendarEvent<T>;
  /** Index of the first visible day the bar covers, and how many visible days it covers. */
  startIndex: number;
  span: number;
  /** Stacking row (0 = top). */
  row: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

export interface SpanLayoutOptions {
  /** Month view lays out every event; the all-day row only spanning ones. */
  include?: "spanning" | "all";
}

/** Lay out events as horizontal bars over `days` (one week row or the visible days of a week view). */
export function layoutSpans<T>(
  events: readonly CalendarEvent<T>[],
  days: readonly Date[],
  options: SpanLayoutOptions = {},
): SpanItem<T>[] {
  if (!days.length) return [];
  const include = options.include ?? "spanning";
  const first = startOfDay(days[0]);
  const last = startOfDay(days[days.length - 1]);
  const candidates: SpanItem<T>[] = [];
  for (const event of [...events].sort(compareEvents)) {
    if (include === "spanning" && !isSpanning(event)) continue;
    const evFirst = startOfDay(event.start);
    const evLast = lastEventDay(event);
    if (diffInCalendarDays(evLast, first) < 0 || diffInCalendarDays(evFirst, last) > 0) continue;
    let startIndex = -1;
    let endIndex = -1;
    days.forEach((d, i) => {
      if (diffInCalendarDays(d, evFirst) >= 0 && diffInCalendarDays(evLast, d) >= 0) {
        if (startIndex < 0) startIndex = i;
        endIndex = i;
      }
    });
    if (startIndex < 0) continue; // only on hidden days
    candidates.push({
      event,
      startIndex,
      span: endIndex - startIndex + 1,
      row: 0,
      continuesBefore: diffInCalendarDays(evFirst, days[startIndex]) < 0,
      continuesAfter: diffInCalendarDays(evLast, days[endIndex]) > 0,
    });
  }
  // Longer bars first within the same start, then greedy rows.
  candidates.sort((a, b) => a.startIndex - b.startIndex || b.span - a.span || compareEvents(a.event, b.event));
  const rows: boolean[][] = [];
  for (const item of candidates) {
    let row = 0;
    for (; ; row++) {
      rows[row] ??= [];
      let free = true;
      for (let i = item.startIndex; i < item.startIndex + item.span; i++) if (rows[row][i]) free = false;
      if (free) break;
    }
    for (let i = item.startIndex; i < item.startIndex + item.span; i++) rows[row][i] = true;
    item.row = row;
  }
  return candidates;
}

/** Per visible day, how many bars are hidden when only `maxRows` rows fit ("+N more", SC-4). */
export function hiddenCounts(items: readonly SpanItem[], dayCount: number, maxRows: number): number[] {
  const counts = new Array<number>(dayCount).fill(0);
  for (const item of items) {
    if (item.row < maxRows) continue;
    for (let i = item.startIndex; i < item.startIndex + item.span; i++) counts[i]++;
  }
  return counts;
}

/** Events of each day in [range start, end) for the agenda view (SC-6); multi-day events appear on each day. */
export function agendaDays<T>(
  events: readonly CalendarEvent<T>[],
  days: readonly Date[],
): { day: Date; events: CalendarEvent<T>[] }[] {
  const sorted = [...events].sort(compareEvents);
  return days.map((d) => {
    const dayStart = startOfDay(d);
    const next = addDays(dayStart, 1);
    return { day: dayStart, events: sorted.filter((e) => e.start < next && e.end > dayStart) };
  });
}
