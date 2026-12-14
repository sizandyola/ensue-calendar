<script lang="ts">
  /**
   * Scheduler toolbar (PRD SC-2): previous / next, title that opens a date navigator, Today, view switcher.
   * The navigator drills up like the date picker: month → year (title click) → decade, and back down on pick.
   * The whole toolbar can be replaced with the `toolbar` render hook.
   */
  import Icon from "../ui/Icon.svelte";
  import Popup from "../ui/Popup.svelte";
  import { tick } from "svelte";
  import CalendarGrid from "../ui/CalendarGrid.svelte";
  import PeriodGrid from "../ui/PeriodGrid.svelte";
  import HookSlot from "../ui/HookSlot.svelte";
  import type { RenderHook } from "../../types";
  import type { ResolvedCalendarConfig } from "../../lib/config";
  import { formatLabel } from "../../lib/config/labels";
  import { daysInMonth, startOfMonth } from "../../lib/date/math";
  import type { PeriodView } from "../../lib/calendar/period-grid";
  import type { SchedulerView } from "../../lib/scheduler";
  import type { ToolbarContext } from "./context";

  let {
    config,
    context,
    canPrevious = true,
    canNext = true,
    minDate = null,
    maxDate = null,
    hook,
  }: {
    config: ResolvedCalendarConfig;
    context: ToolbarContext;
    canPrevious?: boolean;
    canNext?: boolean;
    minDate?: Date | null;
    maxDate?: Date | null;
    hook?: RenderHook<ToolbarContext> | null;
  } = $props();

  const labels = $derived(config.labels);
  const viewLabel = (v: SchedulerView) =>
    formatLabel(
      v === "day"
        ? labels.viewDay
        : v === "week"
          ? labels.viewWeek
          : v === "workWeek"
            ? labels.viewWorkWeek
            : v === "month"
              ? labels.viewMonth
              : labels.viewAgenda,
    );

  let titleButton: HTMLButtonElement | undefined = $state();
  let navigatorOpen = $state(false);
  let navMonth = $state(startOfMonth(new Date()));
  let navView = $state<"month" | PeriodView>("month");
  let navFocused = $state(new Date());
  let navBody: HTMLElement | undefined = $state();

  function openNavigator(date: Date) {
    navView = "month";
    navFocused = date;
    navMonth = startOfMonth(date);
  }

  async function setNavView(next: "month" | PeriodView) {
    navView = next;
    if (next === "month") navMonth = startOfMonth(navFocused);
    await tick();
    navBody?.querySelector<HTMLElement>('button[tabindex="0"][data-date], button[tabindex="0"][data-period]')?.focus();
  }

  function pickPeriod(date: Date) {
    // PeriodGrid keeps the day (and the month in the decade view) in `navFocused`.
    const y = date.getFullYear();
    const m = navView === "multi-year" ? navFocused.getMonth() : date.getMonth();
    navFocused = new Date(y, m, Math.min(navFocused.getDate(), daysInMonth(new Date(y, m, 1))));
    void setNavView(navView === "multi-year" ? "year" : "month");
  }
</script>

