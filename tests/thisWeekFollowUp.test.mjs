// Run: npm run test:thisweek
// CRM-FLOW-1 #7: a follow-up date the seller set and missed lands on "This week".
// The rule itself is followUpLapsed (src/lib/leadsHelpers.js, test:followup);
// this guards that the call list uses it and ranks it as the seller's own promise.
import { buildThisWeek } from '../src/utils/thisWeek.js';

let pass = 0;
const fails = [];
const eq = (a, e, label) => (a === e ? pass++ : fails.push(`${label}\n    expected: ${e}\n    actual:   ${a}`));
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();

const base = { stage: 'negotiating', buyer_name: 'Aina Rahman', phone: '60123456789', created_at: daysAgo(40) };
const missed = { ...base, id: 'm', last_contacted_at: daysAgo(10), follow_up_at: daysAgo(6) };
const kept = { ...base, id: 'k', last_contacted_at: daysAgo(1), follow_up_at: daysAgo(6) };
const later = { ...base, id: 'f', last_contacted_at: daysAgo(1), follow_up_at: daysAgo(-3) };

const rows = buildThisWeek({ leads: [missed, kept, later] });
const row = (id) => rows.find((r) => r.leadId === id);

eq(row('m')?.kind, 'follow_up', 'a missed follow-up is its own row');
eq(row('m')?.rank, 1, 'ranked with the seller\'s reminders, above going quiet');
eq((row('m')?.also || []).length, 1, 'going quiet rides along on the same row, one human = one call');
eq(row('k'), undefined, 'a follow-up kept by a later contact is not listed');
eq(row('f'), undefined, 'a follow-up still in the future is not listed');
eq(/\d/.test(row('m')?.message.replace(/Hi Aina/, '') || ''), false, 'the draft quotes no number');

const won = buildThisWeek({ leads: [{ ...missed, stage: 'won' }] });
eq(won.length, 0, 'a won lead never shows');

const never = buildThisWeek({ leads: [{ ...base, id: 'n', stage: 'new', last_contacted_at: null, created_at: daysAgo(5), follow_up_at: daysAgo(2) }] });
eq(never[0]?.kind, 'never_replied', 'never replied still outranks a missed follow-up');

if (fails.length) { console.error(`thisWeek: ${pass} passed, ${fails.length} FAILED\n\n${fails.join('\n\n')}`); process.exit(1); }
console.log(`thisWeek: ${pass} passed`);
