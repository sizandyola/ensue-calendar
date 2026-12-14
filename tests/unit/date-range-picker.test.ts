import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/date-range-picker";
import { lastHours, lastDays, today, definePreset } from "../../src/lib/presets";
import type { EnsueDateRangePickerElement } from "../../src/types";

type Picker = EnsueDateRangePickerElement;
const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0, ms = 0) => new Date(y, m - 1, d, h, min, s, ms);
const eod = (y: number, m: number, d: number) => at(y, m, d, 23, 59, 59, 999);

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
afterEach(() => vi.useRealTimers());

async function create(attrs = "", setup?: (el: Picker) => void): Promise<Picker> {
  document.body.innerHTML = `<form><ensue-date-range-picker ${attrs}></ensue-date-range-picker><button id="after">after</button></form>`;
  const el = document.querySelector("ensue-date-range-picker") as Picker;
  setup?.(el);
  await settle();
  return el;
}
async function settle() {
  flushSync();
  await tick();
  await Promise.resolve();
}
const input = (el: Picker) => el.querySelector<HTMLInputElement>(".ec-field-input")!;
const popup = (el: Picker) => el.querySelector<HTMLElement>(".ec-popup");
const grids = (el: Picker) => [...el.querySelectorAll<HTMLElement>("[role=grid]")];
const day = (el: Picker, key: string) => el.querySelector<HTMLButtonElement>(`button[data-date="${key}"]`)!;
const preset = (el: Picker, id: string) => el.querySelector<HTMLButtonElement>(`button[data-preset="${id}"]`)!;
const footerButton = (el: Picker, text: string) =>
  [...el.querySelectorAll<HTMLButtonElement>(".ec-range-footer button")].find((b) => b.textContent!.trim() === text)!;
async function press(key: string, init: KeyboardEventInit = {}) {
  await fireEvent.keyDown(document.activeElement!, { key, ...init });
  await settle();
}

describe("<ensue-date-range-picker> value and attributes (RP-1)", () => {
  it("accepts an ISO interval attribute, object, tuple and JSON; shows the formatted range", async () => {
    const el = await create(`value="2026-03-01/2026-03-31"`);
    expect(el.value).toEqual({ start: at(2026, 3, 1), end: at(2026, 3, 31) });
    expect(input(el).value).toBe("3/1/2026 – 3/31/2026");
    el.value = [at(2026, 4, 2), at(2026, 4, 1)] as never;
    flushSync();
    expect(el.value).toEqual({ start: at(2026, 4, 1), end: at(2026, 4, 2) });
    el.setAttribute("value", '{"start":"2026-05-01","end":"2026-05-03"}');
    el.format = "d MMM";
    flushSync();
    expect(input(el).value).toBe("1 May – 3 May");
    el.value = null;
    flushSync();
    expect(input(el)).toHaveAttribute("placeholder", "Select a date range");
  });

  it("placeholder, label, input-id, theme, locale, labels, panel-class, disabled", async () => {
    const el = await create(
      `placeholder="Range" label="Period" input-id="period" theme="dark" locale="de-DE" labels='{"rangeSeparator":" bis "}' panel-class="mine" value="2026-03-01/2026-03-02"`,
    );
    expect(input(el)).toHaveAttribute("placeholder", "Range");
    expect(input(el)).toHaveAccessibleName("Period");
    expect(input(el).id).toBe("period");
    expect(el.querySelector(".ec-root")).toHaveClass("ec-theme-dark");
    expect(input(el).value).toBe("3/1/2026 bis 3/2/2026");
    el.open();
    await settle();
    expect(popup(el)).toHaveClass("mine");
    expect(grids(el)[0]).toHaveAccessibleName("März 2026");
    el.close();
    el.disabled = true;
    await settle();
    expect(el.hasAttribute("disabled")).toBe(true);
    expect(input(el)).toBeDisabled();
    el.open();
    await settle();
    expect(popup(el)).toBeNull();
  });
});

