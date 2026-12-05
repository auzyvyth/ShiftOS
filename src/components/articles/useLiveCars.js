// Live cars for the buying-guide articles: how many are for sale right now, and a
// few real ones to price. ONE read per condition per page session (module cache),
// through publicClient (no login lock) and withTimeout (a stalled DB hangs, it does
// not fail). A failed read gives { count: null, cars: [] } and the article simply
// hides the modules that need it: never a 0 and never a made-up car.
import { useEffect, useState } from 'react';
import { publicClient } from '../../supabaseClient';
import { withTimeout } from '../../config/marketplaceConfig';
import { pickVariedCars } from '../../utils/articleCars';

const LIVE = ['available', 'reserved'];
const cache = new Map();

function load(condition) {
  if (cache.has(condition)) return cache.get(condition);
  const q = (cols, opts) => publicClient.from('public_car_listings').select(cols, opts).in('status', LIVE).eq('is_model_card', false).eq('condition', condition);
  const p = Promise.all([
    withTimeout(q('id', { count: 'exact', head: true })),
    withTimeout(q('id, slug, brand, model, year, selling_price, images').order('created_at', { ascending: false }).limit(60)),
  ]).then(([c, r]) => {
    if (c.error || r.error) { cache.delete(condition); return { count: null, cars: [] }; }
    return { count: c.count ?? null, cars: pickVariedCars(r.data) };
  }).catch(() => { cache.delete(condition); return { count: null, cars: [] }; });
  cache.set(condition, p);
  return p;
}

export default function useLiveCars(condition) {
  const [state, setState] = useState({ count: null, cars: [], ready: false });
  useEffect(() => {
    let alive = true;
    load(condition).then((v) => { if (alive) setState({ ...v, ready: true }); });
    return () => { alive = false; };
  }, [condition]);
  return state;
}
