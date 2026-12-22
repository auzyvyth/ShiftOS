// The 15-minute posting run (SELLER-SOCIAL step 2). Called by the pg_cron job
// 'seller-social-sweep' (migration 20261228a) as POST {action:"sweep"} with the Vault cron key;
// index.ts checks that key before it calls runSweep().
//
// It reads public.seller_social_queue (rows written by trg_seller_social_queue on car_listings and
// by queue_weekly_offer_posts()), and for each row:
//   new / price / offer  -> posts the car to the seller's own connected Facebook Page + Instagram
//                           through the SAME sendCarPost() a manual post uses (publish.ts).
//                           TikTok is never automatic: the seller gets a "ready for TikTok" alert
//                           and posts it by hand (TikTok needs approval on every post).
//   sold                 -> takes the car's Facebook posts down (Zernio cannot remove Instagram or
//                           TikTok posts; their link lands on the car page, which says Sold).
// A dropped login skips the row and sends ONE "Sambung semula" alert a day (salesman_notifications,
// whose trigger also sends the push). Writes only through the service role.
import { buildPost, carLink } from "../_shared/postCaption.js";
import { SITE_URL, zernio } from "../_shared/zernio.ts";
import { sendCarPost, type Item } from "./publish.ts";
import { sellerContext, sellerAllowed } from "./context.ts";

const BATCH = 25;
const MAX_ATTEMPTS = 3;
const AUTO = ["facebook", "instagram"];
const CAR_COLS = "id, slug, status, dealer_id, images, year, brand, model, variant, mileage, selling_price, hide_price, state, city, transmission, fuel_type, description, condition, new_car_model_id";

const rm = (n: unknown) => "RM" + Math.round(Number(n) || 0).toLocaleString("en-US");

// Once a day per seller per alert type (the push goes out with each row).
async function notifyOnce(admin: any, sellerId: string, type: string, title: string, body: string, refId: string | null = null) {
  const since = new Date(Date.now() - 86400000).toISOString();
  const { data } = await admin.from("salesman_notifications").select("id").eq("salesman_id", sellerId).eq("type", type).gte("created_at", since).limit(1);
  if (data && data.length) return;
  await admin.from("salesman_notifications").insert({ salesman_id: sellerId, type, title, body, ref_id: refId });
}

function activePromo(site: any, model: string) {
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); // MYT
  const list = Array.isArray(site?.promos) ? site.promos : [];
  return list.find((p: any) => String(p?.model || "").toLowerCase() === String(model || "").toLowerCase() && String(p?.until || "") >= today) || null;
}

