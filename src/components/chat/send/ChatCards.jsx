// CHAT-SEND: one card per message kind (see chatKinds.js for how this connects to ChatThread and the database).
// Both sides draw the same card; only the buttons differ (the side that received a viewing card answers it, the
// seller sees the loan check result under the loan check card, and so on).
//
// Look (owner, 2026-12-20): white card, colour on the border and the small label only, radius 12, no tints. The loan
// check card is the one solid card (dark red), as in the approved mockup "Chat jualan dan gambar" (Versi cerah).
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../supabaseClient';
import { giftLabel } from '../../offers/offerIcons';
import { untilLabel } from '../../../utils/pageSite';
import { C, rm, viewingLabel, shortDate } from './chatKinds';
import { FlowFooter, ReplyCard, LoanDoneNote } from './ChatFlows';

const card = (border = C.line, width = 1) => ({
  width: 280, maxWidth: '100%', boxSizing: 'border-box', borderRadius: C.radius, background: C.white,
  border: `${width}px solid ${border}`, padding: '13px 15px', color: C.ink, fontFamily: C.font, textAlign: 'left',
});
const label = (color = C.sub) => ({ margin: 0, fontSize: 11.5, fontWeight: 600, color });
const title = { margin: '4px 0 0', fontSize: 15, fontWeight: 700, lineHeight: 1.3 };
const chip = { fontSize: 12, background: C.white, border: `1px solid ${C.line}`, borderRadius: 8, padding: '4px 9px', color: C.ink };
const small = { margin: '6px 0 0', fontSize: 11.5, color: C.muted, lineHeight: 1.45 };
export const outlineBtn = (color = C.red, filled = false) => ({
  flex: 1, minHeight: 44, borderRadius: 10, border: `1.5px solid ${color}`, background: filled ? color : C.white,
  color: filled ? C.white : color, fontSize: 13.5, fontWeight: 700, fontFamily: C.font, cursor: 'pointer', padding: '0 12px',
});
const row = { display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12.5, marginTop: 4 };

// ---- Seller -> buyer ---------------------------------------------------------------------------------------------

// The loan check link. The path is on drevo.my only (the database refuses any other shape), so it opens in place.
// The seller also sees where the buyer got to, read from loan_checks for this thread's lead (seller's own row, RLS).
function LoanCheckCard({ msg, role, leadId, ctx }) {
  const { t } = useTranslation();
  const p = msg.payload || {};
  // CHAT-FIXES (owner 2026-12-21): white card, red border, like every other card (no solid red fill).
  // A newer loan check replaces this one's link (one loan check per lead), so an older card only says so.
  const replaced = !!ctx?.flowsReady && ctx.latest?.loan_check && ctx.latest.loan_check !== msg.id;
  const loan = ctx?.loan || {};
  return (
    <div style={card(replaced ? C.line : C.red, replaced ? 1 : 1.5)}>
      <p style={label(replaced ? C.muted : C.redDark)}>{t('chatSend.loanCard.label')}</p>
      <p style={{ ...title, fontSize: 16, color: replaced ? C.sub : C.ink }}>{t('chatSend.loanCard.title')}</p>
      {p.car && <p style={{ margin: '4px 0 0', fontSize: 12.5, color: C.sub }}>{[p.car, Number(p.price) > 0 ? `OTR ${rm(p.price)}` : null].filter(Boolean).join(' · ')}</p>}
      {replaced ? (
        <p style={small}>{t('chatSend.fix.loanReplaced')}</p>
      ) : role === 'buyer' && loan.done ? (
        <LoanDoneNote band={loan.band} />
      ) : role === 'buyer' ? (
        <>
          <p style={{ margin: '6px 0 0', fontSize: 12.5, color: C.sub, lineHeight: 1.45 }}>{t('chatSend.loanCard.sub')}</p>
          {/* ?dari=chat: the loan page then offers "Kembali ke chat" at the end (LoanCheckLinkPage.jsx). */}
          <a href={`${p.path}?dari=chat`} style={{ ...outlineBtn(C.ink, true), display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 12, textDecoration: 'none' }}>
            {loan.opened ? t('chatSend.fix.loanContinue') : t('chatSend.loanCard.start')}
          </a>
        </>
      ) : (
        <LoanCheckStatus leadId={leadId} liveTick={ctx?.liveTick} />
      )}
      {!replaced && <FlowFooter msg={msg} ctx={ctx} />}
    </div>
  );
}

// DSR is stored as a fraction (0.52) on loan_checks; older rows may hold a percent.
const dsrPct = (d) => { const n = Number(d) || 0; return Math.round(n <= 1.5 ? n * 100 : n); };

