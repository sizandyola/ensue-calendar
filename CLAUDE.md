# CLAUDE.md

Guidelines for AI assistants working in the ensue-calendar repository.

## Project
- **What:** date, range, time, date-time pickers and a scheduler (Syncfusion-parity scope) — PRD.md is the spec,
  TASKS.md the tracker (tick tasks with PR + date), ADOPTION-scout-web.md the first consumer.
- **Stack:** Svelte 5 (runes) + TypeScript 6.0 + Vite 8, Vitest 5, Playwright, ng-packagr 22. Node 22.22.3+/24.15+.
- **Packages:** core (custom elements) → web (class API) → angular (components). Same pattern as the `wysiwyg` repo.

## Rules
- Read PRD requirement IDs before implementing; reference them in code comments and tests.
- Keep logic in `src/lib` (DOM-free) and test it there; components stay thin.
- Elements: `defineCalendarElement()` with a property table; components read config via `resolveConfig()` in
  `$derived`; visible strings only from `config.labels` (+ `formatLabel`); popups via `Popup.svelte`; consumer
  templates via `HookSlot`. Reuse `CalendarGrid` rather than rendering months again.
- Single-value pickers build on `PickerShell` (field, typing, validity, forms, events); scheduler logic lives in
  `src/lib/scheduler`, views in `src/components/scheduler`. Use `$state.raw` for objects that are emitted.
- Never call `flushSync()` in `connectedCallback` (see ARCHITECTURE.md).
- Date tests run in America/New_York (forced in vitest.config.ts) so DST cases are real.
- No new runtime dependencies (PK-4). `@floating-ui/dom` and Svelte are bundled into core.
- Light DOM; style only through `ec-` classes and `--ec-*` tokens. No element selectors or resets.
- Adding an element module: update `ELEMENT_MODULE` + entries in `vite.config.ts`, core `exports`/`sideEffects`,
  `scripts/check-deps.mjs`, demo `pages.ts` (see ARCHITECTURE.md "Things that are easy to break").
- Angular wrapper: signal inputs (`input()`, `model()`, `output()`), OnPush, work outside the zone, call
  `injectEnsueCalendarStyles()`.
- Delete unused code completely; prefer editing existing files.

## Commands
```bash
npm run dev | build | check | type-check (after build) | lint | test:run | test:coverage
npm run test:e2e        # needs build:core + playwright chromium
npm run ref && npm run test:ref   # Angular reference apps
npm run size | check:deps | publish:dry | clean
```
