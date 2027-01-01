// APEX-END: the daily cleanup against a fake Zernio and database.
// Run: node --experimental-strip-types tests/apexCleanup.test.mjs (part of `npm run test:apexend`).
import assert from 'node:assert/strict';

const day = 86400000;
const now = Date.now();
const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const [ENDED, GRACE, OWNER, DELETED, PAID, NORECORD] = [1, 2, 3, 4, 5, 6].map(id);

const deleted = [];
globalThis.Deno = { env: { get: () => 'test-key' } };
globalThis.fetch = async (url, init) => {
  const u = new URL(url);
  const reply = (data) => new Response(JSON.stringify(data), { status: 200 });
  if (init.method === 'DELETE') { deleted.push(u.pathname.split('/').pop()); return reply({}); }
  if (u.pathname.endsWith('/profiles')) {
    return reply({ profiles: [
      { _id: 'drevo-own' }, // no externalId: Drevo's own pages, never looked at
      ...[ENDED, GRACE, OWNER, DELETED, PAID, NORECORD].map((s) => ({ _id: 'p' + s.slice(-1), externalId: s })),
    ] });
  }
  const pid = u.searchParams.get('profileId');
  assert.notEqual(pid, 'drevo-own', "Drevo's own accounts must never be read for cleanup");
  return reply({ accounts: [{ _id: 'acc-' + pid, platform: 'instagram', profileId: pid }] });
};

const at = (days) => new Date(now + days * day).toISOString();
const tables = {
  profiles: [
    { id: ENDED, role: 'salesman', deleted_at: null }, { id: GRACE, role: 'salesman', deleted_at: null },
    { id: OWNER, role: 'superadmin', deleted_at: null }, { id: DELETED, role: 'salesman', deleted_at: at(-1) },
    { id: PAID, role: 'salesman', deleted_at: null }, { id: NORECORD, role: 'salesman', deleted_at: null },
  ],
  pro_subscriptions: [
    { user_id: ENDED, paid_until: at(-8) }, { user_id: GRACE, paid_until: at(-6) },
    { user_id: OWNER, paid_until: at(-80) }, { user_id: DELETED, paid_until: at(20) }, { user_id: PAID, paid_until: at(20) },
  ],
};
const admin = (broken) => ({
  from: (table) => ({
    select: () => ({ in: async () => (broken === table ? { data: null, error: { code: 'x' } } : { data: tables[table], error: null }) }),
  }),
});

const { runCleanup } = await import('../supabase/functions/zernio-seller/ended.ts');

await assert.rejects(runCleanup(admin('profiles')));
await assert.rejects(runCleanup(admin('pro_subscriptions')));
assert.deepEqual(deleted, [], 'a failed read disconnects nothing');

const out = await runCleanup(admin());
assert.deepEqual(deleted.sort(), ['acc-p1', 'acc-p4'], 'only the ended and the deleted seller');
assert.equal(out.disconnected, 2);
assert.equal(out.failed, 0);

console.log('apexCleanup: ok');
