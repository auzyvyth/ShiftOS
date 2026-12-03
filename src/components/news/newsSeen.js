import { markStarterTask } from '../../utils/starterTasks';

// ONE "seen" rule for every "what's new" pop-up (2026-12-02). A pop-up that
// shows itself counts as seen once it has been on screen OR was closed, however
// fast: they used to save only after 1.5s on screen, so a seller who tapped X
// at once got it again on every visit. The account flag (profiles.starter_tasks)
// is the real record. The device copy covers what the account flag cannot: a
// save that failed (offline), and the panel painting from its saved copy of the
// profile (up to 30 days old) before the fresh one arrives.
const sessionKey = (uid, key) => `xd_news_seen_${uid}_${key}`;

export function seenOnDevice(uid, key) {
  if (!uid) return false;
  try { return !!localStorage.getItem(sessionKey(uid, key)); } catch { return false; }
}

export function markNewsSeen(uid, key, currentTasks) {
  if (!uid || !key) return;
  try { localStorage.setItem(sessionKey(uid, key), '1'); } catch { /* storage blocked */ }
  markStarterTask(uid, key, currentTasks);
}

// The "new look" news is only for accounts that knew the OLD look (owner, 2026-12-03): a seller who
// signed up after the release has nothing to compare it with, and it got in the way of their first steps.
const LOOK_RELEASED = '2026-11-27';
export function isNewAccount(profile) {
  return !!profile?.created_at && String(profile.created_at).slice(0, 10) >= LOOK_RELEASED;
}
