/* eslint-env node */
// One photo of a car, made ready for Drevo's own social posts (SOCIAL-1, owner
// 2026-11-22: "watermark every post"). 1080x1350 JPEG (4:5, fills a phone on
// TikTok and Facebook): the photo, uncropped, over a blurred dark copy of itself,
// with the Drevo wordmark on every slide. The FIRST slide (cover=1) also carries
// the car's name, price and specs, because a TikTok photo post is silent and has
// no clickable link: the cover is what stops the scroll and the "drevo.my" line
// is the only way to the car.
//
// Story (SELLER-SOCIAL, 2026-12-22): `story=1` makes the same cover 1080x1920 (9:16) for a
// Facebook / Instagram Story. A Story shows no caption and Zernio cannot add a link sticker, so
// the car's name, price and the "search on drevo.my" line are printed on the photo itself.
// `lang=ms` prints that line in Malay (a seller's own pages, owner: Malay-first).
// The condition is plain text in the specs line: no pill, no badge (owner design rule).
//
// zernio-post and zernio-seller build these URLs (_shared/zernio.ts postPhotoUrl); Zernio downloads them. Takes a car SLUG + photo
// number, never an image URL, so it cannot fetch or re-host anything else. Live,
// public cars and new-model cards only (public_car_listings). Only numbers on the car row (year,
// price, mileage). Never a phone number (CDP-3: this is a public URL).
import fs from 'node:fs';
import sharp from 'sharp';
import satori from 'satori';
import { carTitle, money } from '../../supabase/functions/_shared/postCaption.js';
import { ROOT_DOMAIN } from '../../src/config/site.js';
import { DESIGNS, designTree } from './designs.js';
import { featureList } from '../../src/utils/posterStyles.js';
import { loanPosterNumbers, defaultDeposit } from '../../src/utils/loanPoster.js';
import { defaultEir } from '../../src/utils/financing.js';
import { signLine } from '../../src/utils/signLine.js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const sbHeaders = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };

export const W = 1080;
export const H = 1350;        // feed post (4:5)
export const H_STORY = 1920;  // Story (9:16)
const LOGO_W = 230;                      // drevo-logo-white.png is 688x120
const LOGO_H = Math.round(LOGO_W * 120 / 688);
const MAX_BYTES = 15 * 1024 * 1024;
// A seller's upload, or one of our own catalogue pictures (some new-model cards only have that).
const PUBLIC_PHOTO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/car-images\/|^https:\/\/drevo\.my\/new-cars\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/;
// A seller's own profile photo, for the round picture on the poster styles.
const AVATAR_PHOTO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/avatars\//;

const read = (p) => fs.readFileSync(new URL(p, import.meta.url));
const LOGO = read('../../public/drevo-logo-white.png');
const FONTS = [
  { name: 'Outfit', data: read('../_fonts/outfit-latin-400-normal.woff'), weight: 400, style: 'normal' },
  { name: 'Outfit', data: read('../_fonts/outfit-latin-500-normal.woff'), weight: 500, style: 'normal' },
  { name: 'Outfit', data: read('../_fonts/outfit-latin-700-normal.woff'), weight: 700, style: 'normal' },
  { name: 'Bebas', data: read('../_fonts/bebas-neue-latin-400-normal.woff'), weight: 400, style: 'normal' },
];

const h = (type, style, ...children) => ({ type, props: { style, children: children.length > 1 ? children : children[0] } });

function km(n) {
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? `${Math.round(v).toLocaleString('en-US')} km` : '';
}

