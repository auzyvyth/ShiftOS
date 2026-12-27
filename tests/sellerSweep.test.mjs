// HARDEN: the 15-minute posting run must survive one seller (or one car) throwing.
// Runs supabase/functions/zernio-seller/sweep.ts with a fake database and a fake Zernio.
// Needs Node's type stripping: node --experimental-strip-types tests/sellerSweep.test.mjs
import assert from 'node:assert/strict';

globalThis.Deno = { env: { get: (k) => (k === 'ZERNIO_API_KEY' ? 'test' : '') } };
// Zernio: the "bad" seller's profile lookup times out, everyone else has no accounts.
globalThis.fetch = async (url) => {
  if (String(url).includes('externalId=bad')) throw Object.assign(new Error('timed out'), { name: 'TimeoutError' });
  const body = String(url).includes('/profiles') ? { profiles: [] } : {};
  return new Response(JSON.stringify(body), { status: 200 });
};

const { runSweep } = await import('../supabase/functions/zernio-seller/sweep.ts');

const now = new Date().toISOString();
const old = new Date(Date.now() - 3 * 86400000).toISOString();
const car = (id) => ({ id, slug: id, status: 'available', dealer_id: 'good', images: [], new_car_model_id: id === 'card' ? 'm1' : null });
const queue = [
  { id: 'r1', seller_id: 'bad', listing_id: 'a', kind: 'new', attempts: 0, created_at: now },
  { id: 'r2', seller_id: 'bad', listing_id: 'b', kind: 'new', attempts: 4, created_at: old },
  { id: 'r3', seller_id: 'good', listing_id: 'c', kind: 'new', attempts: 0, created_at: now },
  { id: 'r4', seller_id: 'free', listing_id: 'd', kind: 'new', attempts: 0, created_at: now },
  { id: 'r5', seller_id: 'good', listing_id: 'card', kind: 'new', attempts: 0, created_at: now },
];
const updates = {};
function table(name) {
  const q = { filters: {}, patch: null };
  const rows = () => {
    if (name === 'seller_social_queue') return queue;
    // Paid Pro for every seller but 'free' (the paywall: context.ts sellerAccess).
    if (name === 'pro_subscriptions') return q.filters.user_id === 'free' ? [] : [{ paid_until: new Date(Date.now() + 86400000).toISOString(), accounts: 3 }];
    if (name === 'profiles') return [{ slug: q.filters.id, role: 'salesman' }];
    if (name === 'seller_autopost_settings') return [{ enabled: true, platforms: ['facebook'] }];
    if (name === 'car_listings') return [car(q.filters.id)];
    return [];
  };
  const api = {
    select: () => api, order: () => api, limit: () => api, gte: () => api,
    eq: (k, v) => { q.filters[k] = v; return api; },
    update: (patch) => { q.patch = patch; return api; },
    insert: async () => ({ error: null }),
    maybeSingle: async () => ({ data: rows()[0] || null, error: null }),
    then: (ok, bad) => {
      if (q.patch) updates[q.filters.id] = q.patch;
      return Promise.resolve({ data: rows(), error: null }).then(ok, bad);
    },
  };
  return api;
}
const admin = { from: table, rpc: async () => ({ data: null, error: { code: 'x' } }) };

const out = await runSweep(admin);
assert.equal(updates.r1?.attempts, 1, 'a fresh row of the failing seller stays queued');
assert.equal(updates.r1?.status, undefined);
assert.equal(updates.r2?.status, 'failed', 'a row older than 2 days gives up');
assert.equal(updates.r3?.status, 'skipped', 'the next seller is still handled');
assert.equal(updates.r3?.error, 'no_account');
assert.equal(updates.r4?.error, 'not_allowed', 'a seller without Pro posts nothing');
assert.equal(updates.r5?.error, 'model_card', 'a new-model catalogue card is never posted');
assert.equal(out.seen, 5);
console.log('sellerSweep: ok');
