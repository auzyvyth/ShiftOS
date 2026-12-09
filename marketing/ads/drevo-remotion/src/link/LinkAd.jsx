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
import { Heart, MessageCircle, Repeat2, Send, Bookmark, ArrowLeft, Bell, ChevronRight, ChevronDown, MoreHorizontal, Image as ImgIcon, Maximize2, User } from 'lucide-react';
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
// Captured at a 390x592 viewport = the phone screen's shape (812x1232). The page's bottom bar and the
// contact sheet are fixed to the bottom in the app, so this is what a phone of that shape shows.
const BTN = { contact: { ms: { x: 120, y: 555.5 }, en: { x: 110, y: 555.5 } }, wa: { x: 17, y: 356.5, w: 356, h: 67.5 } };
const SHEET_TOP = 46; // % of the screen where the real sheet starts


const COPY = {
  ms: {
    open: ['Ramai cari kereta.', '*Siapa dapat pembeli?*'],
    hA: ['Takda orang rajin', '*simpan nombor.*'],
    hB: ['Dia nampak kereta,', '*terus WhatsApp.*'],
    hC: ['Nombor dah ada', '*dalam WhatsApp dia.*'],
    card: ['Jangan bagi nombor.', 'Bagi pautan.'],
    post: ['Ada tak yang jual ', 'Alphard bawah RM300k', '? Tahun 2023 ke atas.'],
    hQ: ['Kalau jadi pembeli,', '*nak tekan yang mana?*'],
    replyTitle: 'Balas', views: '32 tontonan', community: 'Kereta Malaysia', member: 'Ahli Kereta Malaysia', top: 'Teratas', activity: 'Lihat aktiviti', replyTo: 'Balas kepada amir.autocars...',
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
    replyTitle: 'Reply', views: '32 views', community: 'Cars Malaysia', member: 'Cars Malaysia member', top: 'Top', activity: 'View activity', replyTo: 'Reply to amir.autocars...',
    r1: 'Got one bro. WhatsApp me ya.', r2: 'Got one. Here it is:',
    og: '2025 Toyota Alphard Z dijual di Kuala Lumpur — RM 295,000 | Drevo',
    ago: ['2h', '1h', 'now'],
    online: 'online', composer: ['Message already written.', 'Just send.'],
    fine: 'Sample thread. The car page and message are really from Drevo.',
    cta: { cta1: 'Get your link,', cta2: 'free.', cta3: 'Drevo Lite: your own page, up to 10 cars. No credit card needed.', tag: 'Tag a friend who sells cars' },
  },
};

// One phone, as tall as the owner marked (to y 1712). What a viewer must read or see tapped is kept above
// TikTok's caption (y ~1440): the camera moves in for the Contact tap, and the chat has its keyboard open.
const PHONE = { x: 60, y: 452, w: 840, h: 1260, bezel: 14 };
const SCR = { x: PHONE.x + PHONE.bezel, y: PHONE.y + PHONE.bezel, w: PHONE.w - 2 * PHONE.bezel, h: PHONE.h - 2 * PHONE.bezel };
const K = SCR.w / 390;

// Times inside the thread scene, in the ONE timing file the sound reads too (make-audio-link.cjs).
const T = TIMING.beats;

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

const STATUS = 58; const HEAD = 104;

const StatusBar = ({ dark }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: STATUS, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 44px 0',
    font: `600 26px ${FONT}`, color: dark ? TH.ink : INK, zIndex: 3 }}>
    <span>9:41</span>
    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
      <span style={{ width: 30, height: 16, display: 'inline-flex', alignItems: 'flex-end', gap: 3 }}>{[6, 9, 12, 16].map((h) => <i key={h} style={{ width: 5, height: h, background: 'currentColor', borderRadius: 1 }} />)}</span>
      <span style={{ width: 38, height: 18, border: '2px solid currentColor', borderRadius: 5, padding: 2 }}><i style={{ display: 'block', width: '75%', height: '100%', background: 'currentColor', borderRadius: 2 }} /></span>
    </span>
  </div>
);

