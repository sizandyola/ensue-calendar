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
