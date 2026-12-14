<script lang="ts">
  /**
   * <ensue-date-time-picker> (PRD TP-3, TP-4). Two toggles, like the Syncfusion DateTimePicker scout-web replaced:
   * the calendar button opens a calendar (month → year → decade drill-up, Today) that keeps the time of day; the
   * clock button opens the time list for the chosen day. Each pick commits and closes. The field opens the calendar.
   * `min`/`max` are exact instants; `dateFilter` disables days.
   * Default format: the global `dateTimeFormat` (e.g. `MM/dd/yyyy hh:mm a` for scout-web).
   */
  import { tick } from "svelte";
  import PickerShell, { type PickerMode } from "./ui/PickerShell.svelte";
  import CalendarGrid from "./ui/CalendarGrid.svelte";
  import PeriodGrid from "./ui/PeriodGrid.svelte";
  import TimeList from "./ui/TimeList.svelte";
  import { resolveConfig } from "./config.svelte";
  import type { ElementContext } from "../elements/base";
  import type { CalendarTheme } from "../types";
  import type { CalendarConfigInput } from "../lib/config";
  import { formatLabel } from "../lib/config/labels";
  import { clampDate, daysInMonth, startOfDay, startOfMonth, withTime } from "../lib/date/math";
  import { formatDate, parseDate } from "../lib/format/pattern";
  import { toISOLocalString } from "../lib/format/iso";
  import { validateDateTime } from "../lib/time";
  import { isDateDisabled, type DateValidity } from "../lib/calendar";

  type View = "month" | "year" | "multi-year";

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
  let view: View = $state("month");
  let month = $state(startOfMonth(new Date()));
  let focused = $state(new Date());
  /** Day whose slots the time list shows: the value's day, or today. */
  let day = $state(startOfDay(new Date()));

  const modes: PickerMode[] = $derived([
    { id: "date", icon: "calendar", label: formatLabel(labels.openCalendar) },
    { id: "time", icon: "clock", label: formatLabel(labels.openTimeList) },
  ]);
  const todayDisabled = $derived(
    isDateDisabled(new Date(), {
      min: props.min && startOfDay(props.min),
      max: props.max,
      dateFilter: props.dateFilter,
    }),
  );

  export function openPicker() {
    shell?.openPicker();
  }
  export function closePicker(reason?: "select" | "escape" | "outside" | "api") {
    shell?.closePicker(reason);
  }
  export function focusInput() {
    shell?.focusInput();
  }

  /** Mode the popup was last opened in (also on `api.mode`); picks the element that gets focus. */
  let popupMode = $state("date");

  function prepare(mode: string) {
    popupMode = mode;
    const anchor = props.value ?? clampDate(new Date(), props.min, props.max);
    view = "month";
    day = startOfDay(anchor);
    focused = day;
    month = startOfMonth(anchor);
  }

  /** A day from the calendar keeps the current time of day (midnight when empty), clamped to min/max. */
  function dayWithTime(date: Date): Date {
    const t = props.value ?? startOfDay(date);
    return clampDate(withTime(startOfDay(date), t), props.min, props.max);
  }

  const tabStop = () =>
    body?.querySelector<HTMLElement>('button[tabindex="0"][data-date], button[tabindex="0"][data-period]');

  async function setView(next: View) {
    view = next;
    if (next === "month") month = startOfMonth(focused);
    await tick();
    tabStop()?.focus();
  }

  function pickPeriod(date: Date) {
    // PeriodGrid keeps the day (and month in the decade view) in `focused`.
    const y = date.getFullYear();
    const m = view === "multi-year" ? focused.getMonth() : date.getMonth();
    focused = new Date(y, m, Math.min(focused.getDate(), daysInMonth(new Date(y, m, 1))));
    void setView(view === "multi-year" ? "year" : "month");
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
    {modes}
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
    initialFocus={() => (popupMode === "time" ? listbox : tabStop())}
  >
    {#snippet popup(api)}
      <div bind:this={body} class="ec-date-time-body" class:ec-date-time-body-time={api.mode === "time"}>
        {#if api.mode === "time"}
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
        {:else if view === "month"}
          <CalendarGrid
            {config}
            bind:month
            bind:focusedDate={focused}
            selected={props.value}
            min={props.min}
            max={props.max}
            dateFilter={props.dateFilter}
            onselect={(d) => {
              api.commit(dayWithTime(d));
              api.close("select");
            }}
            ontitleclick={() => setView("year")}
          />
        {:else}
          <PeriodGrid
            {view}
            {config}
            bind:focusedDate={focused}
            selected={props.value}
            min={props.min}
            max={props.max}
            onselect={pickPeriod}
            ontitleclick={view === "year" ? () => setView("multi-year") : undefined}
          />
        {/if}
        {#if api.mode !== "time"}
          <div class="ec-popup-footer ec-date-time-footer">
            <button
              type="button"
              class="ec-button ec-button-primary"
              disabled={todayDisabled}
              onclick={() => {
                api.commit(dayWithTime(new Date()));
                api.close("select");
              }}
            >
              {formatLabel(labels.today)}
            </button>
          </div>
        {/if}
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
  .ec-date-time-footer {
    border-top: 0;
  }
  /* The time list fills the field's width, like the Syncfusion time popup. */
  .ec-date-time-body-time :global(.ec-time-list) {
    max-height: 300px;
    min-width: 200px;
  }
</style>
