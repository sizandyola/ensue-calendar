import {
  DEFAULT_LABELS,
  formatLabel,
  getCalendarDefaults,
  resetCalendarDefaults,
  resolveCalendarConfig,
  setCalendarDefaults,
  subscribeCalendarDefaults,
} from "../../src/lib/config";

describe("config & labels (SH-1 – SH-3)", () => {
  afterEach(() => resetCalendarDefaults());

  it("has English defaults, Sunday and M/d/yyyy", () => {
    const d = getCalendarDefaults();
    expect(d.locale).toBe("en-US");
    expect(d.firstDayOfWeek).toBe(0);
    expect(d.dateFormat).toBe("M/d/yyyy");
    expect(d.labels.today).toBe("Today");
  });

  it("merges global overrides deeply and notifies subscribers", () => {
    const listener = vi.fn();
    const off = subscribeCalendarDefaults(listener);
    setCalendarDefaults({ locale: "es-ES", labels: { today: "Hoy", presets: { yesterday: "Ayer" } } });
    expect(listener).toHaveBeenCalledTimes(1);
    const d = getCalendarDefaults();
    expect(d.labels.today).toBe("Hoy");
    expect(d.labels.clear).toBe("Clear"); // untouched keys stay
    expect(d.labels.presets.yesterday).toBe("Ayer");
    expect(d.labels.presets.today).toBe("Today");
    off();
    resetCalendarDefaults();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getCalendarDefaults().labels.today).toBe("Today");
  });

  it("per-instance overrides win over globals without changing them", () => {
    setCalendarDefaults({ dateFormat: "dd/MM/yyyy", labels: { apply: "OK" } });
    const r = resolveCalendarConfig({ labels: { apply: "Go" }, theme: "dark", locale: undefined });
    expect(r.labels.apply).toBe("Go");
    expect(r.dateFormat).toBe("dd/MM/yyyy");
    expect(r.theme).toBe("dark");
    expect(r.locale).toBe("en-US");
    expect(getCalendarDefaults().labels.apply).toBe("OK");
  });

  it("resolves first day of week from the locale or normalises numbers", () => {
    expect(resolveCalendarConfig({ firstDayOfWeek: "locale", locale: "en-GB" }).firstDayOfWeek).toBe(1);
    expect(resolveCalendarConfig({ firstDayOfWeek: "locale", locale: "en-US" }).firstDayOfWeek).toBe(0);
    expect(resolveCalendarConfig({ firstDayOfWeek: 6 }).firstDayOfWeek).toBe(6);
  });

  it("every default label is a non-empty string or plural form", () => {
    const check = (value: unknown) => {
      if (typeof value === "string") expect(value.length).toBeGreaterThan(0);
      else expect((value as { other: string }).other.length).toBeGreaterThan(0);
    };
    const { presets, ...rest } = DEFAULT_LABELS;
    Object.values(rest).forEach(check);
    Object.values(presets).forEach(check);
  });

  describe("formatLabel", () => {
    it("fills placeholders and keeps unknown ones visible", () => {
      expect(formatLabel("Date is before {min}", { min: "1/1/2026" })).toBe("Date is before 1/1/2026");
      expect(formatLabel("Week {n}", {})).toBe("Week {n}");
    });

    it("chooses plural forms with Intl.PluralRules", () => {
      const label = DEFAULT_LABELS.presets.lastHours;
      expect(formatLabel(label, { n: 1 })).toBe("Last Hour");
      expect(formatLabel(label, { n: 24 })).toBe("Last 24 Hours");
      expect(formatLabel({ zero: "none", other: "{n}" }, { n: 0 })).toBe("none");
      expect(formatLabel({ other: "{n} x" }, { n: 0 })).toBe("0 x");
      expect(formatLabel({ few: "{n} dni", other: "{n} dnia" }, { n: 3 }, "pl-PL")).toBe("3 dni");
    });
  });
});
