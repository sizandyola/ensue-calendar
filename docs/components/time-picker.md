# Time picker and date-time picker

Two fields that share the same behaviour as the date picker (popup, optional typing, validity, forms):

- **`<ensue-time-picker>`** — a list of times every `step` minutes. Picking a time keeps the **date part** of the
  current value (or today). `min`/`max` compare the **time of day**. Requirements: PRD TP-1, TP-2, TP-4.
- **`<ensue-date-time-picker>`** — two toggles in the field, like the Syncfusion DateTimePicker: the **calendar**
  button (and a click on the field, Alt+↓, `open()`) opens a calendar with month → year → decade drill-up and
  **Today**; a picked day keeps the time of day. The **clock** button opens the time list of the value's day. Each
  pick commits and closes; the other toggle switches an open popup. `min`/`max` are **exact instants**.
  Requirements: PRD TP-3, TP-4.

| Package | Time | Date-time |
|---|---|---|
| `@ensue/calendar-core` | `<ensue-time-picker>` (`/time-picker`) | `<ensue-date-time-picker>` (`/date-time-picker`) |
| `@ensue/calendar-web` | `new TimePicker({ target, … })` | `new DateTimePicker({ target, … })` |
| `@ensue/calendar-angular` | `<ensue-time-picker-ng>` | `<ensue-date-time-picker-ng>` |

## Custom elements

```html
<ensue-time-picker name="start" step="15" min="09:00" max="17:00" format="HH:mm"></ensue-time-picker>
<ensue-date-time-picker name="when" format="MM/dd/yyyy hh:mm a" step="30" allow-typing></ensue-date-time-picker>
```

### Properties and attributes

Shared by both (as for the date picker): `value`, `min`, `max`, `placeholder`, `format`, `panelClass`,
`disabled` (reflected), `required`, `name`, `allowTyping`, `showClear`, `label`, `inputId`, `theme`, `locale`,
`firstDayOfWeek`, `labels`, read-only `validity`.

| Property | Attribute | Type | Default | Notes |
|---|---|---|---|---|
| `step` | `step` | `number` | `30` | Minutes between list entries. |
| `format` | `format` | `string` | time: global `timeFormat` (`h:mm a`); date-time: global `dateTimeFormat` (`M/d/yyyy h:mm a`) | 12/24-hour display follows the pattern (`h`/`hh` + `a` vs `H`/`HH`). |
| `timeFormat` | `time-format` | `string` | global `timeFormat` | Date-time only: pattern of the time list. |
| `dateFilter` | — | `(date) => boolean` | `null` | Date-time only: disables days. |
| `value`, `min`, `max` (time) | same | `Date \| null` | `null` | Attributes accept `HH:mm` (today at that time) or ISO date-times. |
| `value`, `min`, `max` (date-time) | same | `Date \| null` | `null` | Attributes are ISO date-times (`2026-03-05T14:30`, local). |

Validity: time `{ valid, required?, parse?, min?, max? }`; date-time also `filter?`.

### Events and methods

Same as the date picker: `change`/`input` (`{ value }`, user actions only), `open`, `close` (`{ reason }`),
`validitychange`; methods `open()`, `close()`, `focus()`. Form value: local ISO date-time
(`YYYY-MM-DDTHH:mm:ss`).

### Keyboard

| Where | Keys |
|---|---|
| Field | Enter, Space, ↓ open (typing mode: Alt+↓; Enter commits the text) |
| Time list | ↑ ↓ ±1 entry · PageUp/PageDown ±1 hour · Home/End · digits jump (e.g. `1` → 1:00) · Enter/Space select |
| Date-time calendar | As the date picker; Enter on a day moves focus to the time list. Tab moves between calendar and list. |

Typed text uses the field `format`; for the time picker the date part comes from the current value (or today).
On DST change days, wall-clock times skipped by the clock change are not listed.

## Web classes

```ts
import { TimePicker, DateTimePicker } from "@ensue/calendar-web";

const time = new TimePicker({ target: "#start", step: 15, min: new Date(0, 0, 1, 9), onChange: ({ value }) => save(value) });
const when = new DateTimePicker({ target: "#when", format: "MM/dd/yyyy hh:mm a", onChange: ({ value }) => save(value) });

time.getValue(); time.setValue(null); time.update({ max: new Date(0, 0, 1, 17) }); time.getValidity();
when.open(); when.close(); when.focus(); when.destroy();
```

## Angular

```html
<ensue-time-picker-ng formControlName="start" [step]="15" [min]="nineAm" format="HH:mm" />
<ensue-date-time-picker-ng name="when" [(ngModel)]="when" format="MM/dd/yyyy hh:mm a" [allowTyping]="true" />
<ensue-date-time-picker-ng [(value)]="start" (dateChange)="save($event)" />
```

| | Time | Date-time |
|---|---|---|
| Change output (user only) | `timeChange` | `dateChange` |
| Validation errors | `required`, `ensueTimeParse`, `ensueTimeMin`, `ensueTimeMax` | `required`, `ensueDateParse`, `ensueDateMin`, `ensueDateMax`, `ensueDateFilter` |

Both also have `[(value)]`, `opened`, `closed`, `validityChange`, `open()`/`close()`/`focus()`, ControlValueAccessor
and touched-on-close/blur, like the date picker. Written form values may also be ISO strings or epoch ms (display
only, as in the date picker).
