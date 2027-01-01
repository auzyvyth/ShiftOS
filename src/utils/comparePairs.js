// CMP-PAIRS: everything a /compare/<slug> page says, from the database rows plus the checked variant facts of
// config/newCarSeo(More).js. The app (ComparePairPage) and the crawler page (api/og.js) both call this, so a
// search engine reads what a buyer reads. Pure JS: `npm run test:comparepairs`.
// Rules: only Peninsular official prices are quoted; a figure we do not have reads "—" and no sentence is
// written about it. Rebates are each advisor's own offer and are added by the page, never here.
import { COMPARE_PAIRS, POPULAR_COMPARE, comparePairPath, pairName } from '../config/comparePairs.js';
import { seoConfig, seoRows, dbModels, myDateISO } from './newCarSeo.js';
import { specFacts, warrantyParts } from './newCarCompare.js';
import { calcMonthly, defaultEir, DEFAULT_LOAN_RATIO, DEFAULT_TENURE_YEARS } from './financing.js';
import { slugPart, rm, fmtDate } from './newCars.js';
import { breadcrumbLd, faqLd } from './modelHubs.js';

const num = (v) => (Number(v) > 0 ? Number(v) : null);
const capital = (s) => (s ? s[0].toUpperCase() + s.slice(1) : null);

export const COMPARE_COPY = {
  ms: {
    crumb: 'Banding Kereta', english: 'English',
    main: 'Maklumat utama', near: 'Pada harga hampir sama', all: 'Harga semua varian', faq: 'Soalan lazim', other: 'Perbandingan lain', popular: POPULAR_COMPARE.ms,
    variant: 'Varian', price: 'Harga', monthly: 'Sebulan', variantOf: (m) => `Varian ${m}`,
    ask: 'Tanya harga', model: 'Lihat model', perMonth: '/bln',
    rebate: 'Rebat penasihat', noRebate: 'Belum ada tawaran', advisors: (n) => `${n} penasihat`,
    checked: (d) => `Harga disemak ${d}`, sourceAria: 'Sumber harga',
    sourceText: 'Harga dan spesifikasi daripada senarai yang diterbitkan pengeluar. Harga Semenanjung, atas jalan tanpa insurans. Tanda — bermaksud maklumat tidak disenaraikan. Sahkan dengan penasihat sebelum membayar.',
    loading: 'Memuatkan…', failed: 'Harga tidak dapat dimuatkan sekarang. Cuba sebentar lagi.',
  },
  en: {
    crumb: 'Compare Cars', english: 'English',
    main: 'Key figures', near: 'At about the same price', all: 'All variant prices', faq: 'Common questions', other: 'Other comparisons', popular: POPULAR_COMPARE.en,
    variant: 'Variant', price: 'Price', monthly: 'Monthly', variantOf: (m) => `${m} variant`,
    ask: 'Ask for price', model: 'View model', perMonth: '/mo',
    rebate: 'Advisor rebate', noRebate: 'No offer yet', advisors: (n) => `${n} ${n === 1 ? 'advisor' : 'advisors'}`,
    checked: (d) => `Prices checked ${d}`, sourceAria: 'Price source',
    sourceText: 'Prices and specs come from the makers’ published lists. Peninsular prices, on the road without insurance. A — means the figure is not listed. Confirm with an advisor before you pay.',
    loading: 'Loading…', failed: 'Prices could not be loaded just now. Try again shortly.',
  },
};

// One variant's figures: the researched facts first, the database spec sheet where they are silent.
function variantFacts(cfg, row, lang) {
  const f = cfg.variants.find((v) => v.label === row.variant)?.facts || {};
  const s = specFacts(row.specs);
  const ms = lang !== 'en';
  const has540 = [...(row.specs?.safety || []), ...(row.specs?.features || [])].some((x) => /540/.test(x));
  const w = warrantyParts(row.specs?.warranty);
  const warrantyWords = !w ? null : ms
    ? `${w.years} tahun${w.km === 'unlimited' ? ' tanpa had perbatuan' : w.km ? `, ${w.km} km` : ''}`
    : `${w.years} years${w.km === 'unlimited' ? ', unlimited mileage' : w.km ? `, ${w.km} km` : ''}`;
  const screenInch = parseFloat(f.screen) || Number(s.screen?.inch) || null;
  return {
    airbags: num(f.airbags) ?? s.airbags,
    boot: num(f.boot) ?? s.boot,
    ps: num(f.power) ?? s.ps,
    kml: s.kml ?? num(parseFloat(f.fuel)),
    aeb: s.aeb,
    blind: s.blind,
    camera: f.camera || s.camera || (has540 ? '540' : null),
    screen: screenInch ? { inch: screenInch, carplay: !!(f.carplay || s.screen?.carplay) } : null,
    warranty: capital(f.warranty?.[lang] ? f.warranty[lang].split(';')[0] : warrantyWords),
  };
}

