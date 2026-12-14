# @ensue/calendar-web

Class-based JavaScript API for Ensue Calendar. Importing it registers the core elements and loads their CSS.

```ts
import { setCalendarDefaults, formatDate, CalendarComponent } from "@ensue/calendar-web";
import { lastHours, today, definePreset } from "@ensue/calendar-web/presets";

setCalendarDefaults({ locale: "en-GB", firstDayOfWeek: 1, labels: { today: "Today" } });
```

Component classes: `DatePicker`, `DateRangePicker`, `TimePicker`, `DateTimePicker`, `Scheduler` (see
`docs/components/`).

`@ensue/calendar-web/api` exports the same API without importing `@ensue/calendar-core/style.css`. Use it when
you load the styles yourself or your bundler cannot import CSS from JavaScript (e.g. Angular's webpack `browser`
builder). The Angular wrapper uses it and injects the styles at runtime.
