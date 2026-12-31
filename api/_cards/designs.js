/* eslint-env node */
// The 5 white post designs a seller can pick (POST-DESIGN, owner 2026-12-23: "automotive
// style, no hard edges, use our design rule, no ai slop", "max 2 images per slide").
//
// One car post is a set of slides:
//   slide 1   cover(): ONE photo + every detail (name, price, specs, seller)
//   slide 2+  pair():  TWO photos + a short line, until every photo is posted
//   Story     story(): TWO photos + name and price (9:16)
// Design rule (owner): white page, colour only on lines and borders, soft corners,
// no pills, no badges, no tint, no glow. Every photo is shown whole (see frame32 in post.js).
//
// Each function returns a satori tree. `v` is the view built by viewOf() in post.js:
//   { brand, model, variant, year, cond, km, gear, loc, colour, cc, price, monthly, feats[], seller:{ name, page } }
// `img` are data URLs, already 3:2 (1500x1000). Nothing here fetches or does sums.
export const DESIGNS = ['galeri', 'spesifikasi', 'harga', 'pameran', 'pandu'];

const W = 1080, RAD = 26;
const RED = '#d71f2b', INK = '#0f1115', GREY = '#6b7280', LINE = '#e3e5e9';

// --- tiny satori helpers
const el = (type, props, ...c) => ({ type, props: { ...props, children: c.length > 1 ? c : c[0] } });
const D = (style, ...c) => el('div', { style: { display: 'flex', boxSizing: 'border-box', ...style } }, ...c);
const A = (x, y, style, ...c) => D({ position: 'absolute', left: x, top: y, ...style }, ...c);
const T = (size, weight, color, text, more = {}) => D({ fontFamily: 'Outfit', fontWeight: weight, fontSize: size, color, lineHeight: 1.1, ...more }, String(text || ' '));
const LBL = (text, color = GREY) => T(17, 700, color, String(text).toUpperCase(), { letterSpacing: 2.5 });
const IMG = (src, w, style = {}) => el('img', { src, width: Math.round(w), height: Math.round(w / 1.5), style: { width: Math.round(w), height: Math.round(w / 1.5), borderRadius: RAD, ...style } });
const page = (H, ...kids) => D({ width: W, height: H, background: '#ffffff', position: 'relative' }, ...kids.filter(Boolean));
// Shrink a line so it fits `maxW` px (Outfit 700 is about 0.56em a letter).
const fit = (text, base, maxW, k = 0.56) => Math.max(26, Math.min(base, Math.floor(maxW / (Math.max(1, String(text).length) * k))));

// The same for names that may go below 26px ("seller • dealership").
const line = (text, base, maxW) => Math.max(18, Math.min(base, Math.floor(maxW / (Math.max(1, String(text).length) * 0.56))));

// --- shared parts
// "seller • dealership" under a Story's heading (POST-SIGN).
const byLine = (v, more = {}) => T(line(v.seller.name, 26, 940), 700, INK, v.seller.name, more);
const nameOf = (v) => `${v.brand} ${v.model}`.trim();
const tags = (v) => [v.cond, v.year].filter(Boolean).join(' · ');
const specsOf = (v) => [['Tahun', v.year], ['Mileage', v.km], ['Gear', v.gear], ['Lokasi', v.loc]].filter(([, x]) => x);
const priceText = (v) => v.price || 'Tanya harga';
const sellerRow = (v, x, y, w, right = 'Lihat di drevo.my') => A(x, y, { width: w, alignItems: 'center', justifyContent: 'space-between' },
  D({ alignItems: 'center' },
    D({ width: 58, height: 58, borderRadius: 16, border: `3px solid ${RED}`, alignItems: 'center', justifyContent: 'center' }, T(22, 700, INK, v.seller.initials)),
    D({ flexDirection: 'column', marginLeft: 16 }, T(line(v.seller.name, 26, 600), 700, INK, v.seller.name), T(19, 500, GREY, v.seller.page, { marginTop: 4 }))),
  D({ borderBottom: `3px solid ${RED}`, paddingBottom: 4 }, T(22, 700, INK, right)));