<HookSlot {hook} {context} class="ec-scheduler-toolbar-hook">
  {#snippet fallback(ctx)}
    <div class="ec-scheduler-toolbar" role="toolbar" aria-label={formatLabel(labels.calendar)}>
      <div class="ec-toolbar-group">
        <button
          type="button"
          class="ec-button ec-button-icon"
          aria-label={formatLabel(labels.previousPeriod)}
          disabled={!canPrevious}
          onclick={ctx.previous}
        >
          <Icon name="chevron-left" />
        </button>
        <button
          type="button"
          class="ec-button ec-button-icon"
          aria-label={formatLabel(labels.nextPeriod)}
          disabled={!canNext}
          onclick={ctx.next}
        >
          <Icon name="chevron-right" />
        </button>
        <button
          type="button"
          class="ec-button ec-toolbar-title"
          bind:this={titleButton}
          aria-haspopup="dialog"
          aria-expanded={navigatorOpen}
          onclick={() => {
            openNavigator(ctx.date);
            navigatorOpen = !navigatorOpen;
          }}
        >
          <span aria-live="polite">{ctx.title}</span>
          <span class="ec-toolbar-caret" aria-hidden="true"></span>
        </button>
      </div>
      <!-- Syncfusion layout (SC-2): Today | view switcher, flat text buttons, on the end side -->
      <div class="ec-toolbar-group ec-toolbar-end">
        <button type="button" class="ec-button ec-toolbar-flat ec-toolbar-today" onclick={ctx.today}>
          {formatLabel(labels.today)}
        </button>
        {#if ctx.views.length > 1}
          <div class="ec-toolbar-group ec-toolbar-views" role="group" aria-label={formatLabel(labels.views)}>
            {#each ctx.views as v (v)}
              <button
                type="button"
                class="ec-button ec-toolbar-flat ec-toolbar-view"
                data-view={v}
                aria-pressed={ctx.view === v}
                onclick={() => ctx.setView(v)}
              >
                {viewLabel(v)}
              </button>
            {/each}
          </div>
        {/if}
      </div>
    </div>
    <Popup bind:open={navigatorOpen} anchor={titleButton} label={formatLabel(labels.chooseMonthAndYear)}>
      <div bind:this={navBody} class="ec-toolbar-navigator">
        {#if navView === "month"}
          <CalendarGrid
            {config}
            bind:month={navMonth}
            bind:focusedDate={navFocused}
            selected={ctx.date}
            min={minDate}
            max={maxDate}
            onselect={(d) => {
              navigatorOpen = false;
              ctx.setDate(d);
            }}
            ontitleclick={() => setNavView("year")}
          />
        {:else}
          <PeriodGrid
            view={navView}
            {config}
            bind:focusedDate={navFocused}
            selected={ctx.date}
            min={minDate}
            max={maxDate}
            onselect={pickPeriod}
            ontitleclick={navView === "year" ? () => setNavView("multi-year") : undefined}
          />
        {/if}
      </div>
    </Popup>
  {/snippet}
</HookSlot>

<style>
  .ec-scheduler-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--ec-space-2);
    padding: var(--ec-space-2);
    border-bottom: 1px solid var(--ec-color-border);
  }
  .ec-toolbar-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ec-space-1);
  }
  .ec-scheduler-toolbar .ec-button-icon {
    border-color: transparent;
    background: transparent;
    font-size: var(--ec-font-size-large);
  }
  .ec-scheduler-toolbar :global(.ec-button-icon .ec-icon) {
    stroke-width: 2.5;
  }
  /* Current date / range: body size at medium weight, so it does not outweigh the controls around it. */
  .ec-toolbar-title {
    gap: var(--ec-space-1);
    border-color: transparent;
    background: transparent;
    font-size: var(--ec-font-size);
    font-weight: 500;
  }
  /* Solid down triangle after the title (Syncfusion's drop-down arrow). */
  .ec-toolbar-caret {
    width: 0;
    height: 0;
    border-inline: 5px solid transparent;
    border-top: 5px solid currentColor;
  }
  /* Flat text buttons: Today and the views, upper case; the active view in the accent colour. */
  .ec-toolbar-flat {
    padding-inline: var(--ec-space-2);
    border-color: transparent;
    background: transparent;
    font-size: var(--ec-font-size-small);
    font-weight: 400;
    text-transform: uppercase;
  }
  .ec-toolbar-flat:hover:not(:disabled) {
    background: var(--ec-color-hover);
  }
  .ec-toolbar-today {
    position: relative;
    margin-inline-end: var(--ec-space-1);
  }
  .ec-toolbar-today:has(+ .ec-toolbar-views)::after {
    content: "";
    position: absolute;
    inset-block: 2px;
    inset-inline-end: calc(-1 * var(--ec-space-1) - 1px);
    border-inline-end: 1px solid var(--ec-color-border);
  }
  .ec-toolbar-views {
    gap: 0;
    padding-inline-start: var(--ec-space-1);
  }
  .ec-toolbar-view[aria-pressed="true"] {
    color: var(--ec-color-accent);
  }
</style>
