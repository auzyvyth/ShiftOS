// Premium page sections: rules + cleaning. Run: npm run test:pagesite
import { daySlots, bookDays, slotMs } from '../src/utils/pageBooking.js';
import { flowRows, cleanSite, noteProblem, promoProblem, deliveryProblem, activePromos, untilLabel, promoLine, deliveryLine, visibleSections, SITE_SECTIONS, PROMO_MAX, lineProblem, faqProblem, rankProblem, slotLabel, isModelCard, defaultOfferUntil, PROMO_DAYS_MAX, DB_PROMO_CAP_40, DB_PROMO_CAP_50 } from '../src/utils/pageSite.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};
const T = '2026-11-25';

{
  const { advisorStartSite, ADVISOR_ORDER } = await import('../src/utils/pageSite.js');
  const a = cleanSite(advisorStartSite());
  is('advisor start: order kept', a.order, ADVISOR_ORDER);
  is('advisor start: hero kept', a.heroStart, 'showroom');
  is('advisor order has every section', [...ADVISOR_ORDER].sort(), [...SITE_SECTIONS].sort());
  is('heroStart junk dropped', 'heroStart' in cleanSite({ heroStart: 'neon' }), false);
  is('showroom brand kept for any brand (PROFILE-STEPS)', cleanSite({ ringBrand: 'Mazda' }).ringBrand, 'Mazda');
  is('showroom brand with a number run dropped', 'ringBrand' in cleanSite({ ringBrand: '0123456789' }), false);
  is('heroStart absent by default', 'heroStart' in cleanSite(null), false);
  // START-LOOK (2026-12-22): every new Premium page starts on the Showroom; advisors also get their section order.
  const { startSiteFor } = await import('../src/utils/pageSite.js');
  is('start look: Proton advisor = showroom', startSiteFor('Proton').heroStart, 'showroom');
  is('start look: advisor gets the advisor order', cleanSite(startSiteFor('Perodua')).order, ADVISOR_ORDER);
  is('start look: no brand = showroom', startSiteFor(null).heroStart, 'showroom');
  is('start look: unknown brand = showroom', startSiteFor('Ferrari').heroStart, 'showroom');
  is('start look: non-advisor keeps the default order', cleanSite(startSiteFor(null)).order, cleanSite(null).order);
  is('start look: non-advisor is the standard style (no recon)', 'style' in cleanSite(startSiteFor('')), false);
  is('start look: showroom survives cleaning', cleanSite(startSiteFor('')).heroStart, 'showroom');
  const U = '11111111-2222-4333-8444-555555555555';
  is('heroHide keeps ids', cleanSite({ heroHide: [U, U, 'nope', 5] }).heroHide, [U]);
  is('heroHide empty not written', 'heroHide' in cleanSite({ heroHide: [] }), false);
  is('heroCover only true', cleanSite({ heroCover: 'yes' }).heroCover, undefined);
  is('heroCover true kept', cleanSite({ heroCover: true }).heroCover, true);
  is('start look: advisor is not recon style', 'style' in cleanSite(startSiteFor('Proton')), false);
}
is('garbage cleans to the default', cleanSite('x'), cleanSite(null));
// RECON-PAGE: the Page style. Standard is the default and is never written; only 'recon' is kept.
is('style recon is kept', cleanSite({ style: 'recon' }).style, 'recon');
is('style standard is not written', 'style' in cleanSite({ style: 'standard' }), false);
is('style junk is dropped', 'style' in cleanSite({ style: 'neon' }), false);
is('no style by default', 'style' in cleanSite(null), false);
is('style survives a layout save', cleanSite({ ...cleanSite({ style: 'recon' }), order: ['faq'] }).style, 'recon');
is('style profile is kept', cleanSite({ style: 'profile' }).style, 'profile');
is('default order has every section', cleanSite(null).order, SITE_SECTIONS);
is('a new section is appended, never lost', cleanSite({ order: ['delivery', 'promos'] }).order, ['delivery', 'promos', 'models', 'cars', 'calculator', 'handover', 'steps', 'book', 'faq']);
is('unknown + duplicate ids dropped', cleanSite({ order: ['x', 'cars', 'cars'], off: ['nope', 'promos', 'promos'] }).off, ['promos']);
is('promo without an end date is dropped', cleanSite({ promos: [{ model: 'Camry', text: 'rebate' }] }).promos, []);
is('promo kept, price rounded', cleanSite({ promos: [{ model: ' Camry  2.5V ', text: 'free tint', until: '2026-12-01', price: '120000.4' }] }).promos,
  [{ model: 'Camry 2.5V', text: 'free tint', until: '2026-12-01', price: 120000 }]);