export async function runSweep(admin: any) {
  const { data: rows, error } = await admin.from("seller_social_queue")
    .select("id, seller_id, listing_id, kind, ref, old_price, attempts, created_at")
    .eq("status", "queued").order("created_at", { ascending: true }).limit(BATCH);
  if (error) throw new Error("queue_read_" + error.code);
  const done = async (id: string, status: string, patch: Record<string, unknown> = {}) =>
    admin.from("seller_social_queue").update({ status, done_at: new Date().toISOString(), ...patch }).eq("id", id);
  const out = { seen: rows?.length || 0, sent: 0, skipped: 0, failed: 0, waiting: 0 };

  const bySeller = new Map<string, any[]>();
  for (const r of rows || []) bySeller.set(r.seller_id, [...(bySeller.get(r.seller_id) || []), r]);

  for (const [sellerId, list] of bySeller) {
    const { data: me } = await admin.from("profiles").select("slug, role, page_site").eq("id", sellerId).maybeSingle();
    const { data: s } = await admin.from("seller_autopost_settings").select("*").eq("seller_id", sellerId).maybeSingle();
    if (!sellerAllowed(me, sellerId) || !s?.enabled) {
      for (const r of list) { await done(r.id, "skipped", { error: !s?.enabled ? "autopost_off" : "not_allowed" }); out.skipped++; }
      continue;
    }
    const ctx = await sellerContext(sellerId, me?.slug || sellerId.slice(0, 8), false);
    const acc = await ctx.accounts();
    const want: string[] = Array.isArray(s.platforms) ? s.platforms : [];
    const dropped = want.filter((pf) => acc[pf] && acc[pf].state !== "connected");
    if (dropped.length) {
      await notifyOnce(admin, sellerId, "social_reconnect", "Sambung semula media sosial",
        "Log masuk akaun media sosial telah terputus. Buka Tetapan > Media sosial dan ketik Sambung semula.");
    }
    const auto = want.filter((pf) => AUTO.includes(pf) && acc[pf]?.state === "connected");

    for (const r of list) {
      const { data: car } = await admin.from("car_listings").select(CAR_COLS).eq("id", r.listing_id).maybeSingle();
      if (!car || car.dealer_id !== sellerId) { await done(r.id, "skipped", { error: "car_not_found" }); out.skipped++; continue; }

      if (r.kind === "sold") {
        // Take every live Facebook post of this car down.
        let taken = 0;
        if (acc.facebook) {
          for (const p of await ctx.listMine()) {
            if (p.slug !== car.slug) continue;
            if (!p.platforms.some((x: any) => x.platform === "facebook" && String(x.status).toLowerCase() === "published")) continue;
            const u = await zernio("POST", `/posts/${p.post_id}/unpublish`, { platform: "facebook", accountId: acc.facebook.accountId });
            if (u.ok) taken++;
          }
        }
        await done(r.id, taken ? "sent" : "skipped", taken ? {} : { error: "nothing_to_take_down" });
        if (taken) out.sent++; else out.skipped++;
        continue;
      }

      if (!["available", "active"].includes(String(car.status))) { await done(r.id, "skipped", { error: "car_not_live" }); out.skipped++; continue; }

      // TikTok: never automatic. A one-a-day alert tells the seller a car is ready to post by hand.
      if (want.includes("tiktok") && acc.tiktok?.state === "connected" && r.kind === "new") {
        await notifyOnce(admin, sellerId, "social_tiktok_ready", "Kereta sedia untuk TikTok",
          "Kereta baru sudah disiarkan ke Facebook dan Instagram. Buka Listing Saya > ··· > Siar ke media sosial saya untuk TikTok.", car.id);
      }
      if (!auto.length) { await done(r.id, "skipped", { error: dropped.length ? "needs_reconnect" : "no_account" }); out.skipped++; continue; }

      // The words: the car's own facts; a price drop says both prices (both were live); an offer
      // post leads with the seller's own offer text.
      let lead = "";
      if (r.kind === "price" && r.old_price) lead = `Harga diturunkan daripada ${rm(r.old_price)} kepada ${rm(car.selling_price)}.`;
      if (r.kind === "offer") {
        const promo = activePromo(me?.page_site, car.model);
        if (!promo) { await done(r.id, "skipped", { error: "offer_ended" }); out.skipped++; continue; }
        lead = `Tawaran: ${String(promo.text || "").slice(0, 300)}`;
      }
      const forCaption = { ...car, description: [lead, car.description || ""].filter(Boolean).join("\n\n") };
      const items: Item[] = auto.map((pf) => ({ platform: pf, text: buildPost(pf, forCaption, carLink(SITE_URL, car, me?.slug, pf), { lang: "ms" }).text }));

      const res = await sendCarPost({ tag: ctx.tag, accounts: async () => acc, listMine: ctx.listMine }, sellerId, car, items, r.kind);
      const err = String(res.body?.error || "");
      if (res.status === 200) { await done(r.id, "sent", { zernio_post_id: String(res.body.post_id || "") || null }); out.sent++; continue; }
      // Today's 10 are used, or the car went to that network in the last 24h: wait, try again later
      // (a row older than 2 days gives up).
      if ((err === "daily_limit" || err === "already_posted") && Date.now() - new Date(r.created_at).getTime() < 2 * 86400000) { out.waiting++; continue; }
      const attempts = (r.attempts || 0) + 1;
      if (attempts >= MAX_ATTEMPTS || res.status < 500) {
        await done(r.id, "failed", { attempts, error: err || "failed" }); out.failed++;
        if (err === "zernio_failed" || err === "photo_failed") {
          await notifyOnce(admin, sellerId, "social_post_failed", "Siaran automatik gagal",
            "Satu kereta tidak dapat disiarkan ke media sosial. Buka Tetapan > Media sosial untuk menyemak sambungan.", car.id);
        }
      } else {
        await admin.from("seller_social_queue").update({ attempts, error: err }).eq("id", r.id); out.waiting++;
      }
    }
  }
  return out;
}
