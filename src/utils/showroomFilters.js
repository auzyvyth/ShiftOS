// ONE definition of every showroom filter (/showroom and a dealer's /cars).
//
// Each filter is written ONCE here and read two ways:
//   - applyFilters(query, f)  narrows the Supabase query that loads the grid;
//   - matches(row, f)         tests one car row in the browser, for the live counts
//                             ("SUV (36)", "Show 77 cars", "Remove Sedan: 12 cars").
// The two must always agree, or a count promises cars the grid then does not show.
// `npm run test:showroomfilters` runs both over the same rows and fails on any difference.
//
// Plain rules that bite:
//   - Free-text search (q) is NOT tested in the browser. It runs on the server inside the
//     one fetch the counts are made from (applySearch), so every count already has it.
//   - SQL NULL rules are copied on purpose: a car with no price drops out of any price
//     filter, a car with no seller_role drops out of "Dealer". Do not "fix" one side only.
//   - Brand, body type, etc. come in already cleaned by the marketplaceConfig sanitisers
//     (readFilters). Never re-declare a whitelist here.
import {
  sanitizeBrand, sanitizeBodyTypes, sanitizeTransmission, sanitizeFinancing, sanitizeState,
  sanitizeYear, sanitizeQ, sanitizeCondition, sanitizeMileageMax, sanitizeFuelType,
  sanitizeColour, sanitizeSellerType, sanitizeStr, sanitizePrice, sanitizeDrive,
} from '../config/marketplaceConfig.js';
import { BODY_TYPES } from '../config/marketplaceConfig.js';
import { modelFilter, canonicalModel } from './modelKey.js';
import { chassisSearch } from './chassisCodes.js';

// Spellings the transmission column holds for each choice.
export const TX_VALUES = { Auto: ['Auto', 'Automatic', 'AT'], Manual: ['Manual', 'MT'] };

// The columns the browser needs to test every filter but q. Kept small: the counts fetch
// downloads one row per live car with only these. `drivetrain` is added by the counts hook once
// the column exists (utils/driveColumn.js).
export const FACET_FIELDS = 'brand,model,variant,body_type,transmission,selling_price,state,city,condition,year,mileage,is_hot_deal,fuel_type,colour,financing_type,seller_role,seller_type';

// URL param -> cleaned filter value. `priceSteps` is PRICE_STEPS (it lives in
// PriceDrumPicker.jsx, which Node tests cannot import).
export function readFilters(params, priceSteps) {
  const get = (k) => params.get(k) || '';
  return {
    brand:        sanitizeBrand(get('brand')),
    model:        sanitizeStr(get('model')),
    variant:      sanitizeStr(get('variant')),
    bodyType:     sanitizeBodyTypes(get('body_type')), // a list: ['SUV', 'MPV'], or null
    transmission: sanitizeTransmission(get('transmission')),
    state:        sanitizeState(get('state')),
    minPrice:     sanitizePrice(get('min_price'), priceSteps),
    maxPrice:     sanitizePrice(get('max_price'), priceSteps),
    financing:    sanitizeFinancing(get('financing')),
    yearFrom:     sanitizeYear(get('year_from')),
    yearTo:       sanitizeYear(get('year_to')),
    q:            sanitizeQ(get('q')),
    condition:    sanitizeCondition(get('condition')),
    mileageMax:   sanitizeMileageMax(get('mileage_max')),
    hotDeals:     get('hot_deals') === 'true',
    fuelType:     sanitizeFuelType(get('fuel_type')),
    colour:       sanitizeColour(get('colour')),
    sellerType:   sanitizeSellerType(get('seller_type')),
    area:         sanitizeStr(get('area')),
    drive:        sanitizeDrive(get('drive')),
  };
}

// Tap a body type on or off. `current` is the cleaned list (or the panel draft's 'SUV,MPV' text);
// the answer is the URL value: types in BODY_TYPES order, '' when none is left.
export function toggleBodyType(current, bt) {
  const list = Array.isArray(current) ? current : String(current || '').split(',').filter(Boolean);
  const next = list.includes(bt) ? list.filter((x) => x !== bt) : [...list, bt];
  return BODY_TYPES.filter((b) => next.includes(b)).join(',');
}

// Which cars the page may show at all: live, the tenant's own on a dealer site, and no
// new-car model cards on the marketplace (they live on /new-cars).
export function applyScope(query, { isMarketplace, dealerId }) {
  let q = query.in('status', ['available', 'reserved']);
  if (!isMarketplace && dealerId) q = q.eq('dealer_id', dealerId);
  if (isMarketplace) q = q.eq('is_model_card', false);
  return q;
}

// Free-text search: every word must hit the name or a free-text spec field, with
// chassis-code expansion ("g82" -> M4). Server only.
export function applySearch(query, text) {
  let q = query;
  if (!text) return q;
  text.trim().split(/\s+/).filter(Boolean).slice(0, 6).forEach((t) => {
    // Strip LIKE wildcards (% _ \) AND PostgREST filter delimiters ( , ( ) ) so a search
    // word cannot corrupt the .or() filter tree.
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
    q = q.or(parts.join(','));
  });
  return q;
}

