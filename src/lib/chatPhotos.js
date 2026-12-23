// Photos in chat (CHAT-PHOTOS, 2026-12-20). Everything that talks to Storage
// for chat photos lives here, so the components stay about layout.
//
// How it connects:
//   ChatPhotoButton.jsx  -> preparePhoto() + uploadPhoto() + sendPhotoMessage()
//   ChatPhotos.jsx       -> signedUrls() to show a message's photos
//   database             -> bucket chat-images, policies, chat_messages.image_paths
//                           (supabase/migrations/20261222a_chat_photos.sql)
//
// Privacy: the bucket is PRIVATE. Nobody gets a permanent link. Each viewer
// asks for a short-lived signed link, and Storage only signs it for the two
// sides of that chat (policy chat_images_read).

import { supabase } from '../supabaseClient';
import { compressImageFile, photoExt } from '../utils/compressImage';

export const CHAT_PHOTO_BUCKET = 'chat-images';
export const MAX_PHOTOS = 4;        // also checked in the database
const MAX_BYTES = 5 * 1024 * 1024;  // bucket limit
const SIGNED_TTL = 60 * 10;         // 10 minutes; re-signed when it runs out
const OK_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Phone photo -> small re-encoded file. Re-encoding through a canvas is also
// what strips EXIF, including the GPS location a camera writes into a photo.
// So we NEVER upload the original: if the browser cannot decode it (some HEIC
// files on a desktop browser), we refuse rather than send it as it is.
export async function preparePhoto(file) {
  if (!file || (!String(file.type || '').startsWith('image/') && !/\.hei[cf]$/i.test(file.name || ''))) {
    throw new Error('not_image');
  }
  const out = await compressImageFile(file, { maxDim: 1600, quality: 0.8 });
  if (!out || out === file || !OK_TYPES.has(out.type)) throw new Error('unsupported');
  if (out.size > MAX_BYTES) throw new Error('too_big');
  return out;
}

// One upload. Path is {thread_id}/{uuid}.{ext}; the database checks that exact
// shape (chat_image_can_upload) and that the uploader is a side of an open chat.
export async function uploadPhoto(threadId, blob) {
  const path = `${threadId}/${crypto.randomUUID()}.${photoExt(blob)}`;
  const { error } = await supabase.storage.from(CHAT_PHOTO_BUCKET)
    .upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: '3600' });
  if (error) throw error;
  return path;
}

// A photo the sender uploaded and then cancelled. Best effort: anything left
// behind is removed by the daily clean-up (purge-chat-images).
export function removePhotos(paths) {
  if (!paths?.length) return Promise.resolve();
  return supabase.storage.from(CHAT_PHOTO_BUCKET).remove(paths).then(() => {}, () => {});
}

// The message itself. body is empty: the database fills body_ai with "Gambar"
// so the inbox, push and email previews have something to say. Realtime then
// brings the row into the open thread (useChatThread), like any message.
export async function sendPhotoMessage({ threadId, role, paths }) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  const { error } = await supabase.from('chat_messages').insert({
    thread_id: threadId, sender_role: role, sender_id: user.id, body: '', image_paths: paths,
  });
  if (error) {
    console.error('chat photo send:', error);
    return { ok: false, rateLimited: error.code === '23514' || /rate/i.test(error.message || '') };
  }
  return { ok: true };
}

// Signed links, cached until shortly before they expire so scrolling the chat
// does not ask Storage again for every bubble.
const cache = new Map(); // path -> { url, until }
export async function signedUrls(paths) {
  const now = Date.now();
  const missing = paths.filter(p => !(cache.get(p)?.until > now));
  if (missing.length) {
    const { data, error } = await supabase.storage.from(CHAT_PHOTO_BUCKET).createSignedUrls(missing, SIGNED_TTL);
    if (error) console.error('chat photo sign:', error);
    (data || []).forEach((d) => {
      if (d.signedUrl && !d.error) cache.set(d.path, { url: d.signedUrl, until: now + (SIGNED_TTL - 60) * 1000 });
    });
  }
  // null = not available (deleted after 90 days, or no access).
  return paths.map(p => cache.get(p)?.url || null);
}

// CHAT-VOICE: a recording goes to the same private bucket and clean-up as photos, one per message.
export const voicePath = (threadId) => `${threadId}/${crypto.randomUUID()}.wav`;

export async function uploadVoice(path, blob) {
  const { error } = await supabase.storage.from(CHAT_PHOTO_BUCKET)
    .upload(path, blob, { contentType: 'audio/wav', upsert: false, cacheControl: '3600' });
  if (error) throw error;
}
