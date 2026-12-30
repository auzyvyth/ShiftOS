// AD-COST: a seller's paid ads, for Analytics > Ad cost (pages/salesmanPremium/AdCostTab.jsx).
// Reads and writes table `seller_ads`, reads DB function get_my_ad_stats()
// (migration 20270114a_seller_ads.sql). Until that migration is applied, `available` is false
// and the tab is not offered at all.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { makeAdCode } from '../utils/adLink';

const COLUMNS = 'id, code, name, platform, spend_rm';
const missingTable = (error) => error?.code === 'PGRST205' || error?.code === '42P01';

export default function useSellerAds(sellerId) {
  const [state, setState] = useState({ available: false, ads: [], stats: {}, error: false });

  const load = useCallback(async () => {
    if (!sellerId) return;
    const [ads, stats] = await Promise.all([
      supabase.from('seller_ads').select(COLUMNS).eq('seller_id', sellerId).order('created_at', { ascending: false }),
      supabase.rpc('get_my_ad_stats'),
    ]);
    if (missingTable(ads.error)) return;
    const byCode = {};
    (stats.data || []).forEach((r) => {
      byCode[r.code] = { visitors: Number(r.visitors) || 0, tappers: Number(r.tappers) || 0 };
    });
    setState({ available: true, ads: ads.data || [], stats: byCode, error: !!(ads.error || stats.error) });
  }, [sellerId]);

  useEffect(() => { load(); }, [load]);

  // Each returns true when it was saved.
  const save = async (query) => {
    const { error } = await query;
    if (error) return false;
    await load();
    return true;
  };
  const add = ({ name, platform, spend }) => save(supabase.from('seller_ads')
    .insert({ seller_id: sellerId, code: makeAdCode(name), name, platform, spend_rm: spend }));
  const setSpend = (id, spend) => save(supabase.from('seller_ads')
    .update({ spend_rm: spend }).eq('id', id).eq('seller_id', sellerId));
  const remove = (id) => save(supabase.from('seller_ads').delete().eq('id', id).eq('seller_id', sellerId));

  return { ...state, add, setSpend, remove, reload: load };
}
