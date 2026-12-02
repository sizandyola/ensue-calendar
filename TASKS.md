# Task tracker — `@ensue/calendar-*`

> Companion to [PRD.md](PRD.md) v0.4 (requirement IDs in brackets). Version 0.4, 2026-12-01.
> Self-contained: everything here happens in the `ensue-calendar` repository. App adoption lives in [ADOPTION-scout-web.md](ADOPTION-scout-web.md).

## How to use this file
- Each task is a checkbox. To close one, tick it and append the PR and date:
  `- [x] **1.1** … — #12, 2026-12-04`
- A task is **done** when its *Done when* is met, tests pass, `npm run check` and lint are clean, and the demo shows the feature in light and dark.
- Sizes: **S** ≤ 1 day · **M** 2–4 days · **L** 1–2 weeks (one developer, including tests and docs).
- `Deps` lists task IDs that must be closed first. Don't renumber tasks; add new ones at the end of a phase (e.g. `3.8`), and strike through (`~~…~~`) tasks that get dropped, with a reason.
- Update the phase status in the table below when a phase starts or finishes.
- Component phases (3–6) deliver end to end: Svelte component → custom element → Web class → Angular component → docs. A component can be released as a `0.x` pre-release when its phase closes.

## Progress
| Phase | Scope | Tasks | Status |
|---|---|---|---|
| 0 | Decisions | 6 | Done |
| 1 | Monorepo & tooling | 12 | 11/12 — 1.11 awaits the first CI run on GitHub |
| 2 | Core foundations | 10 | Done |
| 3 | Date picker | 7 | 6/7 — 3.7 awaits the pre-release publish |
| 4 | Date-range picker | 8 | Done (2026-12-02) |
| 5 | Time & date-time picker | 6 | Done (2026-12-02) |
| 6 | Scheduler (Syncfusion parity) | 23 | Done (2026-12-02) |
| 7 | Hardening & v1.0 release | 8 | Not started |
| — | v1.x / v2 backlog | 9 | — |

---

## Phase 0 — Decisions
- [x] **0.1** Package scope/name → `@ensue/calendar-core`, `-web`, `-angular` (`-react` later) [PRD §11-1] `S` — 2026-11-30
- [x] **0.2** Registry → Azure `ensue-packages` (restricted); licence → `MIT` [§11-1, §11-2, PK-7] `S` — 2026-12-01
- [x] **0.3** Angular peer range → `^20 || ^21 || ^22` (built on 22); version line → start `0.1.0`, `0.x` per component, `1.0.0` at release [§11-7, §11-8, PK-6, PK-10] `S` — 2026-12-01
- [x] **0.4** Popup positioning → `@floating-ui/dom`, compiled into core [§11-5, PK-4] `S` — 2026-12-01
- [x] **0.5** Scheduler scope → Syncfusion parity (PRD §5.4.1); first day of week → Sunday (+ `'locale'` option) [§11-4, §11-6] `S` — 2026-12-01
- [x] **0.6** Test runner → Vitest + Playwright (same as wysiwyg) [§11-3] `S` — 2026-11-30

## Phase 1 — Monorepo & tooling (mirror wysiwyg)
- [x] **1.1** Root workspace: `package.json` (npm workspaces `packages/*`, `type: module`, Node ^22.22.3/^24.15), Svelte 5 + Vite 8 + TypeScript 6.0, `svelte.config.js` with **runes on**, `tsconfig.json` with path aliases to each package [PK-1] `S` · Deps: 0.1 — 2026-12-01 (Node ^22.22.3 / ^24.15 (Angular 22 floor), TypeScript ~6.0 (Angular 22 + typescript-eslint ceiling), Vite 8, Svelte 5.59)
  - Done when: `npm install` and `npm run check` succeed on an empty skeleton
- [x] **1.2** Folder layout per PRD §8.1 (`src/components`, `src/components/ui`, `src/lib`, `src/elements`, `src/styles`, `src/types`, `src/entries`, `demo/`, `tests/`) `S` · Deps: 1.1 — 2026-12-01
  - Done when: layout committed with placeholder files
