// SELLER-POSTS rules: npm run test:sellerposts
import assert from 'node:assert/strict';
import { splitFeed, postPhotoPath, hasPhone, cleanName } from '../src/utils/sellerPosts.js';

const u = 'aaaaaaaa-0000-0000-0000-000000000001';
const url = (f) => `https://x.supabase.co/storage/v1/object/public/car-images/${u}/posts/${f}`;
const feed = splitFeed([
  { id: '1', kind: 'post', images: [url('a.jpg')], created_at: '2026-12-01T00:00:00Z' },
  { id: '2', kind: 'post', images: [url('b.jpg')], created_at: '2026-12-02T00:00:00Z' },
  { id: '3', kind: 'highlight', title: 'Deliveries', images: [url('c.jpg')], created_at: '2026-12-01T00:00:00Z' },
  { id: '4', kind: 'highlight', title: 'Deliveries', images: [url('d.jpg')], created_at: '2026-12-05T00:00:00Z' },
  { id: '5', kind: 'highlight', title: 'Workshop', images: [url('e.jpg')], created_at: '2026-12-03T00:00:00Z' },
  { id: '6', kind: 'post', images: [], created_at: '2026-12-09T00:00:00Z' },
]);
assert.deepEqual(feed.posts.map((p) => p.id), ['2', '1']);
assert.deepEqual(feed.highlights.map((h) => h.name), ['Deliveries', 'Workshop']);
assert.deepEqual(feed.highlights[0].items.map((i) => i.id), ['3', '4']);
assert.equal(feed.highlights[0].cover, url('d.jpg'));
assert.deepEqual(splitFeed(null), { posts: [], highlights: [] });
assert.equal(postPhotoPath(url('a.jpg'), u), `${u}/posts/a.jpg`);
assert.equal(postPhotoPath(url('../x.jpg'), u), null);
assert.equal(postPhotoPath(url('a.jpg'), 'someone-else'), null);
assert.equal(hasPhone('call 012-345 6789'), true);
assert.equal(hasPhone('2019 model, 45,000 km'), false);
assert.equal(cleanName('  Happy    buyers of the month  '), 'Happy buyers of th');
console.log('sellerPosts: ok');
