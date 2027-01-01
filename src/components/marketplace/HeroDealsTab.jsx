// useHasDeals: is there at least one live offer? (The "Deals" tab this file used to draw is now part of the
// one "New car offers" tab in pages/MarketplacePage.jsx.) The check is ONE light read of get_deals (Premium
// sellers, offers not ended, no phone numbers) made after the page is idle, so it never competes with the
// first paint. When the counts move into get_marketplace_stats this read goes away.
import { useEffect, useState } from 'react';
import { publicClient } from '../../supabaseClient';

let hasOffers = null;

// null while asking, then true or false.
export function useHasDeals() {
  const [has, setHas] = useState(hasOffers);
  useEffect(() => {
    if (hasOffers !== null) return undefined;
    let alive = true;
    const run = () => Promise.resolve(publicClient.rpc('get_deals')).then(({ data, error }) => {
      if (error) return;
      hasOffers = (data || []).length > 0;
      if (alive) setHas(hasOffers);
    }).catch(() => {});
    if (typeof requestIdleCallback === 'function') { const id = requestIdleCallback(run, { timeout: 2500 }); return () => { alive = false; cancelIdleCallback(id); }; }
    const id = setTimeout(run, 1500);
    return () => { alive = false; clearTimeout(id); };
  }, []);
  return has;
}
