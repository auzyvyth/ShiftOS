import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, X, Search } from 'lucide-react';
import { useModalHistory } from '../../hooks/useModalHistory';
import { supabase, publicClient } from '../../supabaseClient';
import { CAR_DATA } from '../../data/carData';
import { MY_STATES } from '../../utils/locations';
import { BODY_TYPES } from '../../config/marketplaceConfig';
import { NEW_CAR_BRANDS } from '../../utils/newCars';
import { findMeError, postName, postYears, postBudget, postPlace, postTags, NOTE_MAX } from '../../utils/findMe';
import { modelOptions, searchModels, optionLabel } from '../../utils/findMeSearch';
import { CarDrawing } from './shared';
import { trackEvent } from '../../utils/analytics';
import { photoToDataUrl, uploadFindMePhoto } from '../../utils/findMePhoto';
import BuyerAlertsGate from '../../components/findme/BuyerAlertsGate';
import Select from '../../components/popups/Select';

// The Find me form as big picture cards (FINDME-4, owner's pick "E", 2026-12-20).
// One question per screen; tapping a card answers it and moves on by itself.
// Same answers as the FINDME-3 form, posted the same way:
//   create_find_me_post (migration 20261221b, +p_car_photo in 20261221d) <- submit() below.
//   The DB checks every value.
// Used cars get one optional 'photo' step (FINDME-5): the picture waits in the draft as a small
// data URL and is uploaded on submit (src/utils/findMePhoto.js). New cars use the catalogue photo.
// Model + variant is ONE search box (src/utils/findMeSearch.js), owner's call.
// Guests can answer everything; the answers wait in localStorage (DRAFT_KEY) while they
// sign in, and FindMePage.jsx reopens this at the review screen (?post=1).
// FINDME-ALERTS (owner, 2026-12-25): "Hantar" first opens BuyerAlertsGate. The request posts only
// once notifications are on for this buyer on this device, or with a WhatsApp number instead
// (p_alert_whatsapp, migration 20270107a). No way to post a request nobody can be told about.

export const DRAFT_KEY = 'drevo-findme-draft-v1';
const DRAFT_TTL_MS = 6 * 60 * 60 * 1000;
const BLANK = {
  condition: null, brand: '', model: '', variant: '', minYear: '', maxYear: '', bodyType: null,
  pay: null, budget: '', otr: '', state: undefined, when: null, tradeIn: null, note: '', consent: false, showPhoto: false,
  photo: null, // data URL of the buyer's own car photo (used only), uploaded on submit
};

// LOAN-OTR (owner, 2026-12-20): a loan buyer also gives the car's on-the-road (OTR) budget, step 'otr'. It is saved
// as max_budget beside max_monthly (migration 20261222d keeps both), so a seller's loan check can start from it.
// The screens this buyer sees, in order. Years and the photo only for used; body type only
// with no model. One list, so answering (which can change it) and the progress bar agree.
const stepsFor = (f) => [
  'condition', 'brand', 'model', ...(f.condition === 'used' ? ['years'] : []), ...(f.model ? [] : ['body']),
  'pay', 'budget', ...(f.pay === 'loan' ? ['otr'] : []), 'when', 'state', 'trade', 'note', ...(f.condition === 'used' ? ['photo'] : []), 'review',
];
// Brand cards shown first for used cars; the rest sit behind "Jenama lain" (all of CAR_DATA).
const USED_TOP = ['Perodua', 'Proton', 'Honda', 'Toyota', 'Nissan', 'Mazda', 'Mitsubishi', 'BMW'];
const MONTHLY = [500, 700, 900, 1200, 1500];
const TOTAL = [50000, 80000, 120000, 200000, 300000];
const AUTO_NEXT_MS = 180; // long enough to see the card turn red before the next screen

