import { sameValidity, validateDate } from "../../src/lib/calendar";

const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h);

describe("validateDate (DP-3)", () => {
  const bounds = { min: at(2026, 3, 10, 12), max: at(2026, 3, 20, 8) };
  it("valid values", () => {
    expect(validateDate(null, {})).toEqual({ valid: true });
    expect(validateDate(at(2026, 3, 10), bounds)).toEqual({ valid: true }); // min day, earlier time
    expect(validateDate(at(2026, 3, 20, 23), bounds)).toEqual({ valid: true });
  });
  it("errors", () => {
    expect(validateDate(null, { required: true })).toEqual({ valid: false, required: true });
    expect(validateDate(null, { required: true, parseError: true })).toEqual({ valid: false, parse: true });
    expect(validateDate(at(2026, 3, 9), bounds)).toEqual({ valid: false, min: true });
    expect(validateDate(at(2026, 3, 21), bounds)).toEqual({ valid: false, max: true });
    expect(validateDate(at(2026, 3, 15), { dateFilter: () => false })).toEqual({ valid: false, filter: true });
  });
  it("sameValidity compares every key", () => {
    expect(sameValidity({ valid: true }, { valid: true })).toBe(true);
    expect(sameValidity({ valid: false, min: true }, { valid: false, max: true })).toBe(false);
  });
});
