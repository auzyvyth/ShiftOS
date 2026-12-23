import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ImagePlus, RotateCw, ShieldAlert, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { MAX_PHOTOS, preparePhoto, uploadPhoto, removePhotos, sendPhotoMessage } from '../../lib/chatPhotos';

// Sending photos in a chat (CHAT-PHOTOS, 2026-12-20). Three pieces, all used by
// ChatThread.jsx and nothing else:
//
//   useChatPhotoSender()  state: picked photos, upload progress, send, retry
//   <ChatPhotoButton>     the photo icon in the composer + the hidden file input
//   <ChatPhotoTray>       the strip above the composer: the one-time privacy
//                         notice (buyer), the picked photos, progress, Send
//
// Order of events: pick -> preparePhoto (re-encode, strips GPS) -> tap Send ->
// uploadPhoto each to chat-images -> sendPhotoMessage (one chat message with up
// to 4 image_paths). Realtime then shows the message in the thread like any
// other. A failed upload keeps the photos in the tray with "Cuba semula"; the
// ones already uploaded are not uploaded twice.
//
// Kept out of useChat.js on purpose so the text/car path is untouched.

const NOTICE_KEY = 'drevo.chatPhotoNotice.v1';
const noticeSeen = () => { try { return localStorage.getItem(NOTICE_KEY) === '1'; } catch { return false; } };
const markNoticeSeen = () => { try { localStorage.setItem(NOTICE_KEY, '1'); } catch { /* private mode */ } };

let seq = 0;

// `deliver(blob) -> { ok, notice }`: a Facebook / Instagram chat sends each photo itself
// (useSocialThread.sendFile) in place of Storage + a chat_messages row.
export function useChatPhotoSender({ threadId, role, onNotice, deliver = null }) {
  const [items, setItems] = useState([]);      // { id, blob, preview, status, path, error }
  const [showNotice, setShowNotice] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [allowed, setAllowed] = useState(false);
  const inputRef = useRef(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  // Guests (anonymous sign-in on a dealer subdomain) cannot upload: the
  // database refuses them, so the button is not shown at all.
  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (alive) setAllowed(!!data?.user && !data.user.is_anonymous);
    }, () => {});
    return () => { alive = false; };
  }, []);

  // A different chat opened: drop anything picked for the old one.
  useEffect(() => () => {
    itemsRef.current.forEach(i => i.preview && URL.revokeObjectURL(i.preview));
  }, [threadId]);
  useEffect(() => { setItems([]); setSendError(null); setShowNotice(false); }, [threadId]);

  const update = (id, patch) => setItems(prev => prev.map(i => (i.id === id ? { ...i, ...patch } : i)));

  const openPicker = useCallback(() => {
    // The buyer sees the warning once, before their first photo. The seller
    // sees the same line in the tray every time (see ChatPhotoTray).
    if (role === 'buyer' && !noticeSeen()) { setShowNotice(true); return; }
    inputRef.current?.click();
  }, [role]);

  const acceptNotice = useCallback(() => {
    markNoticeSeen();
    setShowNotice(false);
    inputRef.current?.click(); // still inside the tap, so the browser allows it
  }, []);

  const pick = useCallback(async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const room = MAX_PHOTOS - itemsRef.current.length;
    if (files.length > room) onNotice?.('chatPhotos.tooMany');
    const take = files.slice(0, Math.max(0, room));
    setSendError(null);
    const fresh = take.map(f => ({ id: `p${++seq}`, file: f, status: 'preparing' }));
    setItems(prev => [...prev, ...fresh]);
    await Promise.all(fresh.map(async (it) => {
      try {
        const blob = await preparePhoto(it.file);
        update(it.id, { blob, file: null, preview: URL.createObjectURL(blob), status: 'ready' });
      } catch (e) {
        update(it.id, { file: null, status: 'bad', error: e?.message === 'too_big' ? 'chatPhotos.tooBig' : 'chatPhotos.unsupported' });
      }
    }));
  }, [onNotice]);

  const remove = useCallback((id) => {
    const it = itemsRef.current.find(i => i.id === id);
    if (!it) return;
    if (it.preview) URL.revokeObjectURL(it.preview);
    if (it.path) removePhotos([it.path]);
    setItems(prev => prev.filter(i => i.id !== id));
  }, []);

  const cancel = useCallback(() => {
    const cur = itemsRef.current;
    cur.forEach(i => i.preview && URL.revokeObjectURL(i.preview));
    removePhotos(cur.map(i => i.path).filter(Boolean));
    setItems([]); setSendError(null); setShowNotice(false);
  }, []);

  // Send = upload what is not uploaded yet, then one message. Pressing it again
  // after a failure is the retry.
  const send = useCallback(async () => {
    if (sending || !threadId) return;
    const good = itemsRef.current.filter(i => i.status !== 'bad' && i.status !== 'preparing');
    if (!good.length) return;
    setSending(true); setSendError(null);
    if (deliver) {
      for (const it of good) {
        // The tray lets go of a photo at once: the chat shows it, greyed, while it goes.
        setItems(prev => prev.filter(i => i.id !== it.id));
        const res = await deliver(it.blob);
        if (!res.ok) {
          setItems(prev => [...prev, { ...it, status: 'failed' }]);
          setSendError('chatPhotos.notSent'); onNotice?.(res.notice);
          break;
        }
        if (it.preview) URL.revokeObjectURL(it.preview);
      }
      setSending(false);
      return;
    }
    let failed = false;
    for (const it of good) {
      if (it.path) continue;
      update(it.id, { status: 'uploading', error: null });
      try {
        const path = await uploadPhoto(threadId, it.blob);
        it.path = path; // itemsRef copy, so the message below sees it at once
        update(it.id, { status: 'uploaded', path });
      } catch (e) {
        console.error('chat photo upload:', e);
        failed = true;
        update(it.id, { status: 'failed', error: 'chatPhotos.uploadFailed' });
      }
    }
    if (failed) { setSending(false); setSendError('chatPhotos.uploadFailed'); return; }
    const res = await sendPhotoMessage({ threadId, role, paths: good.map(i => i.path) });
    setSending(false);
    if (!res.ok) { setSendError(res.rateLimited ? 'chatPhotos.rateLimited' : 'chatPhotos.notSent'); return; }
    good.forEach(i => i.preview && URL.revokeObjectURL(i.preview));
    setItems(prev => prev.filter(i => !good.some(g => g.id === i.id) && i.status !== 'bad'));
  }, [sending, threadId, role, deliver, onNotice]);

  const done = items.filter(i => i.status === 'uploaded').length;
  const total = items.filter(i => i.status !== 'bad').length;
  return {
    allowed, inputRef, items, showNotice, sending, sendError, done, total,
    trayOpen: showNotice || items.length > 0,
    openPicker, acceptNotice, pick, remove, cancel, send,
    dismissNotice: () => setShowNotice(false),
  };
}

