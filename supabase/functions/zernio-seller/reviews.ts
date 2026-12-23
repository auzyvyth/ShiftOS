// GOOGLE-REVIEWS (2026-12-23): a seller's Google Business Profile, connected through Zernio, and the
// copy of its reviews that their seller page shows (migration 20270102a).
// Called by index.ts (actions reviews_status, reviews_sync, connect, disconnect) and by sweep.ts
// (once a day per seller who has the switch on). Writes only through service-role DB functions.
// The Google account sits on the seller's own Zernio profile, so it is billed like any other
// connected account and counts against the number their plan includes.
// NEVER log a reviewer's name or words.
import { zernio, profileAccounts } from "../_shared/zernio.ts";
import { GOOGLE, pickReviews, readFailed, summaryOf } from "../_shared/googleReviews.js";
import { accState } from "./context.ts";

const PAGES = 3; // 50 a page: enough to find the newest 50 whatever order Zernio sends

export async function googleAccount(profileId: string | null) {
  if (!profileId) return null;
  const list = (await profileAccounts(profileId)).filter((a: any) => a.platform === GOOGLE);
  const a = list.find((x: any) => accState(x) === "connected") || list[0];
  if (!a) return null;
  return { accountId: String(a._id || a.id), name: String(a.displayName || a.username || "Google").slice(0, 80), state: accState(a) };
}

export type SyncState = "ok" | "not_connected" | "reconnect" | "failed" | "not_ready";

export async function syncGoogleReviews(admin: any, sellerId: string, profileId: string | null): Promise<SyncState> {
  const acc = await googleAccount(profileId);
  if (!acc) {
    const { error } = await admin.rpc("seller_google_reviews_clear", { p_seller: sellerId });
    return error ? "not_ready" : "not_connected";
  }
  const tried = async (state: SyncState) => {
    await admin.rpc("seller_google_reviews_tried", { p_seller: sellerId });
    return state;
  };
  if (acc.state !== "connected") return tried("reconnect");

  const all: any[] = [];
  let summary: any = null;
  let meta: any = null;
  let cursor = "";
  for (let i = 0; i < PAGES; i++) {
    const q = new URLSearchParams({ accountId: acc.accountId, limit: "50" });
    if (cursor) q.set("cursor", cursor);
    const r = await zernio("GET", `/inbox/reviews?${q.toString()}`);
    if (!r.ok || !Array.isArray(r.data?.data)) {
      console.error("google reviews read failed", r.status, String(r.data?.code || ""));
      return tried("failed");
    }
    if (readFailed(r.data.meta, acc.accountId)) return tried("failed");
    all.push(...r.data.data);
    summary = summary || r.data.summary;
    meta = meta || r.data.meta;
    cursor = r.data.pagination?.hasMore ? String(r.data.pagination.nextCursor || "") : "";
    if (!cursor) break;
  }
  const s = summaryOf(summary, meta, acc.accountId);
  const { error } = await admin.rpc("seller_google_reviews_replace", {
    p_seller: sellerId, p_account: acc.accountId, p_total: s.total, p_average: s.average,
    p_rows: pickReviews(all, acc.accountId),
  });
  return error ? "not_ready" : "ok";
}
