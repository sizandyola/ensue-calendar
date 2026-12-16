<script lang="ts">
  /**
   * Day / Week / Work Week views (PRD SC-5, SC-16): all-day row with spanning bars, time grid with configurable
   * visible hours and time scale, work-hours shading, current-time indicator, scroll to work hours, overlapping
   * events side by side.
   */
  import { onMount, tick } from "svelte";
  import HookSlot from "../ui/HookSlot.svelte";
  import EventContent from "./EventContent.svelte";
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
  import { formatDate } from "../../lib/format/pattern";
  import { getWeekdayNames } from "../../lib/format/intl";
  import { toISODateString } from "../../lib/format/iso";
  import { addDays, addMinutes, diffInCalendarDays, getISOWeek, isSameDay, startOfDay } from "../../lib/date/math";
  import {
    layoutDay,
    layoutSpans,
    moveEvent,
    resizeEvent,
    snapMinutes,
    type BlockedRange,
    type CalendarEvent,
    type EventCategory,
    type SchedulerView,
  } from "../../lib/scheduler";
  import { trackPointer } from "./drag";

  let {
    config,
    view,
    days,
    events,
    categories = [],
    today = new Date(),
    startHour = 0,
    endHour = 24,
    workStart = 540,
    workEnd = 1080,
    workDays = [1, 2, 3, 4, 5],
    highlightWorkHours = true,
    interval = 60,
    slotCount = 2,
    showWeekNumber = false,
    eventHook,
    cellHook,
    dateHeaderHook,
    eventRendered,
    blocked = [],
    canDrag = () => false,
    canResize = () => false,
    canSelect = false,
    oncell,
    onevent,
    ondate,
    onchange,
    onselectrange,
  }: {
    config: ResolvedCalendarConfig;
    view: SchedulerView;
    days: Date[];
    events: CalendarEvent[];
    categories?: EventCategory[];
    today?: Date;
    startHour?: number;
    endHour?: number;
    /** Work hours in minutes after midnight (SC-16). */
    workStart?: number;
    workEnd?: number;
    workDays?: readonly number[];
    /** Shade the slots outside work hours (SC-16); off = every slot plain. */
    highlightWorkHours?: boolean;
    /** Minutes per labelled row and slots per row (SC-16 timeScale). */
    interval?: number;
    slotCount?: number;
    showWeekNumber?: boolean;
    eventHook?: RenderHook<EventHookContext> | null;
    cellHook?: RenderHook<CellHookContext> | null;
    dateHeaderHook?: RenderHook<DateHeaderContext> | null;
    eventRendered?: ((event: CalendarEvent, element: HTMLElement) => void) | null;
    /** Shaded ranges where nothing can be created or dropped (SC-19). */
    blocked?: readonly BlockedRange[];
    canDrag?: (event: CalendarEvent) => boolean;
    canResize?: (event: CalendarEvent) => boolean;
    /** Drag across slots to select a range (mouse/pen; touch scrolls instead). */
    canSelect?: boolean;
    oncell?: (start: Date, end: Date, allDay: boolean, element: HTMLElement) => void;
    onevent?: (event: CalendarEvent, element: HTMLElement) => void;
    ondate?: (date: Date) => void;
    /** A drag or resize finished (SC-13); the scheduler validates and emits `updaterequest`. */
    onchange?: (event: CalendarEvent, previous: CalendarEvent, action: "move" | "resize") => void;
    onselectrange?: (start: Date, end: Date, element: HTMLElement) => void;
  } = $props();

  const SLOT = 24; // px per slot (matches CSS)
  const allDayItems = $derived(layoutSpans(events, days));
  const allDayRows = $derived(allDayItems.reduce((m, i) => Math.max(m, i.row + 1), 0));
  const timed = $derived(days.map((d) => layoutDay(events, d, { startHour, endHour })));
  const slotMinutes = $derived(Math.max(1, interval / Math.max(1, slotCount)));
  const slots = $derived(
    Array.from(
      { length: Math.ceil(((endHour - startHour) * 60) / slotMinutes) },
      (_, i) => startHour * 60 + i * slotMinutes,
    ),
  );
  const totalHeight = $derived(slots.length * SLOT);
  const weekdayShort = $derived(config.labels.weekdayNamesShort ?? getWeekdayNames(config.locale, "short"));
  const dayLabel = (d: Date) => d.toLocaleDateString(config.locale, { dateStyle: "full" });
  const at = (day: Date, minutes: number) =>
    addMinutes(new Date(day.getFullYear(), day.getMonth(), day.getDate()), minutes);

  let scroller: HTMLDivElement | undefined = $state();
  let now = $state(new Date());
  onMount(() => {
    const timer = setInterval(() => (now = new Date()), 60_000);
    return () => clearInterval(timer);
  });

  /** Scroll so the work day starts at the top (SC-5). */
  export async function scrollToMinutes(minutes: number) {
    await tick();
    if (scroller) scroller.scrollTop = Math.max(0, ((minutes - startHour * 60) / slotMinutes) * SLOT);
  }
  $effect(() => {
    void days;
    void scrollToMinutes(workStart);
  });

  const nowTop = $derived.by(() => {
    const m = now.getHours() * 60 + now.getMinutes();
    if (m < startHour * 60 || m > endHour * 60) return null;
    return ((m - startHour * 60) / slotMinutes) * SLOT;
  });

  function applyRendered(node: HTMLElement, event: CalendarEvent) {
    eventRendered?.(event, node);
    return { update: (next: CalendarEvent) => eventRendered?.(next, node) };
  }
  const isWorkSlot = (day: Date, m: number) => workDays.includes(day.getDay()) && m >= workStart && m < workEnd;

  // ── keyboard (A11Y-2): one tab stop in the grid, arrows move between slots/days, Enter/Space create ──
  const pad = (n: number) => String(n).padStart(2, "0");
  const slotKey = (day: Date, m: number) => `${toISODateString(day)}T${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  let focusSlot = $state<string | null>(null);
  const tabStopSlot = $derived.by(() => {
    const visible = (k: string | null) => !!k && days.some((d) => k.startsWith(toISODateString(d)));
    if (visible(focusSlot)) return focusSlot!;
    const day = days.find((d) => isSameDay(d, today)) ?? days[0];
    const m = slots.find((x) => x >= workStart) ?? slots[0];
    return day ? slotKey(day, m ?? 0) : null;
  });

  function onSlotKeydown(e: KeyboardEvent) {
    const el = e.target as HTMLElement;
    if (!el.matches?.(".ec-timegrid-slot")) return;
    const [dayKey, time] = (el.dataset.slot ?? "").split("T");
    let d = days.findIndex((x) => toISODateString(x) === dayKey);
    let i = slots.indexOf(+time.slice(0, 2) * 60 + +time.slice(3));
    if (d < 0 || i < 0) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      oncell?.(at(days[d], slots[i]), at(days[d], slots[i] + slotMinutes), false, el);
      return;
    }
    if (e.key === "ArrowUp") i--;
    else if (e.key === "ArrowDown") i++;
    else if (e.key === "ArrowLeft") d--;
    else if (e.key === "ArrowRight") d++;
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = slots.length - 1;
    else return;
    e.preventDefault();
    d = Math.max(0, Math.min(days.length - 1, d));
    i = Math.max(0, Math.min(slots.length - 1, i));
    focusSlot = slotKey(days[d], slots[i]);
    columnsEl?.querySelector<HTMLElement>(`[data-slot="${focusSlot}"]`)?.focus();
  }

  // ── drag, resize, select (SC-13) ───────────────────────────────────────────
  let columnsEl: HTMLDivElement | undefined = $state();
  let drag = $state.raw<{ event: CalendarEvent; preview: CalendarEvent; mode: "move" | "resize" | "select" } | null>(
    null,
  );

  /** Day column and snapped wall-clock minutes under a client point. */
  function pointToTime(x: number, y: number): { day: Date; minutes: number } {
    // A drag can outlive the view (e.g. the view changed mid-drag); fall back to a zero rect.
    const rect = columnsEl?.getBoundingClientRect() ?? new DOMRect();
    const index = Math.max(
      0,
      Math.min(days.length - 1, Math.floor(((x - rect.left) / Math.max(1, rect.width)) * days.length)),
    );
    const raw = ((y - rect.top) / SLOT) * slotMinutes + startHour * 60;
    const minutes = Math.max(startHour * 60, Math.min(endHour * 60, snapMinutes(raw, slotMinutes)));
    return { day: days[index], minutes };
  }
  const toDate = (p: { day: Date; minutes: number }) => at(p.day, p.minutes);

  function startMove(e: PointerEvent, event: CalendarEvent) {
    if (e.button !== 0 || !canDrag(event) || !columnsEl) return;
    const origin = pointToTime(e.clientX, e.clientY);
    trackPointer(e, {
      onstart: () => (drag = { event, preview: event, mode: "move" }),
      onmove: (x, y) => {
        const p = pointToTime(x, y);
        const dayDelta = diffInCalendarDays(p.day, origin.day);
        const start = addMinutes(addDays(event.start, dayDelta), p.minutes - origin.minutes);
        drag = { event, preview: moveEvent(event, start), mode: "move" };
      },
      onend: () => finish(),
      oncancel: () => (drag = null),
    });
  }

  function startResize(e: PointerEvent, event: CalendarEvent) {
    e.stopPropagation();
    if (e.button !== 0 || !canResize(event) || !columnsEl) return;
    trackPointer(e, {
      onstart: () => (drag = { event, preview: event, mode: "resize" }),
      onmove: (x, y) => {
        const end = toDate(pointToTime(x, y + SLOT / 2));
        drag = { event, preview: resizeEvent(event, end, slotMinutes), mode: "resize" };
      },
      onend: () => finish(),
      oncancel: () => (drag = null),
    });
  }

  function startSelect(e: PointerEvent, day: Date, minutes: number) {
    if (!canSelect || e.button !== 0 || e.pointerType === "touch" || !columnsEl) return;
    const anchor = e.currentTarget as HTMLElement;
    const select = (m: number): CalendarEvent => {
      const [a, b] = m >= minutes ? [minutes, m] : [m, minutes];
      return { id: "__select", title: "", start: at(day, a), end: at(day, b + slotMinutes) };
    };
    trackPointer(e, {
      onstart: () => (drag = { event: select(minutes), preview: select(minutes), mode: "select" }),
      onmove: (x, y) => {
        const p = pointToTime(x, y - SLOT / 2);
        drag = { event: drag!.event, preview: select(p.minutes), mode: "select" };
      },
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

  const ghosts = $derived(drag ? days.map((d) => layoutDay([drag!.preview], d, { startHour, endHour })) : []);
  const blockedByDay = $derived(
    days.map((d) =>
      layoutDay(
        blocked.map((b, i) => ({ id: `blocked-${i}`, title: b.label ?? "", start: b.start, end: b.end })),
        startOfDay(d),
        { startHour, endHour },
      ),
    ),
  );
</script>

<!-- eslint-disable svelte/no-useless-mustaches -- {" "} / {", "} keep separators that whitespace trimming would drop -->

<div class="ec-timegrid" style="--ec-days: {days.length}">
  <div class="ec-timegrid-head">
    <div class="ec-timegrid-gutter">
      {#if showWeekNumber && days.length}
        <span
          class="ec-weeknum"
          title={formatLabel(config.labels.weekNumber, { n: getISOWeek(days[Math.floor((days.length - 1) / 2)]) })}
        >
          W{getISOWeek(days[Math.floor((days.length - 1) / 2)])}
        </span>
      {/if}
    </div>
    {#each days as day (toISODateString(day))}
      <div class="ec-timegrid-dayhead" class:ec-today={isSameDay(day, today)}>
        <HookSlot hook={dateHeaderHook} context={{ view, date: day }}>
          {#snippet fallback()}
            <button
              type="button"
              class="ec-timegrid-date"
              aria-current={isSameDay(day, today) ? "date" : undefined}
              disabled={view === "day"}
              onclick={() => ondate?.(day)}
            >
              <span class="ec-timegrid-weekday">{weekdayShort[day.getDay()]}</span>{" "}<span
                class="ec-timegrid-daynum"
              >
                {day.getDate()}
              </span><span class="ec-visually-hidden">
                {`, ${formatLabel(config.labels.dayView)}: ${dayLabel(day)}`}
              </span>
            </button>
          {/snippet}
        </HookSlot>
      </div>
    {/each}
  </div>

  <div class="ec-timegrid-allday" style="--ec-allday-rows: {Math.max(1, allDayRows)}">
    <div class="ec-timegrid-gutter ec-timegrid-allday-label">{formatLabel(config.labels.allDay)}</div>
    <div class="ec-timegrid-allday-cells">
      {#each days as day (toISODateString(day))}
        <div
          class="ec-timegrid-allday-cell"
          role="button"
          tabindex="-1"
          aria-label="{formatLabel(config.labels.allDay)}, {dayLabel(day)}"
          onclick={(e) => oncell?.(day, at(day, 1440), true, e.currentTarget as HTMLElement)}
          onkeydown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              oncell?.(day, at(day, 1440), true, e.currentTarget as HTMLElement);
            }
          }}
        ></div>
      {/each}
      {#each allDayItems as item (`${item.event.id}-${item.startIndex}`)}
        <button
          type="button"
          class="ec-event ec-event-span ec-allday-event"
          class:ec-continues-before={item.continuesBefore}
          class:ec-continues-after={item.continuesAfter}
          class:ec-event-timed-span={!!spanTimes(item.event, false, false, config)}
          data-event-id={item.event.id}
          style="{eventStyle(
            item.event,
            categories,
          )}; left: calc({item.startIndex} * 100% / {days.length} + 2px); width: calc({item.span} * 100% / {days.length} - 4px); top: {item.row *
            22 +
            2}px"
          use:applyRendered={item.event}
          onclick={(e) => onevent?.(item.event, e.currentTarget)}
        >
          <EventContent
            compact
            hook={eventHook}
            span={spanTimes(item.event, item.continuesBefore, item.continuesAfter, config)}
            context={{
              event: item.event,
              view,
              timeText: eventTimeText(item.event, config),
              start: item.event.start,
              end: item.event.end,
            }}
          />
        </button>
      {/each}
    </div>
  </div>

  <div class="ec-timegrid-scroll" bind:this={scroller}>
    <div class="ec-timegrid-body" style="height: {totalHeight}px">
      <div class="ec-timegrid-gutter ec-timegrid-labels" aria-hidden="true">
        {#each slots as m, i (m)}
          {#if i % Math.max(1, slotCount) === 0}
            <div class="ec-timegrid-label" style="top: {i * SLOT}px">
              {formatDate(at(today, m), config.timeFormat, config.locale)}
            </div>
          {/if}
        {/each}
        {#if nowTop !== null && days.some((d) => isSameDay(d, now))}
          <!-- Current time in the gutter, like Syncfusion (SC-4). -->
          <div class="ec-timegrid-label ec-now-label" style="top: {nowTop}px">
            {formatDate(now, config.timeFormat, config.locale)}
          </div>
        {/if}
      </div>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="ec-timegrid-columns" bind:this={columnsEl} onkeydown={onSlotKeydown}>
        {#each days as day, d (toISODateString(day))}
          <div class="ec-timegrid-col" class:ec-today={isSameDay(day, today)} role="group" aria-label={dayLabel(day)}>
            {#each slots as m, i (m)}
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div
                class="ec-timegrid-slot"
                class:ec-work-hour={!highlightWorkHours || isWorkSlot(day, m)}
                class:ec-slot-major={i % Math.max(1, slotCount) === 0}
                role="button"
                tabindex={slotKey(day, m) === tabStopSlot ? 0 : -1}
                data-slot={slotKey(day, m)}
                onfocus={() => (focusSlot = slotKey(day, m))}
                aria-label="{dayLabel(day)} {formatDate(at(day, m), config.timeFormat, config.locale)}"
                onclick={(e) => oncell?.(at(day, m), at(day, m + slotMinutes), false, e.currentTarget as HTMLElement)}
                onpointerdown={(e) => startSelect(e, day, m)}
              >
                {#if cellHook}
                  <HookSlot
                    hook={cellHook}
                    context={{
                      view,
                      start: at(day, m),
                      end: at(day, m + slotMinutes),
                      allDay: false,
                      isWorkHour: isWorkSlot(day, m),
                    }}
                  />
                {/if}
              </div>
            {/each}
            {#each blockedByDay[d] as b (b.event.id)}
              <div
                class="ec-blocked"
                style="top: {b.top * totalHeight}px; height: {b.height * totalHeight}px"
                title={b.event.title}
              >
                {#if b.event.title}<span>{b.event.title}</span>{/if}
              </div>
            {/each}
            {#each timed[d] as item (`${item.event.id}-${toISODateString(day)}`)}
              <button
                type="button"
                class="ec-event ec-timed-event"
                class:ec-dragging={drag?.event === item.event}
                class:ec-draggable={canDrag(item.event)}
                class:ec-continues-before={item.continuesBefore}
                class:ec-continues-after={item.continuesAfter}
                data-event-id={item.event.id}
                style="{eventStyle(item.event, categories)}; top: {item.top * totalHeight}px; height: {Math.max(
                  18,
                  item.height * totalHeight - 2,
                )}px; left: calc({item.column} * 100% / {item.columns}); width: calc({item.span} * 100% / {item.columns} - 4px)"
                use:applyRendered={item.event}
                onclick={(e) => onevent?.(item.event, e.currentTarget)}
                onpointerdown={(e) => startMove(e, item.event)}
              >
                <EventContent
                  hook={eventHook}
                  context={{
                    event: item.event,
                    view,
                    timeText: eventTimeText(item.event, config),
                    start: item.segmentStart,
                    end: item.segmentEnd,
                  }}
                />
                {#if canResize(item.event) && !item.continuesAfter}
                  <span class="ec-resize-handle" aria-hidden="true" onpointerdown={(e) => startResize(e, item.event)}
                  ></span>
                {/if}
              </button>
            {/each}
            {#each ghosts[d] ?? [] as g (g.segmentStart.getTime())}
              <div
                class="ec-drag-ghost"
                class:ec-select-ghost={drag?.mode === "select"}
                style="top: {g.top * totalHeight}px; height: {Math.max(18, g.height * totalHeight - 2)}px"
              >
                {formatDate(g.segmentStart, config.timeFormat, config.locale)} – {formatDate(
                  g.segmentEnd,
                  config.timeFormat,
                  config.locale,
                )}
              </div>
            {/each}
            {#if nowTop !== null && isSameDay(day, now)}
              <div
                class="ec-now"
                style="top: {nowTop}px"
                role="img"
                aria-label={formatLabel(config.labels.currentTime)}
              ></div>
            {/if}
          </div>
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
  .ec-timegrid {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  .ec-timegrid-head,
  .ec-timegrid-allday,
  .ec-timegrid-body {
    display: grid;
    grid-template-columns: var(--ec-timegrid-gutter-width, 80px) 1fr;
  }
  .ec-timegrid-head {
    grid-template-columns: var(--ec-timegrid-gutter-width, 80px) repeat(var(--ec-days), 1fr);
    border-bottom: 1px solid var(--ec-color-border);
  }
  .ec-timegrid-gutter {
    position: relative;
    border-inline-end: 1px solid var(--ec-color-border);
    color: var(--ec-color-text);
    font-size: var(--ec-font-size-small);
  }
  .ec-weeknum {
    display: block;
    padding: var(--ec-space-2) var(--ec-space-1);
    text-align: center;
  }
  /* Syncfusion layout (SC-4): weekday over a large day number, both at the start of the column. */
  .ec-timegrid-dayhead {
    padding: var(--ec-space-1);
    text-align: start;
  }
  .ec-timegrid-date {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 2px var(--ec-space-2);
    border: 0;
    border-radius: var(--ec-radius);
    background: transparent;
    color: var(--ec-color-text);
    font: inherit;
    cursor: pointer;
  }
  .ec-timegrid-date:disabled {
    cursor: default;
  }
  .ec-timegrid-date:not(:disabled):hover {
    background: var(--ec-color-hover);
  }
  .ec-timegrid-date:focus-visible {
    outline: none;
    box-shadow: var(--ec-focus-ring);
  }
  .ec-timegrid-weekday {
    font-size: var(--ec-font-size-small);
  }
  .ec-timegrid-daynum {
    font-size: calc(var(--ec-font-size-large) * 1.25);
    line-height: 1.3;
  }
  .ec-timegrid-allday {
    border-bottom: 1px solid var(--ec-color-border);
  }
  .ec-timegrid-allday-label {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 0 var(--ec-space-2);
  }
  .ec-timegrid-allday-cells {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--ec-days), 1fr);
    min-height: calc(var(--ec-allday-rows) * 22px + 6px);
  }
  .ec-timegrid-allday-cell {
    border-inline-end: 1px solid var(--ec-color-border);
    cursor: pointer;
  }
  .ec-timegrid-allday-cell:hover {
    background: var(--ec-color-hover);
  }
  .ec-allday-event {
    position: absolute;
    height: 20px;
  }
  .ec-timegrid-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-gutter: stable;
  }
  /* The header and all-day rows keep the same space as the body's scrollbar, so their columns line up with it. */
  .ec-timegrid-head,
  .ec-timegrid-allday {
    overflow: hidden;
    scrollbar-gutter: stable;
  }
  .ec-timegrid-body {
    position: relative;
  }
  /* Hour labels sit just below their line, at the end of the gutter. */
  .ec-timegrid-label {
    position: absolute;
    right: var(--ec-space-2);
    padding-top: var(--ec-space-2);
    white-space: nowrap;
  }
  .ec-timegrid-label.ec-now-label {
    padding: 0 0 0 var(--ec-space-1);
    transform: translateY(-50%);
    background: var(--ec-color-surface);
    color: var(--ec-color-danger);
    z-index: 1;
  }
  .ec-timegrid-columns {
    display: grid;
    grid-template-columns: repeat(var(--ec-days), 1fr);
  }
  .ec-timegrid-col {
    position: relative;
    border-inline-end: 1px solid var(--ec-color-border);
  }
  .ec-timegrid-slot {
    height: 24px;
    border-bottom: 1px dotted var(--ec-color-border);
    background: var(--ec-color-surface-sunken);
    cursor: pointer;
  }
  .ec-timegrid-slot.ec-work-hour {
    background: var(--ec-color-surface);
  }
  .ec-timegrid-slot:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 2px var(--ec-color-focus);
  }
  .ec-timegrid-slot:hover {
    background: var(--ec-color-hover);
  }
  .ec-timegrid-slot:has(+ .ec-slot-major),
  .ec-timegrid-slot:last-of-type {
    border-bottom-style: solid;
  }
  .ec-timed-event {
    position: absolute;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    margin-inline-start: 2px;
    padding: 2px var(--ec-space-1);
    line-height: 1.25;
    white-space: normal;
    z-index: 1;
  }
  /* Lines keep their height: a short event shows its title and clips the rest, instead of squashing every line
     (the title, time and location of a 30-minute event into 22px). */
  .ec-timed-event > :global(*) {
    flex-shrink: 0;
  }
  .ec-draggable {
    touch-action: none;
  }
  .ec-dragging {
    opacity: 0.4;
  }
  .ec-resize-handle {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    height: 6px;
    cursor: ns-resize;
  }
  .ec-drag-ghost {
    position: absolute;
    right: 4px;
    left: 2px;
    padding: 2px var(--ec-space-1);
    border: 2px dashed var(--ec-color-accent);
    border-radius: var(--ec-radius-small);
    background: var(--ec-color-accent-soft);
    color: var(--ec-color-on-accent-soft);
    font-size: var(--ec-font-size-small);
    pointer-events: none;
    z-index: 4;
  }
  .ec-blocked {
    position: absolute;
    right: 0;
    left: 0;
    padding: 2px var(--ec-space-1);
    background: repeating-linear-gradient(
      45deg,
      var(--ec-color-surface-sunken),
      var(--ec-color-surface-sunken) 6px,
      var(--ec-color-border) 6px,
      var(--ec-color-border) 8px
    );
    color: var(--ec-color-text-muted);
    font-size: var(--ec-font-size-small);
    pointer-events: none;
  }
  .ec-now {
    position: absolute;
    right: 0;
    left: 0;
    height: 1px;
    background: var(--ec-color-danger);
    z-index: 2;
    pointer-events: none;
  }
</style>
