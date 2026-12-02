import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/date-picker";
import { resetCalendarDefaults, setCalendarDefaults } from "../../src/lib/config";
import type { DateValidity } from "../../src/lib/calendar";

type Picker = HTMLElement & {
  value: Date | null;
  min: Date | null;
  max: Date | null;
  dateFilter: ((d: Date) => boolean) | null;
  placeholder?: string;
  format?: string;
  startView: string;
  panelClass?: string;
  disabled: boolean;
  required: boolean;
  name?: string;
  allowTyping: boolean;
  showClear: boolean;
  showToday: boolean;
  label?: string;
  inputId?: string;
  theme: string;
  locale?: string;
  firstDayOfWeek?: number | "locale";
  labels?: Record<string, unknown>;
  readonly validity: DateValidity;
  open(): void;
  close(): void;
  focus(): void;
};

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d);

// jsdom has no form-associated ElementInternals; record the calls instead.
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

async function create(attrs = "", setup?: (el: Picker) => void): Promise<Picker> {
  document.body.innerHTML = `<form><ensue-date-picker ${attrs}></ensue-date-picker><button id="after">after</button></form>`;
  const el = document.querySelector("ensue-date-picker") as Picker;
  setup?.(el);
  flushSync();
  await tick();
  return el;
}
const input = (el: Picker) => el.querySelector<HTMLInputElement>(".ec-field-input")!;
const popup = (el: Picker) => el.querySelector<HTMLElement>(".ec-popup");
const day = (el: Picker, key: string) => el.querySelector<HTMLButtonElement>(`button[data-date="${key}"]`)!;
const period = (el: Picker, key: string) => el.querySelector<HTMLButtonElement>(`button[data-period="${key}"]`)!;
const button = (el: Picker, name: string) =>
  [...el.querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => (b.getAttribute("aria-label") ?? b.textContent?.trim()) === name,
  )!;
async function settle() {
  flushSync();
  await tick();
  await Promise.resolve();
}
async function press(key: string, init: KeyboardEventInit = {}) {
  await fireEvent.keyDown(document.activeElement!, { key, ...init });
  await settle();
}

