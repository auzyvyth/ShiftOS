// Mini-page visits (drevo.my/s/<slug>) over the last 30 days, one per session: the Dashboard's
// "Page visits" tile, on the same window as the WhatsApp taps beside it. RLS lets a seller read
// their own rows. Read in pages of 1000 (PostgREST's cap). null = the read failed.
export async function pageVisits30(client, slug, now = Date.now()) {
  const since = new Date(now - 30 * 86400000).toISOString();
  const seen = new Set();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client
      .from('analytics_events')
      .select('id, session_id')
      .eq('salesman_slug', slug)
      .eq('event_type', 'minipage_view')
      .gte('created_at', since)
      .order('id')
      .range(from, from + 999);
    if (error) { console.error('pageVisits30:', error); return null; }
    (data || []).forEach((r) => seen.add(r.session_id || r.id));
    if (!data || data.length < 1000) return seen.size;
  }
}
