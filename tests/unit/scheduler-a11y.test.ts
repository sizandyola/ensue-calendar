import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/scheduler";
import { normalizeEvents, visibleRange, layoutDay, layoutSpans } from "../../src/lib/scheduler";

type Sched = HTMLElement & Record<string, unknown>;
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

async function settle() {
  flushSync();
  await tick();
  await Promise.resolve();
  flushSync();
}
async function create(attrs: string, events: unknown[] = []): Promise<Sched> {
  document.body.innerHTML = `<ensue-scheduler ${attrs}></ensue-scheduler>`;
  const el = document.querySelector("ensue-scheduler") as unknown as Sched;
  el.events = events;
  await settle();
  return el;
}
const press = async (key: string) => {
  await fireEvent.keyDown(document.activeElement!, { key });
  await settle();
};

describe("keyboard and screen reader (A11Y-1 – A11Y-4)", () => {
  it("month: ARIA grid with one tab stop; arrows move by day/week; Enter opens the new-event popup", async () => {
    const el = await create(`date="2026-03-11" view="month"`);
    const grid = el.querySelector("[role=grid]")!;
    expect(grid).toHaveAccessibleName("March 2026");
    expect(grid.querySelectorAll('[role=gridcell][tabindex="0"]')).toHaveLength(1);
    (grid.querySelector('[data-date="2026-03-01"]') as HTMLElement).focus();
    await press("ArrowRight");
    expect((document.activeElement as HTMLElement).dataset.date).toBe("2026-03-02");
    await press("ArrowDown");
    expect((document.activeElement as HTMLElement).dataset.date).toBe("2026-03-09");
    await press("End");
    expect((document.activeElement as HTMLElement).dataset.date).toBe("2026-03-14");
    await press("Home");
    await press("ArrowUp");
    expect((document.activeElement as HTMLElement).dataset.date).toBe("2026-03-01");
    expect(grid.querySelectorAll('[role=gridcell][tabindex="0"]')).toHaveLength(1);
    await press("Enter");
    expect(el.querySelector(".ec-quick-popup")).toHaveAccessibleName("New event");
  });

  it("time grid: one tab stop at the start of work hours; arrows move by slot/day; Enter creates", async () => {
    const el = await create(`date="2026-03-11" view="week"`);
    const stops = el.querySelectorAll<HTMLElement>('.ec-timegrid-slot[tabindex="0"]');
    expect(stops).toHaveLength(1);
    expect(stops[0].dataset.slot).toBe("2026-03-08T09:00"); // today not visible → first day, work start
    stops[0].focus();
    await press("ArrowDown");
    await press("ArrowRight");
    expect((document.activeElement as HTMLElement).dataset.slot).toBe("2026-03-09T09:30");
    expect(document.activeElement).toHaveAccessibleName("Monday, March 9, 2026 9:30 AM");
    await press("Enter");
    expect(el.querySelector(".ec-quick-popup")).toHaveTextContent("March 9, 2026 (9:30 AM - 10:00 AM)");
  });

  it("events are buttons named by title, time and location; toolbar title is a live region", async () => {
    const el = await create(`date="2026-03-11"`, [
      { id: 1, title: "Standup", start: at(2026, 3, 11, 9), end: at(2026, 3, 11, 9, 30), location: "Room 1" },
    ]);
    expect(el.querySelector('[data-event-id="1"]')!.tagName).toBe("BUTTON");
    expect(el.querySelector('[data-event-id="1"]')).toHaveAccessibleName(/^Standup,\s*9:00 AM – 9:30 AM,\s*Room 1$/);
    expect(el.querySelector('.ec-toolbar-title [aria-live="polite"]')).not.toBeNull();
    expect(el.querySelector('[aria-pressed="true"].ec-toolbar-view')).toHaveTextContent("Week");
  });
});

describe("performance (PF-2)", () => {
  // 500 events spread over a month. jsdom is several times slower than a browser; README records browser numbers.
  const many = Array.from({ length: 500 }, (_, i) => {
    const day = 1 + (i % 31);
    const hour = 6 + (i % 12);
    return { id: i, title: `Event ${i}`, start: at(2026, 3, day, hour), end: at(2026, 3, day, hour + 1 + (i % 2)) };
  });

  it("layout of 500 events is fast (pure engine)", () => {
    const events = normalizeEvents(many);
    const t0 = performance.now();
    const month = visibleRange("month", at(2026, 3, 11));
    for (let w = 0; w < month.days.length; w += 7) layoutSpans(events, month.days.slice(w, w + 7), { include: "all" });
    for (const d of visibleRange("week", at(2026, 3, 11)).days) layoutDay(events, d);
    expect(performance.now() - t0).toBeLessThan(100);
  });

  it.each(["month", "week"])("renders %s with 500 events and only the visible ones", async (view) => {
    const t0 = performance.now();
    const el = await create(`date="2026-03-11" view="${view}"`, many);
    const ms = performance.now() - t0;
    const rendered = el.querySelectorAll(".ec-event").length;
    expect(rendered).toBeLessThan(500); // hidden rows / other weeks are not rendered
    expect(ms).toBeLessThan(3000); // generous bound for jsdom in CI
    console.info(`[PF-2] ${view}: ${rendered} event elements in ${ms.toFixed(0)} ms (jsdom)`);
  });
});
