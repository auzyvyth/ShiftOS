/* eslint-env node */
// SHARE-STAGE (owner, 2026-12-19): the top band of the agent share picture when the seller has NO cover.
// Most Premium sellers never add one (the showroom hero is the page's main look, so nothing asks for a
// cover), and their shared link showed an empty sky-to-sand band. Now that band is the showroom hero in
// small: their lead cut-out car on a matte black stage, a glow in their page colour under it, the brand,
// the model name big behind the car, and "Dari RM ..." (mockup approved: "Build it with the count").
//
// "Lead car" = the car the showroom hero opens on (CarRing.jsx useRingCars + ringCarsFor, SalesmanProfilePage):
// the page's car order (owned, assigned, featured, newest first; pins first; the seller's #N order last),
// one per brand + model, only real cut-outs (corners see-through in one of the first 4 photos, PAGE-HERO),
// the ring brand (`hb` on the hero link) or else the brand with the most cut-outs, first in that list.
// Price = the cheapest variant of a model card (fromPrice), else the listing's selling price.
// Anything missing or slow (no cut-out, a photo that will not load) = null, and agent.js keeps the old band.
import sharp from 'sharp';
import satori from 'satori';
import { cornersTransparent, opaqueBox } from '../../src/utils/seeThrough.js';
import { isSeeThroughPhoto, cdnImg } from '../../src/utils/img.js';
import { applyCarOrder } from '../../src/utils/liveMaths.js';
import { heroFrame } from '../../src/utils/heroFrame.js';
import { fromPrice } from '../../src/utils/configurator.js';
import { pageAccent } from '../../src/utils/pageAccent.js';
import { carSizeK } from '../../src/utils/carSize.js';

const MAX_CARS = 24;   // CarRing's MAX_CARS
const PHOTOS = 4;      // a car's first 4 photos are checked for a cut-out (CarRing)
const CHECK_W = 200;   // seeThroughBox reads the photo at 200 px wide
const MAX_BYTES = 15 * 1024 * 1024;

// Car on the stage: the same AREA for every shape (carSize.js), full width = the longest shape.
const CAR_FULL_W = 620;
const CAR_MAX_H = 262;
const CAR_RIGHT = 1144;   // right edge of the car
const FLOOR = 304;        // the tyres land here

const brandKeyOf = (b) => String(b || '').trim().toLowerCase();

async function fetchBuf(url, ms = 5000) {
  if (!url || !/^https:\/\//i.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(ms) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length && buf.length <= MAX_BYTES ? buf : null;
  } catch {
    return null;
  }
}
// Through the resizer first (a small WebP that keeps the see-through parts), the stored file if that fails.
const fetchPhoto = async (url, w) => (await fetchBuf(cdnImg(url, w, 85))) || (cdnImg(url, w) !== url ? fetchBuf(url, 7000) : null);

