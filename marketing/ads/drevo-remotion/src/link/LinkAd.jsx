// "Give your link, not your number" (briefs/link-not-number.md). One scene + the CTA card.
// The thread is drawn in a Threads-like dark layout (no Threads logo, name or Meta mark, made-up people).
// Seller 2 links the CAR. Its preview = the car's real share picture + og:title. The car page and the
// Contact sheet are screenshots of the LIVE page (drevo.my/showroom/toyota-alphard-2025-2893, the
// owner's own listing), and the chat's text is the message the page's WhatsApp button builds
// (waEnquiryMessage + enquiryCarLink, src/utils/enquiryLink.js; the ?e= code is a sample of its format).
// The chat screen is OUR drawing of "a chat": no WhatsApp logo, name in its chrome, or green.
import React from 'react';
import { AbsoluteFill, Sequence, Img, Audio, staticFile, useCurrentFrame, interpolate } from 'remotion';
import { FPS, sec, pop, clamp, ease, easeIO, lerp } from '../lib';
import { Heart, MessageCircle, Repeat2, Send, Bookmark, ArrowLeft, Bell, ChevronRight } from 'lucide-react';
import { Ambient, Headline, Fine, FONT, RED, RED2, INK, MUTED } from '../ui';
import { Cta } from '../scenes/Features';
import TIMING from './timeline.json';

export const L_TL = TIMING.scenes;
export const L_DUR = TIMING.dur;

// The number is fake on purpose (never a real person's line).
const NUMBER = '012 000 0123';
const SLUG = 'toyota-alphard-2025-2893';
const LINK = `drevo.my/showroom/${SLUG}`;
const MSG = `Hi, I'm interested in the Toyota Alphard Z listed at RM 295,000.\n\nFound on Drevo: https://${LINK}?e=7Kq2xP9mVb3T`;
// Where the live page's buttons sit, in its 390x844 CSS px (captured with Playwright, both languages).
// Captured at a 390x560 viewport so the phone can be shown big; the bottom bar and the sheet are fixed
// to the bottom in the app, so a shorter screen shows exactly this.
const BTN = { contact: { ms: { x: 120, y: 523.5 }, en: { x: 110, y: 523.5 } }, wa: { x: 195, y: 358 } };


const COPY = {
  ms: {
    open: ['Ramai cari kereta.', '*Siapa dapat pembeli?*'],
    hA: ['Takda orang rajin', '*simpan nombor.*'],
    hB: ['Dia nampak kereta,', '*terus WhatsApp.*'],
    hC: ['Nombor dah ada', '*dalam WhatsApp dia.*'],
    card: ['Jangan bagi nombor.', 'Bagi pautan.'],
    post: ['Ada tak yang jual ', 'Alphard bawah RM300k', '? Tahun 2023 ke atas.'],
    hQ: ['Kalau jadi pembeli,', '*nak tekan yang mana?*'],
    replyTitle: 'Balas', views: '32 tontonan', community: 'Kereta Malaysia',
    r1: 'Ada bro. Boleh wasap ya.', r2: 'Ada. Ni unit dia:',
    og: '2025 Toyota Alphard Z dijual di Kuala Lumpur — RM 295,000 | Drevo',
    ago: ['2j', '2j', 'baru'],
    online: 'dalam talian', composer: ['Mesej dah siap.', 'Tekan hantar.'],
    fine: 'Thread contoh. Halaman kereta dan mesej ni betul-betul dari Drevo.',
    cta: { cta1: 'Pautan sendiri,', cta2: 'percuma.', cta3: 'Drevo Lite: halaman sendiri, sampai 10 kereta. Tak perlu kad kredit.', tag: 'Tag kawan yang jual kereta' },
  },
  en: {
    open: ['Everyone wants a car.', '*Who gets the buyer?*'],
    hA: ["Nobody's going to", '*save your number.*'],
    hB: ['They see the car,', '*tap WhatsApp.*'],
    hC: ["Your number's already", '*in their WhatsApp.*'],
    card: ['Stop giving your number.', 'Give your link.'],
    post: ['Anyone selling an ', 'Alphard under RM300k', '? 2023 or newer.'],
    hQ: ['If you were the buyer,', '*which would you tap?*'],
    replyTitle: 'Reply', views: '32 views', community: 'Cars Malaysia',
    r1: 'Got one bro. WhatsApp me ya.', r2: 'Got one. Here it is:',
    og: '2025 Toyota Alphard Z dijual di Kuala Lumpur — RM 295,000 | Drevo',
    ago: ['2h', '1h', 'now'],
    online: 'online', composer: ['Message already written.', 'Just send.'],
    fine: 'Sample thread. The car page and message are really from Drevo.',
    cta: { cta1: 'Get your link,', cta2: 'free.', cta3: 'Drevo Lite: your own page, up to 10 cars. No credit card needed.', tag: 'Tag a friend who sells cars' },
  },
};

