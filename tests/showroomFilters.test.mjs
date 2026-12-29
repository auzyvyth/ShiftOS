// The showroom's ONE filter rule (src/utils/showroomFilters.js) read two ways must agree:
//   1. golden: the query the grid sends is call-for-call the query it sent before the
//      refactor (LEGACY below is a frozen copy of the old CarListingPage chain);
//   2. parity: a small stand-in for PostgREST runs that query over test rows (with SQL's NULL
//      rules), and matches() must pick exactly the same rows, for thousands of filter mixes;
//   3. every facet count equals the count you get by actually picking that option.
// `npm run test:showroomfilters`.
import assert from 'node:assert/strict';
import {
  readFilters, applyScope, applySearch, applyFilters, matches, countWhere, facetCounts, ilike, TX_VALUES, toggleBodyType,
} from '../src/utils/showroomFilters.js';
import { PRICE_STEPS_FINE } from '../src/utils/priceSteps.js';
import { modelFilter } from '../src/utils/modelKey.js';
import { chassisSearch } from '../src/utils/chassisCodes.js';

// ── A query builder that records every call (and can replay them as a filter) ──
const OPS = ['in', 'eq', 'neq', 'gte', 'lte', 'ilike', 'not', 'or'];
function recorder() {
  const calls = [];
  const b = {};
  for (const op of OPS) b[op] = (...args) => { calls.push([op, ...args]); return b; };
  b.calls = calls;
  return b;
}

// ── Frozen copy of the chain CarListingPage.jsx built before the shared rule (commit eaff85f) ──
function LEGACY(query, { isMarketplace, tenantId, q, brand, model, variant, bodyType, state, minPrice, maxPrice, financing,
  yearFrom, yearTo, mileageMax, hotDeals, condition, transmission, fuelType, colour, sellerType }) {
  query = query.in('status', ['available', 'reserved']);
  if (!isMarketplace && tenantId) query = query.eq('dealer_id', tenantId);
  if (isMarketplace) query = query.eq('is_model_card', false);
  if (q) {
    q.trim().split(/\s+/).filter(Boolean).slice(0, 6).forEach((t) => {
      const s = t.replace(/[%_\\(),]/g, '');
      if (!s) return;
      const parts = [
        `brand.ilike.%${s}%`, `model.ilike.%${s}%`, `variant.ilike.%${s}%`,
        `options.ilike.%${s}%`, `features.ilike.%${s}%`, `specs.ilike.%${s}%`,
      ];
      const cc = chassisSearch(s);
      if (cc) {
        const ors = cc.models.flatMap((m) => [`model.ilike.%${m}%`, `variant.ilike.%${m}%`]);
        parts.push(`and(brand.ilike.%${cc.brand}%,or(${ors.join(',')}))`);
      }
      query = query.or(parts.join(','));
    });
  }
  if (brand) query = query.eq('brand', brand);
  if (model) {
    const mf = modelFilter(brand, model);
    if (mf) {
      query = query.or(mf.like.map((pat) => `model.ilike.${pat}`).join(','));
      for (const pat of mf.notLike) query = query.not('model', 'ilike', pat);
    } else {
      query = query.ilike('model', model);
    }
  }
  if (variant) query = query.ilike('variant', `%${variant}%`);
  if (bodyType) query = query.eq('body_type', bodyType);
  if (state) query = query.eq('state', state);
  if (minPrice) query = query.gte('selling_price', minPrice);
  if (maxPrice) query = query.lte('selling_price', maxPrice);
  if (financing) query = query.eq('financing_type', financing);
  if (yearFrom) query = query.gte('year', yearFrom);
  if (yearTo) query = query.lte('year', yearTo);
  if (mileageMax) query = query.lte('mileage', mileageMax);
  if (hotDeals) query = query.eq('is_hot_deal', true);
  if (condition) query = query.eq('condition', condition);
  if (transmission) query = query.in('transmission', transmission === 'Auto' ? ['Auto', 'Automatic', 'AT'] : ['Manual', 'MT']);
  if (fuelType) query = query.eq('fuel_type', fuelType);
  if (colour) query = query.ilike('colour', `%${colour}%`);
  if (isMarketplace && sellerType === 'agent') {
    query = query.eq('seller_role', 'salesman').or('seller_type.neq.private,seller_type.is.null');
  } else if (isMarketplace && sellerType === 'private') {
    query = query.eq('seller_role', 'salesman').eq('seller_type', 'private');
  } else if (isMarketplace && sellerType === 'dealer') {
    query = query.neq('seller_role', 'salesman');
  }
  return query;
}

