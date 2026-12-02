---
"@ensue/calendar-core": minor
"@ensue/calendar-web": minor
"@ensue/calendar-angular": minor
---

Date-range picker (TASKS Phase 4): `<ensue-date-range-picker>` with preset list and two-month custom range
(hover/keyboard preview, Apply/Cancel), exact preset times, `presetId`, `openOnFocus`, form association;
Web `DateRangePicker` with `valueFormat: "tuple"`; Angular `EnsueDateRangePickerComponent` with
ControlValueAccessor, Validator, `[(value)]`, `[(presetId)]`, `(rangeChange)`; presets re-exported from the
Angular package. CalendarGrid `preview` is now bindable.
