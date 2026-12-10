import { useLayoutEffect, useRef } from 'react';

// Fits a big name into its box (owner, 2026-12-10: "ProtonBaginda" broke as "ProtonBagin / da").
// Rules: never break inside a word; one word stays on ONE line; at most `maxLines` lines; when it does
// not fit, the font shrinks (never below `min` px). The CSS size is the starting point, so a name that
// already fits is untouched. The element's CSS must say `overflow-wrap: normal` (not `anywhere`).
// Re-fits when the text or the box width changes. Returns a ref for the element.
export default function useFitText(text, { maxLines = 2, min = 18 } = {}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const fit = () => {
      el.style.fontSize = '';
      el.style.whiteSpace = /\s/.test(String(text || '').trim()) ? '' : 'nowrap';
      let size = parseFloat(getComputedStyle(el).fontSize) || 32;
      const tooBig = () => {
        const lh = parseFloat(getComputedStyle(el).lineHeight) || size * 1.1;
        // A name in a flex row (beside a Share button) is only as wide as its text, so also measure
        // against the room its parent gives it.
        const par = el.parentElement;
        let room = el.clientWidth;
        if (par) {
          const cs = getComputedStyle(par);
          room = Math.max(room, Math.min(el.clientWidth || Infinity, par.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)));
          room = Math.min(room, par.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
        }
        return el.scrollWidth > room + 1 || el.scrollHeight > lh * maxLines + 2;
      };
      let guard = 60;
      while (tooBig() && size > min && guard-- > 0) {
        size = Math.max(min, size - 1);
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    // Fonts arrive late: the fallback font measures differently.
    if (document.fonts?.ready) document.fonts.ready.then(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); });
    let lastW = el.parentElement?.clientWidth ?? el.clientWidth;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      const w = el.parentElement?.clientWidth ?? el.clientWidth;
      if (w === lastW) return;
      lastW = w;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    }) : null;
    ro?.observe(el.parentElement || el);
    return () => { ro?.disconnect(); cancelAnimationFrame(raf); };
  }, [text, maxLines, min]);
  return ref;
}
