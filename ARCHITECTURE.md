# Architecture

Ensue Calendar follows the `wysiwyg` monorepo pattern: a Svelte core compiled to custom elements, with thin
framework wrappers on top. Design rationale lives in [PRD.md §8](PRD.md); this file describes what is in the repo.

## Packages and dependency chain
```
@ensue/calendar-core      Svelte 5 → custom elements   (Vite lib: ESM per component + IIFE + UMD, style.css, types)
        ↓
@ensue/calendar-web       class-based JS API            (Vite lib: ES + CJS, tsc declarations)
        ↓
@ensue/calendar-angular   Angular components            (ng-packagr: FESM2022, partial compilation)
```
Each wrapper marks its upstream package as external. Svelte and `@floating-ui/dom` are compiled into core, so
published packages have no third-party runtime dependencies (`tslib` excepted for Angular).

## Repository layout
```
src/                      Svelte source, built into packages/core
  components/             Svelte components
    config.svelte.ts      reactive bridge to the global defaults (runtime language switch)
    DatePicker.svelte     <ensue-date-picker>
    DateRangePicker.svelte <ensue-date-range-picker>
    TimePicker.svelte     <ensue-time-picker>
    DateTimePicker.svelte <ensue-date-time-picker>
    scheduler/            <ensue-scheduler>: Scheduler (state, popups, editor wiring), Toolbar, MonthView,
                          TimeGridView (day/week/work week), AgendaView, Editor, EventContent, drag.ts, context.ts
    ui/                   internal building blocks: PickerShell (single-value picker logic: field, typing,
                          validity, form value, events), PickerField, TimeList, CalendarGrid, PeriodGrid, Popup
                          (+ popup/ position, focus, action), HookSlot (render hooks), Icon, Placeholder
  elements/               base.ts (defineCalendarElement + COMMON_PROPS); <component>.ts files register elements
  lib/                    DOM-free TypeScript, unit-tested without rendering
    date/                 date math on native Date (DST-safe)
    format/               pattern format/parse, ISO attribute parsing, cached Intl helpers
    config/               setCalendarDefaults, per-instance resolution, labels + formatLabel
    calendar/             month-grid and year/decade models, keyboard models, date and range validity, range helpers
    presets/              range presets (RP-3, RP-9)
    time/                 time slots, time-of-day helpers, time / date-time validity
    scheduler/            event model + mapping, visible ranges, layout engine (timed columns, spans, agenda),
                          edit helpers (move/resize/limits)
  styles/                 tokens.css (all --ec-* tokens, light/dark/auto, shared .ec-button etc.), _theme.scss
  types/                  Public types (incl. RenderHook) — single source, emitted to packages/core/types
  entries/                ESM entry per component, index (all), standalone (IIFE/UMD)
  index.ts                Public side-effect-free API (types + utils)
packages/core|web|angular Package manifests, wrapper sources, build output
demo/ + index.html        Playground (`npm run dev`)
tests/unit                Vitest (jsdom)
tests/e2e                 Playwright + axe against the demo and the plain-HTML page
tests/e2e-ref             Playwright smoke tests for the Angular reference apps
reference-apps/           plain-html (IIFE), angular-standalone (zoneless/OnPush), angular-ngmodule (zone.js/Eager)
scripts/                  Build helpers, size report, dependency check, packing for reference apps
```

## Build pipeline
```
npm run build
├── build:core     vite build                → packages/core/dist/*.js (ESM entries, elements/, chunks/), style.css
│                  vite build --mode bundle  → ensue-calendar.min.js (IIFE), ensue-calendar.umd.js
│                  tsc -p tsconfig.types.json → packages/core/types
│                  copy-core-assets          → packages/core/scss/_theme.scss
├── build:web      vite build + tsc declarations (CSS imports stripped from .d.ts)
└── build:angular  prebuild: core style.css → src/lib/styles-content.ts
                   ng-packagr → dist/ ; postbuild: styles.css, drop sideEffects/private from dist/package.json
```

## Scheduler
Pure layout (`src/lib/scheduler`) positions events; the views only render. Timed events are positioned by
wall-clock minutes so DST days keep a uniform grid. The scheduler never mutates events: user actions become
`createrequest` / `updaterequest` / `deleterequest`. Interaction state (`quick`, `editing`, drag) uses
`$state.raw` so emitted events are plain objects, not Svelte proxies. Month bars live in the cell where they
start (ARIA grid rows contain only gridcells) and extend across the following cells.

