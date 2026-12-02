import "../styles/tokens.css";
import DateRangePicker from "../components/DateRangePicker.svelte";
import { defineCalendarElement, type PropSpec } from "./base";
import { coerceRange } from "../lib/calendar/range";
import type { DateRange, RangePreset } from "../types";

/**
 * <ensue-date-range-picker> (PRD RP-1 – RP-10). `value` attribute: ISO interval `2026-03-01/2026-03-31`
 * (or JSON); property: `{ start, end }` (a `[start, end]` tuple is accepted too).
 */
export const tag = "ensue-date-range-picker";
export const Element = defineCalendarElement(tag, {
  component: DateRangePicker,
  formAssociated: true,
  props: {
    value: { type: "json", default: null, coerce: coerceRange } as PropSpec<DateRange | null>,
    presetId: {
      type: "string",
      default: null,
      coerce: (v) => (v === null || v === undefined || v === "" ? null : String(v)),
    } as PropSpec<string | null>,
    presets: {
      type: "json",
      default: [],
      attribute: false,
      coerce: (v) =>
        Array.isArray(v) ? (v as RangePreset[]).filter((p) => p && p.id && typeof p.range === "function") : [],
    } as PropSpec<RangePreset[]>,
    min: { type: "date", default: null } as PropSpec<Date | null>,
    max: { type: "date", default: null } as PropSpec<Date | null>,
    dateFilter: { type: "function", default: null, attribute: false } as PropSpec<((d: Date) => boolean) | null>,
    placeholder: { type: "string", default: undefined } as PropSpec<string | undefined>,
    format: { type: "string", default: undefined } as PropSpec<string | undefined>,
    panelClass: { type: "string", default: undefined } as PropSpec<string | undefined>,
    disabled: { type: "boolean", default: false, reflect: true },
    required: { type: "boolean", default: false },
    name: { type: "string", default: undefined, reflect: true } as PropSpec<string | undefined>,
    openOnFocus: { type: "boolean", default: false },
    showClear: { type: "boolean", default: false },
    withTime: { type: "boolean", default: false },
    timeStep: {
      type: "number",
      default: 30,
      coerce: (v) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 30;
      },
    } as PropSpec<number>,
    timeFormat: { type: "string", default: undefined } as PropSpec<string | undefined>,
    label: { type: "string", default: undefined } as PropSpec<string | undefined>,
    inputId: { type: "string", default: undefined } as PropSpec<string | undefined>,
  },
  readonly: { validity: { valid: true } },
  methods: { open: "openPicker", close: "closePicker", focus: "focusInput" },
});
