// NEWCAR-CMP: the advisors' model cards for each model of one brand (public_car_listings, is_model_card).
// The compare tray (hooks/useCompare.js) holds listing ids, so a new model goes into it as one of these cards
// and /compare reads the model off the card. Used by components/CompareToggle.jsx's callers: BrandHubPage,
// pages/deals/DealsPage.jsx (brand view) and NewCarModelPage. A failed read just means no compare button.
import { useEffect, useState } from 'react';
import { publicClient } from '../supabaseClient';

const cache = new Map(); // brand -> Map(model -> [card ids], oldest first)

export default function useModelCards(brand) {
  const [cards, setCards] = useState(() => cache.get(brand) || null);
  useEffect(() => {
    if (!brand) return undefined;
    if (cache.has(brand)) { setCards(cache.get(brand)); return undefined; }
    let alive = true;
    setCards(null);
    publicClient.from('public_car_listings').select('id, model')
      .eq('is_model_card', true).eq('brand', brand).in('status', ['available', 'reserved'])
      .order('created_at').limit(1000)
      .then(({ data, error }) => {
        if (error) return;
        const map = new Map();
        for (const r of data || []) {
          if (!map.has(r.model)) map.set(r.model, []);
          map.get(r.model).push(r.id);
        }
        cache.set(brand, map);
        if (alive) setCards(map);
      });
    return () => { alive = false; };
  }, [brand]);
  return cards;
}
