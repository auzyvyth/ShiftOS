// OFFER-UNITS: the urgency line on a brand deal offer ("Unit terhad: baki 3 unit · Tamat dalam 4 hari").
// Run: npm run test:offerurgency
import { readFileSync } from 'node:fs';
import { unitsLeft, urgencyWords, urgencyLine, UNITS_MAX, ENDING_DAYS } from '../src/utils/offerUrgency.js';
import { cleanSite, offerProblem, DB_OFFER_UNITS } from '../src/utils/pageSite.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};
const T = '2026-12-21';

// Units left
is('no offer', urgencyWords(null, T, 'ms'), null);
is('nothing to say (far end, no units)', urgencyWords({ until: '2027-01-31' }, T, 'ms'), null);
is('units ms', urgencyWords({ until: '2027-01-31', units: 3, ua: T }, T, 'ms'), { units: 'Unit terhad: baki 3 unit', ending: '' });
is('units en', urgencyWords({ until: '2027-01-31', units: 3, ua: T }, T, 'en').units, 'Limited units: 3 left');
is('get_deals shape (units_at)', urgencyWords({ until: '2027-01-31', units: 1, units_at: T }, T, 'ms').units, 'Unit terhad: baki 1 unit');
is('units 0 = none', unitsLeft({ units: 0 }), 0);
is('units over max = none', unitsLeft({ units: UNITS_MAX + 1 }), 0);
is('units not whole = none', unitsLeft({ units: 2.5 }), 0);
is('units as text from a form', unitsLeft({ units: '4' }), 4);
is('fresh count: no date', urgencyWords({ until: '2027-01-31', units: 5, ua: '2026-12-18' }, T, 'ms').units, 'Unit terhad: baki 5 unit');
is('old count says when (ms)', urgencyWords({ until: '2027-01-31', units: 5, ua: '2026-12-10' }, T, 'ms').units, 'Unit terhad: baki 5 unit (dikemas kini 10 Dis)');
is('old count says when (en)', urgencyWords({ until: '2027-01-31', units: 5, ua: '2026-12-10' }, T, 'en').units, 'Limited units: 5 left (updated 10 Dec)');

// Ending soon
is('ends today', urgencyWords({ until: T }, T, 'ms').ending, 'Tamat hari ini');
is('ends tomorrow', urgencyWords({ until: '2026-12-22' }, T, 'ms').ending, 'Tamat esok');
is('ends in 4 days', urgencyWords({ until: '2026-12-25' }, T, 'ms').ending, 'Tamat dalam 4 hari');
is('ends in 4 days en', urgencyWords({ until: '2026-12-25' }, T, 'en').ending, 'Ends in 4 days');
is('last day of the window', urgencyWords({ until: '2026-12-28' }, T, 'ms').ending, `Tamat dalam ${ENDING_DAYS} hari`);
is('outside the window', urgencyWords({ until: '2026-12-29' }, T, 'ms'), null);
is('ended = nothing', urgencyWords({ until: '2026-12-20' }, T, 'ms'), null);

// One line
is('line: both', urgencyLine(urgencyWords({ until: '2026-12-25', units: 3, ua: T }, T, 'ms')), 'Unit terhad: baki 3 unit · Tamat dalam 4 hari');
is('line: none', urgencyLine(null), '');

// Professional Malay (owner rule): no short forms
const all = ['ms'].flatMap((l) => [0, 1, 4].map((d) => urgencyLine(urgencyWords({ until: new Date(Date.parse(`${T}T00:00:00Z`) + d * 86400000).toISOString().slice(0, 10), units: 2, ua: '2026-12-01' }, T, l)))).join(' ');
is('no casual Malay', /\b(tak|dah|nak|kat|je|ni)\b/i.test(all), false);

// The gate: cleanSite keeps units only when the DB checks them; the offer sheet's check
const site = cleanSite({ promos: [{ model: 'X70', until: '2027-01-31', rebate: 3000, units: 5, ua: T }] });
is('gate: cleanSite follows DB_OFFER_UNITS', site.promos[0].units === 5, DB_OFFER_UNITS);
if (DB_OFFER_UNITS) {
  is('gate open: no day = dropped', cleanSite({ promos: [{ model: 'X70', until: '2027-01-31', units: 5 }] }).promos[0].units, undefined);
  is('gate open: 0 = dropped', cleanSite({ promos: [{ model: 'X70', until: '2027-01-31', units: 0, ua: T }] }).promos[0].units, undefined);
}
is('sheet: units 0 refused', offerProblem({ rebate: '3000', units: '0', until: '2027-01-31' }, T), `Units left is 1 to ${UNITS_MAX}.`);
is('sheet: units 100 refused', offerProblem({ rebate: '3000', units: '100', until: '2027-01-31' }, T), `Units left is 1 to ${UNITS_MAX}.`);
is('sheet: units 5 ok', offerProblem({ rebate: '3000', units: '5', until: '2027-01-31' }, T), '');
is('sheet: empty ok', offerProblem({ rebate: '3000', units: '', until: '2027-01-31' }, T), '');

// The SQL file matches the app
const sql = readFileSync(new URL('../supabase/migrations/20261224b_offer_units.sql', import.meta.url), 'utf8');
is('SQL: same units limit', new RegExp(`not between 1 and ${UNITS_MAX} then`).test(sql), true);
is('SQL: ua required with units', sql.includes("(e->>'ua') is null"), true);
is('SQL: get_deals returns units + units_at last', /variants jsonb,\s*units integer, units_at date\s*\)/.test(sql), true);
is('SQL: get_deals stays public', /grant execute on function public\.get_deals\(\) to anon, authenticated/.test(sql), true);
is('SQL: keeps the 32000 page cap', /length\(p::text\) > 32000/.test(sql), true);
is('SQL: keeps the vr check', sql.includes("(e->>'rebate')::int <> (select max("), true);
is('SQL: no phone column', /\bphone\b\s*text/.test(sql.split('returns table')[1].split(')')[0]), false);

console.log(`offerUrgency: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
