// The fine price steps (src/utils/priceSteps.js): shape, order, and that every step of the short
// list (PRICE_STEPS, read from its file as text: Node cannot import .jsx) is also a fine step,
// so no existing link or dealer-site budget button loses its filter. `npm run test:pricesteps`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRICE_WHEEL_VALUES, PRICE_STEPS_FINE, priceStepLabel } from '../src/utils/priceSteps.js';

assert.equal(PRICE_WHEEL_VALUES.length, 65); // 20 + 30 + 12 + 3 (the wheel adds "No max" on top)
assert.equal(PRICE_WHEEL_VALUES[0], 5000);
assert.equal(PRICE_WHEEL_VALUES.at(-1), 3000000);
for (let i = 1; i < PRICE_WHEEL_VALUES.length; i++) assert.ok(PRICE_WHEEL_VALUES[i] > PRICE_WHEEL_VALUES[i - 1], 'rising');
assert.equal(new Set(PRICE_WHEEL_VALUES).size, PRICE_WHEEL_VALUES.length, 'no repeats');
assert.ok(PRICE_WHEEL_VALUES.includes(45000) && PRICE_WHEEL_VALUES.includes(130000) && PRICE_WHEEL_VALUES.includes(750000));
assert.deepEqual(PRICE_STEPS_FINE[0], { value: '', label: 'Any' });
assert.equal(priceStepLabel(5000), 'RM 5k');
assert.equal(priceStepLabel(1500000), 'RM 1.5M');

const src = readFileSync(new URL('../src/components/PriceDrumPicker.jsx', import.meta.url), 'utf8');
const block = src.slice(src.indexOf('export const PRICE_STEPS'), src.indexOf('];', src.indexOf('export const PRICE_STEPS')));
const short = [...block.matchAll(/value:\s*'(\d+)'/g)].map((m) => Number(m[1]));
assert.ok(short.length > 15, 'read the short list');
for (const n of short) assert.ok(PRICE_WHEEL_VALUES.includes(n), `short step ${n} is a fine step`);

console.log(`priceSteps: ${PRICE_WHEEL_VALUES.length} steps, all ${short.length} short steps included`);
