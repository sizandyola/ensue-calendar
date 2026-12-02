/**
 * Render-hook contract (PRD §8.5). The core hands a hook an empty container and a typed context; the hook
 * fills the container with any DOM (framework templates via the wrappers) and may return a cleanup function.
 * The core calls the cleanup when the container goes away (popup closed, view changed, element removed) or
 * before re-running the hook because the hook or the context object changed.
 */
export type RenderHook<Context> = (context: Context, container: HTMLElement) => void | (() => void);