// localStorage, not sessionStorage (AUTH-HOP, 2026-12-20): the sign-up email link opens a new
// tab (on Android, Gmail's own Chrome tab), and sessionStorage belongs to one tab only, so the
// answers were lost on the way back. Expires after DRAFT_TTL_MS; cleared once posted.
export function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (!d || Date.now() - d.at > DRAFT_TTL_MS) return null;
    return d;
  } catch { return null; }
}
const saveDraft = (f, step) => {
  const put = (ff) => localStorage.setItem(DRAFT_KEY, JSON.stringify({ f: { ...ff, consent: false }, step, at: Date.now() }));
  try { put(f); } catch {
    try { put({ ...f, photo: null }); } catch { /* private mode */ } // storage full: keep the answers, drop the photo
  }
};
export const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY); sessionStorage.removeItem(DRAFT_KEY); } catch { /* private mode */ } };

function useNewCarCatalogue(enabled) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!enabled || rows) return undefined;
    let alive = true;
    publicClient.from('new_car_models').select('brand, model, variant').eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(({ data }) => { if (alive) setRows(data || []); });
    return () => { alive = false; };
  }, [enabled, rows]);
  return rows || [];
}

const rm = (n) => `RM${Number(n).toLocaleString('en-MY')}`;

function Card({ on, onClick, children, low }) {
  return <button type="button" className={`fmw-card${low ? ' low' : ''}${on ? ' on' : ''}`} aria-pressed={!!on} onClick={onClick}>{children}</button>;
}

// The optional car photo: pick one, see it, change or remove it. Kept as a small data URL.
export function PhotoPicker({ value, onChange, t, busy = false }) {
  const [err, setErr] = useState('');
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    try { onChange(await photoToDataUrl(file)); } catch { setErr(t('fm.photoFailed')); }
  };
  return (
    <>
      <p style={{ margin: '0 0 12px', fontSize: 14, color: '#4b515b' }}>{t('fm.photoHelp')}</p>
      {value && <img src={value} alt="" className="fmw-photo" />}
      <label className="fm-btn" style={{ width: '100%', marginTop: value ? 12 : 0, cursor: busy ? 'default' : 'pointer' }}>
        {value ? t('fm.photoChange') : t('fm.photoPick')}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={pick} style={{ display: 'none' }} />
      </label>
      {value && <button type="button" className="fmw-skip" onClick={() => onChange(null)}>{t('fm.photoRemove')}</button>}
      {err && <p role="alert" className="fmw-err">{err}</p>}
    </>
  );
}

// One field for model + variant. Suggestions come from the brand the buyer just picked.
function ModelStep({ f, catalogue, onPick, t }) {
  const [q, setQ] = useState(f.variant ? `${f.model} ${f.variant}` : f.model || '');
  const options = useMemo(() => modelOptions({
    condition: f.condition, brand: f.brand, catalogue, usedModels: CAR_DATA[f.brand] || [],
  }), [f.condition, f.brand, catalogue]);
  const hits = searchModels(options, q);
  const typed = q.trim();
  const exact = hits.some((o) => optionLabel(o).toLowerCase() === typed.toLowerCase());
  return (
    <>
      <div style={{ position: 'relative' }}>
        <Search size={18} color="#6b7280" style={{ position: 'absolute', left: 14, top: 17 }} aria-hidden />
        <input className="fmw-field" style={{ paddingLeft: 42 }} value={q} autoFocus
          onChange={(e) => setQ(e.target.value.slice(0, 80))} aria-label={t('fm.qModel', { brand: f.brand })}
          placeholder={f.condition === 'new' ? t('fm.modelPhNew') : t('fm.modelPhUsed')} />
      </div>
      <div className="fmw-list">
        {hits.map((o) => (
          <button type="button" key={optionLabel(o)} className="fmw-opt" onClick={() => onPick(o.model, o.variant || '')}>
            {o.variant ? <><b>{o.model}</b> {o.variant}</>
              : f.condition === 'new' ? <>{t('fm.allVariantsOf')} <b>{o.model}</b></> : <b>{o.model}</b>}
          </button>
        ))}
        {typed && !exact && (
          <button type="button" className="fmw-opt muted" onClick={() => onPick(typed.slice(0, 60), '')}>
            {t('fm.useTyped', { text: typed })}
          </button>
        )}
      </div>
      <button type="button" className="fmw-skip" onClick={() => onPick('', '')}>{t('fm.skipModel')}</button>
    </>
  );
}

