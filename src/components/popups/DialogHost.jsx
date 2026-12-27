// Draws the dialogs asked for through ./dialog.js. Mounted once in App.jsx.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useModalHistory, whenOverlaysSettled } from '../../hooks/useModalHistory';
import { connectDialogHost, settleDialog } from './dialog';
import { popupLayer, toneOf } from './popupLayer';
import DateField from './DateField';

const stop = (e) => e.stopPropagation();

export default function DialogHost() {
  const [request, setRequest] = useState(null);
  const answer = useRef(null);

  useEffect(() => connectDialogHost((next) => setRequest({ ...next, tone: toneOf(document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)), source: next })), []);

  // The answer is handed back after the dialog, and its history entry, are gone.
  useEffect(() => {
    if (request || !answer.current) return;
    const { source, result } = answer.current;
    answer.current = null;
    whenOverlaysSettled(() => settleDialog(source, result));
  }, [request]);

  if (!request) return null;
  return (
    <Dialog
      key={request.key}
      request={request}
      onDone={(result) => { if (answer.current) return; answer.current = { source: request.source, result }; setRequest(null); }}
    />
  );
}

function Dialog({ request, onDone }) {
  const { t } = useTranslation();
  const { kind, message, title, danger, tone, type = 'text', defaultValue = '' } = request;
  const [value, setValue] = useState(kind === 'copy' ? request.value : defaultValue);
  const [copied, setCopied] = useState(false);
  const box = useRef(null);
  const cancel = () => onDone(kind === 'confirm' ? false : kind === 'prompt' ? null : undefined);
  const accept = () => onDone(kind === 'confirm' ? true : kind === 'prompt' ? value : undefined);
  const cancelRef = useRef(cancel);
  cancelRef.current = cancel;

  useModalHistory(true, () => cancelRef.current());

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const before = document.activeElement;
    // A risky yes is never the default for the Enter key.
    const target = box.current?.querySelector('input.pp-text') || box.current?.querySelector(danger ? '[data-cancel]' : '[data-ok]');
    target?.focus({ preventScroll: true });
    target?.select?.();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelRef.current(); }
      if (e.key === 'Tab' && box.current) {
        const items = [...box.current.querySelectorAll('button, input')];
        const i = items.indexOf(document.activeElement);
        e.preventDefault();
        items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prev;
      if (before?.isConnected) before.focus?.({ preventScroll: true });
    };
  }, []);

  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); }
    catch { box.current?.querySelector('input.pp-text')?.select(); }
  };

  return createPortal(
    <div className="pp-root" data-tone={tone} onClick={stop} onMouseDown={stop} onPointerDown={stop} onTouchStart={stop} onKeyDown={stop} onChange={stop}>
      <div className="pp-mid">
        <div ref={box} className="pp-dialog" role="alertdialog" aria-modal="true" aria-label={title || message}>
          <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); accept(); }} noValidate>
            {title && <h2>{title}</h2>}
            <p>{message}</p>
            {kind === 'prompt' && type === 'date' && (
              <div className="pp-datebox"><DateField type="date" value={value} onChange={(e) => setValue(e.target.value)} aria-label={title || message} /></div>
            )}
            {kind === 'prompt' && type !== 'date' && <input className="pp-text" type={type} value={value} onChange={(e) => setValue(e.target.value)} />}
            {kind === 'copy' && <input className="pp-text" readOnly value={value} onFocus={(e) => e.target.select()} />}
            <div className="pp-dialog-btns">
              {(kind === 'confirm' || kind === 'prompt') && (
                <button type="button" className="pp-btn" data-cancel="" onClick={cancel}>{request.cancelLabel || t('popups.cancel')}</button>
              )}
              {kind === 'copy' && <button type="button" className="pp-btn" onClick={cancel}>{t('common.close')}</button>}
              {kind === 'copy'
                ? <button type="button" className="pp-btn pp-btn--red" data-ok="" onClick={copy}>{t(copied ? 'popups.copied' : 'popups.copy')}</button>
                : <button type="submit" className="pp-btn pp-btn--red" data-ok="">{request.confirmLabel || t('popups.ok')}</button>}
            </div>
          </form>
        </div>
      </div>
    </div>,
    popupLayer(),
  );
}
