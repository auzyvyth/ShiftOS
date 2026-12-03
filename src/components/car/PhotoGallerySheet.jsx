import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { groupPhotos } from '../../utils/photoTags';
import { cleanTyres, parseDot } from '../../utils/tyres';
import { createPortal } from 'react-dom';
import { ArrowLeft, Share2, Check } from 'lucide-react';
import { useModalHistory } from '../../hooks/useModalHistory';

/* Every photo of a car on one scrolling page, opened over the car page from
   the desktop gallery (owner, 2026-11-03: "it shows all the images, not one
   per click"). Rows of 2 then 3, repeating. Tapping a photo opens the zoom
   lightbox ON TOP of this page; Back / Esc close that first, then this.
   Mounted only while open, so it registers its own history entry. */

// Grid has 6 columns: a 2-photo row spans 3 each, a 3-photo row 2 each.
// The last, incomplete group is filled so no row has a hole.
export function photoSpans(n) {
  const spans = [];
  for (let start = 0; start < n; start += 5) {
    const r = Math.min(5, n - start);
    if (r === 5) spans.push(3, 3, 2, 2, 2);
    else if (r === 4) spans.push(3, 3, 3, 3);
    else if (r === 3) spans.push(3, 3, 6);
    else if (r === 2) spans.push(3, 3);
    else spans.push(6);
  }
  return spans;
}

