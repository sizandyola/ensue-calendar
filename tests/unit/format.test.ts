import {
  formatDate,
  formatIntl,
  getDayPeriods,
  getLocaleFirstDayOfWeek,
  getMonthNames,
  getWeekdayNames,
  parseDate,
  parseISODate,
  toDateValue,
  toISODateString,
  toISOLocalString,
} from "../../src/lib/format";

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s);
const sample = at(2026, 3, 5, 14, 7, 9); // Thursday

describe("formatDate (SH-2)", () => {
  it.each([
    ["yyyy", "2026"],
    ["yy", "26"],
    ["MMMM", "March"],
    ["MMM", "Mar"],
    ["MM", "03"],
    ["M", "3"],
    ["dd", "05"],
    ["d", "5"],
    ["EEEE", "Thursday"],
    ["EEE", "Thu"],
    ["HH", "14"],
    ["H", "14"],
    ["hh", "02"],
    ["h", "2"],
    ["mm", "07"],
    ["m", "7"],
    ["ss", "09"],
    ["s", "9"],
    ["a", "PM"],
  ])("token %s → %s", (token, expected) => {
    expect(formatDate(sample, token)).toBe(expected);
  });

  it("formats common patterns and literals", () => {
    expect(formatDate(sample, "M/d/yyyy")).toBe("3/5/2026");
    expect(formatDate(sample, "MM/dd/yyyy hh:mm a")).toBe("03/05/2026 02:07 PM");
    expect(formatDate(sample, "EEEE, MMMM d 'at' H:mm")).toBe("Thursday, March 5 at 14:07");
    expect(formatDate(sample, "'It''s' yyyy")).toBe("It's 2026");
  });

  it("handles midnight and noon in 12-hour formats", () => {
    expect(formatDate(at(2026, 1, 1, 0, 0), "h:mm a")).toBe("12:00 AM");
    expect(formatDate(at(2026, 1, 1, 12, 0), "h:mm a")).toBe("12:00 PM");
  });

  it("uses the locale for names", () => {
    expect(formatDate(sample, "EEEE d MMMM", "es-ES")).toBe("jueves 5 marzo");
  });
});

describe("parseDate (SH-2, DP-3)", () => {
  const patterns = [
    "M/d/yyyy",
    "MM/dd/yyyy",
    "MM/dd/yyyy hh:mm a",
    "yyyy-MM-dd HH:mm:ss",
    "d MMM yy",
    "EEEE, MMMM d, yyyy h:m:s a",
    "EEE dd.MM.yyyy H:mm",
    "'Day' d 'of' MMMM yyyy",
  ];
  const dates = [
    at(2026, 3, 5, 14, 7, 9),
    at(2026, 12, 31, 0, 0, 0),
    at(2027, 1, 1, 12, 30, 59),
    at(2028, 2, 29, 23, 59, 0),
  ];

  it.each(patterns)("round-trips every supported token in %s", (pattern) => {
    for (const date of dates) {
      const text = formatDate(date, pattern);
      const parsed = parseDate(text, pattern);
      const expected = new Date(date);
      if (!/[Hhms]/.test(pattern)) expected.setHours(0, 0, 0, 0);
      if (!/s/.test(pattern)) expected.setSeconds(0);
      expect(parsed, `${pattern}: ${text}`).toEqual(expected);
    }
  });

  it("round-trips with a non-English locale", () => {
    const text = formatDate(sample, "d MMMM yyyy", "de-DE");
    expect(parseDate(text, "d MMMM yyyy", { locale: "de-DE" })).toEqual(at(2026, 3, 5));
  });

  it("is lenient about digits, case and spacing", () => {
    expect(parseDate("1/5/2026", "MM/dd/yyyy")).toEqual(at(2026, 1, 5));
    expect(parseDate(" 01/05/2026 9:5 pm ", "MM/dd/yyyy hh:mm a")).toEqual(at(2026, 1, 5, 21, 5));
    expect(parseDate("5 MARCH 2026", "d MMMM yyyy")).toEqual(at(2026, 3, 5));
  });

  it("time-only patterns keep the reference day", () => {
    const reference = at(2026, 7, 4);
    expect(parseDate("12:30 AM", "h:mm a", { reference })).toEqual(at(2026, 7, 4, 0, 30));
    expect(parseDate("12:30 PM", "h:mm a", { reference })).toEqual(at(2026, 7, 4, 12, 30));
    expect(parseDate("9:00", "H:mm")?.getHours()).toBe(9);
  });

  it.each([
    ["2/30/2026", "M/d/yyyy"],
    ["13/1/2026", "M/d/yyyy"],
    ["0/1/2026", "M/d/yyyy"],
    ["1/32/2026", "M/d/yyyy"],
    ["1/1/26", "M/d/yyyy"],
    ["25:00", "HH:mm"],
    ["10:60", "HH:mm"],
    ["10:00:61", "HH:mm:ss"],
    ["0:00 AM", "h:mm a"],
    ["hello", "M/d/yyyy"],
    ["", "M/d/yyyy"],
    ["1/1/2026", "'literal only'"],
  ])("rejects %j for %s", (text, pattern) => {
    expect(parseDate(text, pattern)).toBeNull();
  });
});

