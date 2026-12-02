<script lang="ts">
  /** Runtime language switch (TASKS 2.3): setCalendarDefaults() re-renders every mounted component. */
  import CalendarGrid from "../../src/components/ui/CalendarGrid.svelte";
  import { resolveConfig } from "../../src/components/config.svelte";
  import { lastDays, lastHours, today, yesterday } from "../../src/lib/presets";
  import { formatDate, setCalendarDefaults, resetCalendarDefaults, type CalendarConfigInput } from "../../src/lib";

  let { theme }: { theme: "light" | "dark" | "auto" } = $props();

  const languages: Record<string, CalendarConfigInput> = {
    en: { locale: "en-US", firstDayOfWeek: 0, dateFormat: "M/d/yyyy", labels: {} },
    es: {
      locale: "es-ES",
      firstDayOfWeek: 1,
      dateFormat: "d/M/yyyy",
      labels: {
        today: "Hoy",
        previousMonth: "Mes anterior",
        nextMonth: "Mes siguiente",
        presets: {
          lastHours: { one: "Última hora", other: "Últimas {n} horas" },
          today: "Hoy",
          yesterday: "Ayer",
          lastDays: { one: "Último día", other: "Últimos {n} días" },
        },
      },
    },
    de: {
      locale: "de-DE",
      firstDayOfWeek: "locale",
      dateFormat: "dd.MM.yyyy",
      labels: {
        today: "Heute",
        previousMonth: "Vorheriger Monat",
        nextMonth: "Nächster Monat",
        presets: {
          lastHours: { one: "Letzte Stunde", other: "Letzte {n} Stunden" },
          today: "Heute",
          yesterday: "Gestern",
          lastDays: { one: "Letzter Tag", other: "Letzte {n} Tage" },
        },
      },
    },
  };

  let lang = $state("en");
  const config = $derived(resolveConfig());
  const presets = [lastHours(1), lastHours(24), today(), yesterday(), lastDays(7)];
  const presetLabels = $derived((void config, presets.map((p) => p.label)));

  function choose(code: string) {
    lang = code;
    resetCalendarDefaults();
    setCalendarDefaults(languages[code]);
  }
</script>

<div class="ec-root ec-theme-{theme} page" data-testid="i18n">
  <fieldset>
    <legend>Language</legend>
    {#each Object.keys(languages) as code (code)}
      <label><input type="radio" name="lang" checked={lang === code} onchange={() => choose(code)} /> {code}</label>
    {/each}
  </fieldset>
  <div class="cols">
    <CalendarGrid {config} today={new Date()} />
    <div>
      <p><strong>{config.labels.today}</strong>: {formatDate(new Date(), config.dateFormat, config.locale)}</p>
      <p>First day of week: {config.firstDayOfWeek}</p>
      <ul data-testid="preset-labels">
        {#each presetLabels as label (label)}<li>{label}</li>{/each}
      </ul>
    </div>
  </div>
</div>

<style>
  .page {
    display: block;
    padding: var(--ec-space-3);
    background: var(--ec-color-surface);
    border-radius: var(--ec-radius);
  }
  fieldset {
    display: flex;
    gap: var(--ec-space-3);
    margin-bottom: var(--ec-space-3);
    border: 1px solid var(--ec-color-border);
    border-radius: var(--ec-radius);
  }
  .cols {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ec-space-4);
  }
</style>
