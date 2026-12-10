// "One ask at a time" on a seller's first landing (owner, 2026-12-10: a new Lite seller
// got the tour, the install card, the approved banner, Get verified, the setup list and
// the silent-car card all at once).
//
// While a welcome tour is open, anything that would pop up beside it waits. The tour
// lives inside the seller panel but the install card is mounted app-wide (App.jsx), so
// this is a tiny shared flag both can see. It holds no data and writes nothing.
import { useSyncExternalStore } from 'react';

let busy = false;
const subs = new Set();

export function setFirstRunBusy(next) {
  const v = !!next;
  if (v === busy) return;
  busy = v;
  subs.forEach((fn) => { try { fn(); } catch { /* one bad subscriber must not stop the rest */ } });
}

const subscribe = (fn) => { subs.add(fn); return () => { subs.delete(fn); }; };
const snapshot = () => busy;

// True while a first-run tour is on screen.
export function useFirstRunBusy() {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