const counter = (k, n) => T(19, 700, GREY, `${String(k).padStart(2, '0')} / ${String(n).padStart(2, '0')}`, { letterSpacing: 2 });
const specRow = (items, w, size = 32) => D({ width: w, borderTop: `2px solid ${LINE}`, borderBottom: `2px solid ${LINE}`, paddingTop: 20, paddingBottom: 20 },
  ...items.map(([l, val], i) => D({ flex: 1, flexDirection: 'column', paddingLeft: i ? 22 : 0, borderLeft: i ? `2px solid ${LINE}` : 'none' }, LBL(l), T(size, 700, INK, val, { marginTop: 8 }))));
const featRow = (v, w, top = 0) => (v.feats.length ? D({ marginTop: top, width: w, justifyContent: 'space-between' },
  ...v.feats.map((f) => D({ alignItems: 'center' }, D({ width: 12, height: 12, borderRadius: 3, border: `3px solid ${RED}`, marginRight: 12 }), T(24, 500, INK, f)))) : null);
const monthlyLine = (v, prefix = 'Dari') => (v.monthly ? `${prefix} ${v.monthly}/bln` : '');

// 1. Galeri: a brochure page. Photo first, then name and price, a spec row, the features.
const galeri = {
  cover: (v, [a]) => page(1350,
    A(40, 40, {}, IMG(a, 1000)),
    A(60, 750, { width: 960, justifyContent: 'space-between', alignItems: 'flex-end' },
      D({ flexDirection: 'column', width: 560 }, LBL(tags(v), RED), T(fit(nameOf(v), 76, 560), 700, INK, nameOf(v), { marginTop: 10, letterSpacing: -1.5 }), T(30, 500, GREY, v.variant, { marginTop: 6 })),
      D({ flexDirection: 'column', alignItems: 'flex-end' }, LBL('Harga'), T(58, 700, INK, priceText(v), { marginTop: 8, letterSpacing: -1 }), T(22, 500, GREY, monthlyLine(v), { marginTop: 6 }))),
    A(60, 975, {}, specRow(specsOf(v), 960)),
    A(60, 1110, {}, featRow(v, 960) || D({}, ' ')),
    sellerRow(v, 60, 1240, 960)),
  pair: (v, [a, b]) => page(1350,
    A(110, 40, {}, IMG(a, 860)),
    A(110, 640, { width: 860, height: 110, alignItems: 'center', justifyContent: 'space-between', borderTop: `3px solid ${RED}`, borderBottom: `2px solid ${LINE}` },
      T(fit(`${v.year} ${nameOf(v)}`, 34, 560), 700, INK, `${v.year} ${nameOf(v)}`, { letterSpacing: -0.5 }), T(34, 700, INK, priceText(v))),
    b ? A(110, 773, {}, IMG(b, 860)) : null),
  story: (v, [a, b]) => page(1920,
    A(40, 60, { flexDirection: 'column' }, LBL(tags(v), RED), T(fit(nameOf(v), 92, 1000), 700, INK, nameOf(v), { marginTop: 12, letterSpacing: -2 }), T(34, 500, GREY, v.variant, { marginTop: 8 }), byLine(v, { marginTop: 14 })),
    A(40, 300, {}, IMG(a, 1000)), b ? A(40, 990, {}, IMG(b, 1000)) : null,
    A(40, 1670, { width: 1000, alignItems: 'flex-end', justifyContent: 'space-between' }, T(64, 700, INK, priceText(v), { letterSpacing: -1 }), D({ borderBottom: `3px solid ${RED}`, paddingBottom: 4 }, T(26, 700, INK, 'Lihat di drevo.my')))),
};

