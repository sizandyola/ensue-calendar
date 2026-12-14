<script lang="ts">
  /**
   * <ensue-date-range-picker> (PRD RP-1 – RP-10). Field + popup with an optional preset list and a two-month
   * custom range (hover/keyboard preview, Apply/Cancel). Presets are evaluated when chosen and keep exact times;
   * custom ranges cover whole days. Form-associated: submits `start/end` as a local ISO interval.
   * Layout: the custom panel (header with start → end and inclusive day count, live while hovering; two months)
   * with the preset list beside it on the end side, scrolling within the panel's height, and Cancel / Apply below
   * both. The two months are independent ("from" | "to"): each has its own arrows and drills up from its title to
   * a year and a decade grid without changing the other side.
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
  let focused: Date | undefined = $state();
  let draftStart: Date | null = $state(null);
  let draftEnd: Date | null = $state(null);
  let preview: Date | null = $state(null);
  let touched = $state(false);
  type Side = "left" | "right";
  /** One month panel: the month it shows, and its own drill-up view and year / decade focus. */
  interface SideState {
    month: Date;
    view: "month" | PeriodView;
    nav: Date;
  }
  const newSide = (month: Date): SideState => ({ month, view: "month", nav: month });
  let sides = $state<Record<Side, SideState>>({
    left: newSide(startOfMonth(new Date())),
    right: newSide(addMonths(startOfMonth(new Date()), 1)),
  });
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

  /** RP-5: the active preset when the value came from one, else the calendar. */
  function initialFocusTarget(): HTMLElement | null | undefined {
    return (
      (activePreset && body?.querySelector<HTMLElement>('.ec-preset[aria-current="true"]')) ||
      body?.querySelector<HTMLElement>('button[tabindex="0"][data-date]')
    );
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
    const anchor = draftStart ?? clampDate(startOfDay(new Date()), props.min, props.max);
    focused = anchor;
    // "From" month on the left; the end's month on the right when the range spans months, else the next month.
    const left = startOfMonth(anchor);
    const right =
      draftEnd && !isSameMonth(draftEnd, anchor) && draftEnd > anchor ? startOfMonth(draftEnd) : addMonths(left, 1);
    sides = { left: newSide(left), right: newSide(right) };
  }

  export function openPicker() {
    if (disabled || open) return;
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

  /** "Custom range" item: start a new custom selection in the calendars. */
  async function showCustom() {
    startCustom();
    await tick();
    body?.querySelector<HTMLElement>('button[tabindex="0"][data-date]')?.focus();
  }

  /** Focus the roving tab stop of one side's grid. */
  async function focusSide(side: Side) {
    await tick();
    body
      ?.querySelector(`.ec-range-side-${side}`)
      ?.querySelector<HTMLElement>('button[tabindex="0"][data-period], button[tabindex="0"][data-date]')
      ?.focus();
  }

  /** Month title → that side's year grid; the other side keeps its view. */
  function drillUp(side: Side) {
    const s = sides[side];
    s.nav = focused && isSameMonth(focused, s.month) ? focused : s.month;
    s.view = "year";
    void focusSide(side);
  }

  function drillUpToDecade(side: Side) {
    sides[side].view = "multi-year";
    void focusSide(side);
  }

  function pickPeriod(date: Date, side: Side) {
    const s = sides[side];
    if (s.view === "multi-year") {
      s.nav = new Date(date.getFullYear(), s.nav.getMonth(), 1); // year picked → its months (month kept)
      s.view = "year";
    } else {
      s.month = new Date(date.getFullYear(), date.getMonth(), 1); // month picked → back to the month grid
      s.view = "month";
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

{#snippet side(key: Side)}
  <div class="ec-range-side ec-range-side-{key}">
    {#if sides[key].view === "month"}
      <CalendarGrid
        {config}
        bind:month={sides[key].month}
        bind:focusedDate={focused}
        bind:preview
        rangeStart={draftStart}
        rangeEnd={draftEnd}
        min={props.min}
        max={props.max}
        dateFilter={props.dateFilter}
        onselect={pickDay}
        ontitleclick={() => drillUp(key)}
      />
    {:else}
      <PeriodGrid
        view={sides[key].view}
        {config}
        bind:focusedDate={sides[key].nav}
        selected={draftStart}
        min={props.min}
        max={props.max}
        onselect={(d) => pickPeriod(d, key)}
        ontitleclick={sides[key].view === "year" ? () => drillUpToDecade(key) : undefined}
      />
    {/if}
  </div>
{/snippet}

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
    toggles={[
      {
        icon: "calendar",
        label: formatLabel(labels.openCalendar),
        active: open,
        onclick: () => (open ? closePicker("api") : openPicker()),
      },
    ]}
    onclear={clear}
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
    <div bind:this={body} class="ec-range-body" class:ec-range-body-presets={presets.length > 0}>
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
        <div class="ec-range-months">
          {@render side("left")}
          {@render side("right")}
        </div>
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
      </div>
      {#if presets.length}
        <div class="ec-presets-pane">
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
                aria-current={!activePreset ? "true" : undefined}
                onclick={showCustom}
              >
                {formatLabel(labels.customRange)}
              </button>
            </li>
          </ul>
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
  </Popup>
</div>

<style>
  .ec-date-range-picker {
    display: inline-block;
    min-width: 240px;
  }
  /* Custom panel | presets, footer below both. The presets pane takes the panel's height and scrolls. */
  .ec-range-body {
    display: grid;
    grid-template-columns: auto;
  }
  .ec-range-body-presets {
    grid-template-columns: auto 180px;
  }
  .ec-range-custom {
    display: flex;
    flex-direction: column;
    gap: var(--ec-space-2);
    min-width: 0;
  }
  .ec-presets-pane {
    position: relative;
    /* flush with the popup's top and end edges (its padding is --ec-space-2) */
    margin-block-start: calc(-1 * var(--ec-space-2));
    margin-inline-end: calc(-1 * var(--ec-space-2));
    margin-inline-start: var(--ec-space-2);
    border-inline-start: 1px solid var(--ec-color-border);
  }
  .ec-presets {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: var(--ec-space-2);
    overflow-y: auto;
    overscroll-behavior: contain;
    list-style: none;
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
  .ec-range-months {
    display: flex;
    flex-wrap: wrap;
  }
  /* Each side keeps the month grid's height while it shows a year / decade grid, so the popup does not jump. */
  .ec-range-side {
    min-height: calc(var(--ec-cell-size) * 7.6);
    padding-inline: var(--ec-space-3);
  }
  .ec-range-side-left {
    padding-inline-start: 0;
  }
  .ec-range-side-right {
    padding-inline-end: var(--ec-space-3);
    border-inline-start: 1px solid var(--ec-color-border);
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
  .ec-range-footer {
    grid-column: 1 / -1;
    position: relative;
    margin-inline: calc(-1 * var(--ec-space-2));
    padding-inline: var(--ec-space-3);
  }
</style>
