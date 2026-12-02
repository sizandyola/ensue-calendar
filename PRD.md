# PRD — Ensue Calendar: date/time & scheduler components (Svelte core + framework wrappers)

> Status: **Approved for implementation** · Version 0.4 (2026-12-01) · Task list: [TASKS.md](TASKS.md) · First adopter: [ADOPTION-scout-web.md](ADOPTION-scout-web.md)
> Packages: **`@ensue/calendar-core`**, **`@ensue/calendar-web`**, **`@ensue/calendar-angular`** (v1.0) · `@ensue/calendar-react` (v1.x).
> Reference implementation for the build/packaging approach: the `wysiwyg` monorepo (`@ensue/wysiwyg-editor-*`). See §8.
> This document is self-contained: the packages live in their own repository (`ensue-calendar`) and must not depend on, or assume anything about, any particular consuming application.

### Changes from v0.3
- All open decisions resolved (§11).
- `@floating-ui/dom` adopted for popup positioning; it is compiled into the core bundle like the Svelte runtime (PK-4, §8.4).
- Scheduler scope raised to **Syncfusion Schedule parity** for the features Ensue apps use: work-week, drag/resize, read-only, week numbers, categories move to **M**; new SC-16 – SC-20. A parity map is in §5.4.1.

### Changes from v0.2
- Implementation moves from an Angular-only library (Angular CDK, `ng-packagr` secondary entry points) to a **Svelte 5 core compiled to custom elements**, with a **class-based Web API** and an **Angular wrapper** on top — the same layering as `wysiwyg`.
- CDK overlay → own popup layer (Popover API + positioning utility) in the core. `ControlValueAccessor`, `ng-template` overrides and providers move into the Angular wrapper.
- Element prefix `dt-` → `ensue-` (custom elements) / `ensue-*-ng` (Angular components). CSS tokens `--dt-*` → `--ec-*`.
- Open decisions 1 (scope), 3 (test runner) resolved; new decisions added (§11).

## 1. Summary

A licence-free, themable, framework-agnostic component set providing:

1. **Date picker**
2. **Date-range picker** with configurable presets
3. **Time picker** and **date-time picker**
4. **Scheduler** (event calendar) with Day, Week, Month and Agenda views, quick popups and an event editor

Components are written once in **Svelte 5**, shipped as **custom elements** (usable in any page), and wrapped for **plain JS/TS (class API)** and **Angular**. A React wrapper follows in v1.x using the same pattern.

It replaces the equivalent components of commercial UI suites, which require per-developer licences and show watermarks or trial banners without one.

## 2. Problem

Teams that use commercial suites for these four components face:
- **Licensing** — paid, per-developer keys; unlicensed builds display trial banners that cover application UI.
- **Weight** — a single scheduler pulls in several megabytes of un-minified source and a large global theme with an icon font.
- **Fragile customisation** — custom templates often require reaching into the library's DOM and private instance objects, re-positioning popups by hand, or creating imperative widgets inside templates.
- **Imprecise presets** — some range pickers truncate preset start/end times to whole days, so relative presets such as "Last 24 Hours" have to be recomputed by the consumer.
- **Theming friction** — matching an app's own light/dark design means overriding hundreds of vendor selectors.
- **Framework lock-in** — an Angular-only library cannot be reused by Ensue's React or plain-JS products.

## 3. Goals

1. Four component families (§1) covering §5 out of the box.
2. **One implementation, many frameworks**: Svelte core → custom elements → thin wrappers (Web, Angular in v1.0; React in v1.x). Wrappers contain no calendar logic.
3. **No runtime dependencies** in published packages besides the package chain itself (the Svelte runtime and `@floating-ui/dom` are compiled into the core bundle; no date library, no UI kit). Framework wrappers declare only their framework as peer dependency.
4. Pay for what you use: per-component ESM entry points; the full IIFE bundle is optional.
5. Themable through CSS custom properties, light and dark defaults, usable inside any design system.
6. Accessible (WCAG 2.1 AA) and keyboard-complete.
7. Works in every Angular application style currently in use (§6.3).
8. Exact, consumer-defined presets evaluated at selection time.

## 4. Non-goals (v1)
- Recurring events (RRULE), resource grouping and timeline views, multiple time zones per event, ICS/Excel import/export, printing (Syncfusion has these; see §5.4.1 for when they come).
- Built-in persistence or HTTP: the scheduler emits intents; the consumer saves data.
- A general-purpose UI kit beyond what these components need internally.
- Server-side rendering beyond "the wrappers do not crash on the server" (custom elements render on the client).
- Shadow DOM encapsulation (light DOM is used, §8.3).

