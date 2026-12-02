import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/date-range-picker";
import { DateRangePicker, fromRangeValue, toRangeValue } from "../../packages/web/src/date-range-picker";
import { lastDays } from "../../src/lib/presets";

const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h);

describe("Web DateRangePicker (WR-1, RP-1)", () => {
  beforeEach(() => {
    document.body.innerHTML = `<div id="host"></div>`;
  });

  it("tuple helpers", () => {
    const r = { start: at(2026, 1, 1), end: at(2026, 1, 2) };
    expect(toRangeValue(r, "tuple")).toEqual([r.start, r.end]);
    expect(toRangeValue(r, "object")).toBe(r);
    expect(toRangeValue(null, "tuple")).toBeNull();
    expect(fromRangeValue([r.start, r.end])).toEqual(r);
    expect(fromRangeValue(undefined)).toBeNull();
  });

  it("object format: options, getValue, setValue with presetId (no onChange)", () => {
    const onChange = vi.fn();
    const picker = new DateRangePicker({
      target: "#host",
      value: { start: at(2026, 3, 1), end: at(2026, 3, 2) },
      onChange,
    });
    flushSync();
    expect(picker.element.querySelector("input")!.value).toBe("3/1/2026 – 3/2/2026");
    picker.setValue({ start: at(2026, 4, 1), end: at(2026, 4, 3) }, "custom-q");
    expect(picker.getValue()).toEqual({ start: at(2026, 4, 1), end: at(2026, 4, 3) });
    expect(picker.getPresetId()).toBe("custom-q");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("tuple format: value in and out, onChange detail as tuple", async () => {
    const onChange = vi.fn();
    const presets = [lastDays(7)];
    const picker = new DateRangePicker({
      target: "#host",
      valueFormat: "tuple",
      value: [at(2026, 3, 1), at(2026, 3, 5)],
      presets,
      onChange,
    });
    flushSync();
    expect(picker.getValue()).toEqual([at(2026, 3, 1), at(2026, 3, 5)]);
    picker.open();
    flushSync();
    await tick();
    await fireEvent.click(picker.element.querySelector<HTMLButtonElement>('button[data-preset="last-7-days"]')!);
    const detail = onChange.mock.calls[0][0];
    expect(Array.isArray(detail.value)).toBe(true);
    expect(detail.presetId).toBe("last-7-days");
    expect(detail.source).toBe("preset");
    picker.update({ value: [at(2026, 5, 1), at(2026, 5, 2)] });
    expect(picker.getValue()).toEqual([at(2026, 5, 1), at(2026, 5, 2)]);
  });

  it("update({ onChange }) replaces or removes the handler; validity, open/close/focus, destroy", async () => {
    const first = vi.fn();
    const second = vi.fn();
    const onValidityChange = vi.fn();
    const picker = new DateRangePicker({ target: "#host", onChange: first, required: true, onValidityChange });
    flushSync();
    expect(picker.getValidity()).toEqual({ valid: false, required: true });
    picker.update({ onChange: second });
    picker.open();
    flushSync();
    await tick();
    const days = picker.element.querySelectorAll<HTMLButtonElement>('button[data-date][tabindex="0"]');
    await fireEvent.click(days[0]);
    await fireEvent.click(days[0]);
    await fireEvent.click([...picker.element.querySelectorAll<HTMLButtonElement>(".ec-range-footer button")].pop()!);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    flushSync();
    expect(onValidityChange).toHaveBeenLastCalledWith({ valid: true }, expect.any(CustomEvent));
    picker.update({ onChange: undefined });
    picker.focus();
    expect(document.activeElement).toBe(picker.element.querySelector("input"));
    picker.close();
    picker.destroy();
    expect(document.querySelector("ensue-date-range-picker")).toBeNull();
  });
});
