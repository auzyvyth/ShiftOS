// OMNICHAT (2026-12-23): one Facebook / Instagram conversation, in the shape the normal chat
// screen already reads, so ChatThread.jsx draws it like any other chat.
//
// Used by: components/chat/ChatThread.jsx when the thread id is `social:<social_leads id>`
// (ids from useSocialChats.js and ChatSheet.jsx).
// Reads and sends ONLY through the edge function `zernio-seller` (inbox_thread / inbox_send,
// supabase/functions/zernio-seller/inbox.ts). That function checks the chat is the caller's own
// and applies Meta's reply window: nothing here is trusted. Nothing is stored.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../supabaseClient';
import { callSeller } from '../../autopost/sellerZernioApi';
import { socialReplyTarget } from '../../../utils/socialReply';

const PREFIX = 'social:';
export const isSocialId = (id) => typeof id === 'string' && id.startsWith(PREFIX);
export const socialThreadId = (rowId) => `${PREFIX}${rowId}`;

export function useSocialThread(threadId) {
  const { t } = useTranslation();
  const rowId = isSocialId(threadId) ? threadId.slice(PREFIX.length) : null;
  const [row, setRow] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const sendKey = useRef(null); // same text retried = same key, so it cannot send twice

  const load = useCallback(async () => {
    if (!rowId) return;
    const res = await callSeller({ action: 'inbox_thread', social_id: rowId });
    if (res.err || !res.data?.ok) { setError(res.err?.error || 'generic'); return; }
    setError(null);
    setData(res.data);
  }, [rowId]);

  // Read once, then every 30 seconds while it is on screen (a buyer may be typing back).
  useEffect(() => {
    setData(null); setError(null); setRow(null);
    if (!rowId) return undefined;
    let dead = false;
    (async () => {
      const res = await supabase.from('social_leads').select('platform, kind, handle, link, message, last_at').eq('id', rowId).maybeSingle();
      if (!dead) setRow(res.data || null);
    })();
    load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
    return () => { dead = true; window.clearInterval(timer); };
  }, [rowId, load]);

  const net = row ? t(`salesmanPremium.source.${row.platform}`) : '';
  const errorText = (code) => t(`socialChat.err.${code}`, { net, defaultValue: t('socialChat.err.generic') });

  // 'dm' = in the conversation; 'private' = the one DM a comment allows; null = cannot send now.
  const windowState = data?.window?.state;
  const way = windowState === 'open' || windowState === 'late' ? 'dm' : data?.comment?.can_dm ? 'private' : null;

  // Bubbles. A comment (or, if the chat cannot be read, the stored first message) comes first.
  const messages = [];
  const opener = data?.comment
    ? { text: data.comment.text, at: data.comment.at }
    : (error && !data && row?.message ? { text: row.message, at: row.last_at } : null);
  if (opener) messages.push({ id: 'opener', sender_role: 'buyer', body: opener.text, created_at: opener.at });
  for (const m of data?.messages || []) {
    const note = m.deleted ? t('socialChat.deleted') : m.file ? t('socialChat.attachment', { net }) : '';
    messages.push({ id: m.id, sender_role: m.mine ? 'seller' : 'buyer', body: [m.text, note].filter(Boolean).join('\n'), created_at: m.at });
  }

  // The one line over the text box (or in its place), only when there is something to say.
  let line = null;
  if (error) line = { text: errorText(error) };
  else if (data && way === 'private') line = { text: t('socialChat.oneDm'), info: t('socialChat.info.private') };
  else if (data && !way) {
    const key = windowState === 'closed' ? 'closed' : data.comment?.dm_sent ? 'dmSent' : 'waiting';
    const target = socialReplyTarget(row);
    line = { text: t(`socialChat.window.${key}`), info: t(`socialChat.info.${key}`), href: target.href, action: t('socialChat.openIn', { net }) };
  }

  const send = useCallback(async (text) => {
    const body = (text || '').trim();
    if (!body || !rowId || !way || sending) return { ok: false };
    if (sendKey.current?.body !== body || sendKey.current?.way !== way) sendKey.current = { body, way, id: crypto.randomUUID() };
    setSending(true);
    const res = await callSeller({ action: 'inbox_send', social_id: rowId, way, text: body, key: sendKey.current.id });
    setSending(false);
    if (res.err || !res.data?.ok) {
      load();
      return { ok: false, notice: errorText(res.err?.error || 'generic') };
    }
    sendKey.current = null;
    await load();
    return { ok: true };
  }, [rowId, way, sending, load, net]); // eslint-disable-line react-hooks/exhaustive-deps

  const markRead = useCallback(() => {}, []);

  return { messages, loading: !!rowId && !data && !error, sending, send, markRead, canSend: !!way, line, platform: row?.platform || data?.platform || null };
}
