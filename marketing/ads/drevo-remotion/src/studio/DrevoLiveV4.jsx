// "Drevo untuk Sales Advisor" v4 (owner, 2026-11-29, after an outside review): ~43 s, a DARK automotive room
// (owner's pick for this ad only; the house rule is 60/30/10 white), ONE big monitor from 8.5 s to 36 s whose
// screen slides between the real takes (page > Live studio > one tap > This week) while one handheld camera
// moves within the same picture, the owner's lines narrated in fewer screens, ONE red card (Drevo), phone CTA.
import React from 'react';
import { AbsoluteFill, Freeze, Img, OffthreadVideo, Sequence, Audio, useCurrentFrame, spring, interpolate, Easing } from 'remotion';
import { Cursor, FONT, asset } from '../ui';
import { FPS, clamp, pop, parseLine } from '../lib';
import pageClk from './pagemodels-ms.clicks.json';
import posterMs from './poster-ms.clicks.json';
import posterEn from './poster-en.clicks.json';
import lcMs from './loancheck-ms.clicks.json';
import lcEn from './loancheck-en.clicks.json';
import brandsClk from './sbrands-ms.clicks.json';
import sceneClk from './sscene-ms.clicks.json';
import twMs from './thisweek-ms.clicks.json';
import twEn from './thisweek-en.clicks.json';

const RED = '#ef4444', WHITE = '#fff', BG = '#07080b';
// Words and timings live in ONE file, read by the picture AND make-audio-live.cjs (the sound).
import T from './v4-timeline.json';
const C = T.copy;

const MON = T.mon;          // the monitor is on screen (ad seconds)
const CTA_AT = T.cta;
export const V4_DUR = T.dur;
// Screen takes: [take, vs (ad second the take starts), boundary to the next, clicks]
const CLK = { 'pagemodels-ms': pageClk, 'sbrands-ms': brandsClk, 'sscene-ms': sceneClk, 'poster-ms': posterMs, 'poster-en': posterEn, 'loancheck-ms': lcMs, 'loancheck-en': lcEn };
const SEGS = (lang) => T.segs.map(([take, vs, end, clk]) => ({ take: take.replace('{lang}', lang), vs, end, clk: clk ? CLK[clk.replace('{lang}', lang)] : null }));
// Camera keys over the monitor: [ad second, focus x, focus y (0..1 of the screen), scale]
const KEYS = [
  [9.3, 0.5, 0.5, 1.0], [11.2, 0.22, 0.42, 1.6], [12.4, 0.5, 0.5, 1.1], [14.0, 0.5, 0.45, 1.15], [15.8, 0.7, 0.45, 1.45],
  [17.5, 0.5, 0.5, 1.1], [19.0, 0.72, 0.55, 1.45], [21.0, 0.5, 0.5, 1.05], [23.3, 0.72, 0.5, 1.5], [25.8, 0.5, 0.5, 1.0],
  [27.0, 0.36, 0.5, 1.35], [31.4, 0.5, 0.5, 1.0],
  [32.4, 0.55, 0.5, 1.12],                       // one tap: the camera stays still, only the cursor moves (owner)
  [35.8, 0.37, 0.45, 1.55], [38.2, 0.5, 0.5, 1.0],
  [39.2, 0.35, 0.35, 1.45], [40.6, 0.55, 0.3, 1.2], [42.9, 0.5, 0.45, 1.0],
  [47.1, 0.5, 0.5, 1.0],                         // renewals: no zoom, the rows run edge to edge (owner)
  [48.1, 0.46, 0.5, 1.12], [52.9, 0.5, 0.5, 1.0],    // poster: a light push, the whole sheet stays in frame (owner: clipped)
  [53.9, 0.5, 0.45, 1.55], [58.7, 0.5, 0.5, 1.0],
];
const MOVE = { damping: 18, stiffness: 55, mass: 1 };

