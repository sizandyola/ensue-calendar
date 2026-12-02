<script lang="ts">
  /**
   * Month calendar (PRD A11Y-1 – A11Y-4, DP-2, DP-4, RP-2): ARIA grid with roving focus, keyboard navigation,
   * min/max/filter, today, selection, committed and preview ranges, and a live region for month changes.
   * Internal building block for the pickers and the scheduler's date navigator.
   */
  import { tick } from "svelte";
  import Icon from "./Icon.svelte";
  import { buildMonthGrid, nextFocusDate, type DateConstraints } from "../../lib/calendar";
  import { addMonths, isSameDay, isSameMonth, startOfMonth } from "../../lib/date/math";
  import { formatIntl, getWeekdayNames } from "../../lib/format/intl";
  import { formatLabel } from "../../lib/config/labels";
  import { toISODateString } from "../../lib/format/iso";
  import type { ResolvedCalendarConfig } from "../../lib/config";

  let {
    config,
    month = $bindable(startOfMonth(new Date())),
    focusedDate = $bindable(),
    selected = null,
    rangeStart = null,
    rangeEnd = null,
    preview = $bindable(null),
    min = null,
    max = null,
    dateFilter = null,
    today = new Date(),
    showPrev = true,
    showNext = true,
    showOutsideDays = true,
    rtl = false,
    onselect,
    onpreview,
    ontitleclick,
  }: DateConstraints & {
    config: ResolvedCalendarConfig;
    month?: Date;
    focusedDate?: Date;
    selected?: Date | null;
    rangeStart?: Date | null;
    rangeEnd?: Date | null;
    /** Hover/focus preview end while only `rangeStart` is set; bind it to share between two grids. */
    preview?: Date | null;
    today?: Date;
    showPrev?: boolean;
    showNext?: boolean;
    showOutsideDays?: boolean;
    rtl?: boolean;
    onselect?: (date: Date) => void;
    /** Hovered or keyboard-focused day, for range preview (RP-2). `null` when the pointer leaves. */
    onpreview?: (date: Date | null) => void;
    /** Title click, used by the date picker for month → year drill-up (DP-5). */
    ontitleclick?: () => void;
  } = $props();

  const uid = `ec-grid-${Math.random().toString(36).slice(2, 9)}`;
  let table: HTMLTableElement | undefined = $state();
  let announcement = $state("");
  let moveFocus = false;

  const labels = $derived(config.labels);
  const locale = $derived(config.locale);
  const grid = $derived(
    buildMonthGrid({
      month,
      firstDayOfWeek: config.firstDayOfWeek,
      today,
      selected,
      rangeStart,
      rangeEnd,
      preview,
      min,
      max,
      dateFilter,
    }),
  );
  const title = $derived(
    labels.monthNames
      ? `${labels.monthNames[month.getMonth()]} ${month.getFullYear()}`
      : formatIntl(month, { month: "long", year: "numeric" }, locale),
  );
  const weekdayShort = $derived(labels.weekdayNamesShort ?? getWeekdayNames(locale, "short"));
  const weekdayLong = $derived(labels.weekdayNames ?? getWeekdayNames(locale, "long"));

  /** The single tabbable day: focused → selected → today → first enabled day of the month. */
  const tabStop = $derived.by(() => {
    const cells = grid.weeks.flat().filter((c) => c.inMonth);
    const pick = (d: Date | null | undefined) => (d ? cells.find((c) => isSameDay(c.date, d)) : undefined);
    return (
      pick(focusedDate) ??
      pick(selected) ??
      pick(rangeStart) ??
      pick(today) ??
      cells.find((c) => !c.isDisabled) ??
      cells[0]
    ).key;
  });

  const dayLabel = (date: Date) => formatIntl(date, { dateStyle: "full" }, locale);

  async function focusDay(date: Date) {
    focusedDate = date;
    if (!isSameMonth(date, month)) {
      month = startOfMonth(date);
      announcement = formatIntl(month, { month: "long", year: "numeric" }, locale);
    }
    if (rangeStart && !rangeEnd) {
      preview = date;
      onpreview?.(date);
    }
    moveFocus = true;
    await tick();
    if (moveFocus) {
      moveFocus = false;
      table?.querySelector<HTMLButtonElement>(`button[data-date="${toISODateString(date)}"]`)?.focus();
    }
  }

  function step(delta: number) {
    month = startOfMonth(addMonths(month, delta));
    announcement = formatIntl(month, { month: "long", year: "numeric" }, locale);
  }

  function select(date: Date, disabled: boolean) {
    if (disabled) return;
    focusedDate = date;
    onselect?.(date);
  }

  function onkeydown(event: KeyboardEvent) {
    const current =
      focusedDate && isSameMonth(focusedDate, month)
        ? focusedDate
        : grid.weeks.flat().find((c) => c.key === tabStop)!.date;
    const next = nextFocusDate(current, event.key, {
      firstDayOfWeek: config.firstDayOfWeek,
      shiftKey: event.shiftKey,
      rtl,
    });
    if (next) {
      event.preventDefault();
      void focusDay(next);
    }
  }

  function setPreview(date: Date | null) {
    if (!rangeStart || rangeEnd) return;
    preview = date;
    onpreview?.(date);
  }
</script>

