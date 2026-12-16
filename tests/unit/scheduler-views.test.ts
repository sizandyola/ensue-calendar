import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/scheduler";
import type { CalendarEvent } from "../../src/lib/scheduler";

type Sched = HTMLElement &
  Record<string, unknown> & { navigate(d: -1 | 1): void; goToDate(d: Date): void; changeView(v: string): void };
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

const events: CalendarEvent[] = [
  { id: 1, title: "Standup", start: at(2026, 3, 11, 9), end: at(2026, 3, 11, 9, 30), location: "Room 1" },
  { id: 2, title: "Trip", start: at(2026, 3, 10), end: at(2026, 3, 12), allDay: true, categoryId: "travel" },
  { id: 3, title: "Review", start: at(2026, 3, 11, 9, 15), end: at(2026, 3, 11, 10), color: "#c00" },
  { id: 4, title: "Night shift", start: at(2026, 3, 12, 22), end: at(2026, 3, 13, 6) },
];

async function settle() {
  flushSync();
  await tick();
}
async function create(attrs = `date="2026-03-11"`, setup?: (el: Sched) => void): Promise<Sched> {
  document.body.innerHTML = `<ensue-scheduler ${attrs}></ensue-scheduler>`;
  const el = document.querySelector("ensue-scheduler") as unknown as Sched;
  el.events = events;
  setup?.(el);
  await settle();
  return el;
}
// Intl.formatRange uses thin spaces around the dash; normalise for readable expectations.
const title = (el: Sched) =>
  el
    .querySelector(".ec-toolbar-title")!
    .textContent!.trim()
    .replace(/[\u2009\u202f]/g, " ");
const btn = (el: Sched, name: string) =>
  [...el.querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => (b.getAttribute("aria-label") ?? b.textContent!.trim()) === name,
  )!;
const eventEls = (el: Sched, id: number) => el.querySelectorAll(`[data-event-id="${id}"]`);

