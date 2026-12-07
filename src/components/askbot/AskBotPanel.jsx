import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Smile, Sparkles, X, SendHorizontal, MessageCircle } from 'lucide-react';
import { supabase, publicClient } from '../../supabaseClient';
import { useModalHistory } from '../../hooks/useModalHistory';
import useVisualViewport from '../../hooks/useVisualViewport';
import { trackEvent, getOrCreateSessionId } from '../../utils/analytics';
import { hasConsent } from '../../utils/consent';
import { classifyTurn, failureRow } from '../../utils/askBotFailures';
import { cleanSearchText } from '../../utils/searchTracking';
import { cdnImg } from '../../utils/img';
import { calcMonthly } from '../../utils/financing';
import { OPS_WHATSAPP } from '../../utils/planConfig';
import { think, termsFor, forget, rerun, EMPTY_MEMORY } from '../../utils/askBot';
import { loadIndex, loadTerms, loadCards } from './askBotData';
import { chipLabel, summaryOf } from './askLabels';

// The chat of the car assistant (ASK-2). Rule-based, no AI: replies come from askBot.js over the
// live stock, so every car it shows is listed, at its real price. It says it is automatic (header),
// waits about 3 s "typing" before each answer (owner's spec), and offers a person on WhatsApp
// (OPS_WHATSAPP, the one Drevo number; a human presses send) whenever it cannot help.
// The conversation lives in sessionStorage only: it follows the buyer from "/" to "/showroom" and
// is gone when the tab closes. Nothing typed here is sent anywhere except the cleaned search text
// in analytics (cleanSearchText drops phone / IC / email-like text).

const STORE = 'xd_askbot_v1';
const TYPING_MS = 3000;
const PER_REPLY = 4;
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
    if (s && Array.isArray(s.messages)) return s;
  } catch { /* fall through */ }
  return null;
}

