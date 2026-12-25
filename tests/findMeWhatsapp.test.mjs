// FINDME-ALERTS: the buyer's WhatsApp fallback number (src/utils/findMeWhatsapp.js).
import assert from 'node:assert/strict';
import { waNorm, waDisplay, waLink } from '../src/utils/findMeWhatsapp.js';

assert.equal(waNorm('012-345 6789'), '60123456789');
assert.equal(waNorm('+60 12 345 6789'), '60123456789');
assert.equal(waNorm('123456789'), '60123456789');
assert.equal(waNorm('011-2345 6789'), '601123456789');
assert.equal(waNorm(''), null);
assert.equal(waNorm('03-1234 5678'), null); // landline
assert.equal(waNorm('12345'), null);
assert.equal(waNorm('65 9123 4567'), null); // Singapore

assert.equal(waDisplay('60123456789'), '+60 12-345 6789');
assert.equal(waDisplay('601123456789'), '+60 11-2345 6789');

assert.equal(waLink('60123456789'), 'https://wa.me/60123456789');
assert.equal(waLink('60123456789', 'Hai ada kereta'), 'https://wa.me/60123456789?text=Hai%20ada%20kereta');
assert.equal(waLink('abc'), null);

console.log('findMeWhatsapp: all pass');
