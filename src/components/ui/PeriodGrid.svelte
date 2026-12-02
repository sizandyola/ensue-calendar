<script lang="ts">
  /**
   * Year (12 months) and decade (12 years) views for drill-up navigation (PRD DP-5, A11Y-1, A11Y-2).
   * ARIA grid with roving focus; same keyboard model as the month grid, 4 columns.
   */
  import { tick } from "svelte";
  import Icon from "./Icon.svelte";
  import {
    buildDecadeGrid,
    buildYearGrid,
    decadeStart,
    nextPeriodFocus,
    PERIOD_COLUMNS,
    type PeriodView,
  } from "../../lib/calendar";
  import { getMonthNames } from "../../lib/format/intl";
  import { formatLabel } from "../../lib/config/labels";
  import type { ResolvedCalendarConfig } from "../../lib/config";

  let {
    view,
    config,
    focusedDate = $bindable(new Date()),
    selected = null,
    min = null,
    max = null,
    today = new Date(),
    rtl = false,
    onselect,
    ontitleclick,
  }: {
    view: PeriodView;
    config: ResolvedCalendarConfig;
    focusedDate?: Date;
    selected?: Date | null;
    min?: Date | null;
    max?: Date | null;
    today?: Date;
    rtl?: boolean;
    onselect?: (date: Date) => void;
    /** Year view title → decade view. */
    ontitleclick?: () => void;
  } = $props();

  const uid = `ec-period-${Math.random().toString(36).slice(2, 9)}`;
  let table: HTMLTableElement | undefined = $state();
  let announcement = $state("");

  const year = $derived(focusedDate.getFullYear());
  const cells = $derived(
    view === "year"
      ? buildYearGrid(year, { min, max, today, selected })
      : buildDecadeGrid(year, { min, max, today, selected }),
  );
  const rows = $derived(
    Array.from({ length: cells.length / PERIOD_COLUMNS }, (_, r) =>
      cells.slice(r * PERIOD_COLUMNS, (r + 1) * PERIOD_COLUMNS),
    ),
  );
  const focusKey = $derived(
    view === "year" ? `${year}-${String(focusedDate.getMonth() + 1).padStart(2, "0")}` : String(year),
  );
  const title = $derived(view === "year" ? String(year) : `${decadeStart(year)} – ${decadeStart(year) + 9}`);
  const monthNames = $derived(config.labels.monthNamesShort ?? getMonthNames(config.locale, "short"));
  const monthNamesLong = $derived(config.labels.monthNames ?? getMonthNames(config.locale, "long"));
  const labelOf = (date: Date) => (view === "year" ? monthNames[date.getMonth()] : String(date.getFullYear()));
  const ariaOf = (date: Date) =>
    view === "year" ? `${monthNamesLong[date.getMonth()]} ${date.getFullYear()}` : String(date.getFullYear());

  /** Move to a cell but keep the finer parts of the focused date (day; month in the decade view). */
  function adopt(cell: Date): Date {
    const m = view === "year" ? cell.getMonth() : focusedDate.getMonth();
    const y = cell.getFullYear();
    return new Date(y, m, Math.min(focusedDate.getDate(), new Date(y, m + 1, 0).getDate()));
  }

  async function focusCell(date: Date) {
    const before = view === "year" ? year : decadeStart(year);
    focusedDate = adopt(date);
    const after = view === "year" ? date.getFullYear() : decadeStart(date.getFullYear());
    if (before !== after) announcement = title;
    await tick();
    table?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
  }

  function step(delta: number) {
    const amount = view === "year" ? delta : delta * 10;
    focusedDate = adopt(new Date(year + amount, focusedDate.getMonth(), 1));
    announcement = view === "year" ? String(year) : `${decadeStart(year)} – ${decadeStart(year) + 9}`;
  }

  function onkeydown(event: KeyboardEvent) {
    const next = nextPeriodFocus(view, focusedDate, event.key, rtl);
    if (next) {
      event.preventDefault();
      void focusCell(next);
    }
  }

  const prevLabel = $derived(formatLabel(view === "year" ? config.labels.previousYear : config.labels.previousDecade));
  const nextLabel = $derived(formatLabel(view === "year" ? config.labels.nextYear : config.labels.nextDecade));
</script>

<div class="ec-period">
  <div class="ec-calendar-header">
    <button type="button" class="ec-button ec-button-icon" aria-label={prevLabel} onclick={() => step(-1)}>
      <Icon name={rtl ? "chevron-right" : "chevron-left"} />
    </button>
    {#if ontitleclick}
      <button
        type="button"
        class="ec-button ec-calendar-title"
        aria-label="{title}, {formatLabel(config.labels.chooseYear)}"
        onclick={ontitleclick}
      >
        <span id="{uid}-title">{title}</span>
      </button>
    {:else}
      <span class="ec-calendar-title" id="{uid}-title">{title}</span>
    {/if}
    <button type="button" class="ec-button ec-button-icon" aria-label={nextLabel} onclick={() => step(1)}>
      <Icon name={rtl ? "chevron-left" : "chevron-right"} />
    </button>
  </div>
  <table bind:this={table} class="ec-period-grid" role="grid" aria-labelledby="{uid}-title" {onkeydown}>
    <tbody>
      {#each rows as row, r (r)}
        <tr>
          {#each row as cell (cell.key)}
            <td role="gridcell" aria-selected={cell.isSelected}>
              <button
                type="button"
                class="ec-period-button"
                class:ec-period-current={cell.isCurrent}
                class:ec-period-selected={cell.isSelected}
                class:ec-period-outside={cell.isOutside}
                data-period={cell.key}
                tabindex={cell.key === focusKey ? 0 : -1}
                aria-label={ariaOf(cell.date)}
                aria-current={cell.isCurrent ? (view === "year" ? "date" : "true") : undefined}
                aria-disabled={cell.isDisabled ? "true" : undefined}
                onclick={() => !cell.isDisabled && onselect?.(cell.date)}
                onfocus={() => {
                  // Focusing an outside year (pointer down) must not switch the decade before the click lands.
                  if (!cell.isOutside) focusedDate = adopt(cell.date);
                }}
              >
                {labelOf(cell.date)}
              </button>
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
  <div class="ec-visually-hidden" aria-live="polite" aria-atomic="true">{announcement}</div>
</div>

<style>
  .ec-period {
    display: inline-flex;
    flex-direction: column;
    gap: var(--ec-space-2);
    min-width: calc(var(--ec-cell-size) * 7);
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
  .ec-period-grid {
    width: 100%;
    border-collapse: collapse;
  }
  td {
    padding: var(--ec-space-1);
    text-align: center;
  }
  .ec-period-button {
    width: 100%;
    min-width: 52px;
    height: calc(var(--ec-cell-size) * 1.2);
    border: 1px solid transparent;
    border-radius: var(--ec-radius);
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .ec-period-button:hover:not([aria-disabled]) {
    background: var(--ec-color-hover);
  }
  .ec-period-button:focus-visible {
    outline: none;
    box-shadow: var(--ec-focus-ring);
  }
  .ec-period-current {
    border-color: var(--ec-color-today);
    font-weight: var(--ec-font-weight-strong);
  }
  .ec-period-outside {
    color: var(--ec-color-text-muted);
  }
  .ec-period-button.ec-period-selected {
    background: var(--ec-color-accent);
    color: var(--ec-color-on-accent);
  }
  .ec-period-button[aria-disabled] {
    color: var(--ec-color-text-disabled);
    cursor: not-allowed;
  }
</style>