- [x] **1.3** Core build (`vite.config.ts`): ESM multi-entry (one per component + `presets` + `utils`, shared Svelte/floating-ui chunk; both are devDependencies bundled in), version `0.1.0` in all packages, IIFE `ensue-calendar.min.js` and UMD from `src/entries/standalone.ts`, single `style.css`; `packages/core/package.json` with `exports` for every entry and CSS [PK-2, PK-9] `M` · Deps: 1.2 — 2026-12-01 (element chunks emitted to `dist/elements/` so `sideEffects` keeps registration)
  - Done when: `npm run build:core` emits all entries; a hello-world element works from both ESM and IIFE
- [x] **1.4** Type emission: public types from `src/types` emitted to `packages/core/types` during `build:core`; wrappers resolve them through the npm workspace link [PK-8] `S` · Deps: 1.3 — 2026-12-01
  - Done when: `packages/core/types/index.d.ts` is generated, not hand-edited
- [x] **1.5** Web package scaffold: `packages/web` (Vite lib ES + CJS, `tsc` declarations, core marked external), `index.ts` side-effect imports core + CSS, re-exports types [PK-3, WR-1] `S` · Deps: 1.3 — 2026-12-01
  - Done when: `npm run build:web` emits `dist/index.{js,cjs,d.ts}`
- [x] **1.6** Angular package scaffold: `packages/angular` (`ng-package.json`, `tsconfig.lib.json` partial compilation, peer deps `^20 || ^21 || ^22`, `tslib`), `scripts/generate-styles.js` (core CSS → `styles-content.ts`), `style-injector.ts`, postbuild copy of `styles.css` + `package.json` exports fix [PK-3, PK-6, WR-8] `M` · Deps: 1.5 — 2026-12-01 (packages/angular is `private`; only `dist/` is published)
  - Done when: `npm run build:angular` emits FESM2022 with an empty public API and `styles.css`
- [x] **1.7** Root scripts as in wysiwyg: `dev`, `build`, `build:core|web|angular`, `check`, `type-check`, `test`, `test:run`, `test:e2e`, `clean` [PK-1] `S` · Deps: 1.6 — 2026-12-01
  - Done when: `npm run build` builds core → web → angular in order
- [x] **1.8** Demo playground (`index.html` + `demo/`) consuming source; one page per component; light/dark/auto toggle [QA-5, SH-6] `S` · Deps: 1.3 — 2026-12-01
  - Done when: `npm run dev` serves the demo
- [x] **1.9** Lint (ESLint flat config + `eslint-plugin-svelte` + angular-eslint for `packages/angular`), Prettier, commit conventions `S` · Deps: 1.1 — 2026-12-01
  - Done when: `npm run lint` clean
- [x] **1.10** Tests: Vitest (jsdom, `@testing-library/svelte`, coverage thresholds) and Playwright (web server = demo) with axe [QA-1, QA-3, QA-4] `S` · Deps: 1.8 — 2026-12-02 (first browser run: 68 e2e tests green on Chromium 158 (headless); `PW_CHROMIUM_PATH` lets Playwright use a local Chromium)
  - Done when: `npm run test:run` and `npm run test:e2e` green with sample tests; coverage gate active
- [ ] **1.11** CI: lint → check → unit tests → build all → bundle-size report [PF-1] → dependency check [PK-4] → e2e + axe; Angular reference apps (standalone + zoneless + OnPush; NgModule + zone.js + Eager) and plain-HTML IIFE page built and smoke-tested [QA-6, CO-1, CO-2, CO-3] `M` · Deps: 1.7, 1.10 — code done 2026-12-01: GitHub Actions (`.github/workflows/ci.yml`) as in wysiwyg; every non-browser step green locally; both reference apps build, standalone app smoke-tested in jsdom. **Open:** first CI run on `main` (needs the GitHub repo)
  - Done when: pipeline green on `main`
- [x] **1.12** Release tooling: Changesets (fixed versioning across packages), `publish:*` and `publish:local:*` (Verdaccio) scripts, README skeletons per package, CONTRIBUTING, `CLAUDE.md` and `ARCHITECTURE.md` for the repo [PK-5, PK-7] `S` · Deps: 0.2, 1.11 — 2026-12-01 (`npm run publish:dry` green; manual Release workflow needs `AZURE_ARTIFACTS_TOKEN` secret)
  - Done when: dry-run publish of all packages succeeds

## Phase 2 — Core foundations
- [x] **2.1** Date math on native `Date` in `src/lib/date`: start/end of day/week/month/year, add/diff, same-day, clamp, compare [SH-4] `M` · Deps: 1.10 — 2026-12-01 (DST tests forced to America/New_York in vitest.config.ts; 100 % line coverage)
  - Done when: ≥ 90 % coverage; DST tests [QA-2]
