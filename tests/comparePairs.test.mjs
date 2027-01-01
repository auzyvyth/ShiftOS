// Run: npm run test:comparepairs
// CMP-PAIRS: what a /compare/<slug> page says (src/utils/comparePairs.js). Rows below are test data.
import assert from 'node:assert/strict';
import { COMPARE_PAIRS, comparePair, comparePairPath } from '../src/config/comparePairs.js';
import { SEO_MODELS } from '../src/config/newCarSeo.js';
import { comparePairData, comparePairJsonLd, comparePairsWithPrices, pairRows } from '../src/utils/comparePairs.js';
import { slugPart } from '../src/utils/newCars.js';

let n = 0;
const t = (name, fn) => { fn(); n += 1; console.log('ok', name); };

const row = (brand, model, variant, price, specs = {}) => ({ id: `${model}-${variant}`, brand, model, variant, price_peninsular: price, is_active: true, specs });
const ROWS = [
  row('Proton', 'Saga', '1.5 Standard', 38990), row('Proton', 'Saga', '1.5 Executive', 44990),
  row('Proton', 'Saga', '1.5 Premium', 49990, { safety: ['Autonomous emergency braking'] }),
  row('Perodua', 'Bezza', '1.0 G Manual', 34580), row('Perodua', 'Bezza', '1.0 G Auto', 36580),
  row('Perodua', 'Bezza', '1.3 X', 43980), row('Perodua', 'Bezza', '1.3 AV', 49980),
];
const saga = comparePair('proton-saga-vs-perodua-bezza');

t('every pair model has a model page config', () => {
  for (const p of COMPARE_PAIRS) for (const [brand, model] of [p.a, p.b]) assert.ok(SEO_MODELS[`${slugPart(brand)}/${slugPart(model)}`], `${brand} ${model}`);
});
t('a pair address is looked up by its slug only', () => {
  assert.equal(comparePairPath(saga.slug), '/compare/proton-saga-vs-perodua-bezza');
  assert.equal(comparePair('PROTON-SAGA-VS-PERODUA-BEZZA'), saga);
  assert.equal(comparePair('saga-vs-nothing'), null);
});
t('lead, title and variants come from the rows', () => {
  const d = comparePairData(saga, ROWS, 'ms', '2027-01-01');
  assert.equal(d.h1, 'Proton Saga vs Perodua Bezza 2027');
  assert.equal(d.lead, 'Bezza bermula RM 4,410 lebih murah dan ruang butnya 88 L lebih besar. Saga lebih berkuasa, 120 PS.');
  assert.deepEqual(d.a.variants.map((v) => v.label), ['1.5 Standard', '1.5 Executive', '1.5 Premium']);
  assert.equal(d.a.variants[0].monthly, 493);
  assert.equal(d.b.variants[0].monthly, 437);
});
t('about-the-same-price pairs use each variant once, cheapest first', () => {
  const d = comparePairData(saga, ROWS, 'ms', '2027-01-01');
  assert.deepEqual(d.matches.map((m) => m.cols.map((c) => c.name)), [
    ['Saga 1.5 Standard', 'Bezza 1.0 G Auto'], ['Saga 1.5 Executive', 'Bezza 1.3 X'], ['Saga 1.5 Premium', 'Bezza 1.3 AV'],
  ]);
});
t('rows mark a winner only where both have a figure', () => {
  const d = comparePairData(saga, ROWS, 'ms', '2027-01-01');
  const r = Object.fromEntries(pairRows(d.a.variants[0], d.b.variants[0]).map((x) => [x.key, x]));
  assert.equal(r.price.win, 'b');
  assert.equal(r.boot.win, 'b');
  assert.equal(r.ps.win, 'a');
  assert.equal(r.kml.a, '—');
  assert.equal(r.kml.win, null);
  assert.equal(r.aeb.a, '—');
});
t('no priced variant on one side = no page', () => {
  assert.equal(comparePairData(saga, ROWS.filter((r) => r.brand === 'Proton'), 'ms'), null);
  assert.deepEqual(comparePairsWithPrices(ROWS).map((p) => p.slug), [saga.slug]);
});
t('structured data: breadcrumb then questions', () => {
  const d = comparePairData(saga, ROWS, 'en', '2027-01-01');
  const ld = comparePairJsonLd(saga, d, 'https://drevo.my', 'en');
  assert.equal(ld[0]['@type'], 'BreadcrumbList');
  assert.equal(ld[1]['@type'], 'FAQPage');
  assert.equal(ld[1].mainEntity.length, d.faqs.length);
});
console.log(`${n} tests passed`);
