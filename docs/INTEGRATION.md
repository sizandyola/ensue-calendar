# Integration guide (Angular)

How to add `@ensue/calendar-angular` to an Angular app and replace Syncfusion date pickers and the Schedule.
Written for scout-web (Angular 22, NgModule, zone.js, Eager change detection, ngx-translate, `MatDialog`), but
every step applies to standalone/zoneless apps too. Component API details are in
[docs/components](components); the per-screen migration plan is [ADOPTION-scout-web.md](../ADOPTION-scout-web.md).

| Step | What |
|---|---|
| [1](#1-install) | Install the packages (tarballs until the feed release) |
| [2](#2-register-the-module-and-app-defaults) | `EnsueCalendarModule` + `provideEnsueCalendar` |
| [3](#3-translations-ngx-translate) | Labels from ngx-translate |
| [4](#4-theming) | Light/dark + brand colours |
| [5](#5-components) | Date, range, time, date-time pickers and scheduler recipes |
| [6](#6-syncfusion--ensue-cheat-sheet) | Syncfusion → Ensue cheat sheet |
| [7](#7-unit-tests) | Unit tests |
| [8](#8-troubleshooting) | Troubleshooting |

---

## 1. Install

The app installs **`@ensue/calendar-angular`** only in code, but all three packages must be listed while they are
installed from tarballs (they are not on the Azure feed yet, so npm cannot resolve the transitive
`@ensue/calendar-web` / `-core` versions on its own).

**a. Build and pack** (in `ensue-calendar`):

```bash
npm install
npm run build
node scripts/pack-ref.mjs        # → reference-apps/.packs/ensue-calendar-{core,web,angular}.tgz
```

**b. Copy** the three `.tgz` files into the app, e.g. `scout-web/vendor/ensue-calendar/`, and commit them (so CI
and teammates install the same build).

**c. `package.json`** of the app:

```jsonc
{
  "dependencies": {
    "@ensue/calendar-angular": "file:vendor/ensue-calendar/ensue-calendar-angular.tgz",
    "@ensue/calendar-core": "file:vendor/ensue-calendar/ensue-calendar-core.tgz",
    "@ensue/calendar-web": "file:vendor/ensue-calendar/ensue-calendar-web.tgz"
  },
  "overrides": {
    "@ensue/calendar-core": "$@ensue/calendar-core",
    "@ensue/calendar-web": "$@ensue/calendar-web"
  }
}
```

```bash
npm install
```

To pick up a newer build, repeat a–b and run `rm -rf node_modules/@ensue && npm install` (the version number does
not change between local builds, so npm would otherwise keep the old copy).

**Later, from the feed:** replace the three `file:` entries with `"@ensue/calendar-angular": "^1.0.0"` and remove
the `overrides` and the other two entries. Nothing else changes.

Requirements: Angular `^20 || ^21 || ^22`, browsers with the Popover API (Chrome/Edge 114+, Firefox 125+,
Safari 17+). No extra runtime dependencies and no Angular Material/CDK needed.

## 2. Register the module and app defaults

```ts
// app.module.ts (NgModule app, e.g. scout-web)
import { EnsueCalendarModule, provideEnsueCalendar } from "@ensue/calendar-angular";

@NgModule({
  imports: [EnsueCalendarModule /* in every feature module that uses a picker or the scheduler */],
  providers: [
    provideEnsueCalendar({
      locale: "en-US",
      firstDayOfWeek: 0,                      // Sunday (default) — or "locale"
      dateFormat: "MM/dd/yyyy",               // field text of date pickers
      timeFormat: "hh:mm a",
      dateTimeFormat: "MM/dd/yyyy hh:mm a",   // same as today's Schedule editor
    }),
  ],
})
export class AppModule {}
```

- `provideEnsueCalendar` goes **once**, in the root module (or `bootstrapApplication` providers). It also injects the
  stylesheet, so no entry in `angular.json` `styles` is needed. (Prefer a global file? Add
  `node_modules/@ensue/calendar-angular/styles.css` to `styles`; loading both is harmless.)
- `EnsueCalendarModule` goes into **each feature module** that uses the components (`IsCommonModule`,
  `DownloadModule`, `ScoutModule`, `ISScheduleModule`, …), replacing `DatePickerModule`, `DateRangePickerModule`,
  `ScheduleModule` and the Syncfusion view providers.
- Standalone components import the pieces directly: `imports: [EnsueDatePickerComponent, ...]`.
- No `CUSTOM_ELEMENTS_SCHEMA` is needed for the `*-ng` components.

Format patterns: `d dd M MM MMM MMMM yy yyyy h hh H HH m mm s ss a EEE EEEE` (see
[date-picker.md](components/date-picker.md)).

## 3. Translations (ngx-translate)

Every visible string is a label. Provide them as a `Signal` and they follow language switches at runtime:

```ts
import { inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { TranslateService } from "@ngx-translate/core";
import { map } from "rxjs";
import { ENSUE_CALENDAR_LABELS, type EnsueCalendarLabels } from "@ensue/calendar-angular";

const KEYS = ["CAL.TODAY", "CAL.CLEAR", "CAL.APPLY", "CAL.CANCEL", "CAL.CUSTOM_RANGE", "CAL.LAST_HOURS_ONE", "CAL.LAST_HOURS"];

export const calendarLabelsProvider = {
  provide: ENSUE_CALENDAR_LABELS,
  useFactory: () => {
    const t = inject(TranslateService);
    return toSignal(
      t.stream(KEYS).pipe(
        map((m): EnsueCalendarLabels => ({
          today: m["CAL.TODAY"],
          clear: m["CAL.CLEAR"],
          apply: m["CAL.APPLY"],
          cancel: m["CAL.CANCEL"],
          customRange: m["CAL.CUSTOM_RANGE"],
          // plural labels: {n} is the count
          presets: { lastHours: { one: m["CAL.LAST_HOURS_ONE"], other: m["CAL.LAST_HOURS"] } }, // "Last {n} Hours"
        })),
      ),
      { initialValue: {} },
    );
  },
};

// root module: providers: [provideEnsueCalendar({ ... }), calendarLabelsProvider]
```

- Labels you do not provide keep their English default, so start with the ones you see and add more over time.
  The full list (with defaults) is `CalendarLabels` in `@ensue/calendar-core` (`src/lib/config/labels.ts`).
- Month and weekday names come from `Intl` for `locale`.
- One component needs different text? Use its `[labels]` input; it is merged over the app labels.
- scout-web is English-only today: you can skip this step and add it when a second language arrives.

## 4. Theming

Components follow the OS setting by default (`theme="auto"`). scout-web switches with `html.theme-light` /
`html.theme-dark`, so map the tokens under those classes — one SCSS file, imported once in `styles.scss`:

```scss
// src/scss/vendors/_ensue-calendar.scss
// Map scout-web colours to Ensue Calendar tokens. Selectors beat the built-in auto/dark rules.
html.theme-light .ec-root {
  --ec-color-accent: #{$primary};            // TODO: themify light primary
  --ec-color-accent-hover: #{darken($primary, 8%)};
  --ec-color-accent-soft: #{rgba($primary, 0.12)};
  --ec-color-today: #{$primary};
  --ec-color-focus: #{$primary};
  --ec-font-family: inherit;                 // use the app font
}

html.theme-dark .ec-root {
  color-scheme: dark;
  --ec-color-surface: #1e1e1e;               // TODO: themify dark background
  --ec-color-surface-raised: #262626;        // popups, editor
  --ec-color-surface-sunken: #141414;        // headers, weekends
  --ec-color-text: #e6edf3;
  --ec-color-text-muted: #9198a1;
  --ec-color-text-disabled: #6e7681;
  --ec-color-border: #3d444d;
  --ec-color-border-strong: #656c76;
  --ec-color-hover: #2f2f2f;
  --ec-color-accent: #4493f8;                // TODO: themify dark primary
  --ec-color-accent-hover: #6cb6ff;
  --ec-color-on-accent: #0d1117;
  --ec-color-accent-soft: #1b2b44;
  --ec-color-on-accent-soft: #cae8ff;
  --ec-color-today: #4493f8;
  --ec-color-danger: #f85149;
  --ec-color-on-danger: #0d1117;
  --ec-color-focus: #4493f8;
  --ec-color-backdrop: rgb(0 0 0 / 0.6);
  --ec-shadow-popup: 0 8px 24px rgb(0 0 0 / 0.6), 0 0 0 1px #3d444d;
  --ec-font-family: inherit;
}
```

- In dark mode set **every colour token** (the list above), otherwise light defaults show through. Keep text
  colours at ≥ 4.5:1 contrast with their surfaces.
- Popups, the editor and the delete confirmation stay inside `.ec-root` in the DOM, so these rules style them too.
- Other tokens: `--ec-radius`, `--ec-space-1…4`, `--ec-cell-size`, `--ec-font-size(-small/-large)`. The playground's
  *Design tokens* page shows them all live (`npm run dev` in ensue-calendar).
- Sass helper, if you prefer: `@use "@ensue/calendar-core/theme.scss" as ec;` then
  `html.theme-light .ec-root { @include ec.ec-theme((color-accent: $primary, radius: 4px)); }`.
- Per instance: `[theme]="'dark'"`, or `panelClass` to add a class to a picker popup.
- Global app CSS (element selectors, `letter-spacing`, `text-transform`, …) does not leak into the components.
  If an app rule still targets `.ec-*`, it is a bug in the app rule — remove it rather than fighting it.

Category / event colours of the scheduler are set per category (`{ id, label, color }`) or per event (`color`);
text on the event picks black or white automatically for contrast.

## 5. Components

All values are **local `Date` objects** (no time-zone conversion). Keep converting to/from the API format at the
service boundary, exactly as with Syncfusion. Setting a value from code never fires the change outputs; only user
actions do.

### Date picker — `<ensue-date-picker-ng>`

```html
<!-- reactive form (Download, GDU, Soil Moisture, Irrigation Profile) -->
<form [formGroup]="form">
  <ensue-date-picker-ng formControlName="startDate" placeholder="Start date" [max]="form.value.endDate" [showClear]="true" />
  <ensue-date-picker-ng formControlName="endDate" placeholder="End date" [min]="form.value.startDate" [showClear]="true" />
</form>
@if (form.controls.endDate.hasError("ensueDateMin")) { <span>End date must be after start date</span> }
```

- Typing is **off** by default (like `allowEdit=false`); `[allowTyping]="true"` turns it on.
- Validation errors: `required`, `ensueDateParse`, `ensueDateMin`, `ensueDateMax`, `ensueDateFilter`.
- Works inside `MatDialog`: the popup opens in the browser top layer, so `cssClass="datepicker-with-position-fixed"`
  and similar overflow/z-index workarounds can be deleted.
- Without forms: `[(value)]="date"` and `(dateChange)="save($event)"`.

### Date-range picker — `<ensue-date-range-picker-ng>` (scout chart, advanced compare)

```ts
import { lastHours, today, yesterday, lastDays, thisMonth, lastMonth, lastMonths } from "@ensue/calendar-angular";

readonly presets = [
  lastHours(1), lastHours(3), lastHours(6), lastHours(12), lastHours(24), lastHours(48),
  today(), yesterday(), lastDays(7), thisMonth(), lastMonth(), lastMonths(3),
];
range: { start: Date; end: Date } | null = null;
presetId: string | null = null;
```

```html
<ensue-date-range-picker-ng
  [presets]="presets" [openOnFocus]="true"
  [(value)]="range" [(presetId)]="presetId"
  (rangeChange)="onRange($event)" />
```

```ts
onRange({ value, presetId }: EnsueRangeChange) {
  // value.start / value.end are final: presets keep their exact time ("Last 24 Hours" = now − 24 h … now),
  // custom ranges cover whole days. No getSelectedDate() post-processing.
  this.router.navigate([], { queryParams: { whenFrom: toApi(value!.start), whenTo: toApi(value!.end), preset: presetId } });
}
```

- **Restoring from the URL / back button:** set `range` from `whenFrom`/`whenTo` and `presetId` from the query
  (e.g. `"last-24-hours"`); the field shows the preset label and the popup opens on the preset list.
  Preset ids: `last-{n}-hours`, `today`, `yesterday`, `last-{n}-days`, `this-month`, `last-month`,
  `last-{n}-months` (override with `lastHours(24, { id: "24h" })`).
- A preset is evaluated when chosen. To refresh "now" later (e.g. a reload button), re-run it:
  `preset.range(new Date())`.
- Reactive forms: `formControlName="period"`; `valueFormat="tuple"` gives `[start, end]` instead of `{ start, end }`.
- `[withTime]="true"` adds start/end time selects to custom ranges.

### Time and date-time pickers

```html
<ensue-time-picker-ng formControlName="at" [step]="15" format="hh:mm a" />
<ensue-date-time-picker-ng formControlName="when" format="MM/dd/yyyy hh:mm a" [step]="30" />
```

The date-time picker replaces imperative `new DateTimePicker(...)` code (e.g. in the Schedule editor). Its
`min`/`max` are exact instants; the time picker's compare the time of day.

### Scheduler — `<ensue-scheduler-ng>` (Schedule page)

The scheduler **never stores events**. It renders `events` and emits requests; the app calls the API and passes
the new list back. This replaces `actionBegin`/`actionComplete` and the `ej2_instances` patches.

```ts
readonly occasions = signal<OccasionModel[]>([]);
readonly toEvent = (o: OccasionModel): CalendarEvent<OccasionModel> => ({
  id: o.id,
  title: o.name,
  start: new Date(o.whenBegin),           // API → local Date (keep today's conversion)
  end: new Date(o.whenEnd),
  allDay: o.allDay,
  data: o,                                 // original item, available in templates
});

load({ start, end }: { start: Date; end: Date }) {
  this.occasionService.list(start, end).subscribe((list) => this.occasions.set(list));
}
create({ event }: { event: Omit<CalendarEvent, "id"> }) {
  this.occasionService.create(fromEvent(event)).subscribe(() => this.reload());
}
update({ event }: { event: CalendarEvent }) { /* PUT, then reload */ }
remove({ event }: { event: CalendarEvent }) { /* DELETE, then reload */ }
```

```html
<div style="height: calc(100vh - 160px)">
  <ensue-scheduler-ng
    [events]="occasions()" [eventMapper]="toEvent"
    defaultView="month" [views]="['day', 'week', 'month', 'agenda']"
    dateTimeFormat="MM/dd/yyyy hh:mm a"
    (rangeChange)="load($event)"
    (createRequest)="create($event)" (updateRequest)="update($event)" (deleteRequest)="remove($event)">

    <!-- quick popup of an event (image thumbnail) -->
    <ng-template ensueEventPopup let-event let-edit="edit" let-delete="delete" let-close="close">
      <img [src]="event.data.imageUrl" alt="" width="64" height="64" />
      <strong>{{ event.title }}</strong>
      <button type="button" (click)="edit()">Edit</button>
      <button type="button" (click)="delete()">Delete</button>
    </ng-template>

    <!-- extra fields in the built-in editor (file upload) -->
    <ng-template ensueEditorExtras let-draft let-update="update">
      <nico-file-upload (uploaded)="update({ data: { ...draft.data, imageUrl: $event } })" />
    </ng-template>
  </ensue-scheduler-ng>
</div>
```

- `rangeChange` fires on load and after every navigation: fetch only the visible range.
- `updateRequest` also carries `previous` and `action: "move" | "resize"` for drag/resize. Turn those off with
  `[allowDragAndDrop]="false"` / `[allowResizing]="false"` to match today's behaviour.
- Events ending exactly at midnight are handled (no "+1 second" hack); `end` is exclusive.
- Replace the whole editor with `ensueEditor` (`let-event let-save="save" let-cancel="cancel"`) if the built-in one
  plus extras is not enough. Other templates: `ensueToolbar`, `ensueCellPopup`, `ensueEventTemplate`,
  `ensueCellTemplate`, `ensueDateHeader`, `ensueTooltip` — see [scheduler.md](components/scheduler.md).
- The scheduler fills its container (`height="100%"`, min 480 px) — give the parent a height, or set `height="700px"`.

## 6. Syncfusion → Ensue cheat sheet

| Syncfusion | Ensue |
|---|---|
| `DatePickerModule`, `DateRangePickerModule`, `ScheduleModule` + view providers | `EnsueCalendarModule` |
| `<ejs-datepicker>` | `<ensue-date-picker-ng>` |
| `allowEdit` | `allowTyping` (default `false`) |
| `showClearButton` | `showClear` |
| `enabled="false"` | `disabled` or `control.disable()` |
| `cssClass` | `panelClass` (popup) / normal `class` (field) |
| `(change)="x($event.value)"` | `(dateChange)="x($event)"` or the form control |
| `<ejs-daterangepicker>` + `<e-presets>` | `<ensue-date-range-picker-ng [presets]>` with preset factories |
| `startDate` / `endDate` | `[(value)]` = `{ start, end }` (+ `[(presetId)]`) |
| `(focus)="picker.show()"` | `[openOnFocus]="true"` |
| `IsUtilities.getSelectedDate`, `getEJSDateFilterOptions` | delete — values are already exact |
| `new DateTimePicker({...}).appendTo(el)` | `<ensue-date-time-picker-ng>` |
| `<ejs-schedule>` `eventSettings.dataSource` + `fields` | `[events]` + `[eventMapper]` |
| `selectedDate`, `currentView` | `[(date)]`, `[(view)]` / `defaultView` |
| `actionBegin` / `actionComplete` (`eventCreate/Change/Remove`) | `(createRequest)`, `(updateRequest)`, `(deleteRequest)` |
| `quickInfoTemplates` header/content/footer | `ensueEventPopup` / `ensueCellPopup` |
| `editorTemplate` | `ensueEditorExtras` (add fields) or `ensueEditor` (replace) |
| `popupOpen` + `args.cancel = true` | `(eventClick)` / `(cellClick)` + `$event.preventDefault()` (or replace the popup with a template) |
| `eventRendered` | `[eventRendered]="(event, el) => …"` |
| `.e-*` CSS overrides, `_syncfusion*.scss` | `--ec-*` tokens (section 4); delete the old rules |

## 7. Unit tests

Import the module in the `TestBed`; the components render real DOM in jsdom/Karma, no mocks needed:

```ts
await TestBed.configureTestingModule({
  imports: [EnsueCalendarModule, ReactiveFormsModule],
  declarations: [DownloadComponent],
  providers: [provideEnsueCalendar()],
}).compileComponents();
```

- Set values through the form control / inputs and assert on the control; simulate the user by clicking
  `.ec-field` and a `[role=gridcell]` button, or call the component's `open()`.
- jsdom has no Popover API: popups fall back to a fixed-position layer (`--ec-z-popup`), so tests still work.

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| `'ensue-date-picker-ng' is not a known element` | Add `EnsueCalendarModule` to that feature module's `imports`. |
| Components unstyled | `provideEnsueCalendar()` missing in the root providers (or add `styles.css` to `angular.json`). |
| Picker light in dark mode (or the reverse) | Dark token block missing/incomplete (section 4), or the app sets `[theme]`. |
| Old version still used after a new pack | `rm -rf node_modules/@ensue && npm install`. |
| `npm install` tries the feed for `@ensue/calendar-web` | All three `file:` deps and the `overrides` block are needed (section 1). |
| Popup hidden behind a dialog/overlay | Should not happen (top layer); check for an old `position-fixed`/z-index workaround still applied. |
| Dates off by hours | Values are local `Date`s; convert UTC API strings at the service boundary. |

Found a bug or a missing option? Add it to `TASKS.md` in ensue-calendar (Phase 7) rather than working around it
in the app.
