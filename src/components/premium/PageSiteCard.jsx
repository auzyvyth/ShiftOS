import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { premiumDark as PD } from '../../theme/tokens';
import {
  cleanSite, promoProblem, deliveryProblem, noteProblem, siteErrorText, myToday,
  PROMO_MAX, DELIVERY_MAX, PROMO_DAYS_MAX, NOTES_MAX, NOTE_MAX,
  lineProblem, faqProblem, rankProblem, HANDOVER_STARTERS, STEP_STARTERS,
  LIST_MAX, LINE_T_MAX, LINE_D_MAX, FAQ_MAX, FAQ_Q_MAX, FAQ_A_MAX, RANK_MAX, RANK_TITLE_MAX, BEST_MAX,
} from '../../utils/pageSite';
import HandoverPhotosCard from './HandoverPhotosCard';
import PagePreviewFrame from './PagePreviewFrame';
import ReconTopPicker from './ReconTopPicker';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { StepHead, TipRow, NextButton, StepPanel, stepId, STEP_ANCHOR, useStepContext } from './ProfileSteps';
import HandoverPreview from './HandoverPreview';
import { isStockCar } from '../../utils/reconPage';
import DateField from '../popups/DateField';
import SuggestInput from '../popups/SuggestInput';
import { showProblem } from '../../utils/showProblem';

// Premium Settings > Public Profile, steps 4 to 6 (PROFILE-STEPS): the look, delivered cars, page sections (PAGE-SITE 2). The seller types their
// promos of the month (each with an END DATE: it leaves the page by itself), the
// towns they deliver to (km + minutes, their own estimate), and picks the order
// of the page's sections and which are on. Loads and saves in its own query
// (like HeroPhotoCard / NicknameField), so the main Settings load and save can
// never fail because of it. Rules + words: src/utils/pageSite.js.

const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const RECON_HIDDEN = ['models', 'delivery', 'steps', 'book'];

// The typed blocks that wait for "Save page sections", each with the heading the seller sees over it.
const TYPED = [
  ['pageSite.promosOfTheMonth', ['promos']],
  ['pageSite.yourTakeOnEachModel', ['notes']],
  ['pageSite.deliveryToYourBuyerS', ['delivery']],
  ['pageSite.section.handover', ['handover']],
  ['pageSite.howBuyingWorksWithYou', ['steps']],
  ['pageSite.questionsBuyersAsk', ['faq']],
  ['pageSite.aboutMeBestSellersAnd', ['ranks', 'rankTitle', 'best']],
];
// Which box in a row the problem is about (the row's own key, carried on the input as data-f).
const BAD_FIELD = [[/model/i, 'model'], [/town/i, 'town'], [/title/i, 't'], [/question/i, 'q'], [/answer/i, 'a'], [/note/i, 'text'], [/month/i, 'm'], [/rank/i, 'n'], [/distance/i, 'km'], [/minutes/i, 'min'], [/price/i, 'price'], [/date|last day|can run/i, 'until']];
const badField = (text, row) => (/phone number/i.test(text)
  ? Object.keys(row).find((k) => /\d{8,}/.test(String(row[k] || '').replace(/[\s\-().+]/g, '')))
  : BAD_FIELD.find(([re]) => re.test(text))?.[1]);
// Same value whatever order the keys were written in (a patched draft appends keys at the end).
const stable = (v) => JSON.stringify(v ?? null, (_, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));

