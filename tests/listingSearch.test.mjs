import assert from 'node:assert/strict';
import { EMPTY_FILTERS, filterListings, activeFilterCount, isFiltering, filterOptions, matchesQuery } from '../src/utils/listingSearch.js';

const cars = [
  { id: 1, year: 2022, brand: 'Honda', model: 'CR-V', variant: '1.5 TC-P', colour: 'White', plate_number: 'PKA 1234', selling_price: 129000, transmission: 'Auto' },
  { id: 2, year: 2019, brand: 'Honda', model: 'Civic', variant: 'Type R', colour: 'Red', selling_price: 248000, transmission: 'Manual' },
  { id: 3, year: 2021, brand: 'honda', model: 'City', selling_price: null, transmission: 'auto' },
  { id: 4, year: 2020, brand: 'Toyota', model: 'Vellfire', selling_price: 188000, transmission: 'Auto', isDealerStock: true, dealerName: 'Utama Auto' },
  // A dealer car before its full row has loaded: only the title and the dealer's name.
  { id: 5, title: '2018 Mazda CX-5', dealerName: 'Utama Auto', isDealerStock: true },
];
const ids = (f) => filterListings(cars, { ...EMPTY_FILTERS, ...f }).map((c) => c.id);

assert.deepEqual(ids({}), [1, 2, 3, 4, 5]);
assert.deepEqual(ids({ q: 'crv' }), [1]);
assert.deepEqual(ids({ q: 'cr-v white' }), [1]);
assert.deepEqual(ids({ q: 'pka1234' }), [1]);
assert.deepEqual(ids({ q: 'civic type r' }), [2]);
assert.deepEqual(ids({ q: 'honda vellfire' }), []);
assert.deepEqual(ids({ q: 'utama' }), [4, 5]);
assert.deepEqual(ids({ q: 'cx5' }), [5]);
assert.ok(matchesQuery(cars[0], '   '));
assert.deepEqual(ids({ brand: 'Honda' }), [1, 2, 3]);
assert.deepEqual(ids({ yearFrom: '2021' }), [1, 3]);
assert.deepEqual(ids({ priceMin: '150,000' }), [2, 4]);
assert.deepEqual(ids({ priceMax: 'RM 130000' }), [1]);
assert.deepEqual(ids({ priceMin: 'abc' }), [1, 2, 3, 4, 5]);
assert.deepEqual(ids({ transmission: 'Auto' }), [1, 3, 4]);
assert.deepEqual(ids({ dealerOnly: true }), [4, 5]);
assert.deepEqual(ids({ dealerOnly: true, q: 'vellfire' }), [4]);

assert.equal(activeFilterCount(EMPTY_FILTERS), 0);
assert.equal(activeFilterCount({ ...EMPTY_FILTERS, q: 'honda' }), 0);
assert.equal(activeFilterCount({ ...EMPTY_FILTERS, brand: 'Honda', priceMin: 'RM', dealerOnly: true }), 2);
assert.equal(isFiltering(EMPTY_FILTERS), false);
assert.equal(isFiltering({ ...EMPTY_FILTERS, q: ' x ' }), true);

assert.deepEqual(filterOptions(cars), { brands: ['Honda', 'Toyota'], years: [2022, 2021, 2020, 2019].map(String), transmissions: ['Auto', 'Manual'] });
console.log('listingSearch: all passed');
