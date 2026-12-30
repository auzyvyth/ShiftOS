// The `dm_log` action of zernio-seller (DM-LOG, 2026-12-30): did the comment auto DM actually go?
//
// Connects to:
//   - index.ts: `dm_log`, for the caller's own login only (user id from the JWT).
//   - public.seller_comment_automations: the seller's own automation ids (written by comments.ts).
//   - Zernio: GET /comment-automations?profileId= (counts) and /{id}/logs (one line per comment).
//   - _shared/dmLog.js shapes the answer; CommentDmCard.jsx draws it.
// Read only. Nothing is stored, and no name or comment is ever logged here.
import { zernio } from "../_shared/zernio.ts";
import { pickAutomations, shapeDmLog, LOG_ENTRIES } from "../_shared/dmLog.js";

export async function dmLog(admin: any, sellerId: string, profileId: string | null) {
  const empty = { ok: true, sent: 0, failed: 0, entries: [] as unknown[] };
  if (!profileId) return { status: 200, body: empty };
  const { data: rows, error } = await admin.from("seller_comment_automations")
    .select("automation_id, platform, listing_id, created_at")
    .eq("seller_id", sellerId).order("created_at", { ascending: false }).limit(100);
  if (error) return { status: 500, body: { error: "server_error" } };
  if (!rows?.length) return { status: 200, body: empty };

  const list = await zernio("GET", `/comment-automations?profileId=${encodeURIComponent(profileId)}`);
  if (!list.ok) return { status: 502, body: { error: "zernio_failed", status: list.status } };
  const stats = new Map<string, any>((list.data?.automations || []).map((a: any) => [String(a.id || a._id), a.stats]));

  // Only ids Zernio lists on this seller's OWN profile are read.
  const own = rows.filter((r: any) => stats.has(String(r.automation_id)));
  const picked = pickAutomations(own, stats);
  const logs = new Map<string, any[]>();
  let failedReads = 0;
  await Promise.all(picked.map(async (r: any) => {
    const id = String(r.automation_id);
    const res = await zernio("GET", `/comment-automations/${encodeURIComponent(id)}/logs?limit=${LOG_ENTRIES}`, undefined, 15000)
      .catch(() => ({ ok: false, status: 0, data: null }));
    if (res.ok) logs.set(id, res.data?.logs || []);
    else failedReads++;
  }));
  // A list with holes would look like "no DM went": say it could not be read instead.
  if (failedReads) return { status: 502, body: { error: "zernio_failed" } };

  const ids = [...new Set(picked.map((r: any) => r.listing_id).filter(Boolean))];
  const { data: cars } = ids.length
    ? await admin.from("car_listings").select("id, year, brand, model").in("id", ids)
    : { data: [] };
  return { status: 200, body: shapeDmLog(own, stats, logs, cars || []) };
}
