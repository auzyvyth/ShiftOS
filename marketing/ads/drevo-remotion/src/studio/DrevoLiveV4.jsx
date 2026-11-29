// "Drevo untuk Sales Advisor" v4 (owner, 2026-11-29, after an outside review): ~43 s, a DARK automotive room
// (owner's pick for this ad only; the house rule is 60/30/10 white), ONE big monitor from 8.5 s to 36 s whose
// screen slides between the real takes (page > Live studio > one tap > This week) while one handheld camera
// moves within the same picture, the owner's lines narrated in fewer screens, ONE red card (Drevo), phone CTA.
import React from 'react';
import { AbsoluteFill, Freeze, Img, OffthreadVideo, Sequence, useCurrentFrame, spring, interpolate, Easing } from 'remotion';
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
const C = {
  ms: {
    advisor: 'Sales Advisor',
    intro: [{ at: 3.7, l: ['Nak naikkan *sales*', '*setiap* *bulan?*'] }, { at: 5.8, l: ['Dan nampak', '*lebih* *profesional?*'], fly: true }],
    meet: 'Kenalkan,',
    screen: [
      { at: 9.4, l: ['Page sendiri,', '*lead* *kenal* *siapa* *awak*'] },
      { at: 12.2, l: ['Pilih *model*,', '*tengok* *varian,*'] },
      { at: 16.9, l: ['kira *ansuran*', '*terus* *di* *page,*'] },
      { at: 21.0, l: ['dan terus', '*booking.*'] },
      { at: 26.5, l: ['Live presentation', '*kemas* *&* *cantik,*'] },
      { at: 28.6, l: ['untuk', '*semua* *jenama.*'] },
      { at: 31.9, l: ['Satu tekan,', '*penonton* *terus* *nampak.*'] },
      { at: 38.7, l: ['Ramai prospek?', '*Drevo* *ingatkan*'] },
      { at: 40.9, l: ['siapa nak', '*follow* *up.*'] },
      { at: 43.5, l: ['Road tax & insurans', '*customer* *nak* *tamat?*'] },
      { at: 45.5, l: ['Drevo bagi tahu,', '*awak* *tolong* *renew.*'] },
      { at: 47.7, l: ['Poster kiraan loan,', '*siap* *satu* *tekan.*'] },
      { at: 50.4, l: ['Tukar gaya,', '*terus* *post.*'] },
      { at: 53.5, l: ['Loan check,', '*semak* *fail* *dulu*'] },
      { at: 55.8, l: ['sebelum', '*hantar* *bank.*'] },
    ],
    cta: [{ at: 0.4, l: ['Cuba Premium', '*percuma* *7* *hari.*'] }, { at: 2.6, l: ['Mula di', '*drevo.my*'] }, { at: 4.4, l: ['atau mesej saya,', '*saya* *tolong* *set-up.*'] }],
    sample: 'Contoh pembeli dan data.',
  },
  en: {
    advisor: 'Sales Advisor',
    intro: [{ at: 3.7, l: ['Want more *sales*', '*every* *month?*'] }, { at: 5.8, l: ['And to look', '*more* *professional?*'], fly: true }],
    meet: 'Meet',
    screen: [
      { at: 9.4, l: ['Your own page,', '*leads* *see* *who* *you* *are*'] },
      { at: 12.2, l: ['Pick a *model*,', '*see* *the* *variants,*'] },
      { at: 16.9, l: ['work out the *instalment*', '*right* *on* *the* *page,*'] },
      { at: 21.0, l: ['and they can', '*book* *you.*'] },
      { at: 26.5, l: ['Live presentation,', '*clean* *&* *sharp,*'] },
      { at: 28.6, l: ['for', '*every* *brand.*'] },
      { at: 31.9, l: ['One tap,', '*viewers* *see* *it.*'] },
      { at: 38.7, l: ['Lots of prospects?', '*Drevo* *reminds* *you*'] },
      { at: 40.9, l: ['who to', '*follow* *up.*'] },
      { at: 43.5, l: ['Road tax & insurance', '*running* *out?*'] },
      { at: 45.5, l: ['Drevo tells you,', '*you* *help* *renew.*'] },
      { at: 47.7, l: ['Loan posters,', '*one* *tap.*'] },
      { at: 50.4, l: ['Change the style,', '*post* *it.*'] },
      { at: 53.5, l: ['Loan check:', '*fix* *the* *file*'] },
      { at: 55.8, l: ['before', '*the* *bank* *sees* *it.*'] },
    ],
    cta: [{ at: 0.4, l: ['Try Premium', '*free* *for* *7* *days.*'] }, { at: 2.6, l: ['Start at', '*drevo.my*'] }, { at: 4.4, l: ['or message me,', '*I’ll* *set* *you* *up.*'] }],
    sample: 'Sample buyers and data.',
  },
};

