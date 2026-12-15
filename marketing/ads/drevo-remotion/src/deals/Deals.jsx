// Drevo Deals ad (briefs/brand-deals.md). DARK world, like the loan-check reference: one phone, a spotlight
// on the real element, two-line headline. Every screen is a REAL component on sample data
// (harness/deals.jsx -> public/real/deals-*.png). Malay only (owner, 2026-12-15).
import React from 'react';
import { AbsoluteFill, Sequence, Img, Audio, staticFile, useCurrentFrame, interpolate } from 'remotion';
import { FPS, sec, pop, clamp, ease, lerp, parseLine } from '../lib';
import { FONT, RED } from '../ui';
import RECTS from './rects.json';
import TIMING from './timeline.json';

export const D_DUR = TIMING.dur;
export const D_TL = TIMING.scenes;
const TAP = TIMING.taps;
const WHITE = '#fff';
const MUTE = 'rgba(255,255,255,0.62)';

const COPY = {
  hook: ['Pembeli scroll, tak jumpa', '*tawaran terbaik.*'],
  logo: ['Drevo Deals.', '*Tawaran dibanding.*'],
  deals: ['Satu tempat,', '*semua tawaran dibanding.*'],
  intro: ['Pembeli dah cari kat sini.', '*Letak tawaran sendiri.*'],
  offer: ['Seminit satu model.', '*Percuma letak.*'],
  page: ['Halaman sendiri pun tunjuk tawaran.', '*Letak pautan kat bio TikTok.*'],
  cta: ['Tiada tawaran,', '*tak muncul.*'],
  fine: 'Contoh data. Tawaran ditulis penasihat sendiri.',
  fineOffer: 'Contoh data. Letak tawaran yang boleh dipenuhi.',
  pill: 'Buka Drevo, tekan Mula',
  pill2: 'drevo.my',
  small: 'Kat tawaran jenama. Untuk penasihat kereta baharu, Premium.',
  sample: 'Contoh',
};

// ---------- the dark world: near-black navy, a red glow rising from the bottom ----------
const World = () => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{ background: '#070A12' }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 700px at ${540 + Math.sin(t * 0.4) * 120}px 1980px, rgba(220,38,38,0.55), transparent 70%), radial-gradient(700px 500px at 540px 0px, rgba(255,255,255,0.05), transparent 70%)` }} />
    </AbsoluteFill>
  );
};

// ---------- headline: white words, the red part in italics-free bold red; blurs in word by word ----------
const Head = ({ lines, at = 0.05, top = 150, size = 92 }) => {
  const f = useCurrentFrame();
  let k = 0;
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top, textAlign: 'center', fontFamily: FONT }}>
      {lines.map((line, li) => (
        <div key={li} style={{ font: `700 ${size}px/1.06 ${FONT}`, letterSpacing: -3, color: WHITE }}>
          {parseLine(line).map(({ w, r }, i) => {
            const idx = k++;
            const p = pop(f, at + idx * 0.065);
            const blur = (1 - Math.min(1, p)) * 14;
            return <span key={i} style={{ display: 'inline-block', marginRight: size * 0.22, opacity: Math.min(1, p * 1.4), filter: blur > 0.05 ? `blur(${blur}px)` : 'none',
              transform: `translateY(${(1 - p) * 60}px)`, color: r ? '#ff4d4d' : WHITE, textShadow: r ? '0 10px 40px rgba(220,38,38,.55)' : 'none' }}>{w}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

const FinePrint = ({ text, top = 450 }) => (
  <div style={{ position: 'absolute', left: 60, right: 60, top, textAlign: 'center', font: `500 26px ${FONT}`, color: MUTE }}>{text}</div>
);

// ---------- THE phone: one device for the whole ad ----------
const PH_X = 220, PH_Y = 520, PH_W = 640, PH_H = 900, K = PH_W / 390;
const Phone = ({ children, rise = 1 }) => (
  <div style={{ position: 'absolute', left: PH_X - 14, top: PH_Y - 14 + (1 - rise) * 120, width: PH_W + 28, height: PH_H + 28, padding: 14, borderRadius: 74, opacity: rise,
    background: 'linear-gradient(160deg,#2a2d35,#0b0c0f)', boxShadow: '0 60px 140px rgba(0,0,0,0.65), 0 0 120px rgba(220,38,38,0.25), inset 0 1px 0 rgba(255,255,255,0.18)' }}>
    <div style={{ position: 'relative', width: PH_W, height: PH_H, borderRadius: 60, overflow: 'hidden', background: '#0b0d12' }}>{children}</div>
  </div>
);

// A window onto a real capture. src = capture file, (ox, oy) = the CSS px of the capture at the window's
// top-left, spot = a rect (CSS px of the capture) that stays sharp inside a soft glow while the rest blurs and dims.
const Screen = ({ file, w, h, ox, oy = 0, spot, spotAt = 0, spotOut = 99, blur = 7, dim = 0.42, scale = 1, children }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const s = spot ? lerp(f, sec(spotAt), sec(spotAt + 0.45), 0, 1) * (1 - lerp(f, sec(spotOut), sec(spotOut + 0.35), 0, 1)) : 0;
  const img = (extra) => <Img src={staticFile(`real/${file}`)} style={{ position: 'absolute', width: w * K * scale, height: h * K * scale, left: -ox * K * scale, top: -oy * K * scale, ...extra }} />;
  const pad = 8;
  return (
    <AbsoluteFill>
      {img({ filter: s > 0.01 ? `blur(${blur * s}px) brightness(${1 - (1 - dim) * s})` : 'none' })}
      {spot && s > 0.01 && (
        <div style={{ position: 'absolute', left: (spot.x - ox - pad) * K * scale, top: (spot.y - oy - pad) * K * scale, width: (spot.w + pad * 2) * K * scale, height: (spot.h + pad * 2) * K * scale,
          borderRadius: 22, overflow: 'hidden', opacity: s, boxShadow: `0 0 ${60 * s}px rgba(255,255,255,0.55), 0 0 0 3px rgba(255,255,255,0.7)` }}>
          <Img src={staticFile(`real/${file}`)} style={{ position: 'absolute', width: w * K * scale, height: h * K * scale, left: -(spot.x - pad) * K * scale, top: -(spot.y - pad) * K * scale }} />
        </div>
      )}
      {children}
    </AbsoluteFill>
  );
};

// a tap: finger moves to the target, ring pops
const Tap = ({ x, y, at }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const move = lerp(f, sec(at - 0.8), sec(at - 0.05), 0, 1);
  const since = t - at; const ring = since > 0 && since < 0.5 ? since / 0.5 : null;
  return (
    <>
      {ring !== null && <div style={{ position: 'absolute', left: x - 55, top: y - 55, width: 110, height: 110, borderRadius: 55, border: `5px solid #fff`, opacity: 1 - ring, transform: `scale(${0.3 + ring * 1.1})` }} />}
      <svg width="58" height="58" viewBox="0 0 24 24" style={{ position: 'absolute', left: x - 8 + (1 - move) * 170, top: y - 5 + (1 - move) * 280, opacity: Math.min(1, move * 3), transform: `scale(${since > 0 && since < 0.12 ? 0.82 : 1})`, filter: 'drop-shadow(0 8px 12px rgba(0,0,0,.6))' }}>
        <path d="M4 2l15 11-7 1-3 7z" fill="#0B0C0F" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </>
  );
};