// The words on top of the photo (transparent everywhere else).
// `h` = the photo's height (H or H_STORY); `lang` = 'ms' for the Malay line.
// `sign` = "seller • dealership" (seller posts only; Drevo's own posts pass none).
export function overlay(car, { cover, h: HT = H, lang = 'en', sign = '' }) {
  const shade = { position: 'absolute', left: 0, right: 0, display: 'flex' };
  const top = h('div', { ...shade, top: 0, height: 220, backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0.55), rgba(0,0,0,0))' }, '');
  const site = h('div', {
    position: 'absolute', right: 48, top: 54, display: 'flex',
    fontFamily: 'Outfit', fontWeight: 700, fontSize: 30, color: '#fff', letterSpacing: 0.5,
  }, ROOT_DOMAIN);
  if (!cover) {
    return h('div', { width: W, height: HT, display: 'flex', position: 'relative' }, top, site);
  }
  const ms = lang === 'ms';
  const condition = (ms ? { used: 'Terpakai', recon: 'Recond', new: 'Baru' } : { used: 'Used', recon: 'Recon', new: 'New' })[String(car.condition || '').toLowerCase()] || '';
  const specs = [condition, km(car.mileage), car.transmission, car.state || car.city].filter(Boolean).join('  ·  ');
  const story = HT > H;
  const price = money(car.selling_price);
  const bottom = h('div', {
    ...shade, bottom: 0, height: story ? 760 : 560, flexDirection: 'column', justifyContent: 'flex-end',
    // A Story's bottom ~250px sits under Instagram's reply bar, so the words stop above it.
    padding: story ? '0 56px 260px' : '0 56px 64px', backgroundImage: 'linear-gradient(to top, rgba(0,0,0,0.92) 45%, rgba(0,0,0,0))',
  },
    h('div', { display: 'flex', fontFamily: 'Outfit', fontWeight: 700, fontSize: 58, lineHeight: 1.1, color: '#fff' }, carTitle(car)),
    price
      ? h('div', { display: 'flex', fontFamily: 'Bebas', fontSize: 150, lineHeight: 1, color: '#fff', marginTop: 10 }, price)
      : h('div', { display: 'flex' }, ''),
    specs
      ? h('div', { display: 'flex', fontFamily: 'Outfit', fontWeight: 500, fontSize: 34, color: 'rgba(255,255,255,0.82)', marginTop: 12 }, specs)
      : h('div', { display: 'flex' }, ''),
    sign
      ? h('div', { display: 'flex', fontFamily: 'Outfit', fontWeight: 700, fontSize: 38, color: '#fff', marginTop: 34 }, sign)
      : h('div', { display: 'flex' }, ''),
    h('div', { display: 'flex', marginTop: sign ? 8 : 34, fontFamily: 'Outfit', fontWeight: sign ? 500 : 700, fontSize: sign ? 30 : 34, color: sign ? 'rgba(255,255,255,0.82)' : '#fff' },
      ms ? `Gambar dan butiran: cari di ${ROOT_DOMAIN}` : `More photos + the seller on ${ROOT_DOMAIN}`),
  );
  return h('div', { width: W, height: HT, display: 'flex', position: 'relative' }, top, site, bottom);
}