function side([brand, model], allRows, lang) {
  const cfg = seoConfig(slugPart(brand), slugPart(model));
  if (!cfg) return null;
  const rows = seoRows(cfg, (allRows || []).filter((r) => r.brand === brand));
  const variants = rows.map((r) => {
    const price = num(r.price_peninsular);
    return price && {
      id: r.id, dbModel: r.dbModel, label: r.variant, price,
      monthly: calcMonthly(price, { condition: 'new', brand }),
      facts: variantFacts(cfg, r, lang),
    };
  }).filter(Boolean).sort((x, y) => x.price - y.price);
  if (!variants.length) return null;
  return { brand, model, full: `${brand} ${model}`, cfg, variants, from: variants[0].price, rate: defaultEir({ condition: 'new', brand }) };
}

// The rows under the two car cards, for the variant picked on each side. `win` only where both have a figure.
export function pairRows(x, y, lang = 'ms') {
  const ms = lang !== 'en';
  const t = (m, e) => (ms ? m : e);
  const row = (key, label, get, fmt, dir) => {
    const a = get(x);
    const b = get(y);
    const win = dir && a != null && b != null && a !== b ? ((dir === 'low') === (a < b) ? 'a' : 'b') : null;
    return { key, label, a: a == null ? '—' : fmt(a), b: b == null ? '—' : fmt(b), win };
  };
  return [
    row('price', t('Harga rasmi', 'Official price'), (v) => v.price, rm, 'low'),
    row('monthly', t('Anggaran bulanan', 'Monthly estimate'), (v) => v.monthly, rm, 'low'),
    row('warranty', t('Waranti', 'Warranty'), (v) => v.facts.warranty, String),
    row('airbags', t('Beg udara', 'Airbags'), (v) => v.facts.airbags, String, 'high'),
    row('aeb', t('Brek kecemasan automatik', 'Automatic emergency braking'), (v) => v.facts.aeb, () => t('Ada', 'Yes')),
    row('boot', t('Ruang but', 'Boot'), (v) => v.facts.boot, (n) => `${n} L`, 'high'),
    row('ps', t('Kuasa', 'Power'), (v) => v.facts.ps, (n) => `${n} PS`, 'high'),
    row('kml', t('Penggunaan minyak', 'Fuel use'), (v) => v.facts.kml, (n) => `${n} km/L`, 'high'),
  ];
}

// Up to three things one variant has, for the "about the same price" cards.
function bullets(v, lang) {
  const ms = lang !== 'en';
  const t = (m, e) => (ms ? m : e);
  const f = v.facts;
  return [
    f.airbags && t(`${f.airbags} beg udara`, `${f.airbags} airbags`),
    f.aeb && t('Brek kecemasan automatik', 'Automatic emergency braking'),
    f.blind && t('Pemantau titik buta', 'Blind spot monitor'),
    f.camera && (f.camera === 'rear' ? t('Kamera undur', 'Reverse camera') : t(`Kamera ${f.camera}°`, `${f.camera}° camera`)),
    f.screen && `${t(`Skrin ${f.screen.inch} inci`, `${f.screen.inch}-inch screen`)}${f.screen.carplay ? ', CarPlay' : ''}`,
    f.kml && `${f.kml} km/L`,
    f.ps && `${f.ps} PS`,
  ].filter(Boolean).slice(0, 3);
}

