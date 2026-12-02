import * as d from "../../src/lib/date";

// Local-time constructor shortcut: month is 1-based here for readability.
const at = (y: number, m: number, day: number, h = 0, min = 0, s = 0, ms = 0) => new Date(y, m - 1, day, h, min, s, ms);

describe("date math (SH-4)", () => {
  it("runs in a DST zone", () => {
    expect(process.env.TZ).toBe(process.env.EC_TEST_TZ ?? "America/New_York");
  });

  describe("start / end", () => {
    const x = at(2026, 12, 2, 15, 30, 10, 5); // Wednesday

    it("day", () => {
      expect(d.startOfDay(x)).toEqual(at(2026, 12, 2));
      expect(d.endOfDay(x)).toEqual(at(2026, 12, 2, 23, 59, 59, 999));
    });

    it("week, with configurable first day", () => {
      expect(d.startOfWeek(x)).toEqual(at(2026, 11, 29)); // Sunday
      expect(d.startOfWeek(x, 1)).toEqual(at(2026, 11, 30)); // Monday
      expect(d.startOfWeek(at(2026, 11, 29), 1)).toEqual(at(2026, 11, 23));
      expect(d.endOfWeek(x)).toEqual(at(2026, 12, 5, 23, 59, 59, 999));
      expect(d.endOfWeek(x, 6)).toEqual(at(2026, 12, 4, 23, 59, 59, 999)); // week starts Saturday
    });

    it("month and year", () => {
      expect(d.startOfMonth(x)).toEqual(at(2026, 12, 1));
      expect(d.endOfMonth(at(2028, 2, 10))).toEqual(at(2028, 2, 29, 23, 59, 59, 999));
      expect(d.startOfYear(x)).toEqual(at(2026, 1, 1));
      expect(d.endOfYear(x)).toEqual(at(2026, 12, 31, 23, 59, 59, 999));
      expect(d.daysInMonth(at(2027, 2, 1))).toBe(28);
      expect(d.daysInMonth(at(2028, 2, 1))).toBe(29);
    });

    it("does not mutate its argument", () => {
      const copy = new Date(x);
      d.startOfWeek(x, 1);
      d.addMonths(x, 3);
      expect(x).toEqual(copy);
    });
  });

  describe("add", () => {
    it("days, weeks, years", () => {
      expect(d.addDays(at(2026, 12, 31, 9), 1)).toEqual(at(2027, 1, 1, 9));
      expect(d.addWeeks(at(2026, 12, 2), -2)).toEqual(at(2026, 11, 18));
      expect(d.addYears(at(2028, 2, 29), 1)).toEqual(at(2029, 2, 28));
    });

    it("months clamp the day of month", () => {
      expect(d.addMonths(at(2027, 1, 31, 8, 15), 1)).toEqual(at(2027, 2, 28, 8, 15));
      expect(d.addMonths(at(2027, 3, 31), -1)).toEqual(at(2027, 2, 28));
      expect(d.addMonths(at(2026, 11, 15), 14)).toEqual(at(2028, 1, 15));
    });

    it("hours and minutes are exact elapsed time", () => {
      expect(d.addHours(at(2026, 12, 2, 23), 2)).toEqual(at(2026, 12, 3, 1));
      expect(d.addMinutes(at(2026, 12, 2, 10), 90)).toEqual(at(2026, 12, 2, 11, 30));
    });
  });

  // Expectations below are for America/New_York; skipped when EC_TEST_TZ selects another zone.
  describe.runIf(process.env.TZ === "America/New_York")("DST (QA-2)", () => {
    // America/New_York: spring forward 2026-03-08 02:00 → 03:00, fall back 2026-11-01 02:00 → 01:00
    it("calendar-day arithmetic keeps the wall clock", () => {
      expect(d.addDays(at(2026, 3, 7, 12), 1)).toEqual(at(2026, 3, 8, 12));
      expect(d.addDays(at(2026, 10, 31, 12), 1)).toEqual(at(2026, 11, 1, 12));
      expect(d.addDays(at(2026, 3, 8, 12), 1).getTime() - at(2026, 3, 8, 12).getTime()).toBe(24 * 3_600_000);
    });

    it("hour arithmetic crosses the transition exactly", () => {
      expect(d.addHours(at(2026, 3, 8, 1), 1).getHours()).toBe(3); // 02:00 does not exist
      expect(d.addHours(at(2026, 11, 1, 0), 3).getHours()).toBe(2); // 01:00 happens twice
    });

    it("transition days have 23 and 25 hours, but still count as one calendar day", () => {
      expect(d.endOfDay(at(2026, 3, 8)).getTime() - d.startOfDay(at(2026, 3, 8)).getTime() + 1).toBe(23 * 3_600_000);
      expect(d.endOfDay(at(2026, 11, 1)).getTime() - d.startOfDay(at(2026, 11, 1)).getTime() + 1).toBe(25 * 3_600_000);
      expect(d.diffInCalendarDays(at(2026, 3, 9), at(2026, 3, 8))).toBe(1);
      expect(d.diffInCalendarDays(at(2026, 11, 2), at(2026, 10, 31, 23))).toBe(2);
    });

    it("start of week across a transition stays at midnight", () => {
      expect(d.startOfWeek(at(2026, 3, 12, 18))).toEqual(at(2026, 3, 8));
      expect(d.startOfWeek(at(2026, 11, 4, 18))).toEqual(at(2026, 11, 1));
    });

    it("minutes across fall back count the repeated hour", () => {
      expect(d.diffInMinutes(at(2026, 11, 1, 3), at(2026, 11, 1, 0))).toBe(4 * 60);
    });
  });

  describe("difference and comparison", () => {
    it("calendar months", () => {
      expect(d.diffInCalendarMonths(at(2027, 2, 1), at(2026, 11, 30))).toBe(3);
      expect(d.diffInCalendarMonths(at(2026, 1, 1), at(2026, 3, 31))).toBe(-2);
    });

    it("minutes truncate toward zero", () => {
      expect(d.diffInMinutes(at(2026, 1, 1, 0, 1, 59), at(2026, 1, 1))).toBe(1);
      expect(d.diffInMinutes(at(2026, 1, 1), at(2026, 1, 1, 0, 1, 59))).toBe(-1);
    });

    it("same day / month / year", () => {
      expect(d.isSameDay(at(2026, 5, 5, 1), at(2026, 5, 5, 23))).toBe(true);
      expect(d.isSameDay(at(2026, 5, 5), at(2025, 5, 5))).toBe(false);
      expect(d.isSameMonth(at(2026, 5, 1), at(2026, 5, 31))).toBe(true);
      expect(d.isSameMonth(at(2026, 5, 1), at(2026, 6, 1))).toBe(false);
      expect(d.isSameYear(at(2026, 1, 1), at(2026, 12, 31))).toBe(true);
    });

    it("compare, before/after, within", () => {
      const a = at(2026, 1, 1);
      const b = at(2026, 1, 2);
      expect([b, a].sort(d.compareDates)).toEqual([a, b]);
      expect(d.isBefore(a, b)).toBe(true);
      expect(d.isAfter(a, b)).toBe(false);
      expect(d.isWithinRange(a, a, b)).toBe(true);
      expect(d.isWithinRange(at(2026, 1, 3), a, b)).toBe(false);
    });

    it("clamp", () => {
      const min = at(2026, 1, 10);
      const max = at(2026, 1, 20);
      expect(d.clampDate(at(2026, 1, 1), min, max)).toEqual(min);
      expect(d.clampDate(at(2026, 2, 1), min, max)).toEqual(max);
      expect(d.clampDate(at(2026, 1, 15), min, max)).toEqual(at(2026, 1, 15));
      expect(d.clampDate(at(2026, 1, 1))).toEqual(at(2026, 1, 1));
      expect(d.clampDate(min, min)).not.toBe(min);
    });

    it("day bounds compare calendar days, not times", () => {
      const min = at(2026, 1, 10, 15);
      const max = at(2026, 1, 20, 8);
      expect(d.isDayOutOfBounds(at(2026, 1, 10, 9), min, max)).toBe(false);
      expect(d.isDayOutOfBounds(at(2026, 1, 20, 23), min, max)).toBe(false);
      expect(d.isDayOutOfBounds(at(2026, 1, 9), min, max)).toBe(true);
      expect(d.isDayOutOfBounds(at(2026, 1, 21), min, null)).toBe(false);
      expect(d.isDayOutOfBounds(at(2026, 1, 21), null, max)).toBe(true);
    });
  });

  describe("misc", () => {
    it.each([
      [at(2026, 1, 1), 1],
      [at(2027, 1, 1), 53], // Friday → belongs to 2026-W53
      [at(2026, 12, 31), 53],
      [at(2025, 12, 29), 1], // Monday of 2026-W01
      [at(2026, 6, 15), 25],
    ])("ISO week of %s is %i", (date, week) => {
      expect(d.getISOWeek(date)).toBe(week);
    });

    it("withTime copies the time of day", () => {
      expect(d.withTime(at(2026, 3, 8), at(2000, 1, 1, 14, 5, 6, 7))).toEqual(at(2026, 3, 8, 14, 5, 6, 7));
    });
  });
});
