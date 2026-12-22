// OFFER-PRICE: the rebate + price-after-rebate line beside the list price. Run: npm run test:offerprice
import { rebateFor, offerPrice, offerWords, isPerVariant, netAfter, SAME_FOR_ALL_MAX_SHARE } from '../src/utils/offerPrice.js';
import { cleanSite } from '../src/utils/pageSite.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};
const A = '11111111-2222-4333-8444-555555555555';
const B = '11111111-2222-4333-8444-666666666666';

// Same rebate for every variant (page_site promo and get_deals row read the same).
is('no offer = nothing', offerPrice(null, A, 100000), null);
is('no rebate = nothing', offerPrice({ rebate: 0, gifts: ['tint'] }, A, 100000), null);
is('same for all: any variant', offerPrice({ rebate: 5000 }, A, 100000), { rebate: 5000, net: 95000 });
is('same for all: no variant id', offerPrice({ rebate: 5000 }, null, 100000), { rebate: 5000, net: 95000 });
is('unknown price: rebate only', offerPrice({ rebate: 5000 }, A, null), { rebate: 5000, net: null });
is('rebate not below price: no net', offerPrice({ rebate: 5000 }, A, 5000), { rebate: 5000, net: null });

// Per variant, page_site shape (vr map, keyed by new_car_models.id).
const site = cleanSite({ promos: [{ model: 'X50', until: '2099-01-01', rebate: 1, vr: { [A]: 3000, [B.toUpperCase()]: 4500 } }] });
const vrOffer = site.promos[0];
is('vr: top figure kept as rebate', vrOffer.rebate, 4500);
is('vr: is per variant', isPerVariant(vrOffer), true);
is('vr: variant A', offerPrice(vrOffer, A, 90000), { rebate: 3000, net: 87000 });
is('vr: variant B (id case ignored)', rebateFor(vrOffer, B.toUpperCase()), 4500);
is('vr: variant with none', offerPrice(vrOffer, '11111111-2222-4333-8444-777777777777', 90000), null);
is('vr: no variant id = top', rebateFor(vrOffer, null), 4500);

// Per variant, get_deals shape (variants list).
const row = { rebate: 4500, variants: [{ id: A, variant: 'Std', price: 90000, rebate: 3000 }, { id: B, variant: 'Prem', price: 99000, rebate: null }] };
is('deals: is per variant', isPerVariant(row), true);
is('deals: variant A', offerPrice(row, A, 90000), { rebate: 3000, net: 87000 });
is('deals: variant B none', offerPrice(row, B, 99000), null);
is('deals: same-for-all row has no variants', isPerVariant({ rebate: 2000, variants: null }), false);

// Words: professional Malay, no short forms, no English.
const w = offerWords({ rebate: 5000, net: 57800 }, 'ms');
is('ms rebate', w.rebate, 'Rebat sehingga RM 5,000');
is('ms net', w.net, 'Serendah RM 57,800 dengan rebat penuh');
is('en rebate', offerWords({ rebate: 5000, net: 57800 }, 'en').rebate, 'Up to RM 5,000 rebate');
is('en net', offerWords({ rebate: 5000, net: 57800 }, 'en').net, 'As low as RM 57,800 with the full rebate');
is('no net = empty line', offerWords({ rebate: 5000, net: null }, 'ms').net, '');
is('nothing = null', offerWords(null, 'ms'), null);
const bad = /\b(kat|dah|tak|nak)\b/i;
is('ms words have no short forms', bad.test(`${w.rebate} ${w.net}`), false);

// REBATE-PER-VARIANT: a same-for-all rebate above 30% of a variant's price gives no "Serendah" price.
is('share is 30%', SAME_FOR_ALL_MAX_SHARE, 0.3);
is('Staria case: same-for-all RM98,000 on RM179,888 = no net', offerPrice({ rebate: 98000 }, A, 179888), { rebate: 98000, net: null });
is('Staria case: same-for-all RM98,000 on RM267,888 = no net (37%)', offerPrice({ rebate: 98000 }, A, 267888), { rebate: 98000, net: null });
is('Tucson RM41,000 on RM159,800 (26%) still shows', offerPrice({ rebate: 41000 }, A, 159800), { rebate: 41000, net: 118800 });
is('exactly 30% shows', netAfter(100000, 30000), 70000);
is('just over 30% does not', netAfter(100000, 30001), null);
is('per variant: the seller set it for this variant, so it shows', netAfter(267888, 98000, true), 169888);
const staria = cleanSite({ promos: [{ model: 'Staria', until: '2099-01-01', rebate: 1, vr: { [A]: 98000, [B]: 30000 } }] }).promos[0];
is('Staria per variant: Prestige', offerPrice(staria, A, 267888), { rebate: 98000, net: 169888 });
is('Staria per variant: 10-seater', offerPrice(staria, B, 179888), { rebate: 30000, net: 149888 });
is('per-variant offer, no variant id: top figure is capped like same-for-all', offerPrice(staria, null, 179888), { rebate: 98000, net: null });
is('netAfter: no price', netAfter(null, 5000), null);
is('netAfter: rebate not below price', netAfter(5000, 5000, true), null);

console.log(`offerPrice: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