// Variant pairs within 10% of each other, closest first, each variant used once, at most three.
function nearMatches(a, b, lang) {
  const ms = lang !== 'en';
  const all = a.variants.flatMap((x) => b.variants.map((y) => ({ x, y, gap: Math.abs(x.price - y.price) })))
    .filter((m) => m.gap <= 0.1 * Math.max(m.x.price, m.y.price))
    .sort((p, q) => p.gap - q.gap);
  const used = new Set();
  const out = [];
  for (const m of all) {
    if (out.length === 3) break;
    if (used.has(m.x) || used.has(m.y)) continue;
    used.add(m.x); used.add(m.y);
    const round = (n) => Math.round(n / 1000) * 1000;
    const lo = round(Math.min(m.x.price, m.y.price));
    const hi = round(Math.max(m.x.price, m.y.price));
    const range = lo === hi ? rm(lo) : `${rm(lo)} ${ms ? 'hingga' : 'to'} ${rm(hi)}`;
    out.push({
      order: lo,
      heading: `${ms ? 'Sekitar' : 'Around'} ${range}`,
      cols: [[a, m.x], [b, m.y]].map(([s, v]) => ({ name: `${s.model} ${v.label}`, price: rm(v.price), has: bullets(v, lang) })),
    });
  }
  return out.sort((p, q) => p.order - q.order);
}

const most = (s, key) => Math.max(0, ...s.variants.map((v) => v.facts[key] || 0)) || null;

// The two or three sentences under the title.
function leadText(a, b, lang) {
  const ms = lang !== 'en';
  const out = [];
  const [cheap, dear] = a.from <= b.from ? [a, b] : [b, a];
  const diff = dear.from - cheap.from;
  const bootC = cheap.variants[0].facts.boot;
  const bootD = dear.variants[0].facts.boot;
  const roomier = bootC && bootD && bootC > bootD;
  if (diff > 0) {
    out.push(ms
      ? `${cheap.model} bermula ${rm(diff)} lebih murah${roomier ? ` dan ruang butnya ${bootC - bootD} L lebih besar` : ''}.`
      : `${cheap.model} starts ${rm(diff)} cheaper${roomier ? ` and its boot is ${bootC - bootD} L bigger` : ''}.`);
  } else {
    out.push(ms ? `${a.model} dan ${b.model} bermula pada harga yang sama.` : `${a.model} and ${b.model} start at the same price.`);
  }
  if (bootC && bootD && bootD > bootC) {
    out.push(ms ? `Ruang but ${dear.model} lebih besar ${bootD - bootC} L.` : `The ${dear.model} boot is ${bootD - bootC} L bigger.`);
  }
  const pa = most(a, 'ps');
  const pb = most(b, 'ps');
  if (pa && pb && pa !== pb) {
    const [strong, ps] = pa > pb ? [a, pa] : [b, pb];
    const upTo = new Set(strong.variants.map((v) => v.facts.ps)).size > 1;
    out.push(ms ? `${strong.model} lebih berkuasa, ${upTo ? 'sehingga ' : ''}${ps} PS.` : `${strong.model} has more power, ${upTo ? 'up to ' : ''}${ps} PS.`);
  }
  return out.join(' ');
}

// "Saga: semua varian 2. Bezza: 1.0 G 2; 1.3 AV 6."
function airbagLine(s, ms) {
  const groups = new Map();
  for (const v of s.variants) {
    if (!groups.has(v.facts.airbags)) groups.set(v.facts.airbags, []);
    groups.get(v.facts.airbags).push(v.label);
  }
  if (groups.size === 1) return `${s.model}: ${ms ? 'semua varian' : 'all variants'} ${[...groups.keys()][0]}.`;
  return `${s.model}: ${[...groups].map(([n, names]) => `${names.join(', ')} ${ms ? 'ada' : 'have'} ${n}`).join('; ')}.`;
}