describe("<ensue-scheduler> shell and toolbar (SC-1, SC-2, SC-12)", () => {
  it("defaults to the week view of the given date, filling its container", async () => {
    const el = await create();
    expect(el.querySelector(".ec-scheduler")).toHaveAttribute("data-view", "week");
    expect(title(el)).toBe("March 8 - 14, 2026");
    expect(el.querySelector<HTMLElement>(".ec-scheduler")!.style.height).toBe("100%");
    el.setAttribute("height", "600px");
    await settle();
    expect(el.querySelector<HTMLElement>(".ec-scheduler")!.style.height).toBe("600px");
    expect(el.querySelector("[role=toolbar]")).toHaveAccessibleName("Calendar");
  });

  it("default-view and views restrict the switcher", async () => {
    const el = await create(`date="2026-03-11" default-view="month" views="day month agenda"`);
    expect(el.querySelector(".ec-scheduler")).toHaveAttribute("data-view", "month");
    expect([...el.querySelectorAll(".ec-toolbar-view")].map((b) => b.getAttribute("data-view"))).toEqual([
      "day",
      "month",
      "agenda",
    ]);
    el.view = "week"; // not in views → falls back to defaultView
    await settle();
    expect(el.querySelector(".ec-scheduler")).toHaveAttribute("data-view", "month");
  });

  it.each([
    ["day", "March 11, 2026", "March 12, 2026", "March 10, 2026"],
    ["week", "March 8 - 14, 2026", "March 15 - 21, 2026", "March 1 - 7, 2026"],
    ["workWeek", "March 9 - 13, 2026", "March 16 - 20, 2026", "March 2 - 6, 2026"],
    ["month", "March 2026", "April 2026", "February 2026"],
    ["agenda", "March 11 - 17, 2026", "March 18 - 24, 2026", "March 4 - 10, 2026"],
  ])("%s: previous / next / Today navigation and events", async (view, current, next, previous) => {
    const onDate = vi.fn();
    const onRange = vi.fn();
    const el = await create(`date="2026-03-11" view="${view}"`);
    el.addEventListener("datechange", onDate);
    el.addEventListener("rangechange", onRange);
    expect(title(el)).toBe(current);
    await fireEvent.click(btn(el, "Next"));
    await settle();
    expect(title(el)).toBe(next);
    expect(onDate).toHaveBeenCalledTimes(1);
    expect(onRange).toHaveBeenLastCalledWith(expect.objectContaining({ detail: expect.objectContaining({ view }) }));
    await fireEvent.click(btn(el, "Previous"));
    await fireEvent.click(btn(el, "Previous"));
    await settle();
    expect(title(el)).toBe(previous);
    await fireEvent.click(btn(el, "Today"));
    await settle();
    expect((el.date as Date).toDateString()).toBe(new Date().toDateString());
  });

  it("view switcher emits viewchange and updates the view property; methods navigate", async () => {
    const onView = vi.fn();
    const el = await create();
    el.addEventListener("viewchange", onView);
    await fireEvent.click(el.querySelector('[data-view="month"].ec-toolbar-view')!);
    await settle();
    expect(el.view).toBe("month");
    expect(onView).toHaveBeenCalledWith(expect.objectContaining({ detail: { view: "month" } }));
    expect(el.querySelector('[data-view="month"].ec-toolbar-view')).toHaveAttribute("aria-pressed", "true");
    el.navigate(1);
    await settle();
    expect(title(el)).toBe("April 2026");
    el.goToDate(at(2027, 1, 5));
    el.changeView("day");
    await settle();
    expect(title(el)).toBe("January 5, 2027");
  });

  it("title opens a date navigator popup", async () => {
    const el = await create();
    await fireEvent.click(el.querySelector(".ec-toolbar-title")!);
    await settle();
    const grid = el.querySelector(".ec-popup [role=grid]")!;
    expect(grid).toHaveAccessibleName("March 2026");
    await fireEvent.click(grid.querySelector('button[data-date="2026-03-25"]')!);
    await settle();
    expect(title(el)).toBe("March 22 - 28, 2026");
    expect(el.querySelector(".ec-popup")).toBeNull();
  });

  it("navigator drills up to year and decade from its title, and back down on pick", async () => {
    const el = await create();
    await fireEvent.click(el.querySelector(".ec-toolbar-title")!);
    await settle();
    const popup = () => el.querySelector(".ec-popup")!;
    const gridTitle = () => popup().querySelector<HTMLElement>(".ec-calendar-title")!;

    // month → year
    expect(gridTitle().tagName).toBe("BUTTON");
    await fireEvent.click(gridTitle());
    await settle();
    expect(gridTitle()).toHaveTextContent("2026");
    expect(popup().querySelector('button[data-period="2026-03"]')).not.toBeNull();

    // year → decade
    await fireEvent.click(gridTitle());
    await settle();
    expect(gridTitle()).toHaveTextContent("2020 – 2029");

    // pick 2028 → year view of 2028, pick July → July 2028 month grid
    await fireEvent.click(popup().querySelector('button[data-period="2028"]')!);
    await settle();
    expect(gridTitle()).toHaveTextContent("2028");
    await fireEvent.click(popup().querySelector('button[data-period="2028-07"]')!);
    await settle();
    expect(popup().querySelector("[role=grid]")).toHaveAccessibleName("July 2028");

    // picking a day navigates the scheduler and closes the navigator
    await fireEvent.click(popup().querySelector('button[data-date="2028-07-12"]')!);
    await settle();
    expect(title(el)).toBe("July 9 - 15, 2028");
    expect(el.querySelector(".ec-popup")).toBeNull();
  });

  it("navigator reopens on the month view of the current date", async () => {
    const el = await create();
    const toggle = el.querySelector<HTMLElement>(".ec-toolbar-title")!;
    await fireEvent.click(toggle);
    await settle();
    await fireEvent.click(el.querySelector<HTMLElement>(".ec-popup .ec-calendar-title")!);
    await settle();
    await fireEvent.click(toggle); // close while in the year view
    await settle();
    await fireEvent.click(toggle);
    await settle();
    expect(el.querySelector(".ec-popup [role=grid]")).toHaveAccessibleName("March 2026");
  });

  it("emits the initial visible range for lazy loading (SC-10)", async () => {
    const onRange = vi.fn();
    document.body.innerHTML = "";
    const el = document.createElement("ensue-scheduler") as unknown as Sched;
    el.addEventListener("rangechange", onRange);
    el.setAttribute("date", "2026-03-11");
    document.body.append(el);
    await settle();
    expect(onRange.mock.calls[0][0].detail).toEqual({ start: at(2026, 3, 8), end: at(2026, 3, 15), view: "week" });
  });

  it("toolbar render hook replaces the toolbar with a working context", async () => {
    const el = await create(`date="2026-03-11"`, (e) => {
      e.toolbar = (ctx: { title: string; next: () => void }, container: HTMLElement) => {
        const b = document.createElement("button");
        b.className = "my-next";
        b.textContent = `${ctx.title} →`;
        b.onclick = ctx.next;
        container.append(b);
      };
    });
    expect(el.querySelector("[role=toolbar]")).toBeNull();
    expect(el.querySelector(".my-next")).toHaveTextContent("March 8 - 14, 2026 →");
    await fireEvent.click(el.querySelector(".my-next")!);
    await settle();
    expect(el.querySelector(".my-next")).toHaveTextContent("March 15 - 21, 2026 →");
  });

  it("min-date / max-date disable navigation beyond the bounds (SC-19)", async () => {
    const el = await create(`date="2026-03-11" view="month" min-date="2026-03-01" max-date="2026-04-30"`);
    expect(btn(el, "Previous")).toBeDisabled();
    expect(btn(el, "Next")).not.toBeDisabled();
    await fireEvent.click(btn(el, "Next"));
    await settle();
    expect(btn(el, "Next")).toBeDisabled();
  });
});

