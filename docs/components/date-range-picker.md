# Date-range picker

A field that opens a popup with an optional **preset list** and a **two-month custom range** (hover and keyboard
preview, Apply/Cancel). Presets are evaluated when chosen and keep exact times — "Last 24 Hours" is
`now − 24 h … now` to the millisecond. Custom ranges cover whole days (start of the first day … end of the last).
Requirements: PRD RP-1 – RP-10, WR-1 – WR-4. With `with-time`, custom ranges also get start/end time selects (RP-8).

| Package | Use |
|---|---|
| `@ensue/calendar-core` | `<ensue-date-range-picker>` custom element |
| `@ensue/calendar-web` | `new DateRangePicker({ target, … })` |
| `@ensue/calendar-angular` | `<ensue-date-range-picker-ng>` with forms support |

## Presets

```ts
import { lastHours, today, yesterday, lastDays, thisMonth, lastMonth, lastMonths, definePreset } from "@ensue/calendar-core/presets";
// also from "@ensue/calendar-web/presets" and "@ensue/calendar-angular"
```

| Factory | Range (at the moment it is chosen) | Default label |
|---|---|---|
| `lastHours(n)` | now − n hours … now | Last Hour / Last {n} Hours |
| `today()` | start of today … now | Today |
| `yesterday()` | start … end of yesterday | Yesterday |
| `lastDays(n)` | same time n days ago … now | Last Day / Last {n} Days |
| `thisMonth()` | start of this month … now | This Month |
| `lastMonth()` | start … end of the previous month | Last Month |
| `lastMonths(n)` | same day/time n months ago … now | Last Month / Last {n} Months |
| `definePreset({ id, label, range })` | your function `(now) => ({ start, end })` | your label |

Every factory takes `{ id?, label? }`. Labels come from `labels.presets` (plural-aware) at the moment they are
shown, so they follow `setCalendarDefaults()` / `provideEnsueCalendar()` language changes.

## Custom element

```html
<ensue-date-range-picker id="range" open-on-focus show-clear></ensue-date-range-picker>
<script type="module">
  import "@ensue/calendar-core/date-range-picker";
  import { lastHours, today, lastDays } from "@ensue/calendar-core/presets";
  const el = document.getElementById("range");
  el.presets = [lastHours(24), today(), lastDays(7)];
  el.addEventListener("change", (e) => {
    const { value, presetId, source } = e.detail; // value: { start, end } | null
  });
</script>
```

### Properties and attributes

| Property | Attribute | Type | Default | Notes |
|---|---|---|---|---|
| `value` | `value` | `{ start, end } \| null` | `null` | Attribute: ISO interval `2026-03-01/2026-03-31` (local) or JSON. A `[start, end]` tuple is accepted when assigning. |
| `presetId` | `preset-id` | `string \| null` | `null` | Preset that produced `value`; set it together with `value` to restore a preset selection (e.g. from the URL). |
| `presets` | — | `RangePreset[]` | `[]` | Without presets the popup shows only the calendars. |
| `min`, `max` | `min`, `max` | `Date \| null` | `null` | Calendar days. |
| `dateFilter` | — | `(date) => boolean` | `null` | |
| `placeholder` | `placeholder` | `string` | `labels.selectRange` | |
| `format` | `format` | `string` | global `dateFormat` | Pattern for both dates. |
| `panelClass` | `panel-class` | `string` | — | |
| `disabled` | `disabled` | `boolean` | `false` | Reflected; `<fieldset disabled>` works. |
| `required` | `required` | `boolean` | `false` | |
| `name` | `name` | `string` | — | Submits `YYYY-MM-DDTHH:mm:ss/YYYY-MM-DDTHH:mm:ss`. |
| `openOnFocus` | `open-on-focus` | `boolean` | `false` | Open when the field gains focus (RP-7). |
| `showClear` | `show-clear` | `boolean` | `false` | |
| `withTime` | `with-time` | `boolean` | `false` | RP-8: start/end time selects under the calendars; default start 00:00, end "End of day". |
| `timeStep` | `time-step` | `number` | `30` | Minutes between time options. |
| `timeFormat` | `time-format` | `string` | global `timeFormat` | Labels of the time options. |
| `label`, `inputId` | `label`, `input-id` | `string` | — | Accessible name / input id. |
| `theme`, `locale`, `firstDayOfWeek`, `labels` | same | | | As for every element. |
| `validity` | — | `{ valid, required?, min?, max? }` (read-only) | | |

