// Views and WhatsApp taps that came through one seller's own link or page, per car, for the
// listing cards of cars that are not theirs (utils/carTraffic.js says why).
// null until the read answers (the card then draws no numbers rather than a wrong 0).
import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { slugCarStats30 } from '../utils/carTraffic';

export function useSlugCarStats(slug, enabled) {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    if (!slug || !enabled) return undefined;
    let dead = false;
    slugCarStats30(supabase, slug).then((s) => { if (!dead && s) setStats(s); });
    return () => { dead = true; };
  }, [slug, enabled]);
  return stats;
}