function LoanCheckStatus({ leadId, liveTick = 0 }) {
  const { t } = useTranslation();
  const [check, setCheck] = useState(undefined);
  useEffect(() => {
    let live = true;
    if (!leadId) { setCheck(null); return undefined; }
    supabase.from('loan_checks').select('opened_at, completed_at, dsr, band').eq('lead_id', leadId).eq('source', 'link')
      .order('link_sent_at', { ascending: false }).limit(1)
      .then(({ data }) => { if (live) setCheck((data && data[0]) || null); }, () => { if (live) setCheck(null); });
    return () => { live = false; };
  }, [leadId, liveTick]); // LIVE: re-read whenever the loan status is read again (useChatFlows)
  const box = { marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.line}`, color: C.ink };
  if (check === undefined) return null;
  if (!check?.completed_at) {
    return <div style={box}><p style={{ margin: 0, fontSize: 12.5, color: C.sub }}>{check?.opened_at ? t('chatSend.loanCard.opened') : t('chatSend.loanCard.waiting')}</p></div>;
  }
  const pct = dsrPct(check.dsr);
  return (
    <div style={box}>
      <p style={label(C.redDark)}>{t('chatSend.loanCard.result')}</p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginTop: 3 }}>
        <p style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>{t(`chatSend.band.${check.band || 'none'}`)}</p>
        <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>DSR {pct}%</p>
      </div>
      <span aria-hidden="true" style={{ position: 'relative', display: 'flex', height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 8, background: C.line }}>
        <span style={{ width: '35%', background: '#34d399' }} /><span style={{ width: '25%', background: '#d4d4d8' }} /><span style={{ width: '40%', background: '#f87171' }} />
        <span style={{ position: 'absolute', left: `${Math.min(99, Math.max(1, pct))}%`, top: -2, bottom: -2, width: 3, background: C.ink }} />
      </span>
      <p style={small}>{t('chatSend.loanCard.own')}</p>
    </div>
  );
}

function QuoteCard({ msg, role, ctx }) {
  const { t } = useTranslation();
  const p = msg.payload || {};
  // CHAT-FIXES: a newer quote replaces this one; the buyer answers the newest only.
  const replaced = !!ctx?.flowsReady && ctx.latest?.quote && ctx.latest.quote !== msg.id;
  // Newer quotes say which part of the money off is the brand deal's rebate and which is the seller's own discount.
  const split = p.extra != null || p.deal != null;
  const net = Math.max(0, (Number(p.price) || 0) - (Number(p.rebate) || 0));
  const until = new Date(new Date(msg.created_at).getTime() + 30 * 86400000).toISOString().slice(0, 10);
  return (
    <div style={card(C.line)}>
      {Number(p.counter) > 0 && <p style={{ ...label(C.redDark), marginBottom: 6 }}>{t('chatSend.fix.answersCounter', { price: rm(p.counter) })}</p>}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <p style={label()}>{t('chatSend.quoteCard.label')}</p>
        <p style={{ ...label(C.muted), fontWeight: 500 }}>{t('chatSend.quoteCard.validUntil', { date: shortDate(until) })}</p>
      </div>
      {p.car && <p style={title}>{p.car}</p>}
      <div style={{ marginTop: 8 }}>
        <div style={row}><span style={{ color: C.sub }}>{t('chatSend.quoteCard.price')}</span><span>{rm(p.price)}</span></div>
        {split ? (
          <>
            {Number(p.deal) > 0 && <div style={row}><span style={{ color: C.sub }}>{t('chatSend.fix.dealRebate')}</span><span>- {rm(p.deal)}</span></div>}
            {Number(p.extra) > 0 && <div style={row}><span style={{ color: C.sub }}>{t('chatSend.fix.discount')}</span><span>- {rm(p.extra)}</span></div>}
          </>
        ) : Number(p.rebate) > 0 && <div style={row}><span style={{ color: C.sub }}>{t('chatSend.quoteCard.rebate')}</span><span>- {rm(p.rebate)}</span></div>}
        {Number(p.rebate) > 0 && <div style={{ ...row, fontWeight: 700 }}><span>{t('chatSend.fix.netPrice')}</span><span>{rm(net)}</span></div>}
        <div style={row}><span style={{ color: C.sub }}>{t('chatSend.quoteCard.deposit')}</span><span>{rm(p.deposit)}</span></div>
        <div style={row}><span style={{ color: C.sub }}>{t('chatSend.quoteCard.years')}</span><span>{t('chatSend.quoteCard.yearsValue', { count: Number(p.years) || 0 })}</span></div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.line}` }}>
        <span style={{ fontSize: 12.5, color: C.sub }}>{t('chatSend.quoteCard.monthly')}</span>
        <span style={{ fontSize: 21, fontWeight: 800, color: C.red }}>{rm(p.monthly)}</span>
      </div>
      <p style={small}>{t('chatSend.quoteCard.note')}</p>
      {role === 'seller' && p.qid && <QuoteOpened id={p.qid} liveTick={ctx?.liveTick} />}
      {replaced && <p style={{ ...small, fontWeight: 600 }}>{t('chatSend.fix.quoteReplaced')}</p>}
      {role === 'buyer' && p.path && !replaced && (
        <a href={p.path} style={{ ...outlineBtn(), display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 10, textDecoration: 'none' }}>
          {t('chatSend.quoteCard.open')}
        </a>
      )}
      {!replaced && <FlowFooter msg={msg} ctx={ctx} />}
    </div>
  );
}

