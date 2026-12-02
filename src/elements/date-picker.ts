import "../styles/tokens.css";
import DatePicker from "../components/DatePicker.svelte";
import { defineCalendarElement, type PropSpec } from "./base";

/** <ensue-date-picker> (PRD DP-1 – DP-7). Attributes are kebab-case; dates as ISO strings. */
export const tag = "ensue-date-picker";
export const Element = defineCalendarElement(tag, {
  component: DatePicker,
  formAssociated: true,
  props: {
    value: { type: "date", default: null } as PropSpec<Date | null>,
    min: { type: "date", default: null } as PropSpec<Date | null>,
    max: { type: "date", default: null } as PropSpec<Date | null>,
    dateFilter: { type: "function", default: null, attribute: false } as PropSpec<((d: Date) => boolean) | null>,
    placeholder: { type: "string", default: undefined } as PropSpec<string | undefined>,
    format: { type: "string", default: undefined } as PropSpec<string | undefined>,
    startView: { type: "enum", default: "month", values: ["month", "year", "multi-year"] },
    panelClass: { type: "string", default: undefined } as PropSpec<string | undefined>,
    disabled: { type: "boolean", default: false, reflect: true },
    required: { type: "boolean", default: false },
    name: { type: "string", default: undefined, reflect: true } as PropSpec<string | undefined>,
    allowTyping: { type: "boolean", default: false },
    showClear: { type: "boolean", default: false },
    showToday: { type: "boolean", default: true },
    label: { type: "string", default: undefined } as PropSpec<string | undefined>,
    inputId: { type: "string", default: undefined } as PropSpec<string | undefined>,
  },
  readonly: { validity: { valid: true } },
  methods: { open: "openPicker", close: "closePicker", focus: "focusInput" },
});
