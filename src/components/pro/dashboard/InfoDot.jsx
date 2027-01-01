// PRO-DASH: the small "i" circle that holds any explanation (owner, 2026-12-23: don't show
// long text; hide it in a circle that opens on hover or tap). No data.
import React, { useEffect, useRef, useState } from 'react';
import { W } from './proTheme';
import { keepOnScreen } from '../../../utils/keepOnScreen';

export default function InfoDot({ text, label }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false); }}>
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen((v) => !v)}
        style={{ width: 17, height: 17, padding: 0, borderRadius: 9, border: `1px solid ${W.muted}`, background: 'transparent', color: W.sec, fontSize: 11, fontWeight: 600, lineHeight: 1, cursor: 'pointer', fontFamily: 'inherit' }}>
        i
      </button>
      {open && (
        <span ref={keepOnScreen} role="tooltip" style={{ position: 'absolute', top: 24, left: -60, zIndex: 30, width: 210, padding: '10px 12px', borderRadius: 12, background: W.tip, border: `1px solid ${W.line}`, boxShadow: '0 10px 30px rgba(0,0,0,0.5)', color: W.text, fontSize: 12, fontWeight: 400, lineHeight: 1.5, textAlign: 'left' }}>
          {text}
        </span>
      )}
    </span>
  );
}