## 5. Functional requirements

Priority: **M** = must (v1.0), **S** = should (v1.0 if time allows), **C** = could (v1.x).
Names below are given for the **custom element** (`<ensue-…>`, kebab-case attributes / camelCase properties). Each requirement also applies to the Web class and Angular wrapper unless marked otherwise; wrapper-specific requirements are in §5.6.

### 5.1 Date picker — `<ensue-date-picker>`
| ID | Requirement | Pri |
|---|---|---|
| DP-1 | Value `Date \| null` as the `value` property; emits `change` and `input` `CustomEvent`s with `{ detail: { value } }`; `disabled`, `required`, `name` | M |
| DP-2 | Options: `min`, `max`, `dateFilter: (d: Date) => boolean`, `placeholder`, `format`, `startView` (`month` · `year` · `multi-year`), `firstDayOfWeek`, `panelClass` | M |
| DP-3 | `allowTyping` (default **false**: field opens the popup, no free text). When true: parse on blur/Enter; expose a `validity` state `{ parse?, min?, max?, required? }` and emit `validitychange` | M |
| DP-4 | Clear button (`showClear`), **Today** button, today highlighted, disabled days not selectable | M |
| DP-5 | Drill-up navigation month → year → decade and back | M |
| DP-6 | Events: `open`, `close`, `change`, `input`; methods `open()`, `close()`, `focus()` | M |
| DP-7 | Popup renders in the top layer (§8.4) and works correctly when the field is inside a modal dialog, drawer or scroll container (stacking, positioning, scroll) | M |
| DP-8 | Inline (always-open) calendar mode | C |

### 5.2 Date-range picker — `<ensue-date-range-picker>`
| ID | Requirement | Pri |
|---|---|---|
| RP-1 | Value `{ start: Date, end: Date } \| null`; the Web/Angular wrappers offer an optional tuple adapter `[Date, Date]` | M |
| RP-2 | Custom range selection on **two side-by-side months**, hover preview, Apply / Cancel, `min`, `max`, `dateFilter` | M |
| RP-3 | **Presets**: `presets: RangePreset[]`, `RangePreset = { id: string, label: string, range: (now: Date) => { start, end } }`. Ranges are computed **when the preset is chosen** and keep full time-of-day precision (hour-based presets are exact) | M |
| RP-4 | `change` event detail `{ value, presetId: string \| null, source: 'preset' \| 'custom' \| 'input' }` | M |
| RP-5 | Popup layout: preset list + "Custom range" entry; opening shows the preset list when the current value was set by a preset, otherwise the calendars | M |
| RP-6 | Field label shows the preset label while a preset is active (e.g. "Last 24 Hours"), otherwise the formatted range | S |
| RP-7 | Programmatic `open()` / `close()`; `openOnFocus` option | M |
| RP-8 | Optional time-of-day inputs for custom start/end | S |
| RP-9 | Ships an optional **preset library** (`@ensue/calendar-core/presets`, re-exported by wrappers): last 1/3/6/12/24/48 hours, today, yesterday, last 7 days, this month, last month, last 3 months — labels overridable | M |
| RP-10 | Keyboard range selection (Enter on start, Enter on end) | M |

### 5.3 Time picker & date-time picker — `<ensue-time-picker>`, `<ensue-date-time-picker>`
| ID | Requirement | Pri |
|---|---|---|
| TP-1 | Value `Date \| null` (time picker keeps the date part of its current value, or today); same events as DP-1 | M |
| TP-2 | `step` minutes (default 30), 12/24-hour display, `min`/`max` time | M |
| TP-3 | Date-time picker = calendar + time list in one popup, format e.g. `MM/dd/yyyy hh:mm a` | M |
| TP-4 | Typing support with parsing, same rules as DP-3 | S |

### 5.4 Scheduler — `<ensue-scheduler>`
Target: behave like the Syncfusion EJ2 Schedule for everyday use (views, popups, editor, drag/resize, templates), so apps migrating from `ejs-schedule` find the same concepts. Default view: **Week**, as in Syncfusion; apps set `defaultView` (scout-web uses Month).

