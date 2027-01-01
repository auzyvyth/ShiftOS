// Settings > Social media after Drevo Apex ends (APEX-END, 2027-01-01).
//
// What it is: the only thing a lapsed Apex seller sees in that section: their connected accounts,
// each with Disconnect, and one button to start Apex again. Once nothing is connected it says the
// accounts are disconnected. Auto-posting, replies and post design are hidden.
// Shown by: src/pages/SalesmanPremium.jsx, Settings section "socials", when the `zernio-seller`
// status answers { allowed: false, ended, accounts } (supabase/functions/zernio-seller/index.ts).
// The 7-day rule lives in supabase/functions/_shared/apexEnd.js and Terms section 3A.
// Look: premiumDark tokens, no tint, no pill, no badge; the long text sits behind the "i" circle.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { premiumDark as P } from '../../theme/tokens';
import { OPS_WHATSAPP } from '../../utils/planConfig';
import InfoHint from '../ui/InfoHint';
import { callSeller, explainSeller, SOCIAL_PLATFORMS } from './sellerZernioApi';

const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';
const btn = { height: 40, padding: '0 14px', borderRadius: 10, border: `1px solid ${P.line}`, background: 'transparent', color: P.text, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: font, whiteSpace: 'nowrap' };

export default function ApexEnded({ access, reload }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState('');
  const [ask, setAsk] = useState('');
  const [note, setNote] = useState(null);

  const linked = Object.fromEntries((access.accounts || []).map((a) => [a.platform, a]));
  const none = !(access.accounts || []).length;
  const day = (iso) => new Date(iso).toLocaleDateString(String(i18n.resolvedLanguage || i18n.language).startsWith('ms') ? 'ms-MY' : 'en-GB', { day: 'numeric', month: 'short' });
  const overdue = Date.parse(access.ended.disconnect_on) <= Date.now();

  const disconnect = async (platform) => {
    setBusy(platform); setNote(null); setAsk('');
    const { err } = await callSeller({ action: 'disconnect', platform });
    setBusy('');
    if (err) { setNote({ tone: 'bad', text: explainSeller(t, err) }); return; }
    setNote({ tone: 'good', text: t('sellerSocial.disconnectedOk', { name: t(`sellerSocial.net.${platform}`) }) });
    reload();
  };

  return (
    <div style={{ padding: 18, background: P.card, borderRadius: P.radius.card }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: P.text }}>{t(none ? 'sellerSocial.ended.goneTitle' : 'sellerSocial.ended.title')}</p>
        <InfoHint text={t(none ? 'sellerSocial.ended.goneInfo' : 'sellerSocial.ended.info')} />
      </div>
      <p style={{ margin: '4px 0 10px', fontSize: 12.5, lineHeight: 1.6, color: P.textSec }}>
        {none ? t('sellerSocial.ended.goneLine', { date: day(access.ended.ended_at) })
          : t(overdue ? 'sellerSocial.ended.soonLine' : 'sellerSocial.ended.line', { date: day(access.ended.disconnect_on) })}
      </p>
      {SOCIAL_PLATFORMS.map((pf) => {
        const acc = linked[pf];
        return (
          <div key={pf} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: `1px solid ${P.line}`, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 150 }}>
              <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: P.text }}>{t(`sellerSocial.net.${pf}`)}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11.5, color: acc ? P.up : P.textMuted }}>
                {acc ? t('sellerSocial.stateConnected', { name: acc.name }) : t('sellerSocial.ended.notLinked')}
              </p>
            </div>
            {acc && (ask === pf ? (
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => disconnect(pf)} disabled={!!busy} style={{ ...btn, color: P.accentText }}>{t('sellerSocial.disconnectYes')}</button>
                <button type="button" onClick={() => setAsk('')} style={btn}>{t('sellerSocial.cancel')}</button>
              </div>
            ) : (
              <button type="button" onClick={() => setAsk(pf)} disabled={!!busy} style={{ ...btn, color: P.textSec }}>{t('sellerSocial.disconnect')}</button>
            ))}
          </div>
        );
      })}
      {note && <p role="status" style={{ margin: '8px 0 0', fontSize: 12.5, lineHeight: 1.5, color: note.tone === 'good' ? P.up : P.accentText }}>{note.text}</p>}
      <a href={`https://wa.me/${OPS_WHATSAPP}?text=${encodeURIComponent(t('sellerSocial.ended.waText'))}`} target="_blank" rel="noopener noreferrer"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 46, marginTop: 10, borderRadius: 10, background: P.accent, color: P.onAccent, fontSize: 13.5, fontWeight: 600, fontFamily: font, textDecoration: 'none' }}>
        {t('sellerSocial.ended.renew')}
      </a>
    </div>
  );
}
