<script lang="ts">
  /** <ensue-scheduler> playground (TASKS 6.17): CRUD against an in-memory service, options to toggle. */
  import { apply, categories, seed, toEvent, type Occasion } from "./mock-service";

  let { theme }: { theme: "light" | "dark" | "auto" } = $props();
  let occasions: Occasion[] = $state(seed());
  let log: string[] = $state([]);
  let readonly = $state(false);
  let tooltip = $state(true);
  let weekNumbers = $state(false);
  let weekend = $state(true);
  let dragging = $state(true);
  const note = (text: string) => (log = [text, ...log].slice(0, 6));
  const now = new Date();
  const blocked = [
    {
      start: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12),
      end: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 13),
      label: "Lunch",
    },
  ];
</script>

<div class="controls">
  <label><input type="checkbox" bind:checked={readonly} /> read-only</label>
  <label><input type="checkbox" bind:checked={tooltip} /> tooltips</label>
  <label><input type="checkbox" bind:checked={weekNumbers} /> week numbers</label>
  <label><input type="checkbox" bind:checked={weekend} /> weekends</label>
  <label><input type="checkbox" bind:checked={dragging} /> drag &amp; resize</label>
</div>
<ensue-scheduler
  data-testid="scheduler"
  {theme}
  height="680px"
  events={occasions}
  eventMapper={toEvent}
  {categories}
  {blocked}
  {readonly}
  show-tooltip={tooltip}
  show-week-number={weekNumbers}
  show-weekend={weekend}
  allow-drag-and-drop={dragging}
  allow-resizing={dragging}
  oncreaterequest={(e: CustomEvent) => {
    occasions = apply(occasions, "create", e.detail.event);
    note(`created “${e.detail.event.title}”`);
  }}
  onupdaterequest={(e: CustomEvent) => {
    occasions = apply(occasions, "update", e.detail.event);
    note(`updated “${e.detail.event.title}”${e.detail.action ? ` (${e.detail.action})` : ""}`);
  }}
  ondeleterequest={(e: CustomEvent) => {
    occasions = apply(occasions, "delete", e.detail.event);
    note(`deleted “${e.detail.event.title}”`);
  }}
  onrangechange={(e: CustomEvent) =>
    note(`range ${e.detail.view}: ${e.detail.start.toDateString()} – ${e.detail.end.toDateString()}`)}
></ensue-scheduler>
<ol class="log" data-testid="scheduler-log" aria-label="Request log">
  {#each log as entry, i (i)}<li>{entry}</li>{/each}
</ol>

<style>
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 12px;
  }
  .log {
    margin: 12px 0 0;
    font-size: 12px;
    opacity: 0.8;
  }
</style>
