// CHAT-FLOWS (owner 2026-12-21: "make each widget ... like a flow", then "Build with changes"): the next step on
// every card, on the side that has to take it, and a status line on the side that waits.
//
// How it connects
//   ChatCards.jsx  each card draws <FlowFooter> at its bottom; a 'card_reply' message is drawn by <ReplyCard>.
//   ChatThread     passes ctx: flowsReady (useChatFlows: the migration is in), replies (chatKinds.replyIndex),
//                  loan ({sent, opened, done} from chat_loan_status), sentAfter, byId, and the actions:
//                    onReply(card, act, extra)  sends a card_reply { to: card.id, act, ...extra }
//                    onOpen(form, prefill, intro) opens a + sheet form (quote, loan_check, viewing, counter,
//                                                 trade_range, docs) with figures from the card
//                    onAsk(text)                puts a question in the message box (never sends it)
//                    onCard({kind, payload, body}) sends any card (the buyer's "Minta sebut harga" on a car)
//   database       chat_message_kind_ok / chat_card_to_crm (migration 20261223c): who may answer what, and every
//                  answer on the CRM lead (accepted quote -> negotiating, confirmed deposit -> deposit_taken).
//
// The flows (what each side sees):
//   loan check  buyer finishes -> both see "Semakan selesai"; seller: Hantar sebut harga, Minta dokumen
//   quote       buyer: Terima / Buat tawaran / Tanya soalan; after Terima: Saya mahu tempah; seller: Deposit diterima
//   car         buyer: Semak loan / Minta sebut harga / Tempah masa melihat (each a request with a one-tap reply)
//   brand deal  buyer: Saya berminat -> seller: Hantar sebut harga (deal's model picked)
//   trade-in    seller: Hantar anggaran harga (range) -> buyer: Setuju, tempah pemeriksaan / Tanya lagi
//   viewing     unchanged (Terima, Cadang masa lain), in ChatCards.jsx
//   quote request / request update: a status line; the seller's request update gets "Semak loan semula"
// Until the migration is in (flowsReady false) nothing here draws, so no button can send what the database refuses.
//
// Look (owner's rules): white fills, colour only on borders and words, radius 10, no tints, no badges.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { C, rm } from './chatKinds';

const btn = (color = C.ink, filled = false) => ({
  flex: '1 1 auto', minHeight: 40, borderRadius: 10, border: `1.5px solid ${color}`, background: filled ? color : C.white,
  color: filled ? C.white : color === C.line ? C.ink : color, fontSize: 13, fontWeight: 700, fontFamily: C.font,
  cursor: 'pointer', padding: '0 10px',
});
const TONES = { wait: C.muted, done: C.green, info: C.ink };

function Status({ tone = 'wait', children }) {
  return <p style={{ margin: '10px 0 0', fontSize: 12.5, fontWeight: 600, lineHeight: 1.4, color: TONES[tone] }}>{children}</p>;
}
function Row({ children }) {
  return <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>{children}</div>;
}
function Btn({ onClick, filled, quiet, busy, children }) {
  return (
    <button type="button" disabled={busy} onClick={onClick} style={btn(quiet ? C.line : C.ink, !!filled)}>{children}</button>
  );
}

const replyOf = (ctx, msg, act) => ctx?.replies?.get(`${msg.id}:${act}`) || null;