// 2. Spesifikasi: a spec sheet. Name and price on top, the photo, six spec boxes.
const spes = {
  cover: (v, [a]) => {
    const cells = [['Tahun', v.year], ['Mileage', v.km], ['Gear', v.gear], ['Enjin', v.cc], ['Warna', v.colour], ['Lokasi', v.loc]].filter(([, x]) => x).slice(0, 6);
    const cw = (960 - 30) / 3;
    return page(1350,
      A(60, 56, { width: 960, justifyContent: 'space-between', alignItems: 'flex-start' },
        D({ flexDirection: 'column', width: 600 }, T(fit(nameOf(v), 64, 600), 700, INK, nameOf(v), { letterSpacing: -1.5 }), T(26, 500, GREY, [v.variant, v.cond].filter(Boolean).join(' · '), { marginTop: 8 })),
        D({ flexDirection: 'column', alignItems: 'flex-end' }, T(52, 700, RED, priceText(v), { letterSpacing: -1 }), T(21, 500, GREY, monthlyLine(v), { marginTop: 8 }))),
      A(90, 210, {}, IMG(a, 900)),
      ...cells.map(([l, val], i) => A(60 + (i % 3) * (cw + 15), 840 + Math.floor(i / 3) * 140, { width: cw, height: 124, borderRadius: 20, border: `2px solid ${i < 3 ? RED : LINE}`, flexDirection: 'column', justifyContent: 'center', paddingLeft: 26 }, LBL(l), T(fit(val, 32, cw - 40), 700, INK, val, { marginTop: 10 }))),
      sellerRow(v, 60, 1236, 960));
  },
  pair: (v, [a, b], k, n) => page(1350,
    A(60, 52, { width: 960, justifyContent: 'space-between', alignItems: 'center' }, T(30, 700, INK, nameOf(v)), counter(k, n)),
    A(60, 120, {}, IMG(a, 960)),
    b ? A(60, 776, { width: 960, height: 430, borderRadius: RAD, border: `2px solid ${LINE}`, overflow: 'hidden' },
      el('img', { src: b, width: 645, height: 430, style: { width: 645, height: 430 } }),
      D({ flexDirection: 'column', justifyContent: 'center', paddingLeft: 30, flex: 1 }, LBL(v.feats.length ? 'Ciri utama' : 'Butiran', RED), ...(v.feats.length ? v.feats : [v.km, v.gear, v.loc].filter(Boolean)).map((f) => T(26, 700, INK, f, { marginTop: 14 })))) : null,
    A(60, 1240, { width: 960, justifyContent: 'space-between', alignItems: 'center' }, T(24, 500, GREY, 'Gambar dan butiran di drevo.my'), T(30, 700, INK, priceText(v)))),
  story: (v, [a, b]) => page(1920,
    A(40, 70, { flexDirection: 'column' }, T(fit(nameOf(v), 80, 1000), 700, INK, nameOf(v), { letterSpacing: -2 }), T(30, 500, GREY, [v.variant, v.cond, v.year].filter(Boolean).join(' · '), { marginTop: 10 }), byLine(v, { marginTop: 12 })),
    A(40, 260, {}, IMG(a, 1000)), b ? A(40, 950, {}, IMG(b, 1000)) : null,
    A(40, 1640, { width: 1000, height: 100, borderRadius: 20, border: `2px solid ${RED}`, alignItems: 'center', justifyContent: 'space-between', paddingLeft: 30, paddingRight: 30 },
      T(28, 700, INK, [v.km, v.gear, v.loc].filter(Boolean).join(' · ')), T(44, 700, RED, priceText(v)))),
};

