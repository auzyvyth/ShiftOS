// "Drevo untuk Sales Advisor" (owner's script v2, 2026-11-29): roulette hook, the question, Drevo,
// the seller's own page (first), Live studio (the two approved shots), follow-up, CTA on the phone.
// Every screen is the REAL app: the new studio (staging) + the new seller page (staging build run
// locally, the owner's own account premiummotors) + This week on sample buyers.
// Owner's rules: texts stay simple and stay up long enough to read; the camera waits ~2 s before moving.
import React from 'react';
import { AbsoluteFill, Freeze, Img, OffthreadVideo, Sequence, useCurrentFrame, spring, interpolate } from 'remotion';
import { Ambient, Device, Cursor, Headline, FONT, RED, INK, asset } from '../ui';
import { FPS, clamp, pop } from '../lib';
import { StudioBrands } from './StudioBrands';
import { StudioScene } from './StudioScene';
import heroClk from './pagehero-ms.clicks.json';
import bookClk from './pagebook-ms.clicks.json';
import twMs from './thisweek-ms.clicks.json';
import twEn from './thisweek-en.clicks.json';

const C = {
  ms: {
    eyebrow: 'Sales Advisor', q1: 'Nak sales naik', q2: '*tiap* *bulan?*', meet: 'Kenalkan,',
    page1: 'Page sendiri.', page2: '*Lead* *kenal* *siapa* *awak.*', book1: 'Terus', book2: '*booking.*',
    live1: 'Live presentation', live2: 'kemas & cantik.', pro1: 'Profesional perlu', pro2: 'alat profesional.',
    fu1: 'Ramai prospek?', fu2: '*Drevo* *ingatkan* *siapa* *nak* *follow* *up.*',
    cta1: 'Cuba Premium', cta2: '*percuma* *7* *hari.*', cta3: 'Mula sekarang di drevo.my', cta4: 'atau mesej saya, saya tolong set-up.',
    fine: 'Contoh data pembeli. Harga senarai Semenanjung, bank yang tentukan.',
  },
  en: {
    eyebrow: 'Sales Advisor', q1: 'Want more sales', q2: '*every* *month?*', meet: 'Meet',
    page1: 'Your own page.', page2: '*Leads* *see* *who* *you* *are.*', book1: 'Book', book2: '*straight* *away.*',
    live1: 'Live presentation', live2: 'clean & sharp.', pro1: 'Pros need', pro2: 'pro tools.',
    fu1: 'Lots of prospects?', fu2: '*Drevo* *reminds* *you* *who* *to* *follow* *up.*',
    cta1: 'Try Premium', cta2: '*free* *for* *7* *days.*', cta3: 'Start now at drevo.my', cta4: 'or message me, I’ll set you up.',
    fine: 'Sample buyers. Peninsular list prices, the bank decides.',
  },
};

// ---------- timeline (seconds) ----------
const LEAD = 2.0;                                   // text first, camera after
const T = [
  ['hook', 4.2], ['question', 3.0], ['meet', 2.2], ['page', 5.6], ['book', 6.0], ['live', 2.4],
  ['brands', LEAD + 4.7], ['scene', LEAD + 6.6], ['pro', 2.6], ['follow', 6.2], ['cta', 6.4],
];
const AT = {}; let acc = 0; for (const [k, d] of T) { AT[k] = [acc, d]; acc += d; }
export const LIVE_AD_DUR = +acc.toFixed(2);
const S = (k) => ({ from: Math.round(AT[k][0] * FPS), durationInFrames: Math.round(AT[k][1] * FPS) });

const shake = (t, amp) => ({
  x: amp * (5.5 * Math.sin(t * 1.9 + 0.4) + 2.6 * Math.sin(t * 4.7 + 1.3) + 0.9 * Math.sin(t * 11.3)),
  y: amp * (4.5 * Math.sin(t * 1.6 + 2.1) + 2.2 * Math.sin(t * 5.3 + 0.2) + 0.8 * Math.sin(t * 12.1 + 1)),
  r: amp * (0.32 * Math.sin(t * 1.25 + 0.7) + 0.12 * Math.sin(t * 3.9)),
});

