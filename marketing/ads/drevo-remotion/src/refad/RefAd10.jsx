// REFAD-10 (owner, 2026-12-16): "replicate the first 10 seconds, exactly as the video, but use our colours,
// red and white and black". The reference ad's opening, move for move (breakdown: Claude Doc "Reference ad
// breakdown: motion and style study"), with Drevo's own screens and words:
//   0.0  a typed line on a dark world ("Halaman Drevo anda", Drevo in red), red light low right
//   1.1  the owner's own mini page rises out of the floor leaning back, flattens, the camera pans down
//   2.8  a big pointing hand comes up, taps Promosi; the REAL brand deals wizard pops over a dimmed page
//   3.7  the camera pushes into the wizard; the rebate and a line are typed fast, the hand taps Save
//   6.0  the wizard goes, the camera zooms hard (colour fringe) into the new X90 offer on the page's board
//        while views and WhatsApp taps climb faster and faster (sample numbers, labelled Contoh data)
//   8.8  the page blurs away; the closing line builds word by word, grey to white, centred
// Screens: page-top.png = drevo.my/s/airymotors (cloud browser, orange accents recoloured Drevo red);
// board-*.png and wizard-*.png = the real components at 3x on his own offers (harness/refad.cjs).
// Nothing typed here is saved anywhere. Frames: ./timeline.json (the sound reads it too).
import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, spring, staticFile, useCurrentFrame, Easing } from 'remotion';
import TL from './timeline.json';
import '../ui.jsx'; // loads Outfit before the first frame

const RED = '#dc2626';
const FONT = 'Outfit, system-ui, sans-serif';
const M = TL.marks;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
// Owner, 2026-12-16: "too linear… no jump and bounce… too sharp… slow, fast, slow". So every move eases in AND
// out (an S curve, never a straight ramp), things that arrive land on a spring with a small overshoot, and the
// hand travels in curved arcs.
const glide = Easing.bezier(0.45, 0, 0.2, 1);              // slow, fast, slow
// spring from 0 to 1 starting at frame `at`; lower damping = more bounce
const sp = (f, at, damping = 14, stiffness = 110, mass = 1) => (f < at ? 0 : spring({ frame: f - at, fps: 30, config: { damping, stiffness, mass } }));
const hand = Easing.bezier(0.5, 0, 0.25, 1);
const out = Easing.bezier(0.16, 1, 0.3, 1);
const lerp = (f, a, b, from, to, e = glide) => interpolate(f, [a, b], [from, to], { ...clamp, easing: e });
const R = (p) => staticFile(`real/refad/${p}`);

// ---------- the page plate (page px: page-top.png is 1340 x 672; the board sits under the section menu) ----------
const PW = 1340;
const BOARD = { x: 104, y: 700, w: 1138, k: 1138 / 1144 };          // board css px -> page px
const BEFORE_H = 623 * BOARD.k, AFTER_H = 632 * BOARD.k;
const PH = BOARD.y + AFTER_H + 90;
const PROMOSI = { x: 292, y: 645 };                                  // the "Promosi" item of the section menu
const card = { x: BOARD.x, y: BOARD.y + 177.2 * BOARD.k, w: 1144 * BOARD.k, h: 418.6 * BOARD.k };

// Camera: page point (fx, fy) at the frame centre, scale s.
const camAt = (f) => {
  let s = 1.2, fx = 670, fy = 360;
  fy = 360 + (700 - 360) * sp(f, M.flat - 10, 20, 46);
  if (f >= M.exit) {
    const k = sp(f, M.zoomCard, 11, 70);                      // rushes in, overshoots a little, settles
    s = 1.2 + k * 1.35 + lerp(f, M.zoomCard + 22, M.statement + 10, 0, 0.18, Easing.inOut(Easing.sin));
    fx = 670 + k * (380 - 670);
    fy = 700 + k * (card.y + 150 - 700);
  }
  return { s, fx, fy };
};
const toScreen = (f, x, y) => { const c = camAt(f); return { x: 960 + (x - c.fx) * c.s, y: 540 + (y - c.fy) * c.s }; };

