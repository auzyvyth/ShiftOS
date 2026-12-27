// BRAND-DEALS-DAILY (owner, 2026-12-19: "lower the friction ... just ask for one, every day"). Was BRAND-DEALS-WIZARD
// (2026-12-15), which walked a Premium new-car advisor through EVERY model card with no offer, every visit: 4 of the 9 who
// saw it kept pressing Later. Now it asks about ONE model a day, no intro, no "8 models left" count:
// - Which model: the salesman's own live model cards with no running offer, most-listed model first (config/dealModelOrder.js).
// - Answers: Save the offer, or "No promo this month" (that model is not asked again until the month ends). Either one ends
//   the day: nothing more until tomorrow (Malaysia date).
// - Later (owner pick, 2026-12-19): once a day. It comes back the next time the app is opened, and that showing has no Later
//   (no X, and the phone's Back does not close it): Save or No promo.
// - "Same offer for all" stays as a small link for the salesman who wants to finish in one go.
// The record is starter_tasks.brand_deals_daily (utils/offerDaily.js): no database change.
// The end date: Drevo Deals needs one (the DB refuses an offer without it), so it is PRE-FILLED with the last day of this
// month (next month when under 7 days remain) and shown as an editable field. Never blank, never > 120 days.
// Saves exactly like OfferSheet: read the LATEST page_site, change only the rows for these models, write via set_my_page_site.
// Look (owner, 2026-12-15): full screen, dark, one idea per screen, a big centred headline, fields in a rounded card of rows,
// ONE big white pill at the bottom, a success tick at the end. Words: `ow.*` (en + ms), the app language only. Malay is standard
// Malay here (no `kat`, `dah`, `tak`), like the loan check pop-up (docs/VOICE.md). Portalled, scroll locked.
// REBATE-CONFIRM (owner 2026-12-21): a rebate above RM10,000 stops at RebateConfirm.jsx before the write, one row per model
// being saved (today's model, or every model on "same offer for all"), against each model's lowest official price
// (variants read with useNewCarInfos while the pop-up is open; rows from utils/rebateCheck.js). Sahkan saves, Ubah goes back.
// REBATE-PER-VARIANT (owner 2026-12-21): this pop-up has one rebate box. When that rebate is above RM10,000 and today's model
// has 2+ priced variants, the confirm step leads with "Tetapkan ikut varian": it opens OfferSheet.jsx for that model in
// per-variant mode, with the gifts, line and last day carried over (`start`), and the sheet's save ends the day here
// (`onSaved`). On "same offer for all" (many models) there is no per-variant answer: the step explains how, and the seller
// picks "Ya, sama untuk semua varian" or Ubah.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Car, Check, ChevronDown, Tag, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { useModalHistory } from '../../hooks/useModalHistory';
import { logNewsStep } from '../news/newsSeen';
import { NEWS_ID } from '../../utils/offerWizardNews';
import { useMyOffers, refreshOffers } from '../../hooks/useMyOffers';
import { cdnImg } from '../../utils/img';
import { GIFTS, giftLabel, OfferIcon } from './offerIcons';
import { defaultOfferUntil as defaultUntil, cleanSite, activePromos, findOffer, isModelCard, myToday, offerProblem, siteErrorText, PROMO_MAX, PROMO_DAYS_MAX, REBATE_MAX, TEXT_MAX } from '../../utils/pageSite';
import { orderForDeals, modelKey } from '../../config/dealModelOrder';
import { DAILY_KEY, answeredToday, cleanDaily, laterUsedToday, monthEnd, saidNoPromo, saveDaily } from '../../utils/offerDaily';
import { premiumDark as P } from '../../theme/tokens';
import { useNewCarInfos } from '../newcar/NewCarListingInfo';
import { bigRebates } from '../../utils/rebateCheck';
import RebateConfirm from './RebateConfirm';
import OfferSheet from './OfferSheet';
import DateField from '../popups/DateField';

