/**
 * Public types of @ensue/calendar-core — the single source of truth (PRD PK-8).
 * Emitted to packages/core/types by `npm run build:types`; wrappers re-export them.
 */

import type { RenderHook } from "./hooks";
export type { RenderHook };

/** Visual theme (PRD SH-6). `auto` follows `prefers-color-scheme`. */
export type CalendarTheme = "light" | "dark" | "auto";

/** A date range with full time-of-day precision (PRD RP-1). */
export interface DateRange {
  start: Date;
  end: Date;
}

/** A range preset; `range` is evaluated when the preset is chosen (PRD RP-3). */
export interface RangePreset {
  id: string;
  label: string;
  range: (now: Date) => DateRange;
}

/** Properties shared by every Ensue Calendar custom element (PRD SH-1 – SH-3, SH-6). */
export interface EnsueCalendarElement extends HTMLElement {
  theme: CalendarTheme;
  locale: string | undefined;
  firstDayOfWeek: number | "locale" | undefined;
  /** Per-instance label overrides (merged over the global defaults). */
  labels: Record<string, unknown> | undefined;
}

import type { DateValidity } from "../lib/calendar/validity";
import type { RangeValidity } from "../lib/calendar/range";
import type { TimeValidity } from "../lib/time";
import type { BlockedRange, CalendarEvent, EventCategory, SchedulerView } from "../lib/scheduler";
import type {
  CellHookContext,
  CellPopupContext,
  DateHeaderContext,
  EditorContext,
  EditorExtrasContext,
  EventHookContext,
  EventPopupContext,
  ToolbarContext,
} from "../components/scheduler/context";
/** Field validity of the date picker (PRD DP-3). */
export type { DateValidity };

/** `<ensue-date-picker>` (PRD DP-1 – DP-7). Setting properties never fires `change`/`input`. */
export interface EnsueDatePickerElement extends EnsueCalendarElement {
  value: Date | null;
  min: Date | null;
  max: Date | null;
  dateFilter: ((date: Date) => boolean) | null;
  placeholder: string | undefined;
  /** Pattern such as `MM/dd/yyyy`; defaults to the global `dateFormat`. */
  format: string | undefined;
  startView: "month" | "year" | "multi-year";
  panelClass: string | undefined;
  disabled: boolean;
  required: boolean;
  name: string | undefined;
  allowTyping: boolean;
  showClear: boolean;
  showToday: boolean;
  /** Accessible name of the input when no `<label>` wraps the element. */
  label: string | undefined;
  inputId: string | undefined;
  readonly validity: DateValidity;
  open(): void;
  close(): void;
  focus(): void;
}

/** Validity of the date-range picker. */
export type { RangeValidity };

/** `<ensue-date-range-picker>` (PRD RP-1 – RP-10). Setting properties never fires `change`/`input`. */
export interface EnsueDateRangePickerElement extends EnsueCalendarElement {
  /** `{ start, end }`; assigning a `[start, end]` tuple or ISO interval string also works. */
  value: DateRange | null;
  /** Id of the preset that produced `value`, or `null` for a custom range (RP-5, RP-6). */
  presetId: string | null;
  presets: RangePreset[];
  min: Date | null;
  max: Date | null;
  dateFilter: ((date: Date) => boolean) | null;
  placeholder: string | undefined;
  format: string | undefined;
  panelClass: string | undefined;
  disabled: boolean;
  required: boolean;
  name: string | undefined;
  openOnFocus: boolean;
  showClear: boolean;
  /** RP-8: start/end time selects under the calendars (custom ranges then keep those times). */
  withTime: boolean;
  /** Minutes between time options (default 30). */
  timeStep: number;
  timeFormat: string | undefined;
  label: string | undefined;
  inputId: string | undefined;
  readonly validity: RangeValidity;
  open(): void;
  close(): void;
  focus(): void;
}

/** Validity of the time picker. */
export type { TimeValidity };

/** `<ensue-time-picker>` (PRD TP-1, TP-2, TP-4). `min`/`max` compare the time of day. */
export interface EnsueTimePickerElement extends EnsueCalendarElement {
  /** Picking a time keeps the date part of the current value (or today). */
  value: Date | null;
  min: Date | null;
  max: Date | null;
  /** Minutes between list entries (default 30). */
  step: number;
  placeholder: string | undefined;
  /** Pattern such as `h:mm a` or `HH:mm`; defaults to the global `timeFormat`. */
  format: string | undefined;
  panelClass: string | undefined;
  disabled: boolean;
  required: boolean;
  name: string | undefined;
  allowTyping: boolean;
  showClear: boolean;
  label: string | undefined;
  inputId: string | undefined;
  readonly validity: TimeValidity;
  open(): void;
  close(): void;
  focus(): void;
}

/** `<ensue-date-time-picker>` (PRD TP-3, TP-4). `min`/`max` are exact instants. */
export interface EnsueDateTimePickerElement extends EnsueCalendarElement {
  value: Date | null;
  min: Date | null;
  max: Date | null;
  dateFilter: ((date: Date) => boolean) | null;
  step: number;
  placeholder: string | undefined;
  /** Field pattern; defaults to the global `dateTimeFormat`. */
  format: string | undefined;
  /** Time list pattern; defaults to the global `timeFormat`. */
  timeFormat: string | undefined;
  panelClass: string | undefined;
  disabled: boolean;
  required: boolean;
  name: string | undefined;
  allowTyping: boolean;
  showClear: boolean;
  label: string | undefined;
  inputId: string | undefined;
  readonly validity: DateValidity;
  open(): void;
  close(): void;
  focus(): void;
}

