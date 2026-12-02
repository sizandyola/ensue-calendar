import "../styles/tokens.css";
import TimePicker from "../components/TimePicker.svelte";
import { defineCalendarElement, type PropSpec } from "./base";
import { coerceTime } from "../lib/time";

/**
 * <ensue-time-picker> (PRD TP-1, TP-2, TP-4). `value`, `min`, `max` attributes accept `HH:mm` (today) or ISO
 * date-times; properties take `Date`. `min`/`max` compare the time of day.
 */
const time = (v: unknown) => coerceTime(v);
export const tag = "ensue-time-picker";
export const Element = defineCalendarElement(tag, {
  component: TimePicker,
  formAssociated: true,
  props: {
    value: { type: "date", default: null, coerce: time } as PropSpec<Date | null>,
    min: { type: "date", default: null, coerce: time } as PropSpec<Date | null>,
    max: { type: "date", default: null, coerce: time } as PropSpec<Date | null>,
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
