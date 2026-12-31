// Run: node tests/rangePick.test.mjs
import assert from 'node:assert/strict';
import { rangePick } from '../src/utils/rangePick.js';

const price = (v, end, x) => rangePick(v, end, x);
const year = (v, end, x) => rangePick(v, end, x, { sameOk: true });

// A first pick leaves the other end alone.
assert.deepEqual(price({ lo: '', hi: '' }, 'lo', '50000'), { lo: '50000', hi: '' });
// A new minimum at or above the old maximum clears the maximum (values come in as numbers or text).
assert.deepEqual(price({ lo: '', hi: 50000 }, 'lo', '50000'), { lo: '50000', hi: '' });
assert.deepEqual(price({ lo: '', hi: 90000 }, 'lo', '50000'), { lo: '50000', hi: 90000 });
// A new maximum at or below the minimum clears the minimum.
assert.deepEqual(price({ lo: '80000', hi: '' }, 'hi', '40000'), { lo: '', hi: '40000' });
// "No min" / "No max" never clear the other end.
assert.deepEqual(price({ lo: '80000', hi: 90000 }, 'lo', ''), { lo: '', hi: 90000 });
assert.deepEqual(price({ lo: '80000', hi: 90000 }, 'hi', ''), { lo: '80000', hi: '' });
// Years may be the same on both ends; only a crossed pair clears.
assert.deepEqual(year({ lo: '2020', hi: '' }, 'hi', '2020'), { lo: '2020', hi: '2020' });
assert.deepEqual(year({ lo: '', hi: '2018' }, 'lo', '2020'), { lo: '2020', hi: '' });
assert.deepEqual(year({ lo: '2020', hi: '' }, 'hi', '2018'), { lo: '', hi: '2018' });

console.log('rangePick ok');