describe("month view (SC-4, SC-14)", () => {
  it("shows week rows with today, events as chips and multi-day bars", async () => {
    const el = await create(`date="2026-03-11" view="month"`, (e) => {
      e.categories = [{ id: "travel", label: "Travel", color: "#0a0" }];
    });
    expect(el.querySelectorAll(".ec-month-week")).toHaveLength(5);
    expect(el.querySelectorAll("[role=columnheader]")[0]).toHaveAccessibleName("Sunday");
    const chip = eventEls(el, 1)[0] as HTMLElement;
    expect(chip).toHaveAccessibleName(/^9:00 AM\s*– 9:30 AM,\s*Standup,\s*Room 1$/); // jsdom trims hidden separators
    expect(chip.querySelector(".ec-event-time")).toHaveTextContent("9:00 AM");
    const trip = eventEls(el, 2)[0] as HTMLElement;
    expect(trip).toHaveClass("ec-event-span");
    expect(trip.style.width).toContain("200%"); // spans 2 cells
    expect(trip.style.getPropertyValue("--ec-event-color")).toBe("#0a0");
    expect((eventEls(el, 3)[0] as HTMLElement).style.getPropertyValue("--ec-event-color")).toBe("#c00");
  });

  it("first day of week, week numbers and hidden weekends", async () => {
    const el = await create(`date="2026-03-11" view="month" first-day-of-week="1" show-week-number`);
    expect(el.querySelectorAll("[role=columnheader]")[0]).toHaveAccessibleName("Monday");
    expect(el.querySelector(".ec-month-weeknum")).toHaveTextContent("9");
    el.showWeekend = false;
    await settle();
    expect(el.querySelectorAll(".ec-month-week:first-child .ec-month-cell")).toHaveLength(5);
  });

  it("'+N more' appears when a day has more events than fit", async () => {
    const many = Array.from({ length: 6 }, (_, i) => ({
      id: 100 + i,
      title: `E${i}`,
      start: at(2026, 3, 18, 8 + i),
      end: at(2026, 3, 18, 9 + i),
    }));
    const el = await create(`date="2026-03-11" view="month"`, (e) => (e.events = many));
    const more = [...el.querySelectorAll<HTMLButtonElement>(".ec-month-more")];
    expect(more).toHaveLength(1);
    expect(more[0]).toHaveTextContent("+3 more"); // 3 rows fit by default in jsdom
  });

  it("date number opens the day view; cell click emits cellclick with the day", async () => {
    const onCell = vi.fn();
    const el = await create(`date="2026-03-11" view="month"`);
    el.addEventListener("cellclick", onCell);
    await fireEvent.click(el.querySelector('.ec-month-cell[data-date="2026-03-20"]')!);
    expect(onCell.mock.calls[0][0].detail).toMatchObject({
      start: at(2026, 3, 20),
      end: at(2026, 3, 21),
      allDay: true,
      view: "month",
    });
    await fireEvent.click(el.querySelector('.ec-month-cell[data-date="2026-03-20"] .ec-month-date')!);
    await settle();
    expect(el.view).toBe("day");
    expect(title(el)).toBe("March 20, 2026");
  });

  it("a timed event over several days: start time, title + location in the middle, end time (SC-3)", async () => {
    const el = await create(`date="2026-03-11" view="month"`, (e) => {
      e.events = [
        { id: "s", title: "Trip", location: "Far away", start: at(2026, 3, 13, 22), end: at(2026, 3, 16, 2, 30) },
      ];
    });
    const bars = [...el.querySelectorAll<HTMLElement>('.ec-month-event[data-event-id="s"]')];
    expect(bars).toHaveLength(2); // Fri–Sat, then Sun–Mon
    for (const bar of bars) {
      expect(bar).toHaveClass("ec-event-timed-span");
      expect(bar.querySelector(".ec-event-span-main .ec-event-title")).toHaveTextContent("Trip");
      expect(bar.querySelector(".ec-event-span-main .ec-event-location")).toHaveTextContent("Far away");
    }
    const times = (b: HTMLElement) => [...b.querySelectorAll(".ec-event-span-time")].map((t) => t.textContent!.trim());
    expect(times(bars[0])).toEqual(["10:00 PM", ""]); // continues into next week
    expect(times(bars[1])).toEqual(["", "2:30 AM"]);
    // Same-day timed events keep the "time title" chip.
    el.events = [{ id: "d", title: "Call", start: at(2026, 3, 13, 9), end: at(2026, 3, 13, 10) }];
    await settle();
    expect(el.querySelector('[data-event-id="d"]')).not.toHaveClass("ec-event-timed-span");
  });

  it("names each weekday in full and labels the 1st of a month with its name (SC-3)", async () => {
    const el = await create(`date="2026-03-11" view="month"`);
    expect(el.querySelector(".ec-month-weekday .ec-weekday-long")).toHaveTextContent("Sunday");
    expect(el.querySelector(".ec-month-weekday .ec-weekday-short")).toHaveTextContent("Sun");
    const date = (key: string) =>
      el.querySelector(`.ec-month-cell[data-date="${key}"] .ec-month-date`)!.textContent!.trim();
    expect(date("2026-03-01")).toBe("Mar 1");
    expect(date("2026-03-02")).toBe("2");
    expect(date("2026-04-01")).toBe("Apr 1");
  });
});

