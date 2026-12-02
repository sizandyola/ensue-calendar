<script lang="ts">
  /** Agenda view (PRD SC-6): events grouped by day for a configurable span; empty state. */
  import HookSlot from "../ui/HookSlot.svelte";
  import EventContent from "./EventContent.svelte";
  import { eventStyle, eventTimeText, type DateHeaderContext, type EventHookContext } from "./context";
  import type { RenderHook } from "../../types";
  import type { ResolvedCalendarConfig } from "../../lib/config";
  import { formatLabel } from "../../lib/config/labels";
  import { toISODateString } from "../../lib/format/iso";
  import { isSameDay } from "../../lib/date/math";
  import { agendaDays, type CalendarEvent, type EventCategory } from "../../lib/scheduler";

  let {
    config,
    days,
    events,
    categories = [],
    today = new Date(),
    eventHook,
    dateHeaderHook,
    eventRendered,
    onevent,
    ondate,
  }: {
    config: ResolvedCalendarConfig;
    days: Date[];
    events: CalendarEvent[];
    categories?: EventCategory[];
    today?: Date;
    eventHook?: RenderHook<EventHookContext> | null;
    dateHeaderHook?: RenderHook<DateHeaderContext> | null;
    eventRendered?: ((event: CalendarEvent, element: HTMLElement) => void) | null;
    onevent?: (event: CalendarEvent, element: HTMLElement) => void;
    ondate?: (date: Date) => void;
  } = $props();

  const groups = $derived(agendaDays(events, days).filter((g) => g.events.length > 0));
  const dayLabel = (d: Date) => d.toLocaleDateString(config.locale, { weekday: "long", month: "long", day: "numeric" });

  function applyRendered(node: HTMLElement, event: CalendarEvent) {
    eventRendered?.(event, node);
    return { update: (next: CalendarEvent) => eventRendered?.(next, node) };
  }
</script>

<div class="ec-agenda">
  {#if groups.length === 0}
    <p class="ec-agenda-empty">{formatLabel(config.labels.noEvents)}</p>
  {:else}
    <ul class="ec-agenda-days">
      {#each groups as group (toISODateString(group.day))}
        <li class="ec-agenda-day" class:ec-today={isSameDay(group.day, today)}>
          <h3 class="ec-agenda-date">
            <HookSlot hook={dateHeaderHook} context={{ view: "agenda", date: group.day }}>
              {#snippet fallback()}
                <button type="button" class="ec-agenda-date-button" onclick={() => ondate?.(group.day)}>
                  {dayLabel(group.day)}
                </button>
              {/snippet}
            </HookSlot>
          </h3>
          <ul class="ec-agenda-events">
            {#each group.events as event (event.id)}
              <li>
                <button
                  type="button"
                  class="ec-event ec-agenda-event"
                  data-event-id={event.id}
                  style={eventStyle(event, categories)}
                  use:applyRendered={event}
                  onclick={(e) => onevent?.(event, e.currentTarget)}
                >
                  <EventContent
                    hook={eventHook}
                    context={{
                      event,
                      view: "agenda",
                      timeText: eventTimeText(event, config),
                      start: event.start,
                      end: event.end,
                    }}
                  />
                </button>
              </li>
            {/each}
          </ul>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .ec-agenda {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: var(--ec-space-2);
  }
  .ec-agenda-empty {
    margin: var(--ec-space-4);
    color: var(--ec-color-text-muted);
    text-align: center;
  }
  .ec-agenda-days,
  .ec-agenda-events {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .ec-agenda-day {
    display: grid;
    grid-template-columns: minmax(140px, 200px) 1fr;
    gap: var(--ec-space-3);
    padding: var(--ec-space-2) 0;
    border-bottom: 1px solid var(--ec-color-border);
  }
  .ec-agenda-date {
    margin: 0;
    font-size: var(--ec-font-size);
  }
  .ec-agenda-date-button {
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--ec-color-text);
    font: inherit;
    font-weight: var(--ec-font-weight-strong);
    text-align: start;
    cursor: pointer;
  }
  .ec-today .ec-agenda-date-button {
    color: var(--ec-color-today);
  }
  .ec-agenda-events {
    display: flex;
    flex-direction: column;
    gap: var(--ec-space-1);
  }
  .ec-agenda-event {
    width: 100%;
    padding: var(--ec-space-1) var(--ec-space-2);
    line-height: 1.4;
    white-space: normal;
    flex-wrap: wrap;
    column-gap: var(--ec-space-2);
  }
  @media (max-width: 480px) {
    .ec-agenda-day {
      grid-template-columns: 1fr;
    }
  }
</style>
