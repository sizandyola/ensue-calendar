/**
 * Month grid model (PRD A11Y-1, DP-2, RP-2): which days a month view shows and how each is flagged.
 * Pure data, so pickers and the scheduler's date navigator share it and it is unit-tested without a DOM.
 */
import {
  addDays,
  diffInCalendarDays,
  isDayOutOfBounds,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  type DayOfWeek,
} from "../date/math";
import { toISODateString } from "../format/iso";

export interface DateConstraints {
  min?: Date | null;
  max?: Date | null;
  /** Return `false` to disable a day (DP-2 `dateFilter`). */
  dateFilter?: ((date: Date) => boolean) | null;
}

export interface DayCell {
  date: Date;
  /** `YYYY-MM-DD`, stable key for rendering and `data-date`. */
  key: string;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  isDisabled: boolean;
  isRangeStart: boolean;
  isRangeEnd: boolean;
  /** Strictly between the range ends (or the preview ends). */
  isInRange: boolean;
  /** The range shown comes from hover preview, not a committed selection. */
  isPreview: boolean;
}

export interface MonthGridOptions extends DateConstraints {
  /** Any date in the month to show. */
  month: Date;
  firstDayOfWeek?: DayOfWeek;
  today?: Date;
  selected?: Date | null;
  rangeStart?: Date | null;
  rangeEnd?: Date | null;
  /** Hovered/focused day while only `rangeStart` is set: previews the range (RP-2). */
  preview?: Date | null;
  /** Always 6 rows so the popup does not change height between months (default true). */
  fixedWeeks?: boolean;
}

export interface MonthGrid {
  /** Weekday index (0 = Sunday) of each column. */
  weekdays: DayOfWeek[];
  weeks: DayCell[][];
}

export function isDateDisabled(date: Date, { min, max, dateFilter }: DateConstraints): boolean {
  return isDayOutOfBounds(date, min, max) || (!!dateFilter && !dateFilter(date));
}

export function buildMonthGrid(options: MonthGridOptions): MonthGrid {
  const { month, firstDayOfWeek = 0, today = new Date(), selected, preview, fixedWeeks = true } = options;
  const first = startOfMonth(month);
  const gridStart = startOfWeek(first, firstDayOfWeek);
  const lastOfMonth = addDays(startOfMonth(new Date(first.getFullYear(), first.getMonth() + 1, 1)), -1);
  const rows = fixedWeeks ? 6 : Math.ceil((diffInCalendarDays(lastOfMonth, gridStart) + 1) / 7);

  let start = options.rangeStart ?? null;
  let end = options.rangeEnd ?? null;
  let isPreview = false;
  if (start && !end && preview) {
    end = preview;
    isPreview = true;
  }
  if (start && end && diffInCalendarDays(end, start) < 0) [start, end] = [end, start];

  const weeks: DayCell[][] = [];
  for (let w = 0; w < rows; w++) {
    const week: DayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(gridStart, w * 7 + d);
      const isRangeStart = !!start && isSameDay(date, start);
      const isRangeEnd = !!end && isSameDay(date, end);
      week.push({
        date,
        key: toISODateString(date),
        inMonth: isSameMonth(date, first),
        isToday: isSameDay(date, today),
        isSelected: (!!selected && isSameDay(date, selected)) || (!isPreview && (isRangeStart || isRangeEnd)),
        isDisabled: isDateDisabled(date, options),
        isRangeStart,
        isRangeEnd,
        isInRange: !!start && !!end && diffInCalendarDays(date, start) > 0 && diffInCalendarDays(end, date) > 0,
        isPreview:
          isPreview &&
          (isRangeStart || isRangeEnd || (diffInCalendarDays(date, start!) > 0 && diffInCalendarDays(end!, date) > 0)),
      });
    }
    weeks.push(week);
  }
  const weekdays = Array.from({ length: 7 }, (_, i) => ((firstDayOfWeek + i) % 7) as DayOfWeek);
  return { weekdays, weeks };
}