describe("day / week / work week views (SC-5, SC-14, SC-16)", () => {
  it("all-day row, timed events side by side, cross-midnight segments", async () => {
    const el = await create();
    expect(el.querySelector(".ec-allday-event")).toHaveAttribute("data-event-id", "2");
    const [standup, review] = [eventEls(el, 1)[0], eventEls(el, 3)[0]] as HTMLElement[];
    expect(standup.style.width).toContain("50%");
    expect(review.style.left).toContain("50%");
    expect(eventEls(el, 4)).toHaveLength(2); // night shift: Thu + Fri segments
    expect(eventEls(el, 4)[0]).toHaveClass("ec-continues-after");
  });

  it("time scale, visible hours and work hours", async () => {
    const el = await create(
      `date="2026-03-11" view="day" start-hour="8" end-hour="18" time-scale='{"interval":60,"slotCount":4}' work-hours='{"start":"10:00","end":"16:00"}'`,
    );
    const slots = el.querySelectorAll(".ec-timegrid-slot");
    expect(slots).toHaveLength(40); // 10 hours × 4
    expect(el.querySelectorAll(".ec-timegrid-label")).toHaveLength(10);
    expect(el.querySelector('[data-slot="2026-03-11T09:45"]')).not.toHaveClass("ec-work-hour");
    expect(el.querySelector('[data-slot="2026-03-11T10:00"]')).toHaveClass("ec-work-hour");
    expect(el.querySelector('[data-slot="2026-03-11T16:00"]')).not.toHaveClass("ec-work-hour");
  });

  it("highlightWorkHours false: no shading, every slot plain (weekends too)", async () => {
    const el = await create(`date="2026-03-11" view="week"`, (e) => {
      e.highlightWorkHours = false;
    });
    expect(el.querySelector('[data-slot="2026-03-11T06:00"]')).toHaveClass("ec-work-hour");
    expect(el.querySelector('[data-slot="2026-03-14T12:00"]')).toHaveClass("ec-work-hour"); // Saturday
    expect(el.querySelectorAll(".ec-timegrid-slot:not(.ec-work-hour)")).toHaveLength(0);
  });

  it("work week uses work-days; week can hide weekends; week numbers in the header", async () => {
    const el = await create(`date="2026-03-11" view="workWeek" work-days="0,1,2,3" show-week-number`);
    expect(el.querySelectorAll(".ec-timegrid-dayhead")).toHaveLength(4);
    expect(el.querySelector(".ec-weeknum")).toHaveTextContent("W11");
    el.view = "week";
    el.showWeekend = false;
    await settle();
    expect(el.querySelectorAll(".ec-timegrid-dayhead")).toHaveLength(5);
  });

  it("slot click emits cellclick with the slot time; header date opens the day view", async () => {
    const onCell = vi.fn();
    const el = await create();
    el.addEventListener("cellclick", onCell);
    await fireEvent.click(el.querySelector('[data-slot="2026-03-12T14:30"]')!);
    expect(onCell.mock.calls[0][0].detail).toMatchObject({
      start: at(2026, 3, 12, 14, 30),
      end: at(2026, 3, 12, 15),
      allDay: false,
    });
    await fireEvent.click(el.querySelectorAll(".ec-timegrid-allday-cell")[2]);
    expect(onCell.mock.calls[1][0].detail).toMatchObject({
      start: at(2026, 3, 10),
      end: at(2026, 3, 11),
      allDay: true,
    });
    await fireEvent.click(el.querySelectorAll<HTMLButtonElement>(".ec-timegrid-date")[5]);
    await settle();
    expect(el.view).toBe("day");
    expect(title(el)).toBe("March 13, 2026");
  });

  it("shows the current-time line only in today's column", async () => {
    const today = new Date();
    const el = await create(`view="day"`, (e) => (e.date = today));
    const m = today.getHours() * 60 + today.getMinutes();
    expect(el.querySelectorAll(".ec-now")).toHaveLength(m <= 1440 ? 1 : 0);
    // The gutter shows the current time next to the line (SC-4).
    expect(el.querySelectorAll(".ec-now-label")).toHaveLength(m <= 1440 ? 1 : 0);
    el.date = at(2000, 1, 1);
    await settle();
    expect(el.querySelectorAll(".ec-now")).toHaveLength(0);
    expect(el.querySelectorAll(".ec-now-label")).toHaveLength(0);
  });
});

