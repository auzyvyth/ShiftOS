// One seller post, from checks to Zernio (SELLER-SOCIAL). Used by BOTH paths of `zernio-seller`:
//   - index.ts  action "publish": the seller pressed Siar in SellerPostSheet.jsx.
//   - sweep.ts  the 15-minute cron: a queued car from seller_social_queue (step 2).
// So a post made by hand and a post made by the queue pass exactly the same rules:
// the seller's own live car (or a dealer car on their broker page), the caption check (_shared/postCaption.js), watermarked photos
// (api/post-photo.js), the seller's own connected accounts only, 10 posts a day, a car once per
// network per 24h, TikTok's privacy + consent, no link that leaves drevo.my.
//
// Feed post, Story or both (owner, 2026-12-22: "keep both an option"): a Facebook or Instagram item
// carries `formats` ["feed"], ["story"] or ["feed","story"] (default ["feed"]). A Story is the SAME
// account listed a second time in `platforms`, with contentType "story" and its own single photo:
// the tall cover from api/_cards/post.js (?story=1&lang=ms), because a Story shows no caption and
// Zernio cannot add a link sticker. A Story-only item needs no text. TikTok has no Story.
//
// Video (CAR-VIDEO, 2026-12-25): with media "video" the post carries the car's uploaded clip
// (car_listings.video_url, a shrunk MP4 in Cloudflare R2, see _shared/carVideo.js) instead of the
// photos. Only a clip under our own bucket (CAR_VIDEO_PUBLIC_BASE secret) is sent. No design, no
// watermark (TikTok bans logos and price text on video anyway). Instagram turns a single video into
// a Reel; Facebook gets a normal video post; a Story carries the same clip (we keep 60 s at most).
// Only the hand-made post (index.ts "publish") sends video; the 15-minute queue still sends photos.
import { validateText, ERROR_TEXT } from "../_shared/postCaption.js";
import { zernio, postPhotoUrl, shape, LIVE_STATES, PUBLIC_PHOTO, SITE_URL } from "../_shared/zernio.ts";
import { isDirectVideoUrl } from "../_shared/carVideo.js";

export const PLATFORMS = ["facebook", "instagram", "tiktok"];
export const DAY_LIMIT = 10;
const NO_LINK = ["instagram", "tiktok"];
const NEEDS_PHOTO = ["instagram", "tiktok"];
const MAX_PHOTOS = 8;       // original look ("asal"): one photo per slide
const MAX_DESIGN_PHOTOS = 20; // a design: cover + 2 photos a slide = 11 slides at most (Instagram takes 20)

// The seller's saved post design (POST-DESIGN, seller_autopost_settings.feed_design / story_design).
// White designs: api/_cards/designs.js. Poster styles: api/_cards/poster.js (the app's own posters).
// Showroom is 4:5 so it can lead a feed post; Story and Card are 9:16 so they are Story only.
export const WHITE_DESIGNS = ["galeri", "spesifikasi", "harga", "pameran", "pandu"];
export const FEED_DESIGNS = ["asal", ...WHITE_DESIGNS, "showroom"];
export const STORY_DESIGNS = ["asal", ...WHITE_DESIGNS, "story", "card"];
export type Design = { feed?: string; story?: string };

