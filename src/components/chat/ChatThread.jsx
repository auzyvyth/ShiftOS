import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { premiumDark as P } from '../../theme/tokens';
import { Check, CheckCheck, Clock, Send, AlertCircle, Eye, ShieldAlert, Sparkles, X, Lock, Car, Plus } from 'lucide-react';
import { useChatThread, tickState, chatKindsReady, chatVoiceReady } from '../../hooks/useChat';
import { isSocialId, useSocialThread } from './social/useSocialThread';
import NetworkLogo from './social/NetworkLogo';
import { useVoiceNote, VoiceButton, VoiceBar } from './voiceNote';
import VoicePlayer from './VoicePlayer';
import SectionBoundary from '../SectionBoundary';
import InfoHint from '../ui/InfoHint';
import { MAX_BYTES } from '../../../supabase/functions/_shared/inboxReply.js';
import PushPromptStrip from './PushPromptStrip';
import { registerOpenChat } from './openChat';
import BuyerEmailPrompt from './BuyerEmailPrompt';
import CarPickerSheet, { carTitle, fmtRM } from './CarPickerSheet';
// CHAT-SEND (Build 3): the + sheet and the cards it sends. How they connect: send/chatKinds.js.
import ChatSendSheet from './send/ChatSendSheet';
import useChatFlows from './send/useChatFlows';
import { CarActions } from './send/ChatFlows';
import ChatCard from './send/ChatCards';
import useThreadInfo from './send/useThreadInfo';
import { isCard, buyerPayMethod, buyerBudget, viewingAnswers, replyIndex, sentAfter, cardSummary, latestCards } from './send/chatKinds';
import { supabase } from '../../supabaseClient';
import useVisualViewport from '../../hooks/useVisualViewport';
import { AI_FEATURES_ENABLED } from '../../utils/aiFeatureFlag';
import { useTranslation } from 'react-i18next';
// CHAT-PIN / CHAT-QUICK (build 1 of the chat sales tools): the pinned request or car
// card at the top, and the seller's quick reply row above the message box. Each lives
// in its own file; this component only mounts them (see the two marked spots below).
import PinnedRequestCard from './PinnedRequestCard';
import QuickReplies from './QuickReplies';
import { useChatPin } from '../../hooks/useChatPin';
// CHAT-PHOTOS: photo display in a bubble, and the photo button + tray. All
// photo logic lives in those two files and lib/chatPhotos.js.
import ChatPhotos from './ChatPhotos';
import { useChatPhotoSender, ChatPhotoButton, ChatPhotoTray } from './ChatPhotoSend';

// One conversation. Shared by the buyer widget (dark, on the marketplace) and
// the seller inbox (light, in the panel), so ticks, masking and the send box
// behave identically on both sides.
//
// Masking note: we never re-implement the redaction rule in JS. The server
// stored `body_ai` with numbers already replaced; this renders that, and swaps
// to `body` only when the reader taps. One rule, in the database.

// Exactly two surfaces, never a third shade in between: the public/marketplace
// side of chat (BuyerChat, BuyerInbox) is white; every panel side (SellerInbox,
// ChatSheet) inside a salesman's dark working panel is black. `dark` is pinned
// to the same near-black used by the salesman panel itself (theme/tokens.js
// `panel.bg`/`panel.surface`) rather than an independent navy, so a bubble
// sitting inside SalesmanLite/Premium reads as one surface, not a component
// that brought its own background color.
// What every palette shared before `premium` existed, kept as explicit values
// so light + dark render exactly as they did.
const LEGACY = {
  font: 'system-ui,sans-serif', glow: true,
  mineBorder: '1px solid rgba(255,255,255,0.18)', theirsBorder: '1px solid rgba(220,38,38,0.22)',
  aiBg: 'rgba(124,58,237,0.07)', aiLine: 'rgba(124,58,237,0.20)', aiBtnLine: 'rgba(124,58,237,0.30)', aiText: '#8b5cf6',
  warnBg: 'rgba(217,119,6,0.10)', warnIcon: '#d97706', ok: '#16a34a',
};

export const THEMES = {
  light: {
    bg: '#fff', panel: '#f9fafb', border: 'var(--sp-soft,#e5e7eb)', text: '#111827',
    sub: 'var(--sp-muted,#6b7280)', mine: 'var(--sp-accent,#dc2626)', mineText: '#fff',
    theirs: 'var(--sp-text,#f3f4f6)', theirsText: '#111827', inputBg: '#fff',
    shadow: '0 2px 6px rgba(15,23,42,0.08)',
    ...LEGACY,
  },
  dark: {
    bg: 'var(--sp-canvas,#080a12)', panel: 'var(--sp-card,#0d1117)', border: 'rgba(255,255,255,0.07)', text: 'var(--sp-text,#f1f5f9)',
    sub: 'var(--sp-sec,#94a3b8)', mine: 'var(--sp-accent,#dc2626)', mineText: '#fff',
    theirs: 'rgba(255,255,255,0.06)', theirsText: 'var(--sp-text,#f1f5f9)', inputBg: 'rgba(255,255,255,0.04)',
    shadow: '0 3px 10px rgba(0,0,0,0.45)',
    ...LEGACY,
  },
  // Salesman Premium's `premiumDark` (SIMPLE-2, 2026-10-25): depth by tone, no
  // outlines, no red glow round the bubbles, red only for fills (my bubble,
  // Send), mint the only green, and the AI bar / privacy note go neutral
  // instead of purple / amber. Lite keeps `dark`.
  premium: {
    bg: P.canvas, panel: P.card, border: P.line, text: P.text,
    sub: P.textSec, mine: P.accent, mineText: P.onAccent,
    theirs: P.raised, theirsText: P.text, inputBg: P.raised,
    shadow: 'none', font: 'inherit', glow: false,
    mineBorder: 'none', theirsBorder: 'none',
    aiBg: P.raised, aiLine: 'transparent', aiBtnLine: 'rgba(255,255,255,0.12)', aiText: P.text,
    warnBg: P.raised, warnIcon: P.textSec, ok: P.up, sheet: P.card,
  },
};

