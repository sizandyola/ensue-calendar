import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/date-time-picker";
import type { EnsueDateTimePickerElement } from "../../src/types";
import { resetCalendarDefaults, setCalendarDefaults } from "../../src/lib/config";

type Picker = EnsueDateTimePickerElement;
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

const internals = new WeakMap<
  HTMLElement,
  { setFormValue: ReturnType<typeof vi.fn>; setValidity: ReturnType<typeof vi.fn> }
>();
beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "attachInternals").mockImplementation(function (this: HTMLElement) {
    const fake = { setFormValue: vi.fn(), setValidity: vi.fn() };
    internals.set(this, fake);
    return fake as unknown as ElementInternals;
  });
});
afterEach(() => resetCalendarDefaults());

async function settle() {
  flushSync();
  await tick();
  await Promise.resolve();
}
async function create(attrs = "", setup?: (el: Picker) => void): Promise<Picker> {
  document.body.innerHTML = `<ensue-date-time-picker ${attrs}></ensue-date-time-picker>`;
  const el = document.querySelector("ensue-date-time-picker") as Picker;
  setup?.(el);
  await settle();
  return el;
}
const input = (el: Picker) => el.querySelector<HTMLInputElement>(".ec-field-input")!;
const day = (el: Picker, key: string) => el.querySelector<HTMLButtonElement>(`button[data-date="${key}"]`)!;
const slot = (el: Picker, key: string) => el.querySelector<HTMLElement>(`[data-time="${key}"]`)!;
const listbox = (el: Picker) => el.querySelector<HTMLElement>("[role=listbox]")!;
/** The field's two popup toggles: calendar, then clock. */
const toggle = (el: Picker, which: "date" | "time") =>
  el.querySelectorAll<HTMLButtonElement>(".ec-field-toggle")[which === "date" ? 0 : 1];
async function openMode(el: Picker, which: "date" | "time") {
  await fireEvent.click(toggle(el, which));
  await settle();
}
async function press(key: string, init: KeyboardEventInit = {}) {
  await fireEvent.keyDown(document.activeElement!, { key, ...init });
  await settle();
}

