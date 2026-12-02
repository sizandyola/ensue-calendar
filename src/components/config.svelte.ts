/**
 * Svelte bridge to the global defaults (PRD SH-1): reading `resolveConfig()` inside a `$derived` makes a
 * component re-render whenever `setCalendarDefaults()` runs (runtime language switch).
 */
import { resolveCalendarConfig, subscribeCalendarDefaults, type CalendarConfigInput } from "../lib/config";

let version = $state(0);
subscribeCalendarDefaults(() => {
  version++;
});

export function resolveConfig(overrides?: CalendarConfigInput) {
  void version; // dependency for $derived
  return resolveCalendarConfig(overrides);
}
