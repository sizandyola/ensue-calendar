/**
 * `@ensue/calendar-web/api` — the class-based JavaScript API without the stylesheet import.
 * Registers every core custom element. For hosts that load the styles themselves (the Angular wrapper injects
 * them at runtime) or whose bundler cannot import CSS from JavaScript (e.g. Angular's webpack `browser` builder).
 */
import "@ensue/calendar-core";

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
