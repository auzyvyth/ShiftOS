// npm run test:chunkreload - the app may reload itself at most twice in 10 minutes, never twice in 10 seconds.
import assert from 'node:assert/strict';
import { nextReloads, RELOAD_WINDOW_MS } from '../src/utils/chunkReload.js';

const T = 1_800_000_000_000;
assert.deepEqual(nextReloads([], T), [T]);                       // first failure: reload
assert.equal(nextReloads([T], T + 5_000), null);                 // 5 s later: no
assert.deepEqual(nextReloads([T], T + 25_000), [T, T + 25_000]); // slow line, second try: yes
assert.equal(nextReloads([T, T + 25_000], T + 50_000), null);    // third: stop, show the error screen
assert.equal(nextReloads([T, T + 25_000], T + 5 * 60_000), null);
const later = T + 25_000 + RELOAD_WINDOW_MS;
assert.deepEqual(nextReloads([T, T + 25_000], later), [later]);  // 10 minutes on: allowed again
assert.deepEqual(nextReloads('junk', T), [T]);                   // damaged storage
assert.deepEqual(nextReloads([T + 60_000], T), [T]);             // phone clock moved back

// The old loop: a page file that fails 15 s after every load. It must end.
let times = [], now = T, reloads = 0;
for (let i = 0; i < 20; i++) { const n = nextReloads(times, now); if (!n) break; times = n; reloads++; now += 15_000; }
assert.equal(reloads, 2);

console.log('chunkReload: all cases pass');
