// OFFERS-1 (owner 2026-12-14): the seller's offer for ONE new-car model, opened from the car card's ··· menu (or its offer
// line) in Salesman Premium. It edits ONE row of `page_site.promos` (rebate, gifts from the fixed list, one free line, the
// last day); the model and brand come from the card, so Drevo Deals always matches. Premium only: `set_my_page_site`
// refuses anyone else. It saves by reading the LATEST page_site first and replacing only this model's row, so it never
// overwrites what Settings saved in the meantime. The offer is the seller's own claim: nothing here says "best" or "official".
// Portalled to document.body with the page scroll locked and the Back gesture closing it (overlay rules).
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { useModalHistory } from '../../hooks/useModalHistory';
import { refreshOffers } from '../../hooks/useMyOffers';
import { GIFTS, giftLabel, OfferIcon } from './offerIcons';
import { cleanSite, offerProblem, findOffer, siteErrorText, myToday, PROMO_MAX, PROMO_DAYS_MAX, REBATE_MAX, TEXT_MAX } from '../../utils/pageSite';
import { premiumDark as P } from '../../theme/tokens';

const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
// pageSite.js words its problems in English; this maps each to a screen string so Malay sellers read Malay.
const problemKey = (m) => (m.startsWith('Rebate is') ? 'offers.pRebate' : ({
  'Add a rebate, a gift or a line.': 'offers.pNothing',
  'Pick the last day of the promo.': 'offers.pDate',
  'That date has passed.': 'offers.pPast',
  "Don't type a phone number here.": 'offers.pPhone',
})[m] || (m.includes('120 days') ? 'offers.pFar' : null));

export default function OfferSheet({ car, userId, onClose }) {
  const { t, i18n } = useTranslation();
  useModalHistory(true, onClose);
  const today = myToday();
  const [form, setForm] = useState(null);       // null = still reading the saved offer
  const [existing, setExisting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const lang = i18n.language === 'ms' ? 'ms' : 'en';

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    let live = true;
    supabase.from('profiles').select('page_site').eq('id', userId).maybeSingle().then(({ data, error }) => {
      if (!live) return;
      if (error) { setErr(siteErrorText(error)); setForm({ rebate: '', gifts: [], text: '', until: '' }); return; }
      const o = findOffer(cleanSite(data?.page_site), car.model, today);
      setExisting(o);
      setForm({ rebate: o?.rebate ? String(o.rebate) : '', gifts: o?.gifts || [], text: o?.text || '', until: o?.until || '' });
    }, () => { if (live) setForm({ rebate: '', gifts: [], text: '', until: '' }); });
    return () => { live = false; };
  }, [userId, car.model, today]);

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setErr(''); };
  const toggle = (k) => set({ gifts: form.gifts.includes(k) ? form.gifts.filter((g) => g !== k) : [...form.gifts, k] });

  // Read the newest page_site, change only THIS model's row, write it back.
  const write = async (build) => {
    setBusy(true); setErr('');
    try {
      const { data, error } = await supabase.from('profiles').select('page_site').eq('id', userId).maybeSingle();
      if (error) throw error;
      const latest = cleanSite(data?.page_site);
      const key = String(car.model || '').trim().toLowerCase();
      const rest = latest.promos.filter((p) => p.model.toLowerCase() !== key);
      const mine = latest.promos.find((p) => p.model.toLowerCase() === key);
      const row = build(mine);
      const promos = row ? [...rest, row] : rest;
      if (promos.length > PROMO_MAX) { setErr(t('offers.tooMany')); return false; }
      const { error: e2 } = await supabase.rpc('set_my_page_site', { p_site: cleanSite({ ...latest, promos }) });
      if (e2) throw e2;
      refreshOffers();
      return true;
    } catch (e) {
      setErr(siteErrorText(e));
      return false;
    } finally { setBusy(false); }
  };

  const save = async () => {
    const p = offerProblem({ ...form }, today);
    if (p) { const k = problemKey(p); setErr(k ? t(k, { max: REBATE_MAX.toLocaleString('en-MY'), days: PROMO_DAYS_MAX }) : p); return; }
    const ok = await write((mine) => ({
      ...(mine || {}), model: car.model, ...(car.brand ? { brand: car.brand } : {}), text: form.text, until: form.until,
      rebate: form.rebate === '' ? undefined : Number(form.rebate), gifts: form.gifts,
    }));
    if (ok) { toast.success(t('offers.saved')); onClose(); }
  };
  const remove = async () => {
    const ok = await write(() => null);
    if (ok) { toast.success(t('offers.removed')); onClose(); }
  };

  const field = { width: '100%', boxSizing: 'border-box', minHeight: 44, padding: '0 14px', borderRadius: P.radius.row, border: 'none', background: P.raised, color: P.text, fontSize: 14, fontFamily: 'inherit', outline: 'none' };
  const lab = { margin: '0 0 6px', fontSize: 11.5, fontWeight: 600, color: P.textMuted };

  return createPortal(
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-modal="true" aria-label={t('offers.title', { model: car.model })} onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 520, maxHeight: '94dvh', overflowY: 'auto', background: P.card, color: P.text, borderRadius: `${P.radius.card}px ${P.radius.card}px 0 0`, padding: 20, paddingBottom: 'max(20px, env(safe-area-inset-bottom))', fontFamily: 'var(--xd-font-body)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{t('offers.title', { model: car.model })}</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.45, color: P.textMuted }}>{t('offers.sub')}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('offers.close')} style={{ width: 36, height: 36, borderRadius: P.radius.row, border: 'none', background: P.raised, color: P.textSec, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><X size={16} /></button>
        </div>

        {!form ? <p style={{ margin: '24px 0', fontSize: 13, color: P.textMuted }}>{t('offers.loading')}</p> : (
          <div style={{ display: 'grid', gap: 16, marginTop: 18 }}>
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
                      style={{ minHeight: 36, padding: '0 13px', borderRadius: P.radius.pill, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600,
                        background: on ? P.text : P.raised, color: on ? P.card : P.textSec }}>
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
            <div>
              <p style={lab}>{t('offers.untilLabel')}</p>
              <input type="date" aria-label={t('offers.untilLabel')} min={today} max={addDays(today, PROMO_DAYS_MAX)} value={form.until} onChange={(e) => set({ until: e.target.value })} style={{ ...field, colorScheme: 'dark' }} />
            </div>
            <p role="status" style={{ margin: 0, minHeight: 18, fontSize: 12.5, fontWeight: 600, color: P.accentText }}>{err}</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={save} disabled={busy} style={{ flex: 1, minHeight: 46, borderRadius: P.radius.pill, border: 'none', background: P.accent, color: P.onAccent, fontSize: 14, fontWeight: 700, cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit' }}>
                {busy ? t('offers.saving') : t('offers.save')}
              </button>
              {existing && (
                <button type="button" onClick={remove} disabled={busy} style={{ minHeight: 46, padding: '0 18px', borderRadius: P.radius.pill, border: 'none', background: P.raised, color: P.textSec, fontSize: 13.5, fontWeight: 600, cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit' }}>
                  {t('offers.remove')}
                </button>
              )}
            </div>
            <p style={{ margin: 0, fontSize: 11.5, color: P.textMuted }}>{t('offers.fine')}</p>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
