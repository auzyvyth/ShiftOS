// WA-LINK-2: ONE WhatsApp template for every buyer message about a car (owner, 2026-12-13).
// Run: npm run test:drevolink
import assert from 'node:assert/strict';
import {
  listingId, listingLine, listingMessage, sellerPageLink, sellerCarLink, sellerPageMessage, withPageLink, pageHello,
} from '../src/utils/drevoLink.js';
import { calcMessage } from '../src/utils/pageCalc.js';
import { SITE_URL, ROOT_DOMAIN } from '../src/config/site.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`  ok  ${name}`); };
const saga = { id: '33b9c1d2-0000-4000-8000-000000000000', slug: 'proton-saga-2026-33b9', year: 2026, brand: 'Proton', model: 'Saga', is_model_card: true, selling_price: 38990 };

ok('the owner\'s shape: hi, car line, Listing ID, Visit Listing', () => {
  assert.equal(
    listingMessage({ to: 'Azrul', car: saga, variant: '1.5 Standard', link: sellerCarLink(saga, 'azrulcars') }),
    `Hi Azrul, I am interested in your car listed on ${ROOT_DOMAIN}:\n2026 Proton Saga 1.5 Standard (RM 38,990)\n*Listing ID:* 33B9C1D2\n*Visit Listing:* ${SITE_URL}/showroom/proton-saga-2026-33b9?ref=azrulcars`);
});
ok('what the buyer picked rides below the block', () => {
  const m = sellerPageMessage(calcMessage({ depositPct: 0.1, years: 7 }), { to: 'Azrul', slug: 'azrulcars', car: { ...saga, variant: '1.5 Standard' } });
  assert.ok(m.startsWith('Hi Azrul, I am interested in your car listed on drevo.my:\n2026 Proton Saga 1.5 Standard (RM 38,990)\n*Listing ID:* 33B9C1D2\n*Visit Listing:* '));
  assert.ok(m.endsWith('?ref=azrulcars\n\nI am looking at 10% deposit over 7 years. Can you tell me more?'));
});
ok('the buyer\'s name only when known', () => {
  assert.match(listingMessage({ to: 'Azrul', from: 'Ali', car: saga }), /^Hi Azrul, this is Ali\. I am interested/);
  assert.match(listingMessage({ car: saga }), /^Hi, I am interested/);
});
ok('a model card with no variant reads "from"; a picked variant its own price', () => {
  assert.equal(listingLine({ car: saga }), '2026 Proton Saga (from RM 38,990)');
  assert.equal(listingLine({ car: saga, variant: '1.5 Premium', price: 49990 }), '2026 Proton Saga 1.5 Premium (RM 49,990)');
});
ok('colour goes on the car line', () => {
  assert.equal(listingLine({ car: saga, variant: '1.5 Standard', colour: 'Ruby Red' }), '2026 Proton Saga 1.5 Standard in Ruby Red (RM 38,990)');
});
ok('a hidden price is left out, not printed as a label', () => {
  assert.equal(listingLine({ car: { ...saga, is_model_card: false }, priceText: '' }), '2026 Proton Saga');
});
ok('Listing ID = first 8 characters of the car id, none without one', () => {
  assert.equal(listingId(saga), '33B9C1D2');
  assert.equal(listingId({}), null);
  assert.ok(!listingMessage({ car: { brand: 'Proton', model: 'Saga' } }).includes('Listing ID'));
});
ok('no car: the text, then the seller\'s page', () => {
  assert.equal(pageHello({ to: 'Azrul', slug: 'azrulcars' }), `Hi Azrul, I found your page on drevo.my and would like to know more.\n\n*Visit Page:* ${SITE_URL}/s/azrulcars`);
  assert.equal(sellerPageMessage('Hi Azrul, can you deliver to Ipoh?', { slug: 'azrulcars' }), `Hi Azrul, can you deliver to Ipoh?\n\n*Visit Page:* ${SITE_URL}/s/azrulcars`);
  assert.equal(withPageLink('Hi.', null), 'Hi.');
});
ok('links are always the main domain, slugs encoded', () => {
  assert.ok(SITE_URL.startsWith('https://') && !SITE_URL.includes('vercel.app'));
  assert.equal(sellerPageLink('a b&c'), `${SITE_URL}/s/a%20b%26c`);
  assert.equal(sellerCarLink({ id: '5a1d' }, 'x'), `${SITE_URL}/showroom/5a1d?ref=x`);
});
ok('fits inside the 1000 characters /api/wa keeps', () => {
  assert.ok(sellerPageMessage('x'.repeat(700), { to: 'Azrul', slug: 'azrulcars', car: saga }).length < 1000);
});
console.log(`drevoLink: ${n} passed`);
