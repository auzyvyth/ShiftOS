// OMNICHAT (2026-12-23): one Facebook / Instagram conversation, read and answered inside Drevo.
//
// Shown by: SellerInbox.jsx (Salesman Premium, Chat tab) and SocialChatButton.jsx (the lead
// drawer). Full screen on a phone, pinned to the visible area so the keyboard never
// covers the text box.
// Reads and sends ONLY through the edge function `zernio-seller` (inbox_thread / inbox_send,
// supabase/functions/zernio-seller/inbox.ts), with the social_leads row id. That function checks
// the chat is the caller's own and applies Meta's reply window: nothing here is trusted.
// Every message is a stranger's text: rendered as plain text, never as HTML or a link.
//
// Longer explanations sit behind an InfoHint circle (owner, 2026-12-23).
// Look: the Premium chat palette (THEMES.premium); no tint, pill or badge.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { premiumDark as P } from '../../../theme/tokens';
import { callSeller } from '../../autopost/sellerZernioApi';
import useVisualViewport from '../../../hooks/useVisualViewport';
import { useModalHistory } from '../../../hooks/useModalHistory';
import { socialReplyTarget } from '../../../utils/socialReply';
import InfoHint from '../../ui/InfoHint';
import { THEMES } from '../ChatThread';
import { StageButton, StageStrip, STAGE_PATH } from '../ChatStage';
import { STAGE_CONFIG, canonicalStage } from '../../../lib/leadsHelpers';
import { MAX_BYTES } from '../../../../supabase/functions/_shared/inboxReply.js';

const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';
const bytes = (s) => new TextEncoder().encode(s).length;
const iconButton = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: 10, background: P.raised, border: 'none', color: P.textSec, cursor: 'pointer', flexShrink: 0 };

// Which ways of answering are open right now, best first.
export function replyWays(thread) {
  if (!thread) return [];
  const ways = [];
  if (thread.window?.state === 'open' || thread.window?.state === 'late') ways.push('dm');
  if (thread.comment?.can_dm) ways.push('private');
  if (thread.comment?.can_public) ways.push('comment');
  return ways;
}

