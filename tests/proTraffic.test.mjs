import assert from 'node:assert/strict';
import { series, months, platforms, platformOf, addDays } from '../src/components/pro/dashboard/proTraffic.js';

const today = '2026-12-23';
const row = (back, ch, v, t = 0) => ({ d: addDays(today, -back), ch, v, t });
const rows = [row(0, 'facebook', 10, 2), row(1, 'messenger', 5), row(6, 'direct', 3), row(40, 'tiktok', 8, 1), row(70, 'google', 4)];

assert.equal(platformOf('messenger'), 'facebook');
assert.equal(platformOf('search'), 'google');
assert.equal(platformOf('share'), 'shared');
assert.equal(platformOf('copy'), 'shared');
assert.equal(platformOf('autopost'), 'shared');
assert.equal(platformOf('direct'), 'direct');
assert.equal(platformOf(undefined), 'direct');
assert.equal(platformOf('threads'), 'other');
assert.equal(addDays('2026-12-31', 1), '2027-01-01');

const month = series(rows, 30, today);
assert.equal(month.points.length, 30);
assert.equal(month.total, 18);
assert.equal(month.points.at(-1).visits, 10);
assert.equal(month.points.at(-1).taps, 2);
// records reach back past the earlier window: 30 days before held 8 visits
assert.equal(month.delta, ((18 - 8) / 8) * 100);

const half = series(rows, 183, today);
assert.equal(half.total, 30);
assert.equal(half.delta, null); // nothing that old to compare with
assert.equal(half.points.reduce((s, p) => s + p.visits, 0), 30); // weeks cover every day once

const m = months(rows, 92, today);
assert.deepEqual(m.map((x) => x.key), ['2026-09', '2026-10', '2026-11', '2026-12']);
assert.equal(m.at(-1).current, true);
assert.equal(m.at(-1).tapped, true);
assert.equal(m[0].tapped, false);

const p = platforms(rows, 30, today);
assert.equal(p.total, 18);
assert.equal(p.bars.find((b) => b.key === 'facebook').value, 15);
assert.equal(p.bars.find((b) => b.key === 'direct').value, 3);
assert.equal(p.bars.find((b) => b.key === 'other').value, 0);
assert.deepEqual(platforms([], 30, today), { bars: p.bars.map((b) => ({ key: b.key, value: 0 })), total: 0, delta: null });

console.log('proTraffic ok');