// LOOK-1 (owner, 2026-12-19: "it's all in 3 sections, merge everything, keep it in one place"): light/dark, the page
// colour, the page style and the top of the page (Big photo / Business card / Showroom) are ONE card here, the first
// thing this component draws. The colour picker and the top-of-page block are passed in (colorSlot, heroSlot) because
// they save elsewhere (profiles.brand_color, hero_url); light/dark and style stay in THIS component's state because
// set_my_page_site replaces the whole page_site, so a second editor of it would put old values back. `children`
// draw between the look card and the sections.
export default function PageSiteCard({ userId, slug, accent = '#DC2626', onAccent = '#fff', colorSlot = null, heroSlot = null, children = null, onDelivered }) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(undefined);        // undefined = loading
  const [draft, setDraft] = useState(null);
  const [notReady, setNotReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const [showStyle, setShowStyle] = useState(false);
  const [layoutMsg, setLayoutMsg] = useState(null); // { kind: 'busy' | 'ok' | 'bad', text }
  const layoutQueue = useRef(Promise.resolve());
  const [myModels, setMyModels] = useState([]);   // the seller's own model cards, to suggest names for a note
  const [hasStock, setHasStock] = useState(false); // a recon or used car with a photo: the Recon look draws its own top
  const [photos, setPhotos] = useState(null);      // handover photos, from HandoverPhotosCard (null = not read yet)
  const tabs = useStepContext();
  const today = myToday();

  useEffect(() => {
    let off = false;
    supabase.from('profiles').select('page_site').eq('id', userId).maybeSingle().then(({ data, error: e }) => {
      if (off) return;
      if (e) { setNotReady(true); setSaved(cleanSite(null)); setDraft(cleanSite(null)); return; }
      const s = cleanSite(data?.page_site);
      setSaved(s); setDraft(s);
    });
    // A model card = has a model id and is not a real unit (is_model_card exists only on the public view).
    supabase.from('car_listings').select('model').eq('dealer_id', userId).not('new_car_model_id', 'is', null).not('new_car_unit', 'is', true).limit(40).then(({ data }) => {
      if (!off && Array.isArray(data)) setMyModels([...new Set(data.map((r) => r.model).filter(Boolean))]);
    }, () => {});
    supabase.from('car_listings').select('condition, is_recon, new_car_model_id, images')
      .or(`dealer_id.eq.${userId},assigned_to.eq.${userId}`).in('status', ['available', 'reserved']).limit(60).then(({ data }) => {
        if (!off && Array.isArray(data)) setHasStock(data.some((c) => isStockCar(c) && Array.isArray(c.images) && c.images.some(Boolean)));
      }, () => {});
    return () => { off = true; };
  }, [userId]);

  const delivered = !!(saved?.handover?.length || photos?.length);
  // Say "nothing delivered" only once both were read; the photos are read when that tab is opened.
  const known = delivered || !!(saved && photos);
  useEffect(() => { if (known) onDelivered?.(delivered); }, [delivered, known]); // eslint-disable-line react-hooks/exhaustive-deps

  const unsaved = useMemo(() => (draft && saved
    ? TYPED.filter(([, keys]) => keys.some((k) => stable(draft[k]) !== stable(saved[k]))).map(([label]) => label)
    : []), [draft, saved]);
  if (!draft) {
    return ['look', 'delivered', 'sections'].includes(tabs.active)
      ? <div id={stepId(tabs.active)} style={{ ...STEP_ANCHOR, minHeight: 240, fontSize: 13, color: PD.textMuted }}>{t('profileSteps.loading')}</div>
      : null;
  }

  // The draft keeps raw typed rows (so a half-typed row survives); cleanSite drops the bad ones on save.
  const set = (patch) => { setDraft((d) => ({ ...d, ...patch })); setDone(false); setError(null); };
  const setPromo = (i, patch) => set({ promos: draft.promos.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const setNote = (i, patch) => set({ notes: draft.notes.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const setTown = (i, patch) => set({ delivery: { ...draft.delivery, items: draft.delivery.items.map((t, j) => (j === i ? { ...t, ...patch } : t)) } });
  // The order and the on/off switches SAVE ON TAP (owner, 2026-11-26: "this section doesn't save to the
  // page"). They used to wait for "Save page sections" at the very bottom of Settings, under every other
  // section's fields, so a seller moved a section, saw nothing happen on the page, and left. Only the
  // layout is written: it goes onto the SAVED value, so a half-typed promo below is never sent with it.
  const saveLayout = async (patch) => {
    const before = { order: draft.order, off: draft.off, mode: draft.mode, style: draft.style, heroHide: draft.heroHide, heroCover: draft.heroCover, heroStart: draft.heroStart, ringBrand: draft.ringBrand, handover: draft.handover };
    // Which card shows the saved/failed line: the look card (light/dark, style) or the sections list.
    const where = 'handover' in patch ? 'handover' : ('order' in patch || 'off' in patch) ? 'sections' : 'look';
    setDraft((d) => ({ ...d, ...patch }));
    setLayoutMsg({ kind: 'busy', where, text: t("pageSite.saving") });
    const next = cleanSite({ ...saved, order: draft.order, off: draft.off, mode: draft.mode, style: draft.style, heroHide: draft.heroHide, heroCover: draft.heroCover, heroStart: draft.heroStart, ringBrand: draft.ringBrand, ...patch });
    // One save at a time, in tap order, so a slow answer can never put an older layout back.
    const run = layoutQueue.current.then(() => supabase.rpc('set_my_page_site', { p_site: next }));
    layoutQueue.current = run.catch(() => {});
    const { error: e } = await run.catch((err) => ({ error: err }));
    if (e) {
      setDraft((d) => ({ ...d, ...before }));
      setLayoutMsg({ kind: 'bad', where, text: siteErrorText(e) });
      // The switch they tapped flips back, and the line saying why can be off screen: say it on top too.
      toast.error(t('pageSite.changeNotSaved'), { description: siteErrorText(e) });
      return;
    }
    setSaved(next); setNotReady(false);
    setLayoutMsg({ kind: 'ok', where, text: where === 'look' ? t("pageSite.lookSection.saved", { defaultValue: "Saved. Your page shows this now." }) : t("pageSite.savedYourPageShowsThis") });
  };
  // Recon never draws these four (SalesmanProfilePage reconIds), so their switches and editors are hidden with it.
  const recon = draft.style === 'recon';
  const shownOrder = recon ? draft.order.filter((id) => !RECON_HIDDEN.includes(id)) : draft.order;
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= shownOrder.length) return;
    const o = [...draft.order];
    const a = o.indexOf(shownOrder[i]); const b = o.indexOf(shownOrder[j]);
    [o[a], o[b]] = [o[b], o[a]];
    saveLayout({ order: o });
  };
  const toggle = (id) => saveLayout({ off: draft.off.includes(id) ? draft.off.filter((x) => x !== id) : [...draft.off, id] });

  // Each problem knows its block and row, so a refused save can take the seller straight to it. A block this
  // page does not draw is left out: there is nowhere to send them, and cleanSite drops a half-typed row.
  const hidden = [...(recon ? ['notes', 'delivery', 'steps'] : []), ...(myModels.length ? [] : ['notes'])];
  const checks = [
    ['promos', draft.promos, (p) => promoProblem(p, today)],
    ['notes', draft.notes, (x) => noteProblem(x)],
    ['delivery', draft.delivery.items, (x) => deliveryProblem(x)],
    ['handover', draft.handover, (x) => lineProblem(x)],
    ['steps', draft.steps, (x) => lineProblem(x)],
    ['faq', draft.faq, (x) => faqProblem(x)],
    ['ranks', draft.ranks, (x) => rankProblem(x)],
  ];
  const problems = checks.flatMap(([key, list, check]) => (hidden.includes(key) ? [] : list.map((row, i) => {
    const text = check(row);
    return text ? { key, i, row, text, label: `${t(TYPED.find(([, keys]) => keys.includes(key))[0])}: ${text}` } : null;
  }).filter(Boolean)));
  const goTo = (p) => showProblem(p.label, {
    at: `[data-row="${p.key}-${p.i}"]`, field: badField(p.text, p.row),
    prepare: () => tabs.show(p.key === 'handover' ? 'delivered' : 'sections'),
  });
  const setIn = (key, i, patch) => set({ [key]: draft[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const dropIn = (key, i) => set({ [key]: draft[key].filter((_, j) => j !== i) });
  const moveIn = (key, i, d) => {
    const a = [...draft[key]]; const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    set({ [key]: a });
  };

  const save = async () => {
    setError(null); setDone(false);
    if (problems.length) { setError(problems[0].label); goTo(problems[0]); return; }
    const next = cleanSite(draft);
    setBusy(true);
    const { error: e } = await supabase.rpc('set_my_page_site', { p_site: next });
    setBusy(false);
    if (e) { setError(siteErrorText(e)); toast.error(t('pageSite.changeNotSaved'), { description: siteErrorText(e) }); return; }
    setSaved(next); setDraft(next); setDone(true); setNotReady(false);
  };

  const card = { background: PD.card, borderRadius: PD.radius.card, padding: 18 };
  const h = { margin: 0, fontSize: 14, fontWeight: 700, color: PD.text };
  const hint = { margin: '4px 0 12px', fontSize: 12.5, lineHeight: 1.5, color: PD.textMuted };
  const input = { boxSizing: 'border-box', width: '100%', minWidth: 0, height: 44, padding: '0 12px', borderRadius: PD.radius.row, border: 'none', background: PD.raised, color: PD.text, fontFamily: 'inherit', fontSize: 14, outline: 'none' };
  const btn = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, padding: '0 16px', borderRadius: PD.radius.pill, border: 'none', fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' };
  const soft = { ...btn, background: PD.hover, color: PD.text };
  const icon = { ...btn, width: 44, padding: 0, background: PD.raised, color: PD.textSec };
  const row = { boxSizing: 'border-box', background: PD.raised, borderRadius: PD.radius.row, padding: 12, display: 'grid', gap: 8 };
  const sub = { margin: 0, fontSize: 13, fontWeight: 700, color: PD.text };
  const split = { borderTop: `1px solid ${PD.line || 'rgba(255,255,255,.08)'}`, paddingTop: 16 };
  // The real page in the preview reloads when what it draws from page_site changes (saved values only).
  const lookKey = JSON.stringify([saved?.mode || 'light', saved?.style || 'standard', saved?.heroHide || [], !!saved?.heroCover, saved?.heroStart || '', saved?.ringBrand || '']);
  const secMsg = layoutMsg?.where === 'sections' ? layoutMsg : null;
  const handMsg = layoutMsg?.where === 'handover' ? layoutMsg : null;
  // What the top-of-page block needs from here: page_site has one editor (this component).
  const heroCtx = {
    startLayout: draft.heroStart || null,
    siteBrand: draft.ringBrand || '',
    onLayout: (k) => saveLayout({ heroStart: k === 'stage' ? undefined : k }),
    onBrand: (brand) => saveLayout({ ringBrand: brand }),
    ownTop: draft.style === 'profile' ? 'profile' : recon && hasStock ? 'recon' : null,
  };

  // PAGE-SITE 3: a titled list the seller types (handover day, buying steps).
  const listCard = (L) => (
    <div key={L.key} style={card}>
      {L.head || (<><p style={h}>{L.title}</p>
      <p style={hint}>{L.hint}</p></>)}
          <div style={{ display: 'grid', gap: 10 }}>
            {draft[L.key].map((x, i) => {
              const pr = lineProblem(x);
              return (
                <div key={i} data-row={`${L.key}-${i}`} style={row}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto auto', gap: 8, alignItems: 'center' }}>
                    <span style={{ width: 26, textAlign: 'center', fontSize: 13, fontWeight: 700, color: PD.textMuted }}>{i + 1}</span>
                    <input data-f="t" aria-label={t("pageSite.title")} placeholder={t("pageSite.title")} maxLength={LINE_T_MAX} value={x.t || ''} onChange={(e) => setIn(L.key, i, { t: e.target.value })} style={input} />
                    <button type="button" aria-label={t("pageSite.moveUp")} disabled={i === 0} onClick={() => moveIn(L.key, i, -1)} style={{ ...icon, opacity: i === 0 ? 0.35 : 1 }}><ArrowUp size={16} /></button>
                    <button type="button" aria-label={t("pageSite.moveDown")} disabled={i === draft[L.key].length - 1} onClick={() => moveIn(L.key, i, 1)} style={{ ...icon, opacity: i === draft[L.key].length - 1 ? 0.35 : 1 }}><ArrowDown size={16} /></button>
                  </div>
                  <textarea data-f="d" aria-label={t("pageSite.whatItMeans")} placeholder={t("pageSite.oneLineOnWhatIt")} maxLength={LINE_D_MAX} rows={2} value={x.d || ''} onChange={(e) => setIn(L.key, i, { d: e.target.value })}
                    style={{ ...input, height: 'auto', padding: '10px 12px', resize: 'vertical', lineHeight: 1.45 }} />
                  {pr && <p style={{ margin: 0, fontSize: 12, color: PD.accentText }}>{pr}</p>}
                  <button type="button" onClick={() => dropIn(L.key, i)} style={{ ...soft, justifySelf: 'start', minHeight: 36 }}><Trash2 size={14} /> {t("pageSite.remove")}</button>
                </div>
              );
            })}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {draft[L.key].length < LIST_MAX && (
                <button type="button" onClick={() => set({ [L.key]: [...draft[L.key], { t: '', d: '' }] })} style={soft}><Plus size={14} /> {L.add}</button>
              )}
              {draft[L.key].length === 0 && (
                <button type="button" onClick={() => set({ [L.key]: L.starters.map((x) => ({ ...x })) })} style={soft}>{t("pageSite.startFromASampleThen")}</button>
              )}
            </div>
          </div>
      {L.foot}
    </div>
  );

  return (
    <>
      <StepPanel step="look">
      {/* LOOK-1: everything about how the page looks, in ONE card (see the note above the component). */}
      <div id="sp-look" style={{ ...card, display: 'grid', gap: 18 }}>
        <StepHead step="look" title={t("pageSite.lookSection.title", { defaultValue: "How your page looks" })} sub={t('profileSteps.lookSub')}
          tip={t("pageSite.lookSection.hint", { defaultValue: "Light or dark, your colour, the page style and the top of your page, all in one place." })} />
        {/* PAGE-DARK (owner, 2026-11-29): ONE switch. Your colour stays; saves on tap. */}
        <div>
          <p style={sub}>{t("pageSite.lookSection.theme", { defaultValue: "Light or dark" })}</p>
          <p style={hint}>{t("pageSite.pageLookHint", { defaultValue: "Light or dark for everyone who opens your page. Your colour stays the same in both." })}</p>
          <div role="radiogroup" aria-label={t("pageSite.lookSection.theme", { defaultValue: "Light or dark" })} style={{ display: 'flex', gap: 4, padding: 4, background: PD.raised, borderRadius: PD.radius.row, maxWidth: 360 }}>
            {[['light', t("pageSite.light", { defaultValue: "Light" })], ['dark', t("pageSite.dark", { defaultValue: "Dark" })]].map(([m, label]) => {
              const picked = (draft.mode === 'dark' ? 'dark' : 'light') === m;
              return (
                <button key={m} type="button" role="radio" aria-checked={picked} onClick={() => { if (!picked) saveLayout({ mode: m === 'dark' ? 'dark' : undefined }); }}
                  style={{ ...btn, flex: 1, minHeight: 40, borderRadius: 10, background: picked ? PD.text : 'transparent', color: picked ? PD.card : PD.textSec }}>{label}</button>
              );
            })}
          </div>
        </div>
        {colorSlot && <div style={split}>{colorSlot}</div>}
        {/* RECON-STYLE (owner, 2026-12-04): Standard | Recon | Profile. Saves on tap; the preview is the real page. */}
        <div style={split}>
          <p style={sub}>{t("pageSite.pageStyle", { defaultValue: "Page style" })}</p>
          <p style={hint}>{t("pageSite.pageStyleHint", { defaultValue: "Recon puts your own car photo at the top, shows your name and number proof first, and lists your recon and used cars as one ruled sheet with grade, mileage and origin." })}</p>
          <div role="radiogroup" aria-label={t("pageSite.pageStyle", { defaultValue: "Page style" })} style={{ display: 'flex', gap: 4, padding: 4, background: PD.raised, borderRadius: PD.radius.row, maxWidth: 360 }}>
            {[['standard', t("pageSite.styleStandard", { defaultValue: "Standard" })], ['recon', t("pageSite.styleRecon", { defaultValue: "Recon" })], ['profile', t("pageSite.styleProfile", { defaultValue: "Profile" })]].map(([m, label]) => {
              const picked = (draft.style === 'recon' || draft.style === 'profile' ? draft.style : 'standard') === m;
              return (
                <button key={m} type="button" role="radio" aria-checked={picked} onClick={() => { if (!picked) { if (!heroSlot) setShowStyle(true); saveLayout({ style: m === 'standard' ? undefined : m }); } }}
                  style={{ ...btn, flex: 1, minHeight: 40, borderRadius: 10, background: picked ? PD.text : 'transparent', color: picked ? PD.card : PD.textSec }}>{label}</button>
              );
            })}
          </div>
          {draft.style === 'recon' && (
            <ReconTopPicker userId={userId} hide={draft.heroHide || []} cover={!!draft.heroCover} onSave={(patch) => { if (!heroSlot) setShowStyle(true); saveLayout(patch); }} />
          )}
        </div>
        {layoutMsg?.where === 'look' && (
          <p role="status" style={{ margin: 0, fontSize: 12.5, fontWeight: 600,
            color: layoutMsg.kind === 'bad' ? (PD.danger || '#f87171') : layoutMsg.kind === 'ok' ? (PD.up || '#86efac') : PD.textMuted }}>
            {layoutMsg.text}
          </p>
        )}
        {/* The top of the page: Big photo / Business card / Showroom, the photo and the ONE preview of the real page,
            which reloads when light/dark or the style is saved. Without a heroSlot the old preview button stays. */}
        {heroSlot ? (
          <div style={split}>{typeof heroSlot === 'function' ? heroSlot(lookKey, heroCtx) : heroSlot}</div>
        ) : (
          <div style={split}>
            <button type="button" onClick={() => setShowStyle((v) => !v)} style={soft}>
              {showStyle ? t("pageSite.hidePreview", { defaultValue: "Hide preview" }) : t("pageSite.showPreview", { defaultValue: "Preview your page" })}
            </button>
            {showStyle && slug && (
              <div style={{ marginTop: 12 }}>
                <PagePreviewFrame slug={slug} view="phone" passive reloadKey={lookKey} />
                <p style={{ ...hint, marginBottom: 0 }}>{t("pageSite.previewNote", { defaultValue: "Recon shows once you have a recon car with a photo. Open your page to see it full size." })}</p>
              </div>
            )}
          </div>
        )}
      </div>
      {children}
      <NextButton to="delivered" label={t('profileSteps.next', { name: t('profileSteps.s5.title') })} />
      </StepPanel>
      {/* Step 5: delivered cars = the page's "Handover day" (the seller's list + photos with the buyer's consent). */}
      <StepPanel step="delivered">
        {listCard({
          key: 'handover', title: t("pageSite.handoverDayWhatTheBuyer"), starters: HANDOVER_STARTERS, add: 'Add a line',
          head: (
            <div style={{ display: 'grid', gap: 14, marginBottom: 14 }}>
              <StepHead step="delivered" title={t('profileSteps.s5.title')} sub={t('profileSteps.s5.sub')} tip={t('profileSteps.s5.tip')} />
              <TipRow tip={t("pageSite.whatYouDoWithEvery")}>
                <p style={sub}>{t("pageSite.handoverDayWhatTheBuyer")}</p>
              </TipRow>
            </div>
          ),
          foot: (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 10 }}>
              {(draft.handover.length > 0 || saved.handover.length > 0) && (
                <button type="button" className="lk-red" style={{ ...btn, background: undefined, color: '#fff' }}
                  disabled={handMsg?.kind === 'busy'}
                  onClick={() => {
                    const bad = problems.find((p) => p.key === 'handover');
                    if (bad) { setLayoutMsg({ kind: 'bad', where: 'handover', text: bad.text }); goTo({ ...bad, label: bad.text }); return; }
                    saveLayout({ handover: draft.handover });
                  }}>
                  {t('profileSteps.saveList')}
                </button>
              )}
              {handMsg && <span role="status" style={{ fontSize: 12.5, fontWeight: 600, color: handMsg.kind === 'bad' ? PD.accentText : handMsg.kind === 'ok' ? PD.up : PD.textMuted }}>{handMsg.kind === 'ok' ? t('profileSteps.listSaved') : handMsg.text}</span>}
            </div>
          ),
        })}
        <HandoverPhotosCard userId={userId} accent={accent} onAccent={onAccent} onRows={setPhotos} />
        <div style={{ ...card, display: 'grid', gap: 12 }}>
          <p style={sub}>{t('profileSteps.howLooks')}</p>
          {draft.off.includes('handover')
            ? <p style={{ ...hint, margin: 0 }}>{t('profileSteps.handoverOff')}</p>
            : <HandoverPreview lines={draft.handover} photos={photos || []} dark={draft.mode === 'dark' || draft.style === 'profile'} />}
          <NextButton to="sections" label={t('profileSteps.next', { name: t('profileSteps.s6.title') })} />
        </div>
      </StepPanel>
      <StepPanel step="sections" gap={12}>
      <div style={card}>
        <div style={{ marginBottom: 14 }}>
          <StepHead step="sections" title={t('profileSteps.s6.title')} sub={t('profileSteps.s6.sub')} tip={recon ? t('profileSteps.reconHidden') : null} />
        </div>
        <p style={h}>{t("pageSite.sectionsOnYourPage")}</p>
        <p style={hint}>{t("pageSite.theOrderBuyersScrollThrough")}</p>
        <div style={{ display: 'grid', gap: 8 }}>
          {shownOrder.map((id, i) => {
            const on = !draft.off.includes(id);
            return (
              <div key={id} style={{ ...row, gridTemplateColumns: 'minmax(0,1fr) auto auto auto', alignItems: 'center', padding: '8px 8px 8px 14px' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: on ? PD.text : PD.textMuted, overflowWrap: 'anywhere' }}>{t(`pageSite.section.${id}`)}</span>
                <button type="button" aria-label={t("pageSite.moveSectionUp", { name: t(`pageSite.section.${id}`) })} disabled={i === 0} onClick={() => move(i, -1)} style={{ ...icon, opacity: i === 0 ? 0.35 : 1 }}><ArrowUp size={16} /></button>
                <button type="button" aria-label={t("pageSite.moveSectionDown", { name: t(`pageSite.section.${id}`) })} disabled={i === shownOrder.length - 1} onClick={() => move(i, 1)} style={{ ...icon, opacity: i === shownOrder.length - 1 ? 0.35 : 1 }}><ArrowDown size={16} /></button>
                <button type="button" role="switch" aria-checked={on} aria-label={t("pageSite.sectionOnOff", { name: t(`pageSite.section.${id}`) })} onClick={() => toggle(id)}
                  style={{ ...btn, minHeight: 44, width: 64, background: on ? accent : PD.hover, color: on ? onAccent : PD.textSec }}>{on ? 'On' : t("pageSite.off")}</button>
              </div>
            );
          })}
        </div>
        <p role="status" style={{ margin: '10px 0 0', minHeight: 18, fontSize: 12.5, fontWeight: 600,
          color: secMsg?.kind === 'bad' ? (PD.danger || '#f87171') : secMsg?.kind === 'ok' ? (PD.up || '#86efac') : PD.textMuted }}>
          {secMsg ? secMsg.text : t("pageSite.changesHereSaveAsYou")}
        </p>
      </div>

      <div style={card}>
        <p style={h}>{t("pageSite.promosOfTheMonth")}</p>
        <p style={hint}>{t("pageSite.promoHint", { days: PROMO_DAYS_MAX })}</p>
        <div style={{ display: 'grid', gap: 10 }}>
          {draft.promos.map((p, i) => {
            const pr = promoProblem(p, today);
            return (
              <div key={i} data-row={`promos-${i}`} style={row}>
                <input data-f="model" aria-label={t("pageSite.model")} placeholder={t("pageSite.modelEGYaris1")} maxLength={40} value={p.model || ''} onChange={(e) => setPromo(i, { model: e.target.value })} style={input} />
                <input data-f="text" aria-label={t("pageSite.whatYouOffer")} placeholder={t("pageSite.whatYouOffer")} maxLength={80} value={p.text || ''} onChange={(e) => setPromo(i, { text: e.target.value })} style={input} />
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 8 }}>
                  <input data-f="price" aria-label={t("pageSite.fromPriceOptional")} placeholder={t("pageSite.fromRm")} inputMode="numeric" value={p.price ?? ''} onChange={(e) => setPromo(i, { price: e.target.value.replace(/\D/g, '').slice(0, 7) })} style={input} />
                  <DateField data-f="until" aria-label={t("pageSite.lastDay")} type="date" min={today} max={addDays(today, PROMO_DAYS_MAX)} value={p.until || ''} onChange={(e) => setPromo(i, { until: e.target.value })} style={{ ...input, colorScheme: 'dark' }} />
                </div>
                {pr && <p style={{ margin: 0, fontSize: 12, color: PD.accentText }}>{pr}</p>}
                <button type="button" onClick={() => set({ promos: draft.promos.filter((_, j) => j !== i) })} style={{ ...soft, justifySelf: 'start', minHeight: 36 }}><Trash2 size={14} /> {t("pageSite.remove")}</button>
              </div>
            );
          })}
          {draft.promos.length < PROMO_MAX && (
            <button type="button" onClick={() => set({ promos: [...draft.promos, { model: '', text: '', until: '' }] })} style={{ ...soft, justifySelf: 'start' }}><Plus size={14} /> {t("pageSite.addAPromo")}</button>
          )}
        </div>
      </div>

      {!recon && myModels.length > 0 && (
        <div style={card}>
          <p style={h}>{t("pageSite.yourTakeOnEachModel")}</p>
          <p style={hint}>{t("pageSite.oneLineBuyersReadUnder")}</p>
          <div style={{ display: 'grid', gap: 10 }}>
            {draft.notes.map((x, i) => {
              const pr = noteProblem(x);
              return (
                <div key={i} data-row={`notes-${i}`} style={row}>
                  <SuggestInput data-f="model" aria-label={t("pageSite.model")} options={myModels} placeholder={t("pageSite.model")} maxLength={40} value={x.model || ''} onChange={(e) => setNote(i, { model: e.target.value })} style={input} />
                  <textarea data-f="text" aria-label={t("pageSite.yourTake")} placeholder={t("pageSite.whyYouWouldPickIt")} maxLength={NOTE_MAX} rows={3} value={x.text || ''} onChange={(e) => setNote(i, { text: e.target.value })}
                    style={{ ...input, height: 'auto', padding: '10px 12px', resize: 'vertical', lineHeight: 1.45 }} />
                  <p style={{ margin: 0, fontSize: 11.5, color: PD.textMuted }}>{(x.text || '').length} / {NOTE_MAX}</p>
                  {pr && <p style={{ margin: 0, fontSize: 12, color: PD.accentText }}>{pr}</p>}
                  <button type="button" onClick={() => set({ notes: draft.notes.filter((_, j) => j !== i) })} style={{ ...soft, justifySelf: 'start', minHeight: 36 }}><Trash2 size={14} /> {t("pageSite.remove")}</button>
                </div>
              );
            })}
            {draft.notes.length < NOTES_MAX && (
              <button type="button" onClick={() => set({ notes: [...draft.notes, { model: '', text: '' }] })} style={{ ...soft, justifySelf: 'start' }}><Plus size={14} /> {t("pageSite.addANote")}</button>
            )}
          </div>
        </div>
      )}

      {!recon && <div style={card}>
        <p style={h}>{t("pageSite.deliveryToYourBuyerS")}</p>
        <p style={hint}>{t("pageSite.whereYouDeliverFromAnd")}</p>
        <input aria-label={t("pageSite.deliveringFrom")} placeholder={t("pageSite.deliveringFromEGKuala")} maxLength={40} value={draft.delivery.base} onChange={(e) => set({ delivery: { ...draft.delivery, base: e.target.value } })} style={{ ...input, marginBottom: 10 }} />
        <div style={{ display: 'grid', gap: 10 }}>
          {draft.delivery.items.map((town, i) => {
            const pr = deliveryProblem(town);
            return (
              <div key={i} data-row={`delivery-${i}`} style={row}>
                <input data-f="town" aria-label={t("pageSite.town")} placeholder={t("pageSite.townEGMarang")} maxLength={40} value={town.town || ''} onChange={(e) => setTown(i, { town: e.target.value })} style={input} />
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 8 }}>
                  <input data-f="km" aria-label={t("pageSite.distanceInKm")} placeholder={t("pageSite.distanceKm")} inputMode="numeric" value={town.km ?? ''} onChange={(e) => setTown(i, { km: e.target.value.replace(/\D/g, '').slice(0, 4) })} style={input} />
                  <input data-f="min" aria-label={t("pageSite.driveTimeInMinutes")} placeholder={t("pageSite.minutes")} inputMode="numeric" value={town.min ?? ''} onChange={(e) => setTown(i, { min: e.target.value.replace(/\D/g, '').slice(0, 4) })} style={input} />
                </div>
                {pr && <p style={{ margin: 0, fontSize: 12, color: PD.accentText }}>{pr}</p>}
                <button type="button" onClick={() => set({ delivery: { ...draft.delivery, items: draft.delivery.items.filter((_, j) => j !== i) } })} style={{ ...soft, justifySelf: 'start', minHeight: 36 }}><Trash2 size={14} /> {t("pageSite.remove")}</button>
              </div>
            );
          })}
          {draft.delivery.items.length < DELIVERY_MAX && (
            <button type="button" onClick={() => set({ delivery: { ...draft.delivery, items: [...draft.delivery.items, { town: '', km: '', min: '' }] } })} style={{ ...soft, justifySelf: 'start' }}><Plus size={14} /> {t("pageSite.addATown")}</button>
          )}
        </div>
      </div>}


      {!recon && listCard({ key: 'steps', title: t("pageSite.howBuyingWorksWithYou"), hint: t("pageSite.yourStopsFromTheFirst"), starters: STEP_STARTERS, add: 'Add a stop' })}

      <div style={card}>
        <p style={h}>{t("pageSite.questionsBuyersAsk")}</p>
        <p style={hint}>{t("pageSite.theQuestionsYouAnswerEvery")}</p>
        <div style={{ display: 'grid', gap: 10 }}>
          {draft.faq.map((x, i) => {
            const pr = faqProblem(x);
            return (
              <div key={i} data-row={`faq-${i}`} style={row}>
                <input data-f="q" aria-label={t("pageSite.question")} placeholder={t("pageSite.questionEGCanI")} maxLength={FAQ_Q_MAX} value={x.q || ''} onChange={(e) => setIn('faq', i, { q: e.target.value })} style={input} />
                <textarea data-f="a" aria-label={t("pageSite.yourAnswer")} placeholder={t("pageSite.yourAnswer")} maxLength={FAQ_A_MAX} rows={3} value={x.a || ''} onChange={(e) => setIn('faq', i, { a: e.target.value })}
                  style={{ ...input, height: 'auto', padding: '10px 12px', resize: 'vertical', lineHeight: 1.45 }} />
                {pr && <p style={{ margin: 0, fontSize: 12, color: PD.accentText }}>{pr}</p>}
                <button type="button" onClick={() => dropIn('faq', i)} style={{ ...soft, justifySelf: 'start', minHeight: 36 }}><Trash2 size={14} /> {t("pageSite.remove")}</button>
              </div>
            );
          })}
          {draft.faq.length < FAQ_MAX && (
            <button type="button" onClick={() => set({ faq: [...draft.faq, { q: '', a: '' }] })} style={{ ...soft, justifySelf: 'start' }}><Plus size={14} /> {t("pageSite.addAQuestion")}</button>
          )}
        </div>
      </div>

      <div style={card}>
        <p style={h}>{t("pageSite.aboutMeBestSellersAnd")}</p>
        <p style={hint}>{t("pageSite.shownUnderAboutMeYour")}</p>
        <div style={{ display: 'grid', gap: 10 }}>
          <input aria-label={t("pageSite.bestSellers")} placeholder={t("pageSite.bestSellersEGS70")} maxLength={BEST_MAX} value={draft.best} onChange={(e) => set({ best: e.target.value })} style={input} />
          <input aria-label={t("pageSite.rankingTitle")} placeholder={t("pageSite.rankingTitleEGTop")} maxLength={RANK_TITLE_MAX} value={draft.rankTitle} onChange={(e) => set({ rankTitle: e.target.value })} style={input} />
          {draft.ranks.map((x, i) => {
            const pr = rankProblem(x);
            return (
              <div key={i} data-row={`ranks-${i}`} style={{ ...row, gridTemplateColumns: 'minmax(0,1.7fr) minmax(0,.8fr) auto', alignItems: 'center' }}>
                <DateField data-f="m" aria-label={t("pageSite.month")} type="month" max={today.slice(0, 7)} value={x.m || ''} onChange={(e) => setIn('ranks', i, { m: e.target.value })} style={{ ...input, colorScheme: 'dark' }} />
                <input data-f="n" aria-label={t("pageSite.rank")} placeholder={t("pageSite.rankEG1")} inputMode="numeric" value={x.n ?? ''} onChange={(e) => setIn('ranks', i, { n: e.target.value.replace(/\D/g, '').slice(0, 2) })} style={input} />
                <button type="button" aria-label={t("pageSite.removeRanking")} onClick={() => dropIn('ranks', i)} style={icon}><Trash2 size={15} /></button>
                {pr && <p style={{ gridColumn: '1 / -1', margin: 0, fontSize: 12, color: PD.accentText }}>{pr}</p>}
              </div>
            );
          })}
          {draft.ranks.length < RANK_MAX && (
            <button type="button" onClick={() => set({ ranks: [...draft.ranks, { m: '', n: '' }] })} style={{ ...soft, justifySelf: 'start' }}><Plus size={14} /> {t("pageSite.addAMonthSRanking")}</button>
          )}
        </div>
      </div>

      {!recon && <p style={{ ...hint, margin: 0 }}>{t("pageSite.bookAVisitUsesThe")}</p>}

      {notReady && !error && <p style={{ margin: 0, fontSize: 12, color: PD.textMuted }}>{t("pageSite.savingTheseSectionsIsNot")}</p>}
      {error && <p role="alert" style={{ margin: 0, fontSize: 12.5, color: PD.accentText }}>{error}</p>}
      {/* Never a greyed button with no reason (owner, 2027-01-02): either everything is saved and we say so,
          or we name what is not saved and the button is live. */}
      {unsaved.length === 0 ? (
        <p role="status" style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: PD.up }}>
          {done ? t("pageSite.savedYourPageNowShows") : t("pageSite.allSaved")}
        </p>
      ) : (
        <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
          <p role="status" style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: PD.text }}>
            {t("pageSite.notSavedYet", { what: unsaved.map((k) => t(k)).join(', ') })}
          </p>
          <button type="button" className="lk-red" onClick={save} disabled={busy} style={{ ...btn, background: undefined, color: '#fff', opacity: busy ? 0.55 : 1 }}>{busy ? t("pageSite.saving") : t("pageSite.savePageSections")}</button>
        </div>
      )}
      <NextButton to="look" label={t('profileSteps.checkPage')} />
      </StepPanel>
    </>
  );
}
