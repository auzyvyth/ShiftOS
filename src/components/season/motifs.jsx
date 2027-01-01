// The festive drawings (plain SVG, no image files): lanterns and clouds for Chinese New Year, ketupat and
// pelita flames for Hari Raya, plus the waves, gate, stage, bursts and flourishes both share.
// Used by FestiveHomeHero.jsx, FestiveDeals.jsx and the /deals banners. Motion lives in festive.css.
import React from 'react';

const GOLD = '#f4c85a';
const GOLD2 = '#d9a441';
const abs = (style, delay = 0) => ({ position: 'absolute', animationDelay: `${delay}s`, pointerEvents: 'none', ...style });

function Lantern({ style, delay, w = 46 }) {
  return (
    <svg className="fs-sway" viewBox="0 0 60 124" width={w} height={Math.round((w * 124) / 60)} aria-hidden="true" style={abs(style, delay)}>
      <path d="M30 0C27 8 33 14 30 24" stroke={GOLD} strokeWidth="1.5" fill="none" />
      <path d="M18 30C20 22 40 22 42 30Z" fill={GOLD} />
      <path d="M30 29C47 29 58 41 58 56C58 71 47 83 30 83C13 83 2 71 2 56C2 41 13 29 30 29Z" fill="#e3132e" stroke={GOLD} strokeWidth="2" />
      <path d="M30 29C16 40 16 72 30 83M30 29C44 40 44 72 30 83M30 29C4 36 4 76 30 83M30 29C56 36 56 76 30 83" stroke={GOLD} strokeWidth="1" fill="none" />
      <path d="M18 82C22 90 38 90 42 82Z" fill={GOLD} />
      <path d="M30 88C28 98 22 104 24 120M30 88C31 100 30 108 30 124M30 88C32 98 38 104 36 120" stroke={GOLD} strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

const Weave = () => (
  <>
    <path d="M30 30Q33 31 56 54Q60 58 56 62L34 84Q30 88 26 84L4 62Q0 58 4 54L27 31Q30 29 30 30Z" fill="#d8b23a" stroke="#fff0b8" strokeWidth="2" />
    <path d="M12 46L40 74M21 37L49 65M39 37L11 65M48 46L20 74" stroke="#7a5a0c" strokeWidth="3" fill="none" strokeLinecap="round" />
  </>
);

function Ketupat({ style, delay, w = 46 }) {
  return (
    <svg className="fs-sway" viewBox="0 0 60 124" width={w} height={Math.round((w * 124) / 60)} aria-hidden="true" style={abs(style, delay)}>
      <path d="M30 0C27 10 33 18 30 30" stroke={GOLD} strokeWidth="1.5" fill="none" />
      <Weave />
      <path d="M30 86C20 98 32 108 20 122M30 86C40 98 28 108 40 122" stroke={GOLD} strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// The thing that hangs from the top: a lantern at CNY, a ketupat at Raya.
export const Hanging = ({ season, ...p }) => (season === 'raya' ? <Ketupat {...p} /> : <Lantern {...p} />);

export function KetupatIcon({ size = 56 }) {
  return <svg viewBox="0 28 60 60" width={size} height={size} aria-hidden="true"><Weave /></svg>;
}

// Low decoration at the sides: auspicious clouds at CNY, a row of pelita flames at Raya.
export function Drift({ season, style, w = 110 }) {
  if (season === 'raya') {
    return (
      <svg viewBox="0 0 120 60" width={w} height={w / 2} aria-hidden="true" style={abs(style)}>
        {[[24, 26], [60, 12], [96, 30]].map(([x, y]) => (
          <g key={x}>
            <path className="fs-twinkle" style={{ transformOrigin: `${x}px ${y}px` }} d={`M${x} ${y - 12}C${x + 8} ${y - 3} ${x + 7} ${y + 5} ${x} ${y + 6}C${x - 7} ${y + 5} ${x - 8} ${y - 3} ${x} ${y - 12}Z`} fill="#ffb020" />
            <path d={`M${x} ${y - 4}C${x + 4} ${y} ${x + 3} ${y + 4} ${x} ${y + 4}C${x - 3} ${y + 4} ${x - 4} ${y} ${x} ${y - 4}Z`} fill="#fff3c4" />
            <path d={`M${x - 13} ${y + 8}Q${x} ${y + 20} ${x + 13} ${y + 8}Z`} fill={GOLD} />
            <path d={`M${x} ${y + 15}V60`} stroke={GOLD2} strokeWidth="3" fill="none" />
          </g>
        ))}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 60" width={w} height={w / 2} aria-hidden="true" style={abs(style)}>
      <g stroke={GOLD} strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M8 46C2 34 14 24 25 30C24 14 46 8 54 21C60 4 92 8 90 28C104 21 118 34 108 46C92 54 30 54 8 46Z" />
        <path d="M25 30C38 30 40 46 29 45C22 44 22 36 29 37" />
        <path d="M54 21C68 22 72 41 59 42C50 42 50 31 58 32" />
        <path d="M90 28C80 30 76 43 87 44C94 44 95 36 88 37" />
      </g>
    </svg>
  );
}

export function Sparkle({ style, delay, w = 16 }) {
  return (
    <svg className="fs-twinkle" viewBox="0 0 24 24" width={w} height={w} aria-hidden="true" style={abs(style, delay)}>
      <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="#ffe293" />
    </svg>
  );
}

const pt = (r, t) => `${(50 + r * Math.cos(t)).toFixed(1)} ${(50 + r * Math.sin(t)).toFixed(1)}`;
const RAYS = Array.from({ length: 16 }, (_, i) => (2 * Math.PI * i) / 16);

export function Burst({ style, delay }) {
  return (
    <svg className="fs-twinkle" viewBox="0 0 100 100" aria-hidden="true" style={abs(style, delay)}>
      <path d={RAYS.map((a) => `M${pt(10, a)}Q${pt(30, a)} ${pt(42, a + 0.28)}`).join('')} stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" fill="none" />
      {RAYS.map((a) => <circle key={a} cx={50 + 47 * Math.cos(a + 0.36)} cy={50 + 47 * Math.sin(a + 0.36)} r="1.7" fill="#ffe293" />)}
    </svg>
  );
}

export function Crescent({ style, w = 34 }) {
  return (
    <svg viewBox="0 0 40 40" width={w} height={w} aria-hidden="true" style={abs(style)}>
      <path d="M25 3C14 5 6 13 6 22C6 31 14 37 23 37C29 37 34 34 37 29C33 31 29 32 25 31C17 30 13 24 13 18C13 11 18 6 25 3Z" fill="#ffe293" />
    </svg>
  );
}

// Behind the hero car: a moon gate at CNY, a mihrab arch at Raya.
export function Gate({ season, className }) {
  if (season === 'raya') {
    const inner = 'M40 300V154C40 108 76 88 108 77C134 68 145 54 150 36C155 54 166 68 192 77C224 88 260 108 260 154V300';
    return (
      <svg className={className} viewBox="0 0 300 300" aria-hidden="true">
        <path d="M22 300V150C22 96 62 72 100 60C130 50 145 32 150 6C155 32 170 50 200 60C238 72 278 96 278 150V300" fill="none" stroke={GOLD} strokeWidth="5" />
        <path d={`${inner}Z`} style={{ fill: 'var(--fs-gate)' }} />
        <path d={inner} fill="none" stroke={GOLD2} strokeWidth="1.5" strokeDasharray="2 8" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 300 300" aria-hidden="true">
      <circle cx="150" cy="150" r="148" fill="none" stroke={GOLD2} strokeWidth="1.5" />
      <circle cx="150" cy="150" r="138" fill="none" stroke={GOLD} strokeWidth="5" />
      <circle cx="150" cy="150" r="128" style={{ fill: 'var(--fs-gate)' }} />
      <circle cx="150" cy="150" r="104" fill="none" stroke={GOLD} strokeWidth="1" strokeDasharray="2 8" />
    </svg>
  );
}

export function Stage() {
  return (
    <svg className="fs-stage" viewBox="0 0 320 44" aria-hidden="true">
      <ellipse cx="160" cy="22" rx="158" ry="19" style={{ fill: 'var(--fs-stage)' }} stroke={GOLD} strokeWidth="2" />
      <ellipse cx="160" cy="19" rx="132" ry="12" fill="none" stroke={GOLD2} strokeWidth="1" />
    </svg>
  );
}

// The wavy edges between a festive block and what is around it.
export function WaveTop() {
  return (
    <svg className="fs-wave fs-wave--top" viewBox="0 0 390 30" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 0H390V6C330 30 265 30 195 14S60 0 0 22Z" fill="currentColor" />
      <path d="M390 6C330 30 265 30 195 14S60 0 0 22" fill="none" stroke={GOLD} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function WaveBottom({ color }) {
  return (
    <svg className="fs-wave fs-wave--bottom" viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true" style={{ color }}>
      <path d="M0 18C55 42 130 40 195 22S335 -2 390 22V40H0Z" fill="currentColor" />
      <path d="M0 18C55 42 130 40 195 22S335 -2 390 22" fill="none" stroke={GOLD} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Flourish({ flip, w = 46 }) {
  return (
    <svg viewBox="0 0 60 20" width={w} height={w / 3} aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M58 10C40 10 34 2 22 3C10 4 8 17 17 17C25 17 24 8 17 10" fill="none" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Coin() {
  return (
    <svg viewBox="0 0 30 30" width="12" height="12" aria-hidden="true" style={{ flex: 'none' }}>
      <circle cx="15" cy="15" r="13.5" fill={GOLD} stroke="#8a5a10" strokeWidth="1.5" />
      <circle cx="15" cy="15" r="10" fill="none" stroke="#8a5a10" strokeWidth="1" />
      <rect x="11" y="11" width="8" height="8" rx="1.5" fill="none" stroke="#8a5a10" strokeWidth="1.5" />
    </svg>
  );
}