describe("<ensue-date-range-picker> custom range (RP-2, RP-10)", () => {
  it("shows the start month and the next one; each side has its own arrows (from | to)", async () => {
    const el = await create(`value="2026-03-10/2026-03-12"`);
    el.open();
    await settle();
    expect(grids(el)[0]).toHaveAccessibleName("March 2026");
    expect(grids(el)[1]).toHaveAccessibleName("April 2026");
    const arrow = (side: number, label: string) =>
      el
        .querySelectorAll<HTMLElement>(".ec-range-side")
        [side].querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    expect(el.querySelectorAll('button[aria-label="Next month"]')).toHaveLength(2);
    await fireEvent.click(arrow(1, "Next month"));
    await settle();
    expect(grids(el)[0]).toHaveAccessibleName("March 2026");
    expect(grids(el)[1]).toHaveAccessibleName("May 2026");
    await fireEvent.click(arrow(0, "Previous month"));
    await settle();
    expect(grids(el)[0]).toHaveAccessibleName("February 2026");
    expect(grids(el)[1]).toHaveAccessibleName("May 2026");
  });

  it("a range across months shows its start month left and its end month right", async () => {
    const el = await create(`value="2026-03-10/2026-06-02"`);
    el.open();
    await settle();
    expect(grids(el)[0]).toHaveAccessibleName("March 2026");
    expect(grids(el)[1]).toHaveAccessibleName("June 2026");
  });

  it("click start, hover preview across both months, click end, Apply commits whole days", async () => {
    const onChange = vi.fn();
    const el = await create(``, (e) => (e.value = { start: at(2026, 3, 1), end: at(2026, 3, 1) }));
    el.addEventListener("change", onChange);
    el.open();
    await settle();
    await fireEvent.click(day(el, "2026-03-28"));
    await settle();
    expect(footerButton(el, "Apply")).toBeDisabled();
    await fireEvent.pointerEnter(day(el, "2026-04-03"));
    await settle();
    expect(day(el, "2026-03-30").closest("td")).toHaveClass("ec-day-in-range", "ec-day-preview"); // left grid shows the preview too
    await fireEvent.click(day(el, "2026-04-03"));
    await settle();
    expect(el.querySelector(".ec-range-selection")).toHaveTextContent("3/28/2026 – 4/3/2026");
    expect(el.value).toEqual({ start: at(2026, 3, 1), end: at(2026, 3, 1) }); // not applied yet
    await fireEvent.click(footerButton(el, "Apply"));
    await settle();
    expect(el.value).toEqual({ start: at(2026, 3, 28), end: eod(2026, 4, 3) });
    expect(el.presetId).toBeNull();
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { value: { start: at(2026, 3, 28), end: eod(2026, 4, 3) }, presetId: null, source: "custom" },
      }),
    );
    expect(popup(el)).toBeNull();
  });

  it("a click before the start restarts the range; Cancel discards the draft", async () => {
    const el = await create(`value="2026-03-10/2026-03-12"`);
    el.open();
    await settle();
    await fireEvent.click(day(el, "2026-03-20"));
    await fireEvent.click(day(el, "2026-03-15"));
    await settle();
    expect(el.querySelector(".ec-range-selection")).toHaveTextContent("3/15/2026 – …");
    await fireEvent.click(footerButton(el, "Cancel"));
    await settle();
    expect(popup(el)).toBeNull();
    expect(el.value).toEqual({ start: at(2026, 3, 10), end: at(2026, 3, 12) });
  });

  it("keyboard: Enter on start, arrows preview, Enter on end, Apply (RP-10)", async () => {
    const el = await create(`value="2026-03-10/2026-03-10"`);
    el.open();
    await settle();
    expect(document.activeElement).toBe(day(el, "2026-03-10"));
    await fireEvent.click(document.activeElement!); // Enter on a native button
    await settle();
    await press("ArrowDown");
    await press("ArrowRight");
    expect(document.activeElement).toBe(day(el, "2026-03-18"));
    expect(day(el, "2026-03-14").closest("td")).toHaveClass("ec-day-preview");
    await fireEvent.click(document.activeElement!);
    await settle();
    await fireEvent.click(footerButton(el, "Apply"));
    await settle();
    expect(el.value).toEqual({ start: at(2026, 3, 10), end: eod(2026, 3, 18) });
  });

  it("min, max and date-filter disable days", async () => {
    const el = await create(`value="2026-03-10/2026-03-11" min="2026-03-05" max="2026-04-10"`, (e) => {
      e.dateFilter = (d) => d.getDate() !== 15;
    });
    el.open();
    await settle();
    expect(day(el, "2026-03-04")).toHaveAttribute("aria-disabled", "true");
    expect(day(el, "2026-04-11")).toHaveAttribute("aria-disabled", "true");
    expect(day(el, "2026-03-15")).toHaveAttribute("aria-disabled", "true");
    expect(day(el, "2026-03-16")).not.toHaveAttribute("aria-disabled");
  });
});

