import { useEffect, useState } from 'react';
import { publicClient } from '../supabaseClient';
import { cleanColourImages } from '../utils/colourPhotos';

// Per-colour photos of one model (new_car_model_media.colour_images, public read). Cached per model for
// the page's life. A failed read, or the column not existing yet (migration 20261208a), is an EMPTY map:
// a live stage keeps its normal photo and never shows an error.
const cache = new Map();
const pending = new Map();

function load(brand, model) {
  const key = `${brand}|${model}`;
  if (!pending.has(key)) {
    pending.set(key, Promise.resolve(
      publicClient.from('new_car_model_media').select('colour_images').eq('brand', brand).eq('model', model).maybeSingle(),
    ).then(({ data, error }) => { cache.set(key, error ? {} : cleanColourImages(data?.colour_images)); })
      .catch(() => { cache.set(key, {}); }));
  }
  return pending.get(key);
}

export function useColourPhotos(brand, model) {
  const key = brand && model ? `${brand}|${model}` : null;
  const [, bump] = useState(0);
  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    if (!cache.has(key)) load(brand, model).then(() => { if (live) bump((n) => n + 1); });
    return () => { live = false; };
  }, [key, brand, model]);
  return key && cache.get(key) ? cache.get(key) : EMPTY;
}
const EMPTY = Object.freeze({});