// photo buffer + car row -> finished JPEG
export async function composePostPhoto(photo, car, { cover, story = false, lang = 'en', sign = '' }) {
  const H0 = story ? H_STORY : H;
  // Flatten see-through cut-outs onto the studio grey first (ALPHA-1).
  const flat = await sharp(photo).rotate().flatten({ background: '#e5e7eb' }).toBuffer();
  const bg = await sharp(flat).resize(W, H0, { fit: 'cover' }).blur(40).modulate({ brightness: 0.55 }).toBuffer();
  const fitted = await sharp(flat).resize(W, H0, { fit: 'inside', withoutEnlargement: false }).toBuffer();
  const meta = await sharp(fitted).metadata();
  // On the cover the photo sits higher, so the words below cover less of the car.
  const room = cover ? H0 - (story ? 900 : 420) : H0;
  const top = Math.max(0, Math.round((room - meta.height) / 2));
  const words = await satori(overlay(car, { cover, h: H0, lang, sign }), { width: W, height: H0, fonts: FONTS });
  const logo = await sharp(LOGO).resize(LOGO_W, LOGO_H).png().toBuffer();
  return sharp(bg)
    .composite([
      { input: fitted, top: Math.min(top, H0 - meta.height), left: Math.round((W - meta.width) / 2) },
      { input: Buffer.from(words), top: 0, left: 0 },
      { input: logo, top: 48, left: 48 },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
}

// New-model cards (is_model_card) are included: a seller posts them by hand from My Listings, and
// leaving them out here made every such post fail ("photos could not be made"). Auto-post and
// Drevo's own pages still skip them (zernio-seller/sweep.ts, zernio-post).
async function getCar(slug) {
  const cols = 'id,slug,images,year,brand,model,variant,selling_price,mileage,state,city,transmission,condition,colour,engine_cc,features,hide_price,salesman_slug,dealer_id,previous_owners,warranty_months,is_recon';
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/public_car_listings?slug=eq.${encodeURIComponent(slug)}&status=eq.available&select=${cols}&limit=1`,
      { headers: sbHeaders, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const rows = await res.json();
    return rows?.[0] || null;
  } catch {
    return null;
  }
}

async function getImage(url) {
  if (!PUBLIC_PHOTO.test(url || '')) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length && buf.length <= MAX_BYTES ? buf : null;
  } catch {
    return null;
  }
}

// ───────────── POST-DESIGN (2026-12-23): the seller's chosen design ─────────────
// ?d=galeri|spesifikasi|harga|pameran|pandu  white designs (designs.js)
//      cover: photo i            pair (two=1): photos i and j, with k / n for the "02 / 04" line
//      story=1: photos i and j on a 9:16 page  (i, j = places in car.images, as publish.ts sends them)
// ?d=showroom|story|card  the app's poster styles (poster.js), from the first 5 photos
// No d (or d=asal): the original look above, unchanged.
const POSTER_STYLES = ['showroom', 'story', 'card'];

// Any photo -> a 3:2 frame (1500x1000) with the WHOLE photo inside, over a soft copy of itself.
export async function frame32(buf) {
  const flat = await sharp(buf).rotate().flatten({ background: '#e5e7eb' }).toBuffer();
  const bg = await sharp(flat).resize(1500, 1000, { fit: 'cover' }).blur(30).modulate({ brightness: 0.9 }).toBuffer();
  const fitted = await sharp(flat).resize(1500, 1000, { fit: 'inside' }).toBuffer();
  const m = await sharp(fitted).metadata();
  const out = await sharp(bg).composite([{ input: fitted, left: Math.round((1500 - m.width) / 2), top: Math.round((1000 - m.height) / 2) }]).jpeg({ quality: 84 }).toBuffer();
  return `data:image/jpeg;base64,${out.toString('base64')}`;
}

// The seller on the picture: name, page, dealership and profile photo (never a phone: public URL).
async function getSeller(slug) {
  if (!/^[a-z0-9-]{1,80}$/i.test(slug || '')) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_salesman_by_slug`, {
      method: 'POST', headers: { ...sbHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_slug: slug }), signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const row = Array.isArray(data) ? data[0] : data;
    return row ? {
      full_name: String(row.full_name || '').trim(), job_title: String(row.job_title || '').trim(), slug,
      dealership: String(row.dealership || '').trim(), avatar_url: String(row.avatar_url || ''),
    } : null;
  } catch {
    return null;
  }
}

// Whose page is this car on?  car row -> page slug -> getSeller() above (name + page link).
//   salesman_slug : set only when a car is put on a salesman's page by someone else.
//   dealer_id     : a seller's OWN car has no salesman_slug; the owner of the row is the seller, so
//                   their slug comes from the public RPC get_salesman_by_id. Without this step every
//                   seller's own post was signed "Drevo / drevo.my".
export async function sellerSlugOf(car) {
  if (car.salesman_slug) return car.salesman_slug;
  if (!car.dealer_id) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_salesman_by_id`, {
      method: 'POST', headers: { ...sbHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: car.dealer_id }), signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return (Array.isArray(data) ? data[0] : data)?.slug || null;
  } catch {
    return null;
  }
}

// A broker's post of a dealer car names the broker (?s=). Only when that car really is on
// their page, so nobody can put a seller's name on a car they do not carry.
async function brokerSlugOf(s, car) {
  if (!/^[a-z0-9-]{1,80}$/i.test(s || '') || !car.id) return null;
  try {
    const who = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_salesman_by_slug`, {
      method: 'POST', headers: { ...sbHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_slug: s }), signal: AbortSignal.timeout(5000),
    });
    const data = who.ok ? await who.json() : null;
    const id = (Array.isArray(data) ? data[0] : data)?.id;
    if (!id) return null;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_salesman_featured_listings?p_salesman_id=${encodeURIComponent(id)}&id=eq.${encodeURIComponent(car.id)}&select=id`,
      { headers: sbHeaders, signal: AbortSignal.timeout(5000) });
    return res.ok && (await res.json()).length ? s : null;
  } catch {
    return null;
  }
}

// The dealership that owns the car. Only dealer accounts answer (get_dealer_profile_by_id), so a
// salesman's own car gives ''. Same name the app shows on a broker's "Dealer stock" tag.
async function dealerNameOf(car) {
  if (!car.dealer_id) return '';
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_dealer_profile_by_id`, {
      method: 'POST', headers: { ...sbHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_dealer_id: car.dealer_id }), signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return '';
    const data = await res.json();
    const row = Array.isArray(data) ? data[0] : data;
    return String(row?.dealership || row?.site_name || '').trim();
  } catch {
    return '';
  }
}