- [x] **2.2** Formatting & parsing: `Intl.DateTimeFormat` + pattern formats (`M/d/yyyy`, `MM/dd/yyyy hh:mm a`, …); ISO attribute parsing [SH-2, SH-4] `M` · Deps: 2.1 — 2026-12-01 (tokens yyyy yy MMMM MMM MM M dd d EEEE EEE HH H hh h mm m ss s a + quoted literals; lenient 1–2 digit input; ISO date-only/zone-less = local)
  - Done when: round-trip tests for every supported token
- [x] **2.3** Config & labels: `setCalendarDefaults()`, per-instance overrides, English `labels` defaults, reactive re-render on label change [SH-1, SH-2, SH-3] `S` · Deps: 2.2 — 2026-12-01 (plural-aware labels (`Intl.PluralRules`); demo page *Labels & locale*)
  - Done when: every visible string overridable; runtime language switch shown in demo
- [x] **2.4** Design tokens `--ec-*`, light/dark presets, `theme` (`light|dark|auto`), `ec-` scoped component CSS, `_theme.scss` mixin, inline SVG icon component [TH-1–TH-4, SH-6, A11Y-5] `M` · Deps: 1.3 — 2026-12-01 (contrast of 9 text/surface pairs ≥ 4.5:1 checked in both themes by tests/unit/tokens.test.ts; demo page *Design tokens*)
  - Done when: token reference page in demo; contrast checked
- [x] **2.5** Custom-element base class: declarative property table → `observedAttributes`, typed getters/setters, attribute parsing (bool/number/ISO date/JSON), `mount`/`unmount`, `createReactiveProps` in-place updates, guarded `customElements.define`, `CustomEvent` helper (`bubbles`, `composed`) [PRD §8.3, PK-9] `M` · Deps: 1.3 — 2026-12-01 (`defineCalendarElement()` + `COMMON_PROPS` (theme, locale, firstDayOfWeek, labels))
  - Done when: unit tests cover attribute ↔ property sync, re-connect, double registration
- [x] **2.6** Popup layer: Popover API (`popover="manual"`), internal `position()` helper on `@floating-ui/dom` (`flip`, `shift`, `offset`, `size`; `autoUpdate`), focus trap/restore, Esc and outside click [DP-7, CO-4, A11Y-3, PK-4, PRD §8.4] `M` · Deps: 2.5 — 2026-12-01 (demo page *Popup layer*; tests/e2e/popup.spec.ts green in Chromium)
  - Done when: demo page with Material-style overlay dialog, native `<dialog>` and scroll container; e2e tests for each
- [x] **2.7** `CalendarGrid` (month grid model + Svelte component): keyboard navigation, min/max/filter, today, selected, range preview, ARIA grid, live region [A11Y-1, A11Y-2, A11Y-4] `M` · Deps: 2.1, 2.4 — 2026-12-01
  - Done when: keyboard spec tests pass
- [x] **2.8** Preset library `src/lib/presets` → `@ensue/calendar-core/presets`: `lastHours(n)`, `today()`, `yesterday()`, `lastDays(n)`, `thisMonth()`, `lastMonth()`, `lastMonths(n)`, custom factory; overridable labels [RP-3, RP-9] `S` · Deps: 2.1 — 2026-12-01 (labels resolve at read time, so they follow a language switch)
  - Done when: exact-time tests (e.g. `lastHours(24)` = now − 24 h … now)
- [x] **2.9** Render-hook contract: `(ctx, host) => void | cleanup`, container lifecycle, cleanup on close/unmount, re-measure on content resize [PRD §8.5] `S` · Deps: 2.5 — 2026-12-01 (`HookSlot.svelte`; content-resize re-positioning via Floating UI `autoUpdate`)
  - Done when: unit tests with a plain-DOM hook
- [x] **2.10** Wrapper foundations: Web base class (`target` resolution, options → element properties, `on*` callbacks ↔ DOM events, `update()`, `destroy()`); Angular base (zone-outside creation, output re-entry, `markForCheck`, `provideEnsueCalendar` + `ENSUE_CALENDAR_LABELS`, template-to-hook adapter via `createEmbeddedView`) [WR-1, WR-2, WR-5, WR-6, CO-2] `M` · Deps: 1.6, 2.3, 2.9 — 2026-12-01 (both reference apps pass the hook and label smoke tests in Chromium)
  - Done when: unit tests for the Web base; an Angular test component renders an `ng-template` through a hook in both reference apps

