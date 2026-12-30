// BUYER-POSTS (owner, 2026-12-29): rules for a buyer's photo posts and highlights. Pure (tests/buyerPosts.test.mjs).
// One row = one POST (1 to 6 photos + caption) or one PHOTO of a highlight (rows with the same name make one circle).
// The database holds the same numbers (migration 20270117a_buyer_posts).
export const POST_PHOTOS = 6;
export const HL_PHOTOS = 10;
export const CAPTION_MAX = 200;
export const HL_NAME_MAX = 18;
export const PAGE_NAME_MAX = 30;
export const REPORT_REASONS = ['offensive', 'scam_suspicious', 'my_photo', 'other'];

export const cleanCaption = (s) => String(s || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, CAPTION_MAX);
export const cleanName = (s, max = HL_NAME_MAX) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max).trim();
// No phone numbers in typed words on a public page.
export const hasPhone = (s) => /\d{7,}/.test(String(s || '').replace(/[\s().+-]/g, ''));

const images = (r) => (Array.isArray(r?.images) ? r.images.filter((u) => typeof u === 'string' && u) : []);
const newestFirst = (a, b) => String(b.created_at).localeCompare(String(a.created_at));

export function splitFeed(rows) {
  const list = (Array.isArray(rows) ? rows : []).filter((r) => r && images(r).length);
  const posts = list.filter((r) => r.kind === 'post').sort(newestFirst);
  const byName = new Map();
  list.filter((r) => r.kind === 'highlight' && cleanName(r.title))
    .sort((a, b) => -newestFirst(a, b)) // inside a highlight: in the order they were added
    .forEach((r) => {
      const name = cleanName(r.title);
      if (!byName.has(name)) byName.set(name, { name, items: [] });
      byName.get(name).items.push({ id: r.id, src: images(r)[0], created_at: r.created_at });
    });
  // Circles: the highlight added to most recently comes first; its newest photo is the cover.
  const highlights = [...byName.values()]
    .map((h) => ({ ...h, cover: h.items[h.items.length - 1].src, at: h.items[h.items.length - 1].created_at }))
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { posts, highlights };
}

// The storage path of one of this user's own post photos, or null (never remove anything else).
export function postPhotoPath(url, userId) {
  const marker = `/storage/v1/object/public/car-images/${userId}/posts/`;
  const at = String(url || '').indexOf(marker);
  if (!userId || at < 0) return null;
  const file = String(url).slice(at + marker.length).split(/[?#]/)[0];
  return /^[A-Za-z0-9._-]+$/.test(file) ? `${userId}/posts/${file}` : null;
}
