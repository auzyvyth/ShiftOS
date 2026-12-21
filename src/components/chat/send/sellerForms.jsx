// CHAT-SEND: the seller's forms on the + sheet. Each ends with onSend({ kind, payload, body }) (ChatSendSheet sends it
// through useChat's send). The server makes every link and price: these forms only collect choices.
//
// - LoanCheckForm  loan_check_link_create (migration 20261212d) on this thread's lead (linked first with chat_link_lead
//                  when an older thread has none). Same function as the lead
//                  panel's "Hantar semakan loan" (components/loans/LoanLinkBlocks.jsx), so a new link replaces the
//                  old one there too. Only the salesman who owns the lead can make it (the function says not_allowed).
// - QuoteForm      create_quote (migration 20261216c), the same as the Quote tab, with the Quote tab's defaults
//                  (pages/salesmanPremium/QuoteTab.jsx): this car's running brand deal as the rebate, 10% deposit,
//                  7 years, the seller's saved Live rate. The monthly is worked out by quoteFigures, the one formula.
//                  LITE-TASTE (20261226a): Lite salesmen can send a few quotes a month too; LiteAllowanceNote shows
//                  how many are left (my_plan_allowances) and 'lite_quote_limit' is the used-up error.
// - BrandDealForm  the seller's own running offers (page_site.promos via useMyOffers), the thread's model first.
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Car, ChevronRight } from 'lucide-react';
import { supabase } from '../../../supabaseClient';
import { useMyOffers } from '../../../hooks/useMyOffers';
import { activePromos, findOffer } from '../../../utils/pageSite';
import { DEFAULT_EIR } from '../../../utils/financing';
import { RATE_MAX } from '../../../utils/liveMaths';
import { initialLiveRate } from '../../live/liveCopy';
import { quoteFigures, quoteProblem, depositFromPct, QUOTE_TENURES, QUOTE_DEFAULT_YEARS, QUOTE_DEPOSITS, QUOTE_DEFAULT_DEPOSIT } from '../../../utils/quoteMaths';
import { giftLabel } from '../../offers/offerIcons';
import { carTitle } from '../CarPickerSheet';
import { C, rm, cardSummary, shortDate, cleanText } from './chatKinds';
import { Field, Choices, SendButton, ErrorLine, Intro, fieldStyle, digits } from './formUi';
import { usePlanAllowances, isLiteQuoteLimit } from '../../../hooks/usePlanAllowances';
import LiteAllowanceNote from '../../premium/LiteAllowanceNote';

// The seller's cars this thread may show (same rule as sending a car), the thread's own car first.
function useSendableCars(threadId, firstId) {
  const [cars, setCars] = useState(null);
  useEffect(() => {
    let live = true;
    supabase.rpc('chat_sendable_cars', { p_thread_id: threadId }).then(({ data, error }) => {
      if (!live) return;
      if (error) { console.error('chat_sendable_cars:', error); setCars([]); return; }
      const rows = [...(data || [])];
      rows.sort((a, b) => (b.id === firstId) - (a.id === firstId) || (b.match_rank || 0) - (a.match_rank || 0));
      setCars(rows);
    }, () => { if (live) setCars([]); });
    return () => { live = false; };
  }, [threadId, firstId]);
  return cars;
}

