import { ApplicationRef, inject, Injector, NgZone, type EmbeddedViewRef, type TemplateRef } from "@angular/core";
import type { RenderHook } from "@ensue/calendar-web/api";

/**
 * Turn an `ng-template` into a core render hook (PRD §8.5, WR-5). The template is rendered as an embedded view
 * attached to the application (so it is change-detected like any other view, zone or zoneless), its root
 * nodes are moved into the container the core provides, and the view is destroyed in the hook's cleanup.
 *
 * Call in an injection context, or pass an `Injector`. The template context is the hook context.
 */
export function createTemplateHook<C extends object>(
  template: TemplateRef<C>,
  injector: Injector = inject(Injector),
): RenderHook<C> {
  const appRef = injector.get(ApplicationRef);
  const zone = injector.get(NgZone);
  return (context, container) => {
    const view: EmbeddedViewRef<C> = zone.run(() => {
      const v = template.createEmbeddedView(context, injector);
      appRef.attachView(v);
      v.detectChanges();
      return v;
    });
    for (const node of view.rootNodes) container.appendChild(node);
    return () => {
      zone.run(() => {
        appRef.detachView(view);
        view.destroy();
      });
    };
  };
}