// ── A tiny PostgREST: replays recorded calls over rows with SQL NULL rules ──
// (comparison with NULL is never true, so a NULL column fails eq, neq, gte, lte, ilike, NOT ILIKE and IN.)
const nil = (v) => v === null || v === undefined;
function test1(row, col, op, val) {
  const v = row[col];
  switch (op) {
    case 'eq': return !nil(v) && v === val;
    case 'neq': return !nil(v) && v !== val;
    case 'gte': return !nil(v) && v >= val;
    case 'lte': return !nil(v) && v <= val;
    case 'ilike': return ilike(v, val);
    case 'is': return val === 'null' ? nil(v) : false;
    default: throw new Error('op ' + op);
  }
}
function orTree(row, str) {
  // Only the flat form the filters use: col.op.value,col.op.value (no nested and()/or()).
  assert.ok(!/[()]/.test(str), 'parity emulator only reads flat or(): ' + str);
  return str.split(',').some((part) => {
    const [col, op, ...rest] = part.split('.');
    return test1(row, col, op, rest.join('.'));
  });
}
function runQuery(calls, rows) {
  return rows.filter((row) => calls.every(([op, ...a]) => {
    if (op === 'in') return !nil(row[a[0]]) && a[1].includes(row[a[0]]);
    if (op === 'not') return !nil(row[a[0]]) && !test1(row, a[0], a[1], a[2]);
    if (op === 'or') return orTree(row, a[0]);
    return test1(row, a[0], op, a[1]);
  }));
}

// ── Test rows: the awkward cases on purpose ──
let id = 0;
const car = (o) => ({ id: ++id, status: 'available', is_model_card: false, dealer_id: 'd1', brand: 'Toyota', model: 'Vios', variant: '1.5 G',
  body_type: 'Sedan', transmission: 'Auto', selling_price: 80000, state: 'Selangor', condition: 'used', year: 2020, mileage: 40000,
  is_hot_deal: false, fuel_type: 'Petrol', colour: 'White', financing_type: 'loan', seller_role: 'dealer', seller_type: null,
  city: 'Wilayah Persekutuan', drivetrain: null, ...o });
const ROWS = [
  car({}),
  car({ model: 'ALPHARD 2.5L', body_type: 'MPV', selling_price: 250000, condition: 'recon', is_hot_deal: true, colour: 'Pearl White', drivetrain: 'FWD' }),
  car({ model: 'Alphard', variant: 'SC', body_type: 'MPV', selling_price: 190000, transmission: 'Automatic', state: 'Johor', city: 'Johor Bahru', drivetrain: '4WD' }),
  car({ model: 'alphard', body_type: 'MPV', selling_price: null, transmission: 'AT' }),
  car({ model: 'Vellfire 2.5', body_type: 'MPV', selling_price: 230000, year: 2021, colour: 'Black' }),
  car({ brand: 'Daihatsu', model: 'Move', body_type: 'Hatchback', selling_price: 60000, mileage: 15000 }),
  car({ brand: 'Daihatsu', model: 'Move Canbus', body_type: 'Hatchback', selling_price: 110000, mileage: null }),
  car({ brand: 'Daihatsu', model: 'MOVE CANBUS X', body_type: 'Hatchback', selling_price: 112000, year: null }),
  car({ brand: 'Honda', model: 'CRV 1.5', body_type: 'SUV', transmission: 'Manual', selling_price: 120000, fuel_type: 'Diesel' }),
  car({ brand: 'Honda', model: 'CR-V', body_type: 'SUV', transmission: 'MT', selling_price: 140000, seller_role: 'salesman', seller_type: 'private' }),
  car({ brand: 'Honda', model: 'City', body_type: null, transmission: null, selling_price: 70000, seller_role: 'salesman', seller_type: null }),
  car({ brand: 'Honda', model: null, body_type: 'Sedan', selling_price: 50000, seller_role: 'salesman', seller_type: 'broker' }),
  car({ brand: 'Perodua', model: 'Myvi', body_type: 'Hatchback', selling_price: 45000, colour: null, seller_role: null, financing_type: null }),
  car({ brand: 'Porsche', model: '992 GT3', body_type: 'Coupe', selling_price: 1500000, condition: 'recon', state: 'Kuala Lumpur' }),
  car({ brand: 'Porsche', model: '911 Carrera', body_type: 'Coupe', selling_price: 900000, condition: 'recon' }),
  car({ brand: 'Proton', model: 'X50', body_type: 'SUV', selling_price: 95000, colour: 'white', state: 'Penang', city: 'sungai jawi', is_hot_deal: null }),
  car({ brand: 'Proton', model: 'Unlisted Thing', body_type: 'SUV', selling_price: 30000, condition: null }),
];

