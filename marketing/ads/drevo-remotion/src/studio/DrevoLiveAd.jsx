// "Drevo untuk Sales Advisor", script v3 (owner, 2026-11-29): the owner's long lines NARRATED on screen
// (words arrive one by one as if read aloud, key words red, the camera flies through the text into the next
// idea), a rolling brand with no box, the page as ONE eased scroll, the Live clips, follow-up, CTA on the phone.
// Every screen is the REAL app: new Live studio + new seller page (staging builds), This week on sample buyers.
import React from 'react';
import { AbsoluteFill, Freeze, Img, OffthreadVideo, Sequence, useCurrentFrame, spring, interpolate } from 'remotion';
import { Ambient, Device, Cursor, FONT, RED, INK, asset } from '../ui';
import { FPS, clamp, pop, parseLine } from '../lib';
import { StudioBrands } from './StudioBrands';
import { StudioScene } from './StudioScene';
import pageClk from './pagefull-ms.clicks.json';
import twMs from './thisweek-ms.clicks.json';
import twEn from './thisweek-en.clicks.json';

const LEAD = 2.0;                 // owner: the text first, the camera ~2 s later
const C = {
  ms: {
    advisor: 'Sales Advisor',
    intro: [{ at: 0, l: ['Nak naikkan *sales*', '*setiap* *bulan?*'] }, { at: 2.3, l: ['Dan nampak', '*lebih* *profesional?*'], fly: true }],
    meet: 'Kenalkan,',
    page: [{ at: 0, l: ['Mula dengan', '*page* *sendiri.*'] }, { at: 2.3, l: ['Lead kenal', '*siapa* *awak,*'] },
      { at: 4.5, l: ['nampak *kereta*', '*yang* *awak* *jual,*'] }, { at: 7.6, l: ['dan terus', '*booking.*'] }],
    brands: [{ at: 0, l: ['Bila live,', '*kemas* *&* *cantik.*'] }, { at: 2.0, l: ['Perodua je?', '*Jangan* *risau,* *kami* *ada—*'] }],
    scene: [{ at: 0, l: ['Satu tekan,', '*penonton* *terus* *nampak.*'] }, { at: 6.0, l: ['Anda nampak', '*lebih* *profesional.*'] }],
    pro1: 'Profesional perlukan', pro2: 'alat profesional.',
    follow: [{ at: 0, l: ['Buat marketing,', '*ramai* *prospek?*'] }, { at: 2.2, l: ['Jangan risau, Drevo', '*asingkan* *&* *ingatkan*'] }, { at: 4.4, l: ['siapa nak', '*follow* *up.*'] }],
    cta: [{ at: 0, l: ['Mula sekarang di', '*drevo.my*'] }, { at: 2.2, l: ['Cuba Premium', '*percuma* *7* *hari.*'] }, { at: 4.4, l: ['Atau mesej saya,', '*saya* *tolong* *set-up.*'] }],
    sample: 'Contoh pembeli.',
  },
  en: {
    advisor: 'Sales Advisor',
    intro: [{ at: 0, l: ['Want more *sales*', '*every* *month?*'] }, { at: 2.3, l: ['And to look', '*more* *professional?*'], fly: true }],
    meet: 'Meet',
    page: [{ at: 0, l: ['Start with', '*your* *own* *page.*'] }, { at: 2.3, l: ['Leads see', '*who* *you* *are,*'] },
      { at: 4.5, l: ['the *cars*', '*you* *sell,*'] }, { at: 7.6, l: ['and book you', '*straight* *away.*'] }],
    brands: [{ at: 0, l: ['When you go live,', '*clean* *&* *sharp.*'] }, { at: 2.0, l: ['Just Perodua?', '*Don’t* *worry,* *we* *got—*'] }],
    scene: [{ at: 0, l: ['One tap,', '*viewers* *see* *it.*'] }, { at: 6.0, l: ['You look', '*more* *professional.*'] }],
    pro1: 'Pros need', pro2: 'pro tools.',
    follow: [{ at: 0, l: ['Marketing brings', '*lots* *of* *prospects?*'] }, { at: 2.2, l: ['Drevo', '*sorts* *&* *reminds* *you*'] }, { at: 4.4, l: ['who to', '*follow* *up.*'] }],
    cta: [{ at: 0, l: ['Start now at', '*drevo.my*'] }, { at: 2.2, l: ['Try Premium', '*free* *for* *7* *days.*'] }, { at: 4.4, l: ['Or message me,', '*I’ll* *set* *you* *up.*'] }],
    sample: 'Sample buyers.',
  },
};

