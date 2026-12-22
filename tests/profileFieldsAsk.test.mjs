// Run: npm run test:profileask
//
// PROFILE-ASK: which profile fields the missing fields pop-up asks for, the Later wait and the
// answer checks. Rows use the messy values seen on live profiles on 2026-12-20 ("Penang " with a
// space, a city typed as "Wilayah persekutuan", a state left empty).
import {
  FIELDS, missingFields, applicableFields, inCooldown, laterRecord, checkAnswer, copyFor, COPY, BIO_MIN,
} from '../src/utils/profileFieldsAsk.js';
import { NEWS_FUNNELS, NEWS_ORDER, furthestStage, sellerStatus } from '../src/utils/newsFunnel.js';

let pass = 0;
const fails = [];
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) pass++;
  else fails.push(`${label}\n    expected ${e}\n    got      ${a}`);
}

const full = { state: 'Selangor', city: 'Shah Alam', areas_covered: 'Klang, Puchong', bio: 'Saya membantu pembeli memiliki kereta baharu sejak 2019.', job_title: 'Penasihat Jualan' };

// Which fields
eq(applicableFields({ premium: false }).map((f) => f.key), ['state', 'city'], 'Lite: state and town only');
eq(applicableFields({ premium: true }).map((f) => f.key), ['state', 'city', 'areas', 'bio', 'job'], 'Premium: five, in impact order');
eq(missingFields(full, { premium: true }), [], 'complete Premium profile: nothing to ask');
eq(missingFields({}, { premium: true }), ['state', 'city', 'areas', 'bio', 'job'], 'empty profile: everything, in order');
eq(missingFields({}, { premium: false }), ['state', 'city'], 'empty Lite profile: state and town');
eq(missingFields({ ...full, state: 'Penang ' }, { premium: true }), [], 'a trailing space is still a state');
eq(missingFields({ ...full, state: 'Pulau Pinang' }, { premium: true }), [], 'Pulau Pinang is a state');
eq(missingFields({ ...full, state: 'Mars' }, { premium: true }), ['state'], 'not a state = missing');
eq(missingFields({ ...full, city: 'Wilayah persekutuan ' }, { premium: true }), ['city'], 'a region typed as the town = missing');
eq(missingFields({ ...full, city: 'Selangor' }, { premium: true }), ['city'], 'a state typed as the town = missing');
eq(missingFields({ ...full, city: 'Sungai jawi' }, { premium: true }), [], 'a lower-case town is a town');
eq(missingFields({ ...full, areas_covered: 'Seluruh semenanjung Malaysia' }, { premium: true }), ['areas'], 'areas with no town = missing');
eq(missingFields({ ...full, bio: '   ' }, { premium: true }), ['bio'], 'blank bio = missing');
eq(missingFields({ ...full, job_title: '' }, { premium: true }), ['job'], 'blank job title = missing');
eq(missingFields({ ...full, bio: '', job_title: '' }, { premium: false }), [], 'Lite is never asked for Premium-only fields');

// Later: 3, 7, 14, then 14 days
const t0 = Date.parse('2026-12-21T02:00:00Z');
const day = 86400000;
const r1 = laterRecord(null, t0);
eq([r1.laters, Date.parse(r1.later_until) - t0], [1, 3 * day], 'first Later waits 3 days');
const r2 = laterRecord(r1, t0);
eq([r2.laters, Date.parse(r2.later_until) - t0], [2, 7 * day], 'second Later waits 7 days');
const r3 = laterRecord(r2, t0);
eq(Date.parse(r3.later_until) - t0, 14 * day, 'third Later waits 14 days');
eq(Date.parse(laterRecord(r3, t0).later_until) - t0, 14 * day, 'then 14 days from then on');
eq(inCooldown(r1, t0 + day), true, 'inside the wait');
eq(inCooldown(r1, t0 + 3 * day + 1), false, 'after the wait');
eq(inCooldown(null, t0), false, 'never said Later');
eq(inCooldown({ later_until: 'junk' }, t0), false, 'a broken record does not block forever');

