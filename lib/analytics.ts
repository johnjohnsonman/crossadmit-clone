// Safe client-side GA4 event helper (zero PII, bot-safe via GoogleAnalytics.tsx guard)
export function trackGaEvent(
  eventName: string,
  params: Record<string, string | number | boolean | undefined> = {}
) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  try {
    window.gtag("event", eventName, params);
  } catch {
    // Never break UI interactions if analytics is blocked
  }
}
