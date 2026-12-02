import {
  coerceRange,
  formatRange,
  sameRange,
  sameRangeValidity,
  serializeRange,
  validateRange,
  wholeDays,
} from "../../src/lib/calendar";

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0, ms = 0) => new Date(y, m - 1, d, h, min, s, ms);
const march = { start: at(2026, 3, 1), end: at(2026, 3, 31) };

describe("date ranges (RP-1, RP-2)", () => {
  it.each([
    ["object", { start: at(2026, 3, 1), end: at(2026, 3, 31) }],
    ["tuple", [at(2026, 3, 1), at(2026, 3, 31)]],
    ["ISO interval", "2026-03-01/2026-03-31"],
    ["JSON object", '{"start":"2026-03-01","end":"2026-03-31"}'],
    ["JSON tuple", '["2026-03-01","2026-03-31"]'],
    ["reversed", { start: "2026-03-31", end: "2026-03-01" }],
  ])("coerces %s", (_label, input) => {
    expect(coerceRange(input)).toEqual(march);
  });

  it.each([
    null,
    undefined,
    "",
    "2026-03-01",
    "x/y",
    "{bad",
    { start: at(2026, 1, 1) },
    [new Date("nope"), at(2026, 1, 1)],
    42,
  ])("rejects %j", (input) => {
    expect(coerceRange(input)).toBeNull();
  });

  it("keeps exact times from ISO date-times", () => {
    expect(coerceRange("2026-03-01T13:37:00/2026-03-02T09:00:00")).toEqual({
      start: at(2026, 3, 1, 13, 37),
      end: at(2026, 3, 2, 9),
    });
  });

  it("wholeDays covers the first to the last day in either order", () => {
    expect(wholeDays(at(2026, 3, 9, 15), at(2026, 3, 5, 8))).toEqual({
      start: at(2026, 3, 5),
      end: at(2026, 3, 9, 23, 59, 59, 999),
    });
  });

  it("sameRange", () => {
    expect(sameRange(null, undefined)).toBe(true);
    expect(sameRange(march, { ...march })).toBe(true);
    expect(sameRange(march, null)).toBe(false);
    expect(sameRange(march, { start: march.start, end: at(2026, 3, 30) })).toBe(false);
  });

  it("validateRange", () => {
    expect(validateRange(null, {})).toEqual({ valid: true });
    expect(validateRange(null, { required: true })).toEqual({ valid: false, required: true });
    expect(validateRange(march, { min: at(2026, 3, 1, 12), max: at(2026, 3, 31) })).toEqual({ valid: true });
    expect(validateRange(march, { min: at(2026, 3, 2), max: at(2026, 3, 30) })).toEqual({
      valid: false,
      min: true,
      max: true,
    });
    expect(sameRangeValidity({ valid: true }, { valid: true })).toBe(true);
    expect(sameRangeValidity({ valid: false, min: true }, { valid: false, max: true })).toBe(false);
  });

  it("formatRange and serializeRange", () => {
    expect(formatRange(march, "M/d/yyyy")).toBe("3/1/2026 – 3/31/2026");
    expect(formatRange({ start: at(2026, 3, 1), end: at(2026, 3, 1, 23) }, "M/d/yyyy")).toBe("3/1/2026");
    expect(formatRange(march, "d MMM", "en-US", " to ")).toBe("1 Mar to 31 Mar");
    expect(serializeRange({ start: at(2026, 3, 1, 13, 5), end: at(2026, 3, 2) })).toBe(
      "2026-03-01T13:05:00/2026-03-02T00:00:00",
    );
    expect(serializeRange(null)).toBeNull();
  });
});