## Phase 3 — Date picker
- [x] **3.1** `DatePicker.svelte` + `<ensue-date-picker>`: value, `change`/`input` events, `min`, `max`, `dateFilter`, `placeholder`, `format`, `startView`, `firstDayOfWeek`, `panelClass`, `disabled`, `required`, `name` [DP-1, DP-2] `M` · Deps: 2.6, 2.7 — 2026-12-02 (form-associated via ElementInternals (ISO value under `name`); 26 element tests)
  - Done when: element tests for every property and attribute
- [x] **3.2** Popup: Today, Clear, month → year → decade drill-up [DP-4, DP-5] `M` · Deps: 3.1 — 2026-12-02 (year/decade views in `PeriodGrid.svelte` + `lib/calendar/period-grid.ts`)
  - Done when: keyboard tests per view
- [x] **3.3** `allowTyping` with parse/min/max/required `validity` + `validitychange` [DP-3] `S` · Deps: 3.1, 2.2 — 2026-12-02 (`validity` `{ valid, required?, parse?, min?, max?, filter? }`; parse errors keep the typed text)
  - Done when: validation tests
- [x] **3.4** Events `open`, `close`; methods `open()`, `close()`, `focus()` [DP-6] `S` · Deps: 3.1 — 2026-12-02 (`close` detail `{ reason }`)
  - Done when: event tests
- [x] **3.5** Web class `DatePicker` [WR-1] `S` · Deps: 3.4, 2.10 — 2026-12-02
  - Done when: class unit tests (create, setValue, update, destroy)
- [x] **3.6** Angular `ensue-date-picker-ng`: signal inputs, `[(value)]`, CVA + Validator, touched on close, NgModule export [WR-2–WR-4, WR-7] `M` · Deps: 3.5 — 2026-12-02 (reactive, template-driven and `[(value)]` forms pass in both reference apps in Chromium)
  - Done when: reactive + template-driven form tests; used in both reference apps
- [ ] **3.7** Docs: demo page, API reference (element / Web / Angular), examples; publish `0.x` pre-release `S` · Deps: 3.6 — docs/components/date-picker.md, demo page and e2e spec done 2026-12-02. **Open:** `0.x` pre-release on the feed (needs feed credentials; `npm run changeset:version` then publish)
  - Done when: published in demo; pre-release on the feed

## Phase 4 — Date-range picker
- [x] **4.1** `DateRangePicker.svelte` + `<ensue-date-range-picker>`: `{ start, end }` value [RP-1] `M` · Deps: 2.6, 2.7 — 2026-12-02 (value attribute as ISO interval or JSON; tuple accepted on assignment; form-associated (local ISO interval))
  - Done when: element tests
- [x] **4.2** Two-month custom range with hover preview, Apply/Cancel, min/max/filter, keyboard range selection [RP-2, RP-10] `L` · Deps: 4.1 — 2026-12-02 (linked months; preview shared between both grids (`CalendarGrid` `preview` is bindable); custom ranges cover whole days)
  - Done when: keyboard + boundary tests
- [x] **4.3** Presets panel: list + "Custom range", opens on the list when value came from a preset, exact ranges at click time [RP-3, RP-5] `M` · Deps: 4.2, 2.8 — 2026-12-02
  - Done when: preset tests
- [x] **4.4** `change` detail `{ value, presetId, source }`, active-preset label, `open()/close()`, `openOnFocus` [RP-4, RP-6, RP-7] `S` · Deps: 4.3 — 2026-12-02 (`presetId` is a writable property so apps can restore a preset selection)
  - Done when: event payload tests
- [x] **4.5** Optional time-of-day in custom range [RP-8] `M` · Deps: 4.2, 5.1 — 2026-12-02 (`with-time`, `time-step`, `time-format`; start/end selects, end defaults to end of day)
  - Done when: behind an option, tested
- [x] **4.6** Web class `DateRangePicker` + tuple adapter; `presets` re-export from `@ensue/calendar-web/presets` [WR-1, RP-1, RP-9] `S` · Deps: 4.4, 2.10 — 2026-12-02 (`valueFormat: "tuple"`)
  - Done when: class unit tests
