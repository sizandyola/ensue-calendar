/**
 * `DateRangePicker` — class API for `<ensue-date-range-picker>` (PRD WR-1, RP-1 – RP-10).
 *
 * ```ts
 * import { DateRangePicker } from "@ensue/calendar-web";
 * import { lastHours, today, lastDays } from "@ensue/calendar-web/presets";
 *
 * const picker = new DateRangePicker({
 *   target: "#range",
 *   presets: [lastHours(24), today(), lastDays(7)],
 *   onChange: ({ value, presetId, source }) => load(value),
 * });
 * ```
 *
 * `valueFormat: "tuple"` makes `getValue()`, `onChange` and `setValue()` use `[start, end]` instead of
 * `{ start, end }` (RP-1 tuple adapter).
 */
import type {
  CalendarConfigInput,
  CalendarTheme,
  CloseDetail,
  DateRange,
  EnsueDateRangePickerElement,
  RangeChangeDetail,
  RangePreset,
  RangeValidity,
} from "@ensue/calendar-core";
import { CalendarComponent, type BaseOptions } from "./base";

export type DateRangeTuple = [Date, Date];
export type RangeValueFormat = "object" | "tuple";
export type RangeValue<F extends RangeValueFormat> = (F extends "tuple" ? DateRangeTuple : DateRange) | null;

/** Convert between `{ start, end }` and `[start, end]` (RP-1). */
export function toRangeValue<F extends RangeValueFormat>(value: DateRange | null, format: F): RangeValue<F> {
  if (!value) return null;
  return (format === "tuple" ? [value.start, value.end] : value) as RangeValue<F>;
}

export function fromRangeValue(value: DateRange | DateRangeTuple | null | undefined): DateRange | null {
  if (!value) return null;
  return Array.isArray(value) ? { start: value[0], end: value[1] } : value;
}

export interface DateRangePickerOptions<F extends RangeValueFormat = "object"> {
  valueFormat?: F;
  value?: DateRange | DateRangeTuple | null;
  presetId?: string | null;
  presets?: RangePreset[];
  min?: Date | null;
  max?: Date | null;
  dateFilter?: ((date: Date) => boolean) | null;
  placeholder?: string;
  format?: string;
  panelClass?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  openOnFocus?: boolean;
  showClear?: boolean;
  /** RP-8: start/end time selects for custom ranges. */
  withTime?: boolean;
  timeStep?: number;
  timeFormat?: string;
  label?: string;
  inputId?: string;
  theme?: CalendarTheme;
  locale?: string;
  firstDayOfWeek?: number | "locale";
  labels?: CalendarConfigInput["labels"];
  /** The user chose a preset, applied a custom range or cleared. Not called for `setValue()` / `update()`. */
  onChange?: (detail: { value: RangeValue<F>; presetId: string | null; source: RangeChangeDetail["source"] }) => void;
  onOpen?: () => void;
  onClose?: (detail: CloseDetail) => void;
  onValidityChange?: (validity: RangeValidity) => void;
}

export class DateRangePicker<F extends RangeValueFormat = "object"> extends CalendarComponent<
  DateRangePickerOptions<F>
> {
  declare readonly element: EnsueDateRangePickerElement;
  readonly #format: RangeValueFormat;

  constructor(options: DateRangePickerOptions<F> & BaseOptions) {
    const { valueFormat = "object", onChange, ...rest } = options;
    super(
      "ensue-date-range-picker",
      { onOpen: "open", onClose: "close", onValidityChange: "validitychange", onRangeChange: "change" },
      {
        ...rest,
        value: fromRangeValue(rest.value),
      } as DateRangePickerOptions<F> & BaseOptions,
    );
    this.#format = valueFormat;
    this.#setOnChange(onChange);
  }

  override update(options: Partial<DateRangePickerOptions<F>>): void {
    const { onChange, valueFormat: _ignored, ...rest } = options;
    if ("value" in rest) rest.value = fromRangeValue(rest.value);
    super.update(rest);
    if ("onChange" in options) this.#setOnChange(onChange);
  }

  getValue(): RangeValue<F> {
    return toRangeValue(this.get<DateRange | null>("value"), this.#format) as RangeValue<F>;
  }

  getPresetId(): string | null {
    return this.get<string | null>("presetId");
  }

  /** Set the value (and optionally the preset it came from) without firing `onChange`. */
  setValue(value: DateRange | DateRangeTuple | null, presetId: string | null = null): void {
    this.update({ value, presetId });
  }

  getValidity(): RangeValidity {
    return this.get<RangeValidity>("validity");
  }

  open(): void {
    this.call("open");
  }

  close(): void {
    this.call("close");
  }

  focus(): void {
    this.call("focus");
  }

  #setOnChange(handler: DateRangePickerOptions<F>["onChange"]) {
    super.update({
      onRangeChange: handler
        ? (detail: RangeChangeDetail) =>
            handler({ ...detail, value: toRangeValue(detail.value, this.#format) as RangeValue<F> })
        : undefined,
    } as Partial<DateRangePickerOptions<F>>);
  }
}
