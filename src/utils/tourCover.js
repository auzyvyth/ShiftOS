// Is a tour / intro target hidden under something that is not part of the tour?
// A pop-up, a sheet, the side menu: anything drawn over the control the ring points at.
// Used by the Premium intros and the Lite tour so the ring and bubble never float over a
// blurred page (owner, 2026-11-29). The tour's own layers do not count: they carry
// `data-tour-layer` (the ring ignores taps, so elementFromPoint never returns it).
export function isCovered(el) {
  if (!el || typeof document === 'undefined') return false;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return true;
  const x = Math.min(Math.max(r.left + r.width / 2, 1), window.innerWidth - 1);
  return [r.top + 2, r.bottom - 2].some((y) => {
    if (y < 0 || y > window.innerHeight) return false; // off screen: scrolling's job, not a cover
    const hit = document.elementFromPoint(x, y);
    return !!hit && !el.contains(hit) && !hit.contains(el) && !hit.closest('[data-tour-layer]');
  });
}

// First of `selectors` that is on screen with height, or null.
export function firstVisible(selectors) {
  for (const q of selectors) {
    const el = document.querySelector(q);
    if (el && el.getBoundingClientRect().height > 0) return el;
  }
  return null;
}
