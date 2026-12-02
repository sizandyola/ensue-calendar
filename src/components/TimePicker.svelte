<script lang="ts">
  /**
   * <ensue-time-picker> (PRD TP-1, TP-2, TP-4). Value is a `Date`; picking a time keeps the date part of the
   * current value (or today). `min`/`max` compare the time of day. 12/24-hour display follows `format`.
   */
  import PickerShell from "./ui/PickerShell.svelte";
  import TimeList from "./ui/TimeList.svelte";
  import { resolveConfig } from "./config.svelte";
  import type { ElementContext } from "../elements/base";
  import type { CalendarTheme } from "../types";
  import type { CalendarConfigInput } from "../lib/config";
  import { formatLabel } from "../lib/config/labels";
  import { startOfDay, withTime } from "../lib/date/math";
  import { formatDate, parseDate } from "../lib/format/pattern";
  import { toISOLocalString } from "../lib/format/iso";
  import { validateTime, type TimeValidity } from "../lib/time";

  let props: ElementContext & {
    value: Date | null;
    min: Date | null;
    max: Date | null;
    step: number;
    placeholder?: string;
    format?: string;
    panelClass?: string;
    disabled: boolean;
    required: boolean;
    name?: string;
    allowTyping: boolean;
    showClear: boolean;
    label?: string;
    inputId?: string;
    theme: CalendarTheme;
    locale?: string;
    firstDayOfWeek?: number | "locale";
    labels?: CalendarConfigInput["labels"];
    validity: TimeValidity;
  } = $props();

  const config = $derived(resolveConfig({ locale: props.locale, labels: props.labels }));
  const labels = $derived(config.labels);
  const pattern = $derived(props.format || config.timeFormat);
  const disabled = $derived(props.disabled || props.formDisabled);
  const fmt = (d: Date | null) => (d ? formatDate(d, pattern, config.locale) : "");

  let shell: { openPicker(): void; closePicker(r?: string): void; focusInput(): void } | undefined = $state();
  let listbox: HTMLElement | undefined = $state();
  /** The day whose slots are listed: the value's day, else today. */
  let day = $state(startOfDay(new Date()));

  export function openPicker() {
    shell?.openPicker();
  }
  export function closePicker(reason?: "select" | "escape" | "outside" | "api") {
    shell?.closePicker(reason);
  }
  export function focusInput() {
    shell?.focusInput();
  }

  // min/max are times of day: project them onto the listed day.
  const minOnDay = $derived(props.min ? withTime(day, props.min) : null);
  const maxOnDay = $derived(props.max ? withTime(day, props.max) : null);

  function report(v: TimeValidity) {
    const message = v.required
      ? labels.required
      : v.parse
        ? labels.invalidTime
        : v.min
          ? formatLabel(labels.timeTooEarly, { min: fmt(props.min) })
          : v.max
            ? formatLabel(labels.timeTooLate, { max: fmt(props.max) })
            : "";
    return {
      flags: { valueMissing: !!v.required, badInput: !!v.parse, rangeUnderflow: !!v.min, rangeOverflow: !!v.max },
      message: formatLabel(message),
    };
  }
</script>

<div class="ec-root ec-theme-{props.theme} ec-time-picker" class:ec-disabled={disabled} lang={config.locale}>
  <PickerShell
    bind:this={shell}
    ctx={props}
    value={props.value}
    {disabled}
    required={props.required}
    allowTyping={props.allowTyping}
    clearable={props.showClear}
    label={props.label}
    inputId={props.inputId}
    placeholder={props.placeholder ?? formatLabel(labels.selectTime)}
    popupLabel={formatLabel(labels.selectTime)}
    popupClass="ec-time-picker-popup {props.panelClass ?? ''}"
    toggleLabel={formatLabel(labels.openTimeList)}
    clearLabel={formatLabel(labels.clear)}
    toggleIcon="clock"
    format={fmt}
    parse={(text) =>
      parseDate(text, pattern, { locale: config.locale, reference: props.value ?? startOfDay(new Date()) })}
    validate={(value, parseError) =>
      validateTime(value, { min: props.min, max: props.max, required: props.required, parseError })}
    {report}
    serialize={toISOLocalString}
    equals={(a, b) => a.getTime() === b.getTime()}
    onopen={() => (day = startOfDay(props.value ?? new Date()))}
    initialFocus={() => listbox}
  >
    {#snippet popup(api)}
      <TimeList
        bind:listbox
        {day}
        step={props.step}
        format={pattern}
        locale={config.locale}
        min={minOnDay}
        max={maxOnDay}
        selected={props.value}
        label={formatLabel(labels.selectTime)}
        onselect={(d) => {
          api.commit(d);
          api.close("select");
        }}
      />
    {/snippet}
  </PickerShell>
</div>

<style>
  .ec-time-picker {
    display: inline-block;
    min-width: 140px;
  }
</style>
