// OMNICHAT (2026-12-23): one Facebook / Instagram conversation, in the shape the normal chat
// screen already reads, so ChatThread.jsx draws it like any other chat.
//
// Used by: components/chat/ChatThread.jsx when the thread id is `social:<social_leads id>`
// (ids from useSocialChats.js and ChatSheet.jsx).
// Reads and sends ONLY through the edge function `zernio-seller` (inbox_thread / inbox_send,
// supabase/functions/zernio-seller/inbox.ts). That function checks the chat is the caller's own
// and applies Meta's reply window: nothing here is trusted. Nothing is stored.
// SEEN-TICKS (2026-12-25): the seller's messages carry Meta's delivered / read times (shaped in
// _shared/inboxReply.js) so the bubble shows one tick, two ticks or two blue ticks; markRead() asks
// zernio-seller `inbox_read` to show the buyer "Seen" once the seller has the chat open.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../supabaseClient';
import { callSeller } from '../../autopost/sellerZernioApi';
import { socialReplyTarget } from '../../../utils/socialReply';

// Base64 for the server. A transparent cut-out arrives as WebP, which Meta refuses: made JPEG here.
async function toSendable(file) {
  let blob = file;
  if (file.type === 'image/webp') {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width; canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
    blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  }
  return new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result).split(',')[1] || '');
    reader.onerror = fail;
    reader.readAsDataURL(blob);
  });
}

const PREFIX = 'social:';
export const isSocialId = (id) => typeof id === 'string' && id.startsWith(PREFIX);
export const socialThreadId = (rowId) => `${PREFIX}${rowId}`;