<div class="ec-calendar">
  <div class="ec-calendar-header">
    {#if showPrev}
      <button
        type="button"
        class="ec-button ec-button-icon"
        aria-label={formatLabel(labels.previousMonth)}
        onclick={() => step(-1)}
      >
        <Icon name={rtl ? "chevron-right" : "chevron-left"} />
      </button>
    {:else}
      <span class="ec-calendar-spacer"></span>
    {/if}
    {#if ontitleclick}
      <button
        type="button"
        class="ec-button ec-calendar-title"
        aria-label="{title}, {formatLabel(labels.chooseMonthAndYear)}"
        onclick={ontitleclick}
      >
        <span id="{uid}-title">{title}</span>
      </button>
    {:else}
      <span class="ec-calendar-title" id="{uid}-title">{title}</span>
    {/if}
    {#if showNext}
      <button
        type="button"
        class="ec-button ec-button-icon"
        aria-label={formatLabel(labels.nextMonth)}
        onclick={() => step(1)}
      >
        <Icon name={rtl ? "chevron-left" : "chevron-right"} />
      </button>
    {:else}
      <span class="ec-calendar-spacer"></span>
    {/if}
  </div>

  <table bind:this={table} class="ec-calendar-grid" role="grid" aria-labelledby="{uid}-title" {onkeydown}>
    <thead>
      <tr>
        {#each grid.weekdays as wd (wd)}
          <th scope="col" abbr={weekdayLong[wd]}>
            <span aria-hidden="true">{weekdayShort[wd]}</span><span class="ec-visually-hidden">{weekdayLong[wd]}</span>
          </th>
        {/each}
      </tr>
    </thead>
    <tbody onpointerleave={() => setPreview(null)}>
      {#each grid.weeks as week, w (w)}
        <tr>
          {#each week as day (day.key)}
            <td
              role="gridcell"
              aria-selected={day.isSelected || day.isRangeStart || day.isRangeEnd || day.isInRange}
              class="ec-day"
              class:ec-day-outside={!day.inMonth}
              class:ec-day-in-range={day.isInRange}
              class:ec-day-range-start={day.isRangeStart}
              class:ec-day-range-end={day.isRangeEnd}
              class:ec-day-preview={day.isPreview}
            >
              {#if day.inMonth || showOutsideDays}
                <button
                  type="button"
                  class="ec-day-button"
                  class:ec-day-today={day.isToday}
                  class:ec-day-selected={day.isSelected}
                  data-date={day.key}
                  tabindex={day.key === tabStop ? 0 : -1}
                  aria-label={dayLabel(day.date)}
                  aria-current={day.isToday ? "date" : undefined}
                  aria-disabled={day.isDisabled ? "true" : undefined}
                  onclick={() => select(day.date, day.isDisabled)}
                  onpointerenter={() => setPreview(day.date)}
                  onfocus={() => {
                    focusedDate = day.date;
                    setPreview(day.date);
                  }}
                >
                  {day.date.getDate()}
                </button>
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
  <div class="ec-visually-hidden" aria-live="polite" aria-atomic="true">{announcement}</div>
</div>

<style>
  .ec-calendar {
    display: inline-flex;
    flex-direction: column;
    gap: var(--ec-space-2);
  }
  .ec-calendar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ec-space-1);
  }
  .ec-calendar-title {
    flex: 1;
    border-color: transparent;
    background: transparent;
    font-weight: var(--ec-font-weight-strong);
    text-align: center;
  }
  .ec-calendar-spacer {
    width: 32px;
  }
  .ec-calendar-grid {
    border-collapse: collapse;
    border-spacing: 0;
  }
  th {
    width: var(--ec-cell-size);
    height: calc(var(--ec-cell-size) * 0.8);
    color: var(--ec-color-text-muted);
    font-size: var(--ec-font-size-small);
    font-weight: normal;
  }
  .ec-day {
    padding: 1px 0;
    text-align: center;
  }
  .ec-day-in-range,
  .ec-day-range-start,
  .ec-day-range-end {
    background: var(--ec-color-accent-soft);
  }
  .ec-day-range-start {
    border-start-start-radius: var(--ec-radius-round);
    border-end-start-radius: var(--ec-radius-round);
  }
  .ec-day-range-end {
    border-start-end-radius: var(--ec-radius-round);
    border-end-end-radius: var(--ec-radius-round);
  }
  .ec-day-preview.ec-day-in-range {
    background: var(--ec-color-hover);
  }
  .ec-day-button {
    width: var(--ec-cell-size);
    height: var(--ec-cell-size);
    padding: 0;
    border: 1px solid transparent;
    border-radius: var(--ec-radius-round);
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .ec-day-in-range .ec-day-button {
    color: var(--ec-color-on-accent-soft);
  }
  .ec-day-button:hover:not([aria-disabled]) {
    background: var(--ec-color-hover);
    color: var(--ec-color-text);
  }
  .ec-day-button:focus-visible {
    outline: none;
    box-shadow: var(--ec-focus-ring);
  }
  .ec-day-outside .ec-day-button {
    color: var(--ec-color-text-muted);
  }
  .ec-day-today {
    border-color: var(--ec-color-today);
    font-weight: var(--ec-font-weight-strong);
  }
  .ec-day-button.ec-day-selected,
  .ec-day-range-start .ec-day-button,
  .ec-day-range-end .ec-day-button {
    background: var(--ec-color-accent);
    color: var(--ec-color-on-accent);
  }
  .ec-day-preview .ec-day-button.ec-day-selected,
  .ec-day-preview.ec-day-range-start .ec-day-button,
  .ec-day-preview.ec-day-range-end .ec-day-button {
    background: transparent;
    color: inherit;
    border-color: var(--ec-color-accent);
  }
  .ec-day-button[aria-disabled] {
    color: var(--ec-color-text-disabled);
    text-decoration: line-through;
    cursor: not-allowed;
  }
</style>
