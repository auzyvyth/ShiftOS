// OFFER-PRICE: the rebate + price-after-rebate line beside the list price. Run: npm run test:offerprice
import { rebateFor, offerPrice, offerWords, isPerVariant } from '../src/utils/offerPrice.js';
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

console.log(`offerPrice: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