is('promo count capped', cleanSite({ promos: Array.from({ length: 60 }, (_, i) => ({ model: `M${i}`, until: '2026-12-01' })) }).promos.length, PROMO_MAX);
is('delivery needs km', cleanSite({ delivery: { items: [{ town: 'Marang' }, { town: 'Dungun', km: 60, min: 55 }] } }).delivery.items, [{ town: 'Dungun', km: 60, min: 55 }]);

is('ok promo', promoProblem({ model: 'Vios', until: '2026-11-30' }, T), '');
is('past date refused', promoProblem({ model: 'Vios', until: '2026-11-24' }, T), 'That date has passed.');
is('today is allowed', promoProblem({ model: 'Vios', until: T }, T), '');
is('too far out refused', promoProblem({ model: 'Vios', until: '2027-06-01' }, T).includes('120 days'), true);
is('phone number refused', promoProblem({ model: 'Vios', text: 'call 012 345 6789', until: '2026-11-30' }, T), "Don't type a phone number here.");
is('no model refused', promoProblem({ model: ' ', until: '2026-11-30' }, T), 'Type the model.');
is('delivery ok', deliveryProblem({ town: 'Marang', km: 38, min: 45 }), '');
is('delivery km 0 refused', deliveryProblem({ town: 'Marang', km: 0 }).includes('km'), true);

is('notes: blank + duplicate (any case) dropped', cleanSite({ notes: [{ model: 'Saga', text: 'First car pick' }, { model: 'saga', text: 'again' }, { model: 'X50', text: ' ' }] }).notes, [{ model: 'Saga', text: 'First car pick' }]);
is('note needs text', noteProblem({ model: 'Saga', text: '' }), 'Write your note.');
is('note phone number refused', noteProblem({ model: 'Saga', text: 'call 0123456789' }), "Don't type a phone number here.");
is('note ok', noteProblem({ model: 'Saga', text: 'Good for a first car' }), '');

const site = cleanSite({ promos: [
  { model: 'Hilux', until: '2026-12-05' }, { model: 'Yaris', until: '2026-11-30' }, { model: 'Old', until: '2026-11-01' }, { model: 'Camry', until: '2026-11-30' },
] });
is('expired promo hidden, soonest first, ties by model', activePromos(site, T).map((p) => p.model), ['Camry', 'Yaris', 'Hilux']);
is('ends today', untilLabel('2026-11-25', T), 'Ends today');
is('ends tomorrow', untilLabel('2026-11-26', T), 'Ends tomorrow');
is('ends date', untilLabel('2026-11-30', T), 'Ends 30 Nov');
is('promo line', promoLine({ model: 'Yaris', text: 'free tint', price: 91300 }), 'Yaris · free tint · from RM 91,300');
is('delivery line minutes', deliveryLine({ km: 38, min: 45 }), '38 km · about 45 min');
is('delivery line hours', deliveryLine({ km: 210, min: 150 }), '210 km · about 2 h 30 min');
is('delivery line no minutes', deliveryLine({ km: 12 }), '12 km');

const full = cleanSite({ promos: [{ model: 'Yaris', until: '2026-11-30' }], delivery: { items: [{ town: 'Marang', km: 38 }] }, off: ['delivery'], order: ['cars', 'promos'] });
is('visible: order kept, off + empty removed', visibleSections(full, { cars: true, calculator: true, models: false }, T), ['cars', 'promos', 'calculator']);
is('visible: nothing filled', visibleSections(null, {}, T), []);

