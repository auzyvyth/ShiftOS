// npm run test:sellerstub - a buyer sign-in must not undo a half-finished seller sign-up.
import assert from 'node:assert/strict';
import { choseToSell } from '../src/utils/sellerStub.js';

assert.equal(choseToSell({ role: 'salesman' }, {}), true);
assert.equal(choseToSell({ role: 'dealer' }, { account_type: 'dealer' }), true);
assert.equal(choseToSell({ role: 'dealer', ic_last4: '1234' }, {}), true);
assert.equal(choseToSell({ role: 'dealer', phone: '+60123456789' }, null), true);
assert.equal(choseToSell({ role: 'dealer', full_name: 'From Google' }, {}), false); // old default row
assert.equal(choseToSell({ role: 'buyer' }, { account_type: 'salesman' }), false);
assert.equal(choseToSell(null, {}), false);

console.log('sellerStub: all cases pass');
