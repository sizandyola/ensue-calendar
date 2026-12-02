<script lang="ts">
  /** <ensue-date-range-picker> examples (TASKS 4.8): with and without presets, two pickers for comparisons. */
  import { lastDays, lastHours, lastMonth, lastMonths, thisMonth, today, yesterday } from "../../src/lib/presets";
  import { addDays, startOfDay } from "../../src/lib";
  import type { DateRange } from "../../src/types";

  let { theme }: { theme: "light" | "dark" | "auto" } = $props();

  // The scout-web chart presets (ADOPTION-scout-web.md).
  const presets = [
    lastHours(1),
    lastHours(3),
    lastHours(6),
    lastHours(12),
    lastHours(24),
    lastHours(48),
    today(),
    yesterday(),
    lastDays(7),
    thisMonth(),
    lastMonth(),
    lastMonths(3),
  ];
  const day = startOfDay(new Date());
  type Change = { value: DateRange | null; presetId: string | null; source: string };
  let last: Change | null = $state(null);
  let range1: DateRange | null = $state(null);
  let range2: DateRange | null = $state(null);
  const fmt = (r: DateRange | null) => (r ? `${r.start.toLocaleString()} → ${r.end.toLocaleString()}` : "none");
</script>

<div class="examples">
  <section>
    <h3>Presets (scout-web chart set)</h3>
    <ensue-date-range-picker
      data-testid="drp-presets"
      {theme}
      label="Chart range"
      {presets}
      open-on-focus
      onchange={(e: CustomEvent<Change>) => (last = e.detail)}
    ></ensue-date-range-picker>
    <p>
      Value: <code data-testid="drp-presets-value">{fmt(last?.value ?? null)}</code><br />
      Preset: <code data-testid="drp-presets-id">{last?.presetId ?? "—"}</code> · source:
      <code data-testid="drp-presets-source">{last?.source ?? "—"}</code>
    </p>
  </section>

  <section>
    <h3>Custom range only, with limits</h3>
    <ensue-date-range-picker
      data-testid="drp-custom"
      {theme}
      label="Booking"
      min={addDays(day, -60)}
      max={addDays(day, 60)}
      show-clear
      required
    ></ensue-date-range-picker>
    <p>±60 days, Apply/Cancel.</p>
  </section>

  <section>
    <h3>Custom range with time of day</h3>
    <ensue-date-range-picker data-testid="drp-time" {theme} label="Shift window" with-time time-step="60"
    ></ensue-date-range-picker>
    <p>Start and end time selects under the calendars (RP-8).</p>
  </section>

  <section class="wide">
    <h3>Compare two periods</h3>
    <div class="row">
      <ensue-date-range-picker
        {theme}
        label="Period A"
        {presets}
        onchange={(e: CustomEvent<Change>) => (range1 = e.detail.value)}
      ></ensue-date-range-picker>
      <span>vs</span>
      <ensue-date-range-picker
        {theme}
        label="Period B"
        {presets}
        onchange={(e: CustomEvent<Change>) => (range2 = e.detail.value)}
      ></ensue-date-range-picker>
    </div>
    <p>A: <code>{fmt(range1)}</code><br />B: <code>{fmt(range2)}</code></p>
  </section>
</div>

<style>
  .examples {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 24px;
  }
  .wide {
    grid-column: 1 / -1;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }
  section h3 {
    margin: 0 0 8px;
    font-size: 14px;
  }
</style>