// The page's seeThroughBox, on the server: null, or the car's box as fractions + the photo's width / height.
async function cutoutBox(url) {
  const buf = await fetchPhoto(url, CHECK_W);
  if (!buf) return null;
  try {
    const img = sharp(buf).rotate();
    const { width = 0, height = 0 } = await img.metadata();
    if (!width || !height) return null;
    const ar = width / height;
    const w = CHECK_W;
    const h = Math.max(1, Math.round(w / ar));
    const data = await img.resize(w, h, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
    if (!cornersTransparent(data, w, h)) return null;
    const b = opaqueBox(data, w, h);
    return b && b.w > 0.2 ? { ...b, ar } : null;
  } catch {
    return null;
  }
}

// One per brand + model, with its see-through-named photos, page order kept (useRingCars).
function candidates(listings) {
  const seen = new Set();
  const out = [];
  for (const c of listings) {
    const key = `${c.brand}|${c.model}`.toLowerCase();
    if (seen.has(key)) continue;
    const urls = (Array.isArray(c.images) ? c.images : []).slice(0, PHOTOS).filter(isSeeThroughPhoto);
    if (!urls.length) continue;
    seen.add(key);
    out.push({ car: c, urls });
    if (out.length >= MAX_CARS) break;
  }
  return out;
}

async function firstCutout(cand) {
  for (const u of cand.urls) {
    const box = await cutoutBox(u);
    if (box) return { car: cand.car, url: u, box };
  }
  return null;
}

// The lead car: { car, url, box } or null.
export async function leadCutout(listings, ringBrand) {
  const cands = candidates(listings);
  if (!cands.length) return null;
  // The seller's ring brand first: its first cut-out is the lead whatever the other brands hold.
  const want = brandKeyOf(ringBrand);
  if (want) {
    for (const c of cands.filter((x) => brandKeyOf(x.car.brand) === want)) {
      const hit = await firstCutout(c);
      if (hit) return hit;
    }
  }
  // Otherwise the brand with the most cut-outs (ties: the one listed first), first car of it.
  const found = (await Promise.all(cands.map(firstCutout))).filter(Boolean);
  const count = new Map();
  for (const f of found) {
    const k = brandKeyOf(f.car.brand);
    if (k) count.set(k, (count.get(k) || 0) + 1);
  }
  let best = null;
  for (const [k, n] of count) if (!best || n > best.n) best = { k, n };
  return best ? found.find((f) => brandKeyOf(f.car.brand) === best.k) : null;
}

// Every car on the page, in the page's order (SalesmanProfilePage: owned, assigned, featured; pins; #N order).
export async function pageCars(agent, sb) {
  const live = 'status=in.(available,reserved)';
  const cols = 'select=id,brand,model,selling_price,images,is_model_card,status&order=created_at.desc';
  const [owned, assigned, featured, pins, order] = await Promise.all([
    sb(`public_car_listings?dealer_id=eq.${agent.id}&${live}&${cols}`),
    sb(`public_car_listings?assigned_to=eq.${agent.id}&${live}&${cols}`),
    sb('rpc/get_salesman_featured_listings', { p_salesman_id: agent.id }),
    agent.page_basic ? Promise.resolve([]) : sb('rpc/get_agent_pins', { p_slug: agent.slug }),
    sb('rpc/get_agent_car_order', { p_slug: agent.slug }),
  ]);
  const seen = new Set();
  let list = [...owned, ...assigned, ...featured.filter((c) => ['available', 'reserved'].includes(c?.status))]
    .filter((c) => c?.id && !seen.has(c.id) && seen.add(c.id));
  const pinIds = pins.filter((v) => typeof v === 'string');
  if (pinIds.length) {
    const rank = (id) => { const i = pinIds.indexOf(id); return i === -1 ? 999 : i; };
    list.sort((a, b) => rank(a.id) - rank(b.id));
  }
  const orderIds = order.filter((v) => typeof v === 'string');
  if (orderIds.length) list = applyCarOrder(list, orderIds);
  return list;
}

const rm = (n) => `RM ${Number(n).toLocaleString('en-MY', { maximumFractionDigits: 0 })}`;
const plain = (v) => String(v ?? '').replace(/[^\p{L}\p{N}\p{P}\p{Zs}+&]/gu, '').replace(/\s+/g, ' ').trim();
const svg = (w, h, inner) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${inner}</svg>`);
const ITALIC = 'skewX(-11deg)';   // the page's italic, drawn as a slant (the font files are upright only)
const SILVER = 'linear-gradient(180deg, #ffffff 30%, #a8a8b0 100%)';

// The words: brand small and spaced, the model big (it sits behind the car), "Dari" + the price.
function words(W, H, brand, model, price) {
  const size = Math.max(56, Math.min(94, Math.floor(760 / (Math.max(1, model.length) * 0.56))));
  const silver = { backgroundImage: SILVER, backgroundClip: 'text', color: 'transparent' };
  return {
    type: 'div',
    props: {
      style: { width: W, height: H, display: 'flex', position: 'relative', fontFamily: 'Outfit' },
      children: [
        brand && { type: 'div', props: { style: { position: 'absolute', left: 56, top: 32, display: 'flex', fontSize: 19, fontWeight: 700, letterSpacing: 7, color: 'rgba(255,255,255,0.78)', transform: ITALIC }, children: brand.toUpperCase() } },
        { type: 'div', props: { style: { position: 'absolute', left: 52, top: 52, display: 'flex', fontSize: size, fontWeight: 700, lineHeight: 1.2, letterSpacing: -2, whiteSpace: 'nowrap', transform: ITALIC, ...silver }, children: model } },
        price && {
          type: 'div',
          props: {
            style: { position: 'absolute', left: 56, top: 52 + Math.round(size * 1.2) + 2, display: 'flex', alignItems: 'baseline', transform: ITALIC },
            children: [
              { type: 'div', props: { style: { display: 'flex', fontSize: 24, fontWeight: 500, color: 'rgba(255,255,255,0.63)', marginRight: 10 }, children: 'Dari' } },
              { type: 'div', props: { style: { display: 'flex', fontSize: 54, fontWeight: 700, letterSpacing: -1, lineHeight: 1, ...silver }, children: rm(price) } },
            ],
          },
        },
      ].filter(Boolean),
    },
  };
}

// The cheapest variant of a model card (get_new_car_variants_batch, the page's useNewCarInfos), else its price.
async function leadPrice(car, sb) {
  let info = null;
  if (car.is_model_card) {
    const rows = await sb('rpc/get_new_car_variants_batch', { p_listing_ids: [car.id] });
    const row = rows.find((r) => r?.listing_id === car.id);
    if (row) info = { variants: row.variants };
  }
  return fromPrice(car, info);
}

// The band as a PNG (W x H), or null when there is no cut-out car to show.
export async function stageBand({ agent, listings, sb, fonts, W, H }) {
  if (!listings?.length) return null;
  const [heroUrl] = await sb('rpc/get_agent_hero', { p_slug: agent.slug });
  const lead = await leadCutout(listings, heroFrame(typeof heroUrl === 'string' ? heroUrl : '').ringBrand);
  if (!lead) return null;
  const [photo, price] = await Promise.all([fetchPhoto(lead.url, 1400), leadPrice(lead.car, sb)]);
  if (!photo) return null;

  // The car, cut to its own outline and sized by area.
  const src = sharp(photo).rotate();
  const { width: pw = 0, height: ph = 0 } = await src.metadata();
  if (!pw || !ph) return null;
  const b = lead.box;
  const crop = {
    left: Math.max(0, Math.floor(b.x * pw)), top: Math.max(0, Math.floor(b.y * ph)),
  };
  crop.width = Math.max(1, Math.min(pw - crop.left, Math.ceil(b.w * pw)));
  crop.height = Math.max(1, Math.min(ph - crop.top, Math.ceil(b.h * ph)));
  const ar = crop.width / crop.height;
  let cw = Math.round(CAR_FULL_W * carSizeK(ar));
  let ch = Math.round(cw / ar);
  if (ch > CAR_MAX_H) { ch = CAR_MAX_H; cw = Math.round(ch * ar); }
  const car = await sharp(photo).rotate().extract(crop).resize(cw, ch, { fit: 'fill' }).ensureAlpha().png().toBuffer();
  const carX = CAR_RIGHT - cw;
  const carY = FLOOR - ch;

  // Reflection under the tyres, 26% and gone within 30% of the car's height (.sr-refl).
  const fade = svg(cw, ch, `<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#f)"/>`);
  const reflH = Math.min(ch, H - FLOOR);   // only what fits under the floor line
  const refl = reflH > 0 ? await sharp(await sharp(car).flip().composite([{ input: fade, blend: 'dest-in' }]).png().toBuffer())
    .extract({ left: 0, top: 0, width: cw, height: reflH }).png().toBuffer() : null;
  // The car's soft shadow: its own outline in black, blurred.
  const PAD = 40;
  const silhouette = await sharp({ create: { width: cw, height: ch, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.55 } } })
    .composite([{ input: car, blend: 'dest-in' }]).png().toBuffer();
  const dropTop = carY + 16 - PAD;
  const dropFull = await sharp(silhouette).extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .blur(16).png().toBuffer();
  const drop = await sharp(dropFull).extract({ left: 0, top: 0, width: cw + PAD * 2, height: Math.min(ch + PAD * 2, H - dropTop) }).png().toBuffer();

  // The stage: a graphite pool of light behind the car, their colour glowing under it (ShowroomHero).
  const acc = pageAccent(agent);   // null on a Lite page: Drevo red
  const rgb = String(acc?.accent || '#DC2626').replace('#', '').match(/../g).map((h) => parseInt(h, 16));
  const cx = CAR_RIGHT - Math.round(cw / 2);
  const ground = svg(W, H, `<defs>
    <radialGradient id="pool" gradientUnits="userSpaceOnUse" cx="${cx}" cy="230" r="620" gradientTransform="translate(${cx} 230) scale(1 .53) translate(${-cx} -230)">
      <stop offset="0" stop-color="#2c2c31"/><stop offset=".46" stop-color="#16161a"/><stop offset=".8" stop-color="#070708"/><stop offset="1" stop-color="#000"/></radialGradient>
    <radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${FLOOR - 12}" r="${Math.round(cw * 0.7)}" gradientTransform="translate(${cx} ${FLOOR - 12}) scale(1 .26) translate(${-cx} ${-(FLOOR - 12)})">
      <stop offset="0" stop-color="rgb(${rgb.join(',')})" stop-opacity=".32"/><stop offset="1" stop-color="rgb(${rgb.join(',')})" stop-opacity="0"/></radialGradient>
  </defs><rect width="100%" height="100%" fill="#000"/><rect width="100%" height="100%" fill="url(#pool)"/><rect width="100%" height="100%" fill="url(#glow)"/>`);
  const contact = svg(W, H, `<defs><radialGradient id="c" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${FLOOR}" r="${Math.round(cw * 0.5)}" gradientTransform="translate(${cx} ${FLOOR}) scale(1 .05) translate(${-cx} ${-FLOOR})">
    <stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#c)"/>`);

  const model = plain(lead.car.model) || plain(lead.car.brand);
  const text = await satori(words(W, H, plain(lead.car.brand), model, price), { width: W, height: H, fonts });
  // Film grain, 7% (.aph.sr::after).
  const grain = await sharp({ create: { width: W, height: H, channels: 3, background: { r: 128, g: 128, b: 128 }, noise: { type: 'gaussian', mean: 128, sigma: 70 } } })
    .greyscale().ensureAlpha(0.07).png().toBuffer();

  return sharp(await sharp(ground).png().toBuffer())
    .composite([
      { input: Buffer.from(text), top: 0, left: 0 },
      ...(refl ? [{ input: refl, top: FLOOR, left: carX }] : []),
      { input: contact, top: 0, left: 0 },
      { input: drop, top: dropTop, left: carX - PAD },
      { input: car, top: carY, left: carX },
      { input: grain, top: 0, left: 0 },
    ])
    .png().toBuffer();
}