// Answers
eq(checkAnswer('state', 'penang'), { value: 'Penang' }, 'state: the list spelling is saved');
eq(checkAnswer('state', ''), { error: 'state' }, 'state: nothing chosen');
eq(checkAnswer('city', '  Shah   Alam '), { value: 'Shah Alam' }, 'town: spaces tidied');
eq(checkAnswer('city', 'Kuala Lumpur'), { error: 'city' }, 'town: a state name is refused');
eq(checkAnswer('city', 'Semua kawasan'), { error: 'city' }, 'town: a region is refused');
eq(checkAnswer('city', '0123456789'), { error: 'phone' }, 'town: a phone number is refused');
eq(checkAnswer('areas', 'Klang, Puchong dan Kajang'), { value: 'Klang, Puchong dan Kajang' }, 'areas: towns saved as typed');
eq(checkAnswer('areas', 'Seluruh Malaysia'), { error: 'areas' }, 'areas: no town in it');
eq(checkAnswer('areas', 'Klang 012-345 6789'), { error: 'phone' }, 'areas: a phone number with spaces is refused');
eq(checkAnswer('bio', 'Saya jual kereta.'), { error: 'bio' }, `bio: under ${BIO_MIN} letters`);
eq(checkAnswer('bio', `  ${full.bio}\nTerima kasih.  `), { value: `${full.bio}\nTerima kasih.` }, 'bio: line breaks kept, ends trimmed');
eq(checkAnswer('bio', 'Hubungi saya di 0123456789 untuk tawaran terbaik.'), { error: 'phone' }, 'bio: no phone numbers (CDP-3)');
eq(checkAnswer('job', ' Penasihat Jualan '), { value: 'Penasihat Jualan' }, 'job title saved');
eq(checkAnswer('job', ''), { error: 'job' }, 'job title: empty');
eq(checkAnswer('nope', 'x'), { error: 'unknown' }, 'an unknown field');

// Words: every field and every error has both languages; Malay is the default.
for (const lang of ['ms', 'en']) {
  const c = COPY[lang];
  for (const f of FIELDS) eq(!!(c.fields[f.key]?.title && c.fields[f.key]?.why), true, `${lang}: words for ${f.key}`);
  for (const e of ['state', 'city', 'areas', 'bio', 'job', 'phone', 'unknown']) eq(!!c.err[e], true, `${lang}: error ${e}`);
}
eq(copyFor('ms-MY') === COPY.ms && copyFor(undefined) === COPY.ms && copyFor('en') === COPY.en, true, 'Malay unless English');
// Formal Malay (owner, 2026-12-16): none of the short forms.
const msText = JSON.stringify(COPY.ms, (k, v) => (typeof v === 'function' ? v(1, 2) : v));
for (const w of ['dah', 'tak', 'nak', 'kat', 'dulu', 'korang']) eq(new RegExp(`\\b${w}\\b`, 'i').test(msText), false, `Malay copy has no "${w}"`);

// Console funnel
eq(NEWS_ORDER.includes('profile_fields'), true, 'console lists the pop-up');
const F = NEWS_FUNNELS.profile_fields;
eq(furthestStage(F, { shown: 'x', saved: 2 }), 1, 'saved counts as a stage');
eq(furthestStage(F, { shown: 'x', saved: 3, finished: 'y' }), 2, 'finished is the last stage');
eq(sellerStatus(F, { log: { shown: 'x', later: 1, skipped: 'areas' } }).text, 'Skipped at: Areas covered', 'console names the field it was closed on');

if (fails.length) {
  console.error(`profileFieldsAsk: ${fails.length} failed, ${pass} passed\n  ${fails.join('\n  ')}`);
  process.exit(1);
}
console.log(`profileFieldsAsk: ${pass} checks passed`);
