// POST-ALERT (2026-12-30): a partly failed post is not 'sent', and the seller is told once.
// `npm run test:postfail`. Fake data only; nothing is posted or sent.
import assert from 'node:assert/strict';
import { postOutcome, outcomeError, deadNetworks, alertPostFailed, failText, MAX_ALERTS_A_DAY } from '../supabase/functions/_shared/postFailures.js';

const p = (platform, status, story) => ({ platform, status, ...(story ? { story: true } : {}) });

const partial = postOutcome([p('facebook', 'published'), p('instagram', 'failed')]);
assert.deepEqual(partial, { failed: ['Instagram'], ok: ['Facebook'] });
assert.equal(outcomeError(partial), 'partial:Instagram');
assert.equal(outcomeError(postOutcome([p('facebook', 'error'), p('instagram', 'failed')])), 'platform_failed:Facebook,Instagram');
assert.equal(outcomeError(postOutcome([p('facebook', 'published'), p('tiktok', 'publishing')])), '');
// A Story that failed beside a feed post that went: partial, and the network still gets its DM reply.
const story = [p('facebook', 'published'), p('facebook', 'failed', true)];
assert.equal(outcomeError(postOutcome(story)), 'partial:Facebook Story');
assert.deepEqual(deadNetworks(story), []);
assert.deepEqual(deadNetworks([p('instagram', 'failed'), p('facebook', 'published')]), ['instagram']);

const car = { id: 'c1', year: 2022, brand: 'Honda', model: 'City' };
assert.match(failText(car, partial).body, /2022 Honda City: gagal disiarkan ke Instagram\. Facebook berjaya\./);

const rows = [];
const admin = {
  from: () => {
    const api = {
      select: () => api, eq: () => api, gte: () => api, limit: async () => ({ data: rows }),
      insert: async (row) => { rows.push(row); return { error: null }; },
    };
    return api;
  },
};
assert.equal(await alertPostFailed(admin, { sellerId: 's', car, outcome: partial }), true);
assert.equal(await alertPostFailed(admin, { sellerId: 's', car, outcome: partial }), false, 'once per car per day');
assert.equal(await alertPostFailed(admin, { sellerId: 's', car, outcome: null, what: 'takedown' }), true, 'a takedown is its own alert');
for (let i = 0; i < 5; i++) await alertPostFailed(admin, { sellerId: 's', car: { id: 'x' + i }, outcome: null });
assert.equal(rows.length, MAX_ALERTS_A_DAY, 'never more than a few a day');
assert.equal(rows[0].type, 'social_post_failed');
console.log('postFailures: ok');
