// WhatsApp + call taps that are not about one car: the buttons on a seller's own page
// (drevo.my/s/<slug>), a quote page, an offer with no car card. The per-car numbers
// (DB get_salesman_analytics / get_salesman_slug_analytics) only count taps that carry a car_id,
// so the dashboards' "WhatsApp taps" add these on top.
// counted(row): pass it to also count car taps the caller's per-car numbers leave out (dealer stock
// on a broker's page, a car not in the salesman's list). True = already counted, skip it.
// Used by: SalesmanLite.jsx, SalesmanPremium.jsx (kept in their minipageStats.pageTaps) and
// Salesmanpanel.jsx (all time, like its car numbers).
// Reads: analytics_events. RLS lets a seller read the rows that carry their own slug.
// Counted like the per-car numbers: one per visit over 30 days, on the day of its first tap.
const DAY = 86400000;
const MYT = 8 * 3600000; // the dashboard's days are Malaysian calendar days
const dayOf = (ms) => new Date(ms + MYT).toISOString().slice(0, 10);

// { total, daily: [7 numbers, oldest first, last = today] }, or null when the read failed.
export async function pageTaps30(client, slug, now = Date.now(), { counted = null, days: windowDays = 30 } = {}) {
  const since = new Date(now - windowDays * DAY).toISOString();
  const firstTap = new Map(); // visit -> day of its first tap
  for (let from = 0; ; from += 1000) { // pages of 1000: PostgREST's cap
    let query = client
      .from('analytics_events')
      .select('id, session_id, created_at, car_id, dealer_id')
      .eq('salesman_slug', slug)
      .in('event_type', ['whatsapp_click', 'call_click']);
    if (!counted) query = query.is('car_id', null);
    const { data, error } = await query
      .gte('created_at', since)
      .order('created_at')
      .order('id')
      .range(from, from + 999);
    if (error) { console.error('pageTaps30:', error); return null; }
    for (const r of data || []) {
      if (r.car_id && counted?.(r)) continue;
      const visit = r.car_id ? `${r.car_id}|${r.session_id || r.id}` : r.session_id || r.id;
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
