import {
  definePreset,
  lastDays,
  lastHours,
  lastMonth,
  lastMonths,
  thisMonth,
  today,
  yesterday,
} from "../../src/lib/presets";
import { resetCalendarDefaults, setCalendarDefaults } from "../../src/lib/config";

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0, ms = 0) => new Date(y, m - 1, d, h, min, s, ms);
const now = at(2026, 12, 2, 14, 37, 12, 345);

describe("preset library (RP-3, RP-9)", () => {
  afterEach(() => resetCalendarDefaults());

  it("lastHours is exact to the millisecond", () => {
    expect(lastHours(24).range(now)).toEqual({ start: at(2026, 12, 1, 14, 37, 12, 345), end: now });
    expect(lastHours(1).range(now).start).toEqual(at(2026, 12, 2, 13, 37, 12, 345));
    expect(now.getTime() - lastHours(48).range(now).start.getTime()).toBe(48 * 3_600_000);
  });

  it("today and yesterday", () => {
    expect(today().range(now)).toEqual({ start: at(2026, 12, 2), end: now });
    expect(yesterday().range(now)).toEqual({ start: at(2026, 12, 1), end: at(2026, 12, 1, 23, 59, 59, 999) });
  });

  it("lastDays keeps the time of day", () => {
    expect(lastDays(7).range(now)).toEqual({ start: at(2026, 11, 25, 14, 37, 12, 345), end: now });
  });

  it("thisMonth, lastMonth and lastMonths", () => {
    expect(thisMonth().range(now)).toEqual({ start: at(2026, 12, 1), end: now });
    expect(lastMonth().range(now)).toEqual({ start: at(2026, 11, 1), end: at(2026, 11, 30, 23, 59, 59, 999) });
    expect(lastMonth().range(at(2026, 1, 15))).toEqual({
      start: at(2025, 12, 1),
      end: at(2025, 12, 31, 23, 59, 59, 999),
    });
    expect(lastMonths(3).range(now)).toEqual({ start: at(2026, 9, 2, 14, 37, 12, 345), end: now });
    expect(lastMonths(1).range(at(2026, 3, 31, 9)).start).toEqual(at(2026, 2, 28, 9));
  });

  it("computes at selection time: the same preset gives new ranges for new `now`", () => {
    const p = lastHours(6);
    expect(p.range(now).end).toEqual(now);
    const later = at(2026, 12, 3, 8);
    expect(p.range(later)).toEqual({ start: at(2026, 12, 3, 2), end: later });
  });

  it("returned dates are new objects (callers may mutate them)", () => {
    const r = today().range(now);
    expect(r.end).not.toBe(now);
  });

  it("has stable ids and English labels by default", () => {
    expect(
      [lastHours(1), lastHours(24), today(), yesterday(), lastDays(7), thisMonth(), lastMonth(), lastMonths(3)].map(
        (p) => [p.id, p.label],
      ),
    ).toEqual([
      ["last-1-hours", "Last Hour"],
      ["last-24-hours", "Last 24 Hours"],
      ["today", "Today"],
      ["yesterday", "Yesterday"],
      ["last-7-days", "Last 7 Days"],
      ["this-month", "This Month"],
      ["last-month", "Last Month"],
      ["last-3-months", "Last 3 Months"],
    ]);
  });

  it("labels follow the global defaults at read time, unless fixed", () => {
    const p = lastHours(12);
    const fixed = today({ label: "Heute", id: "heute" });
    setCalendarDefaults({ labels: { presets: { lastHours: "Últimas {n} horas", today: "Hoy" } } });
    expect(p.label).toBe("Últimas 12 horas");
    expect(today().label).toBe("Hoy");
    expect(fixed.label).toBe("Heute");
    expect(fixed.id).toBe("heute");
  });

  it("rejects invalid counts and definitions", () => {
    expect(() => lastHours(0)).toThrow(/positive integer/);
    expect(() => lastDays(1.5)).toThrow(/positive integer/);
    expect(() => lastMonths(-1)).toThrow(/positive integer/);
    const range = (n: Date) => ({ start: n, end: n });
    expect(() => definePreset({ id: "", label: "x", range })).toThrow(/id/);
    expect(() => definePreset({ id: "x", label: "x", range: null as never })).toThrow(/range/);
    const ok = { id: "x", label: "x", range };
    expect(definePreset(ok)).toBe(ok);
  });

  // QA-2: America/New_York, fall back on 2026-11-01
  it.runIf(process.env.TZ === "America/New_York")("DST: hour presets stay exact, day presets keep wall clock", () => {
    const afterFallBack = at(2026, 11, 1, 12);
    expect(afterFallBack.getTime() - lastHours(24).range(afterFallBack).start.getTime()).toBe(24 * 3_600_000);
    expect(lastHours(24).range(afterFallBack).start).toEqual(at(2026, 10, 31, 13));
    expect(lastDays(1).range(afterFallBack).start).toEqual(at(2026, 10, 31, 12));
  });
});
