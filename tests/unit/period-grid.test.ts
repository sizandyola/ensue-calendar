import { buildDecadeGrid, buildYearGrid, decadeStart, nextPeriodFocus } from "../../src/lib/calendar";

const at = (y: number, m: number, d = 1) => new Date(y, m - 1, d);

describe("year / decade views (DP-5)", () => {
  it("year grid: 12 months, current, selected, disabled by min/max", () => {
    const g = buildYearGrid(2026, {
      today: at(2026, 3, 5),
      selected: at(2026, 7, 9),
      min: at(2026, 2, 28),
      max: at(2026, 10, 1),
    });
    expect(g.map((c) => c.key)).toEqual(Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`));
    expect(g[2].isCurrent).toBe(true);
    expect(g[6].isSelected).toBe(true);
    expect(g[0].isDisabled).toBe(true); // January ends before min
    expect(g[1].isDisabled).toBe(false); // min falls inside February
    expect(g[9].isDisabled).toBe(false); // max is Oct 1
    expect(g[10].isDisabled).toBe(true);
  });

  it("decade grid: decade plus one year either side", () => {
    expect(decadeStart(2026)).toBe(2020);
    expect(decadeStart(2030)).toBe(2030);
    const g = buildDecadeGrid(2026, { today: at(2026, 1), selected: at(2023, 5), min: at(2020, 6), max: at(2028, 1) });
    expect(g.map((c) => c.key)).toEqual([
      "2019",
      "2020",
      "2021",
      "2022",
      "2023",
      "2024",
      "2025",
      "2026",
      "2027",
      "2028",
      "2029",
      "2030",
    ]);
    expect(g[0].isOutside && g[11].isOutside).toBe(true);
    expect(g[7].isCurrent).toBe(true);
    expect(g[4].isSelected).toBe(true);
    expect(g[0].isDisabled).toBe(true);
    expect(g[1].isDisabled).toBe(false);
    expect(g[10].isDisabled).toBe(true);
  });

  it.each([
    ["ArrowLeft", at(2026, 5)],
    ["ArrowRight", at(2026, 7)],
    ["ArrowUp", at(2026, 2)],
    ["ArrowDown", at(2026, 10)],
    ["Home", at(2026, 5)],
    ["End", at(2026, 8)],
    ["PageUp", at(2025, 6)],
    ["PageDown", at(2027, 6)],
  ])("year view %s from June 2026", (key, expected) => {
    expect(nextPeriodFocus("year", at(2026, 6), key)).toEqual(expected);
  });

  it("year view crosses years and swaps in RTL", () => {
    expect(nextPeriodFocus("year", at(2026, 1), "ArrowLeft")).toEqual(at(2025, 12));
    expect(nextPeriodFocus("year", at(2026, 1), "ArrowLeft", true)).toEqual(at(2026, 2));
    expect(nextPeriodFocus("year", at(2026, 1), "Tab")).toBeNull();
  });

  it.each([
    ["ArrowLeft", 2025],
    ["ArrowRight", 2027],
    ["ArrowUp", 2022],
    ["ArrowDown", 2030],
    ["Home", 2023], // 2026 is index 7 → row starts at index 4 (2023)
    ["End", 2026],
    ["PageUp", 2016],
    ["PageDown", 2036],
  ])("decade view %s from 2026", (key, year) => {
    expect(nextPeriodFocus("multi-year", at(2026, 3), key)).toEqual(at(year, 1));
  });

  it("decade view RTL and unknown keys", () => {
    expect(nextPeriodFocus("multi-year", at(2026, 1), "ArrowRight", true)).toEqual(at(2025, 1));
    expect(nextPeriodFocus("multi-year", at(2026, 1), "ArrowLeft", true)).toEqual(at(2027, 1));
    expect(nextPeriodFocus("multi-year", at(2026, 1), "x")).toBeNull();
  });
});