### Behaviour

- **Field text:** the active preset's label (e.g. "Last 24 Hours"), otherwise `start – end` (RP-6).
- **Layout:** the custom panel (header + two months) with the preset list on the end side, as tall as the panel and
  scrolling within it; Cancel / Apply below both.
- **Opening:** focuses the active preset when the current value came from one, otherwise the calendar (RP-5). The
  "Custom range" item is current when no preset is.
- **Custom range:** click/Enter a start, move (hover or arrows — the preview spans both months), click/Enter an
  end, then **Apply**. A click before the start restarts. **Cancel** or Esc discards the draft.
- **Header:** the custom panel shows `start → end` (`Dec 4, 2026 → Dec 11, 2026`) and the inclusive day count
  (`8 days`), following the hovered day while the end is being chosen; placeholders before a start is picked.
  Labels: `startDate`, `endDate`, `rangeDays` (plural, `{n}`).
- **Independent sides (from | to):** each month has its own arrows. It opens on the start month and the next one,
  or the end's month on the right when the range spans months. A month title drills that side only up to a year
  grid, a year title to a decade; picking a year, then a month, brings that side back to its month grid while the
  other side keeps its view. The draft range is kept.

### Events and methods

| Event | `detail` |
|---|---|
| `change`, `input` | `{ value, presetId, source: "preset" \| "custom" \| "input" }` |
| `open` / `close` | — / `{ reason }` |
| `validitychange` | `{ valid, required?, min?, max? }` |

Methods: `open()`, `close()`, `focus()`. Setting properties never fires `change`.

### Keyboard

Field: Enter, Space, ↓ open. Preset list: ↑ ↓ Home End move, Enter chooses. Calendars: as in the date picker
(arrows, Home/End, PageUp/PageDown, Shift+PageUp/PageDown); Enter sets start, then end. Tab cycles inside the popup.

## Web class

```ts
import { DateRangePicker } from "@ensue/calendar-web";
import { lastHours, today } from "@ensue/calendar-web/presets";

const picker = new DateRangePicker({
  target: "#range",
  presets: [lastHours(24), today()],
  valueFormat: "tuple",                    // optional: [start, end] instead of { start, end }
  onChange: ({ value, presetId, source }) => load(value),
});
picker.getValue(); picker.getPresetId();
picker.setValue([from, to], "last-24-hours"); // no onChange
picker.update({ max: new Date() });
picker.open(); picker.close(); picker.focus(); picker.destroy();
```

## Angular

```html
<ensue-date-range-picker-ng [presets]="presets" [openOnFocus]="true"
    [(value)]="range" [(presetId)]="presetId" (rangeChange)="load($event)" />

<ensue-date-range-picker-ng formControlName="period" valueFormat="tuple" [presets]="presets" />
```

- Inputs: the properties above, plus `valueFormat: "object" | "tuple"`.
- Two-way: `value`, `presetId`. Outputs: `rangeChange` (`{ value, presetId, source }`, user changes only),
  `opened`, `closed`, `validityChange`.
- Forms: ControlValueAccessor + Validator — errors `required`, `ensueRangeMin` `{ min, actual }`,
  `ensueRangeMax` `{ max, actual }`. `writeValue` clears `presetId`.
- Presets are re-exported from `@ensue/calendar-angular`.
