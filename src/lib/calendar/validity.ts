/**
 * Date field validity (PRD DP-3, WR-3). Mirrors the error keys Angular forms and `ElementInternals`
 * need: `required`, `parse` (typed text is not a date), `min`/`max` (calendar day outside the bounds),
 * `filter` (rejected by `dateFilter`).
 */
import { diffInCalendarDays } from "../date/math";
import type { DateConstraints } from "./month-grid";

export interface DateValidity {
  valid: boolean;
  required?: true;
  parse?: true;
  min?: true;
  max?: true;
  filter?: true;
}

export interface ValidateDateOptions extends DateConstraints {
  required?: boolean;
  /** The user typed text that could not be parsed. */
  parseError?: boolean;
}

export function validateDate(value: Date | null | undefined, options: ValidateDateOptions): DateValidity {
  const v: DateValidity = { valid: true };
  if (options.parseError) v.parse = true;
  else if (!value) {
    if (options.required) v.required = true;
  } else {
    if (options.min && diffInCalendarDays(value, options.min) < 0) v.min = true;
    if (options.max && diffInCalendarDays(value, options.max) > 0) v.max = true;
    if (options.dateFilter && !options.dateFilter(value)) v.filter = true;
  }
  v.valid = !(v.required || v.parse || v.min || v.max || v.filter);
  return v;
}

export function sameValidity(a: DateValidity, b: DateValidity): boolean {
  return (
    a.valid === b.valid &&
    a.required === b.required &&
    a.parse === b.parse &&
    a.min === b.min &&
    a.max === b.max &&
    a.filter === b.filter
  );
}
