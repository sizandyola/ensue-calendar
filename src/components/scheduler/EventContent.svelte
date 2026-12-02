<script lang="ts">
  /** Default event content, or the `event` render hook (SC-17); applies `eventRendered` to the event element. */
  import HookSlot from "../ui/HookSlot.svelte";
  import type { RenderHook } from "../../types";
  import type { EventHookContext } from "./context";

  let {
    context,
    hook,
    compact = false,
  }: { context: EventHookContext; hook?: RenderHook<EventHookContext> | null; compact?: boolean } = $props();
</script>

<!-- eslint-disable svelte/no-useless-mustaches -- {" "} / {", "} keep separators that whitespace trimming would drop -->

<HookSlot {hook} {context}>
  {#snippet fallback(ctx)}
    <!-- The accessible name comes from this content; hidden parts add the end time and separators. -->
    {#if compact}
      {#if !ctx.event.allDay && ctx.view === "month"}<span class="ec-event-time">
          {ctx.timeText.split(" – ")[0]}
        </span><span class="ec-visually-hidden">{` – ${ctx.timeText.split(" – ")[1] ?? ""}, `}</span>{/if}<span
        class="ec-event-title"
      >
        {ctx.event.title}
      </span>{#if ctx.event.location}<span class="ec-visually-hidden">{", "}</span><span class="ec-event-location">
          {ctx.event.location}
        </span>{/if}
    {:else}
      <span class="ec-event-title">{ctx.event.title}</span><span class="ec-visually-hidden">{", "}</span><span
        class="ec-event-time"
      >
        {ctx.timeText}
      </span>{#if ctx.event.location}<span class="ec-visually-hidden">{", "}</span><span class="ec-event-location">
          {ctx.event.location}
        </span>{/if}
    {/if}
  {/snippet}
</HookSlot>
