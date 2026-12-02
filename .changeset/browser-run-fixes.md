---
"@ensue/calendar-core": patch
---

Fixes from the first real-browser test run: `name` reflects to the attribute so form-associated pickers submit
their value; clicking an outside year in the decade view no longer switches decade before the click lands; typed
parse errors show immediately; grid names no longer include the drill-up hint; scheduler events take their
accessible name from their content (axe `label-content-name-mismatch`), event text colour is picked by contrast
for category colours; host-page `letter-spacing` / `text-transform` no longer leak into components; typed AM/PM
accepts ASCII `am`/`pm` and no-break spaces in any locale.
