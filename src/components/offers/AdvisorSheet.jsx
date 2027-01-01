// NEWCAR-CMP (owner 2026-12-31): the advisors who sell one new model, with each one's own rebate, opened from
// "Tanya harga" on the model page and from the rebate row on /compare. An advisor with an offer opens the SAME
// offer pop-up as /deals (OfferDetails); one without goes straight to the name-and-phone step (ContactGate).
// Data: get_new_model_advisors (who has a card for the model) + get_deals (hooks/useLiveOffers, Premium offers).
import React, { lazy, Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, ShieldCheck, X } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { useLiveOffers } from '../../hooks/useLiveOffers';
import { useModalHistory } from '../../hooks/useModalHistory';
import { sortAdvisors } from '../../utils/newCarCompare';
import { rebateFor } from '../../utils/offerPrice';
import { MY_STATES } from '../../utils/locations';
import { readBuyerState, saveBuyerState, rm } from '../../utils/newCars';
import { sellerWaUrl } from '../../utils/sellerWhatsApp';
import { listingMessage, sellerCarLink, sellerPageLink } from '../../utils/drevoLink';
import { trackEvent } from '../../utils/analytics';
import { giftLabel } from './offerIcons';
import OfferNote from './OfferNote';
import ContactGate from '../ContactGate';
import Select from '../popups/Select';

const OfferDetails = lazy(() => import('../../pages/deals/DealsPage').then((m) => ({ default: m.OfferDetails })));

