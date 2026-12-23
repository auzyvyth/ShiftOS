import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Check } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useTrackedRect } from '../../hooks/useTrackedRect';
import { useModalHistory } from '../../hooks/useModalHistory';
import { markNewsSeen, seenOnDevice, logNewsStep } from './newsSeen';
import { NEWS_ID, SEEN_KEY, STEP_TOTAL, STEP_NO, myDay, practiceCar, practiceCars, isPracticeModel, defaultVariant, practiceName, shouldOffer, guideStep } from '../../utils/loanCheckNews';
import { useCardVariants } from '../newcar/LeadVariantPick';

// NEWS-4 (owner, 2026-12-13): "Meet Loan check link". Standalone Premium only.
// The seller tries the link on THEMSELVES: a practice lead with their own name
// and number on one of their cars (a used car, or a new-car model card with one
// variant picked, owner 2026-12-16), they send it, open it, answer as the
// buyer, and watch the result land on the card. Rules: utils/loanCheckNews.js.
// - The intro comes back every visit until finished; "Later" holds for the day.
// - Each step is read from the screen and the data (guideStep), so closing a
//   panel steps back by itself; progress survives a reload (device storage).
// - The practice lead STAYS in Leads when it ends, finished or skipped (owner, 2026-12-13:
//   it shows what the pipeline is for); sending its link moves it New -> Contacted.
//   SalesmanPremium keeps it out of the numbers and deletes it after 7 days.
// - `?news=loancheck` forces the intro (testing).
// Mockup: claude.ai/artifact/KerGryVcM1ZDeAsW7WYtse

