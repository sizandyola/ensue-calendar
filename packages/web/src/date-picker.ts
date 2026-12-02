/**
 * `DatePicker` — class API for `<ensue-date-picker>` (PRD WR-1, DP-1 – DP-7).
 *
 * ```ts
 * const picker = new DatePicker({ target: "#start", value: new Date(), min, onChange: ({ value }) => save(value) });
 * picker.setValue(null);
 * picker.destroy();
 * ```
 */
import type {
  CalendarConfigInput,
  CalendarTheme,
  CloseDetail,
  DateValidity,
  EnsueDatePickerElement,
  ValueChangeDetail,
} from "@ensue/calendar-core";
import { CalendarComponent, type BaseOptions } from "./base";

export interface DatePickerOptions {
  value?: Date | null;
  min?: Date | null;
  max?: Date | null;
  dateFilter?: ((date: Date) => boolean) | null;
  placeholder?: string;
  format?: string;
  startView?: "month" | "year" | "multi-year";
  panelClass?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  allowTyping?: boolean;
  showClear?: boolean;
  showToday?: boolean;
  label?: string;
  inputId?: string;
  theme?: CalendarTheme;
  locale?: string;
  firstDayOfWeek?: number | "locale";
  labels?: CalendarConfigInput["labels"];
  /** The user picked, typed or cleared a value. Not called for `setValue()` / `update()`. */
  onChange?: (detail: ValueChangeDetail<Date | null>) => void;
  /** Same as `onChange` (kept for parity with the `input` DOM event). */
  onInput?: (detail: ValueChangeDetail<Date | null>) => void;
  onOpen?: () => void;
  onClose?: (detail: CloseDetail) => void;
  onValidityChange?: (validity: DateValidity) => void;
}

export class DatePicker extends CalendarComponent<DatePickerOptions> {
  declare readonly element: EnsueDatePickerElement;

  constructor(options: DatePickerOptions & BaseOptions) {
    super(
      "ensue-date-picker",
      { onChange: "change", onInput: "input", onOpen: "open", onClose: "close", onValidityChange: "validitychange" },
      options,
    );
  }

  getValue(): Date | null {
    return this.get<Date | null>("value");
  }

  /** Set the value without firing `onChange`. */
  setValue(value: Date | null): void {
    this.update({ value });
  }

  getValidity(): DateValidity {
    return this.get<DateValidity>("validity");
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
}
