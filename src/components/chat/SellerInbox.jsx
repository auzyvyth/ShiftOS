import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { premiumDark as P } from '../../theme/tokens';
import { createPortal } from 'react-dom';
import { MessageSquare, ArrowLeft, UserCircle2, BadgeCheck, ChevronDown, GitBranch } from 'lucide-react';
import { useChatThreads } from '../../hooks/useChat';
import ChatThread, { THEMES } from './ChatThread';
import PushPromptStrip from './PushPromptStrip';
import useVisualViewport from '../../hooks/useVisualViewport';
import { STAGE_ORDER, STAGE_CONFIG, canonicalStage } from '../../lib/leadsHelpers';
import { postTitle } from '../../utils/findMe';
import FindMeActive from '../findme/FindMeActive';
import { useFindMeActive } from '../../hooks/useFindMeActive';
import { useModalHistory } from '../../hooks/useModalHistory';
import useSocialChats from './social/useSocialChats';
import SocialChatRow from './social/SocialChatRow';
import SocialThread from './social/SocialThread';

// Seller-side inbox. `theme` picks the palette so the same component sits on a
// light dealer dashboard or a dark salesman panel without a second copy.
//
// `aiAssist` is what separates Premium from Lite here: the conversation, the
// realtime, the ticks and the masking are identical on both plans — Lite just
// gets the AI bar replaced by an upgrade strip (`aiUpgrade`).
//
// A guest buyer shows as "Guest 4F2A" — deliberately anonymous until they
// choose to register. A registered buyer shows their own name with a verified
// mark, which is the difference the seller can actually act on.
//
// OMNICHAT: with `socialSellerId` (Salesman Premium only) the same list also holds the seller's
// Facebook / Instagram buyers, newest first, and a tap opens social/SocialThread.jsx.
//
// TWO SCREENS, NEVER A SPLIT PANE. Opening a conversation replaces the list
// with the conversation, full-bleed over the whole viewport — the way every
// messaging app people actually use behaves. It used to be a 320px list beside
// a thread, both boxed with their own border and a gap between, inside a tab
// that already had a header and a nav: a chat squeezed into a card inside a
// page. And because that card was sized off window.innerHeight (which does NOT
// shrink for the on-screen keyboard) the browser had nowhere to put a focused
// composer but up, so the whole box visibly flew upward the moment anyone
// tapped the message field.
//
// The full-screen layer is pinned to the VISUAL viewport instead, so when the
// keyboard opens the layer's bottom edge lands on top of it: the composer moves
// up with the keyboard, the header stays exactly where it is, and the message
// list simply gets shorter. Nothing scrolls, nothing jumps.

const fmtAgo = (iso) => {
  if (!iso) return '';
  const mins = (Date.now() - new Date(iso).getTime()) / 60000;
  if (mins < 1) return 'now';
  if (mins < 60) return `${Math.round(mins)}m`;
  if (mins < 1440) return `${Math.round(mins / 60)}h`;
  return `${Math.round(mins / 1440)}d`;
};

// The pipeline path a live deal walks. 'lost' is deliberately not in the row —
// it is not a step on the way anywhere, so it is stated on its own when a deal
// actually died there.
const PATH = STAGE_ORDER.filter(x => x !== 'lost');

