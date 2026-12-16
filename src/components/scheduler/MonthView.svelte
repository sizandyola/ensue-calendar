<script lang="ts">
  /**
   * Month view (PRD SC-4): week rows, configurable first day of week, today, event chips (time · title · location),
   * multi-day and all-day bars across cells, "+N more" opening a day list, optional week numbers (SC-14).
   */
  import HookSlot from "../ui/HookSlot.svelte";
  import EventContent from "./EventContent.svelte";
  import { measureHeight } from "./measure";
  import {
    eventStyle,
    eventTimeText,
    spanTimes,
    type CellHookContext,
    type DateHeaderContext,
    type EventHookContext,
  } from "./context";
  import type { RenderHook } from "../../types";
  import type { ResolvedCalendarConfig } from "../../lib/config";
  import { formatLabel } from "../../lib/config/labels";
  import { getMonthNames, getWeekdayNames } from "../../lib/format/intl";
  import { addDays, diffInCalendarDays, getISOWeek, isSameDay, isSameMonth } from "../../lib/date/math";
  import { toISODateString } from "../../lib/format/iso";
  import {
    hiddenCounts,
    layoutSpans,
    lastEventDay,
    resizeEvent,
    shiftEventDays,
    type CalendarEvent,
    type EventCategory,
  } from "../../lib/scheduler";
  import { trackPointer } from "./drag";

  let {
    config,
    date,
    days,
    columns,
    events,
    categories = [],
    today = new Date(),
    showWeekNumber = false,
    eventHook,
    cellHook,
    dateHeaderHook,
    eventRendered,
    canDrag = () => false,
    canResize = () => false,
    canSelect = false,
    isDayAllowed = () => true,
    oncell,
    onevent,
    ondate,
    onmore,
    onchange,
    onselectrange,
  }: {
    config: ResolvedCalendarConfig;
    date: Date;
    days: Date[];
    columns: number;
    events: CalendarEvent[];
    categories?: EventCategory[];
    today?: Date;
    showWeekNumber?: boolean;
    eventHook?: RenderHook<EventHookContext> | null;
    cellHook?: RenderHook<CellHookContext> | null;
    dateHeaderHook?: RenderHook<DateHeaderContext> | null;
    eventRendered?: ((event: CalendarEvent, element: HTMLElement) => void) | null;
    oncell?: (start: Date, end: Date, element: HTMLElement) => void;
    onevent?: (event: CalendarEvent, element: HTMLElement) => void;
    ondate?: (date: Date) => void;
    onmore?: (day: Date, events: CalendarEvent[], element: HTMLElement) => void;
    canDrag?: (event: CalendarEvent) => boolean;
    canResize?: (event: CalendarEvent) => boolean;
    canSelect?: boolean;
    /** Days outside min/max are shown disabled (SC-19). */
    isDayAllowed?: (day: Date) => boolean;
    onchange?: (event: CalendarEvent, previous: CalendarEvent, action: "move" | "resize") => void;
    onselectrange?: (start: Date, end: Date, element: HTMLElement) => void;
  } = $props();

  const CHIP = 22; // px per bar row (matches CSS)
  const HEADER = 36; // px for the date number row (keep in step with .ec-month-cell-head)
  let rowHeight = $state(0);
  const maxRows = $derived(rowHeight > HEADER + CHIP ? Math.max(1, Math.floor((rowHeight - HEADER - CHIP) / CHIP)) : 3);

  const weeks = $derived(
    Array.from({ length: Math.ceil(days.length / columns) }, (_, w) => days.slice(w * columns, (w + 1) * columns)),
  );
  const layouts = $derived(weeks.map((week) => layoutSpans(events, week, { include: "all" })));
  const hiddenByWeek = $derived(layouts.map((l, w) => hiddenCounts(l, weeks[w].length, maxRows)));
  const weekdayShort = $derived(config.labels.weekdayNamesShort ?? getWeekdayNames(config.locale, "short"));
  const weekdayLong = $derived(config.labels.weekdayNames ?? getWeekdayNames(config.locale, "long"));
  const monthShort = $derived(config.labels.monthNamesShort ?? getMonthNames(config.locale, "short"));
  // Day numbers in the cells; the 1st of a month carries its name ("Dec 1", "Jan 1"), like Syncfusion.
  const dateText = (d: Date) => (d.getDate() === 1 ? `${monthShort[d.getMonth()]} ${d.getDate()}` : `${d.getDate()}`);
  const dayLabel = (d: Date) => d.toLocaleDateString(config.locale, { dateStyle: "full" });

  function applyRendered(node: HTMLElement, event: CalendarEvent) {
    eventRendered?.(event, node);
    return { update: (next: CalendarEvent) => eventRendered?.(next, node) };
  }

  // ── drag between days, resize multi-day bars, drag-select days (SC-13) ─────
  let rowEls: HTMLElement[] = $state([]);
  let drag = $state.raw<{ event: CalendarEvent; preview: CalendarEvent; mode: "move" | "resize" | "select" } | null>(
    null,
  );

  function pointToDay(x: number, y: number): Date {
    let w = rowEls.findIndex((row) => {
      const r = row?.getBoundingClientRect();
      return r && y >= r.top && y < r.bottom;
    });
    if (w < 0) w = y < (rowEls[0]?.getBoundingClientRect().top ?? 0) ? 0 : weeks.length - 1;
    const rect = rowEls[w]?.getBoundingClientRect() ?? new DOMRect();
    const week = weeks[w];
    const i = Math.max(
      0,
      Math.min(week.length - 1, Math.floor(((x - rect.left) / Math.max(1, rect.width)) * week.length)),
    );
    return week[i];
  }

  function startMove(e: PointerEvent, event: CalendarEvent) {
    if (e.button !== 0 || !canDrag(event)) return;
    const origin = pointToDay(e.clientX, e.clientY);
    trackPointer(e, {
      onstart: () => (drag = { event, preview: event, mode: "move" }),
      onmove: (x, y) =>
        (drag = { event, preview: shiftEventDays(event, diffInCalendarDays(pointToDay(x, y), origin)), mode: "move" }),
      onend: () => finish(),
      oncancel: () => (drag = null),
    });
  }

  function startResize(e: PointerEvent, event: CalendarEvent) {
    e.stopPropagation();
    if (e.button !== 0 || !canResize(event)) return;
    trackPointer(e, {
      onstart: () => (drag = { event, preview: event, mode: "resize" }),
      onmove: (x, y) => {
        const delta = diffInCalendarDays(pointToDay(x, y), lastEventDay(event));
        const preview = event.allDay
          ? resizeEvent(event, pointToDay(x, y))
          : resizeEvent(event, addDays(event.end, delta));
        drag = { event, preview, mode: "resize" };
      },
      onend: () => finish(),
      oncancel: () => (drag = null),
    });
  }

  function startSelect(e: PointerEvent, day: Date) {
    if (!canSelect || e.button !== 0 || e.pointerType === "touch") return;
    const anchor = e.currentTarget as HTMLElement;
    const select = (d: Date): CalendarEvent => {
      const [a, b] = d >= day ? [day, d] : [d, day];
      return { id: "__select", title: "", start: a, end: addDays(b, 1), allDay: true };
    };
    trackPointer(e, {
      onstart: () => (drag = { event: select(day), preview: select(day), mode: "select" }),
      onmove: (x, y) => (drag = { event: drag!.event, preview: select(pointToDay(x, y)), mode: "select" }),
      onend: () => {
        const sel = drag?.preview;
        drag = null;
        if (sel) onselectrange?.(sel.start, sel.end, anchor);
      },
      oncancel: () => (drag = null),
    });
  }

  function finish() {
    const current = drag;
    drag = null;
    if (!current || current.mode === "select") return;
    const { event, preview } = current;
    if (preview.start.getTime() === event.start.getTime() && preview.end.getTime() === event.end.getTime()) return;
    onchange?.(preview, event, current.mode);
  }

  const ghostLayouts = $derived(
    drag ? weeks.map((week) => layoutSpans([drag!.preview], week, { include: "all" })) : [],
  );

  // ── keyboard (A11Y-2): one tab stop, arrows move between days, Enter/Space create ──
  let focusKey = $state<string | null>(null);
  const keys = $derived(days.map(toISODateString));
  const tabStopKey = $derived(
    focusKey && keys.includes(focusKey)
      ? focusKey
      : keys.includes(toISODateString(today))
        ? toISODateString(today)
        : days.find((d) => isSameMonth(d, date))
          ? toISODateString(days.find((d) => isSameMonth(d, date))!)
          : keys[0],
  );
  const gridLabel = $derived(date.toLocaleDateString(config.locale, { month: "long", year: "numeric" }));

  function onGridKeydown(e: KeyboardEvent) {
    const cell = e.target as HTMLElement;
    if (!cell.matches?.(".ec-month-cell")) return;
    const index = keys.indexOf(cell.dataset.date ?? "");
    if (index < 0) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      oncell?.(days[index], addDays(days[index], 1), cell);
      return;
    }
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    let next = index + (moves[e.key] ?? 0);
    if (e.key === "Home") next = index - (index % columns);
    if (e.key === "End") next = index - (index % columns) + columns - 1;
    if (next === index || !(e.key in moves || e.key === "Home" || e.key === "End")) return;
    e.preventDefault();
    next = Math.max(0, Math.min(keys.length - 1, next));
    focusKey = keys[next];
    cell.parentElement?.parentElement?.parentElement
      ?.querySelector<HTMLElement>(`.ec-month-cell[data-date="${keys[next]}"]`)
      ?.focus();
  }

  function eventsOn(day: Date) {
    const next = addDays(day, 1);
    return events.filter((e) => e.start < next && e.end > day);
  }
