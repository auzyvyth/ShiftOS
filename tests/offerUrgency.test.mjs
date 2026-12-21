// OFFER-UNITS: the urgency line on a brand deal offer ("Stok terhad: baki 3 unit · Tamat dalam 4 hari").
// Run: npm run test:offerurgency
import { readFileSync } from 'node:fs';
import { unitsLeft, urgencyWords, urgencyLine, urgencyParts, UNITS_MAX, ENDING_DAYS, OFFER_TAGS, TAG_KEYS } from '../src/utils/offerUrgency.js';
import { cleanSite, offerProblem, DB_OFFER_UNITS, DB_OFFER_TAGS } from '../src/utils/pageSite.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};
const T = '2026-12-21';

// Units left
is('no offer', urgencyWords(null, T, 'ms'), null);
is('nothing to say (far end, no units)', urgencyWords({ until: '2027-01-31' }, T, 'ms'), null);
is('units ms', urgencyWords({ until: '2027-01-31', units: 3, ua: T }, T, 'ms'), { label: 'Stok terhad: baki 3 unit', ending: '' });
is('units en', urgencyWords({ until: '2027-01-31', units: 3, ua: T }, T, 'en').label, 'Limited stock: 3 left');
is('get_deals shape (units_at)', urgencyWords({ until: '2027-01-31', units: 1, units_at: T }, T, 'ms').label, 'Stok terhad: baki 1 unit');
is('units 0 = none', unitsLeft({ units: 0 }), 0);
is('units over max = none', unitsLeft({ units: UNITS_MAX + 1 }), 0);
is('units not whole = none', unitsLeft({ units: 2.5 }), 0);
is('units as text from a form', unitsLeft({ units: '4' }), 4);
is('fresh count: no date', urgencyWords({ until: '2027-01-31', units: 5, ua: '2026-12-18' }, T, 'ms').label, 'Stok terhad: baki 5 unit');
is('old count says when (ms)', urgencyWords({ until: '2027-01-31', units: 5, ua: '2026-12-10' }, T, 'ms').label, 'Stok terhad: baki 5 unit (dikemas kini 10 Dis)');
is('old count says when (en)', urgencyWords({ until: '2027-01-31', units: 5, ua: '2026-12-10' }, T, 'en').label, 'Limited stock: 5 left (updated 10 Dec)');

// Ending soon
is('ends today', urgencyWords({ until: T }, T, 'ms').ending, 'Tamat hari ini');
is('ends tomorrow', urgencyWords({ until: '2026-12-22' }, T, 'ms').ending, 'Tamat esok');
is('ends in 4 days', urgencyWords({ until: '2026-12-25' }, T, 'ms').ending, 'Tamat dalam 4 hari');
is('ends in 4 days en', urgencyWords({ until: '2026-12-25' }, T, 'en').ending, 'Ends in 4 days');
is('last day of the window', urgencyWords({ until: '2026-12-28' }, T, 'ms').ending, `Tamat dalam ${ENDING_DAYS} hari`);
is('outside the window', urgencyWords({ until: '2026-12-29' }, T, 'ms'), null);
is('ended = nothing', urgencyWords({ until: '2026-12-20' }, T, 'ms'), null);

