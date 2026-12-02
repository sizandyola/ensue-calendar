/**
 * Calendar-grid keyboard model (PRD A11Y-2, ARIA APG date-picker grid):
 * arrows ±1 day / ±1 week, Home/End start/end of week, PageUp/PageDown ±1 month,
 * Shift+PageUp/PageDown ±1 year. Left/Right swap in right-to-left layouts (SH-5).
 */
import { addDays, addMonths, addYears, endOfWeek, startOfDay, startOfWeek, type DayOfWeek } from "../date/math";

export interface GridKeyOptions {
  firstDayOfWeek?: DayOfWeek;
  shiftKey?: boolean;
  rtl?: boolean;
}

/** The date focus moves to for `key`, or `null` when the key is not a navigation key. */
export function nextFocusDate(current: Date, key: string, options: GridKeyOptions = {}): Date | null {
  const { firstDayOfWeek = 0, shiftKey = false, rtl = false } = options;
  switch (key) {
    case "ArrowLeft":
      return addDays(current, rtl ? 1 : -1);
    case "ArrowRight":
      return addDays(current, rtl ? -1 : 1);
    case "ArrowUp":
      return addDays(current, -7);
    case "ArrowDown":
      return addDays(current, 7);
    case "Home":
      return startOfWeek(current, firstDayOfWeek);
    case "End":
      return startOfDay(endOfWeek(current, firstDayOfWeek));
    case "PageUp":
      return shiftKey ? addYears(current, -1) : addMonths(current, -1);
    case "PageDown":
      return shiftKey ? addYears(current, 1) : addMonths(current, 1);
    default:
      return null;
  }
}
