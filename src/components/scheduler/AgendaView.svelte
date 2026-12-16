<script lang="ts">
  /** Agenda view (PRD SC-6): events grouped by day for a configurable span; empty state. */
  import HookSlot from "../ui/HookSlot.svelte";
  import EventContent from "./EventContent.svelte";
  import { agendaTimeText, eventStyle, type DateHeaderContext, type EventHookContext } from "./context";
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
  const weekdayShort = (d: Date) => d.toLocaleDateString(config.locale, { weekday: "short" });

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
                <!-- Syncfusion layout (SC-6): day number over the short weekday; the full date is the name. -->
                <button
                  type="button"
                  class="ec-agenda-date-button"
                  aria-label={dayLabel(group.day)}
                  onclick={() => ondate?.(group.day)}
                >
                  <span class="ec-agenda-daynum">{group.day.getDate()}</span>
                  <span class="ec-agenda-weekday">{weekdayShort(group.day)}</span>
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
                      timeText: agendaTimeText(event, group.day, config),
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
    padding: var(--ec-space-2) 0 var(--ec-space-2) var(--ec-space-2);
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
  /* Syncfusion layout (SC-6): a narrow date column, then the day's events, each underlined. */
  .ec-agenda-day {
    display: grid;
    grid-template-columns: 60px 1fr;
    gap: var(--ec-space-2);
  }
  /* Date at the start of its column, level with the top of the day's first event. */
  .ec-agenda-date {
    margin: 0;
    padding-top: calc(var(--ec-space-2) + 2px);
    padding-inline-start: var(--ec-space-3);
    font-size: var(--ec-font-size);
    font-weight: 400;
  }
  .ec-agenda-date-button {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--ec-color-text);
    font: inherit;
    cursor: pointer;
  }
  .ec-agenda-daynum {
    font-size: calc(var(--ec-font-size-large) * 1.125);
    line-height: 1.3;
  }
  .ec-agenda-weekday {
    font-size: calc(var(--ec-font-size) - 1px);
  }
  .ec-today .ec-agenda-date-button {
    color: var(--ec-color-today);
  }
  .ec-agenda-events > li {
    padding: var(--ec-space-2) 0;
    border-bottom: 1px solid var(--ec-color-border);
  }
  /* Title and location on the first line, the time under them; a coloured bar at the start. */
  .ec-agenda-event {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: var(--ec-space-2);
    row-gap: 2px;
    width: 100%;
    padding: var(--ec-space-3) var(--ec-space-2);
    border: 0;
    border-inline-start: 3px solid var(--ec-event-color);
    border-radius: 0;
    background: transparent;
    color: var(--ec-color-text);
    line-height: 1.4;
    white-space: normal;
  }
  .ec-agenda-event:hover {
    background: var(--ec-color-hover);
  }
  .ec-agenda-event :global(.ec-event-title) {
    order: 0;
    font-size: var(--ec-font-size);
    font-weight: 400;
  }
  /* "Title, location" as Syncfusion wrote it; the comma is visual only (the name already has a separator). */
  .ec-agenda-event :global(.ec-event-title:has(~ .ec-event-location)::after) {
    content: "," / "";
  }
  .ec-agenda-event :global(.ec-event-location) {
    order: 1;
    color: color-mix(in srgb, var(--ec-color-text) 50%, var(--ec-color-text-muted));
    font-size: var(--ec-font-size-small);
  }
  .ec-agenda-event :global(.ec-event-time) {
    order: 2;
    flex-basis: 100%;
    color: var(--ec-color-text-muted);
    font-size: var(--ec-font-size-small);
  }
  @media (max-width: 480px) {
    .ec-agenda-day {
      grid-template-columns: 48px 1fr;
    }
  }
</style>
