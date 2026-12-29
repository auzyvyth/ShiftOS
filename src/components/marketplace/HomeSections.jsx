import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ShieldCheck, FileCheck2, Calculator, Clock } from 'lucide-react';
import { publicClient } from '../../supabaseClient';
import ShowroomCard, { ShowroomCardSkeleton } from '../ShowroomCard';
import { ARTICLES, BUYER_ARTICLE_CATEGORIES } from '../../config/articleList';
import { BRANDS, BODY_TYPES } from '../../config/marketplaceConfig';
import { slugPart } from '../../utils/newCars';
import { valLabel } from '../../utils/valLabel';
import BodyIcon from './BodyIcon';

/* The sections under the marketplace hero (owner's mockup, 2026-12-03,
   docs/mockups/marketplace-hero/). Styles live in home.css (`.hm-*`), sized in
   `--u` on a phone so the page keeps the reference screenshot's proportions. */

function SeeAll({ to }) {
  const { t } = useTranslation();
  return (
    <Link to={to} className="hm-all">
      {t('mkt.home.seeAll')} <ArrowRight aria-hidden="true" />
    </Link>
  );
}

/* Body types the browse grid accepts (marketplaceConfig BODY_TYPES), plus EV,
   which is a fuel type there. Photos are see-through cut-outs in public/home/;
   Pickup has none yet, so it is a drawn outline, and its tile only shows while
   a live pickup is in our listings (`useHasPickup`). */
const CATEGORIES = [
  { label: 'SUV',       to: '/showroom?body_type=SUV',       img: '/home/suv.webp' },
  { label: 'Sedan',     to: '/showroom?body_type=Sedan',     img: '/home/sedan.webp' },
  { label: 'MPV',       to: '/showroom?body_type=MPV',       img: '/home/mpv.webp' },
  { label: 'Hatchback', to: '/showroom?body_type=Hatchback', img: '/home/hatchback.webp' },
  { label: 'Pickup',    to: '/showroom?body_type=Pickup',    img: null },
  { label: 'EV',        to: '/showroom?fuel_type=Electric',  img: '/home/ev.webp' },
];

/* One cheap read per page session: is any live, non-model-card pickup listed?
   A failed read keeps the tile hidden (an empty filter is the dead end to avoid). */
let _pickupPromise = null;
function useHasPickup() {
  const [has, setHas] = useState(false);
  useEffect(() => {
    let active = true;
    if (!_pickupPromise) {
      _pickupPromise = publicClient
        .from('public_car_listings')
        .select('id')
        .in('status', ['available', 'reserved'])
        .eq('is_model_card', false)
        .eq('body_type', 'Pickup')
        .limit(1)
        .then(({ data, error }) => {
          if (error) { _pickupPromise = null; return false; }
          return (data || []).length > 0;
        })
        .catch(() => { _pickupPromise = null; return false; });
    }
    _pickupPromise.then((v) => { if (active) setHas(v); });
    return () => { active = false; };
  }, []);
  return has;
}

function PickupOutline() {
  return (
    <svg viewBox="0 0 64 30" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M4 20V14h22l4-7h12l6 7h10v6H4z" />
      <circle cx="16" cy="21" r="4" fill="#eef0f3" />
      <circle cx="48" cy="21" r="4" fill="#eef0f3" />
    </svg>
  );
}

