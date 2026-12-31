// Drevo's own dropdown, a drop-in for <select>: same props, same <option>/<optgroup> children, and
// onChange still receives e.target.value. Used everywhere instead of the phone's native list.
// `thenOpen` (ref of another Select) is for Min/Max pairs: after a real value is picked here (not
// the empty "Min"/"Any" row), that list opens by itself. Used by FiltersPanel (year), the
// advanced search (price, year) and Find me (year).
import { Children, forwardRef, isValidElement, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PopupPanel from './PopupPanel';
import { fieldEvent, fieldTitle } from './popupLayer';
import { useDeferredPick } from './useDeferredPick';

const textOf = (node) => (Array.isArray(node) ? node.map(textOf).join('') : typeof node === 'string' || typeof node === 'number' ? String(node) : isValidElement(node) ? textOf(node.props.children) : '');

function readOptions(children, group = null, out = []) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const p = child.props;
    if (child.type === 'option') {
      const text = textOf(p.children);
      if (p.hidden) return;
      out.push({ value: String(p.value ?? text), label: p.label || text, disabled: !!p.disabled, group });
    } else if (child.type === 'optgroup') readOptions(p.children, p.label, out);
    else readOptions(p.children, group, out);
  });
  return out;
}

const Select = forwardRef(function Select({
  children, value, defaultValue, onChange, onClick, onKeyDown, name, id, style, className, disabled, required,
  title, 'aria-label': ariaLabel, thenOpen, ...rest
}, ref) {
  const { t } = useTranslation();
  const button = useRef(null);
  useImperativeHandle(ref, () => button.current);
  const [open, setOpen] = useState(false);
  const [own, setOwn] = useState(defaultValue);
  const [arrow, setArrow] = useState(true);

  const options = useMemo(() => readOptions(children), [children]);
  const wanted = value ?? own;
  const selected = options.find((o) => o.value === String(wanted)) || options.find((o) => !o.disabled) || options[0];

  // A field styled with appearance:none draws its own arrow.
  useLayoutEffect(() => {
    const s = button.current && getComputedStyle(button.current);
    if (s) setArrow(s.appearance !== 'none' && s.backgroundImage === 'none');
  }, [className]);

  const deliver = (next) => {
    if (next !== selected?.value) {
      setOwn(next);
      onChange?.(fieldEvent(next, { name, id, type: 'select-one' }));
    }
    // Runs once this popup and its history entry are gone, so the next one can open safely.
    if (next) thenOpen?.current?.click();
  };
  const later = useDeferredPick(open, deliver);
  const pick = (o) => {
    if (o.disabled) return;
    later(o.value);
    setOpen(false);
  };

  const widest = options.length > 60 ? [...options].sort((a, b) => b.label.length - a.label.length).slice(0, 10) : options;

  return (
    <>
      <button
        {...rest}
        ref={button}
        type="button"
        id={id}
        name={name}
        value={selected?.value ?? ''}
        data-select=""
        className={className}
        style={style}
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={(e) => { onClick?.(e); e.preventDefault(); if (!disabled) setOpen(true); }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (!e.defaultPrevented && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); setOpen(true); }
        }}
      >
        <span className="pp-in">
          <span className="pp-stack">
            <span>{selected?.label || '\u00a0'}</span>
            {widest.map((o, i) => <span key={i} aria-hidden="true">{o.label}</span>)}
          </span>
          {arrow && <ChevronDown size={14} className="pp-ico" aria-hidden="true" />}
        </span>
      </button>
      {required && (
        <input className="pp-proxy" data-proxy="select" tabIndex={-1} aria-hidden="true" required disabled={disabled}
          value={selected?.value ?? ''} onChange={() => {}} />
      )}
      <PopupPanel open={open} anchorRef={button} onDismiss={() => setOpen(false)} title={open ? fieldTitle(button.current, ariaLabel, title) || t('popups.choose') : ''}>
        <OptionList options={options} selected={selected?.value} onPick={pick} />
      </PopupPanel>
    </>
  );
});

export default Select;

function OptionList({ options, selected, onPick }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const list = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const searchable = options.length > 12;
  const shown = query ? options.filter((o) => `${o.group || ''} ${o.label}`.toLowerCase().includes(query.trim().toLowerCase())) : options;
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === selected)));

  const row = (i) => list.current?.querySelector(`[data-i="${i}"]`);
  useEffect(() => {
    const el = row(active);
    if (el && list.current) list.current.scrollTop = el.offsetTop - list.current.offsetTop - list.current.clientHeight / 2 + el.clientHeight / 2;
    // A mouse/keyboard user types straight away; a phone keeps its keyboard down until asked.
    const box = list.current?.parentElement;
    const search = box?.querySelector('.pp-search');
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    const id = setTimeout(() => (search && !coarse ? search : list.current)?.focus({ preventScroll: true }), 30);
    return () => clearTimeout(id);
  }, []);

  const move = (to) => {
    if (!shown.length) return;
    const step = to >= active ? 1 : -1;
    let i = Math.max(0, Math.min(shown.length - 1, to));
    while (shown[i]?.disabled && shown[i + step]) i += step;
    setActive(i);
    row(i)?.scrollIntoView({ block: 'nearest' });
  };

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(active - 1); }
    else if (e.key === 'Home') { e.preventDefault(); move(0); }
    else if (e.key === 'End') { e.preventDefault(); move(shown.length - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[active]) onPick(shown[active]); }
    else if (e.key === 'Tab') e.preventDefault();
    else if (!searchable && e.key.length === 1) {
      e.preventDefault();
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const hit = shown.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) move(hit);
    }
  };

  return (
    <>
      {searchable && (
        <input className="pp-search" type="text" value={query} placeholder={t('popups.search')} aria-label={t('popups.search')}
          autoComplete="off" onChange={(e) => { setQuery(e.target.value); setActive(0); }} onKeyDown={onKey} />
      )}
      <div ref={list} className="pp-list" role="listbox" tabIndex={-1} onKeyDown={onKey}>
        {shown.map((o, i) => (
          <div key={`${o.value}-${i}`}>
            {o.group && o.group !== shown[i - 1]?.group && <div className="pp-group">{o.group}</div>}
            <button type="button" tabIndex={-1} role="option" className="pp-opt" data-i={i} data-active={i === active}
              aria-selected={o.value === selected} disabled={o.disabled} onClick={() => onPick(o)}>
              <span>{o.label}</span>
              {o.value === selected && <Check size={18} aria-hidden="true" />}
            </button>
          </div>
        ))}
        {!shown.length && <div className="pp-empty">{t('popups.noMatch')}</div>}
      </div>
    </>
  );
}
