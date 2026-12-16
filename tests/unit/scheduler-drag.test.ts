import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/scheduler";
import type { CalendarEvent } from "../../src/lib/scheduler";

type Sched = HTMLElement & Record<string, unknown>;
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);
const events: CalendarEvent[] = [
  { id: 1, title: "Standup", start: at(2026, 3, 11, 9), end: at(2026, 3, 11, 10) },
  { id: 2, title: "Locked", start: at(2026, 3, 12, 11), end: at(2026, 3, 12, 12), isReadonly: true },
  { id: 3, title: "Trip", start: at(2026, 3, 10), end: at(2026, 3, 12), allDay: true },
];
const SLOT = 24; // px per 30-minute slot
const rect = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect;

async function settle() {
  flushSync();
  await tick();
  await Promise.resolve();
  flushSync();
}
async function create(attrs: string, setup?: (el: Sched) => void): Promise<Sched> {
  document.body.innerHTML = `<ensue-scheduler ${attrs}></ensue-scheduler>`;
  const el = document.querySelector("ensue-scheduler") as unknown as Sched;
  el.events = events;
  setup?.(el);
  await settle();
  // Geometry: week grid 700px wide (7 × 100px), 48 slots × 24px; month rows 100px tall, 700px wide.
  const cols = el.querySelector(".ec-timegrid-columns");
  if (cols) cols.getBoundingClientRect = () => rect(0, 0, 700, 48 * SLOT);
  el.querySelectorAll(".ec-month-cells").forEach(
    (row, w) => (row.getBoundingClientRect = () => rect(0, w * 100, 700, 100)),
  );
  return el;
}
const pointer = (type: string, target: Element | Window, x: number, y: number) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
      button: 0,
      pointerType: "mouse",
    }),
  );
async function drag(from: Element, [x0, y0]: number[], [x1, y1]: number[]) {
  pointer("pointerdown", from, x0, y0);
  pointer("pointermove", window, x0 + 10, y0 + 10);
  pointer("pointermove", window, x1, y1);
  await settle();
  pointer("pointerup", window, x1, y1);
  await settle();
}
const listen = (el: Sched, name: string) => {
  const fn = vi.fn();
  el.addEventListener(name, fn);
  return fn;
};

