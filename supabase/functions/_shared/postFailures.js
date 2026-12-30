// When a seller's post fails (POST-ALERT, 2026-12-30). ONE file with no imports, so the edge
// functions and `npm run test:postfail` share it.
//
// How it connects:
//   zernio-seller/index.ts   a hand-made post: a network Zernio refused -> alertPostFailed()
//   zernio-seller/sweep.ts   a queued post: the row ends 'failed' (never 'sent') -> alertPostFailed()
//                            also a sold car whose Facebook post would not come down
//   zernio-webhook           post.failed / post.partial (a network that failed later, e.g. TikTok)
//   salesman_notifications   type 'social_post_failed': its trigger sends the push, and tapping it
//                            opens Settings > Social media (SalesmanPremium.jsx)
//   AutoPostCard.jsx         reads seller_social_queue.error: 'partial:Instagram',
//                            'platform_failed:Facebook,Instagram' or 'takedown_failed'
const FAILED = ['failed', 'error'];
const LABEL = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok' };
export const MAX_ALERTS_A_DAY = 3; // one cause (a dead login, say) can fail many cars at once

const isFailed = (p) => FAILED.includes(String(p?.status || '').toLowerCase());

// platforms = [{platform, status, story?}] (zernio.ts platformsOf). A feed post and a Story on the
// same network are two entries.
export function postOutcome(platforms) {
  const list = Array.isArray(platforms) ? platforms : [];
  const names = (rows) => [...new Set(rows.map((p) => (LABEL[p.platform] || String(p.platform)) + (p.story ? ' Story' : '')))];
  return { failed: names(list.filter(isFailed)), ok: names(list.filter((p) => !isFailed(p))) };
}

// Networks where nothing at all went out (no comment auto-reply is set up there).
export function deadNetworks(platforms) {
  const list = Array.isArray(platforms) ? platforms : [];
  return [...new Set(list.map((p) => p.platform))].filter((n) => list.filter((p) => p.platform === n).every(isFailed));
}

// The queue row's error word: 'partial:' when something did go out.
export function outcomeError({ failed, ok }) {
  return failed.length ? `${ok.length ? 'partial' : 'platform_failed'}:${failed.join(',')}` : '';
}

// The alert's words (Malay, like the other social alerts). `what`:
//   'post'     -> the car did not reach some or all networks
//   'takedown' -> the car is sold and its Facebook post is still up
export function failText(car, outcome, what = 'post') {
  const name = [car?.year, car?.brand, car?.model].filter(Boolean).join(' ') || 'Satu kereta';
  if (what === 'takedown') {
    return {
      title: 'Siaran belum diturunkan',
      body: `${name} sudah terjual, tetapi siaran Facebook belum dapat diturunkan. Sila padamkan siaran itu di Facebook.`,
    };
  }
  const failed = outcome?.failed || [];
  const ok = outcome?.ok || [];
  return {
    title: failed.length && ok.length ? 'Siaran sebahagiannya gagal' : 'Siaran gagal',
    body: `${name}: gagal disiarkan ke ${failed.length ? failed.join(', ') : 'media sosial'}.`
      + (failed.length && ok.length ? ` ${ok.join(', ')} berjaya.` : '')
      + ' Buka Tetapan > Media sosial untuk menyemak.',
  };
}

// Once per car per day for each kind of alert, and at most MAX_ALERTS_A_DAY a day. Never throws:
// an alert that cannot be written must not undo the post or the queue row.
export async function alertPostFailed(admin, { sellerId, car, outcome, what = 'post' }) {
  try {
    const text = failText(car, outcome, what);
    const since = new Date(Date.now() - 86400000).toISOString();
    const { data } = await admin.from('salesman_notifications').select('id, ref_id, title')
      .eq('salesman_id', sellerId).eq('type', 'social_post_failed').gte('created_at', since).limit(20);
    const today = data || [];
    if (car?.id && today.some((n) => n.ref_id === car.id && n.title === text.title)) return false;
    if (today.length >= MAX_ALERTS_A_DAY) return false;
    const { error } = await admin.from('salesman_notifications').insert({
      salesman_id: sellerId, type: 'social_post_failed', ref_id: car?.id || null, ...text,
    });
    return !error;
  } catch (e) {
    console.error('post failed alert not saved', e instanceof Error ? e.message : String(e));
    return false;
  }
}
