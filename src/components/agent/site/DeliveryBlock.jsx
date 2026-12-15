import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { deliveryLine } from '../../../utils/pageSite';

// "Delivery to your town" (PAGE-SITE 2). The seller lists the towns they deliver to
// with km and minutes, typed by them: shown as the seller's ESTIMATE, never a
// calculated route (a wrong drive time on a public page is worse than none).
export default function DeliveryBlock({ delivery, firstName, hasWa, waUrlFor, onWhatsApp }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const items = delivery?.items || [];
  const [pick, setPick] = useState(0);
  if (!items.length) return null;
  const it = items[Math.min(pick, items.length - 1)];
  const base = delivery.base || t('ap.del.showroom');
  return (
    <section className="ps" id="ap-delivery" aria-label={t('ap.del.aria')}>
      <div className="ps-head">
        <div>
          <h2>{t('ap.del.from', { base })} <span>{t('ap.del.toDoor')}</span></h2>
          <p>{t('ap.del.pick', { name: firstName })}</p>
        </div>
      </div>
      <div className="ps-card ps-del">
        <div className="ps-towns" role="group" aria-label={t('ap.del.towns')}>
          {items.map((x, i) => <button key={`${x.town}-${i}`} type="button" aria-pressed={i === pick} onClick={() => setPick(i)}>{x.town}</button>)}
        </div>
        <div className="ps-route" aria-hidden="true"><span className="ps-dot" /><i /><span className="ps-dot ps-dot--end" /></div>
        <div className="ps-big">
          <div><b>{it.km}<small> km</small></b><span>{t('ap.del.route', { base, town: it.town })}</span></div>
          {it.min && <div><b>{it.min >= 90 ? `${Math.floor(it.min / 60)}h${it.min % 60 ? ` ${it.min % 60}` : ''}` : it.min}<small>{it.min >= 90 ? (it.min % 60 ? ' min' : '') : ' min'}</small></b><span>{t('ap.del.byRoad')}</span></div>}
        </div>
        {hasWa && (
          <div>
            <a className="ps-wa" href={waUrlFor(t('ap.del.waQ', { town: it.town }), null, { lines: [t('ap.del.waLine', { line: deliveryLine(it, lang), base })] })}
              target="_blank" rel="noopener noreferrer" onClick={() => onWhatsApp?.('delivery', it)}>
              {t('ap.del.ask', { name: firstName, town: it.town })}
            </a>
          </div>
        )}
      </div>
      <p className="ps-fine">Distances and times are {firstName}'s own estimates. Delivery terms are agreed with {firstName} before you pay any deposit.</p>
    </section>
  );
}
