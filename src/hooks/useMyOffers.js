// OFFERS-1: the signed-in seller's own promos (page_site.promos), read once and shared by everything that shows
// or edits an offer (the car card line, the offer sheet, the nudge). `refreshOffers()` re-reads after a save.
// Read through the main client under RLS: a seller reads only their own profile row.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { cleanSite } from '../utils/pageSite';

const subs = new Set();
export const refreshOffers = () => subs.forEach((f) => f());

export function useMyOffers(userId) {
  const [site, setSite] = useState(null);
  const load = useCallback(() => {
    if (!userId) return;
    supabase.from('profiles').select('page_site').eq('id', userId).maybeSingle().then(({ data, error }) => {
      if (!error) setSite(cleanSite(data?.page_site));
    }, () => {});
  }, [userId]);
  useEffect(() => {
    load();
    subs.add(load);
    return () => { subs.delete(load); };
  }, [load]);
  return { site, reload: load };
}
