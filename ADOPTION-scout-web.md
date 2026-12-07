# Adoption plan — scout-web-v2 → `@ensue/calendar-angular`

> App-specific companion to the package [PRD](PRD.md) and [TASKS](TASKS.md) (v0.4). The packages must not depend on anything here.
> Written 2026-11-30 against `task/version-upgrade` (Angular 22.3, Syncfusion EJ2 20.4). Updated for the Svelte-core + Angular-wrapper architecture (v0.3).
> scout-web consumes **`@ensue/calendar-angular`** only; it pulls in `@ensue/calendar-web` and `@ensue/calendar-core` transitively.
> **How-to (install from tarballs, setup, theming, translations, per-screen code, cheat sheet): [docs/INTEGRATION.md](docs/INTEGRATION.md).**

## Why
- No Syncfusion licence → fixed trial banner hides the header/logout on every page with a picker or the scheduler ([KnownBugs T8](../../KnownBugs.md)), a release blocker.
- Range-picker presets lose their time of day; the app compensates in `IsUtilities.getSelectedDate`, which causes [KnownBugs F19](../../KnownBugs.md).
- ~3.6 MB of Syncfusion source in the build, `src/scss/vendors/_syncfusion-default.scss` (2,890 lines incl. icon font) + `_syncfusion.scss` (816 lines), and DOM-level hacks in the Schedule page.

## Current usage → package mapping

| Screen | Today | Package component | Notes |
|---|---|---|---|
| Download (`download.component.html`) | 2 × `ejs-datepicker` (`startDate`, `endDate`) | `ensue-date-picker-ng` | reactive form, `Date` values (CVA, WR-3) |
| GDU dialog (`add-gdu.component.html`) | 2 × `ejs-datepicker` (`whenBegin`, `whenEnd`), `cssClass="datepicker-with-position-fixed"` | `ensue-date-picker-ng` | inside `MatDialog`; popup in top layer, so the `position-fixed` class goes (PRD DP-7, §8.4) |
| Soil Moisture Parameter dialog (`add-soil-moisture.component.html`) | 2 × `ejs-datepicker` | `ensue-date-picker-ng` | |
| Irrigation Profile dialog (`add-irrigation-profile.component.html`) | 2 × `ejs-datepicker` with `min`, `max`, `allowEdit=false`, `showClearButton` | `ensue-date-picker-ng` `[min] [max] [showClear]` | typing off = package default |
| Scout chart (`scout-chart-control.component.*`) | `ejs-daterangepicker`, 12 presets + Custom Range, `(focus)` → `.show()`, `(change)` → `IsUtilities.getSelectedDate` | `ensue-date-range-picker-ng` + presets re-exported from `@ensue/calendar-angular` (`lastHours(1/3/6/12/24/48)`, `today`, `yesterday`, `lastDays(7)`, `thisMonth`, `lastMonth`, `lastMonths(3)`) with `[openOnFocus]="true"` | keep `whenFrom`/`whenTo` URL format; delete `getSelectedDate` and `getEJSDateFilterOptions` |
| Advanced compare (`advanced-chart-view.component.*`) | 1 picker with the same presets, or 2 plain pickers (date-vs-date) | `ensue-date-range-picker-ng` | range1/range2 via `AdvancedCompareService` |
| Notifications (`notification-list.component.html`) | picker inside an HTML comment (dead); `DateRangePickerModule` still imported | — | delete block + import |
| Schedule (`schedule.component.html`, `i-s-schedule.component.ts`) | `ejs-schedule` Day/Week/Month(default)/Agenda, custom quick-info + editor templates, `actionComplete` CRUD, imperative `DateTimePicker` (30-min, `MM/dd/yyyy hh:mm a`), `ej2_instances` popup patch, midnight +1 s hack | `ensue-scheduler-ng` with `[eventMapper]` (`OccasionModel` → `CalendarEvent`), `(createRequest)/(updateRequest)/(deleteRequest)` → `OccasionService`, `ensueEventPopup` template (image thumbnail), `ensueEditorExtras` template (`nico-file-upload`) | removes all hacks; add the first spec for this page |

