import {
  agendaDays,
  hiddenCounts,
  isSpanning,
  lastEventDay,
  layoutDay,
  layoutSpans,
  navigateDate,
  normalizeEvents,
  overlaps,
  visibleRange,
  weekRows,
  type CalendarEvent,
} from "../../src/lib/scheduler";

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);
let seq = 0;
const ev = (start: Date, end: Date, extra: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: ++seq,
  title: `e${seq}`,
  start,
  end,
  ...extra,
});
const keys = (days: Date[]) => days.map((d) => `${d.getMonth() + 1}/${d.getDate()}`);

describe("event model (SC-3)", () => {
  it("maps consumer items, drops invalid ones, fixes reversed and zero-length events", () => {
    const items = [
      { key: 1, name: "A", from: at(2026, 3, 5, 10), to: at(2026, 3, 5, 11) },
      { key: 2, name: "B", from: at(2026, 3, 5, 12), to: at(2026, 3, 5, 11) },
      { key: 3, name: "C", from: at(2026, 3, 5, 9), to: at(2026, 3, 5, 9) },
      { key: 4, name: "bad", from: new Date("x"), to: at(2026, 1, 1) },
      null,
    ];
    const out = normalizeEvents(items, (i) =>
      i ? { id: i.key, title: i.name, start: i.from, end: i.to, data: i } : null,
    );
    expect(out.map((e) => e.id)).toEqual([1, 2, 3]);
    expect(out[1]).toMatchObject({ start: at(2026, 3, 5, 11), end: at(2026, 3, 5, 12) });
    expect(out[2].end).toEqual(at(2026, 3, 5, 9, 1));
    expect(out[0].data).toBe(items[0]);
    expect(normalizeEvents(null)).toEqual([]);
  });

  it("all-day events cover whole days; inclusive or exclusive ends both work", () => {
    const [a, b] = normalizeEvents([
      ev(at(2026, 3, 5, 15), at(2026, 3, 6, 9), { allDay: true }),
      ev(at(2026, 3, 5), at(2026, 3, 7), { allDay: true }),
    ]);
    expect([a.start, a.end]).toEqual([at(2026, 3, 5), at(2026, 3, 7)]);
    expect([b.start, b.end]).toEqual([at(2026, 3, 5), at(2026, 3, 7)]);
  });

  it("lastEventDay, overlaps, isSpanning (SC-11)", () => {
    expect(lastEventDay(ev(at(2026, 3, 5, 10), at(2026, 3, 6)))).toEqual(at(2026, 3, 5));
    expect(lastEventDay(ev(at(2026, 3, 5, 10), at(2026, 3, 6, 0, 1)))).toEqual(at(2026, 3, 6));
    expect(overlaps(ev(at(2026, 3, 5, 10), at(2026, 3, 5, 11)), at(2026, 3, 5, 11), at(2026, 3, 5, 12))).toBe(false);
    expect(isSpanning(ev(at(2026, 3, 5), at(2026, 3, 6)))).toBe(false); // midnight-to-midnight stays timed
    expect(isSpanning(ev(at(2026, 3, 5), at(2026, 3, 6, 0, 1)))).toBe(true);
    expect(isSpanning(ev(at(2026, 3, 5, 10), at(2026, 3, 5, 11), { allDay: true }))).toBe(true);
  });
});

describe("visible ranges and navigation (SC-1, SC-14, SC-16)", () => {
  const date = at(2026, 3, 11, 15); // Wednesday
  it("day, week, work week", () => {
    expect(keys(visibleRange("day", date).days)).toEqual(["3/11"]);
    const week = visibleRange("week", date);
    expect(keys(week.days)).toEqual(["3/8", "3/9", "3/10", "3/11", "3/12", "3/13", "3/14"]);
    expect(week.end).toEqual(at(2026, 3, 15));
    expect(keys(visibleRange("week", date, { firstDayOfWeek: 1 }).days)[0]).toBe("3/9");
    expect(keys(visibleRange("week", date, { showWeekend: false }).days)).toEqual([
      "3/9",
      "3/10",
      "3/11",
      "3/12",
      "3/13",
    ]);
    expect(keys(visibleRange("workWeek", date).days)).toEqual(["3/9", "3/10", "3/11", "3/12", "3/13"]);
    expect(keys(visibleRange("workWeek", date, { workDays: [0, 1, 2, 3, 4] }).days)).toEqual([
      "3/8",
      "3/9",
      "3/10",
      "3/11",
      "3/12",
    ]);
    expect(keys(visibleRange("workWeek", date, { workDays: [] }).days)).toEqual(["3/11"]);
  });

  it("month: 5 or 6 week rows, without weekends if asked", () => {
    const march = visibleRange("month", date);
    expect(march.days).toHaveLength(35); // Mar 2026: Sun 1 … Tue 31
    expect(keys(march.days)[0]).toBe("3/1");
    expect(visibleRange("month", at(2026, 8, 1)).days).toHaveLength(42);
    const noWeekend = visibleRange("month", date, { showWeekend: false });
    expect(noWeekend.days).toHaveLength(25);
    expect(weekRows(noWeekend, 5)).toHaveLength(5);
    expect(weekRows(march, 7)[4].map((d) => d.getDate())).toEqual([29, 30, 31, 1, 2, 3, 4]);
  });

  it("agenda: configurable span", () => {
    expect(visibleRange("agenda", date).days).toHaveLength(7);
    expect(keys(visibleRange("agenda", date, { agendaDays: 3 }).days)).toEqual(["3/11", "3/12", "3/13"]);
  });

  it.each([
    ["day", at(2026, 3, 10, 15), at(2026, 3, 12, 15)],
    ["week", at(2026, 3, 4, 15), at(2026, 3, 18, 15)],
    ["workWeek", at(2026, 3, 4, 15), at(2026, 3, 18, 15)],
    ["month", at(2026, 2, 11, 15), at(2026, 4, 11, 15)],
    ["agenda", at(2026, 3, 4, 15), at(2026, 3, 18, 15)],
  ] as const)("navigate %s", (view, back, forward) => {
    expect(navigateDate(view, date, -1)).toEqual(back);
    expect(navigateDate(view, date, 1)).toEqual(forward);
  });
});