// Who signs a post (POST-SIGN): the broker (?s=) or the car's own seller, plus a dealership.
//   car owned by a dealer account : that dealership (the broker or staff member is named beside it)
//   car owned by a salesman       : the dealership on the seller's own profile, if any
//   a dealer's own car            : no salesman, so the dealership signs alone
export async function signerOf(car, s) {
  const [person, dealer] = await Promise.all([
    (async () => getSeller(await brokerSlugOf(String(s || ''), car) || await sellerSlugOf(car)))(),
    dealerNameOf(car),
  ]);
  if (person) return { ...person, dealership: dealer || person.dealership };
  return dealer ? { full_name: '', job_title: '', slug: null, dealership: dealer, avatar_url: '' } : null;
}

// The seller's profile photo as a small square data URL, or '' (the poster then draws the initial).
async function avatarData(url) {
  if (!AVATAR_PHOTO.test(url || '')) return '';
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return '';
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > MAX_BYTES) return '';
    const out = await sharp(buf).rotate().resize(200, 200, { fit: 'cover' }).jpeg({ quality: 86 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString('base64')}`;
  } catch {
    return '';
  }
}

// Words for the white designs, from the car row only.
export function viewOf(car, seller) {
  const cond = { used: 'Terpakai', recon: 'Recond', new: 'Baru' }[String(car.condition || '').toLowerCase()] || '';
  const price = car.hide_price ? '' : money(car.selling_price);
  const p = Number(car.selling_price) || 0;
  const loan = price ? loanPosterNumbers({ price: p, deposit: defaultDeposit(p), rate: defaultEir(car), basis: 'eir' }) : null;
  const line = signLine(seller?.full_name, seller?.dealership) || 'Drevo';
  const name = line.length > 48 ? `${line.slice(0, 47)}…` : line;
  const initials = (seller?.full_name || name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'D';
  return {
    brand: String(car.brand || '').trim(), model: String(car.model || '').trim(), variant: String(car.variant || '').trim(),
    year: car.year ? String(car.year) : '', cond, km: km(car.mileage), gear: String(car.transmission || '').trim(),
    loc: String(car.state || car.city || '').trim(), colour: String(car.colour || '').trim(),
    cc: Number(car.engine_cc) > 0 ? `${Math.round(car.engine_cc).toLocaleString('en-US')} cc` : '',
    price, monthly: loan?.ok ? money(loan.rows[0].monthly) : '',
    feats: featureList(car).slice(0, 3).map((f) => (f.length > 20 ? `${f.slice(0, 19)}…` : f)),
    seller: { name, initials, page: seller?.slug ? `${ROOT_DOMAIN}/s/${seller.slug}` : ROOT_DOMAIN },
  };
}

async function designPhoto(car, q) {
  const d = String(q.d);
  const urls = Array.isArray(car.images) ? car.images : [];
  const seller = await signerOf(car, q.s);
  if (POSTER_STYLES.includes(d)) {
    const bufs = await Promise.all(urls.filter(Boolean).slice(0, 5).map(getImage));
    const imgs = bufs.filter(Boolean).map((b) => `data:image/jpeg;base64,${b.toString('base64')}`);
    if (!imgs.length) return null;
    const { renderPosterStyle } = await import('./poster.js');
    const avatar = d === 'card' ? '' : await avatarData(seller?.avatar_url); // the Card style shows no photo
    return renderPosterStyle(d, { ...car, images: imgs }, seller && { ...seller, avatar }, { lang: 'ms', pageUrl: seller?.slug ? `https://${ROOT_DOMAIN}/s/${seller.slug}` : `https://${ROOT_DOMAIN}` });
  }
  const ok = (x) => Number.isInteger(x) && x >= 0 && x <= 19;
  const i = ok(Number(q.i)) ? Number(q.i) : 0;
  const j = ok(Number(q.j)) ? Number(q.j) : i + 1;
  const part = q.story === '1' ? 'story' : q.two === '1' ? 'pair' : 'cover';
  // cover: one photo. pair / story: photos i and j (j = i means this slide has only one).
  const want = part === 'cover' || j === i ? [i] : [i, j];
  const bufs = await Promise.all(want.map((x) => (urls[x] ? getImage(urls[x]) : null)));
  if (!bufs[0]) return null;
  const imgs = await Promise.all(bufs.filter(Boolean).map(frame32));
  const k = Math.min(Math.max(Number(q.k) || 2, 1), 20), n = Math.min(Math.max(Number(q.n) || k, k), 20);
  const { tree, h: HT } = designTree(d, part, viewOf(car, seller), imgs, k, n);
  const svg = await satori(tree, { width: W, height: HT, fonts: FONTS });
  return sharp(Buffer.from(svg)).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
}

