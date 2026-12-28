// Dealer cars on a broker's page, as full car rows, so Listings can show them like the
// seller's own cars (posters, caption, post to socials). `pageCars` (lib/brokerApi.js) says
// WHICH cars, from which dealer and at what commission; get_salesman_featured_listings fills
// in the rest from public_car_listings (no cost or plate columns). The car stays the
// dealer's: `isDealerStock` is what hides edit, status and delete, and the database refuses
// those writes anyway. These rows never go into myListings.
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabaseClient';

const NONE = [];

export function useDealerStockCars(sellerId, pageCars) {
  const [full, setFull] = useState({});
  const key = (pageCars || NONE).map((c) => c.id).sort().join(',');

  useEffect(() => {
    if (!sellerId || !key) return undefined;
    let dead = false;
    supabase.rpc('get_salesman_featured_listings', { p_salesman_id: sellerId }).then(({ data, error }) => {
      if (dead || error) return;
      setFull(Object.fromEntries((data || []).map((row) => [row.id, row])));
    });
    return () => { dead = true; };
  }, [sellerId, key]);

  return useMemo(() => (pageCars || NONE).map((c) => ({
    ...c,
    ...full[c.id],
    status: 'available',
    dealerId: c.dealerId,
    dealerName: c.dealerName,
    commission: c.commission,
    isDealerStock: true,
    // Posters and posting wait for the full row: the page list carries one photo only.
    isFullRow: !!full[c.id],
  })), [pageCars, full]);
}
