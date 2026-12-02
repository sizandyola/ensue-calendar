import { buildMonthGrid, isDateDisabled, nextFocusDate } from "../../src/lib/calendar";

const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h);
const flat = (g: ReturnType<typeof buildMonthGrid>) => g.weeks.flat();
const cell = (g: ReturnType<typeof buildMonthGrid>, key: string) => flat(g).find((c) => c.key === key)!;

describe("month grid model", () => {
  it("lays out 6 weeks starting on the configured first day", () => {
    const sun = buildMonthGrid({ month: at(2026, 3, 15), today: at(2026, 3, 5) });
    expect(sun.weekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(sun.weeks).toHaveLength(6);
    expect(sun.weeks[0][0].key).toBe("2026-03-01"); // March 2026 starts on Sunday
    const mon = buildMonthGrid({ month: at(2026, 3, 15), firstDayOfWeek: 1 });
    expect(mon.weekdays).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(mon.weeks[0][0].key).toBe("2026-02-23");
    expect(mon.weeks[0][0].inMonth).toBe(false);
  });

  it("can use only the weeks the month needs", () => {
    expect(buildMonthGrid({ month: at(2026, 2, 1), fixedWeeks: false }).weeks).toHaveLength(4); // Feb 2026: Sun–Sat
    expect(buildMonthGrid({ month: at(2026, 8, 1), fixedWeeks: false }).weeks).toHaveLength(6);
  });

  it("flags today, selection and disabled days", () => {
    const g = buildMonthGrid({
      month: at(2026, 3, 1),
      today: at(2026, 3, 5, 15),
      selected: at(2026, 3, 10, 9),
      min: at(2026, 3, 3, 12),
      max: at(2026, 3, 28),
      dateFilter: (d) => d.getDay() !== 0,
    });
    expect(cell(g, "2026-03-05").isToday).toBe(true);
    expect(cell(g, "2026-03-10").isSelected).toBe(true);
    expect(cell(g, "2026-03-02").isDisabled).toBe(true); // before min
    expect(cell(g, "2026-03-03").isDisabled).toBe(false); // min day itself, despite the time
    expect(cell(g, "2026-03-29").isDisabled).toBe(true); // Sunday + after max
    expect(cell(g, "2026-03-08").isDisabled).toBe(true); // Sunday filtered
  });

  it("marks a committed range", () => {
    const g = buildMonthGrid({ month: at(2026, 3, 1), rangeStart: at(2026, 3, 10), rangeEnd: at(2026, 3, 13) });
    expect(cell(g, "2026-03-10")).toMatchObject({ isRangeStart: true, isSelected: true, isInRange: false });
    expect(cell(g, "2026-03-11")).toMatchObject({ isInRange: true, isSelected: false, isPreview: false });
    expect(cell(g, "2026-03-13")).toMatchObject({ isRangeEnd: true, isSelected: true });
    expect(cell(g, "2026-03-14").isInRange).toBe(false);
  });

  it("previews a range from the start to the hovered day, in either direction (RP-2)", () => {
    const g = buildMonthGrid({ month: at(2026, 3, 1), rangeStart: at(2026, 3, 10), preview: at(2026, 3, 7) });
    expect(cell(g, "2026-03-07")).toMatchObject({ isRangeStart: true, isPreview: true, isSelected: false });
    expect(cell(g, "2026-03-08")).toMatchObject({ isInRange: true, isPreview: true });
    expect(cell(g, "2026-03-10")).toMatchObject({ isRangeEnd: true, isPreview: true });
    expect(cell(g, "2026-03-11").isPreview).toBe(false);
  });

  it("isDateDisabled without constraints", () => {
    expect(isDateDisabled(at(2026, 1, 1), {})).toBe(false);
  });
});

describe("grid keyboard model (A11Y-2)", () => {
  const d = at(2026, 3, 11); // Wednesday
  it.each([
    ["ArrowLeft", {}, at(2026, 3, 10)],
    ["ArrowRight", {}, at(2026, 3, 12)],
    ["ArrowLeft", { rtl: true }, at(2026, 3, 12)],
    ["ArrowRight", { rtl: true }, at(2026, 3, 10)],
    ["ArrowUp", {}, at(2026, 3, 4)],
    ["ArrowDown", {}, at(2026, 3, 18)],
    ["Home", {}, at(2026, 3, 8)],
    ["Home", { firstDayOfWeek: 1 }, at(2026, 3, 9)],
    ["End", {}, at(2026, 3, 14)],
    ["End", { firstDayOfWeek: 1 }, at(2026, 3, 15)],
    ["PageUp", {}, at(2026, 2, 11)],
    ["PageDown", {}, at(2026, 4, 11)],
    ["PageUp", { shiftKey: true }, at(2025, 3, 11)],
    ["PageDown", { shiftKey: true }, at(2027, 3, 11)],
  ] as const)("%s %o", (key, opts, expected) => {
    expect(nextFocusDate(d, key, opts)).toEqual(expected);
  });

  it("returns null for other keys and clamps month ends", () => {
    expect(nextFocusDate(d, "Enter")).toBeNull();
    expect(nextFocusDate(at(2026, 1, 31), "PageDown")).toEqual(at(2026, 2, 28));
  });
});