function CarList({ cars, picked, onPick }) {
  const { t } = useTranslation();
  // CHAT-FIXES: a seller can have 30+ cars; a search box above the list, and the picked car always first.
  const [q, setQ] = useState('');
  if (cars === null) return <p style={{ fontSize: 13, color: C.sub }}>{t('chatSend.loading')}</p>;
  if (!cars.length) return <p style={{ fontSize: 13, color: C.sub, lineHeight: 1.5 }}>{t('chatSend.noCars')}</p>;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = cars.filter((c) => c.id === picked?.id || words.every((w) => carTitle(c).toLowerCase().includes(w)))
    .sort((a, b) => (b.id === picked?.id) - (a.id === picked?.id));
  return (
    <>
    {cars.length > 6 && (
      <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 40))} placeholder={t('chatSend.fix.searchCars')}
        style={{ ...fieldStyle, minHeight: 40, marginBottom: 6, fontSize: 14 }} />
    )}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
      {shown.map((c) => {
        const on = picked?.id === c.id;
        return (
          <button key={c.id} type="button" onClick={() => onPick(c)} aria-pressed={on}
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, border: `1.5px solid ${on ? C.red : C.line}`, background: C.white, color: C.ink, textAlign: 'left', fontFamily: C.font, cursor: 'pointer' }}>
            {c.image
              ? <img src={c.image} alt="" style={{ width: 52, height: 38, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }} />
              : <span style={{ width: 52, height: 38, borderRadius: 6, border: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.muted, flexShrink: 0 }}><Car size={16} /></span>}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{carTitle(c)}</span>
              {Number(c.selling_price) > 0 && <span style={{ display: 'block', fontSize: 12, color: C.sub }}>{rm(c.selling_price)}</span>}
            </span>
          </button>
        );
      })}
    </div>
    </>
  );
}

