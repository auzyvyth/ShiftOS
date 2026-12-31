// The numbers on a seller's listing cards (2026-12-31): what Drevo counted for a car, and what
// the seller's own social posts of it got.
//
// Used by: hooks/useSlugCarStats.js, hooks/useCarPosts.js and, through them, the Listings tabs
// (pages/salesmanPremium/ListingsTab.jsx) via components/listing/CarTraffic.jsx.
// Reads: analytics_events (RLS lets a seller read the rows that carry their own page name).
// No imports, so tests/carTraffic.test.mjs can run it.
//
// Two sources of views and taps, on purpose:
//   - a seller's OWN car: DB get_salesman_analytics (everyone who opened it, any link).
//   - a car that is not theirs (dealer stock on a broker's page, or any car of a salesman under
//     a dealer): only visits that carried THEIR page name, counted here. The car's full numbers
//     belong to the dealer.
// Both count one per visit over 30 days.

const DAY = 86400000;
const VIEW = ['car_view', 'link_visit'];
const TAP = ['whatsapp_click', 'call_click'];
export const CAR_TRAFFIC_DAYS = 30;

// rows: [{ id, car_id, session_id, event_type }] -> { [car_id]: { views, enquiries } }
export function countCarEvents(rows) {
  const seen = new Set();
  const out = {};
  for (const r of rows || []) {
    const kind = VIEW.includes(r.event_type) ? 'views' : TAP.includes(r.event_type) ? 'enquiries' : null;
    if (!kind || !r.car_id) continue;
    const key = `${kind}|${r.car_id}|${r.session_id || r.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const car = out[r.car_id] || (out[r.car_id] = { views: 0, enquiries: 0 });
    car[kind] += 1;
  }
  return out;
}

// The car counts credited to one seller's page name, or null when the read failed.
export async function slugCarStats30(client, slug, now = Date.now()) {
  const since = new Date(now - CAR_TRAFFIC_DAYS * DAY).toISOString();
  const rows = [];
  for (let from = 0; ; from += 1000) { // pages of 1000: PostgREST's cap
    const { data, error } = await client
      .from('analytics_events')
      .select('id, car_id, session_id, event_type')
      .eq('salesman_slug', slug)
      .in('event_type', [...VIEW, ...TAP])
      .not('car_id', 'is', null)
      .gte('created_at', since)
      .order('created_at')
      .order('id')
      .range(from, from + 999);
    if (error) { console.error('slugCarStats30:', error); return null; }
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return countCarEvents(rows);
}

// The posts of zernio-seller `post_stats` ({ slug, views, likes, nets }) added up per car slug.
// A number stays null until a network reports it, so the card never shows a made-up 0.
export function postsByCar(posts) {
  const add = (a, b) => (b === null || b === undefined ? a : (a || 0) + Number(b));
  const out = {};
  for (const p of posts || []) {
    if (!p.slug) continue;
    const car = out[p.slug] || (out[p.slug] = { posts: 0, views: null, likes: null, comments: null });
    car.posts += 1;
    car.views = add(car.views, p.views);
    car.likes = add(car.likes, p.likes);
    for (const net of Object.values(p.nets || {})) car.comments = add(car.comments, net.comments);
  }
  return out;
}
