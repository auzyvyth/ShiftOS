import { CONFIRM_MS, findSentPost, lostReply, waitForPost, whenVisible } from '../src/components/autopost/postRecovery.js';
let pass = 0, fail = 0;
const eq = (name, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? pass++ : fail++; if (!ok) console.log('FAIL', name, JSON.stringify(a), '!=', JSON.stringify(b)); };

eq('no reply at all', lostReply({ error: 'network' }), true);
eq('gateway timeout has no error code of ours', lostReply({ code: 'WORKER_LIMIT' }), true);
eq('server could not confirm', lostReply({ error: 'publish_unconfirmed' }), true);
eq('a real refusal is shown as it is', lostReply({ error: 'already_posted' }), false);
eq('success', lostReply(null), false);

const since = Date.parse('2026-12-28T14:00:00Z');
const want = { slug: 'car-a', platforms: ['facebook'], since };
const post = (over) => ({ post_id: 'p1', slug: 'car-a', when: '2026-12-28T14:00:20Z', platforms: [{ platform: 'facebook', status: 'published' }], ...over });
eq('finds the post', findSentPost([post()], want)?.post_id, 'p1');
eq('not another car', findSentPost([post({ slug: 'car-b' })], want), null);
eq('not an old post', findSentPost([post({ when: '2026-12-28T13:00:00Z' })], want), null);
eq('not another network', findSentPost([post({ platforms: [{ platform: 'tiktok' }] })], want), null);

// A clock that moves only when the loop sleeps.
const run = async (answers) => {
  let t = since, calls = 0;
  const out = await waitForPost({ ...want, visible: async () => {}, now: () => t, sleep: async (ms) => { t += ms; },
    recent: async () => answers(calls++, t - since) });
  return { out, calls, waited: t - since };
};
const found = await run((n) => (n < 2 ? { data: { posts: [] } } : { data: { posts: [post()] } }));
eq('found on a later look', [found.out.post?.post_id, found.calls], ['p1', 3]);
const absent = await run(() => ({ data: { posts: [] } }));
eq('not there: said only after the server had time to finish', [absent.out.checked, absent.waited >= CONFIRM_MS], [true, true]);
const offline = await run(() => ({ err: { error: 'network' } }));
eq('never readable: unsure, not "not posted"', offline.out, { post: null, checked: false });
const back = await run((n, ms) => (ms < CONFIRM_MS + 1 ? { err: { error: 'network' } } : { data: { posts: [post()] } }));
eq('connection back late still finds it', back.out.post?.post_id, 'p1');
eq('closed sheet stops the looking', await waitForPost({ ...want, stopped: () => true, recent: async () => { throw new Error('no'); } }), { post: null, checked: false });

let handler = null;
const doc = { visibilityState: 'hidden', addEventListener: (_, f) => { handler = f; }, removeEventListener: () => { handler = null; } };
let seen = false;
const waiting = whenVisible(doc).then(() => { seen = true; });
await Promise.resolve();
eq('waits while the app is in the background', seen, false);
doc.visibilityState = 'visible'; handler(); await waiting;
eq('goes on when they come back', [seen, handler], [true, null]);

console.log(`postRecovery: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
