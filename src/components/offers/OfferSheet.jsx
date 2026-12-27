// OFFERS-1 (owner 2026-12-14): the seller's offer for ONE new-car model, opened from the car card's ··· menu (or its offer
// line) in Salesman Premium. It edits ONE row of `page_site.promos` (rebate, gifts from the fixed list, one free line, the
// last day); the model and brand come from the card, so Drevo Deals always matches. Premium only: `set_my_page_site`
// refuses anyone else. It saves by reading the LATEST page_site first and replacing only this model's row, so it never
// overwrites what Settings saved in the meantime. The offer is the seller's own claim: nothing here says "best" or "official".
// Portalled to document.body with the page scroll locked and the Back gesture closing it (overlay rules).
// VARIANT-REBATES (owner 2026-12-16, smaller version): a switch "Same for all variants" (on by default). Off, the seller types
// the DEALERSHIP's rebate per variant (never called "extra"); the row then carries `vr` and `rebate` = the highest amount. Only
// here: the brand deals pop-up (OfferWizard) stays same-for-all. The switch shows only when DB_VARIANT_REBATES is open (the
// DB must accept `vr` first, migration 20261216a) and the model has two or more priced variants.
// OFFER-UNITS (owner 2026-12-21): an optional "units left" box under the last day. The seller types how many units this offer
// has left and updates it as they sell; saving stamps `ua` = today when the number changed. Buyers then read
// "Stok terhad: baki N unit" (utils/offerUrgency.js). Shown only once DB_OFFER_UNITS is open (migration 20261224b).
// OFFER-TAGS (owner 2026-12-21, "Build the five labels"): above the units box, ONE optional label from OFFER_TAGS (Stok terhad,
// Unit terakhir, Jarang ditemui, Permintaan tinggi, Tawaran hujung tahun) as plain rows with a tick (no pill shapes). The units
// box shows under "Stok terhad" only. Needs DB_OFFER_TAGS (migration 20261224c); with it closed only the units box shows.
// REBATE-CONFIRM (owner 2026-12-21): a rebate above RM10,000 (same for all, or any one variant) stops at RebateConfirm.jsx
// before `write` runs. The rows come from utils/rebateCheck.js against the variants read below; Sahkan saves, Ubah goes back.
// REBATE-PER-VARIANT (owner 2026-12-21): when that rebate is same-for-all on a model with 2+ priced variants, the step leads
// with "Tetapkan ikut varian": the sheet turns the switch off and leaves every variant box EMPTY, so the seller types the
// real amount per variant (an empty box = no rebate on that variant). "Ya, sama untuk semua varian" still saves as is.
// `start` + `onSaved`: OfferWizard.jsx opens this sheet that way when its own per-variant answer is pressed, carrying
// the gifts, line and last day already typed there; `onSaved` lets the pop-up record the day as answered.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Eye, Check } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { useModalHistory } from '../../hooks/useModalHistory';
import { refreshOffers } from '../../hooks/useMyOffers';
import { GIFTS, giftLabel, OfferIcon } from './offerIcons';
import { cleanSite, offerProblem, findOffer, siteErrorText, myToday, hasVr, PROMO_MAX, PROMO_DAYS_MAX, REBATE_MAX, TEXT_MAX, VR_MAX, DB_VARIANT_REBATES, DB_OFFER_UNITS, DB_OFFER_TAGS } from '../../utils/pageSite';
import { UNITS_MAX, OFFER_TAGS, urgencyWords, urgencyLine } from '../../utils/offerUrgency';
import { useNewCarInfos } from '../newcar/NewCarListingInfo';
import { bigRebates } from '../../utils/rebateCheck';
import RebateConfirm from './RebateConfirm';
import { premiumDark as P } from '../../theme/tokens';
import DateField from '../popups/DateField';

const rm = (n) => `RM ${Math.round(n).toLocaleString('en-MY')}`;
const EMPTY_FORM = { rebate: '', gifts: [], text: '', until: '', same: true, vr: {}, units: '', tag: '' };
// The filled per-variant amounts, as numbers, for the variants on screen (or every saved one while the list loads).
const filledVr = (vr, variants) => Object.fromEntries(Object.entries(vr || {})
  .filter(([id, v]) => v !== '' && v != null && (!variants.length || variants.some((x) => x.model_id === id)))
  .map(([id, v]) => [id, Number(v)]));
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
// pageSite.js words its problems in English; this maps each to a screen string so Malay sellers read Malay.
const problemKey = (m) => (m.startsWith('Rebate is') ? 'offers.pRebate' : m.startsWith('Units left is') ? 'offers.pUnits' : m.startsWith('Pick a label') ? 'offers.pTag' : ({
  'Add a rebate, a gift or a line.': 'offers.pNothing',
  'Pick the last day of the promo.': 'offers.pDate',
  'That date has passed.': 'offers.pPast',
  "Don't type a phone number here.": 'offers.pPhone',
})[m] || (m.includes('120 days') ? 'offers.pFar' : null));

