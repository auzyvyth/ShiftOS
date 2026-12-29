// ARRANGE-PAGE (2026-12-29): the seller arranges their cars from their own page, without opening the
// Live presenter (which shows them as live). Same order, same save as Live > Arrange: profiles.car_order
// through `onReorder`, and the same move rules (utils/liveMaths). Only ever rendered for the owner.
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cdnImg } from '../../utils/img';
import { brandGroups, moveBrandIds, moveCarIds } from '../../utils/liveMaths';

const arrowStyle = (off) => ({
  flex: 'none', width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  borderRadius: 8, border: '1px solid #d1d5db', background: '#fff', color: '#111827', padding: 0,
  cursor: off ? 'default' : 'pointer', opacity: off ? 0.3 : 1,
});

export default function ArrangeCars({ listings, onReorder, onClose }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const doneRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', key);
    doneRef.current?.focus();
    return () => { document.body.style.overflow = was; window.removeEventListener('keydown', key); };
  }, []);

  // One save at a time: the next tap starts from the order that was just saved.
  const move = async (ids) => {
    if (!ids || busy) return;
    setBusy(true);
    setFailed(false);
    const ok = await onReorder(ids);
    setFailed(ok === false);
    setBusy(false);
  };

  const groups = brandGroups(listings, []);
  const grouped = groups.length > 1;

  const arrows = (name, offUp, offDown, up, down) => (
    <>
      <button type="button" aria-label={t('ap.arrangeUp', { name })} disabled={offUp} style={arrowStyle(offUp)} onClick={up}><ChevronUp size={18} /></button>
      <button type="button" aria-label={t('ap.arrangeDown', { name })} disabled={offDown} style={arrowStyle(offDown)} onClick={down}><ChevronDown size={18} /></button>
    </>
  );

  const row = (i, k, count) => {
    const c = listings[i];
    const img = Array.isArray(c.images) ? c.images.find(Boolean) : null;
    const name = [c.model, c.variant].filter(Boolean).join(' ');
    return (
      <li key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
        <span style={{ flex: 'none', width: 28, fontSize: 12, fontWeight: 700, color: '#6b7280', fontVariantNumeric: 'tabular-nums' }}>#{i + 1}</span>
        <span style={{ flex: 'none', width: 56, height: 38, borderRadius: 6, overflow: 'hidden', background: '#f3f4f6' }}>
          {img && <img src={cdnImg(img, 120, 60)} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: 'block', fontSize: 14, lineHeight: 1.3, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</b>
          <small style={{ display: 'block', fontSize: 12, color: '#6b7280' }}>{[c.year, grouped ? null : c.brand].filter(Boolean).join(' ')}</small>
        </span>
        {arrows(name, busy || k === 0, busy || k === count - 1,
          () => move(moveCarIds(listings, i, -1)), () => move(moveCarIds(listings, i, 1)))}
      </li>
    );
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="ap-arr-h" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(15,17,21,.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 460, maxHeight: '85dvh', background: '#fff', borderRadius: '14px 14px 0 0', display: 'flex', flexDirection: 'column', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px 6px' }}>
          <h2 id="ap-arr-h" style={{ margin: 0, flex: 1, fontSize: 18, fontWeight: 700, color: '#111827' }}>{t('ap.arrangeTitle')}</h2>
          <button type="button" ref={doneRef} onClick={onClose}
            style={{ height: 40, padding: '0 18px', borderRadius: 10, border: 'none', background: '#dc2626', color: '#fff', fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
            {t('ap.arrangeDone')}
          </button>
        </div>
        <p style={{ margin: 0, padding: '0 16px 10px', fontSize: 13, lineHeight: 1.45, color: '#4b5563' }}>{t('ap.arrangeHint')}</p>
        {failed && <p role="alert" style={{ margin: 0, padding: '0 16px 10px', fontSize: 13, fontWeight: 600, color: '#dc2626' }}>{t('ap.arrangeFail')}</p>}
        <div style={{ overflowY: 'auto', overscrollBehavior: 'contain', padding: '0 16px 16px' }}>
          {groups.map((g, gi) => (
            <section key={g.brand}>
              {grouped && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 0 4px', borderTop: gi ? '1px solid #e5e7eb' : 'none' }}>
                  <b style={{ flex: 1, fontSize: 15, color: '#111827' }}>{g.brand}</b>
                  {arrows(g.brand, busy || gi === 0, busy || gi === groups.length - 1,
                    () => move(moveBrandIds(listings, g.brand, -1)), () => move(moveBrandIds(listings, g.brand, 1)))}
                </div>
              )}
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {g.rows.map((i, k) => row(i, k, g.rows.length))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
