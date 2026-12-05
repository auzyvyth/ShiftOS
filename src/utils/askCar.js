// "Ask for a car" (IDEA-55): a plain sentence -> filters -> real listings. NO AI, no network, no
// model: this file is a rule-based reader plus a matcher, so it is free, instant and testable
// (`npm run test:askcar`). The page loads a lean index of the live stock once and everything
// below runs on the device; the database is only asked for the cards that are shown.
//
// Rules this file keeps:
//  * It only SELECTS cars. It never writes words about a car, so it cannot invent a spec.
//  * Every filter it applied is returned (`constraints`) so the screen can show it and let the
//    buyer remove it. Words it did not understand are returned too (`ignored`), never dropped
//    silently.
//  * A car whose seller left a field blank is NOT failed on that field: it is a "maybe"
//    ("seats not listed"), kept apart from the sure matches. Only a known value can fail.
//  * Money: a monthly budget uses the same loan the cards quote (`calcMonthly`: 90% loan,
//    7 years, DEFAULT_EIR), so a result's monthly never contradicts the question.
import { calcMonthly } from './financing.js';
import { MY_STATES } from './locations.js';
import { resolveBrand, canonicalModel, norm as keyNorm } from './modelKey.js';

export const PASS = 'pass';
export const FAIL = 'fail';
export const UNKNOWN = 'unknown';

const CURRENT_YEAR = new Date().getFullYear();

/* ── Vocabulary ─────────────────────────────────────────────────── */
const NUM_WORDS = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, lapan: 8, sembilan: 9,
};
const NUM = '(\\d|two|three|four|five|six|seven|eight|nine|dua|tiga|empat|lima|enam|tujuh|lapan|sembilan)';
const numOf = (s) => (NUM_WORDS[s] != null ? NUM_WORDS[s] : parseInt(s, 10));

const MAXW = '(?:under|below|less\\s+than|max(?:imum)?|up\\s+to|upto|within|budget|bawah|kurang(?:\\s+dari)?|tak\\s+lebih|dalam|bajet|not\\s+more\\s+than|<=?)';
const MINW = '(?:over|above|more\\s+than|min(?:imum)?|at\\s+least|atas|lebih(?:\\s+dari)?|from|starting|>=?)';
const AROUNDW = '(?:around|about|approx(?:imately)?|roughly|~|lebih\\s+kurang|sekitar)';

const COLOUR_WORDS = {
  White: ['white', 'putih'], Black: ['black', 'hitam'], Silver: ['silver'],
  Grey: ['grey', 'gray', 'kelabu'], Red: ['red', 'merah'], Blue: ['blue', 'biru'],
  Brown: ['brown', 'coklat', 'perang'], Beige: ['beige', 'cream', 'krim'], Gold: ['gold', 'emas'],
  Green: ['green', 'hijau'], Orange: ['orange', 'oren'], Yellow: ['yellow', 'kuning'],
  Maroon: ['maroon'],
};
const COLOUR_LOOKUP = {};
for (const [label, words] of Object.entries(COLOUR_WORDS)) for (const w of words) COLOUR_LOOKUP[w] = label;
// What a stored colour may say for one of ours ("Pearl White", "Gunmetal Grey").
const COLOUR_IN_ROW = { ...COLOUR_WORDS };

const BODY_WORDS = {
  SUV: ['suv', 'suvs', 'crossover'],
  MPV: ['mpv', 'mpvs', 'minivan', 'people mover'],
  Sedan: ['sedan', 'sedans', 'saloon'],
  Hatchback: ['hatchback', 'hatch', 'hatchbacks'],
  Coupe: ['coupe', 'coupes', 'coupé'],
  Pickup: ['pickup', 'pick up', 'pick-up', 'truck'],
};
const BODY_LOOKUP = {};
for (const [label, words] of Object.entries(BODY_WORDS)) for (const w of words) BODY_LOOKUP[w] = label;

const FUEL_WORDS = [
  ['mild hybrid', ['Mild Hybrid']], ['mhev', ['Mild Hybrid']],
  ['hybrid', ['Hybrid', 'Mild Hybrid']], ['hev', ['Hybrid', 'Mild Hybrid']], ['phev', ['Hybrid']],
  ['petrol', ['Petrol']], ['gasoline', ['Petrol']], ['diesel', ['Diesel']],
  ['electric', ['Electric']], ['elektrik', ['Electric']], ['evs', ['Electric']], ['ev', ['Electric']],
];

const STATE_ALIAS = {
  kl: 'Kuala Lumpur', 'k l': 'Kuala Lumpur',
  pj: 'Selangor', 'petaling jaya': 'Selangor', 'shah alam': 'Selangor', subang: 'Selangor',
  klang: 'Selangor', puchong: 'Selangor', cyberjaya: 'Selangor', kajang: 'Selangor',
  jb: 'Johor', 'johor bahru': 'Johor',
  'pulau pinang': 'Penang', georgetown: 'Penang', butterworth: 'Penang',
  malacca: 'Melaka', ipoh: 'Perak', kuching: 'Sarawak', 'kota kinabalu': 'Sabah',
  seremban: 'Negeri Sembilan', n9: 'Negeri Sembilan',
};

