// POST-DESIGN: every design draws, on the server, for a normal car and an awkward one
// (long name, hidden price, no mileage, one photo). Run: npm run test:postdesign
// Pictures go to /tmp/post-design-test/ so a person can look at them.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import satori from 'satori';
import { viewOf, frame32, sellerSlugOf, signerOf } from '../api/_cards/post.js';
import { signLine } from '../src/utils/signLine.js';
import { designTree, DESIGNS } from '../api/_cards/designs.js';
import { renderPosterStyle } from '../api/_cards/poster.js';

const FONTS = [400, 500, 700].map((w) => ({ name: 'Outfit', data: fs.readFileSync(new URL(`../api/_fonts/outfit-latin-${w}-normal.woff`, import.meta.url)), weight: w, style: 'normal' }));
const OUT = '/tmp/post-design-test/';
fs.mkdirSync(OUT, { recursive: true });
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; };

// Plain grey photos of two shapes (landscape and portrait): the design must show each whole.
const photo = (w, h, c) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).jpeg().toBuffer();
const raw = [await photo(1600, 1067, '#8a9099'), await photo(900, 1200, '#6f7680')];
const imgs = await Promise.all(raw.map(frame32));
ok(imgs.every((u) => u.startsWith('data:image/jpeg;base64,')), 'frame32 gives a JPEG data URL');
const m = await sharp(Buffer.from(imgs[1].split(',')[1], 'base64')).metadata();
ok(m.width === 1500 && m.height === 1000, 'frame32 is always 3:2');

const cars = {
  normal: { year: 2025, brand: 'Jetour', model: 'Dashing', variant: '1.5T Premium', selling_price: 129800, mileage: 1200, transmission: 'Auto', condition: 'recon', state: 'Pulau Pinang', colour: 'Putih', engine_cc: 1499, features: 'Kamera 360, Bumbung panorama, Kerusi kulit' },
  awkward: { year: 2019, brand: 'Mercedes-Benz', model: 'C300 AMG Line Coupe', variant: '2.0 Turbo', selling_price: 189000, hide_price: true, transmission: 'Automatic', condition: 'used', city: 'Kuala Lumpur' },
};
const seller = { full_name: 'Airy Motor', slug: 'airymotors' };

// sellerSlugOf: a seller's own car has no salesman_slug, so the row's owner is looked up
const realFetch = globalThis.fetch;
let asked = null;
globalThis.fetch = async (url, o) => { asked = { url: String(url), body: JSON.parse(o.body) }; return { ok: true, json: async () => [{ slug: 'airymotors' }] }; };
ok(await sellerSlugOf({ salesman_slug: 'ali', dealer_id: 'x' }) === 'ali' && asked === null, 'salesman_slug wins, nothing looked up');
ok(await sellerSlugOf({ salesman_slug: null, dealer_id: 'x' }) === 'airymotors' && asked.url.endsWith('/rpc/get_salesman_by_id') && asked.body.p_id === 'x', 'own car: slug from the owner of the row');
ok(await sellerSlugOf({}) === null, 'no owner, no slug');

// POST-SIGN: "seller • dealership", one name when both say the same
ok(signLine('airymotors', 'Kedai Jaya') === 'airymotors • Kedai Jaya', 'seller and dealership');
ok(signLine('airymotors', 'AiryMotors') === 'airymotors' && signLine('Ali', '') === 'Ali' && signLine('', 'Kedai Jaya') === 'Kedai Jaya', 'no doubled or empty half');
// signerOf: the dealer's name wins over the broker's own; a dealer's own car is signed by the dealership
const rows = (data) => ({ ok: true, json: async () => data });
const fake = ({ dealer, people }) => async (url, o) => {
  const u = String(url);
  if (u.includes('/rpc/get_dealer_profile_by_id')) return rows(dealer ? [dealer] : []);
  if (u.includes('/rpc/get_salesman_by_id')) return rows([]);
  if (u.includes('/rpc/get_salesman_by_slug')) { const p = people[JSON.parse(o.body).p_slug]; return rows(p ? [p] : []); }
  return rows([{ id: 'car' }]); // get_salesman_featured_listings: the car is on the broker's page
};
const broker = { id: 'b', full_name: 'airymotors', dealership: 'AiryMotors' };
globalThis.fetch = fake({ dealer: { dealership: 'Kedai Jaya' }, people: { airymotors: broker } });
const brokered = await signerOf({ id: 'car', dealer_id: 'd' }, 'airymotors');
ok(signLine(brokered.full_name, brokered.dealership) === 'airymotors • Kedai Jaya', 'brokered car names broker and dealer');
const dealerOwn = await signerOf({ id: 'car', dealer_id: 'd' }, '');
ok(dealerOwn.slug === null && signLine(dealerOwn.full_name, dealerOwn.dealership) === 'Kedai Jaya', "a dealer's own car is signed by the dealership");
globalThis.fetch = fake({ dealer: null, people: { ali: { id: 'a', full_name: 'Ali', dealership: 'Motor Ali' } } });
const own = await signerOf({ id: 'car', salesman_slug: 'ali' }, '');
ok(signLine(own.full_name, own.dealership) === 'Ali • Motor Ali', "a salesman's own car uses the dealership on the profile");
globalThis.fetch = realFetch;

// viewOf: words only from the row, hidden price stays hidden, no monthly without a price
const vn = viewOf(cars.normal, seller), va = viewOf(cars.awkward, null);
ok(vn.price === 'RM129,800' && /^RM[\d,]+$/.test(vn.monthly), 'price and monthly from the row');
ok(va.price === '' && va.monthly === '', 'hidden price shows no price and no monthly');
ok(vn.cond === 'Recond' && va.cond === 'Terpakai', 'condition in Malay');
ok(va.km === '' && va.seller.page === 'drevo.my', 'no mileage, no seller page when unknown');
ok(!JSON.stringify(vn).match(/\+?60\d{8,}/), 'no phone number in the words');

for (const [cn, car] of Object.entries(cars)) {
  for (const d of DESIGNS) {
    for (const part of ['cover', 'pair', 'story']) {
      for (const n of part === 'cover' ? [1] : [1, 2]) {
        const { tree, h } = designTree(d, part, viewOf(car, seller), imgs.slice(0, n), 2, 3);
        const svg = await satori(tree, { width: 1080, height: h, fonts: FONTS });
        const jpg = await sharp(Buffer.from(svg)).jpeg().toBuffer();
        const meta = await sharp(jpg).metadata();
        ok(meta.width === 1080 && meta.height === h, `${d} ${part} ${n} photo(s) is 1080x${h}`);
        if (n === (part === 'cover' ? 1 : 2)) fs.writeFileSync(`${OUT}${cn}-${d}-${part}.jpg`, jpg);
      }
    }
  }
}

// The app's own posters, drawn on the server (no phone in the seller bar)
const dataUrls = raw.map((b) => `data:image/jpeg;base64,${b.toString('base64')}`);
for (const style of ['showroom', 'story', 'card']) {
  const buf = await renderPosterStyle(style, { ...cars.normal, images: [...dataUrls, ...dataUrls] }, { full_name: 'Airy Motor', job_title: '' }, { pageUrl: 'https://drevo.my/s/airymotors' });
  const meta = await sharp(buf).metadata();
  ok(meta.width === 1080 && meta.height === (style === 'showroom' ? 1350 : 1920), `${style} poster size`);
  fs.writeFileSync(`${OUT}poster-${style}.jpg`, buf);
}

console.log(`postDesign: ${pass} passed. Pictures in ${OUT}`);
