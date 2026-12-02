/**
 * `TimePicker` and `DateTimePicker` — class APIs for `<ensue-time-picker>` and `<ensue-date-time-picker>`
 * (PRD WR-1, TP-1 – TP-4).
 *
 * ```ts
 * const time = new TimePicker({ target: "#start", step: 15, min: new Date(0, 0, 1, 9), onChange: ({ value }) => save(value) });
 * const when = new DateTimePicker({ target: "#when", format: "MM/dd/yyyy hh:mm a", step: 30 });
 * ```
 */
import type {
  CalendarConfigInput,
  CalendarTheme,
  CloseDetail,
  DateValidity,
  EnsueDateTimePickerElement,
  EnsueTimePickerElement,
  TimeValidity,
  ValueChangeDetail,
} from "@ensue/calendar-core";
import { CalendarComponent, type BaseOptions } from "./base";

interface CommonOptions<V> {
  value?: Date | null;
  min?: Date | null;
  max?: Date | null;
  /** Minutes between time-list entries (default 30). */
  step?: number;
  placeholder?: string;
  format?: string;
  panelClass?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  allowTyping?: boolean;
  showClear?: boolean;
  label?: string;
  inputId?: string;
  theme?: CalendarTheme;
  locale?: string;
  firstDayOfWeek?: number | "locale";
  labels?: CalendarConfigInput["labels"];
  /** The user picked, typed or cleared a value. Not called for `setValue()` / `update()`. */
  onChange?: (detail: ValueChangeDetail<Date | null>) => void;
  onInput?: (detail: ValueChangeDetail<Date | null>) => void;
  onOpen?: () => void;
  onClose?: (detail: CloseDetail) => void;
  onValidityChange?: (validity: V) => void;
}

const EVENTS = {
  onChange: "change",
  onInput: "input",
  onOpen: "open",
  onClose: "close",
  onValidityChange: "validitychange",
};

/** `min`/`max` compare the time of day; picking a time keeps the date part of the value (or today). */
export type TimePickerOptions = CommonOptions<TimeValidity>;

export interface DateTimePickerOptions extends CommonOptions<DateValidity> {
  dateFilter?: ((date: Date) => boolean) | null;
  /** Pattern of the time list; defaults to the global `timeFormat`. */
  timeFormat?: string;
}

abstract class SingleValuePicker<O extends object, V> extends CalendarComponent<O> {
  getValue(): Date | null {
    return this.get<Date | null>("value");
  }

  /** Set the value without firing `onChange`. */
  setValue(value: Date | null): void {
    this.update({ value } as unknown as Partial<O>);
  }

  getValidity(): V {
    return this.get<V>("validity");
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

export class TimePicker extends SingleValuePicker<TimePickerOptions, TimeValidity> {
  declare readonly element: EnsueTimePickerElement;
  constructor(options: TimePickerOptions & BaseOptions) {
    super("ensue-time-picker", EVENTS, options);
  }
}

export class DateTimePicker extends SingleValuePicker<DateTimePickerOptions, DateValidity> {
  declare readonly element: EnsueDateTimePickerElement;
  constructor(options: DateTimePickerOptions & BaseOptions) {
    super("ensue-date-time-picker", EVENTS, options);
  }
}
