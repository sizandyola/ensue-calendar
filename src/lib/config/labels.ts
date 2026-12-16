/**
 * Every visible string (PRD SH-1). English defaults; override globally with `setCalendarDefaults({ labels })`
 * or per instance with the `labels` property. Month and weekday names come from `Intl` for the active locale
 * unless `monthNames` / `weekdayNames` are given.
 */

/** A string with `{name}` placeholders, or plural forms chosen with `Intl.PluralRules` on `{n}`. */
export type Label = string | PluralLabel;
export interface PluralLabel {
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  zero?: string;
  other: string;
}

export interface PresetLabels {
  lastHours: Label;
  today: Label;
  yesterday: Label;
  lastDays: Label;
  thisMonth: Label;
  lastMonth: Label;
  lastMonths: Label;
}

export interface CalendarLabels {
  // actions
  today: Label;
  clear: Label;
  apply: Label;
  cancel: Label;
  close: Label;
  save: Label;
  edit: Label;
  delete: Label;
  moreDetails: Label;
  customRange: Label;
  presetList: Label;
  rangeSeparator: Label;
  startTime: Label;
  endTime: Label;
  endOfDay: Label;
  // range picker header
  startDate: Label;
  endDate: Label;
  rangeDays: Label;
  // field placeholders
  selectDate: Label;
  selectRange: Label;
  selectTime: Label;
  selectDateTime: Label;
  // navigation (ARIA)
  previousMonth: Label;
  nextMonth: Label;
  previousYear: Label;
  nextYear: Label;
  previousDecade: Label;
  nextDecade: Label;
  chooseMonthAndYear: Label;
  chooseYear: Label;
  previousPeriod: Label;
  nextPeriod: Label;
  calendar: Label;
  openCalendar: Label;
  openTimeList: Label;
  // scheduler
  viewDay: Label;
  viewWeek: Label;
  viewWorkWeek: Label;
  viewMonth: Label;
  viewAgenda: Label;
  allDay: Label;
  moreEvents: Label;
  /** Agenda: which day of an event over several days, e.g. "Day 2/3". */
  dayOfSpan: Label;
  noEvents: Label;
  newEvent: Label;
  title: Label;
  location: Label;
  description: Label;
  start: Label;
  end: Label;
  weekNumber: Label;
  views: Label;
  dayView: Label;
  currentTime: Label;
  eventList: Label;
  deleteConfirm: Label;
  editEvent: Label;
  eventDetails: Label;
  confirmDelete: Label;
  endBeforeStart: Label;
  addTitle: Label;
  // validation
  required: Label;
  invalidDate: Label;
  dateNotAllowed: Label;
  invalidTime: Label;
  timeTooEarly: Label;
  timeTooLate: Label;
  dateTooEarly: Label;
  dateTooLate: Label;
  // presets (RP-9)
  presets: PresetLabels;
  // names (optional overrides of Intl)
  monthNames?: string[];
  monthNamesShort?: string[];
  weekdayNames?: string[];
  weekdayNamesShort?: string[];
}

export const DEFAULT_LABELS: CalendarLabels = {
  today: "Today",
  clear: "Clear",
  apply: "Apply",
  cancel: "Cancel",
  close: "Close",
  save: "Save",
  edit: "Edit",
  delete: "Delete",
  moreDetails: "More details",
  customRange: "Custom range",
  presetList: "Quick ranges",
  rangeSeparator: " – ",
  startTime: "Start time",
  endTime: "End time",
  endOfDay: "End of day",
  startDate: "Start date",
  endDate: "End date",
  rangeDays: { one: "{n} day", other: "{n} days" },
  selectDate: "Select a date",
  selectRange: "Select a date range",
  selectTime: "Select a time",
  selectDateTime: "Select date and time",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  previousYear: "Previous year",
  nextYear: "Next year",
  previousDecade: "Previous decade",
  nextDecade: "Next decade",
  chooseMonthAndYear: "Choose month and year",
  chooseYear: "Choose year",
  previousPeriod: "Previous",
  nextPeriod: "Next",
  calendar: "Calendar",
  openCalendar: "Open calendar",
  openTimeList: "Open time list",
  viewDay: "Day",
  viewWeek: "Week",
  viewWorkWeek: "Work Week",
  viewMonth: "Month",
  viewAgenda: "Agenda",
  allDay: "All day",
  moreEvents: { one: "+{n} more", other: "+{n} more" },
  dayOfSpan: "Day {n}/{total}",
  noEvents: "No events",
  newEvent: "New event",
  title: "Title",
  location: "Location",
  description: "Description",
  start: "Start",
  end: "End",
  weekNumber: "Week {n}",
  views: "Views",
  dayView: "Show day",
  currentTime: "Current time",
  eventList: "Events on {date}",
  deleteConfirm: "Delete this event?",
  editEvent: "Edit event",
  eventDetails: "Event details",
  confirmDelete: "Delete event",
  endBeforeStart: "End must be after start",
  addTitle: "Add title",
  required: "This field is required",
  invalidDate: "Enter a valid date",
  dateNotAllowed: "This date is not available",
  invalidTime: "Enter a valid time",
  timeTooEarly: "Time is before {min}",
  timeTooLate: "Time is after {max}",
  dateTooEarly: "Date is before {min}",
  dateTooLate: "Date is after {max}",
  presets: {
    lastHours: { one: "Last Hour", other: "Last {n} Hours" },
    today: "Today",
    yesterday: "Yesterday",
    lastDays: { one: "Last Day", other: "Last {n} Days" },
    thisMonth: "This Month",
    lastMonth: "Last Month",
    lastMonths: { one: "Last Month", other: "Last {n} Months" },
  },
};

const pluralRules = new Map<string, Intl.PluralRules>();

/**
 * Resolve a label: picks the plural form for `params.n` and fills `{name}` placeholders.
 * Unknown placeholders are left as-is so missing params are visible during development.
 */
export function formatLabel(label: Label, params: Record<string, string | number> = {}, locale = "en-US"): string {
  let text: string;
  if (typeof label === "string") {
    text = label;
  } else {
    const n = Number(params.n ?? 0);
    let rules = pluralRules.get(locale);
    if (!rules) {
      rules = new Intl.PluralRules(locale);
      pluralRules.set(locale, rules);
    }
    const form = n === 0 && label.zero !== undefined ? "zero" : rules.select(n);
    text = label[form as keyof PluralLabel] ?? label.other;
  }
  return text.replace(/\{(\w+)\}/g, (m, key: string) => (key in params ? String(params[key]) : m));
}