| ID | Requirement | Pri |
|---|---|---|
| SC-1 | Views **Day, Week, Work Week, Month, Agenda**; `view` and `date` properties, emitted on change (two-way bindable in wrappers); `views` restricts the switcher; `defaultView` | M |
| SC-2 | Toolbar: previous, next, title (opens a calendar to jump to a date), **Today**, view switcher; fully replaceable via a render hook (§8.5) | M |
| SC-3 | Event model `CalendarEvent<T> = { id, title, start, end, allDay, location?, description?, color?, data?: T }`; `eventMapper(item) → CalendarEvent` so consumers keep their own models | M |
| SC-4 | **Month**: 5–6 week rows, configurable first day of week, today highlight, chips (time · title · location), "+N more" opening a day list, multi-day and all-day spans across cells | M |
| SC-5 | **Day/Week**: time grid with configurable slot length (default 30 min), all-day row, current-time indicator, scroll to working hours, overlapping events laid out side by side | M |
| SC-6 | **Agenda**: events grouped by day for a configurable span (default 7 days), empty state | M |
| SC-7 | **Quick popup** for an empty cell (title field, Save, "More details" → editor) and for an event (details, Edit, Delete, Close); content overridable via render hooks with a typed context; never clipped by the viewport; re-positions when its content size changes (e.g. images load) | M |
| SC-8 | **Editor dialog**: title (required — Save disabled when empty), start/end via the date-time picker, all-day toggle hides end time, location, description, an **extension slot** for consumer content (e.g. attachments), Save / Delete / Cancel; whole editor overridable via render hook | M |
| SC-9 | Delete asks for confirmation (built-in, overridable) | M |
| SC-10 | Events (no persistence inside the package): `cellclick`, `eventclick`, `createrequest`, `updaterequest`, `deleterequest`, `viewchange`, `datechange`, `rangechange` (visible range, for lazy loading) | M |
| SC-11 | Timed events that start and end at midnight are rendered as timed events, never coerced to all-day | M |
| SC-12 | Height: fills its container (`height: 100%`) or fixed | M |
| SC-13 | Drag to move events (all views except Agenda) and resize them (Day/Week/Work Week, plus multi-day in Month); drag-select a cell range to create; `allowDragAndDrop` / `allowResizing` options; drop emits `updaterequest`; keyboard alternative | M |
| SC-14 | Work-week view (`workDays`, default Mon–Fri), week numbers (`showWeekNumber`), per-event colour and `categories` with legend colours | M |
| SC-15 | Read-only mode (`readonly`: no create/edit/delete/drag UI; event popup shows details only) | M |
| SC-16 | Time range and work hours: `startHour`/`endHour` (visible hours), `workHours { start, end }` shaded as business hours, `showWeekend`, `timeScale { interval, slotCount }` | M |
| SC-17 | Render hooks (§8.5) for **event**, **cell** and **date header** content, plus `eventRendered(event, el)` to add classes/attributes per event (Syncfusion `eventTemplate`, `cellTemplate`, `dateHeaderTemplate`, `eventRendered`) | M |
| SC-18 | Event tooltip on hover/focus (`showTooltip`, overridable via render hook) | M |
| SC-19 | Per-event and per-scheduler limits: `minDate`/`maxDate` navigation bounds, `isReadonly` per event, `blocked` time ranges that reject create/drop | S |
| SC-20 | Year view and Month-Agenda view | C |

#### 5.4.1 Syncfusion Schedule parity map
| Syncfusion feature | Ensue Calendar | When |
|---|---|---|
| Day, Week, WorkWeek, Month, Agenda views | SC-1, SC-4 – SC-6, SC-14 | v1.0 |
| `selectedDate`, `currentView`, view switcher, date navigator, Today | SC-1, SC-2 | v1.0 |
| `eventSettings.dataSource` + `fields` mapping | SC-3 (`events` + `eventMapper`) | v1.0 |
| Quick info popup, editor window, delete confirmation, `quickInfoTemplates`, `editorTemplate` | SC-7 – SC-9 | v1.0 |
| `actionBegin`/`actionComplete` CRUD | SC-10 (`createrequest` / `updaterequest` / `deleterequest`; consumer persists) | v1.0 |
| Drag & drop, resize, cell range select | SC-13 | v1.0 |
| `readonly`, `workDays`, `showWeekNumber`, resource colours/categories | SC-14, SC-15 | v1.0 |
| `startHour`/`endHour`, `workHours`, `showWeekend`, `timeScale` | SC-16 | v1.0 |
| `eventTemplate`, `cellTemplate`, `dateHeaderTemplate`, `eventRendered` | SC-17 | v1.0 |
| Tooltip (`enableTooltip`, `tooltipTemplate`) | SC-18 | v1.0 |
| Current-time indicator, scroll to work hours, `+N more` | SC-4, SC-5 | v1.0 |
| `minDate`/`maxDate`, `IsReadonly`, `IsBlock` events | SC-19 | v1.0 if time allows |
| Year, MonthAgenda views | SC-20 | v1.x |
| Recurrence (RRULE), exceptions | — | v2 candidate |
| Resources / grouping, Timeline views | — | v2 candidate |
| Time zones per event | — (SH-4) | not planned |
| ICS / Excel export, print | — | v2 candidate |
| Virtual scrolling | PF-2 (render only visible range) | v1.0 (equivalent) |
| Keyboard navigation, RTL | A11Y-2, SH-5 | v1.0 / v1.x |

