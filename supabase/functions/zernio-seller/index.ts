import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";
import { validateText, ERROR_TEXT } from "../_shared/postCaption.js";
import {
  zernio, sellerProfile, profileAccounts, postPhotoUrl, ownerTag, shape, row,
  LIVE_STATES, PUBLIC_PHOTO, SITE_URL,
} from "../_shared/zernio.ts";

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
// Who may use it (step 1, before the Pro plan exists): a superadmin, or a user id listed in the
// ZERNIO_SELLER_PILOT_IDS secret (comma-separated). Zernio bills per CONNECTED account, so nobody
// else can connect. Step 3 replaces the list with the paid Pro plan (docs/PRO.md).
//
// Actions (POST body `{action, ...}`):
//   status                          allowed? + this seller's accounts {platform, name, state}
//   connect {platform, return_to}   returns Zernio's hosted sign-in link (authUrl)
//   disconnect {platform}           disconnects that account (Zernio stops billing it)
//   tiktok_options                  the seller's TikTok privacy choices + can it post now
//   publish {listing_id, items[]}   post one of the seller's own live cars, now
//   recent                          this seller's posts of the last 30 days (max 20)
//   check {post_id}                 per-network status + link of one of their posts
//   takedown {post_id}              Facebook only (Zernio cannot remove Instagram / TikTok posts)
// Limits: 10 live posts per seller per 24h; a car goes to a network once per 24h; at most one
// account per network (Facebook Page, Instagram, TikTok), so at most 3 per seller.

const PLATFORMS = ["facebook", "instagram", "tiktok"];
const NO_LINK = ["instagram", "tiktok"];
const NEEDS_PHOTO = ["instagram", "tiktok"];
const TAKEDOWN = ["facebook"];
const MAX_PHOTOS = 8;
const DAY_LIMIT = 10;
const RECENT_DAYS = 30;
const RECENT_MAX = 20;
// Where the hosted sign-in may send the seller back to: our own pages only (same list as CORS).
const RETURN_PATH = /^\/[A-Za-z0-9/_-]*$/;