const f = (...xs) => xs.map((x) => ({ id: x[0], span: x[1] }));
const ids = (rows) => rows.map((r) => r.map((x) => x.id));
is('flow: halves pair, fulls stand alone', ids(flowRows(f(['p', 'half'], ['d', 'half'], ['m', 'full'], ['c', 'full'], ['k', 'half'], ['a', 'half']))), [['p', 'd'], ['m'], ['c'], ['k', 'a']]);
is('flow: a lone half stays alone', ids(flowRows(f(['p', 'half'], ['m', 'full'], ['k', 'half']))), [['p'], ['m'], ['k']]);
is('flow: three halves = a pair and a single', ids(flowRows(f(['a', 'half'], ['b', 'half'], ['c', 'half']))), [['a', 'b'], ['c']]);
is('flow: empty', flowRows(null), []);

is('a saved ground is ignored', cleanSite({ ground: { from: '#E8F0FF', to: '#C9DAF5', angle: 135 } }).ground, undefined);

// PAGE-SITE 3
is('handover line with a phone number is dropped', cleanSite({ handover: [{ t: 'Call me', d: '012-345 6789' }, { t: 'Keys' }] }).handover, [{ t: 'Keys' }]);
is('steps capped at 8', cleanSite({ steps: Array.from({ length: 12 }, (_, i) => ({ t: `S${i}` })) }).steps.length, 8);
is('faq needs both halves', cleanSite({ faq: [{ q: 'Rate?' }, { q: 'Rate?', a: 'The bank decides.' }] }).faq, [{ q: 'Rate?', a: 'The bank decides.' }]);
is('ranks: bad month / rank dropped, one per month, sorted', cleanSite({ ranks: [{ m: '2026-09', n: 1 }, { m: '2026-13', n: 1 }, { m: '2026-07', n: 120 }, { m: '2026-09', n: 3 }, { m: '2026-07', n: 2 }] }).ranks, [{ m: '2026-07', n: 2 }, { m: '2026-09', n: 1 }]);
// Booking days/times come from the seller's Availability (Malaysian time)
const R = { weekdays: [1, 2, 3, 4, 5], startHour: 9, endHour: 12, slotMinutes: 60 };
const NOW = Date.parse('2026-11-26T02:30:00Z'); // Thu 10:30 am in Malaysia
is('today: past times dropped', daySlots(R, '2026-11-26', new Set(), NOW), ['11:00']);
is('booked time dropped', daySlots(R, '2026-11-27', new Set([slotMs('2026-11-27', '10:00')]), NOW), ['09:00', '11:00']);
is('weekend skipped, Thu first', bookDays(R, '2026-11-26', new Set(), NOW).slice(0, 3), ['2026-11-26', '2026-11-27', '2026-11-30']);
is('a full day is skipped', bookDays(R, '2026-11-26', new Set(['09:00','10:00','11:00'].map((t) => slotMs('2026-11-27', t))), NOW).slice(0, 2), ['2026-11-26', '2026-11-30']);
is('slot label', [slotLabel('11:30'), slotLabel('14:00'), slotLabel('00:30')], ['11:30 am', '2:00 pm', '12:30 am']);
is('rank in a future month refused', rankProblem({ m: '2026-12', n: 1 }, new Date('2026-11-26T05:00:00Z')), 'That month has not happened yet.');
is('rank ok', rankProblem({ m: '2026-09', n: 1 }, new Date('2026-11-26T05:00:00Z')), '');
is('line / faq problems', [lineProblem({ t: '' }), faqProblem({ q: 'x', a: '' }), lineProblem({ t: 'ok', d: '+60 12 345 6789' })], ['Type the title.', 'Type your answer.', "Don't type a phone number here."]);
is('new sections show only with content', visibleSections(cleanSite({ steps: [{ t: 'Test drive' }] }), { book: true }), ['steps', 'book']);