Modules importing Syncfusion: `IsCommonModule`, `DerivedDataModule`, `DownloadModule`, `NotificationModule`, `ScoutModule`, `ISScheduleModule` → replace with `EnsueCalendarModule` (WR-7) where needed.

App constraints the packages must meet (already PRD requirements):
| Constraint | PRD |
|---|---|
| Angular 22, NgModule-based (`standalone: false`) | PK-6, WR-7, CO-3 |
| zone.js with `ChangeDetectionStrategy.Eager` | CO-2, CO-3 |
| Popups inside `MatDialog`; no Material theme | DP-7, CO-4, TH-2 |
| Light/dark via `html.theme-light/theme-dark` and the `themify` mixin | TH-1, TH-3 |
| English via ngx-translate | SH-1, WR-6 |
| Global app styles must not break the components (light DOM) | TH-3, task 6.18 |

## Adoption tasks
> Tick and append PR + date when closed, as in [TASKS.md](TASKS.md). "Needs package" refers to the TASKS phase that must be released first.

- [ ] **A0** Decide on a Syncfusion Community License as a stop-gap release unblocker `S`
  - Done when: decision recorded
- [ ] **A1** Install `@ensue/calendar-angular` from the Azure feed (`.npmrc`); `provideEnsueCalendar` / `ENSUE_CALENDAR_LABELS` wired to ngx-translate; one SCSS file mapping `themify` colours to `--ec-*` for `theme-light` / `theme-dark` `S` · Needs: Phase 3 (`0.x` date picker)
  - Done when: pickers match current look in both themes
- [ ] **A2** Migrate Download, GDU, Soil Moisture, Irrigation Profile date pickers; remove `DatePickerModule` from 3 modules and the `datepicker-with-position-fixed` workaround `M` · Needs: Phase 3
  - Done when: values sent to the API unchanged; pickers correct inside dialogs
- [ ] **A3** Migrate scout chart + advanced compare range pickers; remove `getSelectedDate`/`getEJSDateFilterOptions`; update specs `M` · Needs: Phase 4
  - Done when: URL/back button unchanged; F19 not reproducible
- [ ] **A4** Delete dead notification picker; remove `DateRangePickerModule` from 2 modules `S`
  - Done when: no `ejs-daterangepicker` left
- [ ] **A5** Rewrite Schedule page on `ensue-scheduler-ng`; map `OccasionModel`; keep image load/upload; remove hacks and view providers; add `i-s-schedule.component.spec.ts` `L` · Needs: Phase 6
  - Done when: create/edit/delete/image work on dev API
- [ ] **A6** Uninstall `@syncfusion/*`; delete both Syncfusion SCSS files and `.e-*` rules in `_reading-card`, `_irrigation-profile`, `_common`, `_derrived-data`, `_download`, `_calendar` `M`
  - Done when: no Syncfusion in `package.json` or bundle
- [ ] **A7** QA as in the Angular upgrade (4 builds, lint 27, specs, light/dark measurements, popups in dialogs, sign-in); bundle ≤ 7.35 MB `M`
  - Done when: results recorded
- [ ] **A8** Docs: CLAUDE.md (drop the T8 release rule), DependencyMatrix, Schedule/ScoutChart/Theming, KnownBugs (close T8, F19) `S`
  - Done when: wiki matches code

Order: A1–A4 can ship as soon as the pickers exist (banner then remains only on `/schedule`); A5–A8 after the scheduler.

## App-specific open questions
1. Is every user's time local, and is the API's occasion `when` UTC? (The packages do not convert time zones.)
2. ~~First day of week~~ → package default is Sunday, same as today. No app change.
3. ~~Scheduler extras~~ → package targets Syncfusion parity (PRD §5.4.1), so drag/resize, work week etc. are available. Decide per screen whether to switch them on; set `defaultView="month"` to keep today's default.
4. ~~Angular peer range~~ → `^20 || ^21 || ^22` covers scout-web's Angular 22.
