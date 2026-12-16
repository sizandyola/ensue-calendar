# Scheduler

An event calendar with **Day, Week, Work Week, Month and Agenda** views, quick popups, an editor dialog, drag &
drop, resize, tooltips and render hooks for every part — the everyday feature set of the Syncfusion Schedule
(parity map: PRD §5.4.1). Requirements: PRD SC-1 – SC-20, WR-1, WR-2, WR-4, WR-5.

**The scheduler never stores events.** It renders `events` and emits *requests* (`createrequest`,
`updaterequest`, `deleterequest`); your app persists them and passes the updated list back.

| Package | Use |
|---|---|
| `@ensue/calendar-core` | `<ensue-scheduler>` (`/scheduler`) |
| `@ensue/calendar-web` | `new Scheduler({ target, … })` |
| `@ensue/calendar-angular` | `<ensue-scheduler-ng>` + `ng-template` directives |

## Quick start (custom element)

```html
<ensue-scheduler id="cal" default-view="month" height="700px"></ensue-scheduler>
<script type="module">
  import "@ensue/calendar-core/scheduler";
  import "@ensue/calendar-core/style.css";

  const cal = document.getElementById("cal");
  let occasions = await api.list();
  cal.eventMapper = (o) => ({ id: o.id, title: o.name, start: o.from, end: o.to, location: o.place, data: o });
  cal.events = occasions;

  cal.addEventListener("createrequest", async (e) => (cal.events = occasions = await api.create(e.detail.event)));
  cal.addEventListener("updaterequest", async (e) => (cal.events = occasions = await api.update(e.detail.event)));
  cal.addEventListener("deleterequest", async (e) => (cal.events = occasions = await api.remove(e.detail.event)));
  cal.addEventListener("rangechange", (e) => console.log("load", e.detail.start, e.detail.end)); // lazy loading
</script>
```

## Event model

```ts
interface CalendarEvent<T = unknown> {
  id: string | number;
  title: string;
  start: Date;
  end: Date;            // exclusive; all-day: inclusive last day or the following midnight
  allDay?: boolean;
  location?: string;
  description?: string;
  color?: string;       // overrides the category colour
  categoryId?: string | number;
  isReadonly?: boolean; // no edit / delete / drag for this event
  data?: T;             // your original item
}
```

**Bars of timed events over several days** (Month, all-day row) show the start time, the title and location in the
middle, and the end time — the start only on the segment where the event starts, the end only where it ends. The
title keeps its width; the location is cut with an ellipsis first.

**Toolbar title:** `December 2026`, `December 13 - 19, 2026`, `December 14, 2026` (Day). **Week/Day** time column:
fixed width, `--ec-timegrid-gutter-width` (80px). **Agenda:** an event over several days shows each day's part, e.g.
`1:00 AM - 12:00 AM (Day 1/3)`, `All day (Day 2/3)`, `12:00 AM - 2:00 AM (Day 3/3)` (label `dayOfSpan`).