export default function PhotoGallerySheet({
  images,
  title,
  price,
  startIdx = 0,
  photoSrc,          // (url, width) => resized url
  onImgError,        // (url) => onError handler
  onOpenPhoto,       // (index) => open the zoom lightbox
  onClose,
  lightboxOpen,      // Esc belongs to the lightbox while it is up
  save,              // ReactNode: the heart button
  onShare,
  tyres,             // car_listings.tyres: a tyre photo's caption carries its brand + age
  shareCopied,
  onBook,            // null on the seller's own listing
  light = true,
}) {
  const scrollRef = useRef(null);
  const { t } = useTranslation();
  useModalHistory(true, onClose);
  // SHOOT-1: photos taken with the guided shoot carry their shot, so the page shows them the way
  // they were taken (Exterior / Interior / Mechanical / Flaws). Null = no tagged photo = one grid.
  const groups = groupPhotos(images);
  const tyreFacts = cleanTyres(tyres);
  const [tab, setTab] = useState('all');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !lightboxOpen) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, onClose]);

  // Opened from a small photo: start the page at that photo.
  useEffect(() => {
    if (!startIdx) return;
    const el = scrollRef.current?.querySelector(`[data-photo="${startIdx}"]`);
    if (el) el.scrollIntoView({ block: 'center' });
  }, [startIdx]);

  const c = light
    ? { bg: '#ffffff', text: '#0F172A', sec: '#475569', border: 'rgba(15,23,42,0.08)', btn: '#ffffff', btnBorder: 'rgba(15,23,42,0.14)', cell: '#EEF1F5' }
    : { bg: '#080C14', text: '#ffffff', sec: 'rgba(255,255,255,0.65)', border: 'rgba(255,255,255,0.08)', btn: 'rgba(255,255,255,0.04)', btnBorder: 'rgba(255,255,255,0.16)', cell: '#111827' };
  const spans = photoSpans(images.length);
  const ghost = { display: 'inline-flex', alignItems: 'center', gap: 7, height: 40, padding: '0 14px', borderRadius: 10, border: `1px solid ${c.btnBorder}`, background: c.btn, color: c.text, font: '600 13.5px var(--xd-font-body)', cursor: 'pointer' };

  return createPortal(
    <div className="pgs-root" role="dialog" aria-modal="true" aria-label={`${title} photos`}
      style={{ position: 'fixed', inset: 0, zIndex: 950, background: c.bg, display: 'flex', flexDirection: 'column', fontFamily: 'var(--xd-font-body)' }}>
      <style>{`
        .pgs-root { animation: pgs-up 260ms cubic-bezier(.2,.8,.2,1); }
        @keyframes pgs-up { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .pgs-root { animation: none; } }
        .pgs-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
        .pgs-cell { padding: 0; border: 0; margin: 0; cursor: zoom-in; overflow: hidden; display: block; aspect-ratio: 3 / 2; }
        .pgs-cap { position: absolute; left: 10px; bottom: 10px; padding: 4px 9px; border-radius: 7px; background: rgba(8,12,20,0.72); color: #fff; font: 600 12px/1.2 var(--xd-font-body); pointer-events: none; text-align: left; }
        .pgs-sub { display: block; margin-top: 2px; font-weight: 500; font-size: 11.5px; color: rgba(255,255,255,0.82); }
        .pgs-cell img { width: 100%; height: 100%; object-fit: cover; display: block; transition: filter 200ms ease; }
        @media (hover:hover) and (pointer:fine) { .pgs-cell:hover img { filter: brightness(1.06); } }
        @media (max-width: 700px) { .pgs-tabs { padding: 10px 16px !important; } .pgs-grid { grid-template-columns: 1fr; } .pgs-cell { grid-column: auto !important; } .pgs-hide-sm { display: none !important; } }
      `}</style>

      <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 16, padding: '12px 24px', borderBottom: `1px solid ${c.border}` }}>
        <button type="button" onClick={onClose} style={{ ...ghost, border: 0, background: 'transparent', padding: '0 6px' }}>
          <ArrowLeft size={18} /> Back
        </button>
        <div className="pgs-hide-sm" style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
          <p style={{ margin: 0, fontWeight: 600, fontSize: 14.5, color: c.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</p>
          <p style={{ margin: '1px 0 0', fontSize: 12.5, color: c.sec }}>{[price, `${images.length} photos`].filter(Boolean).join('  ·  ')}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto' }}>
          {onShare && (
            <button type="button" onClick={onShare} style={ghost} aria-label={shareCopied ? 'Link copied' : 'Share'}>
              {shareCopied ? <Check size={16} /> : <Share2 size={16} />} <span className="pgs-hide-sm">{shareCopied ? 'Copied' : 'Share'}</span>
            </button>
          )}
          {save && <span style={{ ...ghost, cursor: 'default' }}>{save}<span className="pgs-hide-sm">Save</span></span>}
          {onBook && (
            <button type="button" onClick={onBook}
              style={{ ...ghost, border: 0, background: '#dc2626', color: '#fff', padding: '0 18px' }}>
              Book a Viewing
            </button>
          )}
        </div>
      </div>

      {groups && (
        <div style={{ flexShrink: 0, borderBottom: `1px solid ${c.border}` }}>
          <div className="pgs-tabs" style={{ maxWidth: 1280, margin: '0 auto', padding: '10px 24px', display: 'flex', gap: 8, overflowX: 'auto' }}>
            {[{ chapter: 'all', n: images.length }, ...groups.map((g) => ({ chapter: g.chapter, n: g.items.length }))].map(({ chapter, n }) => {
              const on = tab === chapter;
              return (
                <button key={chapter} type="button" onClick={() => { setTab(chapter); scrollRef.current?.scrollTo({ top: 0 }); }}
                  style={{ flexShrink: 0, height: 34, padding: '0 14px', borderRadius: 999, border: 0, cursor: 'pointer', whiteSpace: 'nowrap',
                    background: on ? c.text : c.cell, color: on ? c.bg : c.text, font: '600 13px var(--xd-font-body)' }}>
                  {t(`cdp.photoGroups.${chapter}`)} <span style={{ opacity: 0.6, fontWeight: 500 }}>{n}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain' }}>
        {groups ? (
          <div style={{ maxWidth: 1280, margin: '0 auto', padding: '8px 24px 48px' }}>
            {groups.filter((g) => tab === 'all' || g.chapter === tab).map((g) => {
              const sp = photoSpans(g.items.length);
              return (
                <section key={g.chapter} style={{ marginTop: 16 }}>
                  <h3 style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 700, color: c.text }}>
                    {t(`cdp.photoGroups.${g.chapter}`)} <span style={{ fontWeight: 500, color: c.sec }}>{g.items.length}</span>
                  </h3>
                  <div className="pgs-grid">
                    {g.items.map(({ url, index, shot }, j) => {
                      // Each shoot photo says what it is (owner, 2026-12-03): "Odometer", "Tyre, front left".
                      const cap = shot ? t(`cdp.shot.${shot}`) : null;
                      // A tyre photo also says the tyre's brand + age (owner, 2026-12-03), worked out today from the DOT.
                      const ty = /^tyre_/.test(shot || '') ? tyreFacts?.[shot.slice(5)] : null;
                      const dot = ty?.dot ? parseDot(ty.dot) : null;
                      const sub = ty ? [ty.brand, dot?.ok ? t('cdp.tyreAge', { y: Math.floor(dot.ageMonths / 12), m: dot.ageMonths % 12 }) : null].filter(Boolean).join(' · ') : '';
                      return (
                        <button key={index} type="button" data-photo={index} className="pgs-cell"
                          style={{ gridColumn: `span ${sp[j]}`, background: c.cell, position: 'relative' }}
                          onClick={() => onOpenPhoto(index)} aria-label={cap || `Open photo ${index + 1} of ${images.length}`}>
                          <img src={photoSrc(url, sp[j] === 2 ? 640 : 1080)} alt={cap ? `${title}: ${cap}` : `${title} photo ${index + 1}`}
                            loading={index < 5 ? 'eager' : 'lazy'} decoding="async" onError={onImgError?.(url)} />
                          {cap && <span className="pgs-cap">{cap}{sub && <span className="pgs-sub">{sub}</span>}</span>}
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
        <div className="pgs-grid" style={{ maxWidth: 1280, margin: '0 auto', padding: '16px 24px 48px' }}>
          {images.map((src, i) => (
            <button key={i} type="button" data-photo={i} className="pgs-cell"
              style={{ gridColumn: `span ${spans[i]}`, background: c.cell }}
              onClick={() => onOpenPhoto(i)} aria-label={`Open photo ${i + 1} of ${images.length}`}>
              <img src={photoSrc(src, spans[i] === 2 ? 640 : 1080)} alt={`${title} photo ${i + 1}`}
                loading={i < 5 ? 'eager' : 'lazy'} decoding="async" onError={onImgError?.(src)} />
            </button>
          ))}
        </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
