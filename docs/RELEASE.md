# Release

All packages share one version (Changesets `fixed`, PRD PK-5/PK-10).

1. Make sure `main` is green and every merged change has a changeset.
2. `npm run changeset:version` — bumps versions, writes CHANGELOGs. Commit as `chore(release): vX.Y.Z`.
3. `npm run publish:dry` — check tarball contents.
4. Publish:
   - **CI:** run the *Release* workflow (needs the `AZURE_ARTIFACTS_TOKEN` repo secret), or
   - **Local:** `cp .npmrc.example .npmrc`, authenticate (`vsts-npm-auth -config .npmrc`), then `npm run publish:all`.
5. Tag `vX.Y.Z` (the workflow does this) and note the release in TASKS.md when it closes a phase.