const fmtTime = (iso) => new Date(iso).toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit', hour12: true });

// Splits redacted text so each [number hidden] / [contact hidden] placeholder
// renders as a tappable chip instead of dead literal text.
function RedactedBody({ text, onReveal, t }) {
  const { t: tr } = useTranslation();
  const parts = String(text).split(/(\[(?:number|contact) hidden\])/g);
  return (
    <>
      {parts.map((part, i) =>
        /^\[(number|contact) hidden\]$/.test(part) ? (
          <button key={i} onClick={onReveal}
            style={{ display:'inline-flex', alignItems:'center', gap:4, margin:'0 2px', padding:'1px 7px', borderRadius:5, border:`1px dashed ${t.border}`, background:'rgba(127,127,127,0.14)', color:'inherit', font:'inherit', fontSize:'0.92em', cursor:'pointer', verticalAlign:'baseline' }}>
            <Eye size={11} /> {tr("chatThread.tapToShow")}
          </button>
        ) : (
          <span key={i}>{part}</span>
        ))}
    </>
  );
}

// A car the seller sent. Neutral surface on both sides: a photo inside a solid
// red "mine" bubble reads as an error state, not a listing. The seller opens
// it in a new tab so their panel stays where it was; the buyer just goes.
function CarCard({ car, t, newTab }) {
  const { t: tr } = useTranslation();
  const sold = car.status === 'sold';
  const img = Array.isArray(car.images) ? car.images[0] : null;
  const meta = [fmtRM(car.selling_price), Number(car.mileage) > 0 ? `${Number(car.mileage).toLocaleString('en-MY')} km` : null]
    .filter(Boolean).join(' · ');
  return (
    <a href={`/showroom/${car.slug || car.id}`} {...(newTab ? { target:'_blank', rel:'noopener noreferrer' } : null)}
      style={{ display:'block', width:240, maxWidth:'100%', borderRadius:12, overflow:'hidden', border:`1px solid ${t.border}`, background:t.panel, color:t.text, textDecoration:'none', boxShadow:t.shadow }}>
      {img
        ? <img src={img} alt="" style={{ display:'block', width:'100%', aspectRatio:'16 / 10', objectFit:'cover', opacity: sold ? 0.5 : 1 }} />
        : <span style={{ display:'flex', alignItems:'center', justifyContent:'center', width:'100%', aspectRatio:'16 / 10', background:t.theirs, color:t.sub }}><Car size={28} /></span>}
      <span style={{ display:'block', padding:'9px 11px 10px' }}>
        <span style={{ display:'block', fontSize:13.5, fontWeight:700, lineHeight:1.35 }}>{carTitle(car)}</span>
        {meta && <span style={{ display:'block', fontSize:12, color:t.sub, marginTop:2 }}>{meta}</span>}
        <span style={{ display:'block', fontSize:12, fontWeight:600, marginTop:6, color: sold ? t.sub : 'var(--sp-accent,#dc2626)' }}>
          {sold ? tr("chatThread.sold") : car.status === 'reserved' ? tr("chatThread.reservedViewCar") : tr("chatThread.viewCar")}
        </span>
      </span>
    </a>
  );
}

