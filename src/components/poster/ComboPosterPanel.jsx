// 2 in 1 and 3 in 1 car poster (POSTER-7, owner 2026-12-18). The body of LoanPosterSheet when
// the seller picks "2 in 1" or "3 in 1": a preview on the left, the picks and figures on the right.
//
// Two ways to fill it (comboPoster.js):
//   variants: the opened car is a model card with 2+ priced variants: pick 2 or 3 of them.
//   cars:     any other car: it stays first, the seller adds 1 or 2 more of their own listings.
//
// One deposit share, one rate, one tenure for every car. Each car keeps its own price and rebate
// (prefilled from Live's saved rebates, read only). No insurance, no full-loan line.
// Premium only: Lite sees the preview and the lock, like the other Premium styles.
// Download claims claim_loan_poster() for every listing on the poster, so the poster is only ever
// made from the seller's own cars.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Share2, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { defaultEir } from '../../utils/financing';
import { savedRebates, rebateKey } from '../../utils/liveMaths';
import { PALETTES } from '../../utils/posterStyles';
import { POSTER_TENURES } from '../../utils/loanPoster';
import {
  COMBO_DEPOSITS, COMBO_DEFAULT_DEPOSIT, COMBO_W, COMBO_H, isModelCard, pricedVariants, slotFromVariant,
  slotsFromCars, comboHeader, togglePick, comboNumbers, comboErrorText,
} from '../../utils/comboPoster';
import { useNewCarInfo } from '../newcar/NewCarListingInfo';
import { renderComboPoster, cachedCutout } from './renderCarPoster';
import { posterBlob } from './renderLoanPoster';

