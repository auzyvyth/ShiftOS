// CHAT-FLOWS: the three small forms a card's button opens (they are not rows on the + sheet).
//
//   CounterForm     buyer, "Buat tawaran" on a quote          -> card_reply { to, act: 'quote_counter', price }
//   TradeRangeForm  seller, "Hantar anggaran harga" on a trade-in -> card_reply { to, act: 'trade_range', min, max }
//   DocsForm        seller, "Minta dokumen" on a loan check   -> card_reply { to, act: 'docs', items }
//
// ChatThread opens them through ChatSendSheet with ctx.prefill = { to: <card message> , ... }. The database checks the
// same limits again (chat_message_kind_ok, migration 20261223c). Look: white fills, colour on borders only, radius 10.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { C, rm, cardSummary, DOC_ITEMS } from './chatKinds';
import { Field, SendButton, ErrorLine, Intro, fieldStyle, digits } from './formUi';

function useReply(onSend) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async (payload) => {
    if (busy) return;
    setBusy(true); setErr('');
    const ok = await onSend({ kind: 'card_reply', payload, body: cardSummary('card_reply', payload) });
    setBusy(false);
    if (!ok) setErr(t('chatSend.failed'));
  };
  return { busy, err, go };
}

// ---- Buat tawaran (buyer) ----------------------------------------------------------------------------------------
export function CounterForm({ ctx, onSend }) {
  const { t } = useTranslation();
  const quote = ctx.prefill?.to;
  const net = Math.max(0, (Number(quote?.payload?.price) || 0) - (Number(quote?.payload?.rebate) || 0));
  const [price, setPrice] = useState('');
  const { busy, err, go } = useReply(onSend);
  const n = Number(price);
  const ready = !!quote && n >= 1000 && n <= 5000000;
  return (
    <div>
      <Intro text={t('chatSend.flow.counterIntro', { car: quote?.payload?.car || '', price: rm(net) })} />
      <Field label={t('chatSend.flow.counterPrice')} hint={t('chatSend.flow.counterHint')}>
        <input inputMode="numeric" value={price} onChange={(e) => setPrice(digits(e.target.value))} placeholder={String(net || '')} style={fieldStyle} />
      </Field>
      <ErrorLine text={err} />
      <SendButton busy={busy} disabled={!ready} onClick={() => go({ to: quote.id, act: 'quote_counter', price: Math.round(n) })}>
        {t('chatSend.flow.counterSend')}
      </SendButton>
    </div>
  );
}

// ---- Hantar anggaran harga trade-in (seller) ---------------------------------------------------------------------
export function TradeRangeForm({ ctx, onSend }) {
  const { t } = useTranslation();
  const trade = ctx.prefill?.to;
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const { busy, err, go } = useReply(onSend);
  const a = Number(min); const b = Number(max);
  const ready = !!trade && a >= 500 && b >= a && b <= 5000000;
  const car = [trade?.payload?.year, trade?.payload?.model].filter(Boolean).join(' ');
  return (
    <div>
      <Intro text={t('chatSend.flow.rangeIntro', { car })} />
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 1 }}><Field label={t('chatSend.flow.rangeMin')}>
          <input inputMode="numeric" value={min} onChange={(e) => setMin(digits(e.target.value))} style={fieldStyle} />
        </Field></div>
        <div style={{ flex: 1 }}><Field label={t('chatSend.flow.rangeMax')}>
          <input inputMode="numeric" value={max} onChange={(e) => setMax(digits(e.target.value))} style={fieldStyle} />
        </Field></div>
      </div>
      <p style={{ margin: '8px 0 0', fontSize: 11.5, color: C.muted, lineHeight: 1.4 }}>{t('chatSend.flow.rangeHint')}</p>
      <ErrorLine text={err || (min && max && b < a ? t('chatSend.flow.rangeBad') : '')} />
      <SendButton busy={busy} disabled={!ready} onClick={() => go({ to: trade.id, act: 'trade_range', min: Math.round(a), max: Math.round(b) })}>
        {t('chatSend.flow.rangeSend')}
      </SendButton>
    </div>
  );
}

// ---- Minta dokumen (seller) --------------------------------------------------------------------------------------
// Payslip and bank statement are ticked to start (what banks ask for first). The buyer is NOT asked to upload them
// here: the card tells them to get the documents ready and that the seller will say how to hand them over.
export function DocsForm({ ctx, onSend }) {
  const { t } = useTranslation();
  const loan = ctx.prefill?.to;
  const [items, setItems] = useState(['ic', 'payslip', 'bank_statement']);
  const { busy, err, go } = useReply(onSend);
  const toggle = (id) => setItems((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  return (
    <div>
      <Intro text={t('chatSend.flow.docsIntro')} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
        {DOC_ITEMS.map((id) => {
          const on = items.includes(id);
          return (
            <button key={id} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(id)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '0 12px', borderRadius: 10, textAlign: 'left',
                border: `1.5px solid ${on ? C.red : C.line}`, background: C.white, color: on ? C.redDark : C.ink,
                fontSize: 13.5, fontWeight: on ? 700 : 500, fontFamily: C.font, cursor: 'pointer' }}>
              <span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 4, border: `1.5px solid ${on ? C.red : C.muted}`, boxSizing: 'border-box',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: C.red }}>{on ? '✓' : ''}</span>
              {t(`chatSend.flow.doc.${id}`)}
            </button>
          );
        })}
      </div>
      <ErrorLine text={err} />
      <SendButton busy={busy} disabled={!loan || items.length === 0} onClick={() => go({ to: loan.id, act: 'docs', items: DOC_ITEMS.filter((x) => items.includes(x)) })}>
        {t('chatSend.flow.docsSend')}
      </SendButton>
    </div>
  );
}