// The camera over the whole phone: p' = (p - f) * s + t. Keyframes are eased between.
const ID = { s: 1, fx: 540, fy: 960, tx: 540, ty: 960 };
const camAt = (t, keys) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, b] = keys[i]; const [t0, a] = keys[i - 1];
    if (t <= t1) { const u = easeIO(Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1)))); const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * u; return o; }
  }
  return keys[keys.length - 1][1];
};
// Centred on the frame and never wider than it, so an outline never leaves the picture.
const zoomOn = (r, s, ty = 900) => r ? { s: Math.min(s, 1020 / (r.w + 16)), fx: r.x + r.w / 2, fy: r.y + r.h / 2, tx: 540, ty } : ID;

// The thread screen, laid out like the owner's real screenshot of a reply page (2026-12-09), with our own
// names: no app name, no logo, a made-up community. Sizes are the screenshot's pixels x U.
const U = SCR.w / 960;
const TF = 'Inter, system-ui, sans-serif';
const px = (n) => Math.round(n * U);
const Av = ({ size, src, red, letter }) => (
  <div style={{ flexShrink: 0, width: px(size), height: px(size), borderRadius: '50%', overflow: 'hidden', background: red ? RED : '#2A2C2F',
    display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', font: `700 ${px(size * 0.42)}px ${TF}` }}>
    {src ? <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : letter || <User width={px(size * 0.55)} height={px(size * 0.55)} color="#8A8D91" strokeWidth={1.6} />}
  </div>
);
const Name = ({ handle, ago, extra }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: px(10), font: `600 ${px(33)}px ${TF}`, color: TH.ink, whiteSpace: 'nowrap' }}>
    {handle}{extra}<span style={{ color: TH.mute, fontWeight: 400 }}>{ago}</span>
  </div>
);
const Dots = () => <MoreHorizontal width={px(40)} height={px(40)} color={TH.mute} strokeWidth={2} style={{ position: 'absolute', right: px(30), top: px(6) }} />;
const Actions = ({ counts = [], gap = 60 }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: px(gap), marginTop: px(26) }}>
    {[Heart, MessageCircle, Repeat2, Send, Bookmark].map((I, i) => (
      <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: px(10), font: `400 ${px(30)}px ${TF}`, color: TH.ink }}>
        <I width={px(44)} height={px(44)} strokeWidth={1.7} color={TH.ink} />{counts[i] || null}
      </span>
    ))}
  </div>
);
const TBODY = { font: `400 ${px(35)}px/1.48 ${TF}`, color: TH.ink };

