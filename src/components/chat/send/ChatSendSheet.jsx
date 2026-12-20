// CHAT-SEND: the + sheet. Opened from the + button in ChatThread's composer, on both sides.
//
//   seller: Semakan loan (first; marked Disyorkan when the buyer chose a loan), Sebut harga dan ansuran,
//           Kereta daripada stok saya (the existing CarPickerSheet, opened by ChatThread), Tawaran jenama
//   buyer:  Kereta trade-in saya, Cadangkan masa melihat kereta, Minta sebut harga, Kemas kini permintaan
//
// PHOTOS (Build 2) go in `photoSlot`: a node drawn above the rows (the mockup's two buttons, Kamera and Galeri).
// The sheet does not know about photos; ChatThread passes whatever Build 2 renders there.
//
// One sheet, two steps: the list, then the chosen form (sellerForms.jsx / buyerForms.jsx). A form ends with
// onSend({ kind, payload, body }); the sheet closes when that send worked. `initial` opens a form directly (the seller's
// "Hantar sebut harga" on a buyer's quote request, "Cadang masa lain" on a viewing card).
//
// CRM: every card also lands on the thread's lead (trigger chat_card_to_crm in migration 20261222c).
//
// Until migration 20261222c is applied (kindsReady false) the card rows are not shown: the seller sees only the car row,
// and ChatThread shows the buyer no + button at all.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Banknote, Receipt, Car, Gift, RefreshCw, Calendar, FileText, Pencil, ChevronLeft, ChevronRight, X, AlertTriangle } from 'lucide-react';
import { useModalHistory } from '../../../hooks/useModalHistory';
import { C, SELLER_ITEMS, BUYER_ITEMS } from './chatKinds';
import { LoanCheckForm, QuoteForm, BrandDealForm } from './sellerForms';
import { TradeInForm, ViewingForm, QuoteRequestForm, RequestUpdateForm } from './buyerForms';
import { CounterForm, TradeRangeForm, DocsForm } from './flowForms';

const ICONS = { loan_check: Banknote, quote: Receipt, car: Car, brand_deal: Gift, trade_in: RefreshCw, viewing: Calendar, quote_request: FileText, request_update: Pencil };
const FORMS = { loan_check: LoanCheckForm, quote: QuoteForm, brand_deal: BrandDealForm, trade_in: TradeInForm, viewing: ViewingForm, quote_request: QuoteRequestForm, request_update: RequestUpdateForm,
  // CHAT-FLOWS: opened only from a card's button (never a row on the sheet), with ctx.prefill = { to: <card> }.
  counter: CounterForm, trade_range: TradeRangeForm, docs: DocsForm };

export default function ChatSendSheet({ role, ctx, initial = null, initialIntro = null, photoSlot = null, onPickCar, onSend, onClose }) {
  const { t } = useTranslation();
  useModalHistory(true, onClose);
  const [view, setView] = useState(initial);

  // Overlay rule 2: restore what was there (the chat may already lock the body).
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const seller = role === 'seller';
  const ids = (seller ? SELLER_ITEMS : BUYER_ITEMS).filter((id) => id === 'car' || ctx.kindsReady);

  const sub = (id) => {
    if (id === 'brand_deal' && ctx.subjectModel) return t('chatSend.items.brand_deal.subFor', { model: ctx.subjectModel });
    return t(`chatSend.items.${id}.sub`);
  };
  // Nothing is greyed out: the loan check links the CRM lead itself when the thread has none yet (chat_link_lead),
  // and says so plainly when the buyer has not written yet.
  const disabled = () => false;

  const pick = (id) => {
    if (disabled(id)) return;
    if (id === 'car') { onPickCar(); return; }
    setView(id);
  };

  // A form's send: close the sheet only when it worked, so a failure keeps what they typed.
  const send = async (msg) => {
    const ok = await onSend(msg);
    if (ok) onClose();
    return ok;
  };

  const Form = view ? FORMS[view] : null;

  return createPortal(
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 12000, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label={seller ? t('chatSend.sheet.titleSeller') : t('chatSend.sheet.titleBuyer')}
        style={{ width: '100%', maxWidth: 520, maxHeight: '88vh', display: 'flex', flexDirection: 'column', background: C.white, color: C.ink,
          borderRadius: '14px 14px 0 0', borderTop: `1px solid ${C.line}`, fontFamily: C.font, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 14px 6px' }}>
          {view && !initial && (
            <button type="button" onClick={() => setView(null)} aria-label={t('chatSend.sheet.back')}
              style={{ width: 36, height: 36, border: 'none', background: 'none', color: C.ink, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
              <ChevronLeft size={20} />
            </button>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
              {view ? t(`chatSend.items.${view}.title`) : seller ? t('chatSend.sheet.titleSeller') : t('chatSend.sheet.titleBuyer')}
            </p>
            {!view && <p style={{ margin: '2px 0 0', fontSize: 12.5, color: C.sub }}>{seller ? t('chatSend.sheet.subSeller') : t('chatSend.sheet.subBuyer')}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={t('chatSend.sheet.close')}
            style={{ width: 36, height: 36, border: 'none', background: 'none', color: C.sub, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '6px 14px 20px' }}>
          {Form ? (
            <Form ctx={ctx} onSend={send} intro={initialIntro} />
          ) : (
            <>
              {photoSlot}
              <p style={{ margin: '8px 2px 6px', fontSize: 11.5, fontWeight: 600, color: C.muted }}>{seller ? t('chatSend.sheet.toolsSeller') : t('chatSend.sheet.toolsBuyer')}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {ids.map((id) => {
                  const Icon = ICONS[id];
                  const hot = id === 'loan_check' && ctx.buyerPay === 'loan' && !disabled(id);
                  const off = disabled(id);
                  return (
                    <button key={id} type="button" onClick={() => pick(id)} aria-disabled={off}
                      style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 62, borderRadius: C.radius,
                        border: `${hot ? 1.5 : 1}px solid ${hot ? C.red : C.line}`, background: C.white, padding: '10px 12px', textAlign: 'left',
                        fontFamily: C.font, color: C.ink, cursor: off ? 'default' : 'pointer', opacity: off ? 0.6 : 1 }}>
                      <span style={{ flex: 'none', width: 40, height: 40, borderRadius: 10, border: `1.5px solid ${C.red}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
                        <Icon size={19} color={C.red} aria-hidden="true" />
                      </span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 14, fontWeight: 700 }}>{t(`chatSend.items.${id}.title`)}</span>
                          {/* Plain red words, not a badge (owner, 2026-12-20: no badges in our design). */}
                          {hot && <span style={{ fontSize: 12, fontWeight: 700, color: C.redDark }}>{t('chatSend.sheet.recommended')}</span>}
                        </span>
                        <span style={{ display: 'block', marginTop: 2, fontSize: 12, color: C.sub, lineHeight: 1.4 }}>{sub(id)}</span>
                      </span>
                      {!off && <ChevronRight size={16} color={C.muted} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 12, border: `1.5px solid #d97706`, borderRadius: C.radius, padding: '10px 12px', background: C.white }}>
                <AlertTriangle size={17} color={C.amber} style={{ flex: 'none', marginTop: 1 }} aria-hidden="true" />
                <p style={{ margin: 0, fontSize: 12, lineHeight: 1.45, color: '#78350f' }}>{seller ? t('chatSend.sheet.warnSeller') : t('chatSend.sheet.warnBuyer')}</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