// OFFERS-1: rebate + gifts on a promo, the offer sheet's check, and the gift list staying in step with the icons file.
{
  const { GIFT_KEYS, REBATE_MAX, offerProblem, findOffer, offerSummary } = await import('../src/utils/pageSite.js');
  const { readFileSync } = await import('node:fs');
  const icons = readFileSync(new URL('../src/components/offers/offerIcons.jsx', import.meta.url), 'utf8');
  const giftBlock = icons.slice(icons.indexOf('export const GIFTS'), icons.indexOf('export const giftLabel'));
  is('GIFT_KEYS equals the GIFTS list in offerIcons.jsx', [...giftBlock.matchAll(/key: "(\w+)"/g)].map((m) => m[1]), GIFT_KEYS);
  const kept = cleanSite({ promos: [{ model: 'X50', brand: 'Proton', until: '2026-12-31', rebate: '3000.4', gifts: ['tint', 'tint', 'bogus', 'dashcam'], text: 'Free film' }] }).promos[0];
  is('offer keeps rebate, brand and valid gifts once', kept, { model: 'X50', brand: 'Proton', text: 'Free film', until: '2026-12-31', rebate: 3000, gifts: ['tint', 'dashcam'] });
  is('rebate over the cap is dropped', 'rebate' in cleanSite({ promos: [{ model: 'X50', until: '2026-12-31', rebate: REBATE_MAX + 1 }] }).promos[0], false);
  is('negative rebate is dropped', 'rebate' in cleanSite({ promos: [{ model: 'X50', until: '2026-12-31', rebate: -5 }] }).promos[0], false);
  is('gifts that are not an array are dropped', 'gifts' in cleanSite({ promos: [{ model: 'X50', until: '2026-12-31', gifts: 'tint' }] }).promos[0], false);
  is('a phone number in the brand is dropped', 'brand' in cleanSite({ promos: [{ model: 'X50', brand: '0123456789', until: '2026-12-31' }] }).promos[0], false);
  is('offer ok with a rebate only', offerProblem({ rebate: '3000', until: '2026-11-30' }, T), '');
  is('offer ok with a gift only', offerProblem({ gifts: ['tint'], until: '2026-11-30' }, T), '');
  is('offer with nothing in it refused', offerProblem({ until: '2026-11-30' }, T), 'Add a rebate, a gift or a line.');
  is('offer rebate 0 refused', offerProblem({ rebate: '0', gifts: ['tint'], until: '2026-11-30' }, T).startsWith('Rebate is'), true);
  is('offer needs an end date', offerProblem({ rebate: '500' }, T), 'Pick the last day of the promo.');
  is('offer line with a phone number refused', offerProblem({ text: 'call 012 345 6789', until: '2026-11-30' }, T), "Don't type a phone number here.");
  const site = cleanSite({ promos: [{ model: 'X50', until: '2026-12-01', rebate: 500 }, { model: 'X70', until: '2026-11-01' }] });
  is('findOffer is case-insensitive', findOffer(site, ' x50 ', T)?.rebate, 500);
  is('findOffer ignores an ended offer', findOffer(site, 'X70', T), null);
  is('offerSummary', offerSummary({ rebate: 3000, gifts: ['tint', 'dashcam', 'fuel'] }), 'Up to RM 3,000 rebate + 3 gifts');
  is('offerSummary shows the line only when nothing else', offerSummary({ text: 'Free film' }), 'Free film');
  is('promoLine carries rebate and gifts', promoLine({ model: 'X50', rebate: 3000, gifts: ['tint'] }), 'X50 · up to RM 3,000 rebate · 1 gift');
}

// isModelCard: the advisor's own listings come from the table, which has no is_model_card column
is('isModelCard: model card', isModelCard({ new_car_model_id: 'm1', new_car_unit: false }), true);
is('isModelCard: unit flag missing', isModelCard({ new_car_model_id: 'm1' }), true);
is('isModelCard: a single unit is not a model card', isModelCard({ new_car_model_id: 'm1', new_car_unit: true }), false);
is('isModelCard: a used car is not', isModelCard({ new_car_model_id: null, new_car_unit: false }), false);
is('isModelCard: null is safe', isModelCard(null), false);