// The ask, the number reply and the link reply, all on one screen.
const ThreadScreen = ({ C, t, setGeo, geo }) => {
  const r1Ref = React.useRef(null); const r2Ref = React.useRef(null); const pvRef = React.useRef(null); const rootRef = React.useRef(null);
  React.useLayoutEffect(() => {
    const root = rootRef.current; if (!root || !r1Ref.current || !r2Ref.current || !pvRef.current) return;
    const P = root.getBoundingClientRect(); const z = P.width / SCR.w || 1;
    const rel = (el) => { const E = el.getBoundingClientRect(); return { x: Math.round(SCR.x + (E.left - P.left) / z), y: Math.round(SCR.y + (E.top - P.top) / z), w: Math.round(E.width / z), h: Math.round(E.height / z) }; };
    const g = { r1: rel(r1Ref.current), r2: rel(r2Ref.current), pv: rel(pvRef.current) };
    if (JSON.stringify(g) !== JSON.stringify(geo)) setGeo(g);
  });
  const hl = interpolate(t, [0.35, 0.8], [0, 100], { ...clamp, easing: ease });
  const dim = interpolate(t, [T.pick, T.pick + 0.3], [1, 0.3], clamp);
  const in1 = useIn(T.r1); const in2 = useIn(T.r2);
  return (
    <div ref={rootRef} style={{ position: 'absolute', inset: 0, background: TH.bg, fontFamily: TF }}>
      <StatusBar dark />
      <div style={{ position: 'absolute', left: 0, right: 0, top: STATUS, height: px(150), display: 'flex', alignItems: 'center', padding: `0 ${px(45)}px 0 ${px(52)}px` }}>
        <ArrowLeft width={px(48)} height={px(48)} color={TH.ink} strokeWidth={2} />
        <div style={{ flex: 1, marginLeft: px(52) }}>
          <div style={{ font: `700 ${px(46)}px/1.1 ${TF}`, color: TH.ink }}>{C.replyTitle}</div>
          <div style={{ font: `400 ${px(27)}px ${TF}`, color: TH.mute, marginTop: px(4) }}>{C.views}</div>
        </div>
        <Bell width={px(50)} height={px(50)} color={TH.ink} strokeWidth={1.8} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: STATUS + px(160) }}>
        <div style={{ position: 'relative', display: 'flex', gap: px(32), padding: `0 0 0 ${px(30)}px` }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Av size={108} />
            <div style={{ width: px(3), flex: 1, background: TH.line, marginTop: px(14), borderRadius: 2 }} />
          </div>
          <div style={{ flex: 1, minWidth: 0, paddingRight: px(60), paddingBottom: px(20) }}>
            <Name handle="hafiz.cari.kereta" ago={C.ago[0]} extra={<><ChevronRight width={px(28)} height={px(28)} color={TH.mute} strokeWidth={2.2} />
              <svg width={px(30)} height={px(24)} viewBox="0 0 30 24"><circle cx="7" cy="12" r="6" fill={TH.blue} /><circle cx="20" cy="6" r="5" fill={TH.blue} /><circle cx="20" cy="18" r="5" fill={TH.blue} /></svg>
              <span style={{ color: TH.blue, fontWeight: 500 }}>{C.community}</span></>} />
            <div style={{ ...TBODY, marginTop: px(8) }}>
              {C.post[0]}
              <span style={{ fontWeight: 600, backgroundImage: 'linear-gradient(rgba(220,38,38,.65), rgba(220,38,38,.65))', backgroundRepeat: 'no-repeat', backgroundSize: `${hl}% 100%`, borderRadius: 6, padding: '0 4px' }}>{C.post[1]}</span>
              {C.post[2]}
            </div>
            <Actions counts={[null, 7, null, 1]} gap={50} />
          </div>
          <Dots />
        </div>
        <div ref={r1Ref} style={{ ...in1, opacity: in1.opacity * dim, position: 'relative', padding: `${px(14)}px ${px(30)}px ${px(10)}px` }}>
          <div style={{ display: 'flex', gap: px(32), alignItems: 'center' }}>
            <Av size={108} src="photos/civic-fl5-2025.jpg" />
            <div>
              <Name handle="amir.autocars" ago={C.ago[1]} />
              <div style={{ font: `400 ${px(28)}px ${TF}`, color: TH.mute, marginTop: px(6) }}>{C.member}</div>
            </div>
          </div>
          <Dots />
          <div style={{ ...TBODY, marginTop: px(22) }}>{C.r1}<br />{NUMBER}</div>
          <Actions counts={[1, 1]} gap={46} />
        </div>
        <div style={{ height: 1, background: TH.line, margin: `${px(26)}px ${px(30)}px 0`, opacity: dim }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: px(108), padding: `0 ${px(30)}px`, opacity: dim }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(10), font: `600 ${px(33)}px ${TF}`, color: TH.ink }}>{C.top}<ChevronDown width={px(32)} height={px(32)} color={TH.mute} /></span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(8), font: `400 ${px(33)}px ${TF}`, color: TH.mute }}>{C.activity}<ChevronRight width={px(30)} height={px(30)} color={TH.mute} /></span>
        </div>
        <div style={{ height: 1, background: TH.line, opacity: dim }} />
        <div ref={r2Ref} style={{ ...in2, position: 'relative', display: 'flex', gap: px(30), padding: `${px(36)}px ${px(30)}px ${px(14)}px` }}>
          <Av size={70} red letter="P" />
          <div style={{ flex: 1, minWidth: 0, paddingRight: px(10) }}>
            <Name handle="premiummotors" ago={C.ago[2]} />
            <div style={{ font: `400 ${px(28)}px ${TF}`, color: TH.mute, marginTop: px(4) }}>{C.member}</div>
            <div style={{ ...TBODY, marginTop: px(10) }}>{C.r2}</div>
            <div ref={pvRef} style={{ marginTop: px(16), display: 'flex', borderRadius: px(22), overflow: 'hidden', border: `1px solid ${TH.line}`, background: TH.chip }}>
              <Img src={staticFile('photos/alphard-2025.jpg')} style={{ width: '42%', height: px(200), objectFit: 'cover', display: 'block', flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0, padding: `${px(14)}px ${px(20)}px`, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ font: `400 ${px(26)}px ${TF}`, color: TH.mute }}>drevo.my</div>
                <div style={{ font: `500 ${px(29)}px/1.28 ${TF}`, color: TH.ink, marginTop: px(4) }}>{C.og}</div>
              </div>
            </div>
          </div>
          <Dots />
        </div>
      </div>
      <div style={{ position: 'absolute', left: px(20), right: px(20), bottom: px(24), height: px(110), borderRadius: px(59), background: '#1E1E1E',
        display: 'flex', alignItems: 'center', gap: px(26), padding: `0 ${px(36)}px 0 ${px(28)}px` }}>
        <Av size={62} red letter="D" />
        <span style={{ flex: 1, minWidth: 0, font: `400 ${px(34)}px ${TF}`, color: TH.mute, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{C.replyTo}</span>
        <ImgIcon width={px(48)} height={px(48)} color={TH.ink} strokeWidth={1.7} />
        <span style={{ font: `700 ${px(26)}px ${TF}`, color: TH.ink, border: `${px(3)}px solid ${TH.ink}`, borderRadius: px(8), padding: `${px(2)}px ${px(6)}px` }}>GIF</span>
        <Maximize2 width={px(44)} height={px(44)} color={TH.ink} strokeWidth={1.7} />
      </div>
    </div>
  );
};

