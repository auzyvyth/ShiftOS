// AD-COST: the ad code, link and cost maths (src/utils/adLink.js). Run: npm run test:adlink
import assert from 'node:assert/strict';
import { adLink, cleanAdCode, costPerTap, makeAdCode, parseSpend } from '../src/utils/adLink.js';

assert.equal(cleanAdCode('Alza Video, December!'), 'alza-video-december');
assert.equal(cleanAdCode('<script>alert(1)</script>'), 'script-alert-1-script');
assert.equal(cleanAdCode(null), '');
assert.equal(cleanAdCode('x'.repeat(90)).length, 40);

// Every made code passes the database check, whatever the seller typed.
const DB_CHECK = /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/;
for (const name of ['Raya', '  ', '车', 'a'.repeat(200), `${'b'.repeat(34)} c d e`, '---']) {
  for (const r of [() => 0, () => 0.999999, Math.random]) {
    const code = makeAdCode(name, r);
    assert.match(code, DB_CHECK, `${name} -> ${code}`);
    assert.equal(cleanAdCode(code), code, 'the landing page keeps the code unchanged');
  }
}
assert.equal(makeAdCode('车', () => 0), 'ad-0000');

assert.equal(adLink('https://example.test', 'ali', 'meta', 'raya-1a2b'), 'https://example.test/s/ali?src=fbads&ad=raya-1a2b');
assert.equal(adLink('https://example.test', 'ali', 'google', 'x'), 'https://example.test/s/ali?src=googleads&ad=x');

assert.equal(parseSpend('RM 1,200.50'), 1200.5);
assert.equal(parseSpend(''), 0);
assert.equal(parseSpend('-5'), null);
assert.equal(parseSpend('5.555'), null);
assert.equal(parseSpend('abc'), null);
assert.equal(parseSpend('99999999999'), null);

assert.equal(costPerTap(50, 4), 12.5);
assert.equal(costPerTap(50, 0), null);
assert.equal(costPerTap(0, 4), null);

console.log('adLink: all checks passed');
