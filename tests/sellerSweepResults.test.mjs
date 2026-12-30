// What the 15-minute run writes down (POST-ALERT + old sold posts, 2026-12-30): a partly failed
// post ends 'failed' with one alert, and a sold car's Facebook post comes down however old it is.
// Fake database and fake Zernio: nothing real is posted or removed.
// Needs Node's type stripping: node --experimental-strip-types tests/sellerSweepResults.test.mjs
import assert from 'node:assert/strict';

const { ownerTag } = await import('../supabase/functions/_shared/zernio.ts');
const tag = await ownerTag('good', 'drevo-seller:');
const PROFILE = 'p1';
const unpublished = [];
let unpublishWorks = true;

globalThis.Deno = { env: { get: (k) => (k === 'ZERNIO_API_KEY' ? 'test' : '') } };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const old = (slug, id, extra = {}) => ({
  _id: id, tags: [tag], metadata: { slug }, createdAt: new Date(Date.now() - 90 * 86400000).toISOString(),
  platforms: [{ platform: 'facebook', status: 'published' }], ...extra,
});
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (u.includes('/api/post-photo')) return new Response('x', { status: 200, headers: { 'content-type': 'image/jpeg' } });
  if (u.includes('/profiles')) return json({ profiles: [{ _id: PROFILE, externalId: 'good' }] });
  if (u.includes('/accounts')) return json({ accounts: ['facebook', 'instagram'].map((platform) => ({ _id: 'acc-' + platform, platform, profileId: PROFILE })) });
  if (u.includes('/unpublish')) { unpublished.push(u.split('/posts/')[1].split('/')[0]); return json({}, unpublishWorks ? 200 : 500); }
  if (u.includes('/posts') && init.method === 'POST') {
    return json({ post: { _id: 'a'.repeat(24), status: 'partial', platforms: [{ platform: 'facebook', status: 'published' }, { platform: 'instagram', status: 'failed' }] } });
  }
  if (u.includes('/posts?')) {
    // Page 1 is full of other cars; the sold car's old post is on page 2.
    const page = Number(new URL(u).searchParams.get('page') || 1);
    const posts = page === 1
      ? Array.from({ length: 100 }, (_, i) => old('other-' + i, 'o' + i))
      : [old('sold-car', 'old-post'), old('sold-car', 'not-ours', { tags: ['u-someoneelse'] })];
    return json({ posts, pagination: { pages: u.includes('page=') ? 2 : 1 } });
  }
  return json({});
};

const { runSweep } = await import('../supabase/functions/zernio-seller/sweep.ts');
const PHOTO = 'https://abc.supabase.co/storage/v1/object/public/car-images/1.jpg';

async function run(queue) {
  const updates = {};
  const alerts = [];
  const table = (name) => {
    const q = { filters: {}, patch: null };
    const rows = () => {
      if (name === 'seller_social_queue') return queue;
      if (name === 'pro_subscriptions') return [{ paid_until: new Date(Date.now() + 86400000).toISOString(), accounts: 3 }];
      if (name === 'profiles') return [{ slug: 'good', role: 'salesman' }];
      if (name === 'seller_autopost_settings') return [{ enabled: true, platforms: ['facebook', 'instagram'], comment_dm: false }];
      if (name === 'car_listings') return [{ id: q.filters.id, slug: q.filters.id, status: q.filters.id === 'sold-car' ? 'sold' : 'available', dealer_id: 'good', images: [PHOTO], year: 2022, brand: 'Honda', model: 'City', selling_price: 72000 }];
      if (name === 'salesman_notifications') return alerts;
      return [];
    };
    const api = {
      select: () => api, order: () => api, limit: () => api, gte: () => api,
      eq: (k, v) => { q.filters[k] = v; return api; },
      update: (patch) => { q.patch = patch; return api; },
      insert: async (row) => { alerts.push(row); return { error: null }; },
      maybeSingle: async () => ({ data: rows()[0] || null, error: null }),
      then: (ok, bad) => {
        if (q.patch) updates[q.filters.id] = q.patch;
        return Promise.resolve({ data: rows(), error: null }).then(ok, bad);
      },
    };
    return api;
  };
  await runSweep({ from: table, rpc: async () => ({ data: null, error: { code: 'x' } }) });
  return { updates, alerts };
}
const row = (id, listing_id, kind, attempts = 0) => ({ id, seller_id: 'good', listing_id, kind, attempts, created_at: new Date().toISOString() });

let r = await run([row('r1', 'live-car', 'new')]);
assert.equal(r.updates.r1.status, 'failed');
assert.equal(r.updates.r1.error, 'partial:Instagram');
assert.equal(r.alerts.length, 1);
assert.match(r.alerts[0].body, /gagal disiarkan ke Instagram/);

r = await run([row('r2', 'sold-car', 'sold')]);
assert.deepEqual(unpublished, ['old-post'], 'a 90-day-old post on page 2 comes down, and only our own');
assert.equal(r.updates.r2.status, 'sent');

unpublishWorks = false;
r = await run([row('r3', 'sold-car', 'sold')]);
assert.equal(r.updates.r3.status, undefined, 'stays queued for another try');
assert.equal(r.alerts.length, 0);
r = await run([row('r4', 'sold-car', 'sold', 2)]);
assert.equal(r.updates.r4.status, 'failed');
assert.equal(r.updates.r4.error, 'takedown_failed');
assert.match(r.alerts[0].body, /padamkan siaran itu di Facebook/);
console.log('sellerSweepResults: ok');
