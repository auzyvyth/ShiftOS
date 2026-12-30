// A phone that switches apps in the middle of a post often drops the REPLY, not the request: the
// server carries on and posts. So "no answer" is not "not posted". SellerPostSheet.jsx looks the
// post up (zernio-seller `recent`) before it says anything. Pure logic, tests/postRecovery.test.mjs.

export const CONFIRM_MS = 150000; // by then the server call has finished, one way or the other
const CLOCK_SLACK_MS = 5 * 60000; // the phone's clock against the post's server time

export const lostReply = (err) => !!err && (!err.error || err.error === 'network' || err.error === 'publish_unconfirmed');

export function findSentPost(posts, { slug, platforms, since }) {
  return (posts || []).find((p) => p.slug === slug
    && new Date(p.when).getTime() >= since - CLOCK_SLACK_MS
    && (p.platforms || []).some((x) => platforms.includes(x.platform))) || null;
}

export const whenVisible = (doc = document) => new Promise((resolve) => {
  if (doc.visibilityState !== 'hidden') { resolve(); return; }
  const on = () => {
    if (doc.visibilityState === 'hidden') return;
    doc.removeEventListener('visibilitychange', on);
    resolve();
  };
  doc.addEventListener('visibilitychange', on);
});

// { post } when found. { post: null, checked: true } when the list was read after CONFIRM_MS and the
// post is not there. { post: null, checked: false } when the list could not be read (or `stopped`).
export async function waitForPost({ recent, slug, platforms, since, visible = whenVisible, stopped = () => false,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now }) {
  let lateFailures = 0;
  while (!stopped()) {
    await visible();
    const { data, err } = await recent();
    const post = err ? null : findSentPost(data?.posts, { slug, platforms, since });
    if (post) return { post, checked: true };
    if (now() - since >= CONFIRM_MS) {
      if (!err) return { post: null, checked: true };
      lateFailures += 1;
      if (lateFailures >= 3) break;
    }
    await sleep(5000);
  }
  return { post: null, checked: false };
}
