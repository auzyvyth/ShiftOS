// Compare page: road tax, fuel, running cost and who gets ranked.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { estimateRoadTax } from '../src/utils/roadTax.js';
import { calcRoadTaxEst, estAnnualFuel, estRunningCost } from '../src/utils/ownership.js';
import { getVerdict, strengthKeys, verdictReasons, comparePool } from '../src/utils/compareRank.js';

// Road tax: the two Peninsular scales.
assert.equal(estimateRoadTax(2000, 'Sedan'), 380);
assert.equal(estimateRoadTax(2500), 880);
assert.equal(estimateRoadTax(2000, 'SUV'), 440);
assert.equal(estimateRoadTax(1500, 'MPV'), 120);
assert.equal(estimateRoadTax(2500, 'Pickup'), 840);
assert.equal(estimateRoadTax(0, 'SUV'), null);
assert.equal(calcRoadTaxEst(1998, 'Hatchback'), 380);

// Fuel: km/L, not L/100km.
assert.equal(estAnnualFuel({ fuel_type: 'Petrol', fuel_consumption: '15.6' }).rm, 1971);
assert.equal(estAnnualFuel({ fuel_type: 'Petrol', engine_cc: 1300 }).rm, 2221);

const car = (id, o) => ({
  id, year: 2020, model: id, selling_price: 50000, mileage: 60000, engine_cc: 1500,
  fuel_type: 'Petrol', body_type: 'Sedan', state: 'Penang', condition: 'used', status: 'available', ...o,
});
const t = (k, v = {}) => `${k}:${JSON.stringify(v)}`;

// A hidden price is not RM 0: that car is not ranked, and nothing is "cheaper" than it.
const hidden = car('hidden', { selling_price: null, mileage: 10000, year: 2025 });
const a = car('a', { selling_price: 48000 });
const b = car('b', { selling_price: 90000, year: 2022, mileage: 20000 });
assert.equal(estRunningCost(hidden), null);
let v = getVerdict([hidden, a, b]);
assert.ok(!v.ranked.includes(hidden));
assert.ok(!strengthKeys(a, [hidden, a, b]).includes('cheapest'));
assert.equal(getVerdict([hidden, a]), null);

// Sold cars and new car model cards do not compete with cars for sale.
const sold = car('sold', { status: 'sold', selling_price: 1000 });
const card = car('card', { is_model_card: true, condition: 'new', mileage: 0, year: 2026 });
v = getVerdict([sold, card, a, b]);
assert.deepEqual(v.ranked.map((c) => c.id), ['a', 'b']);
assert.deepEqual(strengthKeys(sold, [sold, a, b]), []);
assert.deepEqual(strengthKeys(card, [card, a, b]), []);
assert.equal(getVerdict([sold, a]), null);
// Model cards still compare with each other.
assert.equal(comparePool([card, car('card2', { is_model_card: true })]).length, 2);

// Missing mileage is unknown, not the lowest.
const noKm = car('noKm', { mileage: null });
assert.ok(!strengthKeys(noKm, [noKm, a]).includes('lowestKm'));
assert.ok(!strengthKeys(a, [noKm, a]).includes('lowestKm'));

// Reasons never repeat the sentence around them, and the monthly gap is positive.
v = getVerdict([car('old', { year: 2015, mileage: 200000, selling_price: 40000 }), car('new', { year: 2022, mileage: 20000, selling_price: 90000 })]);
assert.match(verdictReasons(v, t), /^cmp\.rsn\.forOnly/);
assert.equal(verdictReasons(getVerdict([car('x'), car('y')]), t), '');

for (const lang of ['en', 'ms']) {
  const { cmp } = JSON.parse(fs.readFileSync(new URL(`../src/i18n/locales/${lang}.json`, import.meta.url)));
  assert.doesNotMatch(cmp.verdictRest, /compared to|berbanding/);
  for (const k of ['verdictPlain', 'notRanked', 'noVerdict', 'sold', 'newModel']) assert.ok(cmp[k], `${lang} cmp.${k}`);
}

console.log('compareRank: ok');
