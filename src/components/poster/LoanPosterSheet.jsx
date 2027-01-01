// Loan poster sheet (POSTER-1, 2026-10-16). Opened from a car's menu in
// Salesman Lite, Salesman Premium and the linked-salesman panel.
//
// The seller types three things (price, deposit, rate) and gets the poster.
// The preview is free; the clean file costs one credit, claimed server side by
// claim_loan_poster(): Lite gets LITE_POSTERS_PER_MONTH cars a month, Premium
// and dealer-linked salesmen unlimited. Remaking the same car in the same
// month is free, so changing the deposit never costs a second credit.
//
// Portalled to document.body with body scroll locked (overlay rules 1 + 2).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Share2, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../supabaseClient';
import { SITE_URL } from '../../config/site';
import { defaultEir } from '../../utils/financing';
import {
  loanPosterNumbers, defaultDeposit, posterTitle,
  POSTER_ERRORS, LITE_POSTERS_PER_MONTH,
} from '../../utils/loanPoster';
import { posterBlob } from './renderLoanPoster';
import { renderPoster, cachedCutout, rememberCutout } from './renderCarPoster';
import { cutOutBackground, cutoutErrorText, CUTOUT_MODEL_BYTES } from '../../lib/cutout';
import { loadImg } from '../../utils/posterImage';
import {
  POSTER_STYLES, CUTOUT_STYLES, PALETTES, styleOf, photosOf, styleAvailable, ribbonsFor, RIBBON_TEXT, styleLocked, paletteLocked,
} from '../../utils/posterStyles';
import { useModalHistory } from '../../hooks/useModalHistory';
import { signLine } from '../../utils/signLine';
import { premiumDark as P } from '../../theme/tokens';
import { useTranslation } from 'react-i18next';
import { savedRebates } from '../../utils/liveMaths';
import { isModelCard, COMBO_SIZES } from '../../utils/comboPoster';
import ComboPosterPanel from './ComboPosterPanel';

const LANG_KEY = 'xd_poster_lang';
const readLang = () => { try { return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'ms'; } catch { return 'ms'; } };

const BASE = {
  bg: '#0f141c', panel: '#151b26', border: 'rgba(255,255,255,0.10)',
  text: '#f1f5f9', sub: 'rgba(241,245,249,0.62)', faint: 'rgba(241,245,249,0.4)',
  accent: '#dc2626', field: '#0b1018',
  onBg: 'rgba(255,255,255,0.10)', onText: '#f1f5f9', onBorder: 'rgba(255,255,255,0.28)',
  fieldBorder: 'rgba(255,255,255,0.10)', radius: 10, sheetRadius: 18,
};
// theme="premium" (SIMPLE-2, 2026-10-25): Salesman Premium's `premiumDark`.
// Depth by tone instead of outlines; a picked pill is ink (white on dark), so
// red stays for the Download fill. Lite and the linked-salesman panel pass
// nothing and keep BASE.
const PREMIUM = {
  bg: P.card, panel: P.raised, border: 'transparent',
  text: P.text, sub: P.textSec, faint: P.textMuted,
  accent: P.accent, field: P.raised,
  onBg: P.text, onText: P.card, onBorder: P.text,
  fieldBorder: 'transparent', radius: P.radius.row, sheetRadius: P.radius.card,
};

// The Live presenter's saved rebate for this car (xd_live_rebates, same meaning: money off the
// price), so an advisor who set it before a live does not type it again. Read only: the poster
// never changes what Live saved. Its insurance box is NOT shared: there it is the premium before NCD.
const liveRebateFor = (car) => {
  try { return savedRebates(JSON.parse(localStorage.getItem('xd_live_rebates') || 'null'))[car?.id] || ''; } catch { return ''; }
};
const STYLE_KEY = 'xd_poster_style';
const readStyle = () => { try { const v = localStorage.getItem(STYLE_KEY); return POSTER_STYLES.some((x) => x.id === v) ? v : 'kiraan'; } catch { return 'kiraan'; } };

