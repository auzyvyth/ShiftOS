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
    h1: ['Siapa dapat', '*pembeli ni?*'],
    h2: ['Dia nampak kereta,', '*terus WhatsApp.*'],
    h3: ['Jangan bagi nombor.', '*Bagi pautan.*'],
    post: 'Ada tak yang jual Alphard? Cari bawah RM300k, tahun 2023 ke atas. Kalau ada, komen ya.',
    replyTitle: 'Balas', views: '32 tontonan', community: 'Kereta Malaysia', member: 'Ahli Kereta Malaysia',
    r1: `Hi. Ada. Boleh wasap ya. ${NUMBER}`,
    steps: 'Buka WhatsApp. Taip 10 nombor. Tanya ada stok apa.',
    r2: 'Ada. Ni unit dia, WhatsApp terus dari situ:',
    og: '2025 Toyota Alphard Z dijual di Kuala Lumpur — RM 295,000 | Drevo',
    ago: ['2h', '2h', 'baru'],
    online: 'dalam talian', composer: ['Mesej dah siap.', 'Tekan hantar.'],
    fine: 'Thread contoh. Halaman kereta dan mesej ni betul-betul dari Drevo.',
    cta: { cta1: 'Pautan sendiri,', cta2: 'percuma.', cta3: 'Drevo Lite: halaman sendiri, sampai 10 kereta. Tak perlu kad kredit.', tag: 'Tag kawan yang jual kereta' },
  },
  en: {
    h1: ['Who gets', '*this buyer?*'],
    h2: ['They see the car,', '*tap WhatsApp.*'],
    h3: ['Stop giving your number.', '*Give your link.*'],
    post: 'Anyone selling an Alphard? Looking under RM300k, 2023 or newer. Comment if you have one.',
    replyTitle: 'Reply', views: '32 views', community: 'Cars Malaysia', member: 'Cars Malaysia member',
    r1: `Got one bro. WhatsApp me ya. ${NUMBER}`,
    steps: "Open WhatsApp. Type 10 digits. Ask what's in stock.",
    r2: 'Got one. Here it is, WhatsApp me straight from there:',
    og: '2025 Toyota Alphard Z dijual di Kuala Lumpur — RM 295,000 | Drevo',
    ago: ['2h', '1h', 'now'],
    online: 'online', composer: ['Message already written.', 'Just send.'],
    fine: "Sample thread. The car page and message are really from Drevo.",
    cta: { cta1: 'Get your link,', cta2: 'free.', cta3: 'Drevo Lite: your own page, up to 10 cars. No credit card needed.', tag: 'Tag a friend who sells cars' },
  },
};

// One layout grid: every mockup starts 36px under the headline and ends at the same line (1366).
const MOCK_TOP = 452; const MOCK_BOTTOM = 1366;
const PANEL = { x: 60, w: 840, top: MOCK_TOP };

const Avatar = ({ letter, img, red }) => (
  <div style={{ flexShrink: 0, width: 72, height: 72, borderRadius: 36, overflow: 'hidden', background: red ? RED : '#E4E4E7',
    color: red ? '#fff' : INK, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 34px ${FONT}` }}>
    {img ? <Img src={img} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : letter}
  </div>
);

// ---------- the thread, laid out like the Threads app's reply screen (dark), drawn by us ----------
// Owner, 2026-12-09: "almost exactly the same as the app, so people recognise it". Same layout and the
// same kind of icon row, but no Threads logo, no Meta name, made-up people and a made-up community.
const TH = { bg: '#101010', ink: '#F3F5F7', mute: '#777777', line: '#333638', blue: '#4D8EFF', chip: '#1E1E1E' };
const ICON = { width: 40, height: 40, strokeWidth: 1.8, color: TH.ink };

const Icons = ({ counts = [] }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 44, marginTop: 18, font: `500 30px ${FONT}`, color: TH.ink }}>
    {[Heart, MessageCircle, Repeat2, Send, Bookmark].map((I, i) => (
      <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><I {...ICON} />{counts[i] ? <span>{counts[i]}</span> : null}</span>
    ))}
  </div>
);

const Face = ({ letter, red }) => (
  <div style={{ flexShrink: 0, width: 80, height: 80, borderRadius: 40, background: red ? RED : '#3A3D40', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 36px ${FONT}` }}>{letter}</div>
);