// ---- Semakan loan ------------------------------------------------------------------------------------------------
// LOAN-OTR (owner, 2026-12-20): the check runs on a car name and an OTR price the seller can change, prefilled from the
// buyer's own OTR budget (their "Kemas kini permintaan" or Find me answer), else this chat's car. So a seller with no
// matching car listed can still check the buyer's DSR, and the check is never silently on another car of the lead's.
// Needs migration 20261222d (loan_check_link_create's p_custom); before it, the old call (the lead's own car) is used.
export function LoanCheckForm({ ctx, onSend }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // CHAT-FLOWS: a card's button can open this form for one car (the buyer's "Semak loan" on a car from stock):
  // ctx.prefill = { car, price } then wins over the buyer's budget and the thread's car.
  const pre = ctx.prefill || {};
  const [label, setLabel] = useState(pre.car || ctx.carLabel || ctx.pinLabel || '');
  const [price, setPrice] = useState(Number(pre.price) > 0 ? String(Math.round(pre.price)) : ctx.buyerOtr ? String(ctx.buyerOtr) : ctx.carPrice ? String(Math.round(ctx.carPrice)) : '');
  const [from, setFrom] = useState(Number(pre.price) > 0 ? 'car' : ctx.buyerOtr ? 'buyer' : ctx.carPrice ? 'car' : null);
  const [picking, setPicking] = useState(false);
  const cars = useSendableCars(ctx.threadId, ctx.listingId);
  // The thread facts can land after the sheet opens: fill only what is still empty.
  useEffect(() => { if (!label && (ctx.carLabel || ctx.pinLabel)) setLabel(ctx.carLabel || ctx.pinLabel); }, [ctx.carLabel, ctx.pinLabel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (price) return;
    if (ctx.buyerOtr) { setPrice(String(ctx.buyerOtr)); setFrom('buyer'); }
    else if (ctx.carPrice) { setPrice(String(Math.round(ctx.carPrice))); setFrom('car'); }
  }, [ctx.buyerOtr, ctx.carPrice]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = Number(price);
  const ready = cleanText(label, 80).length >= 2 && n >= 1000 && n <= 5000000;
  const pickCar = (c) => {
    setLabel(carTitle(c));
    if (Number(c.selling_price) > 0) { setPrice(String(Math.round(Number(c.selling_price)))); setFrom('car'); }
    setPicking(false);
  };

  const make = async () => {
    if (busy || !ready) return;
    setBusy(true); setErr('');
    // CRM: the loan check is made ON the thread's lead, so the buyer's answers and DSR land on that lead (loan_checks,
    // shown in the lead panel). An older thread with no lead gets one linked first (chat_link_lead, 20261222c).
    let leadId = ctx.leadId;
    if (!leadId) {
      const { data: linked, error: linkErr } = await supabase.rpc('chat_link_lead', { p_thread_id: ctx.threadId });
      if (linkErr || !linked) {
        setBusy(false);
        const m = String(linkErr?.message || '');
        setErr(m.includes('buyer_not_written') ? t('chatSend.loanForm.buyerFirst') : m.includes('not_a_buyer') ? t('chatSend.loanForm.notABuyer') : t('chatSend.failed'));
        return;
      }
      leadId = linked;
      ctx.onLeadLinked?.(linked);
    }
    const name = cleanText(label, 80);
    const args = { p_lead_id: leadId, p_car_label: name, p_price: n };
    let { data, error } = await supabase.rpc('loan_check_link_create', { ...args, p_custom: true });
    // Before migration 20261222d there is no p_custom: the old function (the lead's own car, else this name and price).
    if (error && /PGRST202|p_custom/i.test(`${error.code} ${error.message}`)) {
      ({ data, error } = await supabase.rpc('loan_check_link_create', args));
    }
    if (error || !data) {
      setBusy(false);
      const m = String(error?.message || '');
      setErr(m.includes('no_car') ? t('chatSend.loanForm.noPrice') : m.includes('pick_variant') ? t('chatSend.loanForm.pickVariant')
        : m.includes('too_many') ? t('chatSend.loanForm.tooMany') : m.includes('not_allowed') ? t('chatSend.loanForm.notAllowed') : t('chatSend.failed'));
      return;
    }
    const payload = { path: `/semak-loan/${data}`, car: name, price: Math.round(n) };
    const ok = await onSend({ kind: 'loan_check', payload, body: cardSummary('loan_check', payload) });
    setBusy(false);
    if (!ok) setErr(t('chatSend.failed'));
  };

  return (
    <div>
      <Intro text={t('chatSend.loanForm.intro')} />
      <Field label={t('chatSend.loanForm.carName')}>
        <input value={label} onChange={(e) => setLabel(e.target.value.slice(0, 80))} placeholder={t('chatSend.loanForm.carNameHint')} style={fieldStyle} />
      </Field>
      <Field label={t('chatSend.loanForm.otr')}
        hint={from === 'buyer' ? t('chatSend.loanForm.fromBuyer') : from === 'car' ? t('chatSend.loanForm.fromCar') : t('chatSend.loanForm.typeIt')}>
        <input inputMode="numeric" value={price} placeholder="RM" style={fieldStyle}
          onChange={(e) => { setPrice(digits(e.target.value, 7)); setFrom(null); }} />
      </Field>
      {price && (n < 1000 || n > 5000000) && <ErrorLine text={t('chatSend.loanForm.badPrice')} />}
      <button type="button" onClick={() => setPicking((v) => !v)}
        style={{ marginTop: 10, padding: '8px 0', border: 'none', background: 'none', color: C.redDark, fontSize: 13, fontWeight: 600, fontFamily: C.font, cursor: 'pointer', textDecoration: 'underline' }}>
        {t('chatSend.loanForm.useStock')}
      </button>
      {picking && <div style={{ marginTop: 6 }}><CarList cars={cars} picked={null} onPick={pickCar} /></div>}
      <p style={{ margin: '10px 0 0', fontSize: 12, color: C.muted, lineHeight: 1.45 }}>{t('chatSend.loanForm.replace')}</p>
      <ErrorLine text={err} />
      <SendButton busy={busy} disabled={!ready} onClick={make}>{t('chatSend.loanForm.send')}</SendButton>
    </div>
  );
}

// ---- Sebut harga dan ansuran -------------------------------------------------------------------------------------
export function QuoteForm({ ctx, onSend }) {
  const { t } = useTranslation();
  const cars = useSendableCars(ctx.threadId, ctx.listingId);
  const { site } = useMyOffers(ctx.userId);
  const [car, setCar] = useState(null);
  // CHAT-FLOWS: opened from a card's button, ctx.prefill can carry the car (listingId, or the deal's model) and the
  // buyer's counter offer. The seller can take money off the price ("Potongan tambahan"); the server checks it again
  // (create_quote: the net price must stay above zero).
  const pre = ctx.prefill || {};
  const [extra, setExtra] = useState('');
  // DB-FIX 5: a car that is not in stock (the buyer wants an RX-7 and the seller has none listed). The seller types the
  // name and price; create_quote_custom (migration 20261223d) checks the same figures as create_quote.
  const [own, setOwn] = useState(false);
  const [ownLabel, setOwnLabel] = useState('');
  const [ownPrice, setOwnPrice] = useState('');
  const [depPct, setDepPct] = useState(QUOTE_DEFAULT_DEPOSIT);
  const [years, setYears] = useState(QUOTE_DEFAULT_YEARS);
  const group = useMemo(() => initialLiveRate(DEFAULT_EIR, RATE_MAX), []);
  const [rate, setRate] = useState(String(group.eir));
  const basis = group.basis === 'flat' ? 'flat' : 'eir';
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const { allowance, reload: reloadAllowance } = usePlanAllowances(true);

  // The thread's own car is picked for them when there is one.
  useEffect(() => {
    if (car || !cars?.length) return;
    const low = (x) => String(x || '').toLowerCase().trim();
    const wanted = (pre.listingId && cars.find((c) => c.id === pre.listingId))
      // A card names its car by its label ("2026 Hyundai Tucson ..."): the counter offer, the loan check, the want_loan ask.
      || (pre.car && (cars.find((c) => low(carTitle(c)) === low(pre.car)) || cars.find((c) => low(pre.car).startsWith(low(carTitle(c))) || low(carTitle(c)).startsWith(low(pre.car)))))
      || (pre.model && cars.find((c) => low(c.model) === low(pre.model)))
      || (cars[0].id === ctx.listingId ? cars[0] : null);
    if (wanted) setCar(wanted);
    // A card's car that is not in stock (an earlier typed-in quote): open the typed-in car with its name and price.
    else if (pre.car) { setOwn(true); setOwnLabel(pre.car); if (Number(pre.price) > 0) setOwnPrice(String(Math.round(pre.price))); }
  }, [cars]); // eslint-disable-line react-hooks/exhaustive-deps

  const ownName = cleanText(ownLabel, 80);
  const ownOk = own && ownName.length >= 2 && Number(ownPrice) >= 1000 && Number(ownPrice) <= 5000000;
  const picked = own ? ownOk : !!car;
  const price = own ? Number(ownPrice) || 0 : Number(car?.selling_price) || 0;
  const offer = !own && car ? findOffer(site, car.model) : null;
  const dealRebate = Number(offer?.rebate) || 0;
  // A counter offer: start the extra discount at the gap between the price after the deal and the buyer's figure.
  useEffect(() => {
    if (!picked || extra !== '' || !(Number(pre.counter) > 0)) return;
    const gap = Math.max(0, price - dealRebate - Number(pre.counter));
    if (gap > 0) setExtra(String(Math.round(gap)));
  }, [picked, price, dealRebate]); // eslint-disable-line react-hooks/exhaustive-deps
  const rebate = dealRebate + (Number(extra) || 0);
  const deposit = depositFromPct(depPct, Math.max(0, price - rebate));
  const f = quoteFigures({ price, rebate, deposit, years, rate, basis });
  const problem = picked ? quoteProblem(f) : 'pickCar';

  const make = async () => {
    if (busy || problem) return;
    setBusy(true); setErr('');
    const figures = { p_rebate: f.rebate, p_insurance: 0, p_deposit: f.deposit, p_years: f.years, p_rate: f.rate, p_basis: f.basis, p_buyer_label: null };
    const { data, error } = own
      ? await supabase.rpc('create_quote_custom', { p_car_label: ownName, p_price: Math.round(price), ...figures })
      : await supabase.rpc('create_quote', { p_listing_id: car.id, p_variant_id: null, ...figures });
    if (error || !data?.token) {
      setBusy(false);
      const m = String(error?.message || '');
      if (isLiteQuoteLimit(m)) reloadAllowance();
      setErr(own && /PGRST202|create_quote_custom/i.test(`${error?.code} ${m}`) ? t('chatSend.fix.customNotReady')
        : isLiteQuoteLimit(m) ? t('liteTaste.quote.limitError')
        : m.includes('pick_variant') ? t('chatSend.quoteForm.pickVariant') : m.includes('too_many') ? t('chatSend.quoteForm.tooMany')
        : m.includes('not_allowed') ? t('chatSend.quoteForm.notAllowed') : t('chatSend.failed'));
      return;
    }
    // The server priced the car; work the card out on ITS price so the card and the /q page agree.
    const fx = quoteFigures({ price: Number(data.price) || price, rebate: f.rebate, deposit: f.deposit, years: f.years, rate: f.rate, basis: f.basis });
    const payload = {
      path: `/q/${data.token}`, ...(data.id ? { qid: data.id } : null), car: own ? ownName : carTitle(car), price: Math.round(fx.price), rebate: Math.round(fx.rebate),
      // CHAT-FIXES: the card shows the brand deal's rebate and the seller's own discount apart, and which offer it answers.
      deal: Math.round(dealRebate), extra: Math.round(Number(extra) || 0), ...(Number(pre.counter) > 0 ? { counter: Math.round(Number(pre.counter)) } : null),
      deposit: Math.round(fx.deposit), years: fx.years, rate: fx.rate, basis: fx.basis, monthly: Math.round(fx.monthly),
    };
    const ok = await onSend({ kind: 'quote', payload, body: cardSummary('quote', payload) });
    reloadAllowance();
    setBusy(false);
    if (!ok) setErr(t('chatSend.failed'));
  };

  return (
    <div>
      <LiteAllowanceNote allowance={allowance} />
      {own ? (
        <>
          <Field label={t('chatSend.loanForm.carName')}>
            <input value={ownLabel} onChange={(e) => setOwnLabel(e.target.value.slice(0, 80))} placeholder={t('chatSend.loanForm.carNameHint')} style={fieldStyle} />
          </Field>
          <Field label={t('chatSend.fix.ownPrice')}>
            <input inputMode="numeric" value={ownPrice} onChange={(e) => setOwnPrice(digits(e.target.value))} style={fieldStyle} />
          </Field>
        </>
      ) : (
        <Field label={t('chatSend.quoteForm.car')}><CarList cars={cars} picked={car} onPick={setCar} /></Field>
      )}
      <button type="button" onClick={() => setOwn((v) => !v)}
        style={{ marginTop: 8, padding: 0, border: 'none', background: 'none', color: C.redDark, fontSize: 12.5, fontWeight: 600, fontFamily: C.font, cursor: 'pointer' }}>
        {own ? t('chatSend.fix.pickFromStock') : t('chatSend.fix.typeOwnCar')}
      </button>
      {picked && (
        <>
          {Number(pre.counter) > 0 && <p style={{ margin: '10px 0 0', fontSize: 12.5, fontWeight: 600, color: C.ink }}>{t('chatSend.flow.counterSeen', { price: rm(pre.counter) })}</p>}
          {dealRebate > 0 && <p style={{ margin: '10px 0 0', fontSize: 12.5, color: C.redDark }}>{t('chatSend.quoteForm.rebateFromDeal', { amount: rm(dealRebate) })}</p>}
          <Field label={t('chatSend.flow.extraDiscount')} hint={t('chatSend.flow.extraHint')}>
            <input inputMode="numeric" value={extra} onChange={(e) => setExtra(digits(e.target.value))} placeholder="0" style={fieldStyle} />
          </Field>
          <Choices label={t('chatSend.quoteForm.deposit')} value={depPct} onChange={(v) => setDepPct(v ?? QUOTE_DEFAULT_DEPOSIT)}
            options={QUOTE_DEPOSITS.map((p) => [p, `${p}%`])} />
          <Choices label={t('chatSend.quoteForm.years')} value={years} onChange={(v) => setYears(v ?? QUOTE_DEFAULT_YEARS)}
            options={QUOTE_TENURES.map((y) => [y, t('chatSend.quoteCard.yearsValue', { count: y })])} />
          <Field label={t('chatSend.quoteForm.rate', { basis: basis === 'flat' ? 'flat' : 'EIR' })}>
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^0-9.]/g, '').slice(0, 5))} style={fieldStyle} />
          </Field>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 14, paddingTop: 10, borderTop: `1px solid ${C.line}` }}>
            <span style={{ fontSize: 13, color: C.sub }}>{t('chatSend.fix.netPrice')}</span>
            <span style={{ fontSize: 15, fontWeight: 700, color: Number(pre.counter) > 0 && Math.round(price - rebate) === Math.round(Number(pre.counter)) ? C.green : C.ink }}>{rm(Math.max(0, price - rebate))}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 6 }}>
            <span style={{ fontSize: 13, color: C.sub }}>{t('chatSend.quoteCard.monthly')}</span>
            <span style={{ fontSize: 20, fontWeight: 800, color: C.red }}>{f.monthly > 0 ? rm(f.monthly) : '-'}</span>
          </div>
        </>
      )}
      <ErrorLine text={err || (car && problem ? t(`chatSend.quoteForm.problem.${problem}`, t('chatSend.failed')) : '')} />
      <SendButton busy={busy} disabled={!!problem} onClick={make}>{t('chatSend.quoteForm.send')}</SendButton>
    </div>
  );
}

