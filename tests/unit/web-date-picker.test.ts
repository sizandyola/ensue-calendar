import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/date-picker";
import { DatePicker } from "../../packages/web/src/date-picker";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe("Web DatePicker (WR-1)", () => {
  beforeEach(() => {
    document.body.innerHTML = `<div id="host"></div>`;
  });

  it("creates <ensue-date-picker> with options as properties", () => {
    const picker = new DatePicker({
      target: "#host",
      value: at(2026, 3, 5),
      format: "yyyy-MM-dd",
      showClear: true,
      label: "Start",
    });
    flushSync();
    expect(picker.element.tagName).toBe("ENSUE-DATE-PICKER");
    expect(picker.element.querySelector("input")!.value).toBe("2026-03-05");
    expect(picker.element.showClear).toBe(true);
    expect(picker.getValue()).toEqual(at(2026, 3, 5));
  });

  it("setValue() and update() change the element without firing onChange", () => {
    const onChange = vi.fn();
    const picker = new DatePicker({ target: "#host", onChange });
    picker.setValue(at(2026, 1, 2));
    picker.update({ min: at(2026, 1, 10) });
    flushSync();
    expect(picker.getValue()).toEqual(at(2026, 1, 2));
    expect(picker.getValidity()).toEqual({ valid: false, min: true });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("user picks fire onChange / onInput with { value }; open / close / validity callbacks", async () => {
    const onChange = vi.fn();
    const onInput = vi.fn();
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const onValidityChange = vi.fn();
    const picker = new DatePicker({
      target: "#host",
      value: at(2026, 3, 5),
      required: true,
      onChange,
      onInput,
      onOpen,
      onClose,
      onValidityChange,
    });
    picker.open();
    flushSync();
    await tick();
    expect(onOpen).toHaveBeenCalled();
    await fireEvent.click(picker.element.querySelector<HTMLButtonElement>('button[data-date="2026-03-09"]')!);
    flushSync();
    expect(onChange).toHaveBeenCalledWith({ value: at(2026, 3, 9) }, expect.any(CustomEvent));
    expect(onInput).toHaveBeenCalledWith({ value: at(2026, 3, 9) }, expect.any(CustomEvent));
    expect(onClose).toHaveBeenCalledWith({ reason: "select" }, expect.any(CustomEvent));
    picker.setValue(null);
    flushSync();
    expect(onValidityChange).toHaveBeenLastCalledWith({ valid: false, required: true }, expect.any(CustomEvent));
    picker.close();
  });

  it("focus() focuses the input; destroy() removes the element", () => {
    const picker = new DatePicker({ target: "#host" });
    flushSync();
    picker.focus();
    expect(document.activeElement).toBe(picker.element.querySelector("input"));
    picker.destroy();
    expect(document.querySelector("ensue-date-picker")).toBeNull();
    expect(() => picker.setValue(null)).toThrow(/destroyed/);
  });
});