export default function OfferSheet({ car, userId, onClose, start = null, onSaved }) {
  const { t, i18n } = useTranslation();
  useModalHistory(true, onClose);
  const today = myToday();
  const [form, setForm] = useState(null);       // null = still reading the saved offer
  const [existing, setExisting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirm, setConfirm] = useState(null); // REBATE-CONFIRM rows while the "Semak semula" step is open
  const lang = i18n.language === 'ms' ? 'ms' : 'en';
  // The model's variants priced for the seller's zone, cheapest first (same read as the Live presenter).
  const infos = useNewCarInfos(DB_VARIANT_REBATES || hasVr(existing) ? [car.id] : []);
  const variants = (infos[car.id]?.variants || []).filter((v) => v?.model_id && v.price != null).slice(0, VR_MAX);
  const canSplit = DB_VARIANT_REBATES && variants.length >= 2;

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    let live = true;
    supabase.from('profiles').select('page_site').eq('id', userId).maybeSingle().then(({ data, error }) => {
      if (!live) return;
      if (error) { setErr(siteErrorText(error)); setForm(EMPTY_FORM); return; }
      const o = findOffer(cleanSite(data?.page_site), car.model, today);
      setExisting(o);
      // From the daily pop-up's per-variant answer: what was typed there, per variant, every box empty.
      if (start && !o) { setForm({ ...EMPTY_FORM, gifts: start.gifts || [], text: start.text || '', until: start.until || '', same: false, vr: {} }); return; }
      setForm({ rebate: o?.rebate ? String(o.rebate) : '', gifts: o?.gifts || [], text: o?.text || '', until: o?.until || '',
        same: !hasVr(o), vr: Object.fromEntries(Object.entries(o?.vr || {}).map(([id, v]) => [id, String(v)])),
        units: o?.units ? String(o.units) : '', tag: o?.tag || (o?.units ? 'limited' : '') });
    }, () => { if (live) setForm(EMPTY_FORM); });
    return () => { live = false; };
  }, [userId, car.model, today]); // eslint-disable-line react-hooks/exhaustive-deps -- `start` is read once, when the sheet opens

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setErr(''); };
  const toggle = (k) => set({ gifts: form.gifts.includes(k) ? form.gifts.filter((g) => g !== k) : [...form.gifts, k] });
  // Switching to per-variant starts every empty variant at the same-for-all amount; switching back keeps the highest one.
  const flip = () => {
    if (form.same) {
      const vr = { ...form.vr };
      for (const v of variants) if (!vr[v.model_id] && form.rebate) vr[v.model_id] = form.rebate;
      set({ same: false, vr });
    } else {
      const vals = Object.values(filledVr(form.vr, variants));
      set({ same: true, rebate: form.rebate || (vals.length ? String(Math.max(...vals)) : '') });
    }
  };
  // What the per-variant amounts come to: no map when none is filled, or every variant has the same amount (that is
  // simply a same-for-all rebate, and the buyer reads it without "up to").
  const split = () => {
    const vr = filledVr(form.vr, variants);
    const vals = Object.values(vr);
    if (!vals.length) return { rebate: '', vr: null };
    const top = Math.max(...vals);
    if (variants.length && vals.length === variants.length && vals.every((x) => x === top)) return { rebate: String(top), vr: null };
    return { rebate: String(top), vr };
  };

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

  // `checked` = the seller pressed Sahkan on the REBATE-CONFIRM step, so a big rebate goes through this time.
  const save = async (checked = false) => {
    const r = form.same ? { rebate: form.rebate, vr: null } : split();
    const p = offerProblem({ ...form, rebate: r.rebate, vr: r.vr || undefined }, today);
    if (p) { const k = problemKey(p); setErr(k ? t(k, { max: REBATE_MAX.toLocaleString('en-MY'), days: PROMO_DAYS_MAX }) : p); return; }
    if (!checked) {
      const big = bigRebates({ rebate: r.rebate, vr: r.vr }, variants);
      if (big.length) {
        const name = [car.brand, car.model].filter(Boolean).join(' ');
        setConfirm(big.map((b) => ({ ...b, name: b.label ? `${name}, ${b.label}` : name })));
        return;
      }
    }
    // `vr` is always written (undefined = none), so the old row's map never rides along on a same-for-all save.
    // OFFER-UNITS: `ua` (the day the count was set) moves to today only when the number changes, so the buyer's
    // "dikemas kini <day>" stays true. With the gate closed, units and ua are left as they were (cleanSite drops them).
    // OFFER-TAGS: the count only rides with "Stok terhad" once labels are on; another label drops it.
    const ok = await write((mine) => {
      const tag = DB_OFFER_TAGS && form.tag ? form.tag : undefined;
      const units = form.units === '' || (DB_OFFER_TAGS && tag !== 'limited') ? undefined : Number(form.units);
      const unitsPart = !DB_OFFER_UNITS ? {} : { units, ua: units ? (mine?.units === units && mine?.ua ? mine.ua : today) : undefined };
      return {
        ...(mine || {}), model: car.model, ...(car.brand ? { brand: car.brand } : {}), text: form.text, until: form.until,
        rebate: r.rebate === '' ? undefined : Number(r.rebate), vr: r.vr || undefined, gifts: form.gifts, ...unitsPart,
        ...(DB_OFFER_TAGS ? { tag } : {}),
      };
    });
    if (ok) { onSaved?.(); toast.success(t('offers.saved')); onClose(); }
  };
  // REBATE-PER-VARIANT: "Tetapkan ikut varian" on the confirm step. Back to the form, per variant, every box empty.
  const toPerVariant = () => { setConfirm(null); set({ same: false, vr: {} }); };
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
              {(canSplit || !form.same) && (
                <button type="button" role="switch" aria-checked={form.same} onClick={flip}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, padding: '0 2px', margin: '0 0 8px', border: 'none', background: 'none', color: P.text, fontSize: 13.5, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
                  <span>{t('offers.sameAll')}</span>
                  <span aria-hidden="true" style={{ position: 'relative', width: 44, height: 26, borderRadius: 13, flexShrink: 0, background: form.same ? P.accent : '#3a3f48', transition: 'background 0.15s' }}>
                    <span style={{ position: 'absolute', top: 3, left: form.same ? 21 : 3, width: 20, height: 20, borderRadius: 10, background: '#fff', transition: 'left 0.15s' }} />
                  </span>
                </button>
              )}
              {form.same ? (
                <input inputMode="numeric" aria-label={canSplit ? t('offers.sameAria') : t('offers.rebateLabel')} placeholder={t('offers.rebatePh')} value={form.rebate}
                  onChange={(e) => set({ rebate: e.target.value.replace(/\D/g, '').slice(0, 6) })} style={field} />
              ) : (
                <>
                  <p style={{ margin: '0 0 8px', fontSize: 12, lineHeight: 1.45, color: P.textMuted }}>{t('offers.perHelp')}</p>
                  {!variants.length ? <p style={{ margin: 0, fontSize: 12.5, color: P.textMuted }}>{t('offers.variantsLoading')}</p> : (
                    <div style={{ background: P.raised, borderRadius: P.radius.row, padding: '0 12px' }}>
                      {variants.map((v, i) => (
                        <div key={v.model_id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, borderTop: i ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 13.5, fontWeight: 600, overflowWrap: 'anywhere' }}>{v.variant}</div>
                            <div style={{ fontSize: 11.5, color: P.textMuted }}>{t('offers.official', { price: rm(v.price) })}</div>
                          </div>
                          <span style={{ fontSize: 12.5, color: P.textMuted }}>RM</span>
                          <input inputMode="numeric" aria-label={t('offers.variantAria', { name: v.variant })} placeholder="0" value={form.vr[v.model_id] || ''}
                            onChange={(e) => set({ vr: { ...form.vr, [v.model_id]: e.target.value.replace(/\D/g, '').slice(0, 6) } })}
                            style={{ ...field, width: 84, minHeight: 38, padding: '0 10px', textAlign: 'right', background: P.card }} />
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
              {(canSplit || !form.same) && (() => {
                const r = form.same ? { rebate: form.rebate, vr: null } : split();
                const n = Number(r.rebate);
                const what = !(n > 0) ? t('offers.seesNone') : r.vr ? t('offers.seesUpTo', { amount: rm(n) }) : t('offers.seesOne', { amount: rm(n) });
                return (
                  <p style={{ margin: '8px 0 0', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: P.textSec }}>
                    <Eye size={14} color="#6ee7b7" aria-hidden="true" />
                    <span>{t('offers.sees')} <b style={{ color: P.text }}>{what}</b></span>
                  </p>
                );
              })()}
            </div>
            <div>
              <p style={lab}>{t('offers.giftsLabel')}</p>
              {!form.same && <p style={{ margin: '-2px 0 8px', fontSize: 12, color: P.textMuted }}>{t('offers.giftsAll')}</p>}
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
              <DateField type="date" aria-label={t('offers.untilLabel')} min={today} max={addDays(today, PROMO_DAYS_MAX)} value={form.until} onChange={(e) => set({ until: e.target.value })} style={{ ...field, colorScheme: 'dark' }} />
            </div>
            {DB_OFFER_TAGS && (
              <div>
                <p style={lab}>{t('offers.tagLabel')}</p>
                <div role="radiogroup" aria-label={t('offers.tagLabel')} style={{ background: P.raised, borderRadius: P.radius.row, padding: '0 12px' }}>
                  {[{ key: '', none: true }, ...OFFER_TAGS].map((g, i) => {
                    const on = form.tag === g.key;
                    return (
                      <button key={g.key || 'none'} type="button" role="radio" aria-checked={on} onClick={() => set({ tag: g.key })}
                        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 46, padding: 0, border: 'none', borderTop: i ? '1px solid rgba(255,255,255,0.06)' : 'none', background: 'none', color: on ? P.text : P.textSec, fontSize: 13.5, fontWeight: on ? 700 : 500, fontFamily: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
                        <span>{g.none ? t('offers.tagNone') : g[lang]}</span>
                        {on && <Check size={16} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {DB_OFFER_TAGS && form.tag && form.tag !== 'limited' && (() => {
              const line = urgencyLine(urgencyWords({ tag: form.tag, until: form.until }, today, lang));
              return line ? (
                <p style={{ margin: '-6px 0 0', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: P.textSec }}>
                  <Eye size={14} color="#6ee7b7" aria-hidden="true" />
                  <span>{t('offers.sees')} <b style={{ color: P.text }}>{line}</b></span>
                </p>
              ) : null;
            })()}
            {DB_OFFER_UNITS && (!DB_OFFER_TAGS || form.tag === 'limited') && (
              <div>
                <p style={lab}>{t('offers.unitsLabel')}</p>
                <input inputMode="numeric" aria-label={t('offers.unitsLabel')} placeholder={t('offers.unitsPh')} value={form.units}
                  onChange={(e) => set({ units: e.target.value.replace(/\D/g, '').slice(0, 2) })} style={{ ...field, width: 120 }} />
                <p style={{ margin: '6px 0 0', fontSize: 12, lineHeight: 1.45, color: P.textMuted }}>{t('offers.unitsHelp', { max: UNITS_MAX })}</p>
                {(() => {
                  // What a buyer reads, live as she types (same words as the pages).
                  const line = urgencyLine(urgencyWords({ units: form.units, ua: today, until: form.until, tag: form.tag }, today, lang));
                  return line ? (
                    <p style={{ margin: '8px 0 0', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: P.textSec }}>
                      <Eye size={14} color="#6ee7b7" aria-hidden="true" />
                      <span>{t('offers.sees')} <b style={{ color: P.text }}>{line}</b></span>
                    </p>
                  ) : null;
                })()}
              </div>
            )}
            <p role="status" style={{ margin: 0, minHeight: 18, fontSize: 12.5, fontWeight: 600, color: P.accentText }}>{err}</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={() => save()} disabled={busy} style={{ flex: 1, minHeight: 46, borderRadius: P.radius.pill, border: 'none', background: P.accent, color: P.onAccent, fontSize: 14, fontWeight: 700, cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit' }}>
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
        {confirm && (
          <RebateConfirm rows={confirm} busy={busy} onEdit={() => setConfirm(null)} onPerVariant={canSplit ? toPerVariant : undefined}
            onConfirm={async () => { await save(true); setConfirm(null); }} />
        )}
      </div>
    </div>,
    document.body,
  );
}
