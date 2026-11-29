// Drevo Live studio ad, shot 2 (owner, 2026-11-29): the STAGE (pentas). "Just Perodua? Don't worry, we got-"
// Next car swaps one model per brand on the desktop stage, the brand name lands in red with each swap,
// then a whip-pan to the phone's portrait stage for the last car. Always desktop, the phone only at the end.
// Footage = the REAL LiveStudio (harness ?dark=1&cars=brands), takes "sbrands" + "sbrandsphone".
// Camera = the approved handheld recipe (AnimationStyle.md section 8).
import React from 'react';
import { AbsoluteFill, Freeze, OffthreadVideo, Sequence, useCurrentFrame, spring, interpolate } from 'remotion';
import { Ambient, Device, Cursor, Headline, FONT, RED, INK, asset } from '../ui';
// Knobs the shot editor page turns (defaults = the approved look): shake, zoom, speed, blur, words.
const red = (x) => x.trim().split(/\s+/).map((w) => `*${w.replace(/\*/g, '')}*`).join(' ');

import { FPS, clamp } from '../lib';
import clicksEn from './sbrands-en.clicks.json';
import clicksMs from './sbrands-ms.clicks.json';

export const SBR_DUR = 7.4;
const WHIP = 4.75;                                   // desktop -> phone
const COPY = {
  ms: { l1: 'Perodua je?', l2: '*Jangan* *risau,* *kami* *ada—*' },
  en: { l1: 'Just Perodua?', l2: '*Don’t* *worry,* *we* *got—*' },
};
const BRANDS = ['Proton', 'Honda', 'Toyota', 'Jaecoo'];

const SW = 1000, SH = 625, SX = 40, SY = 650;
const C = { x: 540, y: 960 };
const shake = (t, amp) => ({
  x: amp * (5.5 * Math.sin(t * 1.9 + 0.4) + 2.6 * Math.sin(t * 4.7 + 1.3) + 0.9 * Math.sin(t * 11.3)),
  y: amp * (4.5 * Math.sin(t * 1.6 + 2.1) + 2.2 * Math.sin(t * 5.3 + 0.2) + 0.8 * Math.sin(t * 12.1 + 1)),
  r: amp * (0.32 * Math.sin(t * 1.25 + 0.7) + 0.12 * Math.sin(t * 3.9)),
});

const Phone = ({ w, children }) => {
  const h = w * 844 / 390;
  return (
    <div style={{ width: w + 24, height: h + 24, padding: 12, borderRadius: 64, background: 'linear-gradient(160deg,#1b1d22,#0b0c0f)',
      boxShadow: '0 60px 120px rgba(11,12,15,0.30), 0 18px 36px rgba(11,12,15,0.18), inset 0 1px 0 rgba(255,255,255,0.14)' }}>
      <div style={{ position: 'relative', width: w, height: h, borderRadius: 52, overflow: 'hidden', background: '#000' }}>
        {children}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 30%)' }} />
      </div>
    </div>
  );
};

export const StudioBrands = ({ lang = 'ms', shake: SHK = 1, zoom: ZM = 1, speed: SPD = 1, blur: BLR = 1, line1, line2, lead = 0, noText = false }) => {
  const F = useCurrentFrame();
  const LF = Math.round(lead * FPS);
  const f = Math.max(0, F - LF);
  const t = f / FPS;
  const clk = (lang === 'en' ? clicksEn : clicksMs).clicks;
  const sp = (at, cfg, df = 0) => spring({ frame: f - df - Math.round(at * FPS), fps: FPS, config: { ...cfg, stiffness: cfg.stiffness * SPD * SPD } });

  // Desktop camera: a slow push onto the stage, a small punch-in on every swap, never still.
  const BUMP = { damping: 9, stiffness: 160, mass: 0.6 };
  const bump = clk.reduce((a, c) => { const k = sp(c.t + 0.05, BUMP); return a + 0.045 * Math.sin(Math.min(1, k) * Math.PI) * (1 - Math.max(0, k - 1)); }, 0);
  // framed on the stage (pentas), the controller just out of frame on the right
  const s = 1 + (0.32 + 0.12 * interpolate(t, [0, WHIP], [0, 1], clamp) + bump) * ZM;
  const cam = { x: 395, y: 975 };
  const WH = { damping: 20, stiffness: 85, mass: 0.9 };
  const w = sp(WHIP, WH), wPrev = sp(WHIP, WH, 1);
  const vel = Math.abs(w - wPrev);
  const hh = shake(t, (0.85 + Math.min(1, vel * 12)) * SHK);
  const tx = C.x - s * cam.x + hh.x - 1400 * w, ty = C.y - s * cam.y + hh.y;

  // Brand word: lands with each swap.
  const idx = clk.filter((c) => c.t <= t).length - 1;
  const since = idx >= 0 ? t - clk[idx].t : 0;
  const pw = idx >= 0 ? sp(clk[idx].t, { damping: 12, stiffness: 150, mass: 0.6 }) : 0;

  const L = { l1: line1 ?? COPY[lang].l1, l2: line2 != null ? red(line2) : COPY[lang].l2 };
  const pw2 = 470;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#fff' }}>
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) rotate(${hh.r}deg) scale(${s})`, filter: vel > 0.004 ? `blur(${Math.min(6, vel * 90) * BLR}px)` : 'none' }}>
        <Ambient />
        <Device x={SX - 14} y={SY - 14} w={SW} ratio={SW / SH} glow={0.6}>
          {F < LF ? <Freeze frame={0}><OffthreadVideo src={asset(`takes/sbrands-${lang}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></Freeze> : <Sequence from={LF} layout="none"><OffthreadVideo src={asset(`takes/sbrands-${lang}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></Sequence>}
          <Cursor clicks={clk} takeT={t} w={SW} h={SH} />
        </Device>
      </AbsoluteFill>
      {/* the phone, whipped in from the right, held by the same hand */}
      <div style={{ position: 'absolute', left: (1080 - pw2 - 24) / 2 + 1400 * (1 - w) + hh.x * 0.8, top: 500 + hh.y * 0.8,
        transform: `rotate(${hh.r * 1.3}deg)`, filter: vel > 0.004 ? `blur(${Math.min(6, vel * 90) * BLR}px)` : 'none' }}>
        <Phone w={pw2}>
          <Sequence from={Math.round((WHIP - 0.3) * FPS)} layout="none">
            <OffthreadVideo src={asset(`takes/sbrandsphone-${lang}.mp4`)} muted style={{ width: '100%', height: '100%' }} />
          </Sequence>
        </Phone>
      </div>
      {!noText && <Headline lines={[L.l1]} at={0.1} top={150} />}
      {!noText && <Headline lines={[L.l2]} at={0.95} top={262} size={84} />}
      {idx >= 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 362, textAlign: 'center', font: `700 ${idx === 3 && t > WHIP ? 0 : 0}px ${FONT}` }}>
          <span key={idx} style={{ display: 'inline-block', font: `700 96px/1 ${FONT}`, letterSpacing: -3, color: INK,
            opacity: Math.min(1, pw * 1.5) * interpolate(t, [WHIP - 0.15, WHIP + 0.1], [1, idx === 3 ? 1 : 0], clamp),
            transform: `translateY(${(1 - pw) * 50}px) scale(${0.92 + 0.08 * Math.min(1.05, pw)})`, filter: pw < 0.98 ? `blur(${(1 - Math.min(1, pw)) * 12}px)` : 'none' }}>
            {BRANDS[idx]}<span style={{ color: RED }}>.</span>
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};
