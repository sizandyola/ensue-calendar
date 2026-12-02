# Changesets

Every PR that changes a published package adds a changeset: `npm run changeset`.
All three packages are versioned together (`fixed` in `config.json`, PRD PK-5).
Release: `npm run changeset:version` → commit → `npm run changeset:publish` (see docs/RELEASE.md).
