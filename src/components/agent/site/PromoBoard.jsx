import { useTranslation } from 'react-i18next';
import React, { useMemo } from 'react';
import { activePromos, promoLine, untilLabel, daysLeft, myToday } from '../../../utils/pageSite';

// "Promos of the month" on a Premium page (PAGE-SITE 2). The seller types each
// promo with an END DATE; it disappears by itself after that day (pageSite.js).
// A strip that scrolls them under the hero, and a board with one row each and a
// WhatsApp ask that repeats only what is on the row. It never calls anything
// "official": it is the seller's own offer, and the fine print says to confirm.

export function PromoTicker({ site }) {
  const { t, i18n } = useTranslation();
  const promos = useMemo(() => activePromos(site), [site]);
  if (!promos.length) return null;
  // Twice, so the strip loops without a gap (the animation moves -50%).
  const items = [...promos, ...promos];
  return (
    <div className="ps-tick" role="region" aria-label={t('ap.promo.aria')}>
      <div className="ps-tick-track">
        {items.map((p, i) => (
          <span key={i} className="ps-tick-it" aria-hidden={i >= promos.length ? 'true' : undefined}><i />{promoLine(p, i18n.language)}</span>
        ))}
      </div>
    </div>
  );
}

export default function PromoBoard({ site, firstName, hasWa, waUrlFor, waIcon, onWhatsApp }) {
  const { t, i18n } = useTranslation();
  const promos = useMemo(() => activePromos(site), [site]);
  if (!promos.length) return null;
  const today = myToday();
  return (
    <section className="ps" id="ap-promos" aria-label={t('ap.promo.aria')}>
      <div className="ps-head">
        <div>
          <h2>{t('ap.promo.h')} <span>{t('ap.promo.hSpan')}</span></h2>
          <p>{t('ap.promo.sub', { name: firstName })}</p>
        </div>
      </div>
      <div className="ps-promos">
        {promos.map((p, i) => {
          const left = daysLeft(p.until, today);
          return (
            <div className="ps-promo-row" key={`${p.model}-${i}`}>
              <div style={{ minWidth: 0 }}>
                <p className="ps-pm">{p.model}</p>
              </div>
              {p.price ? <p className="ps-pp"><small>{t('ap.from')}</small>RM {Math.round(p.price).toLocaleString('en-MY')}</p> : <span />}
              {p.text && <p className="ps-pt">{p.text}</p>}
              <div className="ps-end">
                <span className="ps-pill">{left <= 3 ? <b>{untilLabel(p.until, today, i18n.language)}</b> : untilLabel(p.until, today, i18n.language)}</span>
                {hasWa && (
                  <a className="ps-ask" href={waUrlFor('', null, { ask: 'promo', lines: [promoLine(p, i18n.language), untilLabel(p.until, today, i18n.language)] })}
                    target="_blank" rel="noopener noreferrer" onClick={() => onWhatsApp?.('promo', p)}>
                    {t('ap.promo.ask')}
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="ps-fine">{t('ap.promo.fine', { name: firstName })}</p>
    </section>
  );
}