const COPY = {
  en: {
    eyebrow: 'New in Premium', title: 'Meet Loan check link',
    body: "Send your buyer one link. They answer on their own phone, and you see their DSR and what's missing before you go to the bank.",
    sub: 'Try it on yourself first: you play the buyer. Takes about 2 minutes.',
    try: 'Try it on myself', later: "Later (we'll ask again tomorrow)", close: 'Close',
    phoneTag: "Buyer's phone", cardTag: 'Your lead card', exBand: 'Comfortable', exDone: 'Loan check done', exReady: 'DSR 29% · Ready', exNext: 'Follow up now',
    of: (n) => `Step ${n} of ${STEP_TOTAL}`, skip: 'Skip for now',
    leads: ['Open Leads', 'Your buyers live here. Tap Leads.'],
    leadsMenu: ['Open the menu', 'Tap the menu, then Leads.'],
    practiceTitle: 'Make a practice lead',
    practiceBody: "You're the buyer this time. We filled in your own name and number, so the link comes to you.",
    name: 'Buyer name', phone: 'WhatsApp number (yours)', car: 'Car (one of yours)',
    variant: 'Variant', from: 'From', variantsLoading: 'Loading the variants...',
    practiceNote: 'Marked as practice: it stays in Leads for 7 days, then goes by itself. Delete it any time.',
    create: 'Create practice lead', creating: 'Creating...', real: 'Send to a real buyer instead',
    needPhone: 'Add your WhatsApp number so the link can come to you.',
    pick: ['Pick a buyer', "Open a buyer's card, then send the loan check from there."],
    openLead: ['Open your practice lead', 'It is in your Leads list.'], openLeadBtn: 'Open practice lead',
    send: ['Send it', 'Tap Send loan check on WhatsApp. WhatsApp opens with the message ready, to your own number.'],
    answer: ['Open your link', "It's waiting in your WhatsApp. Open it and answer like a buyer would."],
    moved: 'Your lead moved from New to Contacted. Every buyer moves along these stages until they buy.',
    openHere: 'Open the link here',
    notOpened: 'Sent. Not opened yet.', opened: 'Opened. Answering now...',
    doneEyebrow: "That's it", doneTitle: 'Your answers just landed',
    doneBody: "This is what you'll see when a real buyer answers: a notification, their DSR on the lead card, and what to fix before the bank.",
    doneNote: 'Your practice lead stays in Leads for 7 days so you can try moving it along the stages. Delete it any time.',
    doneReal: 'Send one to a real buyer', doneOk: 'Done',
    sentReal: "Sent. You'll see their answers on the card as they go.",
  },
  ms: {
    eyebrow: 'Baru dalam Premium', title: 'Kenali pautan semakan loan',
    body: 'Hantar satu pautan kepada pembeli. Pembeli menjawab sendiri di telefon, dan DSR serta perkara yang kurang dapat dilihat sebelum ke bank.',
    sub: 'Cuba dahulu pada diri sendiri: kali ini, jadi pembeli. Kira-kira 2 minit.',
    try: 'Cuba pada diri sendiri', later: 'Nanti (kami akan tanya lagi esok)', close: 'Tutup',
    phoneTag: 'Telefon pembeli', cardTag: 'Kad lead', exBand: 'Selesa', exDone: 'Semakan loan siap', exReady: 'DSR 29% · Sedia', exNext: 'Hubungi sekarang',
    of: (n) => `Langkah ${n} daripada ${STEP_TOTAL}`, skip: 'Langkau dahulu',
    leads: ['Buka Lead', 'Semua pembeli ada di sini. Tekan Lead.'],
    leadsMenu: ['Buka menu', 'Tekan menu, kemudian Lead.'],
    practiceTitle: 'Buat lead latihan',
    practiceBody: 'Kali ini, jadi pembeli. Nama dan nombor sendiri sudah diisi, jadi pautan akan sampai ke telefon sendiri.',
    name: 'Nama pembeli', phone: 'Nombor WhatsApp (sendiri)', car: 'Kereta (salah satu kereta sendiri)',
    variant: 'Varian', from: 'Dari', variantsLoading: 'Sedang memuatkan varian...',
    practiceNote: 'Ditanda sebagai latihan: kekal dalam Lead selama 7 hari, kemudian dipadam secara automatik. Boleh dipadam pada bila-bila masa.',
    create: 'Buat lead latihan', creating: 'Sedang buat...', real: 'Hantar kepada pembeli sebenar',
    needPhone: 'Masukkan nombor WhatsApp supaya pautan sampai ke telefon sendiri.',
    pick: ['Pilih pembeli', 'Buka kad pembeli, kemudian hantar semakan loan dari situ.'],
    openLead: ['Buka lead latihan', 'Ada dalam senarai Lead.'], openLeadBtn: 'Buka lead latihan',
    send: ['Hantar', 'Tekan Hantar semakan loan di WhatsApp. WhatsApp akan dibuka dengan mesej yang sudah siap, ke nombor sendiri.'],
    answer: ['Buka pautan', 'Pautan sudah ada dalam WhatsApp. Buka dan jawab seperti pembeli.'],
    moved: 'Lead sudah beralih daripada Baru ke Dihubungi. Setiap pembeli bergerak mengikut peringkat ini sehingga membeli.',
    openHere: 'Buka pautan di sini',
    notOpened: 'Sudah dihantar. Belum dibuka.', opened: 'Sudah dibuka. Sedang menjawab...',
    doneEyebrow: 'Selesai', doneTitle: 'Jawapan sudah diterima',
    doneBody: 'Inilah yang dipaparkan apabila pembeli sebenar menjawab: notifikasi, DSR pada kad lead, dan perkara yang perlu dibaiki sebelum ke bank.',
    doneNote: 'Lead latihan kekal dalam Lead selama 7 hari, jadi boleh cuba menggerakkannya mengikut peringkat. Boleh dipadam pada bila-bila masa.',
    doneReal: 'Hantar kepada pembeli sebenar', doneOk: 'Siap',
    sentReal: 'Sudah dihantar. Jawapan pembeli akan dipaparkan pada kad semasa diisi.',
  },
};

