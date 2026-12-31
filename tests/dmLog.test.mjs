// DM-LOG (2026-12-30): what the seller is shown from Zernio's send log. `npm run test:dmlog`.
import assert from 'node:assert/strict';
import { pickAutomations, shapeDmLog, LOG_AUTOMATIONS } from '../supabase/functions/_shared/dmLog.js';

const rows = [
  { automation_id: 'a1', platform: 'facebook', listing_id: 'c1' },
  { automation_id: 'a2', platform: 'instagram', listing_id: 'c2' },
  { automation_id: 'a3', platform: 'facebook', listing_id: null },
];
const stats = new Map([['a1', { dmsSent: 2, dmsFailed: 1 }], ['a2', { dmsSent: 0, dmsFailed: 0 }], ['a3', undefined]]);
assert.deepEqual(pickAutomations(rows, stats).map((r) => r.automation_id), ['a1', 'a3'], 'silent ones are not read');
assert.equal(pickAutomations(Array.from({ length: 40 }, (_, i) => ({ automation_id: String(i) })), new Map()).length, LOG_AUTOMATIONS);

const logs = new Map([['a1', [
  { createdAt: '2026-12-29T01:00:00Z', status: 'sent', commenterUsername: 'sample_buyer', commentText: 'harga?' },
  { createdAt: '2026-12-30T01:00:00Z', status: 'failed', commenterName: 'Sample', error: 'window closed' },
]]]);
const out = shapeDmLog(rows, stats, logs, [{ id: 'c1', year: 2022, brand: 'Honda', model: 'City' }]);
assert.equal(out.sent, 2);
assert.equal(out.failed, 1);
assert.equal(out.entries[0].status, 'failed', 'newest first');
assert.equal(out.entries[0].reason, 'window closed');
assert.equal(out.entries[1].name, 'sample_buyer');
assert.equal(out.entries[1].car, '2022 Honda City');
assert.ok(!JSON.stringify(out).includes('harga?'), 'the comment itself is never passed on');
console.log('dmLog: ok');
