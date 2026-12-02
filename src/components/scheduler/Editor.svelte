<script lang="ts">
  /**
   * Event editor dialog (PRD SC-8): required title (Save disabled when empty), start/end date-time pickers,
   * all-day toggle (date-only pickers, inclusive end day), location, description, an `editorExtras` hook for
   * consumer content (e.g. attachments), Save / Delete / Cancel. `editor` replaces the whole content.
   */
  import "../../elements/date-picker";
  import "../../elements/date-time-picker";
  import Dialog from "../ui/Dialog.svelte";
  import HookSlot from "../ui/HookSlot.svelte";
  import type { RenderHook } from "../../types";
  import type { ResolvedCalendarConfig } from "../../lib/config";
  import { formatLabel } from "../../lib/config/labels";
  import { addDays, addMinutes, startOfDay, withTime } from "../../lib/date/math";
  import type { CalendarEvent } from "../../lib/scheduler";
  import type { EditorContext, EditorExtrasContext } from "./context";

  let {
    config,
    open,
    event,
    isNew,
    canDelete,
    step = 30,
    format,
    editorHook,
    extrasHook,
    onsave,
    ondelete,
    oncancel,
  }: {
    config: ResolvedCalendarConfig;
    open: boolean;
    event: CalendarEvent | null;
    isNew: boolean;
    canDelete: boolean;
    step?: number;
    /** Date-time pattern of the start/end pickers. */
    format?: string;
    editorHook?: RenderHook<EditorContext> | null;
    extrasHook?: RenderHook<EditorExtrasContext> | null;
    onsave: (event: CalendarEvent) => void;
    ondelete: (event: CalendarEvent) => void;
    oncancel: () => void;
  } = $props();

  const labels = $derived(config.labels);
  let draft = $state.raw<CalendarEvent | null>(null);
  /** All-day end shown as the inclusive last day. */
  let endDay = $state<Date | null>(null);

  $effect(() => {
    if (open && event) {
      draft = { ...event };
      endDay = event.allDay ? addDays(startOfDay(event.end), -1) : null;
    }
  });

  const titleMissing = $derived(!draft?.title?.trim());
  const endBeforeStart = $derived(
    !!draft && (draft.allDay ? !!endDay && endDay < startOfDay(draft.start) : draft.end <= draft.start),
  );
  const canSave = $derived(!!draft && !titleMissing && !endBeforeStart);

  function update(patch: Partial<CalendarEvent>) {
    if (draft) draft = { ...draft, ...patch };
  }

  function toggleAllDay(allDay: boolean) {
    if (!draft) return;
    if (allDay) {
      endDay = startOfDay(draft.end > draft.start ? addMinutes(draft.end, -1) : draft.start);
      update({ allDay, start: startOfDay(draft.start) });
    } else {
      const start = withTime(draft.start, new Date(2000, 0, 1, 9));
      update({ allDay, start, end: addMinutes(start, step) });
    }
  }

  function result(): CalendarEvent | null {
    if (!draft || !canSave) return null;
    if (draft.allDay)
      return { ...draft, start: startOfDay(draft.start), end: addDays(startOfDay(endDay ?? draft.start), 1) };
    return { ...draft };
  }

  function save() {
    const ev = result();
    if (ev) onsave(ev);
  }

  const editorContext: EditorContext | null = $derived(
    draft
      ? {
          event: draft,
          isNew,
          save: (ev: CalendarEvent) => onsave(ev),
          delete: () => event && ondelete(event),
          cancel: oncancel,
        }
      : null,
  );
  const extrasContext: EditorExtrasContext | null = $derived(draft ? { event: draft, isNew, update } : null);
</script>

