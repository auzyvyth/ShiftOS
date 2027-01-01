// Every model that has a live new-car advisor card, for /deals when there are no offers: the buyer can
// still pick a model and ask an advisor. Read only when `on` is true. Null while loading.
// Connects: public_car_listings (model cards) -> utils/newCars.liveNewCarBrands. Used by DealsPage.jsx
// (EmptyAll) and components/season/FestiveDeals.jsx.
import { useEffect, useState } from 'react';
import { publicClient } from '../supabaseClient';
import { liveNewCarBrands } from '../utils/newCars';

export default function useAdvisorModels(on = true) {
  const [models, setModels] = useState(null);
  useEffect(() => {
    if (!on) return undefined;
    let alive = true;
    Promise.resolve(publicClient.from('public_car_listings')
      .select('brand,model,selling_price,images')
      .in('status', ['available', 'reserved'])
      .eq('is_model_card', true))
      .then(({ data }) => {
        if (!alive) return;
        setModels(liveNewCarBrands(data || []).flatMap((b) => b.models.map((m) => ({ ...m, brand: b.brand }))));
      })
      .catch(() => { if (alive) setModels([]); });
    return () => { alive = false; };
  }, [on]);
  return models;
}
