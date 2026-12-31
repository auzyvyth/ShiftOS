// PRO-DASH: one read of the seller's own visits per day and channel.
// DB: get_seller_pro_traffic() (migration 20270102a; 20270119a adds name-less views of own cars). `rows` stays null when the read fails,
// e.g. before that migration is applied, and the charts then draw what the panel already has.
import { useEffect, useState } from 'react';
import { supabase } from '../../../supabaseClient';

export function useProTraffic(userId) {
  const [state, setState] = useState({ rows: null, ready: false });
  useEffect(() => {
    if (!userId) return undefined;
    let dead = false;
    (async () => {
      const { data, error } = await supabase.rpc('get_seller_pro_traffic');
      if (dead) return;
      if (error) console.error('get_seller_pro_traffic:', error.message);
      setState({
        rows: error || !Array.isArray(data) ? null : data.map((r) => ({ d: r.d, ch: r.ch, v: Number(r.v) || 0, t: Number(r.t) || 0 })),
        ready: true,
      });
    })();
    return () => { dead = true; };
  }, [userId]);
  return state;
}
