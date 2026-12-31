// OFFER-NOTE: which ended offers stay public, and the words. Run: node tests/offerNote.test.mjs
import assert from 'node:assert/strict';
import { stillShown, offerNote, hasEnded } from '../src/utils/offerNote.js';
import { publicPromos, activePromos, findPublicOffer, findOffer, untilLabel } from '../src/utils/pageSite.js';
import { urgencyWords } from '../src/utils/offerUrgency.js';

assert.equal(stillShown('2026-12-31', '2026-12-31'), true);
assert.equal(stillShown('2026-12-31', '2027-01-07'), true);
assert.equal(stillShown('2026-12-31', '2027-01-08'), false);
assert.equal(stillShown('2026-12-30', '2027-01-01'), false);
assert.equal(stillShown('2027-01-31', '2027-01-08'), true);
assert.equal(hasEnded('2026-12-31', '2026-12-31'), false);

assert.match(offerNote('2026-12-31', '2026-12-31'), /may have expired/);
assert.equal(offerNote('2026-12-31', '2027-01-01'), 'This offer ended on 31 Dec. Please confirm with the seller.');
assert.equal(offerNote('2026-12-31', '2027-01-01', 'ms'), 'Tawaran ini tamat pada 31 Dis. Sila sahkan dengan penjual.');

const site = { promos: [{ model: 'X50', until: '2026-12-31', tag: 'last' }] };
assert.equal(publicPromos(site, '2027-01-02').length, 1);
assert.equal(activePromos(site, '2027-01-02').length, 0); // the dashboard still sees it as ended
assert.ok(findPublicOffer(site, 'x50', '2027-01-02'));
assert.equal(findOffer(site, 'x50', '2027-01-02'), null);
assert.equal(publicPromos(site, '2027-01-08').length, 0);
assert.equal(urgencyWords(site.promos[0], '2027-01-02'), null);
assert.equal(untilLabel('2026-12-31', '2027-01-02'), 'Ended 31 Dec');
assert.equal(untilLabel('2026-12-31', '2026-12-31'), 'Ends today');
console.log('offerNote: ok');