### 5.5 Shared
| ID | Requirement | Pri |
|---|---|---|
| SH-1 | All visible strings (buttons, view names, preset labels, ARIA labels, month/day names) come from a `labels` object with English defaults; settable globally (`setCalendarDefaults`) and per instance; changing labels at runtime re-renders (language switch) | M |
| SH-2 | Locale-aware formatting through `Intl.DateTimeFormat` plus pattern formats (`M/d/yyyy`, `MM/dd/yyyy hh:mm a`, …); global defaults via `setCalendarDefaults({ locale, dateFormat, … })` | M |
| SH-3 | First day of week configurable (default **Sunday**, option "from locale") | M |
| SH-4 | All dates are local `Date` objects; the package never converts time zones. Attributes accept ISO strings; properties take `Date` | M |
| SH-5 | Right-to-left layout (`dir="rtl"`) | C |
| SH-6 | `theme`: `light` · `dark` · `auto` (same contract as wysiwyg `config.theme`) | M |

### 5.6 Wrappers
| ID | Requirement | Pri |
|---|---|---|
| WR-1 | **Web** (`@ensue/calendar-web`): one class per component (`DatePicker`, `DateRangePicker`, `TimePicker`, `DateTimePicker`, `Scheduler`) with `new X({ target, …options, onChange… })`, `getValue()`, `setValue()`, `update(options)`, `open()/close()`, `destroy()`. Importing the class registers its custom element and styles | M |
| WR-2 | **Angular** (`@ensue/calendar-angular`): standalone components `ensue-date-picker-ng`, `ensue-date-range-picker-ng`, `ensue-time-picker-ng`, `ensue-date-time-picker-ng`, `ensue-scheduler-ng`, built on the Web classes | M |
| WR-3 | Angular pickers implement `ControlValueAccessor` (reactive + template-driven forms, `disabled`, touched on close/blur) and expose core validity (DP-3) as a `Validator` | M |
| WR-4 | Angular inputs/outputs are signal-based (`input()`, `model()`, `output()`); `[(value)]`, `[(view)]`, `[(date)]` work | M |
| WR-5 | Angular template overrides: structural directives (`ensueToolbar`, `ensueCellPopup`, `ensueEventPopup`, `ensueEditor`, `ensueEditorExtras`, `ensueEventTemplate`, `ensueCellTemplate`, `ensueDateHeader`, `ensueTooltip`) with typed contexts, rendered as embedded views and handed to the core render hooks (§8.5) | M |
| WR-6 | Angular `provideEnsueCalendar({ locale, firstDayOfWeek, dateFormat, labels })` + `ENSUE_CALENDAR_LABELS` token; documented ngx-translate / Angular i18n recipe | M |
| WR-7 | Angular `EnsueCalendarModule` (NgModule) exporting all components and directives for NgModule-based apps | M |
| WR-8 | Angular wrapper auto-injects component CSS on first use (no `angular.json` change), and also exports `styles.css` for consumers who prefer a global import (same approach as wysiwyg) | M |
| WR-9 | **React** (`@ensue/calendar-react`): components with controlled `value`/`onChange`, refs for imperative methods, render-prop overrides; event handlers use the `propsRef` indirection (wysiwyg pattern) to avoid stale closures | C |
| WR-10 | **Svelte** library export (consume `.svelte` components directly, like wysiwyg `src/index.ts`) | C |

## 6. Non-functional requirements