// A phone keyboard (a generic one, ours), open under the chat so the message sits mid-screen.
const KEYROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const Keyboard = () => (
  <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 470, background: '#D4D7DD', padding: '22px 10px 0' }}>
    {KEYROWS.map((row, i) => (
      <div key={row} style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 16, padding: `0 ${i * 30}px` }}>
        {row.split('').map((c) => <div key={c} style={{ flex: 1, maxWidth: 70, height: 84, borderRadius: 12, background: '#fff', boxShadow: '0 2px 0 rgba(0,0,0,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `400 38px ${FONT}`, color: INK }}>{c}</div>)}
      </div>
    ))}
    <div style={{ display: 'flex', gap: 10, padding: '0 10px' }}>
      <div style={{ width: 140, height: 84, borderRadius: 12, background: '#ABB0BA' }} />
      <div style={{ flex: 1, height: 84, borderRadius: 12, background: '#fff', boxShadow: '0 2px 0 rgba(0,0,0,.25)' }} />
      <div style={{ width: 140, height: 84, borderRadius: 12, background: '#ABB0BA' }} />
    </div>
  </div>
);

// The chat: a plain drawn messenger screen (ours, no third-party look), the message already written.
const ChatScreen = ({ C, ringP }) => (
  <div style={{ position: 'absolute', inset: 0, background: '#F4F4F5' }}>
    <StatusBar />
    <div style={{ position: 'absolute', left: 0, right: 0, top: STATUS, display: 'flex', alignItems: 'center', gap: 22, padding: '14px 34px 22px', background: '#fff', borderBottom: '1px solid rgba(11,12,15,0.06)' }}>
      <svg width="40" height="40" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div style={{ width: 80, height: 80, borderRadius: 40, background: RED, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 38px ${FONT}` }}>P</div>
      <div>
        <div style={{ font: `700 38px ${FONT}`, color: INK }}>premiummotors</div>
        <div style={{ font: `500 27px ${FONT}`, color: MUTED }}>{C.online}</div>
      </div>
    </div>
    <div style={{ position: 'absolute', left: 40, right: 40, top: 200, textAlign: 'center', font: `700 50px/1.18 ${FONT}`, letterSpacing: -1.5, color: INK, opacity: ringP, transform: `translateY(${(1 - ringP) * 30}px)` }}>{C.composer[0]}<br />{C.composer[1]}</div>
    <div style={{ position: 'absolute', left: 26, right: 26, bottom: 470 + 22, display: 'flex', alignItems: 'flex-end', gap: 18 }}>
      <div style={{ position: 'relative', flex: 1, minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', background: '#fff', borderRadius: 34, padding: '24px 30px', font: `500 34px/1.36 ${FONT}`, color: INK, boxShadow: '0 4px 14px rgba(11,12,15,0.08)' }}>
        {MSG}
        <div style={{ position: 'absolute', inset: -9, borderRadius: 40, border: `6px solid ${RED}`, opacity: ringP, transform: `scale(${1.06 - 0.06 * ringP})`, boxShadow: '0 0 40px rgba(220,38,38,.4)' }} />
      </div>
      <div style={{ flexShrink: 0, width: 96, height: 96, borderRadius: 48, background: INK, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="46" height="46" viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2-7z" fill="#fff" /></svg>
      </div>
    </div>
    <Keyboard />
  </div>
);

// The whole demo: one phone, three screens (thread -> live car page -> chat), one camera.
const PhoneDemo = ({ lang }) => {
  const C = COPY[lang];
  const f = useCurrentFrame(); const t = f / FPS;
  const [geo, setGeo] = React.useState(null);
  const enter = pop(f, 0);
  const page = interpolate(t, [T.swap, T.swap + 0.3], [0, 1], { ...clamp, easing: ease });
  const sheet = interpolate(t, [T.sheet, T.sheet + 0.25], [0, 1], { ...clamp, easing: ease });
  const chat = interpolate(t, [T.chat, T.chat + 0.35], [0, 1], { ...clamp, easing: ease });
  const ringP = interpolate(t, [T.ringMsg, T.ringMsg + 0.35], [0, 1], { ...clamp, easing: ease });
  const pt = (x, y) => ({ x: SCR.x + x * K, y: SCR.y + y * K });
  const contact = pt(BTN.contact[lang].x, BTN.contact[lang].y);
  const wa = { ...pt(BTN.wa.x, BTN.wa.y), w: BTN.wa.w * K, h: BTN.wa.h * K };
  const C_ZOOM = { s: 1.15, fx: 480, fy: contact.y, tx: 480, ty: 1250 };
  const cam = camAt(t, [
    [0, ID], [T.in1, ID], [T.in1 + 0.35, zoomOn(geo && geo.r1, 1.45)], [T.out1, zoomOn(geo && geo.r1, 1.45)], [T.out1 + 0.35, ID],
    [T.in2, ID], [T.in2 + 0.35, zoomOn(geo && geo.r2, 1.2, 1060)], [T.out2, zoomOn(geo && geo.r2, 1.2, 1060)], [T.out2 + 0.35, ID],
    [T.zoom, ID], [T.zoom + 0.5, C_ZOOM], [T.chat, C_ZOOM], [T.chat + 0.35, ID],
  ]);
  const ring1 = interpolate(t, [T.hA, T.hA + 0.3, T.out1, T.out1 + 0.25], [0, 1, 1, 0], clamp);
  const ring2 = interpolate(t, [T.in2, T.in2 + 0.3, T.out2, T.out2 + 0.25], [0, 1, 1, 0], clamp);
  const phoneTop = (PHONE.y - cam.fy) * cam.s + cam.ty;
  const mask = Math.min(1, Math.max(0, (470 - phoneTop) / 60));
  const box = (r, pad, style) => r && <div style={{ position: 'absolute', left: r.x - pad, top: r.y - pad, width: r.w + pad * 2, height: r.h + pad * 2, borderRadius: 26, ...style }} />;
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', transform: `translate(${cam.tx - cam.fx * cam.s}px, ${cam.ty - cam.fy * cam.s}px) scale(${cam.s})` }}>
        <div style={{ position: 'absolute', left: PHONE.x, top: PHONE.y, width: PHONE.w, height: PHONE.h, padding: PHONE.bezel, borderRadius: 78,
          background: 'linear-gradient(160deg,#2a2d33,#0b0c0f)', boxShadow: '0 60px 120px rgba(11,12,15,0.35), 0 14px 30px rgba(11,12,15,0.2), inset 0 0 0 2px rgba(255,255,255,.08)',
          opacity: Math.min(1, enter * 1.4), transform: `translateY(${(1 - enter) * 90}px)` }}>
          <div style={{ position: 'relative', width: SCR.w, height: SCR.h, borderRadius: 64, overflow: 'hidden', background: TH.bg, fontFamily: FONT }}>
            {page < 1 && <ThreadScreen C={C} t={t} geo={geo} setGeo={setGeo} />}
            {page > 0 && (
              <div style={{ position: 'absolute', inset: 0, opacity: page, transform: `scale(${0.96 + 0.04 * page})` }}>
                <Img src={staticFile(`real/car-page-${lang}.jpg`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
                <Img src={staticFile(`real/car-sheet-${lang}.jpg`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: sheet, clipPath: `inset(0 0 ${100 - SHEET_TOP}% 0)` }} />
                <div style={{ position: 'absolute', inset: 0, clipPath: `inset(${SHEET_TOP}% 0 0 0)` }}>
                  <Img src={staticFile(`real/car-sheet-${lang}.jpg`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: sheet > 0 ? 1 : 0, transform: `translateY(${(1 - sheet) * (100 - SHEET_TOP)}%)` }} />
                </div>
              </div>
            )}
            {chat > 0 && <div style={{ position: 'absolute', inset: 0, transform: `translateY(${(1 - chat) * 100}%)` }}><ChatScreen C={C} ringP={ringP} /></div>}
            <div style={{ position: 'absolute', left: '50%', top: 16, width: 190, height: 52, marginLeft: -95, borderRadius: 26, background: '#000', zIndex: 5 }} />
          </div>
        </div>
        {geo && t < T.swap && ring1 > 0 && box(geo.r1, 14, { border: '5px dashed rgba(243,245,247,.85)', opacity: ring1 })}
        {geo && t < T.swap && ring2 > 0 && box(geo.r2, 14, { border: '5px dashed rgba(243,245,247,.85)', opacity: ring2 })}
        {geo && t < T.swap && <Ring {...geo.pv} at={T.pick} r={26} />}
        {geo && t < T.swap + 0.1 && <Cursor x={geo.pv.x + geo.pv.w / 2} y={geo.pv.y + 105} at={T.tapPrev} from={{ dx: 90, dy: 130 }} />}
        {t >= T.swap && t < T.sheet && <Cursor {...contact} at={T.tapContact} from={{ dx: 160, dy: -200 }} />}
        {t >= T.sheet && t < T.chat && <Ring {...wa} at={T.ringWa} r={30} />}
        {t >= T.sheet && t < T.chat && <Cursor x={wa.x + wa.w / 2} y={wa.y + wa.h / 2} at={T.tapWa} from={{ dx: 140, dy: 200 }} />}
      </div>
      {/* the headline band: the phone slides under it when the camera moves in */}
      <div style={{ opacity: Math.max(0, 1 - (cam.s - 1) * 8) }}><Fine text={C.fine} top={1734} /></div>
      {mask > 0 && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 480, opacity: mask, background: 'linear-gradient(180deg, #fff 0%, #fff 86%, rgba(255,255,255,0) 100%)' }} />}
    </>
  );
};

const OpenScene = ({ lang }) => <Headline lines={COPY[lang].open} instant top={640} size={lang === 'en' ? 96 : 100} />;

const ThreadScene = ({ lang }) => {
  const C = COPY[lang];
  return (
    <>
      <PhoneDemo lang={lang} />
      <Headline lines={C.hA} at={T.hA} top={216} size={92} out={T.hQ - 0.3} />
      <Headline lines={C.hQ} at={T.hQ} top={216} size={lang === 'en' ? 84 : 88} out={T.hB - 0.3} />
      <Headline lines={C.hB} at={T.hB} top={216} size={lang === 'en' ? 92 : 88} out={T.hC - 0.35} />
      <Headline lines={C.hC} at={T.hC} top={216} size={lang === 'en' ? 84 : 88} />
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
