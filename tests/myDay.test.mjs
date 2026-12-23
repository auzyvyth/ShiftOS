// npm run test:myday - a month as two dates for a DATE column, whatever zone the device is in.
import assert from 'node:assert/strict';
import { monthDateRange, malaysiaDate } from '../src/utils/myDay.js';

assert.deepEqual(monthDateRange(new Date(2026, 11, 1)), { from: '2026-12-01', to: '2027-01-01' });
assert.deepEqual(monthDateRange(new Date(2026, 10, 30, 23, 59)), { from: '2026-11-01', to: '2026-12-01' }); // 30-day month
assert.deepEqual(monthDateRange(new Date(2027, 1, 1, 0, 0, 0)), { from: '2027-02-01', to: '2027-03-01' });
assert.equal(malaysiaDate(new Date('2026-12-22T17:00:00Z')), '2026-12-23'); // 1 AM on the 23rd in Malaysia

console.log('myDay: all cases pass');
