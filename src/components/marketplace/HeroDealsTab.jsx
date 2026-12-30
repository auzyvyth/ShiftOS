// "Deals" tab beside "New" under the hero search. It opens /deals, where the buyer picks a brand, then a
// model, then compares the sales advisors' offers. Shown only while at least one live offer exists (a link
// to an empty page is a dead end). The check is ONE light read of get_deals (Premium sellers, offers not
// ended, no phone numbers) made after the page is idle, so it never competes with the first paint. When
// the counts move into get_marketplace_stats this read goes away.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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

export default function HeroDealsTab() {
  const { t } = useTranslation();
  const has = useHasDeals();
  if (!has) return null;
  return (
    <Link to="/deals" className="hh-tab hh-tab--deals">
      <Tag aria-hidden="true" /> {t('mkt.hero.deals')}
    </Link>
  );
}