const fileName = (car, style) => `${style === 'kiraan' ? 'loan' : style}-${posterTitle(car).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.jpg`;

// onDownloaded: called once a clean file was saved or shared (the Premium
// poster intro ends on it). bottomInset: extra scroll room under the content,
// so a control at the very bottom can rise above a bar pinned over the screen
// (the intro's button bar covered half of Download, 2026-10-18).
// cars: the seller's listings, for the 2 in 1 and 3 in 1 poster (POSTER-7). Left out, only a
// model card's variants can make one.
// initial (QUOTE-FROM-LEAD, owner 2026-12-20): opened from a lead saved on Live, the poster starts on
// the figures that buyer asked about ({ price, deposit, rate, basis, rebate, insurance }, each optional).
// initial.style (CONCIERGE-1): "Use this poster" opens on the style that was on screen.
export default function LoanPosterSheet({ car, cars, seller, onClose, onUpgrade, onDownloaded, bottomInset = 0, theme, initial = null }) {
  const { t } = useTranslation();
  useModalHistory(true, onClose);
  const S = theme === 'premium' ? PREMIUM : BASE;
  const init = (k) => (initial && initial[k] !== undefined && initial[k] !== null ? String(initial[k]) : null);
  const [price, setPrice] = useState(() => init('price') ?? String(car?.selling_price || car?.price || ''));
  const [deposit, setDeposit] = useState(() => init('deposit') ?? String(defaultDeposit(car?.selling_price || car?.price)));
  const [rate, setRate] = useState(() => init('rate') ?? String(defaultEir(car))); // RATE-ONE: this car's starting rate
  const [rebate, setRebate] = useState(() => init('rebate') ?? liveRebateFor(car)); // optional
  const [insurance, setInsurance] = useState(() => init('insurance') ?? ''); // optional, financed in the loan
  const [basis, setBasis] = useState(() => (initial?.basis === 'flat' ? 'flat' : 'eir'));
  const [lang, setLang] = useState(readLang);
  const [style, setStyle] = useState(() => initial?.style || readStyle());
  const [palette, setPalette] = useState('carbon');
  const [ribbon, setRibbon] = useState('none');
  const [cut, setCut] = useState(null);          // the cut-out car (Image) once made
  const [useCut, setUseCut] = useState(false);
  const [cutBusy, setCutBusy] = useState(null);  // null | status text
  const [cutErr, setCutErr] = useState(null);
  const [quota, setQuota] = useState(null);
  const [busy, setBusy] = useState(false);
  const [limitHit, setLimitHit] = useState(false);
  const previewRef = useRef(null);
  const [count, setCount] = useState(1); // 1 = the single poster; 2 or 3 = ComboPosterPanel
  const canCombo = isModelCard(car) || (cars || []).some((c) => c && c.id !== car?.id && c.status !== 'sold');

  const numbers = useMemo(() => loanPosterNumbers({ price, deposit, rate, basis, rebate, insurance }), [price, deposit, rate, basis, rebate, insurance]);
  const nPhotos = photosOf(car).length;
  const ribbons = useMemo(() => ribbonsFor(car), [car]);
  const unlimited = quota ? !!quota.unlimited : null;
  // a saved choice the car cannot use (too few photos) falls back to Kiraan
  const activeStyle = styleAvailable(style, nPhotos) ? style : 'kiraan';
  const sty = styleOf(activeStyle);
  const mainPhoto = photosOf(car)[0] || null;
  const canCut = CUTOUT_STYLES.includes(activeStyle) && !!mainPhoto;
  const cutNow = canCut && useCut && cut ? cut : null;
  const lockedNow = styleLocked(activeStyle, unlimited) || (activeStyle === 'showroom' && paletteLocked(palette, unlimited));
  const pageUrl = seller?.slug ? `${SITE_URL}/s/${seller.slug}` : null;
  // A dealer's car on a broker's page is signed "seller • dealership" (POST-SIGN).
  const signer = useMemo(
    () => (car?.isDealerStock && seller ? { ...seller, full_name: signLine(seller.full_name, car.dealerName) } : seller),
    [seller, car?.isDealerStock, car?.dealerName],
  );

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    let live = true;
    supabase.rpc('loan_poster_quota').then(({ data }) => { if (live && data) setQuota(data); });
    return () => { live = false; };
  }, []);

  useEffect(() => { try { localStorage.setItem(LANG_KEY, lang); } catch { /* private mode */ } }, [lang]);
  // a cut-out made earlier this session for this photo comes straight back
  useEffect(() => { const hit = cachedCutout(mainPhoto); setCut(hit); if (hit) setUseCut(true); }, [mainPhoto]);
  const removeBackground = async () => {
    if (cutBusy || !mainPhoto) return;
    if (unlimited === false) { setLimitHit('style'); return; }
    setCutErr(null); setCutBusy('Starting...');
    try {
      const blob = await cutOutBackground(mainPhoto, {
        onProgress: (p) => setCutBusy(p.stage === 'download'
          ? `Getting the tool, once only: ${Math.round(p.loaded / 1e6)} of ${Math.round(p.total / 1e6)} MB`
          : 'Removing the background... this can take a minute'),
      });
      const url = URL.createObjectURL(blob);
      const img = await loadImg(url);
      if (!img) throw new Error('cutout_failed');
      rememberCutout(mainPhoto, img); setCut(img); setUseCut(true);
    } catch (e) { setCutErr(cutoutErrorText(e)); } finally { setCutBusy(null); }
  };
  useEffect(() => { try { localStorage.setItem(STYLE_KEY, style); } catch { /* private mode */ } }, [style]);

  // Redraw the preview shortly after typing stops.
  useEffect(() => {
    if (count > 1 || !numbers.ok || !previewRef.current) return undefined;
    const id = setTimeout(() => {
      renderPoster(previewRef.current, { cutout: cutNow, style: activeStyle, palette, ribbon, car, seller: signer, numbers, lang, pageUrl, preview: true, dpr: 1 })
        .catch((e) => console.error('loan poster preview', e));
    }, 180);
    return () => clearTimeout(id);
  }, [numbers, lang, car, signer, pageUrl, activeStyle, palette, ribbon, cutNow, count]); // count: the canvas is new after a combo

  const left = quota && !quota.unlimited ? Math.max(0, (quota.limit || LITE_POSTERS_PER_MONTH) - (quota.used || 0)) : null;

  const makeFile = async () => {
    const { data, error } = await supabase.rpc('claim_loan_poster', { p_listing: car.id });
    if (error || !data) { toast.error(t("loanPoster.couldNotMakeThePoster")); return null; }
    if (!data.ok) {
      if (data.error === 'limit') { setLimitHit(true); return null; }
      toast.error(data.error === 'not_your_car' ? 'This car is not on your listings.' : 'Could not make the poster.');
      return null;
    }
    if (!data.reused && quota && !quota.unlimited) setQuota((q) => ({ ...q, used: (q?.used || 0) + 1 }));
    const canvas = document.createElement('canvas');
    // Same function, same inputs as the preview: the file is what was shown.
    await renderPoster(canvas, { cutout: cutNow, style: activeStyle, palette, ribbon, car, seller: signer, numbers, lang, pageUrl, preview: false, dpr: 2 });
    const blob = await posterBlob(canvas);
    return blob ? new File([blob], fileName(car, activeStyle), { type: 'image/jpeg' }) : null;
  };

  const run = async (mode) => {
    if (!numbers.ok || busy) return;
    if (lockedNow) { setLimitHit('style'); return; }
    setBusy(true);
    try {
      const file = await makeFile();
      if (!file) return;
      if (mode === 'share' && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); onDownloaded?.(); } catch { /* closed the share sheet */ }
        return;
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url; a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast.success(t("loanPoster.posterSaved"));
      onDownloaded?.();
    } catch (e) {
      console.error('loan poster', e);
      toast.error(t("loanPoster.couldNotMakeThePoster2"));
    } finally {
      setBusy(false);
    }
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
    && (() => { try { return navigator.canShare({ files: [new File([''], 'x.jpg', { type: 'image/jpeg' })] }); } catch { return false; } })();

  const field = (label, value, set, { suffix, hint } = {}) => (
    <label style={{ display: 'block', minWidth: 0 }}>
      <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: S.sub, marginBottom: 6 }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', background: S.field, border: `1px solid ${S.fieldBorder}`, borderRadius: S.radius, padding: '0 12px' }}>
        {!suffix && <span style={{ color: S.faint, fontSize: 14, marginRight: 6 }}>RM</span>}
        <input
          inputMode="decimal" value={value}
          onChange={(e) => set(e.target.value.replace(/[^0-9.,]/g, ''))}
          style={{ flex: 1, minWidth: 0, background: 'none', border: 'none', outline: 'none', color: S.text, fontSize: 16, fontWeight: 700, padding: '11px 0' }}
        />
        {suffix && <span style={{ color: S.faint, fontSize: 14, marginLeft: 6 }}>{suffix}</span>}
      </div>
      {hint && <span style={{ display: 'block', fontSize: 11, color: S.faint, marginTop: 5 }}>{hint}</span>}
    </label>
  );

  const pill = (active, label, onClick) => (
    <button type="button" onClick={onClick}
      style={{ flex: 1, padding: '7px 0', fontSize: 12, fontWeight: 700, borderRadius: theme === 'premium' ? 999 : 8, cursor: 'pointer',
        border: `1px solid ${active ? S.onBorder : S.border}`,
        background: active ? S.onBg : (theme === 'premium' ? S.panel : 'transparent'), color: active ? S.onText : S.sub }}>
      {label}
    </button>
  );

  const pctChip = (pct) => {
    // % of the price AFTER the rebate (Live presenter rule)
    const p = Math.max(0, (Number(String(price).replace(/[^0-9.]/g, '')) || 0) - (Number(String(rebate).replace(/[^0-9.]/g, '')) || 0));
    const value = Math.round((p * pct) / 100 / 100) * 100;
    const active = p > 0 && Number(String(deposit).replace(/[^0-9.]/g, '')) === value;
    return (
      <button key={pct} type="button" onClick={() => setDeposit(String(value))} disabled={!p}
        style={{ padding: '4px 10px', fontSize: 11, fontWeight: 700, borderRadius: 999, cursor: p ? 'pointer' : 'default',
          border: `1px solid ${active ? S.onBorder : S.border}`,
          background: active ? S.onBg : (theme === 'premium' ? S.panel : 'transparent'), color: active ? S.onText : S.sub }}>
        {pct}%
      </button>
    );
  };

  return createPortal(
    <div onClick={onClose} className="xd-poster-wrap" style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 880, maxHeight: '94dvh', overflowY: 'auto', background: S.bg, color: S.text,
          borderRadius: `${S.sheetRadius}px ${S.sheetRadius}px 0 0`, border: `1px solid ${S.border}`, borderBottom: 'none', fontFamily: 'var(--xd-font-body)' }} className="xd-poster-sheet">
        <style>{`.xd-poster-sheet button, .xd-poster-sheet input { font-family: inherit; }
          /* The preview is sized by the SCREEN HEIGHT, so it is always seen whole without scrolling (owner,
             2026-11-29). Width follows the poster's own shape; object-fit keeps it undistorted if the
             width is ever clamped. Phone: a stack, preview first. Desktop: a wide pop-up, preview left and
             sticky, controls right. */
          .xd-poster-prev { --ph: min(58dvh, 560px); width: min(100%, calc(var(--ph) * var(--arn))); height: auto; aspect-ratio: var(--ar); object-fit: contain; display: block; }
          @media (min-width: 820px) {
            .xd-poster-wrap { align-items: center !important; padding: 16px; }
            .xd-poster-sheet { max-width: 1180px !important; border-radius: ${S.sheetRadius}px !important; border-bottom: 1px solid ${S.border} !important; }
            .xd-poster-body { flex-wrap: nowrap !important; }
            .xd-poster-prevcol { flex: 0 0 auto !important; align-self: flex-start; position: sticky; top: 76px; }
            .xd-poster-prev { --ph: min(calc(94dvh - 112px), 880px); width: calc(var(--ph) * var(--arn)); }
            .xd-poster-ctl { flex: 1 1 380px !important; }
          }`}</style>
        <div style={{ position: 'sticky', top: 0, zIndex: 1, background: S.bg, display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderBottom: `1px solid ${theme === 'premium' ? P.line : S.border}` }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{count > 1 ? t("loanPoster.comboHeading", { n: count }) : activeStyle === 'kiraan' ? t("loanPoster.loanPoster") : t("loanPoster.carPoster")}</p>
            <p style={{ margin: 0, fontSize: 12, color: S.sub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{posterTitle(car)}</p>
          </div>
          <button onClick={onClose} aria-label={t("loanPoster.close")} style={{ width: 34, height: 34, borderRadius: '50%', border: `1px solid ${S.border}`, background: theme === 'premium' ? S.panel : 'transparent', color: S.sub, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <X size={16} />
          </button>
        </div>

        {canCombo && (
          <div style={{ display: 'flex', gap: 6, padding: '12px 16px 0' }}>
            {pill(count === 1, t("loanPoster.comboOne"), () => setCount(1))}
            {COMBO_SIZES.map((n) => <React.Fragment key={n}>{pill(count === n, t("loanPoster.comboN", { n }), () => setCount(n))}</React.Fragment>)}
          </div>
        )}
        <div className="xd-poster-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 20, padding: 16 }}>
          {count > 1 ? (
            <ComboPosterPanel car={car} cars={cars} count={count} seller={seller} lang={lang} setLang={setLang} pageUrl={pageUrl}
              unlimited={unlimited} S={S} theme={theme} pill={pill} onUpgrade={onUpgrade} onClose={onClose} onDownloaded={onDownloaded}
              canShare={canShare} onClaimed={() => { if (quota && !quota.unlimited) setQuota((q) => ({ ...q, used: (q?.used || 0) + 1 })); }} />
          ) : (<>
          <div className="xd-poster-prevcol" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', justifyContent: 'center' }}>
            {numbers.ok ? (
              <canvas ref={previewRef} className="xd-poster-prev" style={{ '--ar': `${sty.w} / ${sty.h}`, '--arn': sty.w / sty.h, borderRadius: 10, background: '#fff', boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }} />
            ) : (
              <div className="xd-poster-prev" style={{ '--ar': `${sty.w} / ${sty.h}`, '--arn': sty.w / sty.h, borderRadius: 10, border: `1px dashed ${theme === 'premium' ? 'rgba(255,255,255,0.14)' : S.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center', color: S.sub, fontSize: 13 }}>
                {POSTER_ERRORS[numbers.error]}
              </div>
            )}
          </div>

          <div className="xd-poster-ctl" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: S.sub, marginBottom: 6 }}>{t("loanPoster.style")}</span>
              <div data-tour-id="poster-style" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {POSTER_STYLES.map((x) => {
                  const ok = styleAvailable(x.id, nPhotos);
                  const lock = styleLocked(x.id, unlimited);
                  return (
                    <button key={x.id} type="button" disabled={!ok} onClick={() => { setStyle(x.id); setLimitHit(false); }}
                      title={ok ? '' : t("loanPoster.needsPhotos", { n: x.minPhotos })}
                      style={{ flex: '1 1 70px', padding: '7px 0', fontSize: 12, fontWeight: 700, borderRadius: theme === 'premium' ? 999 : 8, cursor: ok ? 'pointer' : 'default', opacity: ok ? 1 : 0.4,
                        border: `1px solid ${activeStyle === x.id ? S.onBorder : S.border}`,
                        background: activeStyle === x.id ? S.onBg : (theme === 'premium' ? S.panel : 'transparent'), color: activeStyle === x.id ? S.onText : S.sub }}>
                      {x.name}{lock && <Lock size={10} style={{ marginLeft: 4, verticalAlign: -1 }} />}
                    </button>
                  );
                })}
              </div>
              {nPhotos < 3 && <span style={{ display: 'block', fontSize: 11, color: S.faint, marginTop: 5 }}>{t("loanPoster.storyNeeds3PhotosOn")}</span>}
            </div>
            {activeStyle === 'showroom' && (
              <>
                <div>
                  <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: S.sub, marginBottom: 6 }}>{t("loanPoster.colour")}</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {PALETTES.map((p) => (
                      <button key={p.id} type="button" aria-label={p.name} onClick={() => { setPalette(p.id); setLimitHit(false); }}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', fontSize: 12, fontWeight: 700, borderRadius: 999, cursor: 'pointer',
                          border: `1px solid ${palette === p.id ? S.onBorder : S.border}`, background: palette === p.id ? S.onBg : 'transparent', color: palette === p.id ? S.onText : S.sub }}>
                        <span style={{ width: 12, height: 12, borderRadius: '50%', background: p.accent, border: '1px solid rgba(255,255,255,0.3)' }} />{p.name}
                        {paletteLocked(p.id, unlimited) && <Lock size={10} />}
                      </button>
                    ))}
                  </div>
                </div>
                {ribbons.length > 1 && (
                  <div>
                    <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: S.sub, marginBottom: 6 }}>{t("loanPoster.ribbon")}</span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {ribbons.map((r) => (
                        <button key={r} type="button" onClick={() => setRibbon(r)}
                          style={{ padding: '6px 12px', fontSize: 12, fontWeight: 700, borderRadius: 999, cursor: 'pointer',
                            border: `1px solid ${ribbon === r ? S.onBorder : S.border}`, background: ribbon === r ? S.onBg : 'transparent', color: ribbon === r ? S.onText : S.sub }}>
                          {r === 'none' ? t("loanPoster.none") : RIBBON_TEXT[lang][r]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
            {activeStyle === 'story' && ribbons.length > 1 && (
              <div>
                <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: S.sub, marginBottom: 6 }}>{t("loanPoster.label")}</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {ribbons.map((r) => (
                    <button key={r} type="button" onClick={() => setRibbon(r)}
                      style={{ padding: '6px 12px', fontSize: 12, fontWeight: 700, borderRadius: 999, cursor: 'pointer',
                        border: `1px solid ${ribbon === r ? S.onBorder : S.border}`, background: ribbon === r ? S.onBg : 'transparent', color: ribbon === r ? S.onText : S.sub }}>
                      {r === 'none' ? t("loanPoster.forSale") : RIBBON_TEXT[lang][r]}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {canCut && (
              <div>
                <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: S.sub, marginBottom: 6 }}>{t("loanPoster.carPhoto")}</span>
                {cutBusy ? (
                  <p style={{ margin: 0, fontSize: 12, color: S.sub }}>{cutBusy}</p>
                ) : cut ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    {pill(!useCut, 'Whole photo', () => setUseCut(false))}
                    {pill(useCut, 'Car only', () => setUseCut(true))}
                  </div>
                ) : (
                  <button type="button" onClick={removeBackground}
                    style={{ width: '100%', padding: '9px 0', fontSize: 12, fontWeight: 700, borderRadius: theme === 'premium' ? 999 : 8, cursor: 'pointer', border: `1px solid ${S.border}`, background: theme === 'premium' ? S.panel : 'transparent', color: S.text }}>
                    {unlimited === false && <Lock size={11} style={{ marginRight: 5, verticalAlign: -1 }} />}{t("loanPoster.removeTheBackground")}
                  </button>
                )}
                {!cut && !cutBusy && <span style={{ display: 'block', fontSize: 11, color: S.faint, marginTop: 5 }}>{t("loanPoster.doneOnYourPhoneThe")}{t("loanPoster.firstTimeDownload", { mb: Math.round(CUTOUT_MODEL_BYTES / 1e6) })}</span>}
                {cutErr && <span style={{ display: 'block', fontSize: 11, color: S.accent, marginTop: 5 }}>{cutErr}</span>}
              </div>
            )}
            <div data-tour-id="poster-numbers" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {field('Car price', price, setPrice)}
            {/* Optional (owner, 2026-12-09: new-car advisors quote both). Blank = not on the poster. */}
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>{field(t('loanPoster.rebateOptional'), rebate, setRebate, { hint: t('loanPoster.rebateHint') })}</div>
              <div style={{ flex: 1, minWidth: 0 }}>{field(t('loanPoster.insuranceOptional'), insurance, setInsurance, { hint: t('loanPoster.insuranceHint') })}</div>
            </div>
            <div>
              {field('Deposit', deposit, setDeposit)}
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>{[10, 15, 20].map(pctChip)}</div>
            </div>
            <div>
              {field('Interest rate', rate, setRate, { suffix: '%', hint: basis === 'flat'
                ? 'Brochure (flat) rate: the monthly is worked out the lawful way, per tenure.'
                : 'EIR, the yearly rate banks must quote since June 2026.' })}
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                {pill(basis === 'eir', 'EIR', () => setBasis('eir'))}
                {pill(basis === 'flat', 'Flat', () => setBasis('flat'))}
              </div>
            </div>
            </div>
            <div>
              <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: S.sub, marginBottom: 6 }}>{t("loanPoster.posterLanguage")}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {pill(lang === 'ms', 'Bahasa Melayu', () => setLang('ms'))}
                {pill(lang === 'en', 'English', () => setLang('en'))}
              </div>
            </div>

            {limitHit ? (
              <div style={{ border: `1px solid ${S.border}`, borderRadius: S.radius, padding: 14, background: S.panel }}>
                <p style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}><Lock size={14} /> {limitHit === 'style' ? t("loanPoster.thisStyleIsPremium") : t("loanPoster.freeUsed", { n: LITE_POSTERS_PER_MONTH })}</p>
                <p style={{ margin: '0 0 12px', fontSize: 12, color: S.sub }}>{limitHit === 'style' ? t("loanPoster.freePostersUseKiraanOr") : t("loanPoster.carsYouAlreadyMadeA")}</p>
                {onUpgrade && (
                  <button onClick={() => { onClose(); onUpgrade(); }} style={{ width: '100%', padding: '11px 0', borderRadius: 10, border: 'none', background: S.accent, color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                    {t("loanPoster.seePremium")}
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button data-tour-id="poster-download" onClick={() => run('download')} disabled={!numbers.ok || busy}
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '12px 0', borderRadius: theme === 'premium' ? 999 : 10, border: 'none',
                    background: numbers.ok ? S.accent : 'rgba(220,38,38,0.3)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: numbers.ok && !busy ? 'pointer' : 'default' }}>
                  <Download size={15} /> {busy ? t("loanPoster.making") : t("loanPoster.downloadPoster")}
                </button>
                {canShare && (
                  <button onClick={() => run('share')} disabled={!numbers.ok || busy} aria-label={t("loanPoster.sharePoster")}
                    style={{ width: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: theme === 'premium' ? 999 : 10, border: `1px solid ${S.border}`, background: theme === 'premium' ? S.panel : 'transparent', color: S.text, cursor: numbers.ok && !busy ? 'pointer' : 'default' }}>
                    <Share2 size={16} />
                  </button>
                )}
              </div>
            )}

            {left !== null && !limitHit && (
              <p style={{ margin: 0, fontSize: 11, color: S.faint }}>
                {left} of {quota.limit || LITE_POSTERS_PER_MONTH} {t("loanPoster.freePostersLeftThisMonth")}
              </p>
            )}
            <p style={{ margin: 0, fontSize: 11, color: S.faint }}>
              {t("loanPoster.thePosterPrintsYourName")}{pageUrl ? t("loanPoster.andYourPageLink") : ''}.
            </p>
          </div>
          </>)}
        </div>
        {bottomInset > 0 && <div aria-hidden="true" style={{ height: bottomInset }} />}
      </div>
    </div>,
    document.body,
  );
}
