import assert from 'node:assert/strict';
import { carSizeK, REF_AR } from '../src/utils/carSize.js';

assert.equal(carSizeK(REF_AR), 1);
assert.equal(carSizeK(3.2), 1);              // longer than the reference: full width, never wider
assert.equal(carSizeK(0), 1);                // unreadable shape: leave it as before
assert.equal(carSizeK(NaN), 1);
// Same area: width x height is equal for any two shapes below the reference.
const area = (ar) => { const w = carSizeK(ar); return w * (w / ar); };
for (const ar of [1.5, 1.71, 1.96, 2.2, 2.5]) assert.ok(Math.abs(area(ar) - area(REF_AR)) < 1e-9, `area at ${ar}`);
// A taller car is narrower.
assert.ok(carSizeK(1.7) < carSizeK(2.5));
console.log('carSize: all passed');