const progKey = (uid) => `xd_lc_news_${uid}`;
const laterKey = (uid) => `xd_lc_news_later_${uid}`;
const readJson = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const writeJson = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };
const NAV_H = 76;
const btn = { display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', width: '100%', minHeight: 48, borderRadius: 12, border: 'none', fontFamily: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer', color: '#fff', background: 'var(--sp-accent,#dc2626)' };
const ghost = { ...btn, marginTop: 4, minHeight: 44, background: 'transparent', color: 'rgba(var(--sp-text-rgb,244,245,247),.6)', fontWeight: 600, fontSize: 14 };
const eyebrow = { margin: 0, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(var(--sp-text-rgb,244,245,247),.6)' };
const bebas = (size) => ({ fontFamily: "'Bebas Neue', sans-serif", fontWeight: 400, fontSize: size, lineHeight: 1 });
const field = { minHeight: 46, borderRadius: 10, border: '1px solid var(--sp-hover,#2a2f38)', background: 'var(--sp-canvas,#0b0d11)', color: 'var(--sp-text,#f4f5f7)', padding: '0 12px', fontFamily: 'inherit', fontSize: 15, boxSizing: 'border-box', width: '100%' };

function useScrollLock(on) {
  useEffect(() => {
    if (!on) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [on]);
}

export default function LoanCheckNews({
  userId, profile, isPremium, isLinked, isMobile, activeTab, mobileNavOpen, blocked, leadsReady,
  leads = [], loanChecks = [], myListings = [], drawerLeadId, practiceUrl,
    onOpenChange, onPendingChange, onPracticeLead, onPracticeSent, createPracticeLead, openLead, goLeads,
}) {
  const { i18n } = useTranslation();
  const lang = String(i18n?.language || 'ms').startsWith('en') ? 'en' : 'ms';
  const c = COPY[lang];
  const forced = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('news') === 'loancheck';
  const [prog, setProgState] = useState(() => (userId ? readJson(progKey(userId)) : null));
  const [intro, setIntro] = useState(false);
  const [doneThisVisit, setDoneThisVisit] = useState(false);
  const setProg = (v) => { setProgState(v); if (userId) writeJson(progKey(userId), v); };
  // NEWS-FUNNEL: where sellers get to (console > Pop-ups). Rules: utils/newsFunnel.js.
  const log = (step, opts) => logNewsStep(userId, NEWS_ID, step, opts);
  useEffect(() => { if (userId && prog == null) setProgState(readJson(progKey(userId))); }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const seen = !!profile?.starter_tasks?.[SEEN_KEY] || seenOnDevice(userId, SEEN_KEY);
  const car = useMemo(() => practiceCar(myListings), [myListings]);
  const sentRealLink = useMemo(() => loanChecks.some((x) => x.link_sent_at && x.lead_id !== prog?.leadId), [loanChecks, prog?.leadId]);
  const offer = !!userId && !!profile && !prog && !doneThisVisit && shouldOffer({
    forced, isPremium, isLinked, seen, hasCar: !!car, sentRealLink,
    laterDay: readJson(laterKey(userId)), today: myDay(),
  });

  useEffect(() => {
    if (!offer || intro || blocked) return undefined;
    const id = setTimeout(() => { setIntro(true); log('shown'); }, 1200);
    return () => clearTimeout(id);
  }, [offer, intro, blocked]); // eslint-disable-line react-hooks/exhaustive-deps

  // The practice lead was deleted by hand: back to making one.
  const lead = prog?.mode === 'practice' && prog.leadId ? leads.find((l) => l.id === prog.leadId) || null : null;
  useEffect(() => {
    if (prog?.mode === 'practice' && prog.leadId && leadsReady && !lead) setProg({ ...prog, leadId: null });
  }, [prog, lead, leadsReady]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onPracticeLead?.(prog?.mode === 'practice' ? prog.leadId || null : null); }, [prog?.mode, prog?.leadId]); // eslint-disable-line react-hooks/exhaustive-deps

  const checkOf = (id) => (id ? loanChecks.find((x) => x.lead_id === id) || null : null);
  const check = prog?.mode === 'practice' ? checkOf(prog.leadId) : checkOf(drawerLeadId);
  const step = prog ? guideStep({ mode: prog.mode, activeTab, lead, check, openLeadId: drawerLeadId, startedAt: prog.startedAt }) : null;

  // Practice steps read off the check, which moves live as the seller answers.
  useEffect(() => {
    if (prog?.mode !== 'practice' || !check) return;
    if (check.link_sent_at) { log('sent'); onPracticeSent?.(prog.leadId); }
    if (check.opened_at) log('opened');
    if (check.completed_at || check.outcome) log('answered');
  }, [prog?.mode, check?.link_sent_at, check?.opened_at, check?.completed_at, check?.outcome]); // eslint-disable-line react-hooks/exhaustive-deps

    const active = intro || !!prog;
  useEffect(() => { onOpenChange?.(active); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  // POPUP-ORDER (owner, 2026-12-16): loan check goes first on the Dashboard. While it wants to open on this
  // visit (its short delay, or waiting for the Dashboard), brand deals and the other Dashboard news hold back.
  const pending = offer && !active;
  useEffect(() => { onPendingChange?.(pending); }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onPendingChange?.(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async ({ toLeads = false } = {}) => {
    const id = prog?.mode === 'practice' ? prog.leadId : null;
    if (id) log('done_choice', { value: toLeads ? 'real_buyer' : 'done' });
    setProg(null);
    setDoneThisVisit(true);
    markNewsSeen(userId, SEEN_KEY, profile?.starter_tasks);
    if (toLeads) goLeads?.();
  };
  const later = async () => {
    if (prog) log('skipped', { value: step || 'unknown' });
    else log('later', { count: true });
    writeJson(laterKey(userId), myDay());
    setIntro(false);
    setProg(null);
    setDoneThisVisit(true);
  };
  const start = (mode) => {
    log(mode === 'real' ? 'real' : 'tried');
    setIntro(false); setProg({ mode, leadId: null, startedAt: Date.now() });
  };

  // A real buyer's link went out: that's the walkthrough done.
  useEffect(() => {
    if (step !== 'sentReal') return;
    log('real_sent');
    toast.success(c.sentReal);
    finish();
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  if (intro) return <Intro c={c} onTry={() => start('practice')} onLater={later} />;
  if (!prog || !step || step === 'sentReal') return null;
  if (step === 'done') return <Done c={c} onReal={() => finish({ toLeads: true })} onOk={() => finish()} />;
  if (step === 'practice') {
    return <PracticeSheet c={c} lang={lang} profile={profile} listings={myListings} defaultCar={car}
      onSkip={later} onReal={() => start('real')}
      onCreate={async (v) => {
        const made = await createPracticeLead?.(v);
        if (!made) return false;
        log('lead');
        setProg({ ...prog, leadId: made.id });
        openLead?.(made.id);
        return true;
      }} />;
  }
  return <Guide c={c} step={step} isMobile={isMobile} mobileNavOpen={mobileNavOpen} check={check}
    practiceUrl={practiceUrl} onSkip={later} onOpenLead={() => lead && openLead?.(lead.id)} />;
}

function Intro({ c, onTry, onLater }) {
  useScrollLock(true);
  useModalHistory(true, onLater);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="lc-news-title" onClick={onLater}
      style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(var(--sp-canvas-rgb,5,6,8),.72)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'var(--xd-font-body)' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ position: 'relative', width: 'min(400px, 100%)', maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', background: 'var(--sp-card,#111318)', color: 'var(--sp-text,#f4f5f7)', borderRadius: 20, boxShadow: '0 24px 60px rgba(0,0,0,.5)' }}>
        <button type="button" onClick={onLater} aria-label={c.close}
          style={{ position: 'absolute', top: 10, right: 10, zIndex: 1, width: 44, height: 44, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,.55)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <X size={18} />
        </button>
        <Example c={c} />
        <div style={{ padding: '18px 20px 14px' }}>
          <p style={eyebrow}>{c.eyebrow}</p>
          <h2 id="lc-news-title" style={{ margin: '6px 44px 8px 0', ...bebas(34) }}>{c.title}</h2>
          <p style={{ margin: '0 0 14px', fontSize: 14.5, lineHeight: 1.5, color: 'rgba(var(--sp-text-rgb,244,245,247),.8)' }}>{c.body}</p>
          <p style={{ margin: '0 0 14px', fontSize: 13, lineHeight: 1.45, color: 'rgba(var(--sp-text-rgb,244,245,247),.65)' }}>{c.sub}</p>
          <button type="button" className="lk-red" style={btn} onClick={onTry}>{c.try}</button>
          <button type="button" style={ghost} onClick={onLater}>{c.later}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// The two phones from the mockup: an EXAMPLE, drawn, not a live figure.
function Example({ c }) {
  const box = { background: '#fff', border: '1px solid #E7E5DF', borderRadius: 10, padding: 8, display: 'flex', flexDirection: 'column', gap: 4 };
  return (
    <div aria-hidden="true" style={{ background: 'var(--sp-canvas,#08090b)', height: 236, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 10, padding: '18px 16px 0', boxSizing: 'border-box' }}>
      <div style={{ width: 150, height: 214, background: '#FAF9F6', borderRadius: '18px 18px 0 0', padding: '14px 12px', boxSizing: 'border-box', color: '#0f1115', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 9, letterSpacing: '.14em', textTransform: 'uppercase', color: '#5b5f68' }}>{c.phoneTag}</span>
        <div style={box}><span style={{ fontSize: 9, color: '#5b5f68' }}>RM / month</span><span style={{ fontSize: 17, fontWeight: 700 }}>RM 559</span></div>
        <div style={box}>
          <span style={{ fontSize: 9, color: '#5b5f68' }}>DSR 29%</span>
          <div style={{ height: 6, borderRadius: 3, background: 'linear-gradient(90deg, #22c55e 0 58%, #f59e0b 58% 100%)', position: 'relative' }}><span style={{ position: 'absolute', left: '29%', top: -3, width: 3, height: 12, background: '#0f1115', borderRadius: 2 }} /></div>
          <span style={{ alignSelf: 'flex-start', fontSize: 9, fontWeight: 700, background: '#DCFCE7', color: '#166534', padding: '2px 6px', borderRadius: 6 }}>{c.exBand}</span>
        </div>
      </div>
      <div style={{ width: 150, height: 180, background: 'var(--sp-raised,#181b21)', borderRadius: '18px 18px 0 0', padding: '14px 12px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 8, color: 'var(--sp-text,#f4f5f7)' }}>
        <span style={{ fontSize: 9, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(var(--sp-text-rgb,244,245,247),.6)' }}>{c.cardTag}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }} />{c.exDone}</span>
        <span style={{ fontSize: 11, color: 'rgba(var(--sp-text-rgb,244,245,247),.7)' }}>{c.exReady}</span>
        <span style={{ alignSelf: 'flex-start', fontSize: 10, fontWeight: 700, color: '#fff', background: 'var(--sp-accent,#dc2626)', padding: '3px 7px', borderRadius: 6 }}>{c.exNext}</span>
      </div>
    </div>
  );
}

function PracticeSheet({ c, lang, profile, listings, defaultCar, onSkip, onReal, onCreate }) {
  useScrollLock(true);
  useModalHistory(true, onSkip);
  // Used cars first, then new-car model cards (utils/loanCheckNews.js practiceCars).
  const cars = useMemo(() => {
    const ok = practiceCars(listings);
    const first = ok.filter((x) => x.id === defaultCar?.id);
    return [...first, ...ok.filter((x) => x.id !== defaultCar?.id)].slice(0, 3);
  }, [listings, defaultCar]);
  const [name, setName] = useState(practiceName(profile?.full_name, lang));
  const [phone, setPhone] = useState(profile?.whatsapp_number || profile?.phone || '');
  const [carId, setCarId] = useState(defaultCar?.id || cars[0]?.id || null);
  const [busy, setBusy] = useState(false);
  // A model card: the practice lead is on ONE variant (its price is what the link
  // shows). Starts on the cheapest; the seller can pick another.
  const picked = cars.find((x) => x.id === carId) || null;
  const isModel = isPracticeModel(picked);
  const [variantId, setVariantId] = useState(null);
  const vr = useCardVariants(isModel ? carId : null, variantId);
  useEffect(() => {
    if (!isModel || vr.loading) return;
    if (!vr.variants.some((v) => v.model_id === variantId)) setVariantId(defaultVariant(vr.variants)?.model_id || null);
  }, [isModel, carId, vr.loading, vr.variants.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // The price list never answered: go on without a variant after 8s (the lead
  // panel asks for one then, like any lead on a model card).
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!isModel) return undefined;
    const id = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(id);
  }, [isModel, carId]);
  const waiting = isModel && vr.loading && !slow;
  const label = (x) => [x.year, x.brand, x.model, x.variant].filter(Boolean).join(' ');
  const rm = (n) => `RM ${Math.round(Number(n)).toLocaleString('en-MY')}`;
  const create = async () => {
    if (busy || !carId || waiting) return;
    if (String(phone).replace(/\D/g, '').length < 9) { toast.error(c.needPhone); return; }
    setBusy(true);
    const ok = await onCreate({ name: name.trim() || practiceName(profile?.full_name, lang), phone, carId, variantId: isModel ? variantId : null });
    if (!ok) setBusy(false);
  };
  const chip = (on) => ({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 44, padding: '0 12px', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13.5, fontWeight: 600, textAlign: 'left', border: on ? '2px solid var(--sp-accent,#dc2626)' : '1px solid var(--sp-hover,#2a2f38)', background: on ? 'var(--sp-raised,#181b21)' : 'transparent', color: 'var(--sp-text,#f4f5f7)' });
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="lc-practice-title" onClick={onSkip}
      style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(var(--sp-canvas-rgb,5,6,8),.7)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', fontFamily: 'var(--xd-font-body)' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(480px, 100%)', maxHeight: '92dvh', overflowY: 'auto', background: 'var(--sp-card,#111318)', color: 'var(--sp-text,#f4f5f7)', borderRadius: '20px 20px 0 0', padding: '10px 20px 20px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span aria-hidden="true" style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, background: 'rgba(var(--sp-text-rgb,244,245,247),.25)' }} />
        <div>
          <p style={eyebrow}>{c.of(2)}</p>
          <h2 id="lc-practice-title" style={{ margin: '4px 0 6px', ...bebas(30) }}>{c.practiceTitle}</h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: 'rgba(var(--sp-text-rgb,244,245,247),.8)' }}>{c.practiceBody}</p>
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'rgba(var(--sp-text-rgb,244,245,247),.6)' }}>{c.name}
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 120))} style={field} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'rgba(var(--sp-text-rgb,244,245,247),.6)' }}>{c.phone}
          <input value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value.slice(0, 20))} style={field} />
        </label>
        <div role="radiogroup" aria-label={c.car} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 12, color: 'rgba(var(--sp-text-rgb,244,245,247),.6)' }}>{c.car}</span>
          {cars.map((x) => (
            <label key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '0 12px', borderRadius: 12, cursor: 'pointer', border: carId === x.id ? '2px solid var(--sp-accent,#dc2626)' : '1px solid var(--sp-hover,#2a2f38)', background: carId === x.id ? 'var(--sp-raised,#181b21)' : 'transparent' }}>
              <input type="radio" name="lc-practice-car" checked={carId === x.id} onChange={() => { setCarId(x.id); setVariantId(null); }} style={{ accentColor: 'var(--sp-accent,#dc2626)', width: 18, height: 18 }} />
              <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>{label(x)}</span>
                <span style={{ fontSize: 12, color: 'rgba(var(--sp-text-rgb,244,245,247),.6)' }}>{isPracticeModel(x) ? `${c.from} ` : ''}{rm(x.selling_price)}</span>
              </span>
            </label>
          ))}
        </div>
        {isModel && (waiting || vr.variants.length > 1) && (
          <div role="radiogroup" aria-label={c.variant} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'rgba(var(--sp-text-rgb,244,245,247),.6)' }}>{c.variant}</span>
            {waiting
              ? <span style={{ fontSize: 13, color: 'rgba(var(--sp-text-rgb,244,245,247),.6)' }}>{c.variantsLoading}</span>
              : vr.variants.map((v) => (
                <button key={v.model_id} type="button" role="radio" aria-checked={variantId === v.model_id} onClick={() => setVariantId(v.model_id)} style={chip(variantId === v.model_id)}>
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.variant}</span>
                  <span style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{rm(v.price)}</span>
                </button>
              ))}
          </div>
        )}
        <p style={{ margin: 0, fontSize: 12, lineHeight: 1.45, color: 'rgba(var(--sp-text-rgb,244,245,247),.55)' }}>{c.practiceNote}</p>
        <button type="button" className="lk-red" style={{ ...btn, opacity: busy || waiting ? 0.7 : 1 }} disabled={busy || waiting} onClick={create}>{busy ? c.creating : c.create}</button>
        <button type="button" style={{ ...ghost, color: 'rgba(var(--sp-text-rgb,244,245,247),.75)' }} onClick={onReal}>{c.real}</button>
      </div>
    </div>,
    document.body,
  );
}

