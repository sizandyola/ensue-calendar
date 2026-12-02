# @ensue/calendar-core

Ensue Calendar custom elements, built from Svelte 5. Light DOM, themable via `--ec-*` CSS custom properties.

```ts
import "@ensue/calendar-core/date-picker";        // registers <ensue-date-picker> only
import "@ensue/calendar-core/style.css";
// or everything: import "@ensue/calendar-core";
```

| Entry | Contents |
|---|---|
| `@ensue/calendar-core` | Registers every element; public types and utilities |
| `/date-picker`, `/date-range-picker`, `/time-picker`, `/date-time-picker`, `/scheduler` | One element each |
| `/presets` | Range presets (side-effect free) |
| `/utils` | Date utilities (side-effect free) |
| `/style.css` | Styles and design tokens |
| `/theme.scss` | Optional `ec-theme($map)` Sass mixin |
| `dist/ensue-calendar.min.js` | IIFE for `<script>` tags; API on `window.EnsueCalendar` |

Status: `0.x` — elements are placeholders until their phase in TASKS.md lands.
