import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";
import { zernio, shape, SITE_URL } from "../_shared/zernio.ts";
import { sendCarPost, PLATFORMS, DAY_LIMIT } from "./publish.ts";
import { brokerSlugFor } from "./dealerCar.ts";
import { sellerContext, sellerAccess } from "./context.ts";
import { runSweep } from "./sweep.ts";
import { runCleanup, endedState } from "./ended.ts";
import { SHOW_DAYS } from "../_shared/apexEnd.js";
import { addCommentDm } from "./comments.ts";
import { inboxThread, inboxSend, inboxMedia, inboxRead } from "./inbox.ts";
import { postStats } from "./stats.ts";
import { dmLog } from "./dmlog.ts";
import { alertPostFailed, postOutcome, deadNetworks } from "../_shared/postFailures.js";
import { connectScopes } from "../_shared/commentDm.js";

// A SELLER'S OWN social accounts (SELLER-SOCIAL step 1, 2026-12-22).
//
// What it is: the server side of Settings > Media sosial and the car's "Siar ke media sosial"
// sheet in Salesman Premium (src/components/autopost/SellerSocialSettings.jsx,
// SellerPostSheet.jsx, called through src/components/autopost/sellerZernioApi.js).
// A seller connects their own Facebook Page, Instagram (business/creator) and TikTok through
// Zernio's hosted sign-in, then posts one of their own cars by hand. Drevo never sees a password:
// the seller logs in on Facebook's / TikTok's own page, Zernio keeps the token, we keep nothing.
//
// How it connects:
//   - Zernio: one PROFILE per seller (externalId = the seller's user id, from the JWT, never from
//     the browser), accounts listed with ?profileId= and re-checked against that profile, so a
//     seller can only ever see, post to or disconnect their own accounts. Drevo's own pages sit on
//     the profile with no externalId and are never touched here (_shared/zernio.ts).
//   - Supabase (service role, read only): profiles (role, slug, plan), car_listings (the car must
//     be the caller's own and live). Nothing is written to the database in step 1.
//   - api/post-photo.js makes the watermarked photos Zernio downloads.
//   - Caption rules: _shared/postCaption.js (the same file the sheet uses).
//
// Who may use it: a seller with Pro paid up (pro_subscriptions) or a superadmin. Zernio bills per
// CONNECTED account, so a seller connects only as many as their plan pays for (context.ts sellerAccess).
//
// Actions (POST body `{action, ...}`):
//   status                          allowed? + this seller's accounts {platform, name, state}
//   connect {platform, return_to, grant}  returns Zernio's hosted sign-in link (authUrl); grant =
//                                   sign in again to add comment, message or statistics permission
//   disconnect {platform}           disconnects that account (Zernio stops billing it)
//   tiktok_options                  the seller's TikTok privacy choices + can it post now
//   publish {listing_id, items[], lang, media?}  post one of the seller's own live cars, now; a Facebook /
//                                   Instagram item may carry formats ["feed","story"] (publish.ts)
//   recent                          this seller's posts of the last 30 days (max 20)
//   check {post_id}                 per-network status + link of one of their posts
//   takedown {post_id}              Facebook only (Zernio cannot remove Instagram / TikTok posts)
//   inbox_thread {social_id}        one Facebook / Instagram lead's conversation (inbox.ts)
//   inbox_send {social_id, way, text, key}  answer it: DM, the comment's one DM, or a public reply
//   inbox_media {social_id, data, key}  a photo or voice note into the DM
//   inbox_read {social_id}          the seller has the chat open: Meta shows the buyer "Seen" (inbox.ts)
//   post_stats                      views, likes and what else each network reports for their posts
//                                   of the last 30 days (stats.ts)
//   dm_log                          did the comment auto DM go: Zernio's send log (dmlog.ts)
//   sweep                           NOT a seller call: the 15-minute cron (migration 20261228a),
//                                   Vault cron key only. Posts queued cars (sweep.ts).
//   cleanup                         NOT a seller call: the daily cron (migration 20270122a), same
//                                   key. Disconnects accounts of ended / deleted sellers (ended.ts).
// A seller whose Apex ended may still call `status` and `disconnect`, and nothing else.
// Files: publish.ts (one post, same rules for hand and queue), context.ts (the seller's Zernio
// profile, accounts, posts), sweep.ts (the queue run), ended.ts (after Apex ends), comments.ts
// (COMMENT-DM: a comment on the
// post gets the car link by DM). Reconnect and failed-post alerts: also zernio-webhook.
// Limits: 10 live posts per seller per 24h; a car goes to a network once per 24h; at most one
// account per network (Facebook Page, Instagram, TikTok), so at most 3 per seller.