function json(data: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

// A short state word the app shows: connected, reconnect (login dropped), off.
function accState(a: any) {
  if (a?.needsReconnection === true || a?.isActive === false || String(a?.status || "") === "disconnected") return "reconnect";
  return "connected";
}

serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "unauthorized" }, 401, origin);
    const anon = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user }, error: authErr } = await anon.auth.getUser(authHeader.replace("Bearer ", ""));
    if (authErr || !user) return json({ error: "unauthorized" }, 401, origin);

    // Read with the service role: a browser can never claim a role or someone else's slug.
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: me } = await admin.from("profiles").select("slug, role, full_name").eq("id", user.id).maybeSingle();
    const pilot = (Deno.env.get("ZERNIO_SELLER_PILOT_IDS") || "").split(",").map((s) => s.trim()).filter(Boolean);
    const allowed = !!me && (me.role === "superadmin" || pilot.includes(user.id));
    const slug: string | null = me?.slug || null;

    let body: any = {};
    try { body = await req.json(); } catch { /* empty */ }
    const action = String(body.action || "");

    // `status` answers politely for everyone, so the app can hide the section and menu item.
    if (action === "status" && !allowed) return json({ allowed: false }, 200, origin);
    if (!allowed) return json({ error: "forbidden" }, 403, origin);

    const tag = await ownerTag(user.id, "drevo-seller:");
    const profileId = await sellerProfile(user.id, slug || user.id.slice(0, 8), action === "connect");

    // This seller's accounts, one per network (the first active one wins).
    const myAccounts = async () => {
      const out: Record<string, { accountId: string; name: string; state: string }> = {};
      if (!profileId) return out;
      for (const a of await profileAccounts(profileId)) {
        if (!PLATFORMS.includes(a.platform)) continue;
        const cur = out[a.platform];
        const next = { accountId: String(a._id || a.id), name: String(a.displayName || a.username || a.platform).slice(0, 60), state: accState(a) };
        if (!cur || (cur.state !== "connected" && next.state === "connected")) out[a.platform] = next;
      }
      return out;
    };

    // This seller's posts of the last 30 days, newest first (found by their tag).
    const listMine = async () => {
      if (!profileId) return [];
      const pages = await Promise.all(PLATFORMS.map((pf) =>
        zernio("GET", `/posts?limit=100&platform=${pf}&profileId=${encodeURIComponent(profileId)}&fields=content,platforms,status,tags,scheduledFor,createdAt,metadata`)));
      if (pages.some((p) => !p.ok)) throw new Error("zernio_posts_" + (pages.find((p) => !p.ok)?.status ?? 0));
      const byId = new Map<string, any>();
      for (const p of pages) for (const post of p.data?.posts || []) byId.set(String(post._id), post);
      const since = Date.now() - RECENT_DAYS * 86400000;
      return [...byId.values()]
        .filter((p: any) => Array.isArray(p?.tags) && p.tags.includes(tag) && new Date(p.scheduledFor || p.createdAt || 0).getTime() >= since)
        .map(row)
        .sort((a: any, b: any) => String(b.when).localeCompare(String(a.when)))
        .slice(0, RECENT_MAX);
    };
    const getMine = async (id: string) => {
      if (!/^[a-f0-9]{24}$/i.test(id)) return null;
      const r = await zernio("GET", `/posts/${id}`);
      const post = r.data?.post;
      if (!r.ok || !post || !Array.isArray(post.tags) || !post.tags.includes(tag)) return null;
      if (Date.now() - new Date(post.scheduledFor || post.createdAt || 0).getTime() > RECENT_DAYS * 86400000) return null;
      return post;
    };

    if (action === "status") {
      const acc = await myAccounts();
      return json({
        allowed: true,
        accounts: PLATFORMS.filter((p) => acc[p]).map((p) => ({ platform: p, name: acc[p].name, state: acc[p].state })),
        day_limit: DAY_LIMIT,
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
        if (acc[platform].state === "connected") return json({ error: "already_connected", platform }, 409, origin);
        q.set("reconnectAccountId", acc[platform].accountId);
      }
      // Drevo's name on Zernio's welcome screen before the platform's own sign-in page.
      q.set("welcome", "true");
      q.set("brandName", "Drevo");
      q.set("logoUrl", `${SITE_URL}/drevo-icon-512.png`);
      q.set("primaryColor", "#dc2626");
      // Ask for posting only (no messages, ads or insights). If Zernio refuses the narrow ask for
      // this network, fall back to its default and say so in the logs.
      let r = await zernio("GET", `/connect/${platform}?${q.toString()}&scopes=posting`);
      if (r.status === 400) {
        console.error("zernio connect: posting-only refused, using default", platform, JSON.stringify(r.data).slice(0, 200));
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
      if (!items.length || items.length > PLATFORMS.length) return json({ error: "bad_items" }, 400, origin);
      const seen = new Set<string>();
      for (const it of items) {
        if (!PLATFORMS.includes(it?.platform) || seen.has(it.platform)) return json({ error: "bad_platform" }, 400, origin);
        seen.add(it.platform);
        const v = validateText(it.platform, it.text, it.platform === "tiktok" ? { title: it.title } : {});
        if (!v.ok) return json({ error: "text_rejected", platform: it.platform, errors: v.errors, message: v.errors.map((e: string) => (ERROR_TEXT as any)[e] || e).join(" ") }, 422, origin);
      }

      // The car must be the caller's OWN and live right now. Never trust the client's copy.
      const { data: car } = await admin.from("car_listings")
        .select("id, slug, status, dealer_id, images, new_car_model_id")
        .eq("id", String(body.listing_id || "")).maybeSingle();
      if (!car || car.dealer_id !== user.id) return json({ error: "car_not_found" }, 404, origin);
      if (car.status !== "available") return json({ error: "car_not_live" }, 409, origin);

      const picked = (Array.isArray(car.images) ? car.images : [])
        .map((u: unknown, i: number) => ({ u, i }))
        .filter((x: any) => typeof x.u === "string" && PUBLIC_PHOTO.test(x.u))
        .slice(0, MAX_PHOTOS);
      const photos = picked.map((x: any, n: number) => postPhotoUrl(car.slug, x.i, x.u, n === 0));
      if (photos.length) {
        let good = false;
        try {
          const probe = await fetch(photos[0], { signal: AbortSignal.timeout(20000) });
          good = probe.ok && (probe.headers.get("content-type") || "").includes("image/jpeg");
          await probe.body?.cancel();
        } catch { /* fall through */ }
        if (!good) return json({ error: "photo_failed" }, 502, origin);
      }

      const acc = await myAccounts();
      for (const it of items) {
        if (!acc[it.platform]) return json({ error: "not_connected", platform: it.platform }, 409, origin);
        if (acc[it.platform].state !== "connected") return json({ error: "needs_reconnect", platform: it.platform }, 409, origin);
        if (NEEDS_PHOTO.includes(it.platform) && !photos.length) return json({ error: "needs_photo", platform: it.platform }, 409, origin);
      }

      // TikTok: the seller must choose privacy and comments and confirm consent for EVERY post
      // (TikTok's rule). Their account's own options decide what is allowed; checked here.
      const tt = items.find((it: any) => it.platform === "tiktok");
      let tiktokSettings: Record<string, unknown> | undefined;
      if (tt) {
        const info = await zernio("GET", `/accounts/${acc.tiktok.accountId}/tiktok/creator-info?mediaType=photo`);
        if (!info.ok) return json({ error: "tiktok_options_failed", status: info.status }, 502, origin);
        const levels: string[] = (info.data?.privacyLevels || []).map((l: any) => l.value);
        if (info.data?.creator?.canPostMore === false) return json({ error: "tiktok_cannot_post" }, 409, origin);
        if (tt.consent !== true) return json({ error: "tiktok_consent" }, 422, origin);
        if (!levels.includes(String(tt.privacy))) return json({ error: "tiktok_privacy" }, 422, origin);
        tiktokSettings = {
          mediaType: "photo",
          description: String(tt.text),
          privacyLevel: String(tt.privacy),
          allowComment: tt.allow_comment === true,
          commercialContentType: "none",
          autoAddMusic: true,
          photoCoverIndex: 0,
          contentPreviewConfirmed: true,
          expressConsentGiven: true,
        };
      }

      // Facebook must carry THIS car's link; no link anywhere may leave drevo.my.
      for (const it of items) {
        if (!NO_LINK.includes(it.platform) && !String(it.text).includes(`${SITE_URL}/showroom/${encodeURIComponent(car.slug)}`)) {
          return json({ error: "link_missing", platform: it.platform }, 422, origin);
        }
        const urls = (String(it.text) + " " + String(it.title || "")).match(/https?:\/\/\S+/g) || [];
        if (urls.some((u) => !u.startsWith(SITE_URL + "/"))) return json({ error: "foreign_link", platform: it.platform }, 422, origin);
      }

      const mine = await listMine();
      const dayAgo = Date.now() - 86400000;
      const recentLive = mine.filter((p: any) => p.status !== "draft" && new Date(p.when).getTime() >= dayAgo);
      if (recentLive.length >= DAY_LIMIT) return json({ error: "daily_limit", limit: DAY_LIMIT }, 429, origin);
      for (const it of items) {
        const dup = recentLive.find((p: any) => p.slug === car.slug && p.platforms.some((x: any) => x.platform === it.platform && LIVE_STATES.includes(String(x.status).toLowerCase())));
        if (dup) return json({ error: "already_posted", platform: it.platform }, 409, origin);
      }

      const lead = items.find((it: any) => it.platform !== "tiktok") || items[0];
      const payload: Record<string, unknown> = {
        content: lead.platform === "tiktok" ? lead.title : lead.text,
        timezone: "Asia/Kuala_Lumpur",
        tags: [tag],
        metadata: { slug: car.slug, by: "seller" },
        platforms: items.map((it: any) => ({ platform: it.platform, accountId: acc[it.platform].accountId, customContent: it.platform === "tiktok" ? String(it.title) : it.text })),
        ...(tiktokSettings ? { tiktokSettings } : {}),
        mediaItems: photos.map((url: string) => ({ type: "image", url })),
        publishNow: true,
      };
      // Zernio can hold this call open past 25s; a timeout does not mean "not posted", so look it up.
      let r: { ok: boolean; status: number; data: any };
      try {
        r = await zernio("POST", "/posts", payload, 70000);
      } catch (e) {
        const name = e instanceof Error ? e.name : "";
        if (name !== "TimeoutError" && name !== "AbortError") throw e;
        const found = (await listMine()).find((p: any) => p.slug === car.slug && new Date(p.when).getTime() >= Date.now() - 5 * 60000);
        if (!found) return json({ error: "publish_unconfirmed" }, 504, origin);
        return json({ ok: true, post_id: found.post_id, status: found.status, platforms: found.platforms }, 200, origin);
      }
      if (!r.ok) {
        console.error("zernio seller publish failed", r.status, JSON.stringify(r.data).slice(0, 300));
        return json({ error: "zernio_failed", status: r.status, message: String(r.data?.error || r.data?.message || "").slice(0, 200) }, 502, origin);
      }
      return json({ ok: true, ...shape(r.data?.post) }, 200, origin);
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
