import { useEffect, useState } from 'react';
import { publicClient } from '../supabaseClient';

// The colour rows of one model (new_car_colours, public read). Cached per model for the page's life.
// A failed read (or the table not existing yet) is an EMPTY palette, never an error on a live stage.
const cache = new Map();
const pending = new Map();

function load(brand, model) {
  const key = `${brand}|${model}`;
  if (!pending.has(key)) {
    pending.set(key, Promise.resolve(
      publicClient.from('new_car_colours')
        .select('brand,model,colour,surcharge,applies_to,hex,sort_order,is_active')
        .eq('brand', brand).eq('model', model).order('sort_order'),
    ).then(({ data, error }) => { cache.set(key, error || !Array.isArray(data) ? [] : data); })
      .catch(() => { cache.set(key, []); }));
  }
  return pending.get(key);
}

export function useModelColours(brand, model) {
  const key = brand && model ? `${brand}|${model}` : null;
  const [, bump] = useState(0);
  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    if (!cache.has(key)) load(brand, model).then(() => { if (live) bump((n) => n + 1); });
    return () => { live = false; };
  }, [key, brand, model]);
  return key && cache.get(key) ? cache.get(key) : [];
}
