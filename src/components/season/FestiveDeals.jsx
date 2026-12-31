// FESTIVE /deals home (owner-approved mockup, 2026-12-31): one list of every model with an offer, filtered
// by brand and price. With no offers it lists the models so a buyer can still ask an advisor.
// Drawn by pages/deals/DealsPage.jsx while a season runs; brand and model pages are unchanged below
// their banner. Filters: pages/deals/dealFilters.js (shared with the everyday page).
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, ArrowUpDown } from 'lucide-react';
import OfferNote from '../offers/OfferNote';
import useAdvisorModels from '../../hooks/useAdvisorModels';
import { allDealModels, filterModels, PRICE_BANDS, BAND_LABEL } from '../../pages/deals/dealFilters';
import { isSeeThroughPhoto } from '../../utils/img';
import { modelDisplayName, newModelPath, slugPart, rm } from '../../utils/newCars';
import { Hanging, Burst, Drift, Gate, Stage, WaveTop, WaveBottom, Flourish, KetupatIcon } from './motifs';
import { COPY, INFO_TEXT } from './seasonCopy';
import { CarPic, FestiveFont, ThemeButton, offerLead, offerAmount, versionNote, useFestiveDark } from './festiveParts';

const latest = (list) => (list || []).reduce((m, d) => (String(d.until || '') > m ? String(d.until) : m), '');

export default function FestiveDeals({ season, s }) {
  const copy = COPY[season];
  const dark = useFestiveDark();
  const offers = s.deals || [];
  const live = offers.length > 0;
  const advisorModels = useAdvisorModels(!live);
  const all = useMemo(() => (live ? allDealModels(s) : advisorModels || []), [live, s, advisorModels]);
  const brands = useMemo(() => [...new Set(all.map((m) => m.brand))], [all]);
  const [brand, setBrand] = useState(null);
  const [band, setBand] = useState('all');
  const [sort, setSort] = useState('rebate');
  const [info, setInfo] = useState(false);
  const list = filterModels(all, { brand, band, sort: live ? sort : null });
  const star = live ? filterModels(all, { sort: 'rebate' }).find((m) => isSeeThroughPhoto(m.photo)) : null;

  return (
    <div className={`fs fs--${season}${dark ? ' fs--dark' : ''}`}>
      <FestiveFont season={season} />
      <section className="fs-hero fs-silk">
        <WaveTop />
        <Burst style={{ left: 40, top: 46, width: 96, height: 96 }} delay={0.3} />
        <Burst style={{ right: 36, top: 34, width: 108, height: 108 }} delay={1.2} />
        <Hanging season={season} style={{ left: 12, top: 6 }} w={40} />
        <Hanging season={season} style={{ right: 12, top: 6 }} w={40} delay={0.8} />
        <Drift season={season} style={{ left: -28, bottom: 24 }} w={104} />
        <Drift season={season} style={{ right: -30, bottom: 36 }} w={104} />
        <div className="fs-hero-in">
          <div className="fs-hero-words">
            <span className="fs-greet fs-gt">{copy.greetOffers}</span>
            <h1 className="fs-h fs-gt fs-title">{copy.offers}</h1>
            <p className="fs-sub">
              KERETA BAHARU
              <button type="button" className="fs-tool" aria-expanded={info} aria-label="Maklumat tawaran" onClick={() => setInfo((v) => !v)}><Info size={17} aria-hidden="true" /></button>
            </p>
          </div>
          {star && (
            <div className="fs-car fs-car--wide" aria-hidden="true">
              <Gate season={season} className="fs-gate" />
              <Stage />
              <CarPic photo={star.photo} brand={star.brand} width={900} eager />
            </div>
          )}
        </div>
        <ThemeButton />
        <WaveBottom />
      </section>

      {info && <p className="fs-card fs-pop">{INFO_TEXT}</p>}

      <div className="fs-list-wrap">
        {!live && (
          <div className="fs-card fs-empty">
            {season === 'raya' ? <KetupatIcon /> : <span className="fs-mark" aria-hidden="true">福</span>}
            <h2 className="fs-h">{copy.empty}</h2>
            <span className="fs-small">Tiada tawaran aktif sekarang. Tanya penasihat terus.</span>
          </div>
        )}
        <div className="fs-head"><Flourish /><h2 className="fs-h fs-gt">{live ? copy.pick : 'PILIH MODEL'}</h2><Flourish flip /></div>
        <div className="fs-filters">
          <div className="fs-chips" role="group" aria-label="Jenama">
            {[null, ...brands].map((b) => (
              <button key={b || 'all'} type="button" className="fs-chip" aria-pressed={brand === b} onClick={() => setBrand(b)}>{b || 'Semua'}</button>
            ))}
          </div>
          <div className="fs-chips" role="group" aria-label="Harga">
            {PRICE_BANDS.map((p) => (
              <button key={p.key} type="button" className="fs-chip" aria-pressed={band === p.key} onClick={() => setBand(p.key)}>{BAND_LABEL.ms[p.key]}</button>
            ))}
          </div>
        </div>
        <div className="fs-bar">
          <b>{list.length} model</b>
          {live && (
            <button type="button" className="fs-sort" onClick={() => setSort((v) => (v === 'rebate' ? 'price' : 'rebate'))}>
              {sort === 'rebate' ? 'Rebat tertinggi' : 'Harga terendah'} <ArrowUpDown size={13} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="fs-list">
          {list.map((m) => (
            <Link key={`${m.brand}|${m.model}`} to={live ? `/deals/${slugPart(m.brand)}/${slugPart(m.model)}` : newModelPath(m.brand, m.model)} className="fs-card fs-row">
              <span className="fs-row-pic fs-silk"><span className="fs-ring" aria-hidden="true" /><CarPic photo={m.photo} brand={m.brand} /></span>
              <span className="fs-row-t">
                <span className="fs-name">{modelDisplayName(m.brand, m.model)}</span>
                {m.from ? <span className="fs-small">Harga dari {rm(m.from)}</span> : null}
                {live ? (
                  <>
                    <span className="fs-lead">{offerLead(m)}</span>
                    <span className={`fs-h fs-amount${m.rebate ? '' : ' fs-amount--gift'}`}>{offerAmount(m)}</span>
                    {versionNote(m) && <span className="fs-small">{versionNote(m)}</span>}
                  </>
                ) : <span className="fs-ask">Tanya penasihat →</span>}
              </span>
            </Link>
          ))}
        </div>
      </div>
      {live && <div className="fs-note"><OfferNote until={latest(offers)} many lang="ms" style={{ margin: 0 }} /></div>}
    </div>
  );
}
