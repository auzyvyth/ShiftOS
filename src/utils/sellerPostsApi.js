// SELLER-POSTS: every database / storage call for posts and highlights (rules: sellerPosts.js).
// Reads go through get_agent_posts (public, Drive pages only). Writes are the signed-in seller's own rows and
// files; row-level security decides, not this file. Photos live in car-images/<uid>/posts/, which the bucket
// already lets the seller write and delete.
import { supabase, publicClient } from '../supabaseClient';
import { compressImageFile, photoExt } from './compressImage';
import { postPhotoPath } from './sellerPosts';

const BUCKET = 'car-images';

// null = not available (the table is not there yet, or the read failed): the page then shows no posts UI at all.
export async function loadSellerPosts(slug) {
  const { data, error } = await publicClient.rpc('get_agent_posts', { p_slug: slug });
  return error || !Array.isArray(data) ? null : data;
}

export const removeFiles = (urls, userId) => {
  const paths = urls.map((u) => postPhotoPath(u, userId)).filter(Boolean);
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

// kind 'post': one row holding every photo. kind 'highlight': one row per photo under the same name.
// All or nothing: a failure removes the files that had already gone up.
export async function addSellerPost({ userId, kind, title, caption, files, onProgress }) {
  const urls = [];
  try {
    for (const file of files) {
      onProgress?.(urls.length + 1, files.length);
      urls.push(await uploadOne(file, userId));
    }
    const rows = kind === 'post'
      ? [{ seller_id: userId, kind, caption: caption || null, images: urls }]
      : urls.map((u) => ({ seller_id: userId, kind, title, images: [u] }));
    const { data, error } = await supabase.from('seller_posts').insert(rows).select('id');
    if (error || data?.length !== rows.length) throw error || new Error('not_saved');
  } catch (err) {
    await removeFiles(urls, userId);
    throw err;
  }
}

export async function deleteSellerPost({ id, urls, userId }) {
  const { data, error } = await supabase.from('seller_posts').delete().eq('id', id).select('id');
  if (error || !data?.length) throw error || new Error('not_deleted');
  await removeFiles(urls, userId);
}