describe("<ensue-date-range-picker> header and year/decade navigation", () => {
  const header = (el: Picker) => el.querySelector<HTMLElement>(".ec-range-header")!;
  const headerText = (el: Picker, part: string) =>
    el
      .querySelector(`.ec-range-header-${part}`)!
      .textContent!.trim()
      .replace(/\u00a0/g, " ");
  const gridTitle = (el: Picker, i = 0) => el.querySelectorAll<HTMLElement>(".ec-popup .ec-calendar-title")[i];

  it("header shows start → end and the inclusive day count of the current value", async () => {
    const el = await create(`value="2026-12-04/2026-12-11"`);
    el.open();
    await settle();
    expect(header(el)).not.toBeNull();
    expect(headerText(el, "start")).toBe("Dec 4, 2026");
    expect(headerText(el, "end")).toBe("Dec 11, 2026");
    expect(headerText(el, "days")).toBe("8 days");
  });

  it("header shows placeholders, then follows the hovered end while choosing it", async () => {
    const el = await create();
    el.open();
    await settle();
    expect(headerText(el, "start")).toBe("Start date");
    expect(headerText(el, "end")).toBe("End date");
    expect(headerText(el, "days")).toBe("");
    const first = el.querySelector<HTMLButtonElement>("button[data-date]:not([aria-disabled])")!;
    const key = first.dataset.date!;
    await fireEvent.click(day(el, key));
    await settle();
    expect(headerText(el, "end")).toBe("End date"); // no end yet, no count
    expect(headerText(el, "days")).toBe("");
    const [y, m, d] = key.split("-").map(Number);
    const later = new Date(y, m - 1, d + 2);
    const laterKey = `${later.getFullYear()}-${String(later.getMonth() + 1).padStart(2, "0")}-${String(later.getDate()).padStart(2, "0")}`;
    await fireEvent.pointerEnter(day(el, laterKey));
    await settle();
    expect(headerText(el, "days")).toBe("3 days");
    await fireEvent.pointerEnter(day(el, key));
    await settle();
    expect(headerText(el, "days")).toBe("1 day");
  });

  const titles = (el: Picker) => [gridTitle(el, 0), gridTitle(el, 1)].map((t) => t?.textContent?.trim());
  const cell = (el: Picker, side: 0 | 1, key: string) =>
    grids(el)[side].querySelector<HTMLButtonElement>(`button[data-period="${key}"]`)!;

  it("each month title drills up its own side only, to a year then a decade grid", async () => {
    const el = await create(`value="2026-03-10/2026-03-12"`);
    el.open();
    await settle();
    expect(gridTitle(el).tagName).toBe("BUTTON");
    await fireEvent.click(gridTitle(el));
    await settle();
    expect(titles(el)).toEqual(["2026", "April 2026"]);
    await fireEvent.click(gridTitle(el));
    await settle();
    expect(titles(el)).toEqual(["2020 – 2029", "April 2026"]);
    await fireEvent.click(gridTitle(el, 1)); // the right side drills up on its own
    await settle();
    expect(titles(el)).toEqual(["2020 – 2029", "2026"]);
    await fireEvent.click(
      el.querySelectorAll(".ec-range-side")[0].querySelector<HTMLButtonElement>('button[aria-label="Next decade"]')!,
    );
    await settle();
    expect(titles(el)).toEqual(["2030 – 2039", "2026"]);
  });

  it("picking a year, then a month, sets that side only; the draft range is kept", async () => {
    const el = await create(`value="2026-03-10/2026-03-12"`);
    el.open();
    await settle();
    await fireEvent.click(gridTitle(el));
    await settle();
    await fireEvent.click(gridTitle(el));
    await settle();
    await fireEvent.click(cell(el, 0, "2028"));
    await settle();
    expect(titles(el)).toEqual(["2028", "April 2026"]);
    await fireEvent.click(cell(el, 0, "2028-07"));
    await settle();
    expect(grids(el)[0]).toHaveAccessibleName("July 2028");
    expect(grids(el)[1]).toHaveAccessibleName("April 2026");
    expect(headerText(el, "start")).toBe("Mar 10, 2026");
  });

  it("a month picked on the right side stays right; the left keeps its month", async () => {
    const el = await create(`value="2026-03-10/2026-03-12"`);
    el.open();
    await settle();
    await fireEvent.click(gridTitle(el, 1)); // April 2026
    await settle();
    expect(titles(el)).toEqual(["March 2026", "2026"]);
    await fireEvent.click(cell(el, 1, "2026-09"));
    await settle();
    expect(grids(el)[0]).toHaveAccessibleName("March 2026");
    expect(grids(el)[1]).toHaveAccessibleName("September 2026");
  });

  it("reopening always starts on the two-month view", async () => {
    const el = await create(`value="2026-03-10/2026-03-12"`);
    el.open();
    await settle();
    await fireEvent.click(gridTitle(el));
    await settle();
    el.close();
    await settle();
    el.open();
    await settle();
    expect(grids(el)).toHaveLength(2);
    expect(grids(el)[0]).toHaveAccessibleName("March 2026");
  });
});