- [x] **4.7** Angular `ensue-date-range-picker-ng`: `[(value)]`, `(rangeChange)`, CVA, tuple adapter; re-export presets from the main entry [WR-2–WR-4, RP-9] `M` · Deps: 4.6 — 2026-12-02 (`[(value)]` + `[(presetId)]`, `valueFormat`; passes in both reference apps in Chromium)
  - Done when: form tests; used in both reference apps
- [x] **4.8** Docs + examples (with and without presets, two pickers side by side for comparisons) `S` · Deps: 4.7 — 2026-12-02 (docs/components/date-range-picker.md; demo page with the scout-web preset set and a two-picker comparison)
  - Done when: published in demo

## Phase 5 — Time & date-time picker
- [x] **5.1** `TimePicker.svelte` + `<ensue-time-picker>`: `step` (default 30), 12/24 h, min/max [TP-1, TP-2] `M` · Deps: 2.2, 2.6 — 2026-12-02 (`TimeList.svelte` listbox (↑↓, PageUp/PageDown = 1 h, Home/End, digit type-ahead); time-of-day min/max; `HH:mm` attributes)
  - Done when: keyboard + step tests
- [x] **5.2** `DateTimePicker.svelte` + `<ensue-date-time-picker>`: calendar + time list in one popup [TP-3] `M` · Deps: 3.1, 5.1 — 2026-12-02 (pick a day → focus moves to the time list → pick a time commits; exact min/max)
  - Done when: element tests
- [x] **5.3** Typing support [TP-4] `S` · Deps: 5.2, 3.3 — 2026-12-02 (shared `PickerShell` for date/time/date-time pickers)
  - Done when: validation tests
- [x] **5.4** Web classes `TimePicker`, `DateTimePicker` [WR-1] `S` · Deps: 5.2, 2.10 — 2026-12-02
  - Done when: class unit tests
- [x] **5.5** Angular `ensue-time-picker-ng`, `ensue-date-time-picker-ng` with CVA [WR-2–WR-4] `M` · Deps: 5.4 — 2026-12-02 (time: `timeChange`, `ensueTime*` errors; date-time: `dateChange`, `ensueDate*` errors; passes in both reference apps in Chromium)
  - Done when: form tests
- [x] **5.6** Docs + examples `S` · Deps: 5.5 — 2026-12-02 (docs/components/time-picker.md; demo pages for both)
  - Done when: published in demo

## Phase 6 — Scheduler
- [x] **6.1** `CalendarEvent<T>` model, `eventMapper`, visible-range calculation [SC-3] `S` · Deps: 2.1 — 2026-12-02 (`normalizeEvents`, `eventMapper`, `visibleRange` / `navigateDate` in `src/lib/scheduler`)
  - Done when: unit tests
- [x] **6.2** Pure layout engine in `src/lib/scheduler`: overlapping timed events (columns), multi-day/all-day spans, midnight-to-midnight timed events stay timed, DST days [SC-4, SC-5, SC-11, QA-2] `L` · Deps: 6.1 — 2026-12-02 (wall-clock positioning (uniform grid on DST days); >24 h and all-day → all-day row; 22 layout tests)
  - Done when: exhaustive layout tests
- [x] **6.3** `<ensue-scheduler>` shell + toolbar: prev/next/title-with-calendar/Today/view switcher (Day, Week, Work Week, Month, Agenda), `view`/`date` + change events, `views`, `defaultView` (default Week), toolbar render hook, sizing [SC-1, SC-2, SC-12] `M` · Deps: 2.7, 2.9, 6.1 — 2026-12-02 (navigation tests for all five views; title opens a date navigator; `rangechange` also on first render)
  - Done when: navigation tests per view
- [x] **6.4** Month view: week rows, first day of week, today, chips, "+N more" day list, spans [SC-4] `L` · Deps: 6.2, 6.3 — 2026-12-02 (screenshot baselines committed (tests/e2e/scheduler.spec.ts-snapshots))
  - Done when: visual snapshots
- [x] **6.5** Week + Day views: slots, all-day row, current-time line, scroll to working hours, side-by-side overlaps [SC-5] `L` · Deps: 6.2, 6.3 — 2026-12-02 (screenshot baselines committed)
  - Done when: visual snapshots
- [x] **6.6** Agenda view [SC-6] `M` · Deps: 6.3 — 2026-12-02 (screenshot baselines committed)
  - Done when: visual snapshots