</script>

<!-- Roving focus lives on the cells; the grid handles their keys (A11Y-2). -->
<!-- svelte-ignore a11y_interactive_supports_focus -->
<div class="ec-month" style="--ec-month-cols: {columns}" role="grid" aria-label={gridLabel} onkeydown={onGridKeydown}>
  <div class="ec-month-head" role="row" class:ec-with-weeknum={showWeekNumber}>
    {#if showWeekNumber}<div class="ec-month-weeknum-head" aria-hidden="true"></div>{/if}
    {#each weeks[0] ?? [] as d (d.getDay())}
      <div class="ec-month-weekday" role="columnheader" aria-label={weekdayLong[d.getDay()]}>
        <span class="ec-weekday-long" aria-hidden="true">{weekdayLong[d.getDay()]}</span>
        <span class="ec-weekday-short" aria-hidden="true">{weekdayShort[d.getDay()]}</span>
      </div>
    {/each}
  </div>
  <div class="ec-month-body">
    {#each weeks as week, w (toISODateString(week[0]))}
      <div
        class="ec-month-week"
        class:ec-with-weeknum={showWeekNumber}
        role="row"
        use:measureHeight={(h) => w === 0 && (rowHeight = h)}
      >
        {#if showWeekNumber}
          {@const n = getISOWeek(week[Math.floor((week.length - 1) / 2)])}
          <div class="ec-month-weeknum" role="rowheader" aria-label={formatLabel(config.labels.weekNumber, { n })}>
            {n}
          </div>
        {/if}
        <div class="ec-month-cells" bind:this={rowEls[w]}>
          {#each week as day, i (toISODateString(day))}
            {@const hidden = hiddenByWeek[w][i]}
            {@const key = toISODateString(day)}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <div
              class="ec-month-cell"
              class:ec-month-outside={!isSameMonth(day, date)}
              class:ec-month-today={isSameDay(day, today)}
              class:ec-cell-disabled={!isDayAllowed(day)}
              role="gridcell"
              tabindex={key === tabStopKey ? 0 : -1}
              data-date={key}
              aria-current={isSameDay(day, today) ? "date" : undefined}
              onclick={(e) => oncell?.(day, addDays(day, 1), e.currentTarget as HTMLElement)}
              onfocus={() => (focusKey = key)}
              onpointerdown={(e) => startSelect(e, day)}
            >
              <span class="ec-visually-hidden">{dayLabel(day)}</span>
              <div class="ec-month-cell-head">
                <HookSlot hook={dateHeaderHook} context={{ view: "month", date: day }}>
                  {#snippet fallback()}
                    <button
                      type="button"
                      class="ec-month-date"
                      tabindex="-1"
                      aria-label="{formatLabel(config.labels.dayView)}: {dayLabel(day)}"
                      onclick={(e) => {
                        e.stopPropagation();
                        ondate?.(day);
                      }}
                    >
                      {dateText(day)}
                    </button>
                  {/snippet}
                </HookSlot>
              </div>
              {#if cellHook}
                <HookSlot
                  hook={cellHook}
                  context={{ view: "month", start: day, end: addDays(day, 1), allDay: true, isWorkHour: false }}
                  class="ec-month-cell-hook"
                />
              {/if}
              <!-- Bars live in the cell where they start and extend over the following cells. -->
              {#each layouts[w].filter((it) => it.startIndex === i && it.row < maxRows) as item (item.event.id)}
                <button
                  type="button"
                  class="ec-event ec-month-event"
                  class:ec-dragging={drag?.event === item.event}
                  class:ec-draggable={canDrag(item.event)}
                  class:ec-event-span={item.span > 1 || item.event.allDay}
                  class:ec-continues-before={item.continuesBefore}
                  class:ec-continues-after={item.continuesAfter}
                  class:ec-event-timed-span={!!spanTimes(item.event, false, false, config)}
                  data-event-id={item.event.id}
                  style="{eventStyle(item.event, categories)}; width: calc({item.span} * 100% + {item.span -
                    1}px - 4px); top: {HEADER + item.row * CHIP}px"
                  use:applyRendered={item.event}
                  onclick={(e) => {
                    e.stopPropagation();
                    onevent?.(item.event, e.currentTarget);
                  }}
                  onpointerdown={(e) => {
                    e.stopPropagation();
                    startMove(e, item.event);
                  }}
                >
                  <EventContent
                    compact
                    hook={eventHook}
                    span={spanTimes(item.event, item.continuesBefore, item.continuesAfter, config)}
                    context={{
                      event: item.event,
                      view: "month",
                      timeText: eventTimeText(item.event, config),
                      start: item.event.start,
                      end: item.event.end,
                    }}
                  />
                  {#if canResize(item.event) && (item.event.allDay || item.span > 1) && !item.continuesAfter}
                    <span
                      class="ec-resize-handle-x"
                      aria-hidden="true"
                      onpointerdown={(e) => startResize(e, item.event)}
                    ></span>
                  {/if}
                </button>
              {/each}
              {#each (ghostLayouts[w] ?? []).filter((g) => g.startIndex === i) as g (`ghost-${g.startIndex}`)}
                <div
                  class="ec-month-ghost"
                  class:ec-select-ghost={drag?.mode === "select"}
                  style="width: calc({g.span} * 100% + {g.span - 1}px - 4px); top: {HEADER}px"
                ></div>
              {/each}
              {#if hidden > 0}
                <button
                  type="button"
                  class="ec-month-more"
                  style="top: {HEADER + maxRows * CHIP}px"
                  onclick={(e) => {
                    e.stopPropagation();
                    onmore?.(day, eventsOn(day), e.currentTarget as HTMLElement);
                  }}
                >
                  {formatLabel(config.labels.moreEvents, { n: hidden })}
                </button>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  .ec-month {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    container-type: inline-size;
  }
  .ec-month-head,
  .ec-month-week {
    display: grid;
    grid-template-columns: 1fr;
  }
  .ec-month-head {
    grid-template-columns: repeat(var(--ec-month-cols), 1fr);
    border-bottom: 1px solid var(--ec-color-border);
  }
  .ec-month-head.ec-with-weeknum {
    grid-template-columns: 32px repeat(var(--ec-month-cols), 1fr);
  }
  .ec-month-week.ec-with-weeknum {
    grid-template-columns: 32px 1fr;
  }
  /* Syncfusion layout (SC-3): full weekday names and day numbers at the start of each cell, body size. */
  .ec-month-weekday {
    overflow: hidden;
    padding: var(--ec-space-3) var(--ec-space-2);
    border-inline-end: 1px solid var(--ec-color-border);
    color: var(--ec-color-text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ec-month-weekday:last-child {
    border-inline-end: 0;
  }
  .ec-weekday-short {
    display: none;
  }
  /* Narrow calendars fall back to short names. */
  @container (max-width: 640px) {
    .ec-weekday-long {
      display: none;
    }
    .ec-weekday-short {
      display: inline;
    }
  }
  .ec-month-body {
    display: flex;
    flex: 1;
    flex-direction: column;
  }
  .ec-month-week {
    flex: 1;
    min-height: 96px;
    border-bottom: 1px solid var(--ec-color-border);
  }
  .ec-month-weeknum {
    padding: var(--ec-space-1);
    border-inline-end: 1px solid var(--ec-color-border);
    color: var(--ec-color-text-muted);
    font-size: var(--ec-font-size-small);
    text-align: center;
  }
  .ec-month-cells {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--ec-month-cols), 1fr);
  }
  .ec-month-cell {
    position: relative;
    min-width: 0;
    border-inline-end: 1px solid var(--ec-color-border);
    cursor: pointer;
  }
  .ec-month-cell:last-of-type {
    border-inline-end: 0;
  }
  .ec-month-cell:hover {
    background: var(--ec-color-hover);
  }
  .ec-month-cell-head {
    display: flex;
    justify-content: flex-start;
    height: 36px;
    padding: var(--ec-space-1) var(--ec-space-1) 0;
  }
  .ec-month-date {
    height: 28px;
    padding: 0 4px;
    border: 0;
    border-radius: var(--ec-radius-round);
    background: transparent;
    color: var(--ec-color-text);
    font: inherit;
    cursor: pointer;
  }
  .ec-month-date:hover {
    text-decoration: underline;
  }
  .ec-month-date:focus-visible {
    outline: none;
    box-shadow: var(--ec-focus-ring);
  }
  .ec-month-today .ec-month-date {
    min-width: 28px;
    background: var(--ec-color-today);
    color: var(--ec-color-on-accent);
    font-weight: var(--ec-font-weight-strong);
  }
  .ec-month-more {
    position: absolute;
    left: 4px;
    right: 4px;
    height: 20px;
    padding: 0 4px;
    border: 0;
    border-radius: var(--ec-radius-small);
    background: transparent;
    color: var(--ec-color-text-muted);
    font: inherit;
    font-size: var(--ec-font-size-small);
    text-align: start;
    cursor: pointer;
  }
  .ec-month-more:hover {
    background: var(--ec-color-hover);
    color: var(--ec-color-text);
  }
  .ec-cell-disabled {
    background: var(--ec-color-surface-sunken);
    cursor: not-allowed;
  }
  .ec-draggable {
    touch-action: none;
  }
  .ec-dragging {
    opacity: 0.4;
  }
  .ec-resize-handle-x {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: 6px;
    cursor: ew-resize;
  }
  .ec-month-ghost {
    position: absolute;
    left: 2px;
    height: 20px;
    border: 2px dashed var(--ec-color-accent);
    border-radius: var(--ec-radius-small);
    background: var(--ec-color-accent-soft);
    pointer-events: none;
    z-index: 4;
  }
  .ec-month-event {
    position: absolute;
    left: 2px;
    height: 20px;
    z-index: 1;
  }
  .ec-month-cell:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 2px var(--ec-color-focus);
  }
</style>