function faqList(a, b, lang) {
  const ms = lang !== 'en';
  const out = [];
  const add = (q, answer) => out.push({ q, a: answer });
  const [cheap, dear] = a.from <= b.from ? [a, b] : [b, a];
  if (cheap.from < dear.from) {
    add(ms ? `${a.model} atau ${b.model} lebih murah?` : `Which is cheaper, ${a.model} or ${b.model}?`,
      ms ? `${cheap.model}. Ia bermula ${rm(cheap.from)}, berbanding ${rm(dear.from)} untuk ${dear.model}, harga Semenanjung atas jalan tanpa insurans.`
        : `The ${cheap.model}. It starts at ${rm(cheap.from)}, against ${rm(dear.from)} for the ${dear.model}, Peninsular prices on the road without insurance.`);
  }
  const down = Math.round((1 - DEFAULT_LOAN_RATIO) * 100);
  const eir = a.rate === b.rate ? `EIR ${a.rate}%` : `EIR ${a.rate}% (${a.model}) ${ms ? 'dan' : 'and'} ${b.rate}% (${b.model})`;
  add(ms ? `Berapa ansuran bulanan ${a.model} dan ${b.model}?` : `What are the monthly payments for ${a.model} and ${b.model}?`,
    ms ? `Anggaran mula ${rm(a.variants[0].monthly)} untuk ${a.model} dan ${rm(b.variants[0].monthly)} untuk ${b.model}: deposit ${down}%, ${DEFAULT_TENURE_YEARS} tahun, ${eir}. Bank menentukan kadar sebenar.`
      : `Estimates start at ${rm(a.variants[0].monthly)} for the ${a.model} and ${rm(b.variants[0].monthly)} for the ${b.model}: ${down}% deposit, ${DEFAULT_TENURE_YEARS} years, ${eir}. The bank sets the real rate.`);
  const ba = a.variants[0].facts.boot;
  const bb = b.variants[0].facts.boot;
  if (ba && bb && ba !== bb) {
    const [big, n, m] = ba > bb ? [a, ba, bb] : [b, bb, ba];
    add(ms ? 'Yang mana ruang but lebih besar?' : 'Which has the bigger boot?',
      ms ? `${big.model}, ${n} L berbanding ${m} L.` : `The ${big.model}, ${n} L against ${m} L.`);
  }
  if ([...a.variants, ...b.variants].every((v) => v.facts.airbags)) {
    add(ms ? 'Berapa beg udara setiap varian?' : 'How many airbags does each variant have?', `${airbagLine(a, ms)} ${airbagLine(b, ms)}`);
  }
  return out;
}

// All words and figures of one pair page, or null when a side has no priced variant (the page is then a 404).
export function comparePairData(pair, allRows, lang = 'ms', today = myDateISO()) {
  const a = side(pair.a, allRows, lang);
  const b = side(pair.b, allRows, lang);
  if (!a || !b) return null;
  const ms = lang !== 'en';
  const year = today.slice(0, 4);
  const both = [...a.variants, ...b.variants];
  const topics = ms
    ? ['ansuran bulanan', 'varian', both.some((v) => v.facts.airbags) && 'beg udara', both.some((v) => v.facts.boot) && 'ruang but'].filter(Boolean)
    : ['monthly payments', 'variants', both.some((v) => v.facts.airbags) && 'airbags', both.some((v) => v.facts.boot) && 'boot space'].filter(Boolean);
  const list = `${topics.slice(0, -1).join(', ')} ${ms ? 'dan' : 'and'} ${topics[topics.length - 1]}`;
  const h1 = `${pairName(pair)} ${year}`;
  return {
    a, b, h1,
    short: `${a.model} vs ${b.model}`,
    title: ms ? `${h1}: Harga & Spesifikasi | Drevo` : `${h1}: Price & Specs | Drevo`,
    description: ms
      ? `${a.model} dari ${rm(a.from)}, ${b.model} dari ${rm(b.from)}. Banding ${list}, kemudian tanya penasihat.`
      : `${a.model} from ${rm(a.from)}, ${b.model} from ${rm(b.from)}. Compare ${list}, then ask an advisor.`,
    lead: leadText(a, b, lang),
    matches: nearMatches(a, b, lang),
    faqs: faqList(a, b, lang),
    // The older of the two model checks, so the page never claims a newer check than one side had.
    checked: fmtDate([a.cfg.checked, b.cfg.checked].sort()[0], lang),
  };
}

export function comparePairJsonLd(pair, data, site, lang = 'ms') {
  const crumbs = [
    { name: 'Drevo', path: '/' },
    { name: COMPARE_COPY[lang].crumb, path: '/compare' },
    { name: data.short, path: comparePairPath(pair.slug) },
  ];
  return [breadcrumbLd(crumbs, site), faqLd(data.faqs)].filter(Boolean);
}

// The database model names behind a side (S70 covers "S70" and "S70 RS").
export const sideDbModels = (s) => dbModels(s.cfg);

// Which pair pages exist, from any [{ brand, model }] rows of active variants (the sitemap).
export function comparePairsWithPrices(rows) {
  const have = new Set((rows || []).map((r) => `${r.brand}|${r.model}`));
  return COMPARE_PAIRS.filter((p) => have.has(p.a.join('|')) && have.has(p.b.join('|')));
}
