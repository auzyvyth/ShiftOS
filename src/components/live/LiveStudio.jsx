import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { STUDIO_COPY } from './liveCopy';
import { carLabel, dsrOf, SALARY_SHARE, DSR_TIGHT, shortVariantNames } from '../../utils/liveMaths';
import { cdnImg, imgFallback, isSeeThroughPhoto } from '../../utils/img';
import { specRows as newCarSpecRows } from '../newcar/NewCarListingInfo';
import { seeThroughBox } from '../../utils/seeThrough';
import { carSizeK } from '../../utils/carSize';
import { GiftRow, GiftPicker, GIFT_CSS, liveGiftLabel } from './liveGifts';
import { GIFTS } from '../offers/offerIcons';

// "Drevo Live" studio (LIVE-STUDIO, owner 2026-11-29): the owner's mockup
// (docs/mockups/live-presenter-redesign) built for real, as an OPTIONAL stage style.
// Adjust > Look > Stage style picks it; Classic stays the default and is untouched.
// It owns NO maths: every figure, deposit, tenure, rebate and budget row comes from
// LivePresenter (props), so it can never quote a number the classic screen would not.
// Desktop = one 1080x718 board (audience screen | controller | footer) scaled to the
// window. Phone = the controller, and a portrait 390x844 stage the seller flips to.

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-MY');
const pct = (down, net) => (net > 0 ? Math.round((down / net) * 100) : 0);

const I = {
  sun: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  moon: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8.5 8.5 0 119.5 4 6.7 6.7 0 0020 14.5z" /></svg>,
  pen: <svg className="ls-pen" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>,
  wallet: (s = 32) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round"><path d="M4 8h14a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2V8z" /><path d="M4 8l9-4 2 4" /><circle cx="16.5" cy="14" r="1.1" fill="#fff" /></svg>,
  shield: (s = 26) => <svg width={s} height={s * 1.2} viewBox="0 0 24 28" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinejoin="round"><path d="M12 2l9 3v8c0 6-5 10-9 12-4-2-9-6-9-12V5z" /><path d="M8 13l3 3 5-6" /></svg>,
  gear: (s = 26) => <svg width={s} height={s * 1.2} viewBox="0 0 24 28" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="6" r="3.3" /><path d="M7 20v-6a2 2 0 012-2h6a2 2 0 012 2v6M3 22h18M10 19h9" /></svg>,
  fuel: (s = 26) => <svg width={s} height={s * 1.2} viewBox="0 0 24 28" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinejoin="round"><rect x="3" y="3" width="12" height="21" rx="2" /><path d="M6 8h6M15 10h3a2 2 0 012 2v8a1.5 1.5 0 003 0V9l-3-3" /></svg>,
  eye: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" fill="#fff" /></svg>,
  conn: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#6ee08b" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="2" fill="#6ee08b" /><path d="M8 8a6 6 0 000 8M16 8a6 6 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14" /></svg>,
  layout: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 10v10" /></svg>,
  cog: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><circle cx="12" cy="12" r="3.2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" /></svg>,
  x: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>,
  sliders: (c = '#fff') => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><path d="M3 6h9M16 6h5M3 12h3M10 12h11M3 18h11M18 18h3" /><circle cx="14" cy="6" r="2" /><circle cx="8" cy="12" r="2" /><circle cx="16" cy="18" r="2" /></svg>,
  card: (c = '#a9afbd') => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h3" /></svg>,
  layers: (c = '#a9afbd') => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round"><path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" /></svg>,
  phone: (c = 'currentColor') => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.9" strokeLinejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M10 18.5h4" /></svg>,
  chevL: <svg width="14" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M15 5l-7 7 7 7" /></svg>,
  chev: <svg width="14" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M9 5l7 7-7 7" /></svg>,
  tag: <svg width="20" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinejoin="round"><path d="M3 12V4h8l10 10-8 8L3 12z" /><circle cx="7.5" cy="8.5" r="1.3" fill="#fff" /></svg>,
  play: <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff"><path d="M6 3l15 9-15 9z" /></svg>,
  photo: <svg width="18" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.7" fill="#fff" /><path d="M3 17l6-5 4 3 3-2 5 4" /></svg>,
  gift: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round"><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v9h14v-9M12 8v13M12 8c-2-5-6-4-5-1.5C7.5 8 12 8 12 8zM12 8c2-5 6-4 5-1.5C16.5 8 12 8 12 8z" /></svg>,
  bolt: <svg width="11" height="14" viewBox="0 0 24 24" fill="#c3c8d4"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>,
  screen: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8"><rect x="3" y="4" width="18" height="14" rx="2" /><path d="M8 21h8" /></svg>,
  calc: <svg width="26" height="28" viewBox="0 0 24 24" fill="none" stroke="#9db4e6" strokeWidth="1.6"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M8 18h8" /></svg>,
  list: <svg width="24" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 8l1.2 1.2L11 7.5M8 13l1.2 1.2L11 12.5M13 9h3M13 14h3" /></svg>,
  box: <svg width="30" height="30" viewBox="0 0 24 24"><rect x="3" y="10" width="18" height="11" rx="1" fill="#f2a62c" /><rect x="2" y="7" width="20" height="4" rx="1" fill="#ffbf47" /><rect x="10.5" y="7" width="3" height="14" fill="#e0540f" /><path d="M12 7c-3-5-7-3-5 0M12 7c3-5 7-3 5 0" fill="none" stroke="#e0540f" strokeWidth="1.6" /></svg>,
  monitor: <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="1.5" /><path d="M8 21h8M12 17v4" /></svg>,
  mobile: <svg width="20" height="26" viewBox="0 0 24 30" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"><rect x="4" y="2" width="16" height="26" rx="3" /><circle cx="12" cy="23.5" r=".9" fill="#fff" /></svg>,
  flash: <svg width="20" height="26" viewBox="0 0 24 28" fill="#fff"><path d="M14 1L3 16h7l-2 11 13-17h-8z" /></svg>,
};

// Two short lines for the feature strip ("Emergency" / "braking").
const twoLines = (txt) => {
  const s = String(txt || '').trim();
  if (!s) return null;
  if (/emergency braking/i.test(s)) return ['Emergency', 'braking'];
  if (/hill start/i.test(s)) return ['Hill start', 'assist'];
  if (/isofix/i.test(s)) return ['ISOFIX', 'rear seats'];
  const w = s.split(/\s+/);
  return w.length === 1 ? [w[0], ''] : [w.slice(0, Math.ceil(w.length / 2)).join(' '), w.slice(Math.ceil(w.length / 2)).join(' ')];
};

// A long model name shrinks to fit its line instead of running into the car.
const titleSize = (name, base, room) => Math.max(26, Math.min(base, room / (Math.max(3, name.length) * 0.62 * 1.3)));

// The car's spot on each board (board pixels): centred over the floor shadow, standing on it.
// Phone: the stage is wider than 390 on a wide screen, so the car area follows it (it was fixed at 370
// and the car sat left of centre). The variants + colours block takes its height off the bottom.
// A figure the seller can tap and retype in place: shows the live number, a pencil says "adjustable".
function EditNum({ value, placeholder, onChange, onBlur, onFocus, label, unit = 'RM' }) {
  const shown = value === '' || value == null ? '' : fmt(Number(value));
  const ph = placeholder == null ? '0' : String(placeholder);
  return (
    <label className={`ls-ed${shown ? ' typed' : ''}`}>
      <em>{unit}</em>
      <input type="text" inputMode="numeric" aria-label={label} value={shown} placeholder={ph}
        style={{ width: `${Math.max(2, (shown || ph).length) * 0.62 + 0.3}em` }} onFocus={onFocus} onBlur={onBlur}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
      {I.pen}
    </label>
  );
}
// LIVE-GIFTS: the free-gift row sits just above the variants + colours block; the car gives it the room.
const GIFT_H = 66;
const phoneGiftBottom = (optH) => (optH ? 256 + optH + 20 : 256); // from the foot of the 844 stage
const deskGiftTop = () => 297;
const phoneCarArea = (pw, optH, gifts, top = 168) => ({ x: 15, y: top, w: pw - 30, h: gifts
  ? Math.max(100, 844 - phoneGiftBottom(optH) - GIFT_H - top - 4)
  : Math.max(130, 466 - (optH ? optH + 6 : 0) - 205) });
// titleW = the model name's drawn width: a long name (E.MAS 7 PHEV) pushes the car right so it never
// sits on the name (owner, 2026-12-08), never past x 285. The name only MOVES the car, never sizes it:
// every car is sized on DESK_CAR_W (CAR-SIZE 2, owner 2026-12-08: an "S70" drawn on 500px next to an
// "S70 RS" on 396px looked 70% bigger, just for its shorter name).
const DESK_CAR_X_MAX = 285;
const DESK_CAR_W = 736 - DESK_CAR_X_MAX;
const deskCarArea = (optH, titleW = 0, gifts = false) => {
  const x = Math.round(Math.min(DESK_CAR_X_MAX, Math.max(236, 37 + titleW + 18)));
  const h = Math.max(190, 292 - Math.max(0, (optH || 0) - 60));
  return { x, y: 30, w: 736 - x, h: gifts ? Math.max(170, Math.min(h, deskGiftTop(optH) - 32)) : h };
};
// Desktop model name (owner, 2026-12-08: "E.MAS 7 PHEV overlaps the car by half"): it has to fit left of
// the car, so a long name breaks onto two lines (twoLines) when that keeps it bigger than one line would.
// Returns the lines, the font size and the drawn width (estimate, same 0.62em x 1.3 stretch as titleSize).
const DESK_NAME_ROOM = DESK_CAR_X_MAX - 37 - 18; // the name ends where the car may start (230)
function deskTitle(name) {
  const em = 0.62 * 1.3;
  const one = Math.min(62, DESK_NAME_ROOM / (Math.max(3, name.length) * em));
  const two = /\s/.test(name.trim()) ? twoLines(name) : null;
  const twoLen = two ? Math.max(two[0].length, two[1].length) : 0;
  const twoSize = two ? Math.min(38, DESK_NAME_ROOM / (Math.max(3, twoLen) * em)) : 0;
  if (one >= 40 || twoSize <= one) {
    const size = Math.max(26, one);
    return { lines: [name], size, w: name.length * em * size };
  }
  return { lines: two, size: twoSize, w: twoLen * em * twoSize };
}
const CAR_AREA = { desk: { x: 236, y: 30, w: 500, h: 292 }, phone: { x: 15, y: 245, w: 370, h: 222 } };

// A cut-out's file has uneven empty margins, so drawn whole the car sat left of centre (owner,
// 2026-11-29). Like the Premium page's StageCar, read where the car really is (seeThroughBox),
// then crop to that outline and fit it into CAR_AREA: centred, bottom on the floor. A photo with
// a background, or one whose outline cannot be read, keeps the plain picture (`fallback`).
function HeroCar({ src, desk, alt, fallback, area }) {
  const [box, setBox] = useState(undefined);
  useEffect(() => {
    let off = false;
    setBox(undefined);
    seeThroughBox(src).then((b) => { if (!off) setBox(b || null); }, () => { if (!off) setBox(null); });
    return () => { off = true; };
  }, [src]);
  if (box === undefined) return null;
  if (!box) return fallback;
  const a = area || (desk ? CAR_AREA.desk : CAR_AREA.phone);
  const ar = (box.w * box.ar) / box.h;
  // CAR-SIZE (2026-12-08): same AREA, not same width (src/utils/carSize.js), so a long low car is not small.
  // On desktop the size comes from one fixed width, not this car's area (CAR-SIZE 2).
  const base = desk ? Math.min(a.w, DESK_CAR_W) : a.w;
  const w = Math.min(base * carSizeK(ar), a.h * ar);
  const h = w / ar;
  return (
    <span className="ls-carcrop" style={{ left: a.x + (a.w - w) / 2, top: a.y + a.h - h, width: w, height: h }}>
      <img src={src + (src.includes('?') ? '&' : '?') + 'a=1'} alt={alt} crossOrigin="anonymous" decoding="async"
        style={{ width: `${100 / box.w}%`, height: `${100 / box.h}%`, left: `${(-box.x / box.w) * 100}%`, top: `${(-box.y / box.h) * 100}%` }} />
    </span>
  );
}

