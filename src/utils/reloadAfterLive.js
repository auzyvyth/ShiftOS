/*
 * LIVE-HOLD (owner, 2026-12-31): a release must not close a seller's Live.
 * The app reloads itself after a release (main.jsx reloadOnceForChunk). While a Live presentation is open
 * (isLiveOpen, set by LivePresenter through lib/onlinePresence.js) that reload waits, and runs once the seller
 * has closed Live, its end report included. The Live screen's code is all downloaded when it opens (no import()
 * inside it), so it keeps working on the old version. Keep it that way, or load the new piece when Live opens.
 * The embedded demo on /for-salesmen never counts as live. A reload the person asks for is not held.
 * Test: npm run test:livehold
 */
import { isLiveOpen } from '../lib/onlinePresence.js';

// Closing Live sends "End" (set_live_listing null): give that request time before the page goes.
export const AFTER_LIVE_MS = 2000;

let waiting = null;

function onLiveChange() {
  if (isLiveOpen()) return;
  setTimeout(() => {
    if (!waiting || isLiveOpen()) return; // already run, or Live was opened again: keep waiting
    const run = waiting;
    waiting = null;
    window.removeEventListener('xd:live', onLiveChange);
    run();
  }, AFTER_LIVE_MS);
}

// True = a Live is open, so `reload` is kept for after it. False = the caller reloads now.
export function holdWhileLive(reload) {
  if (!isLiveOpen()) return false;
  if (!waiting) window.addEventListener('xd:live', onLiveChange);
  waiting = reload;
  return true;
}