export default function SellerInbox({
  salesmanId = null, dealerId = null,
  theme = 'light', aiAssist = true, aiUpgrade = false, upgradeHref = '/choose-plan',
  // Fill the viewport instead of sitting in the page as a ~540px island. The
  // chat tab IS the page on Lite and Premium, and a short box floating in a
  // tall empty column is what made it look bolted on.
  fullHeight = false,
  // Everything the page keeps below this panel — its own bottom padding plus
  // any fixed chrome (Lite has a 60px bottom nav on mobile inside an 80px
  // reserve; Premium uses a drawer and just has 24px of padding). Passed in
  // rather than detected: only the page knows its own chrome.
  bottomInset = 0,
  // The seller's own id, to list their Facebook / Instagram chats too (premium theme only).
  socialSellerId = null,
}) {
  const { t: tr } = useTranslation();
  const { threads, loading, totalUnread } = useChatThreads({ salesmanId, dealerId });
  // FINDME-8: a Find me chat whose buyer's request is still open gets the active icon on its row.
  // Only asks when this inbox has a Find me chat at all (src/hooks/useFindMeActive.js).
  const findMeActive = useFindMeActive(threads.some(x => x.find_me_post_id), threads.length);
  const social = useSocialChats(socialSellerId);
  const [openSocial, setOpenSocial] = useState(null);
  const [openId, setOpenId] = useState(null);
  useModalHistory(!!openId, () => setOpenId(null));
  const [showStage, setShowStage] = useState(false);
  const fillRef = useRef(null);
  const [fillH, setFillH] = useState(null);
  const vv = useVisualViewport();

  // Measure rather than hardcode an offset: the distance from this panel's top
  // to the bottom of the window is the height it should fill, and that differs
  // between Lite and Premium (different headers, sub-nav and page padding).
  //
  // window.innerHeight, NOT visualViewport.height — the latter shrinks when the
  // phone keyboard opens, which would collapse the whole panel mid-message.
  // ChatThread already handles the keyboard by pinning its own composer.
  const measure = useCallback(() => {
    const el = fillRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    setFillH(Math.max(360, window.innerHeight - top - bottomInset));
  }, [bottomInset]);

  useEffect(() => {
    if (!fullHeight) return undefined;
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [fullHeight, measure]);

  // Re-measure once the list has rendered: on the first frame the panel may
  // still be under a loading state of a different height.
  useEffect(() => { if (fullHeight && !loading) measure(); }, [fullHeight, loading, measure]);

  // A different conversation is a different lead — never inherit the last one's
  // open stage strip.
  useEffect(() => { setShowStage(false); }, [openId]);

  // Overlay rule 2 — the page behind a full-screen conversation must not scroll.
  // Declared up here with the other hooks, above the loading/empty early
  // returns, or the hook order changes between renders.
  useEffect(() => {
    if (!openId) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [openId]);

  const t = THEMES[theme] || THEMES.light;
  // Row hover/active tint and separators, derived so both palettes stay legible.
  const dark = theme === 'dark';
  // premium = Salesman Premium's premiumDark (SIMPLE-2): the list is a card one
  // tone up from the canvas with no outline, rows split by the one hairline,
  // and red only for fills (the unread counts).
  const prem = theme === 'premium';
  const rowActive = prem ? P.raised : dark ? 'rgba(220,38,38,0.10)' : 'rgba(220,38,38,0.05)';
  const rowLine = prem ? P.line : dark ? 'rgba(255,255,255,0.05)' : '#f3f4f6';
  const ph = prem ? P.raised : dark ? 'rgba(255,255,255,0.06)' : '#f3f4f6';

  const open = threads.find(x => x.id === openId) || null;
  const carOf = (x) => x.listing ? [x.listing.year, x.listing.brand, x.listing.model].filter(Boolean).join(' ')
    : x.find_me_post_id ? (x.post ? tr('sellerInbox.findMe', { title: postTitle(x.post) }) : tr('sellerInbox.findMePost'))
    : tr('sellerInbox.carEnquiry');

  if (loading) {
    return <p style={{ fontSize:13, color:t.sub, padding:'32px 0', textAlign:'center' }}>{tr('sellerInbox.loading')}</p>;
  }

  if (!threads.length && !social.chats.length) {
    return (
      <div style={{ textAlign:'center', padding:'48px 20px', color:t.sub }}>
        <MessageSquare size={30} style={{ color:t.sub, opacity:0.5, marginBottom:10 }} />
        <p style={{ fontSize:14, fontWeight:600, color:t.text, margin:'0 0 4px' }}>{tr('sellerInbox.emptyTitle')}</p>
        <p style={{ fontSize:12.5, margin:0, lineHeight:1.6 }}>
          {tr('sellerInbox.emptyBody')}
        </p>
      </div>
    );
  }

  const list = (
    <div style={{ background: prem ? t.panel : t.bg, border: prem ? 'none' : `1px solid ${t.border}`, borderRadius: prem ? P.radius.card : 14, overflow:'hidden', display:'flex', flexDirection:'column', height: fullHeight ? '100%' : undefined, minHeight:0, fontFamily:t.font }}>
      <div style={{ display:'flex', alignItems:'center', gap:8, padding: prem ? '16px 18px' : '12px 14px', borderBottom:`1px solid ${t.border}`, background:t.panel, flexShrink:0 }}>
        <MessageSquare size={15} style={{ color: prem ? t.sub : '#dc2626' }} />
        <p style={{ margin:0, fontSize: prem ? 15 : 13, fontWeight:700, color:t.text, flex:1 }}>{tr('sellerInbox.messages')}</p>
        {totalUnread > 0 && (
          <span style={{ fontSize:11, fontWeight:700, color:'#fff', background:'#dc2626', borderRadius:20, padding:'1px 8px' }}>{totalUnread}</span>
        )}
      </div>
      <div style={{ ...(fullHeight ? { flex:1, minHeight:0 } : { maxHeight:'min(520px, 60vh)' }), overflowY:'auto' }}>
        {[...threads.map(row => ({ at: row.last_message_at, row })), ...social.chats.map(chat => ({ at: chat.at, chat }))]
          .sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0))
          .map(({ row, chat }) => {
          if (chat) return <SocialChatRow key={`social-${chat.id}`} chat={chat} ago={fmtAgo(chat.at)} onOpen={() => setOpenSocial(chat)} />;
          const active = row.id === openId;
          const unread = row.seller_unread || 0;
          return (
            <button key={row.id} onClick={() => setOpenId(row.id)}
              style={{ width:'100%', display:'flex', gap:10, alignItems:'center', padding: prem ? '12px 18px' : '11px 14px', background: active ? rowActive : 'transparent', border:'none', borderBottom:`1px solid ${rowLine}`, cursor:'pointer', textAlign:'left', fontFamily:t.font }}>
              {row.listing?.images?.[0]
                ? <img src={row.listing.images[0]} alt="" style={{ width:42, height:42, borderRadius:9, objectFit:'cover', flexShrink:0, border: prem ? 'none' : `1px solid ${t.border}` }} />
                : <div style={{ width:42, height:42, borderRadius:9, background:ph, flexShrink:0 }} />}
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:'flex', alignItems:'center', gap:5, marginBottom:1 }}>
                  {row.buyer_is_anon
                    ? <UserCircle2 size={12} style={{ color:t.sub, flexShrink:0 }} />
                    : <BadgeCheck size={12} style={{ color:t.ok, flexShrink:0 }} />}
                  <span style={{ fontSize:13, fontWeight: unread ? 700 : 600, color:t.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {row.buyer_label}
                  </span>
                  <span style={{ fontSize:10.5, color:t.sub, marginLeft:'auto', flexShrink:0 }}>{fmtAgo(row.last_message_at)}</span>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:6, minWidth:0 }}>
                  {/* FINDME-8: icon only here, the row has no room for the word. */}
                  {findMeActive.threadIds.has(row.id) && <FindMeActive color={t.ok} word={false} size={12} />}
                  <p style={{ margin:0, fontSize:11.5, color:t.sub, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', minWidth:0 }}>
                    {carOf(row)}
                  </p>
                </div>
              </div>
              {unread > 0 && (
                <span style={{ flexShrink:0, minWidth:19, height:19, borderRadius:10, background:'#dc2626', color:'#fff', fontSize:10.5, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', padding:'0 5px' }}>
                  {unread}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {/* The seller's half of notifications. It used to live only in Settings,
          which is the one screen a rep never opens — so a seller with the app
          shut heard nothing when a buyer messaged, and had no way to find out
          that was even a setting. Here it sits on the screen the messages
          arrive on, and it stays until push is actually on. */}
      <PushPromptStrip t={t} audience="seller" required />
    </div>
  );

  // The pipeline stage of the lead this conversation created. Chat is the one
  // inbound channel where the seller is talking to someone whose pipeline card
  // they cannot see, so they answer without knowing whether this is a first
  // hello or a deal with a deposit on it.
  const stage = open?.lead?.stage ? canonicalStage(open.lead.stage) : null;
  const stageCfg = stage ? STAGE_CONFIG[stage] : null;
  const stageIdx = stage ? PATH.indexOf(stage) : -1;
  // The thread carries lead_id, but `leads` RLS only returns rows where
  // salesman_id = auth.uid(). So a lead sitting unassigned in the dealer pool
  // reads back as null here — that is "not yours to see", NOT "no lead", and
  // telling a rep a real buyer isn't in the pipeline is worse than saying
  // nothing. The two cases are separated on lead_id, which is always readable.
  const leadHidden = !!open?.lead_id && !open?.lead;

  const stagePill = open && (
    <button onClick={() => setShowStage(v => !v)}
      aria-expanded={showStage}
      aria-label={stage ? tr('sellerInbox.stageAria', { stage: tr(`salesmanLite.stages.${stage}`, { defaultValue: stageCfg?.label || stage }) })
        : leadHidden ? tr('sellerInbox.notAssignedAria') : tr('sellerInbox.notInPipelineAria')}
      style={{ display:'flex', alignItems:'center', gap:5, background: showStage ? rowActive : 'none',
               border: prem ? 'none' : `1px solid ${t.border}`, borderRadius: prem ? P.radius.pill : 8, padding: prem ? '6px 11px' : '5px 9px', fontSize:11.5, ...(prem && !showStage ? { background:P.raised } : null),
               color:t.text, cursor:'pointer', fontFamily:t.font, whiteSpace:'nowrap' }}>
      <GitBranch size={12} style={{ color:t.sub, flexShrink:0 }} />
      {stage ? tr(`salesmanLite.stages.${stage}`, { defaultValue: stageCfg?.label }) : (leadHidden ? tr('sellerInbox.inPipeline') : tr('sellerInbox.noLead'))}
      <ChevronDown size={11} style={{ color:t.sub, flexShrink:0, transform: showStage ? 'rotate(180deg)' : 'none', transition:'transform .15s' }} />
    </button>
  );

  // Expands INSIDE the thread rather than floating over it: ChatThread's root
  // is overflow:hidden, so an absolutely positioned popover would be clipped,
  // and portalling something this small buys nothing but overlay bugs.
  const stageStrip = showStage && open && (
    <div style={{ padding:'10px 14px', borderBottom:`1px solid ${t.border}`, background:t.panel, flexShrink:0 }}>
      {!stage ? (
        <p style={{ margin:0, fontSize:11.5, color:t.sub, lineHeight:1.5 }}>
          {leadHidden
            ? tr('sellerInbox.hiddenStage')
            : tr('sellerInbox.notYet')}
        </p>
      ) : stage === 'lost' ? (
        <p style={{ margin:0, fontSize:11.5, color:t.sub, lineHeight:1.5 }}>
          {tr('sellerInbox.lostNote')}
        </p>
      ) : (
        <div style={{ display:'flex', alignItems:'center', gap:4, overflowX:'auto', paddingBottom:2 }}>
          {PATH.map((key, i) => {
            const done = i < stageIdx;
            const here = i === stageIdx;
            return (
              <div key={key} style={{ display:'flex', alignItems:'center', gap:4, flexShrink:0 }}>
                {i > 0 && <span style={{ width:10, height:1, background:t.border, flexShrink:0 }} />}
                <span style={{
                  display:'inline-flex', alignItems:'center', gap:4, padding:'3px 8px', borderRadius:20,
                  fontSize:11, whiteSpace:'nowrap',
                  // premium: the current stage is ink (picked), never red.
                  background: here ? (prem ? P.text : 'rgba(220,38,38,0.12)') : 'transparent',
                  border: `1px solid ${here ? (prem ? P.text : 'rgba(220,38,38,0.35)') : t.border}`,
                  color: here ? (prem ? P.card : '#f87171') : done ? t.text : t.sub,
                  fontWeight: here ? 700 : 500,
                }}>
                  <span aria-hidden style={{ width:5, height:5, borderRadius:'50%', flexShrink:0,
                    background: here ? (prem ? P.card : '#dc2626') : done ? t.sub : 'transparent',
                    border: done || here ? 'none' : `1px solid ${t.border}` }} />
                  {STAGE_CONFIG[key]?.label || key}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // Pinned to the VISUAL viewport (top/height from useVisualViewport), never to
  // vh/innerHeight: those are the layout viewport and stay full-height behind
  // the keyboard. See the note at the top of this file.
  const conversation = open && createPortal(
    <div style={{ position:'fixed', top: vv.offsetTop, left:0, right:0, height: vv.height, zIndex:10500, background:t.bg, display:'flex', flexDirection:'column' }}>
      <ChatThread
        threadId={open.id}
        role="seller"
        theme={theme}
        height="100%"
        bare
        // Already inside a container sized to the visual viewport, so the
        // composer clears the keyboard without pinning itself a second time.
        viewportPinned
        contentMaxWidth={780}
        aiAssist={aiAssist}
        aiUpgrade={aiUpgrade}
        upgradeHref={upgradeHref}
        headerName={open.buyer_label}
        headerSub={carOf(open)}
        headerBelow={stageStrip}
        headerRight={stagePill}
        headerLeft={
          <button onClick={() => setOpenId(null)} aria-label={tr('sellerInbox.back')}
            style={{ display:'flex', alignItems:'center', justifyContent:'center', width:32, height:32, borderRadius: prem ? P.radius.pill : 9, background: prem ? P.raised : 'none', border: prem ? 'none' : `1px solid ${t.border}`, color:t.sub, cursor:'pointer', flexShrink:0 }}>
            <ArrowLeft size={16} />
          </button>
        }
      />
    </div>,
    document.body,
  );

  return (
    <div ref={fillRef} style={fullHeight && fillH ? { height: fillH } : undefined}>
      {list}
      {conversation}
      {openSocial && <SocialThread chat={openSocial} onClose={() => { setOpenSocial(null); social.reload(); }} onSent={social.reload} />}
    </div>
  );
}