// 3. Harga: the price leads in large type, then the photo.
const harga = {
  cover: (v, [a]) => page(1350,
    A(60, 60, { flexDirection: 'column' },
      LBL([v.year, nameOf(v), v.cond].filter(Boolean).join(' · ')),
      T(fit(priceText(v), 150, 960, 0.6), 700, INK, priceText(v), { marginTop: 14, letterSpacing: -5 }),
      v.monthly ? D({ marginTop: 16, alignItems: 'center' }, D({ width: 46, height: 3, background: RED, marginRight: 16 }), T(28, 500, INK, `Ansuran dari ${v.monthly}/bln (anggaran)`)) : D({}, ' ')),
    A(40, 360, {}, IMG(a, 1000)),
    A(60, 1060, {}, specRow(specsOf(v), 960, 30)),
    sellerRow(v, 60, 1236, 960, 'WhatsApp di drevo.my')),
  pair: (v, [a, b], k, n) => page(1350,
    A(40, 40, {}, IMG(a, 1000)),
    A(40, 725, { width: 1000, justifyContent: 'space-between' },
      b ? IMG(b, 600) : D({ width: 600 }, ' '),
      D({ width: 380, height: 400, borderRadius: RAD, border: `2px solid ${RED}`, flexDirection: 'column', justifyContent: 'center', paddingLeft: 30 },
        LBL('Harga'), T(fit(priceText(v), 54, 320), 700, INK, priceText(v), { marginTop: 10, letterSpacing: -1 }), T(22, 500, GREY, monthlyLine(v), { marginTop: 8 }), T(22, 700, INK, v.loc, { marginTop: 26 }))),
    A(60, 1180, { width: 960, justifyContent: 'space-between', alignItems: 'center', borderTop: `2px solid ${LINE}`, paddingTop: 26 }, T(28, 700, INK, [v.year, nameOf(v), v.variant].filter(Boolean).join(' ')), counter(k, n))),
  story: (v, [a, b]) => page(1920,
    A(40, 70, { flexDirection: 'column' }, LBL([v.year, nameOf(v), v.cond].filter(Boolean).join(' · ')), T(fit(priceText(v), 170, 1000, 0.6), 700, INK, priceText(v), { marginTop: 14, letterSpacing: -6 }), T(32, 500, INK, v.monthly ? `Ansuran dari ${v.monthly}/bln (anggaran)` : ' ', { marginTop: 10 }), byLine(v, { marginTop: 14 })),
    A(40, 400, {}, IMG(a, 1000)), b ? A(40, 1090, {}, IMG(b, 1000)) : null),
};

// 4. Pameran: a showroom page, centred. Brand spaced out, the photo inside a thin red frame.
const pameran = {
  cover: (v, [a]) => page(1350,
    A(0, 70, { width: W, flexDirection: 'column', alignItems: 'center' },
      T(24, 700, GREY, v.brand.toUpperCase(), { letterSpacing: 14 }),
      T(fit(v.model, 96, 960), 700, INK, v.model, { marginTop: 12, letterSpacing: -2 }),
      T(26, 500, GREY, [v.variant, v.year, v.cond].filter(Boolean).join('  ·  '), { marginTop: 10 })),
    A(54, 330, { padding: 10, borderRadius: RAD + 10, border: `2px solid ${RED}` }, IMG(a, 952)),
    A(0, 1020, { width: W, justifyContent: 'center' }, ...[[v.km, 'Mileage'], [v.gear, 'Gear'], [v.loc, 'Lokasi']].filter(([x]) => x).map(([val, l], i) => D({ flexDirection: 'column', alignItems: 'center', width: 300, borderLeft: i ? `2px solid ${LINE}` : 'none' }, T(32, 700, INK, val), LBL(l)))),
    A(0, 1150, { width: W, flexDirection: 'column', alignItems: 'center' }, T(54, 700, INK, priceText(v), { letterSpacing: -1 }), T(20, 500, GREY, [v.seller.name, v.seller.page].filter(Boolean).join(' · '), { marginTop: 10 }))),
  pair: (v, [a, b], k, n) => page(1350,
    A(54, 40, { padding: 8, borderRadius: RAD + 8, border: `2px solid ${LINE}` }, IMG(a, 956)),
    A(0, 720, { width: W, justifyContent: 'center' }, T(20, 700, RED, nameOf(v).toUpperCase(), { letterSpacing: 8 })),
    b ? A(54, 770, { padding: 8, borderRadius: RAD + 8, border: `2px solid ${LINE}` }, IMG(b, 746)) : null,
    A(54 + 746 + 36, 770, { flexDirection: 'column', height: 497, justifyContent: 'space-between', paddingTop: 10, paddingBottom: 10 }, counter(k, n), D({ flexDirection: 'column' }, LBL('Harga'), T(30, 700, INK, priceText(v), { marginTop: 8 })))),
  story: (v, [a, b]) => page(1920,
    A(0, 90, { width: W, flexDirection: 'column', alignItems: 'center' }, T(26, 700, GREY, v.brand.toUpperCase(), { letterSpacing: 16 }), T(fit(v.model, 110, 1000), 700, INK, v.model, { marginTop: 14, letterSpacing: -2 }), T(28, 500, GREY, [v.variant, v.year].filter(Boolean).join('  ·  '), { marginTop: 10 }), byLine(v, { marginTop: 14 })),
    A(60, 380, { padding: 10, borderRadius: RAD + 10, border: `2px solid ${RED}` }, IMG(a, 940)),
    b ? A(60, 1050, { padding: 10, borderRadius: RAD + 10, border: `2px solid ${LINE}` }, IMG(b, 940)) : null,
    A(0, 1712, { width: W, justifyContent: 'center' }, T(60, 700, INK, priceText(v), { letterSpacing: -1 }))),
};

