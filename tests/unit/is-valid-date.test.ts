import { isValidDate } from "../../src/lib";

describe("isValidDate", () => {
  it("accepts real dates", () => {
    expect(isValidDate(new Date(2026, 0, 1))).toBe(true);
  });

  it("rejects invalid dates and non-dates", () => {
    expect(isValidDate(new Date("nope"))).toBe(false);
    expect(isValidDate("2026-01-01")).toBe(false);
    expect(isValidDate(null)).toBe(false);
  });
});
