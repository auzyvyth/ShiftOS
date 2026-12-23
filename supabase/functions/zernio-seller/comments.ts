// Comment-to-DM automations on Zernio (COMMENT-DM, 2026-12-23).
//
// Two jobs:
//   addCommentDm()     after a seller's feed post was sent (index.ts "publish" and sweep.ts),
//                      one automation per Facebook / Instagram account in that post.
//   syncCommentDms()   from the 15-minute sweep: an automation is ON only while its car is live
//                      and the seller's switch is on. Sold / reserved / unpublished / switch off
//                      = paused; live again = resumed; car or seller gone = deleted on Zernio.
//
// Connects to:
//   - public.seller_comment_automations (migration 20261230a): the automation ids. Written only
//     here (service role). seller_comment_dm_due() lists the rows that need a change, and the
//     cron uses the same function to decide whether to call the sweep at all.
//   - seller_autopost_settings.comment_dm (default true), set by set_seller_comment_dm().
//   - _shared/commentDm.js: the words, keywords and link.
// Before the migration runs, the column read fails and nothing here does anything.
// A failure NEVER fails the post: it is logged and the post carries on.
import { automationPayload, DM_PLATFORMS } from "../_shared/commentDm.js";
import { zernio, SITE_URL } from "../_shared/zernio.ts";
import { formatsOf, type Acc, type Item } from "./publish.ts";

export type DmInput = {
  sellerId: string;
  sellerSlug: string | null;
  profileId: string | null;
  accounts: Acc;
  car: any;          // car_listings row: id, slug, year, brand, model, selling_price, hide_price
  items: Item[];     // the networks that were posted
  postId: string;    // Zernio post id
  lang?: string;     // "ms" (default) or "en"
};

export async function addCommentDm(admin: any, d: DmInput): Promise<void> {
  try {
    if (!d.profileId || !/^[a-f0-9]{24}$/i.test(d.postId)) return;
    const { data: s, error } = await admin.from("seller_autopost_settings")
      .select("comment_dm").eq("seller_id", d.sellerId).maybeSingle();
    if (error) return;                        // migration not applied yet
    if (s && s.comment_dm === false) return;  // no row = the default, on

    // Feed posts only: a Story has no comments.
    const targets = d.items.filter((it) => DM_PLATFORMS.includes(it.platform) && formatsOf(it).includes("feed") && d.accounts[it.platform]);
    await Promise.all(targets.map(async ({ platform }) => {
      try {
        const payload = automationPayload({
          siteUrl: SITE_URL, car: d.car, sellerSlug: d.sellerSlug, platform,
          profileId: d.profileId, accountId: d.accounts[platform].accountId, postId: d.postId, lang: d.lang,
        });
        if (!payload) return;
        const r = await zernio("POST", "/comment-automations", payload, 15000);
        // 409 = this post already has one on this account: keep its id.
        const id = String((r.ok ? r.data?.automation?.id || r.data?.automation?._id : r.data?.details?.existingAutomationId) || "");
        console.log("comment dm create", platform, r.status, JSON.stringify(r.ok ? { id, warnings: r.data?.warnings } : r.data).slice(0, 300));
        if (!id) return;
        const { error: insErr } = await admin.from("seller_comment_automations").upsert(
          { seller_id: d.sellerId, listing_id: d.car.id, zernio_post_id: d.postId, platform, automation_id: id },
          { onConflict: "zernio_post_id,platform", ignoreDuplicates: true });
        if (insErr) console.error("comment dm save failed", platform, id, insErr.code);
      } catch (e) {
        console.error("comment dm create failed", platform, e instanceof Error ? e.message : String(e));
      }
    }));
  } catch (e) {
    console.error("comment dm skipped", e instanceof Error ? e.message : String(e));
  }
}

const SYNC_BATCH = 40;

export async function syncCommentDms(admin: any) {
  const out = { paused: 0, resumed: 0, removed: 0, failed: 0 };
  const { data, error } = await admin.rpc("seller_comment_dm_due", { p_limit: SYNC_BATCH });
  if (error) return out; // migration not applied yet
  for (const row of data || []) {
    const table = () => admin.from("seller_comment_automations");
    try {
      const path = `/comment-automations/${encodeURIComponent(row.automation_id)}`;
      const r = row.gone ? await zernio("DELETE", path, undefined, 15000) : await zernio("PATCH", path, { isActive: row.want }, 15000);
      if (r.status === 404 || (row.gone && r.ok)) { await table().delete().eq("id", row.id); out.removed++; continue; }
      if (r.ok) {
        await table().update({ active: row.want, tries: 0 }).eq("id", row.id);
        if (row.want) out.resumed++; else out.paused++;
        continue;
      }
      console.error("comment dm sync failed", r.status, JSON.stringify(r.data).slice(0, 200));
    } catch (e) {
      console.error("comment dm sync failed", e instanceof Error ? e.message : String(e));
    }
    // Try again on a later run; after 10 failures the row is left alone (seller_comment_dm_due).
    await table().update({ tries: (row.tries || 0) + 1 }).eq("id", row.id);
    out.failed++;
  }
  return out;
}