// Filters that depend on another: leaving brand out of a count also leaves out the model
// and variant picked under it ("Honda (12)" must not stay 0 because "Alphard" is picked).
const ALSO_SKIP = { brand: ['model', 'variant'], model: ['variant'], state: ['area'] };
function skipping(skip) {
  const out = new Set();
  [].concat(skip || []).forEach((k) => { out.add(k); (ALSO_SKIP[k] || []).forEach((x) => out.add(x)); });
  return out;
}

// SQL ILIKE on one value: % = anything, _ = one character, case-insensitive, NULL never matches.
export function ilike(value, pattern) {
  if (value == null) return false;
  const re = String(pattern).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
  return new RegExp('^' + re + '$', 'is').test(String(value));
}

// The filters, each written once for the database and once for a row.
// key = the filter's name in readFilters; on = is it set; db = narrow the query; row = test one car.
// `market` = the filter only exists on the marketplace (not a dealer's own site).
export const FILTERS = [
  { key: 'brand', on: (f) => !!f.brand,
    db: (q, f) => q.eq('brand', f.brand),
    row: (c, f) => c.brand === f.brand },
  // car_listings.model is free text: one car is stored under several spellings ("ALPHARD 2.5L",
  // "Alphard"). modelFilter matches every spelling and keeps longer siblings out ("Move" must
  // not pull in "Move Canbus"). An unknown model falls back to an exact (case-insensitive) match.
  { key: 'model', on: (f) => !!f.model,
    db: (q, f) => {
      const mf = modelFilter(f.brand, f.model);
      if (!mf) return q.ilike('model', f.model);
      let out = q.or(mf.like.map((pat) => `model.ilike.${pat}`).join(','));
      for (const pat of mf.notLike) out = out.not('model', 'ilike', pat);
      return out;
    },
    row: (c, f) => {
      const mf = modelFilter(f.brand, f.model);
      if (!mf) return ilike(c.model, f.model);
      // NOT ILIKE on a NULL model is NULL in SQL, so the row drops out: same here.
      return mf.like.some((pat) => ilike(c.model, pat)) && c.model != null && !mf.notLike.some((pat) => ilike(c.model, pat));
    } },
  { key: 'variant', on: (f) => !!f.variant,
    db: (q, f) => q.ilike('variant', `%${f.variant}%`),
    row: (c, f) => ilike(c.variant, `%${f.variant}%`) },
  // A LIST (multi-pick). One type stays an eq, so a one-type link sends the same query as before.
  { key: 'bodyType', on: (f) => !!f.bodyType?.length,
    db: (q, f) => (f.bodyType.length === 1 ? q.eq('body_type', f.bodyType[0]) : q.in('body_type', f.bodyType)),
    row: (c, f) => c.body_type != null && f.bodyType.includes(c.body_type) },
  { key: 'state', on: (f) => !!f.state,
    db: (q, f) => q.eq('state', f.state),
    row: (c, f) => c.state === f.state },
  // The area is the listing's `city` text, matched whole and case-insensitively.
  { key: 'area', on: (f) => !!f.area,
    db: (q, f) => q.ilike('city', f.area),
    row: (c, f) => ilike(c.city, f.area) },
  { key: 'drive', on: (f) => !!f.drive,
    db: (q, f) => q.eq('drivetrain', f.drive),
    row: (c, f) => c.drivetrain === f.drive },
  { key: 'minPrice', group: 'price', on: (f) => !!f.minPrice,
    db: (q, f) => q.gte('selling_price', f.minPrice),
    row: (c, f) => c.selling_price != null && c.selling_price >= f.minPrice },
  { key: 'maxPrice', group: 'price', on: (f) => !!f.maxPrice,
    db: (q, f) => q.lte('selling_price', f.maxPrice),
    row: (c, f) => c.selling_price != null && c.selling_price <= f.maxPrice },
  { key: 'financing', on: (f) => !!f.financing,
    db: (q, f) => q.eq('financing_type', f.financing),
    row: (c, f) => c.financing_type === f.financing },
  { key: 'yearFrom', group: 'year', on: (f) => !!f.yearFrom,
    db: (q, f) => q.gte('year', f.yearFrom),
    row: (c, f) => c.year != null && c.year >= f.yearFrom },
  { key: 'yearTo', group: 'year', on: (f) => !!f.yearTo,
    db: (q, f) => q.lte('year', f.yearTo),
    row: (c, f) => c.year != null && c.year <= f.yearTo },
  { key: 'mileageMax', on: (f) => !!f.mileageMax,
    db: (q, f) => q.lte('mileage', f.mileageMax),
    row: (c, f) => c.mileage != null && c.mileage <= f.mileageMax },
  // One definition, shared with the marketplace grid, the hero row and get_marketplace_stats
  // (migration 20260831h). Never re-derive it from the prices.
  { key: 'hotDeals', on: (f) => !!f.hotDeals,
    db: (q) => q.eq('is_hot_deal', true),
    row: (c) => c.is_hot_deal === true },
  { key: 'condition', on: (f) => !!f.condition,
    db: (q, f) => q.eq('condition', f.condition),
    row: (c, f) => c.condition === f.condition },
  { key: 'transmission', on: (f) => !!f.transmission,
    db: (q, f) => q.in('transmission', TX_VALUES[f.transmission] || [f.transmission]),
    row: (c, f) => (TX_VALUES[f.transmission] || [f.transmission]).includes(c.transmission) },
  { key: 'fuelType', on: (f) => !!f.fuelType,
    db: (q, f) => q.eq('fuel_type', f.fuelType),
    row: (c, f) => c.fuel_type === f.fuelType },
  { key: 'colour', on: (f) => !!f.colour,
    db: (q, f) => q.ilike('colour', `%${f.colour}%`),
    row: (c, f) => ilike(c.colour, `%${f.colour}%`) },
  // seller_role is a real column on public_car_listings (anon cannot read profiles, so never
  // filter the embed). Same rule as ShowroomCard's badge: role != salesman = Dealer; a salesman
  // with seller_type 'private' = Private seller; any other salesman (null type too) = Agent.
  { key: 'sellerType', market: true, on: (f) => !!f.sellerType,
    db: (q, f) => {
      if (f.sellerType === 'agent') return q.eq('seller_role', 'salesman').or('seller_type.neq.private,seller_type.is.null');
      if (f.sellerType === 'private') return q.eq('seller_role', 'salesman').eq('seller_type', 'private');
      if (f.sellerType === 'dealer') return q.neq('seller_role', 'salesman');
      return q;
    },
    row: (c, f) => {
      if (f.sellerType === 'agent') return c.seller_role === 'salesman' && (c.seller_type == null || c.seller_type !== 'private');
      if (f.sellerType === 'private') return c.seller_role === 'salesman' && c.seller_type === 'private';
      if (f.sellerType === 'dealer') return c.seller_role != null && c.seller_role !== 'salesman';
      return true;
    } },
];

