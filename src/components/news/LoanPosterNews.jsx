import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useModalHistory } from '../../hooks/useModalHistory';
import { markNewsSeen, seenOnDevice } from './newsSeen';
import { defaultEir } from '../../utils/financing';
import { defaultDeposit, loanPosterNumbers, LITE_POSTERS_PER_MONTH } from '../../utils/loanPoster';
import { renderPoster } from '../poster/renderCarPoster';
import { loadImg } from '../../utils/posterImage';
import { SITE_URL } from '../../config/site';
import { motorPremium } from '../../utils/motorInsurance';

// NEWS-3 (owner, 2026-12-09): the once-per-account Loan poster pop-up, built like
// the Moving poster one (NEWS-2). LITE ONLY: Premium already gets the 4-step Loan
// poster intro on Listings (POSTER_INTRO), a second nudge there would repeat it.
// The picture is a FIXED example (owner, 2026-12-09): a Snow White Proton S70 RS
// Sportline at its Peninsular list price, drawn in the SHOWROOM design (owner, 2026-12-09;
// free on Lite with the Carbon colours, LITE_STYLES) by the real poster code with the
// seller's own name. The photo is already a cut-out, so it is passed as `cutout`: the
// car stands on the glow with its shadow, as a seller's own cut-out would. so it shows exactly what they will get. The photo is a copy
// of the console's S70 RS "Snow White" colour photo (new_car_colours), kept in
// public/news so the pop-up never waits on the database. Watermarked preview.
// One news pop-up per visit: it waits until the Moving poster news was already
// seen when this visit began. `?news=loan` forces it, for testing.

const SEEN_KEY = 'news_loan_poster_lite';
const MOTION_SEEN_KEY = 'news_motion_poster_lite';
const EXAMPLE_CAR = {
  id: 'example-s70rs', brand: 'Proton', model: 'S70 RS', variant: '1.5TD Sportline', year: 2026,
  condition: 'new', selling_price: 84800, images: ['/news/loan-poster-s70rs-white.webp'], engine_cc: 1499,
};
// The optional lines, shown on the example so sellers see they exist. The rebate is an
// EXAMPLE figure (no promo is stored anywhere); the insurance is the app's one formula
// (motorInsurance.js) for this car in the Peninsular with no NCD, not a typed guess.
const EXAMPLE_REBATE = 2000;
const exampleInsurance = (car) => motorPremium({ sumInsured: car.selling_price, cc: car.engine_cc, ncd: 0, region: 'west' })?.total || 0;

export default function LoanPosterNews({ userId, profile, hasCar, blocked, onShowMe, onOpenChange }) {
  const { t, i18n } = useTranslation();
  const forced = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('news') === 'loan';
  const seen = !!profile?.starter_tasks?.[SEEN_KEY];
  // Decided once, from the first profile load: if the Moving poster news was still
  // unseen then, this visit is its visit, not ours.
  const motionPending = useRef(null);
  if (profile && motionPending.current === null) {
    motionPending.current = !profile.starter_tasks?.[MOTION_SEEN_KEY] && !seenOnDevice(userId, MOTION_SEEN_KEY);
  }
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const canvasRef = useRef(null);
  const want = !!userId && !!profile && !!hasCar && !blocked
    && (forced || (!seen && !done && !seenOnDevice(userId, SEEN_KEY) && motionPending.current === false));

  useEffect(() => {
    if (!want || open || done) return undefined;
    const id = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(id);
  }, [want, open, done]);

  const markSeen = () => {
    if (forced || seen) return;
    markNewsSeen(userId, SEEN_KEY, profile?.starter_tasks);
  };
  useEffect(() => { onOpenChange?.(open); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // Seen the moment it opens (same rule as NEWS-1/2: a quick close must not bring it back).
  useEffect(() => { if (open) markSeen(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const lang = String(i18n?.language || 'en').startsWith('ms') ? 'ms' : 'en';
  // The example car as the poster, with the numbers the sheet starts with.
  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const car = EXAMPLE_CAR;
    const price = car.selling_price;
    const numbers = loanPosterNumbers({
      price, rebate: EXAMPLE_REBATE, insurance: exampleInsurance(car),
      deposit: defaultDeposit(price - EXAMPLE_REBATE), rate: defaultEir(car), basis: 'eir', // RATE-ONE: what the real poster maker starts at
    });
    if (!numbers.ok) return;
    const pageUrl = profile?.slug ? `${SITE_URL}/s/${profile.slug}` : null;
    loadImg(car.images[0])
      .then((cutout) => renderPoster(canvasRef.current, {
        style: 'showroom', palette: 'carbon', ribbon: 'none', cutout: cutout || null,
        car, seller: profile, numbers, lang, pageUrl, preview: true, dpr: 1,
      }))
      .then(() => setDrawn(true))
      .catch(() => setDrawn(false));
  }, [open, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { markSeen(); setOpen(false); setDone(true); };
  useModalHistory(open, close);

  if (!open) return null;
  const btn = { display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', width: '100%', minHeight: 48, borderRadius: 12, border: 'none', fontFamily: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer', color: '#fff' };
  const ghost = { ...btn, marginTop: 4, minHeight: 44, background: 'transparent', color: 'rgba(244,245,247,.6)', fontWeight: 600, fontSize: 14 };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="loan-news-title" onClick={close}
      style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(5,6,8,.72)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'var(--xd-font-body)' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ position: 'relative', width: 'min(400px, 100%)', maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', background: '#111318', color: '#f4f5f7', borderRadius: 20, boxShadow: '0 24px 60px rgba(0,0,0,.5)' }}>
        <button type="button" onClick={close} aria-label={t('loanNews.close')}
          style={{ position: 'absolute', top: 10, right: 10, zIndex: 1, width: 44, height: 44, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,.55)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <X size={18} />
        </button>
        <div style={{ background: '#08090b', height: 'min(46dvh, 420px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px 0' }}>
          <canvas ref={canvasRef} className={drawn ? 'mo-pop' : undefined}
            style={{ height: '100%', width: 'auto', maxWidth: '100%', aspectRatio: '4 / 5', borderRadius: 10, opacity: drawn ? 1 : 0, transition: 'opacity .3s', boxShadow: '0 12px 32px rgba(0,0,0,.5)' }} />
        </div>
        <div style={{ padding: '18px 20px 16px' }}>
          <p style={{ margin: 0, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(244,245,247,.6)' }}>{t('loanNews.eyebrow')}</p>
          <h2 id="loan-news-title" style={{ margin: '6px 44px 8px 0', fontFamily: "'Bebas Neue', sans-serif", fontWeight: 400, fontSize: 34, lineHeight: 1 }}>{t('loanNews.title')}</h2>
          <p style={{ margin: '0 0 14px', fontSize: 14.5, lineHeight: 1.5, color: 'rgba(244,245,247,.8)' }}>
            {t('loanNews.body', { n: LITE_POSTERS_PER_MONTH })}
          </p>
          <button type="button" className="lk-red" style={btn} onClick={() => { close(); onShowMe?.(); }}>{t('loanNews.show')}</button>
          <button type="button" onClick={close} style={ghost}>{t('loanNews.later')}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