// The feed slides and the Story photo for one car, as post-photo URLs.
//   asal      : every photo its own slide, the first with the details (unchanged).
//   white     : slide 1 = cover with 1 photo, then 2 photos a slide until every photo is used.
//   showroom  : slide 1 = the Showroom poster, then the other photos one a slide.
export function slidesFor(car: any, picked: { u: string; i: number }[], design: Design = {}) {
  const feed = FEED_DESIGNS.includes(String(design.feed)) ? String(design.feed) : "asal";
  const story = STORY_DESIGNS.includes(String(design.story)) ? String(design.story) : "asal";
  const ver = `${car.selling_price ?? ""}|${car.hide_price ? 1 : 0}`;
  const base = { lang: "ms", ver, s: car.broker_slug || undefined };
  let photos: string[] = [];
  if (feed === "asal") {
    photos = picked.slice(0, MAX_PHOTOS).map((x, n) => postPhotoUrl(car.slug, x.i, x.u, n === 0, base));
  } else if (feed === "showroom") {
    const rest = picked.slice(1, 10);
    photos = picked.length ? [postPhotoUrl(car.slug, picked[0].i, picked[0].u, true, { ...base, d: "showroom" }), ...rest.map((x) => postPhotoUrl(car.slug, x.i, x.u, false, base))] : [];
  } else {
    const use = picked.slice(0, MAX_DESIGN_PHOTOS);
    const n = use.length ? 1 + Math.ceil((use.length - 1) / 2) : 0;
    if (use.length) photos.push(postPhotoUrl(car.slug, use[0].i, use[0].u, true, { ...base, d: feed }));
    for (let a = 1, k = 2; a < use.length; a += 2, k++) {
      const b = use[a + 1];
      photos.push(postPhotoUrl(car.slug, use[a].i, use[a].u + (b?.u || ""), false, { ...base, d: feed, two: true, ...(b ? { j: b.i } : { j: use[a].i }), k, n }));
    }
  }
  let storyPhoto: string | null = null;
  if (picked.length) {
    const [a, b] = picked;
    if (story === "asal") storyPhoto = postPhotoUrl(car.slug, a.i, a.u, true, { ...base, story: true });
    else if (story === "story" || story === "card") storyPhoto = postPhotoUrl(car.slug, a.i, a.u, true, { ...base, d: story });
    else storyPhoto = postPhotoUrl(car.slug, a.i, a.u + (b?.u || ""), true, { ...base, d: story, story: true, j: (b || a).i });
  }
  return { photos, storyPhoto, feed, story };
}

export type Acc = Record<string, { accountId: string; name: string; state: string; dm?: boolean | null; stats?: boolean | null }>;
export type Ctx = {
  tag: string;
  accounts: () => Promise<Acc>;
  listMine: () => Promise<any[]>;
};
export type Format = "feed" | "story";
export type Media = "photo" | "video";

// The car's own uploaded clip, only when it lives in our bucket. Anything else is refused, so a
// seller cannot make Zernio fetch an address of their choosing.
export function ownVideoUrl(car: any): string | null {
  const base = (Deno.env.get("CAR_VIDEO_PUBLIC_BASE") || "").replace(/\/+$/, "");
  const url = String(car?.video_url || "");
  if (!base || !isDirectVideoUrl(url) || !url.startsWith(base + "/")) return null;
  return url;
}
export type Item = { platform: string; text: string; title?: string; privacy?: string; allow_comment?: boolean; consent?: boolean; formats?: Format[] };
const STORY_OK = ["facebook", "instagram"];

// The formats of one item, checked: TikTok and anything unknown is feed only.
export function formatsOf(it: Item): Format[] {
  const raw = Array.isArray(it?.formats) && it.formats.length ? it.formats : ["feed"];
  const out = (["feed", "story"] as Format[]).filter((f) => raw.includes(f));
  if (!STORY_OK.includes(it?.platform)) return out.includes("feed") ? ["feed"] : [];
  return out;
}
// Our own catalogue pictures: some new-model cards only have these. api/_cards/post.js accepts the same.
const CATALOGUE_PHOTO = /^https:\/\/drevo\.my\/new-cars\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/;
type Out = { status: number; body: Record<string, unknown> };

