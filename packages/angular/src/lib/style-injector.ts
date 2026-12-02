import { ENSUE_CALENDAR_STYLES } from "./styles-content";

const STYLE_ID = "ensue-calendar-styles";

/**
 * Inject the Ensue Calendar stylesheet into `document.head` once (PRD WR-8).
 * No-op on the server and on repeated calls. Apps that prefer a global stylesheet can import
 * `@ensue/calendar-angular/styles.css` instead; the rules are identical, so loading both is harmless.
 */
export function injectEnsueCalendarStyles(doc: Document | undefined = globalThis.document): void {
  if (!doc || doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = ENSUE_CALENDAR_STYLES;
  doc.head.appendChild(style);
}