<Dialog {open} label={formatLabel(isNew ? labels.newEvent : labels.editEvent)} class="ec-editor" {oncancel}>
  {#if draft && editorContext}
    <HookSlot hook={editorHook} context={editorContext}>
      {#snippet fallback()}
        <form
          class="ec-editor-form"
          onsubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <h2 class="ec-editor-heading">{formatLabel(isNew ? labels.newEvent : labels.editEvent)}</h2>
          <label class="ec-editor-field">
            <span>{formatLabel(labels.title)}</span>
            <input
              class="ec-input"
              name="title"
              required
              value={draft!.title}
              aria-invalid={titleMissing ? "true" : undefined}
              oninput={(e) => update({ title: e.currentTarget.value })}
            />
          </label>
          <label class="ec-editor-check">
            <input type="checkbox" checked={!!draft!.allDay} onchange={(e) => toggleAllDay(e.currentTarget.checked)} />
            <span>{formatLabel(labels.allDay)}</span>
          </label>
          <div class="ec-editor-row">
            {#if draft!.allDay}
              <div class="ec-editor-field">
                <span aria-hidden="true">{formatLabel(labels.start)}</span>
                <ensue-date-picker
                  class="ec-editor-start"
                  label={formatLabel(labels.start)}
                  value={draft!.start}
                  onchange={(e: CustomEvent<{ value: Date | null }>) =>
                    e.detail.value && update({ start: e.detail.value })}
                ></ensue-date-picker>
              </div>
              <div class="ec-editor-field">
                <span aria-hidden="true">{formatLabel(labels.end)}</span>
                <ensue-date-picker
                  class="ec-editor-end"
                  label={formatLabel(labels.end)}
                  value={endDay}
                  onchange={(e: CustomEvent<{ value: Date | null }>) => e.detail.value && (endDay = e.detail.value)}
                ></ensue-date-picker>
              </div>
            {:else}
              <div class="ec-editor-field">
                <span aria-hidden="true">{formatLabel(labels.start)}</span>
                <ensue-date-time-picker
                  class="ec-editor-start"
                  label={formatLabel(labels.start)}
                  value={draft!.start}
                  {step}
                  {format}
                  onchange={(e: CustomEvent<{ value: Date | null }>) =>
                    e.detail.value && update({ start: e.detail.value })}
                ></ensue-date-time-picker>
              </div>
              <div class="ec-editor-field">
                <span aria-hidden="true">{formatLabel(labels.end)}</span>
                <ensue-date-time-picker
                  class="ec-editor-end"
                  label={formatLabel(labels.end)}
                  value={draft!.end}
                  {step}
                  {format}
                  onchange={(e: CustomEvent<{ value: Date | null }>) =>
                    e.detail.value && update({ end: e.detail.value })}
                ></ensue-date-time-picker>
              </div>
            {/if}
          </div>
          {#if endBeforeStart}<p class="ec-editor-error" role="alert">{formatLabel(labels.endBeforeStart)}</p>{/if}
          <label class="ec-editor-field">
            <span>{formatLabel(labels.location)}</span>
            <input
              class="ec-input"
              name="location"
              value={draft!.location ?? ""}
              oninput={(e) => update({ location: e.currentTarget.value })}
            />
          </label>
          <label class="ec-editor-field">
            <span>{formatLabel(labels.description)}</span>
            <textarea
              class="ec-input"
              name="description"
              rows="3"
              value={draft!.description ?? ""}
              oninput={(e) => update({ description: e.currentTarget.value })}></textarea>
          </label>
          {#if extrasContext}<HookSlot hook={extrasHook} context={extrasContext} class="ec-editor-extras" />{/if}
          <div class="ec-popup-footer ec-editor-footer">
            {#if canDelete && !isNew}
              <button type="button" class="ec-button ec-button-danger" onclick={() => event && ondelete(event)}>
                {formatLabel(labels.delete)}
              </button>
            {/if}
            <span class="ec-spacer"></span>
            <button type="button" class="ec-button" onclick={oncancel}>{formatLabel(labels.cancel)}</button>
            <button type="submit" class="ec-button ec-button-primary" disabled={!canSave}>
              {formatLabel(labels.save)}
            </button>
          </div>
        </form>
      {/snippet}
    </HookSlot>
  {/if}
</Dialog>

<style>
  .ec-editor-form {
    display: flex;
    flex-direction: column;
    gap: var(--ec-space-3);
    min-width: min(480px, calc(100vw - 64px));
  }
  .ec-editor-heading {
    margin: 0;
    font-size: var(--ec-font-size-large);
  }
  .ec-editor-field {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--ec-space-1);
    color: var(--ec-color-text-muted);
    font-size: var(--ec-font-size-small);
  }
  .ec-editor-check {
    display: flex;
    align-items: center;
    gap: var(--ec-space-2);
  }
  .ec-editor-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ec-space-3);
  }
  .ec-editor-error {
    margin: 0;
    color: var(--ec-color-danger);
  }
  .ec-input {
    padding: var(--ec-space-2);
    border: 1px solid var(--ec-color-border-strong);
    border-radius: var(--ec-radius);
    background: var(--ec-color-surface);
    color: var(--ec-color-text);
    font: inherit;
    font-size: var(--ec-font-size);
  }
  .ec-input:focus-visible {
    outline: none;
    border-color: var(--ec-color-focus);
    box-shadow: 0 0 0 1px var(--ec-color-focus);
  }
  .ec-spacer {
    flex: 1;
  }
  .ec-button-danger {
    border-color: var(--ec-color-danger);
    color: var(--ec-color-danger);
  }
</style>