- [x] **6.7** Quick popups (cell + event) with render-hook overrides and typed context; re-position on content resize [SC-7] `M` · Deps: 2.6, 2.9, 6.4 — 2026-12-02 (cell popup (title + Save / More details), event popup (Edit / Delete / Close), "+N more" day list; `cellPopup` / `eventPopup` hooks)
  - Done when: hook override tests
- [x] **6.8** Editor dialog: required title, start/end date-time pickers, all-day toggle, location, description, extension hook, full override hook; delete confirmation [SC-8, SC-9] `M` · Deps: 5.2, 6.7 — 2026-12-02 (native `<dialog>`; date pickers for all-day (inclusive end day); `editor` / `editorExtras` hooks; `confirmDelete` override)
  - Done when: validation + confirm tests
- [x] **6.9** Events `cellclick`, `eventclick`, `createrequest`, `updaterequest`, `deleterequest`, `viewchange`, `datechange`, `rangechange` [SC-10] `S` · Deps: 6.7, 6.8 — 2026-12-02 (`cellclick` / `eventclick` are cancelable; `updaterequest` carries `previous` and `action`)
  - Done when: payload tests
- [x] **6.10** Read-only mode: no create/edit/delete/drag UI; event popup shows details only [SC-15] `S` · Deps: 6.9 — 2026-12-02
  - Done when: tests
- [x] **6.11** Drag to move (all views except Agenda) and resize (Day/Week/Work Week, multi-day in Month); drag-select a cell range to create; `allowDragAndDrop` / `allowResizing`; drop → `updaterequest` [SC-13] `L` · Deps: 6.4, 6.5, 6.9 — 2026-12-02 (real mouse move/resize/select and touch drag pass in Chromium; keyboard alternative documented)
  - Done when: e2e drag tests (mouse + touch); keyboard alternative documented
- [x] **6.12** Work Week view (`workDays`, default Mon–Fri), week numbers (`showWeekNumber`), per-event colour and `categories` [SC-14] `M` · Deps: 6.5 — 2026-12-02 (screenshot baselines committed)
  - Done when: visual snapshots
- [x] **6.13** Keyboard & screen-reader pass [A11Y-1–A11Y-4] `M` · Deps: 6.4–6.8 — 2026-12-02 (axe clean in month/week/day/agenda, light and dark; walkthrough in docs/components/scheduler.md)
  - Done when: walkthrough documented; axe clean
- [x] **6.14** Performance: 500 events in Month/Week, render only visible [PF-2] `S` · Deps: 6.4, 6.5 — 2026-12-02 (browser: Month ≈ 45 ms, Week ≈ 97 ms for 500 events (Chromium, headless); numbers in README)
  - Done when: numbers in README
- [x] **6.15** Web class `Scheduler` (options, render hooks as functions, `on*` callbacks) [WR-1] `S` · Deps: 6.9, 2.10 — 2026-12-02
  - Done when: class unit tests
- [x] **6.16** Angular `ensue-scheduler-ng`: `[(view)]`, `[(date)]`, outputs in camelCase (`createRequest`, …), template directives `ensueToolbar`, `ensueCellPopup`, `ensueEventPopup`, `ensueEditor`, `ensueEditorExtras`, `ensueEventTemplate`, `ensueCellTemplate`, `ensueDateHeader`, `ensueTooltip` with typed contexts [WR-2, WR-4, WR-5] `M` · Deps: 6.15, 6.19, 6.20 — 2026-12-02 (both reference apps (standalone/zoneless and NgModule/zone.js) pass the scheduler smoke test in Chromium)
  - Done when: template override tests in both reference apps (zone + zoneless)
- [x] **6.17** Docs + examples: CRUD wiring with a mock service (plain JS and Angular), custom popups, editor extension slot `M` · Deps: 6.16 — 2026-12-02 (docs/components/scheduler.md; demo page with in-memory CRUD service; Angular CRUD in the reference apps)
  - Done when: published in demo
- [x] **6.18** Host-CSS isolation check: scheduler and pickers inside a reference app with an aggressive global stylesheet [TH-3, PRD §12] `S` · Deps: 6.4 — 2026-12-02 (scheduler month/week and all four pickers identical under the hostile stylesheet)
  - Done when: visual snapshots unchanged
- [x] **6.19** Render hooks for event, cell and date-header content + `eventRendered(event, el)` [SC-17] `M` · Deps: 6.4, 6.5, 2.9 — 2026-12-02 (hook tests in every view; cell hook only rendered when set (perf))
  - Done when: hook tests in every view