describe("drag and drop (SC-13)", () => {
  it("moves a timed event to another day and time, keeping its duration; the click after is swallowed", async () => {
    const el = await create(`date="2026-03-11"`);
    const onUpdate = listen(el, "updaterequest");
    const onClick = listen(el, "eventclick");
    const chip = el.querySelector('[data-event-id="1"]')!;
    // grab at Wed 9:00 (x=350, y=18 slots), drop at Fri 14:00 (x=550, y=28 slots)
    pointer("pointerdown", chip, 350, 18 * SLOT + 2);
    pointer("pointermove", window, 360, 18 * SLOT + 12);
    pointer("pointermove", window, 550, 28 * SLOT + 2);
    await settle();
    expect(el.querySelector(".ec-drag-ghost")).toHaveTextContent("2:00 PM – 3:00 PM");
    expect(chip).toHaveClass("ec-dragging");
    pointer("pointerup", window, 550, 28 * SLOT + 2);
    await settle();
    expect(onUpdate.mock.calls[0][0].detail).toMatchObject({
      action: "move",
      event: { id: 1, start: at(2026, 3, 13, 14), end: at(2026, 3, 13, 15) },
      previous: { id: 1, start: at(2026, 3, 11, 9) },
    });
    chip.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onClick).not.toHaveBeenCalled();
    expect(el.querySelector(".ec-drag-ghost")).toBeNull();
  });

  it("resizes from the bottom handle, snapping to slots", async () => {
    const el = await create(`date="2026-03-11"`);
    const onUpdate = listen(el, "updaterequest");
    const handle = el.querySelector('[data-event-id="1"] .ec-resize-handle')!;
    await drag(handle, [350, 20 * SLOT - 2], [350, 23 * SLOT]);
    expect(onUpdate.mock.calls[0][0].detail).toMatchObject({ action: "resize", event: { end: at(2026, 3, 11, 12) } });
  });

  it("drag-selects a range of slots and opens the new-event popup for it", async () => {
    const el = await create(`date="2026-03-11"`);
    const slot = el.querySelector('[data-slot="2026-03-12T13:00"]')!;
    await drag(slot, [450, 26 * SLOT + 2], [450, 29 * SLOT + 2]);
    const onCreate = listen(el, "createrequest");
    const popup = el.querySelector(".ec-quick-popup")!;
    expect(popup).toHaveTextContent("March 12, 2026 (1:00 PM - 3:00 PM)");
    await fireEvent.input(popup.querySelector(".ec-quick-title")!, { target: { value: "Workshop" } });
    await fireEvent.submit(popup.querySelector("form")!);
    expect(onCreate.mock.calls[0][0].detail.event).toMatchObject({
      start: at(2026, 3, 12, 13),
      end: at(2026, 3, 12, 15),
    });
  });

  it("month view: move between days and resize an all-day bar", async () => {
    const el = await create(`date="2026-03-11" view="month"`);
    const onUpdate = listen(el, "updaterequest");
    // Standup Wed 3/11 is in row 1 (Mar 8–14), column 3 → drop on Thu 3/19 (row 2, column 4)
    await drag(el.querySelector('.ec-month-event[data-event-id="1"]')!, [350, 150], [450, 250]);
    expect(onUpdate.mock.calls[0][0].detail).toMatchObject({
      action: "move",
      event: { start: at(2026, 3, 19, 9), end: at(2026, 3, 19, 10) },
    });
    const handle = el.querySelector('.ec-month-event[data-event-id="3"] .ec-resize-handle-x')!;
    await drag(handle, [345, 150], [650, 150]);
    expect(onUpdate.mock.calls[1][0].detail).toMatchObject({
      action: "resize",
      event: { start: at(2026, 3, 10), end: at(2026, 3, 15) },
    });
  });

  it("read-only events, allow-drag-and-drop=false and allow-resizing=false disable it", async () => {
    const el = await create(`date="2026-03-11" allow-resizing="false"`);
    const onUpdate = listen(el, "updaterequest");
    expect(el.querySelector('[data-event-id="1"] .ec-resize-handle')).toBeNull();
    await drag(el.querySelector('[data-event-id="2"]')!, [450, 22 * SLOT], [550, 30 * SLOT]);
    expect(onUpdate).not.toHaveBeenCalled();
    el.allowDragAndDrop = false;
    await settle();
    await drag(el.querySelector('[data-event-id="1"]')!, [350, 18 * SLOT], [550, 28 * SLOT]);
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("Escape cancels a drag", async () => {
    const el = await create(`date="2026-03-11"`);
    const onUpdate = listen(el, "updaterequest");
    pointer("pointerdown", el.querySelector('[data-event-id="1"]')!, 350, 18 * SLOT);
    pointer("pointermove", window, 450, 25 * SLOT);
    await settle();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    pointer("pointerup", window, 450, 25 * SLOT);
    await settle();
    expect(onUpdate).not.toHaveBeenCalled();
    expect(el.querySelector(".ec-drag-ghost")).toBeNull();
  });
});

describe("keyboard alternative (SC-13)", () => {
  it("Alt+arrows move and Alt+Shift+arrows resize the focused event", async () => {
    const el = await create(`date="2026-03-11"`);
    const onUpdate = listen(el, "updaterequest");
    const chip = el.querySelector<HTMLElement>('[data-event-id="1"]')!;
    chip.focus();
    await fireEvent.keyDown(chip, { key: "ArrowDown", altKey: true });
    await fireEvent.keyDown(chip, { key: "ArrowRight", altKey: true });
    await fireEvent.keyDown(chip, { key: "ArrowDown", altKey: true, shiftKey: true });
    const [move, day, resize] = onUpdate.mock.calls.map((c) => c[0].detail);
    expect(move.event).toMatchObject({ start: at(2026, 3, 11, 9, 30), end: at(2026, 3, 11, 10, 30) });
    expect(day.event).toMatchObject({ start: at(2026, 3, 12, 9) });
    expect(resize).toMatchObject({ action: "resize", event: { end: at(2026, 3, 11, 10, 30) } });
  });

  it("month: Alt+↑/↓ move by a week", async () => {
    const el = await create(`date="2026-03-11" view="month"`);
    const onUpdate = listen(el, "updaterequest");
    const chip = el.querySelector<HTMLElement>('.ec-month-event[data-event-id="1"]')!;
    await fireEvent.keyDown(chip, { key: "ArrowDown", altKey: true });
    expect(onUpdate.mock.calls[0][0].detail.event.start).toEqual(at(2026, 3, 18, 9));
  });
});

describe("limits (SC-19)", () => {
  it("blocked ranges are shaded and reject drops and new events", async () => {
    const el = await create(`date="2026-03-11"`, (e) => {
      e.blocked = [{ start: at(2026, 3, 13, 12), end: at(2026, 3, 13, 15), label: "Maintenance" }];
    });
    const onUpdate = listen(el, "updaterequest");
    expect(el.querySelector(".ec-blocked")).toHaveTextContent("Maintenance");
    await drag(el.querySelector('[data-event-id="1"]')!, [350, 18 * SLOT + 2], [550, 26 * SLOT + 2]); // Fri 13:00
    expect(onUpdate).not.toHaveBeenCalled();
    await fireEvent.click(el.querySelector('[data-slot="2026-03-13T12:30"]')!);
    await settle();
    expect(el.querySelector(".ec-quick-popup")).toBeNull();
    await fireEvent.click(el.querySelector('[data-slot="2026-03-13T15:00"]')!);
    await settle();
    expect(el.querySelector(".ec-quick-popup")).not.toBeNull();
  });

  it("min-date / max-date reject creating outside and show disabled month cells", async () => {
    const el = await create(`date="2026-03-11" view="month" min-date="2026-03-05" max-date="2026-03-25"`);
    expect(el.querySelector('.ec-month-cell[data-date="2026-03-04"]')).toHaveClass("ec-cell-disabled");
    expect(el.querySelector('.ec-month-cell[data-date="2026-03-05"]')).not.toHaveClass("ec-cell-disabled");
    await fireEvent.click(el.querySelector('.ec-month-cell[data-date="2026-03-26"]')!);
    await settle();
    expect(el.querySelector(".ec-quick-popup")).toBeNull();
  });
});
