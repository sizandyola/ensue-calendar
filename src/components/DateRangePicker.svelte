<script lang="ts">
  /**
   * <ensue-date-range-picker> (PRD RP-1 – RP-10). Field + popup with an optional preset list and a two-month
   * custom range (hover/keyboard preview, Apply/Cancel). Presets are evaluated when chosen and keep exact times;
   * custom ranges cover whole days. Form-associated: submits `start/end` as a local ISO interval.
   * The custom panel has a header (start → end, inclusive day count, live while hovering) and month titles that
   * drill up to a year and a decade grid, like the date picker.
   */
  import { tick } from "svelte";
  import Popup from "./ui/Popup.svelte";
  import CalendarGrid from "./ui/CalendarGrid.svelte";
  import PeriodGrid from "./ui/PeriodGrid.svelte";
  import Icon from "./ui/Icon.svelte";
  import PickerField from "./ui/PickerField.svelte";
  import { resolveConfig } from "./config.svelte";
  import type { ElementContext } from "../elements/base";
  import type { CalendarTheme, DateRange, RangePreset } from "../types";
  import type { CalendarConfigInput } from "../lib/config";
  import { formatLabel } from "../lib/config/labels";
  import {
    addMonths,
    addYears,
    clampDate,
    diffInCalendarDays,
    endOfDay,
    isSameMonth,
    startOfDay,
    startOfMonth,
  } from "../lib/date/math";
  import { atMinutes, minutesOfDay, MINUTES_PER_DAY } from "../lib/time";
  import { formatDate } from "../lib/format/pattern";
  import { formatIntl } from "../lib/format/intl";
  import type { PeriodView } from "../lib/calendar/period-grid";
  import {
    formatRange,
    sameRange,
    sameRangeValidity,
    serializeRange,
    validateRange,
    wholeDays,
    type RangeValidity,
  } from "../lib/calendar";

  type Source = "preset" | "custom" | "input";

  let props: ElementContext & {
    value: DateRange | null;
    presetId: string | null;
    presets: RangePreset[];
    min: Date | null;
    max: Date | null;
    dateFilter: ((date: Date) => boolean) | null;
    placeholder?: string;
    format?: string;
    panelClass?: string;
    disabled: boolean;
    required: boolean;
    name?: string;
    openOnFocus: boolean;
    showClear: boolean;
    withTime: boolean;
    timeStep: number;
    timeFormat?: string;
    label?: string;
    inputId?: string;
    theme: CalendarTheme;
    locale?: string;
    firstDayOfWeek?: number | "locale";
    labels?: CalendarConfigInput["labels"];
    validity: RangeValidity;
  } = $props();

  const uid = `ec-drp-${Math.random().toString(36).slice(2, 9)}`;
  const config = $derived(
    resolveConfig({
      locale: props.locale,
      firstDayOfWeek: props.firstDayOfWeek as CalendarConfigInput["firstDayOfWeek"],
      labels: props.labels,
    }),
  );
  const labels = $derived(config.labels);
  const pattern = $derived(props.format || config.dateFormat);
  const disabled = $derived(props.disabled || props.formDisabled);
  const presets = $derived(props.presets ?? []);
  const activePreset = $derived(props.presetId ? presets.find((p) => p.id === props.presetId) : undefined);

  let input: HTMLInputElement | undefined = $state();
  let field: HTMLDivElement | undefined = $state();
  let body: HTMLDivElement | undefined = $state();
  let open = $state(false);
  let view: "presets" | "custom" = $state("custom");
  let leftMonth = $state(startOfMonth(new Date()));
  let focused: Date | undefined = $state();
  let draftStart: Date | null = $state(null);
  let draftEnd: Date | null = $state(null);
  let preview: Date | null = $state(null);
  let touched = $state(false);
  /**
   * Month titles drill up to two linked year grids (Y, Y + 1), their titles to two linked decade grids, like the
   * two months. `navFocused` drives the left grid; a picked month / year stays on the side it was picked on.
   */
  let navView = $state<"month" | PeriodView>("month");
  let navFocused = $state(new Date());
  const navOffset = $derived(navView === "multi-year" ? 10 : 1);
  const navRight = $derived(addYears(navFocused, navOffset));
  /** RP-8: minutes after midnight for the custom start / end; END_OF_DAY = through 23:59:59.999. */
  const END_OF_DAY = -1;
  let startMinutes = $state(0);
  let endMinutes = $state(END_OF_DAY);
  const timeOptions = $derived.by(() => {
    const step = Math.max(1, Math.floor(props.timeStep || 30));
    const fmtTime = props.timeFormat || config.timeFormat;
    const base = new Date(2026, 0, 1);
    return Array.from({ length: Math.ceil(MINUTES_PER_DAY / step) }, (_, i) => ({
      minutes: i * step,
      label: formatDate(atMinutes(base, i * step), fmtTime, config.locale),
    }));
  });
  const snap = (minutes: number) => {
    const opts = timeOptions;
    let best = 0;
    for (const o of opts) if (o.minutes <= minutes) best = o.minutes;
    return best;
  };

  const rightMonth = $derived(addMonths(leftMonth, 1));
  const display = $derived(
    activePreset
      ? activePreset.label // RP-6
      : props.value
        ? formatRange(props.value, pattern, config.locale, formatLabel(labels.rangeSeparator))
        : "",
  );
  const validity = $derived(validateRange(props.value, { min: props.min, max: props.max, required: props.required }));

  $effect(() => {
    const v = validity;
    if (!sameRangeValidity(v, props.validity)) {
      props.set("validity", v);
      props.emit("validitychange", v);
    }
    const fmt = (d: Date | null) => (d ? formatDate(d, pattern, config.locale) : "");
    const message = v.required
      ? labels.required
      : v.min
        ? formatLabel(labels.dateTooEarly, { min: fmt(props.min) })
        : v.max
          ? formatLabel(labels.dateTooLate, { max: fmt(props.max) })
          : "";
    props.internals?.setValidity?.(
      { valueMissing: !!v.required, rangeUnderflow: !!v.min, rangeOverflow: !!v.max },
      formatLabel(message),
      input,
    );
  });

  $effect(() => {
    props.internals?.setFormValue?.(serializeRange(props.value));
  });

  function commit(value: DateRange | null, presetId: string | null, source: Source) {
    if (sameRange(value, props.value) && presetId === props.presetId) return;
    props.set("value", value);
    props.set("presetId", presetId);
    const detail = { value, presetId, source };
    props.emit("input", detail);
    props.emit("change", detail);
  }

  // ── popup ─────────────────────────────────────────────────────────────────

  function initialFocusTarget(): HTMLElement | null | undefined {
    if (view === "presets") {
      return (
        body?.querySelector<HTMLElement>('.ec-preset[aria-current="true"]') ??
        body?.querySelector<HTMLElement>(".ec-preset")
      );
    }
    return body?.querySelector<HTMLElement>('button[tabindex="0"][data-date]');
  }

  function startCustom() {
    draftStart = props.value ? startOfDay(props.value.start) : null;
    draftEnd = props.value ? startOfDay(props.value.end) : null;
    startMinutes = props.value ? snap(minutesOfDay(props.value.start)) : 0;
    endMinutes =
      !props.value || props.value.end.getTime() === endOfDay(props.value.end).getTime()
        ? END_OF_DAY
        : snap(minutesOfDay(props.value.end));
    preview = null;
    navView = "month";
    const anchor = draftStart ?? clampDate(startOfDay(new Date()), props.min, props.max);
    focused = anchor;
    // Show the end month on the right when the range spans months, else the start month on the left.
    leftMonth = startOfMonth(
      draftEnd && diffInCalendarDays(startOfMonth(draftEnd), anchor) > 0 ? addMonths(draftEnd, -1) : anchor,
    );
  }

  export function openPicker() {
    if (disabled || open) return;
    view = presets.length && activePreset ? "presets" : "custom"; // RP-5
    startCustom();
    open = true;
    props.emit("open");
  }

  export function closePicker(reason: "select" | "escape" | "outside" | "api" = "api") {
    if (!open) return;
    open = false;
    touched = true;
    props.emit("close", { reason });
  }

  export function focusInput() {
    input?.focus();
  }

  async function showCustom() {
    view = "custom";
    startCustom();
    await tick();
    initialFocusTarget()?.focus();
  }

  type Side = "left" | "right";
  /** Focus the roving tab stop of the left or right grid. */
  async function focusSide(side: Side) {
    await tick();
    const stops = body?.querySelectorAll<HTMLElement>(
      'button[tabindex="0"][data-period], button[tabindex="0"][data-date]',
    );
    (stops?.[side === "left" ? 0 : 1] ?? stops?.[0])?.focus();
  }

  function drillUp(side: Side) {
    const month = side === "left" ? leftMonth : rightMonth;
    const base = focused && isSameMonth(focused, month) ? focused : month;
    // The clicked month's year shows on the clicked side.
    navFocused = side === "left" ? base : addYears(base, -1);
    navView = "year";
    void focusSide(side);
  }

  function drillUpToDecade(side: Side) {
    navView = "multi-year";
    void focusSide(side);
  }

  function pickPeriod(date: Date, side: Side) {
    if (navView === "multi-year") {
      // year picked → year view with that year on the side it was picked on (month kept)
      const y = side === "left" ? date.getFullYear() : date.getFullYear() - 1;
      navFocused = new Date(y, navFocused.getMonth(), 1);
      navView = "year";
    } else {
      // month picked → two-month view with that month on the side it was picked on
      const month = new Date(date.getFullYear(), date.getMonth(), 1);
      leftMonth = side === "left" ? month : addMonths(month, -1);
      focused = month;
      navView = "month";
    }
    void focusSide(side);
  }

  function choosePreset(preset: RangePreset) {
    const range = preset.range(new Date()); // RP-3: evaluated at selection time, exact times kept
    commit({ start: new Date(range.start), end: new Date(range.end) }, preset.id, "preset");
    closePicker("select");
  }

  function pickDay(date: Date) {
    if (!draftStart || draftEnd || diffInCalendarDays(date, draftStart) < 0) {
      draftStart = date;
      draftEnd = null;
      preview = null;
    } else {
      draftEnd = date;
      preview = null;
    }
  }

  function apply() {
    if (!draftStart || !draftEnd) return;
    const days = wholeDays(draftStart, draftEnd);
    if (props.withTime) {
      const start = atMinutes(days.start, startMinutes);
      const end = endMinutes === END_OF_DAY ? days.end : atMinutes(days.end, endMinutes);
      commit(end < start ? { start: end, end: start } : { start, end }, null, "custom");
    } else {
      commit(days, null, "custom");
    }
    closePicker("select");
  }

  function onPresetKeydown(event: KeyboardEvent) {
    const items = [...(body?.querySelectorAll<HTMLElement>(".ec-preset") ?? [])];
    const index = items.indexOf(event.target as HTMLElement);
    if (index < 0) return;
    const next =
      event.key === "ArrowDown"
        ? items[(index + 1) % items.length]
        : event.key === "ArrowUp"
          ? items[(index - 1 + items.length) % items.length]
          : event.key === "Home"
            ? items[0]
            : event.key === "End"
              ? items[items.length - 1]
              : null;
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }

  function clear() {
    commit(null, null, "custom");
    touched = true;
    input?.focus();
  }

  function onInputKeydown(event: KeyboardEvent) {
    if (disabled) return;
    if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
      event.preventDefault();
      openPicker();
    }
  }

  const invalid = $derived(touched && !validity.valid);
  const placeholder = $derived(props.placeholder ?? formatLabel(labels.selectRange));
  const canApply = $derived(!!draftStart && !!draftEnd);
  /** Header end: the chosen end, else the hovered day while choosing it. */
  const headerEnd = $derived(
    draftEnd ?? (draftStart && preview && diffInCalendarDays(preview, draftStart) >= 0 ? preview : null),
  );
  const headerDays = $derived(draftStart && headerEnd ? diffInCalendarDays(headerEnd, draftStart) + 1 : null);
  const headerDate = (d: Date) => formatIntl(d, { month: "short", day: "numeric", year: "numeric" }, config.locale);
  const selectionText = $derived(
    draftStart
      ? `${formatDate(draftStart, pattern, config.locale)}${formatLabel(labels.rangeSeparator)}${draftEnd ? formatDate(draftEnd, pattern, config.locale) : "…"}`
      : "",
  );