function Guide({ c, step, isMobile, mobileNavOpen, check, practiceUrl, onSkip, onOpenLead }) {
  const target = step === 'leads'
    ? (isMobile ? (mobileNavOpen ? '[data-tour-drawer] [data-tour-id="leads"]' : '[data-tour-id="nav-menu"]') : '[data-tour-id="leads"]')
    : step === 'send' ? '[data-tour-id="loan-send"]' : null;
  const rect = useTrackedRect(target);
  const scrolled = useRef(null);
  useEffect(() => {
    if (step !== 'send' || scrolled.current === step) return undefined;
    const id = setTimeout(() => {
      const el = document.querySelector(target);
      if (el) { scrolled.current = step; el.scrollIntoView({ block: 'center' }); }
    }, 350);
    return () => clearTimeout(id);
  });
  const cardRef = useRef(null);
  const [cardH, setCardH] = useState(170);
  useEffect(() => { const h = cardRef.current?.offsetHeight; if (h && h !== cardH) setCardH(h); });

  const [head, body] = step === 'leads' && isMobile && !mobileNavOpen ? c.leadsMenu : c[step] || ['', ''];
  const width = Math.min(340, window.innerWidth - 24);
  let top; let left;
  if (rect) {
    const below = rect.top + rect.height + 14;
    top = below + cardH <= window.innerHeight - NAV_H ? below : Math.max(8, rect.top - cardH - 14);
    left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
    // A ring in the side menu: the card sits beside it on a wide screen.
    if (step === 'leads' && !isMobile) { left = Math.min(rect.right + 16, window.innerWidth - width - 12); top = Math.max(8, rect.top - 10); }
  } else {
    top = window.innerHeight - cardH - (isMobile ? NAV_H : 24);
    left = Math.max(12, (window.innerWidth - width) / 2);
  }
  // No ring found yet for a ring step: wait for the screen instead of a stray card.
  if (target && !rect) return null;
  const progress = step === 'answer' ? (check?.opened_at ? c.opened : c.notOpened) : null;
  return createPortal(
    <div style={{ fontFamily: 'var(--xd-font-body)' }}>
      {rect && <div aria-hidden="true" style={{ position: 'fixed', zIndex: 10020, pointerEvents: 'none', top: rect.top - 5, left: rect.left - 5, width: rect.width + 10, height: rect.height + 10, boxSizing: 'border-box', borderRadius: 14, border: '2px solid var(--sp-accent,#dc2626)', boxShadow: '0 0 0 4px rgba(220,38,38,.25)' }} />}
      <div ref={cardRef} role="status" data-tour-layer="" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}
        style={{ position: 'fixed', zIndex: 10021, top, left, width, boxSizing: 'border-box', background: 'var(--sp-raised,#181b21)', color: 'var(--sp-text,#f4f5f7)', borderRadius: 16, padding: '14px 16px', boxShadow: '0 16px 40px rgba(0,0,0,.6)' }}>
        <p style={eyebrow}>{c.of(STEP_NO[step] || 1)}</p>
        <p style={{ margin: '4px 0', ...bebas(28) }}>{head}</p>
        <p style={{ margin: '0 0 10px', fontSize: 14, lineHeight: 1.45, color: 'rgba(var(--sp-text-rgb,244,245,247),.8)' }}>{body}</p>
        {progress && (
          <p style={{ margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'rgba(var(--sp-text-rgb,244,245,247),.75)' }}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: check?.opened_at ? '#22c55e' : 'rgba(var(--sp-text-rgb,244,245,247),.35)' }} />{progress}
          </p>
        )}
        {step === 'answer' && <p style={{ margin: '0 0 10px', fontSize: 13, lineHeight: 1.45, color: 'rgba(var(--sp-text-rgb,244,245,247),.75)' }}>{c.moved}</p>}
        {step === 'openLead' && <button type="button" className="lk-red" style={{ ...btn, minHeight: 44, fontSize: 14, marginBottom: 6 }} onClick={onOpenLead}>{c.openLeadBtn}</button>}
        {step === 'answer' && practiceUrl && (
          <a href={practiceUrl} target="_blank" rel="noopener noreferrer" className="lk-red" style={{ ...btn, minHeight: 44, fontSize: 14, marginBottom: 6, textDecoration: 'none' }}>{c.openHere}</a>
        )}
        <button type="button" onClick={onSkip}
          style={{ width: '100%', minHeight: 44, borderRadius: 12, border: 'none', fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer', color: '#fff', background: 'rgba(255,255,255,.08)' }}>
          {c.skip}
        </button>
      </div>
    </div>,
    document.body,
  );
}

