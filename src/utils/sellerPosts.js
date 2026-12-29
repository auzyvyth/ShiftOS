// SELLER-POSTS (owner, 2026-12-29: "make users be able to upload images post and highlights posts"): the rules for
// a Drive seller's own photo posts and highlights on the Profile-style page. Pure (tests/sellerPosts.test.mjs).
// One row = one POST (1 to 6 photos + caption) or one PHOTO of a highlight (rows with the same name make one circle).
export const POST_PHOTOS = 6;
export const CAPTION_MAX = 200;
export const HL_NAME_MAX = 18;
export const ROW_CAP = 150; // per seller, posts + highlight photos (the database holds the same number)

export const cleanCaption = (s) => String(s || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, CAPTION_MAX);
export const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, HL_NAME_MAX);
// Same rule as the rest of the page's typed words: no phone numbers, buyers use the WhatsApp button.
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

// The storage path of one of this seller's own post photos, or null (never remove anything else).
export function postPhotoPath(url, userId) {
  const marker = `/storage/v1/object/public/car-images/${userId}/posts/`;
  const at = String(url || '').indexOf(marker);
  if (!userId || at < 0) return null;
  const file = String(url).slice(at + marker.length).split(/[?#]/)[0];
  return /^[A-Za-z0-9._-]+$/.test(file) ? `${userId}/posts/${file}` : null;
}