describe("agenda view (SC-6)", () => {
  it("groups events by day and shows an empty state", async () => {
    const el = await create(`date="2026-03-11" view="agenda" agenda-days="3"`);
    // Shown as day number over the short weekday; the full date is the button's accessible name.
    const dates = [...el.querySelectorAll<HTMLElement>(".ec-agenda-date-button")];
    expect(dates.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Wednesday, March 11",
      "Thursday, March 12",
      "Friday, March 13",
    ]);
    expect(dates.map((b) => b.textContent!.replace(/\s+/g, " ").trim())).toEqual(["11 Wed", "12 Thu", "13 Fri"]);
    expect(el.querySelectorAll('.ec-agenda [data-event-id="4"]')).toHaveLength(2);
    el.date = at(2030, 1, 1);
    await settle();
    expect(el.querySelector(".ec-agenda-empty")).toHaveTextContent("No events");
  });
});

describe("agenda times of events over several days (SC-6)", () => {
  it("shows each day's part with Day n/total, like Syncfusion", async () => {
    const el = await create(`date="2026-03-11" view="agenda" agenda-days="5"`, (e) => {
      e.events = [
        { id: "m", title: "Server", start: at(2026, 3, 11, 1), end: at(2026, 3, 13, 2) },
        { id: "a", title: "Trip", start: at(2026, 3, 11), end: at(2026, 3, 13), allDay: true },
        { id: "s", title: "Call", start: at(2026, 3, 14, 9), end: at(2026, 3, 14, 9, 30) },
      ];
    });
    const times = (id: string) =>
      [...el.querySelectorAll(`.ec-agenda [data-event-id="${id}"] .ec-event-time`)].map((t) => t.textContent!.trim());
    expect(times("m")).toEqual(["1:00 AM - 12:00 AM (Day 1/3)", "All day (Day 2/3)", "12:00 AM - 2:00 AM (Day 3/3)"]);
    expect(times("a")).toEqual(["All day (Day 1/2)", "All day (Day 2/2)"]);
    expect(times("s")).toEqual(["9:00 AM - 9:30 AM"]);
  });
});

describe("events and mapping (SC-3, SC-10)", () => {
  it("eventMapper maps consumer items; eventclick carries the event", async () => {
    const onEvent = vi.fn();
    const el = await create(`date="2026-03-11"`, (e) => {
      e.events = [{ key: "a", name: "Mapped", from: at(2026, 3, 11, 13), to: at(2026, 3, 11, 14) }];
      e.eventMapper = (i: { key: string; name: string; from: Date; to: Date }) => ({
        id: i.key,
        title: i.name,
        start: i.from,
        end: i.to,
        data: i,
      });
    });
    el.addEventListener("eventclick", onEvent);
    const chip = el.querySelector<HTMLElement>('[data-event-id="a"]')!;
    expect(chip).toHaveTextContent("Mapped");
    await fireEvent.click(chip);
    expect(onEvent.mock.calls[0][0].detail.event).toMatchObject({ id: "a", title: "Mapped" });
  });
});
