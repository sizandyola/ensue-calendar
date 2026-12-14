/**
 * @ensue/calendar-angular — Angular components built on @ensue/calendar-web (PRD WR-2).
 * Components: date, date-range, time and date-time pickers and the scheduler (with ng-template directives).
 */
import "@ensue/calendar-web/api"; // styles are injected by provideEnsueCalendar (style-injector), not imported

export { EnsueCalendarModule } from "./lib/ensue-calendar.module";
export { EnsueDatePickerComponent } from "./lib/date-picker.component";
export { EnsueDateRangePickerComponent } from "./lib/date-range-picker.component";
export { EnsueTimePickerComponent } from "./lib/time-picker.component";
export { EnsueDateTimePickerComponent } from "./lib/date-time-picker.component";
export { EnsueSchedulerComponent } from "./lib/scheduler.component";
export {
  ENSUE_SCHEDULER_DIRECTIVES,
  EnsueCellPopupDirective,
  EnsueCellTemplateDirective,
  EnsueDateHeaderDirective,
  EnsueEditorDirective,
  EnsueEditorExtrasDirective,
  EnsueEventPopupDirective,
  EnsueEventTemplateDirective,
  EnsueToolbarDirective,
  EnsueTooltipDirective,
} from "./lib/scheduler.directives";
export type { EnsueTemplateContext } from "./lib/scheduler.directives";
export type { EnsueRangeChange, EnsueRangeValue } from "./lib/date-range-picker.component";
// Range presets (RP-9), re-exported so Angular apps need a single import.
export {
  definePreset,
  lastDays,
  lastHours,
  lastMonth,
  lastMonths,
  thisMonth,
  today,
  yesterday,
} from "@ensue/calendar-web/presets";
export type { PresetOptions } from "@ensue/calendar-web/presets";
export { ENSUE_CALENDAR_LABELS, provideEnsueCalendar } from "./lib/config";
export type { EnsueCalendarLabels } from "./lib/config";
export { injectCalendarBridge } from "./lib/bridge";
export type { CalendarBridge } from "./lib/bridge";
export { createTemplateHook } from "./lib/template-hook";
export { injectEnsueCalendarStyles } from "./lib/style-injector";
export * from "@ensue/calendar-web/api";
