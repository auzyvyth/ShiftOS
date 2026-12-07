// Run: npm run test:bookinglead
// Guards src/utils/bookingLead.js: a dealer-confirmed booking moves a lead
// FORWARD only, and a phone match adopts a lead only when it is unambiguous.
import { bookingStageAction as a, pickPhoneMatch as p } from '../src/utils/bookingLead.js';
import assert from 'node:assert';
assert.equal(a('new'),'advance'); assert.equal(a('contacted'),'advance');
assert.equal(a('lost'),'advance'); assert.equal(a('closed_lost'),'advance');
for (const s of ['viewing_booked','test_drive','negotiating','deposit_taken','won','closed_won','weird']) assert.equal(a(s),'keep');
assert.equal(p([],'x'),null);
assert.equal(p([{id:1,buyer_name:'A'}],'B').id,1);
assert.equal(p([{id:1,buyer_name:'A'},{id:2,buyer_name:'Ali'}],' ali ').id,2);
assert.equal(p([{id:1,buyer_name:'A'},{id:2,buyer_name:'C'}],'B'),null);
console.log('ok');
import { isCarBookable } from '../src/utils/bookingLead.js';
assert.equal(isCarBookable({ status: 'available' }), true);
assert.equal(isCarBookable({ status: 'reserved' }), true);
assert.equal(isCarBookable({ status: 'sold' }), false);
assert.equal(isCarBookable({ status: 'archived' }), false);
assert.equal(isCarBookable(null), true);
console.log('bookable ok');
