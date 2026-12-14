# Date picker

A field that opens a calendar popup. Month → year → decade drill-up, optional typing, Today/Clear, min/max/filter,
form participation, full keyboard and screen-reader support. Requirements: PRD DP-1 – DP-7, WR-1 – WR-4.

Three ways to use it — all render the same `<ensue-date-picker>` element:

| Package | Use |
|---|---|
| `@ensue/calendar-core` | `<ensue-date-picker>` custom element (any page or framework) |
| `@ensue/calendar-web` | `new DatePicker({ target, … })` class |
| `@ensue/calendar-angular` | `<ensue-date-picker-ng>` component with forms support |

## Custom element

```html
<script type="module">
  import "@ensue/calendar-core/date-picker";
  import "@ensue/calendar-core/style.css";
</script>

<label>
  Start
  <ensue-date-picker name="start" min="2026-01-01" show-clear required></ensue-date-picker>
</label>

<script>
  const picker = document.querySelector("ensue-date-picker");
  picker.dateFilter = (d) => d.getDay() !== 0; // functions are properties only
  picker.addEventListener("change", (e) => console.log(e.detail.value)); // Date | null
</script>
```

### Properties and attributes

Attributes are the kebab-case form of the property. Dates in attributes are ISO strings (`2026-03-05`, read as
local midnight); properties take `Date`. Setting a property never fires `change`/`input`.

| Property | Attribute | Type | Default | Notes |
|---|---|---|---|---|
| `value` | `value` | `Date \| null` | `null` | Selected day (midnight). The attribute is also the form-reset value. |
| `min`, `max` | `min`, `max` | `Date \| null` | `null` | Compared by calendar day. |
| `dateFilter` | — | `(date: Date) => boolean` | `null` | Return `false` to disable a day. |
| `placeholder` | `placeholder` | `string` | `labels.selectDate` | |
| `format` | `format` | `string` | global `dateFormat` (`M/d/yyyy`) | Pattern tokens: see below. |
| `startView` | `start-view` | `"month" \| "year" \| "multi-year"` | `"month"` | View shown when the popup opens. |
| `panelClass` | `panel-class` | `string` | — | Extra class on the popup. |
| `disabled` | `disabled` | `boolean` | `false` | Reflected to the attribute. `<fieldset disabled>` also disables it. |
| `required` | `required` | `boolean` | `false` | |
| `name` | `name` | `string` | — | Form field name; the submitted value is `YYYY-MM-DD`. |
| `allowTyping` | `allow-typing` | `boolean` | `false` | Off: the field only opens the popup. On: parse on Enter/blur. |
| `showClear` | `show-clear` | `boolean` | `false` | Clear button in the field and the popup. |
| `showToday` | `show-today` | `boolean` | `true` | `show-today="false"` hides it. |
| `label` | `label` | `string` | — | Accessible name when no `<label>` wraps the element. |
| `inputId` | `input-id` | `string` | — | `id` of the inner input, for `<label for>`. |
| `theme` | `theme` | `"light" \| "dark" \| "auto"` | `"auto"` | |
| `locale` | `locale` | `string` | global `locale` | Month/day names and `Intl` formatting. |
| `firstDayOfWeek` | `first-day-of-week` | `0`–`6` \| `"locale"` | global (Sunday) | |
| `labels` | `labels` (JSON) | partial labels | — | Merged over the global labels. |
| `validity` | — | `DateValidity` (read-only) | `{ valid: true }` | `{ valid, required?, parse?, min?, max?, filter? }` |

### Events

All are `CustomEvent`s that bubble and cross shadow roots.

| Event | `detail` | When |
|---|---|---|
| `change`, `input` | `{ value: Date \| null }` | The user picked, typed or cleared a value. |
| `open` | — | Popup opened. |
| `close` | `{ reason: "select" \| "escape" \| "outside" \| "api" }` | Popup closed. |
| `validitychange` | `DateValidity` | Validity changed. |

### Methods

`open()`, `close()`, `focus()` (focuses the input).

### Keyboard

| Where | Keys |
|---|---|
| Field | Enter, Space, ↓ open the popup (typing mode: Alt+↓; Enter commits the text). |
| Month view | ← → ±1 day · ↑ ↓ ±1 week · Home/End start/end of week · PageUp/PageDown ±1 month · Shift+PageUp/PageDown ±1 year · Enter/Space select |
| Year / decade view | ← → ±1 · ↑ ↓ ±4 · Home/End start/end of row · PageUp/PageDown ±1 year / ±10 years · Enter select |
| Popup | Tab stays inside · Esc closes and returns focus to the field (surrounding dialogs stay open) |

### Format tokens

`yyyy yy MMMM MMM MM M dd d EEEE EEE HH H hh h mm m ss s a`, and `'literal text'`. When typing, numeric fields
accept one or two digits (`1/5/2026` matches `MM/dd/yyyy`); names and AM/PM match case-insensitively.

## Web class

```ts
import { DatePicker } from "@ensue/calendar-web";

const picker = new DatePicker({
  target: "#start",            // element or selector
  value: new Date(),
  min: new Date(2026, 0, 1),
  showClear: true,
  onChange: ({ value }) => save(value),
  onValidityChange: (v) => showErrors(v),
});

picker.getValue();             // Date | null
picker.setValue(null);         // no onChange
picker.update({ max: new Date(2026, 11, 31), disabled: false });
picker.getValidity();
picker.open(); picker.close(); picker.focus();
picker.destroy();
```

Options are the properties above plus `onChange`, `onInput`, `onOpen`, `onClose`, `onValidityChange` and
`className`. `picker.element` is the `<ensue-date-picker>` element.

## Angular

```ts
import { EnsueDatePickerComponent } from "@ensue/calendar-angular"; // standalone
// or EnsueCalendarModule in NgModule apps
```

```html
<!-- reactive forms -->
<ensue-date-picker-ng formControlName="start" [min]="min" [showClear]="true" />

<!-- template-driven -->
<ensue-date-picker-ng name="end" [(ngModel)]="end" [allowTyping]="true" required />

<!-- without forms -->
<ensue-date-picker-ng [(value)]="date" (dateChange)="save($event)" />
```

- Inputs: every property above (signal inputs; booleans accept attribute form, e.g. `showClear` alone).
  `value` is a `model()`, so `[(value)]` works.
- Outputs: `dateChange` (user changes only), `opened`, `closed` (`{ reason }`), `validityChange`, `valueChange`.
- Forms: `ControlValueAccessor` + `Validator`. Errors: `required`, `ensueDateParse`,
  `ensueDateMin` `{ min, actual }`, `ensueDateMax` `{ max, actual }`, `ensueDateFilter`.
  The control is marked touched when the popup closes or focus leaves the field; `disable()` disables it.
  Written values may be a `Date`, an ISO string (incl. .NET 7-digit fractions) or epoch ms, e.g. a model straight
  from an API. They are only converted for display; the control emits a `Date` once the user picks one.
- Methods: `open()`, `close()`, `focus()`.
- App-wide locale, formats and labels: `provideEnsueCalendar({ ... })`.

Works in standalone and NgModule apps, zone.js and zoneless, `Eager` and `OnPush` (PRD CO-2, CO-3).

## Theming

The field and popup use the `--ec-*` tokens (see the playground's *Design tokens* page). Field-specific selectors:
`.ec-field`, `.ec-field-input`, `.ec-date-picker-popup`, `.ec-date-picker-footer`.