// Words that carry no filter. Anything else left over is a TEXT TERM ("sunroof", "turbo", "gr").
const STOP = new Set(('a an the i me my we us you your want wants need needs looking look looks for find show give get got some any ' +
  'with and or also plus please pls car cars kereta vehicle vehicles is are to of in at on that this has have can like im ill ' +
  'search seeking good nice best one ada nak cari carikan saya aku untuk yang dengan dan atau di ke tolong boleh sebuah satu ' +
  'buy beli membeli buying sale jual dijual lah la ya kan bro sis boss sir madam hi hello hey salam tq thanks thank ' +
  'people orang seat seats seater seaters pax budget price harga rm myr mileage engine power kuasa colour color warna fuel ' +
  'year tahun model pearl metallic dark light solid type kind sort then but not no only just about around ' +
  'something anything sports mpv suv sedan hatchback coupe pickup under below over above up ' +
  'first time driver grab reliable fast sporty cool comfortable comfy strong powerful great value worth daily commute work long trip ' +
  'kids kid children wife husband parents ride drive driving ' +
  'do does what which how there here it its got ok okay yes yeah can could would show tell let know looking ' +
  'apa ada tak tiada mana macam mana berapa boleh tunjuk bagi kat ni tu').split(/\s+/));

/* ── Small helpers ──────────────────────────────────────────────── */
const spaceOut = (w, start, len) => w.slice(0, start) + ' ' + w.slice(start + len);

// Replace every accepted match with a space. `cb` gets the match array; returning false keeps it.
function scan(w, re, cb) {
  return w.replace(re, (...args) => {
    const full = args[0];
    const groups = args.slice(0, -2); // drop offset + whole string
    return cb(groups) === false ? full : ' ';
  });
}

function money(n, unit, hasRm) {
  const v = parseFloat(n);
  if (!Number.isFinite(v) || v <= 0) return null;
  const u = (unit || '').toLowerCase();
  if (u === 'k' || u === 'rb' || u === 'ribu') return Math.round(v * 1000);
  if (u === 'm' || u === 'juta' || u === 'million' || u === 'mil') return Math.round(v * 1000000);
  if (v >= 10000) return Math.round(v);
  if (hasRm && v >= 1000) return Math.round(v);
  return null;
}

const fmtN = (n) => Number(n).toLocaleString('en-MY');
const fmtRM = (n) => `RM ${fmtN(n)}`;

// How many RM of price one RM of monthly buys, on the loan every card quotes.
const PER_RM = (() => { const m = calcMonthly(100000); return m ? m / 100000 : null; })();
export function priceForMonthly(monthly) {
  if (!PER_RM || !(monthly > 0)) return null;
  return Math.round(monthly / PER_RM / 1000) * 1000;
}

/* ── The reader ─────────────────────────────────────────────────── */
/**
 * parseAsk(text, vocab) -> {
 *   text, constraints: [{ id, kind, label, ...params }], sort, family, newHint, ignored: [words]
 * }
 * `vocab` (optional, from buildVocab(rows)) lets it recognise the models actually in stock.
 */
