import assert from 'node:assert/strict';
import { BUYER_PACKS, packFor } from '../src/utils/buyerPack.js';

assert.deepEqual(['Aina', 'Ben', 'Chong', 'Devi', 'Elle'].map(packFor), ['mutiara', 'platinum', 'biru', 'hijau', 'mutiara']);
assert.equal(packFor('  aina'), packFor('AINA'));
assert.equal(packFor('@Ben'), packFor('Ben'));
assert.equal(packFor('Émi'), packFor('Emi'));
assert.equal(packFor(''), 'mutiara');
assert.equal(packFor(null), 'mutiara');
assert.ok(BUYER_PACKS.includes(packFor('陈伟')));
assert.ok(BUYER_PACKS.includes(packFor('7 Seater')));
console.log('buyerPack: ok');
