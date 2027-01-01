// HERO-SLIDES (owner, 2026-12-26): the offer slides in the home page hero. Shown on "/" (MarketplacePage)
// only when the owner has picked offers in console > Marketplace > Settings (marketplace_settings.home_hero);
// with none, the hero is the plain headline, as before. Reads: get_deals + the model photos (useDeals).
// Rules (what is live, notes, links): utils/heroSlides.js. Dark look approved by the owner from a mockup.
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import OfferNote from '../offers/OfferNote';
import { hasEnded } from '../../utils/offerNote';
import { ArrowRight } from 'lucide-react';
import SectionBoundary from '../SectionBoundary';
import { FittedCar } from './BrandFeature';
import { useDeals, rebateTerms } from '../../pages/deals/useDeals';
import { FEATURE_PHOTOS } from '../../utils/brandFeature';
import { GIFTS, giftLabel } from '../offers/offerIcons';
import { seeThroughBox } from '../../utils/seeThrough';
import { SUPABASE_URL } from '../../supabaseClient';
import { STAGING_HOST } from '../../config/site';
import { buildSlides, normalizeHero, previewHero, slideHref, termsIn, todayMY, topVersions } from '../../utils/heroSlides';
import './heroSlides.css';

const HOLD_MS = 2000; // owner, 2026-12-26: "revolving every 2 seconds" (still pauses under the mouse)
// Set once this device has drawn slides, so the next visit keeps their height free while they load.
const TALL_KEY = 'xd_hero_slides';
const rm = (n) => `RM${Number(n).toLocaleString('en-MY')}`;
const keep = (on) => { try { if (on) localStorage.setItem(TALL_KEY, '1'); else localStorage.removeItem(TALL_KEY); } catch { /* blocked */ } };
const wasTall = () => { try { return localStorage.getItem(TALL_KEY) === '1'; } catch { return false; } };
// Owner, 2026-12-27: phones keep the plain headline as on drevo.my; the slides are for computers only.
// Same width as the glass header (MarketplaceHeader.jsx, home.css).
const DESKTOP = '(min-width: 1024px)';
const watchDesktop = (cb) => { const mq = window.matchMedia(DESKTOP); mq.addEventListener('change', cb); return () => mq.removeEventListener('change', cb); };
const isDesktop = () => window.matchMedia(DESKTOP).matches;

export default function HeroSlides({ config, children }) {
  const hero = useMemo(() => {
    const preview = typeof window !== 'undefined' && window.location.hostname === STAGING_HOST
      ? previewHero(window.location.search) : null;
    return preview || normalizeHero(config);
  }, [config]);
  const desktop = useSyncExternalStore(watchDesktop, isDesktop, () => false);
  const [broken, setBroken] = useState(false);
  if (!desktop || broken || !hero.slides.length) return children;
  return (
    <SectionBoundary name="hero-slides" silent onError={() => setBroken(true)}>
      <Carousel hero={hero} headline={children} />
    </SectionBoundary>
  );
}

function Carousel({ hero, headline }) {
  const { t } = useTranslation();
  const deals = useDeals();
  const slides = useMemo(() => (deals ? buildSlides(hero, deals.deals) : []), [deals, hero]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touchX, setTouchX] = useState(null);
  const count = slides.length ? slides.length + (hero.headline ? 1 : 0) : 0;
  const at = count ? index % count : 0;

  useEffect(() => { if (deals && !deals.error) keep(slides.length > 0); }, [deals, slides.length]);

  useEffect(() => {
    if (count < 2 || paused || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => { if (!document.hidden) setIndex((i) => (i + 1) % count); }, HOLD_MS);
    return () => clearInterval(id);
  }, [count, paused, at]);

  if (!slides.length) {
    return !deals && wasTall() ? <div className="hhs hhs--wait"><div className="hhs-item" data-on="true">{headline}</div></div> : headline;
  }

  const go = (i) => setIndex((i + count) % count);
  return (
    <div
      className="hhs"
      data-dark={at < slides.length}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = touchX == null ? 0 : e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 45) go(at + (dx < 0 ? 1 : -1));
        setTouchX(null);
      }}
    >
      {/* The page keeps its one h1 when the owner hides the headline slide. */}
      {!hero.headline && <h1 className="sr-only">{t('mkt.h1a')} {t('mkt.h1b')}</h1>}
      <div className="hhs-track">
        {slides.map((s, i) => (
          <div className="hhs-item" key={s.key} data-on={i === at}>
            <OfferSlide slide={s} deals={deals} />
          </div>
        ))}
        {hero.headline && <div className="hhs-item hhs-item--headline" data-on={at === slides.length}>{headline}</div>}
      </div>
      {count > 1 && (
        <div className="hhs-dots">
          {Array.from({ length: count }, (_, i) => (
            <button key={i} type="button" aria-label={t('mkt.slide.show', { n: i + 1 })} aria-current={i === at} onClick={() => go(i)} />
          ))}
        </div>
      )}
    </div>
  );
}

