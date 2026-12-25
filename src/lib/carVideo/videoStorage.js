// Where a shrunk car video goes (CAR-VIDEO, 2026-12-25): the storage adapter.
//
// Today there is one real store, Cloudflare R2, reached through a signed link from the edge function
// `car-video-upload` (supabase/functions/car-video-upload). The phone PUTs the file straight to R2,
// so the video never touches Supabase Storage, the database or Vercel. Only the public address is
// saved, in car_listings.video_url.
//
// Until R2 is set up (the function answers `not_configured`, or is not deployed yet) the adapter
// says `preview`: the seller can still shrink and watch the clip on the phone, but nothing is saved.
// That is how staging tests the shrinking before the bucket exists.
//
// To move to another store later (e.g. Bunny Stream), add an adapter with the same
// `upload(blob, { onProgress, signal })` -> { url } shape and pick it in getVideoStore().
import { supabase } from '../../supabaseClient';

export class StoreError extends Error {
  constructor(code) { super(code); this.code = code; }
}

async function askForLink(size) {
  const { data, error } = await supabase.functions.invoke('car-video-upload', { body: { size, type: 'video/mp4' } });
  if (!error) return data;
  let j = null;
  try { j = await error.context?.json?.(); } catch { /* not json */ }
  const status = error.context?.status;
  // Not deployed yet (404) or no R2 secrets yet (503): preview only.
  if (status === 404 || j?.error === 'not_configured') return { error: 'not_configured' };
  return { error: j?.error || 'network' };
}

function put(url, blob, contentType, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new StoreError(`upload_${xhr.status}`)));
    xhr.onerror = () => reject(new StoreError('network'));
    xhr.onabort = () => reject(new StoreError('cancelled'));
    if (signal) signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(blob);
  });
}

const r2Store = {
  name: 'r2',
  async upload(blob, { onProgress, signal } = {}) {
    const link = await askForLink(blob.size);
    if (link?.error === 'not_configured') return { preview: true };
    if (link?.error || !link?.upload_url) throw new StoreError(link?.error || 'network');
    await put(link.upload_url, blob, link.content_type || 'video/mp4', onProgress, signal);
    return { url: link.public_url };
  },
};

export function getVideoStore() {
  return r2Store;
}