// 5. Pandu: the photo runs edge to edge; the details sit on a white card edged in red.
const pandu = {
  cover: (v, [a]) => page(1350,
    A(0, 0, {}, IMG(a, 1080, { borderRadius: 0, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 })),
    A(40, 640, { width: 1000, borderRadius: RAD, border: `2px solid ${RED}`, background: '#ffffff', flexDirection: 'column', padding: 34 },
      D({ justifyContent: 'space-between', alignItems: 'flex-start' },
        D({ flexDirection: 'column', width: 560 }, LBL(tags(v), RED), T(fit(nameOf(v), 66, 560), 700, INK, nameOf(v), { marginTop: 10, letterSpacing: -1.5 }), T(26, 500, GREY, v.variant, { marginTop: 6 })),
        D({ flexDirection: 'column', alignItems: 'flex-end' }, T(52, 700, INK, priceText(v), { letterSpacing: -1 }), T(21, 500, GREY, monthlyLine(v), { marginTop: 8 }))),
      D({ marginTop: 28 }, specRow(specsOf(v), 930, 28)),
      featRow(v, 930, 26)),
    sellerRow(v, 60, 1240, 960)),
  pair: (v, [a, b], k, n) => page(1350,
    A(0, 0, {}, IMG(a, 1080, { borderRadius: 0, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 })),
    b ? A(40, 760, {}, IMG(b, 810)) : null,
    A(870, 760, { width: 170, height: 540, flexDirection: 'column', justifyContent: 'space-between', borderLeft: `3px solid ${RED}`, paddingLeft: 20, paddingTop: 4, paddingBottom: 4 },
      counter(k, n), D({ flexDirection: 'column' }, T(26, 700, INK, v.model), T(22, 500, GREY, v.year, { marginTop: 6 }), T(fit(priceText(v), 26, 150), 700, INK, priceText(v), { marginTop: 18 })))),
  story: (v, [a, b]) => page(1920,
    A(0, 0, {}, IMG(a, 1080, { borderRadius: 0, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 })),
    A(40, 650, { width: 1000, borderRadius: RAD, border: `2px solid ${RED}`, background: '#ffffff', flexDirection: 'column', padding: 34 },
      LBL(tags(v), RED), T(fit(nameOf(v), 74, 930), 700, INK, nameOf(v), { marginTop: 10, letterSpacing: -1.5 }),
      D({ justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 }, T(28, 500, GREY, v.variant), T(56, 700, INK, priceText(v), { letterSpacing: -1 })),
      D({ borderTop: `2px solid ${LINE}`, paddingTop: 18, marginTop: 20 }, byLine(v))),
    b ? A(40, 1010, {}, IMG(b, 1000)) : null),
};

const ALL = { galeri, spesifikasi: spes, harga, pameran, pandu };

// part: 'cover' | 'pair' | 'story'. Returns the satori tree and its height.
export function designTree(design, part, v, imgs, k = 2, n = 2) {
  const d = ALL[design] || ALL.galeri;
  const fn = d[part] || d.cover;
  return { tree: fn(v, imgs, k, n), h: part === 'story' ? 1920 : 1350 };
}
