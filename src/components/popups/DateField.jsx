// Drevo's own date, date-and-time and month picker, a drop-in for <input type="date|datetime-local|
// month">: same value strings, min/max, and onChange with e.target.value. Other types stay an <input>.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PopupPanel from './PopupPanel';
import { fieldEvent, fieldTitle } from './popupLayer';
import { useDeferredPick } from './useDeferredPick';

const KINDS = ['date', 'datetime-local', 'month'];
const pad = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

function parse(value) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?(?:T(\d{2}):(\d{2}))?/.exec(value || '');
  return m ? { y: +m[1], m: +m[2] - 1, d: m[3] ? +m[3] : null, h: m[4] ? +m[4] : null, min: m[5] ? +m[5] : null } : null;
}

export function formatField(value, type, lang) {
  const p = parse(value);
  if (!p) return '';
  const locale = lang?.startsWith('ms') ? 'ms-MY' : 'en-MY';
  const at = new Date(p.y, p.m, p.d || 1, p.h || 0, p.min || 0);
  if (type === 'month') return at.toLocaleDateString(locale, { month: 'short', year: 'numeric' });
  const day = at.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  return type === 'datetime-local' ? `${day}, ${at.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })}` : day;
}

const DateField = forwardRef(function DateField({ type = 'date', ...props }, ref) {
  return KINDS.includes(type) ? <Picker ref={ref} type={type} {...props} /> : <input ref={ref} type={type} {...props} />;
});

export default DateField;

const Picker = forwardRef(function Picker({
  type, value, defaultValue, onChange, onClick, min, max, name, id, style, className, disabled, required,
  placeholder, title, autoComplete, autoFocus, readOnly, 'aria-label': ariaLabel, ...rest
}, ref) {
  const { t, i18n } = useTranslation();
  const button = useRef(null);
  useImperativeHandle(ref, () => button.current);
  const [open, setOpen] = useState(false);
  const [own, setOwn] = useState(defaultValue || '');
  const current = value !== undefined ? value || '' : own;

  const deliver = (next) => {
    if (next === current) return;
    setOwn(next);
    onChange?.(fieldEvent(next, { name, id, type }));
  };
  const later = useDeferredPick(open, deliver);
  const done = (next) => { later(next); setOpen(false); };
  const shown = formatField(current, type, i18n.language);

  return (
    <>
      <button
        {...rest}
        ref={button}
        type="button"
        id={id}
        name={name}
        value={current}
        data-datefield=""
        className={className}
        style={style}
        disabled={disabled}
        autoFocus={autoFocus}
        title={title}
        aria-label={ariaLabel ? `${ariaLabel}${shown ? `: ${shown}` : ''}` : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(e) => { onClick?.(e); e.preventDefault(); if (!disabled && !readOnly) setOpen(true); }}
      >
        <span className="pp-in">
          <span className="pp-stack"><span style={shown ? undefined : { opacity: 0.55 }}>{shown || placeholder || t(type === 'month' ? 'popups.pickMonth' : 'popups.pickDate')}</span></span>
          <Calendar size={15} className="pp-ico" aria-hidden="true" />
        </span>
      </button>
      {required && (
        <input className="pp-proxy" data-proxy="date" tabIndex={-1} aria-hidden="true" required disabled={disabled}
          value={current} onChange={() => {}} />
      )}
      <PopupPanel open={open} anchorRef={button} onDismiss={() => setOpen(false)} width={320}
        title={open ? fieldTitle(button.current, ariaLabel, title) || t(type === 'month' ? 'popups.pickMonth' : 'popups.pickDate') : ''}>
        <CalendarBody type={type} value={current} min={min} max={max} required={required} onDone={done} />
      </PopupPanel>
    </>
  );
});