function Done({ c, onReal, onOk }) {
  useScrollLock(true);
  useModalHistory(true, onOk);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="lc-done-title"
      style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(var(--sp-canvas-rgb,5,6,8),.72)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 16, boxSizing: 'border-box', fontFamily: 'var(--xd-font-body)' }}>
      <div style={{ width: 'min(400px, 100%)', background: 'var(--sp-raised,#181b21)', color: 'var(--sp-text,#f4f5f7)', borderRadius: 20, padding: 20, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 60px rgba(0,0,0,.5)' }}>
        <span aria-hidden="true" style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(34,197,94,.15)', color: '#86efac', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Check size={24} /></span>
        <p style={eyebrow}>{c.doneEyebrow}</p>
        <h2 id="lc-done-title" style={{ margin: '6px 0 8px', ...bebas(34) }}>{c.doneTitle}</h2>
        <p style={{ margin: '0 0 12px', fontSize: 14.5, lineHeight: 1.5, color: 'rgba(var(--sp-text-rgb,244,245,247),.8)' }}>{c.doneBody}</p>
        <p style={{ margin: '0 0 14px', fontSize: 12.5, lineHeight: 1.45, color: 'rgba(var(--sp-text-rgb,244,245,247),.55)' }}>{c.doneNote}</p>
        <button type="button" className="lk-red" style={btn} onClick={onReal}>{c.doneReal}</button>
        <button type="button" style={ghost} onClick={onOk}>{c.doneOk}</button>
      </div>
    </div>,
    document.body,
  );
}