export default function SocialThread({ chat, onClose, onSent, onOpenOutside }) {
  const { t, i18n } = useTranslation();
  const [thread, setThread] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState(null);
  const [showStage, setShowStage] = useState(false);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState(null); // { bad, text }
  const sendKey = useRef(null);           // same text retried = same key, so it cannot send twice
  const bottom = useRef(null);
  const vv = useVisualViewport();
  useModalHistory(true, onClose);

  const net = t(`salesmanPremium.source.${chat.platform}`);
  const when = (iso) => (iso ? new Date(iso).toLocaleString(i18n.language === 'en' ? 'en-MY' : 'ms-MY', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
  const errorText = (code) => t(`socialChat.err.${code}`, { net, defaultValue: t('socialChat.err.generic') });

  const load = useCallback(async () => {
    const { data, err } = await callSeller({ action: 'inbox_thread', social_id: chat.id });
    if (err || !data?.ok) { setLoadError(err?.error || 'generic'); return; }
    setLoadError(null);
    setThread(data);
  }, [chat.id]);

  // Read once, then every 30 seconds while it is on screen (a buyer may be typing back).
  useEffect(() => {
    load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, []);

  const count = thread?.messages?.length || 0;
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [count]);

  const ways = replyWays(thread);
  const way = ways.includes(picked) ? picked : ways[0] || null;
  const size = bytes(text.trim());

  const send = async () => {
    if (!way || !size || size > MAX_BYTES || sending) return;
    setSending(true); setNote(null);
    const body = text.trim();
    if (sendKey.current?.body !== body || sendKey.current?.way !== way) sendKey.current = { body, way, id: crypto.randomUUID() };
    const { data, err } = await callSeller({ action: 'inbox_send', social_id: chat.id, way, text: body, key: sendKey.current.id });
    setSending(false);
    if (err || !data?.ok) {
      setNote({ bad: true, text: errorText(err?.error || 'generic') });
      load();
      return;
    }
    setText('');
    sendKey.current = null;
    if (way !== 'dm') setNote({ bad: false, text: t(way === 'comment' ? 'socialChat.sentComment' : 'socialChat.sentPrivate') });
    onSent?.();
    load();
  };

  // Why the box is closed, or how long it stays open.
  const status = () => {
    if (!thread) return null;
    const w = thread.window;
    if (w.state === 'open') return { text: t('socialChat.window.open', { time: when(w.until) }) };
    if (w.state === 'late') return { text: t('socialChat.window.open', { time: when(w.until) }), info: 'late' };
    if (ways.length) return null;
    const key = w.state === 'closed' ? 'closed' : thread.comment?.dm_sent ? 'dmSent' : 'waiting';
    return { text: t(`socialChat.window.${key}`), info: key, stop: true };
  };
  const line = status();
  const outside = socialReplyTarget(chat);
  const sub = [net, chat.handle ? `@${chat.handle}` : '', chat.car].filter(Boolean).join(' · ');
  const theme = THEMES.premium;
  const stage = chat.stage ? canonicalStage(chat.stage) : null;

  return createPortal(
    // stopPropagation: a portal still passes clicks to the drawer that opened it.
    <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label={chat.name || net}
      style={{ position: 'fixed', top: vv.offsetTop, left: 0, right: 0, height: vv.height, zIndex: 10600, background: P.canvas, display: 'flex', flexDirection: 'column', fontFamily: font }}>
      <div style={{ background: P.card, borderBottom: `1px solid ${P.line}`, flexShrink: 0 }}>
        <div style={{ maxWidth: 780, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px' }}>
          <button type="button" onClick={onClose} aria-label={t('sellerInbox.back')} style={iconButton}><ArrowLeft size={16} /></button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: P.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{chat.name || net}</p>
            <p style={{ margin: 0, fontSize: 11.5, color: P.textSec, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</p>
          </div>
          {stage && <StageButton stage={stage} stageCfg={STAGE_CONFIG[stage]} show={showStage} onToggle={() => setShowStage((v) => !v)} t={theme} prem rowActive={P.raised} radius={10} />}
          <a href={outside.href} target="_blank" rel="noopener noreferrer" onClick={onOpenOutside} aria-label={t('socialChat.openIn', { net })} style={iconButton}><ExternalLink size={15} /></a>
        </div>
        {showStage && stage && <StageStrip stage={stage} stageIdx={STAGE_PATH.indexOf(stage)} t={theme} prem />}
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <div style={{ maxWidth: 780, margin: '0 auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!thread && !loadError && <p style={{ textAlign: 'center', color: P.textSec, fontSize: 13 }}>{t('socialChat.loading')}</p>}
          {loadError && <p role="status" style={{ textAlign: 'center', color: P.accentText, fontSize: 13, lineHeight: 1.6 }}>{errorText(loadError)}</p>}
          {/* The chat could not be read: still show what brought them in. */}
          {loadError && !thread && chat.message && (
            <div style={{ alignSelf: 'flex-start', maxWidth: '82%', background: P.raised, color: P.text, borderRadius: 14, padding: '8px 12px', fontSize: 13.5, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{chat.message}</div>
          )}
          {thread?.comment && (
            <div style={{ border: `1px solid ${P.line}`, borderRadius: P.radius.row, padding: '10px 12px' }}>
              <p style={{ margin: 0, fontSize: 11, color: P.textMuted }}>{t('salesmanPremium.socialLead.comment', { net })} · {when(thread.comment.at)}</p>
              <p style={{ margin: '5px 0 0', fontSize: 13.5, color: P.text, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{thread.comment.text}</p>
            </div>
          )}
          {thread?.messages.map((m) => (
            <div key={m.id} style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
              <div style={{ background: m.mine ? P.accent : P.raised, color: m.mine ? P.onAccent : P.text, borderRadius: 14, padding: '8px 12px', fontSize: 13.5, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {m.deleted ? t('socialChat.deleted') : m.text}
                {m.file && <span style={{ display: 'block', fontSize: 12, opacity: 0.85 }}>{t('socialChat.attachment', { net })}</span>}
              </div>
              <p style={{ margin: '3px 2px 0', fontSize: 10.5, color: P.textMuted, textAlign: m.mine ? 'right' : 'left' }}>{when(m.at)}</p>
            </div>
          ))}
          <div ref={bottom} />
        </div>
      </div>

      {thread && (
        <div style={{ background: P.card, borderTop: `1px solid ${P.line}`, flexShrink: 0 }}>
          <div style={{ maxWidth: 780, margin: '0 auto', padding: '10px 14px calc(12px + env(safe-area-inset-bottom))' }}>
            {line && (
              <p style={{ margin: '0 0 8px', fontSize: 11.5, color: line.stop ? P.text : P.textMuted, lineHeight: 1.5 }}>
                {line.text}{line.info && <InfoHint text={t(`socialChat.info.${line.info}`)} />}
              </p>
            )}
            {note && <p role="status" style={{ margin: '0 0 8px', fontSize: 12.5, color: note.bad ? P.accentText : P.up, lineHeight: 1.5 }}>{note.text}</p>}
            {(ways.length > 1 || (way && way !== 'dm')) && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                {ways.map((w) => (
                  <button key={w} type="button" aria-pressed={w === way} onClick={() => setPicked(w)}
                    style={{ height: 34, padding: '0 12px', borderRadius: 10, background: 'transparent', border: `1px solid ${w === way ? P.accent : P.line}`, color: w === way ? P.text : P.textSec, fontSize: 12.5, fontWeight: 600, fontFamily: font, cursor: 'pointer' }}>
                    {t(`socialChat.way.${w}`)}
                  </button>
                ))}
              </div>
            )}
            {way && (
              <>
                {way !== 'dm' && (
                  <p style={{ margin: '0 0 8px', fontSize: 11.5, color: P.textMuted, lineHeight: 1.5 }}>
                    {t(`socialChat.wayHint.${way}`)}{way === 'private' && <InfoHint text={t('socialChat.info.private')} />}
                  </p>
                )}
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={MAX_BYTES}
                    placeholder={t('socialChat.placeholder')} aria-label={t('socialChat.placeholder')}
                    style={{ flex: 1, minWidth: 0, resize: 'none', background: P.raised, color: P.text, border: 'none', borderRadius: 12, padding: '10px 12px', fontSize: 16, lineHeight: 1.4, fontFamily: font }} />
                  <button type="button" onClick={send} disabled={sending || !size || size > MAX_BYTES} className="lk-red"
                    style={{ height: 42, padding: '0 16px', borderRadius: 10, border: 'none', color: P.onAccent, fontSize: 13, fontWeight: 600, fontFamily: font, cursor: 'pointer', opacity: sending || !size || size > MAX_BYTES ? 0.5 : 1 }}>
                    {t(sending ? 'socialChat.sending' : 'socialChat.send')}
                  </button>
                </div>
                {size > MAX_BYTES && <p style={{ margin: '6px 0 0', fontSize: 11.5, color: P.accentText }}>{t('socialChat.err.too_long')}</p>}
              </>
            )}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