{
  // The promo board's picture: the seller's own model card for that model (brand too when the promo names one).
  const { promoCar } = await import('../src/utils/pageSite.js');
  const cars = [
    { id: 'a', brand: 'Perodua', model: 'Myvi', is_model_card: true, images: ['https://x/myvi.webp'] },
    { id: 'b', brand: 'Perodua', model: 'Axia', is_model_card: false, images: ['https://x/axia.jpg'] },
    { id: 'c', brand: 'Proton', model: 'Saga', is_model_card: true, images: [] },
  ];
  is('promoCar: matches the card, any case', promoCar({ model: ' myvi ' }, cars)?.id, 'a');
  is('promoCar: brand must agree', promoCar({ model: 'Myvi', brand: 'Proton' }, cars), null);
  is('promoCar: a used car is never the picture', promoCar({ model: 'Axia' }, cars), null);
  is('promoCar: a card with no photo gives none', promoCar({ model: 'Saga' }, cars), null);
  is('promoCar: no cars is safe', promoCar({ model: 'Myvi' }, undefined), null);
}

// giftSize: big for 1-3 gifts, then smaller step by step, never below 40 or above 84
{
  const { giftSize } = await import('../src/utils/pageSite.js');
  const sizes = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 25].map(giftSize);
  is('giftSize: 1-3 gifts are the biggest', [sizes[1], sizes[2], sizes[3]], [84, 84, 84]);
  is('giftSize: shrinks every step from 3 to 10', sizes.slice(3, 11).every((v, k, a) => k === 0 || v < a[k - 1]), true);
  is('giftSize: floor is 40', [sizes[10], sizes[11]], [40, 40]);
}