// The car: a cut-out stands on the dark studio; a photo with a background sits on a light plate instead.
function Car({ src, alt, flip }) {
  const [cutout, setCutout] = useState(true);
  useEffect(() => {
    let alive = true;
    seeThroughBox(src).then((b) => { if (alive) setCutout(!!b); }).catch(() => {});
    return () => { alive = false; };
  }, [src]);
  return (
    <FittedCar key={src} src={src} alt={alt} className={`hhx-car${cutout ? '' : ' hhx-car--plate'}`} style={flip ? { transform: 'scaleX(-1)' } : undefined} />
  );
}

function OfferSlide({ slide, deals }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'ms';
  const day = (d) => new Date(`${d}T12:00:00+08:00`).toLocaleDateString(lang === 'en' ? 'en-MY' : 'ms-MY', { day: 'numeric', month: 'short', timeZone: 'Asia/Kuala_Lumpur' });
  const top = slide.rows[0];
  const isBrand = slide.kind === 'brand';
  const pick = isBrand ? FEATURE_PHOTOS[slide.brand] : null;
  const photo = pick
    ? pick.url || `${SUPABASE_URL}/storage/v1/object/public/car-images/${pick.path}`
    : deals.photos.get(`${slide.brand}|${top.model}`) || null;
  const gifts = GIFTS.filter((g) => slide.gifts.includes(g.key)).map((g) => giftLabel(g.key, lang));
  const versions = isBrand ? [] : topVersions(top);
  const version = versions.length === 1 ? versions[0].variant : versions.length ? t('mkt.slide.versions', { count: versions.length }) : null;
  // Conditions: the owner's note, else the built-in terms for that figure. The seller's own remark is mostly extras,
  // not conditions, so it shows under its own label ("Also from the advisor", as on the Deals page).
  const terms = slide.note || (isBrand ? null : termsIn(lang, rebateTerms(top))) || null;
  const extra = isBrand ? null : top.other || null;
  const models = isBrand ? slide.rows.slice(0, 3) : [];
  const more = isBrand ? slide.rows.length - models.length : 0;
  const title = isBrand ? slide.brand : `${slide.brand} ${top.model}`;
  const endLine = !slide.until ? null : hasEnded(slide.until, todayMY()) ? `${lang === 'ms' ? 'Tamat' : 'Ended'} ${day(slide.until)}` : t('mkt.slide.ends', { date: day(slide.until) });
  const seller = top.full_name || top.slug;

  return (
    <section className="hhx" aria-label={title}>
      <div className="hhx-in">
        <div className="hhx-copy">
          <p className="hhx-eye">
            <i aria-hidden="true" />
            {t(slide.until?.slice(5, 7) === '12' ? 'mkt.slide.yearEnd' : 'mkt.slide.offer')}
            {endLine && <span>· {endLine}</span>}
          </p>
          <h2 className="hhx-title">{title}</h2>
          <p className="hhx-kicker">{slide.rebate ? t('mkt.slide.save') : t('mkt.slide.free')}</p>
          {slide.rebate
            ? <p className="hhx-price"><b>{rm(slide.rebate)}</b><sup aria-hidden="true">*</sup></p>
            : <p className="hhx-gifts-big">{gifts.join(' · ') || t('mkt.slide.ask')}</p>}
        </div>

        <div className="hhx-art">
          <span className="hhx-word" aria-hidden="true">{isBrand ? slide.brand : top.model}</span>
          {photo && <Car src={photo} alt={pick ? `${slide.brand} ${pick.model}` : title} flip={!!pick?.flip} />}
        </div>

        <div className="hhx-more">
          <dl className="hhx-facts">
            {version && <div><dt>{t('mkt.slide.version')}</dt><dd>{version}</dd></div>}
            {isBrand && (
              <div>
                <dt>{t('mkt.slide.models')}</dt>
                <dd>
                  {models.map((m) => {
                    const at = topVersions(m);
                    const only = at.length === 1 ? at[0].variant : at.length ? t('mkt.slide.versions', { count: at.length }) : null;
                    const own = [only, termsIn(lang, rebateTerms(m)), !slide.oneEndDate && m.until ? day(m.until) : null].filter(Boolean).join(', ');
                    return [m.model, m.rebate ? rm(m.rebate) : null, own ? `(${own})` : null].filter(Boolean).join(' ');
                  }).join(' · ')}
                  {more > 0 && ` · ${t('mkt.slide.more', { count: more })}`}
                </dd>
              </div>
            )}
            {terms && <div><dt>{t('mkt.slide.terms')}</dt><dd className="hhx-terms">{terms}</dd></div>}
            {slide.rebate && gifts.length > 0 && (
              <div><dt>{t('mkt.slide.gifts')}</dt><dd>{gifts.join(', ')}</dd></div>
            )}
            {extra && <div><dt>{t('mkt.slide.extra')}</dt><dd className="hhx-terms">{extra}</dd></div>}
          </dl>
          <div className="hhx-act">
            <Link to={slideHref(slide)} className="hhx-cta">
              {isBrand ? t('mkt.slide.ctaBrand', { brand: slide.brand }) : t('mkt.slide.cta', { model: top.model })}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <p className="hhx-fine">
              {slide.rebate ? '*' : ''}{t('mkt.slide.subject', { brand: slide.brand })}
            </p>
            <OfferNote until={slide.until} lang={lang} />
          </div>
        </div>
      </div>
      <p className="hhx-seller">{t('mkt.slide.advisor', { name: [seller, top.city].filter(Boolean).join(', ') })}</p>
    </section>
  );
}
