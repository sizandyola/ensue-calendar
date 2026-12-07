# Ensue Calendar

Licence-free, themable date/time pickers and an event scheduler, written once in **Svelte 5**, shipped as
**custom elements**, and wrapped for plain JavaScript and Angular.

| Package | What it is |
|---|---|
| [`@ensue/calendar-core`](packages/core) | Custom elements (`<ensue-date-picker>`, …), per-component ESM entries, IIFE/UMD bundle, CSS, types |
| [`@ensue/calendar-web`](packages/web) | Class-based JavaScript API on top of core |
| [`@ensue/calendar-angular`](packages/angular) | Angular components on top of web (Angular 20–22) |

> **Status:** `0.1.0` — feature complete for v1.0 scope (Phases 1–6): [date](docs/components/date-picker.md),
> [date range](docs/components/date-range-picker.md), [time and date-time](docs/components/time-picker.md) pickers and the
> [scheduler](docs/components/scheduler.md). Next: Phase 7 hardening and release.
> Plan: [PRD.md](PRD.md) · Progress: [TASKS.md](TASKS.md) · First adopter: [ADOPTION-scout-web.md](ADOPTION-scout-web.md)
> · **Adding it to an Angular app: [docs/INTEGRATION.md](docs/INTEGRATION.md)**

## Performance (PRD PF-2)
Scheduler with 500 events, only the visible range rendered: **Month ≈ 45 ms, Week ≈ 97 ms** to render in headless
Chromium (target < 100 ms; `tests/e2e/scheduler.spec.ts` logs `[PF-2] browser: …`). Pure layout < 100 ms in jsdom.

## Requirements
- Node.js **22.22.3+** or **24.15+** (Angular 22 tooling), npm 10+

## Quick start (development)
```bash
npm install
npm run dev          # playground at http://localhost:5173
npm run build        # core → web → angular
npm run test:run     # unit tests
```

## Commands
| Command | Does |
|---|---|
| `npm run dev` | Demo playground (one page per component, theme toggle) |
| `npm run build` | Build all packages (`build:core`, `build:web`, `build:angular`) |
| `npm run check` / `npm run type-check` | svelte-check / tsc (type-check needs a build first) |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run test:run` / `npm run test:coverage` | Vitest (jsdom) |
| `npm run test:e2e` | Playwright + axe + screenshots against the demo and fixture pages (`npx playwright install chromium` once, or set `PW_CHROMIUM_PATH` to a local Chromium; needs `build:core`) |
| `npm run ref` then `npm run test:ref` | Pack the packages, build both Angular reference apps, smoke-test them |
| `npm run size` | Bundle-size report against PRD PF-1 budgets |
| `npm run check:deps` | No extra runtime deps (PK-4); element registration covered by `sideEffects` (PK-9) |
| `npm run changeset` | Describe a change for the next release |
| `npm run publish:dry` | Build and dry-run publish all three packages |
| `npm run clean` | Remove all build output |

## Using the packages
```html
<!-- Script tag -->
<link rel="stylesheet" href="https://<cdn>/@ensue/calendar-core/dist/style.css" />
<script src="https://<cdn>/@ensue/calendar-core/dist/ensue-calendar.min.js"></script>
<ensue-date-picker theme="auto"></ensue-date-picker>
```
```ts
// ESM: load only what you use
import "@ensue/calendar-core/date-picker";
import "@ensue/calendar-core/style.css";
```
```ts
// Angular: importing the package registers the elements; styles are injected at runtime
import { EnsueCalendarModule, injectEnsueCalendarStyles } from "@ensue/calendar-angular";
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for how the packages are built, and [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow.
