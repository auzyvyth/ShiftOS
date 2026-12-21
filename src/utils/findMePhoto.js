// FINDME-5: the buyer's own photo of the used car they want (migration 20261221d).
// Storage bucket `find-me-photos`, one file per request at '<buyer id>/<uuid>.<ext>'.
// The path is saved on find_me_posts.car_photo; the read functions hand it back only to the
// buyer and to approved sellers (owner's call, 20 Dec), so visitors never get the URL.
//
// Used by: src/pages/findme/FindMeWizard.jsx (form step 'photo' + submit),
//          src/pages/findme/FindMeRequest.jsx (add / change / remove on the buyer's own request),
//          src/pages/findme/shared.jsx (photoFor: buyer photo first, then the catalogue photo).
import { supabase } from '../supabaseClient';
import { compressImageFile } from './compressImage';

export const FIND_ME_PHOTO_BUCKET = 'find-me-photos';

export const findMePhotoUrl = (path) =>
  (path ? supabase.storage.from(FIND_ME_PHOTO_BUCKET).getPublicUrl(path).data?.publicUrl || null : null);

// A phone photo -> a small JPEG data URL, small enough to sit in the form's saved draft
// (localStorage) while a guest signs in.
export async function photoToDataUrl(file) {
  const small = await compressImageFile(file, { maxDim: 1200, quality: 0.78 });
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(small);
  });
}

// A data URL -> Blob without fetch(): the site's Content-Security-Policy (vercel.json,
// connect-src) does not allow fetch('data:...'), which made every upload fail silently on
// staging (owner found it 20 Dec: the photo never appeared).
export function dataUrlToBlob(dataUrl) {
  const [head, body] = String(dataUrl).split(',');
  const type = (head.match(/^data:([^;]+)/) || [])[1] || 'image/jpeg';
  const bin = atob(body || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

// Upload a data URL into the signed-in buyer's folder. Returns the path, or null when the
// upload fails (for example before the 20261221d migration made the bucket).
export async function uploadFindMePhoto(dataUrl) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !dataUrl) return null;
    const blob = dataUrlToBlob(dataUrl);
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(FIND_ME_PHOTO_BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
    return error ? null : path;
  } catch {
    return null;
  }
}
