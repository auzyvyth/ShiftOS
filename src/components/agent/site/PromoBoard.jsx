import React, { useMemo } from 'react';
import { activePromos, promoLine, untilLabel, daysLeft, myToday, promoCar } from '../../../utils/pageSite';
import { OfferIcon, giftShort, giftLabel } from '../../offers/offerIcons';
import { cdnImg, isSeeThroughPhoto } from '../../../utils/img';

// "Promos of the month" on a Premium page (PAGE-SITE 2). The seller types each
// promo with an END DATE; it disappears by itself after that day (pageSite.js).
// A strip that scrolls them under the hero, and a board with one row each and a
// WhatsApp ask that repeats only what is on the row. It never calls anything
// "official": it is the seller's own offer, and the fine print says to confirm.
// Each row shows what the offer gives (the rebate, and every gift as its Drevo Deals icon) and the CAR
// on the right, from the seller's own model card (promoCar). No card = no picture, the row stays one column.
// The console's cut-outs are framed on one 1200x900 canvas ("-fit" files): show the car's window of it.
const isFramed = (url) => /-fit\d*\.(webp|png)$/i.test(String(url || '').split(/[?#]/)[0]);

export function PromoTicker({ site }) {
  const promos = useMemo(() => activePromos(site), [site]);
  if (!promos.length) return null;
  // Twice, so the strip loops without a gap (the animation moves -50%).
  const items = [...promos, ...promos];
  return (
    <div className="ps-tick" role="region" aria-label="Promos this month">
      <div className="ps-tick-track">
        {items.map((p, i) => (
          <span key={i} className="ps-tick-it" aria-hidden={i >= promos.length ? 'true' : undefined}><i />{promoLine(p)}</span>
        ))}
      </div>
    </div>
  );
}

export default function PromoBoard({ site, cars, firstName, hasWa, waUrlFor, waIcon, onWhatsApp }) {
  const promos = useMemo(() => activePromos(site), [site]);
  if (!promos.length) return null;
  const today = myToday();
  return (
    <section className="ps" id="ap-promos" aria-label="Promos this month">
      <div className="ps-head">
        <div>
          <h2>Promos <span>this month</span></h2>
          <p>Set by {firstName}. Each one disappears on its last day.</p>
        </div>
      </div>
      <div className="ps-promos">
        {promos.map((p, i) => {
          const left = daysLeft(p.until, today);
          const car = promoCar(p, cars);
          const photo = car?.images?.[0] || null;
          const gifts = p.gifts || [];
          return (
            <article className={`ps-promo-row${photo ? ' has-car' : ''}`} key={`${p.model}-${i}`}>
              <div className="ps-pbody">
                {p.brand && <small className="ps-pk">{p.brand}</small>}
                <p className="ps-pm">{p.model}</p>
                {p.rebate ? (
                  <p className="ps-reb"><span>RM</span><strong>{Math.round(p.rebate).toLocaleString('en-MY')}</strong><em>extra<br />rebate</em></p>
                ) : null}
                {p.price ? <p className="ps-pp"><small>from</small>RM {Math.round(p.price).toLocaleString('en-MY')}</p> : null}
                {gifts.length > 0 && (
                  <ul className="ps-gifts" aria-label="Included">
                    {gifts.map((k) => (
                      <li key={k} title={giftLabel(k)}><span className="ps-gi"><OfferIcon name={k} size={22} /></span><span>{giftShort(k)}</span></li>
                    ))}
                  </ul>
                )}
                {p.text && <p className="ps-pt">{p.text}</p>}
                <div className="ps-end">
                  <span className="ps-pill">{left <= 3 ? <b>{untilLabel(p.until, today)}</b> : untilLabel(p.until, today)}</span>
                  {hasWa && (
                    <a className="ps-ask" href={waUrlFor('', null, { ask: 'promo', lines: [promoLine(p), untilLabel(p.until, today)] })}
                      target="_blank" rel="noopener noreferrer" onClick={() => onWhatsApp?.('promo', p)}>
                      Ask about this
                    </a>
                  )}
                </div>
              </div>
              {photo && (
                <div className="ps-pcar keep-alpha" aria-hidden="true">
                  <img className={isFramed(photo) ? 'ps-pcut' : isSeeThroughPhoto(photo) ? 'ps-pfit' : 'ps-pshot'} src={cdnImg(photo, 900, 80)} alt="" loading="lazy" decoding="async" />
                </div>
              )}
            </article>
          );
        })}
      </div>
      <p className="ps-fine">Offers are {firstName}'s own and can change. Ask to confirm the price and what is included before you decide.</p>
    </section>
  );
}
