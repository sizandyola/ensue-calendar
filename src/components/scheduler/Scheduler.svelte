<script lang="ts">
  /**
   * <ensue-scheduler> (PRD SC-1 – SC-20). Toolbar + Day / Week / Work Week / Month / Agenda views. The scheduler
   * never stores events: it renders `events` and emits intents (`createrequest`, `updaterequest`, `deleterequest`).
   */
  import Toolbar from "./Toolbar.svelte";
  import MonthView from "./MonthView.svelte";
  import TimeGridView from "./TimeGridView.svelte";
  import AgendaView from "./AgendaView.svelte";
  import Editor from "./Editor.svelte";
  import Popup from "../ui/Popup.svelte";
  import Dialog from "../ui/Dialog.svelte";
  import HookSlot from "../ui/HookSlot.svelte";
  import Icon from "../ui/Icon.svelte";
  import { formatLabel } from "../../lib/config/labels";
  import { resolveConfig } from "../config.svelte";
  import {
    cellDateText,
    eventDetailTimeText,
    eventStyle,
    eventTimeText,
    toMinutes,
    type CellHookContext,
    type CellPopupContext,
    type DateHeaderContext,
    type EditorContext,
    type EditorExtrasContext,
    type EventHookContext,
    type EventPopupContext,
    type ToolbarContext,
  } from "./context";
  import type { ElementContext } from "../../elements/base";
  import type { CalendarTheme, RenderHook } from "../../types";
  import type { CalendarConfigInput } from "../../lib/config";
  import { formatIntl } from "../../lib/format/intl";
  import { addMonths, isSameDay, startOfDay, startOfMonth } from "../../lib/date/math";
  import {
    navigateDate,
    normalizeEvents,
    overlaps,
    SCHEDULER_VIEWS,
    visibleRange,
    type CalendarEvent,
    type EventCategory,
    type EventMapper,
    type SchedulerView,
    isRangeAllowed,
    moveEvent,
    resizeEvent,
    shiftEventDays,
    type BlockedRange,
  } from "../../lib/scheduler";

  let props: ElementContext & {
    events: unknown[];
    eventMapper: EventMapper | null;
    view: SchedulerView | null;
    defaultView: SchedulerView;
    views: SchedulerView[];
    date: Date | null;
    workDays: number[];
    showWeekend: boolean;
    showWeekNumber: boolean;
    categories: EventCategory[];
    startHour: number;
    endHour: number;
    workHours: { start: string; end: string };
    timeScale: { interval: number; slotCount: number };
    agendaDays: number;
    height: string;
    readonly: boolean;
    dateTimeFormat?: string;
    minDate: Date | null;
    maxDate: Date | null;
    toolbar: RenderHook<ToolbarContext> | null;
    event: RenderHook<EventHookContext> | null;
    cell: RenderHook<CellHookContext> | null;
    dateHeader: RenderHook<DateHeaderContext> | null;
    eventRendered: ((event: CalendarEvent, element: HTMLElement) => void) | null;
    cellPopup: RenderHook<CellPopupContext> | null;
    showCellPopupIcon: boolean;
    cellPopupDateText: ((context: { start: Date; end: Date; allDay: boolean; view: SchedulerView }) => string) | null;
    eventPopup: RenderHook<EventPopupContext> | null;
    editor: RenderHook<EditorContext> | null;
    editorExtras: RenderHook<EditorExtrasContext> | null;
    tooltip: RenderHook<EventPopupContext> | null;
    showTooltip: boolean;
    allowDragAndDrop: boolean;
    allowResizing: boolean;
    blocked: BlockedRange[];
    confirmDelete: ((event: CalendarEvent) => boolean | Promise<boolean>) | null;
    theme: CalendarTheme;
    locale?: string;
    firstDayOfWeek?: number | "locale";
    labels?: CalendarConfigInput["labels"];
  } = $props();

  const config = $derived(
    resolveConfig({
      locale: props.locale,
      firstDayOfWeek: props.firstDayOfWeek as CalendarConfigInput["firstDayOfWeek"],
      labels: props.labels,
    }),
  );
  const views = $derived(props.views.length ? props.views : [...SCHEDULER_VIEWS]);
  const view: SchedulerView = $derived(
    props.view && views.includes(props.view)
      ? props.view
      : views.includes(props.defaultView)
        ? props.defaultView
        : views[0],
  );
  const date = $derived(props.date ?? startOfDay(new Date()));
  const rangeOptions = $derived({
    firstDayOfWeek: config.firstDayOfWeek,
    workDays: props.workDays,
    showWeekend: props.showWeekend,
    agendaDays: props.agendaDays,
  });
  const range = $derived(visibleRange(view, date, rangeOptions));
  const columns = $derived(view === "month" ? (props.showWeekend ? 7 : 5) : range.days.length);
  const allEvents = $derived(normalizeEvents(props.events, props.eventMapper));
  const visibleEvents = $derived(allEvents.filter((e) => overlaps(e, range.start, range.end)));
  const today = startOfDay(new Date());

  const title = $derived.by(() => {
    const first = range.days[0];
    const last = range.days[range.days.length - 1];
    if (view === "month") return formatIntl(date, { month: "long", year: "numeric" }, config.locale);
    if (view === "day") return formatIntl(first, { dateStyle: "full" }, config.locale);
    if (isSameDay(first, last)) return formatIntl(first, { dateStyle: "long" }, config.locale);
    const fmt = new Intl.DateTimeFormat(config.locale, { month: "short", day: "numeric", year: "numeric" });
    return typeof fmt.formatRange === "function"
      ? fmt.formatRange(first, last)
      : `${fmt.format(first)} – ${fmt.format(last)}`;
  });

  // ── navigation (SC-1, SC-10, SC-19) ────────────────────────────────────────
  const inBounds = (d: Date) => {
    // Month: the month itself (not the leading/trailing days of its grid) must touch [minDate, maxDate].
    const r = visibleRange(view, d, rangeOptions);
    const start = view === "month" ? startOfMonth(d) : r.start;
    const end = view === "month" ? addMonths(startOfMonth(d), 1) : r.end;
    return (!props.minDate || end > props.minDate) && (!props.maxDate || start <= props.maxDate);
  };
  const canPrevious = $derived(inBounds(navigateDate(view, date, -1, rangeOptions)));
  const canNext = $derived(inBounds(navigateDate(view, date, 1, rangeOptions)));

  function setDate(next: Date) {
    let d = startOfDay(next);
    if (props.minDate && d < startOfDay(props.minDate)) d = startOfDay(props.minDate);
    if (props.maxDate && d > props.maxDate) d = startOfDay(props.maxDate);
    if (props.date && isSameDay(d, props.date)) return;
    props.set("date", d);
    props.emit("datechange", { date: d });
  }

  function setView(next: SchedulerView) {
    if (next === view || !views.includes(next)) return;
    props.set("view", next);
    props.emit("viewchange", { view: next });
  }

  export function navigate(direction: -1 | 1) {
    setDate(navigateDate(view, date, direction, rangeOptions));
  }

  export function goToDate(d: Date) {
    setDate(d);
  }

  export function changeView(v: SchedulerView) {
    setView(v);
  }

  function openDay(d: Date) {
    setDate(d);
    if (views.includes("day")) setView("day");
  }

  // Visible range for lazy loading (SC-10), including the initial one.
  let lastRange = "";
  $effect(() => {
    const key = `${view}|${range.start.getTime()}|${range.end.getTime()}`;
    if (key === lastRange) return;
    lastRange = key;
    props.emit("rangechange", { start: range.start, end: range.end, view });
  });

  const toolbarContext: ToolbarContext = $derived({
    view,
    date,
    title,
    views,
    previous: () => navigate(-1),
    next: () => navigate(1),
    today: () => setDate(new Date()),
    setView,
    setDate,
  });

  // ── cells, events, popups, editor (SC-7 – SC-10, SC-15, SC-18) ────────────
  type Quick =
    | { kind: "cell"; start: Date; end: Date; allDay: boolean; anchor: HTMLElement }
    | { kind: "event"; event: CalendarEvent; anchor: HTMLElement }
    | { kind: "more"; day: Date; events: CalendarEvent[]; anchor: HTMLElement };
  let quick = $state.raw<Quick | null>(null);
  let quickTitle = $state("");
  let editing = $state.raw<{ event: CalendarEvent; isNew: boolean } | null>(null);
  let confirming = $state.raw<CalendarEvent | null>(null);
  let tip = $state.raw<{ event: CalendarEvent; anchor: HTMLElement } | null>(null);

  const isReadonly = (event?: CalendarEvent | null) => props.readonly || !!event?.isReadonly;
  const slotMinutes = $derived(
    Math.max(1, (props.timeScale?.interval ?? 60) / Math.max(1, props.timeScale?.slotCount ?? 2)),
  );
  const eventsById = $derived(new Map(allEvents.map((e) => [String(e.id), e])));

  // Limits (SC-19): min/max dates and blocked ranges reject create, drop and resize.
  const limits = $derived({ minDate: props.minDate, maxDate: props.maxDate, blocked: props.blocked });
  const allowed = (start: Date, end: Date) => isRangeAllowed(start, end, limits);
  const isDayAllowed = (day: Date) =>
    isRangeAllowed(day, new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1), {
      minDate: props.minDate,
      maxDate: props.maxDate,
    });
  const canDrag = (event: CalendarEvent) => props.allowDragAndDrop && !isReadonly(event);
  const canResize = (event: CalendarEvent) => props.allowResizing && !isReadonly(event);

  function onChange(event: CalendarEvent, previous: CalendarEvent, action: "move" | "resize") {
    if (!allowed(event.start, event.end)) return;
    props.emit("updaterequest", { event, previous, action });
  }

  function onSelectRange(start: Date, end: Date, element: HTMLElement) {
    if (props.readonly || !allowed(start, end)) return;
    const allDay = view === "month";
    const proceed = props.emit("cellclick", { start, end, allDay, view, element });
    if (!proceed) return;
    quickTitle = "";
    quick = { kind: "cell", start, end, allDay, anchor: element };
  }

  /** Keyboard alternative to dragging (SC-13): Alt+arrows move, Alt+Shift+arrows resize the focused event. */
  function onViewKeydown(e: KeyboardEvent) {
    if (!e.altKey || !e.key.startsWith("Arrow") || view === "agenda") return;
    const el = (e.target as HTMLElement).closest?.<HTMLElement>("[data-event-id]");
    const event = el ? eventsById.get(el.dataset.eventId ?? "") : undefined;
    if (!event) return;
    const step = slotMinutes;
    const vertical = e.key === "ArrowUp" || e.key === "ArrowDown";
    const sign = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1;
    let next: CalendarEvent | null = null;
    let action: "move" | "resize" = "move";
    if (e.shiftKey) {
      if (!canResize(event)) return;
      action = "resize";
      if (view === "month" || event.allDay) {
        if (vertical) return;
        next = resizeEvent(
          event,
          new Date(event.end.getFullYear(), event.end.getMonth(), event.end.getDate() - 1 + sign),
        );
      } else {
        if (!vertical) return;
        next = resizeEvent(event, new Date(event.end.getTime() + sign * step * 60_000), step);
      }
    } else {
      if (!canDrag(event)) return;
      if (view === "month") next = shiftEventDays(event, vertical ? sign * 7 : sign);
      else if (vertical && !event.allDay)
        next = moveEvent(event, new Date(event.start.getTime() + sign * step * 60_000));
      else if (!vertical) next = shiftEventDays(event, sign);
    }
    if (!next) return;
    e.preventDefault();
    if (!allowed(next.start, next.end)) return;
    props.emit("updaterequest", { event: next, previous: event, action });
  }

  function onCell(start: Date, end: Date, allDay: boolean, element: HTMLElement) {
    const proceed = props.emit("cellclick", { start, end, allDay, view, element });
    if (!proceed || props.readonly || !allowed(start, end)) return;
    quickTitle = "";
    quick = { kind: "cell", start, end, allDay, anchor: element };
  }

  function onEvent(event: CalendarEvent, element: HTMLElement) {
    tip = null;
    const proceed = props.emit("eventclick", { event, element });
    if (!proceed) return;
    quick = { kind: "event", event, anchor: element };
  }

  function onMore(day: Date, events: CalendarEvent[], element: HTMLElement) {
    quick = { kind: "more", day, events, anchor: element };
  }

  function newEvent(start: Date, end: Date, allDay: boolean, title = ""): CalendarEvent {
    return { id: "", title, start, end, allDay };
  }

  function requestCreate(event: CalendarEvent) {
    const { id: _id, ...rest } = event;
    props.emit("createrequest", { event: rest });
  }

  function openEditor(event: CalendarEvent, isNew: boolean) {
    quick = null;
    editing = { event, isNew };
  }

  function saveEditor(event: CalendarEvent) {
    if (!editing) return;
    if (editing.isNew) requestCreate(event);
    else props.emit("updaterequest", { event, previous: editing.event });
    editing = null;
  }

  async function askDelete(event: CalendarEvent) {
    quick = null;
    if (isReadonly(event)) return;
    if (props.confirmDelete) {
      if (await props.confirmDelete(event)) {
        editing = null;
        props.emit("deleterequest", { event });
      }
      return;
    }
    confirming = event;
  }

  function confirmDeletion() {
    if (!confirming) return;
    const event = confirming;
    confirming = null;
    editing = null;
    props.emit("deleterequest", { event });
  }

  const cellPopupContext: CellPopupContext | null = $derived(
    quick?.kind === "cell"
      ? {
          view,
          start: quick.start,
          end: quick.end,
          allDay: quick.allDay,
          dateText:
            props.cellPopupDateText?.({ start: quick.start, end: quick.end, allDay: quick.allDay, view }) ??
            cellDateText(quick.start, quick.end, quick.allDay, config),
          save: (title: string) => {
            if (quick?.kind !== "cell" || !title.trim()) return;
            requestCreate(newEvent(quick.start, quick.end, quick.allDay, title.trim()));
            quick = null;
          },
          openEditor: (title?: string) => {
            if (quick?.kind !== "cell") return;
            openEditor(newEvent(quick.start, quick.end, quick.allDay, title ?? quickTitle), true);
          },
          close: () => (quick = null),
        }
      : null,
  );

  const popupFor = (event: CalendarEvent): EventPopupContext => ({
    event,
    timeText: eventDetailTimeText(event, config),
    readonly: isReadonly(event),
    edit: () => openEditor(event, false),
    delete: () => askDelete(event),
    close: () => (quick = null),
  });
  const eventPopupContext: EventPopupContext | null = $derived(quick?.kind === "event" ? popupFor(quick.event) : null);
  const tooltipContext: EventPopupContext | null = $derived(tip ? popupFor(tip.event) : null);

  // Tooltip (SC-18): hover or keyboard focus on an event.
  function tipTarget(e: Event) {
    const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("[data-event-id]");
    return el ? { el, event: eventsById.get(el.dataset.eventId ?? "") } : null;
  }
  function showTip(e: Event) {
    if (!props.showTooltip || quick) return;
    const t = tipTarget(e);
    if (t?.event) tip = { event: t.event, anchor: t.el };
  }
  function hideTip(e: Event) {
    if (!tip) return;
    const related = (e as FocusEvent | PointerEvent).relatedTarget as Node | null;
    if (!related || !tip.anchor.contains(related)) tip = null;
  }

  const workStart = $derived(toMinutes(props.workHours?.start, 540));
  const workEnd = $derived(toMinutes(props.workHours?.end, 1080));