- [x] **6.20** Event tooltip on hover/focus, `showTooltip`, tooltip hook [SC-18] `S` · Deps: 2.6, 6.4 — 2026-12-02 (tooltip never takes focus (`Popup` `autoFocus={false}`))
  - Done when: hover + keyboard-focus tests
- [x] **6.21** Time range and work hours: `startHour`/`endHour`, `workHours` shading, `showWeekend`, `timeScale { interval, slotCount }` [SC-16] `M` · Deps: 6.5 — 2026-12-02 (screenshot baselines committed)
  - Done when: visual snapshots for each option
- [x] **6.22** Limits: `minDate`/`maxDate`, per-event `isReadonly`, `blocked` ranges rejecting create/drop [SC-19] `M` · Deps: 6.11 — 2026-12-02
  - Done when: tests (S priority: may slip to v1.x without blocking 7.8)
- [x] **6.23** Parity check against PRD §5.4.1: demo page that rebuilds the scout-web Schedule setup (Month default, quick-info + editor templates, 30-min date-time pickers, CRUD) `S` · Deps: 6.16, 6.21 — 2026-12-02 (demo page *Scheduler: scout-web parity* (Month default, image quick-info, attachments in the editor, `MM/dd/yyyy hh:mm a` 30-min pickers, CRUD) with the parity checklist)
  - Done when: every v1.0 row of the parity map is shown in the demo

## Phase 7 — Hardening & v1.0 release
- [ ] **7.1** Visual regression baseline, light + dark, every component [QA-3] `M` · Deps: 3.7, 4.8, 5.6, 6.17
  - Done when: baseline committed
- [ ] **7.2** Size budgets enforced in CI per entry and wrapper [PF-1, PF-3] `S` · Deps: 7.1
  - Done when: budgets green or revised with data
- [ ] **7.3** Cross-browser check (Chrome, Edge, Firefox, Safari), incl. Popover API behaviour [CO-5] `S` · Deps: 7.1
  - Done when: issues fixed or logged
- [ ] **7.4** API review across element / Web / Angular: naming consistency, public surface frozen [PK-5] `S` · Deps: 7.1
  - Done when: review notes committed
- [ ] **7.5** Consuming guide (like wysiwyg `docs/CONSUMING_PACKAGES.md`): script tag, ESM, Web class, Angular (standalone + NgModule), theming, i18n `S` · Deps: 7.4
  - Done when: docs page
- [ ] **7.6** Migration guide "from commercial date/scheduler components" (concept mapping: presets, templates, CRUD events) `S` · Deps: 7.4
  - Done when: docs page
- [ ] **7.7** Release checklist (like wysiwyg `docs/RELEASE_CHECKLIST.md`) `S` · Deps: 1.12
  - Done when: checklist committed
- [ ] **7.8** Publish **v1.0.0** of core, web, angular [PRD §10] `S` · Deps: 7.1–7.7
  - Done when: packages installable from the feed

## v1.x / v2 backlog (not in v1.0 estimate)
- [ ] **B.1** React wrapper `@ensue/calendar-react`: components, controlled value, refs, render props via portals, `propsRef` handlers [WR-9]
- [ ] **B.2** Svelte library export [WR-10]
- [ ] **B.3** Inline calendar mode [DP-8]
- [ ] **B.4** RTL layout [SH-5]
- ~~**B.5** Work-week / week numbers / categories~~ — moved to v1.0 (6.12), decision 0.5
- ~~**B.6** Drag/resize~~ — moved to v1.0 (6.11), decision 0.5
- [ ] **B.7** SSR hydration polish for wrappers
- [ ] **B.8** Year view and Month-Agenda view [SC-20]
- [ ] **B.9** v2 candidates from the Syncfusion parity map: recurrence (RRULE), resources/grouping + timeline views, ICS/Excel export, print [PRD §5.4.1]

## Rough total
Phase 1–2: ~3–4 weeks (more than v0.2: own popup layer, element base, two wrapper scaffolds) · Pickers (3–5): ~4–5 weeks · Scheduler (6, full Syncfusion-parity scope incl. drag/resize): ~8–9 weeks · Hardening & release (7): ~1–2 weeks.
**≈ 16–20 developer-weeks** for v1.0. Pickers can ship as `0.x` pre-releases before the scheduler is finished.
