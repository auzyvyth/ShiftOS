/* eslint-env node */
// A car photo as BUYERS see it on the car page and in link previews (PHOTO-MARK,
// owner 2026-12-09): the dealer's logo top left at 10% of the photo's width, on a
// small light plate so it reads on any photo, and the Drevo wordmark dead centre,
// barely visible. Sellers with no logo (salesmen, dealers who never uploaded one)
// get the centre mark only. The stored original is never changed.
//
// Takes a car SLUG + photo NUMBER, never an image URL (same as kind=post), so it
// cannot fetch or re-host anything else. Only public cars (public_car_listings),
// only photos in our car-images bucket, only a logo in our avatars / car-images
// buckets. Rules for WHICH photos get branded: src/utils/photoMark.js.
import fs from 'node:fs';
import sharp from 'sharp';
import { MARK_WIDTHS, MARK_MAX_PHOTOS } from '../../src/utils/photoMark.js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const sbHeaders = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };

const MAX_BYTES = 15 * 1024 * 1024;
const OWN_PHOTO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/car-images\//;
const OWN_LOGO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/(avatars|car-images)\//;

// The look, in one place. Owner: logo top left, 10% of the photo; Drevo centre, barely visible.
export const LOOK = {
  logoShare: 0.10,      // dealer logo width / photo width
  logoMinW: 44,         // never smaller than this many pixels
  margin: 0.03,         // gap from the edge of the VISIBLE part of the photo / photo width
  backButton: 0.14,     // the phone car page puts its back arrow over the left 3-13%: start after it
  // The car page crops photos to fill its frames: desktop gallery cells are about
  // 1.08 wide per 1 high, the phone hero about 1.33. The logo is placed inside the
  // part every frame keeps, or it gets cut off (seen in the first screenshots).
  frames: [1.08, 1.33],
  plateAlpha: 0.82,     // the light plate under the logo (dark logos vanish on dark photos without it)
  centreShare: 0.34,    // Drevo wordmark width / photo width
  centreAlpha: 0.30,    // how visible the centre mark is (white, so ~30% reads as barely there)
};

const DREVO = fs.readFileSync(new URL('../../public/drevo-logo-white.png', import.meta.url));

async function fetchBuf(url, allow) {
  if (!allow.test(url || '')) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length && buf.length <= MAX_BYTES ? buf : null;
  } catch {
    return null;
  }
}