function CalendarBody({ type, value, min, max, required, onDone }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('ms') ? 'ms-MY' : 'en-MY';
  const now = new Date();
  const today = ymd(now.getFullYear(), now.getMonth(), now.getDate());
  const start = parse(value) || parse(max && max < today ? max : min && min > today ? min : today);
  const [view, setView] = useState(type === 'month' ? 'months' : 'days');
  const [cursor, setCursor] = useState({ y: start.y, m: start.m });
  const picked = parse(value);
  const [day, setDay] = useState(picked?.d ? ymd(picked.y, picked.m, picked.d) : '');
  const [time, setTime] = useState({ h: picked?.h ?? 10, min: picked?.min ?? 0 });
  const withTime = type === 'datetime-local';
  const root = useRef(null);

  useEffect(() => {
    root.current?.querySelectorAll('.pp-time [aria-selected="true"]').forEach((el) => {
      el.parentElement.scrollTop = el.offsetTop - el.parentElement.offsetTop - 48;
    });
  }, [view]);

  const outside = (str) => {
    const a = min ? min.slice(0, str.length) : '';
    const b = max ? max.slice(0, str.length) : '';
    return (a && str < a) || (b && str > b);
  };
  const shift = (months) => setCursor(({ y, m }) => {
    const d = new Date(y, m + months, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const step = view === 'days' ? 1 : view === 'months' ? 12 : 144;
  const firstYear = cursor.y - (cursor.y % 12);
  const heading = view === 'days' ? new Date(cursor.y, cursor.m, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
    : view === 'months' ? String(cursor.y) : `${firstYear} – ${firstYear + 11}`;

  const chooseDay = (str) => { if (withTime) setDay(str); else onDone(str); };
  const offset = new Date(cursor.y, cursor.m, 1).getDay();
  const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), time.min])].sort((a, b) => a - b);

  return (
    <>
      <div className="pp-cal" ref={root}>
        <div className="pp-cal-nav">
          <button type="button" className="pp-x" aria-label={t('popups.prev')} onClick={() => shift(-step)}><ChevronLeft size={20} /></button>
          <button type="button" className="pp-cal-title" onClick={() => setView(view === 'days' ? 'months' : view === 'months' ? 'years' : type === 'month' ? 'months' : 'days')}>{heading}</button>
          <button type="button" className="pp-x" aria-label={t('popups.next')} onClick={() => shift(step)}><ChevronRight size={20} /></button>
        </div>

        {view === 'days' && (
          <div className="pp-grid">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={`w${i}`} className="pp-dow">{new Date(2023, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }).slice(0, 3)}</div>
            ))}
            {Array.from({ length: offset }, (_, i) => <div key={`b${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const str = ymd(cursor.y, cursor.m, i + 1);
              return (
                <button type="button" key={str} className="pp-cell" data-date={str} data-today={str === today}
                  aria-selected={str === (withTime ? day : value)} disabled={outside(str)} onClick={() => chooseDay(str)}>{i + 1}</button>
              );
            })}
          </div>
        )}

        {view === 'months' && (
          <div className="pp-grid pp-grid--3">
            {Array.from({ length: 12 }, (_, m) => {
              const str = `${cursor.y}-${pad(m + 1)}`;
              return (
                <button type="button" key={str} className="pp-cell" disabled={outside(str)} aria-selected={type === 'month' && str === value}
                  onClick={() => { if (type === 'month') onDone(str); else { setCursor({ y: cursor.y, m }); setView('days'); } }}>
                  {new Date(2023, m, 1).toLocaleDateString(locale, { month: 'short' })}
                </button>
              );
            })}
          </div>
        )}

        {view === 'years' && (
          <div className="pp-grid pp-grid--3">
            {Array.from({ length: 12 }, (_, i) => firstYear + i).map((y) => (
              <button type="button" key={y} className="pp-cell" disabled={outside(String(y))} aria-selected={y === cursor.y}
                onClick={() => { setCursor({ ...cursor, y }); setView('months'); }}>{y}</button>
            ))}
          </div>
        )}

        {withTime && view === 'days' && (
          <div className="pp-time">
            <div role="listbox" aria-label={t('popups.hour')}>
              {Array.from({ length: 24 }, (_, h) => (
                <button type="button" key={h} role="option" className="pp-cell" aria-selected={h === time.h} onClick={() => setTime((x) => ({ ...x, h }))}>
                  {new Date(2023, 0, 1, h).toLocaleTimeString(locale, { hour: 'numeric' })}
                </button>
              ))}
            </div>
            <div role="listbox" aria-label={t('popups.minute')}>
              {minutes.map((m) => (
                <button type="button" key={m} role="option" className="pp-cell" aria-selected={m === time.min} onClick={() => setTime((x) => ({ ...x, min: m }))}>:{pad(m)}</button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="pp-foot">
        {!required && value && <button type="button" className="pp-btn" onClick={() => onDone('')}>{t('popups.clear')}</button>}
        {!outside(type === 'month' ? today.slice(0, 7) : today) && (
          <button type="button" className="pp-btn" onClick={() => {
            if (type === 'month') onDone(today.slice(0, 7));
            else { setCursor({ y: now.getFullYear(), m: now.getMonth() }); setView('days'); chooseDay(today); }
          }}>{t(type === 'month' ? 'popups.thisMonth' : 'popups.today')}</button>
        )}
        {withTime && <button type="button" className="pp-btn pp-btn--red" disabled={!day} onClick={() => onDone(`${day}T${pad(time.h)}:${pad(time.min)}`)}>{t('popups.done')}</button>}
      </div>
    </>
  );
}