describe("<ensue-date-picker> properties and attributes (DP-1, DP-2)", () => {
  afterEach(() => resetCalendarDefaults());

  it("renders an empty combobox with the default placeholder and calendar button", async () => {
    const el = await create();
    expect(input(el)).toHaveAttribute("role", "combobox");
    expect(input(el)).toHaveAttribute("placeholder", "Select a date");
    expect(input(el)).toHaveAttribute("readonly");
    expect(input(el)).toHaveAttribute("aria-expanded", "false");
    expect(button(el, "Open calendar")).toBeInTheDocument();
    expect(el.value).toBeNull();
    expect(popup(el)).toBeNull();
  });

  it("value: ISO attribute and Date property, formatted with format / locale defaults", async () => {
    const el = await create(`value="2026-03-05"`);
    expect(el.value).toEqual(at(2026, 3, 5));
    expect(input(el).value).toBe("3/5/2026");
    el.format = "dd MMM yyyy";
    flushSync();
    expect(input(el).value).toBe("05 Mar 2026");
    el.value = at(2026, 12, 24);
    flushSync();
    expect(input(el).value).toBe("24 Dec 2026");
    el.setAttribute("format", "yyyy-MM-dd");
    flushSync();
    expect(input(el).value).toBe("2026-12-24");
    setCalendarDefaults({ dateFormat: "d/M/yyyy" });
    el.removeAttribute("format");
    flushSync();
    expect(input(el).value).toBe("24/12/2026");
  });

  it("min, max and date-filter disable days in the calendar", async () => {
    const el = await create(`value="2026-03-15" min="2026-03-10" max="2026-03-20"`, (e) => {
      e.dateFilter = (d) => d.getDate() !== 12;
    });
    el.open();
    await settle();
    expect(day(el, "2026-03-09")).toHaveAttribute("aria-disabled", "true");
    expect(day(el, "2026-03-21")).toHaveAttribute("aria-disabled", "true");
    expect(day(el, "2026-03-12")).toHaveAttribute("aria-disabled", "true");
    expect(day(el, "2026-03-11")).not.toHaveAttribute("aria-disabled");
    expect(el.min).toEqual(at(2026, 3, 10));
  });

  it("placeholder, label, input-id, name, panel-class", async () => {
    const el = await create(
      `placeholder="Pick" label="Start date" input-id="start" name="start" panel-class="custom-panel"`,
    );
    expect(input(el)).toHaveAttribute("placeholder", "Pick");
    expect(input(el)).toHaveAccessibleName("Start date");
    expect(input(el).id).toBe("start");
    expect(el.name).toBe("start");
    el.open();
    await settle();
    expect(popup(el)).toHaveClass("custom-panel");
  });

  it("first-day-of-week, locale and labels", async () => {
    const el = await create(`first-day-of-week="1" locale="es-ES" labels='{"openCalendar":"Abrir"}'`);
    expect(button(el, "Abrir")).toBeInTheDocument();
    el.open();
    await settle();
    expect(el.querySelector("th")).toHaveAttribute("abbr", "lunes");
  });

  it("theme", async () => {
    const el = await create(`theme="dark"`);
    expect(el.querySelector(".ec-root")).toHaveClass("ec-theme-dark");
  });

  it("disabled: no popup, disabled input and button", async () => {
    const el = await create(`disabled`);
    expect(input(el)).toBeDisabled();
    await fireEvent.click(input(el));
    el.open();
    await settle();
    expect(popup(el)).toBeNull();
    el.disabled = false;
    flushSync();
    expect(el.hasAttribute("disabled")).toBe(false); // reflected, so the native form-disabled state follows
    expect(input(el)).not.toBeDisabled();
  });

  it("show-clear: field clear button and popup Clear; show-today=false hides Today", async () => {
    const onChange = vi.fn();
    const el = await create(`value="2026-03-05" show-clear show-today="false"`);
    el.addEventListener("change", onChange);
    el.open();
    await settle();
    expect(button(el, "Today")).toBeUndefined();
    await fireEvent.click(el.querySelector<HTMLButtonElement>(".ec-date-picker-footer .ec-button")!);
    await settle();
    expect(el.value).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ detail: { value: null } }));
    expect(popup(el)).toBeNull();
    el.value = at(2026, 3, 6);
    flushSync();
    await fireEvent.click(el.querySelector(".ec-field-clear")!);
    expect(el.value).toBeNull();
    expect(document.activeElement).toBe(input(el));
  });

  it("start-view opens on the year or decade view", async () => {
    const el = await create(`value="2026-03-05" start-view="year"`);
    el.open();
    await settle();
    expect(period(el, "2026-03")).toHaveAttribute("tabindex", "0");
    el.close();
    el.startView = "multi-year";
    el.open();
    await settle();
    expect(period(el, "2026")).toHaveAttribute("tabindex", "0");
  });
});