// The buyer's loan check card, once they have finished it: no button, just where it went.
export function LoanDoneNote({ band = null }) {
  const { t } = useTranslation();
  return (
    <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.line}`, color: C.ink }}>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: C.green }}>{t('chatSend.flow.loanDone')}</p>
      {/* DB-FIX 3: the buyer's own result band (chat_loan_status gives the band, never the DSR or the answers). */}
      {band && <p style={{ margin: '4px 0 0', fontSize: 13.5, fontWeight: 700, color: C.ink }}>{t('chatSend.fix.yourResult', { band: t(`chatSend.band.${band}`, band) })}</p>}
      <p style={{ margin: '3px 0 0', fontSize: 12, color: C.sub, lineHeight: 1.4 }}>{t('chatSend.flow.loanDoneSub')}</p>
    </div>
  );
}

// ---- The footer under a card ------------------------------------------------------------------------------------
export function FlowFooter({ msg, ctx, dark = false }) {
  const { t } = useTranslation();
  if (!ctx?.flowsReady || msg.pending) return null;
  const { role } = ctx;
  const mine = msg.sender_role === role;
  const p = msg.payload || {};
  const busy = !!ctx.busy;
  let out = null;

  switch (msg.kind) {
    case 'loan_check': {
      if (role !== 'seller' || !ctx.loan?.done) break;
      const docs = replyOf(ctx, msg, 'docs');
      out = (
        <>
          <Row>
            <Btn filled busy={busy} onClick={() => ctx.onOpen('quote', { car: p.car })}>{t('chatSend.flow.sendQuote')}</Btn>
            {!docs && <Btn quiet busy={busy} onClick={() => ctx.onOpen('docs', { to: msg })}>{t('chatSend.flow.askDocs')}</Btn>}
          </Row>
          {docs && <Status tone="done">{t('chatSend.flow.docsAsked')}</Status>}
        </>
      );
      break;
    }
    case 'quote': {
      const accepted = replyOf(ctx, msg, 'quote_accept');
      const counter = replyOf(ctx, msg, 'quote_counter');
      const booked = replyOf(ctx, msg, 'book');
      const deposit = booked ? ctx.replies.get(`${booked.id}:deposit_ok`) : null;
      // CHAT-FIXES: once booked, the booking and deposit cards below carry the news; this card only says it was accepted
      // (the same "Deposit disahkan" was showing three times).
      if (role === 'buyer') {
        if (booked || deposit) out = <Status tone="done">{t('chatSend.flow.youAccepted')}</Status>;
        else if (accepted) {
          out = (
            <>
              <Status tone="done">{t('chatSend.flow.youAccepted')}</Status>
              <Row><Btn filled busy={busy} onClick={() => ctx.onReply(msg, 'book')}>{t('chatSend.flow.book')}</Btn></Row>
            </>
          );
        } else {
          out = (
            <>
              {counter && <Status>{t('chatSend.flow.counterWaiting', { price: rm(counter.payload?.price) })}</Status>}
              <Row>
                <Btn filled busy={busy} onClick={() => ctx.onReply(msg, 'quote_accept')}>{t('chatSend.flow.accept')}</Btn>
                {!counter && <Btn quiet busy={busy} onClick={() => ctx.onOpen('counter', { to: msg })}>{t('chatSend.flow.counter')}</Btn>}
                <Btn quiet busy={busy} onClick={() => ctx.onAsk(t('chatSend.flow.askQuoteText', { car: p.car || '' }))}>{t('chatSend.flow.ask')}</Btn>
              </Row>
            </>
          );
        }
      } else if (mine) {
        if (accepted || booked || deposit) out = <Status tone="done">{t('chatSend.flow.buyerAccepted')}</Status>;
        else if (counter) out = <Status tone="info">{t('chatSend.flow.buyerCountered', { price: rm(counter.payload?.price) })}</Status>;
      }
      break;
    }
    case 'brand_deal': {
      const interest = replyOf(ctx, msg, 'deal_interest');
      if (role === 'buyer') {
        out = interest ? <Status tone="done">{t('chatSend.flow.youInterested')}</Status>
          : <Row><Btn filled busy={busy} onClick={() => ctx.onReply(msg, 'deal_interest', { model: p.model })}>{t('chatSend.flow.interested')}</Btn></Row>;
      } else if (interest) out = <Status tone="done">{t('chatSend.flow.buyerInterested')}</Status>;
      break;
    }
    case 'trade_in': {
      const range = replyOf(ctx, msg, 'trade_range');
      if (role === 'seller') {
        out = range ? <Status tone="done">{t('chatSend.flow.rangeSent')}</Status>
          : <Row><Btn filled busy={busy} onClick={() => ctx.onOpen('trade_range', { to: msg })}>{t('chatSend.flow.sendRange')}</Btn></Row>;
      } else out = <Status tone={range ? 'done' : 'wait'}>{range ? t('chatSend.flow.rangeReceived') : t('chatSend.flow.rangeWaiting')}</Status>;
      break;
    }
    case 'quote_request': {
      const done = ctx.sentAfter?.(msg, 'quote', 'seller');
      if (done) out = <Status tone="done">{t('chatSend.flow.quoteSent')}</Status>;
      else if (role === 'buyer') out = <Status>{t('chatSend.flow.quoteWaiting')}</Status>;
      break;
    }
    case 'request_update': {
      if (role === 'buyer') {
        out = <Status tone={msg.read_at ? 'done' : 'wait'}>{msg.read_at ? t('chatSend.flow.seen') : t('chatSend.flow.notSeen')}</Status>;
      } else {
        out = ctx.sentAfter?.(msg, 'loan_check', 'seller') ? <Status tone="done">{t('chatSend.flow.loanResent')}</Status>
          : <Row><Btn filled busy={busy} onClick={() => ctx.onOpen('loan_check')}>{t('chatSend.flow.loanAgain')}</Btn></Row>;
      }
      break;
    }
    default: break;
  }
  if (!out) return null;
  // On the dark loan check card the footer sits in a white box, like the result box above it.
  return dark ? <div style={{ margin: '0 12px 12px', borderRadius: 10, background: C.white, padding: '0 12px 12px' }}>{out}</div> : out;
}

// ---- The buyer's three asks under a car from stock -------------------------------------------------------------
export function CarActions({ msg, ctx }) {
  const { t } = useTranslation();
  if (!ctx?.flowsReady || ctx.role !== 'buyer' || msg.sender_role === 'buyer' || msg.pending) return null;
  const car = msg.listing ? [msg.listing.year, msg.listing.brand, msg.listing.model, msg.listing.variant].filter(Boolean).join(' ') : '';
  const loan = replyOf(ctx, msg, 'want_loan');
  // CHAT-FIXES: each ask shows once; after it is sent the button becomes a plain "asked" line.
  const askedQuote = ctx.sentAfter?.(msg, 'quote_request', 'buyer');
  const askedViewing = ctx.sentAfter?.(msg, 'viewing', 'buyer');
  const asked = (text) => <span style={{ fontSize: 12.5, fontWeight: 600, color: C.green, alignSelf: 'center' }}>{text}</span>;
  return (
    <div style={{ width: 280, maxWidth: '100%' }}>
      <Row>
        {loan ? <span style={{ fontSize: 12.5, fontWeight: 600, color: C.green, alignSelf: 'center' }}>{t('chatSend.flow.loanAsked')}</span>
          : <Btn busy={ctx.busy} onClick={() => ctx.onReply(msg, 'want_loan', { car })}>{t('chatSend.flow.wantLoan')}</Btn>}
        {askedQuote ? asked(t('chatSend.fix.quoteAsked')) : (
          <Btn quiet busy={ctx.busy} onClick={() => ctx.onCard({ kind: 'quote_request', payload: car ? { note: t('chatSend.flow.forCar', { car }) } : {}, body: 'Minta sebut harga' })}>
            {t('chatSend.flow.wantQuote')}
          </Btn>
        )}
        {askedViewing ? asked(t('chatSend.fix.viewingAsked')) : <Btn quiet busy={ctx.busy} onClick={() => ctx.onOpen('viewing')}>{t('chatSend.flow.wantViewing')}</Btn>}
      </Row>
    </div>
  );
}

// ---- A card_reply message ----------------------------------------------------------------------------------------
const box = (border = C.line, width = 1) => ({
  width: 280, maxWidth: '100%', boxSizing: 'border-box', borderRadius: C.radius, background: C.white,
  border: `${width}px solid ${border}`, padding: '12px 14px', color: C.ink, fontFamily: C.font, textAlign: 'left',
});
const lab = (color = C.sub) => ({ margin: 0, fontSize: 11.5, fontWeight: 600, color });
const ttl = { margin: '4px 0 0', fontSize: 15, fontWeight: 700, lineHeight: 1.3 };
const note = { margin: '6px 0 0', fontSize: 12, color: C.sub, lineHeight: 1.45 };

export function ReplyCard({ msg, ctx }) {
  const { t } = useTranslation();
  const p = msg.payload || {};
  const target = ctx.byId?.get(p.to);
  const role = ctx.role;
  const mine = msg.sender_role === role;
  const busy = !!ctx.busy;
  const ready = !!ctx.flowsReady && !msg.pending;
  const carOf = (m) => m?.payload?.car || '';

  switch (p.act) {
    case 'quote_accept':
      return <div style={box(C.green, 1.5)}><p style={lab(C.green)}>{t('chatSend.flow.r.accepted')}</p>{carOf(target) && <p style={ttl}>{carOf(target)}</p>}</div>;
    case 'quote_counter': {
      const answered = ctx.sentAfter?.(msg, 'quote', 'seller');
      return (
        <div style={box(C.red, 1.5)}>
          <p style={lab(C.redDark)}>{t('chatSend.flow.r.counter')}</p>
          <p style={ttl}>{rm(p.price)}</p>
          {carOf(target) && <p style={note}>{carOf(target)}</p>}
          {ready && (answered ? <Status tone="done">{t('chatSend.flow.newQuoteSent')}</Status>
            : !mine ? <Row><Btn filled busy={busy} onClick={() => ctx.onOpen('quote', { counter: p.price, car: carOf(target), price: Number(target?.payload?.price) || null })}>{t('chatSend.flow.sendNewQuote')}</Btn></Row>
              : <Status>{t('chatSend.flow.sellerWaiting')}</Status>)}
        </div>
      );
    }
    case 'book': {
      const deposit = ctx.replies?.get(`${msg.id}:deposit_ok`);
      return (
        <div style={box(C.ink, 1.5)}>
          <p style={lab(C.ink)}>{t('chatSend.flow.r.book')}</p>
          {carOf(target) && <p style={ttl}>{carOf(target)}</p>}
          {ready && (deposit ? null
            : !mine ? (
              <>
                <Row><Btn filled busy={busy} onClick={() => ctx.onReply(msg, 'deposit_ok')}>{t('chatSend.flow.depositOk')}</Btn></Row>
                <p style={note}>{t('chatSend.flow.depositOkHint')}</p>
              </>
            ) : <p style={note}>{t('chatSend.flow.depositSafe')}</p>)}
        </div>
      );
    }
    case 'deposit_ok':
      return (
        <div style={box(C.green, 1.5)}>
          <p style={lab(C.green)}>{t('chatSend.flow.r.deposit')}</p>
          <p style={note}>{t('chatSend.flow.depositDoneSub')}</p>
          {/* CHAT-FIXES: say what happens next, so the deal does not stop here. */}
          <p style={{ ...note, color: C.ink }}>{role === 'buyer' ? t('chatSend.fix.nextBuyer') : t('chatSend.fix.nextSeller')}</p>
        </div>
      );
    case 'deal_interest': {
      const answered = ctx.sentAfter?.(msg, 'quote', 'seller');
      return (
        <div style={box(C.red, 1.5)}>
          <p style={lab(C.redDark)}>{t('chatSend.flow.r.interest')}</p>
          {p.model && <p style={ttl}>{p.model}</p>}
          {ready && role === 'seller' && (answered ? <Status tone="done">{t('chatSend.flow.quoteSent')}</Status>
            : <Row><Btn filled busy={busy} onClick={() => ctx.onOpen('quote', { model: p.model })}>{t('chatSend.flow.sendQuote')}</Btn></Row>)}
        </div>
      );
    }
    case 'want_loan': {
      const answered = ctx.sentAfter?.(msg, 'loan_check', 'seller');
      return (
        <div style={box(C.red, 1.5)}>
          <p style={lab(C.redDark)}>{t('chatSend.flow.r.wantLoan')}</p>
          {p.car && <p style={ttl}>{p.car}</p>}
          {ready && role === 'seller' && (answered ? <Status tone="done">{t('chatSend.flow.loanSent')}</Status>
            : <Row><Btn filled busy={busy} onClick={() => ctx.onOpen('loan_check', { car: p.car, price: Number(target?.listing?.selling_price) || null })}>{t('chatSend.flow.sendLoan')}</Btn></Row>)}
        </div>
      );
    }
    case 'trade_range': {
      const ok = ctx.replies?.get(`${msg.id}:trade_ok`);
      return (
        <div style={box(C.red, 1.5)}>
          <p style={lab(C.redDark)}>{t('chatSend.flow.r.range')}</p>
          <p style={ttl}>{t('chatSend.flow.rangeValue', { min: rm(p.min), max: rm(p.max) })}</p>
          <p style={note}>{t('chatSend.flow.rangeSubject')}</p>
          {ready && ok && !mine && !ctx.sentAfter?.(ok, 'viewing', 'buyer') ? (
            // CHAT-FIXES: agreed but no inspection time yet (the form was closed): keep the way back in.
            <>
              <Status tone="done">{t('chatSend.flow.youAgreed')}</Status>
              <Row><Btn filled busy={busy} onClick={() => ctx.onOpen('viewing', { purpose: 'inspection' }, t('chatSend.flow.inspectIntro'))}>{t('chatSend.fix.pickInspection')}</Btn></Row>
            </>
          ) : ready && (ok ? <Status tone="done">{mine ? t('chatSend.flow.buyerAgreed') : t('chatSend.flow.youAgreed')}</Status>
            : !mine ? (
              <Row>
                <Btn filled busy={busy} onClick={async () => { if (await ctx.onReply(msg, 'trade_ok')) ctx.onOpen('viewing', { purpose: 'inspection' }, t('chatSend.flow.inspectIntro')); }}>{t('chatSend.flow.agree')}</Btn>
                <Btn quiet busy={busy} onClick={() => ctx.onAsk(t('chatSend.flow.askTradeText'))}>{t('chatSend.flow.askMore')}</Btn>
              </Row>
            ) : <Status>{t('chatSend.flow.buyerWaiting')}</Status>)}
        </div>
      );
    }
    case 'trade_ok':
      return <div style={box(C.green, 1.5)}><p style={lab(C.green)}>{t('chatSend.flow.r.tradeOk')}</p></div>;
    case 'docs': {
      const items = Array.isArray(p.items) ? p.items : [];
      return (
        <div style={box(C.ink, 1.5)}>
          <p style={lab(C.ink)}>{t('chatSend.flow.r.docs')}</p>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
            {items.map((id) => <li key={id}>{t(`chatSend.flow.doc.${id}`)}</li>)}
          </ul>
          <p style={note}>{mine ? t('chatSend.flow.docsSellerNote') : t('chatSend.flow.docsBuyerNote')}</p>
        </div>
      );
    }
    default:
      return null;
  }
}