// Labels (OFFER-TAGS)
is('five labels', TAG_KEYS, ['limited', 'last', 'rare', 'demand', 'yearend']);
is('rare ms', urgencyWords({ until: '2027-01-31', tag: 'rare' }, T, 'ms'), { label: 'Jarang ditemui', ending: '' });
is('rare en', urgencyWords({ until: '2027-01-31', tag: 'rare' }, T, 'en').label, 'Rare find');
is('last unit', urgencyWords({ until: '2027-01-31', tag: 'last' }, T, 'ms').label, 'Unit terakhir');
is('high demand', urgencyWords({ until: '2027-01-31', tag: 'demand' }, T, 'ms').label, 'Permintaan tinggi');
is('year end', urgencyWords({ until: '2027-01-31', tag: 'yearend' }, T, 'ms').label, 'Tawaran hujung tahun');
is('limited, no count', urgencyWords({ until: '2027-01-31', tag: 'limited' }, T, 'ms').label, 'Stok terhad');
is('count only rides with limited', urgencyWords({ until: '2027-01-31', tag: 'rare', units: 3, ua: T }, T, 'ms').label, 'Jarang ditemui');
is('unknown tag = nothing', urgencyWords({ until: '2027-01-31', tag: 'hot' }, T, 'ms'), null);
is('label + ending', urgencyLine(urgencyWords({ until: '2026-12-22', tag: 'rare' }, T, 'ms')), 'Jarang ditemui · Tamat esok');
is('sheet: bad tag refused', offerProblem({ rebate: '3000', tag: 'hot', until: '2027-01-31' }, T), 'Pick a label from the list.');
is('sheet: good tag ok', offerProblem({ rebate: '3000', tag: 'rare', until: '2027-01-31' }, T), '');
is('gate: cleanSite keeps tag per DB_OFFER_TAGS', cleanSite({ promos: [{ model: 'X70', until: '2027-01-31', tag: 'rare' }] }).promos[0].tag === 'rare', DB_OFFER_TAGS);
is('gate: unknown tag always dropped', cleanSite({ promos: [{ model: 'X70', until: '2027-01-31', tag: 'hot' }] }).promos[0].tag, undefined);
const sqlT = readFileSync(new URL('../supabase/migrations/20261224c_offer_tags.sql', import.meta.url), 'utf8');
is('tags SQL: same list as the app', (sqlT.match(/'tag'\) = 'string' and \(e->>'tag'\) = any \(array\[([^\]]+)\]/) || [])[1], TAG_KEYS.map((k) => `'${k}'`).join(','));
is('tags SQL: get_deals returns tag last', /units integer, units_at date,\s*tag text\s*\)/.test(sqlT), true);
is('tags SQL: get_deals stays public', /grant execute on function public\.get_deals\(\) to anon, authenticated/.test(sqlT), true);
is('tags SQL: keeps the units check', sqlT.includes("(e->>'units')::int not between 1 and 99"), true);
// Professional Malay labels: no short forms
is('labels: no casual Malay', /\b(tak|dah|nak|kat|je|ni)\b/i.test(OFFER_TAGS.map((t) => t.ms).join(' ')), false);

// One line
is('line: both', urgencyLine(urgencyWords({ until: '2026-12-25', units: 3, ua: T }, T, 'ms')), 'Stok terhad: baki 3 unit · Tamat dalam 4 hari');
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


// OFFER-LOOK: the parts the label component draws (word, detail, ending, daysLeft) match urgencyWords
{
  const p = urgencyParts({ tag: 'limited', units: 3, ua: T, until: new Date(Date.parse(`${T}T00:00:00Z`) + 4 * 86400000).toISOString().slice(0, 10) }, T, 'ms');
  is('parts: word', p.word, 'Stok terhad');
  is('parts: detail', p.detail, 'baki 3 unit');
  is('parts: ending', p.ending, 'Tamat dalam 4 hari');
  is('parts: daysLeft', p.daysLeft, 4);
  is('parts: tag', p.tag, 'limited');
  const far = urgencyParts({ tag: 'rare', until: '2099-01-01' }, T, 'en');
  is('parts: far end = no ending', far.ending, '');
  is('parts: far end = no daysLeft', far.daysLeft, null);
  is('parts: rare word', far.word, 'Rare find');
  is('parts: units with no tag read as limited', urgencyParts({ units: 2, ua: T, until: '2099-01-01' }, T, 'en').word, 'Limited stock');
  is('parts: nothing = null', urgencyParts({ until: '2099-01-01' }, T, 'en'), null);
  for (const t of TAG_KEYS) {
    const o = { tag: t, units: 2, ua: T, until: '2099-01-01' };
    const w = urgencyWords(o, T, 'ms'); const q = urgencyParts(o, T, 'ms');
    is(`parts agree with words: ${t}`, [q.word, q.detail].filter(Boolean).join(': '), w.label);
  }
}

console.log(`offerUrgency: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
