// WA-LINK-2: every WhatsApp from a seller's page ends with "Found on Drevo: <link>".
// Run: npm run test:drevolink
import assert from 'node:assert/strict';
import { withDrevoLink, sellerPageLink, sellerCarLink, sellerPageMessage, DREVO_LINE } from '../src/utils/drevoLink.js';
import { SITE_URL } from '../src/config/site.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`  ok  ${name}`); };

ok('the line is the car page wording (WA-LINK-1)', () => {
  assert.equal(DREVO_LINE, 'Found on Drevo:');
});
ok('text, a blank line, then the link', () => {
  assert.equal(withDrevoLink('Hi Azrul.', 'https://drevo.my/s/azrulcars'), 'Hi Azrul.\n\nFound on Drevo: https://drevo.my/s/azrulcars');
});
ok('no link leaves the text alone', () => {
  assert.equal(withDrevoLink('Hi Azrul.', null), 'Hi Azrul.');
});
ok('the page link is the main domain, never the current host', () => {
  assert.equal(sellerPageLink('azrulcars'), `${SITE_URL}/s/azrulcars`);
  assert.ok(SITE_URL.startsWith('https://') && !SITE_URL.includes('vercel.app'));
});
ok('a car links its own page and keeps the seller on it', () => {
  assert.equal(sellerCarLink({ id: 'x', slug: 'proton-saga-2026-33b9' }, 'azrulcars'), `${SITE_URL}/showroom/proton-saga-2026-33b9?ref=azrulcars`);
});
ok('a car with no slug falls back to its id', () => {
  assert.equal(sellerCarLink({ id: '5a1d' }, 'azrulcars'), `${SITE_URL}/showroom/5a1d?ref=azrulcars`);
});
ok('a message with a car links the car, without one links the page', () => {
  const car = { id: 'x', slug: 'honda-city-2026-1' };
  assert.match(sellerPageMessage('Hi.', { slug: 'airymotors', car }), /Found on Drevo: https:\/\/drevo\.my\/showroom\/honda-city-2026-1\?ref=airymotors$/);
  assert.match(sellerPageMessage('Hi.', { slug: 'airymotors' }), /Found on Drevo: https:\/\/drevo\.my\/s\/airymotors$/);
});
ok('a slug is encoded, so nothing can break out of the link', () => {
  assert.equal(sellerPageLink('a b&c'), `${SITE_URL}/s/a%20b%26c`);
});
ok('the line fits inside the 1000 characters /api/wa keeps', () => {
  const long = 'x'.repeat(900);
  assert.ok(sellerPageMessage(long, { slug: 'airymotors', car: { slug: 'honda-city-2026-1' } }).length < 1000);
});
console.log(`drevoLink: ${n} passed`);
