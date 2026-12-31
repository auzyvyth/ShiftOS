// The 15-minute posting run (SELLER-SOCIAL step 2). Called by the pg_cron job
// 'seller-social-sweep' (migration 20261228a) as POST {action:"sweep"} with the Vault cron key;
// index.ts checks that key before it calls runSweep().
//
// It reads public.seller_social_queue (rows written by trg_seller_social_queue on car_listings),
// and for each row:
//   new / price          -> posts the car to the seller's own connected Facebook Page + Instagram
//                           through the SAME sendCarPost() a manual post uses (publish.ts).
//                           settings.platforms says which: "facebook" / "instagram" = a feed post,
//                           "facebook_story" / "instagram_story" = a Story (owner, 2026-12-22: both
//                           are options; a seller can pick one or both per network).
//                           TikTok is never automatic: the seller gets a "ready for TikTok" alert
//                           and posts it by hand (TikTok needs approval on every post).
//   sold                 -> takes the car's Facebook posts down, however old (Zernio cannot remove
//                           Instagram or TikTok posts; their link lands on the car page, which says
//                           Sold). A post that will not come down is tried 3 times, then the seller
//                           is told to delete it by hand.
// A row ends 'sent' only when every network took the post. Anything else ends 'failed' with one
// alert (_shared/postFailures.js).
// After a feed post is sent, comments.ts adds the comment-to-DM automation; every run also pauses,
// resumes or deletes automations whose car or switch changed (COMMENT-DM).
// A dropped login skips the row and sends ONE "Sambung semula" alert a day (salesman_notifications,
// whose trigger also sends the push). Writes only through the service role.
import { buildPost, carLink } from "../_shared/postCaption.js";
import { SITE_URL, zernio } from "../_shared/zernio.ts";
import { sendCarPost, type Item, type Format } from "./publish.ts";
import { sellerContext, sellerAccess } from "./context.ts";
import { addCommentDm, syncCommentDms } from "./comments.ts";
import { alertPostFailed, postOutcome, outcomeError, deadNetworks } from "../_shared/postFailures.js";

const BATCH = 25;
const MAX_ATTEMPTS = 3;
// HARDEN (24 Dec): stop taking new cars after this long, so the run is never cut off half way through
// a post. What is left stays queued and goes out on the next run, 15 minutes later.
const RUN_BUDGET_MS = 90000;
const GIVE_UP_MS = 2 * 86400000;
const AUTO = ["facebook", "instagram"];
const CAR_COLS = "id, slug, status, dealer_id, images, year, brand, model, variant, mileage, selling_price, hide_price, state, city, transmission, fuel_type, description, condition, new_car_model_id, new_car_unit";

const rm = (n: unknown) => "RM" + Math.round(Number(n) || 0).toLocaleString("en-US");

// Once a day per seller per alert type (the push goes out with each row).
async function notifyOnce(admin: any, sellerId: string, type: string, title: string, body: string, refId: string | null = null) {
  const since = new Date(Date.now() - 86400000).toISOString();
  const { data } = await admin.from("salesman_notifications").select("id").eq("salesman_id", sellerId).eq("type", type).gte("created_at", since).limit(1);
  if (data && data.length) return;
  await admin.from("salesman_notifications").insert({ salesman_id: sellerId, type, title, body, ref_id: refId });
}

