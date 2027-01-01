import { useTranslation } from 'react-i18next';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { publicPromos, promoLine, untilLabel, daysLeft, myToday, promoCar, giftSize } from '../../../utils/pageSite';
import OfferNote from '../../offers/OfferNote';
import { offerNote } from '../../../utils/offerNote';
import { OfferIcon, giftShort, giftLabel } from '../../offers/offerIcons';
import StageCar from './StageCar';
import { urgencyWords } from '../../../utils/offerUrgency';
import OfferUrgency from '../../offers/OfferUrgency';

// "Promos of the month" on a Premium page (PAGE-SITE 2). The seller types each
// promo with an END DATE; it disappears by itself after that day (pageSite.js).
// A strip that scrolls them under the hero, and a board with one row each and a
// WhatsApp ask that repeats only what is on the row. It never calls anything
// "official": it is the seller's own offer, and the fine print says to confirm.
// Each row shows what the offer gives (the rebate, and every gift as its Drevo Deals icon) and the CAR
// on the right, from the seller's own model card (promoCar). No card = no picture, the row stays one column.
// The row is the page's matte-gloss car card (PageLook GLOSS tokens, .gl-rim). With 2+ promos they are slides on a
// scroll-snap track that moves by itself every 5 s (never under reduced motion, never while hovered, touched, focused,
// hidden or off screen); dots and swipe work at any time.
// The car stands exactly as it does in the Models section (StageCar: cropped to its outline, tyres on the floor shadow).

export function PromoTicker({ site }) {
  const { t, i18n } = useTranslation();
  const promos = useMemo(() => publicPromos(site), [site]);
  if (!promos.length) return null;
  // Twice, so the strip loops without a gap (the animation moves -50%).
  const items = [...promos, ...promos];
  const note = offerNote(promos[promos.length - 1].until, myToday(), i18n.language, true);
  return (
    <div className="ps-tick" role="region" aria-label={t('ap.promo.aria')}>
      <div className="ps-tick-track">
        {items.map((p, i) => (
          <span key={i} className="ps-tick-it" aria-hidden={i >= promos.length ? 'true' : undefined}><i />{promoLine(p, i18n.language)}</span>
        ))}
        {/* OFFER-NOTE: the ticker repeats rebates, so it carries the precaution line too. */}
        <span className="ps-tick-it"><i />{note}</span>
      </div>
    </div>
  );
}

const AUTO_MS = 5000;
const HOLD_MS = 9000; // after a touch, key or dot tap the strip stays put this long

