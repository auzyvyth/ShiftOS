// FESTIVE home hero (owner-approved mockup, 2026-12-31): while a season runs and offers are live, this
// takes the place of the everyday hero and its offer slides on "/". The search card stays under it
// (pages/MarketplacePage.jsx draws it). Offer figures: live get_deals via useDeals, with the precaution line.
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import OfferNote from '../offers/OfferNote';
import { useDeals, dealHomeModels } from '../../pages/deals/useDeals';
import { allDealModels, filterModels } from '../../pages/deals/dealFilters';
import { isSeeThroughPhoto } from '../../utils/img';
import { modelDisplayName, slugPart } from '../../utils/newCars';
import { Hanging, Burst, Sparkle, Drift, Crescent, Gate, Stage, WaveTop, WaveBottom, Flourish } from './motifs';
import { COPY } from './seasonCopy';
import { CarPic, FestiveFont, ThemeButton, offerLead, offerAmount, versionNote } from './festiveParts';

const latest = (list) => (list || []).reduce((m, d) => (String(d.until || '') > m ? String(d.until) : m), '');

export default function FestiveHomeHero({ season }) {
  const { t } = useTranslation();
  const copy = COPY[season];
  const s = useDeals();
  const rail = useMemo(() => (s ? dealHomeModels(s, 5) : []), [s]);
  // The car on the stage: the biggest rebate that has a cut-out photo.
  const star = useMemo(() => (s ? filterModels(allDealModels(s), { sort: 'rebate' }).find((m) => isSeeThroughPhoto(m.photo)) : null), [s]);
  const total = s?.deals?.length || 0;

  return (
    <>
      <FestiveFont season={season} />
      <section className="fs-hero fs-silk" aria-label={copy.pageTitle}>
        <h1 className="sr-only">{t('mkt.h1a')} {t('mkt.h1b')}</h1>
        <WaveTop />
        <Burst style={{ left: -34, top: 118, width: 120, height: 120 }} />
        <Burst style={{ right: -30, top: 150, width: 110, height: 110 }} delay={1.1} />
        <Hanging season={season} style={{ left: 14, top: 6 }} />
        <Hanging season={season} style={{ right: 14, top: 6 }} delay={0.8} />
        {season === 'raya' && <Crescent style={{ left: 74, top: 58 }} />}
        <Sparkle style={{ left: 100, top: 48 }} delay={0.2} w={12} />
        <Sparkle style={{ right: 76, top: 44 }} delay={0.9} w={12} />
        <Drift season={season} style={{ left: -30, top: 366 }} w={120} />
        <Drift season={season} style={{ right: -34, top: 318 }} w={116} />
        <div className="fs-hero-in">
          <div className="fs-hero-words">
            <span className="fs-greet fs-gt">{copy.greet}</span>
            <p className="fs-h fs-gt fs-title">{copy.title}</p>
            <p className="fs-sub"><Flourish w={36} />{copy.sub}<Flourish flip w={36} /></p>
            <Link to="/deals" className="fs-gold-btn">{total ? `Lihat semua ${total} tawaran` : 'Lihat semua tawaran'}</Link>
          </div>
          <div className="fs-car" aria-hidden="true">
            <Gate season={season} className="fs-gate" />
            <Stage />
            {star && <CarPic photo={star.photo} brand={star.brand} width={900} eager />}
          </div>
        </div>
        <ThemeButton />
        <WaveBottom />
      </section>

      {rail.length > 0 && (
        <>
          <div className="fs-head"><Flourish /><h2 className="fs-h fs-gt">{copy.rail}</h2><Flourish flip /></div>
          <div className="fs-rail">
            {rail.map((m) => (
              <Link key={`${m.brand}|${m.model}`} to={`/deals/${slugPart(m.brand)}/${slugPart(m.model)}`} className="fs-card fs-arch">
                <span className="fs-arch-pic fs-silk"><span className="fs-ring" aria-hidden="true" /><CarPic photo={m.photo} brand={m.brand} /></span>
                <span className="fs-name">{modelDisplayName(m.brand, m.model)}</span>
                <span className="fs-lead">{offerLead(m)}</span>
                <span className={`fs-h fs-amount${m.rebate ? '' : ' fs-amount--gift'}`}>{offerAmount(m)}</span>
                {versionNote(m) && <span className="fs-lead">{versionNote(m)}</span>}
              </Link>
            ))}
          </div>
          <div className="fs-note"><OfferNote until={latest(s.deals)} many lang="ms" style={{ margin: 0 }} /></div>
        </>
      )}
    </>
  );
}
