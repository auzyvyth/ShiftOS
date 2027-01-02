// Does this seller page get the Apex design? true / false, or null while still asking.
// The signed-in owner: my_pro_status() (pro_subscriptions). A buyer: get_agent_apex(slug), once
// migration 20270126a is applied (DB_APEX_PAGE in utils/apexPage.js).
import { useEffect, useState } from 'react';
import { supabase, publicClient } from '../supabaseClient';
import { withTimeout } from '../config/marketplaceConfig';
import { DB_APEX_PAGE } from '../utils/apexPage';

export function useApexPage({ slug, sellerId, isOwner, skip }) {
  const key = skip || !sellerId || (!isOwner && !DB_APEX_PAGE) ? '' : `${sellerId}:${isOwner ? 'own' : 'view'}`;
  const [answer, setAnswer] = useState({ key: '', on: false });
  useEffect(() => {
    if (!key) return undefined;
    let dead = false;
    const done = (on) => { if (!dead) setAnswer({ key, on }); };
    const ask = isOwner ? supabase.rpc('my_pro_status') : publicClient.rpc('get_agent_apex', { p_slug: slug });
    withTimeout(ask, 6000).then(({ data, error }) => done(!error && !!(Array.isArray(data) ? data[0] : data)), () => done(false));
    return () => { dead = true; };
  }, [key, slug, isOwner]);
  if (!key) return false;
  return answer.key === key ? answer.on : null;
}
