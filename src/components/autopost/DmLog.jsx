// The auto DM's send log, inside CommentDmCard.jsx (DM-LOG, 2026-12-30): proof that the "harga" DM
// went. One button, so the card stays short; nothing is read until it is pressed.
//
// Data: `zernio-seller` action `dm_log` (supabase/functions/zernio-seller/dmlog.ts, shaped by
// _shared/dmLog.js), read from Zernio each time. Nothing is stored. A failed line's reason hides
// behind the small "i" (InfoHint).
// Look: premiumDark tokens, no tint, no pill, no badge. A state is a coloured WORD.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { premiumDark as P } from '../../theme/tokens';
import InfoHint from '../ui/InfoHint';
import { callSeller, explainSeller } from './sellerZernioApi';

export default function DmLog({ buttonStyle }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null); // null = loading
  const [error, setError] = useState('');

  const toggle = async () => {
    if (open) { setOpen(false); return; }
    setOpen(true); setData(null); setError('');
    const { data: d, err } = await callSeller({ action: 'dm_log' });
    if (err || !d?.ok) { setError(explainSeller(t, err)); return; }
    setData(d);
  };

  const when = (iso) => (iso ? new Date(iso).toLocaleString(i18n.language?.startsWith('ms') ? 'ms-MY' : 'en-MY', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
  const small = { margin: '10px 0 0', fontSize: 12.5, color: P.textMuted };

  return (
    <div style={{ marginTop: 12 }}>
      <button type="button" aria-expanded={open} onClick={toggle} style={buttonStyle}>
        {t(open ? 'sellerSocial.dmLog.hide' : 'sellerSocial.dmLog.show')}
      </button>
      {open && error && <p role="alert" style={{ ...small, color: P.accentText }}>{error}</p>}
      {open && !error && !data && <p style={small}>{t('sellerSocial.loading')}</p>}
      {open && data && (
        <>
          <p style={{ ...small, color: P.textSec, fontVariantNumeric: 'tabular-nums' }}>
            {t('sellerSocial.dmLog.totals', { sent: data.sent, failed: data.failed })}
            <InfoHint text={t('sellerSocial.dmLog.info')} />
          </p>
          {!data.entries.length && <p style={small}>{t('sellerSocial.dmLog.none')}</p>}
          {data.entries.map((e, i) => (
            <div key={`${e.at}-${i}`} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '9px 0', borderTop: `1px solid ${P.line}` }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 12.5, color: P.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {[e.name, e.car].filter(Boolean).join(' · ') || t(`sellerSocial.net.${e.platform}`)}
                </p>
                <p style={{ margin: '2px 0 0', fontSize: 11.5, color: P.textMuted }}>{t(`sellerSocial.net.${e.platform}`)} · {when(e.at)}</p>
              </div>
              <span style={{ flexShrink: 0, fontSize: 12, color: e.status === 'sent' ? P.up : e.status === 'failed' ? P.accentText : P.textSec }}>
                {t(`sellerSocial.dmLog.state.${e.status}`)}
                {e.reason && <InfoHint text={e.reason} />}
              </span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