</script>

<div class="ec-root ec-theme-{props.theme} ec-date-range-picker" class:ec-disabled={disabled} lang={config.locale}>
  <PickerField
    bind:input
    bind:field
    value={display}
    {placeholder}
    {disabled}
    required={props.required}
    {invalid}
    {open}
    popupId="{uid}-popup"
    label={props.label}
    inputId={props.inputId}
    clearable={props.showClear && !!props.value && !disabled}
    clearLabel={formatLabel(labels.clear)}
    toggleLabel={formatLabel(labels.openCalendar)}
    onclear={clear}
    ontoggle={() => (open ? closePicker("api") : openPicker())}
    onclick={openPicker}
    onfocus={() => props.openOnFocus && openPicker()}
    onblur={() => {
      if (!open) touched = true;
    }}
    onkeydown={onInputKeydown}
  />

  <Popup
    {open}
    anchor={field}
    id="{uid}-popup"
    label={formatLabel(labels.selectRange)}
    class="ec-date-range-picker-popup {props.panelClass ?? ''}"
    initialFocus={initialFocusTarget}
    onclose={(reason) => closePicker(reason)}
  >
    <div bind:this={body} class="ec-range-body">
      {#if presets.length}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <ul class="ec-presets" aria-label={formatLabel(labels.presetList)} onkeydown={onPresetKeydown}>
          {#each presets as preset (preset.id)}
            <li>
              <button
                type="button"
                class="ec-preset"
                data-preset={preset.id}
                aria-current={preset.id === props.presetId ? "true" : undefined}
                onclick={() => choosePreset(preset)}
              >
                {preset.label}
              </button>
            </li>
          {/each}
          <li>
            <button
              type="button"
              class="ec-preset ec-preset-custom"
              data-preset="custom"
              aria-current={view === "custom" ? "true" : undefined}
              aria-expanded={view === "custom"}
              onclick={showCustom}
            >
              {formatLabel(labels.customRange)}
            </button>
          </li>
        </ul>
      {/if}
      {#if view === "custom" || !presets.length}
        <div class="ec-range-custom">
          <div class="ec-range-header">
            <span class="ec-range-header-date ec-range-header-start" class:ec-range-header-empty={!draftStart}>
              {draftStart ? headerDate(draftStart) : formatLabel(labels.startDate)}
            </span>
            <span class="ec-range-header-arrow"><Icon name="arrow-right" /></span>
            <span class="ec-range-header-date ec-range-header-end" class:ec-range-header-empty={!headerEnd}>
              {headerEnd ? headerDate(headerEnd) : formatLabel(labels.endDate)}
            </span>
            <span class="ec-range-header-days">
              {headerDays ? formatLabel(labels.rangeDays, { n: headerDays }, config.locale) : "\u00a0"}
            </span>
          </div>
          {#if navView !== "month"}
            <div class="ec-range-months ec-range-periods">
              <PeriodGrid
                view={navView}
                {config}
                bind:focusedDate={navFocused}
                selected={draftStart}
                min={props.min}
                max={props.max}
                onselect={(d) => pickPeriod(d, "left")}
                ontitleclick={navView === "year" ? () => drillUpToDecade("left") : undefined}
              />
              <PeriodGrid
                view={navView}
                {config}
                bind:focusedDate={() => navRight, (d) => (navFocused = addYears(d, -navOffset))}
                selected={draftStart}
                min={props.min}
                max={props.max}
                onselect={(d) => pickPeriod(d, "right")}
                ontitleclick={navView === "year" ? () => drillUpToDecade("right") : undefined}
              />
            </div>
          {:else}
            <div class="ec-range-months">
              <CalendarGrid
                {config}
                bind:month={leftMonth}
                bind:focusedDate={focused}
                bind:preview
                rangeStart={draftStart}
                rangeEnd={draftEnd}
                min={props.min}
                max={props.max}
                dateFilter={props.dateFilter}
                showNext={false}
                onselect={pickDay}
                ontitleclick={() => drillUp("left")}
              />
              <CalendarGrid
                {config}
                bind:month={() => rightMonth, (m) => (leftMonth = addMonths(m, -1))}
                bind:focusedDate={focused}
                bind:preview
                rangeStart={draftStart}
                rangeEnd={draftEnd}
                min={props.min}
                max={props.max}
                dateFilter={props.dateFilter}
                showPrev={false}
                onselect={pickDay}
                ontitleclick={() => drillUp("right")}
              />
            </div>
          {/if}
          {#if props.withTime}
            <div class="ec-range-times">
              <label>
                <span>{formatLabel(labels.startTime)}</span>
                <select class="ec-select" bind:value={startMinutes}>
                  {#each timeOptions as o (o.minutes)}<option value={o.minutes}>{o.label}</option>{/each}
                </select>
              </label>
              <label>
                <span>{formatLabel(labels.endTime)}</span>
                <select class="ec-select" bind:value={endMinutes}>
                  {#each timeOptions as o (o.minutes)}<option value={o.minutes}>{o.label}</option>{/each}
                  <option value={END_OF_DAY}>{formatLabel(labels.endOfDay)}</option>
                </select>
              </label>
            </div>
          {/if}
          <div class="ec-popup-footer ec-range-footer">
            <span class="ec-range-selection ec-visually-hidden" aria-live="polite">{selectionText}</span>
            <button type="button" class="ec-button" onclick={() => closePicker("api")}>
              {formatLabel(labels.cancel)}
            </button>
            <button type="button" class="ec-button ec-button-primary" disabled={!canApply} onclick={apply}>
              {formatLabel(labels.apply)}
            </button>
          </div>
        </div>
      {/if}
    </div>
  </Popup>
</div>

<style>
  .ec-date-range-picker {
    display: inline-block;
    min-width: 240px;
  }
  .ec-range-body {
    display: flex;
    gap: var(--ec-space-3);
  }
  .ec-presets {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 150px;
    margin: 0;
    padding: 0 var(--ec-space-3) 0 0;
    list-style: none;
  }
  .ec-presets:has(+ .ec-range-custom) {
    border-inline-end: 1px solid var(--ec-color-border);
  }
  .ec-preset {
    width: 100%;
    padding: var(--ec-space-2) var(--ec-space-3);
    border: 0;
    border-radius: var(--ec-radius);
    background: transparent;
    color: var(--ec-color-text);
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  .ec-preset:hover {
    background: var(--ec-color-hover);
  }
  .ec-preset:focus-visible {
    outline: none;
    box-shadow: var(--ec-focus-ring);
  }
  .ec-preset[aria-current="true"] {
    background: var(--ec-color-accent-soft);
    color: var(--ec-color-on-accent-soft);
    font-weight: var(--ec-font-weight-strong);
  }
  .ec-range-custom {
    display: flex;
    flex-direction: column;
    gap: var(--ec-space-2);
  }
  .ec-range-months {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ec-space-4);
  }
  .ec-range-times {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ec-space-3);
  }
  .ec-range-times label {
    display: flex;
    align-items: center;
    gap: var(--ec-space-2);
    color: var(--ec-color-text-muted);
  }
  .ec-select {
    height: 32px;
    padding: 0 var(--ec-space-2);
    border: 1px solid var(--ec-color-border-strong);
    border-radius: var(--ec-radius);
    background: var(--ec-color-surface);
    color: var(--ec-color-text);
    font: inherit;
  }
  .ec-select:focus-visible {
    outline: none;
    box-shadow: var(--ec-focus-ring);
  }
  .ec-range-header {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    column-gap: var(--ec-space-3);
    padding: var(--ec-space-2) var(--ec-space-3) var(--ec-space-3);
    border-bottom: 1px solid var(--ec-color-border);
    text-align: center;
  }
  .ec-range-header-date {
    font-size: var(--ec-font-size-large);
    font-variant-numeric: tabular-nums;
  }
  .ec-range-header-empty {
    color: var(--ec-color-text-muted);
  }
  .ec-range-header-arrow {
    display: inline-flex;
    color: var(--ec-color-text-muted);
    font-size: var(--ec-font-size-large);
  }
  .ec-range-header-days {
    grid-column: 1 / -1;
    color: var(--ec-color-text-muted);
    font-size: var(--ec-font-size-small);
  }
  /* Year / decade grids take the place of the two months; keep the height so the popup does not jump. */
  .ec-range-periods {
    align-items: flex-start;
    min-height: calc(var(--ec-cell-size) * 7.6);
  }
  .ec-range-footer {
    position: relative;
  }
</style>
