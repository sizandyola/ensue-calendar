import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/scheduler";
import { Scheduler } from "../../packages/web/src/scheduler";

const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h);

describe("Web Scheduler (WR-1)", () => {
  beforeEach(() => {
    document.body.innerHTML = `<div id="host"></div>`;
  });

  it("creates the element with options, maps events, and re-renders on setEvents", async () => {
    const onRangeChange = vi.fn();
    const s = new Scheduler({
      target: "#host",
      date: at(2026, 3, 11),
      defaultView: "month",
      events: [{ key: 1, name: "A", from: at(2026, 3, 11, 9), to: at(2026, 3, 11, 10) }],
      eventMapper: (o: never) => {
        const i = o as { key: number; name: string; from: Date; to: Date };
        return { id: i.key, title: i.name, start: i.from, end: i.to };
      },
      onRangeChange,
    });
    flushSync();
    expect(s.element.tagName).toBe("ENSUE-SCHEDULER");
    expect(s.getView()).toBe("month");
    expect(s.element.querySelector('[data-event-id="1"]')).toHaveTextContent("A");
    s.setEvents([]);
    flushSync();
    expect(s.element.querySelector('[data-event-id="1"]')).toBeNull();
    // the initial rangechange fires during construction, before the listener exists; later ones arrive
    s.navigate(1);
    flushSync();
    expect(onRangeChange).toHaveBeenCalledWith(expect.objectContaining({ view: "month" }), expect.any(CustomEvent));
    expect(s.getDate()).toEqual(at(2026, 4, 11));
  });

  it("maps request events to callbacks; methods navigate", async () => {
    const onCreateRequest = vi.fn();
    const onViewChange = vi.fn();
    const onDateChange = vi.fn();
    const s = new Scheduler({ target: "#host", date: at(2026, 3, 11), onCreateRequest, onViewChange, onDateChange });
    flushSync();
    await fireEvent.click(s.element.querySelector('[data-slot="2026-03-12T10:00"]')!);
    flushSync();
    await tick();
    await fireEvent.input(s.element.querySelector(".ec-quick-title")!, { target: { value: "X" } });
    await fireEvent.submit(s.element.querySelector(".ec-quick-popup form")!);
    expect(onCreateRequest).toHaveBeenCalledWith(
      expect.objectContaining({ event: expect.objectContaining({ title: "X" }) }),
      expect.any(CustomEvent),
    );
    s.changeView("day");
    s.goToDate(at(2026, 5, 1));
    flushSync();
    expect(onViewChange).toHaveBeenCalledWith({ view: "day" }, expect.any(CustomEvent));
    expect(onDateChange).toHaveBeenCalledWith({ date: at(2026, 5, 1) }, expect.any(CustomEvent));
    s.destroy();
    expect(document.querySelector("ensue-scheduler")).toBeNull();
  });
});
