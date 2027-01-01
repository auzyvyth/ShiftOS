// The sideways nudge that keeps a drop-down on a phone screen (src/utils/keepOnScreen.js).
import assert from 'node:assert/strict';
import { screenShift, keepOnScreen } from '../src/utils/keepOnScreen.js';

assert.equal(screenShift(20, 320, 390), 0, 'fits: stays put');
assert.equal(screenShift(-210, 90, 390), 218, 'off the left edge: comes back to 8px in');
assert.equal(screenShift(200, 500, 390), -118, 'off the right edge: ends 8px in');
assert.equal(screenShift(40, 440, 390), -32, 'wider than the screen: lines up with the left edge');

// The element side, with a stand-in element (no browser needed).
globalThis.document = { documentElement: { clientWidth: 390 } };
const panel = (left, width, scale = 1) => ({
  style: { translate: '' },
  offsetWidth: width,
  getBoundingClientRect: () => ({ left, right: left + width * scale, width: width * scale }),
});
const off = panel(-210, 300);
keepOnScreen(off);
assert.equal(off.style.translate, '218px 0');
const fine = panel(20, 300);
keepOnScreen(fine);
assert.equal(fine.style.translate, '');
const scaled = panel(-42, 300, 0.5);
keepOnScreen(scaled);
assert.equal(scaled.style.translate, '100px 0', 'a half-size parent needs twice the CSS pixels');
keepOnScreen(null);

console.log('keepOnScreen: all passed');
