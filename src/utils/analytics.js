import { getShareChannel, getRef } from "./refTracking";
import { hasConsent } from "./consent";
import { shouldSkipTracking } from "./internalTraffic";
import { apiUrl } from "./apiUrl";

const SESSION_KEY = "xdrive_session_id";

export function getOrCreateSessionId() {
  let sid = sessionStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

export function getSlugFromURL() {
  // The URL's ?ref= first, else the ref remembered for this visit (24h): a buyer
  // who walked from a seller's page to a car no longer has ?ref= in the address bar.
  return new URLSearchParams(window.location.search).get("ref") || getRef() || null;
}

// TRACK-REAL (2026-12-02): the same event for the same page, car and seller
// within 3 seconds is one action, not two (a component mounting twice, a double
// tap). It was counted twice: ~10% of page views and both WhatsApp taps on one
// seller's first TikTok lead. Same tab only; a new tab is a new session anyway.
const REPEAT_MS = 3000;
const lastFired = new Map();
function isRepeat(row) {
  // dealer_id is in the key: a car page's second page_view (the one that credits
  // the dealer, CarDetailPage) differs from the first only there, and must stay.
  const key = [row.event_type, row.page_path, row.car_id || '', row.salesman_slug || '', row.dealer_id || ''].join('|');
  const now = Date.now();
  const prev = lastFired.get(key);
  lastFired.set(key, now);
  return prev != null && now - prev < REPEAT_MS;
}

/**
 * Fire an analytics event. Always fails silently — analytics must never break a page.
 * Automatically attaches session_id, page_path, referrer, and salesman_slug from URL.
 *
 * Writes go through /api/track (rate-limited per IP; the server sets dealer_id
 * from the car), never straight into analytics_events (ANALYTICS-SPOOF). The
 * first argument is unused and kept only so the ~20 call sites stay as they are.
 */
// eslint-disable-next-line no-unused-vars
export async function trackEvent(_supabase, eventType, payload = {}) {
  // Analytics tier of the cookie consent banner. No-op when the visitor has not
  // granted analytics (necessary/security telemetry doesn't route through here).
  if (!hasConsent("analytics")) return;
  // The owner's own devices and preview deploys (see internalTraffic.js).
  if (shouldSkipTracking()) return;
  try {
    const row = {
      event_type: eventType,
      session_id: getOrCreateSessionId(),
      page_path: window.location.pathname,
      referrer: document.referrer || null,
      salesman_slug: getSlugFromURL(),
      ...payload,
    };
    if (isRepeat(row)) return;
    // Stamp the share channel (?src= captured on landing) into metadata so the
    // analytics dashboard can break clicks down by platform.
    const channel = getShareChannel();
    if (channel) row.metadata = { ...(row.metadata || {}), channel };
    // keepalive: exit events fire on beforeunload and must outlive the page.
    await fetch(apiUrl("/api/track"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(row),
      keepalive: true,
    });
  } catch (e) {
    console.warn("Analytics error:", e);
  }
}

/**
 * Track a page visit with time-on-page.
 * Fires `${eventType}` immediately (default "page_view"); fires the matching
 * exit event (eventType with "_view" swapped for "_exit") with time_spent on
 * cleanup. Returns a cleanup function — call it on component unmount.
 *
 * eventType lets non-marketplace callers (e.g. landing_page_view for the
 * /shiftos and /for-salesmen marketing pages) avoid polluting marketplace-
 * scoped stats that filter on the plain page_view/page_exit types.
 */
export function trackPageView(supabase, overridePath, eventType = "page_view") {
  const start = Date.now();
  const path = overridePath || window.location.pathname;
  const exitType = eventType.replace(/_view$/, "_exit");

  trackEvent(supabase, eventType, {
    page_path: path,
    dealer_id: null,
  });

  let fired = false;
  function fireExit() {
    if (fired) return;
    fired = true;
    const secs = Math.round((Date.now() - start) / 1000);
    if (secs < 1) return; // ignore React StrictMode double-invoke in dev
    trackEvent(supabase, exitType, {
      page_path: path,
      dealer_id: null,
      time_spent: secs,
    });
  }

  window.addEventListener("beforeunload", fireExit, { once: true });
  return () => {
    window.removeEventListener("beforeunload", fireExit);
    fireExit();
  };
}