const TAKEDOWN = ["facebook"];
// Where the hosted sign-in may send the seller back to: our own pages only (same list as CORS).
const RETURN_PATH = /^\/[A-Za-z0-9/_-]*$/;

function json(data: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "unauthorized" }, 401, origin);

    // The cron run (migration 20261228a): no user, the Vault cron key or the service key. Fails closed.
    const peek = await req.clone().json().catch(() => ({}));
    if (peek?.action === "sweep" || peek?.action === "cleanup") {
      const svc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const token = authHeader.replace(/^Bearer\s+/i, "").trim();
      let cronKey = "";
      try { const { data } = await svc.rpc("get_cron_edge_key"); cronKey = String(data || "").trim(); } catch { /* none */ }
      const accepted = [cronKey, (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim()].filter((k) => k.length > 0);
      if (!token || !accepted.includes(token)) return json({ error: "unauthorized" }, 401, origin);
      return json({ ok: true, ...(await (peek.action === "cleanup" ? runCleanup(svc) : runSweep(svc))) }, 200, origin);
    }
    const anon = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user }, error: authErr } = await anon.auth.getUser(authHeader.replace("Bearer ", ""));
    if (authErr || !user) return json({ error: "unauthorized" }, 401, origin);

    // Read with the service role: a browser can never claim a role or someone else's slug.
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: me } = await admin.from("profiles").select("slug, role, full_name").eq("id", user.id).maybeSingle();
    const access = await sellerAccess(admin, me, user.id);
    const allowed = access.allowed;
    const slug: string | null = me?.slug || null;

    let body: any = {};
    try { body = await req.json(); } catch { /* empty */ }
    const action = String(body.action || "");

    // Apex ended (APEX-END): the seller can still see and disconnect their own accounts.
    const ended = !allowed && me && (action === "status" || action === "disconnect") ? await endedState(admin, user.id) : null;
    // `status` answers politely for everyone, so the app can hide the section and menu item.
    if (action === "status" && !allowed && !ended) return json({ allowed: false }, 200, origin);
    if (!allowed && !ended) return json({ error: "forbidden" }, 403, origin);

    const ctx = await sellerContext(user.id, slug || user.id.slice(0, 8), action === "connect");
    const { profileId, getMine } = ctx;
    const myAccounts = ctx.accounts;
    const listMine = ctx.listMine;

    if (ended && action === "status") {
      const acc = await myAccounts();
      const accounts = PLATFORMS.filter((p) => acc[p]).map((p) => ({ platform: p, name: acc[p].name, state: acc[p].state }));
      // Long after, with nothing left to disconnect, the screen goes away.
      const old = Date.now() - Date.parse(ended.ended_at) > SHOW_DAYS * 86400000;
      return json(!accounts.length && old ? { allowed: false } : { allowed: false, ended, accounts }, 200, origin);
    }

    if (action === "status") {
      const acc = await myAccounts();
      return json({
        allowed: true,
        accounts: PLATFORMS.filter((p) => acc[p]).map((p) => ({ platform: p, name: acc[p].name, state: acc[p].state, dm: acc[p].dm, stats: acc[p].stats })),
        day_limit: DAY_LIMIT,
        pro_until: access.pro_until,
        account_limit: access.accounts,
        dm_log: true, // this deployment answers `dm_log`, so the app may show the button
      }, 200, origin);
    }

    if (action === "connect") {
      const platform = String(body.platform || "");
      if (!PLATFORMS.includes(platform)) return json({ error: "bad_platform" }, 400, origin);
      if (!profileId) return json({ error: "server_error" }, 500, origin);
      // Back to the page the seller came from, on our own site only.
      const base = isAllowedOrigin(origin) && origin && !origin.startsWith("capacitor:") ? origin : SITE_URL;
      const path = RETURN_PATH.test(String(body.return_to || "")) ? String(body.return_to) : "/salesman-premium";
      const back = `${base}${path}?social=${platform}`;
      const acc = await myAccounts();
      const q = new URLSearchParams({ profileId, redirect_url: back });
      // A dropped login is refreshed in place (same account, nothing new to pay for).
      if (acc[platform]) {
        // grant = a connected account signing in again to add a permission (same account, nothing new to pay).
        const grant = body.grant === true;
        if (acc[platform].state === "connected" && !grant) return json({ error: "already_connected", platform }, 409, origin);
        q.set("reconnectAccountId", acc[platform].accountId);
      } else if (Object.keys(acc).length >= access.accounts) {
        // Zernio bills each connected account: a new one only within what the plan pays for.
        return json({ error: "account_limit", limit: access.accounts }, 409, origin);
      }
      // Drevo's name on Zernio's welcome screen before the platform's own sign-in page.
      q.set("welcome", "true");
      q.set("brandName", "Drevo");
      q.set("logoUrl", `${SITE_URL}/drevo-icon-512.png`);
      q.set("primaryColor", "#dc2626");
      // Ask only for what Drevo uses: posting and post statistics (POST-STATS), plus comments and
      // messages on Facebook / Instagram for COMMENT-DM (no ads). If Zernio refuses the narrow ask,
      // fall back to its default and say so in the logs.
      let r = await zernio("GET", `/connect/${platform}?${q.toString()}&scopes=${connectScopes(platform)}`);
      if (r.status === 400) {
        console.error("zernio connect: narrow scopes refused, using default", platform, JSON.stringify(r.data).slice(0, 200));
        r = await zernio("GET", `/connect/${platform}?${q.toString()}`);
      }
      if (r.status === 402) return json({ error: "billing_needed" }, 402, origin);
      if (!r.ok) {
        console.error("zernio connect failed", platform, r.status, JSON.stringify(r.data).slice(0, 300));
        return json({ error: "zernio_failed", status: r.status }, 502, origin);
      }
      const url = String(r.data?.authUrl || "");
      // A previously disconnected account can come back without a sign-in.
      if (!url) return json({ ok: true, reconnected: true }, 200, origin);
      if (!/^https:\/\//.test(url)) return json({ error: "zernio_failed" }, 502, origin);
      return json({ ok: true, auth_url: url }, 200, origin);
    }

    if (action === "disconnect") {
      const platform = String(body.platform || "");
      if (!PLATFORMS.includes(platform)) return json({ error: "bad_platform" }, 400, origin);
      const acc = await myAccounts();
      if (!acc[platform]) return json({ error: "not_connected", platform }, 409, origin);
      const r = await zernio("DELETE", `/accounts/${acc[platform].accountId}`, undefined, 25000, { "Idempotency-Key": crypto.randomUUID() });
      if (!r.ok && r.status !== 404) return json({ error: "zernio_failed", status: r.status }, 502, origin);
      return json({ ok: true }, 200, origin);
    }

    if (action === "tiktok_options") {
      const acc = await myAccounts();
      if (!acc.tiktok || acc.tiktok.state !== "connected") return json({ error: "not_connected", platform: "tiktok" }, 409, origin);
      const info = await zernio("GET", `/accounts/${acc.tiktok.accountId}/tiktok/creator-info?mediaType=photo`);
      if (!info.ok) return json({ error: "tiktok_options_failed", status: info.status }, 502, origin);
      const c = info.data?.postingLimits?.interactionSettings?.allow_comment;
      return json({
        ok: true,
        nickname: String(info.data?.creator?.nickname || acc.tiktok.name).slice(0, 60),
        can_post_more: info.data?.creator?.canPostMore !== false,
        privacy: (info.data?.privacyLevels || []).map((l: any) => ({ value: String(l.value), label: String(l.label || l.value) })),
        comment: { enabled: c?.enabled !== false, default: c?.default === true },
      }, 200, origin);
    }

    if (action === "publish") {
      const items = Array.isArray(body.items) ? body.items : [];
      const { data: car } = await admin.from("car_listings")
        .select("id, slug, status, dealer_id, images, video_url, year, brand, model, selling_price, hide_price")
        .eq("id", String(body.listing_id || "")).maybeSingle();
      // A dealer's car on this broker's page may be posted too (dealerCar.ts).
      if (car) (car as any).broker_slug = await brokerSlugFor(admin, user.id, slug, car);
      // Design: the one picked in the sheet, else the seller's saved one (POST-DESIGN). select("*")
      // so this still works before migration 20261229a adds the two columns.
      const { data: saved } = await admin.from("seller_autopost_settings").select("*").eq("seller_id", user.id).maybeSingle();
      const pick = body.design && typeof body.design === "object" ? body.design : {};
      const design = { feed: String(pick.feed || saved?.feed_design || "asal"), story: String(pick.story || saved?.story_design || "asal") };
      // CAR-VIDEO: media "video" posts the car's uploaded clip instead of the photos (publish.ts).
      const res = await sendCarPost(ctx, user.id, car, items, "manual", design, body.media === "video" ? "video" : "photo");
      if (res.status === 200) {
        const platforms = res.body.platforms as any[];
        const outcome = postOutcome(platforms);
        if (outcome.failed.length) await alertPostFailed(admin, { sellerId: user.id, car, outcome });
        const dead = deadNetworks(platforms);
        // COMMENT-DM: never changes the post's answer (comments.ts swallows its own errors).
        await addCommentDm(admin, {
          sellerId: user.id, sellerSlug: slug, profileId, accounts: await myAccounts().catch(() => ({})),
          car, items: items.filter((it: any) => !dead.includes(it.platform)), postId: String(res.body.post_id || ""), lang: body.lang === "en" ? "en" : "ms",
        });
      }
      return json(res.body, res.status, origin);
    }

    if (action === "inbox_thread" || action === "inbox_send" || action === "inbox_media" || action === "inbox_read") {
      const res = action === "inbox_thread"
        ? await inboxThread(admin, user.id, myAccounts, String(body.social_id || ""))
        : action === "inbox_read"
        ? await inboxRead(admin, user.id, myAccounts, String(body.social_id || ""))
        : await (action === "inbox_send" ? inboxSend : inboxMedia)(admin, user.id, myAccounts, body);
      return json(res.body, res.status, origin);
    }

    if (action === "post_stats") {
      const res = await postStats(ctx);
      return json(res.body, res.status, origin);
    }

    if (action === "dm_log") {
      const res = await dmLog(admin, user.id, profileId);
      return json(res.body, res.status, origin);
    }

    if (action === "recent") {
      return json({ ok: true, posts: await listMine(), day_limit: DAY_LIMIT }, 200, origin);
    }

    if (action === "check") {
      const post = await getMine(String(body.post_id || ""));
      if (!post) return json({ error: "post_not_found" }, 404, origin);
      return json({ ok: true, ...shape(post) }, 200, origin);
    }

    if (action === "takedown") {
      const platform = "facebook";
      const post = await getMine(String(body.post_id || ""));
      if (!post) return json({ error: "post_not_found" }, 404, origin);
      const entry = (post.platforms || []).find((p: any) => p.platform === platform);
      if (!entry || String(entry.status).toLowerCase() !== "published") return json({ error: "not_published", platform }, 409, origin);
      const acc = await myAccounts();
      if (!acc[platform] || !TAKEDOWN.includes(platform)) return json({ error: "not_connected", platform }, 409, origin);
      const r = await zernio("POST", `/posts/${post._id}/unpublish`, { platform, accountId: acc[platform].accountId });
      if (!r.ok) return json({ error: "zernio_failed", status: r.status }, 502, origin);
      return json({ ok: true }, 200, origin);
    }

    return json({ error: "unknown_action" }, 400, origin);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("zernio-seller error", msg);
    if (msg === "zernio_key_missing") return json({ error: "not_configured" }, 500, origin);
    if (msg === "zernio_payment_required") return json({ error: "billing_needed" }, 402, origin);
    return json({ error: "server_error" }, 500, origin);
  }
});
