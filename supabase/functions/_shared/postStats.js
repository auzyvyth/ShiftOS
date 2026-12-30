// Views and likes of a seller's own car posts (POST-STATS, 2026-12-23): the rules.
// ONE pure file (no imports), so the edge function and `npm run test:poststats` share it.
//
// How it connects:
//   - zernio-seller/stats.ts gives it (1) the seller's OWN posts (found on their own Zernio
//     profile and carrying their tag: context.ts allMine) and (2) Zernio's GET /analytics rows.
//     Only rows that match one of (1) come out, so another seller's numbers can never be shown.
//   - zernio-seller/context.ts uses analyticsReady().
//   - The result is drawn by src/components/pro/PostStatsCard.jsx. Nothing is stored.
// A number is null ("—" on screen) when the platform has not reported it, never a made-up 0.

export const STAT_NETWORKS = ['facebook', 'instagram', 'tiktok'];

// What each network reports for one post (docs.zernio.com analytics pages, read 2026-12-30).
// Zernio answers 0 for a number a network does not have, so anything not listed here is dropped
// rather than shown as a real zero. TikTok's deeper numbers need a TikTok Business sign-in (not used).
export const NET_METRICS = {
  facebook: ['views', 'likes', 'comments', 'shares', 'reach', 'clicks'],
  instagram: ['views', 'likes', 'comments', 'shares', 'saves', 'reach'],
  tiktok: ['views', 'likes', 'comments', 'shares'],
};
export const EXTRA_METRICS = ['comments', 'shares', 'saves', 'reach', 'clicks'];

// Did this connected account allow Drevo to read statistics? true / false, or null when Zernio
// does not say. Accepts the area name ("analytics") and the platforms' own names
// (read_insights, instagram_business_manage_insights, video.insights, user.info.stats).
export function analyticsReady(account) {
  const lists = [account?.permissions, account?.scopeAreas].filter((x) => Array.isArray(x) && x.length);
  if (!lists.length) return null;
  return lists.flat().some((x) => /analytics|insights|\.stats/i.test(String(x)));
}

// Zernio sends a post's per-network numbers as platformAnalytics[] or platforms[], or as one row
// per network with the numbers on the row itself. All three are read.
function entriesOf(row) {
  for (const list of [row?.platformAnalytics, row?.platforms]) {
    if (Array.isArray(list) && list.some((x) => x?.analytics)) return list;
  }
  return row?.platform ? [{ platform: row.platform, analytics: row.analytics, syncStatus: row.syncStatus }] : [];
}

// The numbers of one entry (NET_METRICS), or null while Zernio has nothing for it yet. A number
// Zernio leaves out stays out; views and likes are always there once the entry is synced.
// Meta counts a photo post's views under "impressions" on some accounts, so that is the fallback.
function numbersOf(entry) {
  const a = entry?.analytics;
  const sync = String(entry?.syncStatus || '').toLowerCase();
  if (!a || sync === 'pending' || sync === 'unavailable') return null;
  const n = (v) => Math.max(0, Math.round(Number(v) || 0));
  const out = { views: n(a.views) || n(a.impressions), likes: n(a.likes) };
  for (const m of NET_METRICS[entry.platform] || []) {
    if (EXTRA_METRICS.includes(m) && a[m] !== undefined && a[m] !== null) out[m] = n(a[m]);
  }
  return out;
}

const add = (a, b) => (a === null ? b : b === null ? a : a + b);

// myPosts: rows from _shared/zernio.ts row() ({post_id, when, title, slug, platforms}).
// statRows: Zernio's analytics rows. blocked: networks whose account has not allowed statistics.
// Returns { posts: [{post_id, slug, title, when, views, likes, nets}], totals: {network: {views, likes}} };
// nets and totals also carry comments / shares / saves / reach / clicks where the network reports them.
export function buildPostStats(myPosts, statRows, blocked = []) {
  const posts = new Map();
  for (const p of myPosts || []) {
    const nets = {};
    for (const x of p.platforms || []) {
      const s = String(x.status || '').toLowerCase();
      if (!STAT_NETWORKS.includes(x.platform) || s !== 'published') continue;
      nets[x.platform] = { views: null, likes: null, url: x.url || null };
    }
    if (Object.keys(nets).length) {
      posts.set(String(p.post_id), { post_id: String(p.post_id), slug: p.slug || null, title: p.title || '', when: p.when || null, nets });
    }
  }

  for (const row of statRows || []) {
    const post = [row?.latePostId, row?.postId, row?._id].map((id) => posts.get(String(id || ''))).find(Boolean);
    if (!post) continue; // not one of this seller's posts
    for (const entry of entriesOf(row)) {
      const net = post.nets[entry.platform];
      const got = numbersOf(entry);
      if (!net || !got || blocked.includes(entry.platform)) continue;
      // A feed post and a Story on the same network are two entries: add them.
      net.views = add(net.views, got.views);
      net.likes = add(net.likes, got.likes);
      for (const m of EXTRA_METRICS) if (m in got) net[m] = add(net[m] ?? null, got[m]);
    }
  }

  const totals = {};
  const out = [...posts.values()].map((p) => {
    let views = null; let likes = null;
    for (const [name, net] of Object.entries(p.nets)) {
      views = add(views, net.views);
      likes = add(likes, net.likes);
      const t = totals[name] || (totals[name] = { views: null, likes: null });
      t.views = add(t.views, net.views);
      t.likes = add(t.likes, net.likes);
      for (const m of EXTRA_METRICS) if (m in net) t[m] = add(t[m] ?? null, net[m]);
    }
    return { ...p, views, likes };
  });
  out.sort((a, b) => (b.views ?? -1) - (a.views ?? -1) || String(b.when).localeCompare(String(a.when)));
  return { posts: out, totals };
}