### 6.1 Packaging
| ID | Requirement |
|---|---|
| PK-1 | npm-workspaces monorepo with `packages/core`, `packages/web`, `packages/angular` (+ `packages/react` in v1.x). Dependency chain **core → web → angular / react** |
| PK-2 | **Core** built with Vite library mode from `src/`: **ESM with one entry per component** (`@ensue/calendar-core/date-picker`, `/date-range-picker`, `/time-picker`, `/date-time-picker`, `/scheduler`, `/presets`, `/utils`) sharing one Svelte-runtime chunk, plus a full **IIFE** (`ensue-calendar.min.js`) and **UMD** bundle for script-tag use; one `style.css` (+ per-component CSS if PF-1 requires) |
| PK-3 | **Web** and **React** built with Vite library mode (ES + CJS) with `tsc` declaration output; **Angular** built with `ng-packagr` (FESM2022, partial compilation). Each wrapper marks its upstream package as external |
| PK-4 | Published packages have no third-party runtime dependencies (`tslib` allowed in Angular). Svelte and `@floating-ui/dom` are dev dependencies **compiled into** the core bundle. A CI check fails on any new runtime dependency |
| PK-5 | Semantic versioning with **Changesets**; per-package CHANGELOG; deprecations announced one minor ahead; all packages versioned together |
| PK-6 | Angular support policy: built against the current Angular major (**22**); peer range covers current and two previous majors: `^20.0.0 \|\| ^21.0.0 \|\| ^22.0.0`. Bump when a new major ships |
| PK-7 | Registry: Ensue Azure Artifacts feed (`ensue-packages`, `access: restricted`), same as wysiwyg; local Verdaccio publish scripts for testing. Licence field: `MIT`, same as wysiwyg |
| PK-11 | Toolchain: Node `^22.22.3 \|\| ^24.15` (Angular 22 floor), TypeScript `~6.0` (highest version Angular 22 and typescript-eslint accept), Vite 8, Vitest 5. CI on GitHub Actions, as in wysiwyg |
| PK-10 | Version line: all packages start at **`0.1.0`**; each component phase ships a `0.x` minor; `1.0.0` when §10 is met |
| PK-8 | Public TypeScript types are authored once in core source and emitted to `packages/core/types`; Web and Angular re-export them (no hand-copied type files) |
| PK-9 | No `console.log` or other side effects in bundles beyond `customElements.define` (guarded against double registration) and style injection |

### 6.2 Theming
| ID | Requirement |
|---|---|
| TH-1 | Design tokens as CSS custom properties `--ec-*` (colours, radius, spacing, font, elevation, z-index) with light and dark presets (`theme` property, `.ec-theme-dark` class, or `prefers-color-scheme` for `auto`) |
| TH-2 | No global element selectors, no CSS reset, no icon font (inline SVG icons) |
| TH-3 | All selectors are scoped under the `ec-` class prefix (light DOM, §8.3); appearance comes only from tokens, so a consumer maps its design system in one place |
| TH-4 | Optional SCSS mixin `ec-theme($map)` shipped as a plain `.scss` file to set tokens from a Sass map |

### 6.3 Compatibility
| ID | Requirement |
|---|---|
| CO-1 | Custom elements and Web classes work in any page or framework that can set DOM properties and listen to DOM events |
| CO-2 | Angular wrapper works in **zone-based and zoneless** apps: core work runs outside the Angular zone; outputs re-enter it; the wrapper calls `markForCheck` so hosts never need to trigger change detection |
| CO-3 | Angular wrapper works with host `ChangeDetectionStrategy.Default/Eager` and `OnPush`, and in standalone and NgModule-based apps (WR-7) |
| CO-4 | Popups work inside Angular Material/CDK dialogs, native `<dialog>`, drawers and scroll containers |
| CO-5 | Evergreen browsers (last 2 versions of Chrome, Edge, Firefox, Safari); Popover API required (§8.4) |

### 6.4 Accessibility
| ID | Requirement |
|---|---|
| A11Y-1 | WCAG 2.1 AA; calendars use the ARIA grid pattern, popups the dialog pattern |
| A11Y-2 | Full keyboard: arrows, PageUp/PageDown (month), Shift+PageUp/Down (year), Home/End, Enter/Space, Esc; scheduler cells and events reachable by keyboard |
| A11Y-3 | Focus trap in popups and editor, focus restored to the trigger on close; visible focus ring from tokens |
| A11Y-4 | Live-region announcements for month/view changes and range selection |
| A11Y-5 | Contrast of default light/dark tokens ≥ 4.5:1 for text |

### 6.5 Performance & size (targets, validated in Phase 1)
| ID | Target |
|---|---|
| PF-1 | Gzipped JS per core ESM entry **including** the shared Svelte runtime (~16 KB gz) and Floating UI (~7 KB gz): date-picker ≤ 45 KB, date-range-picker ≤ 55 KB, time-picker ≤ 45 KB, date-time-picker ≤ 52 KB, scheduler ≤ 125 KB; full IIFE ≤ 180 KB; Web wrapper adds ≤ 5 KB, Angular wrapper (all components) ≤ 15 KB. Revised 2026-12-02 from measurements (date picker 40.6 KB; time picker 38.3 KB, as it shares chunks with the other pickers; `npm run size`); the shared runtime is paid once when several components are used |
| PF-2 | Scheduler renders 500 events in Month or Week view in < 100 ms on a mid-range laptop; only the visible range is rendered |
| PF-3 | Opening any picker popup < 50 ms |

