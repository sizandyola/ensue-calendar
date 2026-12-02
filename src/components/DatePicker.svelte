<script lang="ts">
  /**
   * <ensue-date-picker> (PRD DP-1 – DP-7). A field that opens a calendar popup; optional typing (DP-3);
   * month → year → decade drill-up (DP-5); Today / Clear (DP-4); form-associated through ElementInternals.
   * Props come from the element's property table (src/elements/date-picker.ts) plus ElementContext.
   */
  import { tick } from "svelte";
  import PickerShell from "./ui/PickerShell.svelte";
  import CalendarGrid from "./ui/CalendarGrid.svelte";
  import PeriodGrid from "./ui/PeriodGrid.svelte";
  import { resolveConfig } from "./config.svelte";
  import type { ElementContext } from "../elements/base";
  import type { CalendarTheme } from "../types";
  import type { CalendarConfigInput } from "../lib/config";
  import { formatLabel } from "../lib/config/labels";
  import { clampDate, isSameDay, startOfDay, startOfMonth, daysInMonth } from "../lib/date/math";
  import { formatDate, parseDate } from "../lib/format/pattern";
  import { toISODateString } from "../lib/format/iso";
  import { isDateDisabled, validateDate, type DateValidity } from "../lib/calendar";

  type View = "month" | "year" | "multi-year";

  let props: ElementContext & {
    value: Date | null;
    min: Date | null;
    max: Date | null;
    dateFilter: ((date: Date) => boolean) | null;
    placeholder?: string;
    format?: string;
    startView: View;
    panelClass?: string;
    disabled: boolean;
    required: boolean;
    name?: string;
    allowTyping: boolean;
    showClear: boolean;
    showToday: boolean;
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
  const pattern = $derived(props.format || config.dateFormat);
  const constraints = $derived({ min: props.min, max: props.max, dateFilter: props.dateFilter });
  const disabled = $derived(props.disabled || props.formDisabled);
  const fmt = (d: Date | null) => (d ? formatDate(d, pattern, config.locale) : "");

  let shell: { openPicker(): void; closePicker(r?: string): void; focusInput(): void } | undefined = $state();
  let body: HTMLDivElement | undefined = $state();
  let view: View = $state("month");
  let month = $state(startOfMonth(new Date()));
  let focused = $state(new Date());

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
    const anchor = props.value ?? clampDate(startOfDay(new Date()), props.min, props.max);
    view = props.startView;
    focused = anchor;
    month = startOfMonth(anchor);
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

  const todayDisabled = $derived(isDateDisabled(new Date(), constraints));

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

<div class="ec-root ec-theme-{props.theme} ec-date-picker" class:ec-disabled={disabled} lang={config.locale}>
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
    placeholder={props.placeholder ?? formatLabel(labels.selectDate)}
    popupLabel={formatLabel(labels.calendar)}
    popupClass="ec-date-picker-popup {props.panelClass ?? ''}"
    toggleLabel={formatLabel(labels.openCalendar)}
    clearLabel={formatLabel(labels.clear)}
    toggleIcon="calendar"
    format={fmt}
    parse={(text) => {
      const d = parseDate(text, pattern, { locale: config.locale });
      return d && startOfDay(d);
    }}
    validate={(value, parseError) => validateDate(value, { ...constraints, required: props.required, parseError })}
    {report}
    serialize={toISODateString}
    equals={isSameDay}
    onopen={prepare}
    initialFocus={tabStop}
  >
    {#snippet popup(api)}
      <div bind:this={body} class="ec-date-picker-body">
        {#if view === "month"}
          <CalendarGrid
            {config}
            bind:month
            bind:focusedDate={focused}
            selected={props.value}
            min={props.min}
            max={props.max}
            dateFilter={props.dateFilter}
            onselect={(d) => {
              api.commit(startOfDay(d));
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
        {#if props.showToday || props.showClear}
          <div class="ec-popup-footer ec-date-picker-footer">
            {#if props.showToday}
              <button
                type="button"
                class="ec-button"
                disabled={todayDisabled}
                onclick={() => {
                  api.commit(startOfDay(new Date()));
                  api.close("select");
                }}
              >
                {formatLabel(labels.today)}
              </button>
            {/if}
            {#if props.showClear}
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
            {/if}
          </div>
        {/if}
      </div>
    {/snippet}
  </PickerShell>
</div>

<style>
  .ec-date-picker {
    display: inline-block;
    min-width: 180px;
  }
  .ec-date-picker-body {
    display: flex;
    flex-direction: column;
    gap: var(--ec-space-2);
  }
  .ec-date-picker-footer {
    justify-content: space-between;
  }
</style>
