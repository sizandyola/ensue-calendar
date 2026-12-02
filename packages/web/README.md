# @ensue/calendar-web

Class-based JavaScript API for Ensue Calendar. Importing it registers the core elements and loads their CSS.

```ts
import { setCalendarDefaults, formatDate, CalendarComponent } from "@ensue/calendar-web";
import { lastHours, today, definePreset } from "@ensue/calendar-web/presets";

setCalendarDefaults({ locale: "en-GB", firstDayOfWeek: 1, labels: { today: "Today" } });
```

Component classes (`DatePicker`, `DateRangePicker`, `TimePicker`, `DateTimePicker`, `Scheduler`) arrive with
their phases (TASKS 3.5, 4.6, 5.4, 6.15).
