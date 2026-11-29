// Drevo Live studio ad, shot "one tap, viewers see it" (owner, 2026-11-29). Desktop only.
// On the Myvi: tap 9 years, the stage's monthly rolls; tap 20% deposit, it rolls again; tap Payment
// Comparison, the table opens on the stage. The camera swings between the tap (controller) and the
// answer (stage), then pushes onto the table. Footage = the REAL LiveStudio, take "sscene".
// Camera = the approved handheld recipe (AnimationStyle.md section 8). The screen's top edge is held at
// y >= 430 while zoomed, so the headline always sits on white.
import React from 'react';
import { AbsoluteFill, Freeze, Sequence, OffthreadVideo, useCurrentFrame, spring, interpolate } from 'remotion';
import { Ambient, Device, Cursor, Headline, asset } from '../ui';
// Knobs the shot editor page turns (defaults = the approved look): shake, zoom, speed, blur, words.
const red = (x) => x.trim().split(/\s+/).map((w) => `*${w.replace(/\*/g, '')}*`).join(' ');

import { FPS, clamp } from '../lib';
import clicksEn from './sscene-en.clicks.json';
import clicksMs from './sscene-ms.clicks.json';

export const SSC_DUR = 6.6;
const COPY = {
  ms: { l1: 'Satu tekan.', l2: '*Penonton* *terus* *nampak.*' },
  en: { l1: 'One tap.', l2: '*Viewers* *see* *it.*' },
};
const SW = 1000, SH = 625, SX = 40, SY = 650;
const shake = (t, amp) => ({
  x: amp * (5.5 * Math.sin(t * 1.9 + 0.4) + 2.6 * Math.sin(t * 4.7 + 1.3) + 0.9 * Math.sin(t * 11.3)),
  y: amp * (4.5 * Math.sin(t * 1.6 + 2.1) + 2.2 * Math.sin(t * 5.3 + 0.2) + 0.8 * Math.sin(t * 12.1 + 1)),
  r: amp * (0.32 * Math.sin(t * 1.25 + 0.7) + 0.12 * Math.sin(t * 3.9)),
});
// [start time, focus x (0..1 of the screen), scale, screen top y]. Each move is a spring from the last.
const KEYS = [
  [0, 0.5, 1.0, 650],
  [0.55, 0.86, 2.3, 430],   // the 9-year button
  [1.25, 0.19, 2.3, 430],   // the stage's monthly rolls
  [1.7, 0.80, 2.3, 430],    // the 20% chip
  [2.35, 0.19, 2.3, 430],   // rolls again
  [2.95, 0.5, 1.15, 560],   // pull back: the whole board, tap Payment Comparison
  [3.75, 0.368, 1.68, 470],  // push onto the table, all of it in frame
];
const MOVE = { damping: 17, stiffness: 90, mass: 0.9 };

export const StudioScene = ({ lang = 'ms', shake: SHK = 1, zoom: ZM = 1, speed: SPD = 1, blur: BLR = 1, line1, line2, lead = 0, noText = false }) => {
  const F = useCurrentFrame();
  const LF = Math.round(lead * FPS);
  const f = Math.max(0, F - LF);
  const t = f / FPS;
  const clk = (lang === 'en' ? clicksEn : clicksMs).clicks;
  const camAt = (fr) => {
    let [, nx, s, top] = KEYS[0];
    for (let i = 1; i < KEYS.length; i++) {
      const k = spring({ frame: fr - Math.round(KEYS[i][0] * FPS), fps: FPS, config: { ...MOVE, stiffness: MOVE.stiffness * SPD * SPD } });
      nx += (KEYS[i][1] - KEYS[i - 1][1]) * k; s += ((1 + (KEYS[i][2] - 1) * ZM) - (1 + (KEYS[i - 1][2] - 1) * ZM)) * k; top += (KEYS[i][3] - KEYS[i - 1][3]) * k;
    }
    return { nx, s, top };
  };
  const cam = camAt(f), prev = camAt(f - 1);
  const vel = Math.abs(cam.nx - prev.nx) * 4 + Math.abs(cam.s - prev.s);
  const hh = shake(t, (0.85 + Math.min(1, vel * 25)) * SHK);
  const tx = 540 - cam.s * (SX + cam.nx * SW) + hh.x;
  const ty = cam.top - cam.s * SY + hh.y;
  const blur = Math.min(0.9, vel * 7) * BLR;
  const L = { l1: line1 ?? COPY[lang].l1, l2: line2 != null ? red(line2) : COPY[lang].l2 };
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#fff' }}>
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) rotate(${hh.r}deg) scale(${cam.s})`, filter: blur > 0.2 ? `blur(${blur}px)` : 'none' }}>
        <Ambient />
        <Device x={SX - 14} y={SY - 14} w={SW} ratio={SW / SH} glow={0.6}>
          {F < LF ? <Freeze frame={0}><OffthreadVideo src={asset(`takes/sscene-${lang}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></Freeze> : <Sequence from={LF} layout="none"><OffthreadVideo src={asset(`takes/sscene-${lang}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></Sequence>}
          <div style={{ position: 'absolute', inset: 0, opacity: interpolate(t, [3.7, 4.1], [1, 0], clamp) }}>
            <Cursor clicks={clk} takeT={t} w={SW} h={SH} />
          </div>
        </Device>
      </AbsoluteFill>
      {!noText && <Headline lines={[L.l1]} at={0.1} top={150} />}
      {!noText && <Headline lines={[L.l2]} at={1.3} top={262} size={84} />}
    </AbsoluteFill>
  );
};
