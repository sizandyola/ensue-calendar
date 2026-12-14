import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/time-picker";
import "../../src/elements/date-time-picker";
import { DateTimePicker, TimePicker } from "../../packages/web/src/time-picker";

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

describe("Web TimePicker / DateTimePicker (WR-1)", () => {
  beforeEach(() => {
    document.body.innerHTML = `<div id="host"></div>`;
  });

  it("TimePicker: options, setValue without onChange, validity, user pick fires onChange", async () => {
    const onChange = vi.fn();
    const onValidityChange = vi.fn();
    const picker = new TimePicker({
      target: "#host",
      value: at(2026, 3, 5, 10),
      step: 60,
      min: at(2000, 1, 1, 9),
      onChange,
      onValidityChange,
    });
    flushSync();
    expect(picker.element.tagName).toBe("ENSUE-TIME-PICKER");
    expect(picker.element.querySelector("input")!.value).toBe("10:00 AM");
    picker.setValue(at(2026, 3, 5, 8));
    flushSync();
    expect(picker.getValidity()).toEqual({ valid: false, min: true });
    expect(onValidityChange).toHaveBeenLastCalledWith({ valid: false, min: true }, expect.any(CustomEvent));
    expect(onChange).not.toHaveBeenCalled();
    picker.open();
    flushSync();
    await tick();
    expect(picker.element.querySelectorAll("[role=option]")).toHaveLength(24);
    await fireEvent.click(picker.element.querySelector('[data-time="13:00"]')!);
    expect(onChange).toHaveBeenCalledWith({ value: at(2026, 3, 5, 13) }, expect.any(CustomEvent));
    expect(picker.getValue()).toEqual(at(2026, 3, 5, 13));
    picker.destroy();
  });

  it("DateTimePicker: format, update, open/close/focus, destroy", async () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const picker = new DateTimePicker({
      target: "#host",
      value: at(2026, 3, 5, 14, 30),
      format: "MM/dd/yyyy hh:mm a",
      onOpen,
      onClose,
    });
    flushSync();
    expect(picker.element.querySelector("input")!.value).toBe("03/05/2026 02:30 PM");
    picker.update({ timeFormat: "HH:mm", dateFilter: (d) => d.getDate() !== 6 });
    picker.open();
    flushSync();
    await tick();
    expect(onOpen).toHaveBeenCalled();
    expect(picker.element.querySelector('button[data-date="2026-03-06"]')).toHaveAttribute("aria-disabled", "true");
    picker.close();
    picker.element.querySelectorAll<HTMLButtonElement>(".ec-field-toggle")[1].click(); // clock → time list
    flushSync();
    await tick();
    expect(picker.element.querySelector('[data-time="14:30"]')).toHaveTextContent("14:30");
    picker.close();
    expect(onClose).toHaveBeenCalled();
    picker.focus();
    expect(document.activeElement).toBe(picker.element.querySelector("input"));
    picker.setValue(null);
    expect(picker.getValue()).toBeNull();
    picker.destroy();
    expect(document.querySelector("ensue-date-time-picker")).toBeNull();
  });
});
