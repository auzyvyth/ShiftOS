import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CarFront as CarIcon, X, ArrowUpRight, MessageCircle, Plus, Users, Tag, CalendarDays } from 'lucide-react';
import { supabase, publicClient } from '../../supabaseClient';
import { useModalHistory } from '../../hooks/useModalHistory';
import useVisualViewport from '../../hooks/useVisualViewport';
import { trackEvent, getOrCreateSessionId } from '../../utils/analytics';
import { hasConsent } from '../../utils/consent';
import { classifyEngineTurn, failureRow } from '../../utils/askBotFailures';
import { cleanSearchText } from '../../utils/searchTracking';
import { cdnImg } from '../../utils/img';
import { calcMonthly, DEFAULT_LOAN_RATIO, DEFAULT_TENURE_YEARS, DEFAULT_EIR, LOCAL_NEW_EIR, isLocalNew } from '../../utils/financing';
import { OPS_WHATSAPP } from '../../utils/planConfig';
import { handleMessage, handleAction, termsNeeded, initialState } from '../../lib/carAssistant/engine.ts';
import { loadIndex, loadTerms, loadCards } from './askBotData';

// The chat of the car assistant (ASK-2, engine ASK-4). Rule-based, no AI: replies come from the
// engine in src/lib/carAssistant over the live stock, so every car it shows is listed, at its real
// price. It says it is automatic (header), waits about 3 s "typing" before each answer (owner's
// spec), and offers a person on WhatsApp (OPS_WHATSAPP, the one Drevo number; a human presses send)
// whenever it cannot help. Replies follow the language the buyer types in (English or Malay); the
// window's own words (title, buttons) follow the page language.
// The conversation lives in sessionStorage only: it follows the buyer from "/" to "/showroom" and
// is gone when the tab closes. Nothing typed here is sent anywhere except the cleaned search text
// in analytics (cleanSearchText drops phone / IC / email-like text).

const STORE = 'xd_askbot_v2';
const TYPING_MS = 3000;
const MAX_MESSAGES = 60;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// ASK-5: a turn the bot failed (could not read it, no car fits, skipped words, wanted a person, crashed)
// is sent with the buyer's message and the bot's reply to the console (Marketplace > Assistant).
// Masked in the browser and again in the database; follows the analytics consent; never blocks the chat.
function logFailure(userText, failure, reply) {
  if (!failure || !userText || !hasConsent('analytics')) return;
  try {
    const row = failureRow({ session: getOrCreateSessionId(), kind: failure.kind, detail: failure.detail, userText, reply,
      page: window.location.pathname === '/' ? 'home' : 'showroom' });
    Promise.resolve(publicClient.rpc('log_assistant_failure', row)).catch(() => {});
  } catch { /* logging must never break the chat */ }
}
let uid = 0;
const mid = () => `${Date.now().toString(36)}-${(uid += 1)}`;

function readStore() {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (s && Array.isArray(s.messages) && s.state && s.state.v === 2) return s;
  } catch { /* fall through */ }
  return null;
}

