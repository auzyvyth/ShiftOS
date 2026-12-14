// The marketplace hero's car. One car stands in the hero; every few seconds it slides left and the next
// brand's car takes its place. A brand that has live offers carries a "See offers" badge on the car's
// tail (top-right) that opens /deals/<brand>; a brand without offers shows no badge (never a dead link).
// The first car is the hero's own picture (so the first paint and its preload do not change); the belt
// only starts once there are 3+ cars with a cut-out photo. Under reduced motion the cars crossfade.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cdnImg, isSeeThroughPhoto } from '../../utils/img';
import { dealsPath } from '../../config/dealsCopy';
import { publicClient } from '../../supabaseClient';

const ROT_MS = 4200;
const framed = (url) => /-fit\d*\.(webp|png)$/i.test(String(url || '').split(/[?#]/)[0]);

export const HERO_BELT_CSS = `
.hh-rot { pointer-events: none; }
.hh-rot-stage { position: relative; width: 100%; aspect-ratio: 1904 / 958; }
.hh-rot-stage img { position: absolute; left: 0; bottom: 0; width: 100%; height: 100%; object-fit: contain; object-position: 50% 100%;
  opacity: 0; transform: translateX(105%) scaleX(var(--fx, 1)); transition: transform .9s cubic-bezier(.65,0,.3,1), opacity .9s ease; will-change: transform, opacity; }
.hh-rot-stage img.hh-cut { object-fit: cover; object-position: 50% 56.25%; aspect-ratio: 1080 / 612; height: auto; left: 8%; width: 84%; bottom: 4%; }
.hh-rot-stage img[data-slot="0"] { opacity: 1; transform: scaleX(var(--fx, 1)); }
.hh-rot-stage img[data-slot="-1"] { opacity: 0; transform: translateX(-70%) scaleX(var(--fx, 1)); transition: transform .9s cubic-bezier(.65,0,.3,1), opacity .4s ease; }
.hh-rot-stage img.hh-wrap { transition: opacity .9s ease; }
.hh-rot-badge { position: absolute; z-index: 5; right: calc(18 * var(--u)); top: calc(16 * var(--u)); pointer-events: auto; display: inline-flex; align-items: center; gap: 4px;
  background: #fff; color: #0f1115; font: 700 12px/1 'Outfit', system-ui, sans-serif; letter-spacing: .01em; padding: 8px 10px 8px 12px;
  border-radius: 999px; text-decoration: none; box-shadow: 0 6px 18px rgba(0,0,0,.28); animation: hhBadgeIn .5s ease both; }
.hh-rot-badge svg { width: 14px; height: 14px; color: #e5232f; }
.hh-rot-badge:focus-visible { outline: 2px solid #e5232f; outline-offset: 2px; }
@keyframes hhBadgeIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
@media (min-width: 900px) { .hh-rot-badge { right: 40px; top: 84px; font-size: 14px; padding: 10px 12px 10px 16px; } }
@media (prefers-reduced-motion: reduce) {
  .hh-rot-stage img, .hh-rot-stage img[data-slot="-1"] { transform: scaleX(var(--fx, 1)); transition: opacity .6s ease; }
  .hh-rot-badge { animation: none; }
}
`;

/** cars: [{ brand, photo, flip }] in play order; offers: Set of brand names that have live offers. */
function HeroCarBelt({ cars, offers }) {
  const { t } = useTranslation();
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const holdRef = useRef(false);
  holdRef.current = hold;
  const n = cars.length;
  useEffect(() => {
    if (n < 3) return undefined;
    const id = setInterval(() => { if (!document.hidden && !holdRef.current) setI((v) => (v + 1) % n); }, ROT_MS);
    return () => clearInterval(id);
  }, [n]);
  const cur = cars[i] || cars[0];
  const hasOffers = !!cur && offers?.has(cur.brand);
  return (
    <>
    <div className="hh-car hh-rot" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <div className="hh-rot-stage keep-alpha" aria-hidden="true">
        {cars.map((c, k) => {
          const slot = (k - i + n) % n;
          const s = slot === n - 1 ? -1 : Math.min(slot, 1);
          return (
            <img key={c.brand} data-slot={s}
              className={`${framed(c.photo) ? 'hh-cut' : ''}${slot === n - 2 ? ' hh-wrap' : ''}`.trim() || undefined}
              src={c.hero ? c.photo : cdnImg(c.photo, 900, 80)} alt="" width="1904" height="958"
              fetchPriority={c.hero ? 'high' : undefined} decoding="async"
              loading={c.hero || k === 1 ? undefined : 'lazy'}
              style={c.flip ? { '--fx': -1 } : undefined} />
          );
        })}
      </div>
    </div>
    {hasOffers && (
      <Link key={cur.brand} to={dealsPath(cur.brand)} className="hh-rot-badge" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
        {t('mkt.hero.seeOffers', { defaultValue: 'See offers' })} <ChevronRight aria-hidden="true" />
      </Link>
    )}
    </>
  );
}

// Which brands have a live offer: ONE light read (get_deals, the rows /deals uses; Premium sellers, offers
// not ended, no phone numbers), kept for the visit. The /deals page does its own fuller read. When the
// counts move into get_marketplace_stats this goes away (TODO: one stats read for header, footer, home).
let offerBrands = null;
function useOfferBrands() {
  const [set, setSet] = useState(offerBrands);
  useEffect(() => {
    if (offerBrands) return undefined;
    let alive = true;
    Promise.resolve(publicClient.rpc('get_deals')).then(({ data, error }) => {
      if (error) return;
      offerBrands = new Set((data || []).map((d) => d.brand));
      if (alive) setSet(offerBrands);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return set;
}

function BeltWithDeals({ cars }) {
  return <HeroCarBelt cars={cars} offers={useOfferBrands()} />;
}

// What the page mounts. It paints the hero's own car exactly as before and only turns into the belt
// after the page is idle (the offers read must never compete with the first paint), and only with 3+
// brands that have a cut-out photo. `hero` = { brand, src }: the hero's own picture, first in the belt.
export default function HeroCar({ hero, cards }) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const kick = () => setGo(true);
    if (typeof requestIdleCallback === 'function') { const id = requestIdleCallback(kick, { timeout: 2500 }); return () => cancelIdleCallback(id); }
    const id = setTimeout(kick, 1500);
    return () => clearTimeout(id);
  }, []);
  const rest = (cards || []).filter((c) => c.brand !== hero.brand && c.photo && isSeeThroughPhoto(c.photo));
  const cars = [{ brand: hero.brand, photo: hero.src, hero: true }, ...rest.map((c) => ({ brand: c.brand, photo: c.photo, flip: c.flip }))];
  if (!go || cars.length < 3) {
    return (
      <div className="hh-car" aria-hidden="true">
        <img src={hero.src} alt="" width="1904" height="958" fetchPriority="high" decoding="async" />
      </div>
    );
  }
  return <BeltWithDeals cars={cars} />;
}
