<script lang="ts">
  /**
   * Scheduler toolbar (PRD SC-2): previous / next, title that opens a date navigator, Today, view switcher.
   * The whole toolbar can be replaced with the `toolbar` render hook.
   */
  import Icon from "../ui/Icon.svelte";
  import Popup from "../ui/Popup.svelte";
  import CalendarGrid from "../ui/CalendarGrid.svelte";
  import HookSlot from "../ui/HookSlot.svelte";
  import type { RenderHook } from "../../types";
  import type { ResolvedCalendarConfig } from "../../lib/config";
  import { formatLabel } from "../../lib/config/labels";
  import { startOfMonth } from "../../lib/date/math";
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
            navMonth = startOfMonth(ctx.date);
            navigatorOpen = !navigatorOpen;
          }}
        >
          <span aria-live="polite">{ctx.title}</span>
          <Icon name="chevron-down" />
        </button>
        <button type="button" class="ec-button" onclick={ctx.today}>{formatLabel(labels.today)}</button>
      </div>
      {#if ctx.views.length > 1}
        <div class="ec-toolbar-group ec-toolbar-views" role="group" aria-label={formatLabel(labels.views)}>
          {#each ctx.views as v (v)}
            <button
              type="button"
              class="ec-button ec-toolbar-view"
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
    <Popup bind:open={navigatorOpen} anchor={titleButton} label={formatLabel(labels.chooseMonthAndYear)}>
      <CalendarGrid
        {config}
        bind:month={navMonth}
        selected={ctx.date}
        min={minDate}
        max={maxDate}
        onselect={(d) => {
          navigatorOpen = false;
          ctx.setDate(d);
        }}
      />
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
  .ec-toolbar-title {
    border-color: transparent;
    background: transparent;
    font-size: var(--ec-font-size-large);
    font-weight: var(--ec-font-weight-strong);
  }
  .ec-toolbar-views {
    gap: 0;
  }
  .ec-toolbar-view {
    border-radius: 0;
    margin-inline-start: -1px;
  }
  .ec-toolbar-view:first-child {
    border-start-start-radius: var(--ec-radius);
    border-end-start-radius: var(--ec-radius);
  }
  .ec-toolbar-view:last-child {
    border-start-end-radius: var(--ec-radius);
    border-end-end-radius: var(--ec-radius);
  }
  .ec-toolbar-view[aria-pressed="true"] {
    position: relative;
    border-color: var(--ec-color-accent);
    background: var(--ec-color-accent);
    color: var(--ec-color-on-accent);
  }
</style>