// The seller sees whether the buyer opened the full quote (quotes.opened_count, the seller's own row under RLS; the
// same count the Quote tab shows).
function QuoteOpened({ id, liveTick = 0 }) {
  const { t } = useTranslation();
  const [n, setN] = useState(null);
  useEffect(() => {
    let live = true;
    supabase.from('quotes').select('opened_count').eq('id', id).maybeSingle()
      .then(({ data }) => { if (live && data) setN(Number(data.opened_count) || 0); }, () => {});
    return () => { live = false; };
  }, [id, liveTick]);
  if (n === null) return null;
  return <p style={{ margin: '8px 0 0', fontSize: 12, fontWeight: 600, color: n > 0 ? C.green : C.muted }}>{n > 0 ? t('chatSend.quoteCard.opened', { count: n }) : t('chatSend.quoteCard.notOpened')}</p>;
}

function BrandDealCard({ msg, ctx }) {
  const { t, i18n } = useTranslation();
  const lang = String(i18n.language || 'ms').startsWith('en') ? 'en' : 'ms';
  const p = msg.payload || {};
  const gifts = Array.isArray(p.gifts) ? p.gifts : [];
  return (
    <div style={card(C.red, 1.5)}>
      <p style={label(C.redDark)}>{t('chatSend.dealCard.label', { brand: p.brand || p.model, until: untilLabel(p.until, undefined, lang) })}</p>
      <p style={title}>{p.model}</p>
      {Number(p.rebate) > 0 && <p style={{ margin: '3px 0 0', fontSize: 14, fontWeight: 700, color: C.red }}>{t('chatSend.dealCard.rebate', { amount: rm(p.rebate) })}</p>}
      {gifts.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {gifts.map((g) => <span key={g} style={chip}>{giftLabel(g, lang)}</span>)}
        </div>
      )}
      {p.text && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: C.sub, lineHeight: 1.45 }}>{p.text}</p>}
      <FlowFooter msg={msg} ctx={ctx} />
    </div>
  );
}

// ---- Buyer -> seller ---------------------------------------------------------------------------------------------

function TradeInCard({ msg, ctx }) {
  const { t } = useTranslation();
  const p = msg.payload || {};
  const chips = [
    Number(p.mileage) > 0 ? `${Number(p.mileage).toLocaleString('en-MY')} km` : null,
    p.gearbox ? t(`chatSend.gearbox.${p.gearbox}`) : null,
    p.condition ? t(`chatSend.condition.${p.condition}`) : null,
  ].filter(Boolean);
  return (
    <div style={card()}>
      <p style={label(C.redDark)}>{t('chatSend.tradeCard.label')}</p>
      <p style={title}>{[p.year, p.model].filter(Boolean).join(' ')}</p>
      {chips.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{chips.map((c) => <span key={c} style={chip}>{c}</span>)}</div>}
      {/* PHOTOS (Build 2): trade-in photos are sent as photo messages right after this card. */}
      <FlowFooter msg={msg} ctx={ctx} />
    </div>
  );
}

// A proposed viewing time. The side that RECEIVED it answers: Terima, or Cadang masa lain (opens the viewing form).
// ChatThread passes onAccept / onOther; once a viewing_reply for this card exists the buttons become its answer.
function ViewingCard({ msg, mine, answer, onAccept, onOther, busy }) {
  const { t, i18n } = useTranslation();
  const p = msg.payload || {};
  return (
    <div style={card(C.green, 1.5)}>
      <p style={label(C.green)}>{p.purpose === 'inspection' ? t('chatSend.fix.inspectionLabel') : t('chatSend.viewingCard.label')}</p>
      <p style={{ ...title, fontSize: 16 }}>{viewingLabel(p.at, i18n.language)}</p>
      <p style={{ margin: '2px 0 0', fontSize: 12.5, color: C.sub }}>{t(`chatSend.place.${p.place === 'other' ? 'other' : 'showroom'}`)}</p>
      {answer ? (
        <p style={{ margin: '10px 0 0', fontSize: 12.5, fontWeight: 700, color: answer === 'accept' ? C.green : C.sub }}>
          {answer === 'accept' ? t('chatSend.viewingCard.accepted') : t('chatSend.viewingCard.otherAsked')}
        </p>
      ) : !mine && (onAccept || onOther) ? (
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button type="button" disabled={busy} onClick={onAccept} style={outlineBtn(C.ink, true)}>{t('chatSend.viewingCard.accept')}</button>
          <button type="button" disabled={busy} onClick={onOther} style={{ ...outlineBtn(C.line), color: C.ink }}>{t('chatSend.viewingCard.other')}</button>
        </div>
      ) : mine ? (
        <p style={small}>{t('chatSend.viewingCard.waiting')}</p>
      ) : null}
    </div>
  );
}