export default async function handler(req, res) {
  const d = String(req.query?.d || '');
  if (d && d !== 'asal') {
    const slug = String(req.query?.car || '');
    if (!/^[a-z0-9-]{1,120}$/i.test(slug) || !(DESIGNS.includes(d) || POSTER_STYLES.includes(d))) {
      res.status(400).send('bad request');
      return;
    }
    const car = await getCar(slug);
    try {
      const out = car ? await designPhoto(car, req.query || {}) : null;
      if (!out) { res.status(404).send('not found'); return; }
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
      res.status(200).send(out);
    } catch (e) {
      console.error('post-photo design failed', d, e?.message);
      res.status(500).send('error');
    }
    return;
  }
  const slug = String(req.query?.car || '');
  const i = Number(req.query?.i);
  if (!/^[a-z0-9-]{1,120}$/i.test(slug) || !Number.isInteger(i) || i < 0 || i > 19) {
    res.status(400).send('bad request');
    return;
  }
  const car = await getCar(slug);
  const url = Array.isArray(car?.images) ? car.images[i] : null;
  const photo = url ? await getImage(url) : null;
  if (!photo) {
    res.status(404).send('not found');
    return;
  }
  try {
    const cover = req.query?.cover === '1', lang = req.query?.lang === 'ms' ? 'ms' : 'en';
    // Seller posts (lang=ms, zernio-seller) name the seller on the cover; Drevo's own posts do not.
    const signer = cover && lang === 'ms' ? await signerOf(car, req.query?.s) : null;
    const out = await composePostPhoto(photo, car, {
      cover,
      story: req.query?.story === '1',
      lang,
      sign: signLine(signer?.full_name, signer?.dealership),
    });
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.status(200).send(out);
  } catch (e) {
    console.error('post-photo failed', e?.message);
    res.status(500).send('error');
  }
}