function Bubble({ msg, mine, t, role, cardCtx }) {
  const { t: tr } = useTranslation();
  const [revealed, setRevealed] = useState(false);
  const state = tickState(msg);
  const hidden = msg.has_sensitive && !revealed;

  // Ambient glow — anchored at the bubble's OUTER edge (the one facing the wall
  // of the thread: right for a sent bubble, left for a received one) and fading
  // out toward the centre, so each side reads like light cast off its own edge.
  // This is a box-shadow on the bubble itself, not a layer sitting behind it —
  // a behind-layer only showed through the RECEIVED bubble, because its fill is
  // translucent (THEMES.*.theirs). The SENT bubble is solid `t.mine` red, which
  // fully occluded that layer and left it with no visible glow at all — the
  // "sender bubble doesn't match" bug. A box-shadow paints outside the box, so
  // it reads the same regardless of the bubble's own fill opacity.
  const glowShadow = !t.glow ? null : mine
    ? '8px 0 20px -5px rgba(220,38,38,0.55)'
    : '-8px 0 20px -5px rgba(220,38,38,0.45)';

  // One look for every coloured bubble: text and voice.
  const bubble = {
    background: mine ? t.mine : t.theirs,
    color: mine ? t.mineText : t.theirsText,
    border: mine ? t.mineBorder : t.theirsBorder,
    borderRadius: mine ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
    padding:'9px 13px', fontSize:14, lineHeight:1.55,
    wordBreak:'break-word', whiteSpace:'pre-wrap',
    boxShadow: glowShadow ? `${t.shadow}, ${glowShadow}` : t.shadow,
  };

  return (
    <div style={{ display:'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom:8 }}>
      <div style={{ maxWidth:'78%', minWidth:0 }}>
        {/* CHAT-PHOTOS: photos sit outside the coloured bubble, like a car card. */}
        {msg.image_paths?.length > 0 && (
          <div style={{ display:'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom: msg.body ? 4 : 0 }}>
            <ChatPhotos paths={msg.image_paths} t={t} pending={msg.pending} />
          </div>
        )}
        {/* OMNICHAT: photos and voice notes of a Facebook / Instagram chat (Meta's own links). */}
        {msg.media?.map((m, i) => (
          <div key={i} style={{ display:'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom:4 }}>
            {m.type === 'audio'
              ? <VoicePlayer url={m.url} blob={m.blob || null} seed={`${msg.id}-${i}`} mine={mine} t={t} bubble={bubble} />
              : <a href={m.url} target="_blank" rel="noopener noreferrer"><img src={m.url} alt="" style={{ display:'block', maxWidth:220, width:'100%', maxHeight:280, objectFit:'cover', borderRadius:12, border:`1px solid ${t.border}` }} /></a>}
          </div>
        ))}
        {/* CHAT-VOICE: a Drevo chat's recording (private bucket). */}
        {msg.audio_path && (
          <div style={{ display:'flex', justifyContent: mine ? 'flex-end' : 'flex-start' }}>
            <VoicePlayer path={msg.audio_path} blob={msg.audio_blob || null} seed={msg.id} mine={mine} t={t} bubble={bubble} />
          </div>
        )}
        {msg.listing ? (
          <div style={{ display:'flex', justifyContent: mine ? 'flex-end' : 'flex-start' }}>
            <div>
              <CarCard car={msg.listing} t={t} newTab={role === 'seller'} />
              {/* CHAT-FLOWS: the buyer's three asks under a car the seller sent (send/ChatFlows.jsx). */}
              <CarActions msg={msg} ctx={{ ...cardCtx, mine }} />
            </div>
          </div>
        ) : isCard(msg) ? (
          // CHAT-SEND: a card from the + sheet (loan check, quote, trade-in, viewing time...). send/ChatCards.jsx.
          <div style={{ display:'flex', justifyContent: mine ? 'flex-end' : 'flex-start' }}>
            <ChatCard msg={msg} ctx={{ ...cardCtx, mine }} />
          </div>
        ) : !msg.body ? null : (
        <div style={bubble}>
          {hidden
            ? <RedactedBody text={msg.body_ai} onReveal={() => setRevealed(true)} t={t} />
            : msg.body}
        </div>
        )}
        <div style={{ display:'flex', alignItems:'center', gap:5, justifyContent: mine ? 'flex-end' : 'flex-start', marginTop:3, padding:'0 3px' }}>
          <span style={{ fontSize:10.5, color:t.sub }}>{fmtTime(msg.created_at)}</span>
          {msg.failed && (
            <span style={{ fontSize:10.5, color:'#f87171', display:'inline-flex', alignItems:'center', gap:3 }}>
              <AlertCircle size={11} /> {tr("chatThread.notSent")}
            </span>
          )}
          {/* SEEN-TICKS (owner 25 Dec 2026, "just like WhatsApp"): the bubble is drawn in its final
              colour the moment Send is tapped; only this mark moves. Clock = on its way, one tick =
              it got in, two ticks = delivered, two blue ticks = seen. tickState() is in hooks/useChat.js. */}
          {mine && !msg.failed && (
            state === 'sending' ? <Clock size={11} aria-label={tr('chatThread.tick.sending')} style={{ color:t.sub }} />
            : state === 'sent'  ? <Check size={13} aria-label={tr('chatThread.tick.sent')} style={{ color:t.sub }} />
            : <CheckCheck size={13} aria-label={tr(state === 'read' ? 'chatThread.tick.read' : 'chatThread.tick.delivered')} style={{ color: state === 'read' ? '#38bdf8' : t.sub }} />
          )}
        </div>
      </div>
    </div>
  );
}

// HARDEN: a crash anywhere in the chat stays in the chat box (components/SectionBoundary.jsx).
export default function ChatThread(props) {
  return <SectionBoundary name="chat" resetKey={props.threadId} extra={props.headerLeft}><ChatThreadView {...props} /></SectionBoundary>;
}

function ChatThreadView({
  threadId, role, theme = 'light', headerName, headerSub, headerRight = null,
  // Leading slot in the header — the back control on a full-screen surface.
  // Left, where every messaging app puts it, not bundled in with the actions on
  // the right.
  headerLeft = null,
  // Rendered directly under the header, inside the thread's own border. For a
  // strip a header button toggles (the pipeline stage) — an absolutely
  // positioned popover would be clipped by this component's overflow:hidden,
  // and portalling a popup this small is more machinery than it is worth.
  headerBelow = null,
  showPrivacyNote = false, height = 460, aiAssist = false, bare = false,
  // /choose-plan is the real salesman plan picker. NOT '/upgrade' — that path
  // has no route and falls through to NotFoundPage.
  aiUpgrade = false, upgradeHref = '/choose-plan',
  // Set by a parent whose own fixed container is already sized to the visual
  // viewport (ChatSheet, BuyerChat, the full-screen inbox layer) — their
  // composer is above the keyboard by construction, so this component must not
  // pin it a second time.
  viewportPinned = false,
  // Full-screen surfaces stretch this component edge to edge, which throws the
  // sender's name hard left and the timestamp hard right with a metre of
  // nothing between. Cap the CONTENT (not the scroller, or the scrollbar leaves
  // the edge) and centre it, the way every full-width chat reads.
  contentMaxWidth = null,
  // A preview for someone who is not (yet) this buyer's seller — a rep looking
  // at an unclaimed lead. No composer, no AI, and it must NOT mark the thread
  // read: seller_unread is shared, and zeroing it would hide the new message
  // from whoever actually claims the lead. `footer` replaces the composer.
  readOnly = false,
  footer = null,
}) {
  const { t: tr } = useTranslation();
  const t = THEMES[theme] || THEMES.light;
  // OMNICHAT: a Facebook / Instagram buyer's chat uses this same screen. Its messages come from
  // social/useSocialThread.js; everything that needs a Drevo chat row gets no thread id.
  const social = isSocialId(threadId);
  const dbThreadId = social ? null : threadId;
  const own = useChatThread(dbThreadId, role);
  const sm = useSocialThread(social ? threadId : null);
  const { messages, loading, sending, send, markRead } = social ? sm : own;
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState(null);
  const [askText, setAskText] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const formRef = useRef(null);
  const vv = useVisualViewport();
  const [kbFocused, setKbFocused] = useState(false);
  const [composerH, setComposerH] = useState(0);
  // null until BuyerEmailPrompt has looked the buyer up. ONE ask at a time:
  // email first (it reaches a buyer who closed the tab, which push cannot),
  // then push once we already have an address. Two prompts stacked in the same
  // strip is the nag nobody reads.
  const [buyerHasEmail, setBuyerHasEmail] = useState(null);
  const [pickingCar, setPickingCar] = useState(false);
  // CHAT-PIN: what the chat is about (Find me answers or the enquired car), and
  // whether the reader has scrolled away from the top (the card folds to one line).
  const pin = useChatPin(dbThreadId);
  const [listScrolled, setListScrolled] = useState(false);
  // CHAT-GLITCH (21 Dec): the pin sits ABOVE the list, so folding it makes the list taller. In a short chat that
  // pulled scrollTop back under 24, the pin opened again, the list shrank, and the screen jumped up and down.
  // Two rules stop that loop: fold only when the list has room to spare after the pin folds (PIN_FOLD_ROOM is
  // more than the height the open pin gives back), and once folded, open again only at the very top.
  const PIN_FOLD_ROOM = 180;
  const onListScroll = (e) => {
    const el = e.currentTarget;
    const room = el.scrollHeight - el.clientHeight;
    setListScrolled((folded) => (folded ? el.scrollTop > 2 : el.scrollTop > 24 && room > PIN_FOLD_ROOM));
  };
  // CHAT-QUICK: a tapped quick reply goes into the box, never straight out.
  const pickQuickReply = (text) => {
    setDraft((d) => (d.trim() ? `${d.trimEnd()} ${text}` : text));
    inputRef.current?.focus();
  };
  const flash = useCallback((text) => { setNotice(text); setTimeout(() => setNotice(null), 4000); }, []);
  const photos = useChatPhotoSender({
    threadId: social ? threadId : dbThreadId, role,
    // tr() leaves a ready sentence (a social send error) as it is.
    onNotice: (key) => flash(tr(key)),
    deliver: social ? sm.sendFile : null,
  });
  const sendOwnVoice = useCallback(async (blob) => {
    const res = await own.sendVoice(blob);
    return res.ok ? res : { ok: false, notice: tr(res.rateLimited ? 'chatPhotos.rateLimited' : 'socialChat.voice.notSent') };
  }, [own.sendVoice, tr]);
  const voice = useVoiceNote({ threadId, onSend: social ? sm.sendFile : sendOwnVoice, onNotice: flash });
  // CHAT-SEND: the + sheet. null = closed, else { initial, intro } (initial = a form to open straight away).
  const [sendSheet, setSendSheet] = useState(null);
  const [answering, setAnswering] = useState(false);
  const kindsReady = chatKindsReady();
  const [infoRefresh, setInfoRefresh] = useState(0);
  const threadInfo = useThreadInfo(dbThreadId, role, infoRefresh);
  // Until the buyer's first message makes the lead, read the thread again as messages arrive.
  useEffect(() => { if (!threadInfo.leadId && role === 'seller') setInfoRefresh(messages.length); }, [messages.length, threadInfo.leadId, role]);
  // PHOTOS: the photo build (#714) has its own camera button in the composer (ChatPhotoButton), so the + sheet's
  // photoSlot stays empty. To move photos into the sheet later, pass their buttons here.
  const photoSlot = null;

  // Keyboard handling, the way every real chat app does it: the composer sits
  // ON TOP of the keyboard and nothing else moves.
  //
  // What was here before called inputRef.scrollIntoView() on focus and again on
  // every visual-viewport change. scrollIntoView walks every scrollable
  // ANCESTOR — including the page body — so the browser scrolled the whole page
  // to reach the input and the entire chat box visibly flew upward. That is the
  // "the whole chatbox goes up when the keyboard opens" bug. The message list
  // below already learned this exact lesson and sets scrollTop directly instead;
  // the composer kept the old approach.
  //
  // ChatSheet and BuyerChat size their own fixed container off the visual
  // viewport, so their composer already lands above the keyboard — they pass
  // viewportPinned and opt out. Every other surface renders this thread in the
  // normal page flow at a fixed pixel height (SellerInbox 540, BuyerInbox 480),
  // where the box has no way to know where the keyboard is. There, the composer
  // pins itself to the bottom of the visible area for as long as it has focus.
  //
  // window.innerHeight is the LAYOUT viewport and does not shrink for the
  // keyboard, so the difference between the two is the keyboard itself.
  const kbHeight = typeof window === 'undefined'
    ? 0
    : Math.max(0, window.innerHeight - vv.height);
  // A keyboard takes a big slice of the screen. The small deltas are the URL bar
  // collapsing on scroll, which must not move the composer.
  // composerH > 0 guards the first frame: without a measurement the fixed
  // offset would put the bar exactly at the bottom edge, i.e. off-screen.
  const pinned = !viewportPinned && kbFocused && composerH > 0 && kbHeight > 120;

  // Measured while the composer is still in flow, because once it goes fixed its
  // offsetHeight is the same but its slot is gone — the number is needed both
  // for the fixed offset and for the spacer that keeps the box from collapsing.
  const focusComposer = () => {
    if (formRef.current) setComposerH(formRef.current.offsetHeight);
    setKbFocused(true);
  };

  // The composer GROWS with the message instead of hiding it.
  //
  // It was a single-line <input>, so anything past about thirty characters
  // scrolled out of sight to the left. A seller writing a real pitch — specs,
  // financing, condition notes — could not reread what they had written or spot
  // a typo before sending. Every chat app people actually use grows the field
  // and caps it; this does the same.
  //
  // Height is measured, not guessed: reset to 'auto' first so scrollHeight
  // reports the CONTENT height rather than the height we last set (without the
  // reset the box can only ever grow, never shrink back when text is deleted).
  // Past the cap it scrolls, so a 300-word message stays readable in a box that
  // never eats the conversation above it.
  const MAX_COMPOSER_H = 140;
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    // box-sizing is border-box, so `height` has to cover the border too, but
    // scrollHeight counts only content + padding. Adding the 2px back stops the
    // field from being permanently one hair too short and showing a scrollbar
    // on a single line of text.
    const borders = el.offsetHeight - el.clientHeight;
    const needed = el.scrollHeight + borders;
    el.style.height = `${Math.min(needed, MAX_COMPOSER_H)}px`;
    el.style.overflowY = needed > MAX_COMPOSER_H ? 'auto' : 'hidden';
    // The pinned composer is positioned off its own height (top = bottom edge
    // minus composerH) and the spacer below reserves exactly that much. Growing
    // without re-measuring would slide the box down behind the keyboard, one
    // line at a time. Same value is a no-op re-render, so this cannot loop.
    if (formRef.current) setComposerH(formRef.current.offsetHeight);
  }, [draft]);

  // Enter sends on a desktop keyboard; on a phone Enter is the return key and
  // must insert a newline, or a multi-line message becomes impossible to type.
  // Shift+Enter is always a newline. `(hover: hover) and (pointer: fine)` is the
  // capability test for a real mouse+keyboard, not a width breakpoint — a small
  // laptop window is still a desktop.
  const onComposerKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    const hasKeyboard = typeof window !== 'undefined'
      && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    if (!hasKeyboard) return;
    e.preventDefault();
    submit();
  };

  // Keep the newest message in view as the keyboard opens and closes. scrollTop
  // on this one container only — never scrollIntoView, see above.
  // composerH is in here because a growing composer eats the list's height in
  // the flow layouts (SellerInbox, BuyerInbox) — without it the newest message
  // slides out of sight behind the box as the seller types a long one.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [pinned, vv.height, composerH]);

  // The AI never sees a raw phone number: chat-assist fetches the transcript
  // itself from the redacted `chat_messages_ai` view. We send only a thread id.
  const callAssist = async (mode, question) => {
    if (aiLoading || !threadId) return;
    setAiLoading(true);
    setAiAnswer(null);
    try {
      const { data, error } = await supabase.functions.invoke('chat-assist', {
        body: { thread_id: threadId, mode, question },
      });
      if (error || data?.error) {
        setNotice(data?.error || 'AI unavailable right now');
        setTimeout(() => setNotice(null), 4000);
        return;
      }
      if (mode === 'suggest') setDraft(data.reply);
      else setAiAnswer(data.reply);
      setAskText('');
    } finally {
      setAiLoading(false);
    }
  };

  // CHAT-QUIET: while this chat is on screen, a new message in it raises no alert (openChat.js).
  useEffect(() => {
    if (!threadId) return undefined;
    return registerOpenChat({ threadId, leadId: sm.leadId || null, el: () => listRef.current });
  }, [threadId, sm.leadId]);

  // Opening the thread, and every message that lands while it is open, counts
  // as read.
  useEffect(() => { if (threadId && !readOnly) markRead(); }, [threadId, messages.length, markRead, readOnly]);
  // Bottom-pin the message list itself. scrollIntoView() on a bottom marker
  // walks every scrollable ANCESTOR into view too — including the page body
  // this sits inside on /account — so a short early conversation kept yanking
  // the whole page down to bring the (already-visible) marker into view.
  // Setting scrollTop directly touches only this one container.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  // One centring rule, applied to the header, the message column and the
  // composer so the three stay on the same axis. Null on the boxed surfaces,
  // which are already narrow.
  const centre = contentMaxWidth
    ? { maxWidth: contentMaxWidth, marginLeft: 'auto', marginRight: 'auto', width: '100%', boxSizing: 'border-box' }
    : null;

  const submit = async (e) => {
    e?.preventDefault();
    const text = draft;
    if (!text.trim()) return;
    setDraft('');
    const res = await send(text);
    if (!res.ok) {
      setNotice(res.notice || (res.rateLimited
        ? 'Slow down a moment — too many messages at once.'
        : 'Message not sent. Check your connection and try again.'));
      setDraft((d) => d || text); // never over what they typed meanwhile
      setTimeout(() => setNotice(null), 4000);
    }
  };

  // The card's text is the car's name, so the inbox preview, the buyer's push,
  // the unread email and the lead note all read "2019 Toyota Vios" with no
  // change to any of them. The picker closes first (overlay rule 3).
  const sendCar = async (car) => {
    setPickingCar(false);
    const listing = { ...car, images: car.image ? [car.image] : [] };
    const res = await send(carTitle(car) || 'A car', { listing });
    if (!res.ok) {
      setNotice(res.rateLimited
        ? 'Slow down a moment — too many messages at once.'
        : 'Car not sent. Check your connection and try again.');
      setTimeout(() => setNotice(null), 4000);
    }
  };

  // CHAT-SEND: a card from the + sheet. Returns true when it went, so the sheet can close (or keep the form on a failure).
  const sendCard = async ({ kind, payload, body }) => {
    const res = await send(body, { kind, payload });
    if (!res.ok) {
      setNotice(res.rateLimited ? 'Slow down a moment — too many messages at once.' : tr('chatSend.failed'));
      setTimeout(() => setNotice(null), 4000);
    }
    return res.ok;
  };

  // Terima on a viewing card. The database does the CRM side (trigger chat_card_to_crm, migration 20261222c): a
  // confirmed viewing in appointments, the lead moved to viewing_booked (forward only) and a line on its timeline.
  const acceptViewing = async (viewing) => {
    if (answering) return;
    setAnswering(true);
    await sendCard({ kind: 'viewing_reply', payload: { to: viewing.id, answer: 'accept' }, body: tr('chatSend.viewingCard.acceptedBody') });
    setAnswering(false);
  };
  // Cadang masa lain: say so on the card, then propose a new time.
  const otherViewing = async (viewing) => {
    if (answering) return;
    setAnswering(true);
    const ok = await sendCard({ kind: 'viewing_reply', payload: { to: viewing.id, answer: 'other' }, body: tr('chatSend.viewingCard.otherBody') });
    setAnswering(false);
    if (ok) setSendSheet({ initial: 'viewing', intro: tr('chatSend.viewingForm.otherIntro') });
  };
  const byId = new Map(messages.map((m) => [m.id, m]));

  // CHAT-FLOWS: every card's next step (send/ChatFlows.jsx). flows.ready is false until migration 20261223c is in,
  // and then no flow button draws. A reply is one card_reply message; the database files it on the CRM lead.
  const flows = useChatFlows(dbThreadId, messages.length);
  const replyToCard = async (card, act, extra = {}) => {
    if (answering) return false;
    setAnswering(true);
    const payload = { to: card.id, act, ...extra };
    const ok = await sendCard({ kind: 'card_reply', payload, body: cardSummary('card_reply', payload) });
    setAnswering(false);
    return ok;
  };
  const askInBox = (text) => {
    setDraft((d) => (d.trim() ? `${d.trimEnd()} ${text}` : text));
    inputRef.current?.focus();
  };
  const cardCtx = {
    role, leadId: threadInfo.leadId, answers: viewingAnswers(messages), byId, busy: answering,
    onAccept: readOnly ? null : acceptViewing, onOther: readOnly ? null : otherViewing,
    onSendQuote: readOnly || !kindsReady ? null : () => setSendSheet({ initial: 'quote' }),
    flowsReady: !readOnly && kindsReady && flows.ready, loan: flows.loan, replies: replyIndex(messages),
    // LIVE: goes up on every loan status read, so the seller's DSR box and "opened" lines re-read too.
    liveTick: flows.liveTick,
    // Only the newest loan check and quote keep their buttons; older ones read "Diganti" (a new loan check
    // replaces the old link, and the buyer should answer the newest quote).
    latest: latestCards(messages),
    sentAfter: (msg, kind, who) => sentAfter(messages, msg, kind, who),
    onReply: replyToCard, onAsk: askInBox, onCard: sendCard,
    onOpen: (initial, prefill = null, intro = null) => setSendSheet({ initial, prefill, intro }),
  };
  // The buyer has nothing to send from the + sheet until the cards exist (photos will add to this, Build 2).
  // A Facebook / Instagram chat takes photos and voice notes only inside an open DM.
  const showPhotos = social ? sm.canSendFile : photos.allowed;
  // Drevo chats: signed-in people only (as photos), once the database has audio_path.
  const showMic = social ? sm.canSendFile : photos.allowed && chatVoiceReady();
  const recording = showMic && voice.seconds !== null;
  const showPlus = !social && (role === 'seller' || (kindsReady && role === 'buyer') || !!photoSlot);

  return (
    // `bare` drops this component's own border + radius so it can sit flush
    // inside a container that already draws them (the buyer inbox card).
    <div style={{ display:'flex', flexDirection:'column', height, background:t.bg, border: bare ? 'none' : `1px solid ${t.border}`, borderRadius: bare ? 0 : 14, overflow:'hidden', fontFamily:t.font }}>
      {headerName && (
        <div style={{ padding:'11px 14px', borderBottom:`1px solid ${t.border}`, background:t.panel, flexShrink:0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10, ...centre }}>
            {headerLeft}
            <div style={{ flex:1, minWidth:0 }}>
              <p style={{ margin:0, fontSize:13.5, fontWeight:700, color:t.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                {social && <NetworkLogo platform={sm.platform} style={{ marginRight:6, verticalAlign:'-2px' }} />}{headerName}
              </p>
              {headerSub && <p style={{ margin:0, fontSize:11.5, color:t.sub, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{headerSub}</p>}
            </div>
            {headerRight}
          </div>
        </div>
      )}

      {headerBelow}

      {showPrivacyNote && (
        <div style={{ display:'flex', gap:8, padding:'9px 14px', background:t.warnBg, borderBottom:`1px solid ${t.border}`, flexShrink:0 }}>
          <ShieldAlert size={14} style={{ color:t.warnIcon, flexShrink:0, marginTop:1 }} />
          <p style={{ margin:0, fontSize:11.5, lineHeight:1.5, color:t.text }}>
            {tr("chatThread.keepIcNumbersBankDetails")}
          </p>
        </div>
      )}

      {/* CHAT-PIN: pinned card, both sides. Renders nothing until chat_thread_pin exists. */}
      <PinnedRequestCard pin={pin} t={t} role={role} collapsed={listScrolled} centre={centre} />

      <div ref={listRef} onScroll={onListScroll} style={{ flex:1, overflowY:'auto', padding:'14px', minHeight:0 }}>
        <div style={centre || undefined}>
        {loading ? (
          <p style={{ fontSize:12.5, color:t.sub, textAlign:'center', marginTop:24 }}>{tr("chatThread.loading")}</p>
        ) : messages.length === 0 ? (
          <p style={{ fontSize:12.5, color:t.sub, textAlign:'center', marginTop:24, lineHeight:1.6 }}>
            {tr("chatThread.noMessagesYet")}<br />{tr("chatThread.sayHelloAndAskAnything")}
          </p>
        ) : messages.map(m => (
          // HARDEN: one message that cannot be drawn shows a line, the rest of the chat stays.
          <SectionBoundary key={m.id} name="chat-bubble"><Bubble msg={m} mine={m.sender_role === role} t={t} role={role} cardCtx={cardCtx} /></SectionBoundary>
        ))}
        </div>
      </div>

      {notice && (
        <p style={{ margin:0, padding:'7px 14px', fontSize:11.5, color:'#f87171', background:'rgba(248,113,113,0.10)', flexShrink:0 }}>{notice}</p>
      )}

      {/* Lite has the same chat, without the AI. The locked strip sits in the
          exact slot the AI bar occupies on Premium so the upgrade shows what is
          missing where it would have been, instead of a banner bolted on top. */}
      {AI_FEATURES_ENABLED && !social && !aiAssist && aiUpgrade && (
        <div style={{ display:'flex', alignItems:'center', gap:9, flexWrap:'wrap', borderTop:`1px solid ${t.border}`, background:t.panel, padding:'9px 12px', flexShrink:0 }}>
          <Lock size={12} style={{ color:t.sub, flexShrink:0 }} />
          <p style={{ margin:0, flex:'1 1 150px', minWidth:0, fontSize:11.5, lineHeight:1.5, color:t.sub }}>
            {tr("chatThread.draftRepliesAndAskAbout")}
          </p>
          <a href={upgradeHref}
            style={{ display:'inline-flex', alignItems:'center', gap:5, flexShrink:0, padding:'6px 12px', borderRadius:8, background:'var(--sp-accent,#dc2626)', color:'#fff', fontSize:11.5, fontWeight:700, textDecoration:'none', fontFamily:t.font }}>
            <Sparkles size={12} /> {tr("chatThread.upgrade")}
          </a>
        </div>
      )}

      {/* No AI credits yet: the slot shows nothing until AI_FEATURES_ENABLED is on. */}
      {AI_FEATURES_ENABLED && !social && aiAssist && (
        <div style={{ borderTop:`1px solid ${t.border}`, background:t.panel, padding:'9px 10px', flexShrink:0 }}>
          {aiAnswer && (
            <div style={{ display:'flex', gap:8, background:t.aiBg, border:`1px solid ${t.aiLine}`, borderRadius:9, padding:'10px 12px', marginBottom:8 }}>
              <p style={{ margin:0, flex:1, fontSize:12.5, lineHeight:1.6, color:t.text, whiteSpace:'pre-wrap' }}>{aiAnswer}</p>
              <button onClick={() => setAiAnswer(null)} aria-label={tr("chatThread.dismiss")}
                style={{ background:'none', border:'none', color:t.sub, cursor:'pointer', padding:0, height:'fit-content' }}>
                <X size={13} />
              </button>
            </div>
          )}
          <div style={{ display:'flex', gap:7, alignItems:'center', flexWrap:'wrap' }}>
            <button onClick={() => callAssist('suggest')} disabled={aiLoading}
              style={{ display:'flex', alignItems:'center', gap:5, padding:'7px 11px', borderRadius:8, border:`1px solid ${t.aiBtnLine}`, background:'transparent', color:t.aiText, fontSize:11.5, fontWeight:600, cursor: aiLoading ? 'wait' : 'pointer', fontFamily:t.font, whiteSpace:'nowrap' }}>
              <Sparkles size={12} /> {aiLoading ? tr("chatThread.thinking") : tr("chatThread.draftAReply")}
            </button>
            <input value={askText} onChange={e => setAskText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && askText.trim()) { e.preventDefault(); callAssist('ask', askText); } }}
              placeholder={tr("chatThread.askTheAiAboutThis")} aria-label={tr("chatThread.askTheAiAboutThis2")}
              style={{ flex:'1 1 160px', minWidth:0, boxSizing:'border-box', padding:'7px 11px', borderRadius:8, border:`1px solid ${t.border}`, background:t.inputBg, color:t.text, fontSize:11.5, fontFamily:t.font, outline:'none' }} />
          </div>
          <p style={{ margin:'7px 2px 0', fontSize:10.5, color:t.sub, lineHeight:1.5 }}>
            {tr("chatThread.theAiReadsThisChat")}
          </p>
        </div>
      )}

      {/* The buyer's half of notifications — an address first, then the device.
          Only after they have actually sent
          something — the moment they start waiting on a reply is the moment the
          ask makes sense, and a permission prompt fired on open is the kind
          people reflexively block. Sits in the slot the seller's AI bar
          occupies, so neither side gains a layout of its own. */}
      {role === 'buyer' && messages.some(m => m.sender_role === 'buyer') && (
        buyerHasEmail === false || buyerHasEmail === null
          ? <BuyerEmailPrompt t={t} onResolved={setBuyerHasEmail} />
          : <PushPromptStrip t={t} audience="buyer" />
      )}

      {/* Holds the composer's slot open while it is fixed, so the message list
          does not grow into the gap and shunt the conversation. */}
      {pinned && <div aria-hidden style={{ height: composerH, flexShrink:0 }} />}

      {readOnly && footer}

      {!readOnly && <ChatPhotoTray photos={photos} t={t} centre={centre} />}

      {/* Deliberately NOT portalled, against the usual overlay rule: moving this
          form in the DOM would remount the input, drop focus, close the keyboard
          and immediately unpin — a flicker loop. Flipping `position` leaves the
          node exactly where it is, so focus survives. Safe here because a fixed
          child escapes an ancestor's overflow:hidden, and the only containers
          that would trap it (ChatSheet's and BuyerChat's backdrop-filter layers,
          which do create a containing block) pass viewportPinned and never pin. */}
      {/* OMNICHAT: why a social chat cannot be answered now, or what is special about this send.
          Short, with the rest behind the circle. */}
      {social && sm.line && (
        <p style={{ margin:0, padding:'7px 14px', fontSize:11.5, color:t.sub, lineHeight:1.5, flexShrink:0, textAlign:'center' }}>
          {sm.line.text}{sm.line.info && <InfoHint text={sm.line.info} />}
          {sm.line.href && <> <a href={sm.line.href} target="_blank" rel="noopener noreferrer" style={{ color:t.text, fontWeight:600 }}>{sm.line.action}</a></>}
        </p>
      )}

      {!readOnly && recording && <VoiceBar voice={voice} t={t} centre={centre} />}

      {!readOnly && !recording && (!social || sm.canSend) && <form onSubmit={submit} ref={formRef}
        style={{
          // No panel fill / top border anymore — the composer is a floating
          // pill sitting OVER the message list, not a docked toolbar flush
          // with the edges. The padding here IS the float: it's the gap
          // between the pill and the screen edges (and the keyboard, when
          // pinned).
          padding:'8px 12px 12px', background:'transparent', flexShrink:0, boxSizing:'border-box',
          ...(pinned ? {
            position:'fixed', left:0, right:0,
            // The bottom edge of the visible area in layout-viewport
            // coordinates — the same math ChatSheet uses for its container.
            top: vv.offsetTop + vv.height - composerH,
            zIndex:60,
          } : null),
        }}>
        {/* CHAT-QUICK: seller-only reply buttons, inside the form so they ride above the
            keyboard with the box. A tap fills the box; Send stays manual. */}
        {role === 'seller' && <QuickReplies t={t} kind={pin?.kind} onPick={pickQuickReply} centre={centre} />}
        <div style={{ display:'flex', alignItems:'flex-end', gap:6, background:t.inputBg, border:`1px solid ${t.border}`, borderRadius:22, padding: (showPlus || showPhotos) ? '6px 6px 6px 6px' : '6px 6px 6px 16px', boxShadow:t.shadow, ...centre }}>
        {/* CHAT-SEND: the + sheet (was the seller's car button; "Kereta daripada stok saya" is now a row in it). */}
        {showPlus && (
          <button type="button" onClick={() => setSendSheet({ initial: null })}
            aria-label={role === 'seller' ? tr('chatSend.sheet.titleSeller') : tr('chatSend.sheet.titleBuyer')}
            title={role === 'seller' ? tr('chatSend.sheet.titleSeller') : tr('chatSend.sheet.titleBuyer')}
            style={{ flexShrink:0, width:38, height:38, marginBottom:2, borderRadius:10, border:'1.5px solid var(--sp-accent,#dc2626)', background:'#fff', color:'var(--sp-accent,#dc2626)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', boxSizing:'border-box' }}>
            <Plus size={19} />
          </button>
        )}
        {showPhotos && <ChatPhotoButton photos={photos} t={t} />}
        {showMic && <VoiceButton voice={voice} t={t} />}
        <textarea ref={inputRef} value={draft} onChange={e => setDraft(e.target.value)} placeholder={tr("chatThread.typeAMessage")}
          onFocus={focusComposer} onBlur={() => setKbFocused(false)} onKeyDown={onComposerKeyDown}
          rows={1} maxLength={social ? MAX_BYTES : 4000} aria-label={tr("chatThread.message")}
          style={{ flex:1, minWidth:0, boxSizing:'border-box', padding:'9px 0', border:'none', background:'transparent', color:t.text, fontSize:14, lineHeight:1.4, fontFamily:t.font, outline:'none', resize:'none', display:'block' }} />
        {/* Keeps focus in the input: without this the tap blurs it, the bar
            unpins out from under the finger before the click lands, and the
            keyboard shuts between every message. */}
        <button type="submit" onMouseDown={e => e.preventDefault()}
          disabled={!draft.trim() || sending} aria-label={tr("chatThread.send")}
          style={{ flexShrink:0, width:38, height:38, marginBottom:2, borderRadius:16, border:'none', background: draft.trim() ? 'var(--sp-accent,#dc2626)' : t.theirs, color: draft.trim() ? '#fff' : t.sub, cursor: draft.trim() ? 'pointer' : 'default', display:'flex', alignItems:'center', justifyContent:'center' }}>
          <Send size={16} />
        </button>
        </div>
      </form>}
      {pickingCar && (
        <CarPickerSheet threadId={threadId} t={t} onPick={sendCar} onClose={() => setPickingCar(false)} />
      )}
      {/* Overlay rule 3: one sheet at a time, so the + sheet closes before the car picker opens. */}
      {sendSheet && (
        <ChatSendSheet role={role} initial={sendSheet.initial} initialIntro={sendSheet.intro} photoSlot={photoSlot}
          ctx={{ ...threadInfo, threadId, kindsReady, prefill: sendSheet.prefill || null, buyerPay: buyerPayMethod(messages, pin?.pay_method || null),
            // LOAN-OTR: the buyer's OTR budget (their newest "Kemas kini permintaan", else their Find me answer) and the
            // car they asked about, which prefill the loan check's price and label.
            buyerOtr: buyerBudget(messages, pin?.max_budget || null),
            pinLabel: pin?.kind === 'find_me' ? [pin.brand, pin.model, pin.variant].filter(Boolean).join(' ') : null,
            onLeadLinked: () => setInfoRefresh(Date.now()) }}
          onPickCar={() => { setSendSheet(null); setPickingCar(true); }}
          onSend={sendCard} onClose={() => setSendSheet(null)} />
      )}
    </div>
  );
}