async function getCar(slug) {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/public_car_listings?slug=eq.${encodeURIComponent(slug)}&select=slug,images,dealer_id,seller_role,is_model_card&limit=1`,
      { headers: sbHeaders, signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return rows?.[0] || null;
  } catch {
    return null;
  }
}

// The dealer's storefront logo. get_dealer_profile_by_id answers for dealer
// accounts only, and a salesman has no logo, so they get the centre mark alone.
// Whose logo goes on the photo: ONE database answer, get_photo_brand(slug) (migration
// 20261209a): a dealer's storefront logo on a dealer car, a Premium salesman's own logo on
// their car, nothing for Lite / lapsed / model cards. Until that migration is applied the
// function is missing (404), and we fall back to the dealer-only rule it replaces.
async function rpc(name, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { ...sbHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  return res;
}

const LOGO_ONLY_ON_FIRST = true;

async function getLogoUrl(car) {
  if (!car?.slug) return null;
  try {
    const res = await rpc('get_photo_brand', { p_slug: car.slug });
    if (res.ok) {
      const url = await res.json();
      return typeof url === 'string' && url ? url : null;
    }
    if (res.status !== 404) return null;
  } catch {
    return null;
  }
  // Fallback (function not applied yet): dealer cars only, as before.
  if (!car.dealer_id || car.seller_role === 'salesman') return null;
  try {
    const res = await rpc('get_dealer_profile_by_id', { p_dealer_id: car.dealer_id });
    if (!res.ok) return null;
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row?.site_logo_url || null;
  } catch {
    return null;
  }
}

// Multiply an image's transparency by `alpha` (0..1).
async function fade(buf, alpha) {
  return sharp(buf)
    .ensureAlpha()
    .composite([{ input: Buffer.from([255, 255, 255, Math.round(255 * alpha)]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

// The dealer logo on a small rounded light plate, `w` wide in total.
async function logoBadge(logo, w) {
  const pad = Math.max(6, Math.round(w * 0.12));
  // Cut empty margins off the logo file first, so the plate hugs the logo.
  let src = logo;
  try { src = await sharp(logo).rotate().trim({ threshold: 10 }).png().toBuffer(); } catch { /* keep as is */ }
  const inner = await sharp(src).resize(w - pad * 2, Math.round(w * 0.6), { fit: 'inside' }).png().toBuffer();
  const meta = await sharp(inner).metadata();
  const bw = meta.width + pad * 2;
  const bh = meta.height + pad * 2;
  const r = Math.round(Math.min(bw, bh) * 0.18);
  const plate = Buffer.from(
    `<svg width="${bw}" height="${bh}"><rect width="${bw}" height="${bh}" rx="${r}" ry="${r}" fill="#fff" fill-opacity="${LOOK.plateAlpha}"/></svg>`,
  );
  return sharp(plate).composite([{ input: inner, top: pad, left: pad }]).png().toBuffer();
}

// photo buffer (+ optional logo buffer) -> branded picture `width` wide
export async function composeMarked(photo, logo, width, { jpg = false } = {}) {
  // See-through cut-outs are flattened onto white: the car page paints white behind them.
  const base = await sharp(photo).rotate().flatten({ background: '#ffffff' })
    .resize(width, null, { withoutEnlargement: true }).toBuffer();
  const { width: W, height: H } = await sharp(base).metadata();
  const layers = [];

  const cw = Math.round(W * LOOK.centreShare);
  // The wordmark file is red; the centre mark is its SHAPE in white, so it reads
  // as a faint emboss instead of a red stamp across the car.
  const shape = await sharp(DREVO).resize(cw).ensureAlpha().extractChannel(3).toBuffer();
  const white = await sharp({ create: { width: cw, height: (await sharp(shape).metadata()).height, channels: 3, background: '#ffffff' } })
    .joinChannel(shape).png().toBuffer();
  const centre = await fade(white, LOOK.centreAlpha);
  const cm = await sharp(centre).metadata();
  layers.push({ input: centre, left: Math.round((W - cm.width) / 2), top: Math.round((H - cm.height) / 2) });

  if (logo) {
    try {
      const lw = Math.max(LOOK.logoMinW, Math.round(W * LOOK.logoShare));
      const badge = await logoBadge(logo, lw);
      const a = W / H;
      const cropX = Math.max(0, ...LOOK.frames.map((d) => (a > d ? (1 - d / a) / 2 : 0)));
      const cropY = Math.max(0, ...LOOK.frames.map((d) => (a < d ? (1 - a / d) / 2 : 0)));
      const left = Math.round(W * Math.max(cropX + LOOK.margin, LOOK.backButton));
      const top = Math.round(H * cropY + W * LOOK.margin);
      layers.push({ input: badge, left, top });
    } catch { /* unreadable logo: centre mark only */ }
  }

  const out = sharp(base).composite(layers);
  return jpg ? out.jpeg({ quality: 84, mozjpeg: true }).toBuffer() : out.webp({ quality: 78 }).toBuffer();
}

export default async function handler(req, res) {
  const slug = String(req.query?.car || '');
  const i = Number(req.query?.i);
  const w = Number(req.query?.w);
  const jpg = req.query?.f === 'jpg';
  if (!/^[a-z0-9-]{1,120}$/i.test(slug) || !Number.isInteger(i) || i < 0 || i >= MARK_MAX_PHOTOS || !MARK_WIDTHS.includes(w)) {
    res.status(400).send('bad request');
    return;
  }
  const car = await getCar(slug);
  const url = Array.isArray(car?.images) ? car.images[i] : null;
  if (!car || car.is_model_card || !url) {
    res.status(404).send('not found');
    return;
  }
  // The faint Drevo mark goes on every photo; the dealer / seller logo ONLY on the first
  // (owner, 2026-12-09: "when people land they don't want to see 5 logos in the same section").
  const [photo, logoUrl] = await Promise.all([fetchBuf(url, OWN_PHOTO), i === 0 || !LOGO_ONLY_ON_FIRST ? getLogoUrl(car) : null]);
  if (!photo) {
    res.status(404).send('not found');
    return;
  }
  const logo = logoUrl ? await fetchBuf(logoUrl, OWN_LOGO) : null;
  try {
    const out = await composeMarked(photo, logo, w, { jpg });
    res.setHeader('Content-Type', jpg ? 'image/jpeg' : 'image/webp');
    // The URL changes when the photo changes (v=). A new or changed LOGO shows
    // once the CDN copy expires (a day; a week while it refreshes in the background).
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
    res.status(200).send(out);
  } catch (e) {
    console.error('photo-mark failed', e?.message);
    res.status(500).send('error');
  }
}