export default function PromoBoard({ site, cars, firstName, hasWa, waUrlFor, waIcon, onWhatsApp }) {
  const { t, i18n } = useTranslation();
  const promos = useMemo(() => publicPromos(site), [site]);
  const n = promos.length;
  const track = useRef(null);
  const idxRef = useRef(0);
  const hold = useRef({ until: 0, hover: false, seen: true });
  const [idx, setIdx] = useState(0);

  const goTo = (k) => {
    const el = track.current, slide = el?.children[k];
    if (!slide) return;
    el.scrollTo({ left: slide.offsetLeft - el.offsetLeft, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const hush = () => { hold.current.until = Date.now() + HOLD_MS; };

  // Which slide is showing, read from the scroll position (swipe, dots and auto all end up here).
  useEffect(() => {
    const el = track.current;
    if (!el || n < 2) return undefined;
    let raf = 0;
    const read = () => {
      raf = 0;
      const step = el.children[1].offsetLeft - el.children[0].offsetLeft || el.clientWidth;
      const k = Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / step)));
      idxRef.current = k; setIdx(k);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => { el.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [n]);

  // Move on by itself.
  useEffect(() => {
    if (n < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const el = track.current;
    const io = typeof IntersectionObserver !== 'undefined' && el ? new IntersectionObserver(([e]) => { hold.current.seen = e.isIntersecting; }, { threshold: 0.3 }) : null;
    if (io) io.observe(el);
    const t = setInterval(() => {
      const h = hold.current;
      if (document.hidden || h.hover || !h.seen || Date.now() < h.until) return;
      goTo((idxRef.current + 1) % n);
    }, AUTO_MS);
    return () => { clearInterval(t); if (io) io.disconnect(); };
  }, [n]);

  if (!n) return null;
  const today = myToday();
  return (
    <section className="ps" id="ap-promos" aria-label={t('ap.promo.aria')}>
      <div className="ps-head">
        <div>
          <h2>{t('ap.promo.h')} <span>{t('ap.promo.hSpan')}</span></h2>
          <p>{t('ap.promo.sub', { name: firstName })}</p>
        </div>
      </div>
      <div className="ps-promos" ref={track}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') hold.current.hover = true; }}
        onPointerLeave={() => { hold.current.hover = false; }}
        onPointerDown={hush} onKeyDown={hush} onFocus={hush}>
        {promos.map((p, i) => {
          const left = daysLeft(p.until, today);
          const car = promoCar(p, cars);
          const photo = car?.images?.[0] || null;
          const gifts = p.gifts || [];
          // OFFER-UNITS / OFFER-TAGS: the seller's label ("Stok terhad: baki 3 unit", "Jarang ditemui"), red text above the end date.
          const units = urgencyWords(p, today, i18n.language)?.label || '';
          return (
            <article className={`ps-promo-row gl-rim${photo ? ' has-car' : ''}`} key={`${p.model}-${i}`}
              aria-roledescription={n > 1 ? 'slide' : undefined} aria-label={n > 1 ? `${i + 1} of ${n}` : undefined}>
              <div className="ps-pbody">
                <div className="ps-ph">
                  {p.brand && <small className="ps-pk">{p.brand}</small>}
                  <p className="ps-pm">{p.model}</p>
                  {p.rebate ? (
                    <p className="ps-reb"><span>{t('ap2.upTo')}</span><span>RM</span><strong>{Math.round(p.rebate).toLocaleString('en-MY')}</strong><em>{t('ap2.rebate1')}<br />{t('ap2.rebate2')}</em></p>
                  ) : null}
                  {p.price ? <p className="ps-pp"><small>{t('ap.from')}</small>RM {Math.round(p.price).toLocaleString('en-MY')}</p> : null}
                </div>
                {gifts.length > 0 && (
                  <ul className={`ps-gifts${gifts.length <= 3 ? ' ps-gifts--few' : ''}`} aria-label="Included" style={{ '--gs': `${giftSize(gifts.length)}px`, '--gn': gifts.length }}>
                    {gifts.map((k) => (
                      <li key={k} title={giftLabel(k)}><span className="ps-gi"><OfferIcon name={k} size={22} /></span><span>{giftShort(k)}</span></li>
                    ))}
                  </ul>
                )}
                <div className="ps-pf">
                {p.text && <p className="ps-pt" style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}><span style={{ flexShrink: 0 }}><OfferIcon name="other" size={16} /></span><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{p.text}</span></p>}
                {units && <OfferUrgency offer={p} today={today} lang={i18n.language} showEnding={false} style={{ margin: '6px 0' }} />}
                <OfferNote until={p.until} lang={i18n.language} style={{ marginBottom: 8 }} />
                <div className="ps-end">
                  <span className="ps-pill">{left <= 3 ? <b>{untilLabel(p.until, today, i18n.language)}</b> : untilLabel(p.until, today, i18n.language)}</span>
                  {hasWa && (
                    <a className="ps-ask" href={waUrlFor('', null, { ask: 'promo', lines: [promoLine(p, i18n.language), units, untilLabel(p.until, today, i18n.language)].filter(Boolean) })}
                      target="_blank" rel="noopener noreferrer" onClick={() => onWhatsApp?.('promo', p)}>
                      {t('ap.promo.ask')}
                    </a>
                  )}
                </div>
                </div>
              </div>
              {photo && (
                <div className="ps-pcar keep-alpha" aria-hidden="true">
                  <StageCar key={photo} src={photo} alt="" instant />
                  <span className="cfg-floor" aria-hidden="true" />
                </div>
              )}
            </article>
          );
        })}
      </div>
      {n > 1 && (
        <div className="ps-dots" role="group" aria-label="Choose a promo">
          {promos.map((p, i) => (
            <button key={`${p.model}-${i}`} type="button" aria-label={t('ap2.slide', { model: p.model, i: i + 1, n })} aria-current={i === idx ? 'true' : undefined}
              onClick={() => { hush(); goTo(i); }} />
          ))}
        </div>
      )}
      <p className="ps-fine">{t('ap.promo.fine', { name: firstName })}</p>
    </section>
  );
}
