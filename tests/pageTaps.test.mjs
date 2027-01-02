// Taps with no car (utils/pageTaps.js). Run: npm run test:pagetaps
import assert from 'node:assert/strict';
import { pageTaps30 } from '../src/utils/pageTaps.js';

const NOW = Date.parse('2026-12-31T04:00:00Z'); // 12:00 noon, 31 Dec, Malaysia
const asked = [];
const client = (result) => {
  const q = new Proxy({}, {
    get: (_, name) => (name === 'range'
      ? (from) => Promise.resolve(result(from))
      : (...args) => { asked.push([name, ...args]); return q; }),
  });
  return { from: (table) => { asked.push(['from', table]); return q; } };
};
const rows = [
  { id: 1, session_id: 'a', created_at: '2026-12-29T02:00:00Z' },
  { id: 2, session_id: 'a', created_at: '2026-12-31T01:00:00Z' }, // same visit, counted once
  { id: 3, session_id: 'b', created_at: '2026-12-30T17:00:00Z' }, // 1:00 AM on the 31st in Malaysia
  { id: 4, session_id: null, created_at: '2026-12-10T02:00:00Z' }, // older than 7 days: total only
];

const out = await pageTaps30(client(() => ({ data: rows })), 'ali-cars', NOW);
assert.equal(out.total, 3);
assert.deepEqual(out.daily, [0, 0, 0, 0, 1, 0, 1]);
assert.ok(asked.some(([n, c, v]) => n === 'is' && c === 'car_id' && v === null), 'only taps with no car');
assert.ok(asked.some(([n, c, v]) => n === 'eq' && c === 'salesman_slug' && v === 'ali-cars'));
console.log('ok - one per visit, Malaysian days, car taps left out');

const full = Array.from({ length: 1000 }, (_, i) => ({ id: i, session_id: `s${i}`, created_at: '2026-12-31T01:00:00Z' }));
const paged = await pageTaps30(client((from) => ({ data: from === 0 ? full : rows })), 'ali-cars', NOW);
assert.equal(paged.total, 1003);
console.log('ok - reads past 1000 rows');

const realError = console.error;
console.error = () => {};
assert.equal(await pageTaps30(client(() => ({ error: { message: 'x' } })), 'ali-cars', NOW), null);
console.error = realError;
console.log('ok - a failed read is null, not zero');

// A seller with no dealer also gets the taps on cars their per-car numbers leave out.
const mixed = [
  { id: 1, session_id: 'a', car_id: null, dealer_id: null, created_at: '2026-12-31T01:00:00Z' },
  { id: 2, session_id: 'a', car_id: 'mine', dealer_id: 'me', created_at: '2026-12-31T01:00:00Z' }, // in the per-car numbers
  { id: 3, session_id: 'a', car_id: 'stock', dealer_id: 'dealer', created_at: '2026-12-31T01:00:00Z' },
  { id: 4, session_id: 'a', car_id: 'stock', dealer_id: 'dealer', created_at: '2026-12-31T02:00:00Z' }, // same visit, same car
];
asked.length = 0;
const own = await pageTaps30(client(() => ({ data: mixed })), 'ali-cars', NOW, { counted: (r) => r.dealer_id === 'me' });
assert.equal(own.total, 2);
assert.ok(!asked.some(([n]) => n === 'is'), 'car taps are read too');
console.log('ok - taps on other cars count, own car taps are not counted twice');
