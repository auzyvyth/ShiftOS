// LIVE-KEY: the studio background of a stock photo is keyed out, a real photo is left alone.
import assert from 'node:assert/strict';
import { keyOutPlainBg, plainLightBorder } from '../src/utils/whiteKey.js';

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok', name); };

// w x h photo filled with `bg`, with a car-coloured block (and an optional white bonnet strip).
function photo(w, h, bg, car = [60, 60, 70], bonnet = null) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    let c = bg;
    if (x >= 20 && x < 80 && y >= 15 && y < 45) c = car;
    if (bonnet && x >= 21 && x < 79 && y >= 16 && y < 22) c = bonnet(x, y);
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  return d;
}
const alpha = (d, w, x, y) => d[(y * w + x) * 4 + 3];

t('a plain light border reads as the studio colour', () => {
  const d = photo(100, 60, [230, 230, 230]);
  assert.deepEqual(plainLightBorder(d, 100, 60).map(Math.round), [230, 230, 230]);
});

t('the studio background goes, the car stays', () => {
  const d = photo(100, 60, [255, 255, 255]);
  assert.equal(keyOutPlainBg(d, 100, 60), true);
  assert.equal(alpha(d, 100, 2, 2), 0);
  assert.equal(alpha(d, 100, 95, 55), 0);
  assert.equal(alpha(d, 100, 50, 30), 255);
});

t('a white bonnet the same grey as the studio, inside the car outline, is kept', () => {
  // The bonnet runs 224..236 across (part of it exactly the studio grey), inside a 1px outline.
  const d = photo(100, 60, [230, 230, 230], [200, 200, 200], (x) => { const v = 224 + Math.round((x - 20) / 5); return [v, v, v]; });
  assert.equal(keyOutPlainBg(d, 100, 60), true);
  let kept = 0;
  for (let x = 21; x < 79; x++) for (let y = 16; y < 22; y++) if (alpha(d, 100, x, y) > 0) kept++;
  assert.ok(kept / (58 * 6) > 0.95, `bonnet kept ${kept}`);
});

t('a thin gap in the outline does not let the background into the bonnet', () => {
  const d = photo(100, 60, [230, 230, 230], [200, 200, 200], () => [230, 230, 230]);
  // A 2px gap in the top outline, right above the bonnet.
  for (const x of [50, 51]) { const i = (15 * 100 + x) * 4; d[i] = d[i + 1] = d[i + 2] = 230; }
  assert.equal(keyOutPlainBg(d, 100, 60), true);
  let kept = 0;
  for (let x = 24; x < 76; x++) for (let y = 18; y < 22; y++) if (alpha(d, 100, x, y) > 0) kept++;
  assert.ok(kept / (52 * 4) > 0.95, `bonnet kept ${kept}`);
});

t('a dark or busy border is not a studio photo', () => {
  const d = photo(100, 60, [40, 90, 40]);
  assert.equal(keyOutPlainBg(d, 100, 60), false);
  assert.equal(alpha(d, 100, 2, 2), 255);
});

t('a light but grainy wall is left alone', () => {
  const d = photo(100, 60, [235, 235, 235]);
  let s = 7;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const n = (s % 21) - 10;
    for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, Math.max(0, d[i + k] + n));
  }
  assert.equal(keyOutPlainBg(d, 100, 60), false);
});

console.log(`whiteKey: ${pass} passed`);
