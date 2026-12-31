// Views, likes and the other numbers of a seller's own posts of the last 30 days (POST-STATS,
// 2026-12-23; comments, shares, saves, reach and link clicks added 2026-12-30, same Zernio call).
//
// What it is: the `post_stats` action of zernio-seller (index.ts). Read live from Zernio each time,
// nothing is written to the database. Zernio includes analytics with each connected account
// (zernio.com/pricing.md), refreshes its copy about every 90 minutes and caches reads for 60.
//
// Connects to:
//   - context.ts allMine()/accounts(): the seller's own Zernio profile (from the JWT, never from
//     the browser) and only posts carrying their tag.
//   - _shared/postStats.js: matches the numbers to those posts; anything else is dropped.
//   - src/components/pro/PostStatsCard.jsx draws the answer.
// An account signed in before 23 Dec 2026 did not allow statistics: its numbers stay empty and the
// card offers a fresh sign-in (connect {grant:true}).
import { zernio } from "../_shared/zernio.ts";
import { buildPostStats, STAT_NETWORKS } from "../_shared/postStats.js";
import type { Acc } from "./publish.ts";

const DAYS = 30;
const MAX_PAGES = 3;

type Ctx = {
  profileId: string | null;
  accounts: () => Promise<Acc>;
  allMine: () => Promise<any[]>;
};

export async function postStats(ctx: Ctx) {
  const acc = await ctx.accounts();
  const needs_grant = STAT_NETWORKS.filter((p) => acc[p]?.state === "connected" && acc[p].stats === false);
  const empty = { ok: true, days: DAYS, needs_grant, posts: [], totals: {} };
  if (!ctx.profileId) return { status: 200, body: empty };
  const mine = await ctx.allMine();
  if (!mine.length) return { status: 200, body: empty };

  const from = new Date(Date.now() - (DAYS + 1) * 86400000).toISOString().slice(0, 10);
  const rows: any[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const q = new URLSearchParams({ profileId: ctx.profileId, source: "late", fromDate: from, limit: "100", page: String(page) });
    const r = await zernio("GET", `/analytics?${q.toString()}`);
    if (!r.ok) {
      console.error("zernio analytics failed", r.status, JSON.stringify(r.data).slice(0, 300));
      // 402 = the workspace would need a paid add-on (old plans only). Never bought from here.
      return { status: 502, body: { error: "stats_unavailable", status: r.status } };
    }
    rows.push(...(r.data?.posts || []));
    if (page >= (Number(r.data?.pagination?.pages) || 1)) break;
  }
  return { status: 200, body: { ...empty, ...buildPostStats(mine, rows, needs_grant) } };
}