// ---- Tawaran jenama ----------------------------------------------------------------------------------------------
export function BrandDealForm({ ctx, onSend }) {
  const { t } = useTranslation();
  const { site } = useMyOffers(ctx.userId);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const model = String(ctx.subjectModel || '').toLowerCase();
  const promos = useMemo(() => {
    const list = activePromos(site);
    return model ? [...list].sort((a, b) => (b.model.toLowerCase() === model) - (a.model.toLowerCase() === model)) : list;
  }, [site, model]);

  const send = async (p) => {
    if (busy) return;
    setBusy(true); setErr('');
    const payload = {
      model: p.model, ...(p.brand ? { brand: p.brand } : null), ...(Number(p.rebate) > 0 ? { rebate: Number(p.rebate) } : null),
      ...(p.gifts?.length ? { gifts: p.gifts } : null), ...(p.text ? { text: p.text } : null), until: p.until,
    };
    const ok = await onSend({ kind: 'brand_deal', payload, body: cardSummary('brand_deal', payload) });
    setBusy(false);
    if (!ok) setErr(t('chatSend.failed'));
  };

  if (site === null) return <p style={{ fontSize: 13, color: C.sub }}>{t('chatSend.loading')}</p>;
  if (!promos.length) return <Intro text={t('chatSend.dealForm.none')} />;
  return (
    <div>
      <Intro text={t('chatSend.dealForm.intro')} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
        {promos.map((p) => (
          <button key={`${p.brand || ''}${p.model}`} type="button" disabled={busy} onClick={() => send(p)}
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, border: `1.5px solid ${p.model.toLowerCase() === model ? C.red : C.line}`, background: C.white, color: C.ink, textAlign: 'left', fontFamily: C.font, cursor: 'pointer' }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>{[p.brand, p.model].filter(Boolean).join(' ')}</span>
              <span style={{ display: 'block', fontSize: 12, color: C.sub, marginTop: 2 }}>
                {[Number(p.rebate) > 0 ? t('chatSend.dealCard.rebate', { amount: rm(p.rebate) }) : null,
                  ...(p.gifts || []).slice(0, 2).map((g) => giftLabel(g, 'ms')),
                  t('chatSend.dealForm.until', { date: shortDate(p.until) })].filter(Boolean).join(' · ')}
              </span>
            </span>
            <ChevronRight size={16} color={C.muted} />
          </button>
        ))}
      </div>
      <ErrorLine text={err} />
    </div>
  );
}