export type {
  CellHookContext,
  CellPopupContext,
  DateHeaderContext,
  EditorContext,
  EditorExtrasContext,
  EventHookContext,
  EventPopupContext,
  ToolbarContext,
};

/** `<ensue-scheduler>` (PRD SC-1 – SC-20). The scheduler never stores events; it emits requests. */
export interface EnsueSchedulerElement extends EnsueCalendarElement {
  /** Consumer items; mapped with `eventMapper` (or already `CalendarEvent`s). */
  events: unknown[];
  /** Maps one of your items to a `CalendarEvent` (any parameter type is accepted). */
  eventMapper: ((item: never) => CalendarEvent | null | undefined) | null;
  /** Current view; `null` → `defaultView`. Updated when the user switches views. */
  view: SchedulerView | null;
  defaultView: SchedulerView;
  views: SchedulerView[];
  /** Date shown (any day in the period); `null` → today. Updated on navigation. */
  date: Date | null;
  workDays: number[];
  showWeekend: boolean;
  showWeekNumber: boolean;
  categories: EventCategory[];
  startHour: number;
  endHour: number;
  workHours: { start: string; end: string };
  /** Week/Day: shade the time outside work hours and work days (default true). Work hours still set the first scroll. */
  highlightWorkHours: boolean;
  timeScale: { interval: number; slotCount: number };
  agendaDays: number;
  /** CSS height, default `100%` (min 480px). */
  height: string;
  readonly: boolean;
  allowDragAndDrop: boolean;
  allowResizing: boolean;
  showTooltip: boolean;
  minDate: Date | null;
  maxDate: Date | null;
  blocked: BlockedRange[];
  /** Editor date-time pattern; defaults to the global `dateTimeFormat`. */
  dateTimeFormat: string | undefined;
  toolbar: RenderHook<ToolbarContext> | null;
  event: RenderHook<EventHookContext> | null;
  cell: RenderHook<CellHookContext> | null;
  dateHeader: RenderHook<DateHeaderContext> | null;
  cellPopup: RenderHook<CellPopupContext> | null;
  /** Show the calendar icon before the date in the new-event popup (default `true`). */
  showCellPopupIcon: boolean;
  /** Replaces the date line of the new-event popup, e.g. `({ start }) => start.toDateString()`. */
  cellPopupDateText: ((context: { start: Date; end: Date; allDay: boolean; view: SchedulerView }) => string) | null;
  eventPopup: RenderHook<EventPopupContext> | null;
  editor: RenderHook<EditorContext> | null;
  editorExtras: RenderHook<EditorExtrasContext> | null;
  tooltip: RenderHook<EventPopupContext> | null;
  eventRendered: ((event: CalendarEvent, element: HTMLElement) => void) | null;
  /** Replaces the built-in delete confirmation. */
  confirmDelete: ((event: CalendarEvent) => boolean | Promise<boolean>) | null;
  navigate(direction: -1 | 1): void;
  goToDate(date: Date): void;
  changeView(view: SchedulerView): void;
}

/** Event details of `<ensue-scheduler>` (SC-10). */
export interface SchedulerEventMap {
  cellclick: { start: Date; end: Date; allDay: boolean; view: SchedulerView; element: HTMLElement };
  eventclick: { event: CalendarEvent; element: HTMLElement };
  /** New event without `id`: assign one when you persist it. */
  createrequest: { event: Omit<CalendarEvent, "id"> };
  updaterequest: { event: CalendarEvent; previous: CalendarEvent; action?: "move" | "resize" };
  deleterequest: { event: CalendarEvent };
  viewchange: { view: SchedulerView };
  datechange: { date: Date };
  rangechange: { start: Date; end: Date; view: SchedulerView };
}

/** Detail of the range picker's `change` / `input` events (RP-4). */
export interface RangeChangeDetail {
  value: DateRange | null;
  presetId: string | null;
  source: "preset" | "custom" | "input";
}

/** Detail of `change` / `input` events of the pickers. */
export interface ValueChangeDetail<T> {
  value: T;
}

/** Detail of the `close` event of the pickers. */
export interface CloseDetail {
  reason: "select" | "escape" | "outside" | "api";
}

/** Custom element tag names shipped by the core package. */
export const ELEMENT_TAGS = {
  datePicker: "ensue-date-picker",
  dateRangePicker: "ensue-date-range-picker",
  timePicker: "ensue-time-picker",
  dateTimePicker: "ensue-date-time-picker",
  scheduler: "ensue-scheduler",
} as const;

export type ElementTag = (typeof ELEMENT_TAGS)[keyof typeof ELEMENT_TAGS];

declare global {
  interface HTMLElementTagNameMap {
    "ensue-date-picker": EnsueDatePickerElement;
    "ensue-date-range-picker": EnsueDateRangePickerElement;
    "ensue-time-picker": EnsueTimePickerElement;
    "ensue-date-time-picker": EnsueDateTimePickerElement;
    "ensue-scheduler": EnsueSchedulerElement;
  }
}