const NOT_LIVE = ['sold', 'archived', 'rejected', 'pending_approval', 'private'];
const SEEN = 'xd_offer_wizard_seen'; // sessionStorage: it tries once per visit; the day's rules are in brand_deals_daily

const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const problemKey = (m) => (m.startsWith('Rebate is') ? 'offers.pRebate' : ({
  'Add a rebate, a gift or a line.': 'offers.pNothing',
  'Pick the last day of the promo.': 'offers.pDate',
  'That date has passed.': 'offers.pPast',
  "Don't type a phone number here.": 'offers.pPhone',
})[m] || (m.includes('120 days') ? 'offers.pFar' : null));

const read = () => { try { return sessionStorage.getItem(SEEN) === '1'; } catch { return false; } };
const mark = () => { try { sessionStorage.setItem(SEEN, '1'); } catch { /* it may show again this visit */ } };

// POPUP-ORDER + NEWS-FUNNEL (owner, 2026-12-16): the parent hears when the pop-up is open (onOpenChange) and when it
// wants to open on this visit but has not yet (onPendingChange), so the Dashboard pop-ups queue: loan check, then this,
// then the rest. Each step a seller reaches is stamped on starter_tasks.news_log.brand_deals for Console > Pop-ups
// (stages: utils/newsFunnel.js). Stamps and counts only.
export default function OfferWizard({ userId, listings, blocked, onOpenChange, onPendingChange }) {
  const { t, i18n } = useTranslation();
  const lang = String(i18n.language || 'ms').startsWith('en') ? 'en' : 'ms';
  const { site } = useMyOffers(userId);
  const today = myToday();
  const [open, setOpen] = useState(false);
  const [queue, setQueue] = useState([]);   // today's model first, then the rest (for "same offer for all"); frozen when it opens
  const [canLater, setCanLater] = useState(true); // frozen when it opens
  const [done, setDone] = useState(false);  // the success screen
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(0);
  const [confirm, setConfirm] = useState(null); // REBATE-CONFIRM: { cars, rows } while the "Semak semula" step is open
  const [sheet, setSheet] = useState(null);     // REBATE-PER-VARIANT: the model open in OfferSheet, per variant
  // "Scroll for more": true while the pop-up has content below the fold (a phone shows only the top of the model screen).
  const boxRef = useRef(null);
  const [more, setMore] = useState(false);
  const measure = () => { const el = boxRef.current; if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 28); };

  // The day's record (utils/offerDaily.js). null until it has loaded; an error counts as an empty record.
  const [daily, setDaily] = useState(null);
  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    supabase.from('profiles').select('starter_tasks').eq('id', userId).maybeSingle()
      .then(({ data, error }) => { if (alive) setDaily(cleanDaily(error ? null : data?.starter_tasks?.[DAILY_KEY])); },
        () => { if (alive) setDaily(cleanDaily(null)); });
    return () => { alive = false; };
  }, [userId]);

  // The salesman's live model cards with no running offer and no "no promo this month", most-listed model first,
  // capped to the room left on the page (PROMO_MAX offers).
  const missing = useMemo(() => {
    if (!site || !daily) return [];
    const cards = (listings || []).filter((c) => isModelCard(c) && c.model && !NOT_LIVE.includes(c.status));
    const room = Math.max(0, PROMO_MAX - activePromos(site, today).length);
    const all = orderForDeals(cards.filter((c) => !findOffer(site, c.model, today) && !saidNoPromo(daily, c.model, today)));
    return all.slice(0, room);
  }, [site, daily, listings, today]);
  const log = (step, opts) => logNewsStep(userId, NEWS_ID, step, opts);
  // REBATE-CONFIRM: the queued models' priced variants (cheapest first), read only while the pop-up is open.
  const infos = useNewCarInfos(open ? queue.map((c) => c.id).filter(Boolean) : []);
  const doneToday = answeredToday(daily, today);
  // Pending: it wants to open on this visit and has not yet. Counted before the offers and the record load too
  // (the list is empty until then), so the lesser pop-ups never slip in first.
  const [triedThisVisit, setTried] = useState(read);
  const hasCards = useMemo(() => (listings || []).some((c) => isModelCard(c) && c.model && !NOT_LIVE.includes(c.status)), [listings]);
  // Offers or a record that never load (offline) stop holding the others back after 10s.
  const ready = !!site && !!daily;
  const [slow, setSlow] = useState(false);
  useEffect(() => { if (ready) return undefined; const id = setTimeout(() => setSlow(true), 10000); return () => clearTimeout(id); }, [ready]);
  const pending = !open && !triedThisVisit && (ready ? missing.length > 0 && !doneToday : hasCards && !slow);
  useEffect(() => { onPendingChange?.(pending); }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onOpenChange?.(open); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { onPendingChange?.(false); onOpenChange?.(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shouldShow = ready && missing.length > 0 && !doneToday && !blocked;
  useEffect(() => {
    if (!shouldShow || open || read()) return undefined;
    const id = setTimeout(() => {
      mark(); setTried(true);
      log('shown');
      setQueue(missing); setCanLater(!laterUsedToday(daily, today)); setDone(false); setSaved(0); setErr('');
      setForm({ rebate: '', gifts: [], text: '', until: defaultUntil(today) });
      setOpen(true);
    }, 2500); // after the screen has settled
    return () => clearTimeout(id);
  }, [shouldShow, open, missing, today]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const id = setTimeout(measure, 60); // after the screen has painted
    window.addEventListener('resize', measure);
    return () => { clearTimeout(id); window.removeEventListener('resize', measure); };
  }, [open, done, err, form?.gifts?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => setOpen(false);
  const remember = (patch) => setDaily((d) => saveDaily(userId, d, patch, today));
  // Later: once a day. The X and the phone's Back are Later; on the showing after it there is neither.
  const later = () => {
    if (done) { close(); return; }
    if (!canLater) return;
    log('later', { count: true });
    remember({ later: today });
    close();
  };
  useModalHistory(open && (canLater || done), later);
  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  // The success moment closes itself.
  useEffect(() => {
    if (!open || !done) return undefined;
    const id = setTimeout(() => { toast.success(t('offers.saved')); setOpen(false); }, 2600);
    return () => clearTimeout(id);
  }, [open, done]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setErr(''); };
  const toggle = (k) => set({ gifts: form.gifts.includes(k) ? form.gifts.filter((g) => g !== k) : [...form.gifts, k] });

  // Writes the typed offer for `cars` in ONE save. Returns true on success. `checked` = Sahkan was pressed on the
  // REBATE-CONFIRM step; without it a rebate above RM10,000 opens that step and nothing is written yet.
  const saveFor = async (cars, checked = false) => {
    const p = offerProblem({ ...form }, today);
    if (p) { const k = problemKey(p); setErr(k ? t(k, { max: REBATE_MAX.toLocaleString('en-MY'), days: PROMO_DAYS_MAX }) : p); return false; }
    if (!checked) {
      const rows = cars.flatMap((c) => bigRebates({ rebate: form.rebate }, (infos[c.id]?.variants || []).filter((v) => v?.price != null))
        .map((b) => ({ ...b, name: [c.brand, c.model].filter(Boolean).join(' ') })));
      if (rows.length) { setConfirm({ cars, rows }); return false; }
    }
    setBusy(true); setErr('');
    try {
      const { data, error } = await supabase.from('profiles').select('page_site').eq('id', userId).maybeSingle();
      if (error) throw error;
      const latest = cleanSite(data?.page_site);
      const keys = new Set(cars.map((c) => modelKey(c.model)));
      let rest = latest.promos.filter((x) => !keys.has(x.model.toLowerCase()));
      // Over the limit: only an ENDED offer is dropped to make room (it does nothing any more); a running one never is.
      if (rest.length + cars.length > PROMO_MAX) rest = rest.filter((x) => x.until >= today);
      if (rest.length + cars.length > PROMO_MAX) { setErr(t('offers.tooMany')); return false; }
      const rows = cars.map((c) => ({
        model: c.model, ...(c.brand ? { brand: c.brand } : {}), text: form.text, until: form.until,
        rebate: form.rebate === '' ? undefined : Number(form.rebate), gifts: form.gifts,
      }));
      const { error: e2 } = await supabase.rpc('set_my_page_site', { p_site: cleanSite({ ...latest, promos: [...rest, ...rows] }) });
      if (e2) throw e2;
      refreshOffers();
      setSaved(cars.length);
      remember({ day: today });
      log('posted');
      log('saves', { count: true });
      if (cars.length >= queue.length) log('finished');
      return true;
    } catch (e) {
      setErr(siteErrorText(e));
      return false;
    } finally { setBusy(false); }
  };

  const onSave = async () => { if (await saveFor([queue[0]])) setDone(true); };
  const onSameForAll = async () => { if (await saveFor(queue)) setDone(true); };
  // "No promo this month": a real answer. This model waits until the month ends, and the day is done.
  const onNoPromo = () => {
    if (busy || !queue[0]) return;
    remember({ day: today, none: { [modelKey(queue[0].model)]: monthEnd(today) } });
    log('no_promo', { count: true });
    if (queue.length === 1) log('finished');
    toast(t('ow.noPromoToast'));
    close();
  };

  // REBATE-PER-VARIANT: only for ONE model (today's); the sheet carries what was typed here.
  const onPerVariant = confirm?.cars?.length === 1 ? () => { setSheet(confirm.cars[0]); setConfirm(null); } : undefined;
  const onSheetSaved = () => {
    setSaved(1);
    remember({ day: today });
    log('posted');
    log('saves', { count: true });
    if (queue.length <= 1) log('finished');
    close(); // the sheet already said "saved"; no second success screen
  };

  const onConfirmBig = async () => { const cars = confirm?.cars || []; const ok = await saveFor(cars, true); setConfirm(null); if (ok) setDone(true); };

  if (!open) return null;
  const car = !done ? queue[0] || null : null;
  const left = queue.length; // models still without an offer, today's included
  const photo = car && Array.isArray(car.images) ? car.images.find(Boolean) : null;
  const carName = car ? [car.brand, car.model].filter(Boolean).join(' ') : '';

  const WHITE = '#ffffff';
  const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 54, padding: '0 16px' };
  const rowLab = { margin: 0, fontSize: 14, fontWeight: 600, color: P.text };
  const bare = { minHeight: 40, minWidth: 0, border: 'none', background: 'transparent', color: P.text, fontSize: 15, fontWeight: 600, fontFamily: 'inherit', outline: 'none', textAlign: 'right' };
  const pill = { width: '100%', minHeight: 54, borderRadius: P.radius.pill, border: 'none', background: WHITE, color: 'var(--sp-canvas,#0b0c0f)', fontSize: 16, fontWeight: 700, cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit' };
  const pillOut = { ...pill, minHeight: 50, background: 'transparent', color: WHITE, fontWeight: 600, fontSize: 15, boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.32)' };
  const roundBtn = { width: 40, height: 40, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.09)', color: P.text, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 };
  const h1 = { margin: '0 0 8px', fontSize: 'clamp(24px, 7vw, 30px)', lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em', textAlign: 'center', overflowWrap: 'anywhere' };
  const sub = { margin: '0 auto', maxWidth: 340, fontSize: 15, lineHeight: 1.5, color: P.textSec, textAlign: 'center' };
  const link = { margin: '8px auto 0', minHeight: 40, padding: '0 14px', border: 'none', background: 'transparent', color: P.textSec, fontSize: 13.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('ow.kicker')}
      style={{ position: 'fixed', inset: 0, zIndex: 9998, display: 'flex', flexDirection: 'column', color: P.text, fontFamily: 'var(--xd-font-body)',
        // a small hint of Drevo red from the top, into the near-black canvas
        background: `radial-gradient(ellipse 100% 42% at 50% 0%, rgba(220,38,38,0.26) 0%, rgba(220,38,38,0) 72%), ${P.canvas}` }}>
      <style>{`
        @keyframes owIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        @keyframes owPop { 0% { opacity: 0; transform: scale(.6); } 70% { opacity: 1; transform: scale(1.06); } 100% { opacity: 1; transform: scale(1); } }
        @keyframes owBounce { 0%,100% { transform: translate(-50%, 0); } 50% { transform: translate(-50%, 4px); } }
        .ow-in { animation: owIn .38s cubic-bezier(.22,1,.36,1) both; }
        .ow-pop { animation: owPop .55s cubic-bezier(.22,1,.36,1) both; }
        .ow-hint { animation: owBounce 1.2s ease-in-out infinite; }
        .ow-body > * { flex-shrink: 0; }
        @media (prefers-reduced-motion: reduce) { .ow-in, .ow-pop, .ow-hint { animation: none; } }
      `}</style>
      <div style={{ width: '100%', maxWidth: 480, margin: '0 auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 40, padding: 'max(14px, env(safe-area-inset-top)) 18px 6px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 12px', borderRadius: 999, background: 'rgba(255,255,255,0.08)', color: P.textSec, fontSize: 12.5, fontWeight: 700 }}>
            <Tag size={13} color={P.accentText} />{t('ow.kicker')}
          </span>
          <span style={{ flex: 1 }} />
          {(canLater || done) && (
            <button type="button" onClick={later} aria-label={done ? t('offers.close') : t('ow.later')} style={roundBtn}><X size={17} /></button>
          )}
        </div>

        <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div ref={boxRef} onScroll={measure} key={done ? 'done' : 'ask'} className="ow-in ow-body" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 20px 18px', display: 'flex', flexDirection: 'column' }}>
            {car && (
              <>
                <h2 style={h1}>{carName}</h2>
                <p style={sub}>{t('ow.dailySub')}</p>
                <div className="keep-alpha ow-pop" style={{ width: 168, height: 104, margin: '14px auto 16px', flexShrink: 0, borderRadius: 18, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'radial-gradient(ellipse 46% 16% at 50% 83%, rgba(220,38,38,0.2), rgba(0,0,0,0) 72%), radial-gradient(ellipse 72% 58% at 50% 40%, var(--sp-hover,#2a2d33) 0%, #17191d 55%, var(--sp-canvas,#0c0d10) 100%)' }}>
                  {photo
                    ? <img src={cdnImg(photo, 400, 70)} alt={carName} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', background: 'transparent' }} />
                    : <Car size={44} strokeWidth={1.4} color="rgba(255,255,255,0.5)" />}
                </div>
                <div style={{ borderRadius: P.radius.card, background: P.card, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                  <label style={row}>
                    <span style={rowLab}>{t('offers.rebateLabel')}</span>
                    <input inputMode="numeric" aria-label={t('offers.rebateLabel')} placeholder={t('offers.rebatePh')} value={form.rebate} onChange={(e) => set({ rebate: e.target.value.replace(/\D/g, '').slice(0, 6) })} style={{ ...bare, width: 130 }} />
                  </label>
                  <div style={{ height: 1, background: P.line }} />
                  <div style={{ padding: '14px 16px' }}>
                    <p style={{ ...rowLab, marginBottom: 10 }}>{t('offers.giftsLabel')}</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                      {GIFTS.map((g) => {
                        const on = form.gifts.includes(g.key);
                        return (
                          <button key={g.key} type="button" aria-pressed={on} onClick={() => toggle(g.key)}
                            style={{ minHeight: 38, padding: '0 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600, background: on ? WHITE : P.raised, color: on ? 'var(--sp-canvas,#0b0c0f)' : P.textSec }}>
                            {giftLabel(g.key, lang)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ height: 1, background: P.line }} />
                  <label style={{ ...row, justifyContent: 'flex-start' }}>
                    <OfferIcon name="other" size={18} />
                    <input aria-label={t('offers.otherLabel')} placeholder={t('offers.otherPh')} maxLength={TEXT_MAX} value={form.text} onChange={(e) => set({ text: e.target.value })} style={{ ...bare, flex: 1, textAlign: 'left', fontWeight: 500 }} />
                  </label>
                  <div style={{ height: 1, background: P.line }} />
                  <label style={row}>
                    <span style={rowLab}>{t('ow.untilLabel')} <span style={{ color: P.accentText }}>*</span></span>
                    <DateField type="date" required aria-required="true" aria-label={t('offers.untilLabel')} min={today} max={addDays(today, PROMO_DAYS_MAX)} value={form.until} onChange={(e) => set({ until: e.target.value })} style={{ ...bare, colorScheme: 'dark', flexShrink: 0 }} />
                  </label>
                </div>
                <p style={{ margin: '10px 4px 0', textAlign: 'center', fontSize: 12, color: P.textMuted }}>{t('ow.untilHint')}</p>
                {left > 1 && (
                  <button type="button" onClick={onSameForAll} disabled={busy} style={link}>{t('ow.sameAll', { count: left })}</button>
                )}
                {!canLater && <p style={{ margin: '6px 4px 0', textAlign: 'center', fontSize: 12, color: P.textMuted }}>{t('ow.oneToday')}</p>}
              </>
            )}

            {done && (
              <div style={{ margin: 'auto 0', textAlign: 'center' }}>
                <span className="ow-pop" aria-hidden="true" style={{ width: 120, height: 120, margin: '0 auto 26px', borderRadius: '50%', background: P.accent, color: WHITE, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 22px 50px -12px rgba(220,38,38,0.65)' }}><Check size={60} strokeWidth={3} /></span>
                <h2 style={h1}>{t('ow.doneTitle')}</h2>
                <p style={sub}>{saved > 1 ? t('ow.doneBody', { count: saved }) : t('ow.doneDaily')}</p>
              </div>
            )}
          </div>
          {more && car && (
            <button type="button" className="ow-hint" onClick={() => boxRef.current?.scrollBy({ top: 260, behavior: 'smooth' })}
              style={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)', display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 30, padding: '0 14px', borderRadius: 999, border: 'none', background: P.accent, color: P.onAccent, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 6px 18px rgba(0,0,0,0.5)' }}>
              {t('ow.scrollMore')} <ChevronDown size={14} />
            </button>
          )}
        </div>

        <div style={{ display: 'grid', gap: 8, padding: '10px 20px max(18px, env(safe-area-inset-bottom))' }}>
          {car && <p role="status" style={{ margin: 0, minHeight: 18, textAlign: 'center', fontSize: 13, fontWeight: 600, color: P.accentText }}>{err}</p>}
          {car && (
            <>
              <button type="button" onClick={onSave} disabled={busy} style={pill}>{busy ? t('offers.saving') : t('ow.save')}</button>
              <button type="button" onClick={onNoPromo} disabled={busy} style={pillOut}>{t('ow.noPromo')}</button>
            </>
          )}
          {done && <button type="button" onClick={() => { toast.success(t('offers.saved')); close(); }} style={pill}>{t('ow.close')}</button>}
        </div>
      </div>
      {confirm && <RebateConfirm rows={confirm.rows} busy={busy} onEdit={() => setConfirm(null)} onConfirm={onConfirmBig} onPerVariant={onPerVariant} />}
      {sheet && <OfferSheet car={sheet} userId={userId} onClose={() => setSheet(null)} onSaved={onSheetSaved}
        start={{ gifts: form?.gifts, text: form?.text, until: form?.until }} />}
    </div>,
    document.body,
  );
}
