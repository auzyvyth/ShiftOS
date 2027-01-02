// WA-APP: WhatsApp web links become app links. Run: node tests/whatsappLink.test.mjs
import assert from 'node:assert/strict';
import { appWaUrl, isSellerWaRoute } from '../src/utils/whatsappLink.js';

const base = 'https://drevo.my/showroom';

assert.equal(appWaUrl('https://wa.me/60123456789', base), 'whatsapp://send?phone=60123456789');
assert.equal(appWaUrl('https://wa.me/+60123456789/', base), 'whatsapp://send?phone=60123456789');
assert.equal(appWaUrl('https://wa.me/60123456789?text=Hi%20ada%20%26%20%3F', base),
  'whatsapp://send?phone=60123456789&text=Hi%20ada%20%26%20%3F');
// A space written as + by URLSearchParams still arrives as a space.
assert.equal(appWaUrl('https://wa.me/60123456789?text=Hi+ada', base), 'whatsapp://send?phone=60123456789&text=Hi%20ada');
// Share links have no number.
assert.equal(appWaUrl('https://wa.me/?text=Tengok%20ni', base), 'whatsapp://send?text=Tengok%20ni');
assert.equal(appWaUrl('https://api.whatsapp.com/send/?phone=60123456789&text=Hi', base), 'whatsapp://send?phone=60123456789&text=Hi');
// Left as web links.
for (const no of ['https://wa.me/message/ABC123', 'https://wa.me/', 'https://facebook.com/x', '/showroom', '#', '', null, 'tel:+60123456789']) {
  assert.equal(appWaUrl(no, base), null, String(no));
}

assert.equal(isSellerWaRoute('/api/wa?car=1', base), true);
assert.equal(isSellerWaRoute('https://drevo.my/api/wa?slug=a', base), true);
assert.equal(isSellerWaRoute('https://evil.example/api/wa?slug=a', base), false);
assert.equal(isSellerWaRoute('/api/call-number?car=1', base), false);

console.log('whatsappLink: all passed');