describe("ISO attribute parsing (SH-4)", () => {
  it("reads date-only and zone-less values as local time", () => {
    expect(parseISODate("2026-03-05")).toEqual(at(2026, 3, 5));
    expect(parseISODate("2026-03-05T14:07")).toEqual(at(2026, 3, 5, 14, 7));
    expect(parseISODate("2026-03-05 14:07:09.5")).toEqual(new Date(2026, 2, 5, 14, 7, 9, 500));
  });

  it("reads zoned values as absolute instants", () => {
    expect(parseISODate("2026-03-05T14:07:00Z")?.getTime()).toBe(Date.UTC(2026, 2, 5, 14, 7));
    expect(parseISODate("2026-03-05T14:07:00+05:45")?.getTime()).toBe(Date.UTC(2026, 2, 5, 8, 22));
  });

  it.each(["", null, undefined, "2026-02-30", "2026-13-01", "2026-01-01T24:00", "05/03/2026", "2026-1-1"])(
    "rejects %j",
    (value) => {
      expect(parseISODate(value)).toBeNull();
    },
  );

  it("writes local ISO strings", () => {
    expect(toISODateString(sample)).toBe("2026-03-05");
    expect(toISOLocalString(sample)).toBe("2026-03-05T14:07:09");
    expect(parseISODate(toISOLocalString(sample))).toEqual(sample);
  });
});

describe("Intl helpers", () => {
  it("names and periods", () => {
    expect(getMonthNames()[0]).toBe("January");
    expect(getMonthNames("en-US", "short")[11]).toBe("Dec");
    expect(getWeekdayNames()[0]).toBe("Sunday");
    expect(getWeekdayNames("en-US", "narrow")).toHaveLength(7);
    expect(getDayPeriods()).toEqual(["AM", "PM"]);
    expect(getDayPeriods("de-DE")).toEqual(["AM", "PM"]);
    expect(formatIntl(sample, { month: "long", year: "numeric" })).toBe("March 2026");
  });

  it("first day of week from locale (SH-3)", () => {
    expect(getLocaleFirstDayOfWeek("en-US")).toBe(0);
    expect(getLocaleFirstDayOfWeek("en-GB")).toBe(1);
    expect(getLocaleFirstDayOfWeek("not a locale!", 6)).toBe(6);
  });
});

describe("parseDate AM/PM leniency", () => {
  it("accepts ASCII am/pm for locales with other markers", () => {
    expect(parseDate("03/06/2026 09:00 pm", "MM/dd/yyyy hh:mm a", { locale: "es-ES" })).toEqual(
      new Date(2026, 2, 6, 21, 0),
    );
    expect(parseDate("03/06/2026 09:00 a.m.", "MM/dd/yyyy hh:mm a", { locale: "es-ES" })).toEqual(
      new Date(2026, 2, 6, 9, 0),
    );
    expect(parseDate("03/06/2026 09:00 p. m.", "MM/dd/yyyy hh:mm a", { locale: "es-ES" })).toEqual(
      new Date(2026, 2, 6, 21, 0),
    );
  });
});

describe("toDateValue (writeValue coercion)", () => {
  it("passes valid Dates through and rejects invalid ones", () => {
    const d = new Date(2026, 4, 1);
    expect(toDateValue(d)).toBe(d);
    expect(toDateValue(new Date(Number.NaN))).toBeNull();
  });

  it("reads zone-less ISO strings as local time, zoned ones as instants", () => {
    expect(toDateValue("2026-05-01")).toEqual(new Date(2026, 4, 1));
    expect(toDateValue("2026-05-01T08:30:00")).toEqual(new Date(2026, 4, 1, 8, 30));
    expect(toDateValue("2026-05-01T00:00:00Z")?.getTime()).toBe(Date.UTC(2026, 4, 1));
  });

  it("accepts .NET 7-digit fractions", () => {
    expect(toDateValue("2026-05-01T08:30:00.1234567")).toEqual(new Date(2026, 4, 1, 8, 30, 0, 123));
    expect(toDateValue("2026-05-01T00:00:00.0000000Z")?.getTime()).toBe(Date.UTC(2026, 4, 1));
  });

  it("accepts epoch milliseconds", () => {
    expect(toDateValue(Date.UTC(2026, 4, 1))?.getTime()).toBe(Date.UTC(2026, 4, 1));
    expect(toDateValue(Number.NaN)).toBeNull();
  });

  it("returns null for empty, non-ISO and other values", () => {
    for (const v of [null, undefined, "", "   ", "05/01/2026", "not a date", "2026-13-45", {}, true]) {
      expect(toDateValue(v)).toBeNull();
    }
  });
});