export function HomeCategories() {
  const { t } = useTranslation();
  const hasPickup = useHasPickup();
  const cats = CATEGORIES.filter((c) => c.label !== 'Pickup' || hasPickup);
  return (
    <section className="hm-sec hm-sec--first" aria-labelledby="hm-cat-h">
      <div className="hm-head">
        <h2 id="hm-cat-h">{t('mkt.home.categories')}</h2>
        <SeeAll to="/showroom" />
      </div>
      <div className="hm-cats">
        {cats.map(({ label, to, img }) => (
          <Link key={label} to={to} className="hm-cat">
            {img ? <img src={img} alt="" loading="lazy" decoding="async" /> : <PickupOutline />}
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* Every brand with a live used or recon car, read from the listings, so a brand
   nobody listed before shows up by itself. Paged: one read stops at 1000 rows. */
let _brandsPromise = null;
async function readUsedBrands() {
  const found = new Map();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await publicClient
      .from('public_car_listings')
      .select('brand')
      .in('status', ['available', 'reserved'])
      .eq('is_model_card', false)
      .order('id')
      .range(from, from + 999);
    if (error) throw error;
    for (const row of data || []) {
      const raw = String(row.brand || '').trim();
      const key = raw.toLowerCase();
      if (!raw || key === 'other' || found.has(key)) continue;
      found.set(key, BRANDS.find((b) => b.toLowerCase() === key) || raw);
    }
    if (!data || data.length < 1000) break;
  }
  return [...found.values()].sort((a, b) => a.localeCompare(b));
}
function useUsedBrands() {
  const [brands, setBrands] = useState([]);
  useEffect(() => {
    let active = true;
    if (!_brandsPromise) {
      _brandsPromise = readUsedBrands().catch(() => { _brandsPromise = null; return []; });
    }
    _brandsPromise.then((v) => { if (active) setBrands(v); });
    return () => { active = false; };
  }, []);
  return brands;
}

/* The showroom drops a brand it does not know, so a new one goes by text search. */
const usedBrandPath = (brand) =>
  `/showroom?${BRANDS.includes(brand) ? 'brand' : 'q'}=${encodeURIComponent(brand)}`;

function BrandGrid({ label, items }) {
  if (!items.length) return null;
  return (
    <div className="hm-brands-group">
      <h3>{label}</h3>
      <ul className="hm-brands">
        {items.map(({ text, to }) => (
          <li key={text}><Link to={to} className="hm-brand"><span>{text}</span></Link></li>
        ))}
      </ul>
    </div>
  );
}

/* Words only, no logos (owner, 2026-12-29). Two groups because a brand's new
   cars and its used cars live on different pages. `newBrands` comes from the
   live model cards (liveNewCarBrands). */
export function HomeBrands({ newBrands }) {
  const { t } = useTranslation();
  const used = useUsedBrands();
  const fresh = newBrands.map(({ brand }) => ({ text: brand, to: `/new-cars/${slugPart(brand)}` }));
  if (!fresh.length && !used.length) return null;
  return (
    <section className="hm-sec" aria-labelledby="hm-brand-h">
      <div className="hm-head">
        <h2 id="hm-brand-h">{t('mkt.home.browseBrand')}</h2>
      </div>
      <BrandGrid label={t('mkt.new')} items={fresh} />
      <BrandGrid label={t('mkt.usedRecon')} items={used.map((b) => ({ text: b, to: usedBrandPath(b) }))} />
    </section>
  );
}

export function HomeBodyTypes() {
  const { t } = useTranslation();
  return (
    <section className="hm-sec" aria-labelledby="hm-body-h">
      <div className="hm-head">
        <h2 id="hm-body-h">{t('mkt.home.browseBody')}</h2>
      </div>
      <ul className="hm-bodies">
        {BODY_TYPES.map((b) => (
          <li key={b}>
            <Link to={`/showroom?body_type=${b}`} className="hm-body">
              <BodyIcon type={b} />
              <span>{valLabel('body', b)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* A row of the ONE car card. `underline` = the short red rule under the title. */
export function HomeCarRow({ title, cars, to, underline = false, action = null, ctaContext }) {
  const loading = cars == null;
  if (!loading && cars.length === 0) return null;
  return (
    <section className="hm-sec">
      <div className="hm-head">
        <h2 className={underline ? 'hm-ul' : undefined}>{title}</h2>
        {action || (to && <SeeAll to={to} />)}
      </div>
      <div className="hm-cars">
        {loading
          ? [0, 1, 2, 3].map((i) => <ShowroomCardSkeleton key={i} />)
          : cars.map((car, i) => <ShowroomCard key={car.id} car={car} ctaContext={ctaContext} priority={i < 2} />)}
      </div>
    </section>
  );
}

/* Three things the platform actually does. Never a claim nothing checks:
   "Disahkan" is the badge a person grants (profiles.is_verified), the geran is
   ASKED on used cars (a seller can skip it with a reason, so never "every car"),
   and the budget tile is the real calculator. */
export function HomeTrust() {
  const { t } = useTranslation();
  const tiles = [
    { icon: ShieldCheck, title: t('mkt.home.trustVerified'), sub: t('mkt.home.trustVerifiedSub') },
    { icon: FileCheck2,  title: t('mkt.home.trustGeran'),    sub: t('mkt.home.trustGeranSub') },
    { icon: Calculator,  title: t('mkt.home.trustBudget'),   sub: t('mkt.home.trustBudgetSub'), to: '/calculator' },
  ];
  return (
    <div className="hm-sec hm-sec--tight">
      <div className="hm-trust">
        {tiles.map(({ icon: Icon, title, sub, to }) => {
          const inner = (
            <>
              <Icon aria-hidden="true" />
              <span><b>{title}</b><small>{sub}</small></span>
            </>
          );
          return to
            ? <Link key={title} to={to} className="hm-tile">{inner}</Link>
            : <div key={title} className="hm-tile">{inner}</div>;
        })}
      </div>
    </div>
  );
}

export function HomeGuides() {
  const { t } = useTranslation();
  const list = ARTICLES.filter((a) => BUYER_ARTICLE_CATEGORIES.includes(a.category)).slice(0, 4);
  if (!list.length) return null;
  return (
    <section className="hm-sec hm-sec--guides" aria-labelledby="hm-guides-h">
      <div className="hm-head">
        <h2 id="hm-guides-h">{t('mkt.home.guides')}</h2>
        <SeeAll to="/articles" />
      </div>
      <div className="hm-guides">
        {list.map((a) => (
          <Link key={a.slug} to={`/articles/${a.slug}`} className="hm-guide">
            <span className="hm-guide-cat">{a.category}</span>
            <b>{a.title}</b>
            <small><Clock aria-hidden="true" /> {t('art.min', { n: a.readMins })}</small>
          </Link>
        ))}
      </div>
    </section>
  );
}
