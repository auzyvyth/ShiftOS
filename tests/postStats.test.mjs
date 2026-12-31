// POST-STATS (2026-12-23): views and likes of a seller's own posts. `npm run test:poststats`.
import assert from 'node:assert/strict';
import { analyticsReady, buildPostStats } from '../supabase/functions/_shared/postStats.js';

const test = (name, fn) => { fn(); console.log('ok -', name); };

const post = (id, nets, extra = {}) => ({
  post_id: id, slug: 'car-' + id, title: 'Car ' + id, when: '2026-12-20T02:00:00Z',
  platforms: nets.map(([platform, status = 'published']) => ({ platform, status, url: 'https://x/' + platform })),
  ...extra,
});
const entry = (platform, views, likes, syncStatus = 'synced') => ({ platform, syncStatus, analytics: { views, likes } });

test('a row that is not one of this seller\'s posts is dropped', () => {
  const r = buildPostStats([post('a', [['facebook']])], [{ latePostId: 'z', platforms: [entry('facebook', 999, 99)] }]);
  assert.equal(r.posts.length, 1);
  assert.equal(r.posts[0].views, null);
  assert.deepEqual(r.totals.facebook, { views: null, likes: null });
});

test('numbers are joined per network and totalled, from either list name', () => {
  const r = buildPostStats(
    [post('a', [['facebook'], ['instagram']]), post('b', [['tiktok']])],
    [
      { latePostId: 'a', platforms: [entry('facebook', 100, 5), entry('instagram', 50, 9)] },
      { postId: 'b', platformAnalytics: [entry('tiktok', 700, 40)] },
    ]);
  assert.deepEqual(r.posts.map((p) => p.post_id), ['b', 'a']); // most viewed first
  assert.equal(r.posts[1].views, 150);
  assert.equal(r.posts[1].likes, 14);
  assert.deepEqual(r.totals.tiktok, { views: 700, likes: 40 });
});

test('one row per network also works, and a feed post plus a Story add up', () => {
  const r = buildPostStats([post('a', [['facebook']])], [
    { latePostId: 'a', platform: 'facebook', analytics: { views: 10, likes: 1 } },
    { latePostId: 'a', platform: 'facebook', analytics: { views: 7, likes: 0 } },
  ]);
  assert.deepEqual(r.posts[0].nets.facebook, { views: 17, likes: 1, url: 'https://x/facebook' });
});

test('not synced yet, or not allowed, stays empty instead of 0', () => {
  const r = buildPostStats(
    [post('a', [['facebook'], ['instagram']])],
    [{ latePostId: 'a', platforms: [entry('facebook', 0, 0, 'pending'), entry('instagram', 0, 0)] }],
    ['instagram']);
  assert.equal(r.posts[0].views, null);
  assert.equal(r.posts[0].nets.facebook.views, null);
  assert.equal(r.posts[0].nets.instagram.likes, null);
});

test('impressions stand in when views is empty', () => {
  const r = buildPostStats([post('a', [['facebook']])],
    [{ latePostId: 'a', platforms: [{ platform: 'facebook', analytics: { views: 0, impressions: 42, likes: 2 } }] }]);
  assert.equal(r.posts[0].views, 42);
});

test('a failed or removed network is not listed', () => {
  const r = buildPostStats([post('a', [['facebook', 'failed']]), post('b', [['facebook', 'removed'], ['instagram']])], []);
  assert.deepEqual(r.posts.map((p) => p.post_id), ['b']);
  assert.deepEqual(Object.keys(r.posts[0].nets), ['instagram']);
});

test('each network keeps only the numbers it really reports', () => {
  const all = { views: 9, likes: 1, comments: 2, shares: 3, saves: 0, reach: 40, clicks: 0 };
  const r = buildPostStats([post('a', [['facebook'], ['instagram'], ['tiktok']])], [{ latePostId: 'a',
    platforms: ['facebook', 'instagram', 'tiktok'].map((platform) => ({ platform, syncStatus: 'synced', analytics: all })) }]);
  const extra = (n) => Object.keys(n).filter((k) => !['views', 'likes', 'url'].includes(k)).sort();
  assert.deepEqual(extra(r.posts[0].nets.facebook), ['clicks', 'comments', 'reach', 'shares']);
  assert.deepEqual(extra(r.posts[0].nets.instagram), ['comments', 'reach', 'saves', 'shares']);
  assert.deepEqual(extra(r.posts[0].nets.tiktok), ['comments', 'shares']);
  assert.equal(r.totals.facebook.reach, 40);
});

test('analyticsReady reads what Zernio says, and says nothing when it says nothing', () => {
  assert.equal(analyticsReady({ permissions: ['pages_manage_posts', 'read_insights'] }), true);
  assert.equal(analyticsReady({ permissions: ['instagram_business_manage_insights'] }), true);
  assert.equal(analyticsReady({ permissions: ['video.publish', 'user.info.stats'] }), true);
  assert.equal(analyticsReady({ scopeAreas: ['posting', 'analytics'] }), true);
  assert.equal(analyticsReady({ permissions: ['video.publish', 'video.list', 'user.info.basic'] }), false);
  assert.equal(analyticsReady({}), null);
});