export function parseAsk(raw, vocab) {
  const text = String(raw == null ? '' : raw).slice(0, 200);
  const constraints = [];
  const add = (c) => { constraints.push(c); return c; };
  const out = { text, constraints, sort: null, family: false, newHint: false, ignored: [] };

  let w = ' ' + text.toLowerCase()
    .replace(/[“”"'`’]/g, '')
    .replace(/(\d),(?=\d{3}(?:\D|$))/g, '$1')
    .replace(/[–—]/g, '-')
    .replace(/&/g, ' and ')
    .replace(/[;:!?()[\]{}]/g, ' ')
    .replace(/,/g, ' ')
    .replace(/\brm\s*(?=\d)/g, ' rm')
    .replace(/(\d)\s+(ribu|juta|million)(?=\s|$)/g, '$1$2')
    .replace(/\s+/g, ' ') + ' ';

  /* mileage */
  w = scan(w, new RegExp(`(?:^|\\s)(?:(${MAXW})\\s*)?(\\d+(?:\\.\\d+)?)\\s*(k)?\\s*(?:km|kms|kilometres?|kilometers?)(?=\\s|$)`, 'g'), (m) => {
    const v = parseFloat(m[2]) * (m[3] ? 1000 : 1);
    if (!(v >= 1000)) return false;
    add({ id: 'mileage', kind: 'mileage', max: Math.round(v), label: `up to ${fmtN(Math.round(v))} km` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)(?:mileage|odo|odometer)\\s*(?:${MAXW}\\s*)?(\\d+(?:\\.\\d+)?)\\s*(k)?(?=\\s|$)`, 'g'), (m) => {
    const v = parseFloat(m[1]) * (m[2] ? 1000 : 1);
    if (!(v >= 1000)) return false;
    if (constraints.some((c) => c.kind === 'mileage')) return false;
    add({ id: 'mileage', kind: 'mileage', max: Math.round(v), label: `up to ${fmtN(Math.round(v))} km` });
  });
  w = scan(w, /(?:^|\s)lowest\s+(?:mileage|km|odo)(?=\s|$)/g, () => { out.sort = 'mileage_asc'; });
  w = scan(w, /(?:^|\s)(?:low\s+(?:mileage|km|odo|kilometres?)|(?:mileage|km)\s+rendah|batu\s+rendah)(?=\s|$)/g, () => {
    if (constraints.some((c) => c.kind === 'mileage')) return;
    add({ id: 'mileage', kind: 'mileage', max: 50000, label: 'low mileage (up to 50,000 km)' });
  });

  /* seats */
  const seatRes = [
    [new RegExp(`(?:^|\\s)(?:family|keluarga)\\s+(?:of\\s+|for\\s+|untuk\\s+)?${NUM}(?=\\s|$)`, 'g'), 'min'],
    [new RegExp(`(?:^|\\s)(?:for|untuk|fits?|carry|carries|seat|seats)\\s+${NUM}\\s*(?:people|persons?|pax|adults?|orang|penumpang|passengers?|kids?|children|ppl)(?=\\s|$)`, 'g'), 'min'],
    [new RegExp(`(?:^|\\s)${NUM}\\s*-?\\s*(?:seater|seaters|seats?|tempat\\s*duduk|penumpang|pax|passengers?|orang|tempat)(?=\\s|$)`, 'g'), 'seater'],
    [new RegExp(`(?:^|\\s)seats?\\s*(?:of\\s+|:\\s*)?${NUM}(?=\\s|$)`, 'g'), 'seater'],
  ];
  for (const [re, mode] of seatRes) {
    w = scan(w, re, (m) => {
      const n = numOf(m[1]);
      if (!(n >= 2 && n <= 9)) return false;
      if (constraints.some((c) => c.kind === 'seats')) return false;
      // "family of 7" / "for 7 people": at least that many. "7 seater": 6+ means at least,
      // 2 / 4 / 5 means that many (a 5 seater does not mean an MPV).
      if (mode === 'min' || n >= 6) add({ id: 'seats', kind: 'seats', min: n, label: `${n}+ seats` });
      else add({ id: 'seats', kind: 'seats', exact: n, label: `${n} seats` });
    });
  }

  /* horsepower */
  w = scan(w, new RegExp(`(?:^|\\s)(?:(${MAXW}|${MINW})\\s*)?(\\d{2,4})\\s*(?:hp|bhp|ps|horsepower|kuasa\\s*kuda)(?=\\s|$)`, 'g'), (m) => {
    const n = parseInt(m[2], 10);
    if (!(n >= 30 && n <= 2000)) return false;
    const isMax = m[1] && new RegExp(`^${MAXW}$`).test(m[1]);
    if (isMax) add({ id: 'hp', kind: 'hp', max: n, label: `up to ${n} hp` });
    else add({ id: 'hp', kind: 'hp', min: n, label: `${n} hp or more` });
  });

  /* engine size: 2000cc, 2.0L, 1.5t, a bare 1.5 */
  w = scan(w, /(?:^|\s)(\d{3,4})\s*cc(?=\s|$)/g, (m) => {
    const n = parseInt(m[1], 10);
    if (!(n >= 600 && n <= 7000)) return false;
    add({ id: 'cc', kind: 'cc', min: n - 60, max: n + 60, label: `${fmtN(n)} cc` });
  });
  w = scan(w, /(?:^|\s)(\d\.\d)\s*(l|litre|liter|ltr|t|turbo)?(?=\s|$)/g, (m) => {
    const l = parseFloat(m[1]);
    if (!(l >= 0.6 && l <= 6.9)) return false;
    if (constraints.some((c) => c.kind === 'cc')) return false;
    add({ id: 'cc', kind: 'cc', min: Math.round(l * 1000) - 80, max: Math.round(l * 1000) + 60, label: `${l.toFixed(1)}L` });
    if (m[2] === 't' || m[2] === 'turbo') out.__turbo = true;
  });

  /* a monthly budget -> the price that monthly buys */
  const monthlyDone = (n, unit) => {
    const v = parseFloat(n) * (unit ? 1000 : 1);
    if (!(v >= 200 && v <= 50000)) return false;
    const max = priceForMonthly(v);
    if (!max) return false;
    add({ id: 'price', kind: 'price', max, monthly: Math.round(v), label: `about ${fmtRM(Math.round(v))}/month (cars up to ${fmtRM(max)})` });
  };
  w = scan(w, new RegExp(`(?:^|\\s)(?:${MAXW}\\s*)?(?:rm\\s*)?(\\d+(?:\\.\\d+)?)\\s*(k)?\\s*(?:\\/|per|a|sebulan|setiap)?\\s*(?:month(?:ly)?|bulan(?:an)?|sebulan|mth|pm)(?=\\s|$)`, 'g'), (m) => {
    if (constraints.some((c) => c.kind === 'price')) return false;
    return monthlyDone(m[1], m[2]);
  });
  w = scan(w, new RegExp(`(?:^|\\s)(?:monthly|bulanan|instalment|installment|ansuran)\\s*(?:of\\s+|:\\s*)?(?:${MAXW}\\s*)?(?:rm\\s*)?(\\d+(?:\\.\\d+)?)\\s*(k)?(?=\\s|$)`, 'g'), (m) => {
    if (constraints.some((c) => c.kind === 'price')) return false;
    return monthlyDone(m[1], m[2]);
  });

  /* price: range, around, under, over, bare */
  const U = '(k|rb|ribu|juta|million|m)?';
  w = scan(w, new RegExp(`(?:^|\\s)(?:between\\s+|antara\\s+)?(rm)?(\\d+(?:\\.\\d+)?)${U}\\s*(?:-|to|until|hingga|sehingga|and|dan)\\s*(rm)?(\\d+(?:\\.\\d+)?)${U}(?=\\s|$)`, 'g'), (m) => {
    // "2018 to 2022" is a year range, not money.
    const a = parseFloat(m[2]); const b = parseFloat(m[5]);
    const hasRm = !!(m[1] || m[4]);
    let lo = money(m[2], m[3] || m[6], hasRm);
    const hi = money(m[5], m[6] || m[3], hasRm);
    if (lo == null && m[6] && !m[3]) lo = money(m[2], m[6], hasRm); // "50 - 80k"
    if (lo == null || hi == null) return false;
    if (a >= 1990 && b >= 1990 && !m[3] && !m[6] && !hasRm && a < 2100 && b < 2100) return false;
    if (constraints.some((c) => c.kind === 'price')) return false;
    const [x, y] = lo <= hi ? [lo, hi] : [hi, lo];
    add({ id: 'price', kind: 'price', min: x, max: y, label: `${fmtRM(x)} to ${fmtRM(y)}` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)${AROUNDW}\\s*(rm)?(\\d+(?:\\.\\d+)?)${U}(?=\\s|$)`, 'g'), (m) => {
    const v = money(m[2], m[3], !!m[1]);
    if (v == null || constraints.some((c) => c.kind === 'price')) return false;
    const min = Math.round(v * 0.85 / 1000) * 1000; const max = Math.round(v * 1.15 / 1000) * 1000;
    add({ id: 'price', kind: 'price', min, max, label: `around ${fmtRM(v)} (${fmtRM(min)} to ${fmtRM(max)})` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)(${MAXW}|${MINW})\\s*(?:of\\s+)?(rm)?(\\d+(?:\\.\\d+)?)${U}(?=\\s|$)`, 'g'), (m) => {
    const v = money(m[3], m[4], !!m[2]);
    if (v == null || constraints.some((c) => c.kind === 'price')) return false;
    if (new RegExp(`^${MAXW}$`).test(m[1])) add({ id: 'price', kind: 'price', max: v, label: `up to ${fmtRM(v)}` });
    else add({ id: 'price', kind: 'price', min: v, label: `from ${fmtRM(v)}` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)(rm)?(\\d+(?:\\.\\d+)?)${U}(?=\\s|$)`, 'g'), (m) => {
    // A bare amount is a budget. A 4-digit number with no unit is a year, handled below.
    if (!m[1] && !m[3] && parseFloat(m[2]) < 10000) return false;
    const v = money(m[2], m[3], !!m[1]);
    if (v == null || constraints.some((c) => c.kind === 'price')) return false;
    add({ id: 'price', kind: 'price', max: v, label: `up to ${fmtRM(v)}` });
  });

  /* year */
  const yr = '((?:19|20)\\d\\d)';
  const okYear = (n) => n >= 1990 && n <= CURRENT_YEAR + 1;
  const hasYear = () => constraints.some((c) => c.kind === 'year');
  w = scan(w, new RegExp(`(?:^|\\s)${yr}\\s*(?:-|to|until|hingga|sehingga)\\s*${yr}(?=\\s|$)`, 'g'), (m) => {
    const a = parseInt(m[1], 10); const b = parseInt(m[2], 10);
    if (!okYear(a) || !okYear(b) || hasYear()) return false;
    const [x, y] = a <= b ? [a, b] : [b, a];
    add({ id: 'year', kind: 'year', min: x, max: y, label: `${x} to ${y}` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)(after|selepas|lepas)\\s+${yr}(?=\\s|$)`, 'g'), (m) => {
    const n = parseInt(m[2], 10) + 1; if (!okYear(n) || hasYear()) return false;
    add({ id: 'year', kind: 'year', min: n, label: `${n} or newer` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)(?:from|since|dari|newer\\s+than|post)\\s+${yr}(?=\\s|$)`, 'g'), (m) => {
    const n = parseInt(m[1], 10); if (!okYear(n) || hasYear()) return false;
    add({ id: 'year', kind: 'year', min: n, label: `${n} or newer` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)${yr}\\s*(?:\\+|and\\s+(?:above|up|newer|later|after)|onwards?|keatas|ke\\s*atas|or\\s+(?:newer|later))(?=\\s|$)`, 'g'), (m) => {
    const n = parseInt(m[1], 10); if (!okYear(n) || hasYear()) return false;
    add({ id: 'year', kind: 'year', min: n, label: `${n} or newer` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)(?:before|older\\s+than|prior\\s+to|sebelum)\\s+${yr}(?=\\s|$)`, 'g'), (m) => {
    const n = parseInt(m[1], 10) - 1; if (!okYear(n) || hasYear()) return false;
    add({ id: 'year', kind: 'year', max: n, label: `${n} or older` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)${yr}\\s*(?:and\\s+(?:below|older|earlier)|or\\s+(?:older|earlier))(?=\\s|$)`, 'g'), (m) => {
    const n = parseInt(m[1], 10); if (!okYear(n) || hasYear()) return false;
    add({ id: 'year', kind: 'year', max: n, label: `${n} or older` });
  });
  // "under 5 years old", "5 tahun lama"
  w = scan(w, new RegExp(`(?:^|\\s)(?:(${MAXW})\\s*)?(\\d{1,2})\\s*(?:years?|tahun|yrs?)(?:\\s+(old|lama))?(?=\\s|$)`, 'g'), (m) => {
    if (!m[1] && !m[3]) return false;
    const n = parseInt(m[2], 10); if (!(n >= 1 && n <= 30) || hasYear()) return false;
    add({ id: 'year', kind: 'year', min: CURRENT_YEAR - n, label: `${CURRENT_YEAR - n} or newer (up to ${n} years old)` });
  });
  w = scan(w, /(?:^|\s)(?:recent|nearly\s+new|almost\s+new|baru\s+lagi)(?=\s|$)/g, () => {
    if (hasYear()) return false;
    add({ id: 'year', kind: 'year', min: CURRENT_YEAR - 3, label: `${CURRENT_YEAR - 3} or newer` });
  });
  w = scan(w, new RegExp(`(?:^|\\s)${yr}(?=\\s|$)`, 'g'), (m) => {
    const n = parseInt(m[1], 10); if (!okYear(n) || hasYear()) return false;
    add({ id: 'year', kind: 'year', min: n, max: n, label: `${n}` });
  });

  /* one owner */
  w = scan(w, /(?:^|\s)(?:(?:1|one|single|first|1st|satu|sole)\s*(?:owner|hand|tangan|pemilik)|tangan\s+pertama)(?=\s|$)/g, () => {
    add({ id: 'owners', kind: 'owners', max: 1, label: '1 owner' });
  });

  /* ordering + deals */
  w = scan(w, /(?:^|\s)(?:cheapest|termurah|lowest\s+price|cheap|murah(?:\s+sekali)?|affordable)(?=\s|$)/g, () => { if (!out.sort) out.sort = 'price_asc'; });
  w = scan(w, /(?:^|\s)(?:newest|latest|terbaru|paling\s+baru|most\s+recent)(?=\s|$)/g, () => { if (!out.sort) out.sort = 'newest'; });
  w = scan(w, /(?:^|\s)(?:most\s+expensive|highest\s+price|mahal)(?=\s|$)/g, () => { if (!out.sort) out.sort = 'price_desc'; });
  w = scan(w, /(?:^|\s)(?:hot\s*deals?|discount(?:ed)?|diskaun|promo(?:tion)?|price\s+drop)(?=\s|$)/g, () => {
    add({ id: 'hot', kind: 'hot', label: 'hot deals' });
  });

  /* condition */
  w = scan(w, /(?:^|\s)(?:recon(?:dition(?:ed)?)?|import(?:ed)?|jepun|japan\s+import)(?=\s|$)/g, () => {
    add({ id: 'condition', kind: 'condition', value: 'recon', label: 'recon / import' });
  });
  w = scan(w, /(?:^|\s)(?:used|second\s*hand|secondhand|terpakai|preloved|pre-?\s?owned)(?=\s|$)/g, () => {
    if (constraints.some((c) => c.kind === 'condition')) return false;
    add({ id: 'condition', kind: 'condition', value: 'used', label: 'used' });
  });
  w = scan(w, /(?:^|\s)(?:brand\s+new|new|baru)(?=\s|$)/g, () => { out.newHint = true; });

  /* colour (one or several: "black or white") */
  {
    const found = [];
    w = scan(w, new RegExp(`(?:^|\\s)(${Object.keys(COLOUR_LOOKUP).join('|')})(?=\\s|$)`, 'g'), (m) => {
      const label = COLOUR_LOOKUP[m[1]];
      if (!found.includes(label)) found.push(label);
    });
    if (found.length) add({ id: 'colour', kind: 'colour', values: found, label: found.join(' or ').toLowerCase() });
  }

  /* body type (one or several) */
  {
    const found = [];
    const words = Object.keys(BODY_LOOKUP).map((s) => s.replace(/[-\s]/g, '[-\\s]?')).join('|');
    w = scan(w, new RegExp(`(?:^|\\s)(${words})(?=\\s|$)`, 'g'), (m) => {
      const label = BODY_LOOKUP[m[1].replace(/\s+/g, ' ')] || BODY_LOOKUP[m[1].replace(/[-\s]/g, ' ')]
        || BODY_LOOKUP[m[1].replace(/[-\s]/g, '')];
      if (!label) return false;
      if (!found.includes(label)) found.push(label);
    });
    if (found.length) add({ id: 'body', kind: 'body', values: found, label: found.join(' or ') });
  }

  /* fuel */
  {
    let values = null;
    for (const [word, vals] of FUEL_WORDS) {
      w = scan(w, new RegExp(`(?:^|\\s)${word.replace(/\s+/g, '\\s+')}(?=\\s|$)`, 'g'), () => {
        values = values ? Array.from(new Set([...values, ...vals])) : vals.slice();
      });
    }
    if (values) add({ id: 'fuel', kind: 'fuel', values, label: values.length === 2 ? 'hybrid' : values[0].toLowerCase() });
  }

  /* gearbox */
  w = scan(w, /(?:^|\s)(?:auto(?:matic)?|automatik|cvt|dct|dsg)(?=\s|$)/g, () => {
    if (constraints.some((c) => c.kind === 'tx')) return false;
    add({ id: 'tx', kind: 'tx', value: 'Auto', label: 'automatic' });
  });
  w = scan(w, /(?:^|\s)(?:manual|stick\s*shift)(?=\s|$)/g, () => {
    if (constraints.some((c) => c.kind === 'tx')) return false;
    add({ id: 'tx', kind: 'tx', value: 'Manual', label: 'manual' });
  });

  /* state */
  {
    const table = {};
    for (const s of MY_STATES) table[s.toLowerCase()] = s;
    for (const [k, v] of Object.entries(STATE_ALIAS)) if (MY_STATES.includes(v)) table[k] = v;
    const keys = Object.keys(table).sort((a, b) => b.length - a.length).map((k) => k.replace(/\s+/g, '\\s+')).join('|');
    w = scan(w, new RegExp(`(?:^|\\s)(${keys})(?=\\s|$)`, 'g'), (m) => {
      if (constraints.some((c) => c.kind === 'state')) return false;
      const s = table[m[1].replace(/\s+/g, ' ')];
      if (!s) return false;
      add({ id: 'state', kind: 'state', value: s, label: `in ${s}` });
    });
  }

  /* brand + model, longest word group first */
  {
    const toks = w.trim().split(/\s+/).filter(Boolean);
    const used = new Array(toks.length).fill(false);
    for (let len = 3; len >= 1; len--) {
      for (let i = 0; i + len <= toks.length; i++) {
        if (used.slice(i, i + len).some(Boolean)) continue;
        const gram = toks.slice(i, i + len).join(' ');
        if (!/[a-z]/.test(gram)) continue;
        // "city car" is not a Honda City.
        if (gram === 'city' && /^(car|use|driv)/.test(toks[i + 1] || '')) continue;
        const key = keyNorm(gram);
        const model = vocab && vocab.models.get(key);
        if (model && key.length >= 2 && !constraints.some((c) => c.kind === 'model')) {
          const m = Array.isArray(model) ? model[0] : model;
          add({ id: 'model', kind: 'model', brand: m.brand, model: m.model, label: `${m.brand} ${m.model}` });
          if (!constraints.some((c) => c.kind === 'brand') && m.brand) {
            // The model implies its brand: no second chip for it.
          }
          for (let k = i; k < i + len; k++) used[k] = true;
          continue;
        }
        const brand = resolveBrand(gram);
        if (brand && !constraints.some((c) => c.kind === 'brand')) {
          add({ id: 'brand', kind: 'brand', value: brand, label: brand });
          for (let k = i; k < i + len; k++) used[k] = true;
        }
      }
    }
    w = ' ' + toks.filter((_, i) => !used[i]).join(' ') + ' ';
  }

  /* "family" with no number: no filter, bigger cars first */
  w = scan(w, /(?:^|\s)(?:family|keluarga|big|large|spacious|roomy|luas|besar)(?=\s|$)/g, () => { out.family = true; });

  /* what is left: words that mean nothing here, or text terms */
  const terms = [];
  // Trim names that are two words: "Type R", "GR Sport", "M Sport".
  w = scan(w, /(?:^|\s)(type\s*[rs]|gr\s*sport|m\s*sport|r\s*line|s\s*line|x\s*line|amg\s*line)(?=\s|$)/g, (m) => {
    const t = m[1].replace(/\s+/g, ' ').replace(/^(type|gr|m|r|s|x|amg)(?=[rs]$|sport|line)/, '$1 ').replace(/\s+/g, ' ').trim();
    if (terms.length < 3 && !terms.includes(t)) terms.push(t);
  });
  const left = w.trim().split(/\s+/).filter(Boolean);
  if (out.__turbo) terms.push('turbo');
  for (let li = 0; li < left.length; li++) {
    const tok = left[li];
    if (tok === 'city' && /^(car|use|driv)/.test(left[li + 1] || '')) continue;
    const t = tok.replace(/^[-+.\/~<>=]+|[-+.\/~<>=]+$/g, '');
    if (!t || STOP.has(t)) continue;
    // A lone 2-4 digit number is usually a badge ("911", "350", "c200"): a text term, not noise.
    const badge = /^\d{2,4}$/.test(t);
    if ((!badge && /^\d+(\.\d+)?$/.test(t)) || !/^[a-z0-9][a-z0-9+\-]*$/.test(t) || t.length < 2 || t.length > 24) { out.ignored.push(tok); continue; }
    if (terms.includes(t)) continue;
    if (terms.length >= 3) { out.ignored.push(tok); continue; }
    terms.push(t);
  }
  delete out.__turbo;
  for (const t of terms) add({ id: `term:${t}`, kind: 'term', value: t, label: `"${t}"` });

  return out;
}

/* ── The index (lean rows of the live stock) ─────────────────────── */
// Columns the matcher needs. No images, no seller join: this is read once per visit.
export const INDEX_FIELDS = 'id,brand,model,variant,year,selling_price,mileage,transmission,fuel_type,body_type,state,colour,engine_cc,seats,horsepower,condition,previous_owners,is_hot_deal,created_at';

export function indexRow(r) {
  const canon = canonicalModel(r.brand, r.model);
  return {
    ...r,
    canon,
    _hay: `${r.brand || ''} ${r.model || ''} ${r.variant || ''} ${r.colour || ''}`.toLowerCase(),
  };
}

// The models actually in stock, so "alphard" or "x50" is recognised as a model.
export function buildVocab(rows) {
  const models = new Map();
  for (const r of rows || []) {
    const c = r.canon || canonicalModel(r.brand, r.model);
    if (!c || !c.matched) continue;
    const key = keyNorm(c.model);
    if (!key || key.length < 2 || !/[A-Z]/.test(key)) continue;
    if (!models.has(key)) models.set(key, { brand: c.brand, model: c.model });
  }
  return { models };
}

/* ── The matcher ─────────────────────────────────────────────────── */
const num = (v) => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? null : n; };
const lc = (v) => String(v == null ? '' : v).trim().toLowerCase();
const SMALL_BODIES = new Set(['Sedan', 'Hatchback', 'Coupe', 'Pickup']);

export function testRow(c, row, termIds) {
  switch (c.kind) {
    case 'seats': {
      const s = num(row.seats);
      if (s == null) {
        if (c.exact != null) return UNKNOWN;
        if (c.min >= 6) return SMALL_BODIES.has(row.body_type) ? FAIL : UNKNOWN;
        return row.body_type === 'Coupe' && c.min >= 4 ? UNKNOWN : PASS;
      }
      return (c.exact != null ? s === c.exact : s >= c.min) ? PASS : FAIL;
    }
    case 'hp': {
      const h = num(row.horsepower); if (h == null) return UNKNOWN;
      if (c.min != null && h < c.min) return FAIL;
      if (c.max != null && h > c.max) return FAIL;
      return PASS;
    }
    case 'cc': {
      const v = num(row.engine_cc); if (v == null) return UNKNOWN;
      return v >= c.min && v <= c.max ? PASS : FAIL;
    }
    case 'price': {
      const p = num(row.selling_price); if (p == null) return UNKNOWN;
      if (c.min != null && p < c.min) return FAIL;
      if (c.max != null && p > c.max) return FAIL;
      return PASS;
    }
    case 'mileage': {
      const m = num(row.mileage); if (m == null) return UNKNOWN;
      return m <= c.max ? PASS : FAIL;
    }
    case 'year': {
      const y = num(row.year); if (y == null) return UNKNOWN;
      if (c.min != null && y < c.min) return FAIL;
      if (c.max != null && y > c.max) return FAIL;
      return PASS;
    }
    case 'colour': {
      const col = lc(row.colour); if (!col) return UNKNOWN;
      return c.values.some((v) => (COLOUR_IN_ROW[v] || [lc(v)]).some((word) => col.includes(word))) ? PASS : FAIL;
    }
    case 'body': {
      if (!row.body_type) return UNKNOWN;
      return c.values.some((v) => lc(v) === lc(row.body_type)) ? PASS : FAIL;
    }
    case 'fuel': {
      if (!row.fuel_type) return UNKNOWN;
      return c.values.some((v) => lc(v) === lc(row.fuel_type)) ? PASS : FAIL;
    }
    case 'tx': {
      const t = lc(row.transmission); if (!t) return UNKNOWN;
      const auto = ['auto', 'automatic', 'at', 'cvt', 'dct'].includes(t);
      return (c.value === 'Auto' ? auto : !auto) ? PASS : FAIL;
    }
    case 'state': {
      if (!row.state) return UNKNOWN;
      return lc(row.state) === lc(c.value) ? PASS : FAIL;
    }
    case 'brand': {
      const b = resolveBrand(row.brand) || row.brand;
      return lc(b) === lc(c.value) ? PASS : FAIL;
    }
    case 'model': {
      const canon = row.canon;
      if (canon && canon.matched) return lc(canon.model) === lc(c.model) && lc(canon.brand) === lc(c.brand) ? PASS : FAIL;
      return keyNorm(row.model).includes(keyNorm(c.model)) ? PASS : FAIL;
    }
    case 'condition': {
      if (!row.condition) return UNKNOWN;
      return lc(row.condition) === c.value ? PASS : FAIL;
    }
    case 'owners': {
      const o = num(row.previous_owners); if (o == null) return UNKNOWN;
      return o <= c.max ? PASS : FAIL;
    }
    case 'hot':
      return row.is_hot_deal ? PASS : FAIL;
    case 'term': {
      if ((row._hay || '').includes(c.value)) return PASS;
      const ids = termIds && termIds.get(c.value);
      return ids && ids.has(row.id) ? PASS : FAIL;
    }
    default:
      return PASS;
  }
}

// What a blank value means in words (the screen translates the key).
export const MISSING_KEY = {
  seats: 'seats', hp: 'horsepower', cc: 'engine', price: 'price', mileage: 'mileage',
  year: 'year', colour: 'colour', body: 'body', fuel: 'fuel', tx: 'gearbox',
  state: 'state', condition: 'condition', owners: 'owners',
};

const byNewest = (a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''));

/**
 * runAsk(parsed, rows, { skip, termIds }) -> { matches, maybes, relax, constraints }
 *  matches: every constraint passed.   maybes: none failed, some value not listed (with `missing`).
 *  dropped: words no listing mentions (not applied).
 *  relax:   for each constraint, how many cars you would get without it (the "try without" row).
 */
export function runAsk(parsed, rows, opts = {}) {
  const skip = new Set(opts.skip || []);
  // A word no listing mentions anywhere ("reliable") is reported and left out, not allowed to
  // empty the list. Only once its ids have been loaded, so a slow read never widens a search.
  const dropped = [];
  const live = parsed.constraints.filter((c) => {
    if (skip.has(c.id)) return false;
    if (c.kind !== 'term' || !opts.termIds || !opts.termIds.has(c.value)) return true;
    const ids = opts.termIds.get(c.value);
    if ((rows || []).some((r) => (r._hay || '').includes(c.value) || ids.has(r.id))) return true;
    dropped.push(c.value);
    return false;
  });
  const matches = []; const maybes = [];
  const verdicts = [];
  for (const row of rows || []) {
    const v = live.map((c) => testRow(c, row, opts.termIds));
    verdicts.push(v);
    if (v.includes(FAIL)) continue;
    const missing = [];
    live.forEach((c, i) => { if (v[i] === UNKNOWN) missing.push(MISSING_KEY[c.kind] || c.kind); });
    if (missing.length) maybes.push({ row, missing: Array.from(new Set(missing)) });
    else matches.push(row);
  }

  const relax = live.length > 1 ? live.map((c, ci) => {
    let n = 0;
    verdicts.forEach((v) => { if (!v.some((x, i) => i !== ci && x === FAIL)) n++; });
    return { id: c.id, label: c.label, count: n };
  }) : [];

  const seatsAsked = live.some((c) => c.kind === 'seats');
  const roomy = (r) => (num(r.seats) != null && num(r.seats) >= 7) || r.body_type === 'MPV';
  const cmp = {
    price_asc: (a, b) => (num(a.selling_price) ?? Infinity) - (num(b.selling_price) ?? Infinity),
    price_desc: (a, b) => (num(b.selling_price) ?? -1) - (num(a.selling_price) ?? -1),
    mileage_asc: (a, b) => (num(a.mileage) ?? Infinity) - (num(b.mileage) ?? Infinity),
    newest: byNewest,
  }[parsed.sort || 'newest'] || byNewest;
  const order = (a, b) => {
    if (parsed.family && !seatsAsked) { const d = Number(roomy(b)) - Number(roomy(a)); if (d) return d; }
    return cmp(a, b);
  };
  matches.sort(order);
  maybes.sort((a, b) => order(a.row, b.row));
  return { matches, maybes, relax, constraints: live, dropped };
}

// Text terms the matcher could not find in the lean index: the page asks the database which ids
// mention them in options / features / specs (a feature like "sunroof").
export function termsOf(parsed, skip) {
  const s = new Set(skip || []);
  return parsed.constraints.filter((c) => c.kind === 'term' && !s.has(c.id)).map((c) => c.value);
}
