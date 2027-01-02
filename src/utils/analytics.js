import { getShareChannel, getRef, getShareTag, getAdCode } from "./refTracking";
import { hasConsent } from "./consent";
import { shouldSkipTracking } from "./internalTraffic";
import { apiUrl } from "./apiUrl";

const SESSION_KEY = "drevo_session_id";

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
  const key = [row.event_type, row.page_path, row.car_id || '', row.salesman_slug || '', row.dealer_id || '', row.metadata?.f || ''].join('|');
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
    // The post's share tag (?c=, MKT-OVERVIEW), so Console > Marketplace > Overview counts each post.
    const tag = getShareTag();
    if (tag) row.metadata = { ...(row.metadata || {}), c: tag };
    // The paid ad (?ad=, AD-COST), so the seller's Analytics can count each ad.
    const ad = getAdCode();
    if (ad) row.metadata = { ...(row.metadata || {}), ad };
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
 * A WhatsApp button on a dealer's own website. Counts for the dealer, and for the salesman whose
 * link (?ref=) brought the visit. `extra` may name the car or the salesman tapped.
 */
export function trackSiteWhatsApp(dealerId, source, extra = {}) {
  if (!dealerId) return;
  trackEvent(null, "whatsapp_click", { dealer_id: dealerId, ...extra, metadata: { source } });
}

/**
 * TRACK-REAL 2 (2026-12-02): one `engaged` event per visit once the site has
 * been ON SCREEN for 10 seconds in total (Google Analytics' engaged-session
 * rule). Time-on-page used to arrive only with `page_exit` on `beforeunload`,
 * which phone browsers (Safari above all) often never fire, so a buyer who read
 * for a minute looked like a visitor who did nothing. Only visible time counts:
 * a tab left in the background is not reading. One write per engaged visit,
 * none for a bounce. Started once from main.jsx.
 */
const ENGAGED_MS = 10000;
const ENGAGED_KEY = "xd_engaged_sent";
let engagedStarted = false;
export function startEngagementWatch() {
  if (engagedStarted || typeof document === "undefined") return;
  engagedStarted = true;
  try { if (sessionStorage.getItem(ENGAGED_KEY)) return; } catch { return; }
  let shown = 0;
  let since = null;
  let timer = null;
  const fire = () => {
    try { sessionStorage.setItem(ENGAGED_KEY, "1"); } catch { /* storage blocked */ }
    document.removeEventListener("visibilitychange", onVis);
    trackEvent(null, "engaged", { metadata: { secs: Math.round((shown + (since ? Date.now() - since : 0)) / 1000) } });
  };
  const start = () => {
    since = Date.now();
    timer = setTimeout(fire, Math.max(0, ENGAGED_MS - shown));
  };
  const stop = () => {
    if (since) shown += Date.now() - since;
    since = null;
    clearTimeout(timer);
  };
  function onVis() { if (document.visibilityState === "visible") start(); else stop(); }
  document.addEventListener("visibilitychange", onVis);
  if (document.visibilityState === "visible") start();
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
