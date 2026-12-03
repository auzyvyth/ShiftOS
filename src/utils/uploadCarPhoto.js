// ONE car-photo upload: compress, store under the uploader's own uid folder (the storage RLS delete
// policy matches foldername[1] = auth.uid()), retry, return the public URL. Used by CarForm's photo
// picker AND the shoot flow, so a photo is stored the same way whichever way it was taken.
//
// Each file gets a unique path and upsert:true, so a client timeout that fires AFTER the object already
// landed makes the retry overwrite the same path instead of failing on a 409. The path carries
// Date.now() + a random suffix, so cache-control is immutable (a new photo is a new URL).
import { compressListingPhoto } from "./compressImage";

export async function uploadCarPhoto({ supabase, uid, file, compress = compressListingPhoto, attempts = 3 }) {
  const compressed = await compress(file);
  const rand = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
  const folder = uid ? `${uid}/` : "";
  const path = `${folder}${Date.now()}-${rand}-${(compressed.name || "photo.jpg").replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  let lastErr = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const { error } = await supabase.storage.from("car-images").upload(path, compressed, {
      upsert: true,
      contentType: compressed.type || "image/jpeg",
      cacheControl: "31536000",
    });
    if (!error) return supabase.storage.from("car-images").getPublicUrl(path).data.publicUrl;
    lastErr = error;
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  throw lastErr;
}