</script>

<div
  class="ec-root ec-theme-{props.theme} ec-scheduler"
  class:ec-readonly={props.readonly}
  data-view={view}
  lang={config.locale}
  style="height: {props.height}"
>
  <Toolbar
    {config}
    context={toolbarContext}
    {canPrevious}
    {canNext}
    minDate={props.minDate}
    maxDate={props.maxDate}
    hook={props.toolbar}
  />
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="ec-scheduler-view"
    onpointerover={showTip}
    onpointerout={hideTip}
    onfocusin={showTip}
    onfocusout={hideTip}
    onkeydown={onViewKeydown}
  >
    {#if view === "month"}
      <MonthView
        {config}
        {date}
        days={range.days}
        {columns}
        events={visibleEvents}
        categories={props.categories}
        {today}
        showWeekNumber={props.showWeekNumber}
        eventHook={props.event}
        cellHook={props.cell}
        dateHeaderHook={props.dateHeader}
        eventRendered={props.eventRendered}
        oncell={(s, e, el) => onCell(s, e, true, el)}
        onevent={onEvent}
        ondate={openDay}
        onmore={onMore}
        {canDrag}
        {canResize}
        canSelect={!props.readonly}
        {isDayAllowed}
        onchange={onChange}
        onselectrange={onSelectRange}
      />
    {:else if view === "agenda"}
      <AgendaView
        {config}
        days={range.days}
        events={visibleEvents}
        categories={props.categories}
        {today}
        eventHook={props.event}
        dateHeaderHook={props.dateHeader}
        eventRendered={props.eventRendered}
        onevent={onEvent}
        ondate={openDay}
      />
    {:else}
      <TimeGridView
        {config}
        {view}
        days={range.days}
        events={visibleEvents}
        categories={props.categories}
        {today}
        startHour={props.startHour}
        endHour={props.endHour}
        {workStart}
        {workEnd}
        workDays={props.workDays}
        interval={props.timeScale?.interval ?? 60}
        slotCount={props.timeScale?.slotCount ?? 2}
        showWeekNumber={props.showWeekNumber}
        eventHook={props.event}
        cellHook={props.cell}
        dateHeaderHook={props.dateHeader}
        eventRendered={props.eventRendered}
        oncell={onCell}
        onevent={onEvent}
        ondate={openDay}
        blocked={props.blocked}
        {canDrag}
        {canResize}
        canSelect={!props.readonly}
        onchange={onChange}
        onselectrange={onSelectRange}
      />
    {/if}
  </div>

  <Popup
    open={!!quick}
    anchor={quick?.anchor}
    placement="right-start"
    label={quick?.kind === "cell"
      ? formatLabel(config.labels.newEvent)
      : quick?.kind === "more"
        ? formatLabel(config.labels.eventList, {
            date: quick.day.toLocaleDateString(config.locale, { dateStyle: "long" }),
          })
        : formatLabel(config.labels.eventDetails)}
    class="ec-quick-popup {quick?.kind === 'event' ? 'ec-quick-popup-event' : ''}"
    onclose={() => (quick = null)}
  >
    {#if quick?.kind === "cell" && cellPopupContext}
      <HookSlot hook={props.cellPopup} context={cellPopupContext}>
        {#snippet fallback(ctx)}
          <!-- SC-7, like Syncfusion's: title, (calendar icon +) date line, actions; close button top-right. It comes
               last in the DOM because the popup focuses its first focusable element, which should be the title. -->
          <form
            class="ec-quick ec-quick-cell"
            onsubmit={(e) => {
              e.preventDefault();
              ctx.save(quickTitle);
            }}
          >
            <input
              class="ec-quick-title"
              aria-label={formatLabel(config.labels.title)}
              placeholder={formatLabel(config.labels.addTitle)}
              bind:value={quickTitle}
            />
            <p class="ec-quick-time ec-quick-cell-date">
              {#if props.showCellPopupIcon}<Icon name="calendar" />{/if}<span>{ctx.dateText}</span>
            </p>
            <div class="ec-popup-footer">
              <button type="button" class="ec-button" onclick={() => ctx.openEditor()}>
                {formatLabel(config.labels.moreDetails)}
              </button>
              <button type="submit" class="ec-button ec-button-primary" disabled={!quickTitle.trim()}>
                {formatLabel(config.labels.save)}
              </button>
            </div>
            <button
              type="button"
              class="ec-button ec-button-icon ec-quick-close"
              aria-label={formatLabel(config.labels.close)}
              onclick={ctx.close}
            >
              <Icon name="close" />
            </button>
          </form>
        {/snippet}
      </HookSlot>
    {:else if quick?.kind === "event" && eventPopupContext}
      <HookSlot hook={props.eventPopup} context={eventPopupContext}>
        {#snippet fallback(ctx)}
          <!-- SC-8: coloured header with edit / delete / close and the title, then time, location, description -->
          <div class="ec-quick-event" style={eventStyle(ctx.event, props.categories)}>
            <div class="ec-quick-event-header">
              <div class="ec-quick-event-actions">
                {#if !ctx.readonly}
                  <button
                    type="button"
                    class="ec-button ec-button-icon"
                    aria-label={formatLabel(config.labels.edit)}
                    onclick={ctx.edit}
                  >
                    <Icon name="edit" />
                  </button>
                  <button
                    type="button"
                    class="ec-button ec-button-icon"
                    aria-label={formatLabel(config.labels.delete)}
                    onclick={ctx.delete}
                  >
                    <Icon name="trash" />
                  </button>
                {/if}
                <button
                  type="button"
                  class="ec-button ec-button-icon"
                  aria-label={formatLabel(config.labels.close)}
                  onclick={ctx.close}
                >
                  <Icon name="close" />
                </button>
              </div>
              <h3 class="ec-quick-heading">{ctx.event.title}</h3>
            </div>
            <div class="ec-quick-event-body">
              <p class="ec-quick-time"><Icon name="calendar" /> {ctx.timeText}</p>
              {#if ctx.event.location}<p class="ec-quick-location"><Icon name="map-pin" /> {ctx.event.location}</p>{/if}
              {#if ctx.event.description}<p class="ec-quick-description">{ctx.event.description}</p>{/if}
            </div>
          </div>
        {/snippet}
      </HookSlot>
    {:else if quick?.kind === "more"}
      <ul class="ec-quick ec-more-list">
        {#each quick.events as event (event.id)}
          <li>
            <button
              type="button"
              class="ec-event"
              class:ec-event-span={event.allDay}
              style={eventStyle(event, props.categories)}
              onclick={(e) => onEvent(event, e.currentTarget)}
            >
              {#if !event.allDay}<span class="ec-event-time">{eventTimeText(event, config).split(" – ")[0]}</span>{/if}
              <span class="ec-event-title">{event.title}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </Popup>

  <Popup
    open={!!tip && props.showTooltip}
    anchor={tip?.anchor}
    placement="top-start"
    role="tooltip"
    trapFocus={false}
    autoFocus={false}
    class="ec-tooltip"
    onclose={() => (tip = null)}
  >
    {#if tooltipContext}
      <HookSlot hook={props.tooltip} context={tooltipContext}>
        {#snippet fallback(ctx)}
          <strong>{ctx.event.title}</strong>
          <span>{ctx.timeText}</span>
          {#if ctx.event.location}<span>{ctx.event.location}</span>{/if}
          {#if ctx.event.description}<span class="ec-tooltip-description">{ctx.event.description}</span>{/if}
        {/snippet}
      </HookSlot>
    {/if}
  </Popup>

  <Editor
    {config}
    open={!!editing}
    event={editing?.event ?? null}
    isNew={editing?.isNew ?? true}
    canDelete={!isReadonly(editing?.event)}
    step={slotMinutes}
    format={props.dateTimeFormat || config.dateTimeFormat}
    editorHook={props.editor}
    extrasHook={props.editorExtras}
    onsave={saveEditor}
    ondelete={askDelete}
    oncancel={() => (editing = null)}
  />

  <Dialog
    open={!!confirming}
    label={formatLabel(config.labels.confirmDelete)}
    role="alertdialog"
    class="ec-confirm"
    oncancel={() => (confirming = null)}
  >
    <p class="ec-confirm-text">{formatLabel(config.labels.deleteConfirm)}</p>
    {#if confirming}<p class="ec-confirm-event">{confirming.title}</p>{/if}
    <div class="ec-popup-footer">
      <button type="button" class="ec-button" onclick={() => (confirming = null)}>
        {formatLabel(config.labels.cancel)}
      </button>
      <button type="button" class="ec-button ec-button-primary ec-confirm-delete" onclick={confirmDeletion}>
        {formatLabel(config.labels.delete)}
      </button>
    </div>
  </Dialog>
</div>

<style>
  .ec-scheduler {
    display: flex;
    flex-direction: column;
    min-height: 480px;
    overflow: hidden;
    border: 1px solid var(--ec-color-border);
    border-radius: var(--ec-radius);
    background: var(--ec-color-surface);
  }
  .ec-quick {
    display: flex;
    flex-direction: column;
    gap: var(--ec-space-2);
    min-width: 240px;
    max-width: 320px;
    margin: 0;
    padding: var(--ec-space-1);
    list-style: none;
  }
  .ec-quick-title {
    padding: var(--ec-space-2);
    border: 0;
    border-bottom: 2px solid var(--ec-color-accent);
    background: transparent;
    color: var(--ec-color-text);
    font: inherit;
    font-size: var(--ec-font-size-large);
    outline: none;
  }
  /* Event popup: full-bleed coloured header, so the panel drops its padding (templates get the bare panel too). */
  :global(.ec-popup-panel.ec-quick-popup.ec-quick-popup-event) {
    padding: 0;
    overflow: hidden;
  }
  .ec-quick-event {
    width: 360px;
    max-width: 100%;
  }
  .ec-quick-event-header {
    display: flex;
    flex-direction: column;
    gap: var(--ec-space-1);
    padding: var(--ec-space-2) var(--ec-space-2) var(--ec-space-4) var(--ec-space-4);
    background: var(--ec-event-color, var(--ec-color-accent));
    color: var(--ec-event-text, var(--ec-color-on-accent));
  }
  .ec-quick-event-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--ec-space-1);
  }
  .ec-quick-event-actions .ec-button {
    border-color: transparent;
    background: transparent;
    color: inherit;
  }
  .ec-quick-event-actions .ec-button:hover {
    background: rgb(255 255 255 / 0.16);
  }
  .ec-quick-heading {
    margin: 0;
    font-size: calc(var(--ec-font-size-large) * 1.25);
    font-weight: var(--ec-font-weight-strong);
    overflow-wrap: anywhere;
  }
  .ec-quick-event-body {
    display: flex;
    flex-direction: column;
    gap: var(--ec-space-3);
    padding: var(--ec-space-4);
  }
  /* New-event popup: room for the close button above the title, a bordered title field, spaced actions. */
  .ec-quick-cell {
    position: relative;
    gap: var(--ec-space-4);
    width: 18rem;
    max-width: 100%;
    padding: calc(var(--ec-space-4) * 2) var(--ec-space-2) var(--ec-space-2);
  }
  .ec-quick-cell .ec-quick-title {
    border: 1px solid var(--ec-color-border);
    border-radius: var(--ec-radius);
    font-size: var(--ec-font-size-large);
  }
  .ec-quick-cell .ec-quick-title:focus {
    border-color: var(--ec-color-accent);
  }
  .ec-quick-cell-date {
    align-items: flex-start;
    gap: var(--ec-space-3);
    overflow-wrap: anywhere;
  }
  .ec-quick-cell-date :global(.ec-icon) {
    flex: none;
    width: 1.25em;
    height: 1.25em;
    color: var(--ec-color-text);
  }
  .ec-quick-close {
    position: absolute;
    top: 0;
    right: 0;
  }
  .ec-quick-time,
  .ec-quick-location,
  .ec-quick-description {
    display: flex;
    align-items: center;
    gap: var(--ec-space-2);
    margin: 0;
    color: var(--ec-color-text-muted);
  }
  .ec-quick-event-body :is(.ec-quick-time, .ec-quick-location) {
    align-items: flex-start;
    gap: var(--ec-space-3);
  }
  .ec-quick-event-body :global(.ec-icon) {
    font-size: 1.25em;
    margin-top: 0.05em;
  }
  .ec-quick-description {
    white-space: pre-wrap;
  }
  .ec-more-list .ec-event {
    width: 100%;
  }
  :global(.ec-tooltip) {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-width: 280px;
    padding: var(--ec-space-2) var(--ec-space-3);
    font-size: var(--ec-font-size-small);
    pointer-events: none;
  }
  .ec-tooltip-description {
    color: var(--ec-color-text-muted);
  }
  .ec-confirm-text {
    margin: 0 0 var(--ec-space-1);
    font-weight: var(--ec-font-weight-strong);
  }
  .ec-confirm-event {
    margin: 0 0 var(--ec-space-3);
    color: var(--ec-color-text-muted);
  }
  .ec-scheduler-view {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
</style>
