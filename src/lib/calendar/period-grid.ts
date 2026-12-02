/**
 * Year and decade views of the date picker (PRD DP-5): month → year → decade drill-up.
 * A year view lists the 12 months of a year; a decade view lists 12 years (the decade plus one
 * year before and after, shown as "outside"). Both use a 4-column grid with the same keyboard model.
 */
import { isSameMonth, isSameYear } from "../date/math";
import type { DateConstraints } from "./month-grid";

export type PeriodView = "year" | "multi-year";

export interface PeriodCell {
  /** First day of the month (year view) or January 1 (decade view). */
  date: Date;
  /** `YYYY-MM` or `YYYY`. */
  key: string;
  isCurrent: boolean;
  isSelected: boolean;
  isDisabled: boolean;
  /** Year outside the decade (first and last cell of the decade view). */
  isOutside: boolean;
}

export const PERIOD_COLUMNS = 4;

const pad = (n: number) => String(n).padStart(2, "0");

/** First year of the decade containing `year` (e.g. 2026 → 2020). */
export function decadeStart(year: number): number {
  return year - (((year % 10) + 10) % 10);
}

/** The 12 months of `year`. A month is disabled when it lies entirely outside min/max. */
export function buildYearGrid(
  year: number,
  options: Pick<DateConstraints, "min" | "max"> & { today?: Date; selected?: Date | null } = {},
): PeriodCell[] {
  const { min, max, today = new Date(), selected } = options;
  return Array.from({ length: 12 }, (_, m) => {
    const date = new Date(year, m, 1);
    const last = new Date(year, m + 1, 0, 23, 59, 59, 999);
    return {
      date,
      key: `${year}-${pad(m + 1)}`,
      isCurrent: isSameMonth(date, today),
      isSelected: !!selected && isSameMonth(date, selected),
      isDisabled: (!!min && last < min) || (!!max && date > max),
      isOutside: false,
    };
  });
}

/** 12 years: the decade containing `year`, plus one before and one after. */
export function buildDecadeGrid(
  year: number,
  options: Pick<DateConstraints, "min" | "max"> & { today?: Date; selected?: Date | null } = {},
): PeriodCell[] {
  const { min, max, today = new Date(), selected } = options;
  const start = decadeStart(year) - 1;
  return Array.from({ length: 12 }, (_, i) => {
    const y = start + i;
    const date = new Date(y, 0, 1);
    return {
      date,
      key: String(y),
      isCurrent: isSameYear(date, today),
      isSelected: !!selected && isSameYear(date, selected),
      isDisabled: (!!min && y < min.getFullYear()) || (!!max && y > max.getFullYear()),
      isOutside: i === 0 || i === 11,
    };
  });
}

/**
 * Keyboard model for period grids (A11Y-2): arrows ±1 / ±4 cells, Home/End first/last cell of the row,
 * PageUp/PageDown ±1 period (year view: ±1 year; decade view: ±10 years). Returns the new focused date.
 */
export function nextPeriodFocus(view: PeriodView, current: Date, key: string, rtl = false): Date | null {
  const year = current.getFullYear();
  const month = current.getMonth();
  if (view === "year") {
    const move = (delta: number) => new Date(year, month + delta, 1);
    switch (key) {
      case "ArrowLeft":
        return move(rtl ? 1 : -1);
      case "ArrowRight":
        return move(rtl ? -1 : 1);
      case "ArrowUp":
        return move(-PERIOD_COLUMNS);
      case "ArrowDown":
        return move(PERIOD_COLUMNS);
      case "Home":
        return new Date(year, month - (month % PERIOD_COLUMNS), 1);
      case "End":
        return new Date(year, month - (month % PERIOD_COLUMNS) + PERIOD_COLUMNS - 1, 1);
      case "PageUp":
        return new Date(year - 1, month, 1);
      case "PageDown":
        return new Date(year + 1, month, 1);
      default:
        return null;
    }
  }
  const move = (delta: number) => new Date(year + delta, 0, 1);
  const index = year - (decadeStart(year) - 1); // 0…11 within the visible decade
  switch (key) {
    case "ArrowLeft":
      return move(rtl ? 1 : -1);
    case "ArrowRight":
      return move(rtl ? -1 : 1);
    case "ArrowUp":
      return move(-PERIOD_COLUMNS);
    case "ArrowDown":
      return move(PERIOD_COLUMNS);
    case "Home":
      return move(-(index % PERIOD_COLUMNS));
    case "End":
      return move(PERIOD_COLUMNS - 1 - (index % PERIOD_COLUMNS));
    case "PageUp":
      return move(-10);
    case "PageDown":
      return move(10);
    default:
      return null;
  }
}
