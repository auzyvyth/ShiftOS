import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../supabaseClient';
import { usePersistentState } from './usePersistentState';
import useAuthCaptcha from './useAuthCaptcha';
import { isRealBuyer } from '../lib/buyerAuth';
import { isSubdomain } from './useTenant';
import { liveChannel } from "../lib/liveChannel";
import { voicePath, uploadVoice, removePhotos } from '../lib/chatPhotos';
import { getRef } from '../utils/refTracking';
import { trackEvent } from '../utils/analytics';

// In-app buyer <-> seller chat.
//
// Sensitive text is NOT masked here. The server already stored two versions of
// every message — `body` (raw) and `body_ai` (phone numbers, IC numbers and
// emails replaced). The UI renders body_ai by default and swaps to body when
// the reader taps. That keeps one redaction rule, in the database, instead of a
// second copy in JS that would drift out of sync with it.

// Ticks, WhatsApp-style: one for sent, two for delivered, two coloured for read.
export function tickState(msg) {
  if (msg.read_at) return 'read';
  if (msg.delivered_at) return 'delivered';
  if (msg.pending) return 'sending';
  return 'sent';
}

// A car sent into a chat renders as a card. Its fields come from
// chat_thread_cards, NEVER from car_listings: car_listings has no public read
// policy (the marketplace reads a view), so a buyer reading it directly gets
// null and sees plain text while the seller, who owns the car, sees the card.
// The function returns the thread's cars to its two parties only.
// CHAT-SEND (Build 3): a message can be a card (`kind` + `payload`, migration 20261222c_chat_send_kinds.sql).
// Until that migration is applied the two columns do not exist, and asking for them would fail the whole read.
// So the first read asks for them and, on "column does not exist", reads again without them and remembers that
// cards are not available yet (chatKindsReady() -> false). The + sheet (components/chat/send/) hides every card
// while this is false, so the chat works the same before and after the migration.
const MESSAGE_COLS = 'id, thread_id, sender_role, sender_id, body, body_ai, has_sensitive, created_at, delivered_at, read_at, listing_id';
const KIND_COLS = 'kind, payload';
let kindsReady = null; // null = not known yet, true / false after the first read
export const chatKindsReady = () => kindsReady === true;
// CHAT-VOICE: audio_path arrives with migration 20270103a_chat_voice.sql. Same rule as the cards:
// no mic button until a read has shown that the column is there.
let voiceReady = null;
export const chatVoiceReady = () => voiceReady === true;
const missingColumn = (err) => err && (err.code === '42703' || err.code === 'PGRST204' || /column .* does not exist/i.test(err.message || ''));

async function loadThreadCards(threadId) {
  const { data, error } = await supabase.rpc('chat_thread_cards', { p_thread_id: threadId });
  if (error) { console.error('chat_thread_cards:', error); return new Map(); }
  return new Map((data || []).map(c => [c.id, c]));
}