const active = (f, isMarketplace, skip) => {
  const s = skipping(skip);
  return FILTERS.filter((d) => d.on(f) && (!d.market || isMarketplace) && !s.has(d.key) && !s.has(d.group));
};

// Narrow a Supabase query by every filter that is set (not q, not scope, not sort).
export function applyFilters(query, f, { isMarketplace } = {}) {
  return active(f, isMarketplace).reduce((q, d) => d.db(q, f), query);
}

// Does this car pass every filter that is set? `skip` leaves filters out (a key such as
// 'bodyType', or a group: 'price', 'year'), which is how a facet counts "what if I picked X".
export function matches(row, f, { isMarketplace, skip } = {}) {
  if (!row) return false;
  return active(f, isMarketplace, skip).every((d) => d.row(row, f));
}

// How many cars pass every filter except `skip`, AND the extra test `pred`.
export function countWhere(rows, f, { isMarketplace, skip, pred } = {}) {
  let n = 0;
  for (const c of rows || []) if (matches(c, f, { isMarketplace, skip }) && (!pred || pred(c))) n++;
  return n;
}

// Model counts for the picked brand. Each candidate (the catalogue name of a stored spelling,
// or the spelling itself when it is not in the catalogue) is counted by RUNNING the model
// filter, not by grouping: canonicalModel also knows chassis codes ("992 GT3" -> 911) that the
// model filter does not, so a grouped count could promise a car the grid then leaves out.
function modelCounts(rows, f, isMarketplace) {
  const names = new Set();
  for (const c of rows || []) {
    if (c.brand !== f.brand || c.model == null) continue;
    const r = canonicalModel(f.brand, c.model);
    names.add(r.matched ? r.model : String(c.model).trim());
  }
  const out = {};
  for (const m of names) {
    const n = countWhere(rows, { ...f, model: m, variant: '' }, { isMarketplace });
    if (n) out[m] = n;
  }
  return out;
}

// Counts for the panel in one pass per facet: each facet leaves ITSELF out, so its options say
// how many cars picking that option would give, with every other filter kept.
export function facetCounts(rows, f, { isMarketplace } = {}) {
  const by = (skip, keyOf) => {
    const out = {};
    for (const c of rows || []) {
      if (!matches(c, f, { isMarketplace, skip })) continue;
      const k = keyOf(c);
      if (k != null && k !== '') out[k] = (out[k] || 0) + 1;
    }
    return out;
  };
  const txOf = (c) => Object.keys(TX_VALUES).find((k) => TX_VALUES[k].includes(c.transmission)) || null;
  return {
    total: countWhere(rows, f, { isMarketplace }),
    bodyType: by('bodyType', (c) => c.body_type),
    brand: by('brand', (c) => c.brand),
    model: f.brand ? modelCounts(rows, f, isMarketplace) : {},
    transmission: by('transmission', txOf),
    condition: by('condition', (c) => c.condition),
    state: by('state', (c) => c.state),
    fuelType: by('fuelType', (c) => c.fuel_type),
    // Cars a price filter always drops: no price on the listing. Shown as a note, never hidden.
    noPrice: countWhere(rows, f, { isMarketplace, skip: 'price', pred: (c) => c.selling_price == null }),
  };
}