### 6.6 Quality
| ID | Requirement |
|---|---|
| QA-1 | Vitest (jsdom) + `@testing-library/svelte` unit tests for every component and utility; ≥ 90 % line coverage on date/layout utilities, ≥ 80 % overall |
| QA-2 | DST transition tests (spring forward / fall back) for date math and scheduler layout |
| QA-3 | Playwright visual regression snapshots of each component in light and dark |
| QA-4 | Automated a11y checks (axe via Playwright) in CI |
| QA-5 | Demo/playground app (Vite, like wysiwyg `npm run dev`) with every component, theme toggle and documented API |
| QA-6 | Wrapper tests: Web class unit tests; Angular reference apps (§10) built and smoke-tested with Playwright in CI |

## 7. Public API sketch

```html
<!-- Any page: custom element (script tag or ESM import) -->
<script type="module">import '@ensue/calendar-core/date-picker';</script>
<link rel="stylesheet" href="node_modules/@ensue/calendar-core/dist/style.css">
<ensue-date-picker min="2026-01-01" placeholder="Select a date" show-clear></ensue-date-picker>
<script>
  const el = document.querySelector('ensue-date-picker');
  el.addEventListener('change', (e) => console.log(e.detail.value)); // Date | null
</script>
```

```ts
// Plain JS/TS: Web class API
import { setCalendarDefaults, DateRangePicker } from '@ensue/calendar-web';
import { lastHours, today, lastDays, thisMonth } from '@ensue/calendar-web/presets';

setCalendarDefaults({ locale: 'en-US', firstDayOfWeek: 0, dateFormat: 'M/d/yyyy' });
const picker = new DateRangePicker({
  target: '#range',
  presets: [lastHours(24), today(), lastDays(7), thisMonth()],
  onChange: ({ value, presetId, source }) => { /* … */ },
});
picker.destroy();
```

```ts
// Angular
bootstrapApplication(App, { providers: [provideEnsueCalendar({ locale: 'en-US', labels: {…} })] });
```
```html
<ensue-date-picker-ng formControlName="start" [min]="min" [max]="max" [showClear]="true" placeholder="Select a date" />

<ensue-date-range-picker-ng [(value)]="range" [presets]="presets" (rangeChange)="onRange($event)" />
<!-- onRange({ value: { start, end }, presetId: 'last-24-hours', source: 'preset' }) -->

<ensue-scheduler-ng [events]="items" [eventMapper]="toCalendarEvent" [(view)]="view" [(date)]="date"
    (createRequest)="create($event)" (updateRequest)="update($event)" (deleteRequest)="remove($event)">
  <ng-template ensueEventPopup let-event>…</ng-template>
  <ng-template ensueEditorExtras let-draft>…attachments…</ng-template>
</ensue-scheduler-ng>
```

## 8. Architecture

### 8.1 Repository layout (mirrors wysiwyg)
```
ensue-calendar/
├── src/                          # Svelte source (built into packages/core)
│   ├── components/               # DatePicker.svelte, DateRangePicker.svelte, TimePicker.svelte,
│   │   │                         # DateTimePicker.svelte, Scheduler/*.svelte
│   │   └── ui/                   # CalendarGrid, Popover, TimeList, Dialog, Icon (internal)
│   ├── lib/                      # Pure TS, DOM-free: date math, format/parse, presets,
│   │                             # scheduler layout engine, config/labels defaults
│   ├── elements/                 # Custom-element classes (one per component) + shared base
│   ├── styles/                   # tokens.css, light/dark presets, component CSS, _theme.scss
│   ├── types/                    # Public types (single source, emitted to packages/core/types)
│   └── entries/                  # Per-component ESM entries + standalone.ts (IIFE: registers all)
├── packages/
│   ├── core/      @ensue/calendar-core      dist/ (ESM entries, IIFE, UMD, CSS) + types/
│   ├── web/       @ensue/calendar-web       class API (Vite lib, ES + CJS)
│   ├── angular/   @ensue/calendar-angular   ng-packagr (FESM2022)
│   └── react/     @ensue/calendar-react     (v1.x)
├── demo/  index.html                         # Vite playground (npm run dev)
├── tests/ unit/ e2e/ fixtures/  reference-apps/angular-standalone/ angular-ngmodule/
└── .changeset/
```