// Live messages for one thread, plus sending and receipts.
// role is 'buyer' or 'seller' — it decides which bubbles are mine.
export function useChatThread(threadId, role) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading]   = useState(false);
  const [sending, setSending]   = useState(false);
  const [error, setError]       = useState(null);
  const channelRef = useRef(null);

  const load = useCallback(async () => {
    if (!threadId) { setMessages([]); return; }
    setLoading(true);
    // Three optional column sets, each arriving with its own migration: image_paths (CHAT-PHOTOS,
    // 20261222a_chat_photos), kind + payload (CHAT-SEND, 20261222c_chat_send_kinds) and audio_path
    // (CHAT-VOICE, 20270103a_chat_voice). Until a migration
    // runs its columns do not exist and asking for them fails the whole read (42703), so drop the missing
    // set and read again rather than empty the chat.
    const read = (cols) => supabase.from('chat_messages').select(cols)
      .eq('thread_id', threadId).order('created_at', { ascending: true }).limit(500);
    let withPhotos = true;
    let withKinds = kindsReady !== false;
    let withVoice = voiceReady !== false;
    const colsNow = () => [MESSAGE_COLS, withPhotos ? 'image_paths' : null, withKinds ? KIND_COLS : null, withVoice ? 'audio_path' : null].filter(Boolean).join(', ');
    let { data, error: err } = await read(colsNow());
    for (let tries = 0; missingColumn(err) && tries < 3; tries += 1) {
      const msg = String(err.message || '');
      if (withVoice && /audio_path/.test(msg)) { withVoice = false; voiceReady = false; }
      else if (withKinds && (/\bkind\b|payload/.test(msg) || !withPhotos)) { withKinds = false; kindsReady = false; }
      else if (withPhotos) withPhotos = false;
      else break;
      ({ data, error: err } = await read(colsNow()));
    }
    if (!err && withKinds && kindsReady === null) kindsReady = true;
    if (!err && withVoice) voiceReady = true;
    if (err) { console.error('useChatThread load:', err); setError(err.message); setLoading(false); return; }
    const rows = data || [];
    if (rows.some(m => m.listing_id)) {
      const cards = await loadThreadCards(threadId);
      rows.forEach(m => { if (m.listing_id) m.listing = cards.get(m.listing_id) || null; });
    }
    setMessages(rows);
    setError(null);
    setLoading(false);
  }, [threadId]);

  useEffect(() => { load(); }, [load]);

  // Realtime. INSERT appends; UPDATE carries the delivery/read stamps back to
  // the sender so their ticks change without a refetch.
  useEffect(() => {
    if (!threadId) return;
    const ch = liveChannel(supabase, `chat:${threadId}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `thread_id=eq.${threadId}` },
        ({ new: row }) => {
          setMessages(prev => {
            // Replace my own optimistic copy rather than showing it twice.
            const optimistic = prev.findIndex(m => m.pending && (m.audio_path || row.audio_path
              ? m.audio_path === row.audio_path : m.body === row.body));
            if (optimistic !== -1) {
              const next = [...prev];
              // Keep the card the optimistic copy already drew.
              next[optimistic] = { ...row, listing: prev[optimistic].listing ?? null };
              return next;
            }
            if (prev.some(m => m.id === row.id)) return prev;
            return [...prev, row];
          });
          if (row.listing_id) {
            loadThreadCards(threadId).then((cards) => {
              const car = cards.get(row.listing_id);
              if (car) setMessages(prev => prev.map(m => (m.id === row.id && !m.listing ? { ...m, listing: car } : m)));
            }, () => {});
          }
          // Their message reached my screen — that is what the second tick means.
          if (row.sender_role !== role) {
            supabase.rpc('mark_chat_delivered', { p_thread_id: threadId }).then(null, () => {});
          }
        })
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter: `thread_id=eq.${threadId}` },
        ({ new: row }) => setMessages(prev => prev.map(m => (m.id === row.id ? { ...m, ...row } : m))))
      .subscribe();
    channelRef.current = ch;
    return () => { supabase.removeChannel(ch); channelRef.current = null; };
  }, [threadId, role]);

  // `listing` (optional) sends a car as a card: a row from chat_sendable_cars.
  // The database decides whether this seller may send it (chat_can_send_car).
  // `kind` + `payload` (optional) send a card from the + sheet (components/chat/send/chatKinds.js). `text` is then
  // the card's one-line summary, which the inbox, push, email and lead note show.
  const send = useCallback(async (text, { listing = null, kind = null, payload = null } = {}) => {
    const body = (text || '').trim();
    if (!body || !threadId || sending) return { ok: false };
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false };

    setSending(true);
    // Optimistic bubble so the input clears instantly; realtime swaps in the
    // real row a moment later.
    const temp = {
      id: `temp-${Date.now()}`, thread_id: threadId, sender_role: role,
      sender_id: user.id, body, body_ai: body, has_sensitive: false,
      created_at: new Date().toISOString(), delivered_at: null, read_at: null,
      listing_id: listing?.id ?? null, listing,
      ...(kind ? { kind, payload } : null),
      pending: true,
    };
    setMessages(prev => [...prev, temp]);

    const { error: err } = await supabase.from('chat_messages').insert({
      thread_id: threadId, sender_role: role, sender_id: user.id, body,
      ...(listing ? { listing_id: listing.id } : null),
      ...(kind && kind !== 'text' ? { kind, payload } : null),
    });
    setSending(false);
    if (err) {
      console.error('chat send:', err);
      setMessages(prev => prev.map(m => (m.id === temp.id ? { ...m, failed: true, pending: false } : m)));
      // 23514 is the rate-limit check tripping — say so plainly rather than
      // leaving a message sitting there looking sent.
      return { ok: false, rateLimited: err.code === '23514' || /rate/i.test(err.message || '') };
    }
    return { ok: true };
  }, [threadId, role, sending]);

  // CHAT-VOICE: one recording (WAV). Drawn at once from the phone's own copy; realtime swaps in the row.
  const sendVoice = useCallback(async (blob) => {
    if (!threadId || !blob) return { ok: false };
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false };
    const path = voicePath(threadId);
    const temp = {
      id: `temp-${path}`, thread_id: threadId, sender_role: role, sender_id: user.id, body: '', body_ai: '',
      has_sensitive: false, created_at: new Date().toISOString(), delivered_at: null, read_at: null,
      listing_id: null, audio_path: path, audio_local: URL.createObjectURL(blob), pending: true,
    };
    setMessages(prev => [...prev, temp]);
    let err = null;
    try {
      await uploadVoice(path, blob);
      ({ error: err } = await supabase.from('chat_messages').insert({
        thread_id: threadId, sender_role: role, sender_id: user.id, body: '', audio_path: path,
      }));
      if (err) removePhotos([path]);
    } catch (e) {
      err = e;
    }
    if (err) {
      console.error('chat voice:', err);
      setMessages(prev => prev.filter(m => m.id !== temp.id));
      return { ok: false, rateLimited: err.code === '23514' || /rate/i.test(err.message || '') };
    }
    return { ok: true };
  }, [threadId, role]);

  const markRead = useCallback(() => {
    if (!threadId) return;
    supabase.rpc('mark_chat_read', { p_thread_id: threadId }).then(null, () => {});
  }, [threadId]);

  return { messages, loading, sending, error, send, sendVoice, markRead, reload: load };
}

// Seller inbox: every thread for this salesman (or the whole dealership when
// no salesmanId is given), newest activity first.
export function useChatThreads({ salesmanId = null, dealerId = null }) {
  // Persisted so the inbox and its nav badge paint instantly. Rows carry the
  // buyer's display label and last-message time, never a message body.
  const [threads, setThreads, threadsCached] = usePersistentState(
    salesmanId || dealerId ? `chat_threads:${salesmanId ? 's' : 'd'}:${salesmanId || dealerId}` : null, [],
  );
  const [fetching, setLoading] = useState(true);
  const loading = fetching && !threadsCached;
  // The inbox hook gets mounted more than once (the nav badge and the inbox
  // itself). Two realtime channels sharing a topic name collide, so give each
  // instance its own.
  const instanceRef = useRef(Math.random().toString(36).slice(2, 9));

  const load = useCallback(async () => {
    if (!salesmanId && !dealerId) { setThreads([]); setLoading(false); return; }
    let q = supabase
      .from('chat_threads')
      .select('id, listing_id, find_me_post_id, buyer_label, buyer_is_anon, buyer_id, status, created_at, last_message_at, last_sender_role, seller_unread, lead_id, listing:listing_id(brand, model, year, selling_price, images), lead:lead_id(id, stage)')
      .order('last_message_at', { ascending: false, nullsFirst: false })
      .limit(200);
    q = salesmanId ? q.eq('salesman_id', salesmanId) : q.eq('dealer_id', dealerId);
    const { data, error } = await q;
    if (error) { console.error('useChatThreads:', error); setLoading(false); return; }
    // A Find me thread has no car, so name it by its post. Sellers cannot read
    // find_me_posts (RLS: own posts only), so an embed would come back null;
    // chat_post_subjects returns the post only for threads this seller is in.
    // A failure here just leaves the fallback label — never an empty inbox.
    const rows = data || [];
    const postThreadIds = rows.filter(r => r.find_me_post_id).map(r => r.id);
    if (postThreadIds.length) {
      const { data: subjects, error: subjErr } = await supabase.rpc('chat_post_subjects', { p_thread_ids: postThreadIds });
      if (subjErr) console.error('chat_post_subjects:', subjErr);
      const byThread = new Map((subjects || []).map(s => [s.thread_id, s]));
      rows.forEach(r => { if (byThread.has(r.id)) r.post = byThread.get(r.id); });
    }
    setThreads(rows);
    setLoading(false);
  }, [salesmanId, dealerId]);

  useEffect(() => { load(); }, [load]);

  // Any thread row changing (new message bumps last_message_at and the unread
  // count) re-sorts the list, so the inbox stays live without polling.
  useEffect(() => {
    if (!salesmanId && !dealerId) return;
    // IO-2: a Broadcast topic is per filter, so it watches exactly the rows
    // load() reads: the salesman's threads, else the dealer's.
    const filter = salesmanId ? `salesman_id=eq.${salesmanId}` : `dealer_id=eq.${dealerId}`;
    const ch = liveChannel(supabase, `chat-inbox:${salesmanId || dealerId}:${instanceRef.current}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_threads', filter }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [salesmanId, dealerId, load]);

  const totalUnread = threads.reduce((n, t) => n + (t.seller_unread || 0), 0);
  return { threads, loading, totalUnread, reload: load };
}

// Buyer side: find or open this buyer's thread for one car.
//
// Needs a real account on the marketplace (isRealBuyer): a signed-out or
// anonymous buyer gets needsSignIn instead of a new thread. A guest who
// already has a thread on this car keeps it, so nobody's conversation is
// stranded by the switch. A dealer's own subdomain still signs guests in
// anonymously, because sign-in lives on drevo.my and its session cannot
// reach <sub>.xdrive.my (separate storage per origin).
export function useBuyerThread(listingId, { autoStart = false, active = true } = {}) {
  // AUTH-6: signInAnonymously() goes through /auth/v1/signup, which the
  // Supabase captcha guards. Only the subdomain path below still calls it.
  const { getToken } = useAuthCaptcha();
  const [threadId, setThreadId] = useState(null);
  const [starting, setStarting] = useState(false);
  const [needsAnon, setNeedsAnon] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const checkedRef = useRef(false);

  const start = useCallback(async () => {
    if (!listingId || starting) return null;
    setStarting(true);
    setNeedsSignIn(false);
    try {
      let { data: { user } } = await supabase.auth.getUser();
      if (!isRealBuyer(user) && !isSubdomain()) {
        if (user) {
          const { data } = await supabase.from('chat_threads').select('id')
            .eq('listing_id', listingId).eq('buyer_id', user.id).maybeSingle();
          if (data?.id) { setThreadId(data.id); return data.id; }
        }
        setNeedsSignIn(true);
        return null;
      }
      if (!user) {
        const captchaToken = await getToken();
        const { data, error } = await supabase.auth.signInAnonymously({ options: { captchaToken } });
        if (error) {
          // Anonymous sign-ins are a project-level toggle. If it's off, say so
          // rather than failing silently on the buyer.
          console.error('anonymous sign-in:', error);
          setNeedsAnon(true);
          return null;
        }
        user = data.user;
      }
      // The visit's ?ref= (a seller's page the buyer came from) credits that seller. Until the
      // database knows the extra argument, retry without it so chat never breaks.
      let { data: id, error: rpcErr } = await supabase.rpc('start_chat_thread', { p_listing_id: listingId, p_ref_slug: getRef() || null });
      if (rpcErr && (rpcErr.code === 'PGRST202' || /could not find the function/i.test(rpcErr.message || ''))) {
        ({ data: id, error: rpcErr } = await supabase.rpc('start_chat_thread', { p_listing_id: listingId }));
      }
      if (rpcErr) { console.error('start_chat_thread:', rpcErr); return null; }
      setThreadId(id);
      // MKT-OVERVIEW: a buyer started (or reopened) a chat about this car, counted as "contacted".
      trackEvent(null, 'enquiry', { car_id: listingId, metadata: { source: 'chat' } });
      return id;
    } finally {
      setStarting(false);
    }
  }, [listingId, starting, getToken]);

  // Reattach to an existing thread — deferred until `active` (the Contact
  // sheet is actually open) and run at most once per mount. This used to
  // fire unconditionally the moment CarDetailPage rendered: an
  // `auth.getUser()` plus a `chat_threads` query on every single car-detail
  // page view for anyone with a session, whether or not they ever opened
  // Contact — new network work on the site's highest-traffic page that
  // didn't exist before BuyerChat shipped.
  useEffect(() => {
    if (!active || checkedRef.current) return;
    checkedRef.current = true;
    let cancelled = false;
    (async () => {
      if (!listingId) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data } = await supabase
        .from('chat_threads')
        .select('id')
        .eq('listing_id', listingId)
        .eq('buyer_id', user.id)
        .maybeSingle();
      if (!cancelled && data?.id) setThreadId(data.id);
      else if (!cancelled && autoStart) start();
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId, active]);

  return { threadId, start, starting, needsAnon, needsSignIn };
}

// Buyer inbox: every conversation this buyer has started, newest first.
//
// This CANNOT be a plain table query. A buyer can read their own chat_threads
// rows, but RLS on `profiles` blocks them from reading the seller's name and
// photo, so the card has nothing to show. `get_my_chat_threads()` is a
// SECURITY DEFINER function that assembles the whole card server-side, scoped
// to buyer_id = auth.uid().
export function useBuyerThreads() {
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId]   = useState(null);
  const instanceRef = useRef(Math.random().toString(36).slice(2, 9));

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setThreads([]); setUserId(null); setLoading(false); return; }
    setUserId(user.id);
    const { data, error } = await supabase.rpc('get_my_chat_threads');
    // Surface the failure — an empty inbox and a broken call look identical to
    // the buyer otherwise.
    if (error) { console.error('useBuyerThreads:', error); setLoading(false); return; }
    setThreads(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // A new message bumps last_message_at and buyer_unread on the thread row, so
  // watching chat_threads keeps the list live without polling.
  useEffect(() => {
    if (!userId) return;
    const ch = liveChannel(supabase, `buyer-inbox:${userId}:${instanceRef.current}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'chat_threads', filter: `buyer_id=eq.${userId}` },
        () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId, load]);

  const totalUnread = threads.reduce((n, t) => n + (t.buyer_unread || 0), 0);
  return { threads, loading, totalUnread, reload: load };
}
