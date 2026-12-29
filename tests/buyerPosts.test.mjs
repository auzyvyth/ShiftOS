// npm run test:buyerposts
import assert from 'node:assert/strict';
import { cleanCaption, cleanName, hasPhone, splitFeed, postPhotoPath } from '../src/utils/buyerPosts.js';

const at = (n) => `2026-12-29T0${n}:00:00Z`;
const { posts, highlights } = splitFeed([
  { id: 'p1', kind: 'post', images: ['a'], created_at: at(1) },
  { id: 'p2', kind: 'post', images: ['b'], created_at: at(3) },
  { id: 'h1', kind: 'highlight', title: 'Road trip', images: ['c'], created_at: at(1) },
  { id: 'h2', kind: 'highlight', title: ' Road  trip ', images: ['d'], created_at: at(4) },
  { id: 'h3', kind: 'highlight', title: 'Wash', images: ['e'], created_at: at(2) },
  { id: 'x', kind: 'post', images: [], created_at: at(5) },
]);
assert.deepEqual(posts.map((p) => p.id), ['p2', 'p1']);
assert.deepEqual(highlights.map((h) => h.name), ['Road trip', 'Wash']);
assert.deepEqual(highlights[0].items.map((i) => i.id), ['h1', 'h2']);
assert.equal(highlights[0].cover, 'd');

assert.equal(cleanName('  a   b  '), 'a b');
assert.equal(cleanName('x'.repeat(40), 30).length, 30);
assert.equal(cleanCaption('a\n\n\n\nb '), 'a\n\nb');
assert.equal(hasPhone('call 012-345 6789'), true);
assert.equal(hasPhone('2019 model, 80,000 km'), false);

const url = 'https://x.supabase.co/storage/v1/object/public/car-images/u1/posts/1-ab.jpg?v=2';
assert.equal(postPhotoPath(url, 'u1'), 'u1/posts/1-ab.jpg');
assert.equal(postPhotoPath(url, 'u2'), null);
assert.equal(postPhotoPath(url.replace('1-ab', '../secret'), 'u1'), null);
console.log('buyerPosts: ok');
