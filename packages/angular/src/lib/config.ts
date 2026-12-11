import {
  effect,
  InjectionToken,
  isSignal,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
  inject,
  DOCUMENT,
  type EnvironmentProviders,
  type Signal,
} from "@angular/core";
import { setCalendarDefaults, type CalendarConfigInput } from "@ensue/calendar-web/api";
import { injectEnsueCalendarStyles } from "./style-injector";

export type EnsueCalendarLabels = NonNullable<CalendarConfigInput["labels"]>;

/**
 * Labels for every Ensue Calendar component (PRD SH-1, WR-6). Provide a plain object, or a `Signal` to
 * switch language at runtime — e.g. with ngx-translate:
 *
 * ```ts
 * { provide: ENSUE_CALENDAR_LABELS, useFactory: () => {
 *     const t = inject(TranslateService);
 *     return toSignal(t.stream(["CAL.TODAY", "CAL.CLEAR"]).pipe(
 *       map((m) => ({ today: m["CAL.TODAY"], clear: m["CAL.CLEAR"] }))), { initialValue: {} });
 * } }
 * ```
 */
export const ENSUE_CALENDAR_LABELS = new InjectionToken<EnsueCalendarLabels | Signal<EnsueCalendarLabels>>(
  "ENSUE_CALENDAR_LABELS",
);

/**
 * App-wide defaults for Ensue Calendar (PRD WR-6): locale, first day of week, formats, labels.
 * Works in standalone (`bootstrapApplication` providers) and NgModule apps (`providers` of the root module).
 * `labels` may be a `Signal`; changes re-render every mounted component.
 */
export function provideEnsueCalendar(
  config: Omit<CalendarConfigInput, "labels"> & { labels?: EnsueCalendarLabels | Signal<EnsueCalendarLabels> } = {},
): EnvironmentProviders {
  const { labels, ...rest } = config;
  return makeEnvironmentProviders([
    ...(labels ? [{ provide: ENSUE_CALENDAR_LABELS, useValue: labels }] : []),
    provideEnvironmentInitializer(() => {
      injectEnsueCalendarStyles(inject(DOCUMENT));
      setCalendarDefaults(rest);
      const provided = inject(ENSUE_CALENDAR_LABELS, { optional: true });
      if (isSignal(provided)) {
        effect(() => setCalendarDefaults({ labels: provided() }));
      } else if (provided) {
        setCalendarDefaults({ labels: provided });
      }
    }),
  ]);
}
