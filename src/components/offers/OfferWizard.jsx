// BRAND-DEALS-WIZARD (owner 2026-12-15). Replaces the one-shot OfferNudge: a Premium new-car advisor with live model cards
// and no offer on some of them is walked through them one screen per model, and it COMES BACK every time the app is opened
// until every model (up to the 12 offers a page can hold) has one. "Later" only closes it for this visit.
// Shape: intro (why) -> one screen per model (its catalog photo, rebate, gifts, one line, last day) -> done.
// "Same offer for all" applies the typed offer to every model still without one, in ONE save.
// The end date: Drevo Deals needs one (the DB refuses an offer without it), so the wizard PRE-FILLS the last day of this
// month (next month when under 7 days remain) and shows it as an editable field. It is never left blank and never > 120 days.
// Saves exactly like OfferSheet: read the LATEST page_site, change only the rows for these models, write via set_my_page_site.
// Look (owner, 2026-12-15): an app-onboarding flow. Full screen, dark, one idea per screen: dashes + round back arrow on top, a big
// centred headline, an illustration, fields in a rounded card of rows, ONE big white pill at the bottom, a success tick at the end.
// Words: `ow.*` (en + ms); the screen follows the app language only, never both at once. Portalled, scroll locked, Back closes.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Car, Check, ChevronDown, Tag, X } from 'lucide-react';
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
import { premiumDark as P } from '../../theme/tokens';

const NOT_LIVE = ['sold', 'archived', 'rejected', 'pending_approval', 'private'];
const SEEN = 'xd_offer_wizard_seen'; // sessionStorage: "Later" holds until the next visit, never longer

const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const problemKey = (m) => (m.startsWith('Rebate is') ? 'offers.pRebate' : ({
  'Add a rebate, a gift or a line.': 'offers.pNothing',
  'Pick the last day of the promo.': 'offers.pDate',
  'That date has passed.': 'offers.pPast',
  "Don't type a phone number here.": 'offers.pPhone',
})[m] || (m.includes('120 days') ? 'offers.pFar' : null));

const read = () => { try { return sessionStorage.getItem(SEEN) === '1'; } catch { return false; } };
const mark = () => { try { sessionStorage.setItem(SEEN, '1'); } catch { /* it may show again this visit */ } };

