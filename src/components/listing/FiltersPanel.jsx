import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { valLabel } from '../../utils/valLabel';
import { ChevronRight, ChevronLeft, Search, CarFront, BadgeCheck, MapPin, Tag, CalendarDays, Fuel, UserRound, Palette, Wallet } from 'lucide-react';
import { CAR_DATA } from '../../data/carData';
import { MY_STATES } from '../../utils/locations';
import { LOGOS } from '../../config/brandLogos';
import { PRICE_WHEEL_VALUES as FINE, priceStepLabel } from '../../utils/priceSteps';
import { toggleBodyType } from '../../utils/showroomFilters';
import { calcMonthly } from '../../utils/financing';
import { COLOURS as COLOUR_SWATCHES } from '../../utils/carFormOptions';
import {
  BRAND_OPTIONS, BODY_TYPES, FINANCING_TYPES, MILEAGE_OPTIONS, CONDITION_OPTIONS,
  FUEL_TYPES, COLOURS, YEARS,
} from '../../config/marketplaceConfig';
import { sv } from '../storefront/sections/shared';
import Select from '../popups/Select';

// The showroom + dealer /cars filter panel. Session 2 of the filter brief (owner, 2026-12-14):
//   "What you need"   body type (picture tiles, pick several), price (min + max), transmission;
//   "Narrow it down"  car (brand > model > variant), condition, year & mileage, location, and
//                     "More filters" (fuel, colour, seller, payment) folded.
// Price is a pair of wheels on a phone and a two-handle slider on desktop (`wide`), both on the
// FINE steps (src/utils/priceSteps.js). It only edits the DRAFT: nothing loads until the buyer
// presses Search (owner: "only let it work once when user click search"). Counts on the options
// and "Show N cars" come in Session 3 (src/hooks/useShowroomFacets.js).
// Hot deals stay in the chip row. Body type is in BOTH: the chip row for one quick tap, this panel
// for the full pick; both write the same `body_type=SUV,MPV` link value (toggleBodyType).

const SELLER_TYPES = [{ value: 'dealer', key: 'lst.f.dealer' }, { value: 'agent', key: 'lst.f.agent' }, { value: 'private', key: 'lst.f.private' }];
const TOP_BRANDS = ['Perodua', 'Proton', 'Honda', 'Toyota'];
const MONTHLY_CHIPS = [800, 1200, 2000, 3000, 4000];
const fmt = (n) => Number(n).toLocaleString('en-MY');

// A monthly budget -> the nearest wheel price, on the SAME loan the cards quote (calcMonthly:
// 90% loan, 7 years, DEFAULT_EIR). Nearest, not floor.
export function maxPriceForMonthly(monthly) {
  const per = calcMonthly(100000) / 100000;
  const raw = monthly / per;
  return FINE.reduce((best, s) => (Math.abs(s - raw) < Math.abs(best - raw) ? s : best), FINE[0]);
}

// Theme for the panel AND its container (drawer / sidebar), so both are painted from one place.
// Dealer sites use their saved theme (--sf-*, Dark or Light) and their own accent; the marketplace
// is the warm stone surface from the approved mockup: ink for picks, ONE red for the price range.
export function filterTheme(dark, accent) {
  return dark ? {
    '--fp-pg': sv('bg', '#0b0e14'), '--fp-card': sv('card', '#141821'),
    '--fp-row': 'color-mix(in srgb, var(--sf-text, #f3f4f6) 7%, transparent)',
    '--fp-well': 'color-mix(in srgb, var(--sf-text, #f3f4f6) 5%, var(--sf-card, #141821))',
    '--fp-text': sv('text', '#f3f4f6'), '--fp-muted': sv('muted', 'rgba(255,255,255,0.6)'),
    '--fp-line': sv('border', 'rgba(255,255,255,0.08)'),
    '--fp-ink': sv('text', '#f3f4f6'), '--fp-ink-text': sv('card', '#141821'),
    '--fp-accent': `var(--sf-theme-accent, ${accent || '#dc2626'})`,
  } : {
    '--fp-pg': '#F4F2ED', '--fp-card': '#ffffff', '--fp-row': '#F1EEE8', '--fp-well': '#F6F4EF',
    '--fp-text': '#0f1115', '--fp-muted': '#8a8378', '--fp-line': 'rgba(28,25,20,0.08)',
    '--fp-ink': '#0f1115', '--fp-ink-text': '#ffffff',
    '--fp-accent': '#C8102E',
  };
}

