// "See offers" badge in the marketplace hero (top-right, over the hero's own car). It opens /deals, where
// the buyer picks a brand, then a model, then compares the sales advisors' offers. Shown only while at
// least one live offer exists (a link to an empty page is a dead end). The check is ONE light read of
// get_deals (Premium sellers, offers not ended, no phone numbers) made after the page is idle, so it never
// competes with the first paint. When the counts move into get_marketplace_stats this read goes away.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { publicClient } from '../../supabaseClient';

export const HERO_BADGE_CSS = `
.hh-offers { position: absolute; z-index: 5; right: calc(18 * var(--u)); top: calc(16 * var(--u)); display: inline-flex; align-items: center; gap: 4px;
  background: #fff; color: #0f1115; font: 700 12px/1 'Outfit', system-ui, sans-serif; letter-spacing: .01em; padding: 8px 10px 8px 12px;
  border-radius: 999px; text-decoration: none; box-shadow: 0 6px 18px rgba(0,0,0,.28); animation: hhOffersIn .5s ease both; }
.hh-offers svg { width: 14px; height: 14px; color: #e5232f; }
.hh-offers:focus-visible { outline: 2px solid #e5232f; outline-offset: 2px; }
@keyframes hhOffersIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
@media (min-width: 900px) { .hh-offers { right: 40px; top: 84px; font-size: 14px; padding: 10px 12px 10px 16px; } }
@media (prefers-reduced-motion: reduce) { .hh-offers { animation: none; } }
`;

let hasOffers = null;

export default function HeroOffersBadge() {
  const { t } = useTranslation();
  const [has, setHas] = useState(hasOffers);
  useEffect(() => {
    if (hasOffers !== null) return undefined;
    let alive = true;
    const run = () => Promise.resolve(publicClient.rpc('get_deals')).then(({ data, error }) => {
      if (error) return;
      hasOffers = (data || []).length > 0;
      if (alive) setHas(hasOffers);
    }).catch(() => {});
    let id;
    if (typeof requestIdleCallback === 'function') { id = requestIdleCallback(run, { timeout: 2500 }); return () => { alive = false; cancelIdleCallback(id); }; }
    id = setTimeout(run, 1500);
    return () => { alive = false; clearTimeout(id); };
  }, []);
  if (!has) return null;
  return (
    <Link to="/deals" className="hh-offers">
      {t('mkt.hero.seeOffers')} <ChevronRight aria-hidden="true" />
    </Link>
  );
}