const OPTIONS = {
  brand: ['', 'Toyota', 'Daihatsu', 'Honda', 'Porsche', 'Proton', 'Perodua'],
  model: ['', 'Alphard', 'Move', 'Move Canbus', 'CR-V', 'City', '911', 'Unlisted Thing', 'Vios'],
  variant: ['', 'SC', 'g'],
  bodyType: [null, ['Sedan'], ['MPV'], ['SUV'], ['Hatchback'], ['Coupe'], ['SUV', 'MPV'], ['Sedan', 'Hatchback', 'Coupe']],
  state: ['', 'Selangor', 'Johor', 'Penang'],
  minPrice: [0, 50000, 100000, 200000],
  maxPrice: [0, 60000, 150000, 300000, 1000000],
  financing: ['', 'loan'],
  yearFrom: [null, 2020, 2021],
  yearTo: [null, 2020],
  mileageMax: [null, 20000, 50000],
  hotDeals: [false, true],
  condition: ['', 'used', 'recon'],
  transmission: ['', 'Auto', 'Manual'],
  fuelType: ['', 'Petrol', 'Diesel'],
  colour: ['', 'White', 'Black'],
  sellerType: ['', 'dealer', 'agent', 'private'],
  area: ['', 'Johor Bahru', 'Sungai Jawi', 'Wilayah Persekutuan'],
  drive: ['', 'FWD', '4WD', 'AWD'],
};
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
function randomFilters(density) {
  const f = { q: '' };
  for (const [k, vals] of Object.entries(OPTIONS)) f[k] = rnd() < density ? pick(vals) : vals[0];
  return f;
}

// ── 1. Golden: the new chain sends exactly the old calls ──
let golden = 0;
for (const isMarketplace of [true, false]) {
  for (let i = 0; i < 1500; i++) {
    const f = randomFilters(0.35);
    f.q = pick(['', '', 'alphard', 'g82 white', 'bucket seats', 'x50, (proton)']);
    // Added after the old chain was frozen: checked in sections 2 and 6.
    delete f.area; delete f.drive;
    // The old page took ONE body type; a multi-pick is new, so it is checked in section 4 instead.
    if (f.bodyType?.length > 1) f.bodyType = f.bodyType.slice(0, 1);
    const old = LEGACY(recorder(), { ...f, bodyType: f.bodyType?.[0] || '', isMarketplace, tenantId: 'd1' }).calls;
    let nq = applyScope(recorder(), { isMarketplace, dealerId: 'd1' });
    nq = applySearch(nq, f.q);
    nq = applyFilters(nq, f, { isMarketplace });
    assert.deepEqual(nq.calls, old, `query changed for ${JSON.stringify(f)} (market ${isMarketplace})`);
    golden++;
  }
}

// ── 2. Parity: the query's rows === the rows matches() keeps ──
const scoped = (isMarketplace) => runQuery(applyScope(recorder(), { isMarketplace, dealerId: 'd1' }).calls, ROWS);
let parity = 0;
for (const isMarketplace of [true, false]) {
  const base = scoped(isMarketplace);
  for (let i = 0; i < 4000; i++) {
    const f = randomFilters(i % 2 ? 0.25 : 0.6);
    const viaDb = runQuery(applyFilters(recorder(), f, { isMarketplace }).calls, base).map((r) => r.id);
    const viaRow = base.filter((r) => matches(r, f, { isMarketplace })).map((r) => r.id);
    assert.deepEqual(viaRow, viaDb, `browser and database disagree for ${JSON.stringify(f)} (market ${isMarketplace})`);
    parity++;
  }
}