// ---------- the wizard (css px 430 x 980, stills at 3x) ----------
const WZ = { w: 430, h: 980 };
const SAVE = { x: 20, y: 908, w: 390, h: 54 };
const wizAt = (f) => {
  // scale = screen px per css px; (cx, cy) css point at the frame centre
  const pop = Math.min(1, lerp(f, M.pop, M.pop + 4, 0, 1, Easing.out(Easing.quad)));
  let sc = 0.7755 * (0.82 + 0.18 * sp(f, M.pop, 9, 190));
  let cy = 490;
  const zin = sp(f, M.zoomIn, 15, 75);
  sc = sc + zin * (1.85 - 0.7755);
  cy = 490 + zin * (380 - 490);                                   // on the rebate field
  const toLine = sp(f, TL.keys[3] - 1, 16, 95);               // glide down to the line as the rebate is done
  cy = cy + toLine * (690 - 380);
  const down = sp(f, M.typed - 3, 16, 100);                    // back a little to show Save
  cy = cy + down * (790 - 690);
  sc = sc - down * (1.85 - 1.55);
  const gone = lerp(f, M.exit, M.exit + 10, 0, 1, Easing.in(Easing.back(1.8)));   // a little lift, then away
  return { sc: sc * (1 - 0.12 * gone), cx: 215, cy, op: pop * (1 - Math.max(0, Math.min(1, gone))), gone: Math.max(0, Math.min(1, gone)) };
};
const wizToScreen = (f, x, y) => { const w = wizAt(f); return { x: 960 + (x - w.cx) * w.sc, y: 540 + (y - w.cy) * w.sc }; };

// ---------- the dark world: near black, red light low right, faint red at the left edge, slow drift ----------
const World = ({ f }) => {
  const t = f / TL.fps;
  return (
    <AbsoluteFill style={{ background: '#050506' }}>
      <AbsoluteFill style={{ background: [
        `radial-gradient(${900 + Math.sin(t * 0.8) * 60}px 620px at ${1640 + Math.sin(t * 0.6) * 70}px ${1010 + Math.cos(t * 0.5) * 40}px, rgba(220,38,38,0.55), rgba(127,29,29,0.22) 45%, transparent 72%)`,
        `radial-gradient(260px 700px at -40px ${560 + Math.sin(t * 0.7) * 80}px, rgba(220,38,38,0.22), transparent 75%)`,
        'linear-gradient(180deg, #030304 0%, #070708 60%, #0d0708 100%)',
      ].join(',') }} />
    </AbsoluteFill>
  );
};

// Light bars at the frame's sides while the page is up (the reference's green bars, in red).
const Bars = ({ f }) => {
  const o = lerp(f, M.rise + 6, M.flat, 0, 1) * (1 - lerp(f, M.statement, M.statement + 12, 0, 1));
  const bar = (left) => ({ position: 'absolute', top: 180, height: 720, width: 70, left, borderRadius: 40, opacity: o * 0.55,
    background: 'linear-gradient(180deg, transparent, rgba(239,68,68,0.55) 35%, rgba(220,38,38,0.35) 65%, transparent)', filter: 'blur(28px)' });
  return <><div style={bar(-20)} /><div style={bar(1870)} /></>;
};

// ---------- measured text (for lines that re-centre as words arrive) ----------
let ctx;
const width = (txt, size, weight) => {
  if (typeof document === 'undefined') return txt.length * size * 0.5;
  ctx = ctx || document.createElement('canvas').getContext('2d');
  ctx.font = `${weight} ${size}px ${FONT}`;
  return ctx.measureText(txt).width;
};

// 0.0: "Halaman Drevo anda", built word by word, re-centring as it grows. "anda" ghosts in grey, flashes red, settles white.
const Opener = ({ f }) => {
  const size = 66, gap = width(' ', size, 500);
  const words = [['Halaman', '#fff'], ['Drevo', RED], ['anda', null]];
  const at = TL.marks.words;
  const ws = words.map(([w]) => width(w, size, 500));
  const shown = (i) => lerp(f, at[i], at[i] + 7, 0, 1, glide);
  const total = ws.reduce((a, w, i) => a + w * shown(i) + (i ? gap * shown(i) : 0), 0);
  const hide = lerp(f, M.flat - 4, M.flat + 4, 1, 0);
  let x = 960 - total / 2;
  return (
    <AbsoluteFill style={{ opacity: hide }}>
      {words.map(([w, c], i) => {
        const k = shown(i);
        const left = x + (i ? gap * k : 0); x = left + ws[i] * k;
        let color = c;
        if (!c) color = f < at[2] + 4 ? '#5b5b61' : f < at[2] + 7 ? RED : '#ffffff';
        return <span key={w} style={{ position: 'absolute', left, top: 540 - size * 0.62, fontFamily: FONT, fontWeight: 500, fontSize: size, color, opacity: Math.min(1, k * 1.6), transform: `translateY(${(1 - sp(f, at[i], 9, 170)) * 26}px) scale(${0.9 + 0.1 * sp(f, at[i], 9, 170)})`, transformOrigin: '50% 80%', whiteSpace: 'pre' }}>{w}</span>;
      })}
    </AbsoluteFill>
  );
};