describe("<ensue-date-range-picker> presets (RP-3 – RP-7)", () => {
  const presets = () => [lastHours(24), today(), lastDays(7)];

  it("lists presets and Custom range; a preset applies its exact range at click time and closes", async () => {
    vi.useFakeTimers({ now: at(2026, 12, 2, 14, 37, 12, 345), toFake: ["Date"] });
    const onChange = vi.fn();
    const el = await create(``, (e) => (e.presets = presets()));
    el.addEventListener("change", onChange);
    el.open();
    await settle();
    expect([...el.querySelectorAll(".ec-preset")].map((b) => b.textContent!.trim())).toEqual([
      "Last 24 Hours",
      "Today",
      "Last 7 Days",
      "Custom range",
    ]);
    expect(el.querySelector(".ec-presets")).toHaveAccessibleName("Quick ranges");
    expect(grids(el)).toHaveLength(2); // no preset active → calendars shown (RP-5)
    await fireEvent.click(preset(el, "last-24-hours"));
    await settle();
    expect(el.value).toEqual({ start: at(2026, 12, 1, 14, 37, 12, 345), end: at(2026, 12, 2, 14, 37, 12, 345) });
    expect(el.presetId).toBe("last-24-hours");
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ detail: expect.objectContaining({ presetId: "last-24-hours", source: "preset" }) }),
    );
    expect(input(el).value).toBe("Last 24 Hours"); // RP-6
    expect(popup(el)).toBeNull();
  });

  it("re-evaluates the preset when chosen again later (never stale)", async () => {
    vi.useFakeTimers({ now: at(2026, 12, 2, 10), toFake: ["Date"] });
    const el = await create(``, (e) => (e.presets = presets()));
    el.open();
    await settle();
    await fireEvent.click(preset(el, "last-24-hours"));
    vi.setSystemTime(at(2026, 12, 2, 11));
    el.open();
    await settle();
    await fireEvent.click(preset(el, "last-24-hours"));
    await settle();
    expect(el.value!.end).toEqual(at(2026, 12, 2, 11));
  });

  it("shows the calendars beside the presets, focusing the active preset (RP-5)", async () => {
    const el = await create(``, (e) => {
      e.presets = presets();
      e.value = { start: at(2026, 12, 1), end: at(2026, 12, 2) };
      e.presetId = "today";
    });
    el.open();
    await settle();
    expect(grids(el)).toHaveLength(2);
    expect(el.querySelector(".ec-range-body > .ec-presets-pane")).not.toBeNull();
    expect(preset(el, "today")).toHaveAttribute("aria-current", "true");
    expect(preset(el, "custom")).not.toHaveAttribute("aria-current");
    expect(document.activeElement).toBe(preset(el, "today"));
    await press("ArrowDown");
    expect(document.activeElement).toBe(preset(el, "last-7-days"));
    await press("ArrowDown");
    expect(document.activeElement).toBe(preset(el, "custom"));
    await press("ArrowDown");
    expect(document.activeElement).toBe(preset(el, "last-24-hours"));
    await press("End");
    expect(document.activeElement).toBe(preset(el, "custom"));
    await press("Home");
    await press("ArrowUp");
    expect(document.activeElement).toBe(preset(el, "custom"));
    await fireEvent.click(preset(el, "custom"));
    await settle();
    expect(document.activeElement).toBe(day(el, "2026-12-01"));
  });

  it("an unknown presetId falls back to the formatted range; custom Apply clears presetId", async () => {
    const el = await create(`value="2026-03-01/2026-03-02" preset-id="nope"`, (e) => (e.presets = presets()));
    expect(input(el).value).toBe("3/1/2026 – 3/2/2026");
    el.open();
    await settle();
    await fireEvent.click(day(el, "2026-03-05"));
    await fireEvent.click(day(el, "2026-03-06"));
    await fireEvent.click(footerButton(el, "Apply"));
    expect(el.presetId).toBeNull();
  });

  it("preset labels follow per-instance and global label changes", async () => {
    const el = await create(``, (e) => {
      e.presets = [definePreset({ id: "q", label: "Quarter", range: (n) => ({ start: n, end: n }) })];
    });
    el.open();
    await settle();
    expect(preset(el, "q")).toHaveTextContent("Quarter");
    expect(preset(el, "custom")).toHaveTextContent("Custom range");
    el.labels = { customRange: "Eigener Zeitraum" };
    await settle();
    expect(preset(el, "custom")).toHaveTextContent("Eigener Zeitraum");
  });

  it("ignores malformed presets", async () => {
    const el = await create(``, (e) => (e.presets = [{ id: "x" }, null, lastDays(7)] as never));
    expect(el.presets.map((p) => p.id)).toEqual(["last-7-days"]);
  });
});