const shake = (t, amp) => ({
  x: amp * (5.5 * Math.sin(t * 1.9 + 0.4) + 2.6 * Math.sin(t * 4.7 + 1.3) + 0.9 * Math.sin(t * 11.3)),
  y: amp * (4.5 * Math.sin(t * 1.6 + 2.1) + 2.2 * Math.sin(t * 5.3 + 0.2) + 0.8 * Math.sin(t * 12.1 + 1)),
  r: amp * (0.32 * Math.sin(t * 1.25 + 0.7) + 0.12 * Math.sin(t * 3.9)),
});
const easeIO = Easing.bezier(0.65, 0, 0.35, 1);

// the dark room: graphite, a red light behind the subject, a glossy floor that catches it
const Room = ({ glowY = 900, floor = true, floorFade = 1 }) => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 620px at ${540 + Math.sin(t * 0.3) * 60}px ${glowY}px, rgba(220,38,38,0.32), transparent 70%)` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(1200px 500px at 50% -10%, rgba(255,255,255,0.06), transparent 70%)' }} />
      {floor && <div style={{ position: 'absolute', left: 0, right: 0, top: 1380, bottom: 0, opacity: floorFade, background: 'linear-gradient(180deg, #121318 0%, #07080b 60%)' }} />}
      {floor && <div style={{ position: 'absolute', left: 0, right: 0, top: 1379, height: 2, opacity: floorFade, background: 'linear-gradient(90deg, transparent, rgba(239,68,68,.55), transparent)' }} />}
    </AbsoluteFill>
  );
};

const WORD = T.word;
const Say = ({ phrases, end, top = 140, size = 84 }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const i = phrases.findLastIndex((p) => p.at <= t);
  if (i < 0) return null;
  const P = phrases[i]; const next = phrases[i + 1]?.at ?? end;
  const out = !phrases[i + 1] && next >= end ? 0 : interpolate(t, [next - 0.32, next], [0, 1], clamp);
  const flyS = P.fly ? 1 + out * out * 5 : 1;
  let k = 0;
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top, textAlign: 'center', fontFamily: FONT,
      transform: `scale(${flyS}) translateY(${P.fly ? 0 : -out * 40}px)`, transformOrigin: '50% 70%',
      opacity: P.fly ? 1 - out * out : 1 - out, filter: out > 0.02 ? `blur(${out * (P.fly ? 22 : 12)}px)` : 'none' }}>
      {P.l.map((line, li) => (
        <div key={li} style={{ font: `700 ${size}px/1.04 ${FONT}`, letterSpacing: -size * 0.035 }}>
          {parseLine(line).map(({ w, r }, wi) => {
            const idx = k++;
            const p = pop(f, P.at + idx * WORD, FPS, { damping: 14, stiffness: 170, mass: 0.6 });
            return <span key={wi} style={{ display: 'inline-block', marginRight: size * 0.24, color: r ? RED : WHITE, opacity: Math.min(1, p * 1.6),
              transform: `translateY(${(1 - Math.min(1, p)) * 36}px) scale(${0.92 + 0.08 * Math.min(1.04, p)})`,
              filter: p < 0.96 ? `blur(${(1 - Math.min(1, p)) * 10}px)` : 'none', textShadow: r ? '0 0 40px rgba(239,68,68,.45)' : '0 6px 30px rgba(0,0,0,.6)' }}>{w}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

const BRANDS = T.hook.brands;
const BEAT0 = T.hook.beat0, BEAT = T.hook.beat;                 // owner: each brand rolls on and is shown, on a tempo
const Hook = ({ lang }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const ROW = 180;
  const STEP = { damping: 13, stiffness: 230, mass: 0.55 };
  const stepAt = (fr) => BRANDS.reduce((a, _, i) => a + spring({ frame: fr - Math.round((BEAT0 + i * BEAT) * FPS), fps: FPS, config: STEP }), 0);
  const pos = stepAt(f) * ROW, posN = stepAt(f + 1) * ROW;
  const blur = Math.min(8, Math.abs(posN - pos) / 10);
  const items = ['', ...BRANDS];
  const LAND = BEAT0 + 4 * BEAT;
  const a = pop(f, 0.05);
  const line = interpolate(t, [LAND, LAND + 0.45], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
  const exit = interpolate(t, T.hook.exit, [0, 1], clamp);
  const hh = shake(t, 0.6);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 640, transform: `translate(${hh.x}px, ${hh.y - exit * 40}px)`, opacity: 1 - exit, filter: exit > 0.02 ? `blur(${exit * 12}px)` : 'none' }}>
      <div style={{ textAlign: 'center', font: `700 96px/1 ${FONT}`, letterSpacing: -3.5, color: WHITE, opacity: Math.min(1, a * 1.5), transform: `translateY(${(1 - a) * 40}px)` }}>{C[lang].advisor}</div>
      <div style={{ position: 'relative', height: ROW, marginTop: 26, overflow: 'hidden',
        WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 24%, #000 76%, transparent 100%)', maskImage: 'linear-gradient(180deg, transparent 0%, #000 24%, #000 76%, transparent 100%)' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: -pos, filter: blur > 0.3 ? `blur(${blur}px)` : 'none' }}>
          {items.map((b, i) => <div key={i} style={{ height: ROW, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 150px/1 ${FONT}`, letterSpacing: -6, color: RED, textShadow: '0 0 60px rgba(239,68,68,.5)' }}>{b}</div>)}
        </div>
      </div>
      <div style={{ margin: '12px auto 0', width: 560 * line, height: 8, borderRadius: 4, background: RED, boxShadow: '0 0 24px rgba(239,68,68,.8)' }} />
    </div>
  );
};

