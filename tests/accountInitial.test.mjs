// npm run test:accountinitial — the letter in the header's account icon (src/utils/accountInitial.js).
import assert from 'node:assert/strict';
import { initialFor } from '../src/utils/accountInitial.js';

assert.equal(initialFor('airy motor', 'x@y.my'), 'A');
assert.equal(initialFor('  siti ', ''), 'S');
assert.equal(initialFor('', 'buyer@example.com'), 'B');
assert.equal(initialFor(null, null), '');
assert.equal(initialFor('', ''), '');
assert.equal(initialFor('😀 Ali', ''), '');      // not a letter: the person icon shows
assert.equal(initialFor('9 Auto', ''), '9');
assert.equal(initialFor('élan', ''), 'É');
console.log('accountInitial: all passed');
