---
"@ensue/calendar-core": minor
---

Scheduler, for scout-web:

- Timed events over several days: bars show start time | title + location (centred; the location gives way first) |
  end time.
- New-event popup like Syncfusion's: bordered title field, calendar icon + date line ("March 9, 2026 (All day)",
  "March 9, 2026 (1:00 PM - 2:30 PM)"), close button. New options `showCellPopupIcon` and `cellPopupDateText`;
  `dateText` in the `cellPopup` context.
- Editor: start, the all-day toggle, then the end for timed events only; all-day events keep their length in days.
- A disabled primary button keeps white text and fades (was grey text on the accent fill).
- One text-field style (`.ec-input`, the editor's) for the editor and the new-event popup; full-width start/end
  pickers in the editor.
- Toolbar title like Syncfusion's: "December 13 - 19, 2026", "December 14, 2026" (Day view).
- Week/Day: fixed 80px time column (`--ec-timegrid-gutter-width`).
- Agenda: per-day times of events over several days, e.g. "1:00 AM - 12:00 AM (Day 1/3)", "All day (Day 2/3)"
  (new label `dayOfSpan`).
- Agenda spacing and alignment like Syncfusion ("Title, location", date at the start of its column).
- Headings inside the calendar keep its font (hosts often give h1-h6 a heading font).
- Week/Day header and all-day rows reserve the body's scrollbar space, so columns line up.
- New option `highlightWorkHours` (default `true`): `false` turns off the shading outside work hours.
