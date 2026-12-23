import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ImageOff, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { signedUrls } from '../../lib/chatPhotos';

// The photos inside one chat message (CHAT-PHOTOS, 2026-12-20).
//
// Connected to:
//   ChatThread.jsx  Bubble renders this when msg.image_paths has paths
//   lib/chatPhotos  signedUrls() gives short-lived links; the bucket is private
//
// Design (Airy's rules): white/transparent fill, colour only on the border,
// radius 10, no pill shapes, no tinted backdrop. Full-screen view is white.

const RADIUS = 10;

export default function ChatPhotos({ paths, t, pending = false }) {
  const { t: tr } = useTranslation();
  const [urls, setUrls] = useState(null); // null = loading
  const [open, setOpen] = useState(-1);
  const key = (paths || []).join('|');

  useEffect(() => {
    let alive = true;
    if (!paths?.length) return undefined;
    signedUrls(paths).then((u) => { if (alive) setUrls(u); }, () => { if (alive) setUrls(paths.map(() => null)); });
    return () => { alive = false; };
    // key covers the paths' content; the array itself is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!paths?.length) return null;
  const n = paths.length;
  const cols = n === 1 ? 1 : 2;

  return (
    <>
      <div style={{ display:'grid', gridTemplateColumns:`repeat(${cols}, 1fr)`, gap:4, width: n === 1 ? 220 : 240, maxWidth:'100%', opacity: pending ? 0.65 : 1 }}>
        {paths.map((p, i) => {
          const url = urls?.[i];
          const box = { display:'block', width:'100%', aspectRatio: n === 1 ? '4 / 3' : '1 / 1', borderRadius:RADIUS, border:`1px solid ${t.border}`, overflow:'hidden', boxSizing:'border-box', background:'transparent' };
          if (urls && !url) {
            return (
              <span key={p} style={{ ...box, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:4, color:t.sub, fontSize:11, textAlign:'center', padding:6 }}>
                <ImageOff size={18} /> {tr('chatPhotos.unavailable')}
              </span>
            );
          }
          return (
            <button key={p} type="button" onClick={() => url && setOpen(i)} aria-label={tr('chatPhotos.open')}
              style={{ ...box, padding:0, cursor: url ? 'zoom-in' : 'default' }}>
              {url
                ? <img src={url} alt="" loading="lazy" style={{ display:'block', width:'100%', height:'100%', objectFit:'cover' }} />
                : <span style={{ display:'flex', width:'100%', height:'100%', alignItems:'center', justifyContent:'center', fontSize:11, color:t.sub }}>{tr('chatPhotos.loading')}</span>}
            </button>
          );
        })}
      </div>
      {open >= 0 && urls && (
        <PhotoViewer urls={urls} start={open} onClose={() => setOpen(-1)} />
      )}
    </>
  );
}

// Full screen (also used by leads/LeadChatPhotos.jsx). White, the photo contained, close top right, arrows when there
// is more than one. Esc closes; arrow keys move.
export function PhotoViewer({ urls, start, onClose }) {
  const { t: tr } = useTranslation();
  const shown = urls.map((u, i) => ({ u, i })).filter(x => x.u);
  const [idx, setIdx] = useState(Math.max(0, shown.findIndex(x => x.i === start)));
  const many = shown.length > 1;
  const go = (d) => setIdx(i => (i + d + shown.length) % shown.length);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (many && e.key === 'ArrowRight') go(1);
      else if (many && e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!shown.length) return null;
  const btn = { display:'flex', alignItems:'center', justifyContent:'center', width:44, height:44, borderRadius:RADIUS, border:'1px solid #e4e4e7', background:'#fff', color:'var(--sp-card,#111318)', cursor:'pointer', padding:0 };

  return createPortal(
    <div role="dialog" aria-modal="true" onClick={onClose}
      style={{ position:'fixed', inset:0, zIndex:13000, background:'#fff', display:'flex', alignItems:'center', justifyContent:'center', padding:'64px 12px 24px', boxSizing:'border-box' }}>
      <img src={shown[idx].u} alt="" onClick={e => e.stopPropagation()}
        style={{ maxWidth:'100%', maxHeight:'100%', objectFit:'contain', borderRadius:RADIUS, border:'1px solid #e4e4e7' }} />
      <button type="button" onClick={onClose} aria-label={tr('chatPhotos.close')} style={{ ...btn, position:'absolute', top:12, right:12 }}>
        <X size={20} />
      </button>
      {many && (
        <>
          <button type="button" onClick={e => { e.stopPropagation(); go(-1); }} aria-label={tr('chatPhotos.previous')}
            style={{ ...btn, position:'absolute', left:12, top:'50%', transform:'translateY(-50%)' }}>
            <ChevronLeft size={20} />
          </button>
          <button type="button" onClick={e => { e.stopPropagation(); go(1); }} aria-label={tr('chatPhotos.next')}
            style={{ ...btn, position:'absolute', right:12, top:'50%', transform:'translateY(-50%)' }}>
            <ChevronRight size={20} />
          </button>
          <span style={{ position:'absolute', top:24, left:0, right:0, textAlign:'center', fontSize:13, color:'var(--sp-card,#111318)', pointerEvents:'none' }}>
            {idx + 1} / {shown.length}
          </span>
        </>
      )}
    </div>,
    document.body,
  );
}