function ViewingReplyCard({ msg, viewing }) {
  const { t, i18n } = useTranslation();
  const accepted = msg.payload?.answer === 'accept';
  return (
    <div style={card(accepted ? C.green : C.line, accepted ? 1.5 : 1)}>
      <p style={label(accepted ? C.green : C.sub)}>{accepted ? t('chatSend.viewingCard.accepted') : t('chatSend.viewingCard.otherAsked')}</p>
      {viewing?.payload?.at && <p style={{ ...title, fontSize: 14 }}>{viewingLabel(viewing.payload.at, i18n.language)}</p>}
    </div>
  );
}

function QuoteRequestCard({ msg, role, onSendQuote, ctx }) {
  const { t } = useTranslation();
  const p = msg.payload || {};
  return (
    <div style={card()}>
      <p style={label(C.redDark)}>{t('chatSend.askQuoteCard.label')}</p>
      <p style={{ ...title, fontSize: 14 }}>{t('chatSend.askQuoteCard.title')}</p>
      {p.note && <p style={{ margin: '6px 0 0', fontSize: 12.5, color: C.sub, lineHeight: 1.45 }}>{p.note}</p>}
      {role === 'seller' && onSendQuote && !ctx?.sentAfter?.(msg, 'quote', 'seller') && (
        <button type="button" onClick={onSendQuote} style={{ ...outlineBtn(), width: '100%', marginTop: 10 }}>{t('chatSend.askQuoteCard.send')}</button>
      )}
      <FlowFooter msg={msg} ctx={ctx} />
    </div>
  );
}

function RequestUpdateCard({ msg, ctx }) {
  const { t } = useTranslation();
  const p = msg.payload || {};
  const lines = [
    Number(p.budget) > 0 ? [t('chatSend.updateCard.budget'), rm(p.budget)] : null,
    Number(p.monthly) > 0 ? [t('chatSend.updateCard.monthly'), rm(p.monthly)] : null,
    p.pay ? [t('chatSend.updateCard.pay'), t(`chatSend.pay.${p.pay}`)] : null,
    p.when ? [t('chatSend.updateCard.when'), t(`chatSend.when.${p.when}`)] : null,
  ].filter(Boolean);
  return (
    <div style={card()}>
      <p style={label(C.redDark)}>{t('chatSend.updateCard.label')}</p>
      <div style={{ marginTop: 4 }}>
        {lines.map(([k, v]) => <div key={k} style={row}><span style={{ color: C.sub }}>{k}</span><span style={{ fontWeight: 600 }}>{v}</span></div>)}
      </div>
      <FlowFooter msg={msg} ctx={ctx} />
    </div>
  );
}

// The one entry ChatThread uses. `ctx` = { role, mine, leadId, answers, byId, onAccept, onOther, onSendQuote, busy,
//   CHAT-FLOWS: flowsReady, replies, loan, sentAfter, onReply, onOpen, onAsk } (see ChatFlows.jsx).
export default function ChatCard({ msg, ctx }) {
  const { role, mine } = ctx;
  switch (msg.kind) {
    case 'loan_check': return <LoanCheckCard msg={msg} role={role} leadId={ctx.leadId} ctx={ctx} />;
    case 'quote': return <QuoteCard msg={msg} role={role} ctx={ctx} />;
    case 'brand_deal': return <BrandDealCard msg={msg} ctx={ctx} />;
    case 'trade_in': return <TradeInCard msg={msg} ctx={ctx} />;
    case 'quote_request': return <QuoteRequestCard msg={msg} role={role} onSendQuote={ctx.onSendQuote} ctx={ctx} />;
    case 'request_update': return <RequestUpdateCard msg={msg} ctx={ctx} />;
    case 'card_reply': return <ReplyCard msg={msg} ctx={ctx} />;
    case 'viewing': return (
      <ViewingCard msg={msg} mine={mine} answer={ctx.answers?.[msg.id]} busy={ctx.busy}
        onAccept={msg.pending || !ctx.onAccept ? null : () => ctx.onAccept(msg)} onOther={msg.pending || !ctx.onOther ? null : () => ctx.onOther(msg)} />
    );
    case 'viewing_reply': return <ViewingReplyCard msg={msg} viewing={ctx.byId?.get(msg.payload?.to)} />;
    default: return null;
  }
}