describe("<ensue-date-range-picker> field, events, forms (RP-4, RP-7)", () => {
  it("open-on-focus opens when the field gains focus; Enter/ArrowDown/click open too", async () => {
    const el = await create(`open-on-focus`);
    input(el).focus();
    await settle();
    expect(popup(el)).not.toBeNull();
    el.close();
    el.openOnFocus = false;
    await settle();
    input(el).focus();
    await press("ArrowDown");
    expect(popup(el)).not.toBeNull();
  });

  it("open/close events and methods; Escape closes and restores focus", async () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const el = await create();
    el.addEventListener("open", onOpen);
    el.addEventListener("close", onClose);
    input(el).focus();
    await press("Enter");
    expect(onOpen).toHaveBeenCalledTimes(1);
    await press("Escape");
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ detail: { reason: "escape" } }));
    expect(document.activeElement).toBe(input(el));
    el.focus();
    expect(document.activeElement).toBe(input(el));
  });

  it("show-clear clears value and presetId", async () => {
    const onChange = vi.fn();
    const el = await create(`show-clear value="2026-03-01/2026-03-02" preset-id="x"`);
    el.addEventListener("change", onChange);
    await fireEvent.click(el.querySelector(".ec-field-clear")!);
    expect(el.value).toBeNull();
    expect(el.presetId).toBeNull();
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { value: null, presetId: null, source: "custom" } }),
    );
  });

  it("validity, validitychange and ElementInternals form value", async () => {
    const onValidity = vi.fn();
    const el = await create(`name="period" required min="2026-03-05" max="2026-03-31"`);
    el.addEventListener("validitychange", onValidity);
    const fake = internals.get(el)!;
    expect(el.validity).toEqual({ valid: false, required: true });
    expect(fake.setValidity).toHaveBeenLastCalledWith(
      expect.objectContaining({ valueMissing: true }),
      "This field is required",
      input(el),
    );
    el.value = { start: at(2026, 3, 1, 9, 30), end: at(2026, 4, 2) };
    await settle();
    expect(el.validity).toEqual({ valid: false, min: true, max: true });
    expect(onValidity).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { valid: false, min: true, max: true } }),
    );
    expect(fake.setFormValue).toHaveBeenLastCalledWith("2026-03-01T09:30:00/2026-04-02T00:00:00");
  });

  it("form reset restores the value attribute", async () => {
    const el = await create(`value="2026-03-01/2026-03-02"`);
    el.value = null;
    (el as unknown as { formResetCallback(): void }).formResetCallback();
    expect(el.value).toEqual({ start: at(2026, 3, 1), end: at(2026, 3, 2) });
  });

  it("setting value/presetId by property does not emit change", async () => {
    const onChange = vi.fn();
    const el = await create();
    el.addEventListener("change", onChange);
    el.value = { start: at(2026, 1, 1), end: at(2026, 1, 2) };
    el.presetId = "x";
    await settle();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("<ensue-date-range-picker> time of day (RP-8)", () => {
  it("with-time adds start/end time selects; Apply uses them", async () => {
    const el = await create(`with-time time-step="60" time-format="HH:mm" value="2026-03-01/2026-03-02"`);
    el.open();
    await settle();
    const [start, end] = [...el.querySelectorAll<HTMLSelectElement>(".ec-range-times select")];
    expect(start.options).toHaveLength(24);
    expect(end.options).toHaveLength(25);
    expect(end.options[24].textContent).toBe("End of day");
    expect(start.closest("label")).toHaveTextContent("Start time");
    await fireEvent.click(day(el, "2026-03-10"));
    await fireEvent.click(day(el, "2026-03-12"));
    await fireEvent.change(start, { target: { value: "540" } });
    await fireEvent.change(end, { target: { value: "1020" } });
    await fireEvent.click(footerButton(el, "Apply"));
    expect(el.value).toEqual({ start: at(2026, 3, 10, 9), end: at(2026, 3, 12, 17) });
  });

  it("defaults to start of first day … end of last day, and restores times when reopened", async () => {
    const el = await create(
      `with-time`,
      (e) => (e.value = { start: at(2026, 3, 5, 9, 40), end: at(2026, 3, 6, 18, 0) }),
    );
    el.open();
    await settle();
    const [start, end] = [...el.querySelectorAll<HTMLSelectElement>(".ec-range-times select")];
    expect(start.value).toBe("570"); // 9:30, snapped down to the 30-minute grid
    expect(end.value).toBe("1080");
    el.close();
    el.value = { start: at(2026, 3, 5), end: eod(2026, 3, 6) };
    el.open();
    await settle();
    expect(el.querySelectorAll<HTMLSelectElement>(".ec-range-times select")[1].value).toBe("-1");
  });

  it("without with-time there are no selects", async () => {
    const el = await create();
    el.open();
    await settle();
    expect(el.querySelector(".ec-range-times")).toBeNull();
  });
});