**New-event popup:** a title field (`.ec-input`, the editor's style), the (optional) calendar icon and a date line — `March 9, 2026 (All day)`,
`March 9, 2026 - March 11, 2026 (All day)` or `March 9, 2026 (1:00 PM - 2:30 PM)` — then More details / Save, and a
close button top-right. **Editor:** title, start, the all-day toggle, then the end for timed events only; an all-day
event has a start day and keeps its length in days.

Timed events crossing midnight are split across day columns; timed events longer than 24 h and all-day events go
to the all-day row. A timed event from midnight to the next midnight stays timed (SC-11), also on DST days.

## Properties

| Property | Attribute | Default | Notes |
|---|---|---|---|
| `events`, `eventMapper` | — | `[]`, `null` | Your items and `(item) => CalendarEvent`. |
| `view` | `view` | `null` → `defaultView` | `day` · `week` · `workWeek` · `month` · `agenda`; updated on user switch. |
| `defaultView` | `default-view` | `week` | |
| `views` | `views` | all five | `"day week month"` or a JSON array; restricts the switcher. |
| `date` | `date` | today | Any day of the period; updated on navigation. |
| `firstDayOfWeek` | `first-day-of-week` | global (Sunday) | |
| `workDays` | `work-days` | `1,2,3,4,5` | Work Week view and work-hours shading. |
| `showWeekend` | `show-weekend` | `true` | Hide Sat/Sun columns in Week and Month. |
| `showWeekNumber` | `show-week-number` | `false` | ISO week numbers in Month and Week. |
| `categories` | `categories` (JSON) | `[]` | `{ id, label, color }`. |
| `startHour`, `endHour` | `start-hour`, `end-hour` | `0`, `24` | Visible hours in Day/Week. |
| `workHours` | `work-hours` (JSON) | `{"start":"09:00","end":"18:00"}` | Shaded business hours; the grid scrolls to the start. |
| `highlightWorkHours` | `highlight-work-hours` | `true` | Shade the time outside work hours and work days in Week/Day; `false` keeps every slot plain (the grid still scrolls to the work start). |
| `timeScale` | `time-scale` (JSON) | `{"interval":60,"slotCount":2}` | Minutes per labelled row and slots per row. |
| `agendaDays` | `agenda-days` | `7` | |
| `height` | `height` | `100%` | Fill the container (min 480 px) or a fixed CSS height. |
| `readonly` | `readonly` | `false` | No create/edit/delete/drag; event popup shows details only. |
| `allowDragAndDrop`, `allowResizing` | `allow-drag-and-drop`, `allow-resizing` | `true` | |
| `showTooltip` | `show-tooltip` | `false` | Tooltip on hover and keyboard focus. |
| `minDate`, `maxDate` | `min-date`, `max-date` | `null` | Navigation bounds; nothing can be created or dropped outside. |
| `blocked` | `blocked` (JSON) | `[]` | `{ start, end, label? }`: shaded, rejects create and drop. |
| `dateTimeFormat` | `date-time-format` | global `dateTimeFormat` | Editor pickers, e.g. `MM/dd/yyyy hh:mm a`. |
| `confirmDelete` | — | built-in dialog | `(event) => boolean \| Promise<boolean>` replaces the confirmation. |
| `showCellPopupIcon` | `show-cell-popup-icon` | `true` | Calendar icon before the date in the new-event popup. |
| `cellPopupDateText` | — | built-in | `({ start, end, allDay, view }) => string` replaces the new-event popup's date line. |
| `eventRendered` | — | — | `(event, element) => void` to add classes/attributes. |
| `theme`, `locale`, `labels` | same | | As for every element. |

Methods: `navigate(-1 | 1)`, `goToDate(date)`, `changeView(view)`.

## Events (SC-10)

| Event | `detail` | Notes |
|---|---|---|
| `cellclick` | `{ start, end, allDay, view, element }` | Cancelable: `preventDefault()` suppresses the new-event popup. |
| `eventclick` | `{ event, element }` | Cancelable: suppresses the event popup. |
| `createrequest` | `{ event }` (no `id`) | From the quick popup, the editor or drag-select. |
| `updaterequest` | `{ event, previous, action? }` | `action`: `move` / `resize` for drag and keyboard edits. |
| `deleterequest` | `{ event }` | After confirmation. |
| `viewchange` / `datechange` | `{ view }` / `{ date }` | User navigation only. |
| `rangechange` | `{ start, end, view }` | Initially and after every navigation (lazy loading). |

## Render hooks (SC-2, SC-7, SC-8, SC-17, SC-18)

Every hook is `(context, container) => void | cleanup`: fill `container` with any DOM (framework wrappers do
this for you). Hooks re-run when their context changes.

| Hook | Replaces | Context |
|---|---|---|
| `toolbar` | the toolbar | `{ view, date, title, views, previous(), next(), today(), setView(v), setDate(d) }` |
| `cellPopup` | new-event quick popup | `{ start, end, allDay, view, dateText, save(title), openEditor(title?), close() }` |
| `eventPopup` | event quick popup (panel without padding, for a full-bleed header) | `{ event, timeText, readonly, edit(), delete(), close() }` — `timeText` includes the date for same-day events |
| `editor` | the whole editor | `{ event, isNew, save(event), delete(), cancel() }` |
| `editorExtras` | — (adds fields to the editor) | `{ event, isNew, update(patch) }` |
| `event` | event content | `{ event, view, timeText, start, end }` |
| `cell` | month cell / time slot content | `{ view, start, end, allDay, isWorkHour }` (keep it non-interactive) |
| `dateHeader` | day headers | `{ view, date }` |
| `tooltip` | tooltip content | same as `eventPopup` |

## Interaction

- **Mouse:** click a cell or slot to create; drag across slots/days to create a longer event; drag an event to move
  it; drag its bottom edge (Day/Week) or right edge (multi-day bars in Month) to resize. Esc cancels a drag.
- **Touch:** tap to create or open; drag events to move. (Drag-select is mouse/pen only, so touch scrolls.)
- **Keyboard (A11Y-2):**

| Where | Keys |
|---|---|
| Toolbar | Tab through Previous, Next, title (opens a date navigator: its month title drills up to year → decade, picking drills back down), Today, views |
| Month grid | one tab stop; ← → ±1 day, ↑ ↓ ±1 week, Home/End start/end of week, Enter/Space new event |
| Day/Week grid | one tab stop at the start of work hours; ↑ ↓ ±1 slot, ← → ±1 day, Home/End first/last slot, Enter/Space new event |
| Event | Tab to it, Enter opens the popup (Edit / Delete / Close); **Alt+↑/↓** move by one slot (Month: one week), **Alt+←/→** move by one day, **Alt+Shift+↑/↓** resize by one slot (Month/all-day: **Alt+Shift+←/→** by one day) |
| Popups / editor | Tab stays inside; Esc closes and returns focus |

Screen readers: the month is an ARIA grid labelled by its month; slots and events are named by date, time,
title and location; the toolbar title is a polite live region; popups are labelled dialogs and the delete
confirmation an alert dialog. The walkthrough above is checked by `tests/unit/scheduler-a11y.test.ts` and axe in
`tests/e2e/scheduler.spec.ts`.

## Web class

```ts
import { Scheduler } from "@ensue/calendar-web";

const scheduler = new Scheduler({
  target: "#calendar",
  events: occasions,
  eventMapper: (o) => ({ id: o.id, title: o.name, start: o.from, end: o.to, data: o }),
  defaultView: "month",
  eventPopup: (ctx, el) => { el.textContent = ctx.event.title; },
  onCreateRequest: async ({ event }) => scheduler.setEvents(await api.create(event)),
  onUpdateRequest: async ({ event }) => scheduler.setEvents(await api.update(event)),
  onDeleteRequest: async ({ event }) => scheduler.setEvents(await api.remove(event)),
});
scheduler.navigate(1); scheduler.changeView("week"); scheduler.goToDate(new Date()); scheduler.destroy();
```

## Angular

```html
<ensue-scheduler-ng
  [events]="occasions()" [eventMapper]="toEvent" [(view)]="view" [(date)]="date" defaultView="month"
  (createRequest)="create($event.event)" (updateRequest)="update($event.event)" (deleteRequest)="remove($event.event)"
  (rangeChange)="load($event)">
  <ng-template ensueEventPopup let-event let-edit="edit" let-close="close">
    <img [src]="event.data.image" alt="" /> {{ event.title }}
    <button (click)="edit()">Edit</button> <button (click)="close()">Close</button>
  </ng-template>
  <ng-template ensueEditorExtras let-draft let-update="update">
    <app-file-upload (uploaded)="update({ data: { ...draft.data, files: $event } })" />
  </ng-template>
</ensue-scheduler-ng>
```

Directives (all standalone, also in `EnsueCalendarModule`): `ensueToolbar`, `ensueCellPopup`, `ensueEventPopup`,
`ensueEditor`, `ensueEditorExtras`, `ensueEventTemplate`, `ensueCellTemplate`, `ensueDateHeader`, `ensueTooltip`.
`$implicit` is the event (popups, editor, extras, event template, tooltip), the date (date header) or the whole
context (toolbar, cell popup, cell template). Templates are change-detected with your app — zone.js or zoneless.

## Performance (PF-2)

Only the visible range is rendered, and Month hides rows that do not fit behind "+N more". With 500 events:
Month ≈ 45 ms and Week ≈ 97 ms to render in headless Chromium (`tests/e2e/scheduler.spec.ts`); the pure layout
engine takes < 100 ms even in jsdom.

## Theming

Events use `--ec-event-color` (event colour → category colour → `--ec-color-accent`). Structure classes:
`.ec-scheduler`, `.ec-scheduler-toolbar`, `.ec-month*`, `.ec-timegrid*`, `.ec-agenda*`, `.ec-event`,
`.ec-quick-popup`, `.ec-editor`, `.ec-blocked`, `.ec-now`.
