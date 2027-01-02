/* eslint-env node */
// ANALYTICS-SPOOF: the shape check for one analytics_events row arriving at
// /api/track. Pure (no DB), so tests/analyticsEvent.test.mjs can pin it.
//
// The browser used to INSERT into analytics_events directly, with dealer_id and
// salesman_slug taken on trust. Now the browser posts here, this drops anything
// malformed, and api/track.js overwrites dealer_id from the car itself.

// Same list as the old `analytics_insert_v2` policy. A new event type goes here.
export const EVENT_TYPES = new Set([
  'page_view', 'page_exit', 'car_view', 'store_visit', 'link_visit',
  'whatsapp_click', 'call_click', 'booking_click', 'share', 'enquiry',
  'listing_view', 'card_click', 'minipage_view', 'minipage_card_click',
  'pwa_installed', 'landing_page_view', 'landing_page_exit',
  // MET-1 (2026-11-20): what buyers searched, how many cars a list showed, and
  // the sign-in wall's two ends. Migration 20261120a adds them to the table's CHECK.
  'search_run', 'listing_impressions', 'signin_prompt', 'signin_done', 'car_saved',
  // TRACK-REAL 2 (2026-12-02): 10s on screen; 'machine' is written only by the
  // server for a bot (api/track.js), never accepted from a browser as such.
  // Migration 20261203b adds both to the table's CHECK.
  'engaged',
  // TRACK-GAPS (2026-12-30): the WhatsApp button on /for-salesmen inside TikTok / Instagram /
  // Facebook. The page sent it all along; it was not listed here or in the CHECK, so every tap
  // was dropped. Migration 20270119a adds it to the CHECK.
  'landing_whatsapp_click',
  // USAGE-PAGE (2027-01-01): every public page open, and taps on buttons with data-usage
  // (src/hooks/useUsageRecorder.js). Migration 20270123a adds both to the CHECK.
  'route_view', 'feature_tap',
]);

// A private link carries its key in the address (/q/<token>, /loan/<token>...). The key is
// never stored: anyone who can read the row could otherwise open the buyer's page.
const PRIVATE_LINK = /\/(q|loan|semak-loan|deal)\/[^/?#\s]+/gi;
export const hidePrivateKey = (v) => (typeof v === 'string' ? v.replace(PRIVATE_LINK, '/$1/x') : v);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/i;
const MAX_METADATA_BYTES = 2000;

const uuidOrNull = (v) => (typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null);
const textOrNull = (v, max) => (typeof v === 'string' && v.length ? v.slice(0, max) : null);

// Returns a clean row, or null when the event must be dropped.
export function cleanEvent(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (!EVENT_TYPES.has(body.event_type)) return null;
  const session_id = uuidOrNull(body.session_id);
  if (!session_id) return null;

  let metadata = null;
  if (body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)) {
    const s = JSON.stringify(body.metadata);
    if (s.length <= MAX_METADATA_BYTES) metadata = JSON.parse(s);
  }

  const t = Number(body.time_spent);
  const page = textOrNull(hidePrivateKey(body.page_path), 300);

  return {
    event_type: body.event_type,
    session_id,
    salesman_slug: typeof body.salesman_slug === 'string' && SLUG.test(body.salesman_slug)
      ? body.salesman_slug : null,
    car_id: uuidOrNull(body.car_id),
    car_name: textOrNull(body.car_name, 120),
    dealer_id: uuidOrNull(body.dealer_id),
    page_path: page && page.startsWith('/') ? page : null,
    referrer: textOrNull(hidePrivateKey(body.referrer), 500),
    time_spent: Number.isInteger(t) && t >= 0 && t <= 86400 ? t : null,
    metadata,
  };
}

// A team salesman's WhatsApp or call tap that names no car and no dealer (an offer, a quote, a
// model page) lost the salesman's name: slugAllowed below had no dealer to match, so the tap was
// counted for nobody. It belongs to the salesman's own dealer. `row` is a clean event, `seller` the
// profiles row found by its slug. Returns the row to store.
const TAPS = new Set(['whatsapp_click', 'call_click']);
export function withSellerDealer(row, seller) {
  if (row.dealer_id || row.car_id || !TAPS.has(row.event_type)) return row;
  if (seller?.role !== 'salesman' || !seller.dealer_id) return row;
  return { ...row, dealer_id: seller.dealer_id };
}

// A seller's page name on an event (`salesman_slug`) credits that seller with the
// view / tap. It is only believed when the seller really is a seller and, if they
// work under a dealer, that dealer is the event's dealer (the car's dealer). A
// stale ?ref= from another dealer's seller, or a made-up name, is dropped and the
// event still counts for the dealer. A standalone seller (no dealer) may be
// credited on any car: brokers and self-owned sellers share dealer cars.
// `seller` is the profiles row found by slug: { role, dealer_id } or null.
export function slugAllowed(seller, eventDealerId) {
  if (!seller || seller.role !== 'salesman') return false;
  if (!seller.dealer_id) return true;
  return !!eventDealerId && seller.dealer_id === eventDealerId;
}