export default function AskBotPanel({ onClose, phone, bottom, right }) {
  const { t } = useTranslation();
  const saved = useRef(readStore()).current;
  const [messages, setMessages] = useState(() => saved?.messages || []);
  const [memory, setMemory] = useState(() => saved?.memory || EMPTY_MEMORY);
  const [queue, setQueue] = useState(() => saved?.queue || { more: [], maybes: [], missing: [] });
  const [lastAsk, setLastAsk] = useState(() => saved?.lastAsk || '');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const vv = useVisualViewport();

  useModalHistory(true, onClose);

  // Phone: a full-screen chat, so the page behind must not scroll.
  useEffect(() => {
    if (!phone) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [phone]);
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
    setMessages([{ id: mid(), from: 'bot', text: t('askbot.r.hello'), actions: examples.map((e) => ({ kind: 'say', label: e })) }]);
  }, []); // eslint-disable-line

  useEffect(() => {
    try { sessionStorage.setItem(STORE, JSON.stringify({ messages: messages.slice(-MAX_MESSAGES), memory, queue, lastAsk })); } catch { /* full or private */ }
  }, [messages, memory, queue, lastAsk]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  useEffect(() => { if (!phone) inputRef.current?.focus(); }, [phone]);

  const humanAction = { kind: 'human', label: t('askbot.a.human') };
  const resetAction = { kind: 'reset', label: t('askbot.a.reset') };
  const missingWords = (keys) => keys.map((k) => t(`askbot.m.${k}`)).join(', ');

  // Turn the brain's answer into a chat message (fetching the few cards it shows).
  const compose = useCallback(async (r) => {
    const what = summaryOf(r.memory.constraints, t);
    const lines = [];
    // Say what was understood, like a person repeating it back, so a wrong guess can be corrected.
    (r.notes || []).forEach((n) => {
      if (n.key === 'fixed') lines.push(t('askbot.n.fixed', { list: n.fixes.map((f) => `"${f.from}" = ${f.to}`).join(', ') }));
      else if (n.key === 'people') lines.push(t('askbot.n.people', { n: n.n }));
      else if (n.key === 'counted') lines.push(t('askbot.n.counted', { n: n.n }));
      else if (n.key === 'newSearch') lines.push(t('askbot.n.newSearch'));
      else if (n.key === 'restarted' && n.gone?.length) lines.push(t('askbot.n.restarted', { what: summaryOf(n.gone, t) }));
      else if (n.key === 'faq') lines.push(t(`askbot.faq.${n.faq}`));
    });
    if (r.dropped?.length) lines.push(t('askbot.r.dropped', { words: r.dropped.map((w) => `"${w}"`).join(', ') }));
    if (r.newHint) lines.push(t('askbot.r.newHint'));
    const nextQueue = { more: [], maybes: [], missing: [] };
    let text; let ids = []; const actions = [];

    switch (r.intent) {
      case 'greet': text = t('askbot.r.greet'); examples.forEach((e) => actions.push({ kind: 'say', label: e })); break;
      case 'thanks': text = t('askbot.r.thanks'); break;
      case 'reset': text = t('askbot.r.reset'); examples.forEach((e) => actions.push({ kind: 'say', label: e })); break;
      case 'human': text = t('askbot.r.human'); actions.push(humanAction); break;
      case 'faq':
        text = t(`askbot.faq.${r.faq}`);
        if (r.faq === 'bot') examples.forEach((e) => actions.push({ kind: 'say', label: e }));
        else actions.push(humanAction);
        break;
      case 'unclear':
        text = t('askbot.r.unclear');
        examples.slice(0, 2).forEach((e) => actions.push({ kind: 'say', label: e }));
        actions.push(humanAction);
        break;
      case 'results': {
        const all = r.result.matches.map((x) => x.id);
        ids = all.slice(0, PER_REPLY);
        nextQueue.more = all.slice(PER_REPLY);
        text = all.length === 1 ? t('askbot.r.found1', { what }) : t('askbot.r.found', { count: all.length, what });
        if (nextQueue.more.length) actions.push({ kind: 'more', label: t('askbot.a.more', { n: nextQueue.more.length }) });
        if (r.result.maybes.length) {
          nextQueue.maybes = r.result.maybes.map((m) => m.row.id);
          nextQueue.missing = Array.from(new Set(r.result.maybes.flatMap((m) => m.missing)));
          lines.push(t('askbot.r.alsoMaybe', { count: nextQueue.maybes.length, missing: missingWords(nextQueue.missing) }));
          actions.push({ kind: 'maybes', label: t('askbot.a.maybes', { n: nextQueue.maybes.length }) });
        }
        actions.push(resetAction);
        break;
      }
      case 'maybes': {
        const all = r.result.maybes.map((m) => m.row.id);
        const missing = Array.from(new Set(r.result.maybes.flatMap((m) => m.missing)));
        ids = all.slice(0, PER_REPLY);
        nextQueue.more = all.slice(PER_REPLY);
        text = t('askbot.r.maybes', { count: all.length, what, missing: missingWords(missing) });
        if (nextQueue.more.length) actions.push({ kind: 'more', label: t('askbot.a.more', { n: nextQueue.more.length }) });
        actions.push(resetAction);
        break;
      }
      case 'none':
      default: {
        text = t('askbot.r.none', { what });
        r.closest.forEach((x) => {
          const c = r.memory.constraints.find((k) => k.id === x.id);
          if (c) actions.push({ kind: 'without', id: x.id, label: t('askbot.a.without', { label: chipLabel(c, t), n: x.count }) });
        });
        lines.push(t('askbot.r.humanOffer'));
        actions.push(humanAction, resetAction);
      }
    }
    let cars = [];
    if (ids.length) {
      try { cars = await loadCards(ids); } catch { lines.push(t('askbot.r.cardsFailed')); }
    }
    return { msg: { id: mid(), from: 'bot', text, lines, cars, actions }, nextQueue };
  }, [t]); // eslint-disable-line

  // One turn: the buyer's words appear, "typing" for ~3 s, then the answer.
  const turn = async (userText, work, onError) => {
    if (busy) return;
    if (userText) setMessages((m) => [...m, { id: mid(), from: 'me', text: userText }]);
    setBusy(true);
    const started = Date.now();
    let reply;
    try { reply = await work(); } catch (e) {
      reply = { msg: { id: mid(), from: 'bot', text: t('askbot.r.error'), actions: [humanAction] } };
      onError?.(reply.msg, e);
    }
    await sleep(Math.max(0, TYPING_MS - (Date.now() - started)));
    setMessages((m) => [...m, reply.msg].slice(-MAX_MESSAGES));
    if (reply.nextQueue) setQueue(reply.nextQueue);
    setBusy(false);
  };

  const ask = (text) => turn(text, async () => {
    const ix = await loadIndex();
    const termIds = await loadTerms(termsFor(text, memory, ix.vocab));
    const r = think(text, memory, { rows: ix.rows, vocab: ix.vocab, termIds });
    if (r.intent === 'more') return showQueue('more');
    setMemory(r.memory);
    if (r.result) {
      setLastAsk(summaryOf(r.memory.constraints, t) || text);
      trackEvent(supabase, 'search_run', { metadata: {
        surface: 'assistant', q: cleanSearchText(text), filters: r.memory.constraints.map((c) => c.kind).sort(),
        results: r.result.matches.length + r.result.maybes.length, sort: r.memory.sort || 'newest',
      } });
    }
    const out = await compose(r);
    logFailure(text, classifyTurn(r), out.msg);
    return out;
  }, (msg, e) => logFailure(text, { kind: 'error', detail: { message: String(e?.message || e).slice(0, 120) } }, msg));

  // "Show more" / "Show those": the next cars from the last answer, no new search.
  const showQueue = async (which) => {
    const list = queue[which] || [];
    if (!list.length) return { msg: { id: mid(), from: 'bot', text: t('askbot.r.noMore'), actions: [resetAction] } };
    const ids = list.slice(0, PER_REPLY);
    const rest = list.slice(PER_REPLY);
    const cars = await loadCards(ids);
    const actions = [];
    if (rest.length) actions.push({ kind: which, label: t('askbot.a.more', { n: rest.length }) });
    actions.push(resetAction);
    const text = which === 'maybes' ? t('askbot.r.maybeList', { missing: missingWords(queue.missing || []) }) : t('askbot.r.more');
    return { msg: { id: mid(), from: 'bot', text, cars, actions }, nextQueue: { ...queue, [which]: rest } };
  };

  const onAction = (a) => {
    if (busy) return;
    if (a.kind === 'say') { ask(a.label); return; }
    if (a.kind === 'more' || a.kind === 'maybes') { turn(a.label, () => showQueue(a.kind)); return; }
    if (a.kind === 'reset') {
      turn(a.label, async () => { setMemory(EMPTY_MEMORY); return compose({ intent: 'reset', memory: EMPTY_MEMORY }); });
      return;
    }
    if (a.kind === 'without') {
      turn(a.label, async () => {
        const ix = await loadIndex();
        const mem = forget(memory, a.id);
        const termIds = await loadTerms(mem.constraints.filter((c) => c.kind === 'term').map((c) => c.value));
        const r = rerun(mem, { rows: ix.rows, termIds });
        setMemory(r.memory);
        return compose(r);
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

  const waHref = `https://wa.me/${OPS_WHATSAPP}?text=${encodeURIComponent(t('askbot.waText', { q: lastAsk || '-' }))}`;

  const box = phone
    ? { position: 'fixed', left: 0, right: 0, top: vv.offsetTop, height: vv.height, borderRadius: 0 }
    : { position: 'fixed', right, bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`, width: 380, height: `min(600px, calc(100vh - ${bottom + 24}px))`, borderRadius: 20 };

  return createPortal(
    <div role="dialog" aria-modal={phone} aria-label={t('askbot.title')} className="abp"
      style={{ ...box, zIndex: 9000, background: '#fff', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: phone ? 'none' : '0 24px 60px -16px rgba(15,23,42,0.35), 0 0 0 1px rgba(15,23,42,0.06)', fontFamily: 'var(--xd-font-body)', color: '#0f1115' }}>
      <style>{`
        .abp-dots span { width: 6px; height: 6px; border-radius: 999px; background: #9ca3af; display: inline-block; margin: 0 2px; animation: abpDot 1.2s infinite ease-in-out; }
        .abp-dots span:nth-child(2) { animation-delay: .15s } .abp-dots span:nth-child(3) { animation-delay: .3s }
        @keyframes abpDot { 0%, 60%, 100% { transform: translateY(0); opacity: .5 } 30% { transform: translateY(-4px); opacity: 1 } }
        .abp-in { animation: abpIn 260ms cubic-bezier(.22,1,.36,1) both }
        @keyframes abpIn { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
        @media (prefers-reduced-motion: reduce) { .abp-dots span, .abp-in { animation: none } }
        .abp-act { border: none; background: #f2f3f5; color: #0f1115; font: inherit; font-size: 13px; font-weight: 600; border-radius: 999px; padding: 0 13px; min-height: 34px; cursor: pointer; text-align: left; }
        .abp-act:disabled { opacity: .5; cursor: default }
        @media (hover: hover) { .abp-act:not(:disabled):hover { background: #e7e9ec } .abp-car:hover { background: #f7f7f8 } }
      `}</style>

      {/* Header: who this is, said plainly */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: phone ? 'calc(10px + env(safe-area-inset-top, 0px)) 8px 10px 14px' : '12px 8px 12px 14px', borderBottom: '1px solid rgba(17,24,39,0.07)', flexShrink: 0 }}>
        <span className="xd-crimson-fill" aria-hidden style={{ position: 'relative', width: 38, height: 38, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Smile size={21} />
          <span style={{ position: 'absolute', top: -2, right: -2, width: 15, height: 15, borderRadius: 999, background: '#fff', color: '#c0102f', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(15,23,42,.2)' }}><Sparkles size={9} strokeWidth={2.6} /></span>
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 800 }}>{t('askbot.title')}</div>
          <div style={{ fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t('askbot.sub')}</div>
        </div>
        <button type="button" onClick={onClose} aria-label={t('askbot.close')}
          style={{ width: 44, height: 44, border: 'none', background: 'none', color: '#374151', borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <X size={20} />
        </button>
      </div>

      {/* Conversation */}
      <div ref={listRef} role="log" aria-live="polite" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 12px 8px', background: '#f7f7f8', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {messages.map((m, mi) => (m.from === 'me' ? (
          <div key={m.id} className="abp-in" style={{ alignSelf: 'flex-end', maxWidth: '82%', background: '#0f1115', color: '#fff', padding: '9px 13px', borderRadius: '16px 16px 4px 16px', fontSize: 14, lineHeight: 1.4, overflowWrap: 'anywhere' }}>{m.text}</div>
        ) : (
          <div key={m.id} className="abp-in" style={{ alignSelf: 'flex-start', maxWidth: '92%', display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
            <div style={{ background: '#fff', padding: '10px 13px', borderRadius: '16px 16px 16px 4px', fontSize: 14, lineHeight: 1.45, boxShadow: '0 1px 2px rgba(15,23,42,0.06)', overflowWrap: 'anywhere' }}>
              {m.text}
              {(m.lines || []).map((l, i) => <div key={i} style={{ marginTop: 6, color: '#4b5563', fontSize: 13 }}>{l}</div>)}
            </div>
            {(m.cars || []).length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {m.cars.map((c) => {
                  const monthly = calcMonthly(c.price);
                  return (
                    <Link key={c.id} to={`/showroom/${c.slug}`} className="abp-car"
                      style={{ display: 'flex', gap: '10px', alignItems: 'center', background: '#fff', borderRadius: 14, padding: 8, textDecoration: 'none', color: 'inherit', boxShadow: '0 1px 2px rgba(15,23,42,0.06)', minWidth: 0 }}>
                      <span style={{ width: 84, height: 62, borderRadius: 10, overflow: 'hidden', flexShrink: 0, background: '#eceef1' }}>
                        {c.img && <img src={cdnImg(c.img, 240, 65)} alt="" loading="lazy" width="84" height="62" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
                      </span>
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</span>
                        {c.variant && <span style={{ display: 'block', fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.variant}</span>}
                        <span style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#c0102f', fontVariantNumeric: 'tabular-nums' }}>
                          RM {Number(c.price || 0).toLocaleString('en-MY')}
                          {monthly && <span style={{ fontSize: 11.5, fontWeight: 600, color: '#6b7280', marginLeft: 6 }}>{t('askbot.monthly', { m: monthly.toLocaleString('en-MY') })}</span>}
                        </span>
                        <span style={{ display: 'block', fontSize: 11.5, color: '#6b7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {[c.mileage != null ? `${Number(c.mileage).toLocaleString('en-MY')} km` : null, c.state].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
            {/* Quick replies only on the latest message, so old ones cannot rerun a stale search. */}
            {mi === messages.length - 1 && (m.actions || []).length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {m.actions.map((a, i) => (a.kind === 'human' ? (
                  <a key={i} href={waHref} target="_blank" rel="noopener noreferrer" className="abp-act"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', background: '#0f1115', color: '#fff' }}>
                    <MessageCircle size={14} /> {a.label}
                  </a>
                ) : (
                  <button key={i} type="button" className="abp-act" disabled={busy} onClick={() => onAction(a)}>{a.label}</button>
                )))}
              </div>
            )}
          </div>
        )))}
        {busy && (
          <div className="abp-in" aria-label={t('askbot.typing')} style={{ alignSelf: 'flex-start', background: '#fff', padding: '12px 14px', borderRadius: '16px 16px 16px 4px', boxShadow: '0 1px 2px rgba(15,23,42,0.06)' }}>
            <span className="abp-dots" aria-hidden><span /><span /><span /></span>
          </div>
        )}
      </div>

      {/* Composer */}
      <form onSubmit={submit} style={{ display: 'flex', gap: '8px', alignItems: 'center', padding: phone ? '10px 10px calc(10px + env(safe-area-inset-bottom, 0px))' : '10px', borderTop: '1px solid rgba(17,24,39,0.07)', background: '#fff', flexShrink: 0 }}>
        <input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200}
          placeholder={t('askbot.ph')} aria-label={t('askbot.ph')} enterKeyHint="send" autoComplete="off"
          style={{ flex: 1, minWidth: 0, height: 44, border: 'none', outline: 'none', background: '#f2f3f5', borderRadius: 12, padding: '0 14px', fontSize: 16, color: '#0f1115', fontFamily: 'inherit' }} />
        <button type="submit" disabled={busy || !draft.trim()} aria-label={t('askbot.send')} className="xd-crimson-fill"
          style={{ width: 44, height: 44, borderRadius: 12, border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0, opacity: busy || !draft.trim() ? 0.45 : 1 }}>
          <SendHorizontal size={19} />
        </button>
      </form>
    </div>,
    document.body,
  );
}