describe("timed layout (SC-5)", () => {
  const day = at(2026, 3, 11);

  it("positions by minutes within the visible window", () => {
    const [item] = layoutDay([ev(at(2026, 3, 11, 9), at(2026, 3, 11, 10, 30))], day);
    expect(item.top).toBeCloseTo(9 / 24);
    expect(item.height).toBeCloseTo(1.5 / 24);
    expect(item).toMatchObject({ column: 0, columns: 1, span: 1, continuesBefore: false, continuesAfter: false });
    const [clipped] = layoutDay([ev(at(2026, 3, 11, 7), at(2026, 3, 11, 10))], day, { startHour: 8, endHour: 18 });
    expect(clipped.top).toBe(0);
    expect(clipped.height).toBeCloseTo(0.2);
    expect(clipped.continuesBefore).toBe(true);
    expect(layoutDay([ev(at(2026, 3, 11, 19), at(2026, 3, 11, 20))], day, { startHour: 8, endHour: 18 })).toEqual([]);
  });

  it("lays overlapping events side by side and expands into free columns", () => {
    const a = ev(at(2026, 3, 11, 9), at(2026, 3, 11, 11));
    const b = ev(at(2026, 3, 11, 9, 30), at(2026, 3, 11, 10));
    const c = ev(at(2026, 3, 11, 10), at(2026, 3, 11, 12));
    const d = ev(at(2026, 3, 11, 13), at(2026, 3, 11, 14));
    const items = layoutDay([d, c, b, a], day);
    const by = (e: CalendarEvent) => items.find((i) => i.event === e)!;
    expect(by(a)).toMatchObject({ column: 0, columns: 2 });
    expect(by(b)).toMatchObject({ column: 1, columns: 2, span: 1 });
    expect(by(c)).toMatchObject({ column: 1, columns: 2 }); // reuses b's column after it ends
    expect(by(d)).toMatchObject({ column: 0, columns: 1, span: 1 }); // separate cluster
    const e1 = ev(at(2026, 3, 11, 9), at(2026, 3, 11, 10));
    const e2 = ev(at(2026, 3, 11, 9), at(2026, 3, 11, 12));
    const e3 = ev(at(2026, 3, 11, 9), at(2026, 3, 11, 9, 30));
    const e4 = ev(at(2026, 3, 11, 10), at(2026, 3, 11, 11));
    const items2 = layoutDay([e1, e2, e3, e4], day);
    const by2 = (e: CalendarEvent) => items2.find((i) => i.event === e)!;
    expect(by2(e2).column).toBe(0); // longest first
    expect(by2(e4)).toMatchObject({ column: 1, span: 2, columns: 3 }); // expands right
  });

  it("splits events crossing midnight; an end at midnight adds no segment on the next day", () => {
    const night = ev(at(2026, 3, 10, 22), at(2026, 3, 11, 2));
    expect(layoutDay([night], at(2026, 3, 10))[0]).toMatchObject({ continuesAfter: true });
    expect(layoutDay([night], at(2026, 3, 10))[0].height).toBeCloseTo(2 / 24);
    const next = layoutDay([night], day)[0];
    expect(next).toMatchObject({ top: 0, continuesBefore: true, continuesAfter: false });
    expect(layoutDay([ev(at(2026, 3, 10, 22), at(2026, 3, 11))], day)).toEqual([]);
  });

  it("midnight-to-midnight timed events fill the column and stay timed (SC-11)", () => {
    const full = ev(at(2026, 3, 11), at(2026, 3, 12));
    const [item] = layoutDay([full], day);
    expect(item.top).toBe(0);
    expect(item.height).toBe(1);
    expect(layoutSpans([full], [day])).toEqual([]);
  });

  it("ignores spanning events (they go to the all-day row)", () => {
    expect(
      layoutDay(
        [ev(at(2026, 3, 11), at(2026, 3, 11), { allDay: true }), ev(at(2026, 3, 10, 9), at(2026, 3, 12, 9))],
        day,
      ),
    ).toEqual([]);
  });

  // QA-2: America/New_York, spring forward 2026-03-08 02:00 → 03:00, fall back 2026-11-01 02:00 → 01:00
  it.runIf(process.env.TZ === "America/New_York")("DST days keep wall-clock positions", () => {
    const spring = at(2026, 3, 8);
    const [s] = layoutDay([ev(at(2026, 3, 8, 1), at(2026, 3, 8, 4))], spring);
    expect(s.top).toBeCloseTo(1 / 24);
    expect(s.height).toBeCloseTo(3 / 24); // 3 wall-clock hours, 2 real hours
    const fall = at(2026, 11, 1);
    const [f] = layoutDay([ev(at(2026, 11, 1, 9), at(2026, 11, 1, 10))], fall);
    expect(f.top).toBeCloseTo(9 / 24);
    const [whole] = layoutDay([ev(fall, at(2026, 11, 2))], fall); // 25 real hours, still one day
    expect(whole.height).toBe(1);
  });
});

