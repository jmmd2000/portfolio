import type { PlumAction } from "$lib/plum/plumRules";

/** An event sent to Umami. Each name sets the details it carries */
export type AnalyticsEvent =
  | { name: "project-link"; data: { project: string; kind: "live" | "source" } }
  | { name: "contact-link"; data: { link: string; place: "footer" | "cv" } }
  | { name: "plum-photo"; data: Record<string, never> }
  | { name: "plum-action"; data: { action: PlumAction | "out" } };

/**
 * Sends an event to Umami. Call it only from browser code, such as a click handler. It does nothing when the
 * Umami script isn't loaded, such as when it's blocked or turned off, and Umami itself sends nothing from the admin's
 * browser. A link opens straight away and never waits for Umami. Umami's own `data-umami-event` attribute holds a link
 * back until its server answers, so it isn't used.
 */
export function trackEvent({ name, data }: AnalyticsEvent): void {
  window.umami?.track(name, data);
}
