import assert from 'node:assert/strict';
import { safeGoogleUrl, shapeReview, pickReviews, readFailed, summaryOf, KEEP } from '../supabase/functions/_shared/googleReviews.js';

const r = (id, rating, created, extra = {}) => ({ id, platform: 'googlebusiness', accountId: 'A', rating, created, reviewer: { name: 'Sample Buyer' }, text: ' Words  kept exactly ', ...extra });

assert.equal(shapeReview(r('1', 1, '2026-12-01T00:00:00Z')).rating, 1, 'a bad review is kept');
assert.equal(shapeReview(r('1', 5, 'x')).body, ' Words  kept exactly ', 'words are not edited');
assert.equal(shapeReview(r('1', 5, 'x')).reviewed_at, null);
assert.equal(shapeReview(r('1', null, 'x')), null);
assert.equal(shapeReview(r('', 5, 'x')), null);

const picked = pickReviews([
  r('old', 5, '2026-01-01T00:00:00Z'),
  r('new', 2, '2026-12-01T00:00:00Z'),
  r('other-account', 5, '2026-12-02T00:00:00Z', { accountId: 'B' }),
  r('facebook', 5, '2026-12-02T00:00:00Z', { platform: 'facebook' }),
  r('new', 2, '2026-12-01T00:00:00Z'),
], 'A');
assert.deepEqual(picked.map((x) => x.external_id), ['new', 'old']);
assert.equal(pickReviews(Array.from({ length: 80 }, (_, i) => r(String(i), 4, '2026-01-01T00:00:00Z')), 'A').length, KEEP);

assert.equal(safeGoogleUrl('https://search.google.com/local/reviews?placeid=x'), 'https://search.google.com/local/reviews?placeid=x');
assert.equal(safeGoogleUrl('http://google.com/x'), null);
assert.equal(safeGoogleUrl('https://google.com.evil.example/x'), null);
assert.equal(safeGoogleUrl('https://evilgoogle.com/x'), null);
assert.equal(safeGoogleUrl('javascript:alert(1)'), null);
assert.equal(safeGoogleUrl('https://user@google.com/x'), null);

assert.equal(readFailed({ failedAccounts: [{ accountId: 'A' }] }, 'A'), true);
assert.equal(readFailed({ accountsSkipped: [{ accountId: 'A' }] }, 'A'), true);
assert.equal(readFailed({ failedAccounts: [] }, 'A'), false);
assert.deepEqual(summaryOf({ totalReviews: 12, averageRating: 4.6 }, {}, 'A'), { total: 12, average: 4.6 });
assert.deepEqual(summaryOf({ totalReviews: 12, averageRating: 4.6 }, { truncatedAccounts: [{ accountId: 'A' }] }, 'A'), { total: null, average: null });
assert.deepEqual(summaryOf({ totalReviews: 0, averageRating: null }, {}, 'A'), { total: 0, average: null });
console.log('googleReviews: ok');
