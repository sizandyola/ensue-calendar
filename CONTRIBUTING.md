# Contributing

## Setup
1. Node.js 22.22.3+ or 24.15+ (`.nvmrc`), then `npm install`.
2. For e2e: `npx playwright install chromium`. Where that download is blocked, point Playwright at any recent
   Chromium with `PW_CHROMIUM_PATH=/path/to/chromium npm run test:e2e`.

### Screenshot baselines
`tests/e2e/*-snapshots/` holds the visual baselines (QA-3, TASKS 6.4–6.6, 6.12, 6.18, 6.21). They were generated
on Linux with Chromium 158. When a change is intentional, or CI's Chromium renders text differently, refresh them
with `npx playwright test --update-snapshots` on the CI image and commit the result.

## Workflow
1. Pick an open task in [TASKS.md](TASKS.md); branch from `main` as `task/<id>-<slug>` (e.g. `task/2.1-date-math`).
2. Build the change with tests. Before pushing:
   ```bash
   npm run lint && npm run format:check && npm run check && npm run test:run && npm run build && npm run type-check
   ```
3. If a published package changes, add a changeset: `npm run changeset`.
4. Open a PR to `main`. CI must be green (lint, checks, unit, build, deps/size, e2e, reference apps, publish dry run).
5. After merge, tick the task in TASKS.md with the PR number and date.

## Commit messages
[Conventional Commits](https://www.conventionalcommits.org/): `feat(date-picker): …`, `fix(core): …`,
`docs: …`, `chore(ci): …`, `test: …`. Scope = package or component.

## Local registry testing
Run Verdaccio (`npx verdaccio`), then `npm run publish:local` and install from `http://localhost:4873`.

## Code guidelines
- Svelte 5 runes only (`$props`, `$state`, `$derived`); keep date/layout logic in `src/lib` (DOM-free, unit-tested).
- No new runtime dependencies (PRD PK-4). Styles use `ec-` classes and `--ec-*` tokens only (TH-2, TH-3).
- Delete unused code; no compatibility shims.
