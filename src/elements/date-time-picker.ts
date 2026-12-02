import "../styles/tokens.css";
import DateTimePicker from "../components/DateTimePicker.svelte";
import { defineCalendarElement, type PropSpec } from "./base";

/** <ensue-date-time-picker> (PRD TP-3, TP-4). Dates as ISO date-time attributes; properties take `Date`. */
export const tag = "ensue-date-time-picker";
export const Element = defineCalendarElement(tag, {
  component: DateTimePicker,
  formAssociated: true,
  props: {
    value: { type: "date", default: null } as PropSpec<Date | null>,
    min: { type: "date", default: null } as PropSpec<Date | null>,
    max: { type: "date", default: null } as PropSpec<Date | null>,
    dateFilter: { type: "function", default: null, attribute: false } as PropSpec<((d: Date) => boolean) | null>,
    step: {
      type: "number",
      default: 30,
      coerce: (v) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 30;
      },
    } as PropSpec<number>,
    placeholder: { type: "string", default: undefined } as PropSpec<string | undefined>,
    format: { type: "string", default: undefined } as PropSpec<string | undefined>,
    timeFormat: { type: "string", default: undefined } as PropSpec<string | undefined>,
    panelClass: { type: "string", default: undefined } as PropSpec<string | undefined>,
    disabled: { type: "boolean", default: false, reflect: true },
    required: { type: "boolean", default: false },
    name: { type: "string", default: undefined, reflect: true } as PropSpec<string | undefined>,
    allowTyping: { type: "boolean", default: false },
    showClear: { type: "boolean", default: false },
    label: { type: "string", default: undefined } as PropSpec<string | undefined>,
    inputId: { type: "string", default: undefined } as PropSpec<string | undefined>,
  },
  readonly: { validity: { valid: true } },
  methods: { open: "openPicker", close: "closePicker", focus: "focusInput" },
});
