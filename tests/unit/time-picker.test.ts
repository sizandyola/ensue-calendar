import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/time-picker";

import type { EnsueTimePickerElement } from "../../src/types";

type Picker = EnsueTimePickerElement;
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "attachInternals").mockImplementation(
    () => ({ setFormValue: vi.fn(), setValidity: vi.fn() }) as unknown as ElementInternals,
  );
});

async function settle() {
  flushSync();
  await tick();
  await Promise.resolve();
}
async function create(attrs = "", setup?: (el: Picker) => void): Promise<Picker> {
  document.body.innerHTML = `<ensue-time-picker ${attrs}></ensue-time-picker><button id="after">x</button>`;
  const el = document.querySelector("ensue-time-picker") as Picker;
  setup?.(el);
  await settle();
  return el;
}
const input = (el: Picker) => el.querySelector<HTMLInputElement>(".ec-field-input")!;
const listbox = (el: Picker) => el.querySelector<HTMLElement>("[role=listbox]")!;
const options = (el: Picker) => [...el.querySelectorAll<HTMLElement>("[role=option]")];
const active = (el: Picker) => document.getElementById(listbox(el).getAttribute("aria-activedescendant")!)!;
async function press(key: string) {
  await fireEvent.keyDown(document.activeElement!, { key });
  await settle();
}

describe("<ensue-time-picker> (TP-1, TP-2)", () => {
  it("shows the value with the default h:mm a format and a clock toggle", async () => {
    const el = await create(`value="2026-03-05T14:30"`);
    expect(input(el).value).toBe("2:30 PM");
    expect(el.querySelector('[aria-label="Open time list"]')).not.toBeNull();
    expect(input(el)).toHaveAttribute("placeholder", "Select a time");
  });

  it("HH:mm attributes mean today at that time; 24-hour display via format", async () => {
    const el = await create(`value="09:15" format="HH:mm"`);
    expect(input(el).value).toBe("09:15");
    expect((el.value as Date).toDateString()).toBe(new Date().toDateString());
  });

  it("step controls the slots (default 30); min/max disable by time of day", async () => {
    const el = await create(`value="2026-03-05T10:00" min="09:00" max="17:00"`);
    el.open();
    await settle();
    expect(options(el)).toHaveLength(48);
    expect(listbox(el)).toHaveAccessibleName("Select a time");
    expect(el.querySelector('[data-time="08:30"]')).toHaveAttribute("aria-disabled", "true");
    expect(el.querySelector('[data-time="09:00"]')).not.toHaveAttribute("aria-disabled");
    expect(el.querySelector('[data-time="17:30"]')).toHaveAttribute("aria-disabled", "true");
    expect(el.querySelector('[data-time="10:00"]')).toHaveAttribute("aria-selected", "true");
    el.close();
    el.step = 15;
    el.open();
    await settle();
    expect(options(el)).toHaveLength(96);
    el.close();
    el.setAttribute("step", "nope");
    el.open();
    await settle();
    expect(options(el)).toHaveLength(48);
  });

  it("opens focused on the listbox at the selected slot; keyboard moves and Enter selects, keeping the date", async () => {
    const onChange = vi.fn();
    const el = await create(`value="2026-03-05T10:00"`);
    el.addEventListener("change", onChange);
    input(el).focus();
    await press("Enter");
    expect(document.activeElement).toBe(listbox(el));
    expect(active(el).dataset.time).toBe("10:00");
    await press("ArrowDown");
    expect(active(el).dataset.time).toBe("10:30");
    await press("PageDown");
    expect(active(el).dataset.time).toBe("11:30");
    await press("ArrowUp");
    await press("PageUp");
    expect(active(el).dataset.time).toBe("10:00");
    await press("End");
    expect(active(el).dataset.time).toBe("23:30");
    await press("Home");
    expect(active(el).dataset.time).toBe("00:00");
    await press("1");
    expect(active(el).dataset.time).toBe("01:00"); // "1:00 AM"
    await press("Enter");
    expect(el.value).toEqual(at(2026, 3, 5, 1, 0));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ detail: { value: at(2026, 3, 5, 1, 0) } }));
    expect(el.querySelector("[role=listbox]")).toBeNull();
    expect(document.activeElement).toBe(input(el));
  });

  it("click selects; disabled slots are ignored; empty value picks today", async () => {
    const el = await create(`max="12:00"`);
    el.open();
    await settle();
    await fireEvent.click(el.querySelector('[data-time="13:00"]')!);
    expect(el.value).toBeNull();
    await fireEvent.click(el.querySelector('[data-time="11:30"]')!);
    expect((el.value as Date).toDateString()).toBe(new Date().toDateString());
    expect((el.value as Date).getHours()).toBe(11);
  });

  it("validity: min/max time of day, required", async () => {
    const el = await create(`required min="09:00"`);
    expect(el.validity).toEqual({ valid: false, required: true });
    el.value = at(2026, 1, 1, 8, 0);
    await settle();
    expect(el.validity).toEqual({ valid: false, min: true });
    el.value = at(2030, 6, 6, 9, 0);
    await settle();
    expect(el.validity).toEqual({ valid: true });
  });
});

describe("<ensue-time-picker> typing (TP-4)", () => {
  it("parses typed times onto the current day; reports parse errors", async () => {
    const el = await create(`allow-typing value="2026-03-05T10:00"`);
    input(el).focus();
    await fireEvent.input(input(el), { target: { value: "4:45 pm" } });
    await press("Enter");
    expect(el.value).toEqual(at(2026, 3, 5, 16, 45));
    await fireEvent.input(input(el), { target: { value: "25:99" } });
    await press("Enter");
    expect(el.validity).toEqual({ valid: false, parse: true });
    expect(el.value).toBeNull();
  });
});
