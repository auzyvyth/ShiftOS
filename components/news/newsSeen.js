import { markStarterTask } from '../../utils/starterTasks.js';
import { supabase } from '../../supabaseClient.js';
// ONE "seen" rule for every "what's new" pop-up (2026-12-02). A pop-up that
// shows itself counts as seen once it has been on screen OR was closed, however
// fast: they used to save only after 1.5s on screen, so a seller who tapped X
// at once got it again on every visit. The account flag (profiles.starter_tasks)
// is the real record. The device copy covers what the account flag cannot: a
// save that failed (offline), and the panel painting from its saved copy of the
// profile (up to 30 days old) before the fresh one arrives.
const sessionKey = (uid, key) => `xd_news_seen_${uid}_${key}`;
export function seenOnDevice(uid, key) {
    if (!uid)
        return false;
    try {
        return !!localStorage.getItem(sessionKey(uid, key));
    }
    catch {
        return false;
    }
}
// Writes to starter_tasks go one at a time: each re-reads the row and writes it
// back, so two at once would let the later one erase the earlier one's key.
let queue = Promise.resolve();
const inTurn = (fn) => { queue = queue.then(fn, fn); return queue; };
export function markNewsSeen(uid, key, currentTasks) {
    if (!uid || !key)
        return;
    try {
        localStorage.setItem(sessionKey(uid, key), '1');
    }
    catch { /* storage blocked */ }
    inTurn(() => markStarterTask(uid, key, currentTasks));
}
// Change starter_tasks with `fn(tasks) => nextTasks`, in the same one-at-a-time line as the stamps
// below (each re-reads the row first). For pop-up state that must survive a new device, like the
// brand deals pop-up's one-model-a-day record (utils/offerDaily.js). Never throws.
export function patchStarterTasks(uid, fn) {
    if (!uid || typeof fn !== 'function')
        return Promise.resolve();
    return inTurn(async () => {
        try {
            const { data: row } = await supabase.from('profiles').select('starter_tasks').eq('id', uid).maybeSingle();
            const tasks = row?.starter_tasks && typeof row.starter_tasks === 'object' ? row.starter_tasks : {};
            await supabase.from('profiles').update({ starter_tasks: fn(tasks) }).eq('id', uid);
        }
        catch { /* the device copy in the caller still holds for this visit */ }
    });
}
// NEWS-FUNNEL (owner, 2026-12-13: "see where our pop-up falls off"). Each step a
// seller reaches is stamped once on their own account, starter_tasks.news_log.<news>,
// and the console reads it (Marketplace > Pop-ups, get_news_funnel). Stamps, counts
// and step names only: nothing about a buyer. `count` steps add one each time
// (Later); `value` steps keep the last value (where they skipped); the rest keep
// the FIRST time only. Never blocks or throws: a lost stamp only undercounts.
const stamped = new Set();
export function logNewsStep(uid, news, step, { count = false, value } = {}) {
    if (!uid || !news || !step)
        return Promise.resolve();
    const once = !count && value === undefined;
    const memo = `${uid}:${news}:${step}`;
    if (once && stamped.has(memo))
        return Promise.resolve();
    if (once)
        stamped.add(memo);
    return inTurn(async () => {
        try {
            const { data: row } = await supabase.from('profiles').select('starter_tasks').eq('id', uid).maybeSingle();
            const tasks = row?.starter_tasks || {};
            const logs = tasks.news_log && typeof tasks.news_log === 'object' ? tasks.news_log : {};
            const log = logs[news] && typeof logs[news] === 'object' ? { ...logs[news] } : {};
            const now = new Date().toISOString();
            if (count) {
                log[step] = (Number(log[step]) || 0) + 1;
                log[`${step}_at`] = now;
            }
            else if (value !== undefined) {
                log[step] = value;
                log[`${step}_at`] = now;
            }
            else if (!log[step])
                log[step] = now;
            else
                return;
            await supabase.from('profiles').update({ starter_tasks: { ...tasks, news_log: { ...logs, [news]: log } } }).eq('id', uid);
        }
        catch { /* analytics only */ }
    });
}
// The "new look" news is only for accounts that knew the OLD look (owner, 2026-12-03): a seller who
// signed up after the release has nothing to compare it with, and it got in the way of their first steps.
const LOOK_RELEASED = '2026-11-27';
export function isNewAccount(profile) {
    return !!profile?.created_at && String(profile.created_at).slice(0, 10) >= LOOK_RELEASED;
}
