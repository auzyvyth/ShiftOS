// Drevo's own "please fill this in" bubble, replacing the browser's form validation popups.
// Mounted once in App.jsx; it catches every invalid field in the app.
import { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { popupLayer } from './popupLayer';
import './popups.css';

function messageKey(el) {
  const v = el.validity;
  if (v.customError) return null;
  if (v.valueMissing) return el.dataset.proxy === 'select' || el.type === 'radio' ? 'vPick' : el.type === 'checkbox' ? 'vCheck' : 'vRequired';
  if (v.typeMismatch) return el.type === 'email' ? 'vEmail' : el.type === 'url' ? 'vUrl' : 'vFormat';
  if (v.tooShort) return 'vShort';
  if (v.rangeUnderflow) return 'vMin';
  if (v.rangeOverflow) return 'vMax';
  if (v.badInput || v.stepMismatch) return 'vNumber';
  return 'vFormat';
}

export default function FormHints() {
  const { t } = useTranslation();
  const [hint, setHint] = useState(null);
  const [pos, setPos] = useState(null);

  useEffect(() => {
    let busy = false;
    const onInvalid = (e) => {
      e.preventDefault(); // no browser bubble
      if (busy) return; // only the first bad field of a form speaks
      busy = true;
      setTimeout(() => { busy = false; }, 0);
      const el = e.target;
      const anchor = el.dataset.proxy ? el.previousElementSibling : el;
      const key = messageKey(el);
      const vars = { min: el.min || el.minLength, max: el.max };
      anchor.scrollIntoView({ block: 'center', behavior: 'smooth' });
      anchor.focus({ preventScroll: true });
      setPos(null);
      setHint({ anchor, key, vars, own: key === 'vFormat' && el.title ? el.title : el.validationMessage });
    };
    document.addEventListener('invalid', onInvalid, true);
    return () => document.removeEventListener('invalid', onInvalid, true);
  }, []);

  useLayoutEffect(() => {
    if (!hint) return undefined;
    const place = () => {
      const r = hint.anchor.getBoundingClientRect();
      setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 308)), top: r.bottom + 6 });
    };
    place();
    const gone = () => setHint(null);
    const timer = setTimeout(gone, 4000);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('input', gone, true);
    document.addEventListener('pointerdown', gone, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('input', gone, true);
      document.removeEventListener('pointerdown', gone, true);
    };
  }, [hint]);

  if (!hint || !pos) return null;
  const custom = !hint.key || (hint.key === 'vFormat' && hint.anchor.title);
  return createPortal(<div className="pp-hint" role="alert" style={pos}>{custom ? hint.own : t(`popups.${hint.key}`, hint.vars)}</div>, popupLayer());
}
