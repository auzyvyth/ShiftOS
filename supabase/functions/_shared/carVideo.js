// Car video rules shared by the app and the edge functions (CAR-VIDEO, 2026-12-25).
//
// A car's walkthrough video lives in car_listings.video_url (no new column). It holds EITHER
//   - a YouTube / TikTok / Instagram link the seller pasted (shown as an embed, src/utils/videoEmbed.js), or
//   - the address of a video the seller uploaded from their phone: one shrunk MP4 in Cloudflare R2.
// isDirectVideoUrl() tells the two apart. The second kind plays in a <video> and can be posted to
// Facebook / Instagram / TikTok through Zernio (zernio-seller/publish.ts, media "video").
//
// Read by: src/components/carVideo/*, src/components/CarForm.jsx, src/pages/CarDetailPage.jsx,
// src/components/autopost/SellerPostSheet.jsx, supabase/functions/car-video-upload,
// supabase/functions/zernio-seller/publish.ts. Tested by tests/r2Presign.test.mjs.

// What we keep: every network takes a vertical MP4 of 3 to 60 s (Stories stop at 60 s).
export const VIDEO_MIN_S = 3;
export const VIDEO_MAX_S = 60;
// The shrunk file: about 20 MB for 60 s. A link is signed for this many bytes at most.
export const VIDEO_MAX_BYTES = 60 * 1024 * 1024;
export const VIDEO_TYPES = ["video/mp4", "video/quicktime"];

export function isDirectVideoUrl(url) {
  if (typeof url !== "string" || !url) return false;
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== "https:") return false;
  return /\.(mp4|mov|m4v)$/i.test(u.pathname);
}

// Where one upload goes in the bucket: cars/<seller id>/<yyyymm>/<time>-<random>.mp4
export function videoKey(userId, date = new Date(), rand = "") {
  const ym = date.toISOString().slice(0, 7).replace("-", "");
  const r = String(rand || Math.random().toString(36).slice(2, 10)).replace(/[^a-z0-9]/gi, "").slice(0, 12);
  return `cars/${userId}/${ym}/${date.getTime().toString(36)}-${r}.mp4`;
}