export async function runSweep(admin: any) {
  const stopAt = Date.now() + RUN_BUDGET_MS;
  // First, so a sold car stops answering even if posting below hits an error.
  const comments = await syncCommentDms(admin).catch((e) => {
    console.error("comment dm sync", e instanceof Error ? e.message : String(e));
    return null;
  });
  const { data: rows, error } = await admin.from("seller_social_queue")
    .select("id, seller_id, listing_id, kind, ref, old_price, attempts, created_at")
    .eq("status", "queued").order("attempts", { ascending: true }).order("created_at", { ascending: true }).limit(BATCH);
  if (error) throw new Error("queue_read_" + error.code);
  const done = async (id: string, status: string, patch: Record<string, unknown> = {}) =>
    admin.from("seller_social_queue").update({ status, done_at: new Date().toISOString(), ...patch }).eq("id", id);
  const out = { seen: rows?.length || 0, sent: 0, skipped: 0, failed: 0, waiting: 0 };

  const bySeller = new Map<string, any[]>();
  for (const r of rows || []) bySeller.set(r.seller_id, [...(bySeller.get(r.seller_id) || []), r]);

  // HARDEN: a row that threw (usually Zernio or the database not answering). It stays queued, so it
  // goes out by itself once that passes, and gives up after 2 days like a row waiting on the daily
  // limit. `attempts` puts it behind fresh rows, so it never holds up anyone else. Never throws.
  const broke = async (r: any, e: unknown) => {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("sweep row failed", r.id, msg);
    const attempts = (r.attempts || 0) + 1;
    try {
      if (Date.now() - new Date(r.created_at).getTime() >= GIVE_UP_MS) {
        await done(r.id, "failed", { attempts, error: "failed" }); out.failed++;
        await alertPostFailed(admin, { sellerId: r.seller_id, car: { id: r.listing_id }, outcome: null, what: r.kind === "sold" ? "takedown" : "post" });
        return;
      }
      await admin.from("seller_social_queue").update({ attempts, error: "failed" }).eq("id", r.id);
    } catch (e2) {
      console.error("sweep could not record a failure", r.id, e2 instanceof Error ? e2.message : String(e2));
    }
    out.waiting++;
  };

  // HARDEN: every seller and every car is on its own. Before this, one thrown error (Zernio slow for
  // one seller) ended the whole run, so nobody's cars were posted until it stopped.
  for (const [sellerId, list] of bySeller) {
    if (Date.now() > stopAt) { out.waiting += list.length; continue; }
    const handled = new Set<string>();
    try {
    const { data: me } = await admin.from("profiles").select("slug, role").eq("id", sellerId).maybeSingle();
    const { data: s } = await admin.from("seller_autopost_settings").select("*").eq("seller_id", sellerId).maybeSingle();
    const access = await sellerAccess(admin, me, sellerId);
    if (!access.allowed || !s?.enabled) {
      for (const r of list) { await done(r.id, "skipped", { error: !s?.enabled ? "autopost_off" : "not_allowed" }); out.skipped++; }
      continue;
    }
    const ctx = await sellerContext(sellerId, me?.slug || sellerId.slice(0, 8), false);
    const acc = await ctx.accounts();
    const want: string[] = Array.isArray(s.platforms) ? s.platforms : [];
    const base = (x: string) => x.replace(/_story$/, "");
    const dropped = [...new Set(want.map(base))].filter((pf) => acc[pf] && acc[pf].state !== "connected");
    if (dropped.length) {
      await notifyOnce(admin, sellerId, "social_reconnect", "Sambung semula media sosial",
        "Log masuk akaun media sosial telah terputus. Buka Tetapan > Media sosial dan ketik Sambung semula.");
    }
    // Per network: feed, Story or both.
    const auto = AUTO.filter((pf) => acc[pf]?.state === "connected")
      .map((pf) => ({ pf, formats: [want.includes(pf) ? "feed" : "", want.includes(pf + "_story") ? "story" : ""].filter(Boolean) as Format[] }))
      .filter((x) => x.formats.length);

    for (const r of list) {
      if (Date.now() > stopAt) { handled.add(r.id); out.waiting++; continue; }
      handled.add(r.id);
      try {
      const { data: car } = await admin.from("car_listings").select(CAR_COLS).eq("id", r.listing_id).maybeSingle();
      if (!car || car.dealer_id !== sellerId) { await done(r.id, "skipped", { error: "car_not_found" }); out.skipped++; continue; }

      if (r.kind === "sold") {
        // Take every live Facebook post of this car down, older than 30 days included.
        const live = (await ctx.postsOfCar(car.slug)).filter((p: any) =>
          p.platforms.some((x: any) => x.platform === "facebook" && String(x.status).toLowerCase() === "published"));
        if (!live.length) { await done(r.id, "skipped", { error: "nothing_to_take_down" }); out.skipped++; continue; }
        let taken = 0;
        if (acc.facebook) {
          for (const p of live) {
            const u = await zernio("POST", `/posts/${p.post_id}/unpublish`, { platform: "facebook", accountId: acc.facebook.accountId });
            if (u.ok) taken++;
          }
        }
        if (taken === live.length) { await done(r.id, "sent"); out.sent++; continue; }
        const attempts = (r.attempts || 0) + 1;
        if (acc.facebook && attempts < MAX_ATTEMPTS) {
          await admin.from("seller_social_queue").update({ attempts, error: "takedown_failed" }).eq("id", r.id); out.waiting++;
        } else {
          await done(r.id, "failed", { attempts, error: "takedown_failed" }); out.failed++;
          await alertPostFailed(admin, { sellerId, car, outcome: null, what: "takedown" });
        }
        continue;
      }

      if (!["available", "active"].includes(String(car.status))) { await done(r.id, "skipped", { error: "car_not_live" }); out.skipped++; continue; }
      // A new-model catalogue card is not a car for sale, so it is never posted automatically (a seller can still post one by hand).
      if (car.new_car_model_id && !car.new_car_unit) { await done(r.id, "skipped", { error: "model_card" }); out.skipped++; continue; }

      // TikTok: never automatic. A one-a-day alert tells the seller a car is ready to post by hand.
      if (want.includes("tiktok") && acc.tiktok?.state === "connected" && r.kind === "new") {
        await notifyOnce(admin, sellerId, "social_tiktok_ready", "Kereta sedia untuk TikTok",
          "Kereta baru sudah disiarkan ke Facebook dan Instagram. Buka Listing Saya > ··· > Siar ke media sosial saya untuk TikTok.", car.id);
      }
      if (!auto.length) { await done(r.id, "skipped", { error: dropped.length ? "needs_reconnect" : "no_account" }); out.skipped++; continue; }

      // The words: the car's own facts; a price drop says both prices (both were live).
      const lead = r.kind === "price" && r.old_price ? `Harga diturunkan daripada ${rm(r.old_price)} kepada ${rm(car.selling_price)}.` : "";
      const forCaption = { ...car, description: [lead, car.description || ""].filter(Boolean).join("\n\n") };
      const items: Item[] = auto.map(({ pf, formats }) => ({ platform: pf, formats, text: buildPost(pf, forCaption, carLink(SITE_URL, car, me?.slug, pf), { lang: "ms" }).text }));

      const res = await sendCarPost({ tag: ctx.tag, accounts: async () => acc, listMine: ctx.listMine }, sellerId, car, items, r.kind,
        { feed: s.feed_design, story: s.story_design }); // POST-DESIGN: the seller's saved design (asal if unset)
      const err = String(res.body?.error || "");
      if (res.status === 200) {
        // Zernio says how each network went: a partly failed post is not 'sent'.
        const outcome = postOutcome(res.body.platforms as any[]);
        const postId = String(res.body.post_id || "");
        if (outcome.failed.length) {
          await done(r.id, "failed", { error: outcomeError(outcome), zernio_post_id: postId || null }); out.failed++;
          await alertPostFailed(admin, { sellerId, car, outcome });
        } else {
          await done(r.id, "sent", { zernio_post_id: postId || null }); out.sent++;
        }
        const dead = deadNetworks(res.body.platforms as any[]);
        // Malay, the same as the automatic captions above.
        await addCommentDm(admin, { sellerId, sellerSlug: me?.slug || null, profileId: ctx.profileId, accounts: acc, car, items: items.filter((it) => !dead.includes(it.platform)), postId, lang: "ms" });
        continue;
      }
      // Today's 10 are used, or the car went to that network in the last 24h: wait, try again later
      // (a row older than 2 days gives up).
      if ((err === "daily_limit" || err === "already_posted") && Date.now() - new Date(r.created_at).getTime() < GIVE_UP_MS) { out.waiting++; continue; }
      const attempts = (r.attempts || 0) + 1;
      if (attempts >= MAX_ATTEMPTS || res.status < 500) {
        await done(r.id, "failed", { attempts, error: err || "failed" }); out.failed++;
        await alertPostFailed(admin, { sellerId, car, outcome: null });
      } else {
        await admin.from("seller_social_queue").update({ attempts, error: err }).eq("id", r.id); out.waiting++;
      }
      } catch (e) {
        await broke(r, e);
      }
    }
    } catch (e) {
      // The seller's settings or accounts could not be read: only their own cars count a try.
      for (const r of list) if (!handled.has(r.id)) await broke(r, e);
    }
  }
  return { ...out, comments };
}