describe("span layout (SC-4, all-day row)", () => {
  const week = visibleRange("week", at(2026, 3, 11)).days; // Sun 3/8 … Sat 3/14

  it("places all-day and >24h events as bars; stacks overlapping bars in rows", () => {
    const a = ev(at(2026, 3, 9), at(2026, 3, 11), { allDay: true }); // Mon–Tue
    const b = ev(at(2026, 3, 10, 12), at(2026, 3, 12, 15)); // Tue–Thu, >24h
    const c = ev(at(2026, 3, 12), at(2026, 3, 12), { allDay: true }); // Thu
    const items = layoutSpans([c, b, a], week);
    const by = (e: CalendarEvent) => items.find((i) => i.event === e)!;
    expect(by(a)).toMatchObject({ startIndex: 1, span: 2, row: 0 });
    expect(by(b)).toMatchObject({ startIndex: 2, span: 3, row: 1 });
    expect(by(c)).toMatchObject({ startIndex: 4, span: 1, row: 0 });
  });

  it("clips at the row edges and marks continuation", () => {
    const long = ev(at(2026, 3, 5), at(2026, 3, 20), { allDay: true });
    expect(layoutSpans([long], week)[0]).toMatchObject({
      startIndex: 0,
      span: 7,
      continuesBefore: true,
      continuesAfter: true,
    });
  });

  it("month mode includes timed events as single-day chips; hidden weekend days are skipped", () => {
    const timed = ev(at(2026, 3, 11, 9), at(2026, 3, 11, 10));
    expect(layoutSpans([timed], week)).toEqual([]);
    expect(layoutSpans([timed], week, { include: "all" })[0]).toMatchObject({ startIndex: 3, span: 1 });
    const weekdays = week.filter((d) => d.getDay() % 6 !== 0);
    const weekend = ev(at(2026, 3, 14), at(2026, 3, 15), { allDay: true });
    expect(layoutSpans([weekend], weekdays)).toEqual([]);
    const across = ev(at(2026, 3, 13), at(2026, 3, 16), { allDay: true }); // Fri–Sun
    expect(layoutSpans([across], weekdays)[0]).toMatchObject({ startIndex: 4, span: 1, continuesAfter: true });
  });

  it("hiddenCounts for '+N more'", () => {
    const evs = [1, 2, 3, 4].map(() => ev(at(2026, 3, 11, 9), at(2026, 3, 11, 10)));
    const items = layoutSpans(evs, week, { include: "all" });
    expect(hiddenCounts(items, 7, 2)).toEqual([0, 0, 0, 2, 0, 0, 0]);
    expect(layoutSpans(evs, [])).toEqual([]);
  });
});

describe("agenda grouping (SC-6)", () => {
  it("lists each day's events, multi-day events on every day they touch", () => {
    const days = visibleRange("agenda", at(2026, 3, 11), { agendaDays: 3 }).days;
    const multi = ev(at(2026, 3, 11, 20), at(2026, 3, 12, 8));
    const single = ev(at(2026, 3, 13, 9), at(2026, 3, 13, 10));
    const groups = agendaDays([single, multi], days);
    expect(groups.map((g) => g.events.length)).toEqual([1, 1, 1]);
    expect(groups[1].events[0]).toBe(multi);
  });
});