export default function LiveStudio(p) {
  const s = STUDIO_COPY[p.lang] || STUDIO_COPY.en;
  // ONE flow, the Classic presenter's (owner, 2026-11-29: "make the flow just like our previous
  // live presentation, but keep the look"). The screen is p.mode (Car | Budget | Docs, the same
  // switch as Classic's top bar); a scene (specs, comparison, promotion) sits over the car with
  // its own close button; Back / Next / the car list sit in the bottom bar. On a phone the
  // controls are a panel that slides up UNDER the stage (the stage shrinks above it, so every
  // tap shows its result at once), never a separate screen.
  const [scene, setScene] = useState(null); // null | 'specs' | 'compare' | 'promo'
  const [sheet, setSheet] = useState(false); // phone: the controls panel
  const [fold, setFold] = useState(null); // MOCK: the one open section in the controls
  const [rebOpen, setRebOpen] = useState(false);
  const wrapRef = useRef(null);
  const titleRef = useRef(null);
  const badgeRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [optH, setOptH] = useState(0); // phone: height of the variants + colours block under the car
  const optRef = useRef(null);
  const [pw, setPw] = useState(390); // phone stage width in stage units: wider than 390 when the screen is
  const [titleW, setTitleW] = useState(0);
  const [badgeW, setBadgeW] = useState(0);
  const desk = p.desk;
  const isB = p.mode === 'budget';
  const isDocs = p.mode === 'docs';

  // The board is drawn at a fixed size and scaled to the window, like the mockup.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const fit = () => {
      const w = el.clientWidth; const h = el.clientHeight;
      if (desk) { setScale(Math.min(w / 1080, h / 718)); return; }
      // Phone: the height sets the size; the stage then grows SIDEWAYS to fill the width (owner, 2026-12-07: empty strips each side).
      const sc = Math.min(w / 390, h / 844);
      setScale(sc);
      setPw(Math.round(Math.min(560, w / sc)));
    };
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    window.addEventListener('resize', fit);
    return () => { ro?.disconnect(); window.removeEventListener('resize', fit); };
  }, [desk, sheet]);

  useLayoutEffect(() => {
    const el = optRef.current;
    if (!el) { setOptH(0); return undefined; }
    const m = () => setOptH(el.offsetHeight);
    m();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(m) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  });

  const setScreen = (m) => { setScene(null); p.setMode(m); };
  // A scene is shown over the car; on a phone the panel closes so the stage is full size.
  const toggleScene = (k) => {
    if (k === 'docs') { setScreen(isDocs ? 'cars' : 'docs'); } else { if (!isB && !isDocs && scene === k) setScene(null); else { p.setMode('cars'); setScene(k); } }
    if (!desk) setSheet(false);
  };
  const step = (d) => { setScene(null); if (p.mode !== 'cars') p.setMode('cars'); (d > 0 ? p.onNext : p.onPrev)?.(); };

  const info = p.carInfo || null;
  const c = { ...p.car, fuel_type: p.car.fuel_type || info?.fuel_type, body_type: p.car.body_type || info?.body_type };
  const vspecs = p.variant?.specs || info?.specs || {};
  const safety = Array.isArray(vspecs.safety) ? vspecs.safety.find((x) => typeof x === 'string' && x.trim()) : null;
  // Specifications: a new-car card reads the brand's spec sheet (the car page's rows);
  // any other car shows what its listing holds. Only filled rows, never a guess.
  const specRows = [
    ...(info ? newCarSpecRows({ ...info, ...(p.variant || {}), specs: vspecs }) : [
      [s.specRows.year, c.year], [s.specRows.condition, c.condition === 'new' ? s.newCar : c.condition === 'recon' ? s.reconCar : s.usedCar],
      [s.specRows.mileage, c.mileage && c.condition !== 'new' ? `${fmt(c.mileage)} km` : null], [s.specRows.gearbox, c.transmission],
      [s.specRows.fuel, c.fuel_type], [s.specRows.body, c.body_type], [s.specRows.colour, c.colour || c.color],
    ].filter(([, v]) => v)),
    ...(p.extras?.items?.length ? [[s.specRows.adds, p.extras.items.join(', ')]] : []),
  ].slice(0, 9);
  const brandLine = [c.year, c.brand].filter(Boolean).join(' ').toUpperCase();
  const model = String(c.model || carLabel(c)).toUpperCase();
  const variantLine = String(c.variant || '').toUpperCase();
  const cond = c.condition === 'new' ? s.newCar : c.condition === 'recon' ? s.reconCar : s.usedCar;
  const img = p.images[p.imgIdx] || p.images[0] || null;
  const cut = img && isSeeThroughPhoto(img);
  const heroSrc = img ? cdnImg(img, 960, 75) : null;
  const thumb = img ? cdnImg(img, 320, 70) : null;
  const tenures = p.tenuresDesc; // longest first, like the stage tiles
  const depLabel = p.picked.down > 0 ? `${pct(p.picked.down, p.net)}%` : s.none;
  const features = [
    safety ? ['shield', twoLines(safety)] : null,
    c.transmission ? ['gear', String(c.transmission).includes(' ') ? twoLines(c.transmission) : [c.transmission, s.gearbox]] : null,
    c.fuel_type ? ['fuel', [c.fuel_type, /electric/i.test(c.fuel_type) ? s.drive : s.engine]] : (c.mileage && c.condition !== 'new' ? ['fuel', [`${fmt(c.mileage)} km`, s.specRows.mileage]] : null),
  ].filter(Boolean);

  // The rebate is THE sale (owner, 2026-11-29): a bright sticker beside the model name.
  // Measured so it sits right after the (stretched) title, or under it when the name is long.
  const dTitle = desk ? deskTitle(model) : null;
  const tSize = desk ? dTitle.size : titleSize(model, 56, 330);
  // Two lines push the variant line, its red underline and the rebate sticker down by the extra height.
  const tDrop = dTitle && dTitle.lines.length > 1 ? Math.max(0, Math.round(100 + 2 * tSize + 12 - 175)) : 0;
  const showReb = p.rebate > 0 && !p.ansMsg;
  useLayoutEffect(() => {
    setTitleW(titleRef.current ? titleRef.current.offsetWidth : 0);
    setBadgeW(badgeRef.current ? badgeRef.current.offsetWidth : 0);
  }, [model, tSize, isB, showReb, p.rebate, p.lang, desk, sheet]);
  const T = desk ? { x: 37, y: 66, max: 735, under: 180 } : { x: 20, y: 50, max: 376, under: 158 };
  const besideX = T.x + titleW * 1.3 + tSize * 0.16 + 16;
  const fitsBeside = besideX + badgeW <= T.max;
  // Desktop: always in the empty space under the name, left of the car (owner, 2026-11-29).
  const badgeStyle = desk ? { left: T.x, top: 198 + tDrop } : { left: T.x, top: 170 };
  const rebBadge = showReb && (
    <div key={p.rebate} ref={badgeRef} className="ls-rbadge" style={badgeStyle}>
      <small>{s.rebateWord}</small><b><s>RM</s>{fmt(p.rebate)}</b>
    </div>
  );
  const title = (
    <div className="ls-hrv" style={{ fontSize: tSize }}><span ref={titleRef} className={dTitle && dTitle.lines.length > 1 ? 'ls-hrv2' : undefined}>
      {dTitle && dTitle.lines.length > 1 ? dTitle.lines.map((l) => <span key={l}>{l}</span>) : model}
    </span></div>
  );

  // ---------- audience: the parts both layouts share ----------
  const big = p.ansMsg ? <span className="ls-msg">{p.ansMsg}</span> : (
    <><span className="rm">RM</span><span className="n">{p.big}</span><small>{s.perMonth}</small></>
  );
  // A new-car model card's variants, as chips right beside the monthly: a viewer asks "and the
  // next one up?", the seller taps, and the number rolls (owner, 2026-11-29). The picked one glows.
  const varNames = p.variants.length > 1 ? shortVariantNames(p.variants.map((v) => v.variant)) : [];
  const varChips = varNames.length > 0 && !p.ansMsg && (
    <div className="ls-vars" role="group" aria-label={s.variantH} style={{ '--vcols': Math.min(3, p.variants.length) }}>
      {p.variants.map((v, i) => (
        <button key={v.model_id} type="button" className={`ls-vc${v.model_id === p.variant?.model_id ? ' on' : ''}`} aria-pressed={v.model_id === p.variant?.model_id}
          onClick={() => p.pickVariant(v.model_id)}>{varNames[i] || v.variant}</button>
      ))}
    </div>
  );
  // COLOUR-1: the colour dots beside the variant chips; the picked colour's extra shows as a chip.
  const colourDots = (p.colours && !p.ansMsg) ? (
    <div className="ls-cols" role="radiogroup" aria-label={s.colourH}>
      {p.colours.list.map((r) => (
        <button key={r.colour} type="button" role="radio" aria-checked={r.colour === p.colours.picked} title={r.colour}
          aria-label={`${r.colour}${r.extra > 0 ? `, + RM ${fmt(r.extra)}` : ''}`}
          className={`ls-cd${r.colour === p.colours.picked ? ' on' : ''}`} style={{ background: r.swatch }} onClick={() => p.colours.pick(r.colour)} />
      ))}
      {/* The name sits in a slot of its own, always there, so the dots never move when a colour is
          picked or its name is long (owner, 2026-12-08). */}
      <span className="ls-cx">{p.colours.picked && <><b>{p.colours.picked}</b>{p.colours.plus > 0 ? <em>{p.colours.plusText}</em> : null}</>}</span>
    </div>
  ) : null;
  const tiles = !p.ansMsg && tenures.map((y) => (
    <button key={y} type="button" className={`ls-tile${y === p.pickYears ? ' hot' : ''}`} onClick={() => p.onYears(y)}>
      <span className="y">{s.yearsUp(y)}</span>
      <span className="p"><s>RM</s>{fmt(p.monthlyFor(p.picked.down, y))}</span>
    </button>
  ));
  const featureEls = features.map(([ic, lines], i) => (
    <span key={i} className="ls-ft">{I[ic](desk ? 26 : 20)}<span>{lines[0]}<br />{lines[1]}</span></span>
  ));
  const heroImg = img ? (
    <img key={img} className={`ls-hero${cut ? '' : ' ls-photo'}`} src={heroSrc} alt={carLabel(c)} decoding="async" onError={imgFallback(img)} />
  ) : null;
  const tagW = variantLine ? String(variantLine).length * 14 * (0.62 + 0.42) : 0;
  const hasGifts = !!p.gifts?.length;
  const carArea = desk ? deskCarArea(optH, Math.max(dTitle?.w || 0, tagW), hasGifts) : phoneCarArea(pw, optH, hasGifts, showReb ? 248 : 168);
  const giftRow = hasGifts && (
    <GiftRow look="studio" keys={p.gifts} lang={p.lang} t={p.t}
      style={desk ? { top: deskGiftTop(optH), left: optH ? 262 : 330, right: 23 } : { bottom: phoneGiftBottom(optH), left: 6, width: pw - 12 }} />
  );
  const hero = img && cut ? <HeroCar key={img} src={img} desk={desk} alt={carLabel(c)} fallback={heroImg} area={carArea} /> : heroImg;
  // Desktop: the floor shadow follows the car when a long name moved it right (was 250..720).
  const floorStyle = desk && carArea.x > 236 ? { left: carArea.x + 14, width: carArea.w - 30 } : undefined;
  const contactPill = p.showContact && p.contact ? (
    <div className="ls-contact"><small>{p.t.contactMe}</small>{p.contact.name && <b>{p.contact.name}</b>}{p.contact.phone && <span>{p.contact.phone}</span>}</div>
  ) : null;
  const ctaLine = <div className="ls-book">{p.cta}{p.bio && <small>{p.bioLine}</small>}</div>;

  // Scenes over the stage: specs, promotion, payment comparison, loan documents.
  // Every one has a close button (owner, 2026-11-29: "there's no clear way to close it").
  const ovKind = isDocs ? 'docs' : (!isB && scene) || null;
  const overlay = (() => {
    if (!ovKind) return null;
    let body;
    if (ovKind === 'specs') {
      body = (<>
        <small>{s.specsH}</small><h2>{carLabel(c)}</h2>
        {specRows.map(([k, v]) => <div className="row" key={k}><span>{k}</span><span>{v}</span></div>)}
      </>);
    } else if (ovKind === 'promo') {
      const gifts = [
        p.rebate > 0 ? [`RM ${fmt(p.rebate)}`, s.rebateGift] : null,
        p.gifts?.length ? [GIFTS.filter((g) => p.gifts.includes(g.key)).map((g) => liveGiftLabel(g, p.lang)).join(', '), s.offerGift] : null,
        p.offer ? [p.offer, s.offerGift] : null,
      ].filter(Boolean);
      body = (<>
        <small>{s.promoH}</small><h2>{s.promoTitle}</h2>
        {gifts.length ? <div className="gift">{gifts.map(([a, b]) => <div className="g" key={a}><b>{a}</b><span>{b}</span></div>)}</div>
          : <p className="note">{s.promoEmpty}</p>}
      </>);
    } else if (ovKind === 'compare') {
      const deps = p.depRows;
      body = (<>
        <small>{s.compareH}</small><h2>{s.compareTitle}</h2>
        <table><thead><tr><th />{deps.map((d) => <th key={d.key}>{s.depCol(d.key)}</th>)}</tr></thead>
          <tbody>{[...tenures].reverse().map((y) => (
            <tr key={y}><th>{s.yearsUp(y)}</th>{deps.map((d) => (
              <td key={d.key} className={y === p.pickYears && d.key === p.picked.key ? 'sel' : ''}>RM {fmt(p.monthlyFor(d.down, y))}</td>
            ))}</tr>
          ))}</tbody></table>
        <p className="note">{s.compareNote}</p>
      </>);
    } else {
      body = (<>
        <small>{s.docsH}</small><h2>{p.t.docsTitle}</h2>
        <div className="ls-dk">
          <button type="button" aria-pressed={p.docsKind === 'employee'} onClick={() => p.setDocsKind('employee')}>{p.t.docsEmployee}</button>
          <button type="button" aria-pressed={p.docsKind === 'self'} onClick={() => p.setDocsKind('self')}>{p.t.docsSelf}</button>
        </div>
        <p className="ls-priv">{p.t.docsPrivacy}</p>
        <ol>{p.t.docsList[p.docsKind].map((d, i) => <li key={d}><i>{i + 1}</i>{d}</li>)}</ol>
        <p className="note">{p.t.docsAnyCar} {p.t.docsNote}</p>
      </>);
    }
    const close = () => (isDocs ? setScreen('cars') : setScene(null));
    return (
      <div className="ls-ov" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <button type="button" className="ls-ovx" onClick={close} aria-label={s.close}>{I.x}</button>
        {body}
      </div>
    );
  })();

  // ---------- budget on the audience screen ----------
  const B = p.budget;
  // Tapping a budget row opens that car on the showcase, priced the way the row was.
  const openRow = (m) => { B.open(m); setScene(null); setSheet(false); };
  const subOf = (m) => {
    const dsr = B.payMode ? dsrOf(m.monthly, B.commit, B.amount) : null;
    if (m.status === 'fit') return dsr != null ? s.ofPay(Math.round(dsr * 100)) : s.fits;
    if (m.status === 'near') return m.fitYears ? s.fitAt(m.fitYears) : m.topUp > 0 ? s.topUp(fmt(m.topUp)) : s.almost;
    return dsr != null ? s.ofPay(Math.round(dsr * 100)) : s.over;
  };
  const rowImg = (m) => { const u = Array.isArray(m.car.images) ? m.car.images.find(Boolean) : null; return u ? <img src={cdnImg(u, 320, 70)} alt="" onError={imgFallback(u)} /> : null; };
  // Take-home mode: each row says how much of the pay it takes and which band that is
  // (the same 35% / 60% bands as the column heads), as a pill the camera can read.
  const dsrPill = (m) => {
    if (!B.payMode) return null;
    const d = dsrOf(m.monthly, B.commit, B.amount);
    const band = d <= SALARY_SHARE ? 'fit' : d <= DSR_TIGHT ? 'near' : 'over';
    return <span className={`ls-dsr st-${band}`}>{s.ofPay(Math.round(d * 100))} · {band === 'fit' ? s.fitsHead(true) : band === 'near' ? s.almost : s.heavy}</span>;
  };
  const bRow = (m) => (
    <button type="button" key={`${m.car.id}-${m.car._variantId || ''}`} className={`ls-brow${m.status === 'over' ? ' dim' : ''}`} onClick={() => openRow(m)}>
      <span className="lg">{rowImg(m)}</span>
      <span className="nm"><b><span className="bn">#{m.n}</span>{carLabel(m.car)}</b><span>RM {fmt(m.price)} · {s.years(m.years).toLowerCase()}</span>{B.payMode && dsrPill(m)}{m.status === 'near' && <span className="fx">{subOf(m)}</span>}</span>
      <span className="mo"><b>RM {fmt(m.monthly)}</b>{!B.payMode && <span>{subOf(m)}</span>}</span>
    </button>
  );
  const budgetScreen = () => {
    const pay = B.kind === 'pay';
    const fit = B.groups.fit; const rest = B.groups.side;
    const nN = B.groups.near.length; const nO = B.groups.over.length;
    const sett = `${B.down > 0 ? p.t.depositAmt(`RM ${fmt(B.down)}`) : p.t.noDeposit} · ${s.years(B.years)} · ${B.rateText}`;
    const amountIn = (
      <input className="ls-ain" type="text" inputMode="numeric" placeholder="0" aria-label={pay ? s.takeHomeMonth : s.monthlyBudgetBtn}
        value={B.amountText ? fmt(B.amountText) : ''} style={{ width: `${Math.max(1.6, fmt(B.amountText || 0).length * 0.56 + 0.3)}em` }}
        onChange={(e) => B.setAmount(e.target.value)} />
    );
    const kindSw = (
      <div className="ls-bkind">
        <button type="button" className={!pay ? 'on' : ''} onClick={() => B.setKind('monthly')}>{s.monthlyBudgetBtn}</button>
        <button type="button" className={pay ? 'on' : ''} onClick={() => B.setKind('pay')}>{s.takeHomeBtn}</button>
      </div>
    );
    const commitIn = pay && (
      <label className="ls-bcom"><span>{p.t.commitShort}</span><b>RM</b>
        <input type="text" inputMode="numeric" placeholder="0" value={B.commitText} onChange={(e) => B.setCommit(e.target.value)} />
      </label>
    );
    const header = (
      <>
        {kindSw}
        <label className="ls-bbig"><span className="rm">RM</span> {amountIn}<small>{s.perMonth}</small></label>
        {commitIn}
      </>
    );
    if (!B.on) return (<>{header}<div className="ls-bempty">{pay && B.viewerMode ? s.typeWho(B.viewer) : s.budgetEmpty}</div></>);
    if (B.viewerMode) {
      const { best, next, ladder } = B.reveal || { best: null, next: null, ladder: [] };
      return (<>
        {header}
        <div className="ls-vh">{s.viewerHead(B.viewer, fmt(B.amount))}</div>
        <div className="ls-rv">
          <div className="ls-rvl">
            <div className="ls-eh">{s.bestFitH}</div>
            {best ? (
              <button type="button" className="ls-best" onClick={() => openRow(best)}>
                <span className="lg">{rowImg(best)}</span>
                <span className="t"><span className="bn">#{best.n}</span>{carLabel(best.car)}<br /><small>RM {fmt(best.price)} · {s.years(best.years).toLowerCase()}</small></span>
                <b className="m">RM {fmt(best.monthly)}<small> {s.perMonth} · {s.ofPay(Math.round(dsrOf(best.monthly, B.commit, B.amount) * 100))}</small></b>
              </button>
            ) : <div className="ls-best none">{s.nothingComfy}</div>}
            <div className="ls-eh">{s.almostH}</div>
            {next ? bRow(next) : <div className="ls-mute">{s.noTight}</div>}
          </div>
          {desk && (
            <div className="ls-rvr">
              <div className="ls-eh">{s.ladderH}</div>
              {ladder.slice(0, 9).map((m) => (
                <div key={`${m.car.id}-${m.car._variantId || ''}`} className={`ls-lad${m.best ? ' on' : ''}`}>
                  <i className={`st-${m.status}`} /><span className="bn">#{m.n}</span><span className="nm">{carLabel(m.car)}</span><span>RM {fmt(m.monthly)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="ls-bnote">{B.note} {p.t.dsrRule(Math.round(SALARY_SHARE * 100))}</div>
      </>);
    }
    return (<>
      {header}
      <div className="ls-bsub">{pay ? (() => { const [a, b, c2] = s.comfortUpTo(fmt(B.max), B.commit ? fmt(B.commit) : ''); return <>{a}<b>{b}</b>{c2}</>; })() : s.carsUpTo(fmt(B.amount))}</div>
      <div className="ls-bset" onClick={desk ? undefined : () => setSheet(true)}>{sett}<br /><b>{s.counts(fit.length, nN, nO)}</b></div>
      <div className="ls-bcols">
        <div>
          <div className="ls-bh"><i className="st-fit" />{s.fitsHead(pay)} <em>{fit.length}</em></div>
          {fit.map(bRow)}
          {!fit.length && <div className="ls-mute">{pay && B.max === 0 ? s.noRoom : s.nothingFits}</div>}
        </div>
        <div>
          <div className="ls-bh"><i className="st-near" />{s.almost} <em>{nN}</em><i className="st-over" />{s.heavy} <em>{nO}</em></div>
          {rest.map(bRow)}
        </div>
      </div>
      <div className="ls-bnote">{B.note}{pay ? ` ${p.t.dsrRule(Math.round(SALARY_SHARE * 100))}` : ''}</div>
    </>);
  };

  // ---------- controls: the same list on the desktop panel and the phone's slide-up panel ----------
  const rebVal = p.rebateText;
  const rebOn = rebOpen || Number(rebVal) > 0;
  // The seller's own deposit, typed (desktop: the fifth chip; phone: its own row).
  const depInput = (
    <label className={`ls-in ls-in-sm ls-in-dep${p.picked.key === 'c' ? ' on' : ''}`}>
      <span>RM</span>
      <input type="text" inputMode="numeric" placeholder={s.typeDeposit} aria-label={s.typeDeposit} value={p.customDown}
        onChange={(e) => p.onTypeDeposit(e.target.value)} onBlur={p.onCloseDeposit} />
    </label>
  );
  const sceneOn = (k) => (k === 'docs' ? isDocs : !isB && !isDocs && scene === k);
  // MOCK: what changes every viewer stays open; set-once figures are four coloured boxes showing their value.
  const figBox = (key, label, value, note) => (
    <button type="button" className={`mx-box k-${key}${fold === key ? ' open' : ''}`} aria-expanded={fold === key} onClick={() => setFold((v) => (v === key ? null : key))}>
      <span>{label}{note && <small>{note}</small>}</span><b>{value}</b>
    </button>
  );
  const ncdNow = p.fin?.ncd?.tiers.find(([v]) => Number(p.fin.ncd.value) === v)?.[1];
  const rateNow = p.fin?.rate ? `${p.fin.rate.text || p.fin.rate.placeholder}%` : '';
  const insNow = p.fin?.ins ? `RM ${fmt(Number(String(p.fin.ins.text || p.fin.ins.placeholder || 0).replace(/[^0-9.]/g, '')))}` : '';
  const showFin = p.financeable && !p.ansMsg;
  const controlTab = (
    <div className="ls-sec mx">
      <div className="mx-car">
        {p.canNext && desk && <button type="button" className="mx-nav" aria-label={`#${p.prevN}`} onClick={() => step(-1)}>{I.chevL}<small>#{p.prevN}</small></button>}
        <div className="ls-veh">
          <button type="button" className="ls-veh-main" onClick={() => (p.variants.length > 1 ? p.nextVariant() : p.onList?.())}>
            <span className="im">{thumb && <img src={thumb} alt="" />}</span>
            <span className="tx"><b>#{p.n} {[c.brand, c.model].filter(Boolean).join(' ')}</b><span>{[c.variant, cond].filter(Boolean).join(' • ')}</span></span>
          </button>
          {p.onList && <button type="button" className="ls-veh-go" aria-label={p.t.jumpTitle} onClick={p.onList}>{I.chev}</button>}
        </div>
        {p.canNext && desk && <button type="button" className="mx-nav red" aria-label={`#${p.nextN}`} onClick={() => step(1)}>{I.chev}<small>#{p.nextN}</small></button>}
      </div>
      {p.onLead && (
        <button type="button" className="ls-btn out" onClick={p.onLead}>
          <span>{p.leadLabel}{p.leadCount > 0 ? ` (${p.leadCount})` : ''}</span>
        </button>
      )}
      {!p.ansMsg && (<>
        <div className="ls-h">{s.loanTenure}</div>
        <div className="ls-g" style={{ gridTemplateColumns: `repeat(${tenures.length}, 1fr)` }}>
          {[...tenures].reverse().map((y) => (
            <button key={y} type="button" className={`ls-box${y === p.pickYears ? ' on' : ''}`} onClick={() => p.onYears(y)}>
              <span>{s.years(y)}</span><b><small>RM</small> {fmt(p.monthlyFor(p.picked.down, y))}</b>
            </button>
          ))}
        </div>
      </>)}
      {p.financeable && (<>
        <div className="ls-h">{s.deposit}</div>
        <div className="mx-dep">
          {p.depRows.map((d) => (
            <button key={d.key} type="button" className={`ls-chip${d.key === p.picked.key ? ' on' : ''}`} onClick={() => p.onDeposit(d.key)}>{d.key ? `${d.key}%` : '0%'}</button>
          ))}
          <label className={`ls-in ls-in-sm${p.picked.key === 'c' ? ' on' : ''}`}>
            <span>RM</span>
            <input type="text" inputMode="numeric" aria-label={s.typeDeposit} placeholder="Lain" value={p.customDown}
              onChange={(e) => p.onTypeDeposit(e.target.value)} onBlur={p.onCloseDeposit} />
          </label>
        </div>
      </>)}
      {p.colours && !p.ansMsg && (<>
        <div className="ls-h mx-colh">{s.colourH}<em>{p.colours.picked}</em></div>
        <div className="mx-sw">
          {p.colours.list.map((r) => (
            <button key={r.colour} type="button" title={r.colour} aria-label={r.colour} className={r.colour === p.colours.picked ? 'on' : ''} style={{ background: r.swatch }} onClick={() => p.colours.pick(r.colour)} />
          ))}
        </div>
      </>)}
      <div className="mx-boxes">
        {showFin && p.fin?.ins && figBox('ins', 'Insurans', insNow, ncdNow && `NCD ${ncdNow}`)}
        {showFin && p.fin?.rate && figBox('rate', 'Faedah', rateNow, p.fin.rate.basis === 'eir' ? 'EIR' : p.fin.rate.flat)}
        {p.price > 0 && figBox('reb', 'Rebat', Number(rebVal) > 0 ? `RM ${fmt(Number(rebVal))}` : 'Tiada')}
        {p.onGift && figBox('gift', 'Hadiah percuma', p.gifts?.length ? `${p.gifts.length} dipilih` : 'Tiada')}
      </div>
      {fold && (
        <div className={`mx-fb k-${fold}`}>
          {fold === 'rate' && showFin && (<>
      {p.financeable && !p.ansMsg && p.fin?.rate && (<>
        <div className="ls-h">{s.rateH}</div>
        <div className="ls-ratebox">
          <label className="ls-in ls-in-sm ls-in-rate">
            <input type="text" inputMode="decimal" placeholder={p.fin.rate.placeholder} aria-label={s.rateH} value={p.fin.rate.text}
              onChange={(e) => p.fin.rate.onChange(e.target.value)} onBlur={p.fin.rate.onBlur}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
            <span className="pc">%</span>
          </label>
          <div className="ls-sw2" role="group" aria-label={s.rateH}>
            {[['eir', 'EIR'], ['flat', p.fin.rate.flat]].map(([k, l]) => (
              <button key={k} type="button" className={p.fin.rate.basis === k ? 'on' : ''} aria-pressed={p.fin.rate.basis === k} onClick={() => p.fin.rate.setBasis(k)}>{l}</button>
            ))}
          </div>
        </div>
        {p.fin.rate.warn && <div className="ls-warn">{p.fin.rate.warn}</div>}
      </>)}
          </>)}
          {fold === 'ins' && showFin && (<>
      {p.financeable && !p.ansMsg && p.fin?.ins && (<>
        <div className="ls-h">{s.insH}</div>
        <label className={`ls-in ls-in-sm${p.fin.ins.typed ? ' on' : ''}`}>
          <span>RM</span>
          <input type="text" inputMode="numeric" placeholder={p.fin.ins.placeholder} aria-label={s.insH} value={p.fin.ins.text} onChange={(e) => p.fin.ins.onChange(e.target.value)} />
        </label>
        {p.fin.ncd && (
          <div className="ls-ncd" role="group" aria-label="NCD">
            <span>NCD</span>
            {p.fin.ncd.tiers.map(([v, l]) => (
              <button key={v} type="button" className={Number(p.fin.ncd.value) === v ? 'on' : ''} aria-pressed={Number(p.fin.ncd.value) === v} onClick={() => p.fin.ncd.set(v)}>{l}</button>
            ))}
          </div>
        )}
      </>)}
          </>)}
          {fold === 'reb' && (
          <label className="ls-in ls-in-sm">
            <span>RM</span>
            <input type="text" inputMode="numeric" placeholder="0" value={rebVal} aria-label={s.rebatePromo}
              onFocus={p.onRebateFocus} onChange={(e) => p.onRebate(e.target.value)} onBlur={p.onRebateBlur} />
          </label>
          )}
          {fold === 'gift' && (
          <GiftPicker look="studio" icon={I.gift} keys={p.gifts} onToggle={p.onGift} lang={p.lang} t={p.t} other={p.offerText} onOther={p.onOffer} />
          )}
        </div>
      )}
      <div className="mx-foot">
        <div className="ls-qs">
          {[['compare', I.calc], ['specs', I.list], ['promo', I.gift], ['docs', I.photo]].map(([k, ic]) => (
            <button key={k} type="button" className={`ls-q${sceneOn(k) ? ' on' : ''}`} onClick={() => toggleScene(k)}>
              <span className={`t t-${k}`}>{ic}</span><span>{s.sc[k][0]}</span>
            </button>
          ))}
          {p.contact && <button type="button" className={`ls-q${p.showContact ? ' on' : ''}`} aria-pressed={!!p.showContact} onClick={p.toggleContact}><span className="t">{I.mobile}</span><span>{s.showContact}</span></button>}
          {desk && p.canFull && <button type="button" className={`ls-q${p.isFull ? ' on' : ''}`} aria-pressed={!!p.isFull} onClick={p.toggleFull}><span className="t">{I.monitor}</span><span>{s.fullScreen}</span></button>}
        </div>
      </div>
    </div>
  );
  const budgetTab = (() => {
    const pay = B.kind === 'pay';
    const presets = pay ? [2500, 3500, 4000, 6000] : [400, 600, 800, 1000];
    return (
      <div className="ls-sec">
        <div className="ls-g ls-g2">
          <button type="button" className={`ls-box row${!pay ? ' on' : ''}`} onClick={() => B.setKind('monthly')}>{s.monthlyBudgetBtn}</button>
          <button type="button" className={`ls-box row${pay ? ' on' : ''}`} onClick={() => B.setKind('pay')}>{s.takeHomeBtn}</button>
        </div>
        <div className="ls-h">{pay ? s.takeHomeMonth : s.monthlyBudgetBtn}</div>
        <label className="ls-in"><span>RM</span><input type="text" inputMode="numeric" placeholder="0" value={B.amountText} onChange={(e) => B.setAmount(e.target.value)} /></label>
        <div className="ls-g ls-g4">
          {presets.map((v) => <button key={v} type="button" className={`ls-chip sm${B.amount === v ? ' on' : ''}`} onClick={() => B.setAmount(String(v))}>{fmt(v)}</button>)}
        </div>
        {pay && (<>
          <div className="ls-h">{s.commitLbl}</div>
          <label className="ls-in ls-in-sm"><span>RM</span><input type="text" inputMode="numeric" placeholder="0" value={B.commitText} onChange={(e) => B.setCommit(e.target.value)} /></label>
        </>)}
        <div className="ls-h">{s.deposit}</div>
        <div className="ls-g" style={{ gridTemplateColumns: `repeat(${B.downs.length}, 1fr)` }}>
          {B.downs.map((d) => <button key={d} type="button" className={`ls-chip sm${B.depKey === d ? ' on' : ''}`} onClick={() => B.setDep(d)}>{d ? `${d / 1000}k` : s.none}</button>)}
        </div>
        <div className="ls-h">{s.loanYears}</div>
        <div className="ls-g ls-g3">
          {[5, 7, 9].map((y) => <button key={y} type="button" className={`ls-chip sm${B.years === y ? ' on' : ''}`} onClick={() => B.setYears(y)}>{s.years(y)}</button>)}
        </div>
        {pay && (<>
          <div className="ls-g ls-g2" style={{ marginTop: 14 }}>
            <button type="button" className={`ls-box row${!B.viewerMode ? ' on' : ''}`} onClick={() => B.setView('list')}>{s.list}</button>
            <button type="button" className={`ls-box row${B.viewerMode ? ' on' : ''}`} onClick={() => B.setView('reveal')}>{s.viewer}</button>
          </div>
          {B.viewerMode && (
            <div className="ls-who">
              <label className="ls-in ls-in-sm"><input type="text" value={B.viewer} placeholder={s.viewerPh} onChange={(e) => B.setViewer(e.target.value)} onBlur={B.viewerDone} /></label>
              <button type="button" className="ls-btn red sm" onClick={B.nextViewer}><span>{s.nextViewer}</span></button>
            </div>
          )}
        </>)}
      </div>
    );
  })();
  // Car | Budget | Docs: the same three screens as Classic's top bar.
  const [light, setLight] = useState(() => { try { return localStorage.getItem('xd_live_studio_light') === '1'; } catch { return false; } });
  const toggleLight = () => setLight((v) => { const n = !v; try { localStorage.setItem('xd_live_studio_light', n ? '1' : '0'); } catch { /* private mode */ } return n; });
  const seg = (cls) => (
    <div className={cls}>
      {[['cars', s.carTab], ['budget', s.budget], ['docs', s.docsTab]].map(([k, l]) => (
        <button key={k} type="button" className={p.mode === k ? 'on' : ''} onClick={() => setScreen(k)}>{l}</button>
      ))}
    </div>
  );
  const acts = (
    <span className="acts">
      <button type="button" className="ls-th" onClick={toggleLight} aria-label={light ? s.themeDark : s.themeLight} aria-pressed={light}>{light ? I.moon : I.sun}</button>
      <button type="button" onClick={p.onLang} aria-label={p.t.langLabel}>{p.lang === 'ms' ? 'BM' : 'EN'}</button>
      <button type="button" data-adjust-open="" onClick={p.onAdjust} aria-label={p.t.adjust}>{I.cog}</button>
      {p.onExit && <button type="button" className="ls-x" onClick={p.onExit} aria-label={p.t.exit} title={p.t.exit}>{I.x}</button>}
    </span>
  );

  // The car screen's parts, shared by the desktop card and the phone stage.
  const carScreen = (big2) => (<>
    <div className="ls-sub ls-brand"><span className="ls-n">#{p.n}</span>{brandLine}</div>
    {title}
    {rebBadge}
    {variantLine && <div className="ls-sub ls-tagl" style={tDrop ? { top: 175 + tDrop } : undefined}>{variantLine}</div>}
    <div className="ls-uline" style={tDrop ? { top: 206 + tDrop } : undefined} />
    <div className="ls-slash" />
    <div className="ls-lbl">{p.ansMsg ? '' : s.commitment(p.pickYears)}</div>
    <div className="ls-big">{big2}</div>
    {(varChips || colourDots) && <div className="ls-opts" ref={optRef}>{colourDots}{varChips}</div>}
    <div className="ls-tiles">{tiles}</div>
    {giftRow}
  </>);

  const moneyLine = p.working && !p.ansMsg && (
    <div className="ls-line">
      <span>{s.wk.price} <b>{p.working.cells[0][1]}</b></span>
      {p.financeable && <span>{p.t.deposit} {depLabel} <b>RM {fmt(p.picked.down)}</b></span>}
      <span>{s.wk.total} <b>{p.working.cells[3][1]}</b></span>
      <i>i</i>
    </div>
  );

  // ---------- desktop: the 1080x718 board ----------
  if (desk) {
    return (
      <div className={`ls ls-desk keep-alpha${light ? ' ls-light' : ''}${hasGifts ? ' ls-gifts' : ''}`} ref={wrapRef}>
        <style>{CSS}{GIFT_CSS}{MOCK_CSS}</style>
        <div className="ls-board" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
          <div className="ls-card">
            {!isB && (<>
              <div className="ls-spot" /><div className="ls-floor" style={floorStyle} />
              {hero}
            </>)}
            {p.onLook && (
              <button type="button" className="ls-look" onClick={p.onLook} aria-label={`${p.t.lookLabel}: ${p.t.lookClassic}`}>{I.layout}{p.t.lookClassic}</button>
            )}
            {contactPill}
            {isB ? (
              <div className="ls-bscr"><div className="ls-eyb">{s.whatFits}</div>{budgetScreen()}</div>
            ) : (<>
              {carScreen(big)}
              {moneyLine}
              {ctaLine}
              {overlay}
            </>)}
          </div>
          <div className="ls-panel">
            <div className="ls-head"><i className="mk" /><b>{s.title}</b><span className="conn">{I.conn}<em>{s.connected}</em></span>{acts}</div>
            {seg('ls-tabs')}
            <div className="ls-pbody">{isB ? budgetTab : controlTab}</div>
          </div>
          <div className="ls-foot">
            {s.feet.map(([a, b], i) => (
              <React.Fragment key={a}>
                {i > 0 && <i className="v" />}
                <div className="f">{[I.monitor, I.mobile, I.flash][i]}<div><b>{a}</b>{b}</div></div>
              </React.Fragment>
            ))}
            <div className="ls-logo big"><b />DREVO</div>
            <div className="tagl">{s.tagline}</div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- phone: ONE stage, controls slide up under it ----------
  return (
    <div className={`ls ls-phone ls-mctl keep-alpha${light ? ' ls-light' : ''}${hasGifts ? ' ls-gifts' : ''}`}>
      <style>{CSS}{GIFT_CSS}{MOCK_CSS}</style>
      <div className="ls-ptop"><i className="mk" />{seg('ls-seg')}{acts}</div>
      <div className="ls-parea" ref={wrapRef}>
        <div className="ls-pstage" style={{ width: pw, '--pw': `${pw}px`, transform: `translate(-50%, -50%) scale(${scale})` }}>
          {!isB && (<><div className="ls-spot" /><div className="ls-floor" style={floorStyle} />{hero}</>)}
          {contactPill}
          {isB ? (
            <div className="ls-bscr"><div className="ls-eyb">{s.whatFits}</div>{budgetScreen()}</div>
          ) : (<>
            {carScreen(big)}
            {moneyLine}
            {ctaLine}
            {overlay}
          </>)}
        </div>
      </div>
      {sheet && (
        <div className="ls-sheet">
          <div className="ls-shh"><b>{isB ? s.budgetSet : s.control}</b><button type="button" className="ls-shx" onClick={() => setSheet(false)} aria-label={s.close}>{I.x}<span>{s.close}</span></button></div>
          <div className="ls-mbody">{isB ? budgetTab : controlTab}</div>
        </div>
      )}
      <nav className="ls-nav">
        <button type="button" disabled={!p.canNext} onClick={() => step(-1)}>{I.chevL}<span>{p.canNext ? `#${p.prevN}` : s.prevVehicle}</span></button>
        <button type="button" className={sheet ? 'on' : ''} onClick={() => setSheet((v) => !v)}>{I.sliders('currentColor')}<span>{s.control}</span></button>
        {p.onList && <button type="button" onClick={p.onList}>{I.layers('currentColor')}<span>{s.carList}</span></button>}
        <button type="button" className="go" disabled={!p.canNext} onClick={() => step(1)}><span>{p.canNext ? `#${p.nextN}` : ''}</span>{I.chev}</button>
      </nav>
    </div>
  );
}

// MOCKUP ONLY (declutter): positions and the thin money line.
const MOCK_CSS = `
.ls-line { position: absolute; display: flex; align-items: center; justify-content: center; gap: 16px; white-space: nowrap; font-size: 12px; font-weight: 500; color: #9aa1b0; font-variant-numeric: tabular-nums; }
.ls-line b { color: #fff; font-weight: 800; font-size: 13.5px; margin-left: 3px; }
.ls-line i { width: 17px; height: 17px; border-radius: 50%; border: 1px solid #9aa1b0; font-style: normal; font-size: 11px; font-weight: 700; display: grid; place-items: center; }
.ls-pstage .ls-slash, .ls-desk .ls-slash { display: none; }
.ls-pbody:has(.mx), .ls-mbody:has(.mx) { display: flex; flex-direction: column; padding-bottom: 0; }
.ls-sec.mx { flex: 1 0 auto; }
.mx .ls-h { margin: 9px 0 5px; font-size: 12.5px; color: #aab0be; }
.mx-car { display: flex; gap: 5px; margin-top: 10px; }
.mx-car .ls-veh { flex: 1; min-width: 0; height: 54px; }
.mx-car .ls-veh .im { width: 54px; height: 34px; }
.mx-car .ls-veh .ls-veh-main { gap: 8px; padding-left: 8px !important; }
.mx-car .ls-veh .ls-veh-go { padding: 0 6px !important; }
.mx-nav { flex: none; width: 36px; height: 54px; border-radius: 10px; background: #171b24; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 10px; font-weight: 800; }
.mx-nav.red { background: #e11b14; }
.mx-dep { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)) minmax(0, 2fr); gap: 4px; align-items: center; }
.mx-dep .ls-chip { font-size: 13px; }
.mx-dep .ls-in { margin: 0; }
.mx-dep .ls-in input { padding: 0 6px 0 32px; }
.mx-dep .ls-in > span { left: 9px; }
.mx-colh { display: flex; justify-content: space-between; gap: 8px; }
.mx-colh em { font-style: normal; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mx-sw { display: flex; gap: 10px; flex-wrap: wrap; padding: 2px; }
.mx-sw button { width: 28px; height: 28px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,.3) !important; }
.mx-sw button.on { outline: 2px solid #ff483a; outline-offset: 2px; }
.mx-boxes { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 11px; }
.mx-box { min-width: 0; min-height: 66px; padding: 8px !important; display: flex !important; flex-direction: column; align-items: center; justify-content: center; gap: 6px; border-radius: 12px; border: 1.5px solid rgba(255,255,255,.12) !important; background: linear-gradient(#1a1f2b, #12161f) !important; text-align: center; }
.mx-box span { font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #c9cdd8; white-space: nowrap; display: flex; align-items: baseline; gap: 5px; }
.mx-box span small { font-size: 9.5px; font-weight: 700; color: #8e95a5; letter-spacing: .03em; }
.mx-box b { font-size: 21px; font-weight: 800; color: #fff; white-space: nowrap; line-height: 1; font-variant-numeric: tabular-nums; }
.mx .mx-box.k-reb { border-color: #ffc400 !important; } .mx-box.k-reb b { color: #ffd24a; }
.mx .mx-box.k-gift { border-color: #e11b14 !important; } .mx-box.k-gift b { color: #ff4a43; }
.mx .mx-box.open { background: linear-gradient(#7c0e0d, #4a0808) !important; border-color: #ff4a43 !important; box-shadow: 0 0 16px rgba(255,50,40,.45), inset 0 0 14px rgba(255,60,50,.18); }
.mx .mx-box.open span, .mx .mx-box.open b, .mx .mx-box.open small { color: #fff; }
.ls-light .mx-box { background: #fff !important; border-color: rgba(15,17,21,.2) !important; } .ls-light .mx-box b { color: #0f1115; } .ls-light .mx-box span { color: #4b5160; }
.ls-light .mx .mx-box.k-reb { border-color: #c98a06 !important; } .ls-light .mx-box.k-reb b { color: #9a6700; }
.ls-light .mx .mx-box.k-gift { border-color: #e11b14 !important; } .ls-light .mx-box.k-gift b { color: #d3150f; }
.ls-light .mx .mx-box.open { background: #fff !important; border-color: #e11b14 !important; }
.mx-foot .ls-q .t { background: linear-gradient(#1a1f2b, #12161f); border: 1.5px solid rgba(255,255,255,.12); }
.mx-foot .ls-q .t svg { stroke: #fff; }
.mx-foot .ls-q.on .t { background: linear-gradient(#7c0e0d, #4a0808); border-color: #ff4a43; }
.ls-light .mx-foot .ls-q .t { background: #fff; border-color: rgba(15,17,21,.2); } .ls-light .mx-foot .ls-q .t svg { stroke: #0f1115; }
.mx-fb { padding: 2px 0 10px; }
.mx-fb .xgp-h { display: none; }
.mx-foot { position: sticky; bottom: 0; margin-top: auto; padding: 8px 0 8px; background: #0b0e15; }
.mx-foot .ls-q .t svg { width: 17px; height: 17px; }
.ls-sheet:has(.mx) { height: 60%; }
.ls-sheet .mx-foot .ls-q .t { height: 36px; }
.ls-sheet .mx .ls-veh { height: 56px; }
.mx-two { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 6px; margin-top: 8px; }
.mx-two .ls-tg { height: 34px; gap: 8px; font-size: 11.5px; }
.ls-sheet .mx-foot { background: #0d1018; }
.ls-light .mx-foot, .ls-light .ls-sheet .mx-foot { background: #fff; }
.ls-light .mx-nav { background: #eef0f4; color: #0f1115; } .ls-light .mx-nav.red { background: #e11b14; color: #fff; }
.ls-light .mx-colh em { color: #0f1115; }
.ls-pstage .ls-opts .ls-vc, .ls-desk .ls-opts .ls-vc { border-radius: 10px; }
.ls-pstage .ls-vc.on, .ls-desk .ls-vc.on { box-shadow: none; }
.ls-pstage .ls-brand { left: 20px; top: 24px; } .ls-pstage .ls-hrv { top: 50px; } .ls-pstage .ls-tagl { left: 20px; top: 122px; } .ls-pstage .ls-uline { left: 20px; top: 146px; }
.ls-pstage .ls-opts { bottom: 256px; }
.ls-pstage .ls-lbl { left: 20px; top: 608px; }
.ls-pstage .ls-big { left: 20px; top: 629px; } .ls-pstage .ls-big .n { font-size: 68px; }
.ls-pstage .ls-tiles { top: 707px; }
.ls-pstage .ls-line { left: 20px; width: calc(var(--pw) - 40px); top: 773px; height: 20px; justify-content: space-between; gap: 8px; font-size: 12px; }
.ls-pstage .ls-line b { font-size: 13.5px; }
.ls-pstage .ls-book { top: 813px; }
.ls-pstage .ls-opts .ls-vars { display: flex; flex-wrap: nowrap; overflow: hidden; }
.ls-pstage .ls-opts .ls-vc { flex: 0 0 30%; white-space: nowrap; }
.ls-pstage .ls-rbadge small { font-size: 11px; } .ls-pstage .ls-rbadge b { font-size: 34px; } .ls-pstage .ls-rbadge b s { font-size: 17px; }
.ls-desk .ls-brand { top: 37px; } .ls-desk .ls-hrv { top: 66px; } .ls-desk .ls-tagl { top: 141px; } .ls-desk .ls-uline { top: 172px; }
.ls-desk .ls-opts { left: 367px; top: 458px; }
.ls-desk .ls-opts .ls-vars { display: flex; flex-wrap: nowrap; justify-content: flex-start; overflow: hidden; width: 345px; }
.ls-desk .ls-opts .ls-vc { flex: 0 0 auto; white-space: nowrap; padding: 4px 14px !important; }
.ls-desk .ls-lbl { left: 37px; top: 379px; } .ls-desk .ls-big { left: 37px; top: 402px; }
.ls-desk .ls-tiles { left: 37px; width: 675px; top: 470px; }
.ls-desk .ls-line { left: 37px; width: 675px; top: 534px; height: 22px; justify-content: space-between; font-size: 13px; }
.ls-desk .ls-line b { font-size: 15px; }
`;

const CSS = `
.ls { position: absolute; inset: 0; background: #05070c; color: #fff; font-family: var(--xd-font-body, Outfit, system-ui, sans-serif); overflow: hidden; -webkit-font-smoothing: antialiased; }
.ls *, .ls *::before, .ls *::after { box-sizing: border-box; }
:where(.ls) button { font: inherit; color: inherit; border: 0; background: none; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.ls button:active { transform: scale(.97); }
.ls svg { display: block; flex: none; }
.ls input { font-size: max(16px, 1em); }
/* ---------- shared audience parts ---------- */
.ls-spot { position: absolute; background: radial-gradient(ellipse at 52% 52%, rgba(120,135,170,.30) 0, rgba(60,70,95,.14) 42%, transparent 70%); pointer-events: none; }
.ls-floor { position: absolute; background: radial-gradient(ellipse at center, rgba(0,0,0,.65) 0, transparent 70%); filter: blur(4px); pointer-events: none; }
.ls-hero { position: absolute; object-fit: contain; filter: drop-shadow(0 18px 18px rgba(0,0,0,.35)); animation: ls-in .35s ease-out both; pointer-events: none; }
/* An ordinary (opaque) photo: framed, with its edges faded into the stage. */
.ls-carcrop { position: absolute; overflow: hidden; pointer-events: none; filter: drop-shadow(0 18px 18px rgba(0,0,0,.35)); animation: ls-in .35s ease-out both; }
.ls-carcrop img { position: absolute; max-width: none; background: transparent !important; }
.ls-hero.ls-photo { object-fit: cover; border-radius: 18px; filter: none; -webkit-mask-image: radial-gradient(ellipse 72% 70% at 50% 50%, #000 60%, transparent 100%); mask-image: radial-gradient(ellipse 72% 70% at 50% 50%, #000 60%, transparent 100%); }
/* ---------- LIGHT theme (owner, 2026-12-07): same layout, white stage, ink words. Only colours change. ---------- */
.ls-light { background: #eef0f4; color: #0f1115; }
.ls-light .ls-board { background: #e3e6ec; }
.ls-light .ls-desk .ls-card, .ls-light.ls-desk .ls-card { background: linear-gradient(180deg, #ffffff 0%, #f6f7fa 45%, #eceef3 100%); border-color: rgba(15,17,21,.12); }
.ls-light .ls-pstage { background: linear-gradient(180deg, #ffffff 0, #f4f5f8 45%, #e9ebf0 100%); }
.ls-light .ls-spot { background: radial-gradient(ellipse at 52% 52%, rgba(120,135,170,.22) 0, rgba(120,135,170,.08) 42%, transparent 70%); }
.ls-light .ls-floor { background: radial-gradient(ellipse at center, rgba(0,0,0,.28) 0, transparent 70%); }
.ls-light .ls-hero, .ls-light .ls-carcrop { filter: drop-shadow(0 16px 16px rgba(0,0,0,.22)); }
.ls-light .ls-sub, .ls-light .ls-logo, .ls-light .ls-lbl, .ls-light .ls-big small, .ls-light .ls-eyb { color: #4b5160; }
.ls-light .ls-n, .ls-light .ls-live, .ls-light .ls-live i { color: #fff; }
.ls-light .ls-hrv, .ls-light .ls-big, .ls-light .ls-bbig, .ls-light .ls-brow .nm b { color: #0f1115; }
.ls-light .ls-big .rm, .ls-light .ls-bbig .rm { color: #3b4150; }
.ls-light .ls-vc, .ls-light .ls-tile, .ls-light .ls-brow { background: #fff !important; border-color: rgba(15,17,21,.16) !important; color: #2a2f3a; box-shadow: 0 1px 3px rgba(15,17,21,.08); }
.ls-light .ls-vc.on { background: linear-gradient(#e0150f, #a80e0a) !important; border-color: #ff6a63 !important; color: #fff; }
.ls-light .ls-tile .y { color: #4b5160; } .ls-light .ls-tile .p { color: #0f1115; }
.ls-light .ls-tile.hot { background: linear-gradient(#e5231b, #b3120d) !important; border-color: #b3120d !important; }
.ls-light .ls-tile.hot .y, .ls-light .ls-tile.hot .p { color: #fff; }
.ls-light .ls-wk .k-price { background: #fff; border-color: rgba(15,17,21,.28); } .ls-light .ls-wk .k-price small { color: #4b5160; } .ls-light .ls-wk .k-price b { color: #0f1115; }
.ls-light .ls-wk .k-ins, .ls-light .ls-wk .k-insTyped { background: #e4f4fd; border-color: #1d8ec9; } .ls-light .ls-wk .k-ins small, .ls-light .ls-wk .k-insTyped small { color: #17678f; } .ls-light .ls-wk .k-ins b, .ls-light .ls-wk .k-insTyped b { color: #0b6a9c; }
.ls-light .ls-wk .k-interest { background: #fdf3d4; border-color: #c98a06; } .ls-light .ls-wk .k-interest small { color: #8a5d03; } .ls-light .ls-wk .k-interest b { color: #9a6700; }
.ls-light .ls-wk .k-total { background: #dcf5ea; border-color: #129a68; } .ls-light .ls-wk .k-total small { color: #0d6e4a; } .ls-light .ls-wk .k-total b { color: #0a7a52; }
.ls-light .ls-dep { background: #fff; border-color: rgba(15,17,21,.16); }
.ls-light .ls-dep .dl small, .ls-light .ls-book small, .ls-light .ls-ft { color: #4b5160; }
.ls-light .ls-dep .vr { background: rgba(15,17,21,.18); }
.ls-light .ls-dep .w svg { stroke: #0f1115; } .ls-light .ls-dep .w svg circle { fill: #0f1115; }
.ls-light .ls-book::before, .ls-light .ls-book::after { background: linear-gradient(90deg, transparent, rgba(15,17,21,.3)); }
.ls-light .ls-ov, .ls-light .ls-bscr { background: #fff; border-color: rgba(15,17,21,.14); }
.ls-light .ls-bscr { background: linear-gradient(180deg, #ffffff 0, #f4f5f8 100%); }
.ls-light .ls-ov small, .ls-light .ls-ov .row span:first-child, .ls-light .ls-ov th, .ls-light .ls-ov .note, .ls-light .ls-bk, .ls-light .ls-bnote, .ls-light .ls-mute, .ls-light .ls-eh, .ls-light .ls-bset, .ls-light .ls-bempty { color: #4b5160; }
.ls-light .ls-ov .row, .ls-light .ls-ov td, .ls-light .ls-ov th { border-color: rgba(15,17,21,.1); }
.ls-light .ls-ov .g { background: #f4f5f8; border-color: rgba(15,17,21,.1); } .ls-light .ls-ov .g span { color: #3b4150; }
.ls-light .ls-ov li, .ls-light .ls-priv, .ls-light .ls-bcom { background: #eef0f4; color: #3b4150; }
.ls-light .ls-bset b, .ls-light .ls-bsub, .ls-light .ls-lad { color: #2a2f3a; } .ls-light .ls-lad.on { color: #0f1115; }
.ls-light .ls-ain, .ls-light .ls-bcom input { color: #0f1115; border-bottom-color: rgba(15,17,21,.35); }
.ls-light .ls-bkind button { background: #eef0f4 !important; color: #3b4150 !important; } .ls-light .ls-bkind button.on { background: linear-gradient(#e0150f, #a80e0a) !important; color: #fff !important; }
.ls-light .ls-brow .lg, .ls-light .ls-best .lg { background: #eef0f4; } .ls-light .bn { background: #e3e6ec; color: #2a2f3a; }
.ls-light .ls-brow .nm > span:not(.ls-dsr), .ls-light .ls-brow .mo > span { color: #4b5160; }
.ls-light .ls-cols .ls-cx, .ls-light .ls-cx { color: #2a2f3a; }
.ls-light .ls-cd { border-color: rgba(15,17,21,.3) !important; }
.ls-light .ls-cd.on { border-color: #0f1115 !important; }
.ls-light .ls-look { color: #2a2f3a; background: rgba(15,17,21,.06); border-color: rgba(15,17,21,.16); } .ls-light .ls-look:hover { background: rgba(15,17,21,.12); }
/* controller (desktop panel + phone sheet) */
.ls-light .ls-panel { background: linear-gradient(#ffffff, #f4f5f8); border-color: rgba(15,17,21,.14); }
.ls-light .ls-head .conn { background: #dcf5ea; border-color: #129a68; color: #0a7a52; }
.ls-light .ls-head .acts button:hover { background: rgba(15,17,21,.08); }
.ls-light .ls-tabs, .ls-light .ls-seg, .ls-light .ls-veh, .ls-light .ls-in, .ls-light .ls-sw2, .ls-light .ls-ncd button, .ls-light .ls-tg, .ls-light .ls-sc, .ls-light .ls-bcom { background: #eef0f4 !important; }
.ls-light .ls-tabs button, .ls-light .ls-seg button { color: #4b5160 !important; } .ls-light .ls-tabs button.on { background: #fff; color: #0f1115; box-shadow: 0 1px 3px rgba(15,17,21,.12); }
.ls-light .ls-veh .tx span, .ls-light .ls-in > span, .ls-light .ls-ncd span, .ls-light .ls-qh, .ls-light .ls-sc b { color: #5a6070; }
.ls-light .ls-in input { color: #0f1115; } .ls-light .ls-in input::placeholder { color: #8a909e; }
.ls-light .ls-box, .ls-light .ls-chip, .ls-light .ls-colbtn { background: #fff !important; border-color: rgba(15,17,21,.16) !important; color: #2a2f3a; box-shadow: 0 1px 3px rgba(15,17,21,.08); }
.ls-light .ls-box.on, .ls-light .ls-chip.on { background: linear-gradient(#e0150f, #a80e0a) !important; color: #fff; }
.ls-light .ls-colbtn.on { color: #0f1115; } .ls-light .ls-colbtn i { border-color: rgba(15,17,21,.3); }
.ls-light .ls-sw2 button, .ls-light .ls-ncd button { color: #3b4150; } .ls-light .ls-sw2 button.on, .ls-light .ls-ncd button.on { background: #e11b14; color: #fff; }
.ls-light .ls-btn.out { border-color: rgba(15,17,21,.4) !important; color: #0f1115; }
.ls-light .ls-q { color: #2a2f3a; } .ls-light .ls-q .t { border-color: rgba(15,17,21,.14); }
.ls-light .ls-warn { color: #9a6700; }
.ls-light .sw.off { background: #b8bdc9; }
.ls-light .ls-foot { background: linear-gradient(#ffffff, #eceef3); border-top-color: rgba(15,17,21,.1); }
.ls-light .ls-foot .f { color: #3b4150; } .ls-light .ls-foot .f b { color: #0f1115; } .ls-light .ls-foot .tagl { color: #2a2f3a; } .ls-light .ls-foot .v { background: rgba(15,17,21,.16); }
.ls-light .ls-foot svg, .ls-light .ls-dep svg:not(.ls-pen) { color: #0f1115; }
/* phone chrome */
.ls-light.ls-mctl, .ls-light .ls-ptop { background: #eef0f4; border-bottom-color: rgba(15,17,21,.1); }
.ls-light .ls-nav { background: linear-gradient(#ffffff, #eceef3); border-top-color: rgba(15,17,21,.1); }
.ls-light .ls-nav button { color: #5a6070 !important; } .ls-light .ls-nav button.on { color: #0f1115 !important; }
.ls-light .ls-nav button:first-child { background: #fff !important; color: #0f1115 !important; box-shadow: 0 1px 3px rgba(15,17,21,.12); }
.ls-light .ls-nav button.go { color: #fff !important; }
.ls-light .ls-sheet { background: #fff; border-top-color: rgba(15,17,21,.14); box-shadow: 0 -10px 30px rgba(15,17,21,.18); }
.ls-light .ls-shx, .ls-light .ls-ovx { background: #e3e6ec !important; }
.ls-light .ls-ed .ls-pen { opacity: .6; }
.ls-light .ls-wk span.ed:focus-within, .ls-light .ls-dep .da.ed:focus-within, .ls-light .ls-dep .rb.ed:focus-within { box-shadow: 0 0 0 3px rgba(15,17,21,.12); }
.ls-light .ls-dep .da.ed { border-color: rgba(15,17,21,.4); }
.ls-light .ls-dep .rb.ed { color: #8a5d03; border-color: #c98a06; } .ls-light .ls-dep .rb.ed small { color: #8a5d03; }
.ls-light .acts svg, .ls-light .ls-foot .f svg, .ls-light .ls-look svg, .ls-light .ls-th svg { filter: invert(1) brightness(.2); }
.ls-light .ls-ncd button.on { background: #e11b14 !important; color: #fff; }
.ls-light .ls-badge, .ls-light .ls-tile.hot .y { color: #fff; }
.ls-light .ls-head > b { color: #0f1115; }
.ls-light .ls-hrv, .ls-light .ls-big, .ls-light .ls-bbig, .ls-light .ls-big *, .ls-light .ls-bbig * { text-shadow: none !important; }
.ls-th { color: inherit; }
@keyframes ls-in { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: none; } }
.ls-pill { position: absolute; height: 28px; border-radius: 14px; display: flex; align-items: center; gap: 6px; font-weight: 700; font-size: 13px; padding: 0 12px; }
.ls-live { background: #d3150f; box-shadow: 0 0 14px rgba(220,30,20,.45); left: 29px; top: 16px; }
.ls-live i { width: 9px; height: 9px; border-radius: 50%; background: #fff; }
.ls-live.sm { height: 20px; font-size: 10px; font-weight: 800; padding: 0 8px; gap: 4px; left: 10px; top: 9px; }
.ls-live.sm i { width: 6px; height: 6px; }
.ls-look { position: absolute; right: 16px; top: 14px; z-index: 2; height: 30px; padding: 0 12px 0 10px; border-radius: 15px; display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 700; color: #e8eaf0; background: rgba(255,255,255,.09); border: 1px solid rgba(255,255,255,.16); cursor: pointer; }
.ls-look:hover { background: rgba(255,255,255,.16); }
.ls-logo { position: absolute; display: flex; align-items: center; gap: 5px; font-weight: 900; letter-spacing: .02em; }
.ls-logo b { display: block; width: 10px; height: 18px; background: #e11b14; transform: skew(-20deg); flex: none; }
.ls-sub { position: absolute; font-weight: 600; letter-spacing: .5em; font-size: 15px; color: #e8eaf0; white-space: nowrap; }
.ls-brand { display: flex; align-items: center; gap: 12px; }
.ls-n { letter-spacing: .02em; font-weight: 800; font-size: 14px; background: #e11b14; color: #fff; border-radius: 7px; padding: 2px 8px; }
.ls-hrv { position: absolute; font-weight: 900; letter-spacing: -.01em; line-height: 1; transform: scaleX(1.3); transform-origin: left; text-shadow: 0 4px 18px rgba(0,0,0,.5); white-space: nowrap; }
.ls-uline { position: absolute; height: 2px; background: linear-gradient(90deg, #e11b14, transparent); }
.ls-slash { position: absolute; background: linear-gradient(#e11b14, #7e0d09); transform: skew(-22deg); }
.ls-lbl { position: absolute; font-weight: 800; color: #aeb4c2; white-space: nowrap; }
.ls-big { position: absolute; display: flex; align-items: baseline; gap: 6px; font-weight: 800; letter-spacing: -.02em; text-shadow: 0 3px 14px rgba(0,0,0,.55); white-space: nowrap; font-variant-numeric: tabular-nums; }
.ls-big .n { line-height: 1; letter-spacing: .01em; display: inline-block; }
.ls-big small { font-weight: 600; color: #b8bdc9; margin-left: 2px; }
.ls-msg { font-size: 22px; font-weight: 700; font-style: normal; white-space: normal; }
.ls-tiles { position: absolute; display: flex; gap: 12px; }
.ls-vars { position: absolute; display: flex; flex-wrap: wrap; gap: 7px; z-index: 3; }
.ls-vc { flex: none; height: 32px; padding: 0 14px !important; border-radius: 16px; background: linear-gradient(#1c212c, #141821) !important; border: 1.5px solid rgba(255,255,255,.12) !important; color: #d5d9e3; font-size: 13px; font-weight: 800; white-space: nowrap; }
.ls-vc.on { background: linear-gradient(#e0150f, #a80e0a) !important; border-color: #ff6a63 !important; color: #fff; box-shadow: 0 0 10px rgba(255,60,50,.75), 0 0 26px rgba(255,50,40,.45), inset 0 0 8px rgba(255,255,255,.12); }
.ls-tile { position: relative; flex: 1; padding-top: 7px !important; border-radius: 12px; background: linear-gradient(#1a1f2b, #12161f); border: 1.5px solid rgba(255,255,255,.12) !important; text-align: center; font-weight: 600; display: flex; flex-direction: column; align-items: center; justify-content: center; transition: background .25s, box-shadow .25s; }
.ls-tile .y { font-size: 13px; letter-spacing: .06em; color: #c9cdd8; }
.ls-tile .p { font-size: 20px; font-weight: 800; color: #fff; font-variant-numeric: tabular-nums; }
.ls-tile .p s { font-size: 14px; text-decoration: none; font-weight: 700; margin-right: 3px; }
.ls-tile.hot { background: linear-gradient(#7c0e0d, #4a0808); border-color: #ff4a43 !important; box-shadow: 0 0 16px rgba(255,50,40,.45), inset 0 0 14px rgba(255,60,50,.18); }
.ls-tile.hot .y { color: #fff; }
.ls-badge { position: absolute; top: -11px; left: 50%; transform: translateX(-50%); height: 20px; padding: 0 14px; border-radius: 10px; background: #e0170f; font-size: 10px; font-weight: 800; letter-spacing: .04em; display: flex; align-items: center; white-space: nowrap; }
.ls-dep { position: absolute; border-radius: 14px; border: 1.5px solid rgba(255,255,255,.12); background: rgba(8,10,16,.7); display: flex; align-items: center; gap: 16px; padding: 0 16px 0 22px; }
.ls-dep .dl { display: flex; flex-direction: column; line-height: 1.15; }
.ls-dep .dl small { font-size: 9px; letter-spacing: .02em; color: #d2d6e0; }
.ls-dep .dl b { font-size: 17px; font-weight: 700; }
.ls-dep .vr { width: 1px; height: 36px; background: rgba(255,255,255,.18); flex: none; }
.ls-dep .da { font-size: 22px; font-weight: 800; letter-spacing: .01em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.ls-dep .da small { font-size: 16px; margin-right: 4px; }
.ls-dep .fs { display: flex; gap: 18px; flex: 1; min-width: 0; }
.ls-ft { display: flex; align-items: center; gap: 9px; font-size: 10.5px; line-height: 1.2; color: #d5d9e3; font-weight: 500; white-space: nowrap; }
.ls-book { position: absolute; left: 0; right: 0; text-align: center; font-weight: 800; font-size: 15px; letter-spacing: .01em; text-transform: uppercase; }
.ls-book::before, .ls-book::after { content: ""; position: absolute; top: 10px; height: 1px; width: 170px; background: linear-gradient(90deg, transparent, rgba(255,255,255,.35)); }
.ls-book::before { left: 30px; } .ls-book::after { right: 30px; transform: scaleX(-1); }
.ls-book small { display: block; margin-top: 2px; font-size: 10px; font-weight: 700; letter-spacing: .06em; color: #aab0be; }
.ls-contact { position: absolute; z-index: 3; display: flex; align-items: center; gap: 10px; height: 30px; padding: 0 14px; border-radius: 15px; background: #e11b14; font-size: 13px; font-weight: 800; white-space: nowrap; }
.ls-contact small { font-size: 9px; letter-spacing: .1em; opacity: .85; text-transform: uppercase; }
/* scene overlay */
.ls-ov { position: absolute; z-index: 5; border-radius: 18px; background: rgba(8,10,16,.97); border: 1px solid rgba(255,255,255,.12); backdrop-filter: blur(10px); padding: 22px 28px; overflow: hidden; animation: ls-ov .3s ease-out both; }
@keyframes ls-ov { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.ls-ov small { color: #aab0be; font-size: 12px; letter-spacing: .12em; font-weight: 700; }
.ls-ov h2 { margin: 2px 0 6px; font-size: 30px; font-weight: 900; line-height: 1.1; }
.ls-ov .row { display: flex; justify-content: space-between; gap: 30px; padding: 11px 4px; border-bottom: 1px solid rgba(255,255,255,.08); font-size: 16px; font-weight: 600; }
.ls-ov .row span:first-child { color: #aab0be; flex: none; }
.ls-ov .row span:last-child { text-align: right; font-weight: 800; }
.ls-ov table { border-collapse: collapse; width: 100%; margin-top: 12px; font-size: 17px; }
.ls-ov td, .ls-ov th { padding: 12px 6px; text-align: center; border-bottom: 1px solid rgba(255,255,255,.08); font-weight: 700; font-variant-numeric: tabular-nums; }
.ls-ov th { color: #aab0be; font-size: 12px; letter-spacing: .08em; }
.ls-ov td.sel { background: rgba(224,23,15,.28); color: #fff; border-radius: 6px; }
.ls-ov .gift { display: flex; gap: 14px; margin-top: 18px; }
.ls-ov .g { flex: 1; border-radius: 14px; padding: 18px; background: linear-gradient(#1c212c, #12161f); border: 1px solid rgba(255,255,255,.1); }
.ls-ov .g b { display: block; font-size: 30px; font-weight: 900; color: #ff5a52; margin-bottom: 6px; overflow-wrap: anywhere; }
.ls-ov .g span { font-size: 13px; color: #cfd3de; }
.ls-ov .note { margin: 14px 0 0; font-size: 11px; color: #8b92a1; line-height: 1.4; }
.ls-dk { display: flex; gap: 8px; margin: 6px 0 10px; }
.ls-dk button { flex: 1; height: 34px; border-radius: 10px !important; background: #1a1f2b !important; font-weight: 700; font-size: 13px; }
.ls-dk button[aria-pressed="true"] { background: linear-gradient(#e0150f, #a80e0a) !important; }
.ls-priv { margin: 0 0 10px; padding: 8px 12px; border-radius: 10px; background: rgba(255,255,255,.08); font-size: 13px; font-weight: 700; }
.ls-ov ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
.ls-ov li { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 10px; background: #171b24; font-size: 15px; font-weight: 700; }
.ls-ov li i { flex: none; width: 24px; height: 24px; border-radius: 50%; background: #e11b14; display: grid; place-items: center; font-style: normal; font-size: 12px; }
/* budget audience */
.ls-bscr { position: absolute; z-index: 2; background: linear-gradient(180deg, #141824 0, #0d1018 38%, #0a0d14 100%); overflow: hidden; display: flex; flex-direction: column; }
.ls-bscr > * { flex: none; }
.ls-bscr > .ls-bcols { flex: 1 1 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.25) transparent; align-items: start; padding-right: 4px; }
.ls-eyb { font-size: 12px; letter-spacing: .34em; font-weight: 700; color: #aeb4c2; }
.ls-bk { margin-top: 10px; font-size: 13px; font-weight: 800; letter-spacing: .22em; color: #9aa1b0; }
.ls-bkind { display: flex; gap: 6px; margin: 10px 0 2px; }
.ls-bkind button { height: 28px; padding: 0 12px !important; border-radius: 14px; background: #1a1f2b !important; font-size: 12px; font-weight: 700; color: #aab0be !important; }
.ls-bkind button.on { background: linear-gradient(#e0150f, #a80e0a) !important; color: #fff !important; }
.ls-ain { min-width: 2ch; max-width: 100%; padding: 0 4px; border: 0; border-bottom: 2px dashed rgba(255,255,255,.35); outline: 0; background: transparent; color: #fff; font: inherit; font-size: 1em !important; font-weight: 800; }
.ls-ain:focus { border-bottom-color: #e2160f; }
.ls-ain::placeholder { color: rgba(255,255,255,.35); }
.ls-bcom { display: inline-flex; align-items: center; gap: 6px; margin: 2px 0 4px; padding: 0 10px; height: 34px; border-radius: 10px; background: #171b24; font-size: 12px; color: #aab0be; font-weight: 700; }
.ls-bcom b { color: #8e95a5; font-size: 11px; }
.ls-bcom input { width: 90px; border: 0; outline: 0; background: transparent; color: #fff; font: inherit; font-size: 16px; font-weight: 800; }
.ls-bbig { display: flex; align-items: baseline; gap: 4px; font-size: 56px; font-weight: 800; line-height: 1.1; text-shadow: 0 3px 14px rgba(0,0,0,.5); white-space: nowrap; font-variant-numeric: tabular-nums; }
.ls-bbig .rm { font-size: 24px; } .ls-bbig small { font-size: 19px; font-weight: 600; color: #b8bdc9; margin-left: 8px; }
.ls-bsub { font-size: 12px; color: #c9cdd8; } .ls-bsub b { color: #fff; }
.ls-bset { position: absolute; right: 30px; top: 12px; font-size: 11px; color: #aab0be; text-align: right; line-height: 1.5; }
.ls-bset b { color: #d5d9e3; }
.ls-bcols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; margin-top: 14px; }
.ls-bcols > div, .ls-rv > div { min-width: 0; }
.ls-bh { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 800; letter-spacing: .04em; margin-bottom: 8px; }
.ls-bh em { font-style: normal; color: #7f8696; font-weight: 600; }
.ls-bh i, .ls-lad i { width: 9px; height: 9px; border-radius: 50%; display: block; flex: none; }
.st-fit { background: #6ccf93; } .st-near { background: #e0b04a; } .st-over { background: #e06a62; }
.ls-bh .st-over { margin-left: 8px; }
.ls-brow { width: 100%; min-height: 86px; margin-bottom: 8px; border-radius: 12px; background: linear-gradient(#1a1f2b, #13171f) !important; border: 1px solid rgba(255,255,255,.09) !important; display: flex; align-items: center; gap: 11px; padding: 7px 12px 7px 7px !important; text-align: left; }
.ls-brow.dim { opacity: .8; }
.ls-brow .ls-dsr { display: inline-block; align-self: flex-start; margin-top: 4px; padding: 3px 9px; border-radius: 999px; font-size: 12px; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ls-brow .ls-dsr.st-fit { background: rgba(108,207,147,.16); color: #6ccf93; } .ls-brow .ls-dsr.st-near { background: rgba(224,176,74,.16); color: #e0b04a; } .ls-brow .ls-dsr.st-over { background: rgba(224,106,98,.16); color: #ee7f78; }
.ls-brow .lg { width: 96px; height: 70px; border-radius: 10px; background: #1b202b; position: relative; overflow: hidden; flex: none; }
.ls-brow .lg img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ls-best .lg { width: 64px; height: 44px; border-radius: 9px; background: #1b202b; position: relative; overflow: hidden; flex: none; }
.ls-best .lg img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ls-brow .nm { flex: 1; min-width: 0; line-height: 1.2; display: flex; flex-direction: column; align-items: flex-start; }
.ls-brow .nm b { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; font-size: 14.5px; font-weight: 700; white-space: normal; overflow: hidden; }
.ls-brow .nm .fx { display: block; margin-top: 2px; font-size: 11px; color: #e0b04a; font-weight: 700; }
.ls-brow .nm > span:not(.ls-dsr) { font-size: 12px; color: #9aa1b0; font-weight: 500; }
.ls-brow .mo { text-align: right; line-height: 1.15; flex: none; }
.ls-brow .mo b { display: block; font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
.ls-brow .mo > span { font-size: 10.5px; color: #aab0be; font-weight: 600; }
.bn { font-size: 10px; background: #252a36; border-radius: 6px; padding: 1px 5px; margin-right: 6px; font-weight: 800; color: #d5d9e3; }
.ls-bnote { margin-top: 10px; font-size: 9.5px; line-height: 1.35; color: #7f8696; font-weight: 500; }
.ls-bempty { margin: 24px 0 0; max-width: 560px; font-size: 16px; color: #aab0be; font-weight: 600; line-height: 1.4; }
.ls-mute { font-size: 12px; color: #7f8696; line-height: 1.4; }
.ls-vh { margin-top: 12px; font-size: 22px; font-weight: 800; line-height: 1.2; }
.ls-rv { display: grid; grid-template-columns: 340px 1fr; gap: 24px; margin-top: 14px; }
.ls-eh { font-size: 11px; letter-spacing: .2em; font-weight: 800; color: #9aa1b0; margin: 4px 0 8px; }
.ls-best { width: 100%; display: grid !important; grid-template-columns: 84px 1fr; gap: 6px 12px; align-items: center; padding: 14px 16px !important; margin-bottom: 14px; border-radius: 16px; background: linear-gradient(#7c0e0d, #4a0808) !important; border: 1.5px solid #ff4a43 !important; box-shadow: 0 0 18px rgba(255,50,40,.4); text-align: left; }
.ls-best .lg { width: 84px; height: 60px; background: rgba(0,0,0,.28); }
.ls-best .t { font-size: 14px; font-weight: 700; line-height: 1.25; } .ls-best .t small { font-size: 11px; color: #f0c9c6; font-weight: 500; }
.ls-best .m { grid-column: 1 / -1; font-size: 34px; font-weight: 800; } .ls-best .m small { font-size: 12px; color: #f0c9c6; font-weight: 600; font-style: normal; }
.ls-best.none { display: flex !important; align-items: center; justify-content: center; min-height: 110px; background: #171b24 !important; border: 0 !important; box-shadow: none; color: #aab0be; font-weight: 700; }
.ls-lad { height: 30px; margin-bottom: 4px; display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: #c9cdd8; }
.ls-lad.on { color: #fff; font-weight: 800; }
.ls-lad .bn { margin: 0; } .ls-lad .nm { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ls-lad > span:last-child { font-variant-numeric: tabular-nums; }
/* ---------- desktop board ---------- */
.ls-board { position: absolute; left: 50%; top: 50%; width: 1080px; height: 718px; background: #0a0d14; transform-origin: center; }
.ls-desk .ls-card { position: absolute; left: 9px; top: 10px; width: 749px; height: 610px; border-radius: 22px; overflow: hidden; border: 1.5px solid rgba(255,255,255,.14); background: linear-gradient(180deg, #1b2030 0%, #12161f 40%, #0b0e15 100%); }
.ls-desk .ls-spot { left: 150px; top: -40px; width: 640px; height: 420px; }
.ls-desk .ls-floor { left: 250px; top: 298px; width: 470px; height: 40px; }
.ls-desk .ls-hero { left: 168px; top: -20px; width: 600px; height: 450px; }
.ls-desk .ls-hero.ls-photo { left: 250px; top: 46px; width: 470px; height: 280px; }
.ls-desk.ls-gifts .ls-hero.ls-photo { height: 190px; }
.ls-desk .ls-contact { left: 116px; top: 16px; height: 28px; }
.ls-desk .ls-brand { left: 37px; top: 70px; }
.ls-desk .ls-hrv { left: 37px; top: 100px; }
.ls-hrv2 { display: inline-block; } .ls-hrv2 > span { display: block; }
.ls-desk .ls-tagl { left: 37px; top: 175px; font-size: 14px; letter-spacing: .42em; }
.ls-desk .ls-uline { left: 37px; top: 206px; width: 52px; }
.ls-desk .ls-slash { left: 7px; top: 322px; width: 9px; height: 92px; }
.ls-desk .ls-lbl { left: 57px; top: 320px; font-size: 13.5px; letter-spacing: .11em; }
.ls-desk .ls-big { left: 48px; top: 341px; right: 30px; }
.ls-desk .ls-big .rm { font-size: 24px; } .ls-desk .ls-big .n { font-size: 56px; } .ls-desk .ls-big small { font-size: 19px; }
.ls-desk .ls-cd { width: 20px; height: 20px; }
.ls-desk .ls-cx { font-size: 11.5px; white-space: nowrap; margin-left: 4px; }
.ls-pstage .ls-cols { left: 20px; top: 424px; width: calc(var(--pw) - 40px); margin-top: 0; }
.ls-desk .ls-opts { position: absolute; left: 440px; width: 285px; top: 402px; transform: translateY(-100%); display: flex; flex-direction: column; align-items: flex-end; gap: 8px; z-index: 3; }
.ls-desk .ls-opts .ls-cols, .ls-desk .ls-opts .ls-vars { position: static; width: auto; margin: 0; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.ls-desk .ls-opts .ls-vc { height: 28px; padding: 0 11px !important; font-size: 12px; border-radius: 14px; }
/* Variants: 3 a row, so 6 is two rows (owner, 2026-12-08: the S70's six stacked three deep). A long name
   wraps inside its pill. The block reaches further left (it was 440..725) so three pills fit. */
.ls-desk .ls-opts { left: 380px; width: 345px; }
.ls-desk .ls-opts .ls-vars { display: grid; grid-template-columns: repeat(var(--vcols, 3), minmax(0, 112px)); justify-content: end; }
.ls-desk .ls-opts .ls-vc { height: auto; min-height: 28px; padding: 4px 8px !important; white-space: normal; line-height: 1.15; text-align: center; overflow-wrap: anywhere; }
.ls-desk .ls-opts .ls-cols { flex-wrap: nowrap; }
.ls-desk .ls-opts .ls-cx { width: 118px; flex: none; white-space: normal; line-height: 1.15; flex-direction: column; align-items: flex-start; gap: 1px; }
.ls-ratebox { display: flex; gap: 8px; align-items: center; margin-top: 5px; }
.ls-ratebox .ls-in { flex: 1; margin-top: 0; } .ls-in-rate input { padding: 0 30px 0 12px; } .ls-in-rate .pc { left: auto; right: 12px; }
.ls-sw2 { display: flex; border-radius: 10px; background: #171b24; padding: 3px; gap: 3px; }
.ls-sw2 button { height: 28px; padding: 0 12px; border-radius: 8px; font-size: 12px; font-weight: 800; color: #aeb4c2; }
.ls-sw2 button.on { background: #e11b14; color: #fff; }
.ls-warn { margin-top: 5px; font-size: 11px; line-height: 1.3; color: #fcd34d; }
.ls-ncd { display: flex; gap: 4px; align-items: center; margin-top: 6px; flex-wrap: wrap; }
.ls-ncd span { font-size: 11px; font-weight: 800; color: #8e95a5; margin-right: 2px; }
.ls-ncd button { height: 28px; padding: 0 9px; border-radius: 8px; background: #171b24; font-size: 12px; font-weight: 700; color: #cfd3de; }
.ls-ncd button.on { background: #e11b14; color: #fff; }
.ls-wk { position: absolute; display: flex; gap: 8px; }
.ls-wk span { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 0 6px; line-height: 1.15; border-radius: 12px; border: 1.5px solid; }
.ls-wk small { font-size: 11px; font-weight: 600; letter-spacing: .03em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.ls-wk b { font-size: 22px; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
.ls-wk .k-price { background: rgba(255,255,255,.1); border-color: rgba(255,255,255,.3); } .ls-wk .k-price small { color: #d6dae4; } .ls-wk .k-price b { color: #fff; }
.ls-wk .k-ins, .ls-wk .k-insTyped { background: rgba(56,189,248,.16); border-color: rgba(56,189,248,.6); } .ls-wk .k-ins small, .ls-wk .k-insTyped small { color: #a5e0fb; } .ls-wk .k-ins b, .ls-wk .k-insTyped b { color: #7dd3fc; }
.ls-wk .k-interest { background: rgba(251,191,36,.15); border-color: rgba(251,191,36,.6); } .ls-wk .k-interest small { color: #fde39a; } .ls-wk .k-interest b { color: #fcd34d; }
.ls-wk .k-total { background: rgba(52,211,153,.18); border-color: rgba(52,211,153,.65); } .ls-wk .k-total small { color: #a7f0d3; } .ls-wk .k-total b { color: #6ee7b7; }
.ls-desk .ls-wk { left: 29px; top: 470px; width: 698px; height: 56px; }
.ls-pstage .ls-wk { left: 20px; top: 664px; width: calc(var(--pw) - 40px); height: 88px; flex-wrap: wrap; gap: 6px; }
.ls-pstage .ls-wk span { flex: 0 0 calc(50% - 3px); height: 41px; } .ls-pstage .ls-wk small { font-size: 10px; } .ls-pstage .ls-wk b { font-size: 18px; }
.ls-desk .ls-tiles { left: 29px; top: 410px; width: 642px; height: 52px; }
.ls-desk .ls-dep { left: 29px; top: 530px; width: 698px; height: 36px; }
.ls-desk .ls-book { top: 570px; }
.ls-desk .ls-ov { left: 12px; top: 64px; width: 725px; height: 470px; }
.ls-desk .ls-bscr { left: 0; top: 56px; width: 749px; height: 554px; padding: 8px 30px; }
.ls-panel { position: absolute; left: 773px; top: 10px; width: 296px; height: 618px; border-radius: 20px; border: 1.5px solid rgba(255,255,255,.14); background: linear-gradient(#10141c, #0b0e15); overflow: hidden; display: flex; flex-direction: column; }
.ls-head { display: flex; align-items: center; gap: 8px; padding: 14px 14px 0 16px; font-size: 13px; flex: none; }
.ls-head .mk { width: 11px; height: 19px; background: #e11b14; transform: skew(-20deg); flex: none; }
.ls-head > b { font-weight: 600; white-space: nowrap; }
.ls-head .conn { height: 23px; padding: 0 8px; border-radius: 12px; background: #0e3a1d; border: 1px solid #1d6b36; color: #6ee08b; font-size: 9.5px; font-weight: 700; display: flex; align-items: center; gap: 4px; white-space: nowrap; }
.ls-head .acts { margin-left: auto; display: flex; gap: 4px; }
.ls-head .acts button { height: 26px; min-width: 26px; padding: 0 4px; border-radius: 8px; display: grid; place-items: center; font-size: 11px; font-weight: 800; }
.ls-head .acts button:hover { background: rgba(255,255,255,.08); }
/* Close: its own 44px red key, apart from the other icons (iPad: a 26px bare icon was missed, owner 2026-12-10) */
.ls .acts .ls-x { width: 44px; height: 44px; min-width: 44px; margin-left: 8px; border-radius: 12px; background: rgba(225,27,20,.2); border: 1px solid rgba(225,27,20,.65); touch-action: manipulation; }
.ls .acts .ls-x:hover, .ls .acts .ls-x:active { background: #e11b14; }
.ls .acts .ls-x svg { width: 20px; height: 20px; }
.ls-head .conn em { display: none; font-style: normal; }
.ls-head { padding-top: 8px; }
.ls-head .acts { align-items: center; }
.ls-tabs { display: grid; grid-template-columns: repeat(3, 1fr); margin: 14px 15px 0; padding: 0; border-radius: 10px; background: #191d27; flex: none; }
.ls-tabs button { height: 33px; font-weight: 600 !important; border-radius: 10px; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 12px; color: #a9afbd; font-weight: 500; position: relative; }
.ls-tabs button.on { background: #252a36; color: #fff; font-weight: 600; }
.ls-tabs button.on::after { content: ""; position: absolute; left: 12px; right: 12px; bottom: 0; height: 2px; border-radius: 1px; background: #9097a6; }
.ls-pbody { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; padding: 0 15px 14px; }
.ls-pbody::-webkit-scrollbar { display: none; }
.ls-sec { display: flex; flex-direction: column; }
.ls-h { font-size: 13.5px; font-weight: 600; margin: 12px 0 6px; }
.ls-sec > .ls-g2:first-child { margin-top: 14px; }
.ls-veh { display: flex; align-items: center; height: 58px; border-radius: 10px; background: #171b24; }
.ls-veh-main { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; gap: 12px; padding: 0 0 0 12px !important; text-align: left; }
.ls-veh .im { width: 84px; height: 42px; overflow: hidden; position: relative; flex: none; border-radius: 6px; }
.ls-veh .im img { width: 100%; height: 100%; object-fit: cover; }
.ls-veh .tx { min-width: 0; line-height: 1.25; }
.ls-veh .tx b { display: block; font-size: 13px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ls-veh .tx span { font-size: 10.5px; color: #9aa1b0; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ls-veh-go { height: 100%; padding: 0 12px !important; }
.ls-g { display: grid; gap: 4px; }
.ls-g2 { grid-template-columns: 1fr 1fr; } .ls-g3 { grid-template-columns: repeat(3, 1fr); } .ls-g4 { grid-template-columns: repeat(4, 1fr); }
.ls-box { min-height: 46px; border-radius: 10px; background: linear-gradient(#1c212c, #161a23) !important; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; font-weight: 700; line-height: 1.15; font-size: 13px; padding: 4px !important; }
.ls-box b { font-size: 15.5px; font-weight: 800; font-variant-numeric: tabular-nums; } .ls-box b small { font-size: 11px; }
.ls-box.row { min-height: 34px; flex-direction: row; font-size: 12.5px; }
.ls-box.on, .ls-chip.on { background: linear-gradient(#e0150f, #a80e0a) !important; border: 1.5px solid #ff6a63 !important; box-shadow: 0 0 10px rgba(255,60,50,.6), 0 0 22px rgba(255,50,40,.32), inset 0 0 0 1px rgba(255,255,255,.1); }
.ls-chip { height: 34px; border-radius: 9px; background: linear-gradient(#1c212c, #161a23) !important; display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 800; }
.ls-chip.sm { font-size: 13px; height: 32px; }
.ls-in { position: relative; display: flex; align-items: center; height: 40px; margin-top: 5px; border-radius: 10px; background: #171b24; border: 1.5px solid transparent; }
.ls-in.on, .ls-in:focus-within { border-color: #e2160f; box-shadow: 0 0 0 3px rgba(226,22,15,.18); }
.ls-in > span { position: absolute; left: 12px; font-size: 12px; font-weight: 800; color: #8e95a5; pointer-events: none; }
.ls-in input { width: 100%; height: 100%; padding: 0 12px 0 42px; border: 0; outline: 0; background: transparent; color: #fff; font-family: inherit; font-weight: 800; font-variant-numeric: tabular-nums; }
.ls-in input::placeholder { color: #6b7280; font-weight: 600; }
.ls-in-sm { height: 34px; }
.ls-in-dep { margin-top: 8px; }
.ls-in-sm input { font-size: max(16px, 14px); }
.ls-rebrow { margin-top: 8px; }
.ls-cols { position: absolute; z-index: 3; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
.ls-cd { width: 24px; height: 24px; padding: 0 !important; border-radius: 50%; border: 2px solid rgba(255,255,255,.28) !important; flex: none; }
.ls-cd.on { border-color: #fff !important; box-shadow: 0 0 0 2px rgba(255,60,50,.9), 0 0 12px rgba(255,60,50,.6); }
.ls-cx { font-size: 12.5px; color: #d5d9e3; display: inline-flex; gap: 6px; align-items: center; }
.ls-cx em { font-style: normal; font-weight: 800; color: #ffd24a; }
.ls-colrow { display: flex; flex-wrap: wrap; gap: 6px; }
.ls-colbtn { height: 32px; padding: 0 10px !important; display: inline-flex !important; align-items: center; gap: 7px; border-radius: 9px; background: linear-gradient(#1c212c, #161a23) !important; border: 1.5px solid rgba(255,255,255,.12) !important; font-size: 12px; font-weight: 700; color: #d5d9e3; }
.ls-colbtn i { width: 14px; height: 14px; border-radius: 50%; border: 1px solid rgba(255,255,255,.35); flex: none; }
.ls-colbtn small { font-size: 11px; font-weight: 800; color: #ffd24a; }
.ls-colbtn.on { border-color: #ff6a63 !important; box-shadow: 0 0 8px rgba(255,60,50,.55); color: #fff; }
.ls-tg { width: 100%; height: 38px; display: flex !important; align-items: center; gap: 12px; padding: 0 10px !important; border-radius: 10px; background: #171b24 !important; font-size: 12.5px; font-weight: 500; text-align: left; }
.ls-tg.card { height: 46px; margin-top: 8px; }
.ls-tg > span { flex: 1; }
.sw { width: 31px; height: 17px; border-radius: 9px; background: #e2160f; position: relative; transition: .2s; flex: none; }
.sw > i { position: absolute; top: 2px; left: 16px; width: 13px; height: 13px; border-radius: 50%; background: #fff; transition: .2s; }
.sw.off { background: #3a4050; } .sw.off > i { left: 2px; }
.ls-btn { display: flex !important; align-items: center; justify-content: center; gap: 10px; width: 100%; font-weight: 700; font-size: 13.5px; margin-top: 7px; }
.ls-btn.red { height: 35px; border-radius: 18px; margin-top: 10px; background: linear-gradient(#e8180f, #bd0f0b) !important; box-shadow: 0 3px 14px rgba(225,25,15,.4); }
.ls-btn.out { height: 33px; border-radius: 17px; border: 1.5px solid rgba(255,255,255,.55) !important; }
.ls-btn.sm { width: auto; flex: none; margin: 0; padding: 0 14px !important; height: 34px; font-size: 12px; }
.ls-qh { display: flex; align-items: center; gap: 6px; margin: 12px 0 6px; font-size: 9px; color: #aab0be; }
.ls-qs { display: flex; gap: 3px; align-items: flex-start; }
.ls-q { flex: 1; min-width: 0; text-align: center; font-size: 8px; line-height: 1.1; font-weight: 700; color: #e7e9ef; }
.ls-q .t { height: 37px; margin-bottom: 4px; border-radius: 9px; overflow: hidden; border: 1px solid rgba(255,255,255,.1); background: #141925; display: flex; align-items: center; justify-content: center; }
.ls-q .t img { width: 100%; height: 100%; object-fit: cover; }
.ls-q .t-compare { background: linear-gradient(135deg, #2a3a5a, #141925); }
.ls-q .t-promo { background: radial-gradient(circle at 60% 70%, #5a2a10, #141925); }
.ls-q.on .t { border: 1.5px solid #ff3a30; box-shadow: 0 0 10px rgba(255,50,40,.5); }
.ls-sc { width: 100%; height: 62px; margin-top: 10px; border-radius: 12px; background: #171b24 !important; display: flex !important; align-items: center; gap: 12px; padding: 0 12px !important; text-align: left; }
.ls-sc.on { outline: 1.5px solid #ff3a30; background: #201317 !important; }
.ls-sc .ic { width: 44px; height: 38px; border-radius: 8px; background: #232938; display: grid; place-items: center; flex: none; }
.ls-sc b { display: block; font-size: 13px; font-weight: 700; } .ls-sc em { display: block; font-style: normal; font-size: 10px; color: #9aa1b0; font-weight: 500; margin-top: 2px; }
.ls-who { display: flex; gap: 8px; align-items: center; margin-top: 10px; }
.ls-who .ls-in { flex: 1; margin: 0; } .ls-who .ls-in input { padding-left: 12px; }
.ls-foot { position: absolute; left: 0; top: 628px; width: 1080px; height: 90px; background: linear-gradient(#0d1018, #090b11); border-top: 1px solid rgba(255,255,255,.06); }
.ls-foot .f { position: absolute; top: 24px; display: flex; gap: 11px; align-items: center; font-size: 10.5px; line-height: 1.3; color: #cfd3de; }
.ls-foot .f:nth-of-type(1) { left: 34px; } .ls-foot .f:nth-of-type(2) { left: 276px; } .ls-foot .f:nth-of-type(3) { left: 513px; }
.ls-foot .f b { display: block; font-size: 11px; font-weight: 700; color: #fff; }
.ls-foot .v { position: absolute; top: 22px; width: 1px; height: 30px; background: rgba(255,255,255,.16); }
.ls-foot .v:nth-of-type(1) { left: 240px; } .ls-foot .v:nth-of-type(2) { left: 477px; }
.ls-foot .ls-logo.big { left: 866px; top: 18px; font-size: 27px; gap: 9px; }
.ls-foot .ls-logo.big b { width: 15px; height: 28px; }
.ls-foot .tagl { position: absolute; left: 902px; top: 51px; font-size: 12px; color: #e8eaf0; font-weight: 500; }
/* ---------- phone ---------- */
.ls-pstage { --pw: 390px; position: absolute; left: 50%; top: 50%; width: 390px; height: 844px; overflow: hidden; background: linear-gradient(180deg, #1b2030 0, #10141d 45%, #0a0d14 100%); }
.ls-pstage .ls-live { left: 16px; top: 16px; height: 26px; font-size: 12px; }
.ls-pstage .ls-spot { left: calc((var(--pw) - 470px) / 2); top: 130px; width: 470px; height: 420px; }
.ls-pstage .ls-floor { left: calc((var(--pw) - 300px) / 2); top: 440px; width: 300px; height: 36px; }
.ls-pstage .ls-hero { left: calc((var(--pw) - 446px) / 2); top: 178px; width: 446px; height: 335px; }
.ls-pstage .ls-hero.ls-photo { left: 20px; top: 220px; width: calc(var(--pw) - 40px); height: 250px; }
.ls-gifts .ls-pstage .ls-hero { height: 240px; }
.ls-gifts .ls-pstage .ls-hero.ls-photo { height: 180px; }
.ls-pstage .ls-contact { left: 16px; top: 52px; }
.ls-pstage .ls-brand { left: 22px; top: 62px; font-size: 13px; }
.ls-pstage .ls-hrv { left: 20px; top: 88px; }
.ls-pstage .ls-tagl { left: 22px; top: 160px; font-size: 12px; letter-spacing: .42em; }
.ls-pstage .ls-uline { left: 22px; top: 184px; width: 44px; }
.ls-pstage .ls-slash { left: 10px; top: 508px; width: 7px; height: 78px; }
.ls-pstage .ls-lbl { left: 28px; top: 498px; font-size: 12px; letter-spacing: .1em; }
.ls-pstage .ls-big { left: 26px; top: 514px; }
.ls-pstage .ls-big .rm { font-size: 22px; } .ls-pstage .ls-big .n { font-size: 58px; } .ls-pstage .ls-big small { font-size: 17px; }
.ls-pstage .ls-opts { position: absolute; left: 20px; right: 20px; bottom: 350px; display: flex; flex-direction: column; gap: 8px; z-index: 3; }
.ls-pstage .ls-opts .ls-cols, .ls-pstage .ls-opts .ls-vars { position: static; width: auto; margin: 0; flex-wrap: wrap; gap: 6px; padding: 0; overflow: visible; }
.ls-pstage .ls-opts .ls-vc { height: 28px; padding: 0 11px !important; font-size: 12px; border-radius: 14px; }
.ls-pstage .ls-opts .ls-vars { display: grid; grid-template-columns: repeat(var(--vcols, 3), minmax(0, 1fr)); }
.ls-pstage .ls-opts .ls-vc { height: auto; min-height: 28px; padding: 4px 8px !important; white-space: normal; line-height: 1.15; text-align: center; overflow-wrap: anywhere; }
.ls-pstage .ls-opts .ls-cols { flex-wrap: nowrap; }
.ls-pstage .ls-opts .ls-cx { flex: 1 1 auto; min-width: 0; white-space: normal; line-height: 1.15; }
.ls-pstage .ls-opts .ls-cd { width: 22px; height: 22px; }
.ls-pstage .ls-tiles { left: 20px; top: 598px; width: calc(var(--pw) - 40px); height: 56px; gap: 7px; }
.ls-pstage .ls-tile .y { font-size: 11px; } .ls-pstage .ls-tile .p { font-size: 19px; } .ls-pstage .ls-tile .p s { font-size: 12px; }
.ls-pstage .ls-badge { font-size: 9px; height: 18px; top: -10px; }
.ls-pstage .ls-dep { left: 20px; top: 760px; width: calc(var(--pw) - 40px); height: 42px; gap: 12px; padding: 0 12px; }
/* Adjustable figures: dashed edge + pencil, tap and retype in place. */
.ls-ed { display: inline-flex; align-items: center; gap: 4px; cursor: text; }
.ls-ed em { font-style: normal; font-size: .72em; font-weight: 800; opacity: .85; }
.ls-ed input { min-width: 1.6em; max-width: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; padding: 0; text-align: center; font-variant-numeric: tabular-nums; }
.ls-ed input::placeholder { color: inherit; opacity: 1; }
.ls-ed .ls-pen { flex: none; opacity: .75; }
.ls-ed:focus-within .ls-pen { opacity: 0; width: 0; }
.ls-wk span.ed { border-style: dashed; cursor: text; }
.ls-wk span.ed:focus-within { border-style: solid; box-shadow: 0 0 0 3px rgba(255,255,255,.18); }
.ls-dep .da.ed, .ls-dep .rb.ed { border: 1.5px dashed rgba(255,255,255,.4); border-radius: 10px; padding: 0 10px; height: 100%; max-height: 30px; display: inline-flex; align-items: center; gap: 6px; flex: none; }
.ls-dep .da.ed .ls-ed, .ls-dep .rb.ed .ls-ed { font-size: 18px; font-weight: 800; gap: 5px; }
.ls-dep .rb.ed { color: #fde68a; border-color: rgba(251,191,36,.65); }
.ls-dep .rb.ed small { font-size: 9px; letter-spacing: .03em; color: #fde39a; font-weight: 700; white-space: nowrap; }
.ls-dep .da.ed:focus-within, .ls-dep .rb.ed:focus-within { border-style: solid; box-shadow: 0 0 0 3px rgba(255,255,255,.16); }
.ls-pstage .ls-dep .w, .ls-pstage .ls-dep .dl small { display: none; }
.ls-pstage .ls-dep { gap: 8px; padding: 0 8px; }
.ls-pstage .ls-dep .dl b { font-size: 15px; }
.ls-pstage .ls-dep .rb.ed { flex-direction: column; gap: 0; padding: 2px 8px; max-height: 36px; line-height: 1.05; min-width: 0; }
.ls-pstage .ls-dep .rb.ed small { font-size: 8.5px; }
.ls-pstage .ls-dep .da.ed, .ls-pstage .ls-dep .rb.ed { max-height: 36px; }
.ls-pstage .ls-dep .da.ed .ls-ed, .ls-pstage .ls-dep .rb.ed .ls-ed { font-size: 16px; }

.ls-pstage .ls-pfs { position: absolute; left: 24px; right: 16px; top: 812px; display: flex; justify-content: space-between; }
.ls-pstage .ls-ft { font-size: 9.5px; gap: 7px; }
.ls-pstage .ls-book { top: 816px; font-size: 13px; }
.ls-pstage .ls-book::before, .ls-pstage .ls-book::after { width: 60px; }
.ls-pstage .ls-book small { display: none; }
.ls-pstage .ls-ov { left: 14px; top: 100px; width: calc(var(--pw) - 28px); max-height: 690px; padding: 22px 20px; }
.ls-pstage .ls-ov h2 { font-size: 26px; } .ls-pstage .ls-ov .row { font-size: 14px; gap: 20px; }
.ls-pstage .ls-ov table { font-size: 12px; } .ls-pstage .ls-ov th { font-size: 9px; } .ls-pstage .ls-ov td { padding: 12px 2px; }
.ls-pstage .ls-ov .gift { flex-direction: column; }
.ls-pstage .ls-bscr { left: 0; top: 56px; width: var(--pw); height: 788px; padding: 6px 20px; }
.ls-pstage .ls-bbig { font-size: 52px; } .ls-pstage .ls-bset { position: static; text-align: left; margin-top: 6px; }
.ls-pstage .ls-bcols { grid-template-columns: 1fr; gap: 4px; }
.ls-pstage .ls-rv { grid-template-columns: 1fr; }

.ls-parea { position: relative; flex: 1; min-height: 0; overflow: hidden; }
/* Contact on the phone stage: a small two-line card top right, clear of the title. */
.ls-pstage .ls-contact { left: auto; right: 14px; top: 12px; height: auto; padding: 6px 12px; border-radius: 12px; flex-direction: column; align-items: flex-end; gap: 1px; font-size: 12px; line-height: 1.2; }
.ls-pstage .ls-contact small { font-size: 8px; }
.ls-mctl { display: flex; flex-direction: column; background: #0a0d14; }
.ls-mctl .ls-head { padding: 12px 12px 0 16px; height: 54px; }
.ls-mbody { flex: 1; min-height: 0; overflow-y: auto; padding: 0 14px 16px; scrollbar-width: none; }
.ls-mbody::-webkit-scrollbar { display: none; }
.ls-mbody .ls-h { font-size: 13px; margin: 14px 0 8px; }
.ls-mbody .ls-g { gap: 8px; }
.ls-mbody .ls-box { min-height: 44px; border-radius: 11px; }
.ls-mbody .ls-box.row { min-height: 42px; font-size: 14px; }
.ls-mbody .ls-chip { height: 42px; border-radius: 11px; }
.ls-mbody .ls-veh { height: 66px; border-radius: 12px; }
.ls-mbody .ls-in { height: 50px; border-radius: 12px; } .ls-mbody .ls-in input { font-size: 22px; }
.ls-mbody .ls-in-sm { height: 42px; } .ls-mbody .ls-in-sm input { font-size: 16px; }
.ls-mbody .ls-tg { height: 46px; font-size: 13px; padding: 0 14px !important; }
.ls-mbody .sw { width: 42px; height: 24px; border-radius: 12px; } .ls-mbody .sw > i { width: 18px; height: 18px; top: 3px; left: 21px; } .ls-mbody .sw.off > i { left: 3px; }
.ls-mbody .ls-btn.red { height: 46px; border-radius: 23px; margin-top: 16px; font-size: 14px; }
.ls-mbody .ls-btn.out { height: 46px; border-radius: 23px; margin-top: 10px; font-size: 14px; }
.ls-mbody .ls-btn.sm { height: 42px; margin: 0; }
.ls-mbody .ls-qh { font-size: 13px; color: #fff; font-weight: 600; margin: 16px 0 8px; }
.ls-mbody .ls-qs { gap: 8px; overflow-x: auto; }
.ls-mbody .ls-q { flex: none; width: 76px; font-size: 9.5px; }
.ls-mbody .ls-q .t { height: 50px; border-radius: 10px; margin-bottom: 5px; }
.ls-nav { flex: none; height: calc(70px + env(safe-area-inset-bottom)); padding-bottom: calc(10px + env(safe-area-inset-bottom)); display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; background: linear-gradient(#0d1018, #090b11); border-top: 1px solid rgba(255,255,255,.08); }
.ls-nav button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 10px; font-weight: 600; color: #8e95a5 !important; position: relative; }
.ls-nav button.on { color: #fff !important; }
.ls-nav button.on::before { content: ""; position: absolute; top: 0; width: 34px; height: 3px; border-radius: 2px; background: #e2160f; }
.ls-nav button.go { color: #fff !important; flex-direction: row; gap: 6px; font-size: 15px; font-weight: 800; margin: 10px 10px 4px; border-radius: 14px; background: linear-gradient(#e8180f, #bd0f0b) !important; box-shadow: 0 3px 14px rgba(225,25,15,.4); }
.ls-nav button:first-child { flex-direction: row; gap: 6px; font-size: 15px; font-weight: 800; color: #fff !important; margin: 10px 10px 4px; border-radius: 14px; background: #1a1f2b !important; }
.ls-nav button:disabled { opacity: .35; pointer-events: none; }
/* Phone top bar: Car | Budget | Docs (Classic's three screens) + language, settings, end. */
.ls-ptop { flex: none; display: flex; align-items: center; gap: 8px; height: 52px; padding: 0 8px 0 14px; background: #0a0d14; border-bottom: 1px solid rgba(255,255,255,.06); }
.ls-ptop .mk { width: 10px; height: 18px; background: #e11b14; transform: skew(-20deg); flex: none; }
.ls-seg { display: flex; flex: 1; min-width: 0; padding: 3px; border-radius: 12px; background: #191d27; }
.ls-seg button { flex: 1; min-width: 0; height: 32px; border-radius: 9px; font-size: 13px; font-weight: 700; color: #a9afbd !important; white-space: nowrap; }
.ls-seg button.on { background: linear-gradient(#e0150f, #a80e0a) !important; color: #fff !important; }
.ls-ptop .acts { display: flex; gap: 2px; flex: none; }
.ls-ptop .acts .ls-x { height: 40px; min-width: 40px; width: 40px; margin-left: 4px; }
.ls-ptop .acts button { height: 36px; min-width: 34px; border-radius: 9px; display: grid; place-items: center; font-size: 12px; font-weight: 800; }
/* Phone controls: a panel that slides up UNDER the stage; the stage shrinks above it. */
.ls-sheet { flex: none; height: 52%; display: flex; flex-direction: column; background: #0d1018; border-top: 1px solid rgba(255,255,255,.12); border-radius: 18px 18px 0 0; box-shadow: 0 -10px 30px rgba(0,0,0,.5); animation: ls-up .22s ease-out both; }
@keyframes ls-up { from { transform: translateY(30px); opacity: 0; } to { transform: none; opacity: 1; } }
.ls-shh { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 12px 12px 2px 16px; }
.ls-shh b { font-size: 15px; font-weight: 800; }
.ls-shx { display: flex !important; align-items: center; gap: 6px; height: 34px; padding: 0 12px !important; border-radius: 17px; background: #1f2430 !important; font-size: 13px; font-weight: 700; }
.ls-shx svg { width: 13px; height: 13px; }
/* Close on every scene over the stage. */
.ls-ovx { position: absolute; top: 14px; right: 14px; z-index: 2; width: 38px; height: 38px; border-radius: 50%; background: #262b38 !important; display: grid !important; place-items: center; }
.ls-ov h2 { padding-right: 44px; }
/* The rebate: a bright sticker beside the model name, the one loud thing on the stage. */
.ls-rbadge { position: absolute; z-index: 4; display: flex; flex-direction: column; align-items: flex-start; padding: 5px 13px 6px; border-radius: 12px; background: linear-gradient(160deg, #fff25a, #ffc400); color: #111; transform: rotate(-4deg); box-shadow: 0 0 0 3px rgba(255,214,0,.28), 0 0 26px rgba(255,200,0,.55), 0 6px 14px rgba(0,0,0,.4); line-height: 1; white-space: nowrap; animation: ls-pop .5s cubic-bezier(.2,1.6,.4,1) both; }
.ls-rbadge small { font-size: 10px; font-weight: 900; letter-spacing: .18em; }
.ls-rbadge b { font-size: 26px; font-weight: 900; letter-spacing: -.01em; font-variant-numeric: tabular-nums; margin-top: 2px; }
.ls-rbadge b s { text-decoration: none; font-size: 14px; margin-right: 3px; }
@keyframes ls-pop { from { transform: rotate(-4deg) scale(.6); opacity: 0; } to { transform: rotate(-4deg) scale(1); opacity: 1; } }
.ls-desk .ls-rbadge { padding: 7px 16px 8px; } .ls-desk .ls-rbadge small { font-size: 12px; } .ls-desk .ls-rbadge b { font-size: 34px; } .ls-desk .ls-rbadge b s { font-size: 17px; }
.ls-steps { display: grid; grid-template-columns: 1fr 1.4fr; gap: 8px; margin-top: 8px; }
.ls-steps .ls-btn { margin: 0; height: 36px; border-radius: 18px; gap: 6px; }
.ls-pstage .ls-bset { cursor: pointer; text-decoration: underline dotted rgba(255,255,255,.35); text-underline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .ls-hero, .ls-carcrop, .ls-ov, .ls-rbadge, .ls-sheet { animation: none; } }
`;
