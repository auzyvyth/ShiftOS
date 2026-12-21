// MULTI-BRAND (owner, 2026-12-21): a seller sells up to 4 new-car brands.
// Run: npm run test:sellerbrands
import assert from 'node:assert/strict';
import { sellerBrands, addCardsArgs, MAX_SELLER_BRANDS } from '../src/utils/newCars.js';
import { sellsToDb } from '../src/utils/sellsHow.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`  ok  ${name}`); };

ok('the most is 4 brands', () => assert.equal(MAX_SELLER_BRANDS, 4));

ok('no list yet (before the migration): the main brand alone', () => {
  assert.deepEqual(sellerBrands({ new_car_brand: 'Jetour' }), ['Jetour']);
  assert.deepEqual(sellerBrands({ new_car_brand: null }), []);
  assert.deepEqual(sellerBrands(null), []);
});

ok('a list wins, in order, without repeats or blanks', () => {
  assert.deepEqual(sellerBrands({ new_car_brand: 'Jetour', new_car_brands: ['Jetour', 'Hyundai', '', 'Hyundai'] }), ['Jetour', 'Hyundai']);
});

ok('an empty list falls back to the main brand', () => {
  assert.deepEqual(sellerBrands({ new_car_brand: 'Proton', new_car_brands: [] }), ['Proton']);
});

ok('cards for the main brand: no p_brand (works on the old database function)', () => {
  assert.deepEqual(addCardsArgs(['Saga'], 'Proton', { new_car_brand: 'Proton' }), { p_models: ['Saga'] });
  assert.deepEqual(addCardsArgs(['Saga'], '', { new_car_brand: 'Proton' }), { p_models: ['Saga'] });
});

ok('cards for another of their brands: p_brand names it', () => {
  assert.deepEqual(addCardsArgs(['Staria'], 'Hyundai', { new_car_brand: 'Jetour' }), { p_models: ['Staria'], p_brand: 'Hyundai' });
});

ok('signup with one brand sends only new_car_brand', () => {
  assert.deepEqual(sellsToDb(['new_car'], 'Toyota'), { seller_type: 'new_car', new_car_brand: 'Toyota' });
  assert.deepEqual(sellsToDb(['broker', 'new_car'], ['Toyota']), { seller_type: 'broker', new_car_brand: 'Toyota' });
});

ok('signup with several brands: the first is the main brand, all go in the list', () => {
  assert.deepEqual(sellsToDb(['broker', 'new_car'], ['Jetour', 'Hyundai']),
    { seller_type: 'broker', new_car_brand: 'Jetour', new_car_brands: ['Jetour', 'Hyundai'] });
});

ok('broker only or private: no brand at all', () => {
  assert.deepEqual(sellsToDb(['broker'], ['Jetour', 'Hyundai']), { seller_type: 'broker', new_car_brand: null });
  assert.deepEqual(sellsToDb(['private'], 'Jetour'), { seller_type: 'private', new_car_brand: null });
});

console.log(`sellerBrands: ${n} passed`);
