import assert from 'node:assert/strict';
import { apexCars, carName, dialFill, yearFill, tabFromHash } from '../src/utils/apexPage.js';

const cars = [
  { id: 1, condition: 'recon', model: 'Alphard', variant: 'Z' },
  { id: 2, condition: 'used', model: 'Myvi' },
  { id: 3, condition: 'new', model: 'X70' },
  { id: 4, condition: 'new', is_model_card: true, model: 'Seal' },
  { id: 5, is_recon: true, model: 'Vellfire' },
];
assert.deepEqual(apexCars(cars).map((c) => c.id), [1, 2, 5]);
assert.equal(carName(cars[0]), 'Alphard Z');
assert.equal(dialFill(0, 80000), 6);
assert.equal(dialFill(200000, 80000), 100);
assert.equal(yearFill(2027, 2027), 100);
assert.equal(yearFill(2019, 2027), 6);
assert.equal(tabFromHash('#stok'), 'stock');
assert.equal(tabFromHash('#ap-calc'), 'home');
assert.equal(tabFromHash(''), 'home');
console.log('apexPage: ok');
