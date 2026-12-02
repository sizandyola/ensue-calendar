import {
  coerceBlocked,
  isRangeAllowed,
  moveEvent,
  resizeEvent,
  shiftEventDays,
  snapMinutes,
  type CalendarEvent,
} from "../../src/lib/scheduler";

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);
const ev: CalendarEvent = { id: 1, title: "x", start: at(2026, 3, 11, 9), end: at(2026, 3, 11, 10, 30) };

describe("edit helpers (SC-13, SC-19)", () => {
  it("snapMinutes", () => {
    expect(snapMinutes(37, 15)).toBe(30);
    expect(snapMinutes(38, 15)).toBe(45);
    expect(snapMinutes(10, 0)).toBe(10);
  });

  it("move keeps the duration; shift by days keeps wall-clock times", () => {
    expect(moveEvent(ev, at(2026, 3, 12, 14))).toMatchObject({
      start: at(2026, 3, 12, 14),
      end: at(2026, 3, 12, 15, 30),
    });
    expect(shiftEventDays(ev, -2)).toMatchObject({ start: at(2026, 3, 9, 9), end: at(2026, 3, 9, 10, 30) });
  });

  it("resize respects the minimum length; all-day resizes by whole days", () => {
    expect(resizeEvent(ev, at(2026, 3, 11, 12)).end).toEqual(at(2026, 3, 11, 12));
    expect(resizeEvent(ev, at(2026, 3, 11, 8)).end).toEqual(at(2026, 3, 11, 9, 15));
    const allDay = { ...ev, allDay: true, start: at(2026, 3, 11), end: at(2026, 3, 12) };
    expect(resizeEvent(allDay, at(2026, 3, 13, 15)).end).toEqual(at(2026, 3, 14));
    expect(resizeEvent(allDay, at(2026, 3, 1)).end).toEqual(at(2026, 3, 12));
  });

  it("isRangeAllowed: min/max days and blocked ranges", () => {
    const limits = {
      minDate: at(2026, 3, 10),
      maxDate: at(2026, 3, 20),
      blocked: [{ start: at(2026, 3, 12, 12), end: at(2026, 3, 12, 13) }],
    };
    expect(isRangeAllowed(at(2026, 3, 10, 0), at(2026, 3, 10, 1), limits)).toBe(true);
    expect(isRangeAllowed(at(2026, 3, 9, 23), at(2026, 3, 10, 1), limits)).toBe(false);
    expect(isRangeAllowed(at(2026, 3, 20, 23), at(2026, 3, 21), limits)).toBe(true); // exclusive end at midnight
    expect(isRangeAllowed(at(2026, 3, 20, 23), at(2026, 3, 21, 1), limits)).toBe(false);
    expect(isRangeAllowed(at(2026, 3, 12, 11), at(2026, 3, 12, 12), limits)).toBe(true);
    expect(isRangeAllowed(at(2026, 3, 12, 11), at(2026, 3, 12, 12, 30), limits)).toBe(false);
    expect(isRangeAllowed(at(2000, 1, 1), at(2000, 1, 2), {})).toBe(true);
  });

  it("coerceBlocked", () => {
    expect(
      coerceBlocked([
        { start: "2026-03-12T12:00", end: "2026-03-12T13:00", label: "Lunch" },
        { start: at(2026, 1, 2), end: at(2026, 1, 1) },
        null,
        { start: "x", end: "y" },
      ]),
    ).toEqual([{ start: at(2026, 3, 12, 12), end: at(2026, 3, 12, 13), label: "Lunch" }]);
    expect(coerceBlocked("nope")).toEqual([]);
  });
});
