---
"@ensue/calendar-core": minor
---

scout-web UI parity with the Syncfusion components it replaced:

- Date-time picker: separate calendar and clock toggles (calendar with year/decade drill-up and Today, keeps the time
  of day; clock opens the time list) instead of one combined popup.
- Date-range picker: presets on the end side, scrolling within the calendars' height, Cancel / Apply below both; the
  two months are independent (own arrows, own year/decade drill-up); the calendars show even when a preset is active.
- Scheduler: event popup with a coloured header (edit / delete / close icon buttons, title) and dated time text;
  toolbar title at body size, medium weight; Day/Week events keep their line height, so short events show the title.
- Scheduler layout like Syncfusion: toolbar with flat upper-case Today | view buttons on the end side and a solid
  caret after the title; Month with full weekday names, day numbers at the start of each cell and "Mar 1" on the 1st;
  Day/Week headers at the start of the column, hour labels below their lines and the current time in the gutter;
  Agenda with a narrow day-number column and events with a coloured start bar.
- Icons set `fill: none` / `stroke: currentColor` in CSS, so a host `svg { fill: currentColor }` cannot fill them.
