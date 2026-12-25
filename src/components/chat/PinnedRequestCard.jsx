import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, Car } from 'lucide-react';
import { postTitle, postBudget, postPlace } from '../../utils/findMe';
import { carTitle, fmtRM } from './CarPickerSheet';
import FindMeActive from '../findme/FindMeActive';
import { waDisplay, waLink } from '../../utils/findMeWhatsapp';

// CHAT-PIN: the card pinned at the top of a chat, on both sides.
//
// Where it connects:
//   ChatThread.jsx passes `pin` (from src/hooks/useChatPin.js -> RPC chat_thread_pin)
//   and `collapsed` (true once the message list is scrolled away from the top).
//   Find me wording (title, budget, tags) comes from src/utils/findMe.js, so the card
//   names a request exactly as the board and the seller inbox do.
//
// pin.kind 'find_me': the buyer's answers, so the seller does not have to ask again.
// pin.kind 'listing': the car the buyer asked about, with a link to it.
// No pin (migration not applied, or the call failed): renders nothing.
// FINDME-ALERTS (migration 20270107a): pin.alert_whatsapp = the buyer could not turn on notifications
// and gave a WhatsApp number for sellers who answer. Seller: a WhatsApp link. Buyer: their number.
//
// Design (owner's rules): white card, red 1.5px border, no tint fill, radius 10.
// On the dark seller panels the card keeps the panel colour with the same red border.
export default function PinnedRequestCard({ pin, t, collapsed = false, role, centre = null }) {
  const { t: tr } = useTranslation();
  // The reader can open or close it by hand; that wins over the scroll rule until
  // they scroll back to the top.
  const [manual, setManual] = useState(null);
  useEffect(() => { if (!collapsed) setManual(null); }, [collapsed]);
  if (!pin) return null;

  const light = t.bg === '#fff';
  const open = manual ?? !collapsed;
  const isFindMe = pin.kind === 'find_me';

  const heading = isFindMe ? tr('chatPin.findMeTitle') : tr('chatPin.listingTitle');
  const name = isFindMe ? postTitle(pin) : carTitle(pin);
  const summary = isFindMe ? postBudget(pin) : fmtRM(pin.selling_price);

  // One row per answer the buyer gave. Answers left blank (older posts) are skipped,
  // so the card never shows a column of "not given".
  const rows = isFindMe ? [
    [tr('chatPin.budget'), postBudget(pin)],
    pin.pay_method && [tr('chatPin.payMethod'), tr(`fm.tag.${pin.pay_method}`)],
    pin.trade_in != null && [tr('chatPin.tradeIn'), pin.trade_in ? tr('chatPin.yes') : tr('chatPin.no')],
    pin.buy_when && [tr('chatPin.when'), tr(`fm.tag.${pin.buy_when}`)],
    pin.condition && [tr('chatPin.condition'), pin.condition === 'new' ? tr('chatPin.new') : tr('chatPin.used')],
    [tr('chatPin.place'), postPlace(pin)],
    pin.note && [tr('chatPin.note'), pin.note],
    pin.alert_whatsapp && role !== 'seller' && [tr('chatPin.whatsapp'), waDisplay(pin.alert_whatsapp)],
  ].filter(Boolean) : [
    fmtRM(pin.selling_price) && [tr('chatPin.price'), fmtRM(pin.selling_price)],
    Number(pin.mileage) > 0 && [tr('chatPin.mileage'), `${Number(pin.mileage).toLocaleString('en-MY')} km`],
  ].filter(Boolean);

  const closed = isFindMe ? (pin.post_status && pin.post_status !== 'open') : pin.listing_status === 'sold';
  // FINDME-8: the request is still open. chat_thread_pin says 'expired' for an open request past
  // its expiry once migration 20261224a is applied; before that an expired one still reads 'open'.
  const active = isFindMe && pin.post_status === 'open';
  const carHref = !isFindMe && (pin.slug || pin.listing_id) ? `/showroom/${pin.slug || pin.listing_id}` : null;
  const waHref = isFindMe && role === 'seller' && pin.alert_whatsapp
    ? waLink(pin.alert_whatsapp, tr('fm.alerts.waHello', { car: name })) : null;

  return (
    <div style={{ padding: '8px 12px 0', flexShrink: 0 }}>
      <div style={{
        border: '1.5px solid var(--sp-accent,#dc2626)', borderRadius: 10, background: light ? '#fff' : t.panel,
        color: t.text, fontFamily: t.font, ...centre,
      }}>
        <button type="button" onClick={() => setManual(!open)} aria-expanded={open}
          aria-label={open ? tr('chatPin.hide') : tr('chatPin.show')}
          style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 11px', background: 'transparent', border: 'none', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
          {!isFindMe && pin.image && open
            ? <img src={pin.image} alt="" style={{ width: 44, height: 32, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }} />
            : !isFindMe && <Car size={15} style={{ color: 'var(--sp-accent,#dc2626)', flexShrink: 0 }} />}
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 700, color: light ? '#b91c1c' : t.sub, letterSpacing: 0.2 }}>
              <span>{heading}{closed ? ` · ${isFindMe ? tr('chatPin.closed') : tr('chatPin.sold')}` : ''}</span>
              {active && <FindMeActive color={light ? '#047857' : t.ok} size={12} style={{ fontSize: 11 }} />}
            </span>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {open || !summary ? name : `${name} · ${summary}`}
            </span>
          </span>
          {open ? <ChevronUp size={16} style={{ color: t.sub, flexShrink: 0 }} /> : <ChevronDown size={16} style={{ color: t.sub, flexShrink: 0 }} />}
        </button>

        {open && (rows.length > 0 || carHref || waHref) && (
          <div style={{ padding: '0 11px 9px' }}>
            {rows.length > 0 && (
              <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 12, rowGap: 3, margin: 0, fontSize: 12.5, lineHeight: 1.45 }}>
                {rows.map(([k, v]) => (
                  <React.Fragment key={k}>
                    <dt style={{ color: t.sub }}>{k}</dt>
                    <dd style={{ margin: 0, fontWeight: 600, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{v}</dd>
                  </React.Fragment>
                ))}
              </dl>
            )}
            {carHref && (
              <a href={carHref} {...(role === 'seller' ? { target: '_blank', rel: 'noopener noreferrer' } : null)}
                style={{ display: 'inline-block', marginTop: 6, fontSize: 12.5, fontWeight: 700, color: 'var(--sp-accent,#dc2626)', textDecoration: 'none' }}>
                {tr('chatPin.viewCar')}
              </a>
            )}
            {waHref && (
              <a href={waHref} target="_blank" rel="noopener noreferrer"
                style={{ display: 'inline-block', marginTop: 6, fontSize: 12.5, fontWeight: 700, color: 'var(--sp-accent,#dc2626)', textDecoration: 'none' }}>
                {tr('chatPin.waBuyer', { num: waDisplay(pin.alert_whatsapp) })}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