const T = [['hook', 3.5], ['intro', 4.4], ['meet', 1.5], ['page', LEAD + 10.5], ['brands', LEAD + 4.7], ['scene', LEAD + 6.6], ['pro', 1.5], ['follow', LEAD + 4.5], ['cta', 6.6]];
const AT = {}; let acc = 0; for (const [k, d] of T) { AT[k] = [acc, d]; acc += d; }
export const LIVE_AD_DUR = +acc.toFixed(2);
const S = (k) => ({ from: Math.round(AT[k][0] * FPS), durationInFrames: Math.round(AT[k][1] * FPS) });

const shake = (t, amp) => ({
  x: amp * (5.5 * Math.sin(t * 1.9 + 0.4) + 2.6 * Math.sin(t * 4.7 + 1.3) + 0.9 * Math.sin(t * 11.3)),
  y: amp * (4.5 * Math.sin(t * 1.6 + 2.1) + 2.2 * Math.sin(t * 5.3 + 0.2) + 0.8 * Math.sin(t * 12.1 + 1)),
  r: amp * (0.32 * Math.sin(t * 1.25 + 0.7) + 0.12 * Math.sin(t * 3.9)),
});

// ---------- narrated text: words arrive one by one, the line holds, then leaves (or the camera flies through it) ----------
const WORD = 0.17;
const Say = ({ phrases, end, top = 150, size = 84, gap = 1.04 }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const i = phrases.findLastIndex((p) => p.at <= t);
  if (i < 0) return null;
  const P = phrases[i]; const next = phrases[i + 1]?.at ?? end;
  const out = next >= end && !phrases[i + 1] ? 0 : interpolate(t, [next - 0.32, next], [0, 1], clamp);
  let k = 0;
  const flyS = P.fly ? 1 + out * out * 5 : 1;
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top, textAlign: 'center', fontFamily: FONT,
      transform: `scale(${flyS}) translateY(${P.fly ? 0 : -out * 40}px)`, transformOrigin: '50% 70%',
      opacity: P.fly ? 1 - out * out : 1 - out, filter: out > 0.02 ? `blur(${out * (P.fly ? 22 : 12)}px)` : 'none' }}>
      {P.l.map((line, li) => (
        <div key={li} style={{ font: `700 ${size}px/${gap} ${FONT}`, letterSpacing: -size * 0.035 }}>
          {parseLine(line).map(({ w, r }, wi) => {
            const idx = k++;
            const p = pop(f, P.at + idx * WORD, FPS, { damping: 14, stiffness: 170, mass: 0.6 });
            return <span key={wi} style={{ display: 'inline-block', marginRight: size * 0.24, color: r ? RED : INK, opacity: Math.min(1, p * 1.6),
              transform: `translateY(${(1 - Math.min(1, p)) * 36}px) scale(${0.92 + 0.08 * Math.min(1.04, p)})`,
              filter: p < 0.96 ? `blur(${(1 - Math.min(1, p)) * 10}px)` : 'none', textShadow: r ? '0 10px 30px rgba(220,38,38,.18)' : 'none' }}>{w}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

// ---------- 1. hook: the brand rolls under "Sales Advisor", no box, a red line draws under it ----------
const BRANDS = ['Proton', 'Perodua', 'Jaecoo', 'Honda', 'Toyota'];
const Hook = ({ lang }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const ROW = 180, LAPS = 3, LAND = 2.4;
  const total = (LAPS * BRANDS.length + BRANDS.length - 1) * ROW;
  const curve = (x) => 1 - Math.pow(1 - x, 3.4);
  const run = interpolate(t, [0.35, LAND], [0, 1], { ...clamp, easing: curve });
  const runN = interpolate(t + 1 / FPS, [0.35, LAND], [0, 1], { ...clamp, easing: curve });
  const settle = spring({ frame: f - Math.round(LAND * FPS), fps: FPS, config: { damping: 8, stiffness: 200, mass: 0.5 } });
  const pos = run * total + (t >= LAND ? (1 - settle) * -22 : 0);
  const blur = Math.min(9, Math.abs(runN - run) * total / 16);
  const items = []; for (let i = 0; i < (LAPS + 1) * BRANDS.length + 2; i++) items.push(BRANDS[i % BRANDS.length]);
  const a = pop(f, 0.05);
  const line = interpolate(t, [LAND, LAND + 0.45], [0, 1], { ...clamp, easing: curve });
  const hh = shake(t, 0.6);
  const exit = interpolate(t, [3.2, 3.5], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Ambient />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, transform: `translate(${hh.x}px, ${hh.y - exit * 40}px)`, opacity: 1 - exit, filter: exit > 0.02 ? `blur(${exit * 12}px)` : 'none' }}>
        <div style={{ textAlign: 'center', font: `700 100px/1 ${FONT}`, letterSpacing: -3.5, color: INK, opacity: Math.min(1, a * 1.5), transform: `translateY(${(1 - a) * 40}px)` }}>{C[lang].advisor}</div>
        <div style={{ position: 'relative', height: ROW, marginTop: 30, overflow: 'hidden',
          WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 26%, #000 74%, transparent 100%)', maskImage: 'linear-gradient(180deg, transparent 0%, #000 26%, #000 74%, transparent 100%)' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: -pos, filter: blur > 0.3 ? `blur(${blur}px)` : 'none' }}>
            {items.map((b, i) => <div key={i} style={{ height: ROW, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 150px/1 ${FONT}`, letterSpacing: -6, color: RED }}>{b}</div>)}
          </div>
        </div>
        <div style={{ margin: '14px auto 0', width: 560 * line, height: 10, borderRadius: 5, background: RED }} />
      </div>
    </AbsoluteFill>
  );
};

const RedCard = ({ top, big, logo }) => {
  const f = useCurrentFrame();
  const p = pop(f, 0.0, FPS, { damping: 14, stiffness: 260, mass: 0.6 });
  const q = pop(f, 0.12, FPS, { damping: 14, stiffness: 220, mass: 0.6 });
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(120% 80% at 50% 42%, #ef4444 0%, #dc2626 45%, #a51b1b 100%)' }}>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.10) 0%, transparent 35%, rgba(0,0,0,0.28) 100%)' }} />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 680, textAlign: 'center' }}>
        <div style={{ font: `700 80px/1.05 ${FONT}`, color: 'rgba(255,255,255,0.9)', letterSpacing: -2, opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 30}px)` }}>{top}</div>
        {logo
          ? <Img src={asset('drevo-logo-white.png')} style={{ width: 760, marginTop: 36, opacity: Math.min(1, q * 1.5), transform: `scale(${1.25 - 0.25 * q})`, filter: 'brightness(0) invert(1) drop-shadow(0 18px 40px rgba(80,0,0,.45))' }} />
          : <div style={{ font: `700 118px/1 ${FONT}`, color: '#fff', letterSpacing: -5, marginTop: 22, opacity: Math.min(1, q * 1.5), transform: `scale(${1.25 - 0.25 * q})`, textShadow: '0 18px 50px rgba(80,0,0,0.45)' }}>{big}</div>}
      </div>
    </AbsoluteFill>
  );
};

// ---------- a filmed take on a monitor, the handheld camera on keys [take time, x, y, scale] ----------
const Shot = ({ take, clk, ratio = 1.6, keys, lead = LEAD, cursorOut = 99, children }) => {
  const F = useCurrentFrame(); const LF = Math.round(lead * FPS);
  const f = Math.max(0, F - LF); const t = f / FPS;
  const SW = 1000, SH = SW / ratio, SX = 40, SY = Math.min(720, 1260 - SH + 20);
  const MOVE = { damping: 18, stiffness: 55, mass: 1 };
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
  const cy = interpolate(cam.s, [1, 1.6], [SY + SH / 2, 1080], clamp);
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
      {children}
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
  const f = useCurrentFrame(); const t = f / FPS;
  const hh = shake(t, 1);
  const rise = spring({ frame: f - 4, fps: FPS, config: { damping: 16, stiffness: 80, mass: 1 } });
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Ambient />
      <div style={{ position: 'absolute', left: (1080 - 384) / 2 + hh.x, top: 430 + (1 - rise) * 900 + hh.y, transform: `rotate(${hh.r * 1.3}deg)` }}>
        <Phone w={360}><OffthreadVideo src={asset(`takes/sbrandsphone-${lang}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></Phone>
      </div>
      <Say phrases={C[lang].cta} end={6.6} />
    </AbsoluteFill>
  );
};

const Fine = ({ text }) => <div style={{ position: 'absolute', left: 60, right: 60, top: 352, textAlign: 'center', font: `500 26px ${FONT}`, color: 'rgba(11,12,15,0.5)' }}>{text}</div>;

export const DrevoLiveAd = ({ lang = 'ms' }) => {
  const L = C[lang];
  const tw = lang === 'en' ? twEn : twMs;
  return (
    <AbsoluteFill style={{ background: '#fff' }}>
      <Sequence {...S('hook')}><Hook lang={lang} /></Sequence>
      <Sequence {...S('intro')}><AbsoluteFill><Ambient /><Say phrases={L.intro} end={AT.intro[1]} top={640} size={112} /></AbsoluteFill></Sequence>
      <Sequence {...S('meet')}><RedCard top={L.meet} logo /></Sequence>
      <Sequence {...S('page')}>
        <Shot take="pagefull-ms" clk={pageClk} cursorOut={9.6}
          keys={[[0, 0.5, 0.5, 1], [0.2, 0.22, 0.42, 1.9], [2.2, 0.5, 0.45, 1.3], [5.2, 0.5, 0.45, 1.15], [7.0, 0.72, 0.5, 1.75]]}>
          <Say phrases={L.page} end={AT.page[1]} />
        </Shot>
      </Sequence>
      <Sequence {...S('brands')}><StudioBrands lang={lang} lead={LEAD} noText /><Say phrases={L.brands} end={AT.brands[1]} /></Sequence>
      <Sequence {...S('scene')}><StudioScene lang={lang} lead={LEAD} noText /><Say phrases={L.scene} end={AT.scene[1]} /></Sequence>
      <Sequence {...S('pro')}><RedCard top={L.pro1} big={L.pro2} /></Sequence>
      <Sequence {...S('follow')}>
        <Shot take={`thisweek-${lang}`} clk={tw} cursorOut={3.3}
          keys={[[0, 0.5, 0.5, 1], [0.2, 0.3, 0.32, 1.6], [1.9, 0.6, 0.28, 1.3], [3.3, 0.5, 0.42, 1.15]]}>
          <Say phrases={L.follow} end={AT.follow[1]} />
          <Fine text={L.sample} />
        </Shot>
      </Sequence>
      <Sequence {...S('cta')}><Cta lang={lang} /></Sequence>
    </AbsoluteFill>
  );
};