// Every screen is a close-up card in the readable box (x 60-900, DESIGN.md s2), from under the headline to 1366.
const BOX = { x: 60, w: 840, top: 452, bottom: 1366 }; BOX.h = BOX.bottom - BOX.top;

// Times inside the thread scene (it starts at 2.0 s in the ad).
const T = {
  r1: 0.5, hA: 1.0, r2: 2.4, hQ: 3.0, pick: 5.0, tapPrev: 5.7, hB: 5.3,
  swap: 6.1, pan: 6.9, tapContact: 7.75, sheet: 7.9, ringWa: 8.25, tapWa: 8.85,
  chat: 9.15, hC: 9.2, ringMsg: 9.7,
};

const TH = { bg: '#101010', ink: '#F3F5F7', mute: '#777777', line: '#333638', blue: '#4D8EFF', chip: '#1E1E1E' };
const ICON = { width: 46, height: 46, strokeWidth: 1.8, color: TH.ink };

const useIn = (at) => { const f = useCurrentFrame(); const p = at <= 0 ? 1 : pop(f, at); return { opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 60}px)` }; };

const Cursor = ({ x, y, at, from = { dx: 160, dy: 260 } }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const move = interpolate(t, [at - 0.7, at - 0.05], [0, 1], { ...clamp, easing: ease });
  const since = t - at;
  if (t < at - 0.75 || since > 0.6) return null;
  const ring = since > 0 && since < 0.5 ? since / 0.5 : null;
  return (
    <>
      {ring !== null && <div style={{ position: 'absolute', left: x - 55, top: y - 55, width: 110, height: 110, borderRadius: 55, border: `6px solid ${RED}`, opacity: 1 - ring, transform: `scale(${0.3 + ring * 1.1})` }} />}
      <svg width="62" height="62" viewBox="0 0 24 24" style={{ position: 'absolute', left: x - 9 + (1 - move) * from.dx, top: y - 6 + (1 - move) * from.dy, transform: `scale(${since > 0 && since < 0.12 ? 0.82 : 1})`, filter: 'drop-shadow(0 6px 10px rgba(0,0,0,.5))' }}>
        <path d="M4 2l15 11-7 1-3 7z" fill="#0B0C0F" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </>
  );
};

// A red ring that draws attention to one thing before it is tapped.
const Ring = ({ x, y, w, h, at, r = 26 }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const p = interpolate(t, [at, at + 0.3], [0, 1], { ...clamp, easing: ease });
  if (p <= 0) return null;
  return <div style={{ position: 'absolute', left: x - 8, top: y - 8, width: w + 16, height: h + 16, borderRadius: r, border: `6px solid ${RED}`, opacity: p, transform: `scale(${1.08 - 0.08 * p})`, boxShadow: '0 0 40px rgba(220,38,38,.45)' }} />;
};

const HEAD = 104;

// One Threads-style item: avatar column (with the thread line), name + time, then the content.
const Item = ({ letter, red, handle, ago, extra, line, children, style }) => (
  <div style={{ display: 'flex', gap: 22, ...style }}>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ flexShrink: 0, width: 66, height: 66, borderRadius: 33, background: red ? RED : '#3A3D40', color: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 32px ${FONT}` }}>{letter}</div>
      {line && <div style={{ width: 3, flex: 1, marginTop: 10, background: TH.line, borderRadius: 2 }} />}
    </div>
    <div style={{ flex: 1, minWidth: 0, paddingBottom: 20 }}>
      <div style={{ font: `600 32px ${FONT}`, color: TH.ink, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
        {handle}{extra}<span style={{ color: TH.mute, fontWeight: 500, marginLeft: 6 }}>{ago}</span>
      </div>
      {children}
    </div>
  </div>
);

const BODY = { font: `500 37px/1.28 ${FONT}`, color: TH.ink, marginTop: 4 };

// The thread: the buyer's ask, the number reply and the link reply, all on one screen (no scroll),
// then the question "which would you tap?", the number reply dims and the link is tapped.
const Thread = ({ lang }) => {
  const C = COPY[lang];
  const f = useCurrentFrame(); const t = f / FPS;
  const prevRef = React.useRef(null); const r1Ref = React.useRef(null); const panelRef = React.useRef(null);
  const [geo, setGeo] = React.useState({ x: 0, y: 0, w: 0, h: 0, r1y: 0, r1h: 0 });
  React.useLayoutEffect(() => {
    // Measured against the panel on screen (offsetTop is thrown off by the transformed parents).
    const el = prevRef.current; const r1 = r1Ref.current; const pn = panelRef.current; if (!el || !r1 || !pn) return;
    const P = pn.getBoundingClientRect(); const z = P.width / BOX.w || 1; const E = el.getBoundingClientRect(); const R1 = r1.getBoundingClientRect();
    const g = { x: Math.round((E.left - P.left) / z), y: Math.round((E.top - P.top) / z), w: Math.round(E.width / z), h: Math.round(E.height / z), r1y: Math.round((R1.top - P.top) / z), r1h: Math.round(R1.height / z) };
    if (Object.keys(g).some((k) => g[k] !== geo[k])) setGeo(g);
  });
  const enter = pop(f, 0);
  const leave = lerp(f, sec(T.swap), sec(T.swap + 0.35), 0, 1);
  const hl = interpolate(t, [0.35, 0.8], [0, 100], { ...clamp, easing: ease });
  const dim = interpolate(t, [T.pick, T.pick + 0.3], [1, 0.3], clamp);
  const numRing = interpolate(t, [T.hA, T.hA + 0.3, T.pick, T.pick + 0.3], [0, 1, 1, 0], clamp);
  const prev = { x: BOX.x + geo.x, y: BOX.top + geo.y, w: geo.w, h: geo.h };
  return (
    <>
      <div ref={panelRef} style={{ position: 'absolute', left: BOX.x, width: BOX.w, top: BOX.top, height: BOX.h, borderRadius: 44, overflow: 'hidden', background: TH.bg,
        boxShadow: '0 60px 120px rgba(11,12,15,0.35), 0 14px 30px rgba(11,12,15,0.2)', fontFamily: FONT,
        opacity: Math.min(1, enter * 1.4) * (1 - leave), transform: `translateY(${(1 - enter) * 80}px) scale(${1 - leave * 0.06})`, filter: leave > 0.01 ? `blur(${leave * 12}px)` : 'none' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: HEAD, display: 'flex', alignItems: 'center', gap: 26, padding: '0 36px', borderBottom: `1px solid ${TH.line}` }}>
          <ArrowLeft width={42} height={42} color={TH.ink} strokeWidth={2} />
          <div style={{ flex: 1 }}>
            <div style={{ font: `700 38px/1.1 ${FONT}`, color: TH.ink }}>{C.replyTitle}</div>
            <div style={{ font: `500 25px ${FONT}`, color: TH.mute }}>{C.views}</div>
          </div>
          <Bell width={40} height={40} color={TH.ink} strokeWidth={1.8} />
        </div>
        <div style={{ position: 'absolute', left: 36, right: 36, top: HEAD + 18 }}>
          <Item letter="H" handle="hafiz.cari.kereta" ago={C.ago[0]} extra={<><ChevronRight width={26} height={26} color={TH.mute} /><span style={{ color: TH.blue }}>{C.community}</span></>}>
            <div style={BODY}>
              {C.post[0]}
              <span style={{ fontWeight: 700, backgroundImage: 'linear-gradient(rgba(220,38,38,.6), rgba(220,38,38,.6))', backgroundRepeat: 'no-repeat', backgroundSize: `${hl}% 100%`, borderRadius: 8, padding: '0 4px' }}>{C.post[1]}</span>
              {C.post[2]}
            </div>
            <div style={{ display: 'flex', gap: 44, marginTop: 14 }}>{[Heart, MessageCircle, Repeat2, Send, Bookmark].map((I, i) => <I key={i} width={36} height={36} strokeWidth={1.8} color={TH.ink} />)}</div>
          </Item>
          <div style={{ height: 1, background: TH.line, margin: '0 0 22px' }} />
          <div ref={r1Ref} style={{ ...useIn(T.r1), opacity: useIn(T.r1).opacity * dim }}>
            <Item letter="S" handle="seller.satu" ago={C.ago[1]}>
              <div style={BODY}>{C.r1}<br /><b style={{ fontSize: 46, letterSpacing: 1 }}>{NUMBER}</b></div>
            </Item>
          </div>
          <div style={{ height: 1, background: TH.line, margin: '0 0 22px', opacity: dim }} />
          <div style={useIn(T.r2)}>
            <Item letter="P" red handle="premiummotors" ago={C.ago[2]}>
              <div style={BODY}>{C.r2}<br /><span style={{ color: TH.blue, overflowWrap: 'anywhere', fontSize: 32 }}>{LINK}</span></div>
              <div ref={prevRef} style={{ marginTop: 14, display: 'flex', borderRadius: 20, overflow: 'hidden', border: `1px solid ${TH.line}`, background: TH.chip }}>
                <Img src={staticFile('photos/alphard-2025.jpg')} style={{ width: 230, height: 150, objectFit: 'cover', display: 'block', flexShrink: 0 }} />
                <div style={{ padding: '16px 20px', minWidth: 0 }}>
                  <div style={{ font: `500 24px ${FONT}`, color: TH.mute }}>drevo.my</div>
                  <div style={{ font: `600 26px/1.28 ${FONT}`, color: TH.ink, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{C.og}</div>
                </div>
              </div>
            </Item>
          </div>
        </div>
      </div>
      {/* the number the buyer would have to type, ringed while "nobody will save it" is on screen */}
      {numRing > 0 && geo.r1h > 0 && <div style={{ position: 'absolute', left: BOX.x + 18, top: BOX.top + geo.r1y - 12, width: BOX.w - 36, height: geo.r1h - 4, borderRadius: 26, border: '5px dashed rgba(243,245,247,.75)', opacity: numRing * (1 - leave) }} />}
      {t < T.swap && geo.w > 0 && <Ring {...prev} at={T.pick} r={24} />}
      {t < T.swap + 0.1 && geo.w > 0 && <Cursor x={prev.x + 115} y={prev.y + 75} at={T.tapPrev} from={{ dx: 90, dy: 130 }} />}
    </>
  );
};

// The live car page as a close-up: the top (photo, price) first, then the camera moves down to Contact,
// the real sheet slides up, WhatsApp is ringed and tapped, and the chat slides up in the same card.
const K = BOX.w / 390;                        // the 390x560 capture, at the card's width
const PAGE_H = 560 * K; const PAN = PAGE_H - BOX.h;
const PageAndChat = ({ lang }) => {
  const C = COPY[lang];
  const f = useCurrentFrame(); const t = f / FPS;
  const p = pop(f, T.swap);
  const pan = lerp(f, sec(T.pan), sec(T.pan + 0.6), 0, PAN, easeIO);
  const chat = interpolate(t, [T.chat, T.chat + 0.35], [0, 1], { ...clamp, easing: ease });
  const sheet = interpolate(t, [T.sheet, T.sheet + 0.25], [0, 1], { ...clamp, easing: ease });
  const ringP = interpolate(t, [T.ringMsg, T.ringMsg + 0.35], [0, 1], { ...clamp, easing: ease });
  if (t < T.swap - 0.05) return null;
  const at = (b) => ({ x: BOX.x + b.x * K, y: BOX.top + b.y * K - pan });
  const shot = { position: 'absolute', left: 0, top: 0, width: BOX.w, height: PAGE_H };
  const wa = { x: BOX.x + 17 * K, y: BOX.top + 324.5 * K - pan, w: 356 * K, h: 67.5 * K };
  return (
    <>
      <div style={{ position: 'absolute', left: BOX.x, top: BOX.top, width: BOX.w, height: BOX.h, borderRadius: 44, overflow: 'hidden', background: '#fff', fontFamily: FONT,
        opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 90}px) scale(${0.94 + 0.06 * Math.min(1, p)})`,
        boxShadow: '0 50px 110px rgba(11,12,15,0.30), 0 14px 30px rgba(11,12,15,0.18)' }}>
        <div style={{ position: 'absolute', left: 0, top: -pan, width: BOX.w, height: PAGE_H }}>
          <Img src={staticFile(`real/car-page-${lang}.jpg`)} style={shot} />
          {/* the real sheet capture: its dimmed page fades in, the sheet itself (bottom 57%) slides up */}
          <Img src={staticFile(`real/car-sheet-${lang}.jpg`)} style={{ ...shot, opacity: sheet, clipPath: 'inset(0 0 57% 0)' }} />
          <div style={{ ...shot, clipPath: 'inset(43% 0 0 0)' }}>
            <Img src={staticFile(`real/car-sheet-${lang}.jpg`)} style={{ ...shot, opacity: sheet > 0 ? 1 : 0, transform: `translateY(${(1 - sheet) * 57}%)` }} />
          </div>
        </div>
        {/* the chat: a plain drawn messenger screen (ours, no third-party look), the composer already filled */}
        {chat > 0 && (
          <div style={{ position: 'absolute', inset: 0, background: '#F4F4F5', transform: `translateY(${(1 - chat) * 100}%)` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '30px 34px 24px', background: '#fff', borderBottom: '1px solid rgba(11,12,15,0.06)' }}>
              <svg width="40" height="40" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <div style={{ width: 84, height: 84, borderRadius: 42, background: RED, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 40px ${FONT}` }}>P</div>
              <div>
                <div style={{ font: `700 38px ${FONT}`, color: INK }}>premiummotors</div>
                <div style={{ font: `500 28px ${FONT}`, color: MUTED }}>{C.online}</div>
              </div>
            </div>
            <div style={{ position: 'absolute', left: 40, right: 40, top: 220, textAlign: 'center', font: `700 56px/1.2 ${FONT}`, letterSpacing: -1.5, color: INK, opacity: ringP, transform: `translateY(${(1 - ringP) * 30}px)` }}>{C.composer[0]}<br />{C.composer[1]}</div>
            <div style={{ position: 'absolute', left: 30, right: 30, bottom: 34, display: 'flex', alignItems: 'flex-end', gap: 20 }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', background: '#fff', borderRadius: 36, padding: '28px 32px', font: `500 36px/1.38 ${FONT}`, color: INK, boxShadow: '0 4px 14px rgba(11,12,15,0.06)' }}>
                {MSG}
                <div style={{ position: 'absolute', inset: -9, borderRadius: 42, border: `6px solid ${RED}`, opacity: ringP, transform: `scale(${1.06 - 0.06 * ringP})`, boxShadow: '0 0 40px rgba(220,38,38,.4)' }} />
              </div>
              <div style={{ flexShrink: 0, width: 100, height: 100, borderRadius: 50, background: INK, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="48" height="48" viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2-7z" fill="#fff" /></svg>
              </div>
            </div>
          </div>
        )}
      </div>
      {t < T.sheet && <Cursor {...at(BTN.contact[lang])} at={T.tapContact} from={{ dx: 180, dy: -240 }} />}
      {t >= T.sheet && t < T.chat && <Ring {...wa} at={T.ringWa} r={34} />}
      {t >= T.sheet && t < T.chat && <Cursor x={wa.x + wa.w / 2} y={wa.y + wa.h / 2} at={T.tapWa} from={{ dx: 140, dy: 220 }} />}
    </>
  );
};

const OpenScene = ({ lang }) => <Headline lines={COPY[lang].open} instant top={640} size={lang === 'en' ? 96 : 100} />;

const ThreadScene = ({ lang }) => {
  const C = COPY[lang];
  return (
    <>
      <Headline lines={C.hA} at={T.hA} top={216} size={92} out={T.hQ - 0.3} />
      <Headline lines={C.hQ} at={T.hQ} top={216} size={lang === 'en' ? 84 : 88} out={T.hB - 0.3} />
      <Headline lines={C.hB} at={T.hB} top={216} size={lang === 'en' ? 92 : 88} out={T.hC - 0.35} />
      <Headline lines={C.hC} at={T.hC} top={216} size={lang === 'en' ? 84 : 88} />
      <Thread lang={lang} />
      <PageAndChat lang={lang} />
      <Fine text={C.fine} top={BOX.bottom + 30} />
    </>
  );
};

// The line, on its own: a hard cut to full red (the colour change is the cut, STYLE.md).
const RedCard = ({ lang }) => {
  const f = useCurrentFrame();
  const [a, b] = COPY[lang].card;
  const p1 = pop(f, 0.05); const p2 = pop(f, 0.35);
  const line = (p, text, size, top) => (
    <div style={{ position: 'absolute', left: 60, right: 60, top, textAlign: 'center', font: `700 ${size}px/1.05 ${FONT}`, letterSpacing: -4, color: '#fff',
      opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 60}px) scale(${0.96 + 0.04 * Math.min(1, p)})` }}>{text}</div>
  );
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${RED2}, ${RED})` }}>
      {line(p1, a, lang === 'en' ? 78 : 88, 650)}
      {line(p2, b, lang === 'en' ? 140 : 160, 770)}
    </AbsoluteFill>
  );
};

// The offer, with the name up top so the brand is said once, clearly.
const EndCard = ({ lang }) => {
  const f = useCurrentFrame(); const p = pop(f, 0);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 360, display: 'flex', justifyContent: 'center', opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 40}px)` }}>
        <Img src={staticFile('brand/drevo-logo-dark.png')} style={{ width: 460, height: 80 }} />
      </div>
      <Cta lang={lang} copy={COPY[lang].cta} />
    </>
  );
};

export const LinkAd = ({ lang = 'ms', audio = true }) => (
  <AbsoluteFill style={{ background: '#fff' }}>
    <Ambient />
    {L_TL.map(([k, at, len]) => (
      <Sequence key={k} from={sec(at)} durationInFrames={sec(len)}>
        {k === 'open' ? <OpenScene lang={lang} /> : k === 'thread' ? <ThreadScene lang={lang} /> : k === 'card' ? <RedCard lang={lang} /> : <EndCard lang={lang} />}
      </Sequence>
    ))}
    {audio && <Audio src={staticFile(`audio/link-${lang}.wav`)} />}
  </AbsoluteFill>
);