export default function FindMeWizard({ start, viewer, onClose, onNeedSignIn, onPosted }) {
  const { t } = useTranslation();
  useModalHistory(true, onClose);
  const [f, setF] = useState(() => ({ ...BLANK, ...(start?.f || {}) }));
  const [step, setStep] = useState(start?.step || null); // a step KEY, not an index
  const [moreBrands, setMoreBrands] = useState(false);
  const [brandQ, setBrandQ] = useState('');
  const [customYears, setCustomYears] = useState(false);
  const maxYearRef = useRef(null); // picking "Year from" opens "Year to" (Select `thenOpen`)
  const [otherBudget, setOtherBudget] = useState(false);
  const [otherOtr, setOtherOtr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [gate, setGate] = useState(false);
  // false once the database has said it does not know p_alert_whatsapp (20270107a not applied yet).
  const [waReady, setWaReady] = useState(true);
  const isNew = f.condition === 'new';
  const catalogue = useNewCarCatalogue(isNew);

  const steps = useMemo(() => stepsFor(f), [f.condition, f.model, f.pay]); // eslint-disable-line react-hooks/exhaustive-deps -- f.pay: loan adds the OTR step
  const firstOpen = useMemo(() => (f.condition ? (f.brand ? (f.model ? 'pay' : 'model') : 'brand') : 'condition'), []); // eslint-disable-line react-hooks/exhaustive-deps
  const key = steps.includes(step) ? step : firstOpen;
  const idx = steps.indexOf(key);

  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);
  useEffect(() => { if (f.condition) saveDraft(f, key); }, [f, key]);
  useEffect(() => { setErr(''); }, [key]);

  const go = (k) => { setStep(k); document.querySelector('.fmw-body')?.scrollTo(0, 0); };
  const next = (patchedSteps = steps) => { const i = patchedSteps.indexOf(key); go(patchedSteps[Math.min(i + 1, patchedSteps.length - 1)]); };
  const back = () => (idx <= 0 ? onClose() : go(steps[idx - 1]));
  // Answer and move on. The step list can change with the answer (model -> no body step),
  // so the next screen is worked out from the answer, not from the old list.
  const answer = (patch) => {
    const nf = { ...f, ...patch };
    setF(nf);
    setTimeout(() => next(stepsFor(nf)), AUTO_NEXT_MS);
  };

  const brands = isNew
    ? NEW_CAR_BRANDS.filter((b) => !catalogue.length || catalogue.some((r) => r.brand === b))
    : USED_TOP;
  const allUsed = Object.keys(CAR_DATA).sort();
  const thisYear = new Date().getFullYear();
  const budgetKind = f.pay === 'loan' ? 'monthly' : 'cash';

  const submit = async () => {
    if (!f.consent) { setErr(t('fm.consentNeeded')); return; }
    if (!viewer.isBuyer) { saveDraft(f, 'review'); onNeedSignIn(); return; }
    saveDraft(f, 'review'); // an unblock in site settings reloads the page; ?post=1 brings this back
    setErr('');
    setGate(true);
  };

  // Called by BuyerAlertsGate only: notifications are on, or `whatsapp` is the buyer's number.
  const post = async ({ whatsapp } = {}) => {
    setGate(false);
    setBusy(true); setErr('');
    const amount = f.budget ? Number(f.budget) : null;
    // The photo goes up first; if it can't (no bucket yet, bad network) the request is still
    // posted without it, and the buyer can add it later on the request page.
    const photoPath = !isNew && f.photo ? await uploadFindMePhoto(f.photo) : null;
    const args = {
      p_brand: f.brand, p_model: f.model || null,
      p_min_year: !isNew && f.minYear ? Number(f.minYear) : null, p_max_year: !isNew && f.maxYear ? Number(f.maxYear) : null,
      p_max_budget: budgetKind === 'cash' ? amount : (f.otr ? Number(f.otr) : null), p_state: f.state || null, p_note: f.note.trim() || null,
      p_contact_consent: f.consent, p_show_photo: f.showPhoto,
      p_condition: f.condition, p_variant: isNew && f.variant ? f.variant : null,
      p_max_monthly: budgetKind === 'monthly' ? amount : null,
      p_pay_method: f.pay, p_buy_when: f.when, p_trade_in: f.tradeIn,
      p_body_type: !f.model ? f.bodyType : null,
      ...(whatsapp ? { p_alert_whatsapp: whatsapp } : {}),
    };
    let { data, error } = await supabase.rpc('create_find_me_post', photoPath ? { ...args, p_car_photo: photoPath } : args);
    // Before migration 20270107a the function has no p_alert_whatsapp. Never post without it: a request
    // nobody can be told about is the thing the gate exists to stop. Say so and offer notifications.
    if (error && whatsapp && /PGRST202|p_alert_whatsapp/i.test(`${error.code} ${error.message}`)) {
      setBusy(false); setWaReady(false); setErr(t('fm.alerts.waNotReady'));
      return;
    }
    // Before migration 20261221d the function has no p_car_photo: post without the photo.
    if (error && photoPath && /PGRST202|p_car_photo/i.test(`${error.code} ${error.message}`)) {
      ({ data, error } = await supabase.rpc('create_find_me_post', args));
    }
    setBusy(false);
    if (error) { setErr(findMeError(error)); return; }
    clearDraft();
    // MKT-OVERVIEW: a Find me request sent, counted per page, channel and share tag in the Console.
    trackEvent(null, 'enquiry', { metadata: { source: 'find_me', brand: f.brand || null, condition: f.condition || null } });
    onPosted(data);
  };

  // What sellers will see, built with the same helpers as the board (src/utils/findMe.js).
  const preview = {
    brand: f.brand, model: f.model || null, variant: f.variant || null, condition: f.condition, body_type: f.bodyType,
    min_year: f.minYear ? Number(f.minYear) : null, max_year: f.maxYear ? Number(f.maxYear) : null,
    max_budget: budgetKind === 'cash' ? (f.budget ? Number(f.budget) : null) : (f.otr ? Number(f.otr) : null),
    max_monthly: budgetKind === 'monthly' && f.budget ? Number(f.budget) : null,
    state: f.state || null, pay_method: f.pay, buy_when: f.when, trade_in: f.tradeIn,
  };

  let q; let body; let foot = null;
  switch (key) {
    case 'condition':
      q = t('fm.condTitle');
      body = (
        <div className="fmw-grid one">
          <Card on={f.condition === 'new'} onClick={() => answer({ condition: 'new', brand: '', model: '', variant: '', minYear: '', maxYear: '' })}>
            <CarDrawing color="#dc2626" size={64} />{t('fm.cardNew')}<small>{t('fm.cardNewSub')}</small></Card>
          <Card on={f.condition === 'used'} onClick={() => answer({ condition: 'used', brand: '', model: '', variant: '' })}>
            <CarDrawing color="#374151" size={64} />{t('fm.cardUsed')}<small>{t('fm.cardUsedSub')}</small></Card>
        </div>
      );
      break;
    case 'brand': {
      q = t('fm.qBrand');
      const list = allUsed.filter((b) => b.toLowerCase().includes(brandQ.trim().toLowerCase()));
      body = (
        <>
          <div className="fmw-grid">
            {brands.map((b) => (
              <Card key={b} low on={f.brand === b} onClick={() => answer({ brand: b, model: '', variant: '' })}>{b}</Card>
            ))}
          </div>
          {!isNew && (moreBrands ? (
            <>
              <input className="fmw-field" style={{ marginTop: 14 }} value={brandQ} autoFocus placeholder={t('fm.brandSearch')}
                aria-label={t('fm.brandSearch')} onChange={(e) => setBrandQ(e.target.value)} />
              <div className="fmw-list">
                {list.map((b) => <button type="button" key={b} className="fmw-opt" onClick={() => answer({ brand: b, model: '', variant: '' })}>{b}</button>)}
              </div>
            </>
          ) : <button type="button" className="fmw-skip" onClick={() => setMoreBrands(true)}>{t('fm.otherBrand')}</button>)}
        </>
      );
      break;
    }
    case 'model':
      q = isNew ? t('fm.qModel', { brand: f.brand }) : t('fm.qModelUsed', { brand: f.brand });
      body = <ModelStep f={f} catalogue={catalogue} t={t} onPick={(model, variant) => answer({ model, variant, ...(model ? { bodyType: null } : {}) })} />;
      break;
    case 'years':
      q = t('fm.qYears');
      body = customYears ? (
        <div className="fmw-grid">
          {[['minYear', t('fm.yearFrom')], ['maxYear', t('fm.yearTo')]].map(([k, lbl]) => (
            <label key={k} style={{ fontSize: 13, fontWeight: 600 }}>{lbl}
              <Select ref={k === 'maxYear' ? maxYearRef : null} thenOpen={k === 'minYear' ? maxYearRef : undefined}
                className="fmw-field" style={{ marginTop: 6 }} value={f[k]} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value }))}>
                <option value="">{t('fm.any')}</option>
                {Array.from({ length: 30 }, (_, i) => thisYear - i).map((y) => <option key={y} value={y}>{y}</option>)}
              </Select>
            </label>
          ))}
        </div>
      ) : (
        <>
          <div className="fmw-grid">
            {[thisYear - 2, thisYear - 5, thisYear - 8].map((y) => (
              <Card key={y} low on={Number(f.minYear) === y && !f.maxYear} onClick={() => answer({ minYear: String(y), maxYear: '' })}>{t('fm.yearFromPlus', { y })}</Card>
            ))}
            <Card low on={!f.minYear && !f.maxYear && f.condition} onClick={() => answer({ minYear: '', maxYear: '' })}>{t('fm.yearAny')}</Card>
          </div>
          <button type="button" className="fmw-skip" onClick={() => setCustomYears(true)}>{t('fm.yearCustom')}</button>
        </>
      );
      if (customYears) {
        const bad = f.minYear && f.maxYear && Number(f.minYear) > Number(f.maxYear);
        foot = <button type="button" className="fm-btn red" disabled={bad} onClick={() => next()}>{bad ? t('fm.yearOrder') : t('fm.next')}</button>;
      }
      break;
    case 'body':
      q = t('fm.qBody');
      body = (
        <>
          <div className="fmw-grid">
            {BODY_TYPES.map((b) => (
              <Card key={b} on={f.bodyType === b} onClick={() => answer({ bodyType: b })}><CarDrawing kind={b} size={64} />{t(`fm.body.${b}`, { defaultValue: b })}</Card>
            ))}
          </div>
          <button type="button" className="fmw-skip" onClick={() => answer({ bodyType: null })}>{t('fm.notSure')}</button>
        </>
      );
      break;
    case 'pay':
      q = t('fm.payTitle');
      body = (
        <>
          <div className="fmw-grid">
            <Card on={f.pay === 'cash'} onClick={() => answer({ pay: 'cash', budget: f.pay === 'cash' ? f.budget : '' })}>{t('fm.payCash')}<small>{t('fm.payCashSub')}</small></Card>
            <Card on={f.pay === 'loan'} onClick={() => answer({ pay: 'loan', budget: f.pay === 'loan' ? f.budget : '' })}>{t('fm.payLoan')}<small>{t('fm.payLoanSub')}</small></Card>
          </div>
          <button type="button" className="fmw-skip" onClick={() => answer({ pay: null })}>{t('fm.skip')}</button>
        </>
      );
      break;
    case 'budget': {
      q = budgetKind === 'monthly' ? t('fm.qBudgetMonthly') : t('fm.qBudgetTotal');
      const picks = budgetKind === 'monthly' ? MONTHLY : TOTAL;
      const n = Number(f.budget);
      const bad = otherBudget && f.budget && (budgetKind === 'monthly' ? (n < 100 || n > 20000) : (n < 1000 || n > 10000000));
      body = (
        <>
          <div className="fmw-grid">
            {picks.map((v) => (
              <Card key={v} low on={!otherBudget && n === v} onClick={() => { setOtherBudget(false); answer({ budget: String(v) }); }}>
                {budgetKind === 'monthly' ? t('fm.perMonth', { amount: rm(v) }) : rm(v)}
              </Card>
            ))}
            <Card low on={otherBudget} onClick={() => { setOtherBudget(true); setF((s) => ({ ...s, budget: '' })); }}>{t('fm.otherAmount')}</Card>
          </div>
          {otherBudget && (
            <input className="fmw-field" style={{ marginTop: 14 }} inputMode="numeric" autoFocus value={f.budget}
              aria-label={q} placeholder={budgetKind === 'monthly' ? t('fm.monthlyPh') : t('fm.budgetPh')}
              onChange={(e) => setF((s) => ({ ...s, budget: e.target.value.replace(/\D/g, '').slice(0, 8) }))} />
          )}
          {bad && <p className="fmw-err">{budgetKind === 'monthly' ? t('fm.err.invalid_monthly') : t('fm.err.invalid_budget')}</p>}
          <button type="button" className="fmw-skip" onClick={() => { setOtherBudget(false); answer({ budget: '' }); }}>{t('fm.skip')}</button>
        </>
      );
      if (otherBudget) foot = <button type="button" className="fm-btn red" disabled={!f.budget || bad} onClick={() => next()}>{t('fm.next')}</button>;
      break;
    }
    case 'otr': {
      // LOAN-OTR: the car's on-the-road price the loan buyer has in mind. Same cards as the cash budget.
      q = t('fm.qOtr');
      const n = Number(f.otr);
      const bad = otherOtr && f.otr && (n < 1000 || n > 10000000);
      body = (
        <>
          <p className="fmw-sub">{t('fm.qOtrSub')}</p>
          <div className="fmw-grid">
            {TOTAL.map((v) => (
              <Card key={v} low on={!otherOtr && n === v} onClick={() => { setOtherOtr(false); answer({ otr: String(v) }); }}>{rm(v)}</Card>
            ))}
            <Card low on={otherOtr} onClick={() => { setOtherOtr(true); setF((s) => ({ ...s, otr: '' })); }}>{t('fm.otherAmount')}</Card>
          </div>
          {otherOtr && (
            <input className="fmw-field" style={{ marginTop: 14 }} inputMode="numeric" autoFocus value={f.otr}
              aria-label={q} placeholder={t('fm.budgetPh')}
              onChange={(e) => setF((s) => ({ ...s, otr: e.target.value.replace(/\D/g, '').slice(0, 8) }))} />
          )}
          {bad && <p className="fmw-err">{t('fm.err.invalid_budget')}</p>}
          <button type="button" className="fmw-skip" onClick={() => { setOtherOtr(false); answer({ otr: '' }); }}>{t('fm.skip')}</button>
        </>
      );
      if (otherOtr) foot = <button type="button" className="fm-btn red" disabled={!f.otr || bad} onClick={() => next()}>{t('fm.next')}</button>;
      break;
    }
    case 'when':
      q = t('fm.whenTitle');
      body = (
        <>
          <div className="fmw-grid one">
            {[['this_month', t('fm.whenThisMonth')], ['3_months', t('fm.when3Months')], ['looking', t('fm.whenLooking')]].map(([v, lbl]) => (
              <Card key={v} low on={f.when === v} onClick={() => answer({ when: v })}>{lbl}</Card>
            ))}
          </div>
          <button type="button" className="fmw-skip" onClick={() => answer({ when: null })}>{t('fm.skip')}</button>
        </>
      );
      break;
    case 'state':
      q = t('fm.qState');
      body = (
        <div className="fmw-grid three">
          <Card low on={f.state === ''} onClick={() => answer({ state: '' })}>{t('fm.anywhere')}</Card>
          {MY_STATES.map((s) => <Card key={s} low on={f.state === s} onClick={() => answer({ state: s })}>{s}</Card>)}
        </div>
      );
      break;
    case 'trade':
      q = t('fm.tradeTitle');
      body = (
        <>
          <div className="fmw-grid">
            <Card on={f.tradeIn === true} onClick={() => answer({ tradeIn: true })}>{t('fm.yes')}</Card>
            <Card on={f.tradeIn === false} onClick={() => answer({ tradeIn: false })}>{t('fm.no')}</Card>
          </div>
          <button type="button" className="fmw-skip" onClick={() => answer({ tradeIn: null })}>{t('fm.skip')}</button>
        </>
      );
      break;
    case 'note':
      q = t('fm.qNote');
      body = (
        <>
          <textarea className="fmw-field" rows={4} maxLength={NOTE_MAX} style={{ resize: 'vertical' }} value={f.note}
            aria-label={q} placeholder={t('fm.notePh')} onChange={(e) => setF((s) => ({ ...s, note: e.target.value }))} />
          <p style={{ margin: '6px 0 0', fontSize: 12, color: '#6b7280', textAlign: 'right' }}>{f.note.length}/{NOTE_MAX}</p>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: '#6b7280' }}>{t('fm.noteHidden')}</p>
        </>
      );
      foot = <button type="button" className="fm-btn red" onClick={() => next()}>{f.note.trim() ? t('fm.next') : t('fm.skip')}</button>;
      break;
    case 'photo':
      q = t('fm.qPhoto');
      body = <PhotoPicker value={f.photo} onChange={(photo) => setF((s) => ({ ...s, photo }))} t={t} />;
      foot = <button type="button" className="fm-btn red" onClick={() => next()}>{f.photo ? t('fm.next') : t('fm.skip')}</button>;
      break;
    default: { // review
      q = t('fm.qReview');
      const years = postYears(preview);
      body = (
        <>
          <div className="fm-panel">
            <p className="fmw-step" style={{ margin: 0 }}>{t('fm.reviewLabel')}</p>
            {f.photo && !isNew && <img src={f.photo} alt="" className="fmw-photo" style={{ margin: '8px 0' }} />}
            <p style={{ margin: '4px 0 8px', fontSize: 19, fontWeight: 700 }}>{postName(preview)}</p>
            {postTags(preview).map((tg, i) => <span key={tg} className={`fm-tag${i === 0 && f.when === 'this_month' ? ' hot' : ''}`}>{tg}</span>)}
            <dl className="fm-spec">
              {years && <><dt>{t('fm.specYears')}</dt><dd>{years}</dd></>}
              <dt>{t('fm.specBudget')}</dt><dd>{postBudget(preview)}</dd>
              <dt>{t('fm.specPlace')}</dt><dd>{postPlace(preview)}</dd>
              {f.note.trim() && <><dt>{t('fm.specNote')}</dt><dd>{f.note.trim()}</dd></>}
            </dl>
          </div>
          <label className="fmw-check">
            <input type="checkbox" checked={f.consent} onChange={(e) => setF((s) => ({ ...s, consent: e.target.checked }))} />
            <span>{t('fm.consent')}</span>
          </label>
          <label className="fmw-check">
            <input type="checkbox" checked={f.showPhoto} onChange={(e) => setF((s) => ({ ...s, showPhoto: e.target.checked }))} />
            <span>{t('fm.showPhoto')}</span>
          </label>
          {err && <p role="alert" className="fmw-err">{err}</p>}
        </>
      );
      foot = <button type="button" className="fm-btn red" disabled={busy} onClick={submit}>{busy ? t('fm.posting') : t('fm.submit')}</button>;
    }
  }

  return createPortal(
    // "fm" as well as "fmw": the form is portalled to <body>, outside the page's .fm wrapper,
    // and .fm-btn reads its colours from .fm's variables. Without it the Next / Send button
    // drew white on white with no border, invisible (owner found it on staging, 20 Dec).
    <div className="fm fmw" role="dialog" aria-label={t('fm.formTitle')}>
      <div className="fmw-top">
        <button type="button" className="fmw-icon" onClick={back} aria-label={t('fm.back')}><ArrowLeft size={20} /></button>
        <div className="fmw-prog" aria-hidden><i style={{ width: `${Math.round(((idx + 1) / steps.length) * 100)}%` }} /></div>
        <button type="button" className="fmw-icon" onClick={onClose} aria-label={t('fm.close')}><X size={20} /></button>
      </div>
      <div className="fmw-body">
        <div className="fmw-in">
          <p className="fmw-step">{t('fm.progress', { n: idx + 1, total: steps.length })}</p>
          <h2 className="fmw-q">{q}</h2>
          {body}
        </div>
      </div>
      {foot && <div className="fmw-foot">{foot}</div>}
      {gate && <BuyerAlertsGate userId={viewer.user?.id} waReady={waReady} onPass={post} onClose={() => setGate(false)} />}
    </div>,
    document.body,
  );
}