// The icon in the composer, beside the car button. Square-ish (radius 10), no
// fill, so it matches the other composer controls.
export function ChatPhotoButton({ photos, t }) {
  const { t: tr } = useTranslation();
  if (!photos.allowed) return null;
  const full = photos.items.length >= MAX_PHOTOS;
  return (
    <>
      <button type="button" onClick={photos.openPicker} disabled={full || photos.sending}
        aria-label={tr('chatPhotos.addPhoto')} title={tr('chatPhotos.addPhoto')}
        style={{ flexShrink:0, width:38, height:38, marginBottom:2, borderRadius:10, border:'none', background:'transparent', color:t.sub, cursor: full ? 'default' : 'pointer', opacity: full ? 0.5 : 1, display:'flex', alignItems:'center', justifyContent:'center' }}>
        <ImagePlus size={18} />
      </button>
      {/* image/* lets iPhone hand over HEIC as JPEG. multiple: up to 4 per message. */}
      <input ref={photos.inputRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => { photos.pick(e.target.files); e.target.value = ''; }} />
    </>
  );
}

// The strip above the composer. White (theme surface), a border, no tint.
export function ChatPhotoTray({ photos, t, centre }) {
  const { t: tr } = useTranslation();
  if (!photos.trayOpen) return null;

  const warning = (
    <div style={{ display:'flex', gap:8, alignItems:'flex-start', border:'1px solid var(--sp-accent,#dc2626)', borderRadius:10, padding:'8px 10px', background:'transparent' }}>
      <ShieldAlert size={14} style={{ color:'var(--sp-accent,#dc2626)', flexShrink:0, marginTop:2 }} />
      <p style={{ margin:0, fontSize:12, lineHeight:1.5, color:t.text }}>{tr('chatPhotos.notice')}</p>
    </div>
  );

  const textBtn = (primary) => ({
    padding:'8px 14px', borderRadius:10, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit',
    border: primary ? '1px solid var(--sp-accent,#dc2626)' : `1px solid ${t.border}`,
    background: primary ? 'var(--sp-accent,#dc2626)' : 'transparent', color: primary ? '#fff' : t.text,
  });

  if (photos.showNotice) {
    return (
      <div style={{ padding:'8px 12px 0', flexShrink:0 }}>
        <div style={{ display:'flex', flexDirection:'column', gap:8, border:`1px solid ${t.border}`, borderRadius:10, padding:10, background:t.bg, ...centre }}>
          {warning}
          <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
            <button type="button" onClick={photos.dismissNotice} style={textBtn(false)}>{tr('chatPhotos.cancel')}</button>
            <button type="button" onClick={photos.acceptNotice} style={textBtn(true)}>{tr('chatPhotos.noticeOk')}</button>
          </div>
        </div>
      </div>
    );
  }

  const ready = photos.items.some(i => i.status !== 'bad' && i.status !== 'preparing');
  const preparing = photos.items.some(i => i.status === 'preparing');
  const status = photos.sending
    ? tr('chatPhotos.uploading', { done: photos.done, total: photos.total })
    : preparing ? tr('chatPhotos.preparing') : null;

  return (
    <div style={{ padding:'8px 12px 0', flexShrink:0 }}>
      <div style={{ display:'flex', flexDirection:'column', gap:8, border:`1px solid ${t.border}`, borderRadius:10, padding:10, background:t.bg, ...centre }}>
        <div style={{ display:'flex', gap:8, overflowX:'auto' }}>
          {photos.items.map(it => {
            const bad = it.status === 'bad' || it.status === 'failed';
            return (
              <div key={it.id} style={{ position:'relative', width:72, height:72, flexShrink:0, borderRadius:10, border:`1px solid ${bad ? 'var(--sp-accent,#dc2626)' : t.border}`, overflow:'hidden', boxSizing:'border-box' }}>
                {it.preview
                  ? <img src={it.preview} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', display:'block', opacity: it.status === 'uploading' ? 0.5 : 1 }} />
                  : <span style={{ display:'flex', width:'100%', height:'100%', alignItems:'center', justifyContent:'center', fontSize:10.5, color:t.sub, textAlign:'center', padding:4, boxSizing:'border-box' }}>
                      {it.status === 'bad' ? <AlertCircle size={16} style={{ color:'var(--sp-accent,#dc2626)' }} /> : tr('chatPhotos.preparing')}
                    </span>}
                {!photos.sending && (
                  <button type="button" onClick={() => photos.remove(it.id)} aria-label={tr('chatPhotos.remove')}
                    style={{ position:'absolute', top:3, right:3, width:22, height:22, borderRadius:6, border:'1px solid #e4e4e7', background:'#fff', color:'var(--sp-card,#111318)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0 }}>
                    <X size={13} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {photos.items.filter(i => i.status === 'bad').slice(0, 1).map(i => (
          <p key={i.id} style={{ margin:0, fontSize:12, color:'#b91c1c' }}>{tr(i.error)}</p>
        ))}
        {photos.sendError && (
          <p style={{ margin:0, fontSize:12, color:'#b91c1c', display:'flex', alignItems:'center', gap:5 }}>
            <AlertCircle size={13} /> {tr(photos.sendError)}
          </p>
        )}

        {/* The same warning the buyer saw once; the seller sees it every time. */}
        {warning}

        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <span style={{ flex:1, fontSize:12, color:t.sub }}>{status}</span>
          <button type="button" onClick={photos.cancel} disabled={photos.sending} style={textBtn(false)}>{tr('chatPhotos.cancel')}</button>
          <button type="button" onClick={photos.send} disabled={!ready || preparing || photos.sending}
            style={{ ...textBtn(true), opacity: (!ready || preparing || photos.sending) ? 0.6 : 1, display:'inline-flex', alignItems:'center', gap:6 }}>
            {photos.sendError && !photos.sending && <RotateCw size={13} />}
            {photos.sendError ? tr('chatPhotos.retry') : tr('chatPhotos.send', { count: photos.total })}
          </button>
        </div>
      </div>
    </div>
  );
}
