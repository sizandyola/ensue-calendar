<script lang="ts">
  /** CalendarGrid playground (TASKS 2.7): constraints, first day of week, single and range selection. */
  import CalendarGrid from "../../src/components/ui/CalendarGrid.svelte";
  import { resolveConfig } from "../../src/components/config.svelte";
  import { addDays, formatDate, startOfDay, type DayOfWeek } from "../../src/lib";

  let { theme }: { theme: "light" | "dark" | "auto" } = $props();

  let firstDayOfWeek = $state<DayOfWeek>(0);
  let mode = $state<"single" | "range">("single");
  let constrain = $state(false);
  let noWeekends = $state(false);
  let selected: Date | null = $state(null);
  let start: Date | null = $state(null);
  let end: Date | null = $state(null);

  const config = $derived(resolveConfig({ firstDayOfWeek }));
  const now = startOfDay(new Date());

  function onselect(date: Date) {
    if (mode === "single") {
      selected = date;
    } else if (!start || end) {
      start = date;
      end = null;
    } else if (date < start) {
      end = start;
      start = date;
    } else {
      end = date;
    }
  }
  const fmt = (d: Date | null) => (d ? formatDate(d, "EEE, MMM d, yyyy") : "—");
</script>

<div class="ec-root ec-theme-{theme} page" data-testid="calendar-grid">
  <div class="controls">
    <label>
      First day
      <select bind:value={firstDayOfWeek}>
        <option value={0}>Sunday</option><option value={1}>Monday</option><option value={6}>Saturday</option>
      </select>
    </label>
    <label>
      Mode
      <select bind:value={mode}><option value="single">Single</option><option value="range">Range</option></select>
    </label>
    <label><input type="checkbox" bind:checked={constrain} /> min/max ±10 days</label>
    <label><input type="checkbox" bind:checked={noWeekends} /> No weekends</label>
  </div>
  <CalendarGrid
    {config}
    today={now}
    selected={mode === "single" ? selected : null}
    rangeStart={mode === "range" ? start : null}
    rangeEnd={mode === "range" ? end : null}
    min={constrain ? addDays(now, -10) : null}
    max={constrain ? addDays(now, 10) : null}
    dateFilter={noWeekends ? (d: Date) => d.getDay() % 6 !== 0 : null}
    {onselect}
  />
  <p data-testid="grid-value">
    {#if mode === "single"}Selected: {fmt(selected)}{:else}Range: {fmt(start)} – {fmt(end)}{/if}
  </p>
</div>

<style>
  .page {
    display: block;
    padding: var(--ec-space-3);
    background: var(--ec-color-surface);
    border-radius: var(--ec-radius);
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ec-space-3);
    margin-bottom: var(--ec-space-3);
  }
</style>
