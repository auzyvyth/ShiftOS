// BUYER-POSTS: every database / storage call for buyer posts (rules: buyerPosts.js). Row-level security decides
// who may do what, not this file. Photos live in car-images/<uid>/posts/.
import { supabase, publicClient } from '../supabaseClient';
import { compressImageFile, photoExt } from './compressImage';
import { postPhotoPath } from './buyerPosts';

const BUCKET = 'car-images';

// The public page. { page: null } = nothing to show; failed = the read itself failed.
export async function loadBuyerPage(handle) {
  const { data, error } = await publicClient.rpc('get_buyer_page', { p_handle: handle });
  return { page: error ? null : data, failed: !!error };
}

// The signed-in buyer's own page and posts. null = not available (tables not there yet, or the read failed).
export async function loadMyPosts(userId) {
  const [page, posts] = await Promise.all([
    supabase.from('buyer_pages').select('handle, display_name').eq('user_id', userId).maybeSingle(),
    supabase.from('buyer_posts').select('id, kind, title, caption, images, created_at').eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);
  if (page.error || posts.error) return null;
  return { handle: page.data?.handle || '', name: page.data?.display_name || '', rows: posts.data || [] };
}

export const removeFiles = (urls, ownerId) => {
  const paths = urls.map((u) => postPhotoPath(u, ownerId)).filter(Boolean);
  return paths.length ? supabase.storage.from(BUCKET).remove(paths).catch(() => {}) : Promise.resolve();
};

async function uploadOne(file, userId) {
  const blob = await compressImageFile(file, { maxDim: 1440, quality: 0.82 });
  const type = blob.type || 'image/jpeg';
  // A format the browser cannot redraw (HEIC on some phones) comes back untouched: say so before uploading.
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) throw new Error('bad_photo');
  const path = `${userId}/posts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${photoExt({ type })}`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false, cacheControl: '31536000' });
  if (up.error) throw up.error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// Makes the buyer's public page on the first post, and keeps the shown name up to date.
async function savePage(userId, name, hasPage) {
  const { error } = hasPage
    ? await supabase.from('buyer_pages').update({ display_name: name }).eq('user_id', userId)
    : await supabase.from('buyer_pages').insert({ user_id: userId, display_name: name });
  if (error && error.code !== '23505') throw error;
}

// kind 'post': one row holding every photo. kind 'highlight': one row per photo under the same name.
// All or nothing: a failure removes the files that had already gone up.
export async function addBuyerPost({ userId, hasPage, pageName, kind, title, caption, files, onProgress }) {
  await savePage(userId, pageName, hasPage);
  const urls = [];
  try {
    for (const file of files) {
      onProgress?.(urls.length + 1, files.length);
      urls.push(await uploadOne(file, userId));
    }
    const rows = kind === 'post'
      ? [{ user_id: userId, kind, caption: caption || null, images: urls }]
      : urls.map((u) => ({ user_id: userId, kind, title, images: [u] }));
    const { data, error } = await supabase.from('buyer_posts').insert(rows).select('id');
    if (error || data?.length !== rows.length) throw error || new Error('not_saved');
  } catch (err) {
    await removeFiles(urls, userId);
    throw err;
  }
}

export async function deleteBuyerPost({ id, urls, ownerId }) {
  const { data, error } = await supabase.from('buyer_posts').delete().eq('id', id).select('id');
  if (error || !data?.length) throw error || new Error('not_deleted');
  await removeFiles(urls, ownerId);
}

export const reportBuyerPost = (id, reason, note) =>
  supabase.rpc('report_buyer_post', { p_post_id: id, p_reason: reason, p_note: note || null });