// BRAND-DEALS-WIZARD: the pre-filled end date is the month end, or next month's when under 7 days remain, never past the limit.
is('wizard date mid month', defaultOfferUntil('2026-12-15'), '2026-12-31');
is('wizard date near month end', defaultOfferUntil('2026-12-25'), '2027-01-31');
is('wizard date feb', defaultOfferUntil('2026-02-01'), '2026-02-28');
is('wizard date leap feb', defaultOfferUntil('2028-02-10'), '2028-02-29');
for (const d of ['2026-12-31', '2026-01-30', '2026-06-24']) {
  const u = defaultOfferUntil(d);
  is('wizard date inside limit ' + d, u >= d && (Date.parse(u) - Date.parse(d)) / 86400000 <= PROMO_DAYS_MAX, true);
}
import { readFileSync } from 'node:fs';
{
  const mig = (n) => (readFileSync(new URL(`../supabase/migrations/${n}`, import.meta.url), 'utf8').match(/jsonb_array_length\(p->'promos'\) > (\d+)/) || [])[1];
  is('promo cap: closed gate = applied SQL (12)', Number(mig('20261214b_page_site_offers.sql')), 12);
  is('promo cap: queued SQL = 40', Number(mig('20261215a_promo_cap_40.sql')), 40);
  is('promo cap: queued SQL = 50', Number(mig('20261215b_promo_cap_50.sql')), 50);
  is('promo cap: gate matches PROMO_MAX', PROMO_MAX, DB_PROMO_CAP_50 ? 50 : DB_PROMO_CAP_40 ? 40 : 12);
  // A flag may only be open when its migration is the newest cap file (50 supersedes 40), so the app never allows more than the DB.
  is('promo cap: 50 flag implies 50 SQL exists', !DB_PROMO_CAP_50 || Number(mig('20261215b_promo_cap_50.sql')) === 50, true);
  // The two SQL files differ ONLY in that number (the 50 file must not drift from the 40 body).
  const body = (n) => readFileSync(new URL(`../supabase/migrations/${n}`, import.meta.url), 'utf8').split('begin;')[1];
  is('promo cap: 50 file = 40 file apart from the limit', body('20261215b_promo_cap_50.sql').replace("> 50 then", "> 40 then"), body('20261215a_promo_cap_40.sql'));
}
// VARIANT-REBATES: a per-variant map survives cleaning as the DB accepts it, the main rebate is its highest amount, and
// the gate stays closed until 20261216a (vr check + 32,000 cap) exists. The validator logic was also run against the live DB
// on 2026-12-16 as a temporary function (17 cases, all as expected) before the migration was queued.
{
  const { cleanVr, hasVr, offerProblem, offerSummary, DB_VARIANT_REBATES, VR_MAX } = await import('../src/utils/pageSite.js');
  const A = '11111111-2222-4333-8444-555555555555', B = '11111111-2222-4333-8444-555555555556';
  const row = (x) => cleanSite({ promos: [{ model: 'S70', until: '2026-12-31', ...x }] }).promos[0];
  is('vr kept, rebate = highest', row({ rebate: 100, vr: { [A]: 2000, [B]: 5000 } }), { model: 'S70', text: '', until: '2026-12-31', rebate: 5000, vr: { [A]: 2000, [B]: 5000 } });
  is('vr keys lowercased', Object.keys(row({ vr: { [B.toUpperCase()]: 1000 } }).vr), [B]);
  is('vr junk dropped', cleanVr({ nope: 5, [A]: 0, [B]: 1.5, x: 'y' }), null);
  is('vr too big dropped', cleanVr({ [A]: 100001 }), null);
  is('vr array is no map', cleanVr([1, 2]), null);
  is('vr empty not written', 'vr' in row({ rebate: 3000, vr: {} }), false);
  is('vr capped at VR_MAX', Object.keys(cleanVr(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`11111111-2222-4333-8444-5555555555${String(i).padStart(2, '0')}`, 1000])))).length, VR_MAX);
  is('same-for-all row unchanged', row({ rebate: 3000, gifts: ['tint'] }), { model: 'S70', text: '', until: '2026-12-31', rebate: 3000, gifts: ['tint'] });
  is('hasVr', [hasVr(row({ vr: { [A]: 1 } })), hasVr(row({ rebate: 1 }))], [true, false]);
  is('offerProblem: vr counts as a rebate', offerProblem({ vr: { [A]: '2000', [B]: '' }, until: '2026-12-31' }, T), '');
  is('offerProblem: bad vr amount', offerProblem({ vr: { [A]: '0' }, until: '2026-12-31' }, T).startsWith('Rebate is'), true);
  is('offerSummary up to', offerSummary({ rebate: 5000, vr: { [A]: 5000 } }), 'Up to RM 5,000 rebate');
  is('promoLine up to (ms)', promoLine({ model: 'S70', rebate: 5000, vr: { [A]: 5000 } }, 'ms'), 'S70 · rebat sehingga RM 5,000');
  is('promoLine same-for-all (ms) is up to too', promoLine({ model: 'S70', rebate: 3000 }, 'ms'), 'S70 · rebat sehingga RM 3,000');
  const sql = readFileSync(new URL('../supabase/migrations/20261216a_variant_rebates.sql', import.meta.url), 'utf8');
  is('vr SQL: size cap 32000', /length\(p::text\) > 32000/.test(sql), true);
  is('vr SQL: same promo cap as the gate', Number((sql.match(/jsonb_array_length\(p->'promos'\) > (\d+)/) || [])[1]), PROMO_MAX);
  is('vr SQL: key count = VR_MAX', new RegExp(`not between 1 and ${VR_MAX}`).test(sql), true);
  is('vr SQL: rebate must equal the highest amount', sql.includes("(e->>'rebate')::int <> (select max("), true);
  is('vr SQL: get_deals stays public', /grant execute on function public\.get_deals\(\) to anon, authenticated/.test(sql), true);
  is('vr gate: boolean', typeof DB_VARIANT_REBATES, 'boolean');
}
console.log(`pageSite: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

// PAGE-DARK: the Light | Dark switch survives cleaning; light is never written; junk is dropped.
{
  const { cleanSite } = await import("../src/utils/pageSite.js");
  assert.equal(cleanSite({ mode: "dark" }).mode, "dark");
  assert.ok(!("mode" in cleanSite({ mode: "light" })) && !("mode" in cleanSite({ mode: "neon" })) && !("mode" in cleanSite(null)));
  console.log("pageSite mode ok");
}