## Things that are easy to break
- **`sideEffects` in core.** Element registration lives in `dist/elements/*.js` chunks (named by `vite.config.ts`).
  If a registering file is not listed, bundlers (incl. the Angular builder) silently drop the elements.
  `npm run check:deps` fails when that happens.
- **CSS in Angular apps.** The Angular builder does not link CSS imported from library JS, so the Angular package
  injects `ENSUE_CALENDAR_STYLES` at runtime (`injectEnsueCalendarStyles`), as wysiwyg does. It imports
  `@ensue/calendar-web/api`, never the root entry: the root imports `style.css` from JS, which Angular's webpack
  `browser` builder cannot parse. Keep `api.js` and its shared `api-*` chunk in the web `sideEffects`.
- **Angular dist publishing.** `packages/angular` is `private`; only `packages/angular/dist` is published
  (`npm run publish:angular`).
- **No `flushSync()` in `connectedCallback`.** Elements may be connected while a host Svelte app (or our own
  scheduler editor) renders; flushing there breaks the inner app's reactivity. Element methods flush on demand.
  `tests/unit/host-svelte.test.ts` guards this.
- **New element modules** must be added to `ELEMENT_MODULE` in `vite.config.ts`, the entry map, the core
  `exports`/`sideEffects`, and `scripts/check-deps.mjs`.

## Custom elements
`defineCalendarElement(tag, { component, props, staticProps, methods })` (src/elements/base.ts) builds the element
class from a property table (`type`: string/boolean/number/date/json/enum, optional `attribute`, `values`,
`coerce`). It generates `observedAttributes` (kebab-case) and typed accessors, replays properties set before
upgrade, mounts the Svelte component into light DOM with `mount()`, keeps props in one `$state` object and updates
them in place, forwards `methods` to component exports, and gives the component `host` and `emit(name, detail)`
(bubbling, composed, cancelable `CustomEvent`). `COMMON_PROPS` (`theme`, `locale`, `firstDayOfWeek`, `labels`)
are added to every element. Properties do not reflect to attributes, except booleans marked `reflect` (`disabled`).
Further options: `readonly` (properties only the component changes, via `set`, e.g. `validity`),
`formAssociated` (ElementInternals passed as `internals`; `<fieldset disabled>` → `formDisabled`; form reset
restores the `value` attribute), `methods` as names or `{ elementMethod: "componentExport" }`.
Components change their own value with `set("value", v)` and then `emit("input"/"change")`.

## Configuration and labels
`setCalendarDefaults()` (src/lib/config) holds global locale, first day of week, formats, theme and labels;
components call `resolveConfig(overrides)` from `components/config.svelte.ts` inside `$derived`, so changing the
defaults re-renders every mounted element. Labels can be plain strings with `{placeholders}` or plural forms
(`Intl.PluralRules`). Presets read their labels when accessed, so they follow a language switch too.

## Popups
`Popup.svelte` + the `popup` action: rendered only while open, shown with the Popover API (`popover="manual"`,
top layer; fixed + `--ec-z-popup` fallback), positioned by `position()` on `@floating-ui/dom` (flip/shift/size,
`autoUpdate` incl. content resize), focus trap and restore, Esc handled on the popup (stopPropagation, so
surrounding CDK/native dialogs stay open) and outside-pointerdown dismissal. The popup stays inside the
component's `.ec-root` in the DOM, so theme tokens inherit.

## Render hooks
`RenderHook<C> = (context, container) => void | cleanup`. `HookSlot.svelte` runs a hook (or a fallback snippet),
re-runs it when the hook or context object changes, and calls the cleanup first and on unmount. Wrappers adapt
framework templates: Angular `createTemplateHook(templateRef)` renders an embedded view attached to
`ApplicationRef` and moves its root nodes into the container.

## Wrappers
- Web: `CalendarComponent` (packages/web/src/base.ts) — `target`, options → properties, `on*` → DOM events
  (handler gets `event.detail`), `update()`, `destroy()`, protected `call()`/`get()` for subclasses.
- Angular: `provideEnsueCalendar()` + `ENSUE_CALENDAR_LABELS` (object or Signal), `injectCalendarBridge()`
  (`outside`, `inside`, `emit` with zone re-entry + `markForCheck`), `createTemplateHook()`.
