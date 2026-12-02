/**
 * @ensue/calendar-web — class-based JavaScript API (PRD WR-1).
 * Importing this package registers every core custom element and loads the core styles.
 * Component classes (DatePicker, DateRangePicker, …) arrive with their phases (TASKS 3.5, 4.6, 5.4, 6.15).
 */
import "@ensue/calendar-core";
import "@ensue/calendar-core/style.css";

export * from "@ensue/calendar-core";
export { CalendarComponent } from "./base";
export { DatePicker } from "./date-picker";
export type { DatePickerOptions } from "./date-picker";
export { DateRangePicker, fromRangeValue, toRangeValue } from "./date-range-picker";
export { DateTimePicker, TimePicker } from "./time-picker";
export { Scheduler } from "./scheduler";
export type { SchedulerOptions } from "./scheduler";
export type { DateTimePickerOptions, TimePickerOptions } from "./time-picker";
export type { DateRangePickerOptions, DateRangeTuple, RangeValue, RangeValueFormat } from "./date-range-picker";
export type { BaseOptions, EventMap } from "./base";
export { resolveTarget } from "./resolve-target";
export type { MountTarget } from "./resolve-target";
