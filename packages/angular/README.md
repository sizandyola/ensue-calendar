# @ensue/calendar-angular

Angular components for Ensue Calendar (Angular 20, 21, 22 · standalone or NgModule · zone.js or zoneless).

```ts
import { provideEnsueCalendar, ENSUE_CALENDAR_LABELS } from "@ensue/calendar-angular";

// standalone: bootstrapApplication(App, { providers: [provideEnsueCalendar({ locale: "en-US", labels })] })
// NgModule:   @NgModule({ providers: [provideEnsueCalendar({ ... })] })
// `labels` may be a Signal (e.g. from ngx-translate via toSignal) to switch language at runtime.
```

Styles are injected at runtime by the components (no `angular.json` change). To use a global stylesheet instead,
add `@ensue/calendar-angular/styles.css` to your styles.

Components (`ensue-date-picker-ng`, …) arrive with their phases (TASKS 3.6, 4.7, 5.5, 6.16).