export function useSocialThread(threadId) {
  const { t } = useTranslation();
  const rowId = isSocialId(threadId) ? threadId.slice(PREFIX.length) : null;
  const [row, setRow] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  // The seller's own messages show the moment they tap send (CHAT-INSTANT); the real send
  // runs behind, one after another so they arrive in order.
  const [outbox, setOutbox] = useState([]);
  const queue = useRef(Promise.resolve());
  const retryKeys = useRef(new Map()); // a failed text sent again keeps its key, so it cannot go twice
  const reads = useRef(0);
  const lastSeen = useRef(null); // social_leads.last_at: moves when the buyer writes
  const seenUpTo = useRef(''); // the newest buyer message already marked "Seen" for them
  const waitingSeen = useRef(false); // our newest message is not seen yet: read back sooner

  const load = useCallback(async () => {
    if (!rowId) return;
    const n = ++reads.current;
    const res = await callSeller({ action: 'inbox_thread', social_id: rowId });
    if (n !== reads.current) return; // a newer read is on its way
    if (res.err || !res.data?.ok) { setError(res.err?.error || 'generic'); return; }
    setError(null);
    setData(res.data);
  }, [rowId]);

  // Read once; then every 30 seconds while it is on screen, and at once when the buyer writes:
  // the webhook moves social_leads.last_at, which is one small row to look at every 3 seconds.
  // (The messages themselves are not stored, so they are read from Zernio only then.)
  useEffect(() => {
    setData(null); setError(null); setRow(null); setOutbox([]);
    retryKeys.current.clear(); lastSeen.current = null; seenUpTo.current = '';
    if (!rowId) return undefined;
    let dead = false;
    let looking = false;
    const visible = () => document.visibilityState === 'visible';
    (async () => {
      const res = await supabase.from('social_leads').select('lead_id, platform, kind, handle, link, message, last_at').eq('id', rowId).maybeSingle();
      if (dead) return;
      setRow(res.data || null);
      lastSeen.current = res.data?.last_at || null;
      load();
    })();
    const look = async () => {
      if (looking || !visible()) return;
      looking = true;
      const { data: r } = await supabase.from('social_leads').select('last_at').eq('id', rowId).maybeSingle();
      looking = false;
      if (dead || !r) return;
      if (lastSeen.current && r.last_at !== lastSeen.current) load();
      lastSeen.current = r.last_at;
    };
    const back = () => { if (visible()) load(); };
    // Every 30 seconds; every 10 while our last message waits for its blue ticks.
    let ticks = 0;
    const tick = () => { ticks += 1; if (waitingSeen.current || ticks % 3 === 0) back(); };
    const watch = window.setInterval(look, 3000);
    const timer = window.setInterval(tick, 10000);
    document.addEventListener('visibilitychange', back);
    return () => {
      dead = true; window.clearInterval(watch); window.clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, [rowId, load]);

  const net = row ? t(`salesmanPremium.source.${row.platform}`) : '';
  const errorText = (code) => t(`socialChat.err.${code}`, { net, defaultValue: t('socialChat.err.generic') });

  // 'dm' = in the conversation; 'private' = the one DM a comment allows; null = cannot send now.
  const windowState = data?.window?.state;
  // A comment allows one DM only: once it is on its way, the box closes.
  const privateUsed = outbox.some((m) => m.way === 'private');
  const way = windowState === 'open' || windowState === 'late' ? 'dm' : data?.comment?.can_dm && !privateUsed ? 'private' : null;

  // Bubbles. A comment (or, if the chat cannot be read, the stored first message) comes first.
  const messages = [];
  const opener = data?.comment
    ? { text: data.comment.text, at: data.comment.at }
    : (error && !data && row?.message ? { text: row.message, at: row.last_at } : null);
  if (opener) messages.push({ id: 'opener', sender_role: 'buyer', body: opener.text, created_at: opener.at });
  for (const m of data?.messages || []) {
    const note = m.deleted ? t('socialChat.deleted') : m.file ? t('socialChat.attachment', { net }) : '';
    messages.push({
      id: m.id, sender_role: m.mine ? 'seller' : 'buyer', body: [m.text, note].filter(Boolean).join('\n'), media: m.media, created_at: m.at,
      delivered_at: m.delivered_at || null, read_at: m.read_at || null, failed: m.send_failed === true,
    });
  }
  const newest = (data?.messages || []).filter((m) => !m.deleted).slice(-1)[0];
  waitingSeen.current = !!newest?.mine && !newest.read_at && !newest.send_failed;
  // What the seller just sent, until the conversation read back holds it.
  const arrived = (data?.messages || []).filter((m) => m.mine);
  for (const o of outbox) {
    const k = arrived.findIndex((m) => !o.known.has(m.id) && (o.media ? (m.media?.length > 0 || m.file) : m.text.trim() === o.body));
    if (k === -1) messages.push(o);
    else arrived.splice(k, 1);
  }

  // The one line over the text box (or in its place), only when there is something to say.
  let line = null;
  if (error) line = { text: errorText(error) };
  else if (data && way === 'private') line = { text: t('socialChat.oneDm'), info: t('socialChat.info.private') };
  else if (data && !way) {
    const key = windowState === 'closed' ? 'closed' : data.comment?.dm_sent || privateUsed ? 'dmSent' : 'waiting';
    const target = socialReplyTarget(row);
    line = { text: t(`socialChat.window.${key}`), info: t(`socialChat.info.${key}`), href: target.href, action: t('socialChat.openIn', { net }) };
  }

  const send = useCallback(async (text) => {
    const body = (text || '').trim();
    if (!body || !rowId || !way) return { ok: false };
    const again = `${way}\n${body}`;
    const key = retryKeys.current.get(again) || crypto.randomUUID();
    retryKeys.current.delete(again);
    const mine = {
      id: `temp-${key}`, sender_role: 'seller', body, way, pending: true,
      created_at: new Date().toISOString(), known: new Set((data?.messages || []).map((m) => m.id)),
    };
    setOutbox((list) => [...list, mine]);
    const job = queue.current.then(() => callSeller({ action: 'inbox_send', social_id: rowId, way, text: body, key }));
    queue.current = job.catch(() => {});
    const res = await job.catch(() => ({ err: { error: 'network' } }));
    if (res.err || !res.data?.ok) {
      retryKeys.current.set(again, key);
      setOutbox((list) => list.filter((m) => m.id !== mine.id));
      load();
      return { ok: false, notice: errorText(res.err?.error || 'generic') };
    }
    setOutbox((list) => list.map((m) => (m.id === mine.id ? { ...m, pending: false } : m)));
    load();
    return { ok: true };
  }, [rowId, way, data, load, net]); // eslint-disable-line react-hooks/exhaustive-deps

  // A photo (JPEG / PNG) or a voice note (WAV). Only inside an open DM, and only once the server
  // says it takes files (can_media: an older deploy of zernio-seller does not).
  const canSendFile = way === 'dm' && !!data?.can_media;
  const sendFile = useCallback(async (file) => {
    if (!file || !rowId || !canSendFile) return { ok: false, notice: errorText('window_closed') };
    const key = crypto.randomUUID();
    const picture = file.type.startsWith('image/');
    const mine = {
      id: `temp-${key}`, sender_role: 'seller', body: '', way, pending: true, created_at: new Date().toISOString(),
      media: [{ type: picture ? 'image' : 'audio', url: URL.createObjectURL(file), blob: picture ? null : file }],
      known: new Set((data?.messages || []).map((m) => m.id)),
    };
    setOutbox((list) => [...list, mine]);
    const job = queue.current.then(async () => callSeller({ action: 'inbox_media', social_id: rowId, key, data: await toSendable(file) }));
    queue.current = job.catch(() => {});
    const res = await job.catch(() => ({ err: { error: 'network' } }));
    if (res.err || !res.data?.ok) {
      setOutbox((list) => list.filter((m) => m.id !== mine.id));
      load();
      return { ok: false, notice: errorText(res.err?.error || 'generic') };
    }
    setOutbox((list) => list.map((m) => (m.id === mine.id ? { ...m, pending: false } : m)));
    load();
    return { ok: true };
  }, [rowId, way, canSendFile, data, load, net]); // eslint-disable-line react-hooks/exhaustive-deps

  // The seller has the chat open: tell Meta, so the buyer sees "Seen". Once per new buyer message,
  // only while the page is in front (an open tab in the background has not seen anything).
  const lastIn = (data?.messages || []).filter((m) => !m.mine).slice(-1)[0]?.at || '';
  const markRead = useCallback(() => {
    if (!rowId || !lastIn || lastIn <= seenUpTo.current || document.visibilityState !== 'visible') return;
    seenUpTo.current = lastIn;
    callSeller({ action: 'inbox_read', social_id: rowId }).then(null, () => {});
    // Its alerts are answered too: off the bell and the Assistant's "Needs you" (SalesmanPremium
    // listens for the event; the database row is the seller's own, RLS "Salesman updates own").
    const leadId = row?.lead_id;
    if (!leadId) return;
    supabase.from('salesman_notifications').update({ is_read: true })
      .eq('type', 'social_lead').eq('ref_id', leadId).eq('is_read', false).then(() => {}, () => {});
    window.dispatchEvent(new CustomEvent('drevo:notifs-read', { detail: { type: 'social_lead', refId: leadId } }));
  }, [rowId, lastIn, row?.lead_id]);

  return { messages, loading: !!rowId && !data && !error, sending: false, send, sendFile, canSendFile, markRead, canSend: !!way, line, platform: row?.platform || data?.platform || null, leadId: row?.lead_id || null };
}
