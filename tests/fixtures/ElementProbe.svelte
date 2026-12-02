<script lang="ts">
  import type { ElementContext } from "../../src/elements/base";

  let props: ElementContext & Record<string, unknown> = $props();
  let opened = $state(0);

  export function open(times = 1) {
    opened += times;
    return opened;
  }
</script>

<div class="probe" data-opened={opened}>
  <span data-testid="label">{String(props.label)}</span>
  <span data-testid="count">{String(props.count)}</span>
  <span data-testid="enabled">{String(props.enabled)}</span>
  <span data-testid="when">{props.when instanceof Date ? (props.when as Date).toISOString() : "none"}</span>
  <span data-testid="data">{JSON.stringify(props.data)}</span>
  <span data-testid="mode">{String(props.mode)}</span>
  <span data-testid="theme">{String(props.theme)}</span>
  <span data-testid="fdow">{String(props.firstDayOfWeek)}</span>
  <span data-testid="static">{String(props.fixed)}</span>
  <button type="button" onclick={() => props.emit("probe-click", { at: 1 })}>emit</button>
</div>