// ---------- the counters chip (sample numbers: the dashboard counts views and WhatsApp taps per car) ----------
const count = (f, to) => Math.round(to * Math.pow(lerp(f, M.countFrom, M.countTo, 0, 1, Easing.linear), 2.2));
const Counters = ({ f }) => {
  const o = lerp(f, M.countFrom - 6, M.countFrom + 2, 0, 1);
  const row = { display: 'flex', alignItems: 'center', gap: 7, fontFamily: FONT, color: '#fff' };
  const big = { fontWeight: 700, fontSize: 23, fontVariantNumeric: 'tabular-nums', minWidth: 46, textAlign: 'right' };
  return (
    <div style={{ position: 'absolute', left: 432, top: card.y + 30, width: 262, padding: '10px 14px', borderRadius: 12, opacity: o,
      background: 'rgba(20,21,25,0.86)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 20px 40px -18px rgba(0,0,0,0.8)', display: 'grid', gap: 5 }}>
      <div style={row}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" fill={RED} stroke="none" /></svg>
        <span style={big}>{count(f, TL.views).toLocaleString('en-MY')}</span><span style={{ fontSize: 14.5, color: 'rgba(255,255,255,0.72)' }}>tontonan</span>
      </div>
      <div style={row}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z" /><circle cx="12" cy="11.5" r="2.2" fill={RED} stroke="none" /></svg>
        <span style={big}>{count(f, TL.taps)}</span><span style={{ fontSize: 14.5, color: 'rgba(255,255,255,0.72)' }}>ketukan WhatsApp</span>
      </div>
      <span style={{ fontFamily: FONT, fontSize: 9.5, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)' }}>Contoh data</span>
    </div>
  );
};

// ---------- the page plate: rises leaning back, flattens, the camera pans; dims and blurs under the wizard ----------
const Page = ({ f }) => {
  if (f < M.rise) return null;
  const c = camAt(f);
  const r = sp(f, M.rise, 13, 62, 1.1);
  const lift = (1 - r) * 1150, tilt = (1 - r) * 38;
  const v = Math.abs(r - sp(f - 1, M.rise, 13, 62, 1.1));
  const riseBlur = v * 60;
  const wz = wizAt(f);
  const under = Math.max(lerp(f, M.pop, M.pop + 10, 0, 1, glide) * (1 - wz.gone), 0);
  const outro = lerp(f, M.statement - 2, M.statement + 16, 0, 1, glide);
  // colour fringe while the camera rushes in (strength follows the zoom speed)
  const ds = Math.abs(camAt(f).s - camAt(f - 1).s);
  const ca = Math.min(14, ds * 110);
  const after = f >= M.exit;
  return (
    <AbsoluteFill style={{ perspective: 1900, perspectiveOrigin: '50% 30%' }}>
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <filter id="ca" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
          <feOffset in="r" dx={-ca} dy={-ca * 0.4} result="ro" />
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="gb" />
          <feOffset in="gb" dx={ca} dy={ca * 0.4} result="gbo" />
          <feBlend in="ro" in2="gbo" mode="screen" />
        </filter>
      </svg>
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${lift}px) rotateX(${tilt}deg)`, transformOrigin: '50% 100%',
        filter: [ca > 0.3 ? 'url(#ca)' : '', riseBlur > 0.2 ? `blur(${riseBlur}px)` : '', under > 0 ? `blur(${under * 7}px) brightness(${1 - under * 0.5})` : '',
          outro > 0 ? `blur(${outro * 18}px) brightness(${1 - outro * 0.62})` : '', ca > 0.3 ? `blur(${ca * 0.12}px)` : ''].filter(Boolean).join(' ') || 'none' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: PW, height: PH, transformOrigin: '0 0',
          transform: `translate(${960 - c.fx * c.s}px, ${540 - c.fy * c.s}px) scale(${c.s})`,
          background: '#0b0c0e', borderRadius: 22, overflow: 'hidden', boxShadow: '0 0 0 1px rgba(255,255,255,0.07), 0 60px 120px -30px rgba(0,0,0,0.9)' }}>
          <Img src={R('page-top.png')} style={{ position: 'absolute', left: 0, top: 0, width: PW, height: 672 }} />
          <div style={{ position: 'absolute', left: 0, top: 672, width: PW, height: 30, background: 'linear-gradient(#0b0c0e, #0b0c0e)' }} />
          <Img src={R(after ? 'board-after.png' : 'board-before.png')} style={{ position: 'absolute', left: BOARD.x, top: BOARD.y, width: BOARD.w, height: after ? AFTER_H : BEFORE_H }} />
          {after && <Counters f={f} />}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- the wizard pop-over ----------
const Wizard = ({ f }) => {
  if (f < M.pop || f > M.exit + 10) return null;
  const w = wizAt(f);
  const n = TL.keys.filter((k) => k <= f).length;
  const src = R(`wizard-${String(n).padStart(2, '0')}.png`);
  const left = 960 - w.cx * w.sc, top = 540 - w.cy * w.sc;
  const press = f < M.click2 ? 0 : f < M.click2 + 3 ? lerp(f, M.click2, M.click2 + 3, 0, 1, Easing.out(Easing.quad)) : 1 - sp(f, M.click2 + 3, 8, 260);
  return (
    <AbsoluteFill style={{ opacity: w.op }}>
      <div style={{ position: 'absolute', left, top, width: WZ.w * w.sc, height: WZ.h * w.sc, borderRadius: 30 * w.sc, overflow: 'hidden',
        boxShadow: '0 0 0 1px rgba(255,255,255,0.09), 0 50px 110px -20px rgba(0,0,0,0.9), 0 0 120px -30px rgba(220,38,38,0.45)' }}>
        <Img src={src} style={{ width: '100%', height: '100%', display: 'block' }} />
        {f >= M.click2 && f < M.exit + 10 && (
          <div style={{ position: 'absolute', left: SAVE.x * w.sc, top: SAVE.y * w.sc, width: SAVE.w * w.sc, height: SAVE.h * w.sc,
            backgroundImage: `url(${R('wizard-final.png')})`, backgroundSize: `${WZ.w * w.sc}px ${WZ.h * w.sc}px`, backgroundPosition: `${-SAVE.x * w.sc}px ${-SAVE.y * w.sc}px`,
            transform: `scale(${1 - 0.1 * press})`, borderRadius: 999, boxShadow: `0 0 0 ${3 * w.sc}px rgba(11,12,14,0.9)` }} />
        )}
      </div>
    </AbsoluteFill>
  );
};

// ---------- the pointing hand: fixed size over every zoom, glides with a dip, idles, shrinks on a tap ----------
const HAND = 'M11 2c1.7 0 3 1.3 3 3v8.5c.6-.6 1.4-1 2.3-1 1.3 0 2.4.8 2.8 1.9.5-.4 1.2-.7 1.9-.7 1.4 0 2.5.9 2.9 2.2.5-.3 1-.4 1.6-.4 1.7 0 3 1.3 3 3v6c0 5-4 9-9 9h-3c-3 0-5.2-1.2-7-3.2l-5.1-5.7c-1.2-1.3-1.1-3.2.2-4.3 1.2-1 3-.9 4.1.3L8 20V5c0-1.7 1.3-3 3-3z';
const Cursor = ({ f }) => {
  if (f < M.cursorIn || f > M.statement + 8) return null;
  const promosi = toScreen(M.click1, PROMOSI.x, PROMOSI.y);
  const save = wizToScreen(M.click2, SAVE.x + SAVE.w * 0.5, SAVE.y + SAVE.h * 0.55);
  const legs = [
    { a: M.cursorIn, b: M.click1 - 1, from: { x: 1480, y: 1230 }, to: promosi },
    { a: M.pop + 6, b: M.pop + 18, to: { x: 1330, y: 690 } },
    { a: M.typed - 2, b: M.click2 - 1, to: save },
    { a: M.exit + 2, b: M.exit + 16, to: { x: 2080, y: 1320 } },   // leaves the frame, as in the reference
  ];
  let p = legs[0].from, prev = legs[0].from;
  for (const L of legs) {
    const from = L.from || prev;   // each move starts where the last one aimed, not mid-swing
    prev = L.to;
    if (f < L.a) break;
    const k = lerp(f, L.a, L.b, 0, 1, hand);
    const dx = L.to.x - from.x, dy = L.to.y - from.y, d = Math.hypot(dx, dy) || 1;
    // the arc: bow out sideways (perpendicular to the path), most in the middle of the move
    const bow = Math.sin(k * Math.PI) * Math.min(160, d * 0.22);
    // the landing: run a touch past the target and swing back
    const t = Math.max(0, f - L.b);
    const over = f > L.b ? Math.exp(-t / 3.2) * Math.sin(t * 0.9) * Math.min(14, d * 0.03) : 0;
    p = { x: from.x + dx * k + (-dy / d) * bow + (dx / d) * over, y: from.y + dy * k + (dx / d) * bow + (dy / d) * over };
    if (f <= L.b) break;
  }
  // idle drift
  p = { x: p.x + Math.sin(f / 9) * 3, y: p.y + Math.cos(f / 11) * 3 };
  const tap = (at) => (f < at - 1 ? 1 : f < at + 2 ? 1 - 0.28 * lerp(f, at - 1, at + 2, 0, 1, Easing.out(Easing.quad)) : 0.72 + 0.28 * sp(f, at + 2, 7, 230));
  const s = Math.min(tap(M.click1), tap(M.click2));
  const fade = 1 - lerp(f, M.statement, M.statement + 6, 0, 1);
  return (
    <svg width="112" height="124" viewBox="0 0 32 36" style={{ position: 'absolute', left: p.x - 11 * 3.5, top: p.y - 2 * 3.45, opacity: fade,
      transform: `scale(${s})`, transformOrigin: '35% 6%', filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.55))', overflow: 'visible' }}>
      <path d={HAND} fill="#fff" stroke="#7f1d1d" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M14 13.5v5M19.1 14.4v4.6M23.9 16.7v3.3" stroke="#7f1d1d" strokeWidth="1.3" strokeLinecap="round" fill="none" />
    </svg>
  );
};

// ---------- 8.8: the closing line, word by word, rising from grey to white, re-centring ----------
const Statement = ({ f }) => {
  if (f < M.statement) return null;
  const size = 92, gap = width(' ', size, 700);
  const words = TL.statementWords;
  const ws = words.map((w) => width(w, size, 700));
  const shown = (i) => lerp(f, M.statement + i * TL.wordEvery, M.statement + i * TL.wordEvery + 8, 0, 1, glide);
  const pop = (i) => sp(f, M.statement + i * TL.wordEvery, 9, 160);
  const total = ws.reduce((a, w, i) => a + (w + (i ? gap : 0)) * shown(i), 0);
  let x = 960 - total / 2;
  const pull = lerp(f, M.statement, M.end, 1.06, 1, Easing.inOut(Easing.sin));
  return (
    <AbsoluteFill style={{ transform: `scale(${pull})` }}>
      {words.map((w, i) => {
        const k = shown(i);
        const left = x + (i ? gap * k : 0); x = left + ws[i] * k;
        const c = Math.round(110 + 145 * lerp(f, M.statement + i * TL.wordEvery + 2, M.statement + i * TL.wordEvery + 9, 0, 1, Easing.linear));
        return <span key={w} style={{ position: 'absolute', left, top: 540 - size * 0.62, fontFamily: FONT, fontWeight: 700, fontSize: size, letterSpacing: '-0.02em',
          color: `rgb(${c},${c},${c})`, opacity: Math.min(1, k * 1.5), transform: `translateY(${(1 - pop(i)) * 40}px) scale(${0.86 + 0.14 * pop(i)})`, transformOrigin: '50% 85%', filter: `blur(${Math.max(0, 1 - k) * 6}px)`, whiteSpace: 'pre' }}>{w}</span>;
      })}
    </AbsoluteFill>
  );
};

export const REFAD_DUR = TL.dur;
export const RefAd10 = ({ audio = true }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#050506', overflow: 'hidden' }}>
      <World f={f} />
      <Opener f={f} />
      <Bars f={f} />
      <Page f={f} />
      <Wizard f={f} />
      <Statement f={f} />
      <Cursor f={f} />
      {audio && <Audio src={staticFile('audio/refad-ms.wav')} />}
    </AbsoluteFill>
  );
};