### 8.2 Build pipeline
```
npm run build
├── build:core     vite build          src/entries/* → packages/core/dist/   (+ emit types → packages/core/types)
└── build:packages
    ├── build:web      vite build      packages/web/src/index.ts → packages/web/dist/   (core external)
    ├── build:angular  prebuild: generate styles-content.ts from core CSS → ng-packagr → postbuild: copy styles.css
    └── build:react    (v1.x)
```
Root scripts follow wysiwyg: `dev`, `build`, `build:core|web|angular`, `check`, `test`, `test:run`, `test:e2e`, `clean`, `changeset`, `publish:*`, `publish:local:*`.

### 8.3 Custom elements
- Hand-written `HTMLElement` subclasses (wysiwyg pattern), **not** Svelte's `customElement` compile option: each element mounts its Svelte component into **light DOM** with `mount()`, keeps props in a Svelte `$state` object (`createReactiveProps`) and updates them in place instead of remounting; `unmount()` on disconnect.
- A shared base class removes the per-property boilerplate in wysiwyg's `web-component.js`: a declarative property table (name, attribute, type, default) drives `observedAttributes`, getters/setters and attribute parsing.
- Light DOM so consumer tokens, fonts and framework-rendered template content (§8.5) work without `::part` plumbing; CSS is scoped by the `ec-` prefix (TH-3).
- Events: DOM `CustomEvent`s, lower-case names, `{ detail }` payloads, `bubbles: true`, `composed: true`.

### 8.4 Popups
- Popups use the **Popover API** (`popover="manual"`) so they render in the browser top layer — above Angular Material/CDK overlays, native `<dialog>` and `overflow: hidden` ancestors — without portalling DOM.
- Positioning uses **`@floating-ui/dom`** (`computePosition` with `flip`, `shift`, `offset`, `size` middleware; `autoUpdate` for scroll/resize/content changes), replacing CDK `FlexibleConnectedPositionStrategy`. It is compiled into the core bundle (PK-4) and wrapped in one internal `position()` helper so it can be swapped later.
- Internal focus-trap/restore, Esc and outside-click handling (A11Y-3).

### 8.5 Customisation (render hooks)
- Core accepts render hooks as properties, e.g. `eventPopup: (ctx, host: HTMLElement) => void | (() => void)`. The core gives the hook an empty container element and the typed context; the hook fills it and may return a cleanup function. Hooks: `toolbar`, `cellPopup`, `eventPopup`, `editor`, `editorExtras`, `event`, `cell`, `dateHeader`, `tooltip`.
- Angular wrapper implements hooks with `ViewContainerRef.createEmbeddedView(templateRef, ctx)` and moves the root nodes into the container; React (v1.x) with `createPortal`. Templates stay fully framework-native and never touch core internals.
- Popups re-measure via `ResizeObserver` when hook content changes size (SC-7).

### 8.6 Core logic
- `src/lib` is pure TypeScript with no DOM access: date math on native `Date`, `Intl` formatting + pattern parse/format, presets, and the scheduler layout `layout(events, range, options) → positioned items`. Unit-tested independently of rendering.
- Svelte 5 runes (`$props`, `$state`, `$derived`) throughout (runes mode on from the start, unlike wysiwyg).

### 8.7 Lessons taken from wysiwyg
| Keep | Change |
|---|---|
| Core → Web → framework layering; Vite library builds; ng-packagr for Angular; Changesets; Azure feed; Verdaccio local publish | One custom element per component and **per-component ESM entries** (wysiwyg ships one bundle) |
| `createReactiveProps` in-place prop updates; light DOM; `change` + `input` events | Declarative property table instead of hand-written getters/setters |
| Angular CSS auto-injection via generated `styles-content.ts` | Types generated from source, not hand-maintained in `packages/core/types` |
| React `propsRef` pattern for event handlers | No `console.log` on load; runes mode enabled; Angular peer range includes 22 |