export default function AskBotPanel({ onClose, phone, bottom, right }) {
  const { t, i18n } = useTranslation();
  const uiLang = String(i18n.language || 'en').startsWith('ms') ? 'ms' : 'en';
  const saved = useRef(readStore()).current;
  const [messages, setMessages] = useState(() => saved?.messages || []);
  const [convo, setConvo] = useState(() => saved?.state || initialState(uiLang));
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const vv = useVisualViewport();

  useModalHistory(true, onClose);

  // Full screen on a phone, a centred window over a dimmed page on desktop: the page behind must not scroll.
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Start reading the stock while the buyer types the first message.
  useEffect(() => { loadIndex().catch(() => {}); }, []);

  const examples = [t('askbot.eg.1'), t('askbot.eg.2'), t('askbot.eg.3')];
  useEffect(() => {
    if (messages.length) return;
    setMessages([{ id: mid(), from: 'bot', hello: true, lines: [t('askbot.r.hello')], actions: examples.map((e) => ({ kind: 'say', label: e })) }]);
  }, []); // eslint-disable-line

  useEffect(() => {
    try { sessionStorage.setItem(STORE, JSON.stringify({ messages: messages.slice(-MAX_MESSAGES), state: convo })); } catch { /* full or private */ }
  }, [messages, convo]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  useEffect(() => { if (!phone) inputRef.current?.focus(); }, [phone]);

  const humanAction = { kind: 'human', label: t('askbot.a.human') };

  // The engine's reply -> a chat message, with the few cards it names loaded.
  const toMessage = async (r) => {
    const lines = [...r.reply.lines];
    let cars = [];
    if (r.reply.cars.length) {
      try { cars = await loadCards(r.reply.cars); } catch { lines.push(t('askbot.r.cardsFailed')); }
    }
    return {
      id: mid(), from: 'bot', lines, cars, actions: r.reply.actions,
      details: r.reply.details || null, compare: r.reply.compare || null, compareCars: r.reply.compare ? r.reply.compare.ids.map((id) => cars.find((c) => c.id === id)) : null,
    };
  };

  // One turn: the buyer's words appear, "typing" for ~3 s, then the answer.
  const turn = async (shown, work, log) => {
    if (busy) return;
    if (shown) setMessages((m) => [...m, { id: mid(), from: 'me', text: shown }]);
    setBusy(true);
    const started = Date.now();
    let msg;
    try {
      const r = await work();
      setConvo(r.state);
      if (['results', 'maybes', 'none'].includes(r.decision)) {
        trackEvent(supabase, 'search_run', { metadata: {
          surface: 'assistant', q: cleanSearchText(shown || ''), filters: r.state.constraints.map((c) => c.kind).sort(),
          wishes: r.state.priorities.map((p) => p.key).sort(), results: r.state.results.length, sort: r.state.sort || 'ranked',
        } });
      }
      msg = await toMessage(r);
      log?.(r, msg, null);
    } catch (e) {
      msg = { id: mid(), from: 'bot', lines: [t('askbot.r.error')], actions: [humanAction] };
      log?.(null, msg, e);
    }
    await sleep(Math.max(0, TYPING_MS - (Date.now() - started)));
    setMessages((m) => [...m, msg].slice(-MAX_MESSAGES));
    setBusy(false);
  };

  const context = async (termWords) => {
    const ix = await loadIndex();
    const base = { rows: ix.rows, vocab: ix.vocab, uiLang };
    const termIds = await loadTerms(termWords(base));
    return { ...base, termIds };
  };

  // A typed message (or a quick reply that stands for one). keepLang: a button the assistant
  // offered ("Automatic", "Yes") answers in the conversation's language, not the button's.
  const ask = (text, { shown = text, keepLang = false } = {}) => turn(shown, async () => {
    const ctx = await context((base) => termsNeeded(text, convo, base));
    return handleMessage(text, convo, ctx, { keepLang });
  }, (r, msg, e) => logFailure(text, e
    ? { kind: 'error', detail: { message: String(e?.message || e).slice(0, 120) } }
    : classifyEngineTurn(r), msg));

  const onAction = (a) => {
    if (busy) return;
    if (a.kind === 'say') { ask(a.text || a.label, { shown: a.label, keepLang: !!a.text }); return; }
    if (a.kind === 'yes' || a.kind === 'no') {
      const word = a.kind === 'yes' ? (convo.lang === 'ms' ? 'ya' : 'yes') : (convo.lang === 'ms' ? 'tidak' : 'no');
      ask(word, { shown: a.label, keepLang: true });
      return;
    }
    if (a.kind === 'more' || a.kind === 'maybes' || a.kind === 'reset' || a.kind === 'without') {
      turn(a.label, async () => {
        const ctx = await context(() => convo.constraints.filter((c) => c.kind === 'term').map((c) => c.value));
        return handleAction(a.kind === 'without' ? { kind: 'without', id: a.id } : { kind: a.kind }, convo, ctx);
      });
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const text = draft.trim().slice(0, 200);
    if (!text || busy) return;
    setDraft('');
    ask(text);
  };

  const waHref = `https://wa.me/${OPS_WHATSAPP}?text=${encodeURIComponent(t('askbot.waText', { q: convo.summary || '-' }))}`;

  // ASK-UI (owner, 2026-12-10): a large centred window on desktop, full screen on a phone, on the
  // reference's corner-blend background in Drevo colours (the one red wash DESIGN.md allows: owner's call).
  const box = phone
    ? { position: 'fixed', left: 0, right: 0, top: vv.offsetTop, height: vv.height, borderRadius: 0 }
    : { position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 'min(920px, calc(100vw - 48px))', height: 'min(680px, calc(100vh - 48px))', borderRadius: 28 };
  const fresh = !messages.some((m) => m.from === 'me');
  const icons = [Users, Tag, CalendarDays];
  const sayPlus = (a) => a.kind === 'say';

  return createPortal(
    <>
      {!phone && <div aria-hidden onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 8999, background: 'rgba(15,17,21,0.35)' }} />}
      <div role="dialog" aria-modal="true" aria-label={t('askbot.title')} className="abp"
        style={{ ...box, zIndex: 9000, display: 'flex', flexDirection: 'column', overflow: 'hidden',
          background: 'radial-gradient(70% 60% at 0% 0%, #ECEEF3 0%, rgba(236,238,243,0) 70%), radial-gradient(65% 55% at 100% 0%, rgba(255,79,99,.16) 0%, rgba(255,79,99,0) 70%), radial-gradient(70% 60% at 0% 100%, #F4E8DC 0%, rgba(244,232,220,0) 70%), radial-gradient(75% 65% at 100% 100%, rgba(222,28,62,.12) 0%, rgba(222,28,62,0) 70%), radial-gradient(50% 40% at 55% 45%, rgba(255,255,255,.9) 0%, rgba(255,255,255,0) 100%), #F8F6F3',
          boxShadow: phone ? 'none' : '0 0 0 1px rgba(255,255,255,.8) inset, 0 40px 90px -30px rgba(15,17,21,.45)', fontFamily: 'var(--xd-font-body)', color: '#111827' }}>
        <style>{`
          .abp-dots span { width: 6px; height: 6px; border-radius: 999px; background: #9ca3af; display: inline-block; margin: 0 2px; animation: abpDot 1.2s infinite ease-in-out; }
          .abp-dots span:nth-child(2) { animation-delay: .15s } .abp-dots span:nth-child(3) { animation-delay: .3s }
          @keyframes abpDot { 0%, 60%, 100% { transform: translateY(0); opacity: .5 } 30% { transform: translateY(-4px); opacity: 1 } }
          .abp-in { animation: abpIn 260ms cubic-bezier(.22,1,.36,1) both }
          @keyframes abpIn { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
          @media (prefers-reduced-motion: reduce) { .abp-dots span, .abp-in { animation: none } }
          /* Icon tiles in two shades of Drevo's crimson (owner, 2026-12-10: the black tiles had nothing of the theme). */
          .abp-tile { background: linear-gradient(140deg, #de1c3e 0%, #ac082d 100%); color: #fff; box-shadow: 0 6px 14px -6px rgba(172,8,45,.55); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0 }
          .abp-chip { border: none; font: inherit; font-size: 13.5px; font-weight: 600; border-radius: 10px; padding: 9px 13px; min-height: 38px; background: #fff; color: #111827; display: inline-flex; align-items: center; gap: 7px; cursor: pointer; text-align: left; text-decoration: none;
            box-shadow: 0 0 0 1px rgba(15,23,42,.06), 0 4px 12px -6px rgba(15,23,42,.22); transition: transform .15s ease, box-shadow .15s ease }
          .abp-chip.plus { padding-left: 10px }
          .abp-chip .pl { width: 20px; height: 20px; border-radius: 6px; background: var(--xd-crimson); color: #fff; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0 }
          .abp-chip.dark { background: #0f1115; color: #fff; box-shadow: 0 4px 12px -6px rgba(15,17,21,.5) }
          .abp-chip:disabled { opacity: .5; cursor: default }
          .abp-eg { border: none; font: inherit; color: inherit; text-align: left; cursor: pointer; background: #fff; border-radius: 16px; padding: 16px;
            box-shadow: 0 1px 3px rgba(15,23,42,0.08), 0 1px 2px rgba(15,23,42,0.05); transition: transform .15s ease, box-shadow .15s ease }
          .abp-sc { background: #fff; border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; min-width: 0; text-decoration: none; color: inherit;
            box-shadow: 0 1px 3px rgba(15,23,42,0.08), 0 1px 2px rgba(15,23,42,0.05); transition: transform .15s ease, box-shadow .15s ease }
          .abp-rail { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px }
          .abp-rail.ph { display: flex; overflow-x: auto; margin: 0 -16px; padding: 2px 16px 6px; scroll-snap-type: x mandatory; scroll-padding: 0 16px; scrollbar-width: none }
          .abp-rail.ph::-webkit-scrollbar { display: none }
          .abp-rail.ph .abp-sc { flex: 0 0 190px; scroll-snap-align: start }
          @media (hover: hover) { .abp-chip:not(:disabled):hover, .abp-eg:hover, .abp-sc:hover { transform: translateY(-2px); box-shadow: 0 12px 32px rgba(15,23,42,0.14) } }
        `}</style>

        {/* Header: who this is, said plainly */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: phone ? 'calc(12px + env(safe-area-inset-top, 0px)) 12px 6px 16px' : '18px 18px 6px', flexShrink: 0 }}>
          <span className="abp-tile" aria-hidden style={{ width: 40, height: 40, borderRadius: 12 }}><CarIcon size={20} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 600 }}>{t('askbot.title')}</div>
            <div style={{ fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t('askbot.sub')}</div>
          </div>
          <button type="button" onClick={onClose} aria-label={t('askbot.close')}
            style={{ width: 44, height: 44, border: 'none', background: '#F0EEE8', color: '#374151', borderRadius: 999, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <X size={19} />
          </button>
        </div>

        {/* Conversation */}
        <div ref={listRef} role="log" aria-live="polite" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: '0 16px', display: 'flex', flexDirection: 'column' }}>
          {fresh ? (
            // Welcome (the reference's layout): big icon, greeting, three example searches as cards.
            <>
              <div style={{ margin: 'auto 0 0', textAlign: 'center', paddingTop: 20 }}>
                <span className="abp-tile" aria-hidden style={{ width: phone ? 64 : 76, height: phone ? 64 : 76, borderRadius: 22, marginBottom: 20 }}><CarIcon size={phone ? 32 : 38} /></span>
                <div style={{ fontSize: phone ? 26 : 32, fontWeight: 600, color: '#9ca3af', letterSpacing: '-0.02em', lineHeight: 1.1 }}>{t('askbot.hi')}</div>
                <h2 style={{ margin: '2px 0 0', fontSize: phone ? 27 : 34, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.12 }}>{t('askbot.q')}</h2>
                <p style={{ maxWidth: 440, margin: '12px auto 0', color: '#6b7280', fontSize: phone ? 14 : 15, lineHeight: 1.45 }}>{t('askbot.lead')}</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: phone ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: phone ? 8 : 12, maxWidth: 620, width: '100%', margin: 'auto auto 14px', paddingTop: 24 }}>
                {examples.map((e, i) => {
                  const Icon = icons[i];
                  return (
                    <button key={e} type="button" className="abp-eg" disabled={busy} onClick={() => ask(e)}
                      style={phone ? { display: 'flex', alignItems: 'center', gap: 12, padding: 12 } : { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start' }}>
                      <span className="abp-tile" aria-hidden style={{ width: phone ? 38 : 42, height: phone ? 38 : 42, borderRadius: 12, marginBottom: phone ? 0 : 18 }}><Icon size={18} /></span>
                      <span style={{ minWidth: 0 }}>
                        <b style={{ display: 'block', fontSize: 15.5, fontWeight: 600, lineHeight: 1.25 }}>{e}</b>
                        <span style={{ display: 'block', fontSize: 12.5, color: '#6b7280', marginTop: phone ? 2 : 6 }}>{t(`askbot.egSub.${i + 1}`)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
          <div style={{ maxWidth: 660, width: '100%', margin: '0 auto', padding: '14px 0 16px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* The greeting is the welcome screen's job; once the buyer has typed, it is not repeated as a message. */}
          {messages.map((m, mi) => (m.hello || (mi === 0 && m.from === 'bot' && m.lines?.[0] === t('askbot.r.hello')) ? null : m.from === 'me' ? (
            // The buyer's words: the same red bubble a buyer sends in a chat with a seller (ChatThread THEMES.light).
            <div key={m.id} className="abp-in" style={{ alignSelf: 'flex-end', maxWidth: '80%', background: '#dc2626', color: '#fff', border: '1px solid rgba(255,255,255,0.18)', padding: '10px 14px', borderRadius: '14px 14px 4px 14px', fontSize: 15, lineHeight: 1.5, overflowWrap: 'anywhere',
              boxShadow: '0 2px 6px rgba(15,23,42,0.08), 8px 0 20px -5px rgba(220,38,38,0.55)' }}>{m.text}</div>
          ) : (
            <div key={m.id} className="abp-in" style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600, color: '#6b7280' }}>
                <span className="abp-tile" aria-hidden style={{ width: 24, height: 24, borderRadius: 7 }}><CarIcon size={13} /></span>{t('askbot.title')}
              </div>
              <div style={{ fontSize: 16, lineHeight: 1.45, overflowWrap: 'anywhere' }}>
                {/* A car's facts sit right under "Here is what the listing says:" (the engine's 2nd line). */}
                {(m.lines || (m.text ? [m.text] : [])).slice(0, m.details ? 2 : undefined).map((l, i) => <div key={i} style={i ? { marginTop: 6 } : undefined}>{l}</div>)}
                {m.details && m.details.rows.length > 0 && (
                  <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 14px', margin: '10px 0 0', fontSize: 14, background: '#fff', borderRadius: 16, padding: '12px 14px', boxShadow: '0 1px 3px rgba(15,23,42,0.08)' }}>
                    {m.details.rows.map((r) => (
                      <React.Fragment key={r.label}>
                        <dt style={{ color: '#6b7280' }}>{r.label}</dt>
                        <dd style={{ margin: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{r.value}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                )}
                {m.details && (m.lines || []).slice(2).map((l, i) => <div key={`d${i}`} style={{ marginTop: 6 }}>{l}</div>)}
                {m.compare && (
                  <div style={{ overflowX: 'auto', marginTop: 10, background: '#fff', borderRadius: 16, padding: '10px 12px', boxShadow: '0 1px 3px rgba(15,23,42,0.08)' }}>
                    <table style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
                      <thead>
                        <tr>
                          <th />
                          {(m.compareCars || []).map((c, i) => <th key={c?.id || i} scope="col" style={{ textAlign: 'left', padding: '0 6px 4px', fontWeight: 800, maxWidth: 130, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c?.title || `#${i + 1}`}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {m.compare.rows.map((r) => (
                          <tr key={r.label} style={{ borderTop: '1px solid rgba(17,24,39,0.06)' }}>
                            <th scope="row" style={{ textAlign: 'left', color: '#6b7280', fontWeight: 500, padding: '5px 6px 5px 0', whiteSpace: 'nowrap' }}>{r.label}</th>
                            {r.values.map((v, i) => <td key={i} style={{ padding: '5px 6px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{v}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              {(m.cars || []).length > 0 && (
                <>
                  {/* The marketplace card look: photo on top, number, name, variant + km + state, crimson price, monthly. */}
                  <div className={`abp-rail${phone ? ' ph' : ''}`}>
                    {m.cars.map((c, ci) => {
                      const monthly = calcMonthly(c.price, c);
                      const facts = [c.variant, c.mileage != null && !c.isModelCard ? `${Number(c.mileage).toLocaleString('en-MY')} km` : null, c.state].filter(Boolean).join(' · ');
                      return (
                        <Link key={c.id} to={`/showroom/${c.slug}`} className="abp-sc">
                          <span style={{ position: 'relative', display: 'block', aspectRatio: '4 / 3', background: '#eceef1' }}>
                            {c.img && <img src={cdnImg(c.img, 480, 72)} alt="" loading="lazy" width="480" height="360" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
                            {m.cars.length > 1 && <span style={{ position: 'absolute', top: 8, left: 8, minWidth: 24, height: 24, padding: '0 7px', borderRadius: 999, background: 'rgba(15,17,21,0.78)', color: '#fff', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{ci + 1}</span>}
                          </span>
                          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '10px 12px 12px', minWidth: 0 }}>
                            <span style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</span>
                            {facts && <span style={{ fontSize: 12.5, color: '#6b7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{facts}</span>}
                            {Number(c.price) > 0
                              ? <span className="xd-crimson-text" style={{ alignSelf: 'flex-start', fontSize: 18, fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{c.isModelCard ? `${t('card.from')} ` : ''}RM {Number(c.price).toLocaleString('en-MY')}</span>
                              /* a listing with no price must never read "RM 0" */
                              : <span style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>{t('askbot.noPrice')}</span>}
                            {monthly && <span style={{ fontSize: 12.5, color: '#4b5563', fontVariantNumeric: 'tabular-nums' }}>{c.isModelCard ? t('card.fromMonthly', { n: monthly.toLocaleString('en-MY') }) : t('askbot.monthly', { m: monthly.toLocaleString('en-MY') })}</span>}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                  {m.cars.some((c) => calcMonthly(c.price, c)) && (() => {
                    // One rate when every card shares it; both when a new Proton/Perodua sits beside other cars (RATE-ONE).
                    const priced = m.cars.filter((c) => calcMonthly(c.price, c));
                    const local = priced.some((c) => isLocalNew(c));
                    const other = priced.some((c) => !isLocalNew(c));
                    const d = Math.round((1 - DEFAULT_LOAN_RATIO) * 100);
                    return <div style={{ fontSize: 13, color: '#6b7280' }}>{local && other
                      ? t('askbot.loanNoteMixed', { d, y: DEFAULT_TENURE_YEARS, rl: LOCAL_NEW_EIR, r: DEFAULT_EIR })
                      : t('askbot.loanNote', { d, y: DEFAULT_TENURE_YEARS, r: local ? LOCAL_NEW_EIR : DEFAULT_EIR })}</div>;
                  })()}
                </>
              )}
              {/* Quick replies only on the latest message, so old ones cannot rerun a stale search. */}
              {mi === messages.length - 1 && (m.actions || []).length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {m.actions.map((a, i) => (a.kind === 'human' ? (
                    <a key={i} href={waHref} target="_blank" rel="noopener noreferrer" className="abp-chip dark">
                      <MessageCircle size={15} /> {a.label}
                    </a>
                  ) : (
                    <button key={i} type="button" className={`abp-chip${sayPlus(a) ? ' plus' : ''}`} disabled={busy} onClick={() => onAction(a)}>
                      {sayPlus(a) && <span className="pl" aria-hidden><Plus size={12} strokeWidth={3} /></span>}{a.label}
                    </button>
                  )))}
                </div>
              )}
            </div>
          )))}
          {busy && (
            <div className="abp-in" aria-label={t('askbot.typing')} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="abp-tile" aria-hidden style={{ width: 24, height: 24, borderRadius: 7 }}><CarIcon size={13} /></span>
              <span className="abp-dots" aria-hidden><span /><span /><span /></span>
            </div>
          )}
          </div>
          )}
        </div>

        {/* Composer */}
        <form onSubmit={submit} style={{ flexShrink: 0, width: '100%', maxWidth: 660, margin: '0 auto', padding: phone ? '8px 12px calc(12px + env(safe-area-inset-bottom, 0px))' : '8px 16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', borderRadius: 14, padding: '6px 6px 6px 16px', boxShadow: '0 0 0 1px rgba(17,24,39,.08), 0 8px 24px -12px rgba(15,23,42,.18)' }}>
            <input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200}
              placeholder={t('askbot.ph')} aria-label={t('askbot.ph')} enterKeyHint="send" autoComplete="off"
              style={{ flex: 1, minWidth: 0, height: 40, border: 'none', outline: 'none', background: 'none', fontSize: 16, color: '#111827', fontFamily: 'inherit' }} />
            <button type="submit" disabled={busy || !draft.trim()} className="xd-crimson-fill"
              style={{ height: 44, borderRadius: 10, border: 'none', padding: '0 16px', display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'inherit', fontSize: 14.5, fontWeight: 700, cursor: 'pointer', flexShrink: 0, opacity: busy || !draft.trim() ? 0.5 : 1 }}>
              {t('askbot.send')} <ArrowUpRight size={16} strokeWidth={2.4} />
            </button>
          </div>
        </form>
      </div>
    </>,
    document.body,
  );
}
