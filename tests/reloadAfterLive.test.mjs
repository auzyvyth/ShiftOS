// npm run test:livehold - the app's own reload waits while a Live is open, then runs once.
import assert from 'node:assert/strict';
import { mock } from 'node:test';

globalThis.window = new EventTarget();
mock.timers.enable({ apis: ['setTimeout'] });
const { setLiveOpen } = await import('../src/lib/onlinePresence.js');
const { holdWhileLive, AFTER_LIVE_MS } = await import('../src/utils/reloadAfterLive.js');

let reloads = 0;
const reload = () => { reloads++; };

assert.equal(holdWhileLive(reload), false); // no Live: the caller reloads now

setLiveOpen(true);
assert.equal(holdWhileLive(reload), true);
assert.equal(holdWhileLive(reload), true);  // a second release during the same Live
mock.timers.tick(60 * 60_000);
assert.equal(reloads, 0);                   // still live an hour later

setLiveOpen(false);
mock.timers.tick(AFTER_LIVE_MS - 1);
assert.equal(reloads, 0);                   // "End" is still being sent
setLiveOpen(true);                          // opened again before the reload
mock.timers.tick(10_000);
assert.equal(reloads, 0);

setLiveOpen(false);
mock.timers.tick(AFTER_LIVE_MS);
assert.equal(reloads, 1);                   // once, however many releases asked

setLiveOpen(true);
setLiveOpen(false);
mock.timers.tick(10_000);
assert.equal(reloads, 1);                   // nothing left waiting

console.log('reloadAfterLive: all cases pass');
