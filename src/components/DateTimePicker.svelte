<script lang="ts">
  /**
   * <ensue-date-time-picker> (PRD TP-3, TP-4). Calendar and time list in one popup: pick a day (focus moves to
   * the time list), then a time to commit and close. `min`/`max` are exact instants; `dateFilter` disables days.
   * Default format: the global `dateTimeFormat` (e.g. `MM/dd/yyyy hh:mm a` for scout-web).
   */
  import { tick } from "svelte";
  import PickerShell from "./ui/PickerShell.svelte";
  import CalendarGrid from "./ui/CalendarGrid.svelte";
  import TimeList from "./ui/TimeList.svelte";
  import { resolveConfig } from "./config.svelte";
  import type { ElementContext } from "../elements/base";
  import type { CalendarTheme } from "../types";
  import type { CalendarConfigInput } from "../lib/config";
  import { formatLabel } from "../lib/config/labels";
  import { clampDate, startOfDay, startOfMonth, withTime } from "../lib/date/math";
  import { formatDate, parseDate } from "../lib/format/pattern";
  import { toISOLocalString } from "../lib/format/iso";
  import { validateDateTime } from "../lib/time";
  import type { DateValidity } from "../lib/calendar";

  let props: ElementContext & {
    value: Date | null;
    min: Date | null;
    max: Date | null;
    dateFilter: ((date: Date) => boolean) | null;
    step: number;
    placeholder?: string;
    format?: string;
    timeFormat?: string;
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
    validity: DateValidity;
  } = $props();

  const config = $derived(
    resolveConfig({
      locale: props.locale,
      firstDayOfWeek: props.firstDayOfWeek as CalendarConfigInput["firstDayOfWeek"],
      labels: props.labels,
    }),
  );
  const labels = $derived(config.labels);
  const pattern = $derived(props.format || config.dateTimeFormat);
  const listFormat = $derived(props.timeFormat || config.timeFormat);
  const disabled = $derived(props.disabled || props.formDisabled);
  const fmt = (d: Date | null) => (d ? formatDate(d, pattern, config.locale) : "");

  let shell: { openPicker(): void; closePicker(r?: string): void; focusInput(): void } | undefined = $state();
  let body: HTMLDivElement | undefined = $state();
  let listbox: HTMLElement | undefined = $state();
  let month = $state(startOfMonth(new Date()));
  let focused = $state(new Date());
  /** Day chosen in the calendar; the time list shows its slots. */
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

  function prepare() {
    const anchor = props.value ?? clampDate(new Date(), props.min, props.max);
    day = startOfDay(anchor);
    focused = day;
    month = startOfMonth(anchor);
  }

  async function pickDay(date: Date) {
    day = startOfDay(date);
    focused = day;
    await tick();
    listbox?.focus();
  }

  function report(v: DateValidity) {
    const message = v.required
      ? labels.required
      : v.parse
        ? labels.invalidDate
        : v.min
          ? formatLabel(labels.dateTooEarly, { min: fmt(props.min) })
          : v.max
            ? formatLabel(labels.dateTooLate, { max: fmt(props.max) })
            : v.filter
              ? labels.dateNotAllowed
              : "";
    return {
      flags: {
        valueMissing: !!v.required,
        badInput: !!v.parse,
        rangeUnderflow: !!v.min,
        rangeOverflow: !!v.max,
        customError: !!v.filter,
      },
      message: formatLabel(message),
    };
  }
</script>

<div class="ec-root ec-theme-{props.theme} ec-date-time-picker" class:ec-disabled={disabled} lang={config.locale}>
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
    placeholder={props.placeholder ?? formatLabel(labels.selectDateTime)}
    popupLabel={formatLabel(labels.selectDateTime)}
    popupClass="ec-date-time-picker-popup {props.panelClass ?? ''}"
    toggleLabel={formatLabel(labels.openCalendar)}
    clearLabel={formatLabel(labels.clear)}
    toggleIcon="calendar"
    format={fmt}
    parse={(text) => parseDate(text, pattern, { locale: config.locale })}
    validate={(value, parseError) =>
      validateDateTime(value, {
        min: props.min,
        max: props.max,
        dateFilter: props.dateFilter,
        required: props.required,
        parseError,
      })}
    {report}
    serialize={toISOLocalString}
    equals={(a, b) => a.getTime() === b.getTime()}
    onopen={prepare}
    initialFocus={() => body?.querySelector<HTMLElement>('button[tabindex="0"][data-date]')}
  >
    {#snippet popup(api)}
      <div bind:this={body} class="ec-date-time-body">
        <div class="ec-date-time-columns">
          <CalendarGrid
            {config}
            bind:month
            bind:focusedDate={focused}
            selected={day}
            min={props.min}
            max={props.max}
            dateFilter={props.dateFilter}
            onselect={pickDay}
          />
          <TimeList
            bind:listbox
            {day}
            step={props.step}
            format={listFormat}
            locale={config.locale}
            min={props.min}
            max={props.max}
            selected={props.value}
            label={formatLabel(labels.selectTime)}
            onselect={(time) => {
              api.commit(withTime(day, time));
              api.close("select");
            }}
          />
        </div>
        {#if props.showClear}
          <div class="ec-popup-footer">
            <button
              type="button"
              class="ec-button"
              onclick={() => {
                api.commit(null);
                api.close("select");
              }}
            >
              {formatLabel(labels.clear)}
            </button>
          </div>
        {/if}
      </div>
    {/snippet}
  </PickerShell>
</div>

<style>
  .ec-date-time-picker {
    display: inline-block;
    min-width: 220px;
  }
  .ec-date-time-body {
    display: flex;
    flex-direction: column;
    gap: var(--ec-space-2);
  }
  .ec-date-time-columns {
    display: flex;
    gap: var(--ec-space-3);
    align-items: stretch;
  }
  .ec-date-time-columns :global(.ec-time-list) {
    max-height: 300px;
    border-inline-start: 1px solid var(--ec-color-border);
    padding-inline-start: var(--ec-space-2);
  }
</style>