// ── 3. Facets: each count = the count after picking that option ──
for (let i = 0; i < 800; i++) {
  const isMarketplace = i % 2 === 0;
  const f = randomFilters(0.3);
  const fc = facetCounts(ROWS, f, { isMarketplace });
  assert.equal(fc.total, countWhere(ROWS, f, { isMarketplace }));
  for (const [k, n] of Object.entries(fc.bodyType)) assert.equal(n, countWhere(ROWS, { ...f, bodyType: [k] }, { isMarketplace }), 'body ' + k);
  for (const [k, n] of Object.entries(fc.brand)) assert.equal(n, countWhere(ROWS, { ...f, brand: k, model: '', variant: '' }, { isMarketplace }), 'brand ' + k);
  for (const [k, n] of Object.entries(fc.transmission)) assert.equal(n, countWhere(ROWS, { ...f, transmission: k }, { isMarketplace }), 'tx ' + k);
  for (const [k, n] of Object.entries(fc.condition)) assert.equal(n, countWhere(ROWS, { ...f, condition: k }, { isMarketplace }), 'cond ' + k);
  // A new state drops the area picked under the old one, so its count leaves the area out.
  for (const [k, n] of Object.entries(fc.state)) assert.equal(n, countWhere(ROWS, { ...f, state: k, area: '' }, { isMarketplace }), 'state ' + k);
  for (const [k, n] of Object.entries(fc.fuelType)) assert.equal(n, countWhere(ROWS, { ...f, fuelType: k }, { isMarketplace }), 'fuel ' + k);
  for (const [k, n] of Object.entries(fc.model)) {
    assert.equal(n, countWhere(ROWS, { ...f, model: k, variant: '' }, { isMarketplace }), 'model ' + k);
    // ...and the database agrees too.
    const viaDb = runQuery(applyFilters(recorder(), { ...f, model: k, variant: '' }, { isMarketplace }).calls, scoped(isMarketplace)).length;
    assert.equal(n, viaDb, 'model (db) ' + k);
  }
}

// ── 4. The cases people will ask about, spelled out ──
const M = { isMarketplace: true };
const ids = (f, o = M) => ROWS.filter((r) => matches(r, f, o)).map((r) => r.model);
assert.deepEqual(ids({ brand: 'Toyota', model: 'Alphard' }), ['ALPHARD 2.5L', 'Alphard', 'alphard'], 'every Alphard spelling');
assert.deepEqual(ids({ brand: 'Daihatsu', model: 'Move' }), ['Move'], '"Move" leaves "Move Canbus" out');
assert.deepEqual(ids({ brand: 'Daihatsu', model: 'Move Canbus' }), ['Move Canbus', 'MOVE CANBUS X']);
assert.deepEqual(ids({ brand: 'Honda', model: 'CR-V' }), ['CRV 1.5', 'CR-V'], 'CRV spelled without the dash');
assert.deepEqual(ids({ transmission: 'Auto', bodyType: ['MPV'] }), ['ALPHARD 2.5L', 'Alphard', 'alphard', 'Vellfire 2.5'], 'Auto/Automatic/AT');
assert.ok(!ids({ maxPrice: 300000 }).includes('alphard'), 'no price = out of any price filter');
assert.deepEqual(ids({ sellerType: 'private' }), ['CR-V']);
assert.deepEqual(ids({ sellerType: 'agent' }), ['City', null], 'agent = salesman not private, NULL type too');
assert.ok(!ids({ sellerType: 'dealer' }).includes('Myvi'), 'NULL seller_role is not a dealer (SQL neq)');
assert.equal(ids({ sellerType: 'private' }, { isMarketplace: false }).length, ROWS.length, 'seller filter is marketplace only');
assert.ok(ids({ colour: 'White' }).includes('ALPHARD 2.5L') && ids({ colour: 'White' }).includes('X50'), 'colour is a case-insensitive contains');

// Body type multi-pick: SUV or MPV, never a car with no body type; two types = one IN call.
assert.deepEqual(ids({ bodyType: ['SUV', 'MPV'], brand: 'Honda' }), ['CRV 1.5', 'CR-V']);
assert.ok(!ids({ bodyType: ['Sedan', 'SUV', 'MPV', 'Hatchback', 'Coupe'] }).includes('City'), 'NULL body type is in no list');
assert.deepEqual(applyFilters(recorder(), { bodyType: ['SUV', 'MPV'] }, M).calls, [['in', 'body_type', ['SUV', 'MPV']]]);
assert.deepEqual(applyFilters(recorder(), { bodyType: ['SUV'] }, M).calls, [['eq', 'body_type', 'SUV']], 'one type = the old eq');

// Porsche "992 GT3" resolves to 911 for grouping, but the 911 filter does not match it: the
// model count must follow the FILTER (1), not the grouping (2), or it promises a missing car.
const porsche = facetCounts(ROWS, { brand: 'Porsche' }, M).model;
assert.equal(porsche['911'], countWhere(ROWS, { brand: 'Porsche', model: '911' }, M));

