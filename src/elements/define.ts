/**
 * Register a custom element once. Importing two entry points (or the ESM entry and the IIFE
 * bundle) must not throw `NotSupportedError` (PRD PK-9).
 */
export function defineElement(tag: string, ctor: CustomElementConstructor): void {
  if (typeof customElements === "undefined") return; // SSR / non-browser
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}