const RedCard = ({ top }) => {
  const f = useCurrentFrame();
  const p = pop(f, 0.0, FPS, { damping: 14, stiffness: 260, mass: 0.6 });
  const q = pop(f, 0.12, FPS, { damping: 14, stiffness: 220, mass: 0.6 });
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(120% 80% at 50% 42%, #ef4444 0%, #dc2626 45%, #a51b1b 100%)' }}>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.10) 0%, transparent 35%, rgba(0,0,0,0.30) 100%)' }} />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 720, textAlign: 'center' }}>
        <div style={{ font: `700 80px/1.05 ${FONT}`, color: 'rgba(255,255,255,0.9)', letterSpacing: -2, opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 30}px)` }}>{top}</div>
        <Img src={asset('drevo-logo-white.png')} style={{ width: 760, marginTop: 36, opacity: Math.min(1, q * 1.5), transform: `scale(${1.25 - 0.25 * q})`, filter: 'brightness(0) invert(1) drop-shadow(0 18px 40px rgba(80,0,0,.45))' }} />
      </div>
    </AbsoluteFill>
  );
};

// the screen: the real takes, sliding into each other INSIDE the monitor
const Screen = ({ t, segs, w, h }) => {
  const TR = 0.35;
  return segs.map((s, i) => {
    const prev = segs[i - 1];
    const start = prev ? prev.end : -99;
    if (t < start - TR || t > s.end + TR) return null;
    const kin = prev ? easeIO(Math.min(1, Math.max(0, (t - (start - TR)) / (2 * TR)))) : 1;
    const kout = segs[i + 1] ? easeIO(Math.min(1, Math.max(0, (t - (s.end - TR)) / (2 * TR)))) : 0;
    const x = (1 - kin) * w - kout * w;
    const vsF = Math.round(s.vs * FPS);
    const vid = <OffthreadVideo src={asset(`takes/${s.take}.mp4`)} muted style={{ width: '100%', height: '100%' }} />;
    const takeT = t - s.vs;
    return (
      <div key={s.take} style={{ position: 'absolute', inset: 0, transform: `translateX(${x}px)`, filter: kin < 1 || kout > 0 ? `blur(${Math.sin(Math.PI * (kin < 1 ? kin : kout)) * 3}px)` : 'none' }}>
        {t < s.vs ? <Freeze frame={0}>{vid}</Freeze> : <Sequence from={vsF} layout="none">{vid}</Sequence>}
        {s.clk && <Cursor clicks={s.clk.clicks.filter((c) => c.x != null)} takeT={takeT} w={w} h={h} />}
      </div>
    );
  });
};

// iPhone 15 Pro, to Apple's numbers in points: screen 393 x 852, screen corners 55, Dynamic Island 126 x 37
// at 11 from the top, 54 pt status bar. Black titanium band, thin black border, the side buttons where they sit.
const IPHONE = { w: 393, h: 852, r: 55, island: [126, 37, 11], bar: 54 };
const Iphone = ({ w, children, bg = '#0b0c10' }) => {
  const k = w / IPHONE.w, h = IPHONE.h * k, bz = 5 * k, ring = 3.2 * k, r = IPHONE.r * k;
  const W2 = w + 2 * (bz + ring), H2 = h + 2 * (bz + ring);
  const btn = (side, y, len) => (
    <div style={{ position: 'absolute', [side]: -2.6 * k, top: (y + bz + ring / k) * k, width: 3.4 * k, height: len * k, borderRadius: 2 * k,
      background: 'linear-gradient(90deg,#5a5c61,#2b2c30 60%,#45474c)' }} />
  );
  const bars = [4, 6.5, 9, 11.5];
  return (
    <div style={{ position: 'relative', width: W2, height: H2, borderRadius: r + bz + ring,
      background: 'linear-gradient(145deg,#6b6d72 0%,#2c2d31 22%,#1a1b1e 55%,#4a4c51 100%)',
      boxShadow: '0 60px 120px rgba(0,0,0,0.65), 0 0 90px rgba(239,68,68,.16)' }}>
      {btn('left', 120, 32)}{btn('left', 185, 62)}{btn('left', 260, 62)}{btn('right', 220, 100)}
      <div style={{ position: 'absolute', inset: ring, borderRadius: r + bz, background: '#000', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)' }}>
        <div style={{ position: 'absolute', inset: bz, borderRadius: r, overflow: 'hidden', background: bg }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: IPHONE.bar * k, bottom: 0 }}>{children}</div>
          {/* status bar: time left, signal + wifi + battery right, the Dynamic Island between */}
          <div style={{ position: 'absolute', left: 0, width: 134 * k, top: 0, height: IPHONE.bar * k, display: 'flex', alignItems: 'center', justifyContent: 'center',
            paddingTop: 6 * k, font: `600 ${17 * k}px ${FONT}`, color: '#fff', letterSpacing: -0.2 * k }}>9:41</div>
          <div style={{ position: 'absolute', right: 0, width: 134 * k, top: 0, height: IPHONE.bar * k, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 * k, paddingTop: 6 * k }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 1.6 * k, height: 12 * k }}>{bars.map((bh, i) => <div key={i} style={{ width: 3 * k, height: bh * k, borderRadius: 1 * k, background: '#fff' }} />)}</div>
            <svg width={16 * k} height={12 * k} viewBox="0 0 16 12"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0zM3.3 6.8a6.6 6.6 0 0 1 9.4 0l-1.2 1.2a4.9 4.9 0 0 0-7 0zM1 4.5a9.9 9.9 0 0 1 14 0l-1.2 1.2a8.2 8.2 0 0 0-11.6 0z" fill="#fff" /></svg>
            <div style={{ position: 'relative', width: 25 * k, height: 12 * k, borderRadius: 3.5 * k, border: `${1 * k}px solid rgba(255,255,255,0.45)`, padding: 1.5 * k }}>
              <div style={{ width: '78%', height: '100%', borderRadius: 2 * k, background: '#fff' }} />
              <div style={{ position: 'absolute', right: -3 * k, top: 3.5 * k, width: 1.6 * k, height: 4 * k, borderRadius: 1 * k, background: 'rgba(255,255,255,0.45)' }} />
            </div>
          </div>
          <div style={{ position: 'absolute', left: (IPHONE.w - IPHONE.island[0]) / 2 * k, top: IPHONE.island[2] * k, width: IPHONE.island[0] * k, height: IPHONE.island[1] * k, borderRadius: 20 * k, background: '#000' }} />
          <div style={{ position: 'absolute', left: (IPHONE.w - 134) / 2 * k, bottom: 8 * k, width: 134 * k, height: 5 * k, borderRadius: 3 * k, background: 'rgba(255,255,255,0.85)' }} />
        </div>
      </div>
    </div>
  );
};

// A dark 16:10 laptop (thin bezel, camera notch, low base with the opening lip) showing the desktop Live presentation.
const Laptop = ({ w, children }) => {
  const h = w * 10 / 16, side = w * 0.022, top = w * 0.03, bottom = w * 0.034;
  return (
    <div style={{ position: 'relative', width: w + 2 * side, filter: 'drop-shadow(0 50px 70px rgba(0,0,0,0.6))' }}>
      <div style={{ position: 'relative', width: w + 2 * side, height: h + top + bottom, borderRadius: `${w * 0.03}px ${w * 0.03}px ${w * 0.012}px ${w * 0.012}px`,
        background: '#0a0a0c', boxShadow: 'inset 0 0 0 2px #3a3c41, inset 0 0 0 3px #111214, 0 0 80px rgba(239,68,68,.12)' }}>
        <div style={{ position: 'absolute', left: side, top, width: w, height: h, overflow: 'hidden', borderRadius: w * 0.008, background: '#000' }}>{children}</div>
        <div style={{ position: 'absolute', left: '50%', top: top - 1, width: w * 0.13, height: w * 0.022, transform: 'translateX(-50%)', background: '#0a0a0c', borderRadius: `0 0 ${w * 0.01}px ${w * 0.01}px` }} />
        <div style={{ position: 'absolute', left: 'calc(50% - 3px)', top: top * 0.38, width: 6, height: 6, borderRadius: 3, background: '#1d2a3a' }} />
      </div>
      <div style={{ position: 'relative', left: -w * 0.06, width: (w + 2 * side) * 1.12, height: w * 0.028, borderRadius: `2px 2px ${w * 0.03}px ${w * 0.03}px`,
        background: 'linear-gradient(180deg,#6a6d73 0%,#3a3c41 30%,#202125 75%,#111214 100%)' }}>
        <div style={{ position: 'absolute', left: '50%', top: 0, width: w * 0.16, height: w * 0.008, transform: 'translateX(-50%)', borderRadius: `0 0 ${w * 0.01}px ${w * 0.01}px`, background: '#1a1b1f' }} />
      </div>
    </div>
  );
};

// a take that plays from `from` and then holds its last frame
const Play = ({ src, from, dur }) => {
  const t = useCurrentFrame() / FPS;
  const vid = <OffthreadVideo src={src} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />;
  return t - from < dur - 0.1 ? <Sequence from={Math.round(from * FPS)} layout="none">{vid}</Sequence> : <Freeze frame={Math.round((dur - 0.1) * FPS)}>{vid}</Freeze>;
};

export const DrevoLiveV4 = ({ lang = 'ms', audio = true }) => {
  const f = useCurrentFrame(); const t = f / FPS; const L = C[lang];
  const segs = SEGS(lang);
  // camera over the monitor
  const camAt = (fr) => {
    let [, nx, ny, s] = KEYS[0];
    for (let i = 1; i < KEYS.length; i++) {
      const k = spring({ frame: fr - Math.round(KEYS[i][0] * FPS), fps: FPS, config: MOVE });
      nx += (KEYS[i][1] - KEYS[i - 1][1]) * k; ny += (KEYS[i][2] - KEYS[i - 1][2]) * k; s += (KEYS[i][3] - KEYS[i - 1][3]) * k;
    }
    return { nx, ny, s };
  };
  const SW = 1040, SH = 650, SX = 20, SY = 640;
  const cam = camAt(f), prev = camAt(f - 1);
  const vel = Math.abs(cam.nx - prev.nx) * 4 + Math.abs(cam.ny - prev.ny) * 4 + Math.abs(cam.s - prev.s);
  const hh = shake(t, 0.85 + Math.min(1, vel * 25));
  // the monitor arrives (rises from below the frame after the card) and leaves (sinks, dims) for the phone
  const arrive = spring({ frame: f - Math.round(MON[0] * FPS), fps: FPS, config: { damping: 18, stiffness: 70, mass: 1 } });
  const leave = interpolate(t, [CTA_AT - 0.2, CTA_AT + 0.6], [0, 1], { ...clamp, easing: easeIO });
  const px = SX + cam.nx * SW, py = SY + cam.ny * SH;
  const cy = interpolate(cam.s, [1, 1.6], [SY + SH / 2, 1080], clamp);
  const tx = 540 - cam.s * px + hh.x, ty = cy - cam.s * py + hh.y + (1 - arrive) * 1200 + leave * 260;
  const showMon = t >= MON[0] && t < CTA_AT + 0.7;
  const phoneRise = spring({ frame: f - Math.round((CTA_AT + 0.1) * FPS), fps: FPS, config: { damping: 16, stiffness: 75, mass: 1 } });
  const ph = shake(t, 1);
  const lapIn = spring({ frame: f - Math.round((CTA_AT + 0.25) * FPS), fps: FPS, config: { damping: 18, stiffness: 70, mass: 1 } });
  return (
    <AbsoluteFill style={{ background: BG, overflow: 'hidden' }}>
      <Room glowY={showMon ? 980 : 900} floor={t >= MON[0] && t < CTA_AT + 0.6} floorFade={interpolate(t, [CTA_AT - 0.2, CTA_AT + 0.6], [1, 0], clamp)} />
      {t < T.card[0] && <><Hook lang={lang} /><Say phrases={L.intro} end={T.card[0]} top={680} size={104} /></>}
      {showMon && (
        <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) rotate(${hh.r}deg) scale(${cam.s * (1 - leave * 0.25)})`, opacity: 1 - leave, filter: vel > 0.02 ? `blur(${Math.min(0.9, vel * 7)}px)` : 'none' }}>
          <div style={{ position: 'absolute', left: SX - 12, top: SY - 12, width: SW + 24, height: SH + 24, padding: 12, borderRadius: 30, background: 'linear-gradient(160deg,#2a2d33,#0e0f13)',
            boxShadow: '0 60px 120px rgba(0,0,0,0.65), 0 0 120px rgba(239,68,68,.20), inset 0 1px 0 rgba(255,255,255,0.16)' }}>
            <div style={{ position: 'relative', width: SW, height: SH, borderRadius: 20, overflow: 'hidden', background: '#000' }}>
              <Screen t={t} segs={segs} w={SW} h={SH} />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 30%)', pointerEvents: 'none' }} />
            </div>
            {/* reflection on the glossy floor */}
            <div style={{ position: 'absolute', left: '6%', right: '6%', top: SH + 40, height: 90, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(239,68,68,0.22), transparent)', filter: 'blur(10px)' }} />
          </div>
        </AbsoluteFill>
      )}
      {showMon && t < CTA_AT && <Say phrases={L.screen} end={CTA_AT} />}
      {t >= T.sampleFrom && t < CTA_AT && <div style={{ position: 'absolute', left: 60, right: 60, top: 330, textAlign: 'center', font: `500 26px ${FONT}`, color: 'rgba(255,255,255,0.5)' }}>{L.sample}</div>}
      {t >= CTA_AT && (
        <>
          {/* desktop Live on the laptop (left, behind), the phone's portrait stage in front (right) */}
          <div style={{ position: 'absolute', left: 24 + ph.x * 0.8 - (1 - lapIn) * 760, top: 830 + ph.y * 0.8, opacity: lapIn, transform: `rotate(${ph.r * 0.8}deg)` }}>
            <Laptop w={740}><Play src={asset(`takes/sbrands-${lang}.mp4`)} from={CTA_AT + 0.2} dur={5.6} /></Laptop>
          </div>
          <div style={{ position: 'absolute', left: 1080 - 44 - 386 + ph.x, top: 580 + (1 - phoneRise) * 1100 + ph.y, transform: `rotate(${ph.r * 1.3}deg)` }}>
            <Iphone w={370}><Play src={asset(`takes/sbrandsphone-${lang}.mp4`)} from={CTA_AT} dur={7.0} /></Iphone>
          </div>
          <Sequence from={Math.round(CTA_AT * FPS)} layout="none"><Say phrases={L.cta} end={V4_DUR - CTA_AT} /></Sequence>
        </>
      )}
      <Sequence from={Math.round(T.card[0] * FPS)} durationInFrames={Math.round((T.card[1] - T.card[0]) * FPS)}><RedCard top={L.meet} /></Sequence>
      {audio && <Audio src={asset(`audio/live-${lang}.wav`)} />}
    </AbsoluteFill>
  );
};
