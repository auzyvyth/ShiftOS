// Branded car photos on the car page (PHOTO-MARK, owner 2026-12-09).
// Buyers see a car's photos with the DEALER'S logo top left (10% of the photo's
// width) and a faint Drevo wordmark dead centre. The stored original stays
// clean: the seller's own panel, Studio, posters and cut-outs keep using it.
//
// Pictures are drawn by api/_cards/mark.js (served at /api/photo-mark, a rewrite
// in vercel.json). The URL carries the car's slug + the photo's number, never an
// image address, so the endpoint cannot be used to fetch anything else.
//
// ONE rule, shared by the car page (CarDetailPage.jsx) and the crawler page
// (api/og.js, the WhatsApp / Facebook preview): change it here, both follow.
// Not used on listing cards or thumbnails (owner's pick: car page + shares only),
// and only on the car's first photo (MARK_FIRST_ONLY).
import { SITE_URL } from "../config/site.js";

// Widths the endpoint draws. Anything else is snapped up to the next one, so the
// CDN holds a handful of copies per photo, not one per screen size.
export const MARK_WIDTHS = [480, 640, 828, 1080, 1200, 1280, 1600];
export const MARK_MAX_PHOTOS = 20;

const OWN_PHOTO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/car-images\//;

export function snapWidth(w) {
  const n = Number(w) || 1280;
  return MARK_WIDTHS.find((x) => x >= n) || MARK_WIDTHS[MARK_WIDTHS.length - 1];
}

// Short, stable fingerprint of the photo's address, so a REPLACED photo is a new
// URL (the CDN would otherwise keep the old picture for days).
function fingerprint(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

// The photo's position in the car's OWN photo list, or -1 when it cannot be
// branded: new-car catalogue cards (stock photos, owner 2026-12-09: keep clean),
// a photo not in our bucket, a car with no slug, or past the 20th photo.
// ONLY the primary (first) photo is branded (owner, 2026-12-09: "when people land
// they don't want to see 5 logos in the same section"). The desktop gallery shows
// five photos at once; the other four stay clean. Same in the phone slider and the
// full-screen view, so the rule is simply "photo 1".
export const MARK_FIRST_ONLY = true;

export function markIndex(car, url) {
  if (!car || !car.slug || car.is_model_card) return -1;
  if (typeof url !== "string" || !OWN_PHOTO.test(url)) return -1;
  const i = Array.isArray(car.images) ? car.images.indexOf(url) : -1;
  if (MARK_FIRST_ONLY && i !== 0) return -1;
  return i >= 0 && i < MARK_MAX_PHOTOS ? i : -1;
}

// Branded picture URL, or null (the caller then shows the photo as before).
// `jpg` for link previews: WhatsApp and Facebook read JPEG everywhere.
export function markedPhotoUrl(car, url, w = 1280, { jpg = false, base = SITE_URL } = {}) {
  const i = markIndex(car, url);
  if (i < 0) return null;
  const q = new URLSearchParams({ car: car.slug, i: String(i), w: String(snapWidth(w)), v: fingerprint(url) });
  if (jpg) q.set("f", "jpg");
  return `${base}/api/photo-mark?${q.toString()}`;
}

export function markedSrcSet(car, url, widths, opts) {
  if (markIndex(car, url) < 0) return undefined;
  return widths.map((w) => `${markedPhotoUrl(car, url, w, opts)} ${snapWidth(w)}w`).join(", ");
}