const MON = [9.3, 59.2];          // the monitor is on screen (ad seconds)
const CTA_AT = 59.2;
export const V4_DUR = 65.8;
// Screen takes: [take, vs (ad second the take starts), boundary to the next, clicks]
const SEGS = (lang) => [
  { take: 'pagemodels-ms', vs: 10.1, end: 26.4, clk: pageClk },
  { take: `sbrands-${lang}`, vs: 26.4, end: 31.8, clk: brandsClk },
  { take: `sscene-${lang}`, vs: 31.8, end: 38.6, clk: sceneClk },
  { take: `thisweek-${lang}`, vs: 38.6, end: 43.4, clk: null },
  { take: `renewals-${lang}`, vs: 43.4, end: 47.6, clk: null },
  { take: `poster-${lang}`, vs: 47.6, end: 53.4, clk: lang === 'en' ? posterEn : posterMs },
  { take: `loancheck-${lang}`, vs: 53.4, end: 59.8, clk: lang === 'en' ? lcEn : lcMs },
];
// Camera keys over the monitor: [ad second, focus x, focus y (0..1 of the screen), scale]
const KEYS = [
  [9.3, 0.5, 0.5, 1.0], [11.2, 0.22, 0.42, 1.6], [12.4, 0.5, 0.5, 1.1], [14.0, 0.5, 0.45, 1.15], [15.8, 0.7, 0.45, 1.45],
  [17.5, 0.5, 0.5, 1.1], [19.0, 0.72, 0.55, 1.45], [21.0, 0.5, 0.5, 1.05], [23.3, 0.72, 0.5, 1.5], [25.8, 0.5, 0.5, 1.0],
  [27.0, 0.36, 0.5, 1.35], [31.4, 0.5, 0.5, 1.0],
  [32.4, 0.55, 0.5, 1.12],                       // one tap: the camera stays still, only the cursor moves (owner)
  [35.8, 0.37, 0.45, 1.55], [38.2, 0.5, 0.5, 1.0],
  [39.2, 0.35, 0.35, 1.45], [40.6, 0.55, 0.3, 1.2], [42.9, 0.5, 0.45, 1.0],
  [43.9, 0.42, 0.3, 1.35], [47.1, 0.5, 0.5, 1.0],
  [48.1, 0.33, 0.5, 1.35], [52.9, 0.5, 0.5, 1.0],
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
const Room = ({ glowY = 900, floor = true }) => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 620px at ${540 + Math.sin(t * 0.3) * 60}px ${glowY}px, rgba(220,38,38,0.32), transparent 70%)` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(1200px 500px at 50% -10%, rgba(255,255,255,0.06), transparent 70%)' }} />
      {floor && <div style={{ position: 'absolute', left: 0, right: 0, top: 1380, bottom: 0, background: 'linear-gradient(180deg, #121318 0%, #07080b 60%)' }} />}
      {floor && <div style={{ position: 'absolute', left: 0, right: 0, top: 1379, height: 2, background: 'linear-gradient(90deg, transparent, rgba(239,68,68,.55), transparent)' }} />}
    </AbsoluteFill>
  );
};

const WORD = 0.17;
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

const BRANDS = ['Proton', 'Perodua', 'Jaecoo', 'Honda', 'Toyota'];
const BEAT0 = 0.35, BEAT = 0.58;                 // owner: each brand rolls on and is shown, on a tempo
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
  const exit = interpolate(t, [3.4, 3.7], [0, 1], clamp);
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

const Phone = ({ w, children }) => {
  const h = w * 844 / 390;
  return (
    <div style={{ width: w + 24, height: h + 24, padding: 12, borderRadius: 64, background: 'linear-gradient(160deg,#2a2d33,#0b0c0f)', boxShadow: '0 60px 120px rgba(0,0,0,0.6), 0 0 80px rgba(239,68,68,.18), inset 0 1px 0 rgba(255,255,255,0.18)' }}>
      <div style={{ position: 'relative', width: w, height: h, borderRadius: 52, overflow: 'hidden', background: '#000' }}>{children}</div>
    </div>
  );
};

export const DrevoLiveV4 = ({ lang = 'ms' }) => {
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
  return (
    <AbsoluteFill style={{ background: BG, overflow: 'hidden' }}>
      <Room glowY={showMon ? 980 : 900} floor={t >= MON[0]} />
      {t < 7.8 && <><Hook lang={lang} /><Say phrases={L.intro} end={7.8} top={680} size={104} /></>}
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
      {t >= 38.6 && t < CTA_AT && <div style={{ position: 'absolute', left: 60, right: 60, top: 330, textAlign: 'center', font: `500 26px ${FONT}`, color: 'rgba(255,255,255,0.5)' }}>{L.sample}</div>}
      {t >= CTA_AT && (
        <>
          <div style={{ position: 'absolute', left: (1080 - 384) / 2 + ph.x, top: 440 + (1 - phoneRise) * 1100 + ph.y, transform: `rotate(${ph.r * 1.3}deg)` }}>
            <Phone w={360}><Sequence from={Math.round(CTA_AT * FPS)} layout="none"><OffthreadVideo src={asset(`takes/sbrandsphone-${lang}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></Sequence></Phone>
          </div>
          <Sequence from={Math.round(CTA_AT * FPS)} layout="none"><Say phrases={L.cta} end={V4_DUR - CTA_AT} /></Sequence>
        </>
      )}
      <Sequence from={Math.round(7.8 * FPS)} durationInFrames={Math.round(1.5 * FPS)}><RedCard top={L.meet} /></Sequence>
    </AbsoluteFill>
  );
};
