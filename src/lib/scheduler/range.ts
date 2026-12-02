/**
 * Visible range and navigation per view (PRD SC-1, SC-10 `rangechange`, SC-14 work week, SC-16 showWeekend).
 */
import {
  addDays,
  addMonths,
  diffInCalendarDays,
  endOfMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  type DayOfWeek,
} from "../date/math";

export type SchedulerView = "day" | "week" | "workWeek" | "month" | "agenda";
export const SCHEDULER_VIEWS: readonly SchedulerView[] = ["day", "week", "workWeek", "month", "agenda"];

export interface RangeOptions {
  firstDayOfWeek?: DayOfWeek;
  /** Days of the work week (0 = Sunday), default Monday–Friday. */
  workDays?: readonly number[];
  /** Hide Saturday/Sunday columns in week and month views. */
  showWeekend?: boolean;
  /** Days shown by the agenda view (default 7). */
  agendaDays?: number;
}

export interface VisibleRange {
  /** First instant shown (start of the first day). */
  start: Date;
  /** Exclusive end (start of the day after the last one). */
  end: Date;
  /** Day columns shown, in order (weekends/non-work days removed where applicable). */
  days: Date[];
}

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

export function visibleRange(view: SchedulerView, date: Date, options: RangeOptions = {}): VisibleRange {
  const { firstDayOfWeek = 0, workDays = [1, 2, 3, 4, 5], showWeekend = true, agendaDays = 7 } = options;
  const day = startOfDay(date);
  let all: Date[];
  switch (view) {
    case "day":
      all = [day];
      break;
    case "week":
    case "workWeek": {
      const first = startOfWeek(day, firstDayOfWeek);
      all = Array.from({ length: 7 }, (_, i) => addDays(first, i));
      if (view === "workWeek") all = all.filter((d) => workDays.includes(d.getDay()));
      else if (!showWeekend) all = all.filter((d) => !isWeekend(d));
      break;
    }
    case "month": {
      const first = startOfWeek(startOfMonth(day), firstDayOfWeek);
      const last = endOfMonth(day);
      const weeks = Math.ceil((diffInCalendarDays(last, first) + 1) / 7);
      all = Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i));
      if (!showWeekend) all = all.filter((d) => !isWeekend(d));
      break;
    }
    case "agenda":
      all = Array.from({ length: Math.max(1, agendaDays) }, (_, i) => addDays(day, i));
      break;
  }
  if (all.length === 0) all = [day];
  return { start: all[0], end: addDays(all[all.length - 1], 1), days: all };
}

/** The date after moving one period back (-1) or forward (+1). */
export function navigateDate(view: SchedulerView, date: Date, direction: -1 | 1, options: RangeOptions = {}): Date {
  switch (view) {
    case "day":
      return addDays(date, direction);
    case "week":
    case "workWeek":
      return addDays(date, 7 * direction);
    case "month":
      return addMonths(date, direction);
    case "agenda":
      return addDays(date, Math.max(1, options.agendaDays ?? 7) * direction);
  }
}

/** Week rows of a month range: `days` chunked by the number of columns per week. */
export function weekRows(range: VisibleRange, columns: number): Date[][] {
  const rows: Date[][] = [];
  for (let i = 0; i < range.days.length; i += columns) rows.push(range.days.slice(i, i + columns));
  return rows;
}
