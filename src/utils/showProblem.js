// A save or add pressed with something missing or wrong (owner, 2027-01-02: "a toast that says what the problem
// is, and it would automatically scroll up to the problem and have it filled"). Says it, brings the seller to
// the field and puts the cursor in it. `at` is the field or the row it sits in, `field` its data-f name inside
// that row, and `prepare` opens the tab or screen it is on first.
import { toast } from 'sonner';

const TYPABLE = 'input:not([type="file"]):not([type="hidden"]):not([disabled]):not([readonly]), textarea:not([disabled]), [data-datefield]';

export function showProblem(message, { at, field, prepare } = {}) {
  toast.error(message);
  if (prepare) prepare();
  let tries = 0;
  const seek = () => {
    const box = document.querySelector(at);
    // The tab or screen may still be building: look again for a moment.
    if (!box || !box.getClientRects().length) { tries += 1; if (tries < 180) requestAnimationFrame(seek); return; }
    const all = [...box.querySelectorAll(TYPABLE)];
    const el = (field && box.querySelector(`[data-f="${field}"]`))
      || (box.matches(`${TYPABLE}, button, [tabindex]`) ? box : null)
      || all.find((x) => !x.value) || all[0] || box.querySelector('button:not([disabled])');
    (el || box).scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (el) mark(el);
  };
  // Switching screens may scroll to the top first; seek after that.
  setTimeout(seek, prepare ? 250 : 0);
}

// The boxes here have no focus ring of their own, so draw one until the seller moves on.
function mark(el) {
  el.focus({ preventScroll: true });
  const { outline, outlineOffset } = el.style;
  el.style.outline = '2px solid var(--sp-accent,#dc2626)';
  el.style.outlineOffset = '-2px';
  el.addEventListener('blur', () => { el.style.outline = outline; el.style.outlineOffset = outlineOffset; }, { once: true });
}