const S = {
  group: { display: 'flex', alignItems: 'center', gap: '12px', margin: '6px 4px 10px' },
  groupH: { margin: 0, fontFamily: "'Bebas Neue', sans-serif", fontSize: '22px', fontWeight: 400, letterSpacing: '0.06em', lineHeight: 1, color: 'var(--fp-text)', whiteSpace: 'nowrap' },
  rule: { flex: 1, height: '1px', background: 'var(--fp-line)' },
  sec: { marginBottom: '12px' },
  card: { background: 'var(--fp-card)', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 0 0 1px var(--fp-line), 0 1px 2px rgba(28,25,20,0.04)' },
  pad: { padding: '16px' },
  head: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' },
  title: { flex: 1, minWidth: 0, margin: 0, fontSize: '12px', fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase', lineHeight: 1.2, color: 'var(--fp-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  row: { width: '100%', display: 'flex', alignItems: 'center', gap: '12px', padding: '13px 16px', minHeight: '50px', background: 'none', border: 'none', color: 'var(--fp-text)', fontSize: '15px', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' },
  k: { color: 'var(--fp-muted)', width: '64px', flexShrink: 0, fontSize: '13.5px', overflowWrap: 'anywhere' },
  sub: { fontSize: '12px', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--fp-muted)', margin: '0 2px 8px' },
  label: { fontSize: '10.5px', fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--fp-muted)' },
};
const val = (on) => ({ flex: 1, minWidth: 0, fontWeight: on ? 600 : 400, color: on ? 'var(--fp-text)' : 'var(--fp-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
const sum = (on) => ({ fontSize: '13px', fontWeight: on ? 600 : 400, color: on ? 'var(--fp-text)' : 'var(--fp-muted)', maxWidth: '55%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' });
// Small rounded corners, not pills (DESIGN.md).
const chip = (on) => ({
  padding: '9px 13px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
  fontSize: '13.5px', fontWeight: on ? 600 : 500, whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis',
  background: on ? 'var(--fp-ink)' : 'var(--fp-card)', color: on ? 'var(--fp-ink-text)' : 'var(--fp-text)',
  boxShadow: on ? 'none' : '0 0 0 1px var(--fp-line)',
});
const line = { borderTop: '1px solid var(--fp-line)' };

// `dense` = the 300px desktop sidebar: a touch smaller so "Automatic" is not cut off.
function Seg({ options, value, onPick, dense }) {
  return (
    <div role="group" style={{ display: 'flex', gap: '2px', padding: '3px', borderRadius: '12px', background: 'var(--fp-row)' }}>
      {options.map(([v, label]) => {
        const on = (value || '') === v;
        return (
          <button key={v || 'any'} type="button" aria-pressed={on} onClick={() => onPick(v)}
            style={{ flex: 1, minWidth: 0, minHeight: '42px', padding: dense ? '0 3px' : '0 6px', borderRadius: '9px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: dense ? '13px' : '14px', fontWeight: on ? 600 : 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', background: on ? 'var(--fp-ink)' : 'transparent', color: on ? 'var(--fp-ink-text)' : 'var(--fp-text)', transition: 'background-color 120ms var(--xd-ease-out), color 120ms var(--xd-ease-out)' }}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

function SecHead({ icon, title, summary, on }) {
  return (
    <div style={S.head}>
      {icon}
      <h3 style={S.title}>{title}</h3>
      {summary != null && <span style={sum(on)}>{summary}</span>}
    </div>
  );
}

const ICON = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style: { color: 'var(--fp-text)', flexShrink: 0 } };
const IconBody = () => <svg {...ICON} viewBox="0 0 24 18" strokeWidth={1.8}><path d="M1.5 15.5V13l3.5-1 3-3.5h7l3 3.5 3.5 1v2.5" /><circle cx="6.5" cy="15.5" r="1.9" /><circle cx="17.5" cy="15.5" r="1.9" /></svg>;
// Lucide icons drawn at the same size, stroke and colour as the hand-drawn ones above.
const LI = { size: 19, strokeWidth: 1.9, 'aria-hidden': true, style: { color: 'var(--fp-text)', flexShrink: 0 } };
const IconGear = () => <svg {...ICON}><circle cx="6" cy="5" r="2" /><circle cx="12" cy="5" r="2" /><circle cx="18" cy="5" r="2" /><path d="M6 7v12M12 7v12M18 7v5H6" /></svg>;

// Side views of each body type, drawn for this panel (one 64x31 box, wheels + ground line shared).
const CAR_PATHS = {
  Sedan: ['M10.5 24.5H4.5Q3 24.5 3 23V19.6Q3 17.6 5.6 17.1L14 15.6L21.2 9.7Q22.6 8.6 25 8.6H38.4Q40.8 8.6 42.6 10L49 15.6L58 16.9Q61 17.4 61 20.2V23Q61 24.5 59.5 24.5H53.5', 'M22.8 15.2L26.6 11H31.6V15.2ZM33.6 11H38.2Q39.8 11 41 12L44.4 15.2H33.6ZM8 19.6H10M55 19.2H58'],
  SUV: ['M10.5 24.5H4.5Q3 24.5 3 23V12Q3 9.2 5.8 8.6L9 7.2H40.2Q42.6 7.2 44 8.6L50 14.6L58 15.9Q61 16.4 61 19.2V23Q61 24.5 59.5 24.5H53.5', 'M6.4 13.6V10.2H17.6V13.6ZM19.8 13.6V10.2H31V13.6ZM33.2 13.6V10.2H40Q41.4 10.2 42.3 11.1L45 13.6ZM3 18H8M56 18.4H60'],
  MPV: ['M10.5 24.5H4.5Q3 24.5 3 23V10.4Q3 6 7.2 6H38.6Q41.2 6 43 7.6L52 15L58 16Q61 16.6 61 19.6V23Q61 24.5 59.5 24.5H53.5', 'M6.4 13V9.2H17V13ZM19.4 13V9.2H32V13ZM34.4 13V9.2H39Q40.6 9.2 41.8 10.2L45.6 13ZM33.2 14V22M56 18.6H60'],
  Hatchback: ['M10.5 24.5H7.5Q6 24.5 6 23V14Q6 11 8.2 10L10.6 8.8H31.6Q34.2 8.8 36.2 10.2L43 15.6L55 17Q59 17.5 59 20.4V23Q59 24.5 57.5 24.5H53.5', 'M10.2 14.6L12 11.2H21V14.6ZM23 14.6V11.2H32.4Q34 11.2 35.2 12.1L39 14.6ZM6 18.4H9M54 19.4H57.4'],
  Wagon: ['M10.5 24.5H4.5Q3 24.5 3 23V12.4Q3 9.6 5.8 9.6H38.4Q40.8 9.6 42.6 11L49 15.6L58 16.9Q61 17.4 61 20.2V23Q61 24.5 59.5 24.5H53.5', 'M6.4 15.2V12H18V15.2ZM20.2 15.2V12H31.6V15.2ZM33.8 12H38.2Q39.8 12 41 13L44.4 15.2H33.8ZM8 19.6H10M55 19.2H58'],
  Coupe: ['M10.5 24.5H4.5Q3 24.5 3 23V19.2Q3 17.2 6 16.6L16.4 15.4L24.2 10.1Q26.2 9 29 9H35.2Q38 9 41 11L48 15.6L58 16.9Q61 17.4 61 20.2V23Q61 24.5 59.5 24.5H53.5', 'M25.2 15.1L29.2 11.4H35Q37.6 11.4 39.6 12.6L42.6 15.1ZM3 19.6H9M55 19.2H58'],
  Pickup: ['M10.5 24.5H4.5Q3 24.5 3 23V14.4H30.2V9.2Q30.2 7.4 32.2 7.4H42Q44 7.4 45.4 8.8L50.6 14.4L58 15.8Q61 16.3 61 19.2V23Q61 24.5 59.5 24.5H53.5', 'M33 13.6V10H41.6Q42.9 10 43.8 10.9L46.6 13.6ZM3 17.4H30.2M56 18.6H60'],
};

function BodyTile({ type, on, onPick, compact }) {
  const [body, glass] = CAR_PATHS[type] || CAR_PATHS.Sedan;
  return (
    <button type="button" aria-pressed={on} onClick={onPick}
      style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '7px', minHeight: compact ? '84px' : '92px', padding: '12px 4px 10px', borderRadius: '12px', border: 'none', fontFamily: 'inherit', cursor: 'pointer', minWidth: 0,
        background: on ? 'var(--fp-ink)' : 'var(--fp-card)', color: on ? 'var(--fp-ink-text)' : 'var(--fp-text)',
        boxShadow: on ? '0 4px 10px -4px rgba(15,17,21,0.45)' : '0 0 0 1px var(--fp-line)', transition: 'background-color 120ms var(--xd-ease-out), color 120ms var(--xd-ease-out)' }}>
      {on && <span aria-hidden style={{ position: 'absolute', top: '9px', right: '9px', width: '6px', height: '6px', borderRadius: '50%', background: 'var(--fp-accent)' }} />}
      <svg width={compact ? 54 : 62} height={compact ? 26 : 30} viewBox="0 0 64 31" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={body} /><path d={glass} />
        <path d="M3 24.5h7.5M21.5 24.5h21M53.5 24.5H61" />
        <circle cx="16" cy="24.5" r="4.6" /><circle cx="48" cy="24.5" r="4.6" />
        <circle cx="16" cy="24.5" r="1.6" /><circle cx="48" cy="24.5" r="1.6" />
      </svg>
      <span style={{ fontSize: compact ? '12.5px' : '14px', fontWeight: 600, whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>{valLabel('body', type)}</span>
    </button>
  );
}

// ── Price wheel (phone) ──
// The 3D look is painted straight onto the rows once per animation frame; React does not
// re-render while it spins (owner tested on a phone, 2026-12-14: the first version stuttered
// because every scroll event re-rendered every row). The price is set once the wheel is at rest
// (`settle`). While a finger is on it (`busy`), nothing moves it from outside.
const WH = 40;
const WROW = { position: 'relative', height: `${WH}px`, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, border: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: '14.5px', color: 'var(--fp-text)', fontVariantNumeric: 'tabular-nums', scrollSnapAlign: 'center', cursor: 'pointer', willChange: 'transform, opacity' };

function PriceWheel({ steps, value, onPick, ariaLabel, emptyLabel }) {
  const ref = useRef(null);
  const st = useRef({ raf: 0, settleT: 0, touchedAt: 0 });
  const pickRef = useRef(onPick);
  const valRef = useRef(value);
  pickRef.current = onPick;
  valRef.current = value;
  const idx = Math.max(0, steps.indexOf(value || 0));
  const busy = () => Date.now() - st.current.touchedAt < 400;

  const paint = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const top = el.scrollTop;
    const rows = el.querySelectorAll('[role="option"]');
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const d = (i * WH - top) / WH;
      const ad = Math.abs(d);
      if (ad > 4) { if (r.style.opacity !== '0') r.style.opacity = '0'; continue; }
      const near = ad < 0.5;
      r.style.transform = `perspective(320px) rotateX(${-Math.max(-75, Math.min(75, d * 22))}deg) scale(${1 - Math.min(ad, 3) * 0.05})`;
      r.style.opacity = String(Math.max(0.25, 1 - ad * 0.28));
      r.style.color = near ? 'var(--fp-ink-text)' : 'var(--fp-text)';
      r.style.fontWeight = near ? '600' : '400';
      r.style.fontSize = near ? '16px' : '14.5px';
    }
  }, []);

  const settle = useCallback(() => {
    clearTimeout(st.current.settleT);
    const el = ref.current;
    if (!el) return;
    const v = steps[Math.max(0, Math.min(steps.length - 1, Math.round(el.scrollTop / WH)))];
    st.current.touchedAt = 0;
    if (v !== (valRef.current || 0)) pickRef.current(v);
  }, [steps]);

  // First paint: put the wheel on its value before the browser draws it.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    el.scrollTop = idx * WH;
    paint();
    const touch = () => { st.current.touchedAt = Date.now(); };
    el.addEventListener('touchstart', touch, { passive: true });
    el.addEventListener('pointerdown', touch);
    el.addEventListener('wheel', touch, { passive: true });
    const end = () => settle();
    if ('onscrollend' in window) el.addEventListener('scrollend', end);
    const timers = st.current;
    return () => {
      el.removeEventListener('touchstart', touch);
      el.removeEventListener('pointerdown', touch);
      el.removeEventListener('wheel', touch);
      el.removeEventListener('scrollend', end);
      cancelAnimationFrame(timers.raf);
      clearTimeout(timers.settleT);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The value changed from outside (the other wheel, Reset): roll to it, unless a finger is on it.
  useEffect(() => {
    const el = ref.current;
    if (!el || busy()) return;
    if (Math.round(el.scrollTop / WH) !== idx) el.scrollTo({ top: idx * WH, behavior: 'smooth' });
  }, [idx]);

  const onScroll = () => {
    st.current.touchedAt = Math.max(st.current.touchedAt, Date.now() - 250);
    if (!st.current.raf) st.current.raf = requestAnimationFrame(() => { st.current.raf = 0; paint(); });
    clearTimeout(st.current.settleT);
    st.current.settleT = setTimeout(settle, 140);
  };
  const go = (i) => {
    const el = ref.current;
    if (!el) return;
    st.current.touchedAt = Date.now();
    el.scrollTo({ top: Math.max(0, Math.min(steps.length - 1, i)) * WH, behavior: 'smooth' });
  };
  const onKeyDown = (e) => {
    const i = Math.round((ref.current?.scrollTop || 0) / WH);
    if (e.key === 'ArrowDown') { e.preventDefault(); go(i + 1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); go(i - 1); }
  };

  return (
    <div style={{ position: 'relative', height: '160px', borderRadius: '14px', background: 'var(--fp-well)', boxShadow: 'inset 0 0 0 1px var(--fp-line), inset 0 2px 6px rgba(28,25,20,0.05)', overflow: 'hidden' }}>
      <div aria-hidden style={{ position: 'absolute', left: '6px', right: '6px', top: '60px', height: `${WH}px`, borderRadius: '10px', background: 'var(--fp-ink)', boxShadow: '0 4px 10px -4px rgba(15,17,21,0.5)', pointerEvents: 'none' }} />
      <div ref={ref} onScroll={onScroll} onKeyDown={onKeyDown} role="listbox" aria-label={ariaLabel} className="fp-wheel"
        style={{ position: 'relative', height: '160px', overflowY: 'auto', scrollSnapType: 'y mandatory', overscrollBehavior: 'contain', touchAction: 'pan-y', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
        <div style={{ height: '60px' }} />
        {steps.map((v, i) => (
          <button key={v} type="button" role="option" aria-selected={i === idx} onClick={() => go(i)} style={WROW}>
            {v ? priceStepLabel(v) : emptyLabel}
          </button>
        ))}
        <div style={{ height: '60px' }} />
      </div>
      <div aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '48px', background: 'linear-gradient(var(--fp-well), transparent)', pointerEvents: 'none' }} />
      <div aria-hidden style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '48px', background: 'linear-gradient(transparent, var(--fp-well))', pointerEvents: 'none' }} />
    </div>
  );
}

// ── Price slider (desktop) ── two handles on the same fine steps. Position 0 = no min,
// LAST = no max; the handles can never cross.
const LAST = FINE.length + 1;
// Wheel rows: "No min" first on the min wheel, "No max" last on the max wheel (where you would
// look for "no limit"). 0 = no limit.
const MIN_STEPS = [0, ...FINE];
const MAX_STEPS = [...FINE, 0];
const posOf = (v, isMax) => (v ? FINE.indexOf(v) + 1 : isMax ? LAST : 0);
const SLIDER_CSS = `
.fp-rng{position:absolute;left:0;top:0;width:100%;height:30px;margin:0;padding:0;background:none;pointer-events:none;-webkit-appearance:none;appearance:none}
.fp-rng:focus{outline:none}
.fp-rng::-webkit-slider-runnable-track{height:30px;background:none;border:none}
.fp-rng::-moz-range-track{height:30px;background:none;border:none}
.fp-rng::-webkit-slider-thumb{-webkit-appearance:none;pointer-events:auto;width:26px;height:26px;margin-top:2px;border-radius:50%;background:radial-gradient(circle at 50% 50%,var(--fp-ink) 0 3.5px,var(--fp-card) 4px);border:1.5px solid var(--fp-line);box-shadow:0 2px 8px rgba(15,17,21,0.22);cursor:grab}
.fp-rng::-moz-range-thumb{pointer-events:auto;width:24px;height:24px;border-radius:50%;background:radial-gradient(circle at 50% 50%,var(--fp-ink) 0 3.5px,var(--fp-card) 4px);border:1.5px solid var(--fp-line);box-shadow:0 2px 8px rgba(15,17,21,0.22);cursor:grab}
.fp-rng:focus-visible::-webkit-slider-thumb{outline:2px solid var(--fp-ink);outline-offset:2px}
.fp-wheel::-webkit-scrollbar{display:none}
`;

function PriceSlider({ minV, maxV, onSet, t }) {
  const minP = posOf(minV, false);
  const maxP = posOf(maxV, true);
  const slide = (which, p) => {
    const q = which === 'min' ? Math.min(p, maxP - 1) : Math.max(p, minP + 1);
    const v = which === 'min' ? (q <= 0 ? 0 : FINE[q - 1]) : (q >= LAST ? 0 : FINE[q - 1]);
    onSet(which, v);
  };
  const pct = (p) => p / LAST;
  const box = { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px', padding: '10px 12px', borderRadius: '12px', background: 'var(--fp-well)', boxShadow: 'inset 0 0 0 1px var(--fp-line)' };
  return (
    <div>
      <div style={{ position: 'relative', height: '30px' }}>
        <div style={{ position: 'absolute', left: '13px', right: '13px', top: '14px', height: '2px', borderRadius: '1px', background: 'var(--fp-row)' }} />
        <div style={{ position: 'absolute', top: '14px', height: '2px', borderRadius: '1px', background: 'var(--fp-accent)', left: `calc(13px + (100% - 26px) * ${pct(minP)})`, right: `calc(13px + (100% - 26px) * ${1 - pct(maxP)})` }} />
        <input className="fp-rng" type="range" min="0" max={LAST} step="1" value={minP} onChange={(e) => slide('min', +e.currentTarget.value)} aria-label={t('lst.f.minPrice')} aria-valuetext={minV ? priceStepLabel(minV) : t('lst.f.noMin')} />
        <input className="fp-rng" type="range" min="0" max={LAST} step="1" value={maxP} onChange={(e) => slide('max', +e.currentTarget.value)} aria-label={t('lst.f.maxPrice')} aria-valuetext={maxV ? priceStepLabel(maxV) : t('lst.f.noMax')} />
      </div>
      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
        <div style={box}><span style={S.label}>{t('lst.f.min')}</span><span style={{ fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{minV ? `RM ${fmt(minV)}` : t('lst.f.noMin')}</span></div>
        <div style={box}><span style={S.label}>{t('lst.f.max')}</span><span style={{ fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{maxV ? `RM ${fmt(maxV)}` : t('lst.f.noMax')}</span></div>
      </div>
    </div>
  );
}

function Logo({ brand, size = 26 }) {
  const src = LOGOS[brand];
  return (
    <span style={{ width: size, height: size, flexShrink: 0, borderRadius: '8px', background: '#fff', boxShadow: '0 0 0 1px var(--fp-line)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {src
        ? <img src={src} alt="" width={size - 6} height={size - 6} style={{ objectFit: 'contain', width: size - 6, height: size - 6 }} />
        : <span style={{ fontSize: size > 30 ? '11px' : '9.5px', fontWeight: 800, color: '#111827' }}>{brand.slice(0, 3).toUpperCase()}</span>}
    </span>
  );
}

// One picker screen (brand / model / state): back, search box, a list. Tapping a row sets it and
// goes back to the main screen.
// `inTop` = items already shown as tiles above the list: left out of the list until the buyer
// types, so the four big brands are not listed twice (2026-12-02 design pass).
function Picker({ title, searchPh, items, current, anyLabel, onPick, onBack, top, inTop = [] }) {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const shown = q ? items.filter((x) => x.toLowerCase().includes(q.toLowerCase())) : items.filter((x) => !inTop.includes(x));
  const rowStyle = (on) => ({ ...S.row, fontWeight: on ? 700 : 500 });
  return (
    <div>
      <button type="button" onClick={onBack} style={{ ...S.row, padding: '2px 2px 12px', fontSize: '17px', fontWeight: 800 }}>
        <ChevronLeft size={20} /> {title}
      </button>
      {items.length > 8 && (
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--fp-card)', borderRadius: '14px', padding: '0 12px', boxShadow: '0 0 0 1px var(--fp-line)', marginBottom: '12px' }}>
          <Search size={16} style={{ color: 'var(--fp-muted)', flexShrink: 0 }} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPh}
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', color: 'var(--fp-text)', fontSize: '16px', padding: '11px 0', fontFamily: 'inherit' }} />
        </label>
      )}
      {!q && top}
      <div style={S.card}>
        {!q && <button type="button" onClick={() => onPick('')} style={rowStyle(!current)}>{anyLabel}</button>}
        {shown.map((x, i) => (
          <button key={x} type="button" onClick={() => onPick(x)} style={{ ...rowStyle(current === x), ...((i || !q) ? line : null) }}>
            <span style={{ flex: 1 }}>{x}</span>
            {current === x && <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--fp-muted)' }}>{t('lst.f.selected')}</span>}
          </button>
        ))}
        {!shown.length && <div style={{ ...S.row, color: 'var(--fp-muted)', cursor: 'default' }}>{t('lst.f.noMatch')}</div>}
      </div>
    </div>
  );
}

// Price's Monthly | Price is the SAME setting as the page's Monthly | Price switch (priceMode,
// src/utils/priceMode.js): two switches that looked alike but meant different things confused
// buyers (2026-12-02). It stays in the panel because the phone sheet covers the page's switch.
// `wide` = the desktop sidebar: price is a slider there, a pair of wheels on a phone.
export default function FiltersPanel({ isMarketplace, draft, setDraftParam, priceMode, setPriceMode, wide }) {
  const { t } = useTranslation();
  const d = draft;
  const [view, setView] = useState('main');
  // A list (brand, model, location) replaces the whole panel, so coming back used to land at
  // the TOP of the sheet, far above "Narrow it down" (owner's recording, 2026-12-14). Remember
  // where the panel's own scroller was, show the list from its top, and put the buyer back.
  // Only an element with its own overflow scroller is touched, never the page itself.
  const rootRef = useRef(null);
  const yearToRef = useRef(null); // picking "From" opens "To" (Select `thenOpen`)
  const scrollMem = useRef(null);
  const openView = (v) => {
    let el = rootRef.current?.parentElement;
    while (el && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    scrollMem.current = el ? { el, top: el.scrollTop } : null;
    setView(v);
  };
  useLayoutEffect(() => {
    const m = scrollMem.current;
    if (!m) return;
    if (view === 'main') { m.el.scrollTop = m.top; scrollMem.current = null; } else m.el.scrollTop = 0;
  }, [view]);
  const budget = priceMode === 'monthly' ? 'monthly' : 'price';
  const models = CAR_DATA[d.brand] || [];
  const minV = Number(d.min_price) || 0;
  const maxV = Number(d.max_price) || 0;
  const bodies = String(d.body_type || '').split(',').filter((b) => BODY_TYPES.includes(b));

  // One place that sets a price and keeps min below max: a min rolled past the max pushes the
  // max one step up (and the other way round), so the range is never empty by accident.
  const setPrice = (which, v) => {
    if (which === 'min') {
      setDraftParam('min_price', v ? String(v) : '');
      if (v && maxV && v >= maxV) setDraftParam('max_price', String(FINE.find((s) => s > v) || ''));
    } else {
      setDraftParam('max_price', v ? String(v) : '');
      if (v && minV && v <= minV) setDraftParam('min_price', String([...FINE].reverse().find((s) => s < v) || ''));
    }
  };

  if (view === 'brand') {
    const topBrands = TOP_BRANDS.filter((b) => BRAND_OPTIONS.includes(b));
    const top = (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: '8px', marginBottom: '12px' }}>
        {topBrands.map((b) => (
          <button key={b} type="button" onClick={() => { setDraftParam('brand', b); setView('main'); }}
            style={{ background: 'var(--fp-card)', borderRadius: '14px', padding: '12px 4px 9px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', color: 'var(--fp-text)', fontSize: '12px', fontWeight: 700, minWidth: 0, overflowWrap: 'anywhere', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', boxShadow: d.brand === b ? '0 0 0 2px var(--fp-ink)' : '0 0 0 1px var(--fp-line)' }}>
            <Logo brand={b} size={36} />{b}
          </button>
        ))}
      </div>
    );
    return <Picker title={t('lst.f.brand')} searchPh={t('lst.f.searchBrand')} items={BRAND_OPTIONS} current={d.brand} anyLabel={t('lst.f.anyBrand')} top={top} inTop={topBrands}
      onPick={(b) => { setDraftParam('brand', b); setView('main'); }} onBack={() => setView('main')} />;
  }
  if (view === 'model') {
    return <Picker title={t('lst.f.brandModel', { brand: d.brand })} searchPh={t('lst.f.searchModel')} items={models} current={d.model} anyLabel={t('lst.f.anyBrandModel', { brand: d.brand })}
      onPick={(m) => { setDraftParam('model', m); setView('main'); }} onBack={() => setView('main')} />;
  }
  if (view === 'state') {
    return <Picker title={t('lst.f.state')} searchPh={t('lst.f.searchState')} items={MY_STATES} current={d.state} anyLabel={t('lst.f.allMalaysia')}
      onPick={(s) => { setDraftParam('state', s); setView('main'); }} onBack={() => setView('main')} />;
  }

  const chevron = <ChevronRight size={17} style={{ color: 'var(--fp-muted)', flexShrink: 0 }} />;
  const yearSel = (key, label) => (
    <label style={{ flex: 1, minWidth: 0, position: 'relative', background: 'var(--fp-row)', borderRadius: '12px', padding: '8px 12px' }}>
      <span style={{ display: 'block', fontSize: '11.5px', color: 'var(--fp-muted)' }}>{label}</span>
      <span style={{ display: 'block', fontSize: '15px', fontWeight: 600, color: 'var(--fp-text)' }}>{d[key] || t('lst.f.any')}</span>
      <Select ref={key === 'year_to' ? yearToRef : null} thenOpen={key === 'year_from' ? yearToRef : undefined}
        aria-label={key === 'year_from' ? t('lst.f.yearFrom') : t('lst.f.yearTo')} value={d[key] || ''} onChange={(e) => setDraftParam(key, e.target.value)}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer', fontSize: '16px' }}>
        <option value="">{t('lst.f.any')}</option>
        {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
      </Select>
    </label>
  );
  const priceSum = minV && maxV ? t('lst.f.priceRange', { a: priceStepLabel(minV), b: priceStepLabel(maxV) })
    : minV ? t('lst.f.priceFrom', { p: priceStepLabel(minV) })
      : maxV ? t('lst.f.upTo', { p: priceStepLabel(maxV) }) : t('lst.f.any');
  const bodySum = !bodies.length ? t('lst.f.any') : bodies.length > 2 ? t('lst.f.picked', { n: bodies.length }) : bodies.map((b) => valLabel('body', b)).join(', ');
  const txLabel = d.transmission === 'Auto' ? t('lst.f.automatic') : d.transmission === 'Manual' ? t('lst.f.manual') : t('lst.f.any');
  const condLabel = (v) => (v === 'recon' ? t('lst.f.recon') : v === 'used' ? t('lst.f.used') : v ? (CONDITION_OPTIONS.find((c) => c.value === v)?.label || v) : t('lst.f.any'));
  const yrs = d.year_from && d.year_to ? `${d.year_from}–${d.year_to}` : d.year_from ? `${d.year_from}+` : d.year_to ? `≤ ${d.year_to}` : '';
  const km = d.mileage_max ? t('lst.f.underKm', { k: Number(d.mileage_max) / 1000 }) : '';
  const ymSum = [yrs, km].filter(Boolean).join(' · ');
  const sellerLabel = d.seller_type ? t(SELLER_TYPES.find((x) => x.value === d.seller_type)?.key || 'lst.f.any') : t('lst.f.any');
  const payLabel = d.financing === 'cash' ? t('lst.f.cashOnly') : d.financing ? t('lst.f.loan') : t('lst.f.any');
  const pct = (p) => p / LAST;

  return (
    <div ref={rootRef} style={{ color: 'var(--fp-text)' }}>
      <style>{SLIDER_CSS}</style>

      {/* Carlist's order (owner, 2026-12-14, from their recording): brand > model > variant first,
          then condition, location, price, year & mileage, body type, fuel, transmission, seller,
          colour, payment. Every section is the same card: icon, title, what is picked. */}
      <section style={{ ...S.sec, ...S.card }}>
        <div style={{ padding: '16px 16px 2px' }}>
          <SecHead icon={<CarFront {...LI} />} title={t('lst.f.brandModelVariant')} summary={null} />
        </div>
        <button type="button" style={{ ...S.row, ...line }} onClick={() => openView('brand')}>
          <span style={S.k}>{t('lst.f.brand')}</span>
          {d.brand && <Logo brand={d.brand} />}
          <span style={val(!!d.brand)}>{d.brand || t('lst.f.anyBrand')}</span>{chevron}
        </button>
        <button type="button" style={{ ...S.row, ...line, opacity: d.brand && models.length ? 1 : 0.45, cursor: d.brand && models.length ? 'pointer' : 'default' }}
          disabled={!d.brand || !models.length} onClick={() => openView('model')}>
          <span style={S.k}>{t('lst.f.model')}</span>
          <span style={val(!!d.model)}>{d.model || (d.brand ? t('lst.f.anyModel') : t('lst.f.pickBrand'))}</span>{chevron}
        </button>
        {d.model && (
          <div style={{ ...S.row, ...line, cursor: 'default' }}>
            <span style={S.k}>{t('lst.f.variant')}</span>
            <input value={d.variant || ''} onChange={(e) => setDraftParam('variant', e.target.value)} placeholder={t('lst.f.variantPh')}
              style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', color: 'var(--fp-text)', fontSize: '16px', fontWeight: 600, fontFamily: 'inherit', padding: 0 }} />
          </div>
        )}
      </section>

      <section style={{ ...S.sec, ...S.card, ...S.pad }}>
        <SecHead icon={<BadgeCheck {...LI} />} title={t('lst.f.condition')} summary={condLabel(d.condition)} on={!!d.condition} />
        <Seg dense={wide} options={[['', t('lst.f.any')], ...CONDITION_OPTIONS.map((c) => [c.value, condLabel(c.value)])]}
          value={d.condition} onPick={(v) => setDraftParam('condition', v)} />
      </section>

      <section style={{ ...S.sec, ...S.card }}>
        <div style={{ padding: '16px 16px 2px' }}>
          <SecHead icon={<MapPin {...LI} />} title={t('lst.f.location')} summary={null} />
        </div>
        <button type="button" style={{ ...S.row, ...line }} onClick={() => openView('state')}>
          <span style={val(!!d.state)}>{d.state || t('lst.f.allMalaysia')}</span>{chevron}
        </button>
      </section>

      <section style={{ ...S.sec, ...S.card, ...S.pad }}>
        <SecHead icon={<Tag {...LI} />} title={t('lst.f.price')} summary={budget === 'price' ? priceSum : (maxV ? t('lst.f.upTo', { p: priceStepLabel(maxV) }) : t('lst.f.any'))} on={!!(minV || maxV)} />
        <div style={{ marginBottom: '14px' }}>
          <Seg dense={wide} options={[['price', t('lst.f.price')], ['monthly', t('lst.f.monthly')]]} value={budget} onPick={(v) => setPriceMode?.(v)} />
        </div>
        {budget === 'monthly' ? (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
              {MONTHLY_CHIPS.map((m) => {
                const p = maxPriceForMonthly(m);
                const on = maxV === p;
                return <button key={m} type="button" aria-pressed={on} style={chip(on)} onClick={() => setDraftParam('max_price', on ? '' : String(p))}>{t('lst.f.perMonth', { n: fmt(m) })}</button>;
              })}
              <button type="button" style={chip(!maxV)} onClick={() => setDraftParam('max_price', '')}>{t('lst.f.any')}</button>
            </div>
            {minV > 0 && (
              <button type="button" onClick={() => setDraftParam('min_price', '')} style={{ ...chip(false), marginTop: '10px' }}>{t('lst.f.fromPrice', { n: fmt(minV) })}</button>
            )}
          </>
        ) : wide ? (
          <PriceSlider minV={minV} maxV={maxV} onSet={setPrice} t={t} />
        ) : (
          <>
            <div aria-hidden style={{ height: '2px', margin: '0 4px 12px', borderRadius: '1px', background: 'var(--fp-row)', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${pct(posOf(minV, false)) * 100}%`, right: `${(1 - pct(posOf(maxV, true))) * 100}%`, background: 'var(--fp-accent)' }} />
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ ...S.label, margin: '0 0 6px', textAlign: 'center' }}>{t('lst.f.min')}</p>
                <PriceWheel steps={MIN_STEPS} value={minV} onPick={(v) => setPrice('min', v)} ariaLabel={t('lst.f.minPrice')} emptyLabel={t('lst.f.noMin')} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ ...S.label, margin: '0 0 6px', textAlign: 'center' }}>{t('lst.f.max')}</p>
                <PriceWheel steps={MAX_STEPS} value={maxV} onPick={(v) => setPrice('max', v)} ariaLabel={t('lst.f.maxPrice')} emptyLabel={t('lst.f.noMax')} />
              </div>
            </div>
          </>
        )}
        {maxV > 0 && (
          <p style={{ fontSize: '12.5px', color: 'var(--fp-muted)', margin: '12px 2px 0', lineHeight: 1.45 }}>
            {t('lst.f.budgetNote', { max: fmt(maxV), monthly: fmt(calcMonthly(maxV)) })}
          </p>
        )}
      </section>
      <section style={{ ...S.sec, ...S.card, ...S.pad }}>
        <SecHead icon={<CalendarDays {...LI} />} title={t('lst.f.yearMileage')} summary={ymSum || t('lst.f.any')} on={!!ymSum} />
        <div style={{ display: 'flex', gap: '8px' }}>{yearSel('year_from', t('lst.f.from'))}{yearSel('year_to', t('lst.f.to'))}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginTop: '10px' }}>
          {MILEAGE_OPTIONS.map((o) => {
            const on = d.mileage_max === o.value;
            return <button key={o.value} type="button" aria-pressed={on} style={chip(on)} onClick={() => setDraftParam('mileage_max', on ? '' : o.value)}>{t('lst.f.underKm', { k: Number(o.value) / 1000 })}</button>;
          })}
        </div>
      </section>

      <section style={{ ...S.sec, ...S.card, ...S.pad }}>
        <SecHead icon={<IconBody />} title={t('lst.f.bodyType')} summary={bodySum} on={bodies.length > 0} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: wide ? '8px' : '10px' }}>
          {BODY_TYPES.map((b) => (
            <BodyTile key={b} type={b} compact={wide} on={bodies.includes(b)} onPick={() => setDraftParam('body_type', toggleBodyType(d.body_type, b))} />
          ))}
        </div>
      </section>

      <section style={{ ...S.sec, ...S.card, ...S.pad }}>
        <SecHead icon={<Fuel {...LI} />} title={t('lst.f.fuel')} summary={d.fuel_type ? valLabel('fuel', d.fuel_type) : t('lst.f.any')} on={!!d.fuel_type} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
          {FUEL_TYPES.map((f) => <button key={f} type="button" aria-pressed={d.fuel_type === f} style={chip(d.fuel_type === f)} onClick={() => setDraftParam('fuel_type', d.fuel_type === f ? '' : f)}>{valLabel('fuel', f)}</button>)}
        </div>
      </section>

      <section style={{ ...S.sec, ...S.card, ...S.pad }}>
        <SecHead icon={<IconGear />} title={t('lst.f.transmission')} summary={txLabel} on={!!d.transmission} />
        <Seg dense={wide} options={[['', t('lst.f.any')], ['Auto', t('lst.f.automatic')], ['Manual', t('lst.f.manual')]]} value={d.transmission} onPick={(v) => setDraftParam('transmission', v)} />
      </section>

      {isMarketplace && (
        <section style={{ ...S.sec, ...S.card, ...S.pad }}>
          <SecHead icon={<UserRound {...LI} />} title={t('lst.f.seller')} summary={sellerLabel} on={!!d.seller_type} />
          <Seg dense={wide} options={[['', t('lst.f.any')], ...SELLER_TYPES.map((x) => [x.value, t(x.key)])]} value={d.seller_type} onPick={(v) => setDraftParam('seller_type', v)} />
        </section>
      )}

      <section style={{ ...S.sec, ...S.card, ...S.pad }}>
        <SecHead icon={<Palette {...LI} />} title={t('lst.f.colour')} summary={d.colour ? valLabel('colour', d.colour) : t('lst.f.any')} on={!!d.colour} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          {COLOUR_SWATCHES.filter((c) => COLOURS.includes(c.label)).map((c) => {
            const on = d.colour === c.label;
            return (
              <button key={c.label} type="button" aria-label={valLabel('colour', c.label)} aria-pressed={on} title={valLabel('colour', c.label)}
                onClick={() => setDraftParam('colour', on ? '' : c.label)}
                style={{ width: '30px', height: '30px', borderRadius: '999px', border: 'none', cursor: 'pointer', background: c.hex, boxShadow: on ? '0 0 0 2px var(--fp-card), 0 0 0 4px var(--fp-ink)' : 'inset 0 0 0 1px rgba(0,0,0,0.18)' }} />
            );
          })}
        </div>
      </section>

      <section style={{ ...S.sec, ...S.card, ...S.pad }}>
        <SecHead icon={<Wallet {...LI} />} title={t('lst.f.payment')} summary={payLabel} on={!!d.financing} />
        <Seg dense={wide} options={[['', t('lst.f.any')], ...FINANCING_TYPES.map((f) => [f.value, f.value === 'cash' ? t('lst.f.cashOnly') : t('lst.f.loan')])]} value={d.financing} onPick={(v) => setDraftParam('financing', v)} />
      </section>
    </div>
  );
}

