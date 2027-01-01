// NEWCAR-CMP: what /compare needs for the model cards in the tray, per "brand|model": the variants with prices
// in the buyer's zone (new_car_models), our own photos (new_car_model_media) and the advisors who sell it
// (get_new_model_advisors). Used by pages/ComparePage.jsx. A failed read leaves that column as its card reads.
// Returns [modelOf, pending]: the page waits while pending, or it would first show a new car as a used listing.
import { useEffect, useState } from 'react';
import { publicClient, supabase } from '../supabaseClient';
import { isCatalogueCard } from '../utils/stock';
import { PRICE_ZONES } from '../utils/newCars';

export const modelKey = (car) => `${car.brand}|${car.model}`;

async function loadModel(brand, model) {
  const [m, p, a] = await Promise.all([
    publicClient.from('new_car_models')
      .select('id, variant, body_type, price_peninsular, price_sabah_sarawak, price_labuan, price_langkawi, specs')
      .eq('brand', brand).eq('model', model).eq('is_active', true).order('price_peninsular'),
    publicClient.from('new_car_model_media').select('images').eq('brand', brand).eq('model', model).maybeSingle(),
    supabase.rpc('get_new_model_advisors', { p_brand: brand, p_model: model }),
  ]);
  if (m.error) throw m.error;
  return { rows: m.data || [], photos: (p.data?.images || []).filter(Boolean), advisors: a.error ? [] : a.data || [] };
}

export default function useNewCarCompare(cars, zone) {
  const [data, setData] = useState(() => new Map());
  const wanted = [...new Set(cars.filter(isCatalogueCard).map(modelKey))];
  useEffect(() => {
    let alive = true;
    wanted.filter((k) => !data.has(k)).forEach((k) => {
      const [brand, model] = k.split('|');
      loadModel(brand, model)
        .then((v) => { if (alive) setData((d) => new Map(d).set(k, v)); })
        .catch((e) => {
          console.error('compare new model:', e?.message || e);
          if (alive) setData((d) => new Map(d).set(k, { rows: [], photos: [], advisors: [] }));
        });
    });
    return () => { alive = false; };
  }, [wanted.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const col = PRICE_ZONES.find((z) => z.key === zone)?.col || 'price_peninsular';
  // The model for one car, or null while loading / for a car that is not a model card.
  const modelOf = (car) => {
    const found = isCatalogueCard(car) ? data.get(modelKey(car)) : null;
    if (!found?.rows.length) return null;
    const variants = found.rows.map((r) => ({
      id: r.id, name: r.variant, price: r[col] != null ? Number(r[col]) : null, specs: r.specs || {}, bodyType: r.body_type || null,
    })).sort((x, y) => (x.price ?? Infinity) - (y.price ?? Infinity));
    return { variants, photos: found.photos, advisors: found.advisors };
  };
  return [modelOf, wanted.some((k) => !data.has(k))];
}
