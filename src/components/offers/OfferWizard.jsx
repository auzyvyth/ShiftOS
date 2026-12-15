// BRAND-DEALS-WIZARD (owner 2026-12-15). Replaces the one-shot OfferNudge: a Premium new-car advisor with live model cards
// and no offer on some of them is walked through them one screen per model, and it COMES BACK every time the app is opened
// until every model (up to the 12 offers a page can hold) has one. "Later" only closes it for this visit.
// Shape: intro (why) -> one screen per model (its catalog photo, rebate, gifts, one line, last day) -> done.
// "Same offer for all" applies the typed offer to every model still without one, in ONE save.
// The end date: Drevo Deals needs one (the DB refuses an offer without it), so the wizard PRE-FILLS the last day of this
// month (next month when under 7 days remain) and shows it as an editable field. It is never left blank and never > 120 days.
// Saves exactly like OfferSheet: read the LATEST page_site, change only the rows for these models, write via set_my_page_site.
// Words: `ow.*` (en + ms); the screen follows the app language only, never both at once. Portalled, scroll locked, Back closes.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Tag, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { useModalHistory } from '../../hooks/useModalHistory';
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

export default function OfferWizard({ userId, listings, blocked }) {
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

  const shouldShow = missing.list.length > 0 && !blocked;
  useEffect(() => {
    if (!shouldShow || open || read()) return undefined;
    const id = setTimeout(() => {
      mark();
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
  useModalHistory(open, close);
  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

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

  if (!open) return null;
  const car = i >= 0 && i < queue.length ? queue[i] : null;
  const remaining = queue.length - i;
  const photo = car && Array.isArray(car.images) ? car.images.find(Boolean) : null;

  const field = { width: '100%', boxSizing: 'border-box', minHeight: 44, padding: '0 14px', borderRadius: P.radius.row, border: 'none', background: P.raised, color: P.text, fontSize: 14, fontFamily: 'inherit', outline: 'none' };
  const lab = { margin: '0 0 6px', fontSize: 11.5, fontWeight: 600, color: P.textMuted };
  const primary = { minHeight: 46, borderRadius: P.radius.pill, border: 'none', background: P.accent, color: P.onAccent, fontSize: 14.5, fontWeight: 700, cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit', width: '100%' };
  const quiet = { minHeight: 36, borderRadius: P.radius.pill, border: 'none', background: 'transparent', color: P.textMuted, fontSize: 13.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', width: '100%' };
  const second = { minHeight: 40, borderRadius: P.radius.pill, border: 'none', background: P.raised, color: P.text, fontSize: 13.5, fontWeight: 600, cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit', width: '100%' };

  return createPortal(
    <div onClick={close} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 12 }}>
      <div ref={boxRef} onScroll={measure} role="dialog" aria-modal="true" aria-label={t('ow.introTitle')} onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 460, maxHeight: '94dvh', overflowY: 'auto', color: P.text, borderRadius: P.radius.card, padding: 22, paddingBottom: 'max(22px, env(safe-area-inset-bottom))', fontFamily: 'var(--xd-font-body)', boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
          // Premium pop-up look: a small hint of Drevo red, running from the top down into the card colour.
          background: `linear-gradient(180deg, rgba(220,38,38,0.20) 0%, rgba(220,38,38,0.07) 26%, ${P.card} 58%)` }}>
        <style>{`@keyframes owBounce { 0%,100% { transform: translate(-50%, 0); } 50% { transform: translate(-50%, 4px); } } .ow-hint { animation: owBounce 1.2s ease-in-out infinite; } @media (prefers-reduced-motion: reduce) { .ow-hint { animation: none; } }`}</style>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 40, height: 40, borderRadius: P.radius.row, background: 'rgba(255,255,255,0.07)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: P.text, flexShrink: 0 }}><Tag size={18} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            {car && <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: P.textMuted }}>{t('ow.step', { n: i + 1, total: queue.length })}</p>}
          </div>
          <button type="button" onClick={close} aria-label={t('offers.close')} style={{ width: 36, height: 36, borderRadius: P.radius.row, border: 'none', background: 'rgba(255,255,255,0.07)', color: P.textSec, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><X size={16} /></button>
        </div>

        {i === -1 && (
          <>
            <h2 style={{ margin: '16px 0 8px', fontSize: 20, fontWeight: 700, letterSpacing: '-0.01em' }}>{t('ow.introTitle')}</h2>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: P.textSec }}>{t('ow.introBody')}</p>
            <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: 1.5, color: P.textMuted }}>{t('ow.introCount', { count: queue.length })}</p>
            {held > 0 && <p style={{ margin: '6px 0 0', fontSize: 12.5, lineHeight: 1.5, color: P.textMuted }}>{t('ow.held', { count: held, max: PROMO_MAX })}</p>}
            <div style={{ display: 'grid', gap: 8, marginTop: 18 }}>
              <button type="button" onClick={() => setI(0)} style={primary}>{t('ow.start')}</button>
              <button type="button" onClick={close} style={quiet}>{t('ow.later')}</button>
            </div>
          </>
        )}

        {car && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '14px 0 0', minWidth: 0 }}>
              {photo && (
                <div className="keep-alpha" style={{ width: 96, flexShrink: 0, borderRadius: P.radius.row, background: `linear-gradient(180deg, rgba(220,38,38,0.12) 0%, ${P.raised} 70%)`, overflow: 'hidden', aspectRatio: '4 / 3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <img src={cdnImg(photo, 320, 70)} alt={[car.brand, car.model].filter(Boolean).join(' ')} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, letterSpacing: '-0.01em', overflowWrap: 'anywhere' }}>{[car.brand, car.model].filter(Boolean).join(' ')}</h2>
                <p style={{ margin: '2px 0 0', fontSize: 12.5, lineHeight: 1.4, color: P.textMuted }}>{t('ow.stepSub')}</p>
              </div>
            </div>
            <div style={{ display: 'grid', gap: 14, marginTop: 16 }}>
              <div>
                <p style={{ ...lab, color: P.text, fontSize: 12.5 }}>{t('ow.untilLabel')} <span style={{ color: P.accentText }}>*</span></p>
                <input type="date" required aria-required="true" aria-label={t('offers.untilLabel')} min={today} max={addDays(today, PROMO_DAYS_MAX)} value={form.until} onChange={(e) => set({ until: e.target.value })} style={{ ...field, colorScheme: 'dark', fontWeight: 600 }} />
                <p style={{ margin: '6px 0 0', fontSize: 11.5, color: P.textMuted }}>{t('ow.untilHint')}</p>
              </div>
              <div>
                <p style={lab}>{t('offers.rebateLabel')}</p>
                <input inputMode="numeric" aria-label={t('offers.rebateLabel')} placeholder={t('offers.rebatePh')} value={form.rebate}
                  onChange={(e) => set({ rebate: e.target.value.replace(/\D/g, '').slice(0, 6) })} style={field} />
              </div>
              <div>
                <p style={lab}>{t('offers.giftsLabel')}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {GIFTS.map((g) => {
                    const on = form.gifts.includes(g.key);
                    return (
                      <button key={g.key} type="button" aria-pressed={on} onClick={() => toggle(g.key)}
                        style={{ minHeight: 36, padding: '0 13px', borderRadius: P.radius.pill, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600, background: on ? P.text : P.raised, color: on ? P.card : P.textSec }}>
                        {giftLabel(g.key, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p style={{ ...lab, display: 'flex', alignItems: 'center', gap: 6 }}><OfferIcon name="other" size={16} />{t('offers.otherLabel')}</p>
                <input aria-label={t('offers.otherLabel')} placeholder={t('offers.otherPh')} maxLength={TEXT_MAX} value={form.text} onChange={(e) => set({ text: e.target.value })} style={field} />
              </div>
              <div style={{ display: 'grid', gap: 8, position: 'sticky', bottom: -22, zIndex: 1, margin: '0 -22px', padding: '12px 22px 4px', background: `linear-gradient(180deg, rgba(17,19,24,0) 0%, ${P.card} 12%)` }}>
                <p role="status" style={{ margin: 0, minHeight: 18, textAlign: 'center', fontSize: 12.5, fontWeight: 600, color: P.accentText }}>{err}</p>
                {more && (
                  <button type="button" className="ow-hint" onClick={() => boxRef.current?.scrollBy({ top: 260, behavior: 'smooth' })}
                    style={{ position: 'absolute', top: -34, left: '50%', transform: 'translateX(-50%)', display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 30, padding: '0 14px', borderRadius: P.radius.pill, border: 'none', background: P.accent, color: P.onAccent, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 6px 18px rgba(0,0,0,0.5)' }}>
                    {t('ow.scrollMore')} <ChevronDown size={14} />
                  </button>
                )}
                <button type="button" onClick={onSaveNext} disabled={busy} style={primary}>
                  {busy ? t('offers.saving') : (remaining > 1 ? t('ow.saveNext') : t('ow.saveDone'))}
                </button>
                {remaining > 1 && (
                  <button type="button" onClick={onSameForAll} disabled={busy} style={second}>{t('ow.sameAll', { count: remaining })}</button>
                )}
                <button type="button" onClick={onSkip} disabled={busy} style={quiet}>{t('ow.skip')}</button>
              </div>
              <p style={{ margin: 0, fontSize: 11.5, color: P.textMuted }}>{t('offers.fine')}</p>
            </div>
          </>
        )}

        {i >= queue.length && queue.length > 0 && (
          <>
            <h2 style={{ margin: '16px 0 8px', fontSize: 20, fontWeight: 700, letterSpacing: '-0.01em' }}>{saved > 0 ? t('ow.doneTitle') : t('ow.pendingTitle')}</h2>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: P.textSec }}>{saved > 0 ? t('ow.doneBody', { count: saved }) : t('ow.pendingBody')}</p>
            <div style={{ display: 'grid', gap: 8, marginTop: 18 }}>
              <button type="button" onClick={() => { if (saved > 0) toast.success(t('offers.saved')); close(); }} style={primary}>{t('ow.close')}</button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
