// Drevo's own type-ahead, replacing <input list> + <datalist>: a normal text input with a list of
// matching suggestions under it. Free text is always allowed.
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fieldEvent, popupLayer, toneOf } from './popupLayer';

export default function SuggestInput({ options = [], value = '', onChange, onFocus, onBlur, onKeyDown, ...rest }) {
  const input = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const q = String(value).trim().toLowerCase();
  const matches = options.filter((o) => String(o).toLowerCase().includes(q) && String(o).toLowerCase() !== q).slice(0, 50);
  const show = open && matches.length > 0;

  useLayoutEffect(() => {
    if (!show) return undefined;
    const place = () => {
      const r = input.current.getBoundingClientRect();
      const bottom = window.visualViewport ? window.visualViewport.height + window.visualViewport.offsetTop : window.innerHeight;
      const up = bottom - r.bottom < 180 && r.top > bottom - r.bottom;
      const max = Math.max(120, Math.min(240, (up ? r.top : bottom - r.bottom) - 10));
      setPos(up ? { left: r.left, width: r.width, maxHeight: max, bottom: window.innerHeight - r.top + 4 } : { left: r.left, width: r.width, maxHeight: max, top: r.bottom + 4 });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [show]);

  const pick = (o) => { setOpen(false); setActive(-1); onChange?.(fieldEvent(String(o), { name: rest.name, id: rest.id })); };

  return (
    <>
      <input
        {...rest}
        ref={input}
        value={value}
        autoComplete="off"
        onChange={(e) => { setOpen(true); setActive(-1); onChange?.(e); }}
        onFocus={(e) => { setOpen(true); onFocus?.(e); }}
        onClick={() => setOpen(true)}
        onBlur={(e) => { setOpen(false); onBlur?.(e); }}
        onKeyDown={(e) => {
          if (show && e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(matches.length - 1, a + 1)); return; }
          if (show && e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); return; }
          if (show && e.key === 'Enter' && matches[active] !== undefined) { e.preventDefault(); e.stopPropagation(); pick(matches[active]); return; }
          if (show && e.key === 'Escape') { e.stopPropagation(); setOpen(false); return; }
          onKeyDown?.(e);
        }}
      />
      {show && pos && createPortal(
        <div className="pp-root" data-tone={toneOf(input.current)} onClick={(e) => e.stopPropagation()} onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}>
          <div className="pp-panel pp-pop" style={pos}>
            <div className="pp-list" role="listbox">
              {matches.map((o, i) => (
                <button type="button" tabIndex={-1} key={o} role="option" aria-selected={false} className="pp-opt" data-active={i === active} onClick={() => pick(o)}>
                  <span>{o}</span>
                </button>
              ))}
            </div>
          </div>
        </div>,
        popupLayer(),
      )}
    </>
  );
}