export default function AdvisorSheet({ brand, model, variant, price, variantId, colour, source, onClose }) {
  const { t, i18n } = useTranslation();
  const [advisors, setAdvisors] = useState(null);
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState(() => readBuyerState(MY_STATES));
  const [offer, setOffer] = useState(null);
  const [gate, setGate] = useState(null);
  useModalHistory(true, onClose);
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, []);
  useEffect(() => {
    let alive = true;
    supabase.rpc('get_new_model_advisors', { p_brand: brand, p_model: model }).then(({ data, error }) => {
      if (!alive) return;
      setFailed(!!error);
      setAdvisors(error ? [] : data || []);
    });
    return () => { alive = false; };
  }, [brand, model]);

  const offers = useLiveOffers(true);
  const offerOf = (a) => (a.card_id ? offers.get(String(a.card_id)) || null : null);
  const list = sortAdvisors(advisors, offerOf, state, variantId);
  const name = `${brand} ${model}`;
  // OFFER-NOTE: every list that shows a rebate or gifts says it may have expired (the earliest end date words it).
  const firstEnd = list.map((a) => offerOf(a)?.until).filter(Boolean).sort()[0] || null;
  const anyOffer = list.some((a) => offerOf(a));

  const waFor = (a) => (a.has_whatsapp
    ? sellerWaUrl({
      slug: a.slug,
      car: a.card_id || undefined,
      text: listingMessage({
        to: (a.full_name || '').split(' ')[0],
        car: { id: a.card_id || undefined, brand, model, condition: 'new', is_model_card: true },
        variant, colour, price, lang: i18n.language,
        link: a.card_id ? sellerCarLink({ id: a.card_id }, a.slug) : sellerPageLink(a.slug),
      }),
    })
    : null);

  const pick = (a) => {
    const o = offerOf(a);
    if (o) {
      trackEvent(null, 'card_click', { car_id: a.card_id || null, salesman_slug: a.slug, metadata: { source, brand, model } });
      setOffer(o);
    } else if (a.has_whatsapp) {
      trackEvent(null, 'whatsapp_click', { car_id: a.card_id || null, salesman_slug: a.slug, metadata: { source, brand, model, variant: variant || null } });
      setGate(a);
    } else {
      window.location.assign(`/s/${a.slug}`);
    }
  };

  return (
    <>
      {createPortal(
        <div className="adv-bg" onClick={onClose} role="presentation">
          <div className="adv" role="dialog" aria-modal="true" aria-label={t('advs.title', { car: name })} onClick={(e) => e.stopPropagation()}>
            <div className="adv-h">
              <h2>{t('advs.title', { car: name })}</h2>
              <button type="button" className="adv-x" onClick={onClose} aria-label={t('advs.close')}><X size={18} /></button>
            </div>
            <div className="adv-body">
              <label className="adv-state">
                <span>{t('advs.yourState')}</span>
                <Select value={state} onChange={(e) => { setState(e.target.value); saveBuyerState(e.target.value); }} aria-label={t('advs.yourState')}>
                  <option value="">{t('advs.anyState')}</option>
                  {MY_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </label>
              {advisors === null && <p className="adv-msg">{t('advs.loading')}</p>}
              {advisors !== null && !list.length && <p className="adv-msg">{failed ? t('advs.fail') : t('advs.none')}</p>}
              {anyOffer && <OfferNote until={firstEnd} lang={i18n.language} many style={{ margin: '0 0 10px' }} />}
              {list.map((a) => {
                const o = offerOf(a);
                const rebate = o ? rebateFor(o, variantId) : 0;
                const gifts = (o?.gifts || []).map((k) => giftLabel(k, i18n.language?.startsWith('ms') ? 'ms' : 'en')).join(', ');
                return (
                  <button key={a.slug} type="button" className="adv-row" onClick={() => pick(a)}>
                    {a.avatar_url ? <img src={a.avatar_url} alt="" className="adv-av" loading="lazy" />
                      : <span className="adv-av adv-av-i" aria-hidden="true">{(a.full_name || 'A')[0].toUpperCase()}</span>}
                    <span className="adv-who">
                      <b>{a.full_name}{a.is_verified && <ShieldCheck size={14} aria-label={t('advs.verified')} />}</b>
                      <small>{[a.city, a.state].filter(Boolean).join(', ')}</small>
                      {gifts && <small>{t('advs.gifts', { list: gifts })}</small>}
                    </span>
                    <span className="adv-amt">
                      {rebate ? <><b className="xd-crimson-text">{rm(rebate)}</b><small>{t('advs.rebateUpTo')}</small></>
                        : <small>{o ? t('advs.giftsOnly') : t('advs.noOffer')}</small>}
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
          <style>{CSS}</style>
        </div>,
        document.body,
      )}
      {offer && (
        <Suspense fallback={null}>
          <OfferDetails d={offer} brand={brand} model={model} pick={variantId ? { variantId, colour: colour || null } : null} onClose={() => setOffer(null)} />
        </Suspense>
      )}
      <ContactGate
        open={!!gate}
        onClose={() => setGate(null)}
        waUrl={gate ? waFor(gate) : null}
        carId={gate?.card_id || null}
        carName={[name, variant].filter(Boolean).join(' ')}
        pick={variantId ? { variantId, colour: colour || null } : null}
      />
    </>
  );
}

const CSS = `
  .adv-bg { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,.55); display: flex; align-items: flex-end; justify-content: center; font-family: var(--xd-font-body, 'Outfit', system-ui); }
  .adv { width: 100%; max-width: 460px; max-height: 88vh; display: flex; flex-direction: column; background: #fff; color: #0f1115; border-radius: 18px 18px 0 0; overflow: hidden; }
  @media (min-width: 640px) { .adv-bg { align-items: center; } .adv { border-radius: 18px; } }
  .adv-h { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 16px 16px 10px; }
  .adv-h h2 { margin: 0; font-size: 18px; font-weight: 800; line-height: 1.25; }
  .adv-x { width: 40px; height: 40px; flex-shrink: 0; border-radius: 10px; border: 1px solid rgba(15,17,21,.18); background: #fff; color: #0f1115; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
  .adv-body { overflow-y: auto; padding: 0 16px calc(20px + env(safe-area-inset-bottom)); }
  .adv-state { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; font-size: 13px; font-weight: 600; }
  .adv-state select, .adv-state button { flex: 1; min-height: 44px; border-radius: 10px; border: 1px solid rgba(15,17,21,.18); background: #fff; color: #0f1115; padding: 0 10px; font: inherit; font-size: 14px; }
  .adv-msg { color: #6b7280; font-size: 14px; padding: 12px 0; }
  .adv-row { width: 100%; display: flex; align-items: center; gap: 10px; margin-bottom: 8px; padding: 12px; border: 1px solid rgba(15,17,21,.14); border-radius: 14px; background: #fff; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .adv-av { width: 40px; height: 40px; flex-shrink: 0; border-radius: 50%; object-fit: cover; }
  .adv-av-i { display: inline-flex; align-items: center; justify-content: center; border: 1px solid rgba(15,17,21,.18); font-weight: 800; }
  .adv-who { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .adv-who b { font-size: 14.5px; font-weight: 800; display: flex; align-items: center; gap: 4px; overflow-wrap: anywhere; }
  .adv-who small, .adv-amt small { font-size: 12px; color: #6b7280; line-height: 1.35; }
  .adv-amt { display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; max-width: 40%; text-align: right; }
  .adv-amt b { font-size: 17px; font-weight: 800; white-space: nowrap; }
`;
