// Run: npm run test:marketing
// The rules for Drevo's own Threads posts (supabase/functions/_shared/marketingRules.js).
// Zernio accepts 501 characters for Threads without complaint, so this file is the only guard.
import assert from 'node:assert/strict';
import { checkPost, firstComment, dailyCap, slotProblem, THREADS_MAX } from '../supabase/functions/_shared/marketingRules.js';

const good = { text: 'Ramai salesman Proton taip loan kira satu-satu untuk setiap buyer. Ada cara lebih cepat.', lane: 'advisors' };
assert.equal(checkPost(good).ok, true);

// length is counted in characters, not bytes
assert.equal(checkPost({ ...good, text: 'a'.repeat(THREADS_MAX) }).ok, true);
assert.deepEqual(checkPost({ ...good, text: 'a'.repeat(THREADS_MAX + 1) }).errors, ['too_long']);
assert.equal(checkPost({ ...good, text: '\u{1F600}'.repeat(THREADS_MAX) }).ok, true);

// lane, empty
assert.ok(checkPost({ ...good, lane: 'dealers' }).errors.includes('bad_lane'));
assert.ok(checkPost({ ...good, text: '  ' }).errors.includes('empty'));

// no link or domain typed in the post; links only through the first comment
assert.ok(checkPost({ ...good, text: 'Cuba https://drevo.my sekarang' }).errors.includes('link_in_text'));
assert.ok(checkPost({ ...good, text: 'Cuba drevo.my sekarang' }).errors.includes('link_in_text'));
assert.ok(checkPost({ ...good, cta: 'see https://x.com' }).errors.includes('link_in_text'));

// phone numbers (CDP-3)
assert.ok(checkPost({ ...good, text: 'WhatsApp 012-345 6789' }).errors.includes('phone_number'));
assert.ok(checkPost({ ...good, text: 'wa.me/60123456789' }).errors.includes('phone_number'));

// brand + claims the platform does not back
assert.ok(checkPost({ ...good, text: 'Cari kereta di XDrive' }).errors.includes('brand_old_name'));
assert.ok(checkPost({ ...good, text: 'Every car is inspected' }).errors.includes('unbacked_claim'));
assert.ok(checkPost({ ...good, text: 'Verified sellers only' }).errors.includes('unbacked_claim'));
assert.ok(checkPost({ ...good, text: 'Official agent for Proton' }).errors.includes('unbacked_claim'));
assert.ok(checkPost({ ...good, text: 'Loan 100% lulus' }).errors.includes('unbacked_claim'));
assert.ok(checkPost({ ...good, text: 'Premium was RM49, now RM35' }).errors.includes('fake_was_price'));
assert.ok(checkPost({ ...good, text: 'Better than Mudah' }).errors.includes('competitor'));
assert.ok(checkPost({ ...good, text: 'Loan approved for you' }).errors.includes('loan_promise'));
// the honest price is allowed
assert.equal(checkPost({ ...good, text: 'Premium RM35 sebulan, 7 hari percuma.' }).ok, true);

// one hashtag at most
assert.equal(checkPost({ ...good, text: 'Tip #salesman' }).ok, true);
assert.ok(checkPost({ ...good, text: '#a #b' }).errors.includes('too_many_hashtags'));

// path allowlist and the first comment
assert.ok(checkPost({ ...good, path: '/admin' }).errors.includes('bad_path'));
assert.equal(checkPost({ ...good, path: '/for-salesmen' }).ok, true);
assert.equal(firstComment({ lane: 'recon', path: '/for-salesmen' }), 'https://drevo.my/for-salesmen?src=threads&c=recon');
assert.equal(firstComment({ lane: 'advisors', cta: 'Cuba percuma:', path: '/plans' }), 'Cuba percuma:\nhttps://drevo.my/plans?src=threads&c=advisors');
assert.equal(firstComment({ lane: 'advisors' }), null);

// ramp
assert.deepEqual([0, 1, 2, 3, 4, 9].map(dailyCap), [3, 5, 7, 10, 10, 10]);

// slots (Malaysia day)
const now = new Date('2026-12-06T00:00:00Z');
const at = (iso) => iso;
assert.equal(slotProblem(at('2026-12-06T01:00:00Z'), [], now, 3), null);
assert.equal(slotProblem(at('2026-12-06T00:05:00Z'), [], now, 3), 'too_soon');
assert.equal(slotProblem(at('2026-12-30T00:00:00Z'), [], now, 3), 'too_far');
assert.equal(slotProblem(at('2026-12-06T01:00:00Z'), ['2026-12-06T01:20:00Z'], now, 3), 'too_close');
assert.equal(slotProblem(at('2026-12-06T04:00:00Z'), ['2026-12-06T01:00:00Z', '2026-12-06T02:00:00Z', '2026-12-06T03:00:00Z'], now, 3), 'daily_cap');
// 2026-12-06 17:00Z is already 07 Dec in Kuala Lumpur, so it does not count against 06 Dec
assert.equal(slotProblem(at('2026-12-06T04:00:00Z'), ['2026-12-06T17:00:00Z', '2026-12-06T01:00:00Z', '2026-12-06T02:00:00Z'], now, 3), null);
assert.equal(slotProblem('nope', [], now, 3), 'bad_time');

console.log('marketing rules: ok');
