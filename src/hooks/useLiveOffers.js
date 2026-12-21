// OFFER-PRICE (owner 2026-12-21): every live new-car offer, read ONCE per visit from get_deals() (public, Premium
// sellers only, offers past their end date already dropped by the database, no phone numbers). Shared by:
//  - pages/deals/useDeals.js        (/deals, the home page's Deals tab)
//  - pages/CarDetailPage.jsx        (the offer line under a model card's price)
//  - pages/NewCarModelPage.jsx      (each advisor's offer on /new-cars/:brand/:model)
// so moving between those pages costs no second request. A failed read is NOT kept: the next page tries again,
// and the pages simply show the list price with no offer line meanwhile.
// Rows are matched to a car by `card_id` (the seller's model card for that model); the row shape is in
// utils/offerPrice.js.
import { useEffect, useMemo, useState } from 'react';
import { publicClient } from '../supabaseClient';

let cache = null;     // { data, error: null } once a read succeeded
let inflight = null;

// Resolves like a supabase call: { data, error }. Never rejects.
export function loadLiveOffers() {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = Promise.resolve(publicClient.rpc('get_deals'))
    .then(({ data, error }) => {
      const out = { data: error ? [] : data || [], error: error || null };
      if (!error) cache = out;
      return out;
    }, (error) => ({ data: [], error }))
    .finally(() => { inflight = null; });
  return inflight;
}

// The live offers keyed by card id: Map<card_id, row>. Empty until the read lands (or when it fails).
export function useLiveOffers(enabled = true) {
  const [rows, setRows] = useState(() => cache?.data || null);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    loadLiveOffers().then((r) => { if (alive) setRows(r.data); });
    return () => { alive = false; };
  }, [enabled]);
  return useMemo(() => {
    const byCard = new Map();
    for (const r of rows || []) if (r?.card_id) byCard.set(String(r.card_id), r);
    return byCard;
  }, [rows]);
}

// The one offer for one model card, or null.
export function useOfferForCard(cardId) {
  const byCard = useLiveOffers(!!cardId);
  return cardId ? byCard.get(String(cardId)) || null : null;
}
