// Drevo Live studio ad, shot test 1 (owner, 2026-11-29): Budget tab. The cursor goes to the big field,
// the camera pushes in, RM 2300 is typed, the camera pulls back to the cars that fit.
// Footage = the REAL LiveStudio recorded by harness/record-studio.cjs (take "sbudget").
// Camera = a person holding it: moves land with a little overshoot, and it never sits perfectly still.
import React from 'react';
import { AbsoluteFill, OffthreadVideo, useCurrentFrame, spring, interpolate } from 'remotion';
import { Ambient, Device, Cursor, Headline, FONT, asset } from '../ui';
// Knobs the shot editor page turns (defaults = the approved look): shake, zoom, speed, blur, words.
const red = (x) => x.trim().split(/\s+/).map((w) => `*${w.replace(/\*/g, '')}*`).join(' ');

import { FPS, clamp } from '../lib';
import clicksEn from './sbudget-en.clicks.json';
import clicksMs from './sbudget-ms.clicks.json';

export const SB_DUR = 5.6;
const COPY = {
  ms: { lines: ['Taip bajet.', '*Kereta* *yang* *muat* *keluar.*'], fine: 'Contoh stok. Harga senarai Semenanjung. Bank yang tentukan.' },
  en: { lines: ['Type a budget.', '*See* *what* *fits.*'], fine: 'Sample stock. Peninsular list prices. The bank decides.' },
};

// Screen inside the monitor (world px). Monitor stands on the red floor.
const SW = 1000, SH = 625, SX = 40, SY = 650;
const C = { x: 540, y: 960 };                       // the frame's centre
const world = (nx, ny) => ({ x: SX + nx * SW, y: SY + ny * SH });

// Handheld: a few slow sines, never perfectly still. amp grows while the camera is moving.
const shake = (t, amp) => ({
  x: amp * (5.5 * Math.sin(t * 1.9 + 0.4) + 2.6 * Math.sin(t * 4.7 + 1.3) + 0.9 * Math.sin(t * 11.3)),
  y: amp * (4.5 * Math.sin(t * 1.6 + 2.1) + 2.2 * Math.sin(t * 5.3 + 0.2) + 0.8 * Math.sin(t * 12.1 + 1)),
  r: amp * (0.32 * Math.sin(t * 1.25 + 0.7) + 0.12 * Math.sin(t * 3.9)),
});

export const StudioBudget = ({ lang = 'ms', shake: SHK = 1, zoom: ZM = 1, speed: SPD = 1, blur: BLR = 1, line1, line2 }) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const clk = lang === 'en' ? clicksEn : clicksMs;
  const tap = clk.clicks.find((c) => c.x != null);
  const field = world(tap.x, tap.y);

  // Camera keyframes: wide -> push to the field (lands as the click happens) -> pull back to the list.
  const sp = (at, cfg) => spring({ frame: f - Math.round(at * FPS), fps: FPS, config: { ...cfg, stiffness: cfg.stiffness * SPD * SPD } });
  const Z = (v) => 1 + (v - 1) * ZM;
  const push = sp(tap.t - 0.45, { damping: 15, stiffness: 70, mass: 1 });   // a little overshoot
  const pull = sp(2.35, { damping: 17, stiffness: 55, mass: 1.1 });
  const wide = { x: C.x, y: 880, s: 1 };
  const close = { x: field.x + 40, y: field.y, s: Z(3.1) };
  const mid = { x: SX + 345, y: SY + 0.49 * SH, s: Z(1.55) };
  const mix = (a, b, k) => a + (b - a) * k;
  const A = { x: mix(wide.x, close.x, push), y: mix(wide.y, close.y, push), s: mix(wide.s, close.s, push) };
  const cam = { x: mix(A.x, mid.x, pull), y: mix(A.y, mid.y, pull), s: mix(A.s, mid.s, pull) };
  const moving = Math.abs(push - Math.round(push)) + Math.abs(pull - Math.round(pull));
  const hh = shake(t, (0.8 + Math.min(1, moving) * 0.9) * SHK);
  const tx = C.x - cam.s * cam.x + hh.x, ty = C.y - cam.s * cam.y + hh.y;
  // A touch of motion blur while the camera travels fast.
  const vel = Math.abs(sp(tap.t - 0.45, { damping: 15, stiffness: 70, mass: 1 }) - spring({ frame: f - 1 - Math.round((tap.t - 0.45) * FPS), fps: FPS, config: { damping: 15, stiffness: 70, mass: 1 } }))
    + Math.abs(pull - spring({ frame: f - 1 - Math.round(2.35 * FPS), fps: FPS, config: { damping: 17, stiffness: 55, mass: 1.1 } }));
  const blur = Math.min(1.1, vel * 14) * BLR;

  const L = { ...COPY[lang], lines: [line1 ?? COPY[lang].lines[0], line2 != null ? red(line2) : COPY[lang].lines[1]] };
  const headOut = interpolate(t, [0.5, 0.9], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#fff' }}>
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) rotate(${hh.r}deg) scale(${cam.s})`, filter: blur > 0.15 ? `blur(${blur}px)` : 'none' }}>
        <Ambient />
        <Device x={SX - 14} y={SY - 14} w={SW} ratio={SW / SH} glow={0.6}>
          <OffthreadVideo src={asset(`takes/sbudget-${lang}.mp4`)} muted style={{ width: '100%', height: '100%' }} />
          <div style={{ position: 'absolute', inset: 0, opacity: interpolate(t, [2.0, 2.4], [1, 0], clamp) }}><Cursor clicks={clk.clicks.filter((c) => c.x != null)} takeT={t} w={SW} h={SH} /></div>
        </Device>
      </AbsoluteFill>
      <div style={{ opacity: headOut }}><Headline lines={L.lines} at={0.1} /></div>
      <div style={{ opacity: interpolate(t, [3.0, 3.5], [0, 1], clamp) }}><div style={{ position: 'absolute', left: 60, right: 60, top: 300, textAlign: 'center', font: `500 26px ${FONT}`, color: 'rgba(11,12,15,0.6)' }}>{L.fine}</div></div>
    </AbsoluteFill>
  );
};