## 9. Alternatives considered

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| Commercial suite licence (e.g. Syncfusion, Kendo) | Feature-rich, no build effort | Per-developer cost, heavy bundles, DOM-level customisation, watermark without key | Not chosen |
| Free tier of a commercial suite (e.g. [Syncfusion Community License](https://www.syncfusion.com/products/communitylicense)) | Free | Eligibility conditions; same technical drawbacks | Possible stop-gap for adopters |
| Angular-only library on Angular CDK (PRD v0.2) | Native Angular forms/templates; CDK overlay and a11y | Usable only from Angular; separate effort for other Ensue apps | Superseded by v0.3 |
| [Angular Material datepicker](https://material.angular.io/components/datepicker/api) | MIT, maintained, range support | Requires a Material theme; no presets list or time picking; no scheduler; Angular-only | Not chosen |
| FullCalendar / [angular-calendar](https://github.com/mattlewis92/angular-calendar) | Mature views | Premium views (FullCalendar), no editor/popups (angular-calendar), styling dependencies | Reference for layout algorithms |
| Svelte `customElement` compile option (shadow DOM) | Less wrapper code | Shadow DOM blocks consumer theming/templates; props/attributes less controllable | Not chosen (§8.3) |
| **Svelte core + custom elements + thin wrappers (wysiwyg pattern)** | Framework-agnostic, small, proven build pipeline in-house, exact presets, design-system neutral | Own popup/focus layer; wrapper maintenance per framework | **Chosen** |

## 10. Success criteria
- All **M** requirements implemented, tested and documented; demo app covers every component.
- Size and performance targets (§6.5) met or revised with measurements.
- axe checks pass; keyboard-only walkthrough of every component documented.
- Angular wrapper works in two reference apps in CI: (a) standalone + zoneless + OnPush, (b) NgModule + zone.js + Default/Eager — both on Angular 22.
- A plain-HTML reference page using only the IIFE bundle works in CI.
- v1.0.0 of core, web and angular published to the Azure feed.

## 11. Decisions
All decided 2026-11-30 / 2026-12-01. Change only by updating this table and the affected requirements.

| # | Decision | Outcome | Reason |
|---|---|---|---|
| 1 | Package scope/name, registry | `@ensue/calendar-core`, `-web`, `-angular` (`-react` v1.x); Azure `ensue-packages`, restricted | Same as wysiwyg |
| 2 | Licence | `MIT` in `package.json`, published restricted | Same as wysiwyg; leaves open-sourcing possible |
| 3 | Test runner | Vitest (jsdom) + Playwright + axe | Same as wysiwyg; framework-neutral |
| 4 | Scheduler v1.0 scope | Syncfusion parity per §5.4.1: SC-13, SC-14, SC-15 promoted to M; SC-16 – SC-18 added as M; SC-19 S; SC-20 C | Drop-in replacement for `ejs-schedule` users |
| 5 | Popup positioning | `@floating-ui/dom`, compiled into core | Proven, ~3 KB gz, less risk than own code |
| 6 | First day of week default | **Sunday**, with `'locale'` option | Matches Syncfusion default and scout-web |
| 7 | Angular peer range | `^20 \|\| ^21 \|\| ^22`, built on 22 | Current + two previous majors; covers scout-web |
| 8 | Version line | Start `0.1.0`, `0.x` pre-releases per component, `1.0.0` at §10 | Pickers usable before the scheduler |

## 12. Risks
| Risk | Mitigation |
|---|---|
| Scheduler layout (overlaps, multi-day/all-day spans, DST) is the hardest part | Pure layout function with exhaustive tests; ship pickers first |
| No CDK: popup stacking and focus trap | Popover API for stacking, `@floating-ui/dom` for positioning; dedicated phase-2 task with dialog/scroll-container demo page and e2e tests |
| Syncfusion-parity scope makes the scheduler the longest phase (drag/resize especially) | Pure layout engine first; drag/resize built on the same layout; pickers ship as `0.x` meanwhile |
| Framework templates rendered into core-owned containers (change detection, cleanup) | Render-hook contract with cleanup return; Angular tests in both zone and zoneless reference apps |
| Light-DOM CSS collisions with host apps | `ec-` prefix, no element selectors, visual tests inside a reference app with a global stylesheet |
| Feature creep beyond the parity map | Requirements limited to §5 and §5.4.1; anything else goes to v1.x/v2 backlog |
| Accessibility gaps | ARIA patterns per component, axe in CI, keyboard spec per component |
| Consumers on different Angular majors | Peer range policy (PK-6), CI matrix |

## Sources
- `wysiwyg` monorepo (internal): `vite.config.ts`, `src/web-component.js`, `packages/*/package.json`, `packages/angular/scripts/generate-styles.js`, `ARCHITECTURE.md`
- [Syncfusion Community License](https://www.syncfusion.com/products/communitylicense)
- [Angular Material datepicker API](https://material.angular.io/components/datepicker/api)
- [angular-calendar](https://github.com/mattlewis92/angular-calendar)
- [MDN — Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API)
- [Floating UI](https://floating-ui.com/docs/getting-started)
- [Syncfusion Angular Scheduler — getting started (views)](https://help.syncfusion.com/scheduler-sdk/angular/schedule/getting-started)
