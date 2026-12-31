// The seller's own social posts of the last 30 days with their numbers (zernio-seller
// `post_stats`, supabase/functions/zernio-seller/stats.ts). One answer, kept 10 minutes in memory
// and shared by the Analytics card (components/pro/PostStatsCard.jsx) and the listing cards, so
// opening both asks the server once.
import { useEffect, useState } from 'react';
import { callSeller } from '../components/autopost/sellerZernioApi';

const KEEP_MS = 10 * 60 * 1000;
let cache = null; // { userId, at, data }
let pending = null; // { userId, promise }

export const clearPostStats = () => { cache = null; pending = null; };

const kept = (userId) => (cache && cache.userId === userId && Date.now() - cache.at < KEEP_MS ? cache.data : null);

function load(userId) {
  if (!pending || pending.userId !== userId) {
    const promise = callSeller({ action: 'post_stats' }).then(({ data, err }) => {
      if (pending?.promise === promise) pending = null;
      if (err || !data?.ok) return null;
      cache = { userId, at: Date.now(), data };
      return data;
    });
    pending = { userId, promise };
  }
  return pending.promise;
}

// { data: null while loading, error }. Pass userId = null to ask nothing.
export function usePostStats(userId, demo) {
  const [data, setData] = useState(() => demo || (userId ? kept(userId) : null));
  const [error, setError] = useState(false);
  useEffect(() => { if (demo) setData(demo); }, [demo]); // the sample counts up
  useEffect(() => {
    if (demo || !userId) return undefined;
    const have = kept(userId);
    if (have) { setData(have); return undefined; }
    let dead = false;
    load(userId).then((d) => {
      if (dead) return;
      if (d) setData(d); else setError(true);
    });
    return () => { dead = true; };
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, error };
}