// ---------- 1. the hook: a red casino reel spins through the brands ----------
const BRANDS = ['Proton', 'Perodua', 'Jaecoo', 'Honda', 'Toyota'];
const Reel = ({ lang }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const ROW = 190, LAPS = 4;
  const total = (LAPS * BRANDS.length + BRANDS.length - 1) * ROW;   // ends on Toyota
  const run = interpolate(t, [0.25, 3.0], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3.2) });
  const settle = spring({ frame: f - Math.round(3.0 * FPS), fps: FPS, config: { damping: 9, stiffness: 180, mass: 0.6 } });
  const pos = run * total - (1 - Math.min(1, settle)) * 0 + (settle > 0 ? (1 - settle) * -28 : 0);
  const speed = Math.abs(interpolate(t + 1 / FPS, [0.25, 3.0], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3.2) }) - run) * total;
  const blur = Math.min(10, speed / 14);
  const items = []; for (let i = 0; i < (LAPS + 1) * BRANDS.length + 2; i++) items.push(BRANDS[i % BRANDS.length]);
  const hh = shake(t, 0.7);
  const ebIn = pop(f, 0.05);
  const bulbs = Array.from({ length: 22 }, (_, i) => i);
  const W = 860, H = 300, X = (1080 - W) / 2, Y = 640;
  return (
    <AbsoluteFill>
      <Ambient />
      <div style={{ position: 'absolute', left: 0, right: 0, top: Y - 150, textAlign: 'center', font: `700 92px/1 ${FONT}`, letterSpacing: -3, color: INK,
        opacity: Math.min(1, ebIn * 1.4), transform: `translateY(${(1 - ebIn) * 40}px)` }}>{C[lang].eyebrow}</div>
      <div style={{ position: 'absolute', left: X + hh.x, top: Y + hh.y, width: W, height: H, borderRadius: 40, transform: `rotate(${hh.r}deg)`,
        background: 'linear-gradient(180deg,#ef4444,#b91c1c)', boxShadow: '0 50px 100px rgba(165,27,27,.35), inset 0 2px 0 rgba(255,255,255,.35)', padding: 22 }}>
        {bulbs.map((i) => {
          const per = 2 * (W + H); let d = (i / bulbs.length) * per; let bx, by;
          if (d < W) { bx = d; by = 0; } else if ((d -= W) < H) { bx = W; by = d; } else if ((d -= H) < W) { bx = W - d; by = H; } else { bx = 0; by = H - (d - W); }
          const on = (Math.floor(t * 8) + i) % 2 === 0 || t > 3.2;
          return <div key={i} style={{ position: 'absolute', left: bx - 9, top: by - 9, width: 18, height: 18, borderRadius: 9, background: on ? '#fff' : 'rgba(255,255,255,.35)', boxShadow: on ? '0 0 16px 4px rgba(255,255,255,.8)' : 'none' }} />;
        })}
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 24, overflow: 'hidden', background: 'linear-gradient(180deg,#7f1414,#dc2626 50%,#7f1414)',
          boxShadow: 'inset 0 18px 30px rgba(0,0,0,.45), inset 0 -18px 30px rgba(0,0,0,.45)' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: (H - 44 - ROW) / 2 - pos, filter: blur > 0.3 ? `blur(${blur}px)` : 'none' }}>
            {items.map((b, i) => <div key={i} style={{ height: ROW, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 130px/1 ${FONT}`, letterSpacing: -4, color: '#fff', textShadow: '0 10px 30px rgba(80,0,0,.5)' }}>{b}</div>)}
          </div>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,.35), transparent 30%, transparent 70%, rgba(0,0,0,.35))' }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- red card: two lines, hard cut in ----------
const RedCard = ({ top, big, logo }) => {
  const f = useCurrentFrame();
  const p = pop(f, 0.02, FPS, { damping: 14, stiffness: 240, mass: 0.6 });
  const q = pop(f, 0.25, FPS, { damping: 14, stiffness: 200, mass: 0.6 });
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(120% 80% at 50% 42%, #ef4444 0%, #dc2626 45%, #a51b1b 100%)' }}>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.10) 0%, transparent 35%, rgba(0,0,0,0.28) 100%)' }} />
      <div style={{ position: 'absolute', left: 70, right: 70, top: 640, textAlign: 'center' }}>
        <div style={{ font: `700 84px/1.05 ${FONT}`, color: 'rgba(255,255,255,0.9)', letterSpacing: -2, opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 30}px)` }}>{top}</div>
        {logo
          ? <Img src={asset('drevo-logo-white.png')} style={{ width: 760, marginTop: 40, opacity: Math.min(1, q * 1.5), transform: `scale(${1.25 - 0.25 * q})`, filter: 'brightness(0) invert(1) drop-shadow(0 18px 40px rgba(80,0,0,.45))' }} />
          : <div style={{ font: `700 124px/1 ${FONT}`, color: '#fff', letterSpacing: -5, marginTop: 24, opacity: Math.min(1, q * 1.5), transform: `scale(${1.25 - 0.25 * q})`, textShadow: '0 18px 50px rgba(80,0,0,0.45)' }}>{big}</div>}
      </div>
    </AbsoluteFill>
  );
};

