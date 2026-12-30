// WhatsApp + call taps that are not about one car: the buttons on a seller's own page
// (drevo.my/s/<slug>), a quote page, an offer with no car card. The per-car numbers
// (DB get_salesman_analytics / get_salesman_slug_analytics) only count taps that carry a car_id,
// so the dashboards' "WhatsApp taps" add these on top.
// Used by: SalesmanLite.jsx and SalesmanPremium.jsx (kept in their minipageStats.pageTaps).
// Reads: analytics_events. RLS lets a seller read the rows that carry their own slug.
// Counted like the per-car numbers: one per visit over 30 days, on the day of its first tap.
const DAY = 86400000;
const MYT = 8 * 3600000; // the dashboard's days are Malaysian calendar days
const dayOf = (ms) => new Date(ms + MYT).toISOString().slice(0, 10);

// { total, daily: [7 numbers, oldest first, last = today] }, or null when the read failed.
export async function pageTaps30(client, slug, now = Date.now()) {
  const since = new Date(now - 30 * DAY).toISOString();
  const firstTap = new Map(); // visit -> day of its first tap
  for (let from = 0; ; from += 1000) { // pages of 1000: PostgREST's cap
    const { data, error } = await client
      .from('analytics_events')
      .select('id, session_id, created_at')
      .eq('salesman_slug', slug)
      .in('event_type', ['whatsapp_click', 'call_click'])
      .is('car_id', null)
      .gte('created_at', since)
      .order('created_at')
      .order('id')
      .range(from, from + 999);
    if (error) { console.error('pageTaps30:', error); return null; }
    for (const r of data || []) {
      const visit = r.session_id || r.id;
      if (!firstTap.has(visit)) firstTap.set(visit, dayOf(Date.parse(r.created_at)));
    }
    if (!data || data.length < 1000) break;
  }
  const days = Array.from({ length: 7 }, (_, i) => dayOf(now - (6 - i) * DAY));
  const daily = days.map(() => 0);
  for (const day of firstTap.values()) {
    const i = days.indexOf(day);
    if (i >= 0) daily[i] += 1;
  }
  return { total: firstTap.size, daily };
}