describe("<ensue-date-time-picker> (TP-3)", () => {
  it("formats with the global dateTimeFormat, or format / time-format", async () => {
    const el = await create(`value="2026-03-05T14:30"`);
    expect(input(el).value).toBe("3/5/2026 2:30 PM");
    el.format = "MM/dd/yyyy hh:mm a";
    await settle();
    expect(input(el).value).toBe("03/05/2026 02:30 PM");
    setCalendarDefaults({ dateTimeFormat: "yyyy-MM-dd HH:mm" });
    el.format = undefined;
    el.timeFormat = "HH:mm";
    await openMode(el, "time");
    expect(input(el).value).toBe("2026-03-05 14:30");
    expect(slot(el, "14:30")).toHaveTextContent("14:30");
  });

  it("two toggles: the calendar keeps the time of day, the clock lists the day's times; each pick commits", async () => {
    const onChange = vi.fn();
    const el = await create(`value="2026-03-05T10:00" step="60"`);
    el.addEventListener("change", onChange);
    expect(toggle(el, "date")).toHaveAttribute("aria-label", "Open calendar");
    expect(toggle(el, "time")).toHaveAttribute("aria-label", "Open time list");

    el.open(); // the field / open() show the calendar
    await settle();
    expect(el.querySelector("[role=grid]")).not.toBeNull();
    expect(el.querySelector("[role=listbox]")).toBeNull();
    expect(toggle(el, "date")).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toBe(day(el, "2026-03-05"));
    await fireEvent.click(day(el, "2026-03-12"));
    await settle();
    expect(el.value).toEqual(at(2026, 3, 12, 10, 0));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(el.querySelector("[role=grid]")).toBeNull();

    await openMode(el, "time");
    expect(el.querySelector("[role=grid]")).toBeNull();
    expect(el.querySelectorAll("[role=option]")).toHaveLength(24);
    expect(document.activeElement).toBe(listbox(el));
    await press("ArrowDown");
    await press("Enter");
    expect(el.value).toEqual(at(2026, 3, 12, 11, 0));
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(el.querySelector("[role=listbox]")).toBeNull();
  });

  it("a toggle switches an open popup to its mode, or closes its own", async () => {
    const el = await create(`value="2026-03-05T10:00"`);
    await openMode(el, "date");
    await openMode(el, "time");
    expect(el.querySelector("[role=grid]")).toBeNull();
    expect(el.querySelector("[role=listbox]")).not.toBeNull();
    await openMode(el, "time");
    expect(el.querySelector("[role=listbox]")).toBeNull();
  });

  it("the calendar drills up to year / decade and has Today (time of day kept)", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: at(2026, 6, 15, 8, 0) });
    try {
      const el = await create(`value="2026-03-05T10:30"`);
      await openMode(el, "date");
      await fireEvent.click(el.querySelector<HTMLButtonElement>(".ec-calendar-title")!);
      await settle();
      expect(el.querySelector("[data-period]")).not.toBeNull();
      const today = [...el.querySelectorAll<HTMLButtonElement>(".ec-popup-footer .ec-button")].find(
        (b) => b.textContent?.trim() === "Today",
      )!;
      await fireEvent.click(today);
      await settle();
      expect(el.value).toEqual(at(2026, 6, 15, 10, 30));
    } finally {
      vi.useRealTimers();
    }
  });

  it("min/max: days out of range disabled; times before min / after max disabled on their days", async () => {
    const el = await create(`value="2026-03-10T12:00" min="2026-03-10T09:00" max="2026-03-20T17:00"`);
    await openMode(el, "date");
    expect(day(el, "2026-03-09")).toHaveAttribute("aria-disabled", "true");
    await fireEvent.click(day(el, "2026-03-15"));
    await settle();
    await openMode(el, "time");
    expect(slot(el, "08:30")).not.toHaveAttribute("aria-disabled");
    await openMode(el, "time");
    el.value = at(2026, 3, 10, 12, 0);
    await openMode(el, "time");
    expect(slot(el, "08:30")).toHaveAttribute("aria-disabled", "true");
    expect(slot(el, "09:00")).not.toHaveAttribute("aria-disabled");
    await openMode(el, "time");
    el.value = at(2026, 3, 20, 12, 0);
    await openMode(el, "time");
    expect(slot(el, "17:30")).toHaveAttribute("aria-disabled", "true");
  });

  it("validity: exact min/max, filter, required; ElementInternals form value", async () => {
    const el = await create(`name="when" required min="2026-03-10T09:00"`, (e) => {
      e.dateFilter = (d) => d.getDay() !== 0;
    });
    const fake = internals.get(el)!;
    expect(el.validity).toEqual({ valid: false, required: true });
    el.value = at(2026, 3, 10, 8, 59);
    await settle();
    expect(el.validity).toEqual({ valid: false, min: true });
    el.value = at(2026, 3, 15, 10, 0); // Sunday
    await settle();
    expect(el.validity).toEqual({ valid: false, filter: true });
    el.value = at(2026, 3, 16, 10, 0);
    await settle();
    expect(el.validity).toEqual({ valid: true });
    expect(fake.setFormValue).toHaveBeenLastCalledWith("2026-03-16T10:00:00");
  });

  it("show-clear and events", async () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const el = await create(`show-clear value="2026-03-05T10:00"`);
    el.addEventListener("open", onOpen);
    el.addEventListener("close", onClose);
    el.open();
    await settle();
    const clear = [...el.querySelectorAll<HTMLButtonElement>(".ec-popup-footer .ec-button")].find(
      (b) => b.textContent?.trim() === "Clear",
    )!;
    await fireEvent.click(clear);
    await settle();
    expect(el.value).toBeNull();
    expect(onOpen).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ detail: { reason: "select" } }));
  });
});

describe("<ensue-date-time-picker> typing (TP-4)", () => {
  it("parses the full date-time pattern; errors keep the text", async () => {
    const el = await create(`allow-typing format="MM/dd/yyyy hh:mm a"`);
    input(el).focus();
    await fireEvent.input(input(el), { target: { value: "3/5/2026 4:15 pm" } });
    await press("Enter");
    expect(el.value).toEqual(at(2026, 3, 5, 16, 15));
    expect(input(el).value).toBe("03/05/2026 04:15 PM");
    await fireEvent.input(input(el), { target: { value: "3/5/2026" } });
    await press("Enter");
    expect(el.validity).toEqual({ valid: false, parse: true });
    expect(input(el).value).toBe("3/5/2026");
    await press("ArrowDown", { altKey: true });
    expect(el.querySelector("[role=grid]")).not.toBeNull();
  });
});