const liveRebates = () => {
  try { return savedRebates(JSON.parse(localStorage.getItem('xd_live_rebates') || 'null')); } catch { return {}; }
};
const digits = (v) => String(v ?? '').replace(/[^0-9.,]/g, '');
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function ComboPosterPanel({ car, cars, count, seller, lang, setLang, pageUrl, unlimited, S, theme, pill, onUpgrade, onClose, onDownloaded, onClaimed, canShare }) {
  const { t } = useTranslation();
  const info = useNewCarInfo(isModelCard(car) ? car.id : null);
  const variants = useMemo(() => pricedVariants(info?.variants), [info]);
  const mode = isModelCard(car) && variants.length >= 2 ? 'variants' : 'cars';

  // the seller's other cars that can go next to this one: listed, priced, not sold
  const others = useMemo(() => (cars || []).filter((c) => c && c.id !== car.id && c.status !== 'sold'
    && Number(c.selling_price || c.price) > 0), [cars, car.id]);

  const [pickedVariants, setPickedVariants] = useState([]);
  const [pickedCars, setPickedCars] = useState([car.id]);
  // first pick: the first `count` variants; the opened car plus the next ones
  // 2 -> 3: variants fill up with the next ones; cars wait for the seller's pick. 3 -> 2: the last goes.
  useEffect(() => {
    setPickedVariants((p) => {
      const kept = p.slice(0, count);
      for (const v of variants) { if (kept.length >= count) break; if (!kept.includes(v.model_id)) kept.push(v.model_id); }
      return kept;
    });
    setPickedCars((p) => p.slice(0, count));
  }, [count, variants]);

  const slots = useMemo(() => {
    if (mode === 'variants') {
      return pickedVariants.map((id) => variants.find((v) => v.model_id === id)).filter(Boolean).map((v) => slotFromVariant(car, v));
    }
    const byId = Object.fromEntries([car, ...others].map((c) => [c.id, c]));
    return slotsFromCars(pickedCars.map((id) => byId[id]).filter(Boolean));
  }, [mode, pickedVariants, variants, pickedCars, car, others]);
  const head = useMemo(() => {
    if (mode === 'variants') return comboHeader('variants', [car]);
    const byId = Object.fromEntries([car, ...others].map((c) => [c.id, c]));
    return comboHeader('cars', pickedCars.map((id) => byId[id]).filter(Boolean));
  }, [mode, car, others, pickedCars]);

  const [prices, setPrices] = useState({});
  const [rebates, setRebates] = useState({});
  // Live's saved rebate per car or variant, once, when it first lands on the poster
  useEffect(() => {
    const saved = liveRebates();
    setRebates((r) => {
      const next = { ...r };
      for (const s of slots) {
        if (next[s.key] !== undefined) continue;
        const k = rebateKey({ id: s.listingId, _variantId: s.variantId });
        next[s.key] = saved[k] || '';
      }
      return next;
    });
  }, [slots]);

  const [depPct, setDepPct] = useState(COMBO_DEFAULT_DEPOSIT);
  const [rate, setRate] = useState(() => String(defaultEir(car)));
  const [basis, setBasis] = useState('eir');
  const [years, setYears] = useState(POSTER_TENURES[0]);
  const [palette, setPalette] = useState('carbon');
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const previewRef = useRef(null);

  const numbers = useMemo(() => (slots.length === count
    ? comboNumbers({ slots, prices, rebates, depPct, rate, basis, years })
    : { ok: false, error: 'count' }), [slots, count, prices, rebates, depPct, rate, basis, years]);

  // a cut-out made earlier this session (single poster, Car only) is used here too
  const heroUrl = mode === 'variants' ? slots[0]?.photo || null : null;
  const cutout = heroUrl ? cachedCutout(heroUrl) : null;
  const cutouts = useMemo(() => Object.fromEntries(slots.map((s) => [s.photo, s.photo && cachedCutout(s.photo)]).filter(([u, c]) => u && c)), [slots]);
  const opts = (preview, dpr) => ({ mode, slots, head, numbers, palette, seller, lang, pageUrl, cutout, cutouts, preview, dpr });

  useEffect(() => {
    if (!numbers.ok || !previewRef.current) return undefined;
    const id = setTimeout(() => {
      renderComboPoster(previewRef.current, opts(true, 1)).catch((e) => console.error('combo poster preview', e));
    }, 180);
    return () => clearTimeout(id);
  }, [numbers, palette, lang, seller, pageUrl, cutout, cutouts]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (how) => {
    if (!numbers.ok || busy) return;
    if (unlimited === false) { setLocked(true); return; }
    setBusy(true);
    try {
      // every car on it must be the seller's own (claim_loan_poster checks that)
      for (const id of [...new Set(slots.map((s) => s.listingId))]) {
        const { data, error } = await supabase.rpc('claim_loan_poster', { p_listing: id });
        if (error || !data) { toast.error(t('loanPoster.couldNotMakeThePoster')); return; }
        if (!data.ok) {
          if (data.error === 'limit') { setLocked(true); return; }
          toast.error(data.error === 'not_your_car' ? 'One of these cars is not on your listings.' : 'Could not make the poster.');
          return;
        }
        if (!data.reused) onClaimed?.();
      }
      const canvas = document.createElement('canvas');
      await renderComboPoster(canvas, opts(false, 2));
      const blob = await posterBlob(canvas);
      if (!blob) throw new Error('blob');
      const file = new File([blob], `${count}-in-1-${slug(head.title || head.brand || 'cars')}.jpg`, { type: 'image/jpeg' });
      if (how === 'share' && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); onDownloaded?.(); } catch { /* closed the share sheet */ }
        return;
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url; a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast.success(t('loanPoster.posterSaved'));
      onDownloaded?.();
    } catch (e) {
      console.error('combo poster', e);
      toast.error(t('loanPoster.couldNotMakeThePoster2'));
    } finally {
      setBusy(false);
    }
  };

  const label = (text) => <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: S.sub, marginBottom: 6 }}>{text}</span>;
  const chip = (active, text, onClick, key, disabled = false) => (
    <button key={key ?? text} type="button" onClick={onClick} disabled={disabled}
      style={{ padding: '6px 12px', fontSize: 12, fontWeight: 700, borderRadius: 999, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.45 : 1,
        border: `1px solid ${active ? S.onBorder : S.border}`, background: active ? S.onBg : (theme === 'premium' ? S.panel : 'transparent'), color: active ? S.onText : S.sub }}>
      {text}
    </button>
  );
  const small = (value, set, placeholder) => (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', background: S.field, border: `1px solid ${S.fieldBorder}`, borderRadius: S.radius, padding: '0 10px' }}>
      <span style={{ color: S.faint, fontSize: 12, marginRight: 5 }}>RM</span>
      <input inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => set(digits(e.target.value))}
        style={{ flex: 1, minWidth: 0, background: 'none', border: 'none', outline: 'none', color: S.text, fontSize: 14, fontWeight: 700, padding: '9px 0' }} />
    </div>
  );
  const carName = (c) => [c.year, c.brand, c.model, c.variant].filter(Boolean).join(' ');
  const enough = mode === 'variants' ? variants.length >= count : others.length >= count - 1;

  return (
    <>
      <div className="xd-poster-prevcol" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', justifyContent: 'center' }}>
        {numbers.ok ? (
          <canvas ref={previewRef} className="xd-poster-prev" style={{ '--ar': `${COMBO_W} / ${COMBO_H}`, '--arn': COMBO_W / COMBO_H, borderRadius: 10, background: '#111', boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }} />
        ) : (
          <div className="xd-poster-prev" style={{ '--ar': `${COMBO_W} / ${COMBO_H}`, '--arn': COMBO_W / COMBO_H, borderRadius: 10, border: `1px dashed ${S.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center', color: S.sub, fontSize: 13 }}>
            {!enough ? (mode === 'variants' ? t('loanPoster.comboNeedVariants', { n: count }) : t('loanPoster.comboNeedCars', { n: count })) : comboErrorText(numbers, slots)}
          </div>
        )}
      </div>

      <div className="xd-poster-ctl" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          {label(mode === 'variants' ? t('loanPoster.comboPickVariants', { n: count }) : t('loanPoster.comboPickCars', { n: count }))}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {mode === 'variants'
              ? variants.map((v) => chip(pickedVariants.includes(v.model_id), v.variant, () => setPickedVariants((p) => togglePick(p, v.model_id, count)), v.model_id))
              : [car, ...others].map((c) => chip(pickedCars.includes(c.id), carName(c), () => setPickedCars((p) => togglePick(p, c.id, count, car.id)), c.id, c.id === car.id))}
          </div>
        </div>

        {slots.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {label(t('loanPoster.comboPriceRebate'))}
            {slots.map((s) => (
              <div key={s.key}>
                <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: S.text, marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {small(prices[s.key] ?? String(s.price || ''), (v) => setPrices((p) => ({ ...p, [s.key]: v })))}
                  {small(rebates[s.key] ?? '', (v) => setRebates((r) => ({ ...r, [s.key]: v })), t('loanPoster.comboRebatePlaceholder'))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div>
          {label(t('loanPoster.comboDeposit'))}
          <div style={{ display: 'flex', gap: 6 }}>{COMBO_DEPOSITS.map((p) => chip(depPct === p, `${p}%`, () => setDepPct(p)))}</div>
        </div>
        <div>
          {label(t('loanPoster.comboTenure'))}
          <div style={{ display: 'flex', gap: 6 }}>{POSTER_TENURES.map((y) => pill(years === y, t('loanPoster.comboYears', { n: y }), () => setYears(y)))}</div>
        </div>
        <div>
          {label('Interest rate')}
          <div style={{ display: 'flex', alignItems: 'center', background: S.field, border: `1px solid ${S.fieldBorder}`, borderRadius: S.radius, padding: '0 12px' }}>
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(digits(e.target.value))}
              style={{ flex: 1, minWidth: 0, background: 'none', border: 'none', outline: 'none', color: S.text, fontSize: 16, fontWeight: 700, padding: '11px 0' }} />
            <span style={{ color: S.faint, fontSize: 14, marginLeft: 6 }}>%</span>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            {pill(basis === 'eir', 'EIR', () => setBasis('eir'))}
            {pill(basis === 'flat', 'Flat', () => setBasis('flat'))}
          </div>
        </div>
        <div>
          {label(t('loanPoster.colour'))}
          <div style={{ display: 'flex', gap: 8 }}>
            {PALETTES.map((p) => (
              <button key={p.id} type="button" aria-label={p.name} onClick={() => setPalette(p.id)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', fontSize: 12, fontWeight: 700, borderRadius: 999, cursor: 'pointer',
                  border: `1px solid ${palette === p.id ? S.onBorder : S.border}`, background: palette === p.id ? S.onBg : 'transparent', color: palette === p.id ? S.onText : S.sub }}>
                <span style={{ width: 12, height: 12, borderRadius: '50%', background: p.accent, border: '1px solid rgba(255,255,255,0.3)' }} />{p.name}
              </button>
            ))}
          </div>
        </div>

        <div>
          {label(t('loanPoster.posterLanguage'))}
          <div style={{ display: 'flex', gap: 6 }}>
            {pill(lang === 'ms', 'Bahasa Melayu', () => setLang('ms'))}
            {pill(lang === 'en', 'English', () => setLang('en'))}
          </div>
        </div>

        {locked || unlimited === false ? (
          <div style={{ border: `1px solid ${S.border}`, borderRadius: S.radius, padding: 14, background: S.panel }}>
            <p style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}><Lock size={14} /> {t('loanPoster.comboPremium')}</p>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: S.sub }}>{t('loanPoster.comboPremiumBody')}</p>
            {onUpgrade && (
              <button onClick={() => { onClose(); onUpgrade(); }} style={{ width: '100%', padding: '11px 0', borderRadius: 10, border: 'none', background: S.accent, color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                {t('loanPoster.seePremium')}
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => run('download')} disabled={!numbers.ok || busy}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '12px 0', borderRadius: theme === 'premium' ? 999 : 10, border: 'none',
                background: numbers.ok ? S.accent : 'rgba(220,38,38,0.3)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: numbers.ok && !busy ? 'pointer' : 'default' }}>
              <Download size={15} /> {busy ? t('loanPoster.making') : t('loanPoster.downloadPoster')}
            </button>
            {canShare && (
              <button onClick={() => run('share')} disabled={!numbers.ok || busy} aria-label={t('loanPoster.sharePoster')}
                style={{ width: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: theme === 'premium' ? 999 : 10, border: `1px solid ${S.border}`, background: theme === 'premium' ? S.panel : 'transparent', color: S.text, cursor: numbers.ok && !busy ? 'pointer' : 'default' }}>
                <Share2 size={16} />
              </button>
            )}
          </div>
        )}
        <p style={{ margin: 0, fontSize: 11, color: S.faint }}>{t('loanPoster.comboNote')}</p>
      </div>
    </>
  );
}