// crossfade between two things inside the phone
const Fade = ({ from, to, children }) => {
  const f = useCurrentFrame();
  const o = lerp(f, sec(from), sec(from + 0.35), 0, 1) * (1 - lerp(f, sec(to - 0.35), sec(to), 0, 1));
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

// ---------- scenes ----------
const Bubble = ({ at, me, children, top }) => {
  const f = useCurrentFrame(); const p = pop(f, at);
  return <div style={{ position: 'absolute', top, [me ? 'right' : 'left']: 28, maxWidth: 440, padding: '22px 28px', borderRadius: 32, background: me ? '#1f2937' : '#16a34a22', border: '1px solid rgba(255,255,255,0.12)',
    font: `500 34px/1.3 ${FONT}`, color: WHITE, opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 50}px) scale(${0.92 + 0.08 * Math.min(1, p)})` }}>{children}</div>;
};

const Hook = () => (
  <>
    <Head lines={COPY.hook} size={74} at={-0.8} />
    <FinePrint text={COPY.fine} />
    <Phone rise={1}>
      <div style={{ position: 'absolute', inset: 0, background: '#0b141a' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 120, background: '#1f2c34', display: 'flex', alignItems: 'center', padding: '0 34px', font: `700 36px ${FONT}`, color: WHITE }}>Pembeli (contoh)</div>
      <Bubble at={-0.6} top={170}>Dah lama scroll TikTok &amp; Facebook.</Bubble>
      <Bubble at={1.2} top={350} me>Tak jumpa SA yang bagi tawaran terbaik.</Bubble>
      <Bubble at={2.3} top={570}>Semua suruh PM dulu, harga tak nampak.</Bubble>
      <div style={{ position: 'absolute', left: 36, bottom: 40, font: `500 26px ${FONT}`, color: 'rgba(255,255,255,0.4)' }}>{COPY.sample}</div>
    </Phone>
  </>
);

const Logo = () => {
  const f = useCurrentFrame();
  const p = pop(f, 0.1);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', justifyContent: 'center', opacity: Math.min(1, p * 1.4), transform: `scale(${0.85 + 0.15 * Math.min(1, p)})`, filter: `drop-shadow(0 0 ${60 * p}px rgba(220,38,38,0.7))` }}>
        <Img src={staticFile('real/drevo-logo-white.png')} style={{ width: 760, height: 760 * 120 / 688 }} />
      </div>
      <Head lines={COPY.logo} top={760} />
    </>
  );
};

const Intro = () => {
  const I = RECTS['wiz-intro']; const M = RECTS['wiz-model'];
  const f = useCurrentFrame();
  return (
    <>
      <Head lines={COPY.intro} size={74} />
      <FinePrint text={COPY.fineOffer} />
      <Phone>
        <Fade from={0} to={2.4}>
          <Screen file="deals-wiz-intro.png" w={390} h={844} ox={12} oy={330}>
            <Tap x={(I.start.x + I.start.w / 2 - 12) * K} y={(I.start.y + I.start.h / 2 - 330) * K} at={1.5} />
          </Screen>
        </Fade>
        <Fade from={2.1} to={99}>
          <Screen file="deals-wiz-model.png" w={390} h={844} ox={12} oy={-5} spot={M.until} spotAt={1.6}>
          </Screen>
        </Fade>
      </Phone>
    </>
  );
};

const Offer = () => {
  const M = RECTS['wiz-filled'];
  const spot = { x: 34, y: 280, w: 322, h: 130 };   // rebate + the first gift chips only (no insurance / warranty rows)
  return (
    <>
      <Head lines={COPY.offer} />
      <FinePrint text={COPY.fineOffer} />
      <Phone>
        <Fade from={-1} to={2.9}>
          <Screen file="deals-wiz-filled.png" w={390} h={844} ox={12} oy={150} spot={spot} spotAt={-1} spotOut={2.3} />
        </Fade>
        <Fade from={2.6} to={99}>
          <Screen file="deals-wiz-done.png" w={390} h={844} ox={12} oy={560} />
        </Fade>
      </Phone>
    </>
  );
};

const BuyerDeals = () => {
  const P = RECTS.page;
  return (
    <>
      <Head lines={COPY.deals} size={74} />
      <FinePrint text={COPY.fine} />
      <Phone>
        <Fade from={-1} to={3.3}>
          <Screen file="deals-page.png" w={390} h={3515} ox={12} oy={600} spot={P.card} spotAt={0.4} spotOut={2.7} blur={6} dim={0.5}>
            <Tap x={(P.wa.x + P.wa.w / 2 - 12) * K} y={(P.wa.y + P.wa.h / 2 - 600) * K} at={2.2} />
          </Screen>
        </Fade>
        <Fade from={3.0} to={99}>
          <Screen file="deals-compare.png" w={390} h={844} ox={0} oy={262} />
        </Fade>
      </Phone>
    </>
  );
};

const Page = () => {
  const A = RECTS['adv-promo']; const B = RECTS['adv-book'];
  const askY = A.ask.y - A.box.y;
  return (
    <>
      <Head lines={COPY.page} size={66} top={120} />
      <FinePrint text={COPY.fine} top={470} />
      <Phone>
        <Fade from={-1} to={2.4}>
          <Screen file="deals-adv-promo.png" w={390} h={640} ox={0} oy={96}>
            <Tap x={(A.ask.x + A.ask.w / 2) * K} y={(askY + A.ask.h / 2 - 96) * K} at={TAP.ask - 21.5} />
          </Screen>
        </Fade>
        <Fade from={2.1} to={99}>
          <Screen file="deals-adv-book.png" w={390} h={900} ox={0} oy={0} />
        </Fade>
      </Phone>
    </>
  );
};

const Cta = () => {
  const f = useCurrentFrame(); const p = pop(f, 0.6);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 430, display: 'flex', justifyContent: 'center', filter: 'drop-shadow(0 0 50px rgba(220,38,38,0.6))' }}>
        <Img src={staticFile('real/drevo-logo-white.png')} style={{ width: 640, height: 640 * 120 / 688 }} />
      </div>
      <Head lines={COPY.cta} top={640} size={110} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1060, display: 'flex', justifyContent: 'center', opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 60}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '26px 40px', borderRadius: 999, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.35)', font: `700 40px ${FONT}`, color: WHITE, boxShadow: '0 0 80px rgba(255,255,255,0.14)' }}>
          <span>{COPY.pill}</span><span style={{ color: '#ff4d4d' }}>{COPY.pill2}</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 1190, textAlign: 'center', font: `500 28px ${FONT}`, color: MUTE }}>{COPY.small}</div>
    </>
  );
};

const SCENES = { hook: Hook, logo: Logo, deals: BuyerDeals, intro: Intro, offer: Offer, page: Page, cta: Cta };

export const DealsAd = ({ audio = true }) => (
  <AbsoluteFill style={{ background: '#070A12' }}>
    <World />
    {D_TL.map(([k, at, len]) => {
      const S = SCENES[k];
      return <Sequence key={k} from={sec(at)} durationInFrames={sec(len)}><S /></Sequence>;
    })}
    {audio && <Audio src={staticFile('audio/deals-ms.wav')} />}
  </AbsoluteFill>
);