// ---------- a filmed take on a monitor: wide while the text is read, then the camera works ----------
const Shot = ({ take, clk, ratio, keys, lines, lead = LEAD, cursorOut = 99 }) => {
  const F = useCurrentFrame(); const LF = Math.round(lead * FPS);
  const f = Math.max(0, F - LF); const t = f / FPS;
  const SW = 1000, SH = SW / ratio, SX = 40, SY = Math.min(720, 1260 - SH + 20);
  const MOVE = { damping: 17, stiffness: 70, mass: 1 };
  const camAt = (fr) => {
    let [, nx, ny, s] = keys[0];
    for (let i = 1; i < keys.length; i++) {
      const k = spring({ frame: fr - Math.round(keys[i][0] * FPS), fps: FPS, config: MOVE });
      nx += (keys[i][1] - keys[i - 1][1]) * k; ny += (keys[i][2] - keys[i - 1][2]) * k; s += (keys[i][3] - keys[i - 1][3]) * k;
    }
    return { nx, ny, s };
  };
  const cam = camAt(f), prev = camAt(f - 1);
  const vel = Math.abs(cam.nx - prev.nx) * 4 + Math.abs(cam.ny - prev.ny) * 4 + Math.abs(cam.s - prev.s);
  const hh = shake(F / FPS, 0.85 + Math.min(1, vel * 25));
  const px = SX + cam.nx * SW, py = SY + cam.ny * SH;
  const cy = interpolate(cam.s, [1, 1.6], [SY + SH / 2, 1080], clamp);   // zoomed: keep the headline on white
  const tx = 540 - cam.s * px + hh.x, ty = cy - cam.s * py + hh.y;
  const vid = <OffthreadVideo src={asset(`takes/${take}.mp4`)} muted style={{ width: '100%', height: '100%' }} />;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#fff' }}>
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) rotate(${hh.r}deg) scale(${cam.s})`, filter: vel > 0.02 ? `blur(${Math.min(0.9, vel * 7)}px)` : 'none' }}>
        <Ambient />
        <Device x={SX - 14} y={SY - 14} w={SW} ratio={ratio} glow={0.5}>
          {F < LF ? <Freeze frame={0}>{vid}</Freeze> : <Sequence from={LF} layout="none">{vid}</Sequence>}
          {clk && <div style={{ position: 'absolute', inset: 0, opacity: interpolate(t, [cursorOut, cursorOut + 0.4], [1, 0], clamp) }}><Cursor clicks={clk.clicks.filter((c) => c.x != null)} takeT={t} w={SW} h={SH} /></div>}
        </Device>
      </AbsoluteFill>
      <Headline lines={[lines[0]]} at={0.1} top={150} />
      {lines[1] && <Headline lines={[lines[1]]} at={0.9} top={262} size={84} />}
    </AbsoluteFill>
  );
};

const Phone = ({ w, children }) => {
  const h = w * 844 / 390;
  return (
    <div style={{ width: w + 24, height: h + 24, padding: 12, borderRadius: 64, background: 'linear-gradient(160deg,#1b1d22,#0b0c0f)', boxShadow: '0 60px 120px rgba(11,12,15,0.30), inset 0 1px 0 rgba(255,255,255,0.14)' }}>
      <div style={{ position: 'relative', width: w, height: h, borderRadius: 52, overflow: 'hidden', background: '#000' }}>{children}</div>
    </div>
  );
};
const Cta = ({ lang }) => {
  const f = useCurrentFrame(); const t = f / FPS; const L = C[lang];
  const hh = shake(t, 1);
  const rise = spring({ frame: f - 6, fps: FPS, config: { damping: 16, stiffness: 80, mass: 1 } });
  const a = pop(f, 1.6), b = pop(f, 2.3);
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Ambient />
      <Headline lines={[L.cta1]} at={0.1} top={130} />
      <Headline lines={[L.cta2]} at={0.6} top={242} size={92} />
      <div style={{ position: 'absolute', left: (1080 - 384) / 2 + hh.x, top: 410 + (1 - rise) * 900 + hh.y, transform: `rotate(${hh.r * 1.3}deg)` }}>
        <Phone w={360}><OffthreadVideo src={asset(`takes/sbrandsphone-${lang}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></Phone>
      </div>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 1290, textAlign: 'center' }}>
        <div style={{ display: 'inline-block', padding: '20px 40px', borderRadius: 999, background: INK, color: '#fff', font: `700 52px/1 ${FONT}`, letterSpacing: -1,
          opacity: Math.min(1, a * 1.5), transform: `scale(${0.85 + 0.15 * Math.min(1.05, a)})`, boxShadow: '0 20px 40px rgba(0,0,0,.35)' }}>{L.cta3}</div>
        <div style={{ marginTop: 22, font: `700 40px/1.2 ${FONT}`, color: '#fff', opacity: Math.min(1, b * 1.5), transform: `translateY(${(1 - b) * 20}px)` }}>{L.cta4}</div>
      </div>
    </AbsoluteFill>
  );
};

