<script lang="ts">
  /** <ensue-date-time-picker> examples (TASKS 5.6), incl. the scout-web Schedule editor setup. */
  import { addDays, startOfDay } from "../../src/lib";

  let { theme }: { theme: "light" | "dark" | "auto" } = $props();
  let picked: Date | null = $state(null);
  const now = new Date();
</script>

<div class="examples">
  <section>
    <h3>scout-web editor format (MM/dd/yyyy hh:mm a, 30 min)</h3>
    <ensue-date-time-picker
      data-testid="dtp-basic"
      {theme}
      label="Event start"
      format="MM/dd/yyyy hh:mm a"
      step="30"
      onchange={(e: CustomEvent<{ value: Date | null }>) => (picked = e.detail.value)}
    ></ensue-date-time-picker>
    <p>Value: <code data-testid="dtp-basic-value">{picked ? picked.toLocaleString() : "none"}</code></p>
  </section>
  <section>
    <h3>Next 7 days from now, typing, 24-hour list</h3>
    <ensue-date-time-picker
      {theme}
      label="Delivery"
      min={now}
      max={addDays(startOfDay(now), 8)}
      allow-typing
      time-format="HH:mm"
      show-clear
    ></ensue-date-time-picker>
  </section>
</div>

<style>
  .examples {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 24px;
  }
  section h3 {
    margin: 0 0 8px;
    font-size: 14px;
  }
</style>
