---
"@ensue/calendar-core": minor
"@ensue/calendar-web": minor
"@ensue/calendar-angular": patch
---

Fixes from the scout-web adoption: new `@ensue/calendar-web/api` entry with the same API as the root entry but
without the stylesheet import, for bundlers that cannot import CSS from JavaScript (Angular's webpack `browser`
builder); the Angular wrapper now imports from it, so it builds in such apps. New core helper `toDateValue()`
(Date / ISO string / epoch ms → `Date | null`); the Angular date, time and date-time pickers use it in
`writeValue`, so a form model holding API strings or epoch ms shows its date instead of an empty field. The form
value itself is not rewritten until the user picks a date.