export const DrevoLiveAd = ({ lang = 'ms' }) => {
  const L = C[lang];
  const tw = lang === 'en' ? twEn : twMs;
  return (
    <AbsoluteFill style={{ background: '#fff' }}>
      <Sequence {...S('hook')}><Reel lang={lang} /></Sequence>
      <Sequence {...S('question')}><AbsoluteFill><Ambient /><Headline lines={[L.q1, L.q2]} at={0.05} top={620} size={120} /></AbsoluteFill></Sequence>
      <Sequence {...S('meet')}><RedCard top={L.meet} logo /></Sequence>
      <Sequence {...S('page')}>
        <Shot take="pagehero-ms" ratio={1.6} lines={[L.page1, L.page2]}
          keys={[[0, 0.5, 0.5, 1], [0.3, 0.2, 0.35, 2.3], [2.4, 0.2, 0.62, 2.3]]} />
      </Sequence>
      <Sequence {...S('book')}>
        <Shot take="pagebook-ms" clk={bookClk} ratio={1.6} lines={[L.book1, L.book2]} cursorOut={3.3}
          keys={[[0, 0.5, 0.5, 1], [0.4, 0.27, 0.55, 2.0], [2.9, 0.74, 0.45, 1.9]]} />
      </Sequence>
      <Sequence {...S('live')}><RedCard top={L.live1} big={L.live2} /></Sequence>
      <Sequence {...S('brands')}><StudioBrands lang={lang} lead={LEAD} /></Sequence>
      <Sequence {...S('scene')}><StudioScene lang={lang} lead={LEAD} /></Sequence>
      <Sequence {...S('pro')}><RedCard top={L.pro1} big={L.pro2} /></Sequence>
      <Sequence {...S('follow')}>
        <Shot take={`thisweek-${lang}`} clk={tw} ratio={1.6} lines={[L.fu1, L.fu2]} cursorOut={3.3}
          keys={[[0, 0.5, 0.5, 1], [0.3, 0.3, 0.32, 1.6], [2.0, 0.6, 0.28, 1.3], [3.3, 0.5, 0.42, 1.15]]} />
      </Sequence>
      <Sequence {...S('cta')}><Cta lang={lang} /></Sequence>
    </AbsoluteFill>
  );
};