describe("<ensue-date-picker> popup, keyboard and drill-up (DP-4, DP-5, A11Y-2)", () => {
  it("opens from the field with Enter, Space, ArrowDown and click; focuses the selected day", async () => {
    const el = await create(`value="2026-03-05"`);
    for (const key of ["Enter", " ", "ArrowDown"]) {
      input(el).focus();
      await press(key);
      expect(popup(el)).not.toBeNull();
      expect(input(el)).toHaveAttribute("aria-expanded", "true");
      expect(document.activeElement).toBe(day(el, "2026-03-05"));
      await press("Escape");
      expect(popup(el)).toBeNull();
      expect(document.activeElement).toBe(input(el)); // focus restored
    }
    await fireEvent.click(input(el));
    await settle();
    expect(popup(el)).not.toBeNull();
  });

  it("month view: keyboard navigation and Enter select, then closes", async () => {
    const onChange = vi.fn();
    const onInput = vi.fn();
    const el = await create(`value="2026-03-05"`);
    el.addEventListener("change", onChange);
    el.addEventListener("input", onInput);
    el.open();
    await settle();
    await press("ArrowRight");
    await press("ArrowDown");
    expect(document.activeElement).toBe(day(el, "2026-03-13"));
    await fireEvent.click(document.activeElement!); // Enter/Space on a native button = click
    await settle();
    expect(el.value).toEqual(at(2026, 3, 13));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ detail: { value: at(2026, 3, 13) } }));
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(popup(el)).toBeNull();
  });

  it("drill-up month → year → decade and back down with the keyboard", async () => {
    const el = await create(`value="2026-03-05"`);
    el.open();
    await settle();
    await fireEvent.click(button(el, "March 2026, Choose month and year"));
    await settle();
    expect(document.activeElement).toBe(period(el, "2026-03")); // year view
    await press("ArrowDown");
    expect(document.activeElement).toBe(period(el, "2026-07"));
    await press("PageDown");
    expect(document.activeElement).toBe(period(el, "2027-07"));
    await fireEvent.click(button(el, "2027, Choose year"));
    await settle();
    expect(document.activeElement).toBe(period(el, "2027")); // decade view
    await press("ArrowLeft");
    await press("ArrowUp");
    expect(document.activeElement).toBe(period(el, "2022"));
    await fireEvent.click(document.activeElement!);
    await settle();
    expect(document.activeElement).toBe(period(el, "2022-07")); // back to year view
    await press("Home");
    expect(document.activeElement).toBe(period(el, "2022-05"));
    await fireEvent.click(document.activeElement!);
    await settle();
    expect(document.activeElement).toBe(day(el, "2022-05-05")); // month view keeps the day
    expect(el.value).toEqual(at(2026, 3, 5)); // drilling does not change the value
  });

  it("year/decade views disable periods outside min/max", async () => {
    const el = await create(`min="2026-03-10" max="2027-02-01" start-view="year" value="2026-06-01"`);
    el.open();
    await settle();
    expect(period(el, "2026-02")).toHaveAttribute("aria-disabled", "true");
    expect(period(el, "2026-03")).not.toHaveAttribute("aria-disabled");
    el.close();
    el.startView = "multi-year";
    el.open();
    await settle();
    expect(period(el, "2025")).toHaveAttribute("aria-disabled", "true");
    expect(period(el, "2028")).toHaveAttribute("aria-disabled", "true");
  });

  it("Today selects today and closes; disabled when today is out of range", async () => {
    const el = await create();
    el.open();
    await settle();
    await fireEvent.click(button(el, "Today"));
    await settle();
    expect(el.value!.toDateString()).toBe(new Date().toDateString());
    el.max = at(2000, 1, 1);
    el.open();
    await settle();
    expect(button(el, "Today")).toBeDisabled();
  });

  it("opens on today (clamped to min/max) when empty", async () => {
    const el = await create(`min="2099-01-10"`);
    el.open();
    await settle();
    expect(document.activeElement).toBe(day(el, "2099-01-10"));
  });

  it("outside click closes with reason 'outside' and marks touched", async () => {
    const onClose = vi.fn();
    const el = await create(`required`);
    el.addEventListener("close", onClose);
    el.open();
    await settle();
    await fireEvent.pointerDown(document.getElementById("after")!);
    await settle();
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ detail: { reason: "outside" } }));
    expect(input(el)).toHaveAttribute("aria-invalid", "true");
  });
});

