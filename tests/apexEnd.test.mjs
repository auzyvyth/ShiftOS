// APEX-END: when Drevo disconnects a seller's social accounts. Run: npm run test:apexend
import assert from 'node:assert/strict';
import { endedView, disconnectDue, KEEP_DAYS } from '../supabase/functions/_shared/apexEnd.js';

const now = Date.parse('2027-02-10T00:00:00Z');
const ago = (days) => new Date(now - days * 86400000).toISOString();
const seller = { role: 'salesman', deleted_at: null };

assert.equal(KEEP_DAYS, 7);
assert.equal(endedView(ago(-3), now), null, 'paid up');
assert.equal(endedView(undefined, now), null, 'never bought');
assert.equal(endedView('nonsense', now), null);
assert.equal(endedView(ago(2), now).disconnect_on, ago(-5), 'seven days after it ended');

assert.equal(disconnectDue(seller, ago(-1), now), null, 'paid up stays');
assert.equal(disconnectDue(seller, ago(6.9), now), null, 'still inside the 7 days');
assert.equal(disconnectDue(seller, ago(7), now), 'ended');
assert.equal(disconnectDue(seller, undefined, now), null, 'no record: left alone');
assert.equal(disconnectDue({ role: 'superadmin', deleted_at: null }, ago(90), now), null);
assert.equal(disconnectDue({ role: 'salesman', deleted_at: ago(0) }, ago(-20), now), 'deleted');
assert.equal(disconnectDue(null, ago(-20), now), 'deleted');

console.log('apexEnd: ok');
