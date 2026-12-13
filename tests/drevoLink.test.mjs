// WA-LINK-2: ONE WhatsApp template for every buyer message (owner, 2026-12-13: "make it better").
// Run: npm run test:drevolink
import assert from 'node:assert/strict';
import {
  listingId, listingTitle, listingFacts, listingMessage, pageMessage, sellerPageLink, sellerCarLink, sellerPageMessage,
} from '../src/utils/drevoLink.js';
import { calcMessage } from '../src/utils/pageCalc.js';
import { budgetMessage } from '../src/utils/pageBudget.js';
import { SITE_URL } from '../src/config/site.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`  ok  ${name}`); };
const saga = { id: '33b9c1d2-0000-4000-8000-000000000000', slug: 'proton-saga-2026-33b9', year: 2026, brand: 'Proton', model: 'Saga', condition: 'new', is_model_card: true, selling_price: 38990, transmission: 'Auto' };
const civic = { id: 'a1b2c3d4-0000-4000-8000-000000000000', slug: 'honda-civic-2019-a1b2', year: 2019, brand: 'Honda', model: 'Civic', variant: '1.5 TC', condition: 'used', mileage: 68400, transmission: 'Auto', selling_price: 89800 };

ok('the full message: question, car card, picks, Drevo ref + source', () => {
  const m = sellerPageMessage(calcMessage({ depositPct: 0.1, years: 7 }), { to: 'Azrul', slug: 'azrulcars', car: { ...saga, variant: '1.5 Standard' }, ask: 'loan' });
  assert.equal(m, [
    'Hi Azrul, can you help me check a loan for this one?',
    `*2026 Proton Saga 1.5 Standard*\nRM38,990 · New · Auto\n${SITE_URL}/showroom/proton-saga-2026-33b9?ref=azrulcars`,
    "I'm looking at 10% down over 7 years.",
    'Ref DRV-33B9C1D2 · from your Drevo page',
  ].join('\n\n'));
});
ok('the first line is a question the seller can answer from the notification', () => {
  assert.match(listingMessage({ to: 'Azrul', car: civic }).split('\n')[0], /^Hi Azrul, is this car still available\?$/);
});
ok('a used car shows its mileage; a new one does not', () => {
  assert.equal(listingFacts({ car: civic }), 'RM89,800 · Used · 68k km · Auto');
  assert.ok(!listingFacts({ car: { ...saga, mileage: 12 } }).includes('km'));
});
ok('a model card with no variant reads "from"; a picked variant its own price', () => {
  assert.ok(listingFacts({ car: saga }).startsWith('from RM38,990'));
  assert.ok(listingFacts({ car: saga, variant: '1.5 Premium', price: 49990 }).startsWith('RM49,990'));
  assert.equal(listingTitle({ car: saga, variant: '1.5 Premium' }), '2026 Proton Saga 1.5 Premium');
});
ok('a hidden price is left out, never printed as a label', () => {
  assert.equal(listingFacts({ car: civic, hidePrice: true }), 'Used · 68k km · Auto');
});
ok('colour rides on the facts line', () => {
  assert.ok(listingFacts({ car: saga, variant: '1.5 Standard', colour: 'Ruby Red' }).endsWith('· Ruby Red'));
});
ok('the buyer\'s name only when known', () => {
  assert.match(listingMessage({ to: 'Azrul', from: 'Ali', car: civic }), /^Hi Azrul, this is Ali\. Is this car still available\?/);
  assert.match(listingMessage({ car: civic }), /^Hi, is this car still available\?/);
});
ok('Malay for a Malay reader, never mixed in one line', () => {
  const m = listingMessage({ to: 'Azrul', car: civic, link: 'https://drevo.my/showroom/x', lang: 'ms' });
  assert.equal(m, 'Salam Azrul, kereta ni masih ada?\n\n*2019 Honda Civic 1.5 TC*\nRM89,800 · Terpakai · 68k km · Auto\nhttps://drevo.my/showroom/x\n\nRuj. DRV-A1B2C3D4 · dari drevo.my');
  assert.match(listingMessage({ car: civic, ask: 'loan', lang: 'ms' }), /^Salam, kereta ni masih ada\?/, 'a context with no Malay line falls back to Malay, not English');
});
ok('Live says which number and where it came from', () => {
  const m = sellerPageMessage('', { to: 'Azrul', slug: 'azrulcars', car: saga, ask: 'live', n: 3, source: 'live' });
  assert.match(m, /^Hi Azrul, I'm watching your Live\. Is #3 still available\?/);
  assert.match(m, /Ref DRV-33B9C1D2 · from your Live on Drevo$/);
});
ok('no car: the question, details, the seller\'s page, the source', () => {
  assert.equal(sellerPageMessage('', { to: 'Azrul', slug: 'azrulcars' }),
    `Hi Azrul, I found your page on Drevo. Can you help me find a car?\n\n${SITE_URL}/s/azrulcars\n\nFrom your Drevo page`);
  assert.equal(pageMessage({ to: 'Azrul', ask: 'promo', lines: ['Proton X50: RM2,000 off', 'Ends Sunday'], link: 'L' }),
    'Hi Azrul, is this promo still on?\n\n*Proton X50: RM2,000 off*\nEnds Sunday\nL\n\nFrom your Drevo page');
});
ok('the buyer\'s picks in their own words', () => {
  assert.equal(calcMessage({ depositPct: 0, years: 5 }), "I'm looking at no deposit, over 5 years.");
  assert.equal(budgetMessage({ mode: 'pay', amount: 4000, depositPct: 0.1 }), 'My take-home pay is about RM4,000 a month, with 10% down.');
});
ok('Drevo ref = DRV- and the first 8 characters of the car id, none without one', () => {
  assert.equal(listingId(saga), 'DRV-33B9C1D2');
  assert.equal(listingId({}), null);
  assert.match(listingMessage({ car: { brand: 'Proton', model: 'Saga' } }), /\n\nFrom drevo\.my$/);
});
ok('links are always the main domain, slugs encoded', () => {
  assert.ok(SITE_URL.startsWith('https://') && !SITE_URL.includes('vercel.app'));
  assert.equal(sellerPageLink('a b&c'), `${SITE_URL}/s/a%20b%26c`);
  assert.equal(sellerCarLink({ id: '5a1d' }, 'x'), `${SITE_URL}/showroom/5a1d?ref=x`);
});
ok('no emoji (VOICE) and it fits the 1000 characters /api/wa keeps', () => {
  const m = sellerPageMessage('x'.repeat(600), { to: 'Azrul', slug: 'azrulcars', car: civic, ask: 'budget' });
  assert.ok(m.length < 1000);
  assert.ok(!/\p{Extended_Pictographic}/u.test(m));
});
console.log(`drevoLink: ${n} passed`);