const useIn = (at) => { const f = useCurrentFrame(); const p = at <= 0 ? 1 : pop(f, at); return { opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 60}px)` }; };

// The post: avatar column with the line down to the reply, handle > community, text, icons.
const TPost = ({ C }) => (
  <div style={{ display: 'flex', gap: 26 }}>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Face letter="H" />
      <div style={{ width: 3, flex: 1, marginTop: 14, background: TH.line, borderRadius: 2 }} />
    </div>
    <div style={{ flex: 1, minWidth: 0, paddingBottom: 30 }}>
      <div style={{ font: `600 32px ${FONT}`, color: TH.ink, display: 'flex', alignItems: 'center', gap: 10, whiteSpace: 'nowrap' }}>
        hafiz.cari.kereta <ChevronRight width={26} height={26} color={TH.mute} />
        <span style={{ color: TH.blue }}>{C.community}</span><span style={{ color: TH.mute, fontWeight: 500 }}>{C.ago[0]}</span>
      </div>
      <div style={{ font: `500 37px/1.34 ${FONT}`, color: TH.ink, marginTop: 6 }}>{C.post}</div>
      <Icons counts={[0, 7, 0, 1]} />
    </div>
  </div>
);

// A reply: avatar + handle + "member" line, then the text from the left edge, like the app.
const TReply = ({ at, letter, red, handle, ago, member, children, icons }) => (
  <div style={{ ...useIn(at), marginTop: 6 }}>
    <div style={{ display: 'flex', gap: 26, alignItems: 'center' }}>
      <Face letter={letter} red={red} />
      <div>
        <div style={{ font: `600 32px ${FONT}`, color: TH.ink }}>{handle} <span style={{ color: TH.mute, fontWeight: 500, marginLeft: 6 }}>{ago}</span></div>
        <div style={{ font: `500 27px ${FONT}`, color: TH.mute, marginTop: 2 }}>{member}</div>
      </div>
    </div>
    <div style={{ font: `500 37px/1.34 ${FONT}`, color: TH.ink, marginTop: 16 }}>{children}</div>
    {icons && <Icons counts={icons} />}
  </div>
);

// The work a typed number asks of the buyer: the digits typed one by one.
const Typing = ({ at, text }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const st = useIn(at);
  const n = Math.max(0, Math.min(10, Math.floor((t - at - 0.2) / 0.13) + 1));
  let shown = ''; let k = 0;
  for (const ch of NUMBER) { if (ch === ' ') { if (k < n) shown += ' '; continue; } shown += k < n ? ch : '_'; k++; }
  return (
    <div style={{ ...st, marginTop: 22 }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 18, padding: '14px 24px', borderRadius: 20, background: TH.chip }}>
        <span style={{ font: `700 40px ${FONT}`, letterSpacing: 3, color: TH.ink, fontVariantNumeric: 'tabular-nums' }}>{shown}</span>
        <span style={{ font: `700 26px ${FONT}`, color: n >= 10 ? RED2 : TH.mute, fontVariantNumeric: 'tabular-nums' }}>{n}/10</span>
      </div>
      <div style={{ font: `600 29px/1.3 ${FONT}`, color: RED2, marginTop: 12 }}>{text}</div>
    </div>
  );
};

const PREVIEW_W = 640; const PREVIEW_IMG = Math.round(PREVIEW_W / 1.91); const PREVIEW_H = PREVIEW_IMG + 132;
const TAP_PREVIEW = 5.0;   // tap the link preview
const SWAP = 5.35;         // thread leaves, the live car page comes up
const TAP_CONTACT = 6.55;  // tap "Contact"
const SHEET = 6.7;         // the contact sheet slides up
const TAP_WA = 7.65;       // tap "WhatsApp premiummotors"
const CHAT = 7.95;         // the chat opens with the message written

const Cursor = ({ x, y, at, from = { dx: 160, dy: 260 } }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const move = interpolate(t, [at - 0.7, at - 0.05], [0, 1], { ...clamp, easing: ease });
  const since = t - at;
  if (t < at - 0.75 || since > 0.6) return null;
  const ring = since > 0 && since < 0.5 ? since / 0.5 : null;
  return (
    <>
      {ring !== null && <div style={{ position: 'absolute', left: x - 50, top: y - 50, width: 100, height: 100, borderRadius: 50, border: `5px solid ${RED}`, opacity: 1 - ring, transform: `scale(${0.3 + ring * 1.1})` }} />}
      <svg width="54" height="54" viewBox="0 0 24 24" style={{ position: 'absolute', left: x - 8 + (1 - move) * from.dx, top: y - 5 + (1 - move) * from.dy, transform: `scale(${since > 0 && since < 0.12 ? 0.82 : 1})`, filter: 'drop-shadow(0 6px 10px rgba(0,0,0,.5))' }}>
        <path d="M4 2l15 11-7 1-3 7z" fill="#0B0C0F" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </>
  );
};

const PANEL_H = MOCK_BOTTOM - MOCK_TOP;          // the screen is fixed; it scrolls when the Drevo reply lands
const SCROLL = 3.4;           // when it scrolls
const SCROLL_PX = 690;
const PREVIEW_TOP_IN = 936;   // the preview's top inside the scroller (checked on a still)

const Thread = ({ lang }) => {
  const C = COPY[lang];
  const f = useCurrentFrame(); const t = f / FPS;
  const leave = lerp(f, sec(SWAP), sec(SWAP + 0.4), 0, 1);
  const scroll = lerp(f, sec(SCROLL), sec(SCROLL + 0.7), 0, SCROLL_PX, easeIO);
  const HEAD = 104;
  const previewTop = PANEL.top + HEAD + PREVIEW_TOP_IN - SCROLL_PX;
  const previewLeft = PANEL.x + 40;
  return (
    <>
      <div style={{ position: 'absolute', left: PANEL.x, width: PANEL.w, top: PANEL.top, height: PANEL_H, borderRadius: 44, overflow: 'hidden', background: TH.bg,
        boxShadow: '0 60px 120px rgba(11,12,15,0.35), 0 14px 30px rgba(11,12,15,0.2)',
        opacity: 1 - leave, filter: leave > 0.01 ? `blur(${leave * 12}px)` : 'none', transform: `scale(${1 - leave * 0.08})`, fontFamily: FONT }}>
        {/* app bar: back, "Reply", views, bell */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: HEAD, zIndex: 2, background: TH.bg, display: 'flex', alignItems: 'center', gap: 28, padding: '0 36px' }}>
          <ArrowLeft width={44} height={44} color={TH.ink} strokeWidth={2} />
          <div style={{ flex: 1 }}>
            <div style={{ font: `700 40px/1.1 ${FONT}`, color: TH.ink }}>{C.replyTitle}</div>
            <div style={{ font: `500 26px ${FONT}`, color: TH.mute }}>{C.views}</div>
          </div>
          <Bell width={42} height={42} color={TH.ink} strokeWidth={1.8} />
        </div>
        <div style={{ position: 'absolute', left: 40, right: 40, top: HEAD + 22, transform: `translateY(${-scroll}px)` }}>
          <TPost C={C} />
          <TReply at={0.9} letter="S" handle="seller.satu" ago={C.ago[1]} member={C.member} icons={[1, 1]}>{C.r1}</TReply>
          <Typing at={1.9} text={C.steps} />
          <div style={{ height: 2, background: TH.line, margin: '34px 0 26px' }} />
          <TReply at={3.6} letter="P" red handle="premiummotors" ago={C.ago[2]} member={C.member}>
            {C.r2}<br /><span style={{ color: TH.blue, overflowWrap: 'anywhere' }}>{LINK}</span>
          </TReply>
          <div style={{ ...useIn(3.75), marginTop: 18, width: PREVIEW_W, height: PREVIEW_H, borderRadius: 22, overflow: 'hidden', border: `1px solid ${TH.line}`, background: TH.chip }}>
            <Img src={staticFile('photos/alphard-2025.jpg')} style={{ width: '100%', height: PREVIEW_IMG, objectFit: 'cover', display: 'block' }} />
            <div style={{ padding: '16px 22px' }}>
              <div style={{ font: `500 24px ${FONT}`, color: TH.mute }}>drevo.my</div>
              <div style={{ font: `600 29px/1.3 ${FONT}`, color: TH.ink, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{C.og}</div>
            </div>
          </div>
        </div>
      </div>
      {t < SWAP + 0.1 && <Cursor x={previewLeft + PREVIEW_W / 2} y={previewTop + PREVIEW_H / 2} at={TAP_PREVIEW} />}
    </>
  );
};

// The live car page in ONE phone: Contact -> the sheet -> WhatsApp, then the chat slides up inside it.
const BEZEL = 12; const SCR_H = MOCK_BOTTOM - MOCK_TOP - BEZEL * 2; const SCR_W = Math.round(SCR_H * 390 / 560);
const PageAndChat = ({ lang }) => {
  const C = COPY[lang];
  const f = useCurrentFrame(); const t = f / FPS;
  const k = SCR_W / 390;
  const left = 540 - SCR_W / 2 - BEZEL; const top = MOCK_TOP;
  const p = pop(f, SWAP);
  const chat = interpolate(t, [CHAT, CHAT + 0.35], [0, 1], { ...clamp, easing: ease });
  const sheet = interpolate(t, [SHEET, SHEET + 0.25], [0, 1], { ...clamp, easing: ease });
  const ringP = interpolate(t, [CHAT + 0.6, CHAT + 0.95], [0, 1], { ...clamp, easing: ease });
  const at = (b) => ({ x: left + BEZEL + b.x * k, y: top + BEZEL + b.y * k });
  if (t < SWAP - 0.05) return null;
  const shot = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
  return (
    <>
      <div style={{ position: 'absolute', left, top, padding: BEZEL, borderRadius: 60, background: 'linear-gradient(160deg,#1b1d22,#0b0c0f)',
        opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 90}px) scale(${0.94 + 0.06 * Math.min(1, p)})`,
        boxShadow: '0 50px 110px rgba(11,12,15,0.30), 0 14px 30px rgba(11,12,15,0.18)' }}>
        <div style={{ position: 'relative', width: SCR_W, height: SCR_H, borderRadius: 48, overflow: 'hidden', background: '#fff', fontFamily: FONT }}>
          <Img src={staticFile(`real/car-page-${lang}.jpg`)} style={shot} />
          {/* the real sheet capture: its dimmed page fades in, the sheet itself (bottom 57%) slides up */}
          <Img src={staticFile(`real/car-sheet-${lang}.jpg`)} style={{ ...shot, opacity: sheet, clipPath: 'inset(0 0 57% 0)' }} />
          <div style={{ ...shot, clipPath: 'inset(43% 0 0 0)' }}>
            <Img src={staticFile(`real/car-sheet-${lang}.jpg`)} style={{ ...shot, opacity: sheet > 0 ? 1 : 0, transform: `translateY(${(1 - sheet) * 57}%)` }} />
          </div>
          {/* the chat: a plain drawn messenger screen (ours, no third-party look), the composer already filled */}
          {chat > 0 && (
            <div style={{ ...shot, background: '#F4F4F5', transform: `translateY(${(1 - chat) * 100}%)` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '30px 28px 22px', background: '#fff', borderBottom: '1px solid rgba(11,12,15,0.06)' }}>
                <svg width="34" height="34" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <Avatar letter="P" red />
                <div>
                  <div style={{ font: `700 32px ${FONT}`, color: INK }}>premiummotors</div>
                  <div style={{ font: `500 24px ${FONT}`, color: MUTED }}>{C.online}</div>
                </div>
              </div>
              <div style={{ position: 'absolute', left: 40, right: 40, top: 250, textAlign: 'center', font: `700 46px/1.2 ${FONT}`, letterSpacing: -1, color: INK, opacity: ringP, transform: `translateY(${(1 - ringP) * 30}px)` }}>{C.composer[0]}<br />{C.composer[1]}</div>
              <div style={{ position: 'absolute', left: 24, right: 24, bottom: 30, display: 'flex', alignItems: 'flex-end', gap: 16 }}>
                <div style={{ position: 'relative', flex: 1, minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', background: '#fff', borderRadius: 32, padding: '24px 28px', font: `500 30px/1.38 ${FONT}`, color: INK, boxShadow: '0 4px 14px rgba(11,12,15,0.06)' }}>
                  {MSG}
                  <div style={{ position: 'absolute', inset: -8, borderRadius: 38, border: `5px solid ${RED}`, opacity: ringP, transform: `scale(${1.08 - 0.08 * ringP})`, boxShadow: '0 0 40px rgba(220,38,38,.4)' }} />
                </div>
                <div style={{ flexShrink: 0, width: 84, height: 84, borderRadius: 42, background: INK, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="40" height="40" viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2-7z" fill="#fff" /></svg>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {t < SHEET && <Cursor {...at(BTN.contact[lang])} at={TAP_CONTACT} from={{ dx: 160, dy: -220 }} />}
      {t >= SHEET && t < CHAT && <Cursor {...at(BTN.wa)} at={TAP_WA} from={{ dx: 120, dy: 200 }} />}
    </>
  );
};

const ThreadScene = ({ lang }) => {
  const C = COPY[lang];
  return (
    <>
      <Headline lines={C.h1} instant top={216} size={96} out={4.75} />
      <Headline lines={C.h2} at={5.0} top={216} size={lang === 'en' ? 92 : 88} out={9.35} />
      <Headline lines={C.h3} at={9.7} top={216} size={lang === 'en' ? 80 : 88} />
      <Thread lang={lang} />
      <PageAndChat lang={lang} />
      <Fine text={C.fine} top={MOCK_BOTTOM + 30} />
    </>
  );
};

export const LinkAd = ({ lang = 'ms', audio = true }) => {
  const C = COPY[lang];
  return (
    <AbsoluteFill style={{ background: '#fff' }}>
      <Ambient />
      {L_TL.map(([k, at, len]) => (
        <Sequence key={k} from={sec(at)} durationInFrames={sec(len)}>
          {k === 'cta' ? <Cta lang={lang} copy={C.cta} /> : <ThreadScene lang={lang} />}
        </Sequence>
      ))}
      {audio && <Audio src={staticFile(`audio/link-${lang}.wav`)} />}
    </AbsoluteFill>
  );
};
