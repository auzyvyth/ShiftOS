import assert from 'node:assert/strict';
import { checkNews, textFor, timeProblem } from '../supabase/functions/_shared/newsRules.js';

const ok = (x) => assert.deepEqual(checkNews(x), { ok: true, errors: [] });
const bad = (x, code) => assert.ok(checkNews(x).errors.includes(code), `expected ${code}: ${JSON.stringify(checkNews(x))}`);

ok({ text: 'JPJ buka kaunter hujung minggu.', platforms: ['facebook', 'threads'] });
ok({ text: 'PUSPAKOM inspection rule changes. Source: https://www.jpj.gov.my', platforms: ['facebook'] });
ok({ text: 'x', platforms: ['instagram'], hasPhoto: true });
bad({ text: 'x', platforms: [] }, 'no_platform');
bad({ text: 'x', platforms: ['tiktok'] }, 'bad_platform');
bad({ text: 'x', platforms: ['facebook', 'facebook'] }, 'bad_platform');
bad({ text: '  ', platforms: ['facebook'] }, 'empty');
bad({ text: 'x', platforms: ['instagram'] }, 'instagram_needs_photo');
bad({ text: 'a'.repeat(501), platforms: ['threads'] }, 'too_long_threads');
ok({ text: 'a'.repeat(501), platforms: ['facebook'] });
ok({ text: 'a'.repeat(501), threadsText: 'short', platforms: ['facebook', 'threads'] });
ok({ text: '😀'.repeat(500), platforms: ['threads'] });
bad({ text: 'Cari di XDrive', platforms: ['facebook'] }, 'brand_old_name');
bad({ text: 'ok', threadsText: 'x-drive', platforms: ['threads'] }, 'brand_old_name');
bad({ text: Array.from({ length: 31 }, (_, i) => `#t${i}`).join(' '), platforms: ['instagram'], hasPhoto: true }, 'too_many_hashtags');

assert.equal(textFor('threads', { text: 'long', threadsText: ' short ' }), 'short');
assert.equal(textFor('facebook', { text: 'long', threadsText: 'short' }), 'long');

const now = new Date('2026-12-27T00:00:00Z');
assert.equal(timeProblem('2026-12-27T01:00:00Z', now), null);
assert.equal(timeProblem('2026-12-27T00:05:00Z', now), 'too_soon');
assert.equal(timeProblem('2027-03-27T00:00:00Z', now), 'too_far');
assert.equal(timeProblem('nope', now), 'bad_time');
console.log('newsRules ok');