// `car` = a car_listings row read with the service role: id, slug, status, dealer_id, images.
// `kind` goes into the post's metadata (new / price / offer / manual), for the sold takedown.
export async function sendCarPost(ctx: Ctx, sellerId: string, car: any, items: Item[], kind = "manual", design: Design = {}, media: Media = "photo"): Promise<Out> {
  if (!items.length || items.length > PLATFORMS.length) return { status: 400, body: { error: "bad_items" } };
  const seen = new Set<string>();
  for (const it of items) {
    if (!PLATFORMS.includes(it?.platform) || seen.has(it.platform)) return { status: 400, body: { error: "bad_platform" } };
    seen.add(it.platform);
    const fm = formatsOf(it);
    if (!fm.length) return { status: 400, body: { error: "bad_format", platform: it.platform } };
    if (!fm.includes("feed")) continue; // a Story carries no text
    const v = validateText(it.platform, it.text, it.platform === "tiktok" ? { title: it.title } : {});
    if (!v.ok) return { status: 422, body: { error: "text_rejected", platform: it.platform, errors: v.errors, message: v.errors.map((e: string) => (ERROR_TEXT as any)[e] || e).join(" ") } };
  }

  // broker_slug is set by index.ts only after the database allowed this dealer car (dealerCar.ts).
  if (!car || (car.dealer_id !== sellerId && !car.broker_slug)) return { status: 404, body: { error: "car_not_found" } };
  if (!["available", "active"].includes(String(car.status))) return { status: 409, body: { error: "car_not_live" } };

  // Video: the clip replaces every photo, cover and Story picture.
  const video = media === "video" ? ownVideoUrl(car) : null;
  if (media === "video" && !video) return { status: 409, body: { error: "video_missing" } };

  const picked = (Array.isArray(car.images) ? car.images : [])
    .map((u: unknown, i: number) => ({ u, i }))
    .filter((x: any) => typeof x.u === "string" && (PUBLIC_PHOTO.test(x.u) || CATALOGUE_PHOTO.test(x.u)))
    .slice(0, MAX_DESIGN_PHOTOS);
  const wantsStory = items.some((it) => formatsOf(it).includes("story"));
  const built = video ? { photos: [] as string[], storyPhoto: null as string | null, feed: "asal", story: "asal" } : slidesFor(car, picked, design);
  const photos = built.photos;
  const storyPhoto = wantsStory ? built.storyPhoto : null;
  if (video) {
    // The clip must be there and be a video before Zernio is asked to fetch it.
    let good = false;
    try {
      const probe = await fetch(video, { headers: { Range: "bytes=0-1023" }, signal: AbortSignal.timeout(20000) });
      good = (probe.ok || probe.status === 206) && (probe.headers.get("content-type") || "").startsWith("video/");
      await probe.body?.cancel();
    } catch { /* fall through */ }
    if (!good) return { status: 502, body: { error: "video_failed" } };
  }
  // Every photo post is watermarked: if the cover (or the first 2-photo slide, or the Story) will not
  // render, nothing is sent. Zernio downloads the rest the same way.
  for (const url of [photos[0], built.feed !== "asal" ? photos[1] : null, storyPhoto].filter(Boolean) as string[]) {
    let good = false;
    try {
      const probe = await fetch(url, { signal: AbortSignal.timeout(20000) });
      good = probe.ok && (probe.headers.get("content-type") || "").includes("image/jpeg");
      await probe.body?.cancel();
    } catch { /* fall through */ }
    if (!good) return { status: 502, body: { error: "photo_failed" } };
  }

  const acc = await ctx.accounts();
  for (const it of items) {
    if (!acc[it.platform]) return { status: 409, body: { error: "not_connected", platform: it.platform } };
    if (acc[it.platform].state !== "connected") return { status: 409, body: { error: "needs_reconnect", platform: it.platform } };
    if (!video && (NEEDS_PHOTO.includes(it.platform) || formatsOf(it).includes("story")) && !photos.length) return { status: 409, body: { error: "needs_photo", platform: it.platform } };
  }

  // TikTok: privacy, comments and consent chosen by the seller for EVERY post (TikTok's rule).
  const tt = items.find((it) => it.platform === "tiktok");
  let tiktokSettings: Record<string, unknown> | undefined;
  if (tt) {
    const info = await zernio("GET", `/accounts/${acc.tiktok.accountId}/tiktok/creator-info?mediaType=${video ? "video" : "photo"}`);
    if (!info.ok) return { status: 502, body: { error: "tiktok_options_failed", status: info.status } };
    const levels: string[] = (info.data?.privacyLevels || []).map((l: any) => l.value);
    if (info.data?.creator?.canPostMore === false) return { status: 409, body: { error: "tiktok_cannot_post" } };
    if (tt.consent !== true) return { status: 422, body: { error: "tiktok_consent" } };
    if (!levels.includes(String(tt.privacy))) return { status: 422, body: { error: "tiktok_privacy" } };
    tiktokSettings = video
      ? {
        // A TikTok video has one caption (the post's text, below); duets and stitches stay off.
        mediaType: "video", privacyLevel: String(tt.privacy), allowComment: tt.allow_comment === true,
        allowDuet: false, allowStitch: false, commercialContentType: "none", videoCoverTimestampMs: 1000,
        contentPreviewConfirmed: true, expressConsentGiven: true,
      }
      : {
        mediaType: "photo", description: String(tt.text), privacyLevel: String(tt.privacy),
        allowComment: tt.allow_comment === true, commercialContentType: "none", autoAddMusic: true,
        photoCoverIndex: 0, contentPreviewConfirmed: true, expressConsentGiven: true,
      };
  }

  for (const it of items) {
    if (!formatsOf(it).includes("feed")) continue;
    if (!NO_LINK.includes(it.platform) && !String(it.text).includes(`${SITE_URL}/showroom/${encodeURIComponent(car.slug)}`)) {
      return { status: 422, body: { error: "link_missing", platform: it.platform } };
    }
    const urls = (String(it.text) + " " + String(it.title || "")).match(/https?:\/\/\S+/g) || [];
    if (urls.some((u) => !u.startsWith(SITE_URL + "/"))) return { status: 422, body: { error: "foreign_link", platform: it.platform } };
  }

  const mine = await ctx.listMine();
  const dayAgo = Date.now() - 86400000;
  const recentLive = mine.filter((p: any) => p.status !== "draft" && new Date(p.when).getTime() >= dayAgo);
  if (recentLive.length >= DAY_LIMIT) return { status: 429, body: { error: "daily_limit", limit: DAY_LIMIT } };
  for (const it of items) {
    const dup = recentLive.find((p: any) => p.slug === car.slug && p.platforms.some((x: any) => x.platform === it.platform && LIVE_STATES.includes(String(x.status).toLowerCase())));
    if (dup) return { status: 409, body: { error: "already_posted", platform: it.platform } };
  }

  // One Zernio entry per feed post, plus one per Story (same account, contentType "story").
  const entries: Record<string, unknown>[] = [];
  for (const it of items) {
    const fm = formatsOf(it);
    const accountId = acc[it.platform].accountId;
    if (fm.includes("feed")) entries.push({ platform: it.platform, accountId, customContent: it.platform === "tiktok" && !video ? String(it.title) : it.text });
    const storyMedia = video ? { type: "video", url: video } : storyPhoto ? { type: "image", url: storyPhoto } : null;
    if (fm.includes("story") && storyMedia) {
      entries.push({
        platform: it.platform, accountId,
        customMedia: [storyMedia],
        // v1 reads platformSpecificData; platformOptions is the v2 name, sent too in case.
        platformSpecificData: { contentType: "story" },
        platformOptions: { contentType: "story" },
      });
    }
  }
  const feedItems = items.filter((it) => formatsOf(it).includes("feed"));
  const lead = feedItems.find((it) => it.platform !== "tiktok") || feedItems[0];
  // A Story-only post still needs a `content` for Zernio; a Story never shows it.
  const plain = [car.year, car.brand, car.model].filter(Boolean).join(" ") || String(car.slug);
  const payload: Record<string, unknown> = {
    content: !lead ? plain : lead.platform === "tiktok" && !video ? lead.title : lead.text,
    timezone: "Asia/Kuala_Lumpur",
    tags: [ctx.tag],
    metadata: { slug: car.slug, by: "seller", kind, ...(video ? { media: "video" } : {}) },
    platforms: entries,
    ...(tiktokSettings ? { tiktokSettings } : {}),
    mediaItems: video ? [{ type: "video", url: video }] : photos.map((url: string) => ({ type: "image", url })),
    publishNow: true,
  };
  // Zernio can hold this open past 25s; a timeout does not mean "not posted", so look it up.
  let r: { ok: boolean; status: number; data: any };
  try {
    r = await zernio("POST", "/posts", payload, 70000);
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    if (name !== "TimeoutError" && name !== "AbortError") throw e;
    const found = (await ctx.listMine()).find((p: any) => p.slug === car.slug && new Date(p.when).getTime() >= Date.now() - 5 * 60000);
    if (!found) return { status: 504, body: { error: "publish_unconfirmed" } };
    return { status: 200, body: { ok: true, post_id: found.post_id, status: found.status, platforms: found.platforms } };
  }
  if (!r.ok) {
    console.error("zernio seller publish failed", r.status, JSON.stringify(r.data).slice(0, 300));
    return { status: 502, body: { error: "zernio_failed", status: r.status, message: String(r.data?.error || r.data?.message || "").slice(0, 200) } };
  }
  return { status: 200, body: { ok: true, ...shape(r.data?.post) } };
}