// Leaving brand out of a count leaves the model under it out too.
assert.equal(countWhere(ROWS, { brand: 'Toyota', model: 'Alphard' }, { ...M, skip: 'brand' }), ROWS.length);
// A price group skip leaves BOTH ends out.
assert.equal(countWhere(ROWS, { minPrice: 100000, maxPrice: 200000 }, { ...M, skip: 'price' }), ROWS.length);
// No-price note counts the cars a price filter hides.
assert.equal(facetCounts(ROWS, { maxPrice: 300000 }, M).noPrice, 1);

// ── 5. readFilters cleans the URL exactly like the page used to ──
const STEPS = [{ value: '', label: 'Any' }, { value: '100000', label: 'RM 100k' }, { value: '300000', label: 'RM 300k' }];
const rf = readFilters(new URLSearchParams('brand=Toyota&body_type=MPV&max_price=300000&min_price=123&transmission=Auto&hot_deals=true&year_from=1800&model=Al%25phard&q=al_ph%25ard&seller_type=hacker'), STEPS);
assert.equal(rf.brand, 'Toyota');
assert.deepEqual(rf.bodyType, ['MPV'], 'one type is a list of one');
const bt = (v) => readFilters(new URLSearchParams('body_type=' + encodeURIComponent(v)), STEPS).bodyType;
assert.deepEqual(bt('MPV,SUV,MPV,Spaceship'), ['SUV', 'MPV'], 'unknown + repeats dropped, BODY_TYPES order');
assert.equal(bt('Spaceship'), null, 'nothing valid = no filter');
assert.equal(bt(''), null);
assert.equal(rf.maxPrice, 300000);
assert.equal(rf.minPrice, null, 'a price that is not a step is dropped');
assert.equal(rf.transmission, 'Auto');
assert.equal(rf.hotDeals, true);
assert.equal(rf.yearFrom, null);
assert.equal(rf.model, 'Alphard', 'LIKE wildcards stripped');
assert.equal(rf.q, 'alphard');
assert.equal(rf.sellerType, null);
assert.deepEqual(Object.keys(TX_VALUES), ['Auto', 'Manual']);
assert.equal(toggleBodyType(null, 'MPV'), 'MPV');
assert.equal(toggleBodyType(['MPV'], 'SUV'), 'SUV,MPV', 'kept in BODY_TYPES order');
assert.equal(toggleBodyType('SUV,MPV', 'SUV'), 'MPV', 'the panel draft text works too');
assert.equal(toggleBodyType(['MPV'], 'MPV'), '', 'last one off = no filter');

// ── 6. One filter at a time: each search field, picked alone, narrows the list by itself ──
// The link the advanced search builds for one pick -> readFilters -> database query and browser
// count. Every case must keep some cars, drop some, and agree on both sides.
const ALONE = {
  condition: 'recon', brand: 'Honda', model: 'brand=Toyota&model=Alphard', variant: 'brand=Toyota&model=Alphard&variant=SC',
  state: 'Johor', area: 'Johor Bahru', min_price: '100000', max_price: '100000', year_from: '2021', year_to: '2020',
  mileage_max: '20000', seller_type: 'private', transmission: 'Manual', body_type: 'SUV', fuel_type: 'Diesel',
  drive: '4WD', colour: 'Black',
};
let alone = 0;
for (const [param, value] of Object.entries(ALONE)) {
  const link = value.includes('=') ? value : `${param}=${encodeURIComponent(value)}`;
  const f = readFilters(new URLSearchParams(link), PRICE_STEPS_FINE);
  const viaDb = runQuery(applyFilters(recorder(), f, M).calls, scoped(true)).map((r) => r.id);
  const viaRow = scoped(true).filter((r) => matches(r, f, M)).map((r) => r.id);
  assert.ok(applyFilters(recorder(), f, M).calls.length > 0, `${param} alone sends no query`);
  assert.deepEqual(viaRow, viaDb, `${param} alone: counts and grid disagree`);
  assert.ok(viaDb.length > 0 && viaDb.length < scoped(true).length, `${param} alone did not narrow (${viaDb.length})`);
  alone++;
}
assert.equal(readFilters(new URLSearchParams('drive=Spaceship'), PRICE_STEPS_FINE).drive, null);

console.log(`showroomFilters: ${alone} single-filter cases, ${golden} golden queries, ${parity} parity checks, facets + named cases OK`);