describe("<ensue-date-picker> typing and validity (DP-3)", () => {
  it("allow-typing parses on Enter and blur with the format", async () => {
    const onChange = vi.fn();
    const el = await create(`allow-typing format="MM/dd/yyyy"`);
    el.addEventListener("change", onChange);
    expect(input(el)).not.toHaveAttribute("readonly");
    input(el).focus();
    await fireEvent.input(input(el), { target: { value: "1/5/2026" } });
    await press("Enter");
    expect(el.value).toEqual(at(2026, 1, 5));
    expect(input(el).value).toBe("01/05/2026");
    await fireEvent.input(input(el), { target: { value: "12/24/2026" } });
    await fireEvent.blur(input(el));
    await settle();
    expect(el.value).toEqual(at(2026, 12, 24));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("unparseable text: value null, parse error, text kept; fixing it clears the error", async () => {
    const onValidity = vi.fn();
    const el = await create(`allow-typing value="2026-03-05"`);
    el.addEventListener("validitychange", onValidity);
    input(el).focus();
    await fireEvent.input(input(el), { target: { value: "not a date" } });
    await press("Enter");
    expect(el.value).toBeNull();
    expect(el.validity).toEqual({ valid: false, parse: true });
    expect(input(el).value).toBe("not a date");
    expect(onValidity).toHaveBeenLastCalledWith(expect.objectContaining({ detail: { valid: false, parse: true } }));
    await fireEvent.input(input(el), { target: { value: "3/6/2026" } });
    await press("Enter");
    expect(el.validity).toEqual({ valid: true });
    expect(el.value).toEqual(at(2026, 3, 6));
  });

  it("min / max / filter / required errors", async () => {
    const el = await create(`allow-typing min="2026-03-10" max="2026-03-20" required`, (e) => {
      e.dateFilter = (d) => d.getDay() !== 0;
    });
    expect(el.validity).toEqual({ valid: false, required: true });
    const type = async (text: string) => {
      input(el).focus();
      await fireEvent.input(input(el), { target: { value: text } });
      await press("Enter");
    };
    await type("3/9/2026");
    expect(el.validity).toEqual({ valid: false, min: true });
    expect(el.value).toEqual(at(2026, 3, 9)); // out-of-range values are kept, but flagged
    await type("3/21/2026");
    expect(el.validity).toEqual({ valid: false, max: true });
    await type("3/15/2026"); // Sunday
    expect(el.validity).toEqual({ valid: false, filter: true });
    await type("3/16/2026");
    expect(el.validity).toEqual({ valid: true });
    await type("");
    expect(el.value).toBeNull();
    expect(el.validity).toEqual({ valid: false, required: true });
  });

  it("Alt+ArrowDown opens the popup while typing is allowed", async () => {
    const el = await create(`allow-typing`);
    input(el).focus();
    await press("ArrowDown", { altKey: true });
    expect(popup(el)).not.toBeNull();
  });

  it("an external value change discards a parse error", async () => {
    const el = await create(`allow-typing`);
    input(el).focus();
    await fireEvent.input(input(el), { target: { value: "x" } });
    await press("Enter");
    expect(el.validity.parse).toBe(true);
    el.value = at(2026, 1, 1);
    await settle();
    expect(el.validity).toEqual({ valid: true });
    expect(input(el).value).toBe("1/1/2026");
  });
});

describe("<ensue-date-picker> forms (DP-1)", () => {
  it("reports the ISO value and validity through ElementInternals", async () => {
    const el = await create(`name="start" required min="2026-03-10"`);
    const fake = internals.get(el)!;
    expect(fake.setFormValue).toHaveBeenLastCalledWith(null);
    expect(fake.setValidity).toHaveBeenLastCalledWith(
      expect.objectContaining({ valueMissing: true }),
      "This field is required",
      input(el),
    );
    el.value = at(2026, 3, 1);
    await settle();
    expect(fake.setFormValue).toHaveBeenLastCalledWith("2026-03-01");
    expect(fake.setValidity).toHaveBeenLastCalledWith(
      expect.objectContaining({ rangeUnderflow: true, valueMissing: false }),
      "Date is before 3/10/2026",
      input(el),
    );
  });

  it("form reset restores the value attribute; fieldset disabled disables the field", async () => {
    const el = await create(`value="2026-03-05"`);
    el.value = at(2026, 4, 1);
    (el as unknown as { formResetCallback(): void }).formResetCallback();
    flushSync();
    expect(el.value).toEqual(at(2026, 3, 5));
    (el as unknown as { formDisabledCallback(d: boolean): void }).formDisabledCallback(true);
    flushSync();
    expect(input(el)).toBeDisabled();
    (el as unknown as { formStateRestoreCallback(s: string): void }).formStateRestoreCallback("2026-07-04");
    flushSync();
    expect(el.value).toEqual(at(2026, 7, 4));
  });
});

describe("<ensue-date-picker> events and methods (DP-6)", () => {
  it("open / close events and methods; focus() focuses the input", async () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const el = await create();
    el.addEventListener("open", onOpen);
    el.addEventListener("close", onClose);
    el.open();
    el.open(); // no double event
    await settle();
    expect(onOpen).toHaveBeenCalledTimes(1);
    el.close();
    el.close();
    await settle();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ detail: { reason: "api" } }));
    el.focus();
    expect(document.activeElement).toBe(input(el));
  });

  it("setting value by property does not emit change; picking the same day does not either", async () => {
    const onChange = vi.fn();
    const el = await create(`value="2026-03-05"`);
    el.addEventListener("change", onChange);
    el.value = at(2026, 3, 6);
    el.open();
    await settle();
    await fireEvent.click(day(el, "2026-03-06"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("the toggle button opens and closes", async () => {
    const el = await create();
    await fireEvent.click(button(el, "Open calendar"));
    await settle();
    expect(popup(el)).not.toBeNull();
    await fireEvent.click(button(el, "Open calendar"));
    await settle();
    expect(popup(el)).toBeNull();
  });
});
