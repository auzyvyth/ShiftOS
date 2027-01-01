// The car shown longest in this seller's last Live, kept ON THIS DEVICE ONLY (localStorage), for the
// concierge's "Yesterday's Live" card. No database: a Live run on another phone does not show here
// (that needs a column on live_sessions, which the owner has not approved).
//
// Where it connects: LivePresenter.jsx calls saveLastLive() as the shown car changes and at the end
// report; Concierge.jsx calls readLastLive(). The counts come from liveFocus (utils/liveMaths.js).
export const LAST_LIVE_KEY = (uid) => `xd_last_live_${uid}`;
export const LAST_LIVE_DAYS = 7;

// focus: { id, minutes, variantPicks, colourPicks } from liveFocus. Never throws.
export function saveLastLive(uid, focus, startedAt, storage = globalThis.localStorage) {
  if (!uid || !focus?.id) return;
  try {
    storage?.setItem(LAST_LIVE_KEY(uid), JSON.stringify({
      at: new Date(startedAt || Date.now()).getTime(), carId: focus.id, minutes: focus.minutes,
      variants: focus.variantPicks || 0, colours: focus.colourPicks || 0,
    }));
  } catch { /* private mode / full: the card just will not show */ }
}

export function readLastLive(uid, now = new Date(), storage = globalThis.localStorage) {
  if (!uid) return null;
  try {
    const v = JSON.parse(storage?.getItem(LAST_LIVE_KEY(uid)) || 'null');
    if (!v?.carId || !(Number(v.at) > now.getTime() - LAST_LIVE_DAYS * 86400000)) return null;
    return v;
  } catch { return null; }
}