// POPUP-ORDER + NEWS-FUNNEL (owner, 2026-12-16): the parent hears when the wizard is open (onOpenChange) and when it
// wants to open on this visit but has not yet (onPendingChange), so the Dashboard pop-ups queue: loan check, then this,
// then the rest. Each step a seller reaches is stamped on starter_tasks.news_log.brand_deals for Console > Pop-ups
// (stages: utils/newsFunnel.js). Stamps and counts only.
export default function OfferWizard({ userId, listings, blocked, onOpenChange, onPendingChange }) {
  const { t, i18n } = useTranslation();
  const lang = String(i18n.language || 'ms').startsWith('en') ? 'en' : 'ms';
  const { site } = useMyOffers(userId);
  const today = myToday();
  const [open, setOpen] = useState(false);
  const [queue, setQueue] = useState([]);   // the cars this run walks through (frozen when it opens)
  const [i, setI] = useState(-1);            // -1 intro, 0.. a model, queue.length = done
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(0);
  // "Scroll for more": true while the pop-up has content below the fold (a phone shows only the top of the model screen).
  const boxRef = useRef(null);
  const [more, setMore] = useState(false);
  const measure = () => { const el = boxRef.current; if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 28); };

  // Live model cards that still have no running offer, capped to the room left on the page (PROMO_MAX offers).
  const missing = useMemo(() => {
    if (!site) return { list: [], held: 0 };
    const cards = (listings || []).filter((c) => isModelCard(c) && c.model && !NOT_LIVE.includes(c.status));
    const room = Math.max(0, PROMO_MAX - activePromos(site, today).length);
    const all = cards.filter((c) => !findOffer(site, c.model, today));
    return { list: all.slice(0, room), held: Math.max(0, all.length - room) };
  }, [site, listings, today]);
    const held = missing.held || 0;
  const log = (step, opts) => logNewsStep(userId, NEWS_ID, step, opts);
  // Pending: there are model cards and it has not opened on this visit. Counted before the offers load too
  // (the list is empty until then), so the lesser pop-ups never slip in first.
  const [triedThisVisit, setTried] = useState(read);
  const hasCards = useMemo(() => (listings || []).some((c) => isModelCard(c) && c.model && !NOT_LIVE.includes(c.status)), [listings]);
    // Offers that never load (offline) stop holding the others back after 10s.
  const [siteSlow, setSiteSlow] = useState(false);
  useEffect(() => { if (site) return undefined; const id = setTimeout(() => setSiteSlow(true), 10000); return () => clearTimeout(id); }, [site]);
  const pending = !open && !triedThisVisit && (site ? missing.list.length > 0 : hasCards && !siteSlow);
  useEffect(() => { onPendingChange?.(pending); }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onOpenChange?.(open); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { onPendingChange?.(false); onOpenChange?.(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shouldShow = missing.list.length > 0 && !blocked;
  useEffect(() => {
    if (!shouldShow || open || read()) return undefined;
    const id = setTimeout(() => {
            mark(); setTried(true);
      log('shown');
      setQueue(missing.list); setI(-1); setSaved(0); setErr('');
      setForm({ rebate: '', gifts: [], text: '', until: defaultUntil(today) });
      setOpen(true);
    }, 2500); // after the screen has settled
    return () => clearTimeout(id);
  }, [shouldShow, open, missing, today]);

  useEffect(() => {
    if (!open) return undefined;
    const id = setTimeout(measure, 60); // after the step has painted
    window.addEventListener('resize', measure);
    return () => { clearTimeout(id); window.removeEventListener('resize', measure); };
  }, [open, i, err, form?.gifts?.length]); // eslint-disable-line react-hooks/exhaustive-deps

    const close = () => setOpen(false);
  // Closed with X or Back before the end: "Later" on the first screen, "skipped" once they had started.
  const dismiss = () => {
    if (i === -1) log('later', { count: true });
    else if (i < queue.length) log('skipped', { value: 'model' });
    close();
  };
  useModalHistory(open, dismiss);
  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  // The success moment closes itself (only when something was saved; a run of skips keeps its button).
    useEffect(() => {
    if (!open || saved === 0 || i < queue.length || queue.length === 0) return undefined;
    log('finished');
    const id = setTimeout(() => { toast.success(t('offers.saved')); setOpen(false); }, 2600);
    return () => clearTimeout(id);
  }, [open, saved, i, queue.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setErr(''); };
  const toggle = (k) => set({ gifts: form.gifts.includes(k) ? form.gifts.filter((g) => g !== k) : [...form.gifts, k] });
  const fresh = () => setForm((f) => ({ rebate: '', gifts: [], text: '', until: f?.until || defaultUntil(today) }));

  // Writes the typed offer for `cars` in ONE save. Returns true on success.
  const saveFor = async (cars) => {
    const p = offerProblem({ ...form }, today);
    if (p) { const k = problemKey(p); setErr(k ? t(k, { max: REBATE_MAX.toLocaleString('en-MY'), days: PROMO_DAYS_MAX }) : p); return false; }
    setBusy(true); setErr('');
    try {
      const { data, error } = await supabase.from('profiles').select('page_site').eq('id', userId).maybeSingle();
      if (error) throw error;
      const latest = cleanSite(data?.page_site);
      const keys = new Set(cars.map((c) => String(c.model).trim().toLowerCase()));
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
      setSaved((n) => n + cars.length);
      log('posted');
      log('saves', { count: true });
      return true;
    } catch (e) {
      setErr(siteErrorText(e));
      return false;
    } finally { setBusy(false); }
  };

  const next = () => { fresh(); setI((x) => x + 1); };
  const onSaveNext = async () => { if (await saveFor([queue[i]])) next(); };
  const onSameForAll = async () => {
    const rest = queue.slice(i);
    if (await saveFor(rest)) { fresh(); setI(queue.length); }
  };
  const onSkip = () => { setErr(''); fresh(); setI((x) => x + 1); };

  const onBack = () => { setErr(''); setI((x) => Math.max(-1, x - 1)); };

  if (!open) return null;
  const car = i >= 0 && i < queue.length ? queue[i] : null;
  const isDone = i >= queue.length && queue.length > 0;
  const remaining = queue.length - i;
  const photo = car && Array.isArray(car.images) ? car.images.find(Boolean) : null;
  const dashes = queue.length + 1; // the intro + one per model
  const cur = isDone ? dashes : i + 1;

  const WHITE = '#ffffff';
  const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 54, padding: '0 16px' };
  const rowLab = { margin: 0, fontSize: 14, fontWeight: 600, color: P.text };
  const bare = { minHeight: 40, minWidth: 0, border: 'none', background: 'transparent', color: P.text, fontSize: 15, fontWeight: 600, fontFamily: 'inherit', outline: 'none', textAlign: 'right' };
  const pill = { width: '100%', minHeight: 54, borderRadius: P.radius.pill, border: 'none', background: WHITE, color: '#0b0c0f', fontSize: 16, fontWeight: 700, cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit' };
  const pillOut = { ...pill, minHeight: 50, background: 'transparent', color: WHITE, fontWeight: 600, fontSize: 15, boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.32)' };
  const roundBtn = { width: 40, height: 40, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.09)', color: P.text, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 };
  const h1 = { margin: '0 0 8px', fontSize: 'clamp(24px, 7vw, 30px)', lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em', textAlign: 'center', overflowWrap: 'anywhere' };
  const sub = { margin: '0 auto', maxWidth: 340, fontSize: 15, lineHeight: 1.5, color: P.textSec, textAlign: 'center' };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('ow.introTitle')}
      style={{ position: 'fixed', inset: 0, zIndex: 9998, display: 'flex', flexDirection: 'column', color: P.text, fontFamily: 'var(--xd-font-body)',
        // a small hint of Drevo red from the top, into the near-black canvas
        background: `radial-gradient(ellipse 100% 42% at 50% 0%, rgba(220,38,38,0.26) 0%, rgba(220,38,38,0) 72%), ${P.canvas}` }}>
      <style>{`
        @keyframes owIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        @keyframes owPop { 0% { opacity: 0; transform: scale(.6); } 70% { opacity: 1; transform: scale(1.06); } 100% { opacity: 1; transform: scale(1); } }
        @keyframes owBounce { 0%,100% { transform: translate(-50%, 0); } 50% { transform: translate(-50%, 4px); } }
        .ow-in { animation: owIn .38s cubic-bezier(.22,1,.36,1) both; }
        .ow-pop { animation: owPop .55s cubic-bezier(.22,1,.36,1) both; }
        .ow-pop2 { animation: owPop .5s .35s cubic-bezier(.22,1,.36,1) both; }
        .ow-hint { animation: owBounce 1.2s ease-in-out infinite; }
        .ow-body > * { flex-shrink: 0; }
        .ow-dash { transition: background .3s; }
        @media (prefers-reduced-motion: reduce) { .ow-in, .ow-pop, .ow-pop2, .ow-hint { animation: none; } }
      `}</style>
      <div style={{ width: '100%', maxWidth: 480, margin: '0 auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 'max(14px, env(safe-area-inset-top)) 18px 6px' }}>
          {car || (i >= 0 && !isDone)
            ? <button type="button" onClick={onBack} aria-label={t('ow.back')} style={roundBtn}><ArrowLeft size={18} /></button>
            : <span style={{ width: 40, flexShrink: 0 }} />}
          <div style={{ flex: 1, display: 'flex', gap: 5 }} aria-hidden="true">
            {Array.from({ length: dashes }, (_, k) => (
              <span key={k} className="ow-dash" style={{ flex: 1, height: 4, borderRadius: 2, background: k < cur ? WHITE : 'rgba(255,255,255,0.18)' }} />
            ))}
          </div>
          <button type="button" onClick={dismiss} aria-label={t('offers.close')} style={roundBtn}><X size={17} /></button>
        </div>

        <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div ref={boxRef} onScroll={measure} key={i} className="ow-in ow-body" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 20px 18px', display: 'flex', flexDirection: 'column' }}>
            {i === -1 && (
              <div style={{ margin: 'auto 0', display: 'grid', gap: 22 }}>
                <div aria-hidden="true" style={{ position: 'relative', width: 224, margin: '0 auto' }}>
                  <div className="ow-pop" style={{ borderRadius: 22, background: P.card, boxShadow: '0 24px 50px -20px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.07)', overflow: 'hidden' }}>
                    <div style={{ height: 112, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.55)', background: 'radial-gradient(ellipse 70% 60% at 50% 45%, #2a2d33 0%, #15171b 70%)' }}><Car size={64} strokeWidth={1.4} /></div>
                    <div style={{ padding: '12px 14px 14px', display: 'grid', gap: 7 }}>
                      <span style={{ height: 9, width: '62%', borderRadius: 5, background: 'rgba(255,255,255,0.22)' }} />
                      <span style={{ height: 9, width: '38%', borderRadius: 5, background: 'rgba(255,255,255,0.1)' }} />
                    </div>
                  </div>
                  <span className="ow-pop2" style={{ position: 'absolute', top: -12, right: -14, display: 'inline-flex', alignItems: 'center', gap: 5, height: 34, padding: '0 14px', borderRadius: 999, background: P.accent, color: P.onAccent, fontSize: 14, fontWeight: 800, boxShadow: '0 10px 24px -6px rgba(220,38,38,0.7)' }}><Tag size={15} />{t('ow.dealBadge')}</span>
                </div>
                <div>
                  <h2 style={h1}>{t('ow.introTitle')}</h2>
                  <p style={sub}>{t('ow.introL1')}</p>
                  <p style={{ ...sub, marginTop: 4, color: P.textMuted }}>{t('ow.introL2')}</p>
                  <p style={{ ...sub, marginTop: 14, fontSize: 13.5, color: P.textMuted }}>{t('ow.introCount', { count: queue.length })}</p>
                  {held > 0 && <p style={{ ...sub, marginTop: 4, fontSize: 12.5, color: P.textMuted }}>{t('ow.held', { count: held, max: PROMO_MAX })}</p>}
                </div>
              </div>
            )}

            {car && (
              <>
                <h2 style={h1}>{[car.brand, car.model].filter(Boolean).join(' ')}</h2>
                <p style={sub}>{t('ow.stepSub')}</p>
                <div className="keep-alpha ow-pop" style={{ width: 168, height: 104, margin: '14px auto 16px', flexShrink: 0, borderRadius: 18, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'radial-gradient(ellipse 46% 16% at 50% 83%, rgba(220,38,38,0.2), rgba(0,0,0,0) 72%), radial-gradient(ellipse 72% 58% at 50% 40%, #2a2d33 0%, #17191d 55%, #0c0d10 100%)' }}>
                  {photo
                    ? <img src={cdnImg(photo, 400, 70)} alt={[car.brand, car.model].filter(Boolean).join(' ')} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', background: 'transparent' }} />
                    : <Car size={44} strokeWidth={1.4} color="rgba(255,255,255,0.5)" />}
                </div>
                <div style={{ borderRadius: P.radius.card, background: P.card, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                  <label style={row}>
                    <span style={rowLab}>{t('ow.untilLabel')} <span style={{ color: P.accentText }}>*</span></span>
                    <input type="date" required aria-required="true" aria-label={t('offers.untilLabel')} min={today} max={addDays(today, PROMO_DAYS_MAX)} value={form.until} onChange={(e) => set({ until: e.target.value })} style={{ ...bare, colorScheme: 'dark', flexShrink: 0 }} />
                  </label>
                  <div style={{ height: 1, background: P.line }} />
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
                            style={{ minHeight: 38, padding: '0 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600, background: on ? WHITE : P.raised, color: on ? '#0b0c0f' : P.textSec }}>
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
                </div>
                <p style={{ margin: '10px 4px 0', textAlign: 'center', fontSize: 12, color: P.textMuted }}>{t('ow.untilHint')}</p>
                <button type="button" onClick={onSkip} disabled={busy} style={{ margin: '6px auto 0', minHeight: 40, padding: '0 14px', border: 'none', background: 'transparent', color: P.textMuted, fontSize: 13.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>{t('ow.skip')}</button>
                <p style={{ margin: '2px 4px 0', textAlign: 'center', fontSize: 11.5, color: P.textMuted }}>{t('offers.fine')}</p>
              </>
            )}

            {isDone && (
              <div style={{ margin: 'auto 0', textAlign: 'center' }}>
                {saved > 0 && (
                  <span className="ow-pop" aria-hidden="true" style={{ width: 120, height: 120, margin: '0 auto 26px', borderRadius: '50%', background: P.accent, color: WHITE, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 22px 50px -12px rgba(220,38,38,0.65)' }}><Check size={60} strokeWidth={3} /></span>
                )}
                <h2 style={h1}>{saved > 0 ? t('ow.doneTitle') : t('ow.pendingTitle')}</h2>
                <p style={sub}>{saved > 0 ? t('ow.doneBody', { count: saved }) : t('ow.pendingBody')}</p>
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

        <div style={{ display: 'grid', gap: 10, padding: '10px 20px max(18px, env(safe-area-inset-bottom))' }}>
          {car && <p role="status" style={{ margin: 0, minHeight: 18, textAlign: 'center', fontSize: 13, fontWeight: 600, color: P.accentText }}>{err}</p>}
          {i === -1 && <button type="button" onClick={() => { log('started'); setI(0); }} style={pill}>{t('ow.start')}</button>}
          {car && (
            <>
              <button type="button" onClick={onSaveNext} disabled={busy} style={pill}>{busy ? t('offers.saving') : (remaining > 1 ? t('ow.saveNext') : t('ow.saveDone'))}</button>
              {i === 0 && remaining > 1 && <button type="button" onClick={onSameForAll} disabled={busy} style={pillOut}>{t('ow.sameAll', { count: remaining })}</button>}
            </>
          )}
          {isDone && <button type="button" onClick={() => { if (saved > 0) toast.success(t('offers.saved')); close(); }} style={pill}>{t('ow.close')}</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
