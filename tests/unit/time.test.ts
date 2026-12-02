import {
  atMinutes,
  buildTimeSlots,
  coerceTime,
  minutesOfDay,
  nearestSlot,
  validateDateTime,
  validateTime,
} from "../../src/lib/time";

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s);

describe("time helpers (TP-1, TP-2)", () => {
  it("minutesOfDay / atMinutes", () => {
    expect(minutesOfDay(at(2026, 1, 1, 13, 45))).toBe(825);
    expect(atMinutes(at(2026, 1, 1, 9, 9, 9), 90)).toEqual(at(2026, 1, 1, 1, 30));
  });

  it("coerceTime", () => {
    const ref = at(2026, 3, 5, 12);
    expect(coerceTime("09:30", ref)).toEqual(at(2026, 3, 5, 9, 30));
    expect(coerceTime("9:05:07", ref)).toEqual(at(2026, 3, 5, 9, 5, 7));
    expect(coerceTime("2026-01-02T08:00", ref)).toEqual(at(2026, 1, 2, 8));
    const d = at(2026, 1, 1, 7);
    expect(coerceTime(d)).toBe(d);
    for (const bad of ["24:00", "10:60", "x", "", null, 5, new Date("x")]) expect(coerceTime(bad, ref)).toBeNull();
  });

  it("slots: step, labels, selection, min/max", () => {
    const day = at(2026, 3, 5);
    const slots = buildTimeSlots({
      day,
      step: 30,
      format: "h:mm a",
      min: at(2026, 3, 5, 9),
      max: at(2026, 3, 5, 17),
      selected: at(2026, 3, 5, 10, 30),
    });
    expect(slots).toHaveLength(48);
    expect(slots[0]).toMatchObject({ key: "00:00", label: "12:00 AM", minutes: 0, isDisabled: true });
    expect(slots[18]).toMatchObject({ key: "09:00", label: "9:00 AM", isDisabled: false });
    expect(slots[21].isSelected).toBe(true);
    expect(slots[34]).toMatchObject({ key: "17:00", isDisabled: false });
    expect(slots[35].isDisabled).toBe(true);
    expect(buildTimeSlots({ day, step: 15, format: "HH:mm" })).toHaveLength(96);
    expect(buildTimeSlots({ day, step: 0, format: "HH:mm" })).toHaveLength(1440);
    expect(buildTimeSlots({ day, step: 5000, format: "HH:mm" })).toHaveLength(1);
  });

  it.runIf(process.env.TZ === "America/New_York")("DST spring-forward day drops the skipped hour (QA-2)", () => {
    const slots = buildTimeSlots({ day: at(2026, 3, 8), step: 30, format: "HH:mm" });
    expect(slots.map((s) => s.key)).not.toContain("02:00");
    expect(slots).toHaveLength(46);
  });

  it("nearestSlot", () => {
    const slots = buildTimeSlots({ day: at(2026, 1, 1), step: 30, format: "HH:mm" });
    expect(slots[nearestSlot(slots, at(2026, 1, 1, 10, 40))].key).toBe("10:30");
    expect(slots[nearestSlot(slots, at(2026, 1, 1, 10, 50))].key).toBe("11:00");
  });

  it("validateTime compares time of day only", () => {
    const opts = { min: at(2000, 1, 1, 9), max: at(2000, 1, 1, 17) };
    expect(validateTime(at(2026, 5, 5, 9), opts)).toEqual({ valid: true });
    expect(validateTime(at(2026, 5, 5, 8, 59), opts)).toEqual({ valid: false, min: true });
    expect(validateTime(at(2026, 5, 5, 17, 0, 1), opts)).toEqual({ valid: false, max: true });
    expect(validateTime(null, { required: true })).toEqual({ valid: false, required: true });
    expect(validateTime(null, { parseError: true })).toEqual({ valid: false, parse: true });
  });

  it("validateDateTime compares exactly and filters days", () => {
    const opts = {
      min: at(2026, 3, 5, 9),
      max: at(2026, 3, 6, 17),
      dateFilter: (d: Date) => d.getDate() !== 6 || d.getHours() < 12,
    };
    expect(validateDateTime(at(2026, 3, 5, 9), opts)).toEqual({ valid: true });
    expect(validateDateTime(at(2026, 3, 5, 8), opts)).toEqual({ valid: false, min: true });
    expect(validateDateTime(at(2026, 3, 6, 18), opts)).toEqual({ valid: false, max: true, filter: true });
    expect(validateDateTime(null, { required: true })).toEqual({ valid: false, required: true });
    expect(validateDateTime(null, { parseError: true })).toEqual({ valid: false, parse: true });
  });
});
